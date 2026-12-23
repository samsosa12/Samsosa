/* JJ:AM DAW — keydetect.js v10 : 100% client-side Auto Key & Chord Detector (Web Audio API, zero server cost)
   - 5 / 8(기본) / 12초 Auto-Lock 스캔: 카운트다운 동안 피치·크로마·현재 코드·키 TOP 3를 실시간으로 보여 주고
     끝나면(또는 「지금 고정」) 결과를 깔끔히 고정하고 마이크 읽기를 자동으로 멈춤 (계속 듣기 토글 · 다시 스캔 · 고정 해제)
   - 7화음 템플릿(maj · m · maj7 · m7 · 7 · m7b5 · dim · sus4) + 시간축 평활(히스테리시스)로 코드 깜빡임 방지
   - 고역 패스(킥/서브 정리) + 드럼 타격(트랜지언트) 프레임 스킵으로 비트 위 코드 인식 보강
   - 「내 비트 분석」: 현재 프로젝트의 신스·베이스 MIDI 노트를 직접 읽어 100% 정확한 키 TOP 3 + 마디별 코드 진행 (마이크 노이즈 0)
   - 파일 / 녹음 클립 오프라인 분석: 키 TOP 3 · 코드 진행 스니펫 · 주요 코드 · BPM 추정
   - 1탭 적용: 감지된 키를 피아노 스케일 락(Store.ui.keyRoot / Store.ui.scale)에 바로 적용 */
(function () {
  'use strict';
  const U = window.U;
  const PC_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  // Krumhansl-Schmuckler key profiles
  const KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

  /* ---------- v10 tuning constants ---------- */
  const FFT_N = 4096;
  const SCAN_OPTS = [5, 8, 12];       // scan duration choices (seconds)
  const DEFAULT_SCAN_SEC = 8;         // 90 BPM 4-bar loop ≈ 10.7s → 8s default, 12s for a full 4-bar loop
  const RMS_GATE = 0.007;             // noise gate: quiet room hum is ignored
  const PEAK_DB_GATE = -78;           // spectral silence gate
  const HP_CORNER = 90;               // Hz — high-pass tilt on chroma (kick / sub clean)
  const TRANSIENT_SPIKE = 1.75;       // energy spike vs slow average → drum hit candidate
  const TRANSIENT_HIGH = 0.16;        // >3.5kHz energy ratio (hats / snare)
  const TRANSIENT_LOW = 0.52;         // <130Hz energy ratio (kick)
  const MIN_SCAN_VOICED = 4;          // minimum voiced frames before a scan can lock

  /* v10 chord templates: triad + 7th / half-dim / dim / sus4 */
  const QUALITIES = [
    { id: 'major', suffix: '', label: 'major', tones: [0, 4, 7], weights: [1.0, 0.90, 0.78] },
    { id: 'minor', suffix: 'm', label: 'minor', tones: [0, 3, 7], weights: [1.0, 0.90, 0.78] },
    { id: 'maj7', suffix: 'maj7', label: 'major 7th', tones: [0, 4, 7, 11], weights: [1.0, 0.90, 0.72, 0.88] },
    { id: 'm7', suffix: 'm7', label: 'minor 7th', tones: [0, 3, 7, 10], weights: [1.0, 0.90, 0.72, 0.88] },
    { id: '7', suffix: '7', label: 'dominant 7th', tones: [0, 4, 7, 10], weights: [1.0, 0.90, 0.72, 0.88] },
    { id: 'm7b5', suffix: 'm7b5', label: 'half-diminished', tones: [0, 3, 6, 10], weights: [1.0, 0.90, 0.72, 0.88] },
    { id: 'dim', suffix: 'dim', label: 'diminished', tones: [0, 3, 6], weights: [1.0, 0.90, 0.72] },
    { id: 'sus4', suffix: 'sus4', label: 'suspended 4th', tones: [0, 5, 7], weights: [1.0, 0.90, 0.78] },
  ];
  const Q_BY_ID = {}; for (const q of QUALITIES) Q_BY_ID[q.id] = q;

  const K = {
    active: false, scanning: false, locked: false,
    liveMode: false, scanSec: DEFAULT_SCAN_SEC,
    stream: null, src: null, analyser: null, _raf: null, _sharedSrc: null,
    _timeBuf: null, _freqBuf: null, _ac: null, _ownsStream: false, _runToken: 0,
    _sess: null, _lastPitchPaint: 0, _lastKeyCalc: 0, _frameCount: 0,
    chroma: new Float32Array(12), keys: [], chord: null, pitch: null,
    keyTop3: [], selectedKey: 0, result: null,
  };
  const el = id => document.getElementById(id);

  /* ============================================================
     DSP core — pure functions (deterministic, unit-testable)
     ============================================================ */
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

  /** v10: 2nd-order high-pass weight — heavily attenuates kick/sub (<70Hz), keeps bass roots ≥ ~85Hz. */
  function hpWeight(freq) {
    const x = freq / HP_CORNER; const x2 = x * x; const x4 = x2 * x2;
    return x4 / (1 + x4);
  }

  /**
   * Spectral-peak chromagram of one time-domain window + frame stats for noise / transient gates.
   * Returns { c: Float32Array(12), rms, peakDb, lowRatio, highRatio }.
   */
  function chromaFromWindow(samples, offset, n, sr) {
    const re = new Float32Array(n), im = new Float32Array(n);
    const w = hann(n);
    let rms = 0, rawMax = 0;
    for (let i = 0; i < n; i++) {
      const s = samples[offset + i] || 0;
      re[i] = s * w[i];
      rms += s * s; if (Math.abs(s) > rawMax) rawMax = Math.abs(s);
    }
    rms = Math.sqrt(rms / n);
    fft(re, im);
    const mag = new Float32Array(n / 2);
    let mx = 0, totE = 0, lowE = 0, highE = 0;
    const i130 = Math.min(n / 2 - 1, Math.round(130 * n / sr));
    const i3500 = Math.min(n / 2 - 1, Math.round(3500 * n / sr));
    const iCap = Math.min(n / 2 - 1, Math.round(12000 * n / sr));
    for (let i = 1; i < n / 2; i++) {
      const m = Math.sqrt(re[i] * re[i] + im[i] * im[i]); mag[i] = m;
      if (m > mx) mx = m;
      if (i <= iCap) { const e = m * m; totE += e; if (i <= i130) lowE += e; if (i >= i3500) highE += e; }
    }
    const out = new Float32Array(12);
    const peakDb = mx > 1e-9 ? 20 * Math.log10(mx) : -Infinity;
    if (mx < 1e-5) return { c: out, rms, peakDb, lowRatio: 0, highRatio: 0 };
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
      out[pc] += m * m * hpWeight(freq);
    }
    return { c: out, rms, peakDb, lowRatio: totE > 0 ? lowE / totE : 0, highRatio: totE > 0 ? highE / totE : 0 };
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

  /** Score one chord template against a max-normalised chroma (0..1). */
  function scoreTemplate(c, total, root, q) {
    let fitNum = 0, wsum = 0, inside = 0;
    const tones = [];
    for (let k = 0; k < q.tones.length; k++) {
      const t = (root + q.tones[k]) % 12;
      tones.push(t);
      fitNum += c[t] * q.weights[k];
      wsum += q.weights[k];
      inside += c[t];
    }
    const fit = fitNum / wsum;            // how loud the chord tones are (0..1)
    const cover = inside / (total + 1e-12); // how much of the chroma energy the chord explains (0..1)
    const rootw = c[root];                // root presence
    const score = 0.55 * fit + 0.33 * cover + 0.12 * rootw;
    return { score, tones };
  }

  /** Ranked chord match: major / minor / maj7 / m7 / 7 / m7b5 / dim / sus4 across all 12 roots (96 templates). */
  function estimateChordRanked(chroma, topN) {
    const c = normalizeChroma(chroma);
    let total = 0; for (let i = 0; i < 12; i++) total += c[i];
    if (total < 1e-4) return [];
    const res = [];
    for (let root = 0; root < 12; root++) {
      for (const q of QUALITIES) {
        const s = scoreTemplate(c, total, root, q);
        const nm = PC_NAMES[root] + q.suffix;
        res.push({
          root, quality: q.id, score: s.score,
          name: nm, full: nm, label: PC_NAMES[root] + ' ' + q.label,
          tones: s.tones,
        });
      }
    }
    res.sort((a, b) => b.score - a.score);
    return topN ? res.slice(0, topN) : res;
  }

  function estimateChord(chroma) {
    const r = estimateChordRanked(chroma, 1);
    return r[0] || null;
  }

  /**
   * v10 temporal smoothing / hysteresis for the displayed chord.
   * A new chord is only shown after ≥2 consistent windows with a clear score margin,
   * or ≥3 consistent windows — so the readout never strobes on noisy frames.
   */
  function createChordSmoother() {
    let shown = null, cand = null, candRun = 0, lastMargin = 0;
    return {
      get current() { return shown; },
      get state() { return { shown: shown && shown.name, cand, candRun, lastMargin }; },
      reset() { shown = null; cand = null; candRun = 0; lastMargin = 0; },
      push(chroma) {
        const ranked = estimateChordRanked(chroma);
        if (!ranked.length) return shown;
        const top = ranked[0];
        if (!shown) { shown = top; cand = top.name; candRun = 1; return shown; }
        if (top.name === shown.name) { shown = top; cand = top.name; candRun = 1; lastMargin = 0; return shown; }
        if (top.name === cand) candRun++; else { cand = top.name; candRun = 1; }
        const cur = ranked.find(r => r.name === shown.name);
        const curScore = cur ? cur.score : 0;
        const margin = top.score - curScore;
        lastMargin = margin;
        if (candRun >= 3 || (candRun >= 2 && margin >= 0.08)) {
          shown = top; candRun = 1;
        }
        return shown;
      },
    };
  }

  /** v10 scan accumulator: noise gate + transient (kick/hat) suppression + normalised chroma averaging. */
  function createScanAccumulator() {
    const sum = new Float32Array(12);
    let voicedFrames = 0, totalFrames = 0, skippedTransients = 0, energyAvg = 0;
    return {
      get voicedFrames() { return voicedFrames; },
      get totalFrames() { return totalFrames; },
      get skippedTransients() { return skippedTransients; },
      reset() { sum.fill(0); voicedFrames = 0; totalFrames = 0; skippedTransients = 0; energyAvg = 0; },
      add(frame) {
        totalFrames++;
        if (!frame || !frame.c) return false;
        const voiced = frame.rms >= RMS_GATE && frame.peakDb > PEAK_DB_GATE;
        if (!voiced) return false;
        let spike = false;
        if (energyAvg <= 0) energyAvg = Math.max(frame.rms, 1e-4);
        else {
          spike = frame.rms > energyAvg * TRANSIENT_SPIKE && frame.rms > 0.02 &&
            (frame.highRatio > TRANSIENT_HIGH || frame.lowRatio > TRANSIENT_LOW);
          energyAvg = energyAvg * 0.94 + frame.rms * 0.06;
        }
        if (spike) { skippedTransients++; return false; }
        let ftot = 0; for (let i = 0; i < 12; i++) ftot += frame.c[i];
        if (!(ftot > 1e-12)) return false;
        for (let i = 0; i < 12; i++) sum[i] += frame.c[i] / ftot;
        voicedFrames++;
        return true;
      },
      finalize() { return { chroma: sum, voicedFrames, totalFrames, skippedTransients }; },
    };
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
   * v10: high-pass weighted chroma + drum transient frame suppression + 7th chord templates.
   */
  function analyzeSamples(samples, sr) {
    sr = sr || 44100;
    const n = samples.length;
    if (!n) return null;
    const N = Math.min(FFT_N, Math.max(1024, 1 << Math.floor(Math.log2(Math.min(n, FFT_N)))));
    const hop = Math.max(256, N >> 1);
    const raw = [];
    const maxFrames = 3000; // cap work for very long files (~2.5 min)
    const step = Math.max(hop, Math.ceil((n - N) / (maxFrames - 1)) || hop);
    for (let off = 0; off + N <= n; off += step) {
      const d = chromaFromWindow(samples, off, N, sr);
      raw.push({ t: off / sr, c: d.c, rms: d.rms, peakDb: d.peakDb, lowRatio: d.lowRatio, highRatio: d.highRatio });
    }
    if (!raw.length) {
      // very short buffer → zero-pad into one window
      const pad = new Float32Array(N); pad.set(samples.subarray(0, Math.min(n, N)));
      const d = chromaFromWindow(pad, 0, N, sr);
      raw.push({ t: 0, c: d.c, rms: d.rms, peakDb: d.peakDb, lowRatio: d.lowRatio, highRatio: d.highRatio });
    }
    // relative noise gate + transient (kick/hat) frame suppression
    const nzE = raw.map(f => f.rms).filter(e => e > 1e-4).sort((a, b) => a - b);
    const medE = nzE.length ? nzE[nzE.length >> 1] : 0;
    const voiceThr = Math.max(0.0025, medE * 0.12);
    const frames = [];
    let skippedTransients = 0;
    for (const f of raw) {
      let ftot = 0; for (let i = 0; i < 12; i++) ftot += f.c[i];
      if (!(f.rms >= voiceThr && f.peakDb > -85 && ftot > 1e-12)) continue;
      const spike = medE > 0 && f.rms > medE * 1.65 && (f.highRatio > TRANSIENT_HIGH || f.lowRatio > TRANSIENT_LOW);
      if (spike) { skippedTransients++; continue; }
      frames.push(f);
    }
    if (frames.length < Math.max(1, Math.floor(raw.length * 0.08))) {
      // fallback: keep voiced frames without transient skip (e.g. pure drum-only clip)
      frames.length = 0; skippedTransients = 0;
      for (const f of raw) {
        let ftot = 0; for (let i = 0; i < 12; i++) ftot += f.c[i];
        if (f.rms >= voiceThr && ftot > 1e-12) frames.push(f);
      }
    }
    if (!frames.length) return { keys: [], chroma: new Array(12).fill(0), chords: [], progression: '', dominant: [], bpm: estimateBpm(samples, sr), duration: n / sr };
    const global = new Float32Array(12);
    for (const f of frames) for (let i = 0; i < 12; i++) global[i] += f.c[i];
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
    const progList = chords.slice(0, 8).map(c => c.name);
    const progression = progList.join(' – ');

    // ---- BPM estimate: onset energy envelope autocorrelation ----
    const bpm = estimateBpm(samples, sr);
    return { keys, chroma, chords: chords.slice(0, 8), progression, dominant, bpm, duration: n / sr, skippedTransients };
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
     v10 MIDI project analyzer — exact key + bar-by-bar chords, zero mic noise
     ============================================================ */
  function analyzeProject(project) {
    project = project || (window.Store && Store.project);
    if (!project) return null;
    const bpm = +project.bpm || 100;
    const beatSec = 60 / bpm;
    const notes = [];
    for (const t of (project.tracks || [])) {
      if (!t || t.type === 'drum' || t.type === 'audio' || t.mute) continue; // drums & audio carry no harmony
      for (const c of (t.clips || [])) {
        if (!c || c.type === 'audio' || c.mute) continue;
        const cStart = +c.start || 0, cLen = +c.length || 0;
        for (const nn of (c.notes || [])) {
          if (!nn) continue;
          const p = Math.round(+nn.pitch);
          if (!isFinite(p) || p < 0 || p > 127) continue;
          const s = cStart + (+nn.start || 0);
          let d = +nn.dur; if (!isFinite(d) || d <= 0) d = 0.25;
          if (cLen > 0) d = Math.min(d, Math.max(0.03, cStart + cLen - s));
          const v = isFinite(+nn.vel) ? Math.max(0.05, Math.min(1, +nn.vel)) : 0.8;
          notes.push({ pitch: p, start: s, dur: d, vel: v });
        }
      }
    }
    if (!notes.length) return null;
    let maxEnd = 0; for (const nn of notes) maxEnd = Math.max(maxEnd, nn.start + nn.dur);
    const barsCount = Math.max(1, Math.min(128, Math.max(+project.bars || 0, Math.ceil((maxEnd - 1e-6) / 4))));
    const barChroma = []; for (let b = 0; b < barsCount; b++) barChroma.push(new Float32Array(12));
    const global = new Float32Array(12);
    for (const nn of notes) {
      const pc = ((nn.pitch % 12) + 12) % 12;
      const nEnd = nn.start + nn.dur;
      const b0 = Math.max(0, Math.floor(nn.start / 4));
      const b1 = Math.min(barsCount - 1, Math.floor((nEnd - 1e-6) / 4));
      for (let b = b0; b <= b1; b++) {
        const bs = b * 4, be = bs + 4;
        const ov = Math.max(0, Math.min(nEnd, be) - Math.max(nn.start, bs));
        if (ov <= 0) continue;
        const w = ov * nn.vel; // duration × velocity: sustained chord notes outweigh short melody passing tones
        barChroma[b][pc] += w;
        global[pc] += w;
      }
    }
    const keys = estimateKeys(global, 3);
    const chroma = normalizeChroma(global);
    const bars = [];
    for (let b = 0; b < barsCount; b++) {
      const ch = estimateChord(barChroma[b]);
      bars.push({ bar: b + 1, name: ch ? ch.name : '—', full: ch ? ch.full : '—', chord: ch });
    }
    const segments = [];
    for (const bc of bars) {
      const last = segments[segments.length - 1];
      if (last && last.name === bc.name) last.toBar = bc.bar;
      else segments.push({ name: bc.name, fromBar: bc.bar, toBar: bc.bar });
    }
    const progression = segments.map(s => s.name).join(' – ');
    const durByName = {};
    for (const bc of bars) durByName[bc.name] = (durByName[bc.name] || 0) + 1;
    const dominant = Object.keys(durByName).sort((a, b) => durByName[b] - durByName[a]).slice(0, 3);
    return {
      source: 'midi', keys, chroma, bars, segments, progression, dominant,
      bpm, duration: barsCount * 4 * beatSec, barsCount, noteCount: notes.length,
    };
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
    const midiBtn = el('kdMidiBtn');
    if (midiBtn) midiBtn.addEventListener('click', () => K.analyzeMyBeat());
    const lockNowBtn = el('kdLockNowBtn');
    if (lockNowBtn) lockNowBtn.addEventListener('click', () => K.lockNow(false));
    const rescanBtn = el('kdRescanBtn');
    if (rescanBtn) rescanBtn.addEventListener('click', () => K.rescan());
    const unlockBtn = el('kdUnlockBtn');
    if (unlockBtn) unlockBtn.addEventListener('click', () => K.unlock());
    const liveBtn = el('kdLiveBtn');
    if (liveBtn) liveBtn.addEventListener('click', () => K.setLiveMode(!K.liveMode));
    const durSel = el('kdDurSel');
    if (durSel) durSel.addEventListener('click', e => {
      const b = e.target.closest('[data-kddur]'); if (!b) return;
      K.setScanSec(+b.dataset.kddur);
    });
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
    updateControls();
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

  K.updateControls = updateControls;
  function updateControls() {
    const startBtn = el('kdStartBtn');
    if (startBtn) {
      startBtn.textContent = K.active ? (K.scanning ? '스캔 중지' : '감지 중지') : '키 감지 시작';
      startBtn.classList.toggle('on', K.active);
    }
    const stopBtn = el('kdStopBtn'); if (stopBtn) stopBtn.hidden = !K.active;
    const lockNowBtn = el('kdLockNowBtn'); if (lockNowBtn) lockNowBtn.hidden = !K.active;
    const rescanBtn = el('kdRescanBtn'); if (rescanBtn) rescanBtn.hidden = K.active || !K.hasKey();
    const unlockBtn = el('kdUnlockBtn'); if (unlockBtn) unlockBtn.hidden = !K.locked;
    const prog = el('kdProgress'); if (prog) prog.hidden = !(K.active && K.scanning);
    const liveBtn = el('kdLiveBtn');
    if (liveBtn) {
      liveBtn.classList.toggle('on', !!K.liveMode);
      liveBtn.setAttribute('aria-pressed', String(!!K.liveMode));
      liveBtn.textContent = K.liveMode ? '계속 듣기 ON' : '계속 듣기';
    }
    const badge = el('kdLockBadge'); if (badge) badge.hidden = !K.locked;
    const durHost = el('kdDurSel');
    if (durHost) for (const b of durHost.children) b.classList.toggle('on', +b.dataset.kddur === K.scanSec);
    const applyBtn = el('kdApplyBtn'); if (applyBtn) applyBtn.disabled = !K.keyTop3.length;
  }

  function paintProgress(remMs, totalMs) {
    const pct = totalMs > 0 ? Math.max(0, Math.min(100, remMs / totalMs * 100)) : 0;
    const fill = el('kdProgressFill'); if (fill) fill.style.width = pct.toFixed(1) + '%';
    const txt = el('kdProgressTxt');
    if (txt) {
      const t = Math.max(0, remMs / 1000).toFixed(1) + '초';
      if (txt.textContent !== t) txt.textContent = t;
    }
  }

  function paintPitch() {
    const pEl = el('kdPitch'), hzEl = el('kdPitchHz');
    if (!pEl) return;
    if (K.pitch) {
      const sign = K.pitch.cents > 0 ? '+' : K.pitch.cents < 0 ? '−' : '';
      pEl.textContent = K.pitch.note + (K.pitch.cents !== 0 ? ' · ' + sign + Math.abs(K.pitch.cents) + 'ct' : '');
      if (hzEl) hzEl.textContent = K.pitch.freq.toFixed(1) + ' Hz';
    } else {
      pEl.textContent = '—'; if (hzEl) hzEl.textContent = '';
    }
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
    paintPitch();
    const cEl = el('kdChord');
    if (cEl) cEl.textContent = K.chord ? K.chord.full : '—';
    K.paintChroma(K.chroma);
    K.renderKeys();
    updateControls();
  };

  /* ---------- live microphone detection ---------- */
  function frameChromaFromAnalyser(analyser, sr, rms) {
    if (!K._freqBuf || K._freqBuf.length !== analyser.frequencyBinCount) K._freqBuf = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(K._freqBuf); // dB values
    const bins = K._freqBuf;
    const n = bins.length;
    const binHz = sr / analyser.fftSize;
    const out = new Float32Array(12);
    let peakDb = -Infinity;
    for (let i = 1; i < n; i++) if (bins[i] > peakDb) peakDb = bins[i];
    if (peakDb < PEAK_DB_GATE) return { c: out, rms: rms || 0, peakDb, lowRatio: 0, highRatio: 0 };
    let totE = 0, lowE = 0, highE = 0;
    const i130 = Math.min(n - 1, Math.round(130 / binHz));
    const i3500 = Math.min(n - 1, Math.round(3500 / binHz));
    const iCap = Math.min(n - 1, Math.round(12000 / binHz));
    for (let i = 1; i <= iCap; i++) {
      const m = Math.pow(10, bins[i] / 20);
      const e = m * m;
      totE += e;
      if (i <= i130) lowE += e;
      if (i >= i3500) highE += e;
    }
    const iMin = Math.max(2, Math.floor(55 / binHz)), iMax = Math.min(n - 2, Math.ceil(2093 / binHz));
    for (let i = iMin; i <= iMax; i++) {
      const db = bins[i];
      if (db < peakDb - 28) continue;
      if (db < bins[i - 1] || db < bins[i + 1]) continue;
      const mag = Math.pow(10, db / 20);
      const freq = i * binHz;
      const midi = 69 + 12 * Math.log2(freq / 440);
      const pc = ((Math.round(midi) % 12) + 12) % 12;
      out[pc] += mag * mag * hpWeight(freq);
    }
    return { c: out, rms: rms || 0, peakDb, lowRatio: totE > 0 ? lowE / totE : 0, highRatio: totE > 0 ? highE / totE : 0 };
  }

  function isStreamLive(stream) {
    if (!stream || stream.active === false) return false;
    let tracks = null;
    try { tracks = stream.getAudioTracks ? stream.getAudioTracks() : stream.getTracks(); } catch (_) { tracks = null; }
    if (!tracks || !tracks.length) return false;
    for (const t of tracks) if (t && t.readyState === 'live') return true;
    return false;
  }

  /** Ingest one analysis frame into the active session (also used by deterministic tests). */
  K._ingestFrame = function (frame, nowMs) {
    const sess = K._sess; if (!sess) return false;
    const used = sess.acc.add(frame);
    if (!used) return false;
    let ftot = 0; for (let i = 0; i < 12; i++) ftot += frame.c[i];
    if (!(ftot > 1e-12)) return false;
    // live display chroma (smooth EMA of the normalised frame)
    for (let i = 0; i < 12; i++) K.chroma[i] = K.chroma[i] * 0.90 + (frame.c[i] / ftot) * 0.10;
    if (K._lastKeyCalc === 0 || nowMs - K._lastKeyCalc >= 220) {
      K._lastKeyCalc = nowMs || 1;
      const sum = sess.acc.finalize().chroma;
      // scan mode: cumulative average (stable, converges as the countdown runs) · live mode: EMA (adapts to chord changes)
      const src = sess.mode === 'live' ? K.chroma : sum;
      K.keyTop3 = estimateKeys(src, 3);
      if (K.selectedKey >= K.keyTop3.length) K.selectedKey = 0;
      const shown = sess.smoother.push(src);
      if (shown) K.chord = shown;
      K.renderLive();
    }
    return true;
  };

  /** Cancel timers, disconnect nodes, reset session state. Never touches the shared Mic stream tracks. */
  function stopCapture() {
    K._runToken++;
    K.active = false; K.scanning = false;
    if (K._raf) { try { cancelAnimationFrame(K._raf); } catch (_) {} K._raf = null; }
    const an = K.analyser, sh = K._sharedSrc, ownSrc = K.src, stream = K.stream, owns = K._ownsStream;
    if (stream && owns) {
      try {
        const tr = stream.getAudioTracks()[0];
        if (tr) tr.onended = null;
        stream.getTracks().forEach(t => t.stop());
      } catch (_) {}
    }
    try { if (ownSrc) ownSrc.disconnect(); } catch (_) {}
    try { if (sh && an) sh.disconnect(an); } catch (_) {}
    try { if (an) an.disconnect(); } catch (_) {}
    K.stream = null; K.src = null; K._sharedSrc = null; K.analyser = null; K._ownsStream = false;
    K._timeBuf = null; K._freqBuf = null;
    K._sess = null;
    K._lastPitchPaint = 0; K._lastKeyCalc = 0;
  }

  K.start = async function (opts) {
    opts = opts || {};
    // 1) SYNCHRONOUS gesture work — unlock/resume the AudioContext before any await (iOS Safari)
    let ac = null;
    try { if (window.Engine && Engine.unlock) ac = Engine.unlock() || null; } catch (_) {}
    if (!ac && window.Engine && Engine.ac) { try { ac = Engine.ac(); } catch (_) {} }
    if (ac && ac.resume) { try { const pr = ac.resume(); if (pr && pr.catch) pr.catch(() => {}); } catch (_) {} }

    // 2) tear down the previous capture/session cleanly (invalidates older async starts via _runToken)
    stopCapture();
    const token = ++K._runToken;

    if (opts && opts.scan === true) K.liveMode = false;
    if (!ac) {
      try { ac = K._ac || (K._ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })); } catch (e) { ac = null; }
      if (ac && ac.resume) { try { const pr = ac.resume(); if (pr && pr.catch) pr.catch(() => {}); } catch (_) {} }
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !ac) {
      setStatus('이 브라우저에서는 마이크 감지를 쓸 수 없어요'); U.toast('마이크를 쓸 수 없는 환경이에요');
      K.active = false; updateControls(); return false;
    }
    K._ac = ac;

    // fresh state for the new run
    K.active = true; K.scanning = false; K.locked = false; K._frameCount = 0;
    K.chroma = new Float32Array(12); K.keys = []; K.keyTop3 = []; K.chord = null; K.pitch = null; K.selectedKey = 0;
    K.result = null;
    const resEl = el('kdResult'); if (resEl) resEl.hidden = true;
    K.renderLive();
    setStatus('마이크 준비 중…');
    updateControls();

    let stream = null, owns = true, sharedSrc = null;
    try {
      // share the DAW's Mic stream when it is genuinely live; a dead/ended track is NEVER reused
      let micStream = (window.Mic && Mic.stream) || null;
      if (micStream && !isStreamLive(micStream)) {
        try { if (window.Mic.src) Mic.src.disconnect(); } catch (_) {}
        if (window.Mic) { Mic.stream = null; Mic.src = null; Mic.analyser = null; }
        micStream = null;
      }
      if (micStream && window.Mic && Mic.src && Mic.src.context === ac) {
        stream = micStream; owns = false; sharedSrc = Mic.src;
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false }, video: false });
      }
      if (token !== K._runToken) { // superseded while awaiting permission — clean up our own capture and bail out
        if (owns && stream) { try { stream.getTracks().forEach(t => t.stop()); } catch (_) {} }
        return false;
      }
      if (!isStreamLive(stream)) throw new Error('mic track ended');

      const an = ac.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = 0.55;
      let ownSrc = null;
      if (owns) { ownSrc = ac.createMediaStreamSource(stream); ownSrc.connect(an); }
      else { try { sharedSrc.connect(an); } catch (_) {} }
      const tr = owns ? stream.getAudioTracks()[0] : null;
      if (tr) tr.onended = () => {
        if (K._runToken === token && K.active) {
          stopCapture();
          K.pitch = null; paintPitch();
          setStatus('마이크가 끊겼어요 — 다시 눌러 주세요');
          updateControls();
        }
      };
      K.stream = stream; K._ownsStream = owns; K.src = ownSrc; K._sharedSrc = owns ? null : sharedSrc; K.analyser = an;
      K._timeBuf = new Float32Array(an.fftSize);
      K._lastPitchPaint = 0; K._lastKeyCalc = 0;

      const mode = K.liveMode ? 'live' : 'scan';
      K._sess = { mode, scanSec: K.scanSec, startMs: performance.now(), acc: createScanAccumulator(), smoother: createChordSmoother() };
      K.scanning = mode === 'scan';
      K.active = true;
      if (K.scanning) paintProgress(K.scanSec * 1000, K.scanSec * 1000);
      else { const pr = el('kdProgress'); if (pr) pr.hidden = true; }
      setStatus(K.scanning ? ('스캔 중… ' + K.scanSec + '초 — 소리를 들려주세요') : '계속 듣는 중 — 코드가 바뀌면 표시돼요');
      updateControls();

      const loop = () => {
        if (token !== K._runToken || !K.active || !K.analyser) return;
        K._raf = requestAnimationFrame(loop);
        K._frameCount++;
        const now = performance.now();
        const sr = ac.sampleRate;
        const anNow = K.analyser;
        const tb = K._timeBuf;
        anNow.getFloatTimeDomainData(tb);
        let rms = 0; const cnt = Math.ceil(tb.length / 2);
        for (let i = 0; i < tb.length; i += 2) rms += tb[i] * tb[i];
        rms = Math.sqrt(rms / cnt);
        if (now - K._lastPitchPaint >= 160) {
          K._lastPitchPaint = now;
          K.pitch = detectPitch(tb, sr);
          paintPitch();
        }
        const fr = frameChromaFromAnalyser(anNow, sr, rms);
        K._ingestFrame(fr, now);
        if (K.scanning && K._sess) {
          const total = K._sess.scanSec * 1000;
          const rem = Math.max(0, total - (now - K._sess.startMs));
          paintProgress(rem, total);
          if (rem <= 0) { K.lockNow(true); return; }
        }
      };
      K._raf = requestAnimationFrame(loop);
      return true;
    } catch (e) {
      if (owns && stream) { try { stream.getTracks().forEach(t => t.stop()); } catch (_) {} }
      if (token === K._runToken) {
        stopCapture();
        K.pitch = null; paintPitch();
        setStatus('마이크 권한이 필요해요 — 주소창에서 마이크를 허용해 주세요');
        U.toast('마이크 권한이 필요해요 — 브라우저 주소창에서 마이크를 허용해 주세요');
        updateControls();
      }
      return false;
    }
  };

  /** Freeze the current scan/live result and stop reading. auto=true when the countdown reached 0. */
  K.lockNow = function (auto) {
    if (!K.active || !K._sess) return false;
    const sess = K._sess;
    const acc = sess.acc;
    if (acc.voicedFrames < MIN_SCAN_VOICED) {
      if (auto) {
        stopCapture();
        K.locked = false; K.pitch = null; paintPitch();
        setStatus('소리가 너무 작아요 — 다시 스캔해 주세요');
        updateControls();
      } else {
        U.toast('아직 감지된 소리가 없어요 — 조금 더 들려주세요');
      }
      return false;
    }
    const fin = acc.finalize();
    // scan: cumulative average of the countdown · live: current EMA snapshot (what the user is seeing now)
    const finalSrc = sess.mode === 'live' ? K.chroma : fin.chroma;
    K.chroma = Float32Array.from(normalizeChroma(finalSrc));
    K.keyTop3 = estimateKeys(finalSrc, 3);
    K.selectedKey = 0;
    K.chord = estimateChord(finalSrc);
    K.locked = true;
    stopCapture();
    K.pitch = null;
    K.renderLive();
    const head = auto ? '스캔 완료 · 잠김' : '고정됨';
    setStatus(head + (K.keyTop3[0] ? ' · ' + K.keyTop3[0].name : '') + (K.chord ? ' · ' + K.chord.name : ''));
    updateControls();
    return true;
  };

  K.stop = function () {
    const wasActive = K.active || !!K.stream || !!K.analyser;
    stopCapture();
    if (wasActive) setStatus('중지됨');
    K.pitch = null; paintPitch();
    updateControls();
  };

  K.unlock = function () {
    if (!K.locked) return;
    K.locked = false;
    setStatus('고정 해제 — 다시 스캔하거나 계속 듣기로 감지해 보세요');
    updateControls();
  };

  K.setScanSec = function (n) {
    n = +n;
    if (!SCAN_OPTS.includes(n)) return;
    K.scanSec = n;
    if (K.active && K.scanning && K._sess) {
      // restart the countdown with the new duration
      K._sess.scanSec = n; K._sess.startMs = performance.now();
      K._sess.acc.reset(); K._sess.smoother.reset();
      K.chroma = new Float32Array(12); K.keyTop3 = []; K.chord = null; K._lastKeyCalc = 0;
      K.renderLive();
      paintProgress(n * 1000, n * 1000);
      setStatus('스캔 중… ' + n + '초 — 소리를 들려주세요');
    }
    updateControls();
  };

  K.setLiveMode = function (on) {
    K.liveMode = !!on;
    if (K.active && K._sess) {
      if (K.liveMode && K.scanning) {
        K._sess.mode = 'live'; K.scanning = false; K._sess.smoother.reset();
        const pr = el('kdProgress'); if (pr) pr.hidden = true;
        setStatus('계속 듣는 중 — 코드가 바뀌면 표시돼요');
      } else if (!K.liveMode && !K.scanning) {
        K._sess.mode = 'scan'; K.scanning = true;
        K._sess.scanSec = K.scanSec; K._sess.startMs = performance.now();
        K._sess.acc.reset(); K._sess.smoother.reset();
        K.chroma = new Float32Array(12); K.keyTop3 = []; K.chord = null; K._lastKeyCalc = 0;
        K.renderLive();
        paintProgress(K.scanSec * 1000, K.scanSec * 1000);
        setStatus('스캔 중… ' + K.scanSec + '초 — 소리를 들려주세요');
      }
    }
    updateControls();
  };

  K.rescan = function () {
    K.liveMode = false;
    updateControls();
    return K.start();
  };

  /* ---------- MIDI: 내 비트 분석 (exact, 0 mic noise) ---------- */
  K.showMidiResult = function (res) {
    K.result = res;
    K.keyTop3 = res.keys; K.selectedKey = 0;
    K.chroma = Float32Array.from(res.chroma || new Array(12).fill(0));
    K.chord = (res.bars && res.bars[0] && res.bars[0].chord) || null;
    K.locked = true;
    const host = el('kdResult');
    if (host) {
      host.hidden = false;
      const segTxt = res.segments.map(s => `${s.fromBar === s.toBar ? s.fromBar : s.fromBar + '–' + s.toBar} ${s.name}`).join(' · ');
      host.innerHTML = `<div class="kd-res-head"><b>내 비트 분석</b><span>MIDI 정확 · ${res.noteCount}노트 · ${res.barsCount}마디 · ${res.bpm} BPM</span></div>
        <div class="kd-res-row"><span>추정 키</span><div class="kd-res-keys">${res.keys.map((k, i) => `<b class="${i === 0 ? 'top' : ''}">${U.esc(k.name)}</b>`).join('')}</div></div>
        <div class="kd-res-row"><span>코드 진행</span><b class="mono">${U.esc(res.progression || '—')}</b></div>
        <div class="kd-res-row"><span>마디별</span><b class="mono">${U.esc(segTxt || '—')}</b></div>
        <div class="kd-res-row"><span>주요 코드</span><b>${U.esc((res.dominant || []).join(' · ') || '—')}</b></div>`;
    }
    K.renderLive();
    setStatus('내 비트 분석 · ' + (res.keys[0] ? res.keys[0].name : '—'));
    updateControls();
  };

  K.analyzeMyBeat = function () {
    if (K.active) K.stop();
    const res = analyzeProject(window.Store && Store.project);
    if (!res) {
      setStatus('내 비트에 분석할 MIDI 노트가 없어요');
      U.toast('신스·베이스 트랙에 노트를 찍은 뒤 눌러 주세요');
      return null;
    }
    K.showMidiResult(res);
    return res;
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
  K.analyzeProject = analyzeProject;
  K.estimateKeys = estimateKeys;
  K.estimateChord = estimateChord;
  K.estimateChordRanked = estimateChordRanked;
  K.createChordSmoother = createChordSmoother;
  K.createScanAccumulator = createScanAccumulator;
  K.hpWeight = hpWeight;
  K.detectPitch = detectPitch;
  K.SCAN_OPTS = SCAN_OPTS;
  K.QUALITIES = QUALITIES;

  K.showResult = function (res, label) {
    K.result = res;
    const host = el('kdResult');
    if (!res || !res.keys.length) { if (host) { host.hidden = false; host.innerHTML = '<div class="kd-res-empty">분석할 소리가 부족해요 — 조금 더 긴 오디오(3초 이상)를 올려 주세요.</div>'; } setStatus('소리 부족'); return; }
    K.keyTop3 = res.keys; K.selectedKey = 0; K.chord = null;
    K.locked = false;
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
    updateControls();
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
  K._isStreamLive = isStreamLive;

  window.KeyDetect = K;
})();
