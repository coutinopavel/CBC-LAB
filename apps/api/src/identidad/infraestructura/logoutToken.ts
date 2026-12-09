import { createRemoteJWKSet, customFetch, errors, jwtVerify } from 'jose'
import type { ConfiguracionIdentidad } from '../configuracion.ts'
import { ErrorCierreFederado, identificadorOidc } from '../dominio/modelo.ts'
import type { CierreFederado } from '../dominio/modelo.ts'

export const eventoLogoutOidc = 'http://schemas.openid.net/event/backchannel-logout'

function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

export function crearValidadorLogout(config: ConfiguracionIdentidad, obtenerJwks: () => Promise<URL>) {
  let origenClaves: Promise<ReturnType<typeof createRemoteJWKSet>> | undefined

  function claves() {
    origenClaves ??= obtenerJwks().then((url) => {
      if (url.origin !== config.emisor.origin || url.username || url.password || url.search || url.hash) {
        throw new ErrorCierreFederado('jwks')
      }
      return createRemoteJWKSet(url, {
        timeoutDuration: config.timeoutSegundos * 1000,
        cooldownDuration: 1000,
        cacheMaxAge: 300000,
        [customFetch]: async (recurso, opciones) => {
          if (recurso !== url.href) throw new ErrorCierreFederado('jwks')
          const respuesta = await fetch(recurso, { ...opciones, redirect: 'manual' }).catch(() => {
            throw new ErrorCierreFederado('conectividad')
          })
          if (!respuesta.ok) throw new ErrorCierreFederado('jwks')
          await respuesta.clone().json().catch(() => { throw new ErrorCierreFederado('jwks') })
          return respuesta
        },
      })
    }).catch(() => {
      origenClaves = undefined
      throw new ErrorCierreFederado('jwks')
    })
    return origenClaves
  }

  return async (token: string): Promise<CierreFederado> => {
    try {
      const { payload, protectedHeader } = await jwtVerify(token, await claves(), {
        issuer: config.emisor.href,
        audience: config.cliente,
        algorithms: ['RS256'],
        requiredClaims: ['exp', 'iat', 'jti', 'events'],
        maxTokenAge: '120s',
        clockTolerance: 5,
      })
      const { events, sid, sub, jti, iat, exp, aud } = payload
      if ((protectedHeader.typ !== undefined && protectedHeader.typ !== 'logout+jwt' && protectedHeader.typ !== 'JWT') ||
        (aud !== config.cliente && !(Array.isArray(aud) && aud.length === 1 && aud[0] === config.cliente)) ||
        'nonce' in payload || !objeto(events) || !objeto(events[eventoLogoutOidc]) ||
        !identificadorOidc(jti) || (sid !== undefined && !identificadorOidc(sid)) ||
        (sub !== undefined && !identificadorOidc(sub)) || (!sid && (!sub || config.cierreFederado !== 'sid_o_sujeto')) ||
        !Number.isSafeInteger(iat) || !Number.isSafeInteger(exp) || exp! <= iat!) {
        throw new ErrorCierreFederado('token_invalido')
      }
      return { emisor: config.emisor.href, cliente: config.cliente, jti, emitidoEn: new Date(iat! * 1000), sid, sujeto: sub }
    } catch (error) {
      if (error instanceof ErrorCierreFederado) throw error
      if (error instanceof errors.JWKSTimeout || error instanceof errors.JWKSInvalid ||
        error instanceof errors.JWKInvalid || error instanceof errors.JWKSMultipleMatchingKeys) {
        throw new ErrorCierreFederado('jwks')
      }
      throw new ErrorCierreFederado(error instanceof errors.JOSEError ? 'token_invalido' : 'inesperado')
    }
  }
}
