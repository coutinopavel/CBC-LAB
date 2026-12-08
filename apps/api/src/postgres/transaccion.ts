import type { Pool, PoolClient } from 'pg'

export async function enTransaccion<T>(
  pool: Pool,
  operar: (cliente: Pick<PoolClient, 'query'>) => Promise<T>,
): Promise<T> {
  const cliente = await pool.connect()
  let descartar = true
  let operando = false
  let conexionPerdida = false
  const marcarDesconexion = () => { conexionPerdida = true }
  cliente.on('error', marcarDesconexion)
  try {
    await cliente.query('BEGIN')
    operando = true
    const resultado = await operar(cliente)
    operando = false
    const confirmacion = await cliente.query('COMMIT')
    if (confirmacion.command !== 'COMMIT') {
      throw new Error('PostgreSQL no confirmó la transacción.')
    }
    descartar = false
    return resultado
  } catch (error) {
    try {
      await cliente.query('ROLLBACK')
      descartar = !operando
    } catch {
      descartar = true
    }
    throw error
  } finally {
    cliente.release(descartar || conexionPerdida)
    cliente.off('error', marcarDesconexion)
  }
}
