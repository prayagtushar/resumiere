use base64::Engine;
use regex::Regex;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::io::Read;
use std::path::Path;
use std::sync::LazyLock;
use tauri::{AppHandle, Runtime};
use tauri_plugin_dialog::DialogExt;

const MAX_IMPORT_BYTES: u64 = 20 * 1024 * 1024;
/// Per part of a Word file, unzipped.
const MAX_PART_BYTES: u64 = 20 * 1024 * 1024;
/// Labels replaced by their address, so a small file can't grow into a huge text.
const MAX_LINKS: usize = 500;

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum ImportFile {
    Pdf { name: String, base64: String },
    Docx { name: String, text: String },
    Json { name: String, text: String },
}

/// A tag, or the text up to the next one.
static TOKEN: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"<[^<>]*>|[^<]+").unwrap());
static ATTR: LazyLock<Regex> = LazyLock::new(|| Regex::new(r#"([\w:]+)="([^"]*)""#).unwrap());
static ENTITY: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"&#(x?)([0-9a-fA-F]+);").unwrap());

/// Ends a line in capitals that isn't one of the document's headings. The parser
/// (importer.ts, NOT_HEADING) would otherwise take a job title in capitals for one.
const NOT_HEADING: char = '\u{2060}';

fn unescape(s: &str) -> String {
    let s = ENTITY.replace_all(s, |c: &regex::Captures| {
        u32::from_str_radix(&c[2], if c[1].is_empty() { 10 } else { 16 })
            .ok()
            .and_then(char::from_u32)
            .map(String::from)
            .unwrap_or_default()
    });
    s.replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&amp;", "&")
}

fn attr(tag: &str, name: &str) -> Option<String> {
    ATTR.captures_iter(tag)
        .find(|c| &c[1] == name)
        .map(|c| unescape(&c[2]))
}

/// What styles.xml says about each paragraph style.
#[derive(Default)]
struct Styles {
    /// Heading level from 1, by style id. The id is translated ("Titre1"); the name never is.
    headings: HashMap<String, u8>,
    bullets: HashSet<String>,
}

fn read_styles(xml: &str) -> Styles {
    let mut out = Styles::default();
    for block in xml.split("<w:style ").skip(1) {
        let block = block.split("</w:style>").next().unwrap_or("");
        let Some(id) = attr(block.split('>').next().unwrap_or(""), "w:styleId") else {
            continue;
        };
        let name = block
            .split("<w:name ")
            .nth(1)
            .and_then(|t| attr(t.split('>').next().unwrap_or(""), "w:val"))
            .unwrap_or_default()
            .to_lowercase();
        if let Some(n) = name
            .strip_prefix("heading ")
            .and_then(|n| n.parse::<u8>().ok())
        {
            out.headings.insert(id, n);
        } else if block.contains("<w:numPr>")
            || name.starts_with("list bullet")
            || name.starts_with("list number")
        {
            out.bullets.insert(id);
        }
    }
    out
}

#[derive(Default, Clone)]
struct Para {
    text: String,
    bullet: bool,
    level: Option<u8>,
}

/// Words that only stand for an address (importer.ts, LINK_LABEL, has the same list).
static LINK_LABEL: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)^(?:(?:my|view|visit|personal|project|live|source) )?(?:linked ?in|github|gitlab|behance|dribbble|portfolio|web ?site|web ?page|home ?page|site|web|blog|demo|code|repo(?:sitory)?|source|case study|app store|play store|docs|paper|slides|video|link|preprint|pdf|e-?mail)(?: (?:profile|page|link|site|repo|code|demo|me))?$").unwrap()
});
/// The person's own page: its last part is their handle.
static PROFILE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)^https?://(?:[\w-]+\.)?(?:linkedin\.com/in|github\.com|gitlab\.com)/([^/?#]+)/?(?:[?#].*)?$").unwrap()
});

/// A link that reads "LinkedIn", "Code" or the person's handle keeps its address only
/// outside the text. `before` is the text in front: inside a sentence the word stays.
fn link_text(before: &str, label: &str, target: Option<&String>) -> Option<String> {
    let url = target.filter(|t| t.len() <= 2048)?;
    let address = match url.strip_prefix("mailto:") {
        Some(to) => to.split('?').next().unwrap_or(to),
        None if url.starts_with("http") => url,
        None => return None,
    };
    let last = before.split_whitespace().last().unwrap_or("");
    if before.ends_with(' ') && !last.is_empty() && last.chars().all(char::is_lowercase) {
        return None;
    }
    let label = label.trim();
    let handle = PROFILE
        .captures(url)
        .is_some_and(|c| c[1].eq_ignore_ascii_case(label.trim_start_matches(['@', '/'])));
    (handle || LINK_LABEL.is_match(label)).then(|| address.to_string())
}

/// One part of the document (the body, or a page header) as paragraphs in reading order.
fn paragraphs(xml: &str, styles: &Styles, links: &HashMap<String, String>) -> Vec<Para> {
    let mut out: Vec<Para> = Vec::new();
    // Tables nest, and a text box puts paragraphs inside a paragraph.
    let mut open: Vec<Para> = Vec::new();
    let mut rows: Vec<Vec<Vec<Para>>> = Vec::new();
    let mut link: Option<(usize, String)> = None;
    let mut in_text = false;
    // Word stores a text box twice, the second time for old versions.
    let mut fallback = 0;
    let mut replaced = 0;
    for token in TOKEN.find_iter(xml).map(|m| m.as_str()) {
        if !token.starts_with('<') {
            if in_text && fallback == 0 {
                if let Some(p) = open.last_mut() {
                    p.text.push_str(&unescape(token));
                }
            }
            continue;
        }
        let name = token
            .trim_start_matches(['<', '/'])
            .split([' ', '>', '/', '\n', '\t', '\r'])
            .next()
            .unwrap_or("");
        let (closes, empty) = (token.starts_with("</"), token.ends_with("/>"));
        if name == "mc:Fallback" && !empty {
            fallback += if closes { -1 } else { 1 };
            continue;
        }
        if fallback > 0 {
            continue;
        }
        match (name, closes) {
            ("w:p", false) if !empty => open.push(Para::default()),
            ("w:p", false) => {}
            ("w:p", true) => {
                if let Some(mut p) = open.pop() {
                    p.text = p.text.trim().to_string();
                    match rows.last_mut().and_then(|r| r.last_mut()) {
                        Some(cell) => cell.push(p),
                        None => out.push(p),
                    }
                }
            }
            ("w:t", _) => in_text = !closes && !empty,
            // No resume nests tables this deep; a file made to stall the import might.
            ("w:tr", false) if rows.len() >= 32 => return out,
            ("w:tr", false) => rows.push(Vec::new()),
            ("w:tc", false) => {
                if let Some(r) = rows.last_mut() {
                    r.push(Vec::new());
                }
            }
            ("w:tr", true) => {
                let done = rows.pop().map(join_row).unwrap_or_default();
                match rows.last_mut().and_then(|r| r.last_mut()) {
                    Some(cell) => cell.extend(done),
                    None => out.extend(done),
                }
            }
            ("w:hyperlink", false) => {
                let target = attr(token, "r:id").unwrap_or_default();
                link = open.last().map(|p| (p.text.len(), target));
            }
            ("w:hyperlink", true) => {
                if let (Some((from, id)), Some(p)) = (link.take(), open.last_mut()) {
                    let url = p
                        .text
                        .split_at_checked(from)
                        .and_then(|(before, label)| link_text(before, label, links.get(&id)));
                    if let Some(url) = url.filter(|_| replaced < MAX_LINKS) {
                        replaced += 1;
                        p.text.truncate(from);
                        p.text.push_str(&url);
                    }
                }
            }
            (_, false) => {
                let Some(p) = open.last_mut() else { continue };
                match name {
                    "w:tab" if empty && attr(token, "w:val").is_none() => p.text.push('\t'),
                    "w:br" | "w:cr" => p.text.push('\n'),
                    "w:noBreakHyphen" => p.text.push('-'),
                    "w:numId" => p.bullet = attr(token, "w:val").as_deref() != Some("0"),
                    "w:outlineLvl" => {
                        p.level = attr(token, "w:val")
                            .and_then(|v| v.parse::<u8>().ok())
                            .filter(|n| *n < 9)
                            .map(|n| n + 1)
                    }
                    "w:pStyle" => {
                        let id = attr(token, "w:val").unwrap_or_default();
                        p.level = styles.headings.get(&id).copied();
                        p.bullet = styles.bullets.contains(&id) || id.starts_with("ListBullet");
                    }
                    _ => {}
                }
            }
            _ => {}
        }
    }
    out
}

/// A table row as lines. Narrow cells beside a longer one (dates, places) share its
/// lines, set apart by a tab; cells that are columns of the page follow one another.
fn join_row(cells: Vec<Vec<Para>>) -> Vec<Para> {
    let cells: Vec<Vec<Para>> = cells
        .into_iter()
        .map(|c| c.into_iter().filter(|p| !p.text.is_empty()).collect())
        .filter(|c: &Vec<Para>| !c.is_empty())
        .collect();
    let tall = cells
        .iter()
        .filter(|c| c.len() > 2 || c.iter().any(|p| p.bullet))
        .count();
    if cells.len() < 2 || tall > 1 || cells.iter().any(|c| c[0].level.is_some()) {
        return cells.into_iter().flatten().collect();
    }
    let height = cells.iter().map(Vec::len).max().unwrap_or(0);
    (0..height)
        .map(|i| {
            let line: Vec<&Para> = cells.iter().filter_map(|c| c.get(i)).collect();
            Para {
                text: line
                    .iter()
                    .map(|p| p.text.as_str())
                    .collect::<Vec<_>>()
                    .join("\t"),
                bullet: line.len() == 1 && line[0].bullet,
                level: None,
            }
        })
        .collect()
}

pub fn docx_text(bytes: &[u8]) -> Result<String, String> {
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes))
        .map_err(|_| "This isn't a valid .docx file.".to_string())?;
    let mut part = |name: &str| -> Option<String> {
        let mut xml = String::new();
        zip.by_name(name)
            .ok()?
            .take(MAX_PART_BYTES)
            .read_to_string(&mut xml)
            .ok()?;
        Some(xml)
    };
    let body =
        part("word/document.xml").ok_or_else(|| "This .docx has no document body.".to_string())?;
    let styles = part("word/styles.xml")
        .map(|x| read_styles(&x))
        .unwrap_or_default();
    let mut links = |name: &str| -> HashMap<String, String> {
        part(&format!("word/_rels/{name}.xml.rels"))
            .unwrap_or_default()
            .split("<Relationship ")
            .skip(1)
            .filter_map(|r| Some((attr(r, "Id")?, attr(r, "Target")?)))
            .collect()
    };
    let body_links = links("document");
    let header_links: Vec<_> = (1..=3).map(|n| links(&format!("header{n}"))).collect();
    let main = paragraphs(&body, &styles, &body_links);

    // Templates often keep the name and contact details in the page header.
    let mut all: Vec<Para> = Vec::new();
    let mut known: HashSet<String> = main.iter().map(|p| p.text.clone()).collect();
    for (i, l) in header_links.iter().enumerate() {
        let Some(xml) = part(&format!("word/header{}.xml", i + 1)) else {
            continue;
        };
        for p in paragraphs(&xml, &styles, l) {
            if p.text.chars().any(char::is_alphabetic) && known.insert(p.text.clone()) {
                all.push(p);
            }
        }
    }
    all.extend(main);

    // Sections are the highest heading level used more than once: a single "Heading 1"
    // is the name, and the level below the sections is the jobs.
    let section = (1..=9u8).find(|n| {
        all.iter()
            .filter(|p| p.level == Some(*n) && !p.text.is_empty())
            .count()
            > 1
    });
    let mut out = String::new();
    for p in &all {
        let heading = section.is_some() && p.level == section && p.text.chars().count() <= 40;
        if heading {
            out.push_str(&p.text.to_uppercase());
        } else {
            if p.bullet && p.level.is_none() && !p.text.is_empty() {
                out.push_str("• ");
            }
            out.push_str(&p.text);
            let shouts = p.text.chars().any(char::is_alphabetic) && p.text == p.text.to_uppercase();
            if section.is_some() && shouts {
                out.push(NOT_HEADING);
            }
        }
        out.push('\n');
    }
    Ok(out)
}

pub fn read_import(path: &Path) -> Result<ImportFile, String> {
    let size = std::fs::metadata(path).map_err(|e| e.to_string())?.len();
    if size > MAX_IMPORT_BYTES {
        return Err("That file is too large to be a resume.".into());
    }
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    let bytes = std::fs::read(path).map_err(|e| e.to_string())?;
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .as_deref()
    {
        Some("pdf") if bytes.starts_with(b"%PDF") => Ok(ImportFile::Pdf {
            name,
            base64: base64::engine::general_purpose::STANDARD.encode(bytes),
        }),
        Some("json") => Ok(ImportFile::Json {
            name,
            text: String::from_utf8(bytes).map_err(|_| "That file isn't text.".to_string())?,
        }),
        Some("docx") => Ok(ImportFile::Docx {
            name,
            text: docx_text(&bytes)?,
        }),
        _ => Err("Choose a PDF, Word (.docx) or JSON Resume file.".into()),
    }
}

#[tauri::command]
pub async fn pick_import_file<R: Runtime>(app: AppHandle<R>) -> Result<Option<ImportFile>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("Import a resume")
        .add_filter(
            "Resume (PDF, Word or JSON Resume)",
            &["pdf", "docx", "json"],
        )
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok());
    picked.map(|p| read_import(&p)).transpose()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn docx(body: &str) -> Vec<u8> {
        let mut buf = std::io::Cursor::new(Vec::new());
        let mut z = zip::ZipWriter::new(&mut buf);
        z.start_file(
            "word/document.xml",
            zip::write::SimpleFileOptions::default(),
        )
        .unwrap();
        z.write_all(format!(r#"<w:document><w:body>{body}</w:body></w:document>"#).as_bytes())
            .unwrap();
        z.finish().unwrap();
        buf.into_inner()
    }

    #[test]
    fn extracts_paragraphs_runs_and_entities() {
        let b = docx(
            r#"<w:p><w:r><w:t>Jane </w:t></w:r><w:r><w:t xml:space="preserve">Doe</w:t></w:r></w:p><w:p><w:r><w:t>R&amp;D &lt;lead&gt;</w:t><w:tab/><w:t>2020</w:t></w:r></w:p>"#,
        );
        assert_eq!(docx_text(&b).unwrap(), "Jane Doe\nR&D <lead>\t2020\n");
    }

    #[test]
    fn marks_list_paragraphs_as_bullets() {
        let b = docx(
            r#"<w:p><w:r><w:t>Engineer</w:t></w:r></w:p><w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Shipped it</w:t></w:r></w:p><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Skills</w:t></w:r></w:p>"#,
        );
        assert_eq!(docx_text(&b).unwrap(), "Engineer\n• Shipped it\nSkills\n");
    }

    fn package(parts: &[(&str, &str)]) -> Vec<u8> {
        let mut buf = std::io::Cursor::new(Vec::new());
        let mut z = zip::ZipWriter::new(&mut buf);
        for (name, xml) in parts {
            z.start_file(*name, zip::write::SimpleFileOptions::default())
                .unwrap();
            z.write_all(xml.as_bytes()).unwrap();
        }
        z.finish().unwrap();
        buf.into_inner()
    }
    fn p(text: &str) -> String {
        format!("<w:p><w:r><w:t>{text}</w:t></w:r></w:p>")
    }
    fn styled(style: &str, text: &str) -> String {
        format!(
            r#"<w:p><w:pPr><w:pStyle w:val="{style}"/></w:pPr><w:r><w:t>{text}</w:t></w:r></w:p>"#
        )
    }

    #[test]
    fn reads_a_word_template() {
        let styles = r#"<w:styles><w:style w:type="paragraph" w:styleId="Titre1"><w:name w:val="heading 1"/></w:style><w:style w:type="paragraph" w:styleId="Titre2"><w:name w:val="heading 2"/></w:style><w:style w:type="paragraph" w:styleId="Puce"><w:name w:val="List Bullet"/></w:style></w:styles>"#;
        let body = [
            styled("Titre1", "Where I&#8217;ve worked"),
            styled("Titre2", "CHARGE NURSE"),
            format!(
                "<w:tbl><w:tr><w:tc>{}</w:tc><w:tc>{}</w:tc></w:tr></w:tbl>",
                p("City Hospital"),
                p("2020 – 2024")
            ),
            styled("Puce", "Led 14 nurses"),
            styled("Titre1", "School"),
        ]
        .concat();
        let bytes = package(&[
            (
                "word/document.xml",
                &format!("<w:document><w:body>{body}</w:body></w:document>"),
            ),
            ("word/styles.xml", styles),
            (
                "word/header1.xml",
                &format!(
                    r#"<w:hdr>{}<w:p><w:hyperlink r:id="rId7"><w:r><w:t>LinkedIn</w:t></w:r></w:hyperlink></w:p></w:hdr>"#,
                    p("Maria Lopez")
                ),
            ),
            (
                "word/_rels/header1.xml.rels",
                r#"<Relationships><Relationship Id="rId7" Target="https://linkedin.com/in/maria"/></Relationships>"#,
            ),
        ]);
        assert_eq!(
            docx_text(&bytes).unwrap(),
            "Maria Lopez\nhttps://linkedin.com/in/maria\nWHERE I’VE WORKED\nCHARGE NURSE\u{2060}\nCity Hospital\t2020 – 2024\n• Led 14 nurses\nSCHOOL\n"
        );
    }

    #[test]
    fn reads_text_boxes_once_and_page_columns_in_turn() {
        let boxed = format!(
            "<w:p><w:r><mc:AlternateContent><mc:Choice><w:txbxContent>{0}</w:txbxContent></mc:Choice><mc:Fallback><w:txbxContent>{0}</w:txbxContent></mc:Fallback></mc:AlternateContent></w:r><w:r><w:t>After</w:t></w:r></w:p>",
            p("In the box")
        );
        assert_eq!(docx_text(&docx(&boxed)).unwrap(), "In the box\nAfter\n");
        let column = |a: &str| (1..=3).map(|i| p(&format!("{a}{i}"))).collect::<String>();
        let table = format!(
            "<w:tbl><w:tr><w:tc>{}</w:tc><w:tc>{}</w:tc></w:tr></w:tbl>",
            column("L"),
            column("R")
        );
        assert_eq!(
            docx_text(&docx(&table)).unwrap(),
            "L1\nL2\nL3\nR1\nR2\nR3\n"
        );
    }

    /// Resumes converted by macOS's textutil. The .txt beside each is parsed by import.outside.test.ts.
    /// After a deliberate change, run with RB_UPDATE=1 to rewrite them.
    #[test]
    fn reads_word_files_from_another_writer() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/import");
        let mut seen = 0;
        for f in std::fs::read_dir(&dir).unwrap().flatten().map(|f| f.path()) {
            if f.extension().is_some_and(|e| e == "docx") {
                let text = docx_text(&std::fs::read(&f).unwrap()).unwrap();
                if std::env::var_os("RB_UPDATE").is_some() {
                    std::fs::write(f.with_extension("txt"), &text).unwrap();
                }
                assert_eq!(
                    text,
                    std::fs::read_to_string(f.with_extension("txt")).unwrap(),
                    "{}",
                    f.display()
                );
                seen += 1;
            }
        }
        assert_eq!(seen, 7);
    }

    #[test]
    fn only_link_labels_become_addresses() {
        let to =
            |before: &str, label: &str, url: &str| link_text(before, label, Some(&url.to_string()));
        let site = "https://example.com/a";
        assert_eq!(to("Leeds | ", "Portfolio", site).as_deref(), Some(site));
        assert_eq!(
            to("", "Email", "mailto:a@example.com?subject=Hi").as_deref(),
            Some("a@example.com")
        );
        assert_eq!(
            to("", "@owenc", "https://github.com/owenc").as_deref(),
            Some("https://github.com/owenc")
        );
        // A title that holds such a word, and one in a sentence, keep their text.
        assert_eq!(to("", "Website Redesign", site), None);
        assert_eq!(to("Rebuilt the ", "docs", site), None);
        assert_eq!(
            to("", "redesign", "https://github.com/owenc/redesign"),
            None
        );
        assert_eq!(to("", "Link", "javascript:alert(1)"), None);
        assert_eq!(
            to("", "Link", &format!("https://{}", "a".repeat(5000))),
            None
        );
    }

    #[test]
    fn broken_markup_does_not_stall() {
        let started = std::time::Instant::now();
        let none = HashMap::new();
        paragraphs(&"<".repeat(3_000_000), &Styles::default(), &none);
        paragraphs(
            &"<w:p><w:tr><w:tc>".repeat(100_000),
            &Styles::default(),
            &none,
        );
        assert!(started.elapsed().as_secs() < 10);
    }

    #[test]
    fn rejects_non_docx() {
        assert!(docx_text(b"not a zip").is_err());
    }
}
