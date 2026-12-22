/* JJ:AM DAW — arrange.js : multi-track arrangement timeline, clip move/resize/tap,
   track inspector (M/S/Vol/Pan/Color/reorder), + 트랙 추가 drawer, landscape split pane. */
(function () {
  'use strict';
  const U = window.U;

  const A = {
    root: null, scroll: null, content: null,
    _drag: null, _addOpen: false, _addType: null,
    _delArm: null, _delTimer: null,
    tool: 'select', // 'select' = 탭 선택·드래그 이동·양끝 트림·더블탭 편집 | 'erase' = 클립 탭 즉시 삭제(지우개)
  };
  const el = id => document.getElementById(id);

  function px() { return Store.ui.arrPx || 36; }
  function headerW() { return U.isDesktop() ? 104 : U.isLandscapePhone() ? 84 : 108; }
  function rowH() { return U.isDesktop() ? 56 : U.isLandscapePhone() ? 52 : 62; }
  function isSplit() { return U.isWideSplit(); }
  function rulerH() { return U.isLandscapePhone() ? 32 : 38; }
  function clipSnap() { return (Store.ui.snap && Store.ui.snap > 0) ? Store.ui.snap : 0.25; }
  const ARR_SNAPS = [{ l: '1', v: 4, n: '1마디' }, { l: '1/2', v: 2 }, { l: '1/4', v: 1 }, { l: '1/8', v: 0.5 }, { l: '1/16', v: 0.25 }, { l: '1/32', v: 0.125 }, { l: 'Off', v: 0 }];
  function snapName(label, v) { return +v === 4 ? '1마디' : label; }
  function hexA(hex, a) {
    const h = (hex || '#22d3ee').replace('#', '');
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  }

  A.init = function () {
    A.scroll = el('arrScroll'); A.content = el('arrContent');
    const takeRow = el('arrTakeRow');
    if (takeRow) takeRow.addEventListener('click', e => {
      const b = e.target.closest('[data-take-clip]'); if (!b) return;
      A.activateTake(b.dataset.takeClip);
    });
    el('arrAddBtn').addEventListener('click', () => { A._addOpen = !A._addOpen; A._addType = null; A.renderDrawer(); });
    el('arrAddClipBtn').addEventListener('click', A.addClipToArmed);
    el('arrLoopBtn').addEventListener('click', () => {
      Store.project.loop = !Store.project.loop; Store.touch(true); A.render();
      U.toast(Store.project.loop ? '루프 재생 켜짐' : '루프 재생 꺼짐');
    });
    el('arrZoomOut').addEventListener('click', () => { Store.ui.arrPx = U.clamp(px() - 8, 16, 96); Store.saveUi(); A.render(); });
    el('arrZoomIn').addEventListener('click', () => { Store.ui.arrPx = U.clamp(px() + 8, 16, 96); Store.saveUi(); A.render(); });
    el('arrLibBtn').addEventListener('click', () => { if (window.App) App.openLibrary(); });
    const tools = el('arrToolsRow');
    if (tools) tools.addEventListener('click', e => {
      const sb = e.target.closest('[data-arrsnap]');
      if (sb) {
        Store.ui.snap = +sb.dataset.arrsnap; Store.saveUi();
        A.renderTools(); A.updateGrid();
        if (window.Roll) { try { Roll.renderTools(); } catch (_) {} }
        if (window.Mpc) { try { Mpc.render(); } catch (_) {} }
        U.toast('스냅 ' + snapName(sb.textContent.trim(), sb.dataset.arrsnap) + ' — 편곡 · 피아노 롤 · MPC 공통');
        return;
      }
      const tb = e.target.closest('[data-arrtool]');
      if (tb) {
        const op = tb.dataset.arrtool;
        if (op === 'select' || op === 'erase') { A.setTool(op); return; }
        if (op === 'minipiano') { if (window.MiniPiano) MiniPiano.toggle(); return; }
        A.clipTool(op);
      }
    });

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
    A.closeTrackMenu();
    const p = Store.project;
    const P = px(), hw = headerW(), rh = rowH(), rH = rulerH();
    const beats = p.bars * 4;
    el('arrLoopBtn').classList.toggle('on', !!p.loop);
    el('arrLoopBtn').textContent = '루프 ' + (p.loop ? 'ON' : 'OFF');
    A.renderTools();
    A.renderDrawer();
    const totalW = beats * P;
    const totalH = rH + p.tracks.length * rh;
    const snapNow = Store.ui.snap == null ? 0.25 : Store.ui.snap;
    let html = `<div class="arr-canvas ${P / 8 >= 4 ? 'snap-fine' : ''}" data-snap="${snapNow}" style="width:${hw + totalW + 20}px;height:${Math.max(totalH, 120)}px;--apx:${P}px;--beat-px:${P}px;--bar-px:${4 * P}px;--eighth-px:${P / 2}px;--sixteenth-px:${P / 4}px;--thirtysecond-px:${P / 8}px">`;
    // ruler
    html += `<div class="arr-ruler" style="height:${rH}px;left:${hw}px;width:${totalW}px">`;
    for (let b = 0; b < p.bars; b++) html += `<span class="arr-barnum" style="left:${b * 4 * P}px">${b + 1}</span>`;
    // v6: amber Cycle Loop Region bar along the ruler (thumb-friendly, draggable)
    const lr = p.loopRegion || { enabled: false, startBar: 0, endBar: 1 };
    const cy0 = Math.max(0, Math.min(p.bars - 1, lr.startBar | 0));
    const cy1 = Math.max(cy0, Math.min(p.bars - 1, lr.endBar | 0));
    const cyW = (cy1 - cy0 + 1) * 4 * P;
    html += `<div class="arr-cycle ${lr.enabled ? 'on' : 'off'}" id="arrCycle" data-start-bar="${cy0}" data-end-bar="${cy1}" data-enabled="${lr.enabled ? '1' : '0'}" role="slider" aria-label="구간 루프 마디 ${cy0 + 1}~${cy1 + 1}" aria-valuetext="${cy0 + 1}~${cy1 + 1}마디" style="left:${cy0 * 4 * P}px;width:${Math.max(28, cyW - 2)}px" title="🔁 구간 루프 ${cy0 + 1}~${cy1 + 1}마디 — 탭해서 시작·끝 마디 설정 · 양끝을 끌어 조절 · 가운데를 끌어 이동">` +
      `<span class="cyc-handle l" data-cyc-handle="start" aria-hidden="true">‹</span>` +
      `<span class="cyc-lab" id="arrCycleLab">🔁 ${cy0 + 1}–${cy1 + 1}</span>` +
      `<span class="cyc-handle r" data-cyc-handle="end" aria-hidden="true">›</span>` +
      `</div>`;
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
        <div class="arr-lane" style="left:${hw}px;width:${totalW}px"></div>
      </div>`;
      // clips are positioned absolutely relative to canvas
      for (const c of t.clips) {
        // v5 live recording: a brand-new take clip is represented by the growing red live clip overlay
        if (Transport.recording && Transport.recNewClip && c.id === Transport.recClipId) continue;
        const durB = Store.clipDurBeats(c);
        const w = Math.max(10, durB * P - 2);
        const selC = Store.ui.selectedClipId === c.id;
        const label = Store.clipName(t, c);
        html += `<div class="clip ${selC ? 'sel' : ''} ${c.mute ? 'mute' : ''}" data-clip="${c.id}" data-track="${t.id}"
            style="left:${hw + c.start * P}px;top:${rH + ti * rh + 6}px;width:${w}px;height:${rh - 12}px;--tc:${t.color};border-color:${t.color}">
            <canvas class="clip-cv"></canvas>
            <div class="clip-label"><b>${U.esc(label)}</b><span>${c.type === 'audio' ? U.fmtTime(durB * 60 / p.bpm) : (Math.round(durB / 4 * 10) / 10) + '마디'}${c.reverse ? ' ↺' : ''}</span></div>
            ${c.type === 'audio' ? '<div class="clip-resize l" title="왼쪽 끝 트림"></div>' : ''}<div class="clip-resize r" title="오른쪽 끝 트림"></div>
          </div>`;
      }
    });
    html += `<div class="arr-ph" id="arrPh" style="left:0;height:${Math.max(totalH, 120)}px"></div>`;
    // v5 live recording overlay — grows with the playhead and shows live notes/hits
    if (Transport.recording && Transport.recClipId) {
      const rf = Store.findClip(Transport.recClipId);
      if (rf) {
        const ti = p.tracks.indexOf(rf.track);
        const sb = Math.max(0, Transport.recStartBeat || 0);
        const now = Math.max(sb, Transport.current());
        const eb = Math.max(sb + 0.5, now + 0.35);
        html += `<div class="clip rec-live" id="arrRecLive" data-track="${rf.track.id}"
            style="left:${hw + sb * P}px;top:${rH + Math.max(0, ti) * rh + 6}px;width:${Math.max(16, (eb - sb) * P)}px;height:${rh - 12}px;--tc:${rf.track.color};border-color:${rf.track.color}">
            <canvas class="clip-cv"></canvas>
            <div class="clip-label"><b>● 녹음 중</b><span id="arrRecLiveInfo"></span></div>
          </div>`;
      }
    }
    html += '</div>';
    A.content.innerHTML = html;
    A.content.style.width = (hw + totalW + 20) + 'px';
    A.content.style.height = Math.max(totalH, 120) + 'px';
    A.redrawClips();
    A.setPlayhead(Transport.current());
    if (Transport.recording) { try { A.onRecFrame(Transport.current()); } catch (_) {} }
    A.renderBottom();
    A.renderRight();
    A.renderTakeRow();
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
    if (!isSplit() || Store.ui.subview !== 'arrange') { right.hidden = true; return; }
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
      // fade-in / fade-out slopes drawn over the waveform
      const durSec = Store.clipDurBeats(clip) * 60 / Store.project.bpm;
      if (durSec > 0.01) {
        const fi = U.clamp(clip.fadeIn || 0, 0, durSec / 2), fo = U.clamp(clip.fadeOut || 0, 0, durSec / 2);
        if (fi > 0.001) {
          const fx = (fi / durSec) * w;
          ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(fx, 0); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 1.6 * dpr; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(fx, 0); ctx.stroke();
        }
        if (fo > 0.001) {
          const fx = (fo / durSec) * w;
          ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w - fx, 0); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 1.6 * dpr; ctx.beginPath(); ctx.moveTo(w - fx, 0); ctx.lineTo(w, h); ctx.stroke();
        }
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

  /* ---------- v5: 2-row compact toolbar — Row1 스냅 / Row2 선택·지우개 도구 + 클립 액션(편집·분할·복제·🔇·삭제) ---------- */
  A.renderTools = function () {
    const host = el('arrToolsRow'); if (!host) return;
    const snap = Store.ui.snap == null ? 0.25 : Store.ui.snap;
    const f = Store.ui.selectedClipId ? Store.findClip(Store.ui.selectedClipId) : null;
    const isAudio = !!(f && f.clip.type === 'audio');
    const canSplit = !!f;
    const muted = !!(f && f.clip.mute);
    const erasing = A.tool === 'erase';
    const mpOpen = !!(window.MiniPiano && MiniPiano.isOpen());
    host.classList.toggle('erasing', erasing);
    host.innerHTML =
      `<div class="atr-group atr-snaprow">` +
        `<span class="atr-lab">스냅</span>` +
        ARR_SNAPS.map(s => `<button class="chip sm ${snap === s.v ? 'on' : ''}" data-arrsnap="${s.v}" style="--c:var(--accent)" title="스냅 그리드 ${s.n || s.l}${s.v ? ' (' + s.v + '박)' : ''} — 편곡 · 피아노 롤 · MPC 공통">${s.l}</button>`).join('') +
      `</div>` +
      `<div class="atr-group atr-actrow">` +
        `<span class="atr-mode" role="group" aria-label="편곡 도구">` +
          `<button class="arr-mode-btn ${!erasing ? 'on' : ''}" data-arrtool="select" aria-pressed="${!erasing}" title="선택 도구 — 클립 탭 선택 · 드래그 이동 · 양끝 트림 · 더블탭 편집">선택</button>` +
          `<button class="arr-mode-btn erase ${erasing ? 'on' : ''}" data-arrtool="erase" aria-pressed="${erasing}" title="지우개 도구 — 클립을 탭하면 바로 삭제 (↩ 되돌리기 가능)">지우개</button>` +
        `</span>` +
        `<span class="atr-sep"></span>` +
        `<button class="arr-tool primary" data-arrtool="edit" ${f ? '' : 'disabled'} title="선택 클립 편집 — ${isAudio ? '마이크 보이스·페이드' : '피아노 롤'} (클립 더블탭)">✎ 편집</button>` +
        `<button class="arr-tool" data-arrtool="split" ${canSplit ? '' : 'disabled'} title="재생선 위치에서 선택 클립 분할 — MIDI · 오디오 모두 비파괴 분할">✂ 분할</button>` +
        `<button class="arr-tool" data-arrtool="dup" ${f ? '' : 'disabled'} title="선택 클립 복제 (Ctrl/Cmd+D)">⧉ 복제</button>` +
        `<button class="arr-tool mute ${muted ? 'on' : ''}" data-arrtool="mute" ${f ? '' : 'disabled'} aria-label="${muted ? '음소거 해제' : '음소거'}" aria-pressed="${muted}" title="${muted ? '이 클립 음소거 해제' : '이 클립만 음소거'}">${muted ? '🔊' : '🔇'}</button>` +
        `<button class="arr-tool danger" data-arrtool="del" ${f ? '' : 'disabled'} title="선택 클립만 삭제 (Delete)">🗑 삭제</button>` +
        `<button class="arr-tool mp-toggle ${mpOpen ? 'on' : ''}" data-arrtool="minipiano" aria-pressed="${mpOpen}" title="미니 건반 — 편곡 타임라인 아래에서 바로 연주·녹음">🎹 건반</button>` +
      `</div>`;
    A._applyToolCursor();
    A.updateGrid();
  };

  /** Switch between the normal select tool and the eraser tool. */
  A.setTool = function (tool) {
    A.tool = tool === 'erase' ? 'erase' : 'select';
    A._lastTap = null;
    A._drag = null;
    A.renderTools();
    if (A.tool === 'erase') U.toast('🧽 지우개 도구 — 클립을 탭하면 바로 삭제 (↩ 되돌리기 가능)', 'info');
    else U.toast('🖱 선택 도구 — 탭 선택 · 드래그 이동 · 양끝 트림 · 더블탭 편집', 'info');
  };

  A._applyToolCursor = function () {
    const on = A.tool === 'erase';
    if (A.content) A.content.classList.toggle('erasing', on);
    const host = el('arrToolsRow'); if (host) host.classList.toggle('erasing', on);
  };

  /** Eraser tool: delete ONLY this clip immediately (Undo restores it). */
  A.eraseClip = function (track, clip) {
    if (!clip) return;
    A._lastTap = null;
    Store.deleteClip(clip.id); // marks Undo.mark() before mutating + clears selection
    if (window.Roll) { try { Roll.refreshIfMounted(); } catch (_) {} }
    A.render();
    U.toast('🗑 클립 삭제 (↩ 되돌리기 가능)', 'info');
  };

  /** Timeline grid follows Store.ui.snap instantly (1/4 · 1/8 · 1/16 · 1/32 · Off). */
  A.updateGrid = function () {
    const cv = A.content && A.content.querySelector('.arr-canvas'); if (!cv) return;
    const P = px(), snap = Store.ui.snap == null ? 0.25 : Store.ui.snap;
    cv.dataset.snap = String(snap);
    cv.style.setProperty('--beat-px', P + 'px');
    cv.style.setProperty('--bar-px', (4 * P) + 'px');
    cv.style.setProperty('--eighth-px', (P / 2) + 'px');
    cv.style.setProperty('--sixteenth-px', (P / 4) + 'px');
    cv.style.setProperty('--thirtysecond-px', (P / 8) + 'px');
    cv.classList.toggle('snap-fine', P / 8 >= 4); // 1/32 lines only when zoomed in enough (≥4px)
  };

  A.clipTool = function (op) {
    const f = Store.ui.selectedClipId ? Store.findClip(Store.ui.selectedClipId) : null;
    if (!f) { U.toast('먼저 타임라인에서 클립을 선택하세요'); return; }
    const { track, clip } = f;
    if (op === 'edit') { A.openClipEditor(clip.id); return; }
    if (op === 'mute') {
      if (window.Undo) Undo.mark();
      clip.mute = !clip.mute; Store.touch(); A.render();
      U.toast(clip.mute ? '🔇 클립 음소거' : '🔊 클립 음소거 해제');
      return;
    }
    if (op === 'split') {
      const ph = Transport.current();
      const step = (Store.ui.snap && Store.ui.snap > 0) ? Store.ui.snap : 0.25;
      const durB = Store.clipDurBeats(clip);
      const endB = clip.start + durB;
      let at = (ph > clip.start + 0.1 && ph < endB - 0.1) ? ph : clip.start + durB / 2;
      at = Math.round(at / step) * step;
      if (at <= clip.start + 0.05 || at >= endB - 0.05) at = clip.start + durB / 2;
      const r = Store.splitClip(clip.id, at);
      if (r) {
        Store.ui.selectedClipId = r.id;
        A.render();
        if (window.Roll) { try { Roll.refreshIfMounted(); } catch (_) {} }
        if (window.Mixer) { try { Mixer.render(); } catch (_) {} }
        U.toast('✂ ' + (clip.type === 'audio' ? '오디오 클립' : '클립') + '을 ' + at.toFixed(2) + '박에서 분할했어요');
      } else U.toast('클립 안쪽에 재생선을 두고 분할해 주세요');
    } else if (op === 'dup') {
      const c = Store.duplicateClip(clip.id);
      if (c) {
        Store.ui.selectedClipId = c.id; Store.ui.lastRollClipId = c.id;
        A.render();
        if (window.Roll) { try { Roll.setClip(c.id); Roll.refreshIfMounted(); } catch (_) {} }
        U.toast('⧉ 클립 복제 · ' + c.start.toFixed(1) + '박');
      }
    } else if (op === 'del') {
      const nm = Store.clipName(track, clip);
      Store.deleteClip(clip.id);
      if (Store.ui.selectedClipId === clip.id) Store.ui.selectedClipId = null;
      A.render();
      if (window.Roll) { try { Roll.refreshIfMounted(); } catch (_) {} }
      U.toast('🗑 클립 삭제 · ' + nm + ' (↩ 되돌리기 가능)');
    }
  };

  /** Open the clip editor — Mic (audio clip) or Piano Roll (MIDI clip). Called by ✎ 편집 or a double-tap. */
  A.openClipEditor = function (clipId) {
    const f = Store.findClip(clipId || Store.ui.selectedClipId);
    if (!f) return;
    Store.ui.selectedClipId = f.clip.id; Store.ui.armedTrackId = f.track.id;
    if (f.clip.type === 'audio') {
      Store.ui.micClipId = f.clip.id; Store.saveUi();
      if (window.App) App.setSub('mic');
      if (window.Mic) Mic.render();
    } else {
      Store.ui.lastRollClipId = f.clip.id; Store.saveUi();
      if (window.App) App.openRoll(f.clip.id);
    }
  };

  /* ---------- events ---------- */
  A._onClick = function (e) {
    const ms = e.target.closest('[data-act]');
    if (ms) {
      const t = Store.track(ms.dataset.track);
      if (!t) return;
      e.stopPropagation();
      if (ms.dataset.act === 'mute') { if (window.Undo) Undo.mark(); t.mute = !t.mute; Store.touch(); A.render(); if (window.Mixer) Mixer.render(); if (window.App) App.updateTransport(); return; }
      if (ms.dataset.act === 'solo') { if (window.Undo) Undo.mark(); t.solo = !t.solo; Store.touch(); A.render(); if (window.Mixer) Mixer.render(); if (window.App) App.updateTransport(); return; }
      if (ms.dataset.act === 'sel') {
        // v5: ⋯ = 트랙 액션 메뉴(이름 변경·복제·빈 클립·순서·삭제) — 트랙 선택 + 팝오버 열기/닫기
        const wasOpen = !!(A._tmenu && A._tmenu.tid === t.id);
        const rect = ms.getBoundingClientRect();
        A.selectTrack(t.id);
        if (wasOpen) A.closeTrackMenu(); else A.openTrackMenu(t.id, rect);
        return;
      }
    }
  };

  /* ---------- v5: track ⋯ action popover ---------- */
  A.closeTrackMenu = function () {
    const cur = A._tmenu;
    if (!cur) return;
    A._tmenu = null;
    if (cur.el && cur.el.parentNode) cur.el.parentNode.removeChild(cur.el);
    try { document.removeEventListener('pointerdown', cur.onDoc, true); } catch (_) {}
    try { window.removeEventListener('keydown', cur.onKey, true); } catch (_) {}
    try { window.removeEventListener('resize', cur.onResize); } catch (_) {}
  };

  A.openTrackMenu = function (trackId, anchorRect) {
    const t = Store.track(trackId); if (!t) return;
    A.closeTrackMenu();
    const idx = Store.project.tracks.indexOf(t);
    const total = Store.project.tracks.length;
    const menu = document.createElement('div');
    menu.id = 'arrTrackMenu';
    menu.className = 'arr-tmenu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', U.esc(t.name || '트랙') + ' 트랙 메뉴');
    menu.innerHTML =
      `<div class="arr-tmenu-head"><i style="background:${t.color}"></i><b>${U.esc(t.name)}</b></div>` +
      `<button class="arr-tmenu-item" role="menuitem" data-tmenu="rename">✎ 이름 바꾸기</button>` +
      `<button class="arr-tmenu-item" role="menuitem" data-tmenu="dup">⧉ 트랙 복제</button>` +
      `<button class="arr-tmenu-item" role="menuitem" data-tmenu="addclip">＋ 빈 클립 추가</button>` +
      `<div class="arr-tmenu-sep"></div>` +
      `<button class="arr-tmenu-item" role="menuitem" data-tmenu="up" ${idx <= 0 ? 'disabled' : ''}>↑ 위로</button>` +
      `<button class="arr-tmenu-item" role="menuitem" data-tmenu="down" ${idx >= total - 1 ? 'disabled' : ''}>↓ 아래로</button>` +
      `<div class="arr-tmenu-sep"></div>` +
      `<button class="arr-tmenu-item danger" role="menuitem" data-tmenu="del">🗑 트랙 삭제</button>`;
    document.body.appendChild(menu);
    // anchor near the ⋯ button, clamped inside the viewport
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    const vw = window.innerWidth, vh = window.innerHeight;
    const a = anchorRect || { left: 40, right: 84, top: 200, bottom: 228 };
    let left = Math.min(vw - mw - 8, Math.max(8, a.left - 8));
    let top = a.bottom + 6;
    if (top + mh > vh - 8) top = Math.max(8, a.top - mh - 6);
    menu.style.left = Math.round(left) + 'px';
    menu.style.top = Math.round(top) + 'px';

    menu.addEventListener('click', ev => {
      ev.stopPropagation();
      const b = ev.target.closest('[data-tmenu]'); if (!b || b.disabled) return;
      A._trackMenuAct(b.dataset.tmenu, trackId, b);
    });

    const onDoc = ev => {
      if (menu.contains(ev.target)) return;
      // any track ⋯ button is handled by the normal click handler (toggles/switches the menu)
      if (ev.target && ev.target.closest && ev.target.closest('[data-act="sel"]')) return;
      A.closeTrackMenu();
    };
    const onKey = ev => { if (ev.key === 'Escape') A.closeTrackMenu(); };
    const onResize = () => A.closeTrackMenu();
    document.addEventListener('pointerdown', onDoc, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
    A._tmenu = { tid: trackId, el: menu, onDoc, onKey, onResize };
  };

  A._trackMenuAct = function (act, trackId, btn) {
    const t = Store.track(trackId); if (!t) { A.closeTrackMenu(); return; }
    if (act === 'rename') {
      A.closeTrackMenu();
      const host = isSplit() ? el('arrInspector') : el('arrBottom');
      const inp = host && host.querySelector('.insp-name');
      if (inp) {
        try { inp.scrollIntoView({ block: 'nearest' }); } catch (_) {}
        setTimeout(() => { try { inp.focus(); inp.select(); } catch (_) {} }, 30);
        U.toast('✎ 트랙 이름을 입력하세요');
      } else U.toast('아래 트랙 설정에서 이름을 바꿀 수 있어요');
      return;
    }
    if (act === 'dup') { A.duplicateTrack(t); A.closeTrackMenu(); return; }
    if (act === 'addclip') {
      A.closeTrackMenu();
      Store.ui.armedTrackId = t.id; A.render(); A.addClipToArmed();
      return;
    }
    if (act === 'up' || act === 'down') {
      const moved = Store.moveTrack(t.id, act === 'up' ? -1 : 1);
      if (moved) {
        Store.ui.armedTrackId = t.id; A.render();
        if (window.Mixer) Mixer.render();
        U.toast(act === 'up' ? '↑ 트랙을 위로 옮겼어요' : '↓ 트랙을 아래로 옮겼어요');
      }
      A.closeTrackMenu();
      return;
    }
    if (act === 'del') {
      if (btn.dataset.arm === '1') {
        Store.removeTrack(t.id); // Undo.mark() 내부
        A.closeTrackMenu(); A.render();
        if (window.Mixer) Mixer.render();
        U.toast('🗑 트랙 삭제 (↩ 되돌리기 가능)');
      } else {
        btn.dataset.arm = '1';
        btn.classList.add('arm');
        btn.textContent = '정말 삭제? (한 번 더 탭)';
      }
    }
  };

  A.duplicateTrack = function (t) {
    if (!t) return null;
    const p = Store.project, i = p.tracks.indexOf(t);
    if (i < 0) return null;
    if (window.Undo) Undo.mark();
    const copy = JSON.parse(JSON.stringify(t));
    copy.id = U.uid('t');
    copy.name = ((t.name || '트랙') + ' 복사').slice(0, 24);
    copy.clips = (copy.clips || []).map(c => {
      c.id = U.uid('c');
      if (Array.isArray(c.notes)) c.notes.forEach(n => { n.id = U.uid('n'); });
      return c;
    });
    p.tracks.splice(i + 1, 0, copy);
    Store.ui.armedTrackId = copy.id;
    Store.ui.selectedClipId = null;
    if (copy.type === 'drum') Store.ui.mpcDrumId = copy.id;
    Store.touch();
    A.render();
    if (window.Mixer) Mixer.render();
    U.toast('⧉ 트랙 복제 · ' + copy.name + ' (↩ 되돌리기 가능)');
    return copy;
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
    // v6: cycle loop region bar on the ruler (checked before ruler scrub)
    if (tgt.closest('.arr-cycle')) { e.preventDefault(); A._startCycle(e); return; }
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
      // v5 지우개 도구: 탭한 클립 하나만 즉시 삭제 (MIDI · 오디오 공통, ↩ 되돌리기 가능)
      if (A.tool === 'erase') { A.eraseClip(f.track, f.clip); return; }
      const rzEl = tgt.closest('.clip-resize');
      const resize = !!rzEl;
      const side = rzEl && rzEl.classList.contains('l') ? 'left' : 'right';
      const ad = f.clip.type === 'audio' ? Store.audioCache.get(f.clip.audioId) : null;
      A._drag = {
        clip: f.clip, track: f.track, el: clipEl, mode: resize ? 'resize' : 'move', resizeSide: side,
        startX: e.clientX, startY: e.clientY, origStart: f.clip.start, origLen: Store.clipDurBeats(f.clip),
        origIn: f.clip.type === 'audio' ? (f.clip.inPoint || 0) : 0,
        origOut: f.clip.type === 'audio' ? (f.clip.outPoint == null ? (ad ? ad.duration : 1) : f.clip.outPoint) : 0,
        bufDur: ad ? ad.duration : 1, moved: false, pointerId: e.pointerId
      };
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
    } else if (d.clip.type === 'audio') {
      // generous left/right waveform edge trim (live preview while dragging)
      const bd = 60 / Store.project.bpm, rate = Store.clipPitchRate(d.clip);
      if (d.resizeSide === 'left') {
        const origEnd = d.origStart + d.origLen;
        let ns = Math.round((d.origStart + dxBeats) / sn) * sn;
        let newIn = d.origIn + (ns - d.origStart) * bd * rate;
        if (newIn < 0) { newIn = 0; ns = Math.round((d.origStart - d.origIn / (bd * rate)) / sn) * sn; }
        const maxStart = origEnd - Math.max(sn, 0.05 / (bd * rate));
        if (ns > maxStart) { ns = origEnd - sn; newIn = Math.min(d.origOut - 0.05, d.origIn + (ns - d.origStart) * bd * rate); }
        d.newStart = ns; d.newIn = Math.max(0, newIn);
        d.newLen = Math.max(0.05, (d.origOut - d.newIn) / rate / bd);
        d.el.style.left = (headerW() + ns * P) + 'px';
        d.el.style.width = Math.max(10, d.newLen * P - 2) + 'px';
      } else {
        let nl = Math.max(sn, Math.round((d.origLen + dxBeats) / sn) * sn);
        const naturalMax = Math.max(0, (d.bufDur - d.origIn) / rate / bd);
        const maxLen = Math.min(128, Math.floor(naturalMax / sn) * sn >= sn ? Math.floor(naturalMax / sn) * sn : naturalMax);
        nl = Math.min(nl, maxLen);
        d.newLen = nl;
        d.el.style.width = Math.max(10, nl * P - 2) + 'px';
      }
    } else {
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
    const changed = d.mode === 'move'
      ? (d.newStart != null && Math.abs(d.newStart - d.origStart) > 1e-6)
      : (d.newLen != null && Math.abs(d.newLen - d.origLen) > 1e-6);
    if (d.moved && changed) {
      if (window.Undo) Undo.mark();
      if (d.mode === 'move' && d.newStart != null) {
        d.clip.start = d.newStart;
        const end = d.clip.start + Store.clipDurBeats(d.clip);
        Store.expandBarsTo(end);
        d.track.clips.sort((a, b) => a.start - b.start);
        Store.touch();
      } else if (d.mode === 'resize') {
        if (d.clip.type === 'audio') {
          const bd = 60 / Store.project.bpm, rate = Store.clipPitchRate(d.clip);
          if (d.resizeSide === 'left') {
            d.clip.start = Math.max(0, d.newStart);
            d.clip.inPoint = U.clamp(d.newIn, 0, Math.max(0, (d.origOut) - 0.05));
          } else if (d.newLen != null) {
            d.clip.outPoint = U.clamp(d.origIn + d.newLen * bd * rate, (d.clip.inPoint || 0) + 0.05, Math.max((d.clip.inPoint || 0) + 0.06, d.bufDur));
          }
          // keep fades inside half the (new) clip length
          const outSec = Math.max(0.02, ((d.clip.outPoint - (d.clip.inPoint || 0)) / rate));
          if ((d.clip.fadeIn || 0) > outSec / 2) d.clip.fadeIn = Math.round(outSec / 2 * 100) / 100;
          if ((d.clip.fadeOut || 0) > outSec / 2) d.clip.fadeOut = Math.round(outSec / 2 * 100) / 100;
        } else if (d.newLen != null) d.clip.length = d.newLen;
        Store.touch();
      }
      A.render();
      if (window.Roll) Roll.refreshIfMounted();
      if (window.Mic && Store.ui.subview === 'mic') Mic.render();
    } else {
      // single tap = SELECT the clip + show its action bar (편집 · 분할 · 복제 · 음소거 · 삭제)
      // double tap (same clip within 500ms) = open its editor (Mic for audio · Piano Roll for MIDI)
      if (d.moved) A.render();
      const now = performance.now();
      const dbl = A._lastTap && A._lastTap.id === d.clip.id && (now - A._lastTap.t) < 500;
      A._lastTap = { id: d.clip.id, t: now };
      Store.ui.selectedClipId = d.clip.id;
      Store.ui.lastRollClipId = d.clip.id;
      Store.ui.armedTrackId = d.track.id;
      if (d.track.type === 'drum') Store.ui.mpcDrumId = d.track.id;
      if (d.clip.type === 'audio') Store.ui.micClipId = d.clip.id;
      Store.saveUi();
      if (dbl) { A._lastTap = null; A.openClipEditor(d.clip.id); return; }
      A.render();
      U.toast((d.clip.type === 'audio' ? '🎙 ' : '🎹 ') + Store.clipName(d.track, d.clip) + ' 선택 — ✎ 편집 · 양끝 핸들로 트림 · 더블탭으로 열기', 'info');
    }
  };

  /* ---------- v6: Cycle Loop Region (마디 구간 반복) on the ruler ---------- */
  A._startCycle = function (e) {
    const cy = el('arrCycle'); if (!cy) return;
    const p = Store.project;
    const hEl = e.target.closest('[data-cyc-handle]');
    const kind = hEl ? (hEl.dataset.cycHandle === 'start' ? 'l' : 'r') : 'move';
    const P = px(), barPx = 4 * P, maxBar = p.bars - 1;
    const s0 = +cy.dataset.startBar || 0, e0 = +cy.dataset.endBar || 0;
    const startX = e.clientX;
    const wasOpen = !!A._cycPop;
    A.closeCyclePop();
    let moved = false, ns = s0, ne = e0;
    const move = ev => {
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) < 6) return;
      if (!moved) { moved = true; if (window.Undo) Undo.mark(); }
      const d = Math.round(dx / barPx);
      if (kind === 'move') { const span = e0 - s0; ns = U.clamp(s0 + d, 0, maxBar - span); ne = ns + span; }
      else if (kind === 'l') { ns = U.clamp(s0 + d, 0, e0); ne = e0; }
      else { ns = s0; ne = U.clamp(e0 + d, s0, maxBar); }
      p.loopRegion = { enabled: true, startBar: ns, endBar: ne };
      cy.style.left = (ns * barPx) + 'px';
      cy.style.width = Math.max(28, (ne - ns + 1) * barPx - 2) + 'px';
      cy.dataset.startBar = ns; cy.dataset.endBar = ne; cy.dataset.enabled = '1';
      cy.classList.add('on'); cy.classList.remove('off');
      const lab = el('arrCycleLab'); if (lab) lab.textContent = '🔁 ' + (ns + 1) + '–' + (ne + 1);
      Store.touch();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (moved) {
        A.render();
        U.toast('🔁 구간 루프 ' + (ns + 1) + '~' + (ne + 1) + '마디 — 루프 ON일 때 이 구간만 반복해요');
      } else if (!wasOpen) {
        A.openCyclePop();
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  A.openCyclePop = function () {
    A.closeCyclePop();
    const pop = document.createElement('div');
    pop.id = 'arrCyclePop'; pop.className = 'cyc-pop';
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', '구간 루프 설정');
    document.body.appendChild(pop);
    A._cycPop = pop;
    A.renderCyclePop();
    pop.addEventListener('click', ev => { ev.stopPropagation(); const b = ev.target.closest('[data-cyc]'); if (b && !b.disabled) A.cycleAct(b.dataset.cyc); });
    setTimeout(() => {
      if (!A._cycPop) return;
      A._cycDoc = ev => {
        if (pop.contains(ev.target)) return;
        if (ev.target && ev.target.closest && ev.target.closest('.arr-cycle')) return;
        A.closeCyclePop();
      };
      document.addEventListener('pointerdown', A._cycDoc, true);
    }, 0);
  };
  A.closeCyclePop = function () {
    if (A._cycDoc) { try { document.removeEventListener('pointerdown', A._cycDoc, true); } catch (_) {} A._cycDoc = null; }
    if (A._cycPop && A._cycPop.parentNode) A._cycPop.parentNode.removeChild(A._cycPop);
    A._cycPop = null;
  };
  A.renderCyclePop = function () {
    const pop = A._cycPop; if (!pop) return;
    const p = Store.project, lr = p.loopRegion || Store.defaultLoopRegion();
    const s = lr.startBar | 0, e = lr.endBar | 0, bars = p.bars;
    pop.innerHTML = `<div class="cyc-pop-head"><b>🔁 구간 루프 (Cycle)</b><button class="icon-btn sm" data-cyc="close" aria-label="닫기">✕</button></div>
      <div class="cyc-pop-row"><span class="cyc-lbl">시작 마디</span>
        <button class="cyc-step" data-cyc="startDec" ${s <= 0 ? 'disabled' : ''} aria-label="시작 마디 줄이기">−</button>
        <b class="cyc-val" id="cycStartVal">${s + 1}</b>
        <button class="cyc-step" data-cyc="startInc" ${s >= e ? 'disabled' : ''} aria-label="시작 마디 늘리기">+</button></div>
      <div class="cyc-pop-row"><span class="cyc-lbl">끝 마디</span>
        <button class="cyc-step" data-cyc="endDec" ${e <= s ? 'disabled' : ''} aria-label="끝 마디 줄이기">−</button>
        <b class="cyc-val" id="cycEndVal">${e + 1}</b>
        <button class="cyc-step" data-cyc="endInc" ${e >= bars - 1 ? 'disabled' : ''} aria-label="끝 마디 늘리기">+</button></div>
      <div class="cyc-pop-row"><button class="toggle-chip cyc-toggle ${lr.enabled ? 'on' : ''}" data-cyc="toggle">${lr.enabled ? '구간 루프 ON' : '구간 루프 OFF'}</button>
        <button class="btn-ghost sm" data-cyc="all" style="flex:0 0 auto">전체 1~${bars}</button></div>
      <div class="cyc-pop-hint">지금 <b>${s + 1}~${e + 1}마디</b> · 상단 루프 ON일 때 이 구간만 반복돼요. 눈금 위 노란 막대를 양끝으로 끌어 조절할 수도 있어요.</div>`;
    const cy = el('arrCycle');
    if (cy) {
      const r = cy.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
      const pw = pop.offsetWidth, ph = pop.offsetHeight;
      pop.style.left = Math.round(Math.min(vw - pw - 8, Math.max(8, r.left))) + 'px';
      let top = r.bottom + 6; if (top + ph > vh - 8) top = Math.max(8, r.top - ph - 6);
      pop.style.top = Math.round(top) + 'px';
    }
  };
  A.cycleAct = function (act) {
    const p = Store.project, lr = p.loopRegion || Store.defaultLoopRegion();
    const s = lr.startBar | 0, e = lr.endBar | 0, maxBar = p.bars - 1;
    if (act === 'close') { A.closeCyclePop(); return; }
    if (act === 'toggle') {
      Store.setLoopRegion({ enabled: !lr.enabled });
      const on = p.loopRegion.enabled, s2 = p.loopRegion.startBar + 1, e2 = p.loopRegion.endBar + 1;
      A.render(); A.renderCyclePop();
      U.toast(on ? ('🔁 구간 루프 ON · ' + s2 + '~' + e2 + '마디 반복' + (p.loop ? '' : ' (상단 루프 버튼도 켜 주세요)')) : '구간 루프 OFF — 전체 곡 반복');
      return;
    }
    if (act === 'all') { Store.setLoopRegion({ startBar: 0, endBar: maxBar, enabled: true }); A.render(); A.renderCyclePop(); U.toast('🔁 구간 루프 ON · 전체 1~' + p.bars + '마디'); return; }
    if (act === 'startDec') Store.setLoopRegion({ startBar: s - 1 });
    else if (act === 'startInc') Store.setLoopRegion({ startBar: Math.min(e, s + 1) });
    else if (act === 'endDec') Store.setLoopRegion({ endBar: Math.max(s, e - 1) });
    else if (act === 'endInc') Store.setLoopRegion({ endBar: Math.min(maxBar, e + 1) });
    A.render(); A.renderCyclePop();
  };

  /* ---------- v6: Take switcher (Takes loop recording) ---------- */
  A.activeTakeTrack = function () {
    const f = Store.ui.selectedClipId ? Store.findClip(Store.ui.selectedClipId) : null;
    return f ? f.track : (Store.armed() || null);
  };
  A.renderTakeRow = function () {
    const host = el('arrTakeRow'); if (!host) return;
    const t = A.activeTakeTrack();
    const takes = t ? (t.clips || []).filter(c => c.take != null).sort((a, b) => a.take - b.take) : [];
    if (!t || !takes.length) { host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false;
    host.innerHTML = `<span class="take-lab">테이크</span>` + takes.map(c =>
      `<button class="take-chip ${!c.mute ? 'on' : ''}" data-take-clip="${c.id}" data-take-n="${c.take}" aria-pressed="${!c.mute}" title="탭해서 이 테이크만 활성화 (나머지는 음소거)">Take ${c.take}${c.mute ? ' 🔇' : ' ●'}</button>`).join('') +
      `<span class="take-hint">탭 = 이 테이크만 재생</span>`;
  };
  A.activateTake = function (clipId) {
    const f = Store.findClip(clipId); if (!f || f.clip.take == null) return;
    if (window.Undo) Undo.mark();
    const track = f.track;
    for (const c of track.clips || []) if (c.take != null) c.mute = (c.id !== clipId);
    Store.touch();
    Store.saveUi();
    A.render();
    if (window.Mic && Store.ui.subview === 'mic') { try { Mic.render(); } catch (_) {} }
    U.toast('🎙 Take ' + f.clip.take + ' 활성 — 나머지 테이크는 음소거');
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

  /* ---------- v5: live recording overlay in Arrange (growing red clip + live notes/hits + gentle auto-scroll) ---------- */
  A.onRecFrame = function (beat) {
    if (!A.content || !window.Transport || !Transport.recording || !Transport.recClipId) return;
    const rf = Store.findClip(Transport.recClipId); if (!rf) return;
    let live = document.getElementById('arrRecLive');
    if (!live) { A.render(); live = document.getElementById('arrRecLive'); if (!live) return; }
    const track = rf.track, clip = rf.clip;
    const P = px(), hw = headerW(), rH = rulerH(), rh = rowH();
    const ti = Math.max(0, Store.project.tracks.indexOf(track));
    const sb = Math.max(0, Transport.recStartBeat || 0);
    const now = Math.max(sb, beat == null ? Transport.current() : beat);
    const eb = Math.max(sb + 0.5, now + 0.35);
    live.style.left = (hw + sb * P) + 'px';
    live.style.top = (rH + ti * rh + 6) + 'px';
    live.style.width = Math.max(16, (eb - sb) * P) + 'px';
    live.style.height = (rh - 12) + 'px';
    const info = document.getElementById('arrRecLiveInfo');
    if (info) {
      const heldN = Transport._held ? Array.from(Transport._held.keys()).filter(k => k.indexOf(track.id + '|') === 0).length : 0;
      info.textContent = Math.max(0, now - sb).toFixed(1) + '박 · ' + ((Transport.recCount || 0) + heldN) + '음';
    }
    const cv = live.querySelector('.clip-cv');
    if (cv) drawRecLiveCanvas(cv, track, clip, sb, eb, now);
    // v6: keep the live-rec clip label visible — never hidden behind the sticky track header
    const lab = live.querySelector('.clip-label');
    const sc0 = A.scroll;
    if (lab && sc0) {
      const liveLeft = hw + sb * P;
      const visLeft = sc0.scrollLeft + hw; // content-x of the sticky header's right edge
      lab.style.left = Math.max(6, Math.round(visLeft - liveLeft + 8)) + 'px';
    }
    // gentle follow-scroll so the moving playhead (and recording row) always stays in view
    const sc = A.scroll;
    if (sc && sc.clientWidth) {
      const x = hw + now * P;
      const rel = x - sc.scrollLeft;
      if (rel > sc.clientWidth - 64 || rel < 18) {
        const target = Math.max(0, x - sc.clientWidth * 0.34);
        sc.scrollLeft += (target - sc.scrollLeft) * 0.24;
      }
      const rowTop = rH + ti * rh, rowBot = rowTop + rh;
      if (rowTop < sc.scrollTop) sc.scrollTop = Math.max(0, rowTop - 4);
      else if (rowBot > sc.scrollTop + sc.clientHeight) sc.scrollTop = Math.min(rowBot - sc.clientHeight + 6, rowBot - 24);
    }
  };

  function drawRecLiveCanvas(cv, track, clip, sb, eb, now) {
    const { ctx, w, h, dpr } = U.fitCanvas(cv);
    ctx.clearRect(0, 0, w, h);
    const span = Math.max(0.25, eb - sb);
    const notes = [];
    for (const n of clip.notes || []) {
      const abs = clip.start + (n.start || 0);
      if (abs + (n.dur || 0.25) < sb - 0.01) continue; // belongs to the pre-existing part of the clip
      notes.push({ pitch: n.pitch, start: Math.max(0, abs - sb), dur: n.dur == null ? 0.25 : n.dur, vel: n.vel, live: false });
    }
    if (window.Transport && Transport._held) {
      for (const [key, hdef] of Transport._held.entries()) {
        if (key.indexOf(track.id + '|') !== 0) continue;
        const pitch = +key.split('|')[1];
        const abs = Math.max(0, hdef.beat);
        notes.push({ pitch, start: Math.max(0, abs - sb), dur: Math.max(0.05, now - abs), vel: hdef.vel, live: true });
      }
    }
    if (!notes.length) return;
    let lo, hi;
    if (track.type === 'drum') { lo = 36; hi = 51; }
    else { lo = 96; hi = 0; for (const n of notes) { if (n.pitch < lo) lo = n.pitch; if (n.pitch > hi) hi = n.pitch; } lo -= 1; hi += 1; if (hi - lo < 8) { const m = (hi + lo) / 2; lo = m - 4; hi = m + 4; } }
    const rows = Math.min(18, hi - lo + 1);
    const padL = 4 * dpr, top = 14 * dpr;
    const cw = (w - padL * 2) / span;
    const chh = Math.max(2.5 * dpr, (h - top - 3 * dpr) / rows);
    const nsp = hi - lo + 1;
    for (const n of notes) {
      const x = padL + n.start * cw;
      const y = top + ((hi - n.pitch) / nsp) * rows * chh;
      const col = track.type === 'drum' ? Engine.padColor(track, U.clamp(n.pitch - 36, 0, 15)) : track.color;
      ctx.globalAlpha = n.live ? 1 : 0.55 + 0.45 * (n.vel == null ? 0.8 : n.vel);
      ctx.fillStyle = col;
      if (n.live) { ctx.shadowColor = col; ctx.shadowBlur = 8 * dpr; }
      const nw = Math.max(3 * dpr, n.dur * cw - 1 * dpr);
      const nh = Math.max(2.4 * dpr, chh - 1.4 * dpr);
      ctx.beginPath();
      const rad = Math.min(2.5 * dpr, nh / 2, nw / 2);
      if (ctx.roundRect) ctx.roundRect(x, Math.min(y, h - nh - dpr), nw, nh, rad); else ctx.rect(x, Math.min(y, h - nh - dpr), nw, nh);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }

  A.setPlayhead = function (beat) {
    const ph = document.getElementById('arrPh');
    if (!ph) return;
    const P = px(), hw = headerW();
    const x = hw + beat * P;
    ph.style.transform = `translateX(${x}px)`;
    // follow scroll (during recording onRecFrame does the gentle follow-scroll)
    const sc = A.scroll;
    if (sc && Transport.playing && !Transport.recording && Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') {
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
        else if (act === 'fx') { if (window.App) App.openTrackFx(t.id, 'arrange'); }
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
        <button class="btn-ghost sm insp-fxbtn" data-i="fx" title="이 트랙 INSERT FX 열기 — 닫으면 바로 편곡으로 돌아와요">🎛 FX</button>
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
