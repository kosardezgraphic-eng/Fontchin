import { Upload } from 'lucide-react';
import type { WorkspaceView } from '../types/font';

interface TopBarProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  compareCount: number;
  prefixedCount: number;
  onOpenUpload: () => void;
}

export function TopBar({
  activeView,
  onChangeView,
  compareCount,
  prefixedCount,
  onOpenUpload,
}: TopBarProps) {
  const navItems: { id: WorkspaceView; label: string; count?: number }[] = [
    { id: 'library', label: 'کتابخانه فونت' },
    { id: 'compare', label: 'مقایسه همزمان', count: compareCount },
    { id: 'prefix', label: 'استودیو پیشوند', count: prefixedCount },
  ];

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-[#131317]/95 backdrop-blur-sm border-b border-zinc-200 dark:border-zinc-800 px-4 md:px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Single-line brand wordmark */}
      <button
        type="button"
        onClick={() => onChangeView('library')}
        className="text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded"
      >
        قلم‌چین
      </button>

      {/* Zone 2: Clean single-line text navigation links */}
      <nav aria-label="بخش‌های اصلی" className="flex items-center gap-5 md:gap-7 overflow-x-auto">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded ${
                isActive
                  ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              <span>{item.label}</span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="mr-1.5 text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
                  · {item.count.toLocaleString('fa-IR')}
                </span>
              )}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[#1D4ED8] dark:bg-[#60A5FA]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action button */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1D4ED8]"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>افزودن فونت</span>
        </button>
      </div>
    </header>
  );
}
