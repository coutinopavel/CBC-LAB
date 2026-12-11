import { crearEvaluadorAutorizacion } from '../aplicacion/evaluador.ts'
import type { RepositorioEvaluacionAutorizacion } from '../aplicacion/evaluador.ts'
import type { AmbitoCanonico, LecturaAutorizacion, PerfilEvaluacion } from '../dominio/evaluacion.ts'

export const tipoRecursoDemo = 'recurso-demo'
export const maximoRecursosDemo = 128

interface ContextoDemo {
  estado: 'editable' | 'cerrado'
}

export interface RecursoDemo extends ContextoDemo {
  id: string
  laboratorioId: string
  areaId: string | null
  revision: number
  contenido: string
  creadoEn: Date
  actualizadoEn: Date
}

type Accion = 'consultar' | 'editar'

export const perfilDemo: PerfilEvaluacion<ContextoDemo> = {
  versionGuardas: 'demo-guardas-1',
  implementacion: 'demo-transaccional-1',
  operaciones: [
    { tipoRecurso: tipoRecursoDemo, accion: 'consultar', modo: 'sin_guardas' },
    { tipoRecurso: tipoRecursoDemo, accion: 'editar', modo: 'con_guardas', guardas: ['editable'] },
  ],
  guardas: new Map([['editable', contexto => contexto.estado === 'editable']]),
}

type CodigoDemo = 'recurso_no_encontrado' | 'revision_obsoleta' | 'demo_no_disponible'

export class ErrorDemo extends Error {
  readonly codigo: CodigoDemo

  constructor(codigo: CodigoDemo) {
    super(codigo)
    this.codigo = codigo
  }
}

type Soporte = Pick<LecturaAutorizacion['concesiones'][number], 'id' | 'revision'>

export interface EdicionCoordinada {
  recurso: RecursoDemo
  soportesProtegidos: readonly string[]
  lector: RepositorioEvaluacionAutorizacion
  escribir(usuarioId: string, contenido: string, soportes: readonly Soporte[]): Promise<RecursoDemo | undefined>
}

export interface AlmacenDemo {
  leer(usuarioId: string, id: string | null): Promise<{ recurso: RecursoDemo; lectura: LecturaAutorizacion }[]>
  coordinar<T>(
    usuarioId: string, id: string, operar: (edicion: EdicionCoordinada) => Promise<T>,
  ): Promise<T | undefined>
}

function ambito(recurso: RecursoDemo): AmbitoCanonico {
  return recurso.areaId
    ? { tipo: 'area', laboratorioId: recurso.laboratorioId, areaId: recurso.areaId }
    : { tipo: 'laboratorio', laboratorioId: recurso.laboratorioId }
}

async function evaluar(
  usuarioId: string, recurso: RecursoDemo, accion: Accion, repositorio: RepositorioEvaluacionAutorizacion,
) {
  const evaluador = crearEvaluadorAutorizacion({
    resolver: async () => ({ estado: 'resuelto', ambito: ambito(recurso), contexto: { estado: recurso.estado } }),
  }, repositorio, perfilDemo)
  const decision = await evaluador.evaluar({ actor: { usuarioId }, accion,
    recurso: { tipo: tipoRecursoDemo, id: recurso.id } })
  if (decision.resultado === 'no_evaluable') throw new ErrorDemo('demo_no_disponible')
  return decision
}

export function crearPilotoAutorizacion(almacen: AlmacenDemo) {
  async function accesibles(usuarioId: string, id: string | null) {
    const filas = await almacen.leer(usuarioId, id)
    if (filas.length > maximoRecursosDemo) throw new ErrorDemo('demo_no_disponible')
    const recursos: RecursoDemo[] = []
    for (const { recurso, lectura } of filas) {
      const resultado = await evaluar(usuarioId, recurso, 'consultar', { leer: async () => lectura })
      if (resultado.resultado === 'permitir') recursos.push(recurso)
    }
    return recursos
  }

  return {
    async consultar(usuarioId: string, id: string) {
      const [recurso] = await accesibles(usuarioId, id)
      if (!recurso) throw new ErrorDemo('recurso_no_encontrado')
      return recurso
    },
    async listar(usuarioId: string, pagina: number, limite: number) {
      const recursos = await accesibles(usuarioId, null)
      recursos.sort((a, b) => a.id.localeCompare(b.id))
      const inicio = (pagina - 1) * limite
      return { recursos: recursos.slice(inicio, inicio + limite), total: recursos.length, pagina, limite }
    },
    async modificar(usuarioId: string, id: string, revision: number, contenido: string) {
      const actualizado = await almacen.coordinar(usuarioId, id, async ({ recurso, lector, soportesProtegidos, escribir }) => {
        const decision = await evaluar(usuarioId, recurso, 'editar', {
          leer: async (...argumentos) => {
            const lectura = await lector.leer(...argumentos)
            return { ...lectura, concesiones: lectura.concesiones.filter(c => soportesProtegidos.includes(c.id)) }
          },
        })
        if (decision.resultado !== 'permitir') throw new ErrorDemo('recurso_no_encontrado')
        if (recurso.revision !== revision) throw new ErrorDemo('revision_obsoleta')
        return escribir(usuarioId, contenido, decision.evidencia.revisiones)
      })
      if (!actualizado) throw new ErrorDemo('recurso_no_encontrado')
      return actualizado
    },
  }
}
