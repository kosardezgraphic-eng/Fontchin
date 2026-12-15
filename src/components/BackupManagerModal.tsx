import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Check,
  Download,
  FileJson,
  FolderOpen,
  HardDrive,
  Monitor,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { FontCategory, FontItem } from '../types/font';
import type { WindowsBackupEntry } from '../utils/windowsBridge';

export type BackupRestoreMode = 'merge' | 'replace';

interface BackupManagerModalProps {
  open: boolean;
  isNativeWindows: boolean;
  fonts: FontItem[];
  categories: FontCategory[];
  isBusy: boolean;
  windowsBackups: WindowsBackupEntry[];
  isLoadingWindowsBackups: boolean;
  onClose: () => void;
  onExportFullZip: (options: {
    includeBinaries: boolean;
    includePatchedInstaller: boolean;
  }) => Promise<void>;
  onExportJson: () => void;
  onRestoreBackupFile: (file: File, mode: BackupRestoreMode) => Promise<void>;
  onRefreshWindowsBackups: () => Promise<void>;
  onRestoreWindowsBackupEntry: (entry: WindowsBackupEntry) => Promise<void>;
  onOpenWindowsBackupFolder: () => void;
  onApplyAllRestoredToWindows: () => Promise<void>;
}

export function BackupManagerModal({
  open,
  isNativeWindows,
  fonts,
  categories,
  isBusy,
  windowsBackups,
  isLoadingWindowsBackups,
  onClose,
  onExportFullZip,
  onExportJson,
  onRestoreBackupFile,
  onRefreshWindowsBackups,
  onRestoreWindowsBackupEntry,
  onOpenWindowsBackupFolder,
  onApplyAllRestoredToWindows,
}: BackupManagerModalProps) {
  const [includeBinaries, setIncludeBinaries] = useState(true);
  const [includePatchedInstaller, setIncludePatchedInstaller] = useState(true);
  const [restoreMode, setRestoreMode] = useState<BackupRestoreMode>('merge');
  const [localFeedback, setLocalFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [restoringEntryKey, setRestoringEntryKey] = useState<string | null>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && isNativeWindows) {
      onRefreshWindowsBackups();
    }
    if (!open) {
      setLocalFeedback(null);
    }
  }, [open, isNativeWindows, onRefreshWindowsBackups]);

  if (!open) return null;

  const taggedFontsCount = fonts.filter(
    (f) => f.prefix.trim().length > 0 || (f.suffix ?? '').trim().length > 0
  ).length;
  const binaryEligibleCount = fonts.filter(
    (f) =>
      f.source === 'uploaded' ||
      f.source === 'windows' ||
      (f.source === 'builtin' &&
        (f.prefix.trim().length > 0 || (f.suffix ?? '').trim().length > 0) &&
        Boolean(f.binaryUrl))
  ).length;
  const windowsTaggedCount = fonts.filter(
    (f) =>
      f.source === 'windows' &&
      Boolean(f.windowsPath) &&
      (f.prefix.trim().length > 0 || (f.suffix ?? '').trim().length > 0)
  ).length;

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setLocalFeedback(null);
    try {
      await onRestoreBackupFile(file, restoreMode);
      setLocalFeedback({
        type: 'success',
        text: `پشتیبان «${file.name}» با موفقیت بازیابی شد.`,
      });
    } catch (err) {
      setLocalFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'خطا در بازیابی فایل پشتیبان.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="مرکز پشتیبان‌گیری و بازیابی قلم‌چین"
        className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl"
      >
        <input
          ref={restoreInputRef}
          type="file"
          accept=".zip,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            handleFileChange(file);
            e.target.value = '';
          }}
        />

        {/* Header */}
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#141418]/95 backdrop-blur-sm px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <Archive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-zinc-950 dark:text-zinc-50 truncate">
                پشتیبان‌گیری و بازیابی کامل
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                ذخیره تمام فونت‌ها، پیشوندها، پسوندها، نام‌های ویرایش‌شده و دسته‌بندی‌ها
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#1B1B21] border border-zinc-200 dark:border-zinc-800">
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">کل فونت‌ها</div>
              <div className="text-lg font-bold tabular-nums text-zinc-950 dark:text-zinc-50 mt-0.5">
                {fonts.length.toLocaleString('fa-IR')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#1B1B21] border border-zinc-200 dark:border-zinc-800">
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">دارای پیشوند/پسوند</div>
              <div className="text-lg font-bold tabular-nums text-[#1D4ED8] dark:text-[#60A5FA] mt-0.5">
                {taggedFontsCount.toLocaleString('fa-IR')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#1B1B21] border border-zinc-200 dark:border-zinc-800">
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">دسته‌بندی‌ها</div>
              <div className="text-lg font-bold tabular-nums text-zinc-950 dark:text-zinc-50 mt-0.5">
                {categories.length.toLocaleString('fa-IR')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#1B1B21] border border-zinc-200 dark:border-zinc-800">
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">فایل‌های باینری</div>
              <div className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {binaryEligibleCount.toLocaleString('fa-IR')}
              </div>
            </div>
          </div>

          {localFeedback && (
            <div
              role="status"
              className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                localFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                  : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-800 dark:text-red-300'
              }`}
            >
              <span>{localFeedback.text}</span>
              <button
                type="button"
                onClick={() => setLocalFeedback(null)}
                aria-label="بستن پیام"
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Section 1: Create Backup */}
          <section className="p-4 rounded-xl bg-zinc-50 dark:bg-[#1B1B21] border border-zinc-200 dark:border-zinc-800 space-y-3.5">
            <div>
              <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                ۱. گرفتن بکاپ از تغییرات و فونت‌ها
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                تمام دسته‌بندی‌ها، منتخب‌ها، یادداشت‌ها، نام‌های ویرایش‌شده، پیشوندها و پسوندها به همراه فایل فونت‌ها ذخیره می‌شود.
              </p>
            </div>

            <div className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBinaries}
                  onChange={(e) => setIncludeBinaries(e.target.checked)}
                  className="mt-0.5 accent-[#1D4ED8]"
                />
                <span>
                  ذخیره فایل‌های اصلی فونت‌ها (TTF / OTF) داخل بسته ZIP — مناسب انتقال به سیستم جدید یا بازیابی کامل بعد از نصب ویندوز
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePatchedInstaller}
                  onChange={(e) => setIncludePatchedInstaller(e.target.checked)}
                  className="mt-0.5 accent-[#1D4ED8]"
                />
                <span>
                  قرار دادن پوشه <span className="font-mono-code">patched-for-windows</span> همراه با اسکریپت نصب یک‌کلیک برای فونت‌های دارای پیشوند یا پسوند
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  setLocalFeedback(null);
                  try {
                    await onExportFullZip({ includeBinaries, includePatchedInstaller });
                    setLocalFeedback({
                      type: 'success',
                      text: 'بکاپ کامل ZIP با موفقیت ساخته و دانلود شد.',
                    });
                  } catch (err) {
                    setLocalFeedback({
                      type: 'error',
                      text: err instanceof Error ? err.message : 'خطا در ساخت فایل پشتیبان.',
                    });
                  }
                }}
                className="flex-1 min-w-[200px] h-10 inline-flex items-center justify-center gap-2 px-4 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 rounded-lg transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isBusy ? 'در حال آماده‌سازی بکاپ...' : 'دانلود بکاپ کامل (ZIP)'}</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  onExportJson();
                  setLocalFeedback({
                    type: 'success',
                    text: 'فایل پشتیبان سریع تنظیمات و دسته‌بندی‌ها (JSON) دانلود شد.',
                  });
                }}
                className="h-10 inline-flex items-center justify-center gap-2 px-4 text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-white dark:bg-[#111115] border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
              >
                <FileJson className="w-4 h-4 text-zinc-500" />
                <span>بکاپ سبک فقط تنظیمات (JSON)</span>
              </button>
            </div>
          </section>

          {/* Section 2: Restore Backup */}
          <section className="p-4 rounded-xl bg-white dark:bg-[#17171C] border border-zinc-200 dark:border-zinc-800 space-y-3.5">
            <div>
              <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                ۲. بازیابی از فایل بکاپ (.zip یا .json)
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                فایل بکاپ گرفته‌شده را انتخاب کنید تا دسته‌بندی‌ها، پیشوندها، پسوندها، نام‌ها و فایل‌های فونت بازیابی شوند.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setRestoreMode('merge')}
                className={`p-3 rounded-lg border text-right transition-colors cursor-pointer ${
                  restoreMode === 'merge'
                    ? 'bg-[#1D4ED8]/10 border-[#1D4ED8] text-[#1D4ED8] dark:text-[#60A5FA]'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                }`}
              >
                <div className="font-semibold flex items-center gap-1.5">
                  {restoreMode === 'merge' && <Check className="w-3.5 h-3.5" />}
                  <span>ادغام هوشمند (پیشنهادی)</span>
                </div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  فونت‌های فعلی حفظ می‌شوند و تگ‌ها، دسته‌ها و فونت‌های جدید بکاپ اضافه می‌شوند.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRestoreMode('replace')}
                className={`p-3 rounded-lg border text-right transition-colors cursor-pointer ${
                  restoreMode === 'replace'
                    ? 'bg-[#1D4ED8]/10 border-[#1D4ED8] text-[#1D4ED8] dark:text-[#60A5FA]'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                }`}
              >
                <div className="font-semibold flex items-center gap-1.5">
                  {restoreMode === 'replace' && <Check className="w-3.5 h-3.5" />}
                  <span>جایگزینی کامل کتابخانه</span>
                </div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  کتابخانه و دسته‌بندی‌ها دقیقاً مشابه فایل بکاپ بازسازی می‌شوند.
                </div>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => restoreInputRef.current?.click()}
                className="h-9 inline-flex items-center justify-center gap-2 px-4 text-xs font-medium text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-45 rounded-lg transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>انتخاب فایل بکاپ (.zip یا .json)</span>
              </button>

              {isNativeWindows && windowsTaggedCount > 0 && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    setLocalFeedback(null);
                    await onApplyAllRestoredToWindows();
                  }}
                  className="h-9 inline-flex items-center justify-center gap-2 px-4 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 rounded-lg transition-colors cursor-pointer"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>
                    اعمال مجدد {windowsTaggedCount.toLocaleString('fa-IR')} فونت تگ‌دار روی ویندوز
                  </span>
                </button>
              )}
            </div>
          </section>

          {/* Section 3: Native Windows Automatic Backups */}
          {isNativeWindows && (
            <section className="p-4 rounded-xl bg-zinc-50 dark:bg-[#1B1B21] border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>پشتیبان‌های خودکار ویندوز (فونت‌های تغییریافته و حذف‌شده)</span>
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    قبل از هر تغییر یا حذف فونت ویندوز، نسخه اصلی آن خودکار در پوشه پشتیبان ذخیره می‌شود.
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isLoadingWindowsBackups}
                    onClick={() => onRefreshWindowsBackups()}
                    className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-200 bg-white dark:bg-[#111115] border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isLoadingWindowsBackups ? 'animate-spin' : ''}`}
                    />
                    <span>بروزرسانی</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenWindowsBackupFolder}
                    className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-200 bg-white dark:bg-[#111115] border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>باز کردن پوشه</span>
                  </button>
                </div>
              </div>

              {windowsBackups.length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400 border border-dashed border-zinc-200 dark:border-zinc-700 rounded-lg">
                  هنوز هیچ فونت ویندوزی تغییر داده یا حذف نشده است.
                </div>
              ) : (
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-[#121216] max-h-56 overflow-y-auto">
                  {windowsBackups.map((entry) => {
                    const key = `${entry.kind}:${entry.fileName}`;
                    const isRestoringThis = restoringEntryKey === key;
                    return (
                      <div
                        key={key}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <HardDrive className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {entry.familyName}
                            </span>
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              · {entry.kind === 'removed' ? 'حذف‌شده از ویندوز' : 'نسخه پیش از تگ‌گذاری'}
                            </span>
                          </div>
                          <div
                            className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-code mt-0.5 truncate"
                            dir="ltr"
                          >
                            {entry.fileName} · {(entry.fileSize / 1024).toFixed(0)} KB
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy || isRestoringThis}
                          onClick={async () => {
                            setRestoringEntryKey(key);
                            setLocalFeedback(null);
                            try {
                              await onRestoreWindowsBackupEntry(entry);
                              setLocalFeedback({
                                type: 'success',
                                text: `فونت «${entry.fileName}» با موفقیت در ویندوز بازیابی و نصب شد.`,
                              });
                            } catch (err) {
                              setLocalFeedback({
                                type: 'error',
                                text:
                                  err instanceof Error
                                    ? err.message
                                    : 'خطا در بازیابی فونت از پشتیبان ویندوز.',
                              });
                            } finally {
                              setRestoringEntryKey(null);
                            }
                          }}
                          className="shrink-0 h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/18 disabled:opacity-45 rounded-md cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isRestoringThis ? 'در حال بازیابی...' : 'بازیابی'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
