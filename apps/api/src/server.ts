import { crearPilotoAutorizacion } from './autorizacion/demo/aplicacion.ts'
import { rutasDemoAutorizacion } from './autorizacion/demo/http.ts'
import { crearAlmacenDemoPostgres } from './autorizacion/demo/postgres.ts'
import { crearCierreFederado } from './identidad/aplicacion/cierreFederado.ts'
import { rutaCierreFederado } from './identidad/http/cierreFederado.ts'
import { crearValidadorLogout } from './identidad/infraestructura/logoutToken.ts'
import { crearAplicacion } from './app.ts'
import { ErrorConfiguracion, habilitarDemoAutorizacion, leerConfiguracion } from './configuracion.ts'
import { leerConfiguracionPostgres } from './postgres/configuracion.ts'
import { crearPoolPostgres, postgresDisponible } from './postgres/pool.ts'
import { registrarTecnico } from './registroTecnico.ts'
import { crearIdentidad } from './identidad/aplicacion/identidad.ts'
import { leerConfiguracionIdentidad } from './identidad/configuracion.ts'
import { rutasDeIdentidad } from './identidad/http/rutas.ts'
import { crearProveedorOidc } from './identidad/infraestructura/oidc.ts'
import { repositoriosIdentidadPostgres } from './identidad/infraestructura/postgres.ts'

function iniciar() {
  const config = leerConfiguracion(process.env)
  const configuracionIdentidad = leerConfiguracionIdentidad(process.env)
  const demo = habilitarDemoAutorizacion(process.env, configuracionIdentidad?.seguro === true)
  const postgres = leerConfiguracionPostgres(process.env, 'app')
  const pool = crearPoolPostgres(postgres, () => registrarTecnico({ evento: 'error_postgres' }))
  const repositorios = repositoriosIdentidadPostgres(pool)
  const proveedor = configuracionIdentidad && crearProveedorOidc(configuracionIdentidad)
  const identidad = configuracionIdentidad && proveedor && crearIdentidad(
    proveedor, repositorios, repositorios, repositorios, configuracionIdentidad,
  )
  const rutasIdentidad = configuracionIdentidad && identidad && rutasDeIdentidad(configuracionIdentidad, identidad)
  const rutasDemo = demo && identidad && configuracionIdentidad
    ? rutasDemoAutorizacion(identidad, configuracionIdentidad.origen, crearPilotoAutorizacion(crearAlmacenDemoPostgres(pool)))
    : undefined
  const cierreFederado = configuracionIdentidad?.cierreFederado && proveedor
    ? rutaCierreFederado(crearCierreFederado(crearValidadorLogout(configuracionIdentidad, proveedor.obtenerJwks), repositorios), registrarTecnico)
    : undefined
  const app = crearAplicacion(config, registrarTecnico, () => postgresDisponible(pool), rutasIdentidad, cierreFederado, rutasDemo)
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
