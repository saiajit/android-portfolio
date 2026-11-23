# Decisions

Why the project is built the way it is. One entry per real choice: what was decided, what else was considered, and why. Newest decisions go at the bottom. When a decision is reversed, don't delete it: add a new entry that says what replaced it and why.

---

### D1. A mobile-first web app (PWA), not a native Android app
*2026-11-23*

- **Context:** The request was "mobile friendly for learning". The repo is named `android-portfolio`, which hints at a native app.
- **Options:** native Kotlin/Compose app; cross-platform (Flutter/React Native); installable web app (PWA).
- **Choice:** PWA.
- **Why:** The product is mostly reading plus small interactive widgets, which the web does well. A PWA runs on Android and iOS, installs to the home screen, works offline, needs no store review, and can be hosted free on GitHub Pages. The container used to build this had no Android SDK, so a native build couldn't have been tested here either.
- **Cost:** It doesn't demonstrate native Android skills. If the portfolio's purpose is to show Android work, wrap this PWA as a Trusted Web Activity, or build a Compose client that reuses the same lesson content.

### D2. No framework, no build step, no dependencies
*2026-11-23*

- **Options:** React/Vite, a static-site generator, plain HTML/CSS/JS.
- **Choice:** Plain HTML/CSS/JS, as classic `<script>` files.
- **Why:** The whole app, lessons included, is about 225 KB uncompressed and 67 KB gzipped. That doesn't need a framework. Zero dependencies means nothing to update or audit, it loads fast on phones, and anyone can read every line. Classic scripts (not ES modules) also work when `index.html` is opened straight from disk.
- **Cost:** No components or type checking. The validator script (D14) makes up for some of that.

### D3. Lessons are JavaScript data files, not Markdown or JSON
*2026-11-23*

- **Why:** Markdown or JSON would have to be fetched, and `fetch()` fails when the page is opened from disk. JS files with HTML template strings load anywhere, can call the diagram helper inline, and the validator can load them without a browser.
- **Cost:** Authors write a little HTML. The validator catches unclosed tags.

### D4. Curriculum order: requirements → one server → many servers → data → speed → communication → reliability → practice
*2026-11-23*

- **Why:** Each module answers the problem the previous one creates. One server fills up, so you scale out. Scaling out makes servers stateless, which pushes state into the database, which then needs replication and sharding. Then caching, then communication between the parts, then failure handling. Estimation comes early because later lessons justify choices with numbers. Case studies come last because they need everything else.
- **Left out on purpose (for now):** consensus internals (Raft/Paxos), search engines, blob storage design, security. They're worth adding once the basics hold up.

### D5. Lesson format: 6–10 minutes, takeaways, 3 questions with explanations
*2026-11-23*

- **Why:** Short enough for a commute. Takeaways give a 20-second recap. Questions force recall, which is what makes material stick, and every answer explains *why*, because a bare "wrong" teaches nothing. Each lesson has an analogy or a "common mistake" box, because beginners learn faster from contrasts.

### D6. Six labs, chosen for ideas that are easier to see than to read
*2026-11-23*

- **Load balancer:** round robin vs least connections only feels different when you watch slow requests pile up.
- **LRU cache:** why a small cache works (skewed traffic) is counterintuitive until the hit rate shows it.
- **Consistent hashing:** "only 1/N of keys move" is abstract; counting moved keys makes it concrete.
- **Token bucket:** bursts vs long-run rate is easiest to understand by tapping.
- **Estimator and availability calculator:** they show their formulas, so they teach the method instead of replacing it.
- **Not built:** a replication-lag or CAP simulator. It's harder to make honest in a toy, so it's a candidate for later.

### D7. Routes are plain hash names (`#lesson-caching`, `#labs`)
*2026-11-23*

- **Why:** Hash routing needs no server configuration (works on GitHub Pages and from disk). Plain names without slashes also survive embedded viewers that strip `#/paths`.

### D8. Progress lives in localStorage on the device, nowhere else
*2026-11-23*

- **Why:** No accounts, no backend, no privacy questions. Every storage access is wrapped so the app still works when storage is blocked.
- **Cost:** Progress doesn't sync between phone and laptop, and clearing site data wipes it. Acceptable for a personal study tool; revisit if it becomes multi-user.

### D9. Diagrams are generated SVG from a tiny row-based spec
*2026-11-23*

- **Options:** image files, Mermaid, hand-written SVG, a small generator.
- **Choice:** `SD.diagram({ rows: [...] })` lays boxes out top to bottom.
- **Why:** Phones are tall and narrow, so vertical layouts read better. Generated SVG is crisp at any size, takes its colors from CSS tokens (so it works in dark mode), weighs almost nothing, and keeps every diagram consistent. Box colors encode the component's role: client, network edge, service, data, async.
- **Cost:** Only layered diagrams. Edges can't skip a row cleanly.

### D10. Quiz options are shuffled every time
*2026-11-23*

- **Why:** While writing the questions, the correct answer kept landing in slot B. Learners pick up on patterns like that. Shuffling at render time removes the bias without rewriting content. Purely numeric option lists (like "50 / 580 / 5,800") keep their natural order, because a scrambled number line is harder to read.

### D11. Visual identity: engineering notebook, one accent, thumb-reach navigation
*2026-11-23*

- **Why:** Cool grey paper, navy ink and a dot grid behind diagrams echo whiteboard and spec-sheet sketches. One orange accent is kept for actions and progress, so the next thing to tap is always obvious. IBM Plex (condensed headings, sans body, mono labels) reads as technical and saves width on small screens. The tab bar sits at the bottom where thumbs reach, and becomes a side rail at ≥960px.
- **Mobile details:** 17px body text with a reading-size control (90–135%), 44px+ tap targets, 16px inputs (stops iOS zoom-on-focus), wide tables scroll inside their own box, safe-area insets for notched phones, light and dark themes.

### D12. Offline: precache the app, stale-while-revalidate
*2026-11-23*

- **Why:** Learners read on trains and planes. After the first visit everything is served from cache instantly and refreshed in the background.
- **Cost:** After a deploy, users see the new version on their *second* load. Bump `VERSION` in `sw.js` on every release. The validator fails if a shipped file is missing from the precache list.

### D13. The app lives in `system-design/`, not the repo root
*2026-11-23*

- **Why:** The repo is a portfolio and will likely hold more projects. A subfolder keeps each one self-contained and is easy to undo.

### D14. Testing: a content validator plus a phone-sized browser smoke test
*2026-11-23*

- **Why:** Most likely bugs are content bugs: a wrong answer index, a broken lesson link, an unclosed tag, a file missing from the offline cache. `validate-content.mjs` catches those in milliseconds with no dependencies. `tests/smoke.mjs` loads every lesson and lab at 360px and 390px wide in headless Chromium, fails on console errors or horizontal scrolling, and drives the main flows.

---

## Open questions and known gaps

- **Accuracy review.** The content was written and checked by one author (an AI assistant), with numbers verified by calculation. It hasn't had a review by a practising engineer. Treat it as a strong first draft.
- **No feedback on your own designs.** Lessons and quizzes test recognition. Real skill comes from designing on paper and having someone critique it. The case studies say "try first", but nothing checks your attempt.
- **Review is simple.** It retries missed questions and samples completed lessons. It doesn't schedule reviews over days (spaced repetition).
- **Native Android.** See D1. Undecided until the portfolio's goal is clear.
