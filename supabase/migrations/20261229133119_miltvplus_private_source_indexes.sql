CREATE INDEX IF NOT EXISTS content_sources_vault_secret_id_idx
  ON private.content_sources(vault_secret_id)
  WHERE vault_secret_id IS NOT NULL;
