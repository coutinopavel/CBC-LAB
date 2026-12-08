export const sites = ['Puerto Vallarta', 'ITESO', 'Periférico', 'Tijuana'] as const

export type SiteName = (typeof sites)[number]

export const siteIds: Record<SiteName, string> = {
  'Puerto Vallarta': 'puerto-vallarta',
  ITESO: 'iteso',
  Periférico: 'periferico',
  Tijuana: 'tijuana',
}

export const defaultSite: SiteName = sites[0]

export function isSiteName(value: string): value is SiteName {
  return sites.some((site) => site === value)
}

export interface AppOutletContext {
  selectedSite: SiteName
  registrarConfirmacionSede: (confirmar: () => boolean) => () => void
}
