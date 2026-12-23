/* JJ:AM DAW — mic.js : real mic recording (4-beat count-in, live level + waveform),
   audio clip on timeline with trim / gain / reverb / reverse / delete, and one-tap
   Mic-to-MPC (auto-slice) · Mic-to-Piano (pitch-mapped sampler) · resample · load file. */
(function () {
  'use strict';
  const U = window.U;

  const Mi = {
    stream: null, src: null, analyser: null, processor: null, zeroGain: null,
    recording: false, counting: false, acquiring: false, chunks: [], recPeaks: [],
    captureStartBeat: 0, countTimer: null, _raf: null, _active: false,
    _audition: null, _buf: null, _ctlSl: null, _lastDrawT: 0,
  };
  const el = id => document.getElementById(id);

  function currentClip() {
    let f = Store.ui.micClipId ? Store.findClip(Store.ui.micClipId) : null;
    if (f && f.clip.type === 'audio' && Store.audioCache.has(f.clip.audioId)) return f;
    // latest audio clip
    for (const t of Store.project.tracks) {
      for (const c of t.clips) {
        if (c.type === 'audio' && Store.audioCache.has(c.audioId)) {
          Store.ui.micClipId = c.id;
          return { track: t, clip: c };
        }
      }
    }
    return null;
  }
  function isRecording() { return Mi.recording; }

  Mi.init = function () {
    el('micRecBtn').addEventListener('click', () => { if (Mi.recording || Mi.counting) Mi.stop(); else Mi.start(); });
    el('micSliceBtn').addEventListener('click', Mi.sliceToPads);
    el('micSamplerBtn').addEventListener('click', Mi.toSampler);
    el('micResampleBtn').addEventListener('click', Mi.resampleMix);
    el('micFileBtn').addEventListener('click', () => el('micFile').click());
    el('micFile').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) Mi.loadFile(f); e.target.value = ''; });
    el('micClipCtl').addEventListener('click', e => {
      const tk = e.target.closest('[data-take-clip]');
      if (tk) {
        const id = tk.dataset.takeClip; const f = Store.findClip(id); if (!f) return;
        if (window.Undo) Undo.mark();
        for (const c of f.track.clips || []) if (c.take != null) c.mute = (c.id !== id);
        Store.touch(); Store.ui.micClipId = id;
        Mi.render();
        if (window.Arrange) { try { Arrange.render(); } catch (_) {} }
        U.toast('Take ' + f.clip.take + ' 활성 — 나머지 테이크는 음소거');
        return;
      }
      if (e.target.closest('#micAudition')) { Mi.audition(); return; }
      if (e.target.closest('#micRevBtn')) { const f = currentClip(); if (f) { Store.reverseClip(f.clip.id); Mi.render(); if (window.Arrange) Arrange.redrawClips(); U.toast(f.clip.reverse ? '클립 반전' : '반전 해제'); } return; }
      if (e.target.closest('#micPitchReset')) {
        const f = currentClip(); if (!f) return;
        const c = f.clip;
        if ((c.pitch || 0) === 0 && (c.detune || 0) === 0 && (c.tone || 0) === 0) { U.toast('이미 음정이 기본값(0 st · 0 ct)이에요'); return; }
        if (window.Undo) Undo.mark();
        c.pitch = 0; c.detune = 0; c.tone = 0;
        Store.touch();
        Mi.render();
        if (window.Arrange) Arrange.render();
        U.toast('↺ 보이스 음정 초기화 · 0 st · 0 ct');
        return;
      }
      if (e.target.closest('#micDelBtn')) {
        const f = currentClip(); if (!f) return;
        Store.deleteClip(f.clip.id); Store.ui.micClipId = null; Mi.render(); if (window.Arrange) Arrange.render(); U.toast('오디오 클립 삭제'); return;
      }
    });
  };

  Mi.show = function () { Mi.render(); Mi._active = true; cancelAnimationFrame(Mi._raf); Mi._loop(); };
  Mi.hide = function () {
    Mi._active = false; cancelAnimationFrame(Mi._raf); Mi._raf = null; Mi._stopAudition();
    // v9: leaving the Mic screen during the 4-beat count-in cancels it — never silently start recording/playback in the background
    if (Mi.counting) {
      clearTimeout(Mi.countTimer); Mi.countTimer = null; Mi.counting = false; Mi._countEnd = 0;
      try { Mi.setState(Mi.stream ? '마이크 준비됨' : '마이크 대기', Mi.stream ? 'ok' : ''); } catch (_) {}
      try { Mi.render(); } catch (_) {}
    }
    if (window.KeyDetect && KeyDetect.stop) { try { KeyDetect.stop(); } catch (_) {} }
  };

  Mi.setState = function (txt, cls) {
    const b = el('micState'); if (!b) return;
    b.textContent = txt; b.className = 'mic-badge ' + (cls || '');
  };

  Mi.render = function () {
    if (!el('micRecBtn')) return;
    const rec = Mi.recording, cnt = Mi.counting;
    el('micRecBtn').classList.toggle('rec', rec);
    el('micRecBtn').classList.toggle('counting', cnt);
    el('micRecLabel').textContent = rec ? '녹음 정지' : cnt ? '카운트인…' : '마이크 녹음 · 4박 카운트인';
    if (!rec && !cnt) {
      if (Mi.stream) Mi.setState('마이크 준비됨', 'ok');
      else if (!Mi._err) Mi.setState('마이크 대기', '');
      Mi.setState(Mi._err ? Mi._err : Mi.stream ? '마이크 준비됨' : '마이크 대기', Mi._err ? 'err' : Mi.stream ? 'ok' : '');
    }
    el('micCount').hidden = !cnt;
    Mi.renderClipCtl();
    Mi.renderClipWave();
    if (window.KeyDetect && KeyDetect.sync) { try { KeyDetect.sync(); } catch (_) {} }
  };

  Mi.renderClipCtl = function () {
    const host = el('micClipCtl'); if (!host) return;
    const f = currentClip();
    const has = !!f;
    el('micSliceBtn').disabled = !has;
    el('micSamplerBtn').disabled = !has;
    if (!has) {
      host.innerHTML = `<div class="mic-clip-empty">아직 녹음된 클립이 없어요.<br><span class="muted">마이크 녹음 버튼을 누르면 4박 카운트인 후 녹음이 시작됩니다.</span></div>`;
      return;
    }
    const { track, clip } = f;
    const data = Store.audioCache.get(clip.audioId);
    const dur = data ? data.duration : 0;
    const takes = (track.clips || []).filter(c => c.take != null).sort((a, b) => a.take - b.take);
    const takeRow = takes.length ? `<div class="take-row mic-take-row" id="micTakeRow"><span class="take-lab">테이크</span>${takes.map(c => `<button class="take-chip ${!c.mute ? 'on' : ''}" data-take-clip="${c.id}" data-take-n="${c.take}" aria-pressed="${!c.mute}" title="탭해서 이 테이크만 활성화">Take ${c.take}${c.mute ? ' 🔇' : ' ●'}</button>`).join('')}</div>` : '';
    host.innerHTML = `<div class="mc-head"><b>${U.esc(Store.clipName(track, clip))}</b><span class="muted">${U.esc(track.name)} · ${dur.toFixed(1)}초${clip.reverse ? ' · ↺ 반전' : ''}</span></div>${takeRow}
      <div class="mc-row"><label>트림 시작</label><div class="mc-sl" id="mcTrimA"></div><b id="mcTrimAv">${(clip.inPoint || 0).toFixed(2)}s</b></div>
      <div class="mc-row"><label>트림 끝</label><div class="mc-sl" id="mcTrimB"></div><b id="mcTrimBv">${(clip.outPoint == null ? dur : clip.outPoint).toFixed(2)}s</b></div>
      <div class="mc-row"><label>게인</label><div class="mc-sl" id="mcGain"></div><b id="mcGainV">${U.fmtDb(U.linToDb(clip.gain == null ? 1 : clip.gain))}</b></div>
      <div class="mc-row"><label>리버브</label><div class="mc-sl" id="mcVerb"></div><b id="mcVerbV">${Math.round((clip.reverb || 0) * 100)}%</b></div>
      <div class="mc-sec-title">보이스 음정 · 톤 <span class="muted">· 재생·WAV 내보내기에 동일 적용</span></div>
      <div class="mc-row mc-bip"><label>피치</label><div class="mc-sl" id="mcPitch"></div><b id="mcPitchV">${fmtSt(clip.pitch)}</b></div>
      <div class="mc-row mc-bip"><label>파인튠</label><div class="mc-sl" id="mcDetune"></div><b id="mcDetuneV">${fmtCt(clip.detune)}</b></div>
      <div class="mc-row mc-bip"><label>톤</label><div class="mc-sl" id="mcTone"></div><b id="mcToneV">${fmtTone(clip.tone)}</b></div>
      <div class="mc-pitch-foot"><span class="mc-rate-note" id="mcRateNote">${rateNote(clip, dur)}</span><button class="btn-ghost sm" id="micPitchReset" title="피치·파인튠·톤을 0으로 되돌리기">↺ 음정 초기화 (0 st · 0 ct)</button></div>
      <div class="mc-sec-title">페이드 인 · 아웃 <span class="muted">· 클립 양끝을 부드럽게 (클릭 방지)</span></div>
      <div class="mc-row"><label>페이드 인</label><div class="mc-sl" id="mcFadeIn"></div><b id="mcFadeInV">${(clip.fadeIn || 0).toFixed(2)}s</b></div>
      <div class="mc-row"><label>페이드 아웃</label><div class="mc-sl" id="mcFadeOut"></div><b id="mcFadeOutV">${(clip.fadeOut || 0).toFixed(2)}s</b></div>
      <div class="mc-btns"><button class="btn-ghost sm" id="micAudition">▶ 미리듣기</button><button class="btn-ghost sm" id="micRevBtn">${clip.reverse ? '↺ 반전 해제' : '↺ 반전'}</button><button class="btn-ghost sm danger" id="micDelBtn">🗑 삭제</button></div>`;
    const outP = clip.outPoint == null ? dur : clip.outPoint;
    const inP = clip.inPoint || 0;
    const bind = (id, opts) => {
      const h = el(id); if (!h) return;
      const sl = U.makeSlider(Object.assign({ onInput: v => { const r = opts.input(v); if (r !== false) { Store.touch(); Mi.renderClipWave(); } } }, opts));
      h.replaceWith(sl.el);
    };
    bind('mcTrimA', { min: 0, max: Math.max(0.05, outP - 0.05), step: 0.02, value: inP, label: '트림 시작', input: v => { clip.inPoint = Math.min(v, outP - 0.05); clip.inPoint = Math.max(0, clip.inPoint); el('mcTrimAv').textContent = clip.inPoint.toFixed(2) + 's'; } });
    bind('mcTrimB', { min: Math.min(dur, inP + 0.05), max: Math.max(dur, inP + 0.1), step: 0.02, value: Math.min(outP, dur), label: '트림 끝', input: v => { clip.outPoint = U.clamp(v, clip.inPoint + 0.05, dur); el('mcTrimBv').textContent = clip.outPoint.toFixed(2) + 's'; } });
    bind('mcGain', { min: -24, max: 8, step: 0.5, value: U.linToDb(clip.gain == null ? 1 : clip.gain), bipolar: true, label: '게인 dB', input: v => { clip.gain = U.dbToLin(v); el('mcGainV').textContent = U.fmtDb(v); } });
    bind('mcVerb', { min: 0, max: 1, step: 0.01, value: clip.reverb || 0, label: '리버브', input: v => { clip.reverb = v; el('mcVerbV').textContent = Math.round(v * 100) + '%'; } });
    // ---- voice pitch / fine tune / tone shaper ----
    const refreshRateNote = () => {
      const rn = el('mcRateNote'); if (rn) rn.textContent = rateNote(clip, dur);
    };
    const redrawArr = () => { clearTimeout(Mi._arrT); Mi._arrT = setTimeout(() => { if (window.Arrange) Arrange.render(); }, 140); };
    bind('mcPitch', { min: -12, max: 12, step: 1, value: clip.pitch || 0, bipolar: true, label: '보이스 피치', historyKey: 'mic-pitch', input: v => { clip.pitch = Math.round(v); el('mcPitchV').textContent = fmtSt(clip.pitch); refreshRateNote(); redrawArr(); } });
    bind('mcDetune', { min: -100, max: 100, step: 1, value: clip.detune || 0, bipolar: true, label: '보이스 파인튠', historyKey: 'mic-detune', input: v => { clip.detune = Math.round(v); el('mcDetuneV').textContent = fmtCt(clip.detune); refreshRateNote(); redrawArr(); } });
    bind('mcTone', { min: -100, max: 100, step: 1, value: clip.tone || 0, bipolar: true, label: '보이스 톤', historyKey: 'mic-tone', input: v => { clip.tone = Math.round(v); el('mcToneV').textContent = fmtTone(clip.tone); refreshRateNote(); } });
    // ---- fade in / fade out (seconds, capped to half of the clip's output length) ----
    const outSec = Math.max(0.1, ((clip.outPoint == null ? dur : clip.outPoint) - (clip.inPoint || 0)) / Store.clipPitchRate(clip));
    const fMax = Math.round(Math.min(15, outSec / 2) * 100) / 100;
    const redrawFade = () => { Mi.renderClipWave(); if (window.Arrange) { clearTimeout(Mi._arrFadeT); Mi._arrFadeT = setTimeout(() => Arrange.redrawClips(), 90); } };
    bind('mcFadeIn', { min: 0, max: Math.max(0.05, fMax), step: 0.05, value: Math.min(clip.fadeIn || 0, fMax), label: '페이드 인', historyKey: 'mic-fadein', input: v => { clip.fadeIn = Math.round(U.clamp(v, 0, fMax) * 100) / 100; el('mcFadeInV').textContent = clip.fadeIn.toFixed(2) + 's'; redrawFade(); } });
    bind('mcFadeOut', { min: 0, max: Math.max(0.05, fMax), step: 0.05, value: Math.min(clip.fadeOut || 0, fMax), label: '페이드 아웃', historyKey: 'mic-fadeout', input: v => { clip.fadeOut = Math.round(U.clamp(v, 0, fMax) * 100) / 100; el('mcFadeOutV').textContent = clip.fadeOut.toFixed(2) + 's'; redrawFade(); } });
  };
  function fmtSt(v) { v = Math.round(v || 0); return v === 0 ? '0 st' : (v > 0 ? '+' : '−') + Math.abs(v) + ' st'; }
  function fmtCt(v) { v = Math.round(v || 0); return v === 0 ? '0 ct' : (v > 0 ? '+' : '−') + Math.abs(v) + ' ct'; }
  function fmtTone(v) { v = Math.round(v || 0); return v === 0 ? '0%' : (v > 0 ? '+' : '−') + Math.abs(v) + '%'; }
  function rateNote(clip, dur) {
    const rate = Store.clipPitchRate(clip);
    const tr = Math.max(0.05, (clip.outPoint == null ? dur : clip.outPoint) - (clip.inPoint || 0));
    const out = tr / rate;
    const toneTxt = (clip.tone || 0) === 0 ? '톤 원음' : ((clip.tone > 0 ? '밝게 +' : '다크 −') + Math.abs(clip.tone) + '%');
    return `속도/피치 ×${rate.toFixed(3)} · 길이 ${tr.toFixed(2)}s → ${out.toFixed(2)}s · ${toneTxt}`;
  }

  Mi.renderClipWave = function () {
    const wraps = document.querySelector('.mic-wave-wrap');
    const empty = el('micWaveEmpty');
    const cv = el('micClipWave');
    if (!cv) return;
    const f = Mi.recording ? null : currentClip();
    empty.hidden = !!f || Mi.recording;
    if (!f) { if (!Mi.recording) { const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); } return; }
    const { clip } = f;
    const data = Store.audioCache.get(clip.audioId);
    if (!data) return;
    const { ctx, w, h, dpr } = U.fitCanvas(cv);
    ctx.clearRect(0, 0, w, h);
    const peaks = data.peaks, n = peaks.length, dur = data.duration;
    const mid = h / 2;
    const inP = clip.inPoint || 0, outP = clip.outPoint == null ? dur : clip.outPoint;
    let any = false;
    for (let i = 0; i < n; i++) {
      const segStart = (i / n) * dur, segEnd = ((i + 1) / n) * dur;
      const inTrim = segEnd > inP && segStart < outP;
      const p = peaks[clip.reverse ? (n - 1 - i) : i] || 0;
      const bh = Math.max(1, p * (h * 0.44));
      ctx.fillStyle = inTrim ? hexA(f.track.color, 0.95) : 'rgba(255,255,255,.14)';
      if (inTrim) any = true;
      ctx.fillRect((i / n) * w, mid - bh, Math.max(1, w / n - 1), bh * 2);
    }
    // trim markers
    if (any) {
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath(); ctx.moveTo((inP / dur) * w, 0); ctx.lineTo((inP / dur) * w, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo((outP / dur) * w, 0); ctx.lineTo((outP / dur) * w, h); ctx.stroke();
    }
    // fade-in / fade-out slopes drawn over the trimmed region (output seconds → buffer→pixel fraction)
    const x0 = (inP / dur) * w, x1 = (outP / dur) * w, spanW = Math.max(1, x1 - x0);
    const outSec = Math.max(0.001, ((outP - inP) / Store.clipPitchRate(clip)));
    const fi = U.clamp(clip.fadeIn || 0, 0, outSec / 2), fo = U.clamp(clip.fadeOut || 0, 0, outSec / 2);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, 0, spanW, h); ctx.clip();
    if (fi > 0.001) {
      const fw = (fi / outSec) * spanW;
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0 + fw, 0); ctx.lineTo(x0, h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = hexA('#ffffff', 0.95); ctx.lineWidth = 1.6 * dpr; ctx.beginPath(); ctx.moveTo(x0, h); ctx.lineTo(x0 + fw, 0); ctx.stroke();
    }
    if (fo > 0.001) {
      const fw = (fo / outSec) * spanW;
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.moveTo(x1, 0); ctx.lineTo(x1 - fw, 0); ctx.lineTo(x1, h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = hexA('#ffffff', 0.95); ctx.lineWidth = 1.6 * dpr; ctx.beginPath(); ctx.moveTo(x1 - fw, 0); ctx.lineTo(x1, h); ctx.stroke();
    }
    ctx.restore();
  };
  function hexA(hex, a) {
    const hh = (hex || '#22d3ee').replace('#', '');
    return `rgba(${parseInt(hh.slice(0, 2), 16)},${parseInt(hh.slice(2, 4), 16)},${parseInt(hh.slice(4, 6), 16)},${a})`;
  }

  /* ---------- mic stream ---------- */
  Mi.ensureStream = async function () {
    // v10: never reuse a killed/ended capture track (iOS suspends audio tracks in the background)
    if (Mi.stream) {
      let live = false;
      try { live = Mi.stream.getAudioTracks().some(t => t && t.readyState === 'live') && Mi.stream.active !== false; } catch (_) { live = false; }
      if (live) return true;
      try { if (Mi.src) Mi.src.disconnect(); } catch (_) {}
      Mi.stream = null; Mi.src = null; Mi.analyser = null;
    }
    if (Mi.acquiring) return false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      Mi._err = '이 브라우저에서는 마이크를 쓸 수 없어요'; Mi.setState(Mi._err, 'err'); return false;
    }
    Mi.acquiring = true;
    try {
      const ac = Engine.ac();
      // v9: if the KeyDetect mic listener opened its own stream, release it first so only one capture stream is live
      if (window.KeyDetect && KeyDetect.isActive && KeyDetect.isActive() && KeyDetect._ownsStream && KeyDetect.stop) { try { KeyDetect.stop(); } catch (_) {} }
      // v8: raw studio capture — browser echo-cancel / noise-suppression coloring OFF (all false),
      // so the recording is the true dry mic signal. Use headphones to avoid speaker bleed.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
      const src = ac.createMediaStreamSource(stream);
      const an = ac.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.65;
      src.connect(an);
      stream.getAudioTracks()[0].onended = () => { Mi.stream = null; Mi.src = null; };
      Mi.stream = stream; Mi.src = src; Mi.analyser = an; Mi._err = null;
      Mi.acquiring = false;
      Mi.setState('마이크 준비됨', 'ok');
      return true;
    } catch (e) {
      Mi.acquiring = false;
      Mi._err = '마이크 권한이 필요해요 — 브라우저 주소창에서 마이크를 허용해 주세요';
      Mi.render();
      U.toast(Mi._err);
      return false;
    }
  };

  Mi.start = async function () {
    if (Mi.recording || Mi.counting) return;
    const ac = Engine.ac();
    try { await ac.resume(); } catch (_) {}
    const ok = await Mi.ensureStream();
    if (!ok) return;
    const bd = 60 / Store.project.bpm;
    const t0 = ac.currentTime + 0.12;
    Mi.counting = true;
    Mi.render();
    // count-in clicks (4 beats): warm wooden clicks straight to destination so they don't get recorded
    for (let i = 0; i < 4; i++) {
      const when = t0 + i * bd;
      try {
        if (Engine.softClick) { Engine.softClick(ac, when, i === 0, ac.destination); continue; }
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.value = i === 0 ? 920 : 680;
        g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(0.14, when + 0.002); g.gain.exponentialRampToValueAtTime(0.0005, when + 0.045);
        o.connect(g); g.connect(ac.destination); o.start(when); o.stop(when + 0.07);
      } catch (_) {}
    }
    const totalMs = Math.max(300, (t0 + 4 * bd - ac.currentTime) * 1000);
    Mi._countStart = performance.now(); Mi._countEnd = Mi._countStart + totalMs;
    Mi.countTimer = setTimeout(() => Mi._beginCapture(), totalMs);
    U.toast('4박 카운트인…');
  };

  Mi._beginCapture = async function () {
    const ac = Engine.ac();
    if (!Mi.counting) return;
    Mi.counting = false;
    if (!Mi.stream) { Mi.render(); return; }
    // start transport playback so you can record over the beat
    await Transport.play(Transport.playhead);
    Mi.captureStartBeat = Transport.startBeat != null ? Transport.startBeat : Transport.playhead;
    try {
      const proc = ac.createScriptProcessor(4096, 1, 1);
      const zero = ac.createGain(); zero.gain.value = 0;
      Mi.chunks = []; Mi.recPeaks = [];
      proc.onaudioprocess = e => {
        if (!Mi.recording) return;
        const inp = e.inputBuffer.getChannelData(0);
        const copy = new Float32Array(inp.length);
        copy.set(inp);
        Mi.chunks.push(copy);
        let pk = 0; for (let i = 0; i < copy.length; i += 8) { const a = Math.abs(copy[i]); if (a > pk) pk = a; }
        Mi.recPeaks.push(pk);
      };
      Mi.src.connect(proc);
      proc.connect(zero); zero.connect(ac.destination);
      Mi.processor = proc; Mi.zeroGain = zero;
      Mi.recording = true;
      // v6: loop recording (Overdub 쌓기 / Takes 테이크) — the capture is segmented at every loop boundary
      Mi._loopRec = !!(Transport.loopActive && Store.project.loop);
      Mi._recLoopMode = Mi._loopRec ? Transport.loopKind('mic') : null;
      Mi._segStartAc = ac.currentTime;
      Mi._segCount = 0;
      if (Mi._loopRec) {
        const rg = Transport.loopRange();
        const k = Math.floor((Transport.startBeat - rg.a) / rg.L + 1e-9) + 1;
        Mi._nextWrapLin = rg.a + k * rg.L;
      } else Mi._nextWrapLin = Infinity;
      Mi.setState('● 녹음 중' + (Mi._loopRec ? (' · ' + (Mi._recLoopMode === 'takes' ? '테이크' : '쌓기')) : ''), 'rec');
      Mi.render();
    } catch (e) {
      Mi.recording = false;
      Mi.setState('녹음 시작 실패', 'err');
      Mi.render();
    }
  };

  function splitChunks(chunks, cut) {
    const head = []; let left = cut; let i = 0;
    for (; i < chunks.length; i++) {
      const c = chunks[i];
      if (left >= c.length) { head.push(c); left -= c.length; }
      else if (left > 0) { head.push(c.subarray(0, left)); chunks[i] = c.subarray(left); left = 0; break; }
      else break;
    }
    return { head, tail: chunks.slice(i) };
  }

  /** Finalize one loop-pass audio segment (Overdub)·or take (Takes) into a timeline clip at the cycle start. */
  Mi._finalizeSegment = function (chunks, isLast) {
    let total = 0; for (const c of chunks) total += c.length;
    if (total < 512) return null;
    const ac = Engine.ac(); const sr = ac.sampleRate;
    const data = new Float32Array(total); let off = 0; for (const c of chunks) { data.set(c, off); off += c.length; }
    const audioId = U.uid('a'); const durSec = total / sr;
    Store.addAudioRecord(audioId, [data], sr);
    const track = Store.ensureVocalTrack();
    const rg = Transport.loopRange(); const bd = 60 / (Store.project.bpm || 90);
    const mode = Mi._recLoopMode || 'overdub';
    let take = null;
    if (mode === 'takes') {
      let mx = 0; for (const c of track.clips || []) if (c.take) mx = Math.max(mx, c.take | 0);
      take = mx + 1;
      for (const c of track.clips || []) if (c.take != null) c.mute = true; // auto-mute previous takes
    }
    const nm = mode === 'takes' ? ('Take ' + take) : ('보컬 쌓기 ' + ((Mi._segCount || 0) + 1));
    const clip = Store.addClip(track, rg.a, Math.min(128, rg.L), {
      name: nm, noExpand: true,
      audio: { audioId, inPoint: 0, outPoint: Math.round(durSec * 1000) / 1000, gain: 1, reverb: 0, durSec },
    });
    if (take != null) clip.take = take;
    Store.ui.micClipId = clip.id; Store.ui.armedTrackId = track.id; Store.ui.micTrackId = track.id;
    Store.touch();
    // Overdub: play the pass that just finished back immediately while the next pass records (if the transport missed the boundary)
    if (mode === 'overdub' && !isLast) {
      try {
        const boundaryLin = Mi._nextWrapLin - rg.L;
        if (Transport._nextBeat > boundaryLin + 0.001) {
          const late = Math.max(0, ac.currentTime + 0.01 - (Mi._segStartAc));
          if (late < durSec * 0.85) {
            const strip = Engine.liveStrip(track.id);
            if (strip) Engine.scheduleAudioClip(ac, strip.input, track, clip, ac.currentTime + 0.01, bd, Engine.liveGraph().buses, late, Math.max(0.05, durSec - late));
          }
        }
      } catch (_) {}
    }
    return clip;
  };

  Mi._checkLoopWrap = function () {
    if (!Mi.recording || !Mi._loopRec || !Mi._nextWrapLin || Mi._nextWrapLin === Infinity) return;
    const ac = Engine.ctx; if (!ac) return;
    const bd = Transport.beatDur();
    const tWrap = Transport.startTime + (Mi._nextWrapLin - Transport.startBeat) * bd;
    if (ac.currentTime < tWrap) return;
    const sr = ac.sampleRate;
    const cut = Math.max(0, Math.round((tWrap - Mi._segStartAc) * sr));
    const { head, tail } = splitChunks(Mi.chunks, cut);
    Mi.chunks = tail;
    Mi._segStartAc = tWrap;
    const rg = Transport.loopRange();
    Mi._nextWrapLin += rg.L;
    if (head.length) Mi._finalizeSegment(head, false);
    Mi._segCount++;
    Mi.render();
    if (window.Arrange) { try { Arrange.render(); } catch (_) {} }
  };

  Mi.stop = function () {
    if (Mi.counting) {
      clearTimeout(Mi.countTimer); Mi.countTimer = null; Mi.counting = false;
      Mi.setState(Mi.stream ? '마이크 준비됨' : '마이크 대기', Mi.stream ? 'ok' : '');
      Mi.render(); return;
    }
    if (!Mi.recording) return;
    Mi.recording = false;
    try { if (Mi.processor) { Mi.processor.onaudioprocess = null; Mi.processor.disconnect(); } } catch (_) {}
    try { if (Mi.zeroGain) Mi.zeroGain.disconnect(); } catch (_) {}
    try { if (Mi.src && Mi.processor) Mi.src.disconnect(Mi.processor); } catch (_) {}
    Mi.processor = null; Mi.zeroGain = null;
    const chunks = Mi.chunks; Mi.chunks = [];
    let total = 0; for (const c of chunks) total += c.length;
    const wasLoop = Mi._loopRec, loopMode = Mi._recLoopMode;
    Transport.pause();
    if (wasLoop) {
      if (total >= 512) Mi._finalizeSegment(chunks, true);
      Mi._loopRec = false; Mi._recLoopMode = null; Mi._nextWrapLin = Infinity;
      Mi.setState('마이크 준비됨', 'ok');
      Mi.render();
      if (window.Arrange) Arrange.render();
      const track = Store.ensureVocalTrack();
      const nTakes = track.clips.filter(c => c.take != null).length;
      U.toast(loopMode === 'takes'
        ? ('🎙 테이크 녹음 완료 — Take ' + nTakes + '까지, 이전 테이크는 자동 음소거 (탭해서 전환)')
        : '🔁 쌓기 녹음 완료 — 패스별 보컬 클립을 겹쳐 쌓았어요');
      return;
    }
    if (total < 2048) { Mi.render(); U.toast('녹음이 너무 짧았어요'); return; }
    const data = new Float32Array(total);
    let off = 0; for (const c of chunks) { data.set(c, off); off += c.length; }
    Mi._finishRecorded(data, Mi.captureStartBeat);
  };

  Mi._finishRecorded = async function (data, startBeat) {
    const ac = Engine.ac();
    const sr = ac.sampleRate;
    const audioId = U.uid('a');
    await Store.addAudioRecord(audioId, [data], sr);
    const track = Store.ensureVocalTrack();
    const durSec = data.length / sr;
    const bd = 60 / Store.project.bpm;
    const beats = durSec / bd;
    const start = Math.max(0, Math.round(startBeat * 100) / 100);
    const n = track.clips.length + 1;
    const clip = Store.addClip(track, start, Math.max(1, beats), {
      name: '보컬 ' + n,
      audio: { audioId, inPoint: 0, outPoint: durSec, gain: 1, reverb: 0, durSec },
    });
    clip.length = Math.max(1, beats);
    const end = start + beats;
    Store.expandBarsTo(end);
    Store.ui.micClipId = clip.id; Store.ui.armedTrackId = track.id; Store.ui.micTrackId = track.id;
    Store.touch();
    Mi.setState('마이크 준비됨', 'ok');
    Mi.render();
    if (window.Arrange) Arrange.render();
    U.toast(`녹음 완료 (${durSec.toFixed(1)}초) — 파형 클립이 "${track.name}" 트랙에 추가됐어요`);
  };

  /* ---------- one-tap creative workflows ---------- */
  function refreshAll() {
    if (window.Arrange) Arrange.render();
    if (window.Mpc) Mpc.render();
    if (window.Piano) Piano.render();
    if (window.Mixer) Mixer.render();
    if (window.Roll) Roll.refreshIfMounted();
  }

  Mi.sliceToPads = function () {
    const f = currentClip(); if (!f) { U.toast('먼저 마이크로 녹음하거나 샘플을 불러와 주세요'); return; }
    const data = Store.audioCache.get(f.clip.audioId); if (!data) return;
    // slice the trimmed region: create a temp slice meta referencing the full clip audio + offsets
    // rebuild trimmed audio into its own record so slices are clean
    const sr = data.sampleRate; const s0 = Math.floor((f.clip.inPoint || 0) * sr), s1 = Math.min(data.channels[0].length, Math.floor((f.clip.outPoint == null ? data.duration : f.clip.outPoint) * sr));
    const ch = data.channels.map(c => c.slice(s0, Math.max(s0 + 64, s1)));
    const audioId = U.uid('a');
    Store.addAudioRecord(audioId, ch, sr).then(() => {
      const res = Loops.createSliceTrack(null, { audioId }, f.clip.name || '보컬');
      if (!res) { U.toast('슬라이스 실패'); return; }
      Mi.render();
      if (window.App) App.setView('mpc');
      refreshAll();
      U.toast(`🥁 ${res.count}개 슬라이스가 MPC 16패드에 올라갔어요 — 두드려 보세요!`);
    });
  };

  Mi.toSampler = function () {
    const f = currentClip(); if (!f) { U.toast('먼저 마이크로 녹음하거나 샘플을 불러와 주세요'); return; }
    const data = Store.audioCache.get(f.clip.audioId); if (!data) return;
    const sr = data.sampleRate; const s0 = Math.floor((f.clip.inPoint || 0) * sr), s1 = Math.min(data.channels[0].length, Math.floor((f.clip.outPoint == null ? data.duration : f.clip.outPoint) * sr));
    const ch = data.channels.map(c => c.slice(s0, Math.max(s0 + 64, s1)));
    const audioId = U.uid('a');
    const dur = ch[0].length / sr;
    Store.addAudioRecord(audioId, ch, sr).then(() => {
      const t = Loops.createSamplerTrack(null, { audioId }, f.clip.name || '보컬', dur);
      if (!t) { U.toast('샘플러 생성 실패'); return; }
      Store.ui.armedTrackId = t.id; Store.saveUi();
      Mi.render();
      if (window.App) App.setView('piano');
      refreshAll();
      U.toast('🎹 피아노 샘플러 완성! 건반을 누르면 음정이 바뀌며 연주돼요');
    });
  };

  Mi.resampleMix = async function () {
    Mi.setState('믹스 리샘플 중…', 'busy');
    try {
      const res = await Engine.renderMix(Store.project, { ignoreSolo: true });
      if (!res || res.peak < 0.0008) {
        // never create a blank "silent" resample clip — tell the user why the mix was empty
        Mi.setState('리샘플 무음', 'err');
        const anyMute = Store.project.tracks.some(t => t.mute);
        U.toast(anyMute ? '⚠ 믹스가 무음이에요 — 음소거(M)된 트랙을 해제해 주세요' : '⚠ 믹스에 소리가 없어 리샘플하지 않았어요');
        return;
      }
      const sr = res.buffer.sampleRate;
      const L = res.buffer.getChannelData(0).slice(), R = res.buffer.numberOfChannels > 1 ? res.buffer.getChannelData(1).slice() : L.slice();
      const audioId = U.uid('a');
      await Store.addAudioRecord(audioId, [L, R], sr);
      const track = Store.addAudioTrack('리샘플', { color: '#8b7bff' });
      const bd = 60 / Store.project.bpm;
      const durSec = res.buffer.duration;                 // actual rendered length (includes the tail)
      const lenB = Math.max(4, Math.ceil((res.lenBeats || Math.ceil(durSec / bd)) / 4) * 4);
      const clip = Store.addClip(track, 0, lenB, { name: '리샘플', audio: { audioId, inPoint: 0, outPoint: durSec, gain: 1, reverb: 0, durSec } });
      clip.length = lenB;
      Store.ui.micClipId = clip.id; Store.ui.armedTrackId = track.id;
      Store.saveUi();
      Store.touch();
      Mi.setState('마이크 준비됨', 'ok');
      Mi.render(); if (window.Arrange) Arrange.render();
      if (window.Mixer) Mixer.render();
      U.toast('믹스를 리샘플했어요 — 새 "' + track.name + '" 오디오 트랙에 추가 (16패드·샘플러로 쓸 수 있어요)');
    } catch (e) {
      Mi.setState('리샘플 실패', 'err');
      U.toast('리샘플에 실패했어요');
    }
  };

  Mi.loadFile = async function (file) {
    try {
      Mi.setState('파일 디코딩 중…', 'busy');
      const ac = Engine.ac();
      const ab = await file.arrayBuffer();
      const buf = await ac.decodeAudioData(ab);
      const chs = []; for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) chs.push(buf.getChannelData(c).slice());
      const audioId = U.uid('a');
      await Store.addAudioRecord(audioId, chs, buf.sampleRate);
      // v6: sample import gets its own dedicated audio track named after the file (never collides with 보컬/EQ)
      const baseName = file.name.replace(/\.[^.]+$/, '').trim().slice(0, 20) || '샘플';
      const track = Store.addAudioTrack(baseName);
      const durSec = buf.duration;
      const beats = durSec / (60 / Store.project.bpm);
      const from = Math.floor(Transport.current() / 4) * 4;
      const clip = Store.addClip(track, from, Math.max(1, beats), { name: baseName, audio: { audioId, inPoint: 0, outPoint: durSec, gain: 1, reverb: 0, durSec } });
      clip.length = Math.max(1, beats);
      Store.ui.micClipId = clip.id; Store.ui.armedTrackId = track.id;
      Store.saveUi();
      Store.touch();
      Mi.setState(Mi.stream ? '마이크 준비됨' : '마이크 대기', Mi.stream ? 'ok' : '');
      Mi.render(); if (window.Arrange) Arrange.render();
      U.toast(`📁 "${file.name.slice(0, 26)}" → 새 오디오 트랙 "${track.name}"에 추가됨`);
    } catch (e) {
      Mi.setState('파일 오류', 'err');
      U.toast('오디오 파일을 읽지 못했어요');
    }
  };

  Mi.audition = function () {
    if (Mi._audition) { Mi._stopAudition(); el('micAudition') && (el('micAudition').textContent = '▶ 미리듣기'); return; }
    const f = currentClip(); if (!f) return;
    const ac = Engine.ac(); Engine.sync();
    if (!Store.isAudible(f.track)) { U.toast('이 트랙이 음소거/솔로 상태예요'); }
    const strip = Engine.liveStrip(f.track.id);
    const h = Engine.scheduleAudioClip(ac, strip ? strip.input : Engine.liveMasterIn(), f.track, f.clip, ac.currentTime + 0.02, 60 / Store.project.bpm, Engine.liveGraph().buses, 0);
    if (!h) return;
    Mi._audition = h;
    const btn = el('micAudition'); if (btn) btn.textContent = '■ 정지';
    const dur = ((f.clip.outPoint - (f.clip.inPoint || 0)) * 1000) + 120;
    setTimeout(() => { if (Mi._audition === h) { Mi._audition = null; const b = el('micAudition'); if (b) b.textContent = '▶ 미리듣기'; } }, dur);
  };
  Mi._stopAudition = function () { if (Mi._audition) { try { Mi._audition.stop(); } catch (_) {} Mi._audition = null; } };

  /* ---------- meter loop ---------- */
  Mi._loop = function () {
    if (!Mi._active) return;
    const cv = el('micScope');
    if (cv) {
      const { ctx, w, h, dpr } = U.fitCanvas(cv);
      ctx.clearRect(0, 0, w, h);
      // baseline
      ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1 * dpr;
      ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      let rms = 0;
      if (Mi.analyser) {
        if (!Mi._buf || Mi._buf.length !== Mi.analyser.fftSize) Mi._buf = new Float32Array(Mi.analyser.fftSize);
        Mi.analyser.getFloatTimeDomainData(Mi._buf);
        ctx.beginPath();
        const N = Mi._buf.length;
        let sq = 0;
        for (let i = 0; i < N; i++) {
          const v = Mi._buf[i]; sq += v * v;
          const x = (i / (N - 1)) * w, y = h / 2 - v * h * 0.46;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        rms = Math.sqrt(sq / N);
        ctx.strokeStyle = Mi.recording ? '#ff4d5e' : '#22d3ee';
        ctx.lineWidth = 1.8 * dpr; ctx.lineJoin = 'round'; ctx.stroke();
      }
      const lvl = el('micLevelBar'), dbEl = el('micLevelDb');
      if (lvl) lvl.style.width = Math.min(100, Math.sqrt(rms) * 160) + '%';
      if (dbEl) dbEl.textContent = rms > 0.0008 ? U.fmtDb(U.linToDb(rms)) : '−∞ dB';
    }
    // count-in big number
    if (Mi.counting && Mi._countEnd) {
      const bd = 60 / Store.project.bpm * 1000;
      const num = Math.max(1, Math.ceil((Mi._countEnd - performance.now()) / bd));
      const cEl = el('micCount'); if (cEl) cEl.textContent = String(Math.min(4, num));
    }
    // live recorded waveform while recording
    if (Mi.recording) {
      Mi._checkLoopWrap();
      const now = performance.now();
      if (now - Mi._lastDrawT > 140) { Mi._lastDrawT = now; drawRecWave(); }
    }
    Mi._raf = requestAnimationFrame(Mi._loop);
  };

  function drawRecWave() {
    const cv = el('micClipWave'); if (!cv) return;
    const empty = el('micWaveEmpty'); if (empty) empty.hidden = true;
    const { ctx, w, h, dpr } = U.fitCanvas(cv);
    ctx.clearRect(0, 0, w, h);
    const pk = Mi.recPeaks; if (!pk.length) return;
    const maxBars = 160;
    const step = Math.max(1, Math.ceil(pk.length / maxBars));
    ctx.fillStyle = 'rgba(255,77,94,.9)';
    const bars = Math.ceil(pk.length / step);
    for (let i = 0; i < bars; i++) {
      let mx = 0; for (let j = i * step; j < Math.min(pk.length, (i + 1) * step); j++) mx = Math.max(mx, pk[j]);
      const bh = Math.max(1, mx * h * 0.46);
      ctx.fillRect((i / maxBars) * w, h / 2 - bh, Math.max(1, w / maxBars - 1), bh * 2);
    }
  }

  window.Mic = Mi;
  window.Mic.isRecording = () => Mi.recording || Mi.counting;
})();
