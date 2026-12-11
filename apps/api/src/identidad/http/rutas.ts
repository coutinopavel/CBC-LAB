import { Router } from 'express'
import type { CookieOptions, Request, RequestHandler } from 'express'
import { ProblemaHttp } from '../../problemas.ts'
import type { IdentidadAplicacion } from '../aplicacion/identidad.ts'
import { rutasIdentidad } from '../configuracion.ts'
import type { ConfiguracionIdentidad } from '../configuracion.ts'
import { ErrorIdentidad } from '../dominio/modelo.ts'
import type { SesionAutenticada } from '../dominio/modelo.ts'

function cookie(solicitud: Request, nombre: string) {
  const valores = (solicitud.headers.cookie ?? '').split(';')
    .map((entrada) => entrada.trim())
    .filter((entrada) => entrada.startsWith(nombre + '='))
  const valor = valores.length === 1 ? valores[0]?.slice(nombre.length + 1) : undefined
  return valor && /^[A-Za-z0-9_-]{43}$/.test(valor) ? valor : undefined
}

function fallo(error: unknown) {
  return new ProblemaHttp(error instanceof ErrorIdentidad ? error.codigo : 'identidad_no_disponible')
}

export function exigirAutenticacion(identidad: IdentidadAplicacion, nombreCookie: string): RequestHandler {
  return async (solicitud, respuesta, siguiente) => {
    let autenticada: SesionAutenticada
    try {
      autenticada = await identidad.autenticar(cookie(solicitud, nombreCookie))
    } catch (error) {
      return siguiente(fallo(error))
    }
    respuesta.locals.actor = { usuarioId: autenticada.usuarioId, nombre: autenticada.nombre }
    respuesta.locals.csrf = autenticada.csrf
    siguiente()
  }
}

export function rutasDeIdentidad(config: ConfiguracionIdentidad, identidad: IdentidadAplicacion) {
  const rutas = Router({ caseSensitive: true, strict: true })
  const prefijo = config.seguro ? '__Host-' : ''
  const navegador = prefijo + 'cbc_prelogin'
  const sesion = prefijo + 'cbc_sesion'
  const opciones: CookieOptions = {
    httpOnly: true, secure: config.seguro, sameSite: 'lax',
    path: config.seguro ? '/' : '/api/v1/identidad',
  }
  const soloGet: RequestHandler = (_solicitud, respuesta) => {
    respuesta.set('Allow', 'GET').status(405).end()
  }
  rutas.head([rutasIdentidad.inicio, rutasIdentidad.retorno], soloGet)

  rutas.get(rutasIdentidad.inicio, async (_solicitud, respuesta) => {
    try {
      const iniciada = await identidad.inicio()
      respuesta.cookie(navegador, iniciada.navegador, { ...opciones, maxAge: config.preloginSegundos * 1000 })
      respuesta.redirect(302, iniciada.autorizacion.href)
    } catch (error) {
      throw fallo(error)
    }
  })

  rutas.get(rutasIdentidad.retorno, async (solicitud, respuesta) => {
    try {
      const callback = new URL(config.retorno)
      callback.search = solicitud.originalUrl.slice(rutasIdentidad.retorno.length)
      const iniciada = await identidad.retorno(callback, cookie(solicitud, navegador), cookie(solicitud, sesion))
      respuesta.clearCookie(navegador, opciones)
      respuesta.cookie(sesion, iniciada, { ...opciones, maxAge: config.absolutoSegundos * 1000 })
      respuesta.redirect(303, config.destinoInicio)
    } catch (error) {
      throw fallo(error)
    }
  })

  rutas.get(rutasIdentidad.actual, exigirAutenticacion(identidad, sesion), (_solicitud, respuesta) => {
    respuesta.json({ ...respuesta.locals.actor, csrf: respuesta.locals.csrf })
  })

  rutas.post(rutasIdentidad.salida, async (solicitud, respuesta) => {
    try {
      if (solicitud.get('Origin') !== config.origen) throw new ErrorIdentidad('solicitud_no_permitida')
      await identidad.salir(cookie(solicitud, sesion), solicitud.get('X-CSRF-Token'))
      respuesta.clearCookie(sesion, opciones)
      respuesta.clearCookie(navegador, opciones)
      respuesta.set('X-CBC-Post-Logout', config.destinoSalida)
      respuesta.status(204).end()
    } catch (error) {
      throw fallo(error)
    }
  })

  return rutas
}
