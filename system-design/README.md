# System Design Field Guide

Learn system design from the basics, on your phone. Short lessons with diagrams, a quiz after each one, hands-on labs, a review mode and a glossary. It installs to your home screen and works offline.

**Path:** 7 modules · 24 lessons · about 3 hours of reading · 72 questions · 6 labs · 65 glossary terms

| # | Module | Lessons |
|---|--------|---------|
| 1 | Foundations | What system design is · How a web request travels · Latency and throughput · Back-of-the-envelope estimation |
| 2 | Scaling the basics | Scaling up vs out · Load balancers · Stateless servers and sessions |
| 3 | Data and storage | SQL vs NoSQL · Indexes · Replication · Sharding · CAP and consistency |
| 4 | Speed | Caching · CDNs |
| 5 | Communication | REST, GraphQL, gRPC · Queues and async work · Real-time updates |
| 6 | Reliability | Availability and SLOs · Designing for failure · Rate limiting · Observability |
| 7 | Putting it together | A method for any design problem · Case study: URL shortener · Case study: news feed |

Labs: load balancer, LRU cache, consistent hashing, token bucket rate limiter, capacity estimator, availability calculator.

## Run it

No install step. From this folder:

```bash
node scripts/serve.mjs        # then open http://localhost:8080
```

Any static server works (`python3 -m http.server 8080` too). Opening `index.html` directly also works for reading, but offline mode needs http(s).

**On your phone:** host it (below), open the URL in Chrome or Safari, then choose *Add to Home screen* / *Install app*. After the first visit it works offline.

**Free hosting with GitHub Pages:** repo *Settings → Pages → Deploy from a branch →* pick the branch and `/ (root)`. The app is then at `https://<your-username>.github.io/<repo>/system-design/`.

## Check it

```bash
node scripts/validate-content.mjs   # content and wiring checks, no dependencies, <1 s
node tests/smoke.mjs                # phone-sized browser test (needs Playwright)
node tests/smoke.mjs --shots        # same, and saves screenshots to tests/screenshots/
```

The smoke test needs Playwright with Chromium: `npm i -D playwright && npx playwright install chromium`.

## How it's organised

```
index.html              app shell: top bar, tab bar, options sheet, script tags
css/styles.css          all styles; color tokens for light and dark at the top
js/sd.js                namespace, registries, number formatting
js/diagram.js           tiny SVG diagram generator used inside lessons
js/content/m*.js        one file per module: lessons, takeaways, quizzes
js/content/glossary.js  glossary terms, each linked to a lesson
js/labs/*.js            one file per interactive lab
js/store.js             progress saved in localStorage (this device only)
js/app.js               router, views, quiz component, options sheet
sw.js                   offline cache (bump VERSION on each release)
manifest.webmanifest    install metadata; icons/ holds the app icons
scripts/                validator, dev server, icon generator
tests/smoke.mjs         end-to-end test at 360px and 390px wide
docs/DECISIONS.md       why it's built this way
docs/CHANGELOG.md       what changed and why
```

## Add a lesson

1. Add an object to the `lessons` array in the right `js/content/m*.js` file: `id`, `title`, `minutes`, `summary`, `body` (HTML), `takeaways`, `quiz`, and optionally `lab`.
2. Each quiz item is `{ q, options: [2-4 strings], answer: <index of the correct option>, why }`. Options are shuffled when shown, so write them in any order.
3. Diagrams: `${SD.diagram({ rows: [['client:Users'], ['edge:Load balancer'], ['service:App']] })}`. Box kinds are `client`, `edge`, `service`, `data` and `async`.
4. Run `node scripts/validate-content.mjs`, then add a line to `docs/CHANGELOG.md`.

A new `.js` file also needs a `<script>` tag in `index.html` and an entry in `sw.js`. The validator fails if you forget either.
