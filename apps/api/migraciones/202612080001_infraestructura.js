export function up(pgm) {
  pgm.sql(`
    CREATE TABLE cbc_infra.version_infraestructura (
      version integer PRIMARY KEY CHECK (version > 0)
    );
    INSERT INTO cbc_infra.version_infraestructura (version) VALUES (1);
    GRANT SELECT ON TABLE cbc_infra.version_infraestructura TO cbc_app;
  `)
}
