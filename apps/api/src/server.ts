import { crearAplicacion } from './app.ts'
import { ErrorConfiguracion, leerConfiguracion } from './configuracion.ts'
import { registrarTecnico } from './registroTecnico.ts'

function iniciar() {
  const config = leerConfiguracion(process.env)
  const servidor = crearAplicacion(config).listen(config.puerto, config.host, () => {
    registrarTecnico({ evento: 'api_en_escucha', puerto: config.puerto })
  })
  servidor.on('error', () => {
    registrarTecnico({ evento: 'error_servidor' })
    process.exitCode = 1
  })

  let cerrando = false
  function apagar() {
    if (cerrando) return
    cerrando = true

    const limite = setTimeout(() => {
      registrarTecnico({ evento: 'cierre_agotado' })
      process.exitCode = 1
      servidor.closeAllConnections()
    }, config.esperaCierreMs)
    limite.unref()

    servidor.close((error) => {
      clearTimeout(limite)
      if (error) {
        registrarTecnico({ evento: 'error_cierre' })
        process.exitCode = 1
      } else if (process.exitCode !== 1) {
        registrarTecnico({ evento: 'cierre_completado' })
      }
    })
  }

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
