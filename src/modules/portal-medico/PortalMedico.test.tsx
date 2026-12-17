import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { AppRouter } from '../../app/router/AppRouter.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function abrir(path: string) {
  render(<MemoryRouter initialEntries={[path]}><AppRouter /></MemoryRouter>)
  return userEvent.setup()
}

async function ingresar(user: ReturnType<typeof userEvent.setup>, id: string, clave = 'medico-demo') {
  await user.type(screen.getByLabelText('Correo o cédula profesional'), id)
  await user.type(screen.getByLabelText('Contraseña', { exact: true }), clave)
  await user.click(screen.getByRole('button', { name: 'Ingresar' }))
}

it('separa el ingreso médico del interno y permite entrar por cédula a un enlace directo', async () => {
  const user = abrir('/')
  await user.click(screen.getByRole('link', { name: 'Portal para médicos' }))
  await ingresar(user, 'DEMO-000001', '0001')
  expect(screen.getByRole('alert').textContent).toMatch(/incorrectos/)
  await user.clear(screen.getByLabelText('Correo o cédula profesional'))
  await user.clear(screen.getByLabelText('Contraseña', { exact: true }))
  await ingresar(user, 'demo-000001')
  expect(await screen.findByRole('heading', { name: 'Mis pedidos' })).toBeDefined()
  await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
  expect(screen.getByRole('heading', { name: 'Acceso para médicos' })).toBeDefined()
  expect(screen.queryByRole('navigation', { name: 'Portal para médicos' })).toBeNull()
})

it('registra una solicitud ficticia sin habilitar una cuenta', async () => {
  const user = abrir('/medicos/solicitar-acceso')
  await user.click(screen.getByRole('button', { name: 'Completar con datos ficticios' }))
  await user.click(screen.getByRole('button', { name: 'Enviar solicitud de prueba' }))
  expect(screen.getByRole('heading', { name: 'Solicitud en revisión' })).toBeDefined()
  await user.click(screen.getByRole('button', { name: 'Volver al ingreso' }))
  await ingresar(user, 'DEMO-000002')
  expect(screen.getByRole('alert').textContent).toMatch(/incorrectos/)
})

it('guarda un borrador, lo revisa y confirma el envío conservando un único folio', async () => {
  const user = abrir('/medicos/pedidos/nuevo')
  expect(screen.getByRole('heading', { name: 'Acceso para médicos' })).toBeDefined()
  await ingresar(user, 'medico@ejemplo.test')
  expect(screen.getByRole('heading', { name: 'Nuevo pedido' })).toBeDefined()
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  expect(screen.getByRole('alert').textContent).toMatch(/Selecciona un artículo/)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Artículo de prueba' }), 'A')
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  expect(screen.getByRole('status').textContent).toMatch(/PED-DEMO-001/)
  await user.click(screen.getByRole('link', { name: 'Editar borrador PED-DEMO-001' }))
  const cantidad = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Cantidad' })
  await user.clear(cantidad)
  await user.type(cantidad, '3')
  await user.click(screen.getByRole('button', { name: 'Revisar pedido' }))
  expect(screen.getByRole('heading', { name: 'Revisar pedido' })).toBeDefined()
  await user.click(screen.getByRole('button', { name: 'Confirmar envío de prueba' }))
  const lista = within(screen.getByRole('list', { name: 'Historial de pedidos de prueba' }))
  expect(lista.getAllByRole('listitem')).toHaveLength(1)
  expect(lista.getByRole('heading', { name: 'PED-DEMO-001' })).toBeDefined()
  expect(lista.getByText(/3 unidades/)).toBeDefined()
  expect(lista.getByText('Envío simulado')).toBeDefined()
  expect(lista.queryByRole('link', { name: /Editar/ })).toBeNull()
})
