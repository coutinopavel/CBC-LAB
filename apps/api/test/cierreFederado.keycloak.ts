import assert from 'node:assert/strict'
import type { TestContext } from 'node:test'
import { decodeProtectedHeader } from 'jose'
import { rutasIdentidad } from '../src/identidad/configuracion.ts'

interface SesionPrueba {
  cookie: string
  sid: string
  sujeto: string
  acceso: string
  identidad: string
}

export interface RegistroCierrePrueba {
  recibido: number
  confirmado?: number
}

interface EntornoPruebas {
  emisor: string
  entrar: () => Promise<SesionPrueba>
  consultar: (cookie: string) => Promise<Response>
  solicitar: (url: string, opciones?: RequestInit) => Promise<Response>
  registros: RegistroCierrePrueba[]
  respuestasFederadas: number[]
  readiness: () => Promise<number>
  pausar: () => Promise<void>
  reanudar: () => Promise<void>
  reenviar: () => Promise<Response>
  firmaUltima: () => string | undefined
  retrasarEntrega: (ms: number) => void
  restante: (cookie: string) => Promise<number>
  acotarVencimiento: (cookie: string) => Promise<void>
  infraestructura?: (accion: 'postgres-pausa' | 'postgres-reanuda' | 'keycloak-detiene' | 'keycloak-arranca') => Promise<void>
}

export async function verificarCierresKeycloak(t: TestContext, entorno: EntornoPruebas) {
  const { emisor, entrar, consultar, solicitar, registros, respuestasFederadas } = entorno
  const raiz = new URL(emisor).origin
  const respuesta = await solicitar(raiz + '/realms/master/protocol/openid-connect/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'password', client_id: 'admin-cli',
      username: process.env.CBC_ID_ADMIN_USER ?? '', password: process.env.CBC_ID_ADMIN_PASSWORD ?? '',
    }),
  })
  assert.equal(respuesta.status, 200)
  const { access_token: adminToken } = await respuesta.json() as { access_token: string }
  assert.ok(adminToken)
  const administrar = (ruta: string, metodo = 'GET', datos?: unknown) => solicitar(
    raiz + '/admin/realms/cbc-lab-sintetico' + ruta, {
      method: metodo,
      headers: { Authorization: 'Bearer ' + adminToken, ...(datos ? { 'Content-Type': 'application/json' } : {}) },
      body: datos ? JSON.stringify(datos) : undefined,
    })
  const cliente = await administrar('/clients?clientId=cbc-lab-web-local')
  assert.equal(cliente.status, 200)
  const clientes = await cliente.json() as { publicClient: boolean; frontchannelLogout: boolean; attributes: Record<string, string> }[]
  assert.equal(clientes.length, 1)
  const atributos = clientes[0]!.attributes
  assert.equal(clientes[0]!.publicClient, false)
  assert.equal(clientes[0]!.frontchannelLogout, false)
  assert.equal(atributos['backchannel.logout.url'], 'http://host.lima.internal:3101' + rutasIdentidad.cierreFederado)
  assert.equal(atributos['backchannel.logout.session.required'], 'true')
  assert.equal(atributos['use.refresh.tokens'], 'false')

  async function observar(caso: string, sesion: SesionPrueba, accionar: () => Promise<Response>, codigo = 204) {
    assert.equal((await consultar(sesion.cookie)).status, 200)
    const antes = registros.length
    const previas = respuestasFederadas.length
    const inicio = performance.now()
    const accion = accionar()
    let estado = 200
    while (estado === 200 && performance.now() - inicio < 8000) {
      await new Promise(resolve => setTimeout(resolve, 50))
      estado = (await consultar(sesion.cookie)).status
    }
    const primero401 = performance.now()
    assert.equal((await accion).status, codigo)
    assert.equal(estado, 401)
    assert.ok(respuestasFederadas.slice(previas).includes(200))
    const emision = registros.slice(antes).find(fila => fila.confirmado !== undefined)
    assert.ok(emision && emision.confirmado !== undefined)
    assert.equal((await consultar(sesion.cookie)).status, 401)
    console.log('EVIDENCIA_CIERRE ' + JSON.stringify({
      caso, hastaRecepcionMs: Math.round(emision.recibido - inicio),
      recepcionACommitMs: Math.round(emision.confirmado - emision.recibido),
      hasta401Ms: Math.round(primero401 - inicio), sondeoMs: 50, httpReceptor: respuestasFederadas.slice(previas),
    }))
  }

  await t.test('cierre individual con SID y sesión independiente del mismo usuario intacta', async () => {
    const independiente = await entrar()
    for (let repeticion = 0; repeticion < 3; repeticion++) {
      const objetivo = await entrar()
      await observar('sid-administrativo', objetivo, () => administrar('/sessions/' + encodeURIComponent(objetivo.sid), 'DELETE'))
      assert.equal((await consultar(independiente.cookie)).status, 200)
    }
  })

  await t.test('cierre de usuario y cierre administrativo del realm', async () => {
    const primera = await entrar()
    const segunda = await entrar()
    await observar('todas-del-usuario', primera, () => administrar('/users/' + encodeURIComponent(primera.sujeto) + '/logout', 'POST'))
    assert.equal((await consultar(segunda.cookie)).status, 401)
    const administrativo = await entrar()
    const antes = registros.length
    assert.equal((await administrar('/logout-all', 'POST')).status, 200)
    const sesiones = await administrar('/users/' + encodeURIComponent(administrativo.sujeto) + '/sessions')
    assert.equal(sesiones.status, 200)
    const estadoProveedor = await sesiones.json() as unknown[]
    await new Promise(resolve => setTimeout(resolve, 500))
    console.log('EVIDENCIA_EVENTO ' + JSON.stringify({ caso: 'administrativo-realm',
      notificaciones: registros.length - antes, sesionesProveedor: estadoProveedor.length,
      estado: (await consultar(administrativo.cookie)).status }))
  })

  await t.test('cierre iniciado en el proveedor y replay del token real', async () => {
    const sesion = await entrar()
    entorno.retrasarEntrega(120)
    await observar('cierre-del-usuario', sesion, () => solicitar(emisor + '/protocol/openid-connect/logout', {
      method: 'POST', body: new URLSearchParams({ id_token_hint: sesion.identidad }),
    }), 200)
    assert.equal((await entorno.reenviar()).status, 200)
    assert.equal((await consultar(sesion.cookie)).status, 401)
  })

  await t.test('revocación de access token y desactivación se observan por separado', async () => {
    const sesion = await entrar()
    const antes = registros.length
    const revocada = await solicitar(emisor + '/protocol/openid-connect/revoke', {
      method: 'POST', body: new URLSearchParams({ token: sesion.acceso, token_type_hint: 'access_token',
        client_id: 'cbc-lab-web-local', client_secret: process.env.CBC_ID_OIDC_SECRET ?? '' }),
    })
    assert.equal(revocada.status, 200)
    const estadoToken = (await consultar(sesion.cookie)).status
    console.log('EVIDENCIA_EVENTO ' + JSON.stringify({ caso: 'revocacion-access-token', notificaciones: registros.length - antes, estado: estadoToken }))
    const posteriores = registros.length
    const rutaUsuario = '/users/' + encodeURIComponent(sesion.sujeto)
    assert.equal((await administrar(rutaUsuario, 'PUT', { enabled: false })).status, 204)
    try {
      const usuario = await administrar(rutaUsuario)
      assert.equal(usuario.status, 200)
      assert.equal((await usuario.json() as { enabled: boolean }).enabled, false)
      const estadoBaja = (await consultar(sesion.cookie)).status
      console.log('EVIDENCIA_EVENTO ' + JSON.stringify({ caso: 'baja-usuario', notificaciones: registros.length - posteriores, estado: estadoBaja }))
    } finally {
      assert.equal((await administrar(rutaUsuario, 'PUT', { enabled: true })).status, 204)
    }
  })

  await t.test('Express detenido y reinicio conservan el vencimiento local ante falta de entrega', async () => {
    const objetivo = await entrar()
    const cantidad = registros.length
    assert.equal((await consultar(objetivo.cookie)).status, 200)
    await entorno.pausar()
    try {
      assert.equal((await administrar('/sessions/' + encodeURIComponent(objetivo.sid), 'DELETE')).status, 204)
    } finally {
      await entorno.reanudar()
    }
    await new Promise(resolve => setTimeout(resolve, 2400))
    assert.equal(registros.length, cantidad)
    assert.equal((await consultar(objetivo.cookie)).status, 200)
    const vigenciaRestanteMs = await entorno.restante(objetivo.cookie)
    await entorno.acotarVencimiento(objetivo.cookie)
    let estadoFinal = 200
    for (let intento = 0; intento < 20 && estadoFinal === 200; intento++) {
      await new Promise(resolve => setTimeout(resolve, 50))
      estadoFinal = (await consultar(objetivo.cookie)).status
    }
    assert.equal(estadoFinal, 401)
    console.log('EVIDENCIA_EVENTO ' + JSON.stringify({
      caso: 'express-detenido', reintentosObservados: registros.length - cantidad, ventanaObservacionMs: 2400,
      vigenciaRestanteMs, estado: 200, estadoTrasVencimientoControlado: estadoFinal,
    }))
  })

  await t.test('expiración del SSO ante un límite del proveedor reducido', async () => {
    const realm = await administrar('')
    assert.equal(realm.status, 200)
    const valores = await realm.json() as { ssoSessionIdleTimeout: number; ssoSessionMaxLifespan: number }
    const sesion = await entrar()
    const antes = registros.length
    assert.equal((await administrar('', 'PUT', { ssoSessionIdleTimeout: 1, ssoSessionMaxLifespan: 2 })).status, 204)
    try {
      await new Promise(resolve => setTimeout(resolve, 3100))
      const solicitud = await solicitar(emisor + '/protocol/openid-connect/token/introspect', {
        method: 'POST', body: new URLSearchParams({ token: sesion.acceso, client_id: 'cbc-lab-web-local',
          client_secret: process.env.CBC_ID_OIDC_SECRET ?? '' }),
      })
      assert.equal(solicitud.status, 200)
      assert.equal((await solicitud.json() as { active: boolean }).active, false)
      const estado = (await consultar(sesion.cookie)).status
      console.log('EVIDENCIA_EVENTO ' + JSON.stringify({ caso: 'expiracion-proveedor', notificaciones: registros.length - antes, estado }))
    } finally {
      assert.equal((await administrar('', 'PUT', {
        ssoSessionIdleTimeout: valores.ssoSessionIdleTimeout, ssoSessionMaxLifespan: valores.ssoSessionMaxLifespan,
      })).status, 204)
    }
  })

  await t.test('rotación real del firmante de Keycloak y revocación con la nueva clave', async () => {
    const anterior = await entrar()
    const viejoKid = decodeProtectedHeader(anterior.identidad).kid
    const realm = await administrar('')
    assert.equal(realm.status, 200)
    const { id } = await realm.json() as { id: string }
    const nueva = await administrar('/components', 'POST', {
      name: 'clave-sintetica-rotacion',
      parentId: id, providerId: 'rsa-generated', providerType: 'org.keycloak.keys.KeyProvider',
      config: { active: ['true'], enabled: ['true'], priority: ['250'], algorithm: ['RS256'], keySize: ['2048'] },
    })
    assert.equal(nueva.status, 201)
    const ubicacion = nueva.headers.get('location')
    assert.ok(ubicacion)
    const identificador = new URL(ubicacion, raiz).pathname.split('/').at(-1)
    assert.ok(identificador && /^[a-f0-9-]{36}$/i.test(identificador))
    try {
      await new Promise(resolve => setTimeout(resolve, 1200))
      const claves = await administrar('/keys')
      assert.equal(claves.status, 200)
      const nuevoKid = (await claves.json() as { active: Record<string, string> }).active.RS256
      assert.ok(viejoKid && nuevoKid && viejoKid !== nuevoKid)
      await observar('clave-rotada', anterior, () => administrar('/sessions/' + encodeURIComponent(anterior.sid), 'DELETE'))
      assert.ok(entorno.firmaUltima() === nuevoKid)
    } finally {
      assert.equal((await administrar('/components/' + identificador, 'DELETE')).status, 204)
    }
  })

  const controlar = entorno.infraestructura
  if (controlar) await t.test('indisponibilidad real de PostgreSQL y Keycloak, con recuperación', async () => {
    const objetivo = await entrar()
    const antes = registros.length
    const previas = respuestasFederadas.length
    await controlar('postgres-pausa')
    try {
      assert.equal(await entorno.readiness(), 503)
      assert.equal((await administrar('/sessions/' + encodeURIComponent(objetivo.sid), 'DELETE')).status, 204)
    } finally {
      await controlar('postgres-reanuda')
    }
    await new Promise(resolve => setTimeout(resolve, 2400))
    const fallos = registros.slice(antes)
    assert.ok(fallos.length >= 1 && fallos.every(x => x.confirmado === undefined))
    const estadosIntentos = respuestasFederadas.slice(previas)
    assert.ok(estadosIntentos.length > 0 && estadosIntentos.every(estado => estado === 400))
    assert.equal(await entorno.readiness(), 200)
    const trasBase = (await consultar(objetivo.cookie)).status
    assert.equal(trasBase, 200)
    assert.equal((await entorno.reenviar()).status, 200)
    assert.equal((await consultar(objetivo.cookie)).status, 401)
    console.log('EVIDENCIA_EVENTO ' + JSON.stringify({
      caso: 'postgres-pausado', recibidasSinCommit: fallos.length, estadoTrasRecuperacion: trasBase, estadoTrasReenvio: 401,
      httpReceptor: estadosIntentos, reintentosObservados: fallos.length - 1, ventanaObservacionMs: 2400, httpReenvio: 200,
    }))

    const vigente = await entrar()
    await controlar('keycloak-detiene')
    try {
      await assert.rejects(solicitar(emisor + '/.well-known/openid-configuration'))
      assert.equal((await consultar(vigente.cookie)).status, 200)
      assert.equal((await consultar(objetivo.cookie)).status, 401)
    } finally {
      await controlar('keycloak-arranca')
    }
    assert.equal((await consultar(objetivo.cookie)).status, 401)
    assert.equal((await consultar((await entrar()).cookie)).status, 200)
    console.log('EVIDENCIA_EVENTO ' + JSON.stringify({ caso: 'keycloak-reinicio',
      sesionRevocada: 401, sesionLocalDuranteCaida: 200, ingresoTrasReinicio: 200 }))
  })

}
