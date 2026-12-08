import { crearAplicacion } from './app.ts'
import { ErrorConfiguracion, leerConfiguracion } from './configuracion.ts'
import { leerConfiguracionPostgres } from './postgres/configuracion.ts'
import { crearPoolPostgres, postgresDisponible } from './postgres/pool.ts'
import { registrarTecnico } from './registroTecnico.ts'

function iniciar() {
  const config = leerConfiguracion(process.env)
  const postgres = leerConfiguracionPostgres(process.env, 'app')
  const pool = crearPoolPostgres(postgres, () => registrarTecnico({ evento: 'error_postgres' }))
  const app = crearAplicacion(config, registrarTecnico, () => postgresDisponible(pool))
  const servidor = app.listen(config.puerto, config.host, () => {
    registrarTecnico({ evento: 'api_en_escucha', puerto: config.puerto })
  })
  let cerrando = false
  function apagar() {
    if (cerrando) return
    cerrando = true

    const limite = setTimeout(() => {
      registrarTecnico({ evento: 'cierre_agotado' })
      servidor.closeAllConnections()
      process.exit(1)
    }, config.esperaCierreMs)
    limite.unref()

    servidor.close((error) => {
      void cerrarPool(error).finally(() => clearTimeout(limite))
    })
  }

  async function cerrarPool(error?: Error) {
    try {
      await pool.end()
      if (error) throw error
      registrarTecnico({ evento: 'cierre_completado' })
    } catch {
      registrarTecnico({ evento: 'error_cierre' })
      process.exitCode = 1
    }
  }

  servidor.once('error', () => {
    registrarTecnico({ evento: 'error_servidor' })
    process.exitCode = 1
    apagar()
  })
  process.once('SIGINT', apagar)
  process.once('SIGTERM', apagar)
}

try {
  iniciar()
} catch (error) {
  if (error instanceof ErrorConfiguracion) {
    registrarTecnico({ evento: 'configuracion_invalida', mensaje: error.message })
  } else {
    registrarTecnico({ evento: 'error_servidor' })
  }
  process.exitCode = 1
}
