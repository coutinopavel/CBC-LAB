export function up(pgm) {
  pgm.sql(`
    ALTER TABLE cbc_infra.identidad_vinculos ADD UNIQUE (id, usuario_id, emisor);
    ALTER TABLE cbc_infra.identidad_sesiones
      ADD COLUMN emisor_oidc text,
      ADD COLUMN cliente_oidc text CHECK (char_length(cliente_oidc) BETWEEN 1 AND 255),
      ADD COLUMN sid_oidc text CHECK (char_length(sid_oidc) BETWEEN 1 AND 255),
      ADD COLUMN origen_oidc_en timestamptz,
      ADD CONSTRAINT identidad_sesion_ambito_oidc CHECK (
        (emisor_oidc IS NULL AND cliente_oidc IS NULL AND sid_oidc IS NULL AND origen_oidc_en IS NULL) OR
        (emisor_oidc IS NOT NULL AND cliente_oidc IS NOT NULL AND origen_oidc_en IS NOT NULL)
      ),
      ADD FOREIGN KEY (vinculo_id, usuario_id, emisor_oidc)
        REFERENCES cbc_infra.identidad_vinculos (id, usuario_id, emisor);
    CREATE INDEX identidad_sesion_sid_idx
      ON cbc_infra.identidad_sesiones (emisor_oidc, cliente_oidc, sid_oidc) WHERE sid_oidc IS NOT NULL;
    CREATE INDEX identidad_sesion_sujeto_idx
      ON cbc_infra.identidad_sesiones (emisor_oidc, cliente_oidc, vinculo_id);

    CREATE TABLE cbc_infra.identidad_cierres_oidc (
      emisor text NOT NULL CHECK (char_length(emisor) BETWEEN 1 AND 512),
      cliente text NOT NULL CHECK (char_length(cliente) BETWEEN 1 AND 255),
      jti_hash text NOT NULL CHECK (jti_hash ~ '^[a-f0-9]{64}$'),
      sid text CHECK (char_length(sid) BETWEEN 1 AND 255),
      sujeto text CHECK (char_length(sujeto) BETWEEN 1 AND 255),
      emitido_en timestamptz NOT NULL,
      recibido_en timestamptz NOT NULL DEFAULT statement_timestamp(),
      PRIMARY KEY (emisor, cliente, jti_hash),
      CHECK (sid IS NOT NULL OR sujeto IS NOT NULL)
    );
    CREATE INDEX identidad_cierre_sid_idx ON cbc_infra.identidad_cierres_oidc (emisor, cliente, sid);
    CREATE INDEX identidad_cierre_sujeto_idx ON cbc_infra.identidad_cierres_oidc (emisor, cliente, sujeto, emitido_en)
      WHERE sid IS NULL;
    CREATE INDEX identidad_cierre_retencion_idx ON cbc_infra.identidad_cierres_oidc (emisor, cliente, recibido_en);
    GRANT SELECT, INSERT, DELETE ON cbc_infra.identidad_cierres_oidc TO cbc_app;
    GRANT INSERT (emisor_oidc, cliente_oidc, sid_oidc, origen_oidc_en) ON cbc_infra.identidad_sesiones TO cbc_app;
  `)
}
