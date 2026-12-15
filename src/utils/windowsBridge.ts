import type { SfntNameMetadata } from '../types/font';

export interface WindowsFontEntry {
  id: string;
  fileName: string;
  fullPath: string;
  scope: 'system' | 'user';
  format: 'ttf' | 'otf';
  fileSize: number;
  originalFamily: string;
  subfamily: string;
  hasBackup: boolean;
  sfntMeta?: SfntNameMetadata | null;
}

export interface WindowsEnvInfo {
  isWindows: boolean;
  systemFontsDir: string;
  userFontsDir: string;
  backupDir: string;
}

export interface ApplyPrefixResult {
  fileName: string;
  installedPath: string;
  backupPath: string;
  verifiedFamily: string;
  scope: string;
}

type TauriInvokeFn = <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;

function getTauriInvoke(): TauriInvokeFn | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    __TAURI_INTERNALS__?: { invoke?: TauriInvokeFn };
    __TAURI__?: { core?: { invoke?: TauriInvokeFn } };
  };
  return w.__TAURI__?.core?.invoke ?? w.__TAURI_INTERNALS__?.invoke ?? null;
}

/**
 * Returns true when running inside the compiled native Windows Tauri v2 desktop executable.
 */
export function isNativeWindowsRuntime(): boolean {
  return getTauriInvoke() !== null;
}

async function invokeNative<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const fn = getTauriInvoke();
  if (!fn) {
    throw new Error('این قابلیت در نسخه بومی ویندوز (.exe) فعال است.');
  }
  return fn<T>(cmd, args);
}

export async function getWindowsEnvInfo(): Promise<WindowsEnvInfo> {
  return invokeNative<WindowsEnvInfo>('get_windows_env_info');
}

export async function scanWindowsFontsNative(): Promise<WindowsFontEntry[]> {
  return invokeNative<WindowsFontEntry[]>('scan_windows_fonts');
}

export async function readWindowsFontBuffer(fullPath: string): Promise<ArrayBuffer> {
  const b64 = await invokeNative<string>('read_font_base64', { fullPath });
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function applyWindowsPrefixNative(
  fullPath: string,
  prefix: string,
  suffix: string,
  patchPostScript: boolean,
  autoSpace: boolean
): Promise<ApplyPrefixResult> {
  return invokeNative<ApplyPrefixResult>('apply_windows_prefix', {
    fullPath,
    prefix,
    suffix,
    patchPostScript,
    autoSpace,
  });
}

export interface WindowsBackupEntry {
  fileName: string;
  familyName: string;
  fileSize: number;
  kind: 'modified' | 'removed';
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function installWindowsFontNative(
  fileName: string,
  buffer: ArrayBuffer,
  prefix: string,
  suffix: string,
  patchPostScript: boolean,
  autoSpace: boolean
): Promise<ApplyPrefixResult> {
  return invokeNative<ApplyPrefixResult>('install_windows_font', {
    fileName,
    bytesBase64: arrayBufferToBase64(buffer),
    prefix,
    suffix,
    patchPostScript,
    autoSpace,
  });
}

export async function uninstallWindowsFontNative(fullPath: string): Promise<string> {
  return invokeNative<string>('uninstall_windows_font_cmd', { fullPath });
}

export async function listWindowsBackupsNative(): Promise<WindowsBackupEntry[]> {
  return invokeNative<WindowsBackupEntry[]>('list_windows_backups_cmd');
}

export async function restoreWindowsFontNative(fileName: string): Promise<string> {
  return invokeNative<string>('restore_windows_font_original', { fileName });
}

export async function restoreRemovedWindowsFontNative(fileName: string): Promise<string> {
  return invokeNative<string>('restore_removed_windows_font_cmd', { fileName });
}

export async function openFontInExplorerNative(fullPath: string): Promise<void> {
  await invokeNative<void>('open_font_in_explorer', { fullPath });
}

export async function openBackupFolderNative(): Promise<void> {
  await invokeNative<void>('open_backup_folder');
}
