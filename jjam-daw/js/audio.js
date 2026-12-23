/* JJ:AM DAW — audio.js : Web Audio engine (synths, drum kits, slices, sampler,
   channel strips, master mastering rack, performance FX, offline render + WAV). */
(function () {
  'use strict';
  const U = window.U;
  const TAU = Math.PI * 2;
  const SR = 44100;
  const clamp = U.clamp, dbToLin = U.dbToLin;

  /* ============================================================
     1. SYNTH PRESETS — exact 12-TET (440 * 2^((midi-69)/12))
     ============================================================ */
  const PRESETS = {
    grand: {
      name: '그랜드 피아노', short: '피아노', color: '#22d3ee',
      // v11: real piano string = stiff-string inharmonic partials (1, 2.002, 3.008, 4.018, 5.03, 6.02)
      // + a second, slightly detuned unison string → crisp metallic attack instead of a dull sine beep
      oscs: [['triangle', 1, .36], ['sine', 1, .1, 3.5], ['sine', 2.002, .3], ['sine', 3.008, .22], ['sine', 4.018, .15], ['sine', 5.03, .09], ['sine', 6.02, .055], ['sine', 7.03, .03]],
      // felt hammer strike — short band-passed noise burst (2–4kHz, ~12ms)
      transient: { len: .016, lvl: 2.0, type: 'bandpass', freq: 3200, q: .7, att: .0012 },
      filter: { q: .8, start: (v) => 1100 + v * 3200, end: () => 900, tdec: .8 },
      eq: [{ type: 'peaking', freq: 2600, q: .8, gain: 4 }],
      amp: { atk: .004, lvl: .5, sus: .26, dec: .55, rel: .22, holdTime: 2.2, holdFall: .35 },
    },
    rhodes: {
      name: '로즈 EP', short: '로즈', color: '#ff5ecf',
      // v11: classic electric-piano — warm ratio-1 "bark" body + fast ratio-14 "tine" glassy chime
      oscs: [['sine', 1, .68], ['triangle', 2, .1], ['sine', 3, .055], ['sine', 4, .04], ['sine', 5.02, .022]],
      fm: [
        { ratio: 14, idx: 2.4, idxEnd: .02, idxDec: .07 },    // glassy tine spike (3.4–3.9kHz at C4)
        { ratio: 1, idx: 2.0, idxEnd: .16, idxDec: .3 },      // warm bark body
      ],
      ampLfo: { rate: 4.8, depth: .16 },                       // gentle suitcase tremolo
      filter: { q: .8, start: (v) => 1800 + v * 2000, end: () => 1800, tdec: .85 },
      eq: [{ type: 'peaking', freq: 1900, q: .8, gain: 4 }],   // warm mid presence 1.2–2.8k
      amp: { atk: .006, lvl: .5, sus: .44, dec: .4, rel: .32, holdTime: 2.0, holdFall: .4 },
    },
    pad: {
      name: '웜 패드', short: '패드', color: '#8b7bff',
      // v11: wide detuned unison choir (-11/-4/+4/+11 cents, stereo-spread) + steady sine anchor
      // so the fundamental never drifts, plus octave shimmer partials and a slow rising resonant filter
      oscs: [
        ['sawtooth', 1, .15, -11, -.72], ['sawtooth', 1, .15, 11, .72],
        ['sawtooth', 1, .12, -4, -.34], ['sawtooth', 1, .12, 4, .34],
        ['triangle', 1, .12, -7, -.16], ['triangle', 1, .12, 7, .16],
        ['sine', 1, .30], ['sine', 2, .09, 2], ['sine', 3, .05, -2],
      ],
      filter: { q: 1.5, start: (v) => 600 + v * 520, end: () => 3000, tdec: 1.6 },
      amp: { atk: .28, lvl: .38, sus: .78, dec: .5, rel: .7, holdTime: 3, holdFall: .8 },
    },
    lead: {
      name: '네온 리드', short: '리드', color: '#ffb020',
      // v11: cutting analog lead — saw + square + sub octave, resonant filter sweep (q 4),
      // delayed vibrato and subtle saturation bite so it slices through a mix
      oscs: [['sawtooth', 1, .36, -5], ['square', 1, .13, 5], ['sawtooth', .5, .14], ['square', 2, .05, -3]],
      filter: { q: 4.0, start: (v) => 2600 + v * 1400, end: (v) => 980 + v * 260, tdec: .35 },
      lfo: { rate: 5.6, depth: 16, delay: .16 },
      shaper: { drive: 1.5 },
      amp: { atk: .008, lvl: .3, sus: .66, dec: .24, rel: .16, holdTime: 2, holdFall: .8 },
    },
    bass: {
      name: '서브 베이스', short: '베이스', color: '#b6ff3b',
      // v11: clean sine sub + warm triangle + saturated 2nd/3rd saw harmonics (speaks on iPhone speakers)
      oscs: [['sine', 1, .74], ['triangle', 1, .28], ['sawtooth', 2, .52], ['sawtooth', 3, .13]],
      shaper: { drive: 2.4 },
      filter: { q: .9, start: (v) => 640 + v * 520, end: () => 420, tdec: .3 },
      amp: { atk: .005, lvl: .58, sus: .55, dec: .32, rel: .1, holdTime: 2.5, holdFall: .6 },
    },
    pluck: {
      name: '플럭', short: '플럭', color: '#3ee6a8',
      // v11: snappy pick transient + bright saw/triangle burst, fast 140ms resonant filter drop
      oscs: [['sawtooth', 1, .34], ['triangle', 1, .38], ['sine', 2, .14], ['sine', 3, .07]],
      transient: { len: .009, lvl: 2.1, type: 'bandpass', freq: 4400, q: .7, att: .0008 },
      filter: { q: 2.8, start: (v) => 2700 + v * 1400, end: () => 480, tdec: .14 },
      amp: { atk: .004, lvl: .46, sus: .07, dec: .13, rel: .14, holdTime: 1, holdFall: .2 },
    },
    bell: {
      name: '벨', short: '벨', color: '#f4f06c',
      // v11: inharmonic metallic/glass bell — ratio-3.5 FM ring mod + high partials 5.4 / 8.93, open filter
      oscs: [['sine', 1, .44], ['sine', 2.76, .24], ['sine', 5.4, .2], ['sine', 8.93, .16], ['sine', 2, .06], ['sine', 11.7, .05]],
      fm: { ratio: 3.5, idx: 1.8, idxEnd: .16, idxDec: .3 },
      filter: { q: .6, start: () => 12000, end: () => 8000, tdec: 1.5 },
      amp: { atk: .004, lvl: .42, sus: .2, dec: 1.3, rel: 1.0, holdTime: 3, holdFall: .2 },
    },
    organ: {
      name: '오르간', short: '오르간', color: '#ff6b5e',
      // v11: Hammond drawbar additive (16' 8' 5⅓' 4' 2⅔' 2' 1⅓' 1') + key-click transient + Leslie 6.4Hz rotary
      oscs: [['sine', .5, .18], ['sine', 1, .42], ['sine', 1.5, .15], ['sine', 2, .24], ['sine', 3, .14], ['sine', 4, .11], ['sine', 6, .08], ['sine', 8, .045]],
      transient: { len: .006, lvl: 1.6, type: 'bandpass', freq: 2800, q: .8, att: .0008 },
      ampLfo: { rate: 6.4, depth: .12 },
      lfo: { rate: 6.4, depth: 4 },
      shaper: { drive: 1.5 },
      filter: { q: .6, start: () => 6000, end: () => 4800, tdec: .4 },
      amp: { atk: .006, lvl: .42, sus: .96, dec: .04, rel: .08, holdTime: 3, holdFall: .9 },
    },
  };
  const PRESET_ORDER = ['grand', 'rhodes', 'pad', 'lead', 'bass', 'pluck', 'bell', 'organ'];
  const VOICE_TRIM = 0.5; // keeps 6-note chords safely under 0 dBFS before master bus
  let lastVoice = null;    // v11: last synth voice started (presetId · midi · vel) — lets QA verify what really played

  /* v11: shared, cached tanh saturation curve (one Float32Array per drive value — reused by every voice) */
  const _softCurveCache = new Map();
  function softClipCurve(drive) {
    const k = Math.max(0.05, Math.round((drive || 1.5) * 20) / 20);
    let c = _softCurveCache.get(k);
    if (c) return c;
    const n = 1025; c = new Float32Array(n);
    const t = Math.tanh(k);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / t; }
    if (_softCurveCache.size > 40) _softCurveCache.clear();
    _softCurveCache.set(k, c);
    return c;
  }
  /* v11: one deterministic white-noise buffer per AudioContext (attack transient source, 60ms) */
  const _noiseCache = new WeakMap();
  function noiseSourceBuffer(ctx) {
    let b = _noiseCache.get(ctx);
    if (b) return b;
    const sr = ctx.sampleRate || SR;
    const len = Math.max(64, Math.floor(sr * 0.06));
    const data = new Float32Array(len);
    const r = lcg(0x5eed17); // deterministic → identical renders every time
    for (let i = 0; i < len; i++) data[i] = r() * 0.9;
    try {
      b = ctx.createBuffer(1, len, sr);
      b.copyToChannel(data, 0);
    } catch (_) {
      b = new AudioBuffer({ length: len, numberOfChannels: 1, sampleRate: sr });
      b.copyToChannel(data, 0);
    }
    _noiseCache.set(ctx, b);
    return b;
  }

  function startSynth(ctx, out, presetId, midi, vel, when, dur) {
    const P = PRESETS[presetId] || PRESETS.grand;
    const f = U.midiToFreq(midi); // exact 12-TET
    const v = clamp(vel == null ? .8 : vel, 0.02, 1);
    lastVoice = { presetId: PRESETS[presetId] ? presetId : 'grand', midi, vel: v, when };
    const a = P.amp;
    const peak = Math.max(0.0004, a.lvl * Math.pow(v, 1.25) * VOICE_TRIM);
    const amp = ctx.createGain();
    amp.gain.value = 0;
    // ---- tone chain (v11): mix → filter(env) → eq → saturating shaper → tremolo → amp(env) → out ----
    const link = [];
    let tremGain = null;
    if (P.filter) {
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.Q.value = P.filter.q || 0.7;
      const fs = (typeof P.filter.start === 'function' ? P.filter.start(v, f) : P.filter.start) || 2400;
      const fe = (typeof P.filter.end === 'function' ? P.filter.end(v, f) : P.filter.end) || 800;
      filt.frequency.setValueAtTime(clamp(fs, 40, 18000), when);
      filt.frequency.exponentialRampToValueAtTime(clamp(fe, 40, 18000), when + (P.filter.tdec || .5));
      link.push(filt);
    }
    if (P.eq) {
      for (const e of P.eq) {
        const q = ctx.createBiquadFilter();
        q.type = e.type || 'peaking';
        q.frequency.value = clamp(e.freq || 1000, 40, 16000);
        q.Q.value = e.q == null ? 0.8 : e.q;
        q.gain.value = e.gain || 0;
        link.push(q);
      }
    }
    if (P.shaper) {
      const ws = ctx.createWaveShaper();
      ws.curve = softClipCurve(P.shaper.drive || 1.5); // cached curve — never reallocated per voice
      try { ws.oversample = '2x'; } catch (_) {}
      link.push(ws);
    }
    // v11: 22Hz DC blocker after the shaper — ratio-1 FM (Rhodes) puts a sideband at 0 Hz and an odd
    // waveshaper on asymmetric partials adds a DC term; this removes both (no DC offset / speaker thump).
    {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 22;
      hp.Q.value = 0.707;
      link.push(hp);
    }
    if (P.ampLfo) {
      tremGain = ctx.createGain();
      const d = clamp(P.ampLfo.depth == null ? .15 : P.ampLfo.depth, 0, .85);
      tremGain.gain.value = 1 - d; // LFO (±d) → range [1-2d .. 1]
      link.push(tremGain);
    }
    link.push(amp);
    for (let i = 0; i < link.length; i++) link[i].connect(i + 1 < link.length ? link[i + 1] : out);
    const mixIn = link[0];

    const oscs = [];
    const extraSrcs = []; // transient noise sources (own short schedule, stopped with the voice)
    const bendable = [];  // [osc, baseDetuneCents] — pitch-bend targets (excludes LFOs)
    for (const def of P.oscs) {
      const o = ctx.createOscillator();
      o.type = def[0];
      o.frequency.value = clamp(f * def[1], 8, 18000);
      if (def[3]) o.detune.value = def[3];
      const g = ctx.createGain();
      g.gain.value = def[2];
      o.connect(g);
      if (def[4] && typeof ctx.createStereoPanner === 'function') {
        const pn = ctx.createStereoPanner();
        pn.pan.value = clamp(def[4], -1, 1);
        g.connect(pn); pn.connect(mixIn);
      } else {
        g.connect(mixIn);
      }
      oscs.push(o); bendable.push([o, def[3] || 0]);
    }
    // FM modulator(s) — single object (v10 shape) or array; each adds deviation (Hz) to oscs[target].frequency
    const fms = P.fm ? (Array.isArray(P.fm) ? P.fm : [P.fm]) : [];
    for (const fm of fms) {
      const target = oscs[fm.target || 0];
      if (!target) continue;
      const mod = ctx.createOscillator();
      mod.type = 'sine';
      mod.frequency.value = clamp(f * fm.ratio, 1, 16000);
      const mg = ctx.createGain();
      const idx0 = fm.idx * f * (0.35 + 0.65 * v);
      mg.gain.setValueAtTime(Math.max(0.0001, idx0), when);
      mg.gain.exponentialRampToValueAtTime(Math.max(0.0001, idx0 * (fm.idxEnd == null ? .08 : fm.idxEnd)), when + (fm.idxDec || .3));
      mod.connect(mg); mg.connect(target.frequency);
      oscs.push(mod); bendable.push([mod, 0]);
    }
    // vibrato LFO (cents) → detune of every tone/FM oscillator; optional delayed onset
    if (P.lfo) {
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = P.lfo.rate || 5;
      const lg = ctx.createGain();
      const depth = P.lfo.depth || 5;
      if (P.lfo.delay) {
        lg.gain.setValueAtTime(0, when);
        lg.gain.linearRampToValueAtTime(depth, when + Math.max(.01, P.lfo.delay));
      } else lg.gain.value = depth;
      lfo.connect(lg);
      for (const [o] of bendable) lg.connect(o.detune);
      oscs.push(lfo); // LFO is stopped with the voice (no LFO leak)
    }
    // tremolo / rotary amplitude LFO → tremGain.gain (base 1-d, ±d)
    if (P.ampLfo && tremGain) {
      const tl = ctx.createOscillator();
      tl.type = 'sine';
      tl.frequency.value = P.ampLfo.rate || 5;
      const lg = ctx.createGain();
      lg.gain.value = clamp(P.ampLfo.depth == null ? .15 : P.ampLfo.depth, 0, .85);
      tl.connect(lg); lg.connect(tremGain.gain);
      oscs.push(tl);
    }
    for (const o of oscs) o.start(when);

    // short shaped noise transient (hammer strike / pick click / organ key click) → routed straight to out
    if (P.transient) {
      const T = P.transient;
      const len = clamp(T.len || .015, .002, .05);
      const att = clamp(T.att || .0015, .0005, len * 0.5);
      const lvl = Math.max(0.0001, peak * (T.lvl == null ? 1 : T.lvl));
      const src = ctx.createBufferSource();
      src.buffer = noiseSourceBuffer(ctx);
      const nf = ctx.createBiquadFilter();
      nf.type = T.type || 'bandpass';
      nf.frequency.value = clamp(T.freq || 3000, 60, 16000);
      if (nf.Q) nf.Q.value = T.q == null ? .9 : T.q;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0, when);
      ng.gain.linearRampToValueAtTime(lvl, when + att);
      ng.gain.exponentialRampToValueAtTime(Math.max(0.0001, lvl * 0.03), when + len);
      ng.gain.setValueAtTime(0, when + len + 0.0015);
      src.connect(nf); nf.connect(ng); ng.connect(out);
      try { src.start(when, 0, Math.min(0.06, len + 0.02)); } catch (_) { try { src.start(when); } catch (__) {} }
      extraSrcs.push(src);
    }

    const stopAll = (t) => {
      for (const o of oscs) { try { o.stop(t); } catch (_) {} }
      for (const s of extraSrcs) { try { s.stop(t); } catch (_) {} }
    };
    const A = Math.max(0.004, a.atk); // ≥4ms attack (click-free)
    const rel = Math.max(0.015, a.rel); // ≥15ms release (click-free)
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(peak, when + A);
    let endTime;
    if (dur != null && isFinite(dur)) {
      const tr = Math.max(when + A + 0.01, when + Math.max(0.035, dur));
      const decEnd = Math.min(when + A + a.dec, tr);
      if (decEnd > when + A + 0.006) {
        amp.gain.exponentialRampToValueAtTime(Math.max(0.0004, peak * a.sus), decEnd);
      }
      amp.gain.setTargetAtTime(0, tr, rel / 3);
      endTime = tr + rel * 2.5 + 0.05;
      stopAll(endTime);
    } else {
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0004, peak * a.sus), when + A + a.dec);
      const th = Math.max(when + A + a.dec + 0.05, when + (a.holdTime || 2));
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0003, peak * a.sus * (a.holdFall || .35)), th);
      endTime = th + 3;
      stopAll(endTime);
    }
    const first = oscs[0];
    let handle = null;
    first.onended = () => { try { amp.disconnect(); } catch (_) {} if (handle) bendVoices.delete(handle); };
    handle = {
      endTime,
      release(now) {
        now = now == null ? ctx.currentTime : Math.max(ctx.currentTime, now);
        try {
          if (now < when - 0.001) {
            // Released before the scheduled start (fast strum tap) → play a short pluck at `when`
            // instead of cancelling the not-yet-started envelope into silence.
            amp.gain.cancelScheduledValues(when);
            amp.gain.setValueAtTime(0, when);
            amp.gain.linearRampToValueAtTime(peak, when + A);
            amp.gain.setTargetAtTime(0, when + A + 0.012, rel / 3);
            const st = when + A + 0.012 + rel * 2.5 + 0.06;
            stopAll(st);
            return;
          }
          const cur = Math.max(0.0003, amp.gain.value);
          amp.gain.cancelScheduledValues(now);
          amp.gain.setValueAtTime(cur, now);
          amp.gain.setTargetAtTime(0, now, rel / 3);
        } catch (_) {}
        const st = now + rel + 0.1;
        stopAll(st);
      },
      kill(now) {
        now = now == null ? ctx.currentTime : now;
        try { amp.gain.cancelScheduledValues(now); amp.gain.setValueAtTime(Math.max(0.0003, amp.gain.value), now); amp.gain.setTargetAtTime(0, now, 0.01); } catch (_) {}
        stopAll(now + 0.08);
        bendVoices.delete(handle);
      },
    };
    attachBend(handle, ctx, cents => {
      for (const [o, base] of bendable) {
        try { o.detune.setTargetAtTime(base + cents, ctx.currentTime, 0.008); } catch (_) { try { o.detune.value = base + cents; } catch (__) {} }
      }
    });
    return handle;
  }

  /* ============================================================
     1b. LIVE PITCH BEND (piano performance strip, ±2 semitones)
     Applied to every live-context synth/sampler voice currently sounding;
     new voices started while bent inherit the current bend immediately.
     ============================================================ */
  let liveBend = 0; // semitones
  const bendVoices = new Set();
  function attachBend(handle, ctx, applyCents) {
    if (!live || ctx !== live.ctx || !handle) return handle;
    handle._bendCents = applyCents;
    bendVoices.add(handle);
    if (liveBend) { try { applyCents(liveBend * 100); } catch (_) {} }
    const rel = handle.release, kill = handle.kill;
    if (rel) handle.release = function (now) { bendVoices.delete(handle); return rel.call(this, now); };
    if (kill) handle.kill = function (now) { bendVoices.delete(handle); return kill.call(this, now); };
    return handle;
  }
  function setBend(semitones) {
    liveBend = clamp(+semitones || 0, -2, 2);
    const cents = liveBend * 100;
    for (const h of Array.from(bendVoices)) {
      if (!h._bendCents) { bendVoices.delete(h); continue; }
      try { h._bendCents(cents); } catch (_) {}
    }
  }

  /* ============================================================
     2. DRUM KITS (5 kits × 16 pads, synthesized to AudioBuffers)
     ============================================================ */
  const PAD_NAMES = ['KICK', 'SNARE', 'HAT', 'O.HAT', 'CLAP', 'RIM', 'SHAKER', 'TAMB', 'TOM LO', 'TOM HI', 'CRASH', 'PERC', 'COWBELL', 'VINYL', '808 SUB', 'ZAP'];
  const PAD_GROUPS = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3];
  const GROUP_COLORS = ['#d3a84a', '#c98a92', '#5da7ba', '#908cc4'];
  const PAD_CHOKE = { 2: 'hat', 3: 'hat' };

  // v11: TR-808 6 square-oscillator cymbal/hat/cowbell bank (real service-manual frequencies)
  const METAL808 = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];

  /* v11: five genuinely different drum character sets.
     Each slot carries its own synthesis recipe keys (kick: glide/knock/beater/nclick/crush/noise,
     snare: tone2/rattle/tail/crush, hat: metal mode + mm scale + brushed attack, clap: hi/band2, ...). */
  const KITS = {
    lofi: {
      name: 'Lo-fi', color: '#ffb020',
      p: [
        { fs: 108, fe: 46, dec: 6.8, glide: 26, click: .1, clickF: 1100, clickDec: 260, knock: .22, knockF: 150, knockDec: 55, noise: .04, drive: 1.25, lp: 340, crush: 48 },
        { tone: 152, tone2: 1.5, toneDrop: .35, dec: 14, band: 700, nq: .9, ndec: 12, mix: .55, lp: 1100, drive: 1.15, tail: .55, tailDec: 14, crush: 48 },
        { dec: 42, hp: 2600, metal: .16, mode: 'sine', mm: .8, lpW: 900, def: .85, attR: 240, crush: 36 },
        { dec: 9.5, hp: 2600, metal: .16, mode: 'sine', mm: .8, lpW: 900, def: .85, attR: 240, crush: 36 },
        { band: 850, q: 1.0, dec: 30, tail: 24, bursts: 3, loud: 1.0, drive: 1.4, hi: .15, band2: 2600 },
        { f: 700, dec: 95, n: .2 },
        { dec: 55, hp: 4500, att: .016, lvl: .6 },
        { dec: 26, hp: 5200, am: 47, f1: 4700, f2: 5900, f3: 7100 },
        { f1: 120, f2: 72, dec: 10 },
        { f1: 168, f2: 104, dec: 11 },
        { dec: 3.2, hp: 3000, mode: 'sine', mm: .8, metal: .14 },
        { f: 240, dec: 18 },
        { f1: 480, f2: 710, dec: 26, band: 800, q: 1.6 },
        { lp: 1400, crackle: .004, hiss: .09, hum: .02 },
        { f: 46, dec: 2.6, drive: 1.4, drop: 1.6 },
        { f: 180, dec: 16, sweep: 4.5, rate: 22 },
      ],
    },
    boombap: {
      name: 'Boom Bap', color: '#ff5ecf',
      p: [
        { fs: 160, fe: 55, dec: 10.5, glide: 48, click: .22, clickF: 1500, clickDec: 260, knock: .85, knockF: 190, knockDec: 26, beater: .28, beaterF: 950, beaterDec: 170, subLvl: .72, drive: 2.3, lp: 1600 },
        { tone: 185, tone2: 1.62, toneDrop: .45, dec: 19, band: 1800, nq: 1.9, ndec: 21, mix: .64, lp: 4600, drive: 1.7, rattle: .6, rattleBand: 4300, rattleDec: 45 },
        { dec: 92, hp: 6600, metal: .34, mode: 'sine', mm: 1.05, lpW: 3000, def: 1.0, attR: 1800, crush: 80 },
        { dec: 15, hp: 6600, metal: .32, mode: 'sine', mm: 1.05, lpW: 3000, def: 1.0, attR: 1800, crush: 80 },
        { band: 1250, q: 1.25, dec: 34, tail: 22, bursts: 4, loud: 1.15, drive: 2.2, hi: .25, band2: 3200 },
        { f: 820, dec: 100, n: .22 },
        { dec: 60, hp: 5200, att: .012, lvl: .6 },
        { dec: 30, hp: 6200, am: 50, f1: 5230, f2: 6480, f3: 7930 },
        { f1: 132, f2: 78, dec: 11 },
        { f1: 185, f2: 112, dec: 12 },
        { dec: 2.8, hp: 3500, mode: 'sine', mm: 1.0, metal: .18 },
        { f: 262, dec: 20 },
        { f1: 540, f2: 800, dec: 30, band: 900, q: 1.9 },
        { lp: 2200, crackle: .0012, hiss: .035, hum: .006 },
        { f: 50, dec: 2.4, drive: 1.8, drop: 1.6 },
        { f: 200, dec: 18, sweep: 4.5, rate: 22 },
      ],
    },
    trap: {
      name: 'Trap', color: '#8b7bff',
      p: [
        { fs: 190, fe: 43, dec: 8.0, glide: 16, click: .6, clickF: 2400, clickDec: 200, nclick: .35, nclickDec: 300, knock: .35, knockF: 230, knockDec: 70, subLvl: .85, drive: 2.7, lp: 2200, durMul: 1.15 },
        { tone: 246, tone2: 1.78, toneDrop: .55, dec: 23, band: 3000, nq: 1.3, ndec: 26, mix: .68, lp: 8500, drive: 1.6, rattle: .35, rattleBand: 6000, rattleDec: 70 },
        { dec: 118, hp: 9400, metal: .42, mode: 'sine', mm: 1.55, lpW: 4600, def: 1.0, attR: 2400 },
        { dec: 19, hp: 9000, metal: .4, mode: 'sine', mm: 1.55, lpW: 4600, def: 1.0, attR: 2400 },
        { band: 1650, q: 1.35, dec: 40, tail: 18, bursts: 4, loud: 1.2, drive: 2.2, hi: .5, band2: 4200 },
        { f: 1150, dec: 150, n: .3 },
        { dec: 75, hp: 6000, att: .008, lvl: .7 },
        { dec: 34, hp: 7000, am: 54, f1: 6100, f2: 7600, f3: 9300 },
        { f1: 145, f2: 84, dec: 12 },
        { f1: 205, f2: 122, dec: 13 },
        { dec: 2.4, hp: 4200, mode: 'sine', mm: 1.3, metal: .24 },
        { f: 290, dec: 22 },
        { f1: 600, f2: 880, dec: 32, band: 1050, q: 2.0 },
        { lp: 3000, crackle: .0008, hiss: .02, hum: 0 },
        { f: 48, dec: 1.9, drive: 2.6, drop: 1.7, durMul: 1.1 },
        { f: 240, dec: 22, sweep: 5, rate: 26 },
      ],
    },
    house: {
      name: 'House', color: '#22d3ee',
      p: [
        { fs: 188, fe: 56, dec: 12.5, glide: 52, click: .34, clickF: 2000, clickDec: 220, beater: .8, beaterF: 1300, beaterDec: 130, knock: .5, knockF: 210, knockDec: 60, subLvl: .8, drive: 2.0, lp: 2800 },
        { tone: 196, tone2: 1.61, toneDrop: .5, dec: 17, band: 2300, nq: .9, ndec: 13, mix: .66, lp: 10000, drive: 1.35, tail: .4, tailDec: 10, rattle: .25, rattleBand: 5600, rattleDec: 45 },
        { dec: 96, hp: 7800, metal: .44, mode: 'square6', mm: 1.9, lpW: 4800, def: .9, attR: 1800 },
        { dec: 13.5, hp: 7600, metal: .42, mode: 'square6', mm: 1.9, lpW: 4800, def: .9, attR: 1800 },
        { band: 1350, q: 1.15, dec: 30, tail: 26, bursts: 4, loud: 1.25, drive: 1.9, hi: .45, band2: 3600 },
        { f: 1250, dec: 140, n: .25 },
        { dec: 62, hp: 5600, att: .01, lvl: .68 },
        { dec: 28, hp: 6500, am: 50, f1: 5500, f2: 6800, f3: 8300 },
        { f1: 138, f2: 82, dec: 11 },
        { f1: 196, f2: 118, dec: 12 },
        { dec: 2.6, hp: 3800, mode: 'square6', mm: 2.2, metal: .3 },
        { f: 275, dec: 19 },
        { f1: 560, f2: 830, dec: 28, band: 950, q: 1.8 },
        { lp: 2600, crackle: .0006, hiss: .02, hum: 0 },
        { f: 52, dec: 2.2, drive: 1.6, drop: 1.6 },
        { f: 220, dec: 20, sweep: 4.5, rate: 22 },
      ],
    },
    kit808: {
      name: '808', color: '#b6ff3b',
      p: [
        { fs: 96, fe: 42, dec: 3.4, glide: 24, click: .05, clickF: 900, clickDec: 220, knock: .08, knockF: 130, knockDec: 40, noise: .008, drive: 2.2, lp: 460, durMul: 1.35 },
        { tone: 186, tone2: 1.65, toneDrop: .38, dec: 17, band: 1450, nq: .8, ndec: 15, mix: .45, lp: 5500, drive: 1.5 },
        { dec: 100, hp: 7000, metal: .52, mode: 'square6', mm: 1.0, lpW: 4400, def: .85, attR: 1800 },
        { dec: 18, hp: 7000, metal: .5, mode: 'square6', mm: 1.0, lpW: 4400, def: .85, attR: 1800 },
        { band: 1100, q: 1.0, dec: 26, tail: 20, bursts: 4, loud: 1.05, drive: 1.6, hi: .2, band2: 3200 },
        { f: 900, dec: 105, n: .18 },
        { dec: 60, hp: 5500, att: .012, lvl: .6 },
        { dec: 30, hp: 6600, am: 45, f1: 5000, f2: 6300, f3: 7800 },
        { f1: 110, f2: 68, dec: 10 },
        { f1: 160, f2: 100, dec: 11 },
        { dec: 2.5, hp: 4000, mode: 'square6', mm: 1.0, metal: .42 },
        { f: 250, dec: 20 },
        { f1: 540, f2: 800, dec: 28, band: 900, q: 2.2 },
        { lp: 2000, crackle: .001, hiss: .025, hum: 0 },
        { f: 42, dec: 1.3, drive: 3.0, drop: 1.6, durMul: 1.1 },
        { f: 150, dec: 20, sweep: 4.5, rate: 22 },
      ],
    },
  };
  const KIT_ORDER = ['lofi', 'boombap', 'trap', 'house', 'kit808'];

  function lcg(seed) {
    let s = (seed >>> 0) || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return (s / 4294967296) * 2 - 1; };
  }

  const _drumCache = new Map();
  function makeAB(arr, sr) {
    sr = sr || SR;
    try {
      const b = new AudioBuffer({ length: arr.length, numberOfChannels: 1, sampleRate: sr });
      b.copyToChannel(arr, 0);
      return b;
    } catch (_) {
      const oc = new OfflineAudioContext(1, 1, sr);
      const b = oc.createBuffer(1, arr.length, sr);
      b.copyToChannel(arr, 0);
      return b;
    }
  }

  function synthDrum(kitId, slot, decayMul) {
    const K = KITS[kitId] || KITS.boombap;
    const P = K.p[slot];
    const mul = clamp(decayMul || 1, 0.25, 2.5);
    let dur = 0.55;
    if (slot === 14) dur = 2.2; else if (slot === 10) dur = 2.2; else if (slot === 3) dur = 1.1;
    else if (slot === 13) dur = 0.7; else if (slot === 4) dur = 0.65; else if (slot === 0) dur = 0.8;
    else if (slot === 1) dur = 0.6; else if (slot === 15) dur = 0.6;
    dur = Math.min(3.2, dur * Math.min(2, Math.max(1, mul)) * (P.durMul || 1));
    const n = Math.floor(SR * dur);
    const a = new Float32Array(n);
    const rnd = lcg(9173 + slot * 131 + kitId.length * 997 + KIT_ORDER.indexOf(kitId) * 53);
    const fadeLen = Math.max(1, Math.floor(SR * 0.012));
    const fadeAt = i => (i > n - fadeLen ? (n - i) / fadeLen : 1);
    let lp = 0, lp2 = 0, bl = 0, bb = 0, ph = 0, ph2 = 0;
    switch (slot) {
      case 0: {
        // v11 kick — per-kit character: glide shape · knock (beater slap) · beater snap · noise click · tape noise · bit-crush
        const d = P, dec = d.dec * mul, aLP = 1 - Math.exp(-TAU * (d.lp || 1200) / SR);
        const glide = d.glide || 34;
        const clickF = d.clickF || 1900, clickDec = d.clickDec || 320;
        const kn = d.knock || 0, knF = d.knockF || 180, knDec = d.knockDec || 70;
        const bt = d.beater || 0, btF = d.beaterF || 1000, btDec = d.beaterDec || 300;
        const nc = d.nclick || 0, ncDec = d.nclickDec || 380;
        const nz = d.noise || 0, crush = d.crush || 0, drv = d.drive || 1.8;
        const td = Math.tanh(drv);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const f = d.fe + (d.fs - d.fe) * Math.exp(-t * glide);
          ph += TAU * f / SR;
          let x = Math.sin(ph) * Math.exp(-t * dec) * (d.subLvl == null ? 1 : d.subLvl);
          if (d.click && t < 0.022) x += d.click * Math.sin(TAU * clickF * t) * Math.exp(-t * clickDec);
          if (kn) x += kn * Math.sin(TAU * (knF + 80 * Math.exp(-t * 90)) * t) * Math.exp(-t * knDec);
          if (bt) x += bt * Math.sin(TAU * btF * t) * Math.exp(-t * btDec);
          if (nc && t < 0.012) x += nc * rnd() * Math.exp(-t * ncDec);
          if (nz) x += nz * rnd() * Math.exp(-t * 55);
          if (crush) x = Math.round(x * crush) / crush;
          x = Math.tanh(x * drv) / td;
          lp += aLP * (x - lp);
          a[i] = lp * fadeAt(i);
        }
        break;
      }
      case 1: {
        // v11 snare — pitched body + band noise + papery rattle + dusty tail + bit-crush (per kit)
        const d = P, dec = d.dec * mul, nd = d.ndec * mul;
        const aBP = 2 * Math.sin(Math.PI * d.band / SR), q = d.nq || 0.85;
        const aLP = 1 - Math.exp(-TAU * d.lp / SR);
        const tr2 = d.tone2 || 1.68, drop = d.toneDrop == null ? .45 : d.toneDrop;
        const rt = d.rattle || 0, rtB = d.rattleBand || 4200, rtD = d.rattleDec || 45;
        const aBP2 = rt ? 2 * Math.sin(Math.PI * rtB / SR) : 0;
        const tl = d.tail || 0, tlD = d.tailDec || 12;
        const crush = d.crush || 0, drv = d.drive || 1.6, td = Math.tanh(drv);
        let bl2 = 0, bb2 = 0;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const sw = d.tone * (1 + drop * Math.exp(-t * 45));
          ph += TAU * sw / SR; ph2 += TAU * sw * tr2 / SR;
          const tone = (Math.sin(ph) + 0.6 * Math.sin(ph2)) * Math.exp(-t * dec);
          const x = rnd();
          bl += aBP * bb; const bh = x - bl - q * bb; bb += aBP * bh;
          let nz = bb * Math.exp(-t * nd) * 1.9;
          if (rt) { bl2 += aBP2 * bb2; const bh2 = x - bl2 - 1.2 * bb2; bb2 += aBP2 * bh2; nz += bb2 * Math.exp(-t * rtD) * rt * 1.9; }
          if (tl) nz += bb * Math.exp(-t * tlD) * tl * 1.9;
          let y = tone * (1 - d.mix) * 0.9 + nz * d.mix;
          if (crush) y = Math.round(y * crush) / crush;
          y = Math.tanh(y * drv) / td;
          lp += aLP * (y - lp);
          a[i] = lp * fadeAt(i);
        }
        break;
      }
      case 2:
      case 3: {
        // v11 hats — noise + metallic bank: sine cluster (smooth) or TR-808 6-square bank (clanging);
        // brushed soft attack (lofi) vs crisp, air-rolloff width, optional bit-crush crunch
        const d = P, dec = d.dec * mul;
        const hpA = Math.exp(-TAU * Math.min(d.hp, 11000) / SR);
        const lpA = Math.exp(-TAU * Math.min(13000, d.hp + (d.lpW || 3600)) / SR);
        const metal = d.metal || 0, sq = d.mode === 'square6';
        const mm = d.mm || d.metalScale || 1;
        const attR = d.attR || 1800, def = d.def || .85, crush = d.crush || 0;
        const mf = sq ? METAL808.map(x => x * mm) : null;
        let slp = 0;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const nz = rnd();
          lp += (1 - hpA) * (nz - lp);
          let hi = nz - lp;
          if (metal) {
            if (sq) {
              let m = 0;
              for (let k = 0; k < 6; k++) m += Math.tanh(Math.sin(TAU * mf[k] * t + k * 0.7) * 9);
              hi += m * metal * 0.3;
            } else {
              const m = Math.sin(TAU * 331 * mm * t) + Math.sin(TAU * 487 * mm * t + .4) + Math.sin(TAU * 743 * mm * t + 1.1) + Math.sin(TAU * 1187 * mm * t + .2);
              hi += m * metal * 0.26;
            }
          }
          slp += (1 - lpA) * (hi - slp);
          const env = Math.exp(-t * dec) * (1 - Math.exp(-t * attR));
          let y = Math.tanh(slp * def) * env * 0.5;
          if (crush) y = Math.round(y * crush) / crush;
          a[i] = y * fadeAt(i);
        }
        break;
      }
      case 4: {
        // v11 clap — multi-burst band noise (+ high "sizzle" band), per-kit drive
        const d = P, tl = d.tail * mul, nB = d.bursts || 3, sp = d.spread || 0.011;
        const aBP = 2 * Math.sin(Math.PI * d.band / SR), q = d.q || 1.1;
        const hi = d.hi || 0, aBP2 = hi ? 2 * Math.sin(Math.PI * (d.band2 || 3600) / SR) : 0;
        const bkEnd = Math.max(0.022, nB * sp);
        const loud = d.loud || 1, drv = d.drive || 2.0, td = Math.tanh(drv);
        let bl2 = 0, bb2 = 0;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const x = rnd();
          bl += aBP * bb; const bh = x - bl - q * bb; bb += aBP * bh;
          let sig = bb;
          if (hi) { bl2 += aBP2 * bb2; const bh2 = x - bl2 - 1.1 * bb2; bb2 += aBP2 * bh2; sig = bb + bb2 * hi; }
          let env = 0;
          for (let k = 0; k < nB; k++) { const tk = k * sp; if (t >= tk) env += Math.exp(-(t - tk) * d.dec * mul) * (k === 0 ? .8 : 1); }
          if (t > bkEnd) env += 0.62 * Math.exp(-(t - bkEnd) * tl);
          let y = Math.tanh(sig * 2.2) * env * 0.55 * loud;
          y = Math.tanh(y * drv) / td;
          a[i] = y * fadeAt(i);
        }
        break;
      }
      case 5: {
        const d = P, dec = d.dec * mul, nAmt = d.n == null ? .18 : d.n;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const x = (Math.sin(TAU * d.f * t) + 0.5 * Math.sin(TAU * d.f * 1.9 * t)) * Math.exp(-t * dec) * 0.55 + rnd() * Math.exp(-t * 420) * nAmt;
          a[i] = Math.tanh(x * 1.6) * fadeAt(i);
        }
        break;
      }
      case 6: {
        const d = P, dec = d.dec * mul;
        const hpA = Math.exp(-TAU * d.hp / SR);
        const att = Math.max(0.0005, d.att || 0.012), lvl = d.lvl == null ? 1 : d.lvl;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const nz = rnd(); lp += (1 - hpA) * (nz - lp); const hi = nz - lp;
          const env = t < att ? t / att : Math.exp(-(t - att) * dec);
          a[i] = hi * env * 0.6 * lvl * fadeAt(i);
        }
        break;
      }
      case 7: {
        const d = P, dec = d.dec * mul;
        const hpA = Math.exp(-TAU * d.hp / SR);
        const am = d.am || 47, f1 = d.f1 || 5230, f2 = d.f2 || 6480, f3 = d.f3 || 7930;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const nz = rnd(); lp += (1 - hpA) * (nz - lp); let hi = nz - lp;
          hi += (Math.sin(TAU * f1 * t) + Math.sin(TAU * f2 * t) * .8 + Math.sin(TAU * f3 * t) * .6) * 0.09 * (0.5 + 0.5 * Math.sin(TAU * am * t));
          const env = t < 0.006 ? t / 0.006 : Math.exp(-(t - 0.006) * dec);
          a[i] = hi * env * 0.55 * fadeAt(i);
        }
        break;
      }
      case 8:
      case 9: {
        const d = P, dec = d.dec * mul;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const f = d.f2 + (d.f1 - d.f2) * Math.exp(-t * 26);
          ph += TAU * f / SR;
          const x = Math.tanh(Math.sin(ph) * Math.exp(-t * dec) * 1.5) / 1.5;
          a[i] = x * 1.1 * fadeAt(i);
        }
        break;
      }
      case 10: {
        // v11 crash — wide noise + metallic bank (sine cluster or 808 6-square sheen)
        const d = P, dec = d.dec * mul;
        const hpA = Math.exp(-TAU * d.hp / SR);
        const sq = d.mode === 'square6', metal = d.metal || 0, mm = d.mm || 1;
        const mf = sq ? METAL808.map(x => x * mm) : null;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const nz = rnd(); lp += (1 - hpA) * (nz - lp); let hi = nz - lp;
          lp2 += (1 - hpA) * (hi - lp2); hi = hi - lp2 * 0.4;
          if (metal) {
            if (sq) { let m = 0; for (let k = 0; k < 6; k++) m += Math.tanh(Math.sin(TAU * mf[k] * t + k * 0.5) * 9); hi += m * metal * 0.14; }
            else hi += (Math.sin(TAU * 421 * mm * t) + Math.sin(TAU * 563 * mm * t) + Math.sin(TAU * 877 * mm * t) + Math.sin(TAU * 1267 * mm * t) + Math.sin(TAU * 1811 * mm * t)) * metal * 0.8;
          }
          const env = Math.exp(-t * dec) * (1 - Math.exp(-t * 3000));
          a[i] = hi * env * 0.42 * fadeAt(i);
        }
        break;
      }
      case 11: {
        const d = P, dec = d.dec * mul;
        const aBP = 2 * Math.sin(Math.PI * 1400 / SR);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const f = d.f * (1 + 0.5 * Math.exp(-t * 60));
          ph += TAU * f / SR;
          const nz = rnd(); bl += aBP * bb; const bh = nz - bl - 0.9 * bb; bb += aBP * bh;
          a[i] = (Math.sin(ph) * Math.exp(-t * dec) * 0.8 + bb * Math.exp(-t * 260) * 0.35) * fadeAt(i);
        }
        break;
      }
      case 12: {
        // v11 cowbell — 2 square oscillators through band-pass (kit808: exact 540/800 Hz TR-808 pair)
        const d = P, dec = d.dec * mul;
        const aBP = 2 * Math.sin(Math.PI * (d.band || 860) / SR), q = d.q || 1.8;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const sq = Math.tanh(Math.sin(TAU * d.f1 * t) * 6) + Math.tanh(Math.sin(TAU * d.f2 * t) * 6);
          bl += aBP * bb; const bh = sq * 0.5 - bl - q * bb; bb += aBP * bh;
          a[i] = bb * 0.5 * Math.exp(-t * dec) * fadeAt(i);
        }
        break;
      }
      case 13: {
        const d = P, aLP = 1 - Math.exp(-TAU * d.lp / SR);
        const hum = d.hum || 0;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          let x = rnd() * d.hiss;
          if (rnd() < d.crackle) x += rnd() * 0.8;
          lp += aLP * (x - lp);
          a[i] = (lp + hum * (Math.sin(TAU * 60 * t) + .5 * Math.sin(TAU * 120 * t))) * 0.9 * fadeAt(i);
        }
        break;
      }
      case 14: {
        const d = P, dec = d.dec * mul, drop = d.drop == null ? 1.6 : d.drop;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const f = d.f * (1 + drop * Math.exp(-t * 55));
          ph += TAU * f / SR;
          const x = Math.tanh(Math.sin(ph) * Math.exp(-t * dec) * d.drive) / Math.tanh(d.drive);
          a[i] = x * 1.15 * fadeAt(i);
        }
        break;
      }
      default: {
        const d = P, dec = d.dec * mul, sw = d.sweep || 4.5, rt = d.rate || 22;
        const aLP = 1 - Math.exp(-TAU * 2400 / SR);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const f = d.f * (0.4 + sw * Math.exp(-t * rt));
          ph += TAU * f / SR;
          const saw = ((ph / TAU) % 1) * 2 - 1;
          lp += aLP * (saw - lp);
          a[i] = Math.tanh(lp * 2.4) * Math.exp(-t * dec) * 0.42 * fadeAt(i);
        }
      }
    }
    // v9: 1ms micro fade-in on every drum hit so sample[0] === 0 — ZAP/RIM/PERC/CLAP/SNARE/808/VINYL no longer pop on hit
    const attLen = Math.min(n, Math.max(1, Math.floor(SR * 0.001)));
    for (let i = 0; i < attLen; i++) a[i] *= i / attLen;
    let mx = 0;
    for (let i = 0; i < n; i++) { const v = Math.abs(a[i]); if (v > mx) mx = v; }
    if (mx > 0.92) { const k = 0.92 / mx; for (let i = 0; i < n; i++) a[i] *= k; }
    return a;
  }

  function drumBuffer(kitId, slot, decayMul) {
    const dm = clamp(decayMul || 1, 0.25, 2.5);
    const key = kitId + ':' + slot + ':' + dm.toFixed(2);
    let b = _drumCache.get(key);
    if (!b) {
      if (_drumCache.size > 420) _drumCache.clear();
      b = makeAB(synthDrum(kitId, slot, dm));
      _drumCache.set(key, b);
    }
    return b;
  }

  const _choke = new Map();
  function chokeGroup(group, when, handle) {
    const prev = _choke.get(group);
    // v9: fade the choked voice out (10ms) instead of cutting it dead mid-cycle
    if (prev && prev.handle && prev.handle.stop) { try { prev.handle.stop(when); } catch (_) {} }
    _choke.set(group, { handle, when });
  }

  function playDrumAt(ctx, out, track, pad, vel, when, opts) {
    opts = opts || {};
    const edit = Object.assign({ pitch: 0, gain: 0, decay: 1, pan: 0 }, (track.padEdits && track.padEdits[pad]) || {});
    const v = clamp(vel == null ? .8 : vel, 0.02, 1);
    const gainLin = dbToLin(edit.gain || 0);
    const isSlice = !!(track.slices && track.slices[pad]);
    let src, dur = 0;
    if (isSlice) {
      const sl = track.slices[pad];
      const data = window.Store && Store.audioCache.get(sl.audioId);
      if (!data) return null;
      src = ctx.createBufferSource();
      src.buffer = data.buffer;
      src.playbackRate.value = Math.pow(2, (edit.pitch || 0) / 12);
      dur = Math.max(0.03, (sl.end - sl.start) / src.playbackRate.value);
    } else {
      const buf = drumBuffer(track.kit || 'boombap', pad, edit.decay);
      src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.pow(2, (edit.pitch || 0) / 12);
      dur = buf.duration / src.playbackRate.value;
    }
    const g = ctx.createGain();
    const panNode = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const peak = v * gainLin * (isSlice ? 0.95 : 0.9);
    g.gain.setValueAtTime(Math.max(0.0002, peak), when);
    if (isSlice && edit.decay !== 1) {
      const dd = dur * clamp(edit.decay, 0.25, 2.5);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.001), when + Math.max(0.03, dd));
    }
    src.connect(g);
    if (panNode) { panNode.pan.value = clamp(edit.pan || 0, -1, 1); g.connect(panNode); panNode.connect(out); }
    else g.connect(out);
    src.start(when);
    try { src.stop(when + dur + 0.05); } catch (_) {}
    const handle = {
      endTime: when + dur,
      // v9: 10ms gain fade + delayed stop so pause/stop/choke never truncates the waveform mid-cycle
      stop(now) {
        now = Math.max(ctx.currentTime, now == null ? ctx.currentTime : now);
        try {
          if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(now); else g.gain.cancelScheduledValues(now);
          g.gain.setTargetAtTime(0, now, 0.008);
        } catch (_) {}
        try { src.stop(now + 0.035); } catch (_) {}
      },
      kill(now) { this.stop(now); },
    };
    if (opts.liveChoke && PAD_CHOKE[pad] && !isSlice) chokeGroup(PAD_CHOKE[pad], when, handle);
    return handle;
  }

  /* ============================================================
     3. SAMPLER VOICE (pitch-mapped sampler tracks)
     ============================================================ */
  function startSamplerAt(ctx, out, track, midi, vel, when, dur) {
    const smp = track.sampler || {};
    const data = window.Store && Store.audioCache.get(smp.audioId);
    if (!data) return null;
    const v = clamp(vel == null ? .8 : vel, 0.02, 1);
    const src = ctx.createBufferSource();
    src.buffer = data.buffer;
    const rate = Math.pow(2, (midi - (smp.rootMidi == null ? 60 : smp.rootMidi)) / 12); // exact 12-TET
    src.playbackRate.value = clamp(rate, 0.06, 16);
    if ('detune' in src) { try { src.detune.value = liveBend * 100; } catch (_) {} }
    const s0 = smp.start || 0, s1 = Math.min(data.duration || data.buffer.duration, smp.end || data.duration || data.buffer.duration);
    const segDur = Math.max(0.05, (s1 - s0) / clamp(rate, 0.06, 16) + 0.15);
    if (dur == null) { src.loop = true; src.loopStart = s0; src.loopEnd = Math.max(s0 + 0.05, s1 - 0.02); }
    const g = ctx.createGain();
    const peak = v * 0.8;
    const end = when + (dur != null ? Math.max(0.06, dur) : segDur);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.006);
    if (dur != null) {
      g.gain.setValueAtTime(peak, Math.max(when + 0.006, end - 0.03));
      g.gain.linearRampToValueAtTime(0.0001, end + 0.06);
    } else {
      g.gain.setValueAtTime(peak, when + 0.01);
      g.gain.setValueAtTime(peak, when + Math.max(0.02, segDur - 0.08));
      g.gain.linearRampToValueAtTime(0.0001, when + segDur);
    }
    src.connect(g); g.connect(out);
    try { src.start(when, s0, (s1 - s0) + 0.1); } catch (_) {}
    try { src.stop(when + segDur + 0.3); } catch (_) {}
    const handle = {
      endTime: when + segDur + 0.3,
      release(now) {
        now = Math.max(ctx.currentTime, now == null ? ctx.currentTime : now);
        try { g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(Math.max(0.0003, g.gain.value), now); g.gain.linearRampToValueAtTime(0.0001, now + 0.08); } catch (_) {}
        try { src.stop(now + 0.12); } catch (_) {}
      },
      kill(now) {
        now = Math.max(ctx.currentTime, now == null ? ctx.currentTime : now);
        try { if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(now); else g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, 0.008); } catch (_) {}
        try { src.stop(now + 0.05); } catch (_) {}
      },
    };
    attachBend(handle, ctx, cents => { if ('detune' in src) { try { src.detune.setTargetAtTime(cents, ctx.currentTime, 0.008); } catch (_) {} } });
    return handle;
  }

  /* ============================================================
     4. EFFECT CURVES / REVERB IR
     ============================================================ */
  function makeSatCurve(driveDb) {
    const n = 2048, c = new Float32Array(n);
    if (!driveDb || driveDb <= 0.05) { for (let i = 0; i < n; i++) c[i] = (i / (n - 1)) * 2 - 1; return c; }
    const k = Math.pow(10, driveDb / 20);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    return c;
  }
  function makeCrushCurve(amount) {
    const n = 2048, c = new Float32Array(n);
    if (!amount || amount <= 0.01) { for (let i = 0; i < n; i++) c[i] = (i / (n - 1)) * 2 - 1; return c; }
    const bits = Math.max(2, Math.round(14 - amount * 11));
    const steps = Math.pow(2, bits - 1);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.round(x * steps) / steps; }
    return c;
  }
  // v9: curve spans input ±3 (pre-scaled by 1/3 before the shaper) so a hot mix (>0 dBFS before the limiter)
  // keeps its wave shape instead of flat-top clamping at ±1. For |x| ≤ 1 the curve is identical to v8.
  const WARMTH_DOM = 3;
  function makeWarmthCurve(w, dom) {
    const n = 4096, c = new Float32Array(n);
    w = clamp(w || 0, 0, 1); dom = dom || WARMTH_DOM;
    if (w <= 0.004) { for (let i = 0; i < n; i++) c[i] = ((i / (n - 1)) * 2 - 1) * dom; return c; }
    const k = 1 + w * 2.5;
    for (let i = 0; i < n; i++) {
      const u = ((i / (n - 1)) * 2 - 1) * dom;
      const soft = Math.tanh(k * u) / Math.tanh(k);
      c[i] = u * (1 - w * 0.85) + soft * (w * 0.85);
    }
    return c;
  }
  function makeCeilingCurve(ceilDb) {
    const n = 4096, c = new Float32Array(n), C = Math.pow(10, clamp(ceilDb, -12, 0) / 20), knee = C * 0.8;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1, ax = Math.abs(x);
      const y = ax <= knee ? ax : knee + (C - knee) * Math.tanh((ax - knee) / (C - knee));
      c[i] = Math.sign(x) * Math.min(C, y);
    }
    return c;
  }
  function makeReverbIR(ctx, seconds, decay) {
    const sr = ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * seconds));
    const buf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      const rnd = lcg(12345 + ch * 777);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const n = rnd();
        lp += 0.35 * (n - lp);
        d[i] = lp * Math.pow(1 - t, decay) * (i < sr * 0.004 ? i / (sr * 0.004) : 1);
      }
    }
    return buf;
  }

  /* ============================================================
     5. CHANNEL STRIP + MASTER + BUSES
     ============================================================ */
  const EQ_BANDS = [
    { type: 'lowshelf', f: 80, q: 0.7, label: 'LOW', freq: '80' },
    { type: 'peaking', f: 400, q: 1.0, label: 'L-MID', freq: '400' },
    { type: 'peaking', f: 2200, q: 1.0, label: 'H-MID', freq: '2.2k' },
    { type: 'highshelf', f: 9000, q: 0.7, label: 'HIGH', freq: '9k' },
  ];
  const MASTER_EQ_BANDS = [
    { type: 'lowshelf', f: 100, q: 0.7, label: 'LOW', freq: '100' },
    { type: 'peaking', f: 1000, q: 0.9, label: 'MID', freq: '1k' },
    { type: 'highshelf', f: 6000, q: 0.7, label: 'HIGH', freq: '6k' },
  ];

  function createStrip(ctx, track, buses, offline) {
    const input = ctx.createGain();
    // v7: Filter plugin insert with true dry/wet mix — neutral (dry only) until its rack slot is ON
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 20000; filt.Q.value = 0.7;
    const filtWet = ctx.createGain(); filtWet.gain.value = 0;
    const filtDry = ctx.createGain(); filtDry.gain.value = 1;
    const tapeIn = ctx.createGain();
    input.connect(filt); filt.connect(filtWet); filtWet.connect(tapeIn);
    input.connect(filtDry); filtDry.connect(tapeIn);
    // Tape / Color stage with dry/wet mix (SAT drive + auto gain comp · bitcrush · wow/flutter at output)
    const sat = ctx.createWaveShaper(); sat.oversample = '2x';
    const satComp = ctx.createGain();
    const crush = ctx.createWaveShaper(); crush.oversample = 'none';
    const tapeWet = ctx.createGain(); tapeWet.gain.value = 0;
    const tapeDry = ctx.createGain(); tapeDry.gain.value = 1;
    const tapeOut = ctx.createGain();
    tapeIn.connect(sat); sat.connect(satComp); satComp.connect(crush); crush.connect(tapeWet); tapeWet.connect(tapeOut);
    tapeIn.connect(tapeDry); tapeDry.connect(tapeOut);
    // 4-band EQ (per-band frequency / Q / type are live-editable)
    const eq = EQ_BANDS.map(b => {
      const f = ctx.createBiquadFilter();
      f.type = b.type; f.frequency.value = b.f; f.Q.value = b.q; f.gain.value = 0;
      return f;
    });
    const dry = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.knee.value = 6; comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.14;
    const compGain = ctx.createGain(); compGain.gain.value = 0;
    const sum = ctx.createGain();
    const gate = ctx.createGain();
    const fader = ctx.createGain();
    const pan = ctx.createStereoPanner();
    const wowDelay = ctx.createDelay(0.1); wowDelay.delayTime.value = 0.012;
    const wowLfo1 = ctx.createOscillator(); wowLfo1.frequency.value = 0.55;
    const wowG1 = ctx.createGain(); wowG1.gain.value = 0;
    const wowLfo2 = ctx.createOscillator(); wowLfo2.frequency.value = 5.6;
    const wowG2 = ctx.createGain(); wowG2.gain.value = 0;
    const revSend = ctx.createGain(); revSend.gain.value = 0;
    const dlySend = ctx.createGain(); dlySend.gain.value = 0;

    tapeOut.connect(eq[0]); eq[0].connect(eq[1]); eq[1].connect(eq[2]); eq[2].connect(eq[3]);
    // v9: EQ wet/bypass crossfade pair — a band type swap (LP↔HP etc.) briefly bypasses the chain so it never pops
    const eqWet = ctx.createGain(); eqWet.gain.value = 1;
    const eqBypass = ctx.createGain(); eqBypass.gain.value = 0;
    const eqOut = ctx.createGain();
    eq[3].connect(eqWet); eqWet.connect(eqOut);
    tapeOut.connect(eqBypass); eqBypass.connect(eqOut);
    eqOut.connect(dry); dry.connect(sum);
    eqOut.connect(comp); comp.connect(compGain); compGain.connect(sum);
    sum.connect(gate); gate.connect(fader); fader.connect(pan); pan.connect(wowDelay); wowDelay.connect(buses.masterIn);
    wowLfo1.connect(wowG1); wowG1.connect(wowDelay.delayTime);
    wowLfo2.connect(wowG2); wowG2.connect(wowDelay.delayTime);
    try { wowLfo1.start(); wowLfo2.start(); } catch (_) {}

    // v7: per-track REVERB insert (send amount · decay via IR · pre-delay)
    // v9: revPre → revConv is wired on demand only while the reverb slot sends signal (iPhone CPU saver)
    const revPre = ctx.createDelay(0.3); revPre.delayTime.value = 0.02;
    const revConv = ctx.createConvolver();
    const revReturn = ctx.createGain(); revReturn.gain.value = 0.85;
    pan.connect(revSend); revSend.connect(revPre); revConv.connect(revReturn); revReturn.connect(buses.masterIn);

    // v7: per-track DELAY insert (send amount · synced time · feedback · tone lowpass)
    const dly = ctx.createDelay(2.2); dly.delayTime.value = 0.3;
    const dlyTone = ctx.createBiquadFilter(); dlyTone.type = 'lowpass'; dlyTone.frequency.value = 3200; dlyTone.Q.value = 0.5;
    const dlyWet = ctx.createGain(); dlyWet.gain.value = 0.8;
    const dlyFb = ctx.createGain(); dlyFb.gain.value = 0;
    pan.connect(dlySend); dlySend.connect(dly); dly.connect(dlyTone); dlyTone.connect(dlyWet); dlyWet.connect(buses.masterIn);
    dlyTone.connect(dlyFb); dlyFb.connect(dly);

    let analyser = null;
    if (!offline) {
      analyser = ctx.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = 0.2;
      pan.connect(analyser);
    }
    const nodes = [input, filt, filtWet, filtDry, tapeIn, sat, satComp, crush, tapeWet, tapeDry, tapeOut,
      eqWet, eqBypass, eqOut, dry, comp, compGain, sum, gate, fader, pan, wowDelay, wowG1, wowG2,
      revSend, revPre, revConv, revReturn, dlySend, dly, dlyTone, dlyWet, dlyFb];
    nodes.push.apply(nodes, eq);
    if (analyser) nodes.push(analyser);
    return { id: track.id, input, filt, filtWet, filtDry, tapeWet, tapeDry, sat, satComp, crush, eq, eqWet, eqBypass, eqOut,
      dry, comp, compGain, sum, gate, fader, pan, wowDelay, wowLfo1, wowLfo2, wowG1, wowG2,
      revSend, revPre, revConv, revReturn, dlySend, dly, dlyTone, dlyWet, dlyFb, analyser,
      _nodes: nodes, _oscs: [wowLfo1, wowLfo2], _offline: !!offline,
      _snap: '', _irSec: 0, _irCache: null, _revOn: false, _satDb: null, _crushAmt: null, _filtSwapSeq: 0, _eqTimer: null, _eqPending: null };
  }

  /** v9: switch one/several EQ band types behind a ~30ms overall EQ bypass crossfade (no coefficient-change pop). */
  function scheduleEqTypeSwap(strip, i, ty) {
    if (!strip._eqPending) strip._eqPending = {};
    strip._eqPending[i] = ty;
    if (strip._eqTimer) return;
    const now = strip.input.context.currentTime;
    try {
      strip.eqWet.gain.cancelScheduledValues(now); strip.eqBypass.gain.cancelScheduledValues(now);
      strip.eqWet.gain.setTargetAtTime(0, now, 0.004); strip.eqBypass.gain.setTargetAtTime(1, now, 0.004);
    } catch (_) {}
    strip._eqTimer = setTimeout(() => {
      strip._eqTimer = null;
      const pend = strip._eqPending || {}; strip._eqPending = null;
      try {
        for (const k of Object.keys(pend)) strip.eq[+k].type = pend[k];
        const t = strip.input.context.currentTime;
        strip.eqWet.gain.setTargetAtTime(1, t, 0.006); strip.eqBypass.gain.setTargetAtTime(0, t, 0.006);
      } catch (_) {}
    }, 30);
  }

  const DELAY_DIV = { '1/4': 1, '1/8': 0.5, '1/16': 0.25, '1/8d': 0.75 };
  const EQ_TYPES_VALID = ['lowshelf', 'highshelf', 'peaking', 'lowpass', 'highpass'];

  function updateStrip(strip, track, info, force) {
    const fx = track.fx || {};
    const eq = fx.eq || [0, 0, 0, 0];
    const eqBands = Array.isArray(fx.eqBands) && fx.eqBands.length === 4 ? fx.eqBands : null;
    const comp = Object.assign({ on: false, thr: -18, ratio: 3, atk: 10, rel: 140, makeup: 0, knee: 6 }, fx.comp || {});
    const bypass = !!fx.bypass;
    // v7: plugin rack — a plugin only affects the sound when its slot is inserted AND ON
    const hasRack = Array.isArray(fx.rack);
    const fxOn = type => !hasRack || fx.rack.some(s => s && s.type === type && s.on !== false);
    const eqOn = !bypass && fxOn('eq');
    const compSlot = !bypass && fxOn('comp');
    const tapeOn = !bypass && fxOn('tape');
    const revOn = !bypass && fxOn('reverb');
    const dlyOn = !bypass && fxOn('delay');
    const filtOn = !bypass && fxOn('filter');
    const ff = Object.assign({ type: 'lowpass', freq: 18000, q: 0.7, mix: 1 }, fx.filter || {});
    const beatDur = info.beatDur || 60 / (((window.Store && Store.project && Store.project.bpm) || 90));
    const audible = !track.mute && (info.ignoreSolo || !info.anySolo || track.solo);
    const rackSig = hasRack ? fx.rack.map(s => s.type + (s.on === false ? '0' : '1')).join(',') : '*';
    const snap = JSON.stringify([fx.sat, fx.crush, fx.wow, fx.tapeMix, eq, eqBands, comp, fx.reverb, fx.reverbDecay, fx.reverbPre, fx.delay, fx.delayDiv, fx.delayFb, fx.delayTone, bypass, ff.type, ff.freq, ff.q, ff.mix, rackSig, Math.round(beatDur * 10000), track.volDb, track.pan, audible]);
    if (!force && strip._snap === snap) return;
    strip._snap = snap;

    // v9: live parameter changes glide (setTargetAtTime ~12ms) instead of jumping .value → no zipper noise.
    // Offline renders / first graph build still assign directly so the very first sample is already at target.
    const smooth = !force && !strip._offline;
    const now = strip.input.context.currentTime;
    const K = 0.012;
    const setP = (p, v, tc) => { try { if (smooth) p.setTargetAtTime(v, now, tc == null ? K : tc); else p.value = v; } catch (_) { try { p.value = v; } catch (__) {} } };

    // ---- Filter insert (true dry/wet) ----
    if (strip.filt) {
      const fMix = filtOn ? clamp(ff.mix == null ? 1 : ff.mix, 0, 1) : 0;
      setP(strip.filtWet.gain, fMix);
      setP(strip.filtDry.gain, 1 - fMix);
      const wantType = filtOn ? (['lowpass', 'highpass', 'bandpass'].includes(ff.type) ? ff.type : 'lowpass') : 'lowpass';
      const wantFreq = filtOn ? clamp(+ff.freq || 18000, 40, 20000) : 20000;
      const wantQ = filtOn ? clamp(+ff.q == null ? 0.7 : +ff.q, 0.2, 20) : 0.7;
      if (strip.filt.type !== wantType) {
        if (smooth) {
          // brief dry crossfade, then swap the biquad type while muted → LP↔HP switch never pops
          const seq = ++strip._filtSwapSeq;
          try {
            strip.filtWet.gain.cancelScheduledValues(now); strip.filtDry.gain.cancelScheduledValues(now);
            strip.filtWet.gain.setTargetAtTime(0, now, 0.004); strip.filtDry.gain.setTargetAtTime(1, now, 0.004);
          } catch (_) {}
          setTimeout(() => {
            if (strip._filtSwapSeq !== seq) return;
            try {
              strip.filt.type = wantType;
              const t = strip.input.context.currentTime;
              strip.filt.frequency.setTargetAtTime(wantFreq, t, 0.006);
              strip.filt.Q.setTargetAtTime(wantQ, t, 0.006);
              strip.filtWet.gain.setTargetAtTime(fMix, t, 0.006); strip.filtDry.gain.setTargetAtTime(1 - fMix, t, 0.006);
            } catch (_) {}
          }, 30);
        } else {
          strip.filt.type = wantType;
          strip.filt.frequency.value = wantFreq; strip.filt.Q.value = wantQ;
        }
      } else {
        setP(strip.filt.frequency, wantFreq);
        setP(strip.filt.Q, wantQ);
      }
    }
    // ---- Tape / Color insert (SAT drive + compensation, crush, wow, dry/wet) ----
    // v9: WaveShaper curves are ONLY rebuilt when their numeric drive/crush setting actually changed
    const satDb = tapeOn ? clamp(fx.sat || 0, 0, 24) : 0;
    if (strip._satDb !== satDb) { strip._satDb = satDb; strip.sat.curve = makeSatCurve(satDb); }
    setP(strip.satComp.gain, satDb > 0.05 ? 1 / Math.sqrt(Math.pow(10, satDb / 20)) : 1);
    const crushAmt = tapeOn ? (fx.crush || 0) : 0;
    if (strip._crushAmt !== crushAmt) { strip._crushAmt = crushAmt; strip.crush.curve = makeCrushCurve(crushAmt); }
    const tMix = tapeOn ? clamp(fx.tapeMix == null ? 1 : fx.tapeMix, 0, 1) : 0;
    setP(strip.tapeWet.gain, tMix);
    setP(strip.tapeDry.gain, 1 - tMix);
    // ---- 4-band EQ (per-band freq / Q / type live) ----
    for (let i = 0; i < 4; i++) {
      const def = EQ_BANDS[i];
      const band = eqBands ? eqBands[i] : null;
      const ty = band ? (EQ_TYPES_VALID.includes(band.type) ? band.type : def.type) : def.type;
      const bFreq = band ? clamp(+band.freq || def.f, 20, 20000) : def.f;
      const bQ = band ? clamp(band.q == null ? def.q : +band.q, 0.1, 18) : def.q;
      if (strip.eq[i].type !== ty) {
        if (smooth) scheduleEqTypeSwap(strip, i, ty); else strip.eq[i].type = ty;
      }
      setP(strip.eq[i].frequency, bFreq);
      setP(strip.eq[i].Q, bQ);
      setP(strip.eq[i].gain, eqOn ? clamp(+eq[i] || 0, -12, 12) : 0);
    }
    // ---- Compressor (thr · ratio · attack · release · knee · makeup) ----
    setP(strip.comp.threshold, clamp(comp.thr, -60, 0));
    setP(strip.comp.ratio, clamp(comp.ratio, 1, 20));
    setP(strip.comp.attack, clamp(comp.atk, 0, 200) / 1000);
    setP(strip.comp.release, clamp(comp.rel, 5, 1000) / 1000);
    setP(strip.comp.knee, clamp(comp.knee == null ? 6 : comp.knee, 0, 40));
    const on = compSlot && !!comp.on;
    setP(strip.dry.gain, on ? 0 : 1);
    const autoMk = Math.pow(10, ((-clamp(comp.thr, -60, 0)) * (1 - 1 / clamp(comp.ratio, 1, 20)) * 0.28) / 20);
    const userMk = Math.pow(10, clamp(comp.makeup || 0, -18, 18) / 20);
    setP(strip.compGain.gain, on ? autoMk * userMk : 0);
    // ---- fader / pan / gate (mute/solo ≈10ms glide) ----
    setP(strip.gate.gain, audible ? 1 : 0, 0.006);
    setP(strip.fader.gain, dbToLin(clamp(track.volDb == null ? -4 : track.volDb, -60, 12)));
    setP(strip.pan.pan, clamp(track.pan || 0, -1, 1));
    // ---- Reverb insert (send · decay IR · pre-delay) ----
    const revAmt = revOn ? clamp(fx.reverb || 0, 0, 1) * 0.9 : 0;
    setP(strip.revSend.gain, revAmt);
    setP(strip.revPre.delayTime, clamp(fx.reverbPre == null ? 0.02 : fx.reverbPre, 0, 0.25));
    // v9: the per-track convolver is only connected while its slot is ON and send > 0.001 (idle tracks skip convolution CPU)
    const wantRev = revOn && revAmt > 0.001;
    if (wantRev !== !!strip._revOn) {
      strip._revOn = wantRev;
      try { if (wantRev) strip.revPre.connect(strip.revConv); else strip.revPre.disconnect(strip.revConv); } catch (_) {}
    }
    if (revOn && wantRev && strip.revConv) {
      const sec = clamp(fx.reverbDecay == null ? 2.4 : fx.reverbDecay, 0.4, 6);
      const key = Math.round(sec * 10) / 10;
      if (!strip._irCache) strip._irCache = new Map();
      if (strip._irSec !== key) {
        strip._irSec = key;
        let buf = strip._irCache.get(key);
        if (!buf) {
          const cctx = strip.revConv.context || strip.revConv._ctx || null;
          if (cctx && typeof cctx.createBuffer === 'function') { buf = makeReverbIR(cctx, key, 3.2); strip._irCache.set(key, buf); }
        }
        if (buf) strip.revConv.buffer = buf;
      }
    }
    // ---- Delay insert (send · synced time · feedback · tone) ----
    setP(strip.dlySend.gain, dlyOn ? clamp(fx.delay || 0, 0, 1) * 0.8 : 0);
    const div = DELAY_DIV[fx.delayDiv] || 0.5;
    setP(strip.dly.delayTime, clamp(beatDur * div, 0.02, 2.1));
    setP(strip.dlyFb.gain, dlyOn ? clamp(fx.delayFb == null ? 0.36 : fx.delayFb, 0, 0.85) : 0);
    setP(strip.dlyTone.frequency, clamp(fx.delayTone || 3200, 400, 16000));
    // ---- Wow / Flutter (tape pitch wobble at strip output) ----
    if (!smooth) strip.wowDelay.delayTime.value = 0.012;
    const wow = tapeOn ? clamp(fx.wow || 0, 0, 1) * tMix : 0;
    setP(strip.wowG1.gain, wow * 0.0032);
    setP(strip.wowG2.gain, wow * 0.0014);
  }

  function createMaster(ctx, m, destination, live) {
    m = m || {};
    const masterIn = ctx.createGain();
    const fader = ctx.createGain(); fader.gain.value = dbToLin(m.volDb == null ? 0 : m.volDb);
    const eq = MASTER_EQ_BANDS.map(b => {
      const f = ctx.createBiquadFilter(); f.type = b.type; f.frequency.value = b.f; f.Q.value = b.q; f.gain.value = 0; return f;
    });
    const glue = ctx.createDynamicsCompressor();
    glue.knee.value = 6;
    const makeup = ctx.createGain();
    // v9: pre-scale by 1/WARMTH_DOM so the warmth curve covers ±3 (see makeWarmthCurve)
    const warmPre = ctx.createGain(); warmPre.gain.value = 1 / WARMTH_DOM;
    const warmth = ctx.createWaveShaper(); warmth.oversample = '2x';
    const drive = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.knee.value = 0;
    const ceil = ctx.createWaveShaper(); ceil.oversample = '2x';
    const fxGain = ctx.createGain();
    const bypassGain = ctx.createGain(); bypassGain.gain.value = 0;
    const masterOut = ctx.createGain();
    masterIn.connect(fader);
    fader.connect(eq[0]); eq[0].connect(eq[1]); eq[1].connect(eq[2]);
    eq[2].connect(glue); glue.connect(makeup); makeup.connect(warmPre); warmPre.connect(warmth); warmth.connect(drive);
    drive.connect(limiter); limiter.connect(ceil); ceil.connect(fxGain); fxGain.connect(masterOut);
    fader.connect(bypassGain); bypassGain.connect(masterOut);
    masterOut.connect(destination);
    let analyser = null;
    if (live) { analyser = ctx.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = 0.15; masterOut.connect(analyser); }
    const nodes = [masterIn, fader, glue, makeup, warmPre, warmth, drive, limiter, ceil, fxGain, bypassGain, masterOut].concat(eq);
    if (analyser) nodes.push(analyser);
    return { masterIn, fader, eq, glue, makeup, warmPre, warmth, drive, limiter, ceil, fxGain, bypassGain, masterOut, analyser,
      _nodes: nodes, _live: !!live, _snap: '', _warmthW: null, _ceilC: null };
  }

  function updateMaster(master, m, force) {
    m = m || {};
    const c = Object.assign({ thr: -18, ratio: 2.5, atk: 30, rel: 180, makeup: 1.5 }, m.comp || {});
    const eq = m.eq || [0, 0, 0];
    const snap = JSON.stringify([m.volDb, eq, c, m.warmth, m.drive, m.ceiling, m.limRel, m.bypass]);
    if (!force && master._snap === snap) return;
    master._snap = snap;
    // v9: glide live master moves (~12ms) instead of jumping .value → no zipper noise
    const smooth = !force && !!master._live;
    const now = master.fader.context.currentTime;
    const K = 0.012;
    const setP = (p, v, tc) => { try { if (smooth) p.setTargetAtTime(v, now, tc == null ? K : tc); else p.value = v; } catch (_) { try { p.value = v; } catch (__) {} } };
    setP(master.fader.gain, dbToLin(clamp(m.volDb == null ? 0 : m.volDb, -60, 12)));
    for (let i = 0; i < 3; i++) setP(master.eq[i].gain, clamp(+eq[i] || 0, -12, 12));
    setP(master.glue.threshold, clamp(c.thr, -60, 0));
    setP(master.glue.ratio, clamp(c.ratio, 1, 20));
    setP(master.glue.attack, clamp(c.atk, 0, 200) / 1000);
    setP(master.glue.release, clamp(c.rel, 5, 1000) / 1000);
    setP(master.makeup.gain, dbToLin(clamp(c.makeup, -12, 24)));
    // v9: rebuild the 4096-point WaveShaper curves ONLY when their numeric setting actually changed
    const wVal = clamp(m.warmth == null ? 0.14 : m.warmth, 0, 1);
    if (master._warmthW !== wVal) { master._warmthW = wVal; master.warmth.curve = makeWarmthCurve(wVal); }
    setP(master.drive.gain, dbToLin(clamp(m.drive == null ? 0 : m.drive, -12, 12)));
    const cVal = clamp(m.ceiling == null ? -1 : m.ceiling, -12, 0);
    setP(master.limiter.threshold, cVal);
    setP(master.limiter.release, clamp(m.limRel == null ? 80 : m.limRel, 10, 500) / 1000);
    if (master._ceilC !== cVal) { master._ceilC = cVal; master.ceil.curve = makeCeilingCurve(cVal); }
    setP(master.fxGain.gain, m.bypass ? 0 : 1, 0.006);
    setP(master.bypassGain.gain, m.bypass ? 1 : 0, 0.006);
  }

  function buildBuses(ctx, masterIn, bpm) {
    const reverbIn = ctx.createGain();
    const delayIn = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = makeReverbIR(ctx, 2.4, 3.2);
    const revReturn = ctx.createGain(); revReturn.gain.value = 0.85;
    // v9: reverbIn → conv wired on demand by scheduleAudioClip (only when a clip actually sends reverb)
    conv.connect(revReturn); revReturn.connect(masterIn);
    const delay = ctx.createDelay(2.2);
    delay.delayTime.value = clamp((60 / (bpm || 90)) * 0.75, 0.02, 2.0);
    const delayWet = ctx.createGain(); delayWet.gain.value = 0.8;
    const fb = ctx.createGain(); fb.gain.value = 0.36;
    const fbLp = ctx.createBiquadFilter(); fbLp.type = 'lowpass'; fbLp.frequency.value = 3200;
    delayIn.connect(delay); delay.connect(delayWet); delayWet.connect(masterIn);
    delay.connect(fbLp); fbLp.connect(fb); fb.connect(delay);
    return { masterIn, reverbIn, delayIn, delay, conv, delayWet, _revOn: false,
      _nodes: [reverbIn, delayIn, conv, revReturn, delay, delayWet, fb, fbLp] };
  }

  function buildGraph(ctx, project, destination, opts) {
    opts = opts || {};
    const offline = !!opts.offline;
    const master = createMaster(ctx, project.master, destination, !!opts.live);
    updateMaster(master, project.master, true);
    const buses = buildBuses(ctx, master.masterIn, project.bpm);
    const anySolo = project.tracks.some(t => t.solo);
    const info = { anySolo, ignoreSolo: !!opts.ignoreSolo, beatDur: 60 / (project.bpm || 90) };
    const strips = new Map();
    for (const t of project.tracks) {
      const s = createStrip(ctx, t, buses, offline);
      updateStrip(s, t, info, true);
      strips.set(t.id, s);
    }
    return { master, buses, strips, anySolo, ignoreSolo: !!opts.ignoreSolo, trackSig: project.tracks.map(t => t.id + ':' + t.type).join(',') };
  }

  /* ============================================================
     6. PERFORMANCE FX (XY Creative Pad) — shared live / offline
     ============================================================ */
  function createPerf(ctx, out, beatDur) {
    const inp = ctx.createGain();
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 20000; filter.Q.value = 0.7;
    const tapeDelay = ctx.createDelay(0.6); tapeDelay.delayTime.value = 0.004;
    const tapeGain = ctx.createGain(); tapeGain.gain.value = 1;
    const wow1 = ctx.createOscillator(); wow1.frequency.value = 0.9;
    const wowG = ctx.createGain(); wowG.gain.value = 0;
    const wow2 = ctx.createOscillator(); wow2.frequency.value = 5.5;
    const wowG2 = ctx.createGain(); wowG2.gain.value = 0;
    const stDry = ctx.createGain(); stDry.gain.value = 1;
    const stDelay = ctx.createDelay(2.2); stDelay.delayTime.value = 0.2;
    const stWet = ctx.createGain(); stWet.gain.value = 0;
    const stFb = ctx.createGain(); stFb.gain.value = 0;
    const sum = ctx.createGain();
    // v9: the 4.0s WASH convolver allocates its IR and gets wired only while washWet > 0 (iPhone CPU saver)
    const washConv = ctx.createConvolver();
    const washTone = ctx.createBiquadFilter(); washTone.type = 'lowpass'; washTone.frequency.value = 18000;
    const washWet = ctx.createGain(); washWet.gain.value = 0;

    inp.connect(filter); filter.connect(tapeDelay); tapeDelay.connect(tapeGain);
    tapeGain.connect(stDry); stDry.connect(sum);
    tapeGain.connect(stDelay); stDelay.connect(stWet); stWet.connect(sum);
    stDelay.connect(stFb); stFb.connect(stDelay);
    wow1.connect(wowG); wowG.connect(tapeDelay.delayTime);
    wow2.connect(wowG2); wowG2.connect(tapeDelay.delayTime);
    sum.connect(out);
    // sum → washConv is wired on demand by setWashActive()
    washConv.connect(washTone); washTone.connect(washWet); washWet.connect(out);
    try { wow1.start(); wow2.start(); } catch (_) {}
    const nodes = [inp, filter, tapeDelay, tapeGain, wowG, wowG2, stDry, stDelay, stWet, stFb, sum, washConv, washTone, washWet, out];
    return { inp, filter, tapeDelay, tapeGain, wowG, wowG2, stDry, stDelay, stWet, stFb, sum, washConv, washTone, washWet, out,
      beatDur: beatDur || 0.5, _washOn: false, _oscs: [wow1, wow2], _nodes: nodes };
  }

  /** v9: connect the WASH convolver (building its 4s IR on first use) only when the wash send is actually open. */
  function ensureWashOn(p) {
    if (!p || p._washOn) return;
    p._washOn = true;
    try {
      if (!p.washConv.buffer) p.washConv.buffer = makeReverbIR(p.washConv.context, 4.0, 1.4);
      p.sum.connect(p.washConv);
    } catch (_) {}
  }
  function setWashActive(p, on) {
    if (!p) return;
    if (on) { ensureWashOn(p); return; }
    if (!p._washOn) return;
    p._washOn = false;
    try { p.sum.disconnect(p.washConv); } catch (_) {}
  }

  function perfValues(mode, x, y, active, beatDur) {
    x = clamp(x, 0, 1); y = clamp(y, 0, 1);
    const v = {
      cutoff: 20000, q: 0.7,
      tapeGain: 1, tapeDelayBase: 0.004, wow1: 0, wow2: 0,
      stDry: 1, stWet: 0, stFb: 0, stTime: 0.2,
      washWet: 0, washTone: 18000,
    };
    if (active) {
      if (mode === 'filter') {
        v.cutoff = 80 * Math.pow(18000 / 80, x);
        v.q = 0.7 + y * y * 10;
      } else if (mode === 'tape') {
        v.cutoff = 120 + 12000 * Math.exp(-x * 4.6);
        v.q = 1.1;
        v.tapeGain = 1 - 0.72 * Math.pow(x, 1.25);
        v.tapeDelayBase = 0.004 + x * 0.11;
        v.wow1 = 0.0005 + y * 0.0035;
        v.wow2 = y * 0.0012;
      } else if (mode === 'stutter') {
        const bd = beatDur || 0.5;
        v.stTime = clamp(bd * Math.pow(0.5, x * 3), 0.02, 1.5);
        v.stWet = 0.25 + 0.6 * y;
        v.stDry = 1 - v.stWet * 0.9;
        // keep the repeat loop decaying (sum of repeats ≤ 2×) so the wet signal cannot build up without bound
        v.stFb = 0.22 + 0.28 * y;
      } else if (mode === 'wash') {
        v.washWet = x * 0.95;
        v.washTone = 900 * Math.pow(20, y);
      }
    }
    return v;
  }

  function applyPerfLive(p, mode, x, y, active, tc) {
    const v = perfValues(mode, x, y, active, p.beatDur);
    const t = p.filter.context.currentTime, k = tc == null ? 0.035 : tc;
    p.filter.frequency.setTargetAtTime(v.cutoff, t, k);
    p.filter.Q.setTargetAtTime(v.q, t, k);
    p.tapeGain.gain.setTargetAtTime(v.tapeGain, t, k);
    p.tapeDelay.delayTime.setTargetAtTime(v.tapeDelayBase, t, k);
    p.wowG.gain.setTargetAtTime(v.wow1, t, k);
    p.wowG2.gain.setTargetAtTime(v.wow2, t, k);
    p.stDry.gain.setTargetAtTime(v.stDry, t, k);
    p.stWet.gain.setTargetAtTime(v.stWet, t, k);
    p.stFb.gain.setTargetAtTime(v.stFb, t, k);
    p.stDelay.delayTime.setTargetAtTime(v.stTime, t, 0.01);
    p.washWet.gain.setTargetAtTime(v.washWet, t, k);
    p.washTone.frequency.setTargetAtTime(v.washTone, t, k);
    setWashActive(p, v.washWet > 0.001);
  }

  function applyPerfAt(p, mode, x, y, active, when) {
    const v = perfValues(mode, x, y, active, p.beatDur);
    p.filter.frequency.setValueAtTime(v.cutoff, when);
    p.filter.Q.setValueAtTime(v.q, when);
    p.tapeGain.gain.setValueAtTime(v.tapeGain, when);
    p.tapeDelay.delayTime.setValueAtTime(v.tapeDelayBase, when);
    p.wowG.gain.setValueAtTime(v.wow1, when);
    p.wowG2.gain.setValueAtTime(v.wow2, when);
    p.stDry.gain.setValueAtTime(v.stDry, when);
    p.stWet.gain.setValueAtTime(v.stWet, when);
    p.stFb.gain.setValueAtTime(v.stFb, when);
    p.stDelay.delayTime.setValueAtTime(v.stTime, when);
    p.washWet.gain.setValueAtTime(v.washWet, when);
    p.washTone.frequency.setValueAtTime(v.washTone, when);
    // offline: connection is structural (set up before startRendering) — once any point uses WASH, wire it once
    if (v.washWet > 0.001) ensureWashOn(p);
  }

  function evalAuto(points, b) {
    const n = points.length;
    if (!n) return { active: false, x: 0, y: 0 };
    if (b < points[0].beat) return { active: false, x: 0, y: 0 };
    if (b >= points[n - 1].beat) { const l = points[n - 1]; return { active: !!l.on, x: l.x, y: l.y }; }
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (points[mid].beat <= b) lo = mid; else hi = mid; }
    const a = points[lo], c = points[hi];
    const t = (b - a.beat) / Math.max(1e-6, c.beat - a.beat);
    if (a.on && c.on) return { active: true, x: U.lerp(a.x, c.x, clamp(t, 0, 1)), y: U.lerp(a.y, c.y, clamp(t, 0, 1)) };
    if (a.on && !c.on) return { active: true, x: a.x, y: a.y };
    return { active: false, x: 0, y: 0 };
  }

  /* ============================================================
     6b. OUTPUT SAFETY CEILING — sits AFTER the performance FX so XY sweeps
     (resonant filter, stutter feedback, reverb wash) can never push the
     live output or exported WAV above the master ceiling / 0 dBFS.
     ============================================================ */
  function updateSafety(safety, ceilingDb) {
    const c = clamp(ceilingDb == null ? -1 : ceilingDb, -12, 0);
    if (!safety || safety._ceil === c) return;
    safety._ceil = c;
    safety.comp.threshold.value = c - 1.0;
    safety.ceil.curve = makeCeilingCurve(c);
  }
  function createSafety(ctx, destination, ceilingDb) {
    const comp = ctx.createDynamicsCompressor();
    comp.ratio.value = 20; comp.attack.value = 0.001; comp.knee.value = 0; comp.release.value = 0.08;
    const ceil = ctx.createWaveShaper(); ceil.oversample = '2x';
    const out = ctx.createGain();
    comp.connect(ceil); ceil.connect(out); out.connect(destination);
    const safety = { input: comp, comp, ceil, out, _ceil: null };
    updateSafety(safety, ceilingDb);
    return safety;
  }

  /* ============================================================
     7. LIVE ENGINE
     ============================================================ */
  let live = null;

  /** v9: fully tear down an audio graph before rebuilding it — stop every strip wow-LFO and disconnect all its nodes
      so repeated add/delete/reorder never leaks oscillators or dead nodes. */
  function disposeGraph(graph) {
    if (!graph) return;
    try {
      for (const s of graph.strips.values()) {
        for (const o of (s._oscs || [])) { try { o.stop(); } catch (_) {} }
        for (const n of (s._nodes || [])) { try { n.disconnect(); } catch (_) {} }
      }
    } catch (_) {}
    try { for (const n of ((graph.master && graph.master._nodes) || [])) { try { n.disconnect(); } catch (_) {} } } catch (_) {}
    try { for (const n of ((graph.buses && graph.buses._nodes) || [])) { try { n.disconnect(); } catch (_) {} } } catch (_) {}
  }

  function disposeLive() {
    if (!live) return;
    try {
      for (const o of (live.perf._oscs || [])) { try { o.stop(); } catch (_) {} }
      for (const n of (live.perf._nodes || [])) { try { n.disconnect(); } catch (_) {} }
    } catch (_) {}
    disposeGraph(live.graph);
    try { if (live.safety) { live.safety.out.disconnect(); live.safety.comp.disconnect(); live.safety.ceil.disconnect(); } } catch (_) {}
    live = null;
    bendVoices.clear(); liveBend = 0;
  }

  function ac() {
    if (live) return live.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC({ latencyHint: 'interactive' });
    const bpm = (window.Store && Store.project && Store.project.bpm) || 90;
    const project = (window.Store && Store.project) || { bpm, master: {}, tracks: [] };
    const masterCeil = project.master ? project.master.ceiling : -1;
    const safety = createSafety(ctx, ctx.destination, masterCeil);
    const perf = createPerf(ctx, safety.input, 60 / bpm);
    const graph = buildGraph(ctx, project, perf.inp, { live: true, offline: false, ignoreSolo: false });
    live = { ctx, perf, graph, chokes: new Map(), safety };
    try { ctx.onstatechange = () => { if (ctx.state === 'running' && window.App && App.updateTransport) { try { App.updateTransport(); } catch (_) {} } }; } catch (_) {}
    if (ctx.state === 'suspended') { ctx.resume().catch(() => {}); }
    return ctx;
  }

  /** v7: synchronous iOS Safari / PWA audio unlock — call INSIDE a user gesture.
      Resumes the AudioContext (does not await) and plays a 1-sample silent buffer to open the output path. */
  function unlock() {
    let a = null;
    try { a = ac(); } catch (_) { return null; }
    try { if (a.state !== 'running' && a.resume) { const pr = a.resume(); if (pr && pr.catch) pr.catch(() => {}); } } catch (_) {}
    try {
      const now = (window.performance ? performance.now() : Date.now());
      if (!unlock._last || now - unlock._last > 350) {
        unlock._last = now;
        const b = a.createBuffer(1, 1, a.sampleRate);
        const src = a.createBufferSource();
        src.buffer = b; src.connect(a.destination);
        try { src.start(0); } catch (_) {}
      }
    } catch (_) {}
    return a;
  }

  function sync(project) {
    project = project || (window.Store && Store.project);
    if (!live || !project) return;
    updateSafety(live.safety, project.master ? project.master.ceiling : -1);
    const sig = project.tracks.map(t => t.id + ':' + t.type).join(',');
    if (sig !== live.graph.trackSig) {
      const ctx = live.ctx;
      // v9: stop old wow LFOs + disconnect every old strip/master/bus node before building the replacement graph
      disposeGraph(live.graph);
      const graph = buildGraph(ctx, project, live.perf.inp, { live: true, offline: false, ignoreSolo: false });
      live.graph = graph;
      live.perf.beatDur = 60 / project.bpm;
    } else {
      const info = { anySolo: project.tracks.some(t => t.solo), ignoreSolo: false, beatDur: 60 / (project.bpm || 90) };
      for (const t of project.tracks) {
        const s = live.graph.strips.get(t.id);
        if (s) updateStrip(s, t, info);
      }
      updateMaster(live.graph.master, project.master);
      const bd = 60 / project.bpm;
      live.perf.beatDur = bd;
      try { live.graph.buses.delay.delayTime.setTargetAtTime(clamp(bd * 0.75, 0.02, 2.0), live.ctx.currentTime, 0.04); } catch (_) {}
    }
  }

  function liveStrip(trackId) {
    if (!live) return null;
    return live.graph.strips.get(trackId) || null;
  }

  function triggerTrack(ctx, out, track, pitch, vel, when, durSec, liveChoke) {
    if (!out) return null;
    if (track.type === 'drum') {
      const pad = clamp(Math.round(pitch) - 36, 0, 15);
      return playDrumAt(ctx, out, track, pad, vel, when, { liveChoke: !!liveChoke });
    }
    if (track.type === 'sampler') return startSamplerAt(ctx, out, track, pitch, vel, when, durSec);
    return startSynth(ctx, out, track.preset || 'grand', pitch, vel, when, durSec);
  }

  function preview(track, pitch, vel, dur) {
    const ctx = ac();
    sync();
    let out = live.graph.master.masterIn;
    if (track) { const s = liveStrip(track.id); if (s) out = s.input; }
    const liveChoke = !track || track.type === 'drum';
    const when = ctx.currentTime + 0.005;
    // dur === undefined → short tap (0.28s) · dur === null → held until release()
    const d = dur === undefined ? 0.28 : dur;
    // v11 fix: with no target track (empty project / armed drum or vocal) the free piano plays the
    // preset selected in the piano UI (Store.ui.preset) — was a hard-coded grand piano, which made
    // every preset chip look like it "didn't apply".
    const fb = (window.Store && Store.ui && Store.ui.preset) || 'grand';
    return triggerTrack(ctx, out, track || { type: 'synth', preset: fb }, pitch, vel, when, d, liveChoke);
  }

  /* ============================================================
     8. AUDIO CLIP SCHEDULING + OFFLINE RENDER + WAV
     ============================================================ */
  /** Voice tone shaper — 3-band formant / tilt chain. t ∈ [-1, 1]: − dark/deep · 0 natural · + bright/airy. */
  function buildClipToneChain(ctx, t) {
    t = clamp(t, -1, 1);
    const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 300; low.gain.value = -t * 9;
    const form = ctx.createBiquadFilter(); form.type = 'peaking'; form.frequency.value = 1150; form.Q.value = 0.9; form.gain.value = t * 7;
    const pres = ctx.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 3200; pres.Q.value = 1.2; pres.gain.value = t * 6;
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 5200; air.gain.value = t * 12;
    // output trim so heavy bright (+12dB air) or dark (+9dB low) shaping never clips the voice clip
    const trim = ctx.createGain();
    trim.gain.value = 1 / (1 + 0.55 * Math.max(0, t) + 0.15 * Math.max(0, -t));
    low.connect(form); form.connect(pres); pres.connect(air); air.connect(trim);
    return { input: low, output: trim };
  }

  function clipRateOf(clip) {
    const st = (+clip.pitch || 0) + (+clip.detune || 0) / 100;
    return Math.pow(2, st / 12);
  }

  function scheduleAudioClip(ctx, out, track, clip, when, beatDur, buses, offsetExtra, maxDur) {
    const data = window.Store && Store.audioCache.get(clip.audioId);
    if (!data) return null;
    const semis = +clip.pitch || 0, cents = +clip.detune || 0;
    const rate = clipRateOf(clip); // tape-style: pitch + speed (fine tune in cents)
    let start = clip.inPoint || 0, end = Math.min(clip.outPoint == null ? data.duration : clip.outPoint, data.duration);
    if (offsetExtra) start += offsetExtra * rate; // timeline seconds → buffer seconds
    if (end - start <= 0.01) return null;
    let dur = end - start; // buffer seconds
    if (maxDur && maxDur > 0.05 && maxDur * rate < dur) dur = maxDur * rate;
    let buf, off;
    if (clip.reverse) { buf = Store.revBuffer(data); off = Math.max(0, data.duration - (start + dur)); }
    else { buf = data.buffer; off = start; }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    if (cents && 'detune' in src) { src.playbackRate.value = Math.pow(2, semis / 12); try { src.detune.value = cents; } catch (_) { src.playbackRate.value = rate; } }
    else src.playbackRate.value = rate;
    const g = ctx.createGain();
    const baseGain = clip.gain == null ? 1 : clip.gain;
    // v9: ALWAYS a minimum 4ms micro fade-in/out (linear ramp) even when clip.fadeIn / fadeOut === 0,
    // so trimmed mic clips, loop wraps, resamples and library loops never click at full scale.
    const MIN_FADE = 0.004;
    const fi = clamp(+clip.fadeIn || 0, 0, 30), fo = clamp(+clip.fadeOut || 0, 0, 30);
    const outDur = dur / rate;               // scheduled portion (output seconds)
    const endT = when + outDur;
    const clipOutFull = (Math.max(0, (clip.outPoint == null ? data.duration : clip.outPoint) - (clip.inPoint || 0))) / rate;
    const t0 = when - (offsetExtra ? offsetExtra : 0); // output-time position of the clip's own start
    const fnIn = Math.min(fi, clipOutFull / 2), fnOut = Math.min(fo, clipOutFull / 2);
    const fadeInEnd = t0 + fnIn, fadeOutStart = t0 + clipOutFull - fnOut, clipEndOut = t0 + clipOutFull;
    const envAt = t => {
      let v = baseGain;
      if (fnIn > 0 && t < fadeInEnd) v = Math.min(v, baseGain * clamp((t - t0) / Math.max(0.0001, fadeInEnd - t0), 0, 1));
      if (fnOut > 0 && t > fadeOutStart) v = Math.min(v, baseGain * clamp((clipEndOut - t) / Math.max(0.0001, clipEndOut - fadeOutStart), 0, 1));
      return Math.max(0, v);
    };
    g.gain.value = 0;
    g.gain.setValueAtTime(0, when);
    let curT = when;
    // ---- fade-in: user fade if one is in progress at `when`, else the guaranteed 4ms micro ramp ----
    const g0 = envAt(when);
    const microIn = Math.min(endT, when + MIN_FADE);
    if (fnIn > 0 && fadeInEnd > when + MIN_FADE && g0 < baseGain) {
      g.gain.linearRampToValueAtTime(g0, microIn); curT = microIn;
      const ie = Math.min(fadeInEnd, Math.max(microIn + 0.0005, endT - MIN_FADE));
      if (ie > curT) { g.gain.linearRampToValueAtTime(baseGain, ie); curT = ie; }
    } else {
      g.gain.linearRampToValueAtTime(baseGain, microIn); curT = microIn;
    }
    // ---- fade-out: user fade-out if the clip naturally ends into it, else micro ramp at the scheduled end ----
    const naturalOut = fnOut > 0 && fadeOutStart < endT - 0.0005 && clipEndOut <= endT + 0.02;
    if (naturalOut) {
      const foEnd = Math.max(curT + 0.0005, Math.min(clipEndOut, endT + 0.05));
      const foS = Math.max(curT, Math.min(fadeOutStart, foEnd - 0.0005));
      if (foS > curT + 1e-6) g.gain.setValueAtTime(baseGain, foS);
      g.gain.linearRampToValueAtTime(0, foEnd);
    } else {
      const foS = Math.max(curT, endT - MIN_FADE);
      if (foS > curT + 1e-6) g.gain.setValueAtTime(baseGain, foS);
      g.gain.linearRampToValueAtTime(0, Math.max(foS + 0.0005, endT));
    }
    src.connect(g);
    const tone = clamp(+clip.tone || 0, -100, 100);
    let tail = g;
    if (Math.abs(tone) >= 1) {
      const chain = buildClipToneChain(ctx, tone / 100);
      g.connect(chain.input); tail = chain.output;
    }
    if (clip.reverb && clip.reverb > 0 && buses) {
      const rs = ctx.createGain(); rs.gain.value = clip.reverb * 0.8;
      tail.connect(out); tail.connect(rs); rs.connect(buses.reverbIn);
      // v9: the bus reverb convolver is wired only once a clip actually sends to it (CPU saver)
      try { if (buses.conv && buses._revOn === false) { buses.reverbIn.connect(buses.conv); buses._revOn = true; } } catch (_) {}
    } else {
      tail.connect(out);
    }
    src.start(when, off, dur);
    try { src.stop(when + outDur + 0.05); } catch (_) {}
    const stopFade = now => {
      now = Math.max(ctx.currentTime, now == null ? ctx.currentTime : now);
      try {
        if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(now); else g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0, now, 0.008);
      } catch (_) {}
      try { src.stop(now + 0.035); } catch (_) {}
    };
    return { src, g, endTime: when + outDur, stop(now) { stopFade(now); }, kill(now) { stopFade(now); } };
  }

  async function renderMix(project, opts) {
    opts = opts || {};
    const bpm = project.bpm || 90, beatDur = 60 / bpm;
    let lenBeats = (project.bars || 8) * 4;
    for (const t of project.tracks) {
      for (const c of t.clips || []) {
        if (c.type === 'audio') {
          const raw = Math.max(0, (c.outPoint - c.inPoint || 0));
          const dur = raw / clipRateOf(c);
          lenBeats = Math.max(lenBeats, c.start + dur / beatDur);
        } else {
          for (const n of c.notes || []) lenBeats = Math.max(lenBeats, c.start + n.start + (n.dur || 0.25));
        }
      }
    }
    lenBeats = Math.ceil(lenBeats / 4) * 4;
    const tailSec = 1.8;
    const totalSec = lenBeats * beatDur + tailSec;
    const sr = SR;
    const oac = new OfflineAudioContext(2, Math.ceil(totalSec * sr), sr);
    let dest = oac.destination, perf = null;
    const hasAuto = !!(project.fxAuto && project.fxAuto.points && project.fxAuto.points.length > 0 && project.fxAuto.mode);
    if (hasAuto) {
      const safety = createSafety(oac, oac.destination, project.master ? project.master.ceiling : -1);
      perf = createPerf(oac, safety.input, beatDur);
      dest = perf.inp;
    }
    const graph = buildGraph(oac, project, dest, { offline: true, ignoreSolo: !!opts.ignoreSolo });
    const sw = clamp(project.swing || 0, 0, 0.6);
    let activeTracks = 0;
    for (const track of project.tracks) {
      const strip = graph.strips.get(track.id);
      if (!strip) continue;
      const audible = !track.mute && (opts.ignoreSolo || !graph.anySolo || track.solo);
      if (audible) activeTracks++;
      if (!audible) continue;
      for (const clip of track.clips || []) {
        if (clip.mute) continue;
        if (clip.type === 'audio') {
          scheduleAudioClip(oac, strip.input, track, clip, clip.start * beatDur, beatDur, graph.buses, 0);
        } else {
          const notes = (clip.notes || []).slice().sort((a, b) => a.start - b.start);
          for (const n of notes) {
            const beat = clip.start + n.start;
            if (beat >= lenBeats) continue;
            let when = beat * beatDur;
            if (sw > 0 && Math.round((clip.start + n.start) * 4) % 2 === 1) when += sw * 0.5 * (beatDur / 4);
            const durSec = Math.max(0.03, Math.min(n.dur || 0.25, lenBeats - beat)) * beatDur;
            const vel = n.vel == null ? 0.8 : n.vel;
            if (track.type === 'drum') playDrumAt(oac, strip.input, track, clamp(Math.round(n.pitch) - 36, 0, 15), vel, when, {});
            else if (track.type === 'sampler') startSamplerAt(oac, strip.input, track, n.pitch, vel, when, durSec);
            else startSynth(oac, strip.input, track.preset || 'grand', n.pitch, vel, when, durSec);
          }
        }
      }
    }
    if (perf && hasAuto) {
      const pts = project.fxAuto.points.slice().sort((a, b) => a.beat - b.beat);
      const mode = project.fxAuto.mode || 'filter';
      const step = 0.125;
      const loopBeats = project.loop !== false ? lenBeats : Infinity;
      for (let b = 0; b < lenBeats; b += step) {
        const lb = loopBeats === Infinity ? b : (b % loopBeats);
        const e = evalAuto(pts, lb);
        applyPerfAt(perf, mode, e.x, e.y, e.active, b * beatDur + 0.001);
      }
    }
    const rendered = await oac.startRendering();
    let peak = 0, sumSq = 0, clipCount = 0, nSamp = 0;
    for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
      const d = rendered.getChannelData(ch);
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i]);
        if (a > peak) peak = a;
        if (a >= 0.999) clipCount++;
        sumSq += d[i] * d[i]; nSamp++;
      }
    }
    const rms = Math.sqrt(sumSq / Math.max(1, nSamp));
    return { buffer: rendered, peak, rms, clipCount, duration: totalSec, lenBeats, activeTracks, withPerf: hasAuto };
  }

  /* Warm wooden metronome / count-in click (woodblock feel).
     triangle + sine body with tiny pitch drop, ~2ms attack, ~42ms exponential decay,
     lowpass ~2.4kHz and a comfortable ~0.18 peak — routed straight to ctx.destination so it
     bypasses the master drive/limiter and can never distort or sound piercing on phone speakers.
     accent: 920→620Hz · normal: 680→480Hz */
  function softClick(ctx, when, accent, destination) {
    if (!ctx) return null;
    try {
      when = when == null ? ctx.currentTime + 0.005 : Math.max(ctx.currentTime, when);
      const acc = !!accent;
      const f0 = acc ? 920 : 680, f1 = acc ? 620 : 480;
      const peak = acc ? 0.15 : 0.125; // triangle(.8)+sine(.5) sum → ≈0.18 / 0.15 max
      const dest = destination || ctx.destination;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.Q.value = 0.7;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, when);
      env.gain.linearRampToValueAtTime(peak, when + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0004, when + 0.045);
      env.gain.setValueAtTime(0, when + 0.06);
      env.connect(lp); lp.connect(dest);
      const o1 = ctx.createOscillator(); o1.type = 'triangle';
      o1.frequency.setValueAtTime(f0, when);
      o1.frequency.exponentialRampToValueAtTime(f1, when + 0.036);
      const g1 = ctx.createGain(); g1.gain.value = 0.8;
      o1.connect(g1); g1.connect(env);
      const o2 = ctx.createOscillator(); o2.type = 'sine';
      o2.frequency.setValueAtTime(f0 * 0.5, when);
      o2.frequency.exponentialRampToValueAtTime(f1 * 0.5, when + 0.036);
      const g2 = ctx.createGain(); g2.gain.value = 0.5;
      o2.connect(g2); g2.connect(env);
      o1.start(when); o2.start(when);
      o1.stop(when + 0.075); o2.stop(when + 0.075);
      return { when, endTime: when + 0.075 };
    } catch (_) { return null; }
  }

  function encodeWav(buf) {
    const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate;
    const blockAlign = ch * 2, dataSize = n * blockAlign;
    const ab = new ArrayBuffer(44 + dataSize);
    const v = new DataView(ab);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + dataSize, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * blockAlign, true); v.setUint16(32, blockAlign, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, dataSize, true);
    const chans = [];
    for (let c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
    let o = 44;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < ch; c++) {
        let s = chans[c][i];
        s = s < -1 ? -1 : s > 1 ? 1 : s;
        v.setInt16(o, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7FFF), true);
        o += 2;
      }
    }
    return new Blob([ab], { type: 'audio/wav' });
  }

  window.Engine = {
    SR, PRESETS, PRESET_ORDER, KITS, KIT_ORDER, PAD_NAMES, PAD_GROUPS, GROUP_COLORS, PAD_CHOKE,
    EQ_BANDS, MASTER_EQ_BANDS,
    ac, now() { return ac().currentTime; }, resume() { try { return ac().resume(); } catch (_) {} }, unlock,
    sync, disposeLive, liveStrip, liveMasterIn() { return live ? live.graph.master.masterIn : null; },
    setBend, getBend() { return liveBend; }, buildClipToneChain, clipRateOf, softClick,
    livePerf() { return live ? live.perf : null; },
    liveGraph() { return live ? live.graph : null; },
    get ctx() { return live ? live.ctx : null; },
    presetName(id) { return (PRESETS[id] || PRESETS.grand).name; },
    kitName(id) { return (KITS[id] || KITS.boombap).name; },
    presetList() { return PRESET_ORDER.map(id => Object.assign({ id }, PRESETS[id])); },
    kitList() { return KIT_ORDER.map(id => ({ id, name: KITS[id].name, color: KITS[id].color })); },
    padName(track, pad) {
      if (track && track.slices && track.slices[pad]) return 'SLICE ' + (pad + 1);
      return PAD_NAMES[pad];
    },
    padColor(track, pad) {
      if (track && track.slices && track.slices[pad]) return '#3ee6a8';
      return GROUP_COLORS[PAD_GROUPS[pad]];
    },
    drumBuffer, startSynth, startSamplerAt, playDrumAt, triggerTrack, preview, lastVoice() { return lastVoice; },
    setPerf(mode, x, y, active, tc) { if (live) applyPerfLive(live.perf, mode, x, y, active, tc); },
    resetPerf() { if (live) applyPerfLive(live.perf, null, 0, 0, false, 0.05); },
    makeReverbIR, makeSatCurve, makeCrushCurve, makeWarmthCurve, makeCeilingCurve,
    renderMix, encodeWav, scheduleAudioClip, evalAuto, buildGraph,
    perfValues, applyPerfAt, applyPerfLive,
  };
})();
