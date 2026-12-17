import type { RefObject } from 'react'
import { ChevronDown, LogOut, Menu } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { nombreAplicacion } from '../../app/config/marca.ts'
import { findNavigationItemByPath, sidebarId } from '../../app/config/navigation.ts'
import type { PerfilDemo } from '../../app/acceso/perfilesDemo.ts'
import { isSiteName, sites, type SiteName } from '../../app/types.ts'

interface TopbarProps {
  tituloAdministrativo?: string
  perfil: PerfilDemo
  rutaUsuarios?: string
  onSalir: () => void
  selectedSite: SiteName
  onSiteChange: (site: SiteName) => void
  isMobile: boolean
  menuButtonRef: RefObject<HTMLButtonElement | null>
  isMenuOpen: boolean
  onMenuOpen: () => void
}

export function Topbar({ tituloAdministrativo, perfil, rutaUsuarios, onSalir, selectedSite, onSiteChange, isMobile, menuButtonRef, isMenuOpen, onMenuOpen }: TopbarProps) {
  const { pathname } = useLocation()
  const currentPage = findNavigationItemByPath(pathname)

  return (
    <header className="topbar">
      <div className="topbar__title">
        {isMobile && (
          <button
            ref={menuButtonRef}
            className="icon-button menu-button"
            type="button"
            onClick={onMenuOpen}
            aria-label="Abrir navegación"
            aria-controls={sidebarId}
            aria-expanded={isMenuOpen}
            aria-haspopup="dialog"
          >
            <Menu size={21} />
          </button>
        )}
        <div>
          <span>{tituloAdministrativo ? 'Centro administrativo' : 'Espacio de trabajo'}</span>
          <strong>{tituloAdministrativo ?? currentPage?.label ?? nombreAplicacion}</strong>
        </div>
      </div>

      <div className="topbar__actions">
        {perfil.administrador ? <label className="site-selector">
          <span>Sede</span>
          <span className="site-selector__control">
            <select
              value={selectedSite}
              onChange={(event) => {
                const site = event.currentTarget.value
                if (isSiteName(site)) onSiteChange(site)
              }}
            >
              {sites.map((site) => (
                <option key={site} value={site}>{site}</option>
              ))}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </span>
        </label> : (
          <div className="site-selector"><span>Sede asignada</span><strong>{selectedSite}</strong></div>
        )}
        {perfil.administrador && rutaUsuarios ? (
          <Link className="profile profile--usuarios" to={rutaUsuarios} aria-label="Ver usuarios internos desde el perfil de Superusuario">
            <span className="profile__avatar" aria-hidden="true">{perfil.iniciales}</span>
            <span className="profile__copy"><strong>{perfil.nombre}</strong></span>
            <small className="profile__acceso">Ver usuarios</small>
          </Link>
        ) : (
          <div className="profile" aria-label={perfil.nombre + ' · Perfil de demostración'}>
            <span className="profile__avatar" aria-hidden="true">{perfil.iniciales}</span>
            <span className="profile__copy"><strong>{perfil.nombre}</strong></span>
          </div>
        )}
        <button className="icon-button" type="button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={onSalir}>
          <LogOut size={19} aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}
