/* JJ:AM DAW — transport.js : playback scheduler, full-song + custom cycle-region looping,
   live MIDI/drum recording with Overdub(쌓기) / Takes(테이크) loop recording. */
(function () {
  'use strict';
  const U = window.U;

  function mod(a, n) { return ((a % n) + n) % n; }

  const T = {
    playing: false, recording: false, recMode: null, recTrackId: null, recClipId: null,
    recNewClip: false, recStartBeat: 0, recCount: 0,
    recLoopMode: null, recTake: 1, recPass: 1, _playableRec: null, _recIter: 0,
    startTime: 0, startBeat: 0, playhead: 0, loopActive: false,
    _nextBeat: 0, _timer: null, _raf: null, _active: new Set(), _held: new Map(),
    onBeat: null, onState: null,

    beatDur() { return 60 / (Store.project.bpm || 90); },
    songBeats() { return (Store.project.bars || 8) * 4; },

    /** v6: active loop window — custom cycle region when enabled, else the whole song. */
    loopRange() {
      const p = Store.project;
      const bars = p.bars || 8;
      const lr = p && p.loopRegion;
      if (lr && lr.enabled) {
        const s = U.clamp(lr.startBar | 0, 0, bars - 1);
        const e = U.clamp(lr.endBar | 0, s, bars - 1);
        return { a: s * 4, b: (e + 1) * 4, L: (e - s + 1) * 4, startBar: s, endBar: e };
      }
      return { a: 0, b: bars * 4, L: bars * 4, startBar: 0, endBar: bars - 1 };
    },
    /** Map any song beat into the active loop window. */
    normBeat(beat) {
      const len = this.songBeats();
      beat = U.clamp(+beat || 0, 0, len);
      if (!this.loopActive) return beat;
      const rg = this.loopRange();
      return rg.a + mod(beat - rg.a, rg.L);
    },
    /** v6: loop-recording mode for this take — explicit 쌓기/테이크, or smart default (drums/MIDI=overdub · mic=takes). */
    loopKind(mode) {
      const v = Store.ui.recLoopMode;
      if (v === 'overdub' || v === 'takes') return v;
      return mode === 'mic' ? 'takes' : 'overdub';
    },

    current() {
      if (!this.playing) return this.playhead;
      const lin = this.linearBeat();
      if (this.loopActive) { const rg = this.loopRange(); return rg.a + mod(lin - rg.a, rg.L); }
      return U.clamp(lin, 0, this.songBeats());
    },
    linearBeat() {
      if (!this.playing) return this.playhead;
      const lin = this.startBeat + (Engine.now() - this.startTime) / this.beatDur();
      return Math.max(this.startBeat, lin);
    },
    /** Song beat (wrapped inside the loop window while looping) for any linear beat — used by live recording. */
    recBeatAt(lin) {
      if (this.loopActive) { const rg = this.loopRange(); return rg.a + mod(Math.max(this.startBeat, lin) - rg.a, rg.L); }
      return U.clamp(lin, 0, Math.max(0, this.songBeats() - 0.001));
    },
    recBeatNow() { return this.recBeatAt(this.linearBeat()); },
    _iterAt(lin) {
      if (!this.loopActive) return 0;
      const rg = this.loopRange();
      return Math.floor((lin - rg.a) / rg.L + 1e-9);
    },
    _emit() { if (this.onState) this.onState(); },

    async play(fromBeat) {
      if (this.playing) return;
      const ac = Engine.ac();
      // v7: synchronous unlock inside the user gesture (iOS Safari / Home Screen PWA needs this before any await)
      try { if (Engine.unlock) Engine.unlock(); } catch (_) {}
      try {
        if (ac.state !== 'running' && ac.resume) {
          // never let a stalled resume() promise hang playback — race with a short timeout
          await Promise.race([ac.resume().catch(() => {}), new Promise(res => setTimeout(res, 250))]);
        }
      } catch (_) {}
      Engine.sync();
      if (ac.state !== 'running') {
        U.toast('오디오가 아직 잠겨 있어요 — 화면을 한 번 탭하면 재생이 바로 이어져요');
      }
      const bd = this.beatDur(), len = this.songBeats();
      let fb = U.clamp(fromBeat == null ? this.playhead : fromBeat, 0, len - 0.001);
      this.loopActive = !!Store.project.loop;
      if (this.loopActive) fb = this.normBeat(fb);
      this.startTime = ac.currentTime + 0.09;
      this.startBeat = fb;
      this._nextBeat = fb;
      this.playing = true;
      this._recIter = this.loopActive ? this._iterAt(fb) : 0;
      // partial audio clips that start before fromBeat
      const rg0 = this.loopRange();
      for (const t of Store.project.tracks) {
        for (const c of t.clips || []) {
          if (c.type !== 'audio' || c.mute) continue;
          const cb = Store.clipDurBeats(c);
          if (fb > c.start + 0.01 && fb < c.start + cb - 0.01) {
            const strip = Engine.liveStrip(t.id);
            if (!strip) continue;
            const songEnd = Math.min(this.loopActive ? rg0.b : len, c.start + cb);
            const maxDur = Math.max(0.02, (songEnd - fb) * bd);
            const h = Engine.scheduleAudioClip(ac, strip.input, t, c, this.startTime, bd, Engine.liveGraph().buses, (fb - c.start) * bd, maxDur);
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
        this._checkWrap();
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
      this._acFrozenSince = 0; this._acLastTime = null; this._stallWarned = false;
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
      // v7: iOS AudioContext watchdog — if context is suspended/interrupted (frozen currentTime), kick resume and tell the user honestly
      const nowW = (window.performance ? performance.now() : Date.now());
      if (ac.currentTime !== this._acLastTime) {
        this._acLastTime = ac.currentTime;
        this._acFrozenSince = 0;
        if (this._stallWarned) {
          this._stallWarned = false;
          if (window.U) U.toast('오디오 다시 켜짐 — 재생이 이어져요');
        }
      } else if (!this._acFrozenSince) {
        this._acFrozenSince = nowW;
      }
      const frozen = ac.state !== 'running' || (this._acFrozenSince && nowW - this._acFrozenSince > 120);
      if (frozen) {
        try { if (ac.resume) { const pr = ac.resume(); if (pr && pr.catch) pr.catch(() => {}); } } catch (_) {}
        if (!this._stallWarned && nowW - (this._acFrozenSince || nowW) > 240) {
          this._stallWarned = true;
          if (window.U) U.toast('오디오가 일시정지됐어요 — 화면을 한 번 탭하면 소리와 재생이 이어져요');
          if (window.App && App.updateTransport) { try { App.updateTransport(); } catch (_) {} }
        }
        return; // don't schedule ahead while the audio clock is frozen
      }
      const bd = this.beatDur();
      // v9: 0.24s lookahead (was 0.16s) — survives brief main-thread hiccups on mobile Safari without dropping notes
      const w1 = this.startBeat + (ac.currentTime + 0.24 - this.startTime) / bd;
      if (w1 <= this._nextBeat) return;
      try {
        this._scheduleRange(Math.max(this._nextBeat, this.startBeat), w1);
        this._nextBeat = w1;
        this._checkWrap();
      } catch (e) {
        // a bad clip/kit must never kill the transport loop
        try { console.warn('JJ:AM schedule error', e); } catch (_) {}
      }
    },

    _scheduleRange(w0, w1) {
      const ac = Engine.ctx; if (!ac) return;
      const bd = this.beatDur(), len = this.songBeats(), loop = this.loopActive;
      const rg = this.loopRange();
      const la = rg.a, lb = rg.b, L = rg.L;
      const graph = Engine.liveGraph(); if (!graph) return;
      const tracks = Store.project.tracks;
      for (const track of tracks) {
        const strip = graph.strips.get(track.id);
        if (!strip) continue;
        for (const clip of track.clips || []) {
          if (clip.mute) continue;
          const isRecClip = this.recording && track.id === this.recTrackId && clip.id === this.recClipId;
          if (clip.type === 'audio') {
            const base = clip.start;
            const durBeats = Store.clipDurBeats(clip);
            if (loop) {
              // clip starts inside the loop window → repeats at base + k·L, trimmed at the loop end
              if (base >= la - 1e-6 && base < lb - 1e-6) {
                const k0 = Math.floor((w0 - base) / L);
                for (let k = k0; k <= k0 + 2; k++) {
                  const t = base + k * L;
                  if (t >= w1) break;
                  if (t < w0 || t < this.startBeat - 1e-6) continue;
                  const when = this.startTime + (t - this.startBeat) * bd;
                  if (when < ac.currentTime - 0.02) continue;
                  const maxDur = Math.min(Math.max(0.02, (lb - base) * bd), durBeats * bd);
                  const h = Engine.scheduleAudioClip(ac, strip.input, track, clip, when, bd, graph.buses, 0, maxDur);
                  this._trackHandle(h);
                }
              }
              // clip started before the window but still sounds across the loop start → play the tail on every pass
              if (base < la - 1e-6 && base + durBeats > la + 0.01) {
                const kStart = Math.ceil((Math.max(w0, this.startBeat + 1e-6) - la) / L - 1e-9);
                for (let k = kStart; k < kStart + 4; k++) {
                  const t = la + k * L;
                  if (t >= w1) break;
                  if (t < w0 || t <= this.startBeat + 1e-6) continue;
                  const when = this.startTime + (t - this.startBeat) * bd;
                  if (when < ac.currentTime - 0.02) continue;
                  const offsetExtra = (la - base) * bd;
                  const remaining = Math.max(0, (base + durBeats - la) * bd);
                  const maxDur = Math.min(L * bd, remaining);
                  if (maxDur <= 0.03) continue;
                  const h = Engine.scheduleAudioClip(ac, strip.input, track, clip, when, bd, graph.buses, offsetExtra, maxDur);
                  this._trackHandle(h);
                }
              }
            } else {
              const t = base;
              if (t >= w0 && t < w1 && t >= this.startBeat - 1e-6 && t < len) {
                const when = this.startTime + (t - this.startBeat) * bd;
                const h = Engine.scheduleAudioClip(ac, strip.input, track, clip, when, bd, graph.buses, 0, Math.max(0.02, (len - t) * bd));
                this._trackHandle(h);
              }
            }
            continue;
          }
          const notes = clip.notes || [];
          for (let ni = 0; ni < notes.length; ni++) {
            const note = notes[ni];
            if (note.start < 0) continue;
            // v6: during a take, live-played notes aren't echoed; overdub plays back only notes committed on earlier passes
            if (isRecClip) {
              if (this.recLoopMode !== 'overdub' || !this._playableRec || !this._playableRec.has(note.id)) continue;
            }
            const base = clip.start + note.start;
            const sw = this.swingShift(note, clip);
            const limitEnd = loop ? lb : len;
            const sched = (t, songT) => {
              if (t < w0 || t >= w1 || t < this.startBeat - 1e-6) return;
              if (!loop && songT >= len) return;
              const when = this.startTime + (t - this.startBeat) * bd + sw;
              if (when < ac.currentTime - 0.02) return;
              const durBeats = Math.min(note.dur == null ? 0.25 : note.dur, Math.max(0.03, limitEnd - songT));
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
              if (base < la - 1e-6 || base >= lb - 1e-6) continue; // only events inside the cycle region
              const k0 = Math.floor((w0 - base) / L);
              for (let k = k0; k <= k0 + 2; k++) {
                const t = base + k * L;
                if (t >= w1) break;
                if (t < w0) continue;
                sched(t, base);
              }
            } else {
              sched(base, base);
            }
          }
        }
      }
      // metronome click
      if (Store.project.metronome) {
        if (loop) {
          for (let s = la; s < lb - 1e-6; s += 1) {
            const k0 = Math.floor((w0 - s) / L);
            for (let k = k0; k <= k0 + 1; k++) {
              const t = s + k * L;
              if (t >= w1) break;
              if (t < w0 || t < this.startBeat - 1e-6) continue;
              const when = this.startTime + (t - this.startBeat) * bd;
              if (when < ac.currentTime - 0.01) continue;
              click(ac, when, Math.round(s) % 4 === 0);
            }
          }
        } else {
          const b0 = Math.ceil(w0 - 1e-6), b1 = Math.floor(w1 - 1e-6);
          for (let b = b0; b <= b1; b++) {
            if (b >= len) break;
            if (b < this.startBeat - 1e-6) continue;
            const when = this.startTime + (b - this.startBeat) * bd;
            if (when < ac.currentTime - 0.01) continue;
            click(ac, when, b % 4 === 0);
          }
        }
      }
    },

    /* ---------- live recording ---------- */
    _nextTakeNo(track) {
      let mx = 0;
      for (const c of track.clips || []) if (c.take) mx = Math.max(mx, c.take | 0);
      return mx + 1;
    },
    _buildPlayableSet() {
      const track = Store.track(this.recTrackId); if (!track) return new Set();
      const clip = track.clips.find(c => c.id === this.recClipId); if (!clip) return new Set();
      return new Set((clip.notes || []).map(n => n.id));
    },

    _armRec(track, mode, beat) {
      // one history snapshot per recording take (all notes captured inside are batched)
      if (window.Undo) { Undo.mark(); Undo.suspend++; }
      beat = Math.max(0, isFinite(+beat) ? +beat : 0);
      this.recording = true;
      this.recMode = mode;
      this.recTrackId = track.id;
      this.recCount = 0;
      this.recPass = 1; this.recTake = 1; this.recNewClip = false;
      this.recLoopMode = this.loopActive ? this.loopKind(mode) : 'overdub';
      const rg = this.loopRange();
      if (this.loopActive) beat = this.normBeat(beat);
      this.recStartBeat = beat;
      if (this.loopActive && this.recLoopMode === 'takes') {
        // v6 Takes: every loop pass gets its own labeled take clip
        this.recTake = this._nextTakeNo(track);
        const clip = Store.addClip(track, rg.a, rg.L, { name: 'Take ' + this.recTake, noExpand: true });
        clip.take = this.recTake;
        this.recClipId = clip.id;
        this.recNewClip = true;
        this._playableRec = new Set();
      } else {
        const existing = track.clips.find(c => c.type !== 'audio' && !c.mute && beat >= c.start - 1e-6 && beat < c.start + c.length - 1e-6);
        if (existing) { this.recClipId = existing.id; this.recNewClip = false; }
        else {
          let clip;
          if (this.loopActive) clip = Store.addClip(track, rg.a, rg.L, { name: track.type === 'drum' ? '비트' : '', noExpand: true });
          else clip = Store.ensureClipAt(track, beat, 4);
          this.recClipId = clip.id;
          this.recNewClip = true;
        }
        // v6 Overdub: notes already in the take play back from pass 2 on
        this._playableRec = this._buildPlayableSet();
      }
      this._held.clear();
      this._recIter = this.loopActive ? this._iterAt(this.linearBeat()) : 0;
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
        this._armRec(track, mode, this.startBeat);
      } else {
        this._armRec(track, mode, this.current());
      }
    },

    /** Direct start of MIDI recording into given track (used by piano/arrange REC) */
    async startRecOn(track) {
      if (this.recording) return;
      const mode = track.type === 'drum' ? 'drum' : 'midi';
      if (!this.playing) {
        const from = this.playhead;
        await this.play(from);
        this._armRec(track, mode, this.startBeat);
      } else {
        this._armRec(track, mode, this.current());
      }
    },

    /** Add a recorded note into the active take + bump the live counter. */
    _addRecNote(track, pitch, absBeat, dur, vel) {
      if (!this.recording || !track) return null;
      const n = Store.addNote(track, this.recClipId, Math.max(0, absBeat || 0), pitch, dur, vel);
      if (n) {
        this.recCount++;
        if (window.App && App.updateRecPill) { try { App.updateRecPill(); } catch (_) {} }
      }
      return n;
    },

    /** v6: called when the playhead wraps around the loop boundary while recording. */
    _onLoopWrap() {
      const track = Store.track(this.recTrackId); if (!track) return;
      const rg = this.loopRange();
      // MIDI take safety: commit held notes at the loop end, then keep holding them from the loop start on the next pass
      if (this.recMode === 'midi' && this._held.size) {
        for (const [key, h] of Array.from(this._held.entries())) {
          const pitch = +key.split('|')[1];
          const dur = U.clamp(rg.b - Math.max(0, h.beat), 0.05, 16);
          this._addRecNote(track, pitch, Math.max(0, h.beat), dur, h.vel);
          h.beat = rg.a;
        }
      }
      if (this.recLoopMode === 'takes') {
        const cur = track.clips.find(c => c.id === this.recClipId);
        if (cur) {
          if (!cur.notes || cur.notes.length === 0) {
            // nothing played this pass — drop the empty take and keep the number
            track.clips = track.clips.filter(c => c.id !== cur.id);
          } else {
            if (this.recNewClip) Store.fitClip(cur);
            if (cur.length < Math.min(128, rg.L)) cur.length = Math.min(128, rg.L);
            cur.mute = true; // auto-mute the finished take
          }
        }
        const n = this._nextTakeNo(track);
        const clip = Store.addClip(track, rg.a, rg.L, { name: 'Take ' + n, noExpand: true });
        clip.take = n;
        this.recClipId = clip.id; this.recNewClip = true; this.recTake = n;
        this._playableRec = new Set();
        this.recPass = (this.recPass || 1) + 1;
        Store.touch();
        if (window.App && window.App.refreshVisible) { try { App.refreshVisible(); } catch (_) {} }
        U.toast('🔁 패스 ' + this.recPass + ' · Take ' + n + ' 시작 (이전 테이크 자동 음소거)');
      } else {
        // Overdub: same clip continues — notes from earlier passes play back immediately on the next pass
        const cur = track.clips.find(c => c.id === this.recClipId);
        if (!cur) return;
        if (this.recNewClip && rg.L > 0) cur.length = Math.min(128, Math.max(cur.length, rg.L));
        this._playableRec = new Set((cur.notes || []).map(nn => nn.id));
        this.recPass = (this.recPass || 1) + 1;
      }
    },

    _checkWrap() {
      if (!this.playing) return;
      if (!this.loopActive) { if (this.recording) this._recIter = 0; return; }
      const it = this._iterAt(this.linearBeat());
      if (it <= (this._recIter | 0)) return;
      this._recIter = it;
      if (this.recording) this._onLoopWrap();
    },

    endRec() {
      if (!this.recording) return;
      const track = Store.track(this.recTrackId);
      const beat = this.recBeatNow();
      // flush held notes
      if (track && this.recMode === 'midi') {
        for (const [key, h] of Array.from(this._held.entries())) {
          const pitch = +key.split('|')[1];
          const hs = Math.max(0, h.beat);
          const dur = U.clamp(beat >= hs ? beat - hs : 0.05, 0.05, 16);
          this._addRecNote(track, pitch, hs, dur, h.vel);
        }
      }
      this._held.clear();
      if (track) {
        const clip = track.clips.find(c => c.id === this.recClipId);
        if (clip) {
          if (this.recNewClip && (!clip.notes || clip.notes.length === 0)) {
            // drop empty auto-created clip
            track.clips = track.clips.filter(c => c.id !== clip.id);
          } else {
            if (this.recNewClip) Store.fitClip(clip);
            if (this.loopActive && this.recLoopMode === 'takes') {
              const rg = this.loopRange();
              if (clip.length < Math.min(128, rg.L)) clip.length = Math.min(128, rg.L);
            }
          }
        }
      }
      const saved = this.recCount;
      this.recording = false; this.recMode = null; this.recLoopMode = null; this._playableRec = null; this._recIter = 0;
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
      const beat = this.recBeatNow();
      // repeating the same held key replaces its start beat (no stuck duplicate)
      this._held.set(key, { beat, vel: vel == null ? 0.8 : vel });
    },
    noteOff(track, pitch) {
      if (!this.recording || this.recMode !== 'midi' || !track || track.id !== this.recTrackId) return;
      const key = track.id + '|' + Math.round(pitch);
      const h = this._held.get(key);
      if (!h) return;
      this._held.delete(key);
      const b = this.recBeatNow();
      const dur = U.clamp(b - Math.max(0, h.beat), 0.05, 16);
      this._addRecNote(track, pitch, Math.max(0, h.beat), dur, h.vel);
    },
    drumHit(track, pad, vel, beatOverride) {
      if (!this.recording || this.recMode !== 'drum' || !track || track.id !== this.recTrackId) return;
      const b = beatOverride != null ? Math.max(0, beatOverride) : this.recBeatNow();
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
