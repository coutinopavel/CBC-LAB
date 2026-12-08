import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crearCasosOrganizacion } from '../src/organizacion/aplicacion/casosDeUso.ts'
import type { DatosCreacion, RepositorioEntidad } from '../src/organizacion/aplicacion/repositorios.ts'
import type { Area, Asignacion, EntidadOrganizacional, Laboratorio, UsuarioInterno } from '../src/organizacion/dominio/entidades.ts'

const id = '10000000-0000-4000-8000-00000000000a'
const otroId = '10000000-0000-4000-8000-00000000000b'

function repoTemporal<T extends EntidadOrganizacional>(): RepositorioEntidad<T> & { filas: Map<string, T> } {
  const filas = new Map<string, T>()
  const fecha = new Date(0)
  return {
    filas,
    async crear(datos: DatosCreacion<T>) {
      const entidad = { ...datos, estado: 'activo', creadoEn: fecha, actualizadoEn: fecha } as T
      filas.set(entidad.id, entidad)
      return entidad
    },
    async buscarPorId(id) {
      return filas.get(id) ?? null
    },
    async cambiarEstado(id, estado) {
      const anterior = filas.get(id)
      if (!anterior) return null
      const entidad = { ...anterior, estado }
      filas.set(id, entidad)
      return entidad
    },
  }
}

function preparar(generarId = () => id) {
  const laboratorio = repoTemporal<Laboratorio>()
  const usuario = repoTemporal<UsuarioInterno>()
  const area = repoTemporal<Area>()
  const asignacion = repoTemporal<Asignacion>()
  const casos = crearCasosOrganizacion({
    laboratorios: laboratorio,
    usuarios: usuario,
    areas: {
      ...area,
      async listarPorLaboratorio(id) {
        return [...area.filas.values()].filter((fila) => fila.laboratorioId === id)
      },
    },
    asignaciones: {
      ...asignacion,
      async listarPorLaboratorio(id) {
        return [...asignacion.filas.values()].filter((fila) => fila.laboratorioId === id)
      },
      async listarPorUsuario(id) {
        return [...asignacion.filas.values()].filter((fila) => fila.usuarioId === id)
      },
    },
  }, generarId)
  return { casos, laboratorio }
}

test('los casos de uso validan y normalizan entradas sin depender de PostgreSQL', async () => {
  const { casos } = preparar(() => id.toUpperCase())
  const laboratorio = await casos.laboratorios.crear('  Laboratorio ficticio A  ')
  assert.equal(laboratorio.id, id)
  assert.equal(laboratorio.nombre, 'Laboratorio ficticio A')
  assert.deepEqual(await casos.laboratorios.consultar(id.toUpperCase()), laboratorio)
  assert.equal(await casos.laboratorios.consultar(otroId), null)
  await assert.rejects(casos.laboratorios.crear(' \t '), { codigo: 'nombre_invalido' })
  await assert.rejects(casos.usuarios.crear('x'.repeat(121)), { codigo: 'nombre_invalido' })
  await assert.rejects(casos.areas.crear('ficticio', 'Área ficticia'), { codigo: 'id_invalido' })
  await assert.rejects(casos.asignaciones.listarPorUsuario('ficticio'), { codigo: 'id_invalido' })
  const invalido = preparar(() => 'identidad inválida')
  await assert.rejects(invalido.casos.usuarios.crear('Usuario ficticio'), { codigo: 'id_invalido' })
})

test('un cambio administrativo conserva la entidad y valida el estado', async () => {
  const { casos } = preparar()
  const creada = await casos.laboratorios.crear('Laboratorio ficticio A')
  const inactiva = await casos.laboratorios.cambiarEstado(id, 'inactivo')
  assert.equal(inactiva?.id, creada.id)
  assert.equal(inactiva?.estado, 'inactivo')
  assert.equal(await casos.laboratorios.cambiarEstado(otroId, 'inactivo'), null)
  const estadoNoPermitido = 'suspendido' as 'activo'
  await assert.rejects(casos.laboratorios.cambiarEstado(id, estadoNoPermitido), { codigo: 'estado_invalido' })
  assert.equal((await casos.laboratorios.consultar(id))?.estado, 'inactivo')
})
