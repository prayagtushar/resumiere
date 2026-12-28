//! "Save Job to Résumière" in the Services menu of every app: a post somebody has selected in an email, a chat, a page or
//! a PDF comes over without being copied. `Info.plist` puts it into that menu and names the message and the port below.

use tauri::{AppHandle, Runtime};

#[cfg(target_os = "macos")]
pub fn offer<R: Runtime>(app: &AppHandle<R>) {
    use objc2::rc::Retained;
    use objc2::MainThreadMarker;
    use objc2_foundation::NSString;
    use std::ffi::c_void;

    #[link(name = "AppKit", kind = "framework")]
    extern "C" {
        fn NSRegisterServicesProvider(provider: *const c_void, port: *const c_void);
        fn NSUpdateDynamicServices();
    }

    let Some(mtm) = MainThreadMarker::new() else {
        return;
    };
    let handle = app.clone();
    let provider = mac::Provider::new(
        mtm,
        Box::new(move |text| crate::browser::selected(&handle, &text)),
    );
    let port = NSString::from_str(PORT);
    // It answers for as long as the app runs.
    unsafe {
        NSRegisterServicesProvider(
            Retained::into_raw(provider).cast(),
            Retained::as_ptr(&port).cast(),
        )
    };
    // Otherwise the menu has it only after the next login.
    std::thread::spawn(|| unsafe { NSUpdateDynamicServices() });
}
#[cfg(not(target_os = "macos"))]
pub fn offer<R: Runtime>(_app: &AppHandle<R>) {}

/// `NSPortName` in `Info.plist`.
#[cfg(target_os = "macos")]
const PORT: &str = "resumiere";

#[cfg(target_os = "macos")]
mod mac {
    use objc2::rc::Retained;
    use objc2::runtime::{NSObject, NSObjectProtocol};
    use objc2::{define_class, msg_send, DefinedClass, MainThreadMarker, MainThreadOnly};
    use objc2_app_kit::{NSPasteboard, NSPasteboardTypeString};
    use objc2_foundation::NSString;

    pub struct Ivars {
        selected: Box<dyn Fn(String)>,
    }

    define_class!(
        #[unsafe(super(NSObject))]
        #[thread_kind = MainThreadOnly]
        #[name = "ResumiereServices"]
        #[ivars = Ivars]
        pub struct Provider;

        unsafe impl NSObjectProtocol for Provider {}

        impl Provider {
            /// `NSMessage` in `Info.plist`.
            #[unsafe(method(saveJob:userData:error:))]
            fn save_job(&self, board: &NSPasteboard, _data: Option<&NSString>, _error: *mut *mut NSString) {
                if let Some(text) = board.stringForType(unsafe { NSPasteboardTypeString }) {
                    (self.ivars().selected)(text.to_string());
                }
            }
        }
    );

    impl Provider {
        pub fn new(mtm: MainThreadMarker, selected: Box<dyn Fn(String)>) -> Retained<Self> {
            let this = Self::alloc(mtm).set_ivars(Ivars { selected });
            unsafe { msg_send![super(this), init] }
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_menu_asks_for_what_this_app_answers() {
        let plist = include_str!("../Info.plist");
        assert!(plist.contains("<string>saveJob</string>"));
        assert!(plist.contains(&format!("<string>{}</string>", super::PORT)));
        // Without this one, macOS knows the service but doesn't show it.
        assert!(plist.contains("<key>NSRequiredContext</key>"));
    }
}
