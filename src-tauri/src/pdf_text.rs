//! Many fonts (Lato, Source Sans) draw "-", U+2010 and U+2011 with one glyph, and
//! the PDF writer records that glyph as U+2010 or U+2011. Copied or parsed text then
//! has a special hyphen: "555‑0142", "on‑call", which phone parsers and keyword
//! searches miss. This rewrites those text maps to a plain "-".
//!
//! Source Sans also shares its Greek glyphs with IPA letters, so "αβγιυφχ" would
//! copy as "ɑꞵɣɩʊɸꭓ" and "Δ" as the increment sign. A resume never means the IPA
//! letters, so those read back as Greek.
//!
//! The fix is a standard incremental update: corrected copies of the affected text
//! maps and a small xref section are appended; the original bytes stay as they are.

use flate2::read::ZlibDecoder;
use regex::bytes::Regex;
use std::io::Read;
use std::sync::LazyLock;

const MAX_CMAP: usize = 256 * 1024;

static STREAM: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?s)(\d+) (\d+) obj\s*<<(.{0,400}?)>>\s*stream\r?\n").unwrap());
static LENGTH: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"/Length (\d+)(\s+\d+\s+R)?").unwrap());
static BFCHAR: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?s)beginbfchar(.*?)endbfchar").unwrap());
static BFRANGE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?s)beginbfrange(.*?)endbfrange").unwrap());
/// Text-map targets that are never what a resume means, and what they should read as.
const FIXES: [(&str, &str); 12] = [
    ("2010", "002D"),
    ("2011", "002D"),
    ("0251", "03B1"),
    ("A7B5", "03B2"),
    ("0263", "03B3"),
    ("0269", "03B9"),
    ("028A", "03C5"),
    ("0278", "03C6"),
    ("AB53", "03C7"),
    ("2206", "0394"),
    // "ffi" and "ffl" come out as the sign for "ff" and a letter, and nobody finds "Office" that way.
    ("FB000069", "006600660069"),
    ("FB00006C", "00660066006C"),
];
static HEX: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"<([0-9A-Fa-f]+)>").unwrap());

fn fixed(code: &[u8]) -> &'static [u8] {
    FIXES
        .iter()
        .find(|(from, _)| from.as_bytes().eq_ignore_ascii_case(code))
        .map(|(_, to)| to.as_bytes())
        .unwrap_or(b"FFFD")
}
static STARTXREF: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"startxref\s+(\d+)\s*%%EOF\s*$").unwrap());

/// Rewrites the destination of each entry, one entry per line as PDF writers emit
/// them. Only the destination slot changes: a glyph code that happens to equal a
/// target is left alone.
fn fix_entries(body: &[u8], codes_before_target: usize) -> Vec<u8> {
    let mut out = Vec::with_capacity(body.len());
    for line in body.split_inclusive(|&b| b == b'\n') {
        let hex: Vec<_> = HEX.captures_iter(line).collect();
        let target = (hex.len() == codes_before_target + 1 && !line.contains(&b'['))
            .then(|| &hex[codes_before_target])
            // A range starting at a target would shift its neighbours; only single-code ranges change.
            .filter(|_| codes_before_target < 2 || hex[0][1].eq_ignore_ascii_case(&hex[1][1]))
            .filter(|h| {
                FIXES
                    .iter()
                    .any(|(from, _)| from.as_bytes().eq_ignore_ascii_case(&h[1]))
            });
        match target {
            Some(h) => {
                let m = h.get(1).unwrap();
                out.extend_from_slice(&line[..m.start()]);
                out.extend_from_slice(fixed(m.as_bytes()));
                out.extend_from_slice(&line[m.end()..]);
            }
            None => out.extend_from_slice(line),
        }
    }
    out
}

fn fix_cmap(cmap: &[u8]) -> Option<Vec<u8>> {
    if !cmap.windows(9).any(|w| w == b"begincmap") {
        return None;
    }
    let out = BFCHAR.replace_all(cmap, |c: &regex::bytes::Captures| {
        [&b"beginbfchar"[..], &fix_entries(&c[1], 1), b"endbfchar"].concat()
    });
    let out = BFRANGE.replace_all(&out, |c: &regex::bytes::Captures| {
        [&b"beginbfrange"[..], &fix_entries(&c[1], 2), b"endbfrange"].concat()
    });
    (out.as_ref() != cmap).then(|| out.into_owned())
}

fn trailer_key(dict: &[u8], key: &str) -> Option<String> {
    let re = Regex::new(&format!(r"/{key}\s*(\d+\s+\d+\s+R|\d+|\[[^\]]*\])")).ok()?;
    re.captures(dict)
        .map(|c| String::from_utf8_lossy(&c[1]).into_owned())
}

/// How many times this app itself has added to the end of a PDF: once, or never.
pub fn additions(pdf: &[u8]) -> usize {
    static OURS: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"<< /Type /XRef /Size \d+ /W \[1 4 2\] /Index \[").unwrap());
    OURS.find_iter(pdf).count()
}

/// Returns the PDF with plain hyphens in its text layer, or the input unchanged
/// when nothing needs fixing or the file is not in the expected shape.
pub fn plain_hyphens(pdf: Vec<u8>) -> Vec<u8> {
    let mut fixed: Vec<(u32, u32, Vec<u8>)> = Vec::new();
    for c in STREAM.captures_iter(&pdf) {
        let dict = &c[3];
        if !dict.windows(12).any(|w| w == b"/FlateDecode")
            || dict.windows(12).any(|w| w == b"/DecodeParms")
        {
            continue;
        }
        let Some(len) = LENGTH.captures(dict) else {
            continue;
        };
        if len.get(2).is_some() {
            continue;
        }
        let Ok(len) = std::str::from_utf8(&len[1]).unwrap_or("").parse::<usize>() else {
            continue;
        };
        let start = c.get(0).unwrap().end();
        let Some(data) = start.checked_add(len).and_then(|end| pdf.get(start..end)) else {
            continue;
        };
        // Text maps are a few KB; fonts and images are skipped without inflating them.
        if len > MAX_CMAP {
            continue;
        }
        let mut cmap = Vec::new();
        match ZlibDecoder::new(data)
            .take(MAX_CMAP as u64 + 1)
            .read_to_end(&mut cmap)
        {
            Ok(n) if n <= MAX_CMAP => {}
            _ => continue,
        }
        if let Some(new) = fix_cmap(&cmap) {
            let (Ok(num), Ok(generation)) = (
                std::str::from_utf8(&c[1]).unwrap_or("").parse(),
                std::str::from_utf8(&c[2]).unwrap_or("").parse(),
            ) else {
                continue;
            };
            fixed.push((num, generation, new));
        }
    }
    if fixed.is_empty() {
        return pdf;
    }
    let Some(prev) = STARTXREF
        .captures(&pdf)
        .and_then(|c| std::str::from_utf8(&c[1]).ok()?.parse::<usize>().ok())
    else {
        return pdf;
    };
    // The previous trailer: a classic "trailer << >>" or the dictionary of an xref stream.
    let tail = &pdf[prev.min(pdf.len())..];
    let dict_end = tail
        .windows(6)
        .position(|w| w == b"stream")
        .or_else(|| tail.windows(9).position(|w| w == b"startxref"))
        .unwrap_or(tail.len());
    let dict = &tail[..dict_end];
    let (Some(size), Some(root)) = (trailer_key(dict, "Size"), trailer_key(dict, "Root")) else {
        return pdf;
    };
    let extra: String = ["Info", "ID"]
        .iter()
        .filter_map(|k| trailer_key(dict, k).map(|v| format!(" /{k} {v}")))
        .collect();
    let xref_stream = dict.windows(5).any(|w| w == b"/XRef");

    let mut out = pdf;
    if !out.ends_with(b"\n") {
        out.push(b'\n');
    }
    fixed.sort_by_key(|f| f.0);
    let mut offsets = Vec::new();
    for (num, generation, cmap) in &fixed {
        offsets.push(out.len());
        out.extend_from_slice(
            format!(
                "{num} {generation} obj\n<< /Length {} >>\nstream\n",
                cmap.len()
            )
            .as_bytes(),
        );
        out.extend_from_slice(cmap);
        out.extend_from_slice(b"\nendstream\nendobj\n");
    }
    let xref = out.len();
    if xref_stream {
        // An update must use the same kind of xref as the file; Preview rejects a
        // classic table that points back to an xref stream.
        let Ok(this) = size.parse::<u32>() else {
            return out;
        };
        let mut rows = Vec::new();
        let mut index = String::new();
        for ((num, generation, _), off) in fixed.iter().zip(&offsets) {
            rows.push(1u8);
            rows.extend_from_slice(&(*off as u32).to_be_bytes());
            rows.extend_from_slice(&(*generation as u16).to_be_bytes());
            index.push_str(&format!("{num} 1 "));
        }
        rows.push(1);
        rows.extend_from_slice(&(xref as u32).to_be_bytes());
        rows.extend_from_slice(&0u16.to_be_bytes());
        index.push_str(&format!("{this} 1"));
        out.extend_from_slice(
            format!(
                "{this} 0 obj\n<< /Type /XRef /Size {} /W [1 4 2] /Index [{index}] /Root {root} /Prev {prev}{extra} /Length {} >>\nstream\n",
                this + 1,
                rows.len()
            )
            .as_bytes(),
        );
        out.extend_from_slice(&rows);
        out.extend_from_slice(
            format!("\nendstream\nendobj\nstartxref\n{xref}\n%%EOF\n").as_bytes(),
        );
        return out;
    }
    out.extend_from_slice(b"xref\n");
    for ((num, generation, _), off) in fixed.iter().zip(&offsets) {
        out.extend_from_slice(format!("{num} 1\n{off:010} {generation:05} n \n").as_bytes());
    }
    out.extend_from_slice(
        format!("trailer\n<< /Size {size} /Root {root} /Prev {prev}{extra} >>\nstartxref\n{xref}\n%%EOF\n").as_bytes(),
    );
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rewrites_single_hyphen_codes_only() {
        let cmap = b"begincmap\n2 beginbfchar\n<0010> <2010>\n<0011> <0041>\nendbfchar\n2 beginbfrange\n<0020> <0020> <2011>\n<0030> <0032> <2010>\nendbfrange\nendcmap";
        let out = String::from_utf8(fix_cmap(cmap).unwrap()).unwrap();
        assert!(out.contains("<0010> <002D>"));
        assert!(out.contains("<0011> <0041>"));
        assert!(out.contains("<0020> <0020> <002D>"));
        assert!(out.contains("<0030> <0032> <2010>"));
        assert!(fix_cmap(b"begincmap <0010> <0041> endcmap").is_none());
        let greek = b"begincmap\n2 beginbfchar\n<0101> <0269>\n<0102> <ab53>\nendbfchar\n1 beginbfrange\n<0103> <0103> <2206>\nendbfrange\nendcmap";
        let out = String::from_utf8(fix_cmap(greek).unwrap()).unwrap();
        assert!(
            out.contains("<0101> <03B9>")
                && out.contains("<0102> <03C7>")
                && out.contains("<0103> <0103> <0394>")
        );
        // A glyph code equal to a target is a source, not text: it stays.
        let src = b"begincmap\n2 beginbfchar\n<0269> <0041>\n<0270> <2010>\nendbfchar\nendcmap";
        let out = String::from_utf8(fix_cmap(src).unwrap()).unwrap();
        assert!(
            out.contains("<0269> <0041>") && out.contains("<0270> <002D>"),
            "{out}"
        );
    }

    #[test]
    fn leaves_unexpected_files_alone() {
        assert_eq!(plain_hyphens(b"not a pdf".to_vec()), b"not a pdf");
    }
}
