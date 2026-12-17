import { useRef, useState } from 'react'
import { LogOut } from 'lucide-react'
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { AccesoMedico, MarcaMedica, SolicitudMedica } from './AccesoMedico.tsx'
import { EditarPedido, FormularioPedido, MisPedidos, type GuardarPedido } from './PedidosMedicos.tsx'
import type { PedidoDemo } from './demo.ts'
import './portalMedico.css'

export function PortalMedico() {
  const [sesion, setSesion] = useState(false)
  const [solicitada, setSolicitada] = useState(false)
  const [pedidos, setPedidos] = useState<PedidoDemo[]>([])
  const siguienteFolio = useRef(1)
  const [aviso, setAviso] = useState('')
  const navigate = useNavigate()

  const guardar: GuardarPedido = (datos, estado, folio) => {
    const codigo = folio ?? `PED-DEMO-${String(siguienteFolio.current++).padStart(3, '0')}`
    const pedido = { ...datos, folio: codigo, estado }
    setPedidos((anteriores) => [pedido, ...anteriores.filter((p) => p.folio !== codigo)])
    setAviso(estado === 'borrador' ? `Borrador ${codigo} guardado.` : `Envío simulado confirmado para ${codigo}.`)
    void navigate('/medicos/pedidos', { replace: true })
  }

  if (!sesion) {
    return (
      <Routes>
        <Route path="solicitar-acceso" element={<SolicitudMedica solicitada={solicitada} onSolicitar={() => setSolicitada(true)} />} />
        <Route path="*" element={<AccesoMedico onIngresar={() => setSesion(true)} />} />
      </Routes>
    )
  }

  return (
    <div className="portal-medico">
      <header className="portal-medico__cabecera">
        <MarcaMedica />
        <nav aria-label="Portal para médicos">
          <NavLink to="/medicos/pedidos" end>Mis pedidos</NavLink>
          <NavLink to="/medicos/pedidos/nuevo">Nuevo pedido</NavLink>
        </nav>
        <button type="button" className="button portal-medico-secundario" onClick={() => {
          setSesion(false)
          void navigate('/medicos', { replace: true })
        }}><LogOut size={17} aria-hidden="true" />Cerrar sesión</button>
      </header>
      <main className="portal-medico__contenido">
        <p className="portal-medico__nota">Demostración · Los pedidos son ficticios y se pierden al recargar.</p>
        <Routes>
          <Route index element={<Navigate to="/medicos/pedidos" replace />} />
          <Route path="pedidos" element={<MisPedidos pedidos={pedidos} aviso={aviso} />} />
          <Route path="pedidos/nuevo" element={<FormularioPedido key="nuevo" guardar={guardar} />} />
          <Route path="pedidos/:folio" element={<EditarPedido pedidos={pedidos} guardar={guardar} />} />
          <Route path="*" element={<Navigate to="/medicos/pedidos" replace />} />
        </Routes>
      </main>
    </div>
  )
}
