import type { MotivoCierreFederado } from './identidad/dominio/modelo.ts'

type EventoTecnico =
  | { evento: 'cierre_federado_fallido'; motivo: MotivoCierreFederado; idCorrelacion?: string }
  | { evento: 'solicitud'; idCorrelacion: string; metodo: string; estado: number | null; duracionMs: number }
  | { evento: 'error_http'; idCorrelacion: string; estado: number; codigo: string }
  | { evento: 'api_en_escucha'; puerto: number }
  | { evento: 'configuracion_invalida'; mensaje: string }
  | { evento: 'cierre_completado' | 'cierre_agotado' | 'error_cierre' | 'error_servidor' | 'error_postgres' }

export type Registrar = (evento: EventoTecnico) => void

export const registrarTecnico: Registrar = (evento) => {
  process.stdout.write(JSON.stringify(evento) + '\n')
}
