import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ErrorConfiguracion, leerConfiguracion } from '../src/configuracion.ts'

test('usa valores locales y admite opciones numéricas válidas', () => {
  assert.deepEqual(leerConfiguracion({}), {
    host: '127.0.0.1', puerto: 3001, limiteJsonBytes: 16384, esperaCierreMs: 5000,
  })
  assert.deepEqual(leerConfiguracion({
    CBC_API_HOST: '127.0.0.1',
    CBC_API_PORT: '3201',
    CBC_API_JSON_LIMIT_BYTES: '512',
    CBC_API_SHUTDOWN_TIMEOUT_MS: '250',
  }), { host: '127.0.0.1', puerto: 3201, limiteJsonBytes: 512, esperaCierreMs: 250 })
})

test('rechaza escucha no local y valores inválidos sin repetir datos de entrada', () => {
  for (const [variable, valor] of [
    ['CBC_API_HOST', '0.0.0.0'],
    ['CBC_API_HOST', 'valor-sintetico-protegido'],
    ['CBC_API_PORT', ''],
    ['CBC_API_PORT', '65536'],
    ['CBC_API_PORT', '3000.5'],
    ['CBC_API_JSON_LIMIT_BYTES', '0'],
    ['CBC_API_JSON_LIMIT_BYTES', '1048577'],
    ['CBC_API_SHUTDOWN_TIMEOUT_MS', '99'],
  ]) {
    assert.throws(() => leerConfiguracion({ [variable]: valor }), (error: unknown) => {
      assert.ok(error instanceof ErrorConfiguracion)
      assert.ok(error.message.startsWith(variable + ' '))
      assert.doesNotMatch(error.message, /valor-sintetico-protegido|0\.0\.0\.0/)
      return true
    })
  }
})
