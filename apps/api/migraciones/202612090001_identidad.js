export function up(pgm) {
  pgm.sql(`
    ALTER TABLE cbc_infra.organizacion_usuarios
      ADD COLUMN generacion_identidad bigint NOT NULL DEFAULT 0;

    CREATE FUNCTION cbc_infra.identidad_avanzar_generacion() RETURNS trigger
      LANGUAGE plpgsql SET search_path = pg_catalog AS $funcion$
      BEGIN
        IF NEW.estado IS DISTINCT FROM OLD.estado THEN
          NEW.generacion_identidad := OLD.generacion_identidad + 1;
        END IF;
        RETURN NEW;
      END;
      $funcion$;

    CREATE TRIGGER identidad_generacion_usuario BEFORE UPDATE OF estado ON cbc_infra.organizacion_usuarios
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.identidad_avanzar_generacion();

    CREATE TABLE cbc_infra.identidad_vinculos (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      usuario_id uuid NOT NULL REFERENCES cbc_infra.organizacion_usuarios (id) ON DELETE RESTRICT,
      emisor text NOT NULL CHECK (char_length(emisor) BETWEEN 1 AND 512),
      sujeto text NOT NULL CHECK (char_length(sujeto) BETWEEN 1 AND 255),
      estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
      generacion_identidad bigint NOT NULL DEFAULT 0,
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      actualizado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      UNIQUE (emisor, sujeto),
      UNIQUE (id, usuario_id)
    );

    CREATE TRIGGER identidad_generacion_vinculo BEFORE UPDATE OF estado ON cbc_infra.identidad_vinculos
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.identidad_avanzar_generacion();

    CREATE TRIGGER identidad_fecha_vinculo BEFORE UPDATE OF estado ON cbc_infra.identidad_vinculos
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.organizacion_actualizar_fecha();

    CREATE TABLE cbc_infra.identidad_prelogin (
      navegador_hash text PRIMARY KEY CHECK (navegador_hash ~ '^[a-f0-9]{64}$'),
      estado_hash text NOT NULL UNIQUE CHECK (estado_hash ~ '^[a-f0-9]{64}$'),
      nonce text NOT NULL CHECK (nonce ~ '^[A-Za-z0-9_-]{43}$'),
      verificador text NOT NULL CHECK (verificador ~ '^[A-Za-z0-9_-]{43}$'),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      expira_en timestamptz NOT NULL CHECK (expira_en > creado_en)
    );

    CREATE INDEX identidad_prelogin_expira_idx ON cbc_infra.identidad_prelogin (expira_en);

    CREATE TABLE cbc_infra.identidad_sesiones (
      sesion_hash text PRIMARY KEY CHECK (sesion_hash ~ '^[a-f0-9]{64}$'),
      vinculo_id uuid NOT NULL,
      usuario_id uuid NOT NULL,
      generacion_usuario bigint NOT NULL,
      generacion_vinculo bigint NOT NULL,
      csrf text NOT NULL CHECK (csrf ~ '^[A-Za-z0-9_-]{43}$'),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      expira_en timestamptz NOT NULL CHECK (expira_en > creado_en),
      inactiva_en timestamptz NOT NULL CHECK (inactiva_en > creado_en AND inactiva_en <= expira_en),
      revocada_en timestamptz,
      FOREIGN KEY (vinculo_id, usuario_id) REFERENCES cbc_infra.identidad_vinculos (id, usuario_id)
    );

    CREATE INDEX identidad_sesiones_absoluto_idx ON cbc_infra.identidad_sesiones (expira_en);
    CREATE INDEX identidad_sesiones_inactividad_idx ON cbc_infra.identidad_sesiones (inactiva_en);
    CREATE INDEX identidad_sesiones_revocada_idx ON cbc_infra.identidad_sesiones (revocada_en) WHERE revocada_en IS NOT NULL;
    CREATE INDEX identidad_sesiones_vinculo_idx ON cbc_infra.identidad_sesiones (vinculo_id, usuario_id);

    REVOKE EXECUTE ON FUNCTION cbc_infra.identidad_avanzar_generacion() FROM PUBLIC;
    GRANT SELECT ON cbc_infra.identidad_vinculos TO cbc_app;
    GRANT SELECT, DELETE ON cbc_infra.identidad_prelogin, cbc_infra.identidad_sesiones TO cbc_app;
    GRANT INSERT (navegador_hash, estado_hash, nonce, verificador, expira_en)
      ON cbc_infra.identidad_prelogin TO cbc_app;
    GRANT INSERT (sesion_hash, vinculo_id, usuario_id, generacion_usuario, generacion_vinculo, csrf, expira_en, inactiva_en),
      UPDATE (inactiva_en, revocada_en) ON cbc_infra.identidad_sesiones TO cbc_app;
  `)
}
