/* Lab: availability calculator. Teaches: parts in series multiply availability
   down; redundant copies multiply failure probability down (if independent). */
SD.addLab({
  id: 'availability',
  title: 'Availability calculator',
  lesson: 'availability',
  summary: 'Chain components in series, add redundant copies, and see the nines and yearly downtime change.',
  intro: 'A request passes through every component below, so all of them must work. Add copies of a component to make it redundant, and watch total availability and yearly downtime.',
  notice: [
    'With one copy of everything, the total is lower than the weakest part: each dependency adds its own downtime.',
    'Add a second app server and a second database copy. Total availability jumps, because both copies must fail at the same time.',
    'These numbers assume copies fail independently. Shared power, one network, or one bad deploy can take out every copy at once.'
  ],
  mount: function (root) {
    var LEVELS = [99, 99.5, 99.9, 99.95, 99.99, 99.999];
    var EXTRA = [['Cache', 99.9], ['DNS provider', 99.99], ['Message queue', 99.95], ['Payment provider', 99.9], ['Search service', 99.5]];
    var MAX_ITEMS = 6;
    var st = { items: [
      { name: 'Load balancer', a: 99.99, n: 1 },
      { name: 'App server', a: 99.9, n: 1 },
      { name: 'Database', a: 99.9, n: 1 }
    ] };

    root.innerHTML =
      '<div class="stats" id="av-total"></div>' +
      '<div class="chain" id="av-chain"></div>' +
      '<div class="controls"><button type="button" class="btn small" id="av-add">Add a component</button>' +
      '<button type="button" class="btn ghost small" id="av-reset">Reset</button></div>' +
      '<p class="hint">Copies are assumed to fail independently of each other.</p>';

    var chainEl = root.querySelector('#av-chain');
    chainEl.addEventListener('change', function (e) {
      var sel = e.target.closest('select[data-i]');
      if (sel) { st.items[Number(sel.dataset.i)].a = Number(sel.value); render(); }
    });
    chainEl.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act]');
      if (!b) return;
      var i = Number(b.dataset.i), item = st.items[i];
      if (b.dataset.act === 'inc') item.n = Math.min(4, item.n + 1);
      if (b.dataset.act === 'dec') item.n = Math.max(1, item.n - 1);
      if (b.dataset.act === 'del' && st.items.length > 1) st.items.splice(i, 1);
      render();
    });
    root.querySelector('#av-add').addEventListener('click', function () {
      if (st.items.length >= MAX_ITEMS) return;
      var names = st.items.map(function (x) { return x.name; });
      var next = EXTRA.filter(function (e) { return names.indexOf(e[0]) < 0; })[0];
      if (next) st.items.push({ name: next[0], a: next[1], n: 1 });
      render();
    });
    root.querySelector('#av-reset').addEventListener('click', function () {
      st.items = [{ name: 'Load balancer', a: 99.99, n: 1 }, { name: 'App server', a: 99.9, n: 1 }, { name: 'Database', a: 99.9, n: 1 }];
      render();
    });

    function eff(item) { return 1 - Math.pow(1 - item.a / 100, item.n); }
    function pctStr(x) {
      var s = (x * 100).toFixed(5).replace(/0+$/, '').replace(/\.$/, '');
      return s + '%';
    }
    function down(x, seconds) {
      var d = (1 - x) * seconds;
      return d < 1 ? 'under 1 s' : SD.fmt.duration(d);
    }

    function render() {
      // Re-rendering replaces the controls; keep keyboard focus on the same control.
      var focusId = document.activeElement && root.contains(document.activeElement) ? document.activeElement.id : null;
      var total = st.items.reduce(function (acc, it) { return acc * eff(it); }, 1);
      var nines = total >= 1 ? '∞' : (-Math.log10(1 - total)).toFixed(1);
      root.querySelector('#av-total').innerHTML =
        stat('Total availability', pctStr(total)) + stat('Nines', nines) +
        stat('Down per year', down(total, 365 * 86400)) + stat('Down per month', down(total, 30 * 86400));

      chainEl.innerHTML = st.items.map(function (it, i) {
        var opts = LEVELS.map(function (l) { return '<option value="' + l + '"' + (l === it.a ? ' selected' : '') + '>' + l + '%</option>'; }).join('');
        return (i ? '<div class="chain-arrow" aria-hidden="true">↓ then</div>' : '') +
          '<div class="chain-item"><span class="name">' + it.name + '</span><span class="eff">' + pctStr(eff(it)) + '</span>' +
          (st.items.length > 1
            ? '<button type="button" class="icon-btn" id="av-del-' + i + '" data-act="del" data-i="' + i + '" aria-label="Remove ' + it.name + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button>'
            : '<span></span>') +
          '<div class="row"><label class="sr-only" for="av-a-' + i + '">Availability of each copy</label>' +
          '<select id="av-a-' + i + '" data-i="' + i + '">' + opts + '</select>' +
          '<span class="stepper"><button type="button" id="av-dec-' + i + '" data-act="dec" data-i="' + i + '" aria-label="Fewer copies">−</button>' +
          '<span>' + it.n + (it.n === 1 ? ' copy' : ' copies') + '</span>' +
          '<button type="button" id="av-inc-' + i + '" data-act="inc" data-i="' + i + '" aria-label="More copies">+</button></span>' +
          '</div></div>';
      }).join('');
      root.querySelector('#av-add').disabled = st.items.length >= MAX_ITEMS;
      var again = focusId && root.querySelector('#' + focusId);
      if (again) again.focus();
    }
    function stat(k, v) { return '<div class="stat"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>'; }

    render();
    return function () {};
  }
});
