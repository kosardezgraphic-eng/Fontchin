/**
 * Generates clean, safe Windows PowerShell + Batch scripts to install patched fonts
 * into %LOCALAPPDATA%\Microsoft\Windows\Fonts with automatic backup, Registry registration,
 * and immediate WM_FONTCHANGE broadcast so Adobe Photoshop sees the prefixed names right away
 * without changing any original filename.
 */

export interface WindowsInstallManifestItem {
  fileName: string;
  photoshopDisplayName: string;
}

function escapePowerShellString(value: string): string {
  return value.replace(/'/g, "''");
}

export function generateWindowsInstallPs1(items: WindowsInstallManifestItem[]): string {
  const entries = items
    .map(
      (item) =>
        `  @{ File = '${escapePowerShellString(item.fileName)}'; Name = '${escapePowerShellString(item.photoshopDisplayName)}' }`
    )
    .join(",\r\n");

  return [
    '# GhalamChin - Native Windows Font Installer (Preserves Exact Original Filenames)',
    '$ErrorActionPreference = "Stop"',
    '$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path',
    '$UserFontsDir = Join-Path $env:LOCALAPPDATA "Microsoft\\Windows\\Fonts"',
    '$BackupDir = Join-Path $env:APPDATA "GhalamChin\\Backups"',
    'New-Item -ItemType Directory -Force -Path $UserFontsDir | Out-Null',
    'New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null',
    '',
    'Add-Type -TypeDefinition @"',
    'using System;',
    'using System.Runtime.InteropServices;',
    'public static class GhalamWinFont {',
    '  [DllImport("gdi32.dll", CharSet = CharSet.Unicode)]',
    '  public static extern int AddFontResourceW(string lpszFilename);',
    '  [DllImport("gdi32.dll", CharSet = CharSet.Unicode)]',
    '  public static extern int RemoveFontResourceW(string lpszFilename);',
    '  [DllImport("user32.dll", CharSet = CharSet.Unicode)]',
    '  public static extern IntPtr SendMessageTimeoutW(IntPtr hWnd, uint Msg, UIntPtr wParam, IntPtr lParam, uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);',
    '}',
    '"@',
    '',
    '$FontsToInstall = @(',
    entries,
    ')',
    '',
    '$RegPath = "HKCU:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts"',
    'if (-not (Test-Path $RegPath)) { New-Item -Path $RegPath -Force | Out-Null }',
    '',
    '$Installed = 0',
    'foreach ($f in $FontsToInstall) {',
    '  $src = Join-Path $ScriptDir $f.File',
    '  if (-not (Test-Path $src)) { continue }',
    '  $dest = Join-Path $UserFontsDir $f.File',
    '  if ((Test-Path $dest) -and (-not (Test-Path (Join-Path $BackupDir $f.File)))) {',
    '    Copy-Item -LiteralPath $dest -Destination (Join-Path $BackupDir $f.File) -Force',
    '  }',
    '  [GhalamWinFont]::RemoveFontResourceW($dest) | Out-Null',
    '  Copy-Item -LiteralPath $src -Destination $dest -Force',
    '  $regName = "$($f.Name) (TrueType)"',
    '  Set-ItemProperty -Path $RegPath -Name $regName -Value $dest',
    '  [GhalamWinFont]::AddFontResourceW($dest) | Out-Null',
    '  Write-Host "[OK] $($f.File) -> $($f.Name)" -ForegroundColor Green',
    '  $Installed++',
    '}',
    '',
    '$AdobeDirs = @((Join-Path $env:LOCALAPPDATA "Adobe\\TypeSupport"), (Join-Path $env:APPDATA "Adobe\\TypeSupport"))',
    'foreach ($ad in $AdobeDirs) {',
    '  if (Test-Path $ad) {',
    '    Get-ChildItem -Path $ad -Filter "AdobeFnt*.lst" -Recurse -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue',
    '  }',
    '}',
    '',
    '$outRes = [UIntPtr]::Zero',
    '[GhalamWinFont]::SendMessageTimeoutW([IntPtr]0xFFFF, 0x001D, [UIntPtr]::Zero, [IntPtr]::Zero, 2, 1500, [ref]$outRes) | Out-Null',
    'Write-Host ""',
    'Write-Host "Done! Installed $Installed fonts with original filenames preserved." -ForegroundColor Cyan',
    'Write-Host "Adobe font cache refreshed. Restart Photoshop if already open, then search by your prefix or suffix." -ForegroundColor Yellow',
    'Write-Host "Backups saved in: $BackupDir" -ForegroundColor Gray',
  ].join('\r\n');
}

export function generateWindowsInstallBat(): string {
  return [
    '@echo off',
    'chcp 65001 >nul',
    'echo Installing GhalamChin prefixed fonts into Windows...',
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-In-Windows.ps1"',
    'pause',
  ].join('\r\n');
}
