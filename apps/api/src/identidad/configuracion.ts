import { entero, ErrorConfiguracion } from '../configuracion.ts'
import { identificadorOidc } from './dominio/modelo.ts'

export const rutasIdentidad = {
  inicio: '/api/v1/identidad/inicio',
  retorno: '/api/v1/identidad/retorno',
  actual: '/api/v1/identidad/actual',
  salida: '/api/v1/identidad/salida',
  cierreFederado: '/api/v1/identidad/backchannel-logout',
} as const

export interface ConfiguracionIdentidad {
  emisor: URL
  cliente: string
  secreto: string
  retorno: URL
  origen: string
  seguro: boolean
  preloginSegundos: number
  inactividadSegundos: number
  absolutoSegundos: number
  timeoutSegundos: number
  destinoInicio: string
  destinoSalida: string
  cierreFederado?: 'sid' | 'sid_o_sujeto'
}

function local(url: URL) {
  return url.hostname === '127.0.0.1' || url.hostname === '[::1]'
}

export function leerConfiguracionIdentidad(entorno: NodeJS.ProcessEnv): ConfiguracionIdentidad | undefined {
  const variables = Object.keys(entorno).filter((clave) => clave.startsWith('CBC_OIDC_'))
  if (!variables.length) return undefined

  function requerido(clave: string): string {
    const valor = entorno[clave]
    if (!valor || [...valor].some((caracter) => caracter.charCodeAt(0) <= 32 || caracter.charCodeAt(0) === 127)) {
      throw new ErrorConfiguracion(clave, 'requiere un valor sin espacios.')
    }
    return valor
  }

  const modoLocal = entorno.CBC_OIDC_HTTP_LOCAL === 'true'
  if (![undefined, 'true', 'false'].includes(entorno.CBC_OIDC_HTTP_LOCAL)) {
    throw new ErrorConfiguracion('CBC_OIDC_HTTP_LOCAL', 'debe ser true o false.')
  }

  function url(clave: string): URL {
    const valor = requerido(clave)
    const resultado = URL.parse(valor)
    if (!resultado || resultado.href !== valor || resultado.username || resultado.password ||
      resultado.search || resultado.hash ||
      (resultado.protocol !== 'https:' && !(modoLocal && resultado.protocol === 'http:' && local(resultado)))) {
      throw new ErrorConfiguracion(clave, 'requiere una URL canónica HTTPS o HTTP loopback explícito.')
    }
    return resultado
  }

  function destino(clave: string, predeterminado: string, origen: string): string {
    const valor = entorno[clave] ?? predeterminado
    const resultado = URL.parse(valor, origen)
    if (!resultado || resultado.origin !== origen || !valor.startsWith('/') ||
      valor.startsWith('//') || resultado.pathname !== valor || /[\\%]/.test(valor)) {
      throw new ErrorConfiguracion(clave, 'requiere una ruta local canónica y fija.')
    }
    return valor
  }

  const emisor = url('CBC_OIDC_ISSUER')
  const origenUrl = url('CBC_OIDC_ORIGIN')
  const retorno = url('CBC_OIDC_REDIRECT_URI')
  if (emisor.pathname.endsWith('/') || origenUrl.pathname !== '/' || retorno.origin !== origenUrl.origin ||
    retorno.pathname !== rutasIdentidad.retorno || (modoLocal && ![emisor, origenUrl, retorno].every(local))) {
    throw new ErrorConfiguracion('CBC_OIDC_REDIRECT_URI', 'requiere un origen exacto y la ruta de retorno registrada.')
  }
  if (!modoLocal && emisor.hostname === origenUrl.hostname) {
    throw new ErrorConfiguracion('CBC_OIDC_ISSUER', 'requiere un nombre de host distinto del de la aplicación.')
  }

  const cierreFederado = entorno.CBC_OIDC_BACKCHANNEL
  if (cierreFederado !== undefined && cierreFederado !== 'sid' && cierreFederado !== 'sid_o_sujeto') {
    throw new ErrorConfiguracion('CBC_OIDC_BACKCHANNEL', 'debe ser sid o sid_o_sujeto.')
  }
  const cliente = requerido('CBC_OIDC_CLIENT_ID')
  if (!identificadorOidc(cliente) || emisor.href.length > 512) {
    throw new ErrorConfiguracion('CBC_OIDC_CLIENT_ID', 'el identificador o emisor excede el contrato de identidad.')
  }
  const absolutoSegundos = entero(entorno, 'CBC_OIDC_ABSOLUTE_SECONDS', 28800, 60, 28800)
  return {
    emisor, cierreFederado,
    cliente,
    secreto: requerido('CBC_OIDC_CLIENT_SECRET'),
    retorno,
    origen: origenUrl.origin,
    seguro: origenUrl.protocol === 'https:',
    preloginSegundos: entero(entorno, 'CBC_OIDC_PRELOGIN_SECONDS', 300, 30, 600),
    inactividadSegundos: entero(entorno, 'CBC_OIDC_IDLE_SECONDS', Math.min(1800, absolutoSegundos), 30, absolutoSegundos),
    absolutoSegundos,
    timeoutSegundos: entero(entorno, 'CBC_OIDC_TIMEOUT_SECONDS', 5, 1, 15),
    destinoInicio: destino('CBC_OIDC_LOGIN_DESTINATION', rutasIdentidad.actual, origenUrl.origin),
    destinoSalida: destino('CBC_OIDC_LOGOUT_DESTINATION', '/', origenUrl.origin),
  }
}
