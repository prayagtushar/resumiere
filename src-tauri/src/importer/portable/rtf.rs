use super::{windows_letter, MAX_TEXT};
use std::collections::HashSet;

/// The settings restored at the end of an RTF group.
#[derive(Clone, Copy)]
struct Group {
    skip: bool,
    fonts: bool,
    font: i32,
    fallback: usize,
}

/// Takes a control word, its optional signed argument and one separating space.
fn control<'a>(input: &mut &'a [u8]) -> Option<(&'a [u8], Option<i32>)> {
    let n = input.iter().take_while(|b| b.is_ascii_alphabetic()).count();
    let (name, rest) = input.split_at(n);
    let sign = usize::from(rest.starts_with(b"-"));
    let digits = rest[sign..]
        .iter()
        .take_while(|b| b.is_ascii_digit())
        .count();
    let value = if digits > 0 {
        let (number, rest) = rest.split_at(sign + digits);
        *input = rest;
        Some(std::str::from_utf8(number).ok()?.parse().ok()?)
    } else {
        *input = rest;
        None
    };
    if let Some(rest) = input.strip_prefix(b" ") {
        *input = rest;
    }
    Some((name, value))
}

/// Reads an escaped character, including a byte written as two hexadecimal digits.
fn escaped(input: &mut &[u8]) -> Option<char> {
    let (&b, rest) = input.split_first()?;
    *input = rest;
    Some(match b {
        b'\'' => {
            let hex = std::str::from_utf8(input.get(..2)?).ok()?;
            *input = input.get(2..)?;
            windows_letter(u8::from_str_radix(hex, 16).ok()?)
        }
        b'{' | b'}' | b'\\' | b'\t' => b as char,
        b'\r' | b'\n' => '\n',
        b'~' => '\u{a0}',
        b'_' => '\u{2011}',
        b'-' => '\u{ad}',
        _ => '\0',
    })
}

/// Applies the parts of a control word that affect the visible text of a group.
fn apply(group: &mut Group, name: &[u8], arg: Option<i32>, skip: &mut usize) -> Option<u16> {
    let ch = match name {
        b"fonttbl" => {
            group.fonts = true;
            group.skip = true;
            return Some(0);
        }
        b"f" | b"deff" => {
            group.font = arg?;
            return Some(0);
        }
        b"colortbl" | b"stylesheet" | b"info" | b"pict" | b"object" | b"header" | b"headerl"
        | b"headerr" | b"headerf" | b"footer" | b"footerl" | b"footerr" | b"footerf"
        | b"fldinst" | b"listtable" | b"listoverridetable" | b"filetbl" | b"annotation"
        | b"footnote" | b"datastore" | b"themedata" => {
            group.skip = true;
            return Some(0);
        }
        _ if group.skip => return Some(0),
        b"uc" => {
            group.fallback = usize::try_from(arg?).ok()?;
            return Some(0);
        }
        b"u" => {
            let code = arg?;
            if !(-32768..=65535).contains(&code) {
                return None;
            }
            *skip = group.fallback;
            return Some(code as u16);
        }
        b"par" | b"line" | b"sect" | b"row" => '\n',
        b"tab" | b"cell" => '\t',
        b"bullet" => '•',
        b"emdash" => '—',
        b"endash" => '–',
        b"lquote" => '‘',
        b"rquote" => '’',
        b"ldblquote" => '“',
        b"rdblquote" => '”',
        _ => return Some(0),
    };
    Some(ch as u16)
}

/// Reads the text and list labels, skipping formatting and non-document groups.
pub(super) fn text(mut input: &[u8]) -> Option<String> {
    if input
        .strip_prefix(br"{\rtf")?
        .first()?
        .is_ascii_alphabetic()
    {
        return None;
    }
    let mut group = Group {
        skip: false,
        fonts: false,
        font: 0,
        fallback: 1,
    };
    let mut stack = Vec::new();
    let mut symbols = HashSet::new();
    let mut units = Vec::new();
    let mut skip = 0;
    while let Some((&b, rest)) = input.split_first() {
        if group.fonts
            && input
                .get(..7)
                .is_some_and(|s| s.eq_ignore_ascii_case(b"Symbol;"))
        {
            symbols.insert(group.font);
        }
        input = rest;
        let fallback = skip > 0;
        let unit = match b {
            b'{' => {
                if stack.len() >= 512 {
                    return None;
                }
                stack.push(group);
                skip = 0;
                continue;
            }
            b'}' => {
                group = stack.pop()?;
                skip = 0;
                if stack.is_empty() {
                    return input
                        .iter()
                        .all(|b| b.is_ascii_whitespace() || *b == 0)
                        .then(|| String::from_utf16_lossy(&units));
                }
                continue;
            }
            b'\r' | b'\n' => continue,
            b'\\' if input.first()?.is_ascii_alphabetic() => {
                let (name, arg) = control(&mut input)?;
                if name == b"bin" {
                    input = input.get(usize::try_from(arg?).ok()?..)?;
                }
                if skip > 0 {
                    skip -= 1;
                    continue;
                }
                apply(&mut group, name, arg, &mut skip)?
            }
            b'\\' if input.starts_with(b"*") => {
                input = &input[1..];
                group.skip = true;
                continue;
            }
            b'\\' => escaped(&mut input)? as u16,
            _ => windows_letter(b) as u16,
        };
        if fallback {
            skip -= 1;
        } else if !group.skip && unit != 0 {
            let bullet = unit == 0xf0b7 || (unit == 0xb7 && symbols.contains(&group.font));
            units.push(if bullet { '•' as u16 } else { unit });
            if units.len() > MAX_TEXT {
                return None;
            }
        }
    }
    None
}
