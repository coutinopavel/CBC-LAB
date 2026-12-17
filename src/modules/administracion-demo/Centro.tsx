import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader.tsx'
import { perfilesDemo } from '../../app/acceso/perfilesDemo.ts'
import { sites } from '../../app/types.ts'
import { catalogoPuestos } from './catalogo.ts'
import { rutaAdministrativa, seccionesAdministrativas } from './navegacion.ts'
import { cuentaMedicaDemo } from '../portal-medico/demo.ts'
import './administracion.css'

export function EntradaAdministrativa() {
  return (
    <div className="admin-pagina">
      <PageHeader title="Administración" description="Abre el centro de superusuario para consultar cuentas, perfiles y visibilidad de módulos." />
      <Link className="button button--primary admin-accion" to={rutaAdministrativa}>Abrir centro administrativo <ArrowUpRight size={17} aria-hidden="true" /></Link>
    </div>
  )
}

export function VistaGeneralAdministrativa() {
  const confirmados = catalogoPuestos.filter(({ confirmado }) => confirmado).length
  return (
    <div className="admin-pagina">
      <PageHeader title="Vista general administrativa" description="Consulta la organización de la beta y administra la visibilidad de sus módulos." />
      <dl className="admin-indicadores">
        <div className="panel"><dt>Cuentas internas de prueba</dt><dd>{perfilesDemo.length}</dd></div>
        <div className="panel"><dt>Perfiles laborales</dt><dd>{catalogoPuestos.length}</dd><small>{confirmados} confirmados · {catalogoPuestos.length - confirmados} propuestos</small></div>
        <div className="panel"><dt>Sedes</dt><dd>{sites.length}</dd></div>
      </dl>
      <div className="admin-tarjetas">
        {seccionesAdministrativas.filter(({ id }) => id !== 'admin-general').map(({ id, label, path, description, icon: Icon }) => (
          <Link key={id} className="panel admin-tarjeta" to={path}>
            <span className="admin-tarjeta__icono"><Icon size={21} aria-hidden="true" /></span>
            <h2>{label}</h2>
            <p>{description}</p>
          </Link>
        ))}
      </div>
      <p className="admin-nota">Las configuraciones de este centro solo afectan la interfaz de demostración.</p>
    </div>
  )
}

export function MedicosExternosDemo() {
  return (
    <div className="admin-pagina">
      <PageHeader title="Médicos externos" description="Cuenta de prueba del portal independiente de médicos." />
      <section className="panel admin-panel" aria-label="Cuenta médica sintética">
        <h2>{cuentaMedicaDemo.nombre}</h2>
        <dl className="admin-detalle">
          <div><dt>Correo de prueba</dt><dd>{cuentaMedicaDemo.correo}</dd></div>
          <div><dt>Cédula sintética</dt><dd>{cuentaMedicaDemo.cedula}</dd></div>
          <div><dt>Tipo de cuenta</dt><dd>Médico Externo</dd></div>
          <div><dt>Estado</dt><dd>Cuenta de demostración</dd></div>
        </dl>
        <p className="page-description">La verificación de cédulas y la aprobación de cuentas están pendientes.</p>
        <Link to="/medicos">Abrir Portal para médicos</Link>
      </section>
    </div>
  )
}

export function ControlDemo({ auditoria }: { auditoria: boolean }) {
  return (
    <div className="admin-pagina">
      <PageHeader title={auditoria ? 'Auditoría' : 'Configuración'} description={auditoria
        ? 'La auditoría persistente está pendiente.'
        : 'Alcance de la configuración administrativa de la beta.'} />
      <section className="panel admin-panel">
        <h2>{auditoria ? 'Sin historial de auditoría' : 'Preferencias de la interfaz'}</h2>
        <p className="page-description">{auditoria
          ? 'Esta vista aparecerá cuando exista un registro de auditoría verificable.'
          : 'Los cambios de visibilidad se guardan en este navegador. Las opciones institucionales requieren una fase posterior.'}</p>
        {!auditoria && <Link to={rutaAdministrativa + '/permisos'}>Consultar visibilidad de módulos</Link>}
      </section>
    </div>
  )
}
