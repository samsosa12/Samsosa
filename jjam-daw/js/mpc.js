/* JJ:AM DAW — mpc.js : 16 velocity pads, Note Repeat with vertical slide subdivision
   morph + horizontal velocity morph, per-pad tuning (pitch/gain/decay/pan),
   Live Record & Quantize, and a multi-lane drum Step Sequencer. */
(function () {
  'use strict';
  const U = window.U;

  const RATES = ['1/4', '1/8', '1/16', '1/32'];
  const RATE_STEPS = { '1/4': 1, '1/8': 0.5, '1/16': 0.25, '1/32': 0.125 };

  const M = {
    ptr: new Map(),     // pointerId -> { pad, el, vel, rate, repeat }
    _tick: null,
    _stepPaint: null,   // { adding:bool, visited:Set }
    _selPad: 0,
    _root: null,
    _ph: { bar: -1, step: -1 },
  };
  const el = id => document.getElementById(id);

  function track() { return Store.activeDrumTrack(); }
  function kitId() { const t = track(); return (t && t.kit) || Store.ui.kit || 'boombap'; }
  function previewTrack() {
    const t = track();
    return t || { type: 'drum', kit: kitId(), padEdits: {} };
  }
  function ensureTrack() { return Store.ensureDrumTrack(); }
  function padEditData(t, pad) {
    t.padEdits = t.padEdits || {};
    if (!t.padEdits[pad]) t.padEdits[pad] = { pitch: 0, gain: 0, decay: 1, pan: 0 };
    const e = t.padEdits[pad];
    if (e.pitch == null) e.pitch = 0; if (e.gain == null) e.gain = 0; if (e.decay == null) e.decay = 1; if (e.pan == null) e.pan = 0;
    return e;
  }

  M.init = function () {
    M._root = el('view-mpc');
    // v6: compact snap / grid selector synced with Arrange · Roll
    const snapRow = el('mpcSnapRow');
    if (snapRow) snapRow.addEventListener('click', e => {
      const b = e.target.closest('[data-mpcsnap]'); if (!b) return;
      Store.ui.snap = +b.dataset.mpcsnap; Store.saveUi();
      M.renderSnapRow();
      if (window.Arrange) { try { Arrange.renderTools(); Arrange.updateGrid(); } catch (_) {} }
      if (window.Roll) { try { R(); } catch (_) {} }
      const lab = ({ 4: '1마디', 2: '1/2', 1: '1/4', 0.5: '1/8', 0.25: '1/16', 0.125: '1/32' })[Store.ui.snap] || Store.ui.snap;
      U.toast('스냅 ' + lab + ' — MPC · 편곡 · 피아노 롤 공통');
    });
    // pads
    const area = el('mpcPadArea');
    area.addEventListener('pointerdown', e => {
      const padEl = e.target.closest('.mpad');
      if (!padEl) return;
      e.preventDefault();
      try { area.setPointerCapture(e.pointerId); } catch (_) {}
      M._padDown(e.pointerId, padEl, e);
    });
    area.addEventListener('pointermove', e => {
      const ent = M.ptr.get(e.pointerId);
      if (!ent) return;
      const r = ent.el.getBoundingClientRect();
      const x = U.clamp((e.clientX - r.left) / r.width, 0, 1);
      const y = U.clamp((e.clientY - r.top) / r.height, 0, 1);
      ent.el.style.setProperty('--px', x.toFixed(3));
      ent.el.style.setProperty('--py', y.toFixed(3));
      if (Store.ui.noteRepeat) {
        // vertical slide → subdivision morph (top 1/4 → bottom 1/32), horizontal → velocity
        const zone = Math.min(3, Math.floor(y * 4));
        const rate = RATES[zone];
        const vel = Math.round((0.4 + 0.6 * x) * 100) / 100;
        ent.rate = rate; ent.vel = vel;
        el('mpcReadout').textContent = `REP ${rate} · VEL ${vel.toFixed(2)}`;
        M._syncRateChips(rate);
      } else {
        const vel = Math.round((0.35 + 0.65 * y) * 100) / 100;
        ent.vel = vel;
        el('mpcReadout').textContent = `VEL ${vel.toFixed(2)}`;
      }
    });
    const up = e => { if (M.ptr.has(e.pointerId)) M._padUp(e.pointerId); };
    area.addEventListener('pointerup', up);
    area.addEventListener('pointercancel', up);
    area.addEventListener('lostpointercapture', up);

    // v7: MPC pads ↔ Step sequencer are chosen from the 악기 category bar (MPC · 스텝)
    el('mpcTarget').addEventListener('change', e => {
      const v = e.target.value;
      if (!v) { const t = Store.addTrack('drum', { kit: Store.ui.kit || 'boombap', name: '드럼' }); Store.ui.mpcDrumId = t.id; Store.ui.armedTrackId = t.id; }
      else { Store.ui.mpcDrumId = v; Store.ui.armedTrackId = v; }
      Store.saveUi(); M.render();
    });
    // kits
    el('mpcKits').addEventListener('click', e => {
      const c = e.target.closest('[data-kit]');
      if (!c) return;
      const kid = c.dataset.kit;
      const t0 = track();
      if (t0 && t0.kit !== kid && window.Undo) Undo.mark();
      Store.ui.kit = kid;
      const t = t0;
      if (t) { t.kit = kid; Store.touch(); }
      Store.saveUi(); M.render();
      Engine.preview(previewTrack(), 36 + 0, .85, null); // kick preview
    });
    // note repeat
    el('repToggle').addEventListener('click', () => { Store.ui.noteRepeat = !Store.ui.noteRepeat; Store.saveUi(); M.render(); });
    el('repRates').addEventListener('click', e => {
      const b = e.target.closest('[data-rate]');
      if (!b) return;
      Store.ui.repeatRate = b.dataset.rate;
      Store.saveUi(); M.render();
    });
    // rec / quantize
    el('mpcRecBtn').addEventListener('click', () => { if (window.App) App.toggleRecFor('mpc'); });
    el('mpcQuantBtn').addEventListener('click', () => {
      const t = track(); if (!t) { U.toast('드럼 트랙이 없어요'); return; }
      const step = Store.ui.snap || 0.25;
      const n = Store.quantizeTrack(t, step);
      const lab = ({ 4: '1마디', 2: '1/2', 1: '1/4', 0.5: '1/8', 0.25: '1/16', 0.125: '1/32' })[step] || (step + '박');
      U.toast(n ? `${n}개 노트를 ${lab} 그리드로 양자화했어요` : `이미 ${lab} 그리드에 맞춰져 있어요`);
      if (window.Arrange) Arrange.redrawClips();
    });
    el('mpcAutoQuant').addEventListener('click', () => { Store.ui.autoQuantize = !Store.ui.autoQuantize; Store.saveUi(); M.render(); });

    // pad editor sliders
    M._mkEditor();
    // step grid events
    const sg = el('stepGrid');
    sg.addEventListener('pointerdown', e => {
      const cell = e.target.closest('.scell');
      if (!cell) return;
      if (e.target.closest('.srow-play')) return;
      e.preventDefault();
      try { sg.setPointerCapture(e.pointerId); } catch (_) {}
      M._stepDown(cell, e);
    });
    sg.addEventListener('pointermove', e => {
      if (!M._stepPaint) return;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const cell = under && under.closest ? under.closest('.scell') : null;
      if (cell && sg.contains(cell) && !M._stepPaint.visited.has(cell)) { M._stepPaint.visited.add(cell); M._setStep(cell, M._stepPaint.adding); }
    });
    const sUp = () => { M._stepPaint = null; };
    sg.addEventListener('pointerup', sUp);
    sg.addEventListener('pointercancel', sUp);
    sg.addEventListener('lostpointercapture', sUp);
    sg.addEventListener('click', e => {
      const play = e.target.closest('.srow-play');
      if (play) { e.stopPropagation(); M._auditionPad(+play.dataset.pad); }
    });
    const stepLoopBtn = el('stepLoopBtn');
    if (stepLoopBtn) stepLoopBtn.addEventListener('click', () => M.toggleStepLoop());
    el('stepBarPrev').addEventListener('click', () => {
      Store.ui.stepBar = Math.max(0, (Store.ui.stepBar || 0) - 1); Store.saveUi();
      if (M._stepLoopOn) M.pinStepLoopBar();
      M.renderStep();
    });
    el('stepBarNext').addEventListener('click', () => {
      Store.ui.stepBar = Math.min(Store.project.bars - 1, (Store.ui.stepBar || 0) + 1); Store.saveUi();
      if (M._stepLoopOn) M.pinStepLoopBar();
      M.renderStep();
    });
    el('stepCopyNext').addEventListener('click', () => {
      const t = track(); if (!t) { U.toast('드럼 트랙이 없어요'); return; }
      const bars = Store.project.bars || 8, bar = Store.ui.stepBar || 0;
      if (bar >= bars - 1) { U.toast('마지막 마디예요 — 다음 마디가 없어요'); return; }
      const b0 = bar * 4, b1 = b0 + 4, b2 = b1 + 4;
      const src = [];
      for (const c of t.clips) {
        if (c.type === 'audio' || c.mute) continue;
        for (const n of c.notes) { const b = c.start + n.start; if (b >= b0 - 1e-6 && b < b1 - 1e-6) src.push({ rel: b - b0, pitch: n.pitch, dur: n.dur, vel: n.vel }); }
      }
      if (!src.length) { U.toast('이 마디에 복사할 스텝이 없어요'); return; }
      if (window.Undo) Undo.mark();
      const batch = fn => { if (window.Undo) Undo.suspend++; try { fn(); } finally { if (window.Undo && Undo.suspend > 0) Undo.suspend--; } };
      batch(() => {
        for (const c of t.clips) {
          if (c.type === 'audio') continue;
          c.notes = c.notes.filter(n => { const b = c.start + n.start; return !(b >= b1 - 1e-6 && b < b2 - 1e-6); });
        }
        for (const s of src) {
          const beat = b1 + s.rel;
          const clip = Store.ensureClipAt(t, beat, 4);
          Store.addNote(t, clip.id, beat, s.pitch, s.dur == null ? 0.25 : s.dur, s.vel == null ? 0.8 : s.vel);
        }
        Store.touch();
      });
      Store.ui.stepBar = bar + 1; Store.saveUi();
      M.render();
      if (window.Arrange) Arrange.redrawClips();
      U.toast(`마디 ${bar + 1} → ${bar + 2} 스텝 복사 완료`);
    });
    el('stepClear').addEventListener('click', () => {
      const t = track(); if (!t) return;
      const bar = Store.ui.stepBar || 0;
      const b0 = bar * 4, b1 = b0 + 4;
      if (window.Undo) Undo.mark();
      let removed = 0;
      for (const c of t.clips) {
        if (c.type === 'audio') continue;
        const before = c.notes.length;
        c.notes = c.notes.filter(n => { const b = c.start + n.start; return !(b >= b0 - 1e-6 && b < b1 - 1e-6); });
        removed += before - c.notes.length;
      }
      if (removed) { Store.touch(); U.toast('이 마디 스텝을 비웠어요'); M.renderStep(); if (window.Arrange) Arrange.redrawClips(); }
    });
  };

  M._mkEditor = function () {
    const host = el('mpcPadEditCtl');
    host.innerHTML = '';
    const mk = (key, label, min, max, step, fmt) => {
      const row = U.el('div', { class: 'pe-row' });
      row.innerHTML = `<label>${label}</label>`;
      const sl = U.makeSlider({
        min, max, step, value: 0, label,
        format: fmt,
        onInput: v => {
          const t = ensureTrack();
          const e = padEditData(t, M._selPad);
          e[key] = v;
          row.querySelector('b').textContent = fmt(v);
          Store.touch();
        },
        onChange: () => { M.renderPadEdit(); },
      });
      const val = U.el('b', {}, fmt(0));
      row.append(sl.el, val);
      host.append(row);
      return { key, sl, val, fmt };
    };
    M._ed = [
      mk('pitch', '피치', -12, 12, 1, v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' st'),
      mk('gain', '게인', -18, 6, 0.5, v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + ' dB'),
      mk('decay', '감쇠', 0.25, 2.5, 0.05, v => v.toFixed(2) + '×'),
      mk('pan', '팬', -1, 1, 0.05, v => v === 0 ? 'C' : (v < 0 ? 'L' : 'R') + Math.round(Math.abs(v) * 100)),
    ];
    el('peReset').addEventListener('click', () => {
      const t = ensureTrack();
      if (window.Undo) Undo.mark();
      t.padEdits[M._selPad] = { pitch: 0, gain: 0, decay: 1, pan: 0 };
      Store.touch(); M.renderPadEdit();
    });
  };

  M.renderPadEdit = function () {
    if (!M._ed) return;
    const t = track();
    const e = t ? padEditData(t, M._selPad) : { pitch: 0, gain: 0, decay: 1, pan: 0 };
    for (const ed of M._ed) { ed.sl.set(e[ed.key]); ed.val.textContent = ed.fmt(e[ed.key]); }
    const nm = el('peName');
    const pad = M._selPad;
    nm.textContent = 'PAD ' + (pad + 1) + ' · ' + Engine.padName(t, pad);
    nm.style.color = Engine.padColor(t, pad);
  };

  M.show = function () { M.render(); };

  M.render = function () {
    if (!M._root) return;
    const ui = Store.ui;
    const t = track();
    M.renderSnapRow();
    // target select
    const drums = Store.project.tracks.filter(x => x.type === 'drum');
    el('mpcTarget').innerHTML = drums.map(x => `<option value="${x.id}" ${t && t.id === x.id ? 'selected' : ''}>◉ ${U.esc(x.name)}</option>`).join('')
      + `<option value="" ${!t ? 'selected' : ''}>＋ 새 드럼 트랙</option>`;
    // kits
    el('mpcKits').innerHTML = Engine.kitList().map(k =>
      `<button class="chip kit ${kitId() === k.id ? 'on' : ''}" data-kit="${k.id}" style="--c:${k.color}"><i class="dot"></i>${U.esc(k.name)}</button>`).join('');
    el('repToggle').classList.toggle('on', !!ui.noteRepeat);
    M._syncRateChips(ui.noteRepeat ? (ui.repeatRate || '1/8') : (ui.repeatRate || '1/8'));
    el('mpcAutoQuant').classList.toggle('on', !!ui.autoQuantize);
    const recBtn = el('mpcRecBtn');
    const recing = Transport.recording && Transport.recMode === 'drum';
    recBtn.classList.toggle('on', recing);
    recBtn.innerHTML = recing ? '■ 녹음 중지' : '● 드럼 녹음';

    const padMode = (ui.mpcMode || 'pad') === 'pad';
    el('mpcPadArea').hidden = !padMode;
    el('mpcStepArea').hidden = padMode;
    if (padMode) M.renderPads(); else M.renderStep();
    if (!M.ptr.size) el('mpcReadout').textContent = padMode
      ? (recing ? '● 녹음 중' : (ui.noteRepeat ? '위아래로 밀면 1/4→1/32' : '아래일수록 세게'))
      : (recing ? '● 녹음 중' : '칸을 탭·드래그해 칠하기');
    M.renderPadEdit();
  };

  /* ---------- v7: Step Sequencer 1-bar loop — reuses the global Cycle Loop (Store.project.loopRegion) ---------- */
  M._stepLoopOn = false;
  M._stepLoopPrev = null;
  M.pinStepLoopBar = function () {
    const p = Store.project;
    const bar = U.clamp(Store.ui.stepBar || 0, 0, (p.bars || 8) - 1);
    Store.setLoopRegion({ enabled: true, startBar: bar, endBar: bar });
    // make sure global loop is ON so Transport actually wraps inside the cycle region
    if (!p.loop) { p.loop = true; Store.touch(); if (window.App && App.updateTransport) App.updateTransport(); }
    // keep playback locked to the edited bar: if playing outside it, restart at the bar start
    if (window.Transport && Transport.playing) {
      const b = bar * 4;
      const cur = Transport.current();
      if (cur < b - 0.01 || cur >= b + 4 - 0.01) { try { Transport.pause(); Transport.play(b); } catch (_) {} }
    } else if (window.Transport) {
      Transport.playhead = bar * 4;
      if (window.App && App.updateTransport) App.updateTransport();
    }
    if (window.Arrange && Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') { try { Arrange.render(); } catch (_) {} }
    return bar;
  };
  M.toggleStepLoop = function () {
    const p = Store.project;
    const btn = el('stepLoopBtn');
    if (M._stepLoopOn) {
      // OFF: restore whatever cycle-loop state existed before the pin
      M._stepLoopOn = false;
      const prev = M._stepLoopPrev || { enabled: false, startBar: 0, endBar: 1 };
      const prevLoop = M._stepLoopPrevLoop == null ? true : M._stepLoopPrevLoop;
      M._stepLoopPrev = null; M._stepLoopPrevLoop = null;
      if (window.Undo) Undo.mark();
      p.loopRegion = { enabled: !!prev.enabled, startBar: prev.startBar | 0, endBar: prev.endBar | 0 };
      p.loop = !!prevLoop;
      Store.touch();
      if (btn) { btn.classList.remove('on'); btn.setAttribute('aria-pressed', 'false'); }
      if (window.App && App.updateTransport) App.updateTransport();
      M.renderStep();
      if (window.Arrange && Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') { try { Arrange.render(); } catch (_) {} }
      U.toast('마디 루프 OFF — 이전 구간 루프 설정으로 복귀');
      return;
    }
    // ON: remember previous state, then pin the cycle region to [stepBar, stepBar]
    M._stepLoopPrev = JSON.parse(JSON.stringify(Object.assign({ enabled: false, startBar: 0, endBar: 1 }, p.loopRegion || {})));
    M._stepLoopPrevLoop = !!p.loop;
    M._stepLoopOn = true;
    const bar = M.pinStepLoopBar();
    if (btn) { btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true'); }
    M.renderStep();
    U.toast('마디 루프 ON — ' + (bar + 1) + '마디만 반복 재생해요 (‹ › 로 마디를 넘기면 루프도 함께 이동)');
  };
  M.renderStepLoopBtn = function () {
    const btn = el('stepLoopBtn'); if (!btn) return;
    const bar = U.clamp(Store.ui.stepBar || 0, 0, (Store.project.bars || 8) - 1);
    const lr = Store.project.loopRegion || {};
    const pinned = M._stepLoopOn && lr.enabled && (lr.startBar | 0) === bar && (lr.endBar | 0) === bar;
    btn.classList.toggle('on', pinned);
    btn.setAttribute('aria-pressed', pinned ? 'true' : 'false');
  };

  M.renderSnapRow = function () {
    const host = el('mpcSnapRow'); if (!host) return;
    const snap = Store.ui.snap == null ? 0.25 : Store.ui.snap;
    U.$$('[data-mpcsnap]', host).forEach(b => b.classList.toggle('on', +b.dataset.mpcsnap === snap));
    const note = el('mpcSnapNote');
    if (note) {
      const lab = ({ 4: '1마디', 2: '1/2마디', 1: '1박', 0.5: '1/8', 0.25: '1/16', 0.125: '1/32' })[snap];
      note.textContent = snap > 0 ? ((lab || ('스냅 ' + snap)) + ' 그리드') : '스냅 Off (마디선만)';
    }
  };

  M._syncRateChips = function (rate) {
    U.$$('#repRates [data-rate]').forEach(b => b.classList.toggle('on', b.dataset.rate === rate && Store.ui.noteRepeat));
  };

  M.renderPads = function () {
    const t = track();
    const area = el('mpcPadArea');
    let html = '';
    for (let i = 0; i < 16; i++) {
      const color = Engine.padColor(t, i);
      const name = Engine.padName(t, i);
      const kc = KEY_PADS[i] === 'r' ? '' : KEY_PADS[i].toUpperCase(); // R is reserved for global REC
      html += `<button class="mpad" data-pad="${i}" style="--pc:${color}">
        <i class="pl">${String(i + 1).padStart(2, '0')}</i><b>${U.esc(name)}</b><span class="led"></span>${kc ? `<i class="kc">${kc}</i>` : ''}
        <span class="repeat-zones"><i>1/4</i><i>1/8</i><i>1/16</i><i>1/32</i></span>
      </button>`;
    }
    area.innerHTML = html;
  };

  /* ---------- pad playing ---------- */
  M._velFromEvent = function (e, padEl) {
    const r = padEl.getBoundingClientRect();
    const y = U.clamp((e.clientY - r.top) / r.height, 0, 1);
    return Math.round((0.35 + 0.65 * y) * 100) / 100;
  };
  M._subdivFromY = function (e, padEl) {
    const r = padEl.getBoundingClientRect();
    const y = U.clamp((e.clientY - r.top) / r.height, 0, 1);
    return RATES[Math.min(3, Math.floor(y * 4))];
  };

  M._padDown = function (pointerId, padEl, e) {
    const pad = +padEl.dataset.pad;
    M._selPad = pad;
    const r = padEl.getBoundingClientRect();
    const x = U.clamp((e.clientX - r.left) / r.width, 0, 1), y = U.clamp((e.clientY - r.top) / r.height, 0, 1);
    padEl.style.setProperty('--px', x.toFixed(3)); padEl.style.setProperty('--py', y.toFixed(3));
    const nr = !!Store.ui.noteRepeat;
    let vel, rate;
    if (nr) { rate = RATES[Math.min(3, Math.floor(y * 4))]; vel = Math.round((0.4 + 0.6 * x) * 100) / 100; Store.ui.repeatRate = rate; M._syncRateChips(rate); }
    else { rate = Store.ui.repeatRate || '1/8'; vel = Math.round((0.35 + 0.65 * y) * 100) / 100; }
    const ent = { pad, el: padEl, vel, rate, repeat: null };
    M.ptr.set(pointerId, ent);
    padEl.classList.add('down');
    padEl.style.setProperty('--vel', vel.toFixed(2));
    M._triggerPad(pad, vel, null);
    M.renderPadEdit();
    el('mpcReadout').textContent = nr ? `REP ${rate} · VEL ${vel.toFixed(2)}` : `VEL ${vel.toFixed(2)}`;
    if (nr) {
      const ac = Engine.ac();
      ent.nextTime = ac.currentTime + M._rateSec(rate);
      ent.repeat = pointerId;
      if (!M._tick) M._tick = setInterval(() => M._repeatTick(), 25);
      M._repeatTick();
    }
  };

  M._rateSec = function (rate) {
    return RATE_STEPS[rate] * (60 / Store.project.bpm);
  };

  M._repeatTick = function () {
    const ac = Engine.ctx;
    if (!ac || !M.ptr.size) { if (M._tick) { clearInterval(M._tick); M._tick = null; } return; }
    let any = false;
    for (const ent of M.ptr.values()) {
      if (ent.repeat == null) continue;
      any = true;
      let guard = 0;
      while (ent.nextTime < ac.currentTime + 0.1 && guard++ < 8) {
        const when = ent.nextTime;
        M._triggerPad(ent.pad, ent.vel, when);
        ent.nextTime += M._rateSec(ent.rate);
      }
    }
    if (!any && M._tick) { clearInterval(M._tick); M._tick = null; }
  };

  M._triggerPad = function (pad, vel, when) {
    const t = track();
    const pt = t || { id: '__preview', type: 'drum', kit: kitId(), padEdits: {} };
    if (when == null) {
      Engine.preview(pt, 36 + pad, vel, null);
      if (t && Transport.recording) Transport.drumHit(t, pad, vel);
    } else {
      Engine.sync();
      const ac = Engine.ctx;
      const strip = t ? Engine.liveStrip(t.id) : null;
      const out = strip ? strip.input : Engine.liveMasterIn();
      Engine.playDrumAt(ac, out, pt, pad, vel, when, { liveChoke: true });
      if (t && Transport.recording && Transport.recMode === 'drum' && Transport.recTrackId === t.id) {
        const lin = Transport.startBeat + (when - Transport.startTime) / Transport.beatDur();
        const beatAbs = Transport.recBeatAt(lin);
        const step = Store.ui.autoQuantize ? 0.25 : 0.01;
        Store.addNote(t, Transport.recClipId, Math.round(beatAbs / step) * step, 36 + pad, 0.25, vel);
      }
    }
  };

  M._padUp = function (pointerId) {
    const ent = M.ptr.get(pointerId);
    if (!ent) return;
    M.ptr.delete(pointerId);
    ent.el.classList.remove('down');
    ent.repeat = null;
    if (!M.ptr.size && M._tick) { clearInterval(M._tick); M._tick = null; }
  };

  /** Release all held pads (view switch / app background / pointer lost). */
  M.releaseAll = function () {
    for (const ent of M.ptr.values()) {
      if (ent && ent.el) ent.el.classList.remove('down');
      if (ent) ent.repeat = null;
    }
    M.ptr.clear();
    if (M._tick) { clearInterval(M._tick); M._tick = null; }
    M._stepPaint = null;
  };

  /* ---------- desktop keyboard triggers (hotkeys.js) — 4×4 matrix matches the visual pad grid ---------- */
  const KEY_PADS = ['1', '2', '3', '4', 'q', 'w', 'e', 'r', 'a', 's', 'd', 'f', 'z', 'x', 'c', 'v'];
  M.KEY_PADS = KEY_PADS;
  M.keyDown = function (k) {
    k = String(k || '').toLowerCase();
    const pad = KEY_PADS.indexOf(k);
    if (pad < 0) return false;
    const area = el('mpcPadArea');
    if (!area || area.hidden) return false;
    const pid = 'kb:' + pad;
    if (M.ptr.has(pid)) return true;
    const padEl = area.querySelector(`.mpad[data-pad="${pad}"]`);
    if (!padEl) return false;
    const r = padEl.getBoundingClientRect();
    M._padDown(pid, padEl, { clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.72 });
    return true;
  };
  M.keyUp = function (k) {
    k = String(k || '').toLowerCase();
    const pad = KEY_PADS.indexOf(k);
    if (pad < 0) return false;
    const pid = 'kb:' + pad;
    if (M.ptr.has(pid)) { M._padUp(pid); return true; }
    return false;
  };
  M.keyReleaseAll = function () {
    for (const pid of Array.from(M.ptr.keys())) if (typeof pid === 'string' && pid.indexOf('kb:') === 0) M._padUp(pid);
  };

  M._auditionPad = function (pad) {
    M._selPad = pad;
    M._triggerPad(pad, 0.85, null);
    M.renderPadEdit();
  };

  /* ---------- multi-lane step sequencer ---------- */
  M.renderStep = function () {
    const t = track();
    const bars = Store.project.bars || 8;
    const bar = U.clamp(Store.ui.stepBar || 0, 0, bars - 1);
    Store.ui.stepBar = bar;
    el('stepBarLabel').textContent = `마디 ${bar + 1} / ${bars}`;
    el('stepBarPrev').disabled = bar <= 0;
    el('stepBarNext').disabled = bar >= bars - 1;
    M.renderStepLoopBtn();
    const beatBar = bar * 4;
    const rows = [];
    // header
    let head = '<div class="shead"><div class="srow-label">PAD</div>';
    for (let s = 0; s < 16; s++) head += `<div class="snum ${s % 4 === 0 ? 'beat' : ''}" data-step="${s}">${s % 4 === 0 ? (s / 4 + 1) : '·'}</div>`;
    head += '</div>';
    for (let p = 0; p < 16; p++) {
      const color = Engine.padColor(t, p);
      const name = Engine.padName(t, p);
      let row = `<div class="srow" data-pad="${p}" style="--pc:${color}"><div class="srow-label"><button class="srow-play" data-pad="${p}" title="소리 듣기">▶</button><span>${U.esc(name)}</span></div>`;
      for (let s = 0; s < 16; s++) {
        const beat = beatBar + s * 0.25;
        let vel = 0;
        if (t) {
          for (const c of t.clips) {
            if (c.type === 'audio' || c.mute) continue;
            for (const n of c.notes) {
              if (n.pitch === 36 + p && Math.abs((c.start + n.start) - beat) < 0.06) { vel = Math.max(vel, n.vel == null ? .8 : n.vel); break; }
            }
            if (vel) break;
          }
        }
        row += `<button class="scell ${s % 4 === 0 ? 'beat' : ''} ${vel ? 'on' : ''}" data-pad="${p}" data-step="${s}" style="--v:${vel.toFixed(2)}"></button>`;
      }
      row += '</div>';
      rows.push(row);
    }
    el('stepGrid').innerHTML = head + rows.join('');
    M._ph = { bar: -1, step: -1 };
    if (Transport.playing && window.App && App.isMpcView && App.isMpcView()) { try { M.onBeat(Transport.current()); } catch (_) {} }
  };

  /* ---------- v7: clean DAW step playhead — single ruler marker + subtle column wash + 2px line
     (no neon borders around every cell). ON steps at the playhead get a crisp brightness pulse. ---------- */
  M._applyPh = function (step) {
    const sg = el('stepGrid'); if (!sg) return;
    U.$$('.ph', sg).forEach(e => e.classList.remove('ph'));
    U.$$('.hit', sg).forEach(e => e.classList.remove('hit'));
    let overlay = sg.querySelector('.step-ph');
    if (step < 0 || step > 15) { if (overlay) overlay.style.display = 'none'; return; }
    const snum = sg.querySelector('.snum[data-step="' + step + '"]');
    if (snum) snum.classList.add('ph');
    // crisp pulse ONLY on programmed (ON) steps at the current column
    U.$$('.scell.on[data-step="' + step + '"]', sg).forEach(e => e.classList.add('hit'));
    if (!overlay) { overlay = document.createElement('div'); overlay.className = 'step-ph'; overlay.setAttribute('aria-hidden', 'true'); sg.appendChild(overlay); }
    const gr = sg.getBoundingClientRect();
    const head = sg.querySelector('.shead');
    const sr = (snum || (head && head.querySelector('.snum[data-step="' + step + '"]')) || { getBoundingClientRect: () => null }).getBoundingClientRect();
    if (!sr) return;
    const headRect = head ? head.getBoundingClientRect() : null;
    overlay.style.display = 'block';
    overlay.style.left = (sr.left - gr.left) + 'px';
    overlay.style.width = sr.width + 'px';
    overlay.style.top = (headRect ? (headRect.bottom - gr.top) : 0) + 'px';
    overlay.style.bottom = '0px';
  };
  M._clearPh = function () {
    const sg = el('stepGrid');
    if (sg) {
      U.$$('.ph', sg).forEach(e => e.classList.remove('ph'));
      U.$$('.hit', sg).forEach(e => e.classList.remove('hit'));
      const ov = sg.querySelector('.step-ph'); if (ov) ov.style.display = 'none';
    }
    M._ph = { bar: -1, step: -1 };
  };
  M.onBeat = function (beat) {
    if (!(window.App && App.isMpcView && App.isMpcView()) || (Store.ui.mpcMode || 'pad') !== 'step') return;
    if (!Transport.playing) { M._clearPh(); return; }
    const grid = el('stepGrid'); if (!grid) return;
    const bars = Store.project.bars || 8;
    const b = Math.max(0, beat || 0);
    const bar = Math.floor(b / 4 + 1e-9);
    if (bar >= bars) return;
    const step = U.clamp(Math.floor((b % 4) * 4 + 1e-6), 0, 15);
    if (bar !== (Store.ui.stepBar || 0)) {
      Store.ui.stepBar = bar; Store.saveUi();
      M.renderStep();
      return; // renderStep re-enters onBeat with the new bar
    }
    if (M._ph && M._ph.bar === bar && M._ph.step === step) return;
    M._applyPh(step);
    M._ph = { bar, step };
  };

  M._stepDown = function (cell, e) {
    const pad = +cell.dataset.pad, step = +cell.dataset.step;
    const adding = !cell.classList.contains('on');
    M._stepPaint = { adding, visited: new Set([cell]) };
    M._setStep(cell, adding);
  };

  M._setStep = function (cell, adding) {
    const pad = +cell.dataset.pad, step = +cell.dataset.step;
    const bar = Store.ui.stepBar || 0;
    const beat = bar * 4 + step * 0.25;
    if (window.Undo) Undo.mark();
    let t = track();
    if (!t) t = ensureTrack();
    // find clip covering beat, otherwise create one for the bar
    let clip = t.clips.find(c => c.type !== 'audio' && !c.mute && beat >= c.start - 1e-6 && beat < c.start + c.length - 1e-6);
    if (!clip && adding) {
      clip = Store.addClip(t, bar * 4, 4, { name: '비트' });
    }
    if (!clip) return;
    const rel = Math.min(t.clips[0] ? 999 : 0, 0); // placeholder (unused)
    const localBeat = beat - clip.start;
    const existing = clip.notes.filter(n => n.pitch === 36 + pad && Math.abs(n.start - localBeat) < 0.06);
    if (adding) {
      if (!existing.length) {
        Store.addNote(t, clip.id, beat, 36 + pad, 0.25, 0.8);
        cell.classList.add('on'); cell.style.setProperty('--v', '0.8');
        Engine.preview(t, 36 + pad, 0.8, null);
      }
    } else {
      if (existing.length) {
        clip.notes = clip.notes.filter(n => !(n.pitch === 36 + pad && Math.abs(n.start - localBeat) < 0.06));
        Store.touch();
      }
      cell.classList.remove('on');
    }
    if (window.Arrange) Arrange.redrawClips();
  };

  M.showStepBar = function () { M.renderStep(); };

  window.Mpc = M;
})();
