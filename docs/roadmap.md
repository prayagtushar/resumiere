# Roadmap

## Shipped in 1.0

- Form and LaTeX editing with live, offline preview (bundled Tectonic, sandboxed).
- Seven templates, Google Fonts catalog, custom font files.
- PDF, Word and LaTeX export; PDF and Word import.
- Review panel: offline score, checks, ATS parser view, job-post keyword match.
- Project folder sidebar: create, rename, move, duplicate, trash; per-job versions.
- Autosave, crash recovery, undo across the form, spell check that knows technical terms.
- Fit to one page, A4 / US Letter, cover letters that match the resume.
- Optional AI writing help (Anthropic API or local Ollama), signed auto-updates.

## Next

1. **Application tracker.** Company, role, link, date sent and status for each resume version, with a board view and "no reply after N days" filters.
2. **Bullet strength checks.** Weak openings, passive voice, repeated verbs and missing results, offline.
3. **Compare versions** side by side, field by field.
4. **Master resume and bullet library.** Versions pick bullets from one master file.
5. **Resume as code.** JSON Resume and RenderCV import/export, git-friendly files, pinned template versions.
6. **Hide instead of delete** per version, and custom sections (Publications, Talks, Volunteering).
7. **More exports.** Markdown, plain text for job portals, a static HTML page.
8. **More templates** and "save my LaTeX as a template".
9. **Languages.** Translated headings, CJK and Devanagari fonts, right-to-left text.

## Release

- Apple Developer ID signing and notarization.
- Intel build (x86_64 Tectonic sidecar, universal binary).
- Replace `sandbox-exec` (deprecated by Apple) with an App Sandbox helper before it is removed.
