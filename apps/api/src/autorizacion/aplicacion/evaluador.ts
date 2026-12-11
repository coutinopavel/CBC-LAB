import type { ActorAutenticado } from '../../identidad/dominio/modelo.ts'
import { decidirAutorizacion, normalizarAmbito, prepararPerfilEvaluacion } from '../dominio/evaluacion.ts'
import type {
  AmbitoCanonico, DecisionAutorizacion, LecturaAutorizacion, PerfilEvaluacion, RecursoSolicitado,
} from '../dominio/evaluacion.ts'
import { comprobarClave, comprobarId } from '../dominio/persistencia.ts'

export interface SolicitudAutorizacion {
  actor: Readonly<Pick<ActorAutenticado, 'usuarioId'>>
  accion: string
  recurso: Readonly<RecursoSolicitado>
}

export type ResolucionRecurso<Contexto extends object> =
  | { estado: 'resuelto'; ambito: AmbitoCanonico | null; contexto: Readonly<Contexto> }
  | { estado: 'ausente' | 'ambiguo' }

export interface ResolverRecursoAutorizacion<Contexto extends object> {
  resolver(recurso: Readonly<RecursoSolicitado>): Promise<ResolucionRecurso<Contexto>>
}

export interface RepositorioEvaluacionAutorizacion {
  leer(usuarioId: string, ambito: AmbitoCanonico, tipoRecurso: string, accion: string): Promise<LecturaAutorizacion>
}

export function crearEvaluadorAutorizacion<Contexto extends object>(
  recursos: ResolverRecursoAutorizacion<Contexto>,
  repositorio: RepositorioEvaluacionAutorizacion,
  perfil: PerfilEvaluacion<Contexto>,
) {
  const configuracion = prepararPerfilEvaluacion(perfil)
  return {
    async evaluar({ actor, accion, recurso }: SolicitudAutorizacion): Promise<DecisionAutorizacion> {
      try {
        comprobarId(actor.usuarioId)
        comprobarClave(accion)
        comprobarClave(recurso.tipo)
        if (recurso.id !== undefined) comprobarId(recurso.id)
      } catch {
        return { resultado: 'denegar', motivo: 'solicitud_invalida' }
      }
      if (!configuracion) return { resultado: 'denegar', motivo: 'perfil_invalido' }
      const guardas = configuracion.resolverOperacion(recurso.tipo, accion)
      if (!guardas) return { resultado: 'denegar', motivo: 'operacion_no_soportada' }
      const usuarioId = actor.usuarioId.toLowerCase()
      try {
        const resuelto = await recursos.resolver({
          tipo: recurso.tipo, ...(recurso.id === undefined ? {} : { id: recurso.id.toLowerCase() }),
        })
        if (resuelto.estado !== 'resuelto') return { resultado: 'denegar', motivo: 'ambito_no_resuelto' }
        const ambito = normalizarAmbito(resuelto.ambito)
        if (!ambito) return { resultado: 'denegar', motivo: 'ambito_no_resuelto' }
        const lectura = await repositorio.leer(usuarioId, ambito, recurso.tipo, accion)
        return decidirAutorizacion(lectura, ambito, resuelto.contexto, usuarioId, guardas, configuracion)
      } catch {
        return { resultado: 'no_evaluable', motivo: 'dependencia_no_disponible' }
      }
    },
  }
}
