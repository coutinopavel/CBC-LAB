import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leerConfiguracionPostgres } from '../src/postgres/configuracion.ts'

test('resuelve por separado las identidades de ejecución y migración', () => {
  const variables = {
    CBC_PG_APP_PASSWORD: 'demo-app',
    CBC_PG_MIGRACIONES_PASSWORD: 'demo-migraciones',
  }
  const app = leerConfiguracionPostgres(variables, 'app')
  const migraciones = leerConfiguracionPostgres({ ...variables, CBC_PG_ENTORNO: 'pruebas' }, 'migraciones')
  assert.equal(app.user, 'cbc_app')
  assert.equal(app.database, 'cbc_lab_dev')
  assert.equal(app.host, '127.0.0.1')
  assert.equal(app.port, 55432)
  assert.equal(app.max, 4)
  assert.equal(migraciones.user, 'cbc_migraciones')
  assert.equal(migraciones.database, 'cbc_lab_pruebas')
  assert.equal(migraciones.port, 55433)
  assert.equal(migraciones.password, 'demo-migraciones')
})

test('exige credenciales del rol y rechaza ajustes inseguros sin revelar su valor', () => {
  assert.throws(() => leerConfiguracionPostgres({}, 'app'), /CBC_PG_APP_PASSWORD/)
  const variables = { CBC_PG_APP_PASSWORD: 'demo-app' }
  assert.throws(() => leerConfiguracionPostgres(variables, 'migraciones'), /CBC_PG_MIGRACIONES_PASSWORD/)
  for (const caso of [
    { CBC_PG_ENTORNO: 'dato-no-publico' },
    { CBC_PG_PORT: 'dato-no-publico' },
    { CBC_PG_POOL_MAX: '17' },
    { CBC_PG_TIMEOUT_MS: '0' },
    { CBC_PG_APP_PASSWORD: ' ' },
    { CBC_PG_ENTORNO: 'pruebas', CBC_PG_PORT: '55432' },
  ]) {
    assert.throws(() => leerConfiguracionPostgres({ ...variables, ...caso }, 'app'), {
      name: 'ErrorConfiguracion',
      message: /^CBC_PG_(?!.*dato-no-publico)/,
    })
  }
})
