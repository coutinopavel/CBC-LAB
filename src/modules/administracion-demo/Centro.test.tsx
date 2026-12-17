import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AppRouter } from '../../app/router/AppRouter.tsx'
import { catalogoPuestos, puestoDeCuenta } from './catalogo.ts'

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  localStorage.removeItem('cbc-lab:visibilidad-demo:v1')
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function ingresar(ruta: string, id = 'ID-S-001') {
  const app = render(<MemoryRouter initialEntries={[ruta]}><AppRouter /></MemoryRouter>)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('ID de usuario'), id)
  await user.type(screen.getByLabelText('Contraseña', { exact: true }), '0001')
  await user.click(screen.getByRole('button', { name: 'Ingresar' }))
  return { user, ...app }
}

it('distingue los 38 perfiles, sus estados, el puesto de chofer y el perfil externo', () => {
  expect(catalogoPuestos).toHaveLength(38)
  expect(new Set(catalogoPuestos.map(({ id }) => id)).size).toBe(38)
  expect(catalogoPuestos.filter(({ confirmado }) => confirmado).map(({ id }) => id).sort()).toEqual([
    'administracion', 'analista-aislamiento', 'aux-cultivo', 'aux-dosificacion', 'chofer', 'empaque', 'tecnico-laboratorio', 'ventas',
  ])
  expect(catalogoPuestos.find(({ id }) => id === 'chofer')?.sedesConfirmadas).toEqual(['Sede 3', 'Sede 2'])
  expect(catalogoPuestos.filter(({ externo }) => externo).map(({ id }) => id)).toEqual(['medico-externo'])
  expect(puestoDeCuenta('ID-S-001')).toBeUndefined()
})

it('permite buscar y filtrar perfiles propuestos o confirmados', async () => {
  const { user } = await ingresar('/administracion/perfiles')
  expect(screen.getByRole('table', { name: '38 perfiles' })).toBeDefined()
  await user.selectOptions(screen.getByLabelText('Clasificación'), 'confirmado')
  expect(screen.getByRole('table', { name: '8 perfiles' })).toBeDefined()
  await user.type(screen.getByRole('searchbox', { name: 'Buscar perfil' }), 'chofer')
  const tabla = within(screen.getByRole('table', { name: '1 perfil' }))
  expect(tabla.getByText('Sede 3 y Sede 2')).toBeDefined()
  await user.selectOptions(screen.getByLabelText('Clasificación'), 'propuesto')
  expect(screen.getByRole('status').textContent).toMatch(/No hay perfiles/)
})

it('muestra las seis cuentas, combina los filtros y abre detalle de cuenta sin contraseña', async () => {
  const { user } = await ingresar('/administracion/usuarios')
  const tabla = within(screen.getByRole('table', { name: '6 cuentas' }))
  for (const id of ['ID-S-001', 'ID-V-001', 'ID-D-001', 'ID-C-001', 'ID-Q-001', 'ID-I-001']) {
    expect(tabla.getByRole('link', { name: 'Ver detalle de ' + id })).toBeDefined()
  }
  expect(tabla.queryByText('0001', { exact: true })).toBeNull()
  await user.selectOptions(screen.getByLabelText('Perfil laboral'), 'aux-dosificacion')
  await user.selectOptions(screen.getByLabelText('Sede asignada'), 'Sede 3')
  await user.selectOptions(screen.getByLabelText('Visibilidad de módulos'), 'Módulos habilitados')
  await user.type(screen.getByRole('searchbox', { name: 'Buscar usuario' }), 'dosificacion')
  const filtrada = within(screen.getByRole('table', { name: '1 cuenta' }))
  await user.click(filtrada.getByRole('link', { name: 'Ver detalle de ID-D-001' }))
  expect(screen.getByRole('heading', { name: 'Dosificación' })).toBeDefined()
  expect(screen.getByText('Sin área definida')).toBeDefined()
  await user.click(screen.getByRole('link', { name: 'Editar visibilidad de la cuenta' }))
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Cuenta de prueba' }).value).toBe('ID-D-001')
})

it('muestra el resumen de revisión y permite cancelar sin persistir', async () => {
  const { user } = await ingresar('/administracion/permisos')
  const buscador = screen.getByRole('searchbox', { name: 'Buscar módulo' })
  await user.type(buscador, 'calidad')
  expect(screen.queryByRole('checkbox', { name: 'Ventas' })).toBeNull()
  await user.click(screen.getByRole('checkbox', { name: 'Calidad' }))
  await user.click(screen.getByRole('button', { name: 'Revisar cambios' }))
  expect(screen.getByText('Mostrar Calidad')).toBeDefined()
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Revisar cambios de visibilidad' }))
  await user.click(screen.getByRole('button', { name: 'Cancelar cambios' }))
  expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Calidad' }).checked).toBe(false)
  expect(localStorage.getItem('cbc-lab:visibilidad-demo:v1')).toBeNull()
  await user.selectOptions(screen.getByLabelText('Buscar por perfil laboral'), 'dir-general')
  expect(screen.getByRole('status').textContent).toMatch(/no tiene una cuenta/)
})

it.each(['/administracion', '/administracion/usuarios/ID-S-001', '/administracion/permisos', '/administracion/medicos'])(
  'protege la ruta directa %s y conserva la sede fija',
  async (ruta) => {
    await ingresar(ruta, 'ID-C-001')
    expect(screen.getByRole('heading', { name: 'Módulo fuera de tu perfil' })).toBeDefined()
    expect(screen.queryByRole('navigation', { name: 'Navegación administrativa' })).toBeNull()
    expect(screen.queryByRole('link', { name: /desde el perfil de Superusuario/i })).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Sede' })).toBeNull()
    expect(within(screen.getByRole('banner')).getByText('Sede 2')).toBeDefined()
  },
)

it('conserva la sede seleccionada entre el centro y el área operativa, y separa la cuenta médica', async () => {
  const { user } = await ingresar('/administracion/medicos')
  expect(screen.getByRole('heading', { name: 'Médicos externos' })).toBeDefined()
  expect(screen.getByText('DEMO-000001')).toBeDefined()
  const menu = within(screen.getByRole('navigation', { name: 'Navegación administrativa' }))
  expect(menu.queryByRole('link', { name: 'Inventario' })).toBeNull()
  await user.selectOptions(screen.getByLabelText('Sede'), 'Sede 4')
  await user.click(menu.getByRole('link', { name: 'Volver al área operativa' }))
  expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeDefined()
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Sede' }).value).toBe('Sede 4')
})

it('abre las cuentas secundarias desde el perfil del superusuario', async () => {
  const { user } = await ingresar('/')
  const acceso = screen.getByRole('link', { name: /ver usuarios internos desde el perfil/i })
  acceso.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('heading', { name: 'Usuarios internos' })).toBeDefined()
  const tabla = within(screen.getByRole('table', { name: '6 cuentas' }))
  for (const id of ['ID-V-001', 'ID-D-001', 'ID-C-001', 'ID-Q-001', 'ID-I-001']) {
    const fila = within(tabla.getByRole('row', { name: new RegExp(id) }))
    expect(fila.getByText('Acceso de prueba habilitado')).toBeDefined()
    expect(fila.getByText(/Módulos habilitados · [34]/)).toBeDefined()
  }
})
