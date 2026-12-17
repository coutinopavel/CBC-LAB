import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { siteIds } from '../../../app/types.ts'
import type { AppOutletContext } from '../../../app/types.ts'
import { PageHeader } from '../../../shared/components/PageHeader.tsx'
import { catalogosDemostracion } from '../adaptadores/catalogosDemostracion.ts'
import { plantillasDemo, problemasPlantillas, registrosDemo } from '../adaptadores/demoFormatos.ts'
import type { Registro, RepositorioRegistros } from '../aplicacion/registros.ts'
import { iniciarCaptura } from '../dominio/captura.ts'
import type { Especificacion, Valores } from '../dominio/modelo.ts'
import { FormRenderer } from './FormRenderer.tsx'
import './formatos.css'

const fechaBorrador = new Intl.DateTimeFormat('es-MX', { dateStyle: 'short', timeStyle: 'short' })

interface Captura {
  especificacion: Especificacion
  valores: Valores
  valoresGuardados: Valores
  borrador?: Registro
}

interface FormatosSedeProps extends AppOutletContext {
  titulo: string
  repositorio: RepositorioRegistros
}

function FormatosSede({ titulo, selectedSite, registrarConfirmacionSede, repositorio }: FormatosSedeProps) {
  const [captura, setCaptura] = useState<Captura>()
  const [registros, setRegistros] = useState<readonly Registro[]>([])
  const [ocupado, setOcupado] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [resultado, setResultado] = useState('')
  const [error, setError] = useState('')
  const destinoFoco = useRef<HTMLDivElement>(null)
  const enfocar = useRef(false)
  const idLaboratorio = siteIds[selectedSite]
  const pendiente = captura !== undefined && captura.valores !== captura.valoresGuardados
  const enCatalogo = !captura

  useLayoutEffect(() => {
    if (!pendiente && !ocupado) return
    return registrarConfirmacionSede((accion) => !ocupado && window.confirm(
      accion === 'salida'
        ? 'Hay cambios sin guardar. ¿Quieres descartarlos y cerrar sesión?'
        : 'Hay cambios sin guardar. ¿Quieres descartarlos y cambiar de sede? Si cancelas, seguirás editando en la sede actual.',
    ))
  }, [pendiente, ocupado, registrarConfirmacionSede])

  useLayoutEffect(() => {
    if (enfocar.current) {
      destinoFoco.current?.focus()
      enfocar.current = false
    }
  }, [enCatalogo])

  useEffect(() => {
    if (!enCatalogo) return
    let vigente = true
    repositorio.listar(idLaboratorio).then(
      (lista) => { if (vigente) setRegistros(lista) },
      () => { if (vigente) setError('No se pudieron consultar los borradores de esta sede.') },
    ).finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [enCatalogo, idLaboratorio, repositorio])

  function abrir(especificacion: Especificacion, borrador?: Registro) {
    const valores = iniciarCaptura(especificacion, () => crypto.randomUUID(), borrador?.valores)
    setResultado('')
    setError('')
    enfocar.current = true
    setCaptura({ especificacion, valores, valoresGuardados: valores, borrador })
  }

  async function abrirBorrador(id: string) {
    setOcupado(true)
    setError('')
    try {
      const borrador = await repositorio.consultar(id)
      if (!borrador || borrador.idLaboratorio !== idLaboratorio || borrador.estado !== 'borrador') {
        setError('El borrador no está disponible en esta vista.')
        return
      }
      const plantilla = plantillasDemo.consultar(borrador.plantilla.idInterno, borrador.plantilla.versionEspecificacion)
      if (!plantilla) setError('La versión de plantilla asociada al borrador no está disponible.')
      else abrir(plantilla, borrador)
    } catch {
      setError('No se pudo abrir el borrador.')
    } finally {
      setOcupado(false)
    }
  }

  async function guardar(valores: Valores) {
    if (!captura || ocupado) return
    const plantilla = captura.especificacion.plantilla
    setOcupado(true)
    setError('')
    setResultado('')
    try {
      const previo = captura.borrador
      const borrador = previo
        ? await repositorio.actualizar(previo.idRegistro, previo.revision, valores)
        : await repositorio.crear({
          idLaboratorio,
          plantilla: { idInterno: plantilla.idInterno, versionEspecificacion: plantilla.versionEspecificacion },
          valores,
        })
      setCaptura({ ...captura, borrador, valoresGuardados: captura.valores })
      setResultado('Borrador guardado temporalmente en ' + selectedSite + '.')
    } catch {
      setError('No se pudo guardar el borrador. Conservamos tus cambios en pantalla.')
    } finally {
      setOcupado(false)
    }
  }

  function volver() {
    if (pendiente && !window.confirm('¿Quieres descartar los cambios sin guardar y volver al catálogo?')) return
    setCargando(true)
    setError('')
    setResultado('')
    enfocar.current = true
    setCaptura(undefined)
  }

  return (
    <div className="formatos-pagina formatos-apilado">
      <PageHeader
        title={titulo}
        description="Catálogo y captura de formularios sintéticos."
        meta={<span className="context-chip">{selectedSite}</span>}
      />
      <p className="formato-aviso">Demostración con datos sintéticos. Los borradores existen solo en memoria y se perderán al recargar.</p>
      {problemasPlantillas.length > 0 && (
        <section className="formato-aviso formato-aviso--error" aria-label="Problemas al cargar el catálogo">
          <strong>Algunas plantillas no se pudieron cargar.</strong>
          <ul>{problemasPlantillas.map(({ archivo, ruta, mensaje }, indice) => <li key={indice}>{archivo} · {ruta} · {mensaje}</li>)}</ul>
        </section>
      )}

      <div ref={destinoFoco} tabIndex={-1} aria-label={captura ? 'Captura del borrador' : 'Catálogo de formatos'} className="formatos-apilado">
        {captura ? (
          <>
            <div className="formato-barra">
              <button type="button" className="button button--secondary" disabled={ocupado} onClick={volver}>Volver al catálogo</button>
              <span className="context-chip">Borrador · {selectedSite}</span>
            </div>
            <FormRenderer
              especificacion={captura.especificacion}
              valores={captura.valores}
              catalogos={catalogosDemostracion}
              ocupado={ocupado}
              folioSintetico={captura.borrador && 'DEMO-' + captura.borrador.idRegistro}
              onChange={(valores) => setCaptura({ ...captura, valores })}
              onSave={(valores) => { void guardar(valores) }}
            />
          </>
        ) : (
          <>
            <section className="panel formato-panel formatos-apilado" aria-labelledby="plantillas-titulo">
              <h2 id="plantillas-titulo">Plantillas sintéticas</h2>
              <ul className="formatos-listado">
                {plantillasDemo.enumerar().map((especificacion) => {
                  const plantilla = especificacion.plantilla
                  return (
                    <li key={plantilla.idInterno + ':' + plantilla.versionEspecificacion} className="formato-elemento">
                      <div>
                        <h3>{plantilla.nombre}</h3>
                        <p>{plantilla.descripcion}</p>
                        <small className="formato-ayuda">{plantilla.categoria} · Especificación v{plantilla.versionEspecificacion}</small>
                      </div>
                      <button
                        type="button" className="button button--primary" disabled={ocupado}
                        aria-label={'Crear registro a partir de ' + plantilla.nombre}
                        onClick={() => abrir(especificacion)}
                      >Crear registro</button>
                    </li>
                  )
                })}
              </ul>
            </section>
            <section className="panel formato-panel formatos-apilado" aria-labelledby="borradores-titulo">
              <h2 id="borradores-titulo">Borradores de {selectedSite}</h2>
              {cargando && <p role="status">Consultando borradores…</p>}
              {!cargando && registros.length === 0 && <p>Esta sede todavía no tiene borradores sintéticos.</p>}
              <ul className="formatos-listado">
                {registros.map((registro) => {
                  const version = registro.plantilla.versionEspecificacion
                  const plantilla = plantillasDemo.consultar(registro.plantilla.idInterno, version)
                  return (
                    <li className="formato-elemento" key={registro.idRegistro}>
                      <div>
                        <h3>{plantilla?.plantilla.nombre ?? 'Plantilla no disponible'}</h3>
                        <small className="formato-ayuda">
                          Borrador {registro.idRegistro.slice(0, 8)} · Especificación v{version} · Revisión {registro.revision}
                          {' · '}<time dateTime={registro.modificadoEn}>{fechaBorrador.format(new Date(registro.modificadoEn))}</time>
                        </small>
                      </div>
                      <button type="button" className="button button--secondary" disabled={ocupado}
                        aria-label={'Editar borrador de ' + (plantilla?.plantilla.nombre ?? registro.plantilla.idInterno) + ', ' + registro.idRegistro.slice(0, 8)}
                        onClick={() => { void abrirBorrador(registro.idRegistro) }}
                      >Editar borrador</button>
                    </li>
                  )
                })}
              </ul>
            </section>
          </>
        )}
      </div>
      {error && <p className="formato-aviso formato-aviso--error" role="alert">{error}</p>}
      {resultado && <p className="formato-aviso" role="status">{resultado}</p>}
    </div>
  )
}

export function FormatosPage({ titulo, repositorio = registrosDemo }: { titulo: string; repositorio?: RepositorioRegistros }) {
  const contexto = useOutletContext<AppOutletContext>()
  return <FormatosSede key={contexto.selectedSite} titulo={titulo} {...contexto} repositorio={repositorio} />
}
