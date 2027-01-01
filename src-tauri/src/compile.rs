use crate::diagnostics::{self, Diagnostic};
use crate::drawn::{self, AtHand, OnDisk, Page};
use crate::{paths, programs};
use serde::Serialize;
use std::collections::HashMap;
#[cfg(mac)]
use std::os::unix::process::ExitStatusExt;
use std::path::Path;
use std::process::Stdio;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{ipc::Response, AppHandle, Manager, Runtime, State};
use tokio::io::AsyncReadExt;
use tokio::process::Command;
use tokio::sync::Notify;

#[derive(Debug, Serialize)]
#[serde(tag = "status", rename_all = "lowercase")]
pub enum Outcome {
    Ok {
        #[serde(rename = "durationMs")]
        duration_ms: f64,
        diagnostics: Vec<Diagnostic>,
    },
    Error {
        #[serde(rename = "durationMs")]
        duration_ms: f64,
        diagnostics: Vec<Diagnostic>,
    },
    Cancelled,
}

#[derive(Default)]
struct Slot {
    cancel: Option<Arc<Notify>>,
    page: Option<Arc<Page>>,
    used: u64,
}

#[derive(Default)]
pub struct CompileState(Mutex<HashMap<String, Slot>>, AtHand);

/// One open resume uses up to six: its page, fit trials, template pictures, the letter, the letter for a form and the
/// references. Room for two, so the open one is never dropped while it can still be exported.
const KEEP_DOCS: usize = 12;

pub fn clear_work_dirs<R: Runtime>(app: &AppHandle<R>) {
    let data = paths::data(app);
    let _ = std::fs::rename(
        data.join("compile"),
        data.join(format!("compile.old-{}", std::process::id())),
    );
    std::thread::spawn(move || {
        for e in std::fs::read_dir(&data).into_iter().flatten().flatten() {
            if e.file_name().to_string_lossy().starts_with("compile.old-") {
                let _ = std::fs::remove_dir_all(e.path());
            }
        }
        drawn::prune(&data.join("drawn"));
    });
}

fn err(message: String, started: Instant) -> Outcome {
    Outcome::Error {
        duration_ms: started.elapsed().as_secs_f64() * 1000.0,
        diagnostics: vec![Diagnostic {
            severity: "error",
            file: None,
            line: None,
            message,
        }],
    }
}

#[cfg(mac)]
const SANDBOX: &str = r#"(version 1)
(allow default)
(deny network*)
(deny process-exec (require-not (literal (param "EXE"))))
(deny file-write* (require-not (require-any (subpath (param "WORK")) (literal "/dev/null"))))
(deny file-read-data (require-not (require-any
  (literal "/") (subpath "/System") (subpath "/usr") (subpath "/Library/Fonts") (subpath "/private/var/db") (subpath "/dev")
  (subpath (param "HOMEFONTS")) (subpath (param "CACHE")) (subpath (param "WORK")) (subpath (param "FONTS")) (subpath (param "EXEDIR")))))
"#;

#[cfg(mac)]
const SANDBOX_EXEC: &str = "/usr/bin/sandbox-exec";

/// What no document comes near, not even a book on a slow Mac. LaTeX that calls itself goes on for ever, and what it
/// writes on the way fills the memory first and then the disk.
#[derive(Clone, Copy)]
struct Limits {
    /// Of work, not of waiting. The system sees to this one and the next, also when the app is gone.
    /// Away from the Mac nothing does, so the app counts the seconds it waits and measures the folder.
    seconds: u64,
    file: u64,
    memory: u64,
}
const LIMITS: Limits = Limits {
    seconds: 90,
    file: 512 << 20,
    memory: 2 << 30,
};
const TOO_LONG: &str =
    "This takes too long to draw, so it was stopped. Something in it may repeat without an end.";
const TOO_LARGE: &str =
    "This grew too large to draw, so it was stopped. Something in it may repeat without an end.";

#[cfg(mac)]
fn keep_to(limits: Limits, cmd: &mut Command) {
    let set = move || {
        for (what, most) in [
            (libc::RLIMIT_CPU, limits.seconds),
            (libc::RLIMIT_FSIZE, limits.file),
        ] {
            let limit = libc::rlimit {
                rlim_cur: most,
                rlim_max: most,
            };
            unsafe { libc::setrlimit(what, &limit) };
        }
        Ok(())
    };
    // Between the start of the new process and its program, where nothing may be done that takes memory.
    unsafe { cmd.pre_exec(set) };
}

/// Without a sandbox: `--untrusted` still keeps a document from starting programs.
#[cfg(not(mac))]
fn engine(tectonic: &Path, _cache: &Path, _work_dir: &Path) -> Command {
    #[allow(unused_mut)]
    let mut cmd = Command::new(tectonic);
    #[cfg(windows)]
    cmd.creation_flags(programs::NO_WINDOW);
    cmd
}

/// How much the engine has written so far, in bytes.
#[cfg(not(mac))]
fn written(work_dir: &Path) -> u64 {
    let all = std::fs::read_dir(work_dir).into_iter().flatten().flatten();
    // Not what a link leads to: the fonts are no work of the engine's.
    all.filter_map(|e| e.metadata().ok())
        .filter(|m| m.is_file())
        .map(|m| m.len())
        .sum()
}

#[cfg(mac)]
fn engine(tectonic: &Path, cache: &Path, work_dir: &Path) -> Command {
    if !Path::new(SANDBOX_EXEC).exists() {
        return Command::new(tectonic);
    }

    let real = |p: &Path| std::fs::canonicalize(p).unwrap_or_else(|_| p.to_path_buf());
    let work = real(work_dir);
    let fonts = std::fs::read_link(work_dir.join("fonts"))
        .map(|p| real(&p))
        .unwrap_or_else(|_| work.clone());
    let home_fonts = std::env::var_os("HOME")
        .map(|h| Path::new(&h).join("Library/Fonts"))
        .unwrap_or_else(|| work.clone());
    let exe = real(tectonic);
    let exe_dir = exe
        .parent()
        .map(Path::to_path_buf)
        .unwrap_or_else(|| work.clone());
    let mut cmd = Command::new(SANDBOX_EXEC);
    cmd.arg("-p").arg(SANDBOX);
    for (k, v) in [
        ("EXE", &exe),
        ("EXEDIR", &exe_dir),
        ("CACHE", &real(cache)),
        ("WORK", &work),
        ("FONTS", &fonts),
        ("HOMEFONTS", &home_fonts),
    ] {
        cmd.arg("-D").arg(format!("{k}={}", v.display()));
    }
    cmd.arg(&exe);
    cmd
}

pub async fn run(
    tectonic: &Path,
    cache: &Path,
    work_dir: &Path,
    source: &str,
    cancel: Arc<Notify>,
) -> (Outcome, Option<Vec<u8>>) {
    run_within(LIMITS, tectonic, cache, work_dir, source, cancel).await
}

async fn run_within(
    limits: Limits,
    tectonic: &Path,
    cache: &Path,
    work_dir: &Path,
    source: &str,
    cancel: Arc<Notify>,
) -> (Outcome, Option<Vec<u8>>) {
    let started = Instant::now();
    if let Err(e) = tokio::fs::create_dir_all(work_dir).await {
        return (err(e.to_string(), started), None);
    }
    if let Err(e) = tokio::fs::write(work_dir.join("main.tex"), source).await {
        return (err(e.to_string(), started), None);
    }
    link_emoji_font(work_dir, cache);
    let mut engine = engine(tectonic, cache, work_dir);
    #[cfg(mac)]
    keep_to(limits, &mut engine);
    let mut child = match engine
        .args([
            "--only-cached",
            "--keep-intermediates",
            "--synctex",
            "--untrusted",
            "--chatter",
            "minimal",
            "--outdir",
        ])
        .arg(work_dir)
        .arg("main.tex")
        .current_dir(work_dir)
        .env("TECTONIC_CACHE_DIR", cache)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()
    {
        Ok(c) => c,
        Err(e) => {
            return (
                err(format!("could not start the TeX engine: {e}"), started),
                None,
            )
        }
    };
    let running = programs::running(&child);
    // Windows has no way to ask how much memory the engine takes, so it sets the limit itself.
    #[cfg(windows)]
    let _held = programs::hold(&child, limits.memory, 1);
    let mut stdout = child.stdout.take().unwrap();
    let mut stderr = child.stderr.take().unwrap();
    let read_out = tokio::spawn(async move {
        let mut s = String::new();
        let _ = stdout.read_to_string(&mut s).await;
        s
    });
    let read_err = tokio::spawn(async move {
        let mut s = String::new();
        let _ = stderr.read_to_string(&mut s).await;
        s
    });

    #[cfg(mac)]
    let too_large = async {
        while running.memory() < limits.memory {
            tokio::time::sleep(Duration::from_secs(1)).await;
        }
    };
    #[cfg(not(mac))]
    let too_large = async {
        while running.memory() < limits.memory && written(work_dir) < limits.file {
            tokio::time::sleep(Duration::from_secs(1)).await;
        }
    };
    // The Mac counts the seconds of work itself, and ends the engine when they are used up.
    #[cfg(mac)]
    let too_long = std::future::pending::<()>();
    #[cfg(not(mac))]
    let too_long = tokio::time::sleep(Duration::from_secs(limits.seconds));
    let status = tokio::select! {
        status = child.wait() => status,
        _ = cancel.notified() => {
            let _ = child.kill().await;
            return (Outcome::Cancelled, None);
        }
        _ = too_large => {
            let _ = child.kill().await;
            return (err(TOO_LARGE.into(), started), None);
        }
        _ = too_long => {
            let _ = child.kill().await;
            return (err(TOO_LONG.into(), started), None);
        }
    };
    #[cfg(mac)]
    match status.as_ref().ok().and_then(|s| s.signal()) {
        Some(libc::SIGXCPU) => return (err(TOO_LONG.into(), started), None),
        Some(libc::SIGXFSZ) => return (err(TOO_LARGE.into(), started), None),
        _ => {}
    }
    let log = format!(
        "{}{}",
        read_err.await.unwrap_or_default(),
        read_out.await.unwrap_or_default()
    );
    let diagnostics = diagnostics::parse(&log);
    let duration_ms = started.elapsed().as_secs_f64() * 1000.0;
    match status {
        Ok(s) if s.success() => match tokio::fs::read(work_dir.join("main.pdf")).await {
            Ok(pdf) => (
                Outcome::Ok {
                    duration_ms,
                    diagnostics,
                },
                Some(crate::pdf_text::plain_hyphens(pdf)),
            ),
            Err(e) => (err(e.to_string(), started), None),
        },
        Ok(_) => (
            Outcome::Error {
                duration_ms,
                diagnostics,
            },
            None,
        ),
        Err(e) => (err(e.to_string(), started), None),
    }
}

/// Emoji font (Noto Emoji, OFL) shipped beside the TeX cache, which the sandbox
/// may read. Linked into the work folder so documents load it by file name.
pub const EMOJI_FONT: &str = "NotoEmoji.ttf";

fn link_emoji_font(work_dir: &Path, cache: &Path) {
    let target = cache.join("fonts").join(EMOJI_FONT);
    let link = work_dir.join(EMOJI_FONT);
    if !target.exists()
        || std::fs::read_link(&link)
            .map(|p| p == target)
            .unwrap_or(false)
    {
        return;
    }
    // A copy that is already there is not made again for every page.
    #[cfg(windows)]
    {
        let size = |p: &Path| p.metadata().map(|m| m.len()).ok();
        if size(&link).is_some() && size(&link) == size(&target) {
            return;
        }
    }
    let _ = std::fs::remove_file(&link);
    #[cfg(unix)]
    let _ = std::os::unix::fs::symlink(&target, &link);
    // Windows lets few people make links, so the font is copied where it can't be linked.
    #[cfg(windows)]
    if std::os::windows::fs::symlink_file(&target, &link).is_err() {
        let _ = std::fs::copy(&target, &link);
    }
}

fn link_fonts(work_dir: &Path, fonts: &Path) {
    let link = work_dir.join("fonts");
    if std::fs::read_link(&link)
        .map(|p| p == fonts)
        .unwrap_or(false)
    {
        return;
    }
    let _ = std::fs::remove_file(&link);
    #[cfg(unix)]
    let _ = std::os::unix::fs::symlink(fonts, &link);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // What links to a folder is itself a folder there. Only the link goes: this never empties what it leads to.
        let _ = std::fs::remove_dir(&link);
        if std::os::windows::fs::symlink_dir(fonts, &link).is_ok() {
            return;
        }
        // Few people may make such a link, but everybody may make a junction, and only `mklink` knows how.
        // The names come from the app's own folders. A quote can't be in a file name on Windows.
        let _ = std::process::Command::new("cmd")
            .raw_arg(format!(
                "/D /C mklink /J \"{}\" \"{}\"",
                link.display(),
                fonts.display()
            ))
            .creation_flags(programs::NO_WINDOW)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
}

/// A page that stood this long is one to come back to, not a word half typed.
const STANDS: Duration = Duration::from_secs(3);

/// With `lasting`, the same text always makes the same page, today's date being no part of it: then it is kept on disk.
pub async fn compile_doc<R: Runtime>(
    app: &AppHandle<R>,
    state: &CompileState,
    doc_id: &str,
    source: &str,
    lasting: bool,
) -> Result<Outcome, String> {
    if !paths::safe_component(doc_id) {
        return Err("bad document id".into());
    }
    let cancel = Arc::new(Notify::new());
    let fonts = paths::fonts(app);
    let disk = lasting.then(|| OnDisk::new(paths::data(app).join("drawn"), &fonts));
    let again = state.1.find(source).or_else(|| {
        let page = Arc::new(disk.as_ref()?.find(source)?);
        state.1.add(page.clone());
        Some(page)
    });
    {
        let mut map = state.0.lock().unwrap();
        let tick = map.values().map(|s| s.used).max().unwrap_or(0) + 1;
        if !map.contains_key(doc_id) && map.len() >= KEEP_DOCS {
            let mut idle: Vec<(u64, String)> = map
                .iter()
                .filter(|(_, s)| s.cancel.is_none())
                .map(|(k, s)| (s.used, k.clone()))
                .collect();
            idle.sort();
            for (_, k) in idle.into_iter().take(map.len() + 1 - KEEP_DOCS) {
                map.remove(&k);
                let _ = std::fs::remove_dir_all(paths::data(app).join("compile").join(&k));
            }
        }
        let slot = map.entry(doc_id.to_string()).or_default();
        slot.used = tick;
        if let Some(old) = slot.cancel.take() {
            old.notify_one();
        }

        if let Some(page) = again {
            let diagnostics = page.diagnostics.clone();
            slot.page = Some(page.clone());
            if let Some(disk) = disk {
                keep_if_it_stands(app.clone(), doc_id.into(), page, disk);
            }
            return Ok(Outcome::Ok {
                duration_ms: 0.0,
                diagnostics,
            });
        }
        slot.cancel = Some(cancel.clone());
    }
    let work_dir = paths::data(app).join("compile").join(doc_id);
    let _ = std::fs::create_dir_all(&work_dir);
    link_fonts(&work_dir, &fonts);

    let (outcome, pdf) = run(
        &paths::tectonic(),
        &paths::tex_cache(app),
        &work_dir,
        source,
        cancel.clone(),
    )
    .await;
    let synctex = std::fs::read(work_dir.join("main.synctex.gz")).unwrap_or_default();

    let mut map = state.0.lock().unwrap();
    if let Some(slot) = map.get_mut(doc_id) {
        let current = slot
            .cancel
            .as_ref()
            .map(|c| Arc::ptr_eq(c, &cancel))
            .unwrap_or(false);
        if current {
            slot.cancel = None;
            if let (Some(pdf), Outcome::Ok { diagnostics, .. }) = (pdf, &outcome) {
                let page = Arc::new(Page {
                    source: source.into(),
                    pdf,
                    synctex,
                    diagnostics: diagnostics.clone(),
                });
                slot.page = Some(page.clone());
                state.1.add(page.clone());
                if let Some(disk) = disk {
                    keep_if_it_stands(app.clone(), doc_id.into(), page, disk);
                }
            }
        }
    }
    Ok(outcome)
}

fn keep_if_it_stands<R: Runtime>(app: AppHandle<R>, doc_id: String, page: Arc<Page>, disk: OnDisk) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(STANDS).await;
        let state = app.state::<CompileState>();
        let stands = state.0.lock().unwrap().get(&doc_id).is_some_and(|s| {
            s.cancel.is_none() && s.page.as_ref().is_some_and(|p| Arc::ptr_eq(p, &page))
        });
        if stands {
            let _ = disk.keep(&page);
        }
    });
}

#[tauri::command]
pub async fn compile<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, CompileState>,
    doc_id: String,
    source: String,
    lasting: bool,
) -> Result<Outcome, String> {
    compile_doc(&app, &state, &doc_id, &source, lasting).await
}

#[tauri::command]
pub fn read_pdf(state: State<'_, CompileState>, doc_id: String) -> Result<Response, String> {
    last_pdf(&state, &doc_id)
        .map(Response::new)
        .ok_or_else(|| "no PDF yet".into())
}

/// A resume's map is a few hundred kilobytes; anything far larger is not ours.
const MAX_SYNCTEX: u64 = 16 * 1024 * 1024;

fn unpacked(synctex: &[u8]) -> Option<String> {
    use std::io::Read;
    let mut text = String::new();
    flate2::read::GzDecoder::new(synctex)
        .take(MAX_SYNCTEX)
        .read_to_string(&mut text)
        .ok()?;
    Some(text)
}

#[tauri::command]
pub fn read_synctex(state: State<'_, CompileState>, doc_id: String) -> Option<String> {
    unpacked(&page_of(&state, &doc_id)?.synctex)
}

fn page_of(state: &CompileState, doc_id: &str) -> Option<Arc<Page>> {
    state.0.lock().unwrap().get(doc_id)?.page.clone()
}

#[cfg(test)]
pub fn store_pdf(state: &CompileState, doc_id: &str, pdf: Vec<u8>) {
    state
        .0
        .lock()
        .unwrap()
        .entry(doc_id.to_string())
        .or_default()
        .page = Some(Arc::new(Page {
        pdf,
        ..Default::default()
    }));
}

pub fn last_pdf(state: &CompileState, doc_id: &str) -> Option<Vec<u8>> {
    page_of(state, doc_id).map(|p| p.pdf.clone())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn root() -> PathBuf {
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..")
    }

    fn template(id: &str) -> String {
        std::fs::read_to_string(root().join("resources/templates").join(id).join("main.tex"))
            .unwrap()
    }

    /// The engine as it lies in the project, named after the computer it is for.
    fn tectonic() -> PathBuf {
        let name = if cfg!(windows) {
            "tectonic-x86_64-pc-windows-msvc.exe"
        } else {
            "tectonic-aarch64-apple-darwin"
        };
        root().join("src-tauri/binaries").join(name)
    }

    async fn compile(source: &str, cancel: Arc<Notify>) -> (Outcome, Option<Vec<u8>>) {
        let work = crate::test_dir()
            .join(format!("rb-test-{}", std::process::id()))
            .join(format!("{:p}", &cancel));
        run(
            &tectonic(),
            &root().join("resources/tex-cache"),
            &work,
            source,
            cancel,
        )
        .await
    }

    #[tokio::test]
    async fn compiles_offline_to_pdf() {
        let (o, pdf) = compile(&template("classic"), Arc::new(Notify::new())).await;
        assert!(matches!(o, Outcome::Ok { .. }), "{o:?}");
        assert!(pdf.unwrap().starts_with(b"%PDF-"));
    }

    // The memory is only measured on the Mac.
    #[cfg(mac)]
    #[tokio::test]
    async fn what_has_no_end_is_stopped() {
        let few = Limits {
            seconds: 20,
            file: 64 << 20,
            memory: 400 << 20,
        };
        let why = |name: &'static str, limits: Limits, source: String| async move {
            let work = crate::test_dir().join(format!("rb-{name}-{}", std::process::id()));
            let (o, pdf) = run_within(
                limits,
                &tectonic(),
                &root().join("resources/tex-cache"),
                &work,
                &source,
                Arc::new(Notify::new()),
            )
            .await;
            let _ = std::fs::remove_dir_all(&work);
            assert!(pdf.is_none(), "{name}");
            match o {
                Outcome::Error {
                    mut diagnostics, ..
                } => diagnostics.remove(0).message,
                other => panic!("{name}: {other:?}"),
            }
        };
        let endless = |start: &str, again: &str| {
            format!("\\documentclass{{article}}\\begin{{document}}{start}\\def\\a{{{again}\\a}}\\a\\end{{document}}")
        };
        let (start, line) = (r"\newwrite\f\immediate\openout\f=x", "x".repeat(400));
        let written = endless(start, &format!(r"\immediate\write\f{{{line}}}"));
        let (time, memory, disk) = tokio::join!(
            why("time", Limits { seconds: 1, ..few }, endless("", "")),
            why(
                "memory",
                Limits {
                    memory: 100 << 20,
                    ..few
                },
                written
            ),
            why("disk", Limits { file: 2000, ..few }, template("classic")),
        );
        assert_eq!((&*time, &*memory, &*disk), (TOO_LONG, TOO_LARGE, TOO_LARGE));
    }

    #[tokio::test]
    async fn prints_emoji_with_the_bundled_font_inside_the_sandbox() {
        let src = "\\documentclass{article}\\usepackage{fontspec}\\newfontfamily\\e{NotoEmoji.ttf}\\begin{document}{\\e 🚀 👩‍💻 🇯🇵}\\end{document}";
        let (o, pdf) = compile(src, Arc::new(Notify::new())).await;
        match o {
            Outcome::Ok { diagnostics, .. } => assert!(diagnostics.is_empty(), "{diagnostics:?}"),
            other => panic!("expected ok, got {other:?}"),
        }
        assert!(pdf.unwrap().starts_with(b"%PDF-"));
    }

    #[tokio::test]
    async fn hyphens_read_back_as_plain_hyphens() {
        for font in ["Lato-Regular.ttf", "SourceSansPro-Regular.otf"] {
            let src = format!("\\documentclass{{article}}\\usepackage{{fontspec}}\\setmainfont{{{font}}}\\begin{{document}}+1 (555) 019-6630 on-call\\end{{document}}");
            let (o, pdf) = compile(&src, Arc::new(Notify::new())).await;
            assert!(matches!(o, Outcome::Ok { .. }), "{font}: {o:?}");
            let pdf = pdf.unwrap();
            let tail = String::from_utf8_lossy(&pdf[pdf.len().saturating_sub(4000)..]).into_owned();
            // The appended text map says "-", and the update ends in an xref stream.
            assert!(
                tail.contains("<002D>")
                    && tail.contains("/Type /XRef")
                    && tail.ends_with("%%EOF\n"),
                "{font}"
            );
            // As it lies beside a resume since a version before 1.2.1: this app's, until somebody signs it.
            let end = b"9 0 obj <</Type/Sig>> endobj\nstartxref\n9\n%%EOF\n";
            let signed = [&pdf[..], end].concat();
            assert!(crate::seal::may_go(&pdf, true) && !crate::seal::may_go(&signed, true));
        }
    }

    /// "Oﬀice" is found by nobody who looks for "Office".
    #[tokio::test]
    async fn joined_letters_read_back_as_letters() {
        for font in [
            "texgyrepagella-regular.otf",
            "texgyreheros-regular.otf",
            "lmroman10-regular.otf",
        ] {
            let src = format!("\\documentclass{{article}}\\usepackage{{fontspec}}\\setmainfont{{{font}}}\\begin{{document}}Office staff, efficient, affluent, waffle, find, fly\\end{{document}}");
            let (o, pdf) = compile(&src, Arc::new(Notify::new())).await;
            assert!(matches!(o, Outcome::Ok { .. }), "{font}: {o:?}");
            let pdf = pdf.unwrap();
            if let Ok(dir) = std::env::var("RB_JOINED_PDF") {
                std::fs::write(format!("{dir}/{font}.pdf"), &pdf).unwrap();
            }
            let tail = String::from_utf8_lossy(&pdf[pdf.len().saturating_sub(6000)..]).into_owned();
            assert!(
                tail.contains("<006600660069>") && tail.contains("<00660066006C>"),
                "{font}"
            );
        }
    }

    #[tokio::test]
    async fn greek_reads_back_as_greek() {
        let src = "\\documentclass{article}\\usepackage{fontspec}\\setmainfont{SourceSansPro-Regular.otf}\\begin{document}αβγδ ικλ υφχψω Δ\\end{document}";
        let (o, pdf) = compile(src, Arc::new(Notify::new())).await;
        assert!(matches!(o, Outcome::Ok { .. }), "{o:?}");
        let pdf = pdf.unwrap();
        if let Ok(path) = std::env::var("RB_GREEK_PDF") {
            std::fs::write(path, &pdf).unwrap();
        }
        let tail = String::from_utf8_lossy(&pdf[pdf.len().saturating_sub(6000)..]).into_owned();
        for code in [
            "03B1", "03B2", "03B3", "03B9", "03C5", "03C6", "03C7", "0394",
        ] {
            assert!(tail.contains(&format!("<{code}>")), "{code}");
        }
    }

    #[tokio::test]
    async fn writes_a_synctex_map_for_the_source() {
        let cancel = Arc::new(Notify::new());
        let work = crate::test_dir()
            .join(format!("rb-test-{}", std::process::id()))
            .join(format!("{:p}", &cancel));
        let (o, _) = run(
            &tectonic(),
            &root().join("resources/tex-cache"),
            &work,
            &template("classic"),
            cancel,
        )
        .await;
        assert!(matches!(o, Outcome::Ok { .. }), "{o:?}");
        let packed = std::fs::read(work.join("main.synctex.gz")).unwrap();
        let map = unpacked(&packed).expect("synctex written");
        assert!(map.starts_with("SyncTeX Version:1") && map.contains("{1"));
    }

    #[tokio::test]
    async fn reports_error_line() {
        let src = template("classic").replacen(
            "\\begin{document}",
            "\\begin{document}\n\\undefinedcommand",
            1,
        );
        let line = src
            .lines()
            .position(|l| l.contains("\\undefinedcommand"))
            .unwrap() as u32
            + 1;
        let (o, _) = compile(&src, Arc::new(Notify::new())).await;
        match o {
            Outcome::Error { diagnostics, .. } => {
                assert!(diagnostics.iter().any(|d| d.line == Some(line)))
            }
            other => panic!("expected error, got {other:?}"),
        }
    }

    #[tokio::test]
    async fn compiles_plain_default_font_documents() {
        for size in ["10pt", "11pt", "12pt"] {
            let src = format!(
                "\\documentclass[{size}]{{article}}\\usepackage{{hyperref}}\\begin{{document}}\\title{{T}}\\maketitle\\section{{A}}\\label{{a}}\\subsection{{B}}\\textbf{{b}} \\textit{{i}} \\texttt{{t}} \\textsc{{s}} \\textsf{{f}} see \\ref{{a}} $x^2+\\sum_i$\\end{{document}}"
            );
            let (o, _) = compile(&src, Arc::new(Notify::new())).await;
            assert!(matches!(o, Outcome::Ok { .. }), "{size}: {o:?}");
        }
    }

    #[cfg(mac)]
    #[tokio::test]
    async fn sandbox_blocks_reading_private_files() {
        let secret_dir = crate::test_dir().join(format!("rb-secret-{}", std::process::id()));
        std::fs::create_dir_all(&secret_dir).unwrap();
        let secret = secret_dir.join("secret.tex");
        std::fs::write(&secret, "TOPSECRETTOKEN").unwrap();
        let src = format!(
            "\\documentclass{{article}}\\begin{{document}}x\\input{{{}}}\\end{{document}}",
            secret.display()
        );
        let (o, pdf) = compile(&src, Arc::new(Notify::new())).await;
        assert!(
            matches!(o, Outcome::Error { .. }),
            "reading {} should fail: {o:?}",
            secret.display()
        );
        assert!(pdf.is_none());

        let target = secret_dir.join("written.txt");
        let src = format!(
            "\\documentclass{{article}}\\begin{{document}}\\newwrite\\w\\immediate\\openout\\w={} \\immediate\\write\\w{{x}}\\immediate\\closeout\\w ok\\end{{document}}",
            target.display()
        );
        let _ = compile(&src, Arc::new(Notify::new())).await;
        assert!(!target.exists(), "the engine wrote outside its work dir");
        let _ = std::fs::remove_dir_all(&secret_dir);
    }

    #[tokio::test]
    async fn cancels() {
        let cancel = Arc::new(Notify::new());
        cancel.notify_one();
        let (o, _) = compile(&template("classic"), cancel).await;
        assert!(matches!(o, Outcome::Cancelled));
    }
}
