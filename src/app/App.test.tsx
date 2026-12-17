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
  return render(<MemoryRouter initialEntries={[path]}><AppRouter /></MemoryRouter>)
}

async function entrar(user: ReturnType<typeof userEvent.setup>, id = 'ID-S-001', clave = '0001') {
  await user.type(screen.getByLabelText('ID de usuario'), id)
  await user.type(screen.getByLabelText('Contraseña', { exact: true }), clave)
  await user.click(screen.getByRole('button', { name: 'Ingresar' }))
}

async function renderizarConAcceso(path = '/') {
  renderRoute(path)
  await entrar(userEvent.setup())
}

beforeEach(() => {
  localStorage.removeItem('cbc-lab:visibilidad-demo:v1')
  mockViewport(false)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Navegación', () => {
  it('muestra el Dashboard y sus indicadores simulados', async () => {
    await renderizarConAcceso()
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeDefined()
    expect(screen.getByText('Datos de demostración', { selector: '.demo-note' })).toBeDefined()
  })

  it('abre los 19 módulos a través del menú', async () => {
    const user = userEvent.setup()
    await renderizarConAcceso()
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

  it.each(['/modulos/formatos', '/modulos/formatos/'])('identifica el módulo activo en %s', async (path) => {
    await renderizarConAcceso(path)
    expect(screen.getByRole('heading', { level: 1, name: 'Formatos digitales' })).toBeDefined()
    expect(screen.getByText('Formatos digitales', { selector: '.topbar strong' })).toBeDefined()
    expect(screen.getByRole('link', { name: 'Formatos digitales', current: 'page' })).toBeDefined()
  })

  it.each(['/ruta-inexistente', '/modulos/inexistente'])('muestra el 404 para %s y permite volver', async (path) => {
    const user = userEvent.setup()
    await renderizarConAcceso(path)
    expect(screen.getByRole('heading', { level: 1, name: 'Esta página no está disponible.' })).toBeDefined()
    await user.click(screen.getByRole('link', { name: 'Volver al Dashboard' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeDefined()
  })
})

describe('Sede demostrativa', () => {
  it('actualiza el contexto visual y lo conserva durante la navegación', async () => {
    const user = userEvent.setup()
    await renderizarConAcceso()
    const selector = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Sede' })
    expect(selector.value).toBe('Sede 1')
    expect(within(selector).getAllByRole('option')).toHaveLength(4)

    await user.selectOptions(selector, 'Sede 4')
    expect(within(screen.getByRole('main')).getByText('Sede 4')).toBeDefined()
    await user.click(within(screen.getByRole('navigation')).getByRole('link', { name: 'Inventario' }))
    expect(selector.value).toBe('Sede 4')
    await user.click(screen.getByRole('link', { name: 'Volver al Dashboard' }))
    expect(within(screen.getByRole('main')).getByText('Sede 4')).toBeDefined()
  })
})

describe('Menú móvil', () => {
  it('al abrir con teclado contiene el foco y Escape lo devuelve al disparador', async () => {
    mockViewport(true)
    const user = userEvent.setup()
    await renderizarConAcceso()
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
    expect(document.activeElement).toBe(menu.getByRole('link', { name: 'Gestión de Laboratorio, ir al Dashboard' }))
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(menu.getByRole('link', { name: 'Documentación' }))
    await user.tab()
    expect(document.activeElement).toBe(menu.getByRole('link', { name: 'Gestión de Laboratorio, ir al Dashboard' }))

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
    await renderizarConAcceso()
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
    await renderizarConAcceso()
    await user.click(screen.getByRole('button', { name: 'Abrir navegación' }))
    resize(false)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Gestión de Laboratorio, ir al Dashboard' }))
    resize(true)
    expect(screen.getByRole('button', { name: 'Abrir navegación' }).getAttribute('aria-expanded')).toBe('false')
  })
})


describe('Acceso y visibilidad de demostración', () => {
  it('pide credenciales antes de mostrar un enlace directo y rechaza una clave incorrecta', async () => {
    const user = userEvent.setup()
    renderRoute('/modulos/cultivo-celular')
    expect(screen.queryByRole('navigation')).toBeNull()
    await entrar(user, 'ID-V-001', '1111')
    expect(screen.getByRole('alert').textContent).toMatch(/incorrectos/)
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('aplica la sede fija y restringe rutas y accesos rápidos al perfil', async () => {
    const user = userEvent.setup()
    renderRoute('/modulos/administracion')
    await entrar(user, 'ID-C-001')
    expect(screen.getByRole('heading', { name: 'Módulo fuera de tu perfil' })).toBeDefined()
    expect(screen.queryByRole('combobox', { name: 'Sede' })).toBeNull()
    expect(within(screen.getByRole('banner')).getByText('Sede 2')).toBeDefined()
    const nav = within(screen.getByRole('navigation'))
    expect(nav.getByRole('link', { name: 'Cultivo celular' })).toBeDefined()
    expect(nav.queryByRole('link', { name: 'Ventas' })).toBeNull()
    await user.click(screen.getByRole('link', { name: 'Volver al Dashboard' }))
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Cultivo celular' })).toBeDefined()
    expect(within(screen.getByRole('main')).queryByRole('link', { name: 'Ventas' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(screen.getByRole('heading', { name: 'Iniciar sesión' })).toBeDefined()
  })

  it('aplica los cambios de Administración después de cerrar sesión y recargar', async () => {
    const user = userEvent.setup()
    const app = renderRoute('/modulos/administracion')
    await entrar(user)
    await user.click(screen.getByRole('link', { name: 'Abrir centro administrativo' }))
    await user.click(within(screen.getByRole('navigation')).getByRole('link', { name: 'Roles y permisos' }))
    await user.click(screen.getByRole('checkbox', { name: 'Ventas' }))
    await user.click(screen.getByRole('checkbox', { name: 'Inventario' }))
    await user.click(screen.getByRole('button', { name: 'Revisar cambios' }))
    await user.click(screen.getByRole('button', { name: 'Guardar permisos' }))
    expect(screen.getByRole('status').textContent).toMatch(/guardados/)
    app.unmount()

    renderRoute('/modulos/ventas')
    await entrar(user, 'ID-V-001')
    expect(screen.getByRole('heading', { name: 'Módulo fuera de tu perfil' })).toBeDefined()
    expect(within(screen.getByRole('navigation')).getByRole('link', { name: 'Inventario' })).toBeDefined()
    expect(within(screen.getByRole('navigation')).queryByRole('link', { name: 'Ventas' })).toBeNull()
  })
})
