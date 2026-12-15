import { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  CheckCircle2,
  Download,
  FileCheck2,
  FolderOpen,
  Monitor,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PREFIX_PRESETS } from '../data/starterFonts';
import type { FontCategory, FontItem, PrefixExportOptions } from '../types/font';
import { formatPrefixWithBase, makePostScriptSafeName } from '../utils/sfntNamePatcher';

interface PrefixStudioViewProps {
  fonts: FontItem[];
  categories: FontCategory[];
  selectedIds: string[];
  isNativeWindows: boolean;
  exportOptions: PrefixExportOptions;
  isExporting: boolean;
  exportMessage: { type: 'success' | 'error'; text: string } | null;
  onUpdateExportOptions: (patch: Partial<PrefixExportOptions>) => void;
  onToggleSelect: (id: string) => void;
  onSelectAll: (ids: string[]) => void;
  onClearSelection: () => void;
  onUpdateFontPrefix: (id: string, prefix: string) => void;
  onBatchApplyPrefix: (ids: string[], prefix: string) => void;
  onApplyCategoryPrefixesToAll: () => void;
  onExportSingle: (font: FontItem) => void;
  onExportBatchZip: (fontsToExport: FontItem[]) => void;
  onApplyNativeSingle: (font: FontItem) => void;
  onApplyNativeBatch: (fontsToApply: FontItem[]) => void;
  onRestoreNativeSingle: (font: FontItem) => void;
  onOpenUpload: () => void;
  onOpenFolderUpload: () => void;
}

export function PrefixStudioView({
  fonts,
  categories,
  selectedIds,
  isNativeWindows,
  exportOptions,
  isExporting,
  exportMessage,
  onUpdateExportOptions,
  onToggleSelect,
  onSelectAll,
  onClearSelection,
  onUpdateFontPrefix,
  onBatchApplyPrefix,
  onApplyCategoryPrefixesToAll,
  onExportSingle,
  onExportBatchZip,
  onApplyNativeSingle,
  onApplyNativeBatch,
  onRestoreNativeSingle,
  onOpenUpload,
  onOpenFolderUpload,
}: PrefixStudioViewProps) {
  const [batchPrefix, setBatchPrefix] = useState('[FA] ');
  const [tableFilter, setTableFilter] = useState<'all' | 'prefixed' | 'uploaded'>('all');
  const [simMode, setSimMode] = useState<'after' | 'before'>('after');
  const [simSearch, setSimSearch] = useState('');

  const filteredFonts = useMemo(() => {
    if (tableFilter === 'prefixed') {
      return fonts.filter((f) => f.prefix.trim().length > 0);
    }
    if (tableFilter === 'uploaded') {
      return fonts.filter((f) => f.source === 'uploaded' || f.source === 'windows');
    }
    return fonts;
  }, [fonts, tableFilter]);

  const patchablePrefixedFonts = useMemo(
    () =>
      fonts.filter(
        (f) =>
          f.prefix.trim().length > 0 &&
          (f.source === 'uploaded' || f.source === 'windows' || Boolean(f.binaryUrl)) &&
          (f.format === 'ttf' || f.format === 'otf')
      ),
    [fonts]
  );

  const selectedExportableFonts = useMemo(() => {
    if (selectedIds.length > 0) {
      return fonts.filter(
        (f) =>
          selectedIds.includes(f.id) &&
          (f.source === 'uploaded' || f.source === 'windows' || Boolean(f.binaryUrl)) &&
          (f.format === 'ttf' || f.format === 'otf')
      );
    }
    return patchablePrefixedFonts;
  }, [fonts, selectedIds, patchablePrefixedFonts]);

  const selectedNativeWindowsFonts = useMemo(
    () => selectedExportableFonts.filter((f) => f.source === 'windows' && Boolean(f.windowsPath)),
    [selectedExportableFonts]
  );

  // Simulated Adobe Photoshop alphabetical font menu
  const photoshopMenuItems = useMemo(() => {
    const standardSystemMocks = [
      { id: 'ps-arial', label: 'Arial', fileName: 'arial.ttf', isUserFont: false, cssFamily: 'sans-serif', isPrefixed: false },
      { id: 'ps-calibri', label: 'Calibri', fileName: 'calibri.ttf', isUserFont: false, cssFamily: 'sans-serif', isPrefixed: false },
      { id: 'ps-helvetica', label: 'Helvetica Neue', fileName: 'HelveticaNeue.ttf', isUserFont: false, cssFamily: 'sans-serif', isPrefixed: false },
      { id: 'ps-montserrat', label: 'Montserrat', fileName: 'Montserrat-Regular.ttf', isUserFont: false, cssFamily: 'sans-serif', isPrefixed: false },
      { id: 'ps-tahoma', label: 'Tahoma', fileName: 'tahoma.ttf', isUserFont: false, cssFamily: 'sans-serif', isPrefixed: false },
      { id: 'ps-times', label: 'Times New Roman', fileName: 'times.ttf', isUserFont: false, cssFamily: 'serif', isPrefixed: false },
    ];

    const mappedUserFonts = fonts.map((f) => {
      const hasPrefix = f.prefix.trim().length > 0;
      const label =
        simMode === 'after' && hasPrefix
          ? formatPrefixWithBase(f.prefix, f.originalFamily, exportOptions.autoSpace)
          : f.originalFamily;
      return {
        id: f.id,
        label,
        fileName: f.fileName,
        isUserFont: true,
        cssFamily: f.cssFamily,
        isPrefixed: simMode === 'after' && hasPrefix,
      };
    });

    const combined = [...mappedUserFonts, ...standardSystemMocks];
    combined.sort((a, b) => a.label.localeCompare(b.label, 'en'));

    if (!simSearch.trim()) return combined;
    const q = simSearch.toLowerCase();
    return combined.filter((item) => item.label.toLowerCase().includes(q));
  }, [fonts, simMode, simSearch, exportOptions.autoSpace]);

  const allFilteredSelected =
    filteredFonts.length > 0 && filteredFonts.every((f) => selectedIds.includes(f.id));

  const targetIdsForBatch =
    selectedIds.length > 0 ? selectedIds : filteredFonts.map((f) => f.id);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 space-y-6">
      {/* Top Explanation & Export Action Bar */}
      <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">
              استودیو پیشوند نمایشی فتوشاپ و ایلاستریتور
            </h1>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              نام فایل اصلی فونت روی سیستم بدون تغییر می‌ماند (مثلاً{' '}
              <span className="font-mono-code text-zinc-800 dark:text-zinc-200" dir="ltr">
                Vazirmatn-Regular.ttf
              </span>
              )، اما فقط جدول داخلی <span className="font-mono-code">name</span> فایل اصلاح می‌شود تا در منوی فونت فتوشاپ، ایلاستریتور و فیگما با پیشوند دلخواه شما نمایش داده شود. همه جداول حروف‌چینی فارسی (GSUB/GPOS) دست‌نخورده حفظ می‌شوند.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>افزودن فایل TTF/OTF</span>
            </button>
            <button
              type="button"
              onClick={onOpenFolderUpload}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>افزودن پوشه فونت</span>
            </button>
            {isNativeWindows && selectedNativeWindowsFonts.length > 0 && (
              <button
                type="button"
                disabled={isExporting}
                onClick={() => onApplyNativeBatch(selectedNativeWindowsFonts)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isExporting
                    ? 'در حال اعمال...'
                    : `اعمال مستقیم روی ویندوز (${selectedNativeWindowsFonts.length.toLocaleString('fa-IR')} فونت)`}
                </span>
              </button>
            )}
            <button
              type="button"
              disabled={isExporting || selectedExportableFonts.length === 0}
              onClick={() => onExportBatchZip(selectedExportableFonts)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isExporting
                  ? 'در حال پردازش فایل‌ها...'
                  : `خروجی یکجا ZIP (${selectedExportableFonts.length.toLocaleString('fa-IR')} فونت)`}
              </span>
            </button>
          </div>
        </div>

        {exportMessage && (
          <div
            role="status"
            className={`px-3.5 py-2.5 rounded-lg text-xs flex items-center gap-2 border ${
              exportMessage.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-800 dark:text-red-300'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{exportMessage.text}</span>
          </div>
        )}
      </div>

      {/* Main Two-Column Studio Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Main Column: Batch Prefix Controls + Mapping Table */}
        <div className="xl:col-span-8 space-y-5">
          {/* Batch Prefix Composer */}
          <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                تنظیم پیشوند گروهی
              </h2>
              <button
                type="button"
                onClick={onApplyCategoryPrefixesToAll}
                className="inline-flex items-center gap-1.5 text-xs text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>اعمال خودکار پیشوند هر دسته‌بندی به فونت‌هایش</span>
              </button>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-2">
              {PREFIX_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setBatchPrefix(preset.value)}
                  title={preset.hint}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                    batchPrefix === preset.value
                      ? 'bg-[#1D4ED8]/10 border-[#1D4ED8] text-[#1D4ED8] dark:text-[#60A5FA] font-medium'
                      : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                  }`}
                >
                  <span className="font-mono-code ml-1.5">{preset.value.trim()}</span>
                  <span className="text-zinc-400 dark:text-zinc-500">·</span>
                  <span className="mr-1.5">{preset.label}</span>
                </button>
              ))}
            </div>

            {/* Custom Prefix Input + Apply Action */}
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={batchPrefix}
                onChange={(e) => setBatchPrefix(e.target.value)}
                placeholder="پیشوند دلخواه (مثلاً ★ یا [تیتر] یا 01- یا #FA_)"
                className="flex-1 min-w-[200px] h-10 px-3.5 text-sm bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-[#1D4ED8]"
              />
              <button
                type="button"
                onClick={() => onBatchApplyPrefix(targetIdsForBatch, batchPrefix)}
                disabled={targetIdsForBatch.length === 0}
                className="h-10 px-4 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
              >
                {selectedIds.length > 0
                  ? `اعمال به ${selectedIds.length.toLocaleString('fa-IR')} فونت انتخاب‌شده`
                  : `اعمال به ${filteredFonts.length.toLocaleString('fa-IR')} فونت فهرست`}
              </button>
              <button
                type="button"
                onClick={() => onBatchApplyPrefix(targetIdsForBatch, '')}
                disabled={targetIdsForBatch.length === 0}
                title="پاک کردن پیشوند فونت‌های انتخاب‌شده"
                className="h-10 px-3 text-xs text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 border border-zinc-200 dark:border-zinc-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>بازگردانی به نام اصلی</span>
              </button>
            </div>

            {/* Technical Safety Options */}
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-600 dark:text-zinc-400">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportOptions.keepOriginalFileName}
                  onChange={(e) =>
                    onUpdateExportOptions({ keepOriginalFileName: e.target.checked })
                  }
                  className="rounded border-zinc-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span>حفظ دقیق نام فایل اصلی روی دیسک (توصیه‌شده)</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportOptions.patchPostScript}
                  onChange={(e) =>
                    onUpdateExportOptions({ patchPostScript: e.target.checked })
                  }
                  className="rounded border-zinc-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span>اصلاح ایمن نام PostScript (سازگاری PDF و Adobe)</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportOptions.autoSpace}
                  onChange={(e) =>
                    onUpdateExportOptions({ autoSpace: e.target.checked })
                  }
                  className="rounded border-zinc-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span>فاصله خودکار بعد از پیشوند</span>
              </label>

              {!isNativeWindows && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportOptions.includeWindowsInstaller}
                    onChange={(e) =>
                      onUpdateExportOptions({ includeWindowsInstaller: e.target.checked })
                    }
                    className="rounded border-zinc-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                  />
                  <span>افزودن نصاب تک‌کلیک ویندوز (Install-In-Windows.bat) به ZIP</span>
                </label>
              )}
            </div>
          </div>

          {/* Before -> After Font Table */}
          <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center p-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-lg text-xs">
                {(
                  [
                    { id: 'all', label: `همه (${fonts.length.toLocaleString('fa-IR')})` },
                    {
                      id: 'prefixed',
                      label: `پیشونددار (${fonts.filter((f) => f.prefix.trim()).length.toLocaleString('fa-IR')})`,
                    },
                    {
                      id: 'uploaded',
                      label: `سیستم و من (${fonts.filter((f) => f.source === 'uploaded' || f.source === 'windows').length.toLocaleString('fa-IR')})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTableFilter(tab.id)}
                    className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                      tableFilter === tab.id
                        ? 'bg-white dark:bg-zinc-700 text-zinc-950 dark:text-white font-medium shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  لغو انتخاب ({selectedIds.length.toLocaleString('fa-IR')})
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 bg-zinc-50/70 dark:bg-zinc-900/40">
                    <th className="py-2.5 pr-4 pl-2 w-9">
                      <button
                        type="button"
                        onClick={() =>
                          allFilteredSelected
                            ? onClearSelection()
                            : onSelectAll(filteredFonts.map((f) => f.id))
                        }
                        aria-label="انتخاب همه فونت‌ها"
                        className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                          allFilteredSelected
                            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                            : 'border-zinc-300 dark:border-zinc-600'
                        }`}
                      >
                        {allFilteredSelected && <Check className="w-3 h-3" strokeWidth={2.5} />}
                      </button>
                    </th>
                    <th className="py-2.5 px-3">نام فایل اصلی (ثابت)</th>
                    <th className="py-2.5 px-3">پیشوند نمایشی</th>
                    <th className="py-2.5 px-3">نام جدید در فتوشاپ</th>
                    <th className="py-2.5 pl-4 pr-2 text-left">دانلود</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-xs">
                  {filteredFonts.map((font) => {
                    const isSelected = selectedIds.includes(font.id);
                    const hasPrefix = font.prefix.trim().length > 0;
                    const newPsDisplay = hasPrefix
                      ? formatPrefixWithBase(font.prefix, font.originalFamily, exportOptions.autoSpace)
                      : font.originalFamily;
                    const canExport =
                      (font.source === 'uploaded' || font.source === 'windows' || Boolean(font.binaryUrl)) &&
                      (font.format === 'ttf' || font.format === 'otf');
                    const isDirectWin = isNativeWindows && font.source === 'windows' && Boolean(font.windowsPath);
                    const catHint = font.categoryIds
                      .map((id) => categories.find((c) => c.id === id)?.name)
                      .filter(Boolean)
                      .join(' / ');

                    return (
                      <tr
                        key={font.id}
                        className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors"
                      >
                        <td className="py-2.5 pr-4 pl-2">
                          <button
                            type="button"
                            onClick={() => onToggleSelect(font.id)}
                            aria-label={`انتخاب ${font.displayName}`}
                            className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                              isSelected
                                ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                                : 'border-zinc-300 dark:border-zinc-600'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" strokeWidth={2.5} />}
                          </button>
                        </td>

                        <td className="py-2.5 px-3">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {font.displayName}
                          </div>
                          <div className="font-mono-code text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center gap-1.5" dir="ltr">
                            <FileCheck2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                            <span className="truncate max-w-[180px]">{font.fileName}</span>
                          </div>
                          {catHint && (
                            <div className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                              {catHint}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={font.prefix}
                            onChange={(e) => onUpdateFontPrefix(font.id, e.target.value)}
                            placeholder="بدون پیشوند"
                            aria-label={`پیشوند فونت ${font.displayName}`}
                            className="w-28 h-8 px-2 text-xs bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
                          />
                        </td>

                        <td className="py-2.5 px-3">
                          <div
                            className={`font-mono-code text-xs ${
                              hasPrefix
                                ? 'text-[#1D4ED8] dark:text-[#60A5FA] font-medium'
                                : 'text-zinc-500 dark:text-zinc-400'
                            }`}
                            dir="ltr"
                          >
                            {newPsDisplay}
                          </div>
                          {hasPrefix && exportOptions.patchPostScript && (
                            <div className="font-mono-code text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5" dir="ltr">
                              PS: {makePostScriptSafeName(font.prefix, font.sfntMeta?.postScriptName || font.originalFamily.replace(/\s+/g, ''))}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 pl-4 pr-2 text-left">
                          {isDirectWin ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isExporting}
                                onClick={() => onApplyNativeSingle(font)}
                                title={`اعمال مستقیم پیشوند در ویندوز (${font.fileName})`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40"
                              >
                                <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>اعمال</span>
                              </button>
                              {font.hasWindowsBackup && (
                                <button
                                  type="button"
                                  disabled={isExporting}
                                  onClick={() => onRestoreNativeSingle(font)}
                                  title="بازگردانی نسخه اصلی از پشتیبان"
                                  className="p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 border border-zinc-200 dark:border-zinc-700 rounded-md cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : canExport ? (
                            <button
                              type="button"
                              disabled={isExporting}
                              onClick={() => onExportSingle(font)}
                              title={`دانلود ${font.fileName} با نام نمایشی ${newPsDisplay}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] border border-zinc-200 dark:border-zinc-700 hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>خروجی</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-zinc-400">فقط پیش‌نمایش</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {filteredFonts.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        فونتی در این فیلتر یافت نشد. فایل‌های TTF یا OTF خود را اضافه کنید.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Secondary Column: Adobe Photoshop Font Menu Live Simulator */}
        <aside className="xl:col-span-4 bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden sticky top-20">
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                شبیه‌ساز منوی فونت فتوشاپ
              </h2>
              <div className="flex items-center p-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-md text-[11px]">
                <button
                  type="button"
                  onClick={() => setSimMode('before')}
                  className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                    simMode === 'before'
                      ? 'bg-white dark:bg-zinc-700 text-zinc-950 dark:text-white font-medium'
                      : 'text-zinc-500'
                  }`}
                >
                  قبل
                </button>
                <button
                  type="button"
                  onClick={() => setSimMode('after')}
                  className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                    simMode === 'after'
                      ? 'bg-white dark:bg-zinc-700 text-zinc-950 dark:text-white font-medium'
                      : 'text-zinc-500'
                  }`}
                >
                  بعد از پیشوند
                </button>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              ببینید پس از نصب فونت‌های خروجی، لیست الفبایی فونت در Photoshop چگونه مرتب می‌شود تا فونت‌های فارسی شما همیشه در دسترس باشند.
            </p>

            {/* Simulated Photoshop Font Search Input */}
            <input
              type="text"
              value={simSearch}
              onChange={(e) => setSimSearch(e.target.value)}
              placeholder="جستجو در منوی فتوشاپ (مثلاً [تیتر] یا ★)..."
              className="w-full h-8 px-2.5 text-xs bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          {/* Simulated Dark Adobe Character Panel Dropdown */}
          <div className="bg-[#232326] text-zinc-200 max-h-[460px] overflow-y-auto divide-y divide-white/5" dir="ltr">
            {photoshopMenuItems.map((item) => (
              <div
                key={item.id}
                className={`px-3.5 py-2 flex items-center justify-between gap-3 text-xs ${
                  item.isPrefixed
                    ? 'bg-[#1D4ED8]/20 text-white'
                    : 'hover:bg-white/5 text-zinc-300'
                }`}
              >
                <div className="min-w-0">
                  <div className={`truncate font-mono-code text-[11px] ${item.isPrefixed ? 'font-semibold text-blue-200' : ''}`}>
                    {item.label}
                  </div>
                  <div className="text-[10px] text-zinc-500 truncate">
                    {item.fileName}
                  </div>
                </div>
                <span
                  className="text-sm text-zinc-300 shrink-0"
                  dir="rtl"
                  style={{ fontFamily: `"${item.cssFamily}", "Vazirmatn", sans-serif` }}
                >
                  {item.isUserFont ? 'نمونه فارسی' : 'Sample'}
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
