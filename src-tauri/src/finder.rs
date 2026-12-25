//! Finder-style file handling for the workspace sidebar: native drag-out to
//! other apps, and Copy/Paste through the system pasteboard (so files copied
//! here paste in Finder and the other way round).

use std::path::PathBuf;

/// Files the frontend may hand to macOS must be inside the open workspace.
fn checked<R: tauri::Runtime>(
    app: &tauri::AppHandle<R>,
    rels: &[String],
) -> Result<Vec<PathBuf>, String> {
    let ws = crate::workspace::current(app)?;
    let paths = rels
        .iter()
        .map(|r| ws.resolve(r))
        .collect::<Result<Vec<_>, _>>()?;
    if paths.is_empty() || paths.len() > 500 {
        return Err("Nothing to drag.".into());
    }
    Ok(paths)
}

/// Files the user actually dropped on the window most recently. Copying into
/// the workspace only accepts these or what's on the pasteboard, never a path
/// the web page made up.
static DROPPED: std::sync::Mutex<Vec<PathBuf>> = std::sync::Mutex::new(Vec::new());

pub fn record_drop(paths: &[PathBuf]) {
    *DROPPED.lock().unwrap() = paths.to_vec();
}

/// Whether every source came from the user's last drop or the pasteboard.
pub fn user_supplied(sources: &[String]) -> bool {
    let canon = |p: &std::path::Path| p.canonicalize().ok();
    let mut allowed: Vec<PathBuf> = DROPPED
        .lock()
        .unwrap()
        .iter()
        .filter_map(|p| canon(p))
        .collect();
    allowed.extend(
        pasteboard_files()
            .iter()
            .filter_map(|p| canon(std::path::Path::new(p))),
    );
    sources
        .iter()
        .all(|s| canon(std::path::Path::new(s)).is_some_and(|c| allowed.contains(&c)))
}

/// A resume's PDF is called after the person when it goes to another app, whatever its file is called here.
async fn renamed(files: Vec<PathBuf>, called: Option<String>) -> Result<Vec<PathBuf>, String> {
    let (Some(name), [file]) = (called, &files[..]) else {
        return Ok(files);
    };
    if file.file_name().is_some_and(|f| *f == *name) {
        return Ok(files);
    }
    let pdf = tokio::fs::read(file).await.map_err(|e| e.to_string())?;
    let copy = crate::share::write(name.trim_end_matches(".pdf"), &pdf).await;
    Ok(vec![copy.map_err(|e| e.to_string())?])
}

#[tauri::command]
pub async fn workspace_drag_out<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    window: tauri::WebviewWindow<R>,
    paths: Vec<String>,
    called: Option<String>,
) -> Result<(), String> {
    let files = renamed(checked(&app, &paths)?, called).await?;
    #[cfg(target_os = "macos")]
    {
        let view = window.ns_view().map_err(|e| e.to_string())? as usize;
        window
            .run_on_main_thread(move || unsafe { mac::start_drag(view as *mut _, &files) })
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "macos"))]
    let _ = (window, files);
    Ok(())
}

#[tauri::command]
pub async fn workspace_copy<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    paths: Vec<String>,
    called: Option<String>,
) -> Result<(), String> {
    let files = renamed(checked(&app, &paths)?, called).await?;
    #[cfg(target_os = "macos")]
    mac::write_pasteboard(&files);
    #[cfg(not(target_os = "macos"))]
    let _ = files;
    Ok(())
}

/// Absolute paths of files on the system pasteboard (copied here or in Finder).
#[tauri::command]
pub fn pasteboard_files() -> Vec<String> {
    #[cfg(target_os = "macos")]
    return mac::read_pasteboard();
    #[cfg(not(target_os = "macos"))]
    Vec::new()
}

#[cfg(target_os = "macos")]
mod mac {
    use objc2::rc::Retained;
    use objc2::runtime::{NSObject, NSObjectProtocol, ProtocolObject};
    use objc2::{define_class, msg_send, AllocAnyThread, MainThreadMarker, MainThreadOnly};
    use objc2_app_kit::{
        NSApplication, NSDragOperation, NSDraggingContext, NSDraggingItem, NSDraggingSession,
        NSDraggingSource, NSEvent, NSEventModifierFlags, NSEventType, NSPasteboard,
        NSPasteboardWriting, NSView, NSWorkspace,
    };
    use objc2_foundation::{NSArray, NSPoint, NSRect, NSSize, NSString, NSURL};
    use std::cell::RefCell;
    use std::path::PathBuf;

    define_class!(
        #[unsafe(super(NSObject))]
        #[thread_kind = MainThreadOnly]
        #[name = "ResumiereDragSource"]
        struct DragSource;

        unsafe impl NSObjectProtocol for DragSource {}

        unsafe impl NSDraggingSource for DragSource {
            #[unsafe(method(draggingSession:sourceOperationMaskForDraggingContext:))]
            fn op_mask(&self, _s: &NSDraggingSession, _c: NSDraggingContext) -> NSDragOperation {
                // Copy, never move: dragging a resume to the Desktop must not
                // take it out of the workspace.
                NSDragOperation::Copy
            }
        }
    );

    thread_local! {
        static SOURCE: RefCell<Option<Retained<DragSource>>> = const { RefCell::new(None) };
    }

    fn url(p: &std::path::Path) -> Retained<NSURL> {
        NSURL::fileURLWithPath(&NSString::from_str(&p.to_string_lossy()))
    }

    pub unsafe fn start_drag(view: *mut std::ffi::c_void, files: &[PathBuf]) {
        let Some(mtm) = MainThreadMarker::new() else {
            return;
        };
        let Some(view) = (view as *const NSView).as_ref() else {
            return;
        };
        // By now the button may be up again.
        let (Some(window), 1) = (view.window(), NSEvent::pressedMouseButtons() & 1) else {
            return;
        };
        // The last event is often one of the trackpad's own (how hard it is pressed), and no drag starts
        // from that. So it gets one of its own, for where the pointer is.
        let at = window.mouseLocationOutsideOfEventStream();
        let last = NSApplication::sharedApplication(mtm).currentEvent();
        let Some(event) = NSEvent::mouseEventWithType_location_modifierFlags_timestamp_windowNumber_context_eventNumber_clickCount_pressure(
            NSEventType::LeftMouseDragged,
            at,
            NSEventModifierFlags::empty(),
            last.map_or(0.0, |e| e.timestamp()),
            window.windowNumber(),
            None,
            0,
            1,
            1.0,
        ) else {
            return;
        };
        let at = view.convertPoint_fromView(at, None);
        let ws = NSWorkspace::sharedWorkspace();
        let items: Vec<Retained<NSDraggingItem>> = files
            .iter()
            .enumerate()
            .map(|(i, f)| {
                let writer = ProtocolObject::<dyn NSPasteboardWriting>::from_retained(url(f));
                let item =
                    NSDraggingItem::initWithPasteboardWriter(NSDraggingItem::alloc(), &writer);
                let icon = ws.iconForFile(&NSString::from_str(&f.to_string_lossy()));
                let off = (i as f64) * 6.0;
                let frame = NSRect::new(
                    NSPoint::new(at.x - 16.0 + off, at.y - 16.0 - off),
                    NSSize::new(32.0, 32.0),
                );
                item.setDraggingFrame_contents(frame, Some(&icon));
                item
            })
            .collect();
        let source = SOURCE.with(|s| {
            s.borrow_mut()
                .get_or_insert_with(|| {
                    let this = DragSource::alloc(mtm).set_ivars(());
                    msg_send![super(this), init]
                })
                .clone()
        });
        let source = ProtocolObject::<dyn NSDraggingSource>::from_ref(&*source);
        view.beginDraggingSessionWithItems_event_source(
            &NSArray::from_retained_slice(&items),
            &event,
            source,
        );
    }

    pub fn write_pasteboard(files: &[PathBuf]) {
        let pb = NSPasteboard::generalPasteboard();
        pb.clearContents();
        let urls: Vec<Retained<ProtocolObject<dyn NSPasteboardWriting>>> = files
            .iter()
            .map(|f| ProtocolObject::from_retained(url(f)))
            .collect();
        pb.writeObjects(&NSArray::from_retained_slice(&urls));
    }

    pub fn read_pasteboard() -> Vec<String> {
        let pb = NSPasteboard::generalPasteboard();
        let ty = NSString::from_str("public.file-url");
        // What kinds are there can always be asked; macOS may ask the user before the contents are read.
        if !pb.types().is_some_and(|t| t.containsObject(&ty)) {
            return vec![];
        }
        let Some(items) = pb.pasteboardItems() else {
            return vec![];
        };
        items
            .iter()
            .filter_map(|it| it.stringForType(&ty))
            .filter_map(|s| NSURL::URLWithString(&s))
            .filter_map(|u| u.path())
            .map(|p| p.to_string())
            .collect()
    }
}
