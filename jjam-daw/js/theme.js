/* JJ:AM DAW — theme.js : piano-skin color theme sync (CSS variable theming).

   Host game bridge (see embed.js):
     window.JJAM_DAW.setTheme('sakura' | { accent, accent2, keysBg, text })
     postMessage({ channel:'jjam-daw', type:'setTheme', theme:'sakura' | {...} })
   Built-in presets: cyan (default) · sakura · gold · sunset · mint · violet.
   Applied vars: --accent, --accent2, --glow, --keys-bg, --cyan (−− active UI accent), --text (custom only).
   Persisted in localStorage so a standalone reload keeps the last skin. */
(function () {
  'use strict';
  const KEY = 'jjamdaw.theme.v1';

  // v7: matte studio palette — restrained, non-neon accent tones (ids kept for saved prefs)
  const PRESETS = {
    cyan:   { id: 'cyan',   name: '스튜디오 앰버', accent: '#e5953c', accent2: '#c97a2c', keysBg: '#0d0e11' },
    sakura: { id: 'sakura', name: '로즈우드',     accent: '#cf7d8a', accent2: '#a85c69', keysBg: '#120d0f' },
    gold:   { id: 'gold',   name: '골드',         accent: '#d9b45a', accent2: '#b08a36', keysBg: '#12100a' },
    sunset: { id: 'sunset', name: '선셋',         accent: '#d9844f', accent2: '#b5623a', keysBg: '#120e0c' },
    mint:   { id: 'mint',   name: '민트',         accent: '#5fa88c', accent2: '#4a8a72', keysBg: '#0b1210' },
    violet: { id: 'violet', name: '바이올렛',     accent: '#908cc4', accent2: '#726ea8', keysBg: '#0f0e15' },
  };
  const LIST = ['cyan', 'sakura', 'gold', 'sunset', 'mint', 'violet'];
  const FALLBACK = PRESETS.cyan;

  function safeColor(c, fb) {
    if (typeof c !== 'string') return fb;
    c = c.trim();
    if (!c || c.length > 36) return fb;
    if (/[;{}<>"'\\]/.test(c)) return fb;
    return c;
  }
  function parseHex(c) {
    if (typeof c !== 'string') return null;
    let h = c.trim().replace(/^#/, '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function glowOf(color, a) {
    const rgb = parseHex(color);
    if (rgb) return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
    return `color-mix(in srgb, ${color} ${Math.round(a * 100)}%, transparent)`;
  }

  function resolve(theme) {
    if (theme && typeof theme === 'object' && !Array.isArray(theme)) {
      const id = typeof theme.id === 'string' && PRESETS[theme.id] ? theme.id : (typeof theme.name === 'string' && PRESETS[theme.name] ? theme.name : 'custom');
      const base = PRESETS[id] || (typeof theme.base === 'string' && PRESETS[theme.base] ? PRESETS[theme.base] : FALLBACK);
      const accent = safeColor(theme.accent, base.accent);
      const accent2 = safeColor(theme.accent2 != null ? theme.accent2 : theme.accent, base.accent2);
      const keysBg = safeColor(theme.keysBg, base.keysBg);
      const text = theme.text != null ? safeColor(theme.text, null) : null;
      const name = typeof theme.name === 'string' && theme.name && !PRESETS[theme.name] ? theme.name.slice(0, 20) : (PRESETS[id] ? PRESETS[id].name : '커스텀');
      return { id, name, accent, accent2, keysBg, text };
    }
    if (typeof theme === 'string') {
      const k = theme.trim().toLowerCase();
      if (PRESETS[k]) return Object.assign({}, PRESETS[k], { text: null });
      return Object.assign({}, FALLBACK, { text: null });
    }
    return Object.assign({}, FALLBACK, { text: null });
  }

  let current = Object.assign({}, FALLBACK, { text: null });

  const T = {
    KEY, PRESETS, LIST,
    current() { return Object.assign({}, current); },
    resolve,
    apply(theme, opts) {
      const r = resolve(theme);
      const root = document.documentElement;
      if (root) {
        root.style.setProperty('--accent', r.accent);
        root.style.setProperty('--accent2', r.accent2);
        root.style.setProperty('--cyan', r.accent);
        root.style.setProperty('--glow', glowOf(r.accent, 0.16));
        root.style.setProperty('--keys-bg', r.keysBg);
        if (r.text) root.style.setProperty('--text', r.text); else root.style.removeProperty('--text');
        root.setAttribute('data-theme', r.id);
      }
      try { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', '#0d0e10'); } catch (_) {}
      current = r;
      if (!opts || !opts.silent) {
        try { localStorage.setItem(KEY, JSON.stringify(theme && typeof theme === 'object' ? theme : r.id)); } catch (_) {}
      }
      try { window.dispatchEvent(new CustomEvent('jjam-theme', { detail: T.current() })); } catch (_) {}
      return r.id;
    },
    load() {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { saved = null; }
      if (saved == null) return T.apply('cyan', { silent: true });
      return T.apply(saved, { silent: true });
    },
  };

  window.JJAMTheme = T;
  try { T.load(); } catch (_) {}
})();
