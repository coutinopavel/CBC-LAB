import { useId } from 'react'
import type { ReactNode } from 'react'
import { opcionesDe } from '../dominio/modelo.ts'
import type { Campo, Catalogos, Opcion, TipoCampo, Valor } from '../dominio/modelo.ts'

interface PropiedadesControl {
  id: string
  disabled?: boolean
  'aria-label'?: string
  'aria-required'?: boolean
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

interface DatosControl {
  control: PropiedadesControl
  valor: Valor | undefined
  opciones: readonly Opcion[]
  cambiar: (valor: Valor) => void
}

function textoValor(valor: Valor | undefined): string {
  return typeof valor === 'string' || typeof valor === 'number' ? String(valor) : ''
}

function etiquetaValor(valor: Valor | undefined): string {
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No'
  return textoValor(valor)
}

function entrada(tipo: 'text' | 'date' | 'time', inputMode?: 'decimal' | 'numeric') {
  return ({ control, valor, cambiar }: DatosControl) => (
    <input {...control} type={tipo} inputMode={inputMode} value={textoValor(valor)} onChange={(e) => cambiar(e.currentTarget.value)} />
  )
}

const controles: Record<TipoCampo, (datos: DatosControl) => ReactNode> = {
  texto: entrada('text'),
  entero: entrada('text', 'numeric'),
  decimal: entrada('text', 'decimal'),
  fecha: entrada('date'),
  hora: entrada('time'),
  texto_largo: ({ control, valor, cambiar }) => (
    <textarea {...control} rows={3} value={textoValor(valor)} onChange={(e) => cambiar(e.currentTarget.value)} />
  ),
  selector: ({ control, valor, opciones, cambiar }) => (
    <select {...control} value={textoValor(valor)} onChange={(e) => cambiar(e.currentTarget.value)}>
      <option value="">Selecciona una opción</option>
      {opciones.map(({ id, etiqueta }) => <option key={id} value={id}>{etiqueta}</option>)}
    </select>
  ),
  selector_multiple: ({ control, valor, opciones, cambiar }) => (
    <select
      {...control}
      multiple
      size={Math.max(2, Math.min(4, opciones.length))}
      value={Array.isArray(valor) ? [...valor] : []}
      onChange={(e) => cambiar(Array.from(e.currentTarget.selectedOptions, (opcion) => opcion.value))}
    >
      {opciones.map(({ id, etiqueta }) => <option key={id} value={id}>{etiqueta}</option>)}
    </select>
  ),
  casilla: ({ control, valor, cambiar }) => (
    <input {...control} type="checkbox" checked={valor === true} onChange={(e) => cambiar(e.currentTarget.checked)} />
  ),
  solo_lectura: ({ control, valor }) => <input {...control} type="text" readOnly value={etiquetaValor(valor)} />,
}

interface CampoCapturaProps {
  campo: Campo
  valor: Valor | undefined
  catalogos: Catalogos
  errores: readonly string[]
  numeroFila?: number
  onChange: (valor: Valor) => void
}

export function CampoCaptura({ campo, valor, catalogos, errores, numeroFila, onChange }: CampoCapturaProps) {
  const id = useId()
  const obligatorio = campo.obligatorio && !campo.deshabilitado && campo.tipo !== 'solo_lectura'
  const unidad = 'unidad' in campo ? campo.unidad : undefined
  const descripcion = campo.descripcion ?? (unidad ? 'Unidad: ' + unidad : undefined)
  const referencia = [descripcion && id + '-ayuda', errores.length > 0 && id + '-errores'].filter(Boolean).join(' ')
  const control: PropiedadesControl = {
    id,
    disabled: campo.deshabilitado,
    'aria-label': numeroFila === undefined ? undefined : campo.etiqueta + ', fila ' + numeroFila,
    'aria-required': campo.tipo === 'casilla' ? undefined : obligatorio || undefined,
    'aria-invalid': errores.length > 0 || undefined,
    'aria-describedby': referencia || undefined,
  }

  return (
    <div className={campo.tipo === 'casilla' ? 'formato-campo formato-campo--casilla' : 'formato-campo'}>
      <label htmlFor={id}>
        {campo.etiqueta}
        {obligatorio && <span aria-hidden="true"> *</span>}
      </label>
      {controles[campo.tipo]({ control, valor, opciones: opcionesDe(campo, catalogos), cambiar: onChange })}
      {descripcion && <small className="formato-ayuda" id={id + '-ayuda'}>{descripcion}</small>}
      {errores.length > 0 && <ul className="formato-errores" id={id + '-errores'}>
        {errores.map((mensaje, indice) => <li key={indice}>{mensaje}</li>)}
      </ul>}
    </div>
  )
}
