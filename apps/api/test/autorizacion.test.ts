import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { comprobarAlcance, comprobarClave, comprobarId, comprobarIntervalo, comprobarReferencia } from '../src/autorizacion/dominio/persistencia.ts'
import type { RepositorioAutorizacion } from '../src/autorizacion/aplicacion/repositorio.ts'
import { crearPersistenciaAutorizacion } from '../src/autorizacion/aplicacion/persistencia.ts'
import { errorAutorizacionPostgres } from '../src/autorizacion/infraestructura/postgres.ts'

test('el intervalo acepta fin abierto y exige instantes finitos y ordenados', () => {
  const inicio = new Date('2030-01-01Z')
  assert.doesNotThrow(() => comprobarIntervalo({ inicio, fin: null }))
  for (const fin of [inicio, new Date('2029-01-01Z'), new Date(NaN)]) {
    assert.throws(() => comprobarIntervalo({ inicio, fin }), { codigo: 'entrada_invalida' })
  }
  assert.throws(() => comprobarIntervalo({ inicio: new Date(NaN), fin: null }), { codigo: 'entrada_invalida' })
})

test('el alcance explícito separa laboratorio y área y valida las referencias', () => {
  assert.doesNotThrow(() => comprobarAlcance({ tipo: 'laboratorio' }))
  assert.doesNotThrow(() => comprobarAlcance({ tipo: 'area', areaId: randomUUID(), adscripcionId: randomUUID() }))
  assert.throws(() => comprobarAlcance({ tipo: 'area', areaId: 'invalido', adscripcionId: randomUUID() }),
    { codigo: 'entrada_invalida' })
  assert.throws(() => comprobarAlcance(Object.assign({ tipo: 'laboratorio' as const }, { areaId: randomUUID() })),
    { codigo: 'entrada_invalida' })
})

test('las claves técnicas, UUID y referencias rechazan entradas no válidas', () => {
  for (const [funcion, valor] of [[comprobarId, 'sede'], [comprobarClave, 'Rol Sintético'], [comprobarReferencia, ' ']] as const) {
    assert.throws(() => funcion(valor), { codigo: 'entrada_invalida' })
  }
})

test('la aplicación rechaza el nombre técnico reservado y una revisión no válida antes del repositorio', async () => {
  const nunca = new Proxy({} as RepositorioAutorizacion, {
    get() { throw new Error('No debe consultar el repositorio') },
  })
  const servicio = crearPersistenciaAutorizacion(nunca)
  await assert.rejects(servicio.crearRol({ id: randomUUID(), clave: 'superusuario', nombre: 'Sintético' }),
    { codigo: 'entrada_invalida' })
  await assert.rejects(servicio.revisarConcesion({
    id: randomUUID(), accion: 'revocar', revisionEsperada: 0, referencia: 'Prueba',
  }), { codigo: 'entrada_invalida' })
})

test('la traducción de PostgreSQL distingue conflicto, revocación y fallo sin filtrar diagnóstico', () => {
  const casos = [
    [{ code: '23505' }, 'duplicado'],
    [{ code: '23514', constraint: 'aut_vigencia_solapada' }, 'solapamiento'],
    [{ code: '23514', constraint: 'aut_transicion_invalida' }, 'transicion_invalida'],
    [{ code: '40P01' }, 'conflicto_transaccional'],
    [{ code: '08006', message: 'texto sintético excluido' }, 'persistencia_no_disponible'],
  ] as const
  for (const [error, codigo] of casos) assert.equal(errorAutorizacionPostgres(error).message, codigo)
})
