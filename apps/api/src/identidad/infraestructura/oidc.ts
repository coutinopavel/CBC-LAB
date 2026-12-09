import * as oidc from 'openid-client'
import type { ProveedorOidc } from '../aplicacion/puertos.ts'
import type { ConfiguracionIdentidad } from '../configuracion.ts'
import { ErrorIdentidad, identificadorOidc } from '../dominio/modelo.ts'

class ProveedorNoDisponible extends Error {}

function indisponible(error: unknown): boolean {
  if (error instanceof ProveedorNoDisponible) return true
  if (error instanceof oidc.ClientError && error.code === 'OAUTH_TIMEOUT') return true
  return error instanceof Error && error.cause !== undefined && indisponible(error.cause)
}

export function crearProveedorOidc(config: ConfiguracionIdentidad): ProveedorOidc & { obtenerJwks: () => Promise<URL> } {
  const descubrimiento = config.emisor.href + '/.well-known/openid-configuration'
  let configurado: Promise<oidc.Configuration> | undefined

  async function descubrir(): Promise<oidc.Configuration> {
    const destinos = new Set([descubrimiento])
    const transporte: oidc.CustomFetch = async (ruta, opciones) => {
      if (!destinos.has(ruta)) throw new ProveedorNoDisponible()
      try {
        const respuesta = await fetch(ruta, {
          ...opciones,
          redirect: 'error',
          signal: AbortSignal.any([AbortSignal.timeout(config.timeoutSegundos * 1000), ...(opciones.signal ? [opciones.signal] : [])]),
        })
        if (respuesta.status >= 500 || respuesta.status === 429 || (ruta !== token && !respuesta.ok)) {
          throw new ProveedorNoDisponible()
        }
        return respuesta
      } catch {
        throw new ProveedorNoDisponible()
      }
    }
    let token: string | undefined

    const conexion = await oidc.discovery(config.emisor, config.cliente, {
      id_token_signed_response_alg: 'RS256',
    }, oidc.ClientSecretBasic(config.secreto), {
      [oidc.customFetch]: transporte,
      timeout: config.timeoutSegundos,
      execute: [
        ...(config.emisor.protocol === 'http:' ? [oidc.allowInsecureRequests] : []),
        oidc.enableNonRepudiationChecks,
      ],
    })
    const metadatos = conexion.serverMetadata()
    if (metadatos.issuer !== config.emisor.href ||
      !metadatos.code_challenge_methods_supported?.includes('S256') ||
      !metadatos.id_token_signing_alg_values_supported?.includes('RS256')) {
      throw new ProveedorNoDisponible()
    }
    for (const ruta of [metadatos.authorization_endpoint, metadatos.token_endpoint, metadatos.jwks_uri]) {
      const url = ruta && URL.parse(ruta)
      if (!url || url.origin !== config.emisor.origin || url.username || url.password || url.hash || url.search) {
        throw new ProveedorNoDisponible()
      }
    }
    token = metadatos.token_endpoint!
    destinos.add(token)
    destinos.add(metadatos.jwks_uri!)
    conexion.timeout = config.timeoutSegundos
    return conexion
  }

  function conexion() {
    configurado ??= descubrir().catch(() => {
      configurado = undefined
      throw new ErrorIdentidad('identidad_no_disponible')
    })
    return configurado
  }

  return {
    async obtenerJwks() { return new URL((await conexion()).serverMetadata().jwks_uri!) },
    async preparar(estado, nonce, verificador) {
      return oidc.buildAuthorizationUrl(await conexion(), {
        redirect_uri: config.retorno.href,
        response_type: 'code',
        scope: 'openid',
        state: estado,
        nonce,
        code_challenge: await oidc.calculatePKCECodeChallenge(verificador),
        code_challenge_method: 'S256',
      })
    },

    async verificar(callback, estado, transaccion) {
      if (callback.origin !== config.retorno.origin || callback.pathname !== config.retorno.pathname ||
        callback.searchParams.getAll('code').length !== 1 || callback.searchParams.getAll('iss').length > 1) {
        throw new ErrorIdentidad('solicitud_identidad_invalida')
      }
      const proveedor = await conexion()
      try {
        const respuesta = await oidc.authorizationCodeGrant(proveedor, callback, {
          expectedState: estado,
          expectedNonce: transaccion.nonce,
          pkceCodeVerifier: transaccion.verificador,
          idTokenExpected: true,
        })
        const identidad = respuesta.claims()
        const ahora = Date.now() / 1000
        if (!identidad || identidad.iss !== config.emisor.href || !identidad.sub || identidad.sub.length > 255 ||
          !Number.isFinite(identidad.iat) || identidad.iat > ahora + 30 || identidad.iat < ahora - config.preloginSegundos - 30 ||
          !Number.isFinite(identidad.exp) || identidad.exp <= ahora || identidad.exp <= identidad.iat ||
          (identidad.azp !== undefined && identidad.azp !== config.cliente) ||
          (Array.isArray(identidad.aud) && identidad.aud.length > 1 && identidad.azp !== config.cliente)) {
          throw new ErrorIdentidad('solicitud_identidad_invalida')
        }
        const sid = identidad.sid
        if (sid !== undefined && !identificadorOidc(sid)) throw new ErrorIdentidad('solicitud_identidad_invalida')
        return {
          emisor: identidad.iss, sujeto: identidad.sub, autenticarHasta: new Date(identidad.exp * 1000),
          oidc: { cliente: config.cliente, sid, emitidoEn: new Date(identidad.iat * 1000) },
        }
      } catch (error) {
        if (indisponible(error) || (error instanceof oidc.ResponseBodyError && error.error === 'invalid_client')) {
          throw new ErrorIdentidad('identidad_no_disponible')
        }
        throw new ErrorIdentidad('solicitud_identidad_invalida')
      }
    },
  }
}
