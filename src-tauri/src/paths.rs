use std::path::PathBuf;
use tauri::{AppHandle, Manager, Runtime};

pub fn resources<R: Runtime>(app: &AppHandle<R>) -> PathBuf {
    app.path().resource_dir().expect("resource dir")
}

pub fn tectonic() -> PathBuf {
    let exe = std::env::current_exe().expect("current exe");
    exe.parent().expect("exe dir").join("tectonic")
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
