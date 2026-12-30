mod agents;
mod ai;
mod apple;
mod browser;
mod compile;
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

/// Elsewhere the window opens at the size it was made with.
#[cfg(not(mac))]
fn remember_place<R: tauri::Runtime>(_window: &tauri::WebviewWindow<R>) {}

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
    say!("[smoke] spell check (main thread): {words:?}");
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
            Ok(s) => println!(
                "[smoke] update: {}",
                serde_json::to_string(&s).unwrap_or_default()
            ),
            Err(e) => say!("[smoke] update error: {e}"),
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
    let app = tauri::Builder::default()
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
                drops::listen(&w);
            }
            quit::ask_before_ending(app.handle());
            // Where a file is opened by starting the app with its name, as Windows does on a double click.
            #[cfg(not(target_os = "macos"))]
            for arg in std::env::args_os().skip(1) {
                let path = std::path::PathBuf::from(arg);
                if path.is_file() {
                    files::handle_open_request(app.handle(), path);
                }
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
            if std::env::var("RB_SMOKE").as_deref() == Ok("1") {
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
            programs::end_all();
        }
        let _ = (handle, event);
    });
}
