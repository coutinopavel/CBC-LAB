import { entero, ErrorConfiguracion } from '../configuracion.ts'

type Rol = 'app' | 'migraciones'

export interface ConfiguracionPostgres {
  entorno: 'desarrollo' | 'pruebas'
  host: '127.0.0.1'
  database: 'cbc_lab_dev' | 'cbc_lab_pruebas'
  user: 'cbc_app' | 'cbc_migraciones'
  password: string
  port: number
  max: number
  connectionTimeoutMillis: number
  statement_timeout: number
  query_timeout: number
}

export function leerConfiguracionPostgres(
  variables: Readonly<NodeJS.ProcessEnv>,
  rol: Rol,
): ConfiguracionPostgres {
  const entorno = variables.CBC_PG_ENTORNO ?? 'desarrollo'
  if (entorno !== 'desarrollo' && entorno !== 'pruebas') {
    throw new ErrorConfiguracion('CBC_PG_ENTORNO', 'debe ser desarrollo o pruebas.')
  }

  const variable = rol === 'app' ? 'CBC_PG_APP_PASSWORD' : 'CBC_PG_MIGRACIONES_PASSWORD'
  const password = variables[variable]
  if (!password || password.includes('\0') || !password.trim()) {
    throw new ErrorConfiguracion(variable, 'debe contener una contraseña local válida.')
  }

  const pruebas = entorno === 'pruebas'
  const port = entero(variables, 'CBC_PG_PORT', pruebas ? 55433 : 55432, 1024, 65535)
  if (pruebas && port === 55432) {
    throw new ErrorConfiguracion('CBC_PG_PORT', 'en pruebas debe ser distinto del puerto de desarrollo predeterminado.')
  }

  const esperaMs = entero(variables, 'CBC_PG_TIMEOUT_MS', 1000, 100, 3000)
  return {
    entorno,
    host: '127.0.0.1',
    database: pruebas ? 'cbc_lab_pruebas' : 'cbc_lab_dev',
    user: rol === 'app' ? 'cbc_app' : 'cbc_migraciones',
    password,
    port,
    max: entero(variables, 'CBC_PG_POOL_MAX', 4, 1, 16),
    connectionTimeoutMillis: esperaMs,
    statement_timeout: esperaMs,
    query_timeout: esperaMs + 250,
  }
}
