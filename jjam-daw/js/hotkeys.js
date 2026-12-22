/* JJ:AM DAW — hotkeys.js : PC keyboard shortcuts (desktop).

   Global transport : Space = Play/Pause · R = REC · M = Metronome · L = Loop · Home = jump to 0
   Editing (Arrange & Piano Roll):
     Ctrl/Cmd+Z · Ctrl/Cmd+Shift+Z · Ctrl+Y = Undo/Redo (undo.js)
     Ctrl/Cmd+D = Duplicate selected notes / clip · Ctrl/Cmd+C = Copy · Ctrl/Cmd+X = Cut · Ctrl/Cmd+V = Paste (playhead)
     Ctrl/Cmd+A = Select all notes in the active Piano Roll clip · Ctrl/Cmd+S = Save project (no browser dialog)
     Delete / Backspace = Delete selected notes (Roll) or selected clip (Arrange)
     ArrowUp/Down = transpose ±1 semitone · Shift+ArrowUp/Down = ±12 semitones (selected notes, else whole clip)
   Piano view : A S D F G H J K ; '  = white keys (C … E+1) · W E T Y U O P = black keys
                Z / X = octave down/up · C (toggle) or hold Shift = Sustain · 1–8 = chord pads 1–8
                (L is reserved for the global Loop toggle, so the white-key run skips it.)
   MPC view   : 1 2 3 4 = pads 1–4 · Q W E (R = global REC) = pads 5–8 · A S D F = pads 9–12 · Z X C V = pads 13–16
   Everything is skipped while focus is in an input / textarea / select / contenteditable. */
(function () {
  'use strict';
  const U = window.U;

  const PIANO_OFF = {};
  // white: A S D F G H J K ; ' → C D E F G A B C+1 D+1 E+1
  [['a', 0], ['s', 2], ['d', 4], ['f', 5], ['g', 7], ['h', 9], ['j', 11], ['k', 12], [';', 14], ["'", 16]].forEach(x => { PIANO_OFF[x[0]] = x[1]; });
  // black: W E T Y U O P → C# D# F# G# A# C#+1 D#+1
  [['w', 1], ['e', 3], ['t', 6], ['y', 8], ['u', 10], ['o', 13], ['p', 15]].forEach(x => { PIANO_OFF[x[0]] = x[1]; });

  const HK = { held: new Map(), _shiftSus: false, enabled: true };

  function el(id) { return document.getElementById(id); }
  function inTyping(e) {
    const t = e.target;
    if (!t) return false;
    if (t.isContentEditable) return true;
    const tag = (t.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION';
  }
  function clickBtn(id) { const b = el(id); if (b) { try { b.click(); } catch (_) {} } }
  function rollOpen() { return !!(window.Roll && Roll.isOpen && Roll.isOpen()); }
  function selClipF() { return (window.Store && Store.ui.selectedClipId) ? Store.findClip(Store.ui.selectedClipId) : null; }
  function view() { return (window.Store && Store.ui.view) || 'instruments'; }
  function isPiano() { return !!(window.App && App.isPianoView && App.isPianoView()); }
  function isMpc() { return !!(window.App && App.isMpcView && App.isMpcView()); }

  /* ---------- editing actions ---------- */
  function saveProject() {
    const p = Store.project;
    const name = (p.name || '제목 없음');
    const item = Store.saveToLibrary(name);
    try { Store.persistNow(); } catch (_) {}
    U.toast(item && item.saved === false ? '⚠ 저장 공간이 부족해 프로젝트를 저장하지 못했어요' : `💾 프로젝트 저장 · ${name}`);
  }

  function copySel() {
    if (rollOpen()) { const n = Roll.copySelection(); if (n) return true; }
    const f = selClipF();
    if (!f) { U.toast('복사할 클립이나 노트를 먼저 선택하세요'); return false; }
    let snap; try { snap = JSON.parse(JSON.stringify(f.clip)); } catch (_) { snap = null; }
    if (!snap) return false;
    window.JJAMClipboard = { type: 'clip', clip: snap, trackId: f.track.id, count: (snap.notes || []).length };
    U.toast(`⧉ 클립 복사 · ${Store.clipName(f.track, f.clip)}`);
    return true;
  }

  function deleteSelClip() {
    const f = selClipF(); if (!f) return false;
    const nm = Store.clipName(f.track, f.clip);
    Store.deleteClip(f.clip.id);
    if (Store.ui.selectedClipId === f.clip.id) Store.ui.selectedClipId = null;
    if (window.Arrange) Arrange.render();
    if (rollOpen()) Roll.render();
    U.toast(`클립 삭제 · ${nm} (↩ 되돌리기 가능)`);
    return true;
  }

  function cutSel() {
    if (rollOpen()) {
      const ids = Roll.selectedNoteIds ? Roll.selectedNoteIds() : [];
      if (ids.length) { const n = Roll.cutSelection(); if (n) return true; }
    }
    const f = selClipF(); if (!f) { U.toast('잘라낼 클립이나 노트를 먼저 선택하세요'); return false; }
    const ok = copySel();
    if (ok) deleteSelClip();
    return ok;
  }

  function pasteAtPlayhead() {
    const cb = window.JJAMClipboard;
    if (!cb || !cb.type) { U.toast('📋 클립보드가 비어 있어요 — 먼저 복사(Ctrl+C)하세요'); return; }
    if (cb.type === 'notes') {
      if (rollOpen()) { Roll.pasteFromClipboard(); return; }
      const f = selClipF();
      if (f && f.clip.type !== 'audio') { Roll.pasteNotesTo(f.clip, f.track, null); return; }
      U.toast('노트는 피아노 롤이나 편집 가능한 클립을 선택한 뒤 붙여넣어요'); return;
    }
    if (cb.type === 'clip') {
      const track = Store.track(cb.trackId) || Store.armed() || Store.project.tracks[0];
      if (!track) { U.toast('붙여넣을 트랙이 없어요'); return; }
      if (window.Undo) Undo.mark();
      const copy = JSON.parse(JSON.stringify(cb.clip));
      copy.id = U.uid('c');
      if (Array.isArray(copy.notes)) copy.notes.forEach(n => { n.id = U.uid('n'); });
      const step = (Store.ui.snap && Store.ui.snap > 0) ? Store.ui.snap : 0.25;
      const ph = (window.Transport ? Transport.current() : 0);
      copy.start = Math.max(0, Math.round(ph / step) * step);
      if (copy.name) copy.name = copy.name.replace(/ 복사$/, '') + ' 복사';
      track.clips.push(copy);
      track.clips.sort((a, b) => a.start - b.start);
      const end = copy.start + (window.Store ? Store.clipDurBeats(copy) : (copy.length || 4));
      Store.expandBarsTo(end);
      Store.ui.selectedClipId = copy.id;
      Store.touch(); Store.saveUi();
      if (window.App) App.refreshVisible();
      if (window.Arrange) Arrange.render();
      if (rollOpen()) Roll.render();
      U.toast(`📋 클립 붙여넣기 · ${copy.start.toFixed(2)}박 → ${track.name}`);
      return;
    }
  }

  function duplicateSel() {
    if (rollOpen()) {
      const r = Roll.duplicateSelection();
      if (r > 0) return;
    }
    const f = selClipF();
    if (!f) { U.toast('복제할 노트나 클립을 먼저 선택하세요'); return; }
    const c = Store.duplicateClip(f.clip.id);
    if (c) {
      Store.ui.selectedClipId = c.id;
      if (window.Arrange) Arrange.render();
      if (rollOpen()) { Roll.setClip(c.id); Roll.render(); }
      U.toast(`⧉ 클립 복제 · ${c.start.toFixed(1)}박`);
    }
  }

  function canTranspose() {
    if (rollOpen()) return true;
    const f = selClipF();
    if (!f) return false;
    if (f.clip.type === 'audio') { U.toast('오디오 클립은 마이크 탭의 피치 슬라이더로 음정을 조절해요'); return false; }
    return f.track.type !== 'drum';
  }
  function transposeSel(semi) {
    if (rollOpen()) { Roll.transpose(semi); return; }
    const f = selClipF(); if (!f || f.clip.type === 'audio') return;
    const notes = f.clip.notes || [];
    if (!notes.length) { U.toast('옮길 노트가 없어요'); return; }
    if (window.Undo) Undo.mark();
    let moved = 0;
    for (const n of notes) { const np = U.clamp(n.pitch + semi, 0, 127); if (np !== n.pitch) { n.pitch = np; moved++; } }
    Store.touch();
    if (window.Arrange) Arrange.redrawClips();
    if (rollOpen()) Roll.renderNotes();
    U.toast(`클립 전체 ${semi > 0 ? '+' : ''}${semi}반음 이동 (${moved}개)`);
  }

  function deleteSel() {
    if (rollOpen()) {
      const ids = Roll.selectedNoteIds ? Roll.selectedNoteIds() : [];
      if (ids.length) { Roll.deleteSelected(); return; }
      // split Arrange (Roll pane mounted on the right): no notes selected → delete the selected clip.
      // standalone Piano Roll tab: never delete the clip by accident while editing notes.
      if (view() === 'tracks' && Store.ui.subview === 'arrange' && selClipF()) { deleteSelClip(); return; }
      U.toast('삭제할 노트를 먼저 선택하세요');
      return;
    }
    if (view() === 'tracks') deleteSelClip();
  }

  /* ---------- piano playing keys ---------- */
  function pianoDown(e, k) {
    if (k >= '1' && k <= '8' && k.length === 1) {
      Piano.pressPadKey(+k - 1);
      HK.held.set(e.code, { kind: 'pad', idx: +k - 1 });
      e.preventDefault(); return;
    }
    if (k === 'z') { Piano.shiftOctave(-1); HK.held.set(e.code, { kind: 'none' }); e.preventDefault(); return; }
    if (k === 'x') { Piano.shiftOctave(1); HK.held.set(e.code, { kind: 'none' }); e.preventDefault(); return; }
    if (k === 'c') { Piano.toggleSustain(); HK.held.set(e.code, { kind: 'none' }); e.preventDefault(); return; }
    const off = PIANO_OFF[k];
    if (off == null) return;
    e.preventDefault();
    const midi = Piano.midiBase() + off;
    if (Store.ui.scaleLock && !Piano.inScale(midi)) { HK.held.set(e.code, { kind: 'none' }); return; } // scale-locked note: no sound
    const ok = Piano.pressKeyByMidi(midi, 0.78);
    HK.held.set(e.code, ok ? { kind: 'note', midi } : { kind: 'none' });
  }

  function holdShiftSustain(down) {
    if (down) {
      if (!isPiano()) return;
      if (Store.ui.sustain) { HK._shiftSus = false; return; }
      HK._shiftSus = true;
      Piano.toggleSustain();
    } else if (HK._shiftSus) {
      HK._shiftSus = false;
      if (Store.ui.sustain) Piano.toggleSustain();
    }
  }

  function releaseAllHeld() {
    for (const [code, h] of Array.from(HK.held.entries())) {
      try {
        if (h.kind === 'note') Piano.releaseKeyByMidi(h.midi);
        else if (h.kind === 'pad') Piano.releasePadKey(h.idx);
        else if (h.kind === 'mpc' && window.Mpc && Mpc.keyUp) Mpc.keyUp(h.key);
      } catch (_) {}
    }
    HK.held.clear();
    if (HK._shiftSus) { HK._shiftSus = false; try { if (Store.ui.sustain) Piano.toggleSustain(); } catch (_) {} }
    try { if (window.Piano) Piano.releaseAll(); } catch (_) {}
    try { if (window.Mpc && Mpc.keyReleaseAll) Mpc.keyReleaseAll(); } catch (_) {}
  }

  HK.onKeyDown = function (e) {
    if (!HK.enabled) return;
    if (inTyping(e)) return;
    const k = (e.key || '').toLowerCase();
    const mod = e.ctrlKey || e.metaKey;
    if (mod) {
      if (e.altKey) return;
      if (k === 's') { e.preventDefault(); saveProject(); return; }
      if (k === 'd') { e.preventDefault(); duplicateSel(); return; }
      if (k === 'c') { if (copySel()) e.preventDefault(); return; }
      if (k === 'x') { if (cutSel()) e.preventDefault(); return; }
      if (k === 'v') { e.preventDefault(); pasteAtPlayhead(); return; }
      if (k === 'a') { if (rollOpen()) { e.preventDefault(); Roll.selectAll(); } return; }
      return; // z / y / shifts handled by undo.js
    }
    if (e.altKey) return;

    if (e.repeat) return;

    if (e.key === 'Home') {
      e.preventDefault();
      clickBtn('btnHome');
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (rollOpen() || (view() === 'tracks' && selClipF())) { e.preventDefault(); deleteSel(); }
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const dir = e.key === 'ArrowUp' ? 1 : -1;
      const active = rollOpen() || (view() === 'tracks' && !!selClipF());
      if (active && canTranspose()) { e.preventDefault(); transposeSel(dir * (e.shiftKey ? 12 : 1)); }
      return;
    }

    // global transport (highest priority)
    if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); clickBtn('btnPlay'); return; }
    if (k === 'r') { e.preventDefault(); clickBtn('btnRec'); return; }
    if (k === 'm') { e.preventDefault(); clickBtn('btnMetro'); return; }
    if (k === 'l') { e.preventDefault(); clickBtn('btnLoop'); return; }

    if (e.key === 'Shift') { holdShiftSustain(true); return; }

    if (isPiano()) { pianoDown(e, k); return; }
    if (isMpc() && window.Mpc && Mpc.keyDown) {
      const ok = Mpc.keyDown(k);
      if (ok) { HK.held.set(e.code, { kind: 'mpc', key: k }); e.preventDefault(); }
      return;
    }
  };

  HK.onKeyUp = function (e) {
    if (e.key === 'Shift') { holdShiftSustain(false); return; }
    const h = HK.held.get(e.code);
    if (!h) return;
    HK.held.delete(e.code);
    try {
      if (h.kind === 'note') Piano.releaseKeyByMidi(h.midi);
      else if (h.kind === 'pad') Piano.releasePadKey(h.idx);
      else if (h.kind === 'mpc' && window.Mpc && Mpc.keyUp) Mpc.keyUp(h.key);
    } catch (_) {}
  };

  HK.init = function () {
    window.addEventListener('keydown', HK.onKeyDown);
    window.addEventListener('keyup', HK.onKeyUp);
    window.addEventListener('blur', releaseAllHeld);
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAllHeld(); });
  };

  HK.releaseAll = releaseAllHeld;
  HK.releaseAllHeld = releaseAllHeld;
  HK.PIANO_OFF = PIANO_OFF;
  window.Hotkeys = HK;
})();
