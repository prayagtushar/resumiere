//! A letter and a resume in one PDF, for forms and people that want a single file.

/// The pages of `first`, then those of `then`. The text, its fonts and the links stay what they were.
#[cfg(mac)]
pub fn join(first: &[u8], then: &[u8], title: &str) -> Result<Vec<u8>, String> {
    use objc2::rc::autoreleasepool;
    autoreleasepool(|_| unsafe { mac::joined(first, then, title) })
        .ok_or_else(|| "macOS couldn’t put the two PDFs together.".into())
}

/// The pages of `first`, then those of `then`. The text, its fonts and the links stay what they were.
#[cfg(not(mac))]
pub fn join(first: &[u8], then: &[u8], title: &str) -> Result<Vec<u8>, String> {
    portable::joined(first, then, title)
        .ok_or_else(|| "The two PDFs couldn’t be put together.".into())
}

#[cfg(mac)]
mod mac {
    use objc2::msg_send;
    use objc2::rc::{Allocated, Retained};
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2_foundation::{ns_string, NSBundle, NSData, NSMutableDictionary, NSString};

    pub unsafe fn joined(first: &[u8], then: &[u8], title: &str) -> Option<Vec<u8>> {
        // Loaded on first use: starting the app doesn't need it.
        let kit =
            NSBundle::bundleWithPath(ns_string!("/System/Library/Frameworks/PDFKit.framework"));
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
}

#[cfg(not(mac))]
mod portable {
    use lopdf::{Dictionary, Document, Object, ObjectId};

    /// What a page may leave to the list of pages it is in. In another list it has to say them itself.
    const HANDED_DOWN: [&[u8]; 4] = [b"Resources", b"MediaBox", b"CropBox", b"Rotate"];

    pub fn joined(first: &[u8], then: &[u8], title: &str) -> Option<Vec<u8>> {
        let mut whole = Document::load_mem(first).ok()?;
        let mut rest = Document::load_mem(then).ok()?;
        // A locked one is in a code that the other isn't.
        if whole.is_encrypted() || rest.is_encrypted() {
            return None;
        }
        let list = whole
            .catalog()
            .ok()?
            .get(b"Pages")
            .ok()?
            .as_reference()
            .ok()?;
        if whole.page_iter().next().is_none() {
            return None;
        }
        // No two things may have the same number.
        rest.renumber_objects_with(whole.max_id + 1);
        let pages: Vec<ObjectId> = rest.page_iter().collect();
        if pages.is_empty() {
            return None;
        }
        for &page in &pages {
            let own = handed_down(&rest, page);
            let dict = rest.get_dictionary_mut(page).ok()?;
            for (key, value) in own {
                dict.set(key, value);
            }
            dict.set("Parent", list);
        }
        whole.max_id = whole.max_id.max(rest.max_id);
        // Everything comes along: the fonts, the pictures, what the links point to.
        whole.objects.append(&mut rest.objects);
        let list = whole.get_dictionary_mut(list).ok()?;
        let count = list.get(b"Count").ok()?.as_i64().ok()?;
        list.set("Count", count + pages.len() as i64);
        let kids = list.get_mut(b"Kids").ok()?.as_array_mut().ok()?;
        kids.extend(pages.into_iter().map(Object::Reference));
        name(&mut whole, title);
        // The second one's own list of pages, and what else nothing points to any more.
        whole.prune_objects();
        let mut out = Vec::new();
        whole.save_to(&mut out).ok()?;
        Some(out)
    }

    /// What this page takes from the lists above it, the nearest first.
    fn handed_down(doc: &Document, page: ObjectId) -> Vec<(&'static [u8], Object)> {
        let mut found: Vec<(&'static [u8], Object)> = Vec::new();
        let mut at = Some(page);
        // A list that is in itself would never end.
        for _ in 0..64 {
            let Some(dict) = at.and_then(|id| doc.get_dictionary(id).ok()) else {
                break;
            };
            for key in HANDED_DOWN {
                if found.iter().all(|(k, _)| *k != key) {
                    if let Ok(value) = dict.get(key) {
                        found.push((key, value.clone()));
                    }
                }
            }
            at = dict.get(b"Parent").and_then(Object::as_reference).ok();
        }
        found
    }

    /// Who wrote it is known from the first; what it is has changed.
    fn name(doc: &mut Document, title: &str) {
        let title = lopdf::text_string(title);
        let about = match doc.trailer.get(b"Info") {
            Ok(Object::Reference(id)) => Some(*id),
            _ => None,
        };
        match about.and_then(|id| doc.get_dictionary_mut(id).ok()) {
            Some(about) => about.set("Title", title),
            None => {
                let mut about = Dictionary::new();
                about.set("Title", title);
                let id = doc.add_object(about);
                doc.trailer.set("Info", id);
            }
        }
        // That one would still give the old name, and some readers believe it over the other.
        if let Ok(catalog) = doc.catalog_mut() {
            catalog.remove(b"Metadata");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[cfg(mac)]
    use objc2::msg_send;
    #[cfg(mac)]
    use objc2::rc::{Allocated, Retained};
    #[cfg(mac)]
    use objc2::runtime::{AnyClass, AnyObject};
    #[cfg(mac)]
    use objc2_foundation::{ns_string, NSData, NSString};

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

    #[cfg(mac)]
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

    #[cfg(not(mac))]
    #[test]
    fn the_letter_comes_first_and_both_keep_their_text_and_links() {
        use lopdf::{Document, Object};
        let whole = join(
            &pdf("Dear Dana"),
            &pdf("Experience"),
            "Luca Moretti Cover Letter and Resume – 2026",
        )
        .unwrap();
        let doc = Document::load_mem(&whole).unwrap();
        let pages = doc.get_pages();
        assert_eq!(pages.len(), 2);
        for (n, said) in [(1, "Dear Dana"), (2, "Experience")] {
            let page = pages[&n];
            let drawn = String::from_utf8(doc.get_page_content(page)).unwrap();
            assert!(drawn.contains(&format!("({said}) Tj")), "{drawn}");
            assert_eq!(doc.get_page_fonts(page).unwrap().len(), 1);
            assert_eq!(doc.get_page_annotations(page).unwrap().len(), 1);
        }
        let about = match doc.trailer.get(b"Info").unwrap() {
            Object::Reference(id) => doc.get_dictionary(*id).unwrap(),
            _ => panic!("no Info"),
        };
        let said = |key: &[u8]| lopdf::decode_text_string(about.get(key).unwrap()).unwrap();
        assert_eq!(
            said(b"Title"),
            "Luca Moretti Cover Letter and Resume – 2026"
        );
        assert_eq!(said(b"Author"), "Luca Moretti");
        // Joined once more, it is three pages: what comes out can go in again.
        let three = join(&whole, &pdf("Thanks"), "x").unwrap();
        assert_eq!(Document::load_mem(&three).unwrap().get_pages().len(), 3);
    }

    #[test]
    fn what_is_no_pdf_is_an_error() {
        assert!(join(b"nothing", &pdf("x"), "").is_err());
        assert!(join(&pdf("x"), b"nothing", "").is_err());
    }
}
