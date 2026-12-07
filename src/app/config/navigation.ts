import { matchPath } from 'react-router-dom'
import {
  Archive,
  BookOpenText,
  Boxes,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ClipboardCheck,
  ClipboardList,
  Container,
  Dna,
  FileSpreadsheet,
  FlaskConical,
  GraduationCap,
  HandCoins,
  HeartPulse,
  Microscope,
  PackageCheck,
  PackageOpen,
  Route,
  ShieldCheck,
  Snowflake,
  Sprout,
  ThermometerSun,
  Truck,
  type LucideIcon,
} from 'lucide-react'

export interface NavigationItem {
  id: string
  label: string
  description: string
  path: string
  icon: LucideIcon
}

export interface NavigationGroup {
  label: string
  items: NavigationItem[]
}

export const dashboardNavigationItem: NavigationItem = {
  id: 'dashboard',
  label: 'Dashboard',
  description: 'Vista general del prototipo CBC-LAB.',
  path: '/',
  icon: ChartNoAxesCombined,
}

type ModuleItem = Omit<NavigationItem, 'path'>

function moduleGroup(label: string, items: ModuleItem[]): NavigationGroup {
  return {
    label,
    items: items.map((item) => ({ ...item, path: `/modulos/${item.id}` })),
  }
}

export const sidebarId = 'navegacion-principal'

export const navigationGroups: NavigationGroup[] = [
  {
    label: 'General',
    items: [dashboardNavigationItem],
  },
  moduleGroup('Operaciones de laboratorio', [
    { id: 'formatos', label: 'Formatos CBC-LAB', description: 'Espacio previsto para formatos digitales configurables.', icon: FileSpreadsheet },
    { id: 'cultivo-celular', label: 'Cultivo celular', description: 'Área futura para la organización visual de procesos de cultivo celular.', icon: Sprout },
    { id: 'exosomas', label: 'Exosomas', description: 'Área reservada para futuras funciones relacionadas con exosomas.', icon: Dna },
    { id: 'aislamiento-cordon', label: 'Aislamiento de cordón', description: 'Espacio reservado para futuras funciones de aislamiento de cordón.', icon: HeartPulse },
    { id: 'aislamiento-placentario', label: 'Aislamiento placentario', description: 'Espacio reservado para futuras funciones de aislamiento placentario.', icon: Microscope },
    { id: 'criopreservacion', label: 'Criopreservación', description: 'Área futura para la organización de información de criopreservación.', icon: Snowflake },
  ]),
  moduleGroup('Control y recursos', [
    { id: 'inventario', label: 'Inventario', description: 'Espacio previsto para la gestión futura de existencias y materiales.', icon: Boxes },
    { id: 'equipos', label: 'Equipos', description: 'Área futura para el registro y seguimiento de equipos.', icon: FlaskConical },
    { id: 'monitoreo-ambiental', label: 'Monitoreo ambiental', description: 'Área reservada para futuras vistas de monitoreo ambiental.', icon: ThermometerSun },
    { id: 'calidad', label: 'Calidad', description: 'Espacio previsto para la futura gestión de calidad.', icon: ShieldCheck },
    { id: 'incidencias', label: 'Incidencias', description: 'Área futura para el registro y seguimiento de incidencias.', icon: ClipboardCheck },
    { id: 'capacitacion', label: 'Capacitación', description: 'Espacio previsto para contenidos y seguimiento de capacitación.', icon: GraduationCap },
  ]),
  moduleGroup('Administración y logística', [
    { id: 'ordenes', label: 'Órdenes', description: 'Área futura para la consulta y gestión de órdenes.', icon: ClipboardList },
    { id: 'administracion', label: 'Administración', description: 'Espacio reservado para futuras herramientas administrativas.', icon: BriefcaseBusiness },
    { id: 'ventas', label: 'Ventas', description: 'Área futura para funciones comerciales y de seguimiento.', icon: HandCoins },
    { id: 'empaque', label: 'Empaque', description: 'Espacio previsto para la gestión futura de empaque.', icon: PackageCheck },
    { id: 'traslados', label: 'Traslados', description: 'Área futura para la coordinación visual de traslados.', icon: Route },
    { id: 'distribucion', label: 'Distribución', description: 'Espacio reservado para futuras funciones de distribución.', icon: Truck },
  ]),
  moduleGroup('Documentación', [
    { id: 'documentacion', label: 'Documentación', description: 'Área futura para organizar y consultar documentación.', icon: BookOpenText },
  ]),
]

export const moduleNavigationItems = navigationGroups
  .flatMap((group) => group.items)
  .filter((item) => item.id !== 'dashboard')

export function findNavigationItemByPath(pathname: string) {
  return navigationGroups
    .flatMap((group) => group.items)
    .find((item) => matchPath(item.path, pathname))
}

export const utilityIcons = {
  archive: Archive,
  container: Container,
  packageOpen: PackageOpen,
}
