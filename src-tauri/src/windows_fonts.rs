use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

use crate::sfnt_patcher::{
    format_prefix_with_base, parse_sfnt_names, patch_sfnt_prefix, SfntNameMetadata,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowsFontEntry {
    pub id: String,
    pub file_name: String,
    pub full_path: String,
    pub scope: String, // "system" | "user"
    pub format: String, // "ttf" | "otf"
    pub file_size: u64,
    pub original_family: String,
    pub subfamily: String,
    pub has_backup: bool,
    pub sfnt_meta: Option<SfntNameMetadata>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowsEnvInfo {
    pub is_windows: bool,
    pub system_fonts_dir: String,
    pub user_fonts_dir: String,
    pub backup_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApplyPrefixResult {
    pub file_name: String,
    pub installed_path: String,
    pub backup_path: String,
    pub verified_family: String,
    pub scope: String,
}

pub fn get_system_fonts_dir() -> PathBuf {
    let win_dir = std::env::var("WINDIR").unwrap_or_else(|_| "C:\\Windows".to_string());
    PathBuf::from(win_dir).join("Fonts")
}

pub fn get_user_fonts_dir() -> PathBuf {
    let local_app_data = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| ".".to_string());
    PathBuf::from(local_app_data)
        .join("Microsoft")
        .join("Windows")
        .join("Fonts")
}

pub fn get_backup_dir() -> PathBuf {
    let app_data = std::env::var("APPDATA")
        .or_else(|_| std::env::var("LOCALAPPDATA"))
        .unwrap_or_else(|_| ".".to_string());
    PathBuf::from(app_data).join("GhalamChin").join("Backups")
}

pub fn get_env_info() -> WindowsEnvInfo {
    WindowsEnvInfo {
        is_windows: cfg!(target_os = "windows"),
        system_fonts_dir: get_system_fonts_dir().to_string_lossy().to_string(),
        user_fonts_dir: get_user_fonts_dir().to_string_lossy().to_string(),
        backup_dir: get_backup_dir().to_string_lossy().to_string(),
    }
}

/// Validates that a requested path resides inside an allowed Windows font or backup directory
/// and has a supported `.ttf` or `.otf` extension (prevents arbitrary file reads).
pub fn validate_font_path(raw_path: &str) -> Result<PathBuf, String> {
    let candidate = PathBuf::from(raw_path);
    let canonical = fs::canonicalize(&candidate)
        .map_err(|_| "مسیر فایل فونت معتبر نیست یا فایل وجود ندارد.".to_string())?;

    let ext = canonical
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();

    if ext != "ttf" && ext != "otf" {
        return Err("فقط فایل‌های فونت با پسوند TTF و OTF مجاز هستند.".to_string());
    }

    let allowed_roots: Vec<PathBuf> = [
        get_system_fonts_dir(),
        get_user_fonts_dir(),
        get_backup_dir(),
    ]
    .into_iter()
    .filter_map(|p| fs::canonicalize(p).ok())
    .collect();

    if !allowed_roots.iter().any(|root| canonical.starts_with(root)) {
        return Err("دسترسی فقط به پوشه‌های فونت ویندوز و پشتیبان قلم‌چین مجاز است.".to_string());
    }

    Ok(canonical)
}

fn scan_directory(
    dir: &Path,
    scope: &str,
    backup_dir: &Path,
    seen_files: &mut HashSet<String>,
    out: &mut Vec<WindowsFontEntry>,
) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
            continue;
        };
        let ext_lower = ext.to_ascii_lowercase();
        if ext_lower != "ttf" && ext_lower != "otf" {
            continue;
        }
        let Some(file_name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };

        let dedup_key = file_name.to_ascii_lowercase();
        if seen_files.contains(&dedup_key) {
            continue;
        }

        let Ok(bytes) = fs::read(&path) else {
            continue;
        };
        let meta = parse_sfnt_names(&bytes);
        let fallback_name = path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(file_name)
            .to_string();

        let (original_family, subfamily) = match &meta {
            Some(m) => {
                let fam = if !m.preferred_family.is_empty() {
                    m.preferred_family.clone()
                } else if !m.family_name.is_empty() {
                    m.family_name.clone()
                } else {
                    fallback_name
                };
                let sub = if !m.preferred_subfamily.is_empty() {
                    m.preferred_subfamily.clone()
                } else {
                    m.subfamily_name.clone()
                };
                (fam, sub)
            }
            None => (fallback_name, "Regular".to_string()),
        };

        let has_backup = backup_dir.join(file_name).is_file();
        seen_files.insert(dedup_key);

        out.push(WindowsFontEntry {
            id: format!("win-{}-{}", scope, file_name.to_ascii_lowercase()),
            file_name: file_name.to_string(),
            full_path: path.to_string_lossy().to_string(),
            scope: scope.to_string(),
            format: ext_lower,
            file_size: bytes.len() as u64,
            original_family,
            subfamily,
            has_backup,
            sfnt_meta: meta,
        });
    }
}

/// Scans Windows per-user fonts first (`%LOCALAPPDATA%\Microsoft\Windows\Fonts`)
/// and then system fonts (`C:\Windows\Fonts`), deduplicating by filename.
pub fn scan_all_windows_fonts() -> Vec<WindowsFontEntry> {
    let user_dir = get_user_fonts_dir();
    let sys_dir = get_system_fonts_dir();
    let backup_dir = get_backup_dir();

    let mut seen = HashSet::new();
    let mut results = Vec::new();

    // User fonts take priority if the user already has a patched override installed
    scan_directory(&user_dir, "user", &backup_dir, &mut seen, &mut results);
    scan_directory(&sys_dir, "system", &backup_dir, &mut seen, &mut results);

    results.sort_by(|a, b| a.original_family.to_lowercase().cmp(&b.original_family.to_lowercase()));
    results
}

#[cfg(target_os = "windows")]
fn register_windows_user_font(font_path: &Path, display_reg_name: &str) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Graphics::Gdi::{AddFontResourceW, RemoveFontResourceW};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SendMessageTimeoutW, HWND_BROADCAST, SMTO_ABORTIFHUNG, WM_FONTCHANGE,
    };
    use winreg::enums::*;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (fonts_key, _) = hkcu
        .create_subkey("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts")
        .map_err(|e| format!("خطا در ثبت رجیستری فونت ویندوز: {}", e))?;

    let path_str = font_path.to_string_lossy().to_string();
    fonts_key
        .set_value(display_reg_name, &path_str)
        .map_err(|e| format!("خطا در ذخیره مقدار رجیستری فونت: {}", e))?;

    let wide: Vec<u16> = OsStr::new(&path_str)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    unsafe {
        // Refresh GDI resource handle & broadcast WM_FONTCHANGE so Photoshop updates immediately
        RemoveFontResourceW(wide.as_ptr());
        AddFontResourceW(wide.as_ptr());
        let mut _result: usize = 0;
        SendMessageTimeoutW(
            HWND_BROADCAST,
            WM_FONTCHANGE,
            0,
            0,
            SMTO_ABORTIFHUNG,
            1500,
            &mut _result,
        );
    }

    Ok(())
}

#[cfg(not(target_os = "windows"))]
fn register_windows_user_font(_font_path: &Path, _display_reg_name: &str) -> Result<(), String> {
    Ok(())
}

/// Applies a Photoshop display-name prefix to a Windows font WITHOUT changing its filename:
/// 1. Saves an untouched original copy to `%APPDATA%\GhalamChin\Backups\<original_filename>` (if not already backed up)
/// 2. Patches ONLY the OpenType `name` table (preserving all Persian GSUB/GPOS shaping tables)
/// 3. Writes the patched font with the EXACT original filename into `%LOCALAPPDATA%\Microsoft\Windows\Fonts`
/// 4. Registers it in `HKCU\...\Fonts` and broadcasts `WM_FONTCHANGE` to Photoshop/Illustrator
pub fn apply_prefix_to_windows_font(
    source_path_str: &str,
    prefix: &str,
    patch_postscript: bool,
    auto_space: bool,
) -> Result<ApplyPrefixResult, String> {
    let source_path = validate_font_path(source_path_str)?;
    let file_name = source_path
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "نام فایل فونت نامعتبر است.".to_string())?
        .to_string();

    let backup_dir = get_backup_dir();
    fs::create_dir_all(&backup_dir)
        .map_err(|e| format!("خطا در ساخت پوشه پشتیبان: {}", e))?;

    let backup_path = backup_dir.join(&file_name);

    // Always patch from the untouched backup if one already exists (prevents double-prefixing!)
    let base_bytes = if backup_path.is_file() {
        fs::read(&backup_path).map_err(|e| format!("خطا در خواندن فایل پشتیبان: {}", e))?
    } else {
        let orig = fs::read(&source_path).map_err(|e| format!("خطا در خواندن فایل فونت: {}", e))?;
        fs::write(&backup_path, &orig)
            .map_err(|e| format!("خطا در ذخیره نسخه پشتیبان اصلی: {}", e))?;
        orig
    };

    let (patched_bytes, verified_meta) =
        patch_sfnt_prefix(&base_bytes, prefix, patch_postscript, auto_space)?;

    let user_fonts_dir = get_user_fonts_dir();
    fs::create_dir_all(&user_fonts_dir)
        .map_err(|e| format!("خطا در ساخت پوشه فونت کاربر ویندوز: {}", e))?;

    // Exact original filename preserved!
    let target_path = user_fonts_dir.join(&file_name);
    fs::write(&target_path, &patched_bytes)
        .map_err(|e| format!("خطا در نوشتن فایل فونت اصلاح‌شده: {}", e))?;

    let verified_family = verified_meta
        .as_ref()
        .map(|m| {
            if !m.preferred_family.is_empty() {
                m.preferred_family.clone()
            } else {
                m.family_name.clone()
            }
        })
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| format_prefix_with_base(prefix, &file_name, auto_space));

    let reg_label = format!("{} (TrueType)", verified_family);
    register_windows_user_font(&target_path, &reg_label)?;

    Ok(ApplyPrefixResult {
        file_name,
        installed_path: target_path.to_string_lossy().to_string(),
        backup_path: backup_path.to_string_lossy().to_string(),
        verified_family,
        scope: "user".to_string(),
    })
}

/// Restores a font from `%APPDATA%\GhalamChin\Backups` back to its exact original state
/// and notifies Windows & Photoshop via `WM_FONTCHANGE`.
pub fn restore_windows_font(file_name: &str) -> Result<String, String> {
    if file_name.contains('/') || file_name.contains('\\') || file_name.contains("..") {
        return Err("نام فایل نامعتبر است.".to_string());
    }

    let backup_path = get_backup_dir().join(file_name);
    if !backup_path.is_file() {
        return Err("نسخه پشتیبان برای این فونت یافت نشد.".to_string());
    }

    let orig_bytes =
        fs::read(&backup_path).map_err(|e| format!("خطا در خواندن فایل پشتیبان: {}", e))?;
    let meta = parse_sfnt_names(&orig_bytes);
    let orig_family = meta
        .as_ref()
        .map(|m| {
            if !m.preferred_family.is_empty() {
                m.preferred_family.clone()
            } else {
                m.family_name.clone()
            }
        })
        .unwrap_or_else(|| file_name.to_string());

    let user_target = get_user_fonts_dir().join(file_name);
    fs::write(&user_target, &orig_bytes)
        .map_err(|e| format!("خطا در بازگردانی فایل اصلی: {}", e))?;

    let reg_label = format!("{} (TrueType)", orig_family);
    register_windows_user_font(&user_target, &reg_label)?;

    Ok(orig_family)
}
