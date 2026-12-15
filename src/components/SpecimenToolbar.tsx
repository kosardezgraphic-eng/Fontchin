import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  LayoutGrid,
  List,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { SAMPLE_PHRASES } from '../data/starterFonts';
import type { SpecimenSettings } from '../types/font';

interface SpecimenToolbarProps {
  settings: SpecimenSettings;
  onUpdateSettings: (patch: Partial<SpecimenSettings>) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  resultCount: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenMobileSidebar: () => void;
}

const WEIGHT_OPTIONS = [
  { value: 300, label: 'نازک' },
  { value: 400, label: 'معمولی' },
  { value: 500, label: 'متوسط' },
  { value: 700, label: 'ضخیم' },
  { value: 900, label: 'بسیار ضخیم' },
];

export function SpecimenToolbar({
  settings,
  onUpdateSettings,
  searchQuery,
  onSearchChange,
  resultCount,
  darkMode,
  onToggleDarkMode,
  onOpenMobileSidebar,
}: SpecimenToolbarProps) {
  return (
    <section
      aria-label="تنظیمات پیش‌نمایش فونت"
      className="bg-white dark:bg-[#16161A] border-b border-zinc-200 dark:border-zinc-800 px-4 md:px-6 py-3.5 space-y-3"
    >
      {/* Row 1: Sample Sentence Input + Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="باز کردن منوی دسته‌بندی"
            className="lg:hidden p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <div className="relative flex-1 min-w-0">
            <input
              type="text"
              value={settings.sampleText}
              onChange={(e) => onUpdateSettings({ sampleText: e.target.value })}
              placeholder="جمله دلخواه خود را بنویسید تا با همه فونت‌ها همزمان ببینید..."
              aria-label="متن نمونه برای پیش‌نمایش فونت"
              className="w-full h-10 px-3.5 pl-9 text-sm bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700/80 rounded-lg text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-colors"
            />
            {settings.sampleText && (
              <button
                type="button"
                onClick={() => onUpdateSettings({ sampleText: '' })}
                aria-label="پاک کردن متن نمونه"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 md:w-60">
            <Search
              className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="جستجوی نام، پیشوند یا فایل..."
              aria-label="جستجوی فونت"
              className="w-full h-10 pr-9 pl-3 text-xs bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700/80 rounded-lg text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6]"
            />
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
            aria-label={darkMode ? 'حالت روشن' : 'حالت تاریک'}
            className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Row 2: Quick Phrase Switchers + Live Size / Weight / Alignment / View Controls */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5">
        {/* Quick Sample Phrases */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
          {SAMPLE_PHRASES.map((phrase) => {
            const isSelected = settings.sampleText === phrase.text;
            return (
              <button
                key={phrase.label}
                type="button"
                onClick={() => onUpdateSettings({ sampleText: phrase.text })}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 font-medium'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {phrase.label}
              </button>
            );
          })}
        </div>

        {/* Typographic Controls */}
        <div className="flex flex-wrap items-center gap-3.5 text-xs text-zinc-600 dark:text-zinc-400">
          {/* Font Size Slider */}
          <label className="flex items-center gap-2 shrink-0">
            <span className="whitespace-nowrap">اندازه</span>
            <input
              type="range"
              min={16}
              max={88}
              step={1}
              value={settings.fontSize}
              onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
              className="studio-range w-24"
              aria-label="اندازه فونت پیش‌نمایش"
            />
            <span className="font-mono-code text-[11px] w-9 text-left text-zinc-700 dark:text-zinc-300">
              {settings.fontSize}px
            </span>
          </label>

          {/* Weight */}
          <select
            value={settings.fontWeight}
            onChange={(e) => onUpdateSettings({ fontWeight: Number(e.target.value) })}
            aria-label="وزن فونت"
            className="h-8 px-2 text-xs bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
          >
            {WEIGHT_OPTIONS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label} ({w.value})
              </option>
            ))}
          </select>

          {/* Alignment Segmented Control */}
          <div className="flex items-center p-0.5 bg-zinc-100 dark:bg-zinc-800/80 rounded-md">
            {(
              [
                { id: 'right', icon: AlignRight, label: 'راست‌چین' },
                { id: 'center', icon: AlignCenter, label: 'وسط‌چین' },
                { id: 'left', icon: AlignLeft, label: 'چپ‌چین' },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => onUpdateSettings({ textAlign: id })}
                aria-label={label}
                title={label}
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  settings.textAlign === id
                    ? 'bg-white dark:bg-zinc-700 text-zinc-950 dark:text-white shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          {/* List / Grid Switcher */}
          <div className="flex items-center p-0.5 bg-zinc-100 dark:bg-zinc-800/80 rounded-md">
            <button
              type="button"
              onClick={() => onUpdateSettings({ viewMode: 'list' })}
              aria-label="نمایش لیستی"
              title="نمایش لیستی"
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                settings.viewMode === 'list'
                  ? 'bg-white dark:bg-zinc-700 text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ viewMode: 'grid' })}
              aria-label="نمایش شبکه‌ای"
              title="نمایش شبکه‌ای"
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                settings.viewMode === 'grid'
                  ? 'bg-white dark:bg-zinc-700 text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="text-xs tabular-nums text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
            {resultCount.toLocaleString('fa-IR')} فونت
          </span>
        </div>
      </div>
    </section>
  );
}
