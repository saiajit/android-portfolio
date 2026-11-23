/* Lab: load balancer. Real-time simulation of 3 servers behind a load balancer.
   Teaches: round robin is fair by count, not by work; least connections adapts;
   health checks take time to notice a dead server. */
SD.addLab({
  id: 'load-balancer',
  title: 'Load balancer',
  lesson: 'load-balancing',
  summary: 'Send traffic to three servers, compare round robin, least connections and random, and knock a server out.',
  intro: 'A request arrives every 0.3 seconds. Most are quick (about 1 s). One in five is heavy (8 s). Pick an algorithm, start the traffic, and watch how evenly the work spreads.',
  notice: [
    'With round robin, heavy requests pile up on whichever server happens to get them. The average imbalance stays high.',
    'Switch to least connections: new requests avoid busy servers, so the imbalance drops.',
    'Press "Fail" on a server. Until the next health check (every 2 s) the load balancer still sends it traffic, and those requests fail. After the check, it is skipped.'
  ],
  mount: function (root) {
    var ALGOS = [['rr', 'Round robin'], ['lc', 'Least connections'], ['random', 'Random']];
    var ARRIVAL_MS = 300, HEALTH_MS = 2000, HEAVY_P = 0.2, HEAVY_MS = 8000;
    var state;

    function reset() {
      state = {
        algo: state ? state.algo : 'rr',
        running: false,
        rr: 0,
        servers: [1, 2, 3].map(function (i) {
          return { name: 'S' + i, color: 'var(--s' + i + ')', up: true, healthy: true, jobs: [], done: 0 };
        }),
        sent: 0, failed: 0, imbalanceSum: 0, ticks: 0,
        nextArrival: 0, nextHealth: performance.now() + HEALTH_MS
      };
    }
    reset();

    root.innerHTML =
      '<div class="field"><span class="label" id="lb-algo-label">Algorithm</span>' +
      '<div class="seg wrap" role="group" aria-labelledby="lb-algo-label">' +
      ALGOS.map(function (a) { return '<button type="button" data-algo="' + a[0] + '">' + a[1] + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="controls">' +
      '<button type="button" class="btn primary small" id="lb-run">Start traffic</button>' +
      '<button type="button" class="btn small" id="lb-burst">Burst of 10</button>' +
      '<button type="button" class="btn ghost small" id="lb-reset">Reset</button>' +
      '</div>' +
      '<div class="servers" id="lb-servers"></div>' +
      '<div class="legend"><span><i class="slot" aria-hidden="true"></i> Quick request</span><span><i class="slot heavy" aria-hidden="true"></i> Heavy request</span></div>' +
      '<div class="stats" id="lb-stats"></div>' +
      '<p class="hint">Stats reset when you switch algorithm, so you can compare them fairly.</p>';

    var serversEl = root.querySelector('#lb-servers');
    var statsEl = root.querySelector('#lb-stats');
    var runBtn = root.querySelector('#lb-run');

    root.querySelectorAll('[data-algo]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.algo = b.dataset.algo;
        state.sent = 0; state.failed = 0; state.imbalanceSum = 0; state.ticks = 0;
        render();
      });
    });
    runBtn.addEventListener('click', function () {
      state.running = !state.running;
      state.nextArrival = performance.now();
      render();
    });
    root.querySelector('#lb-burst').addEventListener('click', function () {
      for (var i = 0; i < 10; i++) dispatch(performance.now());
      render();
    });
    root.querySelector('#lb-reset').addEventListener('click', function () { reset(); render(); });
    serversEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-toggle]');
      if (!btn) return;
      var s = state.servers[Number(btn.dataset.toggle)];
      if (s.up) { s.up = false; state.failed += s.jobs.length; s.jobs = []; }
      else { s.up = true; }
      render();
    });

    function pick() {
      var healthy = state.servers.filter(function (s) { return s.healthy; });
      if (!healthy.length) return null;
      if (state.algo === 'random') return healthy[Math.floor(Math.random() * healthy.length)];
      if (state.algo === 'lc') {
        var min = Math.min.apply(null, healthy.map(function (s) { return s.jobs.length; }));
        var ties = healthy.filter(function (s) { return s.jobs.length === min; });
        return ties[Math.floor(Math.random() * ties.length)];
      }
      var n = state.servers.length;
      for (var i = 0; i < n; i++) {
        var idx = (state.rr + i) % n;
        if (state.servers[idx].healthy) { state.rr = idx + 1; return state.servers[idx]; }
      }
      return null;
    }

    function dispatch(now) {
      state.sent++;
      var s = pick();
      if (!s || !s.up) { state.failed++; return; } // nobody healthy, or LB hasn't noticed the server is down
      var heavy = Math.random() < HEAVY_P;
      s.jobs.push({ heavy: heavy, end: now + (heavy ? HEAVY_MS : 600 + Math.random() * 800) });
    }

    function tick() {
      var now = performance.now();
      state.servers.forEach(function (s) {
        var before = s.jobs.length;
        s.jobs = s.jobs.filter(function (j) { return j.end > now; });
        s.done += before - s.jobs.length;
      });
      if (now >= state.nextHealth) {
        state.servers.forEach(function (s) { s.healthy = s.up; });
        state.nextHealth = now + HEALTH_MS;
      }
      if (state.running) {
        while (now >= state.nextArrival) { dispatch(now); state.nextArrival += ARRIVAL_MS; }
        var live = state.servers.filter(function (s) { return s.up; }).map(function (s) { return s.jobs.length; });
        if (live.length > 1) {
          state.imbalanceSum += Math.max.apply(null, live) - Math.min.apply(null, live);
          state.ticks++;
        }
      }
      render();
    }

    function statusPill(s) {
      if (s.up && s.healthy) return '<span class="pill good">Healthy</span>';
      if (!s.up && s.healthy) return '<span class="pill bad">Down · LB unaware</span>';
      if (!s.up) return '<span class="pill neutral">Down · removed</span>';
      return '<span class="pill neutral">Up · awaiting check</span>';
    }

    function render() {
      root.querySelectorAll('[data-algo]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.algo === state.algo));
      });
      runBtn.textContent = state.running ? 'Pause traffic' : 'Start traffic';
      serversEl.innerHTML = state.servers.map(function (s, i) {
        var slots = s.jobs.map(function (j) { return '<i class="slot' + (j.heavy ? ' heavy' : '') + '"></i>'; }).join('');
        return '<div class="server' + (s.up ? '' : ' down') + '">' +
          '<div><div class="server-name"><span class="swatch" style="background:' + s.color + '"></span>' + s.name + '</div>' + statusPill(s) + '</div>' +
          '<div class="slots" aria-label="' + s.jobs.length + ' requests in progress">' + slots + '</div>' +
          '<div class="server-meta">' + s.jobs.length + ' active<br>' + s.done + ' done<br>' +
          '<button type="button" class="btn ghost server-toggle" data-toggle="' + i + '">' + (s.up ? 'Fail' : 'Restore') + '</button></div>' +
          '</div>';
      }).join('');
      var counts = state.servers.filter(function (s) { return s.up; }).map(function (s) { return s.jobs.length; });
      var avgImb = state.ticks ? (state.imbalanceSum / state.ticks).toFixed(2) : '–';
      statsEl.innerHTML =
        stat('Sent', state.sent) +
        stat('Failed', state.failed, state.failed ? 'bad' : '') +
        stat('Avg. imbalance', avgImb) +
        stat('Busiest now', counts.length ? Math.max.apply(null, counts) : 0);
    }
    function stat(k, v, cls) { return '<div class="stat"><span class="k">' + k + '</span><span class="v ' + (cls || '') + '">' + v + '</span></div>'; }

    render();
    var timer = setInterval(tick, 100);
    return function () { clearInterval(timer); };
  }
});
