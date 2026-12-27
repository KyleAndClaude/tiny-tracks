/* Gold and silver paint, and how people get it. This is the only file that decides whether they pay for it.
   mode: 'off'   no gold or silver paint, and nothing about it anywhere
         'all'   gold and silver paint for everyone, free
         'trial' a "Support" page in Settings with a PRETEND payment, for trying the idea out. No money is ever taken.
   build.sh sets the mode for a trial build. A real shop would replace `buy` with a call to the store's own purchase system. */
(function (root) {
  'use strict';
  root.Shop = {
    mode: root.TINY_SHOP || 'off',
    price: '£1.99',
    paints: ['#e2b02a', '#bcc7d4'], // gold, silver
    buy: function (done) { setTimeout(done, 1200); } // pretend: always works, after a short wait
  };
})(this);
