use std::io::Read;

fn u16_at(d: &[u8], o: usize) -> Result<u16, String> {
    d.get(o..o + 2)
        .map(|b| u16::from_be_bytes([b[0], b[1]]))
        .ok_or_else(|| "font file is truncated".into())
}

fn u32_at(d: &[u8], o: usize) -> Result<u32, String> {
    d.get(o..o + 4)
        .map(|b| u32::from_be_bytes([b[0], b[1], b[2], b[3]]))
        .ok_or_else(|| "font file is truncated".into())
}

pub fn sfnt_ext(sfnt: &[u8]) -> &'static str {
    if sfnt.starts_with(b"OTTO") {
        "otf"
    } else {
        "ttf"
    }
}

fn build_sfnt(version: u32, mut tables: Vec<([u8; 4], Vec<u8>)>) -> Vec<u8> {
    tables.sort_by_key(|(tag, _)| *tag);
    let n = tables.len() as u16;
    let entry_selector = 15 - n.max(1).leading_zeros() as u16;
    let search_range = (1u16 << entry_selector) * 16;
    let mut out = Vec::new();
    out.extend_from_slice(&version.to_be_bytes());
    out.extend_from_slice(&n.to_be_bytes());
    out.extend_from_slice(&search_range.to_be_bytes());
    out.extend_from_slice(&entry_selector.to_be_bytes());
    out.extend_from_slice(&(n * 16 - search_range).to_be_bytes());
    let mut offset = 12 + 16 * tables.len();
    let mut body = Vec::new();
    for (tag, data) in &tables {
        let checksum = data
            .chunks(4)
            .map(|c| {
                let mut b = [0u8; 4];
                b[..c.len()].copy_from_slice(c);
                u32::from_be_bytes(b)
            })
            .fold(0u32, u32::wrapping_add);
        out.extend_from_slice(tag);
        out.extend_from_slice(&checksum.to_be_bytes());
        out.extend_from_slice(&(offset as u32).to_be_bytes());
        out.extend_from_slice(&(data.len() as u32).to_be_bytes());
        body.extend_from_slice(data);
        while body.len() % 4 != 0 {
            body.push(0);
        }
        offset = 12 + 16 * tables.len() + body.len();
    }
    out.extend_from_slice(&body);
    out
}

const MAX_TABLES: usize = 64;

fn extract_face(d: &[u8], dir: usize, budget: &mut usize) -> Result<Vec<u8>, String> {
    let version = u32_at(d, dir)?;
    let n = u16_at(d, dir + 4)? as usize;
    if n > MAX_TABLES {
        return Err("font has too many tables".into());
    }
    let mut tables = Vec::with_capacity(n);
    for i in 0..n {
        let rec = dir + 12 + i * 16;
        let tag: [u8; 4] = d
            .get(rec..rec + 4)
            .ok_or("font file is truncated")?
            .try_into()
            .unwrap();
        let off = u32_at(d, rec + 8)? as usize;
        let len = u32_at(d, rec + 12)? as usize;
        *budget = budget
            .checked_sub(len)
            .ok_or("font collection is too large")?;
        let end = off.checked_add(len).ok_or("font table is out of bounds")?;
        tables.push((
            tag,
            d.get(off..end)
                .ok_or("font table is out of bounds")?
                .to_vec(),
        ));
    }
    Ok(build_sfnt(version, tables))
}

const MAX_DECODED: usize = 64 * 1024 * 1024;

thread_local! {
    /// What runs now may panic without the app ending.
    static MAY_PANIC: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
}

/// A panic ends the app: going on with who knows what half done would be worse.
pub fn end_on_panic() {
    let say = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        if !MAY_PANIC.get() {
            say(info);
            std::process::abort();
        }
    }));
}

#[cfg(panic = "abort")]
compile_error!("a damaged web font would end the app: `or_none` needs a panic to unwind");

/// The WOFF2 reader panics on some damaged files. It holds nothing of ours, so there it is just a font that can't be read.
fn or_none<T>(work: impl FnOnce() -> Option<T> + std::panic::UnwindSafe) -> Option<T> {
    MAY_PANIC.set(true);
    let done = std::panic::catch_unwind(work);
    MAY_PANIC.set(false);
    done.ok().flatten()
}

fn decode_woff1(d: &[u8]) -> Result<Vec<u8>, String> {
    let mut total = 0usize;
    let flavor = u32_at(d, 4)?;
    let n = u16_at(d, 12)? as usize;
    let mut tables = Vec::with_capacity(n);
    for i in 0..n {
        let e = 44 + i * 20;
        let tag: [u8; 4] = d
            .get(e..e + 4)
            .ok_or("font file is truncated")?
            .try_into()
            .unwrap();
        let off = u32_at(d, e + 4)? as usize;
        let comp = u32_at(d, e + 8)? as usize;
        let orig = u32_at(d, e + 12)? as usize;
        let raw = d
            .get(off..off + comp)
            .ok_or("font table is out of bounds")?;
        total = total.saturating_add(orig);
        if total > MAX_DECODED {
            return Err("font is too large".into());
        }
        let data = if comp < orig {
            let mut out = Vec::new();
            flate2::read::ZlibDecoder::new(raw)
                .take(orig as u64 + 1)
                .read_to_end(&mut out)
                .map_err(|e| format!("bad WOFF data: {e}"))?;
            if out.len() != orig {
                return Err("bad WOFF data: table size doesn't match".into());
            }
            out
        } else {
            raw.to_vec()
        };
        tables.push((tag, data));
    }
    Ok(build_sfnt(flavor, tables))
}

pub fn faces(data: &[u8]) -> Result<Vec<Vec<u8>>, String> {
    match data.get(..4) {
        Some(b"ttcf") => {
            let count = u32_at(data, 8)? as usize;
            let mut budget = MAX_DECODED;
            (0..count.min(256))
                .map(|i| extract_face(data, u32_at(data, 12 + i * 4)? as usize, &mut budget))
                .collect()
        }
        Some(b"wOFF") => Ok(vec![decode_woff1(data)?]),
        Some(b"wOF2") => {
            if u32_at(data, 16)? as usize > MAX_DECODED {
                return Err("font is too large".into());
            }
            let ttf = or_none(|| woff2_patched::decode::convert_woff2_to_ttf(&mut &data[..]).ok())
                .ok_or("bad WOFF2 data")?;
            if ttf.starts_with(b"ttcf") {
                faces(&ttf)
            } else {
                Ok(vec![ttf])
            }
        }
        Some(&[0, 1, 0, 0]) | Some(b"OTTO") | Some(b"true") => Ok(vec![data.to_vec()]),
        _ => Err("not a TrueType, OpenType, collection or WOFF font".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_woff_tables_that_lie_about_their_size() {
        let mut d = b"wOFF\0\x01\0\0".to_vec();
        d.extend_from_slice(&[0; 4]);
        d.extend_from_slice(&1u16.to_be_bytes());
        d.resize(44, 0);
        d.extend_from_slice(b"glyf");
        d.extend_from_slice(&64u32.to_be_bytes());
        d.extend_from_slice(&8u32.to_be_bytes());
        d.extend_from_slice(&u32::MAX.to_be_bytes());
        d.extend_from_slice(&[0; 4]);
        d.resize(72, 0);
        assert!(decode_woff1(&d).unwrap_err().contains("too large"));
    }

    #[test]
    fn a_damaged_web_font_is_only_a_font_that_cannot_be_read() {
        let mut d = b"wOF2\0\x01\0\0".to_vec();
        d.resize(48, 0);
        // One table, "cmap", which is said to have ten bytes. There are none, and the reader panics.
        d[13] = 1;
        d.extend([0, 10, 6]);
        assert_eq!(faces(&d).unwrap_err(), "bad WOFF2 data");
    }

    fn family(sfnt: &[u8]) -> String {
        let f = ttf_parser::Face::parse(sfnt, 0).unwrap();
        f.names()
            .into_iter()
            .find(|n| n.name_id == 1 && n.is_unicode())
            .and_then(|n| n.to_string())
            .unwrap()
    }

    // With the fonts every Mac has.
    #[cfg(target_os = "macos")]
    #[test]
    fn splits_collections_into_loadable_faces() {
        let data = std::fs::read("/System/Library/Fonts/Avenir.ttc").unwrap();
        let faces = faces(&data).unwrap();
        assert!(faces.len() > 4, "Avenir has many faces");
        for f in &faces {
            assert!(family(f).starts_with("Avenir"));
        }
    }

    // With the fonts every Mac has.
    #[cfg(target_os = "macos")]
    #[test]
    fn round_trips_plain_fonts() {
        let data = std::fs::read("/System/Library/Fonts/Supplemental/Georgia.ttf").unwrap();
        let out = faces(&data).unwrap();
        assert_eq!(out.len(), 1);
        assert_eq!(family(&out[0]), "Georgia");
    }

    // With the fonts every Mac has.
    #[cfg(target_os = "macos")]
    #[test]
    fn decodes_woff1() {
        use std::io::Write;
        let ttf = std::fs::read("/System/Library/Fonts/Supplemental/Georgia.ttf").unwrap();
        let n = u16_at(&ttf, 4).unwrap() as usize;
        let mut dir = Vec::new();
        let mut body = Vec::new();
        let data_start = 44 + 20 * n;
        for i in 0..n {
            let rec = 12 + i * 16;
            let off = u32_at(&ttf, rec + 8).unwrap() as usize;
            let len = u32_at(&ttf, rec + 12).unwrap() as usize;
            let mut z = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::default());
            z.write_all(&ttf[off..off + len]).unwrap();
            let mut comp = z.finish().unwrap();
            if comp.len() >= len {
                comp = ttf[off..off + len].to_vec();
            }
            dir.extend_from_slice(&ttf[rec..rec + 4]);
            dir.extend_from_slice(&((data_start + body.len()) as u32).to_be_bytes());
            dir.extend_from_slice(&(comp.len() as u32).to_be_bytes());
            dir.extend_from_slice(&(len as u32).to_be_bytes());
            dir.extend_from_slice(&ttf[rec + 4..rec + 8]);
            body.extend_from_slice(&comp);
            while body.len() % 4 != 0 {
                body.push(0);
            }
        }
        let mut woff = b"wOFF".to_vec();
        woff.extend_from_slice(&ttf[0..4]);
        woff.extend_from_slice(&((data_start + body.len()) as u32).to_be_bytes());
        woff.extend_from_slice(&(n as u16).to_be_bytes());
        woff.extend_from_slice(&[0u8; 30]);
        woff.extend_from_slice(&dir);
        woff.extend_from_slice(&body);
        let out = faces(&woff).unwrap();
        assert_eq!(family(&out[0]), "Georgia");
    }

    #[test]
    fn rejects_non_fonts() {
        assert!(faces(b"hello world, not a font").is_err());
    }
}

#[cfg(test)]
mod web_font_files {
    #[test]
    #[ignore]
    fn web_fonts() {
        let dir = std::path::PathBuf::from(std::env::var("RB_WEBFONT_DIR").unwrap());
        let out = crate::test_dir().join(format!("rb-web-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&out);
        std::fs::create_dir_all(&out).unwrap();
        let files: Vec<_> = std::fs::read_dir(&dir)
            .unwrap()
            .flatten()
            .map(|e| e.path())
            .collect();
        let r = crate::fonts::import_into(&out, &files);
        let json = serde_json::to_string_pretty(&r).unwrap();
        println!("{json}");
        assert!(!r_installed_is_empty(&json), "nothing imported");
        println!("FONTS_DIR={}", out.display());
    }

    fn r_installed_is_empty(json: &str) -> bool {
        json.contains("\"installed\": []")
    }
}

#[cfg(test)]
mod limits {
    #[test]
    fn collection_over_budget_is_refused_before_copying() {
        let mut d = b"ttcf\0\x01\0\0\0\0\0\x03\0\0\0\x18\0\0\0\x18\0\0\0\x18".to_vec();
        d.extend_from_slice(&[0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]);
        d.extend_from_slice(b"glyf\0\0\0\0\0\0\0\0");
        let big = (super::MAX_DECODED / 2 + 1) as u32;
        d.extend_from_slice(&big.to_be_bytes());
        d.resize(48 + big as usize, 0);
        let off = 0u32.to_be_bytes();
        d[44..48].copy_from_slice(&off);
        assert!(super::faces(&d).unwrap_err().contains("too large"));
    }
}
