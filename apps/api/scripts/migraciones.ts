import { fileURLToPath } from 'node:url'
import { runner } from 'node-pg-migrate'
import type { Pool } from 'pg'

const directorio = fileURLToPath(new URL('../migraciones/', import.meta.url))

export async function aplicarMigraciones(pool: Pool): Promise<number> {
  const cliente = await pool.connect()
  const manejarDesconexion = () => {}
  cliente.on('error', manejarDesconexion)
  try {
    const aplicadas = await runner({
      dbClient: cliente,
      dir: directorio,
      direction: 'up',
      schema: 'cbc_infra',
      migrationsSchema: 'cbc_infra',
      migrationsTable: 'migraciones',
      singleTransaction: true,
      checkOrder: true,
      log: () => {},
    })
    return aplicadas.length
  } finally {
    // Las migraciones pueden cambiar el search_path de esta sesión.
    cliente.release(true)
    cliente.off('error', manejarDesconexion)
  }
}
