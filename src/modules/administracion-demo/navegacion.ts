import { Building2, ClipboardCheck, Gauge, Settings, Shield, Stethoscope, Users, BriefcaseBusiness } from 'lucide-react'
import type { NavigationGroup } from '../../app/config/navigation.ts'

export const rutaAdministrativa = '/administracion'
export const rutaUsuarios = rutaAdministrativa + '/usuarios'

export const navegacionAdministrativa: NavigationGroup[] = [
  {
    label: 'General',
    items: [{ id: 'admin-general', label: 'Vista general administrativa', path: rutaAdministrativa, description: '', icon: Gauge }],
  },
  {
    label: 'Administración',
    items: [
      { id: 'admin-usuarios', label: 'Usuarios internos', path: rutaUsuarios, description: 'Consulta las cuentas de prueba.', icon: Users },
      { id: 'admin-perfiles', label: 'Perfiles laborales', path: rutaAdministrativa + '/perfiles', description: 'Explora los puestos confirmados y propuestos.', icon: BriefcaseBusiness },
      { id: 'admin-permisos', label: 'Roles y permisos', path: rutaAdministrativa + '/permisos', description: 'Configura la visibilidad por cuenta.', icon: Shield },
      { id: 'admin-sedes', label: 'Sedes y áreas', path: rutaAdministrativa + '/sedes', description: 'Consulta las cuentas y perfiles por sede.', icon: Building2 },
      { id: 'admin-medicos', label: 'Médicos externos', path: rutaAdministrativa + '/medicos', description: 'Identifica la cuenta ficticia del portal médico.', icon: Stethoscope },
    ],
  },
  {
    label: 'Control',
    items: [
      { id: 'admin-auditoria', label: 'Auditoría', path: rutaAdministrativa + '/auditoria', description: 'Auditoría persistente pendiente.', icon: ClipboardCheck },
      { id: 'admin-configuracion', label: 'Configuración', path: rutaAdministrativa + '/configuracion', description: 'Consulta el alcance de la demostración.', icon: Settings },
    ],
  },
]

export const seccionesAdministrativas = navegacionAdministrativa.flatMap(({ items }) => items)
