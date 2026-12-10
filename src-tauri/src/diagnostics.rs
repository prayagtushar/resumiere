use regex::Regex;
use serde::Serialize;
use std::sync::LazyLock;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Diagnostic {
    pub severity: &'static str,
    pub file: Option<String>,
    pub line: Option<u32>,
    pub message: String,
}

static LINE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^(error|warning): (?:([^:\n]+\.tex):(\d+): )?(.*)$").unwrap());

const NOISE: [&str; 3] = [
    "something bad happened inside XeTeX",
    "the XeTeX engine had an unrecoverable error",
    "halted on potentially-recoverable error",
];

static MISSING: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"Missing character: There is no (.+?) \((U\+[0-9A-F]+)\) in font \[?([^\]/:]*[^\]:]*?)[\]:/]").unwrap()
});

static OVERFULL: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^Overfull \\hbox \(([\d.]+)pt too wide\)").unwrap());

fn is_noise_warning(message: &str) -> bool {
    message.starts_with("Underfull \\")
        || message.starts_with("Overfull \\vbox")
        || message.starts_with("warnings were issued by the TeX engine")
        // Icon fonts have no text mapping; the PDF is fine.
        || message.contains("ToUnicode CMap")
        // The macOS fallback font is read by absolute path on purpose.
        || message.starts_with("accessing absolute path")
        // Raw duplicates of the missing-glyph message, which is reported once, in plain words.
        || message.starts_with("could not represent character")
        || message.starts_with("you may need to load the `fontspec` package")
        || message.starts_with("choose a different font that covers")
}

fn overfull(message: &str) -> Option<Option<String>> {
    let m = OVERFULL.captures(message)?;
    let pt: f64 = m[1].parse().unwrap_or(0.0);
    if pt < 3.0 {
        return Some(None);
    }
    let mm = pt * 0.3515;
    Some(Some(format!(
        "Text runs {mm:.0} mm past the right margin. A long word, URL or line that can't wrap is usually the cause; shorten it or add a space."
    )))
}

/// "🚀 (U+1F680)": pictographs from the emoji planes. Only the bundled Noto Emoji
/// has them; resumes made in the form use it, hand-written LaTeX may not.
fn is_emoji(ch: &str) -> bool {
    ch.rsplit_once("(U+")
        .and_then(|(_, hex)| u32::from_str_radix(hex.trim_end_matches(')'), 16).ok())
        .is_some_and(|cp| (0x1F000..=0x1FAFF).contains(&cp) || cp == 0xFE0F || cp == 0x200D)
}

pub fn parse(stderr: &str) -> Vec<Diagnostic> {
    let mut out: Vec<Diagnostic> = Vec::new();
    let mut missing: Vec<String> = Vec::new();
    for raw in stderr.lines() {
        if let Some(m) = MISSING.captures(raw) {
            let ch = format!("{} ({})", &m[1], &m[2]);
            if !missing.contains(&ch) {
                missing.push(ch);
            }
            continue;
        }
        let Some(m) = LINE.captures(raw.trim()) else {
            continue;
        };
        let mut message = m[4].trim().to_string();
        let file = m.get(2).map(|f| f.as_str().to_string());
        if file.is_none() && NOISE.iter().any(|n| message.starts_with(n)) {
            continue;
        }
        let severity = if &m[1] == "error" { "error" } else { "warning" };
        if severity == "warning" {
            if is_noise_warning(&message) {
                continue;
            }
            match overfull(&message) {
                Some(None) => continue,
                Some(Some(friendly)) => message = friendly,
                None => {}
            }
        }
        let d = Diagnostic {
            severity,
            file,
            line: m.get(3).and_then(|l| l.as_str().parse().ok()),
            message,
        };

        if !out.contains(&d) {
            out.push(d);
        }
    }
    if !missing.is_empty() {
        out.push(Diagnostic {
            severity: "warning",
            file: None,
            line: None,
            message: if missing.iter().all(|c| is_emoji(c)) {
                format!(
                    "The font has no emoji, so {} {} left out of the PDF. To print them in black and white, wrap them in {{\\fontspec{{NotoEmoji.ttf}} …}}.",
                    missing.join(", "),
                    if missing.len() == 1 { "is" } else { "are" }
                )
            } else {
                format!(
                    "The font has no glyphs for {}; they are left out of the PDF. Pick a font that covers them.",
                    missing.join(", ")
                )
            },
        });
    }

    let has_located = out
        .iter()
        .any(|d| d.severity == "error" && d.line.is_some());
    if has_located {
        out.retain(|d| d.severity != "error" || d.line.is_some());
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dedupes_passes_and_explains_overfull_boxes() {
        let stderr = "warning: main.tex:4: Underfull \\hbox (badness 10000) detected at line 4\n\
            warning: main.tex:5: Overfull \\hbox (68.99895pt too wide) in paragraph at lines 4--5\n\
            warning: main.tex:9: Overfull \\hbox (1.2pt too wide) in paragraph at lines 8--9\n\
            warning: main.tex:4: Underfull \\hbox (badness 10000) detected at line 4\n\
            warning: main.tex:5: Overfull \\hbox (68.99895pt too wide) in paragraph at lines 4--5\n\
            warning: warnings were issued by the TeX engine; use --print and/or --keep-logs for details.\n";
        let d = parse(stderr);
        assert_eq!(d.len(), 1, "{d:?}");
        assert_eq!(d[0].line, Some(5));
        assert!(
            d[0].message
                .starts_with("Text runs 24 mm past the right margin"),
            "{}",
            d[0].message
        );
    }

    #[test]
    fn keeps_located_errors_and_drops_engine_noise() {
        let stderr =
            "error: main.tex:11: Package fontspec Error: The font \"X\" cannot be found.\n\
            error: something bad happened inside XeTeX; its output follows:\n\
            ! Package fontspec Error: The font \"X\" cannot be found.\n\
            error: the XeTeX engine had an unrecoverable error\n";
        assert_eq!(
            parse(stderr),
            vec![Diagnostic {
                severity: "error",
                file: Some("main.tex".into()),
                line: Some(11),
                message: "Package fontspec Error: The font \"X\" cannot be found.".into()
            }]
        );
    }

    #[test]
    fn hides_raw_engine_glyph_warnings() {
        let d = parse("warning: could not represent character \"🚀\" (0x1f680) in font \"[x.otf]\"\nwarning:   you may need to load the `fontspec` package and use (e.g.) \\setmainfont to\nwarning:   choose a different font that covers the unrepresentable character(s)\nwarning: accessing absolute path `/System/Library/Fonts/Supplemental/Arial Unicode.ttf`; build may not be reproducible in other environments\n");
        assert!(d.is_empty(), "{d:?}");
    }

    #[test]
    fn explains_emoji_separately() {
        let d =
            parse("Missing character: There is no 🚀 (U+1F680) in font [x.otf]/OT:script=latn;!\n");
        assert!(
            d[0].message.starts_with("The font has no emoji"),
            "{}",
            d[0].message
        );
    }

    #[test]
    fn reports_characters_missing_from_the_font_once() {
        let log =
            "Missing character: There is no ά (U+03AC) in font [fonts/x/a.ttf]/OT:script=latn;!\n\
            Missing character: There is no ά (U+03AC) in font [fonts/x/a.ttf]/OT:script=latn;!\n";
        let d = parse(log);
        assert_eq!(d.len(), 1);
        assert_eq!(d[0].severity, "warning");
        assert!(d[0].message.contains("ά (U+03AC)"), "{}", d[0].message);
    }

    #[test]
    fn keeps_warnings() {
        let d = parse("warning: main.tex:24: Overfull \\hbox (3pt too wide)");
        assert_eq!(d.len(), 1);
        assert_eq!(d[0].severity, "warning");
        assert_eq!(d[0].line, Some(24));
    }

    #[test]
    fn keeps_unlocated_error_when_nothing_better() {
        assert_eq!(
            parse("error: failed to open input file \"main.tex\"").len(),
            1
        );
    }
}
