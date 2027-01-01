use super::*;
use std::io::Write;

/// Gives every format the same misleading extension.
fn read(bytes: &[u8]) -> Option<String> {
    converted(Path::new("resume.docx"), bytes).map(|(text, _)| text)
}

/// Keeps list labels and visible field text, but not destinations or Unicode fallbacks.
#[test]
fn rtf_lists_and_escapes() {
    let bytes = br#"{\rtf1\ansi{\fonttbl{\f0 Arial;}{\f3\fcharset2 Symbol;}}
{\info Name}{\header Header}{\footerl Page}{\stylesheet Style}{\colortbl Color}
{\pict\bin3 {}}}{\object Object}{\*\unknown Hidden}
{\field{\*\fldinst URL}{\fldrslt Caf\'e9}}\tab 2020 \u8211? Present\par
{\listtext\pard\plain\f3 \'b7\tab}Led R&D\line
{\listtext\u-3913\'3f\tab}Built \{tools\}\\\sect
{\listtext 1.\tab}Tested\cell shipped\row}"#;
    assert_eq!(
        read(bytes).unwrap(),
        "Café\t2020 – Present\n•\tLed R&D\n•\tBuilt {tools}\\\n1.\tTested\tshipped\n"
    );
}

/// Counts RTF fallback characters, not bytes, and restores the count on leaving a group.
#[test]
fn rtf_characters() {
    let bytes = br"{\rtf1{\uc2\u233\'3f?}{\uc0\u-10179\u-8704}\u8211?
\bullet\emdash\endash\lquote\rquote\ldblquote\rdblquote\~\_\-}";
    assert_eq!(read(bytes).unwrap(), "é😀–•—–‘’“”\u{a0}\u{2011}\u{ad}");
}

/// Older programs end an RTF file with a null.
#[test]
fn rtf_with_a_null_at_its_end() {
    assert_eq!(read(b"{\\rtf1 hello\\par}\0\n").unwrap(), "hello\n");
}

/// A saved web page retains the HTML reader's list marks and line styles.
#[test]
fn saved_web_page() {
    for start in ["", "<?xml version=\"1.0\"?>", "<!DOCTYPE HTML>"] {
        let page = format!("\u{feff} {start}<HTML><P><B>Café</B></P><li>R&amp;D</li></HTML>");
        let (text, looks) = converted(Path::new("old.doc"), page.as_bytes()).unwrap();
        assert_eq!(text, "Café\n• R&D\n");
        assert_eq!(looks.len(), 2);
        assert_ne!(looks[0], looks[1]);
    }
    assert_eq!(read(b"<html><p>Caf\xe9</p></html>").unwrap(), "Café\n");
}

/// Makes a two-part OpenDocument archive without needing an office suite.
fn archive(mime: &str, xml: &str) -> Vec<u8> {
    let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
    for (name, data) in [("mimetype", mime), ("content.xml", xml)] {
        zip.start_file(name, zip::write::SimpleFileOptions::default())
            .unwrap();
        zip.write_all(data.as_bytes()).unwrap();
    }
    zip.finish().unwrap().into_inner()
}

/// Reads only paragraph text, with the spaces, breaks and tabs declared by the writer.
#[test]
fn odt_paragraphs() {
    let xml = r#"<office:text>Outside<text:h>R&amp;D</text:h><text:p>One<text:s text:c="3"/>two<text:tab/>three<text:line-break/>four</text:p><text:list-item><text:p><text:span>Caf&#233;</text:span></text:p></text:list-item></office:text>"#;
    let mime = "application/vnd.oasis.opendocument.text";
    assert_eq!(
        read(&archive(mime, xml)).unwrap(),
        "R&D\nOne   two\tthree\nfour\n• Café\n"
    );
    assert!(read(&archive("application/zip", xml)).is_none());
    assert!(read(&archive(mime, "<text:p>Incomplete")).is_none());
    assert!(read(&archive(
        mime,
        r#"<text:p>Hi<text:s text:c="4294967295"/></text:p>"#
    ))
    .is_none());
}

/// Builds a Word file with two encodings, a formatting record and a note after the body.
fn document(change: impl FnOnce(&mut [u8], &mut [u8])) -> Vec<u8> {
    let mut word = vec![0; 512];
    word[..2].copy_from_slice(b"\xec\xa5");
    word.extend_from_slice(b"Caf\xe9\r");
    let wide = "A\x07B\x0b\x13URL\x14Label\x15\x0c\x01"
        .encode_utf16()
        .collect::<Vec<_>>();
    let count = 5 + wide.len() as u32;
    word.extend(wide.into_iter().flat_map(u16::to_le_bytes));
    word.extend_from_slice(b"X\0");
    let mut table = vec![1, 2, 0, 0, 0, 2];
    for n in [28u32, 0, 5, count + 1] {
        table.extend(n.to_le_bytes());
    }
    for fc in [0x4000_0400u32, 517] {
        table.extend([0, 0]);
        table.extend(fc.to_le_bytes());
        table.extend([0, 0]);
    }
    word[0x4c..0x50].copy_from_slice(&count.to_le_bytes());
    word[0x1a6..0x1aa].copy_from_slice(&(table.len() as u32).to_le_bytes());
    change(&mut word, &mut table);
    let mut file = cfb::CompoundFile::create(Cursor::new(Vec::new())).unwrap();
    file.create_stream("WordDocument")
        .unwrap()
        .write_all(&word)
        .unwrap();
    file.create_stream("0Table")
        .unwrap()
        .write_all(&table)
        .unwrap();
    file.into_inner().into_inner()
}

/// Limits the body to ccpText and rejects untrusted offsets, counts and record lengths.
#[test]
fn word_pieces() {
    assert_eq!(read(&document(|_, _| {})).unwrap(), "Café\nA\tB\nLabel\n");
    for at in [0x4c, 0x1a2, 0x1a6] {
        assert!(read(&document(|word, _| word[at..at + 4].fill(255))).is_none());
    }
    for at in [1, 6, 10, 14, 18, 24, 32] {
        assert!(read(&document(|_, table| table[at..at + 4].fill(255))).is_none());
    }
}

/// Rejects a forged zip size, excessive RTF nesting and an out-of-range allocation table.
#[test]
fn bounds_untrusted_sizes() {
    let mut zip = archive(
        "application/vnd.oasis.opendocument.text",
        "<text:p>A</text:p><text:p>B</text:p>",
    );
    let header = zip.windows(4).rposition(|w| w == b"PK\x01\x02").unwrap();
    zip[header + 24..header + 28].copy_from_slice(&18u32.to_le_bytes());
    assert!(read(&zip).is_none());

    let deep = format!("{{\\rtf1 {}A{}}}", "{".repeat(512), "}".repeat(512));
    assert!(read(deep.as_bytes()).is_none());

    let mut doc = document(|_, _| {});
    doc[0x44..0x48].copy_from_slice(&0x7fff_ffffu32.to_le_bytes());
    assert!(read(&doc).is_none());
}

/// A signature alone, a broken group or an unclosed paragraph is not a resume.
#[test]
fn rejects_incomplete_files() {
    for bytes in [
        &b"not a document"[..],
        br"{\rtf1 A",
        br"{\rtfgarbage A}",
        br"{\rtf1 A\'zz}",
        br"{\rtf1 A\bin999 }",
        b"<html><p>Text",
        b"<!DOCTYPE html>",
        b"<?xml?><p>Text</p>",
        b"PK",
        b"PK\x03\x04broken",
        b"\xd0\xcf\x11\xe0",
        b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1garbage",
    ] {
        assert!(read(bytes).is_none(), "{bytes:?}");
    }
}

/// Exercises the whole import path with files made by a separate writer.
#[cfg(target_os = "macos")]
#[test]
fn reads_textutil_files() {
    use crate::importer::{read_import, ImportFile};
    let dir = crate::test_dir().join("portable-import");
    std::fs::create_dir_all(&dir).unwrap();
    let source = dir.join("resume.html");
    let words = [
        "Zoé Quillwind",
        "Experience",
        "Café – design",
        "Second paragraph",
        "Built tools",
        "Led teams",
    ];
    std::fs::write(&source, r#"<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body><h1>Zoé Quillwind</h1><h2>Experience</h2><p>Café – design</p><p>Second paragraph</p><ul><li>Built tools</li><li>Led teams</li></ul></body></html>"#).unwrap();
    for kind in ["rtf", "doc", "odt"] {
        let path = dir.join(format!("{kind}.docx"));
        let status = std::process::Command::new("/usr/bin/textutil")
            .args(["-convert", kind, "-output"])
            .args([&path, &source])
            .status()
            .unwrap();
        assert!(status.success());
        let file = read_import(&path).unwrap_or_else(|e| panic!("{kind}: {e}"));
        let ImportFile::Docx { text, looks, .. } = file else {
            panic!("{kind}")
        };
        assert!(looks.is_empty());
        let mut lines = text.lines();
        for word in words {
            assert!(
                lines.any(|line| line.contains(word)),
                "{kind}: {word} in {text:?}"
            );
        }
    }
    std::fs::remove_dir_all(dir).unwrap();
}
