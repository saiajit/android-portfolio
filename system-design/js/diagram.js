/* Tiny architecture-diagram builder. Lessons describe a diagram as rows of boxes
   (top to bottom, because phones are tall and narrow) and get back theme-aware
   inline SVG: colors come from CSS tokens, so it works in light and dark mode.

   SD.diagram({
     rows: [['client:Users'], ['edge:Load balancer'], ['service:App 1', 'service:App 2']],
     edges: 'all' (default: every box to every box in the next row)
            or [['0.0', '1.0', 'label', 'dash'], ...]  ("row.col" ids),
     caption: 'Optional caption',
     label: 'Accessible description (defaults to caption)'
   })
   Box text "kind:Label"; kinds: client, edge, service, data, async. Use \n for two lines. */
(function () {
  'use strict';
  var SD = window.SD;
  var uid = 0;

  var W = 320, PAD_X = 8, PAD_Y = 6, NODE_H = 40, GAP_Y = 38, GAP_X = 10, MAX_NODE_W = 140;

  function parseNode(s) {
    var i = s.indexOf(':');
    return i > -1 ? { kind: s.slice(0, i), label: s.slice(i + 1) } : { kind: 'service', label: s };
  }

  SD.diagram = function (spec) {
    var id = 'dg' + (++uid);
    var rows = spec.rows.map(function (row) { return row.map(parseNode); });
    var pos = {};
    var height = PAD_Y * 2 + rows.length * NODE_H + (rows.length - 1) * GAP_Y;

    var nodesSvg = rows.map(function (row, r) {
      var n = row.length;
      var w = Math.min(MAX_NODE_W, (W - PAD_X * 2 - (n - 1) * GAP_X) / n);
      var total = n * w + (n - 1) * GAP_X;
      var x0 = (W - total) / 2;
      var y = PAD_Y + r * (NODE_H + GAP_Y);
      return row.map(function (node, c) {
        var x = x0 + c * (w + GAP_X);
        pos[r + '.' + c] = { x: x, y: y, w: w, cx: x + w / 2 };
        var lines = node.label.split('\n');
        var text = lines.map(function (line, li) {
          var dy = lines.length === 1 ? 4 : (li === 0 ? -3 : 11);
          return '<text x="' + (x + w / 2) + '" y="' + (y + NODE_H / 2 + dy) + '" text-anchor="middle">' + SD.esc(line) + '</text>';
        }).join('');
        return '<g class="dg-node k-' + node.kind + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + NODE_H + '" rx="6"></rect>' + text + '</g>';
      }).join('');
    }).join('');

    var edges = spec.edges && spec.edges !== 'all' ? spec.edges : allEdges(rows);
    var edgesSvg = '', labelsSvg = '';
    edges.forEach(function (e) {
      var a = pos[e[0]], b = pos[e[1]];
      if (!a || !b) return;
      var x1 = a.cx, y1 = a.y + NODE_H, x2 = b.cx, y2 = b.y - 3;
      edgesSvg += '<line class="dg-edge' + (e[3] === 'dash' ? ' dash' : '') + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" marker-end="url(#' + id + '-arr)"></line>';
      if (e[2]) {
        var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        var tw = e[2].length * 6.1 + 8;
        labelsSvg += '<g class="dg-label"><rect x="' + (mx - tw / 2) + '" y="' + (my - 8) + '" width="' + tw + '" height="15" rx="3"></rect>' +
          '<text x="' + mx + '" y="' + (my + 3.5) + '" text-anchor="middle">' + SD.esc(e[2]) + '</text></g>';
      }
    });

    var label = spec.label || spec.caption || 'Architecture diagram';
    return '<figure class="diagram"><svg viewBox="0 0 ' + W + ' ' + height + '" role="img" aria-label="' + SD.esc(label) + '">' +
      '<defs><marker id="' + id + '-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
      '<path class="dg-arrow" d="M0,1 L9,5 L0,9 z"></path></marker></defs>' +
      edgesSvg + nodesSvg + labelsSvg + '</svg>' +
      (spec.caption ? '<figcaption>' + spec.caption + '</figcaption>' : '') + '</figure>';
  };

  function allEdges(rows) {
    var list = [];
    for (var r = 0; r < rows.length - 1; r++) {
      for (var a = 0; a < rows[r].length; a++) {
        for (var b = 0; b < rows[r + 1].length; b++) list.push([r + '.' + a, (r + 1) + '.' + b]);
      }
    }
    return list;
  }
})();
