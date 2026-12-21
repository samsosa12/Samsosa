/* JJ:AM DAW — util.js : DOM helpers, icons, sliders, toast, layout helpers */
(function () {
  'use strict';

  const ICONS = {
    piano: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v8M15 5v8"/><rect x="7.5" y="5" width="2.6" height="5.2" rx=".7" fill="currentColor" stroke="none"/><rect x="13.9" y="5" width="2.6" height="5.2" rx=".7" fill="currentColor" stroke="none"/>',
    drums: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    tracks: '<path d="M6 4v16M12 4v16M18 4v16"/><rect x="4" y="8" width="4" height="4" rx="1" fill="currentColor" stroke="none"/><rect x="10" y="13" width="4" height="4" rx="1" fill="currentColor" stroke="none"/><rect x="16" y="6" width="4" height="4" rx="1" fill="currentColor" stroke="none"/>',
    fx: '<path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/><path d="M9 7.5h7M9 11h5"/>',
    play: '<path d="M8 5.2v13.6L19 12z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
    rec: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>',
    home: '<path d="M6 5h2.4v14H6z" fill="currentColor" stroke="none"/><path d="M19 5v14l-9.2-7z" fill="currentColor" stroke="none"/>',
    loop: '<path d="M17 2.5l3.2 3.2L17 8.9"/><path d="M4.2 11.5V9.6a3.9 3.9 0 0 1 3.9-3.9h12"/><path d="M7 21.5l-3.2-3.2L7 15.1"/><path d="M19.8 12.5v1.9a3.9 3.9 0 0 1-3.9 3.9h-12"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 16V6a2 2 0 0 1 2-2h9"/>',
    split: '<circle cx="6" cy="7" r="2.4"/><circle cx="6" cy="17" r="2.4"/><path d="M8.2 8.4L20 18M8.2 15.6L20 6"/>',
    mute: '<path d="M4 9.5v5h3.6l4.8 3.8V5.7L7.6 9.5z"/><path d="M16.5 9.2l4.5 5.6M21 9.2l-4.5 5.6"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    down2: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    sparkle: '<path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7z"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    reverse: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
    grid: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16M15 4v16"/>',
    pad: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
    folder: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>',
    wave: '<path d="M3 12h2.5l2-6 3 13 2.6-9 2 5 1.9-3H21"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    scissors: '<circle cx="6" cy="7" r="2.4"/><circle cx="6" cy="17" r="2.4"/><path d="M8.2 8.4L20 18M8.2 15.6L20 6"/>',
    slice: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14M15 5v14" stroke-dasharray="2 2"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M7 6v7M12 6v7M17 6v7"/><rect x="6" y="6" width="2" height="5" fill="currentColor" stroke="none"/><rect x="11" y="6" width="2" height="5" fill="currentColor" stroke="none"/><rect x="16" y="6" width="2" height="5" fill="currentColor" stroke="none"/>',
  };

  function icon(name, size) {
    const s = size || 20;
    return `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }

  const U = {
    icon,
    $: (sel, root) => (root || document).querySelector(sel),
    $$: (sel, root) => Array.from((root || document).querySelectorAll(sel)),

    el(tag, attrs, ...kids) {
      const e = document.createElement(tag);
      if (attrs) {
        for (const [k, v] of Object.entries(attrs)) {
          if (v == null || v === false) continue;
          if (k === 'class') e.className = v;
          else if (k === 'html') e.innerHTML = v;
          else if (k === 'text') e.textContent = v;
          else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
          else if (k === 'dataset') Object.assign(e.dataset, v);
          else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
          else e.setAttribute(k, v === true ? '' : v);
        }
      }
      for (const kid of kids.flat(3)) {
        if (kid == null || kid === false || kid === '') continue;
        e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
      }
      return e;
    },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    uid: p => (p || 'id') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3),
    rnd: (a, b) => a + Math.random() * (b - a),

    noteNames: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
    noteName(m) {
      m = Math.round(m);
      return U.noteNames[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
    },
    isBlack(m) { return [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12); },
    midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); },
    dbToLin(db) { return Math.pow(10, db / 20); },
    linToDb(v) { return v <= 0.000001 ? -120 : 20 * Math.log10(v); },
    fmtDb(db) { if (db <= -90) return '−∞'; const r = Math.round(db * 10) / 10; return (r > 0 ? '+' : r < 0 ? '−' : '') + String(Math.abs(r)) + ' dB'; },
    fmtDbShort(db) { if (db <= -90) return '-∞'; const r = Math.round(db * 10) / 10; return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r); },
    fmtTime(sec) {
      sec = Math.max(0, sec || 0);
      const m = Math.floor(sec / 60), s = sec - m * 60;
      return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
    },
    snapBeat(beat, step) { return step > 0 ? Math.round(beat / step) * step : Math.round(beat * 100) / 100; },
    floorBeat(beat, step) { return step > 0 ? Math.floor((beat + 1e-6) / step) * step : beat; },

    /** Custom pointer-driven slider (vertical / horizontal, mouse + touch). */
    makeSlider(opts) {
      const o = Object.assign({ min: 0, max: 1, step: 0, value: 0, vertical: false, className: '', onInput: null, onChange: null, label: '', format: null, bipolar: false }, opts);
      const root = U.el('div', {
        class: 'sl ' + (o.vertical ? 'v ' : 'h ') + (o.className || '') + (o.bipolar ? ' bipolar' : ''),
        role: 'slider', tabindex: '0', 'aria-label': o.label || 'slider'
      });
      root.innerHTML = '<div class="sl-track"><div class="sl-fill"></div></div><div class="sl-thumb"></div>';
      let val = U.clamp(o.value, o.min, o.max);
      let dragging = false;
      function paint() {
        const p = o.max === o.min ? 0 : (val - o.min) / (o.max - o.min);
        root.style.setProperty('--p', p);
        root.setAttribute('aria-valuenow', String(Math.round(val * 1000) / 1000));
        if (o.format) root.setAttribute('aria-valuetext', o.format(val));
      }
      function apply(v, fireInput, fireChange) {
        v = U.clamp(v, o.min, o.max);
        if (o.step > 0) v = Math.round(v / o.step) * o.step;
        v = Math.round(v * 100000) / 100000;
        const changed = v !== val;
        val = v; paint();
        if (changed && fireInput && o.onInput) {
          if (window.Undo && o.history !== false) Undo.markCoalesced(o.historyKey || ('sl:' + (o.label || 'slider')), 650);
          o.onInput(val, api);
        }
        if (fireChange && o.onChange) o.onChange(val, api);
      }
      function fromEvent(e) {
        const r = root.getBoundingClientRect();
        let ratio;
        if (o.vertical) ratio = 1 - (e.clientY - r.top) / r.height;
        else ratio = (e.clientX - r.left) / r.width;
        ratio = U.clamp(ratio, 0, 1);
        apply(o.min + ratio * (o.max - o.min), true, false);
      }
      root.addEventListener('pointerdown', e => {
        if (e.button != null && e.button > 0) return;
        e.preventDefault(); e.stopPropagation();
        dragging = true;
        try { root.setPointerCapture(e.pointerId); } catch (_) {}
        root.classList.add('active');
        fromEvent(e);
      });
      root.addEventListener('pointermove', e => { if (dragging) { e.preventDefault(); fromEvent(e); } });
      const end = e => { if (!dragging) return; dragging = false; root.classList.remove('active'); if (o.onChange) o.onChange(val, api); };
      root.addEventListener('pointerup', end);
      root.addEventListener('pointercancel', end);
      root.addEventListener('lostpointercapture', end);
      root.addEventListener('keydown', e => {
        const stp = o.step > 0 ? o.step : (o.max - o.min) / 50;
        let d = 0;
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') d = stp;
        else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') d = -stp;
        if (d) { e.preventDefault(); e.stopPropagation(); apply(val + d, true, true); }
      });
      const api = {
        el: root,
        get: () => val,
        set(v) { val = U.clamp(v, o.min, o.max); paint(); },
        setRange(min, max) { o.min = min; o.max = max; paint(); },
      };
      paint();
      return api;
    },

    toast(msg, type) {
      const host = document.getElementById('toast');
      if (!host) return;
      host.textContent = msg;
      host.className = 'show' + (type ? ' ' + type : '');
      clearTimeout(U._toastT);
      U._toastT = setTimeout(() => { host.className = ''; }, 2300);
    },

    isLandscapePhone() { return window.innerWidth > window.innerHeight && window.innerHeight <= 540; },
    isDesktop() { return window.innerWidth >= 900 && window.innerHeight >= 600; },
    isWideSplit() { return U.isLandscapePhone() || U.isDesktop(); },

    debounce(fn, ms) {
      let t = null;
      return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); };
    },
    nowIso() { return new Date().toISOString(); },

    fitCanvas(cv) {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      return { ctx: cv.getContext('2d'), w, h, dpr };
    },
  };

  window.U = U;
  window.icon = icon;

  /* ---------- iOS Safari double-tap / pinch zoom guard ----------
     CSS touch-action handles modern iOS, but Safari sometimes ignores it for
taps on plain elements. As a fallback we cancel the default of a rapid second
  touchend (<300ms, same spot) on non-input, non-control UI. Performance
  surfaces (piano keys, chord pads, MPC pads, step cells, sliders, XY pad, roll
  & clip drags) and buttons are excluded so fast repeated playing/clicking is
  never swallowed. */
  (function installGestureGuards() {
    if (window.__jjamGestureGuards) return;
    window.__jjamGestureGuards = true;
    const TEXT_INPUT = /^(INPUT|TEXTAREA|SELECT|OPTION)$/;
    const isTextTarget = t => !!(t && t.closest && (TEXT_INPUT.test(t.tagName || '') || t.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')));
    const FAST_SURFACE = '.keyboard, .wkey, .bkey, #chordPads, .chord-grid, .cpad, #mpcPadArea, .padgrid, .mpad, #mpcStepArea, .step-grid, .scell, #xyPad, .xy-pad, .sl, .clip, .roll-canvas, .rnote, .roll-keys, .arr-ruler, .arr-corner';
    const CLICK_CONTROL = 'button, a, [role="button"], label, summary, option';
    let lastT = 0, lastX = 0, lastY = 0;
    window.addEventListener('touchend', e => {
      const touches = e.changedTouches;
      if (!touches || touches.length !== 1) { lastT = 0; return; }
      const t = e.target;
      if (isTextTarget(t)) { lastT = 0; return; }
      const now = performance.now(), p = touches[0];
      const dist = Math.hypot(p.clientX - lastX, p.clientY - lastY);
      if (now - lastT < 300 && dist < 32) {
        if (!(t && t.closest && (t.closest(FAST_SURFACE) || t.closest(CLICK_CONTROL)))) {
          if (e.cancelable) e.preventDefault();
        }
        lastT = 0;
      } else {
        lastT = now; lastX = p.clientX; lastY = p.clientY;
      }
    }, { passive: false });
    // iOS Safari pinch zoom fires proprietary gesture* events on the target element
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(name => {
      document.addEventListener(name, e => { if (e.cancelable !== false) e.preventDefault(); }, { passive: false, capture: true });
    });
    // No accidental double-click text selection on non-input UI
    document.addEventListener('dblclick', e => { if (!isTextTarget(e.target) && e.cancelable) e.preventDefault(); }, { passive: false });
  })();
})();
