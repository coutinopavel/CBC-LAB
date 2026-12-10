// Evolución ascendente para bases que ya aplicaron las migraciones de 2.0.4.1.
// La generación cero conserva la representación de revisiones ya persistidas.
export function up(pgm) {
  pgm.sql(`
    ALTER TABLE cbc_infra.organizacion_puestos_sedes
      ADD COLUMN generacion_autorizacion bigint NOT NULL DEFAULT 0;

    CREATE TRIGGER aut_generacion_estado BEFORE UPDATE OF estado ON cbc_infra.organizacion_puestos_sedes
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.aut_avanzar_generacion();

    CREATE OR REPLACE FUNCTION cbc_infra.aut_bloquear_dependencias(
      p_usuario uuid, p_sede uuid, p_area uuid, p_asignacion uuid, p_adscripcion uuid, p_ocupacion uuid,
      p_rol uuid, p_exclusivo boolean
    ) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
    DECLARE
      puesto uuid;
    BEGIN
      PERFORM 1 FROM cbc_infra.aut_politica_comun WHERE unica FOR SHARE;
      PERFORM 1 FROM cbc_infra.organizacion_usuarios WHERE id = p_usuario FOR SHARE;
      PERFORM 1 FROM cbc_infra.organizacion_laboratorios WHERE id = p_sede FOR SHARE;
      PERFORM 1 FROM cbc_infra.organizacion_areas WHERE id = p_area AND laboratorio_id = p_sede FOR SHARE;
      IF p_exclusivo THEN
        PERFORM 1 FROM cbc_infra.organizacion_asignaciones
          WHERE id = p_asignacion AND usuario_id = p_usuario AND laboratorio_id = p_sede FOR UPDATE;
      ELSE
        PERFORM 1 FROM cbc_infra.organizacion_asignaciones
          WHERE id = p_asignacion AND usuario_id = p_usuario AND laboratorio_id = p_sede FOR SHARE;
      END IF;
      IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = '23503', CONSTRAINT = 'aut_asignacion_coherente'; END IF;
      PERFORM 1 FROM cbc_infra.organizacion_adscripciones
        WHERE id = p_adscripcion AND asignacion_id = p_asignacion FOR SHARE;
      SELECT puesto_id INTO puesto FROM cbc_infra.organizacion_ocupaciones
        WHERE id = p_ocupacion AND asignacion_id = p_asignacion FOR SHARE;
      PERFORM 1 FROM cbc_infra.organizacion_puestos WHERE id = puesto FOR SHARE;
      PERFORM 1 FROM cbc_infra.organizacion_puestos_sedes
        WHERE puesto_id = puesto AND laboratorio_id = p_sede FOR SHARE;
      PERFORM 1 FROM cbc_infra.aut_roles WHERE id = p_rol FOR SHARE;
    END;
    $f$;

    CREATE OR REPLACE FUNCTION cbc_infra.aut_generaciones(p_id uuid, p_instante timestamptz)
    RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $f$
      SELECT jsonb_build_object(
        'usuario', u.generacion_identidad, 'sede', l.generacion_autorizacion,
        'asignacion', a.generacion_autorizacion, 'area', ar.generacion_autorizacion,
        'adscripcion', d.generacion_autorizacion, 'ocupacion', o.generacion_autorizacion,
        'puesto', p.generacion_autorizacion, 'rol', r.generacion_autorizacion
      ) || CASE WHEN ps.generacion_autorizacion > 0 AND p.distribucion = 'confirmada'
        THEN jsonb_build_object('disponibilidad', ps.generacion_autorizacion) ELSE '{}'::jsonb END
      FROM cbc_infra.aut_concesiones c
      JOIN cbc_infra.organizacion_usuarios u ON u.id = c.usuario_id
      JOIN cbc_infra.organizacion_laboratorios l ON l.id = c.laboratorio_id
      JOIN cbc_infra.organizacion_asignaciones a ON a.id = c.asignacion_id
      JOIN cbc_infra.aut_roles r ON r.id = c.rol_id
      LEFT JOIN cbc_infra.organizacion_areas ar ON ar.id = c.area_id
      LEFT JOIN cbc_infra.organizacion_adscripciones d ON d.id = c.adscripcion_id
      LEFT JOIN cbc_infra.organizacion_ocupaciones o ON o.id = c.ocupacion_id
      LEFT JOIN cbc_infra.organizacion_puestos p ON p.id = o.puesto_id
      LEFT JOIN cbc_infra.organizacion_puestos_sedes ps
        ON ps.puesto_id = o.puesto_id AND ps.laboratorio_id = c.laboratorio_id
      WHERE c.id = p_id AND u.estado = 'activo' AND l.estado = 'activo' AND a.estado = 'activo'
        AND r.estado = 'activo'
        AND (c.area_id IS NULL OR (ar.estado = 'activo' AND d.estado = 'activo'
          AND tstzrange(d.inicio,d.fin,'[)') @> p_instante))
        AND (c.ocupacion_id IS NULL OR (o.estado = 'activo' AND p.estado = 'activo'
          AND (p.distribucion = 'pendiente' OR ps.estado = 'activo')
          AND (o.area_id IS NULL OR o.area_id = c.area_id)
          AND tstzrange(o.inicio,o.fin,'[)') @> p_instante));
    $f$;

    CREATE OR REPLACE FUNCTION cbc_infra.aut_guardar_revision(
      p_id uuid, p_accion text, p_esperada integer, p_inicio timestamptz, p_fin timestamptz, p_referencia text
    ) RETURNS integer LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $f$
    DECLARE
      c cbc_infra.aut_concesiones%ROWTYPE;
      anterior cbc_infra.aut_concesion_revisiones%ROWTYPE;
      n integer;
      momento timestamptz;
      estado_nuevo text;
      generaciones_nuevas jsonb;
    BEGIN
      SELECT * INTO STRICT c FROM cbc_infra.aut_concesiones WHERE id = p_id;
      momento := clock_timestamp();
      IF p_accion = 'conceder' THEN
        n := 1;
      ELSE
        IF c.revision IS DISTINCT FROM p_esperada THEN
          RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_revision_obsoleta';
        END IF;
        SELECT * INTO STRICT anterior FROM cbc_infra.aut_concesion_revisiones
        WHERE concesion_id = p_id AND numero = c.revision;
        IF anterior.estado = 'revocada' OR p_accion NOT IN ('revocar','suspender','ratificar','reprogramar')
          OR (p_accion = 'suspender' AND anterior.estado <> 'activa')
          OR (p_accion IN ('ratificar','reprogramar') AND anterior.fin <= momento)
          OR (p_accion = 'reprogramar' AND anterior.estado <> 'activa') THEN
          RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_transicion_invalida';
        END IF;
        n := anterior.numero + 1;
        IF p_accion <> 'reprogramar' THEN
          p_inicio := anterior.inicio;
          p_fin := anterior.fin;
        END IF;
      END IF;

      estado_nuevo := CASE p_accion WHEN 'revocar' THEN 'revocada' WHEN 'suspender' THEN 'suspendida' ELSE 'activa' END;
      IF estado_nuevo = 'activa' THEN
        IF p_inicio IS NULL OR NOT isfinite(p_inicio)
          OR (p_fin IS NOT NULL AND (NOT isfinite(p_fin) OR p_fin <= p_inicio)) THEN
          RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_vigencia_invalida';
        END IF;
        generaciones_nuevas := cbc_infra.aut_generaciones(p_id, GREATEST(p_inicio,momento));
        IF generaciones_nuevas IS NULL OR (p_accion = 'reprogramar' AND generaciones_nuevas <> anterior.generaciones) THEN
          RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_dependencias_inactivas';
        END IF;
        IF EXISTS (
          SELECT 1 FROM cbc_infra.aut_concesiones x
          JOIN cbc_infra.aut_concesion_revisiones v ON (v.concesion_id, v.numero) = (x.id, x.revision)
          WHERE x.asignacion_id = c.asignacion_id AND x.rol_id = c.rol_id
            AND x.tipo_ambito = c.tipo_ambito AND x.area_id IS NOT DISTINCT FROM c.area_id
            AND x.id <> c.id AND v.estado = 'activa'
            AND v.generaciones = cbc_infra.aut_generaciones(x.id, GREATEST(v.inicio, p_inicio, momento))
            AND CASE
              WHEN v.fin <= GREATEST(v.inicio, v.creada_en, momento) OR p_fin <= momento THEN false
              ELSE tstzrange(GREATEST(v.inicio,v.creada_en,momento),v.fin,'[)')
                && tstzrange(GREATEST(p_inicio,momento),p_fin,'[)')
            END
        ) THEN RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_vigencia_solapada'; END IF;
      ELSE
        generaciones_nuevas := anterior.generaciones;
      END IF;
      INSERT INTO cbc_infra.aut_concesion_revisiones
        (concesion_id,numero,inicio,fin,estado,revocada_en,generaciones,referencia,creada_en)
      VALUES (p_id,n,p_inicio,p_fin,estado_nuevo,CASE WHEN estado_nuevo = 'revocada' THEN momento END,
        generaciones_nuevas,p_referencia,momento);
      IF n > 1 THEN UPDATE cbc_infra.aut_concesiones SET revision = n WHERE id = p_id; END IF;
      RETURN n;
    END;
    $f$;

    CREATE OR REPLACE VIEW cbc_infra.aut_concesiones_vigentes WITH (security_invoker = true) AS
      SELECT c.*, v.inicio, v.fin, v.estado
      FROM cbc_infra.aut_concesiones c
      JOIN cbc_infra.aut_concesion_revisiones v ON (v.concesion_id,v.numero) = (c.id,c.revision)
      WHERE v.estado = 'activa' AND v.creada_en <= statement_timestamp()
        AND tstzrange(v.inicio,v.fin,'[)') @> statement_timestamp()
        AND v.generaciones = cbc_infra.aut_generaciones(c.id,statement_timestamp());
  `)
}
