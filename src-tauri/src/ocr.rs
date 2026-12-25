//! Reads the words off a picture of a page, with the Mac's own text recognition. Nothing leaves the Mac.

use base64::Engine;
use serde::Serialize;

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

#[tauri::command]
pub async fn read_picture(base64: String) -> Result<Vec<Seen>, String> {
    let picture = base64::engine::general_purpose::STANDARD
        .decode(base64)
        .map_err(|e| e.to_string())?;
    // A second or two, and longer the first time: macOS gets its reader ready then.
    tauri::async_runtime::spawn_blocking(move || mac::read(&picture))
        .await
        .map_err(|e| e.to_string())?
}

/// Where the words start after a bullet, counted as macOS counts letters.
fn after_bullet(text: &str) -> Option<usize> {
    let mark: String = text.chars().take_while(|c| !c.is_alphanumeric()).collect();
    (mark.contains(char::is_whitespace) && mark.len() < text.len())
        .then(|| mark.encode_utf16().count())
}

mod mac {
    use super::{after_bullet, Seen};
    use objc2::msg_send;
    use objc2::rc::{autoreleasepool, Allocated, Retained};
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2_foundation::{
        ns_string, NSArray, NSBundle, NSData, NSDictionary, NSError, NSPoint, NSRange, NSString,
    };

    const NO_READER: &str = "macOS couldn’t load its text recognition.";

    pub fn read(picture: &[u8]) -> Result<Vec<Seen>, String> {
        autoreleasepool(|_| unsafe { look(picture) })
    }

    unsafe fn look(picture: &[u8]) -> Result<Vec<Seen>, String> {
        // Loaded on first use: starting the app doesn't need it.
        let kit =
            NSBundle::bundleWithPath(ns_string!("/System/Library/Frameworks/Vision.framework"));
        if !kit.is_some_and(|k| k.load()) {
            return Err(NO_READER.into());
        }
        let request = AnyClass::get(c"VNRecognizeTextRequest").ok_or(NO_READER)?;
        let handler = AnyClass::get(c"VNImageRequestHandler").ok_or(NO_READER)?;

        // Accurate rather than fast, which is what a new request is set to.
        let request: Retained<AnyObject> = msg_send![request, new];
        let english = NSArray::from_slice(&[ns_string!("en-US")]);
        let _: () = msg_send![&request, setRecognitionLanguages: &*english];
        let made: Allocated<AnyObject> = msg_send![handler, alloc];
        let options = NSDictionary::<NSString, AnyObject>::new();
        let handler: Retained<AnyObject> =
            msg_send![made, initWithData: &*NSData::with_bytes(picture), options: &*options];
        let requests = NSArray::from_slice(&[&*request]);
        let done: Result<(), Retained<NSError>> =
            msg_send![&handler, performRequests: &*requests, error: _];
        done.map_err(|e| {
            format!(
                "That picture couldn’t be read: {}",
                e.localizedDescription()
            )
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_where_the_words_after_a_bullet_start() {
        assert_eq!(after_bullet("• Led a team"), Some(2));
        assert_eq!(after_bullet("Led a team"), None);
        assert_eq!(after_bullet("(503) 555-0164"), None);
        assert_eq!(after_bullet("• "), None);
    }

    /// `scan.jpg` is an invented resume, printed and laid down a little crooked.
    #[test]
    fn reads_a_crooked_scan() {
        let scan = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../tests/fixtures/import/scan.jpg"
        );
        let seen = mac::read(&std::fs::read(scan).unwrap()).unwrap();
        let has = |t: &str| seen.iter().any(|l| l.text.contains(t));
        assert!(has("MARIA LOPEZ-GARCIA"), "{seen:?}");
        assert!(has("maria.lopez@example.com"));
        assert!(has("Cut central-line infections 38% in a year"));
        let bullet = seen.iter().find(|l| l.text.starts_with("• Lead")).unwrap();
        assert!(bullet.words.unwrap() > bullet.x1 && bullet.words.unwrap() < bullet.x1 + 0.05);
        assert!(bullet.y2 < bullet.y1, "the right end lies higher");
        assert!(mac::read(b"not a picture").is_err());
    }
}
