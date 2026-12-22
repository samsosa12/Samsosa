/* JJ:AM DAW — project.js : project & WAV export screen + Sound Library screen */
(function () {
  'use strict';
  const U = window.U;

  /* ============================================================
     PROJECT & EXPORT
     ============================================================ */
  const Pj = { _exporting: false, _lastExport: null };
  const el = id => document.getElementById(id);
  function safeName(s) { return String(s || 'project').replace(/[^a-zA-Z0-9가-힣_. -]/gu, '_').trim().slice(0, 40) || 'project'; }
  function fmtDate(iso) { try { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; } catch (_) { return ''; } }

  Pj.init = function () {
    el('projBack').addEventListener('click', () => { if (window.App) App.goBack(); });
    el('projBody').addEventListener('click', Pj._onClick);
    el('projBody').addEventListener('change', Pj._onChange);
    el('projBody').addEventListener('input', Pj._onInput);
  };
  Pj.show = function () { Pj._exporting = false; Pj.render(); };

  Pj.render = function () {
    if (!el('projBody')) return;
    const p = Store.project, m = p.master;
    const anySolo = p.tracks.some(t => t.solo);
    const soloCount = p.tracks.filter(t => t.solo).length;
    const mutedCount = p.tracks.filter(t => t.mute).length;
    const lib = Store.library();
    const durSec = p.bars * 4 * 60 / p.bpm + 1.8;
    let html = `
    <section class="pcard">
      <h3>${U.icon('settings', 16)} 프로젝트 정보</h3>
      <div class="pf-row">
        <label>이름</label><input id="pjName" class="txt" value="${U.esc(p.name)}" maxlength="30">
      </div>
      <div class="pf-row">
        <label>템포</label><button class="icon-btn sm" id="pjBpmDown">−</button><b class="mono" id="pjBpmVal">${p.bpm} BPM</b><button class="icon-btn sm" id="pjBpmUp">+</button><button class="btn-ghost sm" id="pjTap" title="박자에 맞춰 두드리면 BPM이 맞춰져요">🥁 TAP</button>
        <span class="sep"></span><label>마디</label>
        <div class="chiprow" id="pjBarsRow">${Store.BAR_STEPS.map(b => `<button class="chip sm ${p.bars === b ? 'on' : ''}" data-pjbars="${b}">${b}마디</button>`).join('')}</div>
      </div>
      <div class="pf-row">
        <label>스윙</label><div class="pj-sl" id="pjSwing"></div><b id="pjSwingV">${Math.round((p.swing || 0) * 100)}%</b>
        <span class="sep"></span>
        <button class="toggle-chip sm ${p.loop ? 'on' : ''}" id="pjLoop">${p.loop ? '루프 ON' : '루프 OFF'}</button>
        <button class="toggle-chip sm ${p.metronome ? 'on' : ''}" id="pjMetro">${p.metronome ? '메트로놈 ON' : '메트로놈 OFF'}</button>
      </div>
    </section>

    <section class="pcard">
      <h3>🎨 피아노 스킨 테마 <span class="muted">· 피아노 스킨 색에 맞춰 건반·패드·내비 색이 따라 변해요</span></h3>
      <div class="theme-picker">${(window.JJAMTheme ? JJAMTheme.LIST.map(id => {
        const pr = JJAMTheme.PRESETS[id]; const on = ((window.JJAMTheme.current() || {}).id) === id;
        return `<button class="theme-opt ${on ? 'on' : ''}" data-pjtheme="${id}" style="--tc:${pr.accent};--tc2:${pr.accent2}"><i></i><b>${U.esc(pr.name)}</b><span>${pr.accent}</span></button>`;
      }).join('') : '')}</div>
      <div class="muted">프리셋: ${window.JJAMTheme ? JJAMTheme.LIST.join(' · ') : ''} — 호스트 게임은 <b>JJAM_DAW.setTheme('sakura')</b> 또는 <b>{ accent, accent2, keysBg, text }</b>, <b>postMessage { type:'setTheme', theme }</b> 로 스킨 색을 넘길 수 있어요.</div>
    </section>

    <section class="pcard">
      <h3>${U.icon('save', 16)} 저장 & 불러오기 <span class="muted">· 이 브라우저에 자동 저장돼요</span></h3>
      <div class="pf-row">
        <button class="btn-accent" id="pjSave">💾 현재 프로젝트 저장</button>
        <button class="btn-ghost" id="pjNewEmpty">＋ 새 빈 프로젝트</button>
        <button class="btn-ghost" id="pjNewDemo">✨ 스타터 비트</button>
      </div>
      <div class="lib-list">${lib.length ? lib.map(it => `
        <div class="lib-item ${it.id === p.id ? 'cur' : ''}">
          <div class="li-main"><b>${U.esc(it.name)}</b><span class="muted">${it.bpm} BPM · ${it.bars}마디 · 트랙 ${it.trackCount} · ${fmtDate(it.updatedAt)}${it.id === p.id ? ' · 현재' : ''}</span></div>
          <button class="btn-ghost sm" data-pjload="${it.id}">불러오기</button>
          <button class="btn-ghost sm" data-pjdup="${it.id}">복제</button>
          <button class="btn-ghost sm danger" data-pjdel="${it.id}">삭제</button>
        </div>`).join('') : `<div class="muted pad">저장된 프로젝트가 아직 없어요</div>`}</div>
    </section>

    <section class="pcard">
      <h3>${U.icon('save', 16)} JSON 백업 · 기기 간 이동 <span class="muted">· 노트·클립·믹스·마스터·XY 자동화 전부 포함</span></h3>
      <div class="pf-row">
        <button class="btn-ghost" id="pjExpJson">⬇ 프로젝트 JSON 내보내기</button>
        <button class="btn-ghost" id="pjImpJsonBtn">⬆ JSON 불러오기</button>
        <input type="file" id="pjImpJson" accept=".json,application/json" hidden>
        <span class="muted" id="pjJsonInfo">${p.tracks.length}트랙 · 노트 ${p.tracks.reduce((s, t) => s + (t.clips || []).reduce((a, c) => a + ((c.notes && c.notes.length) || 0), 0), 0)}개 · ${p.bpm} BPM</span>
      </div>
    </section>

    <section class="pcard exp-card">
      <h3>${U.icon('down2', 16)} WAV 내보내기 <span class="muted">· 오프라인 렌더가 라이브와 같은 믹스 + 마스터 체인(EQ · 글루 컴프 · 워름스 · 리미터)을 통과해요</span></h3>
      <div class="exp-summary">
        <div class="exp-chip"><span>길이</span><b>${p.bars}마디 · ${U.fmtTime(durSec)}</b></div>
        <div class="exp-chip"><span>포맷</span><b>44.1kHz · 16-bit 스테레오</b></div>
        <div class="exp-chip"><span>마스터</span><b>${m.bypass ? '바이패스 (드라이)' : 'EQ + Glue + Limiter ' + (m.ceiling ?? -1).toFixed(1) + 'dB'}</b></div>
      </div>
      <div class="exp-tracks">${p.tracks.map(t => `<span class="exp-track ${t.mute ? 'muted' : ''} ${t.solo ? 'solo' : ''}"><i style="background:${t.color}"></i>${U.esc(t.name)}${t.mute ? ' (음소거)' : ''}${t.solo ? ' (SOLO)' : ''}${t.clips.some(c => c.mute) ? ' · 클립 음소거' : ''}</span>`).join('') || '<span class="muted">트랙 없음</span>'}</div>
      ${anySolo ? `<div class="warnbox"><span class="wb-txt">▲ SOLO ${soloCount}개 트랙이 켜져 있습니다. 기본 내보내기는 <b>솔로를 무시하고 전체 믹스</b>로 내보냅니다.</span><label class="chk"><input type="checkbox" id="expSoloOnly"> 솔로된 트랙만 내보내기</label></div>` : ''}
      ${m.bypass ? `<div class="warnbox"><span class="wb-txt">▲ Master FX 바이패스(B)가 켜져 있어 EQ·컴프·리미터 없이 그대로 렌더됩니다.</span></div>` : ''}
      ${p.tracks.length > 0 && mutedCount === p.tracks.length ? `<div class="warnbox red"><span class="wb-txt">▲ 모든 트랙이 음소거 상태라 무음이 됩니다.</span></div>` : ''}
      <div class="pf-row exp-row">
        <button class="btn-accent big" id="expBtn">⬇ WAV 내보내기 (전체 믹스 · 마스터링 적용)</button>
        <span class="muted" id="expSoloHint">${anySolo ? '기본 = 전체 믹스 (솔로 무시)' : '포함 트랙: ' + p.tracks.filter(t => !t.mute).length + '개'}</span>
      </div>
      <div class="exp-result" id="expResult">${Pj._lastExport ? Pj._resultHtml(Pj._lastExport) : ''}</div>
    </section>`;
    el('projBody').innerHTML = html;
    const sw = el('pjSwing'), sl = U.makeSlider({
      min: 0, max: 60, step: 1, value: Math.round((p.swing || 0) * 100), label: '스윙',
      onInput: v => { p.swing = v / 100; el('pjSwingV').textContent = v + '%'; Store.touch(); },
    });
    if (sw) sw.replaceWith(sl.el);
  };

  Pj._resultHtml = function (r) {
    return `<div class="exp-ok ${r.silent ? 'silent' : ''}">
      <b>${r.silent ? '⚠ 무음 WAV — 내보내지 않았어요' : '✓ 내보내기 완성 · ' + U.esc(r.filename)}</b>
      <div class="exp-stats">
        <span>길이 <b>${r.duration.toFixed(1)}s</b></span><span>크기 <b>${(r.bytes / 1048576).toFixed(2)} MB</b></span>
        <span>Peak <b>${r.peakDb.toFixed(2)} dBFS</b></span><span>RMS <b>${r.rmsDb.toFixed(1)} dBFS</b></span>
        <span>클립 샘플 <b>${r.clipCount}</b></span><span>포함 트랙 <b>${r.tracks}</b>개</span>
        <span>${r.bypass ? '마스터 바이패스' : '마스터 체인 ✓'}</span><span>${r.silent ? '무음' : '무음 아님 ✓'}</span>
      </div>
      ${r.silent ? `<div class="muted">트랙 음소거와 클립 상태를 확인해 주세요.</div>` : `<button class="btn-ghost sm" id="expAgain">⬇ 다시 다운로드</button>`}
    </div>`;
  };

  Pj._onClick = function (e) {
    const p = Store.project;
    if (e.target.closest('#pjSave')) {
      const name = (el('pjName') && el('pjName').value.trim()) || p.name;
      const saved = Store.saveToLibrary(name);
      Pj._lastExport = null;
      Pj.render();
      U.toast(saved && saved.saved === false ? '⚠ 저장 공간이 부족해 목록에 저장하지 못했어요 — WAV로 내보내 백업하세요' : '💾 프로젝트를 저장했어요');
      if (window.App) App.updateTransport();
      return;
    }
    const tb = e.target.closest('[data-pjtheme]');
    if (tb) {
      if (window.JJAMTheme) {
        const id = JJAMTheme.apply(tb.dataset.pjtheme);
        if (window.Piano) { try { Piano.render(); } catch (_) {} }
        if (window.Embed && Embed.sync) Embed.sync();
        Pj.render();
        U.toast('🎨 피아노 스킨 · ' + ((JJAMTheme.PRESETS[id] || {}).name || id));
      }
      return;
    }
    if (e.target.closest('#pjExpJson')) { Pj.exportJson(); return; }
    if (e.target.closest('#pjImpJsonBtn')) { const inp = el('pjImpJson'); if (inp) inp.click(); return; }
    if (e.target.closest('#pjTap')) { if (window.App) App.tapTempo(); return; }
    if (e.target.closest('#pjNewEmpty')) { Store.newProject('empty'); Pj.render(); if (window.App) { App.setView('tracks'); App.setSub('arrange'); App.updateTransport(); } U.toast('빈 프로젝트를 만들었어요'); return; }
    if (e.target.closest('#pjNewDemo')) { Store.newProject('demo'); Pj.render(); if (window.App) { App.updateTransport(); App.refreshVisible(); } U.toast('스타터 비트를 불러왔어요'); return; }
    const bars = e.target.closest('[data-pjbars]');
    if (bars) {
      if (window.Undo) Undo.mark();
      p.bars = +bars.dataset.pjbars;
      // keep the custom cycle loop region inside the new song length
      if (p.loopRegion) { const mx = p.bars - 1; p.loopRegion.startBar = Math.min(p.loopRegion.startBar | 0, mx); p.loopRegion.endBar = Math.max(p.loopRegion.startBar, Math.min(p.loopRegion.endBar | 0, mx)); }
      Store.touch(true); Pj.render(); if (window.Arrange) Arrange.render(); if (window.Mpc) Mpc.render(); return;
    }
    if (e.target.closest('#pjBpmDown')) { const n = U.clamp(p.bpm - 1, 40, 220); if (n !== p.bpm) { if (window.Undo) Undo.markCoalesced('bpm', 450); p.bpm = n; Store.touch(true); } Pj.render(); if (window.App) App.updateTransport(); return; }
    if (e.target.closest('#pjBpmUp')) { const n = U.clamp(p.bpm + 1, 40, 220); if (n !== p.bpm) { if (window.Undo) Undo.markCoalesced('bpm', 450); p.bpm = n; Store.touch(true); } Pj.render(); if (window.App) App.updateTransport(); return; }
    if (e.target.closest('#pjLoop')) { if (window.Undo) Undo.mark(); p.loop = !p.loop; Store.touch(true); Pj.render(); if (window.Arrange) Arrange.render(); if (window.App) App.updateTransport(); return; }
    if (e.target.closest('#pjMetro')) { if (window.Undo) Undo.mark(); p.metronome = !p.metronome; Store.touch(true); Pj.render(); if (window.App) App.updateTransport(); return; }
    const ld = e.target.closest('[data-pjload]');
    if (ld) { if (Store.loadLibraryItem(ld.dataset.pjload)) { Pj.render(); if (window.App) { App.updateTransport(); App.refreshVisible(); } if (window.Arrange) Arrange.render(); if (window.Piano) Piano.render(); U.toast('프로젝트를 불러왔어요'); } return; }
    const dp = e.target.closest('[data-pjdup]');
    if (dp) {
      const src = Store.library().find(x => x.id === dp.dataset.pjdup);
      if (src) {
        let copy = null;
        try { copy = JSON.parse(JSON.stringify(src)); } catch (_) { copy = null; }
        if (copy) {
          copy.id = U.uid('p');
          copy.name = (String(src.name || '프로젝트') + ' 복사').slice(0, 30);
          copy.updatedAt = U.nowIso();
          if (copy.data && typeof copy.data === 'object') { copy.data.id = copy.id; copy.data.name = copy.name; copy.data.updatedAt = copy.updatedAt; }
          const ok = Store.addLibraryItem(copy);
          Pj.render();
          U.toast(ok ? `⧉ "${copy.name}" 복제 저장됨` : '⚠ 저장 공간이 부족해 복제하지 못했어요');
        }
      }
      return;
    }
    const dl = e.target.closest('[data-pjdel]');
    if (dl) { const ok = Store.deleteLibraryItem(dl.dataset.pjdel); Pj.render(); U.toast(ok ? '저장 목록에서 삭제' : '⚠ 저장 공간 오류로 삭제하지 못했어요'); return; }
    if (e.target.closest('#expBtn')) { Pj.exportWav(); return; }
    if (e.target.closest('#expAgain') && Pj._lastExport && Pj._lastExport.url) { const a = document.createElement('a'); a.href = Pj._lastExport.url; a.download = Pj._lastExport.filename; document.body.append(a); a.click(); a.remove(); return; }
  };
  Pj._onChange = function (e) {
    const p = Store.project;
    if (e.target.id === 'pjName') { if (window.Undo) Undo.markCoalesced('pj-name', 900); p.name = e.target.value.trim().slice(0, 30) || '제목 없음'; Store.touch(); if (window.App) App.updateTransport(); }
    if (e.target.id === 'pjImpJson') { const f = e.target.files && e.target.files[0]; if (f) Pj.importJsonFile(f); e.target.value = ''; }
  };
  Pj._onInput = function (e) {
    if (e.target && e.target.id === 'pjName') {
      const p = Store.project;
      if (window.Undo) Undo.markCoalesced('pj-name', 900);
      p.name = e.target.value.trim().slice(0, 30) || '제목 없음';
      Store.touch();
      if (window.App) App.updateTransport();
    }
  };

  Pj.exportJson = function () {
    const p = Store.project;
    const text = Store.exportProjectJSON();
    const blob = new Blob([text], { type: 'application/json' });
    const filename = `JJAM-DAW_${safeName(p.name)}.jjam.json`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 4000);
    window.__lastJsonExport = { filename, bytes: blob.size, tracks: p.tracks.length };
    U.toast(`⬇ 프로젝트 JSON 내보내기 · ${filename}`);
    return text;
  };

  Pj.importJsonFile = async function (file) {
    try {
      const text = await file.text();
      const ok = Store.importProjectJSON(text);
      if (!ok) { U.toast('⚠ JSON을 읽지 못했어요 — JJ:AM DAW 프로젝트 백업 파일인지 확인해 주세요'); return false; }
      if (window.App) { App.updateTransport(); App.refreshVisible(); }
      if (window.Arrange) Arrange.render();
      if (window.Piano) Piano.render();
      if (window.Mpc) Mpc.render();
      if (window.Mixer) Mixer.render();
      if (Store.ui.view === 'project') Pj.render();
      const p = Store.project;
      const notes = p.tracks.reduce((s, t) => s + (t.clips || []).reduce((a, c) => a + ((c.notes && c.notes.length) || 0), 0), 0);
      U.toast(`⬆ 프로젝트 불러옴 · ${p.tracks.length}트랙 · 노트 ${notes}개`);
      return true;
    } catch (e) { U.toast('⚠ JSON을 읽지 못했어요'); return false; }
  };

  Pj.exportWav = async function () {
    if (Pj._exporting) return;
    const p = Store.project;
    const soloOnly = el('expSoloOnly') && el('expSoloOnly').checked;
    const ignoreSolo = !soloOnly;
    const btn = el('expBtn'), out = el('expResult');
    if (!p.tracks.length) { U.toast('트랙이 없어 내보낼 소리가 없어요'); return; }
    Pj._exporting = true;
    if (btn) { btn.disabled = true; btn.textContent = '렌더링 중…'; }
    if (out) out.innerHTML = `<div class="exp-busy"><i class="spin"></i> 오프라인 렌더 중 — 채널 스트립 → 마스터 EQ → 글루 컴프 → 워름스 → 리미터 체인을 통과합니다…</div>`;
    try {
      await new Promise(r => setTimeout(r, 30));
      const res = await Engine.renderMix(p, { ignoreSolo });
      const included = p.tracks.filter(t => !t.mute && (ignoreSolo || !p.tracks.some(x => x.solo) || t.solo));
      const peakDb = U.linToDb(res.peak), rmsDb = U.linToDb(res.rms);
      const silent = res.peak < 0.0008 || included.length === 0;
      const filename = `JJAM-DAW_${safeName(p.name)}_${p.bpm}bpm.wav`;
      let url = null;
      if (!silent) {
        const blob = Engine.encodeWav(res.buffer);
        url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
        Pj._lastExport = { filename, url, bytes: blob.size, duration: res.duration, peakDb, rmsDb, clipCount: res.clipCount, tracks: included.length, silent: false, bypass: !!p.master.bypass, peak: res.peak, rms: res.rms, withPerf: res.withPerf };
        window.__lastExport = { filename, bytes: blob.size, peak: res.peak, rms: res.rms, duration: res.duration, clipCount: res.clipCount, tracks: included.length, withPerf: res.withPerf, blob };
      } else {
        Pj._lastExport = { filename, url: null, bytes: 0, duration: res.duration, peakDb: peakDb === -120 ? -120 : peakDb, rmsDb, clipCount: res.clipCount, tracks: included.length, silent: true, bypass: !!p.master.bypass };
      }
      if (out) out.innerHTML = Pj._resultHtml(Pj._lastExport);
      U.toast(silent ? '⚠ 무음입니다 — 내보내지 않았어요' : `⬇ WAV 완성 · Peak ${peakDb.toFixed(1)} dBFS · ${(Pj._lastExport.bytes / 1048576).toFixed(1)}MB`);
    } catch (e) {
      if (out) out.innerHTML = `<div class="exp-ok silent"><b>⚠ 내보내기 실패</b><div class="muted">${U.esc(String(e && e.message || e))}</div></div>`;
      U.toast('내보내기 실패');
    } finally {
      Pj._exporting = false;
      if (btn) { btn.disabled = false; btn.textContent = '⬇ WAV 내보내기 (전체 믹스 · 마스터링 적용)'; }
    }
  };

  /* ============================================================
     SOUND LIBRARY (built-in multi-note loops & chops)
     ============================================================ */
  const Lib = { _rendered: {}, _renderingId: null, _playingId: null };
  Lib.init = function () {
    el('libBack').addEventListener('click', () => { if (window.App) App.goBack(); });
    el('libBody').addEventListener('click', Lib._onClick);
    Loops.onPreviewEnd = () => { Lib._playingId = null; Lib._syncPlayBtns(); };
  };
  Lib.show = function () {
    Lib.render();
    Lib._renderAll();
  };
  Lib.hide = function () { Loops.stopPreview(); Lib._playingId = null; };

  Lib.render = function () {
    const host = el('libBody'); if (!host) return;
    const bpm = Store.project.bpm;
    el('libBpmNote').textContent = `현재 템포 ${bpm} BPM에 맞춰 실시간 렌더 · 스케일/장르별 멀티노트 루프 & 촙`;
    host.innerHTML = `<div class="lib-grid">` + Loops.DEFS.map(d => {
      const key = d.id + '@' + bpm;
      const ready = Lib._rendered[key];
      return `<div class="lcard" data-loop="${d.id}" style="--c:${d.color}">
        <div class="lc-head">
          <div class="lc-title"><b>${U.esc(d.name)}</b><span class="lc-tags"><i class="tg">${U.esc(d.genre)}</i><i>${U.esc(d.scale)}</i><i>${d.beats % 4 === 0 ? d.beats / 4 + '마디' : d.beats + '박'}</i></span></div>
        </div>
        <div class="lc-wavewrap"><canvas class="lc-wave"></canvas><span class="lc-loading ${ready ? 'done' : ''}">${ready ? '' : '렌더 준비 중…'}</span></div>
        <div class="lc-btns">
          <button class="btn-ghost sm" data-lplay="${d.id}">▶ 듣기</button>
          <button class="btn-accent sm" data-ladd="${d.id}">＋ 트랙에 넣기</button>
          <button class="btn-ghost sm" data-lslice="${d.id}">🥁 16패드로</button>
          <button class="btn-ghost sm" data-lsamp="${d.id}">🎹 샘플러로</button>
        </div>
      </div>`;
    }).join('') + `</div>`;
    U.$$('.lcard', host).forEach(card => {
      const key = card.dataset.loop + '@' + bpm;
      if (Lib._rendered[key]) Lib._drawWave(card, Lib._rendered[key]);
    });
    Lib._syncPlayBtns();
  };

  Lib._renderAll = async function () {
    const bpm = Store.project.bpm;
    if (Lib._busy) return; Lib._busy = true;
    try {
      for (const d of Loops.DEFS) {
        const key = d.id + '@' + bpm;
        if (Lib._rendered[key]) continue;
        try {
          const r = await Loops.render(d.id, bpm);
          Lib._rendered[key] = r;
          const card = el('libBody') && el('libBody').querySelector(`.lcard[data-loop="${d.id}"]`);
          if (card) Lib._drawWave(card, r);
        } catch (e) { /* skip */ }
      }
    } finally { Lib._busy = false; }
  };

  Lib._drawWave = function (card, r) {
    const cv = card.querySelector('.lc-wave'); if (!cv) return;
    const data = Store.audioCache.get(r.audioId); if (!data) return;
    const { ctx, w, h, dpr } = U.fitCanvas(cv);
    ctx.clearRect(0, 0, w, h);
    const peaks = data.peaks, n = peaks.length, bd = 60 / Store.project.bpm;
    const loopDur = r.loopDur || (r.def.beats * bd);
    const frac = Math.min(1, loopDur / data.duration);
    const mid = h / 2;
    const bars = Math.max(20, Math.floor(w / (2.5 * dpr)));
    for (let i = 0; i < bars; i++) {
      const t = (i / bars) * loopDur;
      const idx = U.clamp(Math.floor((t / data.duration) * n), 0, n - 1);
      const p = peaks[idx] || 0;
      const bh = Math.max(1, p * mid * 0.95);
      ctx.fillStyle = i / bars < frac ? card.style.getPropertyValue('--c') || '#22d3ee' : 'rgba(255,255,255,.2)';
      ctx.globalAlpha = 0.85;
      ctx.fillRect(i * (w / bars), mid - bh, Math.max(1, w / bars - 1), bh * 2);
    }
    ctx.globalAlpha = 1;
    const ld = card.querySelector('.lc-loading'); if (ld) ld.classList.add('done');
  };

  Lib._syncPlayBtns = function () {
    if (!el('libBody')) return;
    U.$$('[data-lplay]', el('libBody')).forEach(b => {
      const on = Lib._playingId === b.dataset.lplay;
      b.textContent = on ? '■ 정지' : '▶ 듣기';
      b.classList.toggle('on', on);
    });
  };

  Lib._onClick = async function (e) {
    const bpm = Store.project.bpm;
    const play = e.target.closest('[data-lplay]');
    if (play) {
      const id = play.dataset.lplay;
      if (Lib._playingId === id) { Loops.stopPreview(); Lib._playingId = null; Lib._syncPlayBtns(); return; }
      Lib._playingId = id; Lib._syncPlayBtns();
      try { await Loops.preview(id); } catch (err) { U.toast('렌더 실패'); }
      return;
    }
    const add = e.target.closest('[data-ladd]');
    if (add) {
      const id = add.dataset.ladd; const d = Loops.def(id);
      U.toast('렌더링 중…');
      const r = await Loops.render(id, bpm);
      const bd = 60 / bpm;
      const loopDur = r.loopDur || d.beats * bd;
      const res = Loops.addLoopAsClip({ audioId: r.audioId }, loopDur, d.name);
      if (window.App) { App.setView('tracks'); App.setSub('arrange'); }
      if (window.Arrange) Arrange.render();
      U.toast(`"${d.name}" → ${res.track.name} 트랙에 오디오 클립으로 추가됐어요`);
      return;
    }
    const slice = e.target.closest('[data-lslice]');
    if (slice) {
      const id = slice.dataset.lslice; const d = Loops.def(id);
      U.toast('슬라이스 준비 중…');
      const r = await Loops.render(id, bpm);
      const res = Loops.createSliceTrack(id, { audioId: r.audioId }, d.name);
      if (!res) { U.toast('슬라이스 실패'); return; }
      if (window.App) App.setView('mpc');
      if (window.Mpc) Mpc.render();
      U.toast(`🥁 ${res.count}개 슬라이스 → "${res.track.name}" 트랙 · MPC 패드에서 두드려 보세요`);
      return;
    }
    const samp = e.target.closest('[data-lsamp]');
    if (samp) {
      const id = samp.dataset.lsamp; const d = Loops.def(id);
      U.toast('샘플러 준비 중…');
      const r = await Loops.render(id, bpm);
      const t = Loops.createSamplerTrack(id, { audioId: r.audioId }, d.name, r.loopDur);
      if (!t) { U.toast('샘플러 생성 실패'); return; }
      if (window.App) App.setView('piano');
      if (window.Piano) Piano.render();
      U.toast(`🎹 "${d.name}" 샘플러 트랙 완성 — 건반으로 멜로디를 연주해 보세요`);
      return;
    }
  };

  window.Project = Pj;
  window.Library = Lib;
})();
