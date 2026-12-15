import type { PrefixExportOptions, SfntNameMetadata } from '../types/font';

interface SfntTableEntry {
  tag: string;
  checkSum: number;
  offset: number;
  length: number;
  data: Uint8Array;
}

interface RawNameRecord {
  platformID: number;
  encodingID: number;
  languageID: number;
  nameID: number;
  bytes: Uint8Array;
}

interface RawLangTagRecord {
  bytes: Uint8Array;
}

const PERSIAN_TO_LATIN: Record<string, string> = {
  'آ': 'A', 'ا': 'a', 'أ': 'a', 'إ': 'e', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ث': 's',
  'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z',
  'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a',
  'غ': 'gh', 'ف': 'f', 'ق': 'gh', 'ک': 'k', 'ك': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm',
  'ن': 'n', 'و': 'v', 'ه': 'h', 'ة': 'h', 'ی': 'y', 'ي': 'y', 'ئ': 'y',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '★': 'Star', '☆': 'Star', '✦': 'Star', '●': 'Dot', '◆': 'Dia', '•': '-',
  '‌': '', // ZWNJ
};

export function transliterateToAscii(input: string): string {
  let out = '';
  for (const ch of input) {
    if (ch in PERSIAN_TO_LATIN) {
      out += PERSIAN_TO_LATIN[ch];
    } else if (ch.charCodeAt(0) >= 0x20 && ch.charCodeAt(0) <= 0x7e) {
      out += ch;
    }
  }
  return out.trim();
}

export function formatPrefixWithBase(prefix: string, baseName: string, autoSpace = true): string {
  const cleanPrefix = prefix.trim();
  if (!cleanPrefix) return baseName;

  const endsWithJoiner = /[\s\-_\/\\|]$/.test(prefix);
  const sep = endsWithJoiner ? (prefix.endsWith(' ') ? ' ' : '') : autoSpace ? ' ' : '';
  const fullPrefix = prefix.endsWith(' ') ? prefix : `${cleanPrefix}${sep}`;

  if (baseName.startsWith(fullPrefix)) {
    return baseName;
  }
  return `${fullPrefix}${baseName}`;
}

export function formatAffixedName(
  baseName: string,
  prefix = '',
  suffix = '',
  autoSpace = true
): string {
  let result = formatPrefixWithBase(prefix, baseName, autoSpace);
  const cleanSuffix = suffix.trim();
  if (!cleanSuffix) return result;

  const startsWithJoiner = /^[\s\-_\/\\|]/.test(suffix);
  const sep = startsWithJoiner ? (suffix.startsWith(' ') ? ' ' : '') : autoSpace ? ' ' : '';
  const fullSuffix = suffix.startsWith(' ') ? suffix : `${sep}${cleanSuffix}`;

  if (result.endsWith(fullSuffix)) {
    return result;
  }
  result = `${result}${fullSuffix}`;
  return result;
}

export function formatFullNameWithAffixes(
  fullName: string,
  subfamily: string,
  prefix = '',
  suffix = '',
  autoSpace = true
): string {
  const cleanSub = subfamily.trim();
  if (
    cleanSub &&
    cleanSub.toLowerCase() !== 'regular' &&
    fullName.toLowerCase().endsWith(` ${cleanSub.toLowerCase()}`)
  ) {
    const familyPart = fullName.slice(0, fullName.length - cleanSub.length - 1);
    return `${formatAffixedName(familyPart, prefix, suffix, autoSpace)} ${cleanSub}`;
  }
  return formatAffixedName(fullName, prefix, suffix, autoSpace);
}

export function makePostScriptSafeName(
  prefix: string,
  originalPs: string,
  suffix = ''
): string {
  const asciiPrefix = transliterateToAscii(prefix)
    .replace(/[^A-Za-z0-9\-_]/g, '')
    .slice(0, 14);
  const asciiSuffix = transliterateToAscii(suffix)
    .replace(/[^A-Za-z0-9\-_]/g, '')
    .slice(0, 14);

  let combined = originalPs.replace(/[^A-Za-z0-9\-_]/g, '') || 'Font';

  if (
    asciiPrefix &&
    !combined.startsWith(`${asciiPrefix}-`) &&
    !combined.startsWith(`${asciiPrefix}_`)
  ) {
    combined = `${asciiPrefix}-${combined}`;
  }

  if (
    asciiSuffix &&
    !combined.endsWith(`-${asciiSuffix}`) &&
    !combined.endsWith(`_${asciiSuffix}`)
  ) {
    combined = `${combined}-${asciiSuffix}`;
  }

  return combined.slice(0, 63);
}

function decodeUtf16BE(bytes: Uint8Array): string {
  let result = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const codeUnit = (bytes[i] << 8) | bytes[i + 1];
    result += String.fromCharCode(codeUnit);
  }
  return result;
}

function encodeUtf16BE(str: string): Uint8Array {
  const out = new Uint8Array(str.length * 2);
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    out[i * 2] = (code >> 8) & 0xff;
    out[i * 2 + 1] = code & 0xff;
  }
  return out;
}

function decodeMacRoman(bytes: Uint8Array): string {
  let result = '';
  for (let i = 0; i < bytes.length; i++) {
    result += String.fromCharCode(bytes[i]);
  }
  return result;
}

function encodeMacRomanSafe(str: string): Uint8Array {
  const ascii = transliterateToAscii(str) || 'Font';
  const out = new Uint8Array(ascii.length);
  for (let i = 0; i < ascii.length; i++) {
    const code = ascii.charCodeAt(i);
    out[i] = code >= 0x20 && code <= 0x7e ? code : 0x5f;
  }
  return out;
}

function computeTableChecksum(data: Uint8Array): number {
  let sum = 0;
  const len = data.length;
  for (let i = 0; i < len; i += 4) {
    const b0 = data[i] ?? 0;
    const b1 = i + 1 < len ? data[i + 1] : 0;
    const b2 = i + 2 < len ? data[i + 2] : 0;
    const b3 = i + 3 < len ? data[i + 3] : 0;
    const word = ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
    sum = (sum + word) >>> 0;
  }
  return sum >>> 0;
}

function readTag(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3]
  );
}

function writeTag(bytes: Uint8Array, offset: number, tag: string): void {
  for (let i = 0; i < 4; i++) {
    bytes[offset + i] = tag.charCodeAt(i) & 0xff;
  }
}

function parseSfntTables(buffer: ArrayBuffer): {
  sfntVersion: number;
  flavor: 'ttf' | 'otf' | 'unknown';
  tables: SfntTableEntry[];
} | null {
  if (buffer.byteLength < 12) return null;
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  const sfntVersion = view.getUint32(0, false);
  let flavor: 'ttf' | 'otf' | 'unknown' = 'unknown';

  if (sfntVersion === 0x00010000 || sfntVersion === 0x74727565) {
    flavor = 'ttf';
  } else if (sfntVersion === 0x4f54544f) {
    // 'OTTO'
    flavor = 'otf';
  } else {
    return null;
  }

  const numTables = view.getUint16(4, false);
  if (numTables === 0 || 12 + numTables * 16 > buffer.byteLength) {
    return null;
  }

  const tables: SfntTableEntry[] = [];
  for (let i = 0; i < numTables; i++) {
    const recOffset = 12 + i * 16;
    const tag = readTag(bytes, recOffset);
    const checkSum = view.getUint32(recOffset + 4, false);
    const offset = view.getUint32(recOffset + 8, false);
    const length = view.getUint32(recOffset + 12, false);

    if (offset + length > buffer.byteLength) {
      return null;
    }

    tables.push({
      tag,
      checkSum,
      offset,
      length,
      data: bytes.slice(offset, offset + length),
    });
  }

  return { sfntVersion, flavor, tables };
}

function parseNameTable(data: Uint8Array): {
  format: number;
  records: RawNameRecord[];
  langTags: RawLangTagRecord[];
} | null {
  if (data.byteLength < 6) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

  const format = view.getUint16(0, false);
  const count = view.getUint16(2, false);
  const stringOffset = view.getUint16(4, false);

  const recordsEnd = 6 + count * 12;
  if (recordsEnd > data.byteLength || stringOffset > data.byteLength) {
    return null;
  }

  const records: RawNameRecord[] = [];
  for (let i = 0; i < count; i++) {
    const pos = 6 + i * 12;
    const platformID = view.getUint16(pos, false);
    const encodingID = view.getUint16(pos + 2, false);
    const languageID = view.getUint16(pos + 4, false);
    const nameID = view.getUint16(pos + 6, false);
    const length = view.getUint16(pos + 8, false);
    const offset = view.getUint16(pos + 10, false);

    const start = stringOffset + offset;
    const end = Math.min(start + length, data.byteLength);
    const bytes = start <= end ? data.slice(start, end) : new Uint8Array(0);

    records.push({ platformID, encodingID, languageID, nameID, bytes });
  }

  const langTags: RawLangTagRecord[] = [];
  if (format === 1 && recordsEnd + 2 <= data.byteLength) {
    const langTagCount = view.getUint16(recordsEnd, false);
    for (let i = 0; i < langTagCount; i++) {
      const pos = recordsEnd + 2 + i * 4;
      if (pos + 4 > data.byteLength) break;
      const length = view.getUint16(pos, false);
      const offset = view.getUint16(pos + 2, false);
      const start = stringOffset + offset;
      const end = Math.min(start + length, data.byteLength);
      langTags.push({
        bytes: start <= end ? data.slice(start, end) : new Uint8Array(0),
      });
    }
  }

  return { format: format === 1 ? 1 : 0, records, langTags };
}

function decodeRecordText(rec: RawNameRecord): string | null {
  if (rec.platformID === 3 || rec.platformID === 0) {
    return decodeUtf16BE(rec.bytes);
  }
  if (rec.platformID === 1 && rec.encodingID === 0) {
    return decodeMacRoman(rec.bytes);
  }
  return null;
}

function pickBestName(records: RawNameRecord[], nameID: number): string {
  const matches = records.filter((r) => r.nameID === nameID);
  if (matches.length === 0) return '';

  // Priority: Windows English (3, *, 0x0409) -> Windows Persian (3, *, 0x0429) -> Any Windows -> Unicode -> Mac
  const prioritized = [
    matches.find((r) => r.platformID === 3 && r.languageID === 0x0409),
    matches.find((r) => r.platformID === 3 && r.languageID === 0x0429),
    matches.find((r) => r.platformID === 3),
    matches.find((r) => r.platformID === 0),
    matches.find((r) => r.platformID === 1 && r.encodingID === 0),
  ].filter(Boolean) as RawNameRecord[];

  for (const candidate of prioritized) {
    const decoded = decodeRecordText(candidate);
    if (decoded && decoded.trim().length > 0) {
      return decoded.trim();
    }
  }
  return '';
}

/**
 * Inspects a real TTF/OTF ArrayBuffer and extracts its OpenType `name` table metadata
 * without touching glyph or shaping tables.
 */
export function parseSfntNames(buffer: ArrayBuffer): SfntNameMetadata | null {
  const parsed = parseSfntTables(buffer);
  if (!parsed) return null;

  const nameTable = parsed.tables.find((t) => t.tag === 'name');
  if (!nameTable) return null;

  const parsedName = parseNameTable(nameTable.data);
  if (!parsedName) return null;

  const hasGsub = parsed.tables.some((t) => t.tag === 'GSUB');
  const hasGpos = parsed.tables.some((t) => t.tag === 'GPOS');

  return {
    familyName: pickBestName(parsedName.records, 1),
    subfamilyName: pickBestName(parsedName.records, 2) || 'Regular',
    uniqueId: pickBestName(parsedName.records, 3),
    fullName: pickBestName(parsedName.records, 4),
    version: pickBestName(parsedName.records, 5),
    postScriptName: pickBestName(parsedName.records, 6),
    preferredFamily: pickBestName(parsedName.records, 16),
    preferredSubfamily: pickBestName(parsedName.records, 17),
    wwsFamily: pickBestName(parsedName.records, 21),
    isPatchable: true,
    sfntFlavor: parsed.flavor,
    tableCount: parsed.tables.length,
    hasGsub,
    hasGpos,
  };
}

function buildNameTableBytes(
  format: number,
  records: RawNameRecord[],
  langTags: RawLangTagRecord[]
): Uint8Array {
  // OpenType spec requires NameRecords sorted by (platformID, encodingID, languageID, nameID)
  const sorted = [...records].sort((a, b) => {
    if (a.platformID !== b.platformID) return a.platformID - b.platformID;
    if (a.encodingID !== b.encodingID) return a.encodingID - b.encodingID;
    if (a.languageID !== b.languageID) return a.languageID - b.languageID;
    return a.nameID - b.nameID;
  });

  // Pool strings (deduplicate identical byte sequences)
  const stringChunks: Uint8Array[] = [];
  const poolIndex = new Map<string, { offset: number; length: number }>();
  let currentStrOffset = 0;

  const internBytes = (bytes: Uint8Array): { offset: number; length: number } => {
    // Key via hex/base string for small font name strings
    let key = '';
    for (let i = 0; i < bytes.length; i++) {
      key += String.fromCharCode(bytes[i]);
    }
    const existing = poolIndex.get(key);
    if (existing) return existing;

    const entry = { offset: currentStrOffset, length: bytes.length };
    poolIndex.set(key, entry);
    stringChunks.push(bytes);
    currentStrOffset += bytes.length;
    return entry;
  };

  const recordEntries = sorted.map((rec) => ({
    rec,
    span: internBytes(rec.bytes),
  }));

  const langTagEntries =
    format === 1
      ? langTags.map((lt) => ({
          span: internBytes(lt.bytes),
        }))
      : [];

  const headerSize =
    6 +
    recordEntries.length * 12 +
    (format === 1 ? 2 + langTagEntries.length * 4 : 0);

  const totalSize = headerSize + currentStrOffset;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);

  view.setUint16(0, format, false);
  view.setUint16(2, recordEntries.length, false);
  view.setUint16(4, headerSize, false);

  let pos = 6;
  for (const { rec, span } of recordEntries) {
    view.setUint16(pos, rec.platformID, false);
    view.setUint16(pos + 2, rec.encodingID, false);
    view.setUint16(pos + 4, rec.languageID, false);
    view.setUint16(pos + 6, rec.nameID, false);
    view.setUint16(pos + 8, span.length, false);
    view.setUint16(pos + 10, span.offset, false);
    pos += 12;
  }

  if (format === 1) {
    view.setUint16(pos, langTagEntries.length, false);
    pos += 2;
    for (const { span } of langTagEntries) {
      view.setUint16(pos, span.length, false);
      view.setUint16(pos + 2, span.offset, false);
      pos += 4;
    }
  }

  let writePos = headerSize;
  for (const chunk of stringChunks) {
    out.set(chunk, writePos);
    writePos += chunk.length;
  }

  return out;
}

/**
 * Losslessly patches ONLY the OpenType `name` table inside a `.ttf` or `.otf` font
 * so software like Photoshop, Illustrator, InDesign, Figma, and Windows/macOS display
 * and search the font by the chosen prefix and/or suffix — while keeping all Persian
 * GSUB/GPOS shaping tables untouched and preserving the exact original file name on export.
 *
 * Also updates nameID 3 (Unique ID), nameID 6 (PostScript Name), and nameID 16
 * (Typographic Family) so Adobe CoolType never hides the tagged font due to duplicate IDs.
 */
export function patchSfntDisplayPrefix(
  buffer: ArrayBuffer,
  prefix: string,
  options: PrefixExportOptions,
  suffix = ''
): {
  patchedBuffer: ArrayBuffer;
  verifiedMeta: SfntNameMetadata | null;
} {
  const cleanPrefix = prefix.trim();
  const cleanSuffix = suffix.trim();
  if (!cleanPrefix && !cleanSuffix) {
    return {
      patchedBuffer: buffer.slice(0),
      verifiedMeta: parseSfntNames(buffer),
    };
  }

  const parsed = parseSfntTables(buffer);
  if (!parsed) {
    throw new Error('فایل فونت ساختار معتبر TrueType یا OpenType ندارد.');
  }

  const nameTableIndex = parsed.tables.findIndex((t) => t.tag === 'name');
  if (nameTableIndex === -1) {
    throw new Error('جدول نام (name table) در این فایل فونت یافت نشد.');
  }

  const parsedName = parseNameTable(parsed.tables[nameTableIndex].data);
  if (!parsedName) {
    throw new Error('خطا در خواندن جدول نام فونت.');
  }

  const subfamily =
    pickBestName(parsedName.records, 17) ||
    pickBestName(parsedName.records, 2) ||
    'Regular';

  const FAMILY_NAME_IDS = new Set([1, 16, 21]);
  const updatedRecords: RawNameRecord[] = parsedName.records.map((rec) => {
    const isFamily = FAMILY_NAME_IDS.has(rec.nameID);
    const isFull = rec.nameID === 4;
    const isUnique = rec.nameID === 3;
    const isPs = options.patchPostScript && rec.nameID === 6;

    if (!isFamily && !isFull && !isUnique && !isPs) {
      return rec;
    }

    const originalText = decodeRecordText(rec);
    if (!originalText) {
      return rec;
    }

    let newText = originalText;
    if (isPs) {
      newText = makePostScriptSafeName(prefix, originalText, suffix);
    } else if (isUnique) {
      newText = formatAffixedName(originalText, prefix, suffix, options.autoSpace);
    } else if (isFull) {
      newText = formatFullNameWithAffixes(
        originalText,
        subfamily,
        prefix,
        suffix,
        options.autoSpace
      );
    } else if (isFamily) {
      newText = formatAffixedName(originalText, prefix, suffix, options.autoSpace);
    }

    if (rec.platformID === 3 || rec.platformID === 0) {
      return { ...rec, bytes: encodeUtf16BE(newText) };
    }
    if (rec.platformID === 1 && rec.encodingID === 0) {
      return { ...rec, bytes: encodeMacRomanSafe(newText) };
    }
    return rec;
  });

  const baseFamily =
    pickBestName(parsedName.records, 16) ||
    pickBestName(parsedName.records, 1) ||
    'Font';
  const affixedFamily = formatAffixedName(baseFamily, prefix, suffix, options.autoSpace);

  // Ensure Windows Unicode (platformID 3, encodingID 1, languageID 0x0409) exists for IDs 1, 4, and 16
  // Adobe Photoshop prioritizes nameID 16 (Typographic Family) for display & search.
  const ensureWinRecord = (nameID: number, text: string) => {
    const exists = updatedRecords.some(
      (r) => r.platformID === 3 && r.languageID === 0x0409 && r.nameID === nameID
    );
    if (!exists) {
      updatedRecords.push({
        platformID: 3,
        encodingID: 1,
        languageID: 0x0409,
        nameID,
        bytes: encodeUtf16BE(text),
      });
    }
  };

  ensureWinRecord(1, affixedFamily);
  ensureWinRecord(
    4,
    subfamily.toLowerCase() === 'regular' ? affixedFamily : `${affixedFamily} ${subfamily}`
  );
  ensureWinRecord(16, affixedFamily);

  const newNameData = buildNameTableBytes(
    parsedName.format,
    updatedRecords,
    parsedName.langTags
  );

  // Clone tables and replace ONLY `name`
  const nextTables: SfntTableEntry[] = parsed.tables.map((t, idx) => {
    if (idx === nameTableIndex) {
      return {
        ...t,
        data: newNameData,
        length: newNameData.byteLength,
      };
    }
    return {
      ...t,
      data: t.data.slice(0),
    };
  });

  // Zero out head.checkSumAdjustment (bytes 8..11) before checksum calculation
  const headTable = nextTables.find((t) => t.tag === 'head');
  if (headTable && headTable.data.byteLength >= 12) {
    headTable.data[8] = 0;
    headTable.data[9] = 0;
    headTable.data[10] = 0;
    headTable.data[11] = 0;
  }

  // Sort table directory records by ASCII tag ascending (OpenType spec requirement)
  nextTables.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));

  const numTables = nextTables.length;
  const headerLen = 12 + numTables * 16;

  // Compute 4-byte aligned offsets and total size
  let cursor = headerLen;
  for (const t of nextTables) {
    t.offset = cursor;
    t.length = t.data.byteLength;
    t.checkSum = computeTableChecksum(t.data);
    cursor += (t.length + 3) & ~3;
  }

  const outBytes = new Uint8Array(cursor);
  const outView = new DataView(outBytes.buffer);

  // Write SFNT Offset Table
  const maxPow2 = 1 << Math.floor(Math.log2(numTables));
  const searchRange = maxPow2 * 16;
  const entrySelector = Math.floor(Math.log2(numTables));
  const rangeShift = numTables * 16 - searchRange;

  outView.setUint32(0, parsed.sfntVersion, false);
  outView.setUint16(4, numTables, false);
  outView.setUint16(6, searchRange, false);
  outView.setUint16(8, entrySelector, false);
  outView.setUint16(10, rangeShift, false);

  // Write Table Directory & Table Data
  for (let i = 0; i < numTables; i++) {
    const t = nextTables[i];
    const recPos = 12 + i * 16;
    writeTag(outBytes, recPos, t.tag);
    outView.setUint32(recPos + 4, t.checkSum, false);
    outView.setUint32(recPos + 8, t.offset, false);
    outView.setUint32(recPos + 12, t.length, false);
    outBytes.set(t.data, t.offset);
  }

  // Write final head.checkSumAdjustment
  if (headTable && headTable.length >= 12) {
    const wholeChecksum = computeTableChecksum(outBytes);
    const checkSumAdjustment = (0xb1b0afba - wholeChecksum) >>> 0;
    outView.setUint32(headTable.offset + 8, checkSumAdjustment, false);
  }

  const patchedBuffer = outBytes.buffer;
  return {
    patchedBuffer,
    verifiedMeta: parseSfntNames(patchedBuffer),
  };
}
