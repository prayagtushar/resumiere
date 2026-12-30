//! Space on a file of the list: a look at it in the panel Finder has for that. A resume is shown as the page it prints as.
//! Where there is no such panel, the file opens in the app that is set for its kind.

use crate::compile::{last_pdf, CompileState};
use tauri::{AppHandle, State};

/// Shows the page drawn last under `doc_id`, or without one the file itself. What is shown already is put away,
/// unless this is to `follow` the list, one file after the other.
#[tauri::command]
pub async fn quick_look(
    app: AppHandle,
    state: State<'_, CompileState>,
    path: String,
    doc_id: Option<String>,
    follow: bool,
) -> Result<(), String> {
    let mut file = crate::workspace::current(&app)?.resolve(&path)?;
    if let Some(id) = doc_id {
        let pdf = last_pdf(&state, &id).ok_or("There is no page to show yet.")?;
        let name = file.file_stem().unwrap_or_default().to_string_lossy();
        file = crate::share::write(&name, &pdf)
            .await
            .map_err(|e| e.to_string())?;
    }
    #[cfg(mac)]
    {
        let (tx, rx) = tokio::sync::oneshot::channel();
        let handle = app.clone();
        app.run_on_main_thread(move || {
            let _ = tx.send(mac::show(&handle, path, &file, follow));
        })
        .map_err(|e| e.to_string())?;
        rx.await.map_err(|e| e.to_string())?
    }
    // Moving along the list is for a panel that follows it. Another window for every file passed would be a nuisance.
    #[cfg(not(mac))]
    {
        if follow {
            return Ok(());
        }
        crate::files::open_with_its_app(&file)
    }
}

#[cfg(mac)]
mod mac {
    use objc2::rc::Retained;
    use objc2::runtime::{AnyClass, AnyObject, Bool, Imp, Sel};
    use objc2::{ffi, msg_send, sel, MainThreadMarker};
    use objc2_app_kit::{NSApplication, NSEvent, NSEventType};
    use objc2_foundation::{ns_string, NSBundle, NSString, NSURL};
    use std::cell::RefCell;
    use std::ffi::CStr;
    use std::path::Path;
    use std::sync::OnceLock;
    use tauri::{AppHandle, Emitter};

    static APP: OnceLock<AppHandle> = OnceLock::new();
    const ARROW_DOWN: u16 = 125;
    const ARROW_UP: u16 = 126;

    thread_local! {
        /// What the panel shows: its place in the list, and the file.
        static SHOWN: RefCell<Option<(String, Retained<NSURL>)>> = const { RefCell::new(None) };
    }

    pub fn show(app: &AppHandle, path: String, file: &Path, follow: bool) -> Result<(), String> {
        const NONE: &str = "macOS couldn’t open its Quick Look.";
        let mtm = MainThreadMarker::new().ok_or(NONE)?;
        if APP.set(app.clone()).is_ok() {
            teach(mtm);
        }
        let panel = panel().ok_or(NONE)?;
        let open: bool = unsafe { msg_send![&panel, isVisible] };
        if open && !follow && SHOWN.with_borrow(|s| s.as_ref().is_some_and(|(p, _)| *p == path)) {
            unsafe {
                let _: () = msg_send![&panel, orderOut: None::<&AnyObject>];
            }
            return Ok(());
        }
        // Moving along the list is for a panel that is still there.
        if follow && !open {
            return Ok(());
        }
        let url = NSURL::fileURLWithPath(&NSString::from_str(&file.to_string_lossy()));
        // The last one is let go of only after the panel has.
        let _last = SHOWN.replace(Some((path, url)));
        unsafe {
            if open {
                let _: () = msg_send![&panel, reloadData];
            }
            let _: () = msg_send![&panel, makeKeyAndOrderFront: None::<&AnyObject>];
        }
        Ok(())
    }

    /// There is one for the whole app. Loaded on first use: starting doesn't need it.
    fn panel() -> Option<Retained<AnyObject>> {
        let kit =
            NSBundle::bundleWithPath(ns_string!("/System/Library/Frameworks/Quartz.framework"))?;
        if !unsafe { kit.load() } {
            return None;
        }
        let class = AnyClass::get(c"QLPreviewPanel")?;
        unsafe { msg_send![class, sharedPreviewPanel] }
    }

    extern "C-unwind" fn accepts(_: &AnyObject, _: Sel, _: &AnyObject) -> Bool {
        SHOWN.with_borrow(|s| s.is_some()).into()
    }
    extern "C-unwind" fn begin(me: &AnyObject, _: Sel, panel: &AnyObject) {
        unsafe {
            let _: () = msg_send![panel, setDataSource: me];
            let _: () = msg_send![panel, setDelegate: me];
        }
    }
    extern "C-unwind" fn end(_: &AnyObject, _: Sel, panel: &AnyObject) {
        unsafe {
            let _: () = msg_send![panel, setDataSource: None::<&AnyObject>];
            let _: () = msg_send![panel, setDelegate: None::<&AnyObject>];
        }
    }
    extern "C-unwind" fn count(_: &AnyObject, _: Sel, _: &AnyObject) -> isize {
        SHOWN.with_borrow(|s| s.is_some()).into()
    }
    extern "C-unwind" fn item(_: &AnyObject, _: Sel, _: &AnyObject, _: isize) -> *const AnyObject {
        SHOWN.with_borrow(|s| match s {
            Some((_, url)) => Retained::autorelease_ptr(url.clone()).cast(),
            None => std::ptr::null(),
        })
    }
    /// The arrow keys go on in the list, as they do in Finder.
    extern "C-unwind" fn key(_: &AnyObject, _: Sel, _: &AnyObject, event: &NSEvent) -> Bool {
        let by = match (event.r#type(), event.keyCode()) {
            (NSEventType::KeyDown, ARROW_DOWN) => 1,
            (NSEventType::KeyDown, ARROW_UP) => -1,
            _ => return Bool::NO,
        };
        if let Some(app) = APP.get() {
            let _ = app.emit("look-step", by);
        }
        Bool::YES
    }

    /// The panel looks for somebody to tell it what to show, last of all at the app's delegate. Tauri's is taught to.
    fn teach(mtm: MainThreadMarker) {
        let Some(delegate) = NSApplication::sharedApplication(mtm).delegate() else {
            return;
        };
        let delegate: &AnyObject = delegate.as_ref();
        let class = std::ptr::from_ref(delegate.class()).cast_mut();
        type Told = extern "C-unwind" fn(&AnyObject, Sel, &AnyObject);
        type Asked<T> = extern "C-unwind" fn(&AnyObject, Sel, &AnyObject) -> T;
        type AskedFor<A, T> = extern "C-unwind" fn(&AnyObject, Sel, &AnyObject, A) -> T;
        unsafe {
            let methods: [(Sel, Imp, &CStr); 6] = [
                (
                    sel!(acceptsPreviewPanelControl:),
                    std::mem::transmute::<Asked<Bool>, Imp>(accepts),
                    c"B@:@",
                ),
                (
                    sel!(beginPreviewPanelControl:),
                    std::mem::transmute::<Told, Imp>(begin),
                    c"v@:@",
                ),
                (
                    sel!(endPreviewPanelControl:),
                    std::mem::transmute::<Told, Imp>(end),
                    c"v@:@",
                ),
                (
                    sel!(numberOfPreviewItemsInPreviewPanel:),
                    std::mem::transmute::<Asked<isize>, Imp>(count),
                    c"q@:@",
                ),
                (
                    sel!(previewPanel:previewItemAtIndex:),
                    std::mem::transmute::<AskedFor<isize, *const AnyObject>, Imp>(item),
                    c"@@:@q",
                ),
                (
                    sel!(previewPanel:handleEvent:),
                    std::mem::transmute::<AskedFor<&NSEvent, Bool>, Imp>(key),
                    c"B@:@@",
                ),
            ];
            for (name, does, types) in methods {
                ffi::class_addMethod(class, name, does, types.as_ptr());
            }
        }
    }
}
