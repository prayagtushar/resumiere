use serde::Serialize;
#[cfg(mac)]
use std::collections::BTreeMap;
#[cfg(mac)]
use std::sync::Mutex;
use tauri::{AppHandle, Runtime};

#[derive(Debug, Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Misspelling {
    pub text: usize,

    pub start: usize,
    pub len: usize,
    pub word: String,
    /// What it should be, where macOS has no doubt.
    pub fix: Option<String>,
    /// What it could be, the likeliest first.
    pub guesses: Vec<String>,
}

/// The words macOS doesn't know. That takes a few milliseconds for a whole resume.
#[cfg(mac)]
fn find(texts: &[String], ignore: &[String]) -> Vec<Misspelling> {
    use objc2_app_kit::NSSpellChecker;
    use objc2_foundation::{ns_string, NSArray, NSString};
    let sc = NSSpellChecker::sharedSpellChecker();
    let tag = NSSpellChecker::uniqueSpellDocumentTag();
    let words: Vec<_> = ignore.iter().map(|w| NSString::from_str(w)).collect();
    sc.setIgnoredWords_inSpellDocumentWithTag(&NSArray::from_retained_slice(&words), tag);
    let next = |s: &NSString, at: usize, language: &NSString| unsafe {
        sc.checkSpellingOfString_startingAt_language_wrap_inSpellDocumentWithTag_wordCount(
            s,
            at as isize,
            Some(language),
            false,
            tag,
            std::ptr::null_mut(),
        )
    };
    // The language is always given. Left to guess it, macOS takes "adress" and "hopsital" for words of another one.
    let english = ns_string!("en");
    // "Organised" is no typo, and neither is "organized", whichever English the Mac speaks.
    let englishes = [ns_string!("en_US"), ns_string!("en_GB")];
    let mut out = Vec::new();
    for (i, text) in texts.iter().enumerate() {
        let s = NSString::from_str(text);
        let units: Vec<u16> = text.encode_utf16().collect();
        let mut at = 0usize;
        while at < units.len() && out.len() < 500 {
            let r = next(&s, at, english);
            if r.length == 0 || r.location >= units.len() {
                break;
            }
            at = r.location + r.length;
            let word = String::from_utf16_lossy(&units[r.location..at]);
            let alone = NSString::from_str(&word);
            if englishes.iter().any(|l| next(&alone, 0, l).length == 0) {
                continue;
            }
            out.push(Misspelling {
                text: i,
                start: r.location,
                len: r.length,
                word,
                fix: None,
                guesses: Vec::new(),
            });
        }
    }
    sc.closeSpellDocumentWithTag(tag);
    out
}

/// What macOS has to offer for a word: its correction, and what else it could be.
#[cfg(mac)]
type Offer = (Option<String>, Vec<String>);

/// In its line, as that tells what was meant: "adress" alone would be "dress".
#[cfg(mac)]
fn offer(line: &str, start: usize, len: usize) -> Offer {
    use objc2_app_kit::NSSpellChecker;
    use objc2_foundation::{ns_string, NSRange, NSString};
    let sc = NSSpellChecker::sharedSpellChecker();
    let (s, english) = (NSString::from_str(line), ns_string!("en"));
    let at = NSRange::new(start, len);
    let guesses: Vec<String> = sc
        .guessesForWordRange_inString_language_inSpellDocumentWithTag(at, &s, Some(english), 0)
        .map(|g| g.iter().take(3).map(|g| g.to_string()).collect())
        .unwrap_or_default();
    // Its correction and its best guess are found in different ways. When they differ, neither is to be trusted:
    // "keeped" would be "keeper" or "keeled".
    let fix = sc
        .correctionForWordRange_inString_language_inSpellDocumentWithTag(at, &s, english, 0)
        .map(|f| f.to_string())
        .filter(|f| guesses.first() == Some(f));
    (fix, guesses)
}

#[cfg(mac)]
async fn on_main<R: Runtime, T: Send + 'static>(
    app: &AppHandle<R>,
    work: impl FnOnce() -> T + Send + 'static,
) -> Result<T, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.run_on_main_thread(move || {
        let _ = tx.send(work());
    })
    .map_err(|e| e.to_string())?;
    rx.await.map_err(|e| e.to_string())
}

/// macOS takes a twentieth of a second over a word, on the main thread, and nobody can type meanwhile. So it is asked
/// about one after the other, and again only when something in the line has changed.
#[cfg(mac)]
async fn offered<R: Runtime>(
    app: &AppHandle<R>,
    line: &str,
    at: (usize, usize),
) -> Result<Offer, String> {
    static KNOWN: Mutex<BTreeMap<(String, usize), Offer>> = Mutex::new(BTreeMap::new());
    static TURN: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
    let key = (line.to_string(), at.0);
    let at_hand = || KNOWN.lock().unwrap().get(&key).cloned();
    if let Some(offer) = at_hand() {
        return Ok(offer);
    }
    let _mine = TURN.lock().await;
    if let Some(offer) = at_hand() {
        return Ok(offer);
    }
    let line = line.to_string();
    let answer = on_main(app, move || offer(&line, at.0, at.1)).await?;
    {
        let mut known = KNOWN.lock().unwrap();
        if known.len() > 2000 {
            known.clear();
        }
        known.insert(key, answer.clone());
    }
    // Room for what was typed.
    tokio::time::sleep(std::time::Duration::from_millis(15)).await;
    Ok(answer)
}

#[cfg(mac)]
#[tauri::command]
pub async fn spell_check<R: Runtime>(
    app: AppHandle<R>,
    texts: Vec<String>,
    ignore: Vec<String>,
) -> Result<Vec<Misspelling>, String> {
    if texts.iter().map(String::len).sum::<usize>() > 400_000 {
        return Err("Too much text to spell check.".into());
    }
    let look = move || (find(&texts, &ignore), texts);
    let (mut found, texts) = on_main(&app, look).await?;
    for m in &mut found {
        (m.fix, m.guesses) = offered(&app, &texts[m.text], (m.start, m.len)).await?;
    }
    Ok(found)
}

/// Windows is asked on a thread of its own: its checker needs no main thread.
#[cfg(all(not(mac), windows))]
#[tauri::command]
pub async fn spell_check<R: Runtime>(
    _app: AppHandle<R>,
    texts: Vec<String>,
    ignore: Vec<String>,
) -> Result<Vec<Misspelling>, String> {
    if texts.iter().map(String::len).sum::<usize>() > 400_000 {
        return Err("Too much text to spell check.".into());
    }
    tauri::async_runtime::spawn_blocking(move || win::find(&texts, &ignore))
        .await
        .map_err(|e| e.to_string())
}

#[cfg(all(not(mac), windows))]
mod win;

/// Only the Mac and Windows have a spelling checker that can be asked. Elsewhere nothing is found here.
#[cfg(all(not(mac), not(windows)))]
#[tauri::command]
pub async fn spell_check<R: Runtime>(
    _app: AppHandle<R>,
    texts: Vec<String>,
    _ignore: Vec<String>,
) -> Result<Vec<Misspelling>, String> {
    if texts.iter().map(String::len).sum::<usize>() > 400_000 {
        return Err("Too much text to spell check.".into());
    }
    Ok(Vec::new())
}

#[cfg(all(test, mac))]
mod tests {
    use super::*;

    fn check(texts: &[String], ignore: &[String]) -> Vec<Misspelling> {
        let mut found = find(texts, ignore);
        for m in &mut found {
            (m.fix, m.guesses) = offer(&texts[m.text], m.start, m.len);
        }
        found
    }

    #[test]
    fn flags_typos_but_not_ignored_terms() {
        let found = check(
            &[
                "I deployed Kubernetes clustrs with Terrafrom.".into(),
                "All good here.".into(),
            ],
            &["Kubernetes".into(), "Terrafrom".into()],
        );
        let words: Vec<_> = found.iter().map(|m| m.word.as_str()).collect();
        assert_eq!(words, ["clustrs"]);
        assert_eq!((found[0].text, found[0].start, found[0].len), (0, 22, 7));
    }

    /// Whatever languages this Mac is set to.
    #[test]
    fn finds_everyday_typos_and_knows_what_was_meant() {
        let lines = [
            ("Led a succesful launch of three products", "successful"),
            ("Sorted mail and updated the adress list", "address"),
            ("Provided excelent service to guests", "excellent"),
            ("Worked in a busy hopsital ward", "hospital"),
            ("Managed teh front desk", "the"),
            ("Recieved an award", "Received"),
            ("Inventory managment", "management"),
        ];
        let texts: Vec<String> = lines.iter().map(|(t, _)| t.to_string()).collect();
        let found = check(&texts, &[]);
        assert_eq!(found.len(), lines.len(), "{found:?}");
        for (m, (_, right)) in found.iter().zip(lines) {
            assert_eq!(m.fix.as_deref().unwrap_or(right), right);
        }
        assert!(
            found.iter().filter(|m| m.fix.is_some()).count() >= 5,
            "{found:?}"
        );
        let unsure = check(&["They keeped it".into()], &[]);
        assert_eq!((unsure.len(), &unsure[0].fix), (1, &None));
        assert!(!unsure[0].guesses.is_empty() && unsure[0].guesses.len() <= 3);
    }

    #[test]
    fn british_and_american_spelling_are_both_right() {
        let both = "Organised the labour programme and analysed behaviour. Organized the color catalog and analyzed traveler data.";
        assert_eq!(check(&[both.into()], &[]), []);
    }

    /// Spell-checks real resumes: RB_SPELL_IN is a JSON list of {texts, ignore};
    /// the flagged words go to RB_SPELL_OUT. Run with --ignored.
    #[test]
    #[ignore]
    fn audit_resumes() {
        let (Ok(input), Ok(out)) = (std::env::var("RB_SPELL_IN"), std::env::var("RB_SPELL_OUT"))
        else {
            return;
        };
        let cases: Vec<serde_json::Value> =
            serde_json::from_str(&std::fs::read_to_string(input).unwrap()).unwrap();
        let strings = |v: &serde_json::Value| -> Vec<String> {
            v.as_array()
                .map(|a| {
                    a.iter()
                        .filter_map(|x| x.as_str().map(String::from))
                        .collect()
                })
                .unwrap_or_default()
        };
        let mut lines = Vec::new();
        for c in cases {
            let texts = strings(&c["texts"]);
            for m in check(&texts, &strings(&c["ignore"])) {
                lines.push(format!("{}\t{}", c["name"].as_str().unwrap_or(""), m.word));
            }
        }
        std::fs::write(out, lines.join("\n")).unwrap();
    }

    #[test]
    fn offsets_are_utf16() {
        let found = check(&["Café 🚀 recieve".into()], &[]);
        assert_eq!(found.len(), 1);
        assert_eq!((found[0].start, found[0].len), (8, 7));
    }
}
