import type { Condicion, Referencia, Valor } from './modelo.ts'
import { informado } from './valores.ts'

export function evaluar(
  condicion: Condicion | undefined,
  leer: (referencia: Referencia) => Valor | undefined,
): boolean {
  if (!condicion) return true
  switch (condicion.operador) {
    case 'y': return condicion.condiciones.every((hija) => evaluar(hija, leer))
    case 'o': return condicion.condiciones.some((hija) => evaluar(hija, leer))
  }
  const valor = leer(condicion.referencia)
  if (condicion.operador === 'existe') return informado(valor)
  if (!informado(valor)) return false
  switch (condicion.operador) {
    case 'igual': return valor === condicion.valor
    case 'diferente': return valor !== condicion.valor
    case 'mayor': return typeof valor === 'number' && typeof condicion.valor === 'number' && valor > condicion.valor
    case 'menor': return typeof valor === 'number' && typeof condicion.valor === 'number' && valor < condicion.valor
    case 'contiene':
      return typeof condicion.valor === 'string' && (
        (typeof valor === 'string' && valor.includes(condicion.valor)) ||
        (Array.isArray(valor) && valor.includes(condicion.valor))
      )
  }
}
