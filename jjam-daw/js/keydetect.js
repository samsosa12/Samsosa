/* JJ:AM DAW — keydetect.js : 100% client-side Auto Key & Chord Detector (Web Audio API, zero server cost)
   - 실시간 마이크: 자동상관 피치(C4 · +4ct / Hz) · 누적 크로마그램(C~B) · Krumhansl-Schmuckler 키 TOP 3 · 현재 코드(장/단 3화음)
   - 파일 / 녹음 클립 오프라인 분석: 키 TOP 3 · 코드 진행 스니펫 · 주요 코드 · BPM 추정
   - 1탭 적용: 감지된 키를 피아노 스케일 락(Store.ui.keyRoot / Store.ui.scale)에 바로 적용 */
(function () {
  'use strict';
  const U = window.U;
  const PC_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  // Krumhansl-Schmuckler key profiles
  const KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

  const K = {
    active: false, stream: null, src: null, analyser: null, _raf: null,
    _frame: null, _timeBuf: null, _freqBuf: null, _ac: null,
    chroma: new Float32Array(12), keys: [], chord: null, pitch: null,
    keyTop3: [], selectedKey: 0, result: null, _lastKeyCalc: 0, _lastPitchPaint: 0,
  };
  const el = id => document.getElementById(id);

  /* ============================================================
     DSP core — pure functions (deterministic, unit-testable)
     ============================================================ */
  const FFT_N = 4096;

  function fft(re, im) {
    const n = re.length;
    let j = 0;
    for (let i = 1; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len;
      const wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const ur = re[i + k], ui = im[i + k];
          const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
          const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
          re[i + k] = ur + vr; im[i + k] = ui + vi;
          re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
          const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
        }
      }
    }
  }

  const hannCache = {};
  function hann(n) {
    if (hannCache[n]) return hannCache[n];
    const w = new Float32Array(n);
    for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1));
    hannCache[n] = w; return w;
  }

  /** Spectral-peak chromagram of one window (returns un-normalised 12-bin energies). */
  function chromaFromWindow(samples, offset, n, sr) {
    const re = new Float32Array(n), im = new Float32Array(n);
    const w = hann(n);
    for (let i = 0; i < n; i++) re[i] = (samples[offset + i] || 0) * w[i];
    fft(re, im);
    const mag = new Float32Array(n / 2);
    let mx = 0;
    for (let i = 1; i < n / 2; i++) { const m = Math.sqrt(re[i] * re[i] + im[i] * im[i]); mag[i] = m; if (m > mx) mx = m; }
    const out = new Float32Array(12);
    if (mx < 1e-5) return out;
    const fMin = 55, fMax = 2093; // A1 … C7
    const minBin = Math.max(2, Math.floor(fMin * n / sr)), maxBin = Math.min(n / 2 - 2, Math.ceil(fMax * n / sr));
    for (let i = minBin; i <= maxBin; i++) {
      const m = mag[i];
      if (m < mx * 0.04) continue;
      if (m < mag[i - 1] || m < mag[i + 1]) continue; // local spectral peak
      // parabolic interpolation around the peak for a cleaner frequency estimate
      const a = mag[i - 1], b = m, c = mag[i + 1];
      const denom = (a - 2 * b + c);
      const delta = Math.abs(denom) > 1e-9 ? 0.5 * (a - c) / denom : 0;
      const freq = (i + U.clamp(delta, -0.5, 0.5)) * sr / n;
      if (freq < fMin || freq > fMax) continue;
      const midi = 69 + 12 * Math.log2(freq / 440);
      const pc = ((Math.round(midi) % 12) + 12) % 12;
      out[pc] += m * m;
    }
    return out;
  }

  function normalizeChroma(c) {
    let mx = 0; for (let i = 0; i < 12; i++) if (c[i] > mx) mx = c[i];
    const out = new Array(12).fill(0);
    if (mx <= 1e-12) return out;
    for (let i = 0; i < 12; i++) out[i] = c[i] / mx;
    return out;
  }

  function pearson(a, b) {
    const n = 12; let ma = 0, mb = 0;
    for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
    ma /= n; mb /= n;
    let num = 0, da = 0, db = 0;
    for (let i = 0; i < n; i++) { const x = a[i] - ma, y = b[i] - mb; num += x * y; da += x * x; db += y * y; }
    if (da < 1e-12 || db < 1e-12) return 0;
    return num / Math.sqrt(da * db);
  }

  /** Krumhansl-Schmuckler correlation over 24 keys → top-N [{ tonic, mode, name, short, score }]. */
  function estimateKeys(chroma, topN) {
    const c = Array.from(chroma);
    let sum = 0; for (let i = 0; i < 12; i++) sum += c[i];
    if (sum < 1e-9) return [];
    const res = [];
    for (let tonic = 0; tonic < 12; tonic++) {
      for (const mode of ['major', 'minor']) {
        const prof = mode === 'major' ? KS_MAJOR : KS_MINOR;
        const rot = new Array(12);
        for (let i = 0; i < 12; i++) rot[(i + tonic) % 12] = prof[i];
        const score = pearson(c, rot);
        res.push({
          tonic, mode, score,
          name: PC_NAMES[tonic] + ' ' + mode,
          short: PC_NAMES[tonic] + (mode === 'minor' ? 'm' : ''),
        });
      }
    }
    res.sort((a, b) => b.score - a.score);
    return res.slice(0, topN || 3);
  }

  /** Major / minor triad template match on a chromagram. */
  function estimateChord(chroma) {
    const c = Array.from(chroma);
    let sum = 0; for (let i = 0; i < 12; i++) sum += c[i];
    if (sum < 1e-4) return null;
    let best = null;
    for (let root = 0; root < 12; root++) {
      for (const q of ['major', 'minor']) {
        const third = q === 'major' ? 4 : 3;
        const tones = [root, (root + third) % 12, (root + 7) % 12];
        let inside = 0; for (const t of tones) inside += c[t];
        let outside = 0; for (let i = 0; i < 12; i++) if (!tones.includes(i)) outside += c[i];
        const score = inside - outside * 0.35;
        if (!best || score > best.score) {
          best = {
            root, quality: q, score,
            name: PC_NAMES[root] + (q === 'minor' ? 'm' : ''),
            full: PC_NAMES[root] + ' ' + q,
            tones,
          };
        }
      }
    }
    return best;
  }

  /** Autocorrelation pitch detector for a time-domain buffer. Returns { freq, midi, note, cents, clarity } or null.
   *  v9: lighter window (2048 samples, stride 2, called every 160ms) — ~4× fewer MACs per call so live detection
   *  no longer spikes the main thread past the transport lookahead during playback. */
  function detectPitch(buf, sr) {
    const n = Math.min(buf.length, 2048);
    if (n < 512) return null;
    let mean = 0, cnt = 0; for (let i = 0; i < n; i += 2) { mean += buf[i]; cnt++; } mean /= cnt;
    let rms = 0; for (let i = 0; i < n; i += 2) { const v = buf[i] - mean; rms += v * v; } rms = Math.sqrt(rms / cnt);
    if (rms < 0.008) return null;
    const minLag = Math.max(2, Math.floor(sr / 1400)), maxLag = Math.min(Math.floor(n / 2), Math.floor(sr / 55));
    let bestLag = -1, bestVal = 0;
    const ac = new Float32Array(maxLag + 1);
    for (let lag = minLag; lag <= maxLag; lag++) {
      let s = 0;
      for (let i = 0; i < n - lag; i += 2) s += (buf[i] - mean) * (buf[i + lag] - mean);
      s /= (n - lag);
      ac[lag] = s;
      if (s > bestVal) { bestVal = s; bestLag = lag; }
    }
    const norm = rms * rms;
    const clarity = norm > 1e-12 ? bestVal / norm : 0;
    if (bestLag < 0 || clarity < 0.32) return null;
    let lag = bestLag;
    if (bestLag > minLag && bestLag < maxLag) {
      const a = ac[bestLag - 1], b = ac[bestLag], c = ac[bestLag + 1];
      const den = a - 2 * b + c;
      if (Math.abs(den) > 1e-12) lag = bestLag + 0.5 * (a - c) / den;
    }
    const freq = sr / lag;
    if (!(freq >= 50 && freq <= 1500)) return null;
    const midiF = 69 + 12 * Math.log2(freq / 440);
    const midi = Math.round(midiF);
    const cents = Math.round((midiF - midi) * 100);
    return { freq, midi, note: U.noteName(midi), cents, clarity };
  }

  /**
   * Full offline analysis of a mono Float32 sample buffer.
   * Returns { keys:[top3], chroma:[12 0..1], chords:[{name,full,start,dur}], progression, dominant:[names], bpm }
   */
  function analyzeSamples(samples, sr) {
    sr = sr || 44100;
    const n = samples.length;
    if (!n) return null;
    const N = Math.min(FFT_N, Math.max(1024, 1 << Math.floor(Math.log2(Math.min(n, FFT_N)))));
    const hop = Math.max(256, N >> 1);
    const global = new Float32Array(12);
    const frames = [];
    const maxFrames = 3000; // cap work for very long files (~2.5 min)
    const step = Math.max(hop, Math.ceil((n - N) / (maxFrames - 1)) || hop);
    for (let off = 0; off + N <= n; off += step) {
      const fc = chromaFromWindow(samples, off, N, sr);
      frames.push({ t: off / sr, c: fc });
      for (let i = 0; i < 12; i++) global[i] += fc[i];
    }
    if (!frames.length) {
      // very short buffer → zero-pad into one window
      const pad = new Float32Array(N); pad.set(samples.subarray(0, Math.min(n, N)));
      const fc = chromaFromWindow(pad, 0, N, sr);
      for (let i = 0; i < 12; i++) global[i] += fc[i];
      frames.push({ t: 0, c: fc });
    }
    const chroma = normalizeChroma(global);
    const keys = estimateKeys(global, 3);

    // ---- chord progression: ~1.6s segments → estimate → merge consecutive duplicates ----
    const segLen = 1.6;
    const segs = [];
    let curT = 0, curSum = new Float32Array(12), curEnd = segLen;
    for (const f of frames) {
      if (f.t >= curEnd && segs.length < 24) {
        segs.push({ t: curT, dur: Math.max(0.2, f.t - curT), c: Float32Array.from(curSum) });
        curT = f.t; curSum = new Float32Array(12); curEnd = curT + segLen;
      }
      for (let i = 0; i < 12; i++) curSum[i] += f.c[i];
    }
    if (curSum.some(v => v > 0)) segs.push({ t: curT, dur: Math.max(0.2, n / sr - curT), c: curSum });
    const chords = [];
    const durByName = {};
    for (const sg of segs) {
      let e = 0; for (let i = 0; i < 12; i++) e += sg.c[i];
      if (e < 1e-4) continue;
      const ch = estimateChord(sg.c);
      if (!ch) continue;
      if (chords.length && chords[chords.length - 1].name === ch.name) chords[chords.length - 1].dur += sg.dur;
      else chords.push({ name: ch.name, full: ch.full, start: sg.t, dur: sg.dur });
      durByName[ch.name] = (durByName[ch.name] || 0) + sg.dur;
    }
    const dominant = Object.keys(durByName).sort((a, b) => durByName[b] - durByName[a]).slice(0, 3);
    // show up to 8 chord changes in the progression snippet
    const progList = chords.slice(0, 8).map(c => c.name);
    const progression = progList.join(' – ');

    // ---- BPM estimate: onset energy envelope autocorrelation ----
    const bpm = estimateBpm(samples, sr);
    return { keys, chroma, chords: chords.slice(0, 8), progression, dominant, bpm, duration: n / sr };
  }

  function estimateBpm(samples, sr) {
    const frame = 1024, hop = 512;
    const nFrames = Math.floor((samples.length - frame) / hop);
    if (nFrames < 16) return null;
    const onset = new Float32Array(nFrames);
    let prevE = 0;
    for (let f = 0; f < nFrames; f++) {
      let e = 0; const off = f * hop;
      for (let i = 0; i < frame; i += 2) { const v = samples[off + i]; e += v * v; }
      e = Math.sqrt(e / (frame / 2));
      onset[f] = Math.max(0, e - prevE);
      prevE = e;
    }
    // autocorrelation over plausible beat lags (60..180 BPM)
    const hopSec = hop / sr;
    const minLag = Math.max(2, Math.floor((60 / 180) / hopSec));
    const maxLag = Math.min(nFrames - 2, Math.ceil((60 / 60) / hopSec));
    let bestLag = -1, bestVal = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let s = 0;
      for (let i = 0; i + lag < nFrames; i++) s += onset[i] * onset[i + lag];
      s /= (nFrames - lag);
      const bpm = 60 / (lag * hopSec);
      const w = (bpm >= 75 && bpm <= 160) ? 1.15 : 1; // gentle preference for musical tempo range
      if (s * w > bestVal) { bestVal = s * w; bestLag = lag; }
    }
    if (bestLag < 0 || bestVal <= 1e-7) return null;
    let bpm = 60 / (bestLag * hopSec);
    while (bpm < 70) bpm *= 2;
    while (bpm > 180) bpm /= 2;
    return Math.round(bpm);
  }

  /* ============================================================
     UI
     ============================================================ */
  K.init = function () {
    const host = el('kdChroma');
    if (host && !host.children.length) {
      host.innerHTML = PC_NAMES.map((nm, i) => `<div class="kd-bar" data-pc="${i}" title="${nm}"><i></i><span>${nm}</span></div>`).join('');
    }
    const startBtn = el('kdStartBtn');
    if (startBtn) startBtn.addEventListener('click', () => { if (K.active) K.stop(); else K.start(); });
    const stopBtn = el('kdStopBtn');
    if (stopBtn) stopBtn.addEventListener('click', () => K.stop());
    const fileBtn = el('kdFileBtn'), fileInp = el('kdFile');
    if (fileBtn && fileInp) {
      fileBtn.addEventListener('click', () => fileInp.click());
      fileInp.addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) K.analyzeFile(f); e.target.value = ''; });
    }
    const clipBtn = el('kdClipBtn');
    if (clipBtn) clipBtn.addEventListener('click', () => K.analyzeClip());
    const applyBtn = el('kdApplyBtn');
    if (applyBtn) applyBtn.addEventListener('click', () => K.applySelectedKey());
    const keysHost = el('kdKeys');
    if (keysHost) keysHost.addEventListener('click', e => {
      const b = e.target.closest('[data-kdkey]'); if (!b) return;
      K.selectedKey = +b.dataset.kdkey || 0;
      K.renderKeys();
    });
    K.paintChroma(K.chroma);
    K.sync();
  };

  K.sync = function () {
    const clipBtn = el('kdClipBtn');
    if (clipBtn) clipBtn.disabled = !hasAnalyzableClip();
  };

  function hasAnalyzableClip() {
    if (Store.ui.micClipId) { const f = Store.findClip(Store.ui.micClipId); if (f && f.clip.type === 'audio' && Store.audioCache.has(f.clip.audioId)) return true; }
    for (const t of Store.project.tracks) for (const c of t.clips || []) if (c.type === 'audio' && Store.audioCache.has(c.audioId)) return true;
    return false;
  }
  function getAnalyzableClip() {
    if (Store.ui.micClipId) { const f = Store.findClip(Store.ui.micClipId); if (f && f.clip.type === 'audio' && Store.audioCache.has(f.clip.audioId)) return f; }
    for (const t of Store.project.tracks) for (const c of t.clips || []) if (c.type === 'audio' && Store.audioCache.has(c.audioId)) return { track: t, clip: c };
    return null;
  }

  function setStatus(txt) { const s = el('kdStatus'); if (s) s.textContent = txt; }
  function setStartBtn(running) {
    const b = el('kdStartBtn'), s = el('kdStopBtn');
    if (b) { b.textContent = running ? '키 감지 중지' : '키 감지 시작'; b.classList.toggle('on', running); }
    if (s) s.hidden = !running;
  }

  K.paintChroma = function (chroma) {
    const host = el('kdChroma'); if (!host) return;
    const bars = host.children;
    const c = normalizeChroma(chroma || new Float32Array(12));
    const tones = (K.chord && K.chord.tones) ? K.chord.tones : [];
    for (let i = 0; i < 12; i++) {
      const b = bars[i]; if (!b) continue;
      const inner = b.firstElementChild;
      if (inner) inner.style.height = Math.max(4, Math.round(c[i] * 100)) + '%';
      b.classList.toggle('lit', c[i] > 0.55);
      b.classList.toggle('chord', tones.includes(i));
    }
  };

  K.renderKeys = function () {
    const host = el('kdKeys'); if (!host) return;
    if (!K.keyTop3.length) { host.innerHTML = '<span class="kd-empty">아직 감지된 키가 없어요</span>'; return; }
    host.innerHTML = K.keyTop3.map((k, i) => {
      const pct = Math.max(0, Math.min(100, Math.round((k.score + 1) / 2 * 100)));
      return `<button class="kd-key ${i === K.selectedKey ? 'on' : ''}" data-kdkey="${i}" aria-pressed="${i === K.selectedKey}"><span class="kd-rank">${i + 1}</span><b>${U.esc(k.name)}</b><i>${pct}%</i></button>`;
    }).join('');
    const applyBtn = el('kdApplyBtn');
    if (applyBtn) applyBtn.disabled = !K.keyTop3.length;
  };

  K.renderLive = function () {
    const clamp = U.clamp;
    // pitch
    const pEl = el('kdPitch'), hzEl = el('kdPitchHz');
    if (pEl) {
      if (K.pitch) {
        const sign = K.pitch.cents > 0 ? '+' : K.pitch.cents < 0 ? '−' : '';
        pEl.textContent = K.pitch.note + (K.pitch.cents !== 0 ? ' · ' + sign + Math.abs(K.pitch.cents) + 'ct' : '');
        if (hzEl) hzEl.textContent = K.pitch.freq.toFixed(1) + ' Hz';
      } else {
        pEl.textContent = '—'; if (hzEl) hzEl.textContent = '';
      }
    }
    // chord
    const cEl = el('kdChord');
    if (cEl) cEl.textContent = K.chord ? K.chord.full : '—';
    K.paintChroma(K.chroma);
    K.renderKeys();
  };

  /* ---------- live microphone detection ---------- */
  function frameChromaFromAnalyser(analyser, sr) {
    if (!K._freqBuf || K._freqBuf.length !== analyser.frequencyBinCount) K._freqBuf = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(K._freqBuf); // dB values
    const bins = K._freqBuf;
    const binHz = sr / analyser.fftSize;
    const out = new Float32Array(12);
    let mx = -140;
    for (let i = 0; i < bins.length; i++) if (bins[i] > mx) mx = bins[i];
    if (mx < -90) return out; // silence gate
    const iMin = Math.max(2, Math.floor(55 / binHz)), iMax = Math.min(bins.length - 2, Math.ceil(2093 / binHz));
    for (let i = iMin; i <= iMax; i++) {
      const db = bins[i];
      if (db < mx - 28) continue;
      if (db < bins[i - 1] || db < bins[i + 1]) continue;
      const mag = Math.pow(10, db / 20);
      const freq = i * binHz;
      const midi = 69 + 12 * Math.log2(freq / 440);
      const pc = ((Math.round(midi) % 12) + 12) % 12;
      out[pc] += mag * mag;
    }
    return out;
  }

  K.start = async function () {
    if (K.active) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('이 브라우저에서는 마이크 감지를 쓸 수 없어요'); U.toast('마이크를 쓸 수 없는 환경이에요'); return;
    }
    try {
      // v9: reuse the DAW's single AudioContext (Engine.ac) and share the Mic stream when it is already open
      // — iOS Safari gets interrupted when two AudioContexts / two capture streams run at once.
      let ac = null;
      if (window.Engine && Engine.ac) { ac = Engine.ac(); try { await ac.resume(); } catch (_) {} }
      if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; ac = K._ac || (K._ac = new AC({ latencyHint: 'interactive' })); try { await ac.resume(); } catch (_) {} }
      K._ac = ac;
      let stream = null, owns = true;
      if (window.Mic && Mic.stream && Mic.src && Mic.src.context === ac) { stream = Mic.stream; owns = false; }
      else {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false }, video: false });
      }
      const src = owns ? ac.createMediaStreamSource(stream) : Mic.src;
      const an = ac.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = 0.55;
      if (owns) src.connect(an); else { try { Mic.src.connect(an); } catch (_) {} }
      K.stream = stream; K._ownsStream = owns; K.src = owns ? src : an; K._micSrc = owns ? null : Mic.src; K.analyser = an; K.active = true;
      K.chroma = new Float32Array(12); K.keys = []; K.keyTop3 = []; K.chord = null; K.pitch = null; K.selectedKey = 0;
      K._timeBuf = new Float32Array(an.fftSize);
      K._lastKeyCalc = 0;
      setStartBtn(true);
      setStatus('듣는 중… 노래나 허밍을 들려주세요');
      const loop = () => {
        if (!K.active || !K.analyser) return;
        K._raf = requestAnimationFrame(loop);
        const now = performance.now();
        const sr = ac.sampleRate;
        // time-domain pitch (v9: every 160ms with a lighter window)
        K.analyser.getFloatTimeDomainData(K._timeBuf);
        if (now - K._lastPitchPaint > 160) {
          K._lastPitchPaint = now;
          K.pitch = detectPitch(K._timeBuf, sr);
        }
        // accumulating chroma
        const fc = frameChromaFromAnalyser(K.analyser, sr);
        let ftot = 0; for (let i = 0; i < 12; i++) ftot += fc[i];
        for (let i = 0; i < 12; i++) K.chroma[i] = K.chroma[i] * 0.992 + (ftot > 1e-12 ? fc[i] / ftot : 0) * 0.08;
        if (now - K._lastKeyCalc > 220) {
          K._lastKeyCalc = now;
          const k3 = estimateKeys(K.chroma, 3);
          K.keyTop3 = k3;
          if (K.selectedKey >= k3.length) K.selectedKey = 0;
          K.chord = estimateChord(K.chroma);
          K.renderLive();
        }
      };
      K._raf = requestAnimationFrame(loop);
    } catch (e) {
      K.active = false; K.stream = null;
      setStartBtn(false);
      setStatus('마이크 권한이 필요해요 — 주소창에서 마이크를 허용해 주세요');
      U.toast('마이크 권한이 필요해요 — 브라우저 주소창에서 마이크를 허용해 주세요');
    }
  };

  K.stop = function () {
    const wasActive = K.active || !!K.stream;
    K.active = false;
    cancelAnimationFrame(K._raf); K._raf = null;
    try { if (K.src) K.src.disconnect(); } catch (_) {}
    try { if (K._micSrc && K.analyser) K._micSrc.disconnect(K.analyser); } catch (_) {}
    try { if (K.analyser) K.analyser.disconnect(); } catch (_) {}
    // only release the capture stream if KeyDetect opened it itself (a shared Mic stream stays alive)
    if (K.stream && K._ownsStream !== false) { try { K.stream.getTracks().forEach(t => t.stop()); } catch (_) {} }
    K.stream = null; K.src = null; K.analyser = null; K._micSrc = null; K._ownsStream = false;
    setStartBtn(false);
    if (wasActive) { setStatus('중지됨'); }
    // keep whatever key/chord was detected on screen so 1-tap apply still works
    K.pitch = null;
    const pEl = el('kdPitch'); if (pEl) pEl.textContent = '—';
    const hz = el('kdPitchHz'); if (hz) hz.textContent = '';
    K.renderKeys();
  };

  /* ---------- offline file / recorded clip analysis ---------- */
  K.analyzeBuffer = function (buffer) {
    if (!buffer) return null;
    const chs = []; for (let c = 0; c < buffer.numberOfChannels; c++) chs.push(buffer.getChannelData(c));
    const n = buffer.length, mono = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (const ch of chs) s += ch[i]; mono[i] = s / chs.length; }
    return analyzeSamples(mono, buffer.sampleRate);
  };

  K.analyzeSamples = analyzeSamples;
  K.estimateKeys = estimateKeys;
  K.estimateChord = estimateChord;
  K.detectPitch = detectPitch;

  K.showResult = function (res, label) {
    K.result = res;
    const host = el('kdResult');
    if (!res || !res.keys.length) { if (host) { host.hidden = false; host.innerHTML = '<div class="kd-res-empty">분석할 소리가 부족해요 — 조금 더 긴 오디오(3초 이상)를 올려 주세요.</div>'; } setStatus('소리 부족'); return; }
    K.keyTop3 = res.keys; K.selectedKey = 0; K.chord = null;
    K.chroma = Float32Array.from(res.chroma || new Array(12).fill(0));
    K.renderKeys();
    K.paintChroma(K.chroma);
    if (host) {
      host.hidden = false;
      host.innerHTML = `<div class="kd-res-head"><b>분석 결과</b><span>${U.esc(label || '')}${res.duration ? ' · ' + res.duration.toFixed(1) + '초' : ''}</span></div>
        <div class="kd-res-row"><span>추정 키</span><div class="kd-res-keys">${res.keys.map((k, i) => `<b class="${i === 0 ? 'top' : ''}">${U.esc(k.name)}</b>`).join('')}</div></div>
        <div class="kd-res-row"><span>코드 진행</span><b class="mono">${U.esc(res.progression || '—')}</b></div>
        <div class="kd-res-row"><span>주요 코드</span><b>${U.esc((res.dominant || []).join(' · ') || '—')}</b></div>
        <div class="kd-res-row"><span>BPM 추정</span><b class="mono">${res.bpm ? res.bpm + ' BPM' : '—'}</b></div>`;
    }
    setStatus('분석 완료 · ' + res.keys[0].name);
  };

  function monoFromClip(f) {
    const data = Store.audioCache.get(f.clip.audioId); if (!data) return null;
    const sr = data.sampleRate;
    const s0 = Math.max(0, Math.floor((f.clip.inPoint || 0) * sr));
    const s1 = Math.min(data.channels[0].length, Math.floor((f.clip.outPoint == null ? data.duration : f.clip.outPoint) * sr));
    const len = Math.max(1, s1 - s0);
    const mono = new Float32Array(len);
    for (const ch of data.channels) for (let i = 0; i < len; i++) mono[i] += ch[s0 + i] || 0;
    for (let i = 0; i < len; i++) mono[i] /= data.channels.length;
    return { mono, sr };
  }

  K.analyzeClip = function () {
    const f = getAnalyzableClip();
    if (!f) { U.toast('먼저 마이크로 녹음하거나 샘플을 불러와 주세요'); return; }
    setStatus('녹음 클립 분석 중…');
    setTimeout(() => {
      try {
        const m = monoFromClip(f); if (!m) { setStatus('클립 오디오를 찾지 못했어요'); return; }
        const res = analyzeSamples(m.mono, m.sr);
        K.showResult(res, Store.clipName(f.track, f.clip));
      } catch (e) { setStatus('분석 실패'); U.toast('클립 분석에 실패했어요'); }
    }, 30);
  };

  K.analyzeFile = async function (file) {
    setStatus('파일 디코딩 중…');
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ac = K._ac || (K._ac = new AC({ latencyHint: 'interactive' }));
      const ab = await file.arrayBuffer();
      const buf = await ac.decodeAudioData(ab);
      setStatus('분석 중…');
      setTimeout(() => {
        try {
          const res = K.analyzeBuffer(buf);
          K.showResult(res, file.name.slice(0, 28));
        } catch (e) { setStatus('분석 실패'); U.toast('오디오 분석에 실패했어요'); }
      }, 30);
    } catch (e) {
      setStatus('파일 오류'); U.toast('오디오 파일을 읽지 못했어요');
    }
  };

  /* ---------- 1-tap apply → Piano scale lock ---------- */
  K.applySelectedKey = function () {
    const k = K.keyTop3[K.selectedKey || 0];
    if (!k) { U.toast('먼저 키를 감지하거나 오디오를 분석해 주세요'); return false; }
    Store.ui.keyRoot = k.tonic;
    Store.ui.scale = k.mode === 'minor' ? 'minor' : 'major';
    Store.ui.scaleLock = true;
    Store.ui.octave = Store.ui.octave || 4;
    Store.saveUi();
    if (window.App) App.setInst('piano');
    if (window.Piano) Piano.render();
    U.toast('피아노 스케일 락 적용 · ' + k.name);
    return true;
  };

  K.isActive = function () { return K.active; };
  K.hasKey = function () { return K.keyTop3.length > 0; };

  window.KeyDetect = K;
})();
