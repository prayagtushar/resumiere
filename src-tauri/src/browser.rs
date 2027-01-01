//! "Save to Résumière", a button for the browser. On the page of a job it opens a link of this app's own with the page
//! in it. Any website can open such a link, so nothing in it is trusted: it fills in a form somebody looks over, no more.

use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, Runtime, State, Url};
use tauri_plugin_opener::OpenerExt;

/// The link of a job, in the scheme that `Info.plist` claims, and on Windows the registry.
const SCHEME: &str = "resumiere";
/// A page is at most a third of this. What is longer didn't come from the button.
const MOST: usize = 2_000_000;

#[derive(Debug, PartialEq, serde::Serialize)]
pub struct SentJob {
    /// Where the page is.
    link: String,
    /// What was to be seen of it, as simple HTML.
    page: String,
}

/// The job sent last, until the window asks for it. That may be a while: the app is started for it, too.
#[derive(Default)]
pub struct Sent(Mutex<Option<SentJob>>);

pub fn is_job(url: &Url) -> bool {
    url.scheme() == SCHEME
}

/// Whether a word the app was started with is a link of its own, whatever it says, and so never the name of a file.
#[cfg_attr(mac, allow(dead_code))]
pub fn is_link(arg: &str) -> bool {
    let start = arg.get(..SCHEME.len() + 1).unwrap_or_default();
    start.len() > SCHEME.len()
        && start.ends_with(':')
        && start[..SCHEME.len()].eq_ignore_ascii_case(SCHEME)
}

fn job_in(url: &Url) -> Option<SentJob> {
    if !is_job(url) || url.host_str() != Some("job") || url.as_str().len() > MOST * 3 {
        return None;
    }
    let said = |name: &str| {
        url.query_pairs()
            .find(|(k, _)| k == name)
            .map(|(_, v)| v.into_owned())
            .unwrap_or_default()
    };
    let link = said("link");
    let link = match Url::parse(&link) {
        Ok(l) if matches!(l.scheme(), "http" | "https") && link.len() < 4000 => link,
        // A page on this Mac, such as the one the button is taken from.
        _ => String::new(),
    };
    let page = said("page");
    (!page.trim().is_empty() && page.len() <= MOST).then_some(SentJob { link, page })
}

/// A post that somebody selected themselves, as the button sends one.
#[cfg_attr(not(mac), allow(dead_code))]
fn picked(text: &str) -> Option<SentJob> {
    let text = text.trim();
    let safe = text
        .replace("\r\n", "\n")
        .replace('&', "&#38;")
        .replace('<', "&#60;")
        .replace('>', "&#62;")
        .replace(['\n', '\r', '\u{2028}', '\u{2029}'], "<br>");
    (!text.is_empty() && safe.len() <= MOST).then(|| SentJob {
        link: String::new(),
        page: format!("<main data-picked>{safe}</main>"),
    })
}

pub fn received<R: Runtime>(app: &AppHandle<R>, url: &Url) {
    hand_over(app, job_in(url));
}

/// From the Services menu of another app: see services.rs.
#[cfg_attr(not(mac), allow(dead_code))]
pub fn selected<R: Runtime>(app: &AppHandle<R>, text: &str) {
    hand_over(app, picked(text));
}

fn hand_over<R: Runtime>(app: &AppHandle<R>, job: Option<SentJob>) {
    crate::bring_up(app);
    let Some(job) = job else { return };
    *app.state::<Sent>().0.lock().unwrap() = Some(job);
    let _ = app.emit_to("main", "job-sent", ());
}

#[tauri::command]
pub fn take_sent_job(sent: State<'_, Sent>) -> Option<SentJob> {
    sent.0.lock().unwrap().take()
}

/// The page the button is dragged from, in the user's browser.
#[tauri::command]
pub async fn job_button<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    if !crate::share::opens("resumiere://job") {
        claim();
    }
    let page: PathBuf = crate::paths::data(&app).join("Save jobs from your browser.html");
    tokio::fs::write(&page, include_str!("button.html"))
        .await
        .map_err(|e| e.to_string())?;
    // Left to itself, macOS opens it in whatever edits HTML files. Elsewhere no browser is named, and the system
    // opens the page in its own.
    let with = crate::share::opener_of("https://example.com");
    app.opener()
        .open_path(page.to_string_lossy(), with)
        .map_err(|e| e.to_string())
}

/// Tells macOS that links to a job are for this app. It knows by itself once it has seen the app, but after an update
/// that may take a while.
#[cfg(mac)]
fn claim() {
    #[link(name = "CoreServices", kind = "framework")]
    extern "C" {
        fn LSRegisterURL(url: *const std::ffi::c_void, update: u8) -> i32;
    }
    let bundle = objc2_foundation::NSBundle::mainBundle().bundleURL();
    // An NSURL is a CFURL.
    unsafe { LSRegisterURL(objc2::rc::Retained::as_ptr(&bundle).cast(), 1) };
}

/// Where Windows keeps, for one user, which program takes the links of a job.
#[cfg(windows)]
const KEY: &str = r"Software\Classes\resumiere";

/// What Windows runs for a link: this program, wherever it lies now, with the link as its one word.
#[cfg(windows)]
fn command() -> Option<std::ffi::OsString> {
    let mut command = std::ffi::OsString::from("\"");
    command.push(std::env::current_exe().ok()?);
    command.push("\" \"%1\"");
    Some(command)
}

/// Tells Windows that links to a job are for this app, for the user who runs it. No installer does that, and the
/// program may have been moved since it last said so.
#[cfg(windows)]
pub fn claim() {
    let Some(command) = command() else { return };
    // Both have to be there for a browser to offer the app.
    registry::write(KEY, None, "URL:Résumière".as_ref());
    registry::write(KEY, Some("URL Protocol"), "".as_ref());
    registry::write(&format!(r"{KEY}\shell\open\command"), None, &command);
}

/// Whether Windows knows that links to a job are for this app, and for the copy of it that runs.
#[cfg(windows)]
pub fn claimed() -> bool {
    let known = registry::read(&format!(r"{KEY}\shell\open\command"));
    known.is_some() && known == command()
}

/// The part of the registry that belongs to the user, which needs nobody's leave.
#[cfg(windows)]
mod registry {
    use std::ffi::{OsStr, OsString};
    use std::os::windows::ffi::{OsStrExt, OsStringExt};
    use std::ptr::{null, null_mut};
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegCreateKeyExW, RegGetValueW, RegSetValueExW, HKEY, HKEY_CURRENT_USER,
        KEY_SET_VALUE, REG_OPTION_NON_VOLATILE, REG_SZ, RRF_RT_REG_SZ,
    };

    /// No command is longer than Windows lets one be.
    const MOST: u32 = 2 * 32_768;

    /// Text as Windows reads it: in 16 bits, with a zero at its end.
    fn wide(text: &OsStr) -> Vec<u16> {
        text.encode_wide().chain(Some(0)).collect()
    }

    /// Sets a text of a key, the one without a name or one with, and makes the key if it isn't there.
    pub fn write(key: &str, name: Option<&str>, text: &OsStr) -> bool {
        let (key, text) = (wide(key.as_ref()), wide(text));
        let name = name.map(|n| wide(n.as_ref()));
        let name = name.as_ref().map_or(null(), |n| n.as_ptr());
        let mut open: HKEY = null_mut();
        let made = unsafe {
            RegCreateKeyExW(
                HKEY_CURRENT_USER,
                key.as_ptr(),
                0,
                null(),
                REG_OPTION_NON_VOLATILE,
                KEY_SET_VALUE,
                null(),
                &mut open,
                null_mut(),
            )
        };
        if made != ERROR_SUCCESS {
            return false;
        }
        // The length is in bytes, and the zero at the end is part of it.
        let bytes = (text.len() * 2) as u32;
        let set = unsafe { RegSetValueExW(open, name, 0, REG_SZ, text.as_ptr().cast(), bytes) };
        unsafe { RegCloseKey(open) };
        set == ERROR_SUCCESS
    }

    /// The text without a name of a key, if the key is there and holds one.
    pub fn read(key: &str) -> Option<OsString> {
        let key = wide(key.as_ref());
        let ask = |into: *mut u16, bytes: &mut u32| unsafe {
            RegGetValueW(
                HKEY_CURRENT_USER,
                key.as_ptr(),
                null(),
                RRF_RT_REG_SZ,
                null_mut(),
                into.cast(),
                bytes,
            )
        };
        let mut bytes = 0u32;
        if ask(null_mut(), &mut bytes) != ERROR_SUCCESS || bytes > MOST {
            return None;
        }
        // Room for one more than it says, should it have grown.
        let mut text = vec![0u16; bytes as usize / 2 + 1];
        bytes = (text.len() * 2) as u32;
        if ask(text.as_mut_ptr(), &mut bytes) != ERROR_SUCCESS {
            return None;
        }
        let end = text.iter().position(|&c| c == 0).unwrap_or(text.len());
        Some(OsString::from_wide(&text[..end]))
    }
}

/// Elsewhere the links are claimed when the app is put on the computer, or not at all.
#[cfg(all(not(mac), not(windows)))]
fn claim() {}

#[cfg(test)]
mod tests {
    use super::*;

    fn sent(url: &str) -> Option<SentJob> {
        job_in(&Url::parse(url).unwrap())
    }

    #[test]
    fn a_job_comes_with_its_page_and_where_that_is() {
        let job = sent("resumiere://job?v=1&link=https%3A%2F%2Fjobs.example.com%2F1%3Fa%3Db&page=%3Ch1%3ECook%20%26%20Baker%3C%2Fh1%3E%0A%E2%82%B9").unwrap();
        assert_eq!(job.link, "https://jobs.example.com/1?a=b");
        assert_eq!(job.page, "<h1>Cook & Baker</h1>\n₹");
    }

    #[test]
    fn a_link_is_one_to_a_web_page_or_none() {
        for no in [
            "file%3A%2F%2F%2Fetc%2Fhosts",
            "javascript%3Aalert(1)",
            "resumiere%3A%2F%2Fjob",
            "jobs",
            "",
        ] {
            let job = sent(&format!("resumiere://job?link={no}&page=Cook")).unwrap();
            assert_eq!(job.link, "", "{no}");
        }
        let long = format!(
            "resumiere://job?link=https%3A%2F%2Fa.example%2F{}&page=Cook",
            "a".repeat(5000)
        );
        assert_eq!(sent(&long).unwrap().link, "");
    }

    #[test]
    fn nothing_else_is_a_job() {
        for no in [
            "resumiere://job",
            "resumiere://job?page=%20",
            "resumiere://open?page=Cook",
            "resumiere:job?page=Cook",
            "https://job?page=Cook",
            "file:///job?page=Cook",
        ] {
            assert_eq!(sent(no), None, "{no}");
        }
        assert_eq!(
            sent(&format!("resumiere://job?page={}", "a".repeat(MOST + 1))),
            None
        );
        assert!(sent(&format!("resumiere://job?page={}", "a".repeat(600_000))).is_some());
    }

    #[test]
    fn a_link_of_the_app_is_known_before_it_is_read() {
        for yes in [
            "resumiere://job?page=Cook",
            "RESUMIERE://job",
            "resumiere:",
            "Resumiere:\\job",
        ] {
            assert!(is_link(yes), "{yes}");
        }
        for no in [
            "",
            "resumiere",
            "resumiere.resume",
            "résumière://job",
            "resumieres://job",
            "C:\\resumiere://job",
            " resumiere://job",
        ] {
            assert!(!is_link(no), "{no}");
        }
    }

    #[test]
    fn a_selected_post_is_only_text() {
        let job = picked(" Cook & Baker\r\n<b>The Alder Room</b>\nPortland \n").unwrap();
        assert_eq!(job.link, "");
        assert_eq!(
            job.page,
            "<main data-picked>Cook &#38; Baker<br>&#60;b&#62;The Alder Room&#60;/b&#62;<br>Portland</main>"
        );
        assert_eq!(picked(" \n "), None);
        assert_eq!(picked(&"a".repeat(MOST + 1)), None);
    }

    #[test]
    fn the_button_says_what_this_app_listens_to() {
        let page = include_str!("button.html");
        assert!(page.contains("`resumiere://job?v=1&link=${"));
        assert!(include_str!("../Info.plist").contains("<string>resumiere</string>"));
    }
}
