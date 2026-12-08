import type { Bloque, Campo, Catalogos, Condicion, Especificacion } from './modelo.ts'
import { fechaValida, informado, validarValor } from './valores.ts'

export interface ProblemaEsquema {
  ruta: string
  mensaje: string
}

export type ResultadoEsquema =
  | { valido: true; especificacion: Especificacion }
  | { valido: false; problemas: readonly ProblemaEsquema[] }

type Objeto = Record<string, unknown>
type Informar = (ruta: string, mensaje: string) => void
const tipos = new Set([
  'texto', 'texto_largo', 'entero', 'decimal', 'fecha', 'hora',
  'selector', 'selector_multiple', 'casilla', 'solo_lectura',
])
const estados = new Set(['borrador', 'pendiente_revision', 'aprobada', 'rechazada', 'archivada'])

const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown) => typeof valor === 'string' && valor.trim().length > 0
const identificador = (valor: unknown) => typeof valor === 'string' && /^[a-z][a-z0-9_-]*$/.test(valor)
const numero = (valor: unknown) => typeof valor === 'number' && Number.isFinite(valor)
const natural = (valor: unknown) => typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0
const limiteFilas = (valor: unknown) => natural(valor) && Number(valor) <= 1000
const escalar = (valor: unknown) => typeof valor === 'string' || typeof valor === 'boolean' || numero(valor)

function revisarCondicion(valor: unknown, ruta: string, informar: Informar, profundidad = 0) {
  if (!esObjeto(valor) || profundidad > 24) {
    informar(ruta, 'La condición debe ser un objeto con hasta 24 niveles de anidación.')
    return
  }
  const { operador } = valor
  if (operador === 'y' || operador === 'o') {
    if (!Array.isArray(valor.condiciones) || valor.condiciones.length === 0) {
      informar(ruta, 'Indica al menos una condición para el operador lógico.')
      return
    }
    valor.condiciones.forEach((hija, indice) => revisarCondicion(hija, ruta + '.condiciones.' + indice, informar, profundidad + 1))
    return
  }
  if (typeof operador !== 'string' || !['existe', 'igual', 'diferente', 'mayor', 'menor', 'contiene'].includes(operador)) {
    informar(ruta, 'El operador de condición no es compatible.')
    return
  }
  const referencia = valor.referencia
  if (!esObjeto(referencia) || !identificador(referencia.campo) ||
      (referencia.ambito !== 'registro' && referencia.ambito !== 'fila')) {
    informar(ruta + '.referencia', 'Indica el ámbito y un identificador de campo.')
  }
  if (operador === 'existe') {
    if ('valor' in valor) informar(ruta + '.valor', 'El operador existe no acepta un valor de comparación.')
    return
  }
  const comparacionValida = operador === 'mayor' || operador === 'menor'
    ? numero(valor.valor)
    : operador === 'contiene' ? texto(valor.valor) : escalar(valor.valor)
  if (!comparacionValida) informar(ruta + '.valor', 'El valor no es compatible con el operador.')
}

function limites(objeto: Objeto, inferior: string, superior: string, ruta: string, validar: (x: unknown) => boolean, informar: Informar) {
  const min = objeto[inferior]
  const max = objeto[superior]
  if (min !== undefined && !validar(min)) informar(ruta + '.' + inferior, 'El límite inferior no es válido.')
  if (max !== undefined && !validar(max)) informar(ruta + '.' + superior, 'El límite superior no es válido.')
  if (typeof min === 'number' && typeof max === 'number' && min > max) {
    informar(ruta, 'El mínimo debe ser menor o igual al máximo.')
  }
}

function revisarOpciones(valor: unknown, ruta: string, informar: Informar) {
  if (!Array.isArray(valor) || valor.length === 0) {
    informar(ruta, 'Indica al menos una opción.')
    return
  }
  const ids = new Set<unknown>()
  valor.forEach((opcion, indice) => {
    if (!esObjeto(opcion) || !identificador(opcion.id) || !texto(opcion.etiqueta)) {
      informar(ruta + '.' + indice, 'Cada opción debe tener identificador y etiqueta.')
    } else if (ids.has(opcion.id)) {
      informar(ruta + '.' + indice, 'Identificador de opción duplicado.')
    } else {
      ids.add(opcion.id)
    }
  })
}

function revisarCampo(campo: unknown, ruta: string, catalogos: Catalogos, informar: Informar) {
  if (!esObjeto(campo)) {
    informar(ruta, 'Se esperaba un campo.')
    return
  }
  if (!identificador(campo.id)) informar(ruta + '.id', 'Identificador de campo inválido.')
  if (!texto(campo.etiqueta)) informar(ruta + '.etiqueta', 'Indica una etiqueta.')
  if (campo.descripcion !== undefined && !texto(campo.descripcion)) informar(ruta + '.descripcion', 'Indica un texto descriptivo.')
  if (typeof campo.tipo !== 'string' || !tipos.has(campo.tipo)) {
    informar(ruta + '.tipo', 'Tipo de campo desconocido.')
    return
  }
  for (const clave of ['obligatorio', 'deshabilitado']) {
    if (campo[clave] !== undefined && typeof campo[clave] !== 'boolean') informar(ruta + '.' + clave, 'Se esperaba un booleano.')
  }

  const numerico = campo.tipo === 'entero' || campo.tipo === 'decimal'
  const textual = campo.tipo === 'texto' || campo.tipo === 'texto_largo'
  const selector = campo.tipo === 'selector' || campo.tipo === 'selector_multiple'
  if (numerico) {
    limites(campo, 'minimo', 'maximo', ruta, campo.tipo === 'entero' ? Number.isSafeInteger : numero, informar)
    if (campo.unidad !== undefined && !texto(campo.unidad)) informar(ruta + '.unidad', 'La unidad debe ser un texto.')
  } else if (['minimo', 'maximo', 'unidad'].some((clave) => clave in campo)) {
    informar(ruta, 'Los límites numéricos y la unidad requieren un campo numérico.')
  }
  if (textual) {
    limites(campo, 'longitudMinima', 'longitudMaxima', ruta, natural, informar)
  } else if ('longitudMinima' in campo || 'longitudMaxima' in campo) {
    informar(ruta, 'Los límites de longitud requieren un campo de texto.')
  }
  if (selector) {
    if (campo.catalogo !== undefined) {
      if (!identificador(campo.catalogo) || !Object.hasOwn(catalogos, String(campo.catalogo))) {
        informar(ruta + '.catalogo', 'El catálogo indicado no existe.')
      } else {
        revisarOpciones(catalogos[String(campo.catalogo)], ruta + '.catalogo', informar)
      }
      if ('opciones' in campo) informar(ruta, 'Usa una sola fuente de opciones.')
    } else {
      revisarOpciones(campo.opciones, ruta + '.opciones', informar)
    }
  } else if ('opciones' in campo || 'catalogo' in campo) {
    informar(ruta, 'Las opciones y los catálogos requieren un selector.')
  }

  if (campo.visibleSi !== undefined) revisarCondicion(campo.visibleSi, ruta + '.visibleSi', informar)
  if (campo.fallas !== undefined && (!esObjeto(campo.fallas) ||
      Object.entries(campo.fallas).some(([clave, mensaje]) => !['obligatorio', 'tipo', 'limite', 'opcion'].includes(clave) || !texto(mensaje)))) {
    informar(ruta + '.fallas', 'Indica mensajes de validación válidos para este campo.')
  }
  if (campo.reglas !== undefined) {
    if (!Array.isArray(campo.reglas)) {
      informar(ruta + '.reglas', 'Las reglas dependientes deben ser una lista.')
    } else {
      campo.reglas.forEach((regla: unknown, indice) => {
        const rutaRegla = ruta + '.reglas.' + indice
        if (!esObjeto(regla)) return informar(rutaRegla, 'Se esperaba una regla.')
        if (!texto(regla.mensaje)) informar(rutaRegla + '.mensaje', 'Indica un mensaje de validación.')
        if (regla.cuando !== undefined) revisarCondicion(regla.cuando, rutaRegla + '.cuando', informar)
        revisarCondicion(regla.cumplir, rutaRegla + '.cumplir', informar)
      })
    }
  }
  const predeterminado = campo.predeterminado
  if (predeterminado !== undefined && predeterminado !== null && !escalar(predeterminado) &&
      !(Array.isArray(predeterminado) && predeterminado.every((valor) => typeof valor === 'string'))) {
    informar(ruta + '.predeterminado', 'El valor predeterminado debe ser escalar o una lista de opciones.')
  }
}

function revisarBloque(bloque: unknown, ruta: string, catalogos: Catalogos, informar: Informar) {
  if (!esObjeto(bloque)) return informar(ruta, 'Se esperaba una sección.')
  if (!identificador(bloque.id)) informar(ruta + '.id', 'Identificador de sección inválido.')
  if (!texto(bloque.titulo)) informar(ruta + '.titulo', 'Indica el título de la sección.')
  if (bloque.descripcion !== undefined && !texto(bloque.descripcion)) informar(ruta + '.descripcion', 'Indica un texto descriptivo.')
  if (bloque.tipo === 'tabla' || bloque.tipo === 'seccion_repetible') {
    limites(bloque, 'minimoFilas', 'maximoFilas', ruta, limiteFilas, informar)
  } else if (bloque.tipo !== 'seccion' || 'minimoFilas' in bloque || 'maximoFilas' in bloque) {
    informar(ruta + '.tipo', 'El tipo de sección o sus límites de filas no son compatibles.')
  }
  if (bloque.visibleSi !== undefined) revisarCondicion(bloque.visibleSi, ruta + '.visibleSi', informar)
  if (!Array.isArray(bloque.campos) || bloque.campos.length === 0) {
    informar(ruta + '.campos', 'Indica al menos un campo.')
  } else {
    bloque.campos.forEach((campo, indice) => revisarCampo(campo, ruta + '.campos.' + indice, catalogos, informar))
  }
}

function revisarRelaciones(especificacion: Especificacion, catalogos: Catalogos, informar: Informar) {
  const campos = new Map<string, { campo: Campo; bloque: Bloque }>()
  const bloques = new Set<string>()
  const grafo = new Map<string, Set<string>>()

  for (const bloque of especificacion.bloques) {
    if (bloques.has(bloque.id)) informar(bloque.id, 'Identificador de sección duplicado.')
    bloques.add(bloque.id)
    for (const campo of bloque.campos) {
      if (campos.has(campo.id)) informar(bloque.id + '.' + campo.id, 'Identificador de campo duplicado.')
      campos.set(campo.id, { campo, bloque })
      const valor = campo.predeterminado
      if (campo.obligatorio && (campo.deshabilitado || campo.tipo === 'solo_lectura') && !informado(valor)) {
        informar(bloque.id + '.' + campo.id, 'Un campo obligatorio sin edición necesita un valor predeterminado.')
      }
      if (informado(valor)) {
        const falla = validarValor(campo, valor, catalogos)
        if (falla) informar(bloque.id + '.' + campo.id + '.predeterminado', falla.mensaje)
      }
    }
  }

  function referencias(condicion: Condicion | undefined, ruta: string, fila?: Bloque): string[] {
    if (!condicion) return []
    if ('condiciones' in condicion) return condicion.condiciones.flatMap((hija) => referencias(hija, ruta, fila))
    const { ambito, campo } = condicion.referencia
    const destino = campos.get(campo)
    const ambitoValido = destino && (ambito === 'registro' ? destino.bloque.tipo === 'seccion' : destino.bloque === fila)
    if (!ambitoValido || !destino) {
      informar(ruta, 'La referencia al campo ' + campo + ' no existe en el ámbito indicado.')
      return []
    }
    const tipo = destino.campo.tipo
    if (condicion.operador !== 'existe') {
      const numerico = tipo === 'decimal' || tipo === 'entero'
      const compatible = condicion.operador === 'mayor' || condicion.operador === 'menor'
        ? numerico || tipo === 'solo_lectura'
        : condicion.operador === 'contiene'
          ? ['texto', 'texto_largo', 'selector', 'selector_multiple', 'solo_lectura'].includes(tipo)
          : tipo === 'solo_lectura' || (tipo !== 'selector_multiple' &&
            typeof condicion.valor === (numerico ? 'number' : tipo === 'casilla' ? 'boolean' : 'string'))
      if (!compatible) informar(ruta, 'El operador o el valor no es compatible con el campo ' + campo + '.')
    }
    return ['campo:' + campo]
  }

  for (const bloque of especificacion.bloques) {
    const nodoBloque = 'seccion:' + bloque.id
    grafo.set(nodoBloque, new Set(referencias(bloque.visibleSi, bloque.id + '.visibleSi')))
    for (const campo of bloque.campos) {
      const ruta = bloque.id + '.' + campo.id
      const fila = bloque.tipo === 'seccion' ? undefined : bloque
      grafo.set('campo:' + campo.id, new Set([nodoBloque, ...referencias(campo.visibleSi, ruta + '.visibleSi', fila)]))
      for (const regla of campo.reglas ?? []) {
        referencias(regla.cuando, ruta + '.reglas.cuando', fila)
        referencias(regla.cumplir, ruta + '.reglas.cumplir', fila)
      }
    }
  }

  const dependientes = new Map<string, string[]>()
  const disponibles: string[] = []
  for (const [nodo, requisitos] of grafo) {
    if (!requisitos.size) disponibles.push(nodo)
    for (const requisito of requisitos) {
      const lista = dependientes.get(requisito) ?? []
      lista.push(nodo)
      dependientes.set(requisito, lista)
    }
  }
  for (const disponible of disponibles) {
    for (const dependiente of dependientes.get(disponible) ?? []) {
      const requisitos = grafo.get(dependiente)
      if (requisitos?.delete(disponible) && !requisitos.size) disponibles.push(dependiente)
    }
  }
  const pendiente = [...grafo].find(([, requisitos]) => requisitos.size)
  if (pendiente) informar(pendiente[0], 'Existe una dependencia circular en la visibilidad.')
}

export function validarEspecificacion(entrada: unknown, catalogos: Catalogos = {}): ResultadoEsquema {
  const problemas: ProblemaEsquema[] = []
  const informar: Informar = (ruta, mensaje) => { problemas.push({ ruta, mensaje }) }
  let datos = entrada
  if (typeof entrada === 'string') {
    try {
      datos = JSON.parse(entrada)
    } catch {
      return { valido: false, problemas: [{ ruta: '$', mensaje: 'El JSON de la especificación no es válido.' }] }
    }
  }
  if (!esObjeto(datos)) return { valido: false, problemas: [{ ruta: '$', mensaje: 'Se esperaba una especificación.' }] }
  if (datos.versionEsquema !== 1) informar('versionEsquema', 'Versión de esquema no soportada.')
  const plantilla = datos.plantilla
  if (!esObjeto(plantilla)) {
    informar('plantilla', 'Faltan los metadatos de la plantilla.')
  } else {
    if (!identificador(plantilla.idInterno)) informar('plantilla.idInterno', 'Identificador interno inválido.')
    for (const clave of ['nombre', 'descripcion', 'categoria']) {
      if (!texto(plantilla[clave])) informar('plantilla.' + clave, 'Se requiere un texto.')
    }
    for (const clave of ['codigoDocumental', 'versionDocumental']) {
      if (plantilla[clave] != null && !texto(plantilla[clave])) informar('plantilla.' + clave, 'Se esperaba un texto.')
    }
    if (plantilla.metadatosDocumentales !== undefined) {
      const metadatos = plantilla.metadatosDocumentales
      const ruta = 'plantilla.metadatosDocumentales'
      if (!esObjeto(metadatos)) {
        informar(ruta, 'Se esperaban metadatos documentales.')
      } else {
        if (!texto(metadatos.referenciaProvisional)) {
          informar(ruta + '.referenciaProvisional', 'Indica una referencia provisional.')
        }
        const fecha = metadatos.fechaAprobacion
        if (fecha !== null && (typeof fecha !== 'string' || !fechaValida(fecha))) {
          informar(ruta + '.fechaAprobacion', 'Indica una fecha válida o un valor nulo si está pendiente.')
        }
      }
    }
    if (!natural(plantilla.versionEspecificacion) || plantilla.versionEspecificacion === 0) {
      informar('plantilla.versionEspecificacion', 'La versión de especificación debe ser un entero positivo.')
    }
    if (typeof plantilla.estado !== 'string' || !estados.has(plantilla.estado)) informar('plantilla.estado', 'Estado de plantilla desconocido.')
  }
  if (!Array.isArray(datos.bloques) || !datos.bloques.length) {
    informar('bloques', 'La especificación necesita al menos una sección.')
  } else {
    datos.bloques.forEach((bloque, indice) => revisarBloque(bloque, 'bloques.' + indice, catalogos, informar))
  }
  if (problemas.length) return { valido: false, problemas }

  const especificacion = datos as unknown as Especificacion
  revisarRelaciones(especificacion, catalogos, informar)
  return problemas.length ? { valido: false, problemas } : { valido: true, especificacion }
}
