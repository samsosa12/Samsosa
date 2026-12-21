/* JJ:AM DAW — arrange.js : multi-track arrangement timeline, clip move/resize/tap,
   track inspector (M/S/Vol/Pan/Color/reorder), + 트랙 추가 drawer, landscape split pane. */
(function () {
  'use strict';
  const U = window.U;

  const A = {
    root: null, scroll: null, content: null,
    _drag: null, _addOpen: false, _addType: null,
    _delArm: null, _delTimer: null,
  };
  const el = id => document.getElementById(id);

  function px() { return Store.ui.arrPx || 36; }
  function headerW() { return U.isDesktop() ? 104 : U.isLandscapePhone() ? 84 : 108; }
  function rowH() { return U.isDesktop() ? 56 : U.isLandscapePhone() ? 52 : 62; }
  function isSplit() { return U.isWideSplit(); }
  function rulerH() { return 22; }
  function clipSnap() { return (Store.ui.snap && Store.ui.snap > 0) ? Store.ui.snap : 0.25; }
  function hexA(hex, a) {
    const h = (hex || '#22d3ee').replace('#', '');
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  }

  A.init = function () {
    A.scroll = el('arrScroll'); A.content = el('arrContent');
    el('arrAddBtn').addEventListener('click', () => { A._addOpen = !A._addOpen; A._addType = null; A.renderDrawer(); });
    el('arrAddClipBtn').addEventListener('click', A.addClipToArmed);
    el('arrLoopBtn').addEventListener('click', () => {
      Store.project.loop = !Store.project.loop; Store.touch(true); A.render();
      U.toast(Store.project.loop ? '루프 재생 켜짐' : '루프 재생 꺼짐');
    });
    el('arrZoomOut').addEventListener('click', () => { Store.ui.arrPx = U.clamp(px() - 8, 16, 96); Store.saveUi(); A.render(); });
    el('arrZoomIn').addEventListener('click', () => { Store.ui.arrPx = U.clamp(px() + 8, 16, 96); Store.saveUi(); A.render(); });
    el('arrLibBtn').addEventListener('click', () => { if (window.App) App.openLibrary(); });

    el('addDrawer').addEventListener('click', e => {
      const card = e.target.closest('[data-add]');
      if (card) { A._addType = card.dataset.add; A.renderDrawer(); return; }
      const kit = e.target.closest('[data-addkit]');
      if (kit) { const k = kit.dataset.addkit; const t = Store.addTrack('drum', { kit: k, name: Engine.kitName(k) + ' 드럼' }); Store.ui.mpcDrumId = t.id; A.closeDrawer(); U.toast(`${Engine.kitName(k)} 드럼 트랙 추가`); A.render(); return; }
      const pre = e.target.closest('[data-addpreset]');
      if (pre) { const p = pre.dataset.addpreset; const t = Store.addTrack('synth', { preset: p }); A.closeDrawer(); U.toast(`${Engine.presetName(p)} 트랙 추가`); A.render(); return; }
      const audio = e.target.closest('[data-addaudio]');
      if (audio) { Store.ensureVocalTrack(); A.closeDrawer(); U.toast('마이크 보컬 트랙 준비 완료'); if (window.App) App.setSub('mic'); return; }
      if (e.target.closest('[data-addclose]')) { A.closeDrawer(); return; }
    });

    // delegated events on timeline content
    A.content.addEventListener('pointerdown', A._onDown);
    A.content.addEventListener('click', A._onClick);
    A._bindInspector(el('arrBottom'));
    A._bindInspector(el('arrInspector'));
  };

  A.closeDrawer = function () { A._addOpen = false; A._addType = null; A.renderDrawer(); if (window.App && App.updateAddBtn) App.updateAddBtn(); };

  A.show = function () { A.render(); };

  A.renderDrawer = function () {
    const d = el('addDrawer');
    d.hidden = !A._addOpen;
    el('arrAddBtn').classList.toggle('open', A._addOpen);
    if (!A._addOpen) { d.innerHTML = ''; return; }
    let html = `<div class="adddrawer-head"><b>트랙 추가</b><button class="icon-btn sm" data-addclose title="닫기">✕</button></div>
      <div class="add-cards">
        <button class="add-card ${A._addType === 'drum' ? 'sel' : ''}" data-add="drum">${U.icon('drums', 22)}<b>드럼 킷 트랙</b><span>16패드 MPC · 스텝 시퀀서</span></button>
        <button class="add-card ${A._addType === 'synth' ? 'sel' : ''}" data-add="synth">${U.icon('piano', 22)}<b>악기/신스 트랙</b><span>피아노 · 로즈 · 패드 · 베이스</span></button>
        <button class="add-card" data-add="audio">${U.icon('mic', 22)}<b>마이크 보컬 트랙</b><span>4박 카운트인 · 트림 · FX</span></button>
      </div>`;
    if (A._addType === 'drum') {
      html += `<div class="add-sub"><span class="add-sub-label">킷을 고르면 바로 만들어져요</span><div class="chiprow">` +
        Engine.kitList().map(k => `<button class="chip" data-addkit="${k.id}" style="--c:${k.color}"><i class="dot"></i>${U.esc(k.name)}</button>`).join('') + `</div></div>`;
    } else if (A._addType === 'synth') {
      html += `<div class="add-sub"><span class="add-sub-label">악기를 고르면 바로 만들어져요</span><div class="chiprow">` +
        Engine.presetList().map(p => `<button class="chip" data-addpreset="${p.id}" style="--c:${p.color}"><i class="dot"></i>${U.esc(p.name)}</button>`).join('') + `</div></div>`;
    } else if (A._addType === 'audio') {
      html += `<div class="add-sub"><span class="add-sub-label">마이크 트랙을 만들고 녹음 화면으로 이동해요</span><button class="btn-accent" data-addaudio>＋ 마이크 보컬 트랙 만들기</button></div>`;
    }
    d.innerHTML = html;
  };

  A.addClipToArmed = function () {
    let t = Store.armed();
    if (!t) t = Store.project.tracks.find(x => x.type !== 'audio');
    if (!t) { U.toast('먼저 트랙을 추가해 주세요'); return; }
    if (t.type === 'audio') { U.toast('오디오 트랙은 마이크/사운드 라이브러리로 채워요'); return; }
    const from = Math.floor((Transport.current() || 0) / 4) * 4;
    const remain = Store.project.bars * 4 - from;
    const len = Math.max(4, Math.min(16, remain >= 4 ? remain : 4));
    if (from >= Store.project.bars * 4) { U.toast('재생선이 프로젝트 끝이에요 — 마디 수를 늘려 주세요'); return; }
    const clip = Store.addClip(t, from, len, { name: t.type === 'drum' ? '비트' : '' });
    Store.ui.selectedClipId = clip.id;
    Store.ui.armedTrackId = t.id;
    if (window.App) { if (isSplit()) { Roll.setClip(clip.id); A.render(); } else App.openRoll(clip.id); }
  };

  /* ---------- render ---------- */
  A.render = function () {
    if (!el('arrContent')) return;
    const p = Store.project;
    const P = px(), hw = headerW(), rh = rowH(), rH = rulerH();
    const beats = p.bars * 4;
    el('arrLoopBtn').classList.toggle('on', !!p.loop);
    el('arrLoopBtn').textContent = '루프 ' + (p.loop ? 'ON' : 'OFF');
    A.renderDrawer();
    const totalW = beats * P;
    const totalH = rH + p.tracks.length * rh;
    let html = `<div class="arr-canvas" style="width:${hw + totalW + 20}px;height:${Math.max(totalH, 120)}px;--apx:${P}px">`;
    // ruler
    html += `<div class="arr-ruler" style="height:${rH}px;left:${hw}px;width:${totalW}px">`;
    for (let b = 0; b < p.bars; b++) html += `<span class="arr-barnum" style="left:${b * 4 * P}px">${b + 1}</span>`;
    html += `</div><div class="arr-corner" style="width:${hw}px;height:${rH}px">마디</div>`;
    // rows
    if (!p.tracks.length) {
      html += `<div class="arr-empty" style="top:${rH + 24}px;left:${hw}px">트랙이 없어요 — <b>＋ 트랙 추가</b>로 드럼·신스·보컬 트랙을 만들어 보세요</div>`;
    }
    p.tracks.forEach((t, ti) => {
      const sel = Store.ui.armedTrackId === t.id;
      const ic = t.type === 'drum' ? 'drums' : t.type === 'audio' ? 'mic' : 'piano';
      html += `<div class="arr-row ${sel ? 'sel' : ''}" data-track="${t.id}" style="top:${rH + ti * rh}px;height:${rh}px">
        <div class="arr-head" style="width:${hw}px">
          <span class="arr-col" style="background:${t.color}"></span>
          <div class="arr-head-main">
            <div class="arr-tname"><span class="arr-ic" style="color:${t.color}">${U.icon(ic, 13)}</span><b>${U.esc(t.name)}</b></div>
            <div class="arr-head-btns">
              <button class="ms m ${t.mute ? 'on' : ''}" data-act="mute" data-track="${t.id}" title="음소거">M</button>
              <button class="ms s ${t.solo ? 'on' : ''}" data-act="solo" data-track="${t.id}" title="솔로">S</button>
              <button class="ms more" data-act="sel" data-track="${t.id}" title="트랙 설정">⋯</button>
            </div>
          </div>
        </div>
        <div class="arr-lane" style="left:${hw}px;width:${totalW}px;background-size:${P}px 100%,${4 * P}px 100%"></div>
      </div>`;
      // clips are positioned absolutely relative to canvas
      for (const c of t.clips) {
        const durB = Store.clipDurBeats(c);
        const w = Math.max(10, durB * P - 2);
        const selC = Store.ui.selectedClipId === c.id;
        const label = Store.clipName(t, c);
        html += `<div class="clip ${selC ? 'sel' : ''} ${c.mute ? 'mute' : ''}" data-clip="${c.id}" data-track="${t.id}"
            style="left:${hw + c.start * P}px;top:${rH + ti * rh + 6}px;width:${w}px;height:${rh - 12}px;--tc:${t.color};border-color:${t.color}">
            <canvas class="clip-cv"></canvas>
            <div class="clip-label"><b>${U.esc(label)}</b><span>${c.type === 'audio' ? U.fmtTime(durB * 60 / p.bpm) : (Math.round(durB / 4 * 10) / 10) + '마디'}${c.reverse ? ' ↺' : ''}</span></div>
            <div class="clip-resize"></div>
          </div>`;
      }
    });
    html += `<div class="arr-ph" id="arrPh" style="left:0;height:${Math.max(totalH, 120)}px"></div>`;
    html += '</div>';
    A.content.innerHTML = html;
    A.content.style.width = (hw + totalW + 20) + 'px';
    A.content.style.height = Math.max(totalH, 120) + 'px';
    A.redrawClips();
    A.setPlayhead(Transport.current());
    A.renderBottom();
    A.renderRight();
    // keep ruler click handler bound (content re-created)
  };

  A.renderBottom = function () {
    const host = el('arrBottom');
    if (!host) return;
    if (isSplit()) { host.innerHTML = ''; host.hidden = true; return; }
    host.hidden = false;
    const t = Store.armed();
    if (!t) { host.innerHTML = `<div class="arr-hint">트랙을 탭하면 볼륨·팬·색상·순서를 바꿀 수 있어요 · 클립을 탭하면 피아노 롤이 열려요</div>`; return; }
    A.buildInspector(host, t, true);
  };

  A.renderRight = function () {
    const right = el('arrRight');
    if (!right) return;
    if (!isSplit()) { right.hidden = true; return; }
    right.hidden = false;
    const head = el('arrRightHead');
    const rollHost = el('arrRollHost'), insp = el('arrInspector');
    const f = Store.ui.selectedClipId ? Store.findClip(Store.ui.selectedClipId) : null;
    if (f && f.clip.type !== 'audio') {
      head.innerHTML = `<span class="rh-label">${U.icon('piano', 14)} 피아노 롤</span><span class="rh-sub">${U.esc(Store.clipName(f.track, f.clip))}</span>`;
      insp.hidden = true;
      rollHost.hidden = false;
      if (window.Roll) { Roll.setClip(f.clip.id); Roll.mountInto(rollHost); }
    } else {
      head.innerHTML = `<span class="rh-label">${U.icon('settings', 14)} 트랙 설정</span>${f ? `<span class="rh-sub">${U.esc(Store.clipName(f.track, f.clip))}</span>` : ''}`;
      rollHost.hidden = true;
      if (window.Roll && Roll.unmount) Roll.unmount();
      insp.hidden = false;
      if (f && f.clip.type === 'audio') {
        insp.innerHTML = `<div class="insp"><div class="insp-row"><b>${U.esc(Store.clipName(f.track, f.clip))}</b><span class="muted">오디오 클립 · ${U.esc(f.track.name)}</span></div>
          <div class="insp-row"><button class="btn-accent" data-audio-edit="${f.clip.id}">마이크/FX 편집</button>
          <button class="btn-ghost" data-audio-rev="${f.clip.id}">${f.clip.reverse ? '반전 해제' : '반전'}</button>
          <button class="btn-ghost danger" data-audio-del="${f.clip.id}">삭제</button></div></div>`;
      } else if (Store.armed()) {
        A.buildInspector(insp, Store.armed(), false);
      } else {
        insp.innerHTML = `<div class="arr-hint">트랙 헤더를 탭하면 여기서 설정을 바꿀 수 있어요.<br>클립을 탭하면 이 자리에 피아노 롤이 열립니다.</div>`;
      }
    }
  };

  A.redrawClips = function () {
    U.$$('.clip', A.content).forEach(elc => {
      const f = Store.findClip(elc.dataset.clip);
      const cv = elc.querySelector('.clip-cv');
      if (f && cv) drawClipCanvas(cv, f.track, f.clip);
    });
  };

  function drawClipCanvas(cv, track, clip) {
    const { ctx, w, h, dpr } = U.fitCanvas(cv);
    ctx.clearRect(0, 0, w, h);
    if (clip.type === 'audio') {
      const data = Store.audioCache.get(clip.audioId);
      if (!data) return;
      const peaks = data.peaks; const n = peaks.length;
      const inP = clip.inPoint || 0, outP = clip.outPoint == null ? data.duration : clip.outPoint;
      const mid = h * 0.58;
      ctx.fillStyle = 'rgba(255,255,255,.72)';
      const bars = Math.max(8, Math.floor(w / (3 * dpr)));
      for (let i = 0; i < bars; i++) {
        let p;
        const t = inP + (i / bars) * (outP - inP);
        if (clip.reverse) p = peaks[U.clamp(n - 1 - Math.floor((t / data.duration) * n), 0, n - 1)];
        else p = peaks[U.clamp(Math.floor((t / data.duration) * n), 0, n - 1)];
        const bh = Math.max(1, p * mid * 0.95);
        ctx.fillRect(i * (w / bars), mid - bh, Math.max(1, w / bars - 1), bh * 2);
      }
      return;
    }
    const notes = clip.notes || [];
    if (!notes.length) return;
    let lo, hi;
    if (track.type === 'drum') { lo = 36; hi = 51; }
    else { lo = 96; hi = 0; for (const n of notes) { if (n.pitch < lo) lo = n.pitch; if (n.pitch > hi) hi = n.pitch; } lo -= 1; hi += 1; if (hi - lo < 8) { const m = (hi + lo) / 2; lo = m - 4; hi = m + 4; } }
    const rows = Math.min(18, hi - lo + 1);
    const padL = 4 * dpr, top = 14 * dpr;
    const cw = (w - padL * 2) / Math.max(0.01, clip.length);
    const chh = Math.max(2.5 * dpr, (h - top - 3 * dpr) / rows);
    const span = hi - lo + 1;
    for (const n of notes) {
      const x = padL + n.start * cw;
      const y = top + ((hi - n.pitch) / span) * rows * chh;
      let col;
      if (track.type === 'drum') col = Engine.padColor(track, U.clamp(n.pitch - 36, 0, 15));
      else col = track.color;
      ctx.globalAlpha = 0.45 + 0.55 * (n.vel == null ? 0.8 : n.vel);
      ctx.fillStyle = col;
      const nw = Math.max(2 * dpr, (n.dur || 0.25) * cw - 1 * dpr);
      const nh = Math.max(2.4 * dpr, chh - 1.4 * dpr);
      ctx.beginPath();
      const rad = Math.min(2.5 * dpr, nh / 2, nw / 2);
      if (ctx.roundRect) ctx.roundRect(x, Math.min(y, h - nh - dpr), nw, nh, rad); else ctx.rect(x, Math.min(y, h - nh - dpr), nw, nh);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- events ---------- */
  A._onClick = function (e) {
    const ms = e.target.closest('[data-act]');
    if (ms) {
      const t = Store.track(ms.dataset.track);
      if (!t) return;
      e.stopPropagation();
      if (ms.dataset.act === 'mute') { if (window.Undo) Undo.mark(); t.mute = !t.mute; Store.touch(); A.render(); if (window.Mixer) Mixer.render(); if (window.App) App.updateTransport(); return; }
      if (ms.dataset.act === 'solo') { if (window.Undo) Undo.mark(); t.solo = !t.solo; Store.touch(); A.render(); if (window.Mixer) Mixer.render(); if (window.App) App.updateTransport(); return; }
      if (ms.dataset.act === 'sel') { A.selectTrack(t.id); return; }
    }
  };

  A.selectTrack = function (id) {
    const t = Store.track(id);
    if (!t) return;
    Store.ui.armedTrackId = id;
    if (t.type === 'drum') Store.ui.mpcDrumId = id;
    Store.ui.selectedClipId = null;
    Store.saveUi();
    A.render();
  };

  A._onDown = function (e) {
    const tgt = e.target;
    // ruler scrub
    if (tgt.closest('.arr-ruler') || tgt.closest('.arr-corner')) { A._startScrub(e); return; }
    const ms = tgt.closest('[data-act]');
    if (ms) return; // handled by click
    const head = tgt.closest('.arr-head');
    if (head) {
      const row = head.closest('.arr-row');
      A.selectTrack(row.dataset.track);
      return;
    }
    const clipEl = tgt.closest('.clip');
    if (clipEl) {
      e.preventDefault();
      const f = Store.findClip(clipEl.dataset.clip);
      if (!f) return;
      const resize = !!tgt.closest('.clip-resize');
      A._drag = { clip: f.clip, track: f.track, el: clipEl, mode: resize ? 'resize' : 'move', startX: e.clientX, startY: e.clientY, origStart: f.clip.start, origLen: Store.clipDurBeats(f.clip), moved: false, pointerId: e.pointerId };
      window.addEventListener('pointermove', A._onDragMove);
      window.addEventListener('pointerup', A._onDragUp, { once: true });
      window.addEventListener('pointercancel', A._onDragUp, { once: true });
      return;
    }
    // empty area: deselect
    if (tgt.closest('.arr-lane') || tgt.closest('.arr-row')) {
      if (Store.ui.selectedClipId || Store.ui.armedTrackId) {
        // click lane empty → deselect clip only (keep track)
        if (Store.ui.selectedClipId) { Store.ui.selectedClipId = null; A.render(); }
      }
    }
  };

  A._onDragMove = function (e) {
    const d = A._drag; if (!d) return;
    const P = px();
    const dxBeats = (e.clientX - d.startX) / P;
    // 7px finger-jitter tolerance: a slightly wobbly tap must still open the clip/roll
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - (d.startY == null ? e.clientY : d.startY)) > 7) d.moved = true;
    if (!d.moved) return;
    const sn = clipSnap();
    if (d.mode === 'move') {
      let ns = U.clamp(Math.round((d.origStart + dxBeats) / sn) * sn, 0, Math.max(0, Store.project.bars * 4 - 0.25));
      d.newStart = ns;
      d.el.style.left = (headerW() + ns * P) + 'px';
    } else {
      if (d.clip.type === 'audio') return;
      let nl = Math.max(sn, Math.round((d.origLen + dxBeats) / sn) * sn);
      nl = Math.min(nl, 128);
      d.newLen = nl;
      d.el.style.width = Math.max(10, nl * P - 2) + 'px';
    }
  };

  A._onDragUp = function (e) {
    window.removeEventListener('pointermove', A._onDragMove);
    const d = A._drag; A._drag = null;
    if (!d) return;
    // even if the pointer moved, a snap-back to the original position counts as a tap
    const changed = d.mode === 'move' ? (d.newStart != null && d.newStart !== d.origStart) : (d.newLen != null && d.newLen !== d.origLen);
    if (d.moved && changed) {
      if (window.Undo) Undo.mark();
      if (d.mode === 'move' && d.newStart != null) {
        d.clip.start = d.newStart;
        const end = d.clip.start + Store.clipDurBeats(d.clip);
        if (end > Store.project.bars * 4 && Store.project.bars < 32) Store.project.bars = Math.min(32, Math.ceil(end / 4) * 4);
        d.track.clips.sort((a, b) => a.start - b.start);
        Store.touch();
      } else if (d.mode === 'resize' && d.newLen != null) {
        if (d.clip.type === 'audio') {
          // adjust outPoint by new length
          const bd = 60 / Store.project.bpm;
          d.clip.outPoint = Math.min(d.clip.outPoint, (d.clip.inPoint || 0) + d.newLen * bd);
        } else d.clip.length = d.newLen;
        Store.touch();
      }
      A.render();
      if (window.Roll) Roll.refreshIfMounted();
    } else {
      // tap (or drag that snapped back to its original spot)
      if (d.moved) A.render();
      Store.ui.selectedClipId = d.clip.id;
      Store.ui.lastRollClipId = d.clip.id;
      Store.ui.armedTrackId = d.track.id;
      if (d.track.type === 'drum') Store.ui.mpcDrumId = d.track.id;
      Store.saveUi();
      if (d.clip.type === 'audio') {
        Store.ui.micClipId = d.clip.id;
        if (window.App) App.setSub('mic');
        if (window.Mic) Mic.render();
      } else if (isSplit()) {
        A.render();
      } else if (window.App) {
        App.openRoll(d.clip.id);
      }
    }
  };

  A._startScrub = function (e) {
    e.preventDefault();
    const P = px(), hw = headerW();
    const scrollEl = A.scroll;
    const rect = () => el('arrContent').getBoundingClientRect();
    const wasPlaying = Transport.playing;
    if (wasPlaying) Transport.pause();
    const beatAt = ev => {
      const r = rect();
      const x = ev.clientX - r.left - hw;
      return U.clamp(Math.round(x / P / (clipSnap() || 0.25)) * (clipSnap() || 0.25), 0, Store.project.bars * 4 - 0.01);
    };
    Transport.playhead = beatAt(e);
    A.setPlayhead(Transport.playhead);
    if (window.App) App.updateTransport();
    const move = ev => { Transport.playhead = beatAt(ev); A.setPlayhead(Transport.playhead); if (window.App) App.updateTransport(); };
    const up = ev => {
      window.removeEventListener('pointermove', move);
      const b = beatAt(ev);
      Transport.playhead = b;
      if (wasPlaying) Transport.play(b);
      if (window.App) App.updateTransport();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    window.addEventListener('pointercancel', up, { once: true });
  };

  A.setPlayhead = function (beat) {
    const ph = document.getElementById('arrPh');
    if (!ph) return;
    const P = px(), hw = headerW();
    const x = hw + beat * P;
    ph.style.transform = `translateX(${x}px)`;
    // follow scroll
    const sc = A.scroll;
    if (sc && Transport.playing && Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') {
      const rel = x - sc.scrollLeft;
      if (rel < 30 || rel > sc.clientWidth - 70) sc.scrollLeft = Math.max(0, x - sc.clientWidth * 0.3);
    }
  };

  /* ---------- inspector ---------- */
  A._bindInspector = function (host) {
    if (!host) return;
    host.addEventListener('input', e => {
      const t = Store.armed(); if (!t) return;
      if (e.target.matches('.insp-name')) { if (window.Undo) Undo.markCoalesced('track-name:' + t.id, 900); t.name = e.target.value.slice(0, 24) || '트랙'; Store.touch(); A.renderTimelineOnly(); if (window.Mixer) Mixer.render(); if (window.Piano) Piano.render(); }
    });
    host.addEventListener('change', e => {
      const t = Store.armed(); if (!t) return;
      if (e.target.matches('.insp-preset')) { if (window.Undo) Undo.mark(); t.preset = e.target.value; t.name = (Engine.PRESETS[t.preset] || {}).short || t.name; Store.touch(); A.render(); if (window.Piano) Piano.render(); }
      if (e.target.matches('.insp-kit')) { if (window.Undo) Undo.mark(); t.kit = e.target.value; Store.touch(); A.render(); }
    });
    host.addEventListener('click', e => {
      const t = Store.armed(); if (!t) return;
      const sw = e.target.closest('[data-color]');
      if (sw) { if (window.Undo) Undo.mark(); t.color = sw.dataset.color; Store.touch(); A.render(); if (window.Mixer) Mixer.render(); return; }
      const b = e.target.closest('[data-i]');
      if (b) {
        const act = b.dataset.i;
        if (act === 'up') { Store.moveTrack(t.id, -1); A.render(); if (window.Mixer) Mixer.render(); }
        else if (act === 'down') { Store.moveTrack(t.id, 1); A.render(); if (window.Mixer) Mixer.render(); }
        else if (act === 'mute') { if (window.Undo) Undo.mark(); t.mute = !t.mute; Store.touch(); A.render(); if (window.Mixer) Mixer.render(); if (window.App) App.updateTransport(); }
        else if (act === 'solo') { if (window.Undo) Undo.mark(); t.solo = !t.solo; Store.touch(); A.render(); if (window.Mixer) Mixer.render(); if (window.App) App.updateTransport(); }
        else if (act === 'del') {
          if (A._delArm === t.id) { clearTimeout(A._delTimer); A._delArm = null; Store.removeTrack(t.id); A.render(); if (window.Mixer) Mixer.render(); U.toast('트랙을 삭제했어요'); }
          else {
            A._delArm = t.id;
            b.textContent = '정말 삭제?';
            clearTimeout(A._delTimer);
            A._delTimer = setTimeout(() => { A._delArm = null; A.render(); }, 2600);
          }
        }
        else if (act === 'addclip') { Store.ui.armedTrackId = t.id; A.addClipToArmed(); }
        else if (act === 'roll') {
          const midiClip = t.clips.find(c => c.type !== 'audio');
          if (midiClip) { Store.ui.selectedClipId = midiClip.id; if (window.App) App.openRoll(midiClip.id); }
          else U.toast('이 트랙에는 편집할 클립이 없어요 — ＋ 빈 클립으로 만드세요');
        }
        else if (act === 'mpc') { Store.ui.mpcDrumId = t.id; Store.ui.armedTrackId = t.id; if (window.App) App.setView('mpc'); }
      }
      const ae = e.target.closest('[data-audio-edit]');
      if (ae) { Store.ui.micClipId = ae.dataset.audioEdit; if (window.App) App.setSub('mic'); if (window.Mic) Mic.render(); }
      const ar = e.target.closest('[data-audio-rev]');
      if (ar) { Store.reverseClip(ar.dataset.audioRev); A.render(); if (window.Mic) Mic.render(); U.toast('클립 반전'); }
      const ad = e.target.closest('[data-audio-del]');
      if (ad) { Store.deleteClip(ad.dataset.audioDel); A.render(); }
    });
  };

  A.buildInspector = function (host, t, compact) {
    const p = Store.project;
    const idx = p.tracks.indexOf(t);
    let typeSel = '';
    if (t.type === 'synth') {
      typeSel = `<label class="insp-lab">악기</label><select class="insp-preset chip-select sm">${Engine.presetList().map(pr => `<option value="${pr.id}" ${t.preset === pr.id ? 'selected' : ''}>${U.esc(pr.name)}</option>`).join('')}</select>`;
    } else if (t.type === 'drum') {
      typeSel = `<label class="insp-lab">킷</label><select class="insp-kit chip-select sm">${Engine.kitList().map(k => `<option value="${k.id}" ${t.kit === k.id ? 'selected' : ''}>${U.esc(k.name)}</option>`).join('')}</select>`;
    } else if (t.type === 'sampler') {
      typeSel = `<span class="insp-badge">◈ 샘플러 — 피아노로 연주</span>`;
    } else {
      typeSel = `<span class="insp-badge">🎙 오디오 트랙</span>`;
    }
    const hasMidi = t.clips.some(c => c.type !== 'audio');
    host.innerHTML = `<div class="insp ${compact ? 'compact' : ''}">
      <div class="insp-row r1">
        <span class="insp-dot" style="background:${t.color}"></span>
        <input class="insp-name" value="${U.esc(t.name)}" maxlength="24" aria-label="트랙 이름">
        <div class="swatches">${Store.COLORS.map(c => `<button class="sw ${t.color === c ? 'on' : ''}" data-color="${c}" style="background:${c}" aria-label="색상 ${c}"></button>`).join('')}</div>
        <div class="insp-acts">
          <button class="icon-btn sm" data-i="up" ${idx <= 0 ? 'disabled' : ''} title="위로">↑</button>
          <button class="icon-btn sm" data-i="down" ${idx >= p.tracks.length - 1 ? 'disabled' : ''} title="아래로">↓</button>
          <button class="btn-ghost sm danger" data-i="del">${A._delArm === t.id ? '정말 삭제?' : '삭제'}</button>
        </div>
      </div>
      <div class="insp-row r2">
        <label class="insp-lab">VOL</label><div class="insp-sl" id="inspVol"></div><b class="insp-val">${U.fmtDb(t.volDb == null ? -4 : t.volDb)}</b>
        <label class="insp-lab">PAN</label><div class="insp-sl" id="inspPan"></div><b class="insp-val" id="inspPanV">${t.pan === 0 ? 'C' : (t.pan < 0 ? 'L' : 'R') + Math.round(Math.abs(t.pan) * 100)}</b>
        <button class="ms m ${t.mute ? 'on' : ''}" data-i="mute">M</button>
        <button class="ms s ${t.solo ? 'on' : ''}" data-i="solo">S</button>
      </div>
      <div class="insp-row r3">
        ${typeSel}
        ${t.type !== 'audio' ? `<button class="btn-ghost sm" data-i="addclip">＋ 빈 클립</button>` : ''}
        ${hasMidi ? `<button class="btn-ghost sm" data-i="roll">피아노 롤</button>` : ''}
        ${t.type === 'drum' ? `<button class="btn-ghost sm" data-i="mpc">MPC에서 열기</button>` : ''}
      </div>
    </div>`;
    // sliders
    const volHost = host.querySelector('#inspVol');
    if (volHost) {
      const sv = U.makeSlider({
        min: -48, max: 12, step: 0.5, value: t.volDb == null ? -4 : t.volDb, label: '트랙 볼륨',
        onInput: v => { t.volDb = v; host.querySelector('.r2 .insp-val').textContent = U.fmtDb(v); Store.touch(); if (window.Mixer) Mixer.updateStripValues(t); },
        onChange: () => { A.renderTimelineOnly(); },
      });
      volHost.replaceWith(sv.el);
    }
    const panHost = host.querySelector('#inspPan');
    if (panHost) {
      const sp = U.makeSlider({
        min: -1, max: 1, step: 0.02, value: t.pan || 0, bipolar: true, label: '트랙 팬',
        onInput: v => { t.pan = v; const e = host.querySelector('#inspPanV'); if (e) e.textContent = v === 0 ? 'C' : (v < 0 ? 'L' : 'R') + Math.round(Math.abs(v) * 100); Store.touch(); if (window.Mixer) Mixer.updateStripValues(t); },
      });
      panHost.replaceWith(sp.el);
    }
  };

  A.renderTimelineOnly = function () {
    const heads = U.$$('.arr-head .arr-tname b', A.content);
    const p = Store.project;
    if (heads.length !== p.tracks.length) { A.render(); return; }
    p.tracks.forEach((t, i) => { if (heads[i] && heads[i].textContent !== t.name) heads[i].textContent = t.name; });
  };

  window.Arrange = A;
})();
