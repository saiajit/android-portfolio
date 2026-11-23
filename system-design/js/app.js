/* App shell: hash router, views (Learn, Lesson, Labs, Lab, Review, Glossary),
   the quiz component and the reading-options sheet.
   Routes are plain hash names (#labs, #lesson-caching) with no slashes, which
   also keeps links working when the page is embedded in a viewer that strips paths. */
(function () {
  'use strict';
  const esc = SD.esc;
  const view = document.getElementById('view');
  const store = SD.store;
  let cleanup = null;
  let firstRoute = true;

  SD.finalize();
  applyTheme();
  applyTextScale();

  /* ---------------- Router ---------------- */
  function route() {
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    const h = decodeURIComponent(location.hash.slice(1));
    let tab = 'home';
    if (h.startsWith('lesson-') && SD.lessonById[h.slice(7)]) {
      renderLesson(SD.lessonById[h.slice(7)]);
    } else if (h.startsWith('lab-') && SD.labById[h.slice(4)]) {
      renderLab(SD.labById[h.slice(4)]);
      tab = 'labs';
    } else if (h === 'labs') {
      renderLabs(); tab = 'labs';
    } else if (h === 'review') {
      renderReview(); tab = 'review';
    } else if (h === 'glossary') {
      renderGlossary(); tab = 'glossary';
    } else {
      renderHome();
    }
    document.querySelectorAll('.tabbar a').forEach((a) => {
      if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (!firstRoute) {
      window.scrollTo(0, 0);
      view.focus({ preventScroll: true });
    }
    firstRoute = false;
  }
  window.addEventListener('hashchange', route);
  // Tapping the tab you're already on returns to that tab's start (e.g. leaves a review session).
  document.querySelector('.tabbar').addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (a && a.getAttribute('href') === (location.hash || '#home')) { e.preventDefault(); route(); }
  });

  /* ---------------- Learn (home) ---------------- */
  function renderHome() {
    const total = SD.lessons.length;
    const done = store.doneCount();
    const last = SD.lessonById[store.get().last];
    const firstOpen = SD.lessons.find((l) => !store.isDone(l.id));
    const target = last && !store.isDone(last.id) ? last : firstOpen;
    const started = done > 0 || !!last;

    let cta;
    if (!target) {
      cta = '<p class="lede">You have finished every lesson. Keep it fresh with a few questions in Review.</p>' +
        '<a class="btn primary" href="#review">Go to Review</a>';
    } else {
      cta = `<div class="continue"><a class="btn primary" href="#lesson-${target.id}">
        <span>${started ? 'Continue' : 'Start'}: ${esc(target.number)} ${esc(target.title)}</span><span aria-hidden="true">→</span></a></div>`;
    }

    const modules = SD.modules.map((m) => {
      const mDone = m.lessons.filter((l) => store.isDone(l.id)).length;
      const rows = m.lessons.map((l) => {
        const cls = 'lesson-row' + (store.isDone(l.id) ? ' done' : '') + (target && l.id === target.id ? ' next' : '');
        return `<li><a class="${cls}" href="#lesson-${l.id}">
          <span class="tick" aria-hidden="true"></span>
          <span class="idx">${l.number}</span>
          <span class="t">${esc(l.title)}${store.isDone(l.id) ? '<span class="sr-only"> (completed)</span>' : ''}</span>
          <span class="m">${l.minutes} min</span></a></li>`;
      }).join('');
      return `<section class="module${mDone === m.lessons.length ? ' complete' : ''}" aria-labelledby="mod-${m.id}">
        <div class="module-head">
          <span class="module-num" aria-hidden="true">${m.number}</span>
          <div><h2 id="mod-${m.id}">${esc(m.title)}</h2><p>${esc(m.blurb)}</p></div>
          <span class="module-count">${mDone}/${m.lessons.length}</span>
        </div>
        <ol class="lesson-list">${rows}</ol>
      </section>`;
    }).join('');

    const minutes = SD.lessons.reduce((s, l) => s + l.minutes, 0);
    view.innerHTML = `
      <section class="hero">
        <p class="eyebrow">System design · from the basics</p>
        <h1 class="page-title">From one server to millions of users</h1>
        <div class="progress-line">
          <div class="progress-meta"><span><strong>${done}</strong> of ${total} lessons done</span><span>${SD.modules.length} modules · about ${Math.round(minutes / 60 * 10) / 10} hours</span></div>
          <div class="bar" role="progressbar" aria-label="Lessons completed" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><span style="width:${(done / total) * 100}%"></span></div>
        </div>
        ${cta}
      </section>
      ${modules}
      <footer class="home-foot">
        <p><strong>How to use this guide.</strong> Read one short lesson, answer its questions, then try the lab if it has one. Every few days, spend five minutes in Review: pulling answers from memory is what makes them stick.</p>
        <p>Your progress is saved in this browser only.</p>
      </footer>`;
  }

  /* ---------------- Lesson ---------------- */
  function renderLesson(lesson) {
    store.setLast(lesson.id);
    const mod = lesson.module;
    const lab = lesson.lab && SD.labById[lesson.lab];
    const past = lesson.quiz.map((q) => store.answer(q.id)).filter(Boolean);
    const pastNote = past.length === lesson.quiz.length
      ? `Last time: ${past.filter((r) => r.lastCorrect).length}/${past.length}` : `${lesson.quiz.length} questions`;

    view.innerHTML = `
      <article class="lesson">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Learn</a><span aria-hidden="true">/</span><span>${mod.number}. ${esc(mod.title)}</span></nav>
        <header class="lesson-head">
          <p class="eyebrow">Lesson ${lesson.number} · ${lesson.minutes} min read</p>
          <h1 class="page-title">${esc(lesson.title)}</h1>
          <p class="lede">${esc(lesson.summary)}</p>
        </header>
        <div class="prose">${lesson.body}</div>
        <aside class="takeaways" aria-labelledby="takeaways-title">
          <h2 id="takeaways-title">Key takeaways</h2>
          <ul>${lesson.takeaways.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        </aside>
        ${lab ? `<a class="lab-link" href="#lab-${lab.id}"><span><span class="eyebrow">Hands-on lab</span><strong>${esc(lab.title)}</strong></span><span class="arrow" aria-hidden="true">→</span></a>` : ''}
        <section class="quiz" aria-labelledby="quiz-title">
          <div class="quiz-head"><h2 class="section-title" id="quiz-title">Check yourself</h2><span class="note">${pastNote}</span></div>
          <div id="quiz-body"></div>
        </section>
        <div class="lesson-actions" id="lesson-actions"></div>
        <nav class="pager" aria-label="Previous and next lesson">
          ${lesson.prev ? `<a class="prev" href="#lesson-${lesson.prev.id}"><span class="eyebrow">← ${lesson.prev.number}</span><span class="pt">${esc(lesson.prev.title)}</span></a>` : ''}
          ${lesson.next ? `<a class="next" href="#lesson-${lesson.next.id}"><span class="eyebrow">${lesson.next.number} →</span><span class="pt">${esc(lesson.next.title)}</span></a>` : ''}
        </nav>
      </article>`;
    wrapTables(view);
    mountQuiz(view.querySelector('#quiz-body'), lesson.quiz);
    renderLessonActions(lesson);
  }

  function renderLessonActions(lesson) {
    const box = view.querySelector('#lesson-actions');
    if (!box) return;
    if (!store.isDone(lesson.id)) {
      box.innerHTML = `<button type="button" class="btn primary block" id="complete">Mark complete${lesson.next ? ' and continue' : ''}</button>`;
      box.querySelector('#complete').addEventListener('click', () => {
        store.setDone(lesson.id, true);
        toast(`Lesson ${lesson.number} complete`);
        location.hash = lesson.next ? 'lesson-' + lesson.next.id : 'home';
      });
    } else {
      box.innerHTML = `
        <div class="quiz-score"><span><span class="pill good">Completed</span></span>
          <button type="button" class="btn ghost small" id="undo">Mark as not done</button></div>
        ${lesson.next ? `<a class="btn primary block" href="#lesson-${lesson.next.id}">Next: ${esc(lesson.next.title)}</a>` : '<a class="btn primary block" href="#review">Review what you learned</a>'}`;
      box.querySelector('#undo').addEventListener('click', () => {
        store.setDone(lesson.id, false);
        renderLessonActions(lesson);
      });
    }
  }

  /* ---------------- Quiz component ---------------- */
  // Options are shuffled on every render so the right answer isn't always in the
  // same slot. Purely numeric option lists keep their natural order.
  function arrange(q) {
    const items = q.options.map((text, i) => ({ text, correct: i === q.answer }));
    const numeric = q.options.every((o) => /\d/.test(o) && o.length <= 16);
    if (!numeric) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
    }
    return items;
  }

  function questionMarkup(q, qi, total, items, showSource) {
    return `<div class="q" data-qbox="${qi}">
      <p class="q-text"><span class="q-num">Question ${qi + 1} of ${total}</span>${esc(q.q)}</p>
      <div class="q-options">${items.map((it, oi) => `
        <button type="button" class="q-opt" data-q="${qi}" data-o="${oi}"><span class="key">${'ABCD'[oi]}</span><span>${esc(it.text)}</span></button>`).join('')}
      </div>
      <div class="q-feedback" aria-live="polite"></div>
      ${showSource ? `<p class="from-lesson">From lesson ${q.lesson.number}: <a href="#lesson-${q.lesson.id}">${esc(q.lesson.title)}</a></p>` : ''}
    </div>`;
  }

  function reveal(box, q, items, chosen) {
    const ok = items[chosen].correct;
    box.querySelectorAll('.q-opt').forEach((b, oi) => {
      b.disabled = true;
      if (items[oi].correct) b.classList.add('correct');
      else if (oi === chosen) b.classList.add('wrong');
      else b.classList.add('dim');
    });
    box.querySelector('.q-feedback').innerHTML = `<div class="q-why">
      <span class="verdict ${ok ? 'ok' : 'no'}">${ok ? 'Correct.' : 'Not quite.'}</span>${esc(q.why)}</div>`;
    store.recordAnswer(q.id, ok);
    return ok;
  }

  // Lesson mode: all questions on the page.
  function mountQuiz(el, questions) {
    const arranged = questions.map(arrange);
    let answered = 0, correct = 0;
    el.innerHTML = questions.map((q, i) => questionMarkup(q, i, questions.length, arranged[i], false)).join('') +
      '<div class="quiz-score" id="quiz-score" hidden></div>';
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('.q-opt');
      if (!btn || btn.disabled) return;
      const qi = Number(btn.dataset.q);
      if (reveal(el.querySelector(`[data-qbox="${qi}"]`), questions[qi], arranged[qi], Number(btn.dataset.o))) correct++;
      answered++;
      if (answered === questions.length) {
        const score = el.querySelector('#quiz-score');
        const msg = correct === questions.length ? 'All correct.' : 'Missed questions wait for you in Review.';
        score.innerHTML = `<span><strong>${correct}/${questions.length}</strong> &nbsp;${msg}</span>
          <button type="button" class="btn ghost small" id="quiz-again">Try again</button>`;
        score.hidden = false;
        score.querySelector('#quiz-again').addEventListener('click', () => mountQuizFresh(el, questions));
      }
    });
  }
  function mountQuizFresh(el, questions) {
    const fresh = el.cloneNode(false);
    el.replaceWith(fresh);
    mountQuiz(fresh, questions);
  }

  /* ---------------- Labs ---------------- */
  function labOrder(lab) { return SD.lessons.indexOf(SD.lessonById[lab.lesson]); }

  function renderLabs() {
    const labs = SD.labs.slice().sort((a, b) => labOrder(a) - labOrder(b));
    view.innerHTML = `
      <header><p class="eyebrow">Hands-on</p><h1 class="page-title">Labs</h1>
      <p class="lede">Small simulations of the ideas that are easier to see than to read about. Each one takes a few minutes.</p></header>
      <ul class="card-list two">${labs.map((lab) => {
        const l = SD.lessonById[lab.lesson];
        return `<li><a class="lab-card" href="#lab-${lab.id}">
          <span class="eyebrow">With lesson ${l.number}</span>
          <h2>${esc(lab.title)}</h2><p>${esc(lab.summary)}</p></a></li>`;
      }).join('')}</ul>`;
  }

  function renderLab(lab) {
    const lesson = SD.lessonById[lab.lesson];
    view.innerHTML = `
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#labs">Labs</a><span aria-hidden="true">/</span><span>${esc(lab.title)}</span></nav>
      <header><p class="eyebrow">Lab · with lesson ${lesson.number}</p><h1 class="page-title">${esc(lab.title)}</h1>
      <p class="lab-intro">${esc(lab.intro)}</p></header>
      <div class="lab-stage" id="lab-stage"></div>
      <section class="lab-notice" aria-labelledby="notice-title"><h2 id="notice-title">What to notice</h2>
      <ul>${lab.notice.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></section>
      <a class="lab-link" href="#lesson-${lesson.id}"><span><span class="eyebrow">Read the lesson</span><strong>${lesson.number} ${esc(lesson.title)}</strong></span><span class="arrow" aria-hidden="true">→</span></a>`;
    const stop = lab.mount(view.querySelector('#lab-stage'));
    cleanup = typeof stop === 'function' ? stop : null;
  }

  /* ---------------- Review ---------------- */
  function renderReview() {
    const st = store.get();
    const answered = SD.questions.filter((q) => st.quiz[q.id]);
    const missed = SD.questions
      .filter((q) => st.quiz[q.id] && st.quiz[q.id].lastCorrect === false)
      .sort((a, b) => st.quiz[b.id].wrong - st.quiz[a.id].wrong || st.quiz[a.id].at - st.quiz[b.id].at);
    let right = 0, wrong = 0;
    answered.forEach((q) => { right += st.quiz[q.id].right; wrong += st.quiz[q.id].wrong; });
    const attempts = right + wrong;
    const doneLessons = SD.lessons.filter((l) => store.isDone(l.id));
    const pool = doneLessons.length ? doneLessons.flatMap((l) => l.quiz) : SD.questions;
    const mixCount = Math.min(5, pool.length);

    view.innerHTML = `
      <header><p class="eyebrow">Practice</p><h1 class="page-title">Review</h1>
      <p class="lede">Answering from memory, a few days after reading, is one of the most reliable ways to remember something. Five minutes here beats rereading a lesson.</p></header>
      <div class="stats review-stats">
        <div class="stat"><span class="k">Questions seen</span><span class="v">${answered.length}/${SD.questions.length}</span></div>
        <div class="stat"><span class="k">Accuracy</span><span class="v">${attempts ? SD.fmt.pct(right / attempts, 0) : '–'}</span></div>
        <div class="stat"><span class="k">To retry</span><span class="v ${missed.length ? 'bad' : ''}">${missed.length}</span></div>
      </div>
      <div class="review-card">
        <h2>Retry missed questions</h2>
        <p>${missed.length ? `${missed.length} question${missed.length > 1 ? 's' : ''} you got wrong last time. Get one right and it leaves this list.` : 'Nothing to retry. Questions you answer wrongly in lessons show up here.'}</p>
        <button type="button" class="btn primary" id="rv-missed" ${missed.length ? '' : 'disabled'}>Retry ${Math.min(missed.length, 10) || ''} missed</button>
      </div>
      <div class="review-card">
        <h2>Mixed practice</h2>
        <p>${doneLessons.length ? `${mixCount} random questions from the ${doneLessons.length} lesson${doneLessons.length > 1 ? 's' : ''} you've completed.` : `${mixCount} random questions from the whole guide. Complete lessons to focus this on what you've studied.`}</p>
        <button type="button" class="btn" id="rv-mixed">Start ${mixCount} questions</button>
      </div>`;
    view.querySelector('#rv-missed').addEventListener('click', () => startSession(missed.slice(0, 10), 'Retry missed questions'));
    view.querySelector('#rv-mixed').addEventListener('click', () => startSession(sample(pool, mixCount), 'Mixed practice'));
  }

  function sample(arr, n) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, n);
  }

  // One question at a time, phone-sized. Not a route: the hash stays #review.
  function startSession(questions, title) {
    let i = 0, correct = 0;
    const show = () => {
      if (i >= questions.length) return finish();
      const q = questions[i];
      const items = arrange(q);
      view.innerHTML = `
        <p class="eyebrow">${esc(title)}</p>
        <div class="session-progress"><span>${i + 1} / ${questions.length}</span>
          <div class="bar"><span style="width:${(i / questions.length) * 100}%"></span></div></div>
        ${questionMarkup(q, 0, 1, items, true).replace('Question 1 of 1', 'Question ' + (i + 1))}
        <div class="lesson-actions" id="session-next"></div>`;
      view.querySelectorAll('.q-opt').forEach((btn) => btn.addEventListener('click', () => {
        if (btn.disabled) return;
        if (reveal(view.querySelector('[data-qbox="0"]'), q, items, Number(btn.dataset.o))) correct++;
        const last = i === questions.length - 1;
        const next = view.querySelector('#session-next');
        next.innerHTML = `<button type="button" class="btn primary block">${last ? 'See results' : 'Next question'}</button>`;
        next.querySelector('button').addEventListener('click', () => { i++; show(); window.scrollTo(0, 0); });
        next.querySelector('button').focus({ preventScroll: true });
      }));
    };
    const finish = () => {
      view.innerHTML = `
        <p class="eyebrow">${esc(title)}</p>
        <h1 class="page-title">${correct} of ${questions.length} correct</h1>
        <p class="lede">${correct === questions.length ? 'Clean sweep.' : 'Missed questions stay in your retry list until you get them right.'}</p>
        <div class="lesson-actions">
          <button type="button" class="btn primary block" id="rv-back">Back to Review</button>
        </div>`;
      view.querySelector('#rv-back').addEventListener('click', renderReview);
    };
    show();
    window.scrollTo(0, 0);
  }

  /* ---------------- Glossary ---------------- */
  function renderGlossary() {
    view.innerHTML = `
      <header><p class="eyebrow">Reference</p><h1 class="page-title">Glossary</h1>
      <p class="lede">${SD.glossary.length} terms in plain words, each linked to the lesson that explains it.</p></header>
      <div class="search"><label class="sr-only" for="gloss-q">Search terms</label>
        <input type="search" id="gloss-q" placeholder="Search, e.g. cache or quorum" autocomplete="off"></div>
      <dl class="gloss" id="gloss-list"></dl>`;
    const list = view.querySelector('#gloss-list');
    const input = view.querySelector('#gloss-q');
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      const items = SD.glossary.filter((g) => !q || g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q));
      list.innerHTML = items.length ? items.map((g) => {
        const l = SD.lessonById[g.lesson];
        return `<div class="gloss-item"><dt>${esc(g.term)}</dt><dd>${esc(g.def)} <a href="#lesson-${l.id}">Lesson ${l.number} →</a></dd></div>`;
      }).join('') : `<p class="empty">No terms match "${esc(input.value)}".</p>`;
    };
    input.addEventListener('input', draw);
    draw();
  }

  /* ---------------- Helpers ---------------- */
  function wrapTables(root) {
    root.querySelectorAll('.prose table').forEach((t) => {
      if (t.parentElement.classList.contains('table-wrap')) return;
      const w = document.createElement('div');
      w.className = 'table-wrap';
      t.replaceWith(w);
      w.appendChild(t);
    });
  }

  let toastTimer = null;
  function toast(msg) {
    let el = document.querySelector('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  /* ---------------- Reading options ---------------- */
  const SCALES = [0.9, 1, 1.1, 1.2, 1.35];
  function applyTheme() {
    const t = store.get().theme;
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
    document.querySelectorAll('[data-theme-choice]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeChoice === (t || 'system'))));
  }
  function applyTextScale() {
    const s = store.get().textScale || 1;
    document.documentElement.style.setProperty('--text-scale', s);
    const out = document.getElementById('text-size-value');
    if (out) out.textContent = Math.round(s * 100) + '%';
  }

  const sheet = document.getElementById('options');
  const backdrop = document.getElementById('options-backdrop');
  const opener = document.getElementById('options-open');
  function openSheet() {
    sheet.hidden = false; backdrop.hidden = false;
    document.getElementById('reset-confirm').hidden = true;
    document.getElementById('reset-ask').hidden = false;
    sheet.querySelector('#options-close').focus();
  }
  function closeSheet() {
    sheet.hidden = true; backdrop.hidden = true;
    opener.focus();
  }
  opener.addEventListener('click', openSheet);
  document.getElementById('options-close').addEventListener('click', closeSheet);
  backdrop.addEventListener('click', closeSheet);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
  document.querySelectorAll('[data-theme-choice]').forEach((b) => b.addEventListener('click', () => {
    store.setPref('theme', b.dataset.themeChoice);
    applyTheme();
  }));
  document.getElementById('text-smaller').addEventListener('click', () => stepScale(-1));
  document.getElementById('text-larger').addEventListener('click', () => stepScale(1));
  function stepScale(d) {
    const cur = SCALES.indexOf(store.get().textScale);
    const next = SCALES[Math.max(0, Math.min(SCALES.length - 1, (cur < 0 ? 1 : cur) + d))];
    store.setPref('textScale', next);
    applyTextScale();
  }
  document.getElementById('reset-ask').addEventListener('click', () => {
    document.getElementById('reset-ask').hidden = true;
    document.getElementById('reset-confirm').hidden = false;
    document.getElementById('reset-cancel').focus();
  });
  document.getElementById('reset-cancel').addEventListener('click', () => {
    document.getElementById('reset-confirm').hidden = true;
    document.getElementById('reset-ask').hidden = false;
  });
  document.getElementById('reset-do').addEventListener('click', () => {
    store.reset();
    closeSheet();
    toast('Progress cleared');
    route();
  });

  /* ---------------- Offline support ---------------- */
  // Only when served over http(s) as a top-level page; embedded previews can't use service workers.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && window.self === window.top) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  route();
})();
