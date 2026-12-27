// Plays the real app in Chromium with touch, the way a child would. Run with: node test/play.js [folder for screenshots] [only tests with this in the name]
const { chromium } = require('playwright'), assert = require('node:assert'), path = require('path');
const url = 'file://' + path.resolve(__dirname, '../assets/index.html'), shots = process.argv[2], only = process.argv[3] || '';
(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  const run = (name, size, fn) => name.includes(only) && play(name, size, fn).catch(e => { failed++; console.log('NOT OK -', name, '\n', e.stack.split('\n').slice(0, 9).join('\n')); });
  const play = async (name, size, fn) => {
    const ctx = await browser.newContext({ viewport: size, hasTouch: true }), p = await ctx.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.stack)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    const cdp = await ctx.newCDPSession(p), live = new Map();
    // Finger 1 is a real touch. The browser cannot lift one simulated touch while another stays down, so other fingers are pointer events.
    const send = (id, type) => {
      const [x, y] = live.get(id);
      if (id === 1) return cdp.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints: type === 'End' ? [] : [{ id, x, y }] });
      return p.evaluate(([id, type, x, y]) => (document.elementFromPoint(x, y) || document.body).dispatchEvent(new PointerEvent({ Start: 'pointerdown', Move: 'pointermove', End: 'pointerup' }[type], { pointerId: 90 + id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' })), [id, type, x, y]);
    };
    const t = {
      p, wait: ms => p.waitForTimeout(ms), pic: n => shots && p.screenshot({ path: `${shots}/${n}.png` }),
      down: (id, x, y) => (live.set(id, [x, y]), send(id, 'Start')),
      move: async (id, x, y, n = 8) => { const [a, b] = live.get(id); for (let i = 1; i <= n; i++) { live.set(id, [a + (x - a) * i / n, b + (y - b) * i / n]); await send(id, 'Move'); await p.waitForTimeout(n > 3 ? 16 : 6); } },
      up: async id => { await send(id, 'End'); live.delete(id); },
      mid: async s => { const r = await p.locator(s).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; },
      tapAt: async (x, y) => { await t.down(1, x, y); await p.waitForTimeout(30); await t.up(1); await p.waitForTimeout(120); },
      tap: async s => t.tapAt(...await t.mid(s)),
      drag: async (from, to) => { await t.down(1, ...from); await t.move(1, ...to); await p.waitForTimeout(80); await t.up(1); await p.waitForTimeout(200); },
      plant: async json => { // open again with this save, written from a plain page so that the game cannot save over it
        await p.goto(url.replace('index.html', 'style.css')); await p.evaluate(j => { localStorage.tinytracks1 = j; }, json); await p.goto(url); await p.waitForTimeout(400); },
      state: () => p.evaluate(() => { const s = tiny.state(); return { screen: s.screen, playing: s.playing, open: s.open, n: s.world ? s.world.p.length : 0, items: s.world ? s.world.i.length : 0, kinds: s.world ? s.world.p.map(q => q.k + (q.side || '')) : [], ends: s.world ? Track.openEnds(s.world.p).map(e => [s.sx(e.x), s.sy(e.y)]) : [], mids: s.world ? s.world.p.map(q => { const m = Track.centre(q); return [s.sx(m[0]), s.sy(m[1])]; }) : [], trains: s.trains.map(q => ({ cars: q.cars.length, at: q.pos[0], v: q.v })) }; })
    };
    await p.goto(url); await p.waitForTimeout(400);
    await fn(t);
    assert.deepEqual(errors, []); await ctx.close(); console.log('ok -', name);
    return true;
  };
  const HD8 = { width: 960, height: 600 };
  await Promise.all([
    run('drag pieces from the tray, and they click together', HD8, async t => {
      await t.pic('home'); await t.tap('.card'); await t.wait(300);
      await t.drag(await t.mid('[data-k=straight]'), [360, 260]);
      let s = await t.state(); assert.equal(s.n, 1); assert.equal(s.open, 2);
      const e = s.ends.sort((a, b) => b[0] - a[0])[0];
      await t.down(1, ...await t.mid('[data-k=curve]')); await t.move(1, e[0] + 70, e[1] + 100); await t.wait(100); await t.pic('dragging'); await t.up(1); await t.wait(300);
      s = await t.state(); assert.equal(s.n, 2); assert.equal(s.open, 2); assert.equal(s.kinds[1], 'curve1');
      await t.tap('#undo'); assert.equal((await t.state()).n, 1);
      await t.drag((await t.state()).mids[0], [880, 400]); assert.equal((await t.state()).n, 0, 'dropping on the tray throws it away');
      await t.tap('#undo'); assert.equal((await t.state()).n, 1);
    }),
    run('four taps on the curve make a circle, with a train on it', HD8, async t => {
      await t.tap('.card'); await t.wait(300);
      for (let i = 0; i < 4; i++) await t.tap('[data-k=curve]');
      let s = await t.state(); assert.equal(s.n, 4); assert.equal(s.open, 0); assert.equal(s.trains.length, 1);
      await t.wait(1500); await t.tap('#big'); await t.wait(1500);
      s = await t.state(); const a = s.trains[0].at; assert.ok(s.playing && s.trains[0].v > 2);
      await t.wait(700); const b = (await t.state()).trains[0].at; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1); await t.pic('running');
      await t.tap('#stop'); await t.wait(900); assert.equal((await t.state()).trains[0].v, 0);
    }),
    run('a palm resting on the screen does not stop play', HD8, async t => {
      await t.tap('.card'); await t.wait(300);
      await t.down(7, 200, 330); await t.drag(await t.mid('[data-k=straight]'), [420, 200]); assert.equal((await t.state()).n, 1); await t.up(7);
    }),
    run('clearing needs a long press, and can be undone', HD8, async t => {
      await t.tap('.card'); await t.wait(300); await t.tap('#bear'); await t.wait(300);
      const n = (await t.state()).n; assert.ok(n > 4); await t.tap('#clear'); assert.equal((await t.state()).n, n);
      await t.down(1, ...await t.mid('#clear')); await t.wait(1500); await t.up(1); assert.equal((await t.state()).n, 0);
      await t.tap('#undo'); assert.equal((await t.state()).n, n); assert.equal((await t.state()).open, 0);
    }),
    run('the workshop changes the train, and it is all remembered', HD8, async t => {
      await t.tap('.card >> nth=2'); await t.wait(300); await t.tap('#bear'); await t.wait(500);
      await t.tap('[data-tab="5"]'); await t.tap('[data-k=shop]'); await t.wait(800); assert.equal((await t.state()).screen, 'shed');
      await t.tap('[data-tab="2"]'); await t.tap('[data-k=zoo]'); await t.tap('[data-tab="1"]'); await t.tap('[data-k=diesel]'); await t.tap('[data-tab="4"]'); await t.tap('.cell >> nth=6'); await t.wait(900); await t.pic('workshop');
      await t.tap('#big'); await t.wait(700); const s = await t.state(); assert.equal(s.screen, 'world'); assert.equal(s.trains.length, 1); assert.equal(s.trains[0].cars, 5);
      await t.pic('beach'); await t.tap('#goHome'); await t.wait(300); await t.p.reload(); await t.wait(400); await t.pic('home-saved'); await t.tap('.card >> nth=2'); await t.wait(300);
      const r = await t.state(); assert.equal(r.n, s.n); assert.equal(r.trains[0].cars, 5); assert.deepEqual(r.kinds, s.kinds);
    }),
    run('trains call at the new stops and are turned on the turntable', HD8, async t => {
      await t.tap('.card'); await t.wait(300);
      // Drive a real loop: straight across the turntable, past every new stop and through the shed.
      await t.p.evaluate(() => {
        const s = tiny.state(), w = s.world, l = Track.lay(16, 4, 0, ['police-', 'grand-', 'shed', 'fire-', 'curve+', 'turntable', 'curve+', 'halt+', 'straight', 'straight', 'straight', 'curve+', 'straight', 'short', 'curve+']);
        l.forEach((p, i) => { p.id = i + 1; w.p.push(p); }); onBack();
      });
      await t.wait(200); await t.tap('.card'); await t.wait(300); let s = await t.state(); assert.equal(s.open, 2, 'only the spare turntable connectors are free');
      await t.tap('[data-tab="5"]'); await t.tap('.cell >> nth=0'); await t.wait(300); await t.pic('new-pieces'); await t.tap('#big'); await t.wait(2500); await t.pic('new-running');
      assert.deepEqual(await t.p.evaluate(() => Object.keys(Art.STANDS).filter(k => { const b = Art.standAt({ k, x: 9, y: 9, h: 0, side: 1 }); return !b || !(b.y > 9); })), [], 'every building has somewhere to stand');
      const seen = await t.p.evaluate(() => { // step the clock by hand: two minutes of driving
        const seen = {}; let jump = 0, last = null;
        for (let i = 0; i < 4800; i++) {
          tiny.step(); const s = tiny.state(), t = s.trains[0], n = Track.nearest(s.world.p, t.pos[0][0], t.pos[0][1]);
          if (t.at) seen[s.world.p.find(q => q.id === t.at).k] = 1; if (t.spin > 0) seen.turntable = 1; if (t.spin > 0) seen.spin = 1;
          if (last !== null) { let d = Math.abs(t.pos[0][2] - last) % (2 * Math.PI); d = Math.min(d, 2 * Math.PI - d); jump = Math.max(jump, d); } last = t.pos[0][2];
        }
        return { seen, jump };
      });
      for (const k of ['police', 'grand', 'shed', 'fire', 'halt', 'turntable', 'spin']) assert.ok(seen.seen[k], 'stopped at ' + k); assert.ok(seen.jump < 0.35, 'the engine snapped round by ' + seen.jump);
    }),
    run('the crane, drawbridge, hill and passengers all work', HD8, async t => {
      await t.tap('.card'); await t.wait(300);
      await t.p.evaluate(() => {
        const s = tiny.state(), w = s.world, l = Track.lay(18, 5, 0, ['hill', 'halt-', 'curve+', 'curve+', 'crane+', 'drawbridge', 'grand+', 'curve+', 'curve+']); l.forEach((p, i) => { p.id = i + 1; w.p.push(p); }); onBack();
      });
      await t.wait(200); await t.tap('.card'); await t.wait(300); assert.equal((await t.state()).open, 0);
      await t.tap('[data-tab="5"]'); await t.tap('.cell >> nth=0'); await t.wait(400); await t.pic('new2'); await t.tap('#big'); await t.wait(300);
      const r = await t.p.evaluate(() => {
        const out = { on: 0, off: 0, loads: 0, unloads: 0, lifts: 0, waited: 0, onOpenBridge: 0, up: 9, down: 0, big: 1, lost: 0 }, W = () => tiny.state().world, T0 = () => tiny.state().trains[0];
        const people = () => T0().riders.length + W().p.reduce((a, p) => a + (p.ppl ? p.ppl.length : 0), 0); let n = 0, cargo = '', riders = T0().riders.join(), was = 0;
        for (let i = 0; i < 12000; i++) {
          tiny.step(); const t = T0(), o = tiny.opened(6);
          if (i === 400) n = people(); if (i > 400 && people() !== n) out.lost = people() - n;
          if (t.riders.join() !== riders) { out.on++; riders = t.riders.join(); }
          if (t.cargo !== cargo) { out[t.cargo ? 'loads' : 'unloads']++; cargo = t.cargo; }
          if (o > 0 && !was) out.lifts++; was = o;
          if (i % 300 === 0) tiny.lift(6);
          if (o > 0.05 && t.segs.some(s => s.id === 6) && t.v > 0) out.onOpenBridge++;
          if (o > 0 && t.v === 0 && t.wait <= 0) out.waited++;
          const at = Track.locate(Track.network(W().p), t, t.head - t.cars[0].off); if (at[3].id === 1 && t.v) { if (at[3].r) at[4] = 6 - at[4]; if (at[4] > 1 && at[4] < 2) out.up = Math.min(out.up, t.v); if (at[4] > 4 && at[4] < 5) out.down = Math.max(out.down, t.v); }
          out.big = Math.max(out.big, t.pos[0][3]);
        }
        return out;
      });
      console.log(JSON.stringify(r));
      assert.ok(r.on > 4 && r.loads > 2 && r.unloads > 2 && r.lifts > 3 && r.waited > 20, 'everything happened'); assert.equal(r.onOpenBridge, 0, 'no train drives onto an open bridge');
      assert.equal(r.lost, 0, 'nobody disappears'); assert.ok(r.up < 2.2 && r.down > 4 && r.big > 1.2, 'slow up, quick down');
    }),
    run('red sliders choose the way, while building and while trains run', HD8, async t => {
      await t.tap('.card'); await t.wait(300);
      await t.p.evaluate(() => {
        const w = tiny.state().world, tt = { k: 'turntable', x: 27, y: 7, h: 0, side: 1 }, e = Track.ends(tt), l = [...Track.lay(18, 7, 0, ['straight', 'switch+', 'straight']), tt, ...Track.lay(e[1].x, e[1].y, 0, ['straight']), ...Track.lay(e[2].x, e[2].y, 2, ['straight', 'curve+', 'straight']), ...Track.lay(e[3].x, e[3].y, 6, ['short'])];
        l.forEach((p, i) => { p.id = i + 1; w.p.push(p); }); onBack();
      });
      await t.wait(200); await t.tap('.card'); await t.wait(300);
      const knob = id => t.p.evaluate(id => tiny.knob(id), id), get = (id, k) => t.p.evaluate(([id, k]) => tiny.state().world.p.find(p => p.id === id)[k], [id, k]);
      let a = await knob(2); await t.pic('slider0'); await t.drag(a, [a[0], a[1] + 45]); assert.equal(await get(2, 'sw'), 1, 'push in for the curve');
      a = await knob(2); await t.pic('slider1'); await t.drag(a, [a[0], a[1] - 45]); assert.equal(await get(2, 'sw'), 0, 'pull out for straight on');
      a = await knob(2); await t.drag(a, [a[0] + 40, a[1] - 30]); assert.equal(await get(2, 'sw'), 1, 'a clumsy pull works too');
      await t.tapAt(...await knob(2)); assert.equal(await get(2, 'sw'), 0, 'so does a tap'); assert.equal((await t.state()).n, 9, 'and it never picks up the track');
      a = await knob(4); await t.down(1, ...a); await t.move(1, a[0] - 130, a[1] + 10); await t.pic('slider2'); await t.up(1); assert.equal(await get(4, 'out'), 2);
      await t.tap('[data-tab="5"]'); await t.tap('.cell >> nth=1'); await t.wait(200); await t.tap('#big'); await t.wait(900);
      const before = await get(2, 'sw') || 0; a = await knob(2); await t.tapAt(...a); assert.equal(await get(2, 'sw'), 1 - before, 'it works while the train runs'); await t.wait(200); await t.pic('slider3');
      await t.p.evaluate(() => onBack()); await t.p.evaluate(() => onBack()); await t.wait(200); await t.p.reload(); await t.wait(300); await t.tap('.card'); await t.wait(200); assert.equal(await get(4, 'out'), 2, 'the choice is saved');
    }),
    run('every engine and wagon can be built, and all of them run', HD8, async t => {
      await t.tap('.card'); await t.wait(300); await t.tap('[data-tab="5"]'); await t.pic('trains'); await t.tap('[data-k=shop]'); await t.wait(700);
      const slot = () => t.p.evaluate(() => JSON.parse(localStorage.tinytracks1).slots[0]), engines = await t.p.evaluate(() => Object.keys(Art.ENGINES));
      await t.pic('engines'); assert.equal(engines.length, 13);
      const smoky = await t.p.evaluate(() => Object.keys(Art.ENGINES).filter(k => Art.ENGINES[k].smoke));
      for (const k of engines) { await t.tap(`[data-tab="${smoky.includes(k) ? 0 : 1}"]`); await t.tap(`[data-k=${k}]`); await t.wait(500); const v = await slot(); assert.equal(v[0].t, k); assert.equal(v.filter(q => q.t === 'tender').length, /comet|heron/.test(k) ? 1 : 0, 'only these two bring a tender'); }
      await t.tap('[data-tab="2"]'); await t.tap('[data-k=saloon]'); await t.wait(500); assert.equal((await slot()).filter(q => q.t === 'saloon').length, 2, 'the long coaches come as a pair'); await t.p.evaluate(() => { tiny.state().slots[0].splice(3); }); await t.tap('[data-k=carriage]'); await t.wait(500); assert.equal((await slot()).filter(q => q.t === 'carriage').length, 2, 'and so do the wooden carriages'); await t.wait(700); await t.pic('wagons');
      const wagons = await t.p.evaluate(() => Object.keys(Art.WAGONS)); let made = 0;
      for (const n of [2, 3]) { await t.tap(`[data-tab="${n}"]`); for (const k of wagons) if (await t.p.$(`.cell[data-k=${k}]`)) { made++; await t.tap(`[data-k=${k}]`); } }
      await t.wait(500); await t.pic('wagons2'); assert.equal(made, wagons.length); assert.equal((await slot()).length, 7);
      await t.p.evaluate(() => {
        onBack(); const w = tiny.state().world; w.p.length = 0;
        Track.lay(17, 5, 0, ['hill', 'halt+', 'straight', 'curve+', 'curve+', 'straight', 'grand+', 'hill', 'curve+', 'curve+']).forEach((p, i) => { p.id = i + 1; w.p.push(p); }); onBack();
      });
      await t.wait(200); await t.tap('.card'); await t.wait(300); assert.equal((await t.state()).open, 0);
      for (const batch of [engines.slice(0, 5), engines.slice(5, 10), engines.slice(8)]) {
        await t.p.evaluate(batch => batch.forEach((k, i) => { tiny.state().slots[i].splice(0, 9, { t: k, c: Art.ENGINES[k].col }, { t: ['double', 'saloon', 'carriage'][i % 3], c: '#f07f2e' }, { t: 'cattle', c: '#f07f2e' }); }), batch);
        await t.tap('[data-tab="5"]'); for (let i = 0; i < 5; i++) await t.tap(`.cell >> nth=${i}`); await t.wait(200); await t.tap('#big'); await t.wait(200); await t.pic('run-' + batch[0]);
        const r = await t.p.evaluate(() => {
          const s = tiny.state(), out = s.trains.map(t => ({ k: t.cars[0].t, far: 0, jump: 0, calls: 0 })), last = [];
          for (let n = 0; n < 2400; n++) {
            tiny.step(); s.trains.forEach((t, i) => { const a = t.pos[0], b = last[i], o = out[i]; if (b) { o.far += Math.hypot(a[0] - b[0], a[1] - b[1]); o.jump = Math.max(o.jump, Math.abs(Math.atan2(Math.sin(a[2] - b[2]), Math.cos(a[2] - b[2])))); if (t.at && t.at !== b.at) o.calls++; } last[i] = Object.assign(a.slice(), { at: t.at }); });
          }
          return out;
        });
        assert.deepEqual(r.map(o => o.k), batch); r.forEach(o => assert.ok(o.far > 40 && o.jump < 0.35 && o.calls > 1, JSON.stringify(o)));
        await t.tap('#stopPlay'); await t.wait(400);
      }
    }),
    ...[[960, 600], [1024, 600], [1280, 800], [1024, 768]].map(([w, h]) => run(`title screen fits, ${w}x${h}`, { width: w, height: h }, async t => {
      const q = await t.p.evaluate(() => { const b = s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }; return { name: b('h1'), card: b('.card'), last: b('.card:last-child'), cog: b('#cog'), medal: b('#medal'), ask: b('#ask'), copy: b('#copy'), text: document.querySelector('#copy').textContent }; });
      assert.equal(q.text, '\u00a9 Kyle Brown 2027'); assert.ok(q.name[1] >= 0 && q.name[3] <= q.card[1], 'the name is above the cards'); assert.ok(q.card[0] >= 0 && q.last[2] <= w); assert.ok(q.copy[3] <= h && q.copy[1] > q.card[3]);
      assert.ok(q.cog[2] <= w && q.cog[1] >= 0 && q.cog[3] < q.last[1]); assert.equal(await t.p.locator('#sound').count(), 0); assert.ok(q.medal[1] === q.cog[1] && q.medal[2] < q.cog[0] && q.cog[0] - q.medal[2] < 20, 'badges sit next to the cog');
      assert.ok(await t.p.evaluate(left => { const N = Art.name, R = parseFloat(getComputedStyle(document.documentElement).fontSize), z = Math.min(R * 10.2 / (N.top + N.foot), (innerWidth - 23.2 * R) / N.w); return (innerWidth + N.w * z) / 2 < left; }, q.medal[0]), 'the name is clear of the buttons'); assert.ok(q.ask[0] >= 0 && q.ask[1] >= 0 && q.ask[3] < q.card[1]); await t.pic(`title${w}x${h}`);
      await t.tap('#ask'); await t.wait(150); const o = await t.p.evaluate(() => { const r = document.querySelector('#helpBox').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, [...document.querySelectorAll('#helpBox li')].filter(l => l.scrollWidth > l.clientWidth + 1 || !l.querySelector('i').firstChild || !l.querySelector('svg,canvas').getBoundingClientRect().height).length]; });
      assert.ok(o[0] >= 0 && o[1] >= 0 && o[2] <= w && o[3] <= h, 'help fits on one page ' + o); assert.equal(o[4], 0); await t.pic(`help${w}x${h}`); await t.tap('#helpDone'); await t.wait(100);
      const shown = () => t.p.evaluate(() => document.querySelector('#help').offsetHeight > 0); assert.equal(await shown(), false); await t.tap('#ask'); assert.ok(await shown()); await t.tapAt(6, h / 2); assert.equal(await shown(), false, 'a tap outside closes it'); await t.tap('#ask'); await t.p.evaluate(() => onBack()); assert.equal(await shown(), false); assert.equal((await t.state()).screen, 'home');
    })),
    ...[HD8, { width: 1024, height: 768 }].map(size => run(`sound is turned on and off in Settings, ${size.width}x${size.height}`, size, async t => {
      const on = () => t.p.getAttribute('#soundSet', 'aria-checked'), saved = () => t.p.evaluate(() => JSON.parse(localStorage.tinytracks1).sound);
      await t.p.evaluate(() => { window.told = []; const s = Sound.set; Sound.set = v => { told.push(v); s(v); }; }); await t.tap('#cog'); assert.equal(await on(), 'true');
      const b = await t.p.locator('#setBox').boundingBox(); assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= size.width && b.y + b.height <= size.height); await t.pic(`settings${size.width}`);
      await t.tap('#soundSet'); assert.equal(await on(), 'false'); assert.equal(await saved(), false); assert.deepEqual(await t.p.evaluate(() => told), [false]); assert.equal(await t.p.getAttribute('#zoomSet', 'aria-checked'), 'true', 'zoom is left alone');
      await t.p.reload(); await t.wait(400); await t.tap('#cog'); assert.equal(await on(), 'false', 'remembered'); await t.tap('#soundSet'); assert.equal(await on(), 'true'); assert.equal(await saved(), true); await t.tap('#setDone');
    })),
    run('the pictures on the title screen show nearer toys in front', HD8, async t => {
      const order = () => t.p.evaluate(() => { const seen = []; ['cow', 'barn'].forEach(k => { const I = Art.ITEMS[k], d = I.draw; I.draw = function () { seen.push(k); return d.apply(this, arguments); }; I.undo = () => { I.draw = d; }; }); goHomeAgain(); ['cow', 'barn'].forEach(k => Art.ITEMS[k].undo()); return seen.join(); });
      await t.p.evaluate(() => { window.goHomeAgain = () => window.dispatchEvent(new Event('resize')); }); assert.equal(await order(), 'barn,cow', 'nothing built yet');
      await t.tap('.card'); await t.wait(300); await t.tap('#bear'); await t.wait(900); await t.p.evaluate(() => { const s = tiny.state(), i = s.world.i; i.length = 0; i.push({ k: 'cow', x: s.cam.x, y: s.cam.y + 1 }, { k: 'barn', x: s.cam.x, y: s.cam.y }); onBack(); });
      await t.wait(300); assert.equal(await order(), 'barn,cow', 'a railway that has been built');
    }),
    run('pinching zooms the map, and Settings turns it off', HD8, async t => {
      const view = () => t.p.evaluate(() => { const s = tiny.state(); return { z: s.zoom, x: s.cam.x, y: s.cam.y, n: s.world.p.length }; }), at = (x, y) => t.p.evaluate(([x, y]) => { const s = tiny.state(); return [(x - s.sx(0)) / (s.sx(1) - s.sx(0)), (y - s.sy(0)) / (s.sy(1) - s.sy(0))]; }, [x, y]);
      const pinch = async (from, to) => { await t.down(2, 340 - from, 300); await t.down(3, 340 + from, 300); for (let i = 1; i <= 10; i++) { const d = from + (to - from) * i / 10; await t.move(2, 340 - d, 300, 1); await t.move(3, 340 + d, 300, 1); } };
      await t.tap('.card'); await t.wait(300); await t.tap('#bear'); await t.wait(900); const n = (await view()).n; assert.equal((await view()).z, 1);
      await pinch(60, 130); let v = await view(); assert.ok(v.z > 1.4 && v.z <= 1.7, 'spreading makes it bigger ' + v.z); await t.pic('zoom-in');
      await t.up(2); const a = await view(); await t.move(3, 470, 320, 4); const b = await view(); assert.ok(Math.abs(a.x - b.x) < 0.1 && a.y - b.y < 0.6 && a.z === b.z, 'the finger left behind drags without a jump'); await t.up(3);
      await pinch(150, 40); v = await view(); assert.ok(v.z < 0.65, 'pinching makes it smaller ' + v.z); await t.up(3); await t.up(2); await t.wait(200); await t.pic('zoom-out');
      const edge = [await at(0, 0), await at(960, 600)]; assert.ok(edge[0][0] > -0.01 && edge[0][1] > -0.01 && edge[1][1] < 30.01, 'never past the top, bottom or left of the map ' + JSON.stringify(edge)); assert.equal((await view()).n, n, 'no piece was picked up');
      const was = await at(300, 300); await t.tap('#big'); await t.wait(30); assert.ok(Math.abs((await at(300, 300))[0] - was[0]) < 8, 'it glides'); await t.wait(1400); assert.ok(Math.abs((await at(0, 0))[0]) < 0.1); await t.pic('zoom-play'); await pinch(40, 90); assert.ok((await view()).z > v.z, 'it works while trains run'); await t.up(2); await t.up(3);
      await t.p.evaluate(() => { onBack(); onBack(); }); await t.wait(300); await t.tap('#cog'); await t.wait(200); await t.pic('settings'); await t.tap('#zoomSet'); await t.tap('#setDone'); await t.wait(200);
      assert.equal(await t.p.evaluate(() => document.querySelector('#settings').offsetHeight), 0); await t.p.reload(); await t.wait(400); await t.tap('#cog'); assert.equal(await t.p.getAttribute('#zoomSet', 'aria-checked'), 'false', 'it is remembered'); await t.p.evaluate(() => onBack()); assert.equal((await t.state()).screen, 'home');
      await t.tap('.card'); await t.wait(300); assert.equal((await view()).z, 1);
      const xs = []; await t.down(2, 300, 560); await t.down(3, 400, 560); for (let i = 1; i <= 12; i++) { await t.move(2, 300 - i * 6, 560, 1); xs.push((await view()).x); await t.move(3, 400 + i * 6, 560, 1); xs.push((await view()).x); } await t.up(2); await t.up(3);
      assert.equal((await view()).z, 1, 'switched off, it stays the same size'); xs.forEach((x, i) => assert.ok(!i || x >= xs[i - 1] - 0.001, 'and the map does not flicker between two fingers')); assert.ok(xs[23] - xs[0] < 2.2);
    }),
    run('trains pass over and under each other, and the picture stays still', HD8, async t => {
      await t.tap('.card'); await t.wait(300);
      await t.p.evaluate(() => {
        const w = tiny.state().world; w.p.length = 0; let id = 0; const add = l => l.forEach(p => { p.id = ++id; w.p.push(p); });
        add(Track.lay(18, 4, 0, ['straight', 'straight', 'curve+', 'curve+', 'straight', 'straight', 'curve+', 'curve+'])); add(Track.lay(20, 7, 0, ['straight', 'straight', 'curve+', 'short', 'curve+', 'straight', 'straight', 'curve+', 'short', 'curve+'])); onBack();
      });
      await t.wait(200); await t.tap('.card'); await t.wait(300); assert.equal((await t.state()).open, 0); assert.ok(await t.p.evaluate(() => tiny.state().bridges.length) >= 2);
      await t.tap('[data-tab="5"]'); await t.tap('.cell >> nth=0'); await t.wait(700); await t.drag(await t.mid('.cell >> nth=1'), await t.p.evaluate(() => { const s = tiny.state(); return [s.sx(24), s.sy(14.7)]; })); await t.wait(700);
      const spot = () => t.p.evaluate(() => { const s = tiny.state(); return [s.sx(22), s.sy(8)]; }), a = await spot(); await t.pic('cross-build'); await t.tap('#big'); await t.wait(500); const b = await spot(); await t.wait(2500); await t.pic('cross-play'); const e = await spot();
      assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) < 1, 'nothing jumps when play starts ' + a + ' ' + b); assert.ok(Math.hypot(b[0] - e[0], b[1] - e[1]) < 0.01, 'or while the trains run');
      const r = await t.p.evaluate(() => { const s = tiny.state(), d = s.trains.map(q => q.dir); let turns = 0, met = 0; for (let i = 0; i < 12000; i++) { tiny.step(); s.trains.forEach((q, k) => { if (q.dir !== d[k]) { turns++; d[k] = q.dir; } }); if (s.trains.length > 1 && s.trains[0].pos.some(p => s.trains[1].pos.some(o => Math.hypot(p[0] - o[0], p[1] - o[1]) < 0.7))) met++; } return { n: s.trains.length, turns, met }; });
      assert.ok(r.n === 2 && r.met > 10, 'they do meet at the bridges ' + JSON.stringify(r)); assert.equal(r.turns, 0, 'and neither turns back');
    }),
    run('every piece and toy can be added by tapping', HD8, async t => {
      await t.tap('.card'); await t.wait(300);
      for (const k of ['station', 'crossing', 'tunnel', 'wash', 'crane', 'hill', 'drawbridge']) { await t.tap(`[data-tab="${/crossing|hill|draw/.test(k) ? 0 : 1}"]`); await t.tap(`[data-k=${k}]`); }
      await t.tap('[data-tab="0"]'); await t.tap('[data-k=switch]'); assert.equal((await t.state()).n, 8);
      await t.tap('#bear'); await t.wait(900); for (let i = 0; i < 2; i++) { await t.tap('#bear'); await t.wait(300); }
      const before = (await t.state()).items;
      for (const [tab, l] of [[2, ['house', 'barn', 'castle', 'bakery', 'windmill', 'lighthouse', 'tent', 'wheel']], [3, ['tree', 'pine', 'apple', 'flowers', 'mushroom', 'rocks', 'boat', 'balloon']], [4, ['girl', 'boy', 'cow', 'sheep', 'pig', 'duck', 'dog', 'giraffe']]]) { await t.tap(`[data-tab="${tab}"]`); for (const k of l) await t.tap(`[data-k=${k}]`); }
      assert.equal((await t.state()).items, before + 24); await t.tap('[data-tab="5"]'); await t.tap('.cell >> nth=1'); await t.tap('.cell >> nth=2'); await t.wait(900); await t.pic('busy');
      await t.tap('#big'); await t.wait(5000); await t.pic('busy-running');
    }),
    ...[[1, 'snow', 'igloo'], [2, 'beach', 'pyramid']].map(([n, land, first]) => run(`every toy for the ${land}, and only those`, HD8, async t => {
      const dry = await t.p.evaluate(([n, land]) => { // the toys waiting on the map stand on land, or float if they are boats
        const q = tiny.fresh().worlds[n].i; return q.filter(i => { const D = Art.ITEMS[i.k]; return !D.any && !D.fly && Art.wet(land, i.x, i.y, D.water ? -0.6 : 0.2) !== !!D.water; });
      }, [n, land]); assert.deepEqual(dry, []);
      await t.tap(`.card >> nth=${n}`); await t.wait(300); await t.tap('#bear'); await t.wait(600);
      const toys = await t.p.evaluate(l => Art.TOYS[l], land), before = (await t.state()).items; assert.equal(toys[0][0], first);
      for (const [i, l] of toys.entries()) {
        await t.tap(`[data-tab="${i + 2}"]`); assert.deepEqual(await t.p.evaluate(() => [...document.querySelectorAll('.cell')].map(b => b.dataset.k)), l);
        for (const k of l) { assert.ok(await t.p.evaluate(k => !!Sound.has(Art.ITEMS[k].snd), k), k + ' makes a sound'); await t.tap(`[data-k=${k}]`); }
      }
      assert.equal((await t.state()).items, before + toys.flat().length); await t.tap('#big'); await t.wait(2500); await t.pic('toys-' + land);
      await t.tap('#goHome'); await t.wait(300); await t.pic('home-' + land);
    })),
    ...[HD8, { width: 1280, height: 800 }, { width: 1024, height: 768 }, { width: 1024, height: 600 }].map(size => run(`badges unlock silver and gold paint, ${size.width}x${size.height}`, size, async t => {
      const load = (won, tally) => t.p.evaluate(([won, tally]) => { const S = tiny.fresh(); S.tally = tally; S.won = {}; S.been = [0, 0, 0]; S.worlds[0].i = [{ k: 'girl', x: 26, y: 9 }]; won.forEach(k => { S.won[k] = 1; S.tally[k] = 999; }); return JSON.stringify(S); }, [won, tally]).then(t.plant);
      const cls = s => t.p.evaluate(s => document.querySelector(s).className, s), prize = () => t.p.textContent('#prize'), fits = async s => { const b = await t.p.locator(s).boundingBox(); assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= size.width && b.y + b.height <= size.height, s + JSON.stringify(b)); };
      const paints = async () => { await t.tap('[data-tab="5"]'); await t.tap('[data-k=shop]'); await t.wait(500); await t.tap('[data-tab="4"]'); return t.p.evaluate(() => [...document.querySelectorAll('.cell')].map(c => c.dataset.k)); };
      const all = ['curves', 'loops', 'people', 'police', 'crates', 'boats', 'hills', 'friends', 'maps', 'miles'];
      await fits('#medal'); await t.tap('#medal'); assert.equal(await cls('#badges'), 'open'); await fits('#badgeBox'); assert.ok((await t.p.locator('#badgeBox').boundingBox()).y >= 5, 'room round the edge'); assert.equal(await t.p.locator('#badgeList li').count(), 10); assert.equal(await t.p.locator('#badges .won').count(), 0); await t.pic(`badges0-${size.width}x${size.height}`);
      for (const e of await t.p.evaluate(() => [...document.querySelectorAll('#badgeBox li, #badgeBox footer > *')].filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map(e => e.textContent))) assert.fail('does not fit: ' + e);
      await t.tap('#badgeDone'); assert.equal(await cls('#badges'), '');
      await load(all.slice(0, 4), { friends: 24 }); await t.tap('.card'); await t.wait(300); assert.equal((await paints()).length, 8, 'four badges: no shiny paint yet'); await t.p.evaluate(() => onBack()); await t.wait(200);
      const cow = await t.p.evaluate(() => { const s = tiny.state(), i = s.world.i.find(i => i.k === 'girl'); return [s.sx(i.x), s.sy(i.y) - 20]; }); await t.tapAt(...cow); assert.equal((await t.state()).screen, 'world');
      assert.ok(await t.p.evaluate(() => tiny.state().won.friends), 'the fifth badge'); assert.match(await prize(), /Hello There/); await t.wait(600); await fits('#prize'); await t.pic(`prize${size.width}x${size.height}`); await t.wait(3300); assert.match(await prize(), /Silver paint/);
      let got = await paints(); assert.equal(got.length, 9); assert.equal(got[8], '#bcc7d4'); await t.tap('.cell >> nth=8'); assert.equal(await t.p.evaluate(() => tiny.state().slots[0][0].c), '#bcc7d4');
      await t.p.evaluate(() => { onBack(); onBack(); }); await t.wait(200); await t.p.reload(); await t.wait(400); await t.tap('#medal'); assert.equal(await cls('#silver'), 'won'); assert.equal(await cls('#gold'), ''); assert.equal(await t.p.locator('#badgeList .won').count(), 5); await t.pic(`badges5-${size.width}x${size.height}`); await t.p.evaluate(() => onBack()); assert.equal(await cls('#badges'), '');
      await load(all.filter(k => k !== 'loops'), { loops: 9 }); await t.tap('.card >> nth=1'); await t.wait(300); for (let i = 0; i < 4; i++) await t.tap('[data-k=curve]');
      assert.match(await prize(), /Full Circle/); got = await paints(); assert.deepEqual(got.slice(8), ['#bcc7d4', '#e2b02a']); for (const i of [8, 9]) await fits(`.cell >> nth=${i}`); await t.tap('.cell >> nth=9'); await t.wait(200); assert.equal(await t.p.evaluate(() => tiny.state().slots[0][0].c), '#e2b02a'); await t.pic(`metal${size.width}`);
    })),
    run('badge counts add up over every map and every visit, and undo takes nothing away', HD8, async t => {
      const T = () => t.p.evaluate(() => Object.assign({}, tiny.state().tally)), home = async () => { await t.p.evaluate(() => { while (tiny.state().screen !== 'home') onBack(); }); await t.wait(200); }, step = n => t.p.evaluate(n => { for (let i = 0; i < n; i++) tiny.step(); }, n);
      assert.deepEqual(await T(), {});
      for (const n of [0, 1, 2]) { await t.tap(`.card >> nth=${n}`); await t.wait(300); for (let i = 0; i < 4; i++) await t.tap('[data-k=curve]'); assert.equal((await T()).curves, 4 * (n + 1)); assert.equal((await T()).loops, n + 1); await t.wait(500); await t.tap('#big'); await step(400); assert.equal((await T()).maps, n + 1); await home(); }
      const a = await T(); assert.ok(a.miles > 0.2, JSON.stringify(a)); await t.p.reload(); await t.wait(400); assert.deepEqual(await T(), a, 'remembered');
      await t.tap('.card'); await t.wait(300); await t.tap('[data-k=curve]'); await t.tap('#undo'); assert.equal((await T()).curves, 13); const m = (await t.state()).mids[0]; await t.drag(m, [m[0] - 90, m[1] + 60]); assert.equal((await T()).curves, 13, 'moving a piece is not laying a new one'); await home();
      // one long loop with every kind of stop
      await t.plant(await t.p.evaluate(() => { const S = tiny.fresh(); S.tally = {}; S.won = {}; S.been = [0, 0, 0]; S.worlds[0].p = Track.lay(14, 8, 0, ['grand-', 'police-', 'crane-', 'curve+', 'curve+', 'hill', 'drawbridge', 'curve+', 'curve+']).map((p, i) => Object.assign(p, { id: i + 1 })); return JSON.stringify(S); }));
      assert.equal((await t.state()).open, 0); await t.tap('.card'); await t.wait(300); await t.tap('#big'); for (let i = 0; i < 12; i++) await step(400);
      const b = await T(); for (const k of ['people', 'police', 'crates', 'boats', 'hills', 'miles']) assert.ok(b[k] > 0, k + JSON.stringify(b)); assert.ok(b.people > b.police);
    }),
    run('older saves: a railway that is already built counts towards the badges', HD8, async t => {
      await t.plant(await t.p.evaluate(() => { const S = tiny.fresh(); delete S.tally; delete S.won; delete S.been; S.slots[0][0].c = '#e2b02a'; S.worlds[1].p = Track.lay(20, 6, 0, ['curve+', 'curve+', 'curve+', 'curve+']).map((p, i) => Object.assign(p, { id: i + 1 })); return JSON.stringify(S); }));
      const s = await t.p.evaluate(() => { const s = tiny.state(); return [s.tally, s.won, s.slots[0][0].c, document.querySelector('#prize').className]; }); assert.deepEqual(s, [{ curves: 4, loops: 1 }, {}, '#e2b02a', ''], 'and a train that is already gold stays gold');
    }),
    run('passengers dress for the map', HD8, async t => {
      const n = await t.p.evaluate(() => ['meadow', 'snow', 'beach'].map(th => Art.PEOPLE.map((_, i) => { const c = document.createElement('canvas'); c.width = 90; c.height = 130; const g = c.getContext('2d'); g.translate(45, 108); Art.passenger(g, i, th); return c.toDataURL(); })));
      assert.equal(new Set(n.flat()).size, 24, 'eight people, each with three outfits');
    }),
    run('older saves: toys nobody touched suit the map, and the rest stay', HD8, async t => {
      const S = await t.p.evaluate(() => { const w = i => ({ p: [], t: [], i: i.map(a => ({ k: a[0], x: a[1], y: a[2] })) }), S = tiny.fresh(); delete S.lands;
        S.worlds[1] = w([['pine', 14, 5], ['house', 40, 14], ['lighthouse', 26, 25], ['boat', 34, 23.5], ['boy', 17, 13], ['dog', 18.4, 13.4], ['rocks', 21, 21]]);
        S.worlds[2] = w([['tent', 39, 7], ['wheel', 14, 7], ['cow', 30, 10]]); return JSON.stringify(S); });
      await t.p.addInitScript(s => localStorage.setItem('tinytracks1', s), S);
      await t.p.reload(); await t.wait(400);
      const r = await t.p.evaluate(() => tiny.state().worlds.map(w => w.i.map(i => i.k)));
      assert.ok(r[0].includes('cow') && r[0].includes('house')); assert.ok(r[1].includes('igloo') && r[1].includes('polar') && !r[1].includes('house')); assert.deepEqual(r[2], ['tent', 'pyramid', 'cow']);
    }),
    ...[[1, HD8], [2, { width: 1280, height: 800 }], [3, { width: 1024, height: 600 }]].map(([seed, size]) => run(`random mashing, seed ${seed}, ${size.width}x${size.height}`, size, async t => {
      let q = seed * 7919; const rnd = n => (q = Math.imul(q, 1664525) + 1013904223 >>> 0) / 4294967296 * n;
      await t.tap(`.card >> nth=${seed - 1}`); await t.wait(300);
      for (let i = 0; i < 260; i++) {
        const x = rnd(size.width), y = rnd(size.height), r = rnd(10);
        if ((await t.state()).screen === 'home') { await t.tap('.card'); await t.wait(150); }
        if (r < 4) { await t.down(1, x, y); await t.up(1); await t.wait(20); } else if (r < 8) { await t.down(1, size.width * (0.8 + rnd(0.2)), y); await t.move(1, x, rnd(size.height), 3); await t.up(1); }
        else { await t.down(2, rnd(size.width), rnd(size.height)); await t.down(1, x, y); await t.move(2, rnd(size.width), rnd(size.height), 3); await t.move(1, rnd(size.width), rnd(size.height), 3); await t.up(1); await t.up(2); }
        const bad = await t.p.evaluate(() => { const s = tiny.state(), w = s.world; if (!w) return ''; const id = new Set(w.p.map(p => p.id)); if (id.size !== w.p.length) return 'same id twice'; if (w.p.some(p => !Track.inside(p))) return 'track outside'; { const o = w.p.filter(p => Track.overlaps(p, w.p)); if (o.length) return 'stacked track ' + JSON.stringify(o); } if (!isFinite(s.cam.x + s.cam.y)) return 'camera'; if (s.trains.some(t => t.pos.some(a => !isFinite(a[0] + a[1] + a[2])))) return 'train'; return ''; });
        assert.equal(bad && `${bad} at step ${i}`, '');
      }
      await t.pic('mash' + seed);
    }))
  ]);
  await browser.close(); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
