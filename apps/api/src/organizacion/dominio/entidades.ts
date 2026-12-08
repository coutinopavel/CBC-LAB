export type EstadoAdministrativo = 'activo' | 'inactivo'

export interface EntidadOrganizacional {
  readonly id: string
  readonly estado: EstadoAdministrativo
  readonly creadoEn: Date
  readonly actualizadoEn: Date
}

export interface Laboratorio extends EntidadOrganizacional {
  readonly nombre: string
}

export interface Area extends EntidadOrganizacional {
  readonly laboratorioId: string
  readonly nombre: string
}

export interface UsuarioInterno extends EntidadOrganizacional {
  readonly nombre: string
}

export interface Asignacion extends EntidadOrganizacional {
  readonly usuarioId: string
  readonly laboratorioId: string
}

const mensajes = {
  id_invalido: 'La identidad interna debe ser un UUID.',
  nombre_invalido: 'El nombre debe contener texto y tener como máximo 120 caracteres.',
  estado_invalido: 'El estado administrativo debe ser activo o inactivo.',
  identidad_duplicada: 'Ya existe una entidad con esa identidad interna.',
  laboratorio_inexistente: 'El laboratorio indicado no existe.',
  usuario_inexistente: 'El usuario interno indicado no existe.',
  asignacion_duplicada: 'Ya existe una asignación para el usuario y el laboratorio.',
} as const

export class ErrorOrganizacion extends Error {
  readonly codigo: keyof typeof mensajes

  constructor(codigo: keyof typeof mensajes) {
    super(mensajes[codigo])
    this.name = 'ErrorOrganizacion'
    this.codigo = codigo
  }
}

export function validarId(valor: string): string {
  if (typeof valor !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(valor)) {
    throw new ErrorOrganizacion('id_invalido')
  }
  return valor.toLowerCase()
}

export function validarNombre(valor: string): string {
  if (typeof valor !== 'string') throw new ErrorOrganizacion('nombre_invalido')
  const nombre = valor.trim()
  if (!nombre || nombre.includes('\0') || [...nombre].length > 120) {
    throw new ErrorOrganizacion('nombre_invalido')
  }
  return nombre
}

export function validarEstado(valor: EstadoAdministrativo): EstadoAdministrativo {
  if (valor !== 'activo' && valor !== 'inactivo') throw new ErrorOrganizacion('estado_invalido')
  return valor
}
