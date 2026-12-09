import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import { SignJWT, exportJWK, generateKeyPair } from 'jose'
import { crearAplicacion } from '../src/app.ts'
import { ErrorCierreFederado } from '../src/identidad/dominio/modelo.ts'
import type { Registrar } from '../src/registroTecnico.ts'
import { crearCierreFederado } from '../src/identidad/aplicacion/cierreFederado.ts'
import { leerConfiguracionIdentidad, rutasIdentidad } from '../src/identidad/configuracion.ts'
import { rutaCierreFederado } from '../src/identidad/http/cierreFederado.ts'
import { crearValidadorLogout, eventoLogoutOidc } from '../src/identidad/infraestructura/logoutToken.ts'

async function escuchar(contexto: TestContext, servidor: ReturnType<typeof createServer>) {
  await new Promise<void>((resolve, reject) => {
    servidor.once('error', reject)
    servidor.listen(0, '127.0.0.1', resolve)
  })
  contexto.after(() => new Promise<void>((resolve) => servidor.close(() => resolve())))
  const direccion = servidor.address()
  assert.ok(direccion && typeof direccion !== 'string')
  return 'http://127.0.0.1:' + direccion.port
}

async function comprobarRespuesta(respuesta: Response, esperado: number, json = false) {
  assert.equal(respuesta.status, esperado)
  assert.equal(respuesta.headers.get('cache-control'), 'no-store')
  if (json) {
    assert.match(respuesta.headers.get('content-type') ?? '', /^application\/json(?:;|$)/i)
    assert.deepEqual(await respuesta.json(), { error: 'invalid_request' })
  } else {
    assert.equal(respuesta.headers.get('content-type'), null)
    assert.equal(await respuesta.text(), '')
  }
}

test('receptor valida claims, firma, formato, aislamiento del parser y rotación', async (contexto) => {
  const primera = await generateKeyPair('RS256', { extractable: true })
  const segunda = await generateKeyPair('RS256', { extractable: true })
  const p1 = { ...await exportJWK(primera.publicKey), kid: 'fixture-primera' }
  const p2 = { ...await exportJWK(segunda.publicKey), kid: 'fixture-segunda' }
  let llaves = [p1]
  let llaveDisponible = true
  let consultas = 0
  const emisor = await escuchar(contexto, createServer((_req, res) => {
    consultas++
    res.writeHead(llaveDisponible ? 200 : 503, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ keys: llaves }))
  }))
  const cfg = leerConfiguracionIdentidad({
    CBC_OIDC_ISSUER: emisor + '/realm',
    CBC_OIDC_CLIENT_ID: 'cbc-sintetico',
    CBC_OIDC_CLIENT_SECRET: 'sintetico',
    CBC_OIDC_HTTP_LOCAL: 'true',
    CBC_OIDC_ORIGIN: 'http://127.0.0.1:3101/',
    CBC_OIDC_REDIRECT_URI: 'http://127.0.0.1:3101' + rutasIdentidad.retorno,
    CBC_OIDC_BACKCHANNEL: 'sid',
  })!
  const validar = crearValidadorLogout(cfg, async () => new URL(emisor + '/jwks'))
  const efectos: unknown[] = []
  const app = crearAplicacion({ limiteJsonBytes: 16384 }, () => {}, undefined, undefined,
    rutaCierreFederado(crearCierreFederado(validar, {
      async revocarFederada(evento) {
        efectos.push(evento)
        return 'aplicado'
      },
    }), () => {}))
  const api = await escuchar(contexto, createServer(app))
  const ahora = Math.floor(Date.now() / 1000)
  const validos = {
    iss: cfg.emisor.href, aud: cfg.cliente, iat: ahora, exp: ahora + 60, jti: 'jti-sintetico',
    sid: 'sid-sintetico', sub: 'sujeto-sintetico', events: { [eventoLogoutOidc]: {} },
  }
  const firmar = (cambios: Record<string, unknown> = {}, llave = primera.privateKey, kid = p1.kid, alg = 'RS256') =>
    new SignJWT({ ...validos, ...cambios }).setProtectedHeader({ alg, kid, typ: 'JWT' }).sign(llave)
  const ruta = api + rutasIdentidad.cierreFederado
  const enviar = (token: string) => fetch(ruta, { method: 'POST', body: new URLSearchParams({ logout_token: token }) })
  const valido = await firmar()
  await comprobarRespuesta(await enviar(valido), 200)
  assert.equal(efectos.length, 1)

  for (const cambios of [
    { iss: emisor + '/otro' }, { aud: 'otro-cliente' }, { aud: [cfg.cliente, 'otro-cliente'] },
    { events: {} }, { events: { [eventoLogoutOidc]: [] } }, { sid: undefined, sub: undefined },
    { sid: undefined }, { nonce: 'incorrecto' }, { jti: undefined }, { jti: 'espacio invalido' },
    { exp: ahora - 10 }, { iat: ahora - 180 }, { iat: ahora + 30 },
  ]) await comprobarRespuesta(await enviar(await firmar(cambios)), 400, true)
  await comprobarRespuesta(await enviar(await firmar({}, segunda.privateKey)), 400, true)
  const hmac = new Uint8Array(32)
  await comprobarRespuesta(await enviar(await new SignJWT(validos).setProtectedHeader({ alg: 'HS256' }).sign(hmac)), 400, true)
  for (const texto of ['logout_token=%F0%80%80%80', 'logout_token=%zz',
    'logout_token=' + valido + '&logout_token=' + valido, 'otro=valor']) {
    await comprobarRespuesta(await fetch(ruta, { method: 'POST', body: texto,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }), 400, true)
  }
  await comprobarRespuesta(await enviar('a'.repeat(9000)), 400, true)
  await comprobarRespuesta(await enviar('no-es-un-jwt'), 400, true)
  await comprobarRespuesta(await fetch(ruta), 400, true)
  await comprobarRespuesta(await fetch(ruta, { method: 'POST', body: 'texto sin formulario' }), 400, true)
  await comprobarRespuesta(await fetch(ruta, { method: 'POST', body: 'logout_token=a.b.c',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Encoding': 'gzip' } }), 400, true)
  await comprobarRespuesta(await fetch(ruta, { method: 'POST', body: 'logout_token=a.b.c',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=iso-8859-1' } }), 400, true)
  const sinParserCompartido = await fetch(api + rutasIdentidad.salida, {
    method: 'POST', body: new URLSearchParams({ logout_token: valido }),
  })
  assert.equal(sinParserCompartido.status, 415)
  assert.equal(efectos.length, 1)

  const porSujeto = crearValidadorLogout({ ...cfg, cierreFederado: 'sid_o_sujeto' }, async () => new URL(emisor + '/jwks'))
  assert.equal((await porSujeto(await firmar({ sid: undefined }))).sujeto, 'sujeto-sintetico')
  // El cambio de clave se prueba después del intervalo de protección del JWKS remoto.
  await new Promise(resolve => setTimeout(resolve, 1050))
  llaves = [p2]
  assert.equal((await enviar(await firmar({}, segunda.privateKey, p2.kid))).status, 200)
  assert.ok(consultas >= 3)
  llaveDisponible = false
  const sinLlaves = crearValidadorLogout(cfg, async () => new URL(emisor + '/jwks'))
  await assert.rejects(sinLlaves(valido), { motivo: 'jwks' })
})

test('contrato OAuth preserva diagnósticos técnicos y devuelve 400 vacío en fallos internos', async (contexto) => {
  const secreto = 'detalle-interno-sintetico'
  const eventos: Parameters<Registrar>[0][] = []
  let falloValidacion: Error | undefined
  let falloBase: Error | undefined
  let efectos = 0
  let duplicado = false
  const cerrar = crearCierreFederado(async () => {
    if (falloValidacion) throw falloValidacion
    return { emisor: 'https://idp.example.invalid/realm', cliente: 'demo', jti: 'ficticio', sid: 'sesion', emitidoEn: new Date() }
  }, {
    async revocarFederada() {
      if (falloBase) throw falloBase
      if (duplicado) return 'duplicado'
      efectos++
      duplicado = true
      return 'aplicado'
    },
  })
  const app = crearAplicacion({ limiteJsonBytes: 16384 }, () => {}, async () => false, undefined,
    rutaCierreFederado(cerrar, (evento) => eventos.push(evento)))
  const api = await escuchar(contexto, createServer(app))
  const enviar = () => fetch(api + rutasIdentidad.cierreFederado, { method: 'POST',
    body: new URLSearchParams({ logout_token: 'a.b.c' }) })
  for (const motivo of ['jwks', 'conectividad'] as const) {
    falloValidacion = new ErrorCierreFederado(motivo)
    await comprobarRespuesta(await enviar(), 400)
  }
  falloValidacion = new Error(secreto)
  await comprobarRespuesta(await enviar(), 400)
  falloValidacion = undefined
  for (const codigo of ['57P03', 'ECONNREFUSED', '40001', 'XX000']) {
    falloBase = Object.assign(new Error(secreto), { code: codigo })
    await comprobarRespuesta(await enviar(), 400)
  }
  falloBase = undefined
  assert.equal(efectos, 0)
  await comprobarRespuesta(await enviar(), 200)
  await comprobarRespuesta(await enviar(), 200)
  assert.equal(efectos, 1)
  assert.deepEqual(eventos.map(e => e.evento === 'cierre_federado_fallido' && e.motivo), [
    'jwks', 'conectividad', 'inesperado', 'postgres_indisponible', 'conectividad', 'transaccion', 'persistencia',
  ])
  assert.doesNotMatch(JSON.stringify(eventos), /detalle-interno|a\.b\.c|example\.invalid|ficticio/)
  assert.equal((await fetch(api + '/api/v1/ready')).status, 503)
})
