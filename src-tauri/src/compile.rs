use crate::diagnostics::{self, Diagnostic};
use crate::paths;
use serde::Serialize;
use std::collections::HashMap;
use std::path::Path;
use std::process::Stdio;
use std::sync::{Arc, Mutex};
use std::time::Instant;
use tauri::{ipc::Response, AppHandle, Runtime, State};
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
    pdf: Option<Vec<u8>>,
    /// SyncTeX map for `pdf`, kept beside it so the two always match.
    synctex: Option<String>,
    used: u64,

    pdf_source: Option<u64>,
    pdf_diagnostics: Vec<Diagnostic>,
}

fn hash(source: &str) -> u64 {
    use std::hash::{Hash, Hasher};
    let mut h = std::collections::hash_map::DefaultHasher::new();
    source.hash(&mut h);
    h.finish()
}

#[derive(Default)]
pub struct CompileState(Mutex<HashMap<String, Slot>>);

/// One open resume uses four: its page, fit trials, template pictures and letter.
/// Room for two, so the open one is never dropped while it can still be exported.
const KEEP_DOCS: usize = 8;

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

const SANDBOX: &str = r#"(version 1)
(allow default)
(deny network*)
(deny process-exec (require-not (literal (param "EXE"))))
(deny file-write* (require-not (require-any (subpath (param "WORK")) (literal "/dev/null"))))
(deny file-read-data (require-not (require-any
  (literal "/") (subpath "/System") (subpath "/usr") (subpath "/Library/Fonts") (subpath "/private/var/db") (subpath "/dev")
  (subpath (param "HOMEFONTS")) (subpath (param "CACHE")) (subpath (param "WORK")) (subpath (param "FONTS")) (subpath (param "EXEDIR")))))
"#;

const SANDBOX_EXEC: &str = "/usr/bin/sandbox-exec";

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
    let started = Instant::now();
    if let Err(e) = tokio::fs::create_dir_all(work_dir).await {
        return (err(e.to_string(), started), None);
    }
    if let Err(e) = tokio::fs::write(work_dir.join("main.tex"), source).await {
        return (err(e.to_string(), started), None);
    }
    link_emoji_font(work_dir, cache);
    let mut child = match engine(tectonic, cache, work_dir)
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

    let status = tokio::select! {
        status = child.wait() => status,
        _ = cancel.notified() => {
            let _ = child.kill().await;
            return (Outcome::Cancelled, None);
        }
    };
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
    let _ = std::fs::remove_file(&link);
    #[cfg(unix)]
    let _ = std::os::unix::fs::symlink(&target, &link);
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
}

pub async fn compile_doc<R: Runtime>(
    app: &AppHandle<R>,
    state: &CompileState,
    doc_id: &str,
    source: &str,
) -> Result<Outcome, String> {
    if !paths::safe_component(doc_id) {
        return Err("bad document id".into());
    }
    let cancel = Arc::new(Notify::new());
    let source_hash = hash(source);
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

        if slot.pdf.is_some() && slot.pdf_source == Some(source_hash) {
            return Ok(Outcome::Ok {
                duration_ms: 0.0,
                diagnostics: slot.pdf_diagnostics.clone(),
            });
        }
        slot.cancel = Some(cancel.clone());
    }
    let work_dir = paths::data(app).join("compile").join(doc_id);
    let _ = std::fs::create_dir_all(&work_dir);
    link_fonts(&work_dir, &paths::fonts(app));

    let (outcome, pdf) = run(
        &paths::tectonic(),
        &paths::tex_cache(app),
        &work_dir,
        source,
        cancel.clone(),
    )
    .await;
    let synctex = pdf.as_ref().and_then(|_| read_synctex_file(&work_dir));

    let mut map = state.0.lock().unwrap();
    if let Some(slot) = map.get_mut(doc_id) {
        let current = slot
            .cancel
            .as_ref()
            .map(|c| Arc::ptr_eq(c, &cancel))
            .unwrap_or(false);
        if current {
            slot.cancel = None;
            if pdf.is_some() {
                slot.pdf = pdf;
                slot.synctex = synctex;
                slot.pdf_source = Some(source_hash);
                if let Outcome::Ok { diagnostics, .. } = &outcome {
                    slot.pdf_diagnostics = diagnostics.clone();
                }
            }
        }
    }
    Ok(outcome)
}

#[tauri::command]
pub async fn compile<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, CompileState>,
    doc_id: String,
    source: String,
) -> Result<Outcome, String> {
    compile_doc(&app, &state, &doc_id, &source).await
}

#[tauri::command]
pub fn read_pdf(state: State<'_, CompileState>, doc_id: String) -> Result<Response, String> {
    let map = state.0.lock().unwrap();
    map.get(&doc_id)
        .and_then(|s| s.pdf.clone())
        .map(Response::new)
        .ok_or_else(|| "no PDF yet".into())
}

/// A resume's map is a few hundred kilobytes; anything far larger is not ours.
const MAX_SYNCTEX: u64 = 16 * 1024 * 1024;

fn read_synctex_file(work_dir: &Path) -> Option<String> {
    use std::io::Read;
    let file = std::fs::File::open(work_dir.join("main.synctex.gz")).ok()?;
    let mut text = String::new();
    flate2::read::GzDecoder::new(file)
        .take(MAX_SYNCTEX)
        .read_to_string(&mut text)
        .ok()?;
    Some(text)
}

#[tauri::command]
pub fn read_synctex(state: State<'_, CompileState>, doc_id: String) -> Option<String> {
    let map = state.0.lock().unwrap();
    map.get(&doc_id).and_then(|s| s.synctex.clone())
}

#[cfg(test)]
pub fn store_pdf(state: &CompileState, doc_id: &str, pdf: Vec<u8>) {
    state
        .0
        .lock()
        .unwrap()
        .entry(doc_id.to_string())
        .or_default()
        .pdf = Some(pdf);
}

pub fn last_pdf(state: &CompileState, doc_id: &str) -> Option<Vec<u8>> {
    state
        .0
        .lock()
        .unwrap()
        .get(doc_id)
        .and_then(|s| s.pdf.clone())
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

    async fn compile(source: &str, cancel: Arc<Notify>) -> (Outcome, Option<Vec<u8>>) {
        let work = std::env::temp_dir()
            .join(format!("rb-test-{}", std::process::id()))
            .join(format!("{:p}", &cancel));
        run(
            &root().join("src-tauri/binaries/tectonic-aarch64-apple-darwin"),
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
        let work = std::env::temp_dir()
            .join(format!("rb-test-{}", std::process::id()))
            .join(format!("{:p}", &cancel));
        let (o, _) = run(
            &root().join("src-tauri/binaries/tectonic-aarch64-apple-darwin"),
            &root().join("resources/tex-cache"),
            &work,
            &template("classic"),
            cancel,
        )
        .await;
        assert!(matches!(o, Outcome::Ok { .. }), "{o:?}");
        let map = read_synctex_file(&work).expect("synctex written");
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

    #[tokio::test]
    async fn sandbox_blocks_reading_private_files() {
        let secret_dir = std::env::temp_dir().join(format!("rb-secret-{}", std::process::id()));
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
