import { randomUUID } from 'node:crypto'
import pg from 'pg'
import type { Pool, PoolClient } from 'pg'
import { enTransaccion } from '../../postgres/transaccion.ts'
import { crearCasosOrganizacion } from '../aplicacion/casosDeUso.ts'
import type { CasosOrganizacion } from '../aplicacion/casosDeUso.ts'
import type { DatosCreacion, RepositorioEntidad, RepositoriosOrganizacion } from '../aplicacion/repositorios.ts'
import { ErrorOrganizacion } from '../dominio/entidades.ts'
import type { Area, Asignacion, EntidadOrganizacional, Laboratorio, UsuarioInterno } from '../dominio/entidades.ts'

type Conexion = Pick<PoolClient, 'query'>

const laboratorio = 'cbc_infra.organizacion_laboratorios'
const area = 'cbc_infra.organizacion_areas'
const usuario = 'cbc_infra.organizacion_usuarios'
const asignacion = 'cbc_infra.organizacion_asignaciones'
type Tabla = typeof laboratorio | typeof area | typeof usuario | typeof asignacion

const columnasBase = 'id, estado, creado_en AS "creadoEn", actualizado_en AS "actualizadoEn"'
const columnasNombre = columnasBase + ', nombre'
const columnasArea = columnasNombre + ', laboratorio_id AS "laboratorioId"'
const columnasAsignacion = columnasBase + ', laboratorio_id AS "laboratorioId", usuario_id AS "usuarioId"'

function traducirCreacion(error: unknown): never {
  if (error instanceof pg.DatabaseError) {
    if (error.code === '23505') {
      throw new ErrorOrganizacion(error.constraint === 'organizacion_asignacion_usuario_lab_unica'
        ? 'asignacion_duplicada' : 'identidad_duplicada')
    }
    if (error.code === '23503') {
      if (error.constraint === 'organizacion_asignacion_usuario_fk') {
        throw new ErrorOrganizacion('usuario_inexistente')
      }
      if (error.constraint === 'organizacion_area_laboratorio_fk'
        || error.constraint === 'organizacion_asignacion_laboratorio_fk') {
        throw new ErrorOrganizacion('laboratorio_inexistente')
      }
    }
  }
  throw error
}

function repositorio<T extends EntidadOrganizacional>(
  conexion: Conexion,
  tabla: Tabla,
  columnas: string,
  insercion: string,
  valores: (datos: DatosCreacion<T>) => string[],
): RepositorioEntidad<T> {
  return {
    async crear(datos) {
      try {
        const resultado = await conexion.query<T>(
          'INSERT INTO ' + tabla + ' ' + insercion + ' RETURNING ' + columnas, valores(datos),
        )
        return resultado.rows[0]
      } catch (error) {
        traducirCreacion(error)
      }
    },
    async buscarPorId(id) {
      const resultado = await conexion.query<T>('SELECT ' + columnas + ' FROM ' + tabla + ' WHERE id = $1', [id])
      return resultado.rows[0] ?? null
    },
    async cambiarEstado(id, estado) {
      const resultado = await conexion.query<T>(
        'UPDATE ' + tabla + ' SET estado = $2 WHERE id = $1 RETURNING ' + columnas, [id, estado],
      )
      return resultado.rows[0] ?? null
    },
  }
}

function crearRepositorios(conexion: Conexion): RepositoriosOrganizacion {
  const insertarNombre = '(id, nombre) VALUES ($1, $2)'
  return {
    laboratorios: repositorio<Laboratorio>(conexion, laboratorio, columnasNombre, insertarNombre,
      ({ id, nombre }) => [id, nombre]),
    usuarios: repositorio<UsuarioInterno>(conexion, usuario, columnasNombre, insertarNombre,
      ({ id, nombre }) => [id, nombre]),
    areas: {
      ...repositorio<Area>(conexion, area, columnasArea, '(id, laboratorio_id, nombre) VALUES ($1, $2, $3)',
        ({ id, laboratorioId, nombre }) => [id, laboratorioId, nombre]),
      async listarPorLaboratorio(id) {
        const resultado = await conexion.query<Area>(
          'SELECT ' + columnasArea + ' FROM ' + area + ' WHERE laboratorio_id = $1 ORDER BY id', [id],
        )
        return resultado.rows
      },
    },
    asignaciones: {
      ...repositorio<Asignacion>(
        conexion, asignacion, columnasAsignacion, '(id, usuario_id, laboratorio_id) VALUES ($1, $2, $3)',
        ({ id, usuarioId, laboratorioId }) => [id, usuarioId, laboratorioId],
      ),
      async listarPorLaboratorio(id) {
        const resultado = await conexion.query<Asignacion>(
          'SELECT ' + columnasAsignacion + ' FROM ' + asignacion + ' WHERE laboratorio_id = $1 ORDER BY id', [id],
        )
        return resultado.rows
      },
      async listarPorUsuario(id) {
        const resultado = await conexion.query<Asignacion>(
          'SELECT ' + columnasAsignacion + ' FROM ' + asignacion + ' WHERE usuario_id = $1 ORDER BY id', [id],
        )
        return resultado.rows
      },
    },
  }
}

export function crearOrganizacionPostgres(pool: Pool, generarId: () => string = randomUUID) {
  const crearCasos = (conexion: Conexion) => crearCasosOrganizacion(crearRepositorios(conexion), generarId)
  return {
    casos: crearCasos(pool),
    ejecutarEnTransaccion<T>(operar: (casos: CasosOrganizacion) => Promise<T>): Promise<T> {
      return enTransaccion(pool, (cliente) => operar(crearCasos(cliente)))
    },
  }
}
