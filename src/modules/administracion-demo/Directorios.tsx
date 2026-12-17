import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader.tsx'
import { perfilesDemo, perfilesOperativos, type PerfilDemo, type PreferenciasVisibilidad } from '../../app/acceso/perfilesDemo.ts'
import { moduleNavigationItems } from '../../app/config/navigation.ts'
import { sites } from '../../app/types.ts'
import { catalogoPuestos, normalizarBusqueda, puestoDeCuenta } from './catalogo.ts'
import { rutaAdministrativa, rutaUsuarios } from './navegacion.ts'

const accesoDemo = 'Acceso de prueba habilitado'
const categorias = [...new Set(catalogoPuestos.map(({ categoria }) => categoria))]

function modulos(cuenta: PerfilDemo, preferencias: PreferenciasVisibilidad) {
  return cuenta.administrador ? cuenta.modulos : preferencias[cuenta.id] ?? cuenta.modulos
}

function estadoVisibilidad(cuenta: PerfilDemo, preferencias: PreferenciasVisibilidad) {
  if (cuenta.administrador) return 'Visibilidad completa'
  return modulos(cuenta, preferencias).length ? 'Módulos habilitados' : 'Sin módulos asignados'
}

function EstadoVacio({ texto }: { texto: string }) {
  return <p className="admin-nota" role="status">{texto}</p>
}

export function UsuariosDemo({ preferencias }: { preferencias: PreferenciasVisibilidad }) {
  const [busqueda, setBusqueda] = useState('')
  const [perfil, setPerfil] = useState('')
  const [sede, setSede] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const cuentas = perfilesDemo.filter((cuenta) => {
    const puesto = puestoDeCuenta(cuenta.id)
    return normalizarBusqueda(`${cuenta.id} ${cuenta.nombre} ${puesto?.nombre ?? ''}`).includes(normalizarBusqueda(busqueda))
      && (!perfil || (puesto?.id ?? 'sin-puesto') === perfil)
      && (!sede || (cuenta.administrador ? 'todas' : cuenta.sede) === sede)
      && (!filtroEstado || estadoVisibilidad(cuenta, preferencias) === filtroEstado)
  })

  return (
    <div className="admin-pagina">
      <PageHeader title="Usuarios internos" description="Consulta las cuentas de prueba, su acceso y los módulos visibles." />
      <div className="panel admin-filtros">
        <label>Buscar usuario<input type="search" placeholder="Nombre o ID" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
        <label>Perfil laboral<select value={perfil} onChange={(e) => setPerfil(e.target.value)}>
          <option value="">Todos los perfiles</option><option value="sin-puesto">Sin puesto asignado</option>
          {perfilesOperativos.map((cuenta) => {
            const puesto = puestoDeCuenta(cuenta.id)
            return puesto && <option key={puesto.id} value={puesto.id}>{puesto.nombre}</option>
          })}
        </select></label>
        <label>Sede asignada<select value={sede} onChange={(e) => setSede(e.target.value)}>
          <option value="">Todas</option><option value="todas">Selector de todas las sedes</option>
          {sites.map((site) => <option key={site}>{site}</option>)}
        </select></label>
        <label>Visibilidad de módulos<select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
          <option value="">Todas las configuraciones</option>
          {['Visibilidad completa', 'Módulos habilitados', 'Sin módulos asignados'].map((valor) => <option key={valor}>{valor}</option>)}
        </select></label>
      </div>
      {cuentas.length ? (
        <div className="panel admin-tabla">
          <table role="table">
            <caption>{cuentas.length} {cuentas.length === 1 ? 'cuenta' : 'cuentas'}</caption>
            <thead role="rowgroup"><tr role="row">{['Cuenta', 'Perfil laboral', 'Rol de demo', 'Sede', 'Acceso y visibilidad', 'Acción'].map((label) => <th key={label} role="columnheader" scope="col">{label}</th>)}</tr></thead>
            <tbody role="rowgroup">
              {cuentas.map((cuenta) => (
                <tr key={cuenta.id} role="row">
                  <th role="rowheader" scope="row"><strong>{cuenta.nombre}</strong><small>{cuenta.id}</small></th>
                  <td role="cell" data-campo="Perfil">{puestoDeCuenta(cuenta.id)?.nombre ?? 'Sin puesto asignado'}</td>
                  <td role="cell" data-campo="Rol">{cuenta.administrador ? 'Superusuario' : 'Operativo'}</td>
                  <td role="cell" data-campo="Sede">{cuenta.administrador ? 'Selector de sedes' : cuenta.sede}</td>
                  <td role="cell" data-campo="Acceso">
                    <span className="status-badge status-badge--success">{accesoDemo}</span>
                    <small className="admin-estado-modulos">
                      {estadoVisibilidad(cuenta, preferencias)} · {modulos(cuenta, preferencias).length}
                    </small>
                  </td>
                  <td role="cell"><Link to={rutaUsuarios + '/' + cuenta.id} aria-label={'Ver detalle de ' + cuenta.id}>Ver detalle</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EstadoVacio texto="No hay cuentas que coincidan con los filtros." />}
    </div>
  )
}

export function DetalleUsuarioDemo({ preferencias }: { preferencias: PreferenciasVisibilidad }) {
  const { id } = useParams()
  const cuenta = perfilesDemo.find((item) => item.id === id)
  const detalles = cuenta && [
    ['Cuenta', cuenta.id],
    ['Perfil laboral', puestoDeCuenta(cuenta.id)?.nombre ?? 'Sin puesto asignado'],
    ['Rol de demostración', cuenta.administrador ? 'Superusuario' : 'Operativo'],
    ['Sede', cuenta.administrador ? 'Selector de las cuatro sedes' : cuenta.sede],
    ['Área', 'Sin área definida'],
    ['Acceso', accesoDemo],
    ['Visibilidad de módulos', estadoVisibilidad(cuenta, preferencias)],
  ]
  return (
    <div className="admin-pagina">
      <Link className="admin-accion" to={rutaUsuarios}>Volver a Usuarios internos</Link>
      <PageHeader title={cuenta?.nombre ?? 'Cuenta no encontrada'} description="Datos y acceso visual de la cuenta de prueba." />
      {cuenta && detalles && (
        <>
          <dl className="panel admin-panel admin-detalle">
            {detalles.map(([etiqueta, valor]) => <div key={etiqueta}><dt>{etiqueta}</dt><dd>{valor}</dd></div>)}
          </dl>
          <section className="panel admin-panel">
            <h2>Módulos visibles</h2>
            <p className="page-description">Dashboard está disponible como parte de la navegación.</p>
            <ul className="admin-etiquetas">{moduleNavigationItems.filter(({ id }) => modulos(cuenta, preferencias).includes(id)).map(({ id, label }) => <li key={id}>{label}</li>)}</ul>
            {!cuenta.administrador && <Link to={rutaAdministrativa + '/permisos?usuario=' + cuenta.id}>Editar visibilidad de la cuenta</Link>}
          </section>
        </>
      )}
    </div>
  )
}

export function PerfilesLaboralesDemo() {
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState('')
  const [clasificacion, setClasificacion] = useState('')
  const visibles = catalogoPuestos.filter((puesto) =>
    normalizarBusqueda(puesto.nombre).includes(normalizarBusqueda(busqueda))
    && (!categoria || categoria === puesto.categoria)
    && (!clasificacion || (puesto.confirmado ? 'confirmado' : 'propuesto') === clasificacion),
  )

  return (
    <div className="admin-pagina">
      <PageHeader title="Perfiles laborales" description="38 perfiles · 8 puestos confirmados y 30 perfiles propuestos. El catálogo es independiente de las cuentas y sus permisos." />
      <div className="panel admin-filtros">
        <label>Buscar perfil<input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
        <label>Categoría<select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Todas las categorías</option>
          {categorias.map((item) => <option key={item}>{item}</option>)}
        </select></label>
        <label>Clasificación<select value={clasificacion} onChange={(e) => setClasificacion(e.target.value)}>
          <option value="">Todas</option><option value="confirmado">Confirmado</option><option value="propuesto">Propuesto</option>
        </select></label>
      </div>
      {visibles.length ? (
        <div className="panel admin-tabla">
          <table role="table">
            <caption>{visibles.length} {visibles.length === 1 ? 'perfil' : 'perfiles'}</caption>
            <thead role="rowgroup"><tr role="row">{['Perfil', 'Categoría', 'Clasificación', 'Sedes'].map((label) => <th key={label} role="columnheader" scope="col">{label}</th>)}</tr></thead>
            <tbody role="rowgroup">
              {visibles.map((puesto) => (
                <tr role="row" key={puesto.id}>
                  <th role="rowheader" scope="row">{puesto.nombre}</th>
                  <td role="cell" data-campo="Categoría">{puesto.categoria}</td>
                  <td role="cell" data-campo="Clasificación"><span className={'status-badge ' + (puesto.confirmado ? 'status-badge--success' : 'status-badge--neutral')}>{puesto.confirmado ? 'Confirmado' : 'Propuesto'}</span></td>
                  <td role="cell" data-campo="Sedes">{puesto.externo ? 'Portal externo' : puesto.sedesConfirmadas?.join(' y ') ?? 'Distribución pendiente'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EstadoVacio texto="No hay perfiles que coincidan con los filtros." />}
    </div>
  )
}

export function SedesDemo() {
  return (
    <div className="admin-pagina">
      <PageHeader title="Sedes y áreas" description="Cuentas de prueba por sede y disponibilidad confirmada de puestos." />
      <div className="admin-tarjetas">
        {sites.map((sede) => {
          const cuentas = perfilesOperativos.filter((cuenta) => cuenta.sede === sede)
          const puestos = catalogoPuestos.filter(({ sedesConfirmadas }) => sedesConfirmadas?.includes(sede))
          return (
            <section className="panel admin-panel" key={sede}>
              <h2>{sede}</h2>
              <ul className="admin-etiquetas">{cuentas.map((cuenta) => <li key={cuenta.id}>
                <Link to={rutaUsuarios + '/' + cuenta.id}>{cuenta.nombre} · {puestoDeCuenta(cuenta.id)?.nombre}</Link>
              </li>)}</ul>
              {puestos.map((puesto) => <p key={puesto.id} className="admin-nota">Puesto confirmado para esta sede · {puesto.nombre}</p>)}
              <p className="page-description">Áreas institucionales pendientes de confirmación.</p>
            </section>
          )
        })}
      </div>
    </div>
  )
}
