/* JJ:AM DAW — xyfx.js : Live XY Creative FX Pad — Filter / Tape Stop / Stutter / Reverb Wash.
   Touch morph + LATCH + motion automation recorded to the timeline (and rendered offline). */
(function () {
  'use strict';
  const U = window.U;

  const MODES = {
    filter: { name: 'FILTER', kr: '필터', color: '#22d3ee', xL: '어두움 80Hz', xR: '밝음 18k', yB: '부드러움', yT: '리조넌스 ↑', desc: '좌우 → 로우패스 컷오프(80Hz–18kHz), 위아래 → 레조넌스(Q 0.7–16.7). 왼쪽 아래로 끌면 물속 같은 스윕, 오른쪽 위는 날카로운 워블.' },
    tape: { name: 'TAPE', kr: '테이프 스톱', color: '#ffb020', xL: '정상', xR: '테이프 스톱', yB: '선명', yT: '와우/플러터 ↑', desc: '오른쪽으로 끌수록 테이프가 멈추듯 어두워지고 느려져요. 위로 갈수록 와우·플러터(피치 흔들림)가 깊어져요.' },
    stutter: { name: 'STUTTER', kr: '스터터 글리치', color: '#ff5ecf', xL: '1/4', xR: '1/32', yB: '약하게', yT: '강렬하게', desc: '좌우로 반복 간격(1/4 → 1/32), 위로 갈수록 피드백·글리치가 강해져요. 비트 위에서 짧게 찍어 보세요.' },
    wash: { name: 'WASH', kr: '리버브 워시', color: '#8b7bff', xL: '드라이', xR: '리버브 워시', yB: '어두운 톤', yT: '밝은 톤', desc: '오른쪽으로 갈수록 4초짜리 대형 리버브가 쏟아져요. 위아래로 톤을 조절해 스위트한 엔딩을 만들 수 있어요.' },
  };

  const X = {
    ptrId: null, touching: false, x: 0.5, y: 0.5, _lastRecT: 0, _active: false, _autoVisX: 0.5, _autoVisY: 0.5,
  };
  const el = id => document.getElementById(id);

  function mode() { return Store.ui.xyMode || 'filter'; }
  function isAutoRecording() { return !!Store.ui.xyAutoRec && Transport.playing; }

  X.init = function () {
    const pad = el('xyPad');
    pad.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { pad.setPointerCapture(e.pointerId); } catch (_) {}
      X.ptrId = e.pointerId; X.touching = true;
      X._setFromEvent(e);
      X._apply(); X._renderLive();
      if (isAutoRecording()) X._recordPoint(true);
    });
    pad.addEventListener('pointermove', e => {
      if (!X.touching || e.pointerId !== X.ptrId) return;
      e.preventDefault();
      X._setFromEvent(e);
      X._apply(); X._renderLive();
      if (isAutoRecording()) X._recordPoint(true, 60);
    });
    const up = e => {
      if (e.pointerId !== X.ptrId) return;
      X.touching = false; X.ptrId = null;
      if (isAutoRecording()) X._recordPoint(false);
      if (!Store.ui.xyLatch) { X._apply(); } else { X._apply(0.04); }
      X._renderLive();
    };
    pad.addEventListener('pointerup', up);
    pad.addEventListener('pointercancel', up);
    pad.addEventListener('lostpointercapture', up);

    el('xyModes').addEventListener('click', e => {
      const b = e.target.closest('[data-xymode]'); if (!b) return;
      Store.ui.xyMode = b.dataset.xymode; Store.saveUi();
      X.render(); X._apply();
    });
    el('xyLatchBtn').addEventListener('click', () => {
      Store.ui.xyLatch = !Store.ui.xyLatch; Store.saveUi();
      X.render(); X._apply();
      U.toast(Store.ui.xyLatch ? 'LATCH 고정 — 손을 떼도 유지돼요' : 'LATCH 해제 — 손을 떼면 원래대로 돌아와요');
    });
    el('xyRecBtn').addEventListener('click', () => X.toggleRec());
    // v6: shared MiniPiano dock + live MIDI key record right in the FX tab
    el('xyMiniPianoBtn').addEventListener('click', () => { if (window.MiniPiano) { MiniPiano.toggle(); X.render(); } });
    el('xyKeyRecBtn').addEventListener('click', () => {
      if (Transport.recording) { Transport.endRec(); if (window.App) App.updateTransport(); X.render(); return; }
      if (window.Mic && Mic.isRecording()) { Mic.stop(); return; }
      if (window.Undo) Undo.mark();
      const t = Store.armedSynth() || Store.project.tracks.find(x => x.type === 'synth') || Store.ensureSynthTrack();
      Transport.startRecOn(t).then(() => { if (window.App) App.updateTransport(); X.render(); });
      U.toast('● 건반 녹음 — 건반을 치면서 다른 손으로 XY 패드를 움직여 보세요');
    });
    el('xyClearBtn').addEventListener('click', () => {
      if (window.Undo) Undo.mark();
      Store.project.fxAuto = null; Store.touch();
      if (!Store.ui.xyLatch && !X.touching) Engine.resetPerf();
      X.render(); U.toast('XY 모션 자동화를 지웠어요');
    });
  };

  X._setFromEvent = function (e) {
    const r = el('xyPad').getBoundingClientRect();
    X.x = U.clamp((e.clientX - r.left) / r.width, 0, 1);
    X.y = U.clamp(1 - (e.clientY - r.top) / r.height, 0, 1);
  };

  X._apply = function (tc) {
    const m = mode();
    const active = X.touching || (Store.ui.xyLatch && X._latchedXY !== false && (X.touching || X._everTouched));
    if (X.touching) X._everTouched = true;
    // If automation exists and is playing, playback hook handles it when not touching
    Engine.setPerf(m, X.x, X.y, active, tc == null ? 0.03 : tc);
  };

  X.toggleRec = function () {
    if (Store.ui.xyAutoRec) {
      Store.ui.xyAutoRec = false;
      const a = Store.project.fxAuto;
      if (a && a.points && a.points.length) {
        const b = Transport.current();
        const last = a.points[a.points.length - 1];
        if (last.on) a.points.push({ beat: b, x: last.x, y: last.y, on: false });
        Store.touch();
      }
      X.render();
      U.toast('XY 모션 녹음 종료 — 재생하면 그대로 재현돼요');
      return;
    }
    Store.ui.xyAutoRec = true;
    if (window.Undo) Undo.mark();
    Store.project.fxAuto = { mode: mode(), points: [] };
    Store.touch();
    if (!Transport.playing) Transport.play(Transport.playhead);
    X.render();
    U.toast('● XY 모션 녹음 시작 — 패드를 움직여 보세요');
  };

  X._recordPoint = function (on, minGapMs) {
    if (!Store.project.fxAuto || Store.project.fxAuto.mode !== mode()) {
      Store.project.fxAuto = { mode: mode(), points: [] };
    }
    const now = performance.now();
    if (minGapMs && now - X._lastRecT < minGapMs) return;
    X._lastRecT = now;
    const pts = Store.project.fxAuto.points;
    const beat = Math.round(Transport.current() * 100) / 100;
    const last = pts[pts.length - 1];
    if (last && Math.abs(last.beat - beat) < 0.02 && last.on === on) { last.x = X.x; last.y = X.y; return; }
    pts.push({ beat, x: Math.round(X.x * 1000) / 1000, y: Math.round(X.y * 1000) / 1000, on: !!on });
    if (pts.length > 900) pts.splice(0, pts.length - 900);
  };

  /** Called every playback frame by the app with the current song beat. */
  X.onBeat = function (beat) {
    const auto = Store.project.fxAuto;
    if (!auto || !auto.points || !auto.points.length) return;
    if (X.touching || isAutoRecording()) return;
    const e = Engine.evalAuto(auto.points, beat);
    Engine.setPerf(auto.mode || 'filter', e.x, e.y, e.active && (Transport.playing || Store.ui.xyLatch), 0.04);
    if (X._active) {
      X._autoVisX = e.x; X._autoVisY = e.y;
      el('xyDot').style.left = (e.x * 100) + '%';
      el('xyDot').style.top = ((1 - e.y) * 100) + '%';
      const st = el('xyStatus');
      if (st) st.textContent = e.active ? '▶ 자동화 재생 중' : '자동화 대기';
    }
  };

  X.show = function () { X._active = true; X.render(); X._renderLive(); if (Store.ui.xyLatch) { X._everTouched = true; X._apply(0.03); } };
  X.hide = function () {
    X._active = false; X.touching = false; X.ptrId = null; X._everTouched = false;
    // leaving XY FX must not leave a latched filter/stutter silently processing other views
    Engine.resetPerf();
  };

  /** Release the held XY pad (view switch / app background / pointer lost). */
  X.releaseAll = function () {
    if (!X.touching && X.ptrId == null) return;
    X.touching = false; X.ptrId = null;
    if (isAutoRecording()) X._recordPoint(false);
    X._apply(0.04);
    if (X._active) X._renderLive();
  };

  X.render = function () {
    if (!el('xyModes')) return;
    const m = mode(), md = MODES[m];
    el('xyModes').innerHTML = Object.entries(MODES).map(([id, v]) =>
      `<button class="xy-mode ${m === id ? 'on' : ''}" data-xymode="${id}" style="--c:${v.color}"><b>${v.name}</b><span>${v.kr}</span></button>`).join('');
    const pad = el('xyPad'); pad.style.setProperty('--c', md.color);
    el('xyModeName').textContent = md.name + ' · ' + md.kr;
    el('xyLabTL').textContent = md.yT; el('xyLabTR').textContent = md.yT;
    el('xyLabBL').textContent = md.xL; el('xyLabBR').textContent = md.xR;
    el('xyDesc').textContent = md.desc;
    el('xyLatchBtn').classList.toggle('on', !!Store.ui.xyLatch);
    const rec = el('xyRecBtn');
    const armed = !!Store.ui.xyAutoRec;
    rec.classList.toggle('on', armed);
    rec.textContent = armed ? '■ 모션 녹음 중지' : '● 모션 녹음';
    const auto = Store.project.fxAuto;
    const info = el('xyAutoInfo');
    if (auto && auto.points && auto.points.length) {
      info.innerHTML = `자동화 있음 · <b>${MODES[auto.mode] ? MODES[auto.mode].kr : auto.mode}</b> · 포인트 ${auto.points.length}개 · 길이 ${(Math.max(...auto.points.map(p => p.beat))).toFixed(1)}박`;
    } else info.textContent = '자동화 없음 — ● 모션 녹음을 켜고 패드를 움직이면 타임라인에 기록돼요';
    el('xyClearBtn').disabled = !(auto && auto.points && auto.points.length);
    const kr = el('xyKeyRecBtn');
    if (kr) { const on = !!Transport.recording; kr.classList.toggle('on', on); kr.textContent = on ? '■ 건반 녹음 중지' : '● 건반 녹음'; }
    const mb = el('xyMiniPianoBtn');
    if (mb) { const on = !!(window.MiniPiano && MiniPiano.isOpen()); mb.classList.toggle('on', on); mb.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    if (!X.touching) { el('xyDot').style.left = ((auto && auto.points && auto.points.length && Transport.playing ? X._autoVisX : X.x) * 100) + '%'; el('xyDot').style.top = ((1 - (auto && auto.points && auto.points.length && Transport.playing ? X._autoVisY : X.y)) * 100) + '%'; }
  };

  X._renderLive = function () {
    const md = MODES[mode()];
    el('xyDot').style.left = (X.x * 100) + '%';
    el('xyDot').style.top = ((1 - X.y) * 100) + '%';
    el('xyXVal').textContent = Math.round(X.x * 100) + (mode() === 'stutter' ? '' : '%');
    el('xyYVal').textContent = Math.round(X.y * 100) + (mode() === 'stutter' ? '' : '%');
    const st = el('xyStatus');
    if (st) st.textContent = X.touching ? '● 만지는 중' : Store.ui.xyLatch ? 'LATCH 고정됨' : (isAutoRecording() ? '● 녹음 중' : '대기');
    const glow = el('xyGlow');
    if (glow) glow.style.opacity = X.touching ? '0.95' : Store.ui.xyLatch ? '0.55' : '0.18';
  };

  X.MODES = MODES;
  window.XyFx = X;
})();
