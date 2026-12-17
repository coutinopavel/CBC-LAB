import { useState, type ReactElement } from 'react'
import { Link, matchPath, Route, Routes, useLocation } from 'react-router-dom'
import { IngresoDemo } from '../acceso/IngresoDemo.tsx'
import { PermisosDemo } from '../acceso/PermisosDemo.tsx'
import { guardarPreferencias, leerPreferencias, normalizarModulos, perfilesOperativos, type PerfilDemo } from '../acceso/perfilesDemo.ts'
import { moduleNavigationItems } from '../config/navigation.ts'
import { AppLayout } from '../layouts/AppLayout.tsx'
import { NotFoundPage } from '../pages/NotFoundPage.tsx'
import { DashboardPage } from '../../modules/dashboard/pages/DashboardPage.tsx'
import { FormatosPage } from '../../modules/formatos/ui/FormatosPage.tsx'
import { PortalMedico } from '../../modules/portal-medico/PortalMedico.tsx'
import { ControlDemo, EntradaAdministrativa, MedicosExternosDemo, VistaGeneralAdministrativa } from '../../modules/administracion-demo/Centro.tsx'
import { DetalleUsuarioDemo, PerfilesLaboralesDemo, SedesDemo, UsuariosDemo } from '../../modules/administracion-demo/Directorios.tsx'
import { navegacionAdministrativa, rutaUsuarios, seccionesAdministrativas } from '../../modules/administracion-demo/navegacion.ts'
import { ModulePlaceholderPage } from '../../modules/module-placeholder/pages/ModulePlaceholderPage.tsx'

function VistaRestringida() {
  return (
    <section className="empty-page">
      <div>
        <h1>Módulo fuera de tu perfil</h1>
        <p className="page-description">Tu perfil de demostración no tiene habilitada esta vista.</p>
        <Link className="button button--primary" to="/">Volver al Dashboard</Link>
      </div>
    </section>
  )
}

function AccesoInterno() {
  const { pathname } = useLocation()
  const [perfil, setPerfil] = useState<PerfilDemo>()
  const [preferencias, setPreferencias] = useState(leerPreferencias)

  if (!perfil) return <IngresoDemo onIngresar={setPerfil} />

  const visibles = perfil.administrador ? perfil.modulos : preferencias[perfil.id] ?? perfil.modulos

  function cambiarVisibilidad(id: string, modulos: readonly string[]) {
    if (!perfil?.administrador || !perfilesOperativos.some((operativo) => operativo.id === id)) return false
    const siguiente = { ...preferencias, [id]: normalizarModulos(modulos) }
    setPreferencias(siguiente)
    return guardarPreferencias(siguiente)
  }

  const seccion = seccionesAdministrativas.find(({ id, path }) =>
    matchPath(id === 'admin-usuarios' ? path + '/:id' : path, pathname) || matchPath(path, pathname),
  )
  const navegacion = perfil.administrador && seccion
    ? { grupos: navegacionAdministrativa, titulo: seccion.label, activo: seccion.id }
    : undefined
  const paginasAdministrativas: Record<string, ReactElement> = {
    'admin-general': <VistaGeneralAdministrativa />,
    'admin-usuarios': <UsuariosDemo preferencias={preferencias} />,
    'admin-perfiles': <PerfilesLaboralesDemo />,
    'admin-permisos': <PermisosDemo preferencias={preferencias} onGuardar={cambiarVisibilidad} />,
    'admin-sedes': <SedesDemo />,
    'admin-medicos': <MedicosExternosDemo />,
    'admin-auditoria': <ControlDemo auditoria />,
    'admin-configuracion': <ControlDemo auditoria={false} />,
  }

  return (
    <Routes>
      <Route element={
        <AppLayout
          perfil={perfil}
          modulosVisibles={visibles}
          onSalir={() => setPerfil(undefined)}
          navegacionAdministrativa={navegacion}
          rutaUsuarios={perfil.administrador ? rutaUsuarios : undefined}
        />
      }>
        <Route index element={<DashboardPage />} />
        {moduleNavigationItems.map((item) => {
          let pagina = <VistaRestringida />
          if (visibles.includes(item.id)) {
            if (item.id === 'administracion') pagina = <EntradaAdministrativa />
            else if (item.id === 'formatos') pagina = <FormatosPage titulo={item.label} />
            else pagina = <ModulePlaceholderPage moduleItem={item} />
          }
          return <Route key={item.id} path={item.path} element={pagina} />
        })}
        {seccionesAdministrativas.map(({ id, path }) => (
          <Route key={id} path={path} element={perfil.administrador ? paginasAdministrativas[id] : <VistaRestringida />} />
        ))}
        <Route path={rutaUsuarios + '/:id'} element={perfil.administrador
          ? <DetalleUsuarioDemo preferencias={preferencias} />
          : <VistaRestringida />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/medicos/*" element={<PortalMedico />} />
      <Route path="*" element={<AccesoInterno />} />
    </Routes>
  )
}
