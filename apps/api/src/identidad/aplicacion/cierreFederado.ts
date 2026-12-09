import { createHash } from 'node:crypto'
import { ErrorCierreFederado } from '../dominio/modelo.ts'
import type { CierreFederado, MotivoCierreFederado } from '../dominio/modelo.ts'
import type { RepositorioCierresFederados } from './puertos.ts'

const erroresRed = new Set(['ECONNREFUSED', 'ECONNRESET', 'EHOSTUNREACH', 'ENETUNREACH', 'ETIMEDOUT', 'EPIPE'])
const erroresDisponibilidad = new Set(['timeout exceeded when trying to connect', 'Query read timeout'])

function motivoPersistencia(error: unknown): MotivoCierreFederado {
  if (error instanceof Error && erroresDisponibilidad.has(error.message)) return 'postgres_indisponible'
  const codigo = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined
  if (typeof codigo !== 'string') return 'persistencia'
  if (erroresRed.has(codigo) || codigo.startsWith('08')) return 'conectividad'
  if (['57P01', '57P02', '57P03', '53300'].includes(codigo)) return 'postgres_indisponible'
  if (/^(?:25|40)/.test(codigo) || codigo === '57014') return 'transaccion'
  return 'persistencia'
}

export function crearCierreFederado(
  validar: (token: string) => Promise<CierreFederado>,
  repositorio: RepositorioCierresFederados,
) {
  return async (token: string) => {
    const { jti, ...cierre } = await validar(token)
    const jtiHash = createHash('sha256').update(jti).digest('hex')
    const resultado = await repositorio.revocarFederada({ ...cierre, jtiHash }).catch((error: unknown) => {
      throw new ErrorCierreFederado(motivoPersistencia(error))
    })
    if (resultado === 'inconsistente') throw new ErrorCierreFederado('token_invalido')
  }
}
