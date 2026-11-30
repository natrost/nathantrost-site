/* About page clients and collaborators (linked from the About page footer): the tiles start empty, then one at a time, at random moments and in a new random order every time, a tile's border draws itself in as one line, clockwise from its top left corner (like the capabilities cards), and its logo pops in through a quick bad signal (the site's tape, js/image-effects.js).
   The logos drop their white backgrounds with a darken blend; the tape's layer gets the same blend, so no white box shows while a logo comes in.
   It plays when the grid scrolls into view, and again after it has gone back below the screen. With reduced motion the tiles and logos are simply there */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  var SPREAD = 1600;   /* ms over which all the tiles arrive */
  var FIRST = 150;     /* ms before the first one */
  var TRACE = 520;     /* ms a tile's border takes to draw all the way round */
  var LOGO_AT = 220;   /* ms into the border's draw that its logo comes in */
  var TAPE = 260;      /* ms of bad signal as each logo comes in */
  var LINE = 'rgb(228, 225, 211)';
  function init() {
    var list = document.querySelector('.client_list_wrapper');
    if (!list) return;
    var tiles = [].slice.call(list.querySelectorAll('.client_list_logo_wrapper')).map(function (t) {
      return { el: t, box: t.querySelector('.interaction_wrap') || t, logo: t.querySelector('.client_list_logo') };
    }).filter(function (t) { return t.logo; });
    if (!tiles.length) return;
    /* the real border is kept (so nothing moves) but made clear; a line in the same colour, drawn as four layers of one background (top, right, bottom, left), stands in for it */
    var g = 'linear-gradient(' + LINE + ',' + LINE + ')';
    var css = document.createElement('style');
    css.textContent =
      '.nt-clients-wait .client_list_logo_wrapper{position:relative}' +
      '.nt-clients-wait .interaction_wrap{border-color:transparent!important}' +
      '.nt-clients-wait .client_list_logo_wrapper::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:' + [g, g, g, g].join(',') + ';background-repeat:no-repeat;background-position:left top,right top,right bottom,left bottom;background-size:0% 1px,1px 0%,0% 1px,1px 0%}' +
      '.nt-clients-wait .client_list_logo_wrapper.nt-tile-in::before{background-size:100% 1px,1px 100%,100% 1px,1px 100%}' +
      '.nt-clients-wait .client_list_logo{opacity:0!important;transition:none!important}' +
      '.nt-clients-wait .client_list_logo.nt-logo-in{opacity:1!important}';
    document.head.appendChild(css);
    list.classList.add('nt-clients-wait');
    var timers = [];
    function hide() {
      timers.forEach(clearTimeout); timers = [];
      tiles.forEach(function (t) {
        if (t.anim) { t.anim.cancel(); t.anim = null; }
        t.el.classList.remove('nt-tile-in'); t.logo.classList.remove('nt-logo-in');
      });
    }
    /* one line round the tile: each side's share of the time matches its share of the perimeter, so it keeps one speed round the corners */
    function trace(t) {
      t.el.classList.add('nt-tile-in');
      if (!t.el.animate) return;
      var w = t.el.offsetWidth, h = t.el.offsetHeight, p = 2 * (w + h);
      try {
        t.anim = t.el.animate([
          { backgroundSize: '0% 1px, 1px 0%, 0% 1px, 1px 0%', offset: 0 },
          { backgroundSize: '100% 1px, 1px 0%, 0% 1px, 1px 0%', offset: w / p },
          { backgroundSize: '100% 1px, 1px 100%, 0% 1px, 1px 0%', offset: (w + h) / p },
          { backgroundSize: '100% 1px, 1px 100%, 100% 1px, 1px 0%', offset: (w + h + w) / p },
          { backgroundSize: '100% 1px, 1px 100%, 100% 1px, 1px 100%', offset: 1 }
        ], { duration: TRACE, easing: 'cubic-bezier(.45, 0, .55, 1)', pseudoElement: '::before' });
      } catch (e) {}
    }
    function logoIn(t) {
      t.logo.classList.add('nt-logo-in');
      if (!window.__ntTape || !t.logo.complete || !t.logo.naturalWidth) return;
      var before = document.body.lastElementChild;
      window.__ntTape(t.logo, { ms: TAPE, settle: true, gain: .8 });
      /* the tape draws on a layer of its own over the page, which the logo's darken blend doesn't reach: give it the same blend and grey */
      var c = document.body.lastElementChild;
      if (c && c !== before && c.tagName === 'CANVAS') { c.style.mixBlendMode = 'darken'; c.style.filter = getComputedStyle(t.logo).filter; }
    }
    function play() {
      hide();
      /* a fresh random order, with uneven gaps so it never reads as a sweep */
      var order = tiles.slice();
      for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = order[i]; order[i] = order[j]; order[j] = x; }
      var at = FIRST, step = SPREAD / order.length;
      order.forEach(function (t) {
        at += step * (.3 + Math.random() * 1.4);
        timers.push(setTimeout(function () { trace(t); }, at));
        timers.push(setTimeout(function () { logoIn(t); }, at + LOGO_AT));
      });
    }
    var shown = false;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !shown) { shown = true; play(); }
        /* reset once the grid is fully back below the screen, so it plays again next time */
        else if (!e.isIntersecting && shown && e.boundingClientRect.top >= (e.rootBounds ? e.rootBounds.bottom : innerHeight)) { shown = false; hide(); }
      });
    }, { rootMargin: '0px 0px -15% 0px' }).observe(list);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
