mod models;
mod settings;
mod splitter;

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use tauri::{ipc::Response, AppHandle, State};
use tauri_plugin_opener::OpenerExt;
use uuid::Uuid;

use crate::models::{AppSettings, PdfFileInfo, SaveResult};
use crate::settings::{load_settings, write_settings};
use crate::splitter::{extract_pages, inspect_pdf};

struct PdfSession {
    original_path: PathBuf,
    original_bytes: Arc<Vec<u8>>,
}

#[derive(Default)]
pub struct AppState {
    sessions: Mutex<HashMap<String, PdfSession>>,
}

#[tauri::command]
async fn open_pdf(path: String, state: State<'_, AppState>) -> Result<PdfFileInfo, String> {
    let path_buf = PathBuf::from(&path);
    if !path_buf.exists() {
        return Err("File does not exist.".to_string());
    }

    let bytes = tauri::async_runtime::spawn_blocking(move || fs::read(&path_buf))
        .await
        .map_err(|e| format!("Task join error: {e}"))?
        .map_err(|e| format!("Failed to read PDF file: {e}"))?;

    let original_size = bytes.len() as u64;
    let bytes_arc = Arc::new(bytes);
    let bytes_for_inspect = Arc::clone(&bytes_arc);

    let page_count =
        tauri::async_runtime::spawn_blocking(move || inspect_pdf(&bytes_for_inspect))
            .await
            .map_err(|e| format!("Task join error: {e}"))??;

    let file_name = Path::new(&path)
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "document.pdf".to_string());

    let session_id = Uuid::new_v4().to_string();

    {
        let mut sessions = state
            .sessions
            .lock()
            .map_err(|_| "Session state lock poisoned".to_string())?;
        sessions.clear();
        sessions.insert(
            session_id.clone(),
            PdfSession {
                original_path: PathBuf::from(&path),
                original_bytes: bytes_arc,
            },
        );
    }

    Ok(PdfFileInfo {
        session_id,
        file_name,
        original_path: path,
        original_size,
        page_count,
    })
}

#[tauri::command]
async fn get_pdf_bytes(session_id: String, state: State<'_, AppState>) -> Result<Response, String> {
    let original_bytes = {
        let sessions = state
            .sessions
            .lock()
            .map_err(|_| "Session state lock poisoned".to_string())?;
        let session = sessions
            .get(&session_id)
            .ok_or_else(|| "PDF session not found.".to_string())?;
        Arc::clone(&session.original_bytes)
    };

    Ok(Response::new((*original_bytes).clone()))
}

#[tauri::command]
fn get_settings(app: AppHandle) -> Result<AppSettings, String> {
    load_settings(&app)
}

#[tauri::command]
fn save_settings(app: AppHandle, settings: AppSettings) -> Result<AppSettings, String> {
    write_settings(&app, &settings)?;
    Ok(settings)
}

#[tauri::command]
async fn save_split_pdf(
    app: AppHandle,
    session_id: String,
    page_numbers: Vec<u32>,
    destination_path: Option<String>,
    target_dir: Option<String>,
    state: State<'_, AppState>,
) -> Result<SaveResult, String> {
    if page_numbers.is_empty() {
        return Err("Please select at least one page.".to_string());
    }

    let (original_path, original_bytes) = {
        let sessions = state
            .sessions
            .lock()
            .map_err(|_| "Session state lock poisoned".to_string())?;
        let session = sessions
            .get(&session_id)
            .ok_or_else(|| "PDF session not found. Please reopen the file.".to_string())?;
        (
            session.original_path.clone(),
            Arc::clone(&session.original_bytes),
        )
    };

    let selected_count = page_numbers.len();
    let bytes_to_write = tauri::async_runtime::spawn_blocking(move || {
        extract_pages(&original_bytes, &page_numbers)
    })
    .await
    .map_err(|e| format!("PDF extraction task failed: {e}"))??;

    let settings = load_settings(&app)?;
    let dest = if let Some(explicit) = destination_path {
        PathBuf::from(explicit)
    } else {
        let folder = target_dir
            .or(settings.default_save_dir.clone())
            .ok_or_else(|| "No destination directory configured.".to_string())?;
        build_output_path(
            Path::new(&folder),
            &original_path,
            settings.filename_suffix.as_deref(),
            settings.overwrite_existing,
        )
    };

    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create output directory: {e}"))?;
    }

    let len = bytes_to_write.len() as u64;
    let dest_clone = dest.clone();
    tauri::async_runtime::spawn_blocking(move || fs::write(&dest_clone, &bytes_to_write))
        .await
        .map_err(|e| format!("Save task failed: {e}"))?
        .map_err(|e| format!("Failed to write output PDF: {e}"))?;

    Ok(SaveResult {
        saved_path: dest.to_string_lossy().to_string(),
        bytes_written: len,
        page_count: selected_count,
    })
}

fn build_output_path(
    dir: &Path,
    original_path: &Path,
    suffix: Option<&str>,
    overwrite_existing: bool,
) -> PathBuf {
    let stem = original_path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "document".to_string());
    let suffix_str = suffix.unwrap_or("_split");
    let candidate = dir.join(format!("{stem}{suffix_str}.pdf"));
    if overwrite_existing || !candidate.exists() {
        return candidate;
    }
    for idx in 2..1000 {
        let numbered = dir.join(format!("{stem}{suffix_str} ({idx}).pdf"));
        if !numbered.exists() {
            return numbered;
        }
    }
    candidate
}

#[tauri::command]
fn reveal_in_file_manager(app: AppHandle, path: String) -> Result<(), String> {
    app.opener()
        .reveal_item_in_dir(path)
        .map_err(|e| format!("Failed to open file location: {e}"))
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            open_pdf,
            get_pdf_bytes,
            get_settings,
            save_settings,
            save_split_pdf,
            reveal_in_file_manager,
            quit_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running SplitPDF application");
}
