import { moduleNavigationItems } from '../config/navigation.ts'
import { defaultSite, type SiteName } from '../types.ts'

export interface PerfilDemo {
  id: string
  nombre: string
  iniciales: string
  sede: SiteName
  administrador?: true
  modulos: readonly string[]
}

const modulos = new Set(moduleNavigationItems.map(({ id }) => id))
export const claveDemo = '0001'

export const administradorDemo: PerfilDemo = {
  id: 'ID-S-001', nombre: 'Superusuario', iniciales: 'SU', sede: defaultSite, administrador: true,
  modulos: [...modulos],
}

export const perfilesOperativos: readonly PerfilDemo[] = [
  { id: 'ID-V-001', nombre: 'Ventas', iniciales: 'VE', sede: 'Sede 1', modulos: ['ventas', 'ordenes', 'distribucion'] },
  { id: 'ID-D-001', nombre: 'Dosificación', iniciales: 'DO', sede: 'Sede 3', modulos: ['ordenes', 'inventario', 'formatos', 'calidad'] },
  { id: 'ID-C-001', nombre: 'Cultivo celular', iniciales: 'CU', sede: 'Sede 2', modulos: ['cultivo-celular', 'equipos', 'monitoreo-ambiental', 'formatos'] },
  { id: 'ID-Q-001', nombre: 'Calidad', iniciales: 'CA', sede: 'Sede 4', modulos: ['calidad', 'formatos', 'incidencias', 'documentacion'] },
  { id: 'ID-I-001', nombre: 'Inventario', iniciales: 'IN', sede: 'Sede 3', modulos: ['inventario', 'ordenes', 'empaque', 'traslados'] },
]

export const perfilesDemo = [administradorDemo, ...perfilesOperativos]

export function autenticarDemo(id: string, clave: string) {
  return clave === claveDemo ? perfilesDemo.find((perfil) => perfil.id === id.trim().toUpperCase()) : undefined
}

export type PreferenciasVisibilidad = Partial<Record<string, readonly string[]>>
const clavePreferencias = 'cbc-lab:visibilidad-demo:v1'

export function normalizarModulos(ids: readonly unknown[]) {
  return [...new Set(ids.filter((id): id is string =>
    typeof id === 'string' && id !== 'administracion' && modulos.has(id),
  ))]
}

export function leerPreferencias(): PreferenciasVisibilidad {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(clavePreferencias) ?? '{}')
    if (!raw || typeof raw !== 'object') return {}
    return Object.fromEntries(perfilesOperativos.flatMap(({ id }) => {
      const valor: unknown = (raw as Record<string, unknown>)[id]
      return Array.isArray(valor) ? [[id, normalizarModulos(valor)]] : []
    }))
  } catch {
    return {}
  }
}

export function guardarPreferencias(preferencias: PreferenciasVisibilidad) {
  try {
    localStorage.setItem(clavePreferencias, JSON.stringify(preferencias))
    return true
  } catch {
    return false
  }
}
