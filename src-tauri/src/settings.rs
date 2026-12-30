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
    /// What they ask of the assistant again and again.
    pub requests: Vec<String>,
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
            requests: Vec::new(),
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
    requests: Option<Vec<String>>,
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
#[cfg(mac)]
fn with_paper(mut s: Stored) -> Settings {
    let paper = objc2_app_kit::NSPrintInfo::sharedPrintInfo().paperSize();
    s.paper = if paper.width < 600.0 { "a4" } else { "letter" }.into();
    s
}

#[cfg(not(mac))]
fn with_paper(mut s: Stored) -> Settings {
    s.paper = if letter_here() { "letter" } else { "a4" }.into();
    s
}

/// Windows knows the paper of the region it is set to.
#[cfg(windows)]
fn letter_here() -> bool {
    const PAPER_AS_A_NUMBER: u32 = 0x100A | 0x2000_0000;
    #[link(name = "kernel32")]
    extern "system" {
        fn GetLocaleInfoEx(locale: *const u16, what: u32, data: *mut u16, len: i32) -> i32;
    }
    // The number takes the room of two of the characters this is counted in.
    let mut paper = 0_u32;
    let user = std::ptr::null();
    let room = std::ptr::addr_of_mut!(paper).cast();
    let got = unsafe { GetLocaleInfoEx(user, PAPER_AS_A_NUMBER, room, 2) };
    // 1 is Letter and 5 is Legal; 8 and 9 are A3 and A4.
    got != 0 && matches!(paper, 1 | 5)
}

/// Elsewhere the region is in the language the system is set to, as in "en_US.UTF-8".
#[cfg(not(any(mac, windows)))]
fn letter_here() -> bool {
    let set = ["LC_ALL", "LC_PAPER", "LANG"]
        .iter()
        .find_map(|name| std::env::var(name).ok().filter(|v| !v.is_empty()));
    set.is_some_and(|lang| letter_in(&lang))
}

/// The countries that print on Letter; everybody else has A4.
#[cfg(not(any(mac, windows)))]
fn letter_in(lang: &str) -> bool {
    const LETTER: [&str; 12] = [
        "US", "CA", "MX", "PH", "CL", "CO", "VE", "CR", "GT", "PA", "DO", "PR",
    ];
    let region = lang
        .split(['.', '@'])
        .next()
        .and_then(|l| l.split('_').nth(1));
    region.is_some_and(|r| LETTER.contains(&r))
}

#[tauri::command]
pub fn get_settings<R: Runtime>(app: AppHandle<R>) -> Settings {
    with_paper(stored(&app))
}

/// Those that say something, each of them and all of them within bounds.
fn lines(all: Vec<String>, most: usize, longest: usize) -> Vec<String> {
    all.into_iter()
        .map(|t| t.trim().chars().take(longest).collect::<String>())
        .filter(|t| !t.is_empty())
        .take(most)
        .collect()
}

/// Whole or not at all: it holds what people wrote. One that can't be read any more is set aside, not written over.
fn keep(path: &std::path::Path, s: &Stored) -> Result<(), String> {
    if std::fs::read(path).is_ok_and(|b| serde_json::from_slice::<Stored>(&b).is_err()) {
        let _ = std::fs::rename(path, path.with_extension("damaged.json"));
    }
    let text = serde_json::to_string_pretty(s).unwrap();
    crate::files::write_whole(path, text.as_bytes()).map_err(|e| e.to_string())
}

/// One at a time, as each change reads the file and writes it back.
fn update<R: Runtime>(
    app: &AppHandle<R>,
    with: impl FnOnce(&mut Stored),
) -> Result<Stored, String> {
    static TURN: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _mine = TURN.lock().unwrap_or_else(|e| e.into_inner());
    let mut s = stored(app);
    with(&mut s);
    keep(&file(app), &s)?;
    Ok(s)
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
        s.memory = lines(all, 100, 300);
    }
    if let Some(all) = patch.requests {
        s.requests = lines(all, 20, 600);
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
    update(&app, |s| change(s, patch)).map(with_paper)
}

fn named(theme: &str) -> Option<Theme> {
    match theme {
        "light" => Some(Theme::Light),
        "dark" => Some(Theme::Dark),
        _ => None,
    }
}

/// The theme that was picked, for a window that opens before its page can say.
pub fn theme(s: &Stored) -> Option<Theme> {
    named(&s.theme)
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
    let picked = if theme == "system" { "" } else { theme };
    if stored(&app).theme != picked {
        let _ = update(&app, |s| s.theme = picked.into());
    }
    app.set_theme(named(picked));
}

pub fn set_workspace<R: Runtime>(app: &AppHandle<R>, root: Option<String>) -> Result<(), String> {
    update(app, |s| s.workspace = root).map(drop)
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
    fn one_that_is_damaged_is_set_aside() {
        let dir = crate::test_dir().join(format!("rb-damaged-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("settings.json");
        std::fs::write(&path, r#"{"memory":["Led 14 people"#).unwrap();
        keep(&path, &Stored::default()).unwrap();
        keep(&path, &Stored::default()).unwrap();
        let aside = std::fs::read_to_string(dir.join("settings.damaged.json")).unwrap();
        assert!(aside.contains("Led 14 people"));
        assert!(serde_json::from_slice::<Stored>(&std::fs::read(&path).unwrap()).is_ok());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn what_people_wrote_is_kept_whole() {
        let mut s = Stored::default();
        let patch = serde_json::json!({ "requests": [" Tailor it ", "", "x".repeat(700)], "memory": vec!["a"; 120] });
        change(&mut s, serde_json::from_value(patch).unwrap());
        assert_eq!(s.requests[0], "Tailor it");
        assert_eq!(
            (s.requests.len(), s.requests[1].len(), s.memory.len()),
            (2, 600, 100)
        );

        let dir = crate::test_dir().join(format!("rb-settings-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("settings.json");
        keep(&path, &s).unwrap();
        let read =
            |p| serde_json::from_str::<Stored>(&std::fs::read_to_string(p).unwrap()).unwrap();
        assert_eq!(read(&path).requests, s.requests);
        // Where it can't be written, the last one stays as it was.
        std::fs::create_dir(path.with_extension("part")).unwrap();
        s.requests.clear();
        assert!(keep(&path, &s).is_err());
        assert_eq!(read(&path).requests.len(), 2);
        let _ = std::fs::remove_dir_all(&dir);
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
