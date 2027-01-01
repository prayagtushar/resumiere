<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="128" alt="Résumière icon">
</p>

<h1 align="center">Résumière</h1>

<p align="center"><b>The résumé maker.</b> Typeset-quality resumes on your Mac. No account, no internet needed.</p>

<p align="center">
  <a href="https://prayagtushar.github.io/resumiere/">Website</a> ·
  <a href="https://github.com/prayagtushar/resumiere/releases/latest">Download</a> ·
  <a href="#features">Features</a> ·
  <a href="#development">Development</a> ·
  <a href="docs/roadmap.md">Roadmap</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/write-dark.png">
    <img src="docs/images/write-light.png" alt="Writing on the left, the finished page on the right">
  </picture>
</p>

Résumière is a native macOS app for writing resumes, with a [Windows build](#windows). Write, Design, Review and Letter on the left, and your
finished page on the right, updating as you type. Prefer LaTeX? Switch to the source at any time. It goes
online only for what you ask it to: reading a job post from its link, a Google font, a look for updates.

## Install

You need a Mac with Apple Silicon (M1 or later) and macOS 13.3 or later.

1. Download the `.dmg` from the [latest release](https://github.com/prayagtushar/resumiere/releases/latest), open it
   and drag Résumière into Applications.
2. The first time you open it, macOS says "Résumière" was not opened: Apple hasn't checked the app yet. Click
   **Done**, then go to System Settings → Privacy & Security, scroll down and click **Open Anyway**. On macOS 14 and
   earlier, right-click the app and choose **Open** instead.

Updates install from inside the app: Résumière → Check for Updates…, or say yes when it offers to look once a day
(Settings → Updates).

## Windows

Résumière also runs on Windows 10 and 11 (64-bit Intel or AMD).

1. Download `Resumiere_x64-setup.exe` from the [latest release](https://github.com/prayagtushar/resumiere/releases/latest)
   and run it. It installs for your user only and needs no administrator.
2. The installer isn't signed, so Windows SmartScreen asks before it runs: **More info**, then **Run anyway**.

Updates install from inside the app there too: Help → Check for Updates…. The update is downloaded first and put in
only when nothing is unsaved.

The installer is made by the [Windows workflow](.github/workflows/windows.yml), which builds it on Windows, runs the
Rust tests and the app's own end-to-end check there (12 templates, a letter, save, reopen, export, print). It then
installs the app, opens it, sends it a link and a second file, asks for the Share window, uninstalls it, lets an
older copy update itself, and installs Claude Code and OpenCode to ask each a question (nobody is signed in there,
so each says so).

What differs from the Mac:

- **No sandbox for the TeX engine.** Windows has nothing like `sandbox-exec`, so the engine runs with `--untrusted`
  (no shell escape), alone in a job that caps its memory and lets it start no other program, and LaTeX that
  isn't the app's own is drawn only after you say yes to that exact text. A change the assistant makes to LaTeX is
  asked about too, with every changed line shown first.
- **Claude Code and OpenCode as the assistant.** Both run with every tool switched off, and OpenCode is also held in
  a Windows job that lets it start no program but itself. Codex and Antigravity have tools of their own that read
  files, and no switch that turns all of them off. On the Mac the sandbox keeps them from your files; on Windows that
  would take an app container for each, which can't be built and tried without a signed-in account on a Windows
  machine, so there they are left out.
- **Windows' own helpers stand in for the Mac's:** its text recognition reads photos and scans, its spelling checker
  finds typos and offers words, Share… opens its Share window, and old `.doc`, `.rtf` and `.odt` files are read by the app itself (no encrypted
  files, and Word's automatic list numbers are lost).
- **Not there:** the writing help that runs on the Mac, Quick Look (the file opens in its own app) and the Share
  menu (the folder opens instead).
- Shortcuts use Ctrl where the Mac uses ⌘.

To build it yourself on Windows: Bun, Rust (stable, MSVC), then put Tectonic 0.17.0 at
`src-tauri/binaries/tectonic-x86_64-pc-windows-msvc.exe` and run `bunx tauri build --bundles nsis`.

## Features

<table>
<tr>
<td width="33%" align="center" valign="top">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/design-dark.png">
    <img src="docs/images/design-light.png" alt="Eleven designs, each drawn with your own resume">
  </picture>
  <br><sub><b>Design.</b> Every template with your own resume in it</sub>
</td>
<td width="33%" align="center" valign="top">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/job-match-dark.png">
    <img src="docs/images/job-match-light.png" alt="What a job post asks for that the resume does not show yet">
  </picture>
  <br><sub><b>Job match.</b> What the post asks for and you leave out</sub>
</td>
<td width="33%" align="center" valign="top">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/applications-dark.png">
    <img src="docs/images/applications-light.png" alt="Applications by what to do next">
  </picture>
  <br><sub><b>Applications.</b> What to follow up, and what closes soon</sub>
</td>
</tr>
</table>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/assistant-dark.png">
    <img src="docs/images/assistant-light.png" width="800" alt="The assistant beside the page: three changes made, and one with a figure it asks about">
  </picture>
  <br><sub><b>Assistant.</b> Say what to change. Each change is shown, and one press takes it back</sub>
</p>

- **Import.** Start from the resume you have: a PDF, a Word file, a scan or photo, LinkedIn's "Save to PDF", or text
  you paste. It becomes form fields you can edit, and anything that didn't fit is listed. See [Import](#import-i).
- **Write.** A form that keeps up with you:
  - Bullets work like a list: Return adds one, Delete joins two, and a pasted list becomes bullets.
  - Drag sections, entries and bullets into order, or fold what you're done with.
  - "Ideas…" has lines to start from for 79 kinds of jobs, and the skills that go with them. Numbers and names are left
    as gaps for you to fill in, and the app asks before a resume goes out with one still open.
  - An empty summary can start from what your resume already says. No internet or AI needed for either.
  - "Reuse…" adds bullets you wrote in your other resumes, the ones from the same job first. A job, school, project or
    certificate that only another resume has comes over whole, with its dates and bullets.
  - Change your phone number, email or name in one resume, and one press changes it in the others that still have the old
    one. Applications you have sent stay as they went out, and you're told who has the old number.
  - Hide an entry or section, or set a bullet aside, without losing the text.
  - ⌘B, ⌘I and ⇧⌘K for bold, italic and links. ⌘Z undoes anything in the form.
  - ⌘F finds words anywhere in the form, folded cards too, and replaces them one by one or all at once.
- **Design.** Eleven templates, each shown with your own resume in it, plus accent colors, fonts, text size, spacing and
  paper. "Keep on one page" tightens and loosens the spacing for you, a half-empty page can be filled with larger text
  in one press, and longer resumes can have page numbers. New ones start on the paper of your Mac's region.
- **Review.** One list of what to fix, each item one click from its field. See [Review](#review-3).
- **Applications.** Paste a job post, or just its link, and get a copy of your resume for that job: the company, the role
  and the skills it asks for are read from it. A recruiter's mail and a message from a WhatsApp group are read as well,
  and so is a picture of an ad: paste the screenshot, or two of a long one, and your Mac reads the words off it. You can also drag the link from
  the browser onto the window, or the PDF or Word file a recruiter sent you, straight out of the email. The copies have a folder of their own, so your main resume stays on top, and each file and its PDF are
  named after the job. Then track each one from preparing to offer. One you have sent keeps its job: paste the next post
  there, and that job gets a copy of its own. More about the same job can go over a short post, and the company, the link
  and the closing day stay. How they want you to apply is quoted from the post, so it isn't missed at the end of a long
  one: rules about using AI, a cover letter and what it should say, references, one PDF, no phone calls, a vacancy that
  may close early. What the app can do about it is one click from there.
- **Save jobs from your browser.** LinkedIn, Indeed, Naukri and a few others show their jobs only to you, in your browser.
  File → Save Jobs from Your Browser puts a button in its bookmarks bar. One click on the page of a job, and the app comes
  up with the title, the employer and the post filled in, also when the job is open beside a list of others. It is a
  bookmark, not an extension: it does nothing until you click it, and what it reads goes to the app on your Mac and nowhere
  else. Without it, copy the whole page with ⌘A and paste that; everything around the post is left out. For a post in an
  email or a PDF, select it there and choose Services → Save Job to Résumière, with a right-click or in that app's menu.
- **Apply by email or WhatsApp.** A post that asks for the resume by email gets one: the address and the subject line they
  want come from the post, the message is your letter or a few lines from your resume, and the PDF is attached in Mail, or
  shown ready to drag in if your email is a web page. One that takes resumes on WhatsApp gets a chat with a short message,
  and Finder has the PDF to drag into it. Employers and recruiters who ask for Word get a Word file in its place. Where
  they also want to know your current pay, the pay you expect or your notice period, the message has a line for each,
  filled in from your resume and from what you answered last time.
- **Keep track.** The last day to apply, or the last day of a walk-in, is read from the post, and what closes within three
  days is listed under "Closing soon". Anything quiet for a week moves to "Time to follow up", with an email ready to look over and send. The sidebar
  counts both. Applied there before? You're told when, and as what, before you do it twice. The interview, or the last day
  to apply, goes to your calendar with a reminder. Type a day the way you'd say it ("12/29", "Friday", "in two weeks") or
  pick it in the calendar. ⌘F filters a long list, and Copy list gives you a table for a spreadsheet or a work-search
  report. It's all in your `.resume` files.
- **Interviews and offers.** "Get ready" puts your own results next to what the post asks for, with questions to expect
  and to ask. "Practice with the assistant" plays the interviewer: one question at a time, and after each answer what it
  still needs. The emails around it are written for you to look over: confirming the day, the thank-you after it, your
  references when they ask for them, and your answer to an offer (yes, time to think, a higher salary, or a polite no),
  or withdrawing elsewhere.
- **The messages around a job.** Ask somebody you know there for a referral, with your resume attached. Write back after a
  no, so they think of you next time. And once you have said yes: the resignation for the job you have now, with your last
  day counted from your notice period.
- **Version history and compare.** See word by word what changed since an earlier version, or how two resumes differ. Bring
  back a single line you deleted last week, take over just the new certificate from your main resume, or go back to the
  whole version.
- **LaTeX mode** (⌘L). Turns the resume into a plain LaTeX document you can edit freely; going back restores the
  form and drops LaTeX edits (you're warned first).
- **Live preview.** The page follows while you type in the form, and is up to date less than a second after the last
  key. LaTeX waits for a pause of a second. Double-click text in the page to go to its field or line, and
  zoom with two fingers. Errors show with line numbers; the last good PDF stays on screen.
- **Fonts.** 11 built-in fonts that always work offline, every font installed on your Mac, your own
  font files (Add Font Files… or drag them onto the Fonts window), and the full Google Fonts
  catalog (about 2,800 families) downloaded on demand. Downloaded and added fonts keep working offline. The ones that suit
  a resume come first, and a search for Calibri finds the free font that takes its place.
- **Cover letter.** Kept with the resume, in the same design. Start from a draft made of your resume and the job post, an
  AI draft that marks what only you can fill in, or a letter you wrote for another job: the names change, and you're
  asked about what was only true there. What the post wants to read in it stands beside it while you write.
  A letter that still names another company gets a warning before it goes out. Export it as PDF or Word, copy it as
  text, or put the letter and the resume in one PDF for a form with a single upload box.
- **Online application forms.** Export → Copy for online forms opens a small window that stays above the browser. At its
  top are the PDFs to drag into the upload box, the resume and a finished letter. Below is your resume in pieces: first
  and last name, each job's title, company and dates, every skill, and your references, also when the resume leaves them
  out. A headline and an "About" for your LinkedIn profile are there too, written from the resume. One click copies a
  piece, and a tick shows how far you got. Its second page is for what every form asks and no resume says: notice period,
  desired salary, permission to work, references. You write those once, and [Company] in one becomes the name of whoever
  the form is for. A question of the form's own ("Why do you want to work here?") gets an answer there too, if you use AI:
  from your resume and the post, no longer than the box allows, with a gap where only you know. When you close the window, the app asks whether the application went out.
- **Export.** PDF (⌘E), Word, plain text, LaTeX, Markdown, [JSON Resume](https://jsonresume.org), and a web page in one
  HTML file (without your phone number, street, ID numbers, date of birth or references). What goes to someone is called after you
  and the company ("Jane Doe Resume – Cedar Clinic.docx"). ⌘P prints the page as it is. The people under "References"
  stay off the resume, and get a page of their own in its design when an employer asks for them.
- **Files.** `.resume` (form data, JSON) and `.tex`. Double-click either in Finder to open it.
- **Project folder.** Choose a folder (sidebar, ⌃⌘S) to manage every resume, version and cover letter in one place:
  - Create, rename, duplicate, drag to move, delete and filter; pick several with ⌘-click or ⇧-click. Deleting, moving and adding can be undone with ⌘Z.
  - Each resume's PDF is a tag on its row: click to open it, or drag it into an email or an upload box, where it's
    called after you ("Jane Doe Resume.pdf").
  - Click any other PDF or DOCX to import it.
  - Space shows a file without opening it, as in Finder: a resume as the page it prints as. The arrow keys go on to the next.
- **Autosave and recovery.** Files save themselves as you type (Settings), and before the app quits. One that can't be saved
  says so beside its name until it can. Unsaved work is restored after a crash. The app opens with the window and the resume as you left them.
- **Mistakes, found and put right.** Typos, doubled words and "a apple" are underlined where you wrote them; click one
  for the right word. Together with lines about a past job that are still in the present tense, they also show up in
  Review with the correction next to them, one press each or all at once. The spell check knows
  technical terms and takes both British and American spelling. Where the Mac has Apple Intelligence it also reads every
  sentence for the rest: "guests was", "checked there receipts".
- **Font files of any common kind.** `.ttf`, `.otf`, collections (`.ttc`/`.otc`, split into styles) and
  web fonts (`.woff`, `.woff2`, decompressed). If a font can't print some characters, the app says which.
- **Writing help on your Mac.** On macOS 26 and later with Apple Intelligence turned on, a pen on each line improves it,
  shortens it or fixes its grammar in about a second. It runs on the Mac: free, offline, nothing to install, and nothing
  you write is sent anywhere. An answer that adds a number, a name or a claim of its own is thrown away.
- **AI apps, for more.** Signed in to a coding agent on this Mac (Claude Code, Codex, Antigravity, or OpenCode with a
  provider connected; its free models only work in OpenCode itself)? Then the pens can also show impact and, with a job
  post pasted in Job match, **tailor** a line to that job without inventing anything. "Tailor with AI" in Job match does
  it for the whole resume, and asks where the post wants something your resume doesn't show. No API key.
- **The Assistant** (⌘5) is a chat beside the page: say what to change, and it's done. It rewrites, adds, moves and hides
  lines, jobs and sections, writes the cover letter, changes the design, and edits LaTeX source too. Every change is
  listed with its reason, one press takes them all back, and nothing is deleted: what comes off the page is set aside. Or
  switch it to "Ask first". A figure, address or link you never gave is always asked about. "Show" goes to where a change
  was made. "Ask for a change" on a line, on the cover letter or in the LaTeX source asks about just that part. Paste a
  job post or its link, or drop its file there: it is read and kept for Job match, and the chat asks what to do with it.
  Asked to tailor your main resume, it first offers to do that in a copy made for the job, so the main one stays as it is.
  Asked how another job compares, it reads that one too and leaves yours alone. Words for somewhere else, such as a message
  to a recruiter or a post for LinkedIn, stand in a box of their own to copy or to open as an email.
- **Instructions and memory.** Write down once what it should always keep to ("British spelling, short bullets"), for all
  resumes or for one. What you tell it about yourself is remembered on this Mac, for you to change or delete. Cover
  letters and rewrites by AI keep to both. A request you make again and again can be kept as well, and is then one press
  away in every new chat.
- **Or no AI at all.** One switch in Settings, and nothing offers it any more. Everything else works the same.

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| App shell | [Tauri 2](https://tauri.app) (Rust) | Native WebKit window, small app, low memory, fast start |
| Backend | Rust (`src-tauri/`) | Compile queue, files, fonts, HTTP |
| On-device model | Swift (`src-tauri/apple/`), Apple's Foundation Models | A 70 KB program of its own, only started where macOS has the model |
| LaTeX engine | [Tectonic](https://tectonic-typesetting.github.io) (Rust/XeTeX), bundled | Offline, ~0.2 s a page from a package cache that comes with the app |
| UI | React 19, Vite, Tailwind 4 | |
| Editor | CodeMirror 6 (loaded on first use) | |
| Preview | pdf.js, rendered off-screen then swapped | No flicker, keeps scroll position |
| Tooling | Bun, Vitest, `cargo test` | |

## Development

Needs Bun, Rust (stable) and Xcode Command Line Tools. With tools older than Xcode 26 the app builds without the writing help
that runs on the Mac.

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

- Preview compiles take about 0.2 s per template (`node scripts/bench-compile.mjs` to measure). The engine reads the
  index of its packages and its table of fonts from top to bottom every time, so both list only what comes with the app
  (`scripts/thin-tex-cache.mjs`).
  The compiler keeps intermediate files between runs, so the second LaTeX pass only runs when
  cross-references change, and templates avoid slow packages (Font Awesome icons are loaded
  straight from the font, the Modern header band uses a page hook instead of TikZ).
- A form keystroke costs about 2 ms of UI work (`tests/form-perf.test.tsx` guards it at one frame).
- The page shows again at once for text that was drawn before: an undone change, a design already seen in small, and,
  kept on disk (`src-tauri/src/drawn.rs`), a resume opened another day.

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

## Review (⌘3)

- **Overview:** an instant, offline score out of 100 and a list of what to do next. It covers measurable impact, clear
  bullets, links, structure, length and skills, plus page overflow, text past the margin, leftover sample details,
  spelling and ATS problems. "Show" goes to the field; when several share a problem, press it again for the next.
  Typos and mistakes in a sentence are shown in their line with the correction, to fix or to leave. Dates written in
  different ways, bullets with and without a period, and "References available on request" are put right in one press
  too; it also asks for missing dates and employers, warns about ID numbers and personal details that don't belong on a
  resume, and suggests keeping references (and other people's phone numbers) back until an employer asks.
  The **deep review** scores against a hiring rubric with evidence, using your coding agent (Settings → AI). The
  "Software intern" rubric is adapted from HackerRank's MIT-licensed [hiring-agent](https://github.com/interviewstreet/hiring-agent).
- **Job match:** the application this version is for, and what its job post asks for that your resume does or doesn't
  show yet, the must-haves apart from the nice-to-haves. It knows about 1,300 skills, licenses and programs from every
  kind of work, whichever way they're written, and was measured against 5,000 real job ads from the US and 4,400 from
  India (from the public collections
  [LinkedIn job listings](https://huggingface.co/datasets/datastax/linkedin_job_listings) and
  [LinkedIn jobs & skills 2024](https://huggingface.co/datasets/pwrpff/linkedin-jobs-skills-2024), ODC-BY, and samples of
  [two](https://huggingface.co/datasets/jason1966/PromptCloudHQ_jobs-on-naukricom)
  [Naukri collections](https://huggingface.co/datasets/muhammetakkurt/naukri-jobs-dataset); none of them is in the app).
  It reads verbs too: "Scheduled 40 nurses" shows scheduling, and is listed under "In other words" with the line that says so.
  In a copy made for one job it also points to your own lines: those you wrote before (set aside, or in another resume)
  that show something missing, and those worth moving to the top of their job.
- **ATS view:** what a job site fills in from your PDF: your name and contact details, each job with its employer and
  dates, schools and skills, read back out of the finished page. What it leaves empty is pointed out, with a link to the
  field. Below are the text exactly as a parser gets it and a one-click ATS-safe layout.

The rules live in `src/shared/resume/score.ts`, `checks.ts`, `slips.ts`, `alike.ts`, `ats.ts` and `jd.ts` (its words in
`skillNames.ts`, the verbs that show them in `doing.ts`); `ownLines.ts` picks the lines worth using for a job and `readPost.ts` finds the title and the employer in a post, `askedFor.ts` what a recruiter wants to know in the email.
`howToApply.ts` quotes how they want you to apply. Its rules know the usual ways to put that; the others are recognized by a
table of word weights (`asks.ts`), which is no AI and sends nothing anywhere. The sentences it learned from are in
`eval/asks`, with the script that makes it and 600 more it has never seen: of 250 requests among them, 215 are found. The button for the browser is a bookmarklet in
`src-tauri/src/button.html`: it opens a `resumiere://job` link with the page as simple HTML, `browser.rs` takes that in, and
`sentPost` in `postPage.ts` finds the job in it. The assistant's edits, and what it is told, are in `assist.ts`. Any website can open such a link, so it only ever fills in a form.
Text selected in any other app takes the same way in: `services.rs` answers its Services menu. What the Mac's
own model is asked is in `onMac.ts`, and what is taken from its proofreading in `grammar.ts`: only changes that put
something right get through, never another way to say it. Page layout is measured from the
compiled PDF in `PdfPreview.tsx`.

## Import (⇧⌘I)

Open a PDF, Word (.docx or the older .doc), RTF, OpenDocument, plain text or JSON Resume file as editable form data, or a scan or photo of a resume: macOS reads the words off the picture (`src-tauri/src/ocr.rs`), and a page that lies crooked is straightened first. LinkedIn's own "Save to PDF" works too. On the start screen you can also drop the file anywhere, or paste (⌘V) the text of a resume copied from Google Docs, Word or a web page. Parsing is offline and rule-based (`src/shared/resume/importer.ts`): it finds headings, contact details, entries split at date lines, wrapped bullets, and skill rows. It also uses the layout: headings by their style, bullets drawn as shapes by their indent, side columns, and tables of schools or jobs by the names of their columns. Resumes written the way they are in India are read too: marks and CGPA, "Till date", PIN codes, two phone numbers, personal details and a declaration. It's tested by round-tripping the templates through PDF and on resumes in other styles (`tests/fixtures/import`). If any words don't fit anywhere, the dialog lists them. An optional AI pass sorts what the rules miss without changing your wording.

## Keyboard

| Shortcut | Action |
|---|---|
| ⌘K | Search every action, template and recent file |
| ⌘1 ⌘2 ⌘3 ⌘4 | Write, Design, Review, Letter |
| ⌘J | Job match |
| ⇧⌘A | Applications |
| ⇧⌘N | New application |
| ⌘B ⌘I ⇧⌘K | Bold, italic, link |
| ⌘F, ⌘G ⇧⌘G | Find, next, previous |
| ⌥⌘F | Find and replace |
| ⌃⌘↑ ⌃⌘↓ | Move the current bullet |
| ⇧⌘J | Show the current field in the PDF |
| ⌃⌘S | Show or hide the files sidebar |
| ⌘T | Fonts |
| ⌘L | Switch form / LaTeX |
| ⇧⌘I | Import a resume |
| ⌘E | Export PDF |
| ⌘P | Print |

## Security

- **The TeX engine runs in a macOS sandbox** (`sandbox-exec`, profile in `src-tauri/src/compile.rs`). LaTeX can read any file by path, so without it a shared `.tex` could copy files like `~/.ssh/id_rsa` into the PDF; Tectonic's `--untrusted` flag only disables shell escape. In the sandbox the engine can read system files, fonts, the TeX cache and its own build folder. It can write only that folder, and it can't start programs or use the network. This costs about 6 ms per compile. Tested by `sandbox_blocks_reading_private_files`.
- **File access is limited to files you chose.** Open and save accept only `.resume`/`.tex` files that came from a dialog, Finder, drag-and-drop or recents (`files::Granted`). Files over 10 MB are refused.
- **`.resume` files are checked on load** (`src/shared/resume/parse.ts`): wrong types are coerced, unknown section kinds dropped and sizes capped. Font names and folders are stripped of characters that could inject LaTeX or fontspec options, or leave the fonts folder.
- **A job post is fetched only when you paste, drop or open its link** (`src-tauri/src/page.rs`): over HTTPS, without cookies, from public internet addresses only, so a link can't reach into your home or office network, not even after a redirect. At most 8 MB are read, as text; nothing on the page runs.
- **Font downloads are HTTPS-only**, capped at 40 MB, and kept only if the file parses as a real font.
- **Web page lock-down:** a strict CSP (no inline scripts, no `eval`, no frames or objects), a frozen JS prototype, and a minimal set of Tauri permissions.
- **Agents run headless and locked down.** Claude Code gets no tools; Codex, Antigravity and OpenCode run in a macOS sandbox that blocks running commands, writing outside their own folders and reading your files. Of your home folder, Codex and OpenCode can read only their own settings. Only the text you choose is sent, and only when you ask.

## Layout

```
src-tauri/            Rust backend: compile.rs, files.rs, versions.rs, fonts.rs, settings.rs, ai.rs, menu.rs
src-tauri/binaries/   Tectonic sidecar (aarch64-apple-darwin)
src/renderer/         React UI (App.tsx, components/, lib/api.ts = bridge to Rust commands)
src/shared/           Types and the resume model, LaTeX escaping, fonts, template generators
resources/            Templates and the offline TeX package cache bundled into the app
scripts/              Template generation, cache warming, thumbnails
tests/                Vitest tests (generators, escaping, offline one-page compile per template)
```

## Notes

- The window runs in the web engine that comes with macOS, so a new web feature can stop the app on an older one. It's
  meant for Safari 16.4's engine (macOS 13.3) and later: `lib/older.ts` and `lib/grow.ts` fill in what that lacks.
- Builds have an ad-hoc signature over the whole app (`signingIdentity` in `tauri.conf.json`). Without it macOS calls
  a downloaded copy damaged and offers no way to open it, so `build:dist` ends by checking it.
- Builds are not notarized yet. That needs an Apple Developer ID (`APPLE_SIGNING_IDENTITY` and notarization
  credentials) and `hardenedRuntime` turned on.
- A resume using a font that only exists on your Mac (the "On this Mac" tab) compiles only on Macs that
  have that font. Built-in, added and downloaded fonts travel with the app.

## License

[MIT](LICENSE) © 2026 prayagtushar
