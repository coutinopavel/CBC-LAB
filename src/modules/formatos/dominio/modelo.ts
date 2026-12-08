export type Escalar = string | number | boolean | null
export type Valor = Escalar | readonly string[]
export type Ambito = 'registro' | 'fila'
export type TipoCampo =
  | 'texto' | 'texto_largo' | 'entero' | 'decimal' | 'fecha' | 'hora'
  | 'selector' | 'selector_multiple' | 'casilla' | 'solo_lectura'

export interface Referencia {
  ambito: Ambito
  campo: string
}

export type Comparador = 'igual' | 'diferente' | 'mayor' | 'menor' | 'contiene'

export type Condicion =
  | { operador: 'y' | 'o'; condiciones: readonly Condicion[] }
  | { operador: 'existe'; referencia: Referencia }
  | { operador: Comparador; referencia: Referencia; valor: Exclude<Escalar, null> }

export interface ReglaDependiente {
  cuando?: Condicion
  cumplir: Condicion
  mensaje: string
}

export interface Opcion {
  id: string
  etiqueta: string
}

interface ConfiguracionCampo {
  id: string
  etiqueta: string
  descripcion?: string
  predeterminado?: Valor
  obligatorio?: boolean
  deshabilitado?: boolean
  visibleSi?: Condicion
  fallas?: Partial<Record<'obligatorio' | 'tipo' | 'limite' | 'opcion', string>>
  reglas?: readonly ReglaDependiente[]
}

type ConfiguracionSelector =
  | { opciones: readonly Opcion[]; catalogo?: never }
  | { catalogo: string; opciones?: never }

export type Campo = ConfiguracionCampo & (
  | { tipo: 'texto' | 'texto_largo'; longitudMinima?: number; longitudMaxima?: number }
  | { tipo: 'entero' | 'decimal'; minimo?: number; maximo?: number; unidad?: string }
  | { tipo: 'fecha' | 'hora' | 'casilla' | 'solo_lectura' }
  | ({ tipo: 'selector' | 'selector_multiple' } & ConfiguracionSelector)
)

interface ConfiguracionBloque {
  id: string
  titulo: string
  descripcion?: string
  visibleSi?: Condicion
  campos: readonly Campo[]
}

export type Bloque = ConfiguracionBloque & (
  | { tipo: 'seccion' }
  | { tipo: 'seccion_repetible' | 'tabla'; minimoFilas?: number; maximoFilas?: number }
)

export interface MetadatosDocumentales {
  referenciaProvisional: string
  fechaAprobacion: string | null
}

export interface Especificacion {
  versionEsquema: 1
  plantilla: {
    idInterno: string
    codigoDocumental?: string | null
    nombre: string
    descripcion: string
    categoria: string
    versionDocumental?: string | null
    metadatosDocumentales?: MetadatosDocumentales
    versionEspecificacion: number
    estado: 'borrador' | 'pendiente_revision' | 'aprobada' | 'rechazada' | 'archivada'
  }
  bloques: readonly Bloque[]
}

export type Campos = Readonly<Record<string, Valor>>
export interface Fila {
  idFila: string
  valores: Campos
}

export interface Valores {
  campos: Campos
  filasPorBloque: Readonly<Record<string, readonly Fila[]>>
}

export interface RutaCampo {
  bloque: string
  idFila?: string
  campo: string
}

export interface ProblemaCaptura {
  bloque: string
  idFila?: string
  campo?: string
  codigo: 'obligatorio' | 'tipo' | 'limite' | 'opcion' | 'dependencia' | 'filas' | 'duplicado'
  mensaje: string
}

export type Catalogos = Readonly<Record<string, readonly Opcion[]>>

export function opcionesDe(campo: Campo, catalogos: Catalogos): readonly Opcion[] {
  if (campo.tipo !== 'selector' && campo.tipo !== 'selector_multiple') return []
  return campo.opciones ?? (Object.hasOwn(catalogos, campo.catalogo) ? catalogos[campo.catalogo] : [])
}

export function leerCampo(campos: Campos, id: string): Valor | undefined {
  return Object.hasOwn(campos, id) ? campos[id] : undefined
}
