// Run with: node --test "test/*.test.js"
const test = require('node:test'), assert = require('node:assert');
const T = require('../assets/track.js');
let id = 0;
const ids = l => (l.forEach(p => { if (!p.id) p.id = ++id; }), l);
const oval = () => ids(T.lay(15, 6, 0, ['straight', 'curve+', 'curve+', 'straight', 'curve+', 'curve+']));

test('loops close exactly, starting in any direction', () => {
  for (let h = 0; h < 8; h++) for (const s of ['+', '-']) {
    assert.equal(T.openEnds(T.lay(22, 15, h, Array(4).fill('curve' + s))).length, 0);
    assert.equal(T.openEnds(T.lay(22, 15, h, Array(8).fill('bend' + s))).length, 0);
  }
  assert.equal(T.openEnds(oval()).length, 0);
});

test('a held piece snaps to an open end, and the finger picks which way a curve turns', () => {
  const t = T.lay(15, 15, 0, ['straight']);
  assert.equal(T.snap('curve', 20.2, 16.2, t).side, 1);
  assert.equal(T.snap('curve', 20.2, 13.8, t).side, -1);
  assert.equal(T.snap('curve', 30, 25, t), null);
  for (const k of Object.keys(T.KINDS)) {
    const p = T.snap(k, 19.6, 15, t);
    assert.ok(p, k);
    assert.equal(T.openEnds(t.concat(p)).length, { switch: 3, turntable: 4 }[k] || 2, k);
  }
});

test('a straight shrinks to fit a small gap', () => {
  const a = T.lay(10, 10, 0, ['straight']).concat(T.lay(15, 10, 0, ['straight']));
  const p = T.snap('straight', 14, 10, a);
  assert.equal(p.len, 2);
  assert.equal(T.openEnds(a.concat(p)).length, 2);
});

test('pieces cannot be stacked, but tracks can cross', () => {
  const a = T.lay(10, 10, 0, ['straight', 'straight', 'straight']);
  assert.ok(T.overlaps(T.lay(11, 10, 0, ['straight'])[0], a));
  assert.ok(T.stacked(T.lay(10, 10, 0, ['straight'])[0], T.lay(11, 10, 0, ['short'])), 'a long piece cannot hide a short one');
  assert.ok(!T.stacked(T.lay(14, 8, 2, ['straight'])[0], a));
});

test('the helper can finish any track with two open ends', () => {
  const kinds = ['straight', 'curve+', 'curve-', 'bend+', 'bend-', 'short', 'tunnel', 'station'];
  let seed = 7, done = 0, tried = 0;
  const rnd = n => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296 * n | 0;
  for (let run = 0; run < 150; run++) {
    let t = [], end = { x: 12 + rnd(20), y: 8 + rnd(14), h: rnd(8) };
    for (let i = 0; i < 2 + rnd(9); i++) {
      const s = kinds[rnd(kinds.length)], p = T.attach(s.replace(/[+-]/, ''), end, s.endsWith('-') ? -1 : 1, 0);
      if (!T.fits(p, t)) continue;
      t.push(p); end = T.ends(p)[1];
    }
    const o = T.openEnds(t);
    if (o.length !== 2) continue;
    tried++;
    const add = T.solve(o[0], o[1], t) || T.solve(o[1], o[0], t);
    if (add) { assert.equal(T.openEnds(t.concat(add)).length, 0); done++; }
  }
  console.log('finished', done, 'of', tried);
  assert.ok(tried > 100 && done === tried);
});

test('a train keeps its length and never jumps, forwards or backwards', () => {
  const t = oval(), sw = T.attach('switch', T.ends(t[0])[1], 1, 0);
  // Put points in the loop: straight through carries on to a dead end.
  const track = ids(T.lay(10, 6, 0, ['straight', 'switch-', 'straight', 'curve+', 'curve+', 'station']));
  track[1].sw = 0;
  for (const pieces of [t, track]) {
    const net = T.network(pieces), tr = T.seat(net, {}, pieces[0].id, 0, false, 1, 6);
    let dir = 1, turns = 0, prev = null;
    assert.ok(Math.abs(tr.head - tr.tail - 6) < 1e-6);
    for (let i = 0; i < 6000; i++) {
      if (!T.advance(net, tr, 0.05 * dir)) { dir = -dir; turns++; if (track[1]) track[1].sw ^= 1; }
      assert.ok(Math.abs(tr.head - tr.tail - 6) < 1e-6);
      assert.ok(T.valid(net, tr));
      const now = T.locate(net, tr, tr.head - 3);
      if (prev) assert.ok(Math.hypot(now[0] - prev[0], now[1] - prev[1]) < 0.08);
      prev = now;
      if (pieces === t && i === 3000) dir = -1;
    }
    assert.equal(turns > 0, pieces === track);
    assert.ok(tr.segs.length < 12);
  }
  assert.ok(sw);
});

test('a train on a very short track is cut to fit, and a lifted piece unseats it', () => {
  const p = ids(T.lay(10, 10, 0, ['straight', 'straight'])), net = T.network(p);
  const tr = T.seat(net, {}, p[0].id, 0, false, 1, 20);
  assert.equal(tr.head - tr.tail, 6);
  assert.ok(!T.valid(T.network([p[0]]), tr));
});

test('a turntable sends a train out a different way each time, without jumps', () => {
  for (const h of [0, 1]) {
    // Three tracks meet at the turntable. The fourth side is left empty.
    const tt = { k: 'turntable', x: 20, y: 14, h, side: 1 }, e = T.ends(tt), t = ids([tt].concat(...[0, 1, 2].map(i => T.lay(e[i].x, e[i].y, e[i].h, ['straight', 'straight', 'straight']))));
    const net = T.network(t), tr = T.seat(net, {}, t[1].id, 0, true, 0.1, 5), seen = new Set();
    assert.equal(T.openEnds(t).length, 4); assert.equal(T.looseEnds(t).length, 3);
    let dir = 1, prev = null;
    for (let i = 0; i < 12000; i++) {
      if (!T.advance(net, tr, 0.05 * dir)) dir = -dir;
      assert.ok(T.valid(net, tr)); assert.ok(Math.abs(tr.head - tr.tail - 5) < 1e-6);
      for (const s of tr.segs) seen.add(s.id);
      const now = T.locate(net, tr, tr.head - 2); if (prev) assert.ok(Math.hypot(now[0] - prev[0], now[1] - prev[1]) < 0.08); prev = now;
      if (i % 500 === 0) { const s = T.locate(net, tr, tr.head), c = T.seat(net, {}, s[3].id, s[3].b, s[3].r, s[4], 5); assert.ok(T.valid(net, c)); }
    }
    assert.equal(seen.size, t.length, 'it visited every piece');
  }
});

test('buildings beside the track stay on the map', () => {
  const p = side => ({ k: 'police', x: 20, y: 1, h: 0, side });
  assert.ok(!T.fits(p(-1), [])); assert.ok(T.fits(p(1), []));
});

test('a hill is as long as two straights, so loops with one still close', () => {
  assert.equal(T.looseEnds(T.lay(14, 6, 0, ['hill', 'curve+', 'curve+', 'straight', 'drawbridge', 'curve+', 'curve+'])).length, 0);
  assert.equal(T.looseEnds(T.lay(18, 6, 1, ['hill', 'curve+', 'curve+', 'straight', 'crane+', 'curve+', 'curve+'])).length, 0);
  const h = T.lay(14, 6, 0, ['hill'])[0]; assert.equal(T.height(h, 3)[0], 1); assert.ok(T.height(h, 1)[1] > 0 && T.height(h, 5)[1] < 0);
  assert.ok(T.stacked(T.lay(19, 6, 0, ['short'])[0], [h]));
});

test('a train knows what is coming, in both directions', () => {
  const t = ids(T.lay(8, 8, 0, ['straight', 'straight', 'straight', 'drawbridge'])), net = T.network(t), tr = T.seat(net, {}, t[1].id, 0, false, 2, 1.5);
  assert.deepEqual(T.ahead(net, tr, 1, 5).map(a => [a.id, a.d]), [[t[2].id, 1], [t[3].id, 4]]);
  assert.deepEqual(T.ahead(net, tr, -1, 5).map(a => [a.id, a.d]), [[t[0].id, 0.5]]);
});

test('a turntable knob decides the way out', () => {
  const tt = { k: 'turntable', x: 20, y: 14, h: 0, side: 1, out: 2 }, e = T.ends(tt), t = ids([tt].concat(...[0, 1, 2, 3].map(i => T.lay(e[i].x, e[i].y, e[i].h, ['straight', 'straight', 'straight']))));
  const net = T.network(t), go = from => { const tr = T.seat(net, {}, t[1 + from * 3].id, 0, true, 0.5, 1); for (let i = 0; i < 160; i++) T.advance(net, tr, 0.05); return Math.floor((t.findIndex(p => p.id === T.locate(net, tr, tr.head)[3].id) - 1) / 3); };
  for (const out of [1, 2, 3]) { tt.out = out; assert.equal(go(0), out); assert.equal(go(0), out); }
  tt.out = 0; assert.notEqual(go(0), 0, 'never straight back where it came from');
});

test('lines that cross become bridges, and lines that join do not', () => {
  const X = l => T.crossings(T.network(ids(l)));
  const across = T.lay(12, 10, 0, ['straight', 'straight', 'straight']), down = T.lay(16, 5, 2, ['straight', 'straight', 'straight']);
  let x = X([...across, ...down]); assert.equal(x.length, 1); assert.ok(Math.hypot(x[0].x - 16, x[0].y - 10) < 0.01); assert.ok(x[0].parts.every(q => q.id > across.length || !q.id), 'the newer line is on top');
  assert.equal(X([...T.lay(13, 10, 0, ['straight', 'straight']), ...T.lay(16, 7, 2, ['straight', 'straight'])]).length, 1, 'joints meeting at one point are one crossing');
  const b = [...T.lay(12, 10, 0, ['straight', 'bridge', 'straight']), ...down]; x = X(b); assert.equal(x[0].k, 'bridge', 'a bridge piece always goes on top');
  assert.equal(X([...across, ...T.lay(16, 10, 2, ['straight'])]).length, 0, 'a track that stops there does not cross');
  assert.equal(X(T.lay(16, 5, 0, ['switch+', 'straight', 'curve+', 'curve+', 'straight', 'straight', 'curve+', 'curve+'])).length, 0, 'a loop with points');
});
