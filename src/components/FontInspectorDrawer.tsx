import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Columns2,
  Download,
  FileCheck2,
  FolderOpen,
  HardDriveDownload,
  Monitor,
  Pencil,
  RotateCcw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { FontCategory, FontItem, PrefixExportOptions } from '../types/font';
import { formatAffixedName, makePostScriptSafeName } from '../utils/sfntNamePatcher';

interface FontInspectorDrawerProps {
  font: FontItem | null;
  categories: FontCategory[];
  sampleText: string;
  isComparing: boolean;
  isNativeWindows: boolean;
  exportOptions: PrefixExportOptions;
  isExporting: boolean;
  onClose: () => void;
  onUpdateAffix: (id: string, prefix: string, suffix: string) => void;
  onUpdateFontDetails: (id: string, patch: { displayName?: string; note?: string }) => void;
  onToggleCategory: (fontId: string, catId: string) => void;
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onDeleteFont: (id: string) => void;
  onExportSingle: (font: FontItem) => void;
  onInstallToWindows: (font: FontItem) => void;
  onUninstallWindowsFont: (font: FontItem) => void;
  onApplyNativeWindows: (font: FontItem) => void;
  onRestoreNativeWindows: (font: FontItem) => void;
  onOpenInExplorer: (fullPath: string) => void;
}

const WATERFALL_SIZES = [14, 18, 24, 34, 48];

export function FontInspectorDrawer({
  font,
  categories,
  sampleText,
  isComparing,
  isNativeWindows,
  exportOptions,
  isExporting,
  onClose,
  onUpdateAffix,
  onUpdateFontDetails,
  onToggleCategory,
  onToggleFavorite,
  onToggleCompare,
  onDeleteFont,
  onExportSingle,
  onInstallToWindows,
  onUninstallWindowsFont,
  onApplyNativeWindows,
  onRestoreNativeWindows,
  onOpenInExplorer,
}: FontInspectorDrawerProps) {
  const [prefixInput, setPrefixInput] = useState(font?.prefix ?? '');
  const [suffixInput, setSuffixInput] = useState(font?.suffix ?? '');
  const [displayNameInput, setDisplayNameInput] = useState(font?.displayName ?? '');
  const [noteInput, setNoteInput] = useState(font?.note ?? '');
  const [confirmUninstall, setConfirmUninstall] = useState(false);
  const [lastFontId, setLastFontId] = useState(font?.id ?? '');

  if (font && font.id !== lastFontId) {
    setLastFontId(font.id);
    setPrefixInput(font.prefix);
    setSuffixInput(font.suffix ?? '');
    setDisplayNameInput(font.displayName);
    setNoteInput(font.note ?? '');
    setConfirmUninstall(false);
  }

  if (!font) return null;

  const displaySample =
    sampleText.trim().length > 0
      ? sampleText
      : 'طراحی خوب، یعنی نظم بخشیدن به زیبایی در سکوت حروف.';

  const patchedFamily = formatAffixedName(
    font.originalFamily,
    prefixInput,
    suffixInput,
    exportOptions.autoSpace
  );

  const canExport =
    (font.source === 'uploaded' || font.source === 'windows' || Boolean(font.binaryUrl)) &&
    (font.format === 'ttf' || font.format === 'otf');
  const canApplyDirectWindows =
    isNativeWindows && font.source === 'windows' && Boolean(font.windowsPath);
  const canInstallToWindows =
    font.source !== 'windows' &&
    (font.format === 'ttf' || font.format === 'otf') &&
    (font.source === 'uploaded' || Boolean(font.binaryUrl));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label={`جزئیات فونت ${font.displayName}`}
        className="relative z-10 w-full max-w-xl bg-white dark:bg-[#131317] border-r border-zinc-200 dark:border-zinc-800 h-full overflow-y-auto shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#131317]/95 backdrop-blur-sm border-b border-zinc-200 dark:border-zinc-800 px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-zinc-950 dark:text-zinc-50 truncate">
              {font.displayName}
            </h2>
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono-code" dir="ltr">
              <span className="truncate">{font.fileName}</span>
              {font.fileSize && (
                <>
                  <span>·</span>
                  <span>{(font.fileSize / 1024).toFixed(0)} KB</span>
                </>
              )}
              {font.source === 'windows' && font.windowsScope && (
                <>
                  <span>·</span>
                  <span>{font.windowsScope === 'system' ? 'Windows System' : 'Windows User'}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onToggleCompare(font.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                isComparing
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 font-medium'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>{isComparing ? 'در مقایسه' : 'مقایسه'}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(font.id)}
              aria-label="منتخب"
              className={`p-2 rounded-md cursor-pointer ${
                font.favorite ? 'text-amber-500' : 'text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <Star className="w-4 h-4" fill={font.favorite ? 'currentColor' : 'none'} />
            </button>
            {font.source !== 'builtin' && font.source !== 'windows' && (
              <button
                type="button"
                onClick={() => {
                  onDeleteFont(font.id);
                  onClose();
                }}
                aria-label="حذف فونت از کتابخانه"
                title="حذف از کتابخانه"
                className="p-2 text-zinc-400 hover:text-red-600 rounded-md cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن جزئیات"
              className="p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-7 flex-1">
          {/* Photoshop Prefix & Suffix Editor */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              پیشوند و پسوند جستجو در فتوشاپ و ایلاستریتور
            </h3>

            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-[#19191F] border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-zinc-500 block mb-1">پیشوند (ابتدای نام)</label>
                  <input
                    type="text"
                    value={prefixInput}
                    onChange={(e) => {
                      setPrefixInput(e.target.value);
                      onUpdateAffix(font.id, e.target.value, suffixInput);
                    }}
                    placeholder="مثلاً [FA] یا ★"
                    className="w-full h-9 px-3 text-xs bg-white dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-500 block mb-1">پسوند (انتهای نام)</label>
                  <input
                    type="text"
                    value={suffixInput}
                    onChange={(e) => {
                      setSuffixInput(e.target.value);
                      onUpdateAffix(font.id, prefixInput, e.target.value);
                    }}
                    placeholder="مثلاً - FA یا - Titr یا [تیتر]"
                    className="w-full h-9 px-3 text-xs bg-white dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              {(prefixInput || suffixInput) && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setPrefixInput('');
                      setSuffixInput('');
                      onUpdateAffix(font.id, '', '');
                    }}
                    className="text-[11px] text-zinc-500 hover:text-red-600 cursor-pointer"
                  >
                    پاک کردن پیشوند و پسوند
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                <div>
                  <span className="text-[11px] text-zinc-400 block">نام فایل روی دیسک (بدون تغییر)</span>
                  <span className="font-mono-code text-zinc-800 dark:text-zinc-200 flex items-center gap-1 mt-0.5" dir="ltr">
                    <FileCheck2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{font.fileName}</span>
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-400 block">نام قابل جستجو در فتوشاپ</span>
                  <span className="font-mono-code font-semibold text-[#1D4ED8] dark:text-[#60A5FA] block mt-0.5 truncate" dir="ltr">
                    {patchedFamily}
                  </span>
                </div>
              </div>

              {canApplyDirectWindows ? (
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => onApplyNativeWindows(font)}
                    className="w-full h-9 inline-flex items-center justify-center gap-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 rounded-lg transition-colors cursor-pointer"
                  >
                    <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isExporting
                        ? 'در حال اعمال روی ویندوز...'
                        : 'اعمال مستقیم پیشوند/پسوند در ویندوز و فتوشاپ'}
                    </span>
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    {font.hasWindowsBackup && (
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => onRestoreNativeWindows(font)}
                        className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>بازگردانی نسخه اصلی</span>
                      </button>
                    )}
                    {font.windowsPath && (
                      <button
                        type="button"
                        onClick={() => onOpenInExplorer(font.windowsPath!)}
                        className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>نمایش در اکسپلورر</span>
                      </button>
                    )}
                  </div>

                  {/* Safe Uninstall from Windows (with 2-step inline confirmation) */}
                  <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
                    {!confirmUninstall ? (
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => setConfirmUninstall(true)}
                        className="w-full h-8 inline-flex items-center justify-center gap-1.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 border border-red-200/80 dark:border-red-900/60 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف کامل این فونت از ویندوز (با بکاپ خودکار)</span>
                      </button>
                    ) : (
                      <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 space-y-2.5">
                        <div className="flex items-start gap-2 text-xs text-red-800 dark:text-red-300">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <p className="leading-relaxed">
                            فونت «{font.fileName}» از ویندوز و رجیستری حذف می‌شود. قبل از حذف، یک نسخه بکاپ در بخش پشتیبان‌گیری ذخیره می‌شود تا هر زمان خواستید برگردانید.
                          </p>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmUninstall(false)}
                            className="h-7 px-3 text-xs text-zinc-700 dark:text-zinc-200 bg-white dark:bg-[#131317] border border-zinc-200 dark:border-zinc-700 rounded-md cursor-pointer"
                          >
                            انصراف
                          </button>
                          <button
                            type="button"
                            disabled={isExporting}
                            onClick={() => {
                              setConfirmUninstall(false);
                              onUninstallWindowsFont(font);
                            }}
                            className="h-7 px-3 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-45 rounded-md cursor-pointer"
                          >
                            بله، از ویندوز حذف شود
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  {canInstallToWindows && (
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={() => onInstallToWindows(font)}
                      className="w-full h-9 inline-flex items-center justify-center gap-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 rounded-lg transition-colors cursor-pointer"
                    >
                      <HardDriveDownload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isExporting
                          ? 'در حال نصب...'
                          : isNativeWindows
                            ? 'نصب مستقیم در ویندوز (همراه با پیشوند/پسوند)'
                            : 'دانلود بسته نصب یک‌کلیک ویندوز (.bat + فونت)'}
                      </span>
                    </button>
                  )}

                  {canExport && (
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={() => onExportSingle(font)}
                      className="w-full h-9 inline-flex items-center justify-center gap-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 rounded-lg transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isExporting
                          ? 'در حال تولید فایل...'
                          : `دانلود ${font.fileName} با پیشوند/پسوند فتوشاپ`}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Editable Font Identity & Designer Note */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
              <Pencil className="w-3.5 h-3.5" />
              <span>ویرایش نام نمایشی و یادداشت</span>
            </h3>
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-[#19191F] border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">
                  نام نمایشی در کتابخانه قلم‌چین
                </label>
                <input
                  type="text"
                  value={displayNameInput}
                  onChange={(e) => {
                    setDisplayNameInput(e.target.value);
                    onUpdateFontDetails(font.id, { displayName: e.target.value });
                  }}
                  placeholder={font.originalFamily}
                  className="w-full h-9 px-3 text-xs bg-white dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">
                  یادداشت طراح (پروژه، کاربرد، نام مشتری و...)
                </label>
                <textarea
                  rows={2}
                  value={noteInput}
                  onChange={(e) => {
                    setNoteInput(e.target.value);
                    onUpdateFontDetails(font.id, { note: e.target.value });
                  }}
                  placeholder="مثلاً مناسب پوسترهای تبلیغاتی، هویت بصری برند الف..."
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-[#1D4ED8] resize-none"
                />
              </div>
            </div>
          </section>

          {/* Categories */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              دسته‌بندی‌های فونت
            </h3>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const active = font.categoryIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onToggleCategory(font.id, cat.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1D4ED8]/10 border-[#1D4ED8] text-[#1D4ED8] dark:text-[#60A5FA] font-medium'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" strokeWidth={2.5} />}
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Typographic Waterfall */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              آبشار اندازه‌ها (بررسی خوانایی)
            </h3>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border-y border-zinc-200 dark:border-zinc-800">
              {WATERFALL_SIZES.map((sz) => (
                <div key={sz} className="py-3 flex items-baseline gap-4">
                  <span className="font-mono-code text-[11px] text-zinc-400 w-9 shrink-0">
                    {sz}px
                  </span>
                  <p
                    className="flex-1 min-w-0 text-zinc-950 dark:text-zinc-50 leading-relaxed truncate"
                    style={{
                      fontFamily: `"${font.cssFamily}", "Vazirmatn", sans-serif`,
                      fontSize: `${sz}px`,
                    }}
                  >
                    {displaySample}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Persian Glyph & Numeral Sheet */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              بررسی کامل حروف و ارقام فارسی
            </h3>
            <div
              className="p-4 rounded-xl bg-zinc-50 dark:bg-[#19191F] border border-zinc-200 dark:border-zinc-800 space-y-2 text-2xl leading-loose text-zinc-900 dark:text-zinc-100"
              style={{ fontFamily: `"${font.cssFamily}", "Vazirmatn", sans-serif` }}
            >
              <p>آ ا ب پ ت ث ج چ ح خ د ذ ر ز ژ س ش ص ض ط ظ ع غ ف ق ک گ ل م ن و ه ی</p>
              <p className="text-xl text-zinc-600 dark:text-zinc-300">
                ۰ ۱ ۲ ۳ ۴ ۵ ۶ ۷ ۸ ۹ — 0 1 2 3 4 5 6 7 8 9 — « » ، ؛ ؟ !
              </p>
            </div>
          </section>

          {/* OpenType Binary Table Inspector */}
          {font.sfntMeta && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                اطلاعات داخلی فایل OpenType (جدول name)
              </h3>
              <dl className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs overflow-hidden">
                <div className="px-3.5 py-2.5 flex justify-between gap-4">
                  <dt className="text-zinc-500">Family (nameID 1)</dt>
                  <dd className="font-mono-code text-zinc-900 dark:text-zinc-100" dir="ltr">
                    {font.sfntMeta.familyName || '—'}
                  </dd>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between gap-4">
                  <dt className="text-zinc-500">Preferred Family (nameID 16)</dt>
                  <dd className="font-mono-code text-zinc-900 dark:text-zinc-100" dir="ltr">
                    {font.sfntMeta.preferredFamily || '—'}
                  </dd>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between gap-4">
                  <dt className="text-zinc-500">Full Name (nameID 4)</dt>
                  <dd className="font-mono-code text-zinc-900 dark:text-zinc-100" dir="ltr">
                    {font.sfntMeta.fullName || '—'}
                  </dd>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between gap-4">
                  <dt className="text-zinc-500">PostScript (nameID 6)</dt>
                  <dd className="font-mono-code text-zinc-900 dark:text-zinc-100" dir="ltr">
                    {(prefixInput.trim() || suffixInput.trim()) && exportOptions.patchPostScript
                      ? makePostScriptSafeName(
                          prefixInput,
                          font.sfntMeta.postScriptName || font.originalFamily,
                          suffixInput
                        )
                      : font.sfntMeta.postScriptName || '—'}
                  </dd>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between gap-4">
                  <dt className="text-zinc-500">جداول حروف‌چینی فارسی</dt>
                  <dd className="text-emerald-700 dark:text-emerald-400 font-medium">
                    {[
                      font.sfntMeta.hasGsub ? 'GSUB' : null,
                      font.sfntMeta.hasGpos ? 'GPOS' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'استاندارد'}{' '}
                    (حفظ ۱۰۰٪ بدون تغییر)
                  </dd>
                </div>
              </dl>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
