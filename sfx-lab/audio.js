/* FOLEY LAB — audio.js
 * Pocket SFX converter: a real multi-stage offline WebAudio DSP engine.
 * Everything renders at 44.1 kHz stereo in an OfflineAudioContext in three stages:
 *   1. source shaping (pitch / envelope / resonant paths)
 *   2. per-preset sound design layers (sub, chirp, chime, roar, ping, ring-mod…)
 *   3. a studio mix/master bus: drive → 30 Hz HPF → mud-cut dip → presence/air EQ
 *      → glue compressor → brickwall limiter → −1.0 dBFS normalize + 2 ms / 12 ms fades
 * Output is a stereo 44.1 kHz float pair, 16-bit PCM WAV encodable.
 */
(function (global) {
  'use strict';

  var SR = 44100;
  var TARGET_PEAK_DB = -1.0;
  var TARGET_PEAK = Math.pow(10, TARGET_PEAK_DB / 20); // 0.8913

  var PRESETS = [
    { id: 'hit', ko: '타격', en: 'HIT' },
    { id: 'laser', ko: '레이저', en: 'LASER' },
    { id: 'coin', ko: '획득', en: 'COIN' },
    { id: 'boom', ko: '폭발', en: 'BOOM' },
    { id: 'ui', ko: 'UI', en: 'CLICK' },
    { id: 'monster', ko: '괴물', en: 'MONSTER' }
  ];

  /* ------------------------------------------------------------------ utils */
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function toDb(x) { return x > 1e-9 ? 20 * Math.log10(x) : -Infinity; }
  function semisToRate(s) { return Math.pow(2, s / 12); }

  function mulberry32(a) {
    a = a | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------- DSP curves */
  function tanhCurve(drive, n) {
    n = n || 2048;
    var c = new Float32Array(n);
    var k = Math.max(0.0001, drive), inv = 1 / Math.tanh(k);
    for (var i = 0; i < n; i++) {
      var x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.tanh(k * x) * inv;
    }
    return c;
  }

  function crushCurve(steps) {
    var n = 1024, c = new Float32Array(n);
    steps = Math.max(4, steps);
    for (var i = 0; i < n; i++) {
      var x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.round(x * steps) / steps;
    }
    return c;
  }

  /* ------------------------------------------------------------ noise / IR */
  function makeNoiseBuffer(ctx, seconds, color, seed) {
    var n = Math.max(16, Math.ceil(seconds * ctx.sampleRate));
    var buf = ctx.createBuffer(1, n, ctx.sampleRate);
    var d = buf.getChannelData(0);
    var rnd = mulberry32(seed || 1);
    var i, w;
    if (color === 'pink') {
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      var warm = Math.min(n, Math.floor(ctx.sampleRate * 0.35));   // skip filter warm-up so roar starts full
      for (i = 0; i < n + warm; i++) {
        w = rnd() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        var pv = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
        if (i >= warm) d[i - warm] = pv;
      }
    } else if (color === 'brown') {
      var last = 0;
      var warm2 = Math.min(n, Math.floor(ctx.sampleRate * 0.2));
      for (i = 0; i < n + warm2; i++) {
        w = rnd() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        if (i >= warm2) d[i - warm2] = last * 3.5;
      }
    } else {
      for (i = 0; i < n; i++) d[i] = rnd() * 2 - 1;
    }
    return buf;
  }

  /** Procedural stereo impulse response (early reflections + diffuse decaying tail). */
  function makeIR(ctx, o) {
    var sr = ctx.sampleRate;
    var t60 = o.t60 || 0.8, dark = o.dark == null ? 0.5 : o.dark, pre = o.predelay == null ? 0.012 : o.predelay;
    var seed = o.seed || 1;
    var len = Math.max(128, Math.min(Math.ceil((t60 * 1.05 + pre + 0.02) * sr), sr * 4));
    var buf = ctx.createBuffer(2, len, sr);
    var fc = 500 + Math.pow(1 - dark, 1.6) * 9500;
    var aLp = Math.exp(-2 * Math.PI * fc / sr);
    var aHp = Math.exp(-2 * Math.PI * 110 / sr);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      var rnd = mulberry32(((seed * 2654435761) ^ (ch * 976369 + 17)) | 0);
      var preN = Math.floor(pre * sr);
      var er = [0.009, 0.017, 0.026, 0.039, 0.055, 0.071];
      for (var k = 0; k < er.length; k++) {
        var idx = preN + Math.floor((er[k] + ch * 0.0023 + (rnd() - 0.5) * 0.004) * sr);
        if (idx > 0 && idx < len) d[idx] += (rnd() * 2 - 1) * 0.55 * Math.pow(0.72, k);
      }
      var lp = 0, hp = 0, prev = 0;
      for (var i = preN; i < len; i++) {
        var t = (i - preN) / sr;
        var w = rnd() * 2 - 1;
        lp = aLp * lp + (1 - aLp) * w;                    // one-pole lowpass (darkness)
        hp = aHp * (hp + lp - prev); prev = lp;            // one-pole highpass (no rumble)
        var env = Math.exp(-6.9 * t / t60) * (1 - Math.exp(-t / 0.012));
        d[i] += hp * env * 0.9;
      }
      var fadeN = Math.floor(len * 0.06);
      for (var j = len - fadeN; j < len; j++) d[j] *= (len - j) / fadeN;
    }
    return buf;
  }

  /* ---------------------------------------------------------------- helpers */
  function subLayer(ctx, dest, o) {
    var start = o.start, decay = Math.max(0.03, o.decay), attack = Math.min(Math.max(0.0008, o.attack), decay * 0.5);
    var osc = ctx.createOscillator(); osc.type = 'sine';
    var f0 = Math.max(10, o.f0), f1 = Math.max(10, o.f1);
    osc.frequency.setValueAtTime(f0, start);
    osc.frequency.exponentialRampToValueAtTime(f1, start + Math.min(0.09, decay * 0.6));
    var gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, start);
    gn.gain.linearRampToValueAtTime(Math.max(0.0005, o.amp), start + attack);
    gn.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    osc.connect(gn); gn.connect(dest);
    osc.start(start); osc.stop(start + decay + 0.03);
    return gn;
  }

  /** Stereo ping-pong slapback delay. */
  function connectSlap(ctx, srcNode, dest, o) {
    if (o.sp <= 0.0005) return;
    var down = ctx.createGain(); down.channelCount = 1; down.channelCountMode = 'explicit'; down.channelInterpretation = 'speakers';
    srcNode.connect(down);
    var dL = ctx.createDelay(1.0); dL.delayTime.value = o.tL;
    var dR = ctx.createDelay(1.0); dR.delayTime.value = o.tR;
    var tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = o.tone; tone.Q.value = 0.5;
    down.connect(tone); tone.connect(dL);
    var fbLp = ctx.createBiquadFilter(); fbLp.type = 'lowpass'; fbLp.frequency.value = Math.max(400, o.tone * 0.8);
    var fbG = ctx.createGain(); fbG.gain.value = clamp(o.fb, 0, 0.78);
    dL.connect(fbLp); fbLp.connect(fbG); fbG.connect(dL);
    dL.connect(dR);
    var merger = ctx.createChannelMerger(2);
    var gL = ctx.createGain(); gL.gain.value = o.sp * o.gain * 1.8;
    var gR = ctx.createGain(); gR.gain.value = o.sp * o.gain * 1.5;
    dL.connect(gL); gL.connect(merger, 0, 0);
    dR.connect(gR); gR.connect(merger, 0, 1);
    merger.connect(dest);
  }

  /** Convolution reverb send (IR normalised by the browser so wet level is predictable). */
  function connectWet(ctx, srcNode, dest, o) {
    if (o.sp <= 0.0005) return;
    var conv = ctx.createConvolver();
    conv.normalize = true;
    conv.buffer = makeIR(ctx, { t60: Math.min(o.t60, o.maxT60), dark: o.dark, predelay: o.pre, seed: o.seed });
    var wg = ctx.createGain(); wg.gain.value = o.sp * o.gain * 8.0;   // browser-normalised IR is ~-21 dB — make-up here
    srcNode.connect(conv); conv.connect(wg); wg.connect(dest);
  }

  /**
   * Studio tone stage: analog-style soft clip (drive) → 30 Hz rumble HPF →
   * surgical mud dip → presence + air EQ → destination.
   * Glue compression, brickwall limiting and −1.0 dBFS loudness normalisation
   * run afterwards on the rendered float buffer (see finalize()).
   * NOTE: a fresh offline DynamicsCompressorNode in Chromium applies a level-
   * dependent auto-makeup that is still settling for the first ~60 ms, which
   * measurably dulls the transient (measured −3…−10 dB startup droop). Running
   * the compressor on the rendered buffer keeps attack/release behaviour
   * deterministic and identical across Chrome / Safari.
   */
  var MASTER_CTX = typeof WeakMap === 'function' ? new WeakMap() : null;

  function masterChain(ctx, g, o) {
    o = o || {};
    if (MASTER_CTX) MASTER_CTX.set(ctx, o);
    var drive = ctx.createWaveShaper();
    drive.curve = tanhCurve(o.drive != null ? o.drive : 0.5 + g * 2.2, 4096);
    drive.oversample = '2x';

    var hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass'; hpf.frequency.value = o.hpf || 30; hpf.Q.value = 0.707;

    var mud = ctx.createBiquadFilter();
    mud.type = 'peaking'; mud.frequency.value = o.mudF || 310; mud.Q.value = o.mudQ || 0.85;
    mud.gain.value = o.mud != null ? o.mud : -2.6;

    var pres = ctx.createBiquadFilter();
    pres.type = 'peaking'; pres.frequency.value = o.presF || 2400; pres.Q.value = o.presQ || 0.8;
    pres.gain.value = o.pres != null ? o.pres : 0;

    var air = ctx.createBiquadFilter();
    air.type = 'highshelf'; air.frequency.value = o.airF || 6500; air.gain.value = o.air != null ? o.air : 0;

    drive.connect(hpf); hpf.connect(mud); mud.connect(pres); pres.connect(air); air.connect(ctx.destination);
    return { input: drive };
  }

  /* ------------------------------------------------ mastering post (JS DSP) */

  /** Stereo-linked feed-forward glue compressor with soft knee (attack/release in seconds). */
  function glueCompress(L, R, sr, mo) {
    var n = L.length, i;
    var trim = mo.trim != null ? mo.trim : 0.75;
    var thrDb = mo.thresh != null ? mo.thresh : -10;
    var ratio = mo.ratio != null ? mo.ratio : 2.4;
    var knee = mo.knee != null ? mo.knee : 6;
    var atkC = Math.exp(-1 / (sr * Math.max(0.0002, mo.attack != null ? mo.attack : 0.02)));
    var relC = Math.exp(-1 / (sr * Math.max(0.002, mo.release != null ? mo.release : 0.14)));
    var slope = 1 / Math.max(1, ratio) - 1;
    var kHalf = knee / 2;
    var env = 0;
    for (i = 0; i < n; i++) {
      var a = Math.max(Math.abs(L[i]), Math.abs(R[i])) * trim;
      env = a > env ? atkC * env + (1 - atkC) * a : relC * env + (1 - relC) * a;
      var envDb = 20 * Math.log10(env + 1e-12);
      var over = envDb - thrDb;
      var grDb = 0;
      if (over > kHalf) grDb = slope * over;
      else if (knee > 0 && over > -kHalf) grDb = slope * (over + kHalf) * (over + kHalf) / (2 * knee);
      var gr = grDb === 0 ? 1 : Math.pow(10, grDb / 20);
      var gain = gr * trim;
      L[i] *= gain; R[i] *= gain;
    }
  }

  /** Look-ahead brickwall peak limiter: 3 ms look-ahead, 1.2 ms attack smoothing, 60 ms release. */
  function lookaheadLimit(L, R, sr, ceil, gain) {
    var n = L.length, i;
    var look = Math.max(1, Math.round(sr * 0.003));
    var atkC = Math.exp(-1 / (sr * 0.0012));
    var relC = Math.exp(-1 / (sr * 0.06));
    var req = new Float32Array(n), minG = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var p = Math.max(Math.abs(L[i]), Math.abs(R[i])) * gain;
      req[i] = p > ceil ? ceil / p : 1;
    }
    var dq = new Int32Array(n), head = 0, tail = 0;
    for (i = n - 1; i >= 0; i--) {
      while (tail > head && req[dq[tail - 1]] >= req[i]) tail--;
      dq[tail++] = i;
      while (dq[head] > i + look) head++;
      minG[i] = req[dq[head]];
    }
    var g = 1;
    for (i = 0; i < n; i++) {
      var target = minG[i];
      g = target < g ? atkC * g + (1 - atkC) * target : relC * g + (1 - relC) * target;
      var gg = Math.min(g, target + 0.0001) * gain;
      L[i] *= gg; R[i] *= gg;
    }
  }

  function peakOf(L, R) {
    var pk = 0;
    for (var i = 0; i < L.length; i++) {
      var a = Math.abs(L[i]); if (a > pk) pk = a;
      var b = Math.abs(R[i]); if (b > pk) pk = b;
    }
    return pk;
  }
  function scaleTo(L, R, k) { for (var i = 0; i < L.length; i++) { L[i] *= k; R[i] *= k; } }

  /** Loudest 50 ms RMS window — a rough short-term loudness measure. */
  function shortTermRmsDb(L, R, sr) {
    var n = L.length, blk = Math.max(256, Math.round(sr * 0.05)), hop = Math.max(128, blk >> 1);
    var best = 0;
    for (var s = 0; s < n; s += hop) {
      var e = 0, c = 0, end = Math.min(n, s + blk);
      for (var i = s; i < end; i++) { e += L[i] * L[i] + R[i] * R[i]; c += 2; }
      if (c >= blk) { var v = e / c; if (v > best) best = v; }
    }
    return toDb(Math.sqrt(best));
  }

  /**
   * Final mastering pass on the rendered stereo float buffer:
   * glue compressor → peak normalise (−1.0 dBFS) → loudness lift (toward −13 dB
   * short-term RMS, ≤ +5 dB) caught by a look-ahead brickwall limiter → exact
   * ceiling → 2 ms fade-in / 12 ms fade-out.
   */
  function finalize(L, R, sr, mo) {
    var n = L.length, i, j;
    glueCompress(L, R, sr, mo);
    var peak = peakOf(L, R);
    if (peak > 1e-9) scaleTo(L, R, TARGET_PEAK / peak);
    var stDb = shortTermRmsDb(L, R, sr);
    if (stDb > -11.0) {
      // very dense sounds (explosion / growl) sit above the loudness lane — ease them down (≤ 1.8 dB)
      var cutDb = Math.min(1.8, stDb + 11.0);
      if (cutDb > 0.05) scaleTo(L, R, Math.pow(10, -cutDb / 20));
    } else {
      // sparse, punchy sounds get lifted toward −13 dB short-term loudness (≤ +5 dB), limiter catches the peaks
      var liftDb = clamp(-13.0 - stDb, 0, 5.0);
      if (liftDb > 0.05) lookaheadLimit(L, R, sr, TARGET_PEAK, Math.pow(10, liftDb / 20));
    }
    // safety ceiling — only ever scales down
    peak = peakOf(L, R);
    if (peak > TARGET_PEAK) scaleTo(L, R, TARGET_PEAK / peak);
    // click-free edges
    var fIn = Math.min(n, Math.round(sr * 0.002)), fOut = Math.min(n, Math.round(sr * 0.012));
    for (i = 0; i < fIn; i++) { var k1 = i / fIn; L[i] *= k1; R[i] *= k1; }
    for (i = 0; i < fOut; i++) { var k2 = i / fOut; j = n - 1 - i; L[j] *= k2; R[j] *= k2; }
  }

  /* ====================================================== PRESET BUILDERS */

  /* ---------------- 1. HIT (타격) ---------------- */
  function buildHit(o) {
    var ctx = o.ctx, w = o.w, g = o.g, sp = o.sp, pitch = o.pitch, t0 = 0.003;
    var m = masterChain(ctx, g, {
      drive: 0.55 + g * 2.4, mud: -3.2, mudF: 330, pres: 2.4, presF: 2300, air: 3.0, airF: 6500,
      thresh: -10, knee: 6, ratio: 2.4, attack: 0.02, release: 0.12, trim: 0.75
    });
    var bus = ctx.createGain(); bus.gain.value = 1; bus.connect(m.input);

    // input voice
    var s = ctx.createBufferSource(); s.buffer = o.srcBuf; s.playbackRate.value = pitch;
    var sg = ctx.createGain();
    sg.gain.setValueAtTime(0, t0);
    sg.gain.linearRampToValueAtTime(0.95, t0 + 0.002);
    sg.gain.setTargetAtTime(0.28, t0 + 0.016, 0.065);
    sg.gain.setTargetAtTime(0.0001, t0 + Math.max(0.06, o.durCap * 0.72), 0.04);
    s.connect(sg); sg.connect(bus);
    s.start(t0); s.stop(t0 + o.durCap + 0.08);

    // transient snap (high-pass, fast decay)
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = clamp(1350 * Math.pow(pitch, 0.3), 400, 8000); hp.Q.value = 0.7;
    var snap = ctx.createGain();
    snap.gain.setValueAtTime(0.0001, t0); snap.gain.linearRampToValueAtTime(1.35, t0 + 0.001); snap.gain.setTargetAtTime(0.0001, t0 + 0.006, 0.017);
    sg.connect(hp); hp.connect(snap); snap.connect(bus);

    // resonant mid punch
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = clamp(430 * Math.pow(pitch, 0.5), 140, 3200); bp.Q.value = 2.6;
    var punch = ctx.createGain();
    punch.gain.setValueAtTime(0.0001, t0); punch.gain.linearRampToValueAtTime(0.55 + 0.5 * g, t0 + 0.002); punch.gain.setTargetAtTime(0.0001, t0 + 0.012, 0.05 + 0.05 * w);
    sg.connect(bp); bp.connect(punch); punch.connect(bus);

    // sub-bass body (weight)
    subLayer(ctx, bus, {
      start: t0, f0: clamp(190 * Math.pow(pitch, 0.6), 60, 520), f1: clamp(50 * Math.pow(pitch, 0.25), 32, 105),
      amp: 0.1 + w * 0.85, attack: 0.004, decay: 0.11 + 0.12 * w
    });

    // noise click transient
    var ns = ctx.createBufferSource(); ns.buffer = makeNoiseBuffer(ctx, 0.06, 'white', o.seed * 31 + 7);
    var nhp = ctx.createBiquadFilter(); nhp.type = 'highpass'; nhp.frequency.value = 1500;
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t0); ng.gain.linearRampToValueAtTime(0.22 + g * 0.5, t0 + 0.001); ng.gain.setTargetAtTime(0.0001, t0 + 0.003, 0.009);
    ns.connect(nhp); nhp.connect(ng); ng.connect(bus); ns.start(t0);

    connectSlap(ctx, bus, m.input, { sp: sp, tL: 0.048, tR: 0.074, fb: 0.16 + sp * 0.22, tone: 3200, gain: 0.5 });
    connectWet(ctx, bus, m.input, { sp: sp, t60: 0.5 + sp * 0.8, dark: 0.42, pre: 0.008, seed: o.seed + 11, gain: 0.62, maxT60: o.maxT60 });
  }

  /* ---------------- 2. LASER (레이저) ---------------- */
  function buildLaser(o) {
    var ctx = o.ctx, w = o.w, g = o.g, sp = o.sp, pitch = o.pitch, t0 = 0.004, rampT = o.rampT;
    var m = masterChain(ctx, g, {
      drive: 0.5 + g * 2.2, mud: -2.2, mudF: 320, pres: 3.2, presF: 3000, air: 3.5, airF: 7000,
      thresh: -11, knee: 6, ratio: 2.2, attack: 0.01, release: 0.14, trim: 0.7
    });
    var bus = ctx.createGain(); bus.gain.value = 1; bus.connect(m.input);

    // input chirp: downward playbackRate sweep through resonant bandpass
    var s = ctx.createBufferSource(); s.buffer = o.srcBuf;
    var r0 = clamp(2.2 * pitch, 0.25, 5.5), r1 = clamp(0.42 * pitch, 0.12, 2.2);
    s.playbackRate.setValueAtTime(r0, t0);
    s.playbackRate.exponentialRampToValueAtTime(r1, t0 + rampT);
    var sbp = ctx.createBiquadFilter(); sbp.type = 'bandpass'; sbp.Q.value = 1.7;
    sbp.frequency.setValueAtTime(clamp(2600 * Math.pow(pitch, 0.5), 600, 9000), t0);
    sbp.frequency.exponentialRampToValueAtTime(clamp(480 * Math.pow(pitch, 0.5), 160, 2400), t0 + rampT + 0.05);
    var sg = ctx.createGain();
    sg.gain.setValueAtTime(0, t0); sg.gain.linearRampToValueAtTime(0.78, t0 + 0.004);
    sg.gain.setTargetAtTime(0.0001, t0 + rampT, 0.085);
    s.connect(sbp); sbp.connect(sg); sg.connect(bus);
    s.start(t0); s.stop(t0 + rampT + 0.42);

    // synth chirp oscillator → resonant sweep
    var chirp = ctx.createOscillator(); chirp.type = 'sawtooth';
    chirp.frequency.setValueAtTime(clamp(2600 * Math.pow(pitch, 0.8), 320, 9000), t0);
    chirp.frequency.exponentialRampToValueAtTime(clamp(150 * Math.pow(pitch, 0.5), 70, 700), t0 + rampT + 0.06);
    var cbp = ctx.createBiquadFilter(); cbp.type = 'bandpass'; cbp.Q.value = 4.2;
    cbp.frequency.setValueAtTime(clamp(2600 * Math.pow(pitch, 0.8), 800, 9800), t0);
    cbp.frequency.exponentialRampToValueAtTime(clamp(230 * Math.pow(pitch, 0.5), 120, 1400), t0 + rampT + 0.08);
    var cg = ctx.createGain();
    cg.gain.setValueAtTime(0, t0); cg.gain.linearRampToValueAtTime(0.36 + 0.1 * w, t0 + 0.004);
    cg.gain.setTargetAtTime(0.0001, t0 + rampT + 0.02, 0.07);
    chirp.connect(cbp); cbp.connect(cg);

    // ring-mod harmonic shimmer
    var ring = ctx.createGain(); ring.gain.value = 0;
    var car = ctx.createOscillator(); car.type = 'sine';
    car.frequency.setValueAtTime(clamp(1180 * Math.pow(pitch, 0.6), 200, 6000), t0);
    car.frequency.exponentialRampToValueAtTime(clamp(520 * Math.pow(pitch, 0.6), 120, 4000), t0 + rampT + 0.08);
    var depth = ctx.createGain(); depth.gain.value = 0.3 + g * 0.65;
    car.connect(depth); depth.connect(ring.gain);
    cg.connect(ring);
    var ringMix = ctx.createGain(); ringMix.gain.value = 0.85; ring.connect(ringMix); ringMix.connect(bus);
    var cleanMix = ctx.createGain(); cleanMix.gain.value = 0.6; cg.connect(cleanMix); cleanMix.connect(bus);
    chirp.start(t0); chirp.stop(t0 + rampT + 0.3); car.start(t0); car.stop(t0 + rampT + 0.3);

    subLayer(ctx, bus, {
      start: t0, f0: clamp(120 * Math.pow(pitch, 0.4), 50, 300), f1: clamp(46 * Math.pow(pitch, 0.2), 30, 90),
      amp: 0.05 + w * 0.38, attack: 0.005, decay: 0.17
    });

    connectSlap(ctx, bus, m.input, { sp: sp, tL: 0.064, tR: 0.108, fb: 0.2 + sp * 0.28, tone: 3200, gain: 0.5 });
    connectWet(ctx, bus, m.input, { sp: sp, t60: 0.42 + sp * 1.0, dark: 0.3, pre: 0.01, seed: o.seed + 13, gain: 0.55, maxT60: o.maxT60 });
  }

  /* ---------------- 3. COIN (획득) ---------------- */
  function buildCoin(o) {
    var ctx = o.ctx, w = o.w, g = o.g, sp = o.sp, pitch = o.pitch, t0 = 0.004, durCap = o.durCap;
    var m = masterChain(ctx, g, {
      drive: 0.4 + g * 1.8, mud: -2.6, mudF: 340, pres: 2.2, presF: 3600, air: 5.0, airF: 6000,
      thresh: -10, knee: 6, ratio: 2.2, attack: 0.015, release: 0.18, trim: 0.75
    });
    var bus = ctx.createGain(); bus.gain.value = 1; bus.connect(m.input);

    // source body
    var s = ctx.createBufferSource(); s.buffer = o.srcBuf; s.playbackRate.value = pitch;
    var shp = ctx.createBiquadFilter(); shp.type = 'highpass'; shp.frequency.value = clamp(300 * pitch, 120, 1500);
    var sg = ctx.createGain();
    sg.gain.setValueAtTime(0, t0); sg.gain.linearRampToValueAtTime(0.42, t0 + 0.003);
    sg.gain.setTargetAtTime(0.16, t0 + 0.05, 0.11);
    sg.gain.setTargetAtTime(0.0001, t0 + durCap * 0.72, 0.05);
    s.connect(shp); shp.connect(sg); sg.connect(bus);
    s.start(t0); s.stop(t0 + durCap + 0.1);

    // octave shimmer
    var sh = ctx.createBufferSource(); sh.buffer = o.srcBuf; sh.playbackRate.value = clamp(pitch * 2, 0.1, 4);
    var shhp = ctx.createBiquadFilter(); shhp.type = 'highpass'; shhp.frequency.value = 1800;
    var shg = ctx.createGain();
    shg.gain.setValueAtTime(0, t0); shg.gain.linearRampToValueAtTime(0.1, t0 + 0.002); shg.gain.setTargetAtTime(0.0001, t0 + 0.014, 0.035);
    sh.connect(shhp); shhp.connect(shg); shg.connect(bus);
    sh.start(t0); sh.stop(t0 + 0.3);

    // pitch-quantized chime arpeggio (root → fifth)
    var root = clamp(1318.5 * pitch, 480, 4200);
    var notes = [{ f: root, at: t0, amp: 0.54 }, { f: root * 1.4983, at: t0 + 0.058, amp: 0.5 }];
    var parts = [{ r: 1, a: 1, d: 0.24 }, { r: 2.0, a: 0.4, d: 0.17 }, { r: 3.0, a: 0.18, d: 0.1 }, { r: 4.2, a: 0.08, d: 0.06 }];
    for (var ni = 0; ni < notes.length; ni++) {
      for (var pi = 0; pi < parts.length; pi++) {
        var n = notes[ni], p = parts[pi];
        var f = n.f * p.r; if (f > 16000) continue;
        var osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = f;
        var og = ctx.createGain();
        var tau = Math.max(0.012, p.d * 0.42 * (1 + sp * 0.5));
        og.gain.setValueAtTime(0, n.at);
        og.gain.linearRampToValueAtTime(n.amp * p.a, n.at + 0.0015);
        og.gain.setTargetAtTime(0.0001, n.at + 0.0015, tau);
        osc.connect(og); og.connect(bus);
        osc.start(n.at); osc.stop(n.at + 0.03 + tau * 5.5);
      }
    }

    subLayer(ctx, bus, {
      start: t0, f0: clamp(170 * Math.pow(pitch, 0.5), 80, 420), f1: clamp(72 * Math.pow(pitch, 0.25), 42, 160),
      amp: 0.03 + w * 0.14, attack: 0.004, decay: 0.15
    });

    connectWet(ctx, bus, m.input, { sp: sp, t60: 0.5 + sp * 1.2, dark: 0.16, pre: 0.008, seed: o.seed + 17, gain: 0.5, maxT60: o.maxT60 });
  }

  /* ---------------- 4. BOOM (폭발) ---------------- */
  function buildBoom(o) {
    var ctx = o.ctx, w = o.w, g = o.g, sp = o.sp, pitch = o.pitch, t0 = 0.004, durCap = o.durCap;
    var m = masterChain(ctx, g, {
      drive: 0.9 + g * 3.0, mud: -3.0, mudF: 290, mudQ: 0.8, pres: 1.6, presF: 1800, air: 1.4, airF: 5500,
      thresh: -9, knee: 5, ratio: 2.8, attack: 0.03, release: 0.25, trim: 0.6
    });
    var bus = ctx.createGain(); bus.gain.value = 1; bus.connect(m.input);

    // 1) pitched-down growl input into drive
    var s = ctx.createBufferSource(); s.buffer = o.srcBuf; s.playbackRate.value = clamp(pitch * 0.55, 0.08, 3);
    var gd = ctx.createWaveShaper(); gd.curve = tanhCurve(2.2 + g * 5, 2048); gd.oversample = '2x';
    var glp = ctx.createBiquadFilter(); glp.type = 'lowpass'; glp.frequency.value = 1500; glp.Q.value = 0.8;
    var sg = ctx.createGain();
    sg.gain.setValueAtTime(0, t0); sg.gain.linearRampToValueAtTime(0.95, t0 + 0.004);
    sg.gain.setTargetAtTime(0.3, t0 + 0.1, 0.32);
    sg.gain.setTargetAtTime(0.0001, t0 + durCap * 0.8, 0.12);
    s.connect(gd); gd.connect(glp); glp.connect(sg); sg.connect(bus);
    s.start(t0); s.stop(t0 + durCap + 0.1);

    // 2) pink noise roar with sweeping lowpass
    var ns = ctx.createBufferSource(); ns.buffer = makeNoiseBuffer(ctx, 1.6, 'pink', o.seed * 53 + 3);
    var nlp = ctx.createBiquadFilter(); nlp.type = 'lowpass'; nlp.Q.value = 1.3;
    nlp.frequency.setValueAtTime(clamp(5200 * Math.pow(pitch, 0.4), 800, 9500), t0);
    nlp.frequency.exponentialRampToValueAtTime(110, t0 + 0.28 + 0.34 * w + 0.15 * sp);
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0, t0); ng.gain.linearRampToValueAtTime(1.0, t0 + 0.006);
    ng.gain.setTargetAtTime(0.0001, t0 + 0.07, 0.15 + 0.2 * w + 0.14 * sp);
    ns.connect(nlp); nlp.connect(ng); ng.connect(bus); ns.start(t0);

    // 3) crack transient
    var cs = ctx.createBufferSource(); cs.buffer = makeNoiseBuffer(ctx, 0.08, 'white', o.seed * 67 + 9);
    var chp = ctx.createBiquadFilter(); chp.type = 'highpass'; chp.frequency.value = clamp(1100 * Math.pow(pitch, 0.3), 500, 7000);
    var cg2 = ctx.createGain();
    cg2.gain.setValueAtTime(0.0001, t0); cg2.gain.linearRampToValueAtTime(0.55 + g * 0.45, t0 + 0.001); cg2.gain.setTargetAtTime(0.0001, t0 + 0.005, 0.015);
    cs.connect(chp); chp.connect(cg2); cg2.connect(bus); cs.start(t0);

    // 4) sub rumble (sine + brown noise)
    subLayer(ctx, bus, {
      start: t0, f0: clamp(90 * Math.pow(pitch, 0.25), 42, 200), f1: clamp(28 * Math.pow(pitch, 0.15), 22, 70),
      amp: 0.2 + w * 0.9, attack: 0.006, decay: 0.5 + w * 0.5 + sp * 0.25
    });
    if (w > 0.01) {
      var bs = ctx.createBufferSource(); bs.buffer = makeNoiseBuffer(ctx, 1.2, 'brown', o.seed * 71 + 1);
      var blp = ctx.createBiquadFilter(); blp.type = 'lowpass'; blp.frequency.value = 92; blp.Q.value = 0.7;
      var bg = ctx.createGain();
      bg.gain.setValueAtTime(0, t0); bg.gain.linearRampToValueAtTime(w * 0.85, t0 + 0.02); bg.gain.setTargetAtTime(0.0001, t0 + 0.12, 0.3 + 0.3 * w);
      bs.connect(blp); blp.connect(bg); bg.connect(bus); bs.start(t0);
    }

    connectWet(ctx, bus, m.input, { sp: sp, t60: 1.0 + sp * 1.8, dark: 0.72, pre: 0.022, seed: o.seed + 21, gain: 0.6, maxT60: o.maxT60 });
  }

  /* ---------------- 5. UI (CLICK) ---------------- */
  function buildUI(o) {
    var ctx = o.ctx, w = o.w, g = o.g, sp = o.sp, pitch = o.pitch, t0 = 0.002;
    var m = masterChain(ctx, g, {
      drive: 0.5 + g * 2.2, mud: -2.0, mudF: 360, pres: 2.6, presF: 3200, air: 4.5, airF: 7500,
      thresh: -10, knee: 6, ratio: 2.4, attack: 0.005, release: 0.06, trim: 0.7
    });
    var bus = ctx.createGain(); bus.gain.value = 1; bus.connect(m.input);

    // micro-trimmed input transient (first ~75 ms)
    var n = Math.min(o.srcBuf.length, Math.floor(0.075 * SR));
    var tb = ctx.createBuffer(1, n, SR); tb.getChannelData(0).set(o.srcBuf.getChannelData(0).subarray(0, n));
    var s = ctx.createBufferSource(); s.buffer = tb; s.playbackRate.value = pitch;
    var pre = ctx.createWaveShaper(); pre.curve = tanhCurve(3 + g * 5, 1024); pre.oversample = '2x';
    var hp1 = ctx.createBiquadFilter(); hp1.type = 'highpass'; hp1.frequency.value = clamp(850 * Math.pow(pitch, 0.4), 280, 5200); hp1.Q.value = 0.9;
    var hp2 = ctx.createBiquadFilter(); hp2.type = 'highpass'; hp2.frequency.value = clamp(1250 * Math.pow(pitch, 0.4), 420, 6500); hp2.Q.value = 0.7;
    var sg = ctx.createGain();
    sg.gain.setValueAtTime(0, t0); sg.gain.linearRampToValueAtTime(1.0, t0 + 0.0008); sg.gain.setTargetAtTime(0.0001, t0 + 0.005, 0.016 + 0.02 * w);
    s.connect(pre); pre.connect(hp1); hp1.connect(hp2); hp2.connect(sg); sg.connect(bus);
    s.start(t0); s.stop(t0 + 0.3);

    // tuned glass + woody ping
    var p1 = ctx.createOscillator(); p1.type = 'sine'; p1.frequency.value = clamp(2380 * pitch, 900, 7200);
    var p1g = ctx.createGain();
    p1g.gain.setValueAtTime(0, t0); p1g.gain.linearRampToValueAtTime(0.34 + w * 0.12, t0 + 0.0008); p1g.gain.setTargetAtTime(0.0001, t0 + 0.002, 0.026 + 0.008 * w);
    p1.connect(p1g); p1g.connect(bus); p1.start(t0); p1.stop(t0 + 0.35);

    var p2 = ctx.createOscillator(); p2.type = 'triangle'; p2.frequency.value = clamp(1180 * pitch, 420, 4200);
    var p2g = ctx.createGain();
    p2g.gain.setValueAtTime(0, t0); p2g.gain.linearRampToValueAtTime(0.3 + w * 0.22, t0 + 0.0008); p2g.gain.setTargetAtTime(0.0001, t0 + 0.002, 0.032 + 0.012 * w);
    p2.connect(p2g); p2g.connect(bus); p2.start(t0); p2.stop(t0 + 0.4);

    // woody knock noise
    var ns = ctx.createBufferSource(); ns.buffer = makeNoiseBuffer(ctx, 0.05, 'white', o.seed * 41 + 5);
    var nbp = ctx.createBiquadFilter(); nbp.type = 'bandpass'; nbp.frequency.value = clamp(480 * Math.pow(pitch, 0.5), 180, 2000); nbp.Q.value = 5;
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t0); ng.gain.linearRampToValueAtTime(0.12 + w * 0.36, t0 + 0.0008); ng.gain.setTargetAtTime(0.0001, t0 + 0.002, 0.01);
    ns.connect(nbp); nbp.connect(ng); ng.connect(bus); ns.start(t0);

    subLayer(ctx, bus, {
      start: t0, f0: clamp(170 * Math.pow(pitch, 0.5), 60, 420), f1: clamp(70 * Math.pow(pitch, 0.25), 35, 150),
      amp: 0.03 + w * 0.2, attack: 0.002, decay: 0.06
    });

    connectWet(ctx, bus, m.input, { sp: sp, t60: 0.2 + sp * 0.55, dark: 0.35, pre: 0.004, seed: o.seed + 23, gain: 0.5, maxT60: o.maxT60 });
  }

  /* ---------------- 6. MONSTER (괴물) ---------------- */
  function buildMonster(o) {
    var ctx = o.ctx, w = o.w, g = o.g, sp = o.sp, pitch = o.pitch, t0 = 0.005, durCap = o.durCap;
    var m = masterChain(ctx, g, {
      drive: 0.9 + g * 2.8, mud: -2.8, mudF: 300, mudQ: 0.9, pres: 1.8, presF: 1500, air: 2.0, airF: 6000,
      thresh: -10, knee: 6, ratio: 2.4, attack: 0.02, release: 0.18, trim: 0.7
    });
    var bus = ctx.createGain(); bus.gain.value = 1; bus.connect(m.input);

    // source with slow pitch wobble + delay-line vibrato
    var s = ctx.createBufferSource(); s.buffer = o.srcBuf; s.playbackRate.value = pitch;
    var wob = ctx.createOscillator(); wob.type = 'sine'; wob.frequency.value = 4.4 + (o.seed % 7) * 0.12;
    var wobG = ctx.createGain(); wobG.gain.value = pitch * 0.035;
    wob.connect(wobG); wobG.connect(s.playbackRate); wob.start(t0); wob.stop(t0 + durCap + 0.2);

    var vib = ctx.createDelay(0.05); vib.delayTime.value = 0.009;
    var lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 5.3 + (o.seed % 5) * 0.09;
    var lfoG = ctx.createGain(); lfoG.gain.value = 0.0032;
    lfo.connect(lfoG); lfoG.connect(vib.delayTime); lfo.start(t0); lfo.stop(t0 + durCap + 0.2);
    s.connect(vib); s.start(t0); s.stop(t0 + durCap + 0.1);

    // ring modulator (metallic throat crunch)
    var ringG = ctx.createGain(); ringG.gain.value = 0.55;
    var car = ctx.createOscillator(); car.type = 'sine'; car.frequency.value = clamp(74 * Math.pow(pitch, 0.5), 28, 260);
    var depth = ctx.createGain(); depth.gain.value = 0.45 + g * 0.55;
    car.connect(depth); depth.connect(ringG.gain);
    vib.connect(ringG); car.start(t0); car.stop(t0 + durCap + 0.2);

    // body envelope
    var env = ctx.createGain();
    env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(0.9, t0 + 0.012);
    env.gain.setTargetAtTime(0.6, t0 + 0.08, 0.22);
    env.gain.setTargetAtTime(0.0001, t0 + durCap * 0.9, 0.06);
    ringG.connect(env);

    // bitcrush texture + drive
    var crush = ctx.createWaveShaper(); crush.curve = crushCurve(Math.max(10, Math.round(56 - g * 44))); crush.oversample = 'none';
    var drv = ctx.createWaveShaper(); drv.curve = tanhCurve(1.4 + g * 3.5, 2048); drv.oversample = '2x';
    env.connect(crush); crush.connect(drv);

    // formant bandpass bank with LFO sweeps + dry body
    var dryG = ctx.createGain(); dryG.gain.value = 0.32; drv.connect(dryG); dryG.connect(bus);
    var forms = [
      { c: 340, sweep: 250, lf: 3.1, q: 5.5, g: 1.0 },
      { c: 900, sweep: 400, lf: 4.3, q: 6.5, g: 0.72 },
      { c: 2250, sweep: 360, lf: 2.3, q: 8, g: 0.42 }
    ];
    for (var i = 0; i < forms.length; i++) {
      var f = forms[i];
      var base = clamp(f.c * Math.pow(pitch, 0.35), 160, 4500);
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = base; bp.Q.value = f.q;
      var fg = ctx.createGain(); fg.gain.value = f.g;
      var fl = ctx.createOscillator(); fl.type = 'sine'; fl.frequency.value = f.lf;
      var flg = ctx.createGain(); flg.gain.value = Math.min(f.sweep, base * 0.7);
      fl.connect(flg); flg.connect(bp.frequency); fl.start(t0); fl.stop(t0 + durCap + 0.25);
      drv.connect(bp); bp.connect(fg); fg.connect(bus);
    }

    // dark sub growl (weight)
    subLayer(ctx, bus, {
      start: t0, f0: clamp(95 * Math.pow(pitch, 0.3), 45, 220), f1: clamp(42 * Math.pow(pitch, 0.2), 25, 95),
      amp: 0.1 + w * 0.55, attack: 0.012, decay: Math.min(durCap + 0.25, 0.9)
    });

    connectSlap(ctx, bus, m.input, { sp: sp, tL: 0.118, tR: 0.176, fb: 0.3 + sp * 0.25, tone: 1400, gain: 0.5 });
    connectWet(ctx, bus, m.input, { sp: sp, t60: 0.75 + sp * 1.6, dark: 0.7, pre: 0.018, seed: o.seed + 27, gain: 0.6, maxT60: o.maxT60 });
  }

  var BUILDERS = { hit: buildHit, laser: buildLaser, coin: buildCoin, boom: buildBoom, ui: buildUI, monster: buildMonster };

  /* =========================================================== RENDER API */

  function sanitizeInput(data) {
    var n = data.length;
    var out = new Float32Array(n);
    var mean = 0, i;
    for (i = 0; i < n; i++) { var v = data[i]; if (!isFinite(v)) v = 0; out[i] = v; mean += v; }
    mean /= Math.max(1, n);
    var peak = 0;
    for (i = 0; i < n; i++) { out[i] -= mean; var a = Math.abs(out[i]); if (a > peak) peak = a; }
    if (peak < 1e-5) return { data: out, peak: 0 };
    var k = 0.85 / peak;
    for (i = 0; i < n; i++) out[i] *= k;   // consistent loudness into the chain
    return { data: out, peak: 0.85 };
  }

  async function resampleTo44100(data, inSr) {
    if (inSr === SR) return data;
    var OAC = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    var len = Math.max(1, Math.ceil(data.length * SR / inSr));
    var oc = new OAC(1, len, SR);
    var b = oc.createBuffer(1, data.length, inSr);
    b.getChannelData(0).set(data);
    var s = oc.createBufferSource(); s.buffer = b; s.connect(oc.destination); s.start();
    var r = await oc.startRendering();
    return r.getChannelData(0).slice();
  }

  /** Strip leading/trailing silence (2 ms envelope, relative threshold). Returns null if too short. */
  function trimSilence(data, sr, opts) {
    opts = opts || {};
    sr = sr || SR;
    var preMs = opts.pre == null ? 14 : opts.pre, postMs = opts.post == null ? 85 : opts.post, rel = opts.rel == null ? 0.035 : opts.rel;
    var hop = Math.max(1, Math.round(sr * 0.002));
    var env = [];
    var i, j, m, a;
    for (i = 0; i < data.length; i += hop) {
      m = 0;
      var end = Math.min(data.length, i + hop);
      for (j = i; j < end; j++) { a = Math.abs(data[j]); if (a > m) m = a; }
      env.push(m);
    }
    var peak = 0;
    for (i = 0; i < env.length; i++) if (env[i] > peak) peak = env[i];
    if (peak < 1e-4) return null;
    var thr = peak * rel;
    var first = 0; while (first < env.length && env[first] < thr) first++;
    var last = env.length - 1; while (last > first && env[last] < thr) last--;
    var start = Math.max(0, first * hop - Math.round(preMs * sr / 1000));
    var stop = Math.min(data.length, (last + 1) * hop + Math.round(postMs * sr / 1000));
    if (stop - start < sr * 0.03) return null;
    var out = data.slice(start, stop);
    var fIn = Math.min(out.length, Math.round(sr * 0.003)), fOut = Math.min(out.length, Math.round(sr * 0.01));
    for (i = 0; i < fIn; i++) out[i] *= i / fIn;
    for (i = 0; i < fOut; i++) out[out.length - 1 - i] *= i / fOut;
    return out;
  }

  /**
   * render({ data, sampleRate, preset, size, weight, grit, space, variant, reverse })
   *   variant = { pitch: semitones, grit: %, space: %, seed: int }
   * returns { preset, channels:[L,R], sampleRate, frames, duration, peak, rms, peakDb, rmsDb }
   */
  async function render(opts) {
    var preset = BUILDERS[opts.preset] ? opts.preset : 'hit';
    var inSr = opts.sampleRate || SR;
    var src = opts.data;
    if (!src || !src.length) throw new Error('empty input');
    if (inSr !== SR) src = await resampleTo44100(src, inSr);
    var maxIn = Math.floor(4.0 * SR);
    if (src.length > maxIn) src = src.slice(0, maxIn);
    var san = sanitizeInput(src);
    if (san.peak === 0) throw new Error('silent input');
    src = san.data;

    var v = opts.variant || null;
    var rnd = mulberry32(v ? ((v.seed | 0) || 1) : 1);
    var micro = rnd() * 2 - 1; // ±0.4 % organic pitch drift, deterministic per seed

    var size = opts.size == null ? 0 : opts.size;
    var weight = opts.weight == null ? 40 : opts.weight;
    var grit = opts.grit == null ? 30 : opts.grit;
    var space = opts.space == null ? 25 : opts.space;

    var semi = clamp(size + (v ? (v.pitch || 0) : 0), -30, 30);
    var pitch = semisToRate(semi) * (1 + micro * 0.004);
    var w = clamp(weight, 0, 100) / 100;
    var g = clamp((grit + (v ? (v.grit || 0) : 0)) / 100, 0, 1);
    var sp = clamp((space + (v ? (v.space || 0) : 0)) / 100, 0, 1);
    var seed = v ? ((v.seed | 0) || 1) : 1;

    var srcDur = src.length / SR;
    var durCap, total, rampT = 0.1;
    if (preset === 'hit') { durCap = srcDur / pitch; total = durCap + 0.28 + sp * 1.45 + w * 0.2; }
    else if (preset === 'laser') { rampT = clamp(srcDur * 0.5 / pitch, 0.07, 0.32); durCap = rampT + 0.34; total = durCap + 0.30 + sp * 1.4; }
    else if (preset === 'coin') { durCap = Math.min(srcDur / pitch, 0.9); total = durCap + 0.5 + sp * 1.5; }
    else if (preset === 'boom') { durCap = srcDur / pitch; total = durCap + 0.65 + sp * 1.9 + w * 0.3; }
    else if (preset === 'ui') { durCap = Math.min(srcDur / pitch, 0.26); total = durCap + 0.06 + sp * 0.55; }
    else { durCap = Math.min(srcDur / pitch, 2.2); total = durCap + 0.45 + sp * 1.5; }
    total = clamp(total, 0.15, 6.0);
    var frames = Math.ceil(total * SR);
    var maxT60 = Math.max(0.12, (total - durCap - 0.03) / 1.05);

    var OAC = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    var ctx = new OAC(2, frames, SR);
    var srcBuf = ctx.createBuffer(1, src.length, SR);
    srcBuf.getChannelData(0).set(src);
    var o = {
      ctx: ctx, srcBuf: srcBuf, srcDur: srcDur, pitch: pitch, semi: semi, w: w, g: g, sp: sp, seed: seed,
      frames: frames, total: total, durCap: durCap, rampT: rampT, maxT60: maxT60
    };
    BUILDERS[preset](o);

    var rendered = await ctx.startRendering();
    var n = rendered.length;
    var L = rendered.getChannelData(0).slice();
    var R = rendered.getChannelData(1).slice();
    var i;
    var mo = (MASTER_CTX && MASTER_CTX.get(ctx)) || {};

    if (opts.reverse) { L.reverse(); R.reverse(); }

    // tiny DC guard
    var mL = 0, mR = 0;
    for (i = 0; i < n; i++) { if (!isFinite(L[i])) L[i] = 0; if (!isFinite(R[i])) R[i] = 0; mL += L[i]; mR += R[i]; }
    mL /= n; mR /= n;
    if (Math.abs(mL) > 1e-5 || Math.abs(mR) > 1e-5) { for (i = 0; i < n; i++) { L[i] -= mL; R[i] -= mR; } }

    // glue compressor → −1.0 dBFS normalise → limiter lift → fades
    finalize(L, R, SR, mo);

    var peak = peakOf(L, R);
    var sumSq = 0;
    for (i = 0; i < n; i++) sumSq += L[i] * L[i] + R[i] * R[i];
    var rms = Math.sqrt(sumSq / (2 * n));

    return {
      preset: preset,
      channels: [L, R],
      sampleRate: SR,
      frames: n,
      duration: n / SR,
      peak: peak,
      rms: rms,
      peakDb: toDb(peak),
      rmsDb: toDb(rms)
    };
  }

  /* --------------------------------------------------- 16-bit PCM WAV file */
  function encodeWav(channels, sampleRate) {
    var numCh = channels.length, n = channels[0].length;
    var dataBytes = n * numCh * 2;
    var bytes = new Uint8Array(44 + dataBytes);
    var dv = new DataView(bytes.buffer);
    var writeStr = function (off, s) { for (var i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF'); dv.setUint32(4, 36 + dataBytes, true); writeStr(8, 'WAVE');
    writeStr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, numCh, true);
    dv.setUint32(24, sampleRate, true); dv.setUint32(28, sampleRate * numCh * 2, true);
    dv.setUint16(32, numCh * 2, true); dv.setUint16(34, 16, true);
    writeStr(36, 'data'); dv.setUint32(40, dataBytes, true);
    var off = 44;
    for (var i = 0; i < n; i++) {
      for (var c = 0; c < numCh; c++) {
        var s = channels[c][i];
        s = s < -1 ? -1 : s > 1 ? 1 : s;
        dv.setInt16(off, Math.round(s * 32767), true);
        off += 2;
      }
    }
    return bytes;
  }

  /* ================================================ STARTER FOLEY SAMPLES
   * Four procedurally synthesized "mouth sound" test inputs (44.1 kHz mono).
   * Deterministic, no assets — instant 1-tap test without a microphone.
   */
  function normalizeF32(arr, target) {
    var mx = 0, i;
    for (i = 0; i < arr.length; i++) { var a = Math.abs(arr[i]); if (a > mx) mx = a; }
    if (mx < 1e-9) return arr;
    var k = target / mx;
    for (i = 0; i < arr.length; i++) arr[i] *= k;
    return arr;
  }

  function synthThump() { // "퍽!" — damped mouth thump with lip-burst transient
    var dur = 0.36, n = Math.floor(dur * SR), out = new Float32Array(n), rnd = mulberry32(101), prev = 0;
    for (var i = 0; i < n; i++) {
      var t = i / SR;
      var tau = 0.024, fEnd = 58, fStart = 178;
      var ph = 2 * Math.PI * (fEnd * t + (fStart - fEnd) * tau * (1 - Math.exp(-t / tau)));
      var env = (1 - Math.exp(-t / 0.0016)) * Math.exp(-t / 0.062);
      var s = Math.sin(ph) * env;
      s += 0.36 * Math.sin(2 * ph + 0.3) * Math.exp(-t / 0.03) * (1 - Math.exp(-t / 0.001));
      // lip burst "p"
      var w = rnd() * 2 - 1, hp = w - prev; prev = w;
      s += 0.5 * hp * Math.exp(-t / 0.008) * (t < 0.06 ? 1 : 0);
      out[i] = s;
    }
    return normalizeF32(out, 0.82); // 퍽!
  }

  function synthVoxSweep() { // "삐용~" — mouth/vocal saw sweep with formants
    var dur = 0.84, n = Math.floor(dur * SR), out = new Float32Array(n), rnd = mulberry32(202);
    var phase = 0;
    var fw = function (f) {
      var g1 = Math.exp(-0.5 * Math.pow((f - 640) / 170, 2));
      var g2 = Math.exp(-0.5 * Math.pow((f - 1190) / 230, 2));
      var g3 = Math.exp(-0.5 * Math.pow((f - 2550) / 420, 2));
      return 0.12 + 1.0 * g1 + 0.5 * g2 + 0.22 * g3;
    };
    for (var i = 0; i < n; i++) {
      var t = i / SR, u = t / dur;
      var contour = Math.pow(Math.sin(Math.PI * Math.min(u / 0.84, 1)), 1.15);
      var f = 300 + 620 * contour;
      f *= 1 + 0.013 * Math.sin(2 * Math.PI * 6.2 * t) * Math.min(1, t / 0.12);
      phase += 2 * Math.PI * f / SR;
      var s = 0;
      for (var k = 1; k <= 10; k++) {
        var fk = f * k; if (fk > 7000) break;
        s += (1 / Math.pow(k, 1.05)) * fw(fk) * Math.sin(k * phase + k * 0.4);
      }
      var env = Math.min(1, t / 0.03) * (1 - Math.pow(clamp((t - (dur - 0.1)) / 0.1, 0, 1), 2)) * (0.78 + 0.22 * Math.exp(-t / 0.4));
      s += (rnd() * 2 - 1) * 0.03;
      out[i] = s * env;
    }
    return normalizeF32(out, 0.78); // 삐용~
  }

  function synthTing() { // "띵!" — metallic inharmonic tap
    var dur = 0.68, n = Math.floor(dur * SR), out = new Float32Array(n), rnd = mulberry32(303);
    var f0 = 1318;
    var parts = [
      { r: 1, a: 1.0, d: 0.24 }, { r: 2.76, a: 0.5, d: 0.14 }, { r: 5.40, a: 0.32, d: 0.09 },
      { r: 8.93, a: 0.18, d: 0.05 }, { r: 12.1, a: 0.09, d: 0.03 }
    ];
    for (var i = 0; i < n; i++) {
      var t = i / SR, s = 0;
      for (var p = 0; p < parts.length; p++) {
        var q = parts[p], f = f0 * q.r;
        if (f > 15000) continue;
        var beat = 0.5 + 0.5 * Math.cos(2 * Math.PI * (0.9 + p * 0.55) * t);
        s += q.a * Math.exp(-t / q.d) * Math.sin(2 * Math.PI * f * t + p) * (0.55 + 0.45 * beat);
      }
      var w = rnd() * 2 - 1;
      s = s * (1 - Math.exp(-t / 0.0007));
      s += 0.45 * w * Math.exp(-t / 0.004);
      out[i] = s;
    }
    return normalizeF32(out, 0.8); // 띵!
  }

  function synthChik() { // "칙!" — noise breath / snare-ish "chk"
    var dur = 0.24, n = Math.floor(dur * SR), out = new Float32Array(n), rnd = mulberry32(404);
    var low = 0, band = 0, low2 = 0, band2 = 0;
    for (var i = 0; i < n; i++) {
      var t = i / SR;
      var w = rnd() * 2 - 1;
      // body bandpass sweep 2300 → 1050 Hz
      var fc = 1050 + 1250 * Math.exp(-t / 0.03);
      var f = 2 * Math.sin(Math.PI * Math.min(fc, 7000) / SR);
      low += f * band; var high = w - low - band / 2.4; band += f * high;
      // airy top layer
      var fc2 = 4200;
      var f2 = 2 * Math.sin(Math.PI * fc2 / SR);
      low2 += f2 * band2; var high2 = w - low2 - band2 / 1.4; band2 += f2 * high2;
      var env = (1 - Math.exp(-t / 0.0012)) * Math.exp(-t / 0.048);
      var env2 = (1 - Math.exp(-t / 0.0008)) * Math.exp(-t / 0.016);
      var s = band * env * 1.1 + band2 * env2 * 0.35;
      s += 0.45 * Math.sin(2 * Math.PI * 188 * t) * Math.exp(-t / 0.03) * (1 - Math.exp(-t / 0.001));
      out[i] = s;
    }
    return normalizeF32(out, 0.8); // 칙!
  }

  var STARTERS = [
    { id: 'thump', label: '퍽!', code: 'S-01', hint: '단단한 퍽', data: synthThump() },
    { id: 'vox', label: '삐용~', code: 'S-02', hint: '올라갔다 내려오는 소리', data: synthVoxSweep() },
    { id: 'ting', label: '띵!', code: 'S-03', hint: '맑은 금속 탭', data: synthTing() },
    { id: 'chik', label: '칙!', code: 'S-04', hint: '짧은 숨/스네어', data: synthChik() }
  ];

  global.FoleyAudio = {
    SR: SR,
    TARGET_PEAK_DB: TARGET_PEAK_DB,
    PRESETS: PRESETS,
    STARTERS: STARTERS,
    render: render,
    encodeWav: encodeWav,
    trimSilence: trimSilence,
    resampleTo44100: resampleTo44100,
    sanitizeInput: sanitizeInput
  };
})(typeof window !== 'undefined' ? window : this);
