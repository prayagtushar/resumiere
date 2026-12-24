use base64::Engine;
use regex::Regex;
use serde::Serialize;
use std::io::Read;
use std::path::Path;
use std::sync::LazyLock;
use tauri::{AppHandle, Runtime};
use tauri_plugin_dialog::DialogExt;

const MAX_IMPORT_BYTES: u64 = 20 * 1024 * 1024;

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum ImportFile {
    Pdf { name: String, base64: String },
    Docx { name: String, text: String },
    Json { name: String, text: String },
}

static PARA: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?s)<w:p[ >].*?</w:p>|<w:p/>").unwrap());
static RUN: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?s)<w:t(?: [^>]*)?>(.*?)</w:t>|<w:tab/>|<w:br/>").unwrap());

fn unescape(s: &str) -> String {
    s.replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&amp;", "&")
}

pub fn docx_text(bytes: &[u8]) -> Result<String, String> {
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes))
        .map_err(|_| "This isn't a valid .docx file.".to_string())?;
    let mut xml = String::new();
    let doc = zip
        .by_name("word/document.xml")
        .map_err(|_| "This .docx has no document body.".to_string())?;

    doc.take(50 * 1024 * 1024)
        .read_to_string(&mut xml)
        .map_err(|e| e.to_string())?;
    let mut out = String::new();
    for p in PARA.find_iter(&xml) {
        let mut line = String::new();
        // Word keeps bullets as list formatting, not text. Mark list paragraphs so
        // the parser can tell bullets from entry titles.
        let props = p.as_str().split("</w:pPr>").next().unwrap_or("");
        if p.as_str().contains("</w:pPr>")
            && (props.contains("<w:numPr>")
                || props.contains("w:val=\"ListBullet")
                || props.contains("w:val=\"ListParagraph"))
        {
            line.push_str("• ");
        }
        for r in RUN.captures_iter(p.as_str()) {
            match r.get(1) {
                Some(t) => line.push_str(&unescape(t.as_str())),
                None => line.push(if r[0].contains("tab") { '\t' } else { '\n' }),
            }
        }
        out.push_str(line.trim_end());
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

    #[test]
    fn rejects_non_docx() {
        assert!(docx_text(b"not a zip").is_err());
    }
}
