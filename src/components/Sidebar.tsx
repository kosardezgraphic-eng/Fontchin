import { useState } from 'react';
import {
  Archive,
  FolderPlus,
  HardDrive,
  Layers,
  Monitor,
  Plus,
  Sparkles,
  Star,
  Tag,
  Trash2,
  FolderOpen,
  X,
} from 'lucide-react';
import type { FontCategory, FontItem, SmartFilter } from '../types/font';

interface SidebarProps {
  fonts: FontItem[];
  categories: FontCategory[];
  smartFilter: SmartFilter;
  selectedCategoryId: string | null;
  isNativeWindows: boolean;
  onSelectSmartFilter: (filter: SmartFilter) => void;
  onSelectCategory: (catId: string | null) => void;
  onCreateCategory: (name: string, defaultPrefix: string) => void;
  onDeleteCategory: (catId: string) => void;
  onApplyCategoryPrefix: (catId: string) => void;
  onOpenFolderUpload: () => void;
  onScanSystemFonts: () => void;
  onOpenWindowsModal: () => void;
  onOpenBackupModal: () => void;
  systemScanStatus: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  fonts,
  categories,
  smartFilter,
  selectedCategoryId,
  isNativeWindows,
  onSelectSmartFilter,
  onSelectCategory,
  onCreateCategory,
  onDeleteCategory,
  onApplyCategoryPrefix,
  onOpenFolderUpload,
  onScanSystemFonts,
  onOpenWindowsModal,
  onOpenBackupModal,
  systemScanStatus,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatPrefix, setNewCatPrefix] = useState('');

  const localCount = fonts.filter(
    (f) => f.source === 'uploaded' || f.source === 'system' || f.source === 'windows'
  ).length;
  const favCount = fonts.filter((f) => f.favorite).length;
  const prefixedCount = fonts.filter(
    (f) => f.prefix.trim().length > 0 || (f.suffix ?? '').trim().length > 0
  ).length;

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    onCreateCategory(trimmed, newCatPrefix.trim() ? `${newCatPrefix.trim()} ` : `[${trimmed}] `);
    setNewCatName('');
    setNewCatPrefix('');
    setAddingCat(false);
  };

  const smartItems: { id: SmartFilter; label: string; count: number; icon: typeof Layers }[] = [
    { id: 'all', label: 'همه فونت‌ها', count: fonts.length, icon: Layers },
    { id: 'local', label: 'فونت‌های سیستم و من', count: localCount, icon: HardDrive },
    { id: 'favorites', label: 'منتخب‌ها', count: favCount, icon: Star },
    { id: 'prefixed', label: 'دارای پیشوند یا پسوند', count: prefixedCount, icon: Tag },
  ];

  const content = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 pt-4 pb-2 md:hidden">
        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">فیلترها و دسته‌بندی</span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="بستن منو"
          className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Smart Filters */}
      <div className="px-3 py-3">
        <p className="px-2.5 mb-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          نمای سریع
        </p>
        <ul className="space-y-0.5">
          {smartItems.map((item) => {
            const Icon = item.icon;
            const active = selectedCategoryId === null && smartFilter === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory(null);
                    onSelectSmartFilter(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:bg-[#3B82F6]/15 dark:text-[#60A5FA] font-medium'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0 opacity-75" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="text-xs tabular-nums text-zinc-400 dark:text-zinc-500 shrink-0">
                    {item.count.toLocaleString('fa-IR')}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mx-4 border-t border-zinc-200 dark:border-zinc-800" />

      {/* Categories */}
      <div className="px-3 py-3 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between px-2.5 mb-1.5">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">دسته‌بندی‌ها</p>
          <button
            type="button"
            onClick={() => setAddingCat((v) => !v)}
            className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>دسته جدید</span>
          </button>
        </div>

        {addingCat && (
          <form
            onSubmit={handleAddCategory}
            className="mb-3 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2"
          >
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="نام دسته (مثلاً لوگو)"
              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
              autoFocus
            />
            <input
              type="text"
              value={newCatPrefix}
              onChange={(e) => setNewCatPrefix(e.target.value)}
              placeholder="پیشوند پیش‌فرض فتوشاپ (مثلاً [لوگو])"
              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAddingCat(false)}
                className="px-2.5 py-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-3 py-1 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md cursor-pointer"
              >
                ذخیره
              </button>
            </div>
          </form>
        )}

        <ul className="space-y-0.5">
          {categories.map((cat) => {
            const count = fonts.filter((f) => f.categoryIds.includes(cat.id)).length;
            const active = selectedCategoryId === cat.id;
            return (
              <li key={cat.id} className="group">
                <div
                  className={`flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg transition-colors ${
                    active
                      ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:bg-[#3B82F6]/15 dark:text-[#60A5FA]'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory(active ? null : cat.id);
                      onCloseMobile();
                    }}
                    className="flex-1 min-w-0 text-right cursor-pointer"
                  >
                    <div className={`text-sm truncate ${active ? 'font-medium' : ''}`}>
                      {cat.name}
                    </div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate mt-0.5">
                      پیشوند: {cat.defaultPrefix.trim()}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {count > 0 && (
                      <button
                        type="button"
                        onClick={() => onApplyCategoryPrefix(cat.id)}
                        title={`اعمال پیشوند «${cat.defaultPrefix.trim()}» به همه ${count} فونت این دسته`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-zinc-400 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-opacity cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {!cat.isDefault && (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat.id)}
                        title="حذف دسته"
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-zinc-400 hover:text-red-600 transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className="text-xs tabular-nums text-zinc-400 dark:text-zinc-500 min-w-[1.25rem] text-left">
                      {count.toLocaleString('fa-IR')}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Local & Native Windows Utilities */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
        <button
          type="button"
          onClick={onScanSystemFonts}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/8 dark:bg-[#3B82F6]/12 hover:bg-[#1D4ED8]/14 rounded-lg transition-colors cursor-pointer"
        >
          <FolderPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isNativeWindows ? 'بازخوانی فونت‌های ویندوز' : 'اسکن فونت‌های سیستم'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenFolderUpload}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
        >
          <FolderOpen className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />
          <span className="truncate">بارگذاری پوشه فونت‌ها</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenBackupModal();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
        >
          <Archive className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />
          <span className="truncate">پشتیبان‌گیری و بازیابی</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenWindowsModal();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
        >
          <Monitor className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isNativeWindows ? 'مدیریت نسخه بومی ویندوز' : 'نسخه بومی ویندوز (.exe)'}
          </span>
        </button>

        {systemScanStatus && (
          <p className="px-2 pt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            {systemScanStatus}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#131317] sticky top-14 h-[calc(100vh-3.5rem)]">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#131317] h-full shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
