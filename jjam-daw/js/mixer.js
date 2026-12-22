/* JJ:AM DAW — mixer.js : per-channel strips (dB fader, pan, M/S, Peak/RMS meters,
   4-band EQ + curve, Compressor, Saturation, Bitcrush, Tape Wow/Flutter, sends) and the
   MASTER BUS mastering rack (Master EQ, Glue Comp, Warmth, Limiter ceiling/drive, A/B bypass). */
(function () {
  'use strict';
  const U = window.U;

  const X = {
    _raf: null, _active: false, _eqCtx: null, _sl: new Map(), _trackSl: new Map(),
    _peakHold: new Map(), _masterHold: 0, _clipUntil: 0, _fxTrackId: null, _returnSub: null,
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

  /* ---------- v6: 1-tap Track FX presets ---------- */
  function defComp(thr, ratio, atk, rel) { return { on: true, thr: thr, ratio: ratio, atk: atk, rel: rel }; }
  const FX_PRESETS = [
    { id: 'reset', name: '초기화', apply: fx => { Object.assign(fx, Store.defaultFx()); } },
    { id: 'vocal', name: '보컬 클린', apply: fx => { Object.assign(fx, Store.defaultFx(), { eq: [-2, 0, 1.5, 3], comp: defComp(-20, 3.2, 8, 120), sat: 1, crush: 0, wow: 0, reverb: 0.18, delay: 0.08 }); } },
    { id: 'lofi', name: '따뜻한 로파이', apply: fx => { Object.assign(fx, Store.defaultFx(), { eq: [2.5, 1.5, -1.5, -4.5], comp: defComp(-22, 2.5, 18, 200), sat: 5, crush: 0.16, wow: 0.45, reverb: 0.22, delay: 0.1 }); } },
    { id: 'punch', name: '펀치 드럼', apply: fx => { Object.assign(fx, Store.defaultFx(), { eq: [4, -1, 1.5, 2.5], comp: defComp(-24, 5, 4, 90), sat: 4.5, crush: 0.05, wow: 0, reverb: 0.06, delay: 0 }); } },
    { id: 'wide', name: '넓은 신스', apply: fx => { Object.assign(fx, Store.defaultFx(), { eq: [-1, 0.5, 1.5, 3], comp: { on: false, thr: -18, ratio: 3, atk: 10, rel: 140 }, sat: 1.5, crush: 0, wow: 0.08, reverb: 0.32, delay: 0.3 }); } },
    { id: 'phone', name: '전화기 필터', apply: fx => { Object.assign(fx, Store.defaultFx(), { eq: [-12, 5, -9, -12], comp: defComp(-26, 4, 5, 80), sat: 4, crush: 0.36, wow: 0, reverb: 0.05, delay: 0 }); } },
  ];
  function applyFxPreset(t, id) {
    const p = FX_PRESETS.find(x => x.id === id); if (!p || !t) return;
    if (window.Undo) Undo.mark();
    p.apply(t.fx);
    t.fx.bypass = false;
    Store.touch();
    X.render();
    U.toast('🎚 FX 프리셋 · ' + p.name);
  }

  X.init = function () {
    X._sl.set('masterFader', U.makeSlider({
      vertical: true, min: -60, max: 12, step: 0.5, value: db().volDb == null ? 0 : db().volDb, label: '마스터 볼륨',
      onInput: v => { db().volDb = v; const l = el('masterDbLbl'); if (l) l.textContent = U.fmtDb(v); Store.touch(); },
    }));
    X._sl.get('masterFader').el.style.setProperty('--slc', '#8b7bff');
    X._sl.get('masterFader').el.style.setProperty('--p', ((db().volDb == null ? 0 : db().volDb) + 60) / 72);
  };

  X.show = function () { X.render(); X._active = true; cancelAnimationFrame(X._raf); X._meterLoop(); };
  X.hide = function () { X._active = false; cancelAnimationFrame(X._raf); X._raf = null; };

  X.render = function () {
    if (!el('mixerStrips')) return;
    const p = Store.project;
    const stripsHost = el('mixerStrips');
    let html = '';
    if (!p.tracks.length) html = `<div class="mix-empty">트랙이 없어요 — 편곡에서 <b>＋ 트랙 추가</b> 후 여기서 믹싱하세요</div>`;
    for (const t of p.tracks) {
      const selFx = Store.ui.mixFxTrackId === t.id && Store.ui.fxPanel !== 'master';
      const fx = t.fx || {};
      const fxByp = !!fx.bypass;
      const hasFx = (fx.eq || []).some(v => Math.abs(v) > 0.05) || fx.comp?.on || fx.sat > 0.05 || fx.crush > 0.05 || fx.wow > 0.05 || fx.delay > 0.05 || fx.reverb > 0.13;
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
        <button class="ms-fxbtn ${hasFx ? 'act' : ''} ${selFx ? 'sel' : ''} ${fxByp ? 'byp' : ''}" data-fx="${t.id}" title="${fxByp ? '트랙 FX 바이패스됨 — 탭해서 열기' : 'INSERT FX 열기'}">${fxByp ? 'FX OFF' : 'FX'}</button>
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
        onInput: v => { t.pan = v; const s = stripsHost.querySelector(`.mstrip[data-track="${t.id}"] .ms-panv`); if (s) s.textContent = v === 0 ? 'C' : (v < 0 ? 'L' : 'R') + Math.round(Math.abs(v) * 100); Store.touch(); },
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
    host.innerHTML = `<div class="mstrip master-strip" style="--tc:#8b7bff">
      <div class="ms-color"></div>
      <div class="ms-name">MASTER</div>
      <div class="ms-ms"><button class="ms byp ${m.bypass ? 'on' : ''}" id="masterBypass" title="Master FX A/B 바이패스">BYP</button></div>
      <div class="ms-panwrap"><span class="ms-panv">CEIL ${(m.ceiling ?? -1).toFixed(1)} dB</span></div>
      <div class="ms-faderrow">
        <div class="ms-fader" id="masterFaderSlot"></div>
        <div class="ms-meter stereo"><div class="ms-rms m"> </div><div class="ms-peak master" data-meter="master"></div></div>
      </div>
      <div class="ms-db" id="masterDbLbl">${U.fmtDb(m.volDb == null ? 0 : m.volDb)}</div>
      <button class="ms-fxbtn act ${Store.ui.fxPanel === 'master' ? 'sel' : ''}" id="masterOpen">MST</button>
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
    el('masterOpen').addEventListener('click', () => { Store.ui.fxPanel = 'master'; Store.ui.fxOpen = true; X.renderMaster(); X.renderFx(); });
    host.querySelector('.mstrip').addEventListener('click', e => {
      if (e.target.closest('#masterBypass') || e.target.closest('#masterOpen')) return;
      Store.ui.fxPanel = 'master'; Store.ui.fxOpen = true; X.renderFx();
    });
  };

  /* ---------- FX panel ---------- */
  X.renderFx = function () {
    const host = el('mixerFx'); if (!host) return;
    EQ_UI.cv = null; EQ_UI.gains = null; EQ_UI.bands = null; EQ_UI.drag = null; EQ_UI.tipEl = null;
    const landscape = U.isWideSplit();
    const open = landscape || Store.ui.fxOpen;
    host.hidden = !open;
    const isMaster = Store.ui.fxPanel === 'master';
    host.classList.toggle('master-mode', isMaster);
    const mixerBody = document.querySelector('.mixer-body');
    if (mixerBody) mixerBody.classList.toggle('master-open', isMaster && open);
    const t = fxTrack();
    if (!isMaster && !t) { host.innerHTML = `<div class="fxp-empty">효과를 편집할 트랙이 없어요</div>`; return; }
    const backToArr = X._returnSub === 'arrange';
    const closeBtn = backToArr
      ? `<button class="btn-ghost sm fxp-close fxp-back" id="fxClose" title="닫고 바로 편곡으로 돌아가기">‹ 편곡</button>`
      : (landscape ? '' : `<button class="fxp-close icon-btn sm" id="fxClose" title="닫기">✕</button>`);
    const mpOn = !!(window.MiniPiano && MiniPiano.isOpen());
    const mpBtn = `<button class="toggle-chip sm fxp-mp ${mpOn ? 'on' : ''}" id="mixFxMiniPianoBtn" aria-pressed="${mpOn}" title="미니 건반 — EQ·컴프·새추를 만지면서 바로 연주해 들어보기 (이 트랙으로 연결)">🎹 건반</button>`;
    if (isMaster) {
      host.innerHTML = `<div class="fxp">
        <div class="fxp-head"><b>MASTER RACK</b><span class="fxp-track">마스터링 체인</span>${mpBtn}${closeBtn}</div>
        <div class="fxp-body" id="fxpBody"></div>
      </div>`;
      X._buildMasterRack(el('fxpBody'));
    } else {
      host.innerHTML = `<div class="fxp">
        <div class="fxp-head"><b>INSERT FX</b><span class="fxp-track" style="color:${t.color}">● ${U.esc(t.name)}</span><button class="toggle-chip sm fxp-byp ${t.fx.bypass ? 'on warn' : ''}" id="fxBypassBtn" aria-pressed="${t.fx.bypass ? 'true' : 'false'}" title="이 트랙 FX 전체 바이패스 — ON/OFF를 바꿔도 슬라이더 값은 그대로 유지돼요">${t.fx.bypass ? '⏻ FX 우회' : 'FX ON'}</button>${mpBtn}${closeBtn}</div>
        <div class="fxp-body" id="fxpBody"></div>
      </div>`;
      X._buildTrackFx(el('fxpBody'), t);
    }
    const cb = el('fxClose');
    if (cb) cb.addEventListener('click', () => {
      Store.ui.fxOpen = false;
      const rs = X._returnSub; X._returnSub = null;
      if (rs === 'arrange' && Store.ui.view === 'tracks' && Store.ui.subview === 'mixer') { if (window.App) App.setSub('arrange'); }
      else X.renderFx();
    });
    const mb = el('mixFxMiniPianoBtn');
    if (mb) mb.addEventListener('click', () => { if (window.MiniPiano) { MiniPiano.toggle(); mb.classList.toggle('on', MiniPiano.isOpen()); mb.setAttribute('aria-pressed', MiniPiano.isOpen() ? 'true' : 'false'); } });
    const bb = el('fxBypassBtn');
    if (bb && !isMaster && t) bb.addEventListener('click', () => {
      if (window.Undo) Undo.mark();
      t.fx.bypass = !t.fx.bypass;
      Store.touch();
      X.render();
      U.toast(t.fx.bypass ? '⏻ ' + t.name + ' FX 바이패스 — 드라이 소리 (슬라이더 값 유지)' : '🎛 ' + t.name + ' FX ON — 슬라이더 값 그대로 복귀');
    });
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

  X._buildTrackFx = function (body, t) {
    const fx = t.fx;
    body.innerHTML = `
      <section class="fx-sec fx-presets-sec">
        <div class="fx-title">원터치 프리셋 <span class="fx-sub">탭해서 바로 적용</span></div>
        <div class="fx-presets" id="fxPresets">${FX_PRESETS.map(p => `<button class="fx-pch" data-fxpreset="${p.id}">${p.name}</button>`).join('')}</div>
      </section>
      <section class="fx-sec eqsec">
        <div class="fx-title">4-BAND EQ <span class="fx-sub">80 · 400 · 2.2k · 9k Hz — 커브 위 점을 위아래로 끌어 조절 · 더블탭 = 0 dB</span></div>
        <div class="eq-wrap"><canvas class="eq-curve" id="fxEqCurve"></canvas><div class="eq-tip" id="fxEqTip" hidden></div></div>
        <div class="fx-grid4" id="fxEqCtl"></div>
      </section>
      <section class="fx-sec">
        <div class="fx-title">COMPRESSOR <button class="toggle-chip sm ${fx.comp.on ? 'on' : ''}" id="fxCompOn">${fx.comp.on ? 'ON' : 'OFF'}</button></div>
        <div class="fx-grid4" id="fxCompCtl"></div>
      </section>
      <section class="fx-sec">
        <div class="fx-title">TAPE / COLOR <span class="fx-sub">새추레이션 · 비트크러시 · 와우/플러터</span></div>
        <div class="fx-grid3" id="fxColorCtl"></div>
      </section>
      <section class="fx-sec">
        <div class="fx-title">SENDS <span class="fx-sub">리버브 · 딜레이</span></div>
        <div class="fx-grid2" id="fxSendCtl"></div>
      </section>`;
    const eqCtl = el('fxEqCtl');
    X._eqSliders = [];
    Engine.EQ_BANDS.forEach((b, i) => {
      const k = kSlider(eqCtl, {
        label: b.label + ' ' + b.freq, min: -12, max: 12, step: 0.5, value: fx.eq[i] || 0, bipolar: true,
        format: v => (v > 0 ? '+' : '') + v.toFixed(1),
        input: v => { fx.eq[i] = v; Store.touch(); drawEqCurve(el('fxEqCurve'), Engine.EQ_BANDS, fx.eq, t.color); },
      });
      X._eqSliders.push(k);
    });
    const pre = el('fxPresets');
    if (pre) pre.addEventListener('click', e => { const b = e.target.closest('[data-fxpreset]'); if (b) applyFxPreset(t, b.dataset.fxpreset); });
    const compCtl = el('fxCompCtl');
    kSlider(compCtl, { label: 'THR', min: -48, max: 0, step: 0.5, value: fx.comp.thr, format: v => v.toFixed(0) + 'dB', input: v => { fx.comp.thr = v; Store.touch(); } });
    kSlider(compCtl, { label: 'RATIO', min: 1, max: 20, step: 0.5, value: fx.comp.ratio, format: v => v.toFixed(1) + ':1', input: v => { fx.comp.ratio = v; Store.touch(); } });
    kSlider(compCtl, { label: 'ATK', min: 0, max: 100, step: 1, value: fx.comp.atk, format: v => v.toFixed(0) + 'ms', input: v => { fx.comp.atk = v; Store.touch(); } });
    kSlider(compCtl, { label: 'REL', min: 10, max: 600, step: 5, value: fx.comp.rel, format: v => v.toFixed(0) + 'ms', input: v => { fx.comp.rel = v; Store.touch(); } });
    el('fxCompOn').addEventListener('click', () => { if (window.Undo) Undo.mark(); fx.comp.on = !fx.comp.on; Store.touch(); X.renderFx(); });
    const colCtl = el('fxColorCtl');
    kSlider(colCtl, { label: 'SAT', min: 0, max: 18, step: 0.5, value: fx.sat || 0, format: v => '+' + v.toFixed(1) + 'dB', input: v => { fx.sat = v; Store.touch(); } });
    kSlider(colCtl, { label: 'CRUSH', min: 0, max: 1, step: 0.01, value: fx.crush || 0, format: v => Math.round(v * 100) + '%', input: v => { fx.crush = v; Store.touch(); } });
    kSlider(colCtl, { label: 'WOW', min: 0, max: 1, step: 0.01, value: fx.wow || 0, format: v => Math.round(v * 100) + '%', input: v => { fx.wow = v; Store.touch(); } });
    const sndCtl = el('fxSendCtl');
    kSlider(sndCtl, { label: 'REVERB', min: 0, max: 1, step: 0.01, value: fx.reverb || 0, format: v => Math.round(v * 100) + '%', input: v => { fx.reverb = v; Store.touch(); } });
    kSlider(sndCtl, { label: 'DELAY', min: 0, max: 1, step: 0.01, value: fx.delay || 0, format: v => Math.round(v * 100) + '%', input: v => { fx.delay = v; Store.touch(); } });
    bindEqCanvas(el('fxEqCurve'), Engine.EQ_BANDS, fx.eq, t.color);
    drawEqCurve(el('fxEqCurve'), Engine.EQ_BANDS, fx.eq, t.color);
  };

  /* ---------- v6: touch-draggable 4-band EQ curve nodes (FabFilter-style) ---------- */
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
    const showTip = band => {
      const tip = EQ_UI.tipEl; if (!tip) return;
      const r = cv.getBoundingClientRect(); if (!r.width) return;
      const nx = eqXPos(bands[band].f, r.width), ny = eqYPos(gains[band] || 0, r.height, 2);
      tip.hidden = false;
      tip.textContent = bands[band].freq + 'Hz · ' + eqFmtDb(gains[band] || 0) + ' dB';
      tip.style.left = U.clamp(nx, 46, Math.max(46, r.width - 46)) + 'px';
      tip.style.top = U.clamp(ny - 12, 22, r.height) + 'px';
    };
    const syncSlider = band => {
      const k = X._eqSliders && X._eqSliders[band]; if (!k) return;
      k.sl.set(gains[band] || 0);
      if (k.val) k.val.textContent = (gains[band] > 0 ? '+' : '') + (+gains[band] || 0).toFixed(1);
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
        syncSlider(h0.band);
        drawEqCurve(cv, bands, gains, color);
        showTip(h0.band);
        clearTimeout(EQ_UI._tipT); EQ_UI._tipT = setTimeout(() => { if (EQ_UI.tipEl) EQ_UI.tipEl.hidden = true; }, 1000);
        U.toast('🎛 EQ ' + bands[h0.band].freq + 'Hz → 0 dB 리셋', 'info');
        return;
      }
      EQ_UI.lastT = now; EQ_UI.lastBand = h0.band; EQ_UI.lastX = e.clientX; EQ_UI.lastY = e.clientY;
      if (window.Undo) Undo.mark();
      EQ_UI.drag = { band: h0.band, pointerId: e.pointerId };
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
      if (v !== gains[d.band]) {
        gains[d.band] = v;
        Store.touch(); // Engine.sync() → live audio strip EQ updates immediately
        syncSlider(d.band);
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
        input: v => { m.eq[i] = v; Store.touch(); drawEqCurve(el('msEqCurve'), Engine.MASTER_EQ_BANDS, m.eq, '#8b7bff'); },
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
    drawEqCurve(el('msEqCurve'), Engine.MASTER_EQ_BANDS, m.eq, '#8b7bff');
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
    const hh = (hex || '#22d3ee').replace('#', '');
    return `rgba(${parseInt(hh.slice(0, 2), 16)},${parseInt(hh.slice(2, 4), 16)},${parseInt(hh.slice(4, 6), 16)},${a})`;
  }

  X.updateStripValues = function (t) {
    const f = X._trackSl.get('f_' + t.id); if (f) f.set(t.volDb);
    const p = X._trackSl.get('p_' + t.id); if (p) p.set(t.pan || 0);
    const s = el('mixerStrips').querySelector(`.mstrip[data-track="${t.id}"] .ms-db`);
    if (s) s.textContent = U.fmtDb(t.volDb == null ? -4 : t.volDb);
    const pv = el('mixerStrips').querySelector(`.mstrip[data-track="${t.id}"] .ms-panv`);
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
        if (window.Arrange && Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') Arrange.render();
        U.toast('🎯 팬 중앙(C)으로 리셋 · ' + t.name);
        return;
      }
      const fxBtn = e.target.closest('[data-fx]');
      if (fxBtn) {
        X._returnSub = null;
        Store.ui.mixFxTrackId = fxBtn.dataset.fx; Store.ui.fxPanel = 'track'; Store.ui.fxOpen = true;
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
        X._returnSub = null;
        Store.ui.mixFxTrackId = t.id; Store.ui.fxPanel = 'track'; Store.ui.armedTrackId = t.id;
        Store.saveUi(); X.render();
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
        const node = el('mixerStrips').querySelector(`[data-meter="${t.id}"]`);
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
      if (pk >= 0.999) X._clipUntil = performance.now() + 1500;
      const peakEl = el('masterRoPeak'), rmsEl = el('masterRoRms'), led = el('masterClipLed');
      if (peakEl) peakEl.textContent = pk > 0.0005 ? U.fmtDb(U.linToDb(pk)) : '−∞';
      if (rmsEl) rmsEl.textContent = rms > 0.0005 ? U.fmtDb(U.linToDb(rms)) : '−∞';
      if (led) led.classList.toggle('on', performance.now() < X._clipUntil);
    }
    X._raf = requestAnimationFrame(X._meterLoop);
  };

  window.Mixer = X;
})();
