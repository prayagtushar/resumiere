//! Share…: the finished PDF goes to Mail, Messages, AirDrop and so on, through the Mac's own menu.

use crate::compile::{last_pdf, CompileState};
use crate::workspace::valid_name;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{Runtime, State, WebviewWindow};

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
async fn write(name: &str, pdf: &[u8]) -> std::io::Result<PathBuf> {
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
