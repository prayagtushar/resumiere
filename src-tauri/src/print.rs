//! File > Print: the finished PDF goes to macOS's own print window.

use crate::compile::{last_pdf, CompileState};
use std::path::PathBuf;
use tauri::{AppHandle, Runtime, State, WebviewWindow};

/// Where the pages go: the print window over the app's own, or straight into a file (the self-test).
pub enum To {
    Window(usize),
    File(PathBuf),
}

#[tauri::command]
pub async fn print_pdf<R: Runtime>(
    app: AppHandle<R>,
    window: WebviewWindow<R>,
    state: State<'_, CompileState>,
    doc_id: String,
    title: String,
) -> Result<(), String> {
    let pdf = last_pdf(&state, &doc_id).ok_or("There is nothing to print yet.")?;
    let over = window.ns_window().map_err(|e| e.to_string())? as usize;
    print(&app, pdf, title, To::Window(over)).await
}

pub async fn print<R: Runtime>(
    app: &AppHandle<R>,
    pdf: Vec<u8>,
    title: String,
    to: To,
) -> Result<(), String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.run_on_main_thread(move || {
        let _ = tx.send(mac::print(&pdf, &title, to));
    })
    .map_err(|e| e.to_string())?;
    rx.await.map_err(|e| e.to_string())?
}

mod mac {
    use super::To;
    use objc2::rc::{Allocated, Retained};
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2::{msg_send, MainThreadMarker};
    use objc2_app_kit::{
        NSPrintInfo, NSPrintJobSavingURL, NSPrintOperation, NSPrintSaveJob, NSWindow,
    };
    use objc2_foundation::{ns_string, NSBundle, NSCopying, NSData, NSRect, NSString, NSURL};
    use std::cell::RefCell;

    /// PDFKit's scaling modes: as is, or shrunk onto a smaller sheet.
    const AS_IS: isize = 0;
    const SHRUNK: isize = 2;

    thread_local! {
        /// The pages must outlive the print window, which stays open after `print` returns.
        static PRINTING: RefCell<Option<Retained<AnyObject>>> = const { RefCell::new(None) };
    }

    pub fn print(pdf: &[u8], title: &str, to: To) -> Result<(), String> {
        let _main = MainThreadMarker::new().ok_or("Printing needs the main thread.")?;
        // Loaded on first use: starting the app doesn't need it.
        let kit =
            NSBundle::bundleWithPath(ns_string!("/System/Library/Frameworks/PDFKit.framework"));
        if !kit.is_some_and(|k| unsafe { k.load() }) {
            return Err("macOS couldn’t load its PDF printing.".into());
        }
        let class = AnyClass::get(c"PDFDocument").ok_or("macOS couldn’t load its PDF printing.")?;
        let info = NSPrintInfo::sharedPrintInfo().copy();
        let op: Option<Retained<NSPrintOperation>> = unsafe {
            let made: Allocated<AnyObject> = msg_send![class, alloc];
            let doc: Option<Retained<AnyObject>> =
                msg_send![made, initWithData: &*NSData::with_bytes(pdf)];
            let doc = doc.ok_or("The PDF can’t be printed.")?;
            let page: Option<Retained<AnyObject>> = msg_send![&doc, pageAtIndex: 0usize];
            let page = page.ok_or("The PDF has no pages.")?;
            let page: NSRect = msg_send![&page, boundsForBox: 0isize];
            // On its own paper a resume prints exactly as drawn; on another it shrinks to fit.
            let paper = info.paperSize();
            let same = (page.size.width - paper.width).abs() < 3.0
                && (page.size.height - paper.height).abs() < 3.0;
            let op = msg_send![&doc, printOperationForPrintInfo: &*info, scalingMode: if same { AS_IS } else { SHRUNK }, autoRotate: true];
            PRINTING.with(|p| *p.borrow_mut() = Some(doc));
            op
        };
        let op = op.ok_or("The PDF can’t be printed.")?;
        op.setJobTitle(Some(&NSString::from_str(title)));
        match to {
            To::Window(over) => unsafe {
                let over = (over as *const NSWindow)
                    .as_ref()
                    .ok_or("The window is gone.")?;
                op.runOperationModalForWindow_delegate_didRunSelector_contextInfo(
                    over,
                    None,
                    None,
                    std::ptr::null_mut(),
                );
            },
            To::File(path) => {
                let info = op.printInfo();
                unsafe {
                    info.setJobDisposition(NSPrintSaveJob);
                    let url = NSURL::fileURLWithPath(&NSString::from_str(&path.to_string_lossy()));
                    let _: () = msg_send![&info.dictionary(), setObject: &*url, forKey: NSPrintJobSavingURL];
                }
                op.setShowsPrintPanel(false);
                op.setShowsProgressPanel(false);
                if !op.runOperation() {
                    return Err("Printing to a file failed.".into());
                }
            }
        }
        Ok(())
    }
}
