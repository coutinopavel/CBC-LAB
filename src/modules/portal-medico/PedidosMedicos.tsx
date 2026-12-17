import { useState, type FormEvent } from 'react'
import { ArrowLeft, ClipboardList, PackagePlus } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader.tsx'
import { catalogoDemo, prepararPedido, type PedidoDemo } from './demo.ts'

export function MisPedidos({ pedidos, aviso }: { pedidos: readonly PedidoDemo[]; aviso: string }) {
  return (
    <>
      <PageHeader title="Mis pedidos" description="Consulta los borradores y envíos de esta demostración."
        meta={<Link className="button button--primary" to="/medicos/pedidos/nuevo"><PackagePlus size={18} aria-hidden="true" />Nuevo pedido</Link>} />
      {aviso && <p className="portal-medico__estado" role="status">{aviso}</p>}
      {!pedidos.length ? (
        <section className="panel portal-medico__vacio">
          <ClipboardList size={28} aria-hidden="true" />
          <h2>Aún no tienes pedidos</h2>
          <p className="page-description">Crea un pedido de prueba para ver su folio y estado aquí.</p>
        </section>
      ) : (
        <ul className="portal-medico__pedidos" aria-label="Historial de pedidos de prueba">
          {pedidos.map((pedido) => {
            const articulo = catalogoDemo.find(({ id }) => id === pedido.articulo)
            return (
              <li className="panel portal-medico__pedido" key={pedido.folio}>
                <div>
                  <h2>{pedido.folio}</h2>
                  <p>{articulo?.nombre} · {pedido.cantidad} {pedido.cantidad === 1 ? 'unidad' : 'unidades'}</p>
                </div>
                {pedido.estado === 'borrador' ? (
                  <>
                    <span className="status-badge status-badge--neutral">Borrador</span>
                    <Link className="button portal-medico-secundario" to={`/medicos/pedidos/${pedido.folio}`}
                      aria-label={`Editar borrador ${pedido.folio}`}>Editar borrador</Link>
                  </>
                ) : <span className="status-badge status-badge--success">Envío simulado</span>}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

export type GuardarPedido = (datos: Pick<PedidoDemo, 'articulo' | 'cantidad'>, estado: PedidoDemo['estado'], folio?: string) => void

export function EditarPedido({ pedidos, guardar }: { pedidos: readonly PedidoDemo[]; guardar: GuardarPedido }) {
  const { folio } = useParams()
  const pedido = pedidos.find((registro) => registro.folio === folio && registro.estado === 'borrador')
  if (!pedido) {
    return (
      <>
        <PageHeader title="Borrador no disponible" description="Este folio no corresponde a un borrador de la sesión de prueba." />
        <Link to="/medicos/pedidos">Volver a Mis pedidos</Link>
      </>
    )
  }
  return <FormularioPedido key={pedido.folio} previo={pedido} guardar={guardar} />
}

export function FormularioPedido({ previo, guardar }: { previo?: PedidoDemo; guardar: GuardarPedido }) {
  const [articulo, setArticulo] = useState<string>(previo?.articulo ?? '')
  const [cantidad, setCantidad] = useState(String(previo?.cantidad ?? '1'))
  const [revision, setRevision] = useState<ReturnType<typeof prepararPedido>>()
  const [error, setError] = useState(false)

  function revisar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos = prepararPedido(articulo, cantidad)
    if (datos) setRevision(datos)
    else setError(true)
  }

  function guardarBorrador() {
    const datos = prepararPedido(articulo, cantidad)
    if (datos) guardar(datos, 'borrador', previo?.folio)
    else setError(true)
  }

  return (
    <>
      <Link className="portal-medico__volver" to="/medicos/pedidos"><ArrowLeft size={17} aria-hidden="true" />Mis pedidos</Link>
      {revision ? (
        <>
          <PageHeader title="Revisar pedido" description="Comprueba los datos antes de confirmar el envío simulado." />
          <section className="panel portal-medico__captura" aria-label="Resumen del pedido">
            <dl className="portal-medico__resumen">
              <div><dt>Artículo</dt><dd>{catalogoDemo.find(({ id }) => id === revision.articulo)?.nombre}</dd></div>
              <div><dt>Cantidad</dt><dd>{revision.cantidad}</dd></div>
              {previo && <div><dt>Folio</dt><dd>{previo.folio}</dd></div>}
            </dl>
            <div className="portal-medico__acciones">
              <button type="button" className="button button--primary" onClick={() => guardar(revision, 'enviado', previo?.folio)}>Confirmar envío de prueba</button>
              <button type="button" className="button portal-medico-secundario" onClick={() => setRevision(undefined)}>Volver a editar</button>
            </div>
          </section>
        </>
      ) : (
        <>
          <PageHeader title={previo ? 'Editar borrador' : 'Nuevo pedido'} description="Selecciona un artículo ficticio y revisa la cantidad." />
          <form className="panel portal-medico__captura" onSubmit={revisar}>
            <label htmlFor="pedido-articulo">Artículo de prueba</label>
            <select id="pedido-articulo" required value={articulo} onChange={(e) => { setArticulo(e.target.value); setError(false) }}>
              <option value="">Selecciona un artículo</option>
              {catalogoDemo.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
            </select>
            <label htmlFor="pedido-cantidad">Cantidad</label>
            <input id="pedido-cantidad" type="number" min={1} max={99} step={1} required
              value={cantidad} onChange={(e) => { setCantidad(e.target.value); setError(false) }} />
            {error && <p className="ingreso__error" role="alert">Selecciona un artículo y una cantidad entera de 1 a 99.</p>}
            <div className="portal-medico__acciones">
              <button className="button button--primary" type="submit">Revisar pedido</button>
              <button className="button portal-medico-secundario" type="button" onClick={guardarBorrador}>Guardar borrador</button>
            </div>
          </form>
        </>
      )}
    </>
  )
}
