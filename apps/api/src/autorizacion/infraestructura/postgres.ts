import type { Pool, QueryResultRow } from 'pg'
import { crearPersistenciaAutorizacion } from '../aplicacion/persistencia.ts'
import type { Catalogo, Permiso, PoliticaNueva, Puesto, RepositorioAutorizacion, Rol } from '../aplicacion/repositorio.ts'
import { ErrorPersistenciaAutorizacion } from '../dominio/persistencia.ts'
import type { CodigoPersistencia } from '../dominio/persistencia.ts'

const restricciones = new Map<string, CodigoPersistencia>([
  ['aut_vigencia_solapada', 'solapamiento'],
  ['aut_revision_obsoleta', 'revision_obsoleta'],
  ['aut_activacion_obsoleta', 'revision_obsoleta'],
  ['aut_transicion_invalida', 'transicion_invalida'],
  ['aut_dependencias_inactivas', 'dependencias_inactivas'],
  ['aut_puesto_sede_no_disponible', 'dependencias_inactivas'],
  ['aut_politica_catalogo_activo', 'politica_incompatible'],
  ['aut_politica_incompatible', 'politica_incompatible'],
])

export function errorAutorizacionPostgres(error: unknown): ErrorPersistenciaAutorizacion {
  const e = error as { constraint?: string; code?: string } | null
  const razon = restricciones.get(e?.constraint ?? '')
  if (razon) return new ErrorPersistenciaAutorizacion(razon)
  switch (e?.code) {
    case '23503': return new ErrorPersistenciaAutorizacion('referencia_invalida')
    case '23505': return new ErrorPersistenciaAutorizacion('duplicado')
    case '23502':
    case '23514':
    case '22003':
    case '22P02': return new ErrorPersistenciaAutorizacion('entrada_invalida')
    case 'P0002': return new ErrorPersistenciaAutorizacion('ausente')
    case '40001':
    case '40P01':
    case '55P03': return new ErrorPersistenciaAutorizacion('conflicto_transaccional')
    default: return new ErrorPersistenciaAutorizacion('persistencia_no_disponible')
  }
}

const columnasPermiso = 'id, tipo_recurso AS "tipoRecurso", accion, modulo, ambito, estado'
const columnasRol = 'id, clave, nombre, estado'
const columnasPuesto = 'id, clave, nombre, descripcion, distribucion, estado'

function repositorioPostgres(pool: Pick<Pool, 'query'>, compatibilidad: { guardas: string; implementacion: string }): RepositorioAutorizacion {
  async function consultar<T extends QueryResultRow>(sql: string, valores: unknown[] = []) {
    try {
      return await pool.query<T>(sql, valores)
    } catch (error) {
      throw errorAutorizacionPostgres(error)
    }
  }

  async function actualizar(sql: string, valores: unknown[]) {
    const resultado = await consultar(sql, valores)
    if (resultado.rowCount !== 1) throw new ErrorPersistenciaAutorizacion('ausente')
  }

  return {
    async crearRol({ id, clave, nombre }) {
      return (await consultar<Rol>(`
        INSERT INTO cbc_infra.aut_roles (id,clave,nombre) VALUES ($1,$2,$3) RETURNING ${columnasRol}
      `, [id,clave,nombre.trim()])).rows[0]!
    },
    async consultarRol(id) {
      return (await consultar<Rol>(`SELECT ${columnasRol} FROM cbc_infra.aut_roles WHERE id = $1`, [id])).rows[0]
    },
    async cambiarEstadoRol(id, estado) {
      await actualizar('UPDATE cbc_infra.aut_roles SET estado = $2 WHERE id = $1', [id,estado])
    },
    async crearPermiso({ id, tipoRecurso, accion, modulo, ambito }) {
      return (await consultar<Permiso>(`
        INSERT INTO cbc_infra.aut_permisos (id,tipo_recurso,accion,modulo,ambito)
        VALUES ($1,$2,$3,$4,$5) RETURNING ${columnasPermiso}
      `, [id,tipoRecurso,accion,modulo,ambito])).rows[0]!
    },
    async consultarPermiso(id) {
      return (await consultar<Permiso>(`SELECT ${columnasPermiso} FROM cbc_infra.aut_permisos WHERE id = $1`, [id])).rows[0]
    },
    async crearPuesto({ id, clave, nombre, descripcion, distribucion }) {
      return (await consultar<Puesto>(`
        INSERT INTO cbc_infra.organizacion_puestos (id,clave,nombre,descripcion,distribucion)
        VALUES ($1,$2,$3,$4,$5) RETURNING ${columnasPuesto}
      `, [id,clave,nombre.trim(),descripcion,distribucion])).rows[0]!
    },
    async consultarPuesto(id) {
      return (await consultar<Puesto>(`
        SELECT ${columnasPuesto} FROM cbc_infra.organizacion_puestos WHERE id = $1
      `, [id])).rows[0]
    },
    async editarPuesto(id, nombre, descripcion, estado) {
      await actualizar(`
        UPDATE cbc_infra.organizacion_puestos SET nombre = $2, descripcion = $3, estado = $4 WHERE id = $1
      `, [id,nombre.trim(),descripcion,estado])
    },
    async crearAdscripcion({ id, asignacionId, usuarioId, laboratorioId, areaId, inicio, fin }) {
      await consultar(`
        INSERT INTO cbc_infra.organizacion_adscripciones
          (id,asignacion_id,usuario_id,laboratorio_id,area_id,inicio,fin) VALUES ($1,$2,$3,$4,$5,$6,$7)
      `, [id,asignacionId,usuarioId,laboratorioId,areaId,inicio,fin])
    },
    async crearOcupacion({ id, asignacionId, usuarioId, laboratorioId, puestoId, alcance, inicio, fin }) {
      const area = alcance.tipo === 'area' ? alcance : null
      await consultar(`
        INSERT INTO cbc_infra.organizacion_ocupaciones
          (id,asignacion_id,usuario_id,laboratorio_id,puesto_id,adscripcion_id,area_id,inicio,fin)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      `, [id,asignacionId,usuarioId,laboratorioId,puestoId,area?.adscripcionId,area?.areaId,inicio,fin])
    },
    async crearCatalogo(id, sugerencias) {
      const filas = sugerencias.map(s => ({ puesto_id: s.puestoId, rol_id: s.rolId }))
        .sort((a, b) => a.puesto_id.localeCompare(b.puesto_id) || a.rol_id.localeCompare(b.rol_id))
      await consultar('SELECT cbc_infra.aut_crear_catalogo($1,$2::jsonb)', [id,JSON.stringify(filas)])
    },
    async consultarCatalogo(id) {
      return (await consultar<Catalogo>(`
        SELECT id, numero::text, huella,
          ARRAY(SELECT row_to_json(r) FROM (
            SELECT rol_id AS id,clave,nombre,estado FROM cbc_infra.aut_catalogo_roles
            WHERE catalogo_id = c.id ORDER BY rol_id
          ) r) AS roles,
          ARRAY(SELECT row_to_json(p) FROM (
            SELECT permiso_id AS id,tipo_recurso AS "tipoRecurso",accion,modulo,ambito,estado
            FROM cbc_infra.aut_catalogo_permisos WHERE catalogo_id = c.id ORDER BY permiso_id
          ) p) AS permisos,
          ARRAY(SELECT row_to_json(s) FROM (
            SELECT puesto_id AS "puestoId",rol_id AS "rolId"
            FROM cbc_infra.aut_catalogo_puestos_roles WHERE catalogo_id = c.id ORDER BY puesto_id,rol_id
          ) s) AS sugerencias
        FROM cbc_infra.aut_catalogos c WHERE id = $1
      `, [id])).rows[0]
    },
    async crearPolitica({ id, catalogoId, guardas, implementacion, relaciones }) {
      const filas = relaciones.map(r => ({ rol_id: r.rolId, permiso_id: r.permisoId }))
      await consultar('SELECT cbc_infra.aut_crear_politica($1,$2,$3,$4,$5::jsonb)',
        [id,catalogoId,guardas,implementacion,JSON.stringify(filas)])
    },
    async consultarPolitica(id) {
      return (await consultar<PoliticaNueva>(`
        SELECT id, catalogo_id AS "catalogoId", guardas, implementacion,
          ARRAY(SELECT row_to_json(r) FROM (
            SELECT rol_id AS "rolId", permiso_id AS "permisoId"
            FROM cbc_infra.aut_rol_permiso WHERE politica_id = p.id ORDER BY rol_id,permiso_id
          ) r) AS relaciones
        FROM cbc_infra.aut_politicas p WHERE id = $1
      `, [id])).rows[0]
    },
    async activarPolitica(id, esperada) {
      return (await consultar<{ revision: string }>(
        'SELECT cbc_infra.aut_activar_politica($1,$2,$3,$4)::text AS revision',
        [id,esperada,compatibilidad.guardas,compatibilidad.implementacion],
      )).rows[0]!.revision
    },
    async consultarActivacion() {
      return (await consultar<{ revision: string; politicaId: string | null }>(`
        SELECT a.revision::text, a.politica_id AS "politicaId"
        FROM cbc_infra.aut_politica_comun p JOIN cbc_infra.aut_activaciones a ON a.revision = p.activacion
      `)).rows[0]
    },
    async conceder({ id, rolId, asignacionId, usuarioId, laboratorioId, alcance, ocupacionId, inicio, fin, referencia }) {
      const area = alcance.tipo === 'area' ? alcance : null
      return (await consultar<{ revision: number }>(
        'SELECT cbc_infra.aut_conceder($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) AS revision',
        [id,rolId,asignacionId,usuarioId,laboratorioId,alcance.tipo,area?.areaId,area?.adscripcionId,
          ocupacionId,inicio,fin,referencia.trim()],
      )).rows[0]!.revision
    },
    async revisarConcesion(cambio) {
      const periodo = cambio.accion === 'reprogramar' ? cambio : null
      return (await consultar<{ revision: number }>(
        'SELECT cbc_infra.aut_revisar_concesion($1,$2,$3,$4,$5,$6) AS revision',
        [cambio.id,cambio.accion,cambio.revisionEsperada,periodo?.inicio,periodo?.fin,cambio.referencia.trim()],
      )).rows[0]!.revision
    },
    async listarVigentes(usuarioId, laboratorioId) {
      return (await consultar<Awaited<ReturnType<RepositorioAutorizacion['listarVigentes']>>[number]>(`
        SELECT id, rol_id AS "rolId", revision, laboratorio_id AS "laboratorioId",
          area_id AS "areaId", inicio, fin FROM cbc_infra.aut_concesiones_vigentes
        WHERE usuario_id = $1 AND laboratorio_id = $2 ORDER BY id
      `, [usuarioId,laboratorioId])).rows
    },
    async consultarHistorial(id, laboratorioId) {
      return (await consultar<Awaited<ReturnType<RepositorioAutorizacion['consultarHistorial']>>[number]>(`
        SELECT v.numero,v.inicio,v.fin,v.estado,v.revocada_en AS "revocadaEn",v.referencia,v.generaciones
        FROM cbc_infra.aut_concesion_revisiones v
        JOIN cbc_infra.aut_concesiones c ON c.id = v.concesion_id
        WHERE c.id = $1 AND c.laboratorio_id = $2 ORDER BY v.numero
      `, [id,laboratorioId])).rows
    },
  }
}

// Composición interna. La API HTTP no monta ni expone este puerto.
export function crearPersistenciaAutorizacionPostgres(
  pool: Pick<Pool, 'query'>,
  compatibilidad: { guardas: string; implementacion: string },
): RepositorioAutorizacion {
  return crearPersistenciaAutorizacion(repositorioPostgres(pool, compatibilidad))
}
