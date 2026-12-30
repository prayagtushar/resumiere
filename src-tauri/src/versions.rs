//! Earlier versions of each document, kept in the app's own data folder (never
//! beside the file). Saves within a few minutes of each other share a version,
//! so an evening of autosaves is a handful of entries, not hundreds.

use crate::files::Granted;
use crate::paths;
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, Runtime, State};

/// A version keeps taking new saves for this long, then the next save starts another.
const WINDOW_MS: u64 = 10 * 60 * 1000;
const KEEP: usize = 100;
/// History of a file that is gone is dropped after this long.
const FORGET: Duration = Duration::from_secs(90 * 24 * 3600);

#[derive(Serialize, Debug, PartialEq)]
pub struct Version {
    /// When the version was started, in ms; also its file name.
    id: String,
    /// When it was last saved into, in ms.
    at: u64,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn mtime_ms(p: &Path) -> u64 {
    std::fs::metadata(p)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// FNV-1a: the folder name has to stay the same across app and Rust versions.
pub fn key(name: &str) -> String {
    let h = name.bytes().fold(0xcbf2_9ce4_8422_2325_u64, |h, b| {
        (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3)
    });
    format!("{h:016x}")
}

/// Which document the versions in a folder are of.
fn noted(dir: &Path) -> Option<PathBuf> {
    let text = std::fs::read_to_string(dir.join("path")).ok()?;
    (!text.is_empty()).then(|| text.into())
}

fn note(dir: &Path, doc: &Path) -> std::io::Result<()> {
    if noted(dir).as_deref() == Some(doc) {
        return Ok(());
    }
    crate::files::write_whole(&dir.join("path"), doc.to_string_lossy().as_bytes())
}

/// Deleted or moved away. One on a drive that isn't connected may be as it was, and so may one that can't be looked at.
fn is_gone(doc: &Path) -> bool {
    let there = |p: &Path| p.try_exists().unwrap_or(true);
    #[cfg(not(windows))]
    let drive = {
        let mut from_top = doc.ancestors().collect::<Vec<_>>().into_iter().rev();
        // "/Volumes/USB", "~/Library/CloudStorage/Dropbox", or iCloud Drive
        let drives = |d: &Path| {
            d == Path::new("/Volumes")
                || d.ends_with("Library/CloudStorage")
                || d.ends_with("Library/Mobile Documents")
        };
        from_top.find(|p| p.parent().is_some_and(drives))
    };
    // "E:\\", or a folder shared by another computer: where the path starts.
    #[cfg(windows)]
    let drive = doc.ancestors().last();
    !there(doc) && drive.map_or(true, there)
}

/// Oldest first.
fn ids_in(dir: &Path) -> Vec<u64> {
    let mut ids: Vec<u64> = std::fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| e.file_name().to_str()?.parse().ok())
        .collect();
    ids.sort_unstable();
    ids
}

struct Store(PathBuf);

impl Store {
    fn dir(&self, doc: &Path) -> PathBuf {
        // Windows writes one file's name with either slash. Its versions are kept under one of them.
        #[cfg(windows)]
        return self.0.join(key(&doc.to_string_lossy().replace('\\', "/")));
        #[cfg(not(windows))]
        self.0.join(key(&doc.to_string_lossy()))
    }

    fn ids(&self, doc: &Path) -> Vec<u64> {
        ids_in(&self.dir(doc))
    }

    fn write(&self, doc: &Path, id: u64, content: &[u8]) -> std::io::Result<()> {
        let dir = self.dir(doc);
        std::fs::create_dir_all(&dir)?;
        // For nobody else on this computer. On Windows the folder it lies in is the user's own already.
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700))?;
        }
        note(&dir, doc)?;
        crate::files::write_whole(&dir.join(id.to_string()), content)
    }

    /// Records a save. `before` is what the file held until now. When that is not
    /// the newest version (the first save, or another Mac wrote the file), it is
    /// kept too: nothing a save replaces is ever out of reach. `fresh` starts a
    /// new version however recent the last one is, for a save that puts an
    /// earlier version back.
    fn keep(
        &self,
        doc: &Path,
        before: Option<(u64, Vec<u8>)>,
        content: &[u8],
        fresh: bool,
        now: u64,
    ) -> std::io::Result<()> {
        let mut ids = self.ids(doc);
        let holds = |id: u64, text: &[u8]| {
            std::fs::read(self.dir(doc).join(id.to_string())).is_ok_and(|c| c == text)
        };
        let mut apart = fresh || ids.is_empty();
        if let Some((at, old)) = before.filter(|(_, old)| old != content) {
            let newest = ids.last().copied();
            if !newest.is_some_and(|id| holds(id, &old)) {
                let id = newest.map_or(at.min(now.saturating_sub(WINDOW_MS + 1)), |n| {
                    at.min(now.saturating_sub(1)).max(n + 1)
                });
                self.write(doc, id, &old)?;
                // Dated when it was written, not when it was copied here.
                if let Ok(f) = std::fs::File::options()
                    .write(true)
                    .open(self.dir(doc).join(id.to_string()))
                {
                    let _ = f.set_modified(UNIX_EPOCH + Duration::from_millis(at));
                }
                ids.push(id);
                apart = true;
            }
        }
        if let Some(&last) = ids.last() {
            if holds(last, content) {
                return Ok(());
            }
            // The clock may have gone back; never write below the newest version.
            if now < last.saturating_add(WINDOW_MS) && ids.len() > 1 && !apart {
                return self.write(doc, last, content);
            }
        }
        let id = ids.last().map_or(now, |&l| now.max(l + 1));
        self.write(doc, id, content)?;
        ids.push(id);
        for old in ids.iter().take(ids.len().saturating_sub(KEEP)) {
            let _ = std::fs::remove_file(self.dir(doc).join(old.to_string()));
        }
        Ok(())
    }

    fn list(&self, doc: &Path) -> Vec<Version> {
        let dir = self.dir(doc);
        self.ids(doc)
            .into_iter()
            .rev()
            .map(|id| Version {
                id: id.to_string(),
                at: mtime_ms(&dir.join(id.to_string())),
            })
            .collect()
    }

    fn read(&self, doc: &Path, id: &str) -> Result<String, String> {
        if id.is_empty() || !id.bytes().all(|b| b.is_ascii_digit()) {
            return Err("Unknown version.".into());
        }
        // An old LaTeX file isn't always UTF-8.
        std::fs::read(self.dir(doc).join(id))
            .map(|b| crate::files::decode(&b))
            .map_err(|_| "That version is no longer available.".into())
    }

    /// Follows a file, or everything in a folder, to its new place.
    fn moved(&self, from: &Path, to: &Path) {
        // Renamed to the name it had: there is nothing to follow, only to lose.
        if from == to {
            return;
        }
        for d in std::fs::read_dir(&self.0).into_iter().flatten().flatten() {
            let Some(p) = noted(&d.path()) else {
                continue;
            };
            let Ok(rest) = p.strip_prefix(from) else {
                continue;
            };
            let new = if rest.as_os_str().is_empty() {
                to.to_path_buf()
            } else {
                to.join(rest)
            };
            let dir = self.dir(&new);
            // Left over from another file that used to have this name.
            let _ = std::fs::remove_dir_all(&dir);
            if std::fs::rename(d.path(), &dir).is_ok() {
                let _ = note(&dir, &new);
            }
        }
    }

    /// Up to version 1.2.0 a file could have two histories, under two forms of its name (see `files::one_name`).
    /// They become one, under the name it goes by now.
    fn bring_together(&self, name: impl Fn(&Path) -> PathBuf) {
        for d in std::fs::read_dir(&self.0).into_iter().flatten().flatten() {
            let from = d.path();
            let Some(old) = noted(&from) else { continue };
            let new = name(&old);
            let to = self.dir(&new);
            if new == old || std::fs::create_dir_all(&to).is_err() || note(&to, &new).is_err() {
                continue;
            }
            for id in ids_in(&from) {
                let free = (id..).map(|n| to.join(n.to_string())).find(|p| !p.exists());
                let _ = free.map(|p| std::fs::rename(from.join(id.to_string()), p));
            }
            if ids_in(&from).is_empty() {
                let _ = std::fs::remove_dir_all(from);
            }
        }
    }

    fn prune(&self) {
        for d in std::fs::read_dir(&self.0).into_iter().flatten().flatten() {
            let gone = noted(&d.path()).map_or(true, |p| is_gone(&p));
            let old = d
                .metadata()
                .and_then(|m| m.modified())
                .ok()
                .and_then(|t| t.elapsed().ok())
                .is_some_and(|age| age > FORGET);
            if gone && old {
                let _ = std::fs::remove_dir_all(d.path());
            }
        }
    }
}

fn store<R: Runtime>(app: &AppHandle<R>) -> Store {
    Store(paths::data(app).join("versions"))
}

/// What the file holds now, read before a save replaces it.
pub fn before(path: &Path) -> Option<(u64, Vec<u8>)> {
    std::fs::read(path).ok().map(|c| (mtime_ms(path), c))
}

/// Never fails a save: losing a history entry is better than losing the edit.
pub fn keep<R: Runtime>(
    app: &AppHandle<R>,
    path: &Path,
    before: Option<(u64, Vec<u8>)>,
    content: &str,
    fresh: bool,
) {
    if let Err(e) = store(app).keep(path, before, content.as_bytes(), fresh, now_ms()) {
        eprintln!("could not keep a version of {}: {e}", path.display());
    }
}

pub fn moved<R: Runtime>(app: &AppHandle<R>, from: &Path, to: &Path) {
    store(app).moved(from, to);
}

/// Once at every start.
pub fn tidy<R: Runtime>(app: &AppHandle<R>) {
    let folder = crate::workspace::folder(app);
    let store = store(app);
    store.bring_together(|p| crate::files::one_name(folder.as_deref(), p));
    store.prune();
}

#[tauri::command]
pub async fn list_versions<R: Runtime>(
    app: AppHandle<R>,
    granted: State<'_, Granted>,
    path: String,
) -> Result<Vec<Version>, String> {
    granted.check(Path::new(&path))?;
    Ok(store(&app).list(Path::new(&path)))
}

#[tauri::command]
pub async fn read_version<R: Runtime>(
    app: AppHandle<R>,
    path: String,
    id: String,
) -> Result<String, String> {
    app.state::<Granted>().check(Path::new(&path))?;
    store(&app).read(Path::new(&path), &id)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(name: &str) -> Store {
        let d = crate::test_dir().join(format!("rb-versions-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        Store(d)
    }
    fn texts(s: &Store, doc: &Path) -> Vec<String> {
        s.list(doc)
            .iter()
            .map(|v| s.read(doc, &v.id).unwrap())
            .collect()
    }
    const MIN: u64 = 60_000;

    #[test]
    fn keeps_what_was_there_and_groups_quick_saves() {
        let s = tmp("group");
        let doc = Path::new("/r/a.resume");
        let t = 1_000 * MIN;
        s.keep(doc, Some((t - MIN, b"opened".to_vec())), b"one", false, t)
            .unwrap();
        s.keep(doc, None, b"two", false, t + MIN).unwrap();
        s.keep(doc, None, b"two", false, t + 30 * MIN).unwrap();
        assert_eq!(texts(&s, doc), ["two", "opened"]);
        assert_eq!(s.list(doc)[1].at, t - MIN);
        s.keep(doc, None, b"three", false, t + 30 * MIN).unwrap();
        assert_eq!(texts(&s, doc), ["three", "two", "opened"]);
    }

    #[test]
    fn an_old_file_that_is_not_utf8_can_be_read_again() {
        let s = tmp("latin1");
        let doc = Path::new("/r/cv.tex");
        s.keep(
            doc,
            Some((MIN, b"R\xe9sum\xe9".to_vec())),
            "Résumé".as_bytes(),
            false,
            90 * MIN,
        )
        .unwrap();
        assert_eq!(texts(&s, doc), ["Résumé", "Résumé"]);
    }

    #[test]
    fn a_new_file_keeps_its_first_version_apart() {
        let s = tmp("new");
        let doc = Path::new("/r/new.resume");
        s.keep(doc, None, b"first", false, 100 * MIN).unwrap();
        s.keep(doc, None, b"second", false, 101 * MIN).unwrap();
        s.keep(doc, None, b"third", false, 102 * MIN).unwrap();
        assert_eq!(texts(&s, doc), ["third", "first"]);
    }

    #[test]
    fn putting_an_earlier_version_back_keeps_what_it_replaces() {
        let s = tmp("restore");
        let doc = Path::new("/r/a.resume");
        let t = 1_000 * MIN;
        let was = |text: &str, at: u64| Some((at, text.as_bytes().to_vec()));
        s.keep(doc, was("monday", t - 60 * MIN), b"today", false, t)
            .unwrap();
        s.keep(doc, was("today", t), b"today, longer", false, t + MIN)
            .unwrap();
        // Two minutes after the last save, which alone would write over it.
        s.keep(
            doc,
            was("today, longer", t + MIN),
            b"monday",
            true,
            t + 3 * MIN,
        )
        .unwrap();
        assert_eq!(texts(&s, doc), ["monday", "today, longer", "monday"]);
        // Editing goes on in the version the restore started.
        s.keep(
            doc,
            was("monday", t + 3 * MIN),
            b"monday!",
            false,
            t + 4 * MIN,
        )
        .unwrap();
        assert_eq!(texts(&s, doc), ["monday!", "today, longer", "monday"]);
    }

    #[test]
    fn keeps_what_another_mac_wrote_before_saving_over_it() {
        let s = tmp("outside");
        let doc = Path::new("/r/a.resume");
        let t = 1_000 * MIN;
        let was = |text: &str, at: u64| Some((at, text.as_bytes().to_vec()));
        s.keep(doc, was("opened", t - MIN), b"mine", false, t)
            .unwrap();
        s.keep(doc, was("theirs", t + MIN), b"mine, on", false, t + 2 * MIN)
            .unwrap();
        assert_eq!(texts(&s, doc), ["mine, on", "theirs", "mine", "opened"]);
        assert_eq!(s.list(doc)[1].at, t + MIN);
        // The ordinary saves after it still share a version.
        s.keep(
            doc,
            was("mine, on", t + 2 * MIN),
            b"mine, on!",
            false,
            t + 3 * MIN,
        )
        .unwrap();
        assert_eq!(texts(&s, doc), ["mine, on!", "theirs", "mine", "opened"]);
    }

    #[test]
    fn caps_how_many_and_survives_a_clock_going_back() {
        let s = tmp("cap");
        let doc = Path::new("/r/a.resume");
        for i in 0..120u64 {
            s.keep(
                doc,
                None,
                format!("v{i}").as_bytes(),
                false,
                (1000 + i * 11) * MIN,
            )
            .unwrap();
        }
        assert_eq!(s.list(doc).len(), KEEP);
        s.keep(doc, None, b"back", false, MIN).unwrap();
        assert_eq!(texts(&s, doc)[0], "back");
    }

    #[test]
    fn follows_renames_of_files_and_folders() {
        let s = tmp("move");
        let (a, b) = (Path::new("/r/jobs/a.resume"), Path::new("/r/jobs2.resume"));
        s.keep(a, None, b"a", false, 100 * MIN).unwrap();
        s.keep(b, None, b"b", false, 100 * MIN).unwrap();
        s.moved(Path::new("/r/jobs"), Path::new("/r/old/work"));
        assert_eq!(texts(&s, Path::new("/r/old/work/a.resume")), ["a"]);
        assert!(s.list(a).is_empty());
        assert_eq!(texts(&s, b), ["b"]);
        // Renamed to the very name it has.
        s.moved(b, b);
        assert_eq!(texts(&s, b), ["b"]);
    }

    #[cfg(not(windows))]
    #[test]
    fn a_drive_that_is_not_connected_keeps_its_history() {
        let s = tmp("drives");
        let dropbox = s.0.join("home/Library/CloudStorage/Dropbox");
        std::fs::create_dir_all(&dropbox).unwrap();
        let (here, unplugged) = (dropbox.join("a.resume"), "/Volumes/rb-not-there/b.resume");
        std::fs::write(&here, "").unwrap();
        let signed_out = dropbox.with_file_name("Drive").join("c.resume");
        let stay = [&here, Path::new(unplugged), &signed_out];
        let go = [
            &dropbox.join("gone.resume"),
            Path::new("/Users/rb-nobody/d.resume"),
        ];
        for doc in stay.iter().chain(&go) {
            s.write(doc, 1, b"x").unwrap();
            let year = Duration::from_secs(365 * 24 * 3600);
            let dir = std::fs::File::open(s.dir(doc)).unwrap();
            dir.set_modified(SystemTime::now() - year).unwrap();
        }
        s.prune();
        for doc in stay {
            assert_eq!(texts(&s, doc), ["x"], "{}", doc.display());
        }
        for doc in go {
            assert!(!s.dir(doc).exists(), "{}", doc.display());
        }
        let _ = std::fs::remove_dir_all(&s.0);
    }

    #[test]
    fn two_histories_of_one_file_become_one() {
        let s = tmp("together");
        let (one, two) = (Path::new("/r/Café.tex"), Path::new("/r/Cafe\u{301}.tex"));
        let other = Path::new("/r/b.tex");
        for (doc, id, text) in [
            (one, 5, "a"),
            (one, 9, "c"),
            (two, 5, "b"),
            (two, 12, "d"),
            (other, 7, "o"),
        ] {
            s.write(doc, id, text.as_bytes()).unwrap();
        }
        for _ in 0..2 {
            s.bring_together(|p| if p == two { one.into() } else { p.into() });
            assert_eq!(texts(&s, one), ["d", "c", "b", "a"]);
            assert_eq!(texts(&s, other), ["o"]);
            assert!(!s.dir(two).exists());
        }
        let _ = std::fs::remove_dir_all(&s.0);
    }

    #[test]
    fn refuses_ids_that_are_not_versions() {
        let s = tmp("ids");
        for id in ["", "path", "../x", "1/2"] {
            assert!(s.read(Path::new("/r/a.resume"), id).is_err());
        }
    }
}
