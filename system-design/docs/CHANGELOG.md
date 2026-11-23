# Changelog

What changed and why, newest first. Keep each entry short: the change, then the reason. Bigger choices also get an entry in [DECISIONS.md](DECISIONS.md).

## 0.1.0 · 2026-11-23 · First version

### Built
- Mobile-first, installable web app with offline support (see D1, D12).
- 24 lessons in 7 modules, from "what is system design" to two full case studies (URL shortener, news feed). 72 quiz questions with explanations, 65 glossary terms (D4, D5).
- 6 interactive labs: load balancer, LRU cache, consistent hashing, token bucket, capacity estimator, availability calculator (D6).
- Review tab: retry missed questions and mixed practice, one question per screen.
- Reading options: light/dark/system theme, text size, reset progress (with an in-page confirmation instead of a browser dialog).
- `scripts/validate-content.mjs`, `tests/smoke.mjs`, `scripts/serve.mjs`, `scripts/make-icons.mjs` (D14).

### Changed during the build, and why
- **Consistent hashing lab: 60 → 80 keys, 24 → 50 virtual nodes, virtual nodes on by default.** A simulation of the lab's own hash showed that with 24 virtual nodes, adding a 5th server gave it only 3 of 60 keys. That contradicted the lesson ("load evens out"). At 80 keys and 50 virtual nodes, 4 → 5 servers moves 20% of keys, exactly the 1/N ideal. With one point per server, server S1 owned zero keys, which would look like a bug on first open. So the realistic setting is now the default, and "1 point each" is the comparison.
- **LRU lab notes checked by simulation.** A 4-slot cache with skewed traffic hits ~53% versus ~33% with uniform traffic. The notes now say "roughly half or more", which matches.
- **Quiz options are shuffled** (D10). The correct answer was in slot B for most questions.
- **Numbers like 5,787 now get a thousands separator.** The estimator showed "5787/s". The smoke test caught it.
- **Stat tiles: 2×2 on phones instead of 3 + 1.** Four tiles in an auto-fit grid left one tile alone on its own row, and two-line labels pushed values out of line.
- **Segmented controls that wrap became equal-width columns.** "Round robin / Least connections / Random" broke onto two ragged lines at 390px.
- **SQL vs NoSQL table: 4 columns → 3.** At phone width the fourth column was cut off. The data model now sits under each type name.
- **Availability lab: "Remove" became an × in each card's header.** The button wrapped onto its own line and doubled each card's height.
- **Review: "5 questions" now shows the real count.** With one completed lesson there are only 3 questions to draw from.
- **Availability lab keeps keyboard focus when it re-renders.** Changing a value used to drop focus to the top of the page.
