import type { Borrador, Registro, RepositorioRegistros } from '../aplicacion/registros.ts'
import type { Valores } from '../dominio/modelo.ts'

export class RepositorioEnMemoria implements RepositorioRegistros {
  private readonly registros = new Map<string, Registro>()
  private readonly generarId: () => string
  private readonly ahora: () => Date

  constructor(generarId: () => string = () => crypto.randomUUID(), ahora = () => new Date()) {
    this.generarId = generarId
    this.ahora = ahora
  }

  async crear(borrador: Borrador): Promise<Registro> {
    const idRegistro = this.generarId()
    if (this.registros.has(idRegistro)) throw new Error('El identificador de registro ya existe.')
    const instante = this.ahora().toISOString()
    const registro: Registro = {
      ...structuredClone(borrador), idRegistro, revision: 1, estado: 'borrador', creadoEn: instante, modificadoEn: instante,
    }
    this.registros.set(idRegistro, registro)
    return structuredClone(registro)
  }

  async consultar(idRegistro: string): Promise<Registro | undefined> {
    return structuredClone(this.registros.get(idRegistro))
  }

  async listar(idLaboratorio: string): Promise<readonly Registro[]> {
    return [...this.registros.values()]
      .filter((registro) => registro.idLaboratorio === idLaboratorio)
      .map((registro) => structuredClone(registro))
  }

  async actualizar(idRegistro: string, revision: number, valores: Valores): Promise<Registro> {
    const anterior = this.registros.get(idRegistro)
    if (!anterior || anterior.estado !== 'borrador') throw new Error('El borrador no está disponible.')
    if (anterior.revision !== revision) throw new Error('El borrador cambió. Vuelve a abrirlo antes de editar.')
    const registro: Registro = {
      ...anterior, valores: structuredClone(valores), revision: revision + 1, modificadoEn: this.ahora().toISOString(),
    }
    this.registros.set(idRegistro, registro)
    return structuredClone(registro)
  }
}
