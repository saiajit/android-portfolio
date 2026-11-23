// Checks the curriculum and app wiring without a browser. Zero dependencies.
// Usage: node scripts/validate-content.mjs
// Fails (exit 1) on: duplicate ids, missing fields, bad quiz answers, broken
// lesson/lab/glossary links, unbalanced HTML in lesson bodies, scripts missing
// from index.html, or files missing from the service worker's precache list.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const fail = (msg) => errors.push(msg);

// 1. Load scripts in the same order as index.html, inside a sandbox with a fake window.
const html = readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
const sandbox = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const src of scripts) {
  if (src === 'js/store.js' || src === 'js/app.js') continue; // need a DOM; not content
  try {
    vm.runInContext(readFileSync(path.join(root, src), 'utf8'), sandbox, { filename: src });
  } catch (e) {
    fail(`${src}: failed to load: ${e.message}`);
  }
}
const SD = sandbox.SD;
if (!SD) { console.error('SD namespace missing'); process.exit(1); }
SD.finalize();

// 2. Every JS file on disk is loaded by index.html.
const walk = (dir) => readdirSync(path.join(root, dir)).flatMap((f) => {
  const rel = dir + '/' + f;
  return statSync(path.join(root, rel)).isDirectory() ? walk(rel) : [rel];
});
for (const f of walk('js')) if (!scripts.includes(f)) fail(`${f} exists but is not loaded in index.html`);

// 3. Modules and lessons.
const lessonIds = new Set();
const ids = new Set();
for (const m of SD.modules) {
  if (ids.has(m.id)) fail(`duplicate module id ${m.id}`);
  ids.add(m.id);
  for (const k of ['id', 'order', 'title', 'blurb', 'lessons']) if (m[k] == null) fail(`module ${m.id}: missing ${k}`);
  for (const l of m.lessons) {
    const where = `lesson ${l.id}`;
    if (lessonIds.has(l.id)) fail(`duplicate lesson id ${l.id}`);
    lessonIds.add(l.id);
    if (!/^[a-z0-9-]+$/.test(l.id)) fail(`${where}: id must be lowercase letters, digits and hyphens (used in URLs)`);
    for (const k of ['title', 'minutes', 'summary', 'body', 'takeaways', 'quiz']) if (l[k] == null) fail(`${where}: missing ${k}`);
    if (!Array.isArray(l.takeaways) || l.takeaways.length < 2) fail(`${where}: needs at least 2 takeaways`);
    if (!Array.isArray(l.quiz) || l.quiz.length < 2) fail(`${where}: needs at least 2 quiz questions`);
    (l.quiz || []).forEach((q, i) => {
      const qw = `${where} question ${i + 1}`;
      if (!q.q || !q.why) fail(`${qw}: needs q and why`);
      if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 4) fail(`${qw}: needs 2-4 options`);
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options || []).length) fail(`${qw}: answer index out of range`);
      if (new Set(q.options).size !== (q.options || []).length) fail(`${qw}: duplicate options`);
    });
    if (l.lab && !SD.labById[l.lab]) fail(`${where}: lab "${l.lab}" does not exist`);
    checkHtml(l.body, where);
  }
}

// 4. Labs.
const labIds = new Set();
for (const lab of SD.labs) {
  if (labIds.has(lab.id)) fail(`duplicate lab id ${lab.id}`);
  labIds.add(lab.id);
  for (const k of ['title', 'lesson', 'summary', 'intro', 'notice', 'mount']) if (lab[k] == null) fail(`lab ${lab.id}: missing ${k}`);
  if (!SD.lessonById[lab.lesson]) fail(`lab ${lab.id}: lesson "${lab.lesson}" does not exist`);
}

// 5. Glossary.
const terms = new Set();
for (const g of SD.glossary) {
  if (terms.has(g.term.toLowerCase())) fail(`glossary: duplicate term ${g.term}`);
  terms.add(g.term.toLowerCase());
  if (!g.def) fail(`glossary ${g.term}: missing def`);
  if (!SD.lessonById[g.lesson]) fail(`glossary ${g.term}: lesson "${g.lesson}" does not exist`);
}

// 6. Service worker precache covers every shipped asset.
const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
const assets = new Set([...sw.matchAll(/^\s*'([^']+)',?$/gm)].map((m) => m[1]));
for (const f of [...walk('js'), ...walk('css'), ...walk('icons'), 'index.html', 'manifest.webmanifest']) {
  if (!assets.has(f)) fail(`sw.js ASSETS is missing ${f} (it would not work offline)`);
}
for (const a of assets) {
  if (a === './') continue;
  try { statSync(path.join(root, a)); } catch { fail(`sw.js lists ${a}, which does not exist`); }
}

// Minimal tag-balance check for lesson HTML (catches unclosed <li>, <strong>, etc.).
function checkHtml(src, where) {
  const VOID = new Set(['br', 'img', 'hr', 'input', 'meta', 'link', 'source', 'wbr']);
  const stack = [];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g;
  let m;
  while ((m = re.exec(src))) {
    const [, closing, rawName, selfClose] = m;
    const name = rawName.toLowerCase();
    if (VOID.has(name) || selfClose) continue;
    if (!closing) { stack.push(name); continue; }
    const top = stack.pop();
    if (top !== name) { fail(`${where}: HTML mismatch, expected </${top}> but found </${name}>`); return; }
  }
  if (stack.length) fail(`${where}: unclosed <${stack.join('>, <')}>`);
}

const qCount = SD.questions.length;
if (errors.length) {
  console.error(`✗ ${errors.length} problem(s):\n  - ` + errors.join('\n  - '));
  process.exit(1);
}
console.log(`✓ ${SD.modules.length} modules, ${SD.lessons.length} lessons, ${qCount} questions, ${SD.labs.length} labs, ${SD.glossary.length} glossary terms. All checks passed.`);
