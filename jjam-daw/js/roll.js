/* JJ:AM DAW — roll.js : touch-first Piano Roll (draw/erase/move/resize, pinch & button zoom,
   snap grid, chord stamp, quantize, clip reverse/split/duplicate/mute/delete) */
(function () {
  'use strict';
  const U = window.U;

  const SNAPS = [{ l: '1', v: 4 }, { l: '1/2', v: 2 }, { l: '1/4', v: 1 }, { l: '1/8', v: 0.5 }, { l: '1/16', v: 0.25 }, { l: '1/32', v: 0.125 }, { l: 'Off', v: 0 }];
  const CHORDS = [
    ['M', '메이저', [0, 4, 7]], ['m', '마이너', [0, 3, 7]], ['7', '7', [0, 4, 7, 10]], ['maj7', 'maj7', [0, 4, 7, 11]],
    ['m7', 'm7', [0, 3, 7, 10]], ['9', '9', [0, 4, 7, 10, 14]], ['m9', 'm9', [0, 3, 7, 10, 14]],
    ['sus2', 'sus2', [0, 2, 7]], ['sus4', 'sus4', [0, 5, 7]], ['dim', 'dim', [0, 3, 6]],
  ];
  const RULER_H = 18;

  const R = {
    panel: null, clipId: null, host: null, tool: 'draw', chordOn: false, chordQ: 'maj7',
    selNoteId: null, selSet: new Set(), drag: null, pinch: null, erasePaint: false,
    pointers: new Map(), L: null, RH: 17, _scrollMem: {}, _mounted: false,
    marquee: null, // select-tool drag rectangle { x0, y0, x1, y1, add }
  };
  /** True when the Piano Roll is visible & editing an active clip (standalone tab or arrange split pane). */
  R.isOpen = function () {
    if (!(R.panel && R.panel.isConnected && !R.panel.hidden && R._mounted && R.clipId)) return false;
    if (Store.ui.view !== 'tracks') return false;
    if (R.host && R.host.id === 'arrRollHost') { const r = el('arrRight'); return Store.ui.subview === 'arrange' && !!(r && !r.hidden); }
    return Store.ui.subview === 'roll';
  };
  const el = id => document.getElementById(id);

  function snapStep() { return Store.ui.snap == null ? 0.25 : Store.ui.snap; }
  function ppb() { return Store.ui.ppb || 44; }
  function snapB(b) {
    const s = snapStep();
    if (s > 0) return Math.round(b / s) * s;
    return Math.round(b * 48) / 48;
  }
  function ctxNow() {
    const f = Store.ui.selectedClipId ? Store.findClip(Store.ui.selectedClipId) : (R.clipId ? Store.findClip(R.clipId) : null);
    return f;
  }
  function layoutFor(track) {
    if (track.type === 'drum') return { hi: 51, lo: 36, n: 16, drum: true };
    return { hi: 96, lo: 36, n: 61, drum: false };
  }
  function rowH() { return U.isDesktop() ? 18 : U.isLandscapePhone() ? 15 : 17; }
  function noteColor(track, n) {
    if (track.type === 'drum') return Engine.padColor(track, U.clamp(Math.round(n.pitch) - 36, 0, 15));
    return track.color;
  }
  function rowLabel(track, pitch) {
    if (track.type === 'drum') return Engine.padName(track, U.clamp(pitch - 36, 0, 15));
    return U.noteName(pitch);
  }

  R.init = function () {
    // build panel
    const p = U.el('div', { id: 'rollPanel', class: 'roll-panel' });
    p.innerHTML = `
      <div class="roll-head">
        <button id="rollBack" class="btn-ghost sm">‹ 편곡</button>
        <div class="roll-title"><i class="tdot" id="rollDot"></i><b id="rollTrackName">—</b><span id="rollClipLabel"></span></div>
        <div class="roll-clipops">
          <button class="btn-ghost sm" data-clipop="len" title="클립 4박 늘리기">＋4박</button>
          <button class="btn-ghost sm" data-clipop="dup">복제</button>
          <button class="btn-ghost sm" data-clipop="dupbar" title="마지막 마디를 다음 마디로 복사">바 복제</button>
          <button class="btn-ghost sm" data-clipop="split">분할</button>
          <button class="btn-ghost sm" data-clipop="rev">반전</button>
          <button class="btn-ghost sm" data-clipop="mute">음소거</button>
          <button class="btn-ghost sm" data-clipop="clear" title="이 클립의 모든 노트 지우기">비우기</button>
          <button class="btn-ghost sm danger" data-clipop="del">삭제</button>
        </div>
      </div>
      <div class="roll-tools" id="rollToolsBar">
        <div class="seg sm" id="rollToolSeg"><button data-tool="draw">✏ 그리기</button><button data-tool="select">▭ 선택</button><button data-tool="erase">지우개</button></div>
        <div class="chiprow sm" id="rollSnapChips"></div>
        <div class="zoomrow"><button id="rollZoomOut" class="icon-btn sm" title="축소">−</button><span id="rollZoomLabel">100%</span><button id="rollZoomIn" class="icon-btn sm" title="확대">＋</button></div>
        <div class="zoomrow octrow" title="옥타브 이동 — 선택한 노트, 없으면 클립 전체"><button id="rollOctDn" class="btn-ghost sm" title="−1옥타브 (선택/전체)">−12</button><button id="rollOctUp" class="btn-ghost sm" title="+1옥타브 (선택/전체)">+12</button></div>
        <button id="rollChordBtn" class="toggle-chip sm">코드 스탬프</button>
        <button id="rollQuantBtn" class="toggle-chip sm">양자화</button>
        <button id="rollSelAll" class="chip sm" title="이 클립의 모든 노트 선택 (Ctrl/Cmd+A)">▣ 전체 선택</button>
        <button id="rollMiniPianoBtn" class="toggle-chip sm" aria-pressed="false" title="미니 건반 — 피아노 롤 아래에서 바로 연주·녹음">🎹 건반</button>
      </div>
      <div class="roll-chordrow" id="rollChordRow" hidden></div>
      <div class="roll-main">
        <div class="roll-keys" id="rollKeys"></div>
        <div class="roll-scroll" id="rollScroll">
          <div class="roll-ruler" id="rollRuler"></div>
          <div class="roll-canvas" id="rollCanvas">
            <div class="roll-shades" id="rollShades"></div>
            <div class="roll-grid" id="rollGrid"></div>
            <div class="roll-notes" id="rollNotes"></div>
            <div class="roll-live" id="rollLive"></div>
            <div class="roll-marquee" id="rollMarquee" hidden></div>
            <div class="roll-ph" id="rollPh"></div>
          </div>
        </div>
      </div>
      <div class="roll-notebar" id="rollNoteBar"></div>`;
    document.body.appendChild(p);
    R.panel = p;
    R.panel.hidden = true;
    // events
    el('rollBack').addEventListener('click', () => { if (window.App) App.setSub('arrange'); });
    el('rollToolSeg').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (!b) return; R.tool = b.dataset.tool; R.renderTools(); });
    el('rollSnapChips').addEventListener('click', e => {
      const b = e.target.closest('[data-snap]'); if (!b) return;
      Store.ui.snap = +b.dataset.snap; Store.saveUi(); R.renderTools(); R.renderGrid(); if (window.Mpc) Mpc.render();
      if (window.Arrange) { try { Arrange.renderTools(); Arrange.updateGrid(); } catch (_) {} }
    });
    el('rollZoomOut').addEventListener('click', () => R.zoomBy(-1));
    el('rollZoomIn').addEventListener('click', () => R.zoomBy(1));
    el('rollOctDn').addEventListener('click', () => R.shiftOctave(-12));
    el('rollOctUp').addEventListener('click', () => R.shiftOctave(12));
    el('rollChordBtn').addEventListener('click', () => { R.chordOn = !R.chordOn; R.renderTools(); });
    el('rollMiniPianoBtn').addEventListener('click', () => { if (window.MiniPiano) MiniPiano.toggle(); });
    el('rollQuantBtn').addEventListener('click', R.quantize);
    el('rollSelAll').addEventListener('click', () => R.selectAll());
    el('rollChordRow').addEventListener('click', e => { const b = e.target.closest('[data-cq]'); if (!b) return; R.chordQ = b.dataset.cq; R.renderTools(); });
    R.panel.addEventListener('click', e => {
      const b = e.target.closest('[data-clipop]'); if (b) R.clipOp(b.dataset.clipop);
      const cb = e.target.closest('[data-openclip]'); if (cb) { R.setClip(cb.dataset.openclip); R.render(); }
    });
    el('rollKeys').addEventListener('pointerdown', e => {
      const row = e.target.closest('.rkey'); if (!row) return;
      const f = R.ctx(); if (!f) return;
      const pitch = +row.dataset.pitch;
      Engine.preview(f.track, pitch, .72, .28);
    });
    const cv = el('rollCanvas');
    cv.addEventListener('pointerdown', R._onDown);
    cv.addEventListener('pointermove', R._onMove);
    cv.addEventListener('pointerup', R._onUp);
    cv.addEventListener('pointercancel', R._onUp);
    cv.addEventListener('lostpointercapture', R._onUp);
    el('rollScroll').addEventListener('scroll', () => {
      const ks = el('rollKeys'); if (ks) ks.scrollTop = el('rollScroll').scrollTop;
    });
    el('rollScroll').addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); R.zoomBy(e.deltaY < 0 ? 1 : -1, e.clientX); }
    }, { passive: false });
  };

  R.ctx = ctxNow;

  function hostIsEmbedded() { return R.host && R.host.id === 'arrRollHost'; }

  R.mountInto = function (host) {
    if (!R.panel) return;
    if (R.host && R.host !== host) { /* move */ }
    R.host = host;
    if (R.panel.parentElement !== host) host.appendChild(R.panel);
    R.panel.hidden = false;
    R._mounted = true;
    R.render();
  };
  R.unmount = function () {
    if (!R.panel) return;
    if (R.host && R.host.id === 'arrRollHost') { R.panel.remove(); R._mounted = false; R.host = null; }
  };
  R.hide = function () { if (R.panel) R.panel.hidden = true; };

  R.setClip = function (clipId) {
    R.clipId = clipId;
    R.selNoteId = null; R.selSet = new Set();
    Store.ui.lastRollClipId = clipId;
    Store.ui.selectedClipId = clipId;
    Store.saveUi();
  };

  R.show = function () {
    const ui = Store.ui;
    let cid = ui.selectedClipId || ui.lastRollClipId;
    let f = cid ? Store.findClip(cid) : null;
    if (!f || f.clip.type === 'audio') {
      const first = Store.project.tracks.flatMap(t => t.clips.filter(c => c.type !== 'audio').map(c => ({ t, c })))[0];
      if (first) { cid = first.c.id; f = { track: first.t, clip: first.c }; R.setClip(cid); } else cid = null;
    }
    R.clipId = cid;
    R.mountInto(el('sub-roll'));
  };

  R.refreshIfMounted = function () {
    if (R._mounted && R.panel && R.panel.isConnected && !R.panel.hidden) R.render();
  };

  R.render = function () {
    if (!R.panel) return;
    const f = R.clipId ? Store.findClip(R.clipId) : null;
    R.L = f ? layoutFor(f.track) : null;
    R.RH = rowH();
    R._recSeen = -1;
    const rlive = el('rollLive'); if (rlive) rlive.innerHTML = '';
    const hasClip = !!f;
    el('rollBack').style.display = hostIsEmbedded() ? 'none' : '';
    U.$$('.roll-clipops button', R.panel).forEach(b => { b.style.display = hasClip ? '' : 'none'; });
    U.$$('.roll-tools button, .roll-tools .seg, .roll-tools .chiprow, .roll-tools .zoomrow', R.panel).forEach(b => { b.style.opacity = hasClip ? '' : '.35'; });
    if (!f) {
      el('rollTrackName').textContent = '피아노 롤';
      el('rollClipLabel').textContent = '편집할 클립 없음';
      el('rollKeys').innerHTML = '';
      el('rollNotes').innerHTML = '';
      el('rollGrid').style.width = '0px'; el('rollGrid').style.height = '0px';
      el('rollCanvas').style.width = '0px'; el('rollCanvas').style.height = '0px';
      el('rollRuler').innerHTML = ''; el('rollShades').innerHTML = '';
      const list = Store.project.tracks.flatMap(t => (t.clips || []).filter(c => c.type !== 'audio').map(c => ({ t, c })));
      el('rollNoteBar').innerHTML = list.length
        ? `<span class="muted">편집할 클립을 선택하세요:</span>` + list.map(x => `<button class="chip sm" data-openclip="${x.c.id}" style="--c:${x.t.color}">${U.esc(x.t.name)} · ${U.esc(Store.clipName(x.t, x.c))}</button>`).join(' ')
        : `<span class="muted">아직 클립이 없어요 — 편곡에서 트랙을 고르고 ＋ 클립 또는 피아노로 녹음해 보세요</span>`;
      return;
    }
    const { track, clip } = f;
    el('rollDot').style.background = track.color;
    el('rollTrackName').textContent = track.name;
    el('rollClipLabel').textContent = `${Store.clipName(track, clip)} · ${Math.round(Store.clipDurBeats(clip) / 4 * 10) / 10}마디`;
    R.renderTools();
    R.renderGrid();
    R.renderNotes();
    R.renderNoteBar();
  };

  R.renderTools = function () {
    const step = snapStep();
    el('rollSnapChips').innerHTML = SNAPS.map(s => `<button class="chip sm ${step === s.v ? 'on' : ''}" data-snap="${s.v}" title="스냅 ${s.v === 4 ? '1마디 (4박)' : s.l}">${s.l}</button>`).join('');
    U.$$('#rollToolSeg [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === R.tool));
    const mpb = el('rollMiniPianoBtn');
    if (mpb) { const on = !!(window.MiniPiano && MiniPiano.isOpen()); mpb.classList.toggle('on', on); mpb.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    el('rollZoomLabel').textContent = Math.round(ppb() / 44 * 100) + '%';
    el('rollChordBtn').classList.toggle('on', R.chordOn);
    el('rollChordRow').hidden = !R.chordOn;
    if (R.chordOn) {
      el('rollChordRow').innerHTML = `<span class="add-sub-label">루트는 탭한 행 · 품질:</span>` + CHORDS.map(([id, name]) => `<button class="chip sm ${R.chordQ === id ? 'on' : ''}" data-cq="${id}">${name}</button>`).join('');
    }
  };

  R.renderGrid = function () {
    const f = R.ctx(); if (!f || !R.L) return;
    const { track, clip } = f;
    const L = R.L, RH = R.RH, P = ppb();
    const beats = Math.max(clip.length, 4);
    const W = beats * P + 48, H = L.n * RH;
    const canvas = el('rollCanvas');
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    el('rollGrid').style.width = W + 'px'; el('rollGrid').style.height = H + 'px';
    el('rollShades').style.width = W + 'px'; el('rollShades').style.height = H + 'px';
    const s = snapStep();
    const layers = [
      `repeating-linear-gradient(to right, rgba(255,255,255,.16) 0 1px, transparent 1px ${4 * P}px)`,
      `repeating-linear-gradient(to right, rgba(255,255,255,.075) 0 1px, transparent 1px ${P}px)`,
    ];
    if (s > 0 && s < 4) layers.push(`repeating-linear-gradient(to right, rgba(255,255,255,.035) 0 1px, transparent 1px ${Math.max(3, s * P)}px)`);
    layers.push(`repeating-linear-gradient(to bottom, rgba(255,255,255,.05) 0 1px, transparent 1px ${RH}px)`);
    el('rollGrid').style.backgroundImage = layers.join(',');
    // ruler
    let rh = '';
    for (let b = 0; b < Math.ceil(beats / 4); b++) rh += `<span style="left:${b * 4 * P + 4}px">${b + 1}</span>`;
    const ruler = el('rollRuler'); ruler.style.width = W + 'px'; ruler.style.height = RULER_H + 'px';
    ruler.innerHTML = rh;
    // shades (black-key rows for synth; group tint for drums)
    if (!L.drum) {
      let sh = '';
      for (let i = 0; i < L.n; i++) {
        const pitch = L.hi - i;
        if (U.isBlack(pitch)) sh += `<div class="sh blk" style="top:${i * RH}px;height:${RH}px;width:${W}px"></div>`;
      }
      el('rollShades').innerHTML = sh;
    } else {
      let sh = '';
      for (let i = 0; i < L.n; i++) {
        const pitch = L.hi - i;
        const col = Engine.padColor(track, U.clamp(pitch - 36, 0, 15));
        if (i % 4 === 0) sh += `<div class="sh grp" style="top:${i * RH}px;height:${4 * RH}px;width:${W}px;background:${col}10"></div>`;
      }
      el('rollShades').innerHTML = sh;
    }
    // keys column
    let kh = `<div class="rkey-spacer" style="height:${RULER_H}px"></div>`;
    for (let i = 0; i < L.n; i++) {
      const pitch = L.hi - i;
      const isBlk = !L.drum && U.isBlack(pitch);
      const label = L.drum ? rowLabel(track, pitch) : ((pitch % 12 === 0) ? U.noteName(pitch) : (U.noteNames[pitch % 12]));
      const showLbl = L.drum ? true : (!isBlk);
      kh += `<div class="rkey ${L.drum ? 'drum' : isBlk ? 'blk' : 'wht'} ${pitch % 12 === Store.ui.keyRoot ? 'root' : ''}" data-pitch="${pitch}" style="height:${RH}px;--pc:${L.drum ? Engine.padColor(track, U.clamp(pitch - 36, 0, 15)) : 'transparent'}"><span>${showLbl ? U.esc(label) : ''}</span></div>`;
    }
    el('rollKeys').innerHTML = kh;
    el('rollKeys').style.paddingTop = '0px';
    // scroll: restore memory or center on C4
    const scrollEl = el('rollScroll');
    const mem = R._scrollMem[clip.id];
    if (mem) { scrollEl.scrollLeft = mem.l; scrollEl.scrollTop = mem.t; }
    else {
      const applyDefault = () => {
        if (!scrollEl.isConnected || scrollEl.clientHeight === 0) return;
        if (L.drum) { scrollEl.scrollLeft = 0; scrollEl.scrollTop = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight); }
        else { scrollEl.scrollLeft = 0; scrollEl.scrollTop = Math.max(0, RULER_H + (L.hi - 60) * RH - scrollEl.clientHeight / 2); }
      };
      applyDefault();
      requestAnimationFrame(() => { applyDefault(); requestAnimationFrame(applyDefault); });
    }
    scrollEl.onscroll = () => {
      R._scrollMem[clip.id] = { l: scrollEl.scrollLeft, t: scrollEl.scrollTop };
      el('rollKeys').scrollTop = scrollEl.scrollTop;
    };
    el('rollKeys').scrollTop = scrollEl.scrollTop;
  };

  function rowY(L, pitch) { return (L.hi - pitch) * R.RH; }

  R.renderNotes = function () {
    const f = R.ctx(); if (!f || !R.L) return;
    const { track, clip } = f;
    const L = R.L, RH = R.RH, P = ppb();
    const host = el('rollNotes');
    let html = '';
    for (const n of clip.notes) {
      if (n.pitch > L.hi || n.pitch < L.lo) continue;
      const sel = R.selSet.has(n.id) || n.id === R.selNoteId;
      const left = n.start * P, w = Math.max(7, n.dur * P - 1);
      html += `<div class="rnote ${sel ? 'sel' : ''}" data-nid="${n.id}" style="left:${left}px;top:${rowY(L, n.pitch)}px;width:${w}px;height:${RH - 1}px;--c:${noteColor(track, n)};opacity:${0.55 + 0.45 * (n.vel == null ? 0.8 : n.vel)}"><span class="rnote-l">${L.drum ? '' : U.noteName(n.pitch)}</span>${sel ? '<i class="rnote-h"></i>' : ''}</div>`;
    }
    host.innerHTML = html;
    host.style.width = el('rollCanvas').style.width; host.style.height = el('rollCanvas').style.height;
  };

  R.renderNoteBar = function () {
    const f = R.ctx(); const bar = el('rollNoteBar'); if (!f) return;
    const { track, clip } = f;
    const note = clip.notes.find(n => n.id === R.selNoteId);
    if (!note) {
      bar.innerHTML = `<span class="muted">빈 칸 탭 → 노트 추가 · 노트 끌어 이동 · 오른쪽 끝 끌어 길이 · 핀치로 확대</span>`;
      return;
    }
    const beatNo = Math.floor(note.start / 4) + 1, bIn = Math.floor((note.start % 4)) + 1;
    const posTxt = `${U.noteName(note.pitch)} · ${beatNo}.${bIn} · ${note.dur.toFixed(2)}박`;
    bar.innerHTML = `<span class="nb-info">${posTxt}</span>
      <span class="nb-vel">VEL</span><div class="nb-sl" id="rollVel"></div><b id="rollVelV">${Math.round((note.vel == null ? .8 : note.vel) * 100)}</b>
      <button class="btn-ghost sm danger" id="rollNoteDel">삭제</button>`;
    const host = el('rollVel');
    if (host) {
      const sl = U.makeSlider({
        min: 0.05, max: 1, step: 0.01, value: note.vel == null ? 0.8 : note.vel, label: '노트 세기',
        onInput: v => { note.vel = v; el('rollVelV').textContent = Math.round(v * 100); R.renderNotes(); },
        onChange: () => { Store.touch(); if (window.Arrange) Arrange.redrawClips(); },
      });
      host.replaceWith(sl.el);
    }
    const del = el('rollNoteDel');
    if (del) del.addEventListener('click', () => { Store.removeNote(clip, note.id); R.selNoteId = null; R.renderNotes(); R.renderNoteBar(); if (window.Arrange) Arrange.redrawClips(); });
  };

  /* ---------- pointer editing ---------- */
  function paintMarquee() {
    const mq = el('rollMarquee'), m = R.marquee;
    if (!mq || !m) return;
    mq.hidden = false;
    const x = Math.min(m.x0, m.x1), y = Math.min(m.y0, m.y1), w = Math.abs(m.x1 - m.x0), h = Math.abs(m.y1 - m.y0);
    mq.style.left = x + 'px'; mq.style.top = y + 'px'; mq.style.width = w + 'px'; mq.style.height = h + 'px';
  }
  function canvasPos(e) {
    const r = el('rollCanvas').getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  R._onDown = function (e) {
    const f = R.ctx(); if (!f) return;
    const cv = el('rollCanvas');
    const { track, clip } = f;
    const L = R.L, RH = R.RH, P = ppb();
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    R.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (R.pointers.size === 2) {
      if (R.drag) R._abortDrag();
      const [a, b] = [...R.pointers.values()];
      const sr = el('rollScroll').getBoundingClientRect();
      R.pinch = { d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), ppb0: P, anchor: (a.x + b.x) / 2 - sr.left };
      return;
    }
    if (R.pointers.size > 2) return;
    e.preventDefault();
    const pos = canvasPos(e);
    const relBeat = pos.x / P;
    const row = Math.floor(pos.y / RH);
    const pitch = U.clamp(L.hi - row, L.lo, L.hi);
    const noteEl = e.target.closest('.rnote');
    if (R.tool === 'erase') {
      R.erasePaint = true;
      if (noteEl) { if (window.Undo) { Undo.mark(); Undo.suspend++; } R._deleteNoteById(noteEl.dataset.nid); }
      return;
    }
    if (noteEl) {
      const nid = noteEl.dataset.nid;
      const note = clip.notes.find(n => n.id === nid);
      if (!note) return;
      const nr = noteEl.getBoundingClientRect();
      const isResize = (nr.right - e.clientX) <= Math.min(11, Math.max(4, nr.width * 0.34));
      if (e.shiftKey) { if (R.selSet.has(nid)) R.selSet.delete(nid); else R.selSet.add(nid); R.selNoteId = nid; }
      else { R.selNoteId = nid; R.selSet = new Set([nid]); }
      R.renderNotes(); R.renderNoteBar();
      Engine.preview(track, note.pitch, note.vel == null ? .8 : note.vel, .25);
      const fresh = el('rollNotes').querySelector(`[data-nid="${nid}"]`) || noteEl;
      R.drag = { mode: isResize ? 'resize' : 'move', nid, origStart: note.start, origDur: note.dur, origPitch: note.pitch, startX: e.clientX, startY: e.clientY, moved: false, cur: { start: note.start, dur: note.dur, pitch: note.pitch }, el: fresh, lastPrevPitch: note.pitch };
      return;
    }
    // empty cell — Select tool: drag a marquee (tap = deselect), never draws a stray note
    if (R.tool === 'select') {
      if (!e.shiftKey) { R.selSet = new Set(); R.selNoteId = null; R.renderNotes(); R.renderNoteBar(); }
      R.marquee = { x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y, add: !!e.shiftKey };
      paintMarquee();
      return;
    }
    if (R.chordOn) {
      const q = CHORDS.find(c => c[0] === R.chordQ) || CHORDS[3];
      let root = pitch;
      if (root + Math.max(...q[2]) > L.hi) root -= 12;
      const st = snapB(relBeat);
      const dur = Math.max(0.5, snapStep() || 0.5) * 2 >= 1 ? 1 : 1;
      const durB = Math.min(1, clip.length - st) || 0.5;
      const ids = [];
      let first = null;
      if (window.Undo) { Undo.mark(); Undo.suspend++; }
      q[2].forEach((iv, i) => {
        const p2 = U.clamp(root + iv, L.lo, L.hi);
        const n = { id: U.uid('n'), pitch: p2, start: st, dur: Math.max(0.25, durB), vel: 0.75 };
        clip.notes.push(n); ids.push(n.id); if (!first) first = n;
        try { Engine.preview(track, p2, 0.75, 0.3); } catch (_) {}
      });
      if (clip.notes.length > 0) { if (st + 1 > clip.length) { clip.length = Math.ceil((st + 1) / 4) * 4; } }
      R.selNoteId = first ? first.id : null; R.selSet = new Set(ids);
      Store.touch();
      if (window.Undo && Undo.suspend > 0) Undo.suspend--;
      R.renderNotes(); R.renderNoteBar();
      if (window.Arrange) Arrange.redrawClips();
      return;
    }
    // draw new note
    const st = Math.max(0, snapB(relBeat));
    const baseDur = snapStep() > 0 ? Math.max(0.125, snapStep()) : 0.5;
    if (window.Undo) Undo.mark();
    if (st >= clip.length) { clip.length = Math.ceil((st + baseDur) / 4) * 4; }
    const note = { id: U.uid('n'), pitch, start: Math.round(st * 1000) / 1000, dur: Math.round(Math.min(baseDur, Math.max(0.03, clip.length - st)) * 1000) / 1000, vel: 0.8 };
    clip.notes.push(note);
    R.selNoteId = note.id; R.selSet = new Set([note.id]);
    Store.touch();
    R.renderNotes(); R.renderNoteBar();
    Engine.preview(track, pitch, 0.8, .25);
    const fresh = el('rollNotes').querySelector(`[data-nid="${note.id}"]`);
    R.drag = { mode: 'create', nid: note.id, origStart: note.start, origDur: note.dur, origPitch: note.pitch, startX: e.clientX, startY: e.clientY, moved: false, cur: { start: note.start, dur: note.dur, pitch: note.pitch }, el: fresh, lastPrevPitch: note.pitch };
    if (window.Arrange) Arrange.redrawClips();
  };

  R._abortDrag = function () {
    const d = R.drag; if (!d) return;
    R.drag = null;
    R.renderNotes();
  };

  R._deleteNoteById = function (nid) {
    const f = R.ctx(); if (!f) return;
    Store.removeNote(f.clip, nid);
    if (R.selNoteId === nid) R.selNoteId = null;
    R.selSet.delete(nid);
    R.renderNotes(); R.renderNoteBar();
    if (window.Arrange) Arrange.redrawClips();
  };

  R._onMove = function (e) {
    const f = R.ctx(); if (!f) return;
    const { track, clip } = f;
    const L = R.L, RH = R.RH;
    if (R.pointers.has(e.pointerId)) R.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (R.pinch && R.pointers.size >= 2) {
      const [a, b] = [...R.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const target = U.clamp(Math.round(R.pinch.ppb0 * (d / R.pinch.d0)), 12, 168);
      if (Math.abs(target - ppb()) >= 4) R.zoomTo(target, R.pinch.anchor);
      return;
    }
    if (R.erasePaint) {
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const nEl = under && under.closest ? under.closest('.rnote') : null;
      if (nEl && el('rollCanvas').contains(nEl)) R._deleteNoteById(nEl.dataset.nid);
      return;
    }
    if (R.marquee) {
      const pos = canvasPos(e);
      R.marquee.x1 = pos.x; R.marquee.y1 = pos.y;
      paintMarquee();
      return;
    }
    const d = R.drag; if (!d) return;
    const P = ppb();
    const dx = (e.clientX - d.startX) / P, dy = (e.clientY - d.startY) / RH;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 4) return;
    d.moved = true;
    if (d.mode === 'move') {
      const ns = Math.max(0, snapB(d.origStart + dx));
      const np = U.clamp(d.origPitch - Math.round(dy), L.lo, L.hi);
      d.cur.start = ns; d.cur.pitch = np;
      if (d.el) { d.el.style.left = (ns * P) + 'px'; d.el.style.top = rowY(L, np) + 'px'; }
      if (np !== d.lastPrevPitch) { d.lastPrevPitch = np; Engine.preview(track, np, 0.7, .2); }
    } else { // create / resize → adjust duration
      let nd = d.origDur + dx;
      nd = snapStep() > 0 ? Math.max(snapStep(), snapB(nd)) : Math.max(0.06, Math.round(nd * 48) / 48);
      nd = Math.min(nd, 64);
      d.cur.dur = nd;
      if (d.el) d.el.style.width = Math.max(7, nd * P - 1) + 'px';
    }
  };

  R._onUp = function (e) {
    R.pointers.delete(e.pointerId);
    if (R.pinch) {
      if (R.pointers.size < 2) R.pinch = null;
      return;
    }
    if (R.erasePaint) { R.erasePaint = false; if (window.Undo && Undo.suspend > 0) Undo.suspend--; return; }
    if (R.marquee) {
      const m = R.marquee; R.marquee = null;
      const mq = el('rollMarquee'); if (mq) mq.hidden = true;
      const x0 = Math.min(m.x0, m.x1), x1 = Math.max(m.x0, m.x1), y0 = Math.min(m.y0, m.y1), y1 = Math.max(m.y0, m.y1);
      if (x1 - x0 < 6 && y1 - y0 < 6) { R.renderNotes(); R.renderNoteBar(); return; }
      const f = R.ctx(); if (!f) return;
      const L = R.L, RH = R.RH, P = ppb();
      const hit = f.clip.notes.filter(n => {
        const nx0 = n.start * P, nx1 = nx0 + Math.max(7, n.dur * P - 1);
        const ny0 = rowY(L, n.pitch), ny1 = ny0 + RH;
        return nx1 >= x0 && nx0 <= x1 && ny1 >= y0 && ny0 <= y1;
      }).map(n => n.id);
      R.selSet = m.add ? new Set([...R.selSet, ...hit]) : new Set(hit);
      R.selNoteId = hit.length ? hit[hit.length - 1] : (R.selSet.size ? Array.from(R.selSet)[R.selSet.size - 1] : null);
      R.renderNotes(); R.renderNoteBar();
      U.toast(R.selSet.size ? `${R.selSet.size}개 노트 선택` : '선택된 노트 없음');
      return;
    }
    const d = R.drag; if (!d) return;
    R.drag = null;
    const f = R.ctx(); if (!f || !d.moved) return;
    if (window.Undo) Undo.mark();
    const { clip } = f;
    const note = clip.notes.find(n => n.id === d.nid);
    if (!note) return;
    if (d.mode === 'move') {
      note.start = Math.round(d.cur.start * 1000) / 1000;
      note.pitch = d.cur.pitch;
      if (note.start + note.dur > clip.length) clip.length = Math.ceil((note.start + note.dur) / 4) * 4;
    } else {
      note.dur = Math.round(Math.max(0.03, Math.min(d.cur.dur, Math.max(0.03, clip.length - note.start))) * 1000) / 1000;
      if (note.start + note.dur > clip.length + 1e-6) clip.length = Math.ceil((note.start + note.dur) / 4) * 4;
    }
    Store.touch();
    R.renderNotes(); R.renderNoteBar();
    if (window.Arrange) Arrange.redrawClips();
  };

  /* ---------- zoom ---------- */
  R.zoomBy = function (dir, anchorClientX) {
    const vals = [16, 22, 30, 44, 60, 80, 108, 144];
    const cur = ppb();
    let i = vals.findIndex(v => v >= cur);
    if (i < 0) i = vals.length - 1;
    if (dir > 0) { if (vals[i] <= cur) i++; }
    else { if (vals[i] >= cur) i--; }
    i = U.clamp(i, 0, vals.length - 1);
    if (vals[i] === cur) return;
    R.zoomTo(vals[i], anchorClientX);
  };
  R.zoomTo = function (newPpb, anchorClientX) {
    const old = ppb();
    if (newPpb === old) return;
    const sc = el('rollScroll');
    const sr = sc.getBoundingClientRect();
    const anchor = anchorClientX != null ? (anchorClientX - sr.left) + sc.scrollLeft : sc.scrollLeft + sc.clientWidth / 2;
    const ratio = newPpb / old;
    Store.ui.ppb = newPpb; Store.saveUi();
    R.renderGrid();
    R.renderNotes();
    R.renderTools();
    sc.scrollLeft = Math.max(0, anchor * ratio - (anchorClientX != null ? anchorClientX - sr.left : sc.clientWidth / 2));
  };

  R.quantize = function () {
    const f = R.ctx(); if (!f) return;
    const step = snapStep();
    if (!step) { U.toast('스냅 그리드를 먼저 고르세요 (1 · 1/2 ~ 1/32)'); return; }
    const n = Store.quantizeClip(f.clip, step);
    const lab = step === 4 ? '1마디' : ((SNAPS.find(s => s.v === step) || {}).l || '');
    U.toast(n ? `${n}개 노트를 ${lab} 그리드로 양자화했어요` : `이미 ${lab} 그리드에 맞춰져 있어요`);
    R.renderNotes(); R.renderNoteBar();
    if (window.Arrange) Arrange.redrawClips();
  };

  /** Fast octave shift: selected note, or every note in the clip when none is selected. */
  R.shiftOctave = function (semi) {
    const f = R.ctx(); if (!f) return;
    const { track, clip } = f; const L = R.L;
    if (!L) return;
    if (track.type === 'drum') { U.toast('드럼 트랙은 옥타브 대신 패드를 바꿔 보세요'); return; }
    const sel = R.selNoteId ? clip.notes.find(n => n.id === R.selNoteId) : null;
    const targets = sel ? [sel] : clip.notes;
    if (!targets.length) { U.toast('옥타브를 옮길 노트가 없어요'); return; }
    if (!targets.some(n => n.pitch + semi >= L.lo && n.pitch + semi <= L.hi)) { U.toast('옥타브 범위를 벗어나요'); return; }
    if (window.Undo) Undo.mark();
    let moved = 0;
    for (const n of targets) { const np = n.pitch + semi; if (np >= L.lo && np <= L.hi) { n.pitch = np; moved++; } }
    Store.touch();
    R.renderNotes(); R.renderNoteBar();
    if (window.Arrange) Arrange.redrawClips();
    U.toast(`${sel ? '선택 노트' : '전체 노트'} 옥타브 ${semi > 0 ? '+' : ''}${semi} 반음 이동 (${moved}개)`);
  };

  /* ---------- keyboard selection / edit ops (hotkeys.js) ---------- */
  function selNoteIds(f) {
    if (!f || !f.clip || !f.clip.notes) return [];
    const ids = [];
    for (const n of f.clip.notes) if (R.selSet.has(n.id) || n.id === R.selNoteId) ids.push(n.id);
    return ids;
  }
  R.selectedNoteIds = function () { return selNoteIds(R.ctx()); };

  R.selectAll = function () {
    const f = R.ctx(); if (!f) return 0;
    R.selSet = new Set(f.clip.notes.map(n => n.id));
    R.selNoteId = f.clip.notes.length ? f.clip.notes[f.clip.notes.length - 1].id : null;
    R.renderNotes(); R.renderNoteBar();
    U.toast(R.selSet.size ? `${R.selSet.size}개 노트 전체 선택` : '선택할 노트가 없어요');
    return R.selSet.size;
  };

  R.deleteSelected = function () {
    const f = R.ctx(); if (!f) return 0;
    const ids = selNoteIds(f);
    if (!ids.length) { U.toast('삭제할 노트를 먼저 선택하세요'); return 0; }
    const set = new Set(ids);
    if (window.Undo) Undo.mark();
    f.clip.notes = f.clip.notes.filter(n => !set.has(n.id));
    R.selSet = new Set(); R.selNoteId = null;
    Store.touch();
    R.renderNotes(); R.renderNoteBar();
    if (window.Arrange) Arrange.redrawClips();
    U.toast(`노트 ${ids.length}개 삭제`);
    return ids.length;
  };

  /** Transpose selected notes (or the whole active clip when none selected) by ± semitones. */
  R.transpose = function (semi) {
    const f = R.ctx(); if (!f) return 0;
    const { track, clip } = f; const L = R.L;
    if (!L) return 0;
    if (track.type === 'drum') { U.toast('드럼 트랙은 노트 피치 이동 대신 패드 편집을 쓰세요'); return 0; }
    const ids = new Set(selNoteIds(f));
    const sel = ids.size ? clip.notes.filter(n => ids.has(n.id)) : clip.notes;
    if (!sel.length) { U.toast('옮길 노트가 없어요'); return 0; }
    if (!sel.some(n => n.pitch + semi >= L.lo && n.pitch + semi <= L.hi)) { U.toast('피치 범위를 벗어나요'); return 0; }
    if (window.Undo) Undo.mark();
    let moved = 0;
    for (const n of sel) { const np = n.pitch + semi; if (np >= L.lo && np <= L.hi) { n.pitch = np; moved++; } }
    Store.touch();
    R.renderNotes(); R.renderNoteBar();
    if (window.Arrange) Arrange.redrawClips();
    U.toast(`${ids.size ? '선택 노트' : '클립 전체'} ${semi > 0 ? '+' : ''}${semi}반음 이동 (${moved}개)`);
    return moved;
  };

  /** Ctrl/Cmd+C — copies selected notes (ids stripped, relative to the earliest start) to the shared clipboard. */
  R.copySelection = function () {
    const f = R.ctx(); if (!f) return 0;
    const ids = new Set(selNoteIds(f));
    if (!ids.size) return 0;
    const notes = f.clip.notes.filter(n => ids.has(n.id));
    if (!notes.length) return 0;
    const minStart = Math.min(...notes.map(n => n.start));
    window.JJAMClipboard = {
      type: 'notes',
      fromClip: f.clip.id,
      count: notes.length,
      notes: notes.map(n => ({ pitch: n.pitch, start: Math.round((n.start - minStart) * 1000) / 1000, dur: n.dur == null ? 0.25 : n.dur, vel: n.vel == null ? 0.8 : n.vel })),
    };
    U.toast(`⧉ 노트 ${notes.length}개 복사`);
    return notes.length;
  };

  R.cutSelection = function () {
    const n = R.copySelection();
    if (n) { if (window.Undo) Undo.mark(); R.deleteSelected(); }
    return n;
  };

  /** Ctrl/Cmd+D — duplicate selected notes shifted right by their span (or the whole clip when nothing selected). */
  R.duplicateSelection = function () {
    const f = R.ctx(); if (!f) return 0;
    const ids = new Set(selNoteIds(f));
    if (!ids.size) return -1; // signal caller to duplicate the clip
    const { clip } = f;
    const sel = clip.notes.filter(n => ids.has(n.id));
    if (!sel.length) return -1;
    const minStart = Math.min(...sel.map(n => n.start));
    const maxEnd = Math.max(...sel.map(n => n.start + (n.dur == null ? 0.25 : n.dur)));
    let span = maxEnd - minStart;
    span = snapStep() > 0 ? Math.max(snapStep(), Math.round(span / snapStep()) * snapStep()) : Math.max(0.25, Math.round(span * 48) / 48);
    if (window.Undo) Undo.mark();
    const added = [];
    for (const n of sel) {
      const c = Object.assign({}, n, { id: U.uid('n'), start: Math.round((n.start + span) * 1000) / 1000 });
      clip.notes.push(c); added.push(c);
    }
    clip.notes.sort((a, b) => a.start - b.start);
    const endMax = Math.max(...added.map(n => n.start + (n.dur == null ? 0.25 : n.dur)));
    if (endMax > clip.length) clip.length = Math.ceil(endMax / 4) * 4;
    const endAbs = clip.start + clip.length;
    if (endAbs > Store.project.bars * 4 && Store.project.bars < 32) Store.project.bars = Math.min(32, Math.ceil(endAbs / 4) * 4);
    R.selSet = new Set(added.map(n => n.id)); R.selNoteId = added[added.length - 1].id;
    Store.touch();
    R.renderNotes(); R.renderNoteBar();
    if (window.Arrange) Arrange.redrawClips();
    U.toast(`⧉ 노트 ${added.length}개 복제 (+${span}박)`);
    return added.length;
  };

  /** Ctrl/Cmd+V — paste clipboard notes into a clip starting at `relBeat` (default: playhead position inside clip, else clip start). */
  R.pasteNotesTo = function (clip, track, relBeat) {
    const cb = window.JJAMClipboard;
    if (!cb || cb.type !== 'notes' || !cb.notes || !cb.notes.length) return 0;
    const f = { track, clip };
    let at = relBeat;
    if (at == null) {
      const ph = Transport.current();
      at = ph - clip.start;
      if (at < 0 || at > clip.length + 0.001) at = 0;
    }
    at = Math.max(0, snapStep() > 0 ? snapB(at) : Math.round(at * 48) / 48);
    if (window.Undo) Undo.mark();
    const added = [];
    for (const c of cb.notes) {
      if (clip.type === 'audio') break;
      const n = { id: U.uid('n'), pitch: U.clamp(Math.round(c.pitch), 0, 127), start: Math.round((at + c.start) * 1000) / 1000, dur: Math.max(0.03, c.dur == null ? 0.25 : c.dur), vel: U.clamp(c.vel == null ? 0.8 : c.vel, 0.05, 1) };
      clip.notes.push(n); added.push(n);
    }
    if (!added.length) return 0;
    clip.notes.sort((a, b) => a.start - b.start);
    const endMax = Math.max(...added.map(n => n.start + n.dur));
    if (endMax > clip.length) clip.length = Math.ceil(endMax / 4) * 4;
    const endAbs = clip.start + clip.length;
    if (endAbs > Store.project.bars * 4 && Store.project.bars < 32) Store.project.bars = Math.min(32, Math.ceil(endAbs / 4) * 4);
    R.selSet = new Set(added.map(n => n.id)); R.selNoteId = added[added.length - 1].id;
    Store.touch();
    if (f === R.ctx()) { R.renderNotes(); R.renderNoteBar(); }
    if (window.Arrange) Arrange.redrawClips();
    U.toast(`📋 노트 ${added.length}개 붙여넣기 (${at.toFixed(2)}박)`);
    return added.length;
  };
  R.pasteFromClipboard = function () {
    const f = R.ctx(); if (!f) return 0;
    return R.pasteNotesTo(f.clip, f.track, null);
  };

  R.clipOp = function (op) {
    const f = R.ctx(); if (!f) return;
    const { track, clip } = f;
    if (window.Undo) Undo.mark();
    if (op === 'len') {
      clip.length = Math.min(128, clip.length + 4);
      const end = clip.start + clip.length;
      if (end > Store.project.bars * 4 && Store.project.bars < 32) Store.project.bars = Math.min(32, Math.ceil(end / 4) * 4);
      Store.touch(); R.render(); U.toast('클립을 4박 늘렸어요');
    } else if (op === 'dup') {
      const c = Store.duplicateClip(clip.id);
      if (c) { R.setClip(c.id); R.render(); U.toast('클립 복제'); }
    } else if (op === 'split') {
      const ph = Transport.current();
      let at = (ph > clip.start + 0.1 && ph < clip.start + clip.length - 0.1) ? ph : clip.start + clip.length / 2;
      at = Math.round(at / (snapStep() || 0.25)) * (snapStep() || 0.25);
      const r = Store.splitClip(clip.id, at);
      if (r) { R.render(); U.toast('플레이헤드 위치에서 클립 분할'); } else U.toast('클립 안쪽에서 분할할 수 있어요');
    } else if (op === 'rev') {
      Store.reverseClip(clip.id); R.render(); U.toast('클립 반전 (노트 순서 뒤집기)');
    } else if (op === 'mute') {
      clip.mute = !clip.mute; Store.touch(); R.render(); U.toast(clip.mute ? '클립 음소거' : '클립 음소거 해제');
    } else if (op === 'clear') {
      if (!clip.notes || !clip.notes.length) { U.toast('클립이 이미 비어 있어요'); return; }
      clip.notes = []; R.selNoteId = null; Store.touch(); R.render(); U.toast('클립 노트를 모두 지웠어요 — ↩ 되돌리기 가능');
    } else if (op === 'dupbar') {
      if (!clip.notes || !clip.notes.length) { U.toast('복제할 노트가 없어요'); return; }
      let srcBar = 0; for (const n of clip.notes) srcBar = Math.max(srcBar, Math.floor(n.start / 4));
      const b0 = srcBar * 4, b1 = b0 + 4, b2 = b1 + 4;
      const src = clip.notes.filter(n => n.start >= b0 - 1e-6 && n.start < b1 - 1e-6).map(n => ({ pitch: n.pitch, start: n.start - b0, dur: n.dur, vel: n.vel }));
      if (!src.length) { U.toast('복제할 마디가 비었어요'); return; }
      clip.notes = clip.notes.filter(n => !(n.start >= b1 - 1e-6 && n.start < b2 - 1e-6));
      for (const s of src) clip.notes.push({ id: U.uid('n'), pitch: s.pitch, start: b1 + s.start, dur: s.dur == null ? 0.25 : s.dur, vel: s.vel == null ? 0.8 : s.vel });
      clip.notes.sort((a, b) => a.start - b.start);
      if (clip.length < b2) clip.length = b2;
      const end = clip.start + clip.length;
      if (end > Store.project.bars * 4 && Store.project.bars < 32) Store.project.bars = Math.min(32, Math.ceil(end / 4) * 4);
      Store.touch(); R.render(); U.toast(`마디 ${srcBar + 1} → ${srcBar + 2} 복제 완료`);
    } else if (op === 'del') {
      Store.deleteClip(clip.id);
      R.clipId = null; R.selNoteId = null;
      U.toast('클립 삭제');
      if (hostIsEmbedded()) { if (window.Arrange) Arrange.render(); }
      else if (window.App) App.setSub('arrange');
    }
    if (window.Arrange) Arrange.redrawClips();
  };

  /* ---------- v5: live recording inside the Piano Roll grid (notes appear the instant they are played) ---------- */
  R.onRecFrame = function (beat) {
    if (!window.Transport || !Transport.recording || !Transport.recClipId) return;
    if (!R.panel || !R.panel.isConnected || R.panel.hidden || !R._mounted) return;
    const f = Store.findClip(Transport.recClipId); if (!f) return;
    const { track, clip } = f;
    // follow the take: if the Roll is showing another clip, switch to the recording clip
    if (R.clipId !== clip.id) { R.setClip(clip.id); R.render(); }
    const L = R.L; if (!L) return;
    if (R._recSeen !== Transport.recCount) { R._recSeen = Transport.recCount; R.renderNotes(); }
    const live = el('rollLive'); if (!live) return;
    const P = ppb(), RH = R.RH, now = Math.max(clip.start, beat == null ? Transport.current() : beat);
    let html = '';
    if (Transport._held) {
      for (const [key, hdef] of Transport._held.entries()) {
        if (key.indexOf(track.id + '|') !== 0) continue;
        const pitch = +key.split('|')[1];
        if (pitch > L.hi || pitch < L.lo) continue;
        const abs = Math.max(0, hdef.beat);
        const left = Math.max(0, abs - clip.start) * P;
        const w = Math.max(8, Math.max(0.05, now - abs) * P - 1);
        html += `<div class="rnote live" style="left:${left}px;top:${(L.hi - pitch) * RH}px;width:${w}px;height:${RH - 1}px;--c:${noteColor(track, pitch)}"></div>`;
      }
    }
    live.innerHTML = html;
    const sc = el('rollScroll');
    if (sc) {
      const x = (now - clip.start) * P - sc.scrollLeft;
      if (x > sc.clientWidth - 56 || x < 16) sc.scrollLeft += (Math.max(0, (now - clip.start) * P - sc.clientWidth * 0.32) - sc.scrollLeft) * 0.24;
    }
  };

  R.setPlayhead = function (beat) {
    const f = R.ctx(); const ph = el('rollPh');
    if (!ph || !R._mounted || !R.panel.isConnected) return;
    if (!f) { ph.style.display = 'none'; return; }
    const rel = beat - f.clip.start;
    if (rel < 0 || rel > f.clip.length) { ph.style.display = 'none'; return; }
    ph.style.display = '';
    const P = ppb();
    ph.style.transform = `translateX(${rel * P}px)`;
    ph.style.height = (R.L.n * R.RH) + 'px';
    const sc = el('rollScroll');
    if (Transport.playing && !Transport.recording && sc) {
      const x = rel * P - sc.scrollLeft;
      if (x < 20 || x > sc.clientWidth - 40) sc.scrollLeft = Math.max(0, rel * P - sc.clientWidth * 0.25);
    }
  };

  window.Roll = R;
})();
