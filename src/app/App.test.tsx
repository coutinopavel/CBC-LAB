import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { moduleNavigationItems } from './config/navigation.ts'
import { AppRouter } from './router/AppRouter.tsx'

function mockViewport(initialMobile: boolean) {
  let mobile = initialMobile
  const events = new EventTarget()
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    get matches() { return mobile },
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  }))

  return (matches: boolean) => {
    mobile = matches
    act(() => events.dispatchEvent(new Event('change')))
  }
}

function renderRoute(path = '/') {
  render(<MemoryRouter initialEntries={[path]}><AppRouter /></MemoryRouter>)
}

beforeEach(() => mockViewport(false))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Navegación', () => {
  it('muestra el Dashboard y sus indicadores simulados', () => {
    renderRoute()
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeDefined()
    expect(screen.getByText('Datos de demostración', { selector: '.demo-note' })).toBeDefined()
  })

  it('abre los 19 módulos a través del menú', async () => {
    const user = userEvent.setup()
    renderRoute()
    const menu = within(screen.getByRole('navigation'))
    expect(menu.getAllByRole('link')).toHaveLength(20)
    expect(moduleNavigationItems).toHaveLength(19)

    for (const { label, path } of moduleNavigationItems) {
      const link = menu.getByRole('link', { name: label })
      expect(link.getAttribute('href')).toBe(path)
      await user.click(link)
      expect(screen.getByRole('heading', { level: 1, name: label })).toBeDefined()
      expect(link.getAttribute('aria-current')).toBe('page')
    }
  })

  it.each(['/modulos/formatos', '/modulos/formatos/'])('identifica el módulo activo en %s', (path) => {
    renderRoute(path)
    expect(screen.getByRole('heading', { level: 1, name: 'Formatos CBC-LAB' })).toBeDefined()
    expect(screen.getByText('Formatos CBC-LAB', { selector: '.topbar strong' })).toBeDefined()
    expect(screen.getByRole('link', { name: 'Formatos CBC-LAB', current: 'page' })).toBeDefined()
  })

  it.each(['/ruta-inexistente', '/modulos/inexistente'])('muestra el 404 para %s y permite volver', async (path) => {
    const user = userEvent.setup()
    renderRoute(path)
    expect(screen.getByRole('heading', { level: 1, name: 'Esta página no está disponible.' })).toBeDefined()
    await user.click(screen.getByRole('link', { name: 'Volver al Dashboard' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeDefined()
  })
})

describe('Sede demostrativa', () => {
  it('actualiza el contexto visual y lo conserva durante la navegación', async () => {
    const user = userEvent.setup()
    renderRoute()
    const selector = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Sede' })
    expect(selector.value).toBe('Puerto Vallarta')
    expect(within(selector).getAllByRole('option')).toHaveLength(4)

    await user.selectOptions(selector, 'Tijuana')
    expect(within(screen.getByRole('main')).getByText('Tijuana')).toBeDefined()
    await user.click(within(screen.getByRole('navigation')).getByRole('link', { name: 'Inventario' }))
    expect(selector.value).toBe('Tijuana')
    await user.click(screen.getByRole('link', { name: 'Volver al Dashboard' }))
    expect(within(screen.getByRole('main')).getByText('Tijuana')).toBeDefined()
  })
})

describe('Menú móvil', () => {
  it('al abrir con teclado contiene el foco y Escape lo devuelve al disparador', async () => {
    mockViewport(true)
    const user = userEvent.setup()
    renderRoute()
    const trigger = screen.getByRole('button', { name: 'Abrir navegación' })
    const sidebar = document.getElementById(trigger.getAttribute('aria-controls') ?? '')
    expect(sidebar?.hasAttribute('inert')).toBe(true)
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    trigger.focus()
    await user.keyboard('{Enter}')
    const menu = within(screen.getByRole('dialog', { name: 'Navegación principal' }))
    const close = menu.getByRole('button', { name: 'Cerrar menú' })
    expect(document.activeElement).toBe(close)
    expect(trigger.closest('.app-workspace')?.hasAttribute('inert')).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    await user.tab({ shift: true })
    expect(document.activeElement).toBe(menu.getByRole('link', { name: 'CBC-LAB, ir al Dashboard' }))
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(menu.getByRole('link', { name: 'Documentación' }))
    await user.tab()
    expect(document.activeElement).toBe(menu.getByRole('link', { name: 'CBC-LAB, ir al Dashboard' }))

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(trigger.closest('.app-workspace')?.hasAttribute('inert')).toBe(false)
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Sede' }))
  })

  it('cierra el menú al navegar mediante teclado', async () => {
    mockViewport(true)
    const user = userEvent.setup()
    renderRoute()
    const trigger = screen.getByRole('button', { name: 'Abrir navegación' })
    await user.click(trigger)
    within(screen.getByRole('dialog')).getByRole('link', { name: 'Inventario' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { level: 1, name: 'Inventario' })).toBeDefined()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('restablece la navegación al cambiar de ancho', async () => {
    const resize = mockViewport(true)
    const user = userEvent.setup()
    renderRoute()
    await user.click(screen.getByRole('button', { name: 'Abrir navegación' }))
    resize(false)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'CBC-LAB, ir al Dashboard' }))
    resize(true)
    expect(screen.getByRole('button', { name: 'Abrir navegación' }).getAttribute('aria-expanded')).toBe('false')
  })
})
