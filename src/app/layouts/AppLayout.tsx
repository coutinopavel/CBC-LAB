import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { Sidebar } from '../../shared/components/Sidebar.tsx'
import { Topbar } from '../../shared/components/Topbar.tsx'
import { sidebarId, type NavigationGroup } from '../config/navigation.ts'
import { useMobileNavigation } from '../config/useMobileNavigation.ts'
import type { PerfilDemo } from '../acceso/perfilesDemo.ts'
import type { AppOutletContext, SiteName } from '../types.ts'

interface Props {
  navegacionAdministrativa?: { grupos: NavigationGroup[]; titulo: string; activo: string }
  rutaUsuarios?: string
  perfil: PerfilDemo
  modulosVisibles: readonly string[]
  onSalir: () => void
}

export function AppLayout({ navegacionAdministrativa, rutaUsuarios, perfil, modulosVisibles, onSalir }: Props) {
  const navigate = useNavigate()
  const [selectedSite, setSelectedSite] = useState<SiteName>(perfil.sede)
  const [isNavigationOpen, setIsNavigationOpen] = useState(false)
  const closeMenu = useCallback(() => setIsNavigationOpen(false), [])
  const isMobile = useMobileNavigation(closeMenu)
  const isMobileMenuOpen = isMobile && isNavigationOpen
  const menuButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const restoreMenuFocus = useRef(false)
  const confirmacionSede = useRef<((accion: 'sede' | 'salida') => boolean) | null>(null)
  const registrarConfirmacionSede = useCallback((confirmar: (accion: 'sede' | 'salida') => boolean) => {
    confirmacionSede.current = confirmar
    return () => {
      if (confirmacionSede.current === confirmar) confirmacionSede.current = null
    }
  }, [])

  function cambiarSede(sede: SiteName) {
    if (perfil.administrador && sede !== selectedSite && (confirmacionSede.current?.('sede') ?? true)) setSelectedSite(sede)
  }

  function salir() {
    if (!(confirmacionSede.current?.('salida') ?? true)) return
    void navigate('/', { replace: true })
    onSalir()
  }

  useLayoutEffect(() => {
    if (isMobileMenuOpen) {
      closeButton.current?.focus()
      restoreMenuFocus.current = true
    } else if (restoreMenuFocus.current) {
      if (isMobile) menuButton.current?.focus()
      else document.getElementById(sidebarId)?.querySelector('a')?.focus()
      restoreMenuFocus.current = false
    }
  }, [isMobile, isMobileMenuOpen])

  const outletContext: AppOutletContext = { selectedSite, registrarConfirmacionSede, perfil, modulosVisibles }

  return (
    <div className="app-shell">
      <Sidebar
        gruposAdministrativos={navegacionAdministrativa?.grupos}
        activoAdministrativo={navegacionAdministrativa?.activo}
        modulosVisibles={modulosVisibles}
        isMobile={isMobile}
        isOpen={isMobileMenuOpen}
        closeButtonRef={closeButton}
        onClose={closeMenu}
      />
      <div className="app-workspace" inert={isMobileMenuOpen}>
        <Topbar
          tituloAdministrativo={navegacionAdministrativa?.titulo}
          perfil={perfil}
          rutaUsuarios={rutaUsuarios}
          onSalir={salir}
          selectedSite={selectedSite}
          onSiteChange={cambiarSede}
          isMobile={isMobile}
          menuButtonRef={menuButton}
          isMenuOpen={isMobileMenuOpen}
          onMenuOpen={() => setIsNavigationOpen(true)}
        />
        <main className="app-main">
          <Outlet context={outletContext} />
        </main>
      </div>
    </div>
  )
}
