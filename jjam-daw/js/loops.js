/* JJ:AM DAW — loops.js : built-in musical sample loops & chops (rendered live at the
   project tempo through the same engine), auto-slicing to MPC pads / sampler. */
(function () {
  'use strict';
  const U = window.U;

  // note tuples: synth [beat, midi, durBeats, vel]; drum [beat, pad, vel]
  const DEFS = [
    {
      id: 'neosoul_maj9', name: 'Neo-Soul Maj9 → m11', genre: 'Neo-Soul', scale: 'F Major / D Dorian', beats: 8, color: '#22d3ee',
      parts: [
        { kind: 'synth', preset: 'pad', volDb: -12, fx: { reverb: .25 }, notes: [[0, 53, 3.4, .55], [0, 57, 3.4, .55], [0, 60, 3.4, .55], [0, 64, 3.4, .55], [0, 67, 3.4, .55], [4, 50, 3.5, .55], [4, 53, 3.5, .55], [4, 57, 3.5, .55], [4, 60, 3.5, .55], [4, 67, 3.5, .55]] },
        { kind: 'synth', preset: 'rhodes', volDb: -4, fx: { reverb: .22, delay: .08, wow: .2, sat: 3 }, notes: [
          [0, 53, 3.3, .78], [0, 57, 3.3, .78], [0, 60, 3.3, .78], [0, 64, 3.3, .78], [0, 67, 3.3, .78],
          [1.5, 72, .5, .62], [2.25, 76, .5, .62], [3, 74, .5, .66],
          [4, 50, 3.4, .78], [4, 53, 3.4, .78], [4, 57, 3.4, .78], [4, 60, 3.4, .78], [4, 67, 3.4, .78],
          [5.5, 72, .45, .62], [6.25, 69, .5, .6], [7, 67, .6, .58],
        ] },
      ],
    },
    {
      id: 'citypop_stab', name: 'City-Pop 코드 스탭', genre: 'City-Pop', scale: 'C Mixolydian', beats: 4, color: '#ff5ecf',
      parts: [
        { kind: 'synth', preset: 'pluck', volDb: -10, fx: { delay: .25, reverb: .15 }, notes: [[0.5, 72, .25, .55], [1.5, 74, .25, .55], [2.5, 71, .25, .55], [3.5, 72, .25, .55]] },
        { kind: 'synth', preset: 'rhodes', volDb: -4, fx: { reverb: .18, sat: 5 }, notes: [
          [0, 53, .42, .8], [0, 57, .42, .8], [0, 60, .42, .8], [0, 64, .42, .8],
          [1, 55, .42, .8], [1, 59, .42, .8], [1, 62, .42, .8], [1, 65, .42, .8],
          [2, 52, .42, .8], [2, 55, .42, .8], [2, 59, .42, .8], [2, 62, .42, .8],
          [3, 57, .42, .8], [3, 60, .42, .8], [3, 64, .42, .8], [3, 67, .42, .8],
        ] },
      ],
    },
    {
      id: 'dorian_lick', name: 'Dorian Rhodes 릭', genre: 'Neo-Soul', scale: 'D Dorian', beats: 4, color: '#3ee6a8',
      parts: [
        { kind: 'synth', preset: 'rhodes', volDb: -4, fx: { reverb: .2, delay: .12, wow: .15 }, notes: [
          [0, 50, 3.6, .6], [0, 60, 3.6, .55],
          [0, 62, .4, .78], [.25, 64, .25, .66], [.5, 67, .4, .76], [.75, 69, .25, .68], [1, 72, .55, .82], [1.5, 71, .25, .64], [1.75, 69, .25, .64],
          [2, 67, .4, .74], [2.5, 64, .4, .68], [2.75, 62, .25, .62], [3, 60, .4, .68], [3.25, 62, .5, .72],
        ] },
      ],
    },
    {
      id: 'phrygian_pluck', name: 'Trap Phrygian 다크 플럭', genre: 'Trap', scale: 'E Phrygian', beats: 8, color: '#8b7bff',
      parts: [
        { kind: 'drum', kit: 'trap', volDb: -12, fx: { reverb: .05 }, notes: [] },
        { kind: 'synth', preset: 'bass', volDb: -3, fx: { reverb: .02, sat: 6 }, notes: [[0, 40, 1.35, .9], [1.5, 40, .8, .82], [2.5, 41, .45, .78], [4, 40, 1.35, .9], [5.5, 38, .8, .82], [6.5, 40, .9, .86]] },
        { kind: 'synth', preset: 'pluck', volDb: -7, fx: { delay: .22, reverb: .18 }, notes: (function () {
          const pat = [0, .25, .5, .75, 1, 1.25, 1.5, 1.75];
          const bar1 = [64, 65, 69, 64, 67, 65, 64, 60];
          const bar2 = [64, 65, 71, 69, 67, 65, 64, 59];
          const out = [];
          bar1.forEach((p, i) => out.push([pat[i], p, .22, i % 2 === 0 ? .72 : .58]));
          bar2.forEach((p, i) => out.push([4 + pat[i], p, .22, i % 2 === 0 ? .74 : .6]));
          return out;
        })() },
      ],
    },
    {
      id: 'lofi_guitar', name: 'Lo-fi 테이프 건반', genre: 'Lo-fi', scale: 'C Major → Lydian', beats: 8, color: '#ffb020',
      parts: [
        { kind: 'drum', kit: 'lofi', volDb: -13, fx: { reverb: .1 }, notes: [[0, 13, .5]] },
        { kind: 'synth', preset: 'grand', volDb: -4, fx: { reverb: .25, wow: .45, sat: 6, crush: .12 }, notes: [
          [0, 48, 1.7, .72], [0, 55, 1.7, .7], [0, 59, 1.7, .7], [0, 64, 1.7, .7],
          [2, 45, 1.7, .7], [2, 52, 1.7, .68], [2, 55, 1.7, .68], [2, 60, 1.7, .68], [2, 64, 1.7, .66],
          [4, 41, 1.8, .72], [4, 48, 1.8, .7], [4, 57, 1.8, .7], [4, 60, 1.8, .68], [4, 64, 1.8, .68],
          [6, 43, 1.7, .7], [6, 50, 1.7, .68], [6, 53, 1.7, .68], [6, 59, 1.7, .68], [6, 62, 1.7, .66],
          [1.5, 72, .4, .6], [3.5, 71, .4, .58], [5.5, 69, .4, .6], [7.25, 67, .5, .58],
        ] },
      ],
    },
    {
      id: 'bass_riff', name: 'Neo-Soul Bass 리프', genre: 'Bass', scale: 'E Dorian', beats: 4, color: '#b6ff3b',
      parts: [
        { kind: 'synth', preset: 'bass', volDb: -2, fx: { sat: 4, reverb: .02 }, notes: [
          [0, 40, .45, .88], [.75, 40, .3, .72], [1, 43, .4, .8], [1.5, 45, .3, .74], [1.75, 47, .5, .82],
          [2.5, 40, .45, .84], [3, 43, .3, .74], [3.5, 45, .35, .78], [3.75, 52, .22, .6],
        ] },
      ],
    },
    {
      id: 'bell_arp', name: 'Lydian Bell 아르페지오', genre: 'Lydian', scale: 'F Lydian', beats: 8, color: '#f4f06c',
      parts: [
        { kind: 'synth', preset: 'pad', volDb: -14, fx: { reverb: .3 }, notes: [[0, 53, 7.4, .5], [0, 57, 7.4, .5], [0, 60, 7.4, .5], [0, 64, 7.4, .5]] },
        { kind: 'synth', preset: 'bell', volDb: -5, fx: { reverb: .32, delay: .25 }, notes: (function () {
          const seq = [72, 76, 79, 83, 84, 79, 76, 72];
          const out = [];
          for (let i = 0; i < 16; i++) out.push([i * .5, seq[i % 8] + (i >= 8 && i % 8 >= 4 ? 0 : 0), .7, i % 4 === 0 ? .72 : .55]);
          return out;
        })() },
      ],
    },
    {
      id: 'vox_pad_chop', name: 'Vox-ish Pad 촙', genre: 'Neo-Soul', scale: 'A Minor', beats: 4, color: '#ff6b5e',
      parts: [
        { kind: 'synth', preset: 'organ', volDb: -11, fx: { reverb: .25 }, notes: [[0, 57, 1.6, .5], [0, 60, 1.6, .5], [0, 64, 1.6, .5], [0, 67, 1.6, .5], [0, 71, 1.6, .5], [2, 55, 1.6, .5], [2, 59, 1.6, .5], [2, 62, 1.6, .5], [2, 69, 1.6, .5]] },
        { kind: 'synth', preset: 'pad', volDb: -4, fx: { reverb: .28, wow: .2 }, notes: [[0, 57, 1.5, .8], [0, 60, 1.5, .8], [0, 64, 1.5, .8], [0, 67, 1.5, .8], [0, 71, 1.5, .8], [2, 55, 1.5, .8], [2, 59, 1.5, .8], [2, 62, 1.5, .8], [2, 69, 1.5, .8]] },
      ],
    },
    {
      id: 'perc_texture', name: '퍼커션 텍스처 루프', genre: 'Percussion', scale: 'House Kit', beats: 4, color: '#ffb020',
      parts: [
        { kind: 'drum', kit: 'house', volDb: -3, fx: { reverb: .14 }, notes: (function () {
          const out = [];
          for (let i = 0; i < 16; i++) out.push([i * .25, 6, i % 2 === 0 ? .34 : .5]);
          for (const t of [.5, 1.5, 2.5, 3.5]) out.push([t, 7, .5]);
          for (const t of [.75, 1.5, 2.75, 3.5]) out.push([t, 11, .62]);
          for (const t of [1, 3]) out.push([t, 5, .5]);
          for (const t of [2.5, 3.75]) out.push([t, 12, .42]);
          return out;
        })() },
      ],
    },
    {
      id: 'blues_lick', name: 'Blues 피아노 릭', genre: 'Blues', scale: 'A Blues', beats: 4, color: '#22d3ee',
      parts: [
        { kind: 'synth', preset: 'grand', volDb: -3, fx: { reverb: .16, wow: .15 }, notes: [
          [0, 45, 1.8, .68], [0, 52, 1.8, .6], [2, 45, 1.8, .68], [2, 52, 1.8, .6], [2, 55, 1.8, .6],
          [0, 69, .35, .8], [.33, 72, .25, .7], [.66, 74, .35, .78], [1, 76, .3, .74], [1.33, 75, .3, .7], [1.66, 72, .35, .74],
          [2, 69, .45, .78], [2.5, 67, .25, .68], [2.75, 69, .35, .74], [3.1, 72, .5, .8], [3.6, 74, .35, .72],
        ] },
      ],
    },
    {
      id: 'maj9_chop', name: 'Cmaj9 코드 촙', genre: 'Chop', scale: 'C Major', beats: 2, color: '#22d3ee',
      parts: [{ kind: 'synth', preset: 'rhodes', volDb: -3, fx: { reverb: .2, wow: .12 }, notes: [[0, 48, 1.3, .78], [0, 60, 1.3, .8], [0, 64, 1.3, .8], [0, 67, 1.3, .8], [0, 71, 1.3, .8], [0, 74, 1.3, .76]] }],
    },
    {
      id: 'm11_chop', name: 'Dm11 코드 촙', genre: 'Chop', scale: 'D Dorian', beats: 2, color: '#3ee6a8',
      parts: [{ kind: 'synth', preset: 'rhodes', volDb: -3, fx: { reverb: .2, wow: .12 }, notes: [[0, 50, 1.3, .78], [0, 53, 1.3, .78], [0, 57, 1.3, .8], [0, 60, 1.3, .8], [0, 64, 1.3, .8], [0, 67, 1.3, .76]] }],
    },
    {
      id: 'dream_chord', name: 'Dream Chord (스웰/반전용)', genre: 'Chop', scale: 'Lydian', beats: 4, color: '#8b7bff',
      parts: [{ kind: 'synth', preset: 'bell', volDb: -1, fx: { reverb: .4, delay: .2 }, notes: [[0, 60, 3.6, .72], [0, 64, 3.6, .72], [0, 67, 3.6, .72], [0, 71, 3.6, .72], [0, 74, 3.6, .68]] }],
    },
  ];

  const _rendering = new Map();
  const _preview = { src: null, id: null };

  function def(id) { return DEFS.find(d => d.id === id) || null; }

  async function render(loopId, bpm) {
    const d = def(loopId);
    if (!d) throw new Error('unknown loop ' + loopId);
    bpm = bpm || Store.project.bpm || 90;
    const key = loopId + '@' + bpm;
    const audioId = 'loop_' + loopId + '_' + bpm;
    if (Store.audioCache.has(audioId)) return { audioId, def: d, data: Store.audioCache.get(audioId) };
    if (_rendering.has(key)) return _rendering.get(key);
    const p = (async () => {
      const bd = 60 / bpm;
      const loopDur = d.beats * bd;
      const total = loopDur + 1.2;
      const sr = 44100;
      const oac = new OfflineAudioContext(2, Math.ceil(total * sr), sr);
      const temp = {
        bpm, master: Object.assign(Store.defaultMaster(), { comp: { thr: -16, ratio: 2.2, atk: 20, rel: 150, makeup: 1.2 }, warmth: .12 }),
        tracks: d.parts.map((part, i) => ({
          id: 'lp' + i, type: part.kind === 'drum' ? 'drum' : 'synth', kit: part.kit || 'boombap', preset: part.preset,
          volDb: part.volDb == null ? -4 : part.volDb, pan: part.pan || 0, color: '#fff',
          fx: Object.assign(Store.defaultFx(), part.fx || {}), clips: [], mute: false, solo: false,
        })),
      };
      const graph = Engine.buildGraph(oac, temp, oac.destination, { offline: true, ignoreSolo: true });
      d.parts.forEach((part, i) => {
        const strip = graph.strips.get('lp' + i);
        for (const n of part.notes) {
          const when = 0.005 + n[0] * bd;
          if (part.kind === 'drum') Engine.playDrumAt(oac, strip.input, temp.tracks[i], U.clamp(n[1], 0, 15), n[2], when, {});
          else Engine.startSynth(oac, strip.input, part.preset, n[1], n[3], when, Math.max(0.05, n[2] * bd));
        }
      });
      const buf = await oac.startRendering();
      const L = buf.getChannelData(0).slice(), R = buf.getChannelData(1).slice();
      const data = await Store.addAudioRecord(audioId, [L, R], sr);
      return { audioId, def: d, data, loopDur };
    })();
    _rendering.set(key, p);
    try { const r = await p; return r; } finally { _rendering.delete(key); }
  }

  function stopPreview() {
    if (_preview.src) { try { _preview.src.stop(); } catch (_) {} _preview.src = null; _preview.id = null; }
  }
  function playBuffer(data, when, dur, onEnded) {
    const ac = Engine.ac();
    const src = ac.createBufferSource(); src.buffer = data.buffer;
    const g = ac.createGain(); g.gain.value = 0.9;
    src.connect(g); g.connect(ac.destination);
    src.start(when || ac.currentTime + 0.01, 0, dur);
    if (onEnded) src.onended = onEnded;
    return src;
  }
  async function preview(loopId) {
    if (_preview.id === loopId) { stopPreview(); return null; }
    stopPreview();
    const { audioId, def: d, data } = await render(loopId, Store.project.bpm);
    const r = await render(loopId, Store.project.bpm);
    const dur = (r.loopDur || d.beats * (60 / Store.project.bpm));
    _preview.id = loopId;
    _preview.src = playBuffer(data, null, dur + 0.4, () => { if (_preview.id === loopId) { _preview.id = null; _preview.src = null; if (Loops.onPreviewEnd) Loops.onPreviewEnd(); } });
    return data;
  }

  /* ---------- slicing ---------- */
  function sliceRegions(data, maxSlices) {
    const ch = data.channels[0], sr = data.sampleRate, dur = data.duration;
    const win = Math.floor(sr * 0.02);
    const env = [];
    for (let s = 0; s + win <= ch.length; s += win) {
      let e = 0;
      for (let j = s; j < s + win; j += 4) e += Math.abs(ch[j]);
      env.push(e / (win / 4));
    }
    let mx = 0; for (const e of env) if (e > mx) mx = e;
    const onsets = [];
    let quietRun = 999, lastOn = -1;
    for (let i = 0; i < env.length; i++) {
      const t = i * 0.02;
      const loud = env[i] > mx * 0.16;
      if (!loud) quietRun++;
      if (loud && quietRun >= 4 && (lastOn < 0 || t - lastOn > 0.1)) {
        onsets.push(Math.max(0, t - 0.015)); lastOn = t; quietRun = 0;
      } else if (loud) quietRun = 0;
    }
    let regions = [];
    if (onsets.length >= 4 && onsets.length <= maxSlices) {
      if (onsets[0] > 0.04) onsets.unshift(0);
      for (let i = 0; i < onsets.length; i++) {
        const s = onsets[i], e = i + 1 < onsets.length ? onsets[i + 1] : dur;
        if (e - s > 0.04) regions.push({ start: s, end: Math.min(dur, e) });
      }
    }
    if (regions.length < 2) {
      regions = [];
      const n = maxSlices || 16;
      for (let i = 0; i < n; i++) regions.push({ start: (i / n) * dur, end: ((i + 1) / n) * dur });
    }
    return regions;
  }

  function createSliceTrack(loopId, audioMeta, name) {
    const data = Store.audioCache.get(audioMeta.audioId);
    if (!data) return null;
    const regions = sliceRegions(data, 16);
    const slices = regions.map(r => ({ audioId: audioMeta.audioId, start: r.start, end: r.end }));
    // if fewer than 16 slices, remaining pads fall back to the base kit
    const t = Store.addTrack('drum', { kit: 'boombap', name: (name || '슬라이스') + ' 슬라이스', slices, color: '#3ee6a8' });
    t.volDb = -3;
    Store.ui.mpcDrumId = t.id;
    Store.ui.armedTrackId = t.id;
    Store.touch();
    return { track: t, count: slices.length };
  }

  function createSamplerTrack(loopId, audioMeta, name, loopDur) {
    const data = Store.audioCache.get(audioMeta.audioId);
    if (!data) return null;
    const end = Math.min(data.duration, (loopDur || data.duration) + 0.05);
    const t = Store.addTrack('sampler', { name: (name || '샘플') + ' 샘플러', sampler: { audioId: audioMeta.audioId, rootMidi: 60, start: 0, end }, color: '#8b7bff' });
    t.volDb = -3;
    Store.touch();
    return t;
  }

  function addLoopAsClip(audioMeta, loopDur, name, startBeat) {
    // v6: library loops land on a dedicated audio track named after the loop (never the vocal track)
    const track = Store.ensureAudioTrackNamed(name || '루프');
    const start = Math.max(0, Math.floor((startBeat == null ? Transport.current() : startBeat) / 4) * 4);
    const beats = U.clamp(loopDur / (60 / Store.project.bpm), 1, 64);
    const clip = Store.addClip(track, start, Math.round(beats / 4) * 4 || 4, {
      name: name || '루프',
      audio: { audioId: audioMeta.audioId, inPoint: 0, outPoint: loopDur, gain: 1, reverb: 0.08, durSec: loopDur },
    });
    return { track, clip };
  }

  window.Loops = { DEFS, def, render, preview, stopPreview, playBuffer, sliceRegions, createSliceTrack, createSamplerTrack, addLoopAsClip, onPreviewEnd: null };
})();
