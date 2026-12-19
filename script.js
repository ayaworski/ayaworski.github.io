/* Portfolio scripts: home page + case study pages (ported from the Claude Design mockups).
   One file. Shared helpers come first (scroll reveal, pointer glow, copy email); the page-specific
   code below only starts when that page's elements exist. No dependencies. */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ================= Shared ================= */

  /* Fade/slide elements in once they scroll into view (adds .in; styles live in style.css).
     opts.stagger (ms): elements that arrive together cascade in DOM order instead of popping at once.
     opts.cleanup: drop the reveal classes when the animation ends, so the element's own transitions (hover etc.) work again. */
  function revealOnScroll(els, opts) {
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); return; }
    const { stagger = 0, cleanup = false, ...ioOpts } = opts || {};
    const show = (el, i) => {
      if (el.classList.contains('in')) return;
      if (stagger) el.style.setProperty('--d', Math.min(i, 4) * stagger + 'ms');
      el.classList.add('in');
      if (cleanup) {
        const done = e => {
          if (e.target !== el || e.propertyName !== 'transform') return;
          el.removeEventListener('transitionend', done);
          el.classList.remove('reveal', 'in'); el.style.removeProperty('--d');
        };
        el.addEventListener('transitionend', done);
      }
    };
    const io = new IntersectionObserver(entries => {
      const hits = entries.filter(en => en.isIntersecting).map(en => en.target);
      hits.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1);
      hits.forEach((el, i) => { show(el, i); io.unobserve(el); });
    }, Object.assign({ threshold: 0.12, rootMargin: '0px 0px -6% 0px' }, ioOpts));
    els.forEach(el => io.observe(el));
    // safety net so nothing already on screen stays hidden if the observer never fires
    setTimeout(() => els.forEach(el => { if (el.getBoundingClientRect().top < window.innerHeight) show(el, 0); }), 1500);
  }

  /* Rainbow grid glow that follows the pointer inside `area` (CSS reveals it on :hover) */
  function trackGlow(area, glow) {
    if (!area || !glow) return;
    area.addEventListener('pointermove', e => {
      const r = area.getBoundingClientRect();
      glow.style.setProperty('--gx', Math.round(e.clientX - r.left) + 'px');
      glow.style.setProperty('--gy', Math.round(e.clientY - r.top) + 'px');
    });
  }

  /* Copy-email button in the footer (identical on every page) */
  function initCopyEmail() {
    const btn = $('#copy-email');
    if (!btn) return;
    const email = btn.dataset.email || 'andrewy_99@hotmail.com';
    let timer;
    btn.addEventListener('click', e => {
      try { navigator.clipboard.writeText(email).catch(() => {}); } catch (err) {}
      btn.textContent = 'Copied ✓';
      clearTimeout(timer);
      timer = setTimeout(() => { btn.textContent = 'Copy email'; }, 1800);
      if (!reduceMotion) heartEyeBurst(btn, e);
    });
  }

  /* Heart-eye emoji eruption from the cursor, volcano style */
  function heartEyeBurst(btn, ev) {
    const r = btn.getBoundingClientRect();
    const fromPointer = ev && (ev.clientX || ev.clientY);
    const cx = fromPointer ? ev.clientX : r.left + r.width / 2;
    const cy = fromPointer ? ev.clientY : r.top + r.height / 2;
    const layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:200;overflow:hidden';
    document.body.appendChild(layer);
    const N = 32, G = 1500; /* gravity px/s^2 */
    let done = 0;
    for (let i = 0; i < N; i++) {
      const el = document.createElement('span');
      el.textContent = '😍';
      const size = 20 + Math.random() * 26;
      el.style.cssText = 'position:absolute;left:' + cx + 'px;top:' + cy + 'px;line-height:1;will-change:transform,opacity;font-size:' + size + 'px';
      layer.appendChild(el);
      /* narrow upward cone (about ±38° from vertical), varied speed */
      const a = (Math.random() - 0.5) * 1.3;
      const v = 650 + Math.random() * 650;
      const vx = Math.sin(a) * v, vy = -Math.cos(a) * v;
      const dur = 1100 + Math.random() * 700, T = dur / 1000;
      const rot = (Math.random() - 0.5) * 720;
      const frames = [];
      for (let k = 0; k <= 12; k++) {
        const f = k / 12, t = f * T;
        const x = vx * t, y = vy * t + 0.5 * G * t * t;
        frames.push({
          transform: 'translate(calc(-50% + ' + x.toFixed(1) + 'px),calc(-50% + ' + y.toFixed(1) + 'px)) scale(' + (0.3 + 0.8 * Math.min(1, f * 5)).toFixed(2) + ') rotate(' + (rot * f).toFixed(0) + 'deg)',
          opacity: f < 0.7 ? 1 : 1 - (f - 0.7) / 0.3,
          offset: f
        });
      }
      const anim = el.animate(frames, { duration: dur, easing: 'linear', fill: 'forwards', delay: Math.random() * 120 });
      anim.onfinish = () => { if (++done === N) layer.remove(); };
    }
  }

  /* ================= Home page ================= */
  /* ================= Pen drawing =================
     Shared by the homepage hero (loop, arrow, note) and the case study "Click me" hint.
     style.css hides the strokes / text up front (stroke-dashoffset 1, clip-path); these helpers draw them back in. */
  const easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);   // easeInOutQuad
  const easeOut = t => 1 - (1 - t) * (1 - t);

  // An SVG path with pathLength="1" drawn from its start to its end.
  const penStroke = path => p => { path.style.strokeDashoffset = String(1 - easeInOut(p)); };

  // Handwriting: split an element's text into words and letters, then ink the letters in one after another at an uneven,
  // hand-like pace with a short lift of the pen between words. srCopy: give screen readers the sentence from a hidden copy
  // (skip it when the element is already aria-hidden).
  function penWrite(line, total, { srCopy = true } = {}) {
    const letters = [];
    const splitText = node => {
      [...node.childNodes].forEach(child => {
        if (child.nodeType === 1) { splitText(child); return; }          // e.g. <i>long-term</i>
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); letters.push({ gap: true }); return; }
          const w = document.createElement('span'); w.className = 'pen-w';
          [...part].forEach(c => {
            const ch = document.createElement('span'); ch.className = 'pen-ch'; ch.textContent = c;
            w.append(ch); letters.push({ el: ch });
          });
          frag.append(w);
        });
        child.replaceWith(frag);
      });
    };
    const text = line.textContent;
    splitText(line);
    if (srCopy) {
      line.setAttribute('aria-hidden', 'true');
      const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = text; line.after(sr);
    }
    // weights: a letter is 1 slot (±35% jitter), a word gap is 2.6 slots
    let rnd = 7;
    const jitter = () => { rnd = (rnd * 9301 + 49297) % 233280; return 0.65 + 0.7 * (rnd / 233280); };   // repeatable "random"
    const weights = letters.map(l => (l.gap ? 2.6 : jitter()));
    const slot = total / weights.reduce((x, y) => x + y, 0);
    let at = 0;
    const timeline = [];
    letters.forEach((l, i) => {
      if (l.el) timeline.push({ el: l.el, start: at, dur: slot * 2.4, last: -1 });   // strokes overlap a little, like joined-up writing
      at += weights[i] * slot;
    });
    // fit the schedule so the last stroke ends exactly at the end of the line's time
    const fit = total / Math.max(...timeline.map(l => l.start + l.dur));
    timeline.forEach(l => { l.start *= fit; l.dur *= fit; l.el.style.clipPath = 'inset(-30% 100% -40% -20%)'; });
    line.style.clipPath = 'none';   // the letters take over from the element-level hide in style.css
    return p => {
      const t = p * total;
      timeline.forEach(l => {
        const q = Math.min(1, Math.max(0, (t - l.start) / l.dur));
        if (q === l.last) return;
        l.last = q;
        l.el.style.clipPath = 'inset(-30% ' + (100 - easeOut(q) * 120).toFixed(1) + '% -40% -20%)';
      });
    };
  }

  // Play [start ms, duration ms, apply(progress 0..1)] steps on one clock.
  function penPlay(steps) {
    const end = Math.max(...steps.map(([start, dur]) => start + dur));
    const t0 = performance.now();
    const frame = now => {
      const t = now - t0;
      steps.forEach(([start, dur, apply]) => apply(Math.min(1, Math.max(0, (t - start) / dur))));
      if (t < end) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // Resolves once every finite load-in animation currently running under root has finished (capped as a safety net).
  function afterLoadIn(root, cap = 4000) {
    const anims = root.getAnimations ? root.getAnimations({ subtree: true }).filter(a => a.effect && a.effect.getTiming().iterations !== Infinity) : [];
    return Promise.race([Promise.all(anims.map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, cap))]);
  }

  /* Homepage hero: once the rest of the hero has loaded in, the hand-drawn loop, arrow and note draw themselves in
     once per browsing session: on the first homepage view of a visit. style.css hides them up front (only when motion
     is allowed and they haven't played this session: no .sketch-seen); otherwise, or with reduced motion, they're simply shown. */
  function initHeroSketch() {
    const circle = $('.hero-circle path'), arrow = $('.hero-arrow path'), note = $('.hero-note__text');
    const lines = note ? $$(':scope > span', note) : [];
    if (!circle || !arrow || lines.length < 2 || reduceMotion || document.documentElement.classList.contains('sketch-seen')) return;
    try { sessionStorage.setItem('heroSketchSeen', '1'); } catch (e) { /* storage blocked: it just plays again next time */ }
    // [ms after the hero has finished loading in, duration ms, apply]
    const steps = [
      [150, 900, penStroke(circle)],
      [1100, 450, penStroke(arrow)],
      [1550, 1100, penWrite(lines[0], 1100)],
      [2700, 1000, penWrite(lines[1], 1000)],
    ];
    afterLoadIn(document.getElementById('hero')).then(() => penPlay(steps));
  }

  /* Case study "Click me, I'm interactive." hint: drawn in with the same pen once everything in that view is ready:
     the page's load-in animations have finished, the prototype has loaded (no skeleton shimmer) and the hint is on screen. */
  function initProtoHint() {
    const hint = $('.proto__hint');
    // once per page per browsing session: .hint-seen (set in the page <head> from sessionStorage) shows it already drawn
    if (!hint || reduceMotion || document.documentElement.classList.contains('hint-seen')) return;
    const paths = $$('path', hint), text = $(':scope > span', hint), view = $('.laptop__view');
    if (!text) return;
    const steps = [
      [0, 380, penStroke(paths[0])],
      ...(paths[1] ? [[330, 200, penStroke(paths[1])]] : []),
      [480, 1000, penWrite(text, 1000, { srCopy: false })],   // the hint is aria-hidden already
    ];
    const loaded = new Promise(resolve => {
      const check = () => (!view || !view.classList.contains('is-loading') ? resolve() : setTimeout(check, 120));
      setTimeout(check, 50);                     // let the prototype's first load mark the frame as loading
    });
    const onScreen = new Promise(resolve => {
      const r = hint.getBoundingClientRect();
      if (!('IntersectionObserver' in window) || (r.top < innerHeight && r.bottom > 0)) { resolve(); return; }   // already in view
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); resolve(); } }, { threshold: 0.6 });
      io.observe(hint);
    });
    Promise.all([afterLoadIn(document.body, 5000), loaded, onScreen]).then(() => setTimeout(() => {
      try { sessionStorage.setItem('hintSeen:' + location.pathname, '1'); } catch (e) { /* storage blocked: it plays each time */ }
      penPlay(steps);
    }, 200));
  }

  function initHome() {
    initHeroSketch();
  const G = 32; // grid cell size
  const hero = document.getElementById('hero');
  const cv = document.getElementById('hero-canvas');
  if (!hero || !cv) return;

  /* ---------- Hero grid ---------- */
  const st = {
    W: 0, H: 0, dpr: 1,
    m: null,                       // pointer position (local to hero)
    c: { x: 0, y: 0, a: 0 },       // eased cursor + spotlight alpha
    rip: [], last: null, vis: true, off: null,
    sound: false                   // the nav toggle: grid sound + the coloured-square trail and click ripples (off by default)
  };

  function resize() {
    const r = hero.getBoundingClientRect();
    st.dpr = Math.min(2, window.devicePixelRatio || 1);
    st.W = r.width; st.H = r.height;
    cv.width = Math.round(r.width * st.dpr);
    cv.height = Math.round(r.height * st.dpr);
    st.off = document.createElement('canvas');
    st.off.width = cv.width; st.off.height = cv.height;
  }

  const cols = () => Math.max(2, Math.ceil((st.W || 1280) / G));
  const hueAt = x => (Math.floor(x / G) / (cols() - 1)) * 290;
  function noteAt(x) {
    const SC = [0, 2, 4, 7, 9];
    const step = Math.min(14, Math.floor((Math.floor(x / G) / cols()) * 15));
    return 261.63 * Math.pow(2, (SC[step % 5] + 12 * Math.floor(step / 5)) / 12);
  }
  const local = e => { const r = hero.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  const rootStyle = getComputedStyle(document.documentElement);   /* live: grid colours come from the --bg-grid / --border-grid tokens */
  function draw(t) {
    if (!st.W) return;
    const { W, H, dpr, m, c } = st, ctx = cv.getContext('2d');
    if (m) { c.x += (m.x - c.x) * 0.2; c.y += (m.y - c.y) * 0.2; }
    c.a += ((m ? 1 : 0) - c.a) * (m ? 0.08 : 0.05);   // rainbow glow on the grid lines: always on, like the other grids

    if (m && st.sound && (!st.last || Math.hypot(m.x - st.last.x, m.y - st.last.y) > 45)) {
      st.rip.push({ x: m.x, y: m.y, b: t, a: 1, h: hueAt(m.x) });
      st.last = { x: m.x, y: m.y };
    }
    if (audio.humOn && performance.now() - (st.lastMv || 0) > 270) hum(false);
    if (!m) st.last = null;
    st.rip = st.rip.filter(r => t - r.b < 1.6);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = rootStyle.getPropertyValue('--bg-grid').trim() || '#F7F9FC'; ctx.fillRect(0, 0, W, H);

    const path = new Path2D();
    for (let x = 0.5; x <= W; x += G) { path.moveTo(x, 0); path.lineTo(x, H); }
    for (let y = 0.5; y <= H; y += G) { path.moveTo(0, y); path.lineTo(W, y); }
    ctx.strokeStyle = rootStyle.getPropertyValue('--border-grid').trim() || 'oklch(0.95 0.0135 245)'; ctx.lineWidth = 1; ctx.stroke(path);

    if (st.rip.length || m) {
      const cx0 = m ? Math.floor(m.x / G) * G : -1, cy0 = m ? Math.floor(m.y / G) * G : -1;
      for (let gy = 0; gy < H; gy += G) for (let gx = 0; gx < W; gx += G) {
        const cx = gx + G / 2, cy = gy + G / 2; let v = 0, hue = 0;
        for (const r of st.rip) {
          const age = t - r.b, rad = age * 320, d = Math.hypot(cx - r.x, cy - r.y), dd = Math.abs(d - rad);
          if (dd < 32) { const vv = (1 - dd / 32) * (1 - age / 1.6) * r.a; if (vv > v) { v = vv; hue = (r.h + d * 0.85) % 360; } }
        }
        if (st.sound && gx === cx0 && gy === cy0) { v = Math.max(v, 0.9); hue = hueAt(gx + 1); }
        if (v > 0.03) { ctx.fillStyle = `hsla(${hue.toFixed(0)}, 78%, 72%, ${(v * 0.55).toFixed(3)})`; ctx.fillRect(gx + 1.5, gy + 1.5, G - 2, G - 2); }
      }
    }

    if (c.a > 0.01 && st.off) {
      const oc = st.off.getContext('2d');
      oc.globalCompositeOperation = 'source-over'; oc.setTransform(1, 0, 0, 1, 0, 0);
      oc.clearRect(0, 0, st.off.width, st.off.height); oc.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = oc.createRadialGradient(c.x, c.y, 0, c.x, c.y, 150), h0 = hueAt(c.x);
      for (let i = 0; i <= 5; i++) g.addColorStop(i / 5, `hsl(${((h0 + i * 60) % 360).toFixed(0)}, 72%, 66%)`);
      oc.strokeStyle = g; oc.lineWidth = 1.8; oc.stroke(path);
      oc.globalCompositeOperation = 'destination-in';
      const rg = oc.createRadialGradient(c.x, c.y, 0, c.x, c.y, 150);
      rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.4, 'rgba(0,0,0,0.45)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      oc.fillStyle = rg; oc.fillRect(0, 0, W, H);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = c.a * 0.9; ctx.drawImage(st.off, 0, 0); ctx.globalAlpha = 1;
    }
  }

  /* ---------- Sound (off by default; the nav toggle also turns on the coloured-square trail and ripples) ---------- */
  const audio = { ac: null, humOn: false };

  function initAudio() {
    if (audio.ac) { if (audio.ac.state === 'suspended') audio.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = audio.ac = new AC();
    const len = Math.floor(ac.sampleRate * 3.2), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const verb = ac.createConvolver(); verb.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = 0.85;
    const dry = ac.createGain(); dry.gain.value = 0.25;
    audio.master = ac.createGain(); audio.master.gain.value = 0.9;
    audio.master.connect(dry); audio.master.connect(verb); verb.connect(wet); dry.connect(ac.destination); wet.connect(ac.destination);

    audio.padF = ac.createBiquadFilter(); audio.padF.type = 'lowpass'; audio.padF.frequency.value = 900; audio.padF.Q.value = 0.4;
    audio.padG = ac.createGain(); audio.padG.gain.value = 0;
    audio.padF.connect(audio.padG); audio.padG.connect(audio.master);
    [261.63, 392.0, 493.88, 587.33, 659.25].forEach((fr, i) => [0, 1].forEach(k => {
      const o = ac.createOscillator(); o.type = k ? 'triangle' : 'sine'; o.frequency.value = fr; o.detune.value = k ? 7 : -5;
      const g = ac.createGain(); g.gain.value = (k ? 0.05 : 0.09) / (1 + i * 0.25);
      const l = ac.createOscillator(); l.frequency.value = 0.07 + i * 0.031 + k * 0.02;
      const lg = ac.createGain(); lg.gain.value = g.gain.value * 0.6; l.connect(lg); lg.connect(g.gain); l.start();
      o.connect(g); g.connect(audio.padF); o.start();
    }));
  }

  function hum(on) {
    const ac = audio.ac; if (!ac || !audio.padG) return;
    const t = ac.currentTime, live = on && st.sound;
    if (live === audio.humOn && !live) return;
    audio.humOn = live;
    audio.padG.gain.setTargetAtTime(live ? 0.14 : 0, t, live ? 0.35 : 0.68);
    if (live && st.m) audio.padF.frequency.setTargetAtTime(500 + (st.m.x / (st.W || 1)) * 2200, t, 0.5);
  }

  const pan = x => Math.max(-0.8, Math.min(0.8, (x / (st.W || 1280)) * 1.6 - 0.8));

  function swish(x) {
    const ac = audio.ac; if (!ac || !st.sound) return;
    const now = performance.now(); if (now - (audio.lastSwish || 0) < 120) return; audio.lastSwish = now;
    const t = ac.currentTime, f0 = noteAt(x) * 2;
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0 * 1.9, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.07);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g);
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan(x); g.connect(p); p.connect(audio.master); } else g.connect(audio.master);
    o.start(t); o.stop(t + 0.35);
  }

  function swell(x) {
    const ac = audio.ac; if (!ac || !st.sound) return;
    const t = ac.currentTime, base = noteAt(x) * 2;
    [1, 1.5, 2].forEach((m, i) => {
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = base * m;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 / (i + 1), t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
      o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + 3.3);
    });
  }

  /* ---------- Hero events ---------- */
  hero.addEventListener('pointermove', e => {
    const p = local(e), now = performance.now();
    st.lastMv = now; st.m = p;
    if (st.sound) {
      hum(true);
      const col = Math.floor(p.x / G);
      if (col !== st.lastCol && now - (st.lastSwell || 0) > 220) { st.lastCol = col; st.lastSwell = now; swell(p.x); }
    }
  });
  hero.addEventListener('pointerleave', () => { st.m = null; st.lastCol = null; hum(false); });
  hero.addEventListener('pointerdown', e => {
    if (e.target.closest('a, button, .nav-links, .menu-backdrop')) return;
    const p = local(e);
    if (!st.sound) return;   // ripples + sound are off until the nav toggle turns them on
    st.rip.push({ ...p, b: performance.now() / 1000, a: 1.4, h: hueAt(p.x) });
    initAudio(); audio.lastSwish = 0; swish(p.x);
  });

  const soundBtn = document.getElementById('sound-toggle');
  const soundLabel = document.getElementById('sound-label');
  const soundWave = document.getElementById('sound-wave');
  soundBtn.addEventListener('click', () => {
    st.sound = !st.sound;
    if (st.sound) initAudio();
    else { hum(false); if (audio.ac) setTimeout(() => audio.ac && !st.sound && audio.ac.suspend(), 600); }
    const label = st.sound ? 'Turn grid sound and colour off' : 'Turn grid sound and colour on';
    soundBtn.classList.toggle('is-on', st.sound);
    soundBtn.setAttribute('aria-label', label); soundBtn.title = label;
    soundLabel.textContent = st.sound ? 'Sound on' : 'Sound off';
    soundWave.setAttribute('d', st.sound ? 'M16.5 8.5 a5 5 0 0 1 0 7 M19 6 a8.5 8.5 0 0 1 0 12' : 'M17 9 L22 15 M22 9 L17 15');
  });

  /* ---------- Mobile menu (slides in from the right) ---------- */
  const menuBtn = document.getElementById('menu-btn');
  const menuClose = document.getElementById('menu-close');
  const menuPanel = document.getElementById('nav-links');
  const menuBackdrop = document.getElementById('menu-backdrop');
  const mobileMq = window.matchMedia('(max-width: 720px)');

  function setMenu(open) {
    menuPanel.classList.toggle('is-open', open);
    menuBackdrop.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    (open ? menuClose : menuBtn).focus({ preventScroll: true });
  }
  menuBtn.addEventListener('click', () => setMenu(true));
  menuClose.addEventListener('click', () => setMenu(false));
  menuBackdrop.addEventListener('click', () => setMenu(false));
  menuPanel.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuPanel.classList.contains('is-open')) setMenu(false); });
  mobileMq.addEventListener('change', () => {
    if (!mobileMq.matches && menuPanel.classList.contains('is-open')) setMenu(false);
  });

  /* ---------- Animation loop ---------- */
  new ResizeObserver(resize).observe(hero);
  new IntersectionObserver(es => { st.vis = es[0].isIntersecting; }).observe(hero);
  resize();
  if (reduceMotion) {
    draw(0);
  } else {
    const loop = ts => { requestAnimationFrame(loop); if (st.vis) draw(ts / 1000); };
    requestAnimationFrame(loop);
  }

    /* Rainbow grid glow on each case image + scroll reveals */
    $$('.case-media').forEach(media => trackGlow(media, $('.case-glow', media)));
    initLayerStacks();
    revealOnScroll($$('.reveal'));
  }

  /* ================= Case study pages ================= */
  /* Homepage case cards: layered screen stacks (style.css "layered screen stacks").
     Each .ls holds a fixed 760×540 artboard that is scaled to the box width. When a stack is 30% in view its
     layers build in one after another (data-delay ms, ease-out cubic, rising 70px). After that they bob gently
     and shift by data-depth with the cursor (parallax). One rAF loop drives every stack, and it only runs
     while a stack is on screen and the tab is visible. Reduced motion shows the layers still. */
  function initLayerStacks() {
    const stacks = $$('[data-stack]').map(el => {
      const S = { el, stage: $('.ls__stage', el), mx: 0, my: 0, tx: 0, ty: 0, t0: null, vis: false,
        layers: $$('.ls__layer', el).map(n => ({ n, d: +n.dataset.depth || 0, dl: +n.dataset.delay || 0 })) };
      const fit = () => { S.stage.style.transform = `scale(${el.clientWidth / 760})`; };
      fit();
      if ('ResizeObserver' in window) new ResizeObserver(fit).observe(el); else window.addEventListener('resize', fit);
      return S;
    });
    if (!stacks.length || reduceMotion) return;

    let raf = 0;
    const tick = t => {
      raf = 0;
      let live = false;
      for (const S of stacks) {
        if (!S.vis) continue;
        live = true;
        S.mx += (S.tx - S.mx) * 0.07; S.my += (S.ty - S.my) * 0.07;            // eased cursor follow
        for (const L of S.layers) {
          const p = S.t0 == null ? 0 : Math.min(1, Math.max(0, (t - S.t0 - L.dl) / 950));
          const e = 1 - Math.pow(1 - p, 3);                                      // ease-out cubic build-in
          const float = Math.sin(t / 1700 + L.d * 4) * 5 * Math.min(L.d, 1.2);   // idle bob
          L.n.style.opacity = e;
          L.n.style.transform = `translate(${(-S.mx * 16 * L.d).toFixed(2)}px, ${(-S.my * 12 * L.d + (1 - e) * 70 + float * e).toFixed(2)}px)`;
        }
      }
      if (live && !document.hidden) start();
    };
    const start = () => { if (!raf) raf = requestAnimationFrame(tick); };

    stacks.forEach(S => {
      new IntersectionObserver(([e]) => {
        S.vis = e.isIntersecting;
        if (S.vis && S.t0 == null && e.intersectionRatio >= 0.3) S.t0 = performance.now();
        if (S.vis) start();
      }, { threshold: [0, 0.3] }).observe(S.el);
      S.el.addEventListener('pointermove', e => {
        const r = S.el.getBoundingClientRect();
        S.tx = (e.clientX - r.left) / r.width * 2 - 1; S.ty = (e.clientY - r.top) / r.height * 2 - 1;
      });
      S.el.addEventListener('pointerleave', () => { S.tx = 0; S.ty = 0; });
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  }

  function initCase() {
    initProtoHint();
    /* Skeleton loading: screenshots shimmer in their reserved space until the file arrives.
       Lazy images keep the shimmer until they scroll near the viewport and load. */
    $$('.zoomable img, .next-card__art img').forEach(img => {
      if (img.complete && img.naturalWidth) return;
      img.classList.add('is-loading');
      // Hotspot dots for this screenshot wait too, so they don't pulse over an empty placeholder.
      // In a carousel only the dots for this image's slide (data-s) wait; the other slides keep theirs.
      const shot = img.closest('.hs__shot'), slide = img.closest('.hs__slide');
      const s = slide ? String($$('.hs__slide', slide.parentElement).indexOf(slide)) : null;
      const dots = shot ? $$('.hs__dot', shot).filter(d => s === null || d.dataset.s === s) : [];
      dots.forEach(d => d.classList.add('is-waiting'));
      const done = () => { img.classList.remove('is-loading'); dots.forEach(d => d.classList.remove('is-waiting')); };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    });

    /* Pin the opening content by its bottom edge so the prototype section scrolls over it */
    (function () {
      const under = $('#under');
      if (!under) return;
      const fit = () => { under.style.top = Math.min(0, window.innerHeight - under.offsetHeight) + 'px'; };
      fit();
      window.addEventListener('resize', fit);
      window.addEventListener('load', fit);
      if ('ResizeObserver' in window) new ResizeObserver(fit).observe(under);

      /* Parallax: while the prototype section slides over the pinned hero, the hero content drifts up
         at a fraction of the scroll speed and dims a little, so it reads as sitting further back */
      const head = $('.case-head', under);
      if (!head || reduceMotion) return;
      let ticking = false;
      const drift = () => {
        ticking = false;
        const h = under.offsetHeight;
        const y = Math.max(0, Math.min(window.scrollY, h));      /* nothing to do once the hero is covered */
        head.style.setProperty('--py', (-y * 0.28).toFixed(1) + 'px');
        head.style.setProperty('--po', (1 - (y / h) * 0.6).toFixed(3));
        head.style.setProperty('--ps', (1 - (y / h) * 0.12).toFixed(4));   /* shrink toward a vanishing point as it recedes */
      };
      window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(drift); } }, { passive: true });
      drift();
    })();

    /* Floating close (X) + back-to-top controls */
    (function () {
      const closeEl = $('#case-close'), topEl = $('#case-top'), pagerEl = $('#case-pager');
      if (!closeEl || !topEl) return;
      let last = window.scrollY, idle = null;
      const stage = $('.proto__stage');
      let hovering = false, focused = false;
      const overlaps = () => {
        if (!stage) return false;
        const r = stage.getBoundingClientRect();
        return r.top < 96 && r.bottom > 0;       /* prototype is behind the top controls */
      };
      const blocked = () => hovering || focused || overlaps();
      const away = (el, on) => {
        if (el === closeEl) {
          const v = on || blocked();               /* never show the X / arrows over the prototype */
          el.classList.toggle('is-away', v);
          if (pagerEl) pagerEl.classList.toggle('is-away', v);
        } else el.classList.toggle('is-away', on);
      };
      const settle = () => { away(closeEl, false); };
      away(closeEl, false);
      if (stage) {
        stage.addEventListener('pointerenter', () => { hovering = true; away(closeEl, true); });
        stage.addEventListener('pointerleave', () => { hovering = false; clearTimeout(idle); idle = setTimeout(settle, 450); });
        /* clicks inside the iframe do not bubble, but the window loses focus to it */
        window.addEventListener('blur', () => {
          setTimeout(() => {
            focused = !!document.activeElement && document.activeElement.tagName === 'IFRAME' && stage.contains(document.activeElement);
            if (focused) away(closeEl, true);
          }, 0);
        });
        window.addEventListener('focus', () => {
          focused = false;
          clearTimeout(idle); idle = setTimeout(settle, 450);
        });
      }
      $('.x-btn', topEl).addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
      window.addEventListener('scroll', () => {
        const y = window.scrollY, dy = y - last;
        last = y;
        clearTimeout(idle);
        if (y < 40) { away(closeEl, false); away(topEl, true); return; }
        if (dy > 2) {            /* scrolling down: wipe away quickly */
          away(closeEl, true); away(topEl, true);
        } else if (dy < -2) {    /* scrolling up: always show both */
          away(closeEl, false); away(topEl, false);
        }
        /* whenever scrolling goes quiet (incl. tiny momentum tail events), bring the X and arrows back */
        idle = setTimeout(settle, 450);
      }, { passive: true });
    })();

    /* Rainbow grid glow on every gridded panel (same effect as the homepage cards) */
    $$('.grid-bg').forEach(panel => {
      const g = document.createElement('div');
      g.className = 'grid-glow';
      g.setAttribute('aria-hidden', 'true');
      panel.insertBefore(g, panel.firstChild);
      trackGlow(panel, g);
    });


    /* Scroll reveal: fade in anything below the fold, and draw the highlighter marks */
    if (!reduceMotion && 'IntersectionObserver' in window) {
      const vh = window.innerHeight;
      const items = [];
      /* reveal each piece of content on its own (heading block, image, stat, card) rather than a whole
         chapter at once: walk down through the layout-only wrappers and stop at the first real block */
      const WRAP = ['ch', 'ch__top', 'ch__main', 'pr', 'pr__row', 'stats', 'cards', 'kis', 'facts', 'hs-list', 'hs', 'quotes', 'principles-w', 'principles-l', 'after'];
      const blocks = [];
      const walk = el => {
        if (el.tagName === 'SECTION' || WRAP.some(c => el.classList.contains(c))) [...el.children].forEach(walk);
        else blocks.push(el);
      };
      $$('main section').forEach(walk);
      blocks.forEach(el => { if (el.getBoundingClientRect().top > vh * 0.9) items.push(el); });
      items.forEach(el => el.classList.add('reveal'));
      const marks = $$('.mark').filter(m => m.getBoundingClientRect().top > vh * 0.85);
      marks.forEach(m => m.classList.add('pre'));
      revealOnScroll(items, { threshold: 0, rootMargin: '0px 0px -12% 0px', stagger: 90, cleanup: true });
      revealOnScroll(marks, { threshold: 1, rootMargin: '0px 0px -30% 0px' });
    }

    /* ---------- Scroll lock (modals) ---------- */
    let locked = false, savedY = 0;
    function lockScroll(on) {
      if (on === locked) return;
      locked = on;
      const b = document.body;
      if (on) {
        savedY = scrollY;
        b.style.top = -savedY + 'px';
        b.classList.add('locked');
      } else {
        b.classList.remove('locked');
        b.style.top = '';
        scrollTo(0, savedY);
      }
    }

    /* ---------- Image lightbox ---------- */
    const lb = $('#lightbox');
    if (lb) {
      const stage = $('.lb-stage', lb), img = $('.lb-img', lb), pct = $('.lb-pct', lb);
      let v = { z: 1, x: 0, y: 0 }, drag = null, opener = null;
      const apply = anim => {
        img.style.transition = anim ? 'transform .25s cubic-bezier(.3,.7,.2,1)' : 'none';
        img.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.z})`;
        pct.textContent = Math.round(v.z * 100) + '%';
        stage.style.cursor = drag && drag.moved ? 'grabbing' : v.z > 1 ? 'grab' : 'zoom-in';
      };
      const clamp = (z, x, y) => {
        if (z <= 1) return { z: Math.max(1, z), x: 0, y: 0 };
        const mx = stage.clientWidth * (z - 1) / 2, my = stage.clientHeight * (z - 1) / 2;
        return { z, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
      };
      const zoomTo = (z2, px, py, anim) => {
        z2 = Math.max(1, Math.min(5, z2));
        const r = stage.getBoundingClientRect();
        const cx = px == null ? 0 : px - r.left - r.width / 2, cy = py == null ? 0 : py - r.top - r.height / 2;
        v = clamp(z2, cx - (cx - v.x) * (z2 / v.z), cy - (cy - v.y) * (z2 / v.z));
        apply(anim);
      };
      const close = () => {
        lb.hidden = true;
        removeEventListener('keydown', onKey);
        lockScroll(false);
        if (opener) opener.focus();
      };
      const onKey = e => { if (e.key === 'Escape') close(); };
      window.openLightbox = (src, alt, from) => {
        opener = from || null;
        img.style.backgroundImage = `url("${src}")`;
        img.setAttribute('aria-label', alt || '');
        v = { z: 1, x: 0, y: 0 };
        lb.hidden = false;
        apply(false);
        addEventListener('keydown', onKey);
        lockScroll(true);
        $('.x-btn', lb).focus();
      };
      lb.addEventListener('click', close);
      $('.x-btn', lb).addEventListener('click', e => { e.stopPropagation(); close(); });
      $('.lb-zoom', lb).addEventListener('click', e => e.stopPropagation());
      $('.lb-in', lb).addEventListener('click', () => zoomTo(v.z * 1.5, null, null, true));
      $('.lb-out', lb).addEventListener('click', () => zoomTo(v.z / 1.5, null, null, true));
      $('.lb-pct', lb).addEventListener('click', () => zoomTo(1, null, null, true));
      stage.addEventListener('click', e => e.stopPropagation());
      stage.addEventListener('wheel', e => {
        e.preventDefault();
        zoomTo(v.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)), e.clientX, e.clientY, false);
      }, { passive: false });
      stage.addEventListener('pointerdown', e => {
        drag = { sx: e.clientX, sy: e.clientY, x: v.x, y: v.y, moved: false };
        stage.setPointerCapture(e.pointerId);
      });
      stage.addEventListener('pointermove', e => {
        if (!drag) return;
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
        if (drag.moved && v.z > 1) { v = clamp(v.z, drag.x + dx, drag.y + dy); apply(false); }
      });
      const up = e => {
        const d = drag; drag = null;
        if (d && !d.moved && e.type === 'pointerup') {
          if (v.z > 1) zoomTo(1, null, null, true); else zoomTo(2.5, e.clientX, e.clientY, true);
        } else apply(false);
      };
      stage.addEventListener('pointerup', up);
      stage.addEventListener('pointercancel', up);

      /* A "Full screen" link in each screenshot's top-right corner opens the viewer (the image itself isn't clickable).
         One link per annotated screenshot; in a carousel it opens the slide on screen. */
      const hosts = new Set($$('[data-zoom-src]').map(el => el.closest('.dl') || el.closest('.hs__shot') || el));
      hosts.forEach(host => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'proto__full shot__full'; b.setAttribute('aria-label', 'Open image full screen');
        b.innerHTML = 'Full screen <span aria-hidden="true">↗</span>';
        b.addEventListener('click', e => {
          e.stopPropagation();
          const zs = $$('[data-zoom-src]', host);
          const el = zs.find(z => !z.closest('[aria-hidden="true"]')) || zs[0] || host;
          window.openLightbox(el.dataset.zoomSrc, el.dataset.zoomAlt, b);
        });
        const bar = document.createElement('div');                /* sits on the grid background, above the screenshot */
        bar.className = 'shot__bar'; bar.appendChild(b);
        const capCar = host.closest('#the-problem [data-car], #reframing-the-problem [data-car], #discovery-alignment [data-car], #the-solution [data-car]');   /* the slide label becomes a header, top left above the screenshot */
        const headCap = capCar && capCar.querySelector('.hs__cap');
        if (headCap) { bar.classList.add('shot__bar--cap'); bar.prepend(headCap); }
        else if (host.closest('[data-head]')) {                    /* a single screenshot can name itself with data-head="…" */
          const h = document.createElement('p'); h.className = 'hs__cap'; h.textContent = host.closest('[data-head]').dataset.head;
          bar.classList.add('shot__bar--cap'); bar.prepend(h);
        }
        if (host.classList.contains('dl')) host.prepend(bar); else host.before(bar);
      });
    }

    /* ---------- Screenshot carousels (customer / supplier views) ---------- */
    $$('[data-car]').forEach(car => {
      const view = $('.hs__car', car);
      const track = $('.hs__track', car), slides = $$('.hs__slide', car), dots = $$('.hs__pdot', car), cap = $('.hs__cap', car);
      let i = 0, swapTimer = null;
      const go = (n, animate = true) => {
        const next = (n + slides.length) % slides.length;
        if (animate && next === i) return;
        i = next;
        if (animate) {                                             /* hotspots fade out as the image swaps, then fade back in on the new one */
          view.classList.add('is-swapping');
          clearTimeout(swapTimer);
          swapTimer = setTimeout(() => view.classList.remove('is-swapping'), 450);
        }
        track.style.transform = 'translateX(' + (-100 * i) + '%)';
        slides.forEach((s, k) => { s.setAttribute('aria-hidden', String(k !== i)); s.inert = k !== i; });
        dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
        cap.textContent = slides[i].dataset.label;
        if (slides[i].dataset.note) {                              /* optional small note under the caption */
          const note = document.createElement('span'); note.className = 'hs__cap-note'; note.textContent = slides[i].dataset.note; cap.append(' ', note);
        }
        const hsBlock = car.closest('.hs');                        /* side copy and badge swap with the slide (data-copy="n") */
        if (hsBlock) $$('[data-copy]', hsBlock).forEach(c => { c.hidden = Number(c.dataset.copy) !== i; });
        view.dataset.slide = i;
        $$('.hs__note', car).forEach(n => { n.hidden = true; });           /* close any open note when the view changes */
        $$('.hs__dot', car).forEach(d => d.setAttribute('aria-expanded', 'false'));
      };
      $('.hs__arrow--prev', car).addEventListener('click', () => go(i - 1));
      $('.hs__arrow--next', car).addEventListener('click', () => go(i + 1));
      dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
      view.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') go(i - 1); else if (e.key === 'ArrowRight') go(i + 1); });
      let x0 = null;
      view.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
      view.addEventListener('touchend', e => {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
      });
      go(0, false);
      /* the arrows sit on the grid panel's left and right edges, centred on the screenshot (see .grid-bg .hs__arrow in style.css).
         Offsets ignore the reveal transform, so the numbers hold while a panel animates in. */
      const prev = $('.hs__arrow--prev', car), panel = prev.closest('.grid-bg'), clip = $('.hs__clip', car);
      if (panel) {
        const off = e => { let x = 0, y = 0; for (; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y }; };
        const place = () => {
          const box = prev.offsetParent; if (!box) return;
          const b = off(box), p = off(panel), c = off(clip);
          box.style.setProperty('--car-y', Math.round(c.y - b.y + clip.offsetHeight / 2) + 'px');
          box.style.setProperty('--car-l', Math.round(p.x - b.x) + 'px');
          box.style.setProperty('--car-r', Math.round(b.x + box.offsetWidth - p.x - panel.offsetWidth) + 'px');
        };
        place();
        if ('ResizeObserver' in window) new ResizeObserver(place).observe(panel);
      }
    });

    /* ---------- Annotated screens (hotspots) ---------- */
    /* hotspots ripple once when the pointer enters their screenshot (see .is-pinging in style.css);
       after that they only ripple on hover. Touch screens have no pointer entry, so they get one ripple
       the first time the screenshot scrolls into view. */
    const ping = shot => {
      shot.classList.remove('is-pinging');
      void shot.offsetWidth;                                       /* restart the animation */
      shot.classList.add('is-pinging');
      clearTimeout(shot._pingT);
      shot._pingT = setTimeout(() => shot.classList.remove('is-pinging'), 1400);
    };
    const pingShots = $$('.hs__shot').filter(s => $('.hs__dot', s));
    pingShots.forEach(s => s.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') ping(s); }));
    if (!window.matchMedia('(hover: hover)').matches && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { ping(e.target); io.unobserve(e.target); } }), { threshold: 0.5 });
      pingShots.forEach(s => io.observe(s));
    }
    $$('[data-hs]').forEach(hs => {
      const shot = $('.hs__shot', hs), dots = $$('.hs__dot', hs), notes = $$('.hs__note', hs);
      const close = () => { notes.forEach(n => n.hidden = true); dots.forEach(d => d.setAttribute('aria-expanded', 'false')); };
      notes.forEach((n, k) => {                                  /* an x in each popover so a click closes it */
        const x = document.createElement('button');
        x.type = 'button'; x.className = 'hs__x'; x.setAttribute('aria-label', 'Close');
        x.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
        x.addEventListener('click', e => { e.stopPropagation(); close(); dots[k].focus(); });
        n.appendChild(x);
      });
      dots.forEach(dot => dot.addEventListener('click', e => {
        e.stopPropagation();
        const open = dot.getAttribute('aria-expanded') === 'true';
        close();
        if (open) return;
        const note = notes[+dot.dataset.i];
        note.hidden = false;
        dot.setAttribute('aria-expanded', 'true');
        if (matchMedia('(max-width: 640px)').matches) {      /* small screens: show the note below the image instead of over it */
          note.classList.add('hs__note--flow');
          const flow = $('.hs__visual', hs);
          if (flow) flow.insertBefore(note, $('.hs__hint', hs)); else shot.after(note);   /* a figure with no visual column: right under the screenshot */
          note.style.left = note.style.top = '';
          return;
        }
        if (note.classList.contains('hs__note--flow')) { note.classList.remove('hs__note--flow'); shot.appendChild(note); }
        const sw = shot.clientWidth, sh = shot.clientHeight, nw = note.offsetWidth, nh = note.offsetHeight;
        const x = dot.offsetLeft, y = dot.offsetTop;
        let l = x < sw / 2 ? x + 24 : x - 24 - nw;           /* open toward the roomier side */
        l = Math.max(8, Math.min(l, sw - nw - 8));
        const t = Math.max(8, Math.min(y - nh / 2, sh - nh - 8));
        note.style.left = l + 'px'; note.style.top = t + 'px';
      }));
      document.addEventListener('click', e => { if (!e.target.closest('.hs__note')) close(); });
      hs.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    });

    /* ---------- Prototype viewer ---------- */
    const proto = $('.proto');
    if (proto) {
      const W = 1440, H = 900;
      const view = $('.laptop__view', proto), frame = $('iframe', view);
      const tabs = $$('.proto__tab', proto);
      let scale = 0.6;
      const fit = () => {
        scale = Math.min(1, view.parentElement.clientWidth * 0.956 / W);
        const w = view.clientWidth;
        scale = Math.min(1, w / W);
        view.style.height = Math.round(H * scale) + 'px';
        frame.style.transform = `scale(${scale})`;
      };
      new ResizeObserver(fit).observe(view);
      fit();

      /* The prototype frames shimmer until their page has loaded (about:blank, used to unload the modal, doesn't count).
         A tab that only changes the #hash of the page already in the frame (e.g. Marketplace → Brands page) is an
         in-page jump: no load event fires, so it must not shimmer or the frame would stay hidden. As a backstop,
         the shimmer never outlasts 10s. */
      const loadFrame = (f, box, src) => {
        const next = new URL(src, location.href), cur = f.getAttribute('src') ? new URL(f.src) : null;
        const sameDoc = cur && next.hash && cur.href.split('#')[0] === next.href.split('#')[0];
        if (!sameDoc) {
          box.classList.add('is-loading');
          clearTimeout(box._skelTimer);
          box._skelTimer = setTimeout(() => box.classList.remove('is-loading'), 10000);
        }
        f.src = src;
      };
      [[frame, view], [$('#proto-modal iframe'), $('#proto-modal .modal__view')]].forEach(([f, box]) => {
        if (f && box) f.addEventListener('load', () => {
          if (f.getAttribute('src') && f.getAttribute('src') !== 'about:blank') box.classList.remove('is-loading');
        });
      });

      let pick = null;
      let current = tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0];
      const select = tab => {
        current = tab;
        tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
        if (pick) { pick.value = tabs.indexOf(tab); fitPick(); }
        loadFrame(frame, view, tab.dataset.src);
        frame.title = tab.textContent.trim() + ' prototype';
      };
      tabs.forEach(t => t.addEventListener('click', () => select(t)));
      /* Phones: the tabs wrap onto several lines, so a dropdown stands in for them (CSS shows one or the other) */
      pick = document.createElement('select');
      pick.className = 'proto__select'; pick.setAttribute('aria-label', 'Choose a prototype');
      tabs.forEach((t, k) => pick.add(new Option(t.textContent.trim(), k)));
      /* size the dropdown to the chosen title so the chevron sits right beside it (browsers without field-sizing) */
      const fitPick = () => {
        if (CSS.supports('field-sizing', 'content')) return;
        const m = document.createElement('span');
        m.className = 'proto__select'; m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;padding:0;width:auto;display:inline-block';
        m.textContent = pick.options[pick.selectedIndex].text;
        proto.appendChild(m); pick.style.width = m.offsetWidth + 'px'; m.remove();
      };
      pick.value = tabs.indexOf(current);
      pick.addEventListener('change', () => select(tabs[+pick.value]));
      $('.proto__tabs', proto).after(pick);
      fitPick();
      loadFrame(frame, view, current.dataset.src);

      // Full-screen modal
      const modal = $('#proto-modal');
      const mView = $('.modal__view', modal), mFrame = $('iframe', modal), mLabel = $('.modal__label', modal);
      const multi = tabs.length > 1, side = multi ? 2 * (44 + 20) : 0;   /* room for the arrows either side */
      const mSize = () => {
        const sc = Math.min((innerWidth - 48 - side) / W, (innerHeight - 48 - 56) / H, 1);
        mView.style.width = Math.round(W * sc) + 'px';
        mView.style.height = Math.round(H * sc) + 'px';
        mFrame.style.transform = `scale(${sc})`;
      };
      /* Carousel arrows in full screen step through the prototype tabs, and keep the page's tabs in step */
      const show = tab => {
        loadFrame(mFrame, mView, tab.dataset.src);
        mLabel.textContent = tab.textContent.trim();
      };
      const step = d => {
        const next = tabs[(tabs.indexOf(current) + d + tabs.length) % tabs.length];
        select(next);
        show(next);
      };
      if (multi) [['prev', -1, 'Previous prototype', 'M9 2L4 7l5 5'], ['next', 1, 'Next prototype', 'M5 2l5 5-5 5']].forEach(([k, d, label, path]) => {
        const a = document.createElement('button');
        a.type = 'button'; a.className = 'hs__arrow modal__arrow modal__arrow--' + k; a.setAttribute('aria-label', label);
        a.innerHTML = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="' + path + '"/></svg>';
        a.addEventListener('click', () => step(d));
        $('.modal__box', modal).appendChild(a);
      });
      const onKey = e => {
        if (e.key === 'Escape') closeModal();
        else if (multi && e.key === 'ArrowLeft') step(-1);
        else if (multi && e.key === 'ArrowRight') step(1);
      };
      const closeModal = () => {
        modal.hidden = true;
        removeEventListener('keydown', onKey);
        removeEventListener('resize', mSize);
        mFrame.src = 'about:blank';
        lockScroll(false);
        $('.proto__full', proto).focus();
      };
      $('.proto__full', proto).addEventListener('click', () => {
        show(current);
        modal.hidden = false;
        mSize();
        addEventListener('keydown', onKey);
        addEventListener('resize', mSize);
        lockScroll(true);
        $('.x-btn', modal).focus();
      });
      modal.addEventListener('click', closeModal);
      $('.modal__box', modal).addEventListener('click', e => e.stopPropagation());
      $('.x-btn', modal).addEventListener('click', closeModal);
    }
  }

  /* ================= Start ================= */
  if (document.getElementById('hero')) initHome();
  if (document.body.classList.contains('case-page')) initCase();
  initCopyEmail();

  /* Dev-only style tweak panel (dev/tweaks.js): loads only on a local server, never on the live site. */
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === 'file:') {
    const s = document.createElement('script');
    s.src = new URL('dev/tweaks.js', document.currentScript ? document.currentScript.src : location.href).href + '?t=' + Date.now();   // always fresh while editing
    document.head.appendChild(s);
  }
})();
