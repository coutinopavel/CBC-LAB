import type { Pool } from 'pg'
import { crearEvaluadorAutorizacion } from '../aplicacion/evaluador.ts'
import type { RepositorioEvaluacionAutorizacion, ResolverRecursoAutorizacion } from '../aplicacion/evaluador.ts'
import type { LecturaAutorizacion, PerfilEvaluacion } from '../dominio/evaluacion.ts'

interface ConexionLectura {
  query(sql: string, valores: (string | null)[]): Promise<{ rows: LecturaAutorizacion[] }>
}

// Una sentencia comparte snapshot y reloj con aut_concesiones_vigentes.
export function consultaLecturaAutorizacion(
  alcance: 'parametros' | 'recurso-demo' = 'parametros',
) {
  const sede = alcance === 'parametros' ? '$2::uuid' : 'recurso.laboratorio_id'
  const area = alcance === 'parametros' ? '$3::uuid' : 'recurso.area_id'
  const [tipo, accion] = alcance === 'parametros' ? ['$4', '$5'] : ['$2', '$3']
  return `
  WITH vigente AS (
    SELECT a.revision, p.id, p.numero, p.catalogo_id, p.guardas, p.implementacion
    FROM cbc_infra.aut_politica_comun t
    JOIN cbc_infra.aut_activaciones a ON a.revision = t.activacion
    JOIN cbc_infra.aut_politicas p ON p.id = a.politica_id
    WHERE t.unica
  ), permiso AS (
    SELECT c.permiso_id AS id, c.ambito, c.estado
    FROM vigente p
    JOIN cbc_infra.aut_catalogo_permisos c ON c.catalogo_id = p.catalogo_id
    WHERE c.tipo_recurso = ${tipo} AND c.accion = ${accion}
  )
  SELECT
    to_char(statement_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS instante,
    (SELECT u.estado FROM cbc_infra.organizacion_usuarios u WHERE u.id = $1::uuid) AS actor,
    EXISTS (
      SELECT 1 FROM cbc_infra.organizacion_laboratorios l
      WHERE l.id = ${sede} AND l.estado = 'activo' AND (${area} IS NULL OR EXISTS (
        SELECT 1 FROM cbc_infra.organizacion_areas ar
        WHERE ar.id = ${area} AND ar.laboratorio_id = l.id AND ar.estado = 'activo'
      ))
    ) AS "ambitoActivo",
    (SELECT jsonb_build_object(
      'id', p.id, 'numero', p.numero::text, 'activacion', p.revision::text, 'catalogoId', p.catalogo_id,
      'guardas', p.guardas, 'implementacion', p.implementacion
    ) FROM vigente p) AS politica,
    (SELECT jsonb_build_object('id', c.id, 'numero', c.numero::text, 'huella', c.huella)
      FROM vigente p JOIN cbc_infra.aut_catalogos c ON c.id = p.catalogo_id
    ) AS catalogo,
    (SELECT to_jsonb(q) FROM permiso q) AS permiso,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', e.id, 'revision', e.revision, 'rolId', e.rol_id, 'laboratorioId', e.laboratorio_id,
        'tipo', e.tipo_ambito, 'areaId', e.area_id, 'aportaPermiso', EXISTS (
          SELECT 1 FROM vigente p
          JOIN cbc_infra.aut_rol_permiso rp ON rp.politica_id = p.id AND rp.catalogo_id = p.catalogo_id
          JOIN cbc_infra.aut_catalogo_roles r ON r.catalogo_id = p.catalogo_id AND r.rol_id = rp.rol_id
          JOIN permiso q ON q.id = rp.permiso_id
          WHERE rp.rol_id = e.rol_id AND r.estado = 'activo'
        )
      ) ORDER BY e.id)
      FROM cbc_infra.aut_concesiones_vigentes e
      WHERE e.usuario_id = $1::uuid AND e.laboratorio_id = ${sede}
        AND (e.tipo_ambito = 'laboratorio' OR e.area_id = ${area})
    ), '[]'::jsonb) AS concesiones
`
}

const consulta = consultaLecturaAutorizacion()

export function crearRepositorioEvaluacionPostgres(conexion: ConexionLectura): RepositorioEvaluacionAutorizacion {
  return {
    async leer(usuarioId, ambito, tipoRecurso, accion) {
      const { rows } = await conexion.query(consulta, [
        usuarioId, ambito.laboratorioId, ambito.tipo === 'area' ? ambito.areaId : null, tipoRecurso, accion,
      ])
      const lectura = rows[0]
      if (rows.length !== 1 || !lectura) throw new Error('lectura_autorizacion_no_disponible')
      return lectura
    },
  }
}

export function crearEvaluadorAutorizacionPostgres<Contexto extends object>(
  pool: Pool,
  recursos: ResolverRecursoAutorizacion<Contexto>,
  perfil: PerfilEvaluacion<Contexto>,
) {
  return crearEvaluadorAutorizacion(recursos, crearRepositorioEvaluacionPostgres(pool), perfil)
}
