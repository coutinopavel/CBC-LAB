import type { Campo, Catalogos, ProblemaCaptura, Valor } from './modelo.ts'
import { opcionesDe } from './modelo.ts'

export function esNumero(campo: Campo): campo is Extract<Campo, { tipo: 'entero' | 'decimal' }> {
  return campo.tipo === 'entero' || campo.tipo === 'decimal'
}

export function informado(valor: Valor | undefined): boolean {
  if (valor == null) return false
  if (typeof valor === 'string') return valor.trim().length > 0
  return !Array.isArray(valor) || valor.length > 0
}

export function normalizar(campo: Campo, valor: Valor | undefined): Valor | undefined {
  if (!esNumero(campo) || typeof valor !== 'string' || !informado(valor)) return valor
  const numero = valor.trim().replace(',', '.')
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(numero)) return valor
  return Number(numero)
}

export function fechaValida(valor: string) {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(valor) || valor.startsWith('0000')) return false
  const fecha = new Date(valor + 'T00:00:00Z')
  return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor
}

type FallaCampo = Pick<ProblemaCaptura, 'codigo' | 'mensaje'>

export function validarValor(
  campo: Campo,
  valor: Valor | undefined,
  catalogos: Catalogos,
): FallaCampo | undefined {
  function falla(codigo: 'obligatorio' | 'tipo' | 'limite' | 'opcion', mensaje: string): FallaCampo {
    return { codigo, mensaje: campo.fallas?.[codigo] ?? mensaje }
  }

  if (Array.isArray(valor) && campo.tipo !== 'selector_multiple') return falla('tipo', 'El campo requiere un valor individual.')
  if (typeof valor === 'string' && (campo.tipo === 'casilla' || campo.tipo === 'selector_multiple')) {
    return falla('tipo', 'El valor no corresponde a este control.')
  }
  if (!informado(valor)) {
    if (campo.obligatorio && !campo.deshabilitado) return falla('obligatorio', 'Completa este campo.')
    return undefined
  }

  if (esNumero(campo)) {
    if (typeof valor !== 'number' || !Number.isFinite(valor)) return falla('tipo', 'Escribe un número válido.')
    if (campo.tipo === 'entero' && !Number.isSafeInteger(valor)) return falla('tipo', 'Escribe un número entero válido.')
    if (campo.minimo !== undefined && valor < campo.minimo) return falla('limite', 'El valor mínimo es ' + campo.minimo + '.')
    if (campo.maximo !== undefined && valor > campo.maximo) return falla('limite', 'El valor máximo es ' + campo.maximo + '.')
  }

  if (campo.tipo === 'texto' || campo.tipo === 'texto_largo') {
    if (typeof valor !== 'string') return falla('tipo', 'Escribe un texto válido.')
    const longitud = [...valor].length
    if (campo.longitudMinima !== undefined && longitud < campo.longitudMinima) {
      return falla('limite', 'Escribe al menos ' + campo.longitudMinima + ' caracteres.')
    }
    if (campo.longitudMaxima !== undefined && longitud > campo.longitudMaxima) {
      return falla('limite', 'Escribe como máximo ' + campo.longitudMaxima + ' caracteres.')
    }
  }

  if (campo.tipo === 'fecha' && (typeof valor !== 'string' || !fechaValida(valor))) {
    return falla('tipo', 'Indica una fecha válida.')
  }
  if (campo.tipo === 'hora' && (typeof valor !== 'string' || !/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(valor))) {
    return falla('tipo', 'Indica una hora válida.')
  }
  if (campo.tipo === 'casilla' && typeof valor !== 'boolean') return falla('tipo', 'Indica si se marcó la casilla.')
  if (campo.tipo === 'selector' || campo.tipo === 'selector_multiple') {
    const opciones = opcionesDe(campo, catalogos)
    const existe = (id: unknown) => opciones.some((opcion) => opcion.id === id)
    const valido = campo.tipo === 'selector'
      ? typeof valor === 'string' && existe(valor)
      : Array.isArray(valor) && new Set(valor).size === valor.length && valor.every(existe)
    if (!valido) return falla('opcion', 'Selecciona una opción disponible.')
  }
  if (campo.tipo === 'solo_lectura' && (Array.isArray(valor) || (typeof valor === 'number' && !Number.isFinite(valor)))) {
    return falla('tipo', 'El valor informativo debe ser escalar.')
  }
  return undefined
}
