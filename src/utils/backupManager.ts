import type {
  FontCategory,
  FontItem,
  PrefixExportOptions,
  SpecimenSettings,
} from '../types/font';
import { formatAffixedName, patchSfntDisplayPrefix } from './sfntNamePatcher';
import {
  generateWindowsInstallBat,
  generateWindowsInstallPs1,
  type WindowsInstallManifestItem,
} from './windowsInstallerScript';
import { buildZipBlob, extractZipArchive, type ZipInputFile } from './zipBuilder';

export const BACKUP_MANIFEST_FILENAME = 'ghalamchin-manifest.json';

export interface GhalamChinBackupManifest {
  app: 'GhalamChin';
  schemaVersion: 1;
  exportedAt: string;
  fonts: FontItem[];
  categories: FontCategory[];
  compareIds: string[];
  settings: SpecimenSettings;
  exportOptions: PrefixExportOptions;
  /** Maps FontItem.id -> path inside the ZIP archive (e.g. "fonts/<id>__Vazir.ttf") */
  includedBinaries: Record<string, string>;
}

export interface FullBackupBuildOptions {
  includeBinaries: boolean;
  includePatchedInstaller: boolean;
  resolveBinary: (font: FontItem) => Promise<ArrayBuffer>;
}

export interface FullBackupBuildResult {
  blob: Blob;
  fileName: string;
  totalFonts: number;
  binaryCount: number;
  patchedCount: number;
}

export interface ParsedBackupResult {
  manifest: GhalamChinBackupManifest;
  binaries: Map<string, ArrayBuffer>;
  format: 'zip' | 'json';
}

function dateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function sanitizeZipSegment(name: string): string {
  return name.replace(/[^a-zA-Z0-9._\-\u0600-\u06FF]/g, '_');
}

export function buildMetadataBackupBlob(payload: {
  fonts: FontItem[];
  categories: FontCategory[];
  compareIds: string[];
  settings: SpecimenSettings;
  exportOptions: PrefixExportOptions;
}): { blob: Blob; fileName: string } {
  const manifest: GhalamChinBackupManifest = {
    app: 'GhalamChin',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    fonts: payload.fonts,
    categories: payload.categories,
    compareIds: payload.compareIds,
    settings: payload.settings,
    exportOptions: payload.exportOptions,
    includedBinaries: {},
  };

  const json = JSON.stringify(manifest, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  return {
    blob,
    fileName: `ghalamchin-settings-backup-${dateStamp()}.json`,
  };
}

export async function buildFullBackupZip(
  payload: {
    fonts: FontItem[];
    categories: FontCategory[];
    compareIds: string[];
    settings: SpecimenSettings;
    exportOptions: PrefixExportOptions;
  },
  options: FullBackupBuildOptions
): Promise<FullBackupBuildResult> {
  const zipEntries: ZipInputFile[] = [];
  const includedBinaries: Record<string, string> = {};
  const installManifest: WindowsInstallManifestItem[] = [];
  let binaryCount = 0;
  let patchedCount = 0;

  for (const font of payload.fonts) {
    const hasAffix =
      font.prefix.trim().length > 0 || (font.suffix ?? '').trim().length > 0;
    const isBinaryCandidate =
      font.source === 'uploaded' ||
      font.source === 'windows' ||
      (font.source === 'builtin' && hasAffix && Boolean(font.binaryUrl));

    if (!options.includeBinaries && !options.includePatchedInstaller) {
      continue;
    }

    if (!isBinaryCandidate) {
      continue;
    }

    try {
      const rawBuf = await options.resolveBinary(font);

      if (options.includeBinaries) {
        const entryPath = `fonts/${sanitizeZipSegment(font.id)}__${sanitizeZipSegment(
          font.fileName
        )}`;
        includedBinaries[font.id] = entryPath;
        zipEntries.push({
          fileName: entryPath,
          data: new Uint8Array(rawBuf),
        });
        binaryCount++;
      }

      if (
        options.includePatchedInstaller &&
        hasAffix &&
        (font.format === 'ttf' || font.format === 'otf')
      ) {
        try {
          const { patchedBuffer, verifiedMeta } = patchSfntDisplayPrefix(
            rawBuf,
            font.prefix,
            payload.exportOptions,
            font.suffix ?? ''
          );
          const safeFileName = font.fileName.replace(/^[/\\]+/, '');
          zipEntries.push({
            fileName: `patched-for-windows/${safeFileName}`,
            data: new Uint8Array(patchedBuffer),
          });
          const confirmedName =
            verifiedMeta?.preferredFamily ||
            verifiedMeta?.familyName ||
            formatAffixedName(
              font.originalFamily,
              font.prefix,
              font.suffix ?? '',
              payload.exportOptions.autoSpace
            );
          installManifest.push({
            fileName: safeFileName,
            photoshopDisplayName: confirmedName,
          });
          patchedCount++;
        } catch {
          // Non-fatal: still keep original binary in backup
        }
      }
    } catch {
      // Skip unreadable font binaries without aborting the entire backup
    }
  }

  const encoder = new TextEncoder();

  if (options.includePatchedInstaller && installManifest.length > 0) {
    zipEntries.push({
      fileName: 'patched-for-windows/Install-In-Windows.ps1',
      data: encoder.encode(generateWindowsInstallPs1(installManifest)),
    });
    zipEntries.push({
      fileName: 'patched-for-windows/Install-In-Windows.bat',
      data: encoder.encode(generateWindowsInstallBat()),
    });
  }

  const manifest: GhalamChinBackupManifest = {
    app: 'GhalamChin',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    fonts: payload.fonts,
    categories: payload.categories,
    compareIds: payload.compareIds,
    settings: payload.settings,
    exportOptions: payload.exportOptions,
    includedBinaries,
  };

  // Put manifest first in the archive
  const allEntries: ZipInputFile[] = [
    {
      fileName: BACKUP_MANIFEST_FILENAME,
      data: encoder.encode(JSON.stringify(manifest, null, 2)),
    },
    ...zipEntries,
  ];

  const blob = buildZipBlob(allEntries);
  return {
    blob,
    fileName: `ghalamchin-full-backup-${dateStamp()}.zip`,
    totalFonts: payload.fonts.length,
    binaryCount,
    patchedCount,
  };
}

function validateManifest(raw: unknown): GhalamChinBackupManifest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('ساختار فایل پشتیبان نامعتبر است.');
  }
  const obj = raw as Partial<GhalamChinBackupManifest>;
  if (!Array.isArray(obj.fonts) || !Array.isArray(obj.categories)) {
    throw new Error('فایل انتخاب‌شده یک بکاپ معتبر قلم‌چین نیست.');
  }
  return {
    app: 'GhalamChin',
    schemaVersion: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    fonts: obj.fonts,
    categories: obj.categories,
    compareIds: Array.isArray(obj.compareIds) ? obj.compareIds : [],
    settings: obj.settings as SpecimenSettings,
    exportOptions: obj.exportOptions as PrefixExportOptions,
    includedBinaries:
      obj.includedBinaries && typeof obj.includedBinaries === 'object'
        ? obj.includedBinaries
        : {},
  };
}

export async function parseBackupFile(file: File): Promise<ParsedBackupResult> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.json')) {
    const text = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('فایل JSON پشتیبان قابل خواندن نیست.');
    }
    return {
      manifest: validateManifest(parsed),
      binaries: new Map(),
      format: 'json',
    };
  }

  if (lower.endsWith('.zip')) {
    const buffer = await file.arrayBuffer();
    const entries = await extractZipArchive(buffer);
    const manifestBytes =
      entries.get(BACKUP_MANIFEST_FILENAME) ??
      Array.from(entries.entries()).find(([k]) =>
        k.endsWith(`/${BACKUP_MANIFEST_FILENAME}`)
      )?.[1];

    if (!manifestBytes) {
      throw new Error(
        `فایل ${BACKUP_MANIFEST_FILENAME} داخل بسته ZIP یافت نشد. لطفاً فایل بکاپ ساخته‌شده توسط قلم‌چین را انتخاب کنید.`
      );
    }

    const decoder = new TextDecoder('utf-8');
    let parsed: unknown;
    try {
      parsed = JSON.parse(decoder.decode(manifestBytes));
    } catch {
      throw new Error('فایل فهرست بکاپ داخل ZIP آسیب دیده است.');
    }

    const manifest = validateManifest(parsed);
    const binaries = new Map<string, ArrayBuffer>();

    for (const [fontId, entryPath] of Object.entries(manifest.includedBinaries)) {
      const bytes = entries.get(entryPath);
      if (bytes && bytes.byteLength > 0) {
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        binaries.set(fontId, copy.buffer);
      }
    }

    return {
      manifest,
      binaries,
      format: 'zip',
    };
  }

  throw new Error('فرمت فایل پشتیبان باید .zip یا .json باشد.');
}
