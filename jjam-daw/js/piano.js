/* JJ:AM DAW — piano.js : launch Piano view — 1-Octave wide / 2-Octave keyboard,
   Focus mode (collapsible chord pads), pitch-bend strip (±2 st, spring-back),
   velocity by touch, glissando strum/glide, Scale Lock, Key + 9 scale presets,
   Chord/Arp strip, REC, desktop keycap hints + keyboard shortcut triggers. */
(function () {
  'use strict';
  const U = window.U;

  const SCALES = [
    { id: 'chromatic', name: '크로마틱', short: '크로마', notes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], chordSet: 'major' },
    { id: 'major', name: '메이저', short: '메이저', notes: [0, 2, 4, 5, 7, 9, 11] },
    { id: 'minor', name: '마이너', short: '마이너', notes: [0, 2, 3, 5, 7, 8, 10] },
    { id: 'dorian', name: '도리안', short: '도리안', notes: [0, 2, 3, 5, 7, 9, 10] },
    { id: 'phrygian', name: '프리지안', short: '프리지안', notes: [0, 1, 3, 5, 7, 8, 10] },
    { id: 'lydian', name: '리디안', short: '리디안', notes: [0, 2, 4, 6, 7, 9, 11] },
    { id: 'penta', name: '펜타토닉', short: '펜타', notes: [0, 3, 5, 7, 10], chordSet: 'minor' },
    { id: 'blues', name: '블루스/네오소울', short: '블루스', notes: [0, 3, 5, 6, 7, 10], chordSet: 'minor' },
    { id: 'citypop', name: '시티팝', short: '시티팝', notes: [0, 2, 4, 5, 7, 9, 10] },
  ];
  const QUALITY = {
    '0,4,7,11': 'maj7', '0,3,7,10': 'm7', '0,4,7,10': '7', '0,3,7,11': 'mMaj7', '0,3,6,10': 'm7♭5',
    '0,4,7,9': '6', '0,2,7,10': '7sus2', '0,5,7,10': '7sus4', '0,4,7': '', '0,3,7': 'm', '0,4,8': 'aug',
    '0,3,6': 'dim', '0,2,7': 'sus2', '0,5,7': 'sus4', '0,2,4,7': 'add9', '0,3,5,7,10': 'm11', '0,4,7,10,14': '9',
    '0,2,4,7,10': '9sus', '0,4,6,11': 'maj7♯11', '0,3,7,10,15': 'm9', '0,4,7,11,14': 'maj9',
  };

  /* Desktop keycap map (relative semitones from the left C of the visible keyboard) */
  const KEY_WHITE = [['A', 0], ['S', 2], ['D', 4], ['F', 5], ['G', 7], ['H', 9], ['J', 11], ['K', 12], ['L', 14], [';', 16], ["'", 17]];
  const KEY_BLACK = [['W', 1], ['E', 3], ['T', 6], ['Y', 8], ['U', 10], ['O', 13], ['P', 15]];

  const P = {
    ptr: new Map(),          // pointerId -> key entry
    padPtr: new Map(),       // pointerId -> chord pad entry
    sustained: new Set(),
    arps: new Map(),         // pointerId -> arp state
    holdEls: new Map(),      // keyEl -> Set(pointerIds) — keeps .down lit while any finger still holds the key
    _arpTimer: null,
    _root: null, _kb: null,
    bend: 0, _bendRaf: null, _bendKid: null,
  };

  const el = id => document.getElementById(id);
  function span() { return Store.ui.octSpan === 1 ? 1 : 2; }
  function whiteCount() { return 7 * span(); }
  function sc() { return SCALES.find(s => s.id === Store.ui.scale) || SCALES[2]; }
  function chordSet() {
    const s = sc();
    if (s.notes.length === 7) return s.notes;
    const fallback = SCALES.find(x => x.id === (s.chordSet || 'major'));
    return fallback.notes;
  }
  function target() {
    // v5: while a MIDI REC take is armed, keys/chords/arp ALWAYS resolve to the recording track
    // (even if a drum/vocal track is armed or the armed track changed mid-take).
    if (window.Transport && Transport.recording && Transport.recMode === 'midi' && Transport.recTrackId) {
      const rt = Store.track(Transport.recTrackId);
      if (rt && rt.type !== 'audio') return rt;
    }
    const as = Store.armedSynth();
    if (as) return as;
    // v9: armed track is a drum/vocal (or none) → never bypass the mixer strip with a raw grand preview;
    // route through the first existing synth (else sampler) track so volume · mute · FX still apply.
    return Store.project.tracks.find(t => t.type === 'synth') || Store.project.tracks.find(t => t.type === 'sampler') || null;
  }
  function currentPreset() { const t = target(); return t && t.type === 'synth' ? (t.preset || 'grand') : (Store.ui.preset || 'grand'); }
  function midiBase() { return 12 * (Store.ui.octave + 1); } // octave 4 → C4 = 60
  function inScale(midi) {
    const s = sc();
    if (s.id === 'chromatic') return true;
    return s.notes.includes((((midi - Store.ui.keyRoot) % 12) + 12) % 12);
  }

  /* ---------- voicings ---------- */
  function voicing(idx) {
    const s = sc();
    if (Store.ui.padMode === 'scale') {
      const n = s.notes.length;
      let base = midiBase() + Store.ui.keyRoot;
      if (base < 34) base += 12;
      let pitch = base + s.notes[idx % n] + 12 * Math.floor(idx / n);
      if (pitch > 93) pitch -= 12;
      return { notes: [pitch], name: U.noteName(pitch), degree: idx + 1 };
    }
    const set = chordSet(); const n = set.length;
    let base = midiBase() + Store.ui.keyRoot;
    if (base < 34) base += 12;
    const degOff = k => set[k % n] + 12 * Math.floor(k / n);
    const ks = [0, 2, 4, 6];
    let voices = ks.map(k => base + degOff(idx + k));
    if (voices[3] > 86) { base -= 12; voices = ks.map(k => base + degOff(idx + k)); }
    if (voices[0] < 32) { base += 12; voices = ks.map(k => base + degOff(idx + k)); }
    const rel = voices.map(v => v - voices[0]);
    const pcs = [...new Set(rel.map(v => ((v % 12) + 12) % 12))].sort((a, b) => a - b);
    const q = QUALITY[pcs.join(',')];
    const rootName = U.noteNames[((voices[0] % 12) + 12) % 12];
    return { notes: voices, name: rootName + (q == null ? '·' : q), degree: idx + 1 };
  }

  /* ---------- DOM build ---------- */
  P.init = function () {
    P._root = el('view-piano');
    P._kb = el('keyboard');
    P._accordion = null;
    // keyboard pointer events (glissando + multi-touch polyphony)
    P._kb.addEventListener('pointerdown', e => {
      const keyEl = e.target.closest('.wkey,.bkey');
      if (!keyEl) return;
      e.preventDefault();
      try { P._kb.setPointerCapture(e.pointerId); } catch (_) {}
      // v6: starting a slide on an out-of-scale (grey) key keeps a silent tracking entry so sliding into the
      // next in-scale key immediately plays it (no dead glissando at the scale edge)
      if (keyEl.classList.contains('out')) {
        if (P.ptr.has(e.pointerId)) P._releaseEntry(e.pointerId, true);
        P.ptr.set(e.pointerId, { midi: null, vel: 0, handle: null, el: keyEl, track: null, pointerId: e.pointerId });
        return;
      }
      P._pressKey(e.pointerId, keyEl, e);
    });
    P._kb.addEventListener('pointermove', e => {
      const ent = P.ptr.get(e.pointerId);
      if (!ent) return;
      e.preventDefault();
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const keyEl = under && under.closest ? under.closest('.wkey,.bkey') : null;
      if (keyEl && keyEl !== ent.el) {
        // v6: do NOT kill the slide when the finger crosses an .out (scale-locked) key —
        // keep the current note sounding until the finger enters the next playable in-scale key
        if (keyEl.classList.contains('out')) return;
        P._releaseEntry(e.pointerId, true);
        P._pressKey(e.pointerId, keyEl, e);
      }
    });
    const up = e => { if (P.ptr.has(e.pointerId)) P._releaseEntry(e.pointerId, false); };
    P._kb.addEventListener('pointerup', up);
    P._kb.addEventListener('pointercancel', up);
    P._kb.addEventListener('lostpointercapture', up);
    // iOS long-press callout guard on the keys
    P._kb.addEventListener('contextmenu', e => e.preventDefault());

    // chord / scale pads with glide-run across pads
    const pads = el('chordPads');
    pads.addEventListener('pointerdown', e => {
      const padEl = e.target.closest('.cpad');
      if (!padEl) return;
      e.preventDefault();
      try { pads.setPointerCapture(e.pointerId); } catch (_) {}
      P._pressPad(e.pointerId, padEl, e);
    });
    pads.addEventListener('pointermove', e => {
      const ent = P.padPtr.get(e.pointerId);
      if (!ent) return;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const padEl = under && under.closest ? under.closest('.cpad') : null;
      if (padEl && padEl !== ent.el) {
        P._releasePad(e.pointerId);
        P._pressPad(e.pointerId, padEl, e);
      }
    });
    const pup = e => { if (P.padPtr.has(e.pointerId)) P._releasePad(e.pointerId); };
    pads.addEventListener('pointerup', pup);
    pads.addEventListener('pointercancel', pup);
    pads.addEventListener('lostpointercapture', pup);

    // controls
    el('octDown').addEventListener('click', () => P.shiftOctave(-1));
    el('octUp').addEventListener('click', () => P.shiftOctave(1));
    el('sustainBtn').addEventListener('click', () => P.toggleSustain());
    el('scaleLockBtn').addEventListener('click', () => { Store.ui.scaleLock = !Store.ui.scaleLock; Store.saveUi(); P.render(); });
    el('arpBtn').addEventListener('click', () => { Store.ui.arp = !Store.ui.arp; Store.saveUi(); P.render(); });
    el('strumBtn').addEventListener('click', () => { Store.ui.strum = !Store.ui.strum; Store.saveUi(); P.render(); });
    const spanSeg = el('octSpanSeg');
    if (spanSeg) spanSeg.addEventListener('click', e => { const b = e.target.closest('[data-span]'); if (b) P.setSpan(+b.dataset.span); });
    const fbtn = el('focusBtn');
    if (fbtn) fbtn.addEventListener('click', () => P.toggleFocus());
    const tdots = el('themeDots');
    if (tdots) tdots.addEventListener('click', e => {
      const b = e.target.closest('[data-theme]'); if (!b || !window.JJAMTheme) return;
      const id = JJAMTheme.apply(b.dataset.theme);
      P.render();
      if (window.App && Store.ui.view === 'project' && window.Project) Project.render();
      if (window.Embed && Embed.sync) Embed.sync();
      U.toast('피아노 스킨 · ' + ((JJAMTheme.PRESETS[id] || {}).name || id));
    });
    const dtabs = el('pianoDrawerTabs');
    if (dtabs) dtabs.addEventListener('click', e => {
      const b = e.target.closest('[data-pdrawer]');
      if (b) P.toggleDrawer(b.dataset.pdrawer);
    });
    P._initBend();
    el('pianoTarget').addEventListener('change', e => {
      const v = e.target.value;
      if (!v) {
        // explicit "＋ 새 트랙" → create a fresh synth track and target it
        if (window.Undo) Undo.mark();
        const t = Store.addTrack('synth', { preset: currentPreset() });
        Store.ui.armedTrackId = t.id; Store.saveUi(); P.render();
        U.toast('새 피아노 트랙 · ' + t.name);
        return;
      }
      Store.ui.armedTrackId = v || null;
      Store.saveUi();
      P.render();
    });
    el('pianoPresets').addEventListener('click', e => {
      const chip = e.target.closest('[data-preset]');
      if (!chip) return;
      const id = chip.dataset.preset;
      if (!Engine.PRESETS[id]) return;
      // v11 fix: picking an instrument chip ALWAYS binds it to a real synth track -
      //   · synth target      → change that track's preset + name (Transport/pads/roll follow it)
      //   · sampler armed / drum or vocal armed / NO track at all → switch to an existing synth track,
      //     or create + arm a fresh synth track with this preset.
      // (Before: with no synth target only Store.ui.preset changed while Engine.preview fell back to a
      //  hard-coded grand piano, so the piano kept sounding like a plain piano.)
      let t = target();
      let created = false;
      if (!t || t.type !== 'synth') {
        t = Store.project.tracks.find(x => x.type === 'synth') || null;
        if (!t) { t = Store.addTrack('synth', { preset: id }); created = true; }
      }
      if (!created) {
        if (t.preset !== id && window.Undo) Undo.mark();
        t.preset = id;
        t.name = (Engine.PRESETS[id] || {}).short || t.name;
        Store.touch();
      }
      Store.ui.preset = id;
      if (Store.ui.armedTrackId !== t.id) Store.ui.armedTrackId = t.id;
      Store.saveUi();
      P.render();
      if (window.MiniPiano) { try { MiniPiano.sync(); MiniPiano.renderHeader(); } catch (_) {} }
      Engine.preview(t, 60, .7, .3);
    });
    el('pianoKeyChips').addEventListener('click', e => {
      const c = e.target.closest('[data-root]');
      if (!c) return;
      Store.ui.keyRoot = +c.dataset.root; Store.saveUi(); P.render();
    });
    el('pianoScaleChips').addEventListener('click', e => {
      const c = e.target.closest('[data-scale]');
      if (!c) return;
      Store.ui.scale = c.dataset.scale; Store.saveUi(); P.render();
    });
    el('padModeSeg').addEventListener('click', e => {
      const b = e.target.closest('[data-mode]');
      if (!b) return;
      Store.ui.padMode = b.dataset.mode; Store.saveUi(); P.render();
    });
  };

  /* ---------- v7: compact category chip row → expandable settings drawer ---------- */
  const DRAWERS = ['sound', 'scale', 'chord', 'skin'];
  P.openDrawer = function (name) {
    if (!DRAWERS.includes(name)) name = null;
    if ((Store.ui.pianoDrawer || null) === name) name = null;
    Store.ui.pianoDrawer = name; Store.saveUi();
    P.render();
  };
  P.toggleDrawer = function (name) { P.openDrawer(name); };
  P.closeDrawer = function () { if (Store.ui.pianoDrawer) { Store.ui.pianoDrawer = null; Store.saveUi(); P.render(); } };

  P.show = function () { P.render(); };

  /* ---------- pitch bend strip (±2 st, spring-back to 0) ---------- */
  P._initBend = function () {
    const strip = el('pitchBend');
    if (!strip) return;
    const fromEvt = e => {
      const r = strip.getBoundingClientRect();
      const ratio = U.clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
      P.setBend(Math.round((ratio * 2 - 1) * 200) / 100); // −2.00 … +2.00 st
    };
    strip.addEventListener('pointerdown', e => {
      if (e.button != null && e.button > 0) return;
      e.preventDefault();
      cancelAnimationFrame(P._bendRaf); P._bendRaf = null;
      strip._drag = e.pointerId;
      try { strip.setPointerCapture(e.pointerId); } catch (_) {}
      strip.classList.add('active');
      fromEvt(e);
    });
    strip.addEventListener('pointermove', e => { if (strip._drag === e.pointerId) { e.preventDefault(); fromEvt(e); } });
    const end = e => {
      if (strip._drag !== e.pointerId) return;
      strip._drag = null; strip.classList.remove('active');
      P.springBend();
    };
    strip.addEventListener('pointerup', end);
    strip.addEventListener('pointercancel', end);
    strip.addEventListener('lostpointercapture', end);
    strip.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const v = U.clamp((P.bend || 0) + (e.key === 'ArrowRight' ? 0.5 : -0.5), -2, 2);
      P.setBend(v);
      clearTimeout(P._bendKid); P._bendKid = setTimeout(() => P.springBend(), 260);
    });
  };

  P._paintBend = function () {
    const strip = el('pitchBend');
    const b = Math.abs(P.bend || 0) < 0.005 ? 0 : P.bend;
    const p = (b + 2) / 4; // 0..1 (0.5 = center)
    if (strip) {
      const thumb = el('bendThumb'), fill = el('bendFill');
      if (thumb) thumb.style.left = (p * 100).toFixed(2) + '%';
      if (fill) {
        fill.style.left = (Math.min(p, 0.5) * 100).toFixed(2) + '%';
        fill.style.width = (Math.abs(p - 0.5) * 100).toFixed(2) + '%';
      }
      strip.style.setProperty('--p', p.toFixed(3));
      strip.classList.toggle('bent', Math.abs(b) > 0.01);
      strip.setAttribute('aria-valuenow', b.toFixed(2));
      strip.setAttribute('aria-valuetext', (b > 0 ? '+' : '') + b.toFixed(2) + ' semitones');
    }
    const v = el('bendVal');
    if (v) v.textContent = (b === 0 ? '0.0' : (b > 0 ? '+' : '−') + Math.abs(b).toFixed(1)) + ' st';
  };

  P.setBend = function (v) {
    cancelAnimationFrame(P._bendRaf); P._bendRaf = null;
    P._applyBend(U.clamp(+v || 0, -2, 2));
  };
  P._applyBend = function (v) {
    P.bend = v;
    if (window.Engine && Engine.setBend) { try { Engine.setBend(v); } catch (_) {} }
    P._paintBend();
  };
  /** Smooth spring back to 0 when the finger lifts. */
  P.springBend = function () {
    cancelAnimationFrame(P._bendRaf);
    const from = P.bend || 0;
    if (Math.abs(from) < 0.005) { P._applyBend(0); return; }
    const t0 = (window.performance ? performance.now() : Date.now()), dur = 150;
    const step = t => {
      const k = Math.min(1, (t - t0) / dur);
      const v = from * (1 - k) * (1 - k);
      if (k >= 1 || Math.abs(v) < 0.005) { P._bendRaf = null; P._applyBend(0); return; }
      P._applyBend(v);
      P._bendRaf = requestAnimationFrame(step);
    };
    P._bendRaf = requestAnimationFrame(step);
  };
  P.resetBend = function () {
    cancelAnimationFrame(P._bendRaf); P._bendRaf = null;
    const strip = el('pitchBend'); if (strip) { strip._drag = null; strip.classList.remove('active'); }
    if (P.bend) P._applyBend(0);
  };

  /* ---------- 1-oct wide ↔ 2-oct, focus mode ---------- */
  P.setSpan = function (n) {
    n = +n === 1 ? 1 : 2;
    if (Store.ui.octSpan === n) return;
    P.releaseAll();
    Store.ui.octSpan = n; Store.saveUi();
    P.render();
    if (window.Embed && Embed.sync) Embed.sync();
    U.toast(n === 1 ? '1옥타브 와이드 건반 — 건반이 넓어졌어요' : '2옥타브 건반');
  };

  P.toggleFocus = function () {
    P.releaseAll();
    Store.ui.focusPiano = !Store.ui.focusPiano; Store.saveUi();
    P.render();
    if (window.Embed && Embed.sync) Embed.sync();
    U.toast(Store.ui.focusPiano ? '집중 모드 — 코드 패드를 접고 건반을 넓혔어요' : '집중 모드 종료');
  };
  P.setFocus = function (on) {
    const v = !!on;
    if (!!Store.ui.focusPiano === v) return;
    P.releaseAll();
    Store.ui.focusPiano = v; Store.saveUi();
    P.render();
    if (window.Embed && Embed.sync) Embed.sync();
  };

  /* ---------- rendering ---------- */
  P.render = function () {
    if (!P._root) return;
    const ui = Store.ui;
    const sp = span();
    // focus mode class (view + body so embed/tracks layouts can react)
    P._root.classList.toggle('focus', !!ui.focusPiano);
    if (document.body) document.body.classList.toggle('piano-focus', !!ui.focusPiano);
    // presets
    const t = target();
    const cur = currentPreset();
    const isSamplerT = !!(t && t.type === 'sampler');
    const curPr = Engine.PRESETS[cur] || {};
    // v11: keep the engaged preset chip lit even before any synth track exists (Store.ui.preset)
    el('pianoPresets').innerHTML = Engine.presetList().map(pr =>
      `<button class="chip ${!isSamplerT && cur === pr.id ? 'on' : ''}" data-preset="${pr.id}" aria-pressed="${!isSamplerT && cur === pr.id ? 'true' : 'false'}" style="--c:${pr.color}"><i class="dot"></i>${U.esc(pr.short)}</button>`
    ).join('');
    // target select
    const sel = el('pianoTarget');
    const synthTracks = Store.project.tracks.filter(x => x.type === 'synth' || x.type === 'sampler');
    const armedSyn = Store.armedSynth();
    // v9: show the track the piano is actually routed to (falls back to a synth track when a drum/vocal is armed)
    const selId = armedSyn ? armedSyn.id : (t && synthTracks.includes(t) ? t.id : '');
    sel.innerHTML = synthTracks.map(x => `<option value="${x.id}" ${selId === x.id ? 'selected' : ''}>${x.type === 'sampler' ? '◈ ' : ''}${U.esc(x.name)}${x.type === 'sampler' ? ' (샘플러)' : ''}</option>`).join('')
      + `<option value="" ${!selId ? 'selected' : ''}>＋ 새 트랙 (${U.esc((Engine.PRESETS[cur] || {}).short || '피아노')})</option>`;
    // key chips
    el('pianoKeyChips').innerHTML = U.noteNames.map((n, i) =>
      `<button class="kchip ${ui.keyRoot === i ? 'on' : ''} ${U.isBlack(i) ? 'blk' : ''}" data-root="${i}">${n}</button>`).join('');
    // scale chips
    el('pianoScaleChips').innerHTML = SCALES.map(s =>
      `<button class="chip sm ${ui.scale === s.id ? 'on' : ''}" data-scale="${s.id}">${U.esc(s.short)}</button>`).join('');
    // v7 drawer state: only one compact settings panel open at a time (default collapsed)
    const dr = DRAWERS.includes(ui.pianoDrawer) ? ui.pianoDrawer : null;
    const drHost = el('pianoDrawer');
    if (drHost) drHost.hidden = !dr;
    U.$$('#pianoDrawerTabs [data-pdrawer]').forEach(b => {
      const on = b.dataset.pdrawer === dr;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    U.$$('#pianoDrawer .pd-panel').forEach(pn => { pn.hidden = pn.dataset.pd !== dr; });
    // drawer chip summaries
    const sSound = el('pdtSound'), sScale = el('pdtScale'), sChord = el('pdtChord');
    if (sSound) sSound.textContent = isSamplerT ? '샘플러' : (curPr.short || '피아노');
    // v11: active instrument clearly shown on the piano nameplate (fallboard deck) + landscape bar chip
    const pInst = el('pianoInst'), pInstBar = el('pianoInstBar');
    if (pInst) { pInst.textContent = isSamplerT ? '샘플러' : (curPr.name || '그랜드 피아노'); pInst.style.setProperty('--c', curPr.color || '#e6b97c'); pInst.dataset.preset = isSamplerT ? 'sampler' : cur; }
    if (pInstBar) { pInstBar.textContent = isSamplerT ? '샘플러' : ('♪ ' + (curPr.short || '피아노')); pInstBar.style.setProperty('--c', curPr.color || '#e6b97c'); }
    if (sScale) sScale.textContent = (U.noteNames[ui.keyRoot] || 'C') + ' ' + (sc().short || '');
    if (sChord) sChord.textContent = (ui.padMode === 'chord' ? '코드' : '스케일') + (ui.arp ? ' · ARP' : '') + (ui.strum ? ' · 스트럼' : '');
    // toggles
    el('scaleLockBtn').classList.toggle('on', !!ui.scaleLock);
    el('scaleLockBtn').textContent = '스케일 락 ' + (ui.scaleLock ? 'ON' : 'OFF');
    el('arpBtn').classList.toggle('on', !!ui.arp);
    el('strumBtn').classList.toggle('on', !!ui.strum);
    el('sustainBtn').classList.toggle('on', !!ui.sustain);
    U.$$('#padModeSeg [data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === ui.padMode));
    // octave span seg + focus toggle
    U.$$('#octSpanSeg [data-span]').forEach(b => { const on = +b.dataset.span === sp; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const fbtn = el('focusBtn');
    if (fbtn) {
      fbtn.classList.toggle('on', !!ui.focusPiano);
      fbtn.setAttribute('aria-pressed', ui.focusPiano ? 'true' : 'false');
      fbtn.textContent = ui.focusPiano ? '집중 닫기' : '집중';
      fbtn.title = ui.focusPiano ? '집중 모드 닫기 — 코드 패드 다시 표시' : '코드 패드를 접고 건반을 크게 (집중 모드)';
    }
    // theme dots (focus bar skin picker)
    const tdots = el('themeDots');
    if (tdots && window.JJAMTheme) {
      const curTheme = (JJAMTheme.current() || {}).id;
      tdots.innerHTML = JJAMTheme.LIST.map(id => {
        const pr = JJAMTheme.PRESETS[id];
        return `<button class="tdot ${curTheme === id ? 'on' : ''}" data-theme="${id}" title="스킨 · ${U.esc(pr.name)}" aria-label="스킨 ${U.esc(pr.name)}" style="--tc:${pr.accent}"></button>`;
      }).join('');
    }
    // pads
    const nPads = 8;
    let html = '';
    for (let i = 0; i < nPads; i++) {
      const v = voicing(i);
      html += `<button class="cpad ${ui.padMode === 'scale' ? 'scale-mode' : ''}" data-pad="${i}">
        <i class="pdeg">${v.degree}</i><i class="kc pad-kc">${i + 1}</i><b>${U.esc(v.name)}</b><span>${v.notes.length > 1 ? v.notes.map(n => U.noteName(n)).join(' ') : U.noteName(v.notes[0])}</span></button>`;
    }
    el('chordPads').innerHTML = html;
    // keyboard
    P.buildKeyboard();
    const o = ui.octave;
    el('octLabel').textContent = sp === 1 ? `C${o} – B${o}` : `C${o} – C${o + 1}`;
    el('pianoVel').textContent = (P.lastVel || 0.72).toFixed(2);
    el('scaleLockBtn').title = '음계 밖 건반을 막아 슬라이드도 음악적으로';
    P._paintBend();
  };

  P.buildKeyboard = function () {
    const kb = P._kb; if (!kb) return;
    const base = midiBase();
    const sp = span();
    const wCount = 7 * sp;
    const whites = [], blacks = [];
    for (let o = 0; o < sp; o++) {
      const wOffsets = [0, 2, 4, 5, 7, 9, 11];
      wOffsets.forEach((off, wi) => whites.push({ midi: base + o * 12 + off, wi: o * 7 + wi }));
      [1, 3, 6, 8, 10].forEach((off, bi) => {
        const midi = base + o * 12 + off;
        // white index to the left of this black key: C#→0, D#→1, F#→3, G#→4, A#→5
        const afterWhite = o * 7 + [0, 1, 3, 4, 5][bi];
        blacks.push({ midi, afterWhite });
      });
    }
    const ww = 100 / wCount, bw = ww * 0.62;
    kb.classList.toggle('span-1', sp === 1);
    kb.classList.toggle('span-2', sp === 2);
    const keyOf = (list, rel) => { const f = list.find(x => x[1] === rel); return f ? f[0] : ''; };
    let html = '';
    for (const w of whites) {
      const pc = w.midi % 12;
      const out = Store.ui.scaleLock && !inScale(w.midi);
      const rootCls = pc === Store.ui.keyRoot ? ' root' : '';
      const label = U.noteName(w.midi);
      const kc = keyOf(KEY_WHITE, w.midi - base);
      html += `<div class="wkey${out ? ' out' : ''}${rootCls}" data-midi="${w.midi}" style="left:${(w.wi * ww).toFixed(4)}%;width:${ww.toFixed(4)}%">${kc ? `<i class="kc">${U.esc(kc)}</i>` : ''}<span class="klabel">${label}</span></div>`;
    }
    for (const b of blacks) {
      const pc = b.midi % 12;
      const out = Store.ui.scaleLock && !inScale(b.midi);
      const rootCls = pc === Store.ui.keyRoot ? ' root' : '';
      const inCls = Store.ui.scaleLock && !out ? ' in' : '';
      const label = U.noteNames[pc];
      const kc = keyOf(KEY_BLACK, b.midi - base);
      html += `<div class="bkey${out ? ' out' : ''}${inCls}${rootCls}" data-midi="${b.midi}" style="left:${((b.afterWhite + 1) * ww - bw / 2).toFixed(4)}%;width:${bw.toFixed(4)}%">${kc ? `<i class="kc">${U.esc(kc)}</i>` : ''}<span class="klabel">${label}</span></div>`;
    }
    kb.innerHTML = html;
  };

  P.shiftOctave = function (d) {
    P.releaseAll();
    Store.ui.octave = U.clamp((Store.ui.octave || 4) + d, 1, 5);
    Store.saveUi();
    P.render();
    Engine.preview(target(), midiBase() + Store.ui.keyRoot, .65, .22);
    if (window.Embed && Embed.sync) Embed.sync();
  };

  P.toggleSustain = function () {
    Store.ui.sustain = !Store.ui.sustain;
    Store.saveUi();
    if (!Store.ui.sustain) P._flushSustained();
    el('sustainBtn').classList.toggle('on', !!Store.ui.sustain);
    return Store.ui.sustain;
  };

  P._flushSustained = function () {
    for (const ent of Array.from(P.sustained)) {
      try { ent.handle && ent.handle.release && ent.handle.release(); } catch (_) {}
      if (ent.el) ent.el.classList.remove('down', 'sus');
      if (ent.track && ent.midi != null) Transport.noteOff(ent.track, ent.midi);
      P._unhold(ent.el, ent.pointerId);
    }
    P.sustained.clear();
  };

  P._computeVel = function (e, keyEl) {
    const r = keyEl.getBoundingClientRect();
    let ratio = r.height > 0 ? (e.clientY - r.top) / r.height : 0.5;
    ratio = U.clamp(ratio, 0, 1);
    let vel = 0.42 + 0.58 * ratio;
    if (e.pointerType === 'pen' && e.pressure > 0) vel = 0.5 * vel + 0.5 * (0.3 + 0.7 * e.pressure);
    vel = Math.round(U.clamp(vel, 0.25, 1) * 100) / 100;
    P.lastVel = vel;
    const vEl = el('pianoVel'); if (vEl) vEl.textContent = vel.toFixed(2);
    return vel;
  };

  /* key hold reference counts — a key stays lit while ANY pointer still holds it */
  P._markHold = function (keyEl, pointerId) {
    let set = P.holdEls.get(keyEl);
    if (!set) { set = new Set(); P.holdEls.set(keyEl, set); }
    set.add(pointerId);
  };
  P._unhold = function (keyEl, pointerId) {
    if (!keyEl) return 0;
    const set = P.holdEls.get(keyEl);
    if (!set) return 0;
    if (pointerId != null) set.delete(pointerId);
    else set.clear();
    if (!set.size) { P.holdEls.delete(keyEl); return 0; }
    return set.size;
  };

  P._pressKey = function (pointerId, keyEl, e) {
    if (keyEl.classList.contains('out')) return;
    if (P.ptr.has(pointerId)) P._releaseEntry(pointerId, true);
    const midi = +keyEl.dataset.midi;
    const vel = P._computeVel(e, keyEl);
    const tr = target();
    const handle = Engine.preview(tr, midi, vel, null);
    if (tr && Transport.recording) Transport.noteOn(tr, midi, vel);
    P._markHold(keyEl, pointerId);
    keyEl.classList.add('down');
    P.ptr.set(pointerId, { midi, vel, handle, el: keyEl, track: tr, pointerId });
  };

  P._releaseEntry = function (pointerId, fromGlide) {
    const ent = P.ptr.get(pointerId);
    if (!ent) return;
    P.ptr.delete(pointerId);
    const others = ent.el ? P._unhold(ent.el, pointerId) : 0;
    if (Store.ui.sustain && !fromGlide) {
      P.sustained.add(ent);
      if (ent.el && !others) { ent.el.classList.remove('down'); ent.el.classList.add('sus'); }
      return;
    }
    try { ent.handle && ent.handle.release && ent.handle.release(); } catch (_) {}
    if (ent.el && !others) ent.el.classList.remove('down', 'sus');
    if (ent.track && Transport.recording && ent.midi != null) Transport.noteOff(ent.track, ent.midi);
  };

  /* ---------- chord / scale pads ---------- */
  P._pressPad = function (pointerId, padEl, e) {
    const idx = +padEl.dataset.pad;
    const v = voicing(idx);
    const vel = 0.72;
    const tr = target();
    padEl.classList.add('down');
    if (Store.ui.padMode === 'chord' && Store.ui.arp) {
      const entry = { el: padEl, arp: true, notes: v.notes, track: tr, idx: 0 };
      P.padPtr.set(pointerId, entry);
      P.arps.set(pointerId, entry);
      P._startArp(pointerId, entry);
      return;
    }
    const entry = { el: padEl, notes: v.notes, handles: [], track: tr, midi: v.notes[0], vel, mode: Store.ui.padMode };
    P.padPtr.set(pointerId, entry);
    const ac = Engine.ctx || Engine.ac();
    const strum = Store.ui.padMode === 'chord' && Store.ui.strum && v.notes.length > 1;
    v.notes.forEach((m, i) => {
      if (strum) {
        // staggered strum → each note starts slightly later, held until release
        const when = ac.currentTime + 0.006 + i * 0.026;
        let h = null;
        try {
          Engine.sync();
          const out = tr ? (Engine.liveStrip(tr.id) ? Engine.liveStrip(tr.id).input : Engine.liveMasterIn()) : Engine.liveMasterIn();
          if (tr && tr.type === 'drum') h = null;
          else h = Engine.triggerTrack(ac, out, tr || { type: 'synth', preset: currentPreset() }, m, vel, when, null, false);
        } catch (_) {}
        entry.handles.push(h);
      } else {
        entry.handles.push(Engine.preview(tr, m, vel, null));
      }
      if (tr && Transport.recording) Transport.noteOn(tr, m, vel);
    });
  };

  P._releasePad = function (pointerId) {
    const ent = P.padPtr.get(pointerId);
    if (!ent) return;
    P.padPtr.delete(pointerId);
    ent.el.classList.remove('down');
    if (ent.arp) { P.arps.delete(pointerId); P._stopArpIfIdle(); return; }
    for (const h of ent.handles) { try { h && h.release && h.release(); } catch (_) {} }
    if (ent.track && Transport.recording) for (const m of ent.notes) Transport.noteOff(ent.track, m);
  };

  /* programmatic pad press/release for the desktop keyboard shortcuts (1–8) */
  P.pressPadKey = function (idx) {
    idx = U.clamp(+idx || 0, 0, 7);
    const pid = 'pk:' + idx;
    if (P.padPtr.has(pid)) return;
    const padEl = document.querySelector(`#chordPads .cpad[data-pad="${idx}"]`);
    if (!padEl) return;
    P._pressPad(pid, padEl, null);
  };
  P.releasePadKey = function (idx) {
    idx = U.clamp(+idx || 0, 0, 7);
    const pid = 'pk:' + idx;
    if (P.padPtr.has(pid)) P._releasePad(pid);
  };
  P.pressKeyByMidi = function (midi, vel) {
    midi = +midi;
    const keyEl = document.querySelector(`#keyboard .wkey[data-midi="${midi}"], #keyboard .bkey[data-midi="${midi}"]`);
    if (keyEl && keyEl.classList.contains('out')) return false;
    const pid = 'kbd:' + midi;
    if (P.ptr.has(pid)) P._releaseEntry(pid, true);
    const v = vel == null ? 0.78 : vel;
    const tr = target();
    const handle = Engine.preview(tr, midi, v, null);
    if (tr && Transport.recording) Transport.noteOn(tr, midi, v);
    if (keyEl) { P._markHold(keyEl, pid); keyEl.classList.add('down'); }
    P.ptr.set(pid, { midi, vel: v, handle, el: keyEl, track: tr, pointerId: pid });
    P.lastVel = v; const vEl = el('pianoVel'); if (vEl) vEl.textContent = v.toFixed(2);
    return true;
  };
  P.releaseKeyByMidi = function (midi) {
    const pid = 'kbd:' + (+midi);
    if (P.ptr.has(pid)) P._releaseEntry(pid, false);
  };

  P._startArp = function (pointerId, entry) {
    const ac = Engine.ac();
    const notes = entry.notes.slice();
    const seq = notes.concat([notes[notes.length - 1] + 12], notes.slice(1, notes.length - 1).reverse());
    entry.seq = seq; entry.idx = 0;
    entry.nextTime = ac.currentTime + 0.01;
    entry.stepSec = (Store.ui.arpRate || 0.25) * (60 / Store.project.bpm);
    if (!P._arpTimer) P._arpTimer = setInterval(() => P._arpTick(), 25);
    P._arpTick();
  };

  P._arpTick = function () {
    if (!P.arps.size) return;
    const ac = Engine.ctx; if (!ac) return;
    const look = ac.currentTime + 0.1;
    for (const [pid, ent] of P.arps.entries()) {
      let guard = 0;
      while (ent.nextTime < look && guard++ < 8) {
        const midi = ent.seq[ent.idx % ent.seq.length];
        const when = ent.nextTime;
        const dur = ent.stepSec * 0.92;
        try {
          Engine.sync();
          const tr = ent.track;
          const out = tr ? (Engine.liveStrip(tr.id) ? Engine.liveStrip(tr.id).input : Engine.liveMasterIn()) : Engine.liveMasterIn();
          Engine.triggerTrack(ac, out, tr || { type: 'synth', preset: currentPreset() }, midi, 0.72, when, dur, false);
        } catch (_) {}
        if (ent.track && Transport.recording && Transport.recMode === 'midi' && Transport.recTrackId === ent.track.id) {
          const lin = Transport.startBeat + (when - Transport.startTime) / Transport.beatDur();
          const beatAbs = Transport.recBeatAt(lin);
          Transport._addRecNote(ent.track, midi, beatAbs, dur / Transport.beatDur(), 0.72);
        }
        ent.idx++;
        ent.nextTime += ent.stepSec;
      }
      ent.el.classList.toggle('arp-pulse', Math.floor(ent.idx / 2) % 2 === 0);
    }
  };
  P._stopArpIfIdle = function () {
    if (!P.arps.size && P._arpTimer) { clearInterval(P._arpTimer); P._arpTimer = null; }
  };

  P.releaseAll = function () {
    for (const pid of Array.from(P.ptr.keys())) P._releaseEntry(pid, true);
    for (const pid of Array.from(P.padPtr.keys())) P._releasePad(pid);
    P._flushSustained();
    for (const pid of Array.from(P.arps.keys())) { P.padPtr.delete(pid); P.arps.delete(pid); P._stopArpIfIdle(); }
    P.holdEls.clear();
    if (P._kb) U.$$('.wkey.down,.bkey.down,.cpad.down', P._root).forEach(x => x.classList.remove('down'));
    P.resetBend();
  };

  P.SCALES = SCALES;
  P.voicing = voicing;
  P.currentPreset = currentPreset;
  P.recordTarget = function () {
    const t = Store.ensureSynthTrack(P.currentPreset());
    try { P.render(); } catch (_) {}
    return t;
  };
  P.inScale = inScale;
  P.KEY_WHITE = KEY_WHITE;
  P.KEY_BLACK = KEY_BLACK;
  P.span = span;
  P.midiBase = midiBase;

  window.Piano = P;
})();
