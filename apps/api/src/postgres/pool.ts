import pg from 'pg'
import type { ConfiguracionPostgres } from './configuracion.ts'

export function crearPoolPostgres(
  { entorno: _entorno, ...config }: ConfiguracionPostgres,
  reportarError: () => void,
): pg.Pool {
  const pool = new pg.Pool({
    ...config,
    ssl: false,
    idleTimeoutMillis: 10000,
    idle_in_transaction_session_timeout: 10000,
    application_name: 'cbc-lab',
  })
  pool.on('error', reportarError)
  return pool
}

export async function postgresDisponible(pool: pg.Pool): Promise<boolean> {
  try {
    await pool.query('SELECT 1')
    return true
  } catch {
    return false
  }
}
