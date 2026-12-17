import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown, Eye, EyeOff, UserRound } from 'lucide-react'
import { nombreAplicacion } from '../config/marca.ts'
import { autenticarDemo, claveDemo, perfilesDemo, type PerfilDemo } from './perfilesDemo.ts'

export function IngresoDemo({ onIngresar }: { onIngresar: (perfil: PerfilDemo) => void }) {
  const [id, setId] = useState('')
  const [clave, setClave] = useState('')
  const [mostrar, setMostrar] = useState(false)
  const [error, setError] = useState(false)
  const campoClave = useRef<HTMLInputElement>(null)

  function ingresar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const perfil = autenticarDemo(id, clave)
    if (perfil) onIngresar(perfil)
    else setError(true)
  }

  return (
    <main className="ingreso">
      <div className="ingreso__marca">
        <strong>{nombreAplicacion}</strong>
      </div>
      <section className="ingreso__panel" aria-labelledby="ingreso-titulo">
        <div className="ingreso__icono"><UserRound size={22} aria-hidden="true" /></div>
        <h1 id="ingreso-titulo">Iniciar sesión</h1>
        <p className="page-description">Ingresa con tu ID y contraseña de demostración.</p>
        <form className="ingreso__formulario" onSubmit={ingresar}>
          <label htmlFor="ingreso-id">ID de usuario</label>
          <input id="ingreso-id" autoComplete="username" autoCapitalize="characters" spellCheck={false}
            placeholder="ID-S-001" value={id} required aria-invalid={error}
            onChange={(evento) => { setId(evento.target.value); setError(false) }} />
          <label htmlFor="ingreso-clave">Contraseña</label>
          <div className="ingreso__clave">
            <input ref={campoClave} id="ingreso-clave" type={mostrar ? 'text' : 'password'} autoComplete="off"
              value={clave} required aria-invalid={error}
              onChange={(evento) => { setClave(evento.target.value); setError(false) }} />
            <button type="button" className="icon-button" aria-label={mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={() => setMostrar(!mostrar)}>
              {mostrar ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {error && <p className="ingreso__error" role="alert">El ID o la contraseña de demostración son incorrectos.</p>}
          <button className="button button--primary ingreso__enviar" type="submit">Ingresar <ArrowRight size={17} aria-hidden="true" /></button>
        </form>
        <div className="portal-medico-acceso__enlaces"><Link to="/medicos">Portal para médicos</Link></div>
        <details className="ingreso__perfiles">
          <summary>Perfiles de prueba <ChevronDown size={16} aria-hidden="true" /></summary>
          <p>Todos usan la contraseña de prueba <code>{claveDemo}</code>.</p>
          <ul>
            {perfilesDemo.map((perfil) => (
              <li key={perfil.id}>
                <button type="button" onClick={() => { setId(perfil.id); setError(false); campoClave.current?.focus() }}>
                  <span>{perfil.nombre}{!perfil.administrador && <small>{perfil.sede}</small>}</span><code>{perfil.id}</code>
                </button>
              </li>
            ))}
          </ul>
        </details>
      </section>
      <p className="ingreso__aviso">Entorno de demostración · Usa solo datos ficticios.</p>
    </main>
  )
}
