import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from '../../shared/components/Sidebar.tsx'
import { Topbar } from '../../shared/components/Topbar.tsx'
import { sidebarId } from '../config/navigation.ts'
import { useMobileNavigation } from '../config/useMobileNavigation.ts'
import { defaultSite, type AppOutletContext, type SiteName } from '../types.ts'

export function AppLayout() {
  const [selectedSite, setSelectedSite] = useState<SiteName>(defaultSite)
  const [isNavigationOpen, setIsNavigationOpen] = useState(false)
  const closeMenu = useCallback(() => setIsNavigationOpen(false), [])
  const isMobile = useMobileNavigation(closeMenu)
  const isMobileMenuOpen = isMobile && isNavigationOpen
  const menuButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const restoreMenuFocus = useRef(false)
  const confirmacionSede = useRef<(() => boolean) | null>(null)
  const registrarConfirmacionSede = useCallback((confirmar: () => boolean) => {
    confirmacionSede.current = confirmar
    return () => {
      if (confirmacionSede.current === confirmar) confirmacionSede.current = null
    }
  }, [])

  function cambiarSede(sede: SiteName) {
    if (sede !== selectedSite && (confirmacionSede.current?.() ?? true)) setSelectedSite(sede)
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

  const outletContext: AppOutletContext = { selectedSite, registrarConfirmacionSede }

  return (
    <div className="app-shell">
      <Sidebar
        isMobile={isMobile}
        isOpen={isMobileMenuOpen}
        closeButtonRef={closeButton}
        onClose={closeMenu}
      />
      <div className="app-workspace" inert={isMobileMenuOpen}>
        <Topbar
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
