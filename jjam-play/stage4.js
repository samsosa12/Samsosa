// JJ:AM Remaster · Stage 4 (19~24, 28~29, 31, 37~40 + steering HUD/rail/quest/chord)
// Additive layer loaded last. Keeps Stage 1~3 systems intact.
'use strict';

const FREE_MODE = true;
window.FREE_MODE = true;

const S4 = { lastT: 0, lastRadar: 0, lastQuick: 0, boot: false };
// 41 · ramp momentum + board tilt state (read by world.js move & stage4Frame)
const RAMP4 = { speed: 0, dx: 0, dz: 0, gm: 0 };
const TILT4 = { p: 0, r: 0 };
const SPD4 = { v: 0, last: 0 };
const tr4 = (a, b) => tr(a, b);
const clamp4 = (x, a, b) => Math.max(a, Math.min(b, x));

// ─────────────────────────────────────────────────────────────────────────────
// 39 · Mobile long-press tooltip + ? help overlay (warm gold "official" look)
// ─────────────────────────────────────────────────────────────────────────────
const TIP4 = { timer: 0, fired: false, down: null, reset: 0 };
function tipText4(el) {
  if (!el) return '';
  return String(el.dataset?.tip4 || el.getAttribute?.('title') || el.getAttribute?.('aria-label') || el.dataset?.hm || '').trim();
}
function showTip4(el, x, y) {
  const txt = tipText4(el); if (!txt) return;
  let tip = $('tip4');
  if (!tip) { tip = document.createElement('div'); tip.id = 'tip4'; document.body.append(tip); }
  tip.textContent = txt; tip.classList.add('show');
  const r = tip.getBoundingClientRect ? { width: Math.min(280, txt.length * 13 + 24) } : { width: 200 };
  tip.style.left = clamp4(x, 10, innerWidth - 10) + 'px';
  tip.style.top = Math.max(10, y - 52) + 'px';
  tip.style.transform = x < 110 ? 'translate(-10%,0)' : x > innerWidth - 110 ? 'translate(-90%,0)' : 'translate(-50%,0)';
  clearTimeout(TIP4.reset);
  TIP4.reset = setTimeout(() => { hideTip4(); }, 2200);
}
function hideTip4() { const t = $('tip4'); if (t) t.classList.remove('show'); }
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return;
  const el = e.target.closest && e.target.closest('button,[role=button],[data-tip4]');
  if (!el) return;
  const txt = tipText4(el); if (!txt) return;
  TIP4.down = { el, x: e.clientX, y: e.clientY };
  clearTimeout(TIP4.timer);
  TIP4.timer = setTimeout(() => {
    TIP4.fired = true; showTip4(el, e.clientX, e.clientY);
    try { navigator.vibrate?.(6); } catch (x) {}
  }, 400);
}, true);
document.addEventListener('pointermove', e => {
  if (TIP4.down && Math.hypot(e.clientX - TIP4.down.x, e.clientY - TIP4.down.y) > 14) { clearTimeout(TIP4.timer); TIP4.down = null; }
  if (TIP4.fired) hideTip4();
}, true);
const endTip4Handler = () => {
  clearTimeout(TIP4.timer);
  if (TIP4.down) TIP4.down = null;
  if (TIP4.fired) setTimeout(() => { hideTip4(); }, 900);
  setTimeout(() => { TIP4.fired = false; }, 420);
};
document.addEventListener('pointerup', endTip4Handler, true);
document.addEventListener('pointercancel', endTip4Handler, true);
document.addEventListener('click', e => { if (TIP4.fired) { e.preventDefault(); e.stopPropagation(); } }, true);

const HELP4 = {
  hud: [
    ['내 정보', '코인·인벤토리·펫 성장·타이틀 스탯'],
    ['● 코인', '이벤트 보상·오늘의 기록'],
    ['◉ 레이더', '내 위치·NPC·퀘스트 방향 · 탭하면 전체 지도(M)'],
    ['? 도움말', '이 버튼 설명 열기'],
    ['☰ 메뉴', '우편·가방·설정·사진·녹화·도구·리플레이 전부'],
    ['스틱', '걷기 (PC는 WASD)'],
    ['퀵바', '마이크 · 포즈 · 스프레이 · 피아노 · 트랙'],
    ['점프/보드', '점프(꾹=차지) · 보드 타기(B)'],
    ['보드 액션', '보드 탈 때 오른손 위: 프리즈·제트팩'],
    ['채팅', '근처에 말 걸기 · 이번 접속 기록'],
    ['퀘스트', '도시·거리·방향·다음 할 일']
  ],
  daw: [
    ['▶ / ● REC', '재생·정지 / 4박 세고 녹음'],
    ['💾', '테이프에 프로젝트 저장'],
    ['✂ / 🗑 / 🔇', '클립 자르기 / 삭제 / 음소거'],
    ['↶ ↷', '되돌리기 · 다시 실행'],
    ['♩ 메트로놈', '박자 소리 켜기'],
    ['↓ WAV', '현재 곡을 WAV로 저장'],
    ['☑ 다중 선택', '여러 노트·클립 동시 선택'],
    ['격자 FREE', '스냅 간격 (Free·마디·박·1/8~1/32)'],
    ['트랙 | 피아노롤 | 믹서', '편집 화면 3단 전환'],
    ['✦ PRO', '스템 WAV · MIDI · 스윙 · 고스트 · 스케일 락 · Web MIDI'],
    ['＋ Master FX', '마스터 이펙트 4종 펼치기'],
    ['MASTER / PEAK', '전체 볼륨 · 한 줄 피크 미터'],
    ['◀ ▲ ▼ ▶', '선택 음표/코드 한 박자·반음 이동 (미리듣기)'],
    ['🔗 코드묶음', '같은 박자 화음을 통째로 선택해 이동'],
    ['‹ Cmaj7 › ＋코드', '코드를 넘겨 미리듣고 커서 위치에 화음 찍기'],
    ['− ＋ ALL', '피아노롤 확대·축소 · 전체 선택']
  ],
  dj: [
    ['EASY / PRO', '초보 모드 / 전체 조절 펼치기'],
    ['SYNC', '두 덱 BPM 맞추기'],
    ['AUTO MIX', '자동 크로스페이드'],
    ['DECK A/B ▶', '재생 / 일시정지'],
    ['CUT', '필터로 고음 다듬기'],
    ['BPM', '재생 속도 = 박자'],
    ['LO / MID / HI', '저음·중음·고음 조절 (PRO)'],
    ['ECHO / ROOM', '딜레이 · 리버브 (PRO)'],
    ['크로스페이더', 'A↔B 볼륨 이동'],
    ['● REC', 'DJ 세트 녹음'],
    ['♫ MPC / Dance', 'MPC 패드 · 댄스']
  ]
};
function help4(scope) {
  let sc = scope;
  if (!sc) sc = $('#djTop') ? 'dj' : ($('#deskBody') ? 'daw' : 'hud');
  const rows = (HELP4[sc] || HELP4.hud).map(([k, v]) => `<li><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join('');
  let el = $('help4');
  if (el) el.remove();
  el = document.createElement('div'); el.id = 'help4';
  el.innerHTML = `<div class="helpCard4"><div class="helpHead4"><b>? ${tr4('버튼 도움말', 'Button guide')} · ${sc === 'daw' ? 'DAW' : sc === 'dj' ? 'JAM DJ' : 'HUD'}</b><button type="button" aria-label="${tr4('닫기', 'Close')}" onclick="help4Close()">✕</button></div>
    <ul>${rows}</ul><p>${tr4('모바일: 버튼을 0.4초 꾹 누르면 한 줄 설명이 떠요. PC: 마우스를 올리면 표시돼.', 'Mobile: hold a button for 0.4s for a one-line tip. PC: hover shows the title.')}</p></div>`;
  el.addEventListener('pointerdown', e => { if (e.target === el) help4Close(); });
  document.body.append(el);
  if (sc === 'daw' && typeof deskPopup === 'function' && $('modal')?.open) {
    // keep inside modal context when possible
  }
}
function help4Close() { $('help4')?.remove(); }
window.addEventListener('keydown', e => { if (e.code === 'Escape' && $('help4')) { e.preventDefault(); e.stopPropagation(); help4Close(); } }, true);

// ─────────────────────────────────────────────────────────────────────────────
// 37 · Slim master bar: collapsible Master FX toggle + mini master in tracks/piano
// ─────────────────────────────────────────────────────────────────────────────
function toggleMasterFx4(btn) {
  const p = $('mxPresets'); if (!p) return;
  const open = p.hidden || !p.classList.contains('open');
  p.hidden = !open; p.classList.toggle('open', open);
  if (btn) { btn.classList.toggle('on', open); btn.setAttribute('aria-expanded', String(open)); btn.textContent = (open ? '−' : '＋') + ' FX'; }
}
function setMasterVol4(v) {
  fx.vol = clamp4(+v || 0, 0, 1.2); rack?.sync(); persistSong();
  const a = $('mxMiniVal4'); if (a) a.textContent = Math.round(fx.vol * 100) + '%';
  const b = $('mxMasterVal'); if (b) b.textContent = Math.round(fx.vol * 100) + '%';
  document.querySelectorAll('.mxMiniSl4 input,.mxMasterVol4 input,#mxMasterFader').forEach(inp => { if (Math.abs(+inp.value - fx.vol) > .001) inp.value = fx.vol; });
}
function toggleMasterMini4() { $('masterMini4')?.classList.toggle('open'); }
function syncMasterMini4() {
  const body = $('deskBody'); if (!body) return;
  const v = typeof dawView84 !== 'undefined' ? dawView84 : 'tracks';
  let row = $('masterMini4');
  if (!row) {
    row = document.createElement('div'); row.id = 'masterMini4'; row.className = 'masterMini4';
    row.innerHTML = `<button type=button class=mxMiniBtn4 onclick="toggleMasterMini4()" title="${tr4('전체 볼륨', 'Master volume')}">🔊 MASTER <b id=mxMiniVal4>${Math.round((fx.vol ?? .72) * 100)}%</b></button><label class=mxMiniSl4><input type=range min=0 max=1.2 step=.01 value=${fx.vol} oninput="setMasterVol4(+this.value)" aria-label="${tr4('마스터 볼륨', 'Master volume')}"></label>`;
    const bar = $('viewToggle84');
    if (bar && bar.parentElement) bar.after(row); else body.prepend(row);
  }
  row.hidden = true; // r9 · MASTER lives in the mixer's sticky master strip (no extra row above tracks/piano)
  const val = $('mxMiniVal4'); if (val) val.textContent = Math.round((fx.vol ?? .72) * 100) + '%';
  const rng = row.querySelector('input'); if (rng && Math.abs(+rng.value - (fx.vol ?? .72)) > .001) rng.value = fx.vol;
}
const applyDawView84Orig4 = window.applyDawView84;
window.applyDawView84 = function (r) {
  applyDawView84Orig4(r);
  try { syncMasterMini4(); } catch (e) {}
};

// ─────────────────────────────────────────────────────────────────────────────
// PRO tools: stems/MIDI, swing, ghost notes, scale lock, Web MIDI
// ─────────────────────────────────────────────────────────────────────────────
const PRO4 = { swing: 0, ghost: true, scaleLock: false, scaleType: 'minor', midi: null, inputs: [], lastNote: '' };
function loadPro4() {
  try {
    const v = JSON.parse(localStorage[slot + 'pro4'] || '{}');
    if (v && typeof v === 'object') {
      PRO4.swing = clamp4(Math.round(+v.swing || 0), 0, 75);
      PRO4.ghost = v.ghost !== false;
      PRO4.scaleLock = !!v.scaleLock;
      PRO4.scaleType = ['minor', 'major', 'pmin', 'pmaj'].includes(v.scaleType) ? v.scaleType : 'minor';
    }
  } catch (e) {}
}
function savePro4() { try { localStorage[slot + 'pro4'] = JSON.stringify({ swing: PRO4.swing, ghost: PRO4.ghost, scaleLock: PRO4.scaleLock, scaleType: PRO4.scaleType }); } catch (e) {} }
function swingOffset4(e) {
  const sw = PRO4.swing; if (!sw) return 0;
  return (Math.round(e[4] * 4) % 2 === 1) ? (sw / 100) * (B() / 4) : 0;
}
// Swing-aware step scheduler (replaces app.js stepAudio; offline WAV render picks it up too)
window.stepAudio = function (ctx, bus, s, t) {
  let playEvent = (e, ...args) => { if (ctx === ac && playing) emitNote(e, args[0]); sound(e, ...args); };
  let beat = barStart * 4 + s / 4;
  if (jamming) for (let e of beatEvents(rhythm, s)) playEvent(e, t + (e[4] - s / 4) * B() + swingOffset4(e), ctx, bus);
  for (let l of layers) if (enabled(l) && !(ctx === ac && (recording && l === layers[writing] || recorder && l === recordLane))) for (let e of l.a) if (!e[8] && e[4] >= beat && e[4] < beat + .25) playEvent(e, t + (e[4] - beat) * B() + swingOffset4(e), ctx, trackBus(l, ctx, bus), l.vol * (e[7] ?? 1), Math.min(e[5], barEnd * 4 - e[4]) * B());
};

function wavBlob4(audio) {
  const sr = 44100, len = audio.length, a = audio.getChannelData(0), right = audio.getChannelData(1), v = new DataView(new ArrayBuffer(44 + len * 4));
  function str(i, s) { [...s].forEach((c, j) => v.setUint8(i + j, c.charCodeAt(0))); }
  str(0, 'RIFF'); str(8, 'WAVEfmt '); str(36, 'data');
  for (let [i, n] of [[4, 36 + len * 4], [16, 16], [24, sr], [28, sr * 4], [40, len * 4]]) v.setUint32(i, n, true);
  for (let [i, n] of [[20, 1], [22, 2], [32, 4], [34, 16]]) v.setUint16(i, n, true);
  for (let j = 0; j < len; j++) { v.setInt16(44 + j * 4, 32767 * clamp4(a[j], -1, 1), true); v.setInt16(46 + j * 4, 32767 * clamp4(right[j], -1, 1), true); }
  return new Blob([v], { type: 'audio/wav' });
}
function download4(blob, name) {
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const safe4 = s => String(s || '').replace(/[^a-zA-Z0-9가-힣_. -]/gu, '_').trim().slice(0, 40) || 'track';

async function proStem4(i, btn) {
  if (exportingWav) return toast(tr4('내보내는 중', 'Exporting'));
  const l = layers[i]; if (!l) return;
  exportingWav = true; const lab = btn?.textContent; if (btn) { btn.disabled = true; btn.textContent = '…'; }
  try {
    const sr = 44100, len = Math.ceil(sr * N() * B()), ctx = new OfflineAudioContext(2, len, sr), m = mixer(ctx);
    for (let s = 0; s < N() * 4; s++) {
      const beat = barStart * 4 + s / 4, t = s * B() / 4;
      for (const e of l.a) {
        if (e[8]) continue;
        if (e[4] >= beat && e[4] < beat + .25) sound(e, t + (e[4] - beat) * B() + swingOffset4(e), ctx, trackBus(l, ctx, m.bus), l.vol * (e[7] ?? 1), Math.min(e[5], barEnd * 4 - e[4]) * B(), true);
      }
    }
    const audio = await ctx.startRendering();
    download4(wavBlob4(audio), safe4('jjam-' + (rollTrackName15(l) || ('track' + (i + 1)))) + '-stem.wav');
    toast('⬇ ' + tr4('스템 WAV 저장', 'Stem WAV saved') + ' · ' + (i + 1));
  } catch (e) { toast(tr4('스템 변환 실패', 'Stem render failed')); }
  finally { exportingWav = false; if (btn) { btn.disabled = false; btn.textContent = lab; } }
}
function vlq4(n) { n = Math.max(0, Math.round(n)); const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; }
function midiChunk4(data) { const len = data.length; return new Uint8Array([0x4D, 0x54, 0x72, 0x6B, (len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255, ...data]); }
const DRUM_MAP4 = { 13: 36, 14: 38, 15: 42, 16: 39, 17: 36, 18: 37, 19: 70, 20: 76, 21: 46, 22: 45, 23: 37, 24: 48, 25: 75, 26: 37, 27: 39, 28: 49, 113: 36, 114: 38, 115: 42, 116: 39, 117: 36, 118: 37, 119: 70, 120: 76, 121: 46, 122: 45, 123: 37, 124: 48 };
function proMidi4() {
  const div = 480, tracks = [];
  const tempoUs = Math.round(60000000 / (tempo || 90));
  const t0 = [0xFF, 0x51, 0x03, (tempoUs >> 16) & 255, (tempoUs >> 8) & 255, tempoUs & 255, 0xFF, 0x58, 0x04, 4, 2, 24, 8];
  tracks.push(midiChunk4([0, 0xFF, 0x03, 5, 0x4A, 0x4A, 0x41, 0x4D, ...t0, 0, 0xFF, 0x2F, 0x00]));
  let count = 0;
  layers.forEach((l, li) => {
    if (l.vocal) return;
    const drum = !!(l.dr || (l.i >= 13 && l.i <= 28) || (l.i >= 113 && l.i <= 124));
    void drum;
    if (drum) return; // drums exported as stem WAV only (MIDI melodic map)
    const evs = [];
    for (const e of l.a) {
      if (e[8]) continue;
      if (e[0] >= builtins) continue;
      const p = clamp4(Math.round(60 + e[1]), 0, 127), t = Math.round((e[4] + swingOffset4(e) / B()) * div), d = Math.max(1, Math.round(e[5] * div)), vel = clamp4(Math.round((e[7] ?? 1) * 100), 1, 127);
      const ch = li % 16 === 9 ? 10 : li % 16;
      evs.push({ t, o: 0x90 | ch, p, v: vel }, { t: t + d, o: 0x80 | ch, p, v: 0 });
    }
    if (!evs.length) return;
    evs.sort((a, b) => a.t - b.t || ((a.o & 0xf0) === 0x80 ? -1 : 1));
    const nm = [...String(l.dr || rollTrackName15(l) || ('Track ' + (li + 1)))].map(c => c.charCodeAt(0) & 0x7f).slice(0, 24);
    const data = [0, 0xFF, 0x03, nm.length, ...nm];
    let prev = 0;
    for (const ev of evs) { const dt = Math.max(0, ev.t - prev); prev = ev.t; data.push(...vlq4(dt), ev.o, ev.p, ev.v); }
    data.push(0, 0xFF, 0x2F, 0x00);
    tracks.push(midiChunk4(data)); count++;
  });
  if (!count) return toast(tr4('내보낼 멜로디 노트가 없어', 'No melodic notes to export'));
  const header = [0x4D, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, tracks.length, div >> 8, div & 255];
  download4(new Blob([new Uint8Array(header), ...tracks], { type: 'audio/midi' }), safe4('jjam-' + (me.name || 'track')) + '.mid');
  toast('🎼 MIDI ' + tr4('저장 완료', 'saved') + ' · ' + count + tr4('트랙', ' tracks'));
}
function setSwing4(v) {
  PRO4.swing = clamp4(Math.round(+v || 0), 0, 75); savePro4();
  const o = $('swingOut4'); if (o) o.textContent = PRO4.swing + '%';
}
function togglePro4(k) { PRO4[k] = !PRO4[k]; savePro4(); proPanel4(); }
function setScale4(v) { PRO4.scaleType = v; savePro4(); toast('🎹 ' + tr4('스케일 락', 'Scale lock') + ' · ' + ({ minor: tr4('마이너', 'Minor'), major: tr4('메이저', 'Major'), pmin: tr4('마이너 펜타', 'Min pent'), pmaj: tr4('메이저 펜타', 'Maj pent') })[v]); proPanel4(); }

const SCALES4 = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], pmin: [0, 3, 5, 7, 10], pmaj: [0, 2, 4, 7, 9] };
function snapScale4(k) {
  const sc = SCALES4[PRO4.scaleType] || SCALES4.minor, root = ((songKey || 0) % 12 + 12) % 12;
  let best = k, bd = 99;
  for (let x = k - 6; x <= k + 6; x++) { const d = ((x - root) % 12 + 12) % 12; if (sc.includes(d)) { const dist = Math.abs(x - k); if (dist < bd) { bd = dist; best = x; } } }
  return clamp4(best, -48, 60);
}
const modifyOrig4 = window.modify;
window.modify = function (op, x) {
  const l = layers[sel];
  if (PRO4.scaleLock && l && !l.dr) {
    if (op === 'add' && Array.isArray(x)) x = [x[0], snapScale4(x[1] | 0)];
    else if (op === 'pitch' && Math.abs(x) === 1) {
      // snap the selected note(s) one semitone up/down, then pull onto the scale
      const tg = targets();
      if (tg.length) {
        const deltas = tg.map(v => snapScale4(clamp4(v[1] + x, -48, 60)) - v[1]);
        if (deltas.every(d => d === deltas[0])) { x = deltas[0] || x; }
      }
    }
  }
  return modifyOrig4(op, x);
};
function shiftBeat4(dir) {
  if (recording || recorder) return;
  const step = grid || .25;
  modify('move', dir * step * B() * 1000);
}

// ── Chord picker (1-tap chord + whole-chord selection) ───────────────────────
const CHORD4 = { group: true, idx: 0 };
function chordDefs4() {
  const R = ((songKey || 0) % 12 + 12) % 12;
  const mk = (rs, q, iv) => ({ name: notes[((rs % 12) + 12) % 12] + q, root: ((rs % 12) + 12) % 12, intervals: iv });
  // Root variants (maj7 / m7 / 7 / maj / m) + diatonic ii·iii·IV·V·vi — browse with ‹ › to hear each one
  return [
    mk(R, 'maj7', [0, 4, 7, 11]), mk(R, 'm7', [0, 3, 7, 10]), mk(R, '7', [0, 4, 7, 10]), mk(R, 'maj', [0, 4, 7]), mk(R, 'm', [0, 3, 7]),
    mk(R + 2, 'm7', [0, 3, 7, 10]), mk(R + 4, 'm7', [0, 3, 7, 10]), mk(R + 5, 'maj7', [0, 4, 7, 11]), mk(R + 7, '7', [0, 4, 7, 10]), mk(R + 9, 'm7', [0, 3, 7, 10])
  ];
}
function updateChordUI4() {
  const nm = $('chordName4');
  if (nm) { const list = chordDefs4(); nm.textContent = list[CHORD4.idx % list.length].name; }
  const b = $('chordGrp4'); if (b) { b.classList.toggle('on', CHORD4.group); b.setAttribute('aria-pressed', String(CHORD4.group)); }
}
function previewChord4(ch, vel = .55) {
  wake(); if (!ac) return;
  const snd = mode === 3 ? 0 : (idx < builtins ? idx : 0), t0 = ac.currentTime + .015;
  ch.intervals.forEach((iv, i) => {
    const k = clamp4(ch.root + iv, -48, 60);
    try { sound([snd, k, 0, 1, 0, .95, 1], t0 + i * .016, ac, master, vel); } catch (e) {}
  });
}
function chordStep4(dir) {
  const list = chordDefs4();
  CHORD4.idx = ((CHORD4.idx + dir) % list.length + list.length) % list.length;
  updateChordUI4();
  previewChord4(list[CHORD4.idx % list.length]); // hear each chord while browsing
}
function toggleChord4() {
  CHORD4.group = !CHORD4.group; updateChordUI4();
  toast(CHORD4.group ? '🔗 ' + tr4('코드묶음 ON · 같은 박자 화음을 통째로 이동', 'Chord group ON · move whole chord') : '🔗 ' + tr4('코드묶음 OFF · 선택한 음표만 이동', 'Chord group OFF · single note'));
}
const targetsOrig4 = window.targets;
window.targets = function () {
  if (!CHORD4.group) return targetsOrig4();
  const l = layers[sel], e = l?.a[ni];
  if (!l || !e || l.dr || l.vocal || marked.size || scope === 1 || scope === 2) return targetsOrig4();
  const beat = e[4], g = l.a.filter(v => Math.abs(v[4] - beat) < .06);
  return g.length ? g : targetsOrig4();
};
function addChord4() {
  if (recording || recorder) return toast(tr4('녹음을 먼저 끝내 줘', 'Finish recording first'));
  const l = layers[sel]; if (!l) return toast(tr4('트랙을 먼저 추가해 줘', 'Add a track first'));
  if (l.dr || l.vocal) return toast(tr4('멜로디·피아노 트랙을 골라 줘', 'Pick a melodic track'));
  const list = chordDefs4(), ch = list[CHORD4.idx % list.length];
  const step = grid || .25; let t = Math.round((clipCursor || 0) / step) * step; t = clamp4(t, 0, 511);
  const dur = Math.max(.25, grid || 1);
  snapshot(); marked.clear(); scope = 0;
  let firstEv = null;
  for (const iv of ch.intervals) {
    const k = clamp4(ch.root + iv, -48, 60);
    const ev = [l.i, k, 0, 1, t, dur, 1];
    l.a.push(ev); if (!firstEv) firstEv = ev;
  }
  l.a.sort((a, b) => a[4] - b[4] || a[1] - b[1]);
  ni = Math.max(0, l.a.indexOf(firstEv));
  persistSong();
  roll(); if (typeof laneDraw === 'function' && dawView84 !== 'piano') laneDraw();
  previewChord4(ch, .6);
  toast('🎹 ' + ch.name + ' ＋');
}
// re-wrap roll so chord preview & ghost notes & smart focus & pinch stay attached
const rollOrig4 = window.roll;
window.roll = function (focus = false) {
  rollOrig4(false);
  try {
    if (focus) smartFocus4();
    drawGhosts4();
    updateChordUI4();
    ensurePinch4();
  } catch (e) {}
};
function smartFocus4() {
  const sc = $('scroll'), r = $('roll'); if (!sc || !r) return;
  const l = layers[sel], e = l?.a[ni]; if (!e) return;
  const bw = +beatWidth || 38, rowH = parseFloat(getComputedStyle(r).getPropertyValue('--rh')) || 26;
  const x = e[4] * bw, top = (61 - e[1]) * rowH, w = Math.max(16, e[5] * bw), h = rowH;
  const visL = sc.scrollLeft, visT = sc.scrollTop, visR = visL + sc.clientWidth, visB = visT + sc.clientHeight;
  const inView = x + w > visL + 10 && x < visR - 10 && top + h > visT + 10 && top < visB - 10;
  if (inView) return; // never steal the screen while the selection is already visible
  const nx = x < visL ? Math.max(0, x - 24) : x + w > visR ? x + w - sc.clientWidth + 36 : visL;
  const ny = top < visT ? Math.max(0, top - rowH * 2) : top + h > visB ? top + h - sc.clientHeight + rowH * 2 : visT;
  try { sc.scrollTo({ left: nx, top: ny, behavior: 'smooth' }); } catch (e) { sc.scrollLeft = nx; sc.scrollTop = ny; }
}
const PINCH4 = { on: false, d0: 0, bw0: 0 };
function ensurePinch4() {
  const sc = $('scroll'); if (!sc || sc.dataset.pinch4) return;
  sc.dataset.pinch4 = '1';
  sc.addEventListener('touchstart', e => {
    if (e.touches.length !== 2) return;
    PINCH4.on = true; PINCH4.d0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); PINCH4.bw0 = beatWidth;
  }, { passive: true });
  sc.addEventListener('touchmove', e => {
    if (!PINCH4.on || e.touches.length !== 2) return;
    e.preventDefault();
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (PINCH4.d0 > 1) {
      const nb = clamp4(PINCH4.bw0 * d / PINCH4.d0, 12, 132);
      if (Math.abs(nb - beatWidth) > .5) { beatWidth = nb; rollOrig4(false); drawGhosts4(); updateChordUI4(); }
    }
  }, { passive: false });
  const endP = e => { if (!e.touches || e.touches.length < 2) PINCH4.on = false; };
  sc.addEventListener('touchend', endP, { passive: true }); sc.addEventListener('touchcancel', endP, { passive: true });
}
function drawGhosts4() {
  if (!PRO4.ghost) return;
  if (typeof dawView84 === 'undefined' || dawView84 !== 'piano') return;
  const r = $('roll'); if (!r) return;
  const rowH = parseFloat(getComputedStyle(r).getPropertyValue('--rh')) || 26, bot = -49;
  const colors = ['#8ab4ff', '#ff9ecb', '#9ff2b0', '#ffd08a', '#c9a8ff'];
  const frag = document.createDocumentFragment();
  layers.forEach((l, i) => {
    if (i === sel || l.dr || l.vocal) return;
    for (const v of l.a) {
      if (v[8]) continue;
      const el = document.createElement('i'); el.className = 'ghost4';
      el.style.left = (v[4] * beatWidth) + 'px'; el.style.width = Math.max(8, v[5] * beatWidth - 1) + 'px';
      el.style.bottom = ((v[1] - bot) * rowH) + 'px'; el.style.background = colors[i % colors.length];
      frag.append(el);
    }
  });
  r.append(frag);
}

async function midiEnable4() {
  if (!navigator.requestMIDIAccess) return toast(tr4('이 브라우저는 Web MIDI를 지원하지 않아', 'Web MIDI unavailable'));
  try {
    PRO4.midi = await navigator.requestMIDIAccess({ sysex: false });
    bindMidi4(); PRO4.midi.onstatechange = bindMidi4;
    if ($('deskPane') && !$('deskPane').hidden) proPanel4();
    setTimeout(() => toast(PRO4.inputs.length ? '🎹 MIDI · ' + PRO4.inputs.length + ' ' + tr4('입력 연결됨', 'inputs') : tr4('🎹 MIDI 켜짐 · USB 건반을 꽂아 줘', 'MIDI on · plug a USB keyboard')), 80);
  } catch (e) { toast(tr4('MIDI 권한이 필요해', 'MIDI permission needed')); }
}
function bindMidi4() {
  if (!PRO4.midi) return;
  PRO4.inputs = [...PRO4.midi.inputs.values()];
  PRO4.inputs.forEach(inp => { inp.onmidimessage = e => midiMsg4(e); });
  const s = $('midiStatus4'); if (s) s.textContent = PRO4.inputs.length ? PRO4.inputs.map(i => i.name || 'MIDI').join(', ') : tr4('연결된 MIDI 입력 없음', 'No MIDI input yet');
}
function midiMsg4(e) {
  const d = e.data, cmd = d[0] & 0xf0;
  if (cmd === 0x90 && d[2] > 0) midiOn4(d[1], d[2]);
  else if (cmd === 0x80 || (cmd === 0x90 && d[2] === 0)) midiOff4(d[1]);
}
function midiOn4(n, vel) {
  wake(); if (!ac) return;
  AFK4.last = performance.now();
  const p = clamp4(Math.round(n - 60 - oct * 12), -48, 60);
  const ev = mode === 3 ? [drumSlots[clamp4(n % 16, 0, 15)], 0, 0, 1] : [idx, p, lo, hi];
  ev.push(0, kinds[ev[0]] === 7 ? 1 : .5, mode === 3 ? 1 : rate);
  const dest = ($('deskKeys') && $('modal').open && layers[sel]) ? trackBus(layers[sel], ac, master) : master;
  const src = sound(ev, ac.currentTime, ac, dest, .85);
  activeNotes['m4' + n] = { ev, now: ac.currentTime, src };
  recent.push([ev, ac.currentTime]); recent = recent.filter(a => ac.currentTime - a[1] < 300);
  captureNote(ev, ac.currentTime); if (!recording) estimate(); if (playing) played(p, ev);
  PRO4.lastNote = notation(p) + ' · ' + Math.round(vel / 127 * 100) + '%';
  const s = $('midiLast4'); if (s) s.textContent = '🎹 ' + PRO4.lastNote;
}
function midiOff4(n) {
  const a = activeNotes['m4' + n];
  if (a) { if (kinds[a.ev[0]] !== 7) { a.ev[5] = clamp4((ac.currentTime - a.now) / B(), .16, 512 - a.ev[4]); a.src.release?.(); } delete activeNotes['m4' + n]; light84(); }
}

function proPanel4() {
  loadPro4();
  const list = layers.map((l, i) => `<div class=proRow4><b>${i + 1} · ${esc(rollTrackName15(l))}</b><span>${l.a.length}${tr4('음', ' notes')}</span><button type=button onclick="proStem4(${i},this)" title="${tr4('이 트랙만 WAV로 저장', 'Export this track only')}">↓ ${tr4('스템 WAV', 'Stem WAV')}</button></div>`).join('') || `<p>${tr4('트랙을 먼저 추가해 줘', 'Add a track first')}</p>`;
  const html = `<div class=proWrap4>
    <div class=proFree4><b>FREE_MODE</b> · ${tr4('테스트 기간에는 스템·MIDI·스윙·스케일 락 등 모든 PRO 기능을 무료로 열어 둡니다.', 'All PRO tools are free during the test phase.')}</div>
    <section class=proSec4><h4>🎚 ${tr4('멀티트랙 스템 · MIDI 내보내기', 'Multitrack stems & MIDI')}</h4>
      <div class=proList4>${list}</div>
      <div class=row><button type=button class=accent onclick="proMidi4()">↓ MIDI (.mid)</button></div>
      <small>${tr4('스템은 트랙별 개별 WAV, MIDI는 멜로디 트랙의 음표를 실제 DAW(FL·로직)로 옮길 수 있어요.', 'Stems are per-track WAV; MIDI carries melodic notes for FL/Logic.')}</small>
    </section>
    <section class=proSec4><h4>〰 ${tr4('스윙 (Swing)', 'Swing')}</h4>
      <label class=proRange4>SWING <input type=range min=0 max=75 step=1 value=${PRO4.swing} oninput="setSwing4(+this.value)" aria-label="Swing"><output id=swingOut4>${PRO4.swing}%</output></label>
      <small>${tr4('엇박 16분음을 최대 75%까지 늦춰 그루브를 만들어요. 재생·WAV·스템에 모두 반영.', 'Delays off-16ths up to 75% for groove — applied to playback, WAV & stems.')}</small>
    </section>
    <section class=proSec4><h4>👻 ${tr4('고스트 노트 · 스케일 락', 'Ghost notes & scale lock')}</h4>
      <div class=row><button type=button class="${PRO4.ghost ? 'on' : ''}" aria-pressed="${PRO4.ghost}" onclick="togglePro4('ghost')">👻 ${tr4('고스트 노트', 'Ghost notes')} ${PRO4.ghost ? 'ON' : 'OFF'}</button>
      <button type=button class="${PRO4.scaleLock ? 'on' : ''}" aria-pressed="${PRO4.scaleLock}" onclick="togglePro4('scaleLock')">🎹 ${tr4('스케일 락', 'Scale lock')} ${PRO4.scaleLock ? 'ON' : 'OFF'}</button></div>
      <label class=proSel4>${tr4('스케일', 'Scale')} <select onchange="setScale4(this.value)">
        <option value="minor" ${PRO4.scaleType === 'minor' ? 'selected' : ''}>${tr4('마이너', 'Minor')}</option>
        <option value="major" ${PRO4.scaleType === 'major' ? 'selected' : ''}>${tr4('메이저', 'Major')}</option>
        <option value="pmin" ${PRO4.scaleType === 'pmin' ? 'selected' : ''}>${tr4('마이너 펜타토닉', 'Minor pentatonic')}</option>
        <option value="pmaj" ${PRO4.scaleType === 'pmaj' ? 'selected' : ''}>${tr4('메이저 펜타토닉', 'Major pentatonic')}</option>
      </select></label>
      <small>${tr4('고스트 = 다른 트랙 음표를 반투명으로 표시. 스케일 락 = 피아노롤에 찍는 음을 현재 키 스케일로 자동 스냅.', 'Ghosts show other tracks translucent. Scale lock snaps new notes to the current key.')}</small>
    </section>
    <section class=proSec4><h4>🎹 Web MIDI ${tr4('입력', 'input')}</h4>
      <div class=row><button type=button class=accent onclick="midiEnable4()">${PRO4.midi ? '↻ MIDI 새로고침' : '🎹 MIDI 입력 켜기'}</button><span id=midiLast4>${PRO4.lastNote ? '🎹 ' + esc(PRO4.lastNote) : ''}</span></div>
      <small id=midiStatus4>${PRO4.midi ? (PRO4.inputs.length ? esc(PRO4.inputs.map(i => i.name || 'MIDI').join(', ')) : tr4('연결된 MIDI 입력 없음', 'No MIDI input yet')) : tr4('PC에 USB 건반을 꽂고 켜면 바로 연주·녹음돼요.', 'Plug a USB keyboard on PC to play & record.')}</small>
    </section>
  </div>`;
  if ($('modal')?.open && typeof deskPopup === 'function' && deskPopup('✦ PRO · ' + tr4('프로 내실', 'Pro tools'), html)) return;
  popup('✦ PRO · ' + tr4('프로 내실', 'Pro tools'), html);
}

// ─────────────────────────────────────────────────────────────────────────────
// 19 · Pet 3-stage growth (♪ XP from music / activity, daily cap)
// ─────────────────────────────────────────────────────────────────────────────
const PET19 = { lv2: 120, lv3: 420, daily: 300, lastPlay: 0, lastBack: 0, boardAcc: 0, lastObj: null, lastLv: 1 };
function petDayKey19() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function petState19() {
  const p = me.pet; if (!p) return { level: 1, xp: 0 };
  const xp = Math.max(0, +p.xp || 0);
  return { level: xp >= PET19.lv3 ? 3 : xp >= PET19.lv2 ? 2 : 1, xp };
}
function petLevel19() { return petState19().level; }
function petLevelInfo19() {
  const { level, xp } = petState19(), lv = tr4(['아기', '청소년', '성체'], ['Baby', 'Teen', 'Adult'])[level - 1];
  const base = level === 2 ? PET19.lv2 : 0, next = level === 1 ? PET19.lv2 : level === 2 ? PET19.lv3 : 0;
  const pct = next ? clamp4(Math.round((xp - base) / (next - base) * 100), 0, 100) : 100;
  return `<div class=petLv19><b>♪ Lv.${level} ${lv}</b><small>${xp}♪ · ${next ? tr4('다음 진화', 'Next') + ' ' + Math.max(0, next - xp) + '♪' : tr4('최고 단계', 'Max')}</small><i><em style="width:${pct}%"></em></i></div>`;
}
function petAddXp19(n, why) {
  if (!me.pet) return;
  const day = petDayKey19();
  if (me.petXpDay19 !== day) { me.petXpDay19 = day; me.petXpGot19 = 0; }
  const left = Math.max(0, PET19.daily - (me.petXpGot19 || 0));
  n = Math.min(n, left); if (n <= 0) return;
  const before = petLevel19();
  me.pet.xp = (+me.pet.xp || 0) + n; me.petXpGot19 = (me.petXpGot19 || 0) + n;
  const after = petLevel19();
  if (after > before) petLevelUp19(after);
  keep();
}
function petLevelUp19(lv) {
  ding(); try { navigator.vibrate?.([40, 60, 120]); } catch (e) {}
  toast('♪ ' + (lv === 2 ? tr4('🐾 청소년기! 미니 헤드셋과 목줄을 챙겼어', '🐾 Teen! Mini headset & collar') : tr4('🐾 성체! 은은한 리듬 오라 + 설정에서 펫 코러스 해금', '🐾 Adult! Rhythm aura + pet chorus unlocked')));
  refreshPet();
  if (!$('modal').open) toast('♪ ' + (lv === 2 ? tr4('청소년기 진화!', 'Teen evolution!') : tr4('성체 진화! 설정에서 펫 코러스를 켜 봐', 'Adult! Try pet chorus in Settings')));
}
function petChorusBtn19() {
  const lv = petLevel19();
  if (lv < 3) return `<button type=button disabled title="${tr4('성체가 되면 해금', 'Unlocks at adult')}">🐾 ${tr4('펫 화음', 'Pet chorus')} 🔒 ${tr4('성체 해금', 'Adult')}</button>`;
  return `<button type=button onclick="togglePetChorus()">🐾 ${tr4('펫 화음', 'Pet chorus')} ${prefs.petChorus ? 'ON' : 'OFF'}</button>`;
}
const togglePetChorusOrig4 = window.togglePetChorus;
window.togglePetChorus = function () {
  if (petLevel19() < 3) return toast('🐾 ' + tr4('성체가 되면 펫 코러스를 켤 수 있어!', 'Pet chorus unlocks at adult stage!'));
  return togglePetChorusOrig4();
};

// 3D pet accessories: teen = mini headset + collar, adult = rhythm aura + bigger glow
function petVisual19(t) {
  if (!pet || !pet.parent) { PET19.lastObj = null; return; }
  const lv = petLevel19();
  if (PET19.lastObj !== pet || PET19.lastLv !== lv) {
    PET19.lastObj = pet; PET19.lastLv = lv;
    const old = pet.userData.petLook19;
    if (old && old.group && old.group.parent === pet) old.group.removeFromParent();
    const g = new T.Group(); g.name = 'petLook19'; pet.add(g);
    pet.userData.petLook19 = { group: g, lv };
    if (lv >= 2) {
      // mini headset (band + ear cups) and collar/leash tag
      const band = new T.Mesh(new T.TorusGeometry(.2, .026, 6, 20, Math.PI), new T.MeshStandardMaterial({ color: 0x2a2d40, roughness: .6 }));
      band.position.set(0, .56, .235); band.rotation.x = -.25; g.add(band);
      for (const d of [-1, 1]) {
        const cup = new T.Mesh(new T.CylinderGeometry(.068, .068, .06, 12), new T.MeshBasicMaterial({ color: 0x3ee0d6 }));
        cup.rotation.z = Math.PI / 2; cup.position.set(d * .205, .505, .235); g.add(cup);
      }
      const collar = new T.Mesh(new T.TorusGeometry(.205, .026, 6, 22), new T.MeshBasicMaterial({ color: 0xff5f86 }));
      collar.rotation.x = Math.PI / 2; collar.position.set(0, .352, 0); g.add(collar);
      const tag = new T.Mesh(new T.BoxGeometry(.06, .055, .022), new T.MeshBasicMaterial({ color: 0xffd24a }));
      tag.position.set(0, .31, .226); g.add(tag);
    }
    if (lv >= 3) {
      // soft rhythm aura under feet + floating glow ring
      const aura = new T.Mesh(new T.RingGeometry(.3, .44, 32), new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: .34, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
      aura.rotation.x = -Math.PI / 2; aura.position.y = .03; aura.name = 'petAura19'; g.add(aura);
      const core = new T.Mesh(new T.RingGeometry(.14, .2, 28), new T.MeshBasicMaterial({ color: 0xfff6c4, transparent: true, opacity: .4, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
      core.rotation.x = -Math.PI / 2; core.position.y = .032; core.name = 'petAuraCore19'; g.add(core);
    }
  }
  const look = pet.userData.petLook19;
  if (look && look.lv >= 3) {
    const beat = typeof beatPulse18 === 'function' ? beatPulse18() : 0;
    const aura = look.group.getObjectByName('petAura19'), core = look.group.getObjectByName('petAuraCore19');
    const k = .5 + .5 * Math.sin(t * 2.2) + beat * .5;
    if (aura) { aura.material.opacity = .2 + k * .26; aura.scale.setScalar(1 + .1 * Math.sin(t * 2.4) + beat * .22); }
    if (core) { core.material.opacity = .25 + k * .3; core.scale.setScalar(.9 + .15 * Math.sin(t * 3.1)); }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 21 · JSON backup/export/restore · rate guards already wired in adapters
// ─────────────────────────────────────────────────────────────────────────────
function jsonBackup4() {
  return `<div class=row jb4><button type=button onclick="exportAccount4()">⬇ ${tr4('계정 JSON', 'Account JSON')}</button><button type=button onclick="pickImport4('account')">⬆ ${tr4('계정 복원', 'Restore account')}</button><button type=button onclick="exportProject4()">⬇ ${tr4('프로젝트 JSON', 'Project JSON')}</button><button type=button onclick="pickImport4('project')">⬆ ${tr4('프로젝트 복원', 'Restore project')}</button></div><input type=file id=jbFile4 hidden accept="application/json,.json">`;
}
function exportAccount4() {
  const data = { kind: 'jjam-account', version: 1, exportedAt: new Date().toISOString(), me: { ...me } };
  download4(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'jjam-account-' + safe4(me.name || 'player') + '-' + new Date().toISOString().slice(0, 10) + '.json');
  toast('⬇ ' + tr4('계정 JSON 내보내기 완료', 'Account JSON exported'));
}
function exportProject4() {
  const data = { kind: 'jjam-project', version: 1, exportedAt: new Date().toISOString(), project: copy(state()) };
  download4(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'jjam-project-' + safe4(me.name || 'player') + '-' + new Date().toISOString().slice(0, 10) + '.json');
  toast('⬇ ' + tr4('프로젝트 JSON 내보내기 완료', 'Project JSON exported'));
}
function pickImport4(kind) {
  const f = $('jbFile4'); if (!f) return;
  f.dataset.kind = kind; f.value = ''; f.click();
}
async function importJsonFile4(kind, file) {
  try {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) throw 0;
    const data = JSON.parse(await file.text());
    if (kind === 'account') {
      const src = data.me || data;
      if (!src || typeof src !== 'object' || !('coins' in src || 'shirt' in src || src.name)) throw Error('bad');
      if (!await ask97(tr4('이 계정 JSON으로 현재 프로필을 바꿀까?', 'Replace your current profile with this account JSON?'))) return;
      const keepName = me.name;
      Object.assign(me, copy(defaults), src); me.name = keepName; me.season = 6;
      keep(); try { replaceHero(); refreshPet(); } catch (e) {}
      closeBox(); toast('⬆ ' + tr4('계정 복원 완료', 'Account restored'));
    } else {
      const p = data.project || data;
      if (!p || !Array.isArray(p.layers)) throw Error('bad');
      if (!await ask97(tr4('이 프로젝트 JSON으로 현재 곡을 바꿀까?', 'Replace the current project with this JSON?'))) return;
      snapshot(); restore({ ...state(), ...p, sel: 0, ni: 0 }); persistSong();
      closeBox(); tracks(); toast('⬆ ' + tr4('프로젝트 복원 완료', 'Project restored'));
    }
  } catch (e) { toast(tr4('올바른 JSON 파일이 아니야', 'Not a valid JSON file')); }
}
document.addEventListener('change', e => {
  if (e.target && e.target.id === 'jbFile4') { const f = e.target.files?.[0]; importJsonFile4(e.target.dataset.kind || 'account', f); e.target.value = ''; }
});

// ─────────────────────────────────────────────────────────────────────────────
// 21 · Mobile heat / low-FPS guard (particles · shadows · resolution)
// ─────────────────────────────────────────────────────────────────────────────
const HEAT4 = { on: false, low: 0, high: 0, acc: 0, frames: 0, fps: 60, warned: 0, restored: 0 };
function heatGuard4(dt) {
  if (!live || document.hidden || dt <= 0) return;
  HEAT4.acc += dt; HEAT4.frames++;
  if (HEAT4.acc < 1.5) return;
  const fps = HEAT4.frames / HEAT4.acc; HEAT4.frames = 0; HEAT4.acc = 0; HEAT4.fps = fps;
  const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 820;
  if (!mobile) { if (HEAT4.on) setHeat4(false); return; }
  if (fps < 24) { HEAT4.low++; HEAT4.high = 0; } else if (fps > 38) { HEAT4.high++; HEAT4.low = 0; }
  if (!HEAT4.on && HEAT4.low >= 2) setHeat4(true);
  else if (HEAT4.on && HEAT4.high >= 4) setHeat4(false);
}
function setHeat4(on) {
  HEAT4.on = on;
  if (typeof FX3 !== 'undefined') FX3.max = on ? 80 : 280;
  document.body.classList.toggle('lowFx4', on);
  if (on) {
    try { if (typeof cap81 === 'number' && cap81 > .95) { cap81 = Math.max(.8, (Number.isFinite(cap81) ? cap81 : 1) * .82); resize3(); } } catch (e) {}
    if (!HEAT4.warned) { HEAT4.warned = 1; toast('🌡 ' + tr4('발열 보호 · 파티클·그림자를 자동으로 줄였어', 'Heat guard · particles & shadows reduced')); }
  } else if (HEAT4.restored++ > 0) { /* silently restore */ }
}

// ─────────────────────────────────────────────────────────────────────────────
// 22 · AFK coin guard (30s+ without real input pauses show coin accrual)
// ─────────────────────────────────────────────────────────────────────────────
const AFK4 = { last: performance.now(), warned: 0 };
['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousedown'].forEach(ev => window.addEventListener(ev, () => { AFK4.last = performance.now(); AFK4.warned = 0; }, { capture: true, passive: true }));
const playedOrig4 = window.played;
window.played = function (p, ev) {
  if (performance.now() - AFK4.last > 30000) return; // no real input for 30s+ → no show tips
  return playedOrig4(p, ev);
};
const endShowOrig4 = window.endShow;
window.endShow = function () {
  if (performance.now() - AFK4.last > 30000 || (typeof lastPress !== 'undefined' && performance.now() - lastPress > 30000)) { try { earn = 0; guestCount = 0; presses = []; } catch (e) {} }
  return endShowOrig4();
};
function afkCheck4() {
  if (!live) return;
  if (typeof stick !== 'undefined' && (Math.abs(stick[0] || 0) > .05 || Math.abs(stick[1] || 0) > .05)) { AFK4.last = performance.now(); AFK4.warned = 0; }
  if (playing && performance.now() - AFK4.last > 30000) {
    if (typeof earn !== 'undefined' && (earn > 0 || guestCount > 0 || presses.length)) { try { earn = 0; guestCount = 0; presses = []; } catch (e) {} }
    if (!AFK4.warned) { AFK4.warned = 1; toast('💤 ' + tr4('30초 무입력 · 잠수 감지로 코인 적립을 멈췄어', 'AFK 30s · coin earning paused')); }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 31 · 15-second instant replay (rolling canvas + audio recorder)
// ─────────────────────────────────────────────────────────────────────────────
const REP4 = { rec: null, stream: null, out: null, chunks: [], header: null, starting: false, lastStart: 0, auto: true };
function canReplay4() { return !!(window.MediaRecorder && ren?.domElement?.captureStream && typeof monitor74 === 'function'); }
async function startReplay4() {
  if (REP4.rec || REP4.starting || !canReplay4() || !ac || ac.state !== 'running') return false;
  REP4.starting = true; REP4.lastStart = Date.now();
  try {
    const stream = ren.domElement.captureStream(24), out = ac.createMediaStreamDestination();
    monitor74(ac).connect(out); stream.addTrack(out.stream.getAudioTracks()[0]);
    const mimeType = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(s => MediaRecorder.isTypeSupported(s));
    const rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 1400000 });
    REP4.rec = rec; REP4.stream = stream; REP4.out = out; REP4.chunks = []; REP4.header = null;
    rec.ondataavailable = e => {
      if (!e.data || !e.data.size) return;
      const now = Date.now();
      if (!REP4.header) REP4.header = { blob: e.data, t: now };
      REP4.chunks.push({ blob: e.data, t: now });
      const cut = now - 16000;
      while (REP4.chunks.length > 1 && REP4.chunks[0].t < cut && REP4.chunks[1].t < cut) REP4.chunks.shift();
    };
    rec.onstop = () => { try { stream.getTracks().forEach(t => t.stop()); monitor74(ac).disconnect(out); } catch (e) {} REP4.rec = null; REP4.stream = null; REP4.out = null; };
    rec.onerror = () => { REP4.rec = null; };
    rec.start(1000);
    REP4.starting = false; return true;
  } catch (e) { REP4.starting = false; return false; }
}
function saveReplay4() {
  hudHubToggle(false);
  if (!REP4.rec || !REP4.chunks.length) {
    if (!REP4.rec && !REP4.starting) {
      startReplay4().then(ok => {
        if (ok) toast('🎬 ' + tr4('리플레이 버퍼 시작 · 몇 초 뒤 다시 누르면 최근 15초가 저장돼', 'Replay buffer started · tap again to save the last 15s'));
        else toast(tr4('리플레이를 시작할 수 없어', 'Replay unavailable'));
      });
    } else toast('🎬 ' + tr4('버퍼 준비 중 · 잠깐 뒤 다시 눌러 줘', 'Buffering · tap again in a moment'));
    return;
  }
  const now = Date.now(), cut = now - 15000;
  let picks = REP4.chunks.filter(c => c.t >= cut);
  if (!picks.length) picks = [REP4.chunks[REP4.chunks.length - 1]];
  const blobs = [REP4.header.blob, ...picks.map(c => c.blob)];
  const type = (REP4.rec.mimeType || REP4.header.blob.type || 'video/webm').split(';')[0];
  const blob = new Blob(blobs, { type });
  const secs = Math.max(1, Math.round((now - Math.max(REP4.header.t, picks[0].t)) / 1000));
  try { REP4.rec.stop(); } catch (e) {}
  const name = 'JJAM-replay-' + now + (type.includes('mp4') ? '.mp4' : '.webm');
  toast('🎬 ' + tr4('최근', 'Last') + ' ~' + secs + tr4('초 리플레이 저장', 's replay'));
  if (typeof deliver83 === 'function') deliver83(blob, name);
  else download4(blob, name);
}

// ─────────────────────────────────────────────────────────────────────────────
// Steering · Mobile HUD: quick bar, radar, ride actions, quest card, cohesion
// ─────────────────────────────────────────────────────────────────────────────
function buildHud4() {
  const hud = $('hud'); if (!hud) return;
  // TEST PHASE badge (small, neat)
  if (!$('testPhase4')) {
    const tp = document.createElement('button'); tp.id = 'testPhase4'; tp.type = 'button';
    tp.textContent = 'TEST PHASE'; tp.title = tr4('테스트 빌드 안내', 'Test build info');
    tp.onclick = () => proInfo4();
    const money = $('money'); if (money) money.after(tp); else hud.prepend(tp);
  }
  // Circular live mini radar replaces the square map icon in the top HUD
  if (!$('radar4')) {
    const r = document.createElement('button'); r.id = 'radar4'; r.type = 'button';
    r.setAttribute('aria-label', tr4('미니 레이더 · 탭하면 지도', 'Mini radar · tap for map'));
    r.title = tr4('미니 레이더 · 탭하면 전체 지도', 'Mini radar · tap for map');
    r.dataset.tip4 = tr4('레이더 · 탭하면 지도', 'Radar · tap to open map');
    r.innerHTML = '<canvas id=radar4c width=112 height=112></canvas>';
    r.onclick = () => { if (typeof mapView === 'function') mapView(); };
    const mb = $('mapbtn'); if (mb) mb.before(r); else hud.append(r);
  }
  // r9 · radar corner '+' → clearly opens the full map / map info (does not cover the radar body)
  if (!$('radarPlus4')) {
    const p = document.createElement('button'); p.id = 'radarPlus4'; p.type = 'button';
    p.textContent = '+';
    p.setAttribute('aria-label', tr4('전체 지도 열기', 'Open full map'));
    p.title = tr4('전체 지도 · 맵 정보 보기', 'Full map · map info');
    p.dataset.tip4 = tr4('지도 펼치기', 'Open map');
    p.onclick = (e) => { e.stopPropagation(); if (typeof mapView === 'function') mapView(); };
    hud.append(p);
  }
  // Help button
  if (!$('helpHub4')) {
    const h = document.createElement('button'); h.id = 'helpHub4'; h.type = 'button'; h.className = 'helpBtn4';
    h.textContent = '?'; h.setAttribute('aria-label', tr4('도움말', 'Help')); h.title = tr4('버튼 도움말', 'Button guide');
    h.dataset.tip4 = tr4('도움말 · 버튼 설명 보기', 'Help · button guide');
    h.onclick = () => help4('hud');
    const hub = $('hudHub'); if (hub) hub.before(h); else hud.append(h);
  }
  // Quick interaction bar above the chat (mic · pose · spray · piano · track); photo/video stay in ≡ menu
  if (!$('quickBar4')) {
    const q = document.createElement('div'); q.id = 'quickBar4';
    q.innerHTML = `<button type=button class=qb4 data-qb=mic onclick="micPanel()" title="${tr4('마이크', 'Mic')}"><span>🎤</span><small>${tr4('마이크', 'Mic')}</small></button>
      <button type=button class=qb4 data-qb=pose onclick="poseMenu()" title="${tr4('포즈', 'Pose')}"><span>✌</span><small>${tr4('포즈', 'Pose')}</small></button>
      <button type=button class=qb4 data-qb=spray onclick="aimSpray(event)" title="${tr4('스프레이', 'Spray')}"><span>✎</span><small>${tr4('스프레이', 'Spray')}</small></button>
      <button type=button class=qb4 data-qb=piano onclick="instrument()" title="${tr4('악기 꺼내기', 'Play')}"><span>🎹</span><small id=qbPiano4>${tr4('피아노', 'Piano')}</small></button>
      <button type=button class=qb4 data-qb=track onclick="tracks()" title="${tr4('트랙', 'Tracks')}"><span>🎛</span><small>${tr4('트랙', 'Tracks')}</small></button>`;
    document.body.append(q);
  }
  // Ride-only action dock right above jump/board (freeze, jetpack)
  if (!$('rideAct4')) {
    const b = document.createElement('div'); b.id = 'rideAct4';
    document.body.append(b);
  }
  // r9 · bottom popout: slim chat bar + ✦ tools button → compact card (마이크 · 포즈 · 피아노 · 트랙 · 스프레이)
  if (!$('padFab4')) {
    const fab = document.createElement('button'); fab.id = 'padFab4'; fab.type = 'button';
    fab.setAttribute('aria-label', tr4('기능 메뉴', 'Tools'));
    fab.title = tr4('기능 · 마이크·포즈·피아노·트랙·스프레이', 'Tools · mic·pose·piano·tracks·spray');
    fab.setAttribute('aria-expanded', 'false');
    fab.innerHTML = '<span>✦</span>';
    fab.onclick = (e) => { e.stopPropagation(); togglePad4(); };
    document.body.append(fab);
    const pop = document.createElement('div'); pop.id = 'padPop4'; pop.hidden = true;
    pop.innerHTML =
      `<button type=button class=padItem4 data-pad=mic><span>🎤</span><small>${tr4('마이크', 'Mic')}</small></button>` +
      `<button type=button class=padItem4 data-pad=pose><span>✌</span><small>${tr4('포즈', 'Pose')}</small></button>` +
      `<button type=button class=padItem4 data-pad=piano><span>🎹</span><small>${tr4('피아노', 'Piano')}</small></button>` +
      `<button type=button class=padItem4 data-pad=track><span>🎛</span><small>${tr4('트랙', 'Tracks')}</small></button>` +
      `<button type=button class=padItem4 data-pad=spray><span>✎</span><small>${tr4('스프레이', 'Spray')}</small></button>`;
    document.body.append(pop);
    pop.querySelectorAll('.padItem4').forEach(b => b.addEventListener('click', ev => {
      ev.stopPropagation(); const k = b.dataset.pad; closePad4();
      if (k === 'mic') micPanel(); else if (k === 'pose') poseMenu(); else if (k === 'piano') instrument(); else if (k === 'track') tracks(); else if (k === 'spray') aimSpray(ev);
    }));
  }
  // r9 · board tools popout beside the Board button: 제트팩 · 프리즈 · 걷기 복귀
  if (!$('boardMore4')) {
    const more = document.createElement('button'); more.id = 'boardMore4'; more.type = 'button'; more.textContent = '⌃';
    more.setAttribute('aria-label', tr4('보드 기능 · 제트팩·프리즈·걷기', 'Board tools · jetpack·freeze·walk'));
    more.title = more.getAttribute('aria-label'); more.setAttribute('aria-expanded', 'false');
    more.onclick = (e) => { e.stopPropagation(); toggleBoardFan4(); };
    document.body.append(more);
    const fan = document.createElement('div'); fan.id = 'boardFan4'; fan.hidden = true;
    const walk = document.createElement('button'); walk.type = 'button'; walk.id = 'fanWalk4'; walk.className = 'fanItem4';
    walk.dataset.lbl4 = tr4('걷기 복귀', 'Walk');
    walk.innerHTML = '<b>🚶</b>';
    walk.title = tr4('제트팩 끄고 걷기로 복귀', 'Jetpack off · back to walking');
    walk.onclick = (e) => { e.stopPropagation(); walkBack4(); };
    const grab0 = $('grab85'), jet0 = $('jet84');
    const grabWrap = document.createElement('button'); grabWrap.type = 'button'; grabWrap.id = 'fanGrab4'; grabWrap.className = 'fanItem4';
    grabWrap.dataset.lbl4 = tr4('프리즈', 'Freeze'); grabWrap.title = tr4('공중에서 꾹 누르면 프리즈', 'Hold in air to freeze');
    grabWrap.innerHTML = '<b>⏸</b>';
    grabWrap.onpointerdown = (e) => { e.preventDefault(); grabWrap.setPointerCapture(e.pointerId); grabPointer85 = e.pointerId; grabWrap.classList.add('on'); };
    const grabEnd = () => { grabPointer85 = null; grabWrap.classList.remove('on'); };
    grabWrap.onpointerup = grabWrap.onpointercancel = grabWrap.onlostpointercapture = grabEnd;
    if (jet0) { jet0.classList.add('fanItem4'); jet0.dataset.lbl4 = tr4('제트팩', 'Jet'); }
    fan.append(walk, grabWrap, jet0 || document.createComment('jet'));
    document.body.append(fan);
    document.addEventListener('pointerdown', (ev) => {
      const t = ev.target;
      if (t && t.closest && (t.closest('#padPop4') || t.closest('#padFab4'))) { } else if ($('padPop4') && !$('padPop4').hidden) closePad4();
      if (t && t.closest && (t.closest('#boardFan4') || t.closest('#boardMore4'))) { } else if ($('boardFan4') && !$('boardFan4').hidden) closeBoardFan4();
    }, true);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closePad4(); closeBoardFan4(); } });
  }
  const grabBtn = $('grab85'), jetBtn = $('jet84');
  if (grabBtn) grabBtn.dataset.lbl4 = tr4('프리즈', 'Freeze');
  if (jetBtn) jetBtn.dataset.lbl4 = tr4('제트팩', 'Jet');
  // 41 · mini speedometer (ride only, hidden on foot)
  if (!$('speed4')) {
    const sp = document.createElement('div'); sp.id = 'speed4';
    sp.innerHTML = '<b id=speedVal4>00</b><small>km/h</small>';
    document.body.append(sp);
  }
  // 15s replay button inside ≡ menu capture group (photo/video stay there too)
  const cap = $('capture83');
  if (cap && !$('replay4')) {
    const b = document.createElement('button'); b.id = 'replay4'; b.type = 'button';
    b.dataset.hm = tr4('15초 리플레이', '15s replay');
    b.setAttribute('aria-label', tr4('최근 15초 리플레이 저장', 'Save last 15 seconds'));
    b.title = tr4('최근 15초 리플레이 저장', 'Save last 15 seconds');
    b.innerHTML = '<span style="font:400 21px/1 system-ui">🎬</span>';
    b.onclick = () => saveReplay4();
    cap.append(b);
  }
}
function togglePad4(force) {
  const pop = $('padPop4'), fab = $('padFab4'); if (!pop || !fab) return;
  const open = force === undefined ? pop.hidden : !!force;
  if (open) {
    closeBoardFan4();
    const spray = pop.querySelector('[data-pad=spray]'), can = $('can48');
    if (spray) spray.hidden = !can || can.hidden;
    const mic = pop.querySelector('[data-pad=mic]'), mb = $('micbtn');
    if (mic && mb) mic.classList.toggle('hot', mb.classList.contains('hot'));
  }
  pop.hidden = !open; fab.classList.toggle('open', open); fab.setAttribute('aria-expanded', String(open));
}
function closePad4() { togglePad4(false); }
function toggleBoardFan4(force) {
  const fan = $('boardFan4'), more = $('boardMore4'); if (!fan || !more) return;
  const open = force === undefined ? fan.hidden : !!force;
  if (open) closePad4();
  fan.hidden = !open; more.classList.toggle('open', open); more.setAttribute('aria-expanded', String(open));
}
function closeBoardFan4() { toggleBoardFan4(false); }
function walkBack4() {
  closeBoardFan4();
  if (typeof jet84 !== 'undefined' && jet84 && typeof jetToggle84 === 'function') jetToggle84();
  if (typeof ride !== 'undefined' && ride && typeof rideToggle === 'function') rideToggle(true);
}
// r9 · mobile DAW: fold the clip-edit tools under a ✎ 편집 toggle in the piano-roll controls row
function syncDaw4() {
  const ctl = document.querySelector('.rollCtl4'); if (!ctl || $('toolsToggle4')) return;
  const b = document.createElement('button'); b.id = 'toolsToggle4'; b.type = 'button';
  b.textContent = '✎ ' + tr4('편집', 'Edit');
  b.title = tr4('클립 편집 도구 보기', 'Show clip edit tools');
  b.onclick = () => {
    const db = $('deskBody'); if (!db) return;
    const on = db.classList.toggle('toolsOpen4');
    b.classList.toggle('on', on);
    b.setAttribute('aria-expanded', String(on));
  };
  ctl.append(b);
}
function optMenu4(kind) {
  hudHubToggle(false);
  if (kind === 'sound') return sound74();
  if (kind === 'control') return popup(tr4('조작', 'Controls'),
    '<div class="row"><button onclick="layout74()">✥ ' + tr4('조작 버튼 위치', 'Controls layout') + '</button><button onclick="boardSoundPanel13()">🔊 ' + tr4('보드 사운드', 'Board sound') + '</button><button onclick="togglePetChorus()">🐾 ' + tr4('펫 화음', 'Pet chorus') + ' ' + ((prefs.petChorus) ? 'ON' : 'OFF') + '</button></div>' +
    slider74('mouse79', tr4('마우스 감도', 'Mouse sensitivity'), .1, 3) + slider74('sens', tr4('터치 감도', 'Touch sensitivity'), .25, 2));
  if (kind === 'gfx') return popup(tr4('그래픽', 'Display'), display81() + slider74('quality', tr4('해상도', 'Resolution'), .65, 1.6) + '<div class="row"><button onclick="full88()">' + tr4('전체화면 전환', 'Toggle fullscreen') + '</button></div>');
  if (kind === 'account') return popup(tr4('계정 · 프로젝트 백업', 'Account · Project backup'), installButton() + backupButton() + '<div class="row"><button onclick="en=!en;localStorage.language=en?\'en\':\'ko\';localize();optMenu4(\'account\')">한국어 / English</button><button onclick="clips83()">' + tr4('녹화 보관함', 'Recordings') + '</button></div>');
  if (kind === 'help') return guide();
  if (kind === 'replay') return popup(tr4('리플레이', 'Replay'),
    '<div class="row"><button class="accent" onclick="closeBox();saveReplay4()">🎬 ' + tr4('최근 15초 리플레이', 'Last 15 seconds') + '</button><button onclick="closeBox();photo83()">📷 ' + tr4('스크린샷', 'Screenshot') + '</button><button onclick="closeBox();video83()">🎥 ' + tr4('영상 녹화', 'Record video') + '</button></div>' +
    '<p><small>' + tr4('리플레이와 녹화는 이 브라우저 보관함에 저장돼.', 'Replays and clips are saved in this browser.') + '</small></p>');
}
function proInfo4() {
  popup('JJ:AM · ' + tr4('테스트 빌드 안내', 'Test build info'), `<div class=proInfo4>
    <div class=proFree4><b>TEST PHASE</b> · build jjam95-r9 · <b>FREE_MODE</b> (${tr4('모든 기능 무료 체험 중', 'everything free in test')})</div>
    <h3>✦ ${tr4('테스트 기간 열려 있는 기능', 'Open during the test')}</h3>
    <ul><li>${tr4('트랙별 스템 WAV · MIDI 내보내기', 'Per-track stem WAV · MIDI export')}</li><li>${tr4('고음질 WAV · 쇼츠/음원 사용', 'Hi-fi WAV · shorts/music use')}</li><li>${tr4('스윙 · 고스트 노트 · 스케일 락 · Web MIDI', 'Swing · ghost notes · scale lock · Web MIDI')}</li></ul>
    <p>${tr4('지구의 11개 도시를 모두 무료로 즐길 수 있어요.', 'All 11 Earth districts are free to play.')}</p>
    <div class=row><button class=accent onclick="proPanel4()">✦ ${tr4('도구 열기', 'Open tools')}</button><button onclick="settings()">⚙ ${tr4('설정', 'Settings')}</button></div>
  </div>`);
}
function decorateMission4() {
  const b = $('mission'); if (!b) return;
  const s = me.story, ch = s && chapters[s.at];
  let q = b.querySelector('.qExtra4');
  if (!ch) { if (q) q.remove(); return; }
  if (!q) { q = document.createElement('div'); q.className = 'qExtra4'; b.append(q); }
  const active = questActive(s);
  const city = (place === 14 && ch[1] === 0) ? 14 : ch[1];
  const meta = (window.R1?.MAPS || []).find(z => z.i === city);
  const cityName = meta ? tr4(meta.ko, meta.en) : (typeof places !== 'undefined' ? (places[city] || '') : '');
  const t = targetStory(true);
  let dist = '', arrow = '';
  const sameMap = t && (city === place || (place === 14 && t.city === 14));
  if (t && sameMap && Number.isFinite(t.d)) {
    dist = ' · ' + Math.max(0, Math.round(t.d)) + 'm';
    arrow = ' <b class=qArr4>' + arrow8_4(t) + '</b>';
  } else if (t && place === 14 && city !== 14) arrow = ' <b class=qArr4>↗</b>';
  const first = ch[3].split(' ')[0];
  const sum = active ? '🎯 ' + taskText(currentStep() || first) : '◇ ' + tr4('다음: ', 'Next: ') + taskText(first);
  const html = `<span class=qCity4>📍 ${esc(cityName)}${esc(dist)}${arrow}</span><span class=qSum4>${esc(sum)}</span>`;
  if (q.dataset.h !== html) { q.dataset.h = html; q.innerHTML = html; }
}
function arrow8_4(t) {
  const dx = t.a.x + (onLand(place) && onLand(t.city) ? offsetX(t.city) : 0) - px, dz = t.a.z - pz;
  const fwd = -dx * Math.sin(yaw) - dz * Math.cos(yaw), rgt = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const a = Math.atan2(rgt, fwd);
  const idx = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][idx];
}
const missionUpdateOrig4 = window.missionUpdate;
window.missionUpdate = function () {
  missionUpdateOrig4();
  try { decorateMission4(); } catch (e) {}
};

function drawRadar4(t) {
  const cv = $('radar4c'); if (!cv || !live) return;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, R = W / 2 - 4;
  g.clearRect(0, 0, W, H);
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
  g.fillStyle = 'rgba(10,14,26,.9)'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(120,225,255,.2)'; g.lineWidth = 1;
  for (const r of [R * .42, R * .74]) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
  g.beginPath(); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.stroke();
  const range = 30;
  const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw), rgtX = Math.cos(yaw), rgtZ = -Math.sin(yaw);
  const toXY = (x, z) => {
    const dx = x - px, dz = z - pz, f = dx * fwdX + dz * fwdZ, r = dx * rgtX + dz * rgtZ;
    return [cx + (r / range) * R, cy - (f / range) * R, Math.hypot(dx, dz)];
  };
  if (typeof spots !== 'undefined' && Array.isArray(spots)) {
    for (const a of spots) {
      if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.z)) continue;
      const d = Math.hypot(a.x - px, a.z - pz); if (d > range + 2) continue;
      const [x, y] = toXY(a.x, a.z);
      g.fillStyle = a.type === 'shop' ? '#ffb46a' : a.type === 'lp' ? '#ffd28c' : a.type === 'npc' ? '#7ef2e0' : 'rgba(255,255,255,.55)';
      g.beginPath(); g.arc(clamp4(x, cx - R + 3, cx + R - 3), clamp4(y, cy - R + 3, cy + R - 3), a.type === 'npc' ? 3 : 2.2, 0, Math.PI * 2); g.fill();
    }
  }
  const tgt = typeof targetStory === 'function' ? targetStory(true) : null;
  if (tgt && (place === 14 && tgt.city === 14 || onLand(place) && onLand(tgt.city)) && tgt.a) {
    const tx = tgt.a.x + offsetX(tgt.city), tz = tgt.a.z;
    let [x, y, d] = toXY(tx, tz);
    if (d > range) { const ux = (x - cx) / (d || 1), uy = (y - cy) / (d || 1), len = Math.hypot(ux, uy) || 1; x = cx + ux / len * (R - 9); y = cy + uy / len * (R - 9); }
    const p = .5 + .5 * Math.sin(t * 5);
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4);
    g.fillStyle = '#ffd24a'; g.strokeStyle = '#fff6c4'; g.lineWidth = 1.3;
    const s = 5.5 + p * 1.5; g.fillRect(-s, -s, s * 2, s * 2); g.strokeRect(-s, -s, s * 2, s * 2);
    g.restore();
  }
  // me arrow at center
  g.save(); g.translate(cx, cy); g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3.2); g.lineTo(-5.5, 6); g.closePath(); g.fill();
  g.restore();
  g.restore();
  // rim
  g.strokeStyle = 'rgba(255,210,120,.85)'; g.lineWidth = 2.4; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
}

function syncHud4(t) {
  if (t - S4.lastQuick < .12) return;
  S4.lastQuick = t;
  const intro = document.body.classList.contains('intro');
  const view = document.body.classList.contains('view');
  const modalOpen = $('modal')?.open;
  const spraying = document.body.classList.contains('spraying') || !!spray48;
  const typing = $('quickform') && !$('quickform').hidden;
  const orbit = document.body.classList.contains('orbit');
  const keysFull = document.body.classList.contains('keysFull');
  const walking = live && !intro && !view && !modalOpen && !spraying && !typing && !orbit && !keysFull && !playing;
  document.body.classList.toggle('s4walk', walking);
  if (walking) {
    const can = $('can48');
    const sprayBtn = document.querySelector('#quickBar4 [data-qb=spray]');
    if (sprayBtn) sprayBtn.hidden = !can || can.hidden;
    const micB = document.querySelector('#quickBar4 [data-qb=mic]');
    const origMic = $('micbtn');
    if (micB && origMic) micB.classList.toggle('hot', origMic.classList.contains('hot'));
    const trk = document.querySelector('#quickBar4 [data-qb=track]');
    if (trk) trk.classList.toggle('nextGoal', !!$('directTracks')?.classList.contains('nextGoal'));
  }
  // r9 · ride/board tools (freeze / jetpack / walk back) are popouts beside the board button on mobile.
  // Desktop keeps the r8 ride dock. Jetpack ON stays reachable as a one-tap "걷기" exit.
  const tools = $('tools84'), box = $('rideAct4'), fan = $('boardFan4'), more = $('boardMore4');
  const riding = live && typeof ride !== 'undefined' && ride && !ski84 && !jet84 && !playing && !modalOpen && !spraying && !view;
  const jetOn = typeof jet84 !== 'undefined' && !!jet84;
  const mobile4 = typeof matchMedia === 'function' && matchMedia('(max-width:740px), (orientation:landscape) and (max-height:520px)').matches;
  const grab = $('grab85'), jet = $('jet84'), walkBtn = $('fanWalk4');
  if (jet) {
    const lbl = jetOn ? tr4('걷기', 'Walk') : tr4('제트팩', 'Jet');
    if (jet.dataset.lbl4 !== lbl) {
      jet.dataset.lbl4 = lbl; jet.dataset.hm = jetOn ? tr4('걷기 복귀', 'Walk') : tr4('제트팩', 'Jetpack');
      jet.title = jetOn ? tr4('제트팩 끄고 걷기 복귀', 'Jetpack off · back to walking') : tr4('제트팩 켜기', 'Jetpack on');
      jet.setAttribute('aria-label', jet.title);
    }
  }
  if (grab && grab.dataset.lbl4 !== tr4('프리즈', 'Freeze')) { grab.dataset.lbl4 = tr4('프리즈', 'Freeze'); grab.title = tr4('공중에서 꾹 누르면 프리즈', 'Hold in air to freeze'); }
  if (walkBtn && walkBtn.dataset.lbl4 !== tr4('걷기 복귀', 'Walk')) walkBtn.dataset.lbl4 = tr4('걷기 복귀', 'Walk');
  if (more) { more.classList.toggle('hot', jetOn); more.setAttribute('aria-label', jetOn ? tr4('보드 기능 · 제트팩 켜짐 (걷기 복귀)', 'Board tools · jetpack ON (walk back)') : tr4('보드 기능 · 제트팩·프리즈·걷기', 'Board tools · jetpack·freeze·walk')); }
  if (tools && box && fan) {
    if (mobile4) {
      // mobile: the real jetpack button lives in the board popout; freeze uses its own popout button (#fanGrab4)
      if (jet && jet.parentElement !== fan) fan.append(jet);
      if (grab && grab.parentElement === box) tools.append(grab);
    } else if (riding) {
      if (grab && !grab.hidden && grab.parentElement !== box) box.append(grab);
      if (jet && !jet.hidden && jet.parentElement !== box) box.append(jet);
    } else {
      box.querySelectorAll('button').forEach(b => { if (b.parentElement === box) tools.append(b); });
      if (grab && grab.parentElement === fan) tools.append(grab);
      if (jet && jet.parentElement === fan) tools.append(jet);
    }
    document.body.classList.toggle('s4ride', !!riding);
  }
  // radar redraw (~8 fps is enough & light)
  if (live && !intro && !view && t - S4.lastRadar > .12) { S4.lastRadar = t; drawRadar4(t); }
  // DJ help button
  if ($('djTop') && !$('djHelp4')) {
    const b = document.createElement('button'); b.id = 'djHelp4'; b.type = 'button'; b.className = 'helpBtn4';
    b.textContent = '?'; b.title = tr4('버튼 도움말', 'Button guide'); b.setAttribute('aria-label', tr4('도움말', 'Help'));
    b.onclick = () => help4('dj');
    $('djTop').append(b);
  }
  // heat guard visuals: hide foot shadows while low-FX mode is on
  if (HEAT4.on) {
    try {
      if (typeof hero !== 'undefined' && hero?.shadow) hero.shadow.visible = false;
      if (typeof pet !== 'undefined' && pet) pet.traverse(o => { if (o.isMesh && o.material && o.material === footShadow) o.visible = false; });
    } catch (e) {}
  }
}

function petTick19(t) {
  if (!live || !me.pet) return;
  // DAW playback gives slow ♪ XP while a project is actually playing
  if (typeof running !== 'undefined' && running && layers.some(l => l.a.length && enabled(l)) && t - PET19.lastBack > 2.4) { PET19.lastBack = t; petAddXp19(1, 'playback'); }
  if (typeof jamming !== 'undefined' && jamming && running && t - PET19.lastBack > 3.2) { PET19.lastBack = t; petAddXp19(1, 'jam'); }
  petVisual19(t);
}

// XP hooks: notes played, fish caught/cast
const playedOrig4b = window.played;
window.played = function (p, ev) {
  const now = performance.now();
  if (now - PET19.lastPlay > 200) { PET19.lastPlay = now; petAddXp19(1, 'note'); }
  return playedOrig4b(p, ev);
};
if (typeof window.catch85 === 'function') {
  const catch85Orig4 = window.catch85;
  window.catch85 = function (i, coins) { petAddXp19(15, 'fish'); return catch85Orig4(i, coins); };
}
if (typeof window.fishStart84 === 'function') {
  const fishStartOrig4 = window.fishStart84;
  window.fishStart84 = function () { const r = fishStartOrig4.apply(this, arguments); if (cast84) petAddXp19(2, 'cast'); return r; };
}

// Board distance XP + frame hook
const stage3FrameOrig4 = window.stage3Frame;
window.stage3Frame = function (t, speed) {
  stage3FrameOrig4(t, speed);
  try { stage4Frame(t, speed); } catch (e) { if (!S4.errCount) { S4.errCount = 1; console.warn('stage4', e); } }
};
function stage4Frame(t, speed) {
  const dt = clamp4(t - (S4.lastT || t), 0, .1); S4.lastT = t;
  heatGuard4(dt);
  afkCheck4();
  petTick19(t);
  if (live && typeof ride !== 'undefined' && ride && !playing && !path && speed > 3 && !ski84) {
    PET19.boardAcc += speed * dt;
    if (PET19.boardAcc >= 9) { PET19.boardAcc = 0; petAddXp19(1, 'board'); }
  }
  syncHud4(t);
  syncDaw4();
  boardTilt4(t, dt);
  updateSpeed4(t, speed);
  // auto-start rolling replay once audio is unlocked on a healthy device
  if (live && REP4.auto && !REP4.rec && !REP4.starting && !HEAT4.on && !document.hidden && ac && ac.state === 'running' && Date.now() - REP4.lastStart > 4000 && !rec83) {
    startReplay4();
  }
  // keep pet accessories visible when heat guard is on
  if (HEAT4.on && hero?.shadow) hero.shadow.visible = false;
}

// ─────────────────────────────────────────────────────────────────────────────
// 41 · Ramp physics visuals: tilt body/board to ramp slope + mini speedometer
// ─────────────────────────────────────────────────────────────────────────────
function boardTilt4(t, dt) {
  const o = (typeof hero !== 'undefined' && hero?.o) || null;
  const k = 1 - Math.exp(-dt * 9);
  if (!o || place === 3 || playing || !ride || slide) {
    TILT4.p += (0 - TILT4.p) * Math.min(1, dt * 8);
    TILT4.r += (0 - TILT4.r) * Math.min(1, dt * 8);
    return;
  }
  const air = jumpY > .12 || upV > .5;
  // 공중 트릭(백덤블링·프리즈·킥플립) 중에는 flipPose가 몸 회전을 소유하므로 o.rotation을 덮어쓰지 않는다.
  if (air || (typeof runLine !== 'undefined' && runLine.air?.flip)) {
    TILT4.p += (0 - TILT4.p) * k; TILT4.r += (0 - TILT4.r) * k;
    return;
  }
  let tp = 0, tr = 0;
  const gh = (ramp(px + .35, pz) - ramp(px - .35, pz)) / .7;
  const gz = (ramp(px, pz + .35) - ramp(px, pz - .35)) / .7;
  const fx = Math.sin(heading), fz = Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
  const slopeF = gh * fx + gz * fz, slopeR = gh * rx + gz * rz;
  tp = clamp4(-Math.atan(slopeF) * .92, -.58, .58); // uphill => lean back (nose up), downhill => lean forward
  tr = clamp4(Math.atan(slopeR) * .82, -.5, .5);   // bank into side slope
  TILT4.p += (tp - TILT4.p) * k; TILT4.r += (tr - TILT4.r) * k;
  o.rotation.x = TILT4.p; o.rotation.z = TILT4.r;
}
function updateSpeed4(t, speed) {
  const el = $('speed4'); if (!el) return;
  const show = live && typeof ride !== 'undefined' && ride && !playing && !document.body.classList.contains('view') && !document.body.classList.contains('intro') && !document.body.classList.contains('spraying') && !$('modal')?.open && !spray48;
  el.classList.toggle('show', !!show);
  if (!show) { SPD4.v = 0; SPD4.last = 0; return; }
  const kmh = Math.max(0, (Number.isFinite(speed) ? speed : 0) * 3.6);
  const dt = Math.min(.1, t - (SPD4.last || t));
  SPD4.v += (kmh - SPD4.v) * (1 - Math.exp(-(dt || .05) * 10)); SPD4.last = t;
  const val = $('speedVal4'); if (val) val.textContent = String(Math.round(SPD4.v)).padStart(2, '0');
  const boost = (typeof BOARD13 !== 'undefined' && t < BOARD13.boostUntil) || (typeof grade84 !== 'undefined' && grade84 > 1.4) || (RAMP4.speed > 7 && (RAMP4.gm || 0) > .05);
  el.classList.toggle('hot4', !!boost);
}

// ─────────────────────────────────────────────────────────────────────────────
// Steering · Track clip inspector: ✂ CHOP + speed + reverse (소리 편집 in tracks)
// ─────────────────────────────────────────────────────────────────────────────
const CHOP4B = { ins: 0, lo: 0, hi: 1, rate: 1, events: null, drag: null, snap: 0 };
const clipEdit84Orig4 = window.clipEdit84;
window.clipEdit84 = function (b) {
  const r = clipEdit84Orig4(b);
  try { enhanceClipEdit4(b); } catch (e) {}
  return r;
};
function enhanceClipEdit4(b) {
  const box = $('clipEd84'); if (!box || !b || !b.events?.length) return;
  const evs = b.events, first = evs[0], ins = first[0] | 0;
  CHOP4B.ins = ins; CHOP4B.events = evs; CHOP4B.lo = clamp4(first[2] ?? 0, 0, 1); CHOP4B.hi = clamp4(first[3] ?? 1, 0, 1); CHOP4B.rate = clamp4(first[6] ?? 1, .5, 1.5); CHOP4B.drag = null; CHOP4B.snap = 0;
  const html = `<div id=chopBox4 class=chopBox4>
    <div class=row><b>✂ ${tr4('구간 자르기(CHOP)', 'Chop')} · ${esc(names[ins] || ('#' + ins))}</b><button type=button onclick="openSoundEdit4()">${tr4('소리 편집 전체', 'Full sound editor')}</button></div>
    <canvas id=chopWave4 width=800 height=120 aria-label="${tr4('파형 구간 선택', 'Waveform slice')}"></canvas>
    <small id=chopRange4></small>
    <div class=row><button type=button onclick="chopPreview4()">▶ ${tr4('구간 들어보기', 'Preview slice')}</button><button type=button onclick="chopReset4()">↺ ${tr4('원래대로', 'Reset')}</button><button type=button onclick="chopReverse4()">⇄ ${tr4('뒤집기', 'Reverse')}</button></div>
    <label class=chopSpeed4><small>0.5× ${tr4('느리게', 'slow')}</small><input type=range min=.5 max=1.5 step=.05 value=${CHOP4B.rate} aria-label="${tr4('재생 속도', 'Speed')}" oninput="setClipRate4(+this.value)"><output id=chopRateOut4>${CHOP4B.rate.toFixed(2)}×</output><small>1.5× ${tr4('빠르게', 'fast')}</small></label>
    <small>${tr4('파형을 쓸어 구간을 그리고 양끝을 끌어 조절해요. 속도는 빈티지 샘플러처럼 음정도 함께 변해요.', 'Drag on the waveform to slice. Speed also changes pitch.')}</small>
  </div>`;
  box.insertAdjacentHTML('beforeend', html);
  drawChopWave4();
  const w = $('chopWave4');
  const pos = e => { const r = w.getBoundingClientRect(); return clamp4((e.clientX - r.left) / r.width, 0, 1); };
  w.onpointerdown = e => {
    e.preventDefault(); w.setPointerCapture(e.pointerId);
    const v = pos(e);
    CHOP4B.drag = { anchor: v, side: Math.min(Math.abs(v - CHOP4B.lo), Math.abs(v - CHOP4B.hi)) < .05 ? (Math.abs(v - CHOP4B.lo) < Math.abs(v - CHOP4B.hi) ? 'lo' : 'hi') : 'new' };
  };
  w.onpointermove = e => {
    if (!w.hasPointerCapture?.(e.pointerId)) return;
    const d = CHOP4B.drag; if (!d) return;
    const v = pos(e);
    if (d.side === 'lo') CHOP4B.lo = Math.min(CHOP4B.hi - .001, v);
    else if (d.side === 'hi') CHOP4B.hi = Math.max(CHOP4B.lo + .001, v);
    else { CHOP4B.lo = Math.min(d.anchor, v); CHOP4B.hi = Math.max(d.anchor, v); }
    drawChopWave4(); applyChopSlice4();
  };
  const up = () => { CHOP4B.drag = null; };
  w.onpointerup = up; w.onpointercancel = up;
}
function drawChopWave4() {
  const c = $('chopWave4'); if (!c) return;
  try {
    const g = c.getContext('2d'), W = c.width, H = c.height, b = create(CHOP4B.ins), a = b.getChannelData(0);
    g.clearRect(0, 0, W, H); g.fillStyle = '#0d1120'; g.fillRect(0, 0, W, H);
    for (let j = 0; j < 400; j++) {
      let mx = .015;
      for (let n = Math.floor(j * a.length / 400); n < (j + 1) * a.length / 400; n += Math.ceil(a.length / 60000)) mx = Math.max(mx, Math.abs(a[n]));
      const inR = j / 400 >= CHOP4B.lo && j / 400 < CHOP4B.hi;
      g.fillStyle = inR ? '#bde8bf' : '#45485a';
      g.fillRect(j * W / 400, H / 2 - 48 * mx, Math.ceil(W / 400), 96 * mx);
    }
    g.fillStyle = 'rgba(255,149,88,.13)'; g.fillRect(CHOP4B.lo * W, 0, (CHOP4B.hi - CHOP4B.lo) * W, H);
    for (const v of [CHOP4B.lo, CHOP4B.hi]) { g.fillStyle = '#ff9558'; g.fillRect(v * (W - 8), 0, 8, H); }
    const rg = $('chopRange4'); if (rg) rg.textContent = (CHOP4B.lo * b.duration).toFixed(2) + ' — ' + (CHOP4B.hi * b.duration).toFixed(2) + ' s';
  } catch (e) {}
}
function applyChopSlice4() {
  if (!CHOP4B.events) return;
  if (!CHOP4B.snap) { snapshot(); CHOP4B.snap = 1; }
  for (const e of CHOP4B.events) { e[2] = CHOP4B.lo; e[3] = CHOP4B.hi; }
  persistSong();
}
function chopReset4() {
  CHOP4B.lo = 0; CHOP4B.hi = 1; CHOP4B.rate = 1;
  if (!CHOP4B.snap) { snapshot(); CHOP4B.snap = 1; }
  for (const e of CHOP4B.events) { e[2] = 0; e[3] = 1; e[6] = 1; }
  const r = $('chopRateOut4'); if (r) r.textContent = '1.00×';
  const inp = $('chopBox4 input[type=range]'); if (inp) inp.value = 1;
  drawChopWave4(); persistSong();
  toast('↺ ' + tr4('구간·속도 원래대로', 'Reset slice & speed'));
}
function setClipRate4(v) {
  CHOP4B.rate = clamp4(+v || 1, .5, 1.5);
  if (!CHOP4B.snap) { snapshot(); CHOP4B.snap = 1; }
  for (const e of CHOP4B.events) e[6] = CHOP4B.rate;
  const o = $('chopRateOut4'); if (o) o.textContent = CHOP4B.rate.toFixed(2) + '×';
  persistSong();
}
function chopPreview4() {
  if (!CHOP4B.events?.length) return;
  wake(); try { preview?.stop?.(); } catch (e) {}
  const e = CHOP4B.events[0], i = e[0], dur = Math.min(e[5] || 1, 4);
  preview = sound([i, e[1] || 0, CHOP4B.lo, CHOP4B.hi, 0, Math.max(.4, dur), CHOP4B.rate]);
}
function chopReverse4() { toggleReverse4(CHOP4B.ins); drawChopWave4(); chopPreview4(); }
function openSoundEdit4() {
  const ins = CHOP4B.ins; pick(ins, false); lo = CHOP4B.lo; hi = CHOP4B.hi; rate = CHOP4B.rate; toolsMenu(1);
}

// ─────────────────────────────────────────────────────────────────────────────
// Settings decor: JSON backup row, pet chorus lock, visit stats
// ─────────────────────────────────────────────────────────────────────────────
const settingsOrig4 = window.settings;
window.settings = function () {
  settingsOrig4();
  try { decorateSettings4(); } catch (e) {}
};
function decorateSettings4() {
  const m = $('modal'); if (!m || !m.open) return;
  // pet chorus button: reflect adult-stage lock
  m.querySelectorAll('button').forEach(b => {
    if ((b.getAttribute('onclick') || '').includes('togglePetChorus')) {
      const lv = petLevel19();
      if (lv < 3) { b.disabled = true; b.textContent = '🐾 ' + tr4('펫 화음', 'Pet chorus') + ' 🔒 ' + tr4('성체 해금', 'Adult'); }
      else { b.disabled = false; b.textContent = '🐾 ' + tr4('펫 화음', 'Pet chorus') + ' ' + (prefs.petChorus ? 'ON' : 'OFF'); }
    }
  });
  if (!$('jbRow4') && !m.querySelector('#jbFile4')) {
    const wrap = document.createElement('div'); wrap.id = 'jbRow4';
    wrap.innerHTML = `<p><small>${tr4('백업 · 내보내기 / 복원 (JSON)', 'Backup · export / restore (JSON)')}</small></p>` + jsonBackup4();
    const sl = m.querySelector('.slider74'); if (sl) sl.before(wrap); else m.append(wrap);
  }
  if (!$('heatInfo4')) {
    const p = document.createElement('p'); p.id = 'heatInfo4'; p.className = 'heatInfo4';
    p.innerHTML = `<small>🌡 ${tr4('저FPS·발열 보호', 'Heat guard')} · ${HEAT4.on ? tr4('절감 모드 동작 중', 'reduced mode') : tr4('자동 대기', 'auto')} (${Math.round(HEAT4.fps || fps81 || 60)} FPS)</small>`;
    const sl = m.querySelector('.slider74'); if (sl) sl.after(p); else m.append(p);
  }
}

// keep chat form rate guard (도배 방지)
function installChatGuard4() {
  const form = $('quickform'); if (!form) return;
  const orig = form.onsubmit;
  const G = { last: 0, body: '', at: 0 };
  form.onsubmit = function (e) {
    const input = $('chatline');
    if (input) {
      const s = input.value.trim(), now = Date.now();
      if (s) {
        if (now - G.last < 1200) { e.preventDefault(); toast('💬 ' + tr4('도배 방지 · 잠깐 천천히', 'Slow down a moment')); endChat(); return false; }
        if (s === G.body && now - G.at < 6000) { e.preventDefault(); toast('💬 ' + tr4('같은 말은 잠시 뒤에', 'Same message · wait a moment')); endChat(); return false; }
        G.last = now; G.body = s; G.at = now;
      }
    }
    return orig ? orig.call(this, e) : undefined;
  };
}

function stage4Boot() {
  if (S4.boot) return; S4.boot = true;
  loadPro4();
  buildHud4();
  installChatGuard4();
  const modal = $('modal');
  if (modal) new MutationObserver(() => { if (!modal.open && $('help4')) $('help4').remove(); }).observe(modal, { attributes: true, attributeFilter: ['open'] });
  console.log('JJ:AM Stage 4 ready · FREE_MODE=' + FREE_MODE);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', stage4Boot); else stage4Boot();
