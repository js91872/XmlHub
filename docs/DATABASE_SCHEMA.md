# Database Schema

Defined in `src/core/db/sqliteSchema.ts` (Migration v1, SQLite with `PRAGMA foreign_keys = ON` and WAL mode in `src-tauri/src/db.rs`):

- `schema_migrations`: tracks applied schema versions.
- `id_sequences`: collision-safe monotonic counters per code prefix (`BK`, `CH`, `SEC`, `BLK`, `IMG`, `STY`, `TRM`, `REL`). Deleted codes are never reused.
- `workspaces`, `schema_profiles`, `stylesheets`, `settings`.
- `content_objects`: immutable `id` (UUID v4) and `code` (`ITL-XX-000000`), mutable metadata & pointers (`current_revision_id`, `latest_approved_revision_id`).
- `content_revisions`: immutable historical XML payloads (`UNIQUE(object_id, revision_number)`), plain-text search index, approval metadata.
- `books`: publication record, variables JSON, target applicability JSON, front matter config.
- `content_placements`: unique `placement_id` UUID per placement, `parent_placement_id` hierarchy, `reuse_mode`, `pinned_revision_number`, `slot`, `sort_order`.
- `asset_objects`: illustration metadata, SHA-256 checksum, callout annotations JSON (stored separately from original asset).
- `terminology_entries`, `translations` (`UNIQUE(source_object_id, target_language)`), `review_comments`.
- `publication_releases` & `publication_manifest_items`: immutable manifest per published output.
- `audit_events`: chronological action log.
- `content_fts`: FTS5 virtual table DDL prepared for native Rust SQLite search.
