/* Lab: token bucket rate limiter. Teaches: bursts up to capacity B are allowed,
   the long-run rate is capped at R, and rejected requests get 429 + Retry-After. */
SD.addLab({
  id: 'token-bucket',
  title: 'Token bucket rate limiter',
  lesson: 'rate-limiting',
  summary: 'Spend tokens with single requests and bursts, tune capacity and refill rate, and watch 429s appear.',
  intro: 'Each request spends one token. Tokens refill at a steady rate, up to the bucket\'s capacity. With no token left, the request is rejected with 429 Too Many Requests.',
  notice: [
    'A full bucket lets a burst through at once: with capacity 5, a burst of 10 gets 5 accepted and 5 rejected.',
    'Turn on steady traffic at 2 requests per second with a refill of 1 per second. About half the requests fail once the stored tokens run out: the long-run rate can\'t beat the refill rate.',
    'Capacity controls how bursty clients may be. Refill rate controls their average. Real APIs set both.'
  ],
  mount: function (root) {
    var st = { cap: 5, rate: 1, tokens: 5, allowed: 0, rejected: 0, log: [], auto: false, last: null, nextAuto: 0 };
    var lastTick = performance.now();

    root.innerHTML =
      '<div class="grid-2">' +
      '<div class="field"><label for="tb-cap">Capacity (burst size)</label><div class="field-row"><input type="range" id="tb-cap" min="1" max="20" value="5"><output id="tb-cap-out"></output></div></div>' +
      '<div class="field"><label for="tb-rate">Refill rate</label><div class="field-row"><input type="range" id="tb-rate" min="0.5" max="5" step="0.5" value="1"><output id="tb-rate-out"></output></div></div>' +
      '</div>' +
      '<div class="bucket-wrap"><div class="bucket" id="tb-bucket" aria-hidden="true"></div>' +
      '<div class="bucket-meta"><span class="big" id="tb-count"></span><span class="hint" id="tb-sub"></span></div></div>' +
      '<div class="controls">' +
      '<button type="button" class="btn primary small" id="tb-one">Send 1 request</button>' +
      '<button type="button" class="btn small" id="tb-burst">Burst of 10</button>' +
      '<button type="button" class="btn small" id="tb-auto">Steady 2 per second</button>' +
      '<button type="button" class="btn ghost small" id="tb-reset">Reset</button>' +
      '</div>' +
      '<div id="tb-last" class="verdict-line" aria-live="polite">Send a request to see the response.</div>' +
      '<div class="stats" id="tb-stats"></div>' +
      '<div class="log" id="tb-log" aria-label="Recent responses"></div>';

    var capIn = root.querySelector('#tb-cap'), rateIn = root.querySelector('#tb-rate');
    capIn.addEventListener('input', function () { st.cap = Number(capIn.value); st.tokens = Math.min(st.tokens, st.cap); render(); });
    rateIn.addEventListener('input', function () { st.rate = Number(rateIn.value); render(); });
    root.querySelector('#tb-one').addEventListener('click', function () { send(); render(); });
    root.querySelector('#tb-burst').addEventListener('click', function () { for (var i = 0; i < 10; i++) send(); render(); });
    root.querySelector('#tb-auto').addEventListener('click', function () { st.auto = !st.auto; st.nextAuto = performance.now(); render(); });
    root.querySelector('#tb-reset').addEventListener('click', function () {
      st.tokens = st.cap; st.allowed = 0; st.rejected = 0; st.log = []; st.last = null; st.auto = false; render();
    });

    function send() {
      if (st.tokens >= 1) {
        st.tokens -= 1; st.allowed++;
        st.last = { ok: true };
      } else {
        st.rejected++;
        st.last = { ok: false, retry: (1 - st.tokens) / st.rate };
      }
      st.log.unshift(st.last.ok);
      if (st.log.length > 24) st.log.pop();
    }

    function tick() {
      var now = performance.now();
      var dt = (now - lastTick) / 1000;
      lastTick = now;
      st.tokens = Math.min(st.cap, st.tokens + st.rate * dt);
      if (st.auto) {
        while (now >= st.nextAuto) { send(); st.nextAuto += 500; }
      }
      render();
    }

    function render() {
      root.querySelector('#tb-cap-out').textContent = st.cap + ' tokens';
      root.querySelector('#tb-rate-out').textContent = st.rate + ' / s';
      var full = Math.floor(st.tokens + 1e-9);
      var html = '';
      for (var i = 0; i < full; i++) html += '<span class="token"></span>';
      if (full < st.cap && st.tokens - full > 0.05) html += '<span class="token partial"></span>';
      root.querySelector('#tb-bucket').innerHTML = html;
      root.querySelector('#tb-count').textContent = st.tokens.toFixed(1) + ' / ' + st.cap;
      root.querySelector('#tb-sub').textContent = 'tokens available · refills ' + st.rate + ' per second';
      root.querySelector('#tb-auto').textContent = st.auto ? 'Stop steady traffic' : 'Steady 2 per second';
      root.querySelector('#tb-auto').setAttribute('aria-pressed', String(st.auto));
      if (st.last) {
        root.querySelector('#tb-last').innerHTML = st.last.ok
          ? '<span class="pill good">200 OK</span> Allowed. One token spent.'
          : '<span class="pill bad">429 Too Many Requests</span> Retry-After: ' + st.last.retry.toFixed(1) + ' s';
      }
      root.querySelector('#tb-stats').innerHTML =
        stat('Allowed', st.allowed, 'good') + stat('Rejected (429)', st.rejected, st.rejected ? 'bad' : '') +
        stat('Long-run max', st.rate + '/s');
      root.querySelector('#tb-log').innerHTML = st.log.map(function (ok) {
        return '<span class="pill ' + (ok ? 'good' : 'bad') + '">' + (ok ? '200' : '429') + '</span>';
      }).join('');
    }
    function stat(k, v, cls) { return '<div class="stat"><span class="k">' + k + '</span><span class="v ' + (cls || '') + '">' + v + '</span></div>'; }

    render();
    var timer = setInterval(tick, 100);
    return function () { clearInterval(timer); };
  }
});
