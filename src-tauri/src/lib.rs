mod agents;
mod ai;
mod apple;
mod browser;
mod compile;
#[cfg(windows)]
mod contained;
mod diagnostics;
mod drawn;
mod drops;
mod files;
mod finder;
mod fontfmt;
mod fonts;
mod forms;
mod github;
mod importer;
mod join;
mod look;
mod menu;
mod ocr;
mod page;
mod paths;
mod pdf_text;
mod print;
mod programs;
mod quit;
mod seal;
mod services;
mod settings;
mod share;
mod spell;
mod trash;
mod updates;
mod versions;
mod workspace;

use tauri::{Manager, RunEvent};

#[cfg(test)]
static TEST_DIR: std::sync::OnceLock<std::path::PathBuf> = std::sync::OnceLock::new();
/// Where the tests write: one folder for the whole run, gone when it ends.
#[cfg(test)]
pub(crate) fn test_dir() -> std::path::PathBuf {
    #[cfg(unix)]
    extern "C" fn clear() {
        if let Some(dir) = TEST_DIR.get() {
            let _ = std::fs::remove_dir_all(dir);
        }
    }
    let make = || {
        let dir = std::env::temp_dir().join(format!("resumiere-tests-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        // Where there is no such hook, the system's own tidying of its temporary folder has to do.
        #[cfg(unix)]
        unsafe {
            libc::atexit(clear)
        };
        dir
    };
    TEST_DIR.get_or_init(make).clone()
}

/// Opens a window where it was left, and as large. macOS keeps that by the window's name, and sees to it
/// that it is on a screen that is there.
#[cfg(mac)]
fn remember_place<R: tauri::Runtime>(window: &tauri::WebviewWindow<R>) {
    let w = window.clone();
    let _ = window.run_on_main_thread(move || {
        let Ok(ns) = w.ns_window() else { return };
        let ns = unsafe { &*ns.cast::<objc2_app_kit::NSWindow>() };
        let name = objc2_foundation::NSString::from_str(w.label());
        ns.setFrameUsingName(&name);
        ns.setFrameAutosaveName(&name);
    });
}

/// Elsewhere the app keeps that itself: see `place`. The self-test leaves the window as it was made.
#[cfg(not(mac))]
fn remember_place<R: tauri::Runtime>(window: &tauri::WebviewWindow<R>) {
    if !self_test() {
        place::restore(&window.as_ref().window());
    }
}

/// Whether the app was started to try itself out and end, not for somebody to use.
fn self_test() -> bool {
    std::env::var("RB_SMOKE").as_deref() == Ok("1")
}

/// What a word the app is started with asks for.
#[cfg(not(mac))]
#[derive(Debug, PartialEq)]
enum Asked {
    /// A job from the browser: see browser.rs.
    Link(tauri::Url),
    /// A file to open, which is there.
    File(std::path::PathBuf),
}

/// All that the words the app is started with ask for. A name that isn't a whole path is one in the folder `from`.
/// Windows starts the app for a link with that link alone, so beside a link nothing else is believed: what
/// looks like a file's name there was put into the link by whoever wrote it.
#[cfg(not(mac))]
#[cfg_attr(target_os = "macos", allow(dead_code))]
fn asked<I>(words: I, from: &std::path::Path) -> Vec<Asked>
where
    I: IntoIterator<Item = std::ffi::OsString>,
{
    let words: Vec<_> = words.into_iter().collect();
    let mut links = words
        .iter()
        .filter_map(|w| w.to_str())
        .filter(|w| browser::is_link(w))
        .peekable();
    if links.peek().is_some() {
        let link = links.find_map(|w| tauri::Url::parse(w).ok());
        return link.map(Asked::Link).into_iter().collect();
    }
    let files = words.iter().map(|w| from.join(w)).filter(|p| p.is_file());
    files.map(Asked::File).collect()
}

/// Does what the app is asked for at its start, or what a second copy was asked for before it ended.
#[cfg(not(mac))]
#[cfg_attr(target_os = "macos", allow(dead_code))]
fn open_asked<R, I>(app: &tauri::AppHandle<R>, words: I, from: &std::path::Path)
where
    R: tauri::Runtime,
    I: IntoIterator<Item = std::ffi::OsString>,
{
    for one in asked(words, from) {
        match one {
            Asked::Link(url) => browser::received(app, &url),
            Asked::File(path) => files::handle_open_request(app, path),
        }
    }
}

/// Keeps the app to one running copy. A second one hands over what it was started with and ends; the first
/// comes to the front and opens that as if it were its own.
#[cfg(not(target_os = "macos"))]
fn one_copy<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri_plugin_single_instance::init(|app, words, folder| {
        bring_up(app);
        // The first word is the program itself.
        let words = words.into_iter().skip(1).map(std::ffi::OsString::from);
        open_asked(app, words, std::path::Path::new(&folder));
    })
}

/// Where the main window was left and how large, on systems that don't keep that for an app. All of it is in the
/// screens' own points, which a window's place and a screen's are both given in.
#[cfg(not(mac))]
mod place {
    use serde::{Deserialize, Serialize};
    use std::path::PathBuf;
    use std::sync::Mutex;
    use std::time::{Duration, Instant};
    use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, Runtime, Window};

    const FILE: &str = "window.json";
    /// A window that is dragged says where it is many times a second. It is written down once it rests.
    const WAIT: Duration = Duration::from_millis(400);
    /// No window is smaller or larger than these, and none is further out. Windows puts one it has made
    /// small at -32000.
    const SIDES: std::ops::RangeInclusive<u32> = 200..=20_000;
    const FAR: i32 = 30_000;

    /// A window as it is when it is neither made small nor fills its screen, and whether it filled it.
    #[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
    pub struct Place {
        x: i32,
        y: i32,
        width: u32,
        height: u32,
        #[serde(default)]
        maximized: bool,
        /// How many points the screen it was on had to one of the app's.
        scale: f64,
    }

    /// A screen that is attached now.
    #[derive(Clone, Copy, Debug, PartialEq)]
    pub struct Screen {
        pub x: i32,
        pub y: i32,
        pub width: u32,
        pub height: u32,
        pub scale: f64,
    }

    /// What a window says of itself at one moment.
    #[derive(Clone, Copy, Debug, PartialEq)]
    pub enum Seen {
        /// Made small, or over the whole screen with nothing around it: nothing to keep.
        Away,
        Maximized,
        At(Place),
    }

    #[derive(Default)]
    struct Last {
        /// Not in the self-test, and not before the window is where it is to be.
        on: bool,
        file: PathBuf,
        place: Option<Place>,
        written: Option<Place>,
        /// Not to be written before this.
        due: Option<Instant>,
        waiting: bool,
    }

    #[derive(Default)]
    pub struct Kept(Mutex<Last>);

    /// Whether a place can be one of a window at all.
    fn sane(p: &Place) -> bool {
        let scale = p.scale.is_finite() && (0.5..=10.0).contains(&p.scale);
        let near = (-FAR..=FAR).contains(&p.x) && (-FAR..=FAR).contains(&p.y);
        scale && near && SIDES.contains(&p.width) && SIDES.contains(&p.height)
    }

    /// The place a file holds. None if it is damaged or says what no window is.
    pub fn read(text: &str) -> Option<Place> {
        serde_json::from_str::<Place>(text).ok().filter(sane)
    }

    /// How much of a stretch from `a`, `len` long, lies in the stretch from `b`, `within` long.
    fn shared(a: i32, len: u32, b: i32, within: u32) -> i64 {
        let (a, b) = (i64::from(a), i64::from(b));
        let end = (a + i64::from(len)).min(b + i64::from(within));
        (end - a.max(b)).max(0)
    }

    /// The screen a window is on: it is no larger, more than half of it lies there, and so does its upper edge,
    /// which it is moved by.
    fn screen_of(p: &Place, screens: &[Screen]) -> Option<Screen> {
        let all = i64::from(p.width) * i64::from(p.height);
        let on = |s: &&Screen| {
            let part = shared(p.x, p.width, s.x, s.width) * shared(p.y, p.height, s.y, s.height);
            // A window at the very top stands a little above it, where its edge can't be seen.
            let top = shared(p.y + 16, 1, s.y, s.height) > 0;
            // Its frame is a little wider than what is seen of it.
            let fits = p.width <= s.width + 32 && p.height <= s.height + 32;
            top && fits && part * 2 > all
        };
        screens.iter().find(on).copied()
    }

    /// The place to open at, if it is still on a screen. Where that screen now shows everything larger or smaller
    /// than it did, the window keeps its size as somebody sees it, not its count of points.
    pub fn fitted(p: Place, screens: &[Screen]) -> Option<Place> {
        let screen = screen_of(&p, screens)?;
        if !(screen.scale.is_finite() && screen.scale > 0.0) || screen.scale == p.scale {
            return Some(p);
        }
        let by = |side: u32| (f64::from(side) * screen.scale / p.scale).round() as u32;
        let scaled = Place {
            width: by(p.width),
            height: by(p.height),
            scale: screen.scale,
            ..p
        };
        (sane(&scaled) && screen_of(&scaled, screens).is_some()).then_some(scaled)
    }

    /// What to keep after a window has changed. One that fills its screen keeps the place it had before, and so
    /// goes back to it later.
    pub fn next(before: Option<Place>, seen: Seen) -> Option<Place> {
        match seen {
            Seen::Away => before,
            Seen::Maximized => before.map(|p| Place {
                maximized: true,
                ..p
            }),
            Seen::At(p) if sane(&p) => Some(p),
            Seen::At(_) => before,
        }
    }

    /// Asks the window how it is.
    fn seen<R: Runtime>(w: &Window<R>) -> Seen {
        if w.is_minimized().unwrap_or(true) || w.is_fullscreen().unwrap_or(true) {
            return Seen::Away;
        }
        if w.is_maximized().unwrap_or(false) {
            return Seen::Maximized;
        }
        match (w.outer_position(), w.inner_size(), w.scale_factor()) {
            (Ok(at), Ok(size), Ok(scale)) => Seen::At(Place {
                x: at.x,
                y: at.y,
                width: size.width,
                height: size.height,
                maximized: false,
                scale,
            }),
            _ => Seen::Away,
        }
    }

    /// The screens that are attached.
    fn screens<R: Runtime>(w: &Window<R>) -> Vec<Screen> {
        let all = w.available_monitors().unwrap_or_default();
        let one = |m: &tauri::Monitor| Screen {
            x: m.position().x,
            y: m.position().y,
            width: m.size().width,
            height: m.size().height,
            scale: m.scale_factor(),
        };
        all.iter().map(one).collect()
    }

    /// Puts the window where it was left, if that is written down and is still on a screen. From then on its
    /// place is kept.
    pub fn restore<R: Runtime>(w: &Window<R>) {
        let app = w.app_handle();
        let Some(kept) = app.try_state::<Kept>() else {
            return;
        };
        let file = crate::paths::data(app).join(FILE);
        // The file is a line long. A longer one is not this app's.
        let small = file.metadata().is_ok_and(|m| m.len() < 4096);
        let text = small.then(|| std::fs::read_to_string(&file).ok()).flatten();
        let written = text.as_deref().and_then(read);
        let place = written.and_then(|p| fitted(p, &screens(w)));
        if let Some(p) = place {
            // First to its screen, which may make it larger or smaller, then to its size there.
            let _ = w.set_position(PhysicalPosition::new(p.x, p.y));
            let _ = w.set_size(PhysicalSize::new(p.width, p.height));
            if p.maximized {
                let _ = w.maximize();
            }
        }
        // Not held while the window is moved: it says so on the way, and is heard further down.
        let mut last = kept.0.lock().unwrap();
        last.place = place.or_else(|| next(None, seen(w)));
        last.written = written;
        last.file = file;
        last.on = true;
    }

    /// The window was moved or made larger or smaller: that is written down once it rests, or `now`.
    pub fn changed<R: Runtime>(w: &Window<R>, now: bool) {
        let Some(kept) = w.try_state::<Kept>() else {
            return;
        };
        let (on, before) = {
            let last = kept.0.lock().unwrap();
            (last.on, last.place)
        };
        if !on {
            return;
        }
        let place = next(before, seen(w));
        let mut last = kept.0.lock().unwrap();
        last.place = place;
        if now {
            write(&mut last);
            return;
        }
        last.due = Some(Instant::now() + WAIT);
        if !last.waiting {
            last.waiting = true;
            later(w.app_handle().clone());
        }
    }

    /// Writes down what is still waiting, as the app ends.
    pub fn flush<R: Runtime>(app: &AppHandle<R>) {
        if let Some(kept) = app.try_state::<Kept>() {
            write(&mut kept.0.lock().unwrap());
        }
    }

    /// Waits until the window has rested for a while, and writes then.
    fn later<R: Runtime>(app: AppHandle<R>) {
        std::thread::spawn(move || loop {
            std::thread::sleep(WAIT);
            let Some(kept) = app.try_state::<Kept>() else {
                return;
            };
            let mut last = kept.0.lock().unwrap();
            if last.due.is_some_and(|due| due > Instant::now()) {
                continue;
            }
            last.waiting = false;
            write(&mut last);
            return;
        });
    }

    /// Writes the place to its file, unless that is what the file says.
    fn write(last: &mut Last) {
        last.due = None;
        let Some(place) = last.place.filter(|_| last.on) else {
            return;
        };
        if last.written == Some(place) {
            return;
        }
        let Ok(text) = serde_json::to_string(&place) else {
            return;
        };
        if std::fs::write(&last.file, text).is_ok() {
            last.written = Some(place);
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        const LEFT: Screen = Screen {
            x: 0,
            y: 0,
            width: 1920,
            height: 1080,
            scale: 1.0,
        };
        /// A finer one to the right of it, a little lower.
        const RIGHT: Screen = Screen {
            x: 1920,
            y: 200,
            width: 3840,
            height: 2160,
            scale: 2.0,
        };

        fn at(x: i32, y: i32, width: u32, height: u32, scale: f64) -> Place {
            Place {
                x,
                y,
                width,
                height,
                maximized: false,
                scale,
            }
        }

        #[test]
        fn a_window_opens_where_it_was_if_that_is_on_a_screen() {
            let both = [LEFT, RIGHT];
            for (x, y) in [(100, 80), (-7, 0), (900, 300), (400, -10)] {
                let p = at(x, y, 1360, 860, 1.0);
                assert_eq!(fitted(p, &both), Some(p), "{x} {y}");
            }
            let fine = at(2400, 500, 2720, 1720, 2.0);
            assert_eq!(fitted(fine, &both), Some(fine));
            // The screen to the right is gone, or most of the window is off every screen, or its upper edge is.
            assert_eq!(fitted(fine, &[LEFT]), None);
            for (x, y) in [(1500, 80), (-900, 80), (100, 700), (100, -40), (5000, 5000)] {
                assert_eq!(fitted(at(x, y, 1360, 860, 1.0), &both), None, "{x} {y}");
            }
            // Larger than the only screen there is.
            assert_eq!(fitted(at(0, 0, 3000, 2000, 1.0), &[LEFT]), None);
            assert_eq!(fitted(at(100, 80, 1360, 860, 1.0), &[]), None);
            // Half on each of two screens is on neither.
            assert_eq!(fitted(at(1240, 250, 1360, 700, 1.0), &both), None);
        }

        #[test]
        fn a_window_keeps_its_size_to_the_eye_when_its_screen_shows_things_larger() {
            let finer = Screen { scale: 1.5, ..LEFT };
            let p = at(100, 80, 1000, 600, 1.0);
            let now = fitted(p, &[finer]).unwrap();
            assert_eq!((now.x, now.y), (100, 80));
            assert_eq!((now.width, now.height, now.scale), (1500, 900, 1.5));
            // It doesn't fit any more at that size.
            assert_eq!(fitted(at(100, 80, 1500, 900, 1.0), &[finer]), None);
            let odd = Screen {
                scale: f64::NAN,
                ..LEFT
            };
            assert_eq!(fitted(p, &[odd]), Some(p));
        }

        #[test]
        fn a_damaged_file_says_nothing() {
            let good = r#"{"x":-7,"y":0,"width":1360,"height":860,"maximized":true,"scale":1.25}"#;
            let p = read(good).unwrap();
            assert_eq!((p.x, p.y, p.width, p.height), (-7, 0, 1360, 860));
            assert!(p.maximized && p.scale == 1.25);
            assert_eq!(read(&serde_json::to_string(&p).unwrap()), Some(p));
            for bad in [
                "",
                "{",
                "null",
                "[]",
                r#"{"x":0,"y":0}"#,
                r#"{"x":"0","y":0,"width":1360,"height":860,"scale":1}"#,
                r#"{"x":0,"y":0,"width":-1360,"height":860,"scale":1}"#,
                r#"{"x":0,"y":0,"width":1360,"height":860,"scale":1"#,
                // Nothing of a size, and a size no screen has.
                r#"{"x":0,"y":0,"width":0,"height":0,"scale":1}"#,
                r#"{"x":0,"y":0,"width":1360,"height":40,"scale":1}"#,
                r#"{"x":0,"y":0,"width":4000000000,"height":860,"scale":1}"#,
                // Where Windows puts a window made small, and further than any screen.
                r#"{"x":-32000,"y":-32000,"width":1360,"height":860,"scale":1}"#,
                r#"{"x":2147483647,"y":0,"width":1360,"height":860,"scale":1}"#,
                r#"{"x":0,"y":-2147483648,"width":1360,"height":860,"scale":1}"#,
                r#"{"x":0,"y":0,"width":1360,"height":860,"scale":0}"#,
                r#"{"x":0,"y":0,"width":1360,"height":860,"scale":1e999}"#,
                r#"{"x":0,"y":0,"width":1360,"height":860,"scale":-1}"#,
            ] {
                assert_eq!(read(bad), None, "{bad}");
            }
        }

        #[test]
        fn a_window_that_fills_the_screen_keeps_the_place_it_had() {
            let p = at(100, 80, 1360, 860, 1.0);
            let full = next(Some(p), Seen::Maximized).unwrap();
            assert!(full.maximized);
            assert_eq!(
                (full.x, full.y, full.width, full.height),
                (100, 80, 1360, 860)
            );
            // Made small from there, and back.
            assert_eq!(next(Some(full), Seen::Away), Some(full));
            assert_eq!(next(Some(full), Seen::At(p)), Some(p));
            // What Windows says of one it is just making small.
            let small = at(-32000, -32000, 160, 28, 1.0);
            assert_eq!(next(Some(p), Seen::At(small)), Some(p));
            assert_eq!(next(None, Seen::Maximized), None);
            assert_eq!(next(None, Seen::Away), None);
        }
    }
}

/// Something is to happen in the main window: it comes to the front for that, also from the Dock.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn bring_up<R: tauri::Runtime>(app: &tauri::AppHandle<R>) {
    let Some(w) = app.get_webview_window("main") else {
        return;
    };
    if !w.is_focused().unwrap_or(false) {
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

/// What the self-test finds, printed, and also written to the file RB_SMOKE_LOG names: an app for Windows
/// has no window of text to print in.
macro_rules! say {
    ($($arg:tt)*) => {{
        let line = format!($($arg)*);
        println!("{line}");
        if let Some(log) = std::env::var_os("RB_SMOKE_LOG") {
            use std::io::Write;
            if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(log) {
                let _ = writeln!(f, "{line}");
            }
        }
    }};
}

async fn smoke(app: tauri::AppHandle) -> i32 {
    let source = std::fs::read_to_string(paths::templates(&app).join("classic/main.tex"))
        .unwrap_or_default();
    let state = app.state::<compile::CompileState>();
    match compile::compile_doc(&app, &state, "smoke", &source, false).await {
        Ok(compile::Outcome::Ok { duration_ms, .. }) => {
            let bytes = compile::last_pdf(&state, "smoke")
                .map(|p| p.len())
                .unwrap_or(0);
            say!("[smoke] ok in {duration_ms:.0} ms ({bytes} bytes)");
            // Double-click in the PDF needs the SyncTeX map stored beside it.
            let sync = compile::read_synctex(state.clone(), "smoke".into()).unwrap_or_default();
            if !sync.starts_with("SyncTeX Version:1") {
                say!("[smoke] failed: no SyncTeX map beside the PDF");
                return 1;
            }
            say!("[smoke] synctex: {} lines", sync.lines().count());
            // Asked for by the build on Windows, which takes a picture of what comes up.
            #[cfg(all(not(mac), windows))]
            if std::env::var("RB_SMOKE_SHARE").as_deref() == Ok("1") {
                let pdf = compile::last_pdf(&state, "smoke").unwrap_or_default();
                say!(
                    "[smoke] share window: {:?}",
                    share::try_window(&app, &pdf).await
                );
                tokio::time::sleep(std::time::Duration::from_secs(5)).await;
                say!(
                    "[smoke] share window was handed the file: {:?}",
                    share::given()
                );
                tokio::time::sleep(std::time::Duration::from_secs(12)).await;
                return 0;
            }
            smoke_extras(app).await
        }
        other => {
            say!("[smoke] failed: {other:?}");
            1
        }
    }
}

/// The installed app's own resources and commands, as a user's session uses them:
/// every bundled template compiles, emoji and CJK print inside the sandbox, and a
/// resume saves, reopens, writes its PDF beside itself and exports.
async fn smoke_end_to_end(app: &tauri::AppHandle) -> Result<String, String> {
    let state = app.state::<compile::CompileState>();
    let mut compiled = 0;
    for entry in std::fs::read_dir(paths::templates(app)).map_err(|e| e.to_string())? {
        let dir = entry.map_err(|e| e.to_string())?.path();
        let Ok(src) = std::fs::read_to_string(dir.join("main.tex")) else {
            continue;
        };
        let id = format!(
            "smoke-{}",
            dir.file_name().unwrap_or_default().to_string_lossy()
        );
        match compile::compile_doc(app, &state, &id, &src, false).await? {
            compile::Outcome::Ok { .. } => compiled += 1,
            other => return Err(format!("{}: {other:?}", dir.display())),
        }
    }
    // The font for Chinese, Japanese and Korean is one every Mac has. Other systems are tried with emoji alone.
    let glyphs = if cfg!(target_os = "macos") {
        "\\documentclass{article}\\usepackage{fontspec}\\IfFileExists{NotoEmoji.ttf}{\\newfontfamily\\e{NotoEmoji.ttf}}{\\let\\e\\relax}\\newfontfamily\\cjk{Arial Unicode.ttf}[Path=/System/Library/Fonts/Supplemental/]\\begin{document}{\\e 🚀 👩‍💻 🇯🇵} {\\cjk 日本語 한국어}\\end{document}"
    } else {
        "\\documentclass{article}\\usepackage{fontspec}\\IfFileExists{NotoEmoji.ttf}{\\newfontfamily\\e{NotoEmoji.ttf}}{\\let\\e\\relax}\\begin{document}{\\e 🚀 👩‍💻 🇯🇵} Résumé\\end{document}"
    };
    match compile::compile_doc(app, &state, "smoke-glyphs", glyphs, false).await? {
        compile::Outcome::Ok { diagnostics, .. } if diagnostics.is_empty() => {}
        other => return Err(format!("emoji/CJK: {other:?}")),
    }
    // A cover letter compiles beside its resume and must never stand in for it.
    let resume = files::export_bytes(&state, "pdf", Some("smoke-glyphs"), None, None)?;
    let letter = "\\documentclass{article}\\begin{document}Dear team,\\end{document}";
    match compile::compile_doc(app, &state, "smoke-glyphs-letter", letter, false).await? {
        compile::Outcome::Ok { diagnostics, .. } if diagnostics.is_empty() => {}
        other => return Err(format!("letter: {other:?}")),
    }
    let sent = files::export_bytes(&state, "pdf", Some("smoke-glyphs-letter"), None, None)?;
    if !sent.starts_with(b"%PDF-") || sent == resume {
        return Err("the letter didn't export as its own PDF".into());
    }
    if files::export_bytes(&state, "pdf", Some("smoke-glyphs"), None, None)? != resume {
        return Err("the letter replaced the resume's PDF".into());
    }
    let dir = std::env::temp_dir().join(format!("rb-smoke-e2e-{}", std::process::id()));
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let dir = paths::real(&dir).map_err(|e| e.to_string())?;
    let path = dir.join("Résumé – test.resume");
    let content = "{\"format\":\"resume-builder\",\"version\":1,\"note\":\"🚀 日本\"}";
    let granted = app.state::<files::Granted>();
    granted.grant(&path);
    let p = path.to_string_lossy().to_string();
    files::save_file(
        app.clone(),
        granted.clone(),
        p.clone(),
        content.into(),
        None,
        None,
    )
    .await?;
    let recents = files::read_recents(app);
    // Finder writes an accent as two characters. Only a Mac's disk takes the two spellings for one file.
    let asked = if cfg!(target_os = "macos") {
        dir.join("Re\u{301}sume\u{301} – test.resume")
    } else {
        path.clone()
    };
    let opened = files::open_path_impl(app, &asked);
    let listed = menu::recents_shown(app);
    files::write_recents(app, &recents);
    let opened = opened?;
    if opened.content != content || opened.path != p {
        return Err(format!("reopened file differs: {}", opened.path));
    }
    if listed.first().map(String::as_str) != Some("Résumé – test") {
        return Err(format!("File > Open Recent shows {listed:?}"));
    }
    // Written again as long as it is this app's, and left alone once it was signed.
    let beside = |known: bool| {
        files::write_pdf_beside(
            app.state(),
            app.state(),
            "smoke-glyphs".into(),
            p.clone(),
            false,
            known,
        )
    };
    beside(false).await?;
    let pdf = beside(false).await?;
    let ours = seal::sealed(resume.clone());
    let pdf_ok = std::fs::read(&pdf).is_ok_and(|b| b == ours);
    let mut signed_kept = true;
    for one in [&ours, &resume] {
        let signed = [
            one,
            &b"9 0 obj <</Type/Sig>> endobj\nstartxref\n9\n%%EOF\n"[..],
        ]
        .concat();
        std::fs::write(&pdf, signed).map_err(|e| e.to_string())?;
        for known in [false, true] {
            signed_kept &= beside(known).await.is_err_and(|e| e == "EXISTS");
        }
    }
    // One from before version 1.2.1.
    std::fs::write(&pdf, &resume).map_err(|e| e.to_string())?;
    beside(true).await?;
    let export = files::export_bytes(&state, "pdf", Some("smoke-glyphs"), None, None)?;
    let printed = dir.join("printed.pdf");
    let sent = print::To::File(printed.clone());
    print::print(app, resume, "Résumé – test".into(), sent).await?;
    let print_ok = std::fs::read(&printed).is_ok_and(|b| b.starts_with(b"%PDF-"));
    let _ = std::fs::remove_dir_all(&dir);
    if !print_ok {
        return Err("printing made no pages".into());
    }
    match files::open_path_impl(app, &path) {
        Err(e) if e.contains("isn’t there any more") => {}
        other => return Err(format!("a file that is gone: {other:?}")),
    }
    if !pdf_ok || !signed_kept || !export.starts_with(b"%PDF-") {
        return Err("PDF beside the file or export is not a PDF".into());
    }
    Ok(format!(
        "{compiled} templates, emoji/CJK, letter, save, reopen, PDF beside, export, print"
    ))
}

async fn smoke_extras(app: tauri::AppHandle) -> i32 {
    let typos = spell::spell_check(
        app.clone(),
        vec!["Led Kubernetes migratoin with Terraform.".into()],
        vec!["Kubernetes".into()],
    )
    .await;
    let words: Vec<String> = typos
        .as_ref()
        .map(|t| t.iter().map(|m| m.word.clone()).collect())
        .unwrap_or_default();
    let guesses: Vec<String> = typos
        .as_ref()
        .map(|t| t.iter().flat_map(|m| m.guesses.clone()).collect())
        .unwrap_or_default();
    say!("[smoke] spell check (main thread): {words:?} could be {guesses:?}");
    // The page just made, read back as a picture: what a scanned resume goes through.
    #[cfg(windows)]
    {
        use base64::Engine;
        let state = app.state::<compile::CompileState>();
        let page = compile::last_pdf(&state, "smoke").unwrap_or_default();
        let page = base64::engine::general_purpose::STANDARD.encode(page);
        match ocr::read_picture(page, Some(0)).await {
            Ok(lines) => {
                let first: Vec<&str> = lines.iter().take(3).map(|l| l.text.as_str()).collect();
                say!(
                    "[smoke] read picture: {} lines, first {first:?}",
                    lines.len()
                );
            }
            Err(e) => say!("[smoke] read picture error: {e}"),
        }
    }
    let dir = std::env::temp_dir().join(format!("rb-smoke-ws-{}", std::process::id()));
    let _ = std::fs::create_dir_all(&dir);
    let w = workspace::Ws::new(dir.clone());
    let steps = (|| -> Result<Vec<String>, String> {
        let folder = w.create_folder("", "Applications")?;
        let file = w.create_file("", "Base", "resume", "{}")?;
        let renamed = w.rename(&file, "Backend")?;
        let moved = w.move_to(&renamed, &folder)?;
        let copy = w.duplicate(&moved)?;
        std::fs::remove_file(w.resolve(&copy)?).map_err(|e| e.to_string())?;
        Ok(vec![folder, file, renamed, moved, copy])
    })();
    let tree: Vec<String> = fn_paths(&w.tree());
    let _ = std::fs::remove_dir_all(&dir);
    say!("[smoke] workspace ops: {steps:?} -> tree {tree:?}");
    if updates::UPDATE_URL.is_some() {
        let install = std::env::var("RB_SMOKE_UPDATE").as_deref() == Ok("install");
        match updates::update(app.clone(), install).await {
            Ok(s) => say!(
                "[smoke] update: {}",
                serde_json::to_string(&s).unwrap_or_default()
            ),
            Err(e) => say!("[smoke] update error: {e}"),
        }
        // Off the Mac the update is put in as a step of its own, and the app ends with it.
        if install {
            if let Err(e) = updates::finish_update().await {
                say!("[smoke] update error: {e}");
            }
        }
    }
    let e2e = smoke_end_to_end(&app).await;
    say!("[smoke] end to end: {e2e:?}");
    // Only the Mac checks spelling here. Elsewhere the web view underlines words by itself.
    let spelled = if cfg!(mac) {
        words == ["migratoin"]
    } else {
        typos.is_ok()
    };
    let ok = spelled
        && steps.is_ok()
        && tree == ["Applications", "Applications/Backend.resume"]
        && e2e.is_ok();
    say!("[smoke] extras {}", if ok { "ok" } else { "FAILED" });
    if ok {
        0
    } else {
        1
    }
}

fn fn_paths(nodes: &[workspace::Node]) -> Vec<String> {
    nodes
        .iter()
        .flat_map(|n| std::iter::once(n.path.clone()).chain(fn_paths(&n.children)))
        .collect()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    fontfmt::end_on_panic();
    let builder = tauri::Builder::default();
    // Before everything else, so a second copy ends before it has begun anything. The self-test is no such copy:
    // it runs beside the app somebody uses, and must not be handed over to it.
    #[cfg(not(target_os = "macos"))]
    let builder = if self_test() {
        builder
    } else {
        builder.plugin(one_copy())
    };
    #[cfg(not(mac))]
    let builder = builder.manage(place::Kept::default());
    let app = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(compile::CompileState::default())
        .manage(files::PendingOpens::default())
        .manage(files::Granted::default())
        .manage(files::Elsewhere::default())
        .manage(quit::Unsaved::default())
        .manage(forms::Pieces::default())
        .manage(browser::Sent::default())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::ThemeChanged(theme) = event {
                let _ = window.set_background_color(Some(settings::ground(Some(*theme))));
            }
            // The window for online forms only shows what this one has, and goes when it goes.
            if window.label() != "main" {
                if let tauri::WindowEvent::Destroyed = event {
                    forms::closed(window.app_handle());
                }
                return;
            }
            if let tauri::WindowEvent::Destroyed = event {
                if let Some(w) = window.get_webview_window(forms::LABEL) {
                    let _ = w.destroy();
                }
            }
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                finder::record_drop(paths);
            }
            #[cfg(not(mac))]
            match event {
                tauri::WindowEvent::Moved(_) | tauri::WindowEvent::Resized(_) => {
                    place::changed(window, false)
                }
                tauri::WindowEvent::CloseRequested { .. } => place::changed(window, true),
                _ => {}
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if quit::first_save(window.app_handle()) {
                    api.prevent_close();
                }
            }
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                let granted = window.state::<files::Granted>();
                for p in paths {
                    granted.grant(p);
                }
            }
        })
        .menu(menu::build)
        .on_menu_event(|app, event| menu::forward(app, event.id().as_ref()))
        .setup(|app| {
            services::offer(app.handle());
            // The window is there before its page, so it opens in the colors the page will have.
            if let Some(theme) = settings::theme(&settings::stored(app.handle())) {
                app.set_theme(Some(theme));
            }
            if let Some(w) = app.get_webview_window("main") {
                let color = settings::ground(w.theme().ok());
                let _ = w.as_ref().window().set_background_color(Some(color));
                remember_place(&w);
                // On Windows it is made without being shown, so nobody sees it jump to its place.
                #[cfg(not(mac))]
                let _ = w.show();
                drops::listen(&w);
            }
            quit::ask_before_ending(app.handle());
            // Where a file is opened by starting the app with its name, as Windows does on a double click, and a
            // job from the browser by starting it with a link.
            #[cfg(not(target_os = "macos"))]
            if let Ok(folder) = std::env::current_dir() {
                open_asked(app.handle(), std::env::args_os().skip(1), &folder);
            }
            // The program may lie elsewhere than when it last told Windows where links to a job go.
            #[cfg(windows)]
            if !self_test() {
                std::thread::spawn(|| {
                    if !browser::claimed() {
                        browser::claim();
                    }
                });
            }
            compile::clear_work_dirs(app.handle());
            menu::show_recents(app.handle(), &files::read_recents(app.handle()));
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                // Fonts under a name that LaTeX can't read get another one. A resume may use one before the list is opened.
                fonts::list_installed_in(&paths::fonts(&handle));
                versions::tidy(&handle);
                let _ = std::fs::remove_dir_all(trash::aside(&handle));
            });
            if self_test() {
                let handle = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    let code = smoke(handle.clone()).await;
                    handle.exit(code);
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            compile::compile,
            compile::read_pdf,
            compile::read_synctex,
            files::open_file_dialog,
            files::open_path,
            files::save_file,
            files::write_pdf_beside,
            files::peek_file,
            versions::list_versions,
            versions::read_version,
            files::import_dropped,
            finder::workspace_drag_out,
            finder::workspace_copy,
            finder::pasteboard_files,
            look::quick_look,
            files::save_file_as,
            files::export_file,
            files::reveal_file,
            print::print_pdf,
            share::share_pdf,
            share::write_mail,
            share::mail_app,
            share::mail_pdf,
            share::chat_pdf,
            share::show_pdf,
            share::drag_pdf,
            share::open_link,
            share::add_day,
            forms::show_pieces,
            forms::pieces,
            forms::copy_text,
            forms::answers,
            forms::keep_answers,
            files::load_template,
            files::list_templates,
            files::list_recents,
            files::take_pending_opens,
            files::take_failed_opens,
            browser::take_sent_job,
            browser::job_button,
            fonts::list_fonts,
            fonts::import_fonts_dialog,
            fonts::import_font_paths,
            fonts::font_catalog,
            fonts::install_catalog_font,
            fonts::remove_font,
            fonts::font_bytes,
            fonts::bundled_font,
            fonts::system_fonts,
            settings::get_settings,
            settings::set_settings,
            settings::set_theme,
            ai::ai_rewrite,
            ai::ai_json,
            apple::mac_model,
            apple::ask_mac,
            apple::mac_model_settings,
            agents::detect_agent,
            agents::agent_sign_in,
            agents::agent_page,
            agents::agent_cancel,
            spell::spell_check,
            updates::update,
            updates::finish_update,
            github::github_signals,
            page::read_page,
            importer::pick_import_file,
            ocr::read_picture,
            workspace::workspace,
            workspace::choose_workspace,
            workspace::close_workspace,
            workspace::workspace_op,
            workspace::workspace_import,
            quit::set_unsaved,
            quit::quit_now,
            quit::hold_quit,
        ])
        .build(tauri::generate_context!())
        .expect("error while building the app");

    app.run(|handle, event| {
        #[cfg(target_os = "macos")]
        if let RunEvent::Opened { urls } = &event {
            for url in urls {
                if browser::is_job(url) {
                    browser::received(handle, url);
                } else if let Ok(path) = url.to_file_path() {
                    files::handle_open_request(handle, path);
                }
            }
        }
        // A click on the app in the Dock. The small window for forms alone isn't what is wanted then.
        #[cfg(target_os = "macos")]
        if let RunEvent::Reopen { .. } = &event {
            bring_up(handle);
        }
        if let RunEvent::ExitRequested { api, code, .. } = &event {
            if code.is_none() && quit::first_save(handle) {
                api.prevent_exit();
            }
        }
        if let RunEvent::Exit = &event {
            #[cfg(not(mac))]
            place::flush(handle);
            programs::end_all();
        }
        let _ = (handle, event);
    });
}

#[cfg(all(test, not(mac)))]
mod tests {
    use super::*;
    use std::ffi::OsString;

    fn words(all: &[&str]) -> Vec<OsString> {
        all.iter().map(OsString::from).collect()
    }

    #[test]
    fn a_word_at_the_start_is_a_file_a_link_or_nothing() {
        let dir = test_dir().join("asked");
        std::fs::create_dir_all(dir.join("folder")).unwrap();
        let file = dir.join("Cook.resume");
        std::fs::write(&file, "{}").unwrap();
        let whole = file.to_string_lossy().to_string();
        let elsewhere = std::env::temp_dir();

        assert_eq!(
            asked(words(&[&whole]), &elsewhere),
            [Asked::File(file.clone())]
        );
        // A name alone is one in the folder the copy was started in.
        assert_eq!(
            asked(words(&["Cook.resume"]), &dir),
            [Asked::File(file.clone())]
        );
        assert_eq!(asked(words(&["Cook.resume"]), &elsewhere), []);
        for nothing in [
            "",
            "folder",
            "Baker.resume",
            "--flag",
            "https://example.com",
        ] {
            assert_eq!(asked(words(&[nothing]), &dir), [], "{nothing}");
        }

        let link = "resumiere://job?v=1&link=https%3A%2F%2Fa.example%2F1&page=Cook";
        let url = tauri::Url::parse(link).unwrap();
        assert_eq!(asked(words(&[link]), &dir), [Asked::Link(url.clone())]);
        // Nothing is opened beside a link, and a file that is called like a link isn't looked for.
        assert_eq!(
            asked(words(&[&whole, link, "Cook.resume"]), &dir),
            [Asked::Link(url)]
        );
        assert_eq!(asked(words(&["resumiere://[", &whole]), &dir), []);
        // Windows has no file with a colon in its name.
        #[cfg(unix)]
        {
            std::fs::create_dir_all(dir.join("resumiere:")).unwrap();
            std::fs::write(dir.join("resumiere:").join("job"), "{}").unwrap();
            assert!(matches!(
                asked(words(&["resumiere:/job"]), &dir)[..],
                [Asked::Link(_)]
            ));
        }
    }

    #[cfg(unix)]
    #[test]
    fn a_word_that_is_no_text_is_no_link() {
        use std::os::unix::ffi::OsStringExt;
        let odd = OsString::from_vec(b"resumiere://job?page=\xff".to_vec());
        assert_eq!(asked([odd], &std::env::temp_dir()), []);
    }
}
