use base64::Engine;
use regex::Regex;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::io::Read;
use std::path::Path;
#[cfg(mac)]
use std::path::PathBuf;
#[cfg(mac)]
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::LazyLock;
use tauri::{AppHandle, Runtime};
use tauri_plugin_dialog::DialogExt;

#[cfg(not(mac))]
mod portable;
#[cfg(not(mac))]
use portable::converted;

const MAX_IMPORT_BYTES: u64 = 20 * 1024 * 1024;
/// Per part of a Word file, unzipped.
const MAX_PART_BYTES: u64 = 20 * 1024 * 1024;
/// Of a file's text, more than any resume has.
const MAX_TEXT: usize = 2_000_000;
const MAX_LINES: usize = 20_000;
/// Labels replaced by their address, so a small file can't grow into a huge text.
const MAX_LINKS: usize = 500;

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum ImportFile {
    Pdf {
        name: String,
        base64: String,
    },
    /// A photo or a screenshot, for the Mac to read (ocr.rs).
    Image {
        name: String,
        base64: String,
    },
    Docx {
        name: String,
        text: String,
        /// How each line is set, for the parser to tell headings by (importer.ts, wordHeadings).
        #[serde(skip_serializing_if = "Vec::is_empty")]
        looks: Vec<String>,
    },
    Json {
        name: String,
        text: String,
    },
}

/// A tag, or the text up to the next one.
static TOKEN: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"<[^<>]*>|[^<]+").unwrap());
static ATTR: LazyLock<Regex> = LazyLock::new(|| Regex::new(r#"([\w:]+)="([^"]*)""#).unwrap());
static ENTITY: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"&#(x?)([0-9a-fA-F]+);").unwrap());

/// Ends a line in capitals that isn't one of the document's headings. The parser
/// (importer.ts, NOT_HEADING) would otherwise take a job title in capitals for one.
const NOT_HEADING: char = '\u{2060}';
/// Ends a line that is one (IS_HEADING there).
const IS_HEADING: char = '\u{2062}';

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
        .replace("&nbsp;", "\u{a0}")
        .replace("&amp;", "&")
}

fn attr(tag: &str, name: &str) -> Option<String> {
    ATTR.captures_iter(tag)
        .find(|c| &c[1] == name)
        .map(|c| unescape(&c[2]))
}

/// A name or a color out of the file, short enough to compare on every line.
fn mark(tag: &str, name: &str) -> String {
    attr(tag, name)
        .unwrap_or_default()
        .chars()
        .take(40)
        .collect()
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
    let mut based: Vec<(String, String)> = Vec::new();
    let val = |block: &str, tag: &str| {
        let t = block.split(&format!("<{tag} ")).nth(1)?;
        attr(t.split('>').next().unwrap_or(""), "w:val")
    };
    for block in xml.split("<w:style ").skip(1) {
        let block = block.split("</w:style>").next().unwrap_or("");
        let Some(id) = attr(block.split('>').next().unwrap_or(""), "w:styleId") else {
            continue;
        };
        let name = val(block, "w:name").unwrap_or_default().to_lowercase();
        let level = name
            .strip_prefix("heading ")
            .map(str::to_string)
            .and_then(|n| n.parse::<u8>().ok())
            .or_else(|| {
                let n = val(block, "w:outlineLvl")?.parse::<u8>().ok()?;
                (n < 9).then_some(n + 1)
            });
        if let Some(n) = level {
            out.headings.insert(id, n);
        } else if block.contains("<w:numPr>")
            || name.starts_with("list bullet")
            || name.starts_with("list number")
        {
            out.bullets.insert(id);
        } else if let Some(from) = val(block, "w:basedOn") {
            based.push((id, from));
        }
    }
    // "Resume Section", made from "Heading 1". A few rounds, for one made from one made from it.
    for _ in 0..4 {
        for (id, from) in &based {
            if let Some(n) = out.headings.get(from).copied() {
                out.headings.insert(id.clone(), n);
            } else if out.bullets.contains(from) {
                out.bullets.insert(id.clone());
            }
        }
    }
    out
}

/// What the words of a run look like.
#[derive(Default, Clone, PartialEq)]
struct Run {
    size: u16,
    flags: u8,
    style: String,
}
const BOLD: u8 = 1;
const ITALIC: u8 = 2;
const CAPS: u8 = 4;
const UNDERLINED: u8 = 8;

#[derive(Default, Clone)]
struct Para {
    text: String,
    bullet: bool,
    level: Option<u8>,
    /// The paragraph's style, and its lines, color and side.
    style: String,
    frame: String,
    run: Option<Run>,
    /// Set in more than one way: "**Tools:** Excel".
    mixed: bool,
}

impl Para {
    /// Its size in half points, then what else sets it apart. Empty where that says nothing.
    fn look(&self) -> String {
        match &self.run {
            Some(r) if !self.mixed => {
                format!(
                    "{}|{}|{}|{}|{}",
                    r.size, self.style, self.frame, r.flags, r.style
                )
            }
            _ => String::new(),
        }
    }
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
/// Also reads the web pages macOS turns other files into, which have a few plain tags for the same.
fn paragraphs(xml: &str, styles: &Styles, links: &HashMap<String, String>) -> Vec<Para> {
    let mut out: Vec<Para> = Vec::new();
    // Tables nest, and a text box puts paragraphs inside a paragraph.
    let mut open: Vec<Para> = Vec::new();
    let mut rows: Vec<Vec<Vec<Para>>> = Vec::new();
    let mut link: Option<(usize, Option<String>)> = None;
    let html = xml.starts_with("<!DOCTYPE html") || xml.starts_with("<html");
    let mut in_text = html;
    let mut in_props = false;
    let mut run = Run::default();
    // Word stores a text box twice, the second time for old versions.
    let mut fallback = 0;
    let mut replaced = 0;
    for token in TOKEN.find_iter(xml).map(|m| m.as_str()) {
        if !token.starts_with('<') {
            if in_text && fallback == 0 {
                if let Some(p) = open.last_mut() {
                    p.text.push_str(&unescape(token));
                    if !token.trim().is_empty() {
                        match &p.run {
                            Some(r) => p.mixed |= *r != run,
                            None => p.run = Some(run.clone()),
                        }
                    }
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
            ("style", _) if html => in_text = closes,
            ("w:pPr", _) => in_props = !closes && !empty,
            ("w:r", false) => run = Run::default(),
            ("b" | "i" | "u", _) if html => {
                let flag = match name {
                    "b" => BOLD,
                    "i" => ITALIC,
                    _ => UNDERLINED,
                };
                run.flags = if closes {
                    run.flags & !flag
                } else {
                    run.flags | flag
                };
            }
            ("span", _) if html => run.style = mark(token, "class"),
            ("w:p" | "p" | "div", false) if !empty => open.push(Para {
                style: mark(token, "class"),
                ..Para::default()
            }),
            ("w:p" | "p" | "div", false) => {}
            ("li", false) => open.push(Para {
                bullet: true,
                ..Para::default()
            }),
            ("h1" | "h2" | "h3" | "h4" | "h5" | "h6", false) => open.push(Para {
                level: name[1..].parse().ok(),
                ..Para::default()
            }),
            ("w:p" | "p" | "div" | "li" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6", true) => {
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
            ("w:tr" | "tr", false) if rows.len() >= 32 => return out,
            ("w:tr" | "tr", false) => rows.push(Vec::new()),
            ("w:tc" | "td", false) => {
                if let Some(r) = rows.last_mut() {
                    r.push(Vec::new());
                }
            }
            ("w:tr" | "tr", true) => {
                let done = rows.pop().map(join_row).unwrap_or_default();
                match rows.last_mut().and_then(|r| r.last_mut()) {
                    Some(cell) => cell.extend(done),
                    None => out.extend(done),
                }
            }
            ("w:hyperlink" | "a", false) => {
                let url = attr(token, "href")
                    .or_else(|| attr(token, "r:id").and_then(|id| links.get(&id).cloned()));
                link = open.last().map(|p| (p.text.len(), url));
            }
            ("w:hyperlink" | "a", true) => {
                if let (Some((from, target)), Some(p)) = (link.take(), open.last_mut()) {
                    let url = p
                        .text
                        .split_at_checked(from)
                        .and_then(|(before, label)| link_text(before, label, target.as_ref()));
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
                    // Word's own tab to the right margin.
                    "w:ptab" => p.text.push('\t'),
                    "w:br" | "w:cr" | "br" => p.text.push('\n'),
                    "w:noBreakHyphen" => p.text.push('-'),
                    // An arrow or a tick from Insert > Symbol: a bullet, or a dot between two things.
                    "w:sym" if p.text.trim().is_empty() => p.bullet = true,
                    "w:sym" => p.text.push_str(" • "),
                    "w:numId" => p.bullet = attr(token, "w:val").as_deref() != Some("0"),
                    "w:outlineLvl" => {
                        p.level = attr(token, "w:val")
                            .and_then(|v| v.parse::<u8>().ok())
                            .filter(|n| *n < 9)
                            .map(|n| n + 1)
                    }
                    "w:b" | "w:i" | "w:caps" | "w:smallCaps" | "w:u" if !in_props => {
                        let on = !matches!(
                            attr(token, "w:val").as_deref(),
                            Some("0" | "false" | "none")
                        );
                        if on {
                            run.flags |= match name {
                                "w:b" => BOLD,
                                "w:i" => ITALIC,
                                "w:u" => UNDERLINED,
                                _ => CAPS,
                            };
                        }
                    }
                    "w:sz" if !in_props => {
                        run.size = attr(token, "w:val")
                            .and_then(|v| v.parse().ok())
                            .unwrap_or(0)
                    }
                    "w:rStyle" | "w:color" if !in_props && run.style.len() < 200 => {
                        run.style.push_str(&mark(token, "w:val"));
                    }
                    // However often a file says it.
                    "w:pBdr" | "w:jc" | "w:shd" if in_props && p.frame.len() > 200 => {}
                    "w:pBdr" if in_props => p.frame.push_str("lined "),
                    "w:jc" if in_props => p.frame.push_str(&mark(token, "w:val")),
                    "w:shd" if in_props => {
                        let fill = mark(token, "w:fill");
                        if fill != "auto" && fill != "FFFFFF" {
                            p.frame.push_str(&fill);
                        }
                    }
                    "w:pStyle" => {
                        let id = attr(token, "w:val").unwrap_or_default();
                        p.style = mark(token, "w:val");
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

/// What a column of the page starts with.
static SECTION: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)^[\w&/,' -]{0,32}\b(?:experience|employment|education|skills|summary|profile|objective|certifications?|languages|references|expertise|competencies|strengths|awards|training|volunteer(?:ing)?|projects|interests|hobbies|contact|qualifications|history|background|about me)\s*:?$").unwrap()
});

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
    let columns = cells
        .iter()
        .filter(|c| c.len() > 1 && SECTION.is_match(&c[0].text))
        .count();
    if cells.len() < 2 || tall > 1 || columns > 1 || cells.iter().any(|c| c[0].level.is_some()) {
        return cells.into_iter().flatten().collect();
    }
    let height = cells.iter().map(Vec::len).max().unwrap_or(0);
    (0..height)
        .map(|i| {
            let line: Vec<&Para> = cells.iter().filter_map(|c| c.get(i)).collect();
            if let [only] = line[..] {
                return only.clone();
            }
            Para {
                text: line
                    .iter()
                    .map(|p| p.text.as_str())
                    .collect::<Vec<_>>()
                    .join("\t"),
                ..Para::default()
            }
        })
        .collect()
}

/// The text of a Word file, a paragraph to a line, and how each line is set.
fn docx_lines(bytes: &[u8]) -> Result<(String, Vec<String>), String> {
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
            .filter(|(_, target)| target.len() <= 2048)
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
    Ok(lines(&all))
}

/// A list item's text without the mark it starts with, which a tab sets apart.
fn own_mark(text: &str) -> &str {
    match text.trim_start().split_once('\t') {
        Some((mark, rest)) if ["•", "·", "◦", "▪", "-", "–"].contains(&mark.trim()) => {
            rest
        }
        _ => text,
    }
}

fn lines(all: &[Para]) -> (String, Vec<String>) {
    // Sections are the highest heading level used more than once: a single "Heading 1"
    // is the name, and the level below the sections is the jobs.
    let section = (1..=9u8).find(|n| {
        all.iter()
            .filter(|p| p.level == Some(*n) && !p.text.is_empty())
            .count()
            > 1
    });
    let mut out = String::new();
    let mut looks = Vec::new();
    for p in all {
        // A paragraph can be a whole file made to fill the memory.
        let mut end = p.text.len().min(MAX_TEXT.saturating_sub(out.len()));
        while !p.text.is_char_boundary(end) {
            end -= 1;
        }
        let text = &p.text[..end];
        if end == 0 && !p.text.is_empty() {
            break;
        }
        // Without heading styles, the parser tells headings by how they are set.
        if section.is_none() && looks.len() < MAX_LINES {
            let look = p.look();
            let left = MAX_LINES - looks.len();
            looks.extend(text.split('\n').take(left).map(|_| look.clone()));
        }
        let heading = section.is_some() && p.level == section && text.chars().count() <= 60;
        if heading && !text.is_empty() {
            out.push_str(text);
            out.push(IS_HEADING);
        } else {
            if p.bullet && p.level.is_none() && !text.is_empty() {
                out.push_str("• ");
                // macOS 15 leaves the mark in the text of an RTF list as well.
                out.push_str(own_mark(text));
            } else {
                out.push_str(text);
            }
            let shouts = text.chars().any(char::is_alphabetic) && text == text.to_uppercase();
            if section.is_some() && shouts {
                out.push(NOT_HEADING);
            }
        }
        out.push('\n');
    }
    (out, looks)
}

const UNREADABLE: &str =
    "That file couldn’t be read. Save it as a PDF in the app it was made in, then import that.";

#[cfg(mac)]
const NOT_WORD: &str = UNREADABLE;

#[cfg(not(mac))]
const NOT_WORD: &str =
    "That file couldn’t be read here. Save it as .docx or PDF first, then import that.";

#[cfg(mac)]
fn work_dir() -> Option<PathBuf> {
    static RUNS: AtomicU32 = AtomicU32::new(0);
    let (id, run) = (std::process::id(), RUNS.fetch_add(1, Ordering::Relaxed));
    let dir = std::env::temp_dir().join(format!("resumiere-import-{id}-{run}"));
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir)
}

/// Runs one of macOS's converters on a file, for ten seconds at most, in a folder of its own.
/// `to` is what it is told to write there, `made` what it then wrote.
#[cfg(mac)]
fn convert(program: &str, args: &[&str], to: &str, path: &Path, made: &str) -> Option<String> {
    let out = work_dir()?;
    let child = std::process::Command::new(program)
        .args(args)
        .args([&out.join(to), path])
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn();
    if let Ok(mut child) = child {
        let started = std::time::Instant::now();
        while matches!(child.try_wait(), Ok(None)) {
            if started.elapsed().as_secs() >= 10 {
                let _ = child.kill();
            }
            std::thread::sleep(std::time::Duration::from_millis(10));
        }
    }
    let mut text = Vec::new();
    let read = std::fs::File::open(out.join(made))
        .and_then(|f| f.take(MAX_PART_BYTES).read_to_end(&mut text));
    let _ = std::fs::remove_dir_all(&out);
    (read.ok()? > 0).then(|| String::from_utf8_lossy(&text).into_owned())
}

#[cfg(mac)]
fn textutil(path: &Path, args: &[&str]) -> Option<String> {
    let args = [args, &["-encoding", "UTF-8", "-noload", "-output"]].concat();
    convert("/usr/bin/textutil", &args, "text", path, "text")
}

/// Quick Look reads Word files from before 2007 best: `textutil` loses their bullets.
#[cfg(mac)]
fn quick_look(path: &Path) -> Option<String> {
    static TAB: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new("<span style=\"padding-left:[^\"]*\">\u{200b}</span>").unwrap()
    });
    let args = ["-p", "-c", "com.microsoft.word.doc", "-o"];
    let made = format!("{}.qlpreview/Preview.html", path.file_name()?.to_str()?);
    let html = convert("/usr/bin/qlmanage", &args, "", path, &made)?;
    Some(TAB.replace_all(&html, "\t").into_owned())
}

/// The same zip, packed anew from what is in it. None when it holds more than a resume could:
/// measured, as a small one can hide gigabytes, or show the next program something else.
#[cfg(mac)]
fn repack(bytes: &[u8]) -> Option<Vec<u8>> {
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes)).ok()?;
    let mut clean = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    let (mut packed, mut unpacked) = (2 * MAX_PART_BYTES, 2 * MAX_PART_BYTES);
    for i in 0..zip.len() {
        let part = zip.by_index(i).ok()?;
        packed = packed.checked_sub(part.compressed_size() + 1)?;
        clean
            .start_file(part.name(), zip::write::SimpleFileOptions::default())
            .ok()?;
        unpacked -= std::io::copy(&mut part.take(unpacked), &mut clean).ok()?;
        if unpacked == 0 {
            return None;
        }
    }
    Some(clean.finish().ok()?.into_inner())
}

/// Word files from before 2007, and those of other word processors, by way of a web page:
/// `textutil` keeps lists and links in one, and drops them when it writes .docx.
#[cfg(mac)]
fn converted(path: &Path, bytes: &[u8]) -> Option<(String, Vec<String>)> {
    let web = ["-convert", "html"];
    let old_word = bytes.starts_with(b"\xd0\xcf\x11\xe0");
    let is_zip = || zip::ZipArchive::new(std::io::Cursor::new(bytes)).is_ok();
    let html = if !old_word && (bytes.starts_with(b"PK") || is_zip()) {
        let dir = work_dir()?;
        let clean = dir.join(path.file_name()?);
        let html = repack(bytes)
            .and_then(|zip| std::fs::write(&clean, zip).ok())
            .and_then(|()| textutil(&clean, &web));
        let _ = std::fs::remove_dir_all(&dir);
        html
    } else {
        let look = old_word.then(|| quick_look(path)).flatten();
        look.or_else(|| textutil(path, &web))
    };
    let all = paragraphs(&html?, &Styles::default(), &HashMap::new());
    Some(lines(&all))
}

/// What Windows has in the places where Latin-1 has nothing to print, from 0x80 on.
#[cfg(any(not(mac), test))]
const WINDOWS_1252: &str = "€\u{81}‚ƒ„…†‡ˆ‰Š‹Œ\u{8d}Ž\u{8f}\u{90}‘’“”•–—˜™š›œ\u{9d}žŸ";

/// One letter in the encoding used by older Windows programs.
#[cfg(any(not(mac), test))]
fn windows_letter(b: u8) -> char {
    match b {
        0x80..=0x9f => WINDOWS_1252.chars().nth((b - 0x80) as usize).unwrap_or('?'),
        _ => b as char,
    }
}

/// The letters of a text file that is not UTF-8: two bytes each after a mark that says so, else as Windows has them.
#[cfg(any(not(mac), test))]
fn letters(bytes: &[u8]) -> String {
    let pairs = |big: bool| -> Vec<u16> {
        let one = |p: &[u8]| match big {
            true => u16::from_be_bytes([p[0], p[1]]),
            false => u16::from_le_bytes([p[0], p[1]]),
        };
        bytes.chunks_exact(2).map(one).collect()
    };
    if bytes.starts_with(b"\xff\xfe") || bytes.starts_with(b"\xfe\xff") {
        return String::from_utf16_lossy(&pairs(bytes[0] == 0xfe));
    }
    bytes.iter().copied().map(windows_letter).collect()
}

/// Text files made on Windows are often not UTF-8.
fn plain_text(path: &Path, bytes: Vec<u8>) -> Option<String> {
    #[cfg(mac)]
    let text = {
        let wide = bytes.starts_with(b"\xff\xfe") || bytes.starts_with(b"\xfe\xff");
        let from = if wide { "UTF-16" } else { "windows-1252" };
        String::from_utf8(bytes)
            .ok()
            .or_else(|| textutil(path, &["-convert", "txt", "-inputencoding", from]))?
    };
    #[cfg(not(mac))]
    let text = {
        let _ = path;
        String::from_utf8(bytes).unwrap_or_else(|not| letters(not.as_bytes()))
    };
    let text = text.trim_start_matches('\u{feff}').replace("\r\n", "\n");
    Some(text.replace('\r', "\n"))
}

/// Some Pages files carry a PDF of themselves for Quick Look.
fn pages_preview(path: &Path) -> Option<Vec<u8>> {
    const PREVIEW: &str = "QuickLook/Preview.pdf";
    let mut pdf = Vec::new();
    if path.is_dir() {
        let inside = path.join(PREVIEW).canonicalize().ok()?;
        if !inside.starts_with(path.canonicalize().ok()?) {
            return None;
        }
        let file = std::fs::File::open(inside).ok()?;
        file.take(MAX_IMPORT_BYTES).read_to_end(&mut pdf).ok()?;
    } else {
        let mut zip = zip::ZipArchive::new(std::fs::File::open(path).ok()?).ok()?;
        let file = zip.by_name(PREVIEW).ok()?;
        file.take(MAX_IMPORT_BYTES).read_to_end(&mut pdf).ok()?;
    }
    pdf.starts_with(b"%PDF").then_some(pdf)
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
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase());
    let encode = |bytes: Vec<u8>| base64::engine::general_purpose::STANDARD.encode(bytes);
    let pdf = |name: String, bytes: Vec<u8>| ImportFile::Pdf {
        name,
        base64: encode(bytes),
    };
    if ext.as_deref() == Some("pages") {
        return pages_preview(path).map(|b| pdf(name, b)).ok_or_else(|| {
            "Pages files can’t be read directly. In Pages, choose File > Export To > PDF, then import that.".into()
        });
    }
    let bytes = std::fs::read(path).map_err(|e| e.to_string())?;
    match ext.as_deref() {
        // A PDF may have a little of something else before it starts.
        Some("pdf") if bytes.windows(4).take(1024).any(|w| w == b"%PDF") => Ok(pdf(name, bytes)),
        Some("pdf") => Err(UNREADABLE.into()),
        Some("txt") => Ok(ImportFile::Docx {
            name,
            text: plain_text(path, bytes).ok_or(UNREADABLE)?,
            looks: Vec::new(),
        }),
        Some("json") => Ok(ImportFile::Json {
            name,
            text: String::from_utf8(bytes).map_err(|_| "That file isn't text.".to_string())?,
        }),
        // The name often lies: a web page saved as .doc, an old .doc renamed to .docx.
        Some("docx" | "doc" | "rtf" | "odt") => {
            let (text, looks) = docx_lines(&bytes)
                .ok()
                .or_else(|| converted(path, &bytes))
                .ok_or(NOT_WORD)?;
            Ok(ImportFile::Docx { name, text, looks })
        }
        Some("png" | "jpg" | "jpeg" | "heic" | "tif" | "tiff") => Ok(ImportFile::Image {
            name,
            base64: encode(bytes),
        }),
        _ => Err("Choose a PDF, a Word file, a photo of a resume or a JSON Resume file.".into()),
    }
}

#[tauri::command]
pub async fn pick_import_file<R: Runtime>(app: AppHandle<R>) -> Result<Option<ImportFile>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("Import a resume")
        .add_filter(
            "Resume (PDF, Word, photo or JSON Resume)",
            &[
                "pdf", "docx", "doc", "rtf", "odt", "txt", "pages", "json", "png", "jpg", "jpeg",
                "heic", "tif", "tiff",
            ],
        )
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok());
    picked.map(|p| read_import(&p)).transpose()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn docx_text(bytes: &[u8]) -> Result<String, String> {
        docx_lines(bytes).map(|(text, _)| text)
    }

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
        // An arrow put in with Insert > Symbol, and a phone between two details.
        let sym = r#"<w:r><w:sym w:font="Wingdings" w:char="F0D8"/></w:r>"#;
        let b = docx(&format!(
            "<w:p>{sym}<w:r><w:tab/><w:t>Shipped it</w:t></w:r></w:p><w:p><w:r><w:t>Austin, TX</w:t></w:r>{sym}<w:r><w:t>555</w:t></w:r></w:p>"
        ));
        assert_eq!(docx_text(&b).unwrap(), "• Shipped it\nAustin, TX • 555\n");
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
            "Maria Lopez\nhttps://linkedin.com/in/maria\nWhere I’ve worked\u{2062}\nCHARGE NURSE\u{2060}\nCity Hospital\t2020 – 2024\n• Led 14 nurses\nSchool\u{2062}\n"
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

    #[test]
    fn says_how_each_line_is_set() {
        let run =
            |props: &str, text: &str| format!("<w:r><w:rPr>{props}</w:rPr><w:t>{text}</w:t></w:r>");
        let p = |props: &str, runs: &str| {
            format!("<w:p><w:pPr>{props}<w:rPr><w:b/></w:rPr></w:pPr>{runs}</w:p>")
        };
        let line = "<w:pBdr><w:bottom w:val=\"single\"/></w:pBdr>";
        let head = "<w:b/><w:sz w:val=\"28\"/>";
        let body = [
            p(line, &run(head, "Experience")),
            // Word cuts a line into pieces as it is edited.
            p(
                line,
                &format!("{}{}", run(head, "Edu"), run(head, "cation")),
            ),
            p("", &run("<w:b/>", "TARGET")),
            p("", &run("<w:b w:val=\"0\"/>", "Cashier")),
            p(
                "",
                &format!("{}{}", run("<w:b/>", "Tools: "), run("", "Excel")),
            ),
            p(
                "",
                "<w:r><w:t>Austin, TX</w:t><w:ptab w:alignment=\"right\"/><w:t>2021</w:t></w:r>",
            ),
            p("", "<w:r><w:t>One</w:t><w:br/><w:t>Two</w:t></w:r>"),
        ];
        let (text, looks) = docx_lines(&docx(&body.concat())).unwrap();
        assert_eq!(
            text,
            "Experience\nEducation\nTARGET\nCashier\nTools: Excel\nAustin, TX\t2021\nOne\nTwo\n"
        );
        assert_eq!(looks.len(), text.lines().count());
        assert_eq!(looks[0], looks[1]);
        assert!(looks[0].starts_with("28|"));
        assert_ne!(looks[1], looks[2]);
        assert_ne!(looks[2], looks[3]);
        assert_eq!(looks[4], "");
        assert_eq!(looks[3], looks[5]);
        assert_eq!(looks[6], looks[7]);
    }

    #[test]
    fn knows_heading_styles_by_any_name() {
        let style = |id: &str, inside: &str| {
            format!("<w:style w:type=\"paragraph\" w:styleId=\"{id}\">{inside}</w:style>")
        };
        let styles = read_styles(
            &[
                style("Heading1", "<w:name w:val=\"heading 1\"/>"),
                style(
                    "ResumeSection",
                    "<w:name w:val=\"Resume Section\"/><w:basedOn w:val=\"Heading1\"/>",
                ),
                style(
                    "Part",
                    "<w:name w:val=\"Part\"/><w:pPr><w:outlineLvl w:val=\"1\"/></w:pPr>",
                ),
                style("ListBullet", "<w:name w:val=\"List Bullet\"/>"),
                style(
                    "Did",
                    "<w:name w:val=\"What I did\"/><w:basedOn w:val=\"ListBullet\"/>",
                ),
                style("Plain", "<w:name w:val=\"Plain\"/>"),
            ]
            .concat(),
        );
        assert_eq!(styles.headings.get("ResumeSection"), Some(&1));
        assert_eq!(styles.headings.get("Part"), Some(&2));
        assert!(styles.bullets.contains("Did"));
        assert!(!styles.headings.contains_key("Plain") && !styles.bullets.contains("Plain"));
    }

    /// Two columns of the page set as a table, though the narrow one has no bullets.
    #[test]
    fn keeps_columns_of_the_page_apart() {
        let cell = |lines: &[&str]| {
            let all: String = lines
                .iter()
                .map(|l| format!("<w:p><w:r><w:t>{l}</w:t></w:r></w:p>"))
                .collect();
            format!("<w:tc>{all}</w:tc>")
        };
        let side = cell(&["Core Competencies", "Excel, Canva"]);
        let main = cell(&["Work Experience", "Cashier", "Target", "2021 – 2023"]);
        assert_eq!(
            docx_text(&docx(&format!("<w:tbl><w:tr>{side}{main}</w:tr></w:tbl>"))).unwrap(),
            "Core Competencies\nExcel, Canva\nWork Experience\nCashier\nTarget\n2021 – 2023\n"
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
        let (long, words) = ("x".repeat(1_000_000), "<w:t>a</w:t>".repeat(50_000));
        let run = format!(r#"<w:p><w:r><w:rStyle w:val="{long}"/>{words}</w:r></w:p>"#);
        lines(&paragraphs(&run, &Styles::default(), &none));
        let empty = "<w:p></w:p>".repeat(100_000);
        lines(&paragraphs(&empty, &Styles::default(), &none));
        let props = r#"<w:jc w:val="0123456789012345678901234567890123456789"/>"#.repeat(20_000);
        let broken = format!(
            "<w:p><w:pPr>{props}</w:pPr><w:r><w:t>a</w:t>{}</w:r><w:r><w:t>{}</w:t></w:r></w:p>",
            "<w:br/>".repeat(50_000),
            "é".repeat(1_500_000)
        );
        let (text, looks) = lines(&paragraphs(&broken, &Styles::default(), &none));
        assert!(text.len() <= MAX_TEXT + 1 && looks.len() == MAX_LINES);
        assert!(looks[0].len() < 300);
        assert!(started.elapsed().as_secs() < 10);
    }

    /// Files made to stall or fill the machine are turned away.
    #[cfg(mac)]
    #[test]
    fn refuses_a_file_that_swells() {
        let dir = crate::test_dir().join(format!("rb-swell-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("x.pages/QuickLook")).unwrap();
        let mut buf = std::io::Cursor::new(Vec::new());
        let mut z = zip::ZipWriter::new(&mut buf);
        z.start_file("content.xml", zip::write::SimpleFileOptions::default())
            .unwrap();
        z.write_all(&vec![b' '; 2 * MAX_PART_BYTES as usize])
            .unwrap();
        z.finish().unwrap();
        let mut big = buf.into_inner();
        std::fs::write(dir.join("big.odt"), &big).unwrap();
        assert!(read_import(&dir.join("big.odt")).is_err());
        // The same, saying it is small: the size stands in the header and in the list at the end.
        let says = (2 * MAX_PART_BYTES as u32).to_le_bytes();
        for i in 0..big.len() - 4 {
            if big[i..i + 4] == says {
                big[i..i + 4].copy_from_slice(&100u32.to_le_bytes());
            }
        }
        assert!(repack(&big).is_none() && repack(b"PK\x03\x04 broken").is_none());
        let small = docx("<w:p><w:r><w:t>Ana</w:t></w:r></w:p>");
        assert_eq!(docx_text(&repack(&small).unwrap()).unwrap(), "Ana\n");
        // A preview that is really a file somewhere else.
        std::fs::write(dir.join("other.pdf"), "%PDF-1.4").unwrap();
        let link = dir.join("x.pages/QuickLook/Preview.pdf");
        std::os::unix::fs::symlink(dir.join("other.pdf"), &link).unwrap();
        assert!(pages_preview(&dir.join("x.pages")).is_none());
        std::fs::remove_file(&link).unwrap();
        std::fs::write(&link, "%PDF-1.4").unwrap();
        assert!(pages_preview(&dir.join("x.pages")).is_some());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    /// Where macOS doesn't do it, the app reads old text files itself.
    #[test]
    fn reads_text_that_is_not_utf8() {
        let want = "Ana Ruiz\r\nRésumé – 2020 “€”";
        let wide = |big: bool| -> Vec<u8> {
            let bytes = |u: u16| {
                if big {
                    u.to_be_bytes()
                } else {
                    u.to_le_bytes()
                }
            };
            format!("\u{feff}{want}")
                .encode_utf16()
                .flat_map(bytes)
                .collect()
        };
        assert_eq!(
            letters(b"Ana Ruiz\r\nR\xe9sum\xe9 \x96 2020 \x93\x80\x94"),
            want
        );
        assert_eq!(letters(&wide(false)), format!("\u{feff}{want}"));
        assert_eq!(letters(&wide(true)), format!("\u{feff}{want}"));
        assert_eq!(WINDOWS_1252.chars().count(), 32);
    }

    /// An old Word file, or one from another word processor, reads like the .docx it was made from.
    #[cfg(mac)]
    #[test]
    fn reads_files_of_other_word_processors() {
        let dir = crate::test_dir().join(format!("rb-import-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let from = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../tests/fixtures/import/nurse.docx");
        let words = |t: &str| {
            t.split(|c: char| !c.is_alphanumeric())
                .filter(|w| w.len() > 2)
                .map(str::to_lowercase)
                .collect::<Vec<_>>()
        };
        let want = words(&docx_text(&std::fs::read(&from).unwrap()).unwrap());
        for (kind, ext) in [
            ("doc", "doc"),
            ("rtf", "rtf"),
            ("odt", "odt"),
            ("html", "doc"),
            ("doc", "docx"),
        ] {
            let f = dir.join(format!("{kind}.{ext}"));
            let made = std::process::Command::new("/usr/bin/textutil")
                .args(["-convert", kind, "-output"])
                .args([&f, &from])
                .status()
                .unwrap();
            assert!(made.success());
            let ImportFile::Docx { text, .. } = read_import(&f).unwrap() else {
                panic!("{kind}")
            };
            assert_eq!(words(&text), want, "{kind} as {ext}");
        }
        let rtf = br#"{\rtf1\ansi{\fonttbl{\f0 Arial;}{\f3\fcharset2 Symbol;}}{\*\listtable{\list\listtemplateid1{\listlevel\levelnfc23\leveljc0\levelstartat1{\leveltext\'01\u-3913 ?;}{\levelnumbers;}\f3}\listid1}}{\*\listoverridetable{\listoverride\listid1\listoverridecount0\ls1}}
\pard {\field{\*\fldinst HYPERLINK "https://www.linkedin.com/in/anaruiz"}{\fldrslt LinkedIn}}\par
\pard Nurse\tab 2020 \'96 Present\par
{\listtext\pard\plain\f3 \'b7\tab}\pard \ls1\ilvl0 Led R&D\par}"#;
        let odd = |name: &str, bytes: &[u8]| {
            let f = dir.join(name);
            std::fs::write(&f, bytes).unwrap();
            read_import(&f)
        };
        let Ok(ImportFile::Docx { text, .. }) = odd("a.rtf", rtf) else {
            panic!("a.rtf")
        };
        assert_eq!(
            text,
            "https://www.linkedin.com/in/anaruiz\nNurse\t2020 – Present\n• Led R&D\n"
        );
        assert_eq!(own_mark("•\tLed R&D"), "Led R&D");
        assert_eq!(own_mark("Nurse\t2020"), "Nurse\t2020");
        for bytes in [
            "\u{feff}Ana Ruiz\r\nRésumé – 2020".as_bytes().to_vec(),
            b"Ana Ruiz\r\nR\xe9sum\xe9 \x96 2020".to_vec(),
            "\u{feff}Ana Ruiz\r\nRésumé – 2020"
                .encode_utf16()
                .flat_map(u16::to_le_bytes)
                .collect(),
        ] {
            let Ok(ImportFile::Docx { text, .. }) = odd("a.txt", &bytes) else {
                panic!("{bytes:?}")
            };
            assert_eq!(text, "Ana Ruiz\nRésumé – 2020");
        }
        assert!(matches!(odd("a.pages", b"PK"), Err(e) if e.contains("Export To")));
        assert!(matches!(
            odd("a.pdf", b"\r\n%PDF-1.4"),
            Ok(ImportFile::Pdf { .. })
        ));
        assert!(odd("b.pdf", b"<html>").is_err());
        assert!(odd("a.exe", b"MZ").is_err());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn rejects_non_docx() {
        assert!(docx_text(b"not a zip").is_err());
    }
}
