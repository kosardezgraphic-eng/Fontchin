export type FontSource = 'builtin' | 'uploaded' | 'system' | 'windows';

export type FontFormat = 'ttf' | 'otf' | 'woff' | 'woff2' | 'web' | 'system';

export interface SfntNameMetadata {
  familyName: string;         // nameID 1
  subfamilyName: string;      // nameID 2
  uniqueId: string;           // nameID 3
  fullName: string;           // nameID 4
  version: string;            // nameID 5
  postScriptName: string;     // nameID 6
  preferredFamily: string;    // nameID 16
  preferredSubfamily: string; // nameID 17
  wwsFamily: string;          // nameID 21
  isPatchable: boolean;       // true for valid TTF / OTF SFNT binaries
  sfntFlavor: 'ttf' | 'otf' | 'unknown';
  tableCount: number;
  hasGsub: boolean;
  hasGpos: boolean;
}

export interface FontItem {
  id: string;
  /** CSS font-family name used for rendering live previews */
  cssFamily: string;
  /** Display name in Persian/UI */
  displayName: string;
  /** Original internal font family name (as Photoshop currently sees it) */
  originalFamily: string;
  /** Original font subfamily / weight label (e.g. Regular, Bold) */
  subfamily: string;
  /** Exact original filename on disk — NEVER altered on export */
  fileName: string;
  /** Native Windows full path when running as Windows desktop app (e.g. C:\Windows\Fonts\...) */
  windowsPath?: string;
  /** Whether font resides in Windows system folder or per-user folder */
  windowsScope?: 'system' | 'user';
  /** True if an untouched backup exists in %APPDATA%\GhalamChin\Backups */
  hasWindowsBackup?: boolean;
  /** Optional download URL for built-in open-source TTF binaries */
  binaryUrl?: string;
  /** File size in bytes (if local binary) */
  fileSize?: number;
  format: FontFormat;
  source: FontSource;
  /** Assigned category IDs */
  categoryIds: string[];
  /** Photoshop display-name prefix (e.g. "[تیتر] " or "★ " or "#FA_") */
  prefix: string;
  /** Photoshop display-name suffix (e.g. " [تیتر]" or " - FA" or " _Titr") */
  suffix?: string;
  /** Available CSS weights for preview */
  weights: number[];
  /** Favorite flag */
  favorite: boolean;
  /** Short Persian style note */
  note?: string;
  /** Parsed OpenType SFNT name-table metadata (for uploaded/Windows TTF/OTF) */
  sfntMeta?: SfntNameMetadata;
  /** Timestamp added */
  addedAt: number;
}

export interface FontCategory {
  id: string;
  name: string;
  /** Suggested default Photoshop display prefix for this category */
  defaultPrefix: string;
  isDefault?: boolean;
}

export type WorkspaceView = 'library' | 'compare' | 'prefix';

export type SmartFilter = 'all' | 'local' | 'favorites' | 'prefixed';

export type CompareLayout = 'grid' | 'stacked' | 'overlay';

export interface SpecimenSettings {
  sampleText: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  fontWeight: number;
  textAlign: 'right' | 'center' | 'left';
  direction: 'rtl' | 'ltr';
  viewMode: 'list' | 'grid';
  darkSpecimen: boolean;
}

export interface PrefixExportOptions {
  /** Also patch PostScript name (nameID 6) using an ASCII-safe slug */
  patchPostScript: boolean;
  /** Keep exact original filename (core feature — default true) */
  keepOriginalFileName: boolean;
  /** Separator between prefix and font family if prefix doesn't already end with space/symbol */
  autoSpace: boolean;
  /** Include 1-click Windows Registry & WM_FONTCHANGE installer script in ZIP */
  includeWindowsInstaller: boolean;
}
