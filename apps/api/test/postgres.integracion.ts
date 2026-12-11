import { registrarPruebasDemo } from './demo.postgres.ts'
import { registrarPruebasEvaluador } from './evaluador.postgres.ts'
import { registrarPruebasAutorizacion, registrarPruebasAutorizacionRevision } from './autorizacion.postgres.ts'
import { registrarPruebasCierreFederado } from './cierreFederado.postgres.ts'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import type { TestContext } from 'node:test'
import type { Pool } from 'pg'
import { aplicarMigraciones } from '../scripts/migraciones.ts'
import { crearAplicacion } from '../src/app.ts'
import { leerConfiguracionPostgres } from '../src/postgres/configuracion.ts'
import { crearPoolPostgres, postgresDisponible } from '../src/postgres/pool.ts'
import { enTransaccion } from '../src/postgres/transaccion.ts'
import { registrarPruebasOrganizacion } from './organizacion.postgres.ts'

assert.equal(process.env.CBC_PG_ENTORNO, 'pruebas', 'La integración exige CBC_PG_ENTORNO=pruebas.')
const variables = { ...process.env, CBC_PG_POOL_MAX: '1' }
const configApp = leerConfiguracionPostgres(variables, 'app')
const configMigraciones = leerConfiguracionPostgres(variables, 'migraciones')
const silencio = () => {}
const app = crearPoolPostgres(configApp, silencio)
const migraciones = crearPoolPostgres(configMigraciones, silencio)
const migracionesConcurrentes = crearPoolPostgres({ ...configMigraciones, max: 2 }, silencio)
const appCierres = crearPoolPostgres({ ...configApp, max: 4 }, silencio)

async function destino(pool: Pool) {
  const resultado = await pool.query(
    "SELECT current_database() AS base, current_user AS rol, current_setting('server_version_num')::int / 10000 AS mayor",
  )
  return resultado.rows[0]
}

before(async () => {
  // Verificar el destino de ambas conexiones antes de ejecutar cualquier escritura.
  assert.deepEqual(await destino(migraciones), { base: 'cbc_lab_pruebas', rol: 'cbc_migraciones', mayor: 18 })
  assert.deepEqual(await destino(app), { base: 'cbc_lab_pruebas', rol: 'cbc_app', mayor: 18 })
})

after(async () => {
  await Promise.all([app.end(), migraciones.end(), appCierres.end(), migracionesConcurrentes.end()])
})

test('conecta por TCP a PostgreSQL 18 y conserva parámetros como valores literales', async () => {
  assert.equal(await postgresDisponible(app), true)
  const texto = "dato sintético con comillas ' y un punto y coma;"
  const resultado = await app.query<{ texto: string }>('SELECT $1::text AS texto', [texto])
  assert.deepEqual(resultado.rows, [{ texto }])
})

test('readiness consulta PostgreSQL y responde 503 ante un rechazo de conexión', async (contexto) => {
  const inaccesible = crearPoolPostgres({ ...configApp, password: configApp.password + '-incorrecta' }, silencio)
  contexto.after(() => inaccesible.end())
  assert.equal(await postgresDisponible(inaccesible), false)

  async function consultar(pool: Pool, contexto: TestContext) {
    const srv = crearAplicacion({ limiteJsonBytes: 64 }, silencio, () => postgresDisponible(pool))
      .listen(0, '127.0.0.1')
    contexto.after(() => new Promise<void>((resolve) => srv.close(() => resolve())))
    await once(srv, 'listening')
    const direccion = srv.address()
    assert.ok(direccion && typeof direccion === 'object')
    const url = 'http://127.0.0.1:' + direccion.port + '/api/v1/'
    const [health, ready] = await Promise.all([fetch(url + 'health'), fetch(url + 'ready')])
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), { estado: 'ok' })
    return { estado: ready.status, cuerpo: await ready.json() }
  }

  assert.deepEqual(await consultar(app, contexto), { estado: 200, cuerpo: { estado: 'ok' } })
  assert.deepEqual(await consultar(inaccesible, contexto), { estado: 503, cuerpo: { estado: 'no_disponible' } })
})

test('acota la espera de readiness al saturar el pool y recupera al liberar', async () => {
  const cliente = await app.connect()
  try {
    assert.equal(await postgresDisponible(app), false)
  } finally {
    cliente.release()
  }
  assert.equal(app.waitingCount, 0)
  assert.equal(await postgresDisponible(app), true)
})

test('ejecuta migraciones y comprueba su registro y reaplicación idempotente', async () => {
  const pendientes = await aplicarMigraciones(migraciones)
  assert.ok(pendientes >= 0 && pendientes <= 9)
  assert.equal(await aplicarMigraciones(migraciones), 0)
  const registro = await migraciones.query('SELECT name FROM cbc_infra.migraciones ORDER BY id')
  assert.deepEqual(registro.rows, [
    { name: '202612080001_infraestructura' },
    { name: '202612080002_organizacion' },
    { name: '202612090001_identidad' },
    { name: '202612090002_cierre_federado' },
    { name: '202612090003_organizacion_autorizacion' },
    { name: '202612090004_catalogo_autorizacion' },
    { name: '202612090005_concesiones_autorizacion' },
    { name: '202612100001_autorizacion_vigencia_disponibilidad' },
    { name: '202612110001_demo_autorizacion' },
  ])
  const version = await app.query('SELECT version FROM cbc_infra.version_infraestructura')
  assert.deepEqual(version.rows, [{ version: 1 }])
})

test('el rol de aplicación carece de privilegios administrativos, DDL y escritura técnica', async () => {
  const permisos = await app.query(`
    SELECT rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls,
           has_database_privilege(current_database(), 'CREATE') AS crear_esquemas,
           has_database_privilege(current_database(), 'TEMPORARY') AS crear_temporales,
           has_schema_privilege('public', 'CREATE') AS crear_publico,
           has_schema_privilege('cbc_infra', 'CREATE') AS crear_infra,
           has_table_privilege('cbc_infra.migraciones', 'SELECT') AS leer_migraciones,
           has_table_privilege('cbc_infra.version_infraestructura', 'INSERT') AS escribir_version,
           has_database_privilege('postgres', 'CONNECT') AS conectar_otra_base
      FROM pg_roles WHERE rolname = current_user
  `)
  assert.equal(Object.keys(permisos.rows[0]).length, 12)
  assert.ok(Object.values(permisos.rows[0]).every((valor) => valor === false))
  await assert.rejects(app.query('CREATE TABLE cbc_infra.prueba_permisos (id integer)'), { code: '42501' })
})

test('confirma en la misma conexión, revierte fallos y libera el cliente', async () => {
  const pid = await enTransaccion(migraciones, async (cliente) => {
    await cliente.query('CREATE TEMP TABLE prueba_transaccion (valor text)')
    await cliente.query('INSERT INTO prueba_transaccion VALUES ($1)', ['sintético confirmado'])
    const resultado = await cliente.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')
    return resultado.rows[0].pid
  })
  assert.equal(migraciones.idleCount, 1)

  await assert.rejects(enTransaccion(migraciones, async (cliente) => {
    const conexion = await cliente.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')
    assert.equal(conexion.rows[0].pid, pid)
    await cliente.query('INSERT INTO prueba_transaccion VALUES ($1)', ['sintético revertido'])
    await cliente.query('SELECT 1 / 0')
  }), { code: '22012' })

  assert.equal(migraciones.idleCount, 1)
  assert.equal(migraciones.waitingCount, 0)
  const valores = await migraciones.query('SELECT valor FROM prueba_transaccion')
  assert.deepEqual(valores.rows, [{ valor: 'sintético confirmado' }])
  await migraciones.query('DROP TABLE pg_temp.prueba_transaccion')
})

test('descarta una conexión perdida aun cuando falla ROLLBACK', async (contexto) => {
  const otraConexion = crearPoolPostgres(configMigraciones, silencio)
  contexto.after(() => otraConexion.end())
  await assert.rejects(enTransaccion(migraciones, async (cliente) => {
    const resultado = await cliente.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')
    const { rows } = await otraConexion.query<{ terminada: boolean }>(
      'SELECT pg_terminate_backend($1, $2) AS terminada', [resultado.rows[0].pid, 750],
    )
    assert.equal(rows[0].terminada, true)
    await cliente.query('SELECT 1')
  }), /terminat|closed|queryable/i)
  assert.equal(migraciones.totalCount, 0)
  assert.equal(migraciones.waitingCount, 0)
  assert.equal(await postgresDisponible(migraciones), true)
})

registrarPruebasOrganizacion(app, migraciones)

registrarPruebasCierreFederado(appCierres, migraciones)

registrarPruebasAutorizacion(appCierres, migraciones)

registrarPruebasAutorizacionRevision(appCierres, migracionesConcurrentes)

registrarPruebasEvaluador(appCierres, migracionesConcurrentes)

registrarPruebasDemo(appCierres, migracionesConcurrentes)
