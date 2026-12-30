use crate::paths;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::LazyLock;
use tauri::{ipc::Response, AppHandle, Runtime};
use tauri_plugin_dialog::DialogExt;

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FontFiles {
    pub regular: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bold: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub italic: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bold_italic: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InstalledFont {
    pub dir: String,
    pub family: String,
    pub source: String,
    pub files: FontFiles,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogFont {
    pub id: String,
    pub family: String,
    pub category: String,
    pub weights: Vec<u32>,
    pub styles: Vec<String>,
    pub subsets: Vec<String>,
    #[serde(default)]
    pub def_subset: String,
    #[serde(rename = "type")]
    pub kind: String,
}

#[derive(Serialize, Default)]
pub struct ImportResult {
    installed: Vec<InstalledFont>,
    skipped: Vec<Skipped>,
}

#[derive(Serialize)]
struct Skipped {
    file: String,
    reason: String,
}

pub fn slug(family: &str) -> String {
    let mut s = String::new();
    for c in family.to_lowercase().chars() {
        if c.is_ascii_alphanumeric() {
            s.push(c);
        } else if !s.ends_with('-') {
            s.push('-');
        }
    }
    let s = s.trim_matches('-').to_string();
    if s.is_empty() {
        "font".into()
    } else {
        s
    }
}

/// The name a font's file gets here. Some characters mean something to LaTeX, and `fonts.ts` leaves them out: a document
/// asks for "Inter18pt-Regular.ttf" where "Inter_18pt-Regular.ttf" was added. So the file is called that.
fn plain_name(file: &str) -> String {
    let odd = |c: char| r#"\{}%#&$^_~[],=/":*<>"#.contains(c) || c.is_control();
    let name = file.replace(odd, "");
    let words: Vec<&str> = name.split_whitespace().collect();
    let mut name = words.join(" ");
    while name.contains("..") {
        name = name.replace("..", ".");
    }
    if name.starts_with('.') {
        name.insert_str(0, "font");
    }
    name
}

fn read_manifest(dir: &Path) -> Option<InstalledFont> {
    serde_json::from_str(&std::fs::read_to_string(dir.join("font.json")).ok()?).ok()
}

fn write_manifest(fonts: &Path, font: &InstalledFont) -> Result<(), String> {
    let text = serde_json::to_string_pretty(font).unwrap();
    crate::files::write_whole(&fonts.join(&font.dir).join("font.json"), text.as_bytes())
        .map_err(|e| e.to_string())
}

/// Up to version 1.2.0 files were kept under whatever name they came with. They get a plain one as well; the old one
/// stays for whoever has typed it into a LaTeX file.
fn plainly_named(fonts: &Path, mut font: InstalledFont) -> InstalledFont {
    let dir = fonts.join(&font.dir);
    let f = &mut font.files;
    let all = [
        Some(&mut f.regular),
        f.bold.as_mut(),
        f.italic.as_mut(),
        f.bold_italic.as_mut(),
    ];
    let mut changed = false;
    for file in all.into_iter().flatten() {
        let name = plain_name(file);
        if name != *file {
            let _ = std::fs::hard_link(dir.join(&*file), dir.join(&name));
            if dir.join(&name).is_file() {
                *file = name;
                changed = true;
            }
        }
    }
    if changed {
        let _ = write_manifest(fonts, &font);
    }
    font
}

pub fn list_installed_in(fonts: &Path) -> Vec<InstalledFont> {
    let mut out: Vec<InstalledFont> = std::fs::read_dir(fonts)
        .map(|it| {
            it.flatten()
                .filter(|e| e.path().is_dir())
                .filter_map(|e| read_manifest(&e.path()))
                .map(|f| plainly_named(fonts, f))
                .collect()
        })
        .unwrap_or_default();
    out.sort_by_key(|f| f.family.to_lowercase());
    out
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum Slot {
    Regular,
    Bold,
    Italic,
    BoldItalic,
}

fn slot_of(sub: &str, italic: bool, bold: bool) -> Slot {
    let s = sub.to_lowercase();
    let b = bold || ["bold", "black", "heavy"].iter().any(|w| s.contains(w));
    let i = italic || s.contains("italic") || s.contains("oblique");
    match (b, i) {
        (true, true) => Slot::BoldItalic,
        (true, false) => Slot::Bold,
        (false, true) => Slot::Italic,
        _ => Slot::Regular,
    }
}

fn name(face: &ttf_parser::Face, ids: &[u16]) -> Option<String> {
    for id in ids {
        if let Some(n) = face
            .names()
            .into_iter()
            .find(|n| n.name_id == *id && n.is_unicode())
            .and_then(|n| n.to_string())
        {
            return Some(n);
        }
    }
    None
}

fn set_slot(files: &mut FontFiles, slot: Slot, file: &str, plain: bool) {
    let target = match slot {
        Slot::Regular => {
            if files.regular.is_empty() || plain {
                files.regular = file.into();
            }
            return;
        }
        Slot::Bold => &mut files.bold,
        Slot::Italic => &mut files.italic,
        Slot::BoldItalic => &mut files.bold_italic,
    };
    if target.is_none() || plain {
        *target = Some(file.into());
    }
}

pub const IMPORT_EXTS: [&str; 6] = ["ttf", "otf", "ttc", "otc", "woff", "woff2"];

pub fn import_into(fonts: &Path, paths: &[PathBuf]) -> ImportResult {
    let mut result = ImportResult::default();
    let mut touched: BTreeMap<String, InstalledFont> = BTreeMap::new();
    for p in paths {
        let file = p
            .file_name()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_default();
        let ext = p
            .extension()
            .map(|e| e.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        if !IMPORT_EXTS.contains(&ext.as_str()) {
            result.skipped.push(Skipped {
                file,
                reason: "Supported font files: .ttf, .otf, .ttc, .otc, .woff, .woff2.".into(),
            });
            continue;
        }
        let data = match std::fs::read(p) {
            Ok(d) => d,
            Err(e) => {
                result.skipped.push(Skipped {
                    file,
                    reason: e.to_string(),
                });
                continue;
            }
        };
        let faces = match crate::fontfmt::faces(&data) {
            Ok(f) => f,
            Err(e) => {
                result.skipped.push(Skipped {
                    file,
                    reason: format!("Not a readable font ({e})."),
                });
                continue;
            }
        };
        let stem = p
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| "font".into());
        let converted = faces.len() > 1 || !(ext == "ttf" || ext == "otf");
        for (i, sfnt) in faces.iter().enumerate() {
            let face = match ttf_parser::Face::parse(sfnt, 0) {
                Ok(f) => f,
                Err(e) => {
                    result.skipped.push(Skipped {
                        file: file.clone(),
                        reason: format!("Not a readable font ({e})."),
                    });
                    continue;
                }
            };
            let family = name(&face, &[16, 1]).unwrap_or_else(|| stem.clone());
            let sub = name(&face, &[17, 2]).unwrap_or_default();

            let out_name = if converted {
                let style = if sub.is_empty() {
                    format!("{i}")
                } else {
                    slug(&sub)
                };
                format!("{}-{style}.{}", slug(&stem), crate::fontfmt::sfnt_ext(sfnt))
            } else {
                plain_name(&file)
            };
            let dir = format!("custom-{}", slug(&family));
            let font = touched.entry(dir.clone()).or_insert_with(|| {
                read_manifest(&fonts.join(&dir)).unwrap_or(InstalledFont {
                    dir: dir.clone(),
                    family: family.clone(),
                    source: "custom".into(),
                    files: FontFiles::default(),
                })
            });
            let _ = std::fs::create_dir_all(fonts.join(&dir));
            if let Err(e) = crate::files::write_whole(&fonts.join(&dir).join(&out_name), sfnt) {
                result.skipped.push(Skipped {
                    file: file.clone(),
                    reason: e.to_string(),
                });
                continue;
            }
            let plain = ["regular", "bold", "italic", "bold italic", "roman", "book"]
                .contains(&sub.to_lowercase().as_str());
            set_slot(
                &mut font.files,
                slot_of(&sub, face.is_italic(), face.is_bold()),
                &out_name,
                plain,
            );
        }
    }
    for (_, mut font) in touched {
        if font.files.regular.is_empty() {
            font.files.regular = font
                .files
                .bold
                .clone()
                .or(font.files.italic.clone())
                .or(font.files.bold_italic.clone())
                .unwrap_or_default();
        }
        if write_manifest(fonts, &font).is_ok() {
            result.installed.push(font);
        }
    }
    result
}

fn http() -> reqwest::Client {
    reqwest::Client::builder()
        .user_agent("Wget/1.21")
        .timeout(std::time::Duration::from_secs(60))
        .https_only(true)
        .build()
        .expect("http client")
}

async fn get_text(url: &str) -> Result<String, String> {
    let res = http().get(url).send().await.map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        return Err(format!("{} for {url}", res.status()));
    }
    res.text().await.map_err(|e| e.to_string())
}

async fn download(url: &str, to: &Path) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err(format!(
            "Refusing to download over an insecure connection: {url}"
        ));
    }
    let res = http().get(url).send().await.map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        return Err(format!("{} downloading {url}", res.status()));
    }
    if res.content_length().unwrap_or(0) > MAX_FONT_BYTES {
        return Err(format!("{url} is too large to be a font."));
    }
    let bytes = res.bytes().await.map_err(|e| e.to_string())?;
    if bytes.len() as u64 > MAX_FONT_BYTES {
        return Err(format!("{url} is too large to be a font."));
    }

    if crate::fontfmt::faces(&bytes).is_err() {
        return Err(format!("{url} did not return a font file."));
    }
    crate::files::write_whole(to, &bytes).map_err(|e| e.to_string())
}

const MAX_FONT_BYTES: u64 = 40 * 1024 * 1024;

fn nearest(weights: &[u32], target: u32) -> u32 {
    *weights
        .iter()
        .min_by_key(|w| (**w as i64 - target as i64).abs())
        .unwrap_or(&400)
}

fn wanted(font: &CatalogFont) -> Vec<(Slot, u32, bool)> {
    let regular = nearest(&font.weights, 400);
    let heavier: Vec<u32> = font
        .weights
        .iter()
        .copied()
        .filter(|w| *w > regular)
        .collect();
    let bold = if heavier.is_empty() {
        regular
    } else {
        nearest(&heavier, 700)
    };
    let mut out = vec![(Slot::Regular, regular, false)];
    if bold != regular {
        out.push((Slot::Bold, bold, false));
    }
    if font.styles.iter().any(|s| s == "italic") {
        out.push((Slot::Italic, regular, true));
        if bold != regular {
            out.push((Slot::BoldItalic, bold, true));
        }
    }
    out
}

static FACE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"font-style:\s*(\w+);\s*font-weight:\s*(\d+);\s*src:\s*url\(([^)]+)\)").unwrap()
});

pub async fn install_catalog_into(
    fonts: &Path,
    font: &CatalogFont,
) -> Result<InstalledFont, String> {
    if !crate::paths::safe_component(&font.id) {
        return Err("bad font id".into());
    }
    let dir = format!("google-{}", slug(&font.family));
    tokio::fs::create_dir_all(fonts.join(&dir))
        .await
        .map_err(|e| e.to_string())?;
    let faces = wanted(font);
    let mut files = FontFiles::default();
    let file_name = |w: u32, italic: bool| {
        format!(
            "{}-{w}{}.ttf",
            slug(&font.family),
            if italic { "-italic" } else { "" }
        )
    };

    if font.kind == "google" {
        let mut axes: Vec<String> = faces
            .iter()
            .map(|(_, w, i)| format!("{},{w}", *i as u8))
            .collect();
        axes.sort();
        axes.dedup();
        let url = format!(
            "https://fonts.googleapis.com/css2?family={}:ital,wght@{}",
            font.family.replace(' ', "+"),
            axes.join(";")
        );
        let css = get_text(&url).await?;
        for (slot, w, italic) in &faces {
            let Some(m) = FACE
                .captures_iter(&css)
                .find(|m| (&m[1] == "italic") == *italic && m[2].parse::<u32>().ok() == Some(*w))
            else {
                continue;
            };
            let name = file_name(*w, *italic);
            download(&m[3], &fonts.join(&dir).join(&name)).await?;
            set_slot(&mut files, *slot, &name, true);
        }
    } else {
        let meta: serde_json::Value = serde_json::from_str(
            &get_text(&format!("https://api.fontsource.org/v1/fonts/{}", font.id)).await?,
        )
        .map_err(|e| e.to_string())?;
        for (slot, w, italic) in &faces {
            let variant =
                &meta["variants"][w.to_string()][if *italic { "italic" } else { "normal" }];
            let subset = if variant["latin"].is_object() {
                &variant["latin"]
            } else {
                &variant[&font.def_subset]
            };
            let Some(url) = subset["url"]["ttf"].as_str() else {
                continue;
            };
            let name = file_name(*w, *italic);
            download(url, &fonts.join(&dir).join(&name)).await?;
            set_slot(&mut files, *slot, &name, true);
        }
    }
    if files.regular.is_empty() {
        return Err(format!("No downloadable files found for {}.", font.family));
    }
    let installed = InstalledFont {
        dir,
        family: font.family.clone(),
        source: "google".into(),
        files,
    };
    write_manifest(fonts, &installed)?;
    Ok(installed)
}

#[tauri::command]
pub async fn list_fonts<R: Runtime>(app: AppHandle<R>) -> Vec<InstalledFont> {
    list_installed_in(&paths::fonts(&app))
}

#[tauri::command]
pub async fn import_fonts_dialog<R: Runtime>(
    app: AppHandle<R>,
) -> Result<Option<ImportResult>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("Add font files")
        .add_filter("Fonts", &IMPORT_EXTS)
        .blocking_pick_files();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let paths: Vec<PathBuf> = picked
        .into_iter()
        .filter_map(|p| p.into_path().ok())
        .collect();
    Ok(Some(import_into(&paths::fonts(&app), &paths)))
}

#[tauri::command]
pub async fn import_font_paths<R: Runtime>(app: AppHandle<R>, paths: Vec<String>) -> ImportResult {
    let paths: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).collect();
    import_into(&paths::fonts(&app), &paths)
}

#[tauri::command]
pub async fn font_catalog<R: Runtime>(
    app: AppHandle<R>,
    refresh: Option<bool>,
) -> Result<Vec<CatalogFont>, String> {
    let cache = paths::data(&app).join("font-catalog.json");
    if !refresh.unwrap_or(false) {
        if let Some(list) = std::fs::read_to_string(&cache)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
        {
            return Ok(list);
        }
    }
    let raw = get_text("https://api.fontsource.org/v1/fonts").await?;
    let mut list: Vec<CatalogFont> = serde_json::from_str(&raw).map_err(|e| e.to_string())?;
    list.sort_by_key(|f| f.family.to_lowercase());
    let _ = std::fs::write(&cache, serde_json::to_string(&list).unwrap_or_default());
    Ok(list)
}

#[tauri::command]
pub async fn install_catalog_font<R: Runtime>(
    app: AppHandle<R>,
    font: CatalogFont,
) -> Result<InstalledFont, String> {
    install_catalog_into(&paths::fonts(&app), &font).await
}

#[tauri::command]
pub async fn remove_font<R: Runtime>(app: AppHandle<R>, dir: String) -> Result<(), String> {
    if !paths::safe_component(&dir) {
        return Err("bad font folder".into());
    }
    tokio::fs::remove_dir_all(paths::fonts(&app).join(dir))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn font_bytes<R: Runtime>(
    app: AppHandle<R>,
    dir: String,
    file: String,
) -> Result<Response, String> {
    if !paths::safe_component(&dir)
        || Path::new(&file)
            .file_name()
            .map(|f| f != file.as_str())
            .unwrap_or(true)
    {
        return Err("bad font path".into());
    }
    tokio::fs::read(paths::fonts(&app).join(dir).join(file))
        .await
        .map(Response::new)
        .map_err(|e| e.to_string())
}

/// A font file that ships with the app, by its bare name.
fn bundled_file(cache: &Path, file: &str) -> Option<PathBuf> {
    let (stem, ext) = file.rsplit_once('.')?;
    if !paths::safe_component(stem) || !matches!(ext, "otf" | "ttf") {
        return None;
    }
    // One folder per TeX bundle, named by its hash.
    std::fs::read_dir(cache.join("bundles/data"))
        .ok()?
        .flatten()
        .map(|d| d.path().join(file))
        .find(|p| p.is_file())
}

/// Lets the Fonts window show the built-in fonts as they look.
#[tauri::command]
pub async fn bundled_font<R: Runtime>(app: AppHandle<R>, file: String) -> Result<Response, String> {
    let path = bundled_file(&paths::tex_cache(&app), &file).ok_or("No such built-in font.")?;
    tokio::fs::read(path)
        .await
        .map(Response::new)
        .map_err(|e| e.to_string())
}

/// Fonts that draw symbols, not text: a resume set in them is unreadable.
const SYMBOL_FONTS: &[&str] = &[
    "Webdings",
    "Wingdings",
    "Wingdings 2",
    "Wingdings 3",
    "Symbol",
    "Zapf Dingbats",
    "Bodoni Ornaments",
    "Apple Color Emoji",
    "Apple Braille",
    "Apple Symbols",
    "LastResort",
    "Noto Sans Symbols",
    "Noto Sans Symbols 2",
    // Those of Windows.
    "Marlett",
    "MT Extra",
    "Segoe MDL2 Assets",
    "Segoe Fluent Icons",
    "Segoe UI Symbol",
    "Segoe UI Emoji",
    "HoloLens MDL2 Assets",
];

#[tauri::command]
pub async fn system_fonts() -> Result<Vec<String>, String> {
    tokio::task::spawn_blocking(|| {
        let mut seen = HashSet::new();
        let mut list: Vec<String> = font_kit::source::SystemSource::new()
            .all_families()
            .map_err(|e| e.to_string())?
            .into_iter()
            .filter(|f| {
                !f.starts_with('.') && !SYMBOL_FONTS.contains(&f.as_str()) && seen.insert(f.clone())
            })
            .collect();
        list.sort_by_key(|f| f.to_lowercase());
        Ok(list)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    // With the fonts every Mac has.
    #[cfg(target_os = "macos")]
    #[tokio::test]
    async fn lists_fonts_installed_on_this_mac() {
        let list = system_fonts().await.unwrap();
        assert!(list.len() > 50, "only {} families", list.len());
        assert!(list.iter().any(|f| f == "Georgia"));
        assert!(!list.iter().any(|f| f.starts_with('.')));
        for symbols in [
            "Webdings",
            "Wingdings",
            "Zapf Dingbats",
            "Apple Color Emoji",
        ] {
            assert!(!list.iter().any(|f| f == symbols), "{symbols}");
        }
    }

    #[test]
    fn finds_only_bundled_font_files() {
        let cache = Path::new(env!("CARGO_MANIFEST_DIR")).join("../resources/tex-cache");
        assert!(bundled_file(&cache, "Lato-Regular.ttf").is_some());
        assert!(bundled_file(&cache, "texgyreheros-regular.otf").is_some());
        for bad in [
            "../Lato-Regular.ttf",
            "fontspec.sty",
            "/etc/passwd",
            "a/b.otf",
            ".otf",
            "",
        ] {
            assert!(bundled_file(&cache, bad).is_none(), "{bad}");
        }
    }

    #[test]
    fn slugs() {
        assert_eq!(slug("Noto Sans JP"), "noto-sans-jp");
        assert_eq!(slug("  ##  "), "font");
    }

    #[test]
    fn picks_regular_bold_and_italics() {
        let f = CatalogFont {
            id: "x".into(),
            family: "X".into(),
            category: "serif".into(),
            weights: vec![300, 400, 600, 800],
            styles: vec!["normal".into(), "italic".into()],
            subsets: vec![],
            def_subset: "latin".into(),
            kind: "google".into(),
        };
        let w = wanted(&f);
        assert_eq!(
            w,
            vec![
                (Slot::Regular, 400, false),
                (Slot::Bold, 600, false),
                (Slot::Italic, 400, true),
                (Slot::BoldItalic, 600, true)
            ]
        );
    }

    // With the fonts every Mac has.
    #[cfg(target_os = "macos")]
    #[test]
    fn imports_real_font_files_by_internal_name() {
        let tmp = crate::test_dir().join(format!("rb-fonts-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp);
        std::fs::create_dir_all(&tmp).unwrap();
        let sys = Path::new("/System/Library/Fonts/Supplemental");
        let r = import_into(
            &tmp,
            &[
                sys.join("Georgia.ttf"),
                sys.join("Georgia Bold.ttf"),
                sys.join("Georgia Italic.ttf"),
                PathBuf::from("/etc/hosts"),
            ],
        );
        assert_eq!(r.installed.len(), 1);
        let g = &r.installed[0];
        assert_eq!(g.family, "Georgia");
        assert_eq!(g.files.regular, "Georgia.ttf");
        assert_eq!(g.files.bold.as_deref(), Some("Georgia Bold.ttf"));
        assert_eq!(g.files.italic.as_deref(), Some("Georgia Italic.ttf"));
        assert_eq!(r.skipped.len(), 1);
        assert_eq!(list_installed_in(&tmp).len(), 1);
    }

    // With the fonts every Mac has.
    #[cfg(target_os = "macos")]
    #[test]
    fn font_files_get_names_that_latex_can_read() {
        for (was, is) in [
            ("Inter_18pt-Regular.ttf", "Inter18pt-Regular.ttf"),
            ("Inter[opsz,wght].ttf", "Interopszwght.ttf"),
            ("Johnson & Gill  #2...otf", "Johnson Gill 2.otf"),
            ("_.ttf", "font.ttf"),
            ("Müller Grotesk 日本.ttf", "Müller Grotesk 日本.ttf"),
        ] {
            assert_eq!(plain_name(was), is);
        }
        let tmp = crate::test_dir().join(format!("rb-font-names-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp);
        std::fs::create_dir_all(&tmp).unwrap();
        let (odd, plain) = ("Georgia_18pt,x.ttf", "Georgia18ptx.ttf");
        std::fs::copy(
            "/System/Library/Fonts/Supplemental/Georgia.ttf",
            tmp.join(odd),
        )
        .unwrap();
        let fonts = tmp.join("fonts");
        let mut font = import_into(&fonts, &[tmp.join(odd)]).installed.remove(0);
        assert_eq!(font.files.regular, plain);

        // One that is here since an earlier version.
        let dir = fonts.join(&font.dir);
        std::fs::rename(dir.join(plain), dir.join(odd)).unwrap();
        font.files.regular = odd.into();
        write_manifest(&fonts, &font).unwrap();
        for _ in 0..2 {
            assert_eq!(list_installed_in(&fonts)[0].files.regular, plain);
            assert!(dir.join(plain).is_file() && dir.join(odd).is_file());
        }
        let _ = std::fs::remove_dir_all(&tmp);
    }

    // With the fonts every Mac has.
    #[cfg(target_os = "macos")]
    #[test]
    fn imports_a_collection_as_one_family_with_styles() {
        let tmp = crate::test_dir().join(format!("rb-ttc-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp);
        std::fs::create_dir_all(&tmp).unwrap();
        let r = import_into(
            &tmp,
            &[PathBuf::from(
                "/System/Library/Fonts/Supplemental/Baskerville.ttc",
            )],
        );
        let fam = r
            .installed
            .iter()
            .find(|f| f.family.starts_with("Baskerville"))
            .expect("Baskerville imported");
        assert!(fam.files.regular.ends_with(".ttf"), "{:?}", fam.files);
        assert!(
            fam.files.bold.is_some() && fam.files.italic.is_some(),
            "{:?}",
            fam.files
        );
        assert!(tmp.join(&fam.dir).join(&fam.files.regular).exists());
    }
}

#[cfg(test)]
mod network {
    use super::*;

    #[tokio::test]
    #[ignore]
    async fn catalog_downloads() {
        let cat: Vec<CatalogFont> = serde_json::from_str(
            &get_text("https://api.fontsource.org/v1/fonts")
                .await
                .unwrap(),
        )
        .unwrap();
        let tmp = crate::test_dir().join(format!("rb-dl-{}", std::process::id()));
        std::fs::create_dir_all(&tmp).unwrap();

        let picks = ["playfair-display", "noto-sans-jp"];
        let mut fonts: Vec<&CatalogFont> = cat
            .iter()
            .filter(|f| picks.contains(&f.id.as_str()))
            .collect();
        fonts.push(cat.iter().find(|f| f.kind == "other").unwrap());
        for f in fonts {
            let got = install_catalog_into(&tmp, f)
                .await
                .unwrap_or_else(|e| panic!("{}: {e}", f.id));
            for file in [
                Some(&got.files.regular),
                got.files.bold.as_ref(),
                got.files.italic.as_ref(),
            ]
            .into_iter()
            .flatten()
            {
                let data = std::fs::read(tmp.join(&got.dir).join(file)).unwrap();
                ttf_parser::Face::parse(&data, 0).unwrap_or_else(|e| panic!("{file}: {e}"));
            }
            println!("{} ({}) -> {:?}", f.family, f.kind, got.files);
        }
        println!("FONTS_DIR={}", tmp.display());
    }
}
