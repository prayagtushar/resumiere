//! Share the finished PDF through the Mac's share menu or the Windows Share window.
//! On other platforms, or if Windows can't share the file, open its folder with the PDF selected.

use crate::compile::{last_pdf, CompileState};
use crate::workspace::valid_name;
use base64::Engine;
use std::path::PathBuf;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, Runtime, State, WebviewWindow};
use tauri_plugin_opener::OpenerExt;

/// `at` is where the button is that opens the menu: left, top, width and height in the page.
#[tauri::command]
pub async fn share_pdf<R: Runtime>(
    window: WebviewWindow<R>,
    state: State<'_, CompileState>,
    doc_id: String,
    name: String,
    at: [f64; 4],
) -> Result<(), String> {
    let pdf = last_pdf(&state, &doc_id).ok_or("There is nothing to share yet.")?;
    let file = write(&name, &pdf).await.map_err(|e| e.to_string())?;
    #[cfg(mac)]
    {
        let view = window.ns_view().map_err(|e| e.to_string())? as usize;
        window
            .run_on_main_thread(move || unsafe { mac::show(view as *const _, &file, at) })
            .map_err(|e| e.to_string())
    }
    #[cfg(all(not(mac), windows))]
    {
        let _ = at;
        match shown(window.app_handle(), &file, &name).await {
            Ok(()) => Ok(()),
            Err(_) => in_finder(window.app_handle(), &file),
        }
    }
    // From its folder the file can be dragged or sent anywhere.
    #[cfg(all(not(mac), not(windows)))]
    {
        let _ = at;
        in_finder(window.app_handle(), &file)
    }
}

#[cfg(all(not(mac), windows))]
mod win;

/// Open Windows Share over the main window once the PDF is ready.
#[cfg(all(not(mac), windows))]
async fn shown<R: Runtime>(
    app: &AppHandle<R>,
    file: &std::path::Path,
    title: &str,
) -> Result<(), String> {
    let window = app
        .get_webview_window("main")
        .ok_or("The main window is closed.")?;
    let path = file.to_path_buf();
    let storage = tauri::async_runtime::spawn_blocking(move || win::file(&path))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.message())?;
    let main = window.clone();
    let app = app.clone();
    let path = file.to_path_buf();
    let title = title.to_string();
    let (tx, rx) = tokio::sync::oneshot::channel();
    window
        .run_on_main_thread(move || {
            // Windows can ask for the PDF after the Share window has opened.
            let fallback = move || {
                let _ = in_finder(&app, &path);
            };
            let result = main.hwnd().map_err(|e| e.to_string()).and_then(|hwnd| {
                win::show(hwnd, storage, &title, fallback).map_err(|e| e.message())
            });
            let _ = tx.send(result);
        })
        .map_err(|e| e.to_string())?;
    rx.await.map_err(|e| e.to_string())?
}

/// For the self-test: the Share window over the app's own, with a finished page in it.
#[cfg(all(not(mac), windows))]
pub async fn try_window<R: Runtime>(app: &AppHandle<R>, pdf: &[u8]) -> Result<(), String> {
    let file = write("Jane Doe", pdf).await.map_err(|e| e.to_string())?;
    shown(app, &file, "Jane Doe").await
}

/// For the self-test: whether Windows asked for the file, and got it.
#[cfg(all(not(mac), windows))]
pub fn given() -> Option<Result<(), String>> {
    win::given()
}

/// The file stays in the system's temporary folder because a message may be sent much later.
/// It has a folder of its own there, so what arrives is called just `name`.
pub async fn write(name: &str, pdf: &[u8]) -> std::io::Result<PathBuf> {
    write_as(name, "pdf", pdf).await
}

async fn write_as(name: &str, kind: &str, bytes: &[u8]) -> std::io::Result<PathBuf> {
    let name = if valid_name(name) {
        name.trim()
    } else {
        "Resume"
    };
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    // The clock alone may say the same twice.
    static NEXT: AtomicUsize = AtomicUsize::new(0);
    let n = NEXT.fetch_add(1, Ordering::Relaxed);
    let dir = std::env::temp_dir().join(format!("resumiere-share-{}-{n}", now.as_nanos()));
    tokio::fs::create_dir_all(&dir).await?;
    let file = dir.join(format!("{name}.{kind}"));
    tokio::fs::write(&file, bytes).await?;
    Ok(file)
}

/// What goes out: the finished PDF, or the Word file its window made for somebody who asks for one.
async fn outgoing(
    state: &CompileState,
    doc_id: &str,
    name: &str,
    word: Option<String>,
) -> Result<PathBuf, String> {
    let file = match word {
        Some(word) => {
            let docx = base64::engine::general_purpose::STANDARD
                .decode(word)
                .ok()
                .filter(|b| b.starts_with(b"PK\x03\x04"))
                .ok_or("That is not a Word file.")?;
            write_as(name, "docx", &docx).await
        }
        None => {
            let pdf = last_pdf(state, doc_id).ok_or("There is nothing to send yet.")?;
            write(name, &pdf).await
        }
    };
    file.map_err(|e| e.to_string())
}

/// A new message in the user's own mail app, for them to look over and send.
#[tauri::command]
pub fn write_mail<R: Runtime>(
    app: AppHandle<R>,
    to: String,
    subject: String,
    body: String,
) -> Result<(), String> {
    app.opener()
        .open_url(mail_link(&to, &subject, &body), None::<&str>)
        .map_err(|e| e.to_string())
}

/// What opens when somebody writes an email.
#[derive(Debug, PartialEq, serde::Serialize)]
pub struct MailApp {
    /// "Mail", or the browser of someone whose email is a web page. Empty when nothing does.
    name: String,
    /// It takes a file along with the message.
    attaches: bool,
}

#[tauri::command]
pub fn mail_app() -> MailApp {
    #[cfg(mac)]
    return mac::mail_app();
    // Which program writes the mail is not asked here, and none is handed a file: the folder with it opens instead.
    #[cfg(not(mac))]
    MailApp {
        name: String::new(),
        attaches: false,
    }
}

/// A new message to send a resume with. The file is attached where the mail app takes one; otherwise
/// Finder shows it, to be dragged into the message. True when it is attached.
#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn mail_pdf<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, CompileState>,
    doc_id: String,
    name: String,
    to: String,
    subject: String,
    body: String,
    word: Option<String>,
) -> Result<bool, String> {
    let file = outgoing(&state, &doc_id, &name, word).await?;
    #[cfg(mac)]
    if mac::mail_app().attaches {
        let (tx, rx) = tokio::sync::oneshot::channel();
        let (file, to, subject, body) = (file.clone(), to.clone(), subject.clone(), body.clone());
        app.run_on_main_thread(move || {
            let _ = tx.send(unsafe { mac::compose(&file, &to, &subject, &body) });
        })
        .map_err(|e| e.to_string())?;
        if rx.await.unwrap_or(false) {
            return Ok(true);
        }
    }
    write_mail(app.clone(), to, subject, body)?;
    // The browser comes to the front first, then the file on top of it.
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
    in_finder(&app, &file)?;
    Ok(false)
}

/// A chat in WhatsApp with the message typed but not sent: in its app where there is one, otherwise on its page.
/// Finder shows the file, to be dragged into the chat.
#[tauri::command]
pub async fn chat_pdf<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, CompileState>,
    doc_id: String,
    name: String,
    to: String,
    body: String,
    word: Option<String>,
) -> Result<(), String> {
    let link = chat_link(&to, &body, opens("whatsapp://send"))
        .ok_or("That is not a whole phone number.")?;
    let file = outgoing(&state, &doc_id, &name, word).await?;
    app.opener()
        .open_url(link, None::<&str>)
        .map_err(|e| e.to_string())?;
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
    in_finder(&app, &file)
}

/// The finished file in Finder, called what it is sent as.
#[tauri::command]
pub async fn show_pdf<R: Runtime>(
    window: WebviewWindow<R>,
    state: State<'_, CompileState>,
    pieces: State<'_, crate::forms::Pieces>,
    doc_id: String,
    name: String,
    word: Option<String>,
) -> Result<(), String> {
    let file = outgoing(&state, &doc_id, &name, word).await?;
    if window.label() == crate::forms::LABEL {
        pieces.took_from();
    }
    in_finder(window.app_handle(), &file)
}

/// The finished file on its way to another window, with the pointer.
#[tauri::command]
pub async fn drag_pdf<R: Runtime>(
    window: WebviewWindow<R>,
    state: State<'_, CompileState>,
    pieces: State<'_, crate::forms::Pieces>,
    doc_id: String,
    name: String,
    word: Option<String>,
) -> Result<(), String> {
    let file = outgoing(&state, &doc_id, &name, word).await?;
    if window.label() == crate::forms::LABEL {
        pieces.took_from();
    }
    crate::finder::drag_out(&window, vec![file])
}

/// The folder the file is in, with the file picked out.
fn in_finder<R: Runtime>(app: &AppHandle<R>, file: &std::path::Path) -> Result<(), String> {
    #[cfg(mac)]
    {
        let _ = app;
        std::process::Command::new("/usr/bin/open")
            .arg("-R")
            .arg(file)
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    #[cfg(not(mac))]
    app.opener()
        .reveal_item_in_dir(file)
        .map_err(|e| e.to_string())
}

/// A job post the user saved the address of, in their browser. Nothing but the web opens this way.
#[tauri::command]
pub fn open_link<R: Runtime>(app: AppHandle<R>, url: String) -> Result<(), String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("That is not a web address.".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| e.to_string())
}

/// The last day to apply, or an interview, for the user's calendar app. It asks before it adds anything.
#[tauri::command]
pub async fn add_day<R: Runtime>(
    app: AppHandle<R>,
    name: String,
    event: String,
) -> Result<(), String> {
    let file = day_file(&name, &event).await?;
    app.opener()
        .open_path(file.to_string_lossy(), None::<&str>)
        .map_err(|e| e.to_string())
}

async fn day_file(name: &str, event: &str) -> Result<PathBuf, String> {
    if !event.starts_with("BEGIN:VCALENDAR\r\n") || event.len() > 64 * 1024 {
        return Err("That is not a calendar event.".into());
    }
    write_as(name, "ics", event.as_bytes())
        .await
        .map_err(|e| e.to_string())
}

#[cfg(mac)]
pub use mac::opener_of;
/// The app that takes such links. Only the Mac tells; elsewhere it is left to the system to find one.
#[cfg(not(mac))]
pub fn opener_of(_link: &str) -> Option<String> {
    None
}
/// Whether an app on this computer takes such links. Off the Mac that is known only of the app's own, on Windows.
pub fn opens(link: &str) -> bool {
    #[cfg(windows)]
    if crate::browser::is_link(link) {
        return crate::browser::claimed();
    }
    opener_of(link).is_some()
}

fn encoded(s: &str) -> String {
    s.bytes()
        .map(|b| match b {
            b if b.is_ascii_alphanumeric() || b"-_.~@".contains(&b) => (b as char).to_string(),
            b => format!("%{b:02X}"),
        })
        .collect()
}

/// The number has its country in front, as WhatsApp wants it. None when it can't be a whole one.
fn chat_link(to: &str, body: &str, app: bool) -> Option<String> {
    let number: String = to.chars().filter(char::is_ascii_digit).collect();
    if !(8..=15).contains(&number.len()) {
        return None;
    }
    let text = encoded(body);
    Some(if app {
        format!("whatsapp://send?phone={number}&text={text}")
    } else {
        format!("https://wa.me/{number}?text={text}")
    })
}

fn mail_link(to: &str, subject: &str, body: &str) -> String {
    let part = |s: &str| encoded(&s.replace('\n', "\r\n"));
    format!(
        "mailto:{}?subject={}&body={}",
        part(to),
        part(subject),
        part(body)
    )
}

#[cfg(mac)]
mod mac {
    use objc2::rc::Retained;
    use objc2::runtime::AnyObject;
    use objc2::AnyThread;
    use objc2_app_kit::{
        NSSharingService, NSSharingServiceNameComposeEmail, NSSharingServicePicker, NSView,
        NSWorkspace,
    };
    use objc2_foundation::{
        NSArray, NSBundle, NSPoint, NSRect, NSRectEdge, NSSize, NSString, NSURL,
    };
    use std::cell::RefCell;
    use std::path::Path;

    thread_local! {
        /// Kept while its menu is open.
        static PICKER: RefCell<Option<Retained<NSSharingServicePicker>>> = const { RefCell::new(None) };
        /// Kept while it hands over a message.
        static SERVICE: RefCell<Option<Retained<NSSharingService>>> = const { RefCell::new(None) };
    }

    /// The app that takes such links.
    pub fn opener_of(link: &str) -> Option<String> {
        let link = NSURL::URLWithString(&NSString::from_str(link))?;
        let app = NSWorkspace::sharedWorkspace().URLForApplicationToOpenURL(&link)?;
        Some(app.path()?.to_string())
    }

    pub fn mail_app() -> super::MailApp {
        let none = super::MailApp {
            name: String::new(),
            attaches: false,
        };
        let Some(link) = NSURL::URLWithString(&NSString::from_str("mailto:a@example.com")) else {
            return none;
        };
        let Some(app) = NSWorkspace::sharedWorkspace().URLForApplicationToOpenURL(&link) else {
            return none;
        };
        let name = app
            .path()
            .map(|p| p.to_string())
            .and_then(|p| Some(Path::new(&p).file_stem()?.to_string_lossy().into_owned()));
        super::MailApp {
            name: name.unwrap_or_default(),
            // Others may take part in sharing too, but only of this one is it certain.
            attaches: NSBundle::bundleWithURL(&app)
                .and_then(|b| b.bundleIdentifier())
                .is_some_and(|id| id.to_string() == "com.apple.mail"),
        }
    }

    /// A message in Mail with the file attached. False when Mail doesn't take it.
    pub unsafe fn compose(file: &Path, to: &str, subject: &str, body: &str) -> bool {
        let Some(mail) = NSSharingService::sharingServiceNamed(NSSharingServiceNameComposeEmail)
        else {
            return false;
        };
        let text = NSString::from_str(body);
        let url = NSURL::fileURLWithPath(&NSString::from_str(&file.to_string_lossy()));
        let (text, url): (&AnyObject, &AnyObject) = (&text, &url);
        let items = NSArray::from_slice(&[text, url]);
        if !mail.canPerformWithItems(Some(&items)) {
            return false;
        }
        if !to.trim().is_empty() {
            let to = NSArray::from_retained_slice(&[NSString::from_str(to.trim())]);
            mail.setRecipients(Some(&to));
        }
        mail.setSubject(Some(&NSString::from_str(subject)));
        mail.performWithItems(&items);
        SERVICE.with(|s| *s.borrow_mut() = Some(mail));
        true
    }

    pub unsafe fn show(view: *const NSView, file: &Path, [x, y, w, h]: [f64; 4]) {
        let Some(view) = view.as_ref() else { return };
        let url = NSURL::fileURLWithPath(&NSString::from_str(&file.to_string_lossy()));
        let url: &AnyObject = &url;
        let items = NSArray::from_slice(&[url]);
        let picker = NSSharingServicePicker::initWithItems(NSSharingServicePicker::alloc(), &items);
        // The page counts from the top, most views from the bottom.
        let (y, under) = if view.isFlipped() {
            (y, NSRectEdge::MaxY)
        } else {
            (view.bounds().size.height - y - h, NSRectEdge::MinY)
        };
        let button = NSRect::new(NSPoint::new(x, y), NSSize::new(w, h));
        picker.showRelativeToRect_ofView_preferredEdge(button, view, under);
        PICKER.with(|p| *p.borrow_mut() = Some(picker));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_message_survives_the_trip_to_mail() {
        assert_eq!(
            mail_link("ana@example.com", "Hi & bye?", "One\n\nTwo – 50% + more"),
            "mailto:ana@example.com?subject=Hi%20%26%20bye%3F&body=One%0D%0A%0D%0ATwo%20%E2%80%93%2050%25%20%2B%20more"
        );
    }

    #[test]
    fn a_chat_goes_to_a_whole_number_and_nowhere_else() {
        assert_eq!(
            chat_link("+91 98765 43210", "Hi & bye?\nTwo", false).unwrap(),
            "https://wa.me/919876543210?text=Hi%20%26%20bye%3F%0ATwo"
        );
        assert_eq!(
            chat_link("919876543210", "Hi", true).unwrap(),
            "whatsapp://send?phone=919876543210&text=Hi"
        );
        for no in ["", "12345", "ana@example.com", "1234567890123456"] {
            assert!(chat_link(no, "Hi", false).is_none(), "{no}");
        }
        // Whatever else is typed there, only its digits get out.
        assert_eq!(
            chat_link("98765 43210&text=x#/../", "", false).unwrap(),
            "https://wa.me/9876543210?text="
        );
        #[cfg(mac)]
        assert!(opens("https://example.com") && !opens("no-such-scheme-0417://x"));
    }

    #[cfg(mac)]
    #[test]
    fn only_mail_is_trusted_with_a_file() {
        let app = mac::mail_app();
        assert!(!app.name.contains('/') && !app.name.ends_with(".app"));
        assert!(!app.attaches || app.name == "Mail");
    }

    #[tokio::test]
    async fn only_an_event_goes_to_the_calendar() {
        let event = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n";
        let file = day_file("Interview ICU Nurse", event).await.unwrap();
        assert_eq!(file.file_name().unwrap(), "Interview ICU Nurse.ics");
        assert_eq!(std::fs::read_to_string(&file).unwrap(), event);
        std::fs::remove_dir_all(file.parent().unwrap()).unwrap();
        assert!(day_file("x", "#!/bin/sh").await.is_err());
        assert!(day_file("x", &event.repeat(2000)).await.is_err());
    }

    #[tokio::test]
    async fn word_goes_out_when_they_ask_for_it_and_nothing_else_does() {
        let state = CompileState::default();
        let b64 = |b: &[u8]| Some(base64::engine::general_purpose::STANDARD.encode(b));
        let file = outgoing(&state, "x", "Robin Hale Resume", b64(b"PK\x03\x04rest"))
            .await
            .unwrap();
        assert_eq!(file.file_name().unwrap(), "Robin Hale Resume.docx");
        assert_eq!(std::fs::read(&file).unwrap(), b"PK\x03\x04rest");
        std::fs::remove_dir_all(file.parent().unwrap()).unwrap();
        for no in [
            b64(b"#!/bin/sh"),
            b64(b""),
            Some("not base64!".into()),
            None,
        ] {
            assert!(outgoing(&state, "x", "Resume", no).await.is_err());
        }
    }

    #[tokio::test]
    async fn the_file_is_called_what_it_was_given() {
        let file = write("Robin Hale Resume", b"%PDF-1.5").await.unwrap();
        assert_eq!(file.file_name().unwrap(), "Robin Hale Resume.pdf");
        assert_eq!(std::fs::read(&file).unwrap(), b"%PDF-1.5");
        let odd = write("../../etc/passwd", b"x").await.unwrap();
        assert_eq!(odd.file_name().unwrap(), "Resume.pdf");
        assert!(odd.starts_with(std::env::temp_dir()));
        for f in [file, odd] {
            std::fs::remove_dir_all(f.parent().unwrap()).unwrap();
        }
    }
}
