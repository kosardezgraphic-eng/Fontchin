import { memo, useEffect, useRef, useState } from 'react';
import {
  Check,
  Columns2,
  Download,
  Eye,
  Star,
  Tag,
} from 'lucide-react';
import type { FontCategory, FontItem } from '../types/font';
import { ensureLocalFontLoaded } from '../utils/fontDb';
import { formatAffixedName } from '../utils/sfntNamePatcher';

interface FontSpecimenCardProps {
  font: FontItem;
  categories: FontCategory[];
  sampleText: string;
  fontWeight: number;
  textAlign: 'right' | 'center' | 'left';
  direction: 'rtl' | 'ltr';
  viewMode: 'list' | 'grid';
  isComparing: boolean;
  isSelectedForBatch: boolean;
  binaryCache: Map<string, ArrayBuffer>;
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onToggleBatchSelect: (id: string) => void;
  onInspect: (id: string) => void;
  onQuickAffixUpdate: (id: string, prefix: string, suffix: string) => void;
  onExportSingle: (font: FontItem) => void;
}

export const FontSpecimenCard = memo(function FontSpecimenCard({
  font,
  categories,
  sampleText,
  fontWeight,
  textAlign,
  direction,
  viewMode,
  isComparing,
  isSelectedForBatch,
  binaryCache,
  onToggleFavorite,
  onToggleCompare,
  onToggleBatchSelect,
  onInspect,
  onQuickAffixUpdate,
  onExportSingle,
}: FontSpecimenCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const needsBinaryLoad = font.source === 'uploaded' || font.source === 'windows';
  const [fontReady, setFontReady] = useState(!needsBinaryLoad);
  const [editingAffix, setEditingAffix] = useState(false);
  const [prefixDraft, setPrefixDraft] = useState(font.prefix);
  const [suffixDraft, setSuffixDraft] = useState(font.suffix ?? '');

  // Lazy load uploaded & native Windows binary fonts strictly when entering viewport
  useEffect(() => {
    if (!needsBinaryLoad || fontReady) return;
    const node = cardRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          ensureLocalFontLoaded(font.id, font.cssFamily, binaryCache, font.windowsPath).then(() => {
            setFontReady(true);
          });
        }
      },
      { rootMargin: '250px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [font.id, font.cssFamily, font.windowsPath, needsBinaryLoad, fontReady, binaryCache]);

  const catNames = font.categoryIds
    .map((id) => categories.find((c) => c.id === id)?.name)
    .filter(Boolean)
    .join(' / ');

  const hasAffix = font.prefix.trim().length > 0 || (font.suffix ?? '').trim().length > 0;
  const photoshopName = hasAffix
    ? formatAffixedName(font.originalFamily, font.prefix, font.suffix ?? '', true)
    : font.originalFamily;

  const effectiveWeight = font.weights.includes(fontWeight)
    ? fontWeight
    : font.weights[0] ?? 400;

  const displaySample =
    sampleText.trim().length > 0
      ? sampleText
      : 'طراحی خوب، یعنی نظم بخشیدن به زیبایی در سکوت حروف.';

  const handleSaveInlineAffix = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickAffixUpdate(font.id, prefixDraft, suffixDraft);
    setEditingAffix(false);
  };

  return (
    <article
      ref={cardRef}
      className={`specimen-item group bg-white dark:bg-[#16161A] border rounded-xl transition-colors ${
        isSelectedForBatch
          ? 'border-[#1D4ED8] dark:border-[#3B82F6] ring-1 ring-[#1D4ED8]/20'
          : 'border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
      } ${viewMode === 'grid' ? 'p-4 flex flex-col justify-between' : 'px-5 py-4'}`}
    >
      {/* Top Metadata & Action Strip (Zero-Pill Discipline) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onToggleBatchSelect(font.id)}
            aria-label={`انتخاب ${font.displayName} برای پیشوندگذاری گروهی`}
            aria-pressed={isSelectedForBatch}
            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isSelectedForBatch
                ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                : 'border-zinc-300 dark:border-zinc-600 hover:border-[#1D4ED8]'
            }`}
          >
            {isSelectedForBatch && <Check className="w-3 h-3" strokeWidth={2.5} />}
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
              <button
                type="button"
                onClick={() => onInspect(font.id)}
                className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
              >
                {font.displayName}
              </button>
              <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
              <span className="font-mono-code text-[11px] text-zinc-500 dark:text-zinc-400" dir="ltr">
                {font.fileName}
              </span>
              {catNames && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                  <span className="text-zinc-500 dark:text-zinc-400">{catNames}</span>
                </>
              )}
              {font.source === 'windows' && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    {font.windowsScope === 'user' ? 'فونت کاربر ویندوز' : 'فونت سیستم ویندوز'}
                  </span>
                </>
              )}
              {font.source === 'uploaded' && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    فایل محلی {font.format.toUpperCase()}
                  </span>
                </>
              )}
              {font.source === 'system' && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                  <span className="text-zinc-500 dark:text-zinc-400">نصب‌شده سیستم</span>
                </>
              )}
            </div>

            {hasAffix && (
              <div className="mt-0.5 text-[11px] text-[#1D4ED8] dark:text-[#60A5FA] flex items-center gap-1.5">
                <span className="text-zinc-400 dark:text-zinc-500">نمایش در فتوشاپ:</span>
                <span className="font-mono-code font-medium" dir="ltr">
                  {photoshopName}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Functional Affordance Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPrefixDraft(font.prefix);
              setSuffixDraft(font.suffix ?? '');
              setEditingAffix((v) => !v);
            }}
            title="ویرایش سریع پیشوند و پسوند نمایشی فتوشاپ"
            className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hasAffix
                ? 'text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/8 dark:bg-[#3B82F6]/15 hover:bg-[#1D4ED8]/15'
                : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <Tag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{hasAffix ? 'تگ فتوشاپ' : 'پیشوند / پسوند'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleCompare(font.id)}
            aria-pressed={isComparing}
            title={isComparing ? 'حذف از مقایسه همزمان' : 'افزودن به مقایسه همزمان'}
            className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isComparing
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 font-medium'
                : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isComparing ? 'در مقایسه' : 'مقایسه'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(font.id)}
            aria-pressed={font.favorite}
            aria-label={font.favorite ? 'حذف از منتخب‌ها' : 'افزودن به منتخب‌ها'}
            title={font.favorite ? 'حذف از منتخب‌ها' : 'افزودن به منتخب‌ها'}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              font.favorite
                ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                : 'text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Star className="w-3.5 h-3.5" fill={font.favorite ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            onClick={() => onInspect(font.id)}
            aria-label={`جزئیات و آبشار سایز ${font.displayName}`}
            title="جزئیات، آبشار سایز و جدول OpenType"
            className="p-1.5 text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          {(font.source === 'uploaded' || font.source === 'windows' || font.binaryUrl) &&
            (font.format === 'ttf' || font.format === 'otf') && (
              <button
                type="button"
                onClick={() => onExportSingle(font)}
                aria-label={`اعمال یا دانلود ${font.fileName} با نام نمایشی فتوشاپ`}
                title={
                  font.source === 'windows'
                    ? `اعمال مستقیم پیشوند در ویندوز (${font.fileName})`
                    : `دانلود فایل با نام اصلی (${font.fileName}) و پیشوند فتوشاپ`
                }
                className="p-1.5 text-zinc-400 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            )}
        </div>
      </div>

      {/* Inline Quick Prefix & Suffix Editor */}
      {editingAffix && (
        <form
          onSubmit={handleSaveInlineAffix}
          className="mt-3 p-3 rounded-lg bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            value={prefixDraft}
            onChange={(e) => setPrefixDraft(e.target.value)}
            placeholder="پیشوند ابتدا (مثلاً [FA])"
            aria-label="پیشوند نمایشی"
            className="w-40 h-8 px-2.5 text-xs bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
          />
          <input
            type="text"
            value={suffixDraft}
            onChange={(e) => setSuffixDraft(e.target.value)}
            placeholder="پسوند انتها (مثلاً - FA یا [تیتر])"
            aria-label="پسوند نمایشی"
            className="w-48 h-8 px-2.5 text-xs bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
            autoFocus
          />
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-code" dir="ltr">
            → {formatAffixedName(font.originalFamily, prefixDraft, suffixDraft, true)}
          </span>
          <div className="flex items-center gap-1.5 mr-auto">
            {hasAffix && (
              <button
                type="button"
                onClick={() => {
                  onQuickAffixUpdate(font.id, '', '');
                  setEditingAffix(false);
                }}
                className="px-2.5 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-md cursor-pointer"
              >
                حذف تگ‌ها
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditingAffix(false)}
              className="px-2.5 py-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
            >
              بستن
            </button>
            <button
              type="submit"
              className="px-3 py-1 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md cursor-pointer"
            >
              اعمال
            </button>
          </div>
        </form>
      )}

      {/* Live Specimen Preview Area */}
      <div
        onClick={() => onInspect(font.id)}
        className="pt-4 pb-1 cursor-pointer overflow-hidden"
        dir={direction}
        style={{ textAlign }}
      >
        <p
          className={`specimen-live-text text-zinc-950 dark:text-zinc-50 break-words transition-opacity duration-150 ${
            fontReady ? 'opacity-100' : 'opacity-40'
          }`}
          style={{
            fontFamily: `"${font.cssFamily}", "Vazirmatn", sans-serif`,
            fontWeight: effectiveWeight,
          }}
        >
          {displaySample}
        </p>
      </div>

      {/* Quiet Optional Style Note */}
      {font.note && viewMode === 'list' && (
        <div className="mt-2 pt-2 flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
          <span>{font.note}</span>
          <span className="tabular-nums">
            {font.weights.length > 1
              ? `${font.weights.length.toLocaleString('fa-IR')} وزن`
              : font.subfamily}
          </span>
        </div>
      )}
    </article>
  );
});
