/* Lab: consistent hashing. Teaches: mod-N remaps most keys when N changes,
   a hash ring remaps about 1/N, and virtual nodes even out the load. */
SD.addLab({
  id: 'consistent-hashing',
  title: 'Consistent hashing',
  lesson: 'sharding',
  summary: 'Add and remove servers on a hash ring and count how many keys move, compared with plain mod-N hashing.',
  intro: '80 keys are spread over servers placed on a ring. Each key belongs to the first server clockwise from it. Add or remove a server and compare how many keys have to move with the ring versus hash mod N.',
  notice: [
    'Add a fourth server. With mod N, about three quarters of all keys move. On the ring, only the keys the new server takes over move (they get a dark outline), close to the ideal 1/N.',
    'Each server sits at 50 points on the ring (virtual nodes), so the bars are fairly even. Switch to "1 point each": arcs become very uneven and a server can end up with almost no keys. That is why real systems use virtual nodes.',
    'Removing a server only moves that server\'s keys on the ring. With mod N, almost everything moves again.'
  ],
  mount: function (root) {
    var KEY_COUNT = 80, MAX = 6, MIN = 2, VNODES = 50;
    var keys = [];
    for (var i = 1; i <= KEY_COUNT; i++) keys.push({ name: 'user:' + i, pos: hash('user:' + i) });
    var st = { servers: [1, 2, 3], vnodes: true, lastRing: null, lastMod: null, moved: {} };

    root.innerHTML =
      '<div class="controls">' +
      '<button type="button" class="btn primary small" id="ch-add">Add server</button>' +
      '<button type="button" class="btn small" id="ch-remove">Remove server</button>' +
      '<div class="seg" role="group" aria-label="Virtual nodes"><button type="button" id="ch-v1">1 point each</button><button type="button" id="ch-v2">Virtual nodes</button></div>' +
      '</div>' +
      '<div class="ring-wrap"><svg viewBox="0 0 300 300" id="ch-ring" role="img" aria-label="Hash ring with servers and keys"></svg></div>' +
      '<div class="compare" id="ch-compare"></div>' +
      '<div class="field"><span class="label">Keys per server</span><div class="dist" id="ch-dist"></div></div>';

    root.querySelector('#ch-add').addEventListener('click', function () {
      if (st.servers.length >= MAX) return;
      var next = [1, 2, 3, 4, 5, 6].filter(function (n) { return st.servers.indexOf(n) < 0; })[0];
      change(st.servers.concat(next));
    });
    root.querySelector('#ch-remove').addEventListener('click', function () {
      if (st.servers.length <= MIN) return;
      change(st.servers.slice(0, -1));
    });
    root.querySelector('#ch-v1').addEventListener('click', function () { st.vnodes = false; st.lastRing = st.lastMod = null; st.moved = {}; render(); });
    root.querySelector('#ch-v2').addEventListener('click', function () { st.vnodes = true; st.lastRing = st.lastMod = null; st.moved = {}; render(); });

    // FNV-1a with a murmur-style finalizer, mapped to [0, 1).
    function hash(s) {
      var h = 0x811c9dc5;
      for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
      h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    }
    function points(servers) {
      var pts = [];
      servers.forEach(function (n) {
        var count = st.vnodes ? VNODES : 1;
        for (var v = 0; v < count; v++) pts.push({ server: n, pos: hash('S' + n + '#' + v) });
      });
      return pts.sort(function (a, b) { return a.pos - b.pos; });
    }
    function ringOwners(servers) {
      var pts = points(servers);
      return keys.map(function (k) {
        for (var i = 0; i < pts.length; i++) if (pts[i].pos >= k.pos) return pts[i].server;
        return pts[0].server;
      });
    }
    function modOwners(servers) {
      return keys.map(function (k) { return servers[Math.floor(k.pos * 4294967296) % servers.length]; });
    }
    function change(next) {
      var beforeRing = ringOwners(st.servers), beforeMod = modOwners(st.servers);
      var afterRing = ringOwners(next), afterMod = modOwners(next);
      var movedRing = 0, movedMod = 0;
      st.moved = {};
      keys.forEach(function (k, i) {
        if (beforeRing[i] !== afterRing[i]) { movedRing++; st.moved[i] = true; }
        if (beforeMod[i] !== afterMod[i]) movedMod++;
      });
      st.lastRing = movedRing / keys.length;
      st.lastMod = movedMod / keys.length;
      st.lastChange = st.servers.length + ' → ' + next.length + ' servers';
      st.servers = next;
      render();
    }

    function xy(pos, r) {
      var a = pos * Math.PI * 2 - Math.PI / 2;
      return [150 + r * Math.cos(a), 150 + r * Math.sin(a)];
    }

    function render() {
      root.querySelector('#ch-v1').setAttribute('aria-pressed', String(!st.vnodes));
      root.querySelector('#ch-v2').setAttribute('aria-pressed', String(st.vnodes));
      root.querySelector('#ch-add').disabled = st.servers.length >= MAX;
      root.querySelector('#ch-remove').disabled = st.servers.length <= MIN;

      var owners = ringOwners(st.servers);
      var svg = '<circle class="ring-base" cx="150" cy="150" r="112"></circle>';
      keys.forEach(function (k, i) {
        var p = xy(k.pos, 90);
        svg += '<circle class="ring-key' + (st.moved[i] ? ' moved' : '') + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.6" style="fill:var(--s' + owners[i] + ')"></circle>';
      });
      points(st.servers).forEach(function (pt) {
        var p = xy(pt.pos, 112);
        if (st.vnodes) {
          svg += '<circle class="ring-vnode" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3" style="fill:var(--s' + pt.server + ')"></circle>';
        } else {
          var lp = xy(pt.pos, 136);
          svg += '<circle class="ring-node" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="9" style="fill:var(--s' + pt.server + ')"></circle>' +
            '<text class="ring-label" x="' + lp[0].toFixed(1) + '" y="' + (lp[1] + 4).toFixed(1) + '" text-anchor="middle">S' + pt.server + '</text>';
        }
      });
      svg += '<text class="ring-center big" x="150" y="148" text-anchor="middle">' + st.servers.length + ' servers</text>' +
        '<text class="ring-center" x="150" y="168" text-anchor="middle">' + keys.length + ' keys</text>';
      root.querySelector('#ch-ring').innerHTML = svg;

      var ideal = 1 / st.servers.length;
      root.querySelector('#ch-compare').innerHTML = st.lastRing == null
        ? '<p class="hint" style="grid-column:1/-1">Add or remove a server to compare how many keys move. Ideal: only the share the new server takes over, about 1/N.</p>'
        : stat('Moved on the ring', SD.fmt.pct(st.lastRing, 0), 'good') + stat('Moved with mod N', SD.fmt.pct(st.lastMod, 0), 'bad') +
          '<p class="hint" style="grid-column:1/-1">' + st.lastChange + '. The ideal is about ' + SD.fmt.pct(ideal, 0) + ' (1/N).</p>';

      var counts = st.servers.map(function (n) { return owners.filter(function (o) { return o === n; }).length; });
      var max = Math.max.apply(null, counts);
      root.querySelector('#ch-dist').innerHTML = st.servers.map(function (n, i) {
        return '<div class="dist-row"><span><span class="swatch" style="background:var(--s' + n + ')"></span> S' + n + '</span>' +
          '<div class="dist-bar"><span style="width:' + (counts[i] / max * 100).toFixed(1) + '%;background:var(--s' + n + ')"></span></div>' +
          '<span class="num" style="text-align:right">' + counts[i] + '</span></div>';
      }).join('');
    }
    function stat(k, v, cls) { return '<div class="stat"><span class="k">' + k + '</span><span class="v ' + (cls || '') + '">' + v + '</span></div>'; }

    render();
    return function () {};
  }
});
