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
      oscs: [['triangle', 1, .62], ['sine', 2.002, .2], ['sine', 3.004, .07]],
      filter: { q: .6, start: (v, f) => 900 + v * 2600 + Math.min(1800, Math.max(0, f - 60) * 6), end: () => 420, tdec: 1.0 },
      amp: { atk: .004, lvl: .52, sus: .30, dec: .55, rel: .22, holdTime: 2.2, holdFall: .35 },
    },
    rhodes: {
      name: '로즈 EP', short: '로즈', color: '#ff5ecf',
      oscs: [['sine', 1, .8], ['triangle', 2, .08]],
      fm: { ratio: 1, idx: 2.2, idxEnd: .12, idxDec: .22 },
      filter: { q: .7, start: (v) => 1700 + v * 2200, end: () => 800, tdec: .7 },
      amp: { atk: .006, lvl: .5, sus: .42, dec: .35, rel: .32, holdTime: 2.0, holdFall: .4 },
    },
    pad: {
      name: '웜 패드', short: '패드', color: '#8b7bff',
      // steady sine1 anchors the fundamental so the detuned saw pair's beating can never let the sub-octave dominate the pitch
      oscs: [['sawtooth', 1, .15, -4], ['sawtooth', 1, .15, 4], ['sine', 1, .3], ['triangle', .5, .07], ['sine', 2, .05]],
      filter: { q: 1.0, start: (v) => 500 + v * 700, end: () => 1400, tdec: 1.4 },
      amp: { atk: .22, lvl: .33, sus: .72, dec: .5, rel: .7, holdTime: 3, holdFall: .8 },
    },
    lead: {
      name: '네온 리드', short: '리드', color: '#ffb020',
      oscs: [['sawtooth', 1, .4, -4], ['square', 1, .09, 4], ['sawtooth', .5, .12]],
      filter: { q: 2.4, start: (v) => 1150 + v * 1500, end: (v) => 760 + v * 360, tdec: .3 },
      lfo: { rate: 5.5, depth: 6 },
      amp: { atk: .008, lvl: .32, sus: .6, dec: .25, rel: .16, holdTime: 2, holdFall: .8 },
    },
    bass: {
      name: '서브 베이스', short: '베이스', color: '#b6ff3b',
      oscs: [['sine', 1, .75], ['triangle', 1, .25], ['sawtooth', 1, .1]],
      filter: { q: .8, start: (v) => 260 + v * 420, end: () => 180, tdec: .4 },
      amp: { atk: .006, lvl: .62, sus: .55, dec: .3, rel: .1, holdTime: 2.5, holdFall: .6 },
    },
    pluck: {
      name: '플럭', short: '플럭', color: '#3ee6a8',
      oscs: [['triangle', 1, .5], ['sawtooth', 1, .16], ['sine', 2, .1]],
      filter: { q: 1.6, start: (v) => 850 + v * 1900, end: () => 350, tdec: .22 },
      amp: { atk: .004, lvl: .46, sus: .12, dec: .22, rel: .16, holdTime: 1, holdFall: .2 },
    },
    bell: {
      name: '벨', short: '벨', color: '#f4f06c',
      oscs: [['sine', 1, .6], ['sine', 2.76, .24], ['sine', 5.4, .06], ['sine', 8.93, .02]],
      filter: { q: .5, start: () => 7200, end: () => 5600, tdec: 1.5 },
      amp: { atk: .004, lvl: .4, sus: .1, dec: .9, rel: .9, holdTime: 3, holdFall: .2 },
    },
    organ: {
      name: '오르간', short: '오르간', color: '#ff6b5e',
      oscs: [['sine', 1, .5], ['sine', 2, .26], ['sine', 3, .1], ['sine', 4, .05], ['sine', 6, .02]],
      lfo: { rate: 6.2, depth: 3 },
      filter: { q: .5, start: () => 3200, end: () => 2600, tdec: .5 },
      amp: { atk: .012, lvl: .4, sus: .95, dec: .05, rel: .08, holdTime: 3, holdFall: .9 },
    },
  };
  const PRESET_ORDER = ['grand', 'rhodes', 'pad', 'lead', 'bass', 'pluck', 'bell', 'organ'];
  const VOICE_TRIM = 0.5; // keeps 6-note chords safely under 0 dBFS before master bus

  function startSynth(ctx, out, presetId, midi, vel, when, dur) {
    const P = PRESETS[presetId] || PRESETS.grand;
    const f = U.midiToFreq(midi); // exact 12-TET
    const v = clamp(vel == null ? .8 : vel, 0.02, 1);
    const a = P.amp;
    const peak = Math.max(0.0004, a.lvl * Math.pow(v, 1.25) * VOICE_TRIM);
    const amp = ctx.createGain();
    amp.gain.value = 0;
    let mixIn = amp;
    if (P.filter) {
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.Q.value = P.filter.q || 0.7;
      const fs = (typeof P.filter.start === 'function' ? P.filter.start(v, f) : P.filter.start) || 2400;
      const fe = (typeof P.filter.end === 'function' ? P.filter.end(v, f) : P.filter.end) || 800;
      filt.frequency.setValueAtTime(clamp(fs, 40, 18000), when);
      filt.frequency.exponentialRampToValueAtTime(clamp(fe, 40, 18000), when + (P.filter.tdec || .5));
      filt.connect(amp);
      mixIn = filt;
    }
    amp.connect(out);
    const oscs = [];
    const bendable = []; // [osc, baseDetuneCents] — pitch-bend targets (excludes LFO)
    for (const def of P.oscs) {
      const o = ctx.createOscillator();
      o.type = def[0];
      o.frequency.value = clamp(f * def[1], 8, 18000);
      if (def[3]) o.detune.value = def[3];
      const g = ctx.createGain();
      g.gain.value = def[2];
      o.connect(g); g.connect(mixIn);
      oscs.push(o); bendable.push([o, def[3] || 0]);
    }
    if (P.fm) {
      const carrier = oscs[0];
      const mod = ctx.createOscillator();
      mod.type = 'sine';
      mod.frequency.value = clamp(f * P.fm.ratio, 1, 12000);
      const mg = ctx.createGain();
      const idx0 = P.fm.idx * f * (0.35 + 0.65 * v);
      mg.gain.setValueAtTime(Math.max(0.0001, idx0), when);
      mg.gain.exponentialRampToValueAtTime(Math.max(0.0001, idx0 * (P.fm.idxEnd || .08)), when + (P.fm.idxDec || .3));
      mod.connect(mg); mg.connect(carrier.frequency);
      oscs.push(mod); bendable.push([mod, 0]);
    }
    if (P.lfo) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = P.lfo.rate;
      const lg = ctx.createGain();
      lg.gain.value = P.lfo.depth || 5;
      lfo.connect(lg);
      for (const o of oscs) lg.connect(o.detune);
      oscs.push(lfo);
    }
    for (const o of oscs) o.start(when);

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
      for (const o of oscs) { try { o.stop(endTime); } catch (_) {} }
    } else {
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0004, peak * a.sus), when + A + a.dec);
      const th = Math.max(when + A + a.dec + 0.05, when + (a.holdTime || 2));
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0003, peak * a.sus * (a.holdFall || .35)), th);
      endTime = th + 3;
      for (const o of oscs) { try { o.stop(endTime); } catch (_) {} }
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
            for (const o of oscs) { try { o.stop(st); } catch (_) {} }
            return;
          }
          const cur = Math.max(0.0003, amp.gain.value);
          amp.gain.cancelScheduledValues(now);
          amp.gain.setValueAtTime(cur, now);
          amp.gain.setTargetAtTime(0, now, rel / 3);
        } catch (_) {}
        const st = now + rel + 0.1;
        for (const o of oscs) { try { o.stop(st); } catch (_) {} }
      },
      kill(now) {
        now = now == null ? ctx.currentTime : now;
        try { amp.gain.cancelScheduledValues(now); amp.gain.setValueAtTime(Math.max(0.0003, amp.gain.value), now); amp.gain.setTargetAtTime(0, now, 0.01); } catch (_) {}
        for (const o of oscs) { try { o.stop(now + 0.08); } catch (_) {} }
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

  const KITS = {
    lofi: {
      name: 'Lo-fi', color: '#ffb020',
      p: [
        { fs: 105, fe: 46, dec: 6.5, click: .22, drive: 1.6, lp: 520 },
        { tone: 165, dec: 15, band: 950, ndec: 16, mix: .62, lp: 2600, drive: 1.3 },
        { dec: 70, hp: 6200, metal: .15 },
        { dec: 15, hp: 6000, metal: .15 },
        { band: 900, dec: 28, tail: 22, bursts: 3 },
        { f: 700, dec: 95 },
        { dec: 55, hp: 4500 },
        { dec: 26, hp: 5200 },
        { f1: 120, f2: 72, dec: 10 },
        { f1: 168, f2: 104, dec: 11 },
        { dec: 3.2, hp: 3000 },
        { f: 240, dec: 18 },
        { f1: 480, f2: 710, dec: 26 },
        { lp: 1800, crackle: .002, hiss: .05 },
        { f: 46, dec: 2.6, drive: 1.4 },
        { f: 180, dec: 16 },
      ],
    },
    boombap: {
      name: 'Boom Bap', color: '#ff5ecf',
      p: [
        { fs: 125, fe: 50, dec: 7.5, click: .45, drive: 2.2, lp: 900 },
        { tone: 190, dec: 19, band: 1450, ndec: 18, mix: .68, lp: 5200, drive: 1.5 },
        { dec: 85, hp: 6800, metal: .25 },
        { dec: 17, hp: 6600, metal: .25 },
        { band: 1250, dec: 30, tail: 24, bursts: 4 },
        { f: 820, dec: 100 },
        { dec: 60, hp: 5200 },
        { dec: 30, hp: 6200 },
        { f1: 132, f2: 78, dec: 11 },
        { f1: 185, f2: 112, dec: 12 },
        { dec: 2.8, hp: 3500 },
        { f: 262, dec: 20 },
        { f1: 540, f2: 800, dec: 30 },
        { lp: 2200, crackle: .0012, hiss: .035 },
        { f: 50, dec: 2.4, drive: 1.8 },
        { f: 200, dec: 18 },
      ],
    },
    trap: {
      name: 'Trap', color: '#8b7bff',
      p: [
        { fs: 150, fe: 42, dec: 9.5, click: .5, drive: 2.6, lp: 1200 },
        { tone: 210, dec: 22, band: 1800, ndec: 20, mix: .72, lp: 7000, drive: 1.6 },
        { dec: 120, hp: 7800, metal: .35 },
        { dec: 19, hp: 7200, metal: .3 },
        { band: 1500, dec: 34, tail: 26, bursts: 4 },
        { f: 920, dec: 110 },
        { dec: 75, hp: 6000 },
        { dec: 34, hp: 7000 },
        { f1: 145, f2: 84, dec: 12 },
        { f1: 205, f2: 122, dec: 13 },
        { dec: 2.4, hp: 4200 },
        { f: 290, dec: 22 },
        { f1: 600, f2: 880, dec: 32 },
        { lp: 3000, crackle: .0008, hiss: .02 },
        { f: 48, dec: 1.9, drive: 2.6 },
        { f: 240, dec: 22 },
      ],
    },
    house: {
      name: 'House', color: '#22d3ee',
      p: [
        { fs: 140, fe: 48, dec: 6.8, click: .6, drive: 2.0, lp: 1600 },
        { tone: 195, dec: 20, band: 1600, ndec: 19, mix: .66, lp: 6500, drive: 1.4 },
        { dec: 95, hp: 7400, metal: .3 },
        { dec: 13.5, hp: 7000, metal: .3 },
        { band: 1450, dec: 30, tail: 22, bursts: 4, loud: 1.15 },
        { f: 860, dec: 100 },
        { dec: 62, hp: 5600 },
        { dec: 28, hp: 6500 },
        { f1: 138, f2: 82, dec: 11 },
        { f1: 196, f2: 118, dec: 12 },
        { dec: 2.6, hp: 3800 },
        { f: 275, dec: 19 },
        { f1: 560, f2: 830, dec: 28 },
        { lp: 2600, crackle: .0006, hiss: .02 },
        { f: 52, dec: 2.2, drive: 1.6 },
        { f: 220, dec: 20 },
      ],
    },
    kit808: {
      name: '808', color: '#b6ff3b',
      p: [
        { fs: 95, fe: 40, dec: 8, click: .2, drive: 2.4, lp: 700 },
        { tone: 200, dec: 20, band: 1500, ndec: 18, mix: .7, lp: 6000, drive: 1.8 },
        { dec: 100, hp: 7600, metal: .35 },
        { dec: 18, hp: 7200, metal: .3 },
        { band: 1350, dec: 32, tail: 25, bursts: 3 },
        { f: 900, dec: 105 },
        { dec: 60, hp: 5500 },
        { dec: 30, hp: 6600 },
        { f1: 110, f2: 68, dec: 10 },
        { f1: 160, f2: 100, dec: 11 },
        { dec: 2.5, hp: 4000 },
        { f: 250, dec: 20 },
        { f1: 520, f2: 780, dec: 28 },
        { lp: 2400, crackle: .001, hiss: .025 },
        { f: 42, dec: 1.5, drive: 3.0 },
        { f: 150, dec: 20 },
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
    dur = Math.min(2.8, dur * Math.min(2, Math.max(1, mul)));
    const n = Math.floor(SR * dur);
    const a = new Float32Array(n);
    const rnd = lcg(9173 + slot * 131 + kitId.length * 997 + KIT_ORDER.indexOf(kitId) * 53);
    const fadeLen = Math.max(1, Math.floor(SR * 0.012));
    const fadeAt = i => (i > n - fadeLen ? (n - i) / fadeLen : 1);
    let lp = 0, lp2 = 0, bl = 0, bb = 0, ph = 0, ph2 = 0;
    switch (slot) {
      case 0: {
        const d = P, dec = d.dec * mul, aLP = 1 - Math.exp(-TAU * (d.lp || 1200) / SR);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const f = d.fe + (d.fs - d.fe) * Math.exp(-t * 34);
          ph += TAU * f / SR;
          let x = Math.sin(ph) * Math.exp(-t * dec);
          if (t < 0.014) x += d.click * Math.sin(TAU * 1900 * t) * Math.exp(-t * 320);
          x = Math.tanh(x * d.drive) / Math.tanh(d.drive);
          lp += aLP * (x - lp);
          a[i] = lp * fadeAt(i);
        }
        break;
      }
      case 1: {
        const d = P, dec = d.dec * mul, nd = d.ndec * mul;
        const aBP = 2 * Math.sin(Math.PI * d.band / SR), q = 0.85;
        const aLP = 1 - Math.exp(-TAU * d.lp / SR);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const sw = d.tone * (1 + 0.45 * Math.exp(-t * 45));
          ph += TAU * sw / SR; ph2 += TAU * sw * 1.68 / SR;
          const tone = (Math.sin(ph) + 0.6 * Math.sin(ph2)) * Math.exp(-t * dec);
          const x = rnd();
          bl += aBP * bb; const bh = x - bl - q * bb; bb += aBP * bh;
          const nz = bb * Math.exp(-t * nd) * 1.9;
          let y = tone * (1 - d.mix) * 0.9 + nz * d.mix;
          y = Math.tanh(y * d.drive) / Math.tanh(d.drive);
          lp += aLP * (y - lp);
          a[i] = lp * fadeAt(i);
        }
        break;
      }
      case 2:
      case 3: {
        const d = P, dec = d.dec * mul;
        const hpA = Math.exp(-TAU * Math.min(d.hp, 6400) / SR);
        // gentle 1-pole air rolloff above the HP corner so noisy hat fizz never turns piercing on phone speakers
        const lpA = Math.exp(-TAU * Math.min(10800, Math.min(d.hp, 6400) + 3600) / SR);
        let slp = 0;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const nz = rnd();
          lp += (1 - hpA) * (nz - lp);
          let hi = nz - lp;
          const m = Math.sin(TAU * 331 * t) + Math.sin(TAU * 487 * t + .4) + Math.sin(TAU * 743 * t + 1.1) + Math.sin(TAU * 1187 * t + .2);
          hi += m * d.metal * 0.2;
          slp += (1 - lpA) * (hi - slp);
          const env = Math.exp(-t * dec) * (1 - Math.exp(-t * 1800)); // ~0.5ms soft attack
          a[i] = Math.tanh(slp * 0.85) * env * 0.5 * fadeAt(i);
        }
        break;
      }
      case 4: {
        const d = P, tl = d.tail * mul;
        const aBP = 2 * Math.sin(Math.PI * d.band / SR), q = 1.1;
        const bk = [0, 0.011, 0.023, 0.036];
        const loud = d.loud || 1;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const x = rnd();
          bl += aBP * bb; const bh = x - bl - q * bb; bb += aBP * bh;
          let env = 0;
          for (let k = 0; k < (d.bursts || 3); k++) { if (t >= bk[k]) env += Math.exp(-(t - bk[k]) * d.dec * mul) * (k === 0 ? .8 : 1); }
          if (t > 0.036) env += 0.62 * Math.exp(-(t - 0.036) * tl);
          a[i] = Math.tanh(bb * 2.2) * env * 0.55 * loud * fadeAt(i);
        }
        break;
      }
      case 5: {
        const d = P, dec = d.dec * mul;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const x = (Math.sin(TAU * d.f * t) + 0.5 * Math.sin(TAU * d.f * 1.9 * t)) * Math.exp(-t * dec) * 0.55 + rnd() * Math.exp(-t * 420) * 0.18;
          a[i] = Math.tanh(x * 1.6) * fadeAt(i);
        }
        break;
      }
      case 6: {
        const d = P, dec = d.dec * mul;
        const hpA = Math.exp(-TAU * d.hp / SR);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const nz = rnd(); lp += (1 - hpA) * (nz - lp); const hi = nz - lp;
          const env = t < 0.012 ? t / 0.012 : Math.exp(-(t - 0.012) * dec);
          a[i] = hi * env * 0.6 * fadeAt(i);
        }
        break;
      }
      case 7: {
        const d = P, dec = d.dec * mul;
        const hpA = Math.exp(-TAU * d.hp / SR);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const nz = rnd(); lp += (1 - hpA) * (nz - lp); let hi = nz - lp;
          hi += (Math.sin(TAU * 5230 * t) + Math.sin(TAU * 6480 * t) * .8 + Math.sin(TAU * 7930 * t) * .6) * 0.09 * (0.5 + 0.5 * Math.sin(TAU * 47 * t));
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
        const d = P, dec = d.dec * mul;
        const hpA = Math.exp(-TAU * d.hp / SR);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const nz = rnd(); lp += (1 - hpA) * (nz - lp); let hi = nz - lp;
          lp2 += (1 - hpA) * (hi - lp2); hi = hi - lp2 * 0.4;
          hi += (Math.sin(TAU * 421 * t) + Math.sin(TAU * 563 * t) + Math.sin(TAU * 877 * t) + Math.sin(TAU * 1267 * t) + Math.sin(TAU * 1811 * t)) * 0.11;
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
        const d = P, dec = d.dec * mul;
        const aBP = 2 * Math.sin(Math.PI * 860 / SR);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const sq = Math.tanh(Math.sin(TAU * d.f1 * t) * 6) + Math.tanh(Math.sin(TAU * d.f2 * t) * 6);
          bl += aBP * bb; const bh = sq * 0.5 - bl - 1.8 * bb; bb += aBP * bh;
          a[i] = bb * 0.5 * Math.exp(-t * dec) * fadeAt(i);
        }
        break;
      }
      case 13: {
        const d = P, aLP = 1 - Math.exp(-TAU * d.lp / SR);
        for (let i = 0; i < n; i++) {
          let x = rnd() * d.hiss;
          if (rnd() < d.crackle) x += rnd() * 0.8;
          lp += aLP * (x - lp);
          a[i] = lp * 0.9 * fadeAt(i);
        }
        break;
      }
      case 14: {
        const d = P, dec = d.dec * mul;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const f = d.f * (1 + 1.6 * Math.exp(-t * 55));
          ph += TAU * f / SR;
          const x = Math.tanh(Math.sin(ph) * Math.exp(-t * dec) * d.drive) / Math.tanh(d.drive);
          a[i] = x * 1.15 * fadeAt(i);
        }
        break;
      }
      default: {
        const d = P, dec = d.dec * mul;
        const aLP = 1 - Math.exp(-TAU * 2400 / SR);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          const f = d.f * (0.4 + 4.5 * Math.exp(-t * 22));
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
    return triggerTrack(ctx, out, track || { type: 'synth', preset: 'grand' }, pitch, vel, when, d, liveChoke);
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
    drumBuffer, startSynth, startSamplerAt, playDrumAt, triggerTrack, preview,
    setPerf(mode, x, y, active, tc) { if (live) applyPerfLive(live.perf, mode, x, y, active, tc); },
    resetPerf() { if (live) applyPerfLive(live.perf, null, 0, 0, false, 0.05); },
    makeReverbIR, makeSatCurve, makeCrushCurve, makeWarmthCurve, makeCeilingCurve,
    renderMix, encodeWav, scheduleAudioClip, evalAuto, buildGraph,
    perfValues, applyPerfAt, applyPerfLive,
  };
})();
