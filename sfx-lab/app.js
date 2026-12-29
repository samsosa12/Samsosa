/* FOLEY LAB — app.js
 * UI wiring: OLED waveform/spectrum display, recorder, presets, knobs,
 * pitch pad, A/B compare, audition-all, reverse, variation, WAV/ZIP export, bank.
 */
(function () {
  'use strict';

  var A = window.FoleyAudio, Z = window.FoleyZip;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  var pad2 = function (n) { return String(n).padStart(2, '0'); };

  /* ------------------------------------------------------------ constants */
  var KNOBS = [
    { id: 'size',   name: '크기',   unit: 'st', min: -18, max: 18, step: 1, def: 0,  fmt: function (v) { return (v > 0 ? '+' : '') + v; } },
    { id: 'weight', name: '무게',   unit: '%',  min: 0, max: 100, step: 1, def: 40, fmt: function (v) { return String(v); } },
    { id: 'grit',   name: '거칠기', unit: '%',  min: 0, max: 100, step: 1, def: 30, fmt: function (v) { return String(v); } },
    { id: 'space',  name: '공간',   unit: '%',  min: 0, max: 100, step: 1, def: 25, fmt: function (v) { return String(v); } }
  ];
  var KEYS = [
    { st: 0,  ko: '도', en: 'C4' }, { st: 2,  ko: '레', en: 'D4' }, { st: 4,  ko: '미', en: 'E4' }, { st: 5,  ko: '파', en: 'F4' },
    { st: 7,  ko: '솔', en: 'G4' }, { st: 9,  ko: '라', en: 'A4' }, { st: 11, ko: '시', en: 'B4' }, { st: 12, ko: '도', en: 'C5' }
  ];
  var METER_SEGS = 12;
  var FFT_N = 2048, SPEC_BARS = 36, F_MIN = 40, F_MAX = 16000;
  var LS_BANK = 'foleylab.bank.v2';

  var state = {
    source: null,          // { kind, sampleId, buffer, label, dur }
    preset: 'hit',
    size: 0, weight: 40, grit: 30, space: 25,
    variant: null,
    reverse: false,
    ab: 'wet',
    view: 'wave',
    out: null,
    bank: [],
    bankSeq: 0
  };

  /* ------------------------------------------------------------ DOM refs */
  var ledState, scopeWrap, scope, g2d, oled, lgIn, lgOut, btnView, roDur, roPeak, roSr, roMode;
  var srcInfo, srcRow, btnRec, btnRecTxt, btnFile, fileInput, samplesWrap, meterWrap, recNote;
  var btnPlay, btnPlayTxt, btnCompare, btnAll, btnA, btnB;
  var presetsWrap, knobWrap, btnRev, btnVar, btnBank, bankCount, pitchInfo, btnPitch0, keysWrap, btnWav, btnPack;
  var backdrop, bankSheet, btnBankClose, bankList, toastEl;

  var presetEls = [], sampleEls = [], knobEls = {}, keyEls = [], meterEls = [];
  var meterOn = 0, vuBuf = null;

  /* ------------------------------------------------------------ runtime */
  var cv = { cssW: 300, cssH: 100, dpr: 1 };
  var envDry = null, envWet = null;
  var specCache = null, specAnim = null, specHold = null, specHoldT = null;
  var specRefs = new WeakMap();
  var actx = null, pb = null, pbToken = 0, rafId = 0, lastAudPreset = null, auditionToken = 0;
  var renderToken = 0, renderTimer = 0, busy = false;
  var rec = null;
  var toastTimer = 0;

  /* ============================================================ helpers */
  function signed(n) { return (n > 0 ? '+' : '') + n; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function stamp() { var d = new Date(); return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()); }
  function nextSeq() {
    var k = 'foleylab.seq.' + stamp();
    var n = parseInt(lsGet(k) || '0', 10) + 1;
    lsSet(k, String(n));
    return pad2(n);
  }
  function randSeed() { return 1 + Math.floor(Math.random() * 999999); }

  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, ms || 2400);
  }
  function setLed(mode) {
    ledState.classList.toggle('is-ready', mode === 'ready');
    ledState.classList.toggle('is-render', mode === 'render');
  }
  function setBusy(b) { busy = !!b; document.body.classList.toggle('is-busy', busy); }

  /* ============================================================ build UI */
  function buildPresets() {
    A.PRESETS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'preset'; b.dataset.preset = p.id;
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = '<span class="p-led" aria-hidden="true"></span><span class="p-name">' + p.ko + '</span><span class="p-code">' + p.en + '</span>';
      b.addEventListener('click', function () { selectPreset(p.id); });
      presetsWrap.appendChild(b);
      presetEls.push(b);
    });
  }
  function buildSamples() {
    A.STARTERS.forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'sample'; b.dataset.sample = String(i);
      b.title = s.hint;
      b.setAttribute('aria-label', '샘플 ' + s.label + ' · ' + s.hint);
      b.innerHTML = '<span class="s-label">' + s.label + '</span><span class="s-code">' + s.code + '</span>';
      b.addEventListener('click', function () { selectSample(i); });
      samplesWrap.appendChild(b);
      sampleEls.push(b);
    });
  }
  function buildKnobs() {
    KNOBS.forEach(function (k) {
      var el = document.createElement('div');
      el.className = 'knob'; el.dataset.knob = k.id; el.tabIndex = 0;
      el.setAttribute('role', 'slider');
      el.setAttribute('aria-label', k.name);
      el.setAttribute('aria-valuemin', String(k.min));
      el.setAttribute('aria-valuemax', String(k.max));
      el.setAttribute('aria-valuenow', String(k.def));
      el.innerHTML =
        '<div class="knob-wrap">' +
          '<svg class="knob-ring" viewBox="0 0 64 64" aria-hidden="true"><circle class="ring-bg" cx="32" cy="32" r="27" pathLength="100"/><circle class="ring-val" cx="32" cy="32" r="27" pathLength="100"/></svg>' +
          '<div class="knob-cap"><span class="knob-tick"></span></div>' +
        '</div>' +
        '<div class="knob-name">' + k.name + '</div>' +
        '<div class="knob-val"><span class="v-num">' + k.fmt(k.def) + '</span><i>' + k.unit + '</i></div>';
      knobWrap.appendChild(el);
      knobEls[k.id] = el;
      bindKnob(el, k);
    });
  }
  function buildKeys() {
    KEYS.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'key'; b.dataset.st = String(k.st);
      b.setAttribute('aria-label', k.ko + ' ' + k.en);
      b.innerHTML = '<span class="k-ko">' + k.ko + '</span><span class="k-en">' + k.en + '</span>';
      b.addEventListener('click', function () { pressKey(k.st); });
      keysWrap.appendChild(b);
      keyEls.push(b);
    });
  }
  function buildMeter() {
    for (var i = 0; i < METER_SEGS; i++) { var el = document.createElement('i'); meterWrap.appendChild(el); meterEls.push(el); }
  }

  /* ============================================================ UI state sync */
  function updateKnobUI(k) {
    var v = state[k.id], el = knobEls[k.id];
    var pct = (v - k.min) / (k.max - k.min);
    el.style.setProperty('--rot', (-135 + 270 * pct).toFixed(1) + 'deg');
    el.querySelector('.ring-val').style.strokeDasharray = (75 * pct).toFixed(2) + ' 100';
    el.querySelector('.v-num').textContent = k.fmt(v);
    el.setAttribute('aria-valuenow', String(v));
    el.setAttribute('aria-valuetext', k.fmt(v) + (k.id === 'size' ? ' 반음' : '%'));
  }
  function setKnobValue(id, v) {
    var k = KNOBS.find(function (x) { return x.id === id; });
    v = clamp(Math.round(v / k.step) * k.step, k.min, k.max);
    if (state[id] === v) return false;
    state[id] = v;
    updateKnobUI(k);
    if (id === 'size') updatePitchUI();
    return true;
  }
  function updatePresetUI() {
    presetEls.forEach(function (el) {
      var on = el.dataset.preset === state.preset;
      el.classList.toggle('is-on', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function updateReverseUI() {
    btnRev.classList.toggle('is-on', state.reverse);
    btnRev.setAttribute('aria-pressed', state.reverse ? 'true' : 'false');
  }
  function updateAB() {
    btnA.classList.toggle('is-on', state.ab === 'dry');
    btnB.classList.toggle('is-on', state.ab === 'wet');
    btnA.setAttribute('aria-pressed', state.ab === 'dry' ? 'true' : 'false');
    btnB.setAttribute('aria-pressed', state.ab === 'wet' ? 'true' : 'false');
    if (!pb) btnPlayTxt.textContent = state.ab === 'dry' ? '원본 재생' : '재생';
  }
  function updatePitchUI() {
    var st = state.size;
    keyEls.forEach(function (el) { el.classList.toggle('is-on', +el.dataset.st === st); });
    var k = KEYS.find(function (x) { return x.st === st; });
    pitchInfo.textContent = k ? k.en + ' · ' + signed(st) + ' st' : signed(st) + ' st';
  }
  function updateReadout() {
    var o = state.out;
    roDur.textContent = o ? o.duration.toFixed(2) + 's' : '0.00s';
    roPeak.textContent = o ? 'Peak ' + (o.peakDb > 0 ? '+' : '') + o.peakDb.toFixed(1) + ' dB' : 'Peak -1.0 dB';
    roSr.textContent = '44.1kHz';
    var p = A.PRESETS.find(function (x) { return x.id === state.preset; });
    roMode.textContent = (p ? p.en : '') + (state.variant ? ' V' : '') + (state.reverse ? ' REV' : '');
  }
  function updateSourceUI() {
    var s = state.source; if (!s) return;
    sampleEls.forEach(function (el, i) { el.classList.toggle('is-on', s.kind === 'sample' && s.sampleId === i); });
    var info;
    if (s.kind === 'sample') info = '샘플 · ' + s.label;
    else if (s.kind === 'mic') info = '마이크 · ' + s.dur.toFixed(2) + 's';
    else info = s.label + ' · ' + s.dur.toFixed(2) + 's';
    srcInfo.textContent = info;
    srcInfo.title = info;
  }
  function setSource(src) {
    state.source = {
      kind: src.kind, sampleId: src.sampleId == null ? null : src.sampleId,
      buffer: src.buffer, label: src.label, dur: src.buffer.length / 44100
    };
    updateSourceUI();
  }
  function updatePlayUI(playing, kind) {
    btnPlay.classList.toggle('is-playing', !!playing);
    btnPlay.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btnPlayTxt.textContent = playing ? '정지' : (state.ab === 'dry' ? '원본 재생' : '재생');
    btnCompare.classList.toggle('is-on', !!(playing && pb && pb.kind === 'compare'));
    btnAll.classList.toggle('is-on', !!(playing && pb && pb.kind === 'all'));
  }
  function setLegendLive(mode) {
    lgIn.classList.toggle('is-live', mode === 'in');
    lgOut.classList.toggle('is-live', mode === 'out');
  }
  function setMeterLevel(n) {
    n = clamp(n, 0, METER_SEGS);
    if (n === meterOn) return;
    meterOn = n;
    for (var i = 0; i < METER_SEGS; i++) meterEls[i].classList.toggle('on', i < n);
  }
  function setMeterDb(db) { setMeterLevel(Math.round((db + 42) / 39 * METER_SEGS)); }
  function meterFromAnalyser(analyser) {
    if (!vuBuf || vuBuf.length !== analyser.fftSize) vuBuf = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(vuBuf);
    var s = 0;
    for (var i = 0; i < vuBuf.length; i++) { var v = (vuBuf[i] - 128) / 128; s += v * v; }
    setMeterDb(20 * Math.log10(Math.sqrt(s / vuBuf.length) + 1e-6));
  }
  function setMeterFromBuffer(channels, t) {
    var sr = 44100, n = channels[0].length, nch = channels.length;
    var end = Math.min(n, Math.floor((t + 0.012) * sr)), start = Math.max(0, end - 2048);
    var s = 0, cnt = 0;
    for (var i = start; i < end; i++) {
      var v = nch > 1 ? (channels[0][i] + channels[1][i]) * 0.5 : channels[0][i];
      s += v * v; cnt++;
    }
    setMeterDb(20 * Math.log10(Math.sqrt(s / Math.max(1, cnt)) + 1e-6));
  }

  /* ============================================================ FFT spectrum */
  var hann = new Float32Array(FFT_N);
  (function () { for (var i = 0; i < FFT_N; i++) hann[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (FFT_N - 1)); })();
  var fftRe = new Float32Array(FFT_N), fftIm = new Float32Array(FFT_N);
  var bandEdges = (function () { var e = []; for (var b = 0; b <= SPEC_BARS; b++) e.push(F_MIN * Math.pow(F_MAX / F_MIN, b / SPEC_BARS)); return e; })();
  var zeroBars = new Float32Array(SPEC_BARS);

  function fftInPlace(re, im) {
    var n = re.length, i, j, bit, len, k;
    for (i = 1, j = 0; i < n; i++) {
      bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        var tr = re[i]; re[i] = re[j]; re[j] = tr;
        var ti = im[i]; im[i] = im[j]; im[j] = ti;
      }
    }
    for (len = 2; len <= n; len <<= 1) {
      var ang = -2 * Math.PI / len, wlr = Math.cos(ang), wli = Math.sin(ang);
      for (i = 0; i < n; i += len) {
        var wr = 1, wi = 0;
        for (j = 0; j < len / 2; j++) {
          var ur = re[i + j], ui = im[i + j];
          var vr = re[i + j + len / 2] * wr - im[i + j + len / 2] * wi;
          var vi = re[i + j + len / 2] * wi + im[i + j + len / 2] * wr;
          re[i + j] = ur + vr; im[i + j] = ui + vi;
          re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi;
          var nwr = wr * wlr - wi * wli; wi = wr * wli + wi * wlr; wr = nwr;
        }
      }
    }
    for (k = 0; k < n; k++) { /* done */ }
  }
  function spectrumRaw(channels, sr, center) {
    var N = FFT_N, n = channels[0].length, nch = channels.length;
    var start = center - (N >> 1), i;
    for (i = 0; i < N; i++) {
      var idx = start + i, v = 0;
      if (idx >= 0 && idx < n) { v = channels[0][idx]; if (nch > 1) v = (v + channels[1][idx]) * 0.5; }
      fftRe[i] = v * hann[i]; fftIm[i] = 0;
    }
    fftInPlace(fftRe, fftIm);
    var out = new Float32Array(SPEC_BARS);
    for (var b = 0; b < SPEC_BARS; b++) {
      var k0 = Math.max(1, Math.round(bandEdges[b] * N / sr));
      var k1 = Math.max(k0 + 1, Math.round(bandEdges[b + 1] * N / sr));
      if (k1 > N / 2) k1 = N / 2;
      var s = 0;
      for (var k = k0; k < k1; k++) s += fftRe[k] * fftRe[k] + fftIm[k] * fftIm[k];
      out[b] = Math.sqrt(s) * 2 / N;
    }
    return out;
  }
  function spectrumStatic(channels, sr) {
    var n = channels[0].length, acc = new Float32Array(SPEC_BARS), cnt = 0;
    var maxW = 12, usable = Math.max(0, n - FFT_N);
    var w = n <= FFT_N ? 1 : maxW;
    for (var i = 0; i < w; i++) {
      var center = n <= FFT_N ? (n >> 1) : Math.floor(FFT_N / 2 + usable * (i + 0.5) / w);
      var raw = spectrumRaw(channels, sr, center);
      for (var b = 0; b < SPEC_BARS; b++) acc[b] += raw[b] * raw[b];
      cnt++;
    }
    for (var b2 = 0; b2 < SPEC_BARS; b2++) acc[b2] = Math.sqrt(acc[b2] / Math.max(1, cnt));
    return acc;
  }
  function normBars(raw, ref) {
    var out = new Float32Array(SPEC_BARS);
    for (var b = 0; b < SPEC_BARS; b++) {
      var db = 20 * Math.log10((raw[b] + 1e-9) / (ref + 1e-9));
      out[b] = Math.pow(clamp((db + 50) / 50, 0, 1), 1.15);
    }
    return out;
  }
  function refForChannels(channels) {
    var r = specRefs.get(channels);
    if (r == null) {
      var raw = spectrumStatic(channels, 44100), mx = 1e-9;
      for (var i = 0; i < raw.length; i++) if (raw[i] > mx) mx = raw[i];
      r = mx; specRefs.set(channels, r);
    }
    return r;
  }
  function buildSpecCache() {
    if (!state.source || !state.out) { specCache = null; return; }
    var rawWet = spectrumStatic(state.out.channels, 44100), wetMax = 1e-9, i;
    for (i = 0; i < SPEC_BARS; i++) if (rawWet[i] > wetMax) wetMax = rawWet[i];
    var rawDry = spectrumStatic([state.source.buffer], 44100), dryMax = 1e-9;
    for (i = 0; i < SPEC_BARS; i++) if (rawDry[i] > dryMax) dryMax = rawDry[i];
    specCache = { wet: normBars(rawWet, wetMax), wetRef: wetMax, orig: normBars(rawDry, dryMax), origRef: dryMax };
  }
  function specTarget(ph) {
    if (!specCache) return zeroBars;
    if (ph && ph.item) {
      var it = ph.item;
      if (it.mode === 'dry' && state.source) {
        return normBars(spectrumRaw([state.source.buffer], 44100, Math.floor(ph.local * 44100)), specCache.origRef);
      }
      var ref = (it.out && it.out === state.out) ? specCache.wetRef : refForChannels(it.channels);
      return normBars(spectrumRaw(it.channels, 44100, Math.floor(ph.local * 44100)), ref);
    }
    return specCache.wet;
  }

  /* ============================================================ canvas */
  function envelope(channels, cols, fillRatio) {
    var n = channels[0].length, nch = channels.length;
    var mins = new Float32Array(cols), maxs = new Float32Array(cols);
    var used = Math.max(1, Math.min(cols, Math.round(cols * fillRatio)));
    for (var x = 0; x < used; x++) {
      var a = Math.floor(x * n / used), b = Math.max(a + 1, Math.floor((x + 1) * n / used));
      var mn = 0, mx = 0;
      for (var i = a; i < b && i < n; i++) {
        var v = channels[0][i];
        if (nch > 1) v = (v + channels[1][i]) * 0.5;
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      mins[x] = mn; maxs[x] = mx;
    }
    return { mins: mins, maxs: maxs, used: used };
  }
  function buildWaveCache() {
    envDry = envWet = null;
    if (!state.out || !state.source) return;
    var cols = Math.max(40, Math.round(cv.cssW));
    envWet = envelope(state.out.channels, cols, 1);
    envDry = envelope([state.source.buffer], cols, Math.min(1, state.source.dur / state.out.duration));
  }
  function resizeCanvas() {
    if (!scopeWrap) return;
    var rect = scopeWrap.getBoundingClientRect();
    var cssW = Math.max(60, Math.round(rect.width)), cssH = Math.max(24, Math.round(rect.height));
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var bw = Math.round(cssW * dpr), bh = Math.round(cssH * dpr);
    if (scope.width !== bw || scope.height !== bh) { scope.width = bw; scope.height = bh; }
    cv = { cssW: cssW, cssH: cssH, dpr: dpr };
    g2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildWaveCache();
    drawStatic();
  }
  function niceStep(raw) {
    var steps = [0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2];
    for (var i = 0; i < steps.length; i++) if (steps[i] >= raw) return steps[i];
    return 2;
  }
  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function barColor(t) {
    var r, g, b;
    if (t < 0.5) { var k = t / 0.5; r = lerp(255, 245, k); g = lerp(84, 165, k); b = lerp(34, 36, k); }
    else { var k2 = (t - 0.5) / 0.5; r = lerp(245, 255, k2); g = lerp(165, 203, k2); b = lerp(36, 107, k2); }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }
  function drawEnvelope(c, env, mid, scale, fill, stroke) {
    var u = env.used;
    c.beginPath();
    for (var x = 0; x < u; x++) {
      var y = mid - Math.max(0.012, env.maxs[x]) * scale;
      if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    for (var x2 = u - 1; x2 >= 0; x2--) c.lineTo(x2, mid + Math.max(0.012, -env.mins[x2]) * scale);
    c.closePath();
    c.fillStyle = fill; c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
  }
  function drawGapOverlay(c, W, H, gapDur) {
    c.save();
    c.fillStyle = 'rgba(8,9,11,0.82)'; c.fillRect(0, 0, W, H);
    var cy = H / 2 - 7;
    c.fillStyle = '#F5A524';
    for (var i = -1; i <= 1; i++) { c.beginPath(); c.arc(W / 2 + i * 14, cy, 3, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#E3AC45';
    c.font = '600 11px "JetBrains Mono", monospace';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(gapDur.toFixed(2) + 's', W / 2, cy + 17);
    c.restore();
  }
  function drawWave(ph) {
    var W = cv.cssW, H = cv.cssH, c = g2d;
    c.save();
    c.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0);
    c.fillStyle = '#0B0C0E'; c.fillRect(0, 0, W, H);
    var dispDur = state.out ? state.out.duration : (state.source ? state.source.dur : 1);
    var top = 4, bottom = H - 4, mid = (top + bottom) / 2, half = (bottom - top) / 2;
    var step = niceStep(dispDur / 5);
    c.strokeStyle = '#181B1F'; c.lineWidth = 1;
    c.beginPath();
    for (var t = step; t < dispDur - 1e-6; t += step) {
      var x = Math.round(t / dispDur * W) + 0.5;
      c.moveTo(x, top); c.lineTo(x, bottom);
    }
    c.stroke();
    c.strokeStyle = '#1D2126'; c.setLineDash([3, 3]);
    c.beginPath();
    c.moveTo(0, Math.round(mid - half * 0.5) + 0.5); c.lineTo(W, Math.round(mid - half * 0.5) + 0.5);
    c.moveTo(0, Math.round(mid + half * 0.5) + 0.5); c.lineTo(W, Math.round(mid + half * 0.5) + 0.5);
    c.stroke(); c.setLineDash([]);
    c.strokeStyle = '#262A30';
    c.beginPath(); c.moveTo(0, Math.round(mid) + 0.5); c.lineTo(W, Math.round(mid) + 0.5); c.stroke();

    var scale = (half - 1) / 0.92;
    if (envDry) drawEnvelope(c, envDry, mid, scale, 'rgba(103,111,124,0.62)', 'rgba(146,154,168,0.5)');
    if (envWet) {
      var grad = c.createLinearGradient(0, mid - half, 0, mid + half);
      grad.addColorStop(0, '#FFCB63'); grad.addColorStop(0.5, '#F5A524'); grad.addColorStop(1, '#D9861A');
      drawEnvelope(c, envWet, mid, scale, grad, 'rgba(255,224,168,0.5)');
    }
    if (ph) {
      if (ph.gap) drawGapOverlay(c, W, H, ph.gapDur);
      else if (ph.item) {
        var xr;
        if (ph.sweepFull) xr = ph.local / Math.max(0.001, ph.item.dur);
        else xr = ph.local / Math.max(0.001, (state.out ? state.out.duration : dispDur));
        xr = clamp(xr, 0, 1);
        var px = xr * W;
        c.save();
        c.strokeStyle = '#FFF3D8'; c.lineWidth = 1.5; c.shadowColor = 'rgba(255,220,150,0.9)'; c.shadowBlur = 6;
        c.beginPath(); c.moveTo(px, 1); c.lineTo(px, H - 1); c.stroke();
        c.restore();
        c.fillStyle = '#FFF3D8';
        c.beginPath(); c.moveTo(px - 4, 0); c.lineTo(px + 4, 0); c.lineTo(px, 5); c.closePath(); c.fill();
      }
    }
    c.restore();
  }
  function drawSpecFrame(ph) {
    var W = cv.cssW, H = cv.cssH, c = g2d;
    c.save();
    c.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0);
    c.fillStyle = '#0B0C0E'; c.fillRect(0, 0, W, H);
    var padL = 3, padR = 3, padT = 5, padB = 13;
    var plotW = W - padL - padR, plotH = H - padT - padB, baseY = padT + plotH;
    c.strokeStyle = '#16191D'; c.lineWidth = 1;
    c.beginPath();
    for (var g = 1; g <= 3; g++) { var gy = Math.round(baseY - plotH * g / 4) + 0.5; c.moveTo(padL, gy); c.lineTo(padL + plotW, gy); }
    c.stroke();
    c.fillStyle = '#5E636B'; c.font = '500 8px "JetBrains Mono", monospace'; c.textBaseline = 'alphabetic'; c.textAlign = 'center';
    var ticks = [[60, '60'], [250, '250'], [1000, '1k'], [4000, '4k'], [12000, '12k']];
    for (var ti = 0; ti < ticks.length; ti++) {
      var xr = Math.log(ticks[ti][0] / F_MIN) / Math.log(F_MAX / F_MIN);
      c.fillText(ticks[ti][1], clamp(padL + xr * plotW, 10, W - 10), H - 2);
    }
    var target = specTarget(ph && !ph.gap ? ph : null);
    if (!specAnim) { specAnim = new Float32Array(SPEC_BARS); specHold = new Float32Array(SPEC_BARS); specHoldT = new Float32Array(SPEC_BARS); }
    var moving = false, dt = 1 / 60;
    for (var b = 0; b < SPEC_BARS; b++) {
      var tgt = target ? target[b] : 0;
      var cur = specAnim[b];
      cur = tgt > cur ? cur + (tgt - cur) * 0.5 : cur + (tgt - cur) * 0.16;
      if (Math.abs(tgt - cur) > 0.002) moving = true;
      specAnim[b] = cur;
      if (cur >= specHold[b]) { specHold[b] = cur; specHoldT[b] = 0.32; }
      else {
        specHoldT[b] -= dt;
        if (specHoldT[b] <= 0) { specHold[b] += (cur - specHold[b]) * 0.22; if (specHold[b] - cur < 0.004) specHold[b] = cur; }
        moving = true;
      }
    }
    var gapW = plotW / SPEC_BARS, bw = Math.max(2, gapW * 0.58);
    for (var b2 = 0; b2 < SPEC_BARS; b2++) {
      var v = clamp(specAnim[b2], 0, 1);
      var bx = padL + b2 * gapW + (gapW - bw) / 2;
      var bh = Math.max(1.5, v * plotH);
      c.fillStyle = barColor(b2 / (SPEC_BARS - 1));
      roundRect(c, bx, baseY - bh, bw, bh, 1.2); c.fill();
      var hv = clamp(specHold[b2], 0, 1);
      c.fillStyle = 'rgba(255,226,170,0.9)';
      c.fillRect(bx, baseY - Math.max(2, hv * plotH) - 2.5, bw, 1.3);
    }
    if (ph && ph.gap) drawGapOverlay(c, W, H, ph.gapDur);
    c.restore();
    return moving;
  }
  function drawStatic() {
    if (!g2d) return;
    if (state.view === 'wave') drawWave(null);
    else requestDraw();
  }
  function requestDraw() { if (!rafId) rafId = requestAnimationFrame(frame); }
  function frame() {
    rafId = 0;
    if (pb && actx) {
      var now = actx.currentTime;
      var ph = phaseInfo(pb, now);
      if (ph.done) { rafId = requestAnimationFrame(frame); return; }
      if (state.view === 'wave') drawWave(ph);
      else drawSpecFrame(ph);
      applyLivePhase(pb, ph);
      if (pb) rafId = requestAnimationFrame(frame);
    } else if (state.view === 'spec') {
      var moving = drawSpecFrame(null);
      if (moving) rafId = requestAnimationFrame(frame);
    }
  }
  function applyLivePhase(sess, ph) {
    if (ph.gap) setLegendLive(null);
    else if (ph.item) setLegendLive(ph.item.mode === 'dry' ? 'in' : 'out');
    if (ph.item) setMeterFromBuffer(ph.item.channels, ph.local);
    else if (ph.gap) setMeterLevel(0);
    if (sess.kind === 'all') setAuditionPreset(ph.item ? ph.item.preset : null);
  }
  function setAuditionPreset(id) {
    if (lastAudPreset === id) return;
    lastAudPreset = id;
    presetEls.forEach(function (el) { el.classList.toggle('is-aud', el.dataset.preset === id); });
    if (id) {
      var p = A.PRESETS.find(function (x) { return x.id === id; });
      roMode.textContent = p ? p.en : '';
    } else updateReadout();
  }
  function clearAuditionHighlight() { lastAudPreset = null; presetEls.forEach(function (el) { el.classList.remove('is-aud'); }); }

  /* ============================================================ playback engine */
  function getCtx() {
    if (!actx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      try { actx = new AC({ sampleRate: 44100, latencyHint: 'interactive' }); }
      catch (e) { try { actx = new AC(); } catch (e2) { return null; } }
    }
    if (actx.state === 'suspended') { actx.resume().catch(function () {}); }
    return actx;
  }
  function phaseInfo(sess, now) {
    var items = sess.items, i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (now >= it.start && now < it.end) return { item: it, index: i, local: now - it.start, mode: it.mode, sweepFull: sess.sweepFull };
    }
    for (i = 0; i < sess.gaps.length; i++) {
      var g = sess.gaps[i];
      if (now >= g[0] && now < g[1]) return { gap: true, local: now - g[0], gapDur: g[1] - g[0] };
    }
    if (now < items[0].start) return { pre: true };
    return { done: true };
  }
  function startSession(items, opts) {
    opts = opts || {};
    var ctx = getCtx();
    if (!ctx) return null;
    stopPlayback(true);
    var token = ++pbToken;
    var t0 = ctx.currentTime + 0.05;
    var cursor = t0, i;
    var sess = { kind: opts.kind || 'wet', items: [], sources: [], gaps: [], ctx: ctx, token: token, gap: opts.gap || 0, sweepFull: !!opts.sweepFull, onEnd: opts.onEnd || null };
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (i > 0 && sess.gap > 0) cursor += sess.gap;
      var sr = it.sr || 44100;
      var buf = ctx.createBuffer(it.channels.length, it.channels[0].length, sr);
      for (var ch = 0; ch < it.channels.length; ch++) buf.copyToChannel(it.channels[ch], ch);
      var src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
      src.start(cursor);
      sess.items.push({ mode: it.mode, start: cursor, end: cursor + it.dur, dur: it.dur, preset: it.preset || null, channels: it.channels, sr: sr, out: it.out || null });
      sess.sources.push(src);
      cursor += it.dur;
    }
    for (i = 1; i < sess.items.length; i++) {
      var a = sess.items[i - 1].end, b = sess.items[i].start;
      if (b - a > 0.001) sess.gaps.push([a, b]);
    }
    sess.total = cursor - t0;
    var last = sess.sources[sess.sources.length - 1];
    last.onended = function () { if (pb === sess && pbToken === token) finishSession(sess); };
    pb = sess;
    updatePlayUI(true, sess.kind);
    requestDraw();
    return sess;
  }
  function finishSession(sess) {
    if (pb !== sess) return;
    pb = null;
    pbToken++;
    setLegendLive(null);
    setAuditionPreset(null);
    updatePlayUI(false);
    setMeterLevel(0);
    if (sess && sess.onEnd) sess.onEnd();
    drawStatic();
  }
  function stopPlayback(silent) {
    pbToken++;
    auditionToken++;
    clearAuditionHighlight();
    if (pb) {
      var sess = pb; pb = null;
      for (var i = 0; i < sess.sources.length; i++) {
        try { sess.sources[i].onended = null; sess.sources[i].stop(); sess.sources[i].disconnect(); } catch (e) {}
      }
    }
    setLegendLive(null);
    setMeterLevel(0);
    updatePlayUI(false);
    if (!silent) drawStatic();
  }
  function playWet() {
    if (!state.out) { rerender({ play: true }); return; }
    startSession([{ mode: 'wet', channels: state.out.channels, dur: state.out.duration, sr: 44100, out: state.out }], { kind: 'wet' });
  }
  function playDry() {
    if (!state.source) return;
    startSession([{ mode: 'dry', channels: [state.source.buffer], dur: state.source.dur, sr: 44100 }], { kind: 'dry' });
  }
  function playCurrentAB() { if (!state.source) return; if (state.ab === 'dry') playDry(); else playWet(); }
  async function playCompare() {
    if (!state.source) return;
    if (!actx) getCtx();
    if (!state.out) await rerender();
    if (!state.out) return;
    var out = state.out;
    startSession([
      { mode: 'dry', channels: [state.source.buffer], dur: state.source.dur, sr: 44100 },
      { mode: 'wet', channels: out.channels, dur: out.duration, sr: 44100, out: out }
    ], { kind: 'compare', gap: 0.40 });
  }
  async function auditionAll() {
    if (!state.source) return;
    if (pb && pb.kind === 'all') { stopPlayback(); return; }
    stopPlayback(true);
    var my = ++auditionToken;
    setLed('render'); setBusy(true);
    try {
      var items = [];
      for (var i = 0; i < A.PRESETS.length; i++) {
        var p = A.PRESETS[i];
        var out = await A.render({ data: state.source.buffer, sampleRate: 44100, preset: p.id, size: state.size, weight: state.weight, grit: state.grit, space: state.space, variant: null, reverse: state.reverse });
        if (my !== auditionToken) { setBusy(false); setLed('ready'); return; }
        items.push({ mode: 'wet', channels: out.channels, dur: out.duration, preset: p.id, out: out });
      }
      if (my !== auditionToken) { setBusy(false); setLed('ready'); return; }
      setBusy(false); setLed('ready');
      startSession(items, { kind: 'all', gap: 0.28, sweepFull: true });
    } catch (e) {
      setBusy(false); setLed('ready'); toast('전체 듣기 실패');
    }
  }

  /* ============================================================ render pipeline */
  function currentParams() {
    return {
      preset: state.preset, size: state.size, weight: state.weight, grit: state.grit, space: state.space,
      variant: state.variant ? Object.assign({}, state.variant) : null, reverse: !!state.reverse
    };
  }
  async function rerender(opts) {
    opts = opts || {};
    if (!state.source) return;
    var token = ++renderToken;
    setLed('render');
    try {
      var p = currentParams();
      var out = await A.render(Object.assign({ data: state.source.buffer, sampleRate: 44100 }, p));
      if (token !== renderToken) return;
      state.out = out;
      buildWaveCache();
      buildSpecCache();
      updateReadout();
      btnPlay.disabled = false;
      setLed('ready');
      if (opts.play) {
        if (pb) stopPlayback(true);
        if (state.ab === 'dry') {
          startSession([{ mode: 'dry', channels: [state.source.buffer], dur: state.source.dur, sr: 44100 }], { kind: 'dry' });
        } else {
          startSession([{ mode: 'wet', channels: out.channels, dur: out.duration, sr: 44100, out: out }], { kind: 'wet' });
        }
      } else {
        drawStatic();
      }
    } catch (err) {
      if (token === renderToken) setLed('ready');
    }
  }
  function scheduleRender(delay) {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(function () { rerender(); }, delay == null ? 45 : delay);
  }
  function clearVariant() { if (state.variant) { state.variant = null; updateReadout(); } }

  /* ============================================================ actions */
  async function selectPreset(id) {
    getCtx();
    state.preset = id;
    state.variant = null;
    state.ab = 'wet';
    updatePresetUI(); updateAB(); updateReadout();
    await rerender({ play: true });
  }
  async function selectSample(i) {
    getCtx();
    var s = A.STARTERS[i];
    stopPlayback(true);
    setSource({ kind: 'sample', sampleId: i, buffer: s.data.slice(), label: s.label });
    state.ab = 'wet';
    updateAB();
    await rerender({ play: true });
  }
  async function pressKey(st) {
    getCtx();
    state.size = st;
    clearVariant();
    updateKnobUI(KNOBS[0]);
    updatePitchUI();
    state.ab = 'wet';
    updateAB();
    await rerender({ play: true });
  }
  async function toggleReverse() {
    getCtx();
    state.reverse = !state.reverse;
    updateReverseUI();
    updateReadout();
    await rerender({ play: true });
  }
  async function makeVariation() {
    if (!state.source) return;
    getCtx();
    var v = {
      pitch: Math.round((Math.random() * 2 - 1) * 1.6 * 10) / 10,
      grit: Math.round((Math.random() * 2 - 1) * 14),
      space: Math.round((Math.random() * 2 - 1) * 12),
      seed: randSeed()
    };
    if (v.pitch === 0 && v.grit === 0 && v.space === 0) v.grit = 6;
    state.variant = v;
    state.ab = 'wet';
    updateAB();
    updateReadout();
    toast('변주 · ' + signed(v.pitch.toFixed(1)) + ' st · 거칠기 ' + signed(v.grit) + ' · 공간 ' + signed(v.space));
    await rerender({ play: true });
  }
  function setView(v) {
    state.view = v === 'spec' ? 'spec' : 'wave';
    $$('#btnView .vp').forEach(function (el) { el.classList.toggle('is-on', el.dataset.view === state.view); });
    oled.dataset.view = state.view;
    if (!pb) drawStatic();
  }
  function setAB(v, play) {
    state.ab = v;
    updateAB();
    if (play) {
      getCtx();
      if (state.ab === 'wet' && !state.out) rerender({ play: true });
      else playCurrentAB();
    }
  }

  /* ============================================================ downloads + bank */
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { try { a.remove(); } catch (e) {} URL.revokeObjectURL(url); }, 4000);
  }
  function persistBank() {
    var rows = state.bank.filter(function (e) { return e.kind === 'sample' && e.sampleId != null; }).slice(0, 16).map(function (e) {
      return { id: e.id, preset: e.preset, size: e.size, weight: e.weight, grit: e.grit, space: e.space, variant: e.variant, reverse: e.reverse, kind: e.kind, sampleId: e.sampleId, label: e.label, dur: e.dur, ts: e.ts };
    });
    lsSet(LS_BANK, JSON.stringify(rows));
  }
  function restoreBank() {
    try {
      var raw = lsGet(LS_BANK); if (!raw) return;
      var rows = JSON.parse(raw); if (!Array.isArray(rows)) return;
      rows.forEach(function (r) {
        if (!r || r.kind !== 'sample' || r.sampleId == null || !A.STARTERS[r.sampleId]) return;
        state.bank.push(Object.assign({}, r, { buffer: null }));
        if (r.id > state.bankSeq) state.bankSeq = r.id;
      });
      state.bank.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    } catch (e) {}
  }
  function addToBank(out) {
    var entry = {
      id: ++state.bankSeq, preset: state.preset, size: state.size, weight: state.weight, grit: state.grit, space: state.space,
      variant: state.variant ? Object.assign({}, state.variant) : null, reverse: state.reverse,
      kind: state.source.kind, sampleId: state.source.sampleId == null ? null : state.source.sampleId,
      label: state.source.label, dur: out.duration, ts: Date.now(),
      buffer: state.source.kind === 'sample' ? null : state.source.buffer
    };
    state.bank.unshift(entry);
    if (state.bank.length > 24) state.bank.length = 24;
    updateBankUI(); persistBank();
    return entry;
  }
  function bankEntryBuffer(e) {
    if (e.kind === 'sample' && e.sampleId != null) { var s = A.STARTERS[e.sampleId]; return s ? s.data.slice() : null; }
    return e.buffer || null;
  }
  function renderEntry(e) {
    var buf = bankEntryBuffer(e);
    if (!buf) return Promise.resolve(null);
    return A.render({ data: buf, sampleRate: 44100, preset: e.preset, size: e.size, weight: e.weight, grit: e.grit, space: e.space, variant: e.variant || null, reverse: !!e.reverse });
  }
  function updateBankUI() { bankCount.textContent = String(state.bank.length); renderBankList(); }
  function renderBankList() {
    if (!state.bank.length) {
      bankList.innerHTML = '<div class="bank-empty">아직 비어 있어요.<br>WAV 저장을 누르면 여기에 쌓여요.</div>';
      return;
    }
    bankList.innerHTML = '';
    state.bank.forEach(function (e, idx) {
      var row = document.createElement('div'); row.className = 'bank-row'; row.dataset.idx = String(idx);
      var p = A.PRESETS.find(function (x) { return x.id === e.preset; }) || { ko: e.preset, en: '' };
      var params = signed(e.size) + 'st · ' + e.weight + ' · ' + e.grit + ' · ' + e.space + ' · ' + e.dur.toFixed(2) + 's';
      row.innerHTML =
        '<span class="bank-idx">' + pad2(state.bank.length - idx) + '</span>' +
        '<div class="bank-main" role="button" tabindex="0">' +
          '<div class="bank-name">' + p.ko + ' <em>' + p.en + '</em>' + (e.reverse ? '<span class="bank-rev">REV</span>' : '') + '</div>' +
          '<div class="bank-params">' + params + '</div>' +
        '</div>' +
        '<button class="bank-btn play" type="button" data-act="play" aria-label="미리 듣기">▶</button>' +
        '<button class="bank-btn" type="button" data-act="wav">WAV</button>';
      bankList.appendChild(row);
    });
  }
  function openBank() { renderBankList(); bankSheet.hidden = false; backdrop.hidden = false; }
  function closeBank() { bankSheet.hidden = true; backdrop.hidden = true; }
  async function loadEntry(entry, buf) {
    closeBank();
    getCtx();
    stopPlayback(true);
    state.preset = entry.preset;
    state.size = entry.size; state.weight = entry.weight; state.grit = entry.grit; state.space = entry.space;
    state.variant = entry.variant ? Object.assign({}, entry.variant) : null;
    state.reverse = !!entry.reverse;
    state.ab = 'wet';
    if (entry.kind === 'sample') setSource({ kind: 'sample', sampleId: entry.sampleId, buffer: buf, label: entry.label });
    else setSource({ kind: entry.kind, sampleId: null, buffer: buf, label: entry.label });
    updatePresetUI(); KNOBS.forEach(updateKnobUI); updatePitchUI(); updateReverseUI(); updateAB(); updateReadout();
    await rerender({ play: true });
  }
  async function exportWav() {
    if (!state.out || busy) return;
    getCtx();
    var bytes = A.encodeWav(state.out.channels, 44100);
    var name = 'foley-' + state.preset + '-' + stamp() + '-' + nextSeq() + '.wav';
    downloadBlob(new Blob([bytes], { type: 'audio/wav' }), name);
    addToBank(state.out);
    toast('WAV 저장 · ' + name);
  }
  async function exportPack() {
    if (!state.source || busy) return;
    getCtx();
    setBusy(true); setLed('render');
    try {
      var p = currentParams();
      var defs = [
        { tag: 'A', variant: { pitch: -1.4, grit: 10, space: 8, seed: randSeed() } },
        { tag: 'B', variant: { pitch: 0, grit: 0, space: 0, seed: randSeed() } },
        { tag: 'C', variant: { pitch: 1.6, grit: -8, space: -10, seed: randSeed() } }
      ];
      var files = [];
      for (var i = 0; i < defs.length; i++) {
        var out = await A.render({ data: state.source.buffer, sampleRate: 44100, preset: p.preset, size: p.size, weight: p.weight, grit: p.grit, space: p.space, variant: defs[i].variant, reverse: p.reverse });
        files.push({ name: 'foley-' + p.preset + '-' + stamp() + '-' + defs[i].tag + '.wav', data: A.encodeWav(out.channels, 44100) });
      }
      var zip = Z.createZip(files);
      var zname = 'foley-' + p.preset + '-' + stamp() + '-pack.zip';
      downloadBlob(new Blob([zip], { type: 'application/zip' }), zname);
      if (state.out) addToBank(state.out);
      toast('3종 팩 저장 · WAV 3개 · ' + zname);
    } catch (e) { toast('3종 팩 실패'); }
    setBusy(false); setLed('ready');
  }

  /* ============================================================ mic recorder */
  async function toggleRec() {
    if (rec) { stopRec(false); return; }
    await startRec();
  }
  function releaseStream(stream) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
  function cleanupRec(r) {
    try { if (r.proc) { r.proc.onaudioprocess = null; r.proc.disconnect(); } } catch (e) {}
    try { if (r.mute) r.mute.disconnect(); } catch (e) {}
    try { if (r.analyser) r.analyser.disconnect(); } catch (e) {}
    try { if (r.srcNode) r.srcNode.disconnect(); } catch (e) {}
    releaseStream(r.stream);
  }
  async function startRec() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('마이크를 쓸 수 없는 환경이에요 (HTTPS 필요)'); return; }
    stopPlayback(true);
    // reuse the already-unlocked playback AudioContext (iOS Safari unlocks audio only inside the tap)
    var rctx = getCtx();
    if (!rctx) { toast('오디오를 열 수 없어요'); return; }
    if (rctx.state === 'suspended') { try { await rctx.resume(); } catch (e) {} }
    var stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }, video: false });
    } catch (err) {
      var nm = err && err.name;
      if (nm === 'NotAllowedError' || nm === 'SecurityError') toast('마이크 권한이 거부됐어요 · 브라우저 설정에서 허용해 주세요');
      else if (nm === 'NotFoundError' || nm === 'DevicesNotFoundError') toast('마이크를 찾을 수 없어요');
      else if (nm === 'NotReadableError') toast('마이크가 다른 앱에서 쓰고 있어요');
      else toast('마이크를 열 수 없어요');
      return;
    }
    var srcNode = rctx.createMediaStreamSource(stream);
    var analyser = rctx.createAnalyser(); analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.3;
    srcNode.connect(analyser);
    var r = { stream: stream, rctx: rctx, srcNode: srcNode, analyser: analyser, proc: null, mute: null, chunks: [], t0: performance.now(), timer: 0, raf: 0, recorder: null, recChunks: [] };
    if (typeof rctx.createScriptProcessor === 'function') {
      var proc = rctx.createScriptProcessor(2048, 1, 1);
      var mute = rctx.createGain(); mute.gain.value = 0;
      proc.onaudioprocess = function (ev) { if (rec === r) r.chunks.push(new Float32Array(ev.inputBuffer.getChannelData(0))); };
      srcNode.connect(proc); proc.connect(mute); mute.connect(rctx.destination);
      r.proc = proc; r.mute = mute;
    } else if (window.MediaRecorder) {
      try {
        var mr = new MediaRecorder(stream);
        mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) r.recChunks.push(ev.data); };
        mr.onstop = async function () {
          try {
            var blob = new Blob(r.recChunks, { type: mr.mimeType || 'audio/webm' });
            var ab = await blob.arrayBuffer();
            var dec = await getCtx().decodeAudioData(ab);
            var mono = new Float32Array(dec.length);
            for (var c = 0; c < dec.numberOfChannels; c++) { var d = dec.getChannelData(c); for (var i = 0; i < mono.length; i++) mono[i] += d[i] / dec.numberOfChannels; }
            finishMic(mono, dec.sampleRate);
          } catch (e) { toast('녹음 처리 실패'); }
        };
        mr.start();
        r.recorder = mr;
      } catch (e) { toast('녹음을 시작할 수 없어요'); cleanupRec(r); return; }
    } else {
      toast('이 브라우저는 녹음을 지원하지 않아요'); cleanupRec(r); return;
    }
    rec = r;
    updateRecUI(true);
    r.timer = setInterval(recTick, 60);
    r.raf = requestAnimationFrame(recMeter);
  }
  function recTick() {
    if (!rec) return;
    var el = (performance.now() - rec.t0) / 1000;
    btnRecTxt.textContent = '■ ' + el.toFixed(1) + 's';
    if (el >= 4.0) stopRec(true);
  }
  function recMeter() {
    if (!rec) return;
    meterFromAnalyser(rec.analyser);
    rec.raf = requestAnimationFrame(recMeter);
  }
  function stopRec(auto) {
    if (!rec) return;
    var r = rec;
    var el = (performance.now() - r.t0) / 1000;
    if (!auto && el < 0.2) { toast('0.2초 이상 녹음해 주세요'); return; }
    rec = null;
    clearInterval(r.timer); cancelAnimationFrame(r.raf);
    updateRecUI(false);
    setMeterLevel(0);
    var sr = r.rctx.sampleRate, chunks = r.chunks;
    if (r.recorder && r.recorder.state !== 'inactive') r.recorder.stop();
    cleanupRec(r);
    if (!r.recorder) {
      var total = 0, i;
      for (i = 0; i < chunks.length; i++) total += chunks[i].length;
      if (!total) { toast('녹음된 소리가 없어요'); return; }
      var data = new Float32Array(total), off = 0;
      for (i = 0; i < chunks.length; i++) { data.set(chunks[i], off); off += chunks[i].length; }
      finishMic(data, sr);
    }
  }
  async function finishMic(data, sr) {
    setLed('render');
    try {
      var mono = data;
      if (sr !== 44100) mono = await A.resampleTo44100(mono, sr);
      var maxN = Math.floor(4.0 * 44100);
      if (mono.length > maxN) mono = mono.slice(0, maxN);
      var trimmed = A.trimSilence(mono, 44100, { rel: 0.03, pre: 14, post: 90 });
      if (!trimmed) { toast('소리가 너무 작아요 · 마이크 가까이에서 다시'); setLed('ready'); return; }
      stopPlayback(true);
      setSource({ kind: 'mic', sampleId: null, buffer: trimmed, label: '마이크' });
      state.ab = 'wet'; updateAB();
      await rerender({ play: true });
      toast('녹음 완료 · ' + (trimmed.length / 44100).toFixed(2) + 's');
    } catch (e) { toast('녹음 처리 실패'); setLed('ready'); }
  }
  function updateRecUI(on) {
    btnRec.classList.toggle('is-recording', !!on);
    btnRecTxt.textContent = on ? '■ 0.0s' : '녹음';
    recNote.classList.toggle('is-live', !!on);
    recNote.textContent = on ? '녹음 중 · 탭하면 정지' : '0.2–4.0초 · 앞뒤 무음 자동 정리';
  }

  /* ============================================================ file loading */
  async function loadFile(file) {
    if (!file) return;
    setLed('render');
    try {
      var ab = await file.arrayBuffer();
      var ctx = getCtx();
      var dec = await ctx.decodeAudioData(ab);
      var mono, i, c;
      if (dec.numberOfChannels > 1) {
        mono = new Float32Array(dec.length);
        for (c = 0; c < dec.numberOfChannels; c++) { var d = dec.getChannelData(c); for (i = 0; i < dec.length; i++) mono[i] += d[i] / dec.numberOfChannels; }
      } else mono = dec.getChannelData(0).slice();
      if (dec.sampleRate !== 44100) mono = await A.resampleTo44100(mono, dec.sampleRate);
      var capped = false, maxN = 4 * 44100;
      if (mono.length > maxN) { mono = mono.slice(0, maxN); capped = true; }
      if (mono.length < 44100 * 0.03) { toast('파일이 너무 짧아요'); setLed('ready'); return; }
      stopPlayback(true);
      var name = (file.name || '파일').replace(/\.[^.]+$/, '');
      setSource({ kind: 'file', sampleId: null, buffer: mono, label: name.length > 14 ? name.slice(0, 13) + '…' : name });
      state.ab = 'wet'; updateAB();
      await rerender({ play: true });
      if (capped) toast('4초까지만 사용했어요');
      else toast('파일 불러옴 · ' + name);
    } catch (e) { setLed('ready'); toast('이 파일은 불러올 수 없어요'); }
  }

  /* ============================================================ knob interaction */
  function bindKnob(el, k) {
    var drag = null, lastTap = 0;
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      getCtx();
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      var now = performance.now();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, val: state[k.id], changed: false, moved: false, reset: (now - lastTap < 320) };
      lastTap = now;
      el.classList.add('is-drag');
    });
    el.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = drag.y - e.clientY;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      drag.moved = true;
      var range = k.max - k.min, travel = 150;
      var v = drag.val + (dy + dx * 0.5) * range / travel;
      if (setKnobValue(k.id, v)) {
        drag.changed = true;
        clearVariant();
        scheduleRender(45);
      }
    });
    function release(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag; drag = null;
      el.classList.remove('is-drag');
      if (d.reset && !d.moved) {
        if (setKnobValue(k.id, k.def)) {
          clearVariant(); state.ab = 'wet'; updateAB();
          rerender({ play: true });
        }
        return;
      }
      if (d.changed) {
        clearTimeout(renderTimer);
        state.ab = 'wet'; updateAB();
        rerender({ play: true });
      }
    }
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('keydown', function (e) {
      var v = state[k.id], handled = true, big = e.shiftKey ? 5 : 1;
      switch (e.key) {
        case 'ArrowUp': case 'ArrowRight': v += k.step * big; break;
        case 'ArrowDown': case 'ArrowLeft': v -= k.step * big; break;
        case 'PageUp': v += 10; break;
        case 'PageDown': v -= 10; break;
        case 'Home': v = k.min; break;
        case 'End': v = k.max; break;
        case '0': case 'Enter': v = k.def; break;
        default: handled = false;
      }
      if (!handled) return;
      e.preventDefault();
      getCtx();
      if (setKnobValue(k.id, v)) { clearVariant(); state.ab = 'wet'; updateAB(); rerender({ play: true }); }
    });
  }

  /* ============================================================ events */
  function bindEvents() {
    btnPlay.addEventListener('click', function () {
      getCtx();
      if (pb) { stopPlayback(); return; }
      playCurrentAB();
    });
    [btnA, btnB].forEach(function (btn) {
      btn.addEventListener('click', function () { setAB(btn.dataset.ab, true); });
    });
    btnCompare.addEventListener('click', function () {
      getCtx();
      if (pb && pb.kind === 'compare') { stopPlayback(); return; }
      playCompare();
    });
    btnAll.addEventListener('click', function () { getCtx(); auditionAll(); });
    btnRev.addEventListener('click', toggleReverse);
    btnVar.addEventListener('click', makeVariation);
    btnBank.addEventListener('click', openBank);
    btnBankClose.addEventListener('click', closeBank);
    backdrop.addEventListener('click', closeBank);
    btnWav.addEventListener('click', exportWav);
    btnPack.addEventListener('click', exportPack);
    btnRec.addEventListener('click', toggleRec);
    btnFile.addEventListener('click', function () { getCtx(); fileInput.click(); });
    fileInput.addEventListener('change', function () { var f = fileInput.files && fileInput.files[0]; fileInput.value = ''; loadFile(f); });
    btnView.addEventListener('click', function (e) {
      var vp = e.target.closest('.vp');
      setView(vp ? vp.dataset.view : (state.view === 'wave' ? 'spec' : 'wave'));
    });
    scope.addEventListener('click', function () { setView(state.view === 'wave' ? 'spec' : 'wave'); });
    btnPitch0.addEventListener('click', function () { pressKey(0); });

    bankList.addEventListener('click', async function (e) {
      var row = e.target.closest('.bank-row'); if (!row) return;
      var entry = state.bank[+row.dataset.idx]; if (!entry) return;
      var actBtn = e.target.closest('[data-act]');
      if (actBtn) {
        if (actBtn.dataset.act === 'play') {
          getCtx();
          var out = await renderEntry(entry);
          if (out) startSession([{ mode: 'wet', channels: out.channels, dur: out.duration, sr: 44100, out: out }], { kind: 'bank' });
          else toast('원본 소스가 없어요');
        } else if (actBtn.dataset.act === 'wav') {
          var out2 = await renderEntry(entry);
          if (out2) {
            var bytes = A.encodeWav(out2.channels, 44100);
            var name = 'foley-' + entry.preset + '-' + stamp() + '-' + nextSeq() + '.wav';
            downloadBlob(new Blob([bytes], { type: 'audio/wav' }), name);
            toast('WAV 저장 · ' + name);
          } else toast('원본 소스가 없어요');
        }
        return;
      }
      var buf = bankEntryBuffer(entry);
      if (!buf) { toast('원본 소스가 없어요'); return; }
      loadEntry(entry, buf);
    });

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeBank(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopPlayback(); });
    window.addEventListener('orientationchange', function () { setTimeout(resizeCanvas, 120); setTimeout(resizeCanvas, 400); });
    if (window.ResizeObserver) {
      var lastW = 0, lastH = 0;
      new ResizeObserver(function () {
        var r = scopeWrap.getBoundingClientRect();
        if (Math.round(r.width) === lastW && Math.round(r.height) === lastH) return;
        lastW = Math.round(r.width); lastH = Math.round(r.height);
        resizeCanvas();
      }).observe(scopeWrap);
    }
    window.addEventListener('resize', function () { resizeCanvas(); });
  }

  /* ============================================================ PWA */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (!(location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) return;
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }

  /* ============================================================ init */
  async function init() {
    ledState = $('#ledState'); scopeWrap = $('#scopeWrap'); scope = $('#scope'); g2d = scope.getContext('2d');
    oled = $('#oled'); lgIn = $('#lgIn'); lgOut = $('#lgOut'); btnView = $('#btnView');
    roDur = $('#roDur'); roPeak = $('#roPeak'); roSr = $('#roSr'); roMode = $('#roMode');
    srcInfo = $('#srcInfo'); btnRec = $('#btnRec'); btnRecTxt = $('#btnRecTxt'); btnFile = $('#btnFile'); fileInput = $('#fileInput');
    samplesWrap = $('#samples'); meterWrap = $('#meter'); recNote = $('#recNote');
    btnPlay = $('#btnPlay'); btnPlayTxt = $('#btnPlayTxt'); btnCompare = $('#btnCompare'); btnAll = $('#btnAll'); btnA = $('#btnA'); btnB = $('#btnB');
    presetsWrap = $('#presets'); knobWrap = $('#knobs'); btnRev = $('#btnRev'); btnVar = $('#btnVar'); btnBank = $('#btnBank'); bankCount = $('#bankCount');
    pitchInfo = $('#pitchInfo'); btnPitch0 = $('#btnPitch0'); keysWrap = $('#keys'); btnWav = $('#btnWav'); btnPack = $('#btnPack');
    backdrop = $('#backdrop'); bankSheet = $('#bankSheet'); btnBankClose = $('#btnBankClose'); bankList = $('#bankList'); toastEl = $('#toast');

    buildPresets(); buildSamples(); buildKnobs(); buildKeys(); buildMeter();
    bindEvents();
    restoreBank();
    KNOBS.forEach(updateKnobUI);
    updatePresetUI(); updateReverseUI(); updateAB(); updatePitchUI(); updateReadout(); updateBankUI();
    setSource({ kind: 'sample', sampleId: 0, buffer: A.STARTERS[0].data.slice(), label: A.STARTERS[0].label });
    resizeCanvas();
    setLed('ready');
    window.__foley = {
      state: state, rerender: rerender, selectPreset: selectPreset, selectSample: selectSample, pressKey: pressKey,
      toggleReverse: toggleReverse, setView: setView, playCompare: playCompare, playWet: playWet, playDry: playDry,
      auditionAll: auditionAll, exportWav: exportWav, exportPack: exportPack, makeVariation: makeVariation,
      renderEntry: renderEntry, stopPlayback: stopPlayback,
      getPlayback: function () { return pb; }, getCtx: getCtx, A: A, Z: Z
    };
    await rerender();
    document.documentElement.dataset.foleyReady = '1';
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
