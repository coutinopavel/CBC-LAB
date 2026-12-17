import type { SiteName } from '../../app/types.ts'

export interface PuestoDemo {
  id: string
  nombre: string
  categoria: string
  confirmado?: true
  externo?: true
  sedesConfirmadas?: readonly SiteName[]
}

export const catalogoPuestos: readonly PuestoDemo[] = [
  { id: 'dir-general', nombre: 'Director General', categoria: 'Dirección y supervisión' },
  { id: 'dir-laboratorio', nombre: 'Director de Laboratorio', categoria: 'Dirección y supervisión' },
  { id: 'responsable-sanitario', nombre: 'Responsable Sanitario', categoria: 'Dirección y supervisión' },
  { id: 'coord-laboratorio', nombre: 'Coordinador de Laboratorio', categoria: 'Dirección y supervisión' },
  { id: 'supervisor-dosificacion', nombre: 'Supervisor de Dosificación', categoria: 'Dirección y supervisión' },
  { id: 'supervisor-bioproceso', nombre: 'Supervisor de Bioproceso', categoria: 'Dirección y supervisión' },
  { id: 'aux-dosificacion', nombre: 'Auxiliar de Dosificación', categoria: 'Laboratorio y bioprocesos', confirmado: true },
  { id: 'aux-cultivo', nombre: 'Auxiliar de Bioproceso (Cultivo)', categoria: 'Laboratorio y bioprocesos', confirmado: true },
  { id: 'analista-aislamiento', nombre: 'Analista de Bioproceso (Aislamiento)', categoria: 'Laboratorio y bioprocesos', confirmado: true },
  { id: 'tecnico-laboratorio', nombre: 'Técnico de Laboratorio', categoria: 'Laboratorio y bioprocesos', confirmado: true },
  { id: 'analista-microbiologia', nombre: 'Analista de Microbiología', categoria: 'Laboratorio y bioprocesos' },
  { id: 'aux-microbiologia', nombre: 'Auxiliar de Microbiología', categoria: 'Laboratorio y bioprocesos' },
  { id: 'analista-criopreservacion', nombre: 'Analista de Criopreservación', categoria: 'Laboratorio y bioprocesos' },
  { id: 'aux-criopreservacion', nombre: 'Auxiliar de Criopreservación', categoria: 'Laboratorio y bioprocesos' },
  { id: 'analista-exosomas', nombre: 'Analista de Exosomas', categoria: 'Laboratorio y bioprocesos' },
  { id: 'aux-produccion', nombre: 'Auxiliar de Producción', categoria: 'Laboratorio y bioprocesos' },
  { id: 'investigador-biotecnologia', nombre: 'Investigador de Biotecnología', categoria: 'Laboratorio y bioprocesos' },
  { id: 'analista-calidad', nombre: 'Analista de Control de Calidad', categoria: 'Calidad y regulación' },
  { id: 'aseguramiento-calidad', nombre: 'Responsable de Aseguramiento de Calidad', categoria: 'Calidad y regulación' },
  { id: 'bioseguridad', nombre: 'Responsable de Bioseguridad', categoria: 'Calidad y regulación' },
  { id: 'documentacion', nombre: 'Responsable de Documentación', categoria: 'Calidad y regulación' },
  { id: 'regulatorio', nombre: 'Responsable de Asuntos Regulatorios', categoria: 'Calidad y regulación' },
  { id: 'analista-validacion', nombre: 'Analista de Validación', categoria: 'Calidad y regulación' },
  { id: 'auditor-interno', nombre: 'Auditor Interno', categoria: 'Calidad y regulación' },
  { id: 'auditor-externo', nombre: 'Auditor Externo', categoria: 'Calidad y regulación' },
  { id: 'administracion', nombre: 'Administración', categoria: 'Administración y ventas', confirmado: true },
  { id: 'ventas', nombre: 'Ventas', categoria: 'Administración y ventas', confirmado: true },
  { id: 'compras', nombre: 'Responsable de Compras', categoria: 'Administración y ventas' },
  { id: 'empaque', nombre: 'Empaque', categoria: 'Inventario y logística', confirmado: true },
  { id: 'chofer', nombre: 'Chofer de Entregas', categoria: 'Inventario y logística', confirmado: true, sedesConfirmadas: ['Sede 3', 'Sede 2'] },
  { id: 'inventario', nombre: 'Responsable de Inventario', categoria: 'Inventario y logística' },
  { id: 'aux-almacen', nombre: 'Auxiliar de Almacén', categoria: 'Inventario y logística' },
  { id: 'coord-logistica', nombre: 'Coordinador de Logística', categoria: 'Inventario y logística' },
  { id: 'mantenimiento', nombre: 'Responsable de Mantenimiento', categoria: 'Servicios y soporte' },
  { id: 'limpieza', nombre: 'Personal de Limpieza y Sanitización', categoria: 'Servicios y soporte' },
  { id: 'sistemas', nombre: 'Administrador de Sistemas', categoria: 'Servicios y soporte' },
  { id: 'practicante', nombre: 'Practicante o Becario', categoria: 'Servicios y soporte' },
  { id: 'medico-externo', nombre: 'Médico Externo', categoria: 'Usuarios externos', externo: true },
]

const referenciaPuesto: Partial<Record<string, string>> = {
  'ID-V-001': 'ventas',
  'ID-D-001': 'aux-dosificacion',
  'ID-C-001': 'aux-cultivo',
  'ID-Q-001': 'analista-calidad',
  'ID-I-001': 'inventario',
}

export function puestoDeCuenta(id: string) {
  return catalogoPuestos.find((puesto) => puesto.id === referenciaPuesto[id])
}

export function normalizarBusqueda(texto: string) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim()
}
