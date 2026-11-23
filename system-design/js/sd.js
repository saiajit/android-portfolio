/* Global namespace + registries. Content and lab files register themselves here,
   then app.js calls SD.finalize() to build the ordered lesson list.
   Classic scripts (not ES modules) so the app also works when opened from file://. */
(function () {
  'use strict';
  var SD = (window.SD = window.SD || {});

  SD.modules = [];
  SD.labs = [];
  SD.glossary = [];

  SD.addModule = function (mod) { SD.modules.push(mod); };
  SD.addLab = function (lab) { SD.labs.push(lab); };
  SD.addGlossary = function (items) { SD.glossary = SD.glossary.concat(items); };

  SD.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* Build the flat, ordered lesson list with display numbers ("2.3"),
     prev/next links and stable question ids ("caching:0"). */
  SD.finalize = function () {
    SD.modules.sort(function (a, b) { return a.order - b.order; });
    SD.lessons = [];
    SD.lessonById = {};
    SD.labById = {};
    SD.questions = [];
    SD.modules.forEach(function (mod, mi) {
      mod.number = mi + 1;
      mod.lessons.forEach(function (lesson, li) {
        lesson.module = mod;
        lesson.number = mod.number + '.' + (li + 1);
        (lesson.quiz || []).forEach(function (q, qi) {
          q.id = lesson.id + ':' + qi;
          q.lesson = lesson;
          SD.questions.push(q);
        });
        SD.lessons.push(lesson);
        SD.lessonById[lesson.id] = lesson;
      });
    });
    SD.lessons.forEach(function (lesson, i) {
      lesson.prev = SD.lessons[i - 1] || null;
      lesson.next = SD.lessons[i + 1] || null;
    });
    SD.labs.forEach(function (lab) { SD.labById[lab.id] = lab; });
    SD.glossary.sort(function (a, b) { return a.term.localeCompare(b.term); });
  };

  /* Number formatting helpers shared by labs */
  SD.fmt = {
    int: function (n) { return Math.round(n).toLocaleString('en-US'); },
    compact: function (n) {
      var abs = Math.abs(n);
      if (abs >= 1e12) return trim(n / 1e12) + 'T';
      if (abs >= 1e9) return trim(n / 1e9) + 'B';
      if (abs >= 1e6) return trim(n / 1e6) + 'M';
      if (abs >= 1e4) return trim(n / 1e3) + 'K';
      if (abs >= 100) return Math.round(n).toLocaleString('en-US');
      return trim(n);
    },
    bytes: function (b) {
      var units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];
      var i = 0;
      while (Math.abs(b) >= 1000 && i < units.length - 1) { b /= 1000; i++; }
      return trim(b) + ' ' + units[i];
    },
    pct: function (x, digits) { return (x * 100).toFixed(digits == null ? 1 : digits) + '%'; },
    duration: function (seconds) {
      if (seconds >= 86400 * 2) return trim(seconds / 86400) + ' days';
      if (seconds >= 3600) return trim(seconds / 3600) + ' hours';
      if (seconds >= 60) return trim(seconds / 60) + ' min';
      return trim(seconds) + ' s';
    }
  };
  function trim(n) {
    var abs = Math.abs(n);
    var d = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
    return String(Number(n.toFixed(d)));
  }
})();
