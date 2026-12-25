use tauri::menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Emitter, Runtime};

pub fn build<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let item =
        |id: &str, label: &str, accel: Option<&str>| MenuItem::with_id(app, id, label, true, accel);
    let app_menu = Submenu::with_items(
        app,
        "Résumière",
        true,
        &[
            &PredefinedMenuItem::about(app, None, Some(AboutMetadata::default()))?,
            &PredefinedMenuItem::separator(app)?,
            &item("check-updates", "Check for Updates…", None)?,
            &item("settings", "Settings…", Some("CmdOrCtrl+,"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::services(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::hide(app, None)?,
            &PredefinedMenuItem::hide_others(app, None)?,
            &PredefinedMenuItem::show_all(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::quit(app, None)?,
        ],
    )?;
    let export = Submenu::with_items(
        app,
        "Export",
        true,
        &[
            &item("export-pdf", "PDF…", Some("CmdOrCtrl+E"))?,
            &item("export-docx", "Word Document (.docx)…", None)?,
            &item("export-txt", "Plain Text (.txt)…", None)?,
            &PredefinedMenuItem::separator(app)?,
            &item("export-html", "Web Page (.html)…", None)?,
            &item("export-tex", "LaTeX Source (.tex)…", None)?,
            &item("export-md", "Markdown (.md)…", None)?,
            &item("export-json", "JSON Resume (.json)…", None)?,
        ],
    )?;
    let file = Submenu::with_items(
        app,
        "File",
        true,
        &[
            &item("new", "New…", Some("CmdOrCtrl+N"))?,
            &item("open", "Open…", Some("CmdOrCtrl+O"))?,
            &item("import", "Import Resume…", Some("CmdOrCtrl+Shift+I"))?,
            &PredefinedMenuItem::separator(app)?,
            &item("save", "Save", Some("CmdOrCtrl+S"))?,
            &item("save-as", "Save As…", Some("CmdOrCtrl+Shift+S"))?,
            &PredefinedMenuItem::separator(app)?,
            &export,
            &PredefinedMenuItem::separator(app)?,
            &item("versions", "Version History…", None)?,
            &item("compare", "Compare With…", None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::close_window(app, None)?,
        ],
    )?;
    let edit = Submenu::with_items(
        app,
        "Edit",
        true,
        &[
            // Ours, not the system's: the form keeps its own history, across all its fields.
            &item("undo", "Undo", Some("CmdOrCtrl+Z"))?,
            &item("redo", "Redo", Some("CmdOrCtrl+Shift+Z"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::cut(app, None)?,
            &PredefinedMenuItem::copy(app, None)?,
            &PredefinedMenuItem::paste(app, None)?,
            &PredefinedMenuItem::select_all(app, None)?,
        ],
    )?;
    let format = Submenu::with_items(
        app,
        "Format",
        true,
        &[
            &item("bold", "Bold", Some("CmdOrCtrl+B"))?,
            &item("italic", "Italic", Some("CmdOrCtrl+I"))?,
            &item("link", "Add Link", Some("CmdOrCtrl+Shift+K"))?,
            &PredefinedMenuItem::separator(app)?,
            &item("fonts", "Fonts…", Some("CmdOrCtrl+T"))?,
            &item("toggle-mode", "Switch Form / LaTeX", Some("CmdOrCtrl+L"))?,
        ],
    )?;
    let view = Submenu::with_items(
        app,
        "View",
        true,
        &[
            &item("write", "Write", Some("CmdOrCtrl+1"))?,
            &item("design", "Design", Some("CmdOrCtrl+2"))?,
            &item("review", "Review", Some("CmdOrCtrl+R"))?,
            &item("letter", "Cover Letter", Some("CmdOrCtrl+4"))?,
            &item("job-match", "Job Match", Some("CmdOrCtrl+J"))?,
            &PredefinedMenuItem::separator(app)?,
            &item("applications", "Applications", Some("CmdOrCtrl+Shift+A"))?,
            &item("sidebar", "Show/Hide Files", Some("Ctrl+Cmd+S"))?,
            &item("palette", "Search Commands…", Some("CmdOrCtrl+K"))?,
            &PredefinedMenuItem::separator(app)?,
            &item("zoom-in", "Zoom In", Some("CmdOrCtrl+="))?,
            &item("zoom-out", "Zoom Out", Some("CmdOrCtrl+-"))?,
            &item("zoom-reset", "Fit to Width", Some("CmdOrCtrl+0"))?,
            &item("show-in-pdf", "Show in PDF", Some("CmdOrCtrl+Shift+J"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::fullscreen(app, None)?,
        ],
    )?;
    let window = Submenu::with_items(
        app,
        "Window",
        true,
        &[
            &PredefinedMenuItem::minimize(app, None)?,
            &PredefinedMenuItem::maximize(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::close_window(app, None)?,
        ],
    )?;
    Menu::with_items(app, &[&app_menu, &file, &edit, &format, &view, &window])
}

pub fn forward<R: Runtime>(app: &AppHandle<R>, id: &str) {
    let _ = app.emit("menu-command", id);
}
