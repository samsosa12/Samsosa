/* JJ:AM DAW — mini-piano.js : ONE shared compact 1-octave playable keyboard dock
   used by BOTH Arrange (편곡) and Piano Roll (피아노 롤) via the 🎹 건반 toggle.
   - Plays the armed synth track (auto-selects the first synth track if needed; in the
     Piano Roll tab it plays the edited clip's track; during a MIDI REC take it always
     resolves to Transport.recTrackId so every key lands in the recording).
   - Records live through Transport.noteOn / noteOff (Arrange/Roll draw the notes live). */
(function () {
  'use strict';
  const U = window.U;

  const MP = {
    dock: null, keysEl: null, _ptr: new Map(), _wasShown: false, _renderedBase: null,
  };
  const el = id => document.getElementById(id);
  const WHITE_OFF = [0, 2, 4, 5, 7, 9, 11];
  const BLACK_AFTER = [0, 1, 3, 4, 5]; // black key sits between white index i and i+1
  const BLACK_OFF = [1, 3, 6, 8, 10];
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  function octave() { return U.clamp(Store.ui.octave || 4, 1, 5); }
  function midiBase() { return 12 * (octave() + 1); }
  function hostName() {
    if (Store.ui.view === 'xyfx') return 'xyfx';
    if (Store.ui.view !== 'tracks') return null;
    const sub = Store.ui.subview;
    if (sub === 'mixer') return Store.ui.fxOpen ? 'mixer' : null;
    return (sub === 'arrange' || sub === 'roll') ? sub : null;
  }
  /** v6: mixer INSERT FX audition — play the track whose FX panel is open (when it is a playable synth/sampler). */
  function mixerTrack() {
    if (Store.ui.view !== 'tracks' || Store.ui.subview !== 'mixer') return null;
    const t = Store.ui.mixFxTrackId ? Store.track(Store.ui.mixFxTrackId) : null;
    if (t && (t.type === 'synth' || t.type === 'sampler')) return t;
    return null;
  }

  MP.isOpen = function () { return !!Store.ui.miniPiano; };
  MP.isShown = function () { return MP.isOpen() && !!hostName(); };

  /** Read-only preview of the track that will receive key presses (for the dock header). */
  MP.peekTrack = function () {
    if (window.Transport && Transport.recording && Transport.recMode === 'midi' && Transport.recTrackId) {
      const rt = Store.track(Transport.recTrackId);
      if (rt && rt.type !== 'audio') return rt;
    }
    const mt = mixerTrack();
    if (mt) return mt;
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'roll' && window.Roll && Roll.clipId) {
      const f = Store.findClip(Roll.clipId);
      if (f && (f.track.type === 'synth' || f.track.type === 'sampler')) return f.track;
    }
    return Store.armedSynth() || Store.project.tracks.find(t => t.type === 'synth') || Store.project.tracks.find(t => t.type === 'sampler') || null;
  };

  /** Resolve the playable track for key presses: rec track → Mixer FX track → Roll clip track → armed synth → first synth → new. */
  MP.targetTrack = function () {
    if (window.Transport && Transport.recording && Transport.recMode === 'midi' && Transport.recTrackId) {
      const rt = Store.track(Transport.recTrackId);
      if (rt && rt.type !== 'audio') return rt;
    }
    const mt = mixerTrack();
    if (mt) { if (Store.ui.armedTrackId !== mt.id) { Store.ui.armedTrackId = mt.id; Store.saveUi(); } return mt; }
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'roll' && window.Roll && Roll.clipId) {
      const f = Store.findClip(Roll.clipId);
      if (f && (f.track.type === 'synth' || f.track.type === 'sampler')) {
        if (Store.ui.armedTrackId !== f.track.id) { Store.ui.armedTrackId = f.track.id; Store.saveUi(); }
        return f.track;
      }
    }
    const armed = Store.armedSynth();
    if (armed) return armed;
    // armed track is a drum/vocal (or nothing armed) → auto-select the first synth track
    const first = Store.project.tracks.find(t => t.type === 'synth') || Store.project.tracks.find(t => t.type === 'sampler');
    if (first) { Store.ui.armedTrackId = first.id; Store.saveUi(); return first; }
    if (window.Undo) Undo.mark();
    const t = Store.addTrack('synth', { preset: (window.Piano && Piano.currentPreset) ? Piano.currentPreset() : 'grand' });
    Store.ui.armedTrackId = t.id; Store.saveUi();
    return t;
  };

  MP._ensureDom = function () {
    if (MP.dock) return;
    const d = document.createElement('div');
    d.id = 'miniPianoDock';
    d.className = 'mp-dock';
    d.hidden = true;
    d.setAttribute('aria-label', '미니 피아노 건반');
    d.innerHTML =
      `<div class="mp-head">` +
        `<span class="mp-title"><b id="mpTrackName">—</b><i class="mp-preset" id="mpPresetTag" hidden></i></span>` +
        `<span class="mp-rec" id="mpRecBadge" hidden>● 녹음 중</span>` +
        `<span class="mp-sp"></span>` +
        `<button class="mp-ob" id="mpOctDn" aria-label="옥타브 내리기" title="옥타브 내리기">−</button>` +
        `<span class="mp-oct" id="mpOctLbl">C4</span>` +
        `<button class="mp-ob" id="mpOctUp" aria-label="옥타브 올리기" title="옥타브 올리기">＋</button>` +
        `<button class="mp-close" id="mpClose" aria-label="미니 건반 닫기" title="미니 건반 닫기">✕</button>` +
      `</div>` +
      `<div class="mp-keys" id="mpKeys"></div>`;
    document.body.appendChild(d);
    MP.dock = d; MP.keysEl = d.querySelector('#mpKeys');

    const kb = MP.keysEl;
    kb.addEventListener('pointerdown', e => {
      const k = e.target.closest('.mpk-w,.mpk-b'); if (!k) return;
      e.preventDefault();
      try { kb.setPointerCapture(e.pointerId); } catch (_) {}
      MP._press(e.pointerId, k, e);
    });
    kb.addEventListener('pointermove', e => {
      const ent = MP._ptr.get(e.pointerId); if (!ent) return;
      e.preventDefault();
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const k = under && under.closest ? under.closest('.mpk-w,.mpk-b') : null;
      if (k && k !== ent.el) { MP._release(e.pointerId); MP._press(e.pointerId, k, e); }
    });
    const up = e => { if (MP._ptr.has(e.pointerId)) MP._release(e.pointerId); };
    kb.addEventListener('pointerup', up);
    kb.addEventListener('pointercancel', up);
    kb.addEventListener('lostpointercapture', up);
    kb.addEventListener('contextmenu', e => e.preventDefault());

    d.querySelector('#mpOctDn').addEventListener('click', () => MP.shiftOctave(-1));
    d.querySelector('#mpOctUp').addEventListener('click', () => MP.shiftOctave(1));
    d.querySelector('#mpClose').addEventListener('click', () => MP.toggle(false));
    window.addEventListener('resize', () => { if (MP._wasShown) MP.sync(); });
  };

  MP._renderKeys = function () {
    if (!MP.keysEl) return;
    const base = midiBase();
    const ww = 100 / 7, bw = ww * 0.62;
    let html = '';
    WHITE_OFF.forEach((off, i) => {
      const midi = base + off;
      const lbl = (midi % 12 === 0) ? ('C' + octave()) : NAMES[midi % 12];
      html += `<div class="mpk-w" data-midi="${midi}">${lbl}</div>`;
    });
    BLACK_AFTER.forEach((wi, bi) => {
      const midi = base + BLACK_OFF[bi];
      html += `<div class="mpk-b" data-midi="${midi}" style="left:calc(${((wi + 1) * ww).toFixed(4)}% - ${(bw / 2).toFixed(3)}%);width:${bw.toFixed(3)}%"></div>`;
    });
    MP.keysEl.innerHTML = html;
    MP._renderedBase = base;
  };

  MP._press = function (pointerId, keyEl, e) {
    const midi = +keyEl.dataset.midi; if (!isFinite(midi)) return;
    const track = MP.targetTrack();
    const r = keyEl.getBoundingClientRect();
    const ratio = r.height > 0 ? U.clamp((e.clientY - r.top) / r.height, 0, 1) : 0.7;
    const vel = Math.round(U.clamp(0.5 + 0.5 * ratio, 0.3, 1) * 100) / 100;
    let handle = null;
    try { handle = Engine.preview(track, midi, vel, null); } catch (_) {}
    if (track && window.Transport && Transport.recording) Transport.noteOn(track, midi, vel);
    keyEl.classList.add('down');
    MP._ptr.set(pointerId, { midi, vel, el: keyEl, track, handle });
    MP.renderHeader();
  };

  MP._release = function (pointerId) {
    const ent = MP._ptr.get(pointerId); if (!ent) return;
    MP._ptr.delete(pointerId);
    try { ent.handle && ent.handle.release && ent.handle.release(); } catch (_) {}
    if (ent.el) ent.el.classList.remove('down');
    if (ent.track && window.Transport && Transport.recording && Transport.recMode === 'midi') {
      Transport.noteOff(ent.track, ent.midi);
    }
  };

  MP.releaseAll = function () {
    for (const pid of Array.from(MP._ptr.keys())) MP._release(pid);
    if (MP.keysEl) U.$$('.mpk-w.down,.mpk-b.down', MP.keysEl).forEach(k => k.classList.remove('down'));
  };

  MP.shiftOctave = function (d) {
    MP.releaseAll();
    Store.ui.octave = U.clamp(octave() + d, 1, 5); Store.saveUi();
    if (MP.keysEl) MP._renderKeys();
    MP.renderHeader();
  };

  MP.renderHeader = function () {
    if (!MP.dock) return;
    const t = MP.peekTrack();
    const nameEl = el('mpTrackName'); if (nameEl) nameEl.textContent = t ? t.name : '신스 트랙 없음';
    // v11: show which instrument the dock is actually playing (synth preset short name / sampler)
    const tagEl = el('mpPresetTag');
    if (tagEl) {
      const tag = !t ? '' : (t.type === 'sampler' ? '샘플러' : (t.type === 'synth' ? (((Engine.PRESETS[t.preset || 'grand'] || {}).short) || '피아노') : ''));
      tagEl.textContent = tag;
      tagEl.hidden = !tag;
      if (tag && t && t.type === 'synth') tagEl.style.setProperty('--c', (Engine.PRESETS[t.preset || 'grand'] || {}).color || '#f0b274');
    }
    const rec = el('mpRecBadge'); if (rec) rec.hidden = !(window.Transport && Transport.recording);
    const lbl = el('mpOctLbl'); if (lbl) lbl.textContent = 'C' + octave();
    if (MP._renderedBase !== midiBase() && MP.keysEl && MP.keysEl.children.length) MP._renderKeys();
  };

  /** Reconcile dock visibility, host padding classes, nav offset, keys and toolbar toggle states. */
  MP.sync = function () {
    MP._ensureDom();
    const d = MP.dock;
    const show = MP.isShown();
    if (!show) {
      if (MP._wasShown) MP.releaseAll();
      if (!d.hidden) d.hidden = true;
      document.body.classList.remove('mp-open', 'mp-host-arrange', 'mp-host-roll', 'mp-host-xyfx', 'mp-host-mixer');
      MP._wasShown = false;
    } else {
      const host = hostName();
      if (d.hidden) d.hidden = false;
      document.body.classList.add('mp-open');
      document.body.classList.toggle('mp-host-arrange', host === 'arrange');
      document.body.classList.toggle('mp-host-roll', host === 'roll');
      document.body.classList.toggle('mp-host-xyfx', host === 'xyfx');
      document.body.classList.toggle('mp-host-mixer', host === 'mixer');
      const nav = el('nav');
      const navH = (nav && getComputedStyle(nav).display !== 'none') ? Math.round(nav.getBoundingClientRect().height) : 0;
      d.style.bottom = navH + 'px';
      if (MP._renderedBase !== midiBase() || !MP.keysEl.children.length) MP._renderKeys();
      MP.renderHeader();
      MP._wasShown = true;
    }
    U.$$('#arrToolsRow [data-arrtool="minipiano"], #rollMiniPianoBtn, #xyMiniPianoBtn, #mixFxMiniPianoBtn').forEach(b => {
      b.classList.toggle('on', MP.isOpen());
      b.setAttribute('aria-pressed', MP.isOpen() ? 'true' : 'false');
    });
  };

  MP.toggle = function (force) {
    const next = force == null ? !MP.isOpen() : !!force;
    Store.ui.miniPiano = next; Store.saveUi();
    if (!next) { MP.releaseAll(); U.toast('미니 건반 닫힘', 'info'); }
    else U.toast('미니 건반 열림 — 건반으로 연주하며 이펙트를 실시간으로 들어보세요', 'info');
    MP.sync();
    return next;
  };

  MP.init = function () { MP._ensureDom(); MP.sync(); };

  window.MiniPiano = MP;
})();
