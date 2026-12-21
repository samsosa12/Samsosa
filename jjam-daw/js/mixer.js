/* JJ:AM DAW — mixer.js : per-channel strips (dB fader, pan, M/S, Peak/RMS meters,
   4-band EQ + curve, Compressor, Saturation, Bitcrush, Tape Wow/Flutter, sends) and the
   MASTER BUS mastering rack (Master EQ, Glue Comp, Warmth, Limiter ceiling/drive, A/B bypass). */
(function () {
  'use strict';
  const U = window.U;

  const X = {
    _raf: null, _active: false, _eqCtx: null, _sl: new Map(), _trackSl: new Map(),
    _peakHold: new Map(), _masterHold: 0, _clipUntil: 0, _fxTrackId: null,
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
      const hasFx = (fx.eq || []).some(v => Math.abs(v) > 0.05) || fx.comp?.on || fx.sat > 0.05 || fx.crush > 0.05 || fx.wow > 0.05 || fx.delay > 0.05;
      html += `<div class="mstrip ${selFx ? 'sel' : ''} ${Store.ui.armedTrackId === t.id ? 'armed' : ''}" data-track="${t.id}" style="--tc:${t.color}">
        <div class="ms-color"></div>
        <div class="ms-name" title="${U.esc(t.name)}">${U.esc(t.name)}</div>
        <div class="ms-ms"><button class="ms m ${t.mute ? 'on' : ''}" data-mact="mute">M</button><button class="ms s ${t.solo ? 'on' : ''}" data-mact="solo">S</button></div>
        <div class="ms-panwrap"><div class="ms-pan" id="pan_${t.id}"></div><span class="ms-panv">${t.pan === 0 ? 'C' : (t.pan < 0 ? 'L' : 'R') + Math.round(Math.abs(t.pan) * 100)}</span></div>
        <div class="ms-faderrow">
          <div class="ms-fader" id="fader_${t.id}"></div>
          <div class="ms-meter"><div class="ms-rms"></div><div class="ms-peak" data-meter="${t.id}"></div></div>
        </div>
        <div class="ms-db">${U.fmtDb(t.volDb == null ? -4 : t.volDb)}</div>
        <button class="ms-fxbtn ${hasFx ? 'act' : ''} ${selFx ? 'sel' : ''}" data-fx="${t.id}">FX</button>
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
    const landscape = U.isWideSplit();
    const open = landscape || Store.ui.fxOpen;
    host.hidden = !open;
    const isMaster = Store.ui.fxPanel === 'master';
    host.classList.toggle('master-mode', isMaster);
    const mixerBody = document.querySelector('.mixer-body');
    if (mixerBody) mixerBody.classList.toggle('master-open', isMaster && open);
    const t = fxTrack();
    if (!isMaster && !t) { host.innerHTML = `<div class="fxp-empty">효과를 편집할 트랙이 없어요</div>`; return; }
    const closeBtn = landscape ? '' : `<button class="fxp-close icon-btn sm" id="fxClose" title="닫기">✕</button>`;
    if (isMaster) {
      host.innerHTML = `<div class="fxp">
        <div class="fxp-head"><b>MASTER RACK</b><span class="fxp-track">마스터링 체인</span>${closeBtn}</div>
        <div class="fxp-body" id="fxpBody"></div>
      </div>`;
      X._buildMasterRack(el('fxpBody'));
    } else {
      host.innerHTML = `<div class="fxp">
        <div class="fxp-head"><b>INSERT FX</b><span class="fxp-track" style="color:${t.color}">● ${U.esc(t.name)}</span>${closeBtn}</div>
        <div class="fxp-body" id="fxpBody"></div>
      </div>`;
      X._buildTrackFx(el('fxpBody'), t);
    }
    const cb = el('fxClose');
    if (cb) cb.addEventListener('click', () => { Store.ui.fxOpen = false; X.renderFx(); });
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
      <section class="fx-sec eqsec">
        <div class="fx-title">4-BAND EQ <span class="fx-sub">80 · 400 · 2.2k · 9k Hz</span></div>
        <canvas class="eq-curve" id="fxEqCurve"></canvas>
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
    Engine.EQ_BANDS.forEach((b, i) => {
      kSlider(eqCtl, {
        label: b.label + ' ' + b.freq, min: -12, max: 12, step: 0.5, value: fx.eq[i] || 0, bipolar: true,
        format: v => (v > 0 ? '+' : '') + v.toFixed(1),
        input: v => { fx.eq[i] = v; Store.touch(); drawEqCurve(el('fxEqCurve'), Engine.EQ_BANDS, fx.eq, t.color); },
      });
    });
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
    drawEqCurve(el('fxEqCurve'), Engine.EQ_BANDS, fx.eq, t.color);
  };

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
      const fxBtn = e.target.closest('[data-fx]');
      if (fxBtn) {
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
