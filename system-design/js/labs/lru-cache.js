/* Lab: LRU cache. Teaches: caches work because traffic is skewed; hit rate
   depends on cache size relative to the "hot set". */
SD.addLab({
  id: 'lru-cache',
  title: 'LRU cache',
  lesson: 'caching',
  summary: 'Fill a small cache, watch least-recently-used items get evicted, and see how traffic skew drives the hit rate.',
  intro: 'There are 12 items, A to L. The cache holds only a few. Every miss is a slow database read. Tap items yourself, or run 100 requests and read the hit rate.',
  notice: [
    'With skewed traffic (A is popular, L is rare, like real products or posts), a 4-slot cache serves roughly half or more of all requests. With uniform traffic it can only hit about 4 in 12.',
    'Raise the capacity and run again. Each extra slot helps less than the one before, because the newest slots hold less popular items.',
    'Tap a key that is already cached: it moves to the front. The item at the back is the next to be evicted.'
  ],
  mount: function (root) {
    var KEYS = 'ABCDEFGHIJKL'.split('');
    // Zipf-like popularity: weight of the k-th item is 1/k.
    var WEIGHTS = KEYS.map(function (_, i) { return 1 / (i + 1); });
    var WSUM = WEIGHTS.reduce(function (a, b) { return a + b; }, 0);
    var st = { cap: 4, pattern: 'skewed', cache: [], hits: 0, misses: 0, log: [], last: null };

    root.innerHTML =
      '<div class="grid-2">' +
      '<div class="field"><label for="lru-cap">Cache capacity</label><div class="field-row"><input type="range" id="lru-cap" min="2" max="8" value="4"><output id="lru-cap-out">4 slots</output></div></div>' +
      '<div class="field"><span class="label" id="lru-pat-label">Traffic</span><div class="seg" role="group" aria-labelledby="lru-pat-label">' +
      '<button type="button" data-pattern="skewed">Skewed</button><button type="button" data-pattern="uniform">Uniform</button></div></div>' +
      '</div>' +
      '<div class="field"><span class="label">Cache (most recent first)</span><div class="cache-row" id="lru-cache"></div>' +
      '<div class="recency"><span>← most recent</span><span>evicted next →</span></div></div>' +
      '<div id="lru-last" class="verdict-line" aria-live="polite">Tap a key or run some traffic.</div>' +
      '<div class="field"><span class="label">Request a key</span><div class="keys" id="lru-keys">' +
      KEYS.map(function (k) { return '<button type="button" class="key-btn" data-key="' + k + '">' + k + '</button>'; }).join('') + '</div></div>' +
      '<div class="controls"><button type="button" class="btn primary small" id="lru-one">1 random request</button>' +
      '<button type="button" class="btn small" id="lru-hundred">Run 100</button>' +
      '<button type="button" class="btn ghost small" id="lru-reset">Reset</button></div>' +
      '<div class="stats" id="lru-stats"></div>' +
      '<div class="log" id="lru-log" aria-label="Recent requests"></div>';

    var capInput = root.querySelector('#lru-cap');
    capInput.addEventListener('input', function () {
      st.cap = Number(capInput.value);
      clear();
      render();
    });
    root.querySelectorAll('[data-pattern]').forEach(function (b) {
      b.addEventListener('click', function () { st.pattern = b.dataset.pattern; clear(); render(); });
    });
    root.querySelector('#lru-keys').addEventListener('click', function (e) {
      var b = e.target.closest('[data-key]');
      if (b) { request(b.dataset.key); render(); }
    });
    root.querySelector('#lru-one').addEventListener('click', function () { request(randomKey()); render(); });
    root.querySelector('#lru-hundred').addEventListener('click', function () {
      for (var i = 0; i < 100; i++) request(randomKey());
      render();
    });
    root.querySelector('#lru-reset').addEventListener('click', function () { clear(); render(); });

    function clear() { st.cache = []; st.hits = 0; st.misses = 0; st.log = []; st.last = null; }

    function randomKey() {
      if (st.pattern === 'uniform') return KEYS[Math.floor(Math.random() * KEYS.length)];
      var r = Math.random() * WSUM;
      for (var i = 0; i < KEYS.length; i++) { r -= WEIGHTS[i]; if (r <= 0) return KEYS[i]; }
      return KEYS[KEYS.length - 1];
    }

    function request(k) {
      var i = st.cache.indexOf(k);
      var evicted = null;
      if (i > -1) {
        st.hits++;
        st.cache.splice(i, 1);
        st.cache.unshift(k);
      } else {
        st.misses++;
        st.cache.unshift(k);
        if (st.cache.length > st.cap) evicted = st.cache.pop();
      }
      st.last = { key: k, hit: i > -1, evicted: evicted };
      st.log.unshift(st.last);
      if (st.log.length > 18) st.log.pop();
    }

    function render() {
      root.querySelector('#lru-cap-out').textContent = st.cap + ' slots';
      root.querySelectorAll('[data-pattern]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.pattern === st.pattern));
      });
      var slots = '';
      for (var i = 0; i < st.cap; i++) {
        var k = st.cache[i];
        var cls = 'cache-slot' + (k ? ' filled' : '');
        if (k && i === 0 && st.last) cls += st.last.hit ? ' hit' : ' new';
        slots += '<div class="' + cls + '">' + (k || '<small>empty</small>') + '</div>';
      }
      root.querySelector('#lru-cache').innerHTML = slots;
      var last = root.querySelector('#lru-last');
      if (st.last) {
        last.innerHTML = st.last.hit
          ? '<span class="pill good">HIT</span> ' + st.last.key + ' was in the cache: answered from memory and moved to the front.'
          : '<span class="pill bad">MISS</span> ' + st.last.key + ' was read from the database and cached.' +
            (st.last.evicted ? ' The cache was full, so ' + st.last.evicted + ' (least recently used) was evicted.' : '');
      }
      var total = st.hits + st.misses;
      root.querySelector('#lru-stats').innerHTML =
        stat('Requests', total) + stat('Hits', st.hits, 'good') + stat('Database reads', st.misses, 'bad') +
        stat('Hit rate', total ? SD.fmt.pct(st.hits / total, 0) : '–');
      root.querySelector('#lru-log').innerHTML = st.log.map(function (l) {
        return '<span class="pill ' + (l.hit ? 'good' : 'bad') + '">' + l.key + (l.hit ? ' hit' : ' miss') + '</span>';
      }).join('');
    }
    function stat(k, v, cls) { return '<div class="stat"><span class="k">' + k + '</span><span class="v ' + (cls || '') + '">' + v + '</span></div>'; }

    // Open in a working state: 100 skewed requests already served.
    for (var w = 0; w < 100; w++) request(randomKey());
    render();
    return function () {};
  }
});
