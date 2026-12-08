import { ErrorConfiguracion } from '../src/configuracion.ts'
import { leerConfiguracionPostgres } from '../src/postgres/configuracion.ts'
import { crearPoolPostgres } from '../src/postgres/pool.ts'
import { aplicarMigraciones } from './migraciones.ts'

try {
  const config = leerConfiguracionPostgres(process.env, 'migraciones')
  const pool = crearPoolPostgres(config, () => console.error('Error técnico en PostgreSQL.'))
  try {
    const cantidad = await aplicarMigraciones(pool)
    console.log('Migraciones aplicadas: ' + cantidad)
  } finally {
    await pool.end()
  }
} catch (error) {
  console.error(error instanceof ErrorConfiguracion ? error.message : 'No se pudieron aplicar las migraciones.')
  process.exitCode = 1
}
