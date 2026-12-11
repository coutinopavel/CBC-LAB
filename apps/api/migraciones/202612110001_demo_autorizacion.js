export function up(pgm) {
  pgm.sql(`
    CREATE TABLE cbc_infra.demo_aut_recursos (
      id uuid PRIMARY KEY,
      laboratorio_id uuid NOT NULL REFERENCES cbc_infra.organizacion_laboratorios(id),
      area_id uuid,
      estado text NOT NULL DEFAULT 'editable' CHECK (estado IN ('editable','cerrado')),
      revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
      contenido text NOT NULL CHECK (char_length(btrim(contenido)) BETWEEN 1 AND 400
        AND char_length(contenido) <= 400),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      actualizado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      FOREIGN KEY (area_id,laboratorio_id) REFERENCES cbc_infra.organizacion_areas(id,laboratorio_id)
    );

    CREATE FUNCTION cbc_infra.demo_aut_actualizar_revision() RETURNS trigger
    LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $f$
    BEGIN
      NEW.revision := OLD.revision + 1;
      NEW.actualizado_en := statement_timestamp();
      RETURN NEW;
    END;
    $f$;
    CREATE TRIGGER demo_aut_revision BEFORE UPDATE ON cbc_infra.demo_aut_recursos
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.demo_aut_actualizar_revision();
    REVOKE ALL ON FUNCTION cbc_infra.demo_aut_actualizar_revision() FROM PUBLIC;

    CREATE FUNCTION cbc_infra.demo_aut_coordinar(p_actor uuid, p_recurso uuid) RETURNS uuid[]
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
    DECLARE
      recurso cbc_infra.demo_aut_recursos%ROWTYPE;
      asignacion uuid;
      candidatas uuid[];
      disponibilidades uuid[];
    BEGIN
      IF p_actor IS NULL OR p_recurso IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023';
      END IF;
      SELECT * INTO recurso FROM cbc_infra.demo_aut_recursos WHERE id = p_recurso FOR UPDATE;
      IF NOT FOUND THEN RETURN ARRAY[]::uuid[]; END IF;

      PERFORM 1 FROM cbc_infra.aut_politica_comun WHERE unica FOR SHARE;
      IF NOT FOUND THEN RETURN ARRAY[]::uuid[]; END IF;
      PERFORM 1 FROM cbc_infra.organizacion_usuarios WHERE id = p_actor FOR SHARE;
      IF NOT FOUND THEN RETURN ARRAY[]::uuid[]; END IF;
      PERFORM 1 FROM cbc_infra.organizacion_laboratorios WHERE id = recurso.laboratorio_id FOR SHARE;
      PERFORM 1 FROM cbc_infra.organizacion_areas
        WHERE id = recurso.area_id AND laboratorio_id = recurso.laboratorio_id FOR SHARE;
      SELECT id INTO asignacion FROM cbc_infra.organizacion_asignaciones
        WHERE usuario_id = p_actor AND laboratorio_id = recurso.laboratorio_id FOR SHARE;
      IF NOT FOUND THEN RETURN ARRAY[]::uuid[]; END IF;

      -- La asignación bloqueada estabiliza el conjunto de altas y revisiones de sus concesiones.
      SELECT ARRAY(
        SELECT c.id FROM cbc_infra.aut_concesiones c
        JOIN cbc_infra.aut_concesion_revisiones v ON (v.concesion_id,v.numero) = (c.id,c.revision)
        WHERE c.asignacion_id = asignacion AND v.estado = 'activa'
          AND (c.tipo_ambito = 'laboratorio' OR c.area_id = recurso.area_id)
        ORDER BY c.id LIMIT 129
      ) INTO candidatas;
      IF cardinality(candidatas) > 128 THEN RAISE EXCEPTION USING ERRCODE = '54000'; END IF;

      PERFORM 1 FROM cbc_infra.organizacion_adscripciones d WHERE d.id IN (
        SELECT c.adscripcion_id FROM cbc_infra.aut_concesiones c WHERE c.id = ANY(candidatas)
      ) ORDER BY d.id FOR SHARE;
      PERFORM 1 FROM cbc_infra.organizacion_ocupaciones o WHERE o.id IN (
        SELECT c.ocupacion_id FROM cbc_infra.aut_concesiones c WHERE c.id = ANY(candidatas)
      ) ORDER BY o.id FOR SHARE;
      PERFORM 1 FROM cbc_infra.organizacion_puestos p WHERE p.id IN (
        SELECT o.puesto_id FROM cbc_infra.aut_concesiones c
        JOIN cbc_infra.organizacion_ocupaciones o ON o.id = c.ocupacion_id
        WHERE c.id = ANY(candidatas)
      ) ORDER BY p.id FOR SHARE;
      SELECT ARRAY(
        SELECT s.puesto_id FROM cbc_infra.organizacion_puestos_sedes s
        WHERE s.laboratorio_id = recurso.laboratorio_id AND s.puesto_id IN (
          SELECT o.puesto_id FROM cbc_infra.aut_concesiones c
          JOIN cbc_infra.organizacion_ocupaciones o ON o.id = c.ocupacion_id
          WHERE c.id = ANY(candidatas)
        ) ORDER BY s.puesto_id FOR SHARE
      ) INTO disponibilidades;
      PERFORM 1 FROM cbc_infra.aut_roles r WHERE r.id IN (
        SELECT c.rol_id FROM cbc_infra.aut_concesiones c WHERE c.id = ANY(candidatas)
      ) ORDER BY r.id FOR SHARE;

      -- Una fila de disponibilidad inexistente no puede quedar bloqueada.
      RETURN ARRAY(
        SELECT c.id FROM cbc_infra.aut_concesiones c
        LEFT JOIN cbc_infra.organizacion_ocupaciones o ON o.id = c.ocupacion_id
        LEFT JOIN cbc_infra.organizacion_puestos p ON p.id = o.puesto_id
        WHERE c.id = ANY(candidatas)
          AND (c.ocupacion_id IS NULL OR p.distribucion = 'pendiente' OR p.id = ANY(disponibilidades))
        ORDER BY c.id
      );
    END;
    $f$;

    ALTER FUNCTION cbc_infra.demo_aut_coordinar(uuid,uuid) OWNER TO cbc_migraciones;
    REVOKE ALL ON FUNCTION cbc_infra.demo_aut_coordinar(uuid,uuid) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION cbc_infra.demo_aut_coordinar(uuid,uuid) TO cbc_app;
    GRANT SELECT, UPDATE (contenido) ON cbc_infra.demo_aut_recursos TO cbc_app;
  `)
}
