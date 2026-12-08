import { evaluar } from './condiciones.ts'
import { leerCampo } from './modelo.ts'
import type {
  Bloque, Campo, Campos, Catalogos, Especificacion, Fila, ProblemaCaptura,
  Referencia, RutaCampo, Valor, Valores,
} from './modelo.ts'
import { informado, normalizar, validarValor } from './valores.ts'

const predeterminados = (campos: readonly Campo[]): Campos => Object.fromEntries(
  campos.map((campo) => [campo.id, campo.predeterminado !== undefined ? campo.predeterminado : (campo.tipo === 'casilla' ? false : null)]),
)

export function filasDe(valores: Valores, bloque: string): readonly Fila[] | undefined {
  return Object.hasOwn(valores.filasPorBloque, bloque) ? valores.filasPorBloque[bloque] : undefined
}

export function iniciarCaptura(especificacion: Especificacion, generarId: () => string, guardado?: Valores): Valores {
  const campos = especificacion.bloques
    .filter((bloque) => bloque.tipo === 'seccion')
    .flatMap((bloque) => bloque.campos)
  const filasPorBloque = Object.fromEntries(especificacion.bloques.flatMap((bloque) => {
    if (bloque.tipo === 'seccion') return []
    const filas = guardado && filasDe(guardado, bloque.id)
    return [[bloque.id, filas
      ? filas.map((fila) => ({ ...fila, valores: { ...predeterminados(bloque.campos), ...fila.valores } }))
      : Array.from({ length: bloque.minimoFilas ?? 0 }, () => crearFila(bloque, generarId))]]
  }))
  return { campos: { ...predeterminados(campos), ...guardado?.campos }, filasPorBloque }
}

function crearFila(bloque: Bloque, generarId: () => string): Fila {
  return { idFila: generarId(), valores: predeterminados(bloque.campos) }
}

export function editarCampo(valores: Valores, ruta: RutaCampo, valor: Valor): Valores {
  if (!ruta.idFila) return { ...valores, campos: { ...valores.campos, [ruta.campo]: valor } }
  const filas = filasDe(valores, ruta.bloque) ?? []
  return {
    ...valores,
    filasPorBloque: {
      ...valores.filasPorBloque,
      [ruta.bloque]: filas.map((fila) => fila.idFila === ruta.idFila
        ? { ...fila, valores: { ...fila.valores, [ruta.campo]: valor } }
        : fila),
    },
  }
}

export function agregarFila(valores: Valores, bloque: Bloque, generarId: () => string): Valores {
  if (bloque.tipo === 'seccion') return valores
  const filas = filasDe(valores, bloque.id) ?? []
  if (bloque.maximoFilas !== undefined && filas.length >= bloque.maximoFilas) return valores
  return { ...valores, filasPorBloque: { ...valores.filasPorBloque, [bloque.id]: [...filas, crearFila(bloque, generarId)] } }
}

export function quitarFila(valores: Valores, bloque: Bloque, idFila: string): Valores {
  if (bloque.tipo === 'seccion') return valores
  const filas = filasDe(valores, bloque.id) ?? []
  if (filas.length <= (bloque.minimoFilas ?? 0)) return valores
  const restantes = filas.filter((fila) => fila.idFila !== idFila)
  if (restantes.length === filas.length) return valores
  return { ...valores, filasPorBloque: { ...valores.filasPorBloque, [bloque.id]: restantes } }
}

export function crearVista(especificacion: Especificacion, valores: Valores) {
  const camposRegistro = new Map<string, { bloque: Bloque; campo: Campo }>()
  for (const bloque of especificacion.bloques) {
    if (bloque.tipo === 'seccion') {
      for (const campo of bloque.campos) camposRegistro.set(campo.id, { bloque, campo })
    }
  }

  const visibilidadBloques = new Map<string, boolean>()
  const visibilidadCampos = new Map<string, boolean>()

  function leerVisible(referencia: Referencia, bloque?: Bloque, fila?: Fila): Valor | undefined {
    if (referencia.ambito === 'registro') {
      const destino = camposRegistro.get(referencia.campo)
      if (!destino || !campoVisible(destino.bloque, destino.campo)) return undefined
      return normalizar(destino.campo, leerCampo(valores.campos, destino.campo.id))
    }
    if (bloque && fila) {
      const destino = bloque.campos.find((campo) => campo.id === referencia.campo)
      if (destino && campoVisible(bloque, destino, fila)) return normalizar(destino, leerCampo(fila.valores, destino.id))
    }
    return undefined
  }

  function bloqueVisible(bloque: Bloque): boolean {
    const previo = visibilidadBloques.get(bloque.id)
    if (previo !== undefined) return previo
    const visible = evaluar(bloque.visibleSi, (referencia) => leerVisible(referencia))
    visibilidadBloques.set(bloque.id, visible)
    return visible
  }

  function campoVisible(bloque: Bloque, campo: Campo, fila?: Fila): boolean {
    const clave = JSON.stringify([campo.id, fila?.idFila])
    const previo = visibilidadCampos.get(clave)
    if (previo !== undefined) return previo
    const visible = bloqueVisible(bloque) && evaluar(campo.visibleSi, (referencia) => leerVisible(referencia, bloque, fila))
    visibilidadCampos.set(clave, visible)
    return visible
  }

  return { bloqueVisible, campoVisible, leerVisible }
}

export function validarCaptura(especificacion: Especificacion, valores: Valores, catalogos: Catalogos = {}) {
  const vista = crearVista(especificacion, valores)
  const problemas: ProblemaCaptura[] = []
  const campos: [string, Valor][] = []
  const filasPorBloque: [string, readonly Fila[]][] = []

  function validarCampos(bloque: Bloque, fila?: Fila): [string, Valor][] {
    const resultado: [string, Valor][] = []
    const leer = (referencia: Referencia) => vista.leerVisible(referencia, bloque, fila)
    for (const campo of bloque.campos) {
      if (!vista.campoVisible(bloque, campo, fila)) continue
      const ruta = { bloque: bloque.id, campo: campo.id, idFila: fila?.idFila }
      const valor = normalizar(campo, leerCampo(fila?.valores ?? valores.campos, campo.id))
      const falla = validarValor(campo, valor, catalogos)
      if (falla) problemas.push({ ...ruta, ...falla })
      else if (informado(valor)) {
        for (const regla of campo.reglas ?? []) {
          if (evaluar(regla.cuando, leer) && !evaluar(regla.cumplir, leer)) {
            problemas.push({ ...ruta, codigo: 'dependencia', mensaje: regla.mensaje })
          }
        }
      }
      if (valor !== undefined) resultado.push([campo.id, valor])
    }
    return resultado
  }

  for (const bloque of especificacion.bloques) {
    if (!vista.bloqueVisible(bloque)) continue
    if (bloque.tipo === 'seccion') {
      campos.push(...validarCampos(bloque))
      continue
    }
    const filas = filasDe(valores, bloque.id) ?? []
    if (bloque.minimoFilas !== undefined && filas.length < bloque.minimoFilas) {
      problemas.push({ bloque: bloque.id, codigo: 'filas', mensaje: 'Agrega al menos ' + bloque.minimoFilas + ' filas.' })
    }
    if (bloque.maximoFilas !== undefined && filas.length > bloque.maximoFilas) {
      problemas.push({ bloque: bloque.id, codigo: 'filas', mensaje: 'El máximo es de ' + bloque.maximoFilas + ' filas.' })
    }
    const ids = new Set<string>()
    const resultado: Fila[] = []
    for (const fila of filas) {
      if (!fila.idFila || ids.has(fila.idFila)) {
        problemas.push({ bloque: bloque.id, codigo: 'duplicado', mensaje: 'La fila necesita un identificador único.' })
      } else {
        ids.add(fila.idFila)
        resultado.push({ idFila: fila.idFila, valores: Object.fromEntries(validarCampos(bloque, fila)) })
      }
    }
    filasPorBloque.push([bloque.id, resultado])
  }
  const depurados: Valores = { campos: Object.fromEntries(campos), filasPorBloque: Object.fromEntries(filasPorBloque) }
  return { problemas, valores: depurados }
}
