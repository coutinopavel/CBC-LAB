import type { KeyboardEvent, RefObject } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { findNavigationItemByPath, navigationGroups, sidebarId, type NavigationGroup } from '../../app/config/navigation.ts'
import { Brand } from './Brand.tsx'

interface SidebarProps {
  activoAdministrativo?: string
  gruposAdministrativos?: NavigationGroup[]
  modulosVisibles: readonly string[]
  isMobile: boolean
  closeButtonRef: RefObject<HTMLButtonElement | null>
  isOpen: boolean
  onClose: () => void
}

export function Sidebar({ activoAdministrativo, gruposAdministrativos, modulosVisibles, isMobile, isOpen, closeButtonRef, onClose }: SidebarProps) {
  const { pathname } = useLocation()
  const activeId = activoAdministrativo ?? findNavigationItemByPath(pathname)?.id

  const grupos = gruposAdministrativos ?? navigationGroups.map((grupo) => ({
    ...grupo,
    items: grupo.items.filter(({ id }) => id === 'dashboard' || modulosVisibles.includes(id)),
  })).filter(({ items }) => items.length > 0)

  function handleMenuKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }

    if (event.key === 'Tab') {
      const focusable = event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const start = event.shiftKey ? first : last
      const target = event.shiftKey ? last : first

      if (event.target === start) {
        event.preventDefault()
        target?.focus()
      }
    }
  }

  return (
    <>
      <button
        className={`navigation-backdrop${isOpen ? ' is-visible' : ''}`}
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
      />
      <aside
        id={sidebarId}
        className={`sidebar${isOpen ? ' is-open' : ''}`}
        aria-label="Navegación principal"
        role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen || undefined}
        aria-hidden={isMobile && !isOpen ? true : undefined}
        inert={isMobile && !isOpen}
        onKeyDown={isOpen ? handleMenuKeyDown : undefined}
      >
        <div className="sidebar__header">
          <Brand onClick={onClose} />
          {isMobile && (
            <button ref={closeButtonRef} className="icon-button sidebar__close" type="button" onClick={onClose} aria-label="Cerrar menú">
              <X size={20} />
            </button>
          )}
        </div>

        <nav className="sidebar__navigation" aria-label={gruposAdministrativos ? 'Navegación administrativa' : undefined}>
          {gruposAdministrativos && (
            <Link className="navigation-link admin-volver" to="/" onClick={onClose}>
              <ArrowLeft size={18} aria-hidden="true" /> Volver al área operativa
            </Link>
          )}
          {grupos.map((group) => (
            <div className="navigation-group" key={group.label}>
              <p className="navigation-group__label">{group.label}</p>
              <ul className="navigation-list">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const isActive = item.id === activeId
                  return (
                    <li key={item.id}>
                      <Link
                        className={`navigation-link${isActive ? ' is-active' : ''}`}
                        to={item.path}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={onClose}
                      >
                        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar__footer">
          <span className="environment-dot" aria-hidden="true" />
          <div>
            <strong>Entorno de prototipo</strong>
            <span>Datos demostrativos</span>
          </div>
        </div>
      </aside>
    </>
  )
}
