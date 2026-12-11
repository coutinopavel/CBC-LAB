import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { setTimeout as esperar } from 'node:timers/promises'
import { chromium } from '/opt/navegador/node_modules/playwright/index.mjs'
import { Pool } from 'pg'
import { comprobarDemoHttps, prepararDemoHttps } from './demo.mjs'
import { aplicarMigraciones } from '../../apps/api/scripts/migraciones.ts'
import { aplicacion, proveedor, externo, origenFederado, identidad, receptor, entregas, callbacks, fallosTlsFederado, cierresTlsSinHttp, retornosDiferidos, iniciarInfraestructura } from './proxy.mjs'

const emisor = process.env.CBC_OIDC_ISSUER
const rutaActual = identidad + '/actual'
const rutaSalida = identidad + '/salida'
const sesion = '__Host-cbc_sesion'
const prelogin = '__Host-cbc_prelogin'
const uid = randomUUID()
const pool = new Pool({
  host: '127.0.0.1', port: 55433, database: 'cbc_lab_pruebas',
  user: 'cbc_migraciones', password: process.env.CBC_PG_MIGRACIONES_PASSWORD,
  connectionTimeoutMillis: 2000,
})
// Un fallo inducido puede cerrar conexiones ociosas. Evita el volcado del cliente pg.
let erroresPool = 0
pool.on('error', () => { erroresPool++ })
const ms = v => Math.round(v)
const hash = valor => createHash('sha256').update(valor).digest('hex')
let paso = 'inicio'
let api
let navegador
const registrosApi = []
let registroApiInvalido = false

function verificar(valor, criterio) {
  if (!valor) {
    const error = new Error(criterio)
    error.name = 'CriterioIncumplido'
    throw error
  }
}

async function escenario(nombre, ejecutar) {
  paso = nombre
  const resultado = await ejecutar()
  console.log(JSON.stringify({ escenario: nombre, correcto: true, ...resultado }))
}

async function hasta(comprobar, limite = 10000, intervalo = 25) {
  const fin = performance.now() + limite
  do {
    if (await comprobar()) return
    await esperar(intervalo)
  } while (performance.now() < fin)
  throw new Error('tiempo de espera agotado')
}

function iniciarApi() {
  api = spawn(process.execPath, ['apps/api/src/server.ts'], {
    stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NODE_ENV:'test', CBC_DEMO_AUTORIZACION:'true' },
  })
  const clavesTecnicas = new Set(['evento', 'idCorrelacion', 'metodo', 'estado', 'duracionMs', 'codigo', 'motivo', 'mensaje', 'puerto'])
  api.stderr.on('data', () => { registroApiInvalido = true })
  createInterface({ input: api.stdout }).on('line', linea => {
    try {
      const entrada = JSON.parse(linea)
      if (Object.keys(entrada).some(clave => !clavesTecnicas.has(clave)) ||
        secretosORegistroPrivado(linea)) registroApiInvalido = true
      registrosApi.push(entrada.evento)
    } catch {
      registroApiInvalido = true
    }
  })
  return hasta(async () => {
    const respuesta = await fetch(aplicacion + '/api/v1/ready').catch(() => null)
    return respuesta?.status === 200
  })
}

async function detenerApi() {
  if (api && api.exitCode === null) {
    const fin = once(api, 'exit')
    api.kill('SIGTERM')
    verificar((await fin)[0] === 0, 'cierre ordenado')
  }
}

function ajustarConfianza() {
  const nss = process.env.HOME + '/.pki/nssdb'
  mkdirSync(nss, { recursive: true, mode: 0o700 })
  execFileSync('certutil', ['-N', '--empty-password', '-d', 'sql:' + nss], { stdio: 'ignore' })
  execFileSync('certutil', ['-A', '-d', 'sql:' + nss, '-n', 'CBC-LAB CA de prueba', '-t', 'C,,', '-i', '/confianza/ca.crt'], { stdio: 'ignore' })
}

async function errorCertificado(pagina, url, esperado) {
  const error = await pagina.goto(url, { timeout: 10000 }).then(() => '', fallo => fallo.message)
  verificar(error.includes(esperado), 'Chromium debe rechazar el certificado esperado')
}

async function navegadorNuevo() {
  return chromium.launch({ channel: 'chromium' })
}

async function comprobarUI(pagina, texto) {
  await pagina.locator('#resultado').filter({ hasText: texto }).waitFor({ timeout: 7000 })
}

async function entrar(contexto) {
  await contexto.clearCookies({ domain: /idp\.cbc\.test$/ })
  const pagina = await contexto.newPage()
  const inicio = performance.now()
  await pagina.goto(aplicacion)
  const solicitada = pagina.waitForRequest(req => req.url().startsWith(emisor + '/protocol/openid-connect/auth?'))
  const preloginEmitido = pagina.waitForResponse(res => res.url() === aplicacion + identidad + '/inicio')
  await pagina.getByRole('link', { name: 'Iniciar sesión' }).click()
  const autorizacion = new URL((await solicitada).url())
  const atributosPrevios = (await preloginEmitido).headersArray()
  verificar(autorizacion.origin === proveedor &&
    autorizacion.searchParams.get('redirect_uri') === aplicacion + identidad + '/retorno' &&
    autorizacion.searchParams.get('code_challenge_method') === 'S256' &&
    Boolean(autorizacion.searchParams.get('code_challenge')), 'redirección exacta con S256')
  await pagina.waitForURL(url => url.origin === proveedor || url.href === aplicacion + '/cuenta')
  const previa = (await contexto.cookies(aplicacion)).find(c => c.name === prelogin)
  if (new URL(pagina.url()).origin === proveedor && await pagina.locator('#username').count()) {
    await pagina.locator('#username').fill('usuario-sintetico')
    await pagina.locator('#password').fill(process.env.CBC_ID_DEMO_PASSWORD)
    await pagina.locator('#kc-login').click()
  }
  await pagina.waitForURL(aplicacion + '/cuenta', { timeout: 15000 })
  await comprobarUI(pagina, 'Sesión activa')
  const actual = (await contexto.cookies(aplicacion)).find(c => c.name === sesion)
  verificar(actual?.value && !((await contexto.cookies(aplicacion)).some(c => c.name === prelogin)), 'consumo de prelogin y emisión de sesión')
  const ultimo = callbacks.at(-1)
  verificar(ultimo?.estado === 303, 'retorno completo')
  return { pagina, previa, actual, atributosPrevios: await atributosPrevios, total: ms(performance.now() - inicio), creacion: ms(ultimo.confirmado - ultimo.recibido) }
}

async function diferirRetorno(contexto) {
  const pagina = await contexto.newPage()
  const marca = randomBytes(16).toString('hex')
  retornosDiferidos.set(marca, undefined)
  try {
    await contexto.addCookies([{ name: 'cbc_validacion', value: marca, url: aplicacion, secure: true, httpOnly: true, sameSite: 'Lax' }])
    await pagina.goto(aplicacion + identidad + '/inicio')
    if (new URL(pagina.url()).origin === proveedor) {
      await pagina.locator('#username').fill('usuario-sintetico')
      await pagina.locator('#password').fill(process.env.CBC_ID_DEMO_PASSWORD)
      await pagina.locator('#kc-login').click()
    }
    await hasta(() => Boolean(retornosDiferidos.get(marca)))
    const retorno = retornosDiferidos.get(marca)
    const previa = (await contexto.cookies(aplicacion)).find(c => c.name === prelogin)
    verificar(retorno.searchParams.has('code') && previa, 'código y prelogin de control')
    return { retorno, previa }
  } finally {
    retornosDiferidos.delete(marca)
    await contexto.clearCookies({ name: 'cbc_validacion' })
    await pagina.close()
  }
}

async function reproducirRetorno(intento, estado, sesionAnterior) {
  const cookies = [intento.previa, sesionAnterior].filter(Boolean).map(c => c.name + '=' + c.value)
  const respuesta = await fetch(intento.retorno, { redirect: 'manual', headers: { Cookie: cookies.join('; ') } })
  verificar(respuesta.status === estado, 'estado de validación de retorno HTTPS')
  return respuesta
}

async function consultar(pagina) {
  return pagina.evaluate(async ruta => {
    const inicio = performance.now()
    const r = await fetch(ruta, { cache: 'no-store' })
    return { estado: r.status, datos: await r.json(), ms: Math.round(performance.now() - inicio) }
  }, rutaActual)
}

function secretosORegistroPrivado(linea) {
  const secretos = Object.entries(process.env).filter(([clave]) => /PASSWORD|SECRET/.test(clave))
  return secretos.some(([, valor]) => valor && linea.includes(valor)) ||
    /authorization: bearer|set-cookie|logout_token=|code_verifier=|access_token|refresh_token|id_token|-----BEGIN .*PRIVATE KEY-----/i.test(linea)
}

async function autenticarAdmin() {
  const respuesta = await fetch(proveedor + '/realms/master/protocol/openid-connect/token', {
    method: 'POST', body: new URLSearchParams({
      grant_type: 'password', client_id: 'admin-cli', username: process.env.CBC_ID_ADMIN_USER,
      password: process.env.CBC_ID_ADMIN_PASSWORD,
    }),
  })
  const credencial = (await respuesta.json()).access_token
  verificar(respuesta.ok && Boolean(credencial), 'credencial administrativa sintética')
  return credencial
}

async function metadatosProveedor(credencial) {
  const discovery = await fetch(emisor + '/.well-known/openid-configuration')
  const configuracion = await discovery.json()
  const claves = await fetch(configuracion.jwks_uri)
  const jwks = await claves.json()
  const clientes = await admin(credencial, '/clients?clientId=cbc-lab-web-local')
  const cliente = (await clientes.json())[0]
  verificar(discovery.ok && configuracion.issuer === emisor && new URL(configuracion.jwks_uri).origin === proveedor &&
    claves.ok && jwks.keys.length > 0 && clientes.ok && cliente?.attributes?.['use.refresh.tokens'] === 'false' &&
    cliente.redirectUris?.join() === process.env.CBC_OIDC_REDIRECT_URI && cliente.webOrigins?.join() === aplicacion &&
    cliente.attributes?.['backchannel.logout.url'] === origenFederado + receptor &&
    cliente.attributes?.['backchannel.logout.session.required'] === 'true' &&
    cliente.attributes?.['pkce.code.challenge.method'] === 'S256', 'configuración efectiva de Keycloak')
  return { cliente: cliente.id, claves: jwks.keys.map(k => k.kid).sort(), urlFederada: cliente.attributes['backchannel.logout.url'] }
}

function admin(credencial, ruta, method = 'GET') {
  return fetch(proveedor + '/admin/realms/cbc-lab-sintetico' + ruta, {
    method, headers: { Authorization: 'Bearer ' + credencial },
  })
}

function reenviar(evento) {
  return fetch(aplicacion + receptor, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: Buffer.concat(evento.partes),
  })
}

function comprobarEntrega(evento, estado) {
  verificar(evento?.estado === estado && evento.cache === 'no-store' && !evento.tieneCookie,
    'contrato de entrega sin cookie y no-store')
}

async function sidDe(cookie) {
  const resultado = await pool.query('SELECT sid_oidc FROM cbc_infra.identidad_sesiones WHERE sesion_hash = $1', [hash(cookie.value)])
  verificar(Boolean(resultado.rows[0]?.sid_oidc), 'sesión vinculada al SID')
  return resultado.rows[0].sid_oidc
}

try {
  verificar(process.arch === process.env.CBC_C_ARCH && process.platform === 'linux', 'Chromium coincide con la arquitectura nativa del motor')
  const banco = await iniciarInfraestructura()
  await escenario('TLS no confiable en Chromium', async () => {
    navegador = await navegadorNuevo()
    const pagina = await navegador.newPage()
    await errorCertificado(pagina, aplicacion, 'ERR_CERT_AUTHORITY_INVALID')
    await errorCertificado(pagina, proveedor, 'ERR_CERT_AUTHORITY_INVALID')
    await navegador.close()
    navegador = undefined
  })
  ajustarConfianza()
  navegador = await navegadorNuevo()
  const a = await navegador.newContext()
  const b = await navegador.newContext()
  await escenario('TLS confiable, cadena, SAN, emisor y descubrimiento', async () => {
    const pagina = await a.newPage()
    verificar((await pagina.goto(aplicacion))?.status() === 200, 'certificado aceptado')
    await errorCertificado(pagina, 'https://nombre-invalido.cbc.test:3443', 'ERR_CERT_COMMON_NAME_INVALID')
    await errorCertificado(pagina, 'https://app.cbc.test:3445', 'ERR_CERT_DATE_INVALID')
    for (const [url, codigo] of [
      ['https://nombre-invalido.cbc.test:3443', 'ERR_TLS_CERT_ALTNAME_INVALID'],
      ['https://app.cbc.test:3445', 'CERT_HAS_EXPIRED'],
    ]) {
      verificar(await fetch(url).then(() => false, e => e.cause?.code === codigo), 'Node rechaza certificado inválido')
    }
    const discovery = await fetch(emisor + '/.well-known/openid-configuration')
    const datos = await discovery.json()
    verificar(discovery.ok && datos.issuer === emisor && new URL(datos.jwks_uri).origin === proveedor, 'descubrimiento exacto')
    verificar((await (await fetch(datos.jwks_uri)).json()).keys.length > 0, 'JWKS por TLS')
    await pagina.close()
    return { chromium: navegador.version(), node: process.version, plataforma: process.arch }
  })
  paso = 'migraciones y vínculo sintético'
  const migraciones = await aplicarMigraciones(pool)
  console.log(JSON.stringify({ escenario: paso, correcto: true, migraciones }))
  paso = 'credencial administrativa y consulta por HTTPS'
  let credencial = await autenticarAdmin()
  const usuarios = await admin(credencial, '/users?username=usuario-sintetico&exact=true')
  const sujeto = (await usuarios.json())[0]?.id
  verificar(usuarios.ok && Boolean(sujeto), 'usuario sintético importado')
  await pool.query('INSERT INTO cbc_infra.organizacion_usuarios (id, nombre) VALUES ($1,$2)', [uid, 'Usuario sintético HTTPS'])
  await metadatosProveedor(credencial)
  paso = 'arranque y readiness de la API'
  await iniciarApi()
  await escenario('Usuario sin vínculo interno por callback HTTPS', async () => {
    const contexto = await navegador.newContext()
    await reproducirRetorno(await diferirRetorno(contexto), 400)
    await contexto.close()
  })
  await pool.query('INSERT INTO cbc_infra.identidad_vinculos (usuario_id, emisor, sujeto) VALUES ($1,$2,$3)', [uid, emisor, sujeto])

  let capturaA
  let capturaB
  await escenario('Acceso inicial y OIDC completo en Chromium, cookies y UUID', async () => {
    const inicial = await a.newPage()
    await inicial.goto(aplicacion)
    await comprobarUI(inicial, 'Sin sesión')
    verificar((await consultar(inicial)).estado === 401, 'acceso inicial denegado')
    await inicial.close()
    capturaA = await entrar(a)
    capturaB = await entrar(b)
    const { pagina, previa, actual } = capturaA
    verificar(!capturaA.atributosPrevios.some(h => h.name.toLowerCase() === 'set-cookie' && /;\s*domain=/i.test(h.value)), 'prelogin host-only')
    verificar(previa?.httpOnly && previa.secure && actual.httpOnly && actual.secure && actual.sameSite === 'Lax' &&
      actual.path === '/' && actual.domain === 'app.cbc.test' && actual.expires > Date.now() / 1000,
      'atributos de cookies')
    verificar(previa.value !== actual.value && actual.value !== capturaB.actual.value, 'identificadores distintos')
    const consulta = await consultar(pagina)
    verificar(consulta.estado === 200 && consulta.datos.usuarioId === uid &&
      Object.keys(consulta.datos).sort().join() === 'csrf,nombre,usuarioId', 'UUID interno y respuesta mínima')
    verificar(await pagina.evaluate(() => !document.cookie.includes('cbc_sesion') &&
      localStorage.length === 0 && sessionStorage.length === 0), 'sin acceso JS a cookie ni almacenamiento')
    const http = await a.newPage()
    await http.goto('http://app.cbc.test:3080')
    verificar((await http.locator('body').innerText()).trim() === 'false', 'cookie Secure no transmitida por HTTP')
    await http.close()
    return { totalA: capturaA.total, totalB: capturaB.total, retornoA: capturaA.creacion, retornoB: capturaB.creacion, consulta: consulta.ms }
  })

  await escenario('Piloto RBAC HTTPS en Chromium con sesión, ámbito, origen y CSRF', async () => {
    const datos = await prepararDemoHttps(pool,uid)
    const sesionActual = await consultar(capturaA.pagina)
    const anonimo = await navegador.newContext()
    try {
      await comprobarDemoHttps(capturaA.pagina,anonimo,aplicacion,datos,sesionActual.datos.csrf)
    } finally {
      await anonimo.close()
    }
  })

  await escenario('Recarga, pestaña, historial, reinicio de API y contenido mixto', async () => {
    const pagina = capturaA.pagina
    const solicitudesInseguras = []
    const observar = solicitud => { if (solicitud.url().startsWith('http:')) solicitudesInseguras.push(true) }
    a.on('request', observar)
    await pagina.reload()
    await comprobarUI(pagina, 'Sesión activa')
    await pagina.getByRole('link', { name: 'Otra página' }).click()
    await comprobarUI(pagina, 'Sesión activa')
    await pagina.goBack()
    await comprobarUI(pagina, 'Sesión activa')
    const pestana = await a.newPage()
    await pestana.goto(aplicacion + '/cuenta')
    await comprobarUI(pestana, 'Sesión activa')
    await detenerApi()
    await iniciarApi()
    verificar((await consultar(pestana)).estado === 200 && !solicitudesInseguras.length, 'sesión persistente y subrecursos HTTPS')
    a.off('request', observar)
    await pestana.close()
    const original = capturaA.actual
    capturaA = await entrar(a)
    verificar(capturaA.actual.value !== original.value && (await consultar(capturaA.pagina)).estado === 200,
      'reautenticación rota el identificador de sesión')
    verificar((await fetch(aplicacion + rutaActual, { headers: { Cookie: sesion + '=' + original.value } })).status === 401,
      'identificador anterior revocado al rotar')
  })

  await escenario('CORS, preflight, Origin, CSRF y encabezados reenviados', async () => {
    const pagina = capturaA.pagina
    const csrf = (await consultar(pagina)).datos.csrf
    for (const valor of [null, 'valor-sintetico-incorrecto']) {
      const estado = await pagina.evaluate(async ({ ruta, valor }) => (await fetch(ruta, {
        method: 'POST', headers: valor ? { 'X-CSRF-Token': valor } : {},
      })).status, { ruta: rutaSalida, valor })
      verificar(estado === 403, 'rechazo CSRF')
    }
    const ajena = await a.newPage()
    await ajena.goto(externo)
    const bloqueo = await ajena.evaluate(async ({ destino, csrf }) => {
      const intentos = [
        fetch(destino + '/actual', { credentials: 'include' }),
        fetch(destino + '/salida', { method: 'POST', credentials: 'include', headers: { 'X-CSRF-Token': csrf } }),
      ]
      return (await Promise.allSettled(intentos)).every(r => r.status === 'rejected')
    }, { destino: aplicacion + identidad, csrf })
    verificar(bloqueo, 'CORS bloquea lectura y POST con preflight')
    const origen = { Origin: externo, Cookie: sesion + '=' + capturaA.actual.value, 'X-CSRF-Token': csrf }
    for (const valor of [externo, 'null']) {
      verificar((await fetch(aplicacion + rutaSalida, { method: 'POST', headers: { ...origen, Origin: valor } })).status === 403,
        'rechazo Origin aunque cookie y CSRF sean válidos')
    }
    const formulario = ajena.waitForResponse(res => res.url() === aplicacion + rutaSalida && res.request().method() === 'POST')
    await ajena.evaluate(url => {
      const form = document.createElement('form')
      form.method = 'POST'
      form.action = url
      document.body.append(form)
      form.submit()
    }, aplicacion + rutaSalida)
    verificar((await formulario).status() === 403, 'POST de formulario entre orígenes rechazado en navegador')
    const preflight = await fetch(aplicacion + rutaSalida, {
      method: 'OPTIONS', headers: { Origin: externo, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'x-csrf-token' },
    })
    verificar(!preflight.headers.has('access-control-allow-origin') && !preflight.headers.has('access-control-allow-credentials'), 'sin habilitación CORS')
    const inicio = await fetch(aplicacion + identidad + '/inicio?returnTo=https://externo.test', {
      redirect: 'manual', headers: { Forwarded: 'host=externo.test;proto=http', 'X-Forwarded-Host': 'externo.test', 'X-Forwarded-Proto': 'http' },
    })
    const salida = new URL(inicio.headers.get('location'))
    verificar(salida.origin === proveedor && salida.searchParams.get('redirect_uri') === process.env.CBC_OIDC_REDIRECT_URI &&
      inicio.headers.getSetCookie().some(c => c.startsWith(prelogin + '=') && c.includes('Secure')), 'origen fijo y cookie segura')
    const destinoFijo = await fetch(emisor + '/.well-known/openid-configuration', {
      headers: { 'X-Forwarded-Host': 'externo.test', 'X-Forwarded-Proto': 'http' },
    })
    verificar((await destinoFijo.json()).issuer === emisor, 'Keycloak no acepta host externo falsificado desde cliente')
    await ajena.close()
  })

  await escenario('Controles OIDC con Chromium, callbacks HTTPS y alteraciones controladas', async () => {
    const contexto = await navegador.newContext()
    const intento = await diferirRetorno(contexto)
    const stateErroneo = new URL(intento.retorno)
    stateErroneo.searchParams.set('state', randomBytes(32).toString('base64url'))
    await reproducirRetorno({ ...intento, retorno: stateErroneo }, 400)
    const huella = hash(intento.previa.value)
    const original = (await pool.query('SELECT verificador FROM cbc_infra.identidad_prelogin WHERE navegador_hash = $1', [huella])).rows[0].verificador
    const fijada = { name: sesion, value: randomBytes(32).toString('base64url') }
    const resultados = await Promise.all([303, 400].map(() => fetch(intento.retorno, {
      redirect: 'manual', headers: { Cookie: intento.previa.name + '=' + intento.previa.value + '; ' + fijada.name + '=' + fijada.value },
    })))
    verificar(resultados.map(r => r.status).sort().join() === '303,400', 'retorno concurrente único')
    const nuevo = resultados.find(r => r.status === 303)
    verificar(nuevo.headers.get('location') === '/cuenta' && nuevo.headers.getSetCookie().some(c =>
      c.startsWith(sesion + '=') && !c.includes(fijada.value) && !/;\s*domain=/i.test(c)), 'destino fijo y cookie host-only distinta ante fijación')
    await reproducirRetorno(intento, 400)
    const codigoReutilizado = await fetch(emisor + '/protocol/openid-connect/token', {
      method: 'POST', body: new URLSearchParams({
        grant_type: 'authorization_code', code: intento.retorno.searchParams.get('code'),
        code_verifier: original, redirect_uri: process.env.CBC_OIDC_REDIRECT_URI,
        client_id: process.env.CBC_OIDC_CLIENT_ID, client_secret: process.env.CBC_OIDC_CLIENT_SECRET,
      }),
    })
    verificar(codigoReutilizado.status === 400 && (await codigoReutilizado.json()).error === 'invalid_grant', 'Keycloak rechaza un código ya canjeado')
    for (const asignacion of [
      "creado_en = now() - interval '2 minutes', expira_en = now() - interval '1 minute'",
      'nonce = $2', 'verificador = $2',
    ]) {
      const fallido = await diferirRetorno(contexto)
      const parametros = [hash(fallido.previa.value)]
      if (asignacion.endsWith('$2')) parametros.push(randomBytes(32).toString('base64url'))
      await pool.query('UPDATE cbc_infra.identidad_prelogin SET ' + asignacion + ' WHERE navegador_hash = $1', parametros)
      await reproducirRetorno(fallido, 400)
    }
    await pool.query("UPDATE cbc_infra.organizacion_usuarios SET estado = 'inactivo' WHERE id = $1", [uid])
    try {
      await reproducirRetorno(await diferirRetorno(contexto), 400)
    } finally {
      await pool.query("UPDATE cbc_infra.organizacion_usuarios SET estado = 'activo' WHERE id = $1", [uid])
    }
    const inicio = await fetch(aplicacion + identidad + '/inicio', { redirect: 'manual' })
    const autenticacion = new URL(inicio.headers.get('location'))
    const sinPkce = new URL(autenticacion)
    sinPkce.searchParams.delete('code_challenge')
    sinPkce.searchParams.delete('code_challenge_method')
    const retornoNoRegistrado = new URL(autenticacion)
    retornoNoRegistrado.searchParams.set('redirect_uri', externo + '/cuenta')
    const sinDesafio = await fetch(sinPkce, { redirect: 'manual' })
    verificar(sinDesafio.status === 400 || (sinDesafio.status === 302 &&
      new URL(sinDesafio.headers.get('location')).searchParams.get('error') === 'invalid_request'),
      'Keycloak rechaza autenticación sin PKCE')
    verificar((await fetch(retornoNoRegistrado, { redirect: 'manual' })).status === 400, 'Keycloak rechaza redirect URI no registrada')
    await contexto.close()
  })

  await escenario('Revocación SID selectiva, segundo contexto y duplicados', async () => {
    // La prueba anterior desactivó y reactivó un actor. Usa sesiones nuevas.
    capturaA = await entrar(a)
    capturaB = await entrar(b)
    const sid = await sidDe(capturaA.actual)
    const indice = entregas.length
    const inicio = performance.now()
    const cierre = await admin(credencial, '/sessions/' + encodeURIComponent(sid), 'DELETE')
    verificar(cierre.status === 204, 'Keycloak cerró la sesión elegida')
    let primero401
    await hasta(async () => {
      if ((await consultar(capturaA.pagina)).estado !== 401) return false
      primero401 = performance.now()
      return true
    }, 5000, 25)
    await hasta(() => Boolean(entregas[indice]?.confirmado))
    const entrega = entregas[indice]
    comprobarEntrega(entrega, 200)
    verificar((await consultar(capturaB.pagina)).estado === 200, 'sesión independiente conservada')
    const duplicados = await Promise.all([reenviar(entrega), reenviar(entrega)])
    verificar(duplicados.every(r => r.status === 200 && r.headers.get('cache-control') === 'no-store'), 'replay válido concurrente idempotente')
    const invalido = await fetch(aplicacion + receptor, {
      method: 'POST', body: new URLSearchParams({ logout_token: 'token-sintetico-no-firmado' }),
    })
    verificar(invalido.status === 400 && invalido.headers.get('cache-control') === 'no-store', 'token inválido rechazado')
    const muestras = [{
      recepcion: ms(entrega.recibido - inicio), confirmacion: ms(entrega.confirmado - inicio),
      primer401: ms(primero401 - inicio),
    }]
    for (let i = 0; i < 2; i++) {
      const independiente = await navegador.newContext()
      const captura = await entrar(independiente)
      const sidNueva = await sidDe(captura.actual)
      const indiceNuevo = entregas.length
      const comienzo = performance.now()
      const terminada = await admin(credencial, '/sessions/' + encodeURIComponent(sidNueva), 'DELETE')
      verificar(terminada.status === 204, 'cierre selectivo de repetición')
      await hasta(async () => (await consultar(captura.pagina)).estado === 401, 5000, 25)
      const primeraDenegada = performance.now()
      await hasta(() => Boolean(entregas[indiceNuevo]?.confirmado))
      const entregaNueva = entregas[indiceNuevo]
      comprobarEntrega(entregaNueva, 200)
      muestras.push({ recepcion: ms(entregaNueva.recibido - comienzo), confirmacion: ms(entregaNueva.confirmado - comienzo),
        primer401: ms(primeraDenegada - comienzo) })
      await independiente.close()
    }
    return { muestras, sondeoMs: 25, objetivoDosSegundos: muestras.every(muestra => muestra.primer401 < 2000) }
  })

  await escenario('Logout local, eliminación de cookie y cierre de sesión previamente cerrada', async () => {
    const { pagina, actual } = capturaB
    const sid = await sidDe(actual)
    await pagina.locator('#salir').click()
    await pagina.waitForURL(aplicacion + '/')
    await comprobarUI(pagina, 'Sin sesión')
    verificar(!(await b.cookies(aplicacion)).some(c => c.name === sesion), 'eliminación de cookie')
    const repetida = await fetch(aplicacion + rutaActual, { headers: { Cookie: sesion + '=' + actual.value } })
    verificar(repetida.status === 401, 'cookie anterior revocada')
    const indice = entregas.length
    verificar((await admin(credencial, '/sessions/' + encodeURIComponent(sid), 'DELETE')).status === 204, 'cierre posterior en Keycloak')
    await hasta(() => Boolean(entregas[indice]?.confirmado))
    comprobarEntrega(entregas[indice], 200)
  })

  await escenario('Expiración real en PostgreSQL y cookie manipulada', async () => {
    capturaA = await entrar(a)
    await pool.query(`UPDATE cbc_infra.identidad_sesiones SET creado_en = now() - interval '2 minutes', inactiva_en = now() - interval '1 minute', expira_en = now() - interval '1 minute' WHERE sesion_hash = $1`,
      [hash(capturaA.actual.value)])
    verificar((await consultar(capturaA.pagina)).estado === 401, 'expiración comprobada por API')
    await a.addCookies([{ ...capturaA.actual, value: randomBytes(32).toString('base64url') }])
    verificar((await consultar(capturaA.pagina)).estado === 401, 'cookie manipulada rechazada')
  })

  await escenario('Cierre de todas las sesiones del usuario', async () => {
    capturaA = await entrar(a)
    capturaB = await entrar(b)
    const indice = entregas.length
    const cierre = await admin(credencial, '/users/' + encodeURIComponent(sujeto) + '/logout', 'POST')
    verificar(cierre.status === 204, 'Keycloak aceptó terminar todas las sesiones')
    await hasta(async () => (await consultar(capturaA.pagina)).estado === 401 && (await consultar(capturaB.pagina)).estado === 401, 5000, 25)
    const nuevas = entregas.slice(indice)
    verificar(nuevas.length >= 2, 'entregas independientes')
    nuevas.forEach(e => comprobarEntrega(e, 200))
    return { entregas: nuevas.length }
  })

  await escenario('Fallo PostgreSQL, readiness y reenvío tras recuperación', async () => {
    capturaA = await entrar(a)
    const sid = await sidDe(capturaA.actual)
    const indice = entregas.length
    banco.postgres(false)
    verificar((await fetch(aplicacion + '/api/v1/ready')).status === 503, 'readiness refleja PostgreSQL inaccesible')
    verificar((await admin(credencial, '/sessions/' + encodeURIComponent(sid), 'DELETE')).status === 204, 'cierre remoto durante caída')
    await hasta(() => Boolean(entregas[indice]?.confirmado))
    comprobarEntrega(entregas[indice], 400)
    banco.postgres(true)
    await hasta(async () => (await fetch(aplicacion + '/api/v1/ready')).status === 200)
    verificar((await consultar(capturaA.pagina)).estado === 200, 'sesión residual conservada al no haber commit')
    const ventana = 2400
    await esperar(ventana)
    verificar(entregas.length === indice + 1, 'sin reintentos durante ventana de observación')
    const residual = await pool.query(`
      SELECT floor(extract(epoch FROM least(expira_en, inactiva_en)-clock_timestamp())*1000)::integer AS ms
      FROM cbc_infra.identidad_sesiones WHERE sesion_hash = $1
    `, [hash(capturaA.actual.value)])
    verificar((await consultar(capturaA.pagina)).estado === 200 && residual.rows[0]?.ms > 0, 'vigencia residual medida en base')
    const reenvio = await reenviar(entregas[indice])
    verificar(reenvio.status === 200 && reenvio.headers.get('cache-control') === 'no-store', 'reenvío válido completa el cierre')
    verificar((await consultar(capturaA.pagina)).estado === 401, 'sin acceso después del reenvío')
    return { ventanaSinReintentosMs: ventana, vigenciaResidualMs: residual.rows[0].ms, alRecuperar: 200, trasReenvio: 401 }
  })
  await escenario('TLS saliente de Keycloak cambia solo el certificado del receptor', async () => {
    credencial = await autenticarAdmin()
    const resultados = []
    for (const [nombre, valido] of [['servidor', true], ['ca-ajena', false], ['nombre-incorrecto', false], ['expirado', false], ['servidor', true]]) {
      paso = 'TLS saliente de Keycloak / ' + nombre
      banco.certificadoFederado(nombre)
      const contexto = await navegador.newContext()
      const captura = await entrar(contexto)
      const sid = await sidDe(captura.actual)
      const indice = entregas.length
      const errores = fallosTlsFederado.length
      const cierresSinHttp = cierresTlsSinHttp.length
      const cierre = await admin(credencial, '/sessions/' + encodeURIComponent(sid), 'DELETE')
      verificar(cierre.status === 204, 'acción administrativa del proveedor')
      if (valido) {
        await hasta(() => Boolean(entregas[indice]?.confirmado))
        comprobarEntrega(entregas[indice], 200)
        verificar((await consultar(captura.pagina)).estado === 401 && fallosTlsFederado.length === errores,
          'TLS válido entrega y revoca')
      } else {
        await hasta(() => fallosTlsFederado.length > errores || cierresTlsSinHttp.length > cierresSinHttp)
        verificar(entregas.length === indice && (await consultar(captura.pagina)).estado === 200,
          'handshake fallido sin entrega HTTP ni revocación local')
      }
      resultados.push({ certificado: nombre, alertaTls: fallosTlsFederado.length > errores,
        cierreSinHttp: cierresTlsSinHttp.length > cierresSinHttp,
        httpReceptor: valido ? entregas[indice].estado : null, accesoLocal: valido ? 401 : 200 })
      await contexto.close()
    }
    return { resultados }
  })

  await escenario('Reinicio real de Keycloak y cierre selectivo HTTPS después de recuperar', async () => {
    credencial = await autenticarAdmin()
    const antes = await metadatosProveedor(credencial)
    const contextoA = await navegador.newContext()
    const contextoB = await navegador.newContext()
    const primero = await entrar(contextoA)
    const segundo = await entrar(contextoB)
    const sidA = await sidDe(primero.actual)
    const sidB = await sidDe(segundo.actual)
    async function sesionesProveedor() {
      const r = await admin(credencial, '/users/' + encodeURIComponent(sujeto) + '/sessions')
      verificar(r.ok, 'consulta administrativa de sesiones')
      return new Set((await r.json()).map(s => s.id))
    }
    const sesionesAntes = await sesionesProveedor()
    verificar(sidA !== sidB && sesionesAntes.has(sidA) && sesionesAntes.has(sidB) &&
      (await consultar(primero.pagina)).estado === 200 && (await consultar(segundo.pagina)).estado === 200,
      'dos sesiones independientes antes del reinicio')
    writeFileSync('/control/reiniciar', 'reiniciar\n', { flag: 'wx', mode: 0o600 })
    await hasta(() => existsSync('/control/reiniciado'), 120000, 250)
    credencial = await autenticarAdmin()
    const despues = await metadatosProveedor(credencial)
    verificar(JSON.stringify(antes) === JSON.stringify(despues), 'mismo cliente, destino y conjunto de claves tras reinicio')
    const sesionesDespues = await sesionesProveedor()
    verificar((await consultar(primero.pagina)).estado === 200 && (await consultar(segundo.pagina)).estado === 200,
      'sesiones locales existentes siguen activas')
    const contextoNuevo = await navegador.newContext()
    const nueva = await entrar(contextoNuevo)
    const sid = await sidDe(nueva.actual)
    const indice = entregas.length
    verificar((await admin(credencial, '/sessions/' + encodeURIComponent(sid), 'DELETE')).status === 204,
      'Keycloak aceptó el cierre de la nueva sesión')
    await hasta(() => Boolean(entregas[indice]?.confirmado))
    comprobarEntrega(entregas[indice], 200)
    verificar((await consultar(nueva.pagina)).estado === 401 && (await consultar(segundo.pagina)).estado === 200,
      'revocación selectiva tras reinicio y sesión independiente conservada')
    await Promise.all([contextoA.close(), contextoB.close(), contextoNuevo.close()])
    return { localesAntes: 2, localesDespues: 2,
      proveedorTrasReinicio: Number(sesionesDespues.has(sidA)) + Number(sesionesDespues.has(sidB)),
      nuevaRevocada: 401, independiente: 200 }
  })

  await escenario('Revocación administrativa local y sanitización desde el origen', async () => {
    const contexto = await navegador.newContext()
    const captura = await entrar(contexto)
    await pool.query("UPDATE cbc_infra.organizacion_usuarios SET estado = 'inactivo' WHERE id = $1", [uid])
    verificar((await consultar(captura.pagina)).estado === 401, 'baja administrativa local invalida el siguiente acceso')
    await pool.query("UPDATE cbc_infra.organizacion_usuarios SET estado = 'activo' WHERE id = $1", [uid])
    verificar((await consultar(captura.pagina)).estado === 401, 'reactivación no restaura la sesión')
    await contexto.close()
    verificar(erroresPool > 0 && registrosApi.includes('cierre_federado_fallido') && registrosApi.includes('solicitud') &&
      !registroApiInvalido, 'errores de conexión y eventos Express sanitizados en origen')
    return { erroresPoolContados: erroresPool, eventosExpressVerificados: registrosApi.length }
  })

} catch (error) {
  // Los mensajes de Playwright pueden contener URLs de callback y formularios.
  console.error(JSON.stringify({ escenario: paso, correcto: false,
    tipo: error.name, codigo: error.code, criterio: error.name === 'CriterioIncumplido' ? error.message : undefined, lugar: error.stack?.split('\n').find(l => /navegador\.mjs:\d+/.test(l))?.match(/navegador\.mjs:\d+/)?.[0] }))
  process.exitCode = 1
} finally {
  await navegador?.close()
  await detenerApi()
  await pool.end()
  for (const evento of entregas) for (const parte of evento.partes) parte.fill(0)
}
process.exit(process.exitCode ?? 0)
