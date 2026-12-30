use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager, Runtime};

pub fn resources<R: Runtime>(app: &AppHandle<R>) -> PathBuf {
    // Started in Terminal by way of a symbolic link, Tauri names no folder.
    #[cfg(mac)]
    let or_else = |_| beside("../Resources");
    // Elsewhere they lie next to the program.
    #[cfg(not(mac))]
    let or_else = |_| beside("");
    app.path().resource_dir().unwrap_or_else(or_else)
}

/// A program that comes with the app, next to its own.
pub fn beside(name: &str) -> PathBuf {
    let exe = std::env::current_exe().expect("current exe");
    exe.parent().expect("exe dir").join(name)
}

pub fn tectonic() -> PathBuf {
    // "tectonic.exe" on Windows.
    beside(&format!("tectonic{}", std::env::consts::EXE_SUFFIX))
}

/// Where a path really leads: links followed, and every name as the disk has it.
pub fn real(path: &Path) -> std::io::Result<PathBuf> {
    path.canonicalize().map(plain)
}

/// Windows answers that question with "\\?\C:\…", which is the same place as "C:\…" but isn't equal to it, and
/// isn't what anybody expects to read. So the plain form it is.
#[cfg(windows)]
fn plain(path: PathBuf) -> PathBuf {
    let text = path.to_string_lossy();
    if let Some(shared) = text.strip_prefix(r"\\?\UNC\") {
        return PathBuf::from(format!(r"\\{shared}"));
    }
    match text.strip_prefix(r"\\?\") {
        // Only a drive's letter can go without it.
        Some(rest) if rest.as_bytes().get(1) == Some(&b':') => PathBuf::from(rest),
        _ => path,
    }
}

#[cfg(not(windows))]
fn plain(path: PathBuf) -> PathBuf {
    path
}

pub fn tex_cache<R: Runtime>(app: &AppHandle<R>) -> PathBuf {
    resources(app).join("tex-cache")
}

pub fn templates<R: Runtime>(app: &AppHandle<R>) -> PathBuf {
    resources(app).join("templates")
}

pub fn data<R: Runtime>(app: &AppHandle<R>) -> PathBuf {
    let dir = app.path().app_data_dir().expect("app data dir");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

pub fn fonts<R: Runtime>(app: &AppHandle<R>) -> PathBuf {
    let dir = data(app).join("fonts");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

pub fn safe_component(s: &str) -> bool {
    !s.is_empty()
        && s.chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}
