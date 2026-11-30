/* Pixel explosion on the homepage, About page, project page and 404 page titles, and on the big outlined name along the bottom of the footer (loaded once, from the site footer): moving the cursor over the text blows the letters around it apart into flickering square pixels that fly outward, with static around the blast, bands of the text tearing sideways, and small images from the page thrown out, failing like a bad VHS tape as they go. Then the pixels fly back and put the letters together again. The harder the cursor moves, the bigger the blast.
   The text near the cursor also fails like a VHS tape: its rows slip and wobble, red and blue ghosts pull away from it, scan lines cut through it and streaks shoot off, in a new mix for each rollover. The holes and flying pixels have soft, grainy edges. Only on a real pointer, and never with reduced motion */
document.addEventListener('DOMContentLoaded', function () {
  if (!window.matchMedia('(hover: hover)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  /* only ever one copy, in case a page also links an older version */
  if (window.__ntTitleBurst) return;
  window.__ntTitleBurst = true;
  /* the wrapper matters: the Archive title has the same classes as the homepage headline, but sits outside this section. On project pages it is the white headline in the dark header */
  var title = document.querySelector('.home_feature_wrapper .page_title_wrapper.home .title_text, .about_feature_text, .work_feature_wrapper .theworktextwrapper .title_text, .utility-page-wrap h1');
  /* the footer's big name is an image (the outlined SVG): it blows apart the same way, its pixels taken from the picture instead of the text */
  var footerName = document.querySelector('.nt-footer-under .image-63') || document.querySelector('.image-63');
  if (!title && !footerName) return;
  var REACH = 140;     /* the blast reaches this far from the cursor, in px, so it is about 280px across */
  var CELL = 3;        /* the size of one pixel of the text, in px */
  var STEP = 4;        /* the torn bands are cut in steps of this, in px */
  var SHARE = .75;     /* the share of blown-out pixels that fly (the rest just go) */
  var COLOURED = .27;  /* the share of flying pixels in a tape colour */
  var DASHES = .1;     /* the share stretched into dashes */
  var SPEED = 540;     /* how fast the pixels nearest the cursor fly out, in px per second */
  var DRAG = 0.04;     /* how much speed is left after one second */
  var GRAVITY = 230;   /* how fast the pixels start to fall, in px per second per second */
  var LIFE = 800;      /* longest a flying pixel lasts, in ms */
  var RETURN = 900;    /* longest a blown-out part of a letter stays gone, in ms */
  var MAX = 2000;      /* most pixels in the air at once */
  var NOISE = 130;     /* most specks of static in one frame */
  var FLICKER = .14;   /* the share of flying pixels that blink out in any one frame */
  var TEARS = 5;       /* most bands of text torn sideways at once */
  var IMG_SIZE = 100;  /* longest side of the small images, in px */
  var IMG_MAX = 4;     /* most small images out at once */
  var IMG_LIFE = 950;  /* how long each small image lasts, in ms */
  var IMG_GAP = 170;   /* shortest wait between small images, in ms */
  /* the blown-out pixels hang for a moment, then fly back and put the letters together again, each to the spot it came from.
     ?burst=away in the address shows the earlier version, where they fall away and the letters fill back in, for that browser tab; ?burst=return goes back. The B_ settings are for the pixels coming back; SHARE, SPEED, DRAG, GRAVITY, LIFE, RETURN and MAX are only for the earlier version */
  var away = /[?&]burst=away\b/.test(location.search), home = /[?&]burst=return\b/.test(location.search);
  try { if (away) sessionStorage.setItem('nt-burst', 'away'); else if (home) sessionStorage.removeItem('nt-burst'); else away = sessionStorage.getItem('nt-burst') === 'away'; } catch (e) {}
  var BACK = !away;
  var B_SPEED = 780;   /* how fast the pixels nearest the cursor leave, in px per second */
  var B_DRAG = 5.2;    /* how quickly they slow down and hang */
  var B_HANG = [130, 300]; /* ms before they start back */
  var B_TRIP = [420, 720]; /* ms the way back takes */
  var B_LATE = 260;    /* how much later, in ms, the letters nearest the cursor are put back than those at the edge */
  var B_CURL = 1.1;    /* how far round they swing on the way back, in radians at most */
  var B_STILL = 90;    /* ms after the mouse stops that nothing more blows out, so the letters can settle */
  var B_MAX = 3200;    /* most pixels out at once */
  if (title) explode(title, {});
  if (footerName) explode(footerName, { img: true });

  /* each exploding thing gets its own copy of everything below, and its own drawing layer */
  function explode(host, opt) {
  /* the footer name sits in a strip that crops its bottom off, so the drawing is kept inside that strip; it has no text reveal to wait for */
  var clipEl = opt.img ? host.parentElement : null;
  function ready() { return opt.img || host.classList.contains('is-done'); }
  /* the footer is a drawer pinned under the page (js/footer-drawer.js): only what the page has slid up off shows, so nothing above the page's bottom edge may blow apart or be drawn */
  var drawerTop = opt.img ? document.querySelector('.nt-footer-space') : null;
  function shownFrom() { return drawerTop ? drawerTop.getBoundingClientRect().top : -1e9; }
  /* a copy of the picture fetched for drawing (the page's own copy can't be read back from a canvas); jsDelivr allows this */
  var pic = null;
  if (opt.img) { pic = new Image(); pic.crossOrigin = 'anonymous'; pic.decoding = 'async'; }
  function picReady() { if (!pic.src) pic.src = host.currentSrc || host.src; return pic.complete && pic.naturalWidth > 0 && pic.src === (host.currentSrc || host.src); }
  var section = opt.img ? (host.closest('footer, [class*="footer"]') || document.body) : (host.closest('.home_feature_wrapper, .feature_wrapper, .work_feature_wrapper, .utility-page-wrap') || document.body);
  var layer = document.createElement('canvas'), ctx = layer.getContext('2d');
  layer.className = 'nt-burst-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);

  /* the footer name shows faint (Webflow sets it to 20%): while it blows apart its copy brightens to full, and once the pointer leaves it fades
     gently back down to that faint level before the real name returns, so it never jumps from white to grey. FADE_IN and FADE_OUT are in seconds */
  var FADE_IN = .15, FADE_OUT = .9, glow = 0, baseOp = 1, baseA = 1;
  var broken = false, map = null, flying = [], holes = [], tears = [], sprites = [], sources = null, nextImg = 0, energy = 0, x = 0, y = 0, movedAt = 0, raf = 0, last = 0, seed = 1, lastSeed = 0, on = false, color = '#000', dpr = 1;
  var PAD = 16;
  var INKS = ['#ff1e3c', '#18d6ff', '#ffe600'];
  var mix = null;
  function rnd(lo, hi) { return lo + Math.random() * (hi - lo); }
  function hash(n) { var s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
  function wob(p, size, seed) { p /= size; var i = Math.floor(p), f = p - i; f = f * f * (3 - 2 * f); return (hash(i + seed) * (1 - f) + hash(i + 1 + seed) * f) * 2 - 1; }
  /* soft edges: the holes and the flying pixels are first drawn on sheets of their own, then put on the page blurred a little and dusted with a fresh grain every frame, so they read as soft specks rather than hard-edged squares; the holes get no grain, so they show the page clean through. Blur sizes are in px */
  var HOLE_BLUR = .9, BIT_BLUR = .5, sheets = null;
  function grainTile(max) {
    var t = document.createElement('canvas'), n = 128, b = Math.max(1, Math.round(dpr)); t.width = t.height = n;
    var g = t.getContext('2d'), im = g.createImageData(n, n), a = im.data;
    for (var yy = 0; yy < n; yy += b) for (var xx = 0; xx < n; xx += b) { var v = Math.pow(Math.random(), 1.5) * max; for (var j = 0; j < b; j++) for (var i = 0; i < b; i++) a[((yy + j) * n + xx + i) * 4 + 3] = v; }
    g.putImageData(im, 0, 0); return t;
  }
  function sheet() { var c = document.createElement('canvas'); c.width = layer.width; c.height = layer.height; return { c: c, g: c.getContext('2d'), x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; }
  function prep() {
    if (!sheets || sheets.hole.c.width !== layer.width || sheets.hole.c.height !== layer.height || sheets.dpr !== dpr) {
      sheets = { hole: sheet(), bits: sheet(), tmp: sheet(), dpr: dpr };
      sheets.blur = 'filter' in sheets.tmp.g;
      sheets.gb = sheets.tmp.g.createPattern(grainTile(80), 'repeat');
    }
    sheets.hole.g.setTransform(dpr, 0, 0, dpr, 0, 0); sheets.bits.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return sheets;
  }
  function grow(s, gx, gy, w, h) { if (gx < s.x0) s.x0 = gx; if (gy < s.y0) s.y0 = gy; if (gx + w > s.x1) s.x1 = gx + w; if (gy + h > s.y1) s.y1 = gy + h; }
  /* only the part of the sheet that was drawn on is blurred, grained and put down */
  function finish(s, op, blur, pat, passes) {
    if (s.x1 <= s.x0) return;
    var m = blur * 3 + 2, X = Math.max(0, Math.floor((s.x0 - m) * dpr)), Y = Math.max(0, Math.floor((s.y0 - m) * dpr)), W = Math.min(layer.width, Math.ceil((s.x1 + m) * dpr)) - X, H = Math.min(layer.height, Math.ceil((s.y1 + m) * dpr)) - Y;
    s.x0 = s.y0 = 1e9; s.x1 = s.y1 = -1e9;
    if (W <= 0 || H <= 0) return;
    var t = sheets.tmp.g, gx = Math.random() * 128 | 0, gy = Math.random() * 128 | 0;
    t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.clearRect(X, Y, W, H);
    if (sheets.blur) t.filter = 'blur(' + (blur * dpr).toFixed(2) + 'px)';
    /* drawn more than once, the blurred holes clear right through to the page in the middle and stay soft only at the very edge */
    for (var k = 0; k < (passes || 1); k++) t.drawImage(s.c, X, Y, W, H, X, Y, W, H);
    if (sheets.blur) t.filter = 'none';
    if (pat) { t.globalCompositeOperation = 'destination-out'; t.fillStyle = pat; t.translate(-gx, -gy); t.fillRect(X + gx, Y + gy, W, H); }
    t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over';
    s.g.setTransform(1, 0, 0, 1, 0, 0); s.g.clearRect(X, Y, W, H); s.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = op; ctx.drawImage(sheets.tmp.c, X, Y, W, H, X, Y, W, H); ctx.restore();
  }
  function tint(c, col) { var t = document.createElement('canvas'), n = t.getContext('2d'); t.width = c.width; t.height = c.height; n.drawImage(c, 0, 0); n.globalCompositeOperation = 'source-in'; n.fillStyle = col; n.fillRect(0, 0, t.width, t.height); return t; }
  /* the small images come from this page's own images, using a small version of each where Webflow made one; they only download once someone first rolls over the text */
  function loadSources() {
    if (sources) return;
    /* the 404 page has no images of its own: it throws the toast and the gifs that have shown up so far (js/404-gifs.js keeps adding to this list) */
    if (window.__ntBurstImages) { sources = window.__ntBurstImages; return; }
    sources = [];
    var seen = {}, list = [];
    Array.prototype.forEach.call(document.images, function (im) {
      if (im.closest('.main_nav, .nt-logo-solid')) return;
      var src = im.currentSrc || im.getAttribute('src') || '', set = im.getAttribute('srcset') || '', small = /(\S+)\s+500w/.exec(set);
      if (small) src = small[1];
      if (!src || /\.(svg|gif)(\?|$)|transparent_img/i.test(src) || seen[src]) return;
      seen[src] = 1;
      list.push(src);
    });
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    list.slice(0, 14).forEach(function (src) { var im = new Image(); im.src = src; sources.push(im); });
  }
  /* the small images fail like the site's other images: a bad VCR tape, with the red, green and blue split apart, rows slipping sideways, bands tearing out past the edges, streaks, dropouts, static and the tube's stripes */
  var grain = null, crt = null, TEAR_OUT = 34;
  function tiles() {
    if (grain) return;
    grain = document.createElement('canvas'); grain.width = grain.height = 128;
    var gg = grain.getContext('2d'), im = gg.createImageData(128, 128), a = im.data;
    for (var i = 0; i < a.length; i += 4) { a[i] = Math.random() * 255; a[i + 1] = Math.random() * 255; a[i + 2] = Math.random() * 255; a[i + 3] = Math.random() * 90; }
    gg.putImageData(im, 0, 0);
    crt = document.createElement('canvas'); crt.width = crt.height = 3;
    var cg = crt.getContext('2d');
    cg.fillStyle = '#ffd4d4'; cg.fillRect(0, 0, 1, 2); cg.fillStyle = '#d4ffd4'; cg.fillRect(1, 0, 1, 2); cg.fillStyle = '#d4d4ff'; cg.fillRect(2, 0, 1, 2);
  }
  /* the picture at its thrown size, and its red, green and blue on their own, kept for next time */
  function channels(im, w, h) {
    var key = w + 'x' + h + '@' + dpr;
    if (im._nt && im._nt[key]) return im._nt[key];
    var cw = Math.round(w * dpr), ch = Math.round(h * dpr), plain = document.createElement('canvas');
    plain.width = cw; plain.height = ch; plain.getContext('2d').drawImage(im, 0, 0, cw, ch);
    var out = { plain: plain, rgb: ['#f00', '#0f0', '#00f'].map(function (col) {
      var l = document.createElement('canvas'), n = l.getContext('2d');
      l.width = cw; l.height = ch;
      n.drawImage(plain, 0, 0); n.globalCompositeOperation = 'multiply'; n.fillStyle = col; n.fillRect(0, 0, cw, ch);
      n.globalCompositeOperation = 'destination-in'; n.drawImage(plain, 0, 0);
      return l;
    }) };
    if (!im._nt) im._nt = {};
    return (im._nt[key] = out);
  }
  /* draws the text onto a hidden canvas, word by word at the exact spots the browser put them, then notes which grid cells have ink in them */
  function build() {
    var box = host.getBoundingClientRect(), w = Math.ceil(box.width) + PAD * 2, h = Math.ceil(box.height) + PAD * 2;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var c = document.createElement('canvas');
    c.width = w * dpr; c.height = h * dpr;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.scale(dpr, dpr);
    g.textBaseline = 'alphabetic';
    if ('fontKerning' in g) g.fontKerning = 'normal';
    if (opt.img) g.drawImage(pic, PAD, PAD, box.width, box.height);
    var walker = document.createTreeWalker(opt.img ? document.createElement('i') : host, NodeFilter.SHOW_TEXT), node, range = document.createRange();
    while ((node = walker.nextNode())) {
      var text = node.textContent;
      if (!text.trim()) continue;
      var st = getComputedStyle(node.parentElement);
      g.font = st.fontStyle + ' ' + st.fontWeight + ' ' + st.fontSize + ' ' + st.fontFamily;
      var up = g.measureText('x').fontBoundingBoxAscent;
      color = host.classList.contains('nt-burst-on') ? color : st.color;
      g.fillStyle = color;
      var run = '', runX = 0, runTop = 0;
      for (var i = 0; i <= text.length; i++) {
        var ch = text.charAt(i), rect = null;
        if (ch && ch.trim()) { range.setStart(node, i); range.setEnd(node, i + 1); rect = range.getClientRects()[0] || null; }
        /* a space or a line break ends the run, including a word that wraps at its hyphen */
        if (run && (!rect || Math.abs(rect.top - runTop) > 2)) { g.fillText(run, runX - box.left + PAD, runTop - box.top + PAD + up); run = ''; }
        if (rect) { if (!run) { runX = rect.left; runTop = rect.top; } run += ch; }
      }
    }
    var cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL), ink = new Uint8Array(cols * rows), gone = new Float64Array(cols * rows);
    var data;
    try { data = g.getImageData(0, 0, c.width, c.height).data; } catch (e) { map = null; broken = true; return; }
    var tally = new Uint16Array(cols * rows), sum = [0, 0, 0, 0];
    for (var py = 0; py < c.height; py++) {
      var row = Math.floor(py / dpr / CELL) * cols;
      for (var px = 0; px < c.width; px++) {
        var at = (py * c.width + px) * 4;
        if (data[at + 3] > 96) { tally[row + Math.floor(px / dpr / CELL)]++; if (opt.img) { sum[0] += data[at]; sum[1] += data[at + 1]; sum[2] += data[at + 2]; sum[3]++; } }
      }
    }
    /* the picture's flying pixels take its own colour */
    if (opt.img && sum[3]) color = 'rgb(' + Math.round(sum[0] / sum[3]) + ',' + Math.round(sum[1] / sum[3]) + ',' + Math.round(sum[2] / sum[3]) + ')';
    /* where the strip shows the picture, measured from the drawing's corner; only that part can blow apart */
    var cut = null;
    if (clipEl) { var cb = clipEl.getBoundingClientRect(); cut = { l: cb.left - box.left + PAD, t: cb.top - box.top + PAD, r: cb.right - box.left + PAD, b: cb.bottom - box.top + PAD }; }
    var need = CELL * dpr * CELL * dpr * 0.15;
    for (var n = 0; n < tally.length; n++) {
      if (tally[n] <= need) continue;
      if (cut) { var mx = (n % cols + .5) * CELL, my = (Math.floor(n / cols) + .5) * CELL; if (mx < cut.l || mx > cut.r || my < cut.t || my > cut.b) continue; }
      ink[n] = 1;
    }
    map = { c: c, red: tint(c, INKS[0]), blue: tint(c, INKS[1]), w: w, h: h, bw: box.width, bh: box.height, cols: cols, rows: rows, ink: ink, gone: gone, cut: cut };
    holes = []; flying = []; tears = [];
  }
  /* the layer is 100% wide, which leaves out a page scrollbar, so its pixels are sized to that same width; sized to the whole window instead, the drawing got squeezed into the narrower box and the text slid left, more so the further right it sat */
  function size() {
    var de = document.documentElement, W = Math.round((de.clientWidth || innerWidth) * dpr), H = Math.round((de.clientHeight || innerHeight) * dpr);
    if (layer.width !== W || layer.height !== H) { layer.width = W; layer.height = H; }
  }
  function start() {
    if (on) return;
    on = true;
    /* a new mix of failures for each rollover */
    mix = { seed: rnd(0, 999), wave: Math.random() < .6 ? rnd(2, 6) : 0, freq: rnd(.08, .16), slip: (Math.random() < .5 ? -1 : 1) * rnd(1.5, 5), tear: rnd(2, 6), lines: Math.floor(rnd(0, 10)) };
    size();
    if (opt.img) baseOp = parseFloat(getComputedStyle(host).opacity) || 1;
    host.classList.add('nt-burst-on');
    if (opt.img) host.style.visibility = 'hidden';
    layer.classList.add('is-on');
  }
  function stop() {
    on = false; energy = 0; glow = 0; flying = []; holes = []; tears = []; sprites = [];
    if (map) map.gone.fill(0);
    host.classList.remove('nt-burst-on');
    if (opt.img) host.style.visibility = '';
    layer.classList.remove('is-on');
  }
  function noise(a, b) { var n = Math.sin(a * 12.9898 + b * 78.233 + seed * 37.719) * 43758.5453; return n - Math.floor(n); }
  function blast(now, box) {
    var ox = box.left - PAD, oy = box.top - PAD, top = shownFrom();
    var c0 = Math.max(0, Math.floor((x - REACH - ox) / CELL)), c1 = Math.min(map.cols - 1, Math.ceil((x + REACH - ox) / CELL));
    var r0 = Math.max(0, Math.floor((y - REACH - oy) / CELL)), r1 = Math.min(map.rows - 1, Math.ceil((y + REACH - oy) / CELL));
    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        var i = r * map.cols + c;
        if (!map.ink[i] || map.gone[i] > now) continue;
        var cx = ox + (c + .5) * CELL, cy = oy + (r + .5) * CELL, dx = cx - x, dy = cy - y, d = Math.sqrt(dx * dx + dy * dy);
        if (d > REACH || cy < top) continue;
        var near = 1 - d / REACH;
        /* thickest at the cursor, thinning to scattered pixels at the edge, in ragged clumps rather than a neat circle */
        var clump = noise(Math.floor(c * CELL / 16), Math.floor(r * CELL / 16));
        if (Math.random() > (near * near * .9 + near * .1) * (.12 + energy * .75) * (clump * .7 + .5)) continue;
        if (BACK) {
          if (flying.length >= B_MAX) return;
          var way = (d > 1 ? Math.atan2(dy, dx) : Math.random() * 6.283) + (Math.random() - .5) * 1.2, v = B_SPEED * (.2 + near * .8) * (.35 + Math.random() * .8) * (.55 + energy * .45), z = Math.random();
          /* letters fill back in by clumps, from the edge of the hole inward */
          var turnAt = now + rnd(B_HANG[0], B_HANG[1]) + near * B_LATE * (.5 + clump * .5);
          flying.push({ i: i, t0: now, vx: Math.cos(way) * v, vy: Math.sin(way) * v, s: z > .85 ? CELL * 2 : z > .3 ? CELL : CELL / 2, w: Math.random() < DASHES ? CELL * (3 + Math.floor(Math.random() * 4)) : 0, c: Math.random() < COLOURED ? INKS[Math.floor(rnd(0, 3))] : null, curl: rnd(-B_CURL, B_CURL), turn: turnAt, end: turnAt + rnd(B_TRIP[0], B_TRIP[1]) });
          map.gone[i] = flying[flying.length - 1].end;
          holes.push(i);
          continue;
        }
        map.gone[i] = now + RETURN * (.35 + near * .45 + Math.random() * .2);
        holes.push(i);
        if (flying.length >= MAX || (SHARE < 1 && !opt.img && Math.random() > SHARE)) continue;
        var along = d > 1 ? Math.atan2(dy, dx) : Math.random() * 6.283, turn = along + (Math.random() - .5) * 1.1;
        var speed = SPEED * (.25 + near * .75) * (.45 + Math.random() * .75) * (.6 + energy * .4);
        var big = Math.random(), s = big > .85 ? CELL * 2 : big > .35 ? CELL : CELL / 2;
        /* a few stretch into the thin dashes a bad signal makes */
        flying.push({ x: cx, y: cy, vx: Math.cos(turn) * speed, vy: Math.sin(turn) * speed, s: s, c: Math.random() < COLOURED ? INKS[Math.floor(rnd(0, 3))] : null, w: Math.random() < DASHES ? s * (3 + Math.floor(Math.random() * 5)) : s, end: now + LIFE * (.35 + Math.random() * .65) });
      }
    }
  }
  /* a band of the text near the cursor jumps sideways for a moment */
  function tear(now) {
    if (tears.length >= TEARS || Math.random() > energy * .5) return;
    var h = STEP * (1 + Math.floor(Math.random() * 6));
    tears.push({ y: y + (Math.random() - .5) * REACH * 1.6, h: h, wide: REACH * (.6 + Math.random() * .7), dx: (Math.random() < .5 ? -1 : 1) * STEP * (2 + Math.floor(Math.random() * 9)), end: now + 50 + Math.random() * 110 });
  }
  /* a small image from the page, thrown out of the blast */
  function throwImage(now) {
    if (!sources || sprites.length >= IMG_MAX || now < nextImg || energy < .2) return;
    var ready = sources.filter(function (im) { return im.complete && im.naturalWidth; });
    if (!ready.length) return;
    nextImg = now + IMG_GAP * (1 + Math.random());
    var im = ready[Math.floor(Math.random() * ready.length)], k = IMG_SIZE / Math.max(im.naturalWidth, im.naturalHeight);
    var w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k), turn = Math.random() * 6.283, far = 70 + Math.random() * 130;
    sprites.push({ im: im, w: w, h: h, x0: x, y0: y, x1: x + Math.cos(turn) * far, y1: y + Math.sin(turn) * far, t0: now, k: { seed: rnd(0, 999), split: Math.random() < .5 ? -1 : 1, wave: Math.random() < .5 ? rnd(2, 7) : 0, freq: rnd(.08, .2), crush: rnd(.3, .8) } });
  }
  /* comes out as a badly broken signal, steadies as it flies, then breaks up again and blinks away. The odd frame sticks, like a worn tape */
  function drawImage(sp, now) {
    var t = (now - sp.t0) / IMG_LIFE;
    if (t >= 1) return false;
    if ((t < .1 || t > .9) && Math.random() < .3) return true;
    var fly = 1 - Math.pow(1 - Math.min(1, t / .55), 3);
    var px = Math.round((sp.x0 + (sp.x1 - sp.x0) * fly - sp.w / 2) / CELL) * CELL, py = Math.round((sp.y0 + (sp.y1 - sp.y0) * fly - sp.h / 2) / CELL) * CELL;
    if (!sp.c || Math.random() > .12) paintTape(sp, t, now);
    ctx.globalAlpha = t > .9 ? (1 - t) / .1 : 1;
    ctx.drawImage(sp.c, px - TEAR_OUT, py, sp.w + TEAR_OUT * 2, sp.h);
    ctx.globalAlpha = 1;
    return true;
  }
  function paintTape(sp, t, now) {
    var w = sp.w, h = sp.h, M = TEAR_OUT, ch = channels(sp.im, w, h), RH = 2, k = sp.k;
    if (!sp.c) { tiles(); sp.c = document.createElement('canvas'); sp.c.width = Math.round((w + M * 2) * dpr); sp.c.height = Math.round(h * dpr); sp.events = []; sp.next = 0; }
    var c = sp.c, g = c.getContext('2d');
    /* how broken it is: strong as it comes out, calmer in flight, strong again as it goes */
    var env = t < .2 ? 1 - t / .2 * .7 : t < .7 ? .3 : .3 + (t - .7) / .3 * .7;
    if (now > sp.next) {
      sp.next = now + rnd(20, 90);
      var big = Math.random() < .3, bh = big ? rnd(8, h * .3) : rnd(2, 8), type = Math.random();
      sp.events.push({ y: rnd(-bh / 2, h), h: bh, until: now + rnd(40, 200), s: (Math.random() < .5 ? -1 : 1) * rnd(6, w * .35), streak: type < .3, gap: type > .82, from: Math.random() < .5 ? -1 : 1, seed: rnd(0, 999) });
    }
    sp.events = sp.events.filter(function (e) { return e.until > now; });
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height);
    g.setTransform(dpr, 0, 0, dpr, M * dpr, 0);
    var frame = Math.floor(now / 45), split = (2 + 7 * env) * k.split, gaps = [], streaks = [];
    g.globalCompositeOperation = 'lighter';
    for (var y = 0; y < h; y += RH) {
      var rh = Math.min(RH, h - y), s = wob(y, 5, frame + k.seed) * 6 * env + wob(y, 30, frame * .3 + k.seed) * 5 * env, gap = false;
      if (k.wave) s += Math.sin(y * k.freq + now * .012) * k.wave * env;
      for (var i = 0; i < sp.events.length; i++) {
        var e = sp.events[i];
        if (y + rh > e.y && y < e.y + e.h) { if (e.gap) gap = true; s += e.s * env + wob(y, 3, e.seed + frame) * 10 * env; if (e.streak) streaks.push([y, rh, e.from, w * (.2 + .8 * hash(Math.floor(y / 2) + e.seed)) * env]); }
      }
      if (gap) { gaps.push([y, rh]); continue; }
      s = Math.round(s);
      for (var l = 0; l < 3; l++) slipRow(g, ch.rgb[l], w, y, rh, s + (l === 0 ? -Math.round(split) : l === 2 ? Math.round(split) : 0), M);
    }
    g.globalCompositeOperation = 'source-over';
    gaps.forEach(function (r) { g.fillStyle = '#050505'; g.fillRect(0, r[0], w, r[1]); });
    /* a streak: one pixel of the row stretched into a line shooting out past the edge */
    streaks.forEach(function (r) { var len = r[3], sx = r[2] < 0 ? 2 : w - 3; g.drawImage(ch.plain, sx * dpr, r[0] * dpr, 1, r[1] * dpr, r[2] < 0 ? -M * Math.min(1, len / w) : w - len, r[0], len + M * Math.min(1, len / w), r[1]); });
    /* the tube: static, the scan-line stripes and crushed contrast, then trimmed back to where there is picture */
    if (!sp.mask) { sp.mask = document.createElement('canvas'); sp.mask.width = c.width; sp.mask.height = c.height; }
    var mg = sp.mask.getContext('2d'); mg.clearRect(0, 0, c.width, c.height); mg.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = Math.min(1, env * .6 + .15);
    g.fillStyle = g.createPattern(grain, 'repeat'); g.save(); g.translate(-rnd(0, 128) | 0, -rnd(0, 128) | 0); g.fillRect(-M, 0, w + M * 2 + 128, h + 128); g.restore();
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = .9; g.fillStyle = g.createPattern(crt, 'repeat'); g.fillRect(0, 0, w, h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = k.crush * (.4 + env * .6); g.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(sp.mask, 0, 0);
    g.globalCompositeOperation = 'source-over';
  }
  /* one row of one colour, shifted sideways; it wraps round inside the picture so it never leaves a hole, and the part pushed past an edge also tears out beyond it */
  function slipRow(g, l, w, y, h, s, M) {
    var sx = ((-s) % w + w) % w;
    g.drawImage(l, sx * dpr, y * dpr, (w - sx) * dpr, h * dpr, 0, y, w - sx, h);
    if (sx) g.drawImage(l, 0, y * dpr, sx * dpr, h * dpr, w - sx, y, sx, h);
    var o = Math.min(Math.abs(s), M);
    if (o >= 1 && s > 0) g.drawImage(l, (w - o) * dpr, y * dpr, o * dpr, h * dpr, w, y, o, h);
    if (o >= 1 && s < 0) g.drawImage(l, 0, y * dpr, o * dpr, h * dpr, -o, y, o, h);
  }
  function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  /* the text, with the rows near the cursor out of sync: each row is drawn on its own, with its coloured ghosts either side.
     Everything fades out softly toward the edge of the disturbance, and that edge wanders from row to row, so there is never a straight line where the tape trouble stops */
  function paintText(ox, oy, now) {
    var band = REACH * 1.2, top = Math.max(0, Math.floor(y - band - oy)), bot = Math.min(map.h, Math.ceil(y + band - oy)), RH = 2;
    if (bot <= top) { ctx.drawImage(map.c, ox, oy, map.w, map.h); return; }
    if (top) ctx.drawImage(map.c, 0, 0, map.c.width, top * dpr, ox, oy, map.w, top);
    if (bot < map.h) ctx.drawImage(map.c, 0, bot * dpr, map.c.width, (map.h - bot) * dpr, ox, oy + bot, map.w, map.h - bot);
    var f = Math.floor(now / 50), k = Math.min(1, energy * 1.6);
    for (var r = top; r < bot; r += RH) {
      var h = Math.min(RH, map.h - r), reach = band * (.75 + .25 * (wob(r, 18, mix.seed) + 1) / 2), n = smooth((1 - Math.abs(r + oy - y) / reach) * 1.6) * k;
      var s = (wob(r, 5, f + mix.seed) * mix.tear + wob(r, 30, f * .4 + mix.seed) * 2 + Math.sin(r * mix.freq + now * .012) * mix.wave) * n, g = mix.slip * n;
      if (n > .02) { ctx.drawImage(map.red, 0, r * dpr, map.c.width, h * dpr, ox + s - g, oy + r, map.w, h); ctx.drawImage(map.blue, 0, r * dpr, map.c.width, h * dpr, ox + s + g, oy + r, map.w, h); }
      ctx.drawImage(map.c, 0, r * dpr, map.c.width, h * dpr, ox + s, oy + r, map.w, h);
    }
    /* streaks of signal, then the scan lines cutting through it all */
    /* streaks fade the further they are from the cursor */
    for (var i = 0; i < mix.lines * k; i++) {
      var sy = y + rnd(-band, band);
      ctx.globalAlpha = baseA * smooth((1 - Math.abs(sy - y) / band) * 1.5) * (.4 + Math.random() * .6);
      ctx.fillStyle = Math.random() < .5 ? color : INKS[Math.floor(rnd(0, 3))];
      ctx.fillRect(x + rnd(-REACH, REACH), sy, rnd(30, REACH * 1.5), Math.random() < .7 ? 1 : 2);
    }
    ctx.globalAlpha = baseA;
    /* the scan lines: a soft patch around the cursor rather than a full-width block. Each line fades out at both ends and toward the top and bottom of the patch, and its length and centre drift a little from line to line, so the patch has a ragged, uneven edge */
    if (k > .02) {
      ctx.globalCompositeOperation = 'destination-out';
      for (var l = Math.floor((oy + top) / 3) * 3; l < oy + bot; l += 3) {
        var v = smooth((1 - Math.abs(l - y) / (band * (.7 + .3 * (wob(l, 14, mix.seed + f * .15) + 1) / 2))) * 1.4);
        if (v < .02) continue;
        var hw = REACH * (1.15 + .45 * wob(l, 9, mix.seed + 7)), cx = x + wob(l, 24, mix.seed + 3) * REACH * .25, a = .4 * k * v;
        var grad = ctx.createLinearGradient(cx - hw, 0, cx + hw, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(.5, 'rgba(0,0,0,' + a.toFixed(3) + ')'); grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(Math.max(ox, cx - hw), l, Math.min(ox + map.w, cx + hw) - Math.max(ox, cx - hw), 1);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  function frame(now) {
    raf = 0;
    if (!map) return;
    /* the text's own reveal takes over if it replays */
    if (!ready()) { stop(); return; }
    var dt = Math.min(now - last, 50) / 1000; last = now;
    var box = host.getBoundingClientRect();
    if (now - lastSeed > 70) { seed++; lastSeed = now; }
    energy *= Math.pow(.02, dt);
    if (opt.img) { glow = energy > .05 ? Math.min(1, glow + dt / FADE_IN) : Math.max(0, glow - dt / FADE_OUT); baseA = baseOp + (1 - baseOp) * smooth(glow); }
    if (energy > .05 && (!BACK || now - movedAt < B_STILL)) { blast(now, box); tear(now); throwImage(now); }
    holes = holes.filter(function (i) { return map.gone[i] > now; });
    tears = tears.filter(function (b) { return b.end > now; });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    var ox = box.left - PAD, oy = box.top - PAD;
    /* the footer name: the picture, its tears and its holes stay inside the strip that shows it; the flying pixels can leave it */
    if (map.cut) { var ct = Math.max(oy + map.cut.t, shownFrom()); ctx.save(); ctx.beginPath(); ctx.rect(ox + map.cut.l, ct, map.cut.r - map.cut.l, Math.max(0, oy + map.cut.b - ct)); ctx.clip(); }
    ctx.globalAlpha = baseA;
    paintText(ox, oy, now);
    ctx.globalAlpha = baseA;
    tears.forEach(function (b) {
      var sx = Math.max(0, x - b.wide - ox), sy = Math.max(0, b.y - oy), sw = Math.min(map.w - sx, b.wide * 2), sh = Math.min(map.h - sy, b.h);
      if (sw <= 0 || sh <= 0) return;
      ctx.clearRect(ox + sx, oy + sy, sw, sh);
      ctx.drawImage(map.c, sx * dpr, sy * dpr, sw * dpr, sh * dpr, ox + sx + b.dx, oy + sy, sw, sh);
    });
    /* blown-out parts of the letters blink back for a frame now and then. The holes go right through to the page, with only their edges softened */
    var S = prep(), hs = S.hole;
    hs.g.fillStyle = '#000';
    for (var h = 0; h < holes.length; h++) {
      if (!BACK && Math.random() < .06) continue;
      var hx = ox + (holes[h] % map.cols) * CELL, hy = oy + Math.floor(holes[h] / map.cols) * CELL;
      hs.g.fillRect(hx, hy, CELL, CELL); grow(hs, hx, hy, CELL, CELL);
    }
    finish(hs, 'destination-out', HOLE_BLUR, null, 3);
    if (map.cut) ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    /* static around the cursor, as thick as the blast is busy, redrawn at random every frame */
    var specks = Math.min(NOISE, Math.floor((holes.length + (BACK ? 0 : flying.length)) * .09));
    for (var n = 0; n < specks; n++) {
      var a = Math.random() * 6.283, d = REACH * 1.25 * Math.sqrt(Math.random()), s = Math.random() < .12 ? Math.min(CELL, STEP) : Math.random() < .5 ? 2 : 1;
      ctx.globalAlpha = .2 + Math.random() * .8;
      ctx.fillRect(Math.round((x + Math.cos(a) * d) / 2) * 2, Math.round((y + Math.sin(a) * d) / 2) * 2, s, s);
    }
    ctx.globalAlpha = 1;
    sprites = sprites.filter(function (sp) { return drawImage(sp, now); });
    var P = S.bits.g;
    P.fillStyle = color;
    if (BACK) flyBack(ox, oy, now, P);
    var keep = Math.pow(DRAG, dt);
    if (!BACK) flying = flying.filter(function (p) {
      if (p.end <= now) return false;
      p.vx *= keep; p.vy = p.vy * keep + GRAVITY * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (Math.random() < FLICKER) return true;
      /* snapped to the grid, so they travel in little jumps like pixels rather than gliding, and some skip sideways */
      var skip = Math.random() < .16 ? (Math.random() < .5 ? -1 : 1) * CELL * (1 + Math.floor(Math.random() * 4)) : 0;
      P.fillStyle = p.c || color;
      var fx = Math.round(p.x / CELL) * CELL + skip, fy = Math.round(p.y / CELL) * CELL;
      P.fillRect(fx, fy, p.w, p.s); grow(S.bits, fx, fy, p.w, p.s);
      return true;
    });
    finish(S.bits, 'source-over', BIT_BLUR, S.gb);
    if (energy > .05 || holes.length || flying.length || sprites.length || glow > 0) { raf = requestAnimationFrame(frame); return; }
    stop();
  }
  /* out fast, slowing to a hang, then home on a curve, landing exactly on the cell each came from. Its hole closes as it lands. They move on the text's own grid, so they click into place,
     and they lose their colour, stretch and flicker as they get close */
  function flyBack(ox, oy, now, P) {
    var n = 0, bits = sheets.bits;
    P.globalAlpha = baseA;
    for (var k = 0; k < flying.length; k++) {
      var p = flying[k];
      if (p.end <= now) continue;
      flying[n++] = p;
      var out = (1 - Math.exp(-B_DRAG * (now - p.t0) / 1000)) / B_DRAG, h = Math.max(0, Math.min(1, (now - p.turn) / (p.end - p.turn)));
      h = h * h * h * (h * (h * 6 - 15) + 10);
      if (Math.random() < FLICKER * (1 - h)) continue;
      var dx = p.vx * out * (1 - h), dy = p.vy * out * (1 - h), a = p.curl * h, ca = Math.cos(a), sa = Math.sin(a), near = h > .75;
      var gx = Math.round((dx * ca - dy * sa) / CELL) * CELL, gy = Math.round((dx * sa + dy * ca) / CELL) * CELL;
      if (h < .5 && Math.random() < .12) gx += (Math.random() < .5 ? -1 : 1) * CELL * (1 + Math.floor(Math.random() * 3));
      var s = near ? CELL : p.s, c = h < .6 && p.c || color;
      if (P.fillStyle !== c) P.fillStyle = c;
      var fx = ox + (p.i % map.cols) * CELL + gx, fy = oy + Math.floor(p.i / map.cols) * CELL + gy, fw = h < .4 && p.w ? p.w : s;
      P.fillRect(fx, fy, fw, s); grow(bits, fx, fy, fw, s);
    }
    flying.length = n;
    P.globalAlpha = 1;
  }
  function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  /* only over the text itself, or just beside it, and never when the pointer is on something else on top of it */
  document.addEventListener('mousemove', function (e) {
    var nx = e.clientX, ny = e.clientY, moved = Math.sqrt((nx - x) * (nx - x) + (ny - y) * (ny - y));
    x = nx; y = ny;
    if (broken || !ready() || !section.contains(e.target) || (e.target.closest && e.target.closest('a, button'))) return;
    var box = host.getBoundingClientRect();
    if (nx < box.left - 24 || nx > box.right + 24 || ny < box.top - 24 || ny > box.bottom + 24 || ny < shownFrom()) return;
    if (opt.img ? !picReady() : (!document.fonts || document.fonts.status !== 'loaded')) return;
    loadSources();
    if (!map || Math.abs(map.bw - box.width) > 1 || Math.abs(map.bh - box.height) > 1) { if (on) stop(); build(); }
    movedAt = performance.now();
    energy = Math.min(1, energy + moved / 90);
    if (energy > .05) { start(); run(); }
  }, { passive: true });
  addEventListener('resize', function () { if (on) stop(); map = null; if (layer.classList.contains('is-on')) size(); });
  addEventListener('pagehide', stop);
  }
});
