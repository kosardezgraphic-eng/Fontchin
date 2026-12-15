#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod sfnt_patcher;
mod windows_fonts;

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use std::fs;
use std::process::Command;
use windows_fonts::{
    apply_prefix_to_windows_font, get_backup_dir, get_env_info, restore_windows_font,
    scan_all_windows_fonts, validate_font_path, ApplyPrefixResult, WindowsEnvInfo,
    WindowsFontEntry,
};

#[tauri::command]
fn get_windows_env_info() -> WindowsEnvInfo {
    get_env_info()
}

#[tauri::command]
fn scan_windows_fonts() -> Vec<WindowsFontEntry> {
    scan_all_windows_fonts()
}

#[tauri::command]
fn read_font_base64(full_path: String) -> Result<String, String> {
    let safe_path = validate_font_path(&full_path)?;
    let bytes = fs::read(&safe_path).map_err(|e| format!("خطا در خواندن فایل فونت: {}", e))?;
    Ok(BASE64.encode(bytes))
}

#[tauri::command]
fn apply_windows_prefix(
    full_path: String,
    prefix: String,
    patch_postscript: bool,
    auto_space: bool,
) -> Result<ApplyPrefixResult, String> {
    apply_prefix_to_windows_font(&full_path, &prefix, patch_postscript, auto_space)
}

#[tauri::command]
fn restore_windows_font_original(file_name: String) -> Result<String, String> {
    restore_windows_font(&file_name)
}

#[tauri::command]
fn open_font_in_explorer(full_path: String) -> Result<(), String> {
    let safe_path = validate_font_path(&full_path)?;
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(format!("/select,{}", safe_path.to_string_lossy()))
            .spawn()
            .map_err(|e| format!("خطا در باز کردن اکسپلورر: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
fn open_backup_folder() -> Result<(), String> {
    let dir = get_backup_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("خطا در ایجاد پوشه پشتیبان: {}", e))?;
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(dir.to_string_lossy().to_string())
            .spawn()
            .map_err(|e| format!("خطا در باز کردن پوشه پشتیبان: {}", e))?;
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_windows_env_info,
            scan_windows_fonts,
            read_font_base64,
            apply_windows_prefix,
            restore_windows_font_original,
            open_font_in_explorer,
            open_backup_folder,
        ])
        .run(tauri::generate_context!())
        .expect("خطا در اجرای برنامه بومی قلم‌چین");
}
