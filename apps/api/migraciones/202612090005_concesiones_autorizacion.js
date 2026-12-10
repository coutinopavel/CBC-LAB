export function up(pgm) {
  pgm.sql(`
    CREATE TABLE cbc_infra.aut_concesiones (
      id uuid PRIMARY KEY,
      rol_id uuid NOT NULL REFERENCES cbc_infra.aut_roles (id),
      asignacion_id uuid NOT NULL,
      usuario_id uuid NOT NULL,
      laboratorio_id uuid NOT NULL,
      tipo_ambito text NOT NULL CHECK (tipo_ambito IN ('laboratorio','area')),
      area_id uuid,
      adscripcion_id uuid,
      ocupacion_id uuid,
      revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      CHECK ((tipo_ambito = 'area' AND area_id IS NOT NULL AND adscripcion_id IS NOT NULL)
        OR (tipo_ambito = 'laboratorio' AND area_id IS NULL AND adscripcion_id IS NULL)),
      FOREIGN KEY (asignacion_id, usuario_id, laboratorio_id)
        REFERENCES cbc_infra.organizacion_asignaciones (id, usuario_id, laboratorio_id),
      FOREIGN KEY (adscripcion_id, asignacion_id, laboratorio_id, area_id)
        REFERENCES cbc_infra.organizacion_adscripciones (id, asignacion_id, laboratorio_id, area_id),
      FOREIGN KEY (ocupacion_id, asignacion_id, laboratorio_id)
        REFERENCES cbc_infra.organizacion_ocupaciones (id, asignacion_id, laboratorio_id)
    );
    CREATE INDEX aut_concesion_actor_sede_rol_idx ON cbc_infra.aut_concesiones (usuario_id,laboratorio_id,rol_id);
    CREATE INDEX aut_concesion_asignacion_rol_ambito_idx
      ON cbc_infra.aut_concesiones (asignacion_id,rol_id,tipo_ambito,area_id);
    CREATE INDEX aut_concesion_rol_idx ON cbc_infra.aut_concesiones (rol_id);

    CREATE TABLE cbc_infra.aut_concesion_revisiones (
      concesion_id uuid REFERENCES cbc_infra.aut_concesiones (id),
      numero integer CHECK (numero > 0),
      inicio timestamptz NOT NULL,
      fin timestamptz,
      estado text NOT NULL CHECK (estado IN ('activa','suspendida','revocada')),
      revocada_en timestamptz,
      generaciones jsonb NOT NULL CHECK (jsonb_typeof(generaciones) = 'object'),
      referencia text NOT NULL CHECK (referencia ~ '[^[:space:]]' AND char_length(referencia) <= 160),
      creada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
      PRIMARY KEY (concesion_id, numero),
      CHECK (isfinite(inicio) AND (fin IS NULL OR (isfinite(fin) AND inicio < fin))),
      CHECK ((estado = 'revocada') = (revocada_en IS NOT NULL))
    );
    ALTER TABLE cbc_infra.aut_concesiones ADD FOREIGN KEY (id, revision)
      REFERENCES cbc_infra.aut_concesion_revisiones (concesion_id, numero) DEFERRABLE INITIALLY DEFERRED;

    CREATE TABLE cbc_infra.aut_designaciones_reservadas (
      id uuid PRIMARY KEY,
      usuario_id uuid NOT NULL REFERENCES cbc_infra.organizacion_usuarios (id),
      referencia text NOT NULL UNIQUE CHECK (referencia ~ '[^[:space:]]' AND char_length(referencia) <= 160),
      creada_en timestamptz NOT NULL DEFAULT statement_timestamp()
    );
    CREATE TABLE cbc_infra.aut_designacion_revisiones (
      designacion_id uuid REFERENCES cbc_infra.aut_designaciones_reservadas (id),
      numero integer CHECK (numero > 0),
      estado text NOT NULL CHECK (estado IN ('activa','retirada')),
      inicio timestamptz NOT NULL,
      fin timestamptz,
      creada_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      PRIMARY KEY (designacion_id, numero),
      CHECK (isfinite(inicio) AND (fin IS NULL OR (isfinite(fin) AND inicio < fin)))
    );

    CREATE FUNCTION cbc_infra.aut_bloquear_dependencias(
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
      PERFORM 1 FROM cbc_infra.aut_roles WHERE id = p_rol FOR SHARE;
    END;
    $f$;

    CREATE FUNCTION cbc_infra.aut_generaciones(p_id uuid, p_instante timestamptz)
    RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $f$
      SELECT jsonb_build_object(
        'usuario', u.generacion_identidad, 'sede', l.generacion_autorizacion,
        'asignacion', a.generacion_autorizacion, 'area', ar.generacion_autorizacion,
        'adscripcion', d.generacion_autorizacion, 'ocupacion', o.generacion_autorizacion,
        'puesto', p.generacion_autorizacion, 'rol', r.generacion_autorizacion
      )
      FROM cbc_infra.aut_concesiones c
      JOIN cbc_infra.organizacion_usuarios u ON u.id = c.usuario_id
      JOIN cbc_infra.organizacion_laboratorios l ON l.id = c.laboratorio_id
      JOIN cbc_infra.organizacion_asignaciones a ON a.id = c.asignacion_id
      JOIN cbc_infra.aut_roles r ON r.id = c.rol_id
      LEFT JOIN cbc_infra.organizacion_areas ar ON ar.id = c.area_id
      LEFT JOIN cbc_infra.organizacion_adscripciones d ON d.id = c.adscripcion_id
      LEFT JOIN cbc_infra.organizacion_ocupaciones o ON o.id = c.ocupacion_id
      LEFT JOIN cbc_infra.organizacion_puestos p ON p.id = o.puesto_id
      WHERE c.id = p_id AND u.estado = 'activo' AND l.estado = 'activo' AND a.estado = 'activo'
        AND r.estado = 'activo'
        AND (c.area_id IS NULL OR (ar.estado = 'activo' AND d.estado = 'activo'
          AND tstzrange(d.inicio,d.fin,'[)') @> p_instante))
        AND (c.ocupacion_id IS NULL OR (o.estado = 'activo' AND p.estado = 'activo'
          AND (o.area_id IS NULL OR o.area_id = c.area_id)
          AND tstzrange(o.inicio,o.fin,'[)') @> p_instante));
    $f$;

    CREATE FUNCTION cbc_infra.aut_guardar_revision(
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
        IF p_accion = 'ratificar' THEN p_inicio := GREATEST(p_inicio, momento); END IF;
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
            AND x.id <> c.id AND v.estado <> 'suspendida'
            AND CASE WHEN v.revocada_en <= v.inicio THEN false ELSE
              tstzrange(v.inicio,least(v.fin,v.revocada_en),'[)') && tstzrange(p_inicio,p_fin,'[)')
            END
        ) THEN RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_vigencia_solapada'; END IF;
      ELSE
        generaciones_nuevas := anterior.generaciones;
      END IF;
      INSERT INTO cbc_infra.aut_concesion_revisiones
        (concesion_id,numero,inicio,fin,estado,revocada_en,generaciones,referencia)
      VALUES (p_id,n,p_inicio,p_fin,estado_nuevo,CASE WHEN estado_nuevo = 'revocada' THEN momento END,
        generaciones_nuevas,p_referencia);
      IF n > 1 THEN UPDATE cbc_infra.aut_concesiones SET revision = n WHERE id = p_id; END IF;
      RETURN n;
    END;
    $f$;

    CREATE FUNCTION cbc_infra.aut_conceder(
      p_id uuid, p_rol uuid, p_asignacion uuid, p_usuario uuid, p_sede uuid, p_tipo text,
      p_area uuid, p_adscripcion uuid, p_ocupacion uuid, p_inicio timestamptz, p_fin timestamptz, p_referencia text
    ) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
    BEGIN
      PERFORM cbc_infra.aut_bloquear_dependencias(p_usuario,p_sede,p_area,p_asignacion,p_adscripcion,p_ocupacion,p_rol,true);
      INSERT INTO cbc_infra.aut_concesiones
        (id,rol_id,asignacion_id,usuario_id,laboratorio_id,tipo_ambito,area_id,adscripcion_id,ocupacion_id)
      VALUES (p_id,p_rol,p_asignacion,p_usuario,p_sede,p_tipo,p_area,p_adscripcion,p_ocupacion);
      RETURN cbc_infra.aut_guardar_revision(p_id,'conceder',NULL,p_inicio,p_fin,p_referencia);
    END;
    $f$;

    CREATE FUNCTION cbc_infra.aut_revisar_concesion(
      p_id uuid, p_accion text, p_esperada integer, p_inicio timestamptz, p_fin timestamptz, p_referencia text
    ) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
    DECLARE
      c cbc_infra.aut_concesiones%ROWTYPE;
    BEGIN
      IF p_accion IS NULL OR p_accion NOT IN ('revocar','suspender','ratificar','reprogramar') THEN
        RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_transicion_invalida';
      END IF;
      SELECT * INTO STRICT c FROM cbc_infra.aut_concesiones WHERE id = p_id;
      PERFORM cbc_infra.aut_bloquear_dependencias(c.usuario_id,c.laboratorio_id,c.area_id,c.asignacion_id,
        c.adscripcion_id,c.ocupacion_id,c.rol_id,true);
      RETURN cbc_infra.aut_guardar_revision(p_id,p_accion,p_esperada,p_inicio,p_fin,p_referencia);
    END;
    $f$;

    CREATE VIEW cbc_infra.aut_concesiones_vigentes WITH (security_invoker = true) AS
      SELECT c.*, v.inicio, v.fin, v.estado
      FROM cbc_infra.aut_concesiones c
      JOIN cbc_infra.aut_concesion_revisiones v ON (v.concesion_id,v.numero) = (c.id,c.revision)
      WHERE v.estado = 'activa' AND tstzrange(v.inicio,v.fin,'[)') @> statement_timestamp()
        AND v.generaciones = cbc_infra.aut_generaciones(c.id,statement_timestamp());

    REVOKE ALL ON FUNCTION cbc_infra.aut_bloquear_dependencias(uuid,uuid,uuid,uuid,uuid,uuid,uuid,boolean),
      cbc_infra.aut_generaciones(uuid,timestamptz),
      cbc_infra.aut_guardar_revision(uuid,text,integer,timestamptz,timestamptz,text),
      cbc_infra.aut_conceder(uuid,uuid,uuid,uuid,uuid,text,uuid,uuid,uuid,timestamptz,timestamptz,text),
      cbc_infra.aut_revisar_concesion(uuid,text,integer,timestamptz,timestamptz,text) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION cbc_infra.aut_generaciones(uuid,timestamptz),
      cbc_infra.aut_conceder(uuid,uuid,uuid,uuid,uuid,text,uuid,uuid,uuid,timestamptz,timestamptz,text),
      cbc_infra.aut_revisar_concesion(uuid,text,integer,timestamptz,timestamptz,text) TO cbc_app;
    GRANT SELECT ON cbc_infra.aut_concesiones, cbc_infra.aut_concesion_revisiones,
      cbc_infra.aut_concesiones_vigentes TO cbc_app;
  `)
}
