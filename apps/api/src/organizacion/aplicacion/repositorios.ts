import type { Area, Asignacion, EntidadOrganizacional, EstadoAdministrativo, Laboratorio, UsuarioInterno } from '../dominio/entidades.ts'

export type DatosCreacion<T extends EntidadOrganizacional> = Omit<T, 'estado' | 'creadoEn' | 'actualizadoEn'>

export interface RepositorioEntidad<T extends EntidadOrganizacional> {
  crear(datos: DatosCreacion<T>): Promise<T>
  buscarPorId(id: string): Promise<T | null>
  cambiarEstado(id: string, estado: EstadoAdministrativo): Promise<T | null>
}

export interface RepositoriosOrganizacion {
  laboratorios: RepositorioEntidad<Laboratorio>
  areas: RepositorioEntidad<Area> & {
    listarPorLaboratorio(laboratorioId: string): Promise<Area[]>
  }
  usuarios: RepositorioEntidad<UsuarioInterno>
  asignaciones: RepositorioEntidad<Asignacion> & {
    listarPorLaboratorio(laboratorioId: string): Promise<Asignacion[]>
    listarPorUsuario(usuarioId: string): Promise<Asignacion[]>
  }
}
