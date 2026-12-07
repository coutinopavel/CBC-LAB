import { useCallback, useSyncExternalStore } from 'react'

// Debe coincidir con el breakpoint de la navegación en layout.css.
const mobileNavigationQuery = '(max-width: 68rem)'

function getSnapshot() {
  return window.matchMedia(mobileNavigationQuery).matches
}

export function useMobileNavigation(onDesktop: () => void) {
  const subscribe = useCallback((onChange: () => void) => {
    const media = window.matchMedia(mobileNavigationQuery)

    function handleChange() {
      if (!media.matches) onDesktop()
      onChange()
    }

    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [onDesktop])

  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
