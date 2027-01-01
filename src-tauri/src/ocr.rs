//! Reads the words off a picture of a page, with the text recognition of the Mac or of Windows. Nothing leaves
//! the computer.

#[cfg(any(mac, windows))]
use base64::Engine;
use serde::Serialize;
#[cfg(mac)]
use std::time::Duration;

/// A line of words: the middle of its left and right end, and its height. All are parts of the
/// picture, counted from its top left; a page that lies crooked has crooked lines.
#[derive(Debug, Serialize)]
pub struct Seen {
    pub text: String,
    pub x1: f64,
    pub y1: f64,
    pub x2: f64,
    pub y2: f64,
    pub h: f64,
    /// Where the words start in a line that opens with a bullet.
    pub words: Option<f64>,
}

/// With `page`, the file is a PDF, and it is that page of it, counted from 0, that gets read.
#[cfg(mac)]
#[tauri::command]
pub async fn read_picture(base64: String, page: Option<usize>) -> Result<Vec<Seen>, String> {
    let file = base64::engine::general_purpose::STANDARD
        .decode(base64)
        .map_err(|e| e.to_string())?;
    // A second or two, and longer the first time: macOS gets its reader ready then.
    tauri::async_runtime::spawn_blocking(move || mac::read(&file, page))
        .await
        .map_err(|e| e.to_string())?
}

/// Windows reads with the languages it has been given in its settings.
#[cfg(all(not(mac), windows))]
#[tauri::command]
pub async fn read_picture(base64: String, page: Option<usize>) -> Result<Vec<Seen>, String> {
    let file = base64::engine::general_purpose::STANDARD
        .decode(base64)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || win::read(&file, page))
        .await
        .map_err(|e| e.to_string())?
}

/// Only the Mac and Windows have a reader of their own that this app knows how to ask.
#[cfg(all(not(mac), not(windows)))]
#[tauri::command]
pub async fn read_picture(base64: String, page: Option<usize>) -> Result<Vec<Seen>, String> {
    let _ = (base64, page);
    Err("Reading pictures isn’t available on this computer yet.".into())
}

/// Where the words start after a bullet, counted as macOS counts letters.
#[cfg(any(mac, windows))]
fn after_bullet(text: &str) -> Option<usize> {
    let mark: String = text.chars().take_while(|c| !c.is_alphanumeric()).collect();
    (mark.contains(char::is_whitespace) && mark.len() < text.len())
        .then(|| mark.encode_utf16().count())
}

#[cfg(mac)]
#[derive(Debug)]
enum No {
    /// macOS refuses while it is still getting its reader ready, which takes many seconds the first time.
    NotYet,
    Why(String),
}

/// Asks again after each of the waits, as long as the answer is "not yet".
#[cfg(mac)]
fn patiently<T>(waits: &[u64], ask: impl Fn() -> Result<T, No>) -> Result<T, String> {
    let mut waits = waits.iter();
    loop {
        match (ask(), waits.next()) {
            (Ok(read), _) => return Ok(read),
            (Err(No::Why(why)), _) => return Err(why),
            (Err(No::NotYet), Some(wait)) => std::thread::sleep(Duration::from_secs(*wait)),
            (Err(No::NotYet), None) => {
                return Err("macOS isn’t ready to read pictures yet. Try again in a minute.".into())
            }
        }
    }
}

#[cfg(mac)]
mod mac {
    use super::{after_bullet, patiently, No, Seen};
    use objc2::msg_send;
    use objc2::rc::{autoreleasepool, Allocated, Retained};
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2_app_kit::NSImage;
    use objc2_foundation::{
        ns_string, NSArray, NSBundle, NSData, NSDictionary, NSError, NSPoint, NSRange, NSSize,
        NSString,
    };

    const NO_READER: &str = "macOS couldn’t load its text recognition.";
    /// In seconds.
    const WAITS: [u64; 4] = [1, 2, 4, 8];

    pub fn read(file: &[u8], page: Option<usize>) -> Result<Vec<Seen>, String> {
        autoreleasepool(|_| unsafe {
            let file = NSData::with_bytes(file);
            let picture = match page {
                Some(n) => draw(&file, n).ok_or("macOS couldn’t draw that PDF.")?,
                None => file,
            };
            patiently(&WAITS, || look(&picture))
        })
    }

    /// Loaded on first use: starting the app doesn't need it.
    unsafe fn load(framework: &NSString) -> bool {
        NSBundle::bundleWithPath(framework).is_some_and(|k| k.load())
    }

    /// A page of a PDF as a picture. macOS knows every way a scanner can have packed it.
    unsafe fn draw(pdf: &NSData, n: usize) -> Option<Retained<NSData>> {
        if !load(ns_string!("/System/Library/Frameworks/PDFKit.framework")) {
            return None;
        }
        let made: Allocated<AnyObject> = msg_send![AnyClass::get(c"PDFDocument")?, alloc];
        let doc: Option<Retained<AnyObject>> = msg_send![made, initWithData: pdf];
        let page: Option<Retained<AnyObject>> = msg_send![&doc?, pageAtIndex: n];
        // As much of it as a PDF viewer shows, fine enough to read small print.
        let image: Option<Retained<NSImage>> =
            msg_send![&page?, thumbnailOfSize: NSSize::new(1700.0, 2400.0), forBox: 1isize];
        image?.TIFFRepresentation()
    }

    unsafe fn look(picture: &NSData) -> Result<Vec<Seen>, No> {
        let none = || No::Why(NO_READER.into());
        if !load(ns_string!("/System/Library/Frameworks/Vision.framework")) {
            return Err(none());
        }
        let request = AnyClass::get(c"VNRecognizeTextRequest").ok_or_else(none)?;
        let handler = AnyClass::get(c"VNImageRequestHandler").ok_or_else(none)?;

        // Accurate rather than fast, which is what a new request is set to.
        let request: Retained<AnyObject> = msg_send![request, new];
        let english = NSArray::from_slice(&[ns_string!("en-US")]);
        let _: () = msg_send![&request, setRecognitionLanguages: &*english];
        let made: Allocated<AnyObject> = msg_send![handler, alloc];
        let options = NSDictionary::<NSString, AnyObject>::new();
        let handler: Retained<AnyObject> =
            msg_send![made, initWithData: picture, options: &*options];
        let requests = NSArray::from_slice(&[&*request]);
        let done: Result<(), Retained<NSError>> =
            msg_send![&handler, performRequests: &*requests, error: _];
        done.map_err(|e| {
            if e.domain().to_string().starts_with("TextRecognition") {
                return No::NotYet;
            }
            No::Why(format!(
                "That picture couldn’t be read: {}",
                e.localizedDescription()
            ))
        })?;

        let found: Option<Retained<NSArray<AnyObject>>> = msg_send![&request, results];
        Ok(found
            .iter()
            .flat_map(|f| f.iter())
            .filter_map(|o| line(&o))
            .collect())
    }

    unsafe fn line(o: &AnyObject) -> Option<Seen> {
        let best: Retained<NSArray<AnyObject>> = msg_send![o, topCandidates: 1usize];
        let best = best.firstObject()?;
        let string: Retained<NSString> = msg_send![&best, string];
        let text = string.to_string();
        let ((x1, y1), (x2, y2), h) = ends(o);
        let words = after_bullet(&text).and_then(|from| {
            let rest = NSRange::new(from, string.length() - from);
            let part: Result<Retained<AnyObject>, Retained<NSError>> =
                msg_send![&best, boundingBoxForRange: rest, error: _];
            part.ok().map(|p| ends(&p).0 .0)
        });
        Some(Seen {
            text,
            x1,
            y1,
            x2,
            y2,
            h,
            words,
        })
    }

    /// The middle of both ends of a box, and its height. macOS counts from the bottom left.
    unsafe fn ends(o: &AnyObject) -> ((f64, f64), (f64, f64), f64) {
        let tl: NSPoint = msg_send![o, topLeft];
        let bl: NSPoint = msg_send![o, bottomLeft];
        let tr: NSPoint = msg_send![o, topRight];
        let br: NSPoint = msg_send![o, bottomRight];
        let middle = |a: NSPoint, b: NSPoint| ((a.x + b.x) / 2.0, 1.0 - (a.y + b.y) / 2.0);
        (middle(tl, bl), middle(tr, br), tl.y - bl.y)
    }
}

#[cfg(all(not(mac), windows))]
mod win;

#[cfg(all(test, mac))]
mod tests {
    use super::*;

    #[test]
    fn finds_where_the_words_after_a_bullet_start() {
        assert_eq!(after_bullet("• Led a team"), Some(2));
        assert_eq!(after_bullet("Led a team"), None);
        assert_eq!(after_bullet("(503) 555-0164"), None);
        assert_eq!(after_bullet("• "), None);
    }

    #[test]
    fn asks_again_only_while_macos_gets_ready() {
        let asked = std::cell::Cell::new(0);
        let count = |then: u32, why: &dyn Fn() -> No| {
            asked.set(0);
            patiently(&[0; 3], || {
                asked.set(asked.get() + 1);
                if asked.get() < then {
                    Err(why())
                } else {
                    Ok("read")
                }
            })
        };
        assert_eq!((count(3, &|| No::NotYet), asked.get()), (Ok("read"), 3));
        let never = count(9, &|| No::NotYet).unwrap_err();
        assert!(never.contains("Try again") && asked.get() == 4, "{never}");
        let broken = count(3, &|| No::Why("no picture".into()));
        assert_eq!((broken, asked.get()), (Err("no picture".into()), 1));
    }

    /// `scan.jpg` is an invented resume, printed and laid down a little crooked.
    #[test]
    fn reads_a_crooked_scan() {
        let seen = mac::read(&fixture("scan.jpg"), None).unwrap();
        let has = |t: &str| seen.iter().any(|l| l.text.contains(t));
        assert!(has("MARIA LOPEZ-GARCIA"), "{seen:?}");
        assert!(has("maria.lopez@example.com"));
        // The reader of macOS 15 leaves lines out that lie this crooked.
        let old = std::process::Command::new("/usr/bin/sw_vers")
            .arg("-productVersion")
            .output()
            .is_ok_and(|o| {
                let v = String::from_utf8_lossy(&o.stdout).into_owned();
                v.split('.')
                    .next()
                    .and_then(|n| n.parse::<u32>().ok())
                    .is_some_and(|n| n < 26)
            });
        if old {
            return;
        }
        assert!(has("Cut central-line infections 38% in a year"));
        let bullet = seen.iter().find(|l| l.text.starts_with("• Lead")).unwrap();
        assert!(bullet.words.unwrap() > bullet.x1 && bullet.words.unwrap() < bullet.x1 + 0.05);
        assert!(bullet.y2 < bullet.y1, "the right end lies higher");
        let asked = std::time::Instant::now();
        let no = mac::read(b"not a picture", None).unwrap_err();
        assert!(no.contains("couldn’t be read") && asked.elapsed() < Duration::from_secs(1));
    }

    /// The same page in a PDF, in black and white, packed the way fax machines and office scanners do.
    #[test]
    fn reads_a_page_from_an_office_scanner() {
        let seen = mac::read(&fixture("fax.pdf"), Some(0)).unwrap();
        assert!(
            seen.iter().any(|l| l.text.contains("MARIA LOPEZ-GARCIA")),
            "{seen:?}"
        );
        assert!(mac::read(&fixture("fax.pdf"), Some(1)).is_err());
        assert!(mac::read(b"not a PDF", Some(0)).is_err());
    }

    fn fixture(name: &str) -> Vec<u8> {
        std::fs::read(format!(
            "{}/../tests/fixtures/import/{name}",
            env!("CARGO_MANIFEST_DIR")
        ))
        .unwrap()
    }
}
