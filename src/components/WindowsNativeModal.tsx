import { CheckCircle2, FolderOpen, Monitor, RefreshCw, Terminal, X } from 'lucide-react';
import type { WindowsEnvInfo } from '../utils/windowsBridge';

interface WindowsNativeModalProps {
  open: boolean;
  isNative: boolean;
  envInfo: WindowsEnvInfo | null;
  windowsFontCount: number;
  isScanning: boolean;
  onClose: () => void;
  onRescanWindows: () => void;
  onOpenBackupFolder: () => void;
  onOpenFolderUpload: () => void;
}

export function WindowsNativeModal({
  open,
  isNative,
  envInfo,
  windowsFontCount,
  isScanning,
  onClose,
  onRescanWindows,
  onOpenBackupFolder,
  onOpenFolderUpload,
}: WindowsNativeModalProps) {
  if (!open) return null;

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
        aria-labelledby="win-native-title"
        className="relative z-10 w-full max-w-xl bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-5 h-5 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
            <h2 id="win-native-title" className="text-base font-bold text-zinc-950 dark:text-zinc-50">
              نسخه بومی ویندوز (Native Windows App)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
          {isNative ? (
            <>
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">برنامه به‌صورت بومی روی ویندوز در حال اجرا است</p>
                  <p className="mt-0.5 opacity-90">
                    {windowsFontCount.toLocaleString('fa-IR')} فونت از پوشه‌های ویندوز شناسایی شده و امکان اعمال مستقیم پیشوند روی ویندوز و بازگردانی از پشتیبان فعال است.
                  </p>
                </div>
              </div>

              {envInfo && (
                <dl className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2.5 flex justify-between gap-4">
                    <dt className="text-zinc-500 shrink-0">فونت‌های سیستم</dt>
                    <dd className="font-mono-code text-[11px] text-zinc-900 dark:text-zinc-100 truncate" dir="ltr">
                      {envInfo.systemFontsDir}
                    </dd>
                  </div>
                  <div className="px-3.5 py-2.5 flex justify-between gap-4">
                    <dt className="text-zinc-500 shrink-0">فونت‌های کاربر</dt>
                    <dd className="font-mono-code text-[11px] text-zinc-900 dark:text-zinc-100 truncate" dir="ltr">
                      {envInfo.userFontsDir}
                    </dd>
                  </div>
                  <div className="px-3.5 py-2.5 flex justify-between gap-4">
                    <dt className="text-zinc-500 shrink-0">پوشه پشتیبان خودکار</dt>
                    <dd className="font-mono-code text-[11px] text-zinc-900 dark:text-zinc-100 truncate" dir="ltr">
                      {envInfo.backupDir}
                    </dd>
                  </div>
                </dl>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={onRescanWindows}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>{isScanning ? 'در حال اسکن...' : 'بازخوانی فونت‌های ویندوز'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenBackupFolder}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>باز کردن پوشه پشتیبان‌ها</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                ساختار کامل اپلیکیشن بومی ویندوز با <strong>Tauri v2 + Rust (Win32 API)</strong> در پوشه{' '}
                <span className="font-mono-code text-zinc-900 dark:text-zinc-100" dir="ltr">
                  src-tauri/
                </span>{' '}
                آماده شده است. این نسخه پس از کامپایل روی ویندوز، یک فایل اجرایی سبک (~۵ مگابایت) می‌سازد که مستقیماً:
              </p>

              <ul className="space-y-1.5 list-disc pr-5 text-zinc-700 dark:text-zinc-300">
                <li>
                  فونت‌های نصب‌شده در{' '}
                  <span className="font-mono-code" dir="ltr">C:\Windows\Fonts</span> و{' '}
                  <span className="font-mono-code" dir="ltr">%LOCALAPPDATA%\Microsoft\Windows\Fonts</span> را می‌خواند.
                </li>
                <li>
                  پیش از هر تغییر، نسخه اصلی فونت را در{' '}
                  <span className="font-mono-code" dir="ltr">%APPDATA%\GhalamChin\Backups</span> ذخیره می‌کند.
                </li>
                <li>
                  فقط جدول داخلی <span className="font-mono-code">name</span> را بدون تغییر نام فایل اصلاح کرده و با{' '}
                  <span className="font-mono-code">WM_FONTCHANGE</span> بلافاصله در فتوشاپ و ایلاستریتور بروزرسانی می‌کند.
                </li>
              </ul>

              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-800 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                  <Terminal className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>ساخت فایل نصبی ویندوز (.exe) روی کامپیوتر شما:</span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  کافیست پروژه را دانلود کنید و فایل <span className="font-mono-code text-zinc-800 dark:text-zinc-200">build-windows.bat</span> را اجرا کنید یا این دستور را بزنید:
                </p>
                <pre
                  dir="ltr"
                  className="p-2.5 rounded-lg bg-zinc-900 text-zinc-100 font-mono-code text-[11px] overflow-x-auto"
                >
                  npm install && npm run tauri:build
                </pre>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 dark:border-zinc-800">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  همین الان در مرورگر هم می‌توانید پوشه فونت‌های ویندوز را انتخاب و خروجی همراه با نصاب خودکار ویندوز بگیرید:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFolderUpload();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>انتخاب پوشه فونت‌های ویندوز</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
