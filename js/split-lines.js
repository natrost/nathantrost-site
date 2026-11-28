/* Body copy reveals line by line: every piece of text the early setup marks to fade in (js/site-early.js, .nt-fade) is split into its
   real lines with GSAP SplitText, and each line fades in, drifting up a few pixels, in turn as the block comes on screen, replaying after
   scrolling back up past it like the fade it replaces. Lines re-split when the width changes or the fonts finish loading, and any line that ends up too wide is split again.
   Needs gsap and SplitText loaded before it; without them, or with reduced motion, the plain fade stays */
(function () {
  var root = document.documentElement;
  function done() { root.classList.remove('nt-split-wait'); }
  if (!window.gsap || !window.SplitText || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
  gsap.registerPlugin(SplitText);

  var FADE_AT = '12%';  /* how far up the screen a block must come before its lines rise, as for the fade */
  var DURATION = 1.3;   /* seconds each line takes */
  var STAGGER = 0.1;    /* seconds between lines */
  var BLOCK_STAGGER = 0.09, MAX_DELAY = 0.45; /* blocks arriving together go top to bottom */
  var EASE = 'power2.out';
  var SHIFT = 6;        /* px each line drifts up as it fades in */
  var HIDDEN = { opacity: 0, y: SHIFT }, SHOWN = { opacity: 1, y: 0 };

  /* a line split before the Adobe fonts (or the final layout) arrived can end up wider than its box. Whenever the fonts or the
     page settle, any block with such a line is split again. A block whose box is sized by its own text can change width when it is
     split, so its lines never fit; if a fresh split still does not fit, that block goes back to its plain text and the whole-block fade */
  var splits = [];
  /* each split line is kept on one row (site.css), since joined words can come out a hair wider than SplitText measured them;
     a line that sticks out of its box by more than that means the split does not fit */
  function wraps(line) { return line.scrollWidth > line.clientWidth + 3; }
  function check() {
    splits.forEach(function (it) {
      var s = it.split, el = it.el;
      if (it.plain || !s.lines) return;
      if (!s.lines.some(wraps)) { it.retried = false; return; }
      if (!it.retried) { it.retried = true; s.split(); return; }
      it.plain = true;
      s.revert();
      el._ntLines = [];
      el.classList.remove('nt-lines');
    });
  }
  var pending = 0;
  function checkSoon() { clearTimeout(pending); pending = setTimeout(check, 60); }

  /* SplitText turns line breaks into line ends but drops the blank lines that two or more in a row make, so paragraphs ran together.
     Before splitting, note how each paragraph after such a run begins and how many blank lines came before it; after each split the
     line that begins that way gets the same gap back as a top margin */
  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function paragraphs(el) {
    var out = [], run = 0, walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), n, grab = null;
    while ((n = walk.nextNode())) {
      if (n.nodeName === 'BR') { if (grab) { out.push(grab); grab = null; } run++; continue; }
      if (n.nodeType !== 3 || !norm(n.data)) continue;
      if (run > 1 && !grab) grab = { start: '', gap: run - 1 };
      if (grab) { grab.start = norm(grab.start + ' ' + n.data); if (grab.start.length >= 24) { out.push(grab); grab = null; } }
      run = 0;
    }
    if (grab) out.push(grab);
    return out;
  }
  function addGaps(el, lines, paras) {
    var cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2, from = 0;
    lines.forEach(function (l) { l.style.marginTop = ''; });
    paras.forEach(function (p) {
      var want = p.start.slice(0, 24);
      for (var i = Math.max(from, 1); i < lines.length; i++) {
        var t = norm(lines[i].textContent), k = Math.min(want.length, t.length);
        if (k >= 6 && t.slice(0, k) === want.slice(0, k)) { lines[i].style.marginTop = (p.gap * lh) + 'px'; from = i + 1; return; }
      }
    });
  }

  function start() {
    /* a flex or grid box would lay each split line out as its own item (a case study's client line came out one word per row), so those keep the plain whole-block fade */
    var els = Array.prototype.slice.call(document.querySelectorAll('.nt-fade')).filter(function (el) { return !/flex|grid/.test(getComputedStyle(el).display); });
    els.forEach(function (el) {
      el._ntShown = false;
      var it = { el: el }, paras = paragraphs(el);
      /* the split lines stay readable to screen readers (aria: 'none'). SplitText's own way, hiding the lines and putting the text in a
         label on the block, is not read out by every screen reader, since the block is a plain div */
      it.split = SplitText.create(el, {
        type: 'lines', linesClass: 'nt-line', autoSplit: true, aria: 'none',
        onSplit: function (self) {
          if (it.plain) return;
          el._ntLines = self.lines;
          el.classList.add('nt-lines');
          if (paras.length) addGaps(el, self.lines, paras);
          gsap.set(self.lines, el._ntShown ? SHOWN : HIDDEN);
        }
      });
      splits.push(it);
    });
    done();
    if (document.fonts) { document.fonts.addEventListener('loadingdone', checkSoon); document.fonts.ready.then(checkSoon); }
    /* the Adobe kit marks the page wf-active once its fonts are in */
    new MutationObserver(checkSoon).observe(root, { attributes: true, attributeFilter: ['class'] });
    addEventListener('load', checkSoon);
    addEventListener('resize', checkSoon);
    setTimeout(check, 1500); setTimeout(check, 4000);

    var rise = new IntersectionObserver(function (entries) {
      entries.filter(function (en) { return en.isIntersecting && !en.target._ntShown && !en.target.closest('.nt-hold'); })
        .sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left; })
        .forEach(function (en, i) {
          var el = en.target;
          el._ntShown = true;
          gsap.to(el._ntLines, { opacity: 1, y: 0, duration: DURATION, ease: EASE, stagger: STAGGER, delay: Math.min(i * BLOCK_STAGGER, MAX_DELAY), overwrite: true });
        });
    }, { rootMargin: '0px 0px -' + FADE_AT + ' 0px' });
    /* hidden again, instantly, once it is fully back below the screen */
    var sink = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting || !en.target._ntShown) return;
        var bottom = en.rootBounds ? en.rootBounds.bottom : innerHeight;
        if (en.boundingClientRect.top < bottom) return;
        en.target._ntShown = false;
        gsap.killTweensOf(en.target._ntLines);
        gsap.set(en.target._ntLines, HIDDEN);
      });
    });
    els.forEach(function (el) { rise.observe(el); sink.observe(el); });
    /* held by the homepage intro: looked at again once let go (js/site-early.js) */
    (window.__ntRehooks = window.__ntRehooks || []).push(function (el) { if (els.indexOf(el) >= 0) { rise.unobserve(el); rise.observe(el); } });
  }
  /* lets the homepage intro show a block's lines at once (it types the "Hi" line out its own way) */
  window.__ntShowLines = function (el) {
    el._ntShown = true;
    if (el._ntLines) { gsap.killTweensOf(el._ntLines); gsap.set(el._ntLines, SHOWN); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
