/* Project pages: draggable marquee carousel (replaces Splide). It also turns plain image grids named in GRIDS into the same carousel (the In the Stands Shop shirt designs and product shots) */
(function () {
  if (location.pathname.indexOf('/work/') !== 0) return;
  var SECONDS_PER_SLIDE = 25; /* lower = faster */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var slice = function (l) { return Array.prototype.slice.call(l); };

  /* the row stretches like the Archive wall's elastic sheet, side to side only: slides near the pointer move with the drag or throw,
     ones further off trail a little and ease back into line, softer than the wall. While it moves fast the slides tip away
     from the way they travel and the row blurs a touch, as the wall does. The auto drift is left out, so a resting carousel stays
     flat, sharp and evenly spaced. The offset and tip go on each slide's inner element (translate and rotate) and the slide
     itself holds the perspective, so the slide's own transforms and the intro's rise are untouched */
  /* a wide, gentle falloff and a critically damped spring, so neighbouring slides differ only a little and the row eases back as one
     instead of stopping slide by slide; the stretch also eases off as it nears its limit rather than hitting a hard stop */
  var ELASTIC_R = 650, ELASTIC_LAG = 0.17, ELASTIC_K = 0.0002, ELASTIC_C = 0.028, ELASTIC_MAX = 32;
  var TILT = 7, TILT_MAX = 14, TILT_DEPTH = 700;           /* degrees per px/ms of speed, the most it tips, perspective px: stronger than the wall, as wide flat slides barely show a small tip */
  var BLUR_FROM = 0.8, BLUR_AT = 2.4, BLUR_MAX = 1.3;       /* the blur starts at this speed (px/ms), is full by this one, and is this many px (lower than the wall, as rows are dragged slower) */
  function elasticRow(root, list) {
    var items = [], px = null, gv = 0, blurNow = '';
    function collect() {
      items = Array.prototype.slice.call(list.children).map(function (s) {
        var old = items.filter(function (i) { return i.s === s; })[0];
        s.style.perspective = TILT_DEPTH + 'px';
        return { s: s, el: s.firstElementChild || s, c: s.offsetLeft + s.offsetWidth / 2, o: old ? old.o : 0, v: old ? old.v : 0 };
      });
    }
    function aim(e) { px = e.clientX; }
    root.addEventListener('pointermove', aim);
    root.addEventListener('pointerdown', aim);
    window.addEventListener('pointermove', function (e) { if (root.classList.contains('is-dragging')) aim(e); });
    return {
      measure: collect,
      /* the row loops by jumping half its length, which swaps every slide for its copy: the copies take over the offsets so nothing pops */
      swap: function () {
        var h = items.length / 2;
        for (var i = 0; i < h; i++) { var a = items[i], b = items[i + h], o = a.o, v = a.v; a.o = b.o; a.v = b.v; b.o = o; b.v = v; }
      },
      /* moved: how far the drag or throw (not the drift) shifted the row this frame; x: the row's offset; ms: frame time.
         Returns whether anything is still settling */
      step: function (moved, x, ms) {
        if (!items.length) collect();
        ms = Math.max(ms, 1);
        gv += (Math.max(-6, Math.min(6, moved / ms)) - gv) * (1 - Math.exp(-ms / 60));
        if (Math.abs(gv) < 0.005) gv = 0;
        var f = Math.max(0, Math.min(1, (Math.abs(gv) - BLUR_FROM) / (BLUR_AT - BLUR_FROM))), bl = BLUR_MAX * f * f * (3 - 2 * f);
        var b = bl > 0.05 ? 'blur(' + bl.toFixed(1) + 'px)' : '';
        if (b !== blurNow) { blurNow = b; list.style.filter = b; }
        var left = root.getBoundingClientRect().left, p = px === null ? left + root.clientWidth / 2 : px, n = Math.max(1, Math.ceil(ms / 16)), h = ms / n, rest = 0;
        items.forEach(function (it) {
          var d = left + x + it.c - p, w = ELASTIC_LAG * (1 - Math.exp(-d * d / (2 * ELASTIC_R * ELASTIC_R)));
          var push = -moved * w;
          if (push * it.o > 0) push *= Math.max(0, 1 - Math.abs(it.o) / ELASTIC_MAX);
          it.o += push;
          for (var i = 0; i < n; i++) { it.v += (-ELASTIC_K * it.o - ELASTIC_C * it.v) * h; it.o += it.v * h; }
          if (it.o > ELASTIC_MAX) { it.o = ELASTIC_MAX; it.v = 0; } else if (it.o < -ELASTIC_MAX) { it.o = -ELASTIC_MAX; it.v = 0; }
          if (Math.abs(it.o) < 0.05 && Math.abs(it.v) < 0.001) { it.o = 0; it.v = 0; }
          rest = Math.max(rest, Math.abs(it.o));
          var t = it.o ? it.o.toFixed(2) + 'px 0' : '';
          if (it.t !== t) { it.t = t; it.el.style.translate = t; }
          var rv = gv + it.v, deg = Math.min(TILT_MAX, Math.abs(rv) * TILT), r = deg > 0.02 ? '0 ' + (rv > 0 ? 1 : -1) + ' 0 ' + deg.toFixed(2) + 'deg' : '';
          if (it.r !== r) { it.r = r; it.el.style.rotate = r; }
        });
        return rest > 0.05 || gv !== 0;
      }
    };
  }
  /* grids of images that become carousels: per = how many across (phone count after the slash), dir = 1 runs it the other way */
  var GRIDS = [
    { sel: '.div-block-125', per: 4, phone: 2, dir: -1 },
    { sel: '.image_wrapper.shirts', per: 4, phone: 2, dir: 1 }
  ];
  GRIDS.forEach(function (g) {
    slice(document.querySelectorAll(g.sel)).forEach(function (grid) {
      var imgs = slice(grid.querySelectorAll('img'));
      if (imgs.length < 2) return;
      var root = document.createElement('div'), track = document.createElement('div'), list = document.createElement('div');
      root.className = 'splide nt-pm-grid'; track.className = 'splide__track'; list.className = 'splide__list';
      root.dataset.per = g.per; root.dataset.phone = g.phone; root.dataset.dir = g.dir;
      imgs.forEach(function (img) {
        var slide = document.createElement('div');
        slide.className = 'splide__slide';
        img.classList.add('splide_image');
        slide.appendChild(img);
        list.appendChild(slide);
      });
      track.appendChild(list); root.appendChild(track);
      grid.parentNode.replaceChild(root, grid);
    });
  });


  /* depth: each picture sits at its own distance, in a repeating pattern, so most are near full size and a few are pushed back. A
     farther picture is smaller, a little blurred and a little faded, drawn behind the nearer ones, and the gaps around it close up
     partway so the row does not look gappy. The pointer brings a picture forward and sharp (css/site.css). Copies get the same
     distance as the picture they copy, so the loop is seamless. With reduced motion the row stays flat.
     DEPTHS: each picture's size (1 is full size); BLUR_PER: px of blur for each step back on a picture 360px wide, less on smaller ones (a picture at 0.7 gets 0.3 of this);
     FADE: how much a picture fades for each step back; TIGHTEN: how much of the space a smaller picture frees up is closed (0 to 1) */
  var DEPTHS = [1, 0.74, 0.93, 0.83, 1, 0.68, 0.9], BLUR_PER = 9, FADE = 0.5, TIGHTEN = 0.6;
  function setDepth(s, i) {
    var d = DEPTHS[i % DEPTHS.length], back = 1 - d;
    s.classList.add('nt-depth');
    s.style.setProperty('--nt-s', d);
    s.style.setProperty('--nt-o', (1 - back * FADE).toFixed(2));
    s.style.setProperty('--nt-z', Math.round(d * 100));
  }
  /* close the gaps around the smaller pictures and size the blur to the picture: run before the row is measured, as it changes where the slides sit */
  function tighten(list) {
    Array.prototype.forEach.call(list.children, function (s) {
      if (!s.classList.contains('nt-depth')) return;
      s.style.marginLeft = s.style.marginRight = '';
      var back = 1 - parseFloat(s.style.getPropertyValue('--nt-s')), pull = s.offsetWidth * back / 2 * TIGHTEN;
      s.style.setProperty('--nt-b', (back * BLUR_PER * s.offsetWidth / 360).toFixed(2) + 'px');
      if (pull > 0.5) s.style.marginLeft = s.style.marginRight = (-pull).toFixed(1) + 'px';
    });
  }

  slice(document.querySelectorAll('.splide')).forEach(function (root) {
    var list = root.querySelector('.splide__list');
    if (!list) return;
    var originals = slice(list.children);
    if (!originals.length) return;

    function makeClone(s) {
      var c = s.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      if (c.tagName === 'A') c.setAttribute('tabindex', '-1');
      slice(c.querySelectorAll('a')).forEach(function (a) { a.setAttribute('tabindex', '-1'); });
      return c;
    }
    /* make sure one set is wide enough to fill the row */
    while (list.children.length < 6) originals.forEach(function (s) { list.appendChild(makeClone(s)); });
    var base = slice(list.children);
    base.forEach(function (s, i) { if (i % 2 === 0) s.classList.add('marquee-low'); if (!reduce) setDepth(s, i); });
    base.forEach(function (s) { list.appendChild(makeClone(s)); });
    slice(list.querySelectorAll('img, a')).forEach(function (el) { el.setAttribute('draggable', 'false'); });
    root.classList.add('nt-pm');
    /* tell the browser how wide each slide shows, so it downloads a sharp enough picture */
    var per0 = +root.dataset.per || 4, ph0 = +root.dataset.phone || 2;
    slice(list.querySelectorAll('img[srcset]')).forEach(function (img) { img.sizes = '(max-width: 640px) ' + Math.round(100 / ph0) + 'vw, ' + Math.round(100 / per0) + 'vw'; });

    var count = base.length, dir = +root.dataset.dir || -1;
    var x = 0, half = 0, speed = 0, momentum = 0;
    var dragging = false, moved = false, startX = 0, lastX = 0, lastT = 0, vel = 0;
    var sheet = reduce ? null : elasticRow(root, list), shift = 0, springing = false;

    function measure() {
      /* same size as the homepage carousels: a quarter of the row, half on phones */
      var per = window.innerWidth <= 640 ? (+root.dataset.phone || 2) : (+root.dataset.per || 4);
      root.style.setProperty('--nt-slide', (root.clientWidth / per) + 'px');
      if (!reduce) tighten(list);
      half = list.scrollWidth / 2;
      speed = (half / count) / SECONDS_PER_SLIDE;
      if (sheet) sheet.measure();
    }
    function wrap(v) {
      if (!half) return v;
      v = v % half;
      if (v > 0) v -= half;
      return v;
    }
    measure();
    window.addEventListener('resize', measure);

    var prev = performance.now();
    function tick(now) {
      var dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      if (!dragging) {
        if (Math.abs(momentum) > 1) {
          x += momentum * dt; shift += momentum * dt;
          momentum *= Math.pow(0.05, dt);
        } else {
          momentum = 0;
        }
        if (!reduce) x += dir * speed * dt;
      }
      var unwrapped = x;
      x = wrap(x);
      if (sheet && x !== unwrapped) sheet.swap();
      list.style.transform = 'translate3d(' + x + 'px,0,0)';
      if (sheet) { springing = sheet.step(shift, x, dt * 1000); shift = 0; }
      if (seen || dragging || springing || Math.abs(momentum) > 1) requestAnimationFrame(tick); else running = false;
    }
    /* it only moves while it is on screen, or still being dragged or coasting; off screen it rests and picks up where it left off */
    var seen = true, running = true;
    function run() { if (!running) { running = true; prev = performance.now(); requestAnimationFrame(tick); } }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { seen = en[0].isIntersecting; if (seen) run(); }).observe(root);
    root.addEventListener('pointerdown', run);
    requestAnimationFrame(tick);

    root.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true; moved = false;
      startX = lastX = e.clientX; lastT = performance.now();
      vel = 0; momentum = 0;
      root.classList.add('is-dragging');
    });
    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var now = performance.now();
      var dx = e.clientX - lastX;
      if (Math.abs(e.clientX - startX) > 5) moved = true;
      x += dx; shift += dx;
      vel = dx / Math.max((now - lastT) / 1000, 0.001);
      lastX = e.clientX; lastT = now;
    });
    function end() {
      if (!dragging) return;
      dragging = false;
      root.classList.remove('is-dragging');
      if (performance.now() - lastT > 100) vel = 0;
      momentum = Math.max(-3000, Math.min(3000, vel));
    }
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    root.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
    }, true);
  });
})();
