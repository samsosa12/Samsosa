/* JJ:AM DAW — app.js : boot, navigation (3 tabs 악기 · 트랙 · FX + project/library/guide screens),
   instrument category switch (피아노 · MPC · 스텝 · 마이크), top bar transport,
   frame loop (master meter / playhead / status), resize handling. */
(function () {
  'use strict';
  const U = window.U;

  const App = {
    _backView: 'instruments', _backInstCat: 'piano', _backSub: 'arrange', _guideBack: null,
    _raf: null, _stateSig: '', _lastPos: '',
  };
  const el = id => document.getElementById(id);
  const INST = ['piano', 'mpc', 'step', 'mic'];

  /* Ghost-click guard: when a view is switched while a touch is still down (e.g. holding a pad
     with one finger and tapping the nav with another), the browser fires a synthetic click at
     the finger's coordinates on the NEW view — hitting random chips. Remember the touch
     sequence at switch time and swallow a click that came from that same old touch. */
  let _touchSeq = 0, _ghostTouchSeq = -1, _ghostUntil = 0, _lastPtrType = '';

  App.curInst = function () { return Store.ui.view === 'instruments' ? (Store.ui.instCat || 'piano') : null; };
  App.isPianoView = function () { return Store.ui.view === 'instruments' && (Store.ui.instCat || 'piano') === 'piano'; };
  App.isMpcView = function () { const c = App.curInst(); return c === 'mpc' || c === 'step'; };
  App.isMicView = function () { return Store.ui.view === 'instruments' && Store.ui.instCat === 'mic'; };

  App.init = function () {
    Store.load();
    // modules
    Piano.init(); Mpc.init(); Arrange.init(); Roll.init(); Mixer.init(); Mixer.initEvents(); Mic.init();
    if (window.KeyDetect && KeyDetect.init) KeyDetect.init();
    XyFx.init(); Project.init(); Library.init(); Help.init();
    if (window.MiniPiano && MiniPiano.init) MiniPiano.init();
    if (window.Embed && Embed.init) Embed.init();
    Store.onPersisted = () => { const s = el('projSaved'); if (s) { s.textContent = '저장됨'; s.classList.remove('err'); s.classList.add('flash'); setTimeout(() => s.classList.remove('flash'), 500); } };
    let _saveWarnT = 0;
    Store.onSaveError = () => {
      const s = el('projSaved'); if (s) { s.textContent = '저장 실패'; s.classList.add('err'); }
      const now = Date.now();
      if (now - _saveWarnT > 6000) { _saveWarnT = now; U.toast('저장 공간이 부족해 자동 저장에 실패했어요 — 프로젝트에서 WAV로 내보내 백업하세요'); }
    };
    // bottom nav (3 tabs)
    el('nav').addEventListener('click', e => {
      const b = e.target.closest('[data-view]');
      if (b) App.setView(b.dataset.view);
    });
    // 악기 category bar (피아노 · MPC · 스텝 · 마이크)
    const cats = el('instCats');
    if (cats) cats.addEventListener('click', e => {
      const b = e.target.closest('[data-inst]');
      if (b) App.setInst(b.dataset.inst);
    });
    el('tracksSubtabs').addEventListener('click', e => {
      const b = e.target.closest('[data-sub]');
      if (b) App.setSub(b.dataset.sub);
    });
    // topbar transport
    el('btnPlay').addEventListener('click', () => { Transport.toggle(); });
    el('btnRec').addEventListener('click', () => { App.toggleRec(); });
    el('btnHome').addEventListener('click', () => { Transport.home(); App.onBeat(Transport.playhead); });
    el('btnLoop').addEventListener('click', () => { if (window.Undo) Undo.mark(); Store.project.loop = !Store.project.loop; Store.touch(true); App.updateTransport(); if (Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') Arrange.render(); });
    el('recLoopModeBtn').addEventListener('click', () => App.cycleRecLoopMode());
    el('btnMetro').addEventListener('click', () => {
      if (window.Undo) Undo.mark();
      Store.project.metronome = !Store.project.metronome; Store.touch(true);
      App.updateTransport();
      if (Store.ui.view === 'project') Project.render();
      U.toast(Store.project.metronome ? '메트로놈 ON — 재생하면 박마다 클릭 소리가 나요' : '메트로놈 OFF');
    });
    el('bpmDown').addEventListener('click', () => App.nudgeBpm(-1));
    el('bpmUp').addEventListener('click', () => App.nudgeBpm(1));
    const bv = document.querySelector('.bpm-val');
    if (bv) { bv.style.cursor = 'pointer'; bv.title = '탭 템포 — 두드려서 BPM 맞추기'; bv.addEventListener('click', () => App.tapTempo()); }
    el('projBtn').addEventListener('click', () => App.openProject());
    const gb = el('guideBtn');
    if (gb) gb.addEventListener('click', () => App.openGuide());
    const gback = el('guideBack');
    if (gback) gback.addEventListener('click', () => App.closeGuide());
    el('soloBadge').addEventListener('click', () => {
      if (window.Undo) Undo.mark();
      Store.project.tracks.forEach(t => { t.solo = false; t.mute = false; });
      Store.touch(); App.updateTransport(); App.refreshVisible(); if (window.Mixer) Mixer.render(); if (window.Arrange) Arrange.render();
      U.toast('SOLO/MUTE 모두 해제했어요');
    });
    // wheel over bpm
    el('bpmBox').addEventListener('wheel', e => { e.preventDefault(); App.nudgeBpm(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    // transport callbacks
    Transport.onState = () => App.updateTransport();
    Transport.onBeat = beat => App.onBeat(beat);
    // resize → re-flow current view (portrait ↔ landscape split layouts)
    let rt = null;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => App.onResize(), 110); });
    window.addEventListener('orientationchange', () => { clearTimeout(rt); rt = setTimeout(() => App.onResize(), 200); });
    window.addEventListener('pagehide', () => { try { Store.persistNow(); } catch (_) {} });
    // iOS notification shade / app switcher / swipe-up can swallow pointerup — never leave notes/FX hanging
    document.addEventListener('touchstart', () => { _touchSeq++; }, { capture: true, passive: true });
    // v7: synchronous iOS Safari / PWA audio unlock on every user gesture + auto-resume after returning to the app
    const _unlockAudio = () => { try { if (window.Engine && Engine.unlock) Engine.unlock(); } catch (_) {} };
    ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, _unlockAudio, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) _unlockAudio(); });
    window.addEventListener('pageshow', _unlockAudio);
    window.addEventListener('focus', _unlockAudio);
    // v6: iOS Safari long-press magnifier loupe / callout guard on pure pointer-driven performance surfaces.
    // preventDefault on touchstart still lets pointerdown/pointermove/pointerup run (multi-touch playing, glissando, slides),
    // while blocking the native long-press loupe, text selection and double-tap zoom.
    const _noLoupeSel = '.keyboard, .mp-keys, .padgrid, #chordPads, .xy-pad, .bend-strip, #fxEqCurve';
    document.addEventListener('touchstart', e => {
      const t = e.target;
      if (t && t.closest && t.closest(_noLoupeSel)) { if (e.cancelable) e.preventDefault(); }
    }, { passive: false, capture: true });
    document.addEventListener('selectstart', e => {
      const tag = (e.target && e.target.tagName) || '';
      if (!/INPUT|TEXTAREA|SELECT/.test(tag)) e.preventDefault();
    }, { capture: true });
    document.addEventListener('pointerdown', e => { _lastPtrType = e.pointerType || 'mouse'; }, true);
    document.addEventListener('click', e => {
      if (_ghostUntil && performance.now() < _ghostUntil && _touchSeq <= _ghostTouchSeq && _lastPtrType !== 'mouse') {
        e.preventDefault(); e.stopPropagation(); _ghostUntil = 0;
      }
    }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) App.releaseAllInputs(); });
    window.addEventListener('blur', () => App.releaseAllInputs());
    // Offline PWA: network-first service worker (see sw.js)
    if ('serviceWorker' in navigator) { try { navigator.serviceWorker.register('./sw.js').catch(() => {}); } catch (_) {} }

    if (window.Undo && Undo.init) Undo.init();
    if (window.Hotkeys && Hotkeys.init) Hotkeys.init();
    App.setView((window.Embed && Embed.startView && Embed.startView()) || 'instruments');
    App.updateTransport();
    App._loop();
    // async: load persisted audio buffers → regenerate missing library loops → refresh if needed
    Store.loadAudioAll().then(() => Store.ensureMissingLoops()).then(n => {
      if (n) { App.refreshVisible(); if (Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') Arrange.render(); }
    });
    // debug/test hooks
    window.JJAM = { App, Store, Engine, Transport, Piano, Mpc: window.Mpc, Arrange, Roll, Mixer, Mic, KeyDetect: window.KeyDetect, XyFx, Project, Library, Help, Loops, Hotkeys: window.Hotkeys, JJAMTheme: window.JJAMTheme };
  };

  /** v6: which loop-recording kind applies to the current screen (for the topbar 쌓기/테이크 toggle). */
  App.recLoopKindNow = function () {
    if (Store.ui.view === 'instruments') {
      const c = Store.ui.instCat || 'piano';
      if (c === 'mic') return 'mic';
      if (c === 'mpc' || c === 'step') return 'drum';
      return 'midi';
    }
    return 'midi';
  };
  App.recLoopModeNow = function () {
    const m = Store.ui.recLoopMode;
    if (m === 'overdub' || m === 'takes') return m;
    return App.recLoopKindNow() === 'mic' ? 'takes' : 'overdub';
  };
  App.cycleRecLoopMode = function () {
    const cur = App.recLoopModeNow();
    const next = cur === 'overdub' ? 'takes' : 'overdub';
    Store.ui.recLoopMode = next; Store.saveUi();
    App.updateTransport();
    U.toast(next === 'overdub'
      ? '루프 녹음 · 쌓기(Overdub) — 한 클립에 겹쳐 쌓고, 다음 패스부터 바로 재생돼요'
      : '루프 녹음 · 테이크(Takes) — 패스마다 Take가 새로 생기고 이전 테이크는 자동 음소거돼요');
  };

  /** v6/v7: open a track's INSERT FX plugin rack directly from a track header and return cleanly on close. */
  App.openTrackFx = function (trackId, returnSub) {
    if (!window.Mixer) return;
    App.releaseAllInputs();
    Store.ui.mixFxTrackId = trackId; Store.ui.fxPanel = 'track'; Store.ui.fxOpen = true; Store.saveUi();
    if (!(Store.ui.view === 'tracks' && Store.ui.subview === 'mixer')) { App.setView('tracks'); App.setSub('mixer'); }
    Mixer._returnSub = returnSub || null;
    Mixer.render();
  };

  App.nudgeBpm = function (d) {
    const p = Store.project;
    const next = U.clamp((p.bpm || 90) + d, 40, 220);
    if (next === p.bpm) return;
    if (window.Undo) Undo.markCoalesced('bpm', 500);
    p.bpm = next;
    Store.touch(true);
    App.updateTransport();
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') Arrange.render();
    if (Store.ui.view === 'project') Project.render();
  };

  /** Tap tempo: tap the BPM badge (top bar) or the TAP button (project screen). */
  App.tapTempo = function () {
    const now = performance.now();
    if (this._taps && this._taps.length && now - this._taps[this._taps.length - 1] > 2000) this._taps = [];
    this._taps = this._taps || [];
    this._taps.push(now);
    if (this._taps.length > 6) this._taps.shift();
    const n = this._taps.length;
    if (n < 2) { U.toast('탭 템포 — 원하는 박자에 맞춰 계속 두드려 주세요'); return; }
    const iv = (this._taps[n - 1] - this._taps[0]) / (n - 1);
    if (!(iv > 120)) return;
    const bpm = U.clamp(Math.round(60000 / iv), 40, 220);
    const p = Store.project;
    if (bpm !== p.bpm) {
      if (window.Undo) Undo.markCoalesced('bpm', 500);
      p.bpm = bpm; Store.touch(true); App.updateTransport();
      if (Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') Arrange.render();
      if (Store.ui.view === 'project') Project.render();
      U.toast('TAP TEMPO · ' + bpm + ' BPM');
    }
  };

  /** Release every held performance input (piano keys, chord pads, arps, MPC pads/repeat, XY pad). */
  App.releaseAllInputs = function () {
    const hadTouch = !!(window.Piano && (Piano.ptr.size || Piano.padPtr.size || Piano.sustained.size || Piano.arps.size || Math.abs(Piano.bend || 0) > 0.01)) ||
      !!(window.Mpc && Mpc.ptr && Mpc.ptr.size) || !!(window.XyFx && XyFx.touching);
    if (hadTouch) { _ghostTouchSeq = _touchSeq; _ghostUntil = performance.now() + 1500; }
    try { if (window.Piano && Piano.releaseAll) Piano.releaseAll(); } catch (_) {}
    try { if (window.Mpc && Mpc.releaseAll) Mpc.releaseAll(); } catch (_) {}
    try { if (window.XyFx && XyFx.releaseAll) XyFx.releaseAll(); } catch (_) {}
    try { if (window.MiniPiano && MiniPiano.releaseAll) MiniPiano.releaseAll(); } catch (_) {}
  };

  /** v7: switch instrument category inside 악기 (piano · mpc · step · mic). */
  App.setInst = function (cat) {
    if (!INST.includes(cat)) cat = 'piano';
    if (Store.ui.view !== 'instruments') { App.setView('instruments', { inst: cat }); return; }
    const prevCat = Store.ui.instCat || 'piano';
    if (prevCat === 'mic' && cat !== 'mic') { try { if (window.KeyDetect && KeyDetect.stop) KeyDetect.stop(); } catch (_) {} }
    if (prevCat !== cat) App.releaseAllInputs();
    Store.ui.instCat = cat;
    Store.ui.mpcMode = cat === 'step' ? 'step' : (cat === 'mpc' ? 'pad' : Store.ui.mpcMode);
    Store.saveUi();
    const shown = cat === 'piano' ? 'view-piano' : cat === 'mic' ? 'view-mic' : 'view-mpc';
    U.$$('#instCats [data-inst]').forEach(b => {
      const on = b.dataset.inst === cat;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    U.$$('#view-instruments .inst-sub').forEach(v => v.classList.toggle('active', v.id === shown));
    if (cat === 'mic') {
      if (prevCat !== 'mic' || !(window.Mic && Mic._active)) Mic.show(); else Mic.render();
    } else if (prevCat === 'mic') {
      Mic.hide();
    }
    if (cat === 'piano') Piano.show();
    else if (cat === 'mpc' || cat === 'step') Mpc.show();
    App.updateTransport();
    if (window.Embed && Embed.sync) Embed.sync();
    if (window.MiniPiano && MiniPiano.sync) MiniPiano.sync();
  };

  App.setView = function (name, opts) {
    opts = opts || {};
    if (name === 'project') return App.openProject();
    if (name === 'library') return App.openLibrary();
    // legacy aliases → 악기 categories
    if (name === 'piano') { name = 'instruments'; opts.inst = 'piano'; }
    else if (name === 'mpc') { name = 'instruments'; opts.inst = 'mpc'; }
    else if (name === 'mic') { name = 'instruments'; opts.inst = 'mic'; }
    if (!['instruments', 'tracks', 'xyfx', 'guide'].includes(name)) name = 'instruments';
    const prev = Store.ui.view;
    if (name !== prev) App.releaseAllInputs();
    // hide active module loops when leaving
    if (prev === 'tracks' && Store.ui.subview === 'mixer') Mixer.hide();
    if (prev === 'instruments' && Store.ui.instCat === 'mic' && name !== 'instruments') {
      try { if (window.KeyDetect && KeyDetect.stop) KeyDetect.stop(); } catch (_) {}
      Mic.hide();
    }
    if (prev === 'xyfx' && name !== 'xyfx') XyFx.hide();
    if (prev === 'library') Library.hide();
    if (name !== 'tracks' && window.Mixer) { Mixer._returnSub = null; Store.ui.fxOpen = false; }
    Store.ui.view = name;
    U.$$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    U.$$('#nav [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === name));
    document.body.dataset.view = name;
    if (name === 'instruments') App.setInst(opts.inst || Store.ui.instCat || 'piano');
    else if (name === 'tracks') App.setSub(Store.ui.subview || 'arrange');
    else if (name === 'xyfx') XyFx.show();
    else if (name === 'guide') Help.show();
    App.updateTransport();
    if (window.Embed && Embed.sync) Embed.sync();
    if (window.MiniPiano && MiniPiano.sync) MiniPiano.sync();
  };

  App.setSub = function (sub) {
    if (sub === 'mic') return App.setView('instruments', { inst: 'mic' });
    if (!['arrange', 'roll', 'mixer'].includes(sub)) sub = 'arrange';
    const prev = Store.ui.subview;
    if (Store.ui.view !== 'tracks') {
      Store.ui.view = 'tracks';
      U.$$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-tracks'));
      U.$$('#nav [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === 'tracks'));
      document.body.dataset.view = 'tracks';
    }
    if (prev === 'mixer' && sub !== 'mixer') { Mixer.hide(); Store.ui.fxOpen = false; if (window.Mixer) Mixer._returnSub = null; }
    Store.ui.subview = sub;
    Store.saveUi();
    U.$$('#tracksSubtabs [data-sub]').forEach(b => b.classList.toggle('on', b.dataset.sub === sub));
    U.$$('#view-tracks .subview').forEach(v => v.classList.toggle('active', v.id === 'sub-' + sub));
    if (sub === 'arrange') { Arrange.show(); }
    else {
      if (window.Roll) Roll.unmount();
      const rp = el('arrRight'); if (rp) rp.hidden = true;
      if (window.Roll) { if (Roll.panel && Roll.host && Roll.host.id === 'arrRollHost') Roll.hide(); }
    }
    if (sub === 'roll') { Roll.show(); }
    else if (sub === 'mixer') { Mixer.show(); }
    App.updateTransport();
    if (window.MiniPiano && MiniPiano.sync) MiniPiano.sync();
  };

  App.openRoll = function (clipId) {
    Roll.setClip(clipId);
    App.setView('tracks');
    App.setSub('roll');
    Roll.show();
  };

  App.openGuide = function () {
    if (Store.ui.view !== 'guide') App._guideBack = { view: Store.ui.view, instCat: Store.ui.instCat, subview: Store.ui.subview };
    App.setView('guide');
  };
  App.closeGuide = function () {
    const b = App._guideBack || { view: 'instruments', instCat: 'piano', subview: 'arrange' };
    if (b.view === 'tracks') { App.setView('tracks'); App.setSub(b.subview || 'arrange'); }
    else if (b.view === 'instruments') App.setView('instruments', { inst: b.instCat || 'piano' });
    else App.setView(b.view || 'instruments');
  };

  App.openProject = function () {
    App.releaseAllInputs();
    if (!['project', 'library'].includes(Store.ui.view)) { App._backView = Store.ui.view; App._backInstCat = Store.ui.instCat; App._backSub = Store.ui.subview; }
    if (Store.ui.view === 'instruments' && Store.ui.instCat === 'mic') { try { if (window.KeyDetect && KeyDetect.stop) KeyDetect.stop(); } catch (_) {} Mic.hide(); }
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'mixer') { Mixer.hide(); Store.ui.fxOpen = false; }
    if (Store.ui.view === 'xyfx') XyFx.hide();
    if (Store.ui.view === 'library') Library.hide();
    Store.ui.view = 'project';
    U.$$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-project'));
    U.$$('#nav [data-view]').forEach(b => b.classList.remove('on'));
    Project.show();
    App.updateTransport();
  };
  App.openLibrary = function () {
    App.releaseAllInputs();
    if (!['project', 'library'].includes(Store.ui.view)) { App._backView = Store.ui.view; App._backInstCat = Store.ui.instCat; App._backSub = Store.ui.subview; }
    if (Store.ui.view === 'instruments' && Store.ui.instCat === 'mic') { try { if (window.KeyDetect && KeyDetect.stop) KeyDetect.stop(); } catch (_) {} Mic.hide(); }
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'mixer') { Mixer.hide(); Store.ui.fxOpen = false; }
    if (Store.ui.view === 'xyfx') XyFx.hide();
    Store.ui.view = 'library';
    U.$$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-library'));
    U.$$('#nav [data-view]').forEach(b => b.classList.remove('on'));
    Library.show();
    App.updateTransport();
  };
  App.goBack = function () {
    Library.hide();
    const b = App._backView || 'instruments';
    if (b === 'tracks') { App.setView('tracks'); App.setSub(App._backSub || 'arrange'); }
    else if (b === 'instruments') App.setView('instruments', { inst: App._backInstCat || 'piano' });
    else App.setView(b);
  };

  /* ---------- recording context ---------- */
  App.recordContext = function () {
    const v = Store.ui.view, sub = Store.ui.subview;
    if (v === 'instruments') {
      const c = Store.ui.instCat || 'piano';
      if (c === 'mic') return { type: 'mic' };
      if (c === 'mpc' || c === 'step') return { type: 'drum', track: Store.ensureDrumTrack() };
      return { type: 'midi', track: Piano.recordTarget() };
    }
    if (v === 'tracks') {
      if (sub === 'roll' && Roll.clipId) {
        const f = Store.findClip(Roll.clipId);
        if (f) return { type: f.track.type === 'drum' ? 'drum' : 'midi', track: f.track };
      }
      const t = Store.armed();
      if (t) { if (t.type === 'audio') return { type: 'mic' }; return { type: t.type === 'drum' ? 'drum' : 'midi', track: t }; }
      return { type: 'midi', track: Store.ensureSynthTrack(Piano.currentPreset()) };
    }
    if (v === 'xyfx') return { type: 'xy' };
    return { type: 'midi', track: Store.ensureSynthTrack(Piano.currentPreset()) };
  };

  App.toggleRec = function () {
    // stop whatever is recording
    if (Transport.recording) { Transport.endRec(); App.updateTransport(); return; }
    if (window.Mic && Mic.isRecording()) { Mic.stop(); App.updateTransport(); return; }
    if (Store.ui.view === 'xyfx') { XyFx.toggleRec(); App.updateTransport(); return; }
    const ctx = App.recordContext();
    if (ctx.type === 'mic') { Mic.start(); return; }
    if (ctx.type === 'midi' || ctx.type === 'drum') {
      if (!ctx.track) { U.toast('녹음할 트랙이 없어요'); return; }
      Transport.startRecOn(ctx.track).then(() => { App.updateTransport(); if (App.isMpcView()) Mpc.render(); });
      return;
    }
  };
  App.toggleRecFor = function (where) {
    if (where === 'mpc') {
      if (Transport.recording) { Transport.endRec(); App.updateTransport(); Mpc.render(); return; }
      const t = Store.ensureDrumTrack();
      Transport.startRecOn(t).then(() => { App.updateTransport(); Mpc.render(); });
    } else App.toggleRec();
  };

  /* ---------- transport UI ---------- */
  App.updateTransport = function () {
    if (!el('btnPlay')) return;
    const p = Store.project;
    const playing = Transport.playing;
    el('btnPlay').innerHTML = U.icon(playing ? 'pause' : 'play', 22);
    el('btnPlay').classList.toggle('playing', playing);
    el('btnPlay').setAttribute('aria-label', playing ? '일시정지' : '재생');
    el('bpmVal').textContent = p.bpm;
    el('projName').textContent = p.name;
    el('btnLoop').classList.toggle('on', !!p.loop);
    const rlm = el('recLoopModeBtn'), rlmT = el('recLoopModeTxt');
    if (rlm && rlmT) {
      const mode = App.recLoopModeNow();
      rlmT.textContent = mode === 'takes' ? '테이크' : '쌓기';
      rlm.classList.toggle('takes', mode === 'takes');
      rlm.classList.toggle('on', mode === 'takes');
      rlm.setAttribute('aria-pressed', mode === 'takes' ? 'true' : 'false');
      rlm.title = '루프 반복 녹음 모드: ' + (mode === 'takes' ? '테이크(Takes) — 패스마다 새 테이크' : '쌓기(Overdub) — 한 클립에 겹쳐 녹음') + ' · 탭해서 전환';
    }
    if (el('btnMetro')) { el('btnMetro').classList.toggle('on', !!p.metronome); el('btnMetro').setAttribute('aria-pressed', p.metronome ? 'true' : 'false'); }
    const anySolo = p.tracks.some(t => t.solo);
    const soloN = p.tracks.filter(t => t.solo).length;
    const muteN = p.tracks.filter(t => t.mute).length;
    const sb = el('soloBadge');
    const flags = [];
    if (anySolo) flags.push(`SOLO ${soloN}`);
    if (muteN) flags.push(`MUTE ${muteN}`);
    if (anySolo || muteN) flags.push('전체 해제 ✕');
    if (p.master && p.master.bypass) flags.push('MST BYP');
    if (flags.length) { sb.hidden = false; sb.textContent = flags.join(' · '); sb.classList.toggle('warn', !anySolo && (!!(p.master && p.master.bypass) || muteN > 0)); }
    else sb.hidden = true;
    App._syncRecUI();
  };
  App._syncRecUI = function () {
    const recActive = Transport.recording || (window.Mic && Mic.isRecording()) || !!Store.ui.xyAutoRec;
    const br = el('btnRec');
    if (br) { br.classList.toggle('on', recActive); br.setAttribute('aria-label', recActive ? '녹음 정지' : '녹음'); }
    if (window.Embed && Embed.syncRec) Embed.syncRec();
    App.updateRecPill();
    if (window.MiniPiano && MiniPiano.renderHeader) MiniPiano.renderHeader();
  };

  /** v5: live recording feedback pill — "● 녹음 중 · 3음" while a take is armed. */
  App.updateRecPill = function () {
    const p = el('recLivePill'); if (!p) return;
    const rec = !!(window.Transport && Transport.recording);
    if (!rec) {
      if (!p.hidden) p.hidden = true;
      App._recPillTxt = '';
      return;
    }
    const txt = '● 녹음 중 · ' + (Transport.recCount || 0) + '음';
    if (App._recPillTxt !== txt) { App._recPillTxt = txt; p.textContent = txt; }
    if (p.hidden) p.hidden = false;
    if (window.MiniPiano && MiniPiano.renderHeader) { try { MiniPiano.renderHeader(); } catch (_) {} }
  };

  App.onBeat = function (beat) {
    // position readout
    const b = Math.max(0, beat);
    const bar = Math.floor(b / 4) + 1, bt = Math.floor(b % 4) + 1, sx = Math.floor((b % 1) * 4) + 1;
    const key = bar + ':' + bt + ':' + sx;
    if (key !== App._lastPos) {
      App._lastPos = key;
      const pb = el('posBars'); if (pb) { pb.textContent = String(bar).padStart(2, '0'); el('posBeats').textContent = bt; el('posSix').textContent = sx; }
    }
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') {
      Arrange.setPlayhead(beat);
      if (window.Transport && Transport.recording && Arrange.onRecFrame) { try { Arrange.onRecFrame(beat); } catch (_) {} }
    }
    if (window.Roll) {
      Roll.setPlayhead(beat);
      if (window.Transport && Transport.recording && Roll.isOpen && Roll.isOpen() && Roll.onRecFrame) { try { Roll.onRecFrame(beat); } catch (_) {} }
    }
    if (window.XyFx) XyFx.onBeat(beat);
    if (App.isMpcView() && window.Mpc && Mpc.onBeat) { try { Mpc.onBeat(beat); } catch (_) {} }
    if (window.Transport && Transport.recording) App.updateRecPill();
  };

  /* ---------- frame loop: master meter + status ---------- */
  App._loop = function () {
    const g = Engine.liveGraph && Engine.liveGraph();
    if (g && g.master && g.master.analyser) {
      const buf = App._mBuf || (App._mBuf = new Float32Array(256));
      g.master.analyser.getFloatTimeDomainData(buf);
      let pk = 0, sq = 0;
      for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > pk) pk = a; sq += buf[i] * buf[i]; }
      const bar = el('masterMiniBar');
      if (bar) { bar.style.width = Math.min(100, Math.sqrt(sq / buf.length) * 170) + '%'; bar.classList.toggle('hot', pk > 0.97); }
    }
    // recursive sync of rec UI state
    const sig = (Transport.recording ? 'R' : '') + (Transport.playing ? 'P' : '') + ((window.Mic && Mic.isRecording()) ? 'M' : '') + (Store.ui.xyAutoRec ? 'X' : '') + (Store.ui.view || '') + (Store.ui.instCat || '') + (Store.ui.subview || '');
    if (sig !== App._stateSig) {
      App._stateSig = sig;
      App._syncRecUI();
      if (App.isMpcView()) Mpc.render();
      if (Store.ui.view === 'xyfx' && window.XyFx) { try { XyFx.render(); } catch (_) {} }
    }
    App._raf = requestAnimationFrame(App._loop);
  };

  App.onResize = function () {
    const v = Store.ui.view;
    if (v === 'instruments') {
      const c = Store.ui.instCat || 'piano';
      if (c === 'piano') Piano.render();
      else if (c === 'mic') Mic.render();
      else Mpc.render();
    } else if (v === 'tracks') {
      const sub = Store.ui.subview;
      if (sub === 'arrange') Arrange.show();
      else if (sub === 'roll') { if (window.Roll) Roll.unmount(); Roll.show(); }
      else if (sub === 'mixer') { Mixer.render(); }
    } else if (v === 'xyfx') XyFx.render();
    else if (v === 'guide') Help.render();
    else if (v === 'project') Project.render();
    else if (v === 'library') Library.render();
    if (window.MiniPiano && MiniPiano.sync) MiniPiano.sync();
  };

  App.refreshVisible = function () {
    const v = Store.ui.view;
    if (v === 'instruments') {
      const c = Store.ui.instCat || 'piano';
      if (c === 'piano') Piano.render();
      else if (c === 'mic') Mic.render();
      else Mpc.render();
    } else if (v === 'tracks') {
      const sub = Store.ui.subview;
      if (sub === 'arrange') Arrange.show();
      else if (sub === 'roll') Roll.refreshIfMounted();
      else if (sub === 'mixer') Mixer.render();
    } else if (v === 'xyfx') XyFx.render();
    else if (v === 'project') Project.render();
    else if (v === 'library') Library.render();
  };

  window.addEventListener('DOMContentLoaded', () => App.init());
  window.App = App;
})();
