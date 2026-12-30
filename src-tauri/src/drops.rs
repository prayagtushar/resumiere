//! What is dragged onto a window. Tauri takes every drag away from the page, for the sake of files, so nothing else
//! could be dropped into a text box, nor moved from one place in it to another. Words and links go to the page again.
//! And Tauri knows only files that exist. Those attached to an email are written when they are let go of.

use std::path::Path;
use tauri::WebviewWindow;

/// What the folders for files that were only promised are called. macOS clears them away after some days.
const FOR_NOW: &str = "resumiere-drop-";

/// Whether it lies in one of those.
pub fn for_now(path: &Path) -> bool {
    path.components()
        .any(|c| c.as_os_str().to_string_lossy().starts_with(FOR_NOW))
}

#[cfg(mac)]
pub fn listen(window: &WebviewWindow) {
    let main = window.clone();
    let _ = window.with_webview(move |w| mac::teach(w.inner().cast(), main));
}

/// Elsewhere Tauri's own handling of dropped files is all there is.
#[cfg(not(mac))]
pub fn listen(_window: &WebviewWindow) {}

/// Files that were only promised are there now: told to the page as any others are.
#[cfg(mac)]
fn arrived(window: &WebviewWindow, paths: &[std::path::PathBuf], (x, y): (f64, f64)) {
    use tauri::{Emitter, Manager};
    crate::finder::record_drop(paths);
    let granted = window.state::<crate::files::Granted>();
    for p in paths {
        granted.grant(p);
    }
    let _ = window.emit_to(
        tauri::EventTarget::webview(window.label()),
        "tauri://drag-drop",
        serde_json::json!({ "paths": paths, "position": { "x": x, "y": y } }),
    );
}

#[cfg(mac)]
mod mac {
    use block2::RcBlock;
    use objc2::rc::Retained;
    use objc2::runtime::{AnyObject, Bool, Imp, Sel};
    use objc2::{msg_send, sel, ClassType};
    use objc2_app_kit::{NSDragOperation, NSFilePromiseReceiver, NSPasteboard, NSView};
    use objc2_foundation::{
        ns_string, NSArray, NSDictionary, NSError, NSOperationQueue, NSPoint, NSString, NSURL,
    };
    use std::cell::Cell;
    use std::mem::transmute;
    use std::path::PathBuf;
    use std::ptr::NonNull;
    use std::sync::{Arc, Mutex, OnceLock};
    use tauri::WebviewWindow;

    /// What answers a drag: when it comes in, moves on, leaves again and is let go of.
    struct Answers {
        entered: Imp,
        updated: Imp,
        exited: Imp,
        perform: Imp,
    }
    static TAURI: OnceLock<Answers> = OnceLock::new();
    static WEBKIT: OnceLock<Answers> = OnceLock::new();
    static MAIN: OnceLock<WebviewWindow> = OnceLock::new();

    thread_local! {
        /// The drag over the window brings files.
        static FILES: Cell<bool> = const { Cell::new(true) };
        /// They are only promised so far.
        static PROMISED: Cell<bool> = const { Cell::new(false) };
    }
    fn whose() -> &'static Answers {
        let by = if FILES.get() { &TAURI } else { &WEBKIT };
        by.get().expect("set before the first drag")
    }

    type Which = extern "C-unwind" fn(&AnyObject, Sel, &AnyObject) -> NSDragOperation;
    type Told = extern "C-unwind" fn(&AnyObject, Sel, Option<&AnyObject>);
    type Done = extern "C-unwind" fn(&AnyObject, Sel, &AnyObject) -> Bool;

    extern "C-unwind" fn entered(me: &AnyObject, cmd: Sel, drag: &AnyObject) -> NSDragOperation {
        let board: Retained<NSPasteboard> = unsafe { msg_send![drag, draggingPasteboard] };
        let files = NSArray::from_slice(&[
            ns_string!("public.file-url"),
            ns_string!("NSFilenamesPboardType"),
        ]);
        let there = board.availableTypeFromArray(&files).is_some();
        PROMISED.set(!there && board.availableTypeFromArray(&promises()).is_some());
        FILES.set(there || PROMISED.get());
        unsafe { transmute::<Imp, Which>(whose().entered)(me, cmd, drag) }
    }
    extern "C-unwind" fn updated(me: &AnyObject, cmd: Sel, drag: &AnyObject) -> NSDragOperation {
        unsafe { transmute::<Imp, Which>(whose().updated)(me, cmd, drag) }
    }
    extern "C-unwind" fn exited(me: &AnyObject, cmd: Sel, drag: Option<&AnyObject>) {
        unsafe { transmute::<Imp, Told>(whose().exited)(me, cmd, drag) }
    }
    extern "C-unwind" fn perform(me: &AnyObject, cmd: Sel, drag: &AnyObject) -> Bool {
        if PROMISED.replace(false) {
            receive(me, drag);
        }
        unsafe { transmute::<Imp, Done>(whose().perform)(me, cmd, drag) }
    }

    fn promises() -> Retained<NSArray<NSString>> {
        NSFilePromiseReceiver::readableDraggedTypes()
    }

    /// Has them written to a folder for the time being.
    fn receive(view: &AnyObject, drag: &AnyObject) {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default();
        let dir = std::env::temp_dir().join(format!("{}{}", super::FOR_NOW, now.as_nanos()));
        let (Some(window), Ok(())) = (MAIN.get(), std::fs::create_dir_all(&dir)) else {
            return;
        };
        let dir = NSURL::fileURLWithPath(&NSString::from_str(&dir.to_string_lossy()));
        unsafe {
            let at: NSPoint = msg_send![drag, draggingLocation];
            let height = (*std::ptr::from_ref(view).cast::<NSView>())
                .frame()
                .size
                .height;
            let at = (at.x, height - at.y);
            let board: Retained<NSPasteboard> = msg_send![drag, draggingPasteboard];
            let classes = NSArray::from_slice(&[NSFilePromiseReceiver::class()]);
            let all = board.readObjectsForClasses_options(&classes, None);
            let all: Vec<Retained<NSFilePromiseReceiver>> = all
                .iter()
                .flatten()
                .filter_map(|o| o.downcast().ok())
                .collect();
            // Told once all of them are there, or have failed.
            let got = Arc::new(Mutex::new((all.len(), Vec::<PathBuf>::new())));
            let queue = NSOperationQueue::new();
            for one in all {
                let got = got.clone();
                let done = RcBlock::new(move |file: NonNull<NSURL>, error: *mut NSError| {
                    let mut got = got.lock().unwrap();
                    if let (true, Some(path)) = (error.is_null(), file.as_ref().path()) {
                        got.1.push(path.to_string().into());
                    }
                    got.0 = got.0.saturating_sub(1);
                    if got.0 == 0 && !got.1.is_empty() {
                        super::arrived(window, &std::mem::take(&mut got.1), at);
                    }
                });
                one.receivePromisedFilesAtDestination_options_operationQueue_reader(
                    &dir,
                    &NSDictionary::new(),
                    &queue,
                    &done,
                );
            }
        }
    }

    /// Every window's web view is of the one class Tauri made of WebKit's, so this is for all of them.
    pub fn teach(view: *const AnyObject, main: WebviewWindow) {
        unsafe {
            let view = &*view.cast::<NSView>();
            view.registerForDraggedTypes(
                &view
                    .registeredDraggedTypes()
                    .arrayByAddingObjectsFromArray(&promises()),
            );
        }
        let _ = MAIN.set(main);
        let mut class = unsafe { &*view }.class();
        let webkit = loop {
            match class.superclass() {
                Some(up) if up.name() == c"WKWebView" => break up,
                Some(up) => class = up,
                None => return,
            }
        };
        if TAURI.get().is_some() {
            return;
        }
        let names = [
            sel!(draggingEntered:),
            sel!(draggingUpdated:),
            sel!(draggingExited:),
            sel!(performDragOperation:),
        ];
        let answers = |class: &objc2::runtime::AnyClass| -> Option<Answers> {
            let [entered, updated, exited, perform] = names.map(|n| class.instance_method(n));
            Some(Answers {
                entered: entered?.implementation(),
                updated: updated?.implementation(),
                exited: exited?.implementation(),
                perform: perform?.implementation(),
            })
        };
        let (Some(tauri), Some(page)) = (answers(class), answers(webkit)) else {
            return;
        };
        let (_, _) = (TAURI.set(tauri), WEBKIT.set(page));
        unsafe {
            let ours = [
                transmute::<Which, Imp>(entered),
                transmute::<Which, Imp>(updated),
                transmute::<Told, Imp>(exited),
                transmute::<Done, Imp>(perform),
            ];
            for (name, does) in names.into_iter().zip(ours) {
                if let Some(method) = class.instance_method(name) {
                    method.set_implementation(does);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_what_lies_there_for_now() {
        let there = "/private/var/folders/x/T/resumiere-drop-17/cv.resume";
        assert!(for_now(Path::new(there)));
        assert!(!for_now(Path::new(
            "/Users/dana/Documents/resumiere/cv.resume"
        )));
    }
}
