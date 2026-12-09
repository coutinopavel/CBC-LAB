import type { CierreFederado, IdentidadExterna, Prelogin, SesionAutenticada } from '../dominio/modelo.ts'

export interface VinculoActivo {
  id: string
  generacionUsuario: string
  generacionVinculo: string
}

export interface ProveedorOidc {
  preparar(estado: string, nonce: string, verificador: string): Promise<URL>
  verificar(callback: URL, estado: string, transaccion: Prelogin): Promise<IdentidadExterna>
}

export interface RepositorioPrelogin {
  guardarPrelogin(prelogin: Prelogin, vidaSegundos: number): Promise<void>
  consumirPrelogin(navegadorHash: string, estadoHash: string): Promise<Prelogin | undefined>
}

export interface RepositorioIdentidades {
  vinculoActivo(identidad: IdentidadExterna): Promise<VinculoActivo | undefined>
}

export interface RepositorioSesiones {
  crearSesion(datos: {
    sesionHash: string
    sesionAnteriorHash?: string
    vinculo: VinculoActivo
    csrf: string
    autenticarHasta: Date
    inactividadSegundos: number
    absolutoSegundos: number
    federada?: { emisor: string; cliente: string; sujeto: string; sid?: string; origenEn: Date }
  }): Promise<boolean>
  usarSesion(sesionHash: string, inactividadSegundos: number): Promise<SesionAutenticada | undefined>
  revocarSesion(sesionHash: string, csrf: string | undefined): Promise<'revocada' | 'ausente' | 'csrf_invalido'>
  limpiarSesiones(): Promise<number>
}

export interface RepositorioCierresFederados {
  revocarFederada(evento: Omit<CierreFederado, 'jti'> & { jtiHash: string }): Promise<'aplicado' | 'duplicado' | 'inconsistente'>
}
