use serde::Serialize;
use tauri::{AppHandle, Runtime};
use tauri_plugin_updater::UpdaterExt;

pub const UPDATE_URL: Option<&str> = option_env!("RB_UPDATE_URL");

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
    Installed {
        version: String,
    },
}

#[tauri::command]
pub async fn update<R: Runtime>(app: AppHandle<R>, install: bool) -> Result<UpdateStatus, String> {
    let Some(url) = UPDATE_URL else {
        return Ok(UpdateStatus::NotConfigured);
    };
    let url = url.parse().map_err(|e| format!("Bad update URL: {e}"))?;

    let updater = app
        .updater_builder()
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
    let version = update.version.clone();
    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|e| format!("Update failed: {e}"))?;
    Ok(UpdateStatus::Installed { version })
}
