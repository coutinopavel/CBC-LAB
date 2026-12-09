import express, { Router } from 'express'
import type { ErrorRequestHandler, RequestHandler } from 'express'
import type { Registrar } from '../../registroTecnico.ts'
import { rutasIdentidad } from '../configuracion.ts'
import { ErrorCierreFederado } from '../dominio/modelo.ts'

function extraerToken(cuerpo: unknown): string {
  if (!Buffer.isBuffer(cuerpo)) throw new ErrorCierreFederado('solicitud_invalida')
  try {
    const formulario = new TextDecoder('utf-8', { fatal: true }).decode(cuerpo)
    // URLSearchParams tolera codificaciones incompletas. Se rechazan antes de interpretar los parámetros.
    decodeURIComponent(formulario)
    const valores = new URLSearchParams(formulario).getAll('logout_token')
    const token = valores.length === 1 ? valores[0] : undefined
    if (token && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return token
  } catch {
    throw new ErrorCierreFederado('solicitud_invalida')
  }
  throw new ErrorCierreFederado('solicitud_invalida')
}

const erroresParser = new Set([
  'entity.too.large', 'entity.parse.failed', 'request.aborted', 'request.size.invalid',
  'encoding.unsupported', 'charset.unsupported',
])

export function rutaCierreFederado(cerrar: (token: string) => Promise<void>, registrar: Registrar) {
  const router = Router({ caseSensitive: true, strict: true })
  const tipo = 'application/x-www-form-urlencoded'
  const formato = /^application\/x-www-form-urlencoded(?:\s*;\s*charset=(?:"utf-8"|utf-8))?\s*$/i
  const responderError: ErrorRequestHandler = (error: unknown, _req, respuesta, _siguiente) => {
    const motivo = error instanceof ErrorCierreFederado ? error.motivo
      : typeof error === 'object' && error !== null && 'type' in error &&
        typeof error.type === 'string' && erroresParser.has(error.type) ? 'solicitud_invalida' : 'inesperado'
    const id = respuesta.getHeader('X-Request-Id')
    registrar({ evento: 'cierre_federado_fallido', idCorrelacion: typeof id === 'string' ? id : undefined, motivo })
    if (respuesta.destroyed || respuesta.headersSent) return

    respuesta.status(400)
    if (motivo === 'solicitud_invalida' || motivo === 'token_invalido') {
      respuesta.json({ error: 'invalid_request' })
    } else {
      respuesta.end()
    }
  }

  const comprobarFormato: RequestHandler = (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (!formato.test(req.get('content-type') ?? '')) throw new ErrorCierreFederado('solicitud_invalida')
    next()
  }
  const procesar: RequestHandler = async (req, res) => {
    await cerrar(extraerToken(req.body))
    res.status(200).end()
  }
  router.post(rutasIdentidad.cierreFederado, comprobarFormato, express.raw({ type: tipo, limit: 8192, inflate: false }),
    procesar, responderError)
  const rechazarMetodo: RequestHandler = (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next(new ErrorCierreFederado('solicitud_invalida'))
  }
  router.all(rutasIdentidad.cierreFederado, rechazarMetodo, responderError)
  return router
}
