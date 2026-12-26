//! A small window with the resume in pieces, to click and copy. It floats over the
//! browser while an online application form is filled in.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, Runtime, State, WebviewUrl, WebviewWindowBuilder};

pub const LABEL: &str = "forms";
const WIDTH: f64 = 340.0;
const HEIGHT: f64 = 640.0;

#[derive(Default)]
pub struct Pieces {
    /// What the window shows, as the main window last sent it.
    shown: Mutex<String>,
    /// Something went from it into a form.
    used: AtomicBool,
}

impl Pieces {
    pub fn took_from(&self) {
        self.used.store(true, Ordering::Relaxed);
    }
}

/// Shows these pieces. With `open` the window comes up if it isn't there yet; without, only one
/// that is open changes. Returns whether there is one.
#[tauri::command]
pub async fn show_pieces<R: Runtime>(
    app: AppHandle<R>,
    pieces: State<'_, Pieces>,
    content: String,
    open: bool,
) -> Result<bool, String> {
    *pieces.shown.lock().unwrap() = content;
    if let Some(w) = app.get_webview_window(LABEL) {
        let _ = app.emit_to(LABEL, "pieces", ());
        if open {
            let _ = w.set_focus();
        }
        return Ok(true);
    }
    if !open {
        return Ok(false);
    }
    let main = app.get_webview_window("main");
    let theme = main.as_ref().and_then(|w| w.theme().ok());
    let mut window = WebviewWindowBuilder::new(&app, LABEL, WebviewUrl::App("forms.html".into()))
        .title("Copy for Online Forms")
        .inner_size(WIDTH, HEIGHT)
        .min_inner_size(280.0, 320.0)
        .minimizable(false)
        .maximizable(false)
        .always_on_top(true)
        .background_color(crate::settings::ground(theme))
        .visible_on_all_workspaces(true)
        // With the browser in front, the first click copies already.
        .accept_first_mouse(true);
    // At the right edge of the screen the app is on, where a form rarely is.
    let screen = main.and_then(|w| w.current_monitor().ok().flatten());
    if let Some(m) = screen {
        let at = m.position().to_logical::<f64>(m.scale_factor());
        let size = m.size().to_logical::<f64>(m.scale_factor());
        window = window.position(at.x + size.width - WIDTH - 16.0, at.y + 64.0);
    }
    pieces.used.store(false, Ordering::Relaxed);
    let window = window.build().map_err(|e| e.to_string())?;
    crate::remember_place(&window);
    Ok(true)
}

/// Tells the main window that this one is gone, and whether a form was filled in from it.
pub fn closed<R: Runtime>(app: &AppHandle<R>) {
    let used = app.state::<Pieces>().used.load(Ordering::Relaxed);
    let _ = app.emit_to("main", "forms-closed", used);
}

#[tauri::command]
pub fn pieces(pieces: State<'_, Pieces>) -> String {
    pieces.shown.lock().unwrap().clone()
}

/// One of the user's own answers to what forms ask every time: notice period, desired salary.
#[derive(serde::Deserialize)]
#[allow(dead_code)]
struct Answer {
    id: String,
    ask: String,
    say: String,
}
const MAX_ANSWERS: usize = 1_000_000;

/// The user's answers, kept on the Mac apart from any resume.
#[tauri::command]
pub fn answers<R: Runtime>(app: AppHandle<R>) -> String {
    std::fs::read_to_string(crate::paths::data(&app).join("answers.json")).unwrap_or_default()
}

#[tauri::command]
pub async fn keep_answers<R: Runtime>(app: AppHandle<R>, content: String) -> Result<(), String> {
    if !are_answers(&content) {
        return Err("That is more than can be kept here.".into());
    }
    let file = crate::paths::data(&app).join("answers.json");
    crate::files::atomic_write(&file, content.as_bytes()).await
}

fn are_answers(content: &str) -> bool {
    content.len() <= MAX_ANSWERS && serde_json::from_str::<Vec<Answer>>(content).is_ok()
}

/// Puts text on the clipboard. A web page may only do that while its window is in front.
#[tauri::command]
pub fn copy_text(pieces: State<'_, Pieces>, text: String) -> Result<(), String> {
    use objc2_app_kit::{NSPasteboard, NSPasteboardTypeString};
    use objc2_foundation::NSString;
    // Tests copy to a clipboard of their own.
    let board = match std::env::var("RB_CLIPBOARD") {
        Ok(name) => NSPasteboard::pasteboardWithName(&NSString::from_str(&name)),
        Err(_) => NSPasteboard::generalPasteboard(),
    };
    board.clearContents();
    let done = board.setString_forType(&NSString::from_str(&text), unsafe {
        NSPasteboardTypeString
    });
    if done {
        pieces.took_from();
        Ok(())
    } else {
        Err("macOS didn’t take the text. Try again.".into())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn only_answers_are_kept() {
        assert!(super::are_answers("[]"));
        assert!(super::are_answers(
            r#"[{"id":"a","ask":"Notice period","say":"Two weeks"}]"#
        ));
        assert!(!super::are_answers(r#"{"id":"a"}"#));
        assert!(!super::are_answers(&format!(
            r#"[{{"id":"a","ask":"b","say":"{}"}}]"#,
            "x".repeat(super::MAX_ANSWERS)
        )));
    }
}
