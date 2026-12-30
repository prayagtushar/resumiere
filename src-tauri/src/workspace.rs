use crate::files::{inside, Granted};
use crate::settings;
use serde::Serialize;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Runtime, State};
use tauri_plugin_dialog::DialogExt;

const SHOWN: [&str; 5] = ["resume", "tex", "pdf", "docx", "doc"];
const MAX_DEPTH: usize = 8;
const MAX_ENTRIES: usize = 5000;

const MAX_VISITS: usize = 200_000;

/// Made by tools for programmers, and never a place for a resume.
const SKIP_DIRS: [&str; 7] = [
    "node_modules",
    "venv",
    "__pycache__",
    "Pods",
    "DerivedData",
    "bower_components",
    "site-packages",
];
/// So are these, but only beside one of the files below. Elsewhere "out" may be what somebody has sent out.
const BUILT_DIRS: [&str; 5] = ["target", "build", "dist", "out", "vendor"];
const BUILT_FROM: [&str; 9] = [
    "package.json",
    "Cargo.toml",
    "go.mod",
    "pom.xml",
    "build.gradle",
    "build.gradle.kts",
    "composer.json",
    "pyproject.toml",
    "CMakeLists.txt",
];

fn skipped(parent: &Path, name: &str) -> bool {
    SKIP_DIRS.contains(&name)
        || BUILT_DIRS.contains(&name) && BUILT_FROM.iter().any(|f| parent.join(f).is_file())
        || name.ends_with(".app") && parent.join(name).join("Contents").is_dir()
}

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Node {
    name: String,

    pub path: String,
    is_dir: bool,

    /// Seconds, with their fraction: two saves can fall in one.
    modified: f64,
    pub children: Vec<Node>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    root: String,
    name: String,
    tree: Vec<Node>,
    /// The folder can't be read.
    missing: bool,
    /// It is there, but closed to the app: the user told macOS not to let it in.
    blocked: bool,
}

/// The folder for the copies made for one job each.
const APPLICATIONS: &str = "Job applications";
#[cfg(not(windows))]
const BAD_NAME: &str = "A name can’t have a slash or a colon in it, start with a dot or be longer than 120 characters.";
#[cfg(windows)]
const BAD_NAME: &str = "A name can’t have any of \\ / : * ? \" < > | in it, start or end with a dot or be longer than 120 characters.";
pub fn valid_name(name: &str) -> bool {
    let n = name.trim();
    // Windows takes fewer characters than a Mac does, and drops a dot at the end without a word.
    let here = !cfg!(windows) || !(n.contains(['*', '?', '"', '<', '>', '|']) || n.ends_with('.'));
    here && !n.is_empty()
        && n.len() <= 120
        && !n.starts_with('.')
        && !n.contains(['/', '\\', ':', '\0'])
        && n != ".."
}

pub struct Ws {
    pub root: PathBuf,
}

impl Ws {
    pub fn new(root: PathBuf) -> Self {
        Self { root }
    }

    pub fn resolve(&self, rel: &str) -> Result<PathBuf, String> {
        let rel = rel.trim_matches('/');
        if rel
            .split('/')
            .any(|c| c.starts_with('.') || (c.is_empty() && !rel.is_empty()))
        {
            return Err("Invalid path.".into());
        }
        // The list names everything with "/". On Windows a "\\" or a drive's colon would be a way around that.
        if cfg!(windows) && rel.contains(['\\', ':']) {
            return Err("Invalid path.".into());
        }
        // Part by part, so the path has the disk's own separators.
        let parts = rel.split('/').filter(|c| !c.is_empty());
        let p = parts.fold(self.root.clone(), |p, c| p.join(c));
        if p != self.root && !inside(&self.root, &p) {
            return Err("That path is outside your folder.".into());
        }

        if let (Ok(real), Ok(root)) = (std::fs::canonicalize(&p), std::fs::canonicalize(&self.root))
        {
            if real != root && !real.starts_with(&root) {
                return Err("That path is outside your folder.".into());
            }
        }
        Ok(p)
    }

    pub fn rel(&self, p: &Path) -> String {
        p.strip_prefix(&self.root)
            .map(|r| r.to_string_lossy().replace('\\', "/"))
            .unwrap_or_default()
    }

    pub fn tree(&self) -> Vec<Node> {
        let mut count = 0;
        let mut visits = 0;
        self.walk(&self.root, 0, &mut count, &mut visits)
    }

    fn walk(&self, dir: &Path, depth: usize, count: &mut usize, visits: &mut usize) -> Vec<Node> {
        let Ok(rd) = std::fs::read_dir(dir) else {
            return vec![];
        };
        let mut out = Vec::new();
        for e in rd.flatten() {
            *visits += 1;
            if *count >= MAX_ENTRIES || *visits >= MAX_VISITS {
                break;
            }
            let name = e.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            let Ok(ft) = e.file_type() else { continue };
            let path = e.path();
            let modified = || {
                e.metadata()
                    .ok()
                    .and_then(|m| m.modified().ok())
                    .and_then(|m| m.duration_since(std::time::UNIX_EPOCH).ok())
                    .map(|d| d.as_secs_f64())
                    .unwrap_or(0.0)
            };
            if ft.is_dir() {
                if skipped(dir, &name) {
                    continue;
                }
                let children = if depth < MAX_DEPTH {
                    self.walk(&path, depth + 1, count, visits)
                } else {
                    vec![]
                };
                let empty = || {
                    std::fs::read_dir(&path)
                        .map(|mut r| {
                            r.all(|e| {
                                e.map(|e| e.file_name().to_string_lossy().starts_with('.'))
                                    .unwrap_or(true)
                            })
                        })
                        .unwrap_or(false)
                };
                if !children.is_empty() || empty() {
                    *count += 1;
                    out.push(Node {
                        name,
                        path: self.rel(&path),
                        is_dir: true,
                        modified: modified(),
                        children,
                    });
                }
            } else if path
                .extension()
                .and_then(|x| x.to_str())
                .map(|x| SHOWN.contains(&x.to_ascii_lowercase().as_str()))
                .unwrap_or(false)
            {
                *count += 1;
                out.push(Node {
                    name,
                    path: self.rel(&path),
                    is_dir: false,
                    modified: modified(),
                    children: vec![],
                });
            }
        }

        // The resumes, then the folders, then what else lies around.
        let rank = |n: &Node| match n.is_dir {
            true => 1,
            false if n.name.ends_with(".resume") || n.name.ends_with(".tex") => 0,
            false => 2,
        };
        out.sort_by(|a, b| {
            rank(a)
                .cmp(&rank(b))
                .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
        });
        out
    }

    fn unique(&self, dir: &Path, stem: &str, ext: Option<&str>) -> PathBuf {
        let make = |n: usize| {
            let base = if n < 2 {
                stem.to_string()
            } else {
                format!("{stem} {n}")
            };
            dir.join(match ext {
                Some(e) => format!("{base}.{e}"),
                None => base,
            })
        };
        (1..).map(make).find(|p| !p.exists()).unwrap()
    }

    pub fn create_file(
        &self,
        dir: &str,
        name: &str,
        ext: &str,
        content: &str,
    ) -> Result<String, String> {
        if !valid_name(name) || !["resume", "tex"].contains(&ext) {
            return Err(BAD_NAME.into());
        }
        let d = self.resolve(dir)?;
        let stem = name.trim().trim_end_matches(&format!(".{ext}")).to_string();
        let p = self.unique(&d, &stem, Some(ext));
        std::fs::write(&p, content).map_err(|e| {
            // On a full disk an empty one would stay in the list.
            let _ = std::fs::remove_file(&p);
            e.to_string()
        })?;
        Ok(self.rel(&p))
    }

    /// A copy for one job, made from a resume in `dir`. They have a folder to themselves beside it,
    /// so that the resume isn't lost among them.
    pub fn create_application(
        &self,
        dir: &str,
        name: &str,
        content: &str,
    ) -> Result<String, String> {
        if !valid_name(name) {
            return Err(BAD_NAME.into());
        }
        let here = self.resolve(dir)?;
        let folder = if here
            .file_name()
            .is_some_and(|n| n.eq_ignore_ascii_case(APPLICATIONS))
        {
            here
        } else {
            here.join(APPLICATIONS)
        };
        let folder = if folder.is_dir() {
            self.rel(&folder)
        } else {
            self.create_folder(dir, APPLICATIONS)?
        };
        self.create_file(&folder, name, "resume", content)
    }

    pub fn create_folder(&self, dir: &str, name: &str) -> Result<String, String> {
        if !valid_name(name) {
            return Err(BAD_NAME.into());
        }
        let p = self.unique(&self.resolve(dir)?, name.trim(), None);
        std::fs::create_dir(&p).map_err(|e| e.to_string())?;
        Ok(self.rel(&p))
    }

    pub fn rename(&self, rel: &str, name: &str) -> Result<String, String> {
        if !valid_name(name) {
            return Err(BAD_NAME.into());
        }
        let from = self.resolve(rel)?;
        if from == self.root {
            return Err("The folder itself can't be renamed here.".into());
        }

        let mut name = name.trim().to_string();
        if let Some(ext) = from.extension().and_then(|e| e.to_str()) {
            if from.is_file()
                && !name
                    .to_lowercase()
                    .ends_with(&format!(".{}", ext.to_lowercase()))
            {
                name = format!("{name}.{ext}");
            }
        }
        let to = from.with_file_name(&name);
        // "cv" to "CV": on most disks that is the file itself, not another one in the way.
        #[cfg(unix)]
        let same = |a: &Path, b: &Path| -> bool {
            use std::os::unix::fs::MetadataExt;
            match (std::fs::symlink_metadata(a), std::fs::symlink_metadata(b)) {
                (Ok(x), Ok(y)) => x.dev() == y.dev() && x.ino() == y.ino(),
                _ => false,
            }
        };
        #[cfg(not(unix))]
        let same = |a: &Path, b: &Path| -> bool {
            matches!((crate::paths::real(a), crate::paths::real(b)), (Ok(x), Ok(y)) if x == y)
        };
        if to.exists() && !same(&from, &to) {
            return Err(format!("“{name}” already exists here."));
        }
        std::fs::rename(&from, &to).map_err(|e| e.to_string())?;
        Ok(self.rel(&to))
    }

    pub fn move_to(&self, rel: &str, dir: &str) -> Result<String, String> {
        let from = self.resolve(rel)?;
        let into = self.resolve(dir)?;
        if from == self.root || into.starts_with(&from) {
            return Err("A folder can't be moved into itself.".into());
        }
        if !into.is_dir() {
            return Err("Drop onto a folder.".into());
        }
        let name = from.file_name().ok_or("Invalid path.")?;
        let to = into.join(name);
        if to == from {
            return Ok(self.rel(&to));
        }
        if to.exists() {
            return Err(format!(
                "“{}” already exists there.",
                name.to_string_lossy()
            ));
        }
        std::fs::rename(&from, &to).map_err(|e| e.to_string())?;
        Ok(self.rel(&to))
    }

    pub fn duplicate(&self, rel: &str) -> Result<String, String> {
        let from = self.resolve(rel)?;
        if from == self.root {
            return Err("The folder itself can't be duplicated here.".into());
        }
        let to = self.free_name(from.parent().unwrap_or(&self.root), &from, " copy");
        copy_tree(&from, &to, &mut Budget::default())?;
        Ok(self.rel(&to))
    }

    /// A name in `dir` for `src` that doesn't clash: "Name", then "Name 2"…
    /// (or "Name copy", "Name copy 2"… with a suffix), keeping the extension.
    pub fn free_name(&self, dir: &Path, src: &Path, suffix: &str) -> PathBuf {
        let (stem, ext) = if src.is_dir() {
            (
                src.file_name()
                    .map(|s| s.to_string_lossy().to_string())
                    .unwrap_or_default(),
                None,
            )
        } else {
            (
                src.file_stem()
                    .map(|s| s.to_string_lossy().to_string())
                    .unwrap_or_default(),
                src.extension().map(|e| e.to_string_lossy().to_string()),
            )
        };
        self.unique(dir, &format!("{stem}{suffix}"), ext.as_deref())
    }

    /// Copies files or folders from anywhere on disk (Finder drops, Paste)
    /// into `dir`. Never overwrites; clashing names get " 2", " 3"…
    pub fn bring_in(&self, dir: &str, sources: &[String]) -> Result<Vec<String>, String> {
        let into = self.resolve(dir)?;
        if !into.is_dir() {
            return Err("Drop onto a folder.".into());
        }
        let mut budget = Budget::default();
        let mut out = Vec::new();
        for src in sources {
            let from = PathBuf::from(src);
            if !from.is_absolute() || !from.exists() {
                return Err(format!("“{src}” no longer exists."));
            }
            let name = from
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_default();
            if name.starts_with('.') {
                continue;
            }
            let real = from.canonicalize().map_err(|e| e.to_string())?;
            if into
                .canonicalize()
                .map(|i| i.starts_with(&real))
                .unwrap_or(false)
            {
                return Err(format!("“{name}” can't be copied into itself."));
            }
            let same_dir = real.parent() == into.canonicalize().ok().as_deref();
            let to = self.free_name(&into, &from, if same_dir { " copy" } else { "" });
            copy_tree(&from, &to, &mut budget)?;
            out.push(self.rel(&to));
        }
        Ok(out)
    }
}

/// Limits so a stray drop of a huge folder can't fill the disk or hang the app.
pub struct Budget {
    files: usize,
    bytes: u64,
}

impl Default for Budget {
    fn default() -> Self {
        Self {
            files: 2000,
            bytes: 500 * 1024 * 1024,
        }
    }
}

pub fn copy_tree(from: &Path, to: &Path, budget: &mut Budget) -> Result<(), String> {
    let meta = std::fs::symlink_metadata(from).map_err(|e| e.to_string())?;
    if meta.file_type().is_symlink() {
        return Ok(());
    }
    if meta.is_dir() {
        std::fs::create_dir(to).map_err(|e| e.to_string())?;
        for e in std::fs::read_dir(from)
            .map_err(|e| e.to_string())?
            .flatten()
        {
            copy_tree(&e.path(), &to.join(e.file_name()), budget)?;
        }
        return Ok(());
    }
    if budget.files == 0 || budget.bytes < meta.len() {
        return Err(
            "That's too much to copy into your folder (over 2,000 files or 500 MB).".into(),
        );
    }
    budget.files -= 1;
    budget.bytes -= meta.len();
    std::fs::copy(from, to).map(|_| ()).map_err(|e| {
        // Half of one would look like a whole one in the list.
        let _ = std::fs::remove_file(to);
        e.to_string()
    })
}

pub fn current<R: Runtime>(app: &AppHandle<R>) -> Result<Ws, String> {
    ws(app)
}

/// The open folder, as it was chosen.
pub fn folder<R: Runtime>(app: &AppHandle<R>) -> Option<PathBuf> {
    settings::stored(app).workspace.map(PathBuf::from)
}

fn ws<R: Runtime>(app: &AppHandle<R>) -> Result<Ws, String> {
    let root = folder(app).ok_or("Choose a folder for your resumes first.")?;
    if !root.is_dir() {
        return Err("Your folder was moved or deleted. Choose it again.".into());
    }
    Ok(Ws::new(root))
}

fn snapshot<R: Runtime>(
    app: &AppHandle<R>,
    granted: &Granted,
) -> Result<Option<Workspace>, String> {
    let Some(root) = folder(app) else {
        granted.clear_roots();
        return Ok(None);
    };
    let name = root
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    if let Err(e) = std::fs::read_dir(&root) {
        granted.clear_roots();
        return Ok(Some(Workspace {
            name,
            root: root.to_string_lossy().to_string(),
            tree: Vec::new(),
            missing: true,
            blocked: e.kind() == std::io::ErrorKind::PermissionDenied,
        }));
    }
    granted.grant_root(&root);
    let w = Ws::new(root.clone());
    Ok(Some(Workspace {
        missing: false,
        blocked: false,
        name,
        root: root.to_string_lossy().to_string(),
        tree: w.tree(),
    }))
}

#[tauri::command]
pub async fn workspace<R: Runtime>(app: AppHandle<R>) -> Result<Option<Workspace>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        snapshot(&app, &tauri::Manager::state::<Granted>(&app))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn choose_workspace<R: Runtime>(
    app: AppHandle<R>,
    granted: State<'_, Granted>,
) -> Result<Option<Workspace>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("Choose a folder for your resumes")
        .blocking_pick_folder()
        .and_then(|p| p.into_path().ok());
    let Some(dir) = picked else { return Ok(None) };
    let real = crate::paths::real(&dir).unwrap_or(dir.clone());
    #[cfg(mac)]
    let home = std::env::var_os("HOME").map(PathBuf::from);
    #[cfg(not(mac))]
    let home = tauri::Manager::path(&app)
        .home_dir()
        .ok()
        .map(|h| crate::paths::real(&h).unwrap_or(h));
    // A disk itself, or a folder right on it such as "/Users" or "C:\\Users".
    let named = |c: &std::path::Component| matches!(c, std::path::Component::Normal(_));
    if real.components().filter(named).count() < 2 || Some(&real) == home.as_ref() {
        return Err(
            "Choose a dedicated folder for your resumes, not your home or a system folder.".into(),
        );
    }
    settings::set_workspace(&app, Some(dir.to_string_lossy().to_string()))?;
    snapshot(&app, &granted)
}

#[tauri::command]
pub fn close_workspace<R: Runtime>(
    app: AppHandle<R>,
    granted: State<'_, Granted>,
) -> Result<(), String> {
    granted.clear_roots();
    settings::set_workspace(&app, None)
}

#[tauri::command]
pub async fn workspace_op<R: Runtime>(
    app: AppHandle<R>,
    op: String,
    path: String,
    name: Option<String>,
    content: Option<String>,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || workspace_op_sync(&app, op, path, name, content))
        .await
        .map_err(|e| e.to_string())?
}

fn workspace_op_sync<R: Runtime>(
    app: &AppHandle<R>,
    op: String,
    path: String,
    name: Option<String>,
    content: Option<String>,
) -> Result<Option<String>, String> {
    let app = app.clone();
    let w = ws(&app)?;
    let name = name.unwrap_or_default();
    match op.as_str() {
        "new-resume" => w
            .create_file(&path, &name, "resume", &content.unwrap_or_default())
            .map(Some),
        "new-application" => w
            .create_application(&path, &name, &content.unwrap_or_default())
            .map(Some),
        "new-tex" => w
            .create_file(&path, &name, "tex", &content.unwrap_or_default())
            .map(Some),
        "new-folder" => w.create_folder(&path, &name).map(Some),
        "rename" | "move" => {
            // The same checked path the operation itself uses.
            let from = w.resolve(&path)?;
            let to = if op == "rename" {
                w.rename(&path, &name)?
            } else {
                w.move_to(&path, &name)?
            };
            // Spelled as the disk spells it: the history is kept under that.
            let now = w.resolve(&to).unwrap_or_else(|_| w.root.join(&to));
            crate::versions::moved(&app, &from, &now);
            Ok(Some(to))
        }
        "duplicate" => w.duplicate(&path).map(Some),
        // `path` is the destination folder, `content` a JSON list of absolute paths.
        "bring-in" => {
            let sources: Vec<String> = serde_json::from_str(&content.unwrap_or_default())
                .map_err(|_| "Invalid file list.".to_string())?;
            if !crate::finder::user_supplied(&sources) {
                #[cfg(mac)]
                let how = "Drop them here or copy them in Finder first.";
                #[cfg(not(mac))]
                let how = "Drop them onto the list.";
                return Err(format!("Those files can't be added. {how}"));
            }
            let added = w.bring_in(&path, &sources)?;
            serde_json::to_string(&added)
                .map(Some)
                .map_err(|e| e.to_string())
        }
        "open-default" => {
            let p = w.resolve(&path)?;
            let ext = p
                .extension()
                .and_then(|e| e.to_str())
                .map(str::to_ascii_lowercase);
            if !p.is_file() || !matches!(ext.as_deref(), Some("pdf" | "docx" | "doc")) {
                return Err("Only PDF and Word files open in another app.".into());
            }
            crate::files::open_with_its_app(&p)?;
            Ok(None)
        }
        "trash" => crate::trash::remove(&w, &path, &crate::trash::aside(&app)),
        // `name` is what deleting it answered.
        "put-back" => {
            crate::trash::put_back(&w, &path, &name, &crate::trash::aside(&app)).map(Some)
        }
        "reveal" => {
            let p = w.resolve(&path)?;
            crate::files::show_in_folder(&p)?;
            Ok(None)
        }
        "abs" => Ok(Some(w.resolve(&path)?.to_string_lossy().to_string())),
        _ => Err("Unknown operation.".into()),
    }
}

#[tauri::command]
pub async fn workspace_import<R: Runtime>(
    app: AppHandle<R>,
    path: String,
) -> Result<crate::importer::ImportFile, String> {
    tauri::async_runtime::spawn_blocking(move || {
        crate::importer::read_import(&ws(&app)?.resolve(&path)?)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp() -> Ws {
        let d = crate::test_dir().join(format!(
            "rb-ws-{}-{:?}",
            std::process::id(),
            std::thread::current().id()
        ));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        Ws::new(std::fs::canonicalize(d).unwrap())
    }

    #[test]
    fn creates_renames_moves_duplicates() {
        let w = tmp();
        let f = w.create_folder("", "Applications").unwrap();
        assert_eq!(f, "Applications");
        let a = w
            .create_file("Applications", "Stripe", "resume", "{}")
            .unwrap();
        assert_eq!(a, "Applications/Stripe.resume");
        assert_eq!(
            w.create_file("Applications", "Stripe", "resume", "{}")
                .unwrap(),
            "Applications/Stripe 2.resume"
        );
        assert_eq!(
            w.rename(&a, "Stripe backend").unwrap(),
            "Applications/Stripe backend.resume"
        );
        assert_eq!(
            w.duplicate("Applications/Stripe backend.resume").unwrap(),
            "Applications/Stripe backend copy.resume"
        );
        assert_eq!(
            w.move_to("Applications/Stripe 2.resume", "").unwrap(),
            "Stripe 2.resume"
        );
        std::fs::write(w.root.join("Apply here.pdf"), "x").unwrap();
        let tree = w.tree();
        assert_eq!(
            tree.iter().map(|n| n.name.as_str()).collect::<Vec<_>>(),
            ["Stripe 2.resume", "Applications", "Apply here.pdf"]
        );
        assert!(tree[1].is_dir && tree[1].children.len() == 2, "{tree:?}");
    }

    #[test]
    fn copies_for_jobs_go_in_a_folder_of_their_own() {
        let w = tmp();
        let make = |dir: &str, name: &str| w.create_application(dir, name, "{}");
        assert_eq!(
            make("", "Harbor – Cook").unwrap(),
            "Job applications/Harbor – Cook.resume"
        );
        assert_eq!(
            make("", "Harbor – Cook").unwrap(),
            "Job applications/Harbor – Cook 2.resume"
        );
        // From one of them, the next goes beside it.
        assert_eq!(
            make("Job applications", "Cedar").unwrap(),
            "Job applications/Cedar.resume"
        );
        let f = w.create_folder("", "Teaching").unwrap();
        assert_eq!(
            make(&f, "Cedar").unwrap(),
            "Teaching/Job applications/Cedar.resume"
        );
        // A name that can't be a file leaves no empty folder behind.
        let g = w.create_folder("", "Empty").unwrap();
        assert!(make(&g, "a/b").is_err());
        assert!(!w.root.join("Empty/Job applications").exists());
    }

    #[test]
    fn duplicates_folders_and_brings_files_in_without_overwriting() {
        let w = tmp();
        let f = w.create_folder("", "Apps").unwrap();
        w.create_file(&f, "One", "resume", "{}").unwrap();
        assert_eq!(w.duplicate(&f).unwrap(), "Apps copy");
        assert!(w.root.join("Apps copy/One.resume").is_file());
        assert_eq!(
            w.duplicate("Apps/One.resume").unwrap(),
            "Apps/One copy.resume"
        );

        let outside = crate::test_dir().join(format!("rb-out-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&outside);
        std::fs::create_dir_all(outside.join("Folder")).unwrap();
        std::fs::write(outside.join("CV.pdf"), b"%PDF").unwrap();
        std::fs::write(outside.join("Folder/a.tex"), b"x").unwrap();
        let src = |n: &str| outside.join(n).to_string_lossy().to_string();
        assert_eq!(
            w.bring_in("Apps", &[src("CV.pdf")]).unwrap(),
            ["Apps/CV.pdf"]
        );
        assert_eq!(
            w.bring_in("Apps", &[src("CV.pdf")]).unwrap(),
            ["Apps/CV 2.pdf"]
        );
        assert_eq!(w.bring_in("", &[src("Folder")]).unwrap(), ["Folder"]);
        assert!(w.root.join("Folder/a.tex").is_file());
        // Pasting a workspace file into its own folder makes a copy, like Finder.
        let own = w.root.join("Apps/One.resume").to_string_lossy().to_string();
        assert_eq!(
            w.bring_in("Apps", &[own]).unwrap(),
            ["Apps/One copy 2.resume"]
        );
        // A folder can't be pasted into itself.
        let apps = w.root.join("Apps").to_string_lossy().to_string();
        assert!(w.bring_in("Apps", &[apps]).is_err());
        let _ = std::fs::remove_dir_all(&outside);
    }

    #[test]
    fn folders_are_listed_unless_a_programmers_tool_made_them() {
        let w = tmp();
        for f in [
            "out/Acme.resume",
            "Build/build/a.tex",
            "Pack my.app/b.tex",
            "Site/package.json",
            "Site/cv.tex",
            "Site/build/c.tex",
            "Site/out/d.tex",
            "node_modules/e.tex",
            "Real.app/Contents/f.tex",
        ] {
            let p = w.root.join(f);
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(p, "").unwrap();
        }
        fn files(nodes: &[Node]) -> Vec<String> {
            let of = |n: &Node| match n.is_dir {
                true => files(&n.children),
                false => vec![n.path.clone()],
            };
            nodes.iter().flat_map(of).collect()
        }
        let mut all = files(&w.tree());
        all.sort();
        assert_eq!(
            all,
            [
                "Build/build/a.tex",
                "Pack my.app/b.tex",
                "Site/cv.tex",
                "out/Acme.resume"
            ]
        );
        let _ = std::fs::remove_dir_all(&w.root);
    }

    #[test]
    fn refuses_to_leave_the_workspace() {
        let w = tmp();
        assert!(w.resolve("../x").is_err());
        assert!(w.resolve("a/../../x").is_err());
        assert!(w.create_file("", "../evil", "resume", "").is_err());
        assert!(w.create_file("", "x", "sh", "").is_err());
        assert!(w.rename("", "y").is_err());
        assert!(!valid_name(".hidden"));

        #[cfg(unix)]
        {
            std::os::unix::fs::symlink("/etc", w.root.join("link")).unwrap();
            assert!(w.resolve("link/hosts").is_err());
        }
        let f = w.create_folder("", "A").unwrap();
        assert!(w.move_to(&f, &f).is_err(), "folder into itself");
    }
}

#[cfg(test)]
mod real_tree {
    #[test]
    #[ignore]
    fn scan() {
        let Ok(dir) = std::env::var("RB_TREE_DIR") else {
            return;
        };
        let t = std::time::Instant::now();
        let tree = super::Ws::new(dir.into()).tree();
        fn show(n: &[super::Node], d: usize, lines: &mut usize) {
            for x in n {
                if d < 3 && *lines < 80 {
                    println!(
                        "{}{}{}",
                        "  ".repeat(d),
                        x.name,
                        if x.is_dir { "/" } else { "" }
                    );
                    *lines += 1;
                }
                show(&x.children, d + 1, lines);
            }
        }
        show(&tree, 0, &mut 0);
        println!("scan took {:?}", t.elapsed());
    }
}
