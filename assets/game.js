/* The game: screens, touch, building, the workshop and running the trains. */
(function () {
  'use strict';
  var T = Track, A = Art, $ = function (id) { return document.getElementById(id); };
  var view = $('view'), c = view.getContext('2d'), body = document.body;
  var WORLDS = ['meadow', 'snow', 'beach'], VIEW_H = 14, BIG = 1.25, TRAY = 17.8, GAP = 0.16, MAX_WAGONS = 6;
  var SPEEDS = [1.7, 3.1, 5];

  // ---- saved things ---------------------------------------------------------
  var KEY = 'tinytracks1', saveTimer = 0;
  function fresh() {
    function scene(l) { return { p: [], t: [], i: l.map(function (a) { return { k: a[0], x: a[1], y: a[2] }; }) }; }
    return {
      sound: true, speed: 1, zoom: true, lands: 1,
      slots: [
        [{ t: 'steam', c: '#2fa84f' }, { t: 'coal', c: '#4a5568' }, { t: 'coach', c: '#e8443a' }, { t: 'zoo', c: '#2fa84f' }],
        [{ t: 'puffer', c: '#2f7fe0' }, { t: 'tanker', c: '#f59a1c' }, { t: 'gifts', c: '#9b5de5' }],
        [{ t: 'express', c: '#e8443a' }, { t: 'coach', c: '#ffd02e' }, { t: 'icecream', c: '#ff7eb6' }],
        [{ t: 'comet', c: '#9b5de5' }, { t: 'tender', c: '#9b5de5' }, { t: 'double', c: '#e8443a' }, { t: 'coach', c: '#2f7fe0' }],
        [{ t: 'saddle', c: '#ffd02e' }, { t: 'mixer', c: '#f59a1c' }, { t: 'logs', c: '#2fa84f' }],
        [{ t: 'tram', c: '#2fc0cf' }]
      ],
      worlds: [
        scene([['tree', 14.5, 3.5], ['tree', 15.6, 4.3], ['apple', 37, 5], ['pine', 38.5, 15.5], ['pine', 39.8, 16.2], ['house', 40, 9], ['cow', 17, 12], ['flowers', 20, 15.6], ['barn', 4, 25], ['sheep', 7.5, 26], ['tree', 14, 25], ['boat', 24, 20], ['girl', 35.5, 12]]),
        scene([['pine', 14, 5], ['pine', 15.2, 6], ['pine', 38, 6], ['pine', 39.4, 7], ['pine', 37, 13], ['igloo', 40, 14], ['cabin', 26, 25], ['iceberg', 34, 23.5], ['snowboy', 17, 13], ['husky', 18.4, 13.4], ['rocks', 21, 21], ['polar', 37, 9.5], ['penguin', 29.5, 19.3], ['penguin', 30.4, 19.7], ['snowman', 15.5, 10], ['seal', 38, 18]]),
        scene([['nomad', 38, 7], ['pyramid', 14, 7], ['pyramid', 16.4, 8.2], ['beachhut', 40, 21], ['boat', 20, 28], ['boat', 32, 28.5], ['rocks', 10, 19], ['crab', 17, 18], ['balloon', 36, 14], ['sunboy', 35, 19], ['camel', 38.5, 10.8], ['palm', 9.8, 8.5], ['palm', 12.4, 21], ['cactus', 40.5, 14.5], ['fennec', 13.5, 12]])
      ]
    };
  }
  // Saves from before each map had its own toys: anything still exactly where the game first put it changes to suit the map. Toys the child placed or moved stay.
  function dress() {
    [[['house', 40, 14, 'igloo'], ['lighthouse', 26, 25, 'cabin'], ['boat', 34, 23.5, 'iceberg'], ['boy', 17, 13, 'snowboy'], ['dog', 18.4, 13.4, 'husky']],
      [['tent', 38, 7, 'nomad'], ['wheel', 14, 7, 'pyramid'], ['lighthouse', 40, 21, 'beachhut'], ['duck', 17, 18, 'crab'], ['boy', 35, 19, 'sunboy']]].forEach(function (l, n) {
      var w = S.worlds[n + 1], kept = 0;
      w.i.forEach(function (it) { l.forEach(function (a) { if (it.k === a[0] && it.x === a[1] && it.y === a[2]) { it.k = a[3]; kept++; } }); });
      if (!w.p.length && kept === l.length) { var have = w.i.map(function (it) { return it.x + ',' + it.y; }); fresh().worlds[n + 1].i.forEach(function (it) { if (have.indexOf(it.x + ',' + it.y) < 0) w.i.push(it); }); }
    });
    S.lands = 1;
  }
  var S = fresh();
  try {
    var old = JSON.parse(localStorage.getItem(KEY));
    if (old && old.worlds && old.worlds.length === 3 && old.slots && old.slots.length >= 3) { old.slots = old.slots.concat(S.slots.slice(old.slots.length)); S = old; if (!S.lands) dress(); } // older saves had three trains
  } catch (e) { /* Nothing saved, or storage is off: start fresh. */ }
  function saveNow() { clearTimeout(saveTimer); saveTimer = 0; if (world) world.t = trains.map(freeze); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage is off */ } }
  function save() { if (!saveTimer) saveTimer = setTimeout(saveNow, 400); }

  // ---- state ------------------------------------------------------------------
  var world = null, theme = 'meadow', screen = 'home', playing = false, trains = [], net = null, nextId = 1;
  var W = 0, H = 0, R = 16, px = 1, U = 50, cam = { x: 26, y: 9 }, camTo = null, zoom = 1, pinch = null, lead = null;
  var ground = document.createElement('canvas'), bg = document.createElement('canvas'), groundFor = '', dirty = true, PU = 50;
  var bits = [], pops = [], past = [], time = 0, tab = 0, lastSide = 1, lastId = 0, chosenTrain = null, idle = 0, taught = 0;
  var fingers = new Map(), sprites = {};

  function viewW() { return W - (playing ? 0 : TRAY * R); }
  function sx(x) { return (x - cam.x) * U + viewW() / 2; }
  function sy(y) { return (y - cam.y) * U + H / 2; }
  function wx(x) { return (x - viewW() / 2) / U + cam.x; }
  function wy(y) { return (y - H / 2) / U + cam.y; }
  function clampCam(q) {
    var hw = viewW() / U / 2, hh = H / U / 2;
    q.x = hw * 2 > T.W ? T.W / 2 : Math.max(hw, Math.min(T.W - hw, q.x)); q.y = Math.max(hh, Math.min(T.H - hh, q.y));
    return q;
  }
  // 1 is the normal size. Zoomed right out, the whole map just fills the screen.
  function setZoom(z) { var u = Math.min(H / VIEW_H, W / 20); zoom = Math.max(H / T.H / u, W / T.W / u, Math.min(1.7, z)); U = u * zoom; }
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    R = Math.min(H / 37.5, W / 56); document.documentElement.style.fontSize = R + 'px';
    // Full sharpness is wasted effort on a small tablet, so cap the canvas size.
    px = Math.min(window.devicePixelRatio || 1, 1000 / H, 1800 / W); px = Math.max(px, 0.75);
    view.width = Math.round(W * px); view.height = Math.round(H * px);
    var u = Math.min(H / VIEW_H, W / 20); PU = Math.min(u * px, 90); setZoom(zoom); sprites = {}; groundFor = ''; dirty = true;
    clampCam(cam);
    if (screen === 'home') cards();
    tray();
  }
  function network() { return net || (net = T.network(world.p)); }
  function lifted(p, s, a) { return p.k === 'hill' ? A.raise(p, s, a) : a; }
  function bridges() { var n = network(); return n.cross || (n.cross = T.crossings(n, lifted)); } // where one line passes over another

  // ---- pictures kept ready ------------------------------------------------------
  function bake(cv, th, pieces, scale) {
    var g = cv.getContext('2d'); g.setTransform(scale, 0, 0, scale, 0, 0);
    pieces.forEach(function (p) { local(g, p, function () { A.under(g, p, th); }); });
    pieces.forEach(function (p) { A.track(g, p, function (x, y) { return A.wet(th, x, y, 0.1); }, th); });
    pieces.forEach(function (p) { if (p.k !== 'hill') A.joints(g, p); });
  }
  // What happens when a train calls at each kind of stop: how long, which sound, and what floats up.
  var STOPS = {
    station: [2.6, 'bell', 'heart', '#ff5d8f'], grand: [3, 'chime', 'heart', '#ff5d8f'], halt: [2.4, 'bell', 'heart', '#ffb02e'],
    police: [3, 'siren', 'star', '#2f7fe0'], fire: [3, 'clang', 'star', '#ff8a1c'], shed: [2.6, 'hammer', 'star', '#ffd02e'], crane: [1, 'winch', 'star', '#ffd02e']
  };
  var CALLS = { station: 1, grand: 1, halt: 1 };                    // where people get on and off
  var BUILT = { station: 1, grand: 1, halt: 1, police: 1, fire: 1, tunnel: 1, crossing: 1, wash: 1, shed: 1, turntable: 1, crane: 1, drawbridge: 1, hill: 1 }, spins = {}, gates = {}, cranes = {}, walkers = [];
  function local(g, p, fn) {
    if (!BUILT[p.k]) return;
    var q = T.geo(p).paths[0], m = T.at(q, q.len / 2);
    g.save(); g.translate(m[0], m[1]); g.rotate(m[2]); g.scale(0.01, 0.01); fn(); g.restore();
  }
  function rebake() {
    if (groundFor !== theme) {
      ground.width = bg.width = Math.round(T.W * PU); ground.height = bg.height = Math.round(T.H * PU);
      var g = ground.getContext('2d'); g.setTransform(PU, 0, 0, PU, 0, 0); A.terrain(g, theme); groundFor = theme;
    }
    var b = bg.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.drawImage(ground, 0, 0);
    bake(bg, theme, world.p.filter(function (p) { return !popping(p); }), PU); dirty = false;
  }
  // Draw once, reuse every frame. Sizes are in art units (100 = one grid step).
  function sprite(name, w, h, oy, fn) {
    var s = sprites[name];
    if (!s) {
      var cv = document.createElement('canvas'), k = PU / 100;
      cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k); var g = cv.getContext('2d');
      g.scale(k, k); g.translate(w / 2, oy); fn(g); s = sprites[name] = { cv: cv, w: w / 100, h: h / 100, oy: oy / 100 };
    }
    return s;
  }
  function stamp(s) { c.drawImage(s.cv, -s.w / 2, -s.oy, s.w, s.h); }

  // ---- little flying bits ---------------------------------------------------------
  function bit(k, x, y, vx, vy, life, size, col) { if (bits.length < 160) bits.push({ k: k, x: x, y: y, vx: vx, vy: vy, life: life, max: life, size: size, col: col }); }
  function stars(x, y, n) {
    for (var i = 0; i < n; i++) { var a = Math.random() * 6.3, v = 1.5 + Math.random() * 2.5; bit('star', x, y, Math.cos(a) * v, Math.sin(a) * v - 1, 0.7, 0.18, A.PAINTS[i % 7]); }
  }
  function puffs(x, y) { for (var i = 0; i < 9; i++) { var a = i * 0.7; bit('puff', x, y, Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0.6, 0.35, '#fff'); } }

  // ---- changing the railway ---------------------------------------------------------
  function shot() { return JSON.stringify({ p: world.p, i: world.i, t: trains.map(freeze) }); }
  function remember() { past.push(shot()); if (past.length > 40) past.shift(); $('undo').classList.remove('off'); }
  function undo() {
    if (!past.length) { Sound.play('boing'); return; }
    var o = JSON.parse(past.pop()); world.p = o.p; world.i = o.i; world.t = o.t; Sound.play('poof');
    if (!past.length) $('undo').classList.add('off');
    changed(true);
  }
  function changed(reload) {
    net = null; dirty = true;
    if (reload) trains = world.t.map(thaw).filter(Boolean);
    else trains = trains.filter(function (t) {
      if (T.valid(network(), t)) { fitTrain(t); return true; }
      var at = t.pos && t.pos[0], n = at && T.nearest(world.p, at[0], at[1]);
      if (n && n.d < 2.5) { put(t, n.p.id, n.b, Math.cos(n.a - at[2]) < 0, n.s); return true; }
      if (at) puffs(at[0], at[1]);
      return false;
    });
    trains.forEach(pose);
    if (trains.indexOf(chosenTrain) < 0) chosenTrain = trains[0] || null;
    var open = T.looseEnds(world.p).length; $('bear').classList.toggle('ready', !world.p.length || open > 1);
    $('big').classList.toggle('wow', screen === 'world' && world.p.length > 3 && !open);
    save();
  }
  function popping(p) { return pops.some(function (q) { return q.p === p; }); }
  function addPieces(list) {
    var before = T.looseEnds(world.p).length;
    list.forEach(function (p, i) { p.id = nextId++; world.p.push(p); lastId = p.id; pops.push({ p: p, t: -i * 0.09 }); });
    list.forEach(function (p) { if (/[CW]/.test(T.KINDS[p.k].shape)) lastSide = p.side; });
    var last = list[list.length - 1], open = T.openEnds(world.p);
    if (list.length === 1) open.some(function (e) {               // close a tiny leftover gap
      if (e.p !== last) return false;
      var n = T.gapAhead(e, open); if (!n) return false;
      var q = T.attach(n === 2 ? 'straight' : 'short', e, 1, 0, n === 2 ? 2 : 0);
      if (!T.inside(q) || T.stacked(q, world.p)) return false;
      q.id = nextId++; world.p.push(q); pops.push({ p: q, t: -0.2 }); return true;
    });
    world.i.forEach(function (it) { if (onTrack(it.x, it.y, A.ITEMS[it.k].r)) settle(it); });
    changed();
    if (before && !T.looseEnds(world.p).length && world.p.length > 3) {
      setTimeout(function () { Sound.play('cheer'); }, 250);
      world.p.forEach(function (p) { var q = T.centre(p); stars(q[0], q[1], 4); }); hop();
      if (!trains.length) sendTrain(0);
    }
  }
  function onTrack(x, y, r) {
    return world.p.some(function (p) {
      if (Math.abs(p.x - x) > 7 || Math.abs(p.y - y) > 7) return false;
      if (beside(p, x, y, r)) return true;
      return T.geo(p).paths.some(function (q) { return q.pts.some(function (a) { return Math.hypot(a[0] - x, a[1] - y) < r + 0.42; }); });
    });
  }
  // Is this spot on the platform, building or turntable that comes with a piece?
  function beside(p, x, y, r) {
    var K = T.KINDS[p.k], q = T.centre(p), b = A.standAt(p);
    return (K.sided && Math.hypot(q[0] - x, q[1] - y) < r + 0.5) || (K.shape === 'T' && Math.hypot(q[0] - x, q[1] - y) < r + 2.2) || (p.k === 'switch' && nearPlate(p, x, y, r)) || ((p.k === 'shed' || p.k === 'drawbridge') && Math.hypot(q[0] - x, q[1] - y) < r + 1.1) ||
      (p.k === 'hill' && [-1.6, 0, 1.6].some(function (d) { return Math.hypot(q[0] + Math.cos(q[2]) * d - x, q[1] + Math.sin(q[2]) * d - y) < r + 1.2; })) ||
      (!!b && Math.abs(b.x - x) < b.w / 2 + r * 0.6 && y > b.y - b.h && y < b.y + r);
  }
  function nearPlate(p, x, y, r) { var l = T.lever(p); return Math.hypot(l.x + l.nx * 1.25 - x, l.y + l.ny * 1.25 - y) < r + 0.8; }
  // Slide something to the nearest sensible spot: off the rails, and boats on water.
  // `roomy` also keeps clear of other toys, and off any track behind something tall.
  function settle(it, roomy) {
    var D = A.ITEMS[it.k], best = null, r, a;
    function ok(x, y) {
      if (x < 0.8 || y < 1 || x > T.W - 0.8 || y > T.H - 0.5) return false;
      if (D.fly && !roomy) return true;
      if (!D.any && !D.fly && A.wet(theme, x, y, D.water ? -0.6 : 0.35) !== !!D.water) return false;
      if (roomy && (onTrack(x, y - D.h / 100 * BIG * 0.6, 0.6) || world.i.some(function (o) { return o !== it && Math.abs(o.x - x) < 1.5 && Math.abs(o.y - y) < 1.5; }))) return false;
      return !onTrack(x, y, D.r);
    }
    for (r = 0; r < 14 && !best; r += 0.35) for (a = 0; a < (r ? 16 : 1) && !best; a++) {
      var x = it.x + Math.cos(a * Math.PI / 8) * r, y = it.y + Math.sin(a * Math.PI / 8) * r; if (ok(x, y)) best = [x, y];
    }
    if (best) { if (it.vx === undefined) { it.vx = it.x; it.vy = it.y; } it.x = best[0]; it.y = best[1]; }
  }
  // Somewhere near (x, y) that a loose piece can lie. Tries further and further away.
  function lieDown(p) {
    var x = p.x, y = p.y;
    for (var r = 0; r < 9; r++) for (var i = -r; i <= r; i++) for (var j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      p.x = x + i; p.y = y + j; if (T.fits(p, world.p)) return p;
    }
    return null;
  }
  // Tapping a piece in the tray adds it to the end of the track.
  function tapTrack(k) {
    var open = T.openEnds(world.p), last = open.filter(function (e) { return e.p.id === lastId; }), rest = open.filter(function (e) { return e.p.id !== lastId; });
    rest.sort(function (a, b) { return Math.hypot(a.x - cam.x, a.y - cam.y) - Math.hypot(b.x - cam.x, b.y - cam.y); });
    var found = null;
    last.reverse().concat(rest).some(function (e) {
      var o = T.options(k, e, open).filter(function (p) { return T.fits(p, world.p); });
      o.sort(function (a, b) { return (a.side === lastSide ? 0 : 1) - (b.side === lastSide ? 0 : 1); });
      found = o[0]; return !!found;
    });
    if (!found) found = lieDown({ k: k, x: Math.round(cam.x) - 1, y: Math.round(cam.y), h: 0, side: 1 });
    if (!found) { Sound.play('boing'); return; }
    remember(); Sound.play('click'); addPieces([found]);
    var e = T.ends(found)[1]; peek(e.x, e.y);
  }
  function peek(x, y) { // bring a spot comfortably into view
    var hw = viewW() / U / 2 - 3.4, hh = H / U / 2 - 3, q = { x: cam.x, y: cam.y };
    if (x > q.x + hw) q.x = x - hw; if (x < q.x - hw) q.x = x + hw; if (y > q.y + hh) q.y = y - hh; if (y < q.y - hh) q.y = y + hh;
    camTo = clampCam(q);
  }
  function tapItem(k) {
    var it = { k: k, x: cam.x + (Math.random() - 0.5) * 9, y: cam.y + (Math.random() - 0.3) * 6 };
    remember(); settle(it, true); delete it.vx; delete it.vy; it.act = 1; world.i.push(it); stars(it.x, it.y - 0.5, 6); Sound.play(A.ITEMS[k].snd); peek(it.x, it.y); save();
  }
  // The bear finishes the railway.
  function hop() { var b = $('bear'); b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); }
  function starter() {
    var L = [['straight', 'curve+', 'curve+', 'grand-', 'curve+', 'curve+'], ['straight', 'tunnel', 'curve+', 'curve+', 'straight', 'straight', 'curve+', 'curve+'],
      ['straight', 'curve+', 'straight', 'curve+', 'police-', 'curve+', 'straight', 'curve+'], ['hill', 'curve+', 'curve+', 'straight', 'drawbridge', 'curve+', 'curve+'], ['straight', 'halt-', 'curve+', 'curve+', 'crane-', 'straight', 'curve+', 'curve+'], ['bend+', 'bend-', 'curve+', 'curve+', 'straight', 'bend-', 'bend+', 'curve+', 'curve+', 'short', 'short', 'short']];
    for (var i = 0, s = Math.floor(Math.random() * L.length); i < 40; i++) {
      var l = T.lay(Math.round(cam.x - 2 + (Math.random() - 0.5) * i / 2), Math.round(cam.y - 3 + (Math.random() - 0.5) * i / 2), 0, L[(s + i) % L.length]);
      if (l.every(T.inside) && !T.openEnds(l).length) return l;
    }
    return T.lay(22, 6, 0, L[0]);
  }
  function bridgeGap() {
    var open = T.openEnds(world.p), best = null, tries = 0;
    open.sort(function (a, b) { return !!a.spare - !!b.spare || (b.p.id === lastId) - (a.p.id === lastId) || Math.hypot(a.x - cam.x, a.y - cam.y) - Math.hypot(b.x - cam.x, b.y - cam.y); });
    open.slice(0, 3).forEach(function (a) {
      open.slice().sort(function (p, q) { return !!p.spare - !!q.spare || Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y); }).forEach(function (b) {
        if (b === a || tries++ > 5) return;
        var l = T.solve(a, b, world.p); if (l && (!best || l.length < best.length)) best = l;
      });
    });
    return best;
  }
  function help() {
    hop(); taught = 9;
    var l = world.p.length ? bridgeGap() : starter();
    if (l && l.length) { remember(); Sound.play('sparkle'); addPieces(l); if (!trains.length) sendTrain(0); }
    else { var K = [].concat.apply([], A.TOYS[theme]); tapItem(K[Math.floor(Math.random() * K.length)]); }
  }

  // ---- trains ---------------------------------------------------------------------------
  function carsOf(slot) {
    var x = 0; return S.slots[slot].map(function (v) { var l = A.def(v.t).len / 100, o = { t: v.t, c: v.c, len: l, off: x + l / 2 }; x += l + GAP; return o; });
  }
  function freeze(t) { var g = T.locate(network(), t, t.head); return { s: t.slot, id: g[3].id, b: g[3].b, r: g[3].r, d: g[4], g: t.cargo || '', m: t.riders || [] }; }
  function thaw(o) {
    var p = network().get(o.id); if (!p || !T.geo(p).paths[o.b] || !S.slots[o.s]) return null;
    return put({ slot: o.s, dir: 1, v: 0, wait: 0, cool: 0, beat: 0, cargo: o.g || '', riders: o.m || [] }, o.id, o.b, o.r, o.d);
  }
  function put(t, id, b, r, d) { T.seat(network(), t, id, b, r, d, 1); fitTrain(t); pose(t); return t; }
  // Use as many wagons as the track has room for, with space left to move.
  function fitTrain(t) {
    var all = carsOf(t.slot), last = all[all.length - 1], full = last.off + last.len / 2, room = 1.6, g = T.locate(network(), t, t.head);
    T.seat(network(), t, g[3].id, g[3].b, g[3].r, g[4], full + room);
    var have = t.head - t.tail;
    if (have < full + room - 0.001) all = all.filter(function (q, i) { return !i || q.off + q.len / 2 <= have - room; });
    last = all[all.length - 1]; t.cars = all; t.tail = Math.max(0, t.head - last.off - last.len / 2);
  }
  function who() { return Math.floor(Math.random() * A.PEOPLE.length); }
  // Which part of the train lines up with the middle of a stop: the coach, the wagon that carries crates, or the engine.
  function wagon(t, kinds) {
    for (var i = 0; i < kinds.length; i++) for (var j = 1; j < t.cars.length; j++) if (t.cars[j].t === kinds[i]) return j;
    return t.cars.length > 1 ? 1 : 0;
  }
  var COACH = { coach: 1, 'double': 1, saloon: 1, carriage: 1 };
  function cargoCar(t) { return wagon(t, ['coal', 'gifts', 'logs', 'mixer', 'tanker', 'icecream', 'tender']); }
  function lineUp(t, k) { return CALLS[k] ? (A.ENGINES[t.cars[0].t].seats && !t.cars.some(function (q) { return COACH[q.t]; }) ? 0 : wagon(t, ['coach', 'double', 'saloon', 'carriage'])) : k === 'crane' ? cargoCar(t) : 0; }
  function pose(t) {
    var n = network();
    t.pos = t.cars.map(function (q) {
      var a = T.locate(n, t, t.head - q.off + q.len * 0.3), b = T.locate(n, t, t.head - q.off - q.len * 0.3), pa = n.get(a[3].id), pb = n.get(b[3].id), size = 1;
      if (pa.k === 'hill' || pb.k === 'hill') { a = A.raise(pa, a[4], a); b = A.raise(pb, b[4], b); size = (a[3] + b[3]) / 2; }
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.05 ? Math.atan2(a[1] - b[1], a[0] - b[0]) : a[2], size];
    });
    // On a turntable the engine does not bend round the corner: it stops in the middle and is turned.
    var m = middle(t); if (!m || Math.abs(m.gap) > 0.57) return;
    var past = m.gap <= 0, a = past ? m.out : m.in; t.pos[0] = [m.at[0], m.at[1], a, 1];
    if (t.spin > 0) { var k = t.spin / 1.3; k = k * k * (3 - 2 * k); t.pos[0][2] = a - k * t.turned; }
  }
  // If the engine is on a turntable: how far to the middle, and its direction before and after it.
  function middle(t) {
    var n = network(), s = t.head - t.cars[0].off, l = T.locate(n, t, s), p = n.get(l[3].id); if (p.k !== 'turntable') return null;
    var half = T.geo(p).paths[l[3].b].len / 2, gap = (half - l[4]) * (l[3].r ? -1 : 1);
    return { p: p, gap: gap, at: l, 'in': T.locate(n, t, s + gap - 0.4)[2], out: T.locate(n, t, s + gap + 0.4)[2] };
  }
  function sendTrain(slot, x, y) {
    if (!world.p.length) { addPieces(starter()); }
    trains = trains.filter(function (t) { return t.slot !== slot; });
    var n = null;
    if (x !== undefined) n = T.nearest(world.p, x, y);
    else {
      var best = -1e9;                                             // the clearest bit of track near the middle of the screen
      world.p.forEach(function (p) {
        var q = T.geo(p).paths[0], m = T.at(q, q.len / 2), clear = 6;
        trains.forEach(function (t) { t.pos.forEach(function (a) { clear = Math.min(clear, Math.hypot(a[0] - m[0], a[1] - m[1])); }); });
        var score = clear * 4 - Math.hypot(m[0] - cam.x, m[1] - cam.y) * 0.5; if (score > best) { best = score; n = { p: p, b: 0, s: q.len / 2, a: m[2] }; }
      });
    }
    var t = put({ slot: slot, dir: 1, v: 0, wait: 0, cool: 0, beat: 0, cargo: '', riders: [who(), who()] }, n.p.id, n.b, Math.cos(n.a) < -0.01, n.s);
    trains.push(t); chosenTrain = t; t.pos.forEach(function (a) { stars(a[0], a[1], 4); }); toot(t); save();
    return t;
  }
  function horn(k) { return k === 'tram' ? 'bell' : A.ENGINES[k].smoke ? 'whistle' : 'honk'; }
  function toot(t) { Sound.play(horn(S.slots[t.slot][0].t)); }

  // Is one of these cars on a bridge that the other is going under?
  function apart(t, i, o, j, x, y) {
    var X = bridges(); if (!X.length) return false; var a = T.locate(network(), t, t.head - t.cars[i].off)[3].id, b = T.locate(network(), o, o.head - o.cars[j].off)[3].id;
    return X.some(function (Q) { return Q.spans.some(function (q) { return Math.hypot(q.x - x, q.y - y) < 2.6 && ((q.over[a] && q.under[b] && !q.over[b] && !q.under[a]) || (q.over[b] && q.under[a] && !q.over[a] && !q.under[b])); }); });
  }
  function drawBridgeOver(b) { // drawn once, then kept as a picture until the track or the screen size changes
    var z = PU, k = b.pic; // zooming only stretches the picture
    if (!k || k.z !== z) {
      var x = b.pts.concat.apply(b.pts, b.below.map(function (q) { return q.pts; })), x0 = 99, y0 = 99, x1 = -99, y1 = -99, cv = document.createElement('canvas'), g;
      x.forEach(function (a) { x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); }); x0 -= 1; y0 -= 1;
      cv.width = Math.ceil((x1 + 1 - x0) * z); cv.height = Math.ceil((y1 + 1 - y0) * z); g = cv.getContext('2d'); g.setTransform(z, 0, 0, z, -x0 * z, -y0 * z); A.overpass(g, b);
      k = b.pic = { z: z, x: x0, y: y0, cv: cv };
    }
    c.drawImage(k.cv, k.x, k.y, k.cv.width / z, k.cv.height / z);
  }
  // Which bridge each car is on, if any, so it can be drawn above that one and below any higher ones.
  function levels(t) {
    var n = network(), X = bridges().filter(function (b) { return b.parts.some(function (h) { return t.segs.some(function (g) { return g.id === h.id; }); }); });
    t.lev = t.cars.map(function (q) {
      var top = -1; if (X.length) for (var k = -2; k < 3; k++) { var g = T.locate(n, t, Math.max(t.tail, Math.min(t.head, t.head - q.off + k * q.len / 4))); X.forEach(function (b) { if (b.rank > top && b.parts.some(function (h) { return h.id === g[3].id && h.b === g[3].b && g[4] > h.s0 - 0.02 && g[4] < h.s1 + 0.02; })) top = b.rank; }); }
      return top;
    });
  }
  function runTrain(t, dt) {
    var goal = t.off || t.wait > 0 ? 0 : SPEEDS[S.speed], n = network();
    t.wait -= dt; t.cool -= dt; if (t.spin > 0) t.spin -= dt;
    var front = t.dir > 0 ? t.pos[0] : t.pos[t.pos.length - 1], a = front[2] + (t.dir > 0 ? 0 : Math.PI), car = t.dir > 0 ? t.cars[0] : t.cars[t.cars.length - 1];
    var fx = front[0] + Math.cos(a) * (car.len / 2 + 0.7), fy = front[1] + Math.sin(a) * (car.len / 2 + 0.7);
    if (goal && t.cool <= 0) trains.forEach(function (o) {
      if (o === t) return;
      o.pos.forEach(function (q, i) {
        if (!goal || Math.hypot(q[0] - fx, q[1] - fy) > 1.05 || apart(t, t.dir > 0 ? 0 : t.cars.length - 1, o, i, fx, fy)) return;
        if (Math.cos(q[2] + (o.dir > 0 ? 0 : Math.PI) - a) > 0.4) { goal = Math.min(goal, o.v * 0.8); if (o.off) { turn(t); goal = 0; } } // follow behind
        else { turn(t); goal = 0; }                                                                                                     // meet: bounce back
      });
    });
    var here = T.locate(n, t, t.head - t.cars[0].off), up = n.get(here[3].id), slope = T.height(up, here[4])[1] * (here[3].r ? -1 : 1) * t.dir;
    goal *= slope > 0 ? 1 - slope * 0.5 : 1 - slope * 0.7;                                    // slow up the hill, quick down it
    if (up.k === 'hill' && slope < -0.05 && t.top !== up.id && t.v) { t.top = up.id; Sound.play('whee'); } else if (up.k !== 'hill') t.top = 0;
    T.ahead(n, t, t.dir, 2.2).forEach(function (q) { if (n.get(q.id).k === 'drawbridge' && opened(n.get(q.id)) > 0 && q.d < t.v * t.v / 18 + 0.2) goal = 0; });
    t.v += Math.max(-9 * dt, Math.min(4 * dt, goal - t.v)); if (t.v < 0.02 && !goal) t.v = 0;
    if (t.v && !T.advance(n, t, t.v * dt * t.dir)) turn(t);
    var m = middle(t);
    if (!m) t.spun = 0;
    else if (t.spun !== m.p.id && Math.abs(m.gap) < 0.05 + t.v * dt) {
      t.spun = m.p.id; T.advance(n, t, m.gap + 0.001 * t.dir); t.v = 0; t.wait = 1.45; t.spin = 1.3; Sound.play('ratchet');
      var d = Math.atan2(Math.sin(m.out - m.in), Math.cos(m.out - m.in)) * t.dir; t.turned = Math.abs(d) < 0.1 ? Math.PI * 2 : d; // straight on gets a whole turn, for fun
      spins[m.p.id] = { t: 1.3, by: t.turned };
    }
    pose(t);
    var e = t.pos[0], p = n.get(T.locate(n, t, t.head - t.cars[0].off)[3].id);
    if (t.at && !t.segs.some(function (g) { return g.id === t.at; })) t.at = 0;
    t.segs.forEach(function (g) {
      var q = n.get(g.id), stop = STOPS[q.k]; if (!stop || t.at === q.id) return;
      var at = T.locate(n, t, t.head - t.cars[lineUp(t, q.k)].off);
      if (at[3].id === q.id && Math.abs(at[4] - T.geo(q).paths[0].len / 2) < 0.12 + t.v * dt * 2) call(t, q, stop);
    });
    if (p.k === 'tunnel' && t.tun !== p.id) toot(t);
    t.tun = p.k === 'tunnel' ? p.id : 0;
    if (p.k === 'wash' && Math.random() < dt * 14) { bit('bubble', e[0] + (Math.random() - 0.5) * 1.5, e[1] + (Math.random() - 0.5), 0, -0.8, 1.2, 0.1 + Math.random() * 0.16, '#fff'); Sound.play('bubble'); }
    t.beat -= t.v * dt;
    if (t.v > 0.2 && t.beat <= 0) {
      t.beat = slope > 0.1 ? 0.36 : 0.62; var smoky = A.ENGINES[t.cars[0].t].smoke; if (t === chosenTrain) Sound.play(smoky ? 'chuff' : 'hum');
      if (smoky && p.k !== 'tunnel' && p.k !== 'shed') { var f = t.cars[0].len / 2 - 0.31; bit('puff', e[0] + Math.cos(e[2]) * f, e[1] + Math.sin(e[2]) * f, (Math.random() - 0.5) * 0.4, -0.7, 1.3, 0.26, '#fff'); }
    }
  }
  // A train has arrived at a stop.
  function call(t, p, stop) {
    t.at = p.id; t.wait = stop[0]; t.v = Math.min(t.v, 0.9); Sound.play(stop[1]); var q = T.centre(p);
    if (CALLS[p.k]) t.wait = Math.max(t.wait, swap(t, p));
    if (p.k === 'crane') { if (t.cars.length > 1) { t.wait = 4.4; cranes[p.id] = { t: 0, train: t, load: !t.cargo, col: t.cargo || A.PAINTS[Math.floor(Math.random() * 7)] }; } return; }
    for (var i = 0; i < (CALLS[p.k] ? 3 : 6); i++) bit(stop[2], q[0] + (Math.random() - 0.5) * 2, q[1] - (CALLS[p.k] ? 0.9 : 0), (Math.random() - 0.5) * 0.5, (stop[2] === 'star' ? -3 : -1.1) - Math.random(), 1.5, 0.22, stop[3]);
  }

  // ---- passengers. p.ppl holds who waits at a stop, as [person, place on the platform]; t.riders who is on the train.
  var PLACES = [-1.15, 1.15, -0.85, 0.85, -0.55, 0.55];
  function crowd(p) { if (!p.ppl) p.ppl = [0, 1, 2].map(function (i) { return [who(), (i + p.id) % 6]; }); return p.ppl; }
  function place(p, i) {
    var q = T.geo(p).paths[0], m = T.at(q, q.len / 2), s = p.side || 1, nx = -Math.sin(m[2]) * s, ny = Math.cos(m[2]) * s, d = 0.64 + Math.max(0, ny) * 0.44, a = PLACES[i];
    return [m[0] + nx * d + Math.cos(m[2]) * a, m[1] + ny * d + Math.sin(m[2]) * a];
  }
  // Up to two people get off, then up to two who were already waiting get on. Returns how long that takes.
  function swap(t, p) {
    var ppl = crowd(p), on = ppl.slice(0, 2), when = 0.35, door = lineUp(t, p.k), used = ppl.map(function (w) { return w[1]; }), free = PLACES.map(function (_, i) { return i; }).filter(function (i) { return used.indexOf(i) < 0; });
    function doorway(i) { var a = t.pos[door], o = (i % 2 ? 0.4 : -0.4) * t.cars[door].len; return [a[0] + Math.cos(a[2]) * o, a[1] + Math.sin(a[2]) * o + 0.2]; }
    t.riders = t.riders || [];
    t.riders.splice(0, Math.min(2, free.length)).forEach(function (w, i) { var e = [w, free[i]]; ppl.push(e); walkers.push({ who: w, from: doorway(i), to: place(p, free[i]), t: -when, off: true, seat: e }); when += 0.4; });
    if (t.riders.length < 6) on.forEach(function (e, i) { ppl.splice(ppl.indexOf(e), 1); t.riders.push(e[0]); walkers.push({ who: e[0], from: place(p, e[1]), to: doorway(i), t: -when - 0.5, off: false }); when += 0.4; });
    return when + 1.7;
  }
  function drawPerson(w, x, y, k, up) { c.save(); c.translate(x, y - (up || 0)); c.scale(0.86 * k, 0.86 * k); stamp(sprite('who' + w + theme, 90, 130, 108, function (g) { A.passenger(g, w, theme); })); c.restore(); }
  function drawCrowd(p) {
    crowd(p).forEach(function (e, i) {
      if (walkers.some(function (w) { return w.seat === e; })) return;
      var a = place(p, e[1]); drawPerson(e[0], a[0], a[1], 1, Math.max(0, Math.sin(time * 2.2 + i * 2 + p.id)) * 0.05);
    });
  }
  function drawWalkers() {
    walkers.forEach(function (w) {
      var k = Math.max(0, w.t); if (w.off && w.t <= 0) return;
      var size = Math.min(1, w.off ? 0.3 + k * 3 : (1 - k) * 3 + 0.3); drawPerson(w.who, w.from[0] + (w.to[0] - w.from[0]) * k, w.from[1] + (w.to[1] - w.from[1]) * k, size, Math.abs(Math.sin(k * 12)) * 0.12);
    });
  }

  // ---- cranes and drawbridges ----------------------------------------------------------------
  // A crane job: 0 to 1 swings out, then back. Loading carries the crate out; unloading carries it back.
  function drawCrane(p) {
    var j = cranes[p.id], sw = 0, up = 0, col = '';
    if (j) {
      var k = j.t / 4; k = Math.max(0, Math.min(1, k)); var out = Math.max(0, Math.min(1, (k - 0.12) / 0.3)), back = Math.max(0, Math.min(1, (k - 0.6) / 0.3)); out = out * out * (3 - 2 * out); back = back * back * (3 - 2 * back);
      sw = out - back; if (j.load ? k < 0.5 : k > 0.5 && k < 0.97) { col = j.col; up = Math.sin(Math.PI * Math.max(0, Math.min(1, j.load ? k / 0.5 : (k - 0.5) / 0.47))); }
    }
    local(c, p, function () { A.boom(c, p.side || 1, sw, up, col); });
  }
  function opened(p) { var g = gates[p.id]; return !g || g.t < 0 ? 0 : g.t < 0.9 ? g.t / 0.9 : g.t < 4.2 ? 1 : Math.max(0, 1 - (g.t - 4.2) / 0.9); }
  // Only lift the bridge when no train is on it, or too close to stop in time.
  function liftBridge(p) {
    var g = gates[p.id] = gates[p.id] || { t: -1, idle: 0, n: 0 }, n = network(); if (g.t >= 0) return true;
    if (trains.some(function (t) { return t.segs.some(function (s) { return s.id === p.id; }) || T.ahead(n, t, t.dir, 2.4).some(function (q) { return q.id === p.id && q.d < t.v * t.v / 18 + 0.45; }); })) return false;
    g.t = 0; g.idle = 0; g.n++; Sound.play('creak'); return true;
  }
  function drawBridge(p) {
    var half = T.geo(p).paths[0].len * 50, g = gates[p.id];
    local(c, p, function () { if (g && g.t > 0.9 && g.t < 4.2) A.skiff(c, 175 - (g.t - 0.9) / 3.3 * 350, A.PAINTS[g.n % 7]); A.leaves(c, half, opened(p), time); });
  }
  function machines(dt) {
    world.p.forEach(function (p) {
      if (p.k === 'drawbridge') {
        var g = gates[p.id] = gates[p.id] || { t: -1, idle: 4, n: p.id };
        if (g.t >= 0) { var was = g.t; g.t += dt; if (was < 1.4 && g.t >= 1.4) Sound.play('horn'); if (was < 4.2 && g.t >= 4.2) Sound.play('creak'); if (g.t > 5.1) g.t = -1; }
        else if (playing && (g.idle += dt) > 11) { g.idle = 9; liftBridge(p); }
      }
      var j = cranes[p.id];
      if (j) { var b = j.t; j.t += dt; if (b < 2 && j.t >= 2) { j.train.cargo = j.load ? j.col : ''; Sound.play('thunk'); } if (b < 2.5 && j.t >= 2.5) Sound.play('winch'); if (j.t > 4) delete cranes[p.id]; }
    });
    walkers = walkers.filter(function (w) { var b = w.t; w.t += dt / 0.8; if (b <= 0 && w.t > 0) Sound.play('step'); return w.t < 1; });
  }
  // ---- red sliders: a child pulls these to choose the way -------------------------------------------
  var levers = {};                                                  // where each one is drawn, sliding towards where it is set
  function rest(p) { return p.k === 'switch' ? (p.sw ? 1 : 0) : p.out === undefined ? Math.PI / 4 : A.PORT[p.out] + A.BESIDE; }
  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function drawLever(p, dt) {
    var v = p.id && levers[p.id] !== undefined ? levers[p.id] : rest(p), pulled = false, glow = 0.5 + 0.5 * Math.sin(time * 4);
    fingers.forEach(function (f) { if (f.kind === 'lever' && f.piece === p) pulled = true; });
    if (!pulled) { var d = rest(p) - v; v += (p.k === 'switch' ? d : wrap(d)) * Math.min(1, dt * 14); } if (p.id) levers[p.id] = v;
    if (p.k === 'switch') A.slider(c, p, v, pulled ? 1.4 : glow); else { var q = A.dial(p, v); A.knob(c, q[0], q[1], 0.42, pulled ? 1.4 : glow); }
  }
  function knobAt(p) { // where to touch it, on the map
    if (p.k === 'turntable') return A.dial(p, rest(p)); var l = T.lever(p), k = 1.6 - rest(p) * 0.75; return [l.x + l.nx * k, l.y + l.ny * k];
  }
  function reach() { return Math.min(1.6, Math.max(1, 1 / zoom)); } // zoomed out, things are small, so touches reach further
  function leverNear(x, y) {
    var best = null, bd = 0.85 * reach();
    world.p.forEach(function (p) {
      var d = 9, k;
      if (p.k === 'turntable') { k = knobAt(p); d = Math.hypot(k[0] - x, k[1] - y); }
      else if (p.k === 'switch') { // anywhere on the yellow plate will do
        var l = T.lever(p), out = (x - l.x) * l.nx + (y - l.y) * l.ny, side = Math.abs((x - l.x) * l.ny - (y - l.y) * l.nx); if (out > 0.42 && out < 2.5) d = Math.max(side, out - 1.7);
      }
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }
  function ways(p) { var idx = network().idx, l = [0, 1, 2, 3].filter(function (i) { return T.mate(idx, p, i); }); return l.length > 1 ? l : [0, 1, 2, 3]; }
  function setWay(p, v) {
    if (p.k === 'switch') { if ((p.sw || 0) === v) return false; p.sw = v; } else { if (p.out === v) return false; p.out = v; }
    Sound.play('clunk'); var q = knobAt(p); stars(q[0], q[1], 6); save(); return true;
  }
  function nextWay(p) { if (p.k === 'switch') { setWay(p, p.sw ? 0 : 1); return; } var l = ways(p), i = l.indexOf(p.out); setWay(p, l[(i + 1) % l.length]); }
  function pull(f) {
    var p = f.piece, x = wx(f.x), y = wy(f.y);
    if (p.k === 'switch') {
      var l = T.lever(p), v = Math.max(0, Math.min(1, (1.6 - (x - l.x) * l.nx - (y - l.y) * l.ny) / 0.75)); levers[p.id] = v;
      if (p.sw ? v < 0.4 : v > 0.6) f.did = setWay(p, p.sw ? 0 : 1) || f.did;
    } else {
      var q = T.geo(p).paths[0], m = T.at(q, q.len / 2), a = wrap(Math.atan2(y - m[1], x - m[0]) - m[2]), best = null, bd = 9; levers[p.id] = a;
      ways(p).forEach(function (i) { var d = Math.abs(wrap(A.PORT[i] + A.BESIDE - a)); if (d < bd) { bd = d; best = i; } });
      if (bd < 0.6) f.did = setWay(p, best) || f.did;
    }
  }
  function turn(t) { if (t.cool > 0) return; t.dir = -t.dir; t.wait = 0.6; t.cool = 1.6; t.v = 0; if (t === chosenTrain) toot(t); }
  function near(p, d) { var m = T.centre(p); return trains.some(function (t) { return t.pos.some(function (a) { return Math.hypot(a[0] - m[0], a[1] - m[1]) < d; }); }); }

  // ---- drawing the world ------------------------------------------------------------------
  function drawWorld(dt) {
    if (dirty) rebake();
    var z = U * px, vx0 = wx(0), vy0 = wy(0);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = A.THEMES[theme].a; c.fillRect(0, 0, view.width, view.height);
    c.drawImage(bg, vx0 * PU, vy0 * PU, W / U * PU, H / U * PU, 0, 0, view.width, view.height);
    c.setTransform(z, 0, 0, z, -vx0 * z, -vy0 * z);
    var x1 = wx(W) + 2, y1 = wy(H) + 3; function seen(x, y) { return x > vx0 - 2 && x < x1 && y > vy0 - 2 && y < y1; }
    function near2(p) { var q = T.centre(p); return q[0] > vx0 - 3.5 && q[0] < x1 + 1.5 && q[1] > vy0 - 3.5 && q[1] < y1 + 1; }

    pops = pops.filter(function (q) {
      var was = q.t; q.t += dt; if (q.t < 0) return true;
      if (was <= 0 && q.t > 0 && was < 0) Sound.play('click');
      var k = Math.min(1, q.t / 0.22), s = 1 + 0.25 * Math.sin(k * Math.PI), m = T.centre(q.p);
      c.save(); c.translate(m[0], m[1]); c.scale(s, s); c.translate(-m[0], -m[1]); piece(q.p); c.restore();
      if (k < 1) return true;
      stars(m[0], m[1], 5); dirty = true; return false;
    });
    world.p.forEach(function (p) { if (p.k === 'switch' && !popping(p)) A.points(c, p, time); });
    world.p.forEach(function (p) {
      if (p.k === 'drawbridge' && !popping(p)) drawBridge(p);
      if (p.k !== 'turntable' || popping(p)) return;
      var s = spins[p.id], k = 0; if (s) { s.t -= dt; if (s.t <= 0) delete spins[p.id]; else { k = s.t / 1.3; k = k * k * (3 - 2 * k) * s.by; } }
      local(c, p, function () { A.deck(c, -k); }); if (!s) A.wayOut(c, p, time);
    });
    var open = T.openEnds(world.p, network().idx);
    open.forEach(function (e) {
      if (playing && e.spare) return;
      c.save(); c.translate(e.x, e.y); c.rotate(e.h * Math.PI / 4);
      if (playing) { A.box(c, 0.02, -0.45, 0.2, 0.9, 0.06, '#e8443a'); A.box(c, 0.02, -0.12, 0.2, 0.24, 0.02, '#fff'); }
      else { var k = 0.5 + 0.5 * Math.sin(time * 4); A.dot(c, 0.3, 0, 0.42 + k * 0.16, 'rgba(255,255,255,' + (0.3 + 0.2 * k) + ')'); A.dot(c, 0.3, 0, 0.25 + k * 0.05, '#ffd02e'); }
      c.restore();
    });
    trains.forEach(levels); trains.forEach(function (t) { drawTrain(t, -1); });
    world.p.forEach(function (p) { if (near2(p) && !popping(p)) { above(p, trains.length && playing && near(p, p.k === 'crossing' ? 3.2 : p.k === 'shed' ? 2.2 : 1.7)); if (p.k === 'crane') drawCrane(p); if (CALLS[p.k]) drawCrowd(p); } });
    bridges().forEach(function (b, i, all) {
      if (b.x > vx0 - 3 && b.x < x1 + 1 && b.y > vy0 - 3 && b.y < y1 && !b.parts.some(function (h) { return popping(network().get(h.id)); })) drawBridgeOver(b);
      if (!all[i + 1] || all[i + 1].rank !== b.rank) trains.forEach(function (t) { drawTrain(t, b.rank); });
    });
    drawWalkers();
    world.i.slice().sort(function (a, b) { return (A.ITEMS[a.k].fly ? 99 : 0) + a.y - (A.ITEMS[b.k].fly ? 99 : 0) - b.y; }).forEach(function (it) {
      if (it.vx !== undefined) { it.vx += (it.x - it.vx) * Math.min(1, dt * 9); it.vy += (it.y - it.vy) * Math.min(1, dt * 9); if (Math.abs(it.vx - it.x) + Math.abs(it.vy - it.y) < 0.02) { delete it.vx; delete it.vy; } }
      if (it.act > 0) { it.act = Math.max(0, it.act - dt * 1.3); if (!it.act) delete it.act; }
      var x = it.vx === undefined ? it.x : it.vx, y = it.vy === undefined ? it.y : it.vy; if (seen(x, y)) item(it, x, y);
    });
    world.p.forEach(function (p) { if ((p.k === 'switch' || p.k === 'turntable') && !popping(p) && near2(p)) drawLever(p, dt); });
    bits = bits.filter(function (b) {
      b.life -= dt; if (b.life <= 0) return false;
      b.x += b.vx * dt; b.y += b.vy * dt; if (b.k === 'star') b.vy += 5 * dt; var k = b.life / b.max; c.globalAlpha = Math.min(1, k * (b.k === 'puff' ? 0.75 : 2));
      if (b.k === 'puff') A.dot(c, b.x, b.y, b.size * (2 - k), b.col);
      else if (b.k === 'bubble') { c.beginPath(); c.arc(b.x, b.y, b.size, 0, 7); c.fillStyle = 'rgba(255,255,255,.5)'; c.fill(); c.strokeStyle = '#7fc8f0'; c.lineWidth = 0.03; c.stroke(); }
      else if (b.k === 'heart') { var s = b.size; c.beginPath(); c.moveTo(b.x, b.y + s); c.bezierCurveTo(b.x - s * 2, b.y - s * 0.4, b.x - s * 0.7, b.y - s * 1.5, b.x, b.y - s * 0.4); c.bezierCurveTo(b.x + s * 0.7, b.y - s * 1.5, b.x + s * 2, b.y - s * 0.4, b.x, b.y + s); c.fillStyle = b.col; c.fill(); }
      else { c.save(); c.translate(b.x, b.y); c.rotate(b.life * 5); c.beginPath(); for (var i = 0; i < 10; i++) { var r = i % 2 ? b.size * 0.45 : b.size; c.lineTo(Math.cos(i * 0.6283) * r, Math.sin(i * 0.6283) * r); } c.closePath(); c.fillStyle = b.col; c.fill(); c.restore(); }
      c.globalAlpha = 1; return true;
    });
    fingers.forEach(function (f) { if (f.lifted) drawHeld(f); });
  }
  function above(p, by) { A.stand(c, p, time, by, theme); local(c, p, function () { A.over(c, p, time, by, theme); }); }
  function piece(p) { local(c, p, function () { A.under(c, p, theme); }); A.track(c, p, function (x, y) { return A.wet(theme, x, y, 0.1); }, theme); if (p.k !== 'hill') A.joints(c, p); if (p.k === 'turntable') local(c, p, function () { A.deck(c, 0); }); if (p.k === 'switch') A.points(c, p, time); if (p.k === 'switch' || p.k === 'turntable') drawLever(p, 0); if (p.k === 'drawbridge') drawBridge(p); above(p, false); if (p.k === 'crane') drawCrane(p); if (CALLS[p.k] && p.id) drawCrowd(p); }
  function item(it, x, y) {
    var D = A.ITEMS[it.k], a = it.act || 0, up = Math.abs(Math.sin(a * Math.PI * 3)) * a * (D.pal ? 0.55 : 0.12), sq = 1 + Math.sin(a * 20) * a * 0.1;
    if (D.fly) up += 0.5 + Math.sin(time * 1.3 + it.x) * 0.15; if (D.water) up += Math.sin(time * 2 + it.x) * 0.04;
    if (D.fly) A.dot(c, x, y, 0.35, 'rgba(20,40,20,.18)', 0.12);
    c.save(); c.translate(x, y - up); c.scale(BIG / sq, BIG * sq);
    stamp(sprite(it.k + theme, 230, D.h + 34, D.h + 14, function (g) { D.draw(g, theme); }));
    if (D.live) { c.scale(0.01, 0.01); D.live(c, time, a); }
    c.restore();
  }
  function drawTrain(t, lev) { // only the cars at this level
    if (t.lev.indexOf(lev) < 0) return;
    t.pos.forEach(function (a, i) {
      if (!i || Math.max(t.lev[i], t.lev[i - 1]) !== lev) return; var b = t.pos[i - 1];
      A.stroke(c, [[a[0] + Math.cos(a[2]) * t.cars[i].len * 0.45, a[1] + Math.sin(a[2]) * t.cars[i].len * 0.45], [b[0] - Math.cos(b[2]) * t.cars[i - 1].len * 0.45, b[1] - Math.sin(b[2]) * t.cars[i - 1].len * 0.45]], 0.13, '#30343f');
    });
    t.pos.forEach(function (a, i) { if (t.lev[i] === lev) car(t.cars[i], a, (a[3] || 1) * (i || !t.hop ? 1 : 1 + 0.12 * Math.sin(t.hop * 12))); });
    if (t.cargo && t.cars.length > 1 && t.lev[cargoCar(t)] === lev) { var q = t.pos[cargoCar(t)]; c.save(); c.translate(q[0], q[1]); c.rotate(q[2]); c.scale(0.01 * (q[3] || 1), 0.01 * (q[3] || 1)); A.crate(c, 0, 0, 40, t.cargo); c.restore(); } if (t.hop && t.lev[0] === lev) t.hop = Math.max(0, t.hop - 0.02);
  }
  function car(v, a, k) { c.save(); c.translate(a[0], a[1]); c.rotate(a[2]); c.scale(k, k); stamp(sprite('top' + v.t + v.c, 240, 100, 50, function (g) { A.top(g, v.t, v.c); }));
    if (A.METALS[v.c]) { // a gleam runs along shiny paint: the same shape in white, seen through a narrow moving slot
      var l = A.def(v.t).len / 200 + 0.3, x = (time % 2.4) / 0.9 * 2 * l - l;
      if (x < l) { c.beginPath(); c.moveTo(x - 0.12, 0.5); c.lineTo(x + 0.14, 0.5); c.lineTo(x + 0.34, -0.5); c.lineTo(x + 0.08, -0.5); c.closePath(); c.clip(); stamp(sprite('gleam' + v.t, 240, 100, 50, function (g) { A.top(g, v.t, v.c); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#fff'; g.fillRect(-120, -50, 240, 100); g.globalCompositeOperation = 'destination-in'; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(-120, -50, 240, 100); })); }
    }
    c.restore(); }
  function drawHeld(f) {
    if (f.x > viewW()) return;
    var x = wx(f.x), y = wy(f.y) - 0.7;
    if (f.kind === 'track') {
      if (f.snap) {
        A.stroke(c, T.geo(f.snap).paths[0].pts, 1.35, 'rgba(255,240,120,' + (0.55 + 0.25 * Math.sin(time * 9)) + ')'); piece(f.snap);
      } else { var m = T.centre({ k: f.k, x: 0, y: 0, h: f.h, side: f.side }); c.save(); c.translate(x - m[0], y - m[1]); piece({ k: f.k, x: 0, y: 0, h: f.h, side: f.side }); c.restore(); }
    } else if (f.kind === 'item') { c.save(); c.translate(x, y + 0.7); c.scale(1.12, 1.12); item({ k: f.k, x: 0 }, 0, 0); c.restore(); }
    else {
      var n = world.p.length && T.nearest(world.p, x, y);
      if (n && n.d < 3) { var q = T.at(T.geo(n.p).paths[n.b], n.s); A.dot(c, q[0], q[1], 0.7, 'rgba(255,240,120,.6)'); }
      car(S.slots[f.slot][0], [x, y, 0], 1.15);
    }
  }

  // ---- the workshop ----------------------------------------------------------------------------
  var shed = { slot: 0, sel: 0, turn: 0, slide: 0, hops: {} };
  function shedLayout() {
    var v = S.slots[shed.slot], total = 40, w = W - TRAY * R, out = [];
    v.forEach(function (q) { total += A.def(q.t).len + 14; });
    var k = Math.min((w - 3.6 * R) / total, H * 0.4 / 130), x = (w - 3 * R) / 2 + (total - 40) * k / 2;
    v.forEach(function (q) { var l = A.def(q.t).len * k; out.push({ x: x - l / 2, w: l }); x -= l + 14 * k; });
    return { k: k, y: H * 0.735, v: out };
  }
  function drawShed(dt) {
    var w = W - TRAY * R, f = H * 0.735, i, u = H / 600;
    c.setTransform(px, 0, 0, px, 0, 0);
    A.box(c, 0, 0, w + 20, H, 0, '#ffe2b0'); for (i = 0; i < 12; i++) A.box(c, 0, i * H / 12, w + 20, 2 * u, 0, 'rgba(190,120,50,.22)');
    A.box(c, 0, 0, w + 20, 70 * u, 0, '#d8463b'); A.box(c, 0, 62 * u, w + 20, 12 * u, 0, '#b8352c');
    for (i = 0; i < 3; i++) {
      var x = w * (0.2 + i * 0.3), q = 176 * u, r = 126 * u, y = 118 * u; A.box(c, x - q / 2 - 9 * u, y - 9 * u, q + 18 * u, r + 18 * u, 26 * u, '#fff');
      c.save(); A.rr(c, x - q / 2, y, q, r, 19 * u); c.clip(); c.fillStyle = '#9adcf8'; c.fillRect(x - q / 2, y, q, r); A.dot(c, x - q * 0.3, y + r * 1.15, q * 0.5, '#8fd152', r * 0.55); A.dot(c, x + q * 0.35, y + r * 1.1, q * 0.5, '#6dbb48', r * 0.4);
      var cx = x - q + ((time * 9 * u + i * 90 * u) % (q * 2)); A.dot(c, cx, y + 34 * u, 24 * u, '#fff', 11 * u); A.dot(c, cx + 17 * u, y + 27 * u, 16 * u, '#fff', 12 * u); c.restore();
      A.box(c, x - 3 * u, y, 6 * u, r, 0, '#fff'); A.box(c, x - q / 2 - 18 * u, y + r + 7 * u, q + 36 * u, 13 * u, 5 * u, '#e9bd84');
    }
    A.box(c, 0, f - 8 * u, w + 20, 34 * u, 0, '#a9713c'); A.box(c, 0, f - 1 * u, w + 20, 17 * u, 0, '#e9bd84'); A.box(c, 0, f + 1 * u, w + 20, 4 * u, 0, '#fbe3bd');
    A.box(c, 0, f + 26 * u, w + 20, H, 0, '#c9694a'); for (var j = 0; j < 7; j++) for (i = -1; i < w / (62 * u) + 1; i++) A.box(c, i * 62 * u + (j % 2) * 31 * u + 2 * u, f + 28 * u + j * 22 * u, 57 * u, 18 * u, 3 * u, j % 2 ? '#d67f5e' : '#dc8a68');
    var L = shedLayout(), V = S.slots[shed.slot]; shed.slide += (0 - shed.slide) * Math.min(1, dt * 6);
    if (Math.abs(shed.slide) < 0.5) shed.slide = 0; shed.turn = shed.slide / 18;
    V.forEach(function (v, n) {
      if (held() && held().car === v) return;
      var h = shed.hops[n] || 0; if (h) shed.hops[n] = Math.max(0, h - dt * 2);
      var x = L.v[n].x + (n && n === V.length - 1 || shed.all ? shed.slide : 0), y = L.y - Math.abs(Math.sin(h * 6.28)) * h * 40 * u;
      if (n) A.box(c, x + L.v[n].w / 2 - 6, L.y - 28 * L.k, 14 * L.k + 12, 7 * L.k, 3, '#30343f');
      c.save(); c.translate(x, y); c.scale(L.k, L.k); A.side(c, v.t, v.c, shed.turn); c.restore();
      if (n === shed.sel && tab === PAINT) { var by = L.y - 165 * L.k - Math.abs(Math.sin(time * 4)) * 12 * u; A.poly(c, [[x - 20 * u, by - 22 * u], [x + 20 * u, by - 22 * u], [x, by + 6 * u]], '#e8443a'); }
    });
    S.slots.forEach(function (s, n) { // which of the trains
      var b = shedBadge(n), on = n === shed.slot; A.dot(c, b.x, b.y + 4 * u, b.r, 'rgba(0,0,0,.2)'); A.dot(c, b.x, b.y, b.r, '#fff'); A.dot(c, b.x, b.y, b.r * 0.87, on ? '#ffd02e' : '#cfe8fb');
      c.save(); c.translate(b.x, b.y + b.r * 0.42); var k = b.r * 1.45 / A.def(s[0].t).len; c.scale(k, k); A.side(c, s[0].t, s[0].c, 0); c.restore();
    });
    bits = bits.filter(function (b) { b.life -= dt; if (b.life <= 0) return false; b.x += b.vx * dt * 60 * u; b.y += b.vy * dt * 60 * u; b.vy += 5 * dt; A.dot(c, b.x, b.y, b.size * 45 * u * (b.life / b.max), b.col); return true; });
    fingers.forEach(function (f) {
      if (!f.lifted || f.x > w) return;
      if (f.kind === 'paint') blobOf(c, f.x, f.y, 30 * u, f.k); else { var v = f.car || { t: f.k, c: A.def(f.k).col }; c.save(); c.translate(f.x, f.y + 30 * u); c.scale(L.k * 1.1, L.k * 1.1); A.side(c, v.t, v.c, 0); c.restore(); }
    });
  }
  function blobOf(g, x, y, r, col) {
    if (A.METALS[col]) { var m = g.createLinearGradient(x, y - r, x, y + r); A.METALS[col].forEach(function (s) { m.addColorStop(s[0], s[1]); }); blob(g, x, y, r, m); A.twinkle(g, x + r * 0.55, y - r * 0.72, r * 0.42); return; }
    blob(g, x, y, r, col);
  }
  function blob(g, x, y, r, col) { A.dot(g, x, y, r, col); A.dot(g, x + r * 0.75, y + r * 0.6, r * 0.42, col); A.dot(g, x - r * 0.85, y - r * 0.5, r * 0.36, col); A.dot(g, x - r * 0.3, y - r * 0.35, r * 0.24, 'rgba(255,255,255,.65)'); }
  function shedBadge(n) { var w = W - TRAY * R, step = Math.min(7 * R, (w - R) / S.slots.length), r = Math.min(2.9 * R, step * 0.44); return { x: w / 2 + (n - (S.slots.length - 1) / 2) * step, y: H - 3.7 * R, r: r }; }
  function held() { var h = null; fingers.forEach(function (f) { if (f.lifted) h = f; }); return h; }
  function shedAt(x, y) { var L = shedLayout(), n = -1; if (y > L.y - 170 * L.k && y < L.y + 20) L.v.forEach(function (v, i) { if (Math.abs(x - v.x) < v.w / 2 + 6) n = i; }); return n; }
  function shedAdd(k, x) {
    var V = S.slots[shed.slot], v = { t: k, c: A.def(k).col };
    if (A.ENGINES[k]) { if (V[1] && V[1].t === 'tender') V.splice(1, 1); V[0] = v; if (A.ENGINES[k].tender) { V.splice(1, 0, { t: 'tender', c: v.c }); if (V.length > MAX_WAGONS + 1) V.pop(); } shed.sel = 0; shed.hops[0] = 1; Sound.play(horn(k)); burst(0); }
    else {
      if (V.length > MAX_WAGONS) V.pop(); var at = V.length;
      if (x !== undefined) { at = 1; shedLayout().v.forEach(function (q, i) { if (i && x < q.x) at = i + 1; }); }
      V.splice(at, 0, v); if ((k === 'saloon' || k === 'carriage') && V.length <= MAX_WAGONS) V.splice(at, 0, { t: k, c: v.c }); // these come as a pair
      shed.sel = at; if (x === undefined) shed.slide = -W * 0.45; else shed.hops[at] = 0.6; Sound.play('click');
    }
    save();
  }
  function paint(n, col) { var V = S.slots[shed.slot]; if (!V[n]) n = 0; V[n].c = col; if (!n && V[1] && V[1].t === 'tender') V[1].c = col; shed.sel = n; shed.hops[n] = 0.7; Sound.play('sparkle'); burst(n, col); save(); }
  function burst(n, col) { var L = shedLayout(); for (var i = 0; i < 16; i++) bit('dot', L.v[n].x, L.y - 60 * L.k, (Math.random() - 0.5) * 7, -Math.random() * 5, 0.8, 0.2 + Math.random() * 0.2, col || A.PAINTS[i % 8]); }

  // ---- the tray ----------------------------------------------------------------------------------------
  var PAINT = 4, FREIGHT = ['coal', 'logs', 'tanker', 'mixer', 'gifts', 'tender'], STEAM = Object.keys(A.ENGINES).filter(function (k) { return A.ENGINES[k].smoke; });
  function not(list) { return function (k) { return list.indexOf(k) < 0; }; }
  var TRAYS = {
    world: [
      { pic: 'curve', col: '#e8443a', all: ['straight', 'curve', 'bend', 'short', 'switch', 'turntable', 'bridge', 'drawbridge', 'hill', 'crossing'] },
      { pic: 'police', col: '#f7c524', all: ['station', 'grand', 'halt', 'shed', 'police', 'fire', 'tunnel', 'wash', 'crane'] },
      { toys: 0, col: '#ff7eb6' }, { toys: 1, col: '#35ad4c' }, { toys: 2, col: '#2f8fe8' }, // each map has its own: see lands.js
      { pic: 'steam', col: '#9b5de5', all: ['#0', '#1', '#2', '#3', '#4', '#5', 'shop'] }
    ],
    shed: [{ pic: 'steam', col: '#e8443a', all: STEAM }, { pic: 'express', col: '#9b5de5', all: Object.keys(A.ENGINES).filter(not(STEAM)) },
      { pic: 'coach', col: '#f59a1c', all: Object.keys(A.WAGONS).filter(not(FREIGHT)) }, { pic: 'coal', col: '#f7c524', all: FREIGHT }, { pic: 'paint', col: '#35ad4c', all: A.PAINTS }]
  };
  var PLAY = '<svg viewBox="0 0 24 24"><path d="M6 3v18l15-9z"/></svg>', GO = '<svg viewBox="0 0 44 24"><path d="M2 5h12v3h12V4h5v4h3l2 9h-3a4 4 0 0 0-7 0h-3a4 4 0 0 0-7 0h-3a4 4 0 0 0-7 0H2zm3 3v4h6V8z"/><circle cx="9" cy="19" r="3"/><circle cx="19.500" cy="19" r="3"/><circle cx="29.500" cy="19" r="3"/><path d="m37 6 6 5-6 5z"/></svg>';
  function pic(k, w, h) {
    var cv = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1), g; cv.width = Math.round(w * R * d); cv.height = Math.round(h * R * d); g = cv.getContext('2d');
    if (k === 'paint') { ['#e8443a', '#ffd02e', '#2f7fe0'].forEach(function (col, i) { A.dot(g, cv.width * (0.32 + i * 0.18), cv.height * (i % 2 ? 0.36 : 0.6), cv.width * 0.17, col); }); }
    else if (k[0] === '#' && k.length > 2) blobOf(g, cv.width / 2, cv.height / 2, cv.width * 0.3, k);
    else if (k[0] === '#') { // a whole little train
      var V = S.slots[+k[1]], rows = [V.slice(0, 1), V.slice(1)]; // the engine on top, its wagons underneath
      rows.forEach(function (row, n) {
        var total = -14; row.forEach(function (v) { total += A.def(v.t).len + 14; }); if (total < 0) return;
        var z = Math.min(cv.width * 0.96 / total, cv.height * (n ? 0.36 : 0.56) / 160), x = cv.width / 2 + total * z / 2, y = cv.height * (n ? 0.97 : V.length > 1 ? 0.58 : 0.75);
        row.forEach(function (v) { var l = A.def(v.t).len * z; g.save(); g.translate(x - l / 2, y); g.scale(z, z); A.side(g, v.t, v.c, 0); g.restore(); x -= l + 14 * z; });
      });
    } else if (k === 'shop') { g.save(); g.translate(cv.width / 2, cv.height / 2); var s = cv.height / 130; g.scale(s, s); g.rotate(0.75); A.box(g, -8, -34, 16, 84, 7, '#e9bd84'); A.box(g, -28, -52, 56, 26, 7, '#dfe4ec'); g.rotate(-1.5); A.box(g, -7, -24, 14, 74, 6, '#ffd02e'); A.dot(g, 0, -34, 21, '#ffd02e'); A.box(g, -8, -62, 16, 30, 3, '#2f8fe8'); g.restore(); }
    else A.icon(g, cv.width, k, '', theme);
    return cv;
  }
  function shiny() { return Shop.mode === 'all' || (Shop.sells && !!S.paints); }
  function tray() {
    if (screen === 'home') return;
    var set = TRAYS[screen].map(function (s) { var l = s.all || A.TOYS[theme][s.toys]; if (s.pic === 'paint' && shiny()) l = l.concat(Shop.paints); return { pic: s.pic || l[0], col: s.col, all: l }; }), tabs = $('tabs'), cells = $('cells'); if (tab >= set.length) tab = 0;
    tabs.innerHTML = cells.innerHTML = '';
    set.forEach(function (s, i) {
      var b = document.createElement('button'); b.className = 'tab' + (i === tab ? ' on' : ''); b.style.background = s.col; b.setAttribute('aria-label', s.pic); b.dataset.tab = i; b.appendChild(pic(s.pic, 3.5, 3.5));
      b.addEventListener('pointerdown', function () { tab = i; Sound.play('tap'); tray(); }); tabs.appendChild(b);
    });
    set[tab].all.forEach(function (k) {
      var b = document.createElement('button'), wide = k === 'shop', train = k[0] === '#' && k.length === 2; b.className = 'cell' + (wide ? ' wide' : '') + (wide ? ' shop' : train ? ' train' : ''); b.dataset.k = k; b.setAttribute('aria-label', k);
      b.appendChild(wide ? pic(k, 10.5, 5.6) : train ? pic(k, 4.9, 5.6) : pic(k, 5.2, 5.2));
      b.addEventListener('pointerdown', function (e) { grab(e, k); }); if (k === 'crane' || k === 'carriage') b.className += ' span'; cells.appendChild(b);
    });
    $('big').innerHTML = screen === 'shed' ? GO : PLAY; if (screen === 'shed') $('big').classList.remove('wow');
  }

  // ---- fingers. Each one is separate, so a resting palm does not stop play. ----------------------------------
  function grab(e, k) {
    e.preventDefault(); Sound.start(); Sound.play('pick');
    if (k === 'shop') { openShed(chosenTrain ? chosenTrain.slot : 0); return; }
    var kind = screen === 'shed' ? (tab === PAINT ? 'paint' : 'car') : /^#\d$/.test(k) ? 'train' : T.KINDS[k] ? 'track' : 'item';
    fingers.set(e.pointerId, { id: e.pointerId, from: 'tray', kind: kind, k: k, slot: +k[1], h: 0, side: lastSide, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
  }
  view.addEventListener('pointerdown', function (e) {
    e.preventDefault(); Sound.start(); idle = 0; hideHand();
    if (screen === 'home') return;
    var f = { id: e.pointerId, from: 'board', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: Date.now() }; fingers.set(e.pointerId, f);
    if (screen === 'shed') { f.n = shedAt(f.x, f.y); f.kind = f.n >= 0 ? 'car' : 'none'; return; }
    var x = wx(f.x), y = wy(f.y), best = 0.75, i;
    f.kind = 'pan';
    if ((f.piece = leverNear(x, y))) { f.kind = 'lever'; return; } // the sliders come first
    trains.forEach(function (t) { t.pos.forEach(function (a) { if (Math.hypot(a[0] - x, a[1] - y) < 0.95 * reach()) { f.kind = 'train'; f.train = t; f.slot = t.slot; } }); });
    if (f.kind === 'train') return;
    for (i = 0; i < world.i.length; i++) { var it = world.i[i], D = A.ITEMS[it.k], h = D.h / 100 * BIG, up = D.fly ? 0.5 : 0, d = Math.max(Math.abs(it.x - x) / Math.max(0.6, D.r * BIG), Math.abs(it.y - up - h / 2 - y) / (h / 2 + 0.25)) * 0.74; if (d < best) { best = d; f.kind = 'item'; f.item = it; f.k = it.k; } }
    if (f.kind === 'item') return;
    var n = world.p.length && T.nearest(world.p, x, y); if (n && n.d < 0.75 * reach() && n.p.k !== 'turntable') { f.kind = 'track'; f.piece = n.p; f.k = n.p.k; f.h = n.p.h; f.side = n.p.side || 1; }
    else { var st = world.p.filter(function (p) { return beside(p, x, y, 0.3); })[0] || (n && n.d < 0.75 && n.p); if (st) { f.kind = 'track'; f.piece = st; f.k = st.k; f.h = st.h; f.side = st.side || 1; } }
  });
  window.addEventListener('pointermove', function (e) {
    var f = fingers.get(e.pointerId); if (!f) return;
    f.x = e.clientX; f.y = e.clientY; idle = 0;
    if (pinch && (f === pinch.a || f === pinch.b)) { doPinch(); return; }
    if (!f.moved && Math.hypot(f.x - f.x0, f.y - f.y0) > R * 0.9) { f.moved = true; if (startPinch(f)) return; lift(f); }
    if (f.kind === 'lever' && f.moved) pull(f);
    if (f.kind === 'pan' && f.moved && !held()) {
      if (startPinch(f)) return;
      if (!lead || fingers.get(lead.id) !== lead || lead.kind !== 'pan') { lead = f; anchor(f); } // only one finger moves the map, or two would pull it to and fro
      if (f === lead) { cam.x = f.camX - (f.x - f.panX) / U; cam.y = f.camY - (f.y - f.panY) / U; clampCam(cam); camTo = null; }
    }
    if (f.lifted) $('tray').classList.toggle('over', f.x > viewW());
  });
  function anchor(f) { f.panX = f.x; f.panY = f.y; f.camX = cam.x; f.camY = cam.y; }
  // Two fingers put down together, or two that are both dragging the map. A palm that just rests there does not count.
  function startPinch(f) {
    if (S.zoom === false || screen !== 'world' || pinch || held() || f.from !== 'board' || f.kind === 'lever') return false;
    var o = null; fingers.forEach(function (g) { if (g !== f && g.from === 'board' && g.kind !== 'lever' && (Math.abs(g.at - f.at) < 300 || (g.kind === 'pan' && g.moved && f.kind === 'pan'))) o = g; });
    if (!o) return false;
    o.moved = f.moved = true; o.kind = f.kind = 'pan'; var mx = (o.x + f.x) / 2, my = (o.y + f.y) / 2;
    pinch = { a: f, b: o, d: Math.max(4 * R, Math.hypot(o.x - f.x, o.y - f.y)), z: zoom, x: wx(mx), y: wy(my) }; return true;
  }
  function doPinch() { // the spot between the fingers stays between the fingers
    var a = pinch.a, b = pinch.b, z = pinch.z * Math.max(4 * R, Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d;
    setZoom(Math.abs(z - 1) < 0.06 ? 1 : z); cam.x = pinch.x - ((a.x + b.x) / 2 - viewW() / 2) / U; cam.y = pinch.y - ((a.y + b.y) / 2 - H / 2) / U; clampCam(cam); camTo = null;
  }
  function lift(f) {
    if (f.kind === 'lever') return;
    if (f.kind === 'pan' || f.kind === 'none' || playing) { if (playing) f.kind = f.from === 'board' ? 'pan' : 'none'; return; }
    f.lifted = true; if (f.from === 'tray') { floater(f); return; }
    Sound.play('pick');
    if (screen === 'shed') { f.car = S.slots[shed.slot][f.n]; if (f.n > 0) $('tray').classList.add('bin'); return; }
    f.before = shot(); $('tray').classList.add('bin');
    if (f.kind === 'track') { world.p.splice(world.p.indexOf(f.piece), 1); changed(); }
    else if (f.kind === 'item') world.i.splice(world.i.indexOf(f.item), 1);
    else trains.splice(trains.indexOf(f.train), 1);
  }
  // A copy that follows the finger while it is still over the tray, which sits above the main canvas.
  function floater(f) {
    var cv = $('float'), p = pic(f.kind === 'train' ? S.slots[f.slot][0].t : f.k, 9, 9); cv.width = p.width; cv.height = p.height; cv.getContext('2d').drawImage(p, 0, 0); f.fl = true;
  }
  function letGo(e, cancelled) {
    var f = fingers.get(e.pointerId); if (!f) return;
    fingers.delete(e.pointerId); if (pinch && (f === pinch.a || f === pinch.b)) { lead = pinch.a === f ? pinch.b : pinch.a; anchor(lead); pinch = null; return; } // the other finger carries on dragging
    $('float').style.display = 'none'; $('tray').classList.remove('bin', 'over');
    if (!f.moved && !cancelled) { if (f.from === 'tray') tapTray(f); else tapBoard(f); return; }
    if (f.kind === 'lever' && !cancelled && !f.did) nextWay(f.piece); // pulled the wrong way? It still works
    if (!f.lifted) return;
    if (cancelled) { if (f.before) { var o = JSON.parse(f.before); world.p = o.p; world.i = o.i; world.t = o.t; changed(true); } return; }
    var gone = f.x > W - TRAY * R;
    if (screen === 'shed') { dropShed(f, gone); return; }
    if (f.before) { past.push(f.before); $('undo').classList.remove('off'); }
    if (gone) { if (f.from === 'board') { Sound.play('poof'); save(); } return; }
    var x = wx(f.x), y = wy(f.y) - 0.7;
    if (f.from === 'tray') remember();
    if (f.kind === 'track') {
      var p = T.snap(f.k, x, y, world.p);
      if (!p) { p = { k: f.k, x: 0, y: 0, h: f.h, side: f.side }; var m = T.centre(p); p.x = Math.round(x - m[0]); p.y = Math.round(y - m[1]); p = lieDown(p); }
      if (p) { if (f.piece && f.piece.sw) p.sw = f.piece.sw; taught++; Sound.play('click'); addPieces([p]); } else Sound.play('boing');
    } else if (f.kind === 'item') { var it = { k: f.k, x: x, y: y + 0.7 }; settle(it); it.act = 0.7; world.i.push(it); Sound.play(f.from === 'tray' ? A.ITEMS[f.k].snd : 'drop'); save(); }
    else sendTrain(f.slot, x, y);
  }
  window.addEventListener('pointerup', function (e) { letGo(e, false); });
  window.addEventListener('pointercancel', function (e) { letGo(e, true); });
  function tapTray(f) {
    if (screen === 'home') return;
    if (screen === 'shed') { if (f.kind === 'paint') paint(shed.sel, f.k); else shedAdd(f.k); return; }
    if (f.kind === 'track') { taught++; tapTrack(f.k); } else if (f.kind === 'item') tapItem(f.k); else { remember(); var t = sendTrain(f.slot); peek(t.pos[0][0], t.pos[0][1]); }
  }
  function dropShed(f, gone) {
    var V = S.slots[shed.slot];
    if (f.kind === 'paint') { if (!gone) { var n = shedAt(f.x, f.y); paint(n < 0 ? shed.sel : n, f.k); } return; }
    if (f.from === 'tray') { if (!gone) shedAdd(f.k, f.x); return; }
    if (f.n === 0) { Sound.play('drop'); return; }
    V.splice(V.indexOf(f.car), 1);
    if (gone || f.y < H * 0.2) { Sound.play('poof'); shed.sel = 0; }
    else { var at = 1; shedLayout().v.forEach(function (q, i) { if (i && f.x < q.x) at = i + 1; }); V.splice(at, 0, f.car); shed.sel = at; shed.hops[at] = 0.6; Sound.play('click'); }
    save();
  }
  function tapBoard(f) {
    if (screen === 'shed') {
      for (var n = 0; n < S.slots.length; n++) { var b = shedBadge(n); if (Math.hypot(b.x - f.x, b.y - f.y) < b.r * 1.15) { shed.slot = n; shed.sel = 0; shed.all = true; shed.slide = -W * 0.6; Sound.play('tap'); return; } }
      shed.all = false;
      if (f.n >= 0) { var v = S.slots[shed.slot][f.n]; shed.sel = f.n; shed.hops[f.n] = 1; Sound.play({ steam: 'whistle', puffer: 'whistle', diesel: 'honk', express: 'honk', coach: 'giggle', 'double': 'giggle', saloon: 'giggle', carriage: 'giggle', cattle: 'moo', tender: 'crunch', coal: 'crunch', logs: 'knock', tanker: 'bubble', mixer: 'whoosh', zoo: 'munch', gifts: 'sparkle', icecream: 'music' }[v.t] || horn(v.t)); }
      return;
    }
    if (f.kind === 'lever') { nextWay(f.piece); return; }
    if (f.kind === 'train') { chosenTrain = f.train; f.train.hop = 1; toot(f.train); driveIcons(); return; }
    if (f.kind === 'item') { f.item.act = 1; Sound.play(A.ITEMS[f.item.k].snd); return; }
    if (f.kind === 'track') { tapPiece(f.piece); return; }
    stars(wx(f.x), wy(f.y), 4); Sound.play('tap');
  }
  function tapPiece(p) {
    var m = T.centre(p);
    if (p.k === 'switch') { nextWay(p); return; }
    if (p.k === 'turntable') { if (!spins[p.id]) spins[p.id] = { t: 1.3, by: Math.PI }; Sound.play('ratchet'); return; }
    if (p.k === 'drawbridge') { if (!liftBridge(p)) Sound.play('ding'); return; }
    if (p.k === 'shed' && !playing) { openShed(chosenTrain ? chosenTrain.slot : 0); return; }
    if (playing) { Sound.play(STOPS[p.k] ? STOPS[p.k][1] : { crossing: 'ding', tunnel: 'boing', wash: 'bubble', hill: 'whee' }[p.k] || 'knock'); stars(m[0], m[1], 3); return; }
    // A loose curve flips over. A loose straight spins round.
    var idx = network().idx, a = T.mate(idx, p, 0), b = T.mate(idx, p, 1), others = world.p.filter(function (q) { return q !== p; }), q = null;
    if (!(a && b)) {
      if (T.KINDS[p.k].shape === 'C') q = T.attach(p.k, b ? { x: T.ends(p)[1].x, y: T.ends(p)[1].y, h: T.mod8(T.ends(p)[1].h + 4) } : { x: p.x, y: p.y, h: p.h }, b ? p.side : -(p.side || 1), 0);
      else if (!a && !b) q = { k: p.k, x: p.x, y: p.y, h: T.mod8(p.h + 1), side: p.side || 1 };
      if (q && p.len) q.len = p.len;
    }
    if (q && T.fits(q, others)) { remember(); world.p = others; Sound.play('click'); addPieces([q]); } else { Sound.play('knock'); pops.push({ p: p, t: 0 }); dirty = true; }
  }

  // ---- buttons and screens ----------------------------------------------------------------------------------------
  function press(id, fn) { $(id).addEventListener('pointerdown', function (e) { e.preventDefault(); Sound.start(); idle = 0; hideHand(); fn(e); }); }
  function show(s) { screen = s; body.className = s + (playing ? ' play' : ''); fingers.clear(); pinch = null; bits = []; tray(); }
  function openWorld(n) {
    world = S.worlds[n]; S.cur = n; theme = WORLDS[n]; playing = false; tab = 0; past = []; pops = []; gates = {}; cranes = {}; walkers = []; levers = {}; spins = {}; $('undo').classList.add('off');
    nextId = 1 + world.p.reduce(function (a, p) { return Math.max(a, p.id); }, 0); lastId = nextId - 1;
    setZoom(1); show('world'); cam = clampCam({ x: 26, y: 9 }); camTo = null; changed(true);
    if (trains[0]) { cam.x = trains[0].pos[0][0]; cam.y = trains[0].pos[0][1]; clampCam(cam); }
  }
  function setPlay(v) {
    if (v && !trains.length) { sendTrain(0); }
    var was = viewW(); playing = v; cam.x += (viewW() - was) / 2 / U; camTo = clampCam({ x: cam.x, y: cam.y }); // the menu slides away, but the map stays where it is, or glides if it would show past the edge
    if (v) { chosenTrain = chosenTrain || trains[0]; var e = chosenTrain.pos[0], ex = sx(e[0]), ey = sy(e[1]); if (ex < 0 || ex > W || ey < 0 || ey > H) peek(e[0], e[1]); // only move if the train is out of sight
      trains.forEach(function (t) { t.off = false; t.wait = 0.4; }); toot(chosenTrain); } else { Sound.play('tap'); save(); }
    show('world'); driveIcons();
  }
  function openShed(slot) { saveNow(); shed.slot = slot; shed.sel = 0; shed.all = true; shed.slide = -W * 0.5; tab = 0; show('shed'); }
  function leaveShed(go) {
    var s = shed.slot; tab = TRAYS.world.length - 1; show('world');
    trains.forEach(function (t) { fitTrain(t); pose(t); });
    if (go) { var t = trains.filter(function (q) { return q.slot === s; })[0] || sendTrain(s); chosenTrain = t; peek(t.pos[0][0], t.pos[0][1]); toot(t); }
    changed();
  }
  function goHome() { saveNow(); playing = false; world = null; trains = []; chosenTrain = null; show('home'); cards(); Sound.play('tap'); }
  function driveIcons() {
    var off = chosenTrain && chosenTrain.off;
    $('stop').className = 'round huge ' + (off ? 'green' : 'red'); $('stop').innerHTML = off ? PLAY : '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>';
    $('slow').innerHTML = '<svg viewBox="0 0 24 24">' + [0, 1, 2].map(function (i) { return '<path d="m' + (1 + i * 7) + ' 5 7 7-7 7z" opacity="' + (i <= S.speed ? 1 : 0.3) + '"/>'; }).join('') + '</svg>';
  }
  press('goHome', function () { if (screen === 'shed') leaveShed(false); else goHome(); });
  press('undo', undo); press('bear', help); press('stopPlay', function () { setPlay(false); });
  press('big', function () { if (screen === 'shed') leaveShed(true); else setPlay(true); });
  press('stop', function () { chosenTrain.off = !chosenTrain.off; Sound.play('ding'); driveIcons(); });
  press('toot', function () { chosenTrain.hop = 1; toot(chosenTrain); });
  press('slow', function () { S.speed = (S.speed + 1) % 3; Sound.play('tap'); driveIcons(); save(); });
  press('sound', function () { S.sound = !S.sound; Sound.set(S.sound); Sound.play('tap'); soundIcon(); saveNow(); });
  function settings(open) {
    $('settings').className = open ? 'open' : ''; $('supRow').style.display = Shop.sells ? '' : 'none';
    $('supRow').innerHTML = S.paints ? '<span><b>Thank you!</b><small>Gold and silver paint are unlocked</small></span><em></em>' : '<span><b>Support Tiny Tracks</b><small>Get gold and silver paint for the trains</small></span><em></em>';
    $('zoomSet').setAttribute('aria-checked', S.zoom !== false); }
  function howTo(open) {
    $('help').className = open ? 'open' : ''; if (!open) return;
    $('helpZoom').style.display = S.zoom === false ? 'none' : '';
    if ($('helpCurve').firstChild) return; // the pictures are the game's own, made the first time
    $('helpCurve').appendChild(pic('curve', 7, 7)); $('helpTrain').appendChild(pic('steam', 7, 7)); $('helpBear').innerHTML = $('bear').innerHTML.replace('id="paw"', ''); $('helpPlay').innerHTML = PLAY;
    var h = $('helpHand').appendChild($('hand').cloneNode(true)); h.removeAttribute('id'); h.removeAttribute('style'); $('helpBroom').appendChild($('clear').querySelector('svg').cloneNode(true));
  }
  press('ask', function () { Sound.play('tap'); howTo(true); });
  press('helpDone', function () { Sound.play('tap'); howTo(false); });
  $('help').addEventListener('pointerdown', function (e) { e.preventDefault(); if (e.target === $('help')) howTo(false); });
  press('cog', function () { Sound.play('tap'); settings(true); });
  press('setDone', function () { Sound.play('tap'); settings(false); });
  press('zoomSet', function () { S.zoom = S.zoom === false; Sound.play('tap'); settings(true); saveNow(); });
  $('settings').addEventListener('pointerdown', function (e) { e.preventDefault(); if (e.target === $('settings')) settings(false); }); // a tap outside closes it
  // ---- supporting the game (trial and Amazon builds; see shop.js). A sum keeps children out, then the offer, then thanks. ----
  var sum = null, supTimer = 0, paying = 0, restoring = false, price = '', asking = 0, note = '';
  function support(page) { // 'gate', 'offer', 'thanks' or nothing to close
    $('support').className = page ? 'open ' + page : ''; clearInterval(supTimer);
    if (page === 'gate') ask();
    if (page === 'offer' || page === 'thanks') { shine(); supTimer = setInterval(shine, 50); }
    if (page === 'offer') offer();
  }
  function offer() { // the price only ever comes from the shop
    $('supBuy').textContent = paying || asking ? 'One moment\u2026' : price ? 'Buy for ' + price : 'Try again'; $('supBuy').disabled = !!(paying || asking);
    $('supNote').textContent = paying || asking ? '' : note || (price ? '' : 'The Amazon shop can\u2019t be reached. Check the internet, then try again.');
  }
  function askPrice() { clearTimeout(asking); asking = setTimeout(function () { window.onShop('noprice'); }, 15000); Shop.load(); }
  function lockPaints() { // gold and silver trains go back to their first colours
    S.paints = false; S.slots.forEach(function (s) { s.forEach(function (v) { if (A.METALS[v.c]) v.c = A.def(v.t).col; }); }); saveNow(); cards();
  }
  // Answers from the shop. They can come at any time, such as when a parent approves a purchase a day later.
  window.onShop = function (what, value) {
    var open = $('support').className === 'open offer', mine = open && (paying || restoring);
    if (what === 'price' || what === 'noprice') { clearTimeout(asking); asking = 0; price = value || ''; }
    else if (what === 'none') { if (restoring) note = 'No earlier purchase was found on this Amazon account.'; restoring = false; }
    else {
      clearTimeout(paying); paying = 0; restoring = false;
      if (what === 'owned') { if (!S.paints) { S.paints = true; saveNow(); if (screen === 'shed') tray(); } if (mine) Sound.play('cheer'); if (open) support('thanks'); return; }
      if (what === 'lost') lockPaints();
      note = what === 'pending' ? 'Waiting for a parent to say yes. The paints will appear once they do.' : what === 'failed' ? 'Nothing was bought.' : what === 'unavailable' ? 'This can\u2019t be bought here at the moment.' : '';
    }
    if (open) offer();
  };
  function ask() {
    var a = 6 + Math.floor(Math.random() * 4), b = 3 + Math.floor(Math.random() * 7); sum = { is: String(a * b), got: '' }; $('supSum').innerHTML = a + ' &times; ' + b + ' ='; $('supGot').textContent = '';
  }
  function digit(d) {
    if (sum.got.length > 1) return; sum.got += d; $('supGot').textContent = sum.got; Sound.play('tap'); if (sum.got.length < 2) return; // every answer has two digits
    if (sum.got === sum.is) setTimeout(function () { if ($('support').className !== 'open gate') return; note = ''; if (!price) askPrice(); support('offer'); }, 200);
    else { $('supGot').className = 'no'; setTimeout(function () { $('supGot').className = ''; ask(); }, 500); }
  }
  function shine() { // two shiny trains, gleaming
    var cv = $('supShow'), d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(28 * R * d), h = Math.round(8.4 * R * d), g = cv.getContext('2d'), z = w / 470; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } else g.clearRect(0, 0, w, h);
    [['steam', 0.25], ['comet', 0.75]].forEach(function (e, i) { g.save(); g.translate(w * e[1], h * 0.95); g.scale(z, z); A.side(g, e[0], Shop.paints[i], 0); g.restore(); });
  }
  press('supRow', function () { Sound.play('tap'); settings(false); support(S.paints ? 'thanks' : 'gate'); });
  $('supKeys').addEventListener('pointerdown', function (e) { e.preventDefault(); if (e.target.dataset.d) digit(e.target.dataset.d); });
  press('supBuy', function () {
    if (paying || asking || S.paints) return; Sound.play('tap'); note = '';
    if (price) { paying = setTimeout(function () { paying = 0; offer(); }, 90000); Shop.buy(); } else askPrice();
    offer();
  });
  press('supOld', function () { if (paying || asking) return; Sound.play('tap'); restoring = true; note = 'Looking\u2026'; offer(); Shop.load(); });
  press('supReset', function () { lockPaints(); Sound.play('poof'); support(''); }); // trial only, so it can be tried again
  ['supNo', 'supNot', 'supDone'].forEach(function (id) { press(id, function () { Sound.play('tap'); support(''); }); });
  $('support').addEventListener('pointerdown', function (e) { e.preventDefault(); if (e.target === $('support')) support(''); });
  if (Shop.mode === 'trial') $('copy').innerHTML += ' &middot; Trial version';
  if (Shop.mode === 'amazon') document.documentElement.className = 'amazon';
  var clearTimer = 0; // clearing takes a long press, so it cannot happen by accident
  press('clear', function () { $('clear').classList.add('held'); clearTimer = setTimeout(function () { $('clear').classList.remove('held'); clearTimer = 0; if (!world.p.length && !world.i.length) return; remember(); world.p.concat(world.i).forEach(function (o) { puffs(o.x, o.y); }); world.p = []; world.i = []; trains = []; Sound.play('poof'); changed(); }, 1250); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { $('clear').addEventListener(n, function () { clearTimeout(clearTimer); $('clear').classList.remove('held'); }); });
  function soundIcon() { $('sound').className = 'round ' + (S.sound ? 'green' : 'red'); $('sound').innerHTML = '<svg viewBox="0 0 24 24"><path d="M2 9h5l6-5v16l-6-5H2z"/>' + (S.sound ? '<path d="M16 8q3 4 0 8" fill="none" stroke="#fff" stroke-width="2"/><path d="M19 5q5 7 0 14" fill="none" stroke="#fff" stroke-width="2"/>' : '<path d="m16 9 6 6m0-6-6 6" stroke="#fff" stroke-width="2.500"/>') + '</svg>'; }
  function cards() {
    $('cards').innerHTML = '';
    WORLDS.forEach(function (th, n) {
      var b = document.createElement('button'), cv = document.createElement('canvas'), g = cv.getContext('2d'), w = S.worlds[n], k; b.className = 'card'; b.setAttribute('aria-label', th);
      cv.width = Math.round(15 * R * px); cv.height = Math.round(12.4 * R * px); k = cv.width / 17;
      var at = w.p.length ? T.centre(w.p[0]) : [27, 9], ox = Math.max(0, Math.min(T.W - 17, at[0] - 8.5)), oy = Math.max(0, Math.min(T.H - 14.1, at[1] - 5.5));
      var big = document.createElement('canvas'); big.width = T.W * k; big.height = T.H * k; var q = big.getContext('2d'); q.scale(k, k); A.terrain(q, th); bake(big, th, w.p, k);
      w.p.forEach(function (p) { if (p.k === 'switch') { A.points(q, p, 0); A.slider(q, p, p.sw ? 1 : 0, 0); } A.stand(q, p, 0, false, th); local(q, p, function () { if (p.k === 'turntable') A.deck(q, 0); if (p.k === 'drawbridge') A.leaves(q, T.geo(p).paths[0].len * 50, 0, 0); if (p.k === 'crane') A.boom(q, p.side || 1, 0, 0, ''); A.over(q, p, 0, false, th); }); });
      T.crossings(T.network(w.p), lifted).forEach(function (b) { A.overpass(q, b); });
      w.i.forEach(function (it) { q.save(); q.translate(it.x, it.y); q.scale(0.01 * BIG, 0.01 * BIG); A.ITEMS[it.k].draw(q, th); if (A.ITEMS[it.k].live) A.ITEMS[it.k].live(q, 0.4, 0); q.restore(); });
      g.drawImage(big, -ox * k, -oy * k); b.appendChild(cv);
      if (!w.p.length) [ // toy, height, across, down
        [['tree', 0.62, 0.27, 0.8], ['cow', 0.36, 0.5, 0.94], ['barn', 0.74, 0.75, 0.84]], [['pine', 0.6, 0.18, 0.72], ['igloo', 0.46, 0.63, 0.68], ['polar', 0.44, 0.38, 0.94]], [['palm', 0.66, 0.2, 0.76], ['pyramid', 0.58, 0.64, 0.7], ['camel', 0.5, 0.42, 0.95]]][n].forEach(function (f) { // nothing built yet: show what lives here
        var D = A.ITEMS[f[0]], z = cv.height * f[1] / D.h; g.save(); g.translate(cv.width * f[2], cv.height * f[3]); g.scale(z, z); D.draw(g, th); g.restore();
      });
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); Sound.start(); Sound.play('tap'); setTimeout(function () { if (screen === 'home') openWorld(n); }, 130); }); $('cards').appendChild(b);
    });
  }
  var logo = null;
  function drawName() { // fits the space kept for it above the three cards
    var N = A.name, h = R * 10.2, z = Math.min(h / (N.top + N.foot), W * 0.86 / N.w), y = $('home').querySelector('h1').getBoundingClientRect().top + h - N.foot * z, x = (W - N.w * z) / 2, k = z * px;
    if (!logo || logo.k !== k) { logo = document.createElement('canvas'); logo.k = k; logo.width = Math.ceil((N.w + 0.6) * k); logo.height = Math.ceil((N.top + N.foot + 0.6) * k); var g = logo.getContext('2d'); g.setTransform(k, 0, 0, k, 0, N.top * k); A.logo(g); }
    c.save(); c.translate(x, y); c.scale(z, z); A.steam(c, time); c.drawImage(logo, 0, -N.top, logo.width / k, logo.height / k); c.restore();
  }
  function drawHome() {
    var u = H / 600, i; c.setTransform(px, 0, 0, px, 0, 0); var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#4fb0ea'); g.addColorStop(1, '#c8ecfb'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (i = 0; i < 5; i++) { var x = (i * 290 * u + time * (7 + i * 2) * u) % (W + 240 * u) - 120 * u, y = (50 + i * 67 % 170) * u; A.dot(c, x, y, 62 * u, 'rgba(255,255,255,.9)', 22 * u); A.dot(c, x - 18 * u, y - 14 * u, 30 * u, '#fff', 26 * u); A.dot(c, x + 24 * u, y - 9 * u, 24 * u, '#fff', 20 * u); }
    drawName();
    A.dot(c, W * 0.18, H + 40 * u, W * 0.42, '#8fd152', 190 * u); A.dot(c, W * 0.82, H + 50 * u, W * 0.46, '#7cc544', 210 * u); A.box(c, 0, H - 62 * u, W, 80 * u, 0, '#5fb03c');
    A.box(c, 0, H - 58 * u, W, 26 * u, 0, '#a9713c'); A.box(c, 0, H - 55 * u, W, 15 * u, 0, '#e9bd84');
    var V = S.slots[0].concat(S.slots[1].slice(1)), L = 0; V.forEach(function (v) { L += A.def(v.t).len + 14; }); var k = 0.95 * u, hx = (time * 75 * u) % (W + L * k + 100) - 20;
    V.forEach(function (v) { var l = A.def(v.t).len * k; c.save(); c.translate(hx - l / 2, H - 52 * u); c.scale(k, k); A.side(c, v.t, v.c, time * 3.2); c.restore(); hx -= l + 14 * k; });
  }

  // ---- a hand that shows what to do, if nothing happens for a while --------------------------------------------------
  var hand = null;
  function hideHand() { if (hand) { hand.cancel(); hand = null; } $('hand').style.display = 'none'; }
  function teach() {
    var h = $('hand'); if (hand || !h.animate) return;
    var from, to;
    if (T.looseEnds(world.p).length || !world.p.length) { if (tab !== 0) { tab = 0; tray(); } var r = $('cells').children[world.p.length ? 1 : 0].getBoundingClientRect(), e = T.openEnds(world.p)[0]; from = [r.left + r.width / 2, r.top + r.height / 2]; to = e ? [sx(e.x), sy(e.y)] : [viewW() / 2, H / 2]; to[0] = Math.max(60, Math.min(viewW() - 60, to[0])); to[1] = Math.max(60, Math.min(H - 60, to[1])); }
    else { var b = $('big').getBoundingClientRect(); from = [b.left + b.width / 2, b.top + b.height * 1.4]; to = [from[0], b.top + b.height / 2]; }
    h.style.display = 'block'; function at(p, s) { return 'translate(' + (p[0] - 1.8 * R) + 'px,' + p[1] + 'px) scale(' + s + ')'; }
    hand = h.animate([{ transform: at(from, 1.2), opacity: 0 }, { transform: at(from, 1), opacity: 1, offset: 0.2 }, { transform: at(to, 1), opacity: 1, offset: 0.8 }, { transform: at(to, 1.2), opacity: 0 }], { duration: 2400, iterations: 2, easing: 'ease-in-out' });
    hand.onfinish = hideHand;
  }

  // ---- the loop -------------------------------------------------------------------------------------------------------
  var lastT = 0, watch = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - lastT) / 1000 || 0); lastT = now; time += dt;
    if (screen === 'home') { drawHome(); return; }
    if (screen === 'shed') { drawShed(dt); follow(); return; }
    if (camTo) { cam.x += (camTo.x - cam.x) * Math.min(1, dt * 5); cam.y += (camTo.y - cam.y) * Math.min(1, dt * 5); if (Math.abs(cam.x - camTo.x) + Math.abs(cam.y - camTo.y) < 0.02) camTo = null; }
    if (playing) {
      trains.forEach(function (t) { runTrain(t, dt); });
      if ((watch -= dt) < 0) { // friends jump up when a train goes by, and the crossing rings
        watch = 0.45; world.i.forEach(function (it) { if (A.ITEMS[it.k].pal && !it.act && trains.some(function (t) { return t.v > 0.3 && Math.hypot(t.pos[0][0] - it.x, t.pos[0][1] - it.y) < 2.6; })) it.act = 0.8; });
        if (world.p.some(function (p) { return p.k === 'crossing' && near(p, 3.2); })) Sound.play('ding');
      }
    } else {
      if ((idle += dt) > 9 && taught < 4) { idle = -3; teach(); }
      var f = held();
      if (f && f.x < viewW()) { // near an edge, the map slides along
        var m = 2.6 * R, s = 7 * dt; if (f.x < m) cam.x -= s; if (f.x > viewW() - m * 0.7 && f.from === 'board') cam.x += s; if (f.y < m) cam.y -= s; if (f.y > H - m) cam.y += s; clampCam(cam);
        if (f.kind === 'track') { var had = f.snap; f.snap = T.snap(f.k, wx(f.x), wy(f.y) - 0.7, world.p); if (f.snap && !had) Sound.play('tap'); }
      }
    }
    machines(dt); follow(); drawWorld(dt);
  }
  function follow() { fingers.forEach(function (f) { if (!f.fl) return; var s = $('float').style; s.display = f.lifted && f.x > W - TRAY * R ? 'block' : 'none'; s.transform = 'translate(' + (f.x - 4.5 * R) + 'px,' + (f.y - 5.5 * R) + 'px)'; }); }

  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('visibilitychange', function () { Sound.sleep(document.hidden); if (document.hidden) saveNow(); });
  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', saveNow);
  // The Android back gesture steps back a screen. On the home screen it does nothing, so little hands stay in the game.
  window.onBack = function () { if ($('settings').className) settings(false); else if ($('support').className) support(''); else if ($('help').className) howTo(false); else if (screen === 'shed') leaveShed(false); else if (playing) setPlay(false); else if (screen === 'world') goHome(); };
  window.onSleep = function (s) { if (s) saveNow(); Sound.sleep(s); };
  window.tiny = { fresh: fresh, step: function () { trains.forEach(function (t) { runTrain(t, 1 / 40); }); machines(1 / 40); }, knob: function (id) { var q = knobAt(network().get(id)); return [sx(q[0]), sy(q[1])]; }, lift: function (id) { return liftBridge(network().get(id)); }, opened: function (id) { return opened(network().get(id)); }, state: function () { return { slots: S.slots, worlds: S.worlds, bridges: world ? bridges() : [], screen: screen, playing: playing, world: world, trains: trains, cam: cam, zoom: zoom, sx: sx, sy: sy, open: world ? T.openEnds(world.p).length : 0 }; } };
  Sound.set(S.sound); soundIcon(); resize(); requestAnimationFrame(frame);
  if (Shop.mode === 'amazon') { S.paints = Shop.owned(); if (!S.paints) lockPaints(); askPrice(); }
})();
