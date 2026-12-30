//! Deleting: things go to the Mac's Trash, or to the Recycle Bin on Windows, and can be taken back from the app
//! for as long as it runs.

use crate::workspace::{copy_tree, Budget, Ws};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Runtime};

/// Where the copies are that things are put back from.
pub fn aside<R: Runtime>(app: &AppHandle<R>) -> PathBuf {
    crate::paths::data(app).join("trashed")
}

/// What went to the Trash since the app was started, and where it is there.
static THERE: Mutex<Vec<(String, PathBuf)>> = Mutex::new(Vec::new());

/// Says where it is now. (Having Finder do this would make macOS ask whether the app may control Finder.)
#[cfg(mac)]
fn throw(p: &Path) -> Result<PathBuf, String> {
    use objc2_foundation::{NSFileManager, NSString, NSURL};
    let url = NSURL::fileURLWithPath(&NSString::from_str(&p.to_string_lossy()));
    let mut there = None;
    NSFileManager::defaultManager()
        .trashItemAtURL_resultingItemURL_error(&url, Some(&mut there))
        .map_err(|e| format!("Could not move to Trash: {}", e.localizedDescription()))?;
    Ok(there
        .and_then(|u| u.path())
        .map(|p| PathBuf::from(p.to_string()))
        .unwrap_or_default())
}

/// Where it is now isn't told here. It is put back from the copy, and the one in the bin stays there.
#[cfg(not(mac))]
fn throw(p: &Path) -> Result<PathBuf, String> {
    #[allow(unused_mut)]
    let mut bin = trash::TrashContext::default();
    // Not by way of Finder, which macOS would ask about.
    #[cfg(target_os = "macos")]
    trash::macos::TrashContextExtMacos::set_delete_method(
        &mut bin,
        trash::macos::DeleteMethod::NsFileManager,
    );
    bin.delete(p)
        .map_err(|e| format!("Could not move to the {BIN}: {e}"))?;
    Ok(PathBuf::new())
}

#[cfg(windows)]
const BIN: &str = "Recycle Bin";
#[cfg(not(windows))]
const BIN: &str = "Trash";

/// Moves something of the folder to the Trash. The answer is what to ask for to get it back;
/// none if it was too large to keep a copy of.
pub fn remove(w: &Ws, rel: &str, aside: &Path) -> Result<Option<String>, String> {
    remove_with(w, rel, aside, throw)
}

fn remove_with(
    w: &Ws,
    rel: &str,
    aside: &Path,
    throw: impl Fn(&Path) -> Result<PathBuf, String>,
) -> Result<Option<String>, String> {
    static COUNT: AtomicU32 = AtomicU32::new(0);
    let p = w.resolve(rel)?;
    if p == w.root {
        return Err("The folder itself can't be deleted here.".into());
    }
    let id = COUNT.fetch_add(1, Ordering::Relaxed).to_string();
    let copy = aside.join(&id);
    let _ = std::fs::remove_dir_all(&copy);
    let kept = std::fs::create_dir_all(&copy).is_ok()
        && copy_tree(&p, &copy.join("it"), &mut Budget::default()).is_ok()
        && copy.join("it").exists();
    let there = throw(&p);
    if there.is_err() || !kept {
        let _ = std::fs::remove_dir_all(&copy);
    }
    let there = there?;
    if !kept {
        return Ok(None);
    }
    THERE.lock().unwrap().push((id.clone(), there));
    Ok(Some(id))
}

/// Puts it back where it was. Another by that name may be there by now, so the answer says where it is.
pub fn put_back(w: &Ws, rel: &str, id: &str, aside: &Path) -> Result<String, String> {
    let gone = format!("That can’t be put back any more. It is in the {BIN}.");
    let gone = || gone.clone();
    if !crate::paths::safe_component(id) || !aside.join(id).is_dir() {
        return Err(gone());
    }
    let to = w.resolve(rel)?;
    let dir = to.parent().ok_or_else(gone)?;
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let to = if to.exists() {
        w.free_name(dir, &to, "")
    } else {
        to
    };
    let there = {
        let mut all = THERE.lock().unwrap();
        let at = all.iter().position(|(i, _)| i == id);
        at.map(|i| all.swap_remove(i).1)
    };
    // Out of the Trash again. Most Macs don't let an app reach in there; then it is the copy.
    if !there.is_some_and(|t| t.is_absolute() && std::fs::rename(t, &to).is_ok()) {
        let copy = aside.join(id).join("it");
        std::fs::rename(&copy, &to)
            .or_else(|_| copy_tree(&copy, &to, &mut Budget::default()))
            .map_err(|_| gone())?;
    }
    let _ = std::fs::remove_dir_all(aside.join(id));
    Ok(w.rel(&to))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn puts_back_what_was_deleted() {
        let d = crate::test_dir().join(format!("rb-trash-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join("folder")).unwrap();
        let d = std::fs::canonicalize(d).unwrap();
        let (w, aside, bin) = (Ws::new(d.join("folder")), d.join("aside"), d.join("bin"));
        std::fs::create_dir_all(&bin).unwrap();
        let away = |p: &Path| {
            let to = bin.join(p.file_name().unwrap());
            std::fs::rename(p, &to).map_err(|e| e.to_string())?;
            Ok(to)
        };
        // The Trash can't be reached into.
        let shut = |p: &Path| away(p).map(|_| PathBuf::from("/nowhere/at/all"));

        let dir = w.create_folder("", "Applications").unwrap();
        let a = w.create_file(&dir, "Harbor", "resume", "one").unwrap();
        for throw in [&away as &dyn Fn(&Path) -> Result<PathBuf, String>, &shut] {
            let id = remove_with(&w, &a, &aside, throw).unwrap().unwrap();
            assert!(!w.resolve(&a).unwrap().exists());
            assert_eq!(put_back(&w, &a, &id, &aside).unwrap(), a);
            assert_eq!(std::fs::read(w.resolve(&a).unwrap()).unwrap(), b"one");
            assert!(put_back(&w, &a, &id, &aside).is_err(), "only once");
        }

        // A whole folder, and one of its files while the folder is gone.
        let one = remove_with(&w, &a, &aside, shut).unwrap().unwrap();
        let all = remove_with(&w, &dir, &aside, shut).unwrap().unwrap();
        assert_eq!(put_back(&w, &a, &one, &aside).unwrap(), a);
        assert_eq!(
            put_back(&w, &dir, &all, &aside).unwrap(),
            format!("{dir} 2")
        );

        assert!(remove_with(&w, "", &aside, away).is_err());
        assert!(put_back(&w, &a, "../folder", &aside).is_err());
        assert!(remove_with(&w, &a, &aside, |_| Err("no Trash there".into())).is_err());
        assert!(w.resolve(&a).unwrap().exists());
        let _ = std::fs::remove_dir_all(&d);
    }
}
