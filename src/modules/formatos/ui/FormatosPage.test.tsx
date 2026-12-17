import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { administradorDemo } from '../../../app/acceso/perfilesDemo.ts'
import { AppLayout } from '../../../app/layouts/AppLayout.tsx'
import { RepositorioEnMemoria } from '../adaptadores/RepositorioEnMemoria.ts'
import { FormatosPage } from './FormatosPage.tsx'

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false, addEventListener() {}, removeEventListener() {},
  }))
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function renderizar(repositorio = new RepositorioEnMemoria()) {
  render(
    <MemoryRouter initialEntries={['/modulos/formatos']}>
      <Routes>
        <Route element={<AppLayout perfil={administradorDemo} modulosVisibles={administradorDemo.modulos} onSalir={() => {}} />}>
          <Route path="/modulos/formatos" element={<FormatosPage titulo="Formatos digitales" repositorio={repositorio} />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return repositorio
}

async function completarTemperatura(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /Crear registro a partir de .*temperatura/i }))
  fireEvent.change(screen.getByLabelText(/^Fecha/), { target: { value: '2040-06-01' } })
  fireEvent.change(screen.getByLabelText(/^Hora/), { target: { value: '09:15' } })
  await user.selectOptions(screen.getByRole('combobox', { name: 'Equipo ficticio' }), 'demo-azul')
  await user.type(screen.getByRole('textbox', { name: 'Temperatura (°C)' }), '0,5')
}

it('valida, guarda, consulta y edita un borrador asociado a su versión y sede', async () => {
  const user = userEvent.setup()
  const repo = renderizar()
  await completarTemperatura(user)
  await user.click(screen.getByRole('checkbox', { name: 'Agregar una observación' }))
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  const nota = screen.getByRole('textbox', { name: 'Observación de la lectura' })
  expect(nota.getAttribute('aria-invalid')).toBe('true')
  expect(document.activeElement?.textContent).toMatch(/Revisa los campos marcados/)
  await user.type(nota, 'Observación ficticia')
  await user.click(screen.getByRole('checkbox', { name: 'Agregar una observación' }))
  expect(screen.queryByRole('textbox', { name: 'Observación de la lectura' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await screen.findByText('Borrador guardado temporalmente en Sede 1.')
  const [registro] = await repo.listar('puerto-vallarta')
  expect(registro).toMatchObject({ plantilla: { idInterno: 'demo-temperatura', versionEspecificacion: 1 }, revision: 1 })
  expect(registro.valores.campos).toMatchObject({ temperatura: 0.5, notar: false })
  expect(registro.valores.campos).not.toHaveProperty('nota')

  await user.click(screen.getByRole('button', { name: 'Volver al catálogo' }))
  await user.click(await screen.findByRole('button', { name: /Editar borrador de .*temperatura/i }))
  const lectura = screen.getByRole<HTMLInputElement>('textbox', { name: 'Temperatura (°C)' })
  expect(lectura.value).toBe('0.5')
  await user.clear(lectura)
  await user.type(lectura, '5')
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await screen.findByText('Borrador guardado temporalmente en Sede 1.')
  expect(await repo.consultar(registro.idRegistro)).toMatchObject({ revision: 2, valores: { campos: { temperatura: 5 } } })
})

it('renderiza inventario con una tabla accesible y un grupo repetible editables por teclado', async () => {
  const user = userEvent.setup()
  const repo = renderizar()
  const crear = screen.getByRole('button', { name: /Crear registro a partir de .*inventario/i })
  crear.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Origen' }).readOnly).toBe(true)
  await user.type(screen.getByRole('textbox', { name: 'Referencia ficticia' }), 'Ejercicio A')
  const tabla = within(screen.getByRole('region', { name: 'Tabla desplazable de Artículos ficticios' }))
  expect(tabla.getByRole<HTMLButtonElement>('button', { name: /Eliminar fila 1/ }).disabled).toBe(true)
  const agregar = screen.getByRole('button', { name: 'Agregar fila a Artículos ficticios' })
  agregar.focus()
  await user.keyboard('{Enter}')
  const articuloDos = tabla.getByRole('combobox', { name: 'Artículo, fila 2' })
  expect(document.activeElement).toBe(articuloDos)
  await user.selectOptions(articuloDos, 'cubos')
  await user.type(tabla.getByRole('textbox', { name: 'Cantidad, fila 2' }), '0')
  await user.selectOptions(tabla.getByRole('listbox', { name: 'Marcas, fila 2' }), ['azul', 'verde'])
  await user.click(tabla.getByRole('button', { name: /Eliminar fila 1/ }))
  expect(tabla.getByRole<HTMLInputElement>('textbox', { name: 'Cantidad, fila 1' }).value).toBe('0')
  expect(document.activeElement).toBe(agregar)

  await user.click(screen.getByRole('button', { name: 'Agregar fila a Ubicaciones adicionales' }))
  await user.type(screen.getByRole('textbox', { name: 'Ubicación ficticia, fila 1' }), 'Zona imaginaria')
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await screen.findByText('Borrador guardado temporalmente en Sede 1.')
  const [registro] = await repo.listar('puerto-vallarta')
  expect(registro.valores.filasPorBloque.articulos[0].valores).toMatchObject({ cantidad: 0, marcas: ['azul', 'verde'] })
  expect(registro.valores.filasPorBloque.ubicaciones[0].valores).toEqual({ ubicacion: 'Zona imaginaria' })
})

it('permite cancelar o confirmar un cambio de sede y filtra los borradores por sede', async () => {
  const user = userEvent.setup()
  const confirmacion = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const repo = renderizar()
  await completarTemperatura(user)
  const sede = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Sede' })
  await user.selectOptions(sede, 'Sede 4')
  expect(sede.value).toBe('Sede 1')
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Temperatura (°C)' }).value).toBe('0,5')
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await screen.findByText('Borrador guardado temporalmente en Sede 1.')
  await user.type(screen.getByRole('textbox', { name: 'Temperatura (°C)' }), '2')
  await user.selectOptions(sede, 'Sede 4')
  expect(sede.value).toBe('Sede 4')
  const lista = within(screen.getByRole('region', { name: 'Borradores de Sede 4' }))
  await lista.findByText('Esta sede todavía no tiene borradores sintéticos.')
  expect(await repo.listar('tijuana')).toEqual([])
  expect((await repo.listar('puerto-vallarta'))[0].valores.campos.temperatura).toBe(0.5)
  expect(confirmacion).toHaveBeenCalledTimes(2)
  await user.selectOptions(sede, 'Sede 1')
  expect(await screen.findByRole('button', { name: /Editar borrador de .*temperatura/i })).toBeDefined()
})

it('conserva los valores si falla el guardado y permite volver a intentar', async () => {
  const user = userEvent.setup()
  const repo = new RepositorioEnMemoria()
  vi.spyOn(repo, 'crear').mockRejectedValueOnce(new Error('Fallo de prueba'))
  renderizar(repo)
  await completarTemperatura(user)
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Conservamos tus cambios')
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Temperatura (°C)' }).value).toBe('0,5')
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await screen.findByText('Borrador guardado temporalmente en Sede 1.')
})

it('integra el piloto con tres plantillas y guarda y reabre un borrador con su folio sintético', async () => {
  const user = userEvent.setup()
  const repo = renderizar(new RepositorioEnMemoria(() => 'registro-ficticio-001'))
  expect(screen.getAllByRole('button', { name: /Crear registro a partir de/i })).toHaveLength(3)
  const crear = screen.getByRole('button', { name: /Crear registro a partir de .*trazabilidad/i })
  crear.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('heading', { name: 'DEMO — Registro de trazabilidad' })).toBeDefined()
  expect(screen.getByText('DEMO-TRAZABILIDAD-001')).toBeDefined()
  expect(screen.getByText(/Especificación v1/)).toBeDefined()
  expect(screen.getByText('Pendiente de confirmación')).toBeDefined()
  expect(screen.getByText('Se asigna al guardar el borrador')).toBeDefined()
  const agregar = screen.getByRole('button', { name: 'Agregar fila a Eventos de demostración' })
  agregar.focus()
  await user.keyboard('{Enter}')
  const unidad = screen.getByRole('textbox', { name: 'Identificador de unidad, fila 1' })
  expect(document.activeElement).toBe(unidad)
  await user.type(unidad, 'Unidad sintética')
  await user.type(screen.getByRole('textbox', { name: 'Identificador de contenedor, fila 1' }), 'Contenedor sintético')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Responsable de demostración, fila 1' }), 'responsable-demo-a')
  fireEvent.change(screen.getByLabelText('Fecha del evento, fila 1'), { target: { value: '2040-02-29' } })
  await user.type(screen.getByRole('textbox', { name: 'Destino de la unidad, fila 1' }), 'Destino sintético')
  await user.type(screen.getByRole('textbox', { name: 'Observaciones del registro' }), 'Primera línea{Enter}Segunda línea')
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await screen.findByText('Borrador guardado temporalmente en Sede 1.')
  const folio = 'DEMO-registro-ficticio-001'
  expect(screen.getByText(folio)).toBeDefined()
  const [original] = await repo.listar('puerto-vallarta')
  expect(original).toMatchObject({
    idLaboratorio: 'puerto-vallarta',
    plantilla: { idInterno: 'demo-trazabilidad-001', versionEspecificacion: 1 },
    valores: { campos: { observacion_general: 'Primera línea\nSegunda línea' } },
  })

  await user.click(screen.getByRole('button', { name: 'Volver al catálogo' }))
  await user.click(await screen.findByRole('button', { name: /Editar borrador de .*trazabilidad/i }))
  expect(screen.getByText(folio)).toBeDefined()
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Observaciones del registro' }).value).toBe('Primera línea\nSegunda línea')
  await user.click(screen.getByRole('button', { name: 'Agregar fila a Eventos de demostración' }))
  await user.type(screen.getByRole('textbox', { name: 'Identificador de unidad, fila 2' }), 'Fila temporal')
  await user.click(screen.getByRole('button', { name: 'Eliminar fila 2 de Eventos de demostración' }))
  await user.clear(screen.getByRole('textbox', { name: 'Destino de la unidad, fila 1' }))
  await user.type(screen.getByRole('textbox', { name: 'Destino de la unidad, fila 1' }), 'Destino editado')
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await screen.findByText('Borrador guardado temporalmente en Sede 1.')
  const actualizado = await repo.consultar(original.idRegistro)
  expect(actualizado?.revision).toBe(2)
  expect(actualizado?.valores.filasPorBloque.eventos).toMatchObject([{
    idFila: original.valores.filasPorBloque.eventos[0].idFila,
    valores: { destino: 'Destino editado', fecha_evento: '2040-02-29', responsable: 'responsable-demo-a' },
  }])
})

it('mantiene el borrador del piloto en su sede al cancelar o confirmar un cambio de sede', async () => {
  const user = userEvent.setup()
  const confirmar = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const repo = renderizar()
  await user.click(screen.getByRole('button', { name: /Crear registro a partir de .*trazabilidad/i }))
  const observaciones = screen.getByRole('textbox', { name: 'Observaciones del registro' })
  await user.type(observaciones, 'Borrador sintético')
  await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await screen.findByText('Borrador guardado temporalmente en Sede 1.')
  await user.type(observaciones, ' sin guardar')
  const sede = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Sede' })
  await user.selectOptions(sede, 'Sede 4')
  expect(sede.value).toBe('Sede 1')
  expect((observaciones as HTMLTextAreaElement).value).toBe('Borrador sintético sin guardar')

  await user.selectOptions(sede, 'Sede 4')
  const lista = within(screen.getByRole('region', { name: 'Borradores de Sede 4' }))
  await lista.findByText('Esta sede todavía no tiene borradores sintéticos.')
  expect(await repo.listar('tijuana')).toEqual([])
  await user.selectOptions(sede, 'Sede 1')
  await user.click(await screen.findByRole('button', { name: /Editar borrador de .*trazabilidad/i }))
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Observaciones del registro' }).value).toBe('Borrador sintético')
  expect(confirmar).toHaveBeenCalledTimes(2)
})
