/* About page clients and collaborators (linked from the About page footer): the tiles are there from the start, but each logo pops into its tile on its own, at a random moment and in a new random order every time, through a quick bad signal (the site's tape, js/image-effects.js).
   It plays when the grid scrolls into view, and again after it has gone back below the screen. With reduced motion the logos are simply there */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  var SPREAD = 1600;   /* ms over which all the logos arrive */
  var FIRST = 150;     /* ms before the first one */
  var TAPE = 260;      /* ms of bad signal as each comes in */
  function init() {
    var list = document.querySelector('.client_list_wrapper');
    if (!list) return;
    var logos = [].slice.call(list.querySelectorAll('.client_list_logo'));
    if (!logos.length) return;
    var css = document.createElement('style');
    css.textContent = '.nt-clients-wait .client_list_logo{opacity:0!important;transition:none!important}' +
      '.nt-clients-wait .client_list_logo.nt-logo-in{opacity:1!important}';
    document.head.appendChild(css);
    list.classList.add('nt-clients-wait');
    var timers = [];
    function hide() {
      timers.forEach(clearTimeout); timers = [];
      logos.forEach(function (l) { l.classList.remove('nt-logo-in'); });
    }
    function play() {
      hide();
      /* a fresh random order, with uneven gaps so it never reads as a sweep */
      var order = logos.slice();
      for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
      var at = FIRST, step = SPREAD / order.length;
      order.forEach(function (l) {
        at += step * (.3 + Math.random() * 1.4);
        timers.push(setTimeout(function () {
          l.classList.add('nt-logo-in');
          if (window.__ntTape) window.__ntTape(l, { ms: TAPE, settle: true, gain: .8 });
        }, at));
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
