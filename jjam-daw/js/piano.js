/* JJ:AM DAW — piano.js : launch Piano view — 2-octave keyboard, velocity by touch,
   glissando strum/glide, Scale Lock, Key + 9 scale presets, Chord/Arp strip, REC. */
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

  const P = {
    ptr: new Map(),          // pointerId -> key entry
    padPtr: new Map(),       // pointerId -> chord pad entry
    sustained: new Set(),
    arps: new Map(),         // pointerId -> arp state
    _arpTimer: null,
    _root: null, _kb: null,
    W: 14, // white keys in 2 octaves
  };

  const el = id => document.getElementById(id);
  function sc() { return SCALES.find(s => s.id === Store.ui.scale) || SCALES[2]; }
  function chordSet() {
    const s = sc();
    if (s.notes.length === 7) return s.notes;
    const fallback = SCALES.find(x => x.id === (s.chordSet || 'major'));
    return fallback.notes;
  }
  function target() { return Store.armedSynth(); }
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
    // keyboard pointer events (glissando + multi-touch)
    P._kb.addEventListener('pointerdown', e => {
      const keyEl = e.target.closest('.wkey,.bkey');
      if (!keyEl) return;
      e.preventDefault();
      try { P._kb.setPointerCapture(e.pointerId); } catch (_) {}
      P._pressKey(e.pointerId, keyEl, e);
    });
    P._kb.addEventListener('pointermove', e => {
      const ent = P.ptr.get(e.pointerId);
      if (!ent) return;
      e.preventDefault();
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const keyEl = under && under.closest ? under.closest('.wkey,.bkey') : null;
      if (keyEl && keyEl !== ent.el) {
        P._releaseEntry(e.pointerId, true);
        P._pressKey(e.pointerId, keyEl, e);
      }
    });
    const up = e => { if (P.ptr.has(e.pointerId)) P._releaseEntry(e.pointerId, false); };
    P._kb.addEventListener('pointerup', up);
    P._kb.addEventListener('pointercancel', up);
    P._kb.addEventListener('lostpointercapture', up);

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
    el('pianoTarget').addEventListener('change', e => {
      const v = e.target.value;
      Store.ui.armedTrackId = v || null;
      Store.saveUi();
      P.render();
    });
    el('pianoPresets').addEventListener('click', e => {
      const chip = e.target.closest('[data-preset]');
      if (!chip) return;
      const id = chip.dataset.preset;
      const t0 = target();
      if (t0 && t0.type === 'synth' && t0.preset !== id && window.Undo) Undo.mark();
      Store.ui.preset = id;
      const t = t0;
      if (t && t.type === 'synth') { t.preset = id; t.name = (Engine.PRESETS[id] || {}).short || t.name; Store.touch(); }
      else if (t && t.type === 'sampler') { Store.ui.armedTrackId = null; }
      Store.saveUi(); P.render();
      const tr = target();
      Engine.preview(tr, 60, .7, .3);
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

  P.show = function () { P.render(); };

  /* ---------- rendering ---------- */
  P.render = function () {
    if (!P._root) return;
    const ui = Store.ui;
    // presets
    const t = target();
    const cur = currentPreset();
    el('pianoPresets').innerHTML = Engine.presetList().map(pr =>
      `<button class="chip ${t && t.type === 'synth' && cur === pr.id ? 'on' : ''}" data-preset="${pr.id}" style="--c:${pr.color}"><i class="dot"></i>${U.esc(pr.short)}</button>`
    ).join('');
    // target select
    const sel = el('pianoTarget');
    const synthTracks = Store.project.tracks.filter(x => x.type === 'synth' || x.type === 'sampler');
    sel.innerHTML = synthTracks.map(x => `<option value="${x.id}" ${ui.armedTrackId === x.id ? 'selected' : ''}>${x.type === 'sampler' ? '◈ ' : ''}${U.esc(x.name)}${x.type === 'sampler' ? ' (샘플러)' : ''}</option>`).join('')
      + `<option value="" ${!ui.armedTrackId ? 'selected' : ''}>＋ 새 트랙 (${U.esc((Engine.PRESETS[cur] || {}).short || '피아노')})</option>`;
    // key chips
    el('pianoKeyChips').innerHTML = U.noteNames.map((n, i) =>
      `<button class="kchip ${ui.keyRoot === i ? 'on' : ''} ${U.isBlack(i) ? 'blk' : ''}" data-root="${i}">${n}</button>`).join('');
    // scale chips
    el('pianoScaleChips').innerHTML = SCALES.map(s =>
      `<button class="chip sm ${ui.scale === s.id ? 'on' : ''}" data-scale="${s.id}">${U.esc(s.short)}</button>`).join('');
    // toggles
    el('scaleLockBtn').classList.toggle('on', !!ui.scaleLock);
    el('scaleLockBtn').textContent = '스케일 락 ' + (ui.scaleLock ? 'ON' : 'OFF');
    el('arpBtn').classList.toggle('on', !!ui.arp);
    el('strumBtn').classList.toggle('on', !!ui.strum);
    el('sustainBtn').classList.toggle('on', !!ui.sustain);
    U.$$('#padModeSeg [data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === ui.padMode));
    // pads
    const nPads = 8;
    let html = '';
    for (let i = 0; i < nPads; i++) {
      const v = voicing(i);
      html += `<button class="cpad ${ui.padMode === 'scale' ? 'scale-mode' : ''}" data-pad="${i}">
        <i class="pdeg">${v.degree}</i><b>${U.esc(v.name)}</b><span>${v.notes.length > 1 ? v.notes.map(n => U.noteName(n)).join(' ') : U.noteName(v.notes[0])}</span></button>`;
    }
    el('chordPads').innerHTML = html;
    // keyboard
    P.buildKeyboard();
    const o = ui.octave;
    el('octLabel').textContent = `C${o} – C${o + 1}`;
    el('pianoVel').textContent = (P.lastVel || 0.72).toFixed(2);
    el('scaleLockBtn').title = '음계 밖 건반을 막아 슬라이드도 음악적으로';
  };

  P.buildKeyboard = function () {
    const kb = P._kb; if (!kb) return;
    const base = midiBase();
    const whites = [], blacks = [];
    for (let o = 0; o < 2; o++) {
      const wOffsets = [0, 2, 4, 5, 7, 9, 11];
      wOffsets.forEach((off, wi) => whites.push({ midi: base + o * 12 + off, wi: o * 7 + wi }));
      [1, 3, 6, 8, 10].forEach(off => {
        const midi = base + o * 12 + off;
        // white index to the left of this black key
        const leftWhite = whites.filter(w => w.midi < midi).length - 1;
        blacks.push({ midi, afterWhite: leftWhite });
      });
    }
    const ww = 100 / 14, bw = ww * 0.62;
    let html = '';
    for (const w of whites) {
      const pc = w.midi % 12;
      const out = Store.ui.scaleLock && !inScale(w.midi);
      const rootCls = pc === Store.ui.keyRoot ? ' root' : '';
      const label = U.noteName(w.midi);
      html += `<div class="wkey${out ? ' out' : ''}${rootCls}" data-midi="${w.midi}" style="left:${(w.wi * ww).toFixed(4)}%;width:${ww.toFixed(4)}%"><span class="klabel">${label}</span></div>`;
    }
    for (const b of blacks) {
      const pc = b.midi % 12;
      const out = Store.ui.scaleLock && !inScale(b.midi);
      const rootCls = pc === Store.ui.keyRoot ? ' root' : '';
      const inCls = Store.ui.scaleLock && !out ? ' in' : '';
      const label = U.noteNames[pc];
      html += `<div class="bkey${out ? ' out' : ''}${inCls}${rootCls}" data-midi="${b.midi}" style="left:${((b.afterWhite + 1) * ww - bw / 2).toFixed(4)}%;width:${bw.toFixed(4)}%"><span class="klabel">${label}</span></div>`;
    }
    kb.innerHTML = html;
  };

  P.shiftOctave = function (d) {
    P.releaseAll();
    Store.ui.octave = U.clamp((Store.ui.octave || 4) + d, 1, 5);
    Store.saveUi();
    P.render();
    Engine.preview(target(), midiBase() + Store.ui.keyRoot, .65, .22);
  };

  P.toggleSustain = function () {
    Store.ui.sustain = !Store.ui.sustain;
    Store.saveUi();
    if (!Store.ui.sustain) P._flushSustained();
    el('sustainBtn').classList.toggle('on', !!Store.ui.sustain);
  };

  P._flushSustained = function () {
    for (const ent of Array.from(P.sustained)) {
      try { ent.handle && ent.handle.release && ent.handle.release(); } catch (_) {}
      if (ent.el) ent.el.classList.remove('down', 'sus');
      if (ent.track && ent.midi != null) Transport.noteOff(ent.track, ent.midi);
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

  P._pressKey = function (pointerId, keyEl, e) {
    if (keyEl.classList.contains('out')) return;
    const midi = +keyEl.dataset.midi;
    const vel = P._computeVel(e, keyEl);
    const tr = target();
    const handle = Engine.preview(tr, midi, vel, null);
    if (tr && Transport.recording) Transport.noteOn(tr, midi, vel);
    keyEl.classList.add('down');
    P.ptr.set(pointerId, { midi, vel, handle, el: keyEl, track: tr });
  };

  P._releaseEntry = function (pointerId, fromGlide) {
    const ent = P.ptr.get(pointerId);
    if (!ent) return;
    P.ptr.delete(pointerId);
    if (Store.ui.sustain && !fromGlide) {
      ent.el.classList.remove('down'); ent.el.classList.add('sus');
      P.sustained.add(ent);
      return;
    }
    try { ent.handle && ent.handle.release && ent.handle.release(); } catch (_) {}
    ent.el.classList.remove('down', 'sus');
    if (ent.track && Transport.recording) Transport.noteOff(ent.track, ent.midi);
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
          const beatAbs = Transport.startBeat + (when - Transport.startTime) / Transport.beatDur();
          Store.addNote(ent.track, Transport.recClipId, beatAbs, midi, dur / Transport.beatDur(), 0.72);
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
    if (P._kb) U.$$('.wkey.down,.bkey.down,.cpad.down', P._root).forEach(x => x.classList.remove('down'));
  };

  P.SCALES = SCALES;
  P.voicing = voicing;
  P.currentPreset = currentPreset;
  P.recordTarget = function () { return Store.ensureSynthTrack(P.currentPreset()); };
  P.inScale = inScale;

  window.Piano = P;
})();
