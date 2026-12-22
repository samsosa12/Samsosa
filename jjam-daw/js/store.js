/* JJ:AM DAW — store.js : project state, model helpers, starter project,
   IndexedDB audio cache, localStorage persistence & project library. */
(function () {
  'use strict';
  const U = window.U;

  const COLORS = ['#4da3b8', '#d17a4f', '#8fae63', '#d3a84a', '#908cc4', '#c96a63', '#58a38a', '#b3a274'];
  const LS = { project: 'jjamdaw.project.v1', ui: 'jjamdaw.ui.v1', lib: 'jjamdaw.library.v1' };
  const DB_NAME = 'jjamdaw', DB_VER = 1, AUDIO_STORE = 'audio';

  function defaultFilter() { return { type: 'lowpass', freq: 18000, q: 0.7, mix: 1 }; }
  function defaultEqBands() {
    return [
      { type: 'lowshelf', freq: 80, q: 0.7 },
      { type: 'peaking', freq: 400, q: 1.0 },
      { type: 'peaking', freq: 2200, q: 1.0 },
      { type: 'highshelf', freq: 9000, q: 0.7 },
    ];
  }
  const EQ_BAND_TYPES = ['lowshelf', 'peaking', 'highshelf', 'lowpass', 'highpass'];
  const FX_TYPES = ['eq', 'comp', 'tape', 'filter', 'reverb', 'delay'];
  function defaultFx() {
    return {
      eq: [0, 0, 0, 0],
      eqBands: defaultEqBands(),
      comp: { on: false, thr: -18, ratio: 3, atk: 10, rel: 140, makeup: 0, knee: 6 },
      sat: 0, crush: 0, wow: 0, tapeMix: 1,
      reverb: 0, reverbDecay: 2.4, reverbPre: 0.02,
      delay: 0, delayDiv: '1/8', delayFb: 0.36, delayTone: 3200,
      filter: defaultFilter(),
      bypass: false,
      rack: [], // v7: empty plugin rack by default — user adds only what they want
    };
  }
  /** v7: derive plugin rack slots for a legacy (pre-v7) track from the FX values that were actually active/non-default. */
  function deriveRackFromFx(fx, uid) {
    const rack = [];
    const add = type => rack.push({ id: (uid || 'fx') + '_' + type, type, on: true, open: false, tab: 'ctl' });
    if ((fx.eq || []).some(v => Math.abs(+v || 0) > 0.05)) add('eq');
    if (fx.comp && fx.comp.on) add('comp');
    if ((+fx.sat || 0) > 0.05 || (+fx.crush || 0) > 0.05 || (+fx.wow || 0) > 0.05) add('tape');
    const f = fx.filter || {};
    if (f && ((f.type && f.type !== 'lowpass') || Math.abs((+f.freq || 18000) - 18000) > 1 || Math.abs((+f.q || 0.7) - 0.7) > 0.01)) add('filter');
    if ((+fx.reverb || 0) > 0.005) add('reverb');
    if ((+fx.delay || 0) > 0.005) add('delay');
    return rack;
  }
  function sanitizeRack(raw, uid) {
    if (!Array.isArray(raw)) return null;
    const out = [];
    const seen = {};
    for (const s of raw) {
      if (!s || typeof s !== 'object' || FX_TYPES.indexOf(s.type) < 0) continue;
      if (seen[s.type]) continue;
      seen[s.type] = 1;
      out.push({
        id: (typeof s.id === 'string' && s.id) ? s.id : ((uid || 'fx') + '_' + s.type),
        type: s.type, on: s.on !== false, open: !!s.open, tab: s.tab === 'preset' ? 'preset' : 'ctl',
      });
    }
    return out;
  }
  function fxTypeActive(fx, type) {
    if (!fx || !Array.isArray(fx.rack)) return true; // legacy flat model → every stored value is live
    for (const s of fx.rack) if (s && s.type === type && s.on !== false) return true;
    return false;
  }
  function defaultLoopRegion() { return { enabled: false, startBar: 0, endBar: 1 }; }
  const BAR_STEPS = [4, 8, 16, 32, 64, 128];
  const MAX_BARS = 128;
  function defaultMaster() {
    return {
      volDb: 0,
      eq: [0, 0, 0],
      comp: { thr: -18, ratio: 2.5, atk: 30, rel: 180, makeup: 1.5 },
      warmth: 0.14, drive: 0, ceiling: -1.0, limRel: 80,
      bypass: false,
    };
  }
  function defaultUi() {
    return {
      snap: 0.25, ppb: 44, arrPx: 36, octave: 4,
      padMode: 'chord', keyRoot: 9, scale: 'minor',
      scaleLock: true, arp: false, arpRate: 0.25, strum: true,
      octSpan: 2, focusPiano: false,
      preset: 'grand', kit: 'boombap',
      autoQuantize: true, noteRepeat: false, repeatRate: '1/8',
      sustain: false,
      armedTrackId: null, selectedClipId: null, mixFxTrackId: null, fxOpen: false, fxPanel: 'track',
      micClipId: null, lastRollClipId: null, micTrackId: null,
      mpcMode: 'pad', stepBar: 0, mpcDrumId: null,
      xyMode: 'filter', xyLatch: false, xyAutoRec: false, xyX: 0.5, xyY: 0.5,
      view: 'instruments', instCat: 'piano', subview: 'arrange',
      pianoDrawer: null,
      miniPiano: false,
      recLoopMode: 'auto',
    };
  }

  /* ---------- demo / empty projects ---------- */
  function buildDemoProject() {
    // starter tracks keep their legacy reverb/delay sends alive as populated rack slots (never lose sound)
    const fx = (o) => { const m = Object.assign(defaultFx(), o || {}); m.rack = deriveRackFromFx(m); return m; };
    const drums = {
      id: U.uid('t'), name: '드럼', type: 'drum', color: '#4da3b8', kit: 'boombap', padEdits: {},
      mute: false, solo: false, volDb: -5, pan: 0, fx: fx({ reverb: .06 }),
      clips: [],
    };
    const rhodes = {
      id: U.uid('t'), name: '로즈', type: 'synth', color: '#d17a4f', preset: 'rhodes',
      mute: false, solo: false, volDb: -7, pan: -0.12, fx: fx({ reverb: .22, delay: .06 }),
      clips: [],
    };
    const bass = {
      id: U.uid('t'), name: '베이스', type: 'synth', color: '#8fae63', preset: 'bass',
      mute: false, solo: false, volDb: -6, pan: 0, fx: fx({ reverb: .02 }),
      clips: [],
    };
    const pluck = {
      id: U.uid('t'), name: '플럭', type: 'synth', color: '#908cc4', preset: 'pluck',
      mute: false, solo: false, volDb: -9, pan: 0.22, fx: fx({ delay: .3, reverb: .18 }),
      clips: [],
    };

    // drum pattern (8 bars)
    const dn = [];
    const add = (beat, pad, vel, dur) => dn.push({ id: U.uid('n'), pitch: 36 + pad, start: beat, dur: dur || 0.25, vel });
    for (let b = 0; b < 8; b++) {
      const o = b * 4;
      add(o, 0, .95); add(o + 2.5, 0, .82);
      if (b % 2 === 1) add(o + 1.75, 0, .55);
      add(o + 1, 1, .9); add(o + 3, 1, .88);
      if (b % 2 === 0) add(o + 2.75, 1, .34);
      for (let k = 0; k < 8; k++) { const t = k * 0.5; if (b % 2 === 1 && t === 3.5) continue; add(o + t, 2, k % 2 === 0 ? .66 : .52); }
      if (b % 2 === 0) { add(o + 0.75, 2, .36); add(o + 2.75, 2, .36); }
      if (b % 2 === 1) { add(o + 3.5, 3, .66); add(o + 3.25, 11, .45); }
      if (b >= 4) for (let k = 0; k < 16; k++) if (k % 4 !== 0) add(o + k * 0.25, 6, k % 2 === 1 ? .28 : .2);
      if (b === 0 || b === 4) add(o, 10, .52, .25);
      if (b % 2 === 0) add(o + 1.75, 5, .42);
    }
    drums.clips.push({ id: U.uid('c'), start: 0, length: 32, notes: dn, name: '비트' });

    // rhodes chords
    const rn = [];
    const chord = (beat, notes, dur, vel) => notes.forEach((p, i) => rn.push({ id: U.uid('n'), pitch: p, start: beat + i * 0.012, dur, vel: vel || .7 }));
    chord(0, [57, 60, 64, 67], 7.5); chord(8, [53, 57, 60, 64], 7.5);
    chord(16, [50, 53, 57, 60], 7.5); chord(24, [52, 56, 59, 62], 7.5);
    rn.push({ id: U.uid('n'), pitch: 76, start: 2.5, dur: .5, vel: .6 });
    rn.push({ id: U.uid('n'), pitch: 74, start: 3.5, dur: .6, vel: .58 });
    rn.push({ id: U.uid('n'), pitch: 72, start: 10, dur: .75, vel: .6 });
    rn.push({ id: U.uid('n'), pitch: 74, start: 18, dur: .5, vel: .58 });
    rn.push({ id: U.uid('n'), pitch: 76, start: 26, dur: .75, vel: .6 });
    rhodes.clips.push({ id: U.uid('c'), start: 0, length: 32, notes: rn, name: '코드' });

    // bass
    const bn = [];
    const roots = [[0, 45], [8, 41], [16, 38], [24, 40]];
    for (const [base, r] of roots) {
      const pat = [[0, 1.2, r], [1.5, .45, r], [2.5, .9, r], [3.5, .45, r + 7], [4, 1.2, r], [5.5, .45, r], [6.75, .6, r + 7], [7.5, .4, r]];
      for (const [t, d, p] of pat) bn.push({ id: U.uid('n'), pitch: p, start: base + t, dur: d, vel: .8 });
    }
    bass.clips.push({ id: U.uid('c'), start: 0, length: 32, notes: bn, name: '베이스' });

    // pluck melody (A minor pentatonic)
    const pn = [];
    const mel = [[0, 76, .5], [.75, 72, .5], [1.5, 69, .9], [3, 72, .5], [4, 76, .5], [4.75, 79, .75], [6, 76, .9],
      [8, 72, .5], [8.75, 76, .5], [9.5, 81, .9], [11, 79, .5], [12, 76, .5], [12.75, 72, .75], [14, 69, .9],
      [16, 74, .5], [16.75, 77, .5], [17.5, 81, .9], [19, 79, .5], [20, 77, .5], [20.75, 74, .75], [22, 72, .9],
      [24, 71, .5], [24.75, 76, .5], [25.5, 80, .9], [27, 83, .5], [28, 80, .5], [28.75, 76, .75], [30, 74, .9]];
    for (const [t, p, d] of mel) pn.push({ id: U.uid('n'), pitch: p, start: t, dur: d, vel: .68 });
    pluck.clips.push({ id: U.uid('c'), start: 0, length: 32, notes: pn, name: '멜로디' });

    return {
      v: 2, id: U.uid('p'), name: '스타터 비트', bpm: 90, bars: 8, swing: 0.18, loop: true, metronome: false,
      loopRegion: defaultLoopRegion(),
      master: defaultMaster(), fxAuto: null,
      tracks: [drums, rhodes, bass, pluck],
      demo: true, createdAt: U.nowIso(), updatedAt: U.nowIso(),
    };
  }
  function buildEmptyProject(name) {
    return {
      v: 2, id: U.uid('p'), name: name || '새 프로젝트', bpm: 100, bars: 8, swing: 0, loop: true, metronome: false,
      loopRegion: defaultLoopRegion(),
      master: defaultMaster(), fxAuto: null, tracks: [],
      createdAt: U.nowIso(), updatedAt: U.nowIso(),
    };
  }

  function clampNum(v, a, b, d) { v = +v; if (!isFinite(v)) return d; return Math.max(a, Math.min(b, v)); }
  function numArr(v, len, a, b) {
    const src = Array.isArray(v) ? v : [];
    const out = [];
    for (let i = 0; i < len; i++) out.push(clampNum(src[i], a, b, 0));
    return out;
  }
  function migrate(project) {
    if (!project || typeof project !== 'object' || Array.isArray(project)) return buildDemoProject();
    if (project.v == null) project.v = 2;
    project.bpm = clampNum(project.bpm, 40, 220, 90);
    project.bars = BAR_STEPS.includes(project.bars) ? project.bars : (clampNum(project.bars, 4, MAX_BARS, 8) | 0);
    project.swing = clampNum(project.swing, 0, 0.6, 0);
    if (project.loop == null) project.loop = true;
    // v6: custom cycle loop region { enabled, startBar, endBar } (0-indexed, inclusive bars)
    const lr = (project.loopRegion && typeof project.loopRegion === 'object' && !Array.isArray(project.loopRegion)) ? project.loopRegion : {};
    const maxBar = Math.max(0, (project.bars | 0) - 1);
    project.loopRegion = {
      enabled: !!lr.enabled,
      startBar: Math.max(0, Math.min(maxBar, clampNum(lr.startBar, 0, MAX_BARS - 1, 0) | 0)),
      endBar: 0,
    };
    project.loopRegion.endBar = Math.max(project.loopRegion.startBar, Math.min(maxBar, clampNum(lr.endBar, 0, MAX_BARS - 1, Math.min(1, maxBar)) | 0));
    project.name = (typeof project.name === 'string' && project.name.trim()) ? project.name.slice(0, 30) : '제목 없음';
    if (typeof project.id !== 'string' || !project.id) project.id = U.uid('p');
    if (!project.master || typeof project.master !== 'object' || Array.isArray(project.master)) project.master = {};
    project.master = Object.assign(defaultMaster(), project.master);
    project.master.eq = numArr(project.master.eq, 3, -12, 12);
    project.master.comp = Object.assign(defaultMaster().comp, (project.master.comp && typeof project.master.comp === 'object') ? project.master.comp : {});
    const rawTracks = Array.isArray(project.tracks) ? project.tracks : [];
    project.tracks = rawTracks.filter(t => t && typeof t === 'object' && !Array.isArray(t)).map(t => {
      if (typeof t.id !== 'string' || !t.id) t.id = U.uid('t');
      if (typeof t.name !== 'string' || !t.name) t.name = t.type === 'drum' ? '드럼' : t.type === 'audio' ? '보컬' : t.type === 'sampler' ? '샘플러' : '신스';
      if (!['drum', 'synth', 'sampler', 'audio'].includes(t.type)) t.type = 'synth';
      const rawFx = (t.fx && typeof t.fx === 'object') ? t.fx : null;
      const legacyRack = rawFx ? !Array.isArray(rawFx.rack) : true;
      t.fx = Object.assign(defaultFx(), rawFx || {});
      t.fx.eq = numArr(t.fx.eq, 4, -12, 12);
      // EQ per-band frequency / Q / filter type
      const dEq = defaultEqBands();
      const rawEqB = Array.isArray(t.fx.eqBands) ? t.fx.eqBands : [];
      t.fx.eqBands = dEq.map((d, i) => {
        const src = (rawEqB[i] && typeof rawEqB[i] === 'object') ? rawEqB[i] : {};
        return {
          type: EQ_BAND_TYPES.includes(src.type) ? src.type : d.type,
          freq: clampNum(src.freq, 20, 20000, d.freq),
          q: clampNum(src.q, 0.1, 18, d.q),
        };
      });
      t.fx.comp = Object.assign(defaultFx().comp, (t.fx.comp && typeof t.fx.comp === 'object') ? t.fx.comp : {});
      t.fx.comp.thr = clampNum(t.fx.comp.thr, -48, 0, -18);
      t.fx.comp.ratio = clampNum(t.fx.comp.ratio, 1, 20, 3);
      t.fx.comp.atk = clampNum(t.fx.comp.atk, 0, 100, 10);
      t.fx.comp.rel = clampNum(t.fx.comp.rel, 10, 600, 140);
      t.fx.comp.makeup = clampNum(t.fx.comp.makeup, -18, 18, 0);
      t.fx.comp.knee = clampNum(t.fx.comp.knee, 0, 40, 6);
      t.fx.filter = Object.assign(defaultFilter(), (t.fx.filter && typeof t.fx.filter === 'object') ? t.fx.filter : {});
      if (!['lowpass', 'highpass', 'bandpass'].includes(t.fx.filter.type)) t.fx.filter.type = 'lowpass';
      t.fx.filter.freq = clampNum(t.fx.filter.freq, 40, 20000, 18000);
      t.fx.filter.q = clampNum(t.fx.filter.q, 0.2, 20, 0.7);
      t.fx.filter.mix = clampNum(t.fx.filter.mix, 0, 1, 1);
      t.fx.sat = clampNum(t.fx.sat, 0, 24, 0); t.fx.crush = clampNum(t.fx.crush, 0, 1, 0); t.fx.wow = clampNum(t.fx.wow, 0, 1, 0);
      t.fx.tapeMix = clampNum(t.fx.tapeMix, 0, 1, 1);
      t.fx.reverb = clampNum(t.fx.reverb, 0, 1, 0);
      t.fx.reverbDecay = clampNum(t.fx.reverbDecay, 0.4, 6, 2.4);
      t.fx.reverbPre = clampNum(t.fx.reverbPre, 0, 0.25, 0.02);
      t.fx.delay = clampNum(t.fx.delay, 0, 1, 0);
      if (!['1/4', '1/8', '1/16', '1/8d'].includes(t.fx.delayDiv)) t.fx.delayDiv = '1/8';
      t.fx.delayFb = clampNum(t.fx.delayFb, 0, 0.85, 0.36);
      t.fx.delayTone = clampNum(t.fx.delayTone, 400, 16000, 3200);
      t.fx.bypass = !!t.fx.bypass;
      // v7: legacy flat FX → populate only the plugins that were actually active (sound preserved); clean tracks stay empty
      const sr = sanitizeRack(t.fx.rack, t.id);
      // empty rack on a track whose FX values are non-default (pre-v7/starter) → derive active slots, never lose sound
      if (sr === null || (sr.length === 0 && deriveRackFromFx(t.fx, t.id).length > 0)) t.fx.rack = deriveRackFromFx(t.fx, t.id);
      else t.fx.rack = sr;
      // v6: role of audio tracks — vocal (mic) vs dedicated sample/resample tracks
      if (t.type === 'audio' && t.vocal == null) t.vocal = (String(t.name || '').indexOf('보컬') >= 0) || t.color === '#ff6b5e';
      if (t.volDb == null || !isFinite(+t.volDb)) t.volDb = t.vol != null ? (20 * Math.log10(Math.max(0.01, +t.vol || 1))) : -4;
      t.volDb = clampNum(t.volDb, -60, 12, -4);
      t.pan = clampNum(t.pan, -1, 1, 0); t.mute = !!t.mute; t.solo = !!t.solo;
      t.color = typeof t.color === 'string' ? t.color : COLORS[0];
      if (t.type === 'drum' && (!t.padEdits || typeof t.padEdits !== 'object')) t.padEdits = {};
      t.clips = (Array.isArray(t.clips) ? t.clips : []).filter(c => c && typeof c === 'object' && !Array.isArray(c)).map(c => {
        if (typeof c.id !== 'string' || !c.id) c.id = U.uid('c');
        c.start = clampNum(c.start, 0, 1024, 0);
        if (c.type !== 'audio') { c.type = undefined; delete c.type; c.length = clampNum(c.length, 0.25, 128, 4); if (!Array.isArray(c.notes)) c.notes = []; c.notes = c.notes.filter(n => n && typeof n === 'object' && isFinite(+n.pitch) && isFinite(+n.start)); }
        else {
          c.inPoint = clampNum(c.inPoint, 0, 3600, 0); if (c.outPoint != null) c.outPoint = clampNum(c.outPoint, 0, 3600, c.inPoint + 1);
          // voice pitch / tone shaping (mic.js + audio.js scheduleAudioClip): tape-style semitones + fine cents + tone tilt
          c.pitch = Math.round(clampNum(c.pitch, -12, 12, 0));
          c.detune = Math.round(clampNum(c.detune, -100, 100, 0));
          c.tone = Math.round(clampNum(c.tone, -100, 100, 0));
          c.fadeIn = Math.round(clampNum(c.fadeIn, 0, 30, 0) * 100) / 100;
          c.fadeOut = Math.round(clampNum(c.fadeOut, 0, 30, 0) * 100) / 100;
          c.reverse = !!c.reverse;
        }
        return c;
      });
      return t;
    });
    return project;
  }
  function sanitizeUi(raw) {
    const u = Object.assign(defaultUi(), (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {});
    u.octSpan = +u.octSpan === 1 ? 1 : 2;
    u.snap = [0, 0.125, 0.25, 0.5, 1, 2, 4].includes(+u.snap) ? +u.snap : 0.25;
    u.ppb = clampNum(u.ppb, 16, 168, 44);
    u.arrPx = clampNum(u.arrPx, 16, 96, 36);
    u.octave = clampNum(u.octave, 1, 5, 4);
    u.keyRoot = clampNum(u.keyRoot, 0, 11, 0) | 0;
    u.padMode = u.padMode === 'scale' ? 'scale' : 'chord';
    u.arpRate = clampNum(u.arpRate, 0.0625, 1, 0.25);
    u.stepBar = clampNum(u.stepBar, 0, MAX_BARS - 1, 0) | 0;
    if (!['auto', 'overdub', 'takes'].includes(u.recLoopMode)) u.recLoopMode = 'auto';
    u.xyX = clampNum(u.xyX, 0, 1, 0.5); u.xyY = clampNum(u.xyY, 0, 1, 0.5);
    ['scaleLock', 'arp', 'strum', 'autoQuantize', 'noteRepeat', 'sustain', 'fxOpen', 'xyLatch', 'xyAutoRec', 'focusPiano', 'miniPiano'].forEach(k => { u[k] = !!u[k]; });
    if (typeof u.scale !== 'string') u.scale = 'minor';
    if (typeof u.preset !== 'string') u.preset = 'grand';
    if (typeof u.kit !== 'string') u.kit = 'boombap';
    if (!['chord', 'scale'].includes(u.padMode)) u.padMode = 'chord';
    if (!['1/4', '1/8', '1/16', '1/32'].includes(u.repeatRate)) u.repeatRate = '1/8';
    // v7: legacy subview 'mic' moved into 악기 → 마이크
    if (u.subview === 'mic') { u.view = 'instruments'; u.instCat = 'mic'; u.subview = 'arrange'; }
    if (!['arrange', 'roll', 'mixer'].includes(u.subview)) u.subview = 'arrange';
    if (!['piano', 'mpc', 'step', 'mic'].includes(u.instCat)) u.instCat = 'piano';
    if (!['sound', 'scale', 'chord', 'skin'].includes(u.pianoDrawer)) u.pianoDrawer = null;
    if (!['track', 'master'].includes(u.fxPanel)) u.fxPanel = 'track';
    if (!['instruments', 'tracks', 'xyfx'].includes(u.view)) u.view = 'instruments';
    if (!['filter', 'tape', 'stutter', 'wash'].includes(u.xyMode)) u.xyMode = 'filter';
    u.fxOpen = false;
    return u;
  }

  /* ---------- IndexedDB ---------- */
  let dbp = null;
  function openDB() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      try {
        const r = indexedDB.open(DB_NAME, DB_VER);
        r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(AUDIO_STORE)) db.createObjectStore(AUDIO_STORE, { keyPath: 'id' }); };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      } catch (e) { reject(e); }
    });
    return dbp;
  }
  async function idbPut(obj) {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).put(obj);
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
    });
  }
  async function idbAll() {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const rq = tx.objectStore(AUDIO_STORE).getAll();
      rq.onsuccess = () => res(rq.result || []); rq.onerror = () => rej(rq.error);
    });
  }
  async function idbDel(id) {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).delete(id);
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
    });
  }

  /* ---------- audio cache ---------- */
  const audioCache = new Map(); // id -> {id, channels, sampleRate, duration, peaks, peak, rms, buffer, bufferRev}
  function makeAudioBuffer(channels, sampleRate) {
    const len = channels[0].length;
    let buf;
    try { buf = new AudioBuffer({ length: len, numberOfChannels: channels.length, sampleRate }); }
    catch (_) { buf = new OfflineAudioContext(1, 1, sampleRate).createBuffer(channels.length, len, sampleRate); }
    for (let c = 0; c < channels.length; c++) buf.copyToChannel(channels[c], c);
    return buf;
  }
  function computePeaks(arr, n) {
    n = n || 420;
    const out = new Float32Array(n), step = arr.length / n;
    for (let i = 0; i < n; i++) {
      const s = Math.floor(i * step), e = Math.max(s + 1, Math.min(arr.length, Math.floor((i + 1) * step)));
      let mx = 0;
      for (let j = s; j < e; j += Math.max(1, Math.floor((e - s) / 64))) { const v = Math.abs(arr[j]); if (v > mx) mx = v; }
      out[i] = mx;
    }
    return out;
  }
  function computePeaksCh(channels, n) {
    if (channels.length <= 1) return computePeaks(channels[0], n);
    const out = new Float32Array(n), len = channels[0].length, step = len / n;
    for (let i = 0; i < n; i++) {
      const s = Math.floor(i * step), e = Math.max(s + 1, Math.min(len, Math.floor((i + 1) * step)));
      const inc = Math.max(1, Math.floor((e - s) / 64));
      let mx = 0;
      for (let j = s; j < e; j += inc) {
        let v = 0;
        for (let c = 0; c < channels.length; c++) { const a = Math.abs(channels[c][j]); if (a > v) v = a; }
        if (v > mx) mx = v;
      }
      out[i] = mx;
    }
    return out;
  }
  function statsOf(ch, sr) {
    let peak = 0, sumSq = 0, n = 0;
    for (const d of ch) for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sumSq += d[i] * d[i]; n++; }
    return { peak, rms: Math.sqrt(sumSq / Math.max(1, n)), duration: ch[0].length / (sr || 44100) };
  }

  const Store = {
    COLORS, defaultFx, defaultMaster, defaultUi, LS, BAR_STEPS, MAX_BARS, defaultLoopRegion,
    FX_TYPES, defaultFilter, defaultEqBands, EQ_BAND_TYPES, fxTypeActive, deriveRackFromFx,
    project: null, ui: defaultUi(), audioCache,
    onChange: new Set(),
    _saveTimer: null, _uiTimer: null,

    /* ---- persistence ---- */
    _saveOk: true,
    persistNow() {
      clearTimeout(this._saveTimer);
      let ok = true;
      try { localStorage.setItem(LS.project, JSON.stringify(this.project)); } catch (e) { ok = false; }
      try { localStorage.setItem(LS.ui, JSON.stringify(this.ui)); } catch (e) { ok = false; }
      this._saveOk = ok;
      if (ok) { if (this.onPersisted) this.onPersisted(); }
      else if (this.onSaveError) this.onSaveError();
      return ok;
    },
    touch(immediate) {
      if (!this.project) return;
      this.project.updatedAt = U.nowIso();
      if (window.Engine) Engine.sync(this.project);
      if (immediate) this.persistNow();
      else {
        clearTimeout(this._saveTimer);
        this._saveTimer = setTimeout(() => this.persistNow(), 220);
      }
    },
    saveUi() {
      clearTimeout(this._uiTimer);
      this._uiTimer = setTimeout(() => { try { localStorage.setItem(LS.ui, JSON.stringify(this.ui)); } catch (e) { if (this.onSaveError) this.onSaveError(); } }, 150);
    },
    load() {
      let p = null, u = null;
      try { p = JSON.parse(localStorage.getItem(LS.project) || 'null'); } catch (e) { p = null; }
      try { u = JSON.parse(localStorage.getItem(LS.ui) || 'null'); } catch (e) { u = null; }
      try { this.project = p ? migrate(p) : buildDemoProject(); } catch (e) { this.project = buildDemoProject(); }
      this.ui = sanitizeUi(u);
      if (this.ui.armedTrackId && !this.project.tracks.some(t => t.id === this.ui.armedTrackId)) this.ui.armedTrackId = null;
      if (this.ui.mpcDrumId && !this.project.tracks.some(t => t.id === this.ui.mpcDrumId && t.type === 'drum')) this.ui.mpcDrumId = null;
      if (this.ui.micTrackId && !this.project.tracks.some(t => t.id === this.ui.micTrackId && t.type === 'audio' && t.vocal)) this.ui.micTrackId = null;
      if (this.ui.mixFxTrackId && !this.project.tracks.some(t => t.id === this.ui.mixFxTrackId)) this.ui.mixFxTrackId = null;
      this.ui.view = 'instruments'; // default launch screen is always the Piano (inside 악기)
      this.ui.instCat = 'piano';
      this.ui.subview = this.ui.subview || 'arrange';
      this.ui.fxOpen = false;
      this.ui.pianoDrawer = null;
      this.ui.mpcMode = 'pad';
      return this;
    },
    async loadAudioAll() {
      try {
        const all = await idbAll();
        for (const rec of all) {
          if (!rec || !rec.channels || audioCache.has(rec.id)) continue;
          const ch = rec.channels.map(c => (c instanceof Float32Array ? c : new Float32Array(c)));
          const sr = rec.sampleRate || 44100;
          const buffer = makeAudioBuffer(ch, sr);
          audioCache.set(rec.id, { id: rec.id, channels: ch, sampleRate: sr, duration: rec.duration || ch[0].length / sr, peaks: rec.peaks || computePeaks(ch[0], 420), peak: rec.peak || 0, rms: rec.rms || 0, buffer });
        }
        return true;
      } catch (e) { return false; }
    },
    async addAudioRecord(id, channels, sampleRate) {
      const sr = sampleRate || 44100;
      const duration = channels[0].length / sr;
      const buffer = makeAudioBuffer(channels, sr);
      const peaks = computePeaksCh(channels, 420);
      const st = statsOf(channels, sr);
      const data = { id, channels, sampleRate: sr, duration, peaks, peak: st.peak, rms: st.rms, buffer };
      audioCache.set(id, data);
      try { await idbPut({ id, channels, sampleRate: sr, duration, peaks, peak: st.peak, rms: st.rms }); } catch (e) {}
      return data;
    },
    revBuffer(data) {
      if (data.bufferRev) return data.bufferRev;
      const chs = data.channels.map(c => { const r = new Float32Array(c.length); for (let i = 0; i < c.length; i++) r[i] = c[c.length - 1 - i]; return r; });
      data.bufferRev = makeAudioBuffer(chs, data.sampleRate);
      return data.bufferRev;
    },
    /** Library loops are deterministic: regenerate any missing `loop_<id>_<bpm>` audio (e.g. after JSON restore on a new device). */
    async ensureMissingLoops() {
      if (!window.Loops || !this.project) return 0;
      const need = new Map();
      for (const t of this.project.tracks) for (const c of t.clips || []) {
        if (c.type === 'audio' && c.audioId && !audioCache.has(c.audioId)) {
          const m = /^loop_(.+)_(\d+)$/.exec(c.audioId);
          if (m && Loops.def(m[1])) need.set(c.audioId, [m[1], +m[2]]);
        }
      }
      let n = 0;
      for (const [aid, [lid, bpm]] of need) { try { await Loops.render(lid, bpm); n++; } catch (_) {} }
      return n;
    },
    async removeAudioRecord(id) { audioCache.delete(id); idbDel(id).catch(() => {}); },

    /** v6: expand project bars (4→8→16→32→64→128) so a clip/note ending at `endBeat` fits. */
    expandBarsTo(endBeat) {
      const p = this.project; if (!p) return false;
      const need = Math.ceil((+endBeat || 0) / 4);
      if (need <= p.bars || p.bars >= MAX_BARS) return false;
      const next = BAR_STEPS.find(b => b >= Math.max(p.bars, need)) || MAX_BARS;
      if (next === p.bars) return false;
      p.bars = next;
      return true;
    },
    /** v6: set/clamp the custom cycle loop region (marks Undo, persists). */
    setLoopRegion(patch) {
      const p = this.project; if (!p) return null;
      if (window.Undo) Undo.mark();
      const cur = p.loopRegion || defaultLoopRegion();
      const maxBar = Math.max(0, (p.bars | 0) - 1);
      let s = patch && patch.startBar != null ? clampNum(patch.startBar, 0, maxBar, 0) | 0 : cur.startBar | 0;
      let e = patch && patch.endBar != null ? clampNum(patch.endBar, 0, maxBar, maxBar) | 0 : cur.endBar | 0;
      s = Math.max(0, Math.min(maxBar, s)); e = Math.max(0, Math.min(maxBar, e));
      if (e < s) { if (patch && patch.endBar != null && !(patch.startBar != null)) s = e; else e = s; }
      p.loopRegion = { enabled: patch && patch.enabled != null ? !!patch.enabled : !!cur.enabled, startBar: s, endBar: e };
      this.touch();
      return p.loopRegion;
    },

    /* ---- project library ---- */
    _lib() {
      try {
        const a = JSON.parse(localStorage.getItem(LS.lib) || '[]');
        return Array.isArray(a) ? a.filter(x => x && typeof x === 'object' && x.id && x.data) : [];
      } catch (e) { return []; }
    },
    library() { return this._lib(); },
    addLibraryItem(item) {
      const lib = this._lib();
      const i = lib.findIndex(x => x.id === item.id);
      if (i >= 0) lib[i] = item; else lib.unshift(item);
      let ok = true;
      try { localStorage.setItem(LS.lib, JSON.stringify(lib)); } catch (e) { ok = false; }
      if (!ok && this.onSaveError) this.onSaveError();
      return ok;
    },
    saveToLibrary(name) {
      this.project.name = name || this.project.name || '제목 없음';
      const item = {
        id: this.project.id, name: this.project.name, updatedAt: U.nowIso(),
        bpm: this.project.bpm, bars: this.project.bars, trackCount: this.project.tracks.length,
        data: JSON.parse(JSON.stringify(this.project)),
      };
      const saved = this.addLibraryItem(item);
      item.saved = saved;
      this.touch(true);
      return item;
    },
    loadLibraryItem(id) {
      const lib = this._lib();
      const item = lib.find(x => x.id === id);
      if (!item) return false;
      try { this.setProject(migrate(JSON.parse(JSON.stringify(item.data)))); } catch (e) { return false; }
      if (window.Undo) Undo.reset();
      return true;
    },
    deleteLibraryItem(id) {
      const lib = this._lib().filter(x => x.id !== id);
      let ok = true;
      try { localStorage.setItem(LS.lib, JSON.stringify(lib)); } catch (e) { ok = false; }
      return ok;
    },
    setProject(p) {
      this.project = migrate(p);
      this.ui.armedTrackId = null; this.ui.selectedClipId = null; this.ui.mixFxTrackId = null; this.ui.lastRollClipId = null;
      this.ui.mpcDrumId = null; this.ui.micClipId = null; this.ui.micTrackId = null;
      this.touch(true);
    },
    /** Full project JSON backup (tracks, clips, notes, kit/preset, mix FX, master rack, XY automation, tempo...). */
    exportProjectJSON() { return JSON.stringify(this.project); },
    /** Restore a project from a JSON string or object (backup / Firebase / game storage). Returns true on success. */
    importProjectJSON(data) {
      let obj = data;
      try { if (typeof data === 'string') obj = JSON.parse(data); } catch (e) { return false; }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj) || !Array.isArray(obj.tracks)) return false;
      try { this.setProject(migrate(obj)); } catch (e) { return false; }
      if (window.Undo) Undo.reset();
      // restore deterministic library-loop audio that isn't in this browser's IndexedDB yet
      if (this.ensureMissingLoops) this.ensureMissingLoops().then(n => { if (n && window.App && App.refreshVisible) App.refreshVisible(); });
      return true;
    },
    newProject(kind) {
      this.setProject(kind === 'demo' ? buildDemoProject() : buildEmptyProject('새 프로젝트'));
      if (window.Undo) Undo.reset();
    },

    /* ---- track helpers ---- */
    track(id) { return this.project.tracks.find(t => t.id === id) || null; },
    armed() { return this.track(this.ui.armedTrackId); },
    nextColor() {
      const used = this.project.tracks.map(t => t.color);
      for (const c of COLORS) if (!used.includes(c)) return c;
      return COLORS[this.project.tracks.length % COLORS.length];
    },
    newTrack(type, opts) {
      opts = opts || {};
      const color = opts.color || this.nextColor();
      const t = {
        id: U.uid('t'), name: opts.name || (type === 'drum' ? '드럼' : type === 'audio' ? '보컬' : type === 'sampler' ? '샘플러' : '신스'), type, color,
        mute: false, solo: false, volDb: opts.volDb == null ? -4 : opts.volDb, pan: 0, fx: defaultFx(), clips: [],
      };
      if (type === 'drum') { t.kit = opts.kit || 'boombap'; t.padEdits = {}; if (opts.slices) t.slices = opts.slices; }
      if (type === 'audio') t.vocal = String(opts.name || '보컬').indexOf('보컬') >= 0;
      if (type === 'synth') t.preset = opts.preset || 'grand';
      if (type === 'sampler') { t.preset = 'grand'; t.sampler = opts.sampler || null; }
      return t;
    },
    addTrack(type, opts) {
      if (window.Undo) Undo.mark();
      opts = opts || {};
      const t = this.newTrack(type, opts);
      if (!opts.name && type === 'synth') t.name = (Engine.PRESETS[opts.preset || 'grand'] || {}).short || '신스';
      this.project.tracks.push(t);
      this.ui.armedTrackId = t.id;
      if (type === 'drum') this.ui.mpcDrumId = t.id;
      this.touch();
      return t;
    },
    removeTrack(id) {
      const i = this.project.tracks.findIndex(t => t.id === id);
      if (i < 0) return;
      if (window.Undo) Undo.mark();
      this.project.tracks.splice(i, 1);
      if (this.ui.armedTrackId === id) this.ui.armedTrackId = null;
      if (this.ui.mpcDrumId === id) this.ui.mpcDrumId = null;
      if (this.ui.mixFxTrackId === id) { this.ui.mixFxTrackId = null; this.ui.fxOpen = false; }
      if (this.ui.micTrackId === id) this.ui.micTrackId = null;
      if (this.ui.selectedClipId && !this.findClip(this.ui.selectedClipId)) this.ui.selectedClipId = null;
      this.touch();
    },
    moveTrack(id, dir) {
      const arr = this.project.tracks, i = arr.findIndex(t => t.id === id), j = i + dir;
      if (i < 0 || j < 0 || j >= arr.length) return false;
      if (window.Undo) Undo.mark();
      [arr[i], arr[j]] = [arr[j], arr[i]];
      this.touch();
      return true;
    },
    isAudible(t) {
      const anySolo = this.project.tracks.some(x => x.solo);
      return !t.mute && (!anySolo || t.solo);
    },

    /* ---- target tracks ---- */
    armedSynth() {
      const t = this.armed();
      return t && (t.type === 'synth' || t.type === 'sampler') ? t : null;
    },
    ensureSynthTrack(presetId) {
      let t = this.armedSynth();
      if (t) return t;
      // v5: when a drum/vocal track is armed (or nothing is armed), pick an existing synth track
      // first instead of silently stacking a duplicate "피아노" track at the bottom.
      t = this.project.tracks.find(x => x.type === 'synth') || this.project.tracks.find(x => x.type === 'sampler') || null;
      if (t) { this.ui.armedTrackId = t.id; this.saveUi(); return t; }
      t = this.addTrack('synth', { preset: presetId || this.ui.preset || 'grand' });
      this.ui.armedTrackId = t.id;
      this.saveUi();
      return t;
    },
    activeDrumTrack() {
      let t = this.track(this.ui.mpcDrumId);
      if (t && t.type === 'drum') return t;
      t = this.armed();
      if (t && t.type === 'drum') return t;
      t = this.project.tracks.find(x => x.type === 'drum') || null;
      if (t) this.ui.mpcDrumId = t.id;
      return t;
    },
    ensureDrumTrack() {
      let t = this.activeDrumTrack();
      if (t) { this.ui.mpcDrumId = t.id; return t; }
      t = this.addTrack('drum', { kit: this.ui.kit || 'boombap', name: '드럼' });
      this.ui.mpcDrumId = t.id;
      return t;
    },
    ensureVocalTrack() {
      // v6: vocal track is identified by t.vocal — dedicated sample/resample audio tracks never collide with it
      let t = this.ui.micTrackId ? this.track(this.ui.micTrackId) : null;
      if (t && t.type === 'audio' && t.vocal) return t;
      t = this.project.tracks.find(x => x.type === 'audio' && x.vocal) || null;
      if (t) { this.ui.micTrackId = t.id; return t; }
      t = this.addTrack('audio', { name: '보컬', color: '#c96a63' });
      t.vocal = true;
      // v8: a fresh vocal track always starts 100% dry — empty FX rack, reverb 0, delay 0
      t.fx = defaultFx();
      this.ui.micTrackId = t.id;
      return t;
    },
    /** v6: new dedicated audio track (sample import / resample) — never the vocal track. */
    addAudioTrack(name, opts) {
      opts = opts || {};
      const base = String(name || '오디오').trim().slice(0, 22) || '오디오';
      let nm = base, n = 2;
      while (this.project.tracks.some(t => t.type === 'audio' && t.name === nm)) nm = (base.slice(0, 19) + ' ' + (n++)).slice(0, 24);
      const t = this.addTrack('audio', { name: nm, color: opts.color });
      t.vocal = false;
      t.fx = defaultFx(); // v8: new audio tracks start 100% dry (empty rack · reverb 0 · delay 0)
      return t;
    },
    /** v6: reuse a dedicated audio track with this exact name, or create it (library loops). */
    ensureAudioTrackNamed(name) {
      const nm = String(name || '루프').trim().slice(0, 22) || '루프';
      let t = this.project.tracks.find(x => x.type === 'audio' && !x.vocal && x.name === nm) || null;
      if (t) { this.ui.armedTrackId = t.id; return t; }
      return this.addAudioTrack(nm);
    },

    /* ---- clip helpers ---- */
    findClip(clipId) {
      for (const t of this.project.tracks) for (const c of t.clips) if (c.id === clipId) return { track: t, clip: c };
      return null;
    },
    clipName(track, clip) {
      if (clip.name) return clip.name;
      const idx = track.clips.indexOf(clip) + 1;
      return (track.type === 'drum' ? '드럼 클립 ' : track.type === 'audio' ? '오디오 ' : '클립 ') + idx;
    },
    /** Tape-style playback rate of an audio clip: semitones + fine cents → speed/pitch factor. */
    clipPitchRate(clip) {
      const st = (+clip.pitch || 0) + (+clip.detune || 0) / 100;
      return Math.pow(2, st / 12);
    },
    clipDurBeats(clip) {
      if (clip.type === 'audio') {
        const raw = (clip.outPoint == null ? 0 : clip.outPoint) - (clip.inPoint || 0);
        return (raw || 0) / this.clipPitchRate(clip) / (60 / this.project.bpm);
      }
      return clip.length;
    },
    addClip(track, start, length, opts) {
      if (window.Undo) Undo.mark();
      opts = opts || {};
      start = Math.max(0, U.snapBeat(start == null ? 0 : start, 1));
      if (opts.noExpand !== true) this.expandBarsTo(start + (length || 4));
      length = Math.max(1, length || Math.min(16, this.project.bars * 4 - start) || 4);
      const clip = { id: U.uid('c'), start, length, notes: [], name: opts.name || '' };
      if (opts.audio) {
        Object.assign(clip, { type: 'audio', pitch: 0, detune: 0, tone: 0, fadeIn: 0, fadeOut: 0 }, opts.audio);
        if (clip.pitch == null) clip.pitch = 0; if (clip.detune == null) clip.detune = 0; if (clip.tone == null) clip.tone = 0;
        if (clip.fadeIn == null) clip.fadeIn = 0; if (clip.fadeOut == null) clip.fadeOut = 0;
      }
      track.clips.push(clip);
      track.clips.sort((a, b) => a.start - b.start);
      this.touch();
      return clip;
    },
    ensureClipAt(track, beat, minLen) {
      beat = Math.max(0, beat);
      const c = track.clips.find(c => c.type !== 'audio' && !c.mute && beat >= c.start - 1e-6 && beat < c.start + c.length - 1e-6);
      if (c) return c;
      const barStart = Math.floor(beat / 4) * 4;
      const len = Math.max(minLen || 4, Math.ceil((beat - barStart + 1) / 4) * 4);
      return this.addClip(track, barStart, len, { name: track.type === 'drum' ? '비트' : '' });
    },
    addNote(track, clipId, absBeat, pitch, dur, vel) {
      if (window.Undo) Undo.mark();
      const clip = track.clips.find(c => c.id === clipId);
      if (!clip) return null;
      const rel = Math.max(0, absBeat - clip.start);
      dur = Math.max(0.03, dur || 0.25);
      const note = { id: U.uid('n'), pitch: Math.round(pitch), start: Math.round(rel * 1000) / 1000, dur: Math.round(dur * 1000) / 1000, vel: U.clamp(vel == null ? 0.8 : vel, 0.05, 1) };
      clip.notes.push(note);
      if (rel + dur > clip.length) clip.length = Math.ceil((rel + dur) / 4) * 4 || 4;
      const end = clip.start + clip.length;
      this.expandBarsTo(end);
      this.touch();
      return note;
    },
    removeNote(clip, noteId) {
      const i = clip.notes.findIndex(n => n.id === noteId);
      if (i >= 0) { if (window.Undo) Undo.mark(); clip.notes.splice(i, 1); this.touch(); return true; }
      return false;
    },
    fitClip(clip) {
      let maxEnd = 0;
      for (const n of clip.notes) maxEnd = Math.max(maxEnd, n.start + n.dur);
      const minLen = Math.max(4, Math.ceil((maxEnd + 0.001) / 4) * 4);
      clip.length = Math.min(128, Math.max(clip.length, minLen));
    },
    deleteClip(clipId) {
      const f = this.findClip(clipId);
      if (!f) return;
      if (window.Undo) Undo.mark();
      f.track.clips = f.track.clips.filter(c => c.id !== clipId);
      if (this.ui.selectedClipId === clipId) this.ui.selectedClipId = null;
      if (this.ui.lastRollClipId === clipId) this.ui.lastRollClipId = null;
      this.touch();
    },
    duplicateClip(clipId) {
      const f = this.findClip(clipId);
      if (!f) return null;
      if (window.Undo) Undo.mark();
      const src = f.clip;
      const copy = JSON.parse(JSON.stringify(src));
      copy.id = U.uid('c');
      if (copy.notes) copy.notes.forEach(n => { n.id = U.uid('n'); });
      copy.start = src.start + src.length;
      this.expandBarsTo(copy.start + (copy.type === 'audio' ? this.clipDurBeats(copy) : copy.length));
      copy.name = (src.name || '클립') + ' 복사';
      f.track.clips.push(copy);
      f.track.clips.sort((a, b) => a.start - b.start);
      this.touch();
      return copy;
    },
    splitClip(clipId, beat) {
      const f = this.findClip(clipId);
      if (!f) return null;
      const c = f.clip;
      if (c.type === 'audio') return this.splitAudioClip(f.track, c, beat);
      if (beat <= c.start + 0.05 || beat >= c.start + c.length - 0.05) return null;
      if (window.Undo) Undo.mark();
      const rel = beat - c.start;
      const right = { id: U.uid('c'), start: beat, length: c.length - rel, notes: [], name: c.name || '' };
      const leftNotes = [];
      for (const n of c.notes) {
        if (n.start >= rel) {
          right.notes.push(Object.assign({}, n, { id: U.uid('n'), start: n.start - rel }));
        } else if (n.start + n.dur > rel) {
          const cut = rel - n.start;
          leftNotes.push(Object.assign({}, n, { dur: cut }));
          right.notes.push(Object.assign({}, n, { id: U.uid('n'), start: 0, dur: n.dur - cut }));
        } else leftNotes.push(n);
      }
      c.notes = leftNotes;
      c.length = rel;
      f.track.clips.push(right);
      f.track.clips.sort((a, b) => a.start - b.start);
      this.touch();
      return right;
    },
    /** v6: non-destructive audio clip split at absolute `beat` — two clips share the same audioId with adjusted inPoint/outPoint. */
    splitAudioClip(track, c, beat) {
      const durB = this.clipDurBeats(c);
      if (beat <= c.start + 0.05 || beat >= c.start + durB - 0.05) return null;
      const data = this.audioCache.get(c.audioId);
      const bd = 60 / this.project.bpm, rate = this.clipPitchRate(c);
      const inP = c.inPoint || 0, outP = c.outPoint == null ? (data ? data.duration : inP + durB * bd * rate) : c.outPoint;
      const relBeats = beat - c.start;
      const cut = inP + relBeats * bd * rate; // buffer seconds
      if (cut <= inP + 0.01 || cut >= outP - 0.01) return null;
      if (window.Undo) Undo.mark();
      const relOutSec = relBeats * bd;
      const rightDurSec = (outP - cut) / rate;
      // split edges are hard cuts: left loses fadeOut, right loses fadeIn (outer fades kept, clamped to half of each side)
      const origFi = c.fadeIn || 0, origFo = c.fadeOut || 0;
      const leftOutSec = relOutSec;
      c.fadeIn = Math.round(Math.min(origFi, leftOutSec / 2) * 100) / 100;
      c.fadeOut = 0;
      c.outPoint = Math.round(cut * 1000) / 1000;
      c.length = Math.round(relBeats * 1000) / 1000;
      const right = JSON.parse(JSON.stringify(c));
      right.id = U.uid('c');
      right.start = Math.round(beat * 1000) / 1000;
      right.inPoint = Math.round(cut * 1000) / 1000;
      right.outPoint = Math.round(outP * 1000) / 1000;
      right.length = Math.max(0.05, Math.round((durB - relBeats) * 1000) / 1000);
      right.fadeIn = 0;
      right.fadeOut = Math.round(Math.min(origFo, rightDurSec / 2) * 100) / 100;
      delete right.take; // split halves are not takes
      track.clips.push(right);
      track.clips.sort((a, b) => a.start - b.start);
      this.touch();
      return right;
    },
    reverseClip(clipId) {
      const f = this.findClip(clipId);
      if (!f) return;
      if (window.Undo) Undo.mark();
      const c = f.clip;
      if (c.type === 'audio') {
        c.reverse = !c.reverse;
        if (c.reverse) { const d = this.audioCache.get(c.audioId); if (d) this.revBuffer(d); }
      } else {
        for (const n of c.notes) {
          const ns = c.length - (n.start + n.dur);
          n.start = Math.round(Math.max(0, ns) * 1000) / 1000;
        }
        c.notes.sort((a, b) => a.start - b.start);
      }
      this.touch();
    },
    quantizeNotes(notes, step) {
      if (!step || step <= 0) return 0;
      let n = 0;
      for (const x of notes) {
        const st = Math.round(x.start / step) * step;
        const du = Math.max(step, Math.round(x.dur / step) * step);
        if (Math.abs(st - x.start) > 1e-4 || Math.abs(du - x.dur) > 1e-4) n++;
        x.start = Math.round(st * 1000) / 1000; x.dur = Math.round(du * 1000) / 1000;
      }
      return n;
    },
    quantizeClip(clip, step) {
      if (!clip || clip.type === 'audio' || !step) return 0;
      if (window.Undo) Undo.mark();
      const n = this.quantizeNotes(clip.notes, step);
      clip.notes.sort((a, b) => a.start - b.start);
      if (n) this.touch();
      return n;
    },
    quantizeTrack(track, step) {
      if (!track || !step) return 0;
      if (window.Undo) Undo.mark();
      let n = 0;
      for (const c of track.clips) { if (c.type !== 'audio') n += this.quantizeNotes(c.notes, step); }
      if (n) this.touch();
      return n;
    },
  };

  window.Store = Store;
})();
