use super::{
    attr, letters, lines, paragraphs, unescape, windows_letter, Styles, MAX_LINES, MAX_PART_BYTES,
    MAX_TEXT, TOKEN,
};
use regex::Regex;
use std::borrow::Cow;
use std::collections::HashMap;
use std::io::{Cursor, Read};
use std::path::Path;
use std::sync::LazyLock;

mod rtf;
mod word;

#[cfg(all(test, not(mac)))]
mod tests;

/// Reads the other word processors' files by their contents, whatever their names.
pub(super) fn converted(_path: &Path, bytes: &[u8]) -> Option<(String, Vec<String>)> {
    let text = if bytes.starts_with(br"{\rtf") {
        rtf::text(bytes)?
    } else if bytes.starts_with(b"\xd0\xcf\x11\xe0") {
        word::text(bytes)?
    } else if bytes.starts_with(b"PK") {
        odt(bytes)?
    } else {
        return web_page(bytes);
    };
    (!text.trim().is_empty() && text.len() <= MAX_TEXT).then_some((text, Vec::new()))
}

/// Feeds a web page saved as Word to the same reader as the Mac's conversions.
fn web_page(bytes: &[u8]) -> Option<(String, Vec<String>)> {
    static START: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(r"(?is)^(?:<\?xml\b.*?\?>\s*)?(?:<!doctype\s+html\b[^>]*>|<html(?:\s[^>]*)?>)")
            .unwrap()
    });
    static CAPITALS: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"</?[a-z]*[A-Z][a-zA-Z0-9]*").unwrap());
    let source = match std::str::from_utf8(bytes) {
        Ok(s) => Cow::Borrowed(s),
        Err(_) => Cow::Owned(letters(bytes)),
    };
    let source = source.trim_start_matches('\u{feff}').trim();
    let start = START.find(source)?;
    // Limit the markup too, since even an empty paragraph takes space.
    if !source.ends_with('>') || source.matches('<').nth(MAX_LINES * 4).is_some() {
        return None;
    }
    // The shared reader expects a lowercase HTML opening tag and lowercase element names.
    let html = format!("<html>{}", &source[start.end()..]);
    let html = CAPITALS.replace_all(&html, |c: &regex::Captures| c[0].to_ascii_lowercase());
    let all = paragraphs(&html, &Styles::default(), &HashMap::new());
    all.iter().any(|p| !p.text.is_empty()).then(|| lines(&all))
}

/// Reads only the two parts of an OpenDocument file needed for its text.
fn odt(bytes: &[u8]) -> Option<String> {
    const MIME: &str = "application/vnd.oasis.opendocument.text";
    let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).ok()?;
    let mut mime = String::new();
    zip.by_name("mimetype")
        .ok()?
        .take(MIME.len() as u64 + 1)
        .read_to_string(&mut mime)
        .ok()?;
    if mime != MIME {
        return None;
    }
    let part = zip.by_name("content.xml").ok()?;
    let size = part.size();
    if size >= MAX_PART_BYTES {
        return None;
    }
    let mut xml = String::new();
    // A zip can lie about the size, so measure what comes out as well.
    if part.take(size + 1).read_to_string(&mut xml).ok()? as u64 != size {
        return None;
    }
    odt_text(&xml)
}

/// Reads headings and paragraphs, including spaces and list marks stored separately.
fn odt_text(xml: &str) -> Option<String> {
    let mut text = String::new();
    let mut open = Vec::new();
    let mut lists = 0usize;
    let mut paragraph = false;
    for token in TOKEN.find_iter(xml).map(|m| m.as_str()) {
        if text.len() > MAX_TEXT {
            return None;
        }
        if !token.starts_with('<') {
            if paragraph {
                if token.len() > MAX_TEXT {
                    return None;
                }
                text.push_str(&unescape(token));
            }
            continue;
        }
        if token.starts_with("<?") || token.starts_with("<!") {
            continue;
        }
        let name = token
            .trim_start_matches(['<', '/'])
            .split([' ', '>', '/', '\n', '\t', '\r'])
            .next()?;
        let closes = token.starts_with("</");
        let empty = token.ends_with("/>");
        if closes {
            if open.pop()? != name {
                return None;
            }
        } else if !empty {
            if open.len() >= 512 {
                return None;
            }
            open.push(name);
        }
        match (name, closes) {
            ("text:list-item", false) if !empty => lists += 1,
            ("text:list-item", true) => lists -= 1,
            ("text:p" | "text:h", false) if !empty => {
                paragraph = true;
                if lists > 0 {
                    text.push_str("• ");
                }
            }
            ("text:p" | "text:h", _) => {
                paragraph = false;
                text.push('\n');
            }
            ("text:tab", false) if paragraph => text.push('\t'),
            ("text:line-break", false) if paragraph => text.push('\n'),
            ("text:s", false) if paragraph => {
                let n = attr(token, "text:c")
                    .as_deref()
                    .unwrap_or("1")
                    .parse()
                    .ok()?;
                if n > MAX_TEXT - text.len() {
                    return None;
                }
                text.extend(std::iter::repeat(' ').take(n));
            }
            _ => {}
        }
    }
    open.is_empty().then_some(text)
}
