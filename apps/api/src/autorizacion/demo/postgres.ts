import type { Pool } from 'pg'
import { enTransaccion } from '../../postgres/transaccion.ts'
import type { LecturaAutorizacion } from '../dominio/evaluacion.ts'
import { consultaLecturaAutorizacion, crearRepositorioEvaluacionPostgres } from '../infraestructura/evaluacionPostgres.ts'
import { maximoRecursosDemo, tipoRecursoDemo } from './aplicacion.ts'
import type { AlmacenDemo, RecursoDemo } from './aplicacion.ts'

const columnas = `id, laboratorio_id AS "laboratorioId", area_id AS "areaId", estado, revision, contenido,
  creado_en AS "creadoEn", actualizado_en AS "actualizadoEn"`

const consulta = `
  WITH candidatos AS MATERIALIZED (
    SELECT * FROM cbc_infra.demo_aut_recursos
    WHERE $4::uuid IS NULL OR id = $4::uuid LIMIT $5::integer
  )
  SELECT ${columnas}, to_jsonb(autorizacion) AS lectura
  FROM candidatos recurso
  CROSS JOIN LATERAL (${consultaLecturaAutorizacion('recurso-demo')}) autorizacion
`

export function crearAlmacenDemoPostgres(pool: Pool): AlmacenDemo {
  return {
    async leer(usuarioId, id) {
      const { rows } = await pool.query<RecursoDemo & { lectura: LecturaAutorizacion }>(
        consulta, [usuarioId, tipoRecursoDemo, 'consultar', id, maximoRecursosDemo + 1],
      )
      return rows.map(({ lectura, ...recurso }) => ({ recurso, lectura }))
    },
    async coordinar(usuarioId, id, operar) {
      return enTransaccion(pool, async cliente => {
        await cliente.query(`
          SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
          SET LOCAL lock_timeout = '500ms';
          SET LOCAL statement_timeout = '900ms';
          SET LOCAL idle_in_transaction_session_timeout = '1500ms';
          SET LOCAL transaction_timeout = '3500ms'
        `)
        const { rows: [recurso] } = await cliente.query<RecursoDemo>(
          `SELECT ${columnas} FROM cbc_infra.demo_aut_recursos WHERE id = $1 FOR UPDATE`, [id],
        )
        if (!recurso) return undefined
        const { rows: [coordinacion] } = await cliente.query<{ ids: string[] }>(
          'SELECT cbc_infra.demo_aut_coordinar($1,$2) AS ids', [usuarioId, id],
        )
        if (!coordinacion) throw new Error('coordinacion_demo_incompleta')

        return operar({
          recurso,
          soportesProtegidos: coordinacion.ids,
          lector: crearRepositorioEvaluacionPostgres(cliente),
          async escribir(actor, contenido, soportes) {
            // La vista vuelve a comprobar el tiempo de esta sentencia, para las revisiones ya evaluadas.
            const { rows } = await cliente.query<RecursoDemo>(`
              UPDATE cbc_infra.demo_aut_recursos r SET contenido = $1
              WHERE r.id = $2 AND r.revision = $3 AND r.laboratorio_id = $4
                AND r.area_id IS NOT DISTINCT FROM $5::uuid AND r.estado = 'editable'
                AND EXISTS (
                  SELECT 1 FROM cbc_infra.aut_concesiones_vigentes c
                  JOIN unnest($7::uuid[],$8::integer[]) AS soporte(id, revision)
                    ON (soporte.id, soporte.revision) = (c.id, c.revision)
                  WHERE c.usuario_id = $6 AND c.laboratorio_id = r.laboratorio_id
                    AND (c.tipo_ambito = 'laboratorio' OR c.area_id = r.area_id)
                )
              RETURNING ${columnas}
            `, [contenido,id,recurso.revision,recurso.laboratorioId,recurso.areaId,actor,
              soportes.map(s=>s.id),soportes.map(s=>s.revision)])
            return rows[0]
          },
        })
      })
    },
  }
}
