import { createHash, randomBytes } from 'node:crypto'
import { ErrorIdentidad } from '../dominio/modelo.ts'
import type { ProveedorOidc, RepositorioIdentidades, RepositorioPrelogin, RepositorioSesiones } from './puertos.ts'

const secreto = () => randomBytes(32).toString('base64url')
const hash = (valor: string) => createHash('sha256').update(valor).digest('hex')

type Duraciones = {
  preloginSegundos: number
  inactividadSegundos: number
  absolutoSegundos: number
}

export function crearIdentidad(
  proveedor: ProveedorOidc,
  prelogins: RepositorioPrelogin,
  identidades: RepositorioIdentidades,
  sesiones: RepositorioSesiones,
  duraciones: Duraciones,
) {
  async function inicio() {
    const estado = secreto()
    const navegador = secreto()
    const nonce = secreto()
    const verificador = secreto()
    const autorizacion = await proveedor.preparar(estado, nonce, verificador)
    await prelogins.guardarPrelogin(
      { navegadorHash: hash(navegador), estadoHash: hash(estado), nonce, verificador },
      duraciones.preloginSegundos,
    )
    return { navegador, autorizacion }
  }

  async function retorno(callback: URL, navegador?: string, sesionAnterior?: string) {
    const estados = callback.searchParams.getAll('state')
    if (!navegador || estados.length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(estados[0] ?? '')) {
      throw new ErrorIdentidad('solicitud_identidad_invalida')
    }
    const estado = estados[0]!
    const transaccion = await prelogins.consumirPrelogin(hash(navegador), hash(estado))
    if (!transaccion) throw new ErrorIdentidad('solicitud_identidad_invalida')

    const externa = await proveedor.verificar(callback, estado, transaccion)
    const vinculo = await identidades.vinculoActivo(externa)
    if (!vinculo) throw new ErrorIdentidad('solicitud_identidad_invalida')

    const sesion = secreto()
    await sesiones.limpiarSesiones()
    const creada = await sesiones.crearSesion({
      sesionHash: hash(sesion),
      sesionAnteriorHash: sesionAnterior ? hash(sesionAnterior) : undefined,
      vinculo,
      federada: externa.oidc && transaccion.creadoEn ? {
        emisor: externa.emisor,
        sujeto: externa.sujeto,
        cliente: externa.oidc.cliente,
        sid: externa.oidc.sid,
        origenEn: new Date(Math.min(externa.oidc.emitidoEn.getTime(), transaccion.creadoEn.getTime())),
      } : undefined,
      csrf: secreto(),
      autenticarHasta: externa.autenticarHasta,
      inactividadSegundos: duraciones.inactividadSegundos,
      absolutoSegundos: duraciones.absolutoSegundos,
    })
    if (!creada) throw new ErrorIdentidad('solicitud_identidad_invalida')
    return sesion
  }

  async function autenticar(sesion?: string) {
    const actor = sesion ? await sesiones.usarSesion(hash(sesion), duraciones.inactividadSegundos) : undefined
    if (!actor) throw new ErrorIdentidad('autenticacion_requerida')
    return actor
  }

  async function salir(sesion: string | undefined, csrf: string | undefined) {
    if (!sesion) return

    if (await sesiones.revocarSesion(hash(sesion), csrf) === 'csrf_invalido') {
      throw new ErrorIdentidad('solicitud_no_permitida')
    }
  }

  return { inicio, retorno, autenticar, salir }
}

export type IdentidadAplicacion = ReturnType<typeof crearIdentidad>
