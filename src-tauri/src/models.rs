use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfFileInfo {
    pub session_id: String,
    pub file_name: String,
    pub original_path: String,
    pub original_size: u64,
    pub page_count: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub default_save_dir: Option<String>,
    pub filename_suffix: Option<String>,
    pub overwrite_existing: bool,
    pub language: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveResult {
    pub saved_path: String,
    pub bytes_written: u64,
    pub page_count: usize,
}
