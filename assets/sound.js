/* Every sound is made on the spot, so the app has no audio files to load. */
(function (root) {
  'use strict';
  var ctx = null, out = null, noise = null, on = true, last = {};
  function start() {
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
    var A = root.AudioContext || root.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    var lim = ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 12; // no sudden loud noises
    out = ctx.createGain(); out.gain.value = on ? 0.5 : 0; out.connect(lim); lim.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    for (var d = noise.getChannelData(0), i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(at, len, vol, attack) {
    var g = ctx.createGain(), t = ctx.currentTime + at;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (attack || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(out); return g;
  }
  function tone(type, f, at, len, vol, to, attack, wob) {
    var o = ctx.createOscillator(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    if (wob) { var l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = wob[0]; g.gain.value = wob[1]; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + len); }
    o.connect(env(at, len, vol, attack)); o.start(t); o.stop(t + len + 0.05);
  }
  function hiss(f, q, at, len, vol, to) {
    var s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), t = ctx.currentTime + at;
    s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
    s.connect(b); b.connect(env(at, len, vol)); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
  }
  function voice(f, to, at, len, vol, cut, wob) {
    var o = ctx.createOscillator(), b = ctx.createBiquadFilter(), t = ctx.currentTime + at;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(to, t + len); b.type = 'bandpass'; b.Q.value = 1.6; b.frequency.value = cut;
    if (wob) { var l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = wob[0]; g.gain.value = wob[1]; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + len); }
    o.connect(b); b.connect(env(at, len, vol, 0.05)); o.start(t); o.stop(t + len + 0.05);
  }
  function tune(n, gap, vol, type) { n.forEach(function (f, i) { tone(type || 'triangle', f, i * gap, 0.35, vol); }); }
  var S = {
    click: function () { hiss(1900, 2, 0, 0.05, 0.9); tone('sine', 330, 0, 0.09, 0.5, 170); tone('sine', 520, 0.055, 0.07, 0.35, 300); },
    pick: function () { tone('sine', 420, 0, 0.09, 0.3, 640); }, tap: function () { tone('sine', 620, 0, 0.07, 0.25, 520); },
    drop: function () { tone('sine', 240, 0, 0.13, 0.5, 130); }, poof: function () { hiss(900, 0.8, 0, 0.28, 0.5, 260); tone('sine', 500, 0, 0.2, 0.2, 160); },
    chuff: function (v) { hiss(480, 0.7, 0, 0.13, 0.17 * (v || 1), 260); }, hum: function () { tone('triangle', 82, 0, 0.2, 0.13, 78, 0.05); },
    whistle: function () { [740, 932, 1108].forEach(function (f) { tone('triangle', f * 0.97, 0, 0.22, 0.13, f, 0.03); tone('triangle', f, 0.3, 0.62, 0.15, f * 0.985, 0.04, [6, 5]); }); hiss(2600, 1, 0, 0.22, 0.07); hiss(2600, 1, 0.3, 0.6, 0.07); },
    honk: function () { [311, 370].forEach(function (f) { tone('sawtooth', f, 0, 0.2, 0.09, null, 0.02); tone('sawtooth', f, 0.28, 0.5, 0.09, null, 0.02); }); },
    ding: function () { tone('sine', 1180, 0, 0.5, 0.16); tone('sine', 2360, 0, 0.25, 0.06); },
    bell: function () { [0, 0.3].forEach(function (t) { tone('sine', 1320, t, 0.7, 0.25); tone('sine', 2640, t, 0.35, 0.08); }); },
    sparkle: function () { tune([1047, 1319, 1568, 2093], 0.06, 0.16, 'sine'); }, music: function () { tune([523, 659, 784, 659, 880, 784], 0.14, 0.2); },
    cheer: function () { tune([523, 659, 784, 1047], 0.1, 0.24); [1047, 1319, 1568].forEach(function (f) { tone('triangle', f, 0.45, 0.8, 0.13); }); },
    boing: function () { tone('sine', 180, 0, 0.45, 0.45, 420, 0.01, [16, 40]); }, whoosh: function () { hiss(400, 0.8, 0, 0.6, 0.45, 1600); }, horn: function () { tone('sawtooth', 147, 0, 0.9, 0.12, 139, 0.08); tone('triangle', 147, 0, 0.9, 0.3, 139, 0.08); },
    rustle: function () { [0, 0.09, 0.2].forEach(function (t) { hiss(3600, 0.7, t, 0.13, 0.22); }); }, crunch: function () { [0, 0.16, 0.3].forEach(function (t) { hiss(1500, 1.5, t, 0.07, 0.7); }); },
    knock: function () { [0, 0.13].forEach(function (t) { tone('square', 190, t, 0.05, 0.2, 110); hiss(900, 3, t, 0.04, 0.6); }); }, bubble: function () { var f = 400 + Math.random() * 500; tone('sine', f, 0, 0.1, 0.14, f * 1.8); },
    siren: function () { [0, 0.55, 1.1].forEach(function (t) { tone('triangle', 660, t, 0.3, 0.2, null, 0.03); tone('triangle', 494, t + 0.27, 0.3, 0.2, null, 0.03); }); },
    clang: function () { [0, 0.2, 0.4, 0.6, 0.8].forEach(function (t) { tone('sine', 1568, t, 0.28, 0.22); tone('sine', 3700, t, 0.1, 0.05); }); },
    chime: function () { tune([784, 988, 1175, 1568], 0.17, 0.2, 'sine'); },
    whee: function () { tone('sine', 520, 0, 0.35, 0.22, 1050, 0.03); tone('sine', 1050, 0.35, 0.6, 0.22, 420, 0.02); },
    creak: function () { for (var i = 0; i < 6; i++) { hiss(700, 5, i * 0.14, 0.07, 0.5); tone('sawtooth', 95 + i * 6, i * 0.14, 0.09, 0.05); } },
    winch: function () { for (var i = 0; i < 8; i++) tone('triangle', 260 + i * 22, i * 0.1, 0.09, 0.14); }, thunk: function () { tone('sine', 190, 0, 0.16, 0.6, 80); hiss(500, 1, 0, 0.09, 0.6); },
    step: function () { [0, 0.15, 0.3, 0.45].forEach(function (t, i) { tone('sine', i % 2 ? 420 : 350, t, 0.06, 0.18, 260); }); },
    clunk: function () { hiss(1100, 2, 0, 0.06, 0.8); tone('square', 150, 0, 0.07, 0.16, 90); tone('sine', 700, 0.09, 0.2, 0.25, 880); },
    ratchet: function () { for (var i = 0; i < 9; i++) { hiss(1500, 4, i * 0.13, 0.04, 0.6); tone('square', 120, i * 0.13, 0.04, 0.08, 90); } },
    hammer: function () { [0, 0.24, 0.48, 0.95, 1.19].forEach(function (t) { tone('triangle', 1250, t, 0.12, 0.2, 1100); hiss(2600, 5, t, 0.05, 0.4); }); },
    giggle: function () { [0, 0.13, 0.26, 0.4].forEach(function (t, i) { tone('triangle', 640 + (i % 2) * 130, t, 0.11, 0.28, 820, 0.02); }); },
    growl: function () { voice(95, 70, 0, 0.9, 1.3, 300, [22, 16]); hiss(300, 1, 0, 0.7, 0.25, 200); }, grumble: function () { voice(120, 88, 0, 0.55, 1.2, 380, [14, 24]); voice(135, 80, 0.6, 0.7, 1.2, 420, [12, 26]); },
    peep: function () { [0, 0.16, 0.34].forEach(function (t) { tone('triangle', 1150, t, 0.11, 0.2, 1500, 0.02); }); }, yip: function () { [0, 0.2].forEach(function (t) { voice(620, 900, t, 0.12, 0.9, 1500); }); },
    bark: function () { [0, 0.26, 0.5].forEach(function (t) { voice(230, 175, t, 0.17, 1.2, 760, [30, 40]); }); }, jingle: function () { for (var i = 0; i < 7; i++) { tone('sine', i % 2 ? 2637 : 3136, i * 0.12, 0.16, 0.12); tone('sine', 5270, i * 0.12, 0.07, 0.04); } },
    snip: function () { [0, 0.13, 0.32, 0.45].forEach(function (t) { hiss(2800, 4, t, 0.04, 0.8); tone('square', 420, t, 0.03, 0.1, 260); }); },
    moo: function () { voice(165, 118, 0, 1, 1, 420, [5, 3]); }, baa: function () { voice(330, 290, 0, 0.75, 0.9, 900, [9, 28]); }, oink: function () { [0, 0.22].forEach(function (t) { voice(150, 230, t, 0.16, 1, 700, [38, 50]); hiss(900, 2, t, 0.14, 0.3); }); },
    quack: function () { [0, 0.2, 0.36].forEach(function (t) { voice(330, 210, t, 0.14, 1, 1250); }); }, woof: function () { [0, 0.25].forEach(function (t) { voice(260, 130, t, 0.13, 1.2, 620); hiss(700, 1, t, 0.08, 0.4); }); },
    munch: function () { [0, 0.18, 0.36].forEach(function (t) { hiss(1100, 2, t, 0.08, 0.5); }); tone('sine', 300, 0.55, 0.35, 0.25, 370); }
  };
  root.Sound = {
    start: start, isOn: function () { return on; },
    set: function (v) { on = v; if (out) out.gain.value = v ? 0.5 : 0; },
    sleep: function (s) { if (ctx) { if (s) ctx.suspend(); else ctx.resume(); } },
    has: function (n) { return !!S[n]; },
    play: function (n, v) {
      if (!ctx || !on || !S[n] || ctx.state !== 'running') return;
      if (last[n] && ctx.currentTime - last[n] < 0.045) return;
      last[n] = ctx.currentTime; S[n](v);
    }
  };
})(this);
