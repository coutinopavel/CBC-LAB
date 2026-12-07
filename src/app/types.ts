export const sites = ['Puerto Vallarta', 'ITESO', 'Periférico', 'Tijuana'] as const

export type SiteName = (typeof sites)[number]

export const defaultSite: SiteName = sites[0]

export function isSiteName(value: string): value is SiteName {
  return sites.some((site) => site === value)
}

export interface AppOutletContext {
  selectedSite: SiteName
}
