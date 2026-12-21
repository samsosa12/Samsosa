/* JJ:AM DAW — undo.js : 40-step project history (↩ Undo / ↪ Redo), Ctrl/Cmd+Z · Shift+Z · Ctrl+Y.
   Snapshots are JSON of Store.project (never UI/playback state). Slider drags coalesce
   into one snapshot via Undo.markCoalesced(key). Undo.suspend batches multi-step edits
   (live recording take, chord stamp, erase stroke) into a single history entry. */
(function () {
  'use strict';
  const MAX = 40;

  const Undo = {
    undoStack: [], redoStack: [], max: MAX,
    suspend: 0, _key: null, _keyT: 0, _labels: [],
    _busy: false,

    cur() { try { return JSON.stringify(Store.project); } catch (_) { return ''; } },

    reset() {
      this.undoStack = []; this.redoStack = []; this._key = null; this._keyT = 0; this.suspend = 0;
      this.update();
    },

    _push(json) {
      if (!json) return;
      const top = this.undoStack[this.undoStack.length - 1];
      if (top === json) return;
      this.undoStack.push(json);
      if (this.undoStack.length > this.max) this.undoStack.shift();
      this.redoStack.length = 0;
      this.update();
    },

    /** Snapshot the state BEFORE an edit. Safe to call repeatedly — identical top states are skipped. */
    mark(label) {
      if (this._busy || this.suspend > 0) return;
      this._key = null;
      this._push(this.cur());
    },

    /** For sliders / typing: one snapshot per continuous adjustment window. */
    markCoalesced(key, windowMs) {
      if (this._busy || this.suspend > 0) return;
      const now = (window && window.performance ? performance.now() : Date.now());
      const w = windowMs == null ? 650 : windowMs;
      if (this._key === key && now - this._keyT < w) { this._keyT = now; return; }
      this._key = key; this._keyT = now;
      this._push(this.cur());
    },

    /** Batch several mutations (each calling Store helpers) into one history step. */
    batch(fn) {
      this.suspend++;
      try { return fn(); } finally { this.suspend = Math.max(0, this.suspend - 1); this._key = null; }
    },

    canUndo() { return this.undoStack.length > 0; },
    canRedo() { return this.redoStack.length > 0; },

    undo() {
      if (!this.undoStack.length) return false;
      const cur = this.cur();
      const prev = this.undoStack.pop();
      if (cur) {
        this.redoStack.push(cur);
        if (this.redoStack.length > this.max) this.redoStack.shift();
      }
      this._apply(prev);
      return true;
    },
    redo() {
      if (!this.redoStack.length) return false;
      const cur = this.cur();
      this.undoStack.push(cur);
      if (this.undoStack.length > this.max) this.undoStack.shift();
      // keep redo slots aligned: pop after pushing current so the stacks stay paired
      const next = this.redoStack.pop();
      this._apply(next);
      return true;
    },

    _apply(json) {
      let obj;
      try { obj = JSON.parse(json); } catch (_) { return; }
      if (!obj || !Array.isArray(obj.tracks)) return;
      this._busy = true;
      try {
        const ui = Store.ui;
        const keep = { armed: ui.armedTrackId, clip: ui.selectedClipId, mpc: ui.mpcDrumId, mix: ui.mixFxTrackId, mic: ui.micClipId, roll: ui.lastRollClipId };
        Store.setProject(obj);
        if (keep.armed && Store.track(keep.armed)) ui.armedTrackId = keep.armed;
        if (keep.clip && Store.findClip(keep.clip)) ui.selectedClipId = keep.clip;
        if (keep.mpc && Store.track(keep.mpc)) ui.mpcDrumId = keep.mpc;
        if (keep.mix && Store.track(keep.mix)) ui.mixFxTrackId = keep.mix;
        if (keep.mic && Store.findClip(keep.mic)) ui.micClipId = keep.mic;
        if (keep.roll && Store.findClip(keep.roll)) ui.lastRollClipId = keep.roll;
        Store.saveUi();
      } finally { this._busy = false; }
      this._key = null;
      if (window.App) { App.updateTransport(); App.refreshVisible(); }
      // only re-render Arrange when its subview is actually visible — otherwise its split-pane
      // renderRight() would steal the Roll panel into the hidden arrRollHost while editing the Roll tab
      if (window.Arrange && Store.ui.view === 'tracks' && Store.ui.subview === 'arrange') { try { Arrange.render(); } catch (_) {} }
      if (window.Piano) { try { Piano.render(); } catch (_) {} }
      if (window.Mpc) { try { Mpc.render(); } catch (_) {} }
      if (window.Mixer) { try { Mixer.render(); } catch (_) {} }
      if (window.Roll) { try { Roll.refreshIfMounted(); } catch (_) {} }
      if (window.Project && Store.ui.view === 'project') { try { Project.render(); } catch (_) {} }
      this.update();
    },

    update() {
      const u = document.getElementById('btnUndo'), r = document.getElementById('btnRedo');
      if (u) { const on = this.canUndo(); u.disabled = !on; u.classList.toggle('on', on); u.setAttribute('aria-disabled', on ? 'false' : 'true'); u.title = on ? `되돌리기 (${this.undoStack.length}/40) · Ctrl/Cmd+Z` : '되돌리기 — 기록 없음'; }
      if (r) { const on = this.canRedo(); r.disabled = !on; r.classList.toggle('on', on); r.setAttribute('aria-disabled', on ? 'false' : 'true'); r.title = on ? `다시 실행 (${this.redoStack.length}/40) · Shift+Ctrl/Cmd+Z` : '다시 실행 — 기록 없음'; }
    },

    init() {
      this.reset();
      const ub = document.getElementById('btnUndo'), rb = document.getElementById('btnRedo');
      if (ub) ub.addEventListener('click', () => this.undo());
      if (rb) rb.addEventListener('click', () => this.redo());
      window.addEventListener('keydown', e => {
        const t = e.target;
        const tag = t && t.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
        const mod = e.metaKey || e.ctrlKey;
        if (!mod) return;
        const k = (e.key || '').toLowerCase();
        if (k === 'z' && !e.shiftKey) { e.preventDefault(); this.undo(); }
        else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); this.redo(); }
      });
      this.update();
    },
  };

  window.Undo = Undo;
})();
