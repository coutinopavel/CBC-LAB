import type { Pool, PoolClient } from 'pg'
import { enTransaccion } from '../../postgres/transaccion.ts'
import type { RepositorioCierresFederados, RepositorioIdentidades, RepositorioPrelogin, RepositorioSesiones, VinculoActivo } from '../aplicacion/puertos.ts'
import type { Prelogin, SesionAutenticada } from '../dominio/modelo.ts'

// El orden de ingreso y cierre se serializa por emisor y cliente, incluso si todavía no existe la sesión.
function bloquearAmbito(cliente: Pick<PoolClient, 'query'>, emisor: string, clienteOidc: string) {
  return cliente.query('SELECT pg_advisory_xact_lock(hashtextextended(json_build_array($1::text,$2::text)::text, 22032))',
    [emisor, clienteOidc])
}

export function repositoriosIdentidadPostgres(pool: Pool):
RepositorioIdentidades & RepositorioPrelogin & RepositorioSesiones & RepositorioCierresFederados {
  return {
    async guardarPrelogin(datos, vidaSegundos) {
      await pool.query(`
        WITH expiradas AS (
          SELECT navegador_hash FROM cbc_infra.identidad_prelogin
          WHERE expira_en <= statement_timestamp() ORDER BY expira_en LIMIT 100
        ), limpieza AS (
          DELETE FROM cbc_infra.identidad_prelogin WHERE navegador_hash IN (SELECT navegador_hash FROM expiradas)
        )
        INSERT INTO cbc_infra.identidad_prelogin (navegador_hash, estado_hash, nonce, verificador, expira_en)
        VALUES ($1, $2, $3, $4, statement_timestamp() + $5 * interval '1 second')
      `, [datos.navegadorHash, datos.estadoHash, datos.nonce, datos.verificador, vidaSegundos])
    },

    async consumirPrelogin(navegadorHash, estadoHash) {
      const resultado = await pool.query<Prelogin>(`
        DELETE FROM cbc_infra.identidad_prelogin
        WHERE navegador_hash = $1 AND estado_hash = $2 AND expira_en > clock_timestamp()
        RETURNING navegador_hash AS "navegadorHash", estado_hash AS "estadoHash", nonce, verificador, creado_en AS "creadoEn"
      `, [navegadorHash, estadoHash])
      return resultado.rows[0]
    },

    async vinculoActivo({ emisor, sujeto }) {
      const resultado = await pool.query<VinculoActivo>(`
        SELECT v.id, u.generacion_identidad AS "generacionUsuario", v.generacion_identidad AS "generacionVinculo"
        FROM cbc_infra.identidad_vinculos v
        JOIN cbc_infra.organizacion_usuarios u ON u.id = v.usuario_id
        WHERE v.emisor = $1 AND v.sujeto = $2 AND v.estado = 'activo' AND u.estado = 'activo'
      `, [emisor, sujeto])
      return resultado.rows[0]
    },

    async crearSesion(datos) {
      return enTransaccion(pool, async (cliente) => {
        const oidc = datos.federada
        if (oidc) {
          await bloquearAmbito(cliente, oidc.emisor, oidc.cliente)
          const bloqueo = await cliente.query(`
            SELECT 1 FROM cbc_infra.identidad_cierres_oidc
            WHERE emisor = $1 AND cliente = $2 AND (
              (sid = $3 AND (sujeto IS NULL OR sujeto = $4))
              OR (sid IS NULL AND sujeto = $4 AND emitido_en >= date_trunc('second', $5::timestamptz))
            ) LIMIT 1
          `, [oidc.emisor, oidc.cliente, oidc.sid ?? null, oidc.sujeto, oidc.origenEn])
          if (bloqueo.rowCount) return false
        }
        const creada = await cliente.query(`
          WITH candidata AS (
            SELECT v.id, u.id AS usuario_id, u.generacion_identidad AS generacion_usuario,
              v.generacion_identidad AS generacion_vinculo,
              LEAST($4::timestamptz, statement_timestamp() + $5 * interval '1 second') AS expira_en
            FROM cbc_infra.identidad_vinculos v
            JOIN cbc_infra.organizacion_usuarios u ON u.id = v.usuario_id
            WHERE v.id = $2 AND v.estado = 'activo' AND u.estado = 'activo'
              AND u.generacion_identidad = $7 AND v.generacion_identidad = $8
          )
          INSERT INTO cbc_infra.identidad_sesiones
            (sesion_hash, vinculo_id, usuario_id, generacion_usuario, generacion_vinculo, csrf, expira_en, inactiva_en,
              emisor_oidc, cliente_oidc, sid_oidc, origen_oidc_en)
          SELECT $1, id, usuario_id, generacion_usuario, generacion_vinculo, $3, expira_en,
            LEAST(expira_en, statement_timestamp() + $6 * interval '1 second'), $9, $10, $11, $12
          FROM candidata WHERE expira_en > statement_timestamp()
        `, [datos.sesionHash, datos.vinculo.id, datos.csrf, datos.autenticarHasta,
          datos.absolutoSegundos, datos.inactividadSegundos, datos.vinculo.generacionUsuario, datos.vinculo.generacionVinculo,
          oidc?.emisor ?? null, oidc?.cliente ?? null, oidc?.sid ?? null, oidc?.origenEn ?? null])
        if (creada.rowCount !== 1) return false

        if (datos.sesionAnteriorHash) {
          await cliente.query(`
            UPDATE cbc_infra.identidad_sesiones SET revocada_en = clock_timestamp()
            WHERE sesion_hash = $1 AND revocada_en IS NULL
          `, [datos.sesionAnteriorHash])
        }
        return true
      })
    },

    async revocarFederada(evento) {
      return enTransaccion(pool, async (cliente) => {
        const { emisor, cliente: clienteOidc, jtiHash, emitidoEn, sid, sujeto } = evento
        await bloquearAmbito(cliente, emisor, clienteOidc)
        await cliente.query(`
          DELETE FROM cbc_infra.identidad_cierres_oidc
          WHERE emisor = $1 AND cliente = $2 AND jti_hash IN (
            SELECT jti_hash FROM cbc_infra.identidad_cierres_oidc
            WHERE emisor = $1 AND cliente = $2 AND recibido_en < statement_timestamp() - interval '24 hours'
            ORDER BY recibido_en LIMIT 100
          )
        `, [emisor, clienteOidc])

        const registro = await cliente.query(`
          INSERT INTO cbc_infra.identidad_cierres_oidc (emisor, cliente, jti_hash, sid, sujeto, emitido_en)
          SELECT $1, $2, $3, $4, $5, $6 WHERE NOT EXISTS (
            SELECT 1 FROM cbc_infra.identidad_sesiones s
            JOIN cbc_infra.identidad_vinculos v ON v.id = s.vinculo_id
            WHERE s.emisor_oidc = $1 AND s.cliente_oidc = $2 AND s.sid_oidc = $4
              AND $5::text IS NOT NULL AND v.sujeto <> $5
          )
          ON CONFLICT DO NOTHING
        `, [emisor, clienteOidc, jtiHash, sid ?? null, sujeto ?? null, emitidoEn])
        if (!registro.rowCount) {
          const duplicado = await cliente.query(`
            SELECT 1 FROM cbc_infra.identidad_cierres_oidc WHERE emisor = $1 AND cliente = $2 AND jti_hash = $3
          `, [emisor, clienteOidc, jtiHash])
          return duplicado.rowCount ? 'duplicado' : 'inconsistente'
        }
        await cliente.query(`
          UPDATE cbc_infra.identidad_sesiones s SET revocada_en = clock_timestamp()
          FROM cbc_infra.identidad_vinculos v
          WHERE v.id = s.vinculo_id AND s.emisor_oidc = $1 AND s.cliente_oidc = $2
            AND s.revocada_en IS NULL AND ($4::text IS NULL OR v.sujeto = $4)
            AND (
              ($3::text IS NOT NULL AND s.sid_oidc = $3) OR
              ($3 IS NULL AND date_trunc('second', s.origen_oidc_en) <= $5)
            )
        `, [emisor, clienteOidc, sid ?? null, sujeto ?? null, emitidoEn])
        return 'aplicado'
      })
    },

    async usarSesion(sesionHash, inactividadSegundos) {
      const resultado = await pool.query<SesionAutenticada>(`
        UPDATE cbc_infra.identidad_sesiones s
        SET inactiva_en = LEAST(s.expira_en, GREATEST(s.inactiva_en, clock_timestamp() + $2 * interval '1 second'))
        FROM cbc_infra.identidad_vinculos v, cbc_infra.organizacion_usuarios u
        WHERE s.sesion_hash = $1 AND s.revocada_en IS NULL
          AND s.expira_en > clock_timestamp() AND s.inactiva_en > clock_timestamp()
          AND v.id = s.vinculo_id AND u.id = s.usuario_id
          AND v.generacion_identidad = s.generacion_vinculo AND u.generacion_identidad = s.generacion_usuario
          AND v.estado = 'activo' AND u.estado = 'activo'
        RETURNING u.id AS "usuarioId", u.nombre, s.csrf
      `, [sesionHash, inactividadSegundos])
      return resultado.rows[0]
    },

    async revocarSesion(sesionHash, csrf) {
      const resultado = await pool.query<{ revocada: boolean; existe: boolean }>(`
        WITH vigente AS MATERIALIZED (
          SELECT s.sesion_hash, s.csrf FROM cbc_infra.identidad_sesiones s
          JOIN cbc_infra.identidad_vinculos v ON v.id = s.vinculo_id
          JOIN cbc_infra.organizacion_usuarios u ON u.id = s.usuario_id
          WHERE s.sesion_hash = $1 AND s.revocada_en IS NULL
            AND s.expira_en > clock_timestamp() AND s.inactiva_en > clock_timestamp()
            AND v.estado = 'activo' AND u.estado = 'activo'
            AND v.generacion_identidad = s.generacion_vinculo AND u.generacion_identidad = s.generacion_usuario
          FOR UPDATE OF s
        ), revocada AS (
          UPDATE cbc_infra.identidad_sesiones s SET revocada_en = clock_timestamp()
          FROM vigente WHERE s.sesion_hash = vigente.sesion_hash AND vigente.csrf = $2
          RETURNING 1
        )
        SELECT EXISTS (SELECT FROM revocada) AS revocada, EXISTS (SELECT FROM vigente) AS existe
      `, [sesionHash, csrf ?? null])
      const fila = resultado.rows[0]
      return fila?.revocada ? 'revocada' : fila?.existe ? 'csrf_invalido' : 'ausente'
    },

    async limpiarSesiones() {
      const resultado = await pool.query(`
        WITH eliminables AS (
          SELECT sesion_hash FROM cbc_infra.identidad_sesiones
          WHERE expira_en <= statement_timestamp() OR inactiva_en <= statement_timestamp()
            OR revocada_en <= statement_timestamp() - interval '1 day'
          LIMIT 100 FOR UPDATE SKIP LOCKED
        )
        DELETE FROM cbc_infra.identidad_sesiones WHERE sesion_hash IN (SELECT sesion_hash FROM eliminables)
      `)
      return resultado.rowCount ?? 0
    },
  }
}
