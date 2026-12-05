use serde::Serialize;

#[derive(Debug, Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Misspelling {
    pub text: usize,

    pub start: usize,
    pub len: usize,
    pub word: String,
}

#[cfg(target_os = "macos")]
pub fn check(texts: &[String], ignore: &[String]) -> Vec<Misspelling> {
    use objc2_app_kit::NSSpellChecker;
    use objc2_foundation::{NSArray, NSString};
    let sc = NSSpellChecker::sharedSpellChecker();
    let tag = NSSpellChecker::uniqueSpellDocumentTag();
    let words: Vec<_> = ignore.iter().map(|w| NSString::from_str(w)).collect();
    sc.setIgnoredWords_inSpellDocumentWithTag(&NSArray::from_retained_slice(&words), tag);
    let mut out = Vec::new();
    for (i, text) in texts.iter().enumerate() {
        let s = NSString::from_str(text);
        let units: Vec<u16> = text.encode_utf16().collect();
        let mut at = 0usize;
        while at < units.len() && out.len() < 500 {
            let r = unsafe {
                sc.checkSpellingOfString_startingAt_language_wrap_inSpellDocumentWithTag_wordCount(
                    &s,
                    at as isize,
                    None,
                    false,
                    tag,
                    std::ptr::null_mut(),
                )
            };
            if r.length == 0 || r.location >= units.len() {
                break;
            }
            let word = String::from_utf16_lossy(&units[r.location..r.location + r.length]);
            out.push(Misspelling {
                text: i,
                start: r.location,
                len: r.length,
                word,
            });
            at = r.location + r.length;
        }
    }
    sc.closeSpellDocumentWithTag(tag);
    out
}

#[cfg(not(target_os = "macos"))]
pub fn check(_texts: &[String], _ignore: &[String]) -> Vec<Misspelling> {
    Vec::new()
}

#[tauri::command]
pub async fn spell_check<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    texts: Vec<String>,
    ignore: Vec<String>,
) -> Result<Vec<Misspelling>, String> {
    if texts.iter().map(String::len).sum::<usize>() > 400_000 {
        return Err("Too much text to spell check.".into());
    }

    let (tx, rx) = tokio::sync::oneshot::channel();
    app.run_on_main_thread(move || {
        let _ = tx.send(check(&texts, &ignore));
    })
    .map_err(|e| e.to_string())?;
    rx.await.map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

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

    #[test]
    fn offsets_are_utf16() {
        let found = check(&["Café 🚀 recieve".into()], &[]);
        assert_eq!(found.len(), 1);
        assert_eq!((found[0].start, found[0].len), (8, 7));
    }
}
