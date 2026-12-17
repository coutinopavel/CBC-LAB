import type { PerfilDemo } from './acceso/perfilesDemo.ts'

export const sites = ['Sede 1', 'Sede 2', 'Sede 3', 'Sede 4'] as const

export type SiteName = (typeof sites)[number]

export const siteIds: Record<SiteName, string> = {
  'Sede 1': 'puerto-vallarta',
  'Sede 2': 'iteso',
  'Sede 3': 'periferico',
  'Sede 4': 'tijuana',
}

export const defaultSite: SiteName = sites[0]

export function isSiteName(value: string): value is SiteName {
  return sites.some((site) => site === value)
}

export interface AppOutletContext {
  perfil: PerfilDemo
  modulosVisibles: readonly string[]
  selectedSite: SiteName
  registrarConfirmacionSede: (confirmar: (accion: 'sede' | 'salida') => boolean) => () => void
}
