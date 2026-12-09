import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { crearAplicacion } from '../src/app.ts'
import { crearIdentidad } from '../src/identidad/aplicacion/identidad.ts'
import { leerConfiguracionIdentidad, rutasIdentidad } from '../src/identidad/configuracion.ts'
import type { IdentidadExterna } from '../src/identidad/dominio/modelo.ts'
import { rutasDeIdentidad } from '../src/identidad/http/rutas.ts'
import { crearProveedorOidc } from '../src/identidad/infraestructura/oidc.ts'
import { repositoriosIdentidadPostgres } from '../src/identidad/infraestructura/postgres.ts'
import { leerConfiguracionPostgres } from '../src/postgres/configuracion.ts'
import { crearPoolPostgres } from '../src/postgres/pool.ts'
import type { Registrar } from '../src/registroTecnico.ts'
import { aplicarMigraciones } from '../scripts/migraciones.ts'

const origen = 'http://127.0.0.1:3101'
const emisor = 'http://127.0.0.1:18081/realms/cbc-lab-sintetico'
const hash = (valor: string) => createHash('sha256').update(valor).digest('hex')
const aleatorio = () => randomBytes(32).toString('base64url')

function leerCookie(respuesta: Response, nombre: string) {
  const entrada = respuesta.headers.getSetCookie().find((valor) => valor.startsWith(nombre + '='))
  assert.ok(entrada)
  return entrada.split(';')[0]!
}

function huella(cookie: string) {
  return hash(cookie.slice(cookie.indexOf('=') + 1))
}

async function solicitar(url: string, opciones: RequestInit = {}) {
  try {
    return await fetch(url, { ...opciones, redirect: 'manual', signal: AbortSignal.timeout(8000) })
  } catch {
    throw new Error('Falló una solicitud local del escenario sintético.')
  }
}

async function ingresoKeycloak(autorizacion: URL, clave: string) {
  assert.ok(autorizacion.href.startsWith(emisor + '/protocol/openid-connect/auth?'))
  const formulario = await solicitar(autorizacion.href)
  assert.equal(formulario.status, 200)
  const contenido = await formulario.text()
  const etiqueta = /<form\b(?=[^>]*\bid="kc-form-login")[^>]*>/.exec(contenido)?.[0] ?? ''
  const ruta = /\baction="([^"]+)"/.exec(etiqueta)?.[1]
  assert.ok(ruta)
  const login = new URL(ruta.replaceAll('&amp;', '&'), emisor)
  assert.ok(login.origin === new URL(emisor).origin)
  assert.ok(login.pathname === new URL(emisor).pathname + '/login-actions/authenticate')
  const cookies = formulario.headers.getSetCookie().map((valor) => valor.split(';')[0]).join('; ')
  const respuesta = await solicitar(login.href, {
    method: 'POST',
    headers: { Cookie: cookies },
    body: new URLSearchParams({ username: 'usuario-sintetico', password: clave }),
  })
  assert.ok(respuesta.status === 302 || respuesta.status === 303)
  const ubicacion = respuesta.headers.get('location')
  assert.ok(ubicacion && ubicacion.startsWith(origen + rutasIdentidad.retorno + '?'))
  return new URL(ubicacion)
}

test('Express, Keycloak y PostgreSQL reales completan identidad y ciclo de sesión', { timeout: 90000 }, async (contexto) => {
  assert.equal(process.env.CBC_PG_ENTORNO, 'pruebas')
  const config = leerConfiguracionIdentidad({
    CBC_OIDC_ISSUER: emisor,
    CBC_OIDC_CLIENT_ID: 'cbc-lab-web-local',
    CBC_OIDC_CLIENT_SECRET: process.env.CBC_ID_OIDC_SECRET,
    CBC_OIDC_REDIRECT_URI: origen + rutasIdentidad.retorno,
    CBC_OIDC_ORIGIN: origen + '/',
    CBC_OIDC_HTTP_LOCAL: 'true',
  })
  const clave = process.env.CBC_ID_DEMO_PASSWORD
  assert.ok(config && clave)
  const appPool = crearPoolPostgres(leerConfiguracionPostgres(process.env, 'app'), () => {})
  const migraciones = crearPoolPostgres(leerConfiguracionPostgres(process.env, 'migraciones'), () => {})
  let poolCerrado = false
  const usuarioId = randomUUID()
  const nombre = 'Usuario sintético de prueba de identidad'
  await aplicarMigraciones(migraciones)

  const repositorios = repositoriosIdentidadPostgres(appPool)
  const oidc = crearProveedorOidc(config)
  let verificada: IdentidadExterna | undefined
  const identidad = crearIdentidad({
    preparar: oidc.preparar,
    async verificar(...argumentos) {
      verificada = await oidc.verificar(...argumentos)
      return verificada
    },
  }, repositorios, repositorios, repositorios, config)
  const registros: Parameters<Registrar>[0][] = []
  const api = crearAplicacion({ limiteJsonBytes: 16384 }, (evento) => registros.push(evento),
    async () => true, rutasDeIdentidad(config, identidad))
  const servidor = createServer(api)
  contexto.after(async () => {
    await new Promise<void>((resolve) => servidor.close(() => resolve()))
    await migraciones.query('DELETE FROM cbc_infra.identidad_sesiones WHERE usuario_id = $1', [usuarioId])
    await migraciones.query('DELETE FROM cbc_infra.identidad_vinculos WHERE usuario_id = $1', [usuarioId])
    await migraciones.query('DELETE FROM cbc_infra.organizacion_usuarios WHERE id = $1', [usuarioId])
    await Promise.all([poolCerrado ? undefined : appPool.end(), migraciones.end()])
  })
  await new Promise<void>((resolve, reject) => {
    servidor.once('error', reject)
    servidor.listen(3101, '127.0.0.1', resolve)
  })

  async function iniciar() {
    const inicio = await solicitar(origen + rutasIdentidad.inicio)
    assert.equal(inicio.status, 302)
    const portal = new URL(inicio.headers.get('location') ?? '')
    assert.equal(portal.searchParams.get('code_challenge_method'), 'S256')
    assert.ok(inicio.headers.getSetCookie().some((valor) => /HttpOnly; SameSite=Lax/i.test(valor)))
    return { portal, prelogin: leerCookie(inicio, 'cbc_prelogin') }
  }

  async function enviarRetorno(retorno: URL, prelogin: string, sesion?: string) {
    return solicitar(retorno.href, { headers: { Cookie: [prelogin, sesion].filter(Boolean).join('; ') } })
  }

  async function entrar(esperado: number, anterior?: string) {
    const intento = await iniciar()
    const retorno = await ingresoKeycloak(intento.portal, clave!)
    const respuesta = await enviarRetorno(retorno, intento.prelogin, anterior)
    assert.equal(respuesta.status, esperado)
    return respuesta
  }

  function actual(sesion?: string) {
    return solicitar(origen + rutasIdentidad.actual, { headers: sesion ? { Cookie: sesion, 'X-Usuario-Id': randomUUID() } : {} })
  }

  async function salida(sesion: string, csrf?: string, sitio = origen) {
    return solicitar(origen + rutasIdentidad.salida, {
      method: 'POST',
      headers: { Origin: sitio, Cookie: sesion, ...(csrf ? { 'X-CSRF-Token': csrf } : {}) },
    })
  }

  const camposPrivados: string[] = [process.env.CBC_ID_OIDC_SECRET!, clave]
  await contexto.test('sin identidad previa o sin vínculo, mantiene errores genéricos', async () => {
    assert.equal((await actual()).status, 401)
    assert.equal((await solicitar(origen + rutasIdentidad.retorno + '?code=ficticio')).status, 400)
    const rechazada = await entrar(400)
    assert.match(await rechazada.text(), /solicitud_identidad_invalida/)
    assert.ok(verificada)
    await migraciones.query('INSERT INTO cbc_infra.organizacion_usuarios (id, nombre) VALUES ($1,$2)', [usuarioId, nombre])
    await migraciones.query(
      'INSERT INTO cbc_infra.identidad_vinculos (usuario_id, emisor, sujeto) VALUES ($1,$2,$3)',
      [usuarioId, verificada.emisor, verificada.sujeto],
    )
    const duplicado = async () => {
      await migraciones.query('INSERT INTO cbc_infra.identidad_vinculos (usuario_id, emisor, sujeto) VALUES ($1,$2,$3)',
        [usuarioId, emisor, verificada!.sujeto])
    }
    await assert.rejects(duplicado(), { code: '23505' })
    await assert.rejects(appPool.query("UPDATE cbc_infra.identidad_vinculos SET estado = 'inactivo'"), { code: '42501' })
  })

  let activa = ''
  await contexto.test('state de otro navegador, state inválido y replay concurrente se rechazan', async () => {
    const intento = await iniciar()
    const ajeno = await iniciar()
    const retorno = await ingresoKeycloak(intento.portal, clave)
    const variante = new URL(retorno)
    variante.searchParams.set('state', aleatorio())
    assert.equal((await enviarRetorno(variante, intento.prelogin)).status, 400)
    assert.equal((await enviarRetorno(retorno, ajeno.prelogin)).status, 400)
    const respuestas = await Promise.all([
      enviarRetorno(retorno, intento.prelogin), enviarRetorno(retorno, intento.prelogin),
    ])
    assert.deepEqual(respuestas.map((respuesta) => respuesta.status).sort(), [303, 400])
    activa = leerCookie(respuestas.find((respuesta) => respuesta.status === 303)!, 'cbc_sesion')
    camposPrivados.push(retorno.searchParams.get('code')!, intento.prelogin.split('=')[1]!, activa.split('=')[1]!)
    assert.equal((await enviarRetorno(retorno, intento.prelogin)).status, 400)
  })

  await contexto.test('transacciones vencidas, PKCE incorrecto y nonce incorrecto se rechazan', async () => {
    for (const caso of ['expirado', 'pkce', 'nonce'] as const) {
      const intento = await iniciar()
      const retorno = await ingresoKeycloak(intento.portal, clave)
      const asignacion = {
        expirado: "creado_en = now() - interval '2 minutes', expira_en = now() - interval '1 minute'",
        pkce: 'verificador = $2',
        nonce: 'nonce = $2',
      }[caso]
      const parametros = [huella(intento.prelogin), ...(caso === 'expirado' ? [] : [aleatorio()])]
      await migraciones.query('UPDATE cbc_infra.identidad_prelogin SET ' + asignacion + ' WHERE navegador_hash = $1', parametros)
      assert.equal((await enviarRetorno(retorno, intento.prelogin)).status, 400)
    }
  })

  await contexto.test('UUID desde el vínculo, protección contra fijación, rotación, CSRF y logout durable', async () => {
    const primera = await actual(activa)
    assert.equal(primera.status, 200)
    const actor = await primera.json() as { usuarioId: string; nombre: string; csrf: string }
    const csrf = actor.csrf
    assert.deepEqual(Object.keys(actor).sort(), ['csrf', 'nombre', 'usuarioId'])
    assert.equal(actor.usuarioId, usuarioId)
    assert.equal(actor.nombre, nombre)

    const cookieFijada = 'cbc_sesion=' + aleatorio()
    const nueva = leerCookie(await entrar(303, cookieFijada), 'cbc_sesion')
    assert.ok(nueva !== cookieFijada)
    assert.equal((await actual(cookieFijada)).status, 401)
    const rotada = leerCookie(await entrar(303, activa), 'cbc_sesion')
    assert.ok(rotada !== activa)
    assert.equal((await actual(activa)).status, 401)
    assert.equal((await salida(rotada, csrf)).status, 403)
    assert.equal((await salida(rotada)).status, 403)
    const actualRotada = await (await actual(rotada)).json() as { csrf: string }
    assert.equal((await salida(rotada, actualRotada.csrf, 'https://fuera.example.invalid')).status, 403)
    const concurrentes = await Promise.all([
      actual(rotada), salida(rotada, actualRotada.csrf), actual(rotada),
    ])
    assert.equal(concurrentes[1]?.status, 204)
    assert.equal((await actual(rotada)).status, 401)
    assert.equal((await salida(rotada)).status, 204)
    activa = nueva
  })

  await contexto.test('expiración absoluta e inactividad usan reloj de PostgreSQL y nunca prolongan el ID token', async () => {
    const fila = await migraciones.query<{ expira_en: Date }>(
      'SELECT expira_en FROM cbc_infra.identidad_sesiones WHERE sesion_hash = $1', [huella(activa)],
    )
    assert.ok(fila.rows[0] && verificada && fila.rows[0].expira_en <= verificada.autenticarHasta)
    await migraciones.query(`
      UPDATE cbc_infra.identidad_sesiones
      SET creado_en = now() - interval '2 minutes', inactiva_en = now() - interval '1 minute'
      WHERE sesion_hash = $1
    `, [huella(activa)])
    assert.equal((await actual(activa)).status, 401)
    activa = leerCookie(await entrar(303), 'cbc_sesion')
    await migraciones.query(`
      UPDATE cbc_infra.identidad_sesiones SET creado_en = now() - interval '2 minutes',
        inactiva_en = now() - interval '1 minute', expira_en = now() - interval '1 minute'
      WHERE sesion_hash = $1
    `, [huella(activa)])
    assert.equal((await actual(activa)).status, 401)
  })

  await contexto.test('bajas de usuario y de vínculo invalidan sesiones aunque se reactiven', async () => {
    activa = leerCookie(await entrar(303), 'cbc_sesion')
    await migraciones.query("UPDATE cbc_infra.organizacion_usuarios SET estado = 'inactivo' WHERE id = $1", [usuarioId])
    assert.equal((await actual(activa)).status, 401)
    await entrar(400)
    await migraciones.query("UPDATE cbc_infra.organizacion_usuarios SET estado = 'activo' WHERE id = $1", [usuarioId])
    assert.equal((await actual(activa)).status, 401)
    activa = leerCookie(await entrar(303), 'cbc_sesion')
    await migraciones.query("UPDATE cbc_infra.identidad_vinculos SET estado = 'inactivo' WHERE usuario_id = $1", [usuarioId])
    assert.equal((await actual(activa)).status, 401)
    await entrar(400)
    await migraciones.query("UPDATE cbc_infra.identidad_vinculos SET estado = 'activo' WHERE usuario_id = $1", [usuarioId])
    assert.equal((await actual(activa)).status, 401)
    activa = leerCookie(await entrar(303), 'cbc_sesion')
  })

  await contexto.test('fallo real del repositorio devuelve 503 sin tokens, credenciales ni detalles', async () => {
    await appPool.end()
    poolCerrado = true
    const fallida = await actual(activa)
    assert.equal(fallida.status, 503)
    const respuesta = await fallida.text()
    assert.match(respuesta, /identidad_no_disponible/)
    const salidaPublica = respuesta + JSON.stringify(registros)
    assert.ok(camposPrivados.every((valor) => valor && !salidaPublica.includes(valor)))
    assert.doesNotMatch(salidaPublica, /access_token|refresh_token|id_token|sesion_hash|verificador|nonce/)
  })
})
