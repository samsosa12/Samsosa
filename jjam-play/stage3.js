// JJ:AM Remaster · Stage 1 polish (32/33/34/36) + HUD diet + Stage 3 (13~18, 26, 35)
// Everything in this file is additive: it hooks into the existing frame loop and UI
// without touching Stage 1/2 systems (sound pack, DAW, JAM DJ, maps, quests).
'use strict';

const S3 = { t: 0, el: {}, err: 0 };

// ─────────────────────────────────────────────────────────────────────────────
// 0. Shared helpers + tiny additive FX pool
// ─────────────────────────────────────────────────────────────────────────────
function s3Clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function s3Hex(c) { return new T.Color(c); }

const FX3 = { mesh: null, scene: null, parts: [], max: 280, dummy: null, col: null };
function fx3Mesh(sceneNow) {
  if (!FX3.mesh || FX3.scene !== sceneNow || FX3.mesh.parent !== sceneNow) {
    if (FX3.mesh && FX3.mesh.parent) FX3.mesh.removeFromParent();
    const mat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false, blending: T.AdditiveBlending });
    const m = new T.InstancedMesh(cube, mat, FX3.max);
    m.frustumCulled = false;
    m.count = 0;
    m.userData.temp = true;
    m.renderOrder = 6;
    m.setColorAt(0, new T.Color(1, 1, 1));
    m.instanceColor.needsUpdate = true;
    sceneNow.add(m);
    FX3.mesh = m; FX3.scene = sceneNow; FX3.parts = [];
    FX3.dummy = new T.Matrix4(); FX3.col = new T.Color();
  }
  return FX3.mesh;
}
function fx3Spawn(sceneNow, x, y, z, vx, vy, vz, life, size, color, grav = 0, drag = 0.985, sx = 1, sy = 1, sz = 1) {
  if (FX3.parts.length >= FX3.max) return;
  FX3.parts.push({ x, y, z, vx, vy, vz, t: 0, life, size, color: s3Hex(color), grav, drag, sx, sy, sz });
}
function fx3Update(dt, sceneNow) {
  const mesh = FX3.mesh;
  if (!mesh || mesh.parent !== sceneNow) return;
  const { dummy, col } = FX3;
  let n = 0;
  for (let i = 0; i < FX3.parts.length; i++) {
    const p = FX3.parts[i];
    p.t += dt;
    if (p.t >= p.life) continue;
    p.vy -= p.grav * dt;
    p.vx *= p.drag; p.vy *= p.drag; p.vz *= p.drag;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const u = p.t / p.life;
    // Reverb-like afterglow: quick pop then soft ease-out fade (no hard 0.1s cutoff)
    const s = p.size * Math.pow(1 - u, 0.62) * (1 + 0.12 * Math.sin(u * Math.PI));
    dummy.makeScale(s * p.sx, s * p.sy, s * p.sz);
    dummy.setPosition(p.x, p.y, p.z);
    mesh.setMatrixAt(n, dummy);
    const f = Math.pow(1 - u, 1.55);
    col.setRGB(p.color.r * f, p.color.g * f, p.color.b * f);
    mesh.setColorAt(n, col);
    FX3.parts[n++] = p;
  }
  FX3.parts.length = n;
  mesh.count = n;
  mesh.visible = n > 0;
  if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
}

// ─────────────────────────────────────────────────────────────────────────────
// HUD 전면 다이어트 · folding menu (≡)
// ─────────────────────────────────────────────────────────────────────────────
const HUD_MENU_MOVES = [
  ['inbox', '우편', 'Mail'], ['travel', '이벤트', 'Events'], ['bag74', '가방', 'Bag'], ['opts74', '설정', 'Settings'],
  ['after78', '월드', 'Worlds'], ['orbitTab', '우주', 'Orbit'], ['toggle88', '눈싸움', 'Snow'], ['man88', '눈사람', 'Snowman']
];
const HUD_MENU_ROWS = ['streetSwitch', 'population', 'nowFelix'];
// r9 · action buttons moved out of ≡ into popouts (pose/spray/mic) are parked hidden so existing references keep working
const HUD_MENU_HIDE4 = ['pose74', 'can48', 'micbtn'];

function hudDiet() {
  const hud = $('hud');
  if (!hud) return;
  if (!$('hudHub')) {
    const hub = document.createElement('button');
    hub.id = 'hudHub'; hub.type = 'button';
    hub.title = tr('메뉴', 'Menu'); hub.setAttribute('aria-label', hub.title); hub.setAttribute('aria-haspopup', 'true');
    hub.innerHTML = '<span>☰</span>';
    hub.onclick = () => hudHubToggle();
    hud.append(hub);
  }
  if (!$('hudVeil')) {
    const veil = document.createElement('div');
    veil.id = 'hudVeil'; veil.onclick = () => hudHubToggle(false);
    document.body.append(veil);
  }
  if (!$('hudMenu')) {
    const menu = document.createElement('div');
    menu.id = 'hudMenu'; menu.setAttribute('aria-hidden', 'true');
    // r9 · ≡ is a standard game options panel: sound · controls · display · account/backup · help · replay (everything else folded under "More")
    menu.innerHTML = `<div class="hmHead"><b>${tr('옵션', 'OPTIONS')}</b><button type="button" class="hmX" aria-label="${tr('닫기', 'Close')}" onclick="hudHubToggle(false)">✕</button></div>
      <div class="optGrid4" id="optGrid4">
        <button type="button" class="optTile4" onclick="optMenu4('sound')"><span>🔊</span><small>${tr('사운드', 'Sound')}</small></button>
        <button type="button" class="optTile4" onclick="optMenu4('control')"><span>🎮</span><small>${tr('조작', 'Controls')}</small></button>
        <button type="button" class="optTile4" onclick="optMenu4('gfx')"><span>🖼</span><small>${tr('그래픽', 'Display')}</small></button>
        <button type="button" class="optTile4" onclick="optMenu4('account')"><span>☁</span><small>${tr('계정 · 백업', 'Account · Backup')}</small></button>
        <button type="button" class="optTile4" onclick="optMenu4('help')"><span>❓</span><small>${tr('도움말', 'Help')}</small></button>
        <button type="button" class="optTile4" onclick="optMenu4('replay')"><span>🎬</span><small>${tr('리플레이', 'Replay')}</small></button>
      </div>
      <details class="optMore4"><summary>${tr('더 보기 · 월드 · 화면 · 도구', 'More · world · capture · tools')}</summary>
        <div class="optProRow4"><button type="button" class="optPro4" onclick="hudHubToggle(false);proPanel4()">✦ PRO · ${tr('스템 · MIDI · 스윙 · 스케일', 'Stems · MIDI · Swing · Scale')}</button></div>
        <div class="hmTiles" id="hmTiles"></div>
        <div class="hmRows" id="hmRows"></div>
        <div class="hmGroup" id="hmGroupCap"><small>${tr('화면', 'CAPTURE')}</small></div>
        <div class="hmGroup" id="hmGroupTools"><small>${tr('도구', 'TOOLS')}</small></div>
      </details>
      <div id="hmHidden4" hidden></div>`;
    document.body.append(menu);
    const tiles = $('hmTiles'), rows = $('hmRows'), hide4 = $('hmHidden4');
    for (const [id, ko, en] of HUD_MENU_MOVES) {
      const el = $(id); if (!el) continue;
      el.dataset.hm = tr(ko, en);
      if (el.tagName === 'BUTTON') { el.classList.add('hmTile'); tiles.append(el); }
    }
    for (const id of HUD_MENU_HIDE4) {
      const el = $(id); if (!el) continue;
      hide4.append(el);
    }
    for (const id of HUD_MENU_ROWS) {
      const el = $(id); if (!el) continue;
      el.classList.add('hmRow'); rows.append(el);
    }
    // Capture buttons (photo / video)
    const cap = $('capture83');
    if (cap) {
      const p = $('photo83'), v = $('video83');
      if (p) p.dataset.hm = tr('사진', 'Photo');
      if (v) v.dataset.hm = tr('녹화', 'Video');
      $('hmGroupCap').append(cap);
    }
    // Extra tools (fishing / jet ski; jetpack & freeze live in the board popout on mobile / ride dock on desktop)
    const tools = $('tools84');
    if (tools) {
      const labels = { rod84: [ '낚시', 'Fish' ], ski84: [ '제트스키', 'Jet ski' ], jet84: [ '제트팩', 'Jetpack' ], grab85: [ '프리즈', 'Freeze' ] };
      for (const [id, [ko, en]] of Object.entries(labels)) { const b = $(id); if (b) b.dataset.hm = tr(ko, en); }
      tools.classList.add('hmTools');
      $('hmGroupTools').append(tools);
    }
  }
  // Mirror dynamic labels into the menu tile captions
  const sw = $('streetSwitch');
  if (sw && !sw.dataset.hmSync) {
    sw.dataset.hmSync = '1';
    const sync = () => { sw.dataset.hm = sw.textContent.trim() || tr('NPC 음악', 'NPC music'); };
    new MutationObserver(sync).observe(sw, { childList: true, characterData: true, subtree: true });
    sync();
  }
  const mi = $('micbtn');
  if (mi && !mi.dataset.hmSync) {
    mi.dataset.hmSync = '1';
    const sync = () => { mi.dataset.hm = mi.classList.contains('hot') ? tr('마이크 ON', 'Mic ON') : tr('마이크', 'Mic'); };
    new MutationObserver(sync).observe(mi, { attributes: true, attributeFilter: ['class'], childList: true, characterData: true, subtree: true });
    sync();
  }
  const can = $('can48');
  if (can && !can.dataset.hmSync) { can.dataset.hmSync = '1'; can.dataset.hm = tr('스프레이', 'Spray'); }
  const poseBtn = $('pose74'); if (poseBtn) poseBtn.dataset.hm = tr('포즈', 'Pose');
}
function hudHubToggle(force) {
  hudDiet();
  const on = force === undefined ? !document.body.classList.contains('hudMenuOpen') : !!force;
  document.body.classList.toggle('hudMenuOpen', on);
  const m = $('hudMenu'); if (m) m.setAttribute('aria-hidden', String(!on));
  const h = $('hudHub'); if (h) { h.classList.toggle('on', on); h.setAttribute('aria-expanded', String(on)); }
  if (on) { if (typeof syncMenuRows === 'function') syncMenuRows(); }
}
function hudMenuAutoClose() {
  if (!document.body.classList.contains('hudMenuOpen')) return;
  if (!live || playing || $('modal').open || !$('quickform').hidden || (typeof spray48 !== 'undefined' && spray48) || document.body.classList.contains('view') || document.body.classList.contains('spraying')) hudHubToggle(false);
}
window.addEventListener('keydown', e => {
  if (e.code === 'Escape' && document.body.classList.contains('hudMenuOpen')) { e.preventDefault(); e.stopPropagation(); hudHubToggle(false); }
}, true);

// ─────────────────────────────────────────────────────────────────────────────
// 32 · Quest-linked glowing neon arrow + target light-pillar beacon
// ─────────────────────────────────────────────────────────────────────────────
const QB32 = { root: null, scene: null, arrow: null, glow: null, beam: null, ring: null, ringGlow: null, beamMat: null, glowMat: null, ringMat: null, arrowMat: null, arrowGlowMat: null, coreMat: null, diamond: null, diamondHalo: null, diamondMat: null, coreMat2: null, pos: new T.Vector3() };
// Steering: quest colour is exclusively warm gold + white core (never confused with spray cyan/pink/orange/purple).
const QGOLD = 0xffd24a, QDEEP = 0xff9d2e, QCORE = 0xfff6c4;
function qb32GlowTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,246,196,.95)'); gr.addColorStop(0.28, 'rgba(255,210,74,.62)'); gr.addColorStop(0.62, 'rgba(255,157,46,.22)'); gr.addColorStop(1, 'rgba(255,157,46,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(cv);
}
function qb32Make() {
  if (QB32.root && QB32.root.parent) QB32.root.removeFromParent();
  const root = new T.Group(); root.name = 'questBeacon32';
  const gold = new T.MeshBasicMaterial({ color: QGOLD, toneMapped: false });
  const deep = new T.MeshBasicMaterial({ color: QDEEP, toneMapped: false });
  const core = new T.MeshBasicMaterial({ color: QCORE, toneMapped: false });
  const glowTex = qb32GlowTexture();
  // 3D double chevron: two stacked chevrons (gold outer, white-hot core) with thickness, hovering above the floor
  const arrow = new T.Group();
  function chevron(zOff, scale, matWing, matCore, yOff) {
    const ch = new T.Group(); ch.position.set(0, yOff, zOff);
    for (const d of [-1, 1]) {
      const wing = new T.Mesh(cube, matWing); wing.scale.set(0.19 * scale, 0.085, 0.5 * scale);
      wing.position.set(d * 0.22 * scale, 0, 0.42 * scale); wing.rotation.y = -d * 0.66; ch.add(wing);
      const tip = new T.Mesh(cube, matWing); tip.scale.set(0.19 * scale, 0.085, 0.3 * scale);
      tip.position.set(d * 0.2 * scale, 0, 0.76 * scale); tip.rotation.y = -d * 0.5; ch.add(tip);
      const stripe = new T.Mesh(cube, matCore); stripe.scale.set(0.07 * scale, 0.093, 0.46 * scale);
      stripe.position.set(d * 0.22 * scale, 0.002, 0.45 * scale); stripe.rotation.y = -d * 0.66; ch.add(stripe);
    }
    const spine = new T.Mesh(cube, matCore); spine.scale.set(0.085 * scale, 0.09, 0.56 * scale); spine.position.set(0, 0.002, 0.12 * scale); ch.add(spine);
    return ch;
  }
  arrow.add(chevron(0.0, 1.0, gold, core, 0));
  arrow.add(chevron(-0.5, 0.82, deep, gold, 0.02));
  // soft radial gold glow plane under the arrow
  const glowMat = new T.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, opacity: 0.8 });
  const glow = new T.Mesh(new T.PlaneGeometry(2.15, 2.15), glowMat); glow.rotation.x = -Math.PI / 2; glow.position.y = -0.05;
  // gold glow ring hugging the floor
  const ringMat = new T.MeshBasicMaterial({ color: QGOLD, transparent: true, opacity: 0.65, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const floorRing = new T.Mesh(new T.RingGeometry(1.02, 1.12, 48), ringMat); floorRing.rotation.x = -Math.PI / 2; floorRing.position.y = -0.04;
  const arrowWrap = new T.Group(); arrowWrap.add(glow, floorRing, arrow);
  root.add(arrowWrap);
  // target marker: subtle pulsing floor ring + small floating diamond (◇) above the NPC/spot
  const tRingMat = new T.MeshBasicMaterial({ color: QGOLD, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const ring = new T.Mesh(new T.RingGeometry(0.62, 0.8, 48), tRingMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07;
  const tGlowMat = new T.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, opacity: 0.5 });
  const ringGlow = new T.Mesh(new T.PlaneGeometry(2.4, 2.4), tGlowMat); ringGlow.rotation.x = -Math.PI / 2; ringGlow.position.y = 0.045;
  // floating diamond: outer gold octahedron + white core
  const diaGeo = new T.OctahedronGeometry(0.19, 0);
  const diamond = new T.Group();
  const dOuter = new T.Mesh(diaGeo, gold); dOuter.scale.set(0.9, 1.35, 0.9); diamond.add(dOuter);
  const dCore = new T.Mesh(new T.OctahedronGeometry(0.115, 0), core); dCore.scale.set(0.9, 1.4, 0.9); diamond.add(dCore);
  const dHalo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: QGOLD, transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending }));
  dHalo.scale.setScalar(1.55); diamond.add(dHalo);
  const target = new T.Group(); target.add(ringGlow, ring, diamond);
  root.add(target);
  root.visible = false;
  scene.add(root);
  Object.assign(QB32, { root, scene, arrow: arrowWrap, glow, ring, ringGlow, beam: null, glowMat, ringMat, arrowMat: gold, arrowGlowMat: deep, coreMat: core, diamond, diamondHalo: dHalo, diamondMat: gold, coreMat2: core, tRingMat, tGlowMat, floorRing });
}
function questBeacon32(target, t) {
  if (typeof questPointer !== 'undefined' && questPointer) questPointer.visible = false;
  const ok = target && typeof currentStep === 'function' && currentStep() && me.story && !me.story.hide && !playing && live &&
    (place === target.city || (place === 14 && target.city === 14));
  if (!QB32.root || QB32.scene !== scene) { if (ok) qb32Make(); }
  if (!QB32.root || QB32.scene !== scene) { if (QB32.root) QB32.root.visible = false; return; }
  if (!ok) { QB32.root.visible = false; return; }
  const dx = target.a.x + offsetX(target.city) - px, dz = target.a.z - pz, angle = Math.atan2(dx, dz), d = target.d;
  const tx = target.a.x + offsetX(target.city), tz = target.a.z;
  const gy = typeof ramp === 'function' ? ramp(tx, tz) : 0;
  QB32.root.visible = true;
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.5);
  // 1) Floating gold 3D chevron near my feet, always pointing at the target
  const ax = px + Math.sin(angle) * 1.75, az = pz + Math.cos(angle) * 1.75;
  const py = typeof ramp === 'function' ? ramp(px, pz) : 0;
  QB32.arrow.position.set(ax, py + 0.22 + 0.05 * Math.sin(t * 3.1), az);
  QB32.arrow.rotation.set(-0.16 + 0.05 * Math.sin(t * 2.3), angle, 0, 'YXZ');
  const sc = 0.92 + pulse * 0.12; QB32.arrow.scale.setScalar(sc);
  if (QB32.glowMat) QB32.glowMat.opacity = 0.34 + pulse * 0.2;
  if (QB32.ringMat) QB32.ringMat.opacity = 0.4 + pulse * 0.35;
  if (QB32.floorRing) QB32.floorRing.rotation.z = t * 0.6;
  // 2) Target pulse ring + floating ◇ diamond above the NPC / spot (no light pillar)
  QB32.ring.position.set(tx, gy + 0.07, tz);
  QB32.tRingMat.opacity = 0.85 * (1 - ((t * 0.85) % 1));
  const rs = 0.82 + 0.38 * ((t * 0.85) % 1);
  QB32.ring.scale.setScalar(rs);
  if (QB32.ringGlow) QB32.ringGlow.position.set(tx, gy + 0.045, tz);
  if (QB32.tGlowMat) QB32.tGlowMat.opacity = 0.35 + pulse * 0.22;
  if (QB32.diamond) {
    QB32.diamond.position.set(tx, gy + 2.42 + 0.11 * Math.sin(t * 2.8), tz);
    QB32.diamond.rotation.y = t * 1.6;
    QB32.diamond.scale.setScalar(0.94 + 0.1 * pulse);
    if (QB32.diamondHalo) QB32.diamondHalo.material.opacity = 0.5 + 0.35 * pulse;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 36 · Quest step achieved → auto-close leftover keyboard / modal
// ─────────────────────────────────────────────────────────────────────────────
const KEY_STEPS36 = ['c', 'e', 'g', 'key', 'oct', 'pick', 'jam', 'met', 'sync'];
const MODAL_STEPS36 = ['studio', 'chords', 'snap', 'audition', 'save', 'vocal', 'tune', 'manual', 'open', 'decks', 'match', 'mix', 'filter', 'set', 'spray', 'art', 'custom', 'petwear'];
function questCleanup36(doneKey) {
  // Free play (no active quest) is never interrupted.
  if (!me.story || !live) return;
  const next = currentStep();
  const done = !!next && questActive(me.story);
  setTimeout(() => {
    if (!live) return;
    const stepNow = currentStep();
    // Keyboard / instrument surface
    if (typeof playing !== 'undefined' && playing) {
      const keepKeys = done && stepNow && KEY_STEPS36.includes(stepNow);
      if (!keepKeys) { try { instrument(); } catch (e) {} }
    }
    // Open modal: close when it isn't the workspace for the next step
    const m = $('modal');
    if (m && m.open && !document.querySelector('#question97[open]')) {
      const keepModal = done && stepNow && MODAL_STEPS36.includes(stepNow);
      if (!keepModal && !m.querySelector('.acceptQuest')) { try { closeBox(); } catch (e) {} }
    }
  }, 380);
}

// ─────────────────────────────────────────────────────────────────────────────
// 34 · Main plaza (place 14) neon grade + props (christmas83 switch untouched)
// ─────────────────────────────────────────────────────────────────────────────
const NEON34 = { mats: [], group: null, scene: null, pulseRings: [], bulbs: null, halos: [], billboard: null, billCanvas: null, billTex: null, billTitle: '', t: 0 };
const NEON_COL = { purple: 0x9a6bff, cyan: 0x4ff5ff, coral: 0xff6d86, pink: 0xff5fc8, gold: 0xffd27a };
function gradeMat34(mat) {
  if (!mat || mat.userData?.g34) return;
  const prev = mat.onBeforeCompile;
  const u = { value: 0 };
  mat.onBeforeCompile = (s, r) => {
    if (typeof prev === 'function') prev(s, r);
    s.uniforms.neonT34 = u;
    s.vertexShader = 'varying vec3 neonW34;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 nw34=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      nw34=instanceMatrix*nw34;
      #endif
      neonW34=(modelMatrix*nw34).xyz;`);
    s.fragmentShader = 'varying vec3 neonW34;\nuniform float neonT34;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 c34=diffuseColor.rgb;
        float lum34=dot(c34,vec3(.299,.587,.114));
        c34=mix(vec3(lum34),c34,1.48);
        c34=clamp((c34-.5)*1.24+.5,0.,1.);
        float wave34=.5+.5*sin(neonW34.x*.36+neonW34.z*.29+neonT34*1.4);
        float bright34=smoothstep(.5,.95,lum34);
        vec3 tint34=mix(vec3(.22,.9,1.0),vec3(1.0,.36,.48),wave34);
        c34+=tint34*bright34*.34;
        float shadow34=1.-smoothstep(.02,.34,lum34);
        c34=mix(c34,vec3(.13,.06,.30),shadow34*.58);
        diffuseColor.rgb=clamp(c34,0.,1.);
      }`);
  };
  mat.customProgramCacheKey = () => 'neon34' + (prev ? 'p' : '');
  mat.userData = mat.userData || {};
  mat.userData.g34 = u;
  mat.needsUpdate = true;
  NEON34.mats.push(u);
}
function makeGlowTex34(inner, mid) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(0.4, mid); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; return tx;
}
function plazaNeon34() {
  if (place !== 14 || !base || !scene) return;
  NEON34.mats = []; NEON34.pulseRings = []; NEON34.halos = []; NEON34.bulbs = null; NEON34.billboard = null;
  // 1) Grade the baked plaza material(s) in place (keeps winter83's snow tint too)
  const geos = new Set((plaza78?.geometry || []).map(a => a[1]));
  const seen = new Set();
  for (const m of base.children) {
    if (!m.isInstancedMesh || !m.material || seen.has(m.material)) continue;
    if (geos.size && !geos.has(m.geometry)) continue;
    seen.add(m.material); gradeMat34(m.material);
  }
  // 2) Neon props group
  const g = new T.Group(); g.name = 'neon34'; scene.add(g); NEON34.group = g; NEON34.scene = scene;
  const add = (m) => { m.userData.temp = true; g.add(m); return m; };
  const neon = (c) => new T.MeshBasicMaterial({ color: c, toneMapped: false });
  // Floor glow pools (additive planes)
  const poolTex = makeGlowTex34('rgba(90,235,255,.75)', 'rgba(110,80,255,.3)');
  const poolSpots = [[0, 20, NEON_COL.cyan, 7], [0, 8, NEON_COL.purple, 6], [-14, -8, NEON_COL.coral, 6.5], [16, -6, NEON_COL.cyan, 6], [21, -2, NEON_COL.coral, 5], [-22, 6, NEON_COL.purple, 5], [0, 34, NEON_COL.pink, 6], [-2, -1.6, NEON_COL.gold, 7]];
  for (const [x, z, c, w] of poolSpots) {
    const mat = new T.MeshBasicMaterial({ map: poolTex, color: c, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const p = new T.Mesh(new T.PlaneGeometry(w, w), mat); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.055 + Math.random() * 0.01, z);
    add(p); NEON34.halos.push({ m: p, base: 0.55, phase: Math.random() * 6 });
  }
  // Pulse rings on the ground
  const ringDefs = [[0, 20, 3.2, NEON_COL.cyan], [0, -1.6, 9.4, NEON_COL.coral], [-15, -8.5, 4.2, NEON_COL.purple], [0, 12, 5.4, NEON_COL.purple], [24, -9, 4.6, NEON_COL.cyan]];
  for (const [x, z, r, c] of ringDefs) {
    const mat = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const ring = new T.Mesh(new T.RingGeometry(r - 0.09, r, 72), mat); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.062, z);
    add(ring); NEON34.pulseRings.push({ m: ring, base: 0.45, r, phase: Math.random() * 6 });
  }
  // Neon tubes along the concourse & stage lip
  const tube = (x, y, z, w, h, d, c, ry = 0) => { const m = add(new T.Mesh(cube, neon(c))); m.position.set(x, y, z); m.scale.set(w, h, d); m.rotation.y = ry; return m; };
  tube(-15, 0.11, -10.3, 20.6, 0.05, 0.08, NEON_COL.cyan);
  tube(-15, 0.1, -10.62, 12.2, 0.04, 0.05, NEON_COL.coral);
  for (const d of [-1, 1]) {
    tube(d * 9.6, 0.075, 20, 0.07, 0.03, 26, NEON_COL.purple);
    tube(d * 20, 0.075, 20, 0.07, 0.03, 26, NEON_COL.cyan);
  }
  for (let z = 8; z <= 34; z += 6.5) tube(0, 0.075, z, 19.2, 0.028, 0.05, NEON_COL.coral);
  // Neon light pillars (cyan / coral / purple posts with halo)
  const haloTex = makeGlowTex34('rgba(255,255,255,.9)', 'rgba(120,230,255,.35)');
  const pylonCols = [NEON_COL.cyan, NEON_COL.coral, NEON_COL.purple, NEON_COL.pink];
  const pylonPos = [[-9.6, 15], [9.6, 15], [-9.6, 27], [9.6, 27], [-20, 8], [20, 8], [-20, -8], [20, -8], [0, 38], [-24, 28], [24, 28], [0, 6]];
  const bulbPts = [];
  pylonPos.forEach(([x, z], i) => {
    const c = pylonCols[i % pylonCols.length];
    tube(x, 0.12, z, 0.5, 0.24, 0.5, dark);
    tube(x, 1.35, z, 0.11, 2.5, 0.11, c);
    tube(x, 2.62, z, 0.22, 0.16, 0.22, c);
    const sm = new T.SpriteMaterial({ map: haloTex, color: c, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending });
    const sp = new T.Sprite(sm); sp.position.set(x, 2.62, z); sp.scale.setScalar(2.8); sp.userData.temp = true; g.add(sp);
    NEON34.halos.push({ m: sp, base: 0.55, phase: i * 0.7, sprite: true });
    bulbPts.push([x, 2.62, z, c]);
  });
  // Instanced glowing bulbs around tree ring
  const bulbGeo = new T.IcosahedronGeometry(0.085, 0);
  const bulbMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const bulbs = new T.InstancedMesh(bulbGeo, bulbMat, 40);
  bulbs.userData.temp = true;
  const bd = new T.Object3D();
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI * 2 / 40, r = 9.4 + (i % 2) * 0.22;
    bd.position.set(Math.sin(a) * r, 0.16 + (i % 3) * 0.05, -1.6 + Math.cos(a) * r);
    bd.scale.setScalar(i % 2 ? 1.25 : 0.85); bd.updateMatrix(); bulbs.setMatrixAt(i, bd.matrix);
    bulbs.setColorAt(i, new T.Color(i % 3 === 0 ? NEON_COL.coral : i % 3 === 1 ? NEON_COL.cyan : NEON_COL.purple));
  }
  bulbs.instanceColor.needsUpdate = true; bulbs.frustumCulled = false;
  g.add(bulbs); NEON34.bulbs = bulbs;
  // 3) Plaza billboard (new LP / now pressing)
  const bcv = document.createElement('canvas'); bcv.width = 1024; bcv.height = 224;
  const btx = new T.CanvasTexture(bcv); btx.colorSpace = T.SRGBColorSpace;
  const bmat = new T.MeshBasicMaterial({ map: btx, toneMapped: false });
  const bill = new T.Mesh(new T.PlaneGeometry(10.4, 2.28), bmat);
  bill.position.set(-15, 6.55, -10.05); bill.userData.temp = true; g.add(bill);
  const frame = add(new T.Mesh(cube, neon(NEON_COL.coral))); frame.position.set(-15, 6.55, -10.12); frame.scale.set(10.9, 2.7, 0.08);
  const frame2 = add(new T.Mesh(cube, neon(NEON_COL.cyan))); frame2.position.set(-15, 6.55, -10.1); frame2.scale.set(10.6, 2.4, 0.06);
  NEON34.billboard = bill; NEON34.billCanvas = bcv; NEON34.billTex = btx;
  drawBillboard18();
}
function drawBillboard18() {
  const cv = NEON34.billCanvas; if (!cv) return;
  const g = cv.getContext('2d');
  const info = me.lpBillboard18;
  g.fillStyle = '#120a2b'; g.fillRect(0, 0, 1024, 224);
  const gr = g.createLinearGradient(0, 0, 1024, 224);
  gr.addColorStop(0, '#2c1158'); gr.addColorStop(0.5, '#151d50'); gr.addColorStop(1, '#531635');
  g.fillStyle = gr; g.fillRect(6, 6, 1012, 212);
  g.strokeStyle = '#ff7b9c'; g.lineWidth = 4; g.strokeRect(10, 10, 1004, 204);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (info && info.title) {
    g.fillStyle = '#5cf6ff'; g.font = '900 34px Arial'; g.fillText('★ NEW LP  ·  NOW PRESSING ★', 512, 52, 940);
    g.fillStyle = '#fff1c9'; g.font = '900 74px Arial'; g.fillText(String(info.title).slice(0, 22), 512, 124, 940);
    g.fillStyle = '#ff88a8'; g.font = '700 34px Arial'; g.fillText('by ' + String(info.artist || '').slice(0, 18) + '  —  SOSA LP SHOP', 512, 184, 940);
    NEON34.billTitle = info.title + '|' + info.artist;
  } else {
    g.fillStyle = '#5cf6ff'; g.font = '900 34px Arial'; g.fillText('JJ:AM  ·  LIVE FROM THE PLAZA', 512, 52, 940);
    g.fillStyle = '#fff1c9'; g.font = '900 72px Arial'; g.fillText('SOSA LP SHOP  ·  NEW DROPS', 512, 124, 940);
    g.fillStyle = '#ff88a8'; g.font = '700 34px Arial'; g.fillText('PRESS YOUR TRACK AT SOSA LP SHOP', 512, 184, 940);
    NEON34.billTitle = '';
  }
  if (NEON34.billTex) NEON34.billTex.needsUpdate = true;
}
function lpRitual18(info, done) {
  const old = $('lpRitual18'); if (old) old.remove();
  if (!info) { done && done(); return; }
  const el = document.createElement('div'); el.id = 'lpRitual18';
  el.innerHTML = `<div class="lpRitualBox">
    <div class="lpRitualDisc"><i></i><b></b></div>
    <div class="lpRitualTxt"><small>SOSA LP SHOP · PRESSING</small><strong>${esc(info.title || 'LP')}</strong><em>by ${esc(info.artist || me.name)}</em>
    <div class="lpRitualBar"><i></i></div><p>3초 바이닐 각인 · VINYL ENGRAVING</p></div></div>`;
  document.body.append(el);
  wake();
  // soft engraving hum
  if (ac && ac.state === 'running') {
    try {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(70, ac.currentTime); o.frequency.linearRampToValueAtTime(118, ac.currentTime + 2.9);
      g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.linearRampToValueAtTime(0.035 * (prefs.env ?? .68), ac.currentTime + 0.25);
      g.gain.setValueAtTime(0.035 * (prefs.env ?? .68), ac.currentTime + 2.55); g.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 3.0);
      o.connect(g).connect(monitor74(ac)); o.start(); o.stop(ac.currentTime + 3.05);
    } catch (e) {}
  }
  const t0 = performance.now();
  const bar = el.querySelector('.lpRitualBar i');
  const tick = () => {
    const u = Math.min(1, (performance.now() - t0) / 3000);
    bar.style.width = (u * 100).toFixed(1) + '%';
    el.style.setProperty('--u', u.toFixed(3));
    if (u < 1) { requestAnimationFrame(tick); return; }
    el.classList.add('done');
    me.lpBillboard18 = { title: info.title, artist: info.artist || me.name, color: info.color ?? 0, at: Date.now() };
    try { keep(); } catch (e) {}
    drawBillboard18();
    ding();
    setTimeout(() => { el.remove(); done && done(); }, 420);
  };
  requestAnimationFrame(tick);
}
function neonFrame34(t) {
  for (const u of NEON34.mats) u.value = t;
  if (NEON34.scene !== scene || place !== 14) return;
  const beat = typeof beatPulse18 === 'function' ? beatPulse18() : 0;
  for (const h of NEON34.halos) {
    const p = 0.5 + 0.5 * Math.sin(t * 1.9 + h.phase + beat * 3.2);
    if (h.sprite) { h.m.material.opacity = h.base * (0.55 + 0.4 * p + beat * 0.35); h.m.scale.setScalar(2.6 + p * 0.5 + beat * 1.4); }
    else h.m.material.opacity = h.base * (0.62 + 0.42 * p + beat * 0.4);
  }
  for (const r of NEON34.pulseRings) {
    r.m.material.opacity = r.base * (0.5 + 0.45 * Math.abs(Math.sin(t * 1.6 + r.phase))) + beat * 0.3;
    const s = 1 + 0.025 * Math.sin(t * 2.6 + r.phase) + beat * 0.06;
    r.m.scale.setScalar(s);
  }
  if (NEON34.bulbs) {
    const c = NEON34.bulbs.instanceColor.array;
    // Recolour bulbs each frame with bright pulse
    const base = [NEON_COL.coral, NEON_COL.cyan, NEON_COL.purple].map(v => new T.Color(v));
    for (let i = 0; i < 40; i++) {
      const b = 0.65 + 0.5 * Math.sin(t * 3.1 + i * 0.9 + beat * 5) + beat * 0.9;
      const col = base[i % 3];
      c[i * 3] = col.r * b; c[i * 3 + 1] = col.g * b; c[i * 3 + 2] = col.b * b;
    }
    NEON34.bulbs.instanceColor.needsUpdate = true;
  }
  if (NEON34.billboard) {
    const cur = me.lpBillboard18 ? me.lpBillboard18.title + '|' + me.lpBillboard18.artist : '';
    if (cur !== NEON34.billTitle) drawBillboard18();
    NEON34.billboard.material.color.setScalar(0.86 + 0.14 * beat + 0.06 * Math.sin(t * 2.2));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 18 · Reactive world (BPM) + SOSA CLUB bass ducking
// ─────────────────────────────────────────────────────────────────────────────
function beatPulse18() {
  try {
    if (typeof running !== 'undefined' && running && window.ac && ac.state === 'running' && typeof origin !== 'undefined') {
      const b = (ac.currentTime - origin) / B();
      if (b >= 0) return Math.pow(1 - (b % 1), 2.6);
    }
    if (place === 11 && typeof nightSong !== 'undefined' && nightSong) {
      const p = ((Date.now() / 1000) * nightSong.tempo / 60) % 1;
      return Math.pow(1 - p, 2.6) * (typeof booth !== 'undefined' && booth && booth.next >= 0 ? 1 : 0.35);
    }
    if (place === 10 && DUCK18.playing) {
      const p = ((Date.now() / 1000) * (DUCK18.tempo || 128) / 60) % 1;
      return Math.pow(1 - p, 2.6) * 0.8;
    }
  } catch (e) {}
  return 0;
}
const DUCK18 = { out: null, lp: null, low: null, ctx: null, next: -1, song: null, slot: -1, open: 0, openT: 0, playing: false, tempo: 128, dist: 99 };
function clubDuck18(t) {
  if (!live || !ac || ac.state !== 'running') { if (DUCK18.out && DUCK18.ctx === ac) DUCK18.out.gain.setTargetAtTime(0, ac.currentTime, 0.08); DUCK18.playing = false; return; }
  const placeNow = typeof place !== 'undefined' ? place : -1;
  if (placeNow !== 10) {
    if (DUCK18.out && DUCK18.ctx === ac) { DUCK18.out.gain.setTargetAtTime(0, ac.currentTime, 0.09); DUCK18.next = -1; DUCK18.playing = false; }
    if (placeNow === 11) { DUCK18.openT = t; } // door opened: let the highs burst inside
    return;
  }
  if (!window.clubTape || typeof clubTape !== 'function') return;
  const n = Math.floor(Date.now() / 180000);
  if (n !== DUCK18.slot || !DUCK18.song) {
    DUCK18.slot = n; DUCK18.song = clubTape(n); DUCK18.tempo = DUCK18.song.tempo; DUCK18.next = -1;
  }
  if (!DUCK18.out || DUCK18.ctx !== ac) {
    const out = ac.createGain(), lp = ac.createBiquadFilter(), low = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 220; lp.Q.value = 0.9;
    low.type = 'lowshelf'; low.frequency.value = 85; low.gain.value = 6;
    out.gain.value = 0; out.connect(low).connect(lp).connect(monitor74(ac));
    DUCK18.out = out; DUCK18.lp = lp; DUCK18.low = low; DUCK18.ctx = ac; DUCK18.next = -1;
  }
  const dx = px - (-16), dz = pz - 10.8, dist = Math.hypot(dx, dz);
  DUCK18.dist = dist;
  const near = clamp(1 - dist / 34, 0, 1);
  const gain = Math.pow(near, 1.5) * 0.62 * (prefs.street ?? .68) * (typeof clubMuted !== 'undefined' && clubMuted ? 0 : 1);
  DUCK18.out.gain.setTargetAtTime(gain, ac.currentTime, 0.12);
  // door opening: filter sweeps open then settles back to muffled
  const since = t - DUCK18.openT;
  const open = since >= 0 && since < 1.6 ? Math.max(0, 1 - since / 1.6) : 0;
  DUCK18.open = open;
  const cutoff = 150 + 420 * Math.pow(near, 2) + 3200 * Math.pow(open, 0.7);
  DUCK18.lp.frequency.setTargetAtTime(cutoff, ac.currentTime, 0.05);
  DUCK18.low.gain.setTargetAtTime(6 + open * 2 + near * 3, ac.currentTime, 0.1);
  // schedule the song through the ducked bus
  const now = Date.now() / 1000, tick = 15 / DUCK18.tempo, k = now / tick;
  if (!(DUCK18.playing && document.hidden) && !(typeof listening !== 'undefined' && listening)) {
    DUCK18.playing = true;
    if (DUCK18.next < k - 1 || DUCK18.next > k + 9) DUCK18.next = Math.ceil(k);
    while (DUCK18.next < k + 2.2) {
      const j = DUCK18.next++;
      for (const e of DUCK18.song.layers[0].a) if (e[4] * 4 === j % 128) {
        try { sound(e, ac.currentTime + Math.max(.002, (j - k) * tick), ac, DUCK18.out, e[7], e[5] * 4 * tick, true); } catch (err) {}
      }
    }
  }
  // trigger an open sweep as the player reaches the door
  if (dist < 4.2 && t - DUCK18.openT > 6) DUCK18.openT = t - 1.15;
}
function reactiveWorld18(t) {
  const beat = beatPulse18();
  // Street-light glow (winter plaza) pulses with the real BPM
  if (place === 14 && typeof frost83 !== 'undefined' && frost83) {
    const k = 1 + beat * 0.55;
    if (frost83.glowInst) frost83.glowInst.material.color.setRGB(1 * k, 0.92 * k, 0.8 * k);
    if (frost83.lampGlow) frost83.lampGlow.material.color.setRGB(1 * (1 + beat * .45), .95 * (1 + beat * .45), .85 * (1 + beat * .45));
  }
  // Plaza / world point lights breathe with the beat (and settle back when quiet)
  if (scene) {
    if (S3.litScene !== scene) { S3.litScene = scene; S3.lit18 = []; }
    if (beat > 0.01) {
      for (const l of scene.children) {
        if (!l.isPointLight) continue;
        if (l === (typeof clubLamp !== 'undefined' ? clubLamp : null)) continue;
        if (l.userData.b18 == null) l.userData.b18 = l.intensity;
        if (!S3.lit18.includes(l)) S3.lit18.push(l);
      }
    }
    for (const l of S3.lit18) { if (!l.parent) continue; l.intensity = l.userData.b18 * (1 + beat * 0.32); }
    if (S3.lit18.length > 16) S3.lit18.splice(0, S3.lit18.length - 16);
  }
  // NPC heads in the plaza nod on the beat while music is playing
  if (place === 14 && typeof spots !== 'undefined' && scene) {
    for (const a of spots) {
      if (!a.a || !a.a.face) continue;
      if (Math.hypot(a.x - px, a.z - pz) > 30) continue;
      if (a.a.face.userData.n18 == null) a.a.face.userData.n18 = a.a.face.rotation.x;
      a.a.face.rotation.x = a.a.face.userData.n18 - beat * 0.2;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 13 · Hover board feel: carving sparks, pentatonic rail grind, PERFECT landing, board sound slots
// ─────────────────────────────────────────────────────────────────────────────
const BOARD13 = { prevJump: 0, prevHold: null, window: -1, boostUntil: 0, trailAcc: 0, grindIdx: -1, lastSlide: null, prevHeading: 0, steerAcc: 0, sparkAcc: 0, wasAir: false, lastCueAt: 0, rings: [] };
function perfectFlash13() {
  let el = $('perfect13');
  if (!el) { el = document.createElement('div'); el.id = 'perfect13'; el.setAttribute('aria-live', 'polite'); document.body.append(el); }
  el.textContent = '♪ CLEAN';
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 680);
}
function playNote13(freq, vol = 0.16, dur = 0.4, type = 'triangle') {
  if (!ac || ac.state !== 'running') return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * (prefs.env ?? .68), t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(monitor74(ac)); o.start(t); o.stop(t + dur + 0.02);
}
const PENTA = [0, 2, 4, 7, 9];
function boardFeel13(t, speed) {
  if (typeof ride === 'undefined') return;
  const sc = scene;
  // landing shockwave rings: ease-out expand + soft fade
  if (BOARD13.rings.length) {
    for (let i = BOARD13.rings.length - 1; i >= 0; i--) {
      const r = BOARD13.rings[i], tt = t - r.t0 - (r.delay || 0);
      if (tt < 0) { r.mesh.visible = false; continue; }
      const u = tt / r.life;
      if (u >= 1) { r.mesh.removeFromParent(); r.mesh.geometry.dispose(); r.mesh.material.dispose(); BOARD13.rings.splice(i, 1); continue; }
      r.mesh.visible = true;
      const e = 1 - Math.pow(1 - u, 2.6); // ease-out wave
      r.mesh.scale.setScalar(.35 + (r.maxS - .35) * e);
      r.mesh.material.opacity = .92 * Math.pow(1 - u, 1.9);
    }
  }
  // --- carving sparks ---
  if (ride && !slide && !path && !playing && jumpY < 0.06 && speed > 4.6) {
    const steer = (stick[0] || 0) + ((keysDown.d || keysDown.arrowright) ? 1 : 0) - ((keysDown.a || keysDown.arrowleft) ? 1 : 0);
    const carve = Math.abs(steer) > 0.32 || Math.abs(((heading - BOARD13.prevHeading + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > 0.018;
    if (carve && (BOARD13.sparkAcc += delta) > 0.028) {
      BOARD13.sparkAcc = 0;
      const sideSign = steer >= 0 ? -1 : 1;
      const bx = px - Math.sin(heading) * 0.55 + Math.cos(heading) * 0.25 * sideSign;
      const bz = pz - Math.cos(heading) * 0.55 - Math.sin(heading) * 0.25 * sideSign;
      const by = (typeof ramp === 'function' ? ramp(px, pz) : 0) + 0.05;
      const colors = [0x7dfbff, 0xffb15c, 0xfff1c2, 0xb48cff];
      for (let i = 0; i < 2; i++) {
        const c = colors[(Math.random() * colors.length) | 0];
        fx3Spawn(sc, bx + (Math.random() - .5) * .25, by, bz + (Math.random() - .5) * .25,
          (Math.random() - .5) * 2.0 - Math.sin(heading) * 2.2, 0.7 + Math.random() * 1.6, (Math.random() - .5) * 2.0 - Math.cos(heading) * 2.2,
          0.4 + Math.random() * 0.32, 0.035 + Math.random() * 0.045, c, 5.2, 0.955);
      }
    }
  }
  BOARD13.prevHeading = heading;
  // --- rail grind pentatonic notes ---
  if (slide && slide.kind === 'rail' && slide.meters >= 0 && slide.seconds !== 0) {
    const idx = Math.floor(slide.meters / 0.8);
    if (idx !== BOARD13.grindIdx) {
      BOARD13.grindIdx = idx;
      const step = idx % 12; // two octaves of pentatonic runs
      const semi = PENTA[step % 5] + 12 * Math.floor(step / 5) + 12;
      const freq = 261.625565 * Math.pow(2, semi / 12);
      playNote13(freq, 0.14, 0.32, 'triangle');
      // sparkle at the rail
      const sc2 = scene;
      for (let i = 0; i < 4; i++) fx3Spawn(sc2, px + (Math.random() - .5) * .4, (typeof ramp === 'function' ? ramp(px, pz) : 0) + .58 + Math.random() * .15, pz + (Math.random() - .5) * .4,
        (Math.random() - .5) * 1.6, .6 + Math.random() * 1.4, (Math.random() - .5) * 1.6, .34 + Math.random() * .2, .04, i % 2 ? 0xffc46b : 0x7dfff2, 5, .94);
    }
  } else BOARD13.grindIdx = -1;
  // --- PERFECT landing timing ---
  const wasAir = BOARD13.prevJump > 0.02;
  const airborne = jumpY > 0.05;
  // release on / just before touchdown => perfect window
  if (BOARD13.prevHold != null && holdJump == null && BOARD13.prevJump > 0.02 && jumpY < 0.36 && upV <= 0.5 && ride && !slide) BOARD13.window = t + 0.26;
  if (typeof slide === 'undefined' || !slide) {
    if (wasAir && !airborne && ride) {
      const flipClean = runLine?.air?.flip && runLine.air.flip.elapsed >= runLine.air.flip.duration - 0.001;
      const perfect = (t < BOARD13.window) || flipClean || (runLine?.air?.kick != null && runLine.air.kick >= 0.25 && t < BOARD13.window + .12);
      if (perfect) {
        BOARD13.window = -1;
        perfectFlash13();
        boardSpeed = Math.min(12.9, Math.max(boardSpeed, 4.4) + 4.4);
        BOARD13.boostUntil = t + 0.95;
        playNote13(1046.5, 0.16, 0.5, 'sine'); setTimeout(() => playNote13(1318.5, 0.14, 0.55, 'sine'), 55); setTimeout(() => playNote13(1568, 0.13, 0.6, 'sine'), 110);
        if (typeof toast === 'function') { /* keep quest toast priority; show in dedicated label */ }
        const y0 = (typeof ramp === 'function' ? ramp(px, pz) : 0) + 0.09;
        // wide floor shockwave rings (cyan core + gold echo), easing out like reverb
        for (const [col, delay, maxS, life] of [[0x7dfff2, 0, 5.6, .72], [0xffd24a, .06, 4.2, .62]]) {
          const ring = new T.Mesh(new T.RingGeometry(.46, .6, 56), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false }));
          ring.rotation.x = -Math.PI / 2; ring.position.set(px, y0 - .04, pz); ring.scale.setScalar(.35);
          scene.add(ring); BOARD13.rings.push({ mesh: ring, t0: t, delay, life, maxS });
        }
        // radiating neon sparks with long ease-out tails
        for (let i = 0; i < 30; i++) {
          const a = (i / 30) * Math.PI * 2 + Math.random() * .25;
          const r0 = .22 + Math.random() * .34, sp = 2.6 + Math.random() * 3.8;
          fx3Spawn(sc, px + Math.cos(a) * r0, y0 + Math.random() * .08, pz + Math.sin(a) * r0, Math.cos(a) * sp, .35 + Math.random() * 1.5, Math.sin(a) * sp,
            0.62 + Math.random() * .55, .045 + Math.random() * .05, i % 3 === 0 ? 0xffd24a : i % 3 === 1 ? 0x7dfff2 : 0xfff6c4, 2.4, .972);
        }
      }
    }
  }
  // --- neon trail during boost ---
  if (t < BOARD13.boostUntil && ride) {
    BOARD13.trailAcc += delta;
    if (BOARD13.trailAcc > 0.022) {
      BOARD13.trailAcc = 0;
      const cols = [0x4ff5ff, 0xb48cff, 0xff6d86];
      const c = cols[Math.floor(t * 30) % 3];
      const y0 = (typeof ramp === 'function' ? ramp(px, pz) : 0) + 0.14 + jumpY;
      fx3Spawn(sc, px + (Math.random() - .5) * .18, y0, pz + (Math.random() - .5) * .18, -Math.sin(heading) * 1.2, .35, -Math.cos(heading) * 1.2,
        0.62, 0.075, c, 0.4, .972, .8, 1.9, 2.6);
    }
  }
  BOARD13.prevJump = jumpY; BOARD13.prevHold = holdJump;
  // pet rhythm nod (no sound by default)
  if (playing && pet) { /* visual only: pet bobs with the beat */ }
  // --- optional pet harmony chorus (default OFF) ---
  if (playing && prefs.petChorus && pet && ac && ac.state === 'running' && typeof recent !== 'undefined' && recent.length) {
    const last = recent[recent.length - 1];
    if (last && last[0] !== BOARD13.lastCueAt && last[1] && Math.abs(ac.currentTime - last[1]) < 0.1) {
      BOARD13.lastCueAt = last[0];
      const ev = last[0];
      if (kinds[ev[0]] !== 7) {
        const harm = [ev[0], (ev[1] || 0) + (Math.random() < .5 ? 7 : 4), ev[2] ?? 0, ev[3] ?? 1, 0, .6, (ev[6] || 1) * 1.0];
        try { sound(harm, ac.currentTime + .03, ac, master, 0.32 * (prefs.env ?? .68)); } catch (e) {}
      }
    }
  }
}

// --- 13 · 4-slot custom board sounds (clean pack default + user replace) ---
const BOARD_SND13 = { slots: [null, null, null, null], names: ['Clean Pack', null, null, null], decoded: {}, loopSrc: null, loopSlot: -1, loopGain: null, loading: false };
function boardSlot13() { return clamp(+(prefs.boardSlot ?? 0), 0, 3) | 0; }
function boardDB13() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('jjam-board-sounds', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('slots');
    r.onerror = () => rej(r.error); r.onsuccess = () => res(r.result);
  });
}
function boardStore13(slot, data) {
  return boardDB13().then(db => new Promise((res, rej) => {
    const tx = db.transaction('slots', 'readwrite'), st = tx.objectStore('slots');
    if (data === undefined) st.delete('s' + slot); else st.put(data, 's' + slot);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  })).catch(() => {});
}
function boardLoad13() {
  return boardDB13().then(db => new Promise((res) => {
    const tx = db.transaction('slots', 'readonly'), st = tx.objectStore('slots');
    for (let i = 0; i < 4; i++) {
      const q = st.get('s' + i);
      q.onsuccess = () => { const v = q.result; if (v && v.buf) { BOARD_SND13.slots[i] = v.buf; BOARD_SND13.names[i] = v.name || ('Slot ' + (i + 1)); } if (i === 3) res(); };
    }
    tx.onerror = () => res();
  })).catch(() => {});
}
function boardDecode13(slot) {
  const arr = BOARD_SND13.slots[slot];
  if (!arr || !ac) return Promise.resolve(null);
  if (BOARD_SND13.decoded[slot]) return Promise.resolve(BOARD_SND13.decoded[slot]);
  return ac.decodeAudioData(arr.slice(0)).then(b => { BOARD_SND13.decoded[slot] = b; return b; }).catch(() => null);
}
function boardEnsureLoop13(slot) {
  if (BOARD_SND13.loopSlot === slot && BOARD_SND13.loopSrc) return BOARD_SND13.loopSrc;
  const buf = BOARD_SND13.decoded[slot];
  if (!buf || !ac) return null;
  try { BOARD_SND13.loopSrc?.stop(); } catch (e) {}
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = buf; src.loop = true; g.gain.value = 0;
  src.connect(g).connect(monitor74(ac)); src.start();
  BOARD_SND13.loopSrc = src; BOARD_SND13.loopSlot = slot; BOARD_SND13.loopGain = g;
  return src;
}
function customBoardLoop13(speed) {
  const slot = boardSlot13();
  if (!slot) { if (BOARD_SND13.loopGain) { try { BOARD_SND13.loopSrc?.stop(); } catch (e) {} BOARD_SND13.loopGain = null; BOARD_SND13.loopSrc = null; BOARD_SND13.loopSlot = -1; } return false; }
  if (!BOARD_SND13.slots[slot]) return false; // empty slot → built-in clean pack
  if (!ac) return true;
  if (!BOARD_SND13.decoded[slot]) { boardDecode13(slot); return true; }
  const active = ride && !playing && !document.hidden && !$('modal').open;
  if (!active) {
    if (BOARD_SND13.loopGain) { BOARD_SND13.loopGain.gain.setTargetAtTime(0, ac.currentTime, .06); BOARD_SND13.loopSlot = -1; try { BOARD_SND13.loopSrc.stop(ac.currentTime + .3); } catch (e) {} BOARD_SND13.loopSrc = null; BOARD_SND13.loopGain = null; }
    return true;
  }
  const src = boardEnsureLoop13(slot);
  if (!src) return true;
  const k = clamp(speed / 9, 0, 1.3);
  src.playbackRate.setTargetAtTime(0.78 + k * 0.55 + (jumpY ? 0.08 : 0), ac.currentTime, .09);
  BOARD_SND13.loopGain.gain.setTargetAtTime((0.018 + k * 0.14) * (prefs.env ?? .68) * (typeof activeBus !== 'undefined' && activeBus ? .48 : 1), ac.currentTime, .08);
  return true;
}
function customBoardCue13(speed) {
  const slot = boardSlot13();
  if (!slot || !BOARD_SND13.slots[slot]) return false; // built-in clean pack cue
  const buf = BOARD_SND13.decoded[slot];
  if (buf && ac) {
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buf; g.gain.value = 0.2 * (prefs.env ?? .68); src.playbackRate.value = 1.15;
    src.connect(g).connect(monitor74(ac)); src.start();
  } else if (ac) boardDecode13(slot);
  return true;
}
function boardSoundPanel13() {
  const slot = boardSlot13();
  const label = (i) => i === 0 ? tr('기본 클린 팩 (내장)', 'Clean pack (built-in)') : (BOARD_SND13.names[i] || tr('빈 슬롯', 'Empty slot'));
  popup('🔊 ' + tr('보드 사운드', 'Board sound'),
    `<p><small>${tr('보드를 탈 때 나는 호버 사운드 4슬롯. 기본 클린 팩 대신 내 오디오 파일로 바꿀 수 있어.', '4 slots for the hover board sound. Replace the clean pack with your own audio.')}</small></p>
     <div id="bsndSlots">${[0, 1, 2, 3].map(i => `<div class="bsndRow ${i === slot ? 'on' : ''}"><b>${i + 1}</b><span>${esc(label(i))}</span>
       <button onclick="boardPick13(${i})">${i ? tr('교체', 'Pick') : 'Clean'}</button>
       <button onclick="boardAudition13(${i},this)">▶</button>
       ${i ? `<button onclick="boardClear13(${i})">↺</button>` : ''}
       <button class="${i === slot ? 'on' : ''}" onclick="boardUse13(${i})">${i === slot ? tr('사용 중', 'Active') : tr('사용', 'Use')}</button></div>`).join('')}</div>
     <input type="file" id="bsndFile" accept="audio/*" hidden>
     <p><button onclick="settings()">← ${tr('설정', 'Settings')}</button></p>`);
  const file = $('bsndFile');
  file.onchange = async () => {
    const f = file.files[0]; if (!f) return;
    try {
      if (f.size > 12 * 1024 * 1024) throw 0;
      const arr = await f.arrayBuffer();
      const pickSlot = +$('bsndFile').dataset.slot;
      if (ac) { try { BOARD_SND13.decoded[pickSlot] = await ac.decodeAudioData(arr.slice(0)); } catch (e) { toast(tr('오디오를 읽지 못했어', 'Could not decode audio')); return; } }
      await boardStore13(pickSlot, { name: f.name.slice(0, 40), buf: arr });
      BOARD_SND13.slots[pickSlot] = arr; BOARD_SND13.names[pickSlot] = f.name.slice(0, 40);
      prefs.boardSlot = pickSlot; localStorage.jamPrefs = JSON.stringify(prefs);
      BOARD_SND13.loopSlot = -1; BOARD_SND13.loopGain = null; try { BOARD_SND13.loopSrc?.stop(); } catch (e) {}
      boardSoundPanel13(); toast(tr('보드 사운드 교체 완료', 'Board sound replaced'));
    } catch (e) { toast(tr('12MB 이하 오디오 파일을 골라 줘', 'Pick an audio file under 12MB')); }
    file.value = '';
  };
}
function boardPick13(i) { const f = $('bsndFile'); if (!f) return; f.dataset.slot = i; f.click(); }
function boardAudition13(i, btn) {
  wake();
  if (!i || !BOARD_SND13.slots[i]) { toast(tr('기본 클린 팩은 내장 사운드야', 'Slot 1 is the built-in clean pack')); return; }
  boardDecode13(i).then(buf => {
    if (!buf || !ac) return;
    const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf; g.gain.value = .35; src.connect(g).connect(monitor74(ac)); src.start();
  });
}
function boardClear13(i) {
  boardStore13(i, undefined); BOARD_SND13.slots[i] = null; BOARD_SND13.names[i] = null; BOARD_SND13.decoded[i] = null;
  if (boardSlot13() === i) { prefs.boardSlot = 0; localStorage.jamPrefs = JSON.stringify(prefs); }
  if (BOARD_SND13.loopSlot === i) { try { BOARD_SND13.loopSrc?.stop(); } catch (e) {} BOARD_SND13.loopSlot = -1; BOARD_SND13.loopSrc = null; BOARD_SND13.loopGain = null; }
  boardSoundPanel13();
}
function boardUse13(i) { prefs.boardSlot = i; localStorage.jamPrefs = JSON.stringify(prefs); BOARD_SND13.loopSlot = -1; BOARD_SND13.loopSrc = null; BOARD_SND13.loopGain = null; boardSoundPanel13(); }
function togglePetChorus() { prefs.petChorus = !prefs.petChorus; localStorage.jamPrefs = JSON.stringify(prefs); toast('🐾 ' + tr('펫 화음', 'Pet chorus') + ' ' + (prefs.petChorus ? 'ON' : 'OFF')); if (typeof settings === 'function') settings(); }

// ─────────────────────────────────────────────────────────────────────────────
// 15 · Tape fish: ripples, approaching shadow, tape log + unlocked bonus samples
// ─────────────────────────────────────────────────────────────────────────────
function isFish15(i) { return typeof fishBase15 !== 'undefined' && i >= fishBase15 && i < fishBase15 + fishCount15; }
function lockedFish15(i) { return isFish15(i) && !me.tapeFish15?.[i - fishBase15]; }
function wrapPick15(i) {
  if (!isFish15(i)) return i;
  // walk to the nearest unlocked sound when stepping through the library
  const dir = i >= idx ? 1 : -1;
  for (let k = 0; k < 24; k++) { const j = i + dir * k; if (!lockedFish15(j)) return j; }
  return 0;
}
function fishTone15(i, shift = 0) {
  const rank = i - fishBase15, k = fishKinds15[rank] ?? 0, hz = freq * 2 ** ((shift) / 12);
  const dur = [3.0, 3.5, 3.0, 1.8, 3.6, 2.6, 2.2, 3.0, 3.5, 1.8, 2.6, 3.9][rank] || 3;
  const a = new Float32Array(Math.round(SR * dur)), s = Math.sin, e = Math.exp, tanh = Math.tanh;
  let seed = 917 + rank * 53, lp = 0, last = 0;
  const attack = k === 1 ? 0.16 : k === 4 ? 0.012 : 0.006;
  for (let j = 0; j < a.length; j++) {
    const t = j / SR, noise = (seed = seed * 16807 % 2147483647) / 1073741824 - 1;
    lp += (noise - lp) * 0.09; last = noise;
    // tape wow & flutter
    const wow = 1 + 0.004 * s(t * (2.3 + rank * 0.13)) + 0.0015 * s(t * 11.7);
    const x = pi * hz * t * wow, vib = s(t * (5.1 + rank * 0.17)) * 0.06;
    let z = 0;
    if (k === 0) z = (0.58 * s(x + 1.25 * e(-4 * t) * s(2 * x)) + 0.2 * s(2.002 * x) + 0.14 * s(3 * x) * e(-3 * t)) * e(-t * (0.9 + rank % 3 * 0.22));
    else if (k === 1) z = (0.3 * (s(x + vib) + s(x * 1.004) + s(x * 0.996)) + 0.12 * s(x * 2.01)) * e(-t * 0.32) * (1 - e(-t * 9));
    else if (k === 2) z = (0.56 * s(x + 1.6 * e(-14 * t) * s(2.02 * x)) + 0.28 * s(x * 2.76) * e(-5 * t) + 0.16 * s(x * 5.4) * e(-9 * t)) * e(-t * (1.35 + rank % 2 * 0.35));
    else if (k === 3) z = (0.62 * s(x + 2.1 * s(2 * x) * e(-9 * t)) + 0.16 * s(2 * x) * e(-6 * t)) * e(-t * 2.4) + 0.08 * noise * e(-t * 70);
    else if (k === 4) z = tanh(1.55 * s(x * 0.5 + 0.2 * s(x * 0.25)) + 0.4 * s(x * 0.5 * 2)) * e(-t * (0.85 + rank % 2 * 0.2));
    else z = (0.45 * s(x + vib) + 0.24 * s(2 * x) + 0.16 * s(3 * x) + 0.1 * s(4.01 * x)) * e(-t * 1.15) * (1 + 0.15 * s(t * 19));
    // warm tape saturation + hiss
    z = tanh(z * 1.15) * 0.86 + lp * 0.045 * e(-t * 2.2);
    a[j] = z * Math.min(1, t / attack, (dur - t) * 22);
  }
  const b = new AudioBuffer({ numberOfChannels: 1, length: a.length, sampleRate: SR });
  b.copyToChannel(a, 0);
  if (!shift) buf[i] = b;
  return b;
}
function unlockTapeFish15(rank) {
  me.tapeFish15 ??= {};
  if (me.tapeFish15[rank]) return;
  me.tapeFish15[rank] = true;
  try { keep(); } catch (e) {}
  const id = fishBase15 + rank;
  toast('📼 ' + tr('테이프 물고기 해금!', 'Tape fish unlocked!') + '\n' + (fishNames15[rank] || names[id]) + ' · DAW ' + tr('샘플', 'sample'));
  if (typeof audition === 'function' && live) setTimeout(() => { try { audition(id, null); } catch (e) {} }, 350);
}
function tapeFishButton15() {
  const n = species84.reduce((s, _, i) => s + (me.tapeFish15?.[i] ? 1 : 0), 0);
  return `<button class="fishLink85" onclick="tapeFish15()">📼 ${tr('테이프 물고기 도감', 'Tape fish log')}　${n}/12 ›</button>`;
}
function tapeFish15() {
  const unlocked = species84.reduce((s, _, i) => s + (me.tapeFish15?.[i] ? 1 : 0), 0);
  popup('📼 ' + tr('테이프 물고기 도감', 'Tape fish log') + ' · ' + unlocked + '/12',
    `<p><small>${tr('파타야에서 물고기를 잡으면 같은 순번의 테이프 물고기 샘플이 해금돼. 잠금 해제된 샘플은 악기 보관함과 DAW 트랙에서 바로 쓸 수 있어!', 'Catching a Pattaya fish unlocks the matching tape fish sample — ready to use in the sound library and DAW.')}</small></p>
     <div class="field85">${species84.map((a, i) => {
      const on = !!me.tapeFish15?.[i], id = fishBase15 + i;
      return `<article class="${on ? '' : 'lost'}"><b>${a[+en]}</b><small>${esc(fishNames15[i] || names[id])}</small>
        <div class="tf15row">${on ? `<button onclick="audition(${id},this)">▶</button><button onclick="useFish15(${id})">＋</button>` : `<span>🔒 ${tr('파타야에서 잡기', 'Catch in Pattaya')}</span>`}</div></article>`;
    }).join('')}</div>
     <p><button onclick="myInfo()">‹ ${tr('내 정보', 'Profile')}</button> <button onclick="tapes()">🎛 ${tr('악기 보관함', 'Sound library')}</button></p>`);
}
function useFish15(id) {
  if (lockedFish15(id)) return;
  closeBox(); wake(); if (!unlocked('piano')) return journal();
  pick(id, true); if (!playing) instrument(); else render();
  toast('🎹 ' + names[id]);
}
// --- fishing visuals (ripples + fish shadow approach) ---
const FISH15 = { cast: null, shadow: null, scene: null, rings: [], acc: 0, spawned: false };
function fishRing15(sc, x, y, z, max = 1.1) {
  if (!FISH15.ringsM) {
    FISH15.ringsM = new T.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  }
  if (FISH15.rings.length > 14) { const old = FISH15.rings.shift(); old.m.removeFromParent(); }
  const m = new T.Mesh(new T.RingGeometry(0.32, 0.4, 28), FISH15.ringsM.clone());
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.userData.temp = true; sc.add(m);
  FISH15.rings.push({ m, t: 0, max });
}
function fishViz15(t) {
  const sc = scene;
  if (FISH15.scene !== sc) {
    // scene changed: forget stale ripple meshes from the old world
    for (const r of FISH15.rings) try { r.m.removeFromParent(); } catch (e) {}
    FISH15.rings = []; FISH15.shadow = null; FISH15.scene = sc; FISH15.cast = null; FISH15.spawned = false;
  }
  if (!cast84 || place !== 16) {
    if (FISH15.shadow) { FISH15.shadow.visible = false; }
    FISH15.cast = null; FISH15.spawned = false;
    for (let i = FISH15.rings.length - 1; i >= 0; i--) { const r = FISH15.rings[i]; r.t += delta; if (r.t / 1.05 >= 1) { r.m.removeFromParent(); FISH15.rings.splice(i, 1); } else { r.m.scale.setScalar(0.5 + (r.t / 1.05) * r.max * 2.2); r.m.material.opacity = 0.62 * (1 - r.t / 1.05); } }
    return;
  }
  const f = cast84;
  if (FISH15.cast !== f) { FISH15.cast = f; FISH15.spawned = false; FISH15.acc = 0; FISH15.start = null; }
  const tp = f.target.position, wy = (terrain84?.sea ?? 0) + 0.06;
  // cast ripples
  if (!FISH15.spawned) {
    FISH15.spawned = true; FISH15.start = { x: px, z: pz };
    for (let i = 0; i < 3; i++) fishRing15(sc, tp.x, wy, tp.z, 1.3);
  }
  FISH15.acc += delta;
  if (FISH15.acc > (f.hooked ? 0.22 : 0.85)) { FISH15.acc = 0; fishRing15(sc, tp.x + (Math.random() - .5) * .3, wy, tp.z + (Math.random() - .5) * .3, f.hooked ? 0.75 : 1.15); }
  // fish shadow approaches the bobber
  if (!FISH15.shadow || FISH15.scene !== sc) {
    if (FISH15.shadow) FISH15.shadow.removeFromParent();
    const mat = new T.MeshBasicMaterial({ color: 0x041c28, transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide });
    const sh = new T.Group();
    const body = new T.Mesh(new T.CircleGeometry(1, 16), mat); body.rotation.x = -Math.PI / 2; body.scale.set(0.16, 0.44, 1); sh.add(body);
    const tail = new T.Mesh(cone, mat); tail.rotation.set(-Math.PI / 2, 0, 0); tail.scale.set(.13, .26, .05); tail.position.set(0, 0, -.5); sh.add(tail);
    body.userData.temp = true; tail.userData.temp = true; sh.renderOrder = 2; sc.add(sh); FISH15.shadow = sh; FISH15.scene = sc;
  }
  const sh = FISH15.shadow; sh.visible = true;
  const dirx = (FISH15.start?.x ?? px) - tp.x, dirz = (FISH15.start?.z ?? pz) - tp.z, dl = Math.hypot(dirx, dirz) || 1;
  let approach = clamp(f.t / Math.max(1, f.bite), 0, 1);
  if (f.bit) approach = 1;
  let off = (1 - approach) * 3.4 + (f.hooked ? 0.25 + 0.35 * Math.sin(f.t * 9) : 0.55 + 0.12 * Math.sin(f.t * 3));
  const sx = tp.x + dirx / dl * off + Math.sin(f.t * (f.hooked ? 11 : 2.2)) * (f.hooked ? 0.35 : 0.12);
  const sz = tp.z + dirz / dl * off + Math.cos(f.t * (f.hooked ? 8 : 1.8)) * (f.hooked ? 0.3 : 0.1);
  sh.position.set(sx, wy - 0.02, sz);
  sh.rotation.y = Math.atan2(tp.x - sx, tp.z - sz) + (f.hooked ? Math.sin(f.t * 13) * 0.5 : 0);
  sh.scale.setScalar(1.05 + 0.2 * Math.sin(f.t * 4) + (f.hooked ? 0.15 * Math.sin(f.t * 15) : 0));
  // update ripples
  for (let i = FISH15.rings.length - 1; i >= 0; i--) {
    const r = FISH15.rings[i]; r.t += delta;
    const u = r.t / 1.05;
    if (u >= 1) { r.m.removeFromParent(); FISH15.rings.splice(i, 1); continue; }
    const s = 0.5 + u * r.max * 2.2; r.m.scale.setScalar(s);
    r.m.material.opacity = 0.62 * (1 - u);
  }
  // reel-tug highlight
  const ang = $('angling84');
  if (ang) ang.classList.toggle('tug15', !!f.hooked);
}

// ─────────────────────────────────────────────────────────────────────────────
// 16 · Snowball fight crystal bell
// ─────────────────────────────────────────────────────────────────────────────
function bell16(kind, level = 0, strength = 0) {
  if (!ac || ac.state !== 'running' || typeof monitor74 !== 'function') return;
  try {
    const t = ac.currentTime, env = prefs.env ?? .68;
    const base = kind === 'hit' ? 1568 : kind === 'throw' ? 2093 : kind === 'surface' ? 1318.5 : 2349.3;
    const vol = (kind === 'hit' ? 0.165 : kind === 'throw' ? 0.075 : 0.06) * env * (kind === 'throw' && strength ? 0.75 + strength * 0.5 : 1);
    const partials = kind === 'hit'
      ? [[1, 1, 1.25], [2.005, .52, .9], [2.76, .34, .62], [4.07, .2, .4], [5.44, .12, .26]]
      : [[1, 1, kind === 'throw' ? .42 : .55], [2.01, .36, .3], [3.0, .14, .2]];
    partials.forEach(([r, a, d], i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = base * r * (1 + (Math.random() - .5) * .006);
      const at = t + (kind === 'hit' ? Math.random() * 0.012 : 0);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * a, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      o.connect(g).connect(monitor74(ac)); o.start(at); o.stop(at + d + 0.03);
    });
  } catch (e) {}
}

// ─────────────────────────────────────────────────────────────────────────────
// 26 · Local-only sketch overlay layer
// ─────────────────────────────────────────────────────────────────────────────
const SKETCH26 = { on: false, canvas: null, ctx: null, drawing: false, strokes: [], last: null, key: '', color: '#ff8a5c', width: 3 };
function sketchKey26() { return (typeof slot !== 'undefined' ? slot : '') + 'sketch26'; }
function sketchLoad26() {
  try { const v = JSON.parse(localStorage[sketchKey26()] || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
}
function sketchSave26() {
  try { localStorage[sketchKey26()] = JSON.stringify(SKETCH26.strokes); } catch (e) {}
}
function sketchResize26() {
  const c = SKETCH26.canvas; if (!c) return;
  const w = innerWidth, h = innerHeight;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; sketchDraw26(); }
}
function sketchDraw26() {
  const c = SKETCH26.canvas; if (!c) return;
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  const dist = String(place), w = c.width, h = c.height;
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of SKETCH26.strokes.filter(v => v.d === dist)) {
    if (!s.p || s.p.length < 1) continue;
    g.strokeStyle = s.c; g.lineWidth = Math.max(1, s.w * Math.min(w, h) / 900);
    g.beginPath();
    if (s.p.length === 1) { g.fillStyle = s.c; g.arc(s.p[0][0] * w, s.p[0][1] * h, g.lineWidth, 0, Math.PI * 2); g.fill(); continue; }
    g.moveTo(s.p[0][0] * w, s.p[0][1] * h);
    for (let i = 1; i < s.p.length; i++) g.lineTo(s.p[i][0] * w, s.p[i][1] * h);
    g.stroke();
  }
}
function sketchEnsure26() {
  if (SKETCH26.canvas) return;
  const c = document.createElement('canvas'); c.id = 'sketch26';
  c.setAttribute('aria-label', tr('로컬 스케치 레이어', 'Local sketch layer'));
  document.body.append(c);
  SKETCH26.canvas = c; SKETCH26.ctx = c.getContext('2d');
  SKETCH26.strokes = [];
  // load all districts
  const saved = sketchLoad26();
  for (const [d, list] of Object.entries(saved)) if (Array.isArray(list)) for (const s of list) if (s && Array.isArray(s.p)) SKETCH26.strokes.push({ d, c: s.c || '#ff8a5c', w: s.w || 3, p: s.p });
  sketchResize26();
  addEventListener('resize', sketchResize26);
  c.addEventListener('pointerdown', e => {
    if (!SKETCH26.on) return;
    e.preventDefault(); e.stopPropagation();
    c.setPointerCapture(e.pointerId);
    SKETCH26.drawing = true;
    const p = [e.clientX / innerWidth, e.clientY / innerHeight];
    SKETCH26.last = { d: String(place), c: SKETCH26.color, w: SKETCH26.width, p: [p] };
    SKETCH26.strokes.push(SKETCH26.last); sketchDraw26(); sketchSave26();
  });
  c.addEventListener('pointermove', e => {
    if (!SKETCH26.on || !SKETCH26.drawing || !SKETCH26.last) return;
    e.preventDefault(); e.stopPropagation();
    SKETCH26.last.p.push([e.clientX / innerWidth, e.clientY / innerHeight]);
    // throttle save
    if (!SKETCH26._sv || performance.now() - SKETCH26._sv > 400) { SKETCH26._sv = performance.now(); sketchDraw26(); sketchSave26(); }
  });
  const end = e => { if (!SKETCH26.drawing) return; SKETCH26.drawing = false; SKETCH26.last = null; sketchDraw26(); sketchSave26(); };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('lostpointercapture', end);
}
function sketch26Toggle(force) {
  sketchEnsure26();
  SKETCH26.on = force === undefined ? !SKETCH26.on : !!force;
  if (SKETCH26.on) {
    const ink = document.querySelector('#sprayBar input[type=color]');
    if (ink) SKETCH26.color = ink.value;
    sketchResize26(); sketchDraw26();
  }
  const b = $('local26'); if (b) { b.classList.toggle('on', SKETCH26.on); b.setAttribute('aria-pressed', String(SKETCH26.on)); }
  document.body.classList.toggle('sketch26', SKETCH26.on);
}

// ─────────────────────────────────────────────────────────────────────────────
// 35 · Other city maps: neon street barricades (replaces plain fences)
// ─────────────────────────────────────────────────────────────────────────────
const NEON35_THEME = { 0: 0xff7d8f, 1: 0x7df0ff, 2: 0x86ffb2, 4: 0xff6fe0, 5: 0xffc46b, 6: 0xffcf5c, 7: 0xa7ff7a, 10: 0x9c8dff };
function landNeon35() {
  if (!live || place === 14 || !base || !onLand(place)) return;
  if (base.userData.neon35) return;
  base.userData.neon35 = 1;
  const i = place, theme = NEON35_THEME[i] ?? 0x5de6e0, alt = [theme, 0x4ff5ff, 0xff6d86][i % 3];
  const g = new T.Group(); g.name = 'neonBarricade35'; scene.add(g);
  const paint = (c) => '#' + new T.Color(c).multiplyScalar(.62).getHexString();
  // Steering: ONLY grindable rail/fence top bars glow. Everything else is calm, dark street paint.
  const steel = '#323747', steel2 = '#3b4154', darkSteel = '#242836';
  // Steering: every decorative fence/barricade/bollard blocks walkers & boards (jump clears it).
  function solid35(x, z, hw, hd, h) { const a = [x, z, Math.max(hw, hd), h, 'solid']; a.half = [hw, hd]; obstacles.push(a); }
  const railSolids = [];
  function barricade(x, z, ry, c1 = theme, c2 = 0xfff1c2) {
    const o = group(g, x, 0, z); o.rotation.y = ry;
    const alongX = Math.abs(Math.cos(ry)) > .5;
    solid35(x, z, alongX ? .84 : .34, alongX ? .34 : .84, .94);
    for (const d of [-1, 1]) {
      box(o, d * .62, .45, 0, .1, .9, .5, '#1b1b2b');
      box(o, d * .62, .06, 0, .18, .12, .66, '#101019');
    }
    // muted warning stripes (no glow)
    box(o, 0, .62, 0, 1.5, .32, .07, '#181826');
    for (let k = 0; k < 5; k++) box(o, -.56 + k * .28, .62, .04, .14, .26, .03, k % 2 ? paint(c2) : paint(c1));
    // dark metal top tube + caps (no emissive)
    box(o, 0, .85, 0, 1.56, .055, .075, steel2);
    box(o, 0, .36, 0, 1.36, .04, .06, steel);
    for (const d of [-1, 1]) box(o, d * .78, .85, 0, .08, .13, .11, steel2);
  }
  function plainRail(x1, z1, x2, z2, y, c, solidH = 0) {
    const len = Math.hypot(x2 - x1, z2 - z1), ry = Math.atan2(x2 - x1, z2 - z1);
    const m = box(g, (x1 + x2) / 2, y, (z1 + z2) / 2, .06, .045, len, c || steel); m.rotation.y = ry;
    if (solidH > 0) { const alongX = Math.abs(Math.cos(ry)) > Math.abs(Math.sin(ry)); solid35((x1 + x2) / 2, (z1 + z2) / 2, alongX ? len / 2 : .12, alongX ? .12 : len / 2, solidH); }
  }
  function grindRail(topC = '#c9ff6a', altC = '#5df7ff') {
    // The only glowing element: a clear high-contrast lime/cyan neon strip on the actual grindable rail
    for (let n = -15; n <= 1; n += 1) box(g, n, .982, railZ, .97, .032, .055, n % 2 ? '!' + topC : '!' + altC);
    box(g, -7, .99, railZ - .055, 16.1, .022, .022, '!#f4ffd0');
    for (const x of [-15.1, 1.1]) {
      box(g, x, .66, railZ, .08, 1.3, .08, steel2);
      box(g, x, 1.34, railZ, .13, .12, .13, '!' + topC);
    }
    for (const x of [-11, -7, -3]) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: NEON35_TEX, color: topC, transparent: true, opacity: .34, depthWrite: false, blending: T.AdditiveBlending }));
      sp.position.set(x, 1.04, railZ); sp.scale.set(2.1, .55, 1); g.add(sp);
    }
  }
  if (i < 4 || i === 10) {
    // mainland promenade guardrail (not grindable): calm dark steel
    for (let x = -36; x <= 36; x += 4) plainRail(x - 2, -19.46, x + 2, -19.46, .965, (x / 4) % 2 ? steel2 : steel);
    solid35(0, -19.46, 36.2, .14, 1.02);
    for (let x = -36; x <= 36; x += 12) {
      ball(g, x, 2.88, -19.5, .16, .16, .16, '#474d60');
      barricade(x + 3.4, -18.55, 0, theme, 0xfff1c2);
    }
    for (const x of [-20, 20]) barricade(x, -18.55, 0, alt, 0xfff1c2);
  }
  if (courseNames[i]) {
    // Grind rail gets the bright dedicated quest-like neon; the wall-ride trim stays calm.
    grindRail();
    for (const x of [-16.6, -7, 1.4, 5.2, 22.4]) barricade(x, railZ + 1.02, 0, theme, 0xfff1c2);
    for (const x of [5.4, 10, 14.6, 19.2]) {
      box(g, x, 2.5, wallZ + .5, 1.3, .08, .07, steel2);
      box(g, x, .5, wallZ + .5, 1.2, .06, .06, steel);
    }
    barricade(-19.8, railZ + .9, Math.PI / 2, alt, 0xfff1c2);
  } else if (i >= 4 && i !== 5) {
    // Seoul / Australia / Mongolia street edges: muted barricades + dark curb rail
    for (const x of [-30, -18, -6, 6, 18, 30]) barricade(x, 6.6, 0, theme, 0xfff1c2);
    for (const x of [-24, 24]) barricade(x, .1, Math.PI, alt, 0xfff1c2);
    plainRail(-42, 6.1, 42, 6.1, .2, steel, .38);
  }
  if (i === 5) {
    for (const x of [-24, -12, 12, 24]) barricade(x, 6.3, 0, theme, 0xfff1c2);
  }
  if (i === 10) {
    // Berlin bollards + queue posts: dark matte metal (no glow)
    for (let x = -42; x < 43; x += 7) {
      box(g, x, .62, -18, .5, .08, .5, steel2);
      box(g, x, .3, -18, .42, .045, .42, darkSteel);
      solid35(x, -18, .28, .28, .68);
    }
    for (const x of [-24, -8, 8, 24]) barricade(x, -17.2, 0, theme, 0xfff1c2);
    for (let x = -35; x <= 35; x += 10) box(g, x, .03, 6.4, 3.2, .03, .08, '#2b3040');
  }
  try { optimize(g, base); } catch (e) { /* leave group as-is */ }
}
const NEON35_TEX = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(.45, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(cv);
})();

// ─────────────────────────────────────────────────────────────────────────────
// Main frame hook (called from world.js paint loop)
// ─────────────────────────────────────────────────────────────────────────────
let s3LastT = 0;
function stage3Frame(t, speed) {
  try {
    const dt = s3Clamp(t - s3LastT, 0, 0.06); s3LastT = t;
    const sc = scene;
    if (!sc) return;
    // HUD menu: keep closed while another surface takes over, and refresh dynamic rows
    hudMenuAutoClose();
    // shared FX update
    fx3Update(dt, sc);
    // 34 / 18 plaza neon pulse & reactive lights
    if (place === 14) { neonFrame34(t); reactiveWorld18(t); }
    // 18 club bass ducking (Berlin street outside SOSA CLUB)
    clubDuck18(t);
    // 13 board feel
    boardFeel13(t, speed);
    // 15 fishing visuals
    fishViz15(t);
    // 17 spray mist particles + local sketch button
    if (typeof spray48 === 'undefined' || !spray48) { if (document.body.classList.contains('sketch26')) sketch26Toggle(false); }
    if (typeof spray48 !== 'undefined' && spray48) {
      ensureSprayExtras26();
      if (spray48.firing) {
        const ink = spray48.ink || '#ff576d';
        const fx = px + Math.sin(yaw) * 1.6, fz = pz + Math.cos(yaw) * 1.6, fy = (typeof ramp === 'function' ? ramp(px, pz) : 0) + 1.55 + Math.tan(s3Clamp(pitch, -1.2, 1.2)) * 1.6;
        for (let i = 0; i < 2; i++) {
          const spread = 0.22;
          fx3Spawn(sc, fx + (Math.random() - .5) * .2, fy + (Math.random() - .5) * .2, fz + (Math.random() - .5) * .2,
            Math.sin(yaw) * (1.4 + Math.random() * 1.4) + (Math.random() - .5) * spread * 4, 0.25 + Math.random() * .5 + pitch * 1.2, Math.cos(yaw) * (1.4 + Math.random() * 1.4) + (Math.random() - .5) * spread * 4,
            0.34 + Math.random() * .28, 0.035 + Math.random() * .05, ink, -0.4, 0.93);
        }
      }
    }
    // 15/16 hooks are invoked from their own modules.
  } catch (e) {
    if (S3.err < 3) { S3.err++; try { console.warn('stage3', e); } catch (x) {} }
  }
}

// spray bar extras: shake button (auto), local sketch toggle, bucket button wiring happens in jam.js
function ensureSprayExtras26() {
  const bar = $('sprayBar');
  if (!bar) { if (SKETCH26.on) { /* keep canvas but harmless */ } return; }
  if (!$('local26')) {
    const before = $('exit48');
    const b = document.createElement('button'); b.id = 'local26'; b.type = 'button';
    b.title = tr('내 화면 전용 로컬 스케치 레이어', 'Local-only sketch layer');
    b.innerHTML = '✎<small>' + tr('스케치', 'Sketch') + '</small>';
    b.onclick = () => { sketch26Toggle(); };
    bar.querySelector('div')?.insertBefore(b, before || null);
  }
  const lb = $('local26'); if (lb) lb.classList.toggle('on', SKETCH26.on);
  if (!$('shake48')) {
    const before = $('exit48');
    const s = document.createElement('button'); s.id = 'shake48'; s.type = 'button'; s.title = tr('캔 흔들기 (딸깍)', 'Shake can');
    s.textContent = '⟳';
    s.onclick = () => { if (typeof shake83 === 'function') { shake83(!shaking83); if (shaking83) setTimeout(() => shake83(false), 900); } };
    bar.querySelector('div')?.insertBefore(s, before || null);
  }
  if (!$('bucket48')) {
    const b = document.createElement('button'); b.id = 'bucket48'; b.type = 'button'; b.title = tr('페인트 통 채우기 (반경·타인 그림 경계)', 'Paint bucket fill');
    b.textContent = '🪣';
    b.onclick = () => { if (typeof sprayBucketToggle15 === 'function') { const on = sprayBucketToggle15(); b.classList.toggle('on', on); } };
    bar.querySelector('div')?.insertBefore(b, $('exit48') || null);
  }
  if (!S3.shook && typeof shake83 === 'function') { S3.shook = 1; setTimeout(() => { if (spray48) { shake83(true); setTimeout(() => shake83(false), 800); } }, 260); }
  if (SKETCH26.on) sketchResize26();
}

// ─────────────────────────────────────────────────────────────────────────────
// Boot hooks
// ─────────────────────────────────────────────────────────────────────────────
function stage3Boot() {
  hudDiet();
  // load custom board sounds (async; falls back to clean pack until ready)
  if (window.indexedDB) boardLoad13().then(() => { const s = boardSlot13(); if (s && BOARD_SND13.slots[s]) boardDecode13(s); });
  // keep HUD menu rows in sync (population / nowFelix)
  setInterval(() => {
    if (!document.body.classList.contains('hudMenuOpen')) return;
    const pop = $('population'), nf = $('nowFelix');
    if (pop) pop.dataset.hm = pop.textContent.trim();
    if (nf) nf.dataset.hm = nf.textContent.trim();
  }, 600);
  // close the HUD menu when a modal opens
  const modal = $('modal');
  if (modal) new MutationObserver(() => { if (modal.open) hudHubToggle(false); }).observe(modal, { attributes: true, attributeFilter: ['open'] });
  // M key etc. already handled by existing hotkeys.
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', stage3Boot); else stage3Boot();
