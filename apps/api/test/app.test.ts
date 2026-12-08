import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import express from 'express'
import type { Express } from 'express'
import { crearAplicacion } from '../src/app.ts'
import { manejarErrores } from '../src/problemas.ts'
import type { Registrar } from '../src/registroTecnico.ts'

async function escuchar(contexto: TestContext, app: Express) {
  const servidor = createServer(app)
  await new Promise<void>((resolver, rechazar) => {
    servidor.once('error', rechazar)
    servidor.listen(0, '127.0.0.1', resolver)
  })
  contexto.after(() => new Promise<void>((resolver) => servidor.close(() => resolver())))
  const direccion = servidor.address()
  assert.ok(direccion && typeof direccion === 'object')
  return 'http://127.0.0.1:' + direccion.port
}

async function leerProblema(respuesta: Response) {
  const cuerpo: unknown = await respuesta.json()
  assert.ok(typeof cuerpo === 'object' && cuerpo !== null && 'codigo' in cuerpo && 'idCorrelacion' in cuerpo)
  return cuerpo
}

const silencio: Registrar = () => {}

test('puede crear aplicaciones independientes sin abrir un puerto', () => {
  const primera = crearAplicacion({ limiteJsonBytes: 64 }, silencio)
  const segunda = crearAplicacion({ limiteJsonBytes: 128 }, silencio)
  assert.equal(typeof primera, 'function')
  assert.notEqual(primera, segunda)
})

test('salud devuelve solo el estado y aplica cabeceras defensivas sin CORS abierto', async (contexto) => {
  const url = await escuchar(contexto, crearAplicacion({ limiteJsonBytes: 64 }, silencio))
  const respuesta = await fetch(url + '/api/v1/health', {
    headers: { Origin: 'https://origen-demo.test', 'X-Request-Id': 'id-no-confiable' },
  })

  assert.equal(respuesta.status, 200)
  assert.deepEqual(await respuesta.json(), { estado: 'ok' })
  assert.equal(respuesta.headers.get('cache-control'), 'no-store')
  assert.equal(respuesta.headers.get('x-content-type-options'), 'nosniff')
  assert.match(respuesta.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/)
  assert.equal(respuesta.headers.get('x-powered-by'), null)
  assert.equal(respuesta.headers.get('access-control-allow-origin'), null)
  assert.match(respuesta.headers.get('x-request-id') ?? '', /^[0-9a-f-]{36}$/)
})

test('rutas ausentes devuelven 404 con correlación y el log omite datos de entrada', async (contexto) => {
  const eventos: Parameters<Registrar>[0][] = []
  const url = await escuchar(contexto, crearAplicacion({ limiteJsonBytes: 64 }, (evento) => eventos.push(evento)))
  const respuesta = await fetch(url + '/ruta-privada-ficticia?valor=secreto-sintetico', {
    headers: { Authorization: 'Bearer credencial-sintetica' },
  })

  assert.equal(respuesta.status, 404)
  assert.match(respuesta.headers.get('content-type') ?? '', /^application\/problem\+json/)
  const cuerpo = await leerProblema(respuesta)
  const idCorrelacion = respuesta.headers.get('x-request-id')
  assert.equal(cuerpo.codigo, 'ruta_no_encontrada')
  assert.equal(cuerpo.idCorrelacion, idCorrelacion)
  assert.ok(eventos.some((evento) => evento.evento === 'solicitud' && evento.idCorrelacion === idCorrelacion))
  assert.doesNotMatch(JSON.stringify([cuerpo, eventos]), /privada-ficticia|secreto-sintetico|credencial-sintetica/)
})

test('rechaza JSON malformado sin revelar su cuerpo', async (contexto) => {
  const url = await escuchar(contexto, crearAplicacion({ limiteJsonBytes: 64 }, silencio))
  const respuesta = await fetch(url + '/ruta-ficticia', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"dato":"contenido-sintetico"',
  })

  assert.equal(respuesta.status, 400)
  const cuerpo = await respuesta.text()
  assert.match(cuerpo, /solicitud_invalida/)
  assert.doesNotMatch(cuerpo, /contenido-sintetico/)
})

test('aplica el límite al JSON con longitud declarada y sin ella', async (contexto) => {
  const url = await escuchar(contexto, crearAplicacion({ limiteJsonBytes: 32 }, silencio))
  const cuerpo = JSON.stringify({ dato: 'x'.repeat(40) })
  const conLongitud = await fetch(url + '/ruta-ficticia', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: cuerpo,
  })
  assert.equal(conLongitud.status, 413)
  assert.equal((await leerProblema(conLongitud)).codigo, 'cuerpo_demasiado_grande')

  const flujo = new ReadableStream({
    start(controlador) {
      controlador.enqueue(new TextEncoder().encode(cuerpo))
      controlador.close()
    },
  })
  const fragmentada = await fetch(url + '/ruta-ficticia', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: flujo, duplex: 'half',
  })
  assert.equal(fragmentada.status, 413)
  assert.equal((await leerProblema(fragmentada)).codigo, 'cuerpo_demasiado_grande')
})

test('rechaza cuerpos de otros tipos sin interpretarlos', async (contexto) => {
  const url = await escuchar(contexto, crearAplicacion({ limiteJsonBytes: 32 }, silencio))
  const respuesta = await fetch(url + '/ruta-ficticia', {
    method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'contenido-sintetico',
  })
  assert.equal(respuesta.status, 415)
  assert.equal((await leerProblema(respuesta)).codigo, 'formato_no_admitido')
})

test('el middleware central traduce errores inesperados sin exponer mensajes ni trazas', async (contexto) => {
  const eventos: Parameters<Registrar>[0][] = []
  const appDePrueba = express()
  appDePrueba.get('/error-sintetico', async () => {
    throw new Error('credencial-sintetica y ruta-de-prueba')
  })
  appDePrueba.use(manejarErrores((evento) => eventos.push(evento)))
  const url = await escuchar(contexto, appDePrueba)
  const respuesta = await fetch(url + '/error-sintetico')
  const cuerpo = await leerProblema(respuesta)

  assert.equal(respuesta.status, 500)
  assert.equal(cuerpo.codigo, 'error_interno')
  assert.equal(cuerpo.idCorrelacion, respuesta.headers.get('x-request-id'))
  assert.equal(eventos.length, 1)
  assert.doesNotMatch(JSON.stringify([cuerpo, eventos]), /credencial-sintetica|ruta-de-prueba|stack/i)
})

test('readiness devuelve 503 sin diagnóstico interno y liveness sigue disponible', async (contexto) => {
  const url = await escuchar(contexto, crearAplicacion({ limiteJsonBytes: 64 }, silencio, async () => {
    throw new Error('detalle-sintetico-privado')
  }))
  const readiness = await fetch(url + '/api/v1/ready')
  assert.equal(readiness.status, 503)
  assert.deepEqual(await readiness.json(), { estado: 'no_disponible' })
  assert.equal((await fetch(url + '/api/v1/health')).status, 200)
})
