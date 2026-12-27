/* Gold and silver paint, and how people get it. This is the only file that decides whether they pay for it.
   mode: 'off'    no gold or silver paint, and nothing about it anywhere
         'all'    gold and silver paint for everyone, free
         'trial'  a "Support" page in Settings with a PRETEND payment, for trying the idea out. No money is ever taken.
         'amazon' the same page with a real purchase, through Amazon's own purchase system (see amazon/)
   build.sh sets the mode for the trial and Amazon builds.
   Answers come back later, through window.onShop(what, value) in game.js. */
(function (root) {
  'use strict';
  var mode = root.TINY_SHOP || 'off', store = root.TinyStore;
  function say(what, value, wait) { setTimeout(function () { root.onShop(what, value || ''); }, wait || 0); }
  root.Shop = {
    mode: mode,
    sells: mode === 'trial' || mode === 'amazon',
    paints: ['#e2b02a', '#bcc7d4'], // gold, silver
    owned: function () { return !!store && store.owned(); }, // Amazon only: the trial keeps its own note in the save
    load: function () { if (mode === 'trial') say('price', '£1.99'); else if (store) store.load(); else say('noprice'); },
    buy: function () { if (mode === 'trial') say('owned', '', 1200); else if (store) store.buy(); else say('unavailable'); }
  };
})(this);
