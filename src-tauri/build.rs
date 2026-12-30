use std::path::Path;
use std::process::Command;

fn main() {
    // `mac` is set where the Mac's own windows, printing, sharing and so on are used. Everywhere else, and on a
    // Mac with RB_PORTABLE=1 (to try that code without a second computer), the app keeps to what every system has.
    println!("cargo:rustc-check-cfg=cfg(mac)");
    println!("cargo:rerun-if-env-changed=RB_PORTABLE");
    let for_mac = std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos");
    if for_mac && std::env::var_os("RB_PORTABLE").is_none() {
        println!("cargo:rustc-cfg=mac");
    }
    if for_mac {
        apple_helper();
    }
    tauri_build::build()
}

/// The program that talks to the language model on the Mac, from its Swift source. It has to be there before
/// Tauri looks for what comes with the app. Where the developer tools are too old to know the model, it still
/// builds, and says that there is none.
fn apple_helper() {
    let source = "apple/main.swift";
    let made = "binaries/resumiere-ai-aarch64-apple-darwin";
    println!("cargo:rerun-if-changed={source}");
    println!("cargo:rerun-if-changed={made}");
    let age = |p: &str| Path::new(p).metadata().and_then(|m| m.modified()).ok();
    if age(made) > age(source) {
        return;
    }
    let done = Command::new("/usr/bin/xcrun")
        .args([
            "--sdk",
            "macosx",
            "swiftc",
            "-O",
            "-whole-module-optimization",
        ])
        // The oldest macOS the app runs on (tauri.conf.json).
        .args(["-target", "arm64-apple-macos13.3", source, "-o", made])
        .env_remove("SDKROOT")
        .status()
        .expect("Swift comes with the Xcode Command Line Tools");
    assert!(done.success(), "{source} doesn't compile");
}
