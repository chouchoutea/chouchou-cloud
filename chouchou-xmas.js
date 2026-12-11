/* ChouChou Tea - Christmas touches. Snow (hero, footer), a Santa beret on the mascots, footer garland.
   Runs once per section iframe. Turns itself off outside the season. Never throws. */
(function () {
  'use strict';
  try {
    if (window.__cxXmas) return;
    window.__cxXmas = 1;

    var CONFIG = {
      enabled: true,                 // false = kill switch
      tz: 'America/Denver',
      start: [12, 1], end: [12, 29],  // [month, day], inclusive -> last day Dec 29, OFF from Dec 30
      snow: {                        // caps = [>=1024px, >=600px, <600px]; false = off
        hero:   { caps: [70, 45, 28], size: [3, 7], alpha: [0.55, 0.9], speed: [18, 42], halo: true },
        footer: { caps: [60, 40, 24], size: [2, 5], alpha: [0.5, 0.95], speed: [20, 48], halo: false }
      },
      // Mascot accents. kind 'beret' = red Santa beret drawn exactly over the black beret (ears stay
      // free); x / y / w = the black beret's box (incl. the top nub) as fractions of the DRAWN mascot
      // picture: left/width, top/height, width/width. Measure once in any image editor.
      // kind 'holly' = small holly sprig pinned on the beret (x / y = sprig top-left, w = sprig width) -
      // forgiving fallback if a picture's beret has a different shape. false = nothing on that mascot.
      hats: {
        hero:   false,  // special-edition.png is a drinks photo, not the bunny - no accent there
        loc:    { kind: 'beret', x: 0.266, y: 0.238, w: 0.326 },  // mascot-07 (full 2087px canvas)
        footer: { kind: 'beret', x: 0.267, y: 0.234, w: 0.356 }   // mascot-03 (full 2087px canvas)
      },
      garland: true
    };

    var NS = 'http://www.w3.org/2000/svg';
    var stats = { section: null, running: false, frames: 0, flakes: 0, hats: 0 };
    var debug = false;
    function log() {
      if (!debug || !window.console) return;
      try { console.info.apply(console, ['[cx]'].concat([].slice.call(arguments))); } catch (e) {}
    }
    function guard(name, fn) {
      try { fn(); } catch (e) { log(name + ' failed', e && e.message); }
    }
    function debounce(fn, ms) {
      var t = 0;
      return function () { clearTimeout(t); t = setTimeout(fn, ms); };
    }
    function lerp(r, t) { return r[0] + (r[1] - r[0]) * t; }

    // ---------- 1. gates ----------
    var topSearch = '';
    try { topSearch = window.top.location.search; } catch (e) { topSearch = window.location.search; }
    var forced = null;
    var xm = /[?&]xmas=([01]|debug)(?:&|$)/.exec(topSearch);
    try {
      if (xm) window.sessionStorage.setItem('cxXmas', xm[1]);
      forced = window.sessionStorage.getItem('cxXmas');
    } catch (e) { forced = xm ? xm[1] : null; }
    if (forced === '0') return;
    if (forced === 'debug') debug = true;
    var isForced = forced === '1' || forced === 'debug';
    if (CONFIG.enabled === false && !isForced) return;

    if (!isForced) {
      var md = 0, nm = /[?&]cxnow=(\d{4})-(\d{1,2})-(\d{1,2})(?:&|$)/.exec(topSearch);
      if (nm) {
        md = (+nm[2]) * 100 + (+nm[3]);
      } else {
        try {
          var parts = new Intl.DateTimeFormat('en-US', { timeZone: CONFIG.tz, month: 'numeric', day: 'numeric' }).formatToParts(new Date());
          var pm = 0, pd = 0;
          for (var i = 0; i < parts.length; i++) {
            if (parts[i].type === 'month') pm = +parts[i].value;
            if (parts[i].type === 'day') pd = +parts[i].value;
          }
          md = pm * 100 + pd;
        } catch (e) {
          var now = new Date();
          md = (now.getMonth() + 1) * 100 + now.getDate();
        }
      }
      var s = CONFIG.start[0] * 100 + CONFIG.start[1];
      var e2 = CONFIG.end[0] * 100 + CONFIG.end[1];
      var on = s <= e2 ? (md >= s && md <= e2) : (md >= s || md <= e2);
      if (!on) return;
    }

    // ---------- 2. CSS ----------
    var CSS = [
      'html.cx-on .cx-host{isolation:isolate}',
      'html.cx-on .cx-rel{position:relative}',
      'html.cx-on .cx-snow{position:absolute;top:0;left:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:0;transition:opacity 1.2s}',
      'html.cx-on .cx-snow--in{opacity:1}',
      'html.cx-on .cx-hat{position:absolute;pointer-events:none;line-height:0;transition:opacity .3s}',
      'html.cx-on .cx-hat--wait{opacity:0}',
      'html.cx-on .cx-hat__svg{display:block;width:100%;height:auto;overflow:visible}',
      'html.cx-on .cx-garland{position:absolute;top:0;left:0;right:0;height:40px;pointer-events:none;z-index:1;overflow:hidden}',
      'html.cx-on .cx-garland--compact{height:26px}',
      'html.cx-on .cx-garland__wire{display:block;width:100%;height:40px;fill:none;stroke:rgba(234,243,220,.35);stroke-width:1.5px}',
      'html.cx-on .cx-garland--compact .cx-garland__wire{height:26px}',
      'html.cx-on .cx-bulb{position:absolute;top:23px;width:8px;height:11px;transform:translateX(-50%);border-radius:50% 50% 45% 45%;background:currentColor;box-shadow:0 0 8px currentColor;opacity:.55;animation:cx-twinkle 2.4s ease-in-out infinite}',
      'html.cx-on .cx-garland--compact .cx-bulb{top:13px;width:6px;height:8px}',
      'html.cx-on .cx-bulb:before{content:"";position:absolute;left:50%;top:-3px;width:4px;height:3px;margin-left:-2px;background:#6B5A60}',
      '@keyframes cx-twinkle{0%,100%{opacity:.55}50%{opacity:1}}',
      // the beret copies the mascot's own float animation, so it is NOT stopped here (it must follow the head)
      '@media (prefers-reduced-motion: reduce){html.cx-on .cx-bulb{animation:none !important;opacity:1}html.cx-on .cx-snow{display:none}}',
      '@media print{html.cx-on [class^="cx-"]{display:none !important}}'
    ].join('\n');

    // ---------- 3. snow ----------
    function makeSprite(halo) {
      var c = document.createElement('canvas');
      c.width = 32; c.height = 32;
      var g = c.getContext('2d'), gr;
      if (halo) {
        gr = g.createRadialGradient(16, 17.5, 0, 16, 17.5, 16);
        gr.addColorStop(0, 'rgba(90,105,76,0.22)');
        gr.addColorStop(1, 'rgba(90,105,76,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
        gr = g.createRadialGradient(16, 16, 0, 16, 16, 12);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.8, 'rgba(255,255,255,1)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      } else {
        gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.45, 'rgba(255,255,255,0.9)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      }
      return c;
    }

    function createSnow(root, opts) {
      if (!('IntersectionObserver' in window)) return;
      var canvas = document.createElement('canvas');
      canvas.className = 'cx-snow';
      canvas.setAttribute('aria-hidden', 'true');
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      var sprite = makeSprite(opts.halo);
      var w = root.clientWidth, h = root.clientHeight;
      var flakes = [], visible = false, raf = 0, last = 0, skip = 0, fadedIn = false;
      canvas.width = w; canvas.height = h;
      root.classList.add('cx-host');
      root.insertBefore(canvas, root.firstChild);

      function capFor() {
        var iw = window.innerWidth;
        return opts.caps[iw >= 1024 ? 0 : (iw >= 600 ? 1 : 2)];
      }
      function target() { return Math.min(capFor(), Math.round(w * h / 14000)); }
      function mk(x, y) {
        var d = Math.random();
        return {
          x: x, y: y, size: lerp(opts.size, d), vy: lerp(opts.speed, d), alpha: lerp(opts.alpha, d),
          amp: 8 + Math.random() * 14, freq: 0.3 + Math.random() * 0.5, phase: Math.random() * 6.283
        };
      }
      function fill() {
        var n = target();
        while (flakes.length < n) flakes.push(mk(Math.random() * w, Math.random() * h));
        if (flakes.length > n) flakes.length = n;
        stats.flakes = flakes.length;
      }
      fill();

      function frame(now) {
        raf = 0;
        if (!visible) return;
        raf = requestAnimationFrame(frame);
        if (w < 600) { skip ^= 1; if (skip) return; }
        var dt = Math.min(now - last, 50) / 1000;
        last = now;
        var t = now / 1000;
        ctx.clearRect(0, 0, w, h);
        for (var i = 0; i < flakes.length; i++) {
          var f = flakes[i];
          f.y += f.vy * dt;
          if (f.y > h + f.size) { f.y = -f.size; f.x = Math.random() * w; }
          var dx = f.x + Math.sin(t * f.freq * 6.283 + f.phase) * f.amp;
          ctx.globalAlpha = f.alpha;
          ctx.drawImage(sprite, dx - f.size, f.y - f.size, f.size * 2, f.size * 2);
        }
        stats.frames++;
        if (!fadedIn) { fadedIn = true; canvas.classList.add('cx-snow--in'); }
      }
      function start() {
        if (raf || !visible || document.hidden) return;
        last = performance.now();
        stats.running = true;
        raf = requestAnimationFrame(frame);
      }
      function stop() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0; stats.running = false;
      }
      var io = new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible) start(); else stop();
      }, { rootMargin: '100px' });
      io.observe(root);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) stop(); else start();
      });
      window.addEventListener('resize', debounce(function () {
        var nw = root.clientWidth, nh = root.clientHeight;
        if (!nw || !nh || (nw === w && nh === h)) return;
        var sx = w ? nw / w : 1, sy = h ? nh / h : 1;
        for (var i = 0; i < flakes.length; i++) { flakes[i].x *= sx; flakes[i].y *= sy; }
        w = nw; h = nh; canvas.width = w; canvas.height = h;
        fill();
      }, 200));
    }

    // ---------- 4. hats ----------
    function svgEl(tag, attrs) {
      var el = document.createElementNS(NS, tag);
      for (var k in attrs) if (attrs.hasOwnProperty(k)) el.setAttribute(k, attrs[k]);
      return el;
    }
    // Santa beret, traced from the mascot's beret. viewBox unit = 1/100 of the beret width, 4 units margin.
    var BERET = 'M98.0 28.0C96.2 25.5 92.7 22.1 89.0 20.0C85.3 17.9 79.8 16.5 76.0 15.6C72.2 14.7 69.2 14.7 66.0 14.6C62.8 14.5 59.9 14.7 57.0 15.0C54.1 15.3 52.0 15.5 48.8 16.4C45.6 17.3 42.2 18.5 38.0 20.5C33.8 22.5 27.5 25.6 23.5 28.6C19.5 31.6 16.5 35.4 14.0 38.4C11.5 41.4 10.1 43.9 8.4 46.8C6.8 49.6 5.4 52.2 4.1 55.5C2.8 58.8 1.1 63.4 0.5 66.8C-0.1 70.2 0.1 73.8 0.3 76.0C0.5 78.2 0.9 79.0 1.8 80.3C2.7 81.6 4.2 83.2 5.6 84.1C7.0 85.0 8.3 85.5 10.2 85.7C12.1 85.9 14.6 85.9 16.9 85.4C19.2 84.9 20.5 85.1 24.0 82.9C27.5 80.7 33.3 75.7 38.0 72.0C42.7 68.3 46.7 63.2 52.4 60.6C58.1 58.0 65.4 57.7 72.0 56.5C78.6 55.3 87.6 54.4 91.8 53.2C96.0 52.0 96.1 51.3 97.2 49.5C98.3 47.7 98.2 44.9 98.6 42.5C99.0 40.1 99.8 37.4 99.7 35.0C99.6 32.6 99.8 30.5 98.0 28.0Z';
    var LEAF = 'M0 0C4-3 6-9 12-8C12-4 17-3 20-6C21-2 26 0 30-2C28 2 30 6 34 7C29 9 27 12 28 16C24 13 19 14 17 17C15 13 10 12 6 13C8 9 5 5 0 0Z';
    function hatSvg(kind) {
      var svg = svgEl('svg', { viewBox: kind === 'holly' ? '0 0 60 44' : '-4 -4 108 96', 'aria-hidden': 'true', focusable: 'false' });
      svg.setAttribute('class', 'cx-hat__svg');
      function add(tag, attrs) {   // black line-art defaults, like the mascot drawing
        var o = { stroke: '#000', 'stroke-linejoin': 'round', 'stroke-linecap': 'round', fill: 'none' };
        for (var k in attrs) o[k] = attrs[k];
        return svg.appendChild(svgEl(tag, o));
      }
      if (kind === 'holly') {
        var leaves = [['translate(28 26) rotate(-150)', '#8FC06A'], ['translate(30 26) rotate(-20)', '#A9D18A']];
        for (var i = 0; i < 2; i++) {
          var g = svgEl('g', { transform: leaves[i][0] });
          g.appendChild(svgEl('path', { d: LEAF, fill: leaves[i][1], stroke: '#000', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
          g.appendChild(svgEl('path', { d: 'M2 1C10 2 20 4 30 6', fill: 'none', stroke: '#000', 'stroke-width': 1.4 }));
          svg.appendChild(g);
        }
        var berries = [[24, 28], [33, 30], [28, 35]];
        for (var j = 0; j < 3; j++) {
          add('circle', { cx: berries[j][0], cy: berries[j][1], r: 5, fill: '#D63A3F', 'stroke-width': 1.8 });
          add('circle', { cx: berries[j][0] - 1.6, cy: berries[j][1] - 1.6, r: 1.4, fill: '#fff', stroke: 'none' });
        }
        return svg;
      }
      var trim = 'M3 80C10 88 20 84 26 80C36 72 44 64 54 60C68 56 84 55 95 51';
      add('path', { d: BERET, fill: '#D63A3F', 'stroke-width': 2.4 });                                // red beret
      add('path', { d: 'M14 50C30 32 55 24 80 24', stroke: 'rgba(255,255,255,.18)', 'stroke-width': 4 }); // sheen
      add('path', { d: trim, 'stroke-width': 12.5 });                                                  // fur trim outline
      add('path', { d: trim, stroke: '#F9F9F7', 'stroke-width': 9.5 });                                // fur trim
      add('circle', { cx: 52, cy: 8, r: 9, fill: '#F9F9F7', 'stroke-width': 2.4 });                    // pom over the nub
      return svg;
    }

    // Box of the picture actually drawn inside the <img> (handles object-fit / object-position).
    function drawnBox(img) {
      var W = img.offsetWidth, H = img.offsetHeight, nw = img.naturalWidth, nh = img.naturalHeight;
      var cs = getComputedStyle(img), fit = cs.objectFit || 'fill';
      var box = { x: 0, y: 0, w: W, h: H };
      if (!nw || !nh || fit === 'fill') return box;
      var sc = fit === 'none' ? 1 : (fit === 'cover' ? Math.max(W / nw, H / nh) : Math.min(W / nw, H / nh));
      if (fit === 'scale-down') sc = Math.min(1, sc);
      box.w = nw * sc; box.h = nh * sc;
      var pos = (cs.objectPosition || '50% 50%').split(' ');
      function off(v, free) {
        if (!v) return free / 2;
        if (v.indexOf('%') > 0) return free * parseFloat(v) / 100;
        return parseFloat(v) || 0;
      }
      box.x = off(pos[0], W - box.w);
      box.y = off(pos[1], H - box.h);
      return box;
    }

    function placeHat(img, cfg, root) {
      if (!img || !cfg) return;
      var op = img.offsetParent;
      if (!op || op === document.body || op === document.documentElement) {
        op = img.parentElement;
        op.classList.add('cx-rel');
      }
      var kind = cfg.kind === 'holly' ? 'holly' : 'beret';
      var hat = document.createElement('span');
      hat.className = 'cx-hat cx-hat--wait';
      hat.setAttribute('aria-hidden', 'true');
      hat.appendChild(hatSvg(kind));
      hat.style.zIndex = String((parseInt(getComputedStyle(img).zIndex, 10) || 0) + 1);
      if (img.parentNode === op && img.nextSibling) op.insertBefore(hat, img.nextSibling);
      else op.appendChild(hat);
      stats.hats++;

      // The accent lies inside the mascot's own box, so it is clipped exactly like the mascot: no clip guard.
      function layout() {
        var W = img.offsetWidth, H = img.offsetHeight;
        if (!W) return;
        var b = drawnBox(img);
        var bw = cfg.w * b.w, m = kind === 'beret' ? 0.04 * bw : 0;  // 4-unit SVG margin around the beret
        var left = img.offsetLeft + b.x + cfg.x * b.w - m, top = img.offsetTop + b.y + cfg.y * b.h - m;
        hat.style.width = (bw + 2 * m) + 'px';
        hat.style.left = left + 'px';
        hat.style.top = top + 'px';
        // mascot centre in hat coordinates, so rotate/scale in the float keyframes moves both the same way
        hat.style.transformOrigin = (img.offsetLeft + W / 2 - left) + 'px ' + (img.offsetTop + H / 2 - top) + 'px';
      }
      layout();
      img.addEventListener('load', layout);
      window.addEventListener('resize', debounce(layout, 150));
      if ('ResizeObserver' in window) { try { new ResizeObserver(debounce(layout, 50)).observe(img); } catch (e) {} }

      // Float sync: always mirror the mascot's computed animation, also under reduced motion. If the site keeps
      // the mascot floating, the beret must float with it; if the site stops it, there is nothing to copy.
      var cs = getComputedStyle(img);
      if (cs.animationName && cs.animationName !== 'none') {
        var props = ['animationName', 'animationDuration', 'animationTimingFunction', 'animationDelay',
          'animationDirection', 'animationIterationCount', 'animationFillMode'];
        for (var i = 0; i < props.length; i++) hat.style[props[i]] = cs[props[i]];
        var a = img.getAnimations ? img.getAnimations()[0] : null;
        var b = hat.getAnimations ? hat.getAnimations()[0] : null;
        if (a && b && a.startTime != null) {
          b.startTime = a.startTime;
        } else {
          var saved = {};
          for (var j = 0; j < props.length; j++) saved[props[j]] = hat.style[props[j]];
          img.style.animation = 'none'; hat.style.animation = 'none';
          void img.offsetWidth;
          img.style.animation = '';
          if (img.getAttribute('style') === '') img.removeAttribute('style');
          for (var k in saved) hat.style[k] = saved[k];
        }
      }

      // reveal-wait: show only once the mascot itself is visible (.reveal -> .is-visible)
      var done = false, mo = null;
      function check() {
        if (done) return;
        if (!(img.complete && img.naturalWidth > 0)) return;
        var el = img;
        while (el && el.nodeType === 1) {
          var c = getComputedStyle(el);
          if (parseFloat(c.opacity) < 0.99 || c.visibility === 'hidden') return;
          if (el === root) break;
          el = el.parentElement;
        }
        done = true;
        layout();
        hat.classList.remove('cx-hat--wait');
        if (mo) mo.disconnect();
      }
      if ('MutationObserver' in window) {
        mo = new MutationObserver(function () {
          setTimeout(check, 100); setTimeout(check, 1200);
        });
        mo.observe(root, { attributes: true, attributeFilter: ['class'], subtree: true });
      }
      img.addEventListener('load', check);
      check();
    }

    // ---------- 5. garland ----------
    function createGarland(footer, cta) {
      var garland = null, cur = '';
      var colors = ['#E89BAB', '#BFD9A4', '#F6EBC8', '#D0566B'];
      function build() {
        var gap = cta.getBoundingClientRect().top - footer.getBoundingClientRect().top;
        var mode = gap >= 48 ? 'n' : (gap >= 26 ? 'c' : 'x');
        var fw = footer.clientWidth;
        var N = Math.max(6, Math.min(16, Math.round(fw / 90)));
        var key = mode + N;
        if (key === cur) return;
        cur = key;
        if (garland && garland.parentNode) garland.parentNode.removeChild(garland);
        garland = null;
        if (mode === 'x') { log('garland skipped, gap', gap); return; }
        var compact = mode === 'c';
        garland = document.createElement('div');
        garland.className = 'cx-garland' + (compact ? ' cx-garland--compact' : '');
        garland.setAttribute('aria-hidden', 'true');
        var vh = compact ? 26 : 40, ctrl = compact ? 24 : 44;
        var svg = svgEl('svg', { viewBox: '0 0 ' + (N * 100) + ' ' + vh, preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
        svg.setAttribute('class', 'cx-garland__wire');
        var d = 'M0 4';
        for (var i = 0; i < N; i++) d += ' Q' + (i * 100 + 50) + ' ' + ctrl + ' ' + (i * 100 + 100) + ' 4';
        svg.appendChild(svgEl('path', { d: d, 'vector-effect': 'non-scaling-stroke' }));
        garland.appendChild(svg);
        for (var n = 0; n < N; n++) {
          var bulb = document.createElement('span');
          bulb.className = 'cx-bulb';
          bulb.style.left = ((n + 0.5) / N * 100) + '%';
          bulb.style.color = colors[n % 4];
          bulb.style.animationDelay = ((n * 0.37) % 2.4) + 's';
          garland.appendChild(bulb);
        }
        footer.appendChild(garland);
      }
      build();
      window.addEventListener('resize', debounce(build, 200));
    }

    // ---------- 6. init ----------
    function init() {
      var hero = document.querySelector('.hero'), loc = document.querySelector('.visit-card'),
        footer = document.querySelector('.footer');
      var section = null, root = null;
      if (hero && hero.querySelector('.hero__inner')) { section = 'hero'; root = hero; }
      else if (loc) { section = 'loc'; root = loc.closest ? (loc.closest('.loc') || loc) : loc; }
      else if (footer && footer.querySelector('.footer__cta')) { section = 'footer'; root = footer; }
      if (!section) return;
      stats.section = section;
      window.__cxStats = stats;

      var st = document.createElement('style');
      st.id = 'cx-style';
      st.appendChild(document.createTextNode(CSS));
      document.head.appendChild(st);
      document.documentElement.classList.add('cx-on');

      var reduced = false;
      try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
      log('init', section, 'reduced=' + reduced);

      if (section === 'hero') {
        if (CONFIG.snow.hero && !reduced) guard('hero snow', function () { createSnow(hero, CONFIG.snow.hero); });
        guard('hero hat', function () { placeHat(hero.querySelector('img.hero__mascot'), CONFIG.hats.hero, hero); });
      } else if (section === 'loc') {
        guard('loc hat', function () { placeHat(loc.querySelector('img.visit-card__mascot'), CONFIG.hats.loc, root); });
      } else {
        var cta = footer.querySelector('.footer__cta');
        if (CONFIG.snow.footer && !reduced) guard('footer snow', function () { createSnow(footer, CONFIG.snow.footer); });
        if (CONFIG.garland) guard('garland', function () { createGarland(footer, cta); });
        guard('footer hat', function () { placeHat(cta.querySelector('img.footer__cta-mascot'), CONFIG.hats.footer, footer); });
      }
    }
    function ready() { guard('init', init); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
    else ready();
  } catch (err) { /* never break the site */ }
})();
