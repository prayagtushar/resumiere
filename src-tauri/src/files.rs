use crate::compile::{last_pdf, CompileState};
use crate::join::join;
use crate::paths;
use base64::Engine;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, Runtime, State};
use tauri_plugin_dialog::DialogExt;

const MAX_RECENTS: usize = 10;

const MAX_DOC_BYTES: u64 = 10 * 1024 * 1024;
const DOC_EXTS: [&str; 2] = ["resume", "tex"];

#[derive(Default)]
pub struct Granted {
    files: Mutex<HashSet<PathBuf>>,

    roots: Mutex<Vec<PathBuf>>,
}

pub fn inside(root: &Path, path: &Path) -> bool {
    !path
        .components()
        .any(|c| matches!(c, std::path::Component::ParentDir))
        && path.starts_with(root)
        && path != root
}

impl Granted {
    pub fn grant(&self, path: &Path) {
        self.files.lock().unwrap().insert(path.to_path_buf());
    }
    pub fn grant_root(&self, root: &Path) {
        let mut r = self.roots.lock().unwrap();
        r.clear();
        r.push(root.canonicalize().unwrap_or_else(|_| root.to_path_buf()));
    }
    pub fn clear_roots(&self) {
        self.roots.lock().unwrap().clear();
    }

    fn in_root(&self, path: &Path) -> bool {
        if std::fs::symlink_metadata(path)
            .map(|m| m.file_type().is_symlink())
            .unwrap_or(false)
        {
            return false;
        }
        let real = match path.canonicalize() {
            Ok(p) => p,
            Err(_) => match (
                path.parent().and_then(|p| p.canonicalize().ok()),
                path.file_name(),
            ) {
                (Some(d), Some(n)) => d.join(n),
                _ => return false,
            },
        };
        self.roots.lock().unwrap().iter().any(|r| inside(r, &real))
    }
    pub fn check(&self, path: &Path) -> Result<(), String> {
        if !is_doc(path) {
            return Err(format!("{} is not a .resume or .tex file.", called(path)));
        }
        if self.files.lock().unwrap().contains(path) || self.in_root(path) {
            Ok(())
        } else {
            Err(format!("Open {} with File → Open first.", called(path)))
        }
    }
}

impl Granted {
    pub fn check_any(&self, path: &Path) -> Result<(), String> {
        if self.files.lock().unwrap().contains(path) || self.in_root(path) {
            Ok(())
        } else {
            Err(format!("Open {} with File → Import first.", called(path)))
        }
    }
}

#[tauri::command]
pub async fn import_dropped(
    granted: State<'_, Granted>,
    path: String,
) -> Result<crate::importer::ImportFile, String> {
    let p = PathBuf::from(&path);
    // Copied in Finder and pasted here, it was given just the same.
    if !crate::finder::user_supplied(std::slice::from_ref(&path)) {
        granted.check_any(&p)?;
    }
    tauri::async_runtime::spawn_blocking(move || crate::importer::read_import(&p))
        .await
        .map_err(|e| e.to_string())?
}

pub fn decode(bytes: Vec<u8>) -> String {
    match String::from_utf8(bytes) {
        Ok(s) => s,
        Err(e) => e.into_bytes().iter().map(|&b| b as char).collect(),
    }
}

fn is_doc(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| DOC_EXTS.contains(&e.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

#[derive(Debug, Clone, Serialize)]
pub struct OpenedFile {
    pub path: String,
    pub content: String,
}

#[derive(Serialize)]
pub struct TemplateInfo {
    id: String,
    name: String,
    description: String,
    thumbnail: Option<String>,
}

#[derive(Deserialize)]
struct TemplateMeta {
    id: String,
    name: String,
    description: String,
}

fn recents_file<R: Runtime>(app: &AppHandle<R>) -> PathBuf {
    paths::data(app).join("recents.json")
}

pub fn read_recents<R: Runtime>(app: &AppHandle<R>) -> Vec<String> {
    let list: Vec<String> = std::fs::read_to_string(recents_file(app))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    let granted = app.state::<Granted>();
    for p in &list {
        granted.grant(Path::new(p));
    }
    list
}

pub fn write_recents<R: Runtime>(app: &AppHandle<R>, list: &[String]) {
    let _ = std::fs::write(
        recents_file(app),
        serde_json::to_string(list).unwrap_or_default(),
    );
    crate::menu::show_recents(app, list);
}

fn add_recent<R: Runtime>(app: &AppHandle<R>, path: &str) {
    let was = read_recents(app);
    // Every autosave comes by here; only another file changes the list.
    if was.first().is_some_and(|p| p == path) {
        return;
    }
    let mut list: Vec<String> = was.into_iter().filter(|p| p != path).collect();
    list.insert(0, path.to_string());
    list.truncate(MAX_RECENTS);
    write_recents(app, &list);
    crate::menu::note_recent(app, path);
}

/// A file's name, for messages. Nobody needs the whole path to know which one is meant.
fn called(path: &Path) -> std::borrow::Cow<'_, str> {
    path.file_name().unwrap_or_default().to_string_lossy()
}

/// Says in plain words why a file won't open, and forgets one that is gone.
fn cannot_open<R: Runtime>(app: &AppHandle<R>, path: &Path, e: std::io::Error) -> String {
    let name = called(path);
    if e.kind() != std::io::ErrorKind::NotFound {
        return format!("Could not open {name}: {e}");
    }
    let gone = path.to_string_lossy();
    let list = read_recents(app);
    if list.iter().any(|p| *p == gone) {
        let left: Vec<String> = list.into_iter().filter(|p| *p != gone).collect();
        write_recents(app, &left);
    }
    format!("{name} isn’t there any more. It was moved, renamed or deleted.")
}

pub fn open_path_impl<R: Runtime>(app: &AppHandle<R>, path: &Path) -> Result<OpenedFile, String> {
    if !is_doc(path) {
        return Err(format!("{} is not a .resume or .tex file.", called(path)));
    }
    let size = std::fs::metadata(path)
        .map_err(|e| cannot_open(app, path, e))?
        .len();
    if size > MAX_DOC_BYTES {
        return Err(format!(
            "{} is too large to be a resume ({} MB).",
            called(path),
            size / 1024 / 1024
        ));
    }
    let bytes = std::fs::read(path).map_err(|e| cannot_open(app, path, e))?;
    let content = decode(bytes);
    app.state::<Granted>().grant(path);
    let path = path.to_string_lossy().to_string();
    add_recent(app, &path);
    Ok(OpenedFile { path, content })
}

fn filter(kind: &str) -> (&'static str, &'static [&'static str]) {
    match kind {
        "resume" => ("Resume", &["resume"]),
        "tex" => ("LaTeX", &["tex"]),
        "pdf" => ("PDF", &["pdf"]),
        "docx" => ("Word Document", &["docx"]),
        "txt" => ("Plain Text", &["txt"]),
        "md" => ("Markdown", &["md"]),
        "json" => ("JSON Resume", &["json"]),
        "html" => ("Web Page", &["html"]),
        _ => ("All files", &["*"]),
    }
}

fn with_ext(name: &str, ext: &str) -> String {
    let base = Path::new(name)
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "resume".into());
    // Only an extension of ours comes off: "St. Mary's" is a name, not a file type.
    let stem = match base.rsplit_once('.') {
        Some((stem, e))
            if !stem.is_empty()
                && ["resume", "tex", "pdf", "docx", "txt", "md", "json", "html"]
                    .contains(&e.to_lowercase().as_str()) =>
        {
            stem
        }
        _ => &base,
    };
    format!("{stem}.{ext}")
}

/// The folder exports went to, once it was another one than their resume is in.
#[derive(Default)]
pub struct Elsewhere(Mutex<Option<PathBuf>>);

/// Where a save window starts: in the folder exports went to last if that was somewhere else,
/// or else beside the resume.
fn start_dir(elsewhere: Option<PathBuf>, folder: Option<&str>) -> Option<PathBuf> {
    let there = |d: &PathBuf| d.is_absolute() && d.is_dir();
    elsewhere
        .filter(there)
        .or_else(|| folder.map(PathBuf::from).filter(there))
}

fn save_dialog<R: Runtime>(
    app: &AppHandle<R>,
    kind: &str,
    suggested: &str,
    dir: Option<PathBuf>,
) -> Option<PathBuf> {
    let (name, exts) = filter(kind);
    let mut d = app
        .dialog()
        .file()
        .add_filter(name, exts)
        .set_file_name(with_ext(suggested, exts[0]));

    if let Some(dir) = std::env::var_os("RB_SAVE_DIR") {
        d = d.set_directory(dir);
    } else if let Some(dir) = dir.or_else(|| app.path().document_dir().ok()) {
        d = d.set_directory(dir);
    }
    let path = d.blocking_save_file().and_then(|p| p.into_path().ok())?;
    app.state::<Granted>().grant(&path);
    Some(path)
}

#[tauri::command]
pub async fn open_file_dialog<R: Runtime>(app: AppHandle<R>) -> Result<Option<OpenedFile>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter("Resumes and LaTeX", &["resume", "tex"])
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok());
    picked.map(|p| open_path_impl(&app, &p)).transpose()
}

#[tauri::command]
pub async fn open_path<R: Runtime>(
    app: AppHandle<R>,
    granted: State<'_, Granted>,
    path: String,
) -> Result<OpenedFile, String> {
    granted.check(Path::new(&path))?;
    open_path_impl(&app, Path::new(&path))
}

pub async fn atomic_write(path: &Path, bytes: &[u8]) -> Result<(), String> {
    use std::os::unix::fs::PermissionsExt;
    let mode = match tokio::fs::symlink_metadata(path).await {
        Ok(m) if m.file_type().is_symlink() => {
            return Err(format!(
                "{} is a link. Save it under a new name instead.",
                called(path)
            ))
        }
        Ok(m) if !m.is_file() => return Err(format!("{} is not a regular file.", called(path))),
        Ok(m) => m.permissions().mode() & 0o777,
        Err(_) => 0o644,
    };
    let name = path
        .file_name()
        .ok_or("bad path")?
        .to_string_lossy()
        .to_string();
    let tmp = path.with_file_name(format!(".{name}.part"));
    let _ = tokio::fs::remove_file(&tmp).await;
    let mut f = tokio::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(0o600)
        .open(&tmp)
        .await
        .map_err(|e| format!("Could not save {name}: {e}"))?;
    let written = async {
        tokio::io::AsyncWriteExt::write_all(&mut f, bytes).await?;
        f.sync_all().await?;
        f.set_permissions(std::fs::Permissions::from_mode(mode))
            .await
    }
    .await;
    drop(f);
    if let Err(e) = match written {
        Ok(()) => tokio::fs::rename(&tmp, path).await,
        Err(e) => Err(e),
    } {
        let _ = tokio::fs::remove_file(&tmp).await;
        return Err(format!("Could not save {name}: {e}"));
    }
    Ok(())
}

#[tauri::command]
pub async fn peek_file(granted: State<'_, Granted>, path: String) -> Result<String, String> {
    let p = Path::new(&path);
    granted.check(p)?;
    if tokio::fs::metadata(p)
        .await
        .map_err(|e| e.to_string())?
        .len()
        > MAX_DOC_BYTES
    {
        return Err("too large".into());
    }
    let bytes = tokio::fs::read(p).await.map_err(|e| e.to_string())?;
    Ok(decode(bytes))
}

#[tauri::command]
pub async fn save_file<R: Runtime>(
    app: AppHandle<R>,
    granted: State<'_, Granted>,
    path: String,
    content: String,
    fresh: Option<bool>,
    unopened: Option<bool>,
) -> Result<(), String> {
    granted.check(Path::new(&path))?;
    let before = crate::versions::before(Path::new(&path));
    atomic_write(Path::new(&path), content.as_bytes()).await?;
    crate::versions::keep(
        &app,
        Path::new(&path),
        before,
        &content,
        fresh.unwrap_or(false),
    );
    if !unopened.unwrap_or(false) {
        add_recent(&app, &path);
    }
    Ok(())
}

/// `replace`: they said so. Otherwise only a PDF that this app wrote is written again; `known` is for those of older
/// versions, which can't be told from what is in them.
#[tauri::command]
pub async fn write_pdf_beside(
    granted: State<'_, Granted>,
    state: State<'_, CompileState>,
    doc_id: String,
    path: String,
    replace: bool,
    known: bool,
) -> Result<String, String> {
    let src = Path::new(&path);
    granted.check(src)?;
    let target = src.with_extension("pdf");
    if target == src {
        return Err("The document is already a PDF.".into());
    }
    // Deleted while its page was still being drawn: then the PDF is not to come back alone.
    if !src.is_file() {
        return Err(format!(
            "{} isn’t there any more. Save it again first.",
            called(src)
        ));
    }
    let bytes = last_pdf(&state, &doc_id).ok_or("Nothing compiled yet.")?;
    match tokio::fs::symlink_metadata(&target).await {
        Ok(m) if !m.is_file() => return Err(format!("{} is not a regular file.", called(&target))),
        // Somebody's own PDF can have that name, and one of ours may have been signed since.
        Ok(_) if !replace => {
            let there = tokio::fs::read(&target).await.unwrap_or_default();
            if !(crate::seal::is_ours(&there) || known && crate::seal::from_the_engine(&there)) {
                return Err("EXISTS".into());
            }
        }
        _ => {}
    }
    atomic_write(&target, &crate::seal::sealed(bytes)).await?;
    granted.grant(&target);
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn save_file_as<R: Runtime>(
    app: AppHandle<R>,
    content: String,
    kind: String,
    suggested: String,
    folder: Option<String>,
) -> Result<Option<String>, String> {
    let start = start_dir(None, folder.as_deref());
    let Some(path) = save_dialog(&app, &kind, &suggested, start) else {
        return Ok(None);
    };
    atomic_write(&path, content.as_bytes()).await?;
    let p = path.to_string_lossy().to_string();
    add_recent(&app, &p);
    Ok(Some(p))
}

/// What an export holds: the last PDF of a document, text, or the bytes of a file.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Payload {
    doc_id: Option<String>,
    /// Another PDF, to follow the first in one file.
    then: Option<String>,
    text: Option<String>,
    base64: Option<String>,
}

#[tauri::command]
pub async fn export_file<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, CompileState>,
    elsewhere: State<'_, Elsewhere>,
    kind: String,
    suggested: String,
    folder: Option<String>,
    payload: Payload,
) -> Result<Option<String>, String> {
    let Payload {
        doc_id,
        then,
        text,
        base64,
    } = payload;
    let mut bytes = export_bytes(&state, &kind, doc_id.as_deref(), text, base64)?;
    if let (Some(then), "pdf") = (then, kind.as_str()) {
        let then = export_bytes(&state, "pdf", Some(&then), None, None)?;
        bytes = join(&bytes, &then, &suggested)?;
    }
    let start = start_dir(elsewhere.0.lock().unwrap().clone(), folder.as_deref());
    let Some(path) = save_dialog(&app, &kind, &suggested, start) else {
        return Ok(None);
    };
    *elsewhere.0.lock().unwrap() = path
        .parent()
        .filter(|p| folder.as_deref().map(Path::new) != Some(*p))
        .map(Path::to_path_buf);
    tokio::fs::write(&path, bytes)
        .await
        .map_err(|e| e.to_string())?;
    Ok(Some(path.to_string_lossy().to_string()))
}

/// Shows an exported file in Finder.
#[tauri::command]
pub fn reveal_file(granted: State<'_, Granted>, path: String) -> Result<(), String> {
    let p = Path::new(&path);
    granted.check_any(p)?;
    if !p.exists() {
        return Err(format!("{} isn’t there any more.", called(p)));
    }
    std::process::Command::new("/usr/bin/open")
        .arg("-R")
        .arg(p)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

pub fn export_bytes(
    state: &CompileState,
    kind: &str,
    doc_id: Option<&str>,
    text: Option<String>,
    base64: Option<String>,
) -> Result<Vec<u8>, String> {
    match kind {
        "pdf" => last_pdf(state, doc_id.unwrap_or_default())
            .ok_or_else(|| "Nothing compiled yet.".into()),
        "docx" => base64::engine::general_purpose::STANDARD
            .decode(base64.unwrap_or_default())
            .map_err(|e| e.to_string()),
        "tex" | "txt" | "md" | "json" | "html" => Ok(text.unwrap_or_default().into_bytes()),
        _ => Err("unknown export kind".into()),
    }
}

#[tauri::command]
pub async fn load_template<R: Runtime>(app: AppHandle<R>, id: String) -> Result<String, String> {
    if !paths::safe_component(&id) {
        return Err("bad template id".into());
    }
    tokio::fs::read_to_string(paths::templates(&app).join(id).join("main.tex"))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn list_templates<R: Runtime>(app: AppHandle<R>) -> Result<Vec<TemplateInfo>, String> {
    let dir = paths::templates(&app);
    let index = tokio::fs::read_to_string(dir.join("index.json"))
        .await
        .map_err(|e| e.to_string())?;
    let list: Vec<TemplateMeta> = serde_json::from_str(&index).map_err(|e| e.to_string())?;
    let mut out = Vec::with_capacity(list.len());
    for t in list {
        let thumbnail = tokio::fs::read(dir.join(&t.id).join("thumb.png"))
            .await
            .ok()
            .map(|png| {
                format!(
                    "data:image/png;base64,{}",
                    base64::engine::general_purpose::STANDARD.encode(png)
                )
            });
        out.push(TemplateInfo {
            id: t.id,
            name: t.name,
            description: t.description,
            thumbnail,
        });
    }
    Ok(out)
}

#[tauri::command]
pub fn list_recents<R: Runtime>(app: AppHandle<R>) -> Vec<String> {
    read_recents(&app)
        .into_iter()
        .filter(|p| Path::new(p).exists())
        .collect()
}

#[derive(Default)]
pub struct PendingOpens {
    pub ready: Mutex<bool>,
    pub paths: Mutex<Vec<PathBuf>>,
}

#[tauri::command]
pub fn take_pending_opens<R: Runtime>(
    app: AppHandle<R>,
    pending: State<'_, PendingOpens>,
) -> Vec<OpenedFile> {
    *pending.ready.lock().unwrap() = true;
    let paths: Vec<PathBuf> = pending.paths.lock().unwrap().drain(..).collect();
    paths
        .iter()
        .filter_map(|p| open_path_impl(&app, p).ok())
        .collect()
}

pub fn handle_open_request<R: Runtime>(app: &AppHandle<R>, path: PathBuf) {
    app.state::<Granted>().grant(&path);
    let pending = app.state::<PendingOpens>();
    if !*pending.ready.lock().unwrap() {
        pending.paths.lock().unwrap().push(path);
        return;
    }
    if let Ok(file) = open_path_impl(app, &path) {
        crate::bring_up(app);
        let _ = app.emit("open-request", file);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("rb-test-{tag}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn a_save_window_starts_beside_the_resume_or_where_exports_went_last() {
        let (home, desk) = (scratch("home"), scratch("desk"));
        let folder = home.to_str();
        assert_eq!(start_dir(None, folder), Some(home.clone()));
        assert_eq!(start_dir(Some(desk.clone()), folder), Some(desk.clone()));
        // A drive that was unplugged, a resume that was never saved, a path that isn't one.
        std::fs::remove_dir_all(&desk).unwrap();
        assert_eq!(start_dir(Some(desk), folder), Some(home.clone()));
        assert_eq!(start_dir(None, None), None);
        assert_eq!(start_dir(None, Some("Documents")), None);
        std::fs::remove_dir_all(&home).unwrap();
    }

    #[tokio::test]
    async fn atomic_write_replaces_content_and_keeps_permissions() {
        use std::os::unix::fs::PermissionsExt;
        let d = scratch("aw");
        let f = d.join("cv.resume");
        std::fs::write(&f, "old").unwrap();
        std::fs::set_permissions(&f, std::fs::Permissions::from_mode(0o640)).unwrap();
        atomic_write(&f, b"new").await.unwrap();
        assert_eq!(std::fs::read_to_string(&f).unwrap(), "new");
        assert_eq!(
            std::fs::metadata(&f).unwrap().permissions().mode() & 0o777,
            0o640
        );
        assert!(!d.join(".cv.resume.part").exists());
        atomic_write(&d.join("fresh.tex"), b"x").await.unwrap();
        assert_eq!(
            std::fs::metadata(d.join("fresh.tex"))
                .unwrap()
                .permissions()
                .mode()
                & 0o777,
            0o644
        );
        let _ = std::fs::remove_dir_all(&d);
    }

    #[tokio::test]
    async fn atomic_write_refuses_links_and_folders() {
        let d = scratch("awl");
        let target = d.join("real.resume");
        std::fs::write(&target, "keep").unwrap();
        let link = d.join("link.resume");
        std::os::unix::fs::symlink(&target, &link).unwrap();
        assert!(atomic_write(&link, b"evil")
            .await
            .unwrap_err()
            .contains("is a link"));
        assert_eq!(std::fs::read_to_string(&target).unwrap(), "keep");
        std::fs::create_dir(d.join("dir.pdf")).unwrap();
        assert!(atomic_write(&d.join("dir.pdf"), b"x").await.is_err());
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn only_granted_resume_files_can_be_opened_or_saved() {
        let g = Granted::default();
        let doc = Path::new("/Users/me/Documents/cv.resume");
        assert!(g.check(doc).is_err(), "not chosen by the user yet");
        g.grant(doc);
        assert!(g.check(doc).is_ok());
        assert!(
            g.check(Path::new("/Users/me/Documents/CV.TEX")).is_err(),
            "a different, ungranted file"
        );
        let key = Path::new("/Users/me/.ssh/id_rsa");
        g.grant(key);
        assert!(
            g.check(key).is_err(),
            "never a non-document, even if granted"
        );
        assert!(g.check(Path::new("/Users/me/.zshrc")).is_err());
        let tmp = std::env::temp_dir().join(format!("rb-grant-{}", std::process::id()));
        let (ws, secret) = (tmp.join("Resumes"), tmp.join("Secrets"));
        std::fs::create_dir_all(ws.join("2026")).unwrap();
        std::fs::create_dir_all(&secret).unwrap();
        g.grant_root(&ws);
        assert!(g.check(&ws.join("2026/stripe.resume")).is_ok());
        assert!(
            g.check(&ws.join("../Secrets/x.tex")).is_err(),
            "no escaping the workspace"
        );
        std::os::unix::fs::symlink(&secret, ws.join("link")).unwrap();
        assert!(
            g.check(&ws.join("link/x.tex")).is_err(),
            "no escaping through a symlinked folder"
        );
        std::os::unix::fs::symlink(secret.join("x.tex"), ws.join("y.tex")).unwrap();
        assert!(g.check(&ws.join("y.tex")).is_err(), "no symlinked files");
        g.clear_roots();
        assert!(
            g.check(&ws.join("2026/stripe.resume")).is_err(),
            "closing the workspace revokes it"
        );
        let _ = std::fs::remove_dir_all(&tmp);
    }

    #[test]
    fn export_bytes_for_each_kind() {
        let state = CompileState::default();
        assert!(export_bytes(&state, "pdf", Some("missing"), None, None).is_err());
        assert_eq!(
            export_bytes(&state, "tex", None, Some("\\x".into()), None).unwrap(),
            b"\\x"
        );
        assert_eq!(
            export_bytes(&state, "docx", None, None, Some("UEsDBA==".into())).unwrap(),
            b"PK\x03\x04"
        );
        assert!(export_bytes(&state, "exe", None, None, None).is_err());
    }

    #[tokio::test]
    async fn exports_the_last_compiled_pdf() {
        use crate::compile;
        use std::sync::Arc;
        let root = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..");
        let src =
            std::fs::read_to_string(root.join("resources/templates/classic/main.tex")).unwrap();
        let work = std::env::temp_dir().join(format!("rb-export-{}", std::process::id()));
        let (_, pdf) = compile::run(
            &root.join("src-tauri/binaries/tectonic-aarch64-apple-darwin"),
            &root.join("resources/tex-cache"),
            &work,
            &src,
            Arc::new(tokio::sync::Notify::new()),
        )
        .await;
        let state = CompileState::default();
        compile::store_pdf(&state, "doc", pdf.unwrap());
        let bytes = export_bytes(&state, "pdf", Some("doc"), None, None).unwrap();
        assert!(bytes.starts_with(b"%PDF-"));
    }

    #[test]
    fn swaps_extension() {
        assert_eq!(with_ext("My Resume.tex", "resume"), "My Resume.resume");
        assert_eq!(with_ext("Jane Doe Resume", "pdf"), "Jane Doe Resume.pdf");
        assert_eq!(
            with_ext("St. Mary's – Nurse", "pdf"),
            "St. Mary's – Nurse.pdf"
        );
        assert_eq!(with_ext("/a/b/c.resume", "docx"), "c.docx");
    }
}
