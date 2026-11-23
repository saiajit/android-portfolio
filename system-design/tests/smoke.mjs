// End-to-end smoke test at phone size. Needs Playwright with Chromium
// (npm i -D playwright && npx playwright install chromium).
// Usage: node tests/smoke.mjs [--shots]   (--shots saves screenshots to tests/screenshots/)
// Checks: no console or page errors; every lesson and lab renders without
// horizontal scrolling at 360px and 390px wide; quiz, completion, review,
// glossary search, theme switch and lab controls work.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { serve } from '../scripts/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const shots = process.argv.includes('--shots');
const shotDir = path.join(here, 'screenshots');
if (shots) mkdirSync(shotDir, { recursive: true });

const server = await serve(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
const failures = [];
const check = (cond, msg) => { if (!cond) failures.push(msg); };

async function newPage(width, colorScheme = 'light') {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, colorScheme, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) failures.push(`[${width}px console] ${m.text()}`); });
  page.on('pageerror', (e) => failures.push(`[${width}px pageerror] ${e.message}`));
  return page;
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(60); };
const shot = async (page, name) => { if (shots) await page.screenshot({ path: path.join(shotDir, name + '.png'), fullPage: false }); };

for (const width of [360, 390]) {
  const page = await newPage(width);
  await page.goto(base);
  await page.waitForSelector('.lesson-row');
  const ids = await page.evaluate(() => ({ lessons: SD.lessons.map((l) => l.id), labs: SD.labs.map((l) => l.id) }));
  check(ids.lessons.length === 24, `expected 24 lessons, got ${ids.lessons.length}`);
  check(await overflow(page) <= 0, `[${width}px] home scrolls horizontally`);
  if (width === 390) await shot(page, '01-home');

  for (const id of ids.lessons) {
    await go(page, 'lesson-' + id);
    check(await page.locator('.prose').count() === 1, `[${width}px] lesson ${id} did not render`);
    const o = await overflow(page);
    check(o <= 0, `[${width}px] lesson ${id} scrolls horizontally by ${o}px`);
  }
  for (const id of ids.labs) {
    await go(page, 'lab-' + id);
    await page.waitForTimeout(150);
    check(await page.locator('#lab-stage *').count() > 3, `[${width}px] lab ${id} did not render`);
    const o = await overflow(page);
    check(o <= 0, `[${width}px] lab ${id} scrolls horizontally by ${o}px`);
  }
  for (const h of ['labs', 'review', 'glossary', 'home']) {
    await go(page, h);
    const o = await overflow(page);
    check(o <= 0, `[${width}px] #${h} scrolls horizontally by ${o}px`);
  }
  await page.context().close();
}

// Functional flow at 390px.
{
  const page = await newPage(390);
  await page.goto(base + '#lesson-caching');
  await page.waitForSelector('.q-opt');
  await shot(page, '02-lesson-top');
  // Answer every question by picking the first option; at least one feedback box must appear per question.
  const count = await page.locator('.q').count();
  for (let i = 0; i < count; i++) await page.locator(`[data-qbox="${i}"] .q-opt`).first().click();
  check(await page.locator('.q-why').count() === count, 'quiz feedback missing');
  check(await page.locator('#quiz-score:not([hidden])').count() === 1, 'quiz score not shown');
  await page.locator('[data-qbox="0"]').scrollIntoViewIfNeeded();
  await shot(page, '03-quiz-answered');
  await page.locator('#complete').click();
  await page.waitForTimeout(100);
  check((await page.evaluate(() => location.hash)) === '#lesson-cdn', 'mark complete did not advance to the next lesson');
  await go(page, 'home');
  check((await page.locator('.lesson-row.done').count()) === 1, 'completed lesson not shown on home');
  check(/Continue/.test(await page.locator('.continue .btn').innerText()), 'continue button missing');

  // Review: mixed practice session.
  await go(page, 'review');
  await page.locator('#rv-mixed').click();
  await page.locator('.q-opt').first().click();
  check(await page.locator('#session-next button').count() === 1, 'review session has no next button');
  await shot(page, '04-review-session');

  // Glossary search.
  await go(page, 'glossary');
  await page.fill('#gloss-q', 'quorum');
  check((await page.locator('.gloss-item').count()) === 1, 'glossary search did not filter to 1 result');

  // Labs: drive each one a little.
  await go(page, 'lab-lru-cache');
  await page.locator('#lru-hundred').click();
  check(/\d+%/.test(await page.locator('#lru-stats').innerText()), 'LRU hit rate missing');
  await shot(page, '05-lab-lru');
  await go(page, 'lab-consistent-hashing');
  await page.locator('#ch-add').click();
  check(/Moved on the ring/.test(await page.locator('#ch-compare').innerText()), 'consistent hashing comparison missing');
  await shot(page, '06-lab-ring');
  await go(page, 'lab-token-bucket');
  await page.locator('#tb-burst').click();
  check(/429/.test(await page.locator('#tb-log').innerText()), 'token bucket burst produced no 429');
  await go(page, 'lab-load-balancer');
  await page.locator('#lb-run').click();
  await page.waitForTimeout(1500);
  check(Number(await page.locator('#lb-stats .stat .v').first().innerText()) > 0, 'load balancer sent no requests');
  await shot(page, '07-lab-lb');
  await go(page, 'lab-availability');
  await page.locator('#av-inc-1').click();
  check(/99\.8/.test(await page.locator('#av-total').innerText()), 'availability did not rise with a second app server');
  await go(page, 'lab-estimator');
  check(/5,787\/s/.test(await page.locator('#est-results').innerText()), 'estimator photo preset should give 5,787 reads/s');

  // Options sheet: dark theme + reset confirm.
  await page.locator('#options-open').click();
  await page.locator('[data-theme-choice="dark"]').click();
  check((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'dark theme not applied');
  await shot(page, '08-options-dark');
  await page.locator('#reset-ask').click();
  await page.locator('#reset-do').click();
  await go(page, 'home');
  check((await page.locator('.lesson-row.done').count()) === 0, 'reset did not clear progress');
  await go(page, 'lesson-sharding');
  await shot(page, '09-lesson-dark');
  await page.context().close();
}

// Dark mode via OS preference.
{
  const page = await newPage(390, 'dark');
  await page.goto(base);
  await page.waitForSelector('.lesson-row');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(bg === 'rgb(14, 21, 28)', `OS dark mode not applied (body background ${bg})`);
  await page.context().close();
}

await browser.close();
server.close();
if (failures.length) {
  console.error(`✗ ${failures.length} failure(s):\n  - ` + failures.join('\n  - '));
  process.exit(1);
}
console.log('✓ Smoke test passed: 24 lessons and 6 labs at 360px and 390px, plus quiz, review, glossary, labs, theme and reset flows.');
