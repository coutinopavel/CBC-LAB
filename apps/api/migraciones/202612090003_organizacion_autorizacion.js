const dependencias = [
  'organizacion_laboratorios',
  'organizacion_areas',
  'organizacion_asignaciones',
  'organizacion_puestos',
  'organizacion_adscripciones',
  'organizacion_ocupaciones',
]

export function up(pgm) {
  pgm.sql(`
    ALTER TABLE cbc_infra.organizacion_areas
      ADD CONSTRAINT organizacion_area_id_sede UNIQUE (id, laboratorio_id);
    ALTER TABLE cbc_infra.organizacion_asignaciones
      ADD CONSTRAINT organizacion_asignacion_id_actor_sede UNIQUE (id, usuario_id, laboratorio_id);

    CREATE TABLE cbc_infra.organizacion_puestos (
      id uuid PRIMARY KEY,
      clave text NOT NULL UNIQUE CHECK (clave ~ '^[a-z][a-z0-9_-]{0,79}$'),
      nombre text NOT NULL CHECK (nombre ~ '[^[:space:]]' AND char_length(nombre) <= 120),
      descripcion text NOT NULL DEFAULT '' CHECK (char_length(descripcion) <= 500),
      estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo')),
      distribucion text NOT NULL DEFAULT 'pendiente' CHECK (distribucion IN ('pendiente','confirmada')),
      creado_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      actualizado_en timestamptz NOT NULL DEFAULT statement_timestamp()
    );

    CREATE TABLE cbc_infra.organizacion_puestos_sedes (
      puesto_id uuid REFERENCES cbc_infra.organizacion_puestos (id),
      laboratorio_id uuid REFERENCES cbc_infra.organizacion_laboratorios (id),
      estado text NOT NULL CHECK (estado IN ('activo','inactivo')),
      referencia text NOT NULL CHECK (referencia ~ '[^[:space:]]' AND char_length(referencia) <= 160),
      PRIMARY KEY (puesto_id, laboratorio_id)
    );

    CREATE TABLE cbc_infra.organizacion_adscripciones (
      id uuid PRIMARY KEY,
      asignacion_id uuid NOT NULL,
      usuario_id uuid NOT NULL,
      laboratorio_id uuid NOT NULL,
      area_id uuid NOT NULL,
      inicio timestamptz NOT NULL,
      fin timestamptz,
      estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo')),
      CHECK (isfinite(inicio) AND (fin IS NULL OR (isfinite(fin) AND inicio < fin))),
      FOREIGN KEY (asignacion_id, usuario_id, laboratorio_id)
        REFERENCES cbc_infra.organizacion_asignaciones (id, usuario_id, laboratorio_id),
      FOREIGN KEY (area_id, laboratorio_id) REFERENCES cbc_infra.organizacion_areas (id, laboratorio_id),
      UNIQUE (id, asignacion_id, laboratorio_id, area_id)
    );
    CREATE INDEX organizacion_adscripcion_asignacion_area_idx
      ON cbc_infra.organizacion_adscripciones (asignacion_id, area_id);

    CREATE TABLE cbc_infra.organizacion_ocupaciones (
      id uuid PRIMARY KEY,
      asignacion_id uuid NOT NULL,
      usuario_id uuid NOT NULL,
      laboratorio_id uuid NOT NULL,
      puesto_id uuid NOT NULL REFERENCES cbc_infra.organizacion_puestos (id),
      adscripcion_id uuid,
      area_id uuid,
      inicio timestamptz NOT NULL,
      fin timestamptz,
      estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo')),
      CHECK ((adscripcion_id IS NULL) = (area_id IS NULL)),
      CHECK (isfinite(inicio) AND (fin IS NULL OR (isfinite(fin) AND inicio < fin))),
      FOREIGN KEY (asignacion_id, usuario_id, laboratorio_id)
        REFERENCES cbc_infra.organizacion_asignaciones (id, usuario_id, laboratorio_id),
      FOREIGN KEY (adscripcion_id, asignacion_id, laboratorio_id, area_id)
        REFERENCES cbc_infra.organizacion_adscripciones (id, asignacion_id, laboratorio_id, area_id),
      UNIQUE (id, asignacion_id, laboratorio_id),
      UNIQUE NULLS NOT DISTINCT (asignacion_id, puesto_id, area_id, inicio, fin)
    );
    CREATE INDEX organizacion_ocupacion_asignacion_idx ON cbc_infra.organizacion_ocupaciones (asignacion_id, puesto_id);

    CREATE FUNCTION cbc_infra.aut_avanzar_generacion() RETURNS trigger
    LANGUAGE plpgsql SET search_path = pg_catalog AS $f$
    BEGIN
      IF NEW.estado IS DISTINCT FROM OLD.estado THEN
        NEW.generacion_autorizacion := OLD.generacion_autorizacion + 1;
      END IF;
      RETURN NEW;
    END;
    $f$;
    REVOKE EXECUTE ON FUNCTION cbc_infra.aut_avanzar_generacion() FROM PUBLIC;
    CREATE TRIGGER organizacion_fecha_estado BEFORE UPDATE ON cbc_infra.organizacion_puestos
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.organizacion_actualizar_fecha();
    CREATE FUNCTION cbc_infra.aut_validar_puesto_sede() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
    DECLARE
      perfil cbc_infra.organizacion_puestos%ROWTYPE;
    BEGIN
      IF NEW.estado <> 'activo' THEN RETURN NEW; END IF;
      SELECT * INTO STRICT perfil FROM cbc_infra.organizacion_puestos WHERE id = NEW.puesto_id FOR SHARE;
      IF perfil.estado <> 'activo' OR (perfil.distribucion = 'confirmada' AND NOT EXISTS (
        SELECT 1 FROM cbc_infra.organizacion_puestos_sedes
        WHERE puesto_id = NEW.puesto_id AND laboratorio_id = NEW.laboratorio_id AND estado = 'activo'
        FOR SHARE
      )) THEN RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'aut_puesto_sede_no_disponible'; END IF;
      RETURN NEW;
    END;
    $f$;
    REVOKE ALL ON FUNCTION cbc_infra.aut_validar_puesto_sede() FROM PUBLIC;
    CREATE TRIGGER aut_validar_ocupacion BEFORE INSERT OR UPDATE OF estado ON cbc_infra.organizacion_ocupaciones
      FOR EACH ROW EXECUTE FUNCTION cbc_infra.aut_validar_puesto_sede();

    GRANT INSERT (id,clave,nombre,descripcion,distribucion), UPDATE (nombre,descripcion,estado)
      ON cbc_infra.organizacion_puestos TO cbc_app;
    GRANT INSERT (id,asignacion_id,usuario_id,laboratorio_id,area_id,inicio,fin), UPDATE (estado)
      ON cbc_infra.organizacion_adscripciones TO cbc_app;
    GRANT INSERT (id,asignacion_id,usuario_id,laboratorio_id,puesto_id,adscripcion_id,area_id,inicio,fin), UPDATE (estado)
      ON cbc_infra.organizacion_ocupaciones TO cbc_app;
    GRANT SELECT ON cbc_infra.organizacion_puestos, cbc_infra.organizacion_puestos_sedes,
      cbc_infra.organizacion_adscripciones, cbc_infra.organizacion_ocupaciones TO cbc_app;
  `)
  for (const tabla of dependencias) {
    pgm.sql(`
      ALTER TABLE cbc_infra.${tabla} ADD COLUMN generacion_autorizacion bigint NOT NULL DEFAULT 0;
      CREATE TRIGGER aut_generacion_estado BEFORE UPDATE OF estado ON cbc_infra.${tabla}
        FOR EACH ROW EXECUTE FUNCTION cbc_infra.aut_avanzar_generacion();
    `)
  }
}
