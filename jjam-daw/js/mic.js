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
    el('micLibBtn').addEventListener('click', () => { if (window.App) App.openLibrary(); });
    el('micClipCtl').addEventListener('click', e => {
      if (e.target.closest('#micAudition')) { Mi.audition(); return; }
      if (e.target.closest('#micRevBtn')) { const f = currentClip(); if (f) { Store.reverseClip(f.clip.id); Mi.render(); if (window.Arrange) Arrange.redrawClips(); U.toast(f.clip.reverse ? '클립 반전' : '반전 해제'); } return; }
      if (e.target.closest('#micDelBtn')) {
        const f = currentClip(); if (!f) return;
        Store.deleteClip(f.clip.id); Store.ui.micClipId = null; Mi.render(); if (window.Arrange) Arrange.render(); U.toast('오디오 클립 삭제'); return;
      }
    });
  };

  Mi.show = function () { Mi.render(); Mi._active = true; cancelAnimationFrame(Mi._raf); Mi._loop(); };
  Mi.hide = function () { Mi._active = false; cancelAnimationFrame(Mi._raf); Mi._raf = null; Mi._stopAudition(); };

  Mi.setState = function (txt, cls) {
    const b = el('micState'); if (!b) return;
    b.textContent = txt; b.className = 'mic-badge ' + (cls || '');
  };

  Mi.render = function () {
    if (!el('micRecBtn')) return;
    const rec = Mi.recording, cnt = Mi.counting;
    el('micRecBtn').classList.toggle('rec', rec);
    el('micRecBtn').classList.toggle('counting', cnt);
    el('micRecLabel').textContent = rec ? '■ 녹음 정지' : cnt ? '카운트인…' : '4박 카운트인 후 녹음';
    if (!rec && !cnt) {
      if (Mi.stream) Mi.setState('마이크 준비됨', 'ok');
      else if (!Mi._err) Mi.setState('마이크 대기', '');
      Mi.setState(Mi._err ? Mi._err : Mi.stream ? '마이크 준비됨' : '마이크 대기', Mi._err ? 'err' : Mi.stream ? 'ok' : '');
    }
    el('micCount').hidden = !cnt;
    Mi.renderClipCtl();
    Mi.renderClipWave();
  };

  Mi.renderClipCtl = function () {
    const host = el('micClipCtl'); if (!host) return;
    const f = currentClip();
    const has = !!f;
    el('micSliceBtn').disabled = !has;
    el('micSamplerBtn').disabled = !has;
    if (!has) {
      host.innerHTML = `<div class="mic-clip-empty">아직 녹음된 클립이 없어요.<br><span class="muted">● 버튼을 누르면 4박 카운트인 후 녹음이 시작됩니다.</span></div>`;
      return;
    }
    const { track, clip } = f;
    const data = Store.audioCache.get(clip.audioId);
    const dur = data ? data.duration : 0;
    host.innerHTML = `<div class="mc-head"><b>${U.esc(Store.clipName(track, clip))}</b><span class="muted">${U.esc(track.name)} · ${dur.toFixed(1)}초${clip.reverse ? ' · ↺ 반전' : ''}</span></div>
      <div class="mc-row"><label>트림 시작</label><div class="mc-sl" id="mcTrimA"></div><b id="mcTrimAv">${(clip.inPoint || 0).toFixed(2)}s</b></div>
      <div class="mc-row"><label>트림 끝</label><div class="mc-sl" id="mcTrimB"></div><b id="mcTrimBv">${(clip.outPoint == null ? dur : clip.outPoint).toFixed(2)}s</b></div>
      <div class="mc-row"><label>게인</label><div class="mc-sl" id="mcGain"></div><b id="mcGainV">${U.fmtDb(U.linToDb(clip.gain == null ? 1 : clip.gain))}</b></div>
      <div class="mc-row"><label>리버브</label><div class="mc-sl" id="mcVerb"></div><b id="mcVerbV">${Math.round((clip.reverb || 0) * 100)}%</b></div>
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
  };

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
  };
  function hexA(hex, a) {
    const hh = (hex || '#22d3ee').replace('#', '');
    return `rgba(${parseInt(hh.slice(0, 2), 16)},${parseInt(hh.slice(2, 4), 16)},${parseInt(hh.slice(4, 6), 16)},${a})`;
  }

  /* ---------- mic stream ---------- */
  Mi.ensureStream = async function () {
    if (Mi.stream) return true;
    if (Mi.acquiring) return false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      Mi._err = '이 브라우저에서는 마이크를 쓸 수 없어요'; Mi.setState(Mi._err, 'err'); return false;
    }
    Mi.acquiring = true;
    try {
      const ac = Engine.ac();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false }, video: false });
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
    // count-in clicks (4 beats) straight to destination so they don't get recorded
    for (let i = 0; i < 4; i++) {
      const when = t0 + i * bd;
      try {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'square'; o.frequency.value = i === 0 ? 1500 : 1050;
        g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(0.2, when + 0.003); g.gain.exponentialRampToValueAtTime(0.0005, when + 0.06);
        o.connect(g); g.connect(ac.destination); o.start(when); o.stop(when + 0.09);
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
    Transport.play(Transport.playhead);
    Mi.captureStartBeat = Transport.playhead;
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
      Mi.setState('● 녹음 중', 'rec');
      Mi.render();
    } catch (e) {
      Mi.recording = false;
      Mi.setState('녹음 시작 실패', 'err');
      Mi.render();
    }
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
    Transport.pause();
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
      audio: { audioId, inPoint: 0, outPoint: durSec, gain: 1, reverb: 0.15, durSec },
    });
    clip.length = Math.max(1, beats);
    const end = start + beats;
    if (end > Store.project.bars * 4 && Store.project.bars < 32) Store.project.bars = Math.min(32, Math.ceil(end / 4) * 4);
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
      const sr = res.buffer.sampleRate;
      const L = res.buffer.getChannelData(0).slice(), R = res.buffer.getChannelData(1).slice();
      const audioId = U.uid('a');
      await Store.addAudioRecord(audioId, [L, R], sr);
      const track = Store.ensureVocalTrack();
      const lenB = (Store.project.bars || 8) * 4;
      const durSec = lenB * 60 / Store.project.bpm;
      const clip = Store.addClip(track, 0, lenB, { name: '리샘플', audio: { audioId, inPoint: 0, outPoint: durSec, gain: 1, reverb: 0, durSec } });
      clip.length = lenB;
      Store.ui.micClipId = clip.id; Store.ui.armedTrackId = track.id;
      Store.touch();
      Mi.setState('마이크 준비됨', 'ok');
      Mi.render(); if (window.Arrange) Arrange.render();
      U.toast('🔁 믹스를 리샘플했어요 — 바로 16패드로 쪼개거나 샘플러로 쓸 수 있어요');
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
      const track = Store.ensureVocalTrack();
      const durSec = buf.duration;
      const beats = durSec / (60 / Store.project.bpm);
      const from = Math.floor(Transport.current() / 4) * 4;
      const clip = Store.addClip(track, from, Math.max(1, beats), { name: file.name.replace(/\.[^.]+$/, '').slice(0, 18), audio: { audioId, inPoint: 0, outPoint: durSec, gain: 1, reverb: 0.08, durSec } });
      clip.length = Math.max(1, beats);
      Store.ui.micClipId = clip.id; Store.ui.armedTrackId = track.id;
      Store.touch();
      Mi.setState(Mi.stream ? '마이크 준비됨' : '마이크 대기', Mi.stream ? 'ok' : '');
      Mi.render(); if (window.Arrange) Arrange.render();
      U.toast(`📁 "${file.name.slice(0, 26)}" 불러옴 — 16패드로 쪼개거나 샘플러로 쓰세요`);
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
