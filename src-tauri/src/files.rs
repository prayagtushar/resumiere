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

/// The one name a file goes by here. macOS hands an accent over in another form than it has on the disk, and a folder can
/// be reached through a link: taken for two files, one that was renamed would come back with the next save.
/// In the open folder that is the name the list has for it.
pub fn one_name(folder: Option<&Path>, path: &Path) -> PathBuf {
    let Ok(real) = paths::real(path) else {
        return path.to_path_buf();
    };
    let listed = folder.and_then(|f| {
        let rest = real.strip_prefix(paths::real(f).ok()?).ok()?;
        Some(f.components().chain(rest.components()).collect())
    });
    listed.unwrap_or(real)
}

fn named<R: Runtime>(app: &AppHandle<R>, path: &Path) -> PathBuf {
    one_name(crate::workspace::folder(app).as_deref(), path)
}

impl Granted {
    pub fn grant(&self, path: &Path) {
        let mut files = self.files.lock().unwrap();
        if !files.contains(path) {
            files.extend(paths::real(path).ok());
            files.insert(path.to_path_buf());
        }
    }
    /// Under whichever of its names it is asked for.
    fn granted(&self, path: &Path) -> bool {
        let real = paths::real(path).ok();
        let files = self.files.lock().unwrap();
        files.contains(path) || real.is_some_and(|p| files.contains(&p))
    }
    pub fn grant_root(&self, root: &Path) {
        let mut r = self.roots.lock().unwrap();
        r.clear();
        r.push(paths::real(root).unwrap_or_else(|_| root.to_path_buf()));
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
        let real = match paths::real(path) {
            Ok(p) => p,
            Err(_) => match (
                path.parent().and_then(|p| paths::real(p).ok()),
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
        if self.granted(path) || self.in_root(path) {
            Ok(())
        } else {
            Err(format!("Open {} with File → Open first.", called(path)))
        }
    }
}

impl Granted {
    pub fn check_any(&self, path: &Path) -> Result<(), String> {
        if self.granted(path) || self.in_root(path) {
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

/// Text from before everything was UTF-8, as older Windows and many an old website still write it. Such a letter can't
/// be mistaken for UTF-8, so a text that is part one and part the other is read right, too.
pub fn decode(bytes: &[u8]) -> String {
    const FROM_0X80: &str = "€�‚ƒ„…†‡ˆ‰Š‹Œ�Ž��‘’“”•–—˜™š›œ�žŸ";
    let old = |&b: &u8| match b {
        0x80..=0x9f => FROM_0X80.chars().nth(usize::from(b - 0x80)).unwrap(),
        _ => char::from(b),
    };
    let mut text = String::with_capacity(bytes.len());
    for part in bytes.utf8_chunks() {
        text.push_str(part.valid());
        text.extend(part.invalid().iter().map(old));
    }
    text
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
    /// Dragged here out of an email or the like. It lies where macOS clears up after some days, so what is typed into it
    /// needs a file somewhere else.
    pub temporary: bool,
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
    let text = serde_json::to_string(list).unwrap_or_default();
    let _ = write_whole(&recents_file(app), text.as_bytes());
    crate::menu::show_recents(app, list);
}

fn add_recent<R: Runtime>(app: &AppHandle<R>, path: &str) {
    if crate::drops::for_now(Path::new(path)) {
        return;
    }
    let was = read_recents(app);
    // Every autosave comes by here; only another file changes the list.
    if was.first().is_some_and(|p| p == path) {
        return;
    }
    let other = |p: &String| named(app, Path::new(p)) != Path::new(path);
    let mut list: Vec<String> = was.into_iter().filter(other).collect();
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
    let path = &named(app, path);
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
    let content = decode(&bytes);
    app.state::<Granted>().grant(path);
    let temporary = crate::drops::for_now(path);
    let path = path.to_string_lossy().to_string();
    add_recent(app, &path);
    Ok(OpenedFile {
        path,
        content,
        temporary,
    })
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

/// Written beside its place and then put there, so that a file is the old one or the new one, never half of it.
pub fn write_whole(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let part = path.with_extension("part");
    std::fs::write(&part, bytes)
        .and_then(|()| std::fs::rename(&part, path))
        .inspect_err(|_| {
            let _ = std::fs::remove_file(&part);
        })
}

/// The same for a document of somebody's: it is on the disk when this returns, and whatever goes wrong is said.
/// (Not with tokio's own files: those write in the background, and an error at the end of that goes unnoticed.)
pub async fn atomic_write(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let (path, bytes) = (path.to_path_buf(), bytes.to_vec());
    tauri::async_runtime::spawn_blocking(move || replace(&path, &bytes))
        .await
        .map_err(|e| e.to_string())?
}

fn replace(path: &Path, bytes: &[u8]) -> Result<(), String> {
    use std::io::Write;
    #[cfg(unix)]
    use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
    let name = called(path);
    let old = match std::fs::symlink_metadata(path) {
        Ok(m) if m.file_type().is_symlink() => {
            return Err(format!(
                "{name} is a link. Save it under a new name instead."
            ))
        }
        Ok(m) if !m.is_file() => return Err(format!("{name} is not a regular file.")),
        // A new file in its place would get around that.
        Ok(_) if read_only(path) => {
            #[cfg(mac)]
            let allow = "in Finder with Get Info";
            #[cfg(not(mac))]
            let allow = "to it in the file's properties";
            return Err(format!(
                "{name} is read-only. Save it under a new name, or allow changes {allow}."
            ));
        }
        Ok(m) => Some(m),
        Err(_) => None,
    };
    if name.is_empty() {
        return Err("bad path".into());
    }
    let part = path.with_file_name(format!(".{name}.part"));
    let _ = std::fs::remove_file(&part);
    let written = || -> std::io::Result<()> {
        let mut new = std::fs::File::options();
        new.write(true).create_new(true);
        // Nobody else reads it while it is half written.
        #[cfg(unix)]
        new.mode(0o600);
        let mut f = new.open(&part)?;
        f.write_all(bytes)?;
        #[cfg(mac)]
        if let Some(old) = &old {
            hand_down(path, old, &f);
        }
        // Who may read and write it stays as it was. Windows keeps that with the folder, not the file.
        #[cfg(unix)]
        {
            let mode = old
                .as_ref()
                .map_or(0o644, |m| m.permissions().mode() & 0o777);
            f.set_permissions(std::fs::Permissions::from_mode(mode))?;
        }
        #[cfg(not(unix))]
        let _ = &old;
        f.sync_all()?;
        // Windows moves no file that is still open.
        drop(f);
        std::fs::rename(&part, path)
    };
    written().map_err(|e| {
        let _ = std::fs::remove_file(&part);
        format!("Could not save {name}: {e}")
    })
}

/// The file, that is. A disk that takes nothing has an error of its own.
fn read_only(path: &Path) -> bool {
    let open = std::fs::File::options().write(true).open(path);
    open.is_err_and(|e| e.kind() == std::io::ErrorKind::PermissionDenied)
}

/// What Finder has with a file goes on to the one that takes its place: its tags and comment, who else may use it, the
/// day it was made. Not every disk can hold all of that, and that is no reason not to save.
#[cfg(mac)]
fn hand_down(path: &Path, old: &std::fs::Metadata, new: &std::fs::File) {
    use std::os::{fd::AsRawFd, macos::fs::FileTimesExt};
    if let Ok(from) = std::fs::File::open(path) {
        let what = libc::COPYFILE_XATTR | libc::COPYFILE_ACL;
        let to = new.as_raw_fd();
        unsafe { libc::fcopyfile(from.as_raw_fd(), to, std::ptr::null_mut(), what) };
        leave_out_of_date(to);
    }
    if let Ok(made) = old.created() {
        let _ = new.set_times(std::fs::FileTimes::new().set_created(made));
    }
}

/// Some of it belongs to the old text alone, such as its encoding: TextEdit goes by that. macOS knows which.
#[cfg(mac)]
fn leave_out_of_date(file: std::os::fd::RawFd) {
    const SAVE: u32 = 2;
    extern "C" {
        fn xattr_preserve_for_intent(name: *const libc::c_char, intent: u32) -> libc::c_int;
    }
    let mut names = vec![0_u8; 64 << 10];
    let len = unsafe { libc::flistxattr(file, names.as_mut_ptr().cast(), names.len(), 0) };
    for name in names[..len.max(0) as usize].split_inclusive(|b| *b == 0) {
        let finders = [&b"com.apple.FinderInfo\0"[..], b"com.apple.ResourceFork\0"];
        let stays = unsafe { xattr_preserve_for_intent(name.as_ptr().cast(), SAVE) } != 0;
        if !stays && !finders.contains(&name) {
            unsafe { libc::fremovexattr(file, name.as_ptr().cast(), 0) };
        }
    }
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
    Ok(decode(&bytes))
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
            if !crate::seal::may_go(&there, known) {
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
    let path = named(&app, &path);
    app.state::<Granted>().grant(&path);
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
        .map(|p| named(&app, p))
        .filter(|p| folder.as_deref().map(Path::new) != Some(p));
    let new = !path.exists();
    if let Err(e) = tokio::fs::write(&path, bytes).await {
        // Half a PDF looks like a whole one in Finder.
        if new {
            let _ = tokio::fs::remove_file(&path).await;
        }
        return Err(e.to_string());
    }
    Ok(Some(path.to_string_lossy().to_string()))
}

/// Shows an exported file in Finder, or in whatever lists the files where this runs.
#[tauri::command]
pub fn reveal_file(granted: State<'_, Granted>, path: String) -> Result<(), String> {
    let p = Path::new(&path);
    granted.check_any(p)?;
    if !p.exists() {
        return Err(format!("{} isn’t there any more.", called(p)));
    }
    show_in_folder(p)
}

#[cfg(mac)]
pub fn show_in_folder(p: &Path) -> Result<(), String> {
    std::process::Command::new("/usr/bin/open")
        .arg("-R")
        .arg(p)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[cfg(not(mac))]
pub fn show_in_folder(p: &Path) -> Result<(), String> {
    tauri_plugin_opener::reveal_item_in_dir(p).map_err(|e| e.to_string())
}

/// Opens a file with the app that is set for its kind.
#[cfg(mac)]
pub fn open_with_its_app(p: &Path) -> Result<(), String> {
    std::process::Command::new("/usr/bin/open")
        .arg(p)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// Only documents and pictures. To Windows, opening a program or a script is running it, and a folder of resumes
/// that came from somebody else may hold one.
#[cfg(not(mac))]
pub fn open_with_its_app(p: &Path) -> Result<(), String> {
    const KINDS: [&str; 17] = [
        "pdf", "docx", "doc", "rtf", "odt", "txt", "md", "tex", "json", "csv", "png", "jpg",
        "jpeg", "gif", "webp", "heic", "tiff",
    ];
    let kind = p.extension().map(|e| e.to_string_lossy().to_lowercase());
    if !p.is_file() || !kind.is_some_and(|k| KINDS.contains(&k.as_str())) {
        return Err(
            "Résumière doesn’t open this kind of file. Show it in its folder instead.".into(),
        );
    }
    tauri_plugin_opener::open_path(p, None::<&str>).map_err(|e| e.to_string())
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
    ready: Mutex<bool>,
    paths: Mutex<Vec<PathBuf>>,
    /// Why some of them couldn't be opened, until the window asks.
    failed: Mutex<Vec<String>>,
}

#[tauri::command]
pub fn take_pending_opens<R: Runtime>(
    app: AppHandle<R>,
    pending: State<'_, PendingOpens>,
) -> Vec<OpenedFile> {
    *pending.ready.lock().unwrap() = true;
    let paths: Vec<PathBuf> = pending.paths.lock().unwrap().drain(..).collect();
    paths.iter().filter_map(|p| open_asked(&app, p)).collect()
}

/// Opened by somebody in Finder, who is to hear why if it can't be.
fn open_asked<R: Runtime>(app: &AppHandle<R>, path: &Path) -> Option<OpenedFile> {
    open_path_impl(app, path)
        .map_err(|why| {
            let failed = &app.state::<PendingOpens>().failed;
            failed.lock().unwrap().push(why);
            let _ = app.emit("open-failed", ());
        })
        .ok()
}

#[tauri::command]
pub fn take_failed_opens(pending: State<'_, PendingOpens>) -> Vec<String> {
    std::mem::take(&mut *pending.failed.lock().unwrap())
}

pub fn handle_open_request<R: Runtime>(app: &AppHandle<R>, path: PathBuf) {
    app.state::<Granted>().grant(&path);
    let pending = app.state::<PendingOpens>();
    if !*pending.ready.lock().unwrap() {
        pending.paths.lock().unwrap().push(path);
        return;
    }
    let file = open_asked(app, &path);
    crate::bring_up(app);
    if let Some(file) = file {
        let _ = app.emit("open-request", file);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(tag: &str) -> PathBuf {
        let d = crate::test_dir().join(format!("rb-test-{tag}-{}", std::process::id()));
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

    #[cfg(unix)]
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

    /// Tried in a process of its own, in which no file can grow beyond 4 KB: the same as a disk with no more room.
    #[cfg(unix)]
    #[tokio::test]
    async fn a_save_without_room_for_it_leaves_the_file_as_it_was() {
        if let Some(d) = std::env::var_os("RB_TEST_NO_ROOM") {
            let f = Path::new(&d).join("cv.resume");
            let e = atomic_write(&f, &[b'x'; 100_000]).await.unwrap_err();
            assert!(e.starts_with("Could not save cv.resume: "), "{e}");
            return;
        }
        let d = scratch("room");
        std::fs::write(d.join("cv.resume"), "old").unwrap();
        let again = "trap '' XFSZ; ulimit -f 8; exec \"$0\" a_save_without_room_for_it";
        let out = std::process::Command::new("/bin/sh")
            .args(["-c", again])
            .arg(std::env::current_exe().unwrap())
            .env("RB_TEST_NO_ROOM", &d)
            .output()
            .unwrap();
        assert!(out.status.success(), "{out:?}");
        assert_eq!(std::fs::read_to_string(d.join("cv.resume")).unwrap(), "old");
        assert_eq!(std::fs::read_dir(&d).unwrap().count(), 1);
        let _ = std::fs::remove_dir_all(&d);
    }

    #[cfg(mac)]
    #[tokio::test]
    async fn what_finder_has_with_a_file_stays_with_it() {
        let d = scratch("finder");
        let f = d.join("cv.resume");
        std::fs::write(&f, "old").unwrap();
        let run = |program: &str, args: &[&str]| {
            let out = std::process::Command::new(program)
                .args(args)
                .arg(&f)
                .output()
                .unwrap();
            assert!(out.status.success(), "{out:?}");
            String::from_utf8_lossy(&out.stdout).into_owned()
        };
        let mark = |name: &str, value: &str| run("/usr/bin/xattr", &["-w", name, value]);
        mark("com.apple.metadata:kMDItemFinderComment", "Sent on Monday");
        mark("com.apple.TextEncoding", "windows-1252;1280");
        // Its extension is hidden.
        let hidden = format!("{:016}0010{:044}", 0, 0);
        run("/usr/bin/xattr", &["-wx", "com.apple.FinderInfo", &hidden]);
        run("/bin/chmod", &["+a", "everyone allow read"]);
        let made = std::time::UNIX_EPOCH + std::time::Duration::from_secs(1_600_000_000);
        let times = std::os::macos::fs::FileTimesExt::set_created(std::fs::FileTimes::new(), made);
        let file = std::fs::File::options().write(true).open(&f).unwrap();
        file.set_times(times).unwrap();
        atomic_write(&f, b"new").await.unwrap();
        assert_eq!(std::fs::read_to_string(&f).unwrap(), "new");
        let marks = run("/usr/bin/xattr", &["-l"]);
        assert!(marks.contains("Sent on Monday") && marks.contains("com.apple.FinderInfo"));
        assert!(!marks.contains("TextEncoding"), "{marks}");
        assert!(run("/bin/ls", &["-le"]).contains("everyone allow read"));
        assert_eq!(std::fs::metadata(&f).unwrap().created().unwrap(), made);

        // Read-only, or locked in Finder.
        for (on, off) in [
            (["/bin/chmod", "444"], ["/bin/chmod", "644"]),
            (["/usr/bin/chflags", "uchg"], ["/usr/bin/chflags", "nouchg"]),
        ] {
            run(on[0], &on[1..]);
            let e = atomic_write(&f, b"newer").await.unwrap_err();
            run(off[0], &off[1..]);
            assert!(e.starts_with("cv.resume is read-only. "), "{e}");
            assert_eq!(std::fs::read_to_string(&f).unwrap(), "new");
        }
        let _ = std::fs::remove_dir_all(&d);
    }

    // The two ways to write an accent are one name only on a Mac's disk.
    #[cfg(target_os = "macos")]
    #[test]
    fn a_file_has_one_name_however_it_is_reached() {
        let d = scratch("name");
        let (folder, link) = (d.join("Résumés"), d.join("link"));
        std::fs::create_dir(&folder).unwrap();
        std::os::unix::fs::symlink(&folder, &link).unwrap();
        std::fs::write(folder.join("Café.resume"), "").unwrap();
        let real = folder.join("Café.resume").canonicalize().unwrap();
        let ways = [
            "Résumés/Café.resume",
            "Re\u{301}sume\u{301}s/Cafe\u{301}.resume",
            "link/Cafe\u{301}.resume",
        ];
        for way in ways {
            assert_eq!(one_name(None, &d.join(way)), real);
            assert_eq!(one_name(Some(Path::new("/usr")), &d.join(way)), real);
            // In the open folder, as the list has it.
            let listed = one_name(Some(&link), &d.join(way));
            assert_eq!(listed, link.join(real.file_name().unwrap()));
        }
        assert_eq!(
            one_name(Some(&link), &d.join("gone.tex")),
            d.join("gone.tex")
        );

        let g = Granted::default();
        g.grant(&d.join(ways[2]));
        for way in ways {
            assert!(g.check(&d.join(way)).is_ok(), "{way}");
        }
        assert!(g.check(&folder.join("Other.resume")).is_err());
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn text_from_older_windows_is_read_right() {
        assert_eq!(
            decode(b"Caf\xe9 M\xfcller \x96 \x93Led\x94 a team, \x80 5"),
            "Café Müller – “Led” a team, € 5"
        );
        assert_eq!(decode("Café “x” 日本 🚀".as_bytes()), "Café “x” 日本 🚀");
        assert_eq!(decode("naïve \u{fffd}".as_bytes()), "naïve \u{fffd}");
        // Part one, part the other
        assert_eq!(decode(b"caf\xc3\xa9 caf\xe9"), "café café");
        assert_eq!(decode(b""), "");
    }

    #[cfg(unix)]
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

    #[cfg(unix)]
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
        let tmp = crate::test_dir().join(format!("rb-grant-{}", std::process::id()));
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

    // With the engine built for the Mac.
    #[cfg(target_os = "macos")]
    #[tokio::test]
    async fn exports_the_last_compiled_pdf() {
        use crate::compile;
        use std::sync::Arc;
        let root = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..");
        let src =
            std::fs::read_to_string(root.join("resources/templates/classic/main.tex")).unwrap();
        let work = crate::test_dir().join(format!("rb-export-{}", std::process::id()));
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
