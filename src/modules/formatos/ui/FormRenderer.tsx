import { useId, useLayoutEffect, useRef, useState } from 'react'
import { agregarFila, crearVista, editarCampo, filasDe, quitarFila, validarCaptura } from '../dominio/captura.ts'
import { leerCampo } from '../dominio/modelo.ts'
import type { Bloque, Campo, Catalogos, Especificacion, Fila, Valores } from '../dominio/modelo.ts'
import { CampoCaptura } from './FieldRegistry.tsx'

interface FormRendererProps {
  especificacion: Especificacion
  valores: Valores
  catalogos: Catalogos
  ocupado: boolean
  folioSintetico?: string
  onChange: (valores: Valores) => void
  onSave: (valores: Valores) => void
}

const idFilaNueva = () => crypto.randomUUID()

export function FormRenderer({ especificacion, valores, catalogos, ocupado, folioSintetico, onChange, onSave }: FormRendererProps) {
  const id = useId()
  const [intentos, setIntentos] = useState(0)
  const resumen = useRef<HTMLDivElement>(null)
  const destinoFoco = useRef<string | null>(null)
  const vista = crearVista(especificacion, valores)
  const validacion = intentos ? validarCaptura(especificacion, valores, catalogos) : undefined
  const problemas = validacion?.problemas ?? []
  const { plantilla } = especificacion
  const metadatos = plantilla.metadatosDocumentales
  const tieneObligatorios = especificacion.bloques.some((bloque) =>
    bloque.campos.some((campo) => campo.obligatorio && !campo.deshabilitado && campo.tipo !== 'solo_lectura'),
  )

  useLayoutEffect(() => {
    if (intentos) resumen.current?.focus()
  }, [intentos])

  useLayoutEffect(() => {
    if (!destinoFoco.current) return
    const destino = document.getElementById(destinoFoco.current)
    destinoFoco.current = null
    if (destino instanceof HTMLButtonElement) destino.focus()
    else destino?.querySelector<HTMLElement>('input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)')?.focus()
  }, [valores])

  function control(bloque: Bloque, campo: Campo, fila?: Fila, numeroFila?: number) {
    const errores = problemas.filter((problema) =>
      problema.bloque === bloque.id && problema.idFila === fila?.idFila && problema.campo === campo.id,
    ).map((problema) => problema.mensaje)
    return (
      <CampoCaptura
        key={campo.id}
        campo={campo}
        valor={leerCampo(fila?.valores ?? valores.campos, campo.id)}
        catalogos={catalogos}
        errores={errores}
        numeroFila={numeroFila}
        onChange={(valor) => onChange(editarCampo(valores, { bloque: bloque.id, idFila: fila?.idFila, campo: campo.id }, valor))}
      />
    )
  }

  function contenido(bloque: Bloque) {
    if (bloque.tipo === 'seccion') {
      return <div className="formatos-cuadricula">{bloque.campos.filter((campo) => vista.campoVisible(bloque, campo)).map((campo) => control(bloque, campo))}</div>
    }

    const filas = filasDe(valores, bloque.id) ?? []
    const tituloId = id + '-' + bloque.id
    const botonId = tituloId + '-agregar'
    const filaId = (fila: Fila) => tituloId + '-' + fila.idFila
    const minimo = bloque.minimoFilas ?? 0
    const maximo = bloque.maximoFilas
    const quitar = (fila: Fila, numero: number) => (
      <button
        type="button"
        className="button button--secondary"
        disabled={filas.length <= minimo}
        aria-label={'Eliminar fila ' + numero + ' de ' + bloque.titulo}
        onClick={() => {
          destinoFoco.current = botonId
          onChange(quitarFila(valores, bloque, fila.idFila))
        }}
      >Eliminar</button>
    )

    return (
      <>
        <p className="formato-ayuda">
          Filas: {filas.length}. Mínimo: {minimo}.{maximo !== undefined && ' Máximo: ' + maximo + '.'}
        </p>
        {bloque.tipo === 'tabla' && filas.length > 0 && (
          <div className="formato-tabla-scroll" role="region" aria-label={'Tabla desplazable de ' + bloque.titulo} tabIndex={0}>
            <table className="formato-tabla">
              <thead><tr>
                <th scope="col">Fila</th>
                {bloque.campos.map((campo) => <th key={campo.id} scope="col">{campo.etiqueta}</th>)}
                <th scope="col">Acciones</th>
              </tr></thead>
              <tbody>
                {filas.map((fila, indice) => (
                  <tr key={fila.idFila} id={filaId(fila)}>
                    <th scope="row">{indice + 1}</th>
                    {bloque.campos.map((campo) => (
                      <td key={campo.id}>{vista.campoVisible(bloque, campo, fila) ? control(bloque, campo, fila, indice + 1) : '—'}</td>
                    ))}
                    <td>{quitar(fila, indice + 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {bloque.tipo === 'seccion_repetible' && filas.map((fila, indice) => (
          <fieldset className="formato-fila" id={filaId(fila)} key={fila.idFila}>
            <legend>Fila {indice + 1}</legend>
            <div className="formatos-cuadricula">
              {bloque.campos.filter((campo) => vista.campoVisible(bloque, campo, fila)).map((campo) => control(bloque, campo, fila, indice + 1))}
            </div>
            {quitar(fila, indice + 1)}
          </fieldset>
        ))}
        <button
          id={botonId}
          className="button button--secondary"
          type="button"
          aria-label={'Agregar fila a ' + bloque.titulo}
          disabled={maximo !== undefined && filas.length >= maximo}
          onClick={() => {
            const siguiente = agregarFila(valores, bloque, idFilaNueva)
            const nueva = filasDe(siguiente, bloque.id)?.at(-1)
            if (nueva) destinoFoco.current = filaId(nueva)
            onChange(siguiente)
          }}
        >Agregar fila</button>
      </>
    )
  }

  return (
    <form className="formatos-apilado" noValidate onSubmit={(event) => {
      event.preventDefault()
      if (ocupado) return
      const resultado = validarCaptura(especificacion, valores, catalogos)
      if (resultado.problemas.length) setIntentos(intentos + 1)
      else {
        setIntentos(0)
        onSave(resultado.valores)
      }
    }}>
      <header>
        <h2>{plantilla.nombre}</h2>
        <p>{plantilla.descripcion}</p>
        <p className="formato-ayuda">{plantilla.categoria} · Especificación v{plantilla.versionEspecificacion}
          {plantilla.codigoDocumental && ' · ' + plantilla.codigoDocumental}
          {plantilla.versionDocumental && ' · Versión documental ' + plantilla.versionDocumental}
        </p>
        {metadatos && (
          <dl className="formato-metadatos" aria-label="Control documental">
            <div>
              <dt>Identificador provisional</dt>
              <dd>{metadatos.referenciaProvisional}</dd>
            </div>
            <div>
              <dt>Fecha de aprobación documental</dt>
              <dd>{metadatos.fechaAprobacion === null
                ? 'Pendiente de confirmación'
                : <time dateTime={metadatos.fechaAprobacion}>{metadatos.fechaAprobacion}</time>}
              </dd>
            </div>
            <div>
              <dt>Folio sintético</dt>
              <dd>{folioSintetico ?? 'Se asigna al guardar el borrador'}</dd>
            </div>
          </dl>
        )}
        {tieneObligatorios && <p className="formato-ayuda">Los campos con * son obligatorios.</p>}
      </header>
      {problemas.length > 0 && (
        <div className="formato-aviso formato-aviso--error" tabIndex={-1} ref={resumen}>
          Revisa los campos marcados antes de guardar. {problemas.length} {problemas.length === 1 ? 'problema.' : 'problemas.'}
        </div>
      )}
      <fieldset className="formato-captura" aria-label="Datos de captura" disabled={ocupado}>
        {especificacion.bloques.filter(vista.bloqueVisible).map((bloque) => (
          <section className="panel formato-panel formatos-apilado" key={bloque.id} aria-labelledby={id + '-' + bloque.id}>
            <h3 id={id + '-' + bloque.id}>{bloque.titulo}</h3>
            {bloque.descripcion && <p>{bloque.descripcion}</p>}
            {contenido(bloque)}
            {problemas.filter((p) => p.bloque === bloque.id && !p.campo).map((p, indice) => (
              <p className="formato-errores" key={indice}>{p.mensaje}</p>
            ))}
          </section>
        ))}
        <button type="submit" className="button button--primary">{ocupado ? 'Guardando…' : 'Guardar borrador'}</button>
      </fieldset>
    </form>
  )
}
