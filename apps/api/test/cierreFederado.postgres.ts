import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import type { Pool } from 'pg'
import { repositoriosIdentidadPostgres } from '../src/identidad/infraestructura/postgres.ts'

const hash = (valor: string) => createHash('sha256').update(valor).digest('hex')

export function registrarPruebasCierreFederado(pool: Pool, migraciones: Pool) {
  test('PostgreSQL procesa cierres federados con alcance, replay, retención y transacciones reales', async (t) => {
    const repos = repositoriosIdentidadPostgres(pool)
    const emisor = 'https://emisor-' + randomUUID() + '.example.invalid/realm'
    const otroEmisor = emisor + '-alterno'
    const cliente = 'cliente-local'
    const usuario = randomUUID()
    const otroUsuario = randomUUID()
    const instante = new Date(Math.floor(Date.now() / 1000) * 1000)
    await migraciones.query('INSERT INTO cbc_infra.organizacion_usuarios (id,nombre) VALUES ($1,$3),($2,$3)',
      [usuario, otroUsuario, 'Usuario sintético de cierre'])
    t.after(async () => {
      await migraciones.query('DELETE FROM cbc_infra.identidad_sesiones WHERE usuario_id IN ($1,$2)', [usuario, otroUsuario])
      await migraciones.query('DELETE FROM cbc_infra.identidad_cierres_oidc WHERE emisor IN ($1,$2)', [emisor, otroEmisor])
      await migraciones.query('DELETE FROM cbc_infra.identidad_vinculos WHERE usuario_id IN ($1,$2)', [usuario, otroUsuario])
      await migraciones.query('DELETE FROM cbc_infra.organizacion_usuarios WHERE id IN ($1,$2)', [usuario, otroUsuario])
    })
    for (const [id, origen, sujeto] of [[usuario, emisor, 'actor'], [usuario, otroEmisor, 'actor'], [otroUsuario, emisor, 'otro']]) {
      await migraciones.query('INSERT INTO cbc_infra.identidad_vinculos (usuario_id,emisor,sujeto) VALUES ($1,$2,$3)',
        [id, origen, sujeto])
    }
    async function datos(sid: string, origen = emisor, clienteOidc = cliente, sujeto = 'actor', origenEn = instante) {
      const autenticarHasta = new Date(Date.now() + 300000)
      const vinculo = await repos.vinculoActivo({ emisor: origen, sujeto, autenticarHasta })
      assert.ok(vinculo)
      return { sesionHash: hash(randomUUID()), vinculo, csrf: randomBytes(32).toString('base64url'),
        autenticarHasta, inactividadSegundos: 120, absolutoSegundos: 300,
        federada: { emisor: origen, cliente: clienteOidc, sujeto, sid, origenEn } }
    }
    async function crear(sid: string, origen?: string, clienteOidc?: string, sujeto?: string, origenEn?: Date) {
      const candidata = await datos(sid, origen, clienteOidc, sujeto, origenEn)
      assert.equal(await repos.crearSesion(candidata), true)
      return candidata.sesionHash
    }
    const evento = (sid?: string, sujeto?: string) =>
      ({ emisor, cliente, jtiHash: hash(randomUUID()), sid, sujeto, emitidoEn: instante })
    const sigue = async (sesion: string) => Boolean(await repos.usarSesion(sesion, 120))

    await t.test('SID excluye otro SID del usuario, otro emisor, cliente y usuario', async () => {
      const objetivo = await crear('sid-elegida')
      const otra = await crear('sid-independiente')
      const aisladas = [otra, await crear('sid-elegida', otroEmisor),
        await crear('sid-elegida', emisor, 'cliente-alterno'), await crear('sid-otro-actor', emisor, cliente, 'otro')]
      const incongruente = evento('sid-elegida', 'otro')
      assert.equal(await repos.revocarFederada(incongruente), 'inconsistente')
      assert.equal(await sigue(objetivo), true)
      assert.equal(await repos.revocarFederada(evento('sid-elegida', 'actor')), 'aplicado')
      assert.equal(await sigue(objetivo), false)
      assert.equal(await repos.revocarFederada(evento('sid-elegida', 'actor')), 'aplicado')
      assert.equal(await sigue(objetivo), false)
      for (const id of aisladas) assert.equal(await sigue(id), true)
    })

    await t.test('deduplicación de notificaciones concurrentes y cierre que precede al callback', async () => {
      const [primera, segunda] = await Promise.all([pool.connect(), pool.connect()])
      try {
        const consultarPid = (conexion: typeof primera) => conexion.query('SELECT pg_backend_pid() AS pid')
        const [uno, dos] = await Promise.all([consultarPid(primera), consultarPid(segunda)])
        assert.notEqual(uno.rows[0].pid, dos.rows[0].pid)
      } finally {
        primera.release()
        segunda.release()
      }
      const espera = await datos('sid-por-crear')
      const cierre = evento('sid-por-crear')
      const resultados = await Promise.all([repos.revocarFederada(cierre), repos.revocarFederada(cierre)])
      assert.deepEqual(resultados.sort(), ['aplicado', 'duplicado'])
      assert.equal(await repos.crearSesion(espera), false)
      const candidata = await datos('sid-carrera')
      await Promise.all([repos.crearSesion(candidata), repos.revocarFederada(evento('sid-carrera'))])
      assert.equal(await sigue(candidata.sesionHash), false)
    })

    await t.test('fallo después del JTI revierte el efecto y permite reintentar', async () => {
      const objetivo = await crear('sid-fallo')
      const fallo = evento('sid-fallo')
      const bloqueada = await migraciones.connect()
      try {
        await bloqueada.query('BEGIN')
        await bloqueada.query('SELECT sesion_hash FROM cbc_infra.identidad_sesiones WHERE sesion_hash=$1 FOR UPDATE', [objetivo])
        await assert.rejects(repos.revocarFederada(fallo), { code: '57014' })
      } finally {
        await bloqueada.query('ROLLBACK')
        bloqueada.release()
      }
      assert.equal(await sigue(objetivo), true)
      assert.equal(await repos.revocarFederada(fallo), 'aplicado')
      assert.equal(await sigue(objetivo), false)
    })

    await t.test('subject acotado, sesiones posteriores preservadas y limpieza de JTI vencidos', async () => {
      const antigua = await crear('sid-subject')
      const posterior = await crear('sid-nueva', emisor, cliente, 'actor', new Date(instante.getTime() + 1000))
      const otra = await crear('sid-otro', emisor, cliente, 'otro')
      const sinSid = evento(undefined, 'actor')
      assert.equal(await repos.revocarFederada(sinSid), 'aplicado')
      assert.equal(await sigue(antigua), false)
      assert.equal(await sigue(posterior), true)
      assert.equal(await sigue(otra), true)
      assert.equal(await repos.crearSesion(await datos('sid-antigua-pendiente')), false)
      await migraciones.query("UPDATE cbc_infra.identidad_cierres_oidc SET recibido_en=now()-interval '25 hours' WHERE jti_hash=$1",
        [sinSid.jtiHash])
      assert.equal(await repos.revocarFederada(evento('sid-otra')), 'aplicado')
      assert.equal((await migraciones.query('SELECT 1 FROM cbc_infra.identidad_cierres_oidc WHERE jti_hash=$1',
        [sinSid.jtiHash])).rowCount, 0)
    })
  })
}
