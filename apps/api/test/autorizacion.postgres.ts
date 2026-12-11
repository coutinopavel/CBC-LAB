import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { setTimeout as esperar } from 'node:timers/promises'
import type { Pool, PoolClient } from 'pg'
import { crearPersistenciaAutorizacionPostgres } from '../src/autorizacion/infraestructura/postgres.ts'
import { ErrorPersistenciaAutorizacion, type NuevaConcesion } from '../src/autorizacion/dominio/persistencia.ts'
import { enTransaccion } from '../src/postgres/transaccion.ts'

const compatibilidad = { guardas: 'guardas-fixture-v1', implementacion: 'build-fixture-v1' }
const fecha = (hora: string) => new Date(hora)
const pasado = fecha('2000-01-01T00:00:00Z')
const futuro = fecha('2090-01-01T00:00:00Z')
const posterior = fecha('2091-01-01T00:00:00Z')

export async function insertarOrganizacion(pool: Pool) {
  const sede = randomUUID()
  const otraSede = randomUUID()
  const area = randomUUID()
  const otraArea = randomUUID()
  const actor = randomUUID()
  const otroActor = randomUUID()
  const asignacion = randomUUID()
  const otraAsignacion = randomUUID()
  const asignacionOtraSede = randomUUID()
  await enTransaccion(pool, async c => {
    await c.query("INSERT INTO cbc_infra.organizacion_laboratorios (id,nombre) VALUES ($1,'Sede sintética A'),($2,'Sede sintética B')", [sede,otraSede])
    await c.query("INSERT INTO cbc_infra.organizacion_areas (id,laboratorio_id,nombre) VALUES ($1,$2,'Área sintética A'),($3,$4,'Área sintética B')", [area,sede,otraArea,otraSede])
    await c.query("INSERT INTO cbc_infra.organizacion_usuarios (id,nombre) VALUES ($1,'Actor sintético A'),($2,'Actor sintético B')", [actor,otroActor])
    await c.query(`INSERT INTO cbc_infra.organizacion_asignaciones (id,usuario_id,laboratorio_id)
      VALUES ($1,$2,$3),($4,$5,$3),($6,$2,$7)`, [asignacion,actor,sede,otraAsignacion,otroActor,asignacionOtraSede,otraSede])
  })
  return { sede, otraSede, area, otraArea, actor, otroActor, asignacion, otraAsignacion, asignacionOtraSede }
}

export async function bloqueoObservable(migrador: Pool, bloqueado: PoolClient, por: PoolClient) {
  const pid = (await bloqueado.query<{ id: number }>('SELECT pg_backend_pid() AS id')).rows[0]!.id
  const bloqueador = (await por.query<{ id: number }>('SELECT pg_backend_pid() AS id')).rows[0]!.id
  return async () => {
    const limite = Date.now() + 1500
    while (Date.now() < limite) {
      const fila = (await migrador.query<{ bloqueado: boolean }>(
        'SELECT $2::int = ANY(pg_blocking_pids($1)) AS bloqueado', [pid,bloqueador],
      )).rows[0]
      if (fila?.bloqueado) return
      await esperar(10)
    }
    assert.fail('PostgreSQL no informó el bloqueo solicitado')
  }
}

export function registrarPruebasAutorizacion(app: Pool, migrador: Pool) {
  test('persistencia de autorización multi-sede con PostgreSQL real', async t => {
    const f = await insertarOrganizacion(migrador)
    const repo = crearPersistenciaAutorizacionPostgres(app, compatibilidad)
    const rol = randomUUID()
    const otroRol = randomUUID()
    const permiso = randomUUID()
    const puesto = randomUUID()
    const adscripcion = randomUUID()
    const ocupacion = randomUUID()
    const catalogo = randomUUID()
    const sufijo = rol.slice(0, 8)
    await repo.crearRol({ id: rol, clave: 'consulta-' + sufijo, nombre: 'Consulta sintética' })
    await repo.crearRol({ id: otroRol, clave: 'operacion-' + sufijo, nombre: 'Operación sintética' })
    await repo.crearPermiso({ id: permiso, tipoRecurso: 'fixture-' + sufijo, accion: 'consultar', modulo: 'sintetico', ambito: 'ambos' })
    const sede = { asignacionId: f.asignacion, usuarioId: f.actor, laboratorioId: f.sede }
    const concesion = (cambios: Partial<NuevaConcesion> = {}): NuevaConcesion => ({
      ...sede, id: randomUUID(), rolId: rol, alcance: { tipo: 'laboratorio' },
      inicio: pasado, fin: futuro, referencia: 'Fixture de autorización', ...cambios,
    })
    const area = { tipo: 'area' as const, areaId: f.area, adscripcionId: adscripcion }

    await t.test('persiste puestos, áreas y sugerencias sin asignación automática ni supuestos de sede', async () => {
      await repo.crearPuesto({ id: puesto, clave: 'puesto-' + sufijo, nombre: 'Puesto sintético', descripcion: '', distribucion: 'confirmada' })
      await repo.crearAdscripcion({ ...sede, id: adscripcion, areaId: f.area, inicio: pasado, fin: null })
      const datos = { ...sede, id: ocupacion, puestoId: puesto, alcance: area, inicio: pasado, fin: null }
      await assert.rejects(repo.crearOcupacion(datos), { codigo: 'dependencias_inactivas' })
      await migrador.query(`
        INSERT INTO cbc_infra.organizacion_puestos_sedes (puesto_id,laboratorio_id,estado,referencia)
        VALUES ($1,$2,'activo','Fixture sintético confirmado')
      `, [puesto,f.sede])
      await repo.crearOcupacion(datos)
      await repo.crearCatalogo(catalogo, [{ puestoId: puesto, rolId: rol }])
      const leido = await repo.consultarCatalogo(catalogo)
      assert.match(leido?.huella ?? '', /^[0-9a-f]{64}$/)
      assert.deepEqual(leido?.sugerencias, [{ puestoId: puesto, rolId: rol }])
      assert.equal((await repo.consultarPuesto(puesto))?.estado, 'activo')
      await assert.rejects(repo.crearOcupacion({ ...datos,id: randomUUID() }), { codigo: 'duplicado' })
      assert.deepEqual(await repo.listarVigentes(f.actor,f.sede), [])
    })

    await t.test('rechaza asignación, sede, área, adscripción y ocupación intersede o incompletas mediante restricciones', async () => {
      const otra = randomUUID()
      await repo.crearAdscripcion({ id: otra, asignacionId: f.otraAsignacion, usuarioId: f.otroActor, laboratorioId: f.sede,
        areaId: f.area, inicio: pasado, fin: null })
      for (const datos of [
        concesion({ usuarioId: f.otroActor }),
        concesion({ laboratorioId: f.otraSede }),
        concesion({ alcance: { ...area, areaId: f.otraArea } }),
        concesion({ alcance: { ...area, adscripcionId: otra } }),
        concesion({ usuarioId: f.otroActor, asignacionId: f.otraAsignacion, ocupacionId: ocupacion }),
      ]) await assert.rejects(repo.conceder(datos), { codigo: 'referencia_invalida' })
      await assert.rejects(migrador.query(`
        INSERT INTO cbc_infra.aut_concesiones (id,rol_id,asignacion_id,usuario_id,laboratorio_id,tipo_ambito)
        VALUES ($1,$2,$3,$4,$5,'area')
      `, [randomUUID(),rol,f.asignacion,f.actor,f.sede]), { code: '23514' })
    })

    await t.test('distingue intervalos activos, vencidos y futuros, acepta adyacencias y roles o ámbitos distintos', async () => {
      const vencida = concesion({ fin: fecha('2010-01-01Z') })
      const actual = concesion({ inicio: vencida.fin!, fin: futuro })
      const siguiente = concesion({ inicio: futuro, fin: posterior })
      const porArea = concesion({ alcance: area })
      const simultanea = concesion({ rolId: otroRol, fin: null })
      for (const datos of [vencida,actual,siguiente,porArea,simultanea]) assert.equal(await repo.conceder(datos), 1)
      await assert.rejects(repo.conceder(concesion()), { codigo: 'solapamiento' })
      const enOtraSede = concesion({ asignacionId: f.asignacionOtraSede, laboratorioId: f.otraSede, rolId: otroRol })
      await repo.conceder(enOtraSede)
      const listadas = await repo.listarVigentes(f.actor,f.sede)
      assert.deepEqual(new Set(listadas.map(x => x.id)), new Set([actual.id,porArea.id,simultanea.id]))
      assert.equal(listadas.find(x => x.id === porArea.id)?.areaId, f.area)
      assert.deepEqual((await repo.listarVigentes(f.actor,f.otraSede)).map(x => x.id), [enOtraSede.id])
      assert.deepEqual(await repo.consultarHistorial(actual.id,f.otraSede), [])
      for (const datos of [actual,siguiente,porArea,simultanea,enOtraSede]) {
        await repo.revisarConcesion({ id: datos.id, accion: 'revocar', revisionEsperada: 1, referencia: 'Revocación fixture' })
      }
      assert.deepEqual((await repo.consultarHistorial(siguiente.id,f.sede)).map(x => x.estado), ['activa','revocada'])
    })

    await t.test('la baja y reactivación requieren ratificación y la revocación sigue terminal', async () => {
      const activa = concesion({ rolId: otroRol, alcance: area, ocupacionId: ocupacion, inicio: new Date() })
      await repo.conceder(activa)
      await migrador.query("UPDATE cbc_infra.organizacion_asignaciones SET estado = 'inactivo' WHERE id = $1", [f.asignacion])
      assert.deepEqual(await repo.listarVigentes(f.actor,f.sede), [])
      await migrador.query("UPDATE cbc_infra.organizacion_asignaciones SET estado = 'activo' WHERE id = $1", [f.asignacion])
      assert.deepEqual(await repo.listarVigentes(f.actor,f.sede), [])
      assert.equal(await repo.revisarConcesion({ id: activa.id, accion: 'ratificar', revisionEsperada: 1, referencia: 'Ratificación' }), 2)
      assert.equal((await repo.listarVigentes(f.actor,f.sede))[0]?.id, activa.id)
      await repo.cambiarEstadoRol(otroRol,'inactivo')
      await repo.cambiarEstadoRol(otroRol,'activo')
      assert.deepEqual(await repo.listarVigentes(f.actor,f.sede), [])
      await repo.revisarConcesion({ id: activa.id, accion: 'revocar', revisionEsperada: 2, referencia: 'Revocación' })
      await assert.rejects(repo.revisarConcesion({
        id: activa.id, accion: 'ratificar', revisionEsperada: 3, referencia: 'Intento inválido',
      }), { codigo: 'transicion_invalida' })
      assert.deepEqual((await repo.consultarHistorial(activa.id,f.sede)).map(x => x.estado), ['activa','activa','revocada'])
    })

    await t.test('versiona catálogo, relaciones y activación sin privilegiar un nombre de puesto o rol', async () => {
      const politica = randomUUID()
      const incompatible = randomUUID()
      const resumen = { id: politica, catalogoId: catalogo, ...compatibilidad, relaciones: [{ rolId: rol, permisoId: permiso }] }
      await repo.crearPolitica(resumen)
      await repo.crearPolitica({ ...resumen,id: incompatible,guardas: 'guardas-otra-version' })
      const esperada = (await repo.consultarActivacion())?.revision ?? null
      await assert.rejects(repo.activarPolitica(incompatible,esperada), { codigo: 'politica_incompatible' })
      const revision = await repo.activarPolitica(politica,esperada)
      assert.deepEqual(await repo.consultarActivacion(), { revision, politicaId: politica })
      assert.deepEqual(await repo.consultarPolitica(politica), resumen)
      await repo.cambiarEstadoRol(rol,'inactivo')
      assert.equal((await repo.consultarCatalogo(catalogo))?.roles.find(r => r.id === rol)?.estado,'activo')
      await repo.cambiarEstadoRol(rol,'activo')
      await assert.rejects(repo.activarPolitica(politica,null), { codigo: 'revision_obsoleta' })
    })

    await t.test('runtime sin acceso de escritura a revisiones, punteros ni autoridad reservada', async () => {
      const administrador = randomUUID()
      await enTransaccion(migrador, async c => {
        await c.query("INSERT INTO cbc_infra.aut_designaciones_reservadas (id,usuario_id,referencia) VALUES ($1,$2,$3)",
          [administrador,f.otroActor,'Designación de fixture ' + sufijo])
        await c.query("INSERT INTO cbc_infra.aut_designacion_revisiones VALUES ($1,1,'activa',$2,NULL,DEFAULT)",
          [administrador,pasado])
      })
      for (const sql of [
        'UPDATE cbc_infra.aut_designacion_revisiones SET estado = estado',
        'UPDATE cbc_infra.aut_concesion_revisiones SET numero = numero',
        'DELETE FROM cbc_infra.aut_concesiones',
        'UPDATE cbc_infra.aut_politica_comun SET activacion = NULL',
        'DELETE FROM cbc_infra.aut_rol_permiso',
        'SELECT * FROM cbc_infra.aut_designaciones_reservadas',
      ]) await assert.rejects(app.query(sql), { code: '42501' })
      await assert.rejects(app.query("INSERT INTO cbc_infra.aut_roles (id,clave,nombre) VALUES ($1,'superusuario','Sintético')",
        [randomUUID()]), { code: '23514' })
    })

    await t.test('dos conexiones serializan el solapamiento y solo conservan una concesión', async () => {
      const a = await app.connect()
      const b = await app.connect()
      try {
        const primera = concesion({ rolId: otroRol, inicio: new Date() })
        const segunda = concesion({ rolId: otroRol, inicio: primera.inicio })
        const esperarBloqueo = await bloqueoObservable(migrador,b,a)
        await a.query('BEGIN')
        await crearPersistenciaAutorizacionPostgres(a,compatibilidad).conceder(primera)
        const espera = crearPersistenciaAutorizacionPostgres(b,compatibilidad).conceder(segunda).catch(e => e)
        await esperarBloqueo()
        await a.query('COMMIT')
        assert.equal((await espera).codigo, 'solapamiento')
        assert.deepEqual(await repo.consultarHistorial(segunda.id,f.sede), [])
        await repo.revisarConcesion({ id: primera.id, accion: 'revocar', revisionEsperada: 1, referencia: 'Retirar fixture' })
      } finally {
        await a.query('ROLLBACK')
        a.release()
        b.release()
      }
    })

    await t.test('una revisión concurrente no restaura una concesión revocada', async () => {
      const nuevoRol = randomUUID()
      await repo.crearRol({ id: nuevoRol, clave: 'revocacion-' + sufijo, nombre: 'Revocación sintética' })
      const datos = concesion({ rolId: nuevoRol })
      await repo.conceder(datos)
      const a = await app.connect()
      const b = await app.connect()
      try {
        const bloqueada = await bloqueoObservable(migrador,b,a)
        await a.query('BEGIN')
        await crearPersistenciaAutorizacionPostgres(a,compatibilidad).revisarConcesion({
          id: datos.id, accion: 'revocar', revisionEsperada: 1, referencia: 'Revocación concurrente',
        })
        const intento = assert.rejects(crearPersistenciaAutorizacionPostgres(b,compatibilidad).revisarConcesion({
          id: datos.id, accion: 'ratificar', revisionEsperada: 1, referencia: 'Ratificación concurrente',
        }), { codigo: 'revision_obsoleta' })
        await bloqueada()
        await a.query('COMMIT')
        await intento
        assert.deepEqual((await repo.consultarHistorial(datos.id,f.sede)).map(x => x.estado), ['activa','revocada'])
        assert.ok(!(await repo.listarVigentes(f.actor,f.sede)).some(x => x.id === datos.id))
      } finally {
        await a.query('ROLLBACK')
        a.release()
        b.release()
      }
    })

    await t.test('dos activaciones concurrentes respetan la revisión y un rollback no cambia el puntero', async () => {
      const activa = (await repo.consultarActivacion())!
      const nueva = randomUUID()
      await repo.crearPolitica({ id: nueva, catalogoId: catalogo, ...compatibilidad, relaciones: [] })
      const resultados = await Promise.allSettled([
        repo.activarPolitica(nueva,activa.revision),
        repo.activarPolitica(nueva,activa.revision),
      ])
      assert.equal(resultados.filter(r => r.status === 'fulfilled').length, 1)
      assert.equal(resultados.find(r => r.status === 'rejected')?.reason.codigo,'revision_obsoleta')
      const posterior = (await repo.consultarActivacion())!
      const a = await app.connect()
      try {
        await a.query('BEGIN')
        await crearPersistenciaAutorizacionPostgres(a,compatibilidad).activarPolitica(null,posterior.revision)
        await a.query('ROLLBACK')
      } finally {
        a.release()
      }
      assert.deepEqual(await repo.consultarActivacion(),posterior)
    })

    await t.test('una baja concurrente se ordena con la escritura y un fallo no deja revisiones parciales', async () => {
      const rolBaja = randomUUID()
      await repo.crearRol({ id: rolBaja, clave: 'baja-' + sufijo, nombre: 'Baja sintética' })
      const parcial = concesion({ rolId: rolBaja, inicio: new Date() })
      const a = await app.connect()
      const b = await app.connect()
      try {
        await a.query('BEGIN')
        const repoA = crearPersistenciaAutorizacionPostgres(a,compatibilidad)
        const esperarBaja = await bloqueoObservable(migrador,b,a)
        await repoA.conceder(parcial)
        const baja = b.query("UPDATE cbc_infra.organizacion_asignaciones SET estado = 'inactivo' WHERE id = $1", [f.asignacion])
        await esperarBaja()
        await a.query('ROLLBACK')
        await baja
        assert.deepEqual(await repo.consultarHistorial(parcial.id,f.sede),[])
        await assert.rejects(repo.conceder(parcial), { codigo: 'dependencias_inactivas' })

        await a.query('BEGIN')
        const esperarAlta = await bloqueoObservable(migrador,b,a)
        await a.query("UPDATE cbc_infra.organizacion_asignaciones SET estado = 'activo' WHERE id = $1", [f.asignacion])
        const alta = crearPersistenciaAutorizacionPostgres(b,compatibilidad).conceder(parcial)
        await esperarAlta()
        await a.query('COMMIT')
        assert.equal(await alta,1)

        await repo.revisarConcesion({ id: parcial.id, accion: 'revocar', revisionEsperada: 1, referencia: 'Revocación confirmada' })
        assert.deepEqual(await repo.listarVigentes(f.actor,f.sede),[])
      } finally {
        await a.query('ROLLBACK')
        a.release()
        b.release()
      }
    })

    await t.test('una dependencia cerrada se informa sin datos internos', async () => {
      const cliente = await app.connect()
      const errorControlado = () => {}
      cliente.on('error', errorControlado)
      try {
        const pid = (await cliente.query<{ id: number }>('SELECT pg_backend_pid() AS id')).rows[0]!.id
        const terminada = await app.query<{ ok: boolean }>('SELECT pg_terminate_backend($1,750) AS ok', [pid])
        assert.equal(terminada.rows[0]?.ok,true)
        const repoInaccesible = crearPersistenciaAutorizacionPostgres(cliente, compatibilidad)
        await assert.rejects(repoInaccesible.listarVigentes(f.actor,f.sede), { message: 'persistencia_no_disponible' })
      } finally {
        cliente.release(true)
        cliente.off('error', errorControlado)
      }
    })
  })
}

type Operacion<T> = (cliente: PoolClient) => Promise<T>

async function ordenarEscritores<A, B>(
  poolA: Pool, poolB: Pool, observador: Pool, primera: Operacion<A>,
  segunda: Operacion<B>, cierre: 'COMMIT' | 'ROLLBACK',
) {
  const a = await poolA.connect()
  try {
    const b = await poolB.connect()
    try {
      const observar = await bloqueoObservable(observador, b, a)
      await a.query('BEGIN')
      const resultadoA = await primera(a)
      const resultadoB = segunda(b).then(
        valor => ({ ok: true as const, valor }),
        (error: unknown) => ({ ok: false as const, error }),
      )
      try {
        await observar()
      } finally {
        // Soltar el bloqueo también si falla la observación antes de liberar B.
        await a.query(cierre).catch(async error => {
          await a.query('ROLLBACK')
          throw error
        })
        await resultadoB
      }
      return { resultadoA, resultadoB: await resultadoB }
    } finally {
      b.release()
    }
  } finally {
    try {
      await a.query('ROLLBACK')
    } finally {
      a.release()
    }
  }
}

export function registrarPruebasAutorizacionRevision(app: Pool, migrador: Pool) {
  test('garantías de concurrencia y elegibilidad de autorización 2.0.4.1-R', async t => {
    const f = await insertarOrganizacion(migrador)
    const adaptar = (pool: Pool | PoolClient) => crearPersistenciaAutorizacionPostgres(pool, compatibilidad)
    const repo = adaptar(app)
    const sujeto = { usuarioId: f.actor, asignacionId: f.asignacion, laboratorioId: f.sede }
    const rolNuevo = async () => {
      const id = randomUUID()
      await repo.crearRol({ id, clave: 'revision-' + id, nombre: 'Rol sintético de revisión' })
      return id
    }
    const alta = (rolId: string, cambios: Partial<NuevaConcesion> = {}): NuevaConcesion => ({
      ...sujeto, id: randomUUID(), rolId, alcance: { tipo: 'laboratorio' },
      inicio: pasado, fin: null, referencia: 'Revisión sintética', ...cambios,
    })
    const historial = (id: string) => repo.consultarHistorial(id, f.sede)
    const vigente = async (id: string) => (await repo.listarVigentes(f.actor, f.sede)).some(x => x.id === id)
    const revisar = (r: typeof repo, id: string, accion: 'revocar' | 'ratificar' | 'suspender', revisionEsperada: number) =>
      r.revisarConcesion({ id, accion, revisionEsperada, referencia: 'Revisión sintética' })
    const decirBaja = (cliente: Pool | PoolClient, tabla: string, id: string, estado: 'activo' | 'inactivo') =>
      cliente.query(`UPDATE cbc_infra.${tabla} SET estado = $2 WHERE id = $1`, [id, estado])
    const contar = async (id: string) => (await app.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM cbc_infra.aut_concesiones WHERE id = $1', [id],
    )).rows[0]!.n
    const conflicto = (resultado: { ok: true } | { ok: false; error: unknown }, codigo: string) => {
      assert.equal(resultado.ok, false)
      if (!resultado.ok) {
        assert.ok(resultado.error instanceof ErrorPersistenciaAutorizacion)
        assert.equal(resultado.error.codigo, codigo)
      }
    }

    await t.test('altas en conflicto: confirma solapamiento, confirma UUID idéntico y revierte para permitir competidor', async sub => {
      for (const [nombre, mismoId, cierre, esperado] of [
        ['intervalo solapado con UUID diferente', false, 'COMMIT', 'solapamiento'],
        ['UUID idéntico', true, 'COMMIT', 'duplicado'],
        ['rollback con UUID diferente', false, 'ROLLBACK', null],
        ['rollback con UUID idéntico', true, 'ROLLBACK', null],
      ] as const) await sub.test(nombre, async () => {
        const a = alta(await rolNuevo())
        const b = { ...a, id: mismoId ? a.id : randomUUID(), referencia: 'Competidora sintética' }
        const r = await ordenarEscritores(app, app, migrador,
          c => adaptar(c).conceder(a), c => adaptar(c).conceder(b), cierre)
        assert.equal(r.resultadoA, 1)
        if (esperado) conflicto(r.resultadoB, esperado)
        else assert.deepEqual(r.resultadoB, { ok: true, valor: 1 })
        const ganador = cierre === 'COMMIT' ? a : b
        assert.equal(await contar(ganador.id), 1)
        assert.deepEqual((await historial(ganador.id)).map(x => [x.numero, x.referencia]), [[1, ganador.referencia]])
        assert.equal(await vigente(ganador.id), true)
        if (!mismoId) {
          const perdedor = cierre === 'COMMIT' ? b : a
          assert.equal(await contar(perdedor.id), 0)
          assert.deepEqual(await historial(perdedor.id), [])
        }
      })
    })

    await t.test('ratificación primero fuerza a releer antes de revocar; revocación primero bloquea ratificar', async sub => {
      for (const primero of ['ratificar', 'revocar'] as const) await sub.test(primero, async () => {
        const x = alta(await rolNuevo())
        await repo.conceder(x)
        await revisar(repo, x.id, 'suspender', 1)
        const segundo = primero === 'ratificar' ? 'revocar' : 'ratificar'
        const r = await ordenarEscritores(app, app, migrador,
          c => revisar(adaptar(c), x.id, primero, 2), c => revisar(adaptar(c), x.id, segundo, 2), 'COMMIT')
        assert.equal(r.resultadoA, 3)
        conflicto(r.resultadoB, 'revision_obsoleta')
        const anterior = await historial(x.id)
        assert.equal(anterior.length, 3)
        if (primero === 'ratificar') {
          assert.equal(await vigente(x.id), true)
          assert.equal(await revisar(repo, x.id, 'revocar', anterior[2]!.numero), 4)
        }
        assert.equal(await vigente(x.id), false)
        const estados = primero === 'ratificar' ? ['activa','suspendida','activa','revocada']
          : ['activa','suspendida','revocada']
        assert.deepEqual((await historial(x.id)).map(x => x.estado), estados)
      })
    })

    await t.test('políticas diferentes: confirma el primer escritor o se adopta al segundo tras rollback', async sub => {
      const catalogo = randomUUID()
      await repo.crearCatalogo(catalogo, [])
      for (const cierre of ['COMMIT', 'ROLLBACK'] as const) await sub.test(cierre, async () => {
        const a = randomUUID()
        const b = randomUUID()
        for (const id of [a, b]) {
          await repo.crearPolitica({ id, catalogoId: catalogo, ...compatibilidad, relaciones: [] })
        }
        const esperada = (await repo.consultarActivacion())?.revision ?? null
        const r = await ordenarEscritores(app, app, migrador,
          c => adaptar(c).activarPolitica(a, esperada), c => adaptar(c).activarPolitica(b, esperada), cierre)
        if (cierre === 'COMMIT') conflicto(r.resultadoB, 'revision_obsoleta')
        else assert.equal(r.resultadoB.ok, true)
        const ganador = cierre === 'COMMIT' ? a : b
        assert.equal((await repo.consultarActivacion())?.politicaId, ganador)
        const { rows } = await app.query<{ politica_id: string }>(
          'SELECT politica_id FROM cbc_infra.aut_activaciones WHERE politica_id IN ($1,$2)', [a,b],
        )
        assert.deepEqual(rows, [{ politica_id: ganador }])
      })
    })

    await t.test('baja confirmada primero impide escribir; alta confirmada primero pierde vigencia y requiere ratificación', async sub => {
      for (const bajaPrimero of [true,false]) await sub.test(bajaPrimero ? 'baja primero' : 'alta primero', async () => {
        const x = alta(await rolNuevo())
        const bajar = (c: PoolClient) => decirBaja(c, 'organizacion_asignaciones', f.asignacion, 'inactivo')
        const conceder = (c: PoolClient) => adaptar(c).conceder(x)
        if (bajaPrimero) {
          const r = await ordenarEscritores(migrador, app, migrador, bajar, conceder, 'COMMIT')
          conflicto(r.resultadoB, 'dependencias_inactivas')
          assert.equal(await contar(x.id), 0)
          assert.deepEqual(await historial(x.id), [])
        } else {
          const r = await ordenarEscritores(app, migrador, migrador, conceder, bajar, 'COMMIT')
          assert.equal(r.resultadoA, 1)
          assert.equal(r.resultadoB.ok, true)
          assert.equal(await contar(x.id), 1)
          assert.equal((await historial(x.id)).length, 1)
          assert.equal(await vigente(x.id), false)
        }
        await decirBaja(migrador, 'organizacion_asignaciones', f.asignacion, 'activo')
        assert.equal(await vigente(x.id), false)
        if (!bajaPrimero) {
          assert.equal(await revisar(repo, x.id, 'ratificar', 1), 2)
          assert.equal(await vigente(x.id), true)
        }
      })
    })

    const puesto = randomUUID()
    const adscripcion = randomUUID()
    const ocupacion = randomUUID()
    const alcance = { tipo: 'area' as const, areaId: f.area, adscripcionId: adscripcion }
    const disponibilidad = (c: Pool | PoolClient, estado: 'activo' | 'inactivo') => c.query(
      'UPDATE cbc_infra.organizacion_puestos_sedes SET estado = $3 WHERE puesto_id = $1 AND laboratorio_id = $2',
      [puesto, f.sede, estado],
    )
    await repo.crearPuesto({
      id: puesto, clave: 'puesto-' + puesto, nombre: 'Puesto sintético', descripcion: '', distribucion: 'confirmada',
    })
    await migrador.query(`
      INSERT INTO cbc_infra.organizacion_puestos_sedes (puesto_id,laboratorio_id,estado,referencia)
      VALUES ($1,$2,'activo','Disponibilidad sintética')
    `, [puesto, f.sede])
    await repo.crearAdscripcion({ ...sujeto, id: adscripcion, areaId: f.area, inicio: pasado, fin: null })
    await repo.crearOcupacion({ ...sujeto, id: ocupacion, puestoId: puesto, alcance, inicio: pasado, fin: null })

    await t.test('ocho dependencias coordinan bajas y registran generaciones sin restauración implícita', async sub => {
      for (const [tabla, id, clave] of [
        ['organizacion_usuarios', f.actor, 'usuario'],
        ['organizacion_laboratorios', f.sede, 'sede'],
        ['organizacion_areas', f.area, 'area'],
        ['organizacion_asignaciones', f.asignacion, 'asignacion'],
        ['organizacion_adscripciones', adscripcion, 'adscripcion'],
        ['organizacion_ocupaciones', ocupacion, 'ocupacion'],
        ['organizacion_puestos', puesto, 'puesto'],
        ['aut_roles', null, 'rol'],
      ] as const) await sub.test(clave, async () => {
        const x = alta(await rolNuevo(), { alcance, ocupacionId: ocupacion })
        const dependencia = id ?? x.rolId
        const r = await ordenarEscritores(migrador, app, migrador,
          c => decirBaja(c, tabla, dependencia, 'inactivo'), c => adaptar(c).conceder(x), 'COMMIT')
        conflicto(r.resultadoB, 'dependencias_inactivas')
        assert.equal(await contar(x.id), 0)
        await decirBaja(migrador, tabla, dependencia, 'activo')
        await repo.conceder(x)
        await decirBaja(migrador, tabla, dependencia, 'inactivo')
        assert.equal(await vigente(x.id), false)
        await decirBaja(migrador, tabla, dependencia, 'activo')
        assert.equal(await vigente(x.id), false)
        assert.equal(await revisar(repo, x.id, 'ratificar', 1), 2)
        assert.equal(await vigente(x.id), true)
        const { rows } = await app.query<{ generacion: string }>(
          'SELECT generaciones ->> $2 AS generacion FROM cbc_infra.aut_concesion_revisiones WHERE concesion_id = $1 ORDER BY numero',
          [x.id, clave],
        )
        assert.equal(rows.length, 2)
        assert.equal(BigInt(rows[1]!.generacion) - BigInt(rows[0]!.generacion), 2n)
      })
    })

    await t.test('retiro de disponibilidad por sede se serializa y solo invalida la concesión dependiente', async () => {
      const x = alta(await rolNuevo(), { alcance, ocupacionId: ocupacion })
      const y = alta(x.rolId, { alcance })
      const independiente = alta(await rolNuevo(), { alcance })
      await repo.conceder(independiente)
      assert.equal(await vigente(independiente.id), true)
      const altaX = (c: PoolClient) => adaptar(c).conceder(x)
      const retirar = (c: PoolClient) => disponibilidad(c, 'inactivo')
      const r = await ordenarEscritores(migrador, app, migrador, retirar, altaX, 'COMMIT')
      conflicto(r.resultadoB, 'dependencias_inactivas')
      assert.equal(await contar(x.id), 0)
      await disponibilidad(migrador, 'activo')
      const s = await ordenarEscritores(app, migrador, migrador, altaX, retirar, 'COMMIT')
      assert.equal(s.resultadoA, 1)
      assert.equal(s.resultadoB.ok, true)
      assert.equal(await vigente(x.id), false)
      assert.equal(await vigente(independiente.id), true)
      await repo.conceder(y)
      await disponibilidad(migrador, 'activo')
      assert.equal(await vigente(x.id), false)
      assert.equal(await vigente(y.id), true)
      assert.equal(await vigente(independiente.id), true)
      await assert.rejects(revisar(repo, x.id, 'ratificar', 1), { codigo: 'solapamiento' })
      await revisar(repo, y.id, 'revocar', 1)
      assert.equal(await revisar(repo, x.id, 'ratificar', 1), 2)
      assert.equal(await vigente(x.id), true)
      const { rows } = await app.query<{ generacion: string }>(
        "SELECT generaciones ->> 'disponibilidad' AS generacion FROM cbc_infra.aut_concesion_revisiones WHERE concesion_id = $1 ORDER BY numero",
        [x.id],
      )
      assert.deepEqual(rows.map(r => r.generacion), ['2', '4'])
      assert.equal((await historial(independiente.id)).length, 1)
    })

    await t.test('suspensión, reemplazo y revocación conservan calendario y evitan conflictos históricos', async () => {
      const x = alta(await rolNuevo())
      const y = alta(x.rolId)
      await repo.conceder(x)
      await revisar(repo, x.id, 'suspender', 1)
      await repo.conceder(y)
      await assert.rejects(revisar(repo, x.id, 'ratificar', 2), { codigo: 'solapamiento' })
      await revisar(repo, x.id, 'revocar', 2)
      await revisar(repo, y.id, 'revocar', 1)
      const z = alta(x.rolId)
      assert.equal(await repo.conceder(z), 1)
      assert.equal(await vigente(z.id), true)
      assert.deepEqual((await historial(x.id)).map(r => [r.estado,r.inicio]), [
        ['activa',pasado], ['suspendida',pasado], ['revocada',pasado],
      ])
      await revisar(repo, z.id, 'suspender', 1)
      await revisar(repo, z.id, 'ratificar', 2)
      assert.equal(await vigente(z.id), true)
      assert.deepEqual((await historial(z.id)).map(r => r.inicio), [pasado,pasado,pasado])
    })

    await t.test('reprogramación obsoleta, revocación futura y calendario retroactivo conservan revisiones', async () => {
      const x = alta(await rolNuevo(), { inicio: futuro })
      await repo.conceder(x)
      await revisar(repo, x.id, 'revocar', 1)
      const y = alta(x.rolId, { inicio: futuro, fin: posterior })
      await repo.conceder(y)
      await repo.conceder(alta(x.rolId, { inicio: posterior }))
      await decirBaja(migrador, 'aut_roles', x.rolId, 'inactivo')
      await decirBaja(migrador, 'aut_roles', x.rolId, 'activo')
      const reprogramar = (revisionEsperada: number, inicio: Date, fin: Date | null) =>
        repo.revisarConcesion({ id: y.id, accion: 'reprogramar', revisionEsperada, inicio, fin, referencia: 'Reprogramación sintética' })
      await assert.rejects(reprogramar(1,pasado,null), { codigo: 'dependencias_inactivas' })
      await revisar(repo, y.id, 'ratificar', 1)
      await reprogramar(2,pasado,fecha('2010-01-01Z'))
      assert.equal(await vigente(y.id), false)
      assert.deepEqual((await historial(y.id)).map(r => r.inicio), [futuro,futuro,pasado])
      const expiradas = [alta(x.rolId, { fin: fecha('2010-01-01Z') }), alta(x.rolId, { fin: fecha('2010-01-01Z') })]
      for (const e of expiradas) {
        await repo.conceder(e)
        assert.equal(await vigente(e.id), false)
      }
    })

    await t.test('ACL confirma propietario, búsqueda acotada y fronteras del runtime', async () => {
      const { rows } = await migrador.query<{
        id: string; publica: boolean; runtime: boolean; propietario: string; configuracion: string[];
      }>(`
        SELECT p.proname AS id, has_function_privilege('public',p.oid,'EXECUTE') AS publica,
          has_function_privilege('cbc_app',p.oid,'EXECUTE') AS runtime,
          pg_get_userbyid(p.proowner) AS propietario, p.proconfig AS configuracion
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'cbc_infra' AND p.proname LIKE 'aut_%'
        ORDER BY p.proname
      `)
      assert.equal(rows.length, 10)
      assert.deepEqual(rows.filter(r => r.runtime).map(r => r.id), [
        'aut_activar_politica', 'aut_conceder', 'aut_crear_catalogo', 'aut_crear_politica',
        'aut_generaciones', 'aut_revisar_concesion',
      ])
      assert.ok(rows.every(r => !r.publica && r.propietario === 'cbc_migraciones'
        && r.configuracion.some(c => c === 'search_path=pg_catalog' || c === 'search_path=pg_catalog, pg_temp')))
      const controles = await app.query(`
        SELECT has_column_privilege(current_user,'cbc_infra.organizacion_puestos_sedes','estado','UPDATE') AS disponibilidad,
          has_column_privilege(current_user,'cbc_infra.aut_roles','generacion_autorizacion','UPDATE') AS generacion,
          has_table_privilege(current_user,'cbc_infra.aut_concesion_revisiones','INSERT,UPDATE,DELETE,TRUNCATE') AS historial,
          has_table_privilege(current_user,'cbc_infra.aut_politica_comun','INSERT,UPDATE,DELETE,TRUNCATE') AS puntero,
          has_table_privilege(current_user,'cbc_infra.aut_designacion_revisiones','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') AS autoridad
      `)
      assert.deepEqual(controles.rows, [{ disponibilidad:false, generacion:false, historial:false, puntero:false, autoridad:false }])
    })
  })
}
