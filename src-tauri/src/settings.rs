use crate::paths;
use serde::{Deserialize, Serialize};
use tauri::{window::Color, AppHandle, Runtime, Theme};

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Stored {
    /// One of `agents::IDS`, `apple::ID` for the model on this Mac, "none" for no AI at all, or empty until
    /// one of them has been found or picked.
    pub ai_provider: String,
    pub agent_model: String,
    /// What the AI is always to keep to, in the person's own words.
    pub instructions: String,
    /// What it has been told about them, to use again.
    pub memory: Vec<String>,
    /// The assistant's edits go in at once, instead of being asked about one by one.
    pub direct_edits: bool,

    pub workspace: Option<String>,

    pub autosave: bool,
    /// "light" or "dark" where it was picked. Empty is as the Mac is.
    pub theme: String,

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
            ai_provider: String::new(),
            agent_model: String::new(),
            instructions: String::new(),
            memory: Vec::new(),
            direct_edits: true,
            workspace: None,
            autosave: true,
            theme: String::new(),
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
    ai_provider: Option<String>,
    /// What was found for someone who hasn't chosen. Whatever they chose while it was looked for stands.
    ai_if_unset: Option<String>,
    agent_model: Option<String>,
    instructions: Option<String>,
    memory: Option<Vec<String>>,
    direct_edits: Option<bool>,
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
    if let Some(t) = patch.instructions {
        s.instructions = t.chars().take(4000).collect();
    }
    if let Some(all) = patch.memory {
        let short = |f: String| f.trim().chars().take(300).collect::<String>();
        s.memory = all
            .into_iter()
            .map(short)
            .filter(|f| !f.is_empty())
            .take(100)
            .collect();
    }
    if let Some(d) = patch.direct_edits {
        s.direct_edits = d;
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

/// The theme that was picked, for a window that opens before its page can say.
pub fn theme(s: &Stored) -> Option<Theme> {
    match s.theme.as_str() {
        "light" => Some(Theme::Light),
        "dark" => Some(Theme::Dark),
        _ => None,
    }
}

/// What a window shows until its page is drawn, and at its edges while it is resized: `--bg` of main.css.
pub fn ground(theme: Option<Theme>) -> Color {
    match theme {
        Some(Theme::Dark) => Color(0x16, 0x16, 0x16, 0xff),
        _ => Color(0xf6, 0xf6, 0xf4, 0xff),
    }
}

#[tauri::command]
pub fn set_theme<R: Runtime>(app: AppHandle<R>, theme: &str) {
    let mut s = stored(&app);
    let picked = if theme == "system" { "" } else { theme };
    if s.theme != picked {
        s.theme = picked.into();
        let _ = std::fs::write(file(&app), serde_json::to_string_pretty(&s).unwrap());
    }
    app.set_theme(self::theme(&s));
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
        assert!(s.autosave && s.check_updates.is_none() && !s.can_update && theme(&s).is_none());
        assert!(serde_json::to_string(&s)
            .unwrap()
            .contains(r#""checkUpdates":null"#));
        let p: Patch = serde_json::from_str(r#"{"checkUpdates":false}"#).unwrap();
        assert_eq!(p.check_updates, Some(false));
    }
}
