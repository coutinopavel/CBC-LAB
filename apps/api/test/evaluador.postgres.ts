import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import type { Pool, PoolClient } from 'pg'
import { crearEvaluadorAutorizacion, type ResolucionRecurso } from '../src/autorizacion/aplicacion/evaluador.ts'
import type { AmbitoCanonico, LecturaAutorizacion } from '../src/autorizacion/dominio/evaluacion.ts'
import type { NuevaConcesion } from '../src/autorizacion/dominio/persistencia.ts'
import { crearEvaluadorAutorizacionPostgres, crearRepositorioEvaluacionPostgres } from '../src/autorizacion/infraestructura/evaluacionPostgres.ts'
import { crearPersistenciaAutorizacionPostgres } from '../src/autorizacion/infraestructura/postgres.ts'
import { bloqueoObservable, insertarOrganizacion } from './autorizacion.postgres.ts'
import { compatibilidadSintetica, perfilSintetico, tipoSintetico, type ContextoSintetico } from './evaluador.fixture.ts'

const pasado = new Date('2000-01-01T00:00:00Z')
const futuro = new Date('2090-01-01T00:00:00Z')
const referencia = 'Fixture sintético del evaluador'

function persistencia(pool: Pool | PoolClient) {
  return crearPersistenciaAutorizacionPostgres(pool, compatibilidadSintetica)
}

async function provisionarPoliticas(app: Pool) {
  const repo = persistencia(app)
  const rolLectura = randomUUID()
  const rolRevision = randomUUID()
  const rolSinPermiso = randomUUID()
  const consulta = randomUUID()
  const revision = randomUUID()
  const catalogo = randomUUID()
  const completa = randomUUID()
  const vacia = randomUUID()
  const incompatible = randomUUID()
  const guardasFuturas = 'version-futura-fixture'
  for (const id of [rolLectura, rolRevision, rolSinPermiso]) {
    await repo.crearRol({ id, clave: 'rol-' + id, nombre: 'Rol sintético del evaluador' })
  }
  await repo.crearPermiso({ id: consulta, tipoRecurso: tipoSintetico, accion: 'consultar', modulo: 'fixture', ambito: 'ambos' })
  await repo.crearPermiso({ id: revision, tipoRecurso: tipoSintetico, accion: 'revisar', modulo: 'fixture', ambito: 'area' })
  await repo.crearCatalogo(catalogo, [])
  const relaciones = [{ rolId: rolLectura, permisoId: consulta }, { rolId: rolRevision, permisoId: revision }]
  for (const [id, guardas, reglas] of [
    [completa, compatibilidadSintetica.guardas, relaciones],
    [vacia, compatibilidadSintetica.guardas, []],
    [incompatible, guardasFuturas, relaciones],
  ] as const) {
    await repo.crearPolitica({ id, catalogoId: catalogo, implementacion: compatibilidadSintetica.implementacion,
      guardas, relaciones: [...reglas] })
  }
  return { rolLectura, rolRevision, rolSinPermiso, catalogo, completa, vacia, incompatible, guardasFuturas }
}

async function prepararRecursos(migrador: Pool) {
  const f = await insertarOrganizacion(migrador)
  const zonaVecina = randomUUID()
  await migrador.query("INSERT INTO cbc_infra.organizacion_areas (id,laboratorio_id,nombre) VALUES ($1,$2,'Área sintética')",
    [zonaVecina,f.sede])
  const mapa = new Map<string, ResolucionRecurso<ContextoSintetico>>()
  const agregar = (ambito: AmbitoCanonico, contexto: ContextoSintetico = { habilitado: true, titularId: f.otroActor }) => {
    const id = randomUUID()
    mapa.set(id, { estado: 'resuelto', ambito, contexto })
    return id
  }
  const area = agregar({ tipo: 'area', laboratorioId: f.sede, areaId: f.area })
  return {
    f, area, agregar,
    sede: agregar({ tipo: 'laboratorio', laboratorioId: f.sede }),
    otraSede: agregar({ tipo: 'laboratorio', laboratorioId: f.otraSede }),
    otraArea: agregar({ tipo: 'area', laboratorioId: f.sede, areaId: zonaVecina }),
    cruzado: agregar({ tipo: 'area', laboratorioId: f.sede, areaId: f.otraArea }),
    resolver: { resolver: async ({ id }: { id?: string }): Promise<ResolucionRecurso<ContextoSintetico>> =>
      id ? mapa.get(id) ?? { estado: 'ausente' } : { estado: 'ausente' } },
    solicitar: (id = area, accion = 'consultar', usuarioId = f.actor) =>
      ({ actor: { usuarioId }, accion, recurso: { tipo: tipoSintetico, id } }),
  }
}

type Recursos = Awaited<ReturnType<typeof prepararRecursos>>

function nuevaConcesion({ f }: Recursos, rolId: string, cambios: Partial<NuevaConcesion> = {}): NuevaConcesion {
  return { id: randomUUID(), rolId, referencia, inicio: pasado, fin: null, alcance: { tipo: 'laboratorio' },
    asignacionId: f.asignacion, usuarioId: f.actor, laboratorioId: f.sede, ...cambios }
}

async function adscribir(app: Pool, { f }: Recursos) {
  const adscripcionId = randomUUID()
  await persistencia(app).crearAdscripcion({ id: adscripcionId, asignacionId: f.asignacion,
    usuarioId: f.actor, laboratorioId: f.sede, areaId: f.area, inicio: pasado, fin: null })
  return { tipo: 'area' as const, areaId: f.area, adscripcionId }
}

async function ocupar(app: Pool, migrador: Pool, { f }: Recursos) {
  const repo = persistencia(app)
  const puestoId = randomUUID()
  const ocupacionId = randomUUID()
  await repo.crearPuesto({ id: puestoId, clave: 'puesto-' + puestoId, nombre: 'Puesto sintético',
    descripcion: '', distribucion: 'confirmada' })
  await migrador.query(`
    INSERT INTO cbc_infra.organizacion_puestos_sedes (puesto_id,laboratorio_id,estado,referencia)
    VALUES ($1,$2,'activo',$3)
  `, [puestoId,f.sede,referencia])
  await repo.crearOcupacion({ id: ocupacionId, puestoId, asignacionId: f.asignacion, usuarioId: f.actor,
    laboratorioId: f.sede, alcance: { tipo: 'laboratorio' }, inicio: pasado, fin: null })
  return { ocupacionId, disponibilidad: (cliente: Pool | PoolClient, estado: 'activo' | 'inactivo') =>
    cliente.query('UPDATE cbc_infra.organizacion_puestos_sedes SET estado = $3 WHERE puesto_id = $1 AND laboratorio_id = $2',
      [puestoId, f.sede, estado]) }
}

function estadoAsignacion(cliente: Pool | PoolClient, id: string, estado: 'activo' | 'inactivo') {
  return cliente.query('UPDATE cbc_infra.organizacion_asignaciones SET estado = $2 WHERE id = $1', [id,estado])
}

async function comprobarInstantanea(
  app: Pool, escritor: Pool, observador: Pool, recursos: Recursos, cambiar: (cliente: PoolClient) => Promise<unknown>,
) {
  const lector = await app.connect()
  try {
    const autor = await escritor.connect()
    try {
      const barreraId = randomUUID()
      const observar = await bloqueoObservable(observador, lector, autor)
      await autor.query('BEGIN')
      await autor.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [barreraId])
      // El CTE de prueba pausa la sentencia una vez adquirida su instantánea.
      // La subconsulta lateral toma la identidad de la fila emitida tras la espera.
      const barrera = crearRepositorioEvaluacionPostgres({
        query: (sql, params) => lector.query<LecturaAutorizacion>(`
          WITH barrera AS MATERIALIZED (
            SELECT $1::uuid AS actor, pg_advisory_xact_lock(hashtextextended($6,0))
          )
          SELECT e.* FROM barrera CROSS JOIN LATERAL (
            ${sql.replaceAll('$1::uuid', 'barrera.actor')}
          ) e
        `, [...params,barreraId]),
      })
      const bloqueado = crearEvaluadorAutorizacion(recursos.resolver,barrera,perfilSintetico)
      const enCurso = bloqueado.evaluar(recursos.solicitar())
      try {
        await observar()
        await cambiar(autor)
        await autor.query('COMMIT')
      } finally {
        await autor.query('ROLLBACK')
        await enCurso
      }
      return { anterior: await enCurso, siguiente: await crearEvaluadorAutorizacionPostgres(
        app, recursos.resolver, perfilSintetico,
      ).evaluar(recursos.solicitar()) }
    } finally {
      autor.release()
    }
  } finally {
    lector.release()
  }
}

export function registrarPruebasEvaluador(app: Pool, migrador: Pool) {
  test('evaluador RBAC con política y elegibilidad en PostgreSQL real', async t => {
    const repo = persistencia(app)
    const politica = await provisionarPoliticas(app)
    const activar = async (id: string | null) => repo.activarPolitica(id, (await repo.consultarActivacion())?.revision ?? null)
    const escenario = async () => {
      const recursos = await prepararRecursos(migrador)
      const evaluador = crearEvaluadorAutorizacionPostgres(app, recursos.resolver, perfilSintetico)
      return { recursos, evaluar: (...args: Parameters<typeof recursos.solicitar>) =>
        evaluador.evaluar(recursos.solicitar(...args)) }
    }

    await activar(politica.completa)
    await t.test('resuelve política y compone roles independientes en sede y área propias', async () => {
      const { recursos, evaluar } = await escenario()
      const deSede = nuevaConcesion(recursos, politica.rolLectura)
      const soloArea = nuevaConcesion(recursos, politica.rolRevision, { alcance: await adscribir(app, recursos) })
      await repo.conceder(deSede)
      await repo.conceder(soloArea)
      const lectura = await evaluar(recursos.sede)
      assert.equal(lectura.resultado, 'permitir')
      assert.equal(lectura.evidencia.politica?.id, politica.completa)
      assert.equal(lectura.evidencia.catalogo?.id, politica.catalogo)
      assert.deepEqual(lectura.evidencia.revisiones.map(r => r.id), [deSede.id])
      assert.match(lectura.evidencia.instante, /\.\d{6}Z$/)
      const revisar = await evaluar(recursos.area,'revisar')
      assert.equal(revisar.resultado, 'permitir')
      assert.deepEqual(revisar.evidencia.revisiones.map(r => r.id), [soloArea.id])
      assert.equal((await evaluar(recursos.otraArea,'revisar')).resultado, 'denegar')
      assert.equal((await evaluar(recursos.otraSede)).resultado, 'denegar')
      assert.equal((await evaluar(recursos.cruzado)).resultado, 'denegar')
      const f = recursos.f
      const asignacionRemota = { asignacionId: f.asignacionOtraSede, usuarioId: f.actor, laboratorioId: f.otraSede }
      const adscripcionRemota = randomUUID()
      await repo.crearAdscripcion({ ...asignacionRemota, id: adscripcionRemota, areaId: f.otraArea, inicio: pasado, fin: null })
      await repo.conceder(nuevaConcesion(recursos, politica.rolRevision, {
        ...asignacionRemota, alcance: { tipo: 'area', areaId: f.otraArea, adscripcionId: adscripcionRemota },
      }))
      await repo.conceder(nuevaConcesion(recursos, politica.rolSinPermiso))
      const areaRemota = recursos.agregar({ tipo: 'area', laboratorioId: f.otraSede, areaId: f.otraArea })
      assert.equal((await evaluar(areaRemota,'revisar')).resultado, 'permitir')
      assert.equal((await evaluar(recursos.otraArea,'revisar')).resultado, 'denegar')
      const propio = recursos.agregar({ tipo:'area', laboratorioId: recursos.f.sede, areaId: recursos.f.area },
        { habilitado:true, titularId:recursos.f.actor })
      const guardada = await evaluar(propio,'revisar')
      assert.equal(guardada.resultado, 'denegar')
      assert.equal(guardada.motivo, 'guarda_incumplida')
    })

    await t.test('deniega ocupación, adscripción y designación reservada sin concesión', async () => {
      const { recursos, evaluar } = await escenario()
      await adscribir(app, recursos)
      await ocupar(app,migrador,recursos)
      const designacion = randomUUID()
      await migrador.query('INSERT INTO cbc_infra.aut_designaciones_reservadas (id,usuario_id,referencia) VALUES ($1,$2,$3)',
        [designacion, recursos.f.actor, randomUUID()])
      await migrador.query(`
        INSERT INTO cbc_infra.aut_designacion_revisiones (designacion_id,numero,estado,inicio)
        VALUES ($1,1,'activa',$2)
      `, [designacion, pasado])
      const r = await evaluar()
      assert.equal(r.resultado, 'denegar')
      assert.equal(r.motivo, 'concesion_insuficiente')
      assert.equal((await evaluar(recursos.area,'consultar',randomUUID())).resultado, 'denegar')
    })

    await t.test('deniega política suspendida, incompatible o sustituida aunque existan concesiones', async () => {
      const { recursos, evaluar } = await escenario()
      await repo.conceder(nuevaConcesion(recursos, politica.rolLectura))
      assert.equal((await evaluar()).resultado, 'permitir')
      await activar(null)
      const suspendida = await evaluar()
      assert.equal(suspendida.resultado, 'denegar')
      assert.equal(suspendida.motivo, 'politica_inactiva')
      const actual = (await repo.consultarActivacion())?.revision ?? null
      await crearPersistenciaAutorizacionPostgres(app, { ...compatibilidadSintetica, guardas: politica.guardasFuturas })
        .activarPolitica(politica.incompatible, actual)
      const incompat = await evaluar()
      assert.equal(incompat.resultado, 'denegar')
      assert.equal(incompat.motivo, 'politica_incompatible')
      await activar(politica.vacia)
      assert.equal((await evaluar()).resultado, 'denegar')
      await activar(politica.completa)
      assert.equal((await evaluar()).resultado, 'permitir')
    })

    await t.test('respeta inicio futuro, vencimiento, suspensión, revocación terminal y ratificación', async () => {
      const { recursos, evaluar } = await escenario()
      const limites = [
        nuevaConcesion(recursos, politica.rolLectura, { inicio:futuro }),
        nuevaConcesion(recursos, politica.rolLectura, { fin:new Date('2010-01-01Z') }),
      ]
      for (const caso of limites) {
        await repo.conceder(caso)
        assert.equal((await evaluar()).resultado, 'denegar')
      }
      const vigente = nuevaConcesion(recursos, politica.rolLectura, { fin:futuro })
      await repo.conceder(vigente)
      assert.equal((await evaluar()).resultado, 'permitir')
      await repo.revisarConcesion({ id:vigente.id, accion:'suspender', revisionEsperada:1, referencia })
      assert.equal((await evaluar()).resultado, 'denegar')
      await repo.revisarConcesion({ id:vigente.id, accion:'ratificar', revisionEsperada:2, referencia })
      const ratificada = await evaluar()
      assert.equal(ratificada.resultado, 'permitir')
      assert.equal(ratificada.evidencia.revisiones[0]?.revision, 3)
      await repo.revisarConcesion({ id:vigente.id, accion:'revocar', revisionEsperada:3, referencia })
      assert.equal((await evaluar()).resultado, 'denegar')
      await assert.rejects(repo.revisarConcesion({ id:vigente.id, accion:'ratificar', revisionEsperada:4, referencia }),
        { codigo:'transicion_invalida' })
    })

    await t.test('la reactivación organizacional requiere ratificación y la baja del actor deniega', async () => {
      const { recursos, evaluar } = await escenario()
      const concesion = nuevaConcesion(recursos, politica.rolLectura)
      await repo.conceder(concesion)
      assert.equal((await evaluar()).resultado, 'permitir')
      await estadoAsignacion(migrador,recursos.f.asignacion,'inactivo')
      assert.equal((await evaluar()).resultado, 'denegar')
      await estadoAsignacion(migrador,recursos.f.asignacion,'activo')
      assert.equal((await evaluar()).resultado, 'denegar')
      await repo.revisarConcesion({ id:concesion.id, accion:'ratificar', revisionEsperada:1, referencia })
      assert.equal((await evaluar()).resultado, 'permitir')
      await migrador.query("UPDATE cbc_infra.organizacion_usuarios SET estado = 'inactivo' WHERE id = $1", [recursos.f.actor])
      const inactivo = await evaluar()
      assert.equal(inactivo.resultado, 'denegar')
      assert.equal(inactivo.motivo, 'actor_inactivo')
    })

    await t.test('disponibilidad retira la dependiente y deja en vigor una concesión independiente', async () => {
      const { recursos, evaluar } = await escenario()
      const puesto = await ocupar(app,migrador,recursos)
      const dependiente = nuevaConcesion(recursos, politica.rolLectura, { ocupacionId:puesto.ocupacionId })
      await repo.conceder(dependiente)
      const independiente = nuevaConcesion(recursos, politica.rolRevision, { alcance:await adscribir(app, recursos) })
      await repo.conceder(independiente)
      assert.equal((await evaluar()).resultado, 'permitir')
      await puesto.disponibilidad(migrador,'inactivo')
      assert.equal((await evaluar()).resultado, 'denegar')
      assert.equal((await evaluar(recursos.area,'revisar')).resultado, 'permitir')
      await puesto.disponibilidad(migrador,'activo')
      assert.equal((await evaluar()).resultado, 'denegar')
      await repo.revisarConcesion({ id:dependiente.id, accion:'ratificar', revisionEsperada:1, referencia })
      assert.equal((await evaluar()).resultado, 'permitir')
    })

    await t.test('una conexión física perdida no permite una operación', async () => {
      const { recursos } = await escenario()
      const c = await app.connect()
      const alCerrar = () => {}
      c.on('error',alCerrar)
      try {
        const pid = (await c.query<{ id:number }>('SELECT pg_backend_pid() AS id')).rows[0]?.id
        assert.equal((await app.query('SELECT pg_terminate_backend($1,750) AS ok',[pid])).rows[0]?.ok, true)
        assert.deepEqual(await crearEvaluadorAutorizacion(recursos.resolver,crearRepositorioEvaluacionPostgres(c),perfilSintetico)
          .evaluar(recursos.solicitar()),
          { resultado:'no_evaluable', motivo:'dependencia_no_disponible' })
      } finally {
        c.release(true)
        c.off('error',alCerrar)
      }
    })

    for (const cambio of ['revocación','activación','baja','disponibilidad'] as const) {
      await t.test(`una evaluación concurrente con ${cambio} usa una sola instantánea y la siguiente observa el cambio`, async () => {
        const { recursos } = await escenario()
        const puesto = cambio === 'disponibilidad' ? await ocupar(app,migrador,recursos) : undefined
        const concesion = nuevaConcesion(recursos, politica.rolLectura, { ocupacionId:puesto?.ocupacionId })
        await repo.conceder(concesion)
        const esperada = (await repo.consultarActivacion())?.revision ?? null
        const escritor = cambio === 'revocación' || cambio === 'activación' ? app : migrador
        const r = await comprobarInstantanea(app, escritor, migrador, recursos, async c => {
          switch (cambio) {
            case 'revocación': return persistencia(c).revisarConcesion({
              id:concesion.id, accion:'revocar', revisionEsperada:1, referencia,
            })
            case 'activación': return persistencia(c).activarPolitica(politica.vacia,esperada)
            case 'baja': return estadoAsignacion(c,recursos.f.asignacion,'inactivo')
            case 'disponibilidad': return puesto?.disponibilidad(c,'inactivo')
          }
        })
        assert.equal(r.anterior.resultado,'permitir')
        assert.equal(r.anterior.evidencia.politica?.id,politica.completa)
        assert.deepEqual(r.anterior.evidencia.revisiones.map(x => [x.id,x.revision]),[[concesion.id,1]])
        assert.equal(r.siguiente.resultado,'denegar')
        assert.equal(r.siguiente.evidencia?.politica?.id,cambio === 'activación' ? politica.vacia : politica.completa)
        assert.equal(r.siguiente.evidencia?.revisiones.length,0)
        if (cambio === 'activación') await activar(politica.completa)
      })
    }
  })
}
