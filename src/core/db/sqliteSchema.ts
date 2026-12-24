/**
 * Normalized, migration-controlled SQLite DDL for ITL XML Studio.
 * Shared across the native Tauri 2 Rust backend (rusqlite + FTS5) and sql.js WASM adapter.
 */
export const SQLITE_SCHEMA_VERSION = 1;

export const SQLITE_MIGRATION_V1 = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS id_sequences (
  prefix TEXT PRIMARY KEY,
  current_value INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS schema_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  namespace TEXT NOT NULL,
  is_provisional INTEGER NOT NULL DEFAULT 1,
  profile_json TEXT NOT NULL,
  xsd_content TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS content_objects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en',
  schema_id TEXT NOT NULL REFERENCES schema_profiles(id),
  technical_system TEXT NOT NULL DEFAULT 'General',
  tags_json TEXT NOT NULL DEFAULT '[]',
  author TEXT NOT NULL,
  is_safety_critical INTEGER NOT NULL DEFAULT 0,
  is_favourite INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  provenance_source_id TEXT NULL,
  applicability_json TEXT NOT NULL DEFAULT '{}',
  current_revision_id TEXT NULL,
  latest_approved_revision_id TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS content_revisions (
  id TEXT PRIMARY KEY,
  object_id TEXT NOT NULL REFERENCES content_objects(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  status TEXT NOT NULL,
  xml_payload TEXT NOT NULL,
  plain_text_index TEXT NOT NULL,
  change_description TEXT NOT NULL DEFAULT '',
  author TEXT NOT NULL,
  approved_by TEXT NULL,
  approved_at TEXT NULL,
  previous_revision_id TEXT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(object_id, revision_number)
);

CREATE TABLE IF NOT EXISTS stylesheets (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  category TEXT NOT NULL,
  config_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  book_kind TEXT NOT NULL,
  schema_id TEXT NOT NULL REFERENCES schema_profiles(id),
  stylesheet_id TEXT NOT NULL REFERENCES stylesheets(id),
  language TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'draft',
  applicability_json TEXT NOT NULL DEFAULT '{}',
  variables_json TEXT NOT NULL DEFAULT '{}',
  front_matter_json TEXT NOT NULL DEFAULT '{}',
  is_demo INTEGER NOT NULL DEFAULT 0,
  author TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS content_placements (
  placement_id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  parent_placement_id TEXT NULL REFERENCES content_placements(placement_id) ON DELETE CASCADE,
  object_id TEXT NOT NULL REFERENCES content_objects(id) ON DELETE RESTRICT,
  reuse_mode TEXT NOT NULL,
  pinned_revision_number INTEGER NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  slot TEXT NOT NULL DEFAULT 'body',
  title_override TEXT NULL,
  applicability_override_json TEXT NULL
);

CREATE TABLE IF NOT EXISTS asset_objects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL,
  extension TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  width_px INTEGER NOT NULL,
  height_px INTEGER NOT NULL,
  dpi INTEGER NOT NULL DEFAULT 300,
  checksum_sha256 TEXT NOT NULL,
  data_url TEXT NOT NULL,
  annotations_json TEXT NOT NULL DEFAULT '[]',
  rotation_deg INTEGER NOT NULL DEFAULT 0,
  language TEXT NOT NULL DEFAULT 'neutral',
  applicability_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft',
  author TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS terminology_entries (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  preferred_term TEXT NOT NULL,
  definition TEXT NOT NULL,
  synonyms_json TEXT NOT NULL DEFAULT '[]',
  prohibited_terms_json TEXT NOT NULL DEFAULT '[]',
  abbreviation TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'General',
  source TEXT NOT NULL DEFAULT '',
  standard_ref TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en',
  translations_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft',
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS translations (
  id TEXT PRIMARY KEY,
  source_object_id TEXT NOT NULL REFERENCES content_objects(id) ON DELETE CASCADE,
  source_revision_number INTEGER NOT NULL,
  target_language TEXT NOT NULL,
  translated_title TEXT NOT NULL,
  translated_xml TEXT NOT NULL,
  translation_revision INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending',
  translator TEXT NOT NULL DEFAULT '',
  reviewer TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  UNIQUE(source_object_id, target_language)
);

CREATE TABLE IF NOT EXISTS review_comments (
  id TEXT PRIMARY KEY,
  object_id TEXT NOT NULL REFERENCES content_objects(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  author TEXT NOT NULL,
  role TEXT NOT NULL,
  text TEXT NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS publication_releases (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  book_id TEXT NOT NULL REFERENCES books(id),
  book_code TEXT NOT NULL,
  book_title TEXT NOT NULL,
  format TEXT NOT NULL,
  stylesheet_id TEXT NOT NULL,
  stylesheet_revision INTEGER NOT NULL,
  language TEXT NOT NULL,
  applicability_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL,
  warning_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  file_name TEXT NOT NULL,
  asset_checksums_json TEXT NOT NULL DEFAULT '{}',
  published_by TEXT NOT NULL,
  published_at TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS publication_manifest_items (
  release_id TEXT NOT NULL REFERENCES publication_releases(id) ON DELETE CASCADE,
  placement_id TEXT NOT NULL,
  object_id TEXT NOT NULL,
  object_code TEXT NOT NULL,
  title TEXT NOT NULL,
  revision_id TEXT NOT NULL,
  revision_number INTEGER NOT NULL,
  reuse_mode TEXT NOT NULL,
  PRIMARY KEY (release_id, placement_id)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  actor TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_placements_book ON content_placements(book_id);
CREATE INDEX IF NOT EXISTS idx_placements_object ON content_placements(object_id);
CREATE INDEX IF NOT EXISTS idx_revisions_object ON content_revisions(object_id);
CREATE INDEX IF NOT EXISTS idx_assets_checksum ON asset_objects(checksum_sha256);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_events(entity_type, entity_id);
`;

export const SQLITE_FTS5_V1 = `
CREATE VIRTUAL TABLE IF NOT EXISTS content_fts USING fts5(
  object_id UNINDEXED,
  code,
  title,
  plain_text,
  tags
);
`;
