use rusqlite::{params, Connection, Result};
use std::path::PathBuf;

pub struct Database {
    conn: Connection,
    path: String,
}

impl Database {
    pub fn open_default() -> Result<Self> {
        let dir = dirs_fallback();
        let _ = std::fs::create_dir_all(&dir);
        let db_path = dir.join("itl-xml-studio.sqlite3");
        Self::open_at(db_path)
    }

    pub fn open_in_memory() -> Result<Self> {
        let conn = Connection::open_in_memory()?;
        Self::init_schema(&conn)?;
        Ok(Self {
            conn,
            path: ":memory:".to_string(),
        })
    }

    pub fn open_at(path: PathBuf) -> Result<Self> {
        let conn = Connection::open(&path)?;
        conn.execute_batch("PRAGMA journal_mode = WAL;")?;
        Self::init_schema(&conn)?;
        Ok(Self {
            conn,
            path: path.to_string_lossy().to_string(),
        })
    }

    pub fn db_path(&self) -> &str {
        &self.path
    }

    fn init_schema(conn: &Connection) -> Result<()> {
        conn.execute_batch(
            "PRAGMA foreign_keys = ON;
             CREATE TABLE IF NOT EXISTS schema_migrations (
               version INTEGER PRIMARY KEY,
               applied_at TEXT NOT NULL DEFAULT (datetime('now'))
             );
             CREATE TABLE IF NOT EXISTS workspace_snapshots (
               id TEXT PRIMARY KEY,
               payload_json TEXT NOT NULL,
               updated_at TEXT NOT NULL DEFAULT (datetime('now'))
             );
             CREATE TABLE IF NOT EXISTS id_sequences (
               prefix TEXT PRIMARY KEY,
               current_value INTEGER NOT NULL DEFAULT 0
             );
             CREATE TABLE IF NOT EXISTS content_objects (
               id TEXT PRIMARY KEY,
               code TEXT NOT NULL UNIQUE,
               type TEXT NOT NULL,
               title TEXT NOT NULL,
               language TEXT NOT NULL DEFAULT 'en',
               updated_at TEXT NOT NULL DEFAULT (datetime('now'))
             );
             CREATE TABLE IF NOT EXISTS content_revisions (
               id TEXT PRIMARY KEY,
               object_id TEXT NOT NULL REFERENCES content_objects(id) ON DELETE CASCADE,
               revision_number INTEGER NOT NULL,
               status TEXT NOT NULL,
               xml_payload TEXT NOT NULL,
               plain_text TEXT NOT NULL DEFAULT '',
               UNIQUE(object_id, revision_number)
             );
             CREATE VIRTUAL TABLE IF NOT EXISTS content_fts USING fts5(
               object_id UNINDEXED,
               code,
               title,
               plain_text
             );
             INSERT OR IGNORE INTO schema_migrations(version) VALUES (1);
             INSERT OR IGNORE INTO schema_migrations(version) VALUES (2);",
        )?;
        Ok(())
    }

    pub fn load_snapshot(&self) -> Result<Option<String>> {
        let mut stmt = self
            .conn
            .prepare("SELECT payload_json FROM workspace_snapshots WHERE id = 'default'")?;
        let mut rows = stmt.query([])?;
        if let Some(row) = rows.next()? {
            let val: String = row.get(0)?;
            Ok(Some(val))
        } else {
            Ok(None)
        }
    }

    pub fn save_snapshot(&mut self, json: &str) -> Result<()> {
        let tx = self.conn.transaction()?;
        tx.execute(
            "INSERT INTO workspace_snapshots(id, payload_json, updated_at)
             VALUES ('default', ?1, datetime('now'))
             ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = datetime('now')",
            params![json],
        )?;
        // Refresh normalized search index tables inside the same transaction
        if let Ok(parsed) = serde_json::from_str::<serde_json::Value>(json) {
            if let Some(objects) = parsed.get("contentObjects").and_then(|v| v.as_array()) {
                tx.execute("DELETE FROM content_fts", [])?;
                for obj in objects {
                    let id = obj.get("id").and_then(|v| v.as_str()).unwrap_or("");
                    let code = obj.get("code").and_then(|v| v.as_str()).unwrap_or("");
                    let title = obj.get("title").and_then(|v| v.as_str()).unwrap_or("");
                    let obj_type = obj.get("type").and_then(|v| v.as_str()).unwrap_or("block");
                    let lang = obj.get("language").and_then(|v| v.as_str()).unwrap_or("en");
                    if !id.is_empty() && !code.is_empty() {
                        tx.execute(
                            "INSERT INTO content_objects(id, code, type, title, language, updated_at)
                             VALUES (?1, ?2, ?3, ?4, ?5, datetime('now'))
                             ON CONFLICT(id) DO UPDATE SET title = excluded.title, updated_at = datetime('now')",
                            params![id, code, obj_type, title, lang],
                        )?;
                        tx.execute(
                            "INSERT INTO content_fts(object_id, code, title, plain_text) VALUES (?1, ?2, ?3, ?4)",
                            params![id, code, title, title],
                        )?;
                    }
                }
            }
        }
        tx.commit()?;
        Ok(())
    }

    pub fn search_fts(&self, query: &str) -> Result<Vec<String>> {
        let mut stmt = self
            .conn
            .prepare("SELECT object_id FROM content_fts WHERE content_fts MATCH ?1 LIMIT 50")?;
        let rows = stmt.query_map(params![query], |r| r.get::<_, String>(0))?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }

    pub fn integrity_check(&self) -> Result<String> {
        let res: String = self
            .conn
            .query_row("PRAGMA integrity_check", [], |r| r.get(0))?;
        Ok(res)
    }
}

fn dirs_fallback() -> PathBuf {
    if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
        PathBuf::from(local_app).join("ITL-XML-Studio")
    } else if let Ok(home) = std::env::var("HOME") {
        PathBuf::from(home).join(".local").join("share").join("itl-xml-studio")
    } else {
        PathBuf::from(".")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_snapshot_roundtrip_fts_and_integrity() {
        let mut db = Database::open_in_memory().expect("open memory db");
        let payload = r#"{"contentObjects":[{"id":"11111111-1111-4111-8111-000000000001","code":"ITL-CH-000001","type":"chapter","title":"General Safety Guidelines","language":"en"}]}"#;
        db.save_snapshot(payload).expect("save snapshot");
        let loaded = db.load_snapshot().expect("load").expect("present");
        assert!(loaded.contains("General Safety Guidelines"));
        let hits = db.search_fts("Safety").expect("fts");
        assert_eq!(hits.len(), 1);
        assert_eq!(db.integrity_check().expect("integrity"), "ok");
        assert_eq!(db.db_path(), ":memory:");
    }

    #[test]
    fn test_unique_code_constraint_blocks_duplicates() {
        let db = Database::open_in_memory().expect("open memory db");
        db.conn
            .execute(
                "INSERT INTO content_objects(id, code, type, title) VALUES ('u1','ITL-CH-000001','chapter','A')",
                [],
            )
            .expect("first insert");
        let dup = db.conn.execute(
            "INSERT INTO content_objects(id, code, type, title) VALUES ('u2','ITL-CH-000001','chapter','B')",
            [],
        );
        assert!(dup.is_err());
    }

    #[test]
    fn test_file_persistence_migrations_fk_and_rollback() {
        let tmp_dir = std::env::temp_dir().join(format!("itl-db-test-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&tmp_dir).expect("create temp dir");
        let db_file = tmp_dir.join("workspace.sqlite3");

        {
            let mut db = Database::open_at(db_file.clone()).expect("open file db");
            let mig_count: i64 = db
                .conn
                .query_row("SELECT COUNT(*) FROM schema_migrations", [], |r| r.get(0))
                .expect("count migrations");
            assert!(mig_count >= 2);

            let payload = r#"{"contentObjects":[{"id":"obj-1","code":"ITL-CH-000010","type":"chapter","title":"Hydraulics Maintenance","language":"en"}]}"#;
            db.save_snapshot(payload).expect("save file snapshot");

            // Insert revision linked by foreign key, then delete parent to verify CASCADE
            db.conn
                .execute(
                    "INSERT INTO content_revisions(id, object_id, revision_number, status, xml_payload) VALUES ('rev-1','obj-1',1,'approved','<chapter/>')",
                    [],
                )
                .expect("insert rev");
            // Failed transaction must roll back cleanly
            let rollback_res: Result<()> = (|| {
                let tx = db.conn.transaction()?;
                tx.execute(
                    "INSERT INTO content_objects(id, code, type, title) VALUES ('obj-2','ITL-CH-000011','chapter','Temp')",
                    [],
                )?;
                tx.execute(
                    "INSERT INTO content_objects(id, code, type, title) VALUES ('obj-3','ITL-CH-000011','chapter','Dup')",
                    [],
                )?;
                tx.commit()?;
                Ok(())
            })();
            assert!(rollback_res.is_err());
            let obj2_exists: i64 = db
                .conn
                .query_row("SELECT COUNT(*) FROM content_objects WHERE id = 'obj-2'", [], |r| r.get(0))
                .expect("check rollback");
            assert_eq!(obj2_exists, 0);

            db.conn
                .execute("DELETE FROM content_objects WHERE id = 'obj-1'", [])
                .expect("delete parent");
            let rev_after: i64 = db
                .conn
                .query_row("SELECT COUNT(*) FROM content_revisions WHERE id = 'rev-1'", [], |r| r.get(0))
                .expect("check cascade");
            assert_eq!(rev_after, 0);
        }

        // Reopen from disk and confirm snapshot persisted
        let reopened = Database::open_at(db_file).expect("reopen file db");
        let loaded = reopened.load_snapshot().expect("load").expect("present");
        assert!(loaded.contains("Hydraulics Maintenance"));
        assert_eq!(reopened.integrity_check().expect("integrity"), "ok");

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn test_workspace_dir_is_separate_from_program_files() {
        let dir = dirs_fallback();
        let lower = dir.to_string_lossy().to_ascii_lowercase();
        assert!(!lower.contains("program files"));
    }
}
