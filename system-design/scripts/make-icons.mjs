// Renders icons/icon.svg to the PNG sizes the web app manifest and iOS need.
// Usage: node scripts/make-icons.mjs   (needs Playwright with Chromium)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(path.join(root, 'icons/icon.svg'), 'utf8');
const dataUri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

const targets = [
  { file: 'icon-192.png', size: 192, inset: 0, bg: 'transparent' },
  { file: 'icon-512.png', size: 512, inset: 0, bg: 'transparent' },
  { file: 'apple-touch-icon.png', size: 180, inset: 0, bg: '#16212B' },
  // Maskable icons get cropped to a circle or squircle: keep the artwork inside the central ~80%.
  { file: 'icon-maskable-512.png', size: 512, inset: 0.14, bg: '#16212B' }
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  const pad = Math.round(t.size * t.inset);
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(`<html><body style="margin:0;background:${t.bg}">
    <img src="${dataUri}" style="display:block;width:${t.size - pad * 2}px;height:${t.size - pad * 2}px;margin:${pad}px"></body></html>`);
  await page.screenshot({ path: path.join(root, 'icons', t.file), omitBackground: t.bg === 'transparent' });
  console.log('wrote icons/' + t.file);
}
await browser.close();
