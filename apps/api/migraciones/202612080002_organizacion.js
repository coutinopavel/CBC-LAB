export function up(pgm) {
  pgm.sql(`
    CREATE TABLE cbc_infra.organizacion_laboratorios (
      id uuid PRIMARY KEY,
      nombre text NOT NULL CHECK (nombre ~ '[^[:space:]]' AND char_length(nombre) <= 120),
      estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      actualizado_en timestamptz NOT NULL DEFAULT statement_timestamp()
    );

    CREATE TABLE cbc_infra.organizacion_areas (
      id uuid PRIMARY KEY,
      laboratorio_id uuid NOT NULL CONSTRAINT organizacion_area_laboratorio_fk
        REFERENCES cbc_infra.organizacion_laboratorios (id) ON UPDATE RESTRICT ON DELETE RESTRICT,
      nombre text NOT NULL CHECK (nombre ~ '[^[:space:]]' AND char_length(nombre) <= 120),
      estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      actualizado_en timestamptz NOT NULL DEFAULT statement_timestamp()
    );

    CREATE TABLE cbc_infra.organizacion_usuarios (
      id uuid PRIMARY KEY,
      nombre text NOT NULL CHECK (nombre ~ '[^[:space:]]' AND char_length(nombre) <= 120),
      estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      actualizado_en timestamptz NOT NULL DEFAULT statement_timestamp()
    );

    CREATE TABLE cbc_infra.organizacion_asignaciones (
      id uuid PRIMARY KEY,
      usuario_id uuid NOT NULL CONSTRAINT organizacion_asignacion_usuario_fk
        REFERENCES cbc_infra.organizacion_usuarios (id) ON UPDATE RESTRICT ON DELETE RESTRICT,
      laboratorio_id uuid NOT NULL CONSTRAINT organizacion_asignacion_laboratorio_fk
        REFERENCES cbc_infra.organizacion_laboratorios (id) ON UPDATE RESTRICT ON DELETE RESTRICT,
      estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      actualizado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      CONSTRAINT organizacion_asignacion_usuario_lab_unica UNIQUE (usuario_id, laboratorio_id)
    );

    CREATE INDEX organizacion_areas_laboratorio_idx ON cbc_infra.organizacion_areas (laboratorio_id);
    CREATE INDEX organizacion_asignaciones_laboratorio_idx ON cbc_infra.organizacion_asignaciones (laboratorio_id);

    CREATE FUNCTION cbc_infra.organizacion_actualizar_fecha() RETURNS trigger
      LANGUAGE plpgsql SET search_path = pg_catalog AS $funcion$
      BEGIN
        IF NEW.estado IS DISTINCT FROM OLD.estado THEN
          NEW.actualizado_en := GREATEST(OLD.actualizado_en, statement_timestamp());
        END IF;
        RETURN NEW;
      END;
      $funcion$;

    CREATE TRIGGER organizacion_fecha_estado BEFORE UPDATE OF estado ON cbc_infra.organizacion_laboratorios
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.organizacion_actualizar_fecha();
    CREATE TRIGGER organizacion_fecha_estado BEFORE UPDATE OF estado ON cbc_infra.organizacion_areas
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.organizacion_actualizar_fecha();
    CREATE TRIGGER organizacion_fecha_estado BEFORE UPDATE OF estado ON cbc_infra.organizacion_usuarios
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.organizacion_actualizar_fecha();
    CREATE TRIGGER organizacion_fecha_estado BEFORE UPDATE OF estado ON cbc_infra.organizacion_asignaciones
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.organizacion_actualizar_fecha();

    REVOKE EXECUTE ON FUNCTION cbc_infra.organizacion_actualizar_fecha() FROM PUBLIC;
    GRANT SELECT, UPDATE (estado) ON
      cbc_infra.organizacion_laboratorios, cbc_infra.organizacion_areas,
      cbc_infra.organizacion_usuarios, cbc_infra.organizacion_asignaciones TO cbc_app;
    GRANT INSERT (id, nombre) ON cbc_infra.organizacion_laboratorios, cbc_infra.organizacion_usuarios TO cbc_app;
    GRANT INSERT (id, laboratorio_id, nombre) ON cbc_infra.organizacion_areas TO cbc_app;
    GRANT INSERT (id, usuario_id, laboratorio_id) ON cbc_infra.organizacion_asignaciones TO cbc_app;
  `)
}
