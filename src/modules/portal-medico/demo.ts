export const cuentaMedicaDemo = {
  correo: 'medico@ejemplo.test',
  cedula: 'DEMO-000001',
  clave: 'medico-demo',
  nombre: 'Profesional de demostración',
}

export const catalogoDemo = [
  { id: 'A', nombre: 'Artículo de demostración A' },
  { id: 'B', nombre: 'Artículo de demostración B' },
] as const

export interface PedidoDemo {
  folio: string
  articulo: (typeof catalogoDemo)[number]['id']
  cantidad: number
  estado: 'borrador' | 'enviado'
}

export function esIngresoMedicoDemo(identificador: string, clave: string) {
  const id = identificador.trim().toLowerCase()
  return clave === cuentaMedicaDemo.clave &&
    (id === cuentaMedicaDemo.correo || id === cuentaMedicaDemo.cedula.toLowerCase())
}

export function prepararPedido(articulo: string, cantidad: string) {
  const item = catalogoDemo.find(({ id }) => id === articulo)
  const unidades = Number(cantidad)
  if (!item || !Number.isSafeInteger(unidades) || unidades < 1 || unidades > 99) return undefined
  return { articulo: item.id, cantidad: unidades }
}
