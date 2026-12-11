import { comprobarClave, comprobarId, type Ambito, type Estado } from './persistencia.ts'

export type AmbitoCanonico =
  | { tipo: 'laboratorio'; laboratorioId: string }
  | { tipo: 'area'; laboratorioId: string; areaId: string }

export interface RecursoSolicitado {
  tipo: string
  id?: string
}

export interface PoliticaEvaluada {
  id: string
  numero: string
  activacion: string
  catalogoId: string
  guardas: string
  implementacion: string
}

export interface CatalogoEvaluado {
  id: string
  numero: string
  huella: string
}

export interface PermisoEvaluado {
  id: string
  ambito: Ambito | 'ambos'
  estado: Estado
}

export interface ConcesionCandidata {
  id: string
  revision: number
  rolId: string
  laboratorioId: string
  tipo: Ambito
  areaId: string | null
  aportaPermiso: boolean
}

export interface LecturaAutorizacion {
  instante: string
  actor: Estado | null
  ambitoActivo: boolean
  politica: PoliticaEvaluada | null
  catalogo: CatalogoEvaluado | null
  permiso: PermisoEvaluado | null
  concesiones: readonly ConcesionCandidata[]
}

export interface EvidenciaDecision {
  instante: string
  politica: PoliticaEvaluada | null
  catalogo: CatalogoEvaluado | null
  permisoId: string | null
  ambito: AmbitoCanonico
  revisiones: readonly Pick<ConcesionCandidata, 'id' | 'revision' | 'rolId'>[]
}

type MotivoDenegacion = 'solicitud_invalida' | 'operacion_no_soportada' | 'ambito_no_resuelto' |
  'actor_ausente' | 'actor_inactivo' | 'ambito_inactivo' | 'politica_inactiva' | 'politica_incompatible' |
  'catalogo_incompatible' | 'permiso_ausente' | 'permiso_fuera_de_ambito' | 'concesion_insuficiente' |
  'perfil_invalido' | 'guarda_incumplida'

export type DecisionAutorizacion =
  | { resultado: 'permitir'; evidencia: EvidenciaDecision }
  | { resultado: 'denegar'; motivo: MotivoDenegacion; evidencia?: EvidenciaDecision }
  | { resultado: 'no_evaluable'; motivo: 'dependencia_no_disponible' }

type Guarda<Contexto extends object> = (contexto: Readonly<Contexto>, usuarioId: string) => boolean

export type OperacionSoportada = { tipoRecurso: string; accion: string } & (
  { modo: 'sin_guardas'; guardas?: never } |
  { modo: 'con_guardas'; guardas: readonly [string, ...string[]] }
)

export interface PerfilEvaluacion<Contexto extends object> {
  implementacion: string
  versionGuardas: string
  operaciones: readonly OperacionSoportada[]
  guardas: ReadonlyMap<string, Guarda<Contexto>>
}

export function prepararPerfilEvaluacion<Contexto extends object>(perfil: PerfilEvaluacion<Contexto>) {
  const referencia = /^[A-Za-z0-9_.:-]{1,120}$/
  try {
    const { versionGuardas, implementacion } = perfil
    if (typeof versionGuardas !== 'string' || !referencia.test(versionGuardas)
      || typeof implementacion !== 'string' || !referencia.test(implementacion)) return null
    const registro = new Map<string, Guarda<Contexto>>()
    for (const [id, guarda] of perfil.guardas) {
      if (typeof id !== 'string' || typeof guarda !== 'function' || registro.has(id)) return null
      comprobarClave(id)
      registro.set(id, guarda)
    }
    if (!Array.isArray(perfil.operaciones)) return null
    const operaciones = new Map<string, readonly Guarda<Contexto>[]>()
    const claveOperacion = (tipo: string, accion: string) => `${tipo}:${accion}`
    for (const operacion of perfil.operaciones) {
      const { tipoRecurso, accion, modo, guardas } = operacion
      if (typeof tipoRecurso !== 'string' || typeof accion !== 'string') return null
      comprobarClave(tipoRecurso)
      comprobarClave(accion)
      const clave = claveOperacion(tipoRecurso, accion)
      if (operaciones.has(clave)) return null
      const funciones: Guarda<Contexto>[] = []
      if (modo === 'con_guardas') {
        if (!Array.isArray(guardas) || guardas.length === 0) return null
        const ids = new Set<string>()
        for (const id of guardas) {
          const guarda = registro.get(id)
          if (!guarda || ids.has(id)) return null
          ids.add(id)
          funciones.push(guarda)
        }
      } else if (modo !== 'sin_guardas' || 'guardas' in operacion) {
        return null
      }
      operaciones.set(clave, Object.freeze(funciones))
    }
    return Object.freeze({
      versionGuardas, implementacion,
      resolverOperacion: (tipo: string, accion: string) => operaciones.get(claveOperacion(tipo, accion)),
    })
  } catch {
    return null
  }
}

export function normalizarAmbito(ambito: AmbitoCanonico | null): AmbitoCanonico | null {
  if (!ambito) return null
  try {
    comprobarId(ambito.laboratorioId)
    const laboratorioId = ambito.laboratorioId.toLowerCase()
    if (ambito.tipo === 'area') {
      comprobarId(ambito.areaId)
      return { tipo: 'area', laboratorioId, areaId: ambito.areaId.toLowerCase() }
    }
    if (ambito.tipo === 'laboratorio' && !('areaId' in ambito)) return { tipo: 'laboratorio', laboratorioId }
  } catch {
    return null
  }
  return null
}

function cubre(concesion: ConcesionCandidata, ambito: AmbitoCanonico, permiso: PermisoEvaluado): boolean {
  if (!concesion.aportaPermiso || concesion.laboratorioId !== ambito.laboratorioId) return false
  if (concesion.tipo === 'laboratorio') return concesion.areaId === null && permiso.ambito !== 'area'
  return concesion.tipo === 'area' && ambito.tipo === 'area' && concesion.areaId === ambito.areaId
}

export function decidirAutorizacion<Contexto extends object>(
  lectura: LecturaAutorizacion,
  ambito: AmbitoCanonico,
  contexto: Readonly<Contexto>,
  usuarioId: string,
  guardas: readonly Guarda<Contexto>[],
  perfil: Pick<PerfilEvaluacion<Contexto>, 'versionGuardas' | 'implementacion'>,
): DecisionAutorizacion {
  const { politica, catalogo, permiso } = lectura
  const evidencia: EvidenciaDecision = {
    instante: lectura.instante, politica, catalogo, permisoId: permiso?.id ?? null, ambito, revisiones: [],
  }
  const denegar = (motivo: MotivoDenegacion): DecisionAutorizacion => ({ resultado: 'denegar', motivo, evidencia })

  if (lectura.actor === null) return denegar('actor_ausente')
  if (lectura.actor !== 'activo') return denegar('actor_inactivo')
  if (!lectura.ambitoActivo) return denegar('ambito_inactivo')
  if (!politica) return denegar('politica_inactiva')
  if (politica.guardas !== perfil.versionGuardas || politica.implementacion !== perfil.implementacion) {
    return denegar('politica_incompatible')
  }
  if (!catalogo || catalogo.id !== politica.catalogoId) return denegar('catalogo_incompatible')
  if (!permiso || permiso.estado !== 'activo') return denegar('permiso_ausente')
  if (permiso.ambito !== 'ambos' && permiso.ambito !== ambito.tipo) return denegar('permiso_fuera_de_ambito')
  evidencia.revisiones = lectura.concesiones.filter(c => cubre(c, ambito, permiso))
    .map(({ id, revision, rolId }) => ({ id, revision, rolId }))
  if (evidencia.revisiones.length === 0) return denegar('concesion_insuficiente')

  for (const guarda of guardas) {
    if (guarda(contexto, usuarioId) !== true) return denegar('guarda_incumplida')
  }
  return { resultado: 'permitir', evidencia }
}
