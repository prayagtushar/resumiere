use crate::settings;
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

#[tauri::command]
pub async fn ai_rewrite<R: Runtime>(app: AppHandle<R>, req: AiRequest) -> AiResult {
    let s = settings::stored(&app);
    if s.ai_provider != "anthropic" {
        let text = req.text.trim();
        if text.is_empty() {
            return fail("There is no text to rewrite.");
        }
        let prompt = rewrite_prompt(&req);
        let schema =
            json!({"type":"object","properties":{"text":{"type":"string"}},"required":["text"]});
        let out = if s.ai_provider == "ollama" {
            match settings::loopback_url(&s.ollama_url) {
                Some(url) => ollama_json(&url, &s.ollama_model, SYSTEM, &prompt, &schema).await,
                None => Err("The Ollama address must be on this Mac.".into()),
            }
        } else {
            crate::agents::ask(
                &app,
                &s.ai_provider,
                &s.agent_model,
                SYSTEM,
                &prompt,
                Some(&schema),
                None,
            )
            .await
        };
        return match out {
            Ok(v) => match v["text"].as_str().map(|t| {
                t.trim()
                    .trim_matches(|c| c == '"' || c == '“' || c == '”')
                    .to_string()
            }) {
                Some(t) if !t.is_empty() => AiResult::Ok { ok: true, text: t },
                _ => fail("The model returned no text."),
            },
            Err(e) => fail(e),
        };
    }
    let Some(key) = settings::api_key() else {
        return fail("Add your Anthropic API key in Settings to use AI writing help.");
    };
    let model = match resolve_model(API, &key, &settings::stored(&app).ai_model).await {
        Ok(m) => m,
        Err(e) => return fail(e),
    };
    rewrite(API, &key, &model, &req).await
}

const API: &str = "https://api.anthropic.com";

#[derive(Serialize)]
pub struct ModelInfo {
    id: String,
    name: String,
}

async fn list_models(base_url: &str, key: &str) -> Result<Vec<ModelInfo>, String> {
    let res = reqwest::Client::new()
        .get(format!("{base_url}/v1/models?limit=50"))
        .header("x-api-key", key)
        .header("anthropic-version", "2023-06-01")
        .timeout(std::time::Duration::from_secs(20))
        .send()
        .await
        .map_err(|_| {
            "Could not reach the API. AI features need an internet connection.".to_string()
        })?;
    if res.status().as_u16() == 401 {
        return Err("Your API key was rejected. Check it in Settings.".into());
    }
    let v: serde_json::Value = res.json().await.unwrap_or_default();
    Ok(v["data"]
        .as_array()
        .map(|a| {
            a.iter()
                .filter_map(|m| {
                    let id = m["id"].as_str()?.to_string();
                    let name = m["display_name"].as_str().unwrap_or(&id).to_string();
                    Some(ModelInfo { id, name })
                })
                .collect()
        })
        .unwrap_or_default())
}

pub async fn resolve_model(base_url: &str, key: &str, chosen: &str) -> Result<String, String> {
    if !chosen.is_empty() {
        return Ok(chosen.to_string());
    }
    list_models(base_url, key)
        .await?
        .into_iter()
        .next()
        .map(|m| m.id)
        .ok_or_else(|| "No models are available for this API key.".to_string())
}

#[tauri::command]
pub async fn ai_models() -> Result<Vec<ModelInfo>, String> {
    let Some(key) = settings::api_key() else {
        return Ok(vec![]);
    };
    list_models(API, &key).await
}

fn rewrite_prompt(req: &AiRequest) -> String {
    let target = match req.target.as_deref().map(str::trim) {
        Some(t) if !t.is_empty() => {
            format!("\n\nTailor it towards this role or job description:\n{t}")
        }
        _ => String::new(),
    };
    format!(
        "{}{target}\n\nOriginal:\n{}",
        instruction(&req.action),
        req.text.trim()
    )
}

pub async fn rewrite(base_url: &str, key: &str, model: &str, req: &AiRequest) -> AiResult {
    let text = req.text.trim();
    if text.is_empty() {
        return fail("There is no text to rewrite.");
    }

    let body = json!({
        "model": model,
        "max_tokens": 1024,
        "output_config": { "effort": "low" },
        "fallbacks": "default",
        "system": SYSTEM,
        "messages": [{ "role": "user", "content": rewrite_prompt(req) }]
    });
    let res = reqwest::Client::new()
        .post(format!("{base_url}/v1/messages"))
        .header("x-api-key", key)
        .header("anthropic-version", "2023-06-01")
        .header("anthropic-beta", "server-side-fallback-2026-07-01")
        .timeout(std::time::Duration::from_secs(60))
        .json(&body)
        .send()
        .await;
    let res = match res {
        Ok(r) => r,
        Err(_) => return fail("Could not reach the API. AI help needs an internet connection."),
    };
    let status = res.status();
    let v: serde_json::Value = res.json().await.unwrap_or_default();
    if status.as_u16() == 401 {
        return fail("Your API key was rejected. Check it in Settings.");
    }
    if status.as_u16() == 429 {
        return fail("Rate limited by the API. Try again in a moment.");
    }
    if !status.is_success() {
        let msg = v["error"]["message"].as_str().unwrap_or("request failed");
        return fail(format!("API error {}: {msg}", status.as_u16()));
    }
    if v["stop_reason"] == "refusal" {
        return fail("The model declined to rewrite this text.");
    }
    let out: String = v["content"]
        .as_array()
        .map(|blocks| {
            blocks
                .iter()
                .filter(|b| b["type"] == "text")
                .filter_map(|b| b["text"].as_str())
                .collect()
        })
        .unwrap_or_default();
    let out = out
        .trim()
        .trim_matches(|c| c == '"' || c == '“' || c == '”')
        .to_string();
    if out.is_empty() {
        fail("The model returned no text.")
    } else {
        AiResult::Ok {
            ok: true,
            text: out,
        }
    }
}

#[tauri::command]
pub async fn ai_json<R: Runtime>(
    app: AppHandle<R>,
    system: String,
    prompt: String,
    schema: serde_json::Value,
    request: Option<String>,
) -> Result<serde_json::Value, String> {
    let ticket = crate::agents::Ticket::new(request);
    if prompt.len() > 200_000 {
        return Err("The text is too long to send.".into());
    }
    let s = settings::stored(&app);
    if crate::agents::IDS.contains(&s.ai_provider.as_str()) {
        return crate::agents::ask(
            &app,
            &s.ai_provider,
            &s.agent_model,
            &system,
            &prompt,
            Some(&schema),
            Some(ticket.notify()),
        )
        .await;
    }
    if s.ai_provider == "ollama" {
        let Some(url) = settings::loopback_url(&s.ollama_url) else {
            return Err(
                "The Ollama address must be on this Mac, like http://127.0.0.1:11434.".into(),
            );
        };
        return ollama_json(&url, &s.ollama_model, &system, &prompt, &schema).await;
    }
    let Some(key) = settings::api_key() else {
        return Err(
            "Add your Anthropic API key in Settings, or switch AI to a local Ollama model.".into(),
        );
    };
    let model = resolve_model(API, &key, &s.ai_model).await?;
    anthropic_json(API, &key, &model, &system, &prompt, &schema).await
}

pub async fn anthropic_json(
    base_url: &str,
    key: &str,
    model: &str,
    system: &str,
    prompt: &str,
    schema: &serde_json::Value,
) -> Result<serde_json::Value, String> {
    let body = json!({
        "model": model,
        "max_tokens": 16000,
        "output_config": { "effort": "medium", "format": { "type": "json_schema", "schema": schema } },
        "fallbacks": "default",
        "system": system,
        "messages": [{ "role": "user", "content": prompt }]
    });
    let res = reqwest::Client::new()
        .post(format!("{base_url}/v1/messages"))
        .header("x-api-key", key)
        .header("anthropic-version", "2023-06-01")
        .header("anthropic-beta", "server-side-fallback-2026-07-01")
        .timeout(std::time::Duration::from_secs(180))
        .json(&body)
        .send()
        .await
        .map_err(|_| {
            "Could not reach the API. AI features need an internet connection.".to_string()
        })?;
    let status = res.status();
    let v: serde_json::Value = res.json().await.unwrap_or_default();
    match status.as_u16() {
        200 => {}
        401 => return Err("Your API key was rejected. Check it in Settings.".into()),
        429 => return Err("Rate limited by the API. Try again in a moment.".into()),
        code => {
            return Err(format!(
                "API error {code}: {}",
                v["error"]["message"].as_str().unwrap_or("request failed")
            ))
        }
    }
    if v["stop_reason"] == "refusal" {
        return Err("The model declined this request.".into());
    }
    if v["stop_reason"] == "max_tokens" {
        return Err("The answer was cut off. Try again with less text.".into());
    }
    let text: String = v["content"]
        .as_array()
        .map(|b| {
            b.iter()
                .filter(|b| b["type"] == "text")
                .filter_map(|b| b["text"].as_str())
                .collect()
        })
        .unwrap_or_default();
    serde_json::from_str(&text).map_err(|_| "The model did not return valid JSON.".to_string())
}

pub async fn ollama_json(
    base_url: &str,
    model: &str,
    system: &str,
    prompt: &str,
    schema: &serde_json::Value,
) -> Result<serde_json::Value, String> {
    let body = json!({
        "model": model,
        "stream": false,
        "format": schema,
        "options": { "temperature": 0 },
        "messages": [{ "role": "system", "content": system }, { "role": "user", "content": prompt }]
    });
    let res = reqwest::Client::new()
        .post(format!("{base_url}/api/chat"))
        .timeout(std::time::Duration::from_secs(600))
        .json(&body)
        .send()
        .await
        .map_err(|_| {
            format!("Could not reach Ollama at {base_url}. Start it with `ollama serve`.")
        })?;
    let status = res.status();
    let v: serde_json::Value = res.json().await.unwrap_or_default();
    if !status.is_success() {
        let msg = v["error"].as_str().unwrap_or("request failed");
        return Err(if msg.contains("not found") {
            format!("Ollama doesn't have {model}. Run `ollama pull {model}`.")
        } else {
            format!("Ollama error: {msg}")
        });
    }
    let text = v["message"]["content"].as_str().unwrap_or_default();
    serde_json::from_str(text)
        .map_err(|_| "The local model did not return valid JSON. Try a larger model.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    async fn mock(
        status: &str,
        body: serde_json::Value,
    ) -> (String, tokio::task::JoinHandle<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let status = status.to_string();
        let handle = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let mut buf = vec![0u8; 65536];
            let mut req = Vec::new();
            loop {
                let n = sock.read(&mut buf).await.unwrap();
                req.extend_from_slice(&buf[..n]);
                let s = String::from_utf8_lossy(&req);
                if let Some(h) = s.find("\r\n\r\n") {
                    let len: usize = s[..h]
                        .lines()
                        .find_map(|l| {
                            l.to_ascii_lowercase()
                                .strip_prefix("content-length:")
                                .map(|v| v.trim().parse().unwrap())
                        })
                        .unwrap_or(0);
                    if req.len() >= h + 4 + len {
                        break;
                    }
                }
            }
            let payload = body.to_string();
            let resp = format!("HTTP/1.1 {status}\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{payload}", payload.len());
            sock.write_all(resp.as_bytes()).await.unwrap();
            String::from_utf8_lossy(&req).to_string()
        });
        (base, handle)
    }

    fn req(text: &str) -> AiRequest {
        AiRequest {
            action: "shorten".into(),
            text: text.into(),
            target: Some("Data Engineer".into()),
        }
    }

    #[tokio::test]
    async fn sends_a_well_formed_request_and_returns_the_text() {
        let (base, captured) = mock(
            "200 OK",
            json!({"type":"message","role":"assistant","stop_reason":"end_turn","content":[{"type":"text","text":"\"Cut costs 30% with a new pipeline.\""}]}),
        )
        .await;
        let r = rewrite(
            &base,
            "sk-test",
            "test-model",
            &req("Reduced the costs by about 30 percent by building a new pipeline"),
        )
        .await;
        let raw = captured.await.unwrap();
        let lower = raw.to_ascii_lowercase();
        assert!(lower.starts_with("post /v1/messages "));
        assert!(lower.contains("x-api-key: sk-test"));
        assert!(lower.contains("anthropic-version: 2023-06-01"));
        assert!(lower.contains("anthropic-beta: server-side-fallback-2026-07-01"));
        let body: serde_json::Value =
            serde_json::from_str(&raw[raw.find("\r\n\r\n").unwrap() + 4..]).unwrap();
        assert_eq!(body["model"], "test-model");
        assert_eq!(body["fallbacks"], "default");
        assert_eq!(body["output_config"]["effort"], "low");
        let content = body["messages"][0]["content"].as_str().unwrap();
        assert!(
            content.contains("Make this shorter")
                && content.contains("Data Engineer")
                && content.contains("Reduced the costs")
        );
        match r {
            AiResult::Ok { text, .. } => assert_eq!(text, "Cut costs 30% with a new pipeline."),
            AiResult::Err { error, .. } => panic!("{error}"),
        }
    }

    #[tokio::test]
    async fn tailor_sends_the_job_post_and_the_no_invention_rule() {
        let (base, captured) = mock("200 OK", json!({"stop_reason":"end_turn","content":[{"type":"text","text":"Built Kafka pipelines"}]})).await;
        let jd = "We need a backend engineer with Kafka and Go experience.";
        let r = rewrite(
            &base,
            "k",
            "test-model",
            &AiRequest {
                action: "tailor".into(),
                text: "Built event pipelines".into(),
                target: Some(jd.into()),
            },
        )
        .await;
        let raw = captured.await.unwrap();
        let body: serde_json::Value =
            serde_json::from_str(&raw[raw.find("\r\n\r\n").unwrap() + 4..]).unwrap();
        let content = body["messages"][0]["content"].as_str().unwrap();
        assert!(content.contains("match the job description"), "{content}");
        assert!(content.contains("Never add skills"));
        assert!(content.contains(jd) && content.contains("Built event pipelines"));
        assert!(matches!(r, AiResult::Ok { .. }));
    }

    #[tokio::test]
    async fn explains_a_rejected_key() {
        let (base, _c) = mock("401 Unauthorized", json!({"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}})).await;
        match rewrite(&base, "bad", "test-model", &req("x")).await {
            AiResult::Err { error, .. } => assert!(error.contains("rejected")),
            _ => panic!("expected error"),
        }
    }

    #[tokio::test]
    async fn reports_refusals_and_offline() {
        let (base, _c) = mock("200 OK", json!({"stop_reason":"refusal","content":[]})).await;
        assert!(matches!(
            rewrite(&base, "k", "m", &req("x")).await,
            AiResult::Err { .. }
        ));
        match rewrite("http://127.0.0.1:9", "k", "m", &req("x")).await {
            AiResult::Err { error, .. } => assert!(error.contains("internet")),
            _ => panic!("expected offline error"),
        }
    }

    #[tokio::test]
    async fn anthropic_json_sends_the_schema_and_parses_the_answer() {
        let (base, req) = mock("200 OK", json!({"stop_reason": "end_turn", "content": [{"type": "text", "text": "{\"score\": 7}"}]})).await;
        let schema = json!({"type": "object", "properties": {"score": {"type": "integer"}}, "required": ["score"], "additionalProperties": false});
        let v = anthropic_json(&base, "k", "test-model", "sys", "hi", &schema)
            .await
            .unwrap();
        assert_eq!(v["score"], 7);
        let sent = req.await.unwrap();
        assert!(sent.contains("\"json_schema\""), "{sent}");
        assert!(sent.contains("\"output_config\""));
    }

    #[tokio::test]
    async fn ollama_json_reads_the_message_content() {
        let (base, req) = mock(
            "200 OK",
            json!({"message": {"role": "assistant", "content": "{\"ok\": true}"}}),
        )
        .await;
        let v = ollama_json(&base, "gemma3:4b", "sys", "hi", &json!({"type": "object"}))
            .await
            .unwrap();
        assert_eq!(v["ok"], true);
        assert!(req.await.unwrap().contains("POST /api/chat"));
    }

    #[tokio::test]
    async fn ollama_missing_model_explains_the_pull() {
        let (base, _) = mock("404 Not Found", json!({"error": "model 'x' not found"})).await;
        let e = ollama_json(&base, "x", "s", "p", &json!({}))
            .await
            .unwrap_err();
        assert!(e.contains("ollama pull x"), "{e}");
    }

    #[tokio::test]
    async fn empty_model_resolves_to_the_newest_listed_model() {
        let (base, req) = mock(
            "200 OK",
            json!({ "data": [{ "id": "model-new", "display_name": "New" }, { "id": "model-old" }] }),
        )
        .await;
        assert_eq!(resolve_model(&base, "k", "").await.unwrap(), "model-new");
        assert!(req.await.unwrap().starts_with("GET /v1/models"));
        assert_eq!(
            resolve_model("http://127.0.0.1:1", "k", "picked")
                .await
                .unwrap(),
            "picked"
        );
    }
}
