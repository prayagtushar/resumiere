//! Share…: the finished PDF goes to Mail, Messages, AirDrop and so on, through the Mac's own menu.

use crate::compile::{last_pdf, CompileState};
use crate::workspace::valid_name;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Runtime, State, WebviewWindow};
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
    let view = window.ns_view().map_err(|e| e.to_string())? as usize;
    window
        .run_on_main_thread(move || unsafe { mac::show(view as *const _, &file, at) })
        .map_err(|e| e.to_string())
}

/// The file stays until macOS empties its folder for temporary files: a message may be sent much later.
/// It has a folder of its own there, so what arrives is called just `name`.
pub async fn write(name: &str, pdf: &[u8]) -> std::io::Result<PathBuf> {
    let name = if valid_name(name) {
        name.trim()
    } else {
        "Resume"
    };
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    let dir = std::env::temp_dir().join(format!("resumiere-share-{}", now.as_nanos()));
    tokio::fs::create_dir_all(&dir).await?;
    let file = dir.join(format!("{name}.pdf"));
    tokio::fs::write(&file, pdf).await?;
    Ok(file)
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

fn mail_link(to: &str, subject: &str, body: &str) -> String {
    let part = |s: &str| -> String {
        s.replace('\n', "\r\n")
            .bytes()
            .map(|b| match b {
                b if b.is_ascii_alphanumeric() || b"-_.~@".contains(&b) => (b as char).to_string(),
                b => format!("%{b:02X}"),
            })
            .collect()
    };
    format!(
        "mailto:{}?subject={}&body={}",
        part(to),
        part(subject),
        part(body)
    )
}

mod mac {
    use objc2::rc::Retained;
    use objc2::runtime::AnyObject;
    use objc2::AnyThread;
    use objc2_app_kit::{NSSharingServicePicker, NSView};
    use objc2_foundation::{NSArray, NSPoint, NSRect, NSRectEdge, NSSize, NSString, NSURL};
    use std::cell::RefCell;
    use std::path::Path;

    thread_local! {
        /// Kept while its menu is open.
        static PICKER: RefCell<Option<Retained<NSSharingServicePicker>>> = const { RefCell::new(None) };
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
