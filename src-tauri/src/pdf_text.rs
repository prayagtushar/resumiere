//! Many fonts (Lato, Source Sans) draw "-", U+2010 and U+2011 with one glyph, and
//! the PDF writer records that glyph as U+2010 or U+2011. Copied or parsed text then
//! has a special hyphen: "555‑0142", "on‑call", which phone parsers and keyword
//! searches miss. This rewrites those text maps to a plain "-".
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
static CHAR_HY: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(<[0-9A-Fa-f]+>\s*)<20(?:10|11)>").unwrap());
static RANGE_HY: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"<([0-9A-Fa-f]+)>(\s*)<([0-9A-Fa-f]+)>(\s*)<20(?:10|11)>").unwrap()
});
static STARTXREF: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"startxref\s+(\d+)\s*%%EOF\s*$").unwrap());

fn fix_cmap(cmap: &[u8]) -> Option<Vec<u8>> {
    if !cmap.windows(9).any(|w| w == b"begincmap") {
        return None;
    }
    let out = BFCHAR.replace_all(cmap, |c: &regex::bytes::Captures| {
        let body = CHAR_HY.replace_all(&c[1], &b"${1}<002D>"[..]);
        [&b"beginbfchar"[..], &body, b"endbfchar"].concat()
    });
    // A range starting at U+2010 would shift its neighbours; only single-code ranges change.
    let out = BFRANGE.replace_all(&out, |c: &regex::bytes::Captures| {
        let body = RANGE_HY.replace_all(&c[1], |r: &regex::bytes::Captures| {
            if r[1].eq_ignore_ascii_case(&r[3]) {
                [
                    &b"<"[..],
                    &r[1],
                    b">",
                    &r[2],
                    b"<",
                    &r[3],
                    b">",
                    &r[4],
                    b"<002D>",
                ]
                .concat()
            } else {
                r[0].to_vec()
            }
        });
        [&b"beginbfrange"[..], &body, b"endbfrange"].concat()
    });
    (out.as_ref() != cmap).then(|| out.into_owned())
}

fn trailer_key(dict: &[u8], key: &str) -> Option<String> {
    let re = Regex::new(&format!(r"/{key}\s*(\d+\s+\d+\s+R|\d+|\[[^\]]*\])")).ok()?;
    re.captures(dict)
        .map(|c| String::from_utf8_lossy(&c[1]).into_owned())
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
    }

    #[test]
    fn leaves_unexpected_files_alone() {
        assert_eq!(plain_hyphens(b"not a pdf".to_vec()), b"not a pdf");
    }
}
