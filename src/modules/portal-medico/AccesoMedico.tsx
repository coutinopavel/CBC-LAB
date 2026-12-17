import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, ClipboardCheck, Eye, EyeOff, Stethoscope } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { nombreAplicacion } from '../../app/config/marca.ts'
import { cuentaMedicaDemo, esIngresoMedicoDemo } from './demo.ts'

export function MarcaMedica() {
  return (
    <div className="ingreso__marca">
      <strong>{nombreAplicacion}</strong>
      <span>Portal para médicos</span>
    </div>
  )
}

export function AccesoMedico({ onIngresar }: { onIngresar: () => void }) {
  const [id, setId] = useState('')
  const [clave, setClave] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState(false)
  const campoClave = useRef<HTMLInputElement>(null)

  function ingresar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (esIngresoMedicoDemo(id, clave)) onIngresar()
    else setError(true)
  }

  return (
    <main className="ingreso portal-medico-acceso">
      <MarcaMedica />
      <section className="ingreso__panel" aria-labelledby="acceso-medico">
        <div className="ingreso__icono"><Stethoscope size={22} aria-hidden="true" /></div>
        <h1 id="acceso-medico">Acceso para médicos</h1>
        <p className="page-description">Crea pedidos de prueba y consulta su estado.</p>
        <form className="ingreso__formulario" onSubmit={ingresar}>
          <label htmlFor="medico-id">Correo o cédula profesional</label>
          <input id="medico-id" autoComplete="username" autoCapitalize="none" spellCheck={false} required
            value={id} aria-invalid={error} onChange={(e) => { setId(e.target.value); setError(false) }} />
          <label htmlFor="medico-clave">Contraseña</label>
          <div className="ingreso__clave">
            <input ref={campoClave} id="medico-clave" type={visible ? 'text' : 'password'} autoComplete="off" required
              value={clave} aria-invalid={error} onChange={(e) => { setClave(e.target.value); setError(false) }} />
            <button type="button" className="icon-button" aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          {error && <p role="alert" className="ingreso__error">El identificador o la contraseña de demostración son incorrectos.</p>}
          <button type="submit" className="button button--primary ingreso__enviar">
            Ingresar <ArrowRight size={17} aria-hidden="true" />
          </button>
        </form>
        <div className="portal-medico-acceso__enlaces">
          <Link to="/medicos/solicitar-acceso">Solicitar acceso</Link>
          <Link to="/">Acceso del personal</Link>
        </div>
        <details className="ingreso__perfiles portal-medico-acceso__demo">
          <summary>Cuenta de prueba</summary>
          <dl>
            <div><dt>Correo</dt><dd>{cuentaMedicaDemo.correo}</dd></div>
            <div><dt>Cédula</dt><dd>{cuentaMedicaDemo.cedula}</dd></div>
            <div><dt>Contraseña</dt><dd>{cuentaMedicaDemo.clave}</dd></div>
          </dl>
          <button type="button" className="button portal-medico-secundario" onClick={() => {
            setId(cuentaMedicaDemo.cedula)
            setError(false)
            campoClave.current?.focus()
          }}>Usar cédula de prueba</button>
        </details>
      </section>
      <p className="ingreso__aviso">Demostración · Usa solo datos ficticios.</p>
    </main>
  )
}

export function SolicitudMedica({ solicitada, onSolicitar }: { solicitada: boolean; onSolicitar: () => void }) {
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [cedula, setCedula] = useState('')
  const [error, setError] = useState(false)
  const navigate = useNavigate()

  function solicitar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!nombre.trim() || !correo.trim().toLowerCase().endsWith('@ejemplo.test') || !/^DEMO-\d{6}$/i.test(cedula.trim())) {
      setError(true)
      return
    }
    onSolicitar()
  }

  return (
    <main className="ingreso portal-medico-acceso">
      <MarcaMedica />
      <section className="ingreso__panel" aria-labelledby="solicitar-medico">
        <div className="ingreso__icono"><ClipboardCheck size={22} aria-hidden="true" /></div>
        <h1 id="solicitar-medico">{solicitada ? 'Solicitud en revisión' : 'Solicitar acceso'}</h1>
        {solicitada ? (
          <>
            <p role="status" className="page-description">La solicitud de demostración quedó pendiente. El alta real requeriría revisar la cédula y vincularla al titular.</p>
            <button type="button" className="button button--primary ingreso__enviar" onClick={() => {
              void navigate('/medicos')
            }}>Volver al ingreso</button>
          </>
        ) : (
          <>
            <p className="page-description">Usa un nombre ficticio, un correo <strong>@ejemplo.test</strong> y una cédula de prueba con formato <strong>DEMO-000002</strong>.</p>
            <form className="ingreso__formulario" onSubmit={solicitar}>
              <label htmlFor="solicitud-nombre">Nombre completo ficticio</label>
              <input id="solicitud-nombre" autoComplete="off" maxLength={100} required
                value={nombre} onChange={(e) => { setNombre(e.target.value); setError(false) }} />
              <label htmlFor="solicitud-correo">Correo de prueba</label>
              <input id="solicitud-correo" type="email" autoComplete="off" maxLength={100} required
                value={correo} onChange={(e) => { setCorreo(e.target.value); setError(false) }} />
              <label htmlFor="solicitud-cedula">Cédula de prueba</label>
              <input id="solicitud-cedula" autoComplete="off" maxLength={11} required
                value={cedula} onChange={(e) => { setCedula(e.target.value); setError(false) }} />
              {error && <p role="alert" className="ingreso__error">Verifica que el correo y la cédula usen los formatos de prueba indicados.</p>}
              <button type="submit" className="button button--primary ingreso__enviar">Enviar solicitud de prueba</button>
              <button type="button" className="button portal-medico-secundario" onClick={() => {
                setNombre('Profesional de ejemplo'); setCorreo('solicitud@ejemplo.test'); setCedula('DEMO-000002'); setError(false)
              }}>Completar con datos ficticios</button>
            </form>
            <div className="portal-medico-acceso__enlaces"><Link to="/medicos">Volver al ingreso</Link></div>
          </>
        )}
      </section>
      <p className="ingreso__aviso">Demostración · La solicitud queda en esta sesión de prueba.</p>
    </main>
  )
}
