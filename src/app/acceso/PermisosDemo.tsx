import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader.tsx'
import { moduleNavigationItems, navigationGroups } from '../config/navigation.ts'
import { catalogoPuestos, normalizarBusqueda, puestoDeCuenta } from '../../modules/administracion-demo/catalogo.ts'
import { perfilesOperativos, type PerfilDemo, type PreferenciasVisibilidad } from './perfilesDemo.ts'

interface Props {
  preferencias: PreferenciasVisibilidad
  onGuardar: (id: string, modulos: readonly string[]) => boolean
}

export function PermisosDemo({ preferencias, onGuardar }: Props) {
  const [params] = useSearchParams()
  const [perfil, setPerfil] = useState('')
  const [edicion, setEdicion] = useState<readonly string[]>()
  const [usuario, setUsuario] = useState(() => params.get('usuario') ?? perfilesOperativos[0].id)
  const cuentas = perfilesOperativos.filter(({ id }) => !perfil || puestoDeCuenta(id)?.id === perfil)
  const cuenta = cuentas.find(({ id }) => id === usuario) ?? cuentas[0]
  const guardados = cuenta ? preferencias[cuenta.id] ?? cuenta.modulos : []
  const seleccion = edicion ?? guardados
  const cambios = moduleNavigationItems.filter(({ id }) => guardados.includes(id) !== seleccion.includes(id))

  function guardar(id: string, valores: readonly string[]) {
    const guardado = onGuardar(id, valores)
    setEdicion(undefined)
    return guardado
  }

  return (
    <div className="admin-pagina">
      <PageHeader title="Roles y permisos" description="Consulta y configura la visibilidad de módulos de una cuenta sintética." />
      <div className="panel admin-filtros">
        <label>Buscar por perfil laboral<select value={perfil} disabled={cambios.length > 0} onChange={(e) => { setPerfil(e.target.value); setEdicion(undefined) }}>
          <option value="">Todos los perfiles internos</option>
          {catalogoPuestos.filter(({ externo }) => !externo).map(({ id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
        </select></label>
        <label>Cuenta de prueba<select value={cuenta?.id ?? ''} disabled={cambios.length > 0 || !cuentas.length} onChange={(e) => { setUsuario(e.target.value); setEdicion(undefined) }}>
          {!cuentas.length && <option value="">Sin cuentas asociadas</option>}
          {cuentas.map(({ id, nombre }) => <option key={id} value={id}>{nombre} · {id}</option>)}
        </select></label>
      </div>
      {cuenta ? <EditorVisibilidad key={cuenta.id} cuenta={cuenta} guardados={guardados} edicion={seleccion}
        cambios={cambios} setEdicion={setEdicion} onGuardar={guardar} />
        : <p className="admin-nota" role="status">Este perfil del catálogo no tiene una cuenta de prueba asociada.</p>}
      <section className="panel admin-panel">
        <h2>Acciones previstas</h2>
        <ul className="admin-etiquetas">{['Lectura', 'Creación', 'Edición', 'Aprobación', 'Exportación'].map((accion) => <li key={accion}>{accion}</li>)}</ul>
        <p className="page-description">Estas acciones se muestran como referencia. La demo solo configura módulos visibles; la autorización por acción corresponde al backend.</p>
      </section>
    </div>
  )
}

function EditorVisibilidad({ cuenta, guardados, edicion, cambios, setEdicion, onGuardar }: {
  cuenta: PerfilDemo
  guardados: readonly string[]
  edicion: readonly string[]
  cambios: typeof moduleNavigationItems
  setEdicion: (modulos: readonly string[] | undefined) => void
  onGuardar: Props['onGuardar']
}) {
  const [busqueda, setBusqueda] = useState('')
  const [revisar, setRevisar] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const resumen = useRef<HTMLElement>(null)
  const grupos = navigationGroups.map(({ label, items }) => ({
    label,
    items: items.filter(({ id, label: modulo }) => id !== 'dashboard' && normalizarBusqueda(modulo).includes(normalizarBusqueda(busqueda))),
  })).filter(({ items }) => items.length)

  useEffect(() => {
    if (revisar) resumen.current?.focus()
  }, [revisar])

  function cancelar() {
    setEdicion(undefined)
    setRevisar(false)
    setMensaje('Cambios descartados. La configuración guardada sigue vigente.')
  }

  return (
    <section className="panel admin-panel" aria-label="Configuración de visibilidad">
      <div className="admin-fila">
        <h2>{cuenta.nombre} · Visibilidad de módulos</h2>
        <span className="context-chip">Sede asignada · {cuenta.sede}</span>
      </div>
      <p className="page-description">{guardados.length} módulos habilitados de {moduleNavigationItems.length}. Dashboard es parte de la navegación. Administración se reserva al superusuario.</p>
      {revisar ? (
        <section className="admin-revision" tabIndex={-1} ref={resumen} aria-labelledby="revisar-visibilidad">
          <h3 id="revisar-visibilidad">Revisar cambios de visibilidad</h3>
          <ul>
            {cambios.map(({ id, label }) => <li key={id}>{edicion.includes(id) ? 'Mostrar' : 'Ocultar'} {label}</li>)}
          </ul>
          <div className="admin-fila">
            <button className="button button--primary" type="button" onClick={() => {
              const persistido = onGuardar(cuenta.id, edicion)
              setRevisar(false)
              setMensaje(persistido ? 'Permisos de visualización guardados.' : 'Visibilidad aplicada hasta recargar. El navegador no permitió guardarla.')
            }}>Guardar permisos</button>
            <button className="button admin-secundario" type="button" onClick={() => setRevisar(false)}>Volver a editar</button>
            <button className="button admin-secundario" type="button" onClick={cancelar}>Cancelar cambios</button>
          </div>
        </section>
      ) : (
        <>
          <label className="admin-buscar">Buscar módulo<input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
          {!grupos.length && <p className="admin-nota" role="status">No hay módulos que coincidan con la búsqueda.</p>}
          <div className="permisos-demo__grupos">
            {grupos.map((grupo) => (
              <fieldset key={grupo.label}>
                <legend>{grupo.label}</legend>
                {grupo.items.map(({ id, label }) => (
                  <label key={id}>
                    <input type="checkbox" checked={edicion.includes(id)} disabled={id === 'administracion'} onChange={(e) => {
                      const mostrar = e.target.checked
                      setEdicion(mostrar ? [...edicion, id] : edicion.filter((modulo) => modulo !== id))
                      setMensaje('')
                    }} />
                    {label}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <div className="admin-fila">
            <button className="button button--primary" type="button" disabled={!cambios.length} onClick={() => setRevisar(true)}>Revisar cambios</button>
            <button className="button admin-secundario" type="button" disabled={!cambios.length} onClick={cancelar}>Cancelar cambios</button>
            <button className="button admin-secundario" type="button" onClick={() => {
              setEdicion(cuenta.modulos)
              setMensaje('Selección inicial cargada. Revisa los cambios para aplicarla.')
            }}>Restablecer selección</button>
          </div>
        </>
      )}
      {mensaje && <p role="status" className="admin-nota">{mensaje}</p>}
    </section>
  )
}
