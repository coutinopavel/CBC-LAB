import { Link } from 'react-router-dom'
import { nombreAplicacion } from '../../app/config/marca.ts'

export function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link className="brand" to="/" aria-label={nombreAplicacion + ', ir al Dashboard'} onClick={onClick}>
      <strong className="brand__name">{nombreAplicacion}</strong>
    </Link>
  )
}
