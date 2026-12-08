import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Pool } from 'pg'
import type { CasosOrganizacion } from '../src/organizacion/aplicacion/casosDeUso.ts'
import { crearOrganizacionPostgres } from '../src/organizacion/infraestructura/postgres.ts'

const idInexistente = '20000000-0000-4000-8000-000000000000'

async function cargarOrganizacion(casos: CasosOrganizacion) {
  const norte = await casos.laboratorios.crear('Laboratorio ficticio A')
  const sur = await casos.laboratorios.crear('Laboratorio ficticio B')
  const primera = await casos.areas.crear(norte.id, 'Área ficticia A')
  const segunda = await casos.areas.crear(sur.id, 'Área ficticia B')
  const simple = await casos.usuarios.crear('Usuario sintético simple')
  const multiple = await casos.usuarios.crear('Usuario sintético múltiple')
  const sinAsignacion = await casos.usuarios.crear('Usuario sintético sin asignación')
  const unica = await casos.asignaciones.crear(simple.id, norte.id)
  const multipleNorte = await casos.asignaciones.crear(multiple.id, norte.id)
  const multipleSur = await casos.asignaciones.crear(multiple.id, sur.id)
  return { norte, sur, primera, segunda, simple, multiple, sinAsignacion, unica, multipleNorte, multipleSur }
}

export function registrarPruebasOrganizacion(app: Pool, migraciones: Pool) {
  const organizacion = crearOrganizacionPostgres(app)

  async function conFixture(operar: (casos: CasosOrganizacion) => Promise<void>) {
    const finDeFixture = new Error('Revertir datos sintéticos del escenario.')
    await assert.rejects(organizacion.ejecutarEnTransaccion(async (casos) => {
      await operar(casos)
      throw finDeFixture
    }), (error) => error === finDeFixture)
  }

  test('crea, consulta y acota áreas y asignaciones por sus referencias', async () => {
    await conFixture(async (casos) => {
      const datos = await cargarOrganizacion(casos)
      const { norte, sur, primera, segunda, simple, multiple, sinAsignacion, unica, multipleNorte, multipleSur } = datos
      assert.deepEqual(await casos.laboratorios.consultar(norte.id), norte)
      assert.deepEqual(await casos.areas.consultar(primera.id), primera)
      assert.deepEqual(await casos.usuarios.consultar(simple.id), simple)
      assert.deepEqual(await casos.asignaciones.consultar(unica.id), unica)
      assert.deepEqual(await casos.areas.listarPorLaboratorio(norte.id), [primera])
      assert.deepEqual(await casos.areas.listarPorLaboratorio(sur.id), [segunda])
      assert.deepEqual(await casos.asignaciones.listarPorLaboratorio(sur.id), [multipleSur])
      assert.deepEqual(await casos.asignaciones.listarPorUsuario(simple.id), [unica])
      assert.deepEqual(await casos.asignaciones.listarPorUsuario(sinAsignacion.id), [])
      assert.deepEqual(new Set(await casos.asignaciones.listarPorUsuario(multiple.id)),
        new Set([multipleNorte, multipleSur]))
      assert.deepEqual(new Set(await casos.asignaciones.listarPorLaboratorio(norte.id)),
        new Set([unica, multipleNorte]))
    })
  })

  test('desactiva y reactiva entidades sin perder referencias ni duplicar asignaciones', async () => {
    await conFixture(async (casos) => {
      const datos = await cargarOrganizacion(casos)
      const { norte, primera, simple, unica } = datos
      const inactivo = await casos.laboratorios.cambiarEstado(norte.id, 'inactivo')
      assert.ok(inactivo)
      assert.equal(inactivo.estado, 'inactivo')
      assert.deepEqual(inactivo.creadoEn, norte.creadoEn)
      assert.ok(inactivo.actualizadoEn >= norte.actualizadoEn)
      assert.deepEqual(await casos.laboratorios.cambiarEstado(norte.id, 'inactivo'), inactivo)
      assert.equal(await casos.laboratorios.cambiarEstado(idInexistente, 'activo'), null)
      assert.deepEqual(await casos.areas.listarPorLaboratorio(norte.id), [primera])
      assert.equal((await casos.areas.cambiarEstado(primera.id, 'inactivo'))?.laboratorioId, norte.id)
      assert.equal((await casos.usuarios.cambiarEstado(simple.id, 'inactivo'))?.estado, 'inactivo')
      assert.equal((await casos.asignaciones.consultar(unica.id))?.estado, 'activo')
      assert.equal((await casos.asignaciones.cambiarEstado(unica.id, 'inactivo'))?.estado, 'inactivo')
      assert.equal((await casos.asignaciones.listarPorLaboratorio(norte.id)).find((fila) => fila.id === unica.id)?.estado,
        'inactivo')
      assert.equal((await casos.asignaciones.cambiarEstado(unica.id, 'activo'))?.id, unica.id)
      assert.equal((await casos.asignaciones.cambiarEstado(unica.id, 'inactivo'))?.estado, 'inactivo')
      // PostgreSQL debe rechazar el par aunque la asignación existente esté inactiva.
      await assert.rejects(casos.asignaciones.crear(simple.id, norte.id), { codigo: 'asignacion_duplicada' })
    })
  })

  test('distingue referencias inexistentes y revierte cambios organizacionales al fallar una operación', async () => {
    await assert.rejects(organizacion.casos.areas.crear(idInexistente, 'Área ficticia'), {
      codigo: 'laboratorio_inexistente',
    })
    let laboratorioCreado = ''
    let usuarioCreado = ''
    await assert.rejects(organizacion.ejecutarEnTransaccion(async (casos) => {
      const laboratorio = await casos.laboratorios.crear('Laboratorio ficticio para rollback')
      const usuario = await casos.usuarios.crear('Usuario ficticio para rollback')
      laboratorioCreado = laboratorio.id
      usuarioCreado = usuario.id
      await casos.asignaciones.crear(usuario.id, idInexistente)
    }), { codigo: 'laboratorio_inexistente' })
    assert.equal(await organizacion.casos.laboratorios.consultar(laboratorioCreado), null)
    assert.equal(await organizacion.casos.usuarios.consultar(usuarioCreado), null)

    await assert.rejects(organizacion.ejecutarEnTransaccion(async (casos) => {
      const laboratorio = await casos.laboratorios.crear('Laboratorio ficticio para usuario ausente')
      await casos.asignaciones.crear(idInexistente, laboratorio.id)
    }), { codigo: 'usuario_inexistente' })
  })

  test('confirma un caso compuesto y hace cumplir la identidad única de cada tabla', async () => {
    const guardado = await organizacion.ejecutarEnTransaccion(async (casos) => {
      const laboratorio = await casos.laboratorios.crear('Laboratorio ficticio para commit')
      const area = await casos.areas.crear(laboratorio.id, 'Área ficticia para commit')
      return { laboratorio, area }
    })
    assert.deepEqual(await organizacion.casos.laboratorios.consultar(guardado.laboratorio.id), guardado.laboratorio)
    assert.deepEqual(await organizacion.casos.areas.consultar(guardado.area.id), guardado.area)
    const colision = crearOrganizacionPostgres(app, () => guardado.laboratorio.id)
    await assert.rejects(colision.casos.laboratorios.crear('Laboratorio ficticio duplicado'), {
      codigo: 'identidad_duplicada',
    })
  })

  test('aplica privilegios por columna y conserva referencias con RESTRICT', async () => {
    const consulta = await app.query(`
      SELECT has_column_privilege('cbc_infra.organizacion_laboratorios', 'nombre', 'INSERT') AS insertar_nombre,
             has_column_privilege('cbc_infra.organizacion_laboratorios', 'estado', 'UPDATE') AS actualizar_estado,
             has_column_privilege('cbc_infra.organizacion_laboratorios', 'id', 'UPDATE') AS cambiar_id,
             has_column_privilege('cbc_infra.organizacion_laboratorios', 'creado_en', 'INSERT') AS falsear_creacion,
             has_column_privilege('cbc_infra.organizacion_laboratorios', 'actualizado_en', 'UPDATE') AS falsear_actualizacion,
             has_table_privilege('cbc_infra.organizacion_asignaciones', 'DELETE') AS eliminar_asignacion,
             has_table_privilege('cbc_infra.organizacion_asignaciones', 'TRUNCATE') AS truncar_asignacion
    `)
    assert.deepEqual(consulta.rows, [{
      insertar_nombre: true, actualizar_estado: true, cambiar_id: false, falsear_creacion: false,
      falsear_actualizacion: false, eliminar_asignacion: false, truncar_asignacion: false,
    }])
    const referencias = await migraciones.query(`
      SELECT conname, confdeltype, confupdtype FROM pg_constraint
      WHERE conrelid IN ('cbc_infra.organizacion_asignaciones'::regclass, 'cbc_infra.organizacion_areas'::regclass)
      AND contype = 'f' ORDER BY conname
    `)
    assert.equal(referencias.rows.length, 3)
    assert.ok(referencias.rows.every((referencia) => referencia.confdeltype === 'r' && referencia.confupdtype === 'r'))
    await assert.rejects(app.query(
      "INSERT INTO cbc_infra.organizacion_usuarios (id, nombre) VALUES ($1, '   ')", [idInexistente],
    ), { code: '23514' })
  })
}
