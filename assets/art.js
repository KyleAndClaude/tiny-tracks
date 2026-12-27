/* All the pictures, drawn with canvas. 100 drawing units = 1 grid step on the map. */
(function (root) {
  'use strict';
  var T = root.Track;
  function shade(hex, a) {
    var n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(function (v) {
      return Math.round(a > 0 ? v + (255 - v) * a : v * (1 + a));
    });
    return 'rgb(' + c.join(',') + ')';
  }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function box(c, x, y, w, h, r, f) { rr(c, x, y, w, h, r); c.fillStyle = f; c.fill(); }
  function dot(c, x, y, r, f, ry) { c.beginPath(); c.ellipse(x, y, r, ry || r, 0, 0, 7); c.fillStyle = f; c.fill(); }
  function poly(c, pts, f) { c.beginPath(); pts.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.closePath(); c.fillStyle = f; c.fill(); }
  function stroke(c, pts, w, col) { c.beginPath(); pts.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
  // Rounded shading, light from above: `v` vertical for side views, across the body for top views.
  // Shiny paints: bands of light and dark, like polished metal.
  var METALS = {
    '#e2b02a': [[0, '#d79a12'], [0.16, '#fff0a8'], [0.3, '#f6cf4a'], [0.52, '#cf9210'], [0.62, '#a86f06'], [0.76, '#f3c73c'], [1, '#8f5c04']],
    '#bcc7d4': [[0, '#9fadbd'], [0.16, '#ffffff'], [0.3, '#dbe3ec'], [0.52, '#93a1b2'], [0.62, '#74828f'], [0.76, '#e3eaf1'], [1, '#66727f']]
  };
  function tube(c, y0, y1, col) {
    var g = c.createLinearGradient(0, y0, 0, y1);
    if (METALS[col]) { METALS[col].forEach(function (m) { g.addColorStop(m[0], m[1]); }); return g; }
    g.addColorStop(0, shade(col, 0.12)); g.addColorStop(0.22, shade(col, 0.42)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.32));
    return g;
  }
  function shadow(c, x, y, rx, ry) { dot(c, x, y, rx, 'rgba(20,40,20,.22)', ry); }

  // ---- vehicles -------------------------------------------------------------
  var ENGINES = {
    steam: { len: 190, col: '#2fa84f', smoke: true }, puffer: { len: 160, col: '#2f7fe0', smoke: true },
    diesel: { len: 185, col: '#f59a1c' }, express: { len: 205, col: '#e8443a' },
    saddle: { len: 165, col: '#ffd02e', smoke: true }, comet: { len: 230, col: '#9b5de5', smoke: true, tender: true },
    oldie: { len: 172, col: '#f59a1c', smoke: true }, shunter: { len: 150, col: '#2f7fe0' },
    railcar: { len: 215, col: '#ff7eb6', seats: true }, tram: { len: 175, col: '#2fc0cf', seats: true },
    heron: { len: 188, col: '#17948f', smoke: true, tender: true }, plum: { len: 182, col: '#8e3b78', smoke: true }, goat: { len: 150, col: '#7fd6b0', smoke: true }
  };
  var WAGONS = {
    coach: { len: 160, col: '#e8443a' }, coal: { len: 145, col: '#4a5568' }, logs: { len: 150, col: '#2fa84f' }, tanker: { len: 150, col: '#2f7fe0' },
    mixer: { len: 145, col: '#f59a1c' }, zoo: { len: 150, col: '#2fa84f' }, gifts: { len: 145, col: '#9b5de5' }, icecream: { len: 145, col: '#ff7eb6' },
    tender: { len: 112, col: '#9b5de5' }, 'double': { len: 162, col: '#e8443a' },
    saloon: { len: 205, col: '#2b4583' }, cattle: { len: 150, col: '#f07f2e' }, carriage: { len: 172, col: '#f07f2e' }
  };
  var PAINTS = ['#e8443a', '#f59a1c', '#ffd02e', '#2fa84f', '#2f7fe0', '#9b5de5', '#ff7eb6', '#4a5568'];
  function def(t) { return ENGINES[t] || WAGONS[t]; }

  function wheel(c, x, r, col, turn) {
    dot(c, x, -r, r, '#23262e'); dot(c, x, -r, r * 0.76, col);
    c.save(); c.translate(x, -r); c.rotate(turn || 0);
    c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = r * 0.14;
    for (var i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-r * 0.7, 0); c.lineTo(r * 0.7, 0); c.stroke(); }
    c.restore();
    dot(c, x, -r, r * 0.27, '#eef1f5'); dot(c, x - r * 0.07, -r * 1.07, r * 0.12, '#fff');
  }
  function glass(c, x, y, w, h) {
    box(c, x - 3, y - 3, w + 6, h + 6, 6, 'rgba(0,0,0,.28)'); box(c, x, y, w, h, 4, '#bfe6fb');
    poly(c, [[x + w * 0.2, y + h], [x + w * 0.55, y], [x + w * 0.8, y], [x + w * 0.45, y + h]], 'rgba(255,255,255,.55)');
  }
  function rider(c, x, y, i) { var f = [['#f2c39a', '#7b4a2a'], ['#a86a42', '#2a1c16'], ['#ffdcbf', '#e2ab0c'], ['#6b4226', '#1c1512']][i % 4]; dot(c, x, y - 3, 10, f[1]); dot(c, x, y, 8.5, f[0]); dot(c, x - 3, y - 1, 1.4, '#222'); dot(c, x + 3, y - 1, 1.4, '#222'); }
  function rod(c, x, w, r, turn) { c.save(); c.translate(Math.cos(turn) * r * 0.36, Math.sin(turn) * r * 0.36); box(c, x, -r - 4, w, 8, 4, '#dfe4ec'); c.restore(); }
  function hazard(c, x, y, w, h) { c.save(); rr(c, x, y, w, h, 3); c.clip(); c.fillStyle = '#ffd02e'; c.fillRect(x, y, w, h); for (var i = -2; i < 5; i++) poly(c, [[x, y + i * 18], [x + w, y + i * 18 - 14], [x + w, y + i * 18 - 5], [x, y + i * 18 + 9]], '#30343f'); c.restore(); }
  // More engines, from the side.
  var SIDES = {
    saddle: function (c, l, r, col, turn, dark) { // a little tank engine with its water in a saddle over the boiler
      box(c, l + 50, -70, r - l - 66, 38, 8, tube(c, -70, -32, '#454b59')); box(c, r - 40, -86, 28, 54, 9, tube(c, -86, -32, '#454b59'));
      box(c, l + 54, -104, r - l - 98, 56, 24, tube(c, -106, -40, col)); box(c, l + 66, -80, r - l - 122, 7, 3, '#fff');
      box(c, r - 35, -128, 18, 44, 2, '#e8443a'); box(c, r - 35, -115, 18, 9, 0, '#fff'); box(c, r - 35, -97, 18, 9, 0, '#fff'); poly(c, [[r - 43, -138], [r - 9, -138], [r - 16, -126], [r - 36, -126]], dark);
      box(c, l + 2, -114, 58, 82, 8, tube(c, -130, -10, col)); dot(c, l + 31, -84, 19, 'rgba(0,0,0,.25)'); dot(c, l + 31, -84, 16, '#bfe6fb'); dot(c, l + 26, -89, 6, 'rgba(255,255,255,.7)');
      box(c, l - 5, -123, 72, 14, 7, '#e8443a'); dot(c, r - 8, -62, 8, '#fff3b0');
      wheel(c, l + 38, 27, '#e8443a', turn); wheel(c, r - 50, 27, '#e8443a', turn); rod(c, l + 34, r - l - 80, 27, turn);
    },
    comet: function (c, l, r, col, turn, dark) { // a big, fast, smooth-nosed engine
      c.beginPath(); c.moveTo(l + 60, -100); c.lineTo(r - 44, -100); c.quadraticCurveTo(r + 2, -96, r + 4, -40); c.lineTo(r + 4, -30); c.lineTo(l + 60, -30); c.closePath(); c.fillStyle = tube(c, -104, -24, col); c.fill();
      poly(c, [[l + 60, -62], [r - 34, -62], [r - 6, -40], [l + 60, -40]], '#fff'); poly(c, [[l + 60, -56], [r - 36, -56], [r - 18, -46], [l + 60, -46]], '#ffd02e');
      c.save(); c.translate(r - 40, -78); c.scale(100, 100); star(c, 0, 0, 0.13, '#ffd02e'); c.restore();
      box(c, r - 76, -113, 40, 16, 7, dark); dot(c, l + 92, -100, 11, '#ffd02e'); box(c, l + 114, -108, 24, 12, 6, shade(col, -0.25));
      box(c, l + 4, -120, 62, 90, 8, tube(c, -140, -10, col)); glass(c, l + 13, -104, 19, 28); glass(c, l + 39, -104, 19, 28); box(c, l - 4, -130, 80, 14, 7, '#f3ead7'); box(c, l + 4, -62, 62, 22, 0, '#fff'); box(c, l + 4, -56, 62, 10, 0, '#ffd02e'); dot(c, r - 5, -58, 7, '#fff3b0');
      wheel(c, l + 36, 26, col, turn); wheel(c, l + 90, 26, col, turn); wheel(c, l + 144, 26, col, turn); wheel(c, r - 26, 16, '#c9d0da', turn * 1.6); rod(c, l + 32, 116, 26, turn);
    },
    oldie: function (c, l, r, col, turn, dark) { // the oldest engine of all: a barrel, a tall chimney and one huge wheel
      box(c, l + 38, -92, r - l - 66, 50, 14, tube(c, -92, -42, '#c98d4f')); for (var i = 0; i < 4; i++) box(c, l + 40, -84 + i * 11, r - l - 70, 2, 0, 'rgba(90,50,20,.35)');
      [l + 46, 0, r - 44].forEach(function (x) { box(c, x, -93, 8, 52, 2, '#ffd02e'); }); box(c, l + 14, -86, 32, 56, 5, tube(c, -90, -24, col));
      box(c, r - 26, -150, 15, 112, 3, tube(c, -160, -30, '#fff6e6')); [0, 8, 16].forEach(function (a) { poly(c, [[r - 34 + a, -150], [r - 31 + a, -164], [r - 24 + a, -150]], '#ffd02e'); }); box(c, r - 34, -153, 31, 8, 3, '#ffd02e'); stroke(c, [[r - 40, -84], [r - 20, -108]], 5, dark);
      dot(c, l + 88, -92, 10, '#ffd02e'); box(c, l + 84, -112, 8, 14, 3, '#ffd02e'); box(c, l + 1, -74, 5, 42, 2, '#ffd02e'); box(c, l + 1, -76, 18, 5, 2, '#ffd02e');
      wheel(c, l + 34, 21, col, turn * 1.8); wheel(c, r - 48, 38, col, turn * 0.8); stroke(c, [[l + 40, -76], [r - 48 + Math.cos(turn * 0.8) * 14, -38 + Math.sin(turn * 0.8) * 14]], 7, '#dfe4ec');
    },
    shunter: function (c, l, r, col, turn, dark) { // a stubby yard engine with its cab in the middle
      box(c, l + 6, -78, r - l - 12, 48, 9, tube(c, -84, -20, col)); [l + 24, r - 48].forEach(function (x) { for (var i = 0; i < 3; i++) box(c, x + i * 9, -68, 5, 24, 2, 'rgba(0,0,0,.3)'); });
      hazard(c, l + 2, -66, 15, 36); hazard(c, r - 17, -66, 15, 36);
      box(c, -29, -116, 58, 86, 7, tube(c, -130, -10, '#f3ead7')); glass(c, -21, -106, 42, 30); box(c, -29, -58, 58, 10, 0, col); box(c, -37, -124, 74, 13, 6, col);
      box(c, -8, -136, 16, 13, 6, '#f59a1c'); dot(c, -3, -131, 3, '#ffe7ab'); box(c, r - 40, -92, 9, 16, 3, dark); dot(c, r - 5, -72, 7, '#fff3b0');
      [l + 28, 0, r - 28].forEach(function (x) { wheel(c, x, 20, '#ffd02e', turn * 1.2); }); rod(c, l + 24, r - l - 48, 20, turn * 1.2);
    },
    railcar: function (c, l, r, col, turn) { // an engine and a coach in one, round at both ends
      rr(c, l + 2, -106, r - l - 4, 80, 30); c.fillStyle = tube(c, -110, -20, col); c.fill(); c.save(); c.clip(); box(c, l, -94, r - l, 38, 0, '#fff6e6'); box(c, l, -44, r - l, 6, 0, '#ffd02e'); c.restore();
      for (var i = 0; i < 4; i++) { var x = l + 26 + i * 36; glass(c, x, -90, 27, 28); if (i !== 1) rider(c, x + 13, -70, i); }
      poly(c, [[r - 40, -90], [r - 16, -90], [r - 5, -62], [r - 40, -62]], '#22303f'); poly(c, [[r - 35, -87], [r - 24, -87], [r - 17, -65], [r - 35, -65]], '#8fd3f5');
      box(c, l + 26, -114, r - l - 52, 11, 5, '#454b59'); box(c, -24, -120, 48, 9, 4, '#6b7385'); dot(c, r - 7, -48, 7, '#fff3b0');
      [l + 34, l + 70, r - 70, r - 34].forEach(function (x) { wheel(c, x, 17, '#c9d0da', turn * 1.4); });
    },
    tram: function (c, l, r, col, turn) { // an open seaside tram under a stripy roof
      for (var i = 0; i < 3; i++) { box(c, l + 38 + i * 39, -62, 25, 30, 4, '#c98d4f'); rider(c, l + 50 + i * 39, -74, i + 1); box(c, l + 41 + i * 39, -64, 19, 18, 6, ['#e8443a', '#9b5de5', '#2fa84f'][i]); }
      box(c, l + 4, -46, r - l - 8, 20, 6, tube(c, -50, -20, col)); [l + 4, r - 26].forEach(function (x, k) { rr(c, x, -74, 22, 48, 7); c.fillStyle = tube(c, -80, -20, col); c.fill(); dot(c, k ? r - 6 : l + 6, -58, 6, '#fff3b0'); });
      [l + 10, l + 32, l + 71, l + 110, r - 16].forEach(function (x) { box(c, x, -112, 5, 76, 2, '#fff6e6'); });
      var n = 9, w = (r - l + 6) / n; for (i = 0; i < n; i++) { box(c, l - 3 + i * w, -122, w + 0.5, 15, 0, i % 2 ? '#fff' : col); dot(c, l - 3 + (i + 0.5) * w, -107, w / 2, i % 2 ? '#fff' : col, 7); }
      box(c, l + 6, -129, r - l - 12, 9, 4, '#ffd02e'); stroke(c, [[10, -129], [l + 34, -158]], 5, '#454b59'); dot(c, l + 34, -158, 6, '#e8443a');
      wheel(c, l + 48, 18, '#ffd02e', turn * 1.3); wheel(c, r - 48, 18, '#ffd02e', turn * 1.3);
    }
  };
  var CREAM = '#fff3dc', COPPER = '#d9804a', GOLD = '#f2c14a', BROWN = '#7a4f35';
  SIDES.heron = function (c, l, r, col, turn, dark) { // teal and cream, with a tall copper dome and chimney
    box(c, l + 54, -90, r - l - 70, 58, 16, tube(c, -92, -30, col)); box(c, l + 54, -52, r - l - 72, 20, 4, CREAM); box(c, r - 40, -92, 30, 60, 14, tube(c, -94, -30, CREAM));
    poly(c, [[r - 34, -90], [r - 18, -90], [r - 21, -122], [r - 31, -122]], tube(c, -124, -84, COPPER)); rr(c, r - 40, -131, 28, 11, 5); c.fillStyle = COPPER; c.fill();
    rr(c, l + 78, -118, 28, 40, 14); c.fillStyle = tube(c, -122, -76, COPPER); c.fill(); dot(c, l + 87, -108, 4, '#ffd9bd'); [l + 68, l + 114].forEach(function (x) { box(c, x, -90, 5, 58, 1, COPPER); });
    rr(c, l + 3, -112, 58, 80, 6); c.fillStyle = tube(c, -130, -10, col); c.fill(); box(c, l + 3, -52, 58, 20, 0, CREAM); rr(c, l + 15, -102, 34, 40, 16); c.fillStyle = COPPER; c.fill(); rr(c, l + 19, -98, 26, 32, 12); c.fillStyle = '#bfe6fb'; c.fill(); dot(c, l + 28, -88, 5, 'rgba(255,255,255,.75)');
    c.beginPath(); c.moveTo(l - 5, -110); c.quadraticCurveTo(l + 32, -132, l + 69, -110); c.closePath(); c.fillStyle = CREAM; c.fill(); dot(c, r - 7, -66, 7, '#fff3b0');
    wheel(c, l + 40, 28, COPPER, turn); wheel(c, l + 100, 28, COPPER, turn); wheel(c, r - 28, 16, CREAM, turn * 1.7); rod(c, l + 36, 68, 28, turn);
  };
  SIDES.plum = function (c, l, r, col, turn, dark) { // plum and gold, with long tanks down both sides
    box(c, l + 50, -98, r - l - 64, 60, 16, tube(c, -100, -30, dark)); box(c, r - 34, -118, 17, 26, 3, dark); box(c, r - 38, -124, 25, 9, 4, GOLD); rr(c, r - 74, -110, 20, 20, 9); c.fillStyle = GOLD; c.fill();
    box(c, l + 56, -86, r - l - 100, 54, 9, tube(c, -92, -20, col)); c.lineWidth = 3; c.strokeStyle = GOLD; rr(c, l + 63, -79, r - l - 114, 34, 7); c.stroke();
    poly(c, [[l + 96, -62], [l + 104, -72], [l + 112, -62], [l + 104, -52]], GOLD); box(c, l + 2, -108, 60, 78, 6, tube(c, -124, -10, col)); glass(c, l + 11, -97, 42, 26); rr(c, l + 9, -62, 46, 20, 5); c.stroke();
    c.beginPath(); c.moveTo(l - 6, -104); c.quadraticCurveTo(l - 2, -132, l + 32, -132); c.quadraticCurveTo(l + 66, -132, l + 70, -104); c.closePath(); c.fillStyle = shade(col, -0.35); c.fill(); box(c, l - 6, -108, 76, 6, 3, GOLD); dot(c, r - 9, -72, 8, '#fff3b0');
    [l + 34, l + 86, l + 138].forEach(function (x) { wheel(c, x, 24, GOLD, turn); }); rod(c, l + 30, 112, 24, turn);
  };
  SIDES.goat = function (c, l, r, col, turn, dark) { // mint and brown: a little mountain engine whose boiler slopes to the front
    poly(c, [[l + 40, -100], [r - 14, -72], [r - 14, -32], [l + 40, -32]], tube(c, -104, -26, col)); [[l + 62, -94], [l + 92, -86]].forEach(function (b) { poly(c, [[b[0], b[1]], [b[0] + 7, b[1] + 2], [b[0] + 7, -32], [b[0], -32]], BROWN); });
    box(c, r - 26, -76, 18, 46, 5, BROWN); box(c, r - 37, -122, 16, 50, 3, BROWN); poly(c, [[r - 44, -122], [r - 14, -122], [r - 20, -134], [r - 38, -134]], shade(BROWN, -0.25)); rr(c, l + 72, -108, 17, 18, 8); c.fillStyle = GOLD; c.fill();
    box(c, l + 2, -60, 46, 30, 5, tube(c, -64, -20, col)); [l + 4, l + 41].forEach(function (x) { box(c, x, -116, 6, 60, 2, BROWN); }); box(c, l + 14, -72, 16, 14, 4, '#e8443a');
    box(c, l - 6, -124, 64, 12, 5, BROWN); box(c, l - 6, -115, 64, 5, 2, col); dot(c, r - 7, -58, 7, '#fff3b0');
    [l + 28, 2, r - 26].forEach(function (x) { wheel(c, x, 19, BROWN, turn * 1.3); }); rod(c, l + 24, r - l - 46, 19, turn * 1.3);
  };
  // The same engines from above.
  var TOPS = {
    saddle: function (c, l, r, col, dark) {
      box(c, r - 42, -25, 34, 50, 12, tube(c, -25, 25, '#454b59')); box(c, l + 46, -32, r - l - 90, 64, 22, tube(c, -32, 32, col)); box(c, l + 58, -4, r - l - 114, 8, 3, '#fff');
      dot(c, r - 26, 0, 16, '#e8443a'); dot(c, r - 26, 0, 12, '#fff'); dot(c, r - 26, 0, 8, '#0c0d10'); box(c, l - 2, -35, 56, 70, 9, tube(c, -40, 40, '#e8443a')); box(c, l + 8, -20, 34, 40, 6, 'rgba(255,255,255,.18)');
    },
    comet: function (c, l, r, col, dark) {
      c.beginPath(); c.moveTo(l + 50, -31); c.lineTo(r - 50, -31); c.quadraticCurveTo(r + 2, -26, r + 6, 0); c.quadraticCurveTo(r + 2, 26, r - 50, 31); c.lineTo(l + 50, 31); c.closePath(); c.fillStyle = tube(c, -34, 34, col); c.fill();
      box(c, l + 50, -27, r - l - 96, 6, 2, '#ffd02e'); box(c, l + 50, 21, r - l - 96, 6, 2, '#ffd02e'); box(c, r - 78, -9, 42, 18, 8, dark); dot(c, r - 66, 0, 5, '#0c0d10'); dot(c, r - 48, 0, 5, '#0c0d10'); dot(c, l + 92, 0, 11, '#ffd02e'); box(c, l + 114, -8, 24, 16, 7, shade(col, -0.25));
      box(c, l - 2, -35, 64, 70, 9, tube(c, -40, 40, '#f3ead7')); box(c, l + 10, -18, 40, 36, 6, 'rgba(0,0,0,.08)');
    },
    oldie: function (c, l, r, col) {
      box(c, l + 2, -32, 40, 64, 6, '#c98d4f'); box(c, l + 38, -25, r - l - 66, 50, 16, tube(c, -25, 25, '#c98d4f')); [-12, 0, 12].forEach(function (y) { box(c, l + 42, y - 1, r - l - 76, 2, 0, 'rgba(90,50,20,.35)'); });
      [l + 46, 0, r - 44].forEach(function (x) { box(c, x, -26, 8, 52, 2, '#ffd02e'); }); box(c, l + 16, -22, 28, 44, 6, tube(c, -24, 24, col)); [-37, 28].forEach(function (y) { box(c, r - 84, y, 72, 9, 4, col); }); dot(c, r - 18, 0, 17, '#ffd02e'); dot(c, r - 18, 0, 12, '#fff6e6'); dot(c, r - 18, 0, 8, '#0c0d10');
    },
    shunter: function (c, l, r, col) {
      box(c, l + 4, -30, r - l - 8, 60, 9, tube(c, -34, 34, col)); hazard(c, l + 2, -32, 13, 64); hazard(c, r - 15, -32, 13, 64); [l + 22, r - 42].forEach(function (x) { for (var i = 0; i < 3; i++) box(c, x + i * 8, -14, 4, 28, 2, 'rgba(0,0,0,.3)'); });
      box(c, -34, -35, 68, 70, 8, tube(c, -40, 40, '#f3ead7')); box(c, -34, -35, 8, 70, 3, col); box(c, 26, -35, 8, 70, 3, col); dot(c, 0, 0, 11, '#f59a1c'); dot(c, -3, -3, 4, '#ffe7ab');
    },
    railcar: function (c, l, r, col) {
      rr(c, l, -33, r - l, 66, 26); c.fillStyle = tube(c, -36, 36, col); c.fill(); box(c, l + 24, -22, r - l - 62, 44, 12, '#fff6e6'); [-60, -10, 40].forEach(function (x) { box(c, x, -10, 26, 20, 5, '#c9d0da'); });
      c.beginPath(); c.moveTo(r - 34, -24); c.quadraticCurveTo(r - 18, 0, r - 34, 24); c.lineTo(r - 20, 21); c.quadraticCurveTo(r - 3, 0, r - 20, -21); c.closePath(); c.fillStyle = '#22303f'; c.fill();
    },
    tram: function (c, l, r, col) {
      box(c, l, -30, r - l, 60, 14, tube(c, -34, 34, col)); for (var i = 0, w = (r - l - 20) / 9; i < 9; i++) box(c, l + 10 + i * w, -35, w + 0.5, 70, i % 8 ? 0 : 5, i % 2 ? '#fff' : col); box(c, l + 10, -4, r - l - 20, 8, 3, '#ffd02e'); stroke(c, [[10, 0], [l + 30, 0]], 5, '#454b59'); dot(c, l + 30, 0, 7, '#e8443a'); dot(c, r - 5, 0, 6, '#fff3b0');
    }
  };
  TOPS.heron = function (c, l, r, col) {
    box(c, l + 44, -30, r - l - 52, 60, 6, CREAM); box(c, l + 46, -24, r - l - 62, 48, 18, tube(c, -24, 24, col)); box(c, r - 40, -26, 30, 52, 12, tube(c, -28, 28, CREAM)); [l + 68, l + 114].forEach(function (x) { box(c, x, -24, 5, 48, 1, COPPER); });
    dot(c, l + 92, 0, 15, COPPER); dot(c, l + 88, -5, 5, '#ffd9bd'); dot(c, r - 26, 0, 14, COPPER); dot(c, r - 26, 0, 8, '#0c0d10'); box(c, l - 2, -35, 62, 70, 12, tube(c, -40, 40, CREAM)); box(c, l + 26, -35, 6, 70, 0, col);
  };
  TOPS.plum = function (c, l, r, col, dark) {
    box(c, l + 48, -18, r - l - 58, 36, 14, tube(c, -20, 20, dark)); [-34, 16].forEach(function (y) { box(c, l + 54, y, r - l - 98, 18, 6, col); box(c, l + 60, y + 7, r - l - 110, 4, 2, GOLD); });
    dot(c, r - 64, 0, 10, GOLD); dot(c, r - 25, 0, 14, GOLD); dot(c, r - 25, 0, 9, '#0c0d10'); box(c, l - 2, -36, 66, 72, 14, tube(c, -56, 80, col)); box(c, l + 59, -36, 5, 72, 2, GOLD); box(c, l - 2, -36, 5, 72, 2, GOLD);
  };
  TOPS.goat = function (c, l, r, col) {
    poly(c, [[l + 40, -29], [r - 10, -20], [r - 10, 20], [l + 40, 29]], tube(c, -30, 30, col)); box(c, l + 64, -26, 7, 52, 1, BROWN); box(c, l + 94, -23, 7, 46, 1, BROWN); dot(c, l + 80, 0, 9, GOLD);
    dot(c, r - 29, 0, 14, BROWN); dot(c, r - 29, 0, 8, '#0c0d10'); box(c, l - 2, -35, 58, 70, 8, tube(c, -40, 40, BROWN)); box(c, l + 10, -4, 34, 8, 3, col);
  };
  // Side view. Rails at y = 0, facing right, centred on x = 0.
  // A shiny vehicle is drawn on a spare canvas first, so that the gleam sliding along it stays inside its outline.
  var spare = null;
  function side(c, t, col, turn) {
    if (!METALS[col]) { body(c, t, col, turn); return; }
    var L = def(t).len, w = L + 60, h = 230, x = ((Date.now() / 1000) % 2.6) / 1.1 * (L + 160) - L / 2 - 80, g;
    if (!spare) { spare = document.createElement('canvas'); spare.width = 640; spare.height = 460; }
    g = spare.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 640, 460); g.setTransform(2, 0, 0, 2, w, 400); body(g, t, col, turn);
    if (x < L / 2 + 80) { g.globalCompositeOperation = 'source-atop'; [[0, 26, 0.62], [36, 9, 0.45]].forEach(function (b) { poly(g, [[x + b[0], 30], [x + b[0] + b[1], 30], [x + b[0] + b[1] + 60, -200], [x + b[0] + 60, -200]], 'rgba(255,255,255,' + b[2] + ')'); }); g.globalCompositeOperation = 'source-over'; }
    c.drawImage(spare, 0, 0, w * 2, 460, -w / 2, -200, w, h);
  }
  function body(c, t, col, turn) {
    var d = def(t), L = d.len, l = -L / 2, r = L / 2, dark = '#30343f', i;
    turn = turn || 0;
    if (ENGINES[t]) {
      box(c, l, -32, L - 8, 15, 5, dark);
      if (t === 'steam') {
        poly(c, [[r - 22, -32], [r - 4, -30], [r + 8, -4], [r - 22, -4]], dark);
        box(c, l + 60, -92, L - 84, 60, 12, tube(c, -92, -32, col));
        box(c, r - 46, -94, 32, 64, 8, tube(c, -94, -30, '#454b59'));
        poly(c, [[r - 40, -92], [r - 20, -92], [r - 14, -124], [r - 46, -124]], '#30343f'); box(c, r - 50, -130, 40, 9, 4, '#454b59');
        box(c, l + 74, -92, 8, 60, 2, '#ffd02e'); box(c, r - 58, -92, 8, 60, 2, '#ffd02e');
        dot(c, l + 102, -92, 13, '#ffd02e'); box(c, l + 89, -92, 26, 9, 2, '#e2ab0c');
        box(c, l + 4, -112, 62, 80, 6, tube(c, -135, -10, col)); glass(c, l + 20, -98, 30, 26);
        box(c, l - 4, -124, 78, 15, 7, '#454b59'); dot(c, r - 12, -74, 8, '#fff3b0');
        wheel(c, l + 34, 25, col, turn); wheel(c, l + 88, 25, col, turn); wheel(c, r - 34, 17, col, turn * 1.4);
        c.save(); c.translate(Math.cos(turn) * 9, Math.sin(turn) * 9); box(c, l + 30, -29, 62, 8, 4, '#dfe4ec'); c.restore();
      } else if (t === 'puffer') {
        box(c, l + 52, -88, L - 64, 56, 14, tube(c, -88, -32, col));
        box(c, r - 48, -118, 24, 34, 5, dark); box(c, r - 53, -124, 34, 10, 4, '#ffd02e');
        dot(c, l + 78, -88, 12, '#ffd02e');
        box(c, l + 4, -108, 56, 76, 6, tube(c, -130, -10, col)); glass(c, l + 17, -95, 30, 28);
        box(c, l - 4, -119, 72, 14, 7, '#e8443a'); dot(c, r - 10, -62, 9, '#fff3b0'); box(c, l + 70, -52, 60, 7, 3, 'rgba(255,255,255,.75)');
        wheel(c, l + 36, 22, '#e8443a', turn); wheel(c, l + 80, 22, '#e8443a', turn); wheel(c, l + 124, 22, '#e8443a', turn);
        c.save(); c.translate(Math.cos(turn) * 8, Math.sin(turn) * 8); box(c, l + 32, -25, 96, 7, 3, '#dfe4ec'); c.restore();
      } else if (SIDES[t]) { SIDES[t](c, l, r, col, turn, dark);
      } else if (t === 'diesel') {
        box(c, l + 2, -104, 118, 74, 8, tube(c, -112, -20, col));
        rr(c, r - 74, -86, 72, 56, 10); c.fillStyle = tube(c, -86, -20, col); c.fill();
        box(c, l + 2, -58, L - 4, 13, 2, '#fff'); box(c, l + 2, -45, L - 4, 6, 1, dark);
        glass(c, r - 104, -94, 30, 28); for (i = 0; i < 4; i++) box(c, l + 16 + i * 13, -92, 7, 26, 3, 'rgba(0,0,0,.3)');
        box(c, l, -112, 122, 12, 6, '#454b59'); dot(c, r - 8, -70, 8, '#fff3b0'); box(c, l + 30, -122, 26, 12, 4, dark);
        [l + 28, l + 66, r - 66, r - 28].forEach(function (x) { wheel(c, x, 18, '#c9d0da', turn * 1.3); });
      } else {
        c.beginPath(); c.moveTo(l + 4, -100); c.lineTo(r - 80, -100); c.quadraticCurveTo(r - 20, -96, r + 2, -38); c.quadraticCurveTo(r + 4, -22, r - 14, -22);
        c.lineTo(l + 4, -22); c.closePath(); c.fillStyle = tube(c, -106, -16, col); c.fill();
        c.beginPath(); c.moveTo(l + 4, -46); c.lineTo(r - 4, -46); c.lineTo(r + 3, -32); c.lineTo(l + 4, -32); c.closePath(); c.fillStyle = '#fff'; c.fill();
        poly(c, [[r - 78, -90], [r - 52, -86], [r - 26, -58], [r - 78, -58]], '#22303f'); poly(c, [[r - 72, -86], [r - 60, -84], [r - 50, -62], [r - 72, -62]], '#8fd3f5');
        for (i = 0; i < 3; i++) glass(c, l + 16 + i * 34, -86, 22, 22);
        dot(c, r - 8, -40, 7, '#fff3b0', 5);
        [l + 28, l + 62, r - 72, r - 38].forEach(function (x) { wheel(c, x, 16, '#c9d0da', turn * 1.4); });
      }
      return;
    }
    box(c, l + 2, -34, L - 4, 14, 5, dark);
    if (t === 'coach') {
      box(c, l + 4, -96, L - 8, 66, 9, tube(c, -100, -20, col)); box(c, l - 2, -107, L + 4, 16, 8, '#f3ead7'); box(c, l + 4, -46, L - 8, 7, 2, '#ffd02e');
      for (i = 0; i < 3; i++) glass(c, l + 16 + i * 47, -84, 34, 28);
      [['#f2c39a', '#7b4a2a'], ['#a86a42', '#2a1c16'], ['#ffdcbf', '#e2ab0c']].forEach(function (f, k) {
        var x = l + 33 + k * 47; dot(c, x, -66, 10, f[1]); dot(c, x, -63, 8.5, f[0]); dot(c, x - 3, -64, 1.4, '#222'); dot(c, x + 3, -64, 1.4, '#222');
      });
    } else if (t === 'saloon') { // a long coach with big arched windows
      box(c, l + 3, -104, L - 6, 74, 9, tube(c, -112, -20, col)); box(c, l + 3, -96, L - 6, 46, 0, CREAM); c.beginPath(); c.moveTo(l - 3, -100); c.quadraticCurveTo(l + 2, -118, l + 24, -118); c.lineTo(r - 24, -118); c.quadraticCurveTo(r - 2, -118, r + 3, -100); c.closePath(); c.fillStyle = shade(col, -0.25); c.fill();
      for (i = 0; i < 4; i++) { var wx = l + 14 + i * 46; c.beginPath(); c.arc(wx + 19, -78, 19, Math.PI, 0); c.lineTo(wx + 38, -54); c.lineTo(wx, -54); c.closePath(); c.fillStyle = col; c.fill(); c.beginPath(); c.arc(wx + 19, -78, 15, Math.PI, 0); c.lineTo(wx + 34, -57); c.lineTo(wx + 4, -57); c.closePath(); c.fillStyle = '#bfe6fb'; c.fill(); if (i !== 2) rider(c, wx + 19, -67, i + 1); }
      box(c, l + 3, -44, L - 6, 4, 0, GOLD);
    } else if (t === 'carriage') { // a plain wooden carriage: a square body, a thick roof and a row of little windows
      box(c, l + 5, -42, L - 10, 27, 5, '#3a4050'); box(c, l + 3, -100, L - 6, 64, 5, tube(c, -112, -14, col)); box(c, l + 3, -48, L - 6, 12, 3, shade(col, -0.16));
      for (i = 0; i < 7; i++) { var cx = l + 14 + i * 21.2; box(c, cx - 2, -88, 21 - 4, 27, 4, shade(col, -0.3)); box(c, cx, -86, 13, 23, 3, '#bfe6fb'); poly(c, [[cx + 2, -63], [cx + 8, -86], [cx + 12, -86], [cx + 6, -63]], 'rgba(255,255,255,.55)'); }
      box(c, l - 2, -114, L + 4, 18, 7, '#d8d2c2'); box(c, l - 2, -114, L + 4, 13, 6, '#f3efe4');
    } else if (t === 'cattle') { // a slatted wagon with a cow looking out over the side
      box(c, l + 5, -88, L - 10, 58, 3, '#6b4a35'); c.save(); c.translate(22, -94);
      dot(c, -21, -5, 8, '#30343f', 5); dot(c, 21, -5, 8, '#30343f', 5); poly(c, [[-13, -14], [-17, -27], [-7, -17]], '#f3ead7'); poly(c, [[13, -14], [17, -27], [7, -17]], '#f3ead7'); dot(c, 0, 0, 18, '#fff'); dot(c, 8, -5, 8, '#30343f', 10); dot(c, 0, 12, 14, '#ffb3c1', 9); dot(c, -5, 12, 2, '#a85a6b'); dot(c, 5, 12, 2, '#a85a6b'); dot(c, -7, -3, 2.6, '#222'); dot(c, 7, -3, 2.6, '#fff'); dot(c, 7, -3, 1.6, '#222'); c.restore();
      [-78, -60, -42].forEach(function (y) { box(c, l + 3, y, L - 6, 11, 3, '#fff'); }); for (i = 0; i < 5; i++) box(c, l + 3 + i * (L - 15) / 4, -82, 9, 53, 3, tube(c, -90, -20, col));
    } else if (t === 'double') {
      box(c, l + 4, -138, L - 8, 108, 10, tube(c, -146, -20, col)); box(c, l + 4, -88, L - 8, 9, 0, '#fff6e6'); box(c, l - 1, -147, L + 2, 14, 7, '#f3ead7'); box(c, l + 4, -42, L - 8, 6, 2, '#ffd02e');
      for (i = 0; i < 3; i++) { glass(c, l + 16 + i * 47, -127, 35, 29); rider(c, l + 33 + i * 47, -107, i + 2); if (i) { glass(c, l + 16 + i * 47, -74, 35, 25); rider(c, l + 33 + i * 47, -57, i); } } box(c, l + 17, -76, 32, 46, 5, shade(col, -0.35)); box(c, l + 21, -72, 24, 26, 3, '#bfe6fb');
    } else if (t === 'tender') {
      [[-30, 13], [-10, 17], [12, 16], [31, 12]].forEach(function (p) { dot(c, p[0], -84, p[1], '#1f2229'); dot(c, p[0] - 4, -90, p[1] * 0.35, '#4b5160'); });
      box(c, l + 3, -88, L - 6, 58, 7, tube(c, -92, -20, col)); box(c, l + 3, -62, L - 6, 22, 0, '#fff'); box(c, l + 3, -56, L - 6, 10, 0, '#ffd02e'); box(c, l, -92, L, 8, 4, shade(col, -0.25));
    } else if (t === 'coal') {
      c.save(); [[-48, 12], [-25, 17], [0, 20], [26, 17], [48, 12]].forEach(function (p) { dot(c, p[0], -72, p[1], '#1f2229'); dot(c, p[0] - 4, -78, p[1] * 0.35, '#4b5160'); }); c.restore();
      poly(c, [[l + 2, -76], [r - 2, -76], [r - 12, -30], [l + 12, -30]], tube(c, -80, -20, col)); box(c, l - 2, -80, L + 4, 10, 5, shade(col, 0.25));
    } else if (t === 'logs') {
      [[-26, -48], [2, -48], [30, -48], [-12, -72], [16, -72], [2, -95]].forEach(function (p) {
        dot(c, p[0], p[1], 14, '#8a5529'); dot(c, p[0], p[1], 10.5, '#e2b27a'); dot(c, p[0], p[1], 6, '#cf9857'); dot(c, p[0], p[1], 2.5, '#e2b27a');
      });
      box(c, l + 4, -84, 11, 54, 4, col); box(c, r - 15, -84, 11, 54, 4, col); box(c, l + 2, -38, L - 4, 10, 4, tube(c, -40, -26, col));
    } else if (t === 'tanker') {
      box(c, l + 6, -92, L - 12, 58, 29, tube(c, -92, -34, col)); box(c, -13, -104, 26, 15, 5, dark);
      box(c, l + 34, -92, 8, 58, 2, 'rgba(255,255,255,.7)'); box(c, r - 42, -92, 8, 58, 2, 'rgba(255,255,255,.7)');
      c.beginPath(); c.moveTo(0, -80); c.quadraticCurveTo(19, -54, 0, -47); c.quadraticCurveTo(-19, -54, 0, -80); c.fillStyle = '#fff'; c.fill();
    } else if (t === 'mixer') {
      box(c, l + 6, -56, 12, 26, 3, '#2fa84f'); box(c, r - 18, -70, 12, 40, 3, '#2fa84f');
      c.save(); c.translate(0, -68); c.rotate(-0.12); rr(c, -52, -32, 104, 62, 27); c.fillStyle = tube(c, -32, 30, col); c.fill(); c.clip();
      for (i = -2; i < 4; i++) { var o = ((turn * 9) % 44 + 44) % 44; poly(c, [[i * 44 + o - 30, -34], [i * 44 + o - 12, -34], [i * 44 + o + 14, 34], [i * 44 + o - 4, 34]], 'rgba(255,255,255,.75)'); }
      c.restore();
    } else if (t === 'zoo') {
      c.save(); c.translate(6, 0);
      poly(c, [[-14, -50], [10, -50], [14, -118], [-4, -118]], '#ffcf4a'); [[-4, -70, 5], [6, -84, 5], [2, -102, 4.5], [-2, -58, 4]].forEach(function (p) { dot(c, p[0], p[1], p[2], '#b9722d'); });
      box(c, -2, -146, 4, 16, 2, '#b9722d'); box(c, 8, -146, 4, 16, 2, '#b9722d'); dot(c, 0, -146, 4, '#7b4a2a'); dot(c, 10, -146, 4, '#7b4a2a');
      dot(c, -12, -128, 9, '#ffcf4a', 5); box(c, -8, -136, 40, 25, 12, '#ffcf4a'); dot(c, 27, -121, 9, '#ffe7ab', 8); dot(c, 30, -124, 1.6, '#7b4a2a'); dot(c, 10, -127, 3.4, '#222'); dot(c, 11, -128, 1.2, '#fff');
      c.restore();
      box(c, l + 4, -74, L - 8, 44, 5, tube(c, -80, -20, col)); for (i = 1; i < 6; i++) box(c, l + 4 + i * 23, -70, 3, 36, 1, 'rgba(0,0,0,.18)'); box(c, l, -80, L, 11, 5, shade(col, -0.35));
    } else if (t === 'gifts') {
      [[-48, 34, 36, '#ffd02e', '#e8443a'], [-10, 40, 48, '#2f7fe0', '#fff'], [34, 28, 30, '#2fa84f', '#ffd02e']].forEach(function (g) {
        box(c, g[0], -56 - g[2], g[1], g[2] + 10, 3, g[3]); box(c, g[0] + g[1] / 2 - 3.5, -56 - g[2], 7, g[2] + 10, 0, g[4]);
        dot(c, g[0] + g[1] / 2 - 7, -60 - g[2], 7, g[4], 5); dot(c, g[0] + g[1] / 2 + 7, -60 - g[2], 7, g[4], 5);
      });
      box(c, l + 4, -62, L - 8, 32, 5, tube(c, -66, -20, col)); box(c, l, -66, L, 9, 4, shade(col, 0.3));
    } else {
      box(c, l + 6, -78, L - 12, 48, 6, tube(c, -84, -20, col)); box(c, l + 22, -72, L - 44, 24, 3, '#fff6e6');
      for (i = 0; i < 6; i++) { box(c, l + (i * (L + 4)) / 6 - 2, -96, (L + 4) / 6 + 0.5, 20, 0, i % 2 ? '#fff' : col); dot(c, l + ((i + 0.5) * (L + 4)) / 6 - 2, -76, (L + 4) / 12, i % 2 ? '#fff' : col, 8); }
      poly(c, [[-11, -116], [11, -116], [0, -88]], '#e2a55c'); dot(c, 0, -124, 14, '#ffb3d1'); dot(c, 0, -138, 10, '#fff6e6'); dot(c, 0, -149, 5, '#e8443a');
      [['#ffb3d1', -36], ['#fff6e6', -14], ['#8a5529', 8], ['#a8e6a1', 30]].forEach(function (s) { dot(c, s[1] + 3, -58, 7, s[0]); });
    }
    if (t === 'tender') { wheel(c, l + 28, 18, '#c9d0da', turn * 1.3); wheel(c, r - 28, 18, '#c9d0da', turn * 1.3); return; }
    if (t === 'carriage') { [l + 32, r - 32].forEach(function (x) { dot(c, x, -18, 18, '#23262e'); dot(c, x, -18, 11, '#f3efe4'); dot(c, x + Math.cos(turn * 1.3) * 6, -18 + Math.sin(turn * 1.3) * 6, 2, '#c9c3b4'); }); return; } // plain painted wheels
    wheel(c, l + 32, 18, '#c9d0da', turn * 1.3); wheel(c, r - 32, 18, '#c9d0da', turn * 1.3);
  }

  // Top view, facing right, centred on 0,0. Body is about 66 wide.
  function top(c, t, col) {
    var d = def(t), L = d.len, l = -L / 2, r = L / 2, dark = '#30343f', i;
    box(c, l + 3, -30, L - 2, 72, 12, 'rgba(20,30,20,.25)');
    if (ENGINES[t]) {
      box(c, l, -34, L, 68, 10, dark);
      if (t === 'steam' || t === 'puffer') {
        if (t === 'steam') poly(c, [[r - 16, -34], [r + 10, 0], [r - 16, 34]], dark);
        box(c, l + 48, -25, L - 62, 50, 20, tube(c, -25, 25, col)); box(c, r - 48, -27, 34, 54, 12, tube(c, -27, 27, '#454b59'));
        dot(c, r - 31, 0, 14, '#1f2229'); dot(c, r - 31, 0, 9, '#0c0d10');
        dot(c, l + 88, 0, 12, '#ffd02e'); dot(c, l + 85, -4, 4, '#fff3b0'); box(c, l + 68, -25, 7, 50, 2, '#ffd02e');
        box(c, l - 2, -35, 58, 70, 9, tube(c, -40, 40, t === 'puffer' ? '#e8443a' : col)); box(c, l + 8, -20, 36, 40, 6, 'rgba(255,255,255,.18)');
      } else if (TOPS[t]) { TOPS[t](c, l, r, col, dark);
      } else if (t === 'diesel') {
        box(c, l + 2, -33, L - 4, 66, 10, tube(c, -36, 36, col)); box(c, l + 14, -20, 84, 40, 5, 'rgba(0,0,0,.16)');
        for (i = 0; i < 5; i++) box(c, l + 22 + i * 15, -14, 8, 28, 3, dark); box(c, r - 74, -28, 22, 56, 5, '#8fd3f5'); box(c, r - 34, -33, 12, 66, 0, '#fff'); dot(c, r - 5, -18, 6, '#fff3b0'); dot(c, r - 5, 18, 6, '#fff3b0');
      } else {
        c.beginPath(); c.moveTo(l + 2, -33); c.lineTo(r - 70, -33); c.quadraticCurveTo(r, -30, r + 4, 0); c.quadraticCurveTo(r, 30, r - 70, 33); c.lineTo(l + 2, 33); c.closePath(); c.fillStyle = tube(c, -36, 36, col); c.fill();
        box(c, l + 2, -6, L - 80, 12, 2, '#fff'); c.beginPath(); c.moveTo(r - 64, -26); c.quadraticCurveTo(r - 34, 0, r - 64, 26); c.lineTo(r - 48, 24); c.quadraticCurveTo(r - 12, 0, r - 48, -24); c.closePath(); c.fillStyle = '#22303f'; c.fill();
      }
      return;
    }
    box(c, l, -32, L, 64, 8, dark);
    if (t === 'coach') { box(c, l + 2, -33, L - 4, 66, 9, tube(c, -36, 36, col)); box(c, l + 8, -20, L - 16, 40, 8, '#f3ead7'); for (i = 0; i < 3; i++) dot(c, l + 35 + i * 45, 0, 8, '#d8cbb0'); }
    else if (t === 'saloon') { box(c, l + 1, -34, L - 2, 68, 12, tube(c, -56, 90, shade(col, 0.1))); box(c, l + 10, -22, L - 20, 44, 14, CREAM); for (i = 0; i < 4; i++) { box(c, l + 24 + i * 43, -9, 26, 18, 9, col); } }
    else if (t === 'carriage') { box(c, l + 1, -34, L - 2, 68, 6, col); box(c, l + 10, -22, L - 20, 45, 6, '#d8d2c2'); box(c, l + 10, -22, L - 20, 40, 6, '#f3efe4'); box(c, l + 20, -12, L - 40, 5, 2, '#fff'); }
    else if (t === 'cattle') { box(c, l + 2, -33, L - 4, 66, 5, col); box(c, l + 9, -26, L - 18, 52, 3, '#d9b45a'); dot(c, -10, 2, 30, '#fff', 16); dot(c, -20, -3, 10, '#30343f', 7); dot(c, 4, 8, 7, '#30343f', 5); dot(c, 27, 0, 12, '#fff', 10); dot(c, 37, 0, 7, '#ffb3c1', 8); dot(c, 24, -12, 5, '#30343f'); dot(c, 24, 12, 5, '#30343f'); for (i = 0; i < 4; i++) box(c, l + 9 + i * (L - 25) / 3, -33, 7, 66, 1, '#fff'); }
    else if (t === 'double') { box(c, l + 1, -35, L - 2, 70, 9, tube(c, -40, 40, col)); box(c, l + 9, -26, L - 18, 52, 9, '#fff6e6'); box(c, l + 18, -5, L - 36, 10, 4, col); for (i = 0; i < 4; i++) { dot(c, l + 32 + i * 33, -16, 5, '#d8cbb0'); dot(c, l + 32 + i * 33, 16, 5, '#d8cbb0'); } }
    else if (t === 'tender') { box(c, l + 2, -33, L - 4, 66, 7, col); box(c, l + 2, -29, L - 4, 5, 0, '#ffd02e'); box(c, l + 2, 24, L - 4, 5, 0, '#ffd02e'); box(c, l + 12, -21, L - 24, 42, 5, '#17191f'); for (i = 0; i < 9; i++) dot(c, l + 21 + (i * 31 % (L - 42)), -12 + (i * 19 % 26), 7 + i % 3, i % 3 ? '#2b2f39' : '#3c4250'); }
    else if (t === 'coal') { box(c, l + 2, -33, L - 4, 66, 7, col); box(c, l + 10, -25, L - 20, 50, 5, '#17191f'); for (i = 0; i < 14; i++) dot(c, l + 20 + (i * 37 % (L - 42)), -16 + (i * 23 % 34), 8 + i % 4, i % 3 ? '#2b2f39' : '#3c4250'); }
    else if (t === 'logs') { box(c, l + 2, -33, L - 4, 66, 6, col); for (i = -1; i < 2; i++) box(c, l + 8, i * 19 - 9, L - 16, 18, 8, tube(c, i * 19 - 9, i * 19 + 9, '#a0652f')); box(c, l + 32, -32, 7, 64, 2, '#ffd02e'); box(c, r - 39, -32, 7, 64, 2, '#ffd02e'); }
    else if (t === 'tanker') { box(c, l + 4, -29, L - 8, 58, 28, tube(c, -29, 29, col)); dot(c, 0, 0, 13, dark); dot(c, 0, 0, 7, '#6b7385'); box(c, l + 32, -29, 7, 58, 1, 'rgba(255,255,255,.7)'); box(c, r - 39, -29, 7, 58, 1, 'rgba(255,255,255,.7)'); }
    else if (t === 'mixer') { box(c, l + 4, -32, 14, 64, 4, '#2fa84f'); box(c, r - 18, -32, 14, 64, 4, '#2fa84f'); box(c, l + 14, -27, L - 28, 54, 24, tube(c, -27, 27, col)); for (i = 0; i < 3; i++) poly(c, [[l + 36 + i * 28, -26], [l + 46 + i * 28, -26], [l + 38 + i * 28, 26], [l + 28 + i * 28, 26]], 'rgba(255,255,255,.75)'); }
    else if (t === 'zoo') { box(c, l + 2, -33, L - 4, 66, 7, col); box(c, l + 10, -25, L - 20, 50, 4, shade(col, -0.5)); dot(c, -12, 0, 22, '#ffcf4a', 16); [[-22, -6], [-12, 6], [-4, -6]].forEach(function (p) { dot(c, p[0], p[1], 5, '#b9722d'); }); box(c, 2, -8, 26, 16, 7, '#ffcf4a'); dot(c, 30, 0, 14, '#ffcf4a', 11); dot(c, 40, 0, 7, '#ffe7ab', 8); dot(c, 27, -7, 3, '#7b4a2a'); dot(c, 27, 7, 3, '#7b4a2a'); }
    else if (t === 'gifts') { box(c, l + 2, -33, L - 4, 66, 7, col); box(c, l + 10, -25, L - 20, 50, 4, shade(col, -0.5)); [[-56, -22, 36, 32, '#ffd02e', '#e8443a'], [-14, -20, 42, 42, '#2f7fe0', '#fff'], [32, -12, 27, 30, '#2fa84f', '#ffd02e']].forEach(function (g) { box(c, g[0], g[1], g[2], g[3], 3, g[4]); box(c, g[0] + g[2] / 2 - 3, g[1], 6, g[3], 0, g[5]); box(c, g[0], g[1] + g[3] / 2 - 3, g[2], 6, 0, g[5]); dot(c, g[0] + g[2] / 2, g[1] + g[3] / 2, 6, g[5]); }); }
    else { for (i = 0; i < 6; i++) box(c, l + 2 + i * (L - 4) / 6, -35, (L - 4) / 6 + 0.5, 70, 2, i % 2 ? '#fff' : col); dot(c, 0, 0, 19, '#e2a55c'); dot(c, 0, 0, 15, '#ffb3d1'); dot(c, 2, -2, 9, '#fff6e6'); dot(c, 3, -3, 4, '#e8443a'); }
  }

  // ---- track ----------------------------------------------------------------
  function off(pts, d) { return pts.map(function (p) { return [p[0] - Math.sin(p[2]) * d, p[1] + Math.cos(p[2]) * d]; }); }
  var WOOD = '#e9bd84', EDGE = '#a9713c', GROOVE = '#b07a45';
  function wood(c, P) {
    P.forEach(function (q) { stroke(c, q.pts, 0.8, EDGE); });
    P.forEach(function (q) { stroke(c, q.pts, 0.72, WOOD); stroke(c, off(q.pts, -0.31), 0.05, '#f7d9ac'); });
    P.forEach(function (q) {
      [-0.19, 0.19].forEach(function (d) { stroke(c, off(q.pts, d), 0.1, GROOVE); stroke(c, off(q.pts, d + 0.055), 0.025, '#fbe3bd'); });
    });
  }
  // ---- choosing the way ----
  function chevron(c, a, size) {
    c.save(); c.translate(a[0], a[1]); c.rotate(a[2]); c.lineCap = c.lineJoin = 'round';
    [[0.21, '#fff'], [0.13, '#1fa84a']].forEach(function (w) { stroke(c, [[-0.1 * size, -0.2 * size], [0.1 * size, 0], [-0.1 * size, 0.2 * size]], w[0] * size, w[1]); }); c.restore();
  }
  function flow(c, q, from, to, t) { for (var i = 0, gap = 0.62; from + i * gap < to; i++) { var s = from + (i * gap + (t * 0.7) % gap); if (s < to) chevron(c, T.at(q, s), 1); } }
  // Points: the open way lies on top with arrows running along it. The other way is dimmed, with a red bar.
  function points(c, p, t) {
    var P = T.geo(p).paths, on = P[p.sw ? 1 : 0], no = P[p.sw ? 0 : 1], far = no.pts.filter(function (a) { return Math.hypot(a[0] - p.x, a[1] - p.y) > 0.7; });
    stroke(c, far, 0.8, 'rgba(70,45,25,.45)');
    wood(c, [on]); flow(c, on, 0.3, on.len - 0.1, t);
    var b = T.at(no, no.len - 0.32); c.save(); c.translate(b[0], b[1]); c.rotate(b[2]); box(c, -0.12, -0.42, 0.24, 0.84, 0.08, '#fff'); box(c, -0.08, -0.38, 0.16, 0.76, 0.06, '#e8443a'); c.restore();
  }
  function knob(c, x, y, r, glow) {
    if (glow) dot(c, x, y, r + 0.12 + glow * 0.12, 'rgba(255,240,120,.7)');
    dot(c, x + 0.03, y + 0.1, r, 'rgba(0,0,0,.28)'); dot(c, x, y, r, '#b3261d'); dot(c, x, y - 0.03, r * 0.88, '#f0453a'); dot(c, x - r * 0.28, y - r * 0.34, r * 0.3, 'rgba(255,255,255,.75)', r * 0.2);
  }
  // The slider for the points. v = 1 is pushed in, towards the curve. v = 0 is pulled out, for straight on.
  function slider(c, p, v, glow) {
    var l = T.lever(p), k = 1.6 - v * 0.75; c.save(); c.translate(l.x, l.y); c.rotate(Math.atan2(l.ny, l.nx));
    box(c, 0.46, -0.4, 1.56, 0.9, 0.3, 'rgba(20,30,20,.25)'); box(c, 0.45, -0.44, 1.56, 0.88, 0.3, '#454b59'); box(c, 0.52, -0.37, 1.42, 0.74, 0.25, '#ffd02e'); box(c, 0.66, -0.12, 1.14, 0.24, 0.12, '#454b59');
    box(c, 0.3, -0.07, k - 0.3, 0.14, 0.05, '#dfe4ec'); c.restore(); knob(c, l.x + l.nx * k, l.y + l.ny * k, 0.4, glow);
  }
  // The turntable's knob runs round a ring. Angles are in the piece's own frame.
  var RING = 2.08, PORT = [Math.PI, 0, Math.PI / 2, -Math.PI / 2], BESIDE = 0.46;
  function dial(p, a) { var q = T.geo(p).paths[0], m = T.at(q, q.len / 2); return [m[0] + Math.cos(m[2] + a) * RING, m[1] + Math.sin(m[2] + a) * RING, m[2]]; }
  function wayOut(c, p, t) { // arrows leaving by the chosen connector
    if (p.out === undefined) return; var P = T.geo(p).paths, q = P[p.out > 1 ? 1 : 0], m = T.at(q, q.len / 2), e = T.ends(p)[p.out], a = Math.atan2(e.y - m[1], e.x - m[0]);
    for (var i = 0; i < 3; i++) { var d = 0.75 + i * 0.45 + (t * 0.7) % 0.45; if (d < 1.95) chevron(c, [m[0] + Math.cos(a) * d, m[1] + Math.sin(a) * d, a], 1.1); }
  }
  // A drawbridge only has fixed track at its two ends. The middle is drawn live, by leaves().
  var BANK = 0.55;
  function banks(q) { return [[0, BANK], [q.len - BANK, q.len]].map(function (e) { return { pts: [T.at(q, e[0]), T.at(q, (e[0] + e[1]) / 2), T.at(q, e[1])] }; }); }
  // High ground is drawn a little further up the screen, and bigger.
  var LIFT = 0.75, GROW = 0.22;
  function raise(p, s, pt) { var z = T.height(p, s)[0]; return [pt[0], pt[1] - z * LIFT, pt[2], 1 + z * GROW]; }
  function hillTrack(c, p) {
    var q = T.geo(p).paths[0], pts = [], i;
    for (i = 0; i <= 28; i++) pts.push(raise(p, q.len * i / 28, T.at(q, q.len * i / 28)));
    function band(a, b, col, dx, dy) {
      c.beginPath(); [a, b].forEach(function (d, k) { (k ? pts.slice().reverse() : pts).forEach(function (o) { c.lineTo(o[0] - Math.sin(o[2]) * d * o[3] + (dx || 0), o[1] + Math.cos(o[2]) * d * o[3] + (dy || 0)); }); }); c.closePath(); c.fillStyle = col; c.fill();
    }
    band(-0.43, 0.43, 'rgba(30,60,20,.25)', 0.05, 0.12); band(-0.4, 0.4, EDGE); band(-0.36, 0.36, WOOD); band(-0.34, -0.29, '#f7d9ac');
    [-0.19, 0.19].forEach(function (d) { band(d - 0.05, d + 0.05, GROOVE); band(d + 0.045, d + 0.07, '#fbe3bd'); });
  }
  // Snow or sand that has blown up against the track. `in front` clumps lie on the wood itself, clear of the grooves.
  var BLOWN = { snow: ['#ffffff', '#cfe0f0'], beach: ['#fbe9b4', '#dcb765'] };
  function drift(c, P, th, wet, front) {
    var col = BLOWN[th]; if (!col) return;
    P.forEach(function (q) {
      var L = []; q.pts.forEach(function (a, i) {
        [-1, 1].forEach(function (d) {
          var n = Math.abs(Math.sin(a[0] * 12.9 + a[1] * 78.2 + d * 3.7) * 437.5) % 1; if (i % 2 || n > (front ? 0.16 : 0.62)) return;
          var o = d * (front ? 0.39 : 0.45), x = a[0] - Math.sin(a[2]) * o, y = a[1] + Math.cos(a[2]) * o; if (wet && wet(x, y)) return;
          L.push([x, y, a[2], front ? 0.11 + n * 0.3 : 0.1 + n * 0.17]);
        });
      });
      [1, 0].forEach(function (under) { L.forEach(function (b) { c.beginPath(); c.ellipse(b[0], b[1] + under * 0.035, b[3] * 1.5, b[3] * (front ? 0.5 : 0.8), b[2], 0, 7); c.fillStyle = col[under]; c.fill(); }); });
    });
  }
  // Drawn in grid units. `wet(x, y)` says where a bridge is needed, `th` which map it is on.
  function track(c, p, wet, th) {
    if (p.k === 'hill') { hillTrack(c, p); return; }
    var g = T.geo(p), P = p.k === 'turntable' ? g.paths.slice(0, 2) : p.k === 'drawbridge' ? banks(g.paths[0]) : g.paths;
    c.lineCap = 'butt'; c.lineJoin = 'round';
    P.forEach(function (q) { stroke(c, off(q.pts, 0).map(function (a) { return [a[0] + 0.05, a[1] + 0.1]; }), 0.86, 'rgba(30,40,20,.22)'); });
    P.forEach(function (q) {
      var mid = wet && q.pts.some(function (a) { return wet(a[0], a[1]); });
      if (p.k !== 'drawbridge' && (mid || p.k === 'bridge')) {
        var col = p.k === 'bridge' ? '#2f7fe0' : '#e8443a';
        stroke(c, q.pts.map(function (a) { return [a[0] + 0.08, a[1] + 0.22]; }), 1.2, 'rgba(10,40,70,.25)');
        stroke(c, q.pts, 1.26, shade(col, -0.35)); stroke(c, q.pts, 1.14, col);
        stroke(c, off(q.pts, -0.53), 0.05, shade(col, 0.5));
      }
    });
    var blown = BLOWN[th] && p.k !== 'bridge' && p.k !== 'turntable' && p.k !== 'crossing' && p.k !== 'drawbridge'; if (blown) drift(c, P, th, wet, false);
    wood(c, P); if (blown) drift(c, P, th, wet, true);
  }
  // Where one line crosses another, the top one becomes a bridge, with stone arches for the line underneath.
  function overpass(c, X) {
    var col = X.k === 'bridge' ? '#2f7fe0' : '#e8443a', P = X.pts; c.lineCap = 'butt'; c.lineJoin = 'round';
    X.below.forEach(function (b) { stroke(c, b.pts, 0.86, 'rgba(25,25,40,.3)'); });
    stroke(c, P.slice(2, -2).map(function (a) { return [a[0] + 0.1, a[1] + 0.24]; }), 1.3, 'rgba(15,20,35,.3)');
    stroke(c, P, 1.26, shade(col, -0.35)); stroke(c, P, 1.14, col); stroke(c, off(P, -0.53), 0.05, shade(col, 0.5)); wood(c, [{ pts: P }]);
    X.below.forEach(function (b) {
      [-1, 1].forEach(function (d) {
        var mid = d * 0.6 * b.cot, w = 0.5 / b.sin + 0.12, l = P.filter(function (a) { return Math.hypot(a[0] - b.x, a[1] - b.y) < 2.4 && Math.abs((a[0] - b.x) * Math.cos(b.a) + (a[1] - b.y) * Math.sin(b.a) - mid) < w; }); if (l.length < 2) return;
        l = off(l, d * 0.6 * (Math.cos(l[0][2] - b.a) > 0 ? 1 : -1)); stroke(c, l, 0.27, '#7d8594'); stroke(c, l, 0.19, '#d9dce3');
        for (var i = 2; i < l.length - 1; i += 2) dot(c, l[i][0], l[i][1], 0.03, '#a3a9b6');
      });
    });
    [P[0], P[P.length - 1]].forEach(function (a) { [-0.58, 0.58].forEach(function (d) { c.save(); c.translate(a[0] - Math.sin(a[2]) * d, a[1] + Math.cos(a[2]) * d); c.rotate(a[2]); box(c, -0.17, -0.17, 0.34, 0.34, 0.07, '#7d8594'); box(c, -0.13, -0.14, 0.26, 0.26, 0.05, '#e6e8ed'); c.restore(); }); });
  }
  // ---- the name, spelt in track -------------------------------------------
  // Each letter is a few lines of track. y runs down from the line the letters stand on; `m` marks where two pieces join.
  function run(x0, y0, x1, y1) { var a = Math.atan2(y1 - y0, x1 - x0); return [[x0, y0, a], [x1, y1, a]]; }
  function bow(x, y, r, a0, a1) { var o = [], n = Math.ceil(Math.abs(a1 - a0) * 9), d = a1 > a0 ? 1 : -1; for (var i = 0; i <= n; i++) { var a = (a0 + (a1 - a0) * i / n) * Math.PI; o.push([x + Math.cos(a) * r, y + Math.sin(a) * r, a + d * Math.PI / 2]); } return o; }
  var ABC = {
    T: { w: 2.8, l: [run(1.4, -3.6, 1.4, 0.4), run(-0.2, -4, 3, -4)], m: [[1.4, -1.5, 1]] },
    i: { w: 0, l: [run(0, -2.5, 0, 0.4)], m: [[0, -0.9, 1]] },
    n: { w: 1.9, l: [run(0, -3, 0, 0.4), bow(0.95, -1.65, 0.95, 1, 2).concat(run(1.9, -1.65, 1.9, 0.4))], m: [[1.9, -0.8, 1]] },
    y: { w: 1.9, l: [run(0, -3, 0, -0.95).concat(bow(0.95, -0.95, 0.95, 1, 0)), run(1.9, -3, 1.9, 0.2).concat(bow(0.95, 0.2, 0.95, 0, 0.8))], m: [[1.9, -1.4, 1]] },
    r: { w: 1.3, l: [run(0, -3, 0, 0.4), bow(0.95, -1.65, 0.95, 1, 1.72)], m: [[0, -0.8, 1]] },
    a: { w: 2.3, l: [bow(1.15, -1.3, 1.15, 0, 2), run(2.3, -3, 2.3, 0.4)], m: [[2.3, -0.5, 1]] },
    c: { w: 2, l: [bow(1.25, -1.3, 1.25, 1.75, 0.25)], m: [[0, -1.3, -1]] },
    k: { w: 1.9, l: [run(0.3, -1.05, 1.95, -2.9), run(0.75, -1.6, 2.05, 0.35), run(0, -4.4, 0, 0.4)], m: [[0, -2.7, 1]] },
    s: { w: 1.5, l: [bow(0.8, -1.98, 0.68, 1.8, 0.5).concat(bow(0.8, -0.62, 0.68, -0.5, 0.8))], m: [] }
  };
  function name() {
    var x = 0.85, out = { l: [], m: [], top: 5.3, foot: 2.05 };
    'Tiny Tracks'.split('').forEach(function (k) {
      if (k === ' ') { x += 0.95; return; } var q = ABC[k]; if (k === 'i') out.i = x += 0.42;
      q.l.forEach(function (l) { out.l.push({ pts: l.map(function (p) { return [p[0] + x, p[1], p[2]]; }) }); }); q.m.forEach(function (m) { out.m.push([m[0] + x, m[1], m[2]]); }); x += q.w + 1.2 + (k === 'i' ? 0.12 : 0);
    });
    out.w = x - 0.35; return out;
  }
  function logo(c) { // drawn with the left end of the line at 0, 0
    var N = name(); c.lineJoin = 'round';
    var f = N.i, cap = [[f - 0.36, -2.4], [f - 0.52, -3.1], [f + 0.52, -3.1], [f + 0.36, -2.4]];
    function longer(l) { var a = l[0], b = l[l.length - 1], d = 0.2; return [[a[0] - Math.cos(a[2]) * d, a[1] - Math.sin(a[2]) * d]].concat(l, [[b[0] + Math.cos(b[2]) * d, b[1] + Math.sin(b[2]) * d]]); }
    c.lineCap = 'butt';
    [['rgba(20,50,90,.3)', 1.24, 0.14, 0.3], ['#a92a22', 1.24, 0, 0.13], ['#e8443a', 1.24, 0, 0]].forEach(function (q) { c.save(); c.translate(q[2], q[3]); N.l.forEach(function (l) { stroke(c, longer(l.pts), q[1], q[0]); }); c.restore(); });
    wood(c, N.l);
    N.m.forEach(function (m) { c.save(); c.translate(m[0], m[1]); c.rotate(m[2] * Math.PI / 2); c.strokeStyle = 'rgba(110,66,28,.85)'; c.lineWidth = 0.045; dot(c, 0.09, 0, 0.13, WOOD); c.beginPath(); c.arc(0.09, 0, 0.13, -2.45, 2.45); c.moveTo(0, -0.38); c.lineTo(0, -0.08); c.moveTo(0, 0.08); c.lineTo(0, 0.38); c.stroke(); c.restore(); });
    poly(c, cap, '#3a3f4c'); poly(c, [[f - 0.24, -2.4], [f - 0.36, -3.1], [f - 0.14, -3.1], [f - 0.1, -2.4]], 'rgba(255,255,255,.2)'); box(c, f - 0.42, -2.62, 0.84, 0.2, 0.05, '#ffd02e'); box(c, f - 0.64, -3.36, 1.28, 0.34, 0.12, '#23262e'); // the i is a funnel
  }
  function steam(c, t) { // rises from the i
    var f = name().i, l = []; for (var i = 0; i < 7; i++) { var q = (t * 0.22 + i / 7) % 1; l.push([f + q * 0.5 + q * q * 2.6 + Math.sin(q * 8 + i) * 0.1, -3.45 - Math.pow(q, 0.75) * 1.75, 0.3 + q * 0.62, Math.min(1, q * 12) * Math.min(1, (1 - q) * 2.4)]); }
    [['#8fb9d8', 0.09], ['#fff', 0]].forEach(function (k) { l.forEach(function (p) { c.globalAlpha = p[3]; dot(c, p[0], p[1], p[2] + k[1], k[0]); }); });
    c.globalAlpha = 1;
  }
  // The little jigsaw knobs, drawn after all the wood so neighbours do not hide them.
  function joints(c, p) {
    T.ends(p).forEach(function (e, i) {
      c.save(); c.translate(e.x, e.y); c.rotate(e.h * Math.PI / 4); c.strokeStyle = 'rgba(110,66,28,.8)'; c.lineWidth = 0.035;
      if (i) { dot(c, 0.09, 0, 0.12, WOOD); c.beginPath(); c.arc(0.09, 0, 0.12, -2.45, 2.45); c.stroke(); }
      c.beginPath(); c.moveTo(0, -0.37); c.lineTo(0, i ? -0.08 : 0); c.moveTo(0, i ? 0.08 : 0); c.lineTo(0, 0.37); c.stroke(); c.restore();
    });
  }
  // The part of a building that sits under the train, then the part above it. Local frame: x along the rails, 100 = 1 step.
  var BRICK = { station: ['#8d4a34', '#c9694a'], grand: ['#8d4a34', '#c9694a'], halt: ['#8a5529', '#d9a566'], police: ['#6d7480', '#aab3c0'], fire: ['#6d7480', '#b9bec8'], crane: ['#6d7480', '#aab3c0'] };
  var HILLS = { meadow: ['#6fb446', '#7fc650', '#92d65e', '#a8e572'], snow: ['#c3d8ec', '#d6e6f5', '#e8f2fb', '#ffffff'], beach: ['#d9ae5c', '#e5bf70', '#efd088', '#f8e0a4'] };
  var MOUNDS = { meadow: ['#a5dc6a', '#6dbb48', '#3f8a35'], snow: ['#ffffff', '#e2eefa', '#a3bfd9'], beach: ['#f4cd86', '#dca455', '#a86f2f'] };
  function under(c, p, th) {
    var i;
    if (BRICK[p.k]) {
      var s = p.side || 1; c.save(); c.scale(1, s);
      box(c, -138, 42, 276, 106, 8, BRICK[p.k][0]); box(c, -134, 46, 268, 98, 6, BRICK[p.k][1]);
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2.5;
      for (i = -4; i < 5; i++) { c.beginPath(); c.moveTo(i * 28, 58); c.lineTo(i * 28, 144); c.stroke(); } for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-134, 80 + i * 22); c.lineTo(134, 80 + i * 22); c.stroke(); }
      box(c, -134, 46, 268, 11, 3, '#fff6e6');
      if (p.k === 'crane') { dot(c, 3, 104, 34, 'rgba(0,0,0,.2)'); dot(c, 0, 100, 32, '#454b59'); [[96, 82, '#2f7fe0'], [112, 116, '#e8443a'], [78, 118, '#2fa84f'], [-100, 80, '#ffd02e'], [-86, 112, '#9b5de5']].forEach(function (b) { crate(c, b[0], b[1], 32, b[2]); }); }
      c.restore();
    } else if (p.k === 'crossing') {
      box(c, -48, -150, 96, 300, 10, '#6d7480'); for (i = -3; i < 4; i++) if (Math.abs(i) > 0) box(c, -4, i * 46 - 13, 8, 26, 3, '#fff');
    } else if (p.k === 'drawbridge') { // its own little canal, so it works on dry land too
      box(c, -92, -172, 184, 344, 40, '#f0e08a'); box(c, -78, -160, 156, 320, 32, '#3d8fc4'); box(c, -62, -148, 124, 296, 26, '#3380b5');
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 4; [[-30, -110], [20, -70], [-26, 78], [24, 122]].forEach(function (w) { c.beginPath(); c.arc(w[0], w[1], 12, 3.6, 5.8); c.stroke(); });
    } else if (p.k === 'hill') {
      var L = T.geo(p).paths[0].len * 50; c.beginPath(); c.ellipse(5, 12, L * 0.93, 142, 0, 0, 7); c.fillStyle = 'rgba(20,40,20,.2)'; c.fill();
      var H = HILLS[th] || HILLS.meadow; [[1, H[0]], [0.8, H[1]], [0.58, H[2]], [0.34, H[3]]].forEach(function (k) { c.beginPath(); c.ellipse(0, 0, L * 0.92 * k[0], 138 * k[0], 0, 0, 7); c.fillStyle = k[1]; c.fill(); });
      if (H !== HILLS.meadow) [[-0.5, 84], [0.35, -96], [0.5, 74], [-0.32, -98]].forEach(function (f, j) { if (th === 'snow') { c.save(); c.translate(f[0] * L, f[1] + 22); c.scale(0.34, 0.34); ITEMS.pine.draw(c, th); c.restore(); } else { c.save(); c.translate(f[0] * L, f[1] + 14); c.scale(0.3, 0.3); (j % 2 ? ITEMS.cactus : ITEMS.rocks).draw(c, th); c.restore(); } });
      else [[-0.5, 84, '#ff7eb6'], [0.35, -96, '#fff'], [0.55, 70, '#ffd02e'], [-0.3, -100, '#ffd02e'], [0.05, 112, '#fff']].forEach(function (f) { for (var j = 0; j < 5; j++) dot(c, f[0] * L + Math.cos(j * 1.257) * 6, f[1] + Math.sin(j * 1.257) * 6, 4.5, f[2]); dot(c, f[0] * L, f[1], 4, '#f59a1c'); });
    } else if (p.k === 'turntable') { dot(c, 5, 12, 226, 'rgba(20,40,20,.2)'); dot(c, 0, 0, 225, '#454b59'); dot(c, 0, 0, 219, '#ffd02e'); c.lineWidth = 20; c.strokeStyle = '#454b59'; c.beginPath(); c.arc(0, 0, 208, 0, 7); c.stroke(); dot(c, 0, 0, 176, '#8b93a1'); dot(c, 0, 0, 168, '#5b6372');
    } else if (p.k === 'shed') { box(c, -138, -92, 276, 184, 10, '#6d7480'); box(c, -132, -86, 264, 172, 8, '#9aa3b0');
    } else if (p.k === 'wash') { box(c, -100, -78, 200, 156, 16, '#7fb7d8'); box(c, -92, -70, 184, 140, 12, '#a9d8f0'); }
  }
  function over(c, p, t, near, th) {
    var i, s = p.side || 1;
    if (p.k === 'station') {
      c.save(); c.scale(1, s);
      box(c, -92, 92, 190, 62, 9, 'rgba(20,30,20,.25)'); box(c, -96, 80, 192, 32, 7, '#3aa655'); box(c, -96, 110, 192, 32, 7, '#2b8443');
      for (i = -3; i < 4; i++) box(c, i * 27 - 1.5, 82, 3, 58, 1, 'rgba(255,255,255,.28)'); box(c, -98, 107, 196, 7, 3, '#fff6e6');
      dot(c, 0, 110, 21, '#fff'); dot(c, 0, 110, 17, '#2f3a4a'); dot(c, 0, 110, 14, '#fffdf5'); c.strokeStyle = '#2f3a4a'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 101); c.lineTo(0, 110); c.lineTo(7, 113); c.stroke(); if (th === 'snow') patches(c, [[-78, 92, 20, 9], [-52, 88, 16, 6], [70, 128, 22, 10], [44, 134, 17, 6], [74, 90, 14, 6]]); c.restore();
    } else if (p.k === 'tunnel') {
      c.beginPath(); c.ellipse(4, 10, 122, 100, 0, 0, 7); c.fillStyle = 'rgba(20,40,20,.25)'; c.fill();
      [-1, 1].forEach(function (e) { box(c, e * 100 - 16, -58, 32, 116, 8, '#6d7480'); box(c, e * 100 - 11, -53, 22, 106, 6, '#9aa3b0'); for (i = -2; i < 3; i++) box(c, e * 100 - 11, i * 21 - 1, 22, 2.5, 0, '#6d7480'); });
      c.beginPath(); for (i = 0; i <= 48; i++) { var a = i / 48 * 6.2832, k = 1 + 0.05 * Math.sin(a * 7) + 0.03 * Math.sin(a * 11); c.lineTo(Math.cos(a) * 100 * k, Math.sin(a) * 92 * k); } c.closePath();
      var g = c.createRadialGradient(-20, -26, 8, 0, 0, 112); var M = MOUNDS[th] || MOUNDS.meadow; g.addColorStop(0, M[0]); g.addColorStop(0.55, M[1]); g.addColorStop(1, M[2]); c.fillStyle = g; c.fill();
      var dots = [[-40, 30], [30, -42], [42, 34], [-10, -10], [-52, -28]];
      if (th === 'snow') dots.forEach(function (q, j) { poly(c, [[q[0] - 15, q[1] + 12], [q[0], q[1] - 18], [q[0] + 15, q[1] + 12]], j % 2 ? '#26905a' : '#1f7a4d'); poly(c, [[q[0] - 6, q[1] - 6], [q[0], q[1] - 18], [q[0] + 6, q[1] - 6]], '#fff'); });
      else if (th === 'beach') { c.save(); c.clip(); [-52, -18, 16, 50].forEach(function (y, j) { c.beginPath(); c.moveTo(-120, y); c.bezierCurveTo(-50, y - 14, 30, y + 16, 120, y - 4); c.strokeStyle = j % 2 ? 'rgba(255,236,190,.55)' : 'rgba(140,80,25,.25)'; c.lineWidth = 7; c.stroke(); }); c.restore(); dots.forEach(function (q, j) { if (j % 2) dot(c, q[0], q[1], 10, '#b9803e', 7); }); }
      else dots.forEach(function (q, j) { dot(c, q[0], q[1], 13, '#4c9a3d'); dot(c, q[0] - 3, q[1] - 4, 9, '#7fcb55'); if (j % 2) dot(c, q[0] + 18, q[1] + 8, 4.5, '#ff7eb6'); });
    } else if (p.k === 'crossing') {
      var open = near ? 0 : 1; p._gate = p._gate === undefined ? open : p._gate + (open - p._gate) * 0.12;
      [-1, 1].forEach(function (e) {
        c.save(); c.scale(e, e); c.translate(-62, -72); dot(c, 3, 4, 14, 'rgba(0,0,0,.2)'); dot(c, 0, 0, 14, '#454b59');
        c.save(); c.rotate(-p._gate * 1.35); box(c, 0, -6, 124, 12, 5, '#fff'); for (i = 0; i < 4; i++) box(c, 12 + i * 29, -6, 15, 12, 2, '#e8443a'); c.restore();
        dot(c, 0, 0, 8, near ? (Math.sin(t * 9) * e > 0 ? '#ff3b30' : '#7a1f1a') : '#3ecf5c'); c.restore();
      });
    } else if (p.k === 'shed') { // the roof turns to glass when a train is inside
      p._roof = p._roof === undefined ? 1 : p._roof + ((near ? 0.3 : 1) - p._roof) * 0.1;
      box(c, -130, -84, 268, 180, 8, 'rgba(20,30,20,.22)'); c.save(); c.globalAlpha *= p._roof;
      box(c, -134, -88, 268, 90, 6, '#e8604f'); box(c, -134, -2, 268, 90, 6, '#c33f33');
      for (i = -5; i < 6; i++) box(c, i * 24 - 1.5, -86, 3, 172, 0, 'rgba(0,0,0,.1)');
      [-78, 0, 78].forEach(function (x) { [-60, 28].forEach(function (y) { box(c, x - 25, y, 50, 32, 5, '#fff6e6'); box(c, x - 21, y + 4, 42, 24, 3, '#9adcf8'); poly(c, [[x - 12, y + 28], [x, y + 4], [x + 9, y + 4], [x - 3, y + 28]], 'rgba(255,255,255,.55)'); }); });
      if (th === 'snow') patches(c, [[-112, -72, 24, 12], [-90, -80, 20, 7], [40, -76, 20, 9], [112, 70, 24, 13], [92, 80, 22, 7], [-40, 74, 22, 9], [114, -26, 14, 10]]);
      c.restore(); box(c, -138, -6, 276, 12, 5, '#fff6e6');
      [-1, 1].forEach(function (e) { box(c, e * 134 - 7, -92, 14, 46, 4, '#8a5529'); box(c, e * 134 - 7, 46, 14, 46, 4, '#8a5529'); });
    } else if (p.k === 'wash') {
      [-1, 1].forEach(function (e) {
        box(c, -86, e * 58 - 15, 172, 30, 10, '#2f7fe0');
        for (i = -1; i < 2; i++) { c.save(); c.translate(i * 54, e * 58); c.rotate(t * (near ? 7 : 0.6) * e); for (var j = 0; j < 8; j++) { c.rotate(Math.PI / 4); box(c, 2, -4.5, 26, 9, 4, j % 2 ? '#ff7eb6' : '#ffd02e'); } dot(c, 0, 0, 7, '#fff'); c.restore(); }
      });
      [-66, 66].forEach(function (x) { box(c, x - 9, -72, 18, 144, 7, 'rgba(47,127,224,.95)'); box(c, x - 5, -68, 4, 136, 2, 'rgba(255,255,255,.5)'); });
    }
  }

  function crate(c, x, y, w, col) {
    box(c, x - w / 2 + 2, y - w / 2 + 4, w, w, 4, 'rgba(0,0,0,.22)'); box(c, x - w / 2, y - w / 2, w, w, 4, shade(col, -0.3)); box(c, x - w * 0.4, y - w * 0.4, w * 0.8, w * 0.8, 3, col);
    stroke(c, [[x - w * 0.34, y - w * 0.34], [x + w * 0.34, y + w * 0.34]], w * 0.12, shade(col, 0.45)); stroke(c, [[x + w * 0.34, y - w * 0.34], [x - w * 0.34, y + w * 0.34]], w * 0.12, shade(col, 0.45));
  }
  // The crane's arm. angle 0 rests over the pile, 1 reaches the wagon. `up` lifts the crate it holds.
  function boom(c, side, swing, up, col) {
    c.save(); c.scale(1, side); c.translate(0, 100); c.rotate(-swing * Math.PI / 2 + (1 - swing) * 0.05);
    box(c, -46, -11, 158, 28, 6, 'rgba(0,0,0,.18)'); box(c, -48, -17, 34, 34, 6, '#454b59'); box(c, -20, -10, 128, 20, 5, '#ffb81c');
    for (var i = 0; i < 5; i++) stroke(c, [[2 + i * 20, -8], [14 + i * 20, 8]], 4, '#b97a00'); dot(c, 0, 0, 21, '#e8443a'); dot(c, 0, 0, 12, '#ff8a7d');
    if (col) crate(c, 98, 0, 36 * (1 + up * 0.35), col); dot(c, 98, 0, 7, '#454b59'); c.restore();
  }
  // The two halves of a drawbridge, and the lights beside them.
  function leaves(c, half, open, t) {
    var a = open * 1.35, L = half - BANK * 100, w = 1 + 0.3 * Math.sin(a), l = L * Math.cos(a) + 5 * Math.sin(a);
    [-1, 1].forEach(function (e) {
      c.save(); c.scale(e, e); c.translate(-L, 0);
      if (open < 0.98) box(c, 3, -40, l, 90, 3, 'rgba(10,40,70,.22)');
      box(c, -4, -46 * w, l + 4, 92 * w, 3, '#c33f33'); box(c, -4, -36 * w, l + 4, 72 * w, 2, WOOD);
      [-19, 19].forEach(function (y) { box(c, -4, (y - 5) * w, l + 4, 10 * w, 0, GROOVE); }); if (open > 0.02) box(c, l - 4, -46 * w, 5, 92 * w, 1, '#8a5529');
      [-62, 62].forEach(function (y) { box(c, -34, y - 15, 32, 30, 6, '#8d4a34'); box(c, -31, y - 12, 26, 24, 4, '#e8604f'); dot(c, -18, y, 8, open > 0.02 ? (Math.sin(t * 9) > 0 ? '#ff3b30' : '#7a1f1a') : '#3ecf5c'); });
      c.restore();
    });
  }
  // A sailing boat from above, for the canal.
  function skiff(c, y, col) {
    c.save(); c.translate(0, y); var f = Math.min(1, (165 - Math.abs(y)) / 35); c.globalAlpha *= Math.max(0, f);
    c.beginPath(); c.moveTo(0, -46); c.quadraticCurveTo(27, -14, 20, 34); c.lineTo(-20, 34); c.quadraticCurveTo(-27, -14, 0, -46); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 7; c.strokeStyle = col; c.stroke();
    box(c, -10, 10, 20, 16, 4, '#8a5529'); c.beginPath(); c.moveTo(0, -26); c.quadraticCurveTo(30, -8, 4, 12); c.closePath(); c.fillStyle = '#ffd02e'; c.fill(); dot(c, 0, -10, 4, '#5a4438'); c.restore();
  }
  // The turning part of a turntable. It looks the same after every quarter turn.
  function deck(c, turn) {
    c.save(); c.rotate(turn);
    for (var i = 0; i < 4; i++) {
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 162, 0, Math.PI / 2); c.closePath(); c.fillStyle = '#ffd02e'; c.fill();
      c.beginPath(); c.arc(0, 0, 155, 0.33, 1.24); c.lineWidth = 14; c.strokeStyle = '#e8443a'; c.stroke();
      c.save(); c.rotate(Math.PI / 4); c.translate(96, 0); star(c, 24, '#fff'); c.restore();
      c.rotate(Math.PI / 2);
    }
    for (i = 0; i < 2; i++) {
      box(c, -163, -40, 326, 80, 4, EDGE); box(c, -163, -36, 326, 72, 3, WOOD); c.rotate(Math.PI / 2);
    }
    for (i = 0; i < 2; i++) { [-19, 19].forEach(function (y) { box(c, -163, y - 5, 326, 10, 0, GROOVE); }); c.rotate(Math.PI / 2); }
    dot(c, 0, 0, 13, '#454b59'); dot(c, 0, 0, 8, '#dfe4ec'); c.restore();
  }
  function star(c, r, col) { c.beginPath(); for (var i = 0; i < 10; i++) { var q = i % 2 ? r * 0.45 : r; c.lineTo(Math.sin(i * 0.6283) * q, -Math.cos(i * 0.6283) * q); } c.closePath(); c.fillStyle = col; c.fill(); }
  // Buildings that stand up beside the track, facing us whichever way the track runs.
  function lamp(c, x, y, col, on) { if (on) { c.globalAlpha *= 0.4; dot(c, x, y, 26, col); c.globalAlpha /= 0.4; } box(c, x - 10, y, 20, 9, 3, '#454b59'); c.beginPath(); c.arc(x, y + 1, 11, Math.PI, 0); c.closePath(); c.fillStyle = on ? shade(col, 0.45) : col; c.fill(); }
  var STANDS = {
    grand: { w: 240, h: 175, draw: function (c, t) {
      shadow(c, 4, -2, 128, 13); box(c, -116, -78, 232, 78, 4, '#f3d9a8'); box(c, -122, -88, 244, 14, 5, '#2f7fe0');
      box(c, -34, -142, 68, 142, 4, '#ffe9c2'); poly(c, [[-42, -138], [0, -178], [42, -138]], '#2f7fe0'); poly(c, [[0, -178], [42, -138], [24, -138]], 'rgba(0,0,0,.14)');
      dot(c, 0, -112, 20, '#fff'); dot(c, 0, -112, 17, '#2f3a4a'); dot(c, 0, -112, 14, '#fffdf5'); c.lineCap = 'round'; stroke(c, [[0, -112], [Math.sin(t * 0.8) * 10, -112 - Math.cos(t * 0.8) * 10]], 3, '#2f3a4a'); stroke(c, [[0, -112], [5, -108]], 3.5, '#e8443a');
      [-94, -58, 46, 82].forEach(function (x) { rr(c, x - 6, -60, 24, 44, 12); c.fillStyle = '#7fc3e8'; c.fill(); box(c, x + 5, -60, 3, 44, 0, '#fff'); }); rr(c, -18, -62, 36, 62, 18); c.fillStyle = '#8a5529'; c.fill(); box(c, -1.5, -62, 3, 62, 0, '#5a3516');
    } },
    halt: { w: 150, h: 112, draw: function (c) {
      shadow(c, 4, -2, 80, 12); box(c, -58, -66, 116, 66, 3, '#fff6e6'); for (var i = 0; i < 7; i++) box(c, -50 + i * 17, -66, 2, 66, 0, 'rgba(120,80,40,.18)');
      poly(c, [[-76, -60], [-52, -108], [52, -108], [76, -60]], '#35ad4c'); poly(c, [[-76, -60], [-72, -68], [72, -68], [76, -60]], '#238038');
      box(c, 14, -48, 26, 48, 4, '#e8443a'); dot(c, 34, -24, 2.6, '#ffd02e'); glass(c, -44, -48, 34, 22); box(c, -48, -16, 42, 6, 2, '#8a5529'); box(c, -44, -12, 5, 12, 1, '#8a5529'); box(c, -14, -12, 5, 12, 1, '#8a5529');
      [[-50, '#ff7eb6'], [-60, '#ffd02e'], [50, '#ff7eb6'], [60, '#9b5de5']].forEach(function (f) { box(c, f[0] - 1, -12, 2, 12, 0, '#3f9a3c'); dot(c, f[0], -13, 5, f[1]); });
    } },
    police: { w: 190, h: 150, draw: function (c, t, near) {
      shadow(c, 4, -2, 100, 13); box(c, -90, -88, 128, 88, 4, '#f4f8fd'); box(c, 38, -66, 52, 66, 3, '#d9e4f2'); box(c, -96, -100, 140, 16, 5, '#2257b8'); box(c, 34, -74, 62, 12, 4, '#2257b8');
      box(c, -90, -40, 128, 9, 0, '#2f7fe0'); lamp(c, -26, -109, '#2f7fe0', near && Math.sin(t * 11) > 0); if (near) lamp(c, 65, -83, '#2f7fe0', Math.sin(t * 11) < 0);
      dot(c, -26, -64, 22, '#2257b8'); c.save(); c.translate(-26, -64); star(c, 17, '#ffd02e'); c.restore(); glass(c, -80, -74, 22, 24); glass(c, 6, -74, 22, 24); box(c, -40, -32, 28, 32, 3, '#2257b8'); dot(c, -17, -15, 2.4, '#ffd02e');
      box(c, 34, -26, 58, 17, 6, '#fff'); rr(c, 46, -40, 32, 18, 7); c.fillStyle = '#2f7fe0'; c.fill(); box(c, 50, -36, 11, 11, 2, '#bfe6fb'); box(c, 64, -36, 11, 11, 2, '#bfe6fb'); box(c, 34, -20, 58, 5, 0, '#2f7fe0'); box(c, 58, -45, 9, 6, 2, near && Math.sin(t * 11) > 0 ? '#ff5a4d' : '#2257b8'); dot(c, 47, -8, 8, '#23262e'); dot(c, 80, -8, 8, '#23262e'); dot(c, 47, -8, 3, '#dfe4ec'); dot(c, 80, -8, 3, '#dfe4ec');
    } },
    fire: { w: 190, h: 165, draw: function (c, t, near) {
      shadow(c, 4, -2, 100, 13); box(c, -90, -84, 130, 84, 4, '#e0483c'); box(c, 40, -138, 46, 138, 3, '#c93b30'); poly(c, [[34, -134], [63, -164], [92, -134]], '#454b59'); box(c, -96, -96, 142, 15, 5, '#fff6e6');
      dot(c, 63, -110, 13, '#fff6e6'); dot(c, 63, -112, 8, '#ffd02e'); box(c, 55, -111, 16, 4, 2, '#e2a30c'); glass(c, 52, -80, 22, 22); box(c, 51, -36, 24, 36, 3, '#454b59');
      box(c, -80, -66, 108, 66, 4, '#3a3f4c'); var o = near ? Math.sin(t * 30) * 0.8 : 0; c.save(); c.translate(0, o);
      box(c, -74, -40, 94, 30, 4, '#ff5a4d'); box(c, -4, -54, 26, 44, 5, '#ff5a4d'); box(c, 2, -48, 16, 15, 2, '#bfe6fb'); box(c, -74, -24, 96, 5, 0, '#fff'); box(c, -72, -52, 64, 5, 1, '#dfe4ec'); box(c, -72, -44, 64, 4, 1, '#dfe4ec'); for (var i = 0; i < 6; i++) box(c, -68 + i * 11, -52, 3, 12, 0, '#dfe4ec'); box(c, 4, -60, 13, 7, 3, near && Math.sin(t * 11) > 0 ? '#ffe14d' : '#2f7fe0');
      c.restore(); [-56, 4].forEach(function (x) { dot(c, x, -9, 10, '#17191f'); dot(c, x, -9, 4, '#dfe4ec'); });
    } }
  };
  // Where that building goes: pushed out from the rails just far enough not to cover them.
  function standAt(p) {
    var plat = p.k === 'grand' || p.k === 'halt'; // people need room in front of these
    var S = STANDS[p.k]; if (!S) return null;
    var q = T.geo(p).paths[0], m = T.at(q, q.len / 2), s = p.side || 1, nx = -Math.sin(m[2]) * s, ny = Math.cos(m[2]) * s, w = S.w / 100, h = S.h / 100;
    var d = 0.5 + (plat ? Math.max(0, ny) * 0.65 : 0) + Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2; return { x: m[0] + nx * d, y: m[1] + ny * d + h / 2, w: w, h: h };
  }
  function patches(c, l) { l.forEach(function (a) { dot(c, a[0], a[1] + 3, a[2], 'rgba(120,150,185,.45)', a[3]); }); l.forEach(function (a) { dot(c, a[0], a[1], a[2], '#fff', a[3]); }); }
  // Lines along the tops of the tall buildings, where snow settles.
  var CAPS = {
    grand: [[[-118, -90], [-42, -90]], [[42, -90], [118, -90]], [[-38, -143], [0, -179], [38, -143]]], halt: [[[-52, -109], [52, -109]]],
    police: [[[-92, -101], [-46, -101]], [[-6, -101], [40, -101]], [[50, -75], [92, -75]]], fire: [[[-92, -97], [32, -97]], [[36, -138], [63, -165], [90, -138]]]
  };
  function stand(c, p, t, near, th) { var a = standAt(p); if (!a) return; c.save(); c.translate(a.x, a.y); c.scale(0.01, 0.01); STANDS[p.k].draw(c, t, near); if (th === 'snow') { c.lineCap = c.lineJoin = 'round'; CAPS[p.k].forEach(function (l) { stroke(c, l, 11, '#fff'); }); c.lineCap = 'butt'; c.lineJoin = 'miter'; } c.restore(); }

  // ---- scenery. Ground at y = 0, upright. ------------------------------------
  function person(c, shirt, legs, skin, hair, girl) {
    shadow(c, 0, 0, 20, 8);
    box(c, -10, -24, 8, 24, 4, legs); box(c, 2, -24, 8, 24, 4, legs); if (girl) poly(c, [[-9, -46], [9, -46], [18, -17], [-18, -17]], shirt);
    c.strokeStyle = skin; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-10, -44); c.lineTo(-20, -30); c.moveTo(10, -44); c.lineTo(23, -58); c.stroke();
    box(c, -12, -51, 24, girl ? 22 : 30, 9, shirt);
    if (girl) { dot(c, -17, -66, 8, hair); dot(c, 17, -66, 8, hair); }
    dot(c, 0, -69, 18, hair); dot(c, 0, -65, 15.5, skin); c.beginPath(); c.arc(0, -70, 17, Math.PI * 1.02, Math.PI * 1.98); c.fillStyle = hair; c.fill();
    face(c, 0, -63, 6);
  }
  // Passengers: [top, legs, skin, hair, dress?]
  var PEOPLE = [['#ff7eb6', '#7a4b9d', '#8a5a3a', '#2a1c16', 1], ['#2f7fe0', '#454b59', '#ffd9b8', '#c9752d', 0], ['#ffd02e', '#2f7fe0', '#c98d5f', '#3b2a22', 0], ['#e8443a', '#ffb9a8', '#ffe3cc', '#f0c048', 1],
    ['#35ad4c', '#5a4438', '#6b4226', '#1c1512', 0], ['#9b5de5', '#454b59', '#f2c39a', '#1f2229', 1], ['#f59a1c', '#2257b8', '#e8b98f', '#dfe4ec', 0], ['#2fc0cf', '#7a4b9d', '#a86a42', '#2a1c16', 1]];
  function face(c, x, y, w) {
    dot(c, x - w, y, 2.3, '#2a2320'); dot(c, x + w, y, 2.3, '#2a2320'); dot(c, x - w * 1.6, y + 5, 3, 'rgba(255,90,90,.35)'); dot(c, x + w * 1.6, y + 5, 3, 'rgba(255,90,90,.35)');
    c.beginPath(); c.arc(x, y + 3, 4.5, 0.25, 2.9); c.strokeStyle = '#7b3a2a'; c.lineWidth = 2; c.lineCap = 'round'; c.stroke();
  }
  function legs(c, col, a) { a.forEach(function (x) { box(c, x - 5, -22, 10, 22, 4, col); }); }
  function blob(c, l, col, hi) { l.forEach(function (p) { dot(c, p[0], p[1], p[2], col); }); l.forEach(function (p) { dot(c, p[0] - p[2] * 0.22, p[1] - p[2] * 0.25, p[2] * 0.62, hi); }); }
  var CROWN = [[-26, -58, 27], [26, -58, 27], [0, -48, 28], [0, -84, 32], [-17, -76, 24], [18, -74, 24]];
  function house(c, wall, roof, w, h) {
    shadow(c, 6, -2, w * 0.62, 18); box(c, -w / 2, -h, w, h, 4, wall); box(c, w / 2 - w * 0.2, -h, w * 0.2, h, 4, 'rgba(0,0,0,.08)');
    poly(c, [[-w / 2 - 14, -h + 5], [0, -h - 62], [w / 2 + 14, -h + 5]], roof); poly(c, [[0, -h - 62], [w / 2 + 14, -h + 5], [w / 2 - 10, -h + 5]], 'rgba(0,0,0,.14)');
  }
  var ITEMS = {
    house: { r: 0.8, h: 170, snd: 'bell', draw: function (c) { box(c, 26, -146, 18, 40, 3, '#a4553d'); house(c, '#fff0d0', '#e8443a', 116, 86); box(c, -14, -50, 28, 50, 5, '#2f7fe0'); dot(c, 8, -25, 3, '#ffd02e'); glass(c, -46, -62, 22, 22); glass(c, 25, -62, 22, 22); dot(c, 0, -106, 10, '#bfe6fb'); } },
    barn: { r: 0.9, h: 170, snd: 'moo', draw: function (c) {
      shadow(c, 6, -2, 84, 18); poly(c, [[-66, 0], [-66, -80], [-42, -122], [0, -144], [42, -122], [66, -80], [66, 0]], '#d23c32'); stroke(c, [[-74, -74], [-44, -124], [0, -148], [44, -124], [74, -74]], 13, '#5a4438');
      box(c, -31, -62, 62, 62, 3, '#fff'); box(c, -26, -57, 52, 57, 2, '#a92c25'); stroke(c, [[-26, -57], [26, 0]], 5, '#fff'); stroke(c, [[26, -57], [-26, 0]], 5, '#fff'); box(c, -13, -108, 26, 24, 4, '#fff'); box(c, -9, -104, 18, 16, 2, '#5a2a20'); } },
    windmill: { r: 0.6, h: 210, w: 200, snd: 'whoosh', draw: function (c) { shadow(c, 5, -2, 50, 14); poly(c, [[-38, 0], [-25, -112], [25, -112], [38, 0]], '#fff3dc'); poly(c, [[8, 0], [6, -112], [25, -112], [38, 0]], 'rgba(0,0,0,.08)'); poly(c, [[-33, -108], [0, -152], [33, -108]], '#2f7fe0'); box(c, -12, -42, 24, 42, 10, '#8a5529'); glass(c, -8, -82, 16, 18); },
      live: function (c, t, a) { c.save(); c.translate(0, -116); c.rotate(t * 0.8 + a * 9); for (var i = 0; i < 4; i++) { c.rotate(Math.PI / 2); box(c, -3, -82, 6, 82, 2, '#8a5529'); box(c, 2, -80, 21, 58, 3, i % 2 ? '#ffd02e' : '#fff'); } dot(c, 0, 0, 9, '#e8443a'); c.restore(); } },
    lighthouse: { r: 0.6, h: 215, snd: 'horn', draw: function (c) { shadow(c, 5, -2, 48, 14); [[-34, 0, -29, -48, '#e8443a'], [-29, -48, -25, -92, '#fff'], [-25, -92, -21, -134, '#e8443a']].forEach(function (b) { poly(c, [[b[0], b[1]], [b[2], b[3]], [-b[2], b[3]], [-b[0], b[1]]], b[4]); }); poly(c, [[12, 0], [8, -134], [21, -134], [34, 0]], 'rgba(0,0,0,.1)'); box(c, -28, -142, 56, 10, 4, '#454b59'); box(c, -17, -170, 34, 30, 4, '#fff3b0'); poly(c, [[-24, -168], [0, -194], [24, -168]], '#e8443a'); box(c, -11, -34, 22, 34, 10, '#5a4438'); },
      live: function (c, t, a) { var k = Math.sin(t * 1.6 + a * 5); c.globalAlpha = 0.25 + 0.2 * Math.abs(k); poly(c, [[0, -156], [k * 110, -178], [k * 110, -134]], '#fff3b0'); c.globalAlpha = 1; } },
    tent: { r: 0.9, h: 175, snd: 'cheer', draw: function (c) { shadow(c, 5, -2, 92, 18); for (var i = 0; i < 6; i++) { box(c, -72 + i * 24, -66, 24.5, 66, 0, i % 2 ? '#fff' : '#e8443a'); poly(c, [[-86 + i * 28.7, -62], [-57.3 + i * 28.7, -62], [0, -134]], i % 2 ? '#fff' : '#e8443a'); dot(c, -71.6 + i * 28.7, -61, 14.3, i % 2 ? '#fff' : '#e8443a', 10); } poly(c, [[-20, 0], [0, -56], [20, 0]], '#5b2a86'); box(c, -2, -160, 4, 30, 1, '#5a4438'); poly(c, [[2, -160], [30, -151], [2, -141]], '#ffd02e'); } },
    wheel: { r: 0.9, h: 240, w: 230, snd: 'music', draw: function (c) { shadow(c, 0, 0, 70, 14); stroke(c, [[-46, 0], [0, -116], [46, 0]], 11, '#2f7fe0'); },
      live: function (c, t, a) { c.save(); c.translate(0, -116); var r = t * 0.4 + a * 6, i, x, y; c.strokeStyle = '#ff7eb6'; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 82, 0, 7); c.stroke(); c.lineWidth = 4; for (i = 0; i < 4; i++) { x = Math.cos(r + i * Math.PI / 4) * 82; y = Math.sin(r + i * Math.PI / 4) * 82; c.beginPath(); c.moveTo(-x, -y); c.lineTo(x, y); c.stroke(); } for (i = 0; i < 8; i++) { x = Math.cos(r + i * Math.PI / 4) * 82; y = Math.sin(r + i * Math.PI / 4) * 82; box(c, x - 13, y, 26, 20, 8, PAINTS[i]); box(c, x - 14, y - 5, 28, 7, 3, '#fff'); } dot(c, 0, 0, 11, '#ffd02e'); c.restore(); } },
    castle: { r: 1, h: 175, w: 190, snd: 'cheer', draw: function (c) {
      shadow(c, 5, -2, 98, 16); function top(x, y, w, n) { for (var i = 0; i < n; i++) box(c, x + i * w / (n - 0.45), y - 12, w / (n - 0.45) * 0.55, 14, 1, '#c3cad4'); }
      box(c, -56, -78, 112, 78, 2, '#aeb7c4'); top(-56, -78, 112, 6); box(c, -30, -112, 60, 60, 2, '#c3cad4'); top(-30, -112, 60, 4);
      [-88, 52].forEach(function (x) { box(c, x, -104, 36, 104, 2, '#c3cad4'); poly(c, [[x - 6, -102], [x + 18, -148], [x + 42, -102]], '#9b5de5'); box(c, x + 13, -84, 10, 20, 5, '#454b59'); });
      box(c, -2, -160, 4, 42, 1, '#5a4438'); poly(c, [[2, -160], [32, -150], [2, -140]], '#e8443a'); box(c, -8, -98, 16, 18, 8, '#454b59'); rr(c, -21, -46, 42, 62, 21); c.save(); c.clip(); c.fillStyle = '#8a5529'; c.fillRect(-21, -46, 42, 46); c.restore(); stroke(c, [[-7, -44], [-7, 0]], 2.5, '#5a3516'); stroke(c, [[7, -44], [7, 0]], 2.5, '#5a3516');
      box(c, -56, -8, 34, 8, 1, 'rgba(0,0,0,.08)'); [[-46, -30], [30, -56], [-42, -60], [36, -24]].forEach(function (b) { box(c, b[0], b[1], 13, 7, 2, 'rgba(0,0,0,.09)'); }); } },
    bakery: { r: 0.8, h: 150, snd: 'munch', draw: function (c) {
      shadow(c, 5, -2, 72, 16); box(c, -60, -104, 120, 104, 5, '#ffd9e6'); box(c, -66, -114, 132, 14, 6, '#8a5529'); for (var i = 0; i < 6; i++) { box(c, -64 + i * 21.4, -74, 21.6, 16, 0, i % 2 ? '#fff' : '#ff7eb6'); dot(c, -53.3 + i * 21.4, -58, 10.7, i % 2 ? '#fff' : '#ff7eb6', 8); }
      glass(c, -50, -46, 56, 30); [[-38, '#e2a55c'], [-22, '#ff7eb6'], [-6, '#e2a55c']].forEach(function (b) { dot(c, b[0], -21, 7, b[1], 5); }); box(c, 18, -46, 28, 46, 4, '#9b5de5'); dot(c, 40, -22, 2.5, '#ffd02e');
      poly(c, [[-17, -118], [17, -118], [12, -98], [-12, -98]], '#e2a55c'); [[-9, -122, 11], [9, -122, 11], [0, -132, 11]].forEach(function (b) { dot(c, b[0], b[1], b[2], '#fff'); }); dot(c, 0, -143, 5.5, '#e8443a'); } },
    tree: { r: 0.5, h: 130, snd: 'rustle', draw: function (c) { shadow(c, 6, -2, 46, 14); box(c, -8, -44, 16, 44, 5, '#8a5529'); blob(c, CROWN, '#3f9a3c', '#6cc24f'); } },
    pine: { r: 0.5, h: 150, snd: 'rustle', draw: function (c, th) { shadow(c, 5, -2, 38, 12); box(c, -7, -26, 14, 26, 3, '#7b4a2a'); [[-20, 44], [-56, 36], [-90, 27]].forEach(function (l, i) { poly(c, [[-l[1], l[0]], [0, l[0] - 58], [l[1], l[0]]], ['#1f7a4d', '#26905a', '#30a869'][i]); poly(c, [[-l[1] * 0.42, l[0] - 34], [0, l[0] - 58], [l[1] * 0.42, l[0] - 34], [0, l[0] - 28]], th === 'snow' ? '#fff' : 'rgba(255,255,255,.22)'); }); } },
    apple: { r: 0.5, h: 130, snd: 'crunch', draw: function (c) { shadow(c, 6, -2, 46, 14); box(c, -8, -44, 16, 44, 5, '#8a5529'); blob(c, CROWN, '#5aa836', '#8fd152'); [[-28, -54], [4, -46], [30, -62], [-10, -80], [16, -92], [-30, -76]].forEach(function (p) { dot(c, p[0], p[1], 7.5, '#e8443a'); dot(c, p[0] - 2, p[1] - 3, 2.4, '#ffb3ac'); }); } },
    flowers: { r: 0.4, h: 60, snd: 'sparkle', draw: function (c) { [[-24, -20, '#ff7eb6'], [0, -36, '#ffd02e'], [24, -22, '#9b5de5'], [-9, -10, '#fff'], [14, -7, '#e8443a']].forEach(function (f) { stroke(c, [[f[0], f[1]], [f[0] * 0.7, 0]], 4, '#3f9a3c'); for (var i = 0; i < 5; i++) dot(c, f[0] + Math.cos(i * 1.257) * 8, f[1] + Math.sin(i * 1.257) * 8, 6, f[2]); dot(c, f[0], f[1], 5, f[2] === '#ffd02e' ? '#f59a1c' : '#ffd02e'); }); } },
    mushroom: { r: 0.4, h: 70, snd: 'boing', draw: function (c) { [[-15, 1], [21, 0.65]].forEach(function (m) { c.save(); c.translate(m[0], 0); c.scale(m[1], m[1]); shadow(c, 2, -1, 22, 7); box(c, -10, -32, 20, 32, 8, '#fff3dc'); c.beginPath(); c.arc(0, -28, 30, Math.PI, 0); c.quadraticCurveTo(0, -16, -30, -28); c.fillStyle = '#e8443a'; c.fill(); dot(c, -13, -40, 6, '#fff'); dot(c, 8, -46, 7, '#fff'); dot(c, 19, -34, 4, '#fff'); c.restore(); }); } },
    rocks: { r: 0.5, h: 60, snd: 'knock', draw: function (c) { shadow(c, 4, -2, 46, 12); [[[-42, 0], [-38, -28], [-16, -42], [8, -30], [12, 0]], [[0, 0], [6, -22], [26, -28], [42, -14], [44, 0]]].forEach(function (p) { poly(c, p, '#98a1ae'); poly(c, [p[1], p[2], p[3], [p[2][0], p[2][1] + 16]], '#c3cad4'); }); } },
    boat: { r: 0.7, h: 130, water: true, snd: 'horn', draw: function (c) { dot(c, 0, 0, 62, 'rgba(255,255,255,.35)', 12); stroke(c, [[0, -28], [0, -118]], 6, '#8a5529'); poly(c, [[5, -116], [5, -38], [50, -38]], '#fff'); poly(c, [[-5, -106], [-5, -38], [-36, -38]], '#ffd02e'); c.beginPath(); c.moveTo(-54, -32); c.lineTo(54, -32); c.quadraticCurveTo(44, 2, 26, 2); c.lineTo(-28, 2); c.quadraticCurveTo(-46, 0, -54, -32); c.fillStyle = '#e8443a'; c.fill(); box(c, -54, -34, 108, 8, 3, '#fff'); } },
    balloon: { r: 0.6, h: 200, fly: true, snd: 'whoosh', draw: function (c) { stroke(c, [[-26, -96], [-13, -38]], 3, '#8a5529'); stroke(c, [[26, -96], [13, -38]], 3, '#8a5529'); [['#e8443a', 52], ['#ffd02e', 35], ['#2f7fe0', 15]].forEach(function (b) { c.beginPath(); c.moveTo(-b[1] * 0.46, -86); c.bezierCurveTo(-b[1] * 1.5, -140, -b[1] * 0.9, -192, 0, -192); c.bezierCurveTo(b[1] * 0.9, -192, b[1] * 1.5, -140, b[1] * 0.46, -86); c.closePath(); c.fillStyle = b[0]; c.fill(); }); box(c, -17, -40, 34, 28, 6, '#b9722d'); box(c, -19, -43, 38, 8, 4, '#8a5529'); } },
    girl: { r: 0.35, h: 95, pal: true, snd: 'giggle', draw: function (c) { person(c, '#ff7eb6', '#7a4b9d', '#8a5a3a', '#2a1c16', true); } },
    boy: { r: 0.35, h: 95, pal: true, snd: 'giggle', draw: function (c) { person(c, '#2f7fe0', '#454b59', '#ffd9b8', '#c9752d', false); } },
    cow: { r: 0.5, h: 95, pal: true, snd: 'moo', draw: function (c) { shadow(c, 0, 0, 42, 10); legs(c, '#f0e6dc', [-26, -12, 10, 24]); box(c, -38, -60, 72, 44, 19, '#fff'); dot(c, -18, -46, 12, '#3b3230', 10); dot(c, 8, -32, 10, '#3b3230', 7); poly(c, [[24, -84], [30, -96], [36, -82]], '#f3dca6'); poly(c, [[44, -82], [50, -96], [54, -84]], '#f3dca6'); dot(c, 20, -74, 8, '#3b3230', 5); dot(c, 59, -74, 8, '#3b3230', 5); box(c, 22, -86, 35, 40, 14, '#fff'); dot(c, 40, -52, 17, '#ffb9c0', 11); dot(c, 34, -52, 2.4, '#a55'); dot(c, 46, -52, 2.4, '#a55'); dot(c, 32, -70, 3, '#222'); dot(c, 47, -70, 3, '#222'); } },
    sheep: { r: 0.45, h: 80, pal: true, snd: 'baa', draw: function (c) { shadow(c, 0, 0, 34, 9); legs(c, '#4a4048', [-16, -4, 10, 20]); [[-22, -34, 16], [-8, -48, 17], [10, -48, 17], [22, -34, 15], [0, -30, 20]].forEach(function (p) { dot(c, p[0], p[1], p[2], '#fff'); }); dot(c, -8, -30, 12, 'rgba(0,0,0,.04)'); dot(c, 15, -50, 8, '#4a4048', 5); dot(c, 45, -50, 8, '#4a4048', 5); dot(c, 30, -45, 14, '#4a4048', 17); dot(c, 30, -60, 12, '#fff', 8); dot(c, 25, -46, 3, '#fff'); dot(c, 35, -46, 3, '#fff'); dot(c, 25.5, -46, 1.6, '#111'); dot(c, 35.5, -46, 1.6, '#111'); } },
    pig: { r: 0.45, h: 75, pal: true, snd: 'oink', draw: function (c) { shadow(c, 0, 0, 36, 9); legs(c, '#f08fa8', [-20, -8, 10, 20]); c.strokeStyle = '#f08fa8'; c.lineWidth = 4; c.beginPath(); c.arc(-37, -40, 6, 0, 5); c.stroke(); dot(c, -4, -34, 32, '#ffb0c3', 23); poly(c, [[12, -54], [15, -70], [26, -60]], '#f08fa8'); poly(c, [[36, -60], [46, -70], [47, -54]], '#f08fa8'); dot(c, 29, -43, 20, '#ffb0c3', 18); dot(c, 31, -37, 9.5, '#f08fa8', 7.5); dot(c, 28, -37, 2, '#a54a62'); dot(c, 34, -37, 2, '#a54a62'); dot(c, 21, -49, 2.7, '#222'); dot(c, 38, -49, 2.7, '#222'); } },
    duck: { r: 0.35, h: 65, pal: true, any: true, snd: 'quack', draw: function (c) { shadow(c, 0, 0, 27, 7); dot(c, -4, -20, 28, '#ffd83d', 19); poly(c, [[-26, -26], [-40, -39], [-17, -36]], '#ffd83d'); dot(c, -8, -20, 14, '#f3bd18', 9); dot(c, 15, -43, 15, '#ffd83d'); poly(c, [[26, -47], [43, -40], [26, -36]], '#f5821f'); dot(c, 19, -47, 2.7, '#222'); } },
    dog: { r: 0.4, h: 75, pal: true, snd: 'woof', draw: function (c) { shadow(c, 0, 0, 32, 8); stroke(c, [[-25, -36], [-37, -53]], 7, '#b9722d'); legs(c, '#d99a55', [-19, -8, 9, 18]); box(c, -29, -46, 54, 30, 14, '#d99a55'); dot(c, 22, -54, 17, '#d99a55'); dot(c, 34, -48, 10, '#fbe6c8', 8); dot(c, 41, -52, 4.3, '#2a2320'); dot(c, 11, -52, 7, '#8a5529', 13); dot(c, 26, -58, 2.8, '#222'); box(c, 8, -40, 22, 6, 3, '#e8443a'); } },
    giraffe: { r: 0.45, h: 160, pal: true, snd: 'munch', draw: function (c) { shadow(c, 0, 0, 34, 9); [-22, -10, 9, 19].forEach(function (x) { box(c, x - 4.5, -44, 9, 44, 4, '#f3bd3c'); box(c, x - 4.5, -7, 9, 7, 3, '#7b4a2a'); }); box(c, -28, -70, 54, 34, 15, '#ffcf4a'); poly(c, [[6, -60], [25, -52], [33, -128], [19, -128]], '#ffcf4a'); [[-16, -56, 6], [-2, -48, 6], [-4, -62, 4], [17, -72, 5], [24, -90, 5], [25, -109, 4.5], [10, -52, 5]].forEach(function (p) { dot(c, p[0], p[1], p[2], '#b9722d'); }); box(c, 20, -150, 3.5, 14, 1, '#b9722d'); box(c, 29, -150, 3.5, 14, 1, '#b9722d'); dot(c, 22, -150, 4, '#7b4a2a'); dot(c, 31, -150, 4, '#7b4a2a'); box(c, 15, -142, 36, 22, 10, '#ffcf4a'); dot(c, 46, -129, 8, '#ffe7ab', 7); dot(c, 30, -134, 3, '#222'); } }
  };

  // ---- landscapes -------------------------------------------------------------
  // Water is a list of thick curved lines, so "is this wet?" is just a distance check.
  var THEMES = {
    meadow: { a: '#a6d64e', b: '#8fc741', tuft: '#7db536', rim: '#f0e08a', sea: '#3d8fc4', deep: '#3380b5',
      water: [{ w: 1.7, p: [[7, -3], [9.5, 3], [8.6, 9], [12, 14], [18, 17.5], [24, 19.5], [29, 23.5], [36, 25], [47, 27.5]] }, { w: 1.4, p: [[-3, 14], [2, 12], [6, 9], [9, 7]] }] },
    snow: { a: '#f4f9ff', b: '#e3eefa', tuft: '#d2e2f3', rim: '#ffffff', sea: '#a5dcf2', deep: '#8ccfeb',
      water: [{ w: 3.1, p: [[31, 23], [35, 22], [38, 24.5]] }, { w: 1.3, p: [[-3, 7], [4, 8.5], [8, 13], [7.5, 20], [11, 25], [10, 34]] }] },
    beach: { a: '#f8e0a0', b: '#f2d48a', tuft: '#e5c274', rim: '#fff4cf', sea: '#2fc0cf', deep: '#1fa9bd',
      water: [{ w: 5.2, p: [[-4, 30], [6, 29], [15, 31], [25, 30], [35, 31.5], [48, 29]] }, { w: 2, p: [[4, 5], [7, 6.5], [6.5, 9.5]] }] }
  };
  Object.keys(THEMES).forEach(function (k) {
    THEMES[k].water.forEach(function (r) {
      var P = r.p, s = [];
      for (var i = 0; i < P.length - 1; i++) {
        var a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
        for (var j = 0; j < 14; j++) { var t = j / 14, f = function (n) { return 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); }; s.push([f(0), f(1)]); }
      }
      s.push(P[P.length - 1]); r.s = s;
    });
  });
  function wet(theme, x, y, pad) {
    return THEMES[theme].water.some(function (r) { return r.s.some(function (p) { return Math.hypot(p[0] - x, p[1] - y) < r.w + (pad || 0); }); });
  }
  function terrain(c, theme) {
    var t = THEMES[theme], i, seed = 5;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    c.fillStyle = t.a; c.fillRect(-1, -1, T.W + 2, T.H + 2);
    for (i = 0; i < 60; i++) { var x = rnd() * T.W, y = rnd() * T.H, r = 1.5 + rnd() * 3.5, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, t.b); g.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = 0.6; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    c.globalAlpha = 1;
    for (i = 0; i < 260; i++) {
      x = rnd() * T.W; y = rnd() * T.H; c.strokeStyle = t.tuft; c.lineWidth = 0.05; c.lineCap = 'round';
      if (theme === 'meadow' && i % 6 === 0) { dot(c, x, y, 0.07, ['#fff', '#ffe14d', '#ffb3d1'][i % 3]); dot(c, x + 0.2, y + 0.1, 0.06, '#fff'); }
      else if (theme === 'beach' && i % 9 === 0) dot(c, x, y, 0.1, ['#ffb59e', '#fff', '#e2a55c'][i % 3], 0.07);
      else if (theme === 'meadow') { c.beginPath(); c.moveTo(x - 0.12, y - 0.16); c.lineTo(x, y); c.lineTo(x + 0.12, y - 0.16); c.stroke(); }
      else { c.beginPath(); c.arc(x, y, 0.25, 3.6, 5.8); c.stroke(); }
    }
    c.lineCap = c.lineJoin = 'round';
    [[0.36, t.rim], [0, t.sea], [-0.55, t.deep]].forEach(function (l) { t.water.forEach(function (r) { stroke(c, r.s, Math.max(0.2, (r.w + l[0]) * 2), l[1]); }); });
    for (i = 0; i < 170; i++) { x = rnd() * T.W; y = rnd() * T.H; if (wet(theme, x, y, -0.5)) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.05; c.beginPath(); c.moveTo(x - 0.3, y); c.quadraticCurveTo(x - 0.15, y - 0.12, x, y); c.quadraticCurveTo(x + 0.15, y + 0.12, x + 0.3, y); c.stroke(); } }
    c.lineCap = 'butt';
  }

  // A square picture of anything in the toy box.
  function icon(c, S, k, col, th) {
    c.save(); c.translate(S / 2, S / 2);
    if (T.KINDS[k]) {
      var p = { k: k, x: 0, y: 0, h: k === 'curve' || k === 'bend' ? 7 : 0, side: 1 }, g = T.geo(p), x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      g.paths.forEach(function (q) { q.pts.forEach(function (a) { x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); }); });
      var z = S / ({ station: 3.7, crossing: 4.9, tunnel: 3.6, wash: 3.6, short: 2.5, bend: 2.9, curve: 4.9, turntable: 4.9, 'switch': 4, shed: 3.4, grand: 3.3, halt: 3.3, police: 3.3, fire: 3.3, crane: 3.4, drawbridge: 4.1, hill: 6.3 }[k] || 3.7), m = T.at(g.paths[0], g.paths[0].len / 2), up = STANDS[k];
      if (up) p.side = -1;
      c.scale(z, z); c.translate(-(x0 + x1) / 2, -(y0 + y1) / 2 - (k === 'station' || k === 'crane' ? 0.6 : 0) + (k === 'switch' ? 0.7 : 0) + (up ? 0.15 + up.h / 200 : 0));
      c.save(); c.translate(m[0], m[1]); c.scale(0.01, 0.01); under(c, p, th); c.restore();
      track(c, p, null, th); if (k !== 'hill') joints(c, p);
      stand(c, p, 0.3, false, th);
      if (k === 'switch') { points(c, p, 0); slider(c, p, 0, 0); }
      if (k === 'turntable') { var kn = dial(p, Math.PI / 4); knob(c, kn[0], kn[1], 0.5, 0); }
      c.translate(m[0], m[1]); c.scale(0.01, 0.01); if (k === 'turntable') deck(c, 0); if (k === 'drawbridge') { leaves(c, 150, 0.6, 0); } if (k === 'crane') boom(c, 1, 0.55, 1, '#2f7fe0'); over(c, p, 0.3, false, th);
    } else if (ITEMS[k]) { var it = ITEMS[k], f = S * 0.86 / Math.max(it.h, it.w || 0, 95); c.translate(0, it.h * f / 2); c.scale(f, f); it.draw(c, th); if (it.live) it.live(c, 0.4, 0); }
    else { var d = def(k), tall = { oldie: 170, tram: 166, saddle: 142, 'double': 150, goat: 138, plum: 136, heron: 136 }[k] || 128, e = S * 0.88 / Math.max(d.len, tall, 145); c.translate(0, Math.max(S * 0.3, tall * e / 2)); c.scale(e, e); side(c, k, col || d.col, 0.4); }
    c.restore();
  }
  root.Art = { shade: shade, rr: rr, box: box, dot: dot, poly: poly, stroke: stroke, ENGINES: ENGINES, WAGONS: WAGONS, PAINTS: PAINTS, def: def, side: side, top: top,
    shadow: shadow, legs: legs, face: face, person: person, glass: glass,
    twinkle: function (c, x, y, r) { c.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, q = i % 2 ? r * 0.28 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.closePath(); c.fillStyle = '#fff'; c.fill(); }, // a twinkle
    METALS: METALS, logo: logo, steam: steam, name: name(), track: track, overpass: overpass, joints: joints, points: points, slider: slider, knob: knob, dial: dial, wayOut: wayOut, PORT: PORT, BESIDE: BESIDE, under: under, over: over, deck: deck, crate: crate, boom: boom, leaves: leaves, skiff: skiff, raise: raise, PEOPLE: PEOPLE, STANDS: STANDS, stand: stand, standAt: standAt, ITEMS: ITEMS, THEMES: THEMES, wet: wet, terrain: terrain, icon: icon };
})(this);
