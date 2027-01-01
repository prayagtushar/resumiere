use serde::Serialize;
use tauri::{AppHandle, Runtime};
use tauri_plugin_updater::UpdaterExt;

pub const UPDATE_URL: Option<&str> = option_env!("RB_UPDATE_URL");

/// How long a server may keep silent, also halfway through. (`timeout` of the builder is only for the look, not for the
/// download, and it would cut off a slow one.)
const ANSWER: std::time::Duration = std::time::Duration::from_secs(45);

#[derive(Serialize)]
#[serde(rename_all = "camelCase", tag = "status")]
pub enum UpdateStatus {
    NotConfigured,
    UpToDate {
        current: String,
    },
    Available {
        current: String,
        version: String,
        notes: Option<String>,
    },
    #[cfg_attr(not(mac), allow(dead_code))]
    Installed {
        version: String,
    },
    /// Off the Mac: fetched and checked, and waiting for `finish_update`.
    #[cfg_attr(mac, allow(dead_code))]
    Downloaded {
        version: String,
    },
}

/// The update that was fetched, until the window says nothing unsaved is open. On Windows putting it in ends the
/// app at once, so that is a step of its own.
#[cfg(not(mac))]
static READY: std::sync::Mutex<Option<(tauri_plugin_updater::Update, Vec<u8>)>> =
    std::sync::Mutex::new(None);

#[cfg(not(mac))]
#[tauri::command]
pub async fn finish_update() -> Result<(), String> {
    let ready = READY.lock().unwrap_or_else(|e| e.into_inner()).take();
    let (update, bytes) =
        ready.ok_or("The update has to be fetched again. Choose Check for Updates.")?;
    update
        .install(bytes)
        .map_err(|e| format!("Update failed: {e}"))
}

/// The Mac puts an update in while the app runs, in one step.
#[cfg(mac)]
#[tauri::command]
pub async fn finish_update() -> Result<(), String> {
    Ok(())
}

#[tauri::command]
pub async fn update<R: Runtime>(app: AppHandle<R>, install: bool) -> Result<UpdateStatus, String> {
    let Some(url) = UPDATE_URL else {
        return Ok(UpdateStatus::NotConfigured);
    };
    let url = url.parse().map_err(|e| format!("Bad update URL: {e}"))?;

    let updater = app
        .updater_builder()
        .configure_client(|c| c.connect_timeout(ANSWER).read_timeout(ANSWER))
        .endpoints(vec![url])
        .map_err(|e| e.to_string())?
        .build()
        .map_err(|e| e.to_string())?;
    let current = app.package_info().version.to_string();
    let Some(update) = updater
        .check()
        .await
        .map_err(|e| format!("Couldn't check for updates: {e}"))?
    else {
        return Ok(UpdateStatus::UpToDate { current });
    };
    if !install {
        return Ok(UpdateStatus::Available {
            current,
            version: update.version.clone(),
            notes: update.body.clone(),
        });
    }
    // Opened straight from its disk image, the app can't replace itself.
    let here = std::env::current_exe().unwrap_or_default();
    let writing = std::fs::OpenOptions::new().write(true).open(here);
    if writing.is_err_and(|e| e.raw_os_error() == Some(30)) {
        return Err("Drag Résumière into your Applications folder and open it from there. Then it can update itself.".into());
    }
    let version = update.version.clone();
    let failed = |e: tauri_plugin_updater::Error| match e {
        tauri_plugin_updater::Error::Reqwest(_) => {
            "The download stopped. Check your internet connection and try again.".to_string()
        }
        e => format!("Update failed: {e}"),
    };
    #[cfg(mac)]
    {
        update
            .download_and_install(|_, _| {}, || {})
            .await
            .map_err(failed)?;
        Ok(UpdateStatus::Installed { version })
    }
    #[cfg(not(mac))]
    {
        let bytes = update.download(|_, _| {}, || {}).await.map_err(failed)?;
        *READY.lock().unwrap_or_else(|e| e.into_inner()) = Some((update, bytes));
        Ok(UpdateStatus::Downloaded { version })
    }
}
