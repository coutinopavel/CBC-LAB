import type {
  Alcance, Ambito, Asignacion, CambioConcesion, Estado, EstadoConcesion, Intervalo, NuevaConcesion,
} from '../dominio/persistencia.ts'

export interface Rol {
  id: string
  clave: string
  nombre: string
  estado: Estado
}

export interface Permiso {
  id: string
  tipoRecurso: string
  accion: string
  modulo: string
  ambito: Ambito | 'ambos'
  estado: Estado
}

export interface Puesto extends Rol {
  descripcion: string
  distribucion: 'pendiente' | 'confirmada'
}

export interface Adscripcion extends Asignacion, Intervalo {
  id: string
  areaId: string
}

export interface Ocupacion extends Asignacion, Intervalo {
  id: string
  puestoId: string
  alcance: Alcance
}

export interface Catalogo {
  id: string
  numero: string
  huella: string
  roles: Rol[]
  permisos: Permiso[]
  sugerencias: { puestoId: string; rolId: string }[]
}

export interface PoliticaNueva {
  id: string
  catalogoId: string
  guardas: string
  implementacion: string
  relaciones: { rolId: string; permisoId: string }[]
}

export interface ConcesionVigente extends Intervalo {
  id: string
  rolId: string
  revision: number
  laboratorioId: string
  areaId: string | null
}

export interface RevisionConcesion extends Intervalo {
  numero: number
  estado: EstadoConcesion
  revocadaEn: Date | null
  referencia: string
  generaciones: Record<string, number | null>
}

export interface RepositorioAutorizacion {
  crearRol(datos: Omit<Rol, 'estado'>): Promise<Rol>
  consultarRol(id: string): Promise<Rol | undefined>
  cambiarEstadoRol(id: string, estado: Estado): Promise<void>
  crearPermiso(datos: Omit<Permiso, 'estado'>): Promise<Permiso>
  consultarPermiso(id: string): Promise<Permiso | undefined>
  crearPuesto(datos: Omit<Puesto, 'estado'>): Promise<Puesto>
  consultarPuesto(id: string): Promise<Puesto | undefined>
  editarPuesto(id: string, nombre: string, descripcion: string, estado: Estado): Promise<void>
  crearAdscripcion(datos: Adscripcion): Promise<void>
  crearOcupacion(datos: Ocupacion): Promise<void>
  crearCatalogo(id: string, sugerencias: Catalogo['sugerencias']): Promise<void>
  consultarCatalogo(id: string): Promise<Catalogo | undefined>
  crearPolitica(datos: PoliticaNueva): Promise<void>
  consultarPolitica(id: string): Promise<PoliticaNueva | undefined>
  activarPolitica(id: string | null, activacionEsperada: string | null): Promise<string>
  consultarActivacion(): Promise<{ revision: string; politicaId: string | null } | undefined>
  conceder(datos: NuevaConcesion): Promise<number>
  revisarConcesion(cambio: CambioConcesion): Promise<number>
  listarVigentes(usuarioId: string, laboratorioId: string): Promise<ConcesionVigente[]>
  consultarHistorial(id: string, laboratorioId: string): Promise<RevisionConcesion[]>
}
