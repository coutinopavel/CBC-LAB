import { validarEspecificacion } from './esquema.ts'
import type { ResultadoEsquema } from './esquema.ts'
import type { Catalogos, Especificacion } from './modelo.ts'

function congelar(datos: unknown): void {
  if (datos && typeof datos === 'object' && !Object.isFrozen(datos)) {
    Object.freeze(datos)
    for (const valor of Object.values(datos)) congelar(valor)
  }
}

export class RegistroPlantillas {
  private readonly plantillas = new Map<string, Especificacion>()
  private readonly catalogos: Catalogos

  constructor(catalogos: Catalogos = {}) {
    this.catalogos = catalogos
  }

  registrar(entrada: unknown): ResultadoEsquema {
    const resultado = validarEspecificacion(entrada, this.catalogos)
    if (!resultado.valido) return resultado
    const { idInterno, versionEspecificacion } = resultado.especificacion.plantilla
    const clave = idInterno + ':' + versionEspecificacion
    if (this.plantillas.has(clave)) {
      return { valido: false, problemas: [{ ruta: 'plantilla', mensaje: 'El identificador y la versión ya están registrados.' }] }
    }
    try {
      const especificacion = structuredClone(resultado.especificacion)
      congelar(especificacion)
      this.plantillas.set(clave, especificacion)
      return { valido: true, especificacion }
    } catch {
      return { valido: false, problemas: [{ ruta: '$', mensaje: 'La plantilla debe contener solo datos declarativos.' }] }
    }
  }

  consultar(id: string, version: number) {
    return this.plantillas.get(id + ':' + version)
  }

  enumerar() {
    return [...this.plantillas.values()]
  }
}
