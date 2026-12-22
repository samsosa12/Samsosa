/* JJ:AM DAW — mixer.js : overall balance strips (dB fader, pan, M/S, Peak/RMS meters, FX badge),
   v7 real-DAW EMPTY-SLOT PLUGIN RACK (add / bypass / collapse / internal presets tab / remove / reorder),
   4-band EQ touch-drag curve, Compressor / Tape-Color / Filter / Reverb / Delay plugins,
   and the MASTER BUS mastering rack (Master EQ, Glue Comp, Warmth, Limiter ceiling/drive, A/B bypass). */
(function () {
  'use strict';
  const U = window.U;

  const X = {
    _raf: null, _active: false, _eqCtx: null, _sl: new Map(), _trackSl: new Map(),
    _peakHold: new Map(), _masterHold: 0, _clipUntil: 0, _fxTrackId: null, _returnSub: null,
    _eqSliders: [],
  };
  const el = id => document.getElementById(id);
  function db() { return Store.project.master; }
  function fxTrack() {
    let t = Store.track(Store.ui.mixFxTrackId);
    if (!t) { t = Store.armed() || Store.project.tracks[0] || null; if (t) Store.ui.mixFxTrackId = t.id; }
    return t;
  }
  const posToDb = p => -60 + p * 72; // -60..+12 dB
  const dbToPos = d => U.clamp(((d == null ? -4 : d) + 60) / 72, 0, 1);

  /* ---------- v7: plugin catalog & per-plugin presets (hidden inside each plugin's own 프리셋 tab) ---------- */
  const PLUGINS = {
    eq:     { name: '4-Band EQ',    short: 'EQ',     color: '#4da3b8', desc: '80 · 400 · 2.2k · 9k Hz' },
    comp:   { name: 'Compressor',   short: 'COMP',   color: '#d3a84a', desc: 'THR · RATIO · ATK · REL' },
    tape:   { name: 'Tape / Color', short: 'TAPE',   color: '#c98a7a', desc: '새추레이션 · 크러시 · 와우' },
    filter: { name: 'Filter',       short: 'FILTER', color: '#8fae63', desc: 'LP · HP · BP 컷오프 · 레조' },
    reverb: { name: 'Reverb',       short: 'REVERB', color: '#908cc4', desc: '리버브 센드' },
    delay:  { name: 'Delay',        short: 'DELAY',  color: '#58a38a', desc: '딜레이 센드' },
  };
  const PLUGIN_ORDER = ['eq', 'comp', 'tape', 'filter', 'reverb', 'delay'];
  const PRESETS = {
    eq: [
      { id: 'flat', name: '플랫', v: [0, 0, 0, 0] },
      { id: 'vocal', name: '보컬 클린', v: [-2, 0, 1.5, 3] },
      { id: 'lofi', name: '따뜻한 로파이', v: [2.5, 1.5, -1.5, -4.5] },
      { id: 'punch', name: '펀치 드럼', v: [4, -1, 1.5, 2.5] },
      { id: 'wide', name: '넓은 신스', v: [-1, 0.5, 1.5, 3] },
      { id: 'phone', name: '전화기 필터', v: [-12, 5, -9, -12] },
    ],
    comp: [
      { id: 'vocal', name: '보컬', v: { on: true, thr: -20, ratio: 3.2, atk: 8, rel: 120, makeup: 2, knee: 8 } },
      { id: 'lofi', name: '로파이', v: { on: true, thr: -22, ratio: 2.5, atk: 18, rel: 200, makeup: 1, knee: 12 } },
      { id: 'punch', name: '펀치 드럼', v: { on: true, thr: -24, ratio: 5, atk: 4, rel: 90, makeup: 3, knee: 4 } },
      { id: 'glue', name: '글루', v: { on: true, thr: -18, ratio: 2.5, atk: 30, rel: 180, makeup: 1.5, knee: 10 } },
    ],
    tape: [
      { id: 'warm', name: '따뜻한 새추', v: { sat: 5, crush: 0, wow: 0, tapeMix: 1 } },
      { id: 'lofi', name: '로파이 테이프', v: { sat: 5, crush: 0.16, wow: 0.45, tapeMix: 1 } },
      { id: 'punch', name: '펀치 새추', v: { sat: 4.5, crush: 0.05, wow: 0, tapeMix: 0.8 } },
      { id: 'phone', name: '전화기', v: { sat: 4, crush: 0.36, wow: 0, tapeMix: 1 } },
      { id: 'clean', name: '클린', v: { sat: 0, crush: 0, wow: 0, tapeMix: 1 } },
    ],
    filter: [
      { id: 'lp', name: '로우패스', v: { type: 'lowpass', freq: 1200, q: 0.9, mix: 1 } },
      { id: 'warm', name: '따뜻한 로우패스', v: { type: 'lowpass', freq: 2600, q: 0.7, mix: 0.8 } },
      { id: 'hp', name: '하이패스', v: { type: 'highpass', freq: 300, q: 0.7, mix: 1 } },
      { id: 'phone', name: '전화기 밴드', v: { type: 'bandpass', freq: 1400, q: 1.6, mix: 1 } },
      { id: 'open', name: '열기 (20k)', v: { type: 'lowpass', freq: 20000, q: 0.7, mix: 1 } },
    ],
    reverb: [
      { id: 'dry', name: '드라이', v: { mix: 0, decay: 2.4, pre: 0.02 } },
      { id: 'room', name: '룸', v: { mix: 0.18, decay: 1.2, pre: 0.01 } },
      { id: 'hall', name: '홀', v: { mix: 0.34, decay: 2.8, pre: 0.03 } },
      { id: 'wash', name: '워시', v: { mix: 0.6, decay: 4.5, pre: 0.06 } },
    ],
    delay: [
      { id: 'off', name: '드라이', v: { mix: 0, div: '1/8', fb: 0.36, tone: 3200 } },
      { id: 'slap', name: '슬랩', v: { mix: 0.12, div: '1/16', fb: 0.18, tone: 4200 } },
      { id: 'eighth', name: '1/8 에코', v: { mix: 0.24, div: '1/8', fb: 0.4, tone: 3200 } },
      { id: 'long', name: '긴 에코', v: { mix: 0.4, div: '1/4', fb: 0.55, tone: 2400 } },
    ],
  };
  /** Fresh audible defaults when a plugin is first inserted. */
  function pluginFresh(t, type) {
    const fx = t.fx;
    if (type === 'eq') { fx.eq = [0, 0, 0, 0]; fx.eqBands = Store.defaultEqBands(); }
    else if (type === 'comp') fx.comp = { on: true, thr: -20, ratio: 3.2, atk: 10, rel: 140, makeup: 0, knee: 6 };
    else if (type === 'tape') { fx.sat = 3; fx.crush = 0; fx.wow = 0; fx.tapeMix = 1; }
    else if (type === 'filter') fx.filter = { type: 'lowpass', freq: 1400, q: 0.9, mix: 1 };
    else if (type === 'reverb') { fx.reverb = 0.2; fx.reverbDecay = 2.4; fx.reverbPre = 0.02; }
    else if (type === 'delay') { fx.delay = 0.22; fx.delayDiv = '1/8'; fx.delayFb = 0.36; fx.delayTone = 3200; }
  }
  /** Removed plugin leaves no residual processing behind. */
  function pluginReset(t, type) {
    const fx = t.fx;
    if (type === 'eq') { fx.eq = [0, 0, 0, 0]; fx.eqBands = Store.defaultEqBands(); }
    else if (type === 'comp') fx.comp = Object.assign({}, Store.defaultFx().comp);
    else if (type === 'tape') { fx.sat = 0; fx.crush = 0; fx.wow = 0; fx.tapeMix = 1; }
    else if (type === 'filter') fx.filter = Store.defaultFilter();
    else if (type === 'reverb') { fx.reverb = 0; fx.reverbDecay = 2.4; fx.reverbPre = 0.02; }
    else if (type === 'delay') { fx.delay = 0; fx.delayDiv = '1/8'; fx.delayFb = 0.36; fx.delayTone = 3200; }
  }
  function ensureRack(t) { if (!Array.isArray(t.fx.rack)) t.fx.rack = []; return t.fx.rack; }

  X.addPlugin = function (t, type) {
    if (!t || !PLUGINS[type]) return;
    const rack = ensureRack(t);
    if (rack.some(s => s.type === type)) return;
    if (window.Undo) Undo.mark();
    pluginFresh(t, type);
    // keep the rack compact on phones: collapse other open slots so the newly added plugin is immediately visible
    rack.forEach(x => { x.open = false; });
    rack.push({ id: U.uid('fx') + '_' + type, type: type, on: true, open: true, tab: 'ctl' });
    Store.touch();
    X.render();
    U.toast('FX · ' + PLUGINS[type].name + ' 추가됨');
  };
  X.removePlugin = function (t, slotId) {
    const rack = ensureRack(t);
    const i = rack.findIndex(s => s.id === slotId);
    if (i < 0) return;
    if (window.Undo) Undo.mark();
    const type = rack[i].type;
    rack.splice(i, 1);
    pluginReset(t, type);
    Store.touch();
    X.render();
    U.toast('FX · ' + PLUGINS[type].name + ' 제거');
  };
  X.movePlugin = function (t, slotId, dir) {
    const rack = ensureRack(t);
    const i = rack.findIndex(s => s.id === slotId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= rack.length) return;
    if (window.Undo) Undo.mark();
    [rack[i], rack[j]] = [rack[j], rack[i]];
    Store.touch();
    X.renderFx();
  };
  X.togglePlugin = function (t, slotId) {
    const s = ensureRack(t).find(x => x.id === slotId);
    if (!s) return;
    if (window.Undo) Undo.mark();
    s.on = s.on === false;
    Store.touch();
    X.renderFx();
    U.toast('FX · ' + PLUGINS[s.type].name + (s.on ? ' ON' : ' 우회 (BYP) — 값은 유지돼요'));
  };
  X.applyPluginPreset = function (t, type, presetId) {
    const p = (PRESETS[type] || []).find(x => x.id === presetId);
    if (!p || !t) return;
    if (window.Undo) Undo.mark();
    const fx = t.fx;
    if (type === 'eq') fx.eq = p.v.slice();
    else if (type === 'comp') fx.comp = Object.assign({ on: true }, fx.comp || {}, p.v);
    else if (type === 'tape') { fx.sat = p.v.sat; fx.crush = p.v.crush; fx.wow = p.v.wow; fx.tapeMix = p.v.tapeMix; }
    else if (type === 'filter') fx.filter = Object.assign({}, fx.filter || {}, p.v);
    else if (type === 'reverb') { fx.reverb = p.v.mix; fx.reverbDecay = p.v.decay; fx.reverbPre = p.v.pre; }
    else if (type === 'delay') { fx.delay = p.v.mix; fx.delayDiv = p.v.div; fx.delayFb = p.v.fb; fx.delayTone = p.v.tone; }
    Store.touch();
    X.renderFx();
    U.toast('프리셋 · ' + PLUGINS[type].name + ' → ' + p.name);
  };

  X.init = function () {
    X._sl.set('masterFader', U.makeSlider({
      vertical: true, min: -60, max: 12, step: 0.5, value: db().volDb == null ? 0 : db().volDb, label: '마스터 볼륨',
      onInput: v => { db().volDb = v; const l = el('masterDbLbl'); if (l) l.textContent = U.fmtDb(v); Store.touch(); },
    }));
    X._sl.get('masterFader').el.style.setProperty('--slc', '#e5953c');
    X._sl.get('masterFader').el.style.setProperty('--p', ((db().volDb == null ? 0 : db().volDb) + 60) / 72);
  };

  X.show = function () { X.render(); X._active = true; cancelAnimationFrame(X._raf); X._meterLoop(); };
  X.hide = function () { X._active = false; cancelAnimationFrame(X._raf); X._raf = null; };

  X.render = function () {
    if (!el('mixerStrips')) return;
    const p = Store.project;
    const stripsHost = el('mixerStrips');
    let html = '';
    if (!p.tracks.length) html = `<div class="mix-empty">트랙이 없어요 — 편곡에서 <b>＋ 트랙 추가</b> 후 여기서 밸런스를 맞추세요</div>`;
    for (const t of p.tracks) {
      const selFx = Store.ui.fxOpen && Store.ui.mixFxTrackId === t.id && Store.ui.fxPanel !== 'master';
      const fx = t.fx || {};
      const rack = Array.isArray(fx.rack) ? fx.rack : [];
      const nOn = rack.filter(s => s.on !== false).length;
      const hasFx = nOn > 0;
      const fxByp = !!fx.bypass;
      html += `<div class="mstrip ${selFx ? 'sel' : ''} ${Store.ui.armedTrackId === t.id ? 'armed' : ''} ${fxByp ? 'byp' : ''}" data-track="${t.id}" style="--tc:${t.color}">
        <div class="ms-color"></div>
        <div class="ms-name" title="${U.esc(t.name)}">${U.esc(t.name)}</div>
        <div class="ms-ms"><button class="ms m ${t.mute ? 'on' : ''}" data-mact="mute">M</button><button class="ms s ${t.solo ? 'on' : ''}" data-mact="solo">S</button></div>
        <div class="ms-panwrap"><div class="ms-pan" id="pan_${t.id}"></div><button class="ms-panv pan-reset" data-panreset="${t.id}" title="탭하면 팬을 중앙(C)으로 리셋">${t.pan === 0 ? 'C' : (t.pan < 0 ? 'L' : 'R') + Math.round(Math.abs(t.pan) * 100)}</button></div>
        <div class="ms-faderrow">
          <div class="ms-fader" id="fader_${t.id}"></div>
          <div class="ms-meter"><div class="ms-rms"></div><div class="ms-peak" data-meter="${t.id}"></div></div>
        </div>
        <div class="ms-db">${U.fmtDb(t.volDb == null ? -4 : t.volDb)}</div>
        <button class="ms-fxbtn ${hasFx ? 'act' : ''} ${selFx ? 'sel' : ''} ${fxByp ? 'byp' : ''}" data-fx="${t.id}" title="이 트랙 FX 플러그인 랙 열기">FX${rack.length ? ' · ' + rack.length : ''}</button>
      </div>`;
    }
    stripsHost.innerHTML = html;
    // bind per-track sliders
    for (const t of p.tracks) {
      const fHost = el('fader_' + t.id);
      const fSl = U.makeSlider({
        vertical: true, min: -60, max: 12, step: 0.5, value: t.volDb == null ? -4 : t.volDb, label: t.name + ' 볼륨',
        onInput: v => { t.volDb = v; const s = stripsHost.querySelector(`.mstrip[data-track="${t.id}"] .ms-db`); if (s) s.textContent = U.fmtDb(v); Store.touch(); if (window.Arrange) Arrange.renderTimelineOnly(); },
      });
      if (fHost) fHost.replaceWith(fSl.el);
      fSl.el.style.setProperty('--slc', t.color);
      X._trackSl.set('f_' + t.id, fSl);
      const pHost = el('pan_' + t.id);
      const pSl = U.makeSlider({
        min: -1, max: 1, step: 0.02, value: t.pan || 0, bipolar: true, label: t.name + ' 팬',
        onInput: v => { t.pan = v; const s = stripsHost.querySelector(`.mstrip[data-track="${t.id}"] .ms-panv`); if (s) s.textContent = v === 0 ? 'C' : (v < 0 ? 'L' : 'R') + Math.round(Math.abs(v) * 100); Store.touch(); if (window.Arrange) Arrange.renderTimelineOnly(); },
      });
      if (pHost) pHost.replaceWith(pSl.el);
      pSl.el.style.setProperty('--slc', t.color);
      X._trackSl.set('p_' + t.id, pSl);
    }
    X.renderMaster();
    X.renderFx();
  };

  X.renderMaster = function () {
    const host = el('mixerMaster'); if (!host) return;
    const m = db();
    host.innerHTML = `<div class="mstrip master-strip" style="--tc:#e5953c">
      <div class="ms-color"></div>
      <div class="ms-name">MASTER</div>
      <div class="ms-ms"><button class="ms byp ${m.bypass ? 'on' : ''}" id="masterBypass" title="Master FX A/B 바이패스">BYP</button></div>
      <div class="ms-panwrap"><span class="ms-panv">CEIL ${(m.ceiling ?? -1).toFixed(1)} dB</span></div>
      <div class="ms-faderrow">
        <div class="ms-fader" id="masterFaderSlot"></div>
        <div class="ms-meter stereo"><div class="ms-rms m"> </div><div class="ms-peak master" data-meter="master"></div></div>
      </div>
      <div class="ms-db" id="masterDbLbl">${U.fmtDb(m.volDb == null ? 0 : m.volDb)}</div>
      <button class="ms-fxbtn act ${Store.ui.fxOpen && Store.ui.fxPanel === 'master' ? 'sel' : ''}" id="masterOpen" title="마스터링 랙 열기">MST</button>
    </div>`;
    const slot = el('masterFaderSlot');
    if (slot) { const sl = X._sl.get('masterFader'); slot.replaceWith(Object.assign(sl.el, { id: 'masterFader' })); }
    el('masterBypass').addEventListener('click', () => {
      if (window.Undo) Undo.mark();
      m.bypass = !m.bypass; Store.touch();
      X.renderMaster(); X.renderFx();
      U.toast(m.bypass ? 'Master FX 바이패스 (드라이 A/B)' : 'Master FX ON (마스터링 체인)');
      if (window.App) App.updateTransport();
    });
    el('masterOpen').addEventListener('click', () => {
      X._returnSub = 'mixer';
      Store.ui.fxPanel = 'master'; Store.ui.fxOpen = true; Store.saveUi(); X.render();
    });
    host.querySelector('.mstrip').addEventListener('click', e => {
      if (e.target.closest('#masterBypass') || e.target.closest('#masterOpen')) return;
      X._returnSub = 'mixer';
      Store.ui.fxPanel = 'master'; Store.ui.fxOpen = true; Store.saveUi(); X.render();
    });
  };

  /* ---------- FX panel (track plugin rack / master rack) ---------- */
  X.renderFx = function () {
    const host = el('mixerFx'); if (!host) return;
    EQ_UI.cv = null; EQ_UI.gains = null; EQ_UI.bands = null; EQ_UI.drag = null; EQ_UI.tipEl = null;
    const landscape = U.isWideSplit();
    const open = !!Store.ui.fxOpen;
    host.hidden = !open;
    const isMaster = Store.ui.fxPanel === 'master';
    host.classList.toggle('master-mode', isMaster);
    const mixerBody = document.querySelector('.mixer-body');
    if (mixerBody) {
      mixerBody.classList.toggle('fx-open', open);
      mixerBody.classList.toggle('fx-focus', open && !landscape);
      mixerBody.classList.toggle('master-open', open && isMaster);
    }
    if (!open) return;
    const t = fxTrack();
    if (!isMaster && !t) { host.innerHTML = `<div class="fxp-empty">효과를 편집할 트랙이 없어요</div>`; return; }
    const backToArr = X._returnSub === 'arrange';
    const closeLbl = backToArr ? '‹ 편곡' : '‹ 믹서';
    const closeTitle = backToArr ? '닫고 편곡으로 돌아가기' : '닫고 믹서로 돌아가기';
    const closeBtn = `<button class="btn-ghost sm fxp-close fxp-back" id="fxClose" title="${closeTitle}">${closeLbl}</button>`;
    const mpOn = !!(window.MiniPiano && MiniPiano.isOpen());
    const mpBtn = `<button class="toggle-chip sm fxp-mp ${mpOn ? 'on' : ''}" id="mixFxMiniPianoBtn" aria-pressed="${mpOn}" title="미니 건반 — 이펙트를 만지면서 바로 연주해 들어보기">건반</button>`;
    if (isMaster) {
      host.innerHTML = `<div class="fxp">
        <div class="fxp-head"><b>MASTER RACK</b><span class="fxp-track">마스터링 체인</span>${mpBtn}${closeBtn}</div>
        <div class="fxp-body" id="fxpBody"></div>
      </div>`;
      X._buildMasterRack(el('fxpBody'));
    } else {
      const rack = ensureRack(t);
      host.innerHTML = `<div class="fxp">
        <div class="fxp-head"><b>TRACK FX</b><span class="fxp-track" style="color:${t.color}">● ${U.esc(t.name)}</span>${mpBtn}${closeBtn}</div>
        <div class="fxp-body" id="fxpBody"></div>
      </div>`;
      X._buildTrackRack(el('fxpBody'), t, rack);
    }
    const cb = el('fxClose');
    if (cb) cb.addEventListener('click', () => {
      Store.ui.fxOpen = false;
      const rs = X._returnSub; X._returnSub = null;
      if (rs === 'arrange' && Store.ui.view === 'tracks' && Store.ui.subview === 'mixer') { if (window.App) App.setSub('arrange'); return; }
      if (window.App && window.App.updateTransport) App.updateTransport();
      X.render();
    });
    const mb = el('mixFxMiniPianoBtn');
    if (mb) mb.addEventListener('click', () => { if (window.MiniPiano) { MiniPiano.toggle(); mb.classList.toggle('on', MiniPiano.isOpen()); mb.setAttribute('aria-pressed', MiniPiano.isOpen() ? 'true' : 'false'); } });
  };

  function kSlider(parent, opts) {
    // small labeled control: label / slider / value
    const wrap = U.el('div', { class: 'fxk ' + (opts.cls || '') });
    const lab = U.el('label', {}, opts.label);
    const val = U.el('b', {}, opts.format(opts.value));
    const sl = U.makeSlider({
      min: opts.min, max: opts.max, step: opts.step, value: opts.value, bipolar: !!opts.bipolar, label: opts.label,
      onInput: v => { const r = opts.input(v); if (r !== false) val.textContent = opts.format(v); },
      onChange: () => { if (opts.change) opts.change(); },
    });
    wrap.append(lab, sl.el, val);
    parent.append(wrap);
    return { sl, val, wrap };
  }

  /* ---------- v7: empty-slot plugin rack ---------- */
  function controlHtml(type) {
    if (type === 'eq') return `<div class="eq-wrap"><canvas class="eq-curve" id="fxEqCurve"></canvas><div class="eq-tip" id="fxEqTip" hidden></div></div>
      <div class="fx-eq-note">커브 위 점을 끌어 조절 — 좌우 = 주파수 · 상하 = 게인 · 더블탭 = 0 dB</div>
      <div class="fx-eq-bands" id="fxEqCtl"></div>`;
    if (type === 'comp') return `<div class="fx-gr-row"><span>GAIN REDUCTION</span><div class="fx-gr-bar"><i id="fxCompGrBar"></i></div><b id="fxCompGr">0.0 dB</b></div>
      <div class="fx-grid3" id="fxCompCtl"></div>`;
    if (type === 'tape') return `<div class="fx-grid4" id="fxColorCtl"></div>`;
    if (type === 'filter') return `<div class="seg sm fx-filt-type" id="fxFiltType" role="group" aria-label="필터 종류">
        <button data-fxtype="lowpass">로우패스</button><button data-fxtype="highpass">하이패스</button><button data-fxtype="bandpass">밴드패스</button></div>
      <div class="fx-grid3" id="fxFiltCtl"></div>`;
    if (type === 'reverb') return `<div class="fx-grid3" id="fxSendCtl"></div>`;
    if (type === 'delay') return `<div class="seg sm fx-delay-div" id="fxDelayDiv" role="group" aria-label="딜레이 싱크">
        <button data-fxdiv="1/16">1/16</button><button data-fxdiv="1/8">1/8</button><button data-fxdiv="1/8d">1/8 점</button><button data-fxdiv="1/4">1/4</button></div>
      <div class="fx-grid3" id="fxSendCtl"></div>`;
    return '';
  }
  function presetHtml(type) {
    return `<div class="fx-presets">${(PRESETS[type] || []).map(p => `<button class="fx-pch" data-fxpreset="${p.id}" data-fxtype-p="${type}">${p.name}</button>`).join('')}</div>
      <div class="fx-preset-note">탭하면 이 플러그인에만 적용돼요</div>`;
  }
  function slotHtml(s, i, total) {
    const def = PLUGINS[s.type] || { name: s.type, short: '', color: '#7c838e' };
    const on = s.on !== false;
    const tab = s.tab === 'preset' ? 'preset' : 'ctl';
    return `<section class="fx-slot ${on ? '' : 'byp'} ${s.open ? 'open' : ''}" data-slot="${s.id}" data-type="${s.type}" style="--pc:${def.color}">
      <div class="fx-slot-head">
        <span class="fx-slot-idx">${i + 1}</span>
        <button class="fx-slot-on ${on ? 'on' : ''}" data-fxact="toggle" aria-pressed="${on}" title="플러그인 ON/OFF 우회 (값 유지)">${on ? 'ON' : 'BYP'}</button>
        <button class="fx-slot-title" data-fxact="open" aria-expanded="${!!s.open}" title="접기 / 펼치기"><b>${def.name}</b><span>${def.short}</span><i class="fx-chev">${s.open ? '▾' : '▸'}</i></button>
        <div class="fx-slot-ops">
          <button class="fx-op" data-fxact="up" ${i === 0 ? 'disabled' : ''} aria-label="위로 이동" title="위로">▲</button>
          <button class="fx-op" data-fxact="down" ${i === total - 1 ? 'disabled' : ''} aria-label="아래로 이동" title="아래로">▼</button>
          <button class="fx-op danger" data-fxact="remove" aria-label="이펙트 제거" title="제거">✕</button>
        </div>
      </div>
      ${s.open ? `<div class="fx-slot-body">
        <div class="fx-slot-tabs" role="tablist">
          <button class="fx-stab ${tab === 'ctl' ? 'on' : ''}" data-fxact="tab" data-tab="ctl" role="tab" aria-selected="${tab === 'ctl'}">조절</button>
          <button class="fx-stab ${tab === 'preset' ? 'on' : ''}" data-fxact="tab" data-tab="preset" role="tab" aria-selected="${tab === 'preset'}">프리셋</button>
        </div>
        <div class="fx-slot-panel" data-panel="ctl" ${tab === 'ctl' ? '' : 'hidden'}>${controlHtml(s.type)}</div>
        <div class="fx-slot-panel" data-panel="preset" ${tab === 'preset' ? '' : 'hidden'}>${presetHtml(s.type)}</div>
      </div>` : ''}
    </section>`;
  }

  X._buildTrackRack = function (body, t, rack) {
    const fx = t.fx;
    let html = '';
    if (!rack.length) {
      html += `<div class="fx-rack-empty"><b>이펙트 없음</b><span>아래 <em>+ 이펙트 추가</em>로 필요한 플러그인만 하나씩 끼워 보세요.</span></div>`;
    }
    rack.forEach((s, i) => { html += slotHtml(s, i, rack.length); });
    html += `<div class="fx-addwrap">
      <button class="fx-add-btn" id="fxAddBtn" data-fxact="addmenu" aria-expanded="false">+ 이펙트 추가</button>
      <div class="fx-add-menu" id="fxAddMenu" hidden>
        ${PLUGIN_ORDER.map(type => { const has = rack.some(x => x.type === type); const d = PLUGINS[type]; return `<button class="fx-add-item" data-fxadd="${type}" ${has ? 'disabled' : ''}><i style="background:${d.color}"></i><b>${d.name}</b><span>${has ? '추가됨' : d.desc}</span></button>`; }).join('')}
      </div>
    </div>`;
    body.innerHTML = html;

    // bind every open slot's live controls
    rack.forEach(s => { if (s.open) bindSlotControls(t, s); });
  };

  const EQ_LABELS = ['LOW', 'L-MID', 'H-MID', 'HIGH'];
  const EQ_TYPE_NAMES = { lowshelf: '로우 쉘프', peaking: '벨', highshelf: '하이 쉘프', lowpass: '로우패스', highpass: '하이패스' };
  function fmtHz(v) { v = +v || 0; return v >= 1000 ? ((v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'k') : Math.round(v) + ''; }
  /** Build the 4-band view array (frequency-positioned curve nodes) backed by fx.eqBands. */
  function eqBandsView(fx) {
    const src = (Array.isArray(fx.eqBands) && fx.eqBands.length === 4) ? fx.eqBands : Store.defaultEqBands();
    return src.map((b, i) => ({ type: b.type, f: b.freq, q: b.q, label: EQ_LABELS[i], freq: fmtHz(b.freq), _m: b }));
  }

  function bindSlotControls(t, s) {
    const fx = t.fx;
    const slot = document.querySelector(`#mixerFx .fx-slot[data-slot="${s.id}"]`);
    if (!slot) return;
    if (s.type === 'eq') {
      const ctl = slot.querySelector('#fxEqCtl');
      const cv = slot.querySelector('#fxEqCurve');
      const view = eqBandsView(fx);
      X._eqSliders = [];
      X._eqCurveRedraw = () => drawEqCurve(cv, view, fx.eq, t.color);
      if (ctl) view.forEach((b, i) => {
        const card = U.el('div', { class: 'fx-eq-band', dataset: { band: String(i) } });
        const head = U.el('div', { class: 'fx-eq-band-head' });
        head.innerHTML = `<b>${b.label}</b><select class="fx-eq-type" data-eqtype="${i}" aria-label="${b.label} 밴드 종류">${Object.keys(EQ_TYPE_NAMES).map(ty => `<option value="${ty}" ${ty === b.type ? 'selected' : ''}>${EQ_TYPE_NAMES[ty]}</option>`).join('')}</select>`;
        const freqRow = U.el('div', { class: 'fx-eq-row' });
        const kF = kSlider(freqRow, {
          label: 'FREQ', min: 20, max: 20000, step: 1, value: b.f, cls: 'fx-eq-f',
          format: v => fmtHz(v) + 'Hz',
          input: v => { b._m.freq = Math.round(v); b.f = b._m.freq; b.freq = fmtHz(v); if (X._eqCurveRedraw) X._eqCurveRedraw(); Store.touch(); },
        });
        const gainRow = U.el('div', { class: 'fx-eq-row' });
        const kG = kSlider(gainRow, {
          label: 'GAIN', min: -12, max: 12, step: 0.5, value: fx.eq[i] || 0, bipolar: true, cls: 'fx-eq-g',
          format: v => (v > 0 ? '+' : '') + v.toFixed(1),
          input: v => { fx.eq[i] = v; if (X._eqCurveRedraw) X._eqCurveRedraw(); Store.touch(); },
        });
        const qRow = U.el('div', { class: 'fx-eq-row' });
        const kQ = kSlider(qRow, {
          label: 'Q', min: 0.1, max: 18, step: 0.1, value: b.q, cls: 'fx-eq-q',
          format: v => (+v).toFixed(1),
          input: v => { b._m.q = v; b.q = v; if (X._eqCurveRedraw) X._eqCurveRedraw(); Store.touch(); },
        });
        card.append(head, freqRow, gainRow, qRow);
        ctl.append(card);
        X._eqSliders.push({ sl: kG.sl, val: kG.val, freqSl: kF.sl, freqVal: kF.val, qSl: kQ.sl, qVal: kQ.val, card });
      });
      if (ctl) ctl.addEventListener('change', e => {
        const sel = e.target.closest('[data-eqtype]'); if (!sel) return;
        const i = +sel.dataset.eqtype;
        if (window.Undo) Undo.mark();
        fx.eqBands[i].type = sel.value; view[i].type = sel.value;
        Store.touch();
        if (X._eqCurveRedraw) X._eqCurveRedraw();
      });
      bindEqCanvas(cv, view, fx.eq, t.color);
      drawEqCurve(cv, view, fx.eq, t.color);
    } else if (s.type === 'comp') {
      const ctl = slot.querySelector('#fxCompCtl'); if (!ctl) return;
      kSlider(ctl, { label: 'THR', min: -48, max: 0, step: 0.5, value: fx.comp.thr, format: v => v.toFixed(0) + 'dB', input: v => { fx.comp.thr = v; Store.touch(); } });
      kSlider(ctl, { label: 'RATIO', min: 1, max: 20, step: 0.5, value: fx.comp.ratio, format: v => v.toFixed(1) + ':1', input: v => { fx.comp.ratio = v; Store.touch(); } });
      kSlider(ctl, { label: 'ATK', min: 0, max: 100, step: 1, value: fx.comp.atk, format: v => v.toFixed(0) + 'ms', input: v => { fx.comp.atk = v; Store.touch(); } });
      kSlider(ctl, { label: 'REL', min: 10, max: 600, step: 5, value: fx.comp.rel, format: v => v.toFixed(0) + 'ms', input: v => { fx.comp.rel = v; Store.touch(); } });
      kSlider(ctl, { label: 'MAKEUP', min: -12, max: 18, step: 0.5, value: fx.comp.makeup == null ? 0 : fx.comp.makeup, bipolar: true, format: v => (v > 0 ? '+' : '') + v.toFixed(1) + 'dB', input: v => { fx.comp.makeup = v; Store.touch(); } });
      kSlider(ctl, { label: 'KNEE', min: 0, max: 40, step: 1, value: fx.comp.knee == null ? 6 : fx.comp.knee, format: v => v.toFixed(0) + 'dB', input: v => { fx.comp.knee = v; Store.touch(); } });
    } else if (s.type === 'tape') {
      const ctl = slot.querySelector('#fxColorCtl'); if (!ctl) return;
      kSlider(ctl, { label: 'DRIVE', min: 0, max: 18, step: 0.5, value: fx.sat || 0, format: v => '+' + v.toFixed(1) + 'dB', input: v => { fx.sat = v; Store.touch(); } });
      kSlider(ctl, { label: 'CRUSH', min: 0, max: 1, step: 0.01, value: fx.crush || 0, format: v => Math.round(v * 100) + '%', input: v => { fx.crush = v; Store.touch(); } });
      kSlider(ctl, { label: 'WOW', min: 0, max: 1, step: 0.01, value: fx.wow || 0, format: v => Math.round(v * 100) + '%', input: v => { fx.wow = v; Store.touch(); } });
      kSlider(ctl, { label: 'MIX', min: 0, max: 1, step: 0.01, value: fx.tapeMix == null ? 1 : fx.tapeMix, format: v => Math.round(v * 100) + '%', input: v => { fx.tapeMix = v; Store.touch(); } });
    } else if (s.type === 'filter') {
      const seg = slot.querySelector('#fxFiltType');
      if (seg) U.$$('[data-fxtype]', seg).forEach(b => b.classList.toggle('on', b.dataset.fxtype === fx.filter.type));
      const ctl = slot.querySelector('#fxFiltCtl'); if (!ctl) return;
      kSlider(ctl, { label: 'CUTOFF', min: 80, max: 18000, step: 20, value: fx.filter.freq, format: v => fmtHz(v) + 'Hz', input: v => { fx.filter.freq = v; Store.touch(); } });
      kSlider(ctl, { label: 'RESO', min: 0.2, max: 12, step: 0.1, value: fx.filter.q, format: v => v.toFixed(1), input: v => { fx.filter.q = v; Store.touch(); } });
      kSlider(ctl, { label: 'MIX', min: 0, max: 1, step: 0.01, value: fx.filter.mix == null ? 1 : fx.filter.mix, format: v => Math.round(v * 100) + '%', input: v => { fx.filter.mix = v; Store.touch(); } });
    } else if (s.type === 'reverb') {
      const ctl = slot.querySelector('#fxSendCtl'); if (!ctl) return;
      kSlider(ctl, { label: 'MIX', min: 0, max: 1, step: 0.01, value: fx.reverb || 0, format: v => Math.round(v * 100) + '%', input: v => { fx.reverb = v; Store.touch(); } });
      kSlider(ctl, { label: 'DECAY', min: 0.4, max: 6, step: 0.1, value: fx.reverbDecay == null ? 2.4 : fx.reverbDecay, format: v => v.toFixed(1) + 's', input: v => { fx.reverbDecay = v; Store.touch(); } });
      kSlider(ctl, { label: 'PRE', min: 0, max: 0.25, step: 0.005, value: fx.reverbPre == null ? 0.02 : fx.reverbPre, format: v => Math.round(v * 1000) + 'ms', input: v => { fx.reverbPre = v; Store.touch(); } });
    } else if (s.type === 'delay') {
      const seg = slot.querySelector('#fxDelayDiv');
      if (seg) U.$$('[data-fxdiv]', seg).forEach(b => b.classList.toggle('on', b.dataset.fxdiv === (fx.delayDiv || '1/8')));
      const ctl = slot.querySelector('#fxSendCtl'); if (!ctl) return;
      kSlider(ctl, { label: 'MIX', min: 0, max: 1, step: 0.01, value: fx.delay || 0, format: v => Math.round(v * 100) + '%', input: v => { fx.delay = v; Store.touch(); } });
      kSlider(ctl, { label: 'FEEDBACK', min: 0, max: 0.85, step: 0.01, value: fx.delayFb == null ? 0.36 : fx.delayFb, format: v => Math.round(v * 100) + '%', input: v => { fx.delayFb = v; Store.touch(); } });
      kSlider(ctl, { label: 'TONE', min: 400, max: 16000, step: 50, value: fx.delayTone || 3200, format: v => fmtHz(v) + 'Hz', input: v => { fx.delayTone = v; Store.touch(); } });
    }
  }

  /* ---------- v6/v7: touch-draggable 4-band EQ curve nodes (FabFilter-style) ---------- */
  const EQ_UI = { cv: null, bands: null, gains: null, color: null, drag: null, tipEl: null, lastT: 0, lastBand: -1, lastX: 0, lastY: 0 };
  const EQ_F_MIN = 20, EQ_F_MAX = 20000;
  function eqXPos(f, w) { return U.clamp(Math.log(f / EQ_F_MIN) / Math.log(EQ_F_MAX / EQ_F_MIN), 0, 1) * w; }
  function eqYPos(db, h, padPx) { return h / 2 - U.clamp(db, -18, 18) / 18 * (h / 2 - padPx); }
  function eqFmtDb(v) { v = Math.round(v * 10) / 10; return (v > 0 ? '+' : '') + v.toFixed(1); }

  function bindEqCanvas(cv, bands, gains, color) {
    if (!cv) return;
    EQ_UI.cv = cv; EQ_UI.bands = bands; EQ_UI.gains = gains; EQ_UI.color = color; EQ_UI.drag = null;
    EQ_UI.tipEl = el('fxEqTip');
    if (EQ_UI.tipEl) EQ_UI.tipEl.hidden = true;
    const hit = (clientX, clientY) => {
      const r = cv.getBoundingClientRect();
      const x = clientX - r.left, y = clientY - r.top;
      let best = -1, bd = 1e9;
      for (let i = 0; i < bands.length; i++) {
        const nx = eqXPos(bands[i].f, r.width), ny = eqYPos(gains[i] || 0, r.height, 2);
        const d = Math.hypot(x - nx, y - ny);
        if (d <= 28 && d < bd) { bd = d; best = i; }
      }
      return { band: best, x, y, r };
    };
    const syncAllSliders = band => {
      const k = X._eqSliders && X._eqSliders[band]; if (!k) return;
      k.sl.set(gains[band] || 0);
      if (k.val) k.val.textContent = (gains[band] > 0 ? '+' : '') + (+gains[band] || 0).toFixed(1);
      const b = bands[band];
      if (k.freqSl) k.freqSl.set(b.f);
      if (k.freqVal) k.freqVal.textContent = fmtHz(b.f) + 'Hz';
      if (k.qSl) k.qSl.set(b.q == null ? 0.7 : b.q);
      if (k.qVal) k.qVal.textContent = (+(b.q == null ? 0.7 : b.q)).toFixed(1);
    };
    const showTip = band => {
      const tip = EQ_UI.tipEl; if (!tip) return;
      const r = cv.getBoundingClientRect(); if (!r.width) return;
      const nx = eqXPos(bands[band].f, r.width), ny = eqYPos(gains[band] || 0, r.height, 2);
      tip.hidden = false;
      tip.textContent = fmtHz(bands[band].f) + 'Hz · ' + eqFmtDb(gains[band] || 0) + 'dB'
        + (bands[band]._m ? (' · Q ' + (+bands[band]._m.q).toFixed(1)) : '');
      tip.style.left = U.clamp(nx, 52, Math.max(52, r.width - 52)) + 'px';
      tip.style.top = U.clamp(ny - 12, 22, r.height) + 'px';
    };
    cv.addEventListener('pointerdown', e => {
      e.preventDefault();
      const h0 = hit(e.clientX, e.clientY);
      if (h0.band < 0) return;
      const now = performance.now();
      // double-tap a node → reset that single band to 0 dB
      if (now - EQ_UI.lastT < 340 && EQ_UI.lastBand === h0.band && Math.hypot(e.clientX - EQ_UI.lastX, e.clientY - EQ_UI.lastY) < 26) {
        EQ_UI.lastT = 0; EQ_UI.lastBand = -1;
        if (window.Undo) Undo.mark();
        gains[h0.band] = 0;
        Store.touch();
        syncAllSliders(h0.band);
        drawEqCurve(cv, bands, gains, color);
        showTip(h0.band);
        clearTimeout(EQ_UI._tipT); EQ_UI._tipT = setTimeout(() => { if (EQ_UI.tipEl) EQ_UI.tipEl.hidden = true; }, 1000);
        U.toast('EQ ' + EQ_LABELS[h0.band] + ' → 0 dB 리셋', 'info');
        return;
      }
      EQ_UI.lastT = now; EQ_UI.lastBand = h0.band; EQ_UI.lastX = e.clientX; EQ_UI.lastY = e.clientY;
      if (window.Undo) Undo.mark();
      EQ_UI.drag = { band: h0.band, pointerId: e.pointerId, startX: e.clientX };
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      cv.classList.add('grabbing');
      showTip(h0.band);
    });
    cv.addEventListener('pointermove', e => {
      const d = EQ_UI.drag; if (!d || e.pointerId !== d.pointerId) return;
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      const y = e.clientY - r.top;
      const half = Math.max(4, r.height / 2 - 2);
      let v = (r.height / 2 - y) / half * 18;
      v = Math.round(U.clamp(v, -12, 12) * 2) / 2;
      let changed = false;
      if (v !== gains[d.band]) { gains[d.band] = v; changed = true; }
      // horizontal drag → band frequency (log scale, only once the finger has clearly moved sideways)
      if (Math.abs(e.clientX - d.startX) > 5) {
        const frac = U.clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
        const freq = U.clamp(EQ_F_MIN * Math.pow(EQ_F_MAX / EQ_F_MIN, frac), 20, 20000);
        const nf = Math.round(freq / (freq >= 1000 ? 10 : 1)) * (freq >= 1000 ? 10 : 1);
        const b = bands[d.band];
        if (nf !== Math.round(b.f)) {
          b.f = nf; b.freq = fmtHz(nf);
          if (b._m) b._m.freq = nf;
          changed = true;
        }
      }
      if (changed) {
        Store.touch(); // Engine.sync() → live audio strip EQ updates immediately
        syncAllSliders(d.band);
        drawEqCurve(cv, bands, gains, color);
      }
      showTip(d.band);
    });
    const end = e => {
      const d = EQ_UI.drag; if (!d || (e && e.pointerId != null && e.pointerId !== d.pointerId)) return;
      EQ_UI.drag = null;
      cv.classList.remove('grabbing');
      clearTimeout(EQ_UI._tipT); EQ_UI._tipT = setTimeout(() => { if (EQ_UI.tipEl) EQ_UI.tipEl.hidden = true; }, 700);
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('lostpointercapture', end);
  }
  X._eqUi = EQ_UI;

  X._buildMasterRack = function (body) {
    const m = db();
    body.innerHTML = `
      <section class="fx-sec eqsec">
        <div class="fx-title">MASTER EQ <span class="fx-sub">100 · 1k · 6k Hz</span></div>
        <canvas class="eq-curve" id="msEqCurve"></canvas>
        <div class="fx-grid3" id="msEqCtl"></div>
      </section>
      <section class="fx-sec">
        <div class="fx-title">GLUE COMPRESSOR <span class="fx-sub">버스 컴프레서</span></div>
        <div class="fx-grid3" id="msCompCtl"></div>
      </section>
      <section class="fx-sec">
        <div class="fx-title">LIMITER / MAXIMIZER <span class="fx-sub">브릭월 · 소프트 클립 · 워름스</span></div>
        <div class="fx-grid4" id="msLimCtl"></div>
      </section>
      <section class="fx-sec">
        <div class="fx-title">A/B 바이패스 <span class="fx-sub">마스터 FX 전체 ON/OFF</span></div>
        <div class="mab-row">
          <button class="toggle-chip ${!m.bypass ? 'on' : ''}" id="msAbOn">FX ON (A)</button>
          <button class="toggle-chip ${m.bypass ? 'on warn' : ''}" id="msAbOff">BYPASS (B)</button>
          <div class="mro"><span>PEAK <b id="masterRoPeak">−∞</b></span><span>RMS <b id="masterRoRms">−∞</b></span><span class="clip-led" id="masterClipLed">CLIP</span></div>
        </div>
      </section>`;
    const eqCtl = el('msEqCtl');
    Engine.MASTER_EQ_BANDS.forEach((b, i) => {
      kSlider(eqCtl, {
        label: b.label + ' ' + b.freq, min: -12, max: 12, step: 0.5, value: m.eq[i] || 0, bipolar: true,
        format: v => (v > 0 ? '+' : '') + v.toFixed(1),
        input: v => { m.eq[i] = v; Store.touch(); drawEqCurve(el('msEqCurve'), Engine.MASTER_EQ_BANDS, m.eq, '#e5953c'); },
      });
    });
    const cc = el('msCompCtl');
    kSlider(cc, { label: 'THR', min: -48, max: 0, step: 0.5, value: m.comp.thr, format: v => v.toFixed(0) + 'dB', input: v => { m.comp.thr = v; Store.touch(); } });
    kSlider(cc, { label: 'RATIO', min: 1, max: 10, step: 0.1, value: m.comp.ratio, format: v => v.toFixed(1) + ':1', input: v => { m.comp.ratio = v; Store.touch(); } });
    kSlider(cc, { label: 'ATK', min: 0, max: 100, step: 1, value: m.comp.atk, format: v => v.toFixed(0) + 'ms', input: v => { m.comp.atk = v; Store.touch(); } });
    kSlider(cc, { label: 'REL', min: 10, max: 600, step: 5, value: m.comp.rel, format: v => v.toFixed(0) + 'ms', input: v => { m.comp.rel = v; Store.touch(); } });
    kSlider(cc, { label: 'MAKEUP', min: -12, max: 12, step: 0.5, value: m.comp.makeup, bipolar: true, format: v => (v > 0 ? '+' : '') + v.toFixed(1) + 'dB', input: v => { m.comp.makeup = v; Store.touch(); } });
    const lc = el('msLimCtl');
    kSlider(lc, { label: 'DRIVE', min: 0, max: 12, step: 0.5, value: m.drive, format: v => '+' + v.toFixed(1) + 'dB', input: v => { m.drive = v; Store.touch(); } });
    kSlider(lc, { label: 'CEILING', min: -6, max: 0, step: 0.1, value: m.ceiling, format: v => v.toFixed(1) + 'dB', input: v => { m.ceiling = v; Store.touch(); X.renderMaster(); } });
    kSlider(lc, { label: 'REL', min: 10, max: 300, step: 5, value: m.limRel, format: v => v.toFixed(0) + 'ms', input: v => { m.limRel = v; Store.touch(); } });
    kSlider(lc, { label: 'WARMTH', min: 0, max: 1, step: 0.01, value: m.warmth, format: v => Math.round(v * 100) + '%', input: v => { m.warmth = v; Store.touch(); } });
    el('msAbOn').addEventListener('click', () => { if (window.Undo) Undo.mark(); m.bypass = false; Store.touch(); X.renderMaster(); X.renderFx(); if (window.App) App.updateTransport(); });
    el('msAbOff').addEventListener('click', () => { if (window.Undo) Undo.mark(); m.bypass = true; Store.touch(); X.renderMaster(); X.renderFx(); if (window.App) App.updateTransport(); });
    drawEqCurve(el('msEqCurve'), Engine.MASTER_EQ_BANDS, m.eq, '#e5953c');
  };

  function drawEqCurve(cv, bands, gains, color) {
    if (!cv) return;
    const { ctx, w, h, dpr } = U.fitCanvas(cv);
    if (!X._eqCtx) { try { X._eqCtx = new OfflineAudioContext(1, 1, 44100); } catch (_) { X._eqCtx = null; } }
    if (!X._eqCtx) return;
    const N = 110;
    const f = new Float32Array(N), mag = new Float32Array(N), ph = new Float32Array(N), total = new Float32Array(N).fill(1);
    for (let i = 0; i < N; i++) f[i] = 20 * Math.pow(1000, i / (N - 1));
    for (let bi = 0; bi < bands.length; bi++) {
      const b = bands[bi];
      const flt = X._eqCtx.createBiquadFilter();
      flt.type = b.type; flt.frequency.value = b.f; flt.Q.value = b.q; flt.gain.value = gains[bi] || 0;
      flt.getFrequencyResponse(f, mag, ph);
      for (let i = 0; i < N; i++) total[i] *= mag[i];
    }
    ctx.clearRect(0, 0, w, h);
    // grid
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1 * dpr;
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
    for (let g = 0; g < w; g += w / 4) { ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, h); ctx.stroke(); }
    const yOf = dBv => h / 2 - U.clamp(dBv, -18, 18) / 18 * (h / 2 - 2 * dpr);
    const pts = [];
    for (let i = 0; i < N; i++) { const dBv = 20 * Math.log10(Math.max(0.0001, total[i])); pts.push([(i / (N - 1)) * w, yOf(dBv)]); }
    // fill
    ctx.beginPath(); ctx.moveTo(0, h / 2);
    for (const p of pts) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(w, h / 2); ctx.closePath();
    ctx.fillStyle = hexA(color, 0.16); ctx.fill();
    // line
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.strokeStyle = color; ctx.lineWidth = 2 * dpr; ctx.lineJoin = 'round'; ctx.stroke();
    // v6: draggable band nodes (only on the Track FX 4-band EQ canvas)
    if (EQ_UI.cv === cv && EQ_UI.gains === gains && EQ_UI.bands === bands) {
      for (let bi = 0; bi < bands.length; bi++) {
        const x = eqXPos(bands[bi].f, w);
        const y = eqYPos(gains[bi] || 0, h, 2 * dpr);
        const active = EQ_UI.drag && EQ_UI.drag.band === bi;
        const rad = (active ? 12.5 : 10) * dpr;
        // soft halo (visual cue that the node is grabbable)
        ctx.beginPath(); ctx.arc(x, y, rad + (active ? 7 : 4.5) * dpr, 0, Math.PI * 2);
        ctx.fillStyle = active ? hexA(color, 0.34) : 'rgba(8,11,20,.66)'; ctx.fill();
        if (active) { ctx.strokeStyle = hexA(color, 0.75); ctx.lineWidth = 1.5 * dpr; ctx.stroke(); }
        ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fillStyle = active ? '#ffffff' : color; ctx.fill();
        ctx.lineWidth = 2 * dpr; ctx.strokeStyle = active ? color : 'rgba(255,255,255,.92)'; ctx.stroke();
        const g = Math.round((gains[bi] || 0) * 10) / 10;
        ctx.fillStyle = active ? '#0a0e18' : '#06080f';
        ctx.font = '800 ' + Math.round(8.5 * dpr) + 'px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(g), x, y + 0.5 * dpr);
      }
      ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
    }
  }
  function hexA(hex, a) {
    const hh = (hex || '#4da3b8').replace('#', '');
    return `rgba(${parseInt(hh.slice(0, 2), 16)},${parseInt(hh.slice(2, 4), 16)},${parseInt(hh.slice(4, 6), 16)},${a})`;
  }

  X.updateStripValues = function (t) {
    const f = X._trackSl.get('f_' + t.id); if (f) f.set(t.volDb);
    const p = X._trackSl.get('p_' + t.id); if (p) p.set(t.pan || 0);
    const s = el('mixerStrips') && el('mixerStrips').querySelector(`.mstrip[data-track="${t.id}"] .ms-db`);
    if (s) s.textContent = U.fmtDb(t.volDb == null ? -4 : t.volDb);
    const pv = el('mixerStrips') && el('mixerStrips').querySelector(`.mstrip[data-track="${t.id}"] .ms-panv`);
    if (pv) pv.textContent = (t.pan || 0) === 0 ? 'C' : (t.pan < 0 ? 'L' : 'R') + Math.round(Math.abs(t.pan) * 100);
  };

  X.initEvents = function () {
    el('mixerStrips').addEventListener('click', e => {
      const pr = e.target.closest('[data-panreset]');
      if (pr) {
        const t = Store.track(pr.dataset.panreset); if (!t) return;
        e.stopPropagation();
        if (Math.abs(t.pan || 0) < 0.001) { U.toast('이미 팬 중앙(C)이에요'); return; }
        if (window.Undo) Undo.mark();
        t.pan = 0; Store.touch(); X.render();
        if (window.Arrange && Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') { try { Arrange.renderTimelineOnly(); } catch (_) {} }
        U.toast('팬 중앙(C)으로 리셋 · ' + t.name);
        return;
      }
      const fxBtn = e.target.closest('[data-fx]');
      if (fxBtn) {
        X._returnSub = 'mixer';
        Store.ui.mixFxTrackId = fxBtn.dataset.fx; Store.ui.fxPanel = 'track'; Store.ui.fxOpen = true; Store.ui.armedTrackId = fxBtn.dataset.fx;
        Store.saveUi();
        if (window.MiniPiano && MiniPiano.sync) MiniPiano.sync();
        X.render(); return;
      }
      const mact = e.target.closest('[data-mact]');
      if (mact) {
        const strip = mact.closest('.mstrip'); const t = Store.track(strip.dataset.track); if (!t) return;
        const act = mact.dataset.mact;
        if (window.Undo) Undo.mark();
        if (act === 'mute') t.mute = !t.mute; else t.solo = !t.solo;
        Store.touch(); X.render(); if (window.Arrange) Arrange.render(); if (window.App) App.updateTransport();
        return;
      }
      const strip = e.target.closest('.mstrip');
      if (strip && !e.target.closest('.sl')) {
        const t = Store.track(strip.dataset.track); if (!t) return;
        Store.ui.armedTrackId = t.id; Store.saveUi();
        if (Store.ui.fxOpen && Store.ui.fxPanel === 'track') Store.ui.mixFxTrackId = t.id;
        X.render();
      }
    });

    // v7: delegated events inside the FX rack (headless re-render safe)
    el('mixerFx').addEventListener('click', e => {
      const t = fxTrack();
      const addBtn = e.target.closest('[data-fxact="addmenu"]');
      if (addBtn) {
        const m = el('fxAddMenu'); if (!m) return;
        m.hidden = !m.hidden; addBtn.setAttribute('aria-expanded', m.hidden ? 'false' : 'true');
        return;
      }
      const addItem = e.target.closest('[data-fxadd]');
      if (addItem && !addItem.disabled) { if (t) X.addPlugin(t, addItem.dataset.fxadd); return; }
      const typeBtn = e.target.closest('[data-fxtype]');
      if (typeBtn && t) {
        if (window.Undo) Undo.mark();
        t.fx.filter.type = typeBtn.dataset.fxtype;
        Store.touch(); X.renderFx();
        return;
      }
      const divBtn = e.target.closest('[data-fxdiv]');
      if (divBtn && t) {
        if (window.Undo) Undo.mark();
        t.fx.delayDiv = divBtn.dataset.fxdiv;
        Store.touch(); X.renderFx();
        return;
      }
      const presetBtn = e.target.closest('[data-fxpreset]');
      if (presetBtn && t) { X.applyPluginPreset(t, presetBtn.dataset.fxtypeP, presetBtn.dataset.fxpreset); return; }
      const actBtn = e.target.closest('[data-fxact]');
      if (!actBtn || !t) return;
      const act = actBtn.dataset.fxact;
      const slotEl = actBtn.closest('.fx-slot');
      if (act === 'toggle' && slotEl) { X.togglePlugin(t, slotEl.dataset.slot); return; }
      if (act === 'remove' && slotEl) { X.removePlugin(t, slotEl.dataset.slot); return; }
      if (act === 'up' && slotEl) { X.movePlugin(t, slotEl.dataset.slot, -1); return; }
      if (act === 'down' && slotEl) { X.movePlugin(t, slotEl.dataset.slot, 1); return; }
      if (act === 'open' && slotEl) {
        const rk = ensureRack(t);
        const s = rk.find(x => x.id === slotEl.dataset.slot); if (!s) return;
        const willOpen = !s.open;
        if (willOpen) rk.forEach(x => { x.open = false; });
        s.open = willOpen; Store.saveUi(); X.renderFx();
        return;
      }
      if (act === 'tab' && slotEl) {
        const s = ensureRack(t).find(x => x.id === slotEl.dataset.slot); if (!s) return;
        s.tab = actBtn.dataset.tab === 'preset' ? 'preset' : 'ctl'; X.renderFx();
        return;
      }
    });
  };

  /* ---------- live meters ---------- */
  const _buf = new Float32Array(256);
  X._meterLoop = function () {
    if (!X._active) return;
    const g = Engine.liveGraph();
    if (g) {
      for (const t of Store.project.tracks) {
        const node = el('mixerStrips') && el('mixerStrips').querySelector(`[data-meter="${t.id}"]`);
        if (!node) continue;
        const strip = g.strips.get(t.id);
        let pk = 0, rms = 0;
        if (strip && strip.analyser) {
          strip.analyser.getFloatTimeDomainData(_buf);
          let sq = 0;
          for (let i = 0; i < _buf.length; i++) { const a = Math.abs(_buf[i]); if (a > pk) pk = a; sq += _buf[i] * _buf[i]; }
          rms = Math.sqrt(sq / _buf.length);
        }
        const hold = Math.max(pk, (X._peakHold.get(t.id) || 0) * 0.93);
        X._peakHold.set(t.id, hold);
        const bar = node.parentElement.querySelector('.ms-rms');
        if (bar) { bar.style.height = Math.min(100, Math.sqrt(rms) * 140) + '%'; bar.classList.toggle('hot', pk > 0.95); }
        node.style.bottom = Math.min(100, hold * 100) + '%';
      }
      // master
      const ma = g.master.analyser;
      let pk = 0, rms = 0;
      if (ma) {
        ma.getFloatTimeDomainData(_buf);
        let sq = 0;
        for (let i = 0; i < _buf.length; i++) { const a = Math.abs(_buf[i]); if (a > pk) pk = a; sq += _buf[i] * _buf[i]; }
        rms = Math.sqrt(sq / _buf.length);
      }
      X._masterHold = Math.max(pk, X._masterHold * 0.94);
      const mBar = el('mixerMaster') && el('mixerMaster').querySelector('.ms-rms.m');
      if (mBar) { mBar.style.height = Math.min(100, Math.sqrt(rms) * 140) + '%'; mBar.classList.toggle('hot', pk > 0.95); }
      const mPk = el('mixerMaster') && el('mixerMaster').querySelector('.ms-peak.master');
      if (mPk) mPk.style.bottom = Math.min(100, X._masterHold * 100) + '%';
      // v7: live gain-reduction readout for the inspected track's open Compressor plugin
      const grEl = el('fxCompGr'), grBar = el('fxCompGrBar');
      if (grEl && Store.ui.fxOpen && Store.ui.fxPanel !== 'master') {
        const ft = fxTrack();
        const st = ft && g.strips.get(ft.id);
        if (st && st.comp) {
          const red = Math.min(0, st.comp.reduction || 0);
          grEl.textContent = red.toFixed(1) + ' dB';
          if (grBar) grBar.style.width = Math.min(100, Math.abs(red) * 8) + '%';
        }
      }
      if (pk >= 0.999) X._clipUntil = performance.now() + 1500;
      const peakEl = el('masterRoPeak'), rmsEl = el('masterRoRms'), led = el('masterClipLed');
      if (peakEl) peakEl.textContent = pk > 0.0005 ? U.fmtDb(U.linToDb(pk)) : '−∞';
      if (rmsEl) rmsEl.textContent = rms > 0.0005 ? U.fmtDb(U.linToDb(rms)) : '−∞';
      if (led) led.classList.toggle('on', performance.now() < X._clipUntil);
    }
    X._raf = requestAnimationFrame(X._meterLoop);
  };

  X.PLUGINS = PLUGINS; X.PRESETS = PRESETS; X.PLUGIN_ORDER = PLUGIN_ORDER;
  window.Mixer = X;
})();
