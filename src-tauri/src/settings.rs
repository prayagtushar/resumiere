use crate::paths;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Runtime};

const KEYCHAIN_SERVICE: &str = "com.resumebuilder.app";
const KEYCHAIN_ACCOUNT: &str = "anthropic-api-key";

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Stored {
    pub compile_delay_ms: u32,
    pub ai_model: String,

    pub ai_provider: String,
    pub ollama_url: String,
    pub ollama_model: String,
    pub agent_model: String,

    pub workspace: Option<String>,

    pub autosave: bool,
}

impl Default for Stored {
    fn default() -> Self {
        Self {
            compile_delay_ms: 1000,
            ai_model: String::new(),
            ai_provider: "anthropic".into(),
            ollama_url: "http://127.0.0.1:11434".into(),
            ollama_model: "gemma3:4b".into(),
            agent_model: String::new(),
            workspace: None,
            autosave: true,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    #[serde(flatten)]
    stored: Stored,
    has_api_key: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Patch {
    compile_delay_ms: Option<u32>,
    ai_model: Option<String>,
    ai_provider: Option<String>,
    ollama_url: Option<String>,
    ollama_model: Option<String>,
    agent_model: Option<String>,
    autosave: Option<bool>,
}

fn file<R: Runtime>(app: &AppHandle<R>) -> std::path::PathBuf {
    paths::data(app).join("settings.json")
}

pub fn stored<R: Runtime>(app: &AppHandle<R>) -> Stored {
    std::fs::read_to_string(file(app))
        .ok()
        .and_then(|s| serde_json::from_str::<Stored>(&s).ok())
        .map(|mut s| {
            if s.ai_provider != "ollama" {
                s.ai_provider = "anthropic".into();
            }
            s
        })
        .unwrap_or_default()
}

fn keychain() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT).map_err(|e| e.to_string())
}

pub fn api_key() -> Option<String> {
    keychain()
        .ok()?
        .get_password()
        .ok()
        .filter(|k| !k.is_empty())
}

fn current<R: Runtime>(app: &AppHandle<R>) -> Settings {
    Settings {
        stored: stored(app),
        has_api_key: api_key().is_some(),
    }
}

#[tauri::command]
pub fn get_settings<R: Runtime>(app: AppHandle<R>) -> Settings {
    current(&app)
}

#[tauri::command]
pub fn set_settings<R: Runtime>(app: AppHandle<R>, patch: Patch) -> Result<Settings, String> {
    let mut s = stored(&app);
    if let Some(ms) = patch.compile_delay_ms {
        s.compile_delay_ms = ms.clamp(300, 5000);
    }
    if let Some(m) = patch.ai_model {
        if m.len() <= 80
            && m.chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '.')
        {
            s.ai_model = m;
        }
    }
    if let Some(p) = patch.ai_provider {
        if p == "anthropic" || p == "ollama" || crate::agents::IDS.contains(&p.as_str()) {
            if p != s.ai_provider {
                s.agent_model = String::new();
            }
            s.ai_provider = p;
        }
    }

    if let Some(u) = patch.ollama_url {
        if let Some(clean) = loopback_url(&u) {
            s.ollama_url = clean;
        }
    }
    if let Some(m) = patch.ollama_model {
        if !m.is_empty()
            && m.len() < 100
            && m.chars()
                .all(|c| c.is_ascii_alphanumeric() || "-_.:/".contains(c))
        {
            s.ollama_model = m;
        }
    }
    if let Some(m) = patch.agent_model {
        if m.len() < 100
            && m.chars()
                .all(|c| c.is_ascii_alphanumeric() || "-_.:/#[]".contains(c))
        {
            s.agent_model = m;
        }
    }
    if let Some(a) = patch.autosave {
        s.autosave = a;
    }
    std::fs::write(file(&app), serde_json::to_string_pretty(&s).unwrap())
        .map_err(|e| e.to_string())?;
    Ok(current(&app))
}

pub fn loopback_url(raw: &str) -> Option<String> {
    let u = reqwest::Url::parse(raw.trim()).ok()?;
    let host = u.host_str()?;
    let ok = u.scheme() == "http"
        && ["127.0.0.1", "localhost", "[::1]"].contains(&host)
        && u.username().is_empty()
        && u.password().is_none()
        && u.port().is_some()
        && matches!(u.path(), "" | "/")
        && u.query().is_none()
        && u.fragment().is_none();
    ok.then(|| format!("http://{host}:{}", u.port().unwrap()))
}

pub fn set_workspace<R: Runtime>(app: &AppHandle<R>, root: Option<String>) -> Result<(), String> {
    let mut s = stored(app);
    s.workspace = root;
    std::fs::write(file(app), serde_json::to_string_pretty(&s).unwrap()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_api_key<R: Runtime>(app: AppHandle<R>, key: String) -> Result<Settings, String> {
    let entry = keychain()?;
    let key = key.trim();
    if key.is_empty() {
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => {}
            Err(e) => return Err(e.to_string()),
        }
    } else {
        entry.set_password(key).map_err(|e| e.to_string())?;
    }
    Ok(current(&app))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ollama_url_must_be_loopback() {
        assert_eq!(
            loopback_url("http://127.0.0.1:11434/").as_deref(),
            Some("http://127.0.0.1:11434")
        );
        assert_eq!(
            loopback_url("http://localhost:8080").as_deref(),
            Some("http://localhost:8080")
        );
        assert_eq!(
            loopback_url("http://[::1]:11434").as_deref(),
            Some("http://[::1]:11434")
        );
        for bad in [
            "http://localhost:@evil.com",
            "http://127.0.0.1:11434@evil.com",
            "https://127.0.0.1:11434",
            "http://127.0.0.1.evil.com:1",
            "http://localhost",
            "http://user:pw@localhost:1",
            "http://localhost:1/api?x=1",
        ] {
            assert_eq!(loopback_url(bad), None, "{bad}");
        }
    }
}
