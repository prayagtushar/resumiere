use std::path::PathBuf;
use tauri::{AppHandle, Manager, Runtime};

pub fn resources<R: Runtime>(app: &AppHandle<R>) -> PathBuf {
    // Started in Terminal by way of a symbolic link, Tauri names no folder.
    app.path()
        .resource_dir()
        .unwrap_or_else(|_| beside("../Resources"))
}

/// A program that comes with the app, next to its own.
pub fn beside(name: &str) -> PathBuf {
    let exe = std::env::current_exe().expect("current exe");
    exe.parent().expect("exe dir").join(name)
}

pub fn tectonic() -> PathBuf {
    beside("tectonic")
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
