/* JJ:AM DAW — app.js : boot, navigation (5 tabs + project/library screens), top bar
   transport, frame loop (master meter / playhead / status), resize handling. */
(function () {
  'use strict';
  const U = window.U;

  const App = {
    _backView: 'piano', _raf: null, _stateSig: '', _lastPos: '',
  };
  const el = id => document.getElementById(id);

  App.init = function () {
    Store.load();
    // modules
    Piano.init(); Mpc.init(); Arrange.init(); Roll.init(); Mixer.init(); Mixer.initEvents(); Mic.init(); XyFx.init();
    Project.init(); Library.init(); Help.init();
    Store.onPersisted = () => { const s = el('projSaved'); if (s) { s.textContent = '저장됨'; s.classList.add('flash'); setTimeout(() => s.classList.remove('flash'), 500); } };
    // nav tabs
    el('nav').addEventListener('click', e => {
      const b = e.target.closest('[data-view]');
      if (b) App.setView(b.dataset.view);
    });
    el('tracksSubtabs').addEventListener('click', e => {
      const b = e.target.closest('[data-sub]');
      if (b) App.setSub(b.dataset.sub);
    });
    // topbar transport
    el('btnPlay').addEventListener('click', () => { Transport.toggle(); });
    el('btnRec').addEventListener('click', () => { App.toggleRec(); });
    el('btnHome').addEventListener('click', () => { Transport.home(); App.onBeat(Transport.playhead); });
    el('btnLoop').addEventListener('click', () => { Store.project.loop = !Store.project.loop; Store.touch(true); App.updateTransport(); if (Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') Arrange.render(); });
    el('bpmDown').addEventListener('click', () => App.nudgeBpm(-1));
    el('bpmUp').addEventListener('click', () => App.nudgeBpm(1));
    el('projBtn').addEventListener('click', () => App.openProject());
    el('openProjBtn').addEventListener('click', () => App.openProject());
    el('soloBadge').addEventListener('click', () => {
      Store.project.tracks.forEach(t => { t.solo = false; t.mute = false; });
      Store.touch(); App.updateTransport(); App.refreshVisible(); U.toast('SOLO/MUTE 모두 해제했어요');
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

    App.setView('piano');
    App.updateTransport();
    App._loop();
    // async: load persisted audio buffers → refresh if needed
    Store.loadAudioAll().then(n => {
      if (n) { App.refreshVisible(); if (Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') Arrange.render(); }
    });
    // debug/test hooks
    window.JJAM = { App, Store, Engine, Transport, Piano, Mpc: window.Mpc, Arrange, Roll, Mixer, Mic, XyFx, Project, Library, Help, Loops };
  };

  App.nudgeBpm = function (d) {
    const p = Store.project;
    p.bpm = U.clamp((p.bpm || 90) + d, 40, 220);
    Store.touch(true);
    App.updateTransport();
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') Arrange.render();
    if (Store.ui.view === 'project') Project.render();
  };

  App.setView = function (name) {
    if (name === 'project') return App.openProject();
    if (name === 'library') return App.openLibrary();
    if (!['piano', 'mpc', 'tracks', 'xyfx', 'guide'].includes(name)) name = 'piano';
    // hide active module loops when leaving
    if (Store.ui.view === 'tracks') { if (Store.ui.subview === 'mixer') Mixer.hide(); if (Store.ui.subview === 'mic') Mic.hide(); }
    if (Store.ui.view === 'xyfx' && name !== 'xyfx') { XyFx.hide(); }
    if (Store.ui.view === 'library') Library.hide();
    Store.ui.view = name;
    U.$$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    U.$$('#nav [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === name));
    document.body.dataset.view = name;
    if (name === 'piano') Piano.show();
    else if (name === 'mpc') Mpc.show();
    else if (name === 'tracks') App.setSub(Store.ui.subview || 'arrange');
    else if (name === 'xyfx') XyFx.show();
    else if (name === 'guide') Help.show();
    App.updateTransport();
  };

  App.setSub = function (sub) {
    if (!['arrange', 'roll', 'mixer', 'mic'].includes(sub)) sub = 'arrange';
    const prev = Store.ui.subview;
    if (Store.ui.view !== 'tracks') { Store.ui.view = 'tracks'; U.$$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-tracks')); U.$$('#nav [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === 'tracks')); document.body.dataset.view = 'tracks'; }
    if (prev === 'mixer' && sub !== 'mixer') Mixer.hide();
    if (prev === 'mic' && sub !== 'mic') Mic.hide();
    Store.ui.subview = sub;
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
    else if (sub === 'mic') { Mic.show(); }
    App.updateTransport();
  };

  App.openRoll = function (clipId) {
    Roll.setClip(clipId);
    App.setView('tracks');
    App.setSub('roll');
    Roll.show();
  };

  App.openProject = function () {
    if (!['project', 'library'].includes(Store.ui.view)) App._backView = Store.ui.view;
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'mixer') Mixer.hide();
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'mic') Mic.hide();
    if (Store.ui.view === 'library') Library.hide();
    if (Store.ui.view === 'xyfx') XyFx.hide();
    Store.ui.view = 'project';
    U.$$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-project'));
    U.$$('#nav [data-view]').forEach(b => b.classList.remove('on'));
    Project.show();
    App.updateTransport();
  };
  App.openLibrary = function () {
    if (!['project', 'library'].includes(Store.ui.view)) App._backView = Store.ui.view;
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'mixer') { Mixer.hide(); }
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'mic') Mic.hide();
    if (Store.ui.view === 'xyfx') XyFx.hide();
    Store.ui.view = 'library';
    U.$$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-library'));
    U.$$('#nav [data-view]').forEach(b => b.classList.remove('on'));
    Library.show();
    App.updateTransport();
  };
  App.goBack = function () {
    Library.hide();
    App.setView(App._backView || 'piano');
  };

  /* ---------- recording context ---------- */
  App.recordContext = function () {
    const v = Store.ui.view, sub = Store.ui.subview;
    if (v === 'piano') return { type: 'midi', track: Piano.recordTarget() };
    if (v === 'mpc') return { type: 'drum', track: Store.ensureDrumTrack() };
    if (v === 'tracks') {
      if (sub === 'mic') return { type: 'mic' };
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
      Transport.startRecOn(ctx.track).then(() => { App.updateTransport(); if (Store.ui.view === 'mpc') Mpc.render(); });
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
    const anySolo = p.tracks.some(t => t.solo);
    const soloN = p.tracks.filter(t => t.solo).length;
    const sb = el('soloBadge');
    const flags = [];
    if (anySolo) flags.push(`SOLO ${soloN} · 내보내기는 전체 믹스`);
    if (p.master && p.master.bypass) flags.push('MST BYP');
    if (flags.length) { sb.hidden = false; sb.textContent = flags.join(' · ') + (anySolo ? ' ✕' : ''); siG(); }
    else sb.hidden = true;
    function siG() { sb.classList.toggle('warn', !!p.master.bypass && !anySolo); }
    App._syncRecUI();
  };
  App._syncRecUI = function () {
    const recActive = Transport.recording || (window.Mic && Mic.isRecording()) || !!Store.ui.xyAutoRec;
    const br = el('btnRec');
    if (br) { br.classList.toggle('on', recActive); br.setAttribute('aria-label', recActive ? '녹음 정지' : '녹음'); }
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
    if (Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') Arrange.setPlayhead(beat);
    if (window.Roll) Roll.setPlayhead(beat);
    if (window.XyFx) XyFx.onBeat(beat);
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
    const sig = (Transport.recording ? 'R' : '') + (Transport.playing ? 'P' : '') + ((window.Mic && Mic.isRecording()) ? 'M' : '') + (Store.ui.xyAutoRec ? 'X' : '') + (Store.ui.view || '') + (Store.ui.subview || '');
    if (sig !== App._stateSig) {
      App._stateSig = sig;
      App._syncRecUI();
      if (Store.ui.view === 'mpc') Mpc.render();
      if (Store.ui.view === 'tracks' && Store.ui.subview === 'mixer') { /* nothing */ }
    }
    App._raf = requestAnimationFrame(App._loop);
  };

  App.onResize = function () {
    const v = Store.ui.view;
    if (v === 'piano') Piano.render();
    else if (v === 'mpc') Mpc.render();
    else if (v === 'tracks') {
      const sub = Store.ui.subview;
      if (sub === 'arrange') Arrange.show();
      else if (sub === 'roll') { if (window.Roll) Roll.unmount(); Roll.show(); }
      else if (sub === 'mixer') { Mixer.render(); }
      else if (sub === 'mic') { Mic.render(); }
    } else if (v === 'xyfx') XyFx.render();
    else if (v === 'guide') Help.render();
    else if (v === 'project') Project.render();
    else if (v === 'library') Library.render();
  };

  App.refreshVisible = function () {
    const v = Store.ui.view;
    if (v === 'piano') Piano.render();
    else if (v === 'mpc') Mpc.render();
    else if (v === 'tracks') {
      const sub = Store.ui.subview;
      if (sub === 'arrange') Arrange.show();
      else if (sub === 'roll') Roll.refreshIfMounted();
      else if (sub === 'mixer') Mixer.render();
      else if (sub === 'mic') Mic.render();
    } else if (v === 'xyfx') XyFx.render();
    else if (v === 'project') Project.render();
    else if (v === 'library') Library.render();
  };

  window.addEventListener('DOMContentLoaded', () => App.init());
  window.App = App;
})();
