//! Quitting waits for what was typed last to get to its file.

#[cfg(mac)]
use std::sync::atomic::AtomicU32;
use std::sync::atomic::{AtomicBool, Ordering::SeqCst};
use tauri::{AppHandle, Emitter, Manager, Runtime, State};

/// How long the window gets to save. One that doesn't answer isn't waited for.
#[cfg(mac)]
const PATIENCE: std::time::Duration = std::time::Duration::from_secs(12);

#[derive(Default)]
pub struct Unsaved(AtomicBool);

/// macOS has asked whether the app may end, and waits for the answer: the number of that question. 0 for none.
#[cfg(mac)]
static ASKED: AtomicU32 = AtomicU32::new(0);

/// Has the window save first, if there is something to save. True when it has to be waited for.
pub fn first_save<R: Runtime>(app: &AppHandle<R>) -> bool {
    let unsaved = app.state::<Unsaved>().0.load(SeqCst);
    if unsaved {
        let _ = app.emit("quit-requested", ());
    }
    unsaved
}

#[tauri::command]
pub fn set_unsaved(state: State<'_, Unsaved>, unsaved: bool) {
    state.0.store(unsaved, SeqCst);
}

#[tauri::command]
pub fn quit_now(app: AppHandle, state: State<'_, Unsaved>, reopen: bool) {
    state.0.store(false, SeqCst);
    // Started the way Finder does it, the new window comes to the front. Tauri's own restart can leave it behind others.
    #[cfg(mac)]
    {
        let me = std::env::current_exe().unwrap_or_default();
        if let (true, Some(bundle)) = (reopen, me.ancestors().nth(3)) {
            let _ = std::process::Command::new("/usr/bin/open")
                .arg("-n")
                .arg(bundle)
                .spawn();
        }
    }
    #[cfg(not(mac))]
    if reopen {
        app.restart();
    }
    if !answer(&app, true) {
        app.exit(0);
    }
}

/// A question to the user is open. macOS would stop waiting at some point, so it is told no;
/// the app goes by itself once the question is answered.
#[tauri::command]
pub fn hold_quit(app: AppHandle) {
    answer(&app, false);
}

/// Tells macOS whether the app may end. False if it hasn't asked.
#[cfg(mac)]
fn answer(app: &AppHandle, may: bool) -> bool {
    let asked = ASKED.swap(0, SeqCst) != 0;
    if asked {
        let _ = app.run_on_main_thread(move || {
            if let Some(mtm) = objc2::MainThreadMarker::new() {
                objc2_app_kit::NSApplication::sharedApplication(mtm)
                    .replyToApplicationShouldTerminate(may);
            }
        });
    }
    asked
}

/// Only macOS asks. Elsewhere an app ends by its window being closed, which Tauri tells of.
#[cfg(not(mac))]
fn answer(_app: &AppHandle, _may: bool) -> bool {
    false
}

#[cfg(not(mac))]
pub fn ask_before_ending(_app: &AppHandle) {}

/// ⌘Q, Quit in the Dock and logging out end an app without a word to its windows, unless its delegate answers
/// `applicationShouldTerminate:`. Tauri's doesn't, so it is taught to.
#[cfg(mac)]
pub fn ask_before_ending(app: &AppHandle) {
    use objc2::runtime::{AnyObject, Sel};
    use objc2::{ffi, sel, MainThreadMarker};
    use objc2_app_kit::{NSApplication, NSApplicationTerminateReply as Reply};
    use std::sync::OnceLock;

    static APP: OnceLock<AppHandle> = OnceLock::new();
    static TIMES: AtomicU32 = AtomicU32::new(0);
    extern "C-unwind" fn may_end(_: &AnyObject, _: Sel, _: &AnyObject) -> Reply {
        let Some(app) = APP.get() else {
            return Reply::TerminateNow;
        };
        if ASKED.load(SeqCst) != 0 {
            return Reply::TerminateLater;
        }
        if !first_save(app) {
            return Reply::TerminateNow;
        }
        let this = TIMES.fetch_add(1, SeqCst) + 1;
        ASKED.store(this, SeqCst);
        std::thread::spawn(move || {
            std::thread::sleep(PATIENCE);
            if ASKED.load(SeqCst) == this {
                answer(app, true);
            }
        });
        Reply::TerminateLater
    }

    let _ = APP.set(app.clone());
    let Some(delegate) =
        MainThreadMarker::new().and_then(|mtm| NSApplication::sharedApplication(mtm).delegate())
    else {
        return;
    };
    let delegate: &AnyObject = delegate.as_ref();
    unsafe {
        ffi::class_addMethod(
            std::ptr::from_ref(delegate.class()).cast_mut(),
            sel!(applicationShouldTerminate:),
            std::mem::transmute::<
                extern "C-unwind" fn(&AnyObject, Sel, &AnyObject) -> Reply,
                objc2::runtime::Imp,
            >(may_end),
            c"Q@:@".as_ptr(),
        );
    }
}
