import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Archive,
  Columns2,
  HardDriveDownload,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BackupManagerModal, type BackupRestoreMode } from './components/BackupManagerModal';
import { CompareView } from './components/CompareView';
import { FontInspectorDrawer } from './components/FontInspectorDrawer';
import { FontSpecimenCard } from './components/FontSpecimenCard';
import { PrefixStudioView } from './components/PrefixStudioView';
import { Sidebar } from './components/Sidebar';
import { SpecimenToolbar } from './components/SpecimenToolbar';
import { TopBar } from './components/TopBar';
import { WindowsNativeModal } from './components/WindowsNativeModal';
import { DEFAULT_CATEGORIES, SAMPLE_PHRASES, STARTER_FONTS } from './data/starterFonts';
import type {
  FontCategory,
  FontFormat,
  FontItem,
  PrefixExportOptions,
  SmartFilter,
  SpecimenSettings,
  WorkspaceView,
} from './types/font';
import {
  buildFullBackupZip,
  buildMetadataBackupBlob,
  parseBackupFile,
} from './utils/backupManager';
import { deleteFontBinary, getFontBinary, saveFontBinary } from './utils/fontDb';
import {
  formatAffixedName,
  parseSfntNames,
  patchSfntDisplayPrefix,
} from './utils/sfntNamePatcher';
import {
  applyWindowsPrefixNative,
  getWindowsEnvInfo,
  installWindowsFontNative,
  isNativeWindowsRuntime,
  listWindowsBackupsNative,
  openBackupFolderNative,
  openFontInExplorerNative,
  readWindowsFontBuffer,
  restoreRemovedWindowsFontNative,
  restoreWindowsFontNative,
  scanWindowsFontsNative,
  uninstallWindowsFontNative,
  type WindowsBackupEntry,
  type WindowsEnvInfo,
} from './utils/windowsBridge';
import {
  generateWindowsInstallBat,
  generateWindowsInstallPs1,
  type WindowsInstallManifestItem,
} from './utils/windowsInstallerScript';
import { buildZipBlob, triggerFileDownload, type ZipInputFile } from './utils/zipBuilder';

const STORAGE_KEYS = {
  FONTS: 'ghalamchin_fonts_v1',
  CATEGORIES: 'ghalamchin_categories_v1',
  COMPARE: 'ghalamchin_compare_v1',
  SETTINGS: 'ghalamchin_settings_v1',
  DARK: 'ghalamchin_dark_v1',
};

const DEFAULT_SETTINGS: SpecimenSettings = {
  sampleText: SAMPLE_PHRASES[0].text,
  fontSize: 34,
  lineHeight: 1.55,
  letterSpacing: 0,
  fontWeight: 400,
  textAlign: 'right',
  direction: 'rtl',
  viewMode: 'list',
  darkSpecimen: false,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function detectFormat(fileName: string): FontFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.ttf')) return 'ttf';
  if (lower.endsWith('.otf')) return 'otf';
  if (lower.endsWith('.woff2')) return 'woff2';
  if (lower.endsWith('.woff')) return 'woff';
  return null;
}

export default function App() {
  const [fonts, setFonts] = useState<FontItem[]>(() =>
    loadJson<FontItem[]>(STORAGE_KEYS.FONTS, STARTER_FONTS)
  );
  const [categories, setCategories] = useState<FontCategory[]>(() =>
    loadJson<FontCategory[]>(STORAGE_KEYS.CATEGORIES, DEFAULT_CATEGORIES)
  );
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.COMPARE, [
      'builtin-vazirmatn',
      'builtin-lalezar',
      'builtin-gulzar',
    ])
  );
  const [settings, setSettings] = useState<SpecimenSettings>(() =>
    loadJson<SpecimenSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS)
  );
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    loadJson<boolean>(STORAGE_KEYS.DARK, false)
  );

  const [activeView, setActiveView] = useState<WorkspaceView>('library');
  const [smartFilter, setSmartFilter] = useState<SmartFilter>('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [batchSelectedIds, setBatchSelectedIds] = useState<string[]>([]);
  const [inspectedFontId, setInspectedFontId] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [systemScanStatus, setSystemScanStatus] = useState<string | null>(null);

  const isNativeWindows = useMemo(() => isNativeWindowsRuntime(), []);
  const [windowsEnvInfo, setWindowsEnvInfo] = useState<WindowsEnvInfo | null>(null);
  const [isScanningWindows, setIsScanningWindows] = useState(false);
  const [windowsModalOpen, setWindowsModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [windowsBackups, setWindowsBackups] = useState<WindowsBackupEntry[]>([]);
  const [isLoadingWindowsBackups, setIsLoadingWindowsBackups] = useState(false);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);

  const [exportOptions, setExportOptions] = useState<PrefixExportOptions>({
    patchPostScript: true,
    keepOriginalFileName: true,
    autoSpace: true,
    includeWindowsInstaller: true,
  });

  // In-memory binary cache for instant patching & zero-latency lazy loading
  const binaryCacheRef = useRef<Map<string, ArrayBuffer>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  // Deferred values keep typing silky smooth even with hundreds of font specimens
  const deferredSampleText = useDeferredValue(settings.sampleText);
  const deferredSearch = useDeferredValue(searchQuery);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(STORAGE_KEYS.DARK, JSON.stringify(darkMode));
  }, [darkMode]);

  // Persist user library & preferences
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FONTS, JSON.stringify(fonts));
    } catch {
      // Ignore quota exceeded
    }
  }, [fonts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
    } catch {
      // Ignore
    }
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.COMPARE, JSON.stringify(compareIds));
    } catch {
      // Ignore
    }
  }, [compareIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  // Apply zero-lag CSS custom properties directly on root container
  useEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;
    el.style.setProperty('--specimen-size', `${settings.fontSize}px`);
    el.style.setProperty('--specimen-leading', String(settings.lineHeight));
    el.style.setProperty('--specimen-tracking', `${settings.letterSpacing}px`);
  }, [settings.fontSize, settings.lineHeight, settings.letterSpacing]);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setStatusBanner({ type, text });
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<SpecimenSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // Import local .ttf / .otf / .woff / .woff2 files
  const handleImportFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const addedItems: FontItem[] = [];
      let skippedCount = 0;

      for (const file of files) {
        const format = detectFormat(file.name);
        if (!format) {
          skippedCount++;
          continue;
        }

        try {
          const buffer = await file.arrayBuffer();
          const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          const cssFamily = `GhalamLocal_${id.replace(/[^a-zA-Z0-9]/g, '')}`;

          binaryCacheRef.current.set(id, buffer);
          await saveFontBinary(id, buffer);

          const sfntMeta =
            format === 'ttf' || format === 'otf' ? parseSfntNames(buffer) : null;

          const baseFromFile = file.name.replace(/\.(ttf|otf|woff2|woff)$/i, '');
          const originalFamily =
            sfntMeta?.preferredFamily || sfntMeta?.familyName || baseFromFile;
          const subfamily =
            sfntMeta?.preferredSubfamily || sfntMeta?.subfamilyName || 'Regular';

          const defaultCategory = selectedCategoryId ? [selectedCategoryId] : [];

          addedItems.push({
            id,
            cssFamily,
            displayName: originalFamily,
            originalFamily,
            subfamily,
            fileName: file.name, // Preserved verbatim!
            fileSize: file.size,
            format,
            source: 'uploaded',
            categoryIds: defaultCategory,
            prefix: selectedCategoryId
              ? categories.find((c) => c.id === selectedCategoryId)?.defaultPrefix ?? ''
              : '',
            weights: [400],
            favorite: false,
            sfntMeta: sfntMeta ?? undefined,
            addedAt: Date.now(),
          });
        } catch {
          skippedCount++;
        }
      }

      if (addedItems.length > 0) {
        setFonts((prev) => [...addedItems, ...prev]);
        setBatchSelectedIds(addedItems.map((f) => f.id));
        showToast(
          'success',
          `${addedItems.length.toLocaleString('fa-IR')} فایل فونت با موفقیت وارد شد و آماده پیش‌نمایش و پیشوندگذاری فتوشاپ است.${
            skippedCount > 0 ? ` (${skippedCount} فایل غیرفونت نادیده گرفته شد)` : ''
          }`
        );
      } else if (skippedCount > 0) {
        showToast('error', 'هیچ فایل فونت معتبری (.ttf, .otf, .woff, .woff2) در انتخاب شما یافت نشد.');
      }
    },
    [categories, selectedCategoryId, showToast]
  );

  // Native Windows directory scanner (reads C:\Windows\Fonts & %LOCALAPPDATA%\Microsoft\Windows\Fonts)
  const handleScanNativeWindowsFonts = useCallback(async () => {
    if (!isNativeWindows) return;
    setIsScanningWindows(true);
    setSystemScanStatus('در حال خواندن فونت‌های نصب‌شده ویندوز...');
    try {
      const [env, winEntries] = await Promise.all([
        getWindowsEnvInfo(),
        scanWindowsFontsNative(),
      ]);
      setWindowsEnvInfo(env);

      setFonts((prev) => {
        const prevMap = new Map(prev.map((f) => [f.id, f]));
        const mappedWinFonts: FontItem[] = winEntries.map((entry) => {
          const existing = prevMap.get(entry.id);
          const cssFamily = `GhalamWin_${entry.id.replace(/[^a-zA-Z0-9]/g, '')}`;
          return {
            id: entry.id,
            cssFamily,
            displayName: existing?.displayName || entry.originalFamily,
            originalFamily: entry.originalFamily,
            subfamily: entry.subfamily,
            fileName: entry.fileName,
            windowsPath: entry.fullPath,
            windowsScope: entry.scope,
            hasWindowsBackup: entry.hasBackup,
            fileSize: entry.fileSize,
            format: entry.format,
            source: 'windows',
            categoryIds: existing?.categoryIds ?? [],
            prefix: existing?.prefix ?? '',
            suffix: existing?.suffix ?? '',
            note: existing?.note,
            weights: [400],
            favorite: existing?.favorite ?? false,
            sfntMeta: entry.sfntMeta ?? undefined,
            addedAt: existing?.addedAt ?? Date.now(),
          };
        });

        const nonWindows = prev.filter((f) => f.source !== 'windows');
        return [...mappedWinFonts, ...nonWindows];
      });

      setSystemScanStatus(
        `${winEntries.length.toLocaleString('fa-IR')} فونت ویندوز (سیستم و کاربر) بارگذاری شد.`
      );
    } catch (err) {
      setSystemScanStatus(
        err instanceof Error ? err.message : 'خطا در خواندن فونت‌های ویندوز.'
      );
    } finally {
      setIsScanningWindows(false);
    }
  }, [isNativeWindows]);

  // Auto-scan Windows fonts on startup when running inside the compiled native Windows .exe
  useEffect(() => {
    if (isNativeWindows) {
      handleScanNativeWindowsFonts();
    }
  }, [isNativeWindows, handleScanNativeWindowsFonts]);

  // System Fonts scanner: uses native Win32 Tauri backend on Windows .exe, or browser Local Font Access API in web preview
  const handleScanSystemFonts = useCallback(async () => {
    if (isNativeWindows) {
      await handleScanNativeWindowsFonts();
      return;
    }

    const win = window as unknown as {
      queryLocalFonts?: () => Promise<
        Array<{ family: string; fullName: string; postscriptName: string; style: string }>
      >;
    };

    if (typeof win.queryLocalFonts !== 'function') {
      setSystemScanStatus(
        'برای خواندن مستقیم C:\\Windows\\Fonts نسخه بومی ویندوز را اجرا کنید یا از «بارگذاری پوشه فونت‌ها» استفاده نمایید.'
      );
      return;
    }

    try {
      setSystemScanStatus('در حال درخواست دسترسی به فونت‌های نصب‌شده سیستم...');
      const localList = await win.queryLocalFonts();
      const seenFamilies = new Set(fonts.map((f) => f.originalFamily.toLowerCase()));
      const uniqueNew: FontItem[] = [];

      for (const entry of localList) {
        const key = entry.family.toLowerCase();
        if (seenFamilies.has(key)) continue;
        seenFamilies.add(key);

        uniqueNew.push({
          id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          cssFamily: entry.family,
          displayName: entry.family,
          originalFamily: entry.family,
          subfamily: entry.style || 'Regular',
          fileName: `${entry.postscriptName || entry.family}.ttf`,
          format: 'system',
          source: 'system',
          categoryIds: [],
          prefix: '',
          weights: [400, 700],
          favorite: false,
          addedAt: Date.now(),
        });
      }

      if (uniqueNew.length > 0) {
        setFonts((prev) => [...prev, ...uniqueNew]);
        setSystemScanStatus(
          `${uniqueNew.length.toLocaleString('fa-IR')} فونت نصب‌شده سیستم به کتابخانه اضافه شد.`
        );
      } else {
        setSystemScanStatus('همه فونت‌های نصب‌شده سیستم قبلاً اضافه شده‌اند.');
      }
    } catch {
      setSystemScanStatus(
        'دسترسی مستقیم مرورگر محدود است؛ پوشه فونت‌های ویندوز را بارگذاری کنید یا نسخه بومی ویندوز (.exe) را اجرا کنید.'
      );
    }
  }, [fonts, isNativeWindows, handleScanNativeWindowsFonts]);

  // Direct native Windows prefix/suffix apply (backs up original, patches name table, updates Registry, clears Adobe cache & broadcasts WM_FONTCHANGE)
  const handleApplyNativeSingle = useCallback(
    async (font: FontItem) => {
      if (!isNativeWindows || !font.windowsPath) return;
      setIsExporting(true);
      setStatusBanner(null);
      try {
        const res = await applyWindowsPrefixNative(
          font.windowsPath,
          font.prefix,
          font.suffix ?? '',
          exportOptions.patchPostScript,
          exportOptions.autoSpace
        );
        setFonts((prev) =>
          prev.map((f) =>
            f.id === font.id
              ? {
                  ...f,
                  windowsPath: res.installedPath,
                  windowsScope: 'user',
                  hasWindowsBackup: true,
                }
              : f
          )
        );
        showToast(
          'success',
          `فونت «${res.fileName}» بدون تغییر نام فایل در ویندوز ثبت شد — نام قابل جستجو در فتوشاپ: «${res.verifiedFamily}» (کش ادوبی نوسازی شد)`
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'خطا در اعمال پیشوند/پسوند روی ویندوز.'
        );
      } finally {
        setIsExporting(false);
      }
    },
    [isNativeWindows, exportOptions, showToast]
  );

  const handleApplyNativeBatch = useCallback(
    async (targetFonts: FontItem[]) => {
      if (!isNativeWindows || targetFonts.length === 0) return;
      setIsExporting(true);
      setStatusBanner(null);
      let success = 0;
      let failed = 0;
      const updates = new Map<string, string>();

      for (const font of targetFonts) {
        if (!font.windowsPath) {
          failed++;
          continue;
        }
        try {
          const res = await applyWindowsPrefixNative(
            font.windowsPath,
            font.prefix,
            font.suffix ?? '',
            exportOptions.patchPostScript,
            exportOptions.autoSpace
          );
          updates.set(font.id, res.installedPath);
          success++;
        } catch {
          failed++;
        }
      }

      if (updates.size > 0) {
        setFonts((prev) =>
          prev.map((f) => {
            const nextPath = updates.get(f.id);
            return nextPath
              ? { ...f, windowsPath: nextPath, windowsScope: 'user', hasWindowsBackup: true }
              : f;
          })
        );
      }

      setIsExporting(false);
      if (success > 0) {
        showToast(
          'success',
          `${success.toLocaleString('fa-IR')} فونت با حفظ نام فایل اصلی در ویندوز اعمال و به فتوشاپ اعلام شد.${
            failed > 0 ? ` (${failed} مورد ناموفق)` : ''
          }`
        );
      } else {
        showToast('error', 'اعمال پیشوند روی فونت‌های انتخاب‌شده ناموفق بود.');
      }
    },
    [isNativeWindows, exportOptions, showToast]
  );

  const handleRestoreNativeSingle = useCallback(
    async (font: FontItem) => {
      if (!isNativeWindows) return;
      setIsExporting(true);
      setStatusBanner(null);
      try {
        const origFamily = await restoreWindowsFontNative(font.fileName);
        setFonts((prev) =>
          prev.map((f) =>
            f.id === font.id ? { ...f, prefix: '', suffix: '', originalFamily: origFamily } : f
          )
        );
        showToast(
          'success',
          `نسخه اصلی فونت «${font.fileName}» (${origFamily}) از پشتیبان ویندوز بازیابی شد.`
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'خطا در بازیابی نسخه اصلی.'
        );
      } finally {
        setIsExporting(false);
      }
    },
    [isNativeWindows, showToast]
  );

  // Fetch or load raw ArrayBuffer for patching a font
  const resolveFontBinary = useCallback(async (font: FontItem): Promise<ArrayBuffer> => {
    const cached = binaryCacheRef.current.get(font.id);
    if (cached) return cached;

    if (font.source === 'windows' && font.windowsPath) {
      const fromWin = await readWindowsFontBuffer(font.windowsPath);
      binaryCacheRef.current.set(font.id, fromWin);
      return fromWin;
    }

    if (font.source === 'uploaded') {
      const fromDb = await getFontBinary(font.id);
      if (fromDb) {
        binaryCacheRef.current.set(font.id, fromDb);
        return fromDb;
      }
      throw new Error(`فایل باینری «${font.fileName}» در حافظه مرورگر یافت نشد. لطفاً دوباره وارد کنید.`);
    }

    if (font.binaryUrl) {
      const resp = await fetch(font.binaryUrl);
      if (!resp.ok) {
        throw new Error(`دانلود فایل پایه «${font.fileName}» انجام نشد.`);
      }
      const buf = await resp.arrayBuffer();
      binaryCacheRef.current.set(font.id, buf);
      return buf;
    }

    throw new Error(`برای خروجی فایل «${font.displayName}»، نسخه TTF یا OTF آن را وارد کنید.`);
  }, []);

  // Single-font OpenType `name` table patch & download with EXACT original filename
  const handleExportSingle = useCallback(
    async (font: FontItem) => {
      setIsExporting(true);
      setStatusBanner(null);
      try {
        const rawBuffer = await resolveFontBinary(font);
        const { patchedBuffer, verifiedMeta } = patchSfntDisplayPrefix(
          rawBuffer,
          font.prefix,
          exportOptions,
          font.suffix ?? ''
        );

        const downloadName = exportOptions.keepOriginalFileName
          ? font.fileName
          : `${font.prefix.trim() ? `${font.prefix.trim()}_` : ''}${font.fileName}`;

        const mime = font.format === 'otf' ? 'font/otf' : 'font/ttf';
        triggerFileDownload(new Blob([patchedBuffer], { type: mime }), downloadName);

        const confirmedPsName =
          verifiedMeta?.preferredFamily ||
          verifiedMeta?.familyName ||
          formatAffixedName(
            font.originalFamily,
            font.prefix,
            font.suffix ?? '',
            exportOptions.autoSpace
          );

        showToast(
          'success',
          `فایل «${downloadName}» با حفظ نام اصلی فایل دانلود شد — نام قابل جستجو در فتوشاپ: «${confirmedPsName}»`
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'خطا در اصلاح جدول نام فونت.'
        );
      } finally {
        setIsExporting(false);
      }
    },
    [exportOptions, resolveFontBinary, showToast]
  );

  // Batch ZIP export preserving every font's exact original filename (+ optional 1-click Windows installer)
  const handleExportBatchZip = useCallback(
    async (targetFonts: FontItem[]) => {
      if (targetFonts.length === 0) return;
      setIsExporting(true);
      setStatusBanner(null);

      try {
        const zipEntries: ZipInputFile[] = [];
        const installManifest: WindowsInstallManifestItem[] = [];
        let failed = 0;

        for (const font of targetFonts) {
          try {
            const rawBuffer = await resolveFontBinary(font);
            const { patchedBuffer, verifiedMeta } = patchSfntDisplayPrefix(
              rawBuffer,
              font.prefix,
              exportOptions,
              font.suffix ?? ''
            );
            const fileName = exportOptions.keepOriginalFileName
              ? font.fileName
              : `${font.prefix.trim() ? `${font.prefix.trim()}_` : ''}${font.fileName}`;

            zipEntries.push({
              fileName,
              data: new Uint8Array(patchedBuffer),
            });

            const confirmedPsName =
              verifiedMeta?.preferredFamily ||
              verifiedMeta?.familyName ||
              formatAffixedName(
                font.originalFamily,
                font.prefix,
                font.suffix ?? '',
                exportOptions.autoSpace
              );

            installManifest.push({
              fileName,
              photoshopDisplayName: confirmedPsName,
            });
          } catch {
            failed++;
          }
        }

        if (zipEntries.length === 0) {
          throw new Error('هیچ فایل قابل خروجی پردازش نشد. لطفاً فایل‌های TTF یا OTF محلی خود را وارد کنید.');
        }

        const fontCount = zipEntries.length;

        if (exportOptions.includeWindowsInstaller && !isNativeWindows) {
          const enc = new TextEncoder();
          zipEntries.push({
            fileName: 'Install-In-Windows.ps1',
            data: enc.encode(generateWindowsInstallPs1(installManifest)),
          });
          zipEntries.push({
            fileName: 'Install-In-Windows.bat',
            data: enc.encode(generateWindowsInstallBat()),
          });
        }

        const zipBlob = buildZipBlob(zipEntries);
        triggerFileDownload(zipBlob, 'ghalamchin-photoshop-fonts.zip');

        showToast(
          'success',
          `بسته ZIP شامل ${fontCount.toLocaleString('fa-IR')} فونت با حفظ دقیق نام فایل‌های اصلی${
            exportOptions.includeWindowsInstaller && !isNativeWindows
              ? ' و فایل نصاب خودکار ویندوز (Install-In-Windows.bat)'
              : ''
          } آماده و دانلود شد.${failed > 0 ? ` (${failed} فایل قابل دریافت نبود)` : ''}`
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'خطا در ساخت بسته ZIP.'
        );
      } finally {
        setIsExporting(false);
      }
    },
    [exportOptions, isNativeWindows, resolveFontBinary, showToast]
  );

  // Font mutation handlers
  const handleToggleFavorite = useCallback((id: string) => {
    setFonts((prev) =>
      prev.map((f) => (f.id === id ? { ...f, favorite: !f.favorite } : f))
    );
  }, []);

  const handleToggleCompare = useCallback((id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleToggleBatchSelect = useCallback((id: string) => {
    setBatchSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleUpdateFontAffix = useCallback((id: string, prefix: string, suffix: string) => {
    setFonts((prev) => prev.map((f) => (f.id === id ? { ...f, prefix, suffix } : f)));
  }, []);

  const handleUpdateFontDetails = useCallback(
    (id: string, patch: { displayName?: string; note?: string }) => {
      setFonts((prev) =>
        prev.map((f) => {
          if (f.id !== id) return f;
          return {
            ...f,
            displayName:
              patch.displayName !== undefined
                ? patch.displayName.length > 0
                  ? patch.displayName
                  : f.originalFamily
                : f.displayName,
            note: patch.note !== undefined ? patch.note : f.note,
          };
        })
      );
    },
    []
  );

  // Refresh automatic Windows backup inventory (modified & removed fonts)
  const handleRefreshWindowsBackups = useCallback(async () => {
    if (!isNativeWindows) return;
    setIsLoadingWindowsBackups(true);
    try {
      const list = await listWindowsBackupsNative();
      setWindowsBackups(list);
    } catch {
      // Non-fatal
    } finally {
      setIsLoadingWindowsBackups(false);
    }
  }, [isNativeWindows]);

  // Install a local/uploaded/built-in font into Windows (native) or download 1-click Windows installer ZIP (web)
  const handleInstallFontToWindows = useCallback(
    async (font: FontItem) => {
      setIsExporting(true);
      setStatusBanner(null);
      try {
        const rawBuffer = await resolveFontBinary(font);
        const hasAffix =
          font.prefix.trim().length > 0 || (font.suffix ?? '').trim().length > 0;

        let finalBytes: Uint8Array;
        let confirmedName = font.originalFamily;

        if (hasAffix && (font.format === 'ttf' || font.format === 'otf')) {
          const { patchedBuffer, verifiedMeta } = patchSfntDisplayPrefix(
            rawBuffer,
            font.prefix,
            exportOptions,
            font.suffix ?? ''
          );
          finalBytes = new Uint8Array(patchedBuffer);
          confirmedName =
            verifiedMeta?.preferredFamily ||
            verifiedMeta?.familyName ||
            formatAffixedName(
              font.originalFamily,
              font.prefix,
              font.suffix ?? '',
              exportOptions.autoSpace
            );
        } else {
          finalBytes = new Uint8Array(rawBuffer);
        }

        if (isNativeWindows) {
          const res = await installWindowsFontNative(
            font.fileName,
            rawBuffer,
            font.prefix,
            font.suffix ?? '',
            exportOptions.patchPostScript,
            exportOptions.autoSpace
          );
          await handleScanNativeWindowsFonts();
          showToast(
            'success',
            `فونت «${res.fileName}» (${res.verifiedFamily}) مستقیماً در ویندوز نصب شد و برای فتوشاپ آماده است.`
          );
        } else {
          const enc = new TextEncoder();
          const zipBlob = buildZipBlob([
            { fileName: font.fileName, data: finalBytes },
            {
              fileName: 'Install-In-Windows.ps1',
              data: enc.encode(
                generateWindowsInstallPs1([
                  { fileName: font.fileName, photoshopDisplayName: confirmedName },
                ])
              ),
            },
            {
              fileName: 'Install-In-Windows.bat',
              data: enc.encode(generateWindowsInstallBat()),
            },
          ]);
          const baseName = font.fileName.replace(/\.(ttf|otf)$/i, '');
          triggerFileDownload(zipBlob, `${baseName}-windows-installer.zip`);
          showToast(
            'success',
            `بسته نصب یک‌کلیک ویندوز برای «${font.fileName}» دانلود شد. پس از استخراج، روی Install-In-Windows.bat کلیک کنید.`
          );
        }
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'خطا در نصب فونت روی ویندوز.'
        );
      } finally {
        setIsExporting(false);
      }
    },
    [exportOptions, handleScanNativeWindowsFonts, isNativeWindows, resolveFontBinary, showToast]
  );

  // Batch install selected local/uploaded fonts directly into Windows (native) or ZIP installer (web)
  const handleBatchInstallToWindows = useCallback(
    async (targetFonts: FontItem[]) => {
      const installable = targetFonts.filter(
        (f) =>
          f.source !== 'windows' &&
          (f.format === 'ttf' || f.format === 'otf') &&
          (f.source === 'uploaded' || Boolean(f.binaryUrl))
      );
      if (installable.length === 0) return;

      if (!isNativeWindows) {
        await handleExportBatchZip(installable);
        return;
      }

      setIsExporting(true);
      setStatusBanner(null);
      let installed = 0;
      let failed = 0;

      for (const font of installable) {
        try {
          const rawBuffer = await resolveFontBinary(font);
          await installWindowsFontNative(
            font.fileName,
            rawBuffer,
            font.prefix,
            font.suffix ?? '',
            exportOptions.patchPostScript,
            exportOptions.autoSpace
          );
          installed++;
        } catch {
          failed++;
        }
      }

      if (installed > 0) {
        await handleScanNativeWindowsFonts();
        showToast(
          'success',
          `${installed.toLocaleString('fa-IR')} فونت با موفقیت در ویندوز نصب شد.${
            failed > 0 ? ` (${failed} مورد ناموفق)` : ''
          }`
        );
      } else {
        showToast('error', 'نصب فونت‌های انتخاب‌شده روی ویندوز ناموفق بود.');
      }
      setIsExporting(false);
    },
    [
      exportOptions,
      handleExportBatchZip,
      handleScanNativeWindowsFonts,
      isNativeWindows,
      resolveFontBinary,
      showToast,
    ]
  );

  // Safely uninstall a Windows font (auto-backs up to Backups\Removed first)
  const handleUninstallWindowsFont = useCallback(
    async (font: FontItem) => {
      if (!isNativeWindows || !font.windowsPath) return;
      setIsExporting(true);
      setStatusBanner(null);
      try {
        await uninstallWindowsFontNative(font.windowsPath);
        setFonts((prev) => prev.filter((f) => f.id !== font.id));
        setCompareIds((prev) => prev.filter((id) => id !== font.id));
        setBatchSelectedIds((prev) => prev.filter((id) => id !== font.id));
        setInspectedFontId((prev) => (prev === font.id ? null : prev));
        binaryCacheRef.current.delete(font.id);
        await handleRefreshWindowsBackups();
        showToast(
          'success',
          `فونت «${font.fileName}» از ویندوز حذف شد و نسخه پشتیبان آن در بخش پشتیبان‌گیری ذخیره گردید.`
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'خطا در حذف فونت از ویندوز.'
        );
      } finally {
        setIsExporting(false);
      }
    },
    [handleRefreshWindowsBackups, isNativeWindows, showToast]
  );

  // Restore a single Windows backup entry (modified or removed)
  const handleRestoreWindowsBackupEntry = useCallback(
    async (entry: WindowsBackupEntry) => {
      if (!isNativeWindows) return;
      setIsExporting(true);
      try {
        if (entry.kind === 'removed') {
          await restoreRemovedWindowsFontNative(entry.fileName);
        } else {
          await restoreWindowsFontNative(entry.fileName);
        }
        await Promise.all([handleScanNativeWindowsFonts(), handleRefreshWindowsBackups()]);
        showToast('success', `فونت «${entry.fileName}» با موفقیت در ویندوز بازیابی شد.`);
      } finally {
        setIsExporting(false);
      }
    },
    [handleRefreshWindowsBackups, handleScanNativeWindowsFonts, isNativeWindows, showToast]
  );

  // Full ZIP Backup export (all metadata + binaries + optional Windows patched installer folder)
  const handleExportFullBackupZip = useCallback(
    async (opts: { includeBinaries: boolean; includePatchedInstaller: boolean }) => {
      setIsExporting(true);
      setStatusBanner(null);
      try {
        const result = await buildFullBackupZip(
          {
            fonts,
            categories,
            compareIds,
            settings,
            exportOptions,
          },
          {
            includeBinaries: opts.includeBinaries,
            includePatchedInstaller: opts.includePatchedInstaller,
            resolveBinary: resolveFontBinary,
          }
        );
        triggerFileDownload(result.blob, result.fileName);
        showToast(
          'success',
          `بکاپ کامل «${result.fileName}» شامل ${result.totalFonts.toLocaleString('fa-IR')} فونت و ${result.binaryCount.toLocaleString('fa-IR')} فایل باینری دانلود شد.`
        );
      } finally {
        setIsExporting(false);
      }
    },
    [categories, compareIds, exportOptions, fonts, resolveFontBinary, settings, showToast]
  );

  // Lightweight JSON metadata backup
  const handleExportJsonBackup = useCallback(() => {
    const { blob, fileName } = buildMetadataBackupBlob({
      fonts,
      categories,
      compareIds,
      settings,
      exportOptions,
    });
    triggerFileDownload(blob, fileName);
    showToast(
      'success',
      `فایل بکاپ تنظیمات، نام‌ها و دسته‌بندی‌ها (${fileName}) ذخیره شد.`
    );
  }, [categories, compareIds, exportOptions, fonts, settings, showToast]);

  // Restore from .zip or .json backup
  const handleRestoreBackupFile = useCallback(
    async (file: File, mode: BackupRestoreMode) => {
      setIsExporting(true);
      setStatusBanner(null);
      try {
        const parsed = await parseBackupFile(file);
        const { manifest, binaries } = parsed;

        // Store any restored binaries in memory + IndexedDB
        let restoredBinaryCount = 0;
        for (const [fontId, buf] of binaries.entries()) {
          binaryCacheRef.current.set(fontId, buf);
          await saveFontBinary(fontId, buf);
          restoredBinaryCount++;
        }

        // Restore categories
        setCategories((prev) => {
          if (mode === 'replace') return manifest.categories;
          const byId = new Map(prev.map((c) => [c.id, c]));
          for (const cat of manifest.categories) {
            byId.set(cat.id, cat);
          }
          return Array.from(byId.values());
        });

        // Restore fonts (smart match by id or Windows fileName when merging)
        setFonts((prev) => {
          const normalizedBackupFonts: FontItem[] = manifest.fonts.map((bf) => {
            // If backup came from Windows and we restored its binary into IndexedDB on another PC/web,
            // fall back cleanly to 'uploaded' when not running natively on Windows with that exact file.
            if (bf.source === 'windows' && !isNativeWindows && binaries.has(bf.id)) {
              return {
                ...bf,
                source: 'uploaded',
                windowsPath: undefined,
                windowsScope: undefined,
              };
            }
            return bf;
          });

          if (mode === 'replace') {
            return normalizedBackupFonts;
          }

          const byId = new Map(prev.map((f) => [f.id, f]));
          const byWinFile = new Map(
            prev
              .filter((f) => f.source === 'windows')
              .map((f) => [f.fileName.toLowerCase(), f])
          );

          for (const bf of normalizedBackupFonts) {
            const matchedId = byId.get(bf.id);
            const matchedWin =
              !matchedId && bf.source === 'windows'
                ? byWinFile.get(bf.fileName.toLowerCase())
                : undefined;

            const existing = matchedId ?? matchedWin;
            if (existing) {
              const mergedCats = Array.from(
                new Set([...existing.categoryIds, ...bf.categoryIds])
              );
              byId.set(existing.id, {
                ...existing,
                displayName: bf.displayName || existing.displayName,
                prefix: bf.prefix || existing.prefix,
                suffix: (bf.suffix ?? '') || existing.suffix || '',
                note: bf.note ?? existing.note,
                favorite: bf.favorite || existing.favorite,
                categoryIds: mergedCats,
              });
            } else {
              byId.set(bf.id, bf);
            }
          }

          return Array.from(byId.values());
        });

        if (manifest.compareIds && manifest.compareIds.length > 0) {
          setCompareIds((prev) =>
            mode === 'replace'
              ? manifest.compareIds
              : Array.from(new Set([...prev, ...manifest.compareIds]))
          );
        }
        if (manifest.settings) {
          setSettings((prev) => ({ ...prev, ...manifest.settings }));
        }
        if (manifest.exportOptions) {
          setExportOptions((prev) => ({ ...prev, ...manifest.exportOptions }));
        }

        showToast(
          'success',
          `بکاپ بازیابی شد: ${manifest.fonts.length.toLocaleString('fa-IR')} فونت و ${manifest.categories.length.toLocaleString('fa-IR')} دسته‌بندی${
            restoredBinaryCount > 0
              ? ` به همراه ${restoredBinaryCount.toLocaleString('fa-IR')} فایل باینری فونت`
              : ''
          }.`
        );
      } finally {
        setIsExporting(false);
      }
    },
    [isNativeWindows, showToast]
  );

  // Batch delete selected non-builtin fonts (uninstalls Windows fonts safely if native, removes uploaded/system fonts)
  const handleBatchDeleteSelected = useCallback(async () => {
    const selected = fonts.filter(
      (f) => batchSelectedIds.includes(f.id) && f.source !== 'builtin'
    );
    if (selected.length === 0) return;

    setIsExporting(true);
    setConfirmBatchDelete(false);
    let removedCount = 0;
    let failedCount = 0;
    const removedIds = new Set<string>();

    for (const font of selected) {
      if (font.source === 'windows' && isNativeWindows && font.windowsPath) {
        try {
          await uninstallWindowsFontNative(font.windowsPath);
          removedIds.add(font.id);
          removedCount++;
        } catch {
          failedCount++;
        }
      } else {
        removedIds.add(font.id);
        binaryCacheRef.current.delete(font.id);
        deleteFontBinary(font.id);
        removedCount++;
      }
    }

    if (removedIds.size > 0) {
      setFonts((prev) => prev.filter((f) => !removedIds.has(f.id)));
      setCompareIds((prev) => prev.filter((id) => !removedIds.has(id)));
      setBatchSelectedIds((prev) => prev.filter((id) => !removedIds.has(id)));
      setInspectedFontId((prev) => (prev && removedIds.has(prev) ? null : prev));
      if (isNativeWindows) {
        await handleRefreshWindowsBackups();
      }
    }

    setIsExporting(false);
    if (removedCount > 0) {
      showToast(
        'success',
        `${removedCount.toLocaleString('fa-IR')} فونت حذف شد.${
          failedCount > 0 ? ` (${failedCount} فونت سیستمی محافظت‌شده یا ناموفق حذف نشد)` : ''
        }`
      );
    } else if (failedCount > 0) {
      showToast('error', 'فونت‌های انتخاب‌شده جزو فونت‌های ضروری ویندوز هستند یا قابل حذف نبودند.');
    }
  }, [batchSelectedIds, fonts, handleRefreshWindowsBackups, isNativeWindows, showToast]);

  const handleBatchApplyAffix = useCallback(
    (ids: string[], patch: { prefix?: string; suffix?: string }) => {
      const idSet = new Set(ids);
      setFonts((prev) =>
        prev.map((f) =>
          idSet.has(f.id)
            ? {
                ...f,
                prefix: patch.prefix !== undefined ? patch.prefix : f.prefix,
                suffix: patch.suffix !== undefined ? patch.suffix : f.suffix ?? '',
              }
            : f
        )
      );
      const isReset = patch.prefix === '' && patch.suffix === '';
      const tagSummary = [patch.prefix?.trim(), patch.suffix?.trim()].filter(Boolean).join(' / ');
      showToast(
        'success',
        isReset
          ? `برچسب ${ids.length.toLocaleString('fa-IR')} فونت به نام اصلی بازگردانده شد.`
          : `برچسب «${tagSummary}» به ${ids.length.toLocaleString('fa-IR')} فونت اعمال شد.`
      );
    },
    [showToast]
  );

  const handleToggleFontCategory = useCallback((fontId: string, catId: string) => {
    setFonts((prev) =>
      prev.map((f) => {
        if (f.id !== fontId) return f;
        const exists = f.categoryIds.includes(catId);
        return {
          ...f,
          categoryIds: exists
            ? f.categoryIds.filter((c) => c !== catId)
            : [...f.categoryIds, catId],
        };
      })
    );
  }, []);

  const handleCreateCategory = useCallback((name: string, defaultPrefix: string) => {
    const newCat: FontCategory = {
      id: `cat-${Date.now()}`,
      name,
      defaultPrefix,
    };
    setCategories((prev) => [...prev, newCat]);
  }, []);

  const handleDeleteCategory = useCallback((catId: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== catId));
    setFonts((prev) =>
      prev.map((f) => ({
        ...f,
        categoryIds: f.categoryIds.filter((c) => c !== catId),
      }))
    );
    setSelectedCategoryId((prev) => (prev === catId ? null : prev));
  }, []);

  const handleApplyCategoryPrefix = useCallback(
    (catId: string) => {
      const cat = categories.find((c) => c.id === catId);
      if (!cat) return;
      let count = 0;
      setFonts((prev) =>
        prev.map((f) => {
          if (f.categoryIds.includes(catId)) {
            count++;
            return { ...f, prefix: cat.defaultPrefix };
          }
          return f;
        })
      );
      showToast(
        'success',
        `پیشوند «${cat.defaultPrefix.trim()}» به ${count.toLocaleString('fa-IR')} فونت دسته «${cat.name}» اعمال شد.`
      );
    },
    [categories, showToast]
  );

  const handleApplyCategoryPrefixesToAll = useCallback(() => {
    let updated = 0;
    setFonts((prev) =>
      prev.map((f) => {
        if (f.categoryIds.length === 0) return f;
        const firstCat = categories.find((c) => c.id === f.categoryIds[0]);
        if (!firstCat) return f;
        updated++;
        return { ...f, prefix: firstCat.defaultPrefix };
      })
    );
    showToast(
      'success',
      `پیشوند اختصاصی هر دسته‌بندی به ${updated.toLocaleString('fa-IR')} فونت اعمال شد.`
    );
  }, [categories, showToast]);

  const handleDeleteFont = useCallback((id: string) => {
    setFonts((prev) => prev.filter((f) => f.id !== id));
    setCompareIds((prev) => prev.filter((item) => item !== id));
    setBatchSelectedIds((prev) => prev.filter((item) => item !== id));
    binaryCacheRef.current.delete(id);
    deleteFontBinary(id);
  }, []);

  // Filtered library list
  const visibleFonts = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();

    return fonts.filter((font) => {
      if (selectedCategoryId && !font.categoryIds.includes(selectedCategoryId)) {
        return false;
      }

      if (!selectedCategoryId) {
        if (smartFilter === 'local' && font.source === 'builtin') return false;
        if (smartFilter === 'favorites' && !font.favorite) return false;
        if (
          smartFilter === 'prefixed' &&
          font.prefix.trim().length === 0 &&
          (font.suffix ?? '').trim().length === 0
        ) {
          return false;
        }
      }

      if (!q) return true;

      const catNames = font.categoryIds
        .map((id) => categories.find((c) => c.id === id)?.name ?? '')
        .join(' ')
        .toLowerCase();

      return (
        font.displayName.toLowerCase().includes(q) ||
        font.originalFamily.toLowerCase().includes(q) ||
        font.fileName.toLowerCase().includes(q) ||
        font.prefix.toLowerCase().includes(q) ||
        (font.suffix ?? '').toLowerCase().includes(q) ||
        catNames.includes(q) ||
        (font.note?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [fonts, selectedCategoryId, smartFilter, deferredSearch, categories]);

  const inspectedFont = useMemo(
    () => fonts.find((f) => f.id === inspectedFontId) ?? null,
    [fonts, inspectedFontId]
  );

  const prefixedCount = useMemo(
    () =>
      fonts.filter((f) => f.prefix.trim().length > 0 || (f.suffix ?? '').trim().length > 0).length,
    [fonts]
  );

  const activeFilterTitle = useMemo(() => {
    if (selectedCategoryId) {
      return categories.find((c) => c.id === selectedCategoryId)?.name ?? 'دسته‌بندی';
    }
    switch (smartFilter) {
      case 'local':
        return 'فونت‌های سیستم و فایل‌های من';
      case 'favorites':
        return 'فونت‌های منتخب';
      case 'prefixed':
        return 'فونت‌های دارای پیشوند فتوشاپ';
      default:
        return 'همه فونت‌ها';
    }
  }, [selectedCategoryId, categories, smartFilter]);

  // Global drag-and-drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleImportFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      ref={workspaceRef}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="min-h-screen flex flex-col bg-[#FAFAFA] dark:bg-[#0E0E11] text-[#111113] dark:text-[#F4F4F6]"
    >
      {/* Hidden File & Folder Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".ttf,.otf,.woff,.woff2"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleImportFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleImportFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Drag & Drop Fullscreen Overlay */}
      {isDraggingFile && (
        <div
          className="fixed inset-0 z-50 bg-[#1D4ED8]/12 dark:bg-[#1D4ED8]/20 backdrop-blur-[2px] flex items-center justify-center p-6 pointer-events-none"
          aria-live="polite"
        >
          <div className="bg-white dark:bg-[#16161A] border-2 border-dashed border-[#1D4ED8] rounded-2xl px-10 py-8 text-center shadow-xl space-y-2">
            <Upload className="w-8 h-8 text-[#1D4ED8] mx-auto" />
            <p className="text-base font-bold text-zinc-950 dark:text-zinc-50">
              فایل‌های فونت را اینجا رها کنید
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              پشتیبانی از TTF، OTF، WOFF و WOFF2 — پردازش ۱۰۰٪ محلی بدون ارسال به سرور
            </p>
          </div>
        </div>
      )}

      {/* Top Bar (Strict 3-Zone Contract) */}
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        compareCount={compareIds.length}
        prefixedCount={prefixedCount}
        onOpenUpload={() => fileInputRef.current?.click()}
      />

      {/* Main Workspace */}
      {activeView === 'library' && (
        <div className="flex-1 flex min-w-0">
          <Sidebar
            fonts={fonts}
            categories={categories}
            smartFilter={smartFilter}
            selectedCategoryId={selectedCategoryId}
            isNativeWindows={isNativeWindows}
            onSelectSmartFilter={setSmartFilter}
            onSelectCategory={setSelectedCategoryId}
            onCreateCategory={handleCreateCategory}
            onDeleteCategory={handleDeleteCategory}
            onApplyCategoryPrefix={handleApplyCategoryPrefix}
            onOpenFolderUpload={() => folderInputRef.current?.click()}
            onScanSystemFonts={handleScanSystemFonts}
            onOpenWindowsModal={() => setWindowsModalOpen(true)}
            onOpenBackupModal={() => setBackupModalOpen(true)}
            systemScanStatus={systemScanStatus}
            mobileOpen={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />

          <main className="flex-1 min-w-0 flex flex-col">
            <SpecimenToolbar
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              resultCount={visibleFonts.length}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((v) => !v)}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            />

            <div className="flex-1 px-4 md:px-6 py-5 space-y-4">
              {/* Context Heading + Status Feedback */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <h1 className="text-base font-bold text-zinc-950 dark:text-zinc-50">
                    {activeFilterTitle}
                  </h1>
                  <span className="text-xs text-zinc-400 dark:text-zinc-500">
                    برای افزودن فونت‌های فارسی خود، فایل‌ها را بکشید و رها کنید
                  </span>
                </div>

                {statusBanner && (
                  <div
                    role="status"
                    className={`flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg border ${
                      statusBanner.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                        : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-800 dark:text-red-300'
                    }`}
                  >
                    <span>{statusBanner.text}</span>
                    <button
                      type="button"
                      onClick={() => setStatusBanner(null)}
                      aria-label="بستن پیام"
                      className="opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Font Specimen Grid / List */}
              {visibleFonts.length === 0 ? (
                <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-12 text-center space-y-3">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    هیچ فونتی با این فیلتر پیدا نشد
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                    عبارت جستجو را تغییر دهید یا فایل‌های فونت فارسی (TTF / OTF) خود را از کامپیوتر وارد کنید.
                  </p>
                  <div className="pt-2 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategoryId(null);
                        setSmartFilter('all');
                      }}
                      className="px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      نمایش همه فونت‌ها
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
                    >
                      افزودن فایل فونت
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={
                    settings.viewMode === 'grid'
                      ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-20'
                      : 'space-y-3 pb-20'
                  }
                >
                  {visibleFonts.map((font) => (
                    <FontSpecimenCard
                      key={font.id}
                      font={font}
                      categories={categories}
                      sampleText={deferredSampleText}
                      fontWeight={settings.fontWeight}
                      textAlign={settings.textAlign}
                      direction={settings.direction}
                      viewMode={settings.viewMode}
                      isComparing={compareIds.includes(font.id)}
                      isSelectedForBatch={batchSelectedIds.includes(font.id)}
                      binaryCache={binaryCacheRef.current}
                      onToggleFavorite={handleToggleFavorite}
                      onToggleCompare={handleToggleCompare}
                      onToggleBatchSelect={handleToggleBatchSelect}
                      onInspect={setInspectedFontId}
                      onQuickAffixUpdate={handleUpdateFontAffix}
                      onExportSingle={
                        isNativeWindows && font.source === 'windows'
                          ? handleApplyNativeSingle
                          : handleExportSingle
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          </main>
        </div>
      )}

      {activeView === 'compare' && (
        <main className="flex-1">
          <CompareView
            allFonts={fonts}
            compareIds={compareIds}
            settings={settings}
            binaryCache={binaryCacheRef.current}
            onUpdateSettings={handleUpdateSettings}
            onToggleCompare={handleToggleCompare}
            onClearCompare={() => setCompareIds([])}
            onToggleFavorite={handleToggleFavorite}
            onInspect={setInspectedFontId}
          />
        </main>
      )}

      {activeView === 'prefix' && (
        <main className="flex-1">
          <PrefixStudioView
            fonts={fonts}
            categories={categories}
            selectedIds={batchSelectedIds}
            isNativeWindows={isNativeWindows}
            exportOptions={exportOptions}
            isExporting={isExporting}
            exportMessage={statusBanner}
            onUpdateExportOptions={(patch) =>
              setExportOptions((prev) => ({ ...prev, ...patch }))
            }
            onToggleSelect={handleToggleBatchSelect}
            onSelectAll={setBatchSelectedIds}
            onClearSelection={() => setBatchSelectedIds([])}
            onUpdateFontAffix={handleUpdateFontAffix}
            onBatchApplyAffix={handleBatchApplyAffix}
            onApplyCategoryPrefixesToAll={handleApplyCategoryPrefixesToAll}
            onExportSingle={handleExportSingle}
            onExportBatchZip={handleExportBatchZip}
            onApplyNativeSingle={handleApplyNativeSingle}
            onApplyNativeBatch={handleApplyNativeBatch}
            onRestoreNativeSingle={handleRestoreNativeSingle}
            onOpenUpload={() => fileInputRef.current?.click()}
            onOpenFolderUpload={() => folderInputRef.current?.click()}
          />
        </main>
      )}

      {/* Contextual Floating Batch Bar (only when items are selected in Library view) */}
      {activeView === 'library' && batchSelectedIds.length > 0 && (() => {
        const selectedItems = fonts.filter((f) => batchSelectedIds.includes(f.id));
        const hasInstallableLocal = selectedItems.some(
          (f) =>
            f.source !== 'windows' &&
            (f.format === 'ttf' || f.format === 'otf') &&
            (f.source === 'uploaded' || Boolean(f.binaryUrl))
        );
        const deletableCount = selectedItems.filter((f) => f.source !== 'builtin').length;

        return (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 px-4 py-2.5 rounded-xl shadow-xl flex flex-wrap items-center gap-3 text-xs max-w-[95vw]">
            <span className="font-medium tabular-nums whitespace-nowrap">
              {batchSelectedIds.length.toLocaleString('fa-IR')} فونت انتخاب شده
            </span>
            <span className="opacity-30" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => setActiveView('prefix')}
              className="inline-flex items-center gap-1.5 hover:underline whitespace-nowrap cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>پیشوند / پسوند گروهی</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCompareIds((prev) => Array.from(new Set([...prev, ...batchSelectedIds])));
                setActiveView('compare');
              }}
              className="inline-flex items-center gap-1.5 hover:underline whitespace-nowrap cursor-pointer"
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>مقایسه همزمان</span>
            </button>
            {hasInstallableLocal && (
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleBatchInstallToWindows(selectedItems)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                <HardDriveDownload className="w-3.5 h-3.5" />
                <span>{isNativeWindows ? 'نصب در ویندوز' : 'نصاب ویندوز'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={isExporting}
              onClick={() => {
                if (isNativeWindows && selectedItems.every((f) => f.source === 'windows')) {
                  handleApplyNativeBatch(selectedItems);
                } else {
                  handleExportBatchZip(selectedItems);
                }
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{isNativeWindows ? 'اعمال روی ویندوز' : 'خروجی ZIP'}</span>
            </button>

            {deletableCount > 0 &&
              (!confirmBatchDelete ? (
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => setConfirmBatchDelete(true)}
                  className="inline-flex items-center gap-1 text-red-400 dark:text-red-600 hover:underline whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف ({deletableCount.toLocaleString('fa-IR')})</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={handleBatchDeleteSelected}
                    className="px-2 py-0.5 rounded bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                  >
                    تأیید حذف
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBatchDelete(false)}
                    className="opacity-75 hover:opacity-100 cursor-pointer"
                  >
                    لغو
                  </button>
                </span>
              ))}

            <button
              type="button"
              onClick={() => {
                setBatchSelectedIds([]);
                setConfirmBatchDelete(false);
              }}
              aria-label="لغو انتخاب"
              className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })()}

      {/* Font Inspector Slide-over Drawer */}
      <FontInspectorDrawer
        font={inspectedFont}
        categories={categories}
        sampleText={deferredSampleText}
        isComparing={inspectedFont ? compareIds.includes(inspectedFont.id) : false}
        isNativeWindows={isNativeWindows}
        exportOptions={exportOptions}
        isExporting={isExporting}
        onClose={() => setInspectedFontId(null)}
        onUpdateAffix={handleUpdateFontAffix}
        onUpdateFontDetails={handleUpdateFontDetails}
        onToggleCategory={handleToggleFontCategory}
        onToggleFavorite={handleToggleFavorite}
        onToggleCompare={handleToggleCompare}
        onDeleteFont={handleDeleteFont}
        onExportSingle={handleExportSingle}
        onInstallToWindows={handleInstallFontToWindows}
        onUninstallWindowsFont={handleUninstallWindowsFont}
        onApplyNativeWindows={handleApplyNativeSingle}
        onRestoreNativeWindows={handleRestoreNativeSingle}
        onOpenInExplorer={(path) => {
          openFontInExplorerNative(path).catch(() => {
            showToast('error', 'خطا در باز کردن فایل در اکسپلورر ویندوز.');
          });
        }}
      />

      {/* Full Backup & Restore Center Modal */}
      <BackupManagerModal
        open={backupModalOpen}
        isNativeWindows={isNativeWindows}
        fonts={fonts}
        categories={categories}
        isBusy={isExporting}
        windowsBackups={windowsBackups}
        isLoadingWindowsBackups={isLoadingWindowsBackups}
        onClose={() => setBackupModalOpen(false)}
        onExportFullZip={handleExportFullBackupZip}
        onExportJson={handleExportJsonBackup}
        onRestoreBackupFile={handleRestoreBackupFile}
        onRefreshWindowsBackups={handleRefreshWindowsBackups}
        onRestoreWindowsBackupEntry={handleRestoreWindowsBackupEntry}
        onOpenWindowsBackupFolder={() => {
          openBackupFolderNative().catch(() => {
            showToast('error', 'خطا در باز کردن پوشه پشتیبان.');
          });
        }}
        onApplyAllRestoredToWindows={async () => {
          const targets = fonts.filter(
            (f) =>
              f.source === 'windows' &&
              Boolean(f.windowsPath) &&
              (f.prefix.trim().length > 0 || (f.suffix ?? '').trim().length > 0)
          );
          await handleApplyNativeBatch(targets);
        }}
      />

      {/* Native Windows Mode & Build Guide Modal */}
      <WindowsNativeModal
        open={windowsModalOpen}
        isNative={isNativeWindows}
        envInfo={windowsEnvInfo}
        windowsFontCount={fonts.filter((f) => f.source === 'windows').length}
        isScanning={isScanningWindows}
        onClose={() => setWindowsModalOpen(false)}
        onRescanWindows={handleScanNativeWindowsFonts}
        onOpenBackupFolder={() => {
          openBackupFolderNative().catch(() => {
            showToast('error', 'خطا در باز کردن پوشه پشتیبان.');
          });
        }}
        onOpenFolderUpload={() => folderInputRef.current?.click()}
      />
    </div>
  );
}
