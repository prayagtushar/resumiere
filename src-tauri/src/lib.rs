mod agents;
mod ai;
mod compile;
mod diagnostics;
mod files;
mod finder;
mod fontfmt;
mod fonts;
mod github;
mod importer;
mod menu;
mod paths;
mod settings;
mod spell;
mod updates;
mod workspace;

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager, RunEvent};

#[derive(Default)]
struct Unsaved(AtomicBool);

#[tauri::command]
fn set_unsaved(state: tauri::State<'_, Unsaved>, unsaved: bool) {
    state.0.store(unsaved, Ordering::SeqCst);
}

#[tauri::command]
fn quit_now(app: tauri::AppHandle, state: tauri::State<'_, Unsaved>) {
    state.0.store(false, Ordering::SeqCst);
    app.exit(0);
}

async fn smoke(app: tauri::AppHandle) -> i32 {
    let source = std::fs::read_to_string(paths::templates(&app).join("classic/main.tex"))
        .unwrap_or_default();
    let state = app.state::<compile::CompileState>();
    match compile::compile_doc(&app, &state, "smoke", &source).await {
        Ok(compile::Outcome::Ok { duration_ms, .. }) => {
            let bytes = compile::last_pdf(&state, "smoke")
                .map(|p| p.len())
                .unwrap_or(0);
            println!("[smoke] ok in {duration_ms:.0} ms ({bytes} bytes)");
            smoke_extras(app).await
        }
        other => {
            println!("[smoke] failed: {other:?}");
            1
        }
    }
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
    let ok = words == ["migratoin"]
        && steps.is_ok()
        && tree == ["Applications", "Applications/Backend.resume"];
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
        .manage(Unsaved::default())
        .on_window_event(|window, event| {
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
            compile::clear_work_dirs(app.handle());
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
            files::open_file_dialog,
            files::open_path,
            files::save_file,
            files::write_pdf_beside,
            files::peek_file,
            files::import_dropped,
            finder::workspace_drag_out,
            finder::workspace_copy,
            finder::pasteboard_files,
            files::save_file_as,
            files::export_file,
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
            fonts::system_fonts,
            settings::get_settings,
            settings::set_settings,
            ai::ai_rewrite,
            ai::ai_json,
            agents::detect_agents,
            agents::agent_sign_in,
            agents::agent_cancel,
            spell::spell_check,
            updates::update,
            github::github_signals,
            importer::pick_import_file,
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
