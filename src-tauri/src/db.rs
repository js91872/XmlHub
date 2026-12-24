use rusqlite::{params, Connection, Result};
use std::path::PathBuf;

pub struct Database {
    conn: Connection,
}

impl Database {
    pub fn open_default() -> Result<Self> {
        let dir = dirs_fallback();
        let _ = std::fs::create_dir_all(&dir);
        let db_path = dir.join("itl-xml-studio.sqlite3");
        Self::open_at(db_path)
    }

    pub fn open_at(path: PathBuf) -> Result<Self> {
        let conn = Connection::open(path)?;
        conn.execute_batch(
            "PRAGMA foreign_keys = ON;
             PRAGMA journal_mode = WAL;
             CREATE TABLE IF NOT EXISTS workspace_snapshots (
               id TEXT PRIMARY KEY,
               payload_json TEXT NOT NULL,
               updated_at TEXT NOT NULL DEFAULT (datetime('now'))
             );
             CREATE TABLE IF NOT EXISTS schema_migrations (
               version INTEGER PRIMARY KEY,
               applied_at TEXT NOT NULL DEFAULT (datetime('now'))
             );
             INSERT OR IGNORE INTO schema_migrations(version) VALUES (1);",
        )?;
        Ok(Self { conn })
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

    pub fn save_snapshot(&self, json: &str) -> Result<()> {
        self.conn.execute(
            "INSERT INTO workspace_snapshots(id, payload_json, updated_at)
             VALUES ('default', ?1, datetime('now'))
             ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = datetime('now')",
            params![json],
        )?;
        Ok(())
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
