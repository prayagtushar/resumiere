<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="128" alt="Résumière icon">
</p>

<h1 align="center">Résumière</h1>

<p align="center"><b>The résumé maker.</b> Typeset-quality resumes on your Mac, fully offline.</p>

<p align="center">
  <a href="https://github.com/prayagtushar/resumiere/releases/latest">Download</a> ·
  <a href="#features">Features</a> ·
  <a href="#development">Development</a> ·
  <a href="docs/roadmap.md">Roadmap</a>
</p>

Résumière is a native macOS app for writing resumes, like Overleaf on your desktop. Edit with a form or in
LaTeX on the left and watch the PDF update on the right. Everything works without internet.

## Install

Download the `.dmg` from the [latest release](https://github.com/prayagtushar/resumiere/releases/latest) and drag
Résumière to Applications. Apple Silicon only for now. The app isn't notarized yet, so the first time,
right-click it and choose **Open**. Updates install from inside the app (Résumière → Check for Updates…).

## Features

- **Two ways to edit.** Form mode (structured fields, LaTeX generated for you) or LaTeX mode (full control
  in a code editor). Switch with the Form / LaTeX toggle or ⌘L. Going Form → LaTeX converts the resume into
  a plain LaTeX document; going back restores the form and drops LaTeX edits (you're warned first).
- **Live preview.** Recompiles about 1 s after you stop typing (adjustable in Settings). Errors show in a
  panel with line numbers; the last good PDF stays on screen.
- **Seven templates.** Classic, Executive, Two Column, Modern, Compact, Academic CV and Minimal, each filled with
  fictional sample content and fitted to one page.
- **Fonts.** 11 built-in fonts that always work offline, every font installed on your Mac, your own
  font files (Add Font Files… or drag them onto the Fonts window), and the full Google Fonts
  catalog (about 2,000 families) downloaded on demand. Downloaded and added fonts keep working offline.
- **Export.** PDF (⌘E), Word `.docx` (from form data) and LaTeX source.
- **Files.** `.resume` (form data, JSON) and `.tex`. Double-click either in Finder to open it.
- **Project folder.** Choose a folder (sidebar, ⌃⌘S) to manage every resume, version and cover letter in one place:
  - Create, rename, duplicate, drag to move, trash and filter.
  - Click a PDF or DOCX to import it.
  - "Duplicate as new version" (⌘K) makes a per-job copy.
- **Autosave and recovery.** Saved files autosave as you type (Settings). Unsaved work is restored after a crash.
- **Page setup.** US Letter or A4. When a resume runs onto page 2, Fit to one page tightens it in three steps: margins, line spacing, text size.
- **Spell check** that knows technical terms (Review → Checks), and **undo across the form** (⌘Z outside a text box).
- **Cover letters** that reuse your resume's template, font, colours and contact line.
- **Font files of any common kind.** `.ttf`, `.otf`, collections (`.ttc`/`.otc`, split into styles) and
  web fonts (`.woff`, `.woff2`, decompressed). If a font can't print some characters, the app says which.
- **Optional AI writing help.** The pen button next to any text field can improve, shorten, show impact or
  fix grammar using a coding agent you're already signed in to: Claude Code, Codex, Antigravity or OpenCode. No API key.
  With a job post pasted in Job match, it can also **tailor** a bullet to that job without inventing anything.
  The **Ask** tab (⌘R) is a coach that knows your resume and can propose edits you apply with one click.

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| App shell | [Tauri 2](https://tauri.app) (Rust) | Native WebKit window, small app, low memory, fast start |
| Backend | Rust (`src-tauri/`) | Compile queue, files, fonts, Keychain, HTTP |
| LaTeX engine | [Tectonic](https://tectonic-typesetting.github.io) (Rust/XeTeX), bundled | Offline, ~0.5 s compiles from a pre-warmed package cache |
| UI | React 19, Vite, Tailwind 4 | |
| Editor | CodeMirror 6 (loaded on first use) | |
| Preview | pdf.js, rendered off-screen then swapped | No flicker, keeps scroll position |
| Tooling | Bun, Vitest, `cargo test` | |

## Development

Needs Bun, Rust (stable) and Xcode Command Line Tools.

```bash
bun install
bun run dev          # run the app with hot reload
bun run test         # TypeScript tests (vitest) + Rust tests (cargo test)
bun run typecheck
bun run build        # fast optimized .app (src-tauri/target/release/bundle/macos), ~3 s after a change
bun run build:dist   # shipping build: full LTO, smallest binary, .app + .dmg in src-tauri/target/dist/bundle/ (several minutes)
bun run smoke        # compile a template headlessly inside the built .app
```

### Build speed

`src-tauri/Cargo.toml` has three profiles. `release` (used by `bun run build`) is fully optimized
but skips whole-program LTO and compiles incrementally, so rebuilds take seconds. `dist`
(`bun run build:dist`) adds fat LTO and a single codegen unit for the release you ship. `dev`
uses light debug info so `bun run dev` links fast.

### Performance

- Preview compiles take about 0.3 s per template (`node scripts/bench-compile.mjs` to measure).
  The compiler keeps intermediate files between runs, so the second LaTeX pass only runs when
  cross-references change, and templates avoid slow packages (Font Awesome icons are loaded
  straight from the font, the Modern header band uses a page hook instead of TikZ).
- A form keystroke costs about 2 ms of UI work (`tests/form-perf.test.tsx` guards it at one frame).
- Recompiling identical source (an undone change) returns the cached PDF instantly.

### Templates

Templates are TypeScript generators (`src/shared/resume/templates/`) plus sample data
(`src/shared/resume/samples.ts`). The LaTeX files in `resources/templates/<id>/main.tex` are generated from
them, so both modes always match. After changing a template or sample:

```bash
bun run tex:gen      # regenerate main.tex files
bun run tex:warm     # download any new TeX packages into resources/tex-cache (needs internet), verify offline
bun run tex:thumbs   # regenerate picker thumbnails
bun run test         # includes a check that every template compiles offline to exactly one page
```

## Review panel (⌘R)

The panel beside the preview updates live while you edit:

- **Score:** an instant offline score out of 100 built from six measurable categories:
  - measurable impact
  - clear bullets
  - links and evidence
  - structure
  - length
  - skill coverage

  Each category lists what would raise it, and bonus signals (GSoC, founder, portfolio and so on) are picked up automatically. The **deep review** scores against a hiring rubric with evidence. Rubrics: "Software intern" adapted from HackerRank's MIT-licensed [hiring-agent](https://github.com/interviewstreet/hiring-agent), or a general SWE rubric. It can add your public GitHub data and runs on your coding agent (Settings → AI). See `src/shared/resume/score.ts` and `roles.ts`.
- **Checks:** page overflow, empty space, margin overflow, sample details, long bullets, and ATS problems.
- **ATS:** the PDF's text exactly as a parser reads it, what a parser finds (contact details, headings), and one-click ATS-safe layout.
- **Job:** paste a job post and get a required / nice-to-have keyword checklist with a match score.

## Import (⇧⌘I)

Open a PDF or Word resume as editable form data. Parsing is offline and rule-based (`src/shared/resume/importer.ts`): it finds headings, contact details, entries split at date lines, wrapped bullets, and skill rows. It's tested by round-tripping the templates through PDF. An optional AI pass sorts what the rules miss without changing your wording.

## Keyboard

| Shortcut | Action |
|---|---|
| ⌘K | Command palette: every action, template and recent file |
| ⌘R | Review panel |
| ⌘J | Job match |
| ⌃⌘S | Show or hide the files sidebar |
| ⌘L | Switch form / LaTeX |
| ⇧⌘I | Import a PDF or Word resume |
| ⌘E | Export PDF |

## Resume checks

A toolbar indicator ("2 to fix") lists problems found after each compile:

- **Runs onto a second page.** The preview also shows a "Runs onto page 2 · about N lines over" badge and labels each extra page.
- **Page mostly empty** (under about 70% full).
- **Text past the right margin.** This comes from LaTeX's overfull-box warnings; anything under 3 pt is ignored.
- **Sample contact details** (example.com), a missing name, or no email or phone.
- **Long bullet points** (over 240 characters, usually three or more lines).

Layout is measured from the compiled PDF in `PdfPreview.tsx`; the rules live in `src/shared/resume/checks.ts`.

## Security

- **The TeX engine runs in a macOS sandbox** (`sandbox-exec`, profile in `src-tauri/src/compile.rs`). LaTeX can read any file by path, so without it a shared `.tex` could copy files like `~/.ssh/id_rsa` into the PDF; Tectonic's `--untrusted` flag only disables shell escape. In the sandbox the engine can read system files, fonts, the TeX cache and its own build folder. It can write only that folder, and it can't start programs or use the network. This costs about 6 ms per compile. Tested by `sandbox_blocks_reading_private_files`.
- **File access is limited to files you chose.** Open and save accept only `.resume`/`.tex` files that came from a dialog, Finder, drag-and-drop or recents (`files::Granted`). Files over 10 MB are refused.
- **`.resume` files are checked on load** (`src/shared/resume/parse.ts`): wrong types are coerced, unknown section kinds dropped and sizes capped. Font names and folders are stripped of characters that could inject LaTeX or fontspec options, or leave the fonts folder.
- **Font downloads are HTTPS-only**, capped at 40 MB, and kept only if the file parses as a real font.
- **Web page lock-down:** a strict CSP (no inline scripts, no `eval`, no frames or objects), a frozen JS prototype, and a minimal set of Tauri permissions.
- **Agents run headless and locked down.** Claude Code gets no tools; Codex, Antigravity and OpenCode run in a macOS sandbox that blocks running commands, writing outside their own folders and reading your documents. Only the text you choose is sent, and only when you ask.

## Layout

```
src-tauri/            Rust backend: compile.rs, files.rs, fonts.rs, settings.rs, ai.rs, menu.rs
src-tauri/binaries/   Tectonic sidecar (aarch64-apple-darwin)
src/renderer/         React UI (App.tsx, components/, lib/api.ts = bridge to Rust commands)
src/shared/           Types and the resume model, LaTeX escaping, fonts, template generators
resources/            Templates and the offline TeX package cache bundled into the app
scripts/              Template generation, cache warming, thumbnails
tests/                Vitest tests (generators, escaping, offline one-page compile per template)
```

## Notes

- Builds are not notarized yet. Signing needs an Apple Developer ID
  (`APPLE_SIGNING_IDENTITY` and notarization credentials, then `bun run build:dist`).
- A resume using a font that only exists on your Mac (the "On this Mac" tab) compiles only on Macs that
  have that font. Built-in, added and downloaded fonts travel with the app.

## License

[MIT](LICENSE) © 2026 prayagtushar
