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
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PREFIX_PRESETS, SUFFIX_PRESETS } from '../data/starterFonts';
import type { FontCategory, FontItem, PrefixExportOptions } from '../types/font';
import { formatAffixedName, makePostScriptSafeName } from '../utils/sfntNamePatcher';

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
  onUpdateFontAffix: (id: string, prefix: string, suffix: string) => void;
  onBatchApplyAffix: (ids: string[], patch: { prefix?: string; suffix?: string }) => void;
  onApplyCategoryPrefixesToAll: () => void;
  onExportSingle: (font: FontItem) => void;
  onExportBatchZip: (fontsToExport: FontItem[]) => void;
  onApplyNativeSingle: (font: FontItem) => void;
  onApplyNativeBatch: (fontsToApply: FontItem[]) => void;
  onRestoreNativeSingle: (font: FontItem) => void;
  onOpenUpload: () => void;
  onOpenFolderUpload: () => void;
}

type AffixMode = 'suffix' | 'prefix' | 'both';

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
  onUpdateFontAffix,
  onBatchApplyAffix,
  onApplyCategoryPrefixesToAll,
  onExportSingle,
  onExportBatchZip,
  onApplyNativeSingle,
  onApplyNativeBatch,
  onRestoreNativeSingle,
  onOpenUpload,
  onOpenFolderUpload,
}: PrefixStudioViewProps) {
  const [affixMode, setAffixMode] = useState<AffixMode>('suffix');
  const [batchPrefix, setBatchPrefix] = useState('[FA] ');
  const [batchSuffix, setBatchSuffix] = useState(' - FA');
  const [tableFilter, setTableFilter] = useState<'all' | 'prefixed' | 'uploaded'>('all');
  const [simMode, setSimMode] = useState<'after' | 'before'>('after');
  const [simSearch, setSimSearch] = useState('');

  const hasAnyTag = (f: FontItem) =>
    f.prefix.trim().length > 0 || (f.suffix ?? '').trim().length > 0;

  const filteredFonts = useMemo(() => {
    if (tableFilter === 'prefixed') {
      return fonts.filter(hasAnyTag);
    }
    if (tableFilter === 'uploaded') {
      return fonts.filter((f) => f.source === 'uploaded' || f.source === 'windows');
    }
    return fonts;
  }, [fonts, tableFilter]);

  const patchableTaggedFonts = useMemo(
    () =>
      fonts.filter(
        (f) =>
          hasAnyTag(f) &&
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
    return patchableTaggedFonts;
  }, [fonts, selectedIds, patchableTaggedFonts]);

  const selectedNativeWindowsFonts = useMemo(
    () => selectedExportableFonts.filter((f) => f.source === 'windows' && Boolean(f.windowsPath)),
    [selectedExportableFonts]
  );

  // Unique active prefixes/suffixes for quick-click Photoshop search testing
  const activeSearchTags = useMemo(() => {
    const tags = new Set<string>();
    for (const f of fonts) {
      if (f.prefix.trim()) tags.add(f.prefix.trim());
      if ((f.suffix ?? '').trim()) tags.add((f.suffix ?? '').trim());
    }
    return Array.from(tags).slice(0, 6);
  }, [fonts]);

  // Simulated Adobe Photoshop alphabetical font menu with live substring search
  const photoshopMenuItems = useMemo(() => {
    const standardSystemMocks = [
      { id: 'ps-arial', label: 'Arial', fileName: 'arial.ttf', isUserFont: false, cssFamily: 'sans-serif', isTagged: false },
      { id: 'ps-calibri', label: 'Calibri', fileName: 'calibri.ttf', isUserFont: false, cssFamily: 'sans-serif', isTagged: false },
      { id: 'ps-helvetica', label: 'Helvetica Neue', fileName: 'HelveticaNeue.ttf', isUserFont: false, cssFamily: 'sans-serif', isTagged: false },
      { id: 'ps-montserrat', label: 'Montserrat', fileName: 'Montserrat-Regular.ttf', isUserFont: false, cssFamily: 'sans-serif', isTagged: false },
      { id: 'ps-tahoma', label: 'Tahoma', fileName: 'tahoma.ttf', isUserFont: false, cssFamily: 'sans-serif', isTagged: false },
      { id: 'ps-times', label: 'Times New Roman', fileName: 'times.ttf', isUserFont: false, cssFamily: 'serif', isTagged: false },
    ];

    const mappedUserFonts = fonts.map((f) => {
      const tagged = hasAnyTag(f);
      const label =
        simMode === 'after' && tagged
          ? formatAffixedName(f.originalFamily, f.prefix, f.suffix ?? '', exportOptions.autoSpace)
          : f.originalFamily;
      return {
        id: f.id,
        label,
        fileName: f.fileName,
        isUserFont: true,
        cssFamily: f.cssFamily,
        isTagged: simMode === 'after' && tagged,
      };
    });

    const combined = [...mappedUserFonts, ...standardSystemMocks];
    combined.sort((a, b) => a.label.localeCompare(b.label, 'en'));

    if (!simSearch.trim()) return combined;
    const q = simSearch.trim().toLowerCase();
    return combined.filter((item) => item.label.toLowerCase().includes(q));
  }, [fonts, simMode, simSearch, exportOptions.autoSpace]);

  const allFilteredSelected =
    filteredFonts.length > 0 && filteredFonts.every((f) => selectedIds.includes(f.id));

  const targetIdsForBatch =
    selectedIds.length > 0 ? selectedIds : filteredFonts.map((f) => f.id);

  const handleApplyBatch = () => {
    if (affixMode === 'suffix') {
      onBatchApplyAffix(targetIdsForBatch, { suffix: batchSuffix });
    } else if (affixMode === 'prefix') {
      onBatchApplyAffix(targetIdsForBatch, { prefix: batchPrefix });
    } else {
      onBatchApplyAffix(targetIdsForBatch, { prefix: batchPrefix, suffix: batchSuffix });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 space-y-6">
      {/* Top Explanation & Export Action Bar */}
      <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">
              استودیو پیشوند و پسوند نمایشی فتوشاپ
            </h1>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              نام فایل اصلی فونت روی دیسک ثابت می‌ماند، اما جداول داخلی{' '}
              <span className="font-mono-code">nameID 1 / 3 / 4 / 6 / 16</span> طوری به‌روزرسانی می‌شوند که با تایپ{' '}
              <strong className="text-zinc-900 dark:text-zinc-100">پسوند یا پیشوند دلخواه</strong> در جستجوی فونت فتوشاپ و ایلاستریتور، بلافاصله همین فونت‌ها را پیدا کنید. کش فونت ادوبی (<span className="font-mono-code">AdobeFnt*.lst</span>) هم خودکار نوسازی می‌شود.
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
        {/* Main Column: Batch Prefix/Suffix Controls + Mapping Table */}
        <div className="xl:col-span-8 space-y-5">
          {/* Batch Affix Composer */}
          <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center p-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-lg text-xs">
                {(
                  [
                    { id: 'suffix', label: 'افزودن پسوند (انتهای نام)' },
                    { id: 'prefix', label: 'افزودن پیشوند (ابتدای نام)' },
                    { id: 'both', label: 'هر دو همزمان' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAffixMode(m.id)}
                    className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      affixMode === m.id
                        ? 'bg-white dark:bg-zinc-700 text-zinc-950 dark:text-white font-medium shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onApplyCategoryPrefixesToAll}
                className="inline-flex items-center gap-1.5 text-xs text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>اعمال خودکار برچسب هر دسته‌بندی</span>
              </button>
            </div>

            {/* Quick Presets based on selected mode */}
            <div className="flex flex-wrap items-center gap-2">
              {(affixMode === 'prefix' ? PREFIX_PRESETS : SUFFIX_PRESETS).map((preset) => {
                const isSelected =
                  affixMode === 'prefix'
                    ? batchPrefix === preset.value
                    : batchSuffix === preset.value;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      affixMode === 'prefix'
                        ? setBatchPrefix(preset.value)
                        : setBatchSuffix(preset.value)
                    }
                    title={preset.hint}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1D4ED8]/10 border-[#1D4ED8] text-[#1D4ED8] dark:text-[#60A5FA] font-medium'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span className="font-mono-code ml-1.5" dir="ltr">
                      {preset.value.trim()}
                    </span>
                    <span className="text-zinc-400 dark:text-zinc-500">·</span>
                    <span className="mr-1.5">{preset.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom Inputs + Apply Action */}
            <div className="flex flex-wrap items-center gap-2.5">
              {(affixMode === 'prefix' || affixMode === 'both') && (
                <input
                  type="text"
                  value={batchPrefix}
                  onChange={(e) => setBatchPrefix(e.target.value)}
                  placeholder="پیشوند ابتدا (مثلاً [FA] یا ★)"
                  aria-label="پیشوند گروهی"
                  className="flex-1 min-w-[160px] h-10 px-3.5 text-sm bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-[#1D4ED8]"
                />
              )}

              {(affixMode === 'suffix' || affixMode === 'both') && (
                <input
                  type="text"
                  value={batchSuffix}
                  onChange={(e) => setBatchSuffix(e.target.value)}
                  placeholder="پسوند انتها برای جستجو در فتوشاپ (مثلاً - FA یا - Titr یا [تیتر])"
                  aria-label="پسوند گروهی"
                  className="flex-1 min-w-[200px] h-10 px-3.5 text-sm bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-[#1D4ED8]"
                />
              )}

              <button
                type="button"
                onClick={handleApplyBatch}
                disabled={targetIdsForBatch.length === 0}
                className="h-10 px-4 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
              >
                {selectedIds.length > 0
                  ? `اعمال به ${selectedIds.length.toLocaleString('fa-IR')} فونت انتخاب‌شده`
                  : `اعمال به ${filteredFonts.length.toLocaleString('fa-IR')} فونت فهرست`}
              </button>

              <button
                type="button"
                onClick={() => onBatchApplyAffix(targetIdsForBatch, { prefix: '', suffix: '' })}
                disabled={targetIdsForBatch.length === 0}
                title="حذف پیشوند و پسوند فونت‌های انتخاب‌شده"
                className="h-10 px-3 text-xs text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 border border-zinc-200 dark:border-zinc-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>بازگردانی به نام اصلی</span>
              </button>
            </div>

            {/* Live Example Preview */}
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-2">
              <span>مثال خروجی قابل جستجو در فتوشاپ:</span>
              <span className="font-mono-code font-medium text-[#1D4ED8] dark:text-[#60A5FA]" dir="ltr">
                {formatAffixedName(
                  'Vazirmatn',
                  affixMode === 'suffix' ? '' : batchPrefix,
                  affixMode === 'prefix' ? '' : batchSuffix,
                  exportOptions.autoSpace
                )}
              </span>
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
                <span>حفظ دقیق نام فایل اصلی روی دیسک</span>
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
                <span>ساخت شناسه یکتا و PostScript (جلوگیری از تداخل با فونت قبلی در فتوشاپ)</span>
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
                <span>فاصله خودکار</span>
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
                  <span>نصاب تک‌کلیک ویندوز + پاکسازی کش فتوشاپ (Install-In-Windows.bat)</span>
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
                      label: `تگ‌دار (${fonts.filter(hasAnyTag).length.toLocaleString('fa-IR')})`,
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
                    <th className="py-2.5 px-3">فونت و نام فایل اصلی (ثابت)</th>
                    <th className="py-2.5 px-2">پیشوند</th>
                    <th className="py-2.5 px-2">پسوند</th>
                    <th className="py-2.5 px-3">نام قابل جستجو در فتوشاپ</th>
                    <th className="py-2.5 pl-4 pr-2 text-left">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-xs">
                  {filteredFonts.map((font) => {
                    const isSelected = selectedIds.includes(font.id);
                    const fontSuffix = font.suffix ?? '';
                    const tagged = hasAnyTag(font);
                    const newPsDisplay = tagged
                      ? formatAffixedName(
                          font.originalFamily,
                          font.prefix,
                          fontSuffix,
                          exportOptions.autoSpace
                        )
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
                            <span className="truncate max-w-[160px]">{font.fileName}</span>
                          </div>
                          {catHint && (
                            <div className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                              {catHint}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-2">
                          <input
                            type="text"
                            value={font.prefix}
                            onChange={(e) => onUpdateFontAffix(font.id, e.target.value, fontSuffix)}
                            placeholder="پیشوند"
                            aria-label={`پیشوند فونت ${font.displayName}`}
                            className="w-24 h-8 px-2 text-xs bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
                          />
                        </td>

                        <td className="py-2.5 px-2">
                          <input
                            type="text"
                            value={fontSuffix}
                            onChange={(e) => onUpdateFontAffix(font.id, font.prefix, e.target.value)}
                            placeholder="پسوند"
                            aria-label={`پسوند فونت ${font.displayName}`}
                            className="w-24 h-8 px-2 text-xs bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
                          />
                        </td>

                        <td className="py-2.5 px-3">
                          <div
                            className={`font-mono-code text-xs ${
                              tagged
                                ? 'text-[#1D4ED8] dark:text-[#60A5FA] font-medium'
                                : 'text-zinc-500 dark:text-zinc-400'
                            }`}
                            dir="ltr"
                          >
                            {newPsDisplay}
                          </div>
                          {tagged && exportOptions.patchPostScript && (
                            <div className="font-mono-code text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5" dir="ltr">
                              PS:{' '}
                              {makePostScriptSafeName(
                                font.prefix,
                                font.sfntMeta?.postScriptName || font.originalFamily.replace(/\s+/g, ''),
                                fontSuffix
                              )}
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
                                title={`اعمال مستقیم در ویندوز (${font.fileName})`}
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
                      <td colSpan={6} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        فونتی در این فیلتر یافت نشد. فایل‌های TTF یا OTF خود را اضافه کنید.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Secondary Column: Adobe Photoshop Font Search Live Simulator */}
        <aside className="xl:col-span-4 bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden sticky top-20">
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                شبیه‌ساز جستجوی فونت فتوشاپ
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
                  بعد از اعمال
                </button>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              پسوند یا پیشوند خود را اینجا تایپ کنید تا ببینید در کادر جستجوی فونت Photoshop دقیقاً همین فونت‌ها پیدا می‌شوند:
            </p>

            {/* Simulated Photoshop Font Search Input */}
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={simSearch}
                onChange={(e) => {
                  setSimMode('after');
                  setSimSearch(e.target.value);
                }}
                placeholder="جستجو در فتوشاپ (مثلاً FA یا Titr یا تیتر)..."
                className="w-full h-8 pr-8 pl-2.5 text-xs bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            {activeSearchTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-zinc-400">تست سریع:</span>
                {activeSearchTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSimMode('after');
                      setSimSearch(simSearch === tag ? '' : tag);
                    }}
                    className={`px-2 py-0.5 rounded border font-mono-code transition-colors cursor-pointer ${
                      simSearch === tag
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-[#1D4ED8]'
                    }`}
                    dir="ltr"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Simulated Dark Adobe Character Panel Dropdown */}
          <div className="bg-[#232326] text-zinc-200 max-h-[420px] overflow-y-auto divide-y divide-white/5" dir="ltr">
            {photoshopMenuItems.map((item) => (
              <div
                key={item.id}
                className={`px-3.5 py-2 flex items-center justify-between gap-3 text-xs ${
                  item.isTagged
                    ? 'bg-[#1D4ED8]/20 text-white'
                    : 'hover:bg-white/5 text-zinc-300'
                }`}
              >
                <div className="min-w-0">
                  <div className={`truncate font-mono-code text-[11px] ${item.isTagged ? 'font-semibold text-blue-200' : ''}`}>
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
            {photoshopMenuItems.length === 0 && (
              <div className="px-4 py-8 text-center text-xs text-zinc-400" dir="rtl">
                فونتی با عبارت «{simSearch}» در فهرست فعلی وجود ندارد. ابتدا پسوند را به فونت‌ها اعمال کنید.
              </div>
            )}
          </div>

          <div className="px-4 py-3 bg-zinc-50 dark:bg-zinc-900/60 border-t border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            نکته فتوشاپ: اگر هنگام اعمال تغییر، فتوشاپ باز بوده است یک‌بار آن را ببندید و دوباره باز کنید تا با کش تازه، فونت‌ها دقیقاً با پسوند جدید در جستجو نمایش داده شوند.
          </div>
        </aside>
      </div>
    </div>
  );
}
