/* About page capabilities (linked from the About page footer): each card gets a small live demo of what it describes, in the empty space between its title and its text. Read left to right they walk one project from nothing to finished:
   Branding: the N logo builds itself out of flying pixels, then a type sample and colour swatches pop in beside it.
   Wireframing: a small page draws itself in thin grey lines: the frame, the nav, a hero box crossed out for an image, text lines and three cards.
   Visual: the same page, and a scan line runs down it turning the wireframe into the finished design: a real photo, solid type and a red button.
   Interactions and animation: a cursor moves to the button and clicks, the page slices over to the next one, and the cursor scrolls it.
   Each plays while its card is on screen, then breaks up like a bad tape and starts again. With reduced motion each shows its finished picture, still */
(function () {
  function init() {
    var section = document.querySelector('.section_text_wrapper.capabilities');
    if (!section) return;
    var cards = [].slice.call(section.querySelectorAll('.capabilities_wrapper'));
    if (!cards.length) return;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* the demo takes the space between the title and the text (on phones, where there is none, it adds some); it fades in with the card, and the text after it */
    var css = document.createElement('style');
    css.textContent = '.nt-cap-demo{position:relative;flex:none;align-self:stretch;width:100%;height:170px;margin:20px 0}' +
      '.nt-cap-demo canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}' +
      
      '@media (min-width:992px){.section_text_wrapper.capabilities .div-4{align-items:stretch}.section_text_wrapper.capabilities .capabilities_wrapper.nt-cap{justify-content:flex-start}}' +
      '.nt-cap>.capability_description{transition-delay:calc(var(--nt-cap-delay,0ms) + 750ms)}';
    document.head.appendChild(css);

    var INK = '#111111', PAPER = '#ffffff', LINE = '#c4c0b0', FAINT = '#e4e1d3', SOFT = '#efede4', RED = '#ff1e3c', CYAN = '#18d6ff', YEL = '#ffe600';
    var INKS = [RED, CYAN, YEL];
    var LOOP = 6.6;       /* seconds for one play, including the break-up at the end */
    var OUT = 0.55;       /* seconds the break-up at the end takes */
    var P = 3;            /* the pixel grid, in px */
    var font = getComputedStyle(cards[0].querySelector('.capability_title') || cards[0]);
    var FONT = font.fontWeight + ' {s}px ' + font.fontFamily;

    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function ease(v) { v = clamp(v); return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
    function out(v) { v = clamp(v); return 1 - Math.pow(1 - v, 3); }
    function span(t, a, b) { return clamp((t - a) / (b - a)); }
    function snap(v) { return Math.round(v / P) * P; }
    function hash(n) { var s = Math.sin(n * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); }

    /* photos for the finished page: the wide ones already on this page, so nothing extra downloads */
    var photos = [];
    [].forEach.call(document.querySelectorAll('.personal_image'), function (im) {
      if (photos.length >= 3) return;
      /* wide ones only; one that hasn't loaded yet (they load lazily) is judged by its file name */
      var src = im.currentSrc || im.getAttribute('src') || '';
      if (im.naturalWidth ? im.naturalWidth / im.naturalHeight < 1.6 : !/2x1|wide/i.test(src)) return;
      var p = new Image(); p.decoding = 'async'; p.src = im.currentSrc || im.src; photos.push(p);
    });
    function photo(i) { var p = photos[i % (photos.length || 1)]; return p && p.complete && p.naturalWidth ? p : null; }
    /* draws a photo to fill a box, cropped from its middle */
    function cover(g, im, x, y, w, h, shift) {
      if (!im) { g.fillStyle = '#8d8a80'; g.fillRect(x, y, w, h); return; }
      var k = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / k, sh = h / k;
      var sx = (im.naturalWidth - sw) / 2, sy = clamp(.5 + (shift || 0)) * (im.naturalHeight - sh);
      g.drawImage(im, sx, sy, sw, sh, x, y, w, h);
    }

    /* the small page the last three cards share, laid out inside the space it gets */
    function layout(w, h) {
      var W = Math.min(w - 6, (h - 6) / .66, 300), H = W * .66, x = (w - W) / 2, y = (h - H) / 2;
      var pad = W * .06, cw = (W - pad * 2 - pad * .8) / 3;
      return {
        x: x, y: y, w: W, h: H,
        nav: { x: x + pad, y: y + H * .05, w: W - pad * 2, h: H * .07 },
        hero: { x: x + pad, y: y + H * .17, w: W - pad * 2, h: H * .42 },
        head: [{ x: x + pad * 1.6, y: y + H * .3, w: W * .42, h: H * .05 }, { x: x + pad * 1.6, y: y + H * .38, w: W * .3, h: H * .05 }],
        btn: { x: x + pad * 1.6, y: y + H * .48, w: W * .2, h: H * .065 },
        cards: [0, 1, 2].map(function (i) { return { x: x + pad + i * (cw + pad * .4), y: y + H * .66, w: cw, h: H * .27 }; })
      };
    }
    /* a box outline drawn as one line, clockwise from its top left corner, k of the way round (like the cards' own borders) */
    function trace(g, b, k, col) {
      if (k <= 0) return;
      var x = Math.round(b.x) + .5, y = Math.round(b.y) + .5, w = Math.round(b.w), h = Math.round(b.h), per = 2 * (w + h), d = per * clamp(k);
      g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y);
      var legs = [[w, 0], [0, h], [-w, 0], [0, -h]], cx = x, cy = y;
      for (var i = 0; i < 4 && d > 0; i++) {
        var len = Math.abs(legs[i][0] + legs[i][1]), f = Math.min(1, d / len);
        cx += legs[i][0] * f; cy += legs[i][1] * f; g.lineTo(cx, cy); d -= len;
      }
      g.stroke();
    }
    function line(g, x1, y1, x2, y2, k, col) {
      if (k <= 0) return;
      g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 + (x2 - x1) * clamp(k), y1 + (y2 - y1) * clamp(k)); g.stroke();
    }
    function bar(g, b, k, col) { if (k > 0) { g.fillStyle = col; g.fillRect(Math.round(b.x), Math.round(b.y), Math.max(1, Math.round(b.w * clamp(k))), Math.max(2, Math.round(b.h))); } }

    /* ---- the wireframe, drawn in as far as t (seconds) has got; at t >= 3 it is all there ---- */
    function wireframe(g, L, t, col) {
      trace(g, L, span(t, 0, .9), col);
      trace(g, L.nav, span(t, .5, 1.1), col);
      trace(g, L.hero, span(t, .8, 1.6), col);
      line(g, L.hero.x, L.hero.y, L.hero.x + L.hero.w, L.hero.y + L.hero.h, span(t, 1.4, 1.9), col);
      line(g, L.hero.x + L.hero.w, L.hero.y, L.hero.x, L.hero.y + L.hero.h, span(t, 1.5, 2), col);
      L.head.forEach(function (b, i) { bar(g, b, out(span(t, 1.8 + i * .12, 2.3 + i * .12)), col); });
      trace(g, L.btn, span(t, 2.1, 2.5), col);
      L.cards.forEach(function (b, i) {
        trace(g, b, span(t, 2.2 + i * .15, 2.8 + i * .15), col);
        bar(g, { x: b.x + b.w * .12, y: b.y + b.h * .62, w: b.w * .7, h: Math.max(2, b.h * .09) }, out(span(t, 2.6 + i * .15, 3 + i * .15)), col);
      });
    }
    /* ---- the finished page. page 2 is the next page the click goes to: one big photo and a title ---- */
    function finished(g, L, which, scroll) {
      g.save(); g.beginPath(); g.rect(L.x, L.y, L.w, L.h); g.clip();
      g.fillStyle = PAPER; g.fillRect(L.x, L.y, L.w, L.h);
      var nav = L.nav;
      g.fillStyle = INK; g.beginPath(); g.arc(nav.x + nav.h / 2, nav.y + nav.h / 2, nav.h / 2, 0, 6.283); g.fill();
      for (var i = 0; i < 3; i++) g.fillRect(Math.round(nav.x + nav.w - (i + 1) * nav.w * .1), Math.round(nav.y + nav.h * .35), Math.round(nav.w * .07), 2);
      var dy = -(scroll || 0);
      if (which === 2) {
        var big = { x: L.x, y: L.y + L.h * .15 + dy, w: L.w, h: L.h * .62 };
        cover(g, photo(1), big.x, big.y, big.w, big.h, .1);
        g.fillStyle = INK;
        g.fillRect(Math.round(L.hero.x), Math.round(big.y + big.h + L.h * .07), Math.round(L.w * .5), Math.round(L.h * .06));
        for (var r = 0; r < 4; r++) g.fillRect(Math.round(L.hero.x), Math.round(big.y + big.h + L.h * (.19 + r * .07)), Math.round(L.w * (r === 3 ? .45 : .8)), 2);
        cover(g, photo(2), L.hero.x, big.y + big.h + L.h * .5, L.hero.w, L.h * .4);
      } else {
        var h = L.hero;
        cover(g, photo(0), h.x, h.y, h.w, h.h);
        var grad = g.createLinearGradient(h.x, 0, h.x + h.w * .7, 0); grad.addColorStop(0, 'rgba(0,0,0,.55)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad; g.fillRect(h.x, h.y, h.w, h.h);
        L.head.forEach(function (b) { bar(g, b, 1, PAPER); });
        L.cards.forEach(function (b, i) {
          cover(g, photo(i + 1), b.x, b.y, b.w, b.h * .55, i * .2 - .2);
          g.fillStyle = INK; g.fillRect(Math.round(b.x), Math.round(b.y + b.h * .66), Math.round(b.w * .8), Math.max(2, Math.round(b.h * .08)));
          g.fillRect(Math.round(b.x), Math.round(b.y + b.h * .84), Math.round(b.w * .55), 2);
        });
      }
      g.restore();
      trace(g, L, 1, INK);
    }
    function button(g, b, press, hover) {
      var s = 1 - press * .1, w = b.w * s, h = b.h * s, x = b.x + (b.w - w) / 2, y = b.y + (b.h - h) / 2;
      g.fillStyle = hover ? '#d4001f' : RED; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
      g.fillStyle = PAPER; g.fillRect(Math.round(x + w * .2), Math.round(y + h / 2 - 1), Math.round(w * .6), 2);
    }

    /* ---- 1. branding ---- */
    function brandLogo(size) {
      /* the N logo, drawn here (a ring, an N and a bar through it) and read back as a grid of pixels */
      var c = document.createElement('canvas'), n = Math.max(30, Math.round(size)), g = c.getContext('2d');
      c.width = c.height = n;
      var d = n, r = d / 2, ring = d * .07;
      g.fillStyle = '#000';
      g.beginPath(); g.arc(r, r, r - ring / 2, 0, 6.283); g.lineWidth = ring; g.strokeStyle = '#000'; g.stroke();
      var nh = d * .57, nw = d * .38, st = d * .07, nx = r - nw / 2, ny = r - nh / 2;
      g.fillRect(nx, ny, st, nh); g.fillRect(nx + nw - st, ny, st, nh);
      g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + st * 1.1, ny); g.lineTo(nx + nw, ny + nh); g.lineTo(nx + nw - st * 1.1, ny + nh); g.closePath(); g.fill();
      g.fillRect(r - d * .34, r - d * .037, d * .68, d * .075);
      var data = g.getImageData(0, 0, n, n).data, pts = [], cells = Math.floor(n / P);
      for (var yy = 0; yy < cells; yy++) for (var xx = 0; xx < cells; xx++) {
        var a = 0;
        for (var j = 0; j < P; j++) for (var i = 0; i < P; i++) a += data[((yy * P + j) * n + xx * P + i) * 4 + 3];
        if (a > 255 * P * P * .45) pts.push({ x: xx * P, y: yy * P, k: pts.length });
      }
      return { size: cells * P, pts: pts };
    }
    function brand(g, w, h, t, st) {
      var L = Math.min(h * .78, w * .42, 130);
      if (!st.logo || st.logo.want !== Math.round(L)) {
        st.logo = brandLogo(L); st.logo.want = Math.round(L);
        st.logo.pts.forEach(function (p, i) { var a = hash(i) * 6.283, r = 60 + hash(i + 7) * 120; p.fx = Math.cos(a) * r; p.fy = Math.sin(a) * r; p.c = INKS[Math.floor(hash(i + 3) * 3)]; p.d = hash(i + 11) * .7; });
      }
      var lg = st.logo, gap = Math.max(14, w * .06), right = Math.min(w * .38, 120);
      var lx = Math.round((w - lg.size - gap - right) / 2), ly = Math.round((h - lg.size) / 2);
      /* the logo's pixels fly in from all round and land; each is a tape colour until it lands */
      lg.pts.forEach(function (p) {
        var k = out(span(t, .15 + p.d, .95 + p.d));
        if (k <= 0) return;
        var x = snap(lx + p.x + p.fx * (1 - k)), y = snap(ly + p.y + p.fy * (1 - k));
        if (k < 1 && hash(p.k + Math.floor(t * 20)) < .15) return;
        g.fillStyle = k < 1 ? p.c : INK; g.fillRect(x, y, k < .6 && hash(p.k) > .85 ? P * 2 : P, P);
      });
      /* a type sample and the palette */
      var rx = lx + lg.size + gap, ts = Math.round(Math.min(right * .62, lg.size * .5));
      var tk = span(t, 1.8, 2.3);
      if (tk > 0) {
        g.save(); g.beginPath(); g.rect(rx, ly, right, snap(ts * 1.1 * tk + P)); g.clip();
        g.fillStyle = INK; g.font = FONT.replace('{s}', ts); g.textBaseline = 'top'; g.fillText('Aa', rx, ly);
        g.restore();
        if (tk < 1) { g.fillStyle = RED; g.fillRect(rx, Math.round(ly + ts * 1.1 * tk), right * .8, 2); }
      }
      var sw = Math.round(Math.min(18, (right - 9) / 4)), sy = Math.round(ly + ts * 1.25);
      [INK, RED, YEL, CYAN].forEach(function (c, i) {
        var k = out(span(t, 2.3 + i * .14, 2.6 + i * .14));
        if (k <= 0) return;
        var s = Math.round(sw * k);
        g.fillStyle = c; g.fillRect(rx + i * (sw + 3) + (sw - s) / 2, sy + (sw - s) / 2, s, s);
        if (c === YEL || c === CYAN) { g.strokeStyle = 'rgba(0,0,0,.12)'; g.strokeRect(rx + i * (sw + 3) + .5, sy + .5, sw - 1, sw - 1); }
      });
      /* the name, set in the type, under the swatches */
      var nk = span(t, 2.9, 3.4);
      if (nk > 0) {
        var ns = Math.max(9, Math.round(ts * .2));
        g.save(); g.beginPath(); g.rect(rx, sy + sw + 6, right * nk, ns + 6); g.clip();
        g.fillStyle = INK; g.font = FONT.replace('{s}', ns); g.textBaseline = 'top'; g.fillText('NATHAN TROST', rx, sy + sw + 8);
        g.restore();
      }
    }
    /* ---- 2. wireframing ---- */
    function wire(g, w, h, t) { wireframe(g, layout(w, h), t, '#9a968a'); }
    /* ---- 3. visual: the wireframe turns into the design, from the top down ---- */
    function visual(g, w, h, t) {
      var L = layout(w, h), k = ease(span(t, .5, 2.6)), sy = L.y + L.h * k;
      wireframe(g, L, 9, LINE);
      if (k <= 0) return;
      g.save(); g.beginPath(); g.rect(L.x - 1, L.y - 1, L.w + 2, sy - L.y + 1); g.clip();
      finished(g, L, 1);
      button(g, L.btn, 0, false);
      g.restore();
      if (k < 1) {
        /* the scan line, with its red and blue split and a few rows of the page slipping just above it */
        g.fillStyle = 'rgba(255,30,60,.85)'; g.fillRect(L.x - 6, Math.round(sy) - 1, L.w + 12, 1);
        g.fillStyle = 'rgba(24,214,255,.85)'; g.fillRect(L.x - 6, Math.round(sy) + 1, L.w + 12, 1);
        g.fillStyle = INK; g.fillRect(L.x - 6, Math.round(sy), L.w + 12, 1);
        for (var i = 0; i < 3; i++) {
          var ry = Math.round(sy - 4 - hash(i + Math.floor(t * 18)) * 14), dx = (hash(i * 5 + Math.floor(t * 18)) - .5) * 16;
          g.drawImage(g.canvas, Math.round(L.x * st_dpr), Math.round(ry * st_dpr), Math.round(L.w * st_dpr), 2 * st_dpr, L.x + dx, ry, L.w, 2);
        }
      }
    }
    var st_dpr = 1;
    /* ---- 4. interactions: hover, click, the page slices over to the next one, then a scroll ---- */
    function arrow(g, x, y, down) {
      var s = down ? .9 : 1;
      g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(s, s);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 15); g.lineTo(4, 11); g.lineTo(7, 17); g.lineTo(9.5, 16); g.lineTo(6.5, 10); g.lineTo(11.5, 10); g.closePath();
      g.fillStyle = INK; g.fill(); g.strokeStyle = PAPER; g.lineWidth = 1.2; g.stroke();
      g.restore();
    }
    function interact(g, w, h, t) {
      var L = layout(w, h), b = L.btn, bx = b.x + b.w * .6, by = b.y + b.h * .55;
      var mv = ease(span(t, .3, 1.4)), cx = L.x + L.w * 1.05 + (bx - L.x - L.w * 1.05) * mv, cy = L.y + L.h * 1.1 + (by - L.y - L.h * 1.1) * mv;
      var click = span(t, 1.65, 1.95), press = click > 0 && click < 1 ? Math.sin(click * Math.PI) : 0;
      var sl = span(t, 2.05, 2.75);
      /* the next page comes in in horizontal slices, each a little behind the one above */
      finished(g, L, 1);
      button(g, b, press, mv >= 1 && t < 2.05);
      if (sl > 0) {
        var bands = 6, bh = L.h / bands, scroll = ease(span(t, 3.3, 4.6)) * L.h * .55;
        var pg = st_page(w, h, L, scroll);
        for (var i = 0; i < bands; i++) {
          var k = ease(clamp(sl * 1.6 - i * .12)), off = (1 - k) * L.w * (i % 2 ? 1 : -1);
          if (k <= 0) continue;
          g.drawImage(pg, Math.round(L.x * st_dpr), Math.round((L.y + i * bh) * st_dpr), Math.round(L.w * st_dpr), Math.ceil(bh * st_dpr), L.x + off, L.y + i * bh, L.w, Math.ceil(bh));
        }
        trace(g, L, 1, INK);
      }
      /* a ring where it clicked */
      if (click > 0 && click < 1) {
        g.strokeStyle = 'rgba(17,17,17,' + (1 - click).toFixed(2) + ')'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(bx, by, 4 + click * 14, 0, 6.283); g.stroke();
      }
      /* after the click the cursor drifts down to scroll */
      var sx = cx, syy = cy;
      if (t > 2.9) { var dr = ease(span(t, 2.9, 3.3)); sx = cx + (L.x + L.w * .7 - cx) * dr; syy = cy + (L.y + L.h * .6 - cy) * dr; }
      arrow(g, sx, syy, press > .3);
    }
    var pageCache = null;
    function st_page(w, h, L, scroll) {
      if (!pageCache) pageCache = document.createElement('canvas');
      var c = pageCache;
      if (c.width !== Math.round(w * st_dpr) || c.height !== Math.round(h * st_dpr)) { c.width = Math.round(w * st_dpr); c.height = Math.round(h * st_dpr); }
      var pg = c.getContext('2d'); pg.setTransform(st_dpr, 0, 0, st_dpr, 0, 0); pg.clearRect(0, 0, w, h);
      finished(pg, L, 2, scroll);
      return c;
    }

    var DEMOS = { brand: brand, wire: wire, visual: visual, interact: interact };
    var demos = [];
    cards.forEach(function (card) {
      var title = (card.querySelector('.capability_title') || card).textContent.toLowerCase();
      var kind = /brand/.test(title) ? 'brand' : /wire/.test(title) ? 'wire' : /visual/.test(title) ? 'visual' : /interact|anim/.test(title) ? 'interact' : null;
      if (!kind || card.querySelector('.nt-cap-demo')) return;
      var box = document.createElement('div'); box.className = 'nt-cap-demo'; box.setAttribute('aria-hidden', 'true');
      var cv = document.createElement('canvas'); box.appendChild(cv);
      var desc = card.querySelector('.capability_description');
      card.insertBefore(box, desc || null);
      demos.push({ card: card, box: box, cv: cv, g: cv.getContext('2d'), buf: document.createElement('canvas'), draw: DEMOS[kind], t: 0, on: false, st: {} });
    });
    if (!demos.length) return;

    function fit(d) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2), r = d.box.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
      if (!w || !h) return false;
      if (d.w !== w || d.h !== h || d.dpr !== dpr) {
        d.w = w; d.h = h; d.dpr = dpr;
        d.cv.width = d.buf.width = Math.round(w * dpr); d.cv.height = d.buf.height = Math.round(h * dpr);
      }
      return true;
    }
    /* one frame: the demo is drawn on its own sheet, then copied to the card, breaking up into slipping rows and coloured ghosts at the end of each play */
    function paint(d) {
      if (!fit(d)) return;
      st_dpr = d.dpr;
      var b = d.buf.getContext('2d'); b.setTransform(d.dpr, 0, 0, d.dpr, 0, 0); b.clearRect(0, 0, d.w, d.h);
      var t = reduce ? 5 : d.t % LOOP;
      d.draw(b, d.w, d.h, Math.min(t, LOOP - OUT), d.st);
      var g = d.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, d.cv.width, d.cv.height);
      var brk = reduce ? 0 : Math.max(span(t, LOOP - OUT, LOOP), 1 - span(t, 0, .2)) * (t < .2 ? .5 : 1);
      if (brk <= 0) { g.drawImage(d.buf, 0, 0); return; }
      var rows = 2 * d.dpr, frame = Math.floor(d.t * 24);
      g.globalAlpha = 1 - brk * .85;
      for (var y = 0; y < d.buf.height; y += rows) {
        var s = (hash(Math.floor(y / (6 * d.dpr)) + frame * 13) - .5) * 40 * brk * d.dpr;
        if (hash(y + frame) < brk * .35) continue;
        g.drawImage(d.buf, 0, y, d.buf.width, rows, Math.round(s), y, d.buf.width, rows);
      }
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = brk * .35;
      g.drawImage(d.buf, -6 * brk * d.dpr, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }

    if (reduce) {
      var still = function () { demos.forEach(paint); };
      still(); addEventListener('resize', still); addEventListener('load', still);
      photos.forEach(function (p) { p.addEventListener('load', still); });
      return;
    }
    var raf = 0, last = 0;
    function frame(now) {
      raf = 0;
      var dt = Math.min(now - last, 60) / 1000; last = now;
      var any = false;
      demos.forEach(function (d) {
        if (!d.on || document.hidden) return;
        any = true;
        /* each starts once its card has drawn its border in (the card's own reveal, in the About page code) */
        if (!d.card.classList.contains('nt-cap-in')) { d.t = 0; d.wait = now + 700; }
        else if (now >= (d.wait || 0)) d.t += dt;
        paint(d);
      });
      if (any) raf = requestAnimationFrame(frame);
    }
    function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var d = demos.filter(function (x) { return x.box === e.target; })[0];
        if (!d) return;
        d.on = e.isIntersecting;
        if (!d.on) { d.t = 0; d.wait = 0; }
      });
      run();
    });
    demos.forEach(function (d) { io.observe(d.box); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) run(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
