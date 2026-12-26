use crate::paths;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Runtime};

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Stored {
    pub compile_delay_ms: u32,
    /// One of `agents::IDS`, `apple::ID` for the model on this Mac, "none" for no AI at all, or empty until
    /// one of them has been found or picked.
    pub ai_provider: String,
    pub agent_model: String,

    pub workspace: Option<String>,

    pub autosave: bool,

    /// Look for a newer version once a day. `None` until the user has been asked.
    pub check_updates: Option<bool>,
    #[serde(skip_deserializing)]
    pub can_update: bool,
    #[serde(skip_deserializing)]
    pub version: &'static str,
    /// What this Mac prints on, which goes by its region: "a4" or "letter".
    #[serde(skip_deserializing)]
    pub paper: String,
}

impl Default for Stored {
    fn default() -> Self {
        Self {
            compile_delay_ms: 1000,
            ai_provider: String::new(),
            agent_model: String::new(),
            workspace: None,
            autosave: true,
            check_updates: None,
            can_update: false,
            version: env!("CARGO_PKG_VERSION"),
            paper: String::new(),
        }
    }
}

pub type Settings = Stored;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Patch {
    compile_delay_ms: Option<u32>,
    ai_provider: Option<String>,
    /// What was found for someone who hasn't chosen. Whatever they chose while it was looked for stands.
    ai_if_unset: Option<String>,
    agent_model: Option<String>,
    autosave: Option<bool>,
    check_updates: Option<bool>,
}

fn known(provider: &str) -> bool {
    crate::agents::IDS.contains(&provider) || [crate::apple::ID, "none"].contains(&provider)
}

fn file<R: Runtime>(app: &AppHandle<R>) -> std::path::PathBuf {
    paths::data(app).join("settings.json")
}

pub fn stored<R: Runtime>(app: &AppHandle<R>) -> Stored {
    let mut s = std::fs::read_to_string(file(app))
        .ok()
        .and_then(|s| serde_json::from_str::<Stored>(&s).ok())
        .unwrap_or_default();
    // Older versions offered an API key and Ollama; those settings fall back to auto.
    if !known(&s.ai_provider) {
        s.ai_provider = String::new();
        s.agent_model = String::new();
    }
    s.can_update = crate::updates::UPDATE_URL.is_some();
    s
}

/// For the commands only: they run on the main thread, where macOS is to be asked about paper.
fn with_paper(mut s: Stored) -> Settings {
    let paper = objc2_app_kit::NSPrintInfo::sharedPrintInfo().paperSize();
    s.paper = if paper.width < 600.0 { "a4" } else { "letter" }.into();
    s
}

#[tauri::command]
pub fn get_settings<R: Runtime>(app: AppHandle<R>) -> Settings {
    with_paper(stored(&app))
}

fn change(s: &mut Stored, patch: Patch) {
    if let Some(ms) = patch.compile_delay_ms {
        s.compile_delay_ms = ms.clamp(300, 5000);
    }
    if let Some(p) = patch.ai_provider {
        if p.is_empty() || known(&p) {
            if p != s.ai_provider {
                s.agent_model = String::new();
            }
            s.ai_provider = p;
        }
    }
    if let Some(p) = patch.ai_if_unset {
        if s.ai_provider.is_empty() && known(&p) {
            s.ai_provider = p;
        }
    }
    if let Some(m) = patch.agent_model {
        if m.len() < 100
            && m.chars()
                .all(|c| c.is_ascii_alphanumeric() || " -_.:/#[]()".contains(c))
        {
            s.agent_model = m.trim().to_string();
        }
    }
    if let Some(a) = patch.autosave {
        s.autosave = a;
    }
    if patch.check_updates.is_some() {
        s.check_updates = patch.check_updates;
    }
}

#[tauri::command]
pub fn set_settings<R: Runtime>(app: AppHandle<R>, patch: Patch) -> Result<Settings, String> {
    let mut s = stored(&app);
    change(&mut s, patch);
    std::fs::write(file(&app), serde_json::to_string_pretty(&s).unwrap())
        .map_err(|e| e.to_string())?;
    Ok(with_paper(s))
}

pub fn set_workspace<R: Runtime>(app: &AppHandle<R>, root: Option<String>) -> Result<(), String> {
    let mut s = stored(app);
    s.workspace = root;
    std::fs::write(file(app), serde_json::to_string_pretty(&s).unwrap()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_found_never_replaces_a_choice() {
        let after = |chosen: &str, patch: &str| {
            let mut s = Stored {
                ai_provider: chosen.into(),
                ..Stored::default()
            };
            change(&mut s, serde_json::from_str(patch).unwrap());
            s.ai_provider
        };
        assert_eq!(after("", r#"{"aiIfUnset":"apple"}"#), "apple");
        for chosen in ["none", "apple", "codex"] {
            assert_eq!(after(chosen, r#"{"aiIfUnset":"claude-code"}"#), chosen);
        }
        assert_eq!(after("codex", r#"{"aiProvider":"none"}"#), "none");
        assert_eq!(after("none", r#"{"aiProvider":""}"#), "");
        assert_eq!(after("none", r#"{"aiProvider":"something"}"#), "none");
        assert_eq!(after("", r#"{"aiIfUnset":"something"}"#), "");
    }

    #[test]
    fn settings_from_before_still_load_and_nothing_is_decided_for_you() {
        let s: Stored =
            serde_json::from_str(r#"{"compileDelayMs":500,"canUpdate":true,"gone":1}"#).unwrap();
        assert_eq!(s.compile_delay_ms, 500);
        assert!(s.autosave && s.check_updates.is_none() && !s.can_update);
        assert!(serde_json::to_string(&s)
            .unwrap()
            .contains(r#""checkUpdates":null"#));
        let p: Patch = serde_json::from_str(r#"{"checkUpdates":false}"#).unwrap();
        assert_eq!(p.check_updates, Some(false));
    }
}
