//! "Save to Résumière", a button for the browser. On the page of a job it opens a link of this app's own with the page
//! in it. Any website can open such a link, so nothing in it is trusted: it fills in a form somebody looks over, no more.

use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, Runtime, State, Url};
use tauri_plugin_opener::OpenerExt;

/// The link of a job, in the scheme that `Info.plist` claims.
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
    // Left to itself, macOS opens it in whatever edits HTML files.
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

/// Elsewhere the links are claimed when the app is put on the computer, or not at all.
#[cfg(not(mac))]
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
