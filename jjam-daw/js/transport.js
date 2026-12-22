/* JJ:AM DAW — transport.js : playback scheduler, looping, live MIDI/drum recording */
(function () {
  'use strict';
  const U = window.U;

  const T = {
    playing: false, recording: false, recMode: null, recTrackId: null, recClipId: null,
    recNewClip: false, recStartBeat: 0, recCount: 0,
    startTime: 0, startBeat: 0, playhead: 0, loopActive: false,
    _nextBeat: 0, _timer: null, _raf: null, _active: new Set(), _held: new Map(),
    onBeat: null, onState: null,

    beatDur() { return 60 / (Store.project.bpm || 90); },
    songBeats() { return (Store.project.bars || 8) * 4; },
    current() {
      if (!this.playing) return this.playhead;
      const lin = this.startBeat + (Engine.now() - this.startTime) / this.beatDur();
      const len = this.songBeats();
      if (this.loopActive) return ((lin % len) + len) % len;
      return U.clamp(lin, 0, len);
    },
    linearBeat() {
      if (!this.playing) return this.playhead;
      return this.startBeat + (Engine.now() - this.startTime) / this.beatDur();
    },
    _emit() { if (this.onState) this.onState(); },

    async play(fromBeat) {
      if (this.playing) return;
      const ac = Engine.ac();
      try { await ac.resume(); } catch (_) {}
      Engine.sync();
      const bd = this.beatDur(), len = this.songBeats();
      fromBeat = U.clamp(fromBeat == null ? this.playhead : fromBeat, 0, len - 0.001);
      this.startTime = ac.currentTime + 0.09;
      this.startBeat = fromBeat;
      this._nextBeat = fromBeat;
      this.loopActive = !!Store.project.loop && !this.recording;
      this.playing = true;
      // partial audio clips that start before fromBeat
      for (const t of Store.project.tracks) {
        for (const c of t.clips || []) {
          if (c.type !== 'audio' || c.mute) continue;
          const cb = Store.clipDurBeats(c);
          if (fromBeat > c.start + 0.01 && fromBeat < c.start + cb - 0.01) {
            const strip = Engine.liveStrip(t.id);
            if (!strip) continue;
            const h = Engine.scheduleAudioClip(ac, strip.input, t, c, this.startTime, bd, Engine.liveGraph().buses, (fromBeat - c.start) * bd);
            if (h) this._trackHandle(h);
          }
        }
      }
      clearInterval(this._timer);
      this._timer = setInterval(() => this._tick(), 25);
      this._tick();
      cancelAnimationFrame(this._raf);
      const raf = () => {
        if (!this.playing) return;
        const lin = this.linearBeat(), len2 = this.songBeats();
        if (!this.loopActive && lin >= len2) { this._finishAtEnd(); return; }
        const beat = this.current();
        if (this.onBeat) this.onBeat(beat);
        this._raf = requestAnimationFrame(raf);
      };
      this._raf = requestAnimationFrame(raf);
      this._emit();
    },

    _trackHandle(h) {
      if (!h) return;
      this._active.add(h);
      if (this._active.size > 600) {
        const arr = Array.from(this._active);
        this._active = new Set(arr.slice(arr.length - 200));
      }
    },

    _finishAtEnd() {
      if (this.recording) this.endRec();
      this._stopInternal(true);
    },

    _stopInternal(resetToZero) {
      clearInterval(this._timer); this._timer = null;
      cancelAnimationFrame(this._raf); this._raf = null;
      this._active.forEach(h => { try { if (h && h.stop) h.stop(); else if (h && h.kill) h.kill(); } catch (_) {} });
      this._active.clear();
      this.playing = false; this.loopActive = false;
      if (resetToZero) this.playhead = 0;
      this._emit();
      if (this.onBeat) this.onBeat(this.playhead);
    },

    pause() {
      if (!this.playing) return;
      const beat = this.current();
      if (this.recording) this.endRec();
      this.playhead = U.clamp(beat, 0, this.songBeats() - 0.001);
      this._stopInternal(false);
    },

    toggle() { if (this.playing) this.pause(); else this.play(this.playhead); },
    home() { if (this.playing) this.pause(); this.playhead = 0; this._emit(); if (this.onBeat) this.onBeat(0); },
    seek(beat) {
      const len = this.songBeats();
      beat = U.clamp(beat, 0, len - 0.001);
      if (this.playing) { const wasRec = this.recording; if (wasRec) this.endRec(); this.pause(); this.playhead = beat; this.play(beat); }
      else { this.playhead = beat; this._emit(); if (this.onBeat) this.onBeat(beat); }
    },

    swingShift(note, clip) {
      const sw = U.clamp(Store.project.swing || 0, 0, 0.6);
      if (sw <= 0) return 0;
      const st = (note.start || 0) + ((clip && clip.start) || 0); // absolute beat so clips starting off-bar keep swing phase
      return (Math.round(st * 4) % 2 === 1) ? sw * 0.5 * (this.beatDur() / 4) : 0;
    },

    _tick() {
      if (!this.playing) return;
      const ac = Engine.ctx; if (!ac) return;
      const bd = this.beatDur(), len = this.songBeats();
      const w1 = this.startBeat + (ac.currentTime + 0.16 - this.startTime) / bd;
      if (w1 <= this._nextBeat) return;
      this._scheduleRange(Math.max(this._nextBeat, this.startBeat), w1);
      this._nextBeat = w1;
    },

    _scheduleRange(w0, w1) {
      const ac = Engine.ctx; if (!ac) return;
      const bd = this.beatDur(), len = this.songBeats(), loop = this.loopActive;
      const graph = Engine.liveGraph(); if (!graph) return;
      const tracks = Store.project.tracks;
      for (const track of tracks) {
        const strip = graph.strips.get(track.id);
        if (!strip) continue;
        for (const clip of track.clips || []) {
          if (clip.mute) continue;
          if (clip.type === 'audio') {
            const base = clip.start;
            const durBeats = Store.clipDurBeats(clip);
            if (loop) {
              const k0 = Math.floor((w0 - base) / len);
              for (let k = k0; k <= k0 + 1; k++) {
                const t = base + k * len;
                if (t >= w0 && t < w1 && t >= this.startBeat - 1e-6) {
                  const when = this.startTime + (t - this.startBeat) * bd;
                  const songT = ((t % len) + len) % len;
                  const maxDur = Math.min((len - songT) * bd, durBeats * bd);
                  const h = Engine.scheduleAudioClip(ac, strip.input, track, clip, when, bd, graph.buses, 0, maxDur);
                  this._trackHandle(h);
                }
              }
            } else {
              const t = base;
              if (t >= w0 && t < w1 && t >= this.startBeat - 1e-6 && t < len) {
                const when = this.startTime + (t - this.startBeat) * bd;
                const h = Engine.scheduleAudioClip(ac, strip.input, track, clip, when, bd, graph.buses, 0, (len - t) * bd);
                this._trackHandle(h);
              }
            }
            continue;
          }
          if (this.recording && track.id === this.recTrackId && clip.id === this.recClipId) continue; // live-played
          for (const note of clip.notes || []) {
            if (note.start < 0) continue;
            const base = clip.start + note.start;
            const sw = this.swingShift(note, clip);
            const sched = (t, songT) => {
              if (t < w0 || t >= w1 || t < this.startBeat - 1e-6) return;
              if (!loop && songT >= len) return;
              const when = this.startTime + (t - this.startBeat) * bd + sw;
              if (when < ac.currentTime - 0.02) return;
              let durBeats = Math.min(note.dur == null ? 0.25 : note.dur, Math.max(0.03, len - songT));
              const durSec = Math.max(0.03, durBeats * bd);
              const vel = note.vel == null ? 0.8 : note.vel;
              let h;
              if (track.type === 'drum') {
                const pad = U.clamp(Math.round(note.pitch) - 36, 0, 15);
                h = Engine.playDrumAt(ac, strip.input, track, pad, vel, when, {});
              } else {
                h = Engine.triggerTrack(ac, strip.input, track, note.pitch, vel, when, durSec, false);
              }
              this._trackHandle(h);
            };
            if (loop) {
              const k0 = Math.floor((w0 - base) / len);
              for (let k = k0; k <= k0 + 2; k++) {
                const t = base + k * len;
                if (t >= w1) break;
                const songT = ((t % len) + len) % len;
                sched(t, songT);
              }
            } else {
              sched(base, base);
            }
          }
        }
      }
      // metronome click
      if (Store.project.metronome) {
        const b0 = Math.ceil(w0 - 1e-6), b1 = Math.floor(w1 - 1e-6);
        for (let b = b0; b <= b1; b++) {
          if (!loop && b >= len) break;
          if (b < this.startBeat - 1e-6) continue;
          const when = this.startTime + (b - this.startBeat) * bd;
          if (when < ac.currentTime - 0.01) continue;
          click(ac, when, b % 4 === 0);
        }
      }
    },

    /* ---------- live recording ---------- */
    _armRec(track, mode, beat) {
      // one history snapshot per recording take (all notes captured inside are batched)
      if (window.Undo) { Undo.mark(); Undo.suspend++; }
      beat = Math.max(0, isFinite(+beat) ? +beat : 0);
      this.recording = true;
      this.recMode = mode;
      this.recTrackId = track.id;
      this.recStartBeat = beat;
      this.recCount = 0;
      const existing = track.clips.find(c => c.type !== 'audio' && !c.mute && beat >= c.start - 1e-6 && beat < c.start + c.length - 1e-6);
      if (existing) { this.recClipId = existing.id; this.recNewClip = false; }
      else {
        const clip = Store.ensureClipAt(track, beat, 4);
        this.recClipId = clip.id;
        this.recNewClip = true;
      }
      this._held.clear();
      // loop is disabled while recording so playback runs to the end
      if (this.playing) this.loopActive = false;
      this._emit();
      // let the active view paint the live recording clip / notes immediately
      if (window.App && App.refreshVisible) { try { App.refreshVisible(); } catch (_) {} }
    },

    /** Toggle recording. `ctxInfo` = {type:'midi'|'drum'|'mic', track} from App.recordContext() */
    async toggleRec(ctxInfo) {
      if (this.recording || (window.Mic && Mic.isRecording())) {
        if (this.recording) this.endRec();
        if (window.Mic && Mic.isRecording()) Mic.stop();
        return;
      }
      if (!ctxInfo) return;
      if (ctxInfo.type === 'mic') { if (window.Mic) Mic.start(); return; }
      const track = ctxInfo.track;
      if (!track) return;
      const mode = ctxInfo.type === 'drum' || track.type === 'drum' ? 'drum' : 'midi';
      if (!this.playing) {
        const from = this.playhead;
        await this.play(from);
        this._armRec(track, mode, from);
      } else {
        const b = Math.max(0, this.linearBeat());
        this._armRec(track, mode, b);
      }
    },

    /** Direct start of MIDI recording into given track (used by piano/arrange REC) */
    async startRecOn(track) {
      if (this.recording) return;
      const mode = track.type === 'drum' ? 'drum' : 'midi';
      if (!this.playing) {
        const from = this.playhead;
        await this.play(from);
        this._armRec(track, mode, from);
      } else {
        this._armRec(track, mode, Math.max(0, this.linearBeat()));
      }
    },

    /** Add a recorded note into the active take (clamped ≥ 0 beat) + bump the live counter. */
    _addRecNote(track, pitch, absBeat, dur, vel) {
      if (!this.recording || !track) return null;
      const n = Store.addNote(track, this.recClipId, Math.max(0, absBeat || 0), pitch, dur, vel);
      if (n) {
        this.recCount++;
        if (window.App && App.updateRecPill) { try { App.updateRecPill(); } catch (_) {} }
      }
      return n;
    },

    endRec() {
      if (!this.recording) return;
      const track = Store.track(this.recTrackId);
      const beat = Math.max(0, this.linearBeat());
      // flush held notes
      if (track && this.recMode === 'midi') {
        for (const [key, h] of Array.from(this._held.entries())) {
          const pitch = +key.split('|')[1];
          const dur = U.clamp(beat - Math.max(0, h.beat), 0.05, 16);
          this._addRecNote(track, pitch, Math.max(0, h.beat), dur, h.vel);
        }
      }
      this._held.clear();
      if (track) {
        const clip = track.clips.find(c => c.id === this.recClipId);
        if (clip) {
          if (this.recNewClip && (!clip.notes || clip.notes.length === 0)) {
            // drop empty auto-created clip
            track.clips = track.clips.filter(c => c.id !== clip.id);
          } else if (this.recNewClip) {
            Store.fitClip(clip);
          }
        }
      }
      const saved = this.recCount;
      this.recording = false; this.recMode = null;
      this.touchAfterRec = true;
      if (window.Undo && Undo.suspend > 0) Undo.suspend--;
      Store.touch();
      this._emit();
      if (track) {
        if (saved > 0) U.toast('● ' + saved + '개 음을 ' + track.name + ' 트랙에 저장했어요');
        else U.toast('녹음 종료 — 기록된 음이 없어요');
      }
      // repaint Arrange / Roll so the finished clip replaces the live-recording overlay
      if (window.App && App.refreshVisible) { try { App.refreshVisible(); } catch (_) {} }
      if (window.App && App.updateRecPill) { try { App.updateRecPill(); } catch (_) {} }
    },

    noteOn(track, pitch, vel) {
      if (!this.recording || this.recMode !== 'midi' || !track || track.id !== this.recTrackId) return;
      const key = track.id + '|' + Math.round(pitch);
      const beat = Math.max(0, this.linearBeat());
      // repeating the same held key replaces its start beat (no stuck duplicate)
      this._held.set(key, { beat, vel: vel == null ? 0.8 : vel });
    },
    noteOff(track, pitch) {
      if (!this.recording || this.recMode !== 'midi' || !track || track.id !== this.recTrackId) return;
      const key = track.id + '|' + Math.round(pitch);
      const h = this._held.get(key);
      if (!h) return;
      this._held.delete(key);
      const b = Math.max(0, this.linearBeat());
      const dur = U.clamp(b - Math.max(0, h.beat), 0.05, 16);
      this._addRecNote(track, pitch, Math.max(0, h.beat), dur, h.vel);
    },
    drumHit(track, pad, vel, beatOverride) {
      if (!this.recording || this.recMode !== 'drum' || !track || track.id !== this.recTrackId) return;
      const b = beatOverride != null ? Math.max(0, beatOverride) : Math.max(0, this.linearBeat());
      const step = Store.ui.autoQuantize ? 0.25 : 0.01;
      const pos = Math.round(b / step) * step;
      this._addRecNote(track, 36 + U.clamp(pad, 0, 15), pos, 0.25, vel == null ? 0.8 : vel);
    },
  };

  function click(ac, when, accent) {
    // warm wooden woodblock click — soft triangle/sine body, lowpass 2.4kHz, routed cleanly to ac.destination
    if (Engine.softClick) { Engine.softClick(ac, when, accent, ac.destination); return; }
    try {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = accent ? 920 : 680;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(0.14, when + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0005, when + 0.045);
      o.connect(g); g.connect(ac.destination);
      o.start(when); o.stop(when + 0.07);
    } catch (_) {}
  }

  window.Transport = T;
})();
