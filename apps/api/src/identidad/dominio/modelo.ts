export interface IdentidadExterna {
  emisor: string
  sujeto: string
  autenticarHasta: Date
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
