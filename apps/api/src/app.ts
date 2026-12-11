import { randomUUID } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import express from 'express'
import type { Router } from 'express'
import type { ConfiguracionApi } from './configuracion.ts'
import { manejarErrores, ProblemaHttp } from './problemas.ts'
import { registrarTecnico } from './registroTecnico.ts'
import type { Registrar } from './registroTecnico.ts'

export function crearAplicacion(
  configuracion: Pick<ConfiguracionApi, 'limiteJsonBytes'>,
  registrar: Registrar = registrarTecnico,
  comprobarDisponibilidad: () => Promise<boolean> = async () => false,
  rutasIdentidad?: Router,
  cierreFederado?: Router,
  rutasDemo?: Router,
) {
  const app = express()
  app.disable('x-powered-by')
  app.disable('etag')

  app.use((solicitud, respuesta, siguiente) => {
    const idCorrelacion = randomUUID()
    const inicio = performance.now()

    respuesta.set({
      'X-Request-Id': idCorrelacion,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
    })
    respuesta.once('close', () => {
      registrar({
        evento: 'solicitud',
        idCorrelacion,
        metodo: solicitud.method,
        estado: respuesta.writableFinished ? respuesta.statusCode : null,
        duracionMs: Math.round(performance.now() - inicio),
      })
    })
    siguiente()
  })

  if (cierreFederado) app.use(cierreFederado)

  app.use((solicitud, _respuesta, siguiente) => {
    const longitud = Number(solicitud.headers['content-length'] ?? 0)
    if (longitud > configuracion.limiteJsonBytes) {
      throw new ProblemaHttp('cuerpo_demasiado_grande')
    }
    if ((longitud > 0 || solicitud.headers['transfer-encoding']) && !solicitud.is('application/json')) {
      throw new ProblemaHttp('formato_no_admitido')
    }
    siguiente()
  })
  app.use(express.json({ limit: configuracion.limiteJsonBytes, inflate: false }))

  app.get('/api/v1/health', (_solicitud, respuesta) => {
    respuesta.json({ estado: 'ok' })
  })

  app.get('/api/v1/ready', async (_solicitud, respuesta) => {
    const disponible = await comprobarDisponibilidad().catch(() => false)
    respuesta.status(disponible ? 200 : 503).json({
      estado: disponible ? 'ok' : 'no_disponible',
    })
  })

  if (rutasIdentidad) app.use(rutasIdentidad)
  if (rutasDemo) app.use(rutasDemo)

  app.use((_solicitud, _respuesta, siguiente) => {
    siguiente(new ProblemaHttp('ruta_no_encontrada'))
  })
  app.use(manejarErrores(registrar))
  return app
}
