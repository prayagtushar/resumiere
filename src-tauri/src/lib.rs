mod agents;
mod ai;
mod apple;
mod compile;
mod diagnostics;
mod drawn;
mod files;
mod finder;
mod fontfmt;
mod fonts;
mod forms;
mod github;
mod importer;
mod join;
mod menu;
mod ocr;
mod page;
mod paths;
mod pdf_text;
mod print;
mod settings;
mod share;
mod spell;
mod updates;
mod versions;
mod workspace;

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager, RunEvent};

/// Opens a window where it was left, and as large. macOS keeps that by the window's name, and sees to it
/// that it is on a screen that is there.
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

#[derive(Default)]
struct Unsaved(AtomicBool);

#[tauri::command]
fn set_unsaved(state: tauri::State<'_, Unsaved>, unsaved: bool) {
    state.0.store(unsaved, Ordering::SeqCst);
}

#[tauri::command]
fn quit_now(app: tauri::AppHandle, state: tauri::State<'_, Unsaved>, reopen: bool) {
    state.0.store(false, Ordering::SeqCst);
    // Started the way Finder does it, the new window comes to the front. Tauri's own restart can leave it behind others.
    let me = std::env::current_exe().unwrap_or_default();
    if let (true, Some(bundle)) = (reopen, me.ancestors().nth(3)) {
        let _ = std::process::Command::new("/usr/bin/open")
            .arg("-n")
            .arg(bundle)
            .spawn();
    }
    app.exit(0);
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
            println!("[smoke] ok in {duration_ms:.0} ms ({bytes} bytes)");
            // Double-click in the PDF needs the SyncTeX map stored beside it.
            let sync = compile::read_synctex(state.clone(), "smoke".into()).unwrap_or_default();
            if !sync.starts_with("SyncTeX Version:1") {
                println!("[smoke] failed: no SyncTeX map beside the PDF");
                return 1;
            }
            println!("[smoke] synctex: {} lines", sync.lines().count());
            smoke_extras(app).await
        }
        other => {
            println!("[smoke] failed: {other:?}");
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
    let glyphs = "\\documentclass{article}\\usepackage{fontspec}\\IfFileExists{NotoEmoji.ttf}{\\newfontfamily\\e{NotoEmoji.ttf}}{\\let\\e\\relax}\\newfontfamily\\cjk{Arial Unicode.ttf}[Path=/System/Library/Fonts/Supplemental/]\\begin{document}{\\e 🚀 👩‍💻 🇯🇵} {\\cjk 日本語 한국어}\\end{document}";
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
    )
    .await?;
    let recents = files::read_recents(app);
    let opened = files::open_path_impl(app, &path);
    let listed = menu::recents_shown(app);
    files::write_recents(app, &recents);
    if opened?.content != content {
        return Err("reopened file differs".into());
    }
    if listed.first().map(String::as_str) != Some("Résumé – test") {
        return Err(format!("File > Open Recent shows {listed:?}"));
    }
    let pdf =
        files::write_pdf_beside(granted, state.clone(), "smoke-glyphs".into(), p, false).await?;
    let pdf_ok = std::fs::read(&pdf).is_ok_and(|b| b == resume);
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
    if !pdf_ok || !export.starts_with(b"%PDF-") {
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
    println!("[smoke] spell check (main thread): {words:?}");
    let dir = std::env::temp_dir().join(format!("rb-smoke-ws-{}", std::process::id()));
    let _ = std::fs::create_dir_all(&dir);
    let w = workspace::Ws::new(dir.clone());
    let steps = (|| -> Result<Vec<String>, String> {
        let folder = w.create_folder("", "Applications")?;
        let file = w.create_file("", "Base", "resume", "{}")?;
        let renamed = w.rename(&file, "Backend")?;
        let moved = w.move_to(&renamed, &folder)?;
        let copy = w.duplicate(&moved)?;
        w.trash(&copy)?;
        Ok(vec![folder, file, renamed, moved, copy])
    })();
    let tree: Vec<String> = fn_paths(&w.tree());
    let _ = std::fs::remove_dir_all(&dir);
    println!("[smoke] workspace ops: {steps:?} -> tree {tree:?}");
    if updates::UPDATE_URL.is_some() {
        let install = std::env::var("RB_SMOKE_UPDATE").as_deref() == Ok("install");
        match updates::update(app.clone(), install).await {
            Ok(s) => println!(
                "[smoke] update: {}",
                serde_json::to_string(&s).unwrap_or_default()
            ),
            Err(e) => println!("[smoke] update error: {e}"),
        }
    }
    let e2e = smoke_end_to_end(&app).await;
    println!("[smoke] end to end: {e2e:?}");
    let ok = words == ["migratoin"]
        && steps.is_ok()
        && tree == ["Applications", "Applications/Backend.resume"]
        && e2e.is_ok();
    println!("[smoke] extras {}", if ok { "ok" } else { "FAILED" });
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

#[cfg(debug_assertions)]
fn e2e_drop(app: tauri::AppHandle) {
    use tauri::Emitter;
    let Ok(list) = std::env::var("RB_E2E_DROP") else {
        return;
    };
    let delay: u64 = std::env::var("RB_E2E_DROP_DELAY")
        .ok()
        .and_then(|d| d.parse().ok())
        .unwrap_or(8);
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(delay));
        let paths: Vec<&str> = list.split(',').collect();
        let payload = serde_json::json!({ "paths": paths, "position": { "x": 400, "y": 300 } });
        let _ = app.emit_to(
            tauri::EventTarget::AnyLabel {
                label: "main".into(),
            },
            "tauri://drag-drop",
            payload,
        );
        println!("[e2e] dropped {} file(s)", paths.len());
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(compile::CompileState::default())
        .manage(files::PendingOpens::default())
        .manage(files::Granted::default())
        .manage(files::Elsewhere::default())
        .manage(Unsaved::default())
        .manage(forms::Pieces::default())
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
                if window.state::<Unsaved>().0.load(Ordering::SeqCst) {
                    api.prevent_close();
                    let _ = window.emit("quit-requested", ());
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
            // The window is there before its page, so it opens in the colors the page will have.
            if let Some(theme) = settings::theme(&settings::stored(app.handle())) {
                app.set_theme(Some(theme));
            }
            if let Some(w) = app.get_webview_window("main") {
                let color = settings::ground(w.theme().ok());
                let _ = w.as_ref().window().set_background_color(Some(color));
                remember_place(&w);
            }
            compile::clear_work_dirs(app.handle());
            menu::show_recents(app.handle(), &files::read_recents(app.handle()));
            let handle = app.handle().clone();
            std::thread::spawn(move || versions::prune(&handle));
            if std::env::var("RB_SMOKE").as_deref() == Ok("1") {
                let handle = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    let code = smoke(handle.clone()).await;
                    handle.exit(code);
                });
            }
            #[cfg(debug_assertions)]
            e2e_drop(app.handle().clone());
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
            files::save_file_as,
            files::export_file,
            files::reveal_file,
            print::print_pdf,
            share::share_pdf,
            share::write_mail,
            share::mail_app,
            share::mail_pdf,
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
            set_unsaved,
            quit_now,
        ])
        .build(tauri::generate_context!())
        .expect("error while building the app");

    app.run(|handle, event| {
        #[cfg(target_os = "macos")]
        if let RunEvent::Opened { urls } = &event {
            for url in urls {
                if let Ok(path) = url.to_file_path() {
                    files::handle_open_request(handle, path);
                }
            }
        }
        if let RunEvent::ExitRequested { api, code, .. } = &event {
            if code.is_none() && handle.state::<Unsaved>().0.load(Ordering::SeqCst) {
                api.prevent_exit();
                let _ = handle.emit("quit-requested", ());
            }
        }
        let _ = (handle, event);
    });
}
