//! Pages drawn before, each with the text it was drawn from. One that comes up again shows at once: a
//! design already seen in small, an edit taken back, and, from disk, a resume opened another day.

use crate::diagnostics::Diagnostic;
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime};

#[derive(Debug, Default, PartialEq)]
pub struct Page {
    pub source: String,
    pub pdf: Vec<u8>,
    /// The SyncTeX map, packed as the engine left it.
    pub synctex: Vec<u8>,
    pub diagnostics: Vec<Diagnostic>,
}

const AT_HAND: usize = 40;

/// The latest pages, whichever document they were for.
#[derive(Default)]
pub struct AtHand(Mutex<VecDeque<Arc<Page>>>);

impl AtHand {
    pub fn find(&self, source: &str) -> Option<Arc<Page>> {
        let pages = self.0.lock().unwrap();
        pages.iter().rev().find(|p| p.source == source).cloned()
    }

    pub fn add(&self, page: Arc<Page>) {
        let mut pages = self.0.lock().unwrap();
        pages.retain(|p| p.source != page.source);
        pages.push_back(page);
        if pages.len() > AT_HAND {
            pages.pop_front();
        }
    }
}

const ON_DISK: usize = 60;
/// Dropped when it hasn't been looked at for this long.
const FORGET: Duration = Duration::from_secs(60 * 24 * 3600);

/// The first line of a file. The PDF and the map come after it.
#[derive(Serialize, Deserialize)]
struct Head {
    stamp: String,
    source: String,
    pdf: usize,
    warnings: Vec<(Option<String>, Option<u32>, String)>,
}

/// The pages kept on disk. `stamp` is what they depend on besides their text; under another one they don't count.
pub struct OnDisk {
    dir: PathBuf,
    stamp: String,
}

impl OnDisk {
    pub fn new(dir: PathBuf, fonts: &Path) -> Self {
        let changed = std::fs::metadata(fonts)
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
            .unwrap_or_default();
        let stamp = format!("{} {}", env!("CARGO_PKG_VERSION"), changed.as_millis());
        Self { dir, stamp }
    }

    fn file(&self, source: &str) -> PathBuf {
        self.dir.join(crate::versions::key(source))
    }

    pub fn find(&self, source: &str) -> Option<Page> {
        let bytes = std::fs::read(self.file(source)).ok()?;
        let end = bytes.iter().position(|b| *b == b'\n')?;
        let head: Head = serde_json::from_slice(&bytes[..end]).ok()?;
        let rest = &bytes[end + 1..];
        if head.stamp != self.stamp || head.source != source || rest.len() < head.pdf {
            return None;
        }
        let (pdf, synctex) = rest.split_at(head.pdf);
        Some(Page {
            source: head.source,
            pdf: pdf.to_vec(),
            synctex: synctex.to_vec(),
            diagnostics: head
                .warnings
                .into_iter()
                .map(|(file, line, message)| Diagnostic {
                    severity: "warning",
                    file,
                    line,
                    message,
                })
                .collect(),
        })
    }

    pub fn keep(&self, page: &Page) -> std::io::Result<()> {
        use std::os::unix::fs::PermissionsExt;
        let head = Head {
            stamp: self.stamp.clone(),
            source: page.source.clone(),
            pdf: page.pdf.len(),
            warnings: page
                .diagnostics
                .iter()
                .map(|d| (d.file.clone(), d.line, d.message.clone()))
                .collect(),
        };
        let mut bytes = serde_json::to_vec(&head)?;
        bytes.push(b'\n');
        bytes.extend_from_slice(&page.pdf);
        bytes.extend_from_slice(&page.synctex);
        std::fs::create_dir_all(&self.dir)?;
        std::fs::set_permissions(&self.dir, std::fs::Permissions::from_mode(0o700))?;
        let path = self.file(&page.source);
        let part = path.with_extension("part");
        std::fs::write(&part, bytes)?;
        std::fs::rename(part, path)
    }
}

/// Leaves the latest ones.
pub fn prune(dir: &Path) {
    let mut files: Vec<(SystemTime, PathBuf)> = std::fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| Some((e.metadata().ok()?.modified().ok()?, e.path())))
        .collect();
    files.sort_by_key(|f| std::cmp::Reverse(f.0));
    for (i, (at, path)) in files.iter().enumerate() {
        if i >= ON_DISK || at.elapsed().unwrap_or_default() > FORGET {
            let _ = std::fs::remove_file(path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn page(source: &str) -> Page {
        Page {
            source: source.into(),
            pdf: b"%PDF-1.5\n\n\x00\xff".to_vec(),
            synctex: vec![31, 139, 10],
            diagnostics: vec![Diagnostic {
                severity: "warning",
                file: None,
                line: Some(12),
                message: "Text runs into the margin".into(),
            }],
        }
    }

    #[test]
    fn a_page_comes_back_for_the_same_text_only() {
        let dir = std::env::temp_dir().join(format!("rb-drawn-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let fonts = dir.join("fonts");
        std::fs::create_dir_all(&fonts).unwrap();
        let kept = dir.join("kept");
        let disk = OnDisk::new(kept.clone(), &fonts);
        assert!(disk.find("a\nb").is_none());
        disk.keep(&page("a\nb")).unwrap();
        assert_eq!(disk.find("a\nb"), Some(page("a\nb")));
        assert!(disk.find("a\nc").is_none());

        // Another font folder, or a file cut short, is no page.
        let other = OnDisk {
            dir: kept.clone(),
            stamp: "0.9 1".into(),
        };
        assert!(other.find("a\nb").is_none());
        let file = disk.file("a\nb");
        let whole = std::fs::read(&file).unwrap();
        std::fs::write(&file, &whole[..whole.len() - 8]).unwrap();
        assert!(disk.find("a\nb").is_none());
        std::fs::write(&file, b"{}").unwrap();
        assert!(disk.find("a\nb").is_none());

        for i in 0..ON_DISK + 5 {
            disk.keep(&page(&i.to_string())).unwrap();
        }
        prune(&kept);
        assert_eq!(std::fs::read_dir(&kept).unwrap().count(), ON_DISK);
        assert!(disk.find(&(ON_DISK + 4).to_string()).is_some());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn the_latest_stay_at_hand() {
        let at_hand = AtHand::default();
        for i in 0..AT_HAND + 1 {
            at_hand.add(Arc::new(page(&i.to_string())));
        }
        assert!(at_hand.find("0").is_none());
        assert_eq!(at_hand.find("1").unwrap().source, "1");
        at_hand.add(Arc::new(page("1")));
        at_hand.add(Arc::new(page("new")));
        assert!(at_hand.find("1").is_some() && at_hand.find("2").is_none());
    }
}
