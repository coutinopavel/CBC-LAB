import { timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import type { Request, RequestHandler, Response } from 'express'
import type { IdentidadAplicacion } from '../../identidad/aplicacion/identidad.ts'
import { exigirAutenticacion } from '../../identidad/http/rutas.ts'
import { ProblemaHttp } from '../../problemas.ts'
import { comprobarId } from '../dominio/persistencia.ts'
import { ErrorDemo } from './aplicacion.ts'
import type { crearPilotoAutorizacion } from './aplicacion.ts'

export const rutaDemo = '/api/v1/demo/autorizacion/recursos'

function idRuta(solicitud: Request) {
  const id = solicitud.params.id
  if (typeof id !== 'string') throw new ProblemaHttp('solicitud_invalida')
  try { comprobarId(id) } catch { throw new ProblemaHttp('solicitud_invalida') }
  return id.toLowerCase()
}

function numero(valor: unknown, defecto: number, maximo: number) {
  if (valor === undefined) return defecto
  if (typeof valor !== 'string' || !/^[1-9][0-9]{0,9}$/.test(valor) || Number(valor) > maximo) {
    throw new ProblemaHttp('solicitud_invalida')
  }
  return Number(valor)
}

function revisar(solicitud: Request, origen: string, csrf: string) {
  const token = solicitud.get('X-CSRF-Token') ?? ''
  if (solicitud.get('Origin') !== origen || !/^[A-Za-z0-9_-]{43}$/.test(token)
    || !/^[A-Za-z0-9_-]{43}$/.test(csrf) || !timingSafeEqual(Buffer.from(token),Buffer.from(csrf))) {
    throw new ProblemaHttp('solicitud_no_permitida')
  }
  const ifMatch = solicitud.get('If-Match')
  if (!ifMatch) throw new ProblemaHttp('precondicion_requerida')
  const revision = /^"([1-9][0-9]{0,9})"$/.exec(ifMatch)?.[1]
  if (!revision) throw new ProblemaHttp('solicitud_invalida')
  return numero(revision, 0, 2147483647)
}

function contenido(solicitud: Request) {
  const cuerpo: unknown = solicitud.body
  if (typeof cuerpo !== 'object' || cuerpo === null || Object.keys(cuerpo).length !== 1
    || !('contenido' in cuerpo) || typeof cuerpo.contenido !== 'string') throw new ProblemaHttp('solicitud_invalida')
  const texto = cuerpo.contenido.trim()
  if (!texto || [...texto].length > 400 || /\p{Cc}/u.test(texto)) {
    throw new ProblemaHttp('solicitud_invalida')
  }
  return texto
}

function ejecutar(operar: (solicitud: Request, respuesta: Response, actor: string) => Promise<void>): RequestHandler {
  return async (solicitud, respuesta) => {
    try {
      await operar(solicitud, respuesta, respuesta.locals.actor.usuarioId)
    } catch (error) {
      if (error instanceof ProblemaHttp) throw error
      throw new ProblemaHttp(error instanceof ErrorDemo ? error.codigo : 'demo_no_disponible')
    }
  }
}

export function rutasDemoAutorizacion(
  identidad: IdentidadAplicacion, origen: string, piloto: ReturnType<typeof crearPilotoAutorizacion>,
) {
  const rutas = Router({ caseSensitive: true, strict: true })
  const autenticar = exigirAutenticacion(identidad,'__Host-cbc_sesion')
  rutas.get(rutaDemo, autenticar, ejecutar(async (solicitud,respuesta,actor) => {
    if (Object.keys(solicitud.query).some(clave => clave !== 'pagina' && clave !== 'limite')) {
      throw new ProblemaHttp('solicitud_invalida')
    }
    respuesta.json(await piloto.listar(actor, numero(solicitud.query.pagina,1,10000), numero(solicitud.query.limite,20,50)))
  }))
  rutas.get(rutaDemo + '/:id', autenticar, ejecutar(async (solicitud,respuesta,actor) => {
    if (Object.keys(solicitud.query).length > 0) throw new ProblemaHttp('solicitud_invalida')
    const recurso = await piloto.consultar(actor,idRuta(solicitud))
    respuesta.set('ETag', '"' + recurso.revision + '"').json(recurso)
  }))
  rutas.patch(rutaDemo + '/:id', autenticar, ejecutar(async (solicitud,respuesta,actor) => {
    if (Object.keys(solicitud.query).length > 0) throw new ProblemaHttp('solicitud_invalida')
    const revision = revisar(solicitud,origen,respuesta.locals.csrf)
    const recurso = await piloto.modificar(actor,idRuta(solicitud),revision,contenido(solicitud))
    respuesta.set('ETag', '"' + recurso.revision + '"').json(recurso)
  }))
  return rutas
}
