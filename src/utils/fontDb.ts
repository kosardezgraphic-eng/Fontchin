import { readWindowsFontBuffer } from './windowsBridge';

/**
 * Lightweight IndexedDB storage for imported local font binaries (.ttf/.otf/.woff/.woff2)
 * Keeps the app fast and offline-capable without sending user font files anywhere.
 */

const DB_NAME = 'ghalamchin_font_binaries_v1';
const STORE_NAME = 'font_files';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveFontBinary(id: string, buffer: ArrayBuffer): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(buffer, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful fallback: binary remains in memory for the current session
  }
}

export async function getFontBinary(id: string): Promise<ArrayBuffer | null> {
  try {
    const db = await openDb();
    const result = await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as ArrayBuffer) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function deleteFontBinary(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

// Track which local FontFaces are already registered in document.fonts
const loadedFontFaces = new Set<string>();
const pendingLoads = new Map<string, Promise<boolean>>();

/**
 * Lazy-registers a local binary font (IndexedDB or native Windows disk font)
 * into `document.fonts` on demand so scrolling hundreds of fonts stays completely lag-free.
 */
export async function ensureLocalFontLoaded(
  fontId: string,
  cssFamily: string,
  memoryCache: Map<string, ArrayBuffer>,
  windowsPath?: string
): Promise<boolean> {
  if (loadedFontFaces.has(cssFamily)) return true;
  if (pendingLoads.has(cssFamily)) return pendingLoads.get(cssFamily)!;

  const task = (async () => {
    try {
      let buffer = memoryCache.get(fontId) ?? null;
      if (!buffer && windowsPath) {
        buffer = await readWindowsFontBuffer(windowsPath);
        if (buffer) {
          memoryCache.set(fontId, buffer);
        }
      }
      if (!buffer) {
        buffer = await getFontBinary(fontId);
        if (buffer) {
          memoryCache.set(fontId, buffer);
        }
      }
      if (!buffer) return false;

      const face = new FontFace(cssFamily, buffer.slice(0));
      const loaded = await face.load();
      document.fonts.add(loaded);
      loadedFontFaces.add(cssFamily);
      return true;
    } catch {
      return false;
    } finally {
      pendingLoads.delete(cssFamily);
    }
  })();

  pendingLoads.set(cssFamily, task);
  return task;
}
