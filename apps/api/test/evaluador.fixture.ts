import type { PerfilEvaluacion } from '../src/autorizacion/dominio/evaluacion.ts'

export interface ContextoSintetico {
  habilitado?: boolean
  titularId?: string
}

export const tipoSintetico = 'recurso-sintetico'
export const perfilSintetico: PerfilEvaluacion<ContextoSintetico> = {
  implementacion: 'evaluador-fixture-1',
  versionGuardas: 'guardas-fixture-1',
  operaciones: [
    { tipoRecurso: tipoSintetico, accion: 'consultar', modo: 'sin_guardas' },
    { tipoRecurso: tipoSintetico, accion: 'revisar', modo: 'con_guardas', guardas: ['habilitado', 'titular_distinto'] },
  ],
  guardas: new Map([
    ['habilitado', contexto => contexto.habilitado === true],
    ['titular_distinto', (contexto, actor) => typeof contexto.titularId === 'string'
      && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(contexto.titularId)
      && contexto.titularId.toLowerCase() !== actor],
  ]),
}

export const compatibilidadSintetica = {
  guardas: perfilSintetico.versionGuardas, implementacion: perfilSintetico.implementacion,
}
