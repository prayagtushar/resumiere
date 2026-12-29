//! The PDF beside a resume is written again after every change. This tells such a PDF from one that is somebody's own, or
//! that was signed or marked up since: the second of the two identifiers every PDF has is a sum of all the rest of it.

use regex::bytes::Regex;
use std::ops::Range;
use std::sync::LazyLock;

static IDS: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"/ID\s*\[\s*<[0-9A-Fa-f]{32}>\s*<([0-9A-Fa-f]{32})>\s*\]").unwrap()
});

/// Where the second identifier stands. After an incremental update, the last one counts.
fn place(pdf: &[u8]) -> Option<Range<usize>> {
    IDS.captures_iter(pdf)
        .last()
        .map(|c| c.get(1).unwrap().range())
}

/// FNV-1a, 128 bits: a change is to be noticed, not an attack fended off.
fn sum(pdf: &[u8], but: &Range<usize>) -> String {
    let mut h: u128 = 0x6c62272e07bb014262b821756295c58d;
    for b in pdf[..but.start].iter().chain(&pdf[but.end..]) {
        h = (h ^ u128::from(*b)).wrapping_mul(0x0000000001000000000000000000013B);
    }
    format!("{h:032x}")
}

/// The PDF with its sum in it. One without identifiers stays as it is.
pub fn sealed(mut pdf: Vec<u8>) -> Vec<u8> {
    if let Some(at) = place(&pdf) {
        let sum = sum(&pdf, &at);
        pdf[at].copy_from_slice(sum.as_bytes());
    }
    pdf
}

/// Written by this app, and not touched since.
fn is_ours(pdf: &[u8]) -> bool {
    place(pdf).is_some_and(|at| pdf[at.clone()] == *sum(pdf, &at).as_bytes())
}

/// Up to version 1.2.0 they had no sum. Those come straight from the LaTeX engine, with its mark in the first line;
/// what Preview and others save doesn't have that. A signature or a comment from Acrobat leaves the first line and adds
/// to the end, with one more "startxref". This app does that itself, but only once.
fn from_the_engine(pdf: &[u8]) -> bool {
    const END: &[u8] = b"startxref";
    let ends = || pdf.windows(END.len()).filter(|w| *w == END).count();
    pdf.starts_with(b"%PDF-1.5\n%\xe4\xf0") && ends() <= 1 + crate::pdf_text::additions(pdf)
}

/// Whether a new one may take its place. `known`: this app has written a PDF there before.
pub fn may_go(pdf: &[u8], known: bool) -> bool {
    is_ours(pdf) || known && from_the_engine(pdf)
}

#[cfg(test)]
mod tests {
    use super::*;

    const ONE: &[u8] = b"%PDF-1.5\n%\xe4\xf0\n1 0 obj <</ID[<7851d8f56eb4b7b7089625a922f2c891><7851d8f56eb4b7b7089625a922f2c891>]>> stream Dana endstream\nstartxref\n9\n%%EOF\n";

    #[test]
    fn knows_its_own_until_somebody_changes_it() {
        assert!(!is_ours(ONE) && from_the_engine(ONE));
        let ours = sealed(ONE.to_vec());
        assert_eq!(ours.len(), ONE.len());
        assert!(is_ours(&ours));
        assert_eq!(sealed(ours.clone()), ours);
        // The first identifier says which document it is, and stays.
        assert!(String::from_utf8_lossy(&ours).contains("/ID[<7851d8f56eb4b7b7089625a922f2c891><"));
        assert!(may_go(&ours, false) && may_go(ONE, true) && !may_go(ONE, false));
        // Most have an end that this app has added.
        let two = [ONE, b"7 0 obj\n<< /Type /XRef /Size 8 /W [1 4 2] /Index [7 1] /Root 1 0 R /Prev 9 /Length 0 >>\nstream\n\nendstream\nendobj\nstartxref\n9\n%%EOF\n"].concat();
        assert!(may_go(&two, true) && !may_go(&two, false));
        // Signed since: no longer to be replaced, also where this app wrote it.
        for one in [&ours, ONE, &two] {
            let signed = [one, b"9 0 obj <</Sig 1>> endobj\nstartxref\n99\n%%EOF\n"].concat();
            assert!(!may_go(&signed, true) && !may_go(&signed, false));
        }
        let mut other = ours;
        let at = other.windows(4).position(|w| w == b"Dana").unwrap();
        other[at] = b'L';
        assert!(!is_ours(&other));
        assert!(!may_go(b"%PDF-1.4 without any", true) && !may_go(b"%PDF-1.3\n%\xc4\xe5", true));
        assert_eq!(
            sealed(b"%PDF-1.4 without any".to_vec()),
            b"%PDF-1.4 without any"
        );
    }
}
