import { validarEstado, validarId, validarNombre } from '../dominio/entidades.ts'
import type { EntidadOrganizacional, EstadoAdministrativo } from '../dominio/entidades.ts'
import type { RepositorioEntidad, RepositoriosOrganizacion } from './repositorios.ts'

function operacionesPorId<T extends EntidadOrganizacional>(repositorio: RepositorioEntidad<T>) {
  return {
    consultar: async (id: string) => repositorio.buscarPorId(validarId(id)),
    cambiarEstado: async (id: string, estado: EstadoAdministrativo) =>
      repositorio.cambiarEstado(validarId(id), validarEstado(estado)),
  }
}

export function crearCasosOrganizacion(repositorios: RepositoriosOrganizacion, generarId: () => string) {
  const { laboratorios, areas, usuarios, asignaciones } = repositorios
  const nuevoId = () => validarId(generarId())
  return {
    laboratorios: {
      ...operacionesPorId(laboratorios),
      crear: async (nombre: string) => laboratorios.crear({ id: nuevoId(), nombre: validarNombre(nombre) }),
    },
    areas: {
      ...operacionesPorId(areas),
      crear: async (laboratorioId: string, nombre: string) =>
        areas.crear({ id: nuevoId(), laboratorioId: validarId(laboratorioId), nombre: validarNombre(nombre) }),
      listarPorLaboratorio: async (laboratorioId: string) => areas.listarPorLaboratorio(validarId(laboratorioId)),
    },
    usuarios: {
      ...operacionesPorId(usuarios),
      crear: async (nombre: string) => usuarios.crear({ id: nuevoId(), nombre: validarNombre(nombre) }),
    },
    asignaciones: {
      ...operacionesPorId(asignaciones),
      crear: async (usuarioId: string, laboratorioId: string) => asignaciones.crear({
        id: nuevoId(),
        usuarioId: validarId(usuarioId),
        laboratorioId: validarId(laboratorioId),
      }),
      listarPorUsuario: async (usuarioId: string) => asignaciones.listarPorUsuario(validarId(usuarioId)),
      listarPorLaboratorio: async (laboratorioId: string) => asignaciones.listarPorLaboratorio(validarId(laboratorioId)),
    },
  }
}

export type CasosOrganizacion = ReturnType<typeof crearCasosOrganizacion>
