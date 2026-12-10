export type Ambito = 'laboratorio' | 'area'
export type Estado = 'activo' | 'inactivo'
export type EstadoConcesion = 'activa' | 'suspendida' | 'revocada'

export interface Intervalo {
  inicio: Date
  fin: Date | null
}

export interface Asignacion {
  asignacionId: string
  usuarioId: string
  laboratorioId: string
}

export type Alcance = { tipo: 'laboratorio' } | { tipo: 'area'; areaId: string; adscripcionId: string }

export interface NuevaConcesion extends Asignacion, Intervalo {
  id: string
  rolId: string
  alcance: Alcance
  ocupacionId?: string
  referencia: string
}

export type CambioConcesion = {
  id: string
  revisionEsperada: number
  referencia: string
} & ({ accion: 'revocar' | 'suspender' | 'ratificar' } | ({ accion: 'reprogramar' } & Intervalo))

export type CodigoPersistencia = 'entrada_invalida' | 'referencia_invalida' | 'duplicado' |
  'solapamiento' | 'revision_obsoleta' | 'transicion_invalida' | 'dependencias_inactivas' |
  'politica_incompatible' | 'ausente' | 'conflicto_transaccional' | 'persistencia_no_disponible'

export class ErrorPersistenciaAutorizacion extends Error {
  readonly codigo: CodigoPersistencia

  constructor(codigo: CodigoPersistencia) {
    super(codigo)
    this.codigo = codigo
  }
}

export function comprobarId(id: string): void {
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) {
    throw new ErrorPersistenciaAutorizacion('entrada_invalida')
  }
}

export function comprobarClave(clave: string): void {
  if (!/^[a-z][a-z0-9_-]{0,79}$/.test(clave)) throw new ErrorPersistenciaAutorizacion('entrada_invalida')
}

export function comprobarReferencia(referencia: string): void {
  if (!referencia.trim() || [...referencia].length > 160) throw new ErrorPersistenciaAutorizacion('entrada_invalida')
}

export function comprobarIntervalo({ inicio, fin }: Intervalo): void {
  if (!Number.isFinite(inicio?.getTime()) || (fin !== null && (!Number.isFinite(fin.getTime()) || fin <= inicio))) {
    throw new ErrorPersistenciaAutorizacion('entrada_invalida')
  }
}

export function comprobarAlcance(alcance: Alcance): void {
  if (alcance.tipo === 'area') {
    comprobarId(alcance.areaId)
    comprobarId(alcance.adscripcionId)
  } else if (alcance.tipo !== 'laboratorio' || 'areaId' in alcance || 'adscripcionId' in alcance) {
    throw new ErrorPersistenciaAutorizacion('entrada_invalida')
  }
}
