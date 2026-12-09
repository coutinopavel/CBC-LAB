export interface IdentidadExterna {
  emisor: string
  sujeto: string
  autenticarHasta: Date
  oidc?: { cliente: string; sid?: string; emitidoEn: Date }
}

export interface ActorAutenticado {
  usuarioId: string
  nombre: string
}

export interface Prelogin {
  navegadorHash: string
  estadoHash: string
  nonce: string
  verificador: string
  creadoEn?: Date
}

export interface SesionAutenticada extends ActorAutenticado {
  csrf: string
}

type CodigoIdentidad = 'solicitud_identidad_invalida' | 'autenticacion_requerida' |
  'solicitud_no_permitida' | 'identidad_no_disponible'

export class ErrorIdentidad extends Error {
  readonly codigo: CodigoIdentidad

  constructor(codigo: CodigoIdentidad) {
    super(codigo)
    this.codigo = codigo
  }
}

export interface CierreFederado {
  emisor: string
  cliente: string
  jti: string
  emitidoEn: Date
  sid?: string
  sujeto?: string
}

export function identificadorOidc(valor: unknown): valor is string {
  return typeof valor === 'string' && /^[!-~]{1,255}$/.test(valor)
}

export type MotivoCierreFederado = 'solicitud_invalida' | 'token_invalido' | 'jwks' | 'conectividad' |
  'postgres_indisponible' | 'transaccion' | 'persistencia' | 'inesperado'

export class ErrorCierreFederado extends Error {
  readonly motivo: MotivoCierreFederado

  constructor(motivo: MotivoCierreFederado) {
    super(motivo)
    this.motivo = motivo
  }
}
