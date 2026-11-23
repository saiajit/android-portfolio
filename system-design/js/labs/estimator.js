/* Lab: back-of-the-envelope estimator. Shows the formulas next to the results,
   so the point is the method, not the calculator. */
SD.addLab({
  id: 'estimator',
  title: 'Capacity estimator',
  lesson: 'estimation',
  summary: 'Turn daily users and actions into QPS, storage and bandwidth, with the formula shown for every number.',
  intro: 'Fill in a few assumptions, or start from a preset. Every result shows how it was calculated, so you can do the same on paper.',
  notice: [
    'Change daily users by 10×: every result moves by 10×. Estimates are only as good as their assumptions, so say them out loud.',
    'Look at the read:write ratio first. It decides whether caching (read-heavy) or write throughput (write-heavy) is your main problem.',
    'Storage grows with retention × copies. Keeping data 5 years with 3 copies is 15× a single year\'s raw data.'
  ],
  mount: function (root) {
    var PRESETS = {
      photo: { label: 'Photo app', dau: 10e6, reads: 50, writes: 0.2, item: 500, resp: 500, years: 1, copies: 3, peak: 3 },
      short: { label: 'URL shortener', dau: 10e6, reads: 33, writes: 0.33, item: 0.5, resp: 0.5, years: 5, copies: 3, peak: 3 },
      chat: { label: 'Chat app', dau: 50e6, reads: 120, writes: 40, item: 0.2, resp: 0.2, years: 5, copies: 3, peak: 3 }
    };
    var FIELDS = [
      ['dau', 'Daily active users', 1],
      ['reads', 'Reads per user per day', 0.1],
      ['writes', 'Writes per user per day', 0.01],
      ['item', 'Size of each write (KB)', 0.1],
      ['resp', 'Size of each read response (KB)', 0.1],
      ['years', 'Years of data kept', 1],
      ['copies', 'Copies of data (replicas)', 1],
      ['peak', 'Peak ÷ average traffic', 0.5]
    ];

    root.innerHTML =
      '<div class="field"><span class="label" id="est-preset-label">Start from</span><div class="seg wrap" role="group" aria-labelledby="est-preset-label">' +
      Object.keys(PRESETS).map(function (k) { return '<button type="button" data-preset="' + k + '">' + PRESETS[k].label + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="grid-2">' + FIELDS.map(function (f) {
        return '<div class="field"><label for="est-' + f[0] + '">' + f[1] + '</label><input type="number" inputmode="decimal" min="0" step="' + f[2] + '" id="est-' + f[0] + '"></div>';
      }).join('') + '</div>' +
      '<div class="results" id="est-results" aria-live="polite"></div>' +
      '<div class="verdict-line" id="est-verdict"></div>';

    var inputs = {};
    FIELDS.forEach(function (f) {
      inputs[f[0]] = root.querySelector('#est-' + f[0]);
      inputs[f[0]].addEventListener('input', function () { markPreset(null); compute(); });
    });
    root.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () { load(b.dataset.preset); });
    });

    function markPreset(key) {
      root.querySelectorAll('[data-preset]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.preset === key)); });
    }
    function load(key) {
      var p = PRESETS[key];
      FIELDS.forEach(function (f) { inputs[f[0]].value = p[f[0]]; });
      markPreset(key);
      compute();
    }
    function v(k) { var n = parseFloat(inputs[k].value); return isFinite(n) && n >= 0 ? n : 0; }

    function compute() {
      var F = SD.fmt;
      var dau = v('dau'), reads = v('reads'), writes = v('writes'), item = v('item') * 1000, resp = v('resp') * 1000;
      var years = v('years'), copies = Math.max(1, v('copies')), peak = Math.max(1, v('peak'));
      var readsDay = dau * reads, writesDay = dau * writes;
      var rq = readsDay / 86400, wq = writesDay / 86400;
      var perDay = writesDay * item;
      var total = perDay * 365 * years * copies;
      var egress = rq * resp;
      var ratio = wq > 0 ? rq / wq : Infinity;

      var rows = [
        ['Average read QPS', F.compact(rq) + '/s', F.compact(dau) + ' users × ' + reads + ' reads ÷ 86,400 s'],
        ['Peak read QPS', F.compact(rq * peak) + '/s', 'average × ' + peak],
        ['Average write QPS', F.compact(wq) + '/s', F.compact(dau) + ' users × ' + writes + ' writes ÷ 86,400 s'],
        ['Peak write QPS', F.compact(wq * peak) + '/s', 'average × ' + peak],
        ['Read : write', isFinite(ratio) ? F.compact(ratio) + ' : 1' : 'reads only', 'read QPS ÷ write QPS'],
        ['New data per day', F.bytes(perDay), F.compact(writesDay) + ' writes × ' + F.bytes(item)],
        ['Total storage', F.bytes(total), 'per day × 365 × ' + years + ' yr × ' + copies + ' copies'],
        ['Outgoing bandwidth', F.bytes(egress) + '/s', 'read QPS × ' + F.bytes(resp)]
      ];
      root.querySelector('#est-results').innerHTML = rows.map(function (r) {
        return '<div class="result"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span><span class="f">' + r[2] + '</span></div>';
      }).join('');

      var notes = [];
      if (ratio >= 10) notes.push('<strong>Read-heavy</strong> (' + F.compact(ratio) + ':1): put a cache in front of the database' + (resp >= 50000 ? ' and serve files from a CDN.' : '.'));
      else if (ratio < 1) notes.push('<strong>Write-heavy</strong>: optimize the write path (batching, queues, a write-friendly store).');
      else notes.push('<strong>Balanced</strong> reads and writes: both paths need attention.');
      if (wq * peak > 10000) notes.push('Peak writes are high for a single database primary. Plan for sharding or a store built for heavy writes.');
      if (total > 50e12) notes.push('Total storage is far beyond one machine: partition the data or use object storage.');
      if (egress > 1e9) notes.push('Over 1 GB/s of outgoing traffic: a CDN is close to mandatory.');
      root.querySelector('#est-verdict').innerHTML = notes.join(' ');
    }

    load('photo');
    return function () {};
  }
});
