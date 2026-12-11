import { randomUUID } from 'node:crypto'
import type { ErrorRequestHandler } from 'express'
import type { Registrar } from './registroTecnico.ts'

const problemas = {
  solicitud_invalida: { estado: 400, titulo: 'Solicitud inválida', detalle: 'Revisa el contenido de la solicitud.' },
  ruta_no_encontrada: { estado: 404, titulo: 'Ruta no encontrada', detalle: 'La ruta solicitada no está disponible.' },
  cuerpo_demasiado_grande: { estado: 413, titulo: 'Cuerpo demasiado grande', detalle: 'El cuerpo supera el límite permitido.' },
  formato_no_admitido: { estado: 415, titulo: 'Formato no admitido', detalle: 'Envía JSON sin compresión en UTF-8.' },
  solicitud_identidad_invalida: { estado: 400, titulo: 'Inicio de sesión inválido', detalle: 'Vuelve a iniciar el proceso de autenticación.' },
  autenticacion_requerida: { estado: 401, titulo: 'Autenticación requerida', detalle: 'Inicia sesión para continuar.' },
  solicitud_no_permitida: { estado: 403, titulo: 'Solicitud no permitida', detalle: 'No se pudo verificar el origen o la solicitud.' },
  identidad_no_disponible: { estado: 503, titulo: 'Identidad no disponible', detalle: 'Inténtalo de nuevo más tarde.' },
  recurso_no_encontrado: { estado: 404, titulo: 'Recurso no encontrado', detalle: 'El recurso solicitado no está disponible.' },
  precondicion_requerida: { estado: 428, titulo: 'Precondición requerida', detalle: 'Incluye la revisión vigente.' },
  revision_obsoleta: { estado: 412, titulo: 'Revisión obsoleta', detalle: 'Vuelve a consultar el recurso.' },
  demo_no_disponible: { estado: 503, titulo: 'Operación no disponible', detalle: 'Inténtalo de nuevo más tarde.' },
  error_interno: { estado: 500, titulo: 'Error interno', detalle: 'No se pudo completar la solicitud.' },
} as const

type CodigoProblema = keyof typeof problemas

export class ProblemaHttp extends Error {
  readonly codigo: CodigoProblema

  constructor(codigo: CodigoProblema) {
    super(problemas[codigo].titulo)
    this.codigo = codigo
  }
}

function codigoDelError(error: unknown): CodigoProblema {
  if (error instanceof ProblemaHttp) return error.codigo
  const tipo = typeof error === 'object' && error !== null && 'type' in error ? error.type : undefined

  switch (tipo) {
    case 'entity.too.large':
      return 'cuerpo_demasiado_grande'
    case 'entity.parse.failed':
    case 'request.aborted':
    case 'request.size.invalid':
      return 'solicitud_invalida'
    case 'encoding.unsupported':
    case 'charset.unsupported':
      return 'formato_no_admitido'
    default:
      return 'error_interno'
  }
}

export function manejarErrores(registrar: Registrar): ErrorRequestHandler {
  return (error: unknown, _solicitud, respuesta, _siguiente) => {
    const codigo = codigoDelError(error)
    const { estado, titulo, detalle } = problemas[codigo]
    const cabecera = respuesta.getHeader('X-Request-Id')
    const idCorrelacion = typeof cabecera === 'string' ? cabecera : randomUUID()

    registrar({ evento: 'error_http', idCorrelacion, estado, codigo })
    if (respuesta.headersSent) {
      respuesta.destroy()
      return
    }

    respuesta.setHeader('X-Request-Id', idCorrelacion)
    respuesta.status(estado).type('application/problem+json').json({
      type: 'urn:cbc-lab:problema:' + codigo,
      title: titulo,
      status: estado,
      detail: detalle,
      codigo,
      idCorrelacion,
    })
  }
}
