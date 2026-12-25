//! A letter and a resume in one PDF, for forms and people that want a single file.

use objc2::msg_send;
use objc2::rc::{autoreleasepool, Allocated, Retained};
use objc2::runtime::{AnyClass, AnyObject};
use objc2_foundation::{ns_string, NSBundle, NSData, NSMutableDictionary, NSString};

const FAILED: &str = "macOS couldn’t put the two PDFs together.";

/// The pages of `first`, then those of `then`. The text, its fonts and the links stay what they were.
pub fn join(first: &[u8], then: &[u8], title: &str) -> Result<Vec<u8>, String> {
    autoreleasepool(|_| unsafe { joined(first, then, title) }).ok_or_else(|| FAILED.into())
}

unsafe fn joined(first: &[u8], then: &[u8], title: &str) -> Option<Vec<u8>> {
    // Loaded on first use: starting the app doesn't need it.
    let kit = NSBundle::bundleWithPath(ns_string!("/System/Library/Frameworks/PDFKit.framework"));
    if !kit.is_some_and(|k| k.load()) {
        return None;
    }
    let class = AnyClass::get(c"PDFDocument")?;
    let open = |pdf: &[u8]| -> Option<Retained<AnyObject>> {
        let made: Allocated<AnyObject> = msg_send![class, alloc];
        msg_send![made, initWithData: &*NSData::with_bytes(pdf)]
    };
    let (whole, rest) = (open(first)?, open(then)?);
    let pages: usize = msg_send![&rest, pageCount];
    for i in 0..pages {
        let page: Option<Retained<AnyObject>> = msg_send![&rest, pageAtIndex: i];
        let end: usize = msg_send![&whole, pageCount];
        let _: () = msg_send![&whole, insertPage: &*page?, atIndex: end];
    }
    // Who wrote it is known from the first; what it is has changed.
    let about: Option<Retained<AnyObject>> = msg_send![&whole, documentAttributes];
    let named: Retained<NSMutableDictionary<NSString, AnyObject>> = NSMutableDictionary::new();
    if let Some(about) = about {
        let _: () = msg_send![&named, addEntriesFromDictionary: &*about];
    }
    let _: () =
        msg_send![&named, setObject: &*NSString::from_str(title), forKey: ns_string!("Title")];
    let _: () = msg_send![&whole, setDocumentAttributes: &*named];
    let data: Option<Retained<NSData>> = msg_send![&whole, dataRepresentation];
    data.map(|d| d.to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A page that says something, with a link on it.
    fn pdf(text: &str) -> Vec<u8> {
        let content = format!("BT /F1 24 Tf 72 700 Td ({text}) Tj ET");
        let objects = [
            "<< /Type /Catalog /Pages 2 0 R >>".to_string(),
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>".to_string(),
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R /Annots [6 0 R] >>".to_string(),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>".to_string(),
            format!("<< /Length {} >>\nstream\n{content}\nendstream", content.len()),
            "<< /Type /Annot /Subtype /Link /Rect [72 690 300 730] /Border [0 0 0] /A << /S /URI /URI (https://example.com) >> >>".to_string(),
            "<< /Author (Luca Moretti) /Title (Old) >>".to_string(),
        ];
        let mut out = b"%PDF-1.5\n".to_vec();
        let mut at = vec![];
        for (i, o) in objects.iter().enumerate() {
            at.push(out.len());
            out.extend(format!("{} 0 obj\n{o}\nendobj\n", i + 1).bytes());
        }
        let xref = out.len();
        out.extend(format!("xref\n0 {}\n0000000000 65535 f \n", objects.len() + 1).bytes());
        for a in at {
            out.extend(format!("{a:010} 00000 n \n").bytes());
        }
        out.extend(
            format!(
                "trailer\n<< /Size {} /Root 1 0 R /Info 7 0 R >>\nstartxref\n{xref}\n%%EOF\n",
                objects.len() + 1
            )
            .bytes(),
        );
        out
    }

    #[test]
    fn the_letter_comes_first_and_both_keep_their_text_and_links() {
        let whole = join(
            &pdf("Dear Dana"),
            &pdf("Experience"),
            "Luca Moretti Cover Letter and Resume",
        )
        .unwrap();
        unsafe {
            let made: Allocated<AnyObject> =
                msg_send![AnyClass::get(c"PDFDocument").unwrap(), alloc];
            let doc: Option<Retained<AnyObject>> =
                msg_send![made, initWithData: &*NSData::with_bytes(&whole)];
            let doc = doc.unwrap();
            let pages: usize = msg_send![&doc, pageCount];
            assert_eq!(pages, 2);
            for (i, said) in ["Dear Dana", "Experience"].iter().enumerate() {
                let page: Option<Retained<AnyObject>> = msg_send![&doc, pageAtIndex: i];
                let page = page.unwrap();
                let text: Option<Retained<NSString>> = msg_send![&page, string];
                assert_eq!(text.unwrap().to_string().trim(), *said);
                let links: Retained<objc2_foundation::NSArray<AnyObject>> =
                    msg_send![&page, annotations];
                assert_eq!(links.len(), 1);
            }
            let about: Retained<objc2_foundation::NSDictionary<NSString, AnyObject>> =
                msg_send![&doc, documentAttributes];
            let said = |key: &NSString| -> String {
                let v: Option<Retained<NSString>> = msg_send![&about, objectForKey: key];
                v.map(|v| v.to_string()).unwrap_or_default()
            };
            assert_eq!(
                said(ns_string!("Title")),
                "Luca Moretti Cover Letter and Resume"
            );
            assert_eq!(said(ns_string!("Author")), "Luca Moretti");
        }
    }

    #[test]
    fn what_is_no_pdf_is_an_error() {
        assert!(join(b"nothing", &pdf("x"), "").is_err());
        assert!(join(&pdf("x"), b"nothing", "").is_err());
    }
}
