import { useEffect, useState } from 'react';
import {
  Columns2,
  Layers,
  Plus,
  Rows3,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { SAMPLE_PHRASES } from '../data/starterFonts';
import type { CompareLayout, FontItem, SpecimenSettings } from '../types/font';
import { ensureLocalFontLoaded } from '../utils/fontDb';
import { formatPrefixWithBase } from '../utils/sfntNamePatcher';

interface CompareViewProps {
  allFonts: FontItem[];
  compareIds: string[];
  settings: SpecimenSettings;
  binaryCache: Map<string, ArrayBuffer>;
  onUpdateSettings: (patch: Partial<SpecimenSettings>) => void;
  onToggleCompare: (id: string) => void;
  onClearCompare: () => void;
  onToggleFavorite: (id: string) => void;
  onInspect: (id: string) => void;
}

export function CompareView({
  allFonts,
  compareIds,
  settings,
  binaryCache,
  onUpdateSettings,
  onToggleCompare,
  onClearCompare,
  onToggleFavorite,
  onInspect,
}: CompareViewProps) {
  const [layout, setLayout] = useState<CompareLayout>('grid');
  const [darkCanvas, setDarkCanvas] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [overlayIndexA, setOverlayIndexA] = useState(0);
  const [overlayIndexB, setOverlayIndexB] = useState(1);

  const selectedFonts = compareIds
    .map((id) => allFonts.find((f) => f.id === id))
    .filter(Boolean) as FontItem[];

  // Ensure any uploaded or native Windows fonts in compare list are loaded immediately
  useEffect(() => {
    for (const font of selectedFonts) {
      if (font.source === 'uploaded' || font.source === 'windows') {
        ensureLocalFontLoaded(font.id, font.cssFamily, binaryCache, font.windowsPath);
      }
    }
  }, [selectedFonts, binaryCache]);

  const availableToAdd = allFonts.filter((f) => {
    if (compareIds.includes(f.id)) return false;
    if (!pickerQuery.trim()) return true;
    const q = pickerQuery.toLowerCase();
    return (
      f.displayName.toLowerCase().includes(q) ||
      f.originalFamily.toLowerCase().includes(q) ||
      f.fileName.toLowerCase().includes(q)
    );
  });

  const displaySample =
    settings.sampleText.trim().length > 0
      ? settings.sampleText
      : 'طراحی خوب، یعنی نظم بخشیدن به زیبایی در سکوت حروف.';

  const safeOverlayA = selectedFonts[overlayIndexA] ?? selectedFonts[0];
  const safeOverlayB = selectedFonts[overlayIndexB] ?? selectedFonts[1] ?? selectedFonts[0];

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 space-y-6">
      {/* Header & Controls */}
      <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 md:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">
              مقایسه همزمان فونت‌ها
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              جمله دلخواه را بنویسید و تناسب، وزن، ارتفاع حروف و خوانایی چندین فونت را در کنار هم بسنجید.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>افزودن فونت به مقایسه</span>
            </button>
            {selectedFonts.length > 0 && (
              <button
                type="button"
                onClick={onClearCompare}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 border border-zinc-200 dark:border-zinc-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>پاک کردن لیست</span>
              </button>
            )}
          </div>
        </div>

        {/* Synchronized Sentence Input */}
        <div className="space-y-2">
          <input
            type="text"
            value={settings.sampleText}
            onChange={(e) => onUpdateSettings({ sampleText: e.target.value })}
            placeholder="متن دلخواه برای مقایسه همزمان..."
            aria-label="متن مقایسه همزمان"
            className="w-full h-11 px-4 text-sm bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700/80 rounded-lg text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-[#1D4ED8]"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {SAMPLE_PHRASES.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onUpdateSettings({ sampleText: p.text })}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                  settings.sampleText === p.text
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 font-medium'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Synchronized Metrics & Layout Modes */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          {/* Layout Mode Segmented Control */}
          <div className="flex items-center p-1 bg-zinc-100 dark:bg-zinc-800/90 rounded-lg">
            {(
              [
                { id: 'grid', label: 'کنار هم', icon: Columns2 },
                { id: 'stacked', label: 'زیر هم (خط‌زمینه)', icon: Rows3 },
                { id: 'overlay', label: 'تطبیق روی هم', icon: Layers },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setLayout(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layout === id
                    ? 'bg-white dark:bg-zinc-700 text-zinc-950 dark:text-white font-medium shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Sliders */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 dark:text-zinc-400">
            <label className="flex items-center gap-2">
              <span>اندازه</span>
              <input
                type="range"
                min={18}
                max={92}
                value={settings.fontSize}
                onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
                className="studio-range w-24"
              />
              <span className="font-mono-code text-[11px] w-9 text-left">{settings.fontSize}px</span>
            </label>

            <label className="flex items-center gap-2">
              <span>فاصله خط</span>
              <input
                type="range"
                min={1.1}
                max={2.2}
                step={0.05}
                value={settings.lineHeight}
                onChange={(e) => onUpdateSettings({ lineHeight: Number(e.target.value) })}
                className="studio-range w-20"
              />
              <span className="font-mono-code text-[11px] w-8 text-left">
                {settings.lineHeight.toFixed(2)}
              </span>
            </label>

            <label className="flex items-center gap-2">
              <span>فاصله حروف</span>
              <input
                type="range"
                min={-2}
                max={8}
                step={0.5}
                value={settings.letterSpacing}
                onChange={(e) => onUpdateSettings({ letterSpacing: Number(e.target.value) })}
                className="studio-range w-20"
              />
              <span className="font-mono-code text-[11px] w-9 text-left">
                {settings.letterSpacing}px
              </span>
            </label>

            <button
              type="button"
              onClick={() => setDarkCanvas((v) => !v)}
              className={`px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                darkCanvas
                  ? 'bg-zinc-900 text-zinc-100 border-zinc-700'
                  : 'bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
              }`}
            >
              {darkCanvas ? 'پس‌زمینه تیره فعال' : 'تست روی پس‌زمینه تیره'}
            </button>
          </div>
        </div>

        {/* Inline Font Picker Panel */}
        {pickerOpen && (
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <input
                type="search"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="جستجوی فونت برای افزودن به مقایسه..."
                className="flex-1 max-w-sm h-9 px-3 text-xs bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                aria-label="بستن لیست افزودن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-52 overflow-y-auto">
              {availableToAdd.map((font) => (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => onToggleCompare(font.id)}
                  className="text-right p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] transition-colors cursor-pointer"
                >
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {font.displayName}
                  </div>
                  <div
                    className="text-sm text-zinc-600 dark:text-zinc-400 truncate mt-1"
                    style={{ fontFamily: `"${font.cssFamily}", "Vazirmatn", sans-serif` }}
                  >
                    نمونه حروف فارسی
                  </div>
                </button>
              ))}
              {availableToAdd.length === 0 && (
                <p className="col-span-full text-xs text-zinc-400 py-3">
                  همه فونت‌های منطبق در لیست مقایسه حضور دارند.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Empty State */}
      {selectedFonts.length === 0 ? (
        <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-12 text-center space-y-3">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            هنوز فونتی برای مقایسه انتخاب نشده است
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
            از کتابخانه فونت روی دکمه «مقایسه» کنار فونت‌های دلخواه کلیک کنید یا از دکمه بالای صفحه فونت‌ها را اضافه نمایید.
          </p>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>انتخاب فونت‌ها برای مقایسه</span>
          </button>
        </div>
      ) : layout === 'overlay' ? (
        /* Overlay Superimposition Mode */
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">لایه اول (آبی):</span>
              <select
                value={overlayIndexA}
                onChange={(e) => setOverlayIndexA(Number(e.target.value))}
                className="h-8 px-2.5 bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100"
              >
                {selectedFonts.map((f, idx) => (
                  <option key={f.id} value={idx}>
                    {f.displayName} ({f.originalFamily})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-semibold text-red-600 dark:text-red-400">لایه دوم (قرمز):</span>
              <select
                value={overlayIndexB}
                onChange={(e) => setOverlayIndexB(Number(e.target.value))}
                className="h-8 px-2.5 bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100"
              >
                {selectedFonts.map((f, idx) => (
                  <option key={f.id} value={idx}>
                    {f.displayName} ({f.originalFamily})
                  </option>
                ))}
              </select>
            </div>
            <span className="text-zinc-400 mr-auto">
              مناسب بررسی دقیق عرض سطر، کشیدگی و ضخامت قلم
            </span>
          </div>

          <div
            className={`relative rounded-xl border p-8 md:p-12 overflow-hidden min-h-[240px] flex items-center ${
              darkCanvas
                ? 'bg-[#0C0C0F] border-zinc-800'
                : 'bg-white dark:bg-[#16161A] border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <div className="relative w-full" style={{ textAlign: settings.textAlign }}>
              {/* Layer A */}
              <p
                className="specimen-live-text text-[#1D4ED8] dark:text-[#60A5FA] opacity-70 select-none"
                style={{
                  fontFamily: `"${safeOverlayA.cssFamily}", "Vazirmatn", sans-serif`,
                  fontWeight: settings.fontWeight,
                }}
              >
                {displaySample}
              </p>
              {/* Layer B superimposed */}
              <p
                aria-hidden="true"
                className="specimen-live-text text-red-600 dark:text-red-400 opacity-60 absolute inset-0 pointer-events-none"
                style={{
                  fontFamily: `"${safeOverlayB.cssFamily}", "Vazirmatn", sans-serif`,
                  fontWeight: settings.fontWeight,
                }}
              >
                {displaySample}
              </p>
            </div>
          </div>
        </div>
      ) : layout === 'stacked' ? (
        /* Stacked Baseline-Aligned Rows */
        <div
          className={`rounded-xl border divide-y overflow-hidden ${
            darkCanvas
              ? 'bg-[#0C0C0F] border-zinc-800 divide-zinc-800 text-zinc-50'
              : 'bg-white dark:bg-[#16161A] border-zinc-200 dark:border-zinc-800 divide-zinc-200/80 dark:divide-zinc-800 text-zinc-950 dark:text-zinc-50'
          }`}
        >
          {selectedFonts.map((font) => (
            <div key={font.id} className="px-5 py-5 space-y-2.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-baseline gap-2">
                  <button
                    type="button"
                    onClick={() => onInspect(font.id)}
                    className={`font-semibold hover:text-[#1D4ED8] cursor-pointer ${
                      darkCanvas ? 'text-zinc-100' : 'text-zinc-900 dark:text-zinc-100'
                    }`}
                  >
                    {font.displayName}
                  </button>
                  <span className="opacity-35">·</span>
                  <span className="font-mono-code text-[11px] opacity-60" dir="ltr">
                    {font.prefix.trim()
                      ? formatPrefixWithBase(font.prefix, font.originalFamily, true)
                      : font.originalFamily}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(font.id)}
                    aria-label="منتخب"
                    className={`p-1.5 rounded cursor-pointer ${
                      font.favorite ? 'text-amber-500' : 'opacity-45 hover:opacity-100'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" fill={font.favorite ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCompare(font.id)}
                    aria-label="حذف از مقایسه"
                    className="p-1.5 opacity-45 hover:opacity-100 hover:text-red-500 rounded cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p
                className="specimen-live-text break-words"
                style={{
                  fontFamily: `"${font.cssFamily}", "Vazirmatn", sans-serif`,
                  fontWeight: font.weights.includes(settings.fontWeight)
                    ? settings.fontWeight
                    : font.weights[0] ?? 400,
                  textAlign: settings.textAlign,
                }}
              >
                {displaySample}
              </p>
            </div>
          ))}
        </div>
      ) : (
        /* Side-by-Side Grid Mode */
        <div
          className={`grid gap-4 ${
            selectedFonts.length === 1
              ? 'grid-cols-1'
              : selectedFonts.length === 2
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          }`}
        >
          {selectedFonts.map((font) => (
            <article
              key={font.id}
              className={`rounded-xl border p-5 flex flex-col justify-between gap-4 ${
                darkCanvas
                  ? 'bg-[#0C0C0F] border-zinc-800 text-zinc-50'
                  : 'bg-white dark:bg-[#16161A] border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-zinc-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-current/10">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onInspect(font.id)}
                    className="text-sm font-semibold hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors truncate block cursor-pointer"
                  >
                    {font.displayName}
                  </button>
                  <div className="text-[11px] opacity-60 font-mono-code mt-0.5 truncate" dir="ltr">
                    {font.fileName}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(font.id)}
                    aria-label="منتخب"
                    className={`p-1.5 rounded cursor-pointer ${
                      font.favorite ? 'text-amber-500' : 'opacity-45 hover:opacity-100'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" fill={font.favorite ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCompare(font.id)}
                    aria-label="حذف از مقایسه"
                    className="p-1.5 opacity-45 hover:opacity-100 hover:text-red-500 rounded cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 py-2">
                <p
                  className="specimen-live-text break-words"
                  style={{
                    fontFamily: `"${font.cssFamily}", "Vazirmatn", sans-serif`,
                    fontWeight: font.weights.includes(settings.fontWeight)
                      ? settings.fontWeight
                      : font.weights[0] ?? 400,
                    textAlign: settings.textAlign,
                  }}
                >
                  {displaySample}
                </p>
              </div>

              {/* Mini scale comparison footer inside each card */}
              <div className="pt-3 border-t border-current/10 space-y-1.5">
                <p
                  className="text-sm opacity-75 truncate"
                  style={{ fontFamily: `"${font.cssFamily}", "Vazirmatn", sans-serif` }}
                >
                  ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی ۰۱۲۳۴۵۶۷۸۹
                </p>
                {font.prefix.trim() && (
                  <p className="text-[11px] text-[#1D4ED8] dark:text-[#60A5FA] font-mono-code truncate" dir="ltr">
                    PS: {formatPrefixWithBase(font.prefix, font.originalFamily, true)}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
