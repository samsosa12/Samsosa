/* JJ:AM DAW — embed.js : compact in-game instrument dock + host bridge.

   URL modes:
     ?mode=instrument          → compact piano dock at the bottom (~46% height), top stays open/transparent
     ?embed=piano | ?embed=mpc → compact piano / MPC dock
     ?embed=tracks             → full tracks studio tab for the game (no bottom nav)
     ?mode=full                → normal standalone app

   Bridge: window.JJAM_DAW { getProjectJSON(), loadProjectJSON(data), setMode(mode),
                             setInstrument('piano'|'mpc'), setTheme(name|{accent,accent2,keysBg,text}), getTheme(),
                             onClose, close(), isEmbedded(), getMode() }
   postMessage (host ↔ DAW), channel 'jjam-daw':
     host → DAW : { channel:'jjam-daw', action:'setMode', mode:'instrument'|'piano'|'mpc'|'tracks'|'full' }
                  { channel:'jjam-daw', action:'loadProject', data: <object|string> }
                  { channel:'jjam-daw', action:'getProject' }
                  { channel:'jjam-daw', action:'close' }
                  { channel:'jjam-daw', type:'setTheme', theme:'sakura'|'cyan'|'gold'|'sunset'|'mint'|'violet'|{accent,accent2,keysBg,text} }
                  { channel:'jjam-daw', action:'setTheme', theme:{...} }
                  (string shortcut: 'jjam-daw:setMode:piano', 'jjam-daw:getProject', 'jjam-daw:close', 'jjam-daw:setTheme:sakura')
     DAW → host : { channel:'jjam-daw', event:'ready'|'mode'|'close'|'project'|'projectLoaded'|'theme', ... }
*/
(function () {
  'use strict';
  const U = window.U;
  const E = { active: false, kind: null, instrument: 'piano', onClose: null, _bar: null };
  const el = id => document.getElementById(id);

  function parseEmbed() {
    let q;
    try { q = new URLSearchParams(location.search); } catch (_) { return ''; }
    let embed = String(q.get('embed') || '').toLowerCase();
    const mode = String(q.get('mode') || '').toLowerCase();
    if (!embed) {
      if (mode === 'instrument') embed = 'piano';
      else if (mode === 'piano' || mode === 'mpc' || mode === 'tracks') embed = mode;
    }
    if (!['piano', 'mpc', 'tracks'].includes(embed)) embed = '';
    return embed;
  }

  function applyClasses() {
    const html = document.documentElement, body = document.body;
    const inst = E.active && (E.kind === 'piano' || E.kind === 'mpc');
    const tracks = E.active && E.kind === 'tracks';
    html.classList.toggle('embed-instrument', inst);
    html.classList.toggle('embed-tracks', tracks);
    html.classList.toggle('embed-active', !!E.active);
    body.classList.toggle('embed-instrument', inst);
    body.classList.toggle('embed-tracks', tracks);
    body.dataset.embed = E.active ? E.kind : '';
  }

  function post(evt) {
    try { if (window.parent && window.parent !== window) window.parent.postMessage(Object.assign({ channel: 'jjam-daw' }, evt), '*'); } catch (_) {}
  }

  E.init = function () {
    E._bar = el('embedBar');
    if (E._bar) {
      E._bar.innerHTML =
        '<div class="eb-seg" id="ebSeg">' +
          '<button data-eb="piano" class="on"><i>🎹</i>피아노</button>' +
          '<button data-eb="mpc"><i>🥁</i>MPC</button>' +
        '</div>' +
        '<div class="eb-ctl" id="ebCtl"></div>' +
        '<button id="ebRec" class="eb-btn rec eb-rec" aria-label="녹음"><i></i>REC</button>' +
        '<button id="ebClose" class="eb-btn close" aria-label="닫기" title="닫기">✕</button>';
      el('ebSeg').addEventListener('click', e => { const b = e.target.closest('[data-eb]'); if (b) E.setInstrument(b.dataset.eb); });
      el('ebRec').addEventListener('click', () => { if (window.App) App.toggleRec(); E.syncRec(); });
      el('ebClose').addEventListener('click', () => E.close());
    }

    window.addEventListener('message', ev => {
      const d = ev.data; let action = null, payload = null;
      if (typeof d === 'string' && d.indexOf('jjam-daw:') === 0) {
        const parts = d.split(':'); action = parts[1]; payload = parts.slice(2).join(':');
      } else if (d && typeof d === 'object' && d.channel === 'jjam-daw' && (d.action || d.type)) {
        action = d.action || d.type; payload = d;
      }
      if (!action) return;
      if (action === 'setTheme') E.setTheme(payload && payload.theme != null ? payload.theme : (payload && payload.data != null ? payload.data : payload));
      else if (action === 'getTheme') post({ event: 'theme', theme: E.getTheme() });
      else if (action === 'setMode') E.setMode(payload && payload.mode != null ? payload.mode : payload);
      else if (action === 'setInstrument') E.setInstrument(payload && payload.instrument);
      else if (action === 'loadProject') { const ok = E.loadProjectJSON(payload && payload.data != null ? payload.data : (payload && payload.project)); post({ event: 'projectLoaded', ok: !!ok }); }
      else if (action === 'getProject') post({ event: 'project', data: E.getProjectJSON() });
      else if (action === 'close') E.close();
    });

    const qEmbed = parseEmbed();
    if (qEmbed) {
      E.active = true;
      E.kind = qEmbed;
      if (qEmbed === 'piano' || qEmbed === 'mpc') E.instrument = qEmbed;
      applyClasses();
      if (E._bar) E._bar.hidden = false;
    }

    window.JJAM_DAW = {
      version: 4,
      getProjectJSON: E.getProjectJSON,
      loadProjectJSON: E.loadProjectJSON,
      setMode: E.setMode,
      setInstrument: E.setInstrument,
      setTheme: E.setTheme,
      getTheme: E.getTheme,
      toggleFocus: () => { if (window.Piano) Piano.setFocus(!Store.ui.focusPiano); return !!Store.ui.focusPiano; },
      onClose: null,
      close: () => E.close(),
      isEmbedded: () => E.active,
      getMode: () => (E.active ? E.kind : 'full'),
    };
    E.sync();
    post({ event: 'ready', mode: E.active ? E.kind : 'full' });
  };

  E.startView = function () {
    if (!E.active) return 'piano';
    if (E.kind === 'tracks') return 'tracks';
    return E.kind === 'mpc' ? 'mpc' : 'piano';
  };

  E.setInstrument = function (inst) {
    inst = inst === 'mpc' ? 'mpc' : 'piano';
    E.instrument = inst;
    if (E.active) { E.kind = inst; applyClasses(); }
    if (window.App) App.setView(inst);
    E.sync();
    post({ event: 'mode', mode: E.active ? E.kind : 'full', instrument: E.instrument });
  };

  E.setMode = function (mode) {
    mode = String(mode || '').toLowerCase();
    if (mode === 'full') return E.exit();
    if (mode === 'tracks') return E.enter('tracks');
    if (mode === 'instrument') return E.enter(E.instrument || 'piano');
    if (mode === 'piano' || mode === 'mpc') return E.enter(mode);
    if (['xyfx', 'guide', 'project', 'library'].includes(mode)) {
      if (E.active) E.exit();
      if (window.App) App.setView(mode);
    }
  };

  E.enter = function (kind) {
    E.active = true; E.kind = kind;
    if (kind === 'piano' || kind === 'mpc') E.instrument = kind;
    applyClasses();
    if (E._bar) E._bar.hidden = false;
    if (window.App) {
      App.setView(kind === 'tracks' ? 'tracks' : kind);
      if (kind === 'tracks') App.setSub('arrange');
    }
    E.sync();
    post({ event: 'mode', mode: E.kind, instrument: E.instrument });
  };

  E.exit = function () {
    E.active = false; E.kind = null;
    applyClasses();
    if (E._bar) E._bar.hidden = true;
    if (window.App) App.setView('piano');
    post({ event: 'mode', mode: 'full' });
    return true;
  };

  E.close = function () {
    try { if (window.JJAM_DAW && typeof window.JJAM_DAW.onClose === 'function') window.JJAM_DAW.onClose(); } catch (_) {}
    try { if (typeof E.onClose === 'function') E.onClose(); } catch (_) {}
    post({ event: 'close' });
    if (window.parent === window) E.exit(); // standalone preview: leave the dock
  };

  E.getProjectJSON = function () {
    try { return JSON.parse(JSON.stringify(Store.project)); } catch (_) { return null; }
  };

  E.loadProjectJSON = function (data) {
    if (!window.Store || !Store.importProjectJSON) return false;
    const ok = Store.importProjectJSON(data);
    if (ok && window.App) {
      if (E.active) Store.ui.view = E.kind === 'tracks' ? 'tracks' : (E.kind === 'mpc' ? 'mpc' : 'piano');
      App.updateTransport(); App.refreshVisible();
      if (window.Arrange) Arrange.render();
      if (window.Piano) Piano.render();
      if (window.Mpc) Mpc.render();
      if (window.Mixer) Mixer.render();
    }
    return ok;
  };

  E.syncRec = function () {
    const rb = el('ebRec');
    if (!rb) return;
    const on = !!(window.Transport && Transport.recording) || !!(window.Mic && Mic.isRecording()) || !!Store.ui.xyAutoRec;
    rb.classList.toggle('on', on);
  };

  E.sync = function () {
    if (!E._bar) return;
    if (!E.active) { E._bar.hidden = true; E._bar.classList.remove('track-bar'); return; }
    E._bar.hidden = false;
    const isTracks = E.kind === 'tracks';
    E._bar.classList.toggle('track-bar', isTracks);
    const cur = E.kind === 'mpc' ? 'mpc' : 'piano';
    U.$$('#ebSeg [data-eb]', E._bar).forEach(b => b.classList.toggle('on', b.dataset.eb === cur));
    const ctl = el('ebCtl');
    if (ctl) {
      if (isTracks) {
        ctl.innerHTML = '<span class="eb-title">🎚 트랙 스튜디오</span>';
      } else if (cur === 'mpc') {
        const kit = Store.ui.kit || 'boombap';
        ctl.innerHTML = '<select id="ebKit" class="eb-select" aria-label="킷">' +
            Engine.kitList().map(k => `<option value="${k.id}" ${kit === k.id ? 'selected' : ''}>${U.esc(k.name)}</option>`).join('') +
          '</select>' +
          `<button id="ebRep" class="eb-btn sm ${Store.ui.noteRepeat ? 'on' : ''}" aria-label="노트 리피트">REP</button>`;
        const ks = el('ebKit');
        if (ks) ks.addEventListener('change', e => {
          Store.ui.kit = e.target.value;
          const t = Store.activeDrumTrack(); if (t) { t.kit = e.target.value; Store.touch(); }
          Store.saveUi(); if (window.Mpc) Mpc.render();
        });
        const rp = el('ebRep');
        if (rp) rp.addEventListener('click', () => { Store.ui.noteRepeat = !Store.ui.noteRepeat; Store.saveUi(); E.sync(); if (window.Mpc) Mpc.render(); });
      } else {
        const oc = Store.ui.octave || 4;
        ctl.innerHTML = '<div class="eb-oct">' +
            '<button id="ebOctDn" aria-label="옥타브 내리기">−</button>' +
            `<span id="ebOctLbl">C${oc} – C${oc + 1}</span>` +
            '<button id="ebOctUp" aria-label="옥타브 올리기">+</button>' +
          '</div>' +
          `<button id="ebSus" class="eb-btn sm ${Store.ui.sustain ? 'on' : ''}" aria-label="서스테인">SUS</button>`;
        const dn = el('ebOctDn'), up = el('ebOctUp'), sb = el('ebSus');
        if (dn) dn.addEventListener('click', () => { if (window.Piano) Piano.shiftOctave(-1); E.sync(); });
        if (up) up.addEventListener('click', () => { if (window.Piano) Piano.shiftOctave(1); E.sync(); });
        if (sb) sb.addEventListener('click', () => { if (window.Piano) Piano.toggleSustain(); E.sync(); });
      }
    }
    E.syncRec();
  };

  /** Theme bridge — accepts a preset name ('sakura' …) or custom { accent, accent2, keysBg, text }. */
  E.setTheme = function (theme) {
    if (!window.JJAMTheme) return null;
    JJAMTheme.apply(theme);
    if (window.Piano) { try { Piano.render(); } catch (_) {} }
    if (Store.ui.view === 'project' && window.Project) { try { Project.render(); } catch (_) {} }
    post({ event: 'theme', theme: JJAMTheme.current() });
    return E.getTheme();
  };
  E.getTheme = function () { return window.JJAMTheme ? JJAMTheme.current() : null; };

  window.Embed = E;
})();
