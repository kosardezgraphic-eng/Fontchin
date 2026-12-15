#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod sfnt_patcher;
mod windows_fonts;

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use std::fs;
use std::process::Command;
use windows_fonts::{
    apply_prefix_to_windows_font, get_backup_dir, get_env_info, install_font_to_windows,
    list_windows_backups, restore_removed_windows_font, restore_windows_font,
    scan_all_windows_fonts, uninstall_windows_font, validate_font_path, ApplyPrefixResult,
    WindowsBackupEntry, WindowsEnvInfo, WindowsFontEntry,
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
    suffix: Option<String>,
    patch_postscript: bool,
    auto_space: bool,
) -> Result<ApplyPrefixResult, String> {
    apply_prefix_to_windows_font(
        &full_path,
        &prefix,
        suffix.as_deref().unwrap_or(""),
        patch_postscript,
        auto_space,
    )
}

#[tauri::command]
fn install_windows_font(
    file_name: String,
    bytes_base64: String,
    prefix: Option<String>,
    suffix: Option<String>,
    patch_postscript: bool,
    auto_space: bool,
) -> Result<ApplyPrefixResult, String> {
    let raw = BASE64
        .decode(bytes_base64)
        .map_err(|_| "داده باینری فونت نامعتبر است.".to_string())?;
    install_font_to_windows(
        &file_name,
        &raw,
        prefix.as_deref().unwrap_or(""),
        suffix.as_deref().unwrap_or(""),
        patch_postscript,
        auto_space,
    )
}

#[tauri::command]
fn uninstall_windows_font_cmd(full_path: String) -> Result<String, String> {
    uninstall_windows_font(&full_path)
}

#[tauri::command]
fn list_windows_backups_cmd() -> Vec<WindowsBackupEntry> {
    list_windows_backups()
}

#[tauri::command]
fn restore_windows_font_original(file_name: String) -> Result<String, String> {
    restore_windows_font(&file_name)
}

#[tauri::command]
fn restore_removed_windows_font_cmd(file_name: String) -> Result<String, String> {
    restore_removed_windows_font(&file_name)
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
            install_windows_font,
            uninstall_windows_font_cmd,
            list_windows_backups_cmd,
            restore_windows_font_original,
            restore_removed_windows_font_cmd,
            open_font_in_explorer,
            open_backup_folder,
        ])
        .run(tauri::generate_context!())
        .expect("خطا در اجرای برنامه بومی قلم‌چین");
}
