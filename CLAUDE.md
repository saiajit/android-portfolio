# Notes for Claude

This repo is a portfolio. Each project lives in its own folder.

## system-design/ (System Design Field Guide)

A mobile-first PWA in plain HTML/CSS/JS. No framework, no build step, no runtime dependencies. Keep it that way unless a new entry in `docs/DECISIONS.md` says otherwise.

**Keep the thinking logs up to date. The owner asked for this explicitly.**
- Every change: add a short entry to `system-design/docs/CHANGELOG.md` saying what changed and why (1–3 lines).
- Any choice between alternatives (a library, a layout, a content scope, a reversal): add an entry to `system-design/docs/DECISIONS.md` with context, options, choice and why. Don't delete old decisions; supersede them.
- Keep entries brief.

**Before committing** (run from `system-design/`):
- `node scripts/validate-content.mjs`
- `node tests/smoke.mjs` (Playwright)

**Wiring rules**
- A new JS file needs a `<script>` tag in `index.html` and an entry in `sw.js` `ASSETS`. The validator enforces both.
- Bump `VERSION` in `sw.js` for every release so offline users get the update.
- Lesson ids are URL fragments (`#lesson-<id>`): lowercase letters, digits and hyphens. Don't rename existing ids; saved progress is keyed by them.
- Quiz progress is keyed by `<lessonId>:<questionIndex>`. Append new questions at the end of a lesson's quiz instead of reordering.
- Colors come from CSS tokens in `css/styles.css` (light values on `:root`, dark in the two dark blocks). Don't hard-code colors in components.
