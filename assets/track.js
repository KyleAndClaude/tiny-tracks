/* Track geometry and train movement. No drawing in here, so it can be tested in Node.
 *
 * Every piece starts and ends on a whole-number grid point and points in one of 8 directions.
 * That is what makes a loop close exactly, however a small child puts it together. */
(function (root) {
  'use strict';
  var D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  var KINDS = {
    straight: { shape: 'S', len: 3 }, short: { shape: 'S', len: 1 },
    curve: { shape: 'C', n: 2 }, bend: { shape: 'C', n: 1 }, 'switch': { shape: 'W' },
    bridge: { shape: 'S', len: 3 }, tunnel: { shape: 'S', len: 3 }, crossing: { shape: 'S', len: 3 },
    station: { shape: 'S', len: 3, sided: true }, wash: { shape: 'S', len: 3 }, shed: { shape: 'S', len: 3 },
    grand: { shape: 'S', len: 3, sided: true }, halt: { shape: 'S', len: 3, sided: true },
    police: { shape: 'S', len: 3, sided: true }, fire: { shape: 'S', len: 3, sided: true },
    crane: { shape: 'S', len: 3, sided: true }, drawbridge: { shape: 'S', len: 3 }, hill: { shape: 'S', len: 6 },
    turntable: { shape: 'T' }
  };
  var W = 44, H = 30, MARGIN = 0.9;
  function mod8(h) { return ((h % 8) + 8) % 8; }
  function lenOf(p) { return p.len || KINDS[p.k].len; }
  // Diagonal grid steps are longer, so a 3-long straight is 2 diagonal steps (2.83).
  function steps(h, len) { return h % 2 ? (len >= 6 ? 4 : len >= 2 ? 2 : 1) : len; }

  // ---- shape of one piece -------------------------------------------------
  function line(pts, x, y, h, n) {
    var d = D[h], a = Math.atan2(d[1], d[0]), m = Math.max(2, Math.ceil(n * Math.hypot(d[0], d[1]) * 4));
    for (var i = pts.length ? 1 : 0; i <= m; i++) pts.push([x + d[0] * n * i / m, y + d[1] * n * i / m, a]);
    return [x + d[0] * n, y + d[1] * n, h];
  }
  function arc(pts, x, y, h, side) {
    var h2 = mod8(h + side), a = D[h], b = D[h2], K = 0.64;
    var mx = x + a[0], my = y + a[1], ex = mx + b[0], ey = my + b[1];
    var c1x = x + a[0] * K, c1y = y + a[1] * K, c2x = ex - b[0] * K, c2y = ey - b[1] * K;
    for (var i = pts.length ? 1 : 0; i <= 10; i++) {
      var t = i / 10, u = 1 - t;
      var dx = 3 * u * u * (c1x - x) + 6 * u * t * (c2x - c1x) + 3 * t * t * (ex - c2x);
      var dy = 3 * u * u * (c1y - y) + 6 * u * t * (c2y - c1y) + 3 * t * t * (ey - c2y);
      pts.push([u * u * u * x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * ex,
        u * u * u * y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * ey, Math.atan2(dy, dx)]);
    }
    return [ex, ey, h2];
  }
  function build(p) {
    var K = KINDS[p.k], side = p.side || 1, out = { ends: [{ x: p.x, y: p.y, h: mod8(p.h + 4) }], paths: [] };
    // Each path runs from connector `a` to connector `z`.
    function add(fn) {
      var pts = [], e = fn(pts);
      out.ends.push({ x: e[0], y: e[1], h: e[2] });
      path(pts, 0, out.ends.length - 1);
    }
    function path(pts, a, z) {
      var cum = [0];
      for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      out.paths.push({ pts: pts, cum: cum, len: cum[cum.length - 1], a: a, z: z });
    }
    if (K.shape === 'S') add(function (q) { return line(q, p.x, p.y, p.h, steps(p.h, lenOf(p))); });
    else if (K.shape === 'C') add(function (q) {
      var e = [p.x, p.y, p.h];
      for (var i = 0; i < K.n; i++) e = arc(q, e[0], e[1], e[2], side);
      return e;
    });
    else if (K.shape === 'T') { // four connectors round a middle, joined every way: 0 faces 1, and 2 faces 3
      var mx = p.x + D[p.h][0] * 2, my = p.y + D[p.h][1] * 2;
      [0, 2, -2].forEach(function (t) { var h = mod8(p.h + t), d = D[h]; out.ends.push({ x: mx + d[0] * 2, y: my + d[1] * 2, h: h }); });
      [[0, 1], [2, 3], [0, 2], [0, 3], [1, 2], [1, 3]].forEach(function (w) {
        var pts = [], e = out.ends[w[0]];
        line(pts, e.x, e.y, mod8(e.h + 4), 2); line(pts, mx, my, out.ends[w[1]].h, 2);
        path(pts, w[0], w[1]);
      });
    } else {
      add(function (q) { return line(q, p.x, p.y, p.h, steps(p.h, 3)); });
      add(function (q) { return arc(q, p.x, p.y, p.h, side); });
    }
    return out;
  }
  function geo(p) {
    var key = p.k + p.x + ',' + p.y + ',' + p.h + ',' + (p.side || 1) + ',' + (p.len || 0);
    if (p._key !== key) {
      Object.defineProperty(p, '_key', { value: key, writable: true, configurable: true, enumerable: false });
      Object.defineProperty(p, '_geo', { value: build(p), writable: true, configurable: true, enumerable: false });
    }
    return p._geo;
  }
  function ends(p) { return geo(p).ends; }
  function centre(p) {
    var g = geo(p), a = g.paths[0], m = at(a, a.len / 2);
    if (KINDS[p.k].shape === 'W') { var n = at(g.paths[1], g.paths[1].len * 0.8); return [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2, m[2]]; }
    if (KINDS[p.k].sided) { var s = p.side || 1; return [m[0] - Math.sin(m[2]) * s * 0.7, m[1] + Math.cos(m[2]) * s * 0.7, m[2]]; }
    return m;
  }
  function at(path, s) {
    var c = path.cum, P = path.pts, i = 1;
    s = Math.max(0, Math.min(path.len, s));
    while (i < c.length - 1 && c[i] < s) i++;
    var t = (s - c[i - 1]) / (c[i] - c[i - 1]), a = P[i - 1], b = P[i], da = b[2] - a[2];
    if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + da * t];
  }

  // ---- joining pieces -----------------------------------------------------
  function key(x, y, h) { return x + ',' + y + ',' + h; }
  function index(pieces) {
    var m = new Map();
    pieces.forEach(function (p) {
      ends(p).forEach(function (e, i) {
        var k = key(e.x, e.y, e.h), l = m.get(k);
        if (l) l.push({ p: p, i: i }); else m.set(k, [{ p: p, i: i }]);
      });
    });
    return m;
  }
  function mate(idx, p, i) {
    var e = ends(p)[i], l = idx.get(key(e.x, e.y, mod8(e.h + 4)));
    if (l) for (var j = 0; j < l.length; j++) if (l[j].p !== p) return l[j];
    return null;
  }
  // A turntable with two tracks on it works, so its other connectors need not be used.
  function spare(idx, p) { return KINDS[p.k].shape === 'T' && [0, 1, 2, 3].filter(function (i) { return mate(idx, p, i); }).length > 1; }
  function looseEnds(pieces) { return openEnds(pieces).filter(function (e) { return !e.spare; }); }
  function openEnds(pieces, idx) {
    idx = idx || index(pieces);
    var out = [];
    pieces.forEach(function (p) {
      ends(p).forEach(function (e, i) { if (!mate(idx, p, i)) out.push({ x: e.x, y: e.y, h: e.h, p: p, i: i, spare: spare(idx, p) }); });
    });
    return out;
  }
  function inside(p) {
    return geo(p).paths.every(function (q) {
      return q.pts.every(function (a) { return a[0] >= MARGIN && a[1] >= MARGIN && a[0] <= W - MARGIN && a[1] <= H - MARGIN; });
    });
  }
  // Tracks may cross. They may not lie along the top of each other.
  function overlaps(p, pieces) {
    var g = geo(p), mine = [], hit = 0;
    g.paths.forEach(function (q) {
      q.pts.forEach(function (a) {
        if (g.ends.every(function (e) { return Math.hypot(e.x - a[0], e.y - a[1]) > 0.45; })) mine.push(a);
      });
    });
    mine.forEach(function (a) {
      if (pieces.some(function (o) {
        if (o === p || Math.abs(o.x - a[0]) > 7 || Math.abs(o.y - a[1]) > 7) return false;
        return geo(o).paths.some(function (q) {
          return q.pts.some(function (b) {
            return Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.42 && Math.abs(Math.sin(a[2] - b[2])) < 0.5;
          });
        });
      })) hit++;
    });
    return mine.length > 0 && hit / mine.length > 0.34;
  }
  // Checked both ways round, or a long piece could hide a short one.
  function stacked(p, pieces) {
    return overlaps(p, pieces) || pieces.some(function (o) {
      return o !== p && Math.abs(o.x - p.x) < 13 && Math.abs(o.y - p.y) < 13 && overlaps(o, [p]);
    });
  }
  // Never let a loose end run into the edge of the world: there must be room to curve away.
  function canTurn(p, pieces) {
    return ends(p).every(function (e) {
      var joined = pieces.some(function (o) {
        return o !== p && ends(o).some(function (f) { return f.x === e.x && f.y === e.y && f.h === mod8(e.h + 4); });
      });
      return joined || inside(attach('curve', e, 1, 0)) || inside(attach('curve', e, -1, 0));
    });
  }
  // Points have a slider beside them, on the side away from the curve. It runs out from (x, y) along (nx, ny).
  function lever(p) { var m = at(geo(p).paths[0], 0.8), s = -(p.side || 1); return { x: m[0], y: m[1], nx: -Math.sin(m[2]) * s, ny: Math.cos(m[2]) * s, a: m[2] }; }
  function roomBeside(p) { // a building next to the track has to be on the map too
    if (p.k === 'switch') { var l = lever(p); return l.x + l.nx * 1.9 > 0.4 && l.y + l.ny * 1.9 > 0.4 && l.x + l.nx * 1.9 < W - 0.4 && l.y + l.ny * 1.9 < H - 0.4; }
    if (!KINDS[p.k].sided) return true;
    var c = centre(p), x = c[0] - Math.sin(c[2]) * (p.side || 1), y = c[1] + Math.cos(c[2]) * (p.side || 1);
    return x > 1.2 && y > 1.2 && x < W - 1.2 && y < H - 1;
  }
  function fits(p, pieces) { return inside(p) && roomBeside(p) && canTurn(p, pieces) && !stacked(p, pieces); }

  // Put connector `ci` of a new piece onto an open end.
  function attach(k, end, side, ci, len) {
    var p = { k: k, x: end.x, y: end.y, h: end.h, side: side || 1 };
    if (len) p.len = len;
    if (ci) {
      p.h = mod8(end.h + 4 - (ci === 2 ? p.side : 0));
      var e = ends({ k: k, x: 0, y: 0, h: p.h, side: p.side, len: p.len })[ci];
      p.x = end.x - e.x; p.y = end.y - e.y;
    }
    return p;
  }
  // Is another open end straight ahead, closer than a full straight? Then how long is the gap?
  function gapAhead(end, open) {
    var best = 0, d = D[end.h], max = end.h % 2 ? 1 : 2;
    open.forEach(function (o) {
      if (o.h !== mod8(end.h + 4)) return;
      for (var n = 1; n <= max; n++) if (o.x === end.x + d[0] * n && o.y === end.y + d[1] * n && (!best || n < best)) best = n;
    });
    return best;
  }
  function options(k, end, open) {
    var K = KINDS[k], out = [], s;
    if (K.shape === 'S') {
      var len = k === 'straight' ? gapAhead(end, open) : 0;
      out.push(attach(k, end, 1, 0, len));
      if (K.sided) out.push(attach(k, end, -1, 0));
    } else for (s = -1; s <= 1; s += 2) {
      out.push(attach(k, end, s, 0));
      if (K.shape === 'W') { out.push(attach(k, end, s, 1)); out.push(attach(k, end, s, 2)); }
    }
    return out;
  }
  // The best way to click a piece held at (x, y) onto the track, or null.
  function snap(k, x, y, pieces, reach) {
    var open = openEnds(pieces), best = null, score = reach || 2.3;
    open.forEach(function (end) {
      if (Math.hypot(end.x - x, end.y - y) > 5) return;
      options(k, end, open).forEach(function (p) {
        var c = centre(p), d = Math.hypot(c[0] - x, c[1] - y);
        d = Math.min(d, Math.hypot(end.x - x, end.y - y) + 0.6);
        d += Math.hypot(c[0] - x, c[1] - y) * 0.05;
        ends(p).forEach(function (e) {
          if ((e.x !== end.x || e.y !== end.y) && open.some(function (o) { return o.x === e.x && o.y === e.y && o.h === mod8(e.h + 4); })) d -= 0.5;
        });
        if (d < score && fits(p, pieces)) { score = d; best = p; }
      });
    });
    return best;
  }

  // ---- the helper: finish the track between two open ends -----------------
  // Dijkstra over every grid point and direction. Typed arrays, because a Fire tablet is slow.
  var MOVES = null, COLS = W + 1, STATES = COLS * (H + 1) * 8;
  function moves() {
    if (MOVES) return MOVES;
    MOVES = D.map(function (_, h) {
      return [['short', 1], ['bend', -1], ['bend', 1]].map(function (m, i) {
        var g = build({ k: m[0], x: 0, y: 0, h: h, side: m[1] }), q = g.paths[0], e = g.ends[1];
        return { k: m[0], side: m[1], dx: e.x, dy: e.y, h: e.h, cost: q.len + (i ? 0.35 : 0),
          pts: q.pts.filter(function (_, j) { return j % 2 === 0; }) };
      });
    });
    return MOVES;
  }
  function solve(A, B, pieces) {
    var BW = W * 2 + 6, busy = new Uint8Array(BW * (H * 2 + 6)), tries, path;
    function cell(x, y) { return (Math.round(y * 2) + 2) * BW + Math.round(x * 2) + 2; }
    function mark(pts, w) {
      pts.forEach(function (a) {
        var c = cell(a[0], a[1]);
        for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) if (busy[c + i + j * BW] < w) busy[c + i + j * BW] = w;
      });
    }
    function id(x, y, h) { return (y * COLS + x) * 8 + h; }
    pieces.forEach(function (p) { geo(p).paths.forEach(function (q) { mark(q.pts, 1); }); });
    for (tries = 0; tries < 4; tries++) {
      path = search();
      if (!path) return null;
      var bad = path.filter(function (p) { return stacked(p, pieces.concat(path)); });
      if (!bad.length) return path;
      bad.forEach(function (p) { mark(geo(p).paths[0].pts, 3 + tries * 3); });
    }
    return null;

    function search() {
      var M = moves(), cost = new Float32Array(STATES).fill(1e9), from = new Int32Array(STATES).fill(-1), via = new Uint8Array(STATES),
        done = new Uint8Array(STATES), hc = [], hs = [], goal = id(B.x, B.y, mod8(B.h + 4)), start = id(A.x, A.y, A.h);
      function swap(i, j) { var t = hc[i]; hc[i] = hc[j]; hc[j] = t; t = hs[i]; hs[i] = hs[j]; hs[j] = t; }
      function push(c, s) {
        var i = hc.push(c) - 1, q;
        hs.push(s);
        while (i && hc[q = (i - 1) >> 1] > hc[i]) { swap(i, q); i = q; }
      }
      function pop() {
        var s = hs[0], i = 0, m, l, n = hc.length - 1;
        swap(0, n); hc.pop(); hs.pop();
        for (;;) {
          l = 2 * i + 1; m = i;
          if (l < n && hc[l] < hc[m]) m = l;
          if (l + 1 < n && hc[l + 1] < hc[m]) m = l + 1;
          if (m === i) return s;
          swap(i, m); i = m;
        }
      }
      cost[start] = 0; push(0, start);
      while (hc.length) {
        var s = pop();
        if (done[s]) continue;
        done[s] = 1;
        if (s === goal && s !== start) return merge(trace(s));
        var h = s & 7, xy = s >> 3, x = xy % COLS, y = (xy - x) / COLS;
        for (var i = 0; i < 3; i++) {
          var m = M[h][i], nx = x + m.dx, ny = y + m.dy;
          if (nx < 1 || ny < 1 || nx > W - 1 || ny > H - 1) continue;
          var e = id(nx, ny, m.h), c = cost[s] + m.cost;
          if (done[e] || c >= cost[e]) continue;
          for (var j = 0; j < m.pts.length; j++) {
            var px = x + m.pts[j][0], py = y + m.pts[j][1];
            if (Math.abs(px - A.x) + Math.abs(py - A.y) < 1.1 || Math.abs(px - B.x) + Math.abs(py - B.y) < 1.1) continue;
            c += busy[cell(px, py)];
          }
          if (c < cost[e]) { cost[e] = c; from[e] = s; via[e] = i; push(c, e); }
        }
      }
      return null;
      function trace(s) {
        var out = [];
        while (s !== start) {
          var f = from[s], xy = f >> 3, m = M[f & 7][via[s]];
          out.unshift({ k: m.k, x: xy % COLS, y: Math.floor(xy / COLS), h: f & 7, side: m.side });
          s = f;
        }
        return out;
      }
    }
  }
  // Swap runs of tiny pieces for the full-size ones in the box.
  function merge(list) {
    var out = [], i = 0;
    while (i < list.length) {
      var p = list[i], n = 1;
      while (i + n < list.length && list[i + n].k === p.k && (p.k === 'short' || list[i + n].side === p.side)) n++;
      if (p.k === 'bend') {
        if (n >= 2) { out.push({ k: 'curve', x: p.x, y: p.y, h: p.h, side: p.side }); i += 2; } else { out.push(p); i++; }
      } else if (p.h % 2) {
        if (n >= 2) { out.push({ k: 'straight', x: p.x, y: p.y, h: p.h, side: 1 }); i += 2; } else { out.push(p); i++; }
      } else if (n >= 2) {
        var q = { k: 'straight', x: p.x, y: p.y, h: p.h, side: 1 }, m = Math.min(3, n);
        if (m === 2) q.len = 2;
        out.push(q); i += m;
      } else { out.push(p); i++; }
    }
    return out;
  }
  // Lay a list like "straight", "curve+", "bend-" one after another.
  function lay(x, y, h, list) {
    var end = { x: x, y: y, h: h };
    return list.map(function (s) {
      var side = s.slice(-1) === '-' ? -1 : 1, p = attach(s.replace(/[+-]$/, ''), end, side, 0);
      end = ends(p)[1];
      return p;
    });
  }

  // ---- trains -------------------------------------------------------------
  // A train is a stretch [tail, head] of a list of path segments. It can grow at either end,
  // so driving backwards works just like driving forwards.
  function segLen(net, s) { return geo(net.get(s.id)).paths[s.b].len; }
  function network(pieces) {
    return { idx: index(pieces), map: new Map(pieces.map(function (p) { return [p.id, p]; })), get: function (id) { return this.map.get(id); } };
  }
  // A train comes in at connector i. Which path does it take, and is that path driven in reverse?
  // Points go where they are set. So does a turntable once its knob has been pulled (p.out). Until then,
  // or if that way is no use, it picks a different way out each time it is asked to `explore`.
  function enter(net, p, i, explore) {
    var shape = KINDS[p.k].shape, out = shape === 'W' && i === 0 ? (p.sw || 0) + 1 : i ? 0 : 1;
    if (shape === 'T') {
      out = [1, 0, 3, 2][i];
      var via = p.via || [i, i];
      if (!explore && via[0] !== via[1] && via.indexOf(i) >= 0) out = via[0] === i ? via[1] : via[0];
      else if (p.out !== undefined && p.out !== i && mate(net.idx, p, p.out)) out = p.out;
      else for (var k = 1; k < 5; k++) { var j = (via[1] + k) % 4; if (j !== i && mate(net.idx, p, j)) { out = j; break; } }
      if (explore) p.via = [i, out];
    }
    var b = 0, P = geo(p).paths;
    while (!(P[b].a === i && P[b].z === out) && !(P[b].a === out && P[b].z === i)) b++;
    return { b: b, r: P[b].a !== i };
  }
  function leaves(net, s, front) { // the connector at the front (or back) of a segment
    var q = geo(net.get(s.id)).paths[s.b]; return s.r === front ? q.a : q.z;
  }
  function nextSeg(net, s, explore) {
    var m = mate(net.idx, net.get(s.id), leaves(net, s, true)); if (!m) return null;
    var e = enter(net, m.p, m.i, explore); return { id: m.p.id, b: e.b, r: e.r };
  }
  function prevSeg(net, s, explore) {
    var m = mate(net.idx, net.get(s.id), leaves(net, s, false)); if (!m) return null;
    var e = enter(net, m.p, m.i, explore); return { id: m.p.id, b: e.b, r: !e.r };
  }
  function total(net, t) { return t.segs.reduce(function (a, s) { return a + segLen(net, s); }, 0); }
  // Seat a train of length L with its front at `s` along a piece. It is cut short if the track is.
  function seat(net, t, id, b, r, s, L) {
    t.segs = [{ id: id, b: b, r: r }];
    t.head = r ? segLen(net, t.segs[0]) - s : s;
    t.tail = t.head - L;
    var n, all;
    while (t.tail < 0 && (n = prevSeg(net, t.segs[0]))) { t.segs.unshift(n); var l = segLen(net, n); t.head += l; t.tail += l; }
    if (t.tail < 0) { t.head -= t.tail; t.tail = 0; }
    all = total(net, t);
    while (t.head > all && (n = nextSeg(net, t.segs[t.segs.length - 1]))) { t.segs.push(n); all += segLen(net, n); }
    if (t.head > all) t.head = all;
    return t;
  }
  function valid(net, t) {
    return t.segs.every(function (s, i) {
      var p = net.get(s.id);
      if (!p || !geo(p).paths[s.b]) return false;
      if (!i) return true;
      var a = t.segs[i - 1], m = net.get(a.id) && mate(net.idx, net.get(a.id), leaves(net, a, true));
      return !!m && m.p.id === s.id && m.i === leaves(net, s, false);
    }) && total(net, t) >= t.head - 1e-6;
  }
  // Move by ds (negative is backwards). Returns false when the end of the track stops it.
  function advance(net, t, ds) {
    var n, l, all;
    t.head += ds; t.tail += ds;
    if (ds > 0) {
      all = total(net, t);
      while (t.head > all) {
        n = nextSeg(net, t.segs[t.segs.length - 1], true);
        if (!n) { t.tail -= t.head - all; t.head = all; return false; }
        t.segs.push(n); all += segLen(net, n);
      }
      while (t.segs.length > 1 && t.tail > (l = segLen(net, t.segs[0]))) { t.segs.shift(); t.head -= l; t.tail -= l; }
    } else {
      while (t.tail < 0) {
        n = prevSeg(net, t.segs[0], true);
        if (!n) { t.head -= t.tail; t.tail = 0; return false; }
        t.segs.unshift(n); l = segLen(net, n); t.head += l; t.tail += l;
      }
      all = total(net, t);
      while (t.segs.length > 1 && all - (l = segLen(net, t.segs[t.segs.length - 1])) > t.head) { t.segs.pop(); all -= l; }
    }
    return true;
  }
  // The pieces a train will reach within `dist` of its leading end, and how far away each one starts.
  function ahead(net, t, dir, dist) {
    var s = dir > 0 ? t.segs[t.segs.length - 1] : t.segs[0], d = dir > 0 ? total(net, t) - t.head : t.tail, out = [];
    while (d < dist && (s = dir > 0 ? nextSeg(net, s) : prevSeg(net, s))) { out.push({ id: s.id, d: d }); d += segLen(net, s); }
    return out;
  }
  // How high the track is, from 0 on the flat to 1 at the top of a hill, and how steep.
  function height(p, s) {
    if (p.k !== 'hill') return [0, 0];
    var a = Math.PI * s / geo(p).paths[0].len; return [Math.pow(Math.sin(a), 2), Math.sin(2 * a)];
  }
  // ---- where tracks cross -------------------------------------------------
  // The part of the line within `dist` of the point s on path b of p, going one way (r false) or the other (r true).
  function reach(net, p, b, s, r, dist, stop) {
    var out = [], g = { id: p.id, b: b, r: r };
    while (g) {
      var q = geo(net.get(g.id)).paths[g.b], take = Math.min(dist, g.r ? s : q.len - s); out.push({ id: g.id, b: g.b, r: g.r, s: s, e: g.r ? s - take : s + take });
      dist -= take; if (dist < 0.001 || out.length > 12) break;
      g = nextSeg(net, g); if (g && stop && stop(net.get(g.id))) g = null; if (g) s = g.r ? geo(net.get(g.id)).paths[g.b].len : 0;
    }
    return out;
  }
  function strip(net, w, dist, lift, stop) { // both ways, as points in order and as the stretch of each piece that is covered
    var pts = [], parts = [];
    [true, false].forEach(function (back) {
      var l = []; reach(net, w.p, w.b, w.s, back, dist, stop).forEach(function (g) {
        var p = net.get(g.id), q = geo(p).paths[g.b], n = Math.max(1, Math.ceil(Math.abs(g.e - g.s) / 0.14)); parts.push({ id: g.id, b: g.b, s0: Math.min(g.s, g.e), s1: Math.max(g.s, g.e) });
        for (var i = l.length ? 1 : 0; i <= n; i++) { var t = g.s + (g.e - g.s) * i / n, a = at(q, t); a = lift ? lift(p, t, a) : a; l.push([a[0], a[1], a[2] + (g.r === back ? 0 : Math.PI)]); }
      });
      if (back) pts = l.reverse(); else pts = pts.concat(l.slice(1));
    });
    return { pts: pts, parts: parts };
  }
  // Which piece goes over the top: a bridge first, then plain track, then whichever was laid last. Points and other wide things stay below.
  var OVER = { bridge: 3, straight: 2, short: 2, curve: 2, bend: 2, station: 1, grand: 1, halt: 1, police: 1, fire: 1, crane: 1 };
  // Everywhere two lines cross without joining. `lift(p, s, point)` may move points that are drawn higher up.
  function crossings(net, lift) {
    var lines = [], groups = [], n = 0;
    net.map.forEach(function (p) {
      var g = geo(p), rank = n++; (KINDS[p.k].shape === 'T' ? g.paths.slice(0, 2) : g.paths).forEach(function (q, b) {
        var pts = lift && p.k === 'hill' ? q.pts.map(function (a, i) { return lift(p, q.cum[i], a); }) : q.pts, x = pts.map(function (a) { return a[0]; }), y = pts.map(function (a) { return a[1]; });
        lines.push({ p: p, b: b, q: q, pts: pts, rank: rank, x0: Math.min.apply(0, x), x1: Math.max.apply(0, x), y0: Math.min.apply(0, y), y1: Math.max.apply(0, y) });
      });
    });
    function ends2(l, s) { return s < 0.03 ? mate(net.idx, l.p, l.q.a) : s > l.q.len - 0.03 ? mate(net.idx, l.p, l.q.z) : true; } // a line that stops here does not cross
    lines.forEach(function (A, ai) {
      for (var bi = ai + 1; bi < lines.length; bi++) {
        var B = lines[bi], e = 1e-6; if (A.p === B.p || A.x0 > B.x1 + e || B.x0 > A.x1 + e || A.y0 > B.y1 + e || B.y0 > A.y1 + e) continue;
        for (var i = 1; i < A.pts.length; i++) for (var j = 1; j < B.pts.length; j++) {
          var a = A.pts[i - 1], c = B.pts[j - 1], ux = A.pts[i][0] - a[0], uy = A.pts[i][1] - a[1], vx = B.pts[j][0] - c[0], vy = B.pts[j][1] - c[1], k = ux * vy - uy * vx, sin = k / (Math.hypot(ux, uy) * Math.hypot(vx, vy));
          if (!(Math.abs(sin) > 0.25)) continue;
          var t = ((c[0] - a[0]) * vy - (c[1] - a[1]) * vx) / k, u = ((c[0] - a[0]) * uy - (c[1] - a[1]) * ux) / k; if (t < -e || t > 1 + e || u < -e || u > 1 + e) continue;
          var sa = A.q.cum[i - 1] + t * (A.q.cum[i] - A.q.cum[i - 1]), sb = B.q.cum[j - 1] + u * (B.q.cum[j] - B.q.cum[j - 1]); if (!ends2(A, sa) || !ends2(B, sb)) continue;
          var x = a[0] + ux * t, y = a[1] + uy * t, G = groups.filter(function (g) { return Math.hypot(g.x - x, g.y - y) < 0.35; })[0]; if (!G) groups.push(G = { x: x, y: y, l: [] });
          G.l.push({ p: A.p, b: A.b, s: sa, rank: A.rank, a: Math.atan2(uy, ux) }, { p: B.p, b: B.b, s: sb, rank: B.rank, a: Math.atan2(vy, vx) });
        }
      }
    });
    function low(p) { return !OVER[p.k]; }
    return groups.map(function (G) {
      var top = G.l.reduce(function (m, l) { var d = (OVER[l.p.k] || 0) - (OVER[m.p.k] || 0); return d > 0 || (!d && l.rank > m.rank) ? l : m; }), half = 1, seen = {}, over = {}, under = {}, below = []; if (low(top.p)) return null;
      G.l.forEach(function (l) {
        var sin = Math.abs(Math.sin(l.a - top.a)), cos = Math.cos(l.a - top.a); if (sin < 0.25) return;
        reach(net, l.p, l.b, l.s, false, 3.2).concat(reach(net, l.p, l.b, l.s, true, 3.2)).forEach(function (g) { under[g.id] = 1; });
        var way = Math.round(Math.atan(Math.tan(l.a)) * 4); if (seen[way]) return; seen[way] = 1;
        half = Math.max(half, Math.min(2.2, (0.63 + 0.43 * Math.abs(cos)) / sin + 0.25)); below.push({ x: G.x, y: G.y, a: top.a, sin: sin, cot: cos / Math.sin(l.a - top.a), pts: strip(net, l, 0.63 / sin + 0.35, lift).pts });
      });
      reach(net, top.p, top.b, top.s, false, 3.2).concat(reach(net, top.p, top.b, top.s, true, 3.2)).forEach(function (g) { over[g.id] = 1; });
      return { top: top, lo: top.s - half, hi: top.s + half, rank: top.rank, k: top.p.k, below: below, spans: [{ x: G.x, y: G.y, over: over, under: under }] };
    }).filter(Boolean).sort(function (a, b) { return a.rank - b.rank || a.top.b - b.top.b || a.lo - b.lo; }).reduce(function (out, q) { // neighbours on one piece make one long bridge
      var o = out[out.length - 1]; if (o && o.top.p === q.top.p && o.top.b === q.top.b && q.lo < o.hi + 0.5) { o.hi = Math.max(o.hi, q.hi); o.below = o.below.concat(q.below); o.spans = o.spans.concat(q.spans); } else out.push(q);
      return out;
    }, []).map(function (q) {
      var mid = (q.lo + q.hi) / 2, S = strip(net, { p: q.top.p, b: q.top.b, s: mid }, (q.hi - q.lo) / 2, null, low);
      return { x: q.spans[0].x, y: q.spans[0].y, rank: q.rank, k: q.k, pts: S.pts, parts: S.parts, below: q.below, spans: q.spans };
    });
  }
  // Where is the point s along the train's segments? [x, y, angle, segment, distance along the piece]
  function locate(net, t, s) {
    for (var i = 0; i < t.segs.length; i++) {
      var g = t.segs[i], l = segLen(net, g);
      if (s <= l || i === t.segs.length - 1) {
        var d = g.r ? l - s : s, p = at(geo(net.get(g.id)).paths[g.b], d);
        return [p[0], p[1], g.r ? p[2] + Math.PI : p[2], g, d];
      }
      s -= l;
    }
  }
  function nearest(pieces, x, y) {
    var best = null, bd = 1e9;
    pieces.forEach(function (p) {
      geo(p).paths.forEach(function (q, b) {
        q.pts.forEach(function (a, i) {
          var d = Math.hypot(a[0] - x, a[1] - y);
          if (d < bd) { bd = d; best = { p: p, b: b, s: q.cum[i], d: d, a: a[2] }; }
        });
      });
    });
    return best;
  }

  var api = { D: D, W: W, H: H, KINDS: KINDS, mod8: mod8, geo: geo, ends: ends, centre: centre, at: at, index: index, mate: mate,
    openEnds: openEnds, looseEnds: looseEnds, lever: lever, inside: inside, overlaps: overlaps, stacked: stacked, fits: fits, attach: attach, options: options, gapAhead: gapAhead, snap: snap,
    solve: solve, lay: lay, network: network, seat: seat, valid: valid, advance: advance, ahead: ahead, height: height, crossings: crossings, locate: locate, nearest: nearest };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Track = api;
})(this);
