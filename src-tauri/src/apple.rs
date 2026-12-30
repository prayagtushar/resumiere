//! The language model that comes with macOS (Apple Intelligence). It runs on the Mac, so nothing is sent anywhere
//! and there is nothing to install. Only Swift can reach it: `apple/main.swift` is the small program that does.
//! Other computers have no such model: there it is "unsupported", as on a Mac too old for it.
#[cfg(mac)]
use crate::paths;
#[cfg(mac)]
use serde_json::{json, Value};
#[cfg(mac)]
use std::path::Path;
#[cfg(mac)]
use std::process::Stdio;
#[cfg(mac)]
use std::time::Duration;
#[cfg(mac)]
use tokio::io::AsyncWriteExt;
#[cfg(mac)]
use tokio::process::Command;

/// In settings, where it stands beside the agents.
pub const ID: &str = "apple";
/// Loading the model takes a few seconds the first time, an answer well under one after that.
#[cfg(mac)]
const LIMIT: Duration = Duration::from_secs(60);

#[cfg(mac)]
async fn run(helper: &Path, task: &str, input: &Value) -> Result<Value, String> {
    let mut child = Command::new(helper)
        .arg(task)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .kill_on_drop(true)
        .spawn()
        .map_err(|_| "unsupported".to_string())?;
    let _running = crate::programs::running(&child);
    if let Some(mut pipe) = child.stdin.take() {
        let _ = pipe.write_all(input.to_string().as_bytes()).await;
    }
    let out = tokio::time::timeout(LIMIT, child.wait_with_output())
        .await
        .map_err(|_| "busy".to_string())?
        .map_err(|_| "other".to_string())?;
    serde_json::from_slice(&out.stdout).map_err(|_| "other".to_string())
}

/// "ready", "off" (Apple Intelligence is turned off), "loading" (still being downloaded) or
/// "unsupported" (macOS before 26, or a region without it).
#[cfg(mac)]
async fn state(helper: &Path) -> String {
    match run(helper, "status", &json!({})).await {
        Ok(v) => v["state"].as_str().unwrap_or("unsupported").into(),
        Err(_) => "unsupported".into(),
    }
}

#[cfg(mac)]
async fn answer(helper: &Path, system: &str, prompt: &str, again: u32) -> Result<String, String> {
    // The likeliest answer first. Asked again because that one couldn't be used, others get their turn.
    let temperature = [0.0, 0.5, 0.8][again.min(2) as usize];
    let asked =
        json!({ "system": system, "prompt": prompt, "temperature": temperature, "limit": 900 });
    let v = run(helper, "ask", &asked).await?;
    match v["answer"].as_str().map(str::trim) {
        Some(t) if !t.is_empty() => Ok(t.into()),
        Some(_) => Err("other".into()),
        None => Err(v["error"].as_str().unwrap_or("other").into()),
    }
}

#[cfg(mac)]
fn said(trouble: &str) -> String {
    match trouble {
        "off" => "Apple Intelligence is turned off. Turn it on in System Settings, under Apple Intelligence & Siri.",
        "loading" => "Apple Intelligence is still getting ready on this Mac. Try again in a while.",
        "unsupported" => "Apple Intelligence isn’t available on this Mac.",
        "long" => "This text is too long for Apple Intelligence.",
        "refused" => "Apple Intelligence won’t work on this text.",
        "language" => "Apple Intelligence doesn’t know this language.",
        "busy" => "Apple Intelligence is busy. Try again in a moment.",
        _ => "Apple Intelligence didn’t answer. Try again.",
    }
    .into()
}

#[cfg(not(mac))]
const NOT_HERE: &str = "Apple Intelligence is only on a Mac.";

#[cfg(mac)]
#[tauri::command]
pub async fn mac_model() -> String {
    state(&paths::beside("resumiere-ai")).await
}

#[cfg(not(mac))]
#[tauri::command]
pub async fn mac_model() -> String {
    "unsupported".into()
}

#[cfg(not(mac))]
#[tauri::command]
pub async fn ask_mac(system: String, prompt: String, again: Option<u32>) -> Result<String, String> {
    let _ = (system, prompt, again);
    Err(NOT_HERE.into())
}

#[cfg(not(mac))]
#[tauri::command]
pub fn mac_model_settings() -> Result<(), String> {
    Err(NOT_HERE.into())
}

#[cfg(mac)]
#[tauri::command]
pub async fn ask_mac(system: String, prompt: String, again: Option<u32>) -> Result<String, String> {
    if system.len() + prompt.len() > 24_000 {
        return Err(said("long"));
    }
    answer(
        &paths::beside("resumiere-ai"),
        &system,
        &prompt,
        again.unwrap_or(0),
    )
    .await
    .map_err(|e| said(&e))
}

#[cfg(mac)]
#[tauri::command]
pub fn mac_model_settings() -> Result<(), String> {
    std::process::Command::new("/usr/bin/open")
        .arg("x-apple.systempreferences:com.apple.Siri-Settings.extension")
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[cfg(all(test, mac))]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn helper() -> PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("binaries/resumiere-ai-aarch64-apple-darwin")
    }

    #[tokio::test]
    async fn the_helper_says_whether_there_is_a_model() {
        let s = state(&helper()).await;
        assert!(
            ["ready", "off", "loading", "unsupported"].contains(&s.as_str()),
            "{s}"
        );
    }

    #[tokio::test]
    async fn without_the_helper_there_is_no_model() {
        assert_eq!(
            state(Path::new("/nowhere/resumiere-ai")).await,
            "unsupported"
        );
        assert_eq!(
            answer(Path::new("/nowhere/resumiere-ai"), "", "Hello", 0).await,
            Err("unsupported".into())
        );
    }

    #[test]
    fn every_trouble_has_a_sentence() {
        for t in [
            "off",
            "loading",
            "unsupported",
            "long",
            "refused",
            "language",
            "busy",
            "other",
        ] {
            let s = said(t);
            assert!(s.contains("Apple Intelligence") && s.ends_with('.'), "{s}");
        }
    }

    /// Asks the model itself, where this Mac has one: `cargo test corrects_a_line -- --ignored`.
    #[tokio::test]
    #[ignore]
    async fn corrects_a_line() {
        let a = answer(
            &helper(),
            "Correct the grammar of the line. Reply with the corrected line only.",
            "Made sure guests was happy",
            0,
        )
        .await
        .unwrap();
        assert!(a.contains("were happy"), "{a}");
    }
}
