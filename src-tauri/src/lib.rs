pub mod db;
pub mod security;
pub mod xml_engine;
pub mod xsd_validator;

use std::sync::Mutex;
use tauri::{Manager, State};

pub struct AppState {
    pub db: Mutex<db::Database>,
}

#[tauri::command]
fn db_load_snapshot(state: State<'_, AppState>) -> Result<Option<String>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.load_snapshot().map_err(|e| e.to_string())
}

#[tauri::command]
fn db_save_snapshot(state: State<'_, AppState>, snapshot_json: String) -> Result<(), String> {
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    db.save_snapshot(&snapshot_json).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_search_fts(state: State<'_, AppState>, query: String) -> Result<Vec<String>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.search_fts(&query).map_err(|e| e.to_string())
}

#[derive(serde::Serialize)]
struct DbInfo {
    path: String,
    integrity: String,
}

#[tauri::command]
fn db_get_info(state: State<'_, AppState>) -> Result<DbInfo, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let integrity = db.integrity_check().map_err(|e| e.to_string())?;
    Ok(DbInfo {
        path: db.db_path().to_string(),
        integrity,
    })
}

#[tauri::command]
fn db_integrity_check(state: State<'_, AppState>) -> Result<String, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.integrity_check().map_err(|e| e.to_string())
}

#[tauri::command]
fn validate_xml_secure(xml: String) -> Result<xml_engine::ValidationSummary, String> {
    Ok(xml_engine::validate_xml(&xml))
}

#[tauri::command]
fn get_validator_status_cmd(app: tauri::AppHandle) -> Result<xsd_validator::ValidatorStatus, String> {
    let res_dir = app.path().resource_dir().ok();
    Ok(xsd_validator::get_validator_status(res_dir.as_deref()))
}

#[tauri::command]
fn validate_xml_native_cmd(
    app: tauri::AppHandle,
    xml: String,
    xsd_content: Option<String>,
    schema_mode: Option<String>,
    local_imports: Option<Vec<xsd_validator::LocalSchemaFile>>,
) -> Result<xsd_validator::NativeValidationReport, String> {
    let res_dir = app.path().resource_dir().ok();
    Ok(xsd_validator::validate_xml_native_with_options(
        &xml,
        xsd_content.as_deref(),
        schema_mode.as_deref(),
        res_dir.as_deref(),
        local_imports.as_deref(),
    ))
}

#[tauri::command]
fn check_safe_path(path: String) -> Result<bool, String> {
    security::validate_relative_path(&path)
        .map(|_| true)
        .map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let database = db::Database::open_default().expect("Failed to initialize local SQLite database");

    tauri::Builder::default()
        .manage(AppState {
            db: Mutex::new(database),
        })
        .invoke_handler(tauri::generate_handler![
            db_load_snapshot,
            db_save_snapshot,
            db_search_fts,
            db_integrity_check,
            db_get_info,
            validate_xml_secure,
            validate_xml_native_cmd,
            get_validator_status_cmd,
            check_safe_path
        ])
        .run(tauri::generate_context!())
        .expect("error while running ITL XML Studio");
}
