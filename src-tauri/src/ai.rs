use crate::{agents, settings};
use serde::{Deserialize, Serialize};
use serde_json::json;
use tauri::{AppHandle, Runtime};

const SYSTEM: &str = "You edit single lines of a resume. Reply with only the rewritten text: no quotes, no preamble, no explanation, no markdown except **bold** where the original used it.\n\
Keep every fact, number, name and technology from the original. Never invent metrics, employers, tools or results.\n\
Write in the resume's voice: start with a strong past-tense verb for experience bullets, no first person, no filler.";

#[derive(Deserialize)]
pub struct AiRequest {
    action: String,
    text: String,
    target: Option<String>,
    /// The person's own instructions and what is known about them.
    rules: Option<String>,
}

#[derive(Serialize)]
#[serde(untagged)]
pub enum AiResult {
    Ok { ok: bool, text: String },
    Err { ok: bool, error: String },
}

fn fail(error: impl Into<String>) -> AiResult {
    AiResult::Err {
        ok: false,
        error: error.into(),
    }
}

fn instruction(action: &str) -> &'static str {
    match action {
        "shorten" => "Make this shorter, ideally one line (under 110 characters), keeping the most important result.",
        "quantify" => "Make the impact more concrete. If the original has no numbers, keep it honest: emphasise scope and outcome without making up figures.",
        "tailor" => "Rewrite this to match the job description below. Reuse the job post's exact wording for skills and tools the original already shows, and lead with what the job cares about. Never add skills, tools, numbers or claims that are not in the original.",
        "fix-grammar" => "Fix grammar, spelling and punctuation only. Change nothing else.",
        _ => "Make this clearer and more impactful while keeping it about the same length.",
    }
}

fn rewrite_prompt(req: &AiRequest) -> String {
    let target = match req.target.as_deref().map(str::trim) {
        Some(t) if !t.is_empty() => {
            format!("\n\nTailor it towards this role or job description:\n{t}")
        }
        _ => String::new(),
    };
    format!(
        "{}{}{target}\n\nOriginal:\n{}",
        instruction(&req.action),
        req.rules.as_deref().unwrap_or_default(),
        req.text.trim()
    )
}

/// The agent to use: the one picked in Settings, or the first one installed.
fn provider<R: Runtime>(app: &AppHandle<R>) -> Result<(&'static str, String), String> {
    let s = settings::stored(app);
    // Neither of these stands for "any agent will do".
    if [crate::apple::ID, "none"].contains(&s.ai_provider.as_str()) {
        return Err("This needs one of the AI apps in Settings → AI.".into());
    }
    let id = agents::pick(&s.ai_provider).ok_or(
        "No coding agent found. Install Claude Code, Codex, Antigravity or OpenCode, then pick it in Settings → AI.",
    )?;
    let model = if id == s.ai_provider {
        s.agent_model
    } else {
        String::new()
    };
    Ok((id, model))
}

#[tauri::command]
pub async fn ai_rewrite<R: Runtime>(app: AppHandle<R>, req: AiRequest) -> AiResult {
    if req.text.trim().is_empty() {
        return fail("There is no text to rewrite.");
    }
    let (id, model) = match provider(&app) {
        Ok(p) => p,
        Err(e) => return fail(e),
    };
    let schema =
        json!({"type":"object","properties":{"text":{"type":"string"}},"required":["text"]});
    match agents::ask(
        &app,
        id,
        &model,
        SYSTEM,
        &rewrite_prompt(&req),
        Some(&schema),
        None,
    )
    .await
    {
        Ok(v) => match v["text"].as_str().map(clean) {
            Some(t) if !t.is_empty() => AiResult::Ok { ok: true, text: t },
            _ => fail("The agent returned no text."),
        },
        Err(e) => fail(e),
    }
}

/// Without the quotes that a model puts around the whole of its answer. Those of a title in it stay.
fn clean(t: &str) -> String {
    let quote = |c: char| "\"“”".contains(c);
    let t = t.trim();
    let inside = t.strip_prefix(quote).and_then(|t| t.strip_suffix(quote));
    let inside = inside.filter(|t| !t.contains(quote));
    inside.map_or(t, str::trim).to_string()
}

#[tauri::command]
pub async fn ai_json<R: Runtime>(
    app: AppHandle<R>,
    system: String,
    prompt: String,
    schema: serde_json::Value,
    request: Option<String>,
) -> Result<serde_json::Value, String> {
    let ticket = agents::Ticket::new(request);
    if prompt.len() > 200_000 {
        return Err("The text is too long to send.".into());
    }
    let (id, model) = provider(&app)?;
    agents::ask(
        &app,
        id,
        &model,
        &system,
        &prompt,
        Some(&schema),
        Some(ticket.notify()),
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Runs the app's own prompts (cases written by a script from the renderer's
    /// prompt builders) against each installed agent and saves the replies for
    /// grading: `RB_LIVE_CASES=cases.json RB_LIVE_OUT=out.json cargo test live_app_prompts -- --ignored`.
    #[tokio::test]
    #[ignore]
    async fn live_app_prompts() {
        let Ok(cases) = std::env::var("RB_LIVE_CASES") else {
            return;
        };
        let cases: Vec<serde_json::Value> =
            serde_json::from_str(&std::fs::read_to_string(cases).unwrap()).unwrap();
        let only = std::env::var("RB_LIVE_AGENTS").unwrap_or_default();
        let dir = std::env::temp_dir().join("rb-agent-live");
        let _ = std::fs::create_dir_all(&dir);
        let schema =
            json!({"type":"object","properties":{"text":{"type":"string"}},"required":["text"]});
        let mut out = Vec::new();
        for id in ["claude-code", "codex", "antigravity", "opencode"] {
            if agents::find(id).is_none() || (!only.is_empty() && !only.split(',').any(|o| o == id))
            {
                continue;
            }
            for c in &cases {
                let t = std::time::Instant::now();
                let r = if c["kind"] == "rewrite" {
                    let req = AiRequest {
                        action: c["action"].as_str().unwrap().into(),
                        text: c["text"].as_str().unwrap().into(),
                        target: c["target"].as_str().map(String::from),
                        rules: None,
                    };
                    agents::ask_in(
                        &dir,
                        id,
                        "",
                        SYSTEM,
                        &rewrite_prompt(&req),
                        Some(&schema),
                        None,
                    )
                    .await
                    .map(|v| json!({ "text": v["text"].as_str().map(clean) }))
                } else {
                    agents::ask_in(
                        &dir,
                        id,
                        "",
                        c["system"].as_str().unwrap(),
                        c["prompt"].as_str().unwrap(),
                        Some(&c["schema"]),
                        None,
                    )
                    .await
                };
                println!("{id} {} {:?}", c["id"], t.elapsed());
                out.push(json!({ "agent": id, "case": c["id"], "secs": t.elapsed().as_secs_f64(), "ok": r.as_ref().ok(), "error": r.as_ref().err() }));
                if let Ok(path) = std::env::var("RB_LIVE_OUT") {
                    std::fs::write(&path, serde_json::to_string_pretty(&out).unwrap()).unwrap();
                }
            }
        }
    }

    fn req(action: &str, text: &str, target: Option<&str>) -> AiRequest {
        AiRequest {
            action: action.into(),
            text: text.into(),
            target: target.map(String::from),
            rules: None,
        }
    }

    #[test]
    fn tailor_sends_the_job_post_and_the_no_invention_rule() {
        let p = rewrite_prompt(&req(
            "tailor",
            " Built APIs ",
            Some("Rust engineer at Acme"),
        ));
        assert!(p.contains("Never add skills"));
        assert!(p.contains("Rust engineer at Acme"));
        assert!(p.ends_with("Original:\nBuilt APIs"));
    }

    #[test]
    fn strips_quotes_the_model_adds() {
        for said in [
            " “Led the team” ",
            "\"Led the team\"",
            "“ Led the team ”",
            "Led the team",
        ] {
            assert_eq!(clean(said), "Led the team");
        }
        // Quotes that belong to the line.
        for line in [
            "Won the regional award \"Best Newcomer\"",
            "\"Employee of the Month\" three times in 2023",
            "“Best Newcomer” and “Employee of the Month”",
            "Wrote “Caring for the Elderly”",
            "A 12\" cake",
            "\"",
        ] {
            assert_eq!(clean(line), line);
        }
    }
}
