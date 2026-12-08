import type { Especificacion, Valores } from '../dominio/modelo.ts'

export type EstadoRegistro = 'borrador' | 'pendiente_revision' | 'aprobado' | 'rechazado' | 'archivado'

export interface Borrador {
  idLaboratorio: string
  plantilla: Pick<Especificacion['plantilla'], 'idInterno' | 'versionEspecificacion'>
  valores: Valores
}

export interface Registro extends Borrador {
  idRegistro: string
  revision: number
  estado: EstadoRegistro
  creadoEn: string
  modificadoEn: string
  creadoPor?: string
  modificadoPor?: string
}

export interface RepositorioRegistros {
  crear(borrador: Borrador): Promise<Registro>
  consultar(idRegistro: string): Promise<Registro | undefined>
  listar(idLaboratorio: string): Promise<readonly Registro[]>
  actualizar(idRegistro: string, revision: number, valores: Valores): Promise<Registro>
}
