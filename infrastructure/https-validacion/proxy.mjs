import { constants } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer as http, request as solicitar } from 'node:http'
import { createServer as https } from 'node:https'
import { connect, createServer as tcp } from 'node:net'

export const aplicacion = 'https://app.cbc.test:3443'
export const origenFederado = 'https://app.cbc.test:4444'
export const proveedor = 'https://idp.cbc.test:4443'
export const externo = 'https://externo.test:3443'
export const identidad = '/api/v1/identidad'
export const receptor = identidad + '/backchannel-logout'
export const entregas = []
export const fallosTlsFederado = []
export const cierresTlsSinHttp = []
export const callbacks = []
export const retornosDiferidos = new Map()

const ui = `<!doctype html><html lang="es"><meta charset="utf-8">
<title>Prueba sintética de identidad</title>
<h1>Prueba sintética de identidad</h1>
<a href="${identidad}/inicio">Iniciar sesión</a>
<a href="/cuenta">Cuenta</a> <a href="/otra">Otra página</a>
<p id="resultado" aria-live="polite"></p>
<button id="salir" type="button">Cerrar sesión</button>
<script type="module">
const salida = document.querySelector('#resultado')
let csrf
const sesion = await fetch('${identidad}/actual', {cache:'no-store'})
salida.textContent = sesion.ok ? 'Sesión activa' : 'Sin sesión'
if (sesion.ok) ({csrf} = await sesion.json())
document.querySelector('#salir').onclick = async () => {
  const respuesta = await fetch('${identidad}/salida', {
    method:'POST', headers:{'X-CSRF-Token':csrf ?? ''}
  })
  if (respuesta.status === 204) location.assign('/')
}
</script></html>`

const certificado = {
  key: readFileSync('/confianza/servidor.key'),
  cert: readFileSync('/confianza/servidor.crt'),
  minVersion: 'TLSv1.2',
}

function reenviar(solicitud, respuesta, origen, host, puerto, evento) {
  const headers = { ...solicitud.headers }
  for (const nombre of Object.keys(headers)) {
    if (nombre === 'forwarded' || nombre.startsWith('x-forwarded-') ||
      ['connection', 'proxy-connection', 'upgrade', 'x-real-ip'].includes(nombre)) delete headers[nombre]
  }
  const publico = new URL(origen)
  headers.host = publico.host
  if (origen === proveedor) {
    headers['x-forwarded-host'] = publico.host
    headers['x-forwarded-port'] = publico.port
    headers['x-forwarded-proto'] = 'https'
    headers['x-forwarded-for'] = solicitud.socket.remoteAddress
  }
  const destino = solicitar({ host, port: puerto, path: solicitud.url, headers, method: solicitud.method }, (datos) => {
    if (evento) {
      evento.confirmado = performance.now()
      evento.estado = datos.statusCode
      evento.cache = datos.headers['cache-control']
    }
    respuesta.writeHead(datos.statusCode, evento?.partes ? { ...datos.headers, connection: 'close' } : datos.headers)
    datos.pipe(respuesta)
  })
  destino.on('error', () => { if (!respuesta.headersSent) respuesta.writeHead(502); respuesta.end() })
  solicitud.pipe(destino)
}

function pagina(respuesta, contenido) {
  respuesta.writeHead(200, {
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'self'; script-src 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  }).end(contenido)
}

export async function iniciarInfraestructura() {
  const conexiones = new Set()
  let postgresDisponible = true
  const relay = tcp((cliente) => {
    if (!postgresDisponible) { cliente.destroy(); return }
    const postgres = connect(5432, 'postgres')
    conexiones.add(cliente)
    conexiones.add(postgres)
    cliente.on('error', () => postgres.destroy())
    postgres.on('error', () => cliente.destroy())
    cliente.on('close', () => { conexiones.delete(cliente); postgres.destroy() })
    postgres.on('close', () => { conexiones.delete(postgres); cliente.destroy() })
    cliente.pipe(postgres).pipe(cliente)
  })
  function servirAplicacion(req, res, origen) {
    if (origen === origenFederado && req.url !== receptor) { res.writeHead(404).end(); return }
    if (req.headers.host === new URL(externo).host) { pagina(res, '<!doctype html><html lang="es"><title>Origen sintético externo</title>Origen externo</html>'); return }
    if (req.headers.host !== new URL(origen).host) { res.writeHead(421).end(); return }
    const ruta = (req.url ?? '').split('?')[0]
    if (ruta.startsWith('/api/') || ruta.startsWith('/health/')) {
      let evento
      if (ruta === identidad + '/retorno') {
        const marca = /(?:^|;\s*)cbc_validacion=([a-f0-9]{32})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1]
        if (retornosDiferidos.has(marca)) {
          retornosDiferidos.set(marca, new URL(req.url, aplicacion))
          pagina(res, '<!doctype html><html lang="es"><title>Retorno sintético diferido</title>Retorno sintético diferido</html>')
          return
        }
        evento = { recibido: performance.now() }
        callbacks.push(evento)
      }
      if (ruta === receptor && req.method === 'POST') {
        evento = { recibido: performance.now(), partes: [], tieneCookie: Boolean(req.headers.cookie) }
        let bytes = 0
        req.on('data', parte => {
          bytes += parte.length
          if (bytes <= 16384) evento.partes.push(parte)
        })
        entregas.push(evento)
      }
      reenviar(req, res, aplicacion, '127.0.0.1', 3001, evento)
      return
    }
    if (['/', '/cuenta', '/otra'].includes(ruta)) { pagina(res, ui); return }
    res.writeHead(404).end()
  }
  const app = https(certificado, (req, res) => servirAplicacion(req, res, aplicacion))
  const insumosFederados = { ...certificado, secureOptions: constants.SSL_OP_NO_TICKET }
  const conexionesConHttp = new WeakSet()
  const federado = https(insumosFederados, (req, res) => {
    conexionesConHttp.add(req.socket)
    servirAplicacion(req, res, origenFederado)
  })
  federado.on('tlsClientError', () => fallosTlsFederado.push(performance.now()))
  federado.on('secureConnection', socket => {
    socket.once('close', () => {
      if (!conexionesConHttp.has(socket)) cierresTlsSinHttp.push(performance.now())
    })
  })
  const idp = https(certificado, (req, res) => {
    if (req.headers.host !== new URL(proveedor).host) { res.writeHead(421).end(); return }
    reenviar(req, res, proveedor, 'keycloak', 8080)
  })
  const vencido = https({ ...certificado, cert: readFileSync('/confianza/expirado.crt') }, (_req, res) => res.writeHead(200).end())
  const sinTls = http((req, res) => {
    const llegoSesion = /(?:^|;\s*)__Host-cbc_sesion=/.test(req.headers.cookie ?? '')
    res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end(String(llegoSesion))
  })
  await Promise.all([[relay, 55433, '127.0.0.1'], [app, 3443], [idp, 4443], [sinTls, 3080], [vencido, 3445], [federado, 4444]]
    .map(([servidor, puerto, host]) => new Promise((resolve, reject) => {
      servidor.once('error', reject).listen(puerto, host, resolve)
    })))
  return {
    certificadoFederado(nombre) {
      federado.setSecureContext({ ...insumosFederados, cert: readFileSync('/confianza/' + nombre + '.crt') })
    },
    postgres(disponible) {
      postgresDisponible = disponible
      if (!disponible) for (const conexion of conexiones) conexion.destroy()
    },
  }
}
