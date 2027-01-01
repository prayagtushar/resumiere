//! The spelling checker that comes with Windows (ISpellChecker), asked off the main thread.

use super::Misspelling;
use windows::core::{HSTRING, PWSTR};
use windows::Win32::Globalization::{
    ISpellChecker, ISpellCheckerFactory, SpellCheckerFactory, CORRECTIVE_ACTION_GET_SUGGESTIONS,
    CORRECTIVE_ACTION_REPLACE,
};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED,
};

/// A string Windows made for the caller to give back.
unsafe fn taken(s: PWSTR) -> Option<String> {
    if s.is_null() {
        return None;
    }
    let text = s.to_string().ok();
    CoTaskMemFree(Some(s.0 as *const core::ffi::c_void));
    text
}

/// What a checker doesn't take for a word: where, how long, and what it would put there by itself.
unsafe fn errors(checker: &ISpellChecker, text: &str) -> Vec<(usize, usize, Option<String>)> {
    let mut out = Vec::new();
    let Ok(all) = checker.Check(&HSTRING::from(text)) else {
        return out;
    };
    loop {
        let mut next = None;
        if all.Next(&mut next).0 != 0 {
            break;
        }
        let Some(e) = next else { break };
        let (Ok(start), Ok(len), Ok(action)) = (e.StartIndex(), e.Length(), e.CorrectiveAction())
        else {
            continue;
        };
        // A word said twice is no typo of this kind.
        let fix = match action {
            a if a == CORRECTIVE_ACTION_REPLACE => e.Replacement().ok().and_then(|r| taken(r)),
            a if a == CORRECTIVE_ACTION_GET_SUGGESTIONS => None,
            _ => continue,
        };
        out.push((start as usize, len as usize, fix));
    }
    out
}

unsafe fn guesses(checker: &ISpellChecker, word: &str) -> Vec<String> {
    let mut out = Vec::new();
    let Ok(all) = checker.Suggest(&HSTRING::from(word)) else {
        return out;
    };
    while out.len() < 3 {
        let mut one = [PWSTR::null()];
        if all.Next(&mut one, None).0 != 0 {
            break;
        }
        match taken(one[0]) {
            Some(guess) => out.push(guess),
            None => break,
        }
    }
    out
}

/// The words Windows doesn't know, with what they could be. Nothing where it has no English to check with.
pub fn find(texts: &[String], ignore: &[String]) -> Vec<Misspelling> {
    let mut out = Vec::new();
    unsafe {
        // Once for a thread; a second time says so and changes nothing.
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let Ok(factory) = CoCreateInstance::<_, ISpellCheckerFactory>(
            &SpellCheckerFactory,
            None,
            CLSCTX_INPROC_SERVER,
        ) else {
            return out;
        };
        // "Organised" is no typo, and neither is "organized", whichever English the PC speaks.
        let englishes: Vec<ISpellChecker> = ["en-US", "en-GB"]
            .iter()
            .map(|tag| HSTRING::from(*tag))
            .filter(|tag| factory.IsSupported(tag).is_ok_and(|yes| yes.as_bool()))
            .filter_map(|tag| factory.CreateSpellChecker(&tag).ok())
            .collect();
        let Some(first) = englishes.first() else {
            return out;
        };
        for (i, text) in texts.iter().enumerate() {
            let units: Vec<u16> = text.encode_utf16().collect();
            for (start, len, fix) in errors(first, text) {
                if out.len() >= 500 {
                    return out;
                }
                let Some(part) = units.get(start..start + len) else {
                    continue;
                };
                let word = String::from_utf16_lossy(part);
                let known = ignore.iter().any(|w| w.eq_ignore_ascii_case(&word));
                let elsewhere = englishes[1..].iter().any(|c| errors(c, &word).is_empty());
                if known || elsewhere {
                    continue;
                }
                let mut guesses = guesses(first, &word);
                if let Some(fix) = fix.as_ref().filter(|f| !guesses.contains(f)) {
                    guesses.insert(0, fix.clone());
                    guesses.truncate(3);
                }
                out.push(Misspelling {
                    text: i,
                    start,
                    len,
                    word,
                    fix,
                    guesses,
                });
            }
        }
    }
    out
}
