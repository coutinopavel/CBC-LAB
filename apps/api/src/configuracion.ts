export interface ConfiguracionApi {
  host: '127.0.0.1'
  puerto: number
  limiteJsonBytes: number
  esperaCierreMs: number
}

export class ErrorConfiguracion extends Error {
  constructor(variable: string, requisito: string) {
    super(variable + ' ' + requisito)
    this.name = 'ErrorConfiguracion'
  }
}

export function entero(
  entorno: Readonly<NodeJS.ProcessEnv>,
  variable: string,
  predeterminado: number,
  minimo: number,
  maximo: number,
): number {
  const valor = entorno[variable]
  if (valor === undefined) return predeterminado

  const numero = Number(valor)
  if (!/^[0-9]+$/.test(valor) || !Number.isSafeInteger(numero) || numero < minimo || numero > maximo) {
    throw new ErrorConfiguracion(variable, 'debe ser un entero entre ' + minimo + ' y ' + maximo + '.')
  }
  return numero
}

export function leerConfiguracion(entorno: Readonly<NodeJS.ProcessEnv>): ConfiguracionApi {
  const host = entorno.CBC_API_HOST ?? '127.0.0.1'
  if (host !== '127.0.0.1') {
    throw new ErrorConfiguracion('CBC_API_HOST', 'debe ser 127.0.0.1 para la escucha local.')
  }

  return {
    host,
    puerto: entero(entorno, 'CBC_API_PORT', 3001, 1, 65535),
    limiteJsonBytes: entero(entorno, 'CBC_API_JSON_LIMIT_BYTES', 16384, 1, 1048576),
    esperaCierreMs: entero(entorno, 'CBC_API_SHUTDOWN_TIMEOUT_MS', 5000, 100, 30000),
  }
}

export function habilitarDemoAutorizacion(entorno: Readonly<NodeJS.ProcessEnv>, identidadSegura: boolean): boolean {
  const valor = entorno.CBC_DEMO_AUTORIZACION
  if (valor === undefined || valor === 'false') return false
  if (valor !== 'true' || (entorno.NODE_ENV !== 'development' && entorno.NODE_ENV !== 'test') || !identidadSegura) {
    throw new ErrorConfiguracion('CBC_DEMO_AUTORIZACION', 'requiere development o test e identidad con HTTPS.')
  }
  return true
}
