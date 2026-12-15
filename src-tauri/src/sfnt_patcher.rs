use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SfntNameMetadata {
    pub family_name: String,
    pub subfamily_name: String,
    pub unique_id: String,
    pub full_name: String,
    pub version: String,
    pub post_script_name: String,
    pub preferred_family: String,
    pub preferred_subfamily: String,
    pub wws_family: String,
    pub is_patchable: bool,
    pub sfnt_flavor: String,
    pub table_count: usize,
    pub has_gsub: bool,
    pub has_gpos: bool,
}

#[derive(Clone)]
struct TableEntry {
    tag: [u8; 4],
    data: Vec<u8>,
}

#[derive(Clone)]
struct NameRecord {
    platform_id: u16,
    encoding_id: u16,
    language_id: u16,
    name_id: u16,
    bytes: Vec<u8>,
}

fn read_u16_be(buf: &[u8], offset: usize) -> Option<u16> {
    let slice = buf.get(offset..offset + 2)?;
    Some(u16::from_be_bytes([slice[0], slice[1]]))
}

fn read_u32_be(buf: &[u8], offset: usize) -> Option<u32> {
    let slice = buf.get(offset..offset + 4)?;
    Some(u32::from_be_bytes([slice[0], slice[1], slice[2], slice[3]]))
}

fn compute_checksum(data: &[u8]) -> u32 {
    let mut sum: u32 = 0;
    let mut i = 0;
    while i < data.len() {
        let b0 = *data.get(i).unwrap_or(&0) as u32;
        let b1 = *data.get(i + 1).unwrap_or(&0) as u32;
        let b2 = *data.get(i + 2).unwrap_or(&0) as u32;
        let b3 = *data.get(i + 3).unwrap_or(&0) as u32;
        let word = (b0 << 24) | (b1 << 16) | (b2 << 8) | b3;
        sum = sum.wrapping_add(word);
        i += 4;
    }
    sum
}

fn decode_utf16_be(bytes: &[u8]) -> String {
    let mut units = Vec::with_capacity(bytes.len() / 2);
    let mut i = 0;
    while i + 1 < bytes.len() {
        units.push(u16::from_be_bytes([bytes[i], bytes[i + 1]]));
        i += 2;
    }
    String::from_utf16_lossy(&units)
}

fn encode_utf16_be(text: &str) -> Vec<u8> {
    let mut out = Vec::with_capacity(text.len() * 2);
    for unit in text.encode_utf16() {
        out.extend_from_slice(&unit.to_be_bytes());
    }
    out
}

fn transliterate_to_ascii(input: &str) -> String {
    let mut out = String::new();
    for ch in input.chars() {
        let mapped = match ch {
            'آ' => Some("A"),
            'ا' | 'أ' | 'ع' => Some("a"),
            'إ' => Some("e"),
            'ب' => Some("b"),
            'پ' => Some("p"),
            'ت' | 'ط' => Some("t"),
            'ث' | 'س' | 'ص' => Some("s"),
            'ج' => Some("j"),
            'چ' => Some("ch"),
            'ح' | 'ه' | 'ة' => Some("h"),
            'خ' => Some("kh"),
            'د' => Some("d"),
            'ذ' | 'ز' | 'ض' | 'ظ' => Some("z"),
            'ر' => Some("r"),
            'ژ' => Some("zh"),
            'ش' => Some("sh"),
            'غ' | 'ق' => Some("gh"),
            'ف' => Some("f"),
            'ک' | 'ك' => Some("k"),
            'گ' => Some("g"),
            'ل' => Some("l"),
            'م' => Some("m"),
            'ن' => Some("n"),
            'و' => Some("v"),
            'ی' | 'ي' | 'ئ' => Some("y"),
            '۰' | '٠' => Some("0"),
            '۱' | '١' => Some("1"),
            '۲' | '٢' => Some("2"),
            '۳' | '٣' => Some("3"),
            '۴' | '٤' => Some("4"),
            '۵' | '٥' => Some("5"),
            '۶' | '٦' => Some("6"),
            '۷' | '٧' => Some("7"),
            '۸' | '٨' => Some("8"),
            '۹' | '٩' => Some("9"),
            '★' | '☆' | '✦' => Some("Star"),
            '\u{200C}' => Some(""),
            _ => None,
        };
        if let Some(m) = mapped {
            out.push_str(m);
        } else if ch.is_ascii() && (ch as u32) >= 0x20 && (ch as u32) <= 0x7E {
            out.push(ch);
        }
    }
    out.trim().to_string()
}

fn encode_mac_roman_safe(text: &str) -> Vec<u8> {
    let ascii = transliterate_to_ascii(text);
    let src = if ascii.is_empty() { "Font" } else { &ascii };
    src.bytes()
        .map(|b| if (0x20..=0x7E).contains(&b) { b } else { b'_' })
        .collect()
}

pub fn format_prefix_with_base(prefix: &str, base: &str, auto_space: bool) -> String {
    let trimmed = prefix.trim();
    if trimmed.is_empty() {
        return base.to_string();
    }
    let ends_joiner = prefix.ends_with(' ')
        || prefix.ends_with('-')
        || prefix.ends_with('_')
        || prefix.ends_with('/')
        || prefix.ends_with('\\')
        || prefix.ends_with('|');

    let full_prefix = if prefix.ends_with(' ') {
        prefix.to_string()
    } else if !ends_joiner && auto_space {
        format!("{} ", trimmed)
    } else {
        trimmed.to_string()
    };

    if base.starts_with(&full_prefix) {
        base.to_string()
    } else {
        format!("{}{}", full_prefix, base)
    }
}

pub fn format_affixed_name(base: &str, prefix: &str, suffix: &str, auto_space: bool) -> String {
    let mut result = format_prefix_with_base(prefix, base, auto_space);
    let trimmed_suffix = suffix.trim();
    if trimmed_suffix.is_empty() {
        return result;
    }

    let starts_joiner = suffix.starts_with(' ')
        || suffix.starts_with('-')
        || suffix.starts_with('_')
        || suffix.starts_with('/')
        || suffix.starts_with('\\')
        || suffix.starts_with('|');

    let full_suffix = if suffix.starts_with(' ') {
        suffix.to_string()
    } else if !starts_joiner && auto_space {
        format!(" {}", trimmed_suffix)
    } else {
        trimmed_suffix.to_string()
    };

    if !result.ends_with(&full_suffix) {
        result.push_str(&full_suffix);
    }
    result
}

fn format_full_name_with_affixes(
    full_name: &str,
    subfamily: &str,
    prefix: &str,
    suffix: &str,
    auto_space: bool,
) -> String {
    let clean_sub = subfamily.trim();
    let lower_full = full_name.to_lowercase();
    let lower_tail = format!(" {}", clean_sub.to_lowercase());
    if !clean_sub.is_empty()
        && !clean_sub.eq_ignore_ascii_case("regular")
        && lower_full.ends_with(&lower_tail)
        && full_name.len() > clean_sub.len() + 1
    {
        let cut = full_name.len() - clean_sub.len() - 1;
        if full_name.is_char_boundary(cut) {
            let family_part = &full_name[..cut];
            return format!(
                "{} {}",
                format_affixed_name(family_part, prefix, suffix, auto_space),
                clean_sub
            );
        }
    }
    format_affixed_name(full_name, prefix, suffix, auto_space)
}

fn make_postscript_safe_name(prefix: &str, original_ps: &str, suffix: &str) -> String {
    let ascii_prefix: String = transliterate_to_ascii(prefix)
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(14)
        .collect();

    let ascii_suffix: String = transliterate_to_ascii(suffix)
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(14)
        .collect();

    let mut combined: String = original_ps
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();

    if combined.is_empty() {
        combined = "Font".to_string();
    }

    if !ascii_prefix.is_empty()
        && !combined.starts_with(&format!("{}-", ascii_prefix))
        && !combined.starts_with(&format!("{}_", ascii_prefix))
    {
        combined = format!("{}-{}", ascii_prefix, combined);
    }

    if !ascii_suffix.is_empty()
        && !combined.ends_with(&format!("-{}", ascii_suffix))
        && !combined.ends_with(&format!("_{}", ascii_suffix))
    {
        combined = format!("{}-{}", combined, ascii_suffix);
    }

    combined.chars().take(63).collect()
}

fn parse_tables(data: &[u8]) -> Option<(u32, &'static str, Vec<TableEntry>)> {
    if data.len() < 12 {
        return None;
    }
    let version = read_u32_be(data, 0)?;
    let flavor = match version {
        0x00010000 | 0x74727565 => "ttf",
        0x4F54544F => "otf",
        _ => return None,
    };

    let num_tables = read_u16_be(data, 4)? as usize;
    if num_tables == 0 || 12 + num_tables * 16 > data.len() {
        return None;
    }

    let mut tables = Vec::with_capacity(num_tables);
    for i in 0..num_tables {
        let pos = 12 + i * 16;
        let tag = [data[pos], data[pos + 1], data[pos + 2], data[pos + 3]];
        let offset = read_u32_be(data, pos + 8)? as usize;
        let length = read_u32_be(data, pos + 12)? as usize;
        let slice = data.get(offset..offset.checked_add(length)?)?;
        tables.push(TableEntry {
            tag,
            data: slice.to_vec(),
        });
    }
    Some((version, flavor, tables))
}

fn parse_name_table(data: &[u8]) -> Option<(u16, Vec<NameRecord>, Vec<Vec<u8>>)> {
    if data.len() < 6 {
        return None;
    }
    let format = read_u16_be(data, 0)?;
    let count = read_u16_be(data, 2)? as usize;
    let string_offset = read_u16_be(data, 4)? as usize;

    let records_end = 6 + count * 12;
    if records_end > data.len() || string_offset > data.len() {
        return None;
    }

    let mut records = Vec::with_capacity(count);
    for i in 0..count {
        let pos = 6 + i * 12;
        let platform_id = read_u16_be(data, pos)?;
        let encoding_id = read_u16_be(data, pos + 2)?;
        let language_id = read_u16_be(data, pos + 4)?;
        let name_id = read_u16_be(data, pos + 6)?;
        let length = read_u16_be(data, pos + 8)? as usize;
        let offset = read_u16_be(data, pos + 10)? as usize;

        let start = string_offset.saturating_add(offset);
        let end = start.saturating_add(length).min(data.len());
        let bytes = if start <= end {
            data[start..end].to_vec()
        } else {
            Vec::new()
        };

        records.push(NameRecord {
            platform_id,
            encoding_id,
            language_id,
            name_id,
            bytes,
        });
    }

    let mut lang_tags = Vec::new();
    if format == 1 && records_end + 2 <= data.len() {
        let lt_count = read_u16_be(data, records_end).unwrap_or(0) as usize;
        for i in 0..lt_count {
            let pos = records_end + 2 + i * 4;
            if pos + 4 > data.len() {
                break;
            }
            let length = read_u16_be(data, pos).unwrap_or(0) as usize;
            let offset = read_u16_be(data, pos + 2).unwrap_or(0) as usize;
            let start = string_offset.saturating_add(offset);
            let end = start.saturating_add(length).min(data.len());
            if start <= end {
                lang_tags.push(data[start..end].to_vec());
            } else {
                lang_tags.push(Vec::new());
            }
        }
    }

    Some((if format == 1 { 1 } else { 0 }, records, lang_tags))
}

fn decode_record(rec: &NameRecord) -> Option<String> {
    if rec.platform_id == 3 || rec.platform_id == 0 {
        Some(decode_utf16_be(&rec.bytes))
    } else if rec.platform_id == 1 && rec.encoding_id == 0 {
        Some(rec.bytes.iter().map(|&b| b as char).collect())
    } else {
        None
    }
}

fn pick_best_name(records: &[NameRecord], name_id: u16) -> String {
    let matches: Vec<&NameRecord> = records.iter().filter(|r| r.name_id == name_id).collect();
    let order = [
        matches.iter().find(|r| r.platform_id == 3 && r.language_id == 0x0409),
        matches.iter().find(|r| r.platform_id == 3 && r.language_id == 0x0429),
        matches.iter().find(|r| r.platform_id == 3),
        matches.iter().find(|r| r.platform_id == 0),
        matches.iter().find(|r| r.platform_id == 1 && r.encoding_id == 0),
    ];

    for cand in order.into_iter().flatten() {
        if let Some(s) = decode_record(cand) {
            let trimmed = s.trim();
            if !trimmed.is_empty() {
                return trimmed.to_string();
            }
        }
    }
    String::new()
}

pub fn parse_sfnt_names(data: &[u8]) -> Option<SfntNameMetadata> {
    let (_, flavor, tables) = parse_tables(data)?;
    let name_table = tables.iter().find(|t| &t.tag == b"name")?;
    let (_, records, _) = parse_name_table(&name_table.data)?;

    let has_gsub = tables.iter().any(|t| &t.tag == b"GSUB");
    let has_gpos = tables.iter().any(|t| &t.tag == b"GPOS");

    let subfamily = pick_best_name(&records, 2);

    Some(SfntNameMetadata {
        family_name: pick_best_name(&records, 1),
        subfamily_name: if subfamily.is_empty() {
            "Regular".to_string()
        } else {
            subfamily
        },
        unique_id: pick_best_name(&records, 3),
        full_name: pick_best_name(&records, 4),
        version: pick_best_name(&records, 5),
        post_script_name: pick_best_name(&records, 6),
        preferred_family: pick_best_name(&records, 16),
        preferred_subfamily: pick_best_name(&records, 17),
        wws_family: pick_best_name(&records, 21),
        is_patchable: true,
        sfnt_flavor: flavor.to_string(),
        table_count: tables.len(),
        has_gsub,
        has_gpos,
    })
}

fn build_name_table(format: u16, mut records: Vec<NameRecord>, lang_tags: Vec<Vec<u8>>) -> Vec<u8> {
    records.sort_by_key(|r| (r.platform_id, r.encoding_id, r.language_id, r.name_id));

    let mut pool: Vec<u8> = Vec::new();
    let mut index: HashMap<Vec<u8>, (u16, u16)> = HashMap::new();

    let mut intern = |bytes: &[u8]| -> (u16, u16) {
        if let Some(&span) = index.get(bytes) {
            return span;
        }
        let offset = pool.len() as u16;
        let len = bytes.len() as u16;
        pool.extend_from_slice(bytes);
        index.insert(bytes.to_vec(), (offset, len));
        (offset, len)
    };

    let rec_spans: Vec<(NameRecord, (u16, u16))> = records
        .into_iter()
        .map(|r| {
            let span = intern(&r.bytes);
            (r, span)
        })
        .collect();

    let lt_spans: Vec<(u16, u16)> = if format == 1 {
        lang_tags.iter().map(|b| intern(b)).collect()
    } else {
        Vec::new()
    };

    let header_size = 6
        + rec_spans.len() * 12
        + if format == 1 {
            2 + lt_spans.len() * 4
        } else {
            0
        };

    let mut out = Vec::with_capacity(header_size + pool.len());
    out.extend_from_slice(&format.to_be_bytes());
    out.extend_from_slice(&(rec_spans.len() as u16).to_be_bytes());
    out.extend_from_slice(&(header_size as u16).to_be_bytes());

    for (r, (offset, len)) in rec_spans {
        out.extend_from_slice(&r.platform_id.to_be_bytes());
        out.extend_from_slice(&r.encoding_id.to_be_bytes());
        out.extend_from_slice(&r.language_id.to_be_bytes());
        out.extend_from_slice(&r.name_id.to_be_bytes());
        out.extend_from_slice(&len.to_be_bytes());
        out.extend_from_slice(&offset.to_be_bytes());
    }

    if format == 1 {
        out.extend_from_slice(&(lt_spans.len() as u16).to_be_bytes());
        for (offset, len) in lt_spans {
            out.extend_from_slice(&len.to_be_bytes());
            out.extend_from_slice(&offset.to_be_bytes());
        }
    }

    out.extend_from_slice(&pool);
    out
}

pub fn patch_sfnt_affixes(
    data: &[u8],
    prefix: &str,
    suffix: &str,
    patch_postscript: bool,
    auto_space: bool,
) -> Result<(Vec<u8>, Option<SfntNameMetadata>), String> {
    if prefix.trim().is_empty() && suffix.trim().is_empty() {
        return Ok((data.to_vec(), parse_sfnt_names(data)));
    }

    let (sfnt_version, _, mut tables) =
        parse_tables(data).ok_or_else(|| "فایل فونت ساختار معتبر TTF/OTF ندارد.".to_string())?;

    let name_idx = tables
        .iter()
        .position(|t| &t.tag == b"name")
        .ok_or_else(|| "جدول name در فایل فونت یافت نشد.".to_string())?;

    let (format, records, lang_tags) = parse_name_table(&tables[name_idx].data)
        .ok_or_else(|| "خطا در خواندن جدول name فونت.".to_string())?;

    let pref_sub = pick_best_name(&records, 17);
    let base_sub = pick_best_name(&records, 2);
    let subfamily = if !pref_sub.is_empty() {
        pref_sub
    } else if !base_sub.is_empty() {
        base_sub
    } else {
        "Regular".to_string()
    };

    let mut updated_records: Vec<NameRecord> = records
        .iter()
        .map(|rec| {
            let is_family_id = matches!(rec.name_id, 1 | 16 | 21);
            let is_full_id = rec.name_id == 4;
            let is_unique_id = rec.name_id == 3;
            let is_ps_id = patch_postscript && rec.name_id == 6;

            if !is_family_id && !is_full_id && !is_unique_id && !is_ps_id {
                return rec.clone();
            }

            let Some(orig_text) = decode_record(rec) else {
                return rec.clone();
            };

            let next_text = if is_ps_id {
                make_postscript_safe_name(prefix, &orig_text, suffix)
            } else if is_unique_id {
                format_affixed_name(&orig_text, prefix, suffix, auto_space)
            } else if is_full_id {
                format_full_name_with_affixes(&orig_text, &subfamily, prefix, suffix, auto_space)
            } else {
                format_affixed_name(&orig_text, prefix, suffix, auto_space)
            };

            let bytes = if rec.platform_id == 3 || rec.platform_id == 0 {
                encode_utf16_be(&next_text)
            } else if rec.platform_id == 1 && rec.encoding_id == 0 {
                encode_mac_roman_safe(&next_text)
            } else {
                rec.bytes.clone()
            };

            NameRecord {
                platform_id: rec.platform_id,
                encoding_id: rec.encoding_id,
                language_id: rec.language_id,
                name_id: rec.name_id,
                bytes,
            }
        })
        .collect();

    let base_family_16 = pick_best_name(&records, 16);
    let base_family_1 = pick_best_name(&records, 1);
    let base_family = if !base_family_16.is_empty() {
        base_family_16
    } else if !base_family_1.is_empty() {
        base_family_1
    } else {
        "Font".to_string()
    };

    let affixed_family = format_affixed_name(&base_family, prefix, suffix, auto_space);
    let affixed_full = if subfamily.eq_ignore_ascii_case("regular") {
        affixed_family.clone()
    } else {
        format!("{} {}", affixed_family, subfamily)
    };

    // Ensure Windows Unicode (platform 3, lang 0x0409) exists for IDs 1, 4, and 16
    // Adobe Photoshop searches and groups primarily via nameID 16 & nameID 1.
    for (nid, text) in [(1u16, &affixed_family), (4u16, &affixed_full), (16u16, &affixed_family)] {
        if !updated_records
            .iter()
            .any(|r| r.platform_id == 3 && r.language_id == 0x0409 && r.name_id == nid)
        {
            updated_records.push(NameRecord {
                platform_id: 3,
                encoding_id: 1,
                language_id: 0x0409,
                name_id: nid,
                bytes: encode_utf16_be(text),
            });
        }
    }

    tables[name_idx].data = build_name_table(format, updated_records, lang_tags);

    // Zero head.checkSumAdjustment before computing checksums
    if let Some(head) = tables.iter_mut().find(|t| &t.tag == b"head") {
        if head.data.len() >= 12 {
            head.data[8] = 0;
            head.data[9] = 0;
            head.data[10] = 0;
            head.data[11] = 0;
        }
    }

    // OpenType spec requires table directory sorted by 4-byte tag ascending
    tables.sort_by_key(|t| t.tag);

    let num_tables = tables.len() as u16;
    let header_len = 12 + tables.len() * 16;

    let mut offsets = Vec::with_capacity(tables.len());
    let mut checksums = Vec::with_capacity(tables.len());
    let mut cursor = header_len;

    for t in &tables {
        offsets.push(cursor);
        checksums.push(compute_checksum(&t.data));
        cursor += (t.data.len() + 3) & !3;
    }

    let mut out = vec![0u8; cursor];
    let log2 = (num_tables as f64).log2().floor() as u16;
    let search_range = (1u16 << log2) * 16;
    let range_shift = num_tables * 16 - search_range;

    out[0..4].copy_from_slice(&sfnt_version.to_be_bytes());
    out[4..6].copy_from_slice(&num_tables.to_be_bytes());
    out[6..8].copy_from_slice(&search_range.to_be_bytes());
    out[8..10].copy_from_slice(&log2.to_be_bytes());
    out[10..12].copy_from_slice(&range_shift.to_be_bytes());

    let mut head_file_offset: Option<usize> = None;

    for (i, t) in tables.iter().enumerate() {
        let rec_pos = 12 + i * 16;
        out[rec_pos..rec_pos + 4].copy_from_slice(&t.tag);
        out[rec_pos + 4..rec_pos + 8].copy_from_slice(&checksums[i].to_be_bytes());
        out[rec_pos + 8..rec_pos + 12].copy_from_slice(&(offsets[i] as u32).to_be_bytes());
        out[rec_pos + 12..rec_pos + 16].copy_from_slice(&(t.data.len() as u32).to_be_bytes());

        out[offsets[i]..offsets[i] + t.data.len()].copy_from_slice(&t.data);
        if &t.tag == b"head" {
            head_file_offset = Some(offsets[i]);
        }
    }

    if let Some(h_off) = head_file_offset {
        if h_off + 12 <= out.len() {
            let whole = compute_checksum(&out);
            let adj = 0xB1B0AFBAu32.wrapping_sub(whole);
            out[h_off + 8..h_off + 12].copy_from_slice(&adj.to_be_bytes());
        }
    }

    let verified = parse_sfnt_names(&out);
    Ok((out, verified))
}
