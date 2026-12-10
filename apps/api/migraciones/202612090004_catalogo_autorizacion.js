export function up(pgm) {
  pgm.sql(`
    CREATE TABLE cbc_infra.aut_roles (
      id uuid PRIMARY KEY,
      clave text NOT NULL UNIQUE CHECK (clave ~ '^[a-z][a-z0-9_-]{0,79}$' AND clave <> 'superusuario'),
      nombre text NOT NULL CHECK (nombre ~ '[^[:space:]]' AND char_length(nombre) <= 120),
      estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo')),
      generacion_autorizacion bigint NOT NULL DEFAULT 0
    );
    CREATE TRIGGER aut_generacion_rol BEFORE UPDATE OF estado ON cbc_infra.aut_roles
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.aut_avanzar_generacion();

    CREATE TABLE cbc_infra.aut_permisos (
      id uuid PRIMARY KEY,
      tipo_recurso text NOT NULL CHECK (tipo_recurso ~ '^[a-z][a-z0-9_-]{0,79}$'),
      accion text NOT NULL CHECK (accion ~ '^[a-z][a-z0-9_-]{0,79}$'),
      modulo text NOT NULL CHECK (modulo ~ '^[a-z][a-z0-9_-]{0,79}$'),
      ambito text NOT NULL CHECK (ambito IN ('laboratorio','area','ambos')),
      estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo')),
      UNIQUE (tipo_recurso, accion)
    );

    CREATE TABLE cbc_infra.aut_catalogos (
      id uuid PRIMARY KEY,
      numero bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
      huella text NOT NULL CHECK (huella ~ '^[0-9a-f]{64}$'),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp()
    );
    CREATE TABLE cbc_infra.aut_catalogo_roles (
      catalogo_id uuid REFERENCES cbc_infra.aut_catalogos (id),
      rol_id uuid REFERENCES cbc_infra.aut_roles (id),
      clave text NOT NULL,
      nombre text NOT NULL,
      estado text NOT NULL,
      PRIMARY KEY (catalogo_id, rol_id)
    );
    CREATE TABLE cbc_infra.aut_catalogo_permisos (
      catalogo_id uuid REFERENCES cbc_infra.aut_catalogos (id),
      permiso_id uuid REFERENCES cbc_infra.aut_permisos (id),
      tipo_recurso text NOT NULL,
      accion text NOT NULL,
      modulo text NOT NULL,
      ambito text NOT NULL,
      estado text NOT NULL,
      PRIMARY KEY (catalogo_id, permiso_id)
    );
    CREATE TABLE cbc_infra.aut_catalogo_puestos_roles (
      catalogo_id uuid NOT NULL,
      puesto_id uuid REFERENCES cbc_infra.organizacion_puestos (id),
      rol_id uuid NOT NULL,
      PRIMARY KEY (catalogo_id, puesto_id, rol_id),
      FOREIGN KEY (catalogo_id, rol_id) REFERENCES cbc_infra.aut_catalogo_roles (catalogo_id, rol_id)
    );

    CREATE TABLE cbc_infra.aut_politicas (
      id uuid PRIMARY KEY,
      numero bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
      catalogo_id uuid NOT NULL REFERENCES cbc_infra.aut_catalogos (id),
      guardas text NOT NULL CHECK (guardas ~ '^[A-Za-z0-9_.:-]{1,120}$'),
      implementacion text NOT NULL CHECK (implementacion ~ '^[A-Za-z0-9_.:-]{1,120}$'),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      UNIQUE (id, catalogo_id)
    );
    CREATE TABLE cbc_infra.aut_rol_permiso (
      politica_id uuid NOT NULL,
      catalogo_id uuid NOT NULL,
      rol_id uuid NOT NULL,
      permiso_id uuid NOT NULL,
      PRIMARY KEY (politica_id, rol_id, permiso_id),
      FOREIGN KEY (politica_id, catalogo_id) REFERENCES cbc_infra.aut_politicas (id, catalogo_id),
      FOREIGN KEY (catalogo_id, rol_id) REFERENCES cbc_infra.aut_catalogo_roles (catalogo_id, rol_id),
      FOREIGN KEY (catalogo_id, permiso_id) REFERENCES cbc_infra.aut_catalogo_permisos (catalogo_id, permiso_id)
    );
    CREATE TABLE cbc_infra.aut_activaciones (
      revision bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      politica_id uuid REFERENCES cbc_infra.aut_politicas (id),
      activada_en timestamptz NOT NULL DEFAULT clock_timestamp()
    );
    CREATE TABLE cbc_infra.aut_politica_comun (
      unica boolean PRIMARY KEY CHECK (unica),
      activacion bigint REFERENCES cbc_infra.aut_activaciones (revision)
    );
    INSERT INTO cbc_infra.aut_politica_comun (unica) VALUES (true);

    CREATE FUNCTION cbc_infra.aut_crear_catalogo(p_id uuid, p_sugerencias jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
    DECLARE
      roles jsonb;
      permisos jsonb;
    BEGIN
      SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.id), '[]'),
             (SELECT COALESCE(jsonb_agg(to_jsonb(p) ORDER BY p.id), '[]') FROM cbc_infra.aut_permisos p)
        INTO roles, permisos FROM cbc_infra.aut_roles r;
      INSERT INTO cbc_infra.aut_catalogos (id, huella)
      VALUES (p_id, encode(sha256(convert_to(jsonb_build_array(roles, permisos, p_sugerencias)::text,'UTF8')), 'hex'));
      INSERT INTO cbc_infra.aut_catalogo_roles
      SELECT p_id, r.id, r.clave, r.nombre, r.estado
      FROM jsonb_populate_recordset(NULL::cbc_infra.aut_roles, roles) r;
      INSERT INTO cbc_infra.aut_catalogo_permisos
      SELECT p_id, p.id, p.tipo_recurso, p.accion, p.modulo, p.ambito, p.estado
      FROM jsonb_populate_recordset(NULL::cbc_infra.aut_permisos, permisos) p;
      INSERT INTO cbc_infra.aut_catalogo_puestos_roles
      SELECT p_id, s.puesto_id, s.rol_id
      FROM jsonb_to_recordset(p_sugerencias) s(puesto_id uuid, rol_id uuid);
    END;
    $f$;

    CREATE FUNCTION cbc_infra.aut_crear_politica(
      p_id uuid, p_catalogo uuid, p_guardas text, p_implementacion text, p_relaciones jsonb
    ) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
    BEGIN
      INSERT INTO cbc_infra.aut_politicas (id, catalogo_id, guardas, implementacion)
      VALUES (p_id, p_catalogo, p_guardas, p_implementacion);
      INSERT INTO cbc_infra.aut_rol_permiso
      SELECT p_id, p_catalogo, r.rol_id, r.permiso_id
      FROM jsonb_to_recordset(p_relaciones) r(rol_id uuid, permiso_id uuid);
      IF EXISTS (
        SELECT 1 FROM cbc_infra.aut_rol_permiso e
        JOIN cbc_infra.aut_catalogo_roles r ON (r.catalogo_id, r.rol_id) = (e.catalogo_id, e.rol_id)
        JOIN cbc_infra.aut_catalogo_permisos p ON (p.catalogo_id, p.permiso_id) = (e.catalogo_id, e.permiso_id)
        WHERE e.politica_id = p_id AND (r.estado <> 'activo' OR p.estado <> 'activo')
      ) THEN RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_politica_catalogo_activo'; END IF;
    END;
    $f$;

    CREATE FUNCTION cbc_infra.aut_activar_politica(
      p_id uuid, p_esperada bigint, p_guardas text, p_implementacion text
    ) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
    DECLARE
      actual bigint;
      nueva bigint;
    BEGIN
      SELECT activacion INTO actual FROM cbc_infra.aut_politica_comun WHERE unica FOR UPDATE;
      IF actual IS DISTINCT FROM p_esperada THEN
        RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_activacion_obsoleta';
      END IF;
      IF p_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM cbc_infra.aut_politicas
        WHERE id = p_id AND guardas = p_guardas AND implementacion = p_implementacion
      ) THEN RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_politica_incompatible'; END IF;
      INSERT INTO cbc_infra.aut_activaciones (politica_id) VALUES (p_id) RETURNING revision INTO nueva;
      UPDATE cbc_infra.aut_politica_comun SET activacion = nueva WHERE unica;
      RETURN nueva;
    END;
    $f$;

    REVOKE ALL ON FUNCTION cbc_infra.aut_crear_catalogo(uuid,jsonb),
      cbc_infra.aut_crear_politica(uuid,uuid,text,text,jsonb),
      cbc_infra.aut_activar_politica(uuid,bigint,text,text) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION cbc_infra.aut_crear_catalogo(uuid,jsonb),
      cbc_infra.aut_crear_politica(uuid,uuid,text,text,jsonb),
      cbc_infra.aut_activar_politica(uuid,bigint,text,text) TO cbc_app;
    GRANT SELECT ON cbc_infra.aut_roles, cbc_infra.aut_permisos, cbc_infra.aut_catalogos,
      cbc_infra.aut_catalogo_roles, cbc_infra.aut_catalogo_permisos, cbc_infra.aut_catalogo_puestos_roles,
      cbc_infra.aut_politicas, cbc_infra.aut_rol_permiso, cbc_infra.aut_politica_comun,
      cbc_infra.aut_activaciones TO cbc_app;
    GRANT INSERT (id,clave,nombre), UPDATE (estado) ON cbc_infra.aut_roles TO cbc_app;
    GRANT INSERT (id,tipo_recurso,accion,modulo,ambito), UPDATE (estado) ON cbc_infra.aut_permisos TO cbc_app;
  `)
}
