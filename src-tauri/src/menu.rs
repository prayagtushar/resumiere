use std::path::Path;
#[cfg(mac)]
use tauri::menu::WINDOW_SUBMENU_ID;
use tauri::menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem, Submenu, HELP_SUBMENU_ID};
use tauri::{AppHandle, Emitter, Manager, Runtime};
use tauri_plugin_opener::OpenerExt;

const HOME: &str = "https://github.com/prayagtushar/resumiere";

/// File > Open Recent, whose items change while the app runs.
struct Recent<R: Runtime>(Submenu<R>);

/// Fills File > Open Recent. Files that aren't there are left out; ones with the same name say which folder they are in.
pub fn show_recents<R: Runtime>(app: &AppHandle<R>, list: &[String]) {
    let Some(recent) = app.try_state::<Recent<R>>() else {
        return;
    };
    let menu = &recent.0;
    let name = |p: &str| {
        let name = Path::new(p).file_name().unwrap_or_default();
        let name = name.to_string_lossy();
        name.strip_suffix(".resume").unwrap_or(&name).to_string()
    };
    let there: Vec<&String> = list.iter().filter(|p| Path::new(p).exists()).collect();
    let fill = || -> tauri::Result<()> {
        while !menu.items()?.is_empty() {
            menu.remove_at(0)?;
        }
        for p in &there {
            let same = there.iter().filter(|q| name(q) == name(p)).count() > 1;
            let folder = Path::new(p.as_str()).parent().and_then(Path::file_name);
            let label = match folder {
                Some(f) if same => format!("{} – {}", name(p), f.to_string_lossy()),
                _ => name(p),
            };
            menu.append(&MenuItem::with_id(
                app,
                format!("recent:{p}"),
                label,
                true,
                None::<&str>,
            )?)?;
        }
        if !there.is_empty() {
            menu.append(&PredefinedMenuItem::separator(app)?)?;
        }
        menu.append(&MenuItem::with_id(
            app,
            "clear-recents",
            "Clear Menu",
            !there.is_empty(),
            None::<&str>,
        )?)
    };
    let _ = fill();
}

/// The names File > Open Recent holds now (the self-test looks).
pub fn recents_shown<R: Runtime>(app: &AppHandle<R>) -> Vec<String> {
    let items = app
        .try_state::<Recent<R>>()
        .and_then(|r| r.0.items().ok())
        .unwrap_or_default();
    items
        .iter()
        .filter_map(|i| i.as_menuitem()?.text().ok())
        .collect()
}

/// The Mac's own lists of recent files: the Dock icon's menu, and Recent Items.
#[cfg(mac)]
pub fn note_recent<R: Runtime>(app: &AppHandle<R>, path: &str) {
    let passing = std::env::temp_dir();
    if [passing.canonicalize().ok(), Some(passing)]
        .iter()
        .flatten()
        .any(|p| Path::new(path).starts_with(p))
    {
        return;
    }
    let path = path.to_string();
    let _ = app.run_on_main_thread(move || {
        use objc2_app_kit::NSDocumentController;
        use objc2_foundation::{NSString, NSURL};
        if let Some(main) = objc2::MainThreadMarker::new() {
            let url = NSURL::fileURLWithPath(&NSString::from_str(&path));
            NSDocumentController::sharedDocumentController(main).noteNewRecentDocumentURL(&url);
        }
    });
}

/// Elsewhere File > Open Recent is the only list.
#[cfg(not(mac))]
pub fn note_recent<R: Runtime>(_app: &AppHandle<R>, _path: &str) {}

pub fn build<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let item =
        |id: &str, label: &str, accel: Option<&str>| MenuItem::with_id(app, id, label, true, accel);
    #[cfg(mac)]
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
            &item("export-pdf-as", "PDF to Another Folder…", None)?,
            &item("export-docx", "Word Document (.docx)…", None)?,
            &item("export-txt", "Plain Text (.txt)…", None)?,
            &PredefinedMenuItem::separator(app)?,
            &item("export-html", "Web Page (.html)…", None)?,
            &item("export-tex", "LaTeX Source (.tex)…", None)?,
            &item("export-md", "Markdown (.md)…", None)?,
            &item("export-json", "JSON Resume (.json)…", None)?,
        ],
    )?;
    let recent = Submenu::new(app, "Open Recent", true)?;
    app.manage(Recent(recent.clone()));
    let file = Submenu::with_items(
        app,
        "File",
        true,
        &[
            &item("new", "New…", Some("CmdOrCtrl+N"))?,
            &item(
                "new-application",
                "New Application…",
                Some("CmdOrCtrl+Shift+N"),
            )?,
            &item("job-button", "Save Jobs from Your Browser…", None)?,
            &item("open", "Open…", Some("CmdOrCtrl+O"))?,
            &recent,
            &item("import", "Import Resume…", Some("CmdOrCtrl+Shift+I"))?,
            &PredefinedMenuItem::separator(app)?,
            &item("save", "Save", Some("CmdOrCtrl+S"))?,
            &item("save-as", "Save As…", Some("CmdOrCtrl+Shift+S"))?,
            &PredefinedMenuItem::separator(app)?,
            &export,
            &item("forms", "Copy for Online Forms", None)?,
            &item("share", "Share…", None)?,
            &PredefinedMenuItem::separator(app)?,
            &item("versions", "Version History…", None)?,
            &item("compare", "Compare With…", None)?,
            &PredefinedMenuItem::separator(app)?,
            &item("print", "Print…", Some("CmdOrCtrl+P"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::close_window(app, None)?,
        ],
    )?;
    // Where no menu is called after the app, what the Mac has in that one goes where Windows has it: settings and
    // the way out under File, the rest under Help.
    #[cfg(not(mac))]
    file.append_items(&[
        &PredefinedMenuItem::separator(app)?,
        &item("settings", "Settings…", Some("CmdOrCtrl+,"))?,
        &PredefinedMenuItem::separator(app)?,
        &item(QUIT, "Exit", None)?,
    ])?;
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
            &PredefinedMenuItem::separator(app)?,
            &item("find", "Find…", Some("CmdOrCtrl+F"))?,
            &item("replace", "Find and Replace…", Some("CmdOrCtrl+Alt+F"))?,
            &item("find-next", "Find Next", Some("CmdOrCtrl+G"))?,
            &item("find-previous", "Find Previous", Some("CmdOrCtrl+Shift+G"))?,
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
            &item("review", "Review", Some("CmdOrCtrl+3"))?,
            &item("letter", "Cover Letter", Some("CmdOrCtrl+4"))?,
            &item("assistant", "Assistant", Some("CmdOrCtrl+5"))?,
            &item("job-match", "Job Match", Some("CmdOrCtrl+J"))?,
            &PredefinedMenuItem::separator(app)?,
            &item("applications", "Applications", Some("CmdOrCtrl+Shift+A"))?,
            // On Windows the key with its flag on it belongs to Windows.
            #[cfg(mac)]
            &item("sidebar", "Show/Hide Files", Some("Ctrl+Cmd+S"))?,
            #[cfg(not(mac))]
            &item("sidebar", "Show/Hide Files", Some("Ctrl+Alt+S"))?,
            &item("palette", "Search Commands…", Some("CmdOrCtrl+K"))?,
            &PredefinedMenuItem::separator(app)?,
            &item("zoom-in", "Zoom In", Some("CmdOrCtrl+="))?,
            &item("zoom-out", "Zoom Out", Some("CmdOrCtrl+-"))?,
            &item("zoom-reset", "Fit to Width", Some("CmdOrCtrl+0"))?,
            &item("show-in-pdf", "Show in PDF", Some("CmdOrCtrl+Shift+J"))?,
            &PredefinedMenuItem::separator(app)?,
            #[cfg(mac)]
            &PredefinedMenuItem::fullscreen(app, None)?,
            // The system's own item for this is on the Mac only.
            #[cfg(not(mac))]
            &item(FULL_SCREEN, "Full Screen", Some("F11"))?,
        ],
    )?;
    // By these names macOS finds them: it adds its own window commands to the one, and to the other a
    // field that searches every menu.
    #[cfg(mac)]
    let window = Submenu::with_id_and_items(
        app,
        WINDOW_SUBMENU_ID,
        "Window",
        true,
        &[
            &PredefinedMenuItem::minimize(app, None)?,
            &PredefinedMenuItem::maximize(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::close_window(app, None)?,
        ],
    )?;
    let help = Submenu::with_id_and_items(
        app,
        HELP_SUBMENU_ID,
        "Help",
        true,
        &[
            &item("help", "Résumière Help", None)?,
            &item("whats-new", "What’s New", None)?,
            &PredefinedMenuItem::separator(app)?,
            &item("report", "Report a Problem…", None)?,
        ],
    )?;
    #[cfg(mac)]
    return Menu::with_items(
        app,
        &[&app_menu, &file, &edit, &format, &view, &window, &help],
    );
    #[cfg(not(mac))]
    {
        // The Mac fills this window in from the app itself. Elsewhere it shows what it is given.
        let about = AboutMetadata {
            name: Some(app.package_info().name.clone()),
            version: Some(app.package_info().version.to_string()),
            website: Some(HOME.into()),
            ..Default::default()
        };
        help.append_items(&[
            &item("check-updates", "Check for Updates…", None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::about(app, Some("About Résumière"), Some(about))?,
        ])?;
        // No Window menu: a window's own buttons do all of that.
        Menu::with_items(app, &[&file, &edit, &format, &view, &help])
    }
}

/// Items the Mac has of its own, and that are made here where it hasn't.
#[cfg(not(mac))]
const QUIT: &str = "quit";
#[cfg(not(mac))]
const FULL_SCREEN: &str = "full-screen";

/// Does what such an item is for. True if it was one of them.
#[cfg(not(mac))]
fn done_here<R: Runtime>(app: &AppHandle<R>, id: &str) -> bool {
    match id {
        // Like closing the window: what was typed last is saved first, and the window says when it has been.
        QUIT => {
            if !crate::quit::first_save(app) {
                app.exit(0);
            }
        }
        FULL_SCREEN => {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.set_fullscreen(!w.is_fullscreen().unwrap_or(false));
            }
        }
        _ => return false,
    }
    true
}

/// The page a Help item opens in the browser.
fn page(id: &str) -> Option<String> {
    match id {
        "help" => Some(format!("{HOME}#features")),
        "whats-new" => Some(format!("{HOME}/releases")),
        "report" => Some(format!("{HOME}/issues/new")),
        _ => None,
    }
}

pub fn forward<R: Runtime>(app: &AppHandle<R>, id: &str) {
    if let Some(url) = page(id) {
        let _ = app.opener().open_url(url, None::<&str>);
        return;
    }
    #[cfg(not(mac))]
    if done_here(app, id) {
        return;
    }
    if id == "clear-recents" {
        crate::files::write_recents(app, &[]);
    }
    // Undo is for the window being typed in. Everything else happens in the main one.
    let forms = app
        .get_webview_window(crate::forms::LABEL)
        .filter(|w| w.is_focused().unwrap_or(false));
    if let (Some(w), "undo" | "redo") = (forms, id) {
        let _ = w.eval(format!("document.execCommand('{id}')"));
        return;
    }
    crate::bring_up(app);
    let _ = app.emit("menu-command", id);
}
