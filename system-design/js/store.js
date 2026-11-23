/* Progress store. Everything lives in localStorage on this device only.
   Storage can be unavailable (private mode, blocked site data, embedded previews),
   so every read and write is wrapped and the app keeps working from memory. */
(function () {
  'use strict';
  var KEY = 'sd-field-guide:v1';
  var defaults = function () {
    return { done: {}, quiz: {}, last: null, theme: 'system', textScale: 1 };
  };
  var state = defaults();

  try {
    var raw = window.localStorage.getItem(KEY);
    if (raw) {
      var saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') state = Object.assign(defaults(), saved);
    }
  } catch (e) { /* storage blocked or corrupt: start fresh in memory */ }

  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  SD.store = {
    get: function () { return state; },
    isDone: function (id) { return !!state.done[id]; },
    setDone: function (id, value) {
      if (value) state.done[id] = Date.now(); else delete state.done[id];
      save();
    },
    doneCount: function () {
      return SD.lessons.filter(function (l) { return state.done[l.id]; }).length;
    },
    setLast: function (id) { state.last = id; save(); },
    /* Per-question history: how often right/wrong, and whether the latest attempt was right.
       A question is "missed" (shows up in Review) while its latest attempt was wrong. */
    recordAnswer: function (qid, correct) {
      var r = state.quiz[qid] || { right: 0, wrong: 0, lastCorrect: null, at: 0 };
      if (correct) r.right++; else r.wrong++;
      r.lastCorrect = correct;
      r.at = Date.now();
      state.quiz[qid] = r;
      save();
    },
    answer: function (qid) { return state.quiz[qid] || null; },
    setPref: function (k, v) { state[k] = v; save(); },
    reset: function () {
      var keep = { theme: state.theme, textScale: state.textScale };
      state = Object.assign(defaults(), keep);
      save();
    }
  };
})();
