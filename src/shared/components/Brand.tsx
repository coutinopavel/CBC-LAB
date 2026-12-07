import { Hexagon } from 'lucide-react'
import { Link } from 'react-router-dom'

interface BrandProps {
  compact?: boolean
  onClick?: () => void
}

export function Brand({ compact = false, onClick }: BrandProps) {
  return (
    <Link className="brand" to="/" aria-label="CBC-LAB, ir al Dashboard" onClick={onClick}>
      <span className="brand__mark" aria-hidden="true">
        <Hexagon size={23} strokeWidth={1.7} />
        <span>CB</span>
      </span>
      {!compact && (
        <span className="brand__copy">
          <strong>CBC-LAB</strong>
          <small>Operaciones de laboratorio</small>
        </span>
      )}
    </Link>
  )
}
