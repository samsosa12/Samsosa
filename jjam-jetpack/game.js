/* ============================================================================
   SKYLINE RUN — JJ:AM Jetpack Parkour Test Map (independent, Samsosa/jjam-jetpack)
   Single-file Three.js game. No external assets except local three.min.js.
   ========================================================================== */
(function () {
'use strict';
const VERSION = '1.0.0';
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
const PI = Math.PI;

/* ---------- element cache ---------- */
const el = {};
['c','hud','topwrap','timer','best','speed','ghostTag','progFill','progDot','btnGuide','btnTune','btnMute','btnReset',
 'stepChip','stepNum','stepName','btnFree','jumps','slowTag','badge','badgeMain','badgeSub','hint','fuelWrap','fuelFill','fuelPct','redTag',
 'btnLeft','btnRight','btnTurn','btnDive','btnJet','jetCall','diveCall','turnCall',
 'guide','btnGuideClose','guideChk','btnChkReset','start','btnStart','finish','finTime','finMsg','finBest','finSteps','btnAgain','btnFinishGuide',
 'tune','btnTuneClose','tGrav','tThrust','tWall','tDive','tRed','oGrav','oThrust','oWall','oDive','oRed','btnTuneReset','btnTuneCopy','tuneMsg','fatal'
].forEach(id => el[id] = $(id));

function fatal(msg){ el.fatal.style.display = 'block'; el.fatal.textContent = 'ERROR: ' + msg; }
window.addEventListener('error', (e) => { if (e && e.message) fatal(e.message); });
if (!window.THREE) { fatal('three.min.js 로드 실패'); return; }

/* ---------- constants ---------- */
const R = 0.8;                 // player collision radius / centre height above feet
const FUEL_MAX = 100;
const DRAIN = 25;              // fuel % per second while jetting
const RED_TH = 25;             // red zone threshold (%)
const WALL_COYOTE = 0.25;      // wall-kick coyote seconds
const JET_BUFFER = 0.2;        // dive-cancel input buffer seconds
const DIVE_SURF = 4.5;         // dive-cancel window above surface (m)
const SLOW_SCALE = 0.35;
const SLOW_TIME = 1.2;
const HITSTOP = 0.05;
const KILL_Y = -4;
const HMAX = 30;          // soft horizontal speed cap (42 while a boost is active)
const VY_UP_CAP = 12;     // soft climb cap
const BEST_KEY = 'jjam_jetpack_best_v3';
const TUNE_KEY = 'jjam_jetpack_tune_v1';

/* ---------- tunables ---------- */
const TUNE_DEF = { grav: 24, thrust: 30, wall: 1.5, dive: 1.55, red: 1.5 };
const TUNE_LIM = { grav: [8, 40, 1], thrust: [24, 70, 1], wall: [1, 2.5, 0.05], dive: [1, 2.5, 0.05], red: [1, 2.5, 0.05] };
let TP = Object.assign({}, TUNE_DEF);
try {
  const s = JSON.parse(localStorage.getItem(TUNE_KEY) || 'null');
  if (s) for (const k in TUNE_DEF) if (typeof s[k] === 'number' && isFinite(s[k])) TP[k] = clamp(s[k], TUNE_LIM[k][0], TUNE_LIM[k][1]);
} catch (e) {}

/* ---------- course / steps ---------- */
const STEP_INFO = {
  1: { name: '링 통과', retry: 'JET로 이륙해 앞의 링을 통과!' },
  2: { name: '월킥 부스트', retry: '벽에 닿으면 JET! 0.25초 안이면 OK' },
  3: { name: '다이브 캔슬', retry: '발사대에서 DIVE → 바닥 직전 JET!' },
  4: { name: '레드존 부스트', retry: '긴 점프에서 RED! 되면 JET 재점화!' },
  5: { name: '스냅 턴', retry: '마커 지나자마자 TURN 180°!' }
};
const STEP_START = {
  1: { x: 0, z: -2, top: 30 },
  2: { x: 0, z: -45, top: 26 },
  3: { x: 0, z: -141, top: 32 },
  4: { x: 0, z: -192, top: 22 },
  5: { x: 0, z: -227, top: 24 }
};
const Z_MARK = -283;
const HELI = { x: 0, z: -238, r: 5.0, top: 24 };
const CP_POSES = [
  { x: 0, z: -2, top: 30 }, { x: 0, z: -45, top: 26 }, { x: 0, z: -90, top: 24 },
  { x: 0, z: -141, top: 32 }, { x: 0, z: -192, top: 22 }, { x: 0, z: -227, top: 24 }
];
const CP_BY_LABEL = { start: 0, p1: 1, p3: 2, p4: 3, p5: 4, plaza: 5 };

/* ---------- game state ---------- */
let state = 'title'; // title | play | finish
let guideOpen = false, tuneOpen = false;
let freeRoam = false;
let currentStep = 1;
const stepDone = { 1: false, 2: false, 3: false, 4: false, 5: false };
let masterShown = false;
let tutorialOn = () => !freeRoam && !allDone();
function allDone(){ return stepDone[1] && stepDone[2] && stepDone[3] && stepDone[4] && stepDone[5]; }

let timer = 0, timerStarted = false;
let assisted = false;
let combo = 0, maxCombo = 0, lastRingT = -99;
let ringsPassedCount = 0, glassBrokenCount = 0;
let lastCpIdx = 0;
let bestData = null;
try {
  const s = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
  if (s && typeof s.time === 'number' && Array.isArray(s.samples) && s.samples.length > 1) bestData = s;
} catch (e) {}
let recSamples = [], recAcc = 0, ghostIdx = 0;

/* input */
const input = { jet: false, dive: false, left: false, right: false, fwd: false, back: false };
let jetEdge = false, turnEdge = false, diveEdge = false;
let isDesktop = false;
try { isDesktop = window.matchMedia('(hover:hover) and (pointer:fine)').matches; } catch (e) { isDesktop = true; }

/* transient physics state */
const P = { pos: new THREE.Vector3(0, 30 + R, -2), vel: new THREE.Vector3(), yaw: PI, onGround: true, fuel: FUEL_MAX,
            snapBoostT: 0, standingBox: null };
let wallCoyote = 0, wallNX = 0, wallNZ = 1, wallKickCd = 0, snapCd = 0, diveCancelCd = 0, redCd = 0;
let diveTimer = 0, jetBuffer = 0, redReady = 0;
let flameMode = 'amber', flameT = 0;
let slowT = 0, slowCd = 0, hitstopT = 0, shake = 0, camGuideT = 0;
const armed = { step: 0, time: 0 };
let stepFailCd = 0;
let redArmedAttempt = false, markerArmedAttempt = false;
let jumpPulseT = 0;

/* ============================================================================
   SCENE
   ========================================================================== */
let renderer, scene, camera;
try {
  renderer = new THREE.WebGLRenderer({ canvas: el.c, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
} catch (e) { fatal('WebGL 초기화 실패: ' + e.message); return; }
scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a1122);
scene.fog = new THREE.Fog(0x0c1730, 80, 560);
camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 1400);
camera.position.set(0, 36, 9);
scene.add(camera);

let baseFov = 68;
function onResize(){
  const w = window.innerWidth, h = window.innerHeight, asp = w / h;
  renderer.setSize(w, h, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  camera.aspect = asp;
  baseFov = asp < 0.75 ? 74 : (asp > 1.55 ? 64 : 68);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 150));

/* lights */
scene.add(new THREE.HemisphereLight(0x8fb0e8, 0x1b2334, 1.1));
const sun = new THREE.DirectionalLight(0xb9ccff, 0.8);
sun.position.set(-80, 140, -40);
scene.add(sun);

/* sky dome */
{
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 top = vec3(0.016,0.028,0.062); vec3 mid = vec3(0.050,0.088,0.165); vec3 hor = vec3(0.125,0.190,0.330); float t = clamp(h * 1.35 + 0.18, 0.0, 1.0); vec3 col = mix(hor, mid, smoothstep(0.0, 0.36, t)); col = mix(col, top, smoothstep(0.30, 0.92, t)); gl_FragColor = vec4(col, 1.0); }'
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);
  // stars
  const sg = new THREE.BufferGeometry();
  const sa = [];
  let seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 300; i++) {
    const th = rnd() * PI * 2, ph = rnd() * 0.62 * PI * 0.5;
    const r = 860;
    sa.push(Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r + 20, Math.sin(th) * Math.cos(ph) * r);
  }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sa, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xbdd3ff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0.7, fog: false, depthWrite: false })));
  // moon
  const moon = new THREE.Mesh(new THREE.CircleGeometry(26, 40), new THREE.MeshBasicMaterial({ color: 0xd9e4ff, fog: false, transparent: true, opacity: 0.86 }));
  moon.position.set(-190, 250, -560); moon.lookAt(0, 20, 0); scene.add(moon);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(46, 40), new THREE.MeshBasicMaterial({ color: 0x9fb8e8, fog: false, transparent: true, opacity: 0.10 }));
  halo.position.copy(moon.position).multiplyScalar(0.995); halo.lookAt(0, 20, 0); scene.add(halo);
}

/* ---------- textures ---------- */
function makeCanvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(c, srgb){
  const t = new THREE.CanvasTexture(c);
  if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}
const FACADE_PALETTES = [
  { base: '#1a2334', band: '#121a29', pier: '#232f46', warm: '#ffd697', cool: '#bcd6ff', dim: '#3a4b68', dark: '#0b1220' },
  { base: '#161e2e', band: '#0f1623', pier: '#1e2940', warm: '#ffcf8a', cool: '#a8c8ff', dim: '#33445f', dark: '#0a101c' },
  { base: '#1d2638', band: '#141c2b', pier: '#27334b', warm: '#ffe0ad', cool: '#c4dcff', dim: '#3e5070', dark: '#0c1322' },
  { base: '#131b2a', band: '#0d1422', pier: '#1b2539', warm: '#ffd08f', cool: '#9fc4ff', dim: '#2e3e58', dark: '#080e18' }
];
function facadeTex(seed, pal){
  const c = makeCanvas(128, 160), g = c.getContext('2d');
  let s = seed >>> 0; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = pal.base; g.fillRect(0, 0, 128, 160);
  g.fillStyle = pal.band; for (let r = 0; r < 10; r++) g.fillRect(0, r * 16, 128, 2);
  g.fillStyle = pal.pier; for (let cix = 0; cix <= 6; cix++) g.fillRect(cix * 21.33 - 1, 0, 2, 160);
  for (let r = 0; r < 10; r++) for (let col = 0; col < 6; col++) {
    const x = col * 21.33 + 4, y = r * 16 + 5, w = 13.5, h = 8.5, v = rnd();
    if (v < 0.27) {
      g.fillStyle = rnd() < 0.64 ? pal.warm : pal.cool; g.fillRect(x, y, w, h);
      if (rnd() < 0.45) { g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(x, y + h * 0.55, w, h * 0.45); }
    } else if (v < 0.36) { g.fillStyle = pal.dim; g.fillRect(x, y, w, h); }
    else { g.fillStyle = pal.dark; g.fillRect(x, y, w, h); }
  }
  return canvasTex(c);
}
const facadeTexes = FACADE_PALETTES.map((p, i) => facadeTex(101 + i * 37, p));
const roofTex = (() => {
  const c = makeCanvas(64, 64), g = c.getContext('2d');
  g.fillStyle = '#2b3549'; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#222b3d'; g.lineWidth = 1;
  for (let i = 0; i <= 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 30; i++) g.fillRect((i * 17) % 64, (i * 29) % 64, 2, 2);
  return canvasTex(c);
})();
const dotTex = (() => {
  const c = makeCanvas(32, 32), g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return canvasTex(c);
})();
const roofMat = new THREE.MeshLambertMaterial({ map: roofTex, color: 0xb9c4d8 });
const darkMat = new THREE.MeshLambertMaterial({ color: 0x0c1220 });
const amberMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
const amberDimMat = new THREE.MeshBasicMaterial({ color: 0x9c6a26 });

/* ---------- collision box system ---------- */
const facadeMatCache = {};
function getFacadeMat(pal, rx, ry){
  const key = pal + '|' + rx + '|' + ry;
  if (facadeMatCache[key]) return facadeMatCache[key];
  const tex = facadeTexes[pal].clone();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.needsUpdate = true;
  const m = new THREE.MeshLambertMaterial({ map: tex, color: 0xffffff, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.5 });
  facadeMatCache[key] = m;
  return m;
}
const boxes = [];
function registerBox(b){ boxes.push(b); return b; }

function addBuilding(o) {
  // o: {x,z,w,d,top, label, edge, palette, props, deco}
  const w = o.w, d = o.d, top = o.top;
  const b = registerBox({ cx: o.x, cy: top / 2, cz: o.z, hx: w / 2, hy: top / 2, hz: d / 2, rot: 0, type: 'solid', label: o.label || '', mesh: null, broken: false });
  const g = new THREE.Group();
  const pal = (o.palette || 0) % facadeTexes.length;
  const rx = Math.max(1, Math.round(Math.max(w, d) / 11)), ry = Math.max(1, Math.round(top / 22));
  const sideMat = getFacadeMat(pal, rx, ry);
  const geo = new THREE.BoxGeometry(w, top, d);
  const body = new THREE.Mesh(geo, [sideMat, sideMat, roofMat, darkMat, sideMat, sideMat]);
  body.position.set(o.x, top / 2, o.z);
  g.add(body);
  // roof lip slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.5, d + 0.7), o.deco ? roofMat : new THREE.MeshLambertMaterial({ map: roofTex, color: 0xcfd9ec }));
  slab.position.set(o.x, top - 0.25, o.z);
  g.add(slab);
  if (o.edge) {
    const y = top + 0.06;
    const mk = (sw, sd, px, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.12, sd), amberMat); m.position.set(px, y, pz); g.add(m); };
    mk(w + 0.2, 0.16, o.x, o.z - d / 2 + 0.1);
    mk(w + 0.2, 0.16, o.x, o.z + d / 2 - 0.1);
    mk(0.16, d - 0.25, o.x - w / 2 + 0.1, o.z);
    mk(0.16, d - 0.25, o.x + w / 2 - 0.1, o.z);
  }
  if (o.props) addRoofProps(g, o.x, top, o.z, w, d);
  scene.add(g);
  b.mesh = g;
  return b;
}
function addRoofProps(g, cx, top, cz, w, d) {
  const acMat = new THREE.MeshLambertMaterial({ color: 0x46536b });
  const acMat2 = new THREE.MeshLambertMaterial({ color: 0x333e54 });
  const corners = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) {
    const c = corners[(i + (Math.random() * 4 | 0)) % 4];
    const px = cx + c[0] * (w / 2 - 2.2 - Math.random() * 1.2), pz = cz + c[1] * (d / 2 - 2.2 - Math.random() * 1.2);
    const bw = 1.5 + Math.random() * 0.8, bh = 0.8 + Math.random() * 0.6, bd = 1.3 + Math.random() * 0.8;
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), Math.random() < 0.5 ? acMat : acMat2);
    m.position.set(px, top + bh / 2, pz); g.add(m);
  }
  // antenna
  const c = corners[Math.random() * 4 | 0];
  const ax = cx + c[0] * (w / 2 - 1.2), az = cz + c[1] * (d / 2 - 1.2), ah = 3.5 + Math.random() * 3;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, ah, 6), acMat2);
  pole.position.set(ax, top + ah / 2, az); g.add(pole);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5f5f }));
  tip.position.set(ax, top + ah + 0.1, az); g.add(tip);
}
function addPlain(o) {
  // o: {x,y,z,w,h,d,rot,color,label,type,emissive,deco}
  const col = o.color !== undefined ? o.color : 0x33415a;
  const mat = new THREE.MeshLambertMaterial({ color: col, emissive: o.emissive || 0x000000, emissiveIntensity: o.emissiveIntensity !== undefined ? o.emissiveIntensity : 0.5 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), mat);
  mesh.position.set(o.x, o.y, o.z);
  if (o.rot) mesh.rotation.y = o.rot;
  scene.add(mesh);
  if (o.deco) return { mesh, deco: true };
  const b = registerBox({ cx: o.x, cy: o.y, cz: o.z, hx: o.w / 2, hy: o.h / 2, hz: o.d / 2, rot: o.rot || 0, type: 'solid', label: o.label || '', mesh, broken: false });
  return b;
}
function addGlass(o) {
  const g = new THREE.Group();
  const geo = new THREE.BoxGeometry(o.w, o.h, o.d);
  const mat = new THREE.MeshPhongMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.28, shininess: 130, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false });
  const m = new THREE.Mesh(geo, mat); g.add(m);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xa8ecff }));
  g.add(edges);
  // diagonal crack lines for readability
  const lm = new THREE.LineBasicMaterial({ color: 0xcff4ff, transparent: true, opacity: 0.55 });
  for (let i = -1; i <= 1; i++) {
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(i * o.w / 3.1, -o.h / 2, 0.01), new THREE.Vector3(i * o.w / 3.1 + o.w / 4, o.h / 2, 0.01)]);
    g.add(new THREE.Line(lg, lm));
  }
  g.position.set(o.x, o.y, o.z);
  scene.add(g);
  const b = registerBox({ cx: o.x, cy: o.y, cz: o.z, hx: o.w / 2, hy: o.h / 2, hz: o.d / 2, rot: 0, type: 'glass', label: o.label || 'glass', mesh: g, broken: false });
  return b;
}

/* ---------- world layout ---------- */
// Start roof
addBuilding({ x: 0, z: 0, w: 14, d: 14, top: 30, label: 'start', edge: true, palette: 0 });
// P1 (step 2 start)
addBuilding({ x: 0, z: -42, w: 20, d: 20, top: 26, label: 'p1', edge: true, palette: 2 });
// Step 2 wall-kick wall (one big angled OBB slab crossing the flight line; open space on the right to bounce into)
{
  const lx0 = -8, lz0 = -54, lx1 = 6.4, lz1 = -86;
  const dx = lx1 - lx0, dz = lz1 - lz0, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
  const inx = -uz, inz = ux; // inward normal (towards the runner's side: +x/+z)
  const thick = 1.6;
  const midx = (lx0 + lx1) / 2, midz = (lz0 + lz1) / 2;
  const cx = midx - inx * thick / 2, cz = midz - inz * thick / 2;
  const rot = Math.atan2(ux, uz);
  addPlain({ x: cx, y: 35, z: cz, w: thick, h: 30, d: len, rot: rot, color: 0x222d42, label: 'funnel' });
  // thin amber accent lines on the inner face (decor) + top cap
  const sm = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  for (const [ly, lh] of [[27.5, 0.5], [45.5, 0.35]]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, lh, len * 0.94), sm);
    strip.position.set(cx + inx * (thick / 2 + 0.03), ly, cz + inz * (thick / 2 + 0.03));
    strip.rotation.y = rot; scene.add(strip);
  }
  // wall face panel lines (decor): a faint lighter inlay so the slab reads as a designed wall
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 12, len * 0.62), new THREE.MeshLambertMaterial({ color: 0x2f3d57 }));
  panel.position.set(cx + inx * (thick / 2 + 0.02), 36.5, cz + inz * (thick / 2 + 0.02));
  panel.rotation.y = rot; scene.add(panel);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(thick + 0.15, 0.14, len), new THREE.MeshBasicMaterial({ color: 0x51617f }));
  cap.position.set(cx, 50.05, cz); cap.rotation.y = rot; scene.add(cap);
  // end support braces (decor)
  const brM = new THREE.MeshLambertMaterial({ color: 0x1d2739 });
  for (const t of [0.25, 0.55, 0.85]) {
    const px = lx0 + dx * t - inx * 1.4, pz = lz0 + dz * t - inz * 1.4;
    const brace = new THREE.Mesh(new THREE.BoxGeometry(2.2, 30, 1.2), brM);
    brace.position.set(px, 35, pz); brace.rotation.y = rot; scene.add(brace);
  }
}
// P3 (wall-kick deck; funnel walls rise from this platform)
addBuilding({ x: 0, z: -90, w: 72, d: 64, top: 24, label: 'p3', edge: true, palette: 1 });
// Step 3 launch tower
addBuilding({ x: 0, z: -142, w: 22, d: 16, top: 32, label: 'p4', edge: true, palette: 3 });
// Step 3 landing deck
addBuilding({ x: 0, z: -178, w: 34, d: 44, top: 22, label: 'p5', edge: true, palette: 2 });
// Plaza (step 4 landing + finish helipad)
addBuilding({ x: 0, z: -236, w: 22, d: 24, top: 24, label: 'plaza', edge: true, palette: 0 });
// Runway (step 5) - plain slab deck
addPlain({ x: 0, y: 23, z: -272, w: 10, h: 2, d: 48, color: 0x3c4a62, label: 'runway' });
// runway edge strips + center dashed line
{
  const sm = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  for (const sx of [-4.9, 4.9]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 47.5), sm); s.position.set(sx, 24.05, -272); scene.add(s);
  }
  const dm = new THREE.MeshBasicMaterial({ color: 0xc7d6ef, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 1.8), dm); s.position.set(0, 24.04, -253 - i * 4.4); scene.add(s); }
  // platform supports under runway
  const supm = new THREE.MeshLambertMaterial({ color: 0x1b2538 });
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 23, 1.4), supm); p.position.set(0, 11.5, -254 - i * 13); scene.add(p); }
}
// End parapet
addPlain({ x: 0, y: 25, z: -296.6, w: 10, h: 2, d: 0.8, color: 0x2c3850, label: 'parapet' });
// 180° TURN sign at runway end
{
  const c = makeCanvas(512, 256), g = c.getContext('2d');
  g.fillStyle = '#0f1929'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#ffb347'; g.lineWidth = 10; g.strokeRect(12, 12, 488, 232);
  g.strokeStyle = '#ffb347'; g.lineWidth = 16; g.lineCap = 'round';
  g.beginPath(); g.arc(92, 128, 40, Math.PI * 0.35, Math.PI * 1.75); g.stroke();
  g.beginPath(); g.moveTo(48, 164); g.lineTo(52, 122); g.lineTo(92, 146); g.closePath(); g.fillStyle = '#ffb347'; g.fill();
  g.fillStyle = '#ffb347'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 86px -apple-system,"Apple SD Gothic Neo",sans-serif';
  g.fillText('180° TURN', 306, 100);
  g.fillStyle = '#ffe08a'; g.font = '800 44px -apple-system,"Apple SD Gothic Neo",sans-serif';
  g.fillText('지나자마자 TURN!', 300, 192);
  const tex = canvasTex(c);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.2), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(0, 28.6, -296.95); scene.add(sign);
  const back = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.4, 0.2), new THREE.MeshLambertMaterial({ color: 0x1a2334 }));
  back.position.set(0, 28.6, -297.12); scene.add(back);
  for (const sx of [-4.1, 4.1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.4, 0.2), new THREE.MeshLambertMaterial({ color: 0x33415a })); post.position.set(sx, 25.2, -297.1); scene.add(post); }
}
// Marker gate line at z=-317
{
  const c = makeCanvas(256, 64), g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffb347' : '#f2f6ff'; g.fillRect(i * 32, 0, 32, 32); g.fillStyle = i % 2 ? '#f2f6ff' : '#ffb347'; g.fillRect(i * 32, 32, 32, 32); }
  const tex = canvasTex(c); tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(4, 1);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.6), new THREE.MeshBasicMaterial({ map: tex }));
  strip.rotation.x = -PI / 2; strip.position.set(0, 24.06, Z_MARK); scene.add(strip);
  // gate posts
  const pm = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  for (const sx of [-5.1, 5.1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.2, 0.24), pm); p.position.set(sx, 26.1, Z_MARK); scene.add(p);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), pm); b.position.set(sx, 28.3, Z_MARK); scene.add(b);
  }
}
// Glass panel (step 5 shortcut / return path) — bottom at y 27 so runners pass under
const glassBox = addGlass({ x: 0, y: 33.5, z: -270.6, w: 12, h: 13, d: 0.8, label: 'glass' });
// glass frame posts
{
  const fm = new THREE.MeshLambertMaterial({ color: 0x2f4a63 });
  for (const sx of [-6.2, 6.2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, 14, 0.9), fm); p.position.set(sx, 33.5, -270.6); scene.add(p); }
  const top = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.35, 0.9), fm); top.position.set(0, 40.2, -270.6); scene.add(top);
}
// Helipad decal + beacons + beam
let heliBeam = null;
{
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(14,22,36,.92)'; g.beginPath(); g.arc(128, 128, 124, 0, PI * 2); g.fill();
  g.strokeStyle = '#ffb347'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 112, 0, PI * 2); g.stroke();
  g.strokeStyle = '#ffe08a'; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 92, 0, PI * 2); g.stroke();
  g.fillStyle = '#ffe08a'; g.font = '900 130px -apple-system,"Helvetica Neue",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('H', 128, 136);
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; g.fillStyle = i % 3 === 0 ? '#ffb347' : 'rgba(255,224,138,.5)'; g.fillRect(128 + Math.cos(a) * 104 - 4, 128 + Math.sin(a) * 104 - 4, 8, 8); }
  const tex = canvasTex(c);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(HELI.r, 48), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  pad.rotation.x = -PI / 2; pad.position.set(HELI.x, 24.06, HELI.z); scene.add(pad);
  const bm = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.9, 6), bm); p.position.set(HELI.x + Math.cos(a) * 5.9, 24.45, HELI.z + Math.sin(a) * 5.9); scene.add(p); }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 34, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.set(HELI.x, 24 + 17, HELI.z); scene.add(beam);
  heliBeam = beam;
}

// Step floor decals
function addDecal(text, x, y, z, w) {
  const c = makeCanvas(512, 192), g = c.getContext('2d');
  g.clearRect(0, 0, 512, 192);
  g.fillStyle = 'rgba(10,16,28,.62)'; g.beginPath(); g.roundRect ? g.roundRect(6, 30, 500, 132, 22) : g.rect(6, 30, 500, 132); g.fill();
  g.strokeStyle = 'rgba(255,179,71,.85)'; g.lineWidth = 5; g.beginPath(); g.roundRect ? g.roundRect(6, 30, 500, 132, 22) : g.rect(6, 30, 500, 132); g.stroke();
  g.fillStyle = '#ffc56b'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 54px -apple-system,"Apple SD Gothic Neo",sans-serif';
  g.fillText(text, 256, 98);
  const tex = canvasTex(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.375), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -PI / 2; m.position.set(x, y, z); scene.add(m);
}
addDecal('STEP 1 · 링 통과', 0, 30.04, -5.2, 7.2);
addDecal('STEP 2 · 월킥', 0, 26.04, -48.2, 8);
addDecal('STEP 3 · 다이브 캔슬', 0, 32.04, -145.8, 8.5);
addDecal('STEP 4 · 레드존', 0, 22.04, -195.2, 8.5);
addDecal('STEP 5 · 스냅 턴', 0, 24.05, -230.8, 7);

/* decorative city buildings */
const DECOS = [
  [-46, -30, 20, 22, 34], [-54, -84, 24, 26, 58], [-46, -140, 18, 20, 44], [-64, -196, 26, 24, 72], [-56, -252, 22, 22, 40],
  [-52, -310, 20, 24, 66], [-50, -366, 22, 20, 36], [-62, -430, 26, 24, 84], [-46, -494, 20, 20, 52],
  [46, -22, 20, 24, 44], [56, -78, 22, 20, 66], [44, -136, 20, 20, 36], [62, -188, 24, 22, 52], [56, -255, 20, 24, 78],
  [48, -315, 22, 20, 42], [60, -372, 24, 26, 60], [50, -436, 22, 20, 48], [48, -500, 24, 24, 70],
  [-32, 26, 18, 20, 26], [34, 28, 20, 18, 38], [-30, -6, 16, 16, 20], [32, -8, 16, 16, 30],
  [0, -522, 34, 28, 56], [28, -530, 20, 20, 80], [-30, -534, 22, 22, 62], [0, 30, 16, 14, 18]
];
DECOS.forEach((d, i) => addBuilding({ x: d[0], z: d[1], w: d[2], d: d[3], top: d[4], palette: i % 4, props: true, deco: true }));

/* cranes */
function addCrane(x, z, baseY, height, jibLen, rot, color, deco) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: color || 0x5a6a84 });
  const mast = new THREE.Mesh(new THREE.BoxGeometry(1.3, height, 1.3), mat); mast.position.y = height / 2; g.add(mast);
  const jib = new THREE.Mesh(new THREE.BoxGeometry(jibLen, 0.75, 0.75), mat); jib.position.set(jibLen / 2 - 3, height + 0.3, 0); g.add(jib);
  const cjib = new THREE.Mesh(new THREE.BoxGeometry(5, 0.7, 0.9), mat); cjib.position.set(-5.5, height + 0.3, 0); g.add(cjib);
  const cw = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.5, 1.6), new THREE.MeshLambertMaterial({ color: 0x3a465c })); cw.position.set(-7.6, height - 0.5, 0); g.add(cw);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.8), mat); cab.position.set(0.8, height - 0.9, 0); g.add(cab);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, height * 0.55, 4), new THREE.MeshLambertMaterial({ color: 0x8fa0bb }));
  const cxh = jibLen * 0.62; cable.position.set(cxh, height - height * 0.275, 0); g.add(cable);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), new THREE.MeshLambertMaterial({ color: 0xffb347 }));
  hook.position.set(cxh, height - height * 0.55 - 0.3, 0); g.add(hook);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5f5f }));
  light.position.set(jibLen - 3, height + 0.9, 0); g.add(light);
  g.position.set(x, baseY, z); g.rotation.y = rot;
  scene.add(g);
  return g;
}
addCrane(-44, -140, 44, 16, 16, 0.4, 0x5a6a84, true);
addCrane(56, -255, 78, 18, 18, 3.4, 0x5a6a84, true);
addCrane(-50, -366, 36, 14, 14, 5.6, 0x5a6a84, true);
addCrane(15, -291, 24, 20, 14, PI, 0xff9d4a, true);   // near runway end (decor above glass)
addCrane(-16, -266, 24, 22, 12, 0, 0xff9d4a, true);

/* ---------- rings ---------- */
const rings = [];
function addRing(x, y, z, r, label) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const torus = new THREE.Mesh(new THREE.TorusGeometry(r, 0.30, 10, 44), mat);
  g.add(torus);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(r - 0.5, 0.06, 6, 36), new THREE.MeshBasicMaterial({ color: 0xffe6b8 }));
  g.add(inner);
  g.position.set(x, y, z);
  scene.add(g);
  const ring = { x, y, z, r, label: label || '', passed: false, flash: 0, group: g, mat };
  rings.push(ring);
  return ring;
}
const ring0 = addRing(0, 37.0, -11.0, 3.4, 'ring0');
addRing(0, 31.8, -132, 2.7, 'ringA');
const ring4 = addRing(0, 27.8, -212, 3.2, 'ring4');
addRing(0, 28.5, -219, 2.7, 'ringB');

/* ============================================================================
   TUTORIAL STATE HELPERS
   ========================================================================== */
function clearTransient() {
  combo = 0; lastRingT = -99;
  wallCoyote = 0; wallKickCd = 0; snapCd = 0; diveCancelCd = 0; redCd = 0; diveTimer = 0; jetBuffer = 0;
  flameMode = 'amber'; flameT = 0; redReady = 0; hitstopT = 0; slowT = 0; slowCd = 0; shake = 0; camGuideT = 0;
  armed.step = 0; armed.time = 0; stepFailCd = 0;
  redArmedAttempt = false; markerArmedAttempt = false;
  P.snapBoostT = 0;
  rings.forEach(r => { r.passed = false; r.flash = 0; });
  resetGlass();
  document.body.classList.remove('slow');
  jetEdge = false; turnEdge = false; diveEdge = false;
}
function resetGlass() {
  boxes.forEach(b => { if (b.type === 'glass') { b.broken = false; if (b.mesh) b.mesh.visible = true; } });
}
function isRed() { return P.fuel <= RED_TH || redReady > 0; }

function armSlow(step) {
  if (slowT > 0.02 || slowCd > 0) return;
  if (armed.step === step && slowT > 0) return;
  armed.step = step; armed.time = 0;
  slowT = SLOW_TIME;
  document.body.classList.add('slow');
  sfx.slow(true);
}
function releaseSlow() {
  if (slowT > 0) { slowT = 0; document.body.classList.remove('slow'); sfx.slow(false); }
  armed.step = 0; armed.time = 0;
}

function completeStep(k, toast, tone, sub) {
  if (k < 1 || k > 5) return;
  const wasNew = !stepDone[k];
  stepDone[k] = true;
  if (currentStep === k) {
    let n = k + 1;
    while (n <= 5 && stepDone[n]) n++;
    if (n <= 5) currentStep = n;
  }
  if (wasNew) { lastStepBadgeT = performance.now(); showBadge(toast, tone, sub, true); }
  sfx.stepDone();
  if (allDone() && !masterShown) {
    masterShown = true;
    setTimeout(() => { if (allDone()) showBadge('5/5 마스터!', 'gold', '이제 고스트 러너와 스피드런!', true); }, 950);
  }
  updateStepUI();
}

/* ============================================================================
   PHYSICS
   ========================================================================== */
function facing() { return { x: Math.sin(P.yaw), z: Math.cos(P.yaw) }; }

function surfaceBelowInfo() {
  let best = null;
  const feet = P.pos.y - R;
  for (const b of boxes) {
    if (b.rot || b.type === 'glass') continue;
    if (P.pos.x > b.cx - b.hx - 0.25 && P.pos.x < b.cx + b.hx + 0.25 && P.pos.z > b.cz - b.hz - 0.25 && P.pos.z < b.cz + b.hz + 0.25) {
      const top = b.cy + b.hy;
      if (top <= feet + 0.2) { if (!best || top > best.top) best = { top, box: b }; }
    }
  }
  return best;
}
function heightAbove() {
  const s = surfaceBelowInfo();
  if (!s) return null;
  return P.pos.y - R - s.top;
}
function findSupport() {
  let best = null;
  const feet = P.pos.y - R;
  for (const b of boxes) {
    if (b.rot || b.type === 'glass') continue;
    if (P.pos.x > b.cx - b.hx - 0.45 && P.pos.x < b.cx + b.hx + 0.45 && P.pos.z > b.cz - b.hz - 0.45 && P.pos.z < b.cz + b.hz + 0.45) {
      const top = b.cy + b.hy;
      if (top <= feet + 0.2 && top >= feet - 0.55) { if (!best || top > best.top) best = { top, box: b }; }
    }
  }
  return best;
}

function resolveBox(b) {
  let dx = P.pos.x - b.cx, dy = P.pos.y - b.cy, dz = P.pos.z - b.cz;
  let c = 1, s = 0;
  if (b.rot) { c = Math.cos(b.rot); s = Math.sin(b.rot); const lx = dx * c - dz * s, lz = dx * s + dz * c; dx = lx; dz = lz; }
  const ex = b.hx + R, ey = b.hy + R, ez = b.hz + R;
  if (Math.abs(dx) >= ex || Math.abs(dy) >= ey || Math.abs(dz) >= ez) return null;
  const px = ex - Math.abs(dx), py = ey - Math.abs(dy), pz = ez - Math.abs(dz);
  let nl = null, pen = 0;
  if (py <= px && py <= pz) { pen = py; nl = { x: 0, y: Math.sign(dy) || 1, z: 0 }; }
  else if (px <= pz) { pen = px; nl = { x: Math.sign(dx) || 1, y: 0, z: 0 }; }
  else { pen = pz; nl = { x: 0, y: 0, z: Math.sign(dz) || 1 }; }
  let nw = { x: nl.x, y: nl.y, z: nl.z };
  if (b.rot && nl.y === 0) {
    const wx = nl.x * c + nl.z * s, wz = -nl.x * s + nl.z * c;
    nw.x = wx; nw.z = wz;
  }
  P.pos.x += nw.x * pen; P.pos.y += nw.y * pen; P.pos.z += nw.z * pen;
  return { nx: nw.x, ny: nw.y, nz: nw.z, pen };
}
function overlapsBox(b) {
  let dx = P.pos.x - b.cx, dy = P.pos.y - b.cy, dz = P.pos.z - b.cz;
  if (b.rot) { const c = Math.cos(b.rot), s = Math.sin(b.rot); const lx = dx * c - dz * s, lz = dx * s + dz * c; dx = lx; dz = lz; }
  return Math.abs(dx) < b.hx + R && Math.abs(dy) < b.hy + R && Math.abs(dz) < b.hz + R;
}

function moveAndCollide(dt) {
  P.pos.x += P.vel.x * dt; P.pos.y += P.vel.y * dt; P.pos.z += P.vel.z * dt;
  for (let iter = 0; iter < 2; iter++) {
    let any = false;
    for (let bi = 0; bi < boxes.length; bi++) {
      const b = boxes[bi];
      if (b.type === 'glass') {
        if (b.broken) continue;
        if (!overlapsBox(b)) continue;
        const sp = P.vel.length();
        if (sp >= 3.5) { breakGlass(b); continue; }
      }
      const hit = resolveBox(b);
      if (!hit) continue;
      any = true;
      if (hit.ny > 0.6) {
        // landed on top
        if (!P.onGround && P.vel.y < -1.5) {
          const before = P.fuel;
          P.fuel = FUEL_MAX;
          if (before <= RED_TH + 1) { /* red didn't get used; landing just refills */ }
        }
        if (P.vel.y < 0) P.vel.y = 0;
        P.onGround = true; P.standingBox = b;
      } else if (hit.ny < -0.6) {
        if (P.vel.y > 0) P.vel.y = 0;
      } else {
        const vn = P.vel.x * hit.nx + P.vel.z * hit.nz;
        if (vn < 0) { P.vel.x -= vn * hit.nx; P.vel.z -= vn * hit.nz; }
        wallCoyote = WALL_COYOTE; wallNX = hit.nx; wallNZ = hit.nz;
        if (P.fuel <= RED_TH) redReady = Math.max(redReady, 1.6);
        P.fuel = FUEL_MAX;
      }
    }
    if (!any) break;
  }
}

function breakGlass(b) {
  b.broken = true;
  if (b.mesh) b.mesh.visible = false;
  glassBrokenCount++;
  spawnBurst(P.pos.x, P.pos.y, P.pos.z, 42, [0.62, 0.9, 1], 15, 16, 0.75, 1.6);
  spawnBurst(P.pos.x, P.pos.y, P.pos.z, 12, [1, 1, 1], 8, 10, 0.45, 2.0);
  sfx.glass(); hitstopT = HITSTOP; shake = Math.max(shake, 0.55); camGuideT = Math.max(camGuideT, 0.6);
  if (tutorialOn() && currentStep === 5) showBadge('GLASS BREAK!', 'cyan', '헬리패드로 돌진!');
  else showBadge('GLASS BREAK!', 'cyan', '유리 패널 돌파');
}

function doWallKick() {
  const red = isRed();
  const wm = TP.wall * (red ? TP.red : 1);
  const nx = wallNX, nz = wallNZ;
  const vn = P.vel.x * nx + P.vel.z * nz; // negative when moving into the wall
  const dir = facing();
  // reflect the horizontal velocity about the wall normal, then apply the multiplier
  let rx = P.vel.x - 2 * vn * nx, rz = P.vel.z - 2 * vn * nz;
  let vx = rx * wm + dir.x * 5;
  let vz = rz * wm + dir.z * 5;
  const hmax = red ? 38 : 25;
  const hs = Math.hypot(vx, vz);
  if (hs > hmax) { vx *= hmax / hs; vz *= hmax / hs; }
  P.vel.x = vx; P.vel.z = vz;
  P.vel.y = Math.min(red ? 15 : 12, Math.max(P.vel.y * 0.15, 0) + 7.5 * wm);
  P.fuel = FUEL_MAX; redReady = 0; P.onGround = false;
  wallKickCd = 0.32; wallCoyote = 0; jetEdge = false; jetBuffer = 0;
  P.snapBoostT = Math.max(P.snapBoostT, red ? 0.9 : 0.45);
  flameMode = red ? 'gold' : 'amber'; flameT = red ? 1.6 : 0.9;
  const cxp = P.pos.x - nx * (R * 0.8), czp = P.pos.z - nz * (R * 0.8);
  spawnBurst(cxp, P.pos.y, czp, red ? 30 : 22, red ? [1, 0.9, 0.55] : [1, 0.66, 0.26], 12, 2, 0.5, 0.9);
  spawnGhost(3, red ? 0xffe08a : 0xffb347);
  sfx.wallKick(red); hitstopT = HITSTOP; shake = Math.max(shake, red ? 0.62 : 0.42);
  camGuideT = Math.max(camGuideT, 0.95);
  const wmTxt = wm.toFixed(2).replace(/0$/, '');
  if (tutorialOn() && currentStep === 2) completeStep(2, red ? `레드존 월킥! ×${wmTxt}` : `월킥! +${wmTxt}×`, red ? 'gold' : 'amber', '벽 반대로 튕김 + 연료 풀충전');
  else showBadge(red ? `RED ZONE WALL KICK ×${wmTxt}` : `WALL KICK +${wmTxt}×`, red ? 'gold' : 'amber');
  releaseSlowIfStep(2);
}
function releaseSlowIfStep(k) { if (armed.step === k || tutorialOn() && currentStep === k) releaseSlow(); }

function doDiveCancel() {
  const red = isRed();
  const wm = TP.dive * (red ? TP.red : 1);
  const dir = facing();
  const hs0 = Math.hypot(P.vel.x, P.vel.z);
  let bx = dir.x, bz = dir.z;
  if (hs0 > 3) {
    const vx = P.vel.x / hs0, vz = P.vel.z / hs0;
    bx = vx * 0.35 + dir.x * 0.65; bz = vz * 0.35 + dir.z * 0.65;
    const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
  }
  const newHs = Math.min(42, Math.max(hs0 * wm, hs0 + 11 * wm));
  P.vel.x = bx * newHs; P.vel.z = bz * newHs;
  P.vel.y = Math.min(13, Math.max(6 * wm, 5));
  P.onGround = false; diveTimer = 0; diveCancelCd = 0.45; jetEdge = false; jetBuffer = 0;
  P.snapBoostT = 1.0;
  flameMode = red ? 'gold' : 'cyan'; flameT = red ? 1.6 : 1.0;
  spawnBurst(P.pos.x, P.pos.y - 0.7, P.pos.z, 26, red ? [1, 0.9, 0.55] : [0.45, 0.9, 1], 13, 2, 0.5, 1.0);
  spawnGhost(2, red ? 0xffe08a : 0x6fe3ff);
  sfx.diveCancel(red); hitstopT = HITSTOP; shake = Math.max(shake, red ? 0.68 : 0.45);
  camGuideT = Math.max(camGuideT, 0.85);
  const txt = wm.toFixed(2).replace(/0$/, '');
  if (tutorialOn() && currentStep === 3) completeStep(3, red ? `레드존 캔슬! ×${txt}` : `다이브 캔슬! ×${txt}`, red ? 'gold' : 'cyan', '전방 폭주 가속!');
  else showBadge(red ? `RED ZONE DIVE CANCEL ×${txt}` : `DIVE CANCEL! ×${txt}`, red ? 'gold' : 'cyan');
  releaseSlowIfStep(3);
}

function doRedIgnite() {
  const mult = TP.red;
  redCd = 1.2; redReady = 0; jetEdge = false; jetBuffer = 0;
  const dir = facing();
  P.vel.y = Math.min(11, Math.max(P.vel.y, 0) + 3.5 * mult + 1);
  P.vel.x += dir.x * 11 * mult; P.vel.z += dir.z * 11 * mult;
  const hs = Math.hypot(P.vel.x, P.vel.z);
  if (hs > 42) { P.vel.x *= 42 / hs; P.vel.z *= 42 / hs; }
  P.snapBoostT = 1.0;
  flameMode = 'gold'; flameT = 1.5;
  spawnBurst(P.pos.x, P.pos.y - 0.6, P.pos.z, 28, [1, 0.9, 0.55], 13, 2, 0.55, 1.1);
  spawnGhost(2, 0xffe08a);
  sfx.redIgnite(); hitstopT = HITSTOP; shake = Math.max(shake, 0.55);
  const txt = mult.toFixed(2).replace(/0$/, '');
  if (tutorialOn() && currentStep === 4) {
    P.fuel = FUEL_MAX;
    completeStep(4, `레드존 부스트 ×${txt}!`, 'gold', '화이트·골드 슈퍼 부스트!');
    releaseSlow();
  } else {
    P.fuel = Math.max(P.fuel, 30);
    showBadge(`RED ZONE ×${txt}!`, 'gold', '화이트·골드 슈퍼 부스트');
  }
}

function doSnapTurn() {
  P.yaw += PI;
  const keep = 1.08;
  const hs0 = Math.hypot(P.vel.x, P.vel.z);
  P.vel.x *= -keep; P.vel.z *= -keep;
  if (P.onGround && hs0 > 3) { P.onGround = false; P.vel.y = Math.max(P.vel.y, 4.5); } // running snap-turn vaults off the ground
  else P.vel.y = Math.max(P.vel.y, 3);
  snapCd = 0.3; turnEdge = false;
  P.snapBoostT = Math.max(P.snapBoostT, 0.6);
  spawnGhost(4, 0x6fe3ff);
  sfx.snap(); hitstopT = 0.03; shake = Math.max(shake, 0.24);
  camGuideT = Math.max(camGuideT, 0.85);
  if (tutorialOn() && currentStep === 5) {
    completeStep(5, '스냅 턴 180°!', 'cyan', '속도 유지 + 유리 패널을 깨고 헬리패드로!');
    releaseSlow();
  } else showBadge('SNAP TURN 180°', 'cyan', '속도 유지 ×1.08');
}

function guideTargetYaw() {
  let best = null, bd = 1e9;
  for (const r of rings) {
    if (r.passed) continue;
    const dz = r.z - P.pos.z;
    if (dz < -4 && dz > -140 && dz < bd) { bd = -dz; best = { x: r.x, z: r.z }; }
  }
  if (!best) {
    const pts = [{ x: 0, z: -42 }, { x: 0, z: -100 }, { x: 0, z: -132 }, { x: 0, z: -168 }, { x: 0, z: -270 }, { x: 0, z: HELI.z }];
    for (const p of pts) { if (p.z < P.pos.z - 10) { best = p; break; } }
  }
  if (best) return Math.atan2(best.x - P.pos.x, best.z - P.pos.z);
  return P.yaw;
}

function stepPhysics(dt) {
  wallKickCd = Math.max(0, wallKickCd - dt); snapCd = Math.max(0, snapCd - dt);
  diveCancelCd = Math.max(0, diveCancelCd - dt); redCd = Math.max(0, redCd - dt);
  redReady = Math.max(0, redReady - dt); stepFailCd = Math.max(0, stepFailCd - dt);
  P.snapBoostT = Math.max(0, P.snapBoostT - dt);
  if (!P.onGround) wallCoyote = Math.max(0, wallCoyote - dt);

  if (input.dive && !P.onGround) diveTimer = 0.34; else diveTimer = Math.max(0, diveTimer - dt);
  if (jetEdge) jetBuffer = JET_BUFFER; else jetBuffer = Math.max(0, jetBuffer - dt);

  const hs0 = Math.hypot(P.vel.x, P.vel.z);
  // steering
  const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  if (steer !== 0) {
    const rate = P.onGround ? 3.4 : 2.8;
    const dy = steer * rate * dt;
    P.yaw += dy;
    if (!P.onGround && hs0 > 1) {
      const c = Math.cos(dy * 0.45), s = Math.sin(dy * 0.45);
      const vx = P.vel.x, vz = P.vel.z;
      P.vel.x = vx * c + vz * s; P.vel.z = -vx * s + vz * c;
    }
  }
  // snap turn
  if (turnEdge && snapCd <= 0 && state === 'play') doSnapTurn();

  const ha = heightAbove();
  // tutorial bullet-time: if the player is already holding JET, the held press counts after the slow-mo has shown ~0.5s
  const heldFallback = tutorialOn() && armed.step === currentStep && slowT > 0 && slowT <= 0.72;
  // dive cancel (before wall-kick / jet / takeoff)
  const canDiveCancel = diveTimer > 0 && ha !== null && ha <= DIVE_SURF && diveCancelCd <= 0 && (jetEdge || jetBuffer > 0 || (input.jet && heldFallback)) && P.vel.y <= 5.5;
  if (canDiveCancel) {
    doDiveCancel();
  } else if (wallCoyote > 0 && wallKickCd <= 0 && (jetEdge || (input.jet && (armed.step !== 2 || slowT <= 0 || heldFallback)))) {
    doWallKick();
  } else if ((jetEdge || (input.jet && heldFallback)) && !P.onGround && isRed() && redCd <= 0 && wallCoyote <= 0) {
    doRedIgnite();
  }

  const dir = facing();
  if (P.onGround) {
    // --- ground movement ---
    const px = -dir.z, pz = dir.x;
    let vf = P.vel.x * dir.x + P.vel.z * dir.z;
    let vl = P.vel.x * px + P.vel.z * pz;
    let runTarget = input.fwd ? 13 : (input.back ? -4 : 0);
    // runway / plaza travelator: gentle auto-walk toward the marker / helipad (mobile has no run key)
    const lbl = P.standingBox ? P.standingBox.label : '';
    if ((lbl === 'runway' || lbl === 'plaza') && !freeRoam && !input.back && !input.left && !input.right && state === 'play') {
      runTarget = Math.max(runTarget, 11);
      if (!timerStarted && state === 'play') onAnyInput();
    }
    if (vf < runTarget) vf = Math.min(runTarget, vf + 28 * dt);
    else if (vf > runTarget) vf = Math.max(runTarget, vf - 26 * dt);
    vl *= Math.exp(-12 * dt);
    P.vel.x = dir.x * vf + px * vl; P.vel.z = dir.z * vf + pz * vl;
    P.vel.y = 0;
    if (input.jet && state === 'play') {
      P.vel.y = 4.5; P.onGround = false; P.fuel = Math.max(0, P.fuel - 2);
      P.vel.x += dir.x * 3.5; P.vel.z += dir.z * 3.5;
      flameT = Math.max(flameT, 0.25); flameMode = isRed() ? 'gold' : 'amber';
      wallCoyote = 0;
    }
  } else {
    P.vel.y -= TP.grav * dt;
    const jetting = input.jet && P.fuel > 0;
    if (jetting) {
      P.fuel = Math.max(0, P.fuel - DRAIN * dt);
      P.vel.y += TP.thrust * dt; if (P.vel.y > VY_UP_CAP) P.vel.y = VY_UP_CAP;
      const f = TP.thrust * 0.46;
      P.vel.x += dir.x * f * dt; P.vel.z += dir.z * f * dt;
    }
    if (input.dive) {
      P.vel.y -= 76 * dt; if (P.vel.y < -40) P.vel.y = -40;
      P.vel.x += dir.x * 6 * dt; P.vel.z += dir.z * 6 * dt;
    }
    // tutorial bullet-time: gentler fall while the dive-cancel slow-mo is active
    if (slowT > 0 && armed.step === 3 && P.vel.y < -5) P.vel.y = -5; // bullet-time float: ~1.5s real reaction window
    const drag = jetting ? 0.035 : (input.dive ? 0.02 : 0.13);
    const dg = Math.exp(-drag * dt); P.vel.x *= dg; P.vel.z *= dg;
    if (input.back) { const ab = Math.exp(-2.4 * dt); P.vel.x *= ab; P.vel.z *= ab; } // air brake
    const hmax = P.snapBoostT > 0 ? 38 : HMAX;
    const hs = Math.hypot(P.vel.x, P.vel.z);
    if (hs > hmax) { const k = hmax / hs; P.vel.x *= k; P.vel.z *= k; }
    if (P.vel.y < -42) P.vel.y = -42;
  }

  // integrate with substeps
  const spd = P.vel.length();
  const n = Math.min(4, Math.max(1, Math.ceil(spd * dt / 0.45)));
  const sdt = dt / n;
  for (let i = 0; i < n; i++) moveAndCollide(sdt);

  // ground support / leaving edge
  if (P.onGround) {
    const sup = findSupport();
    if (sup) {
      P.standingBox = sup.box;
      if (P.pos.y - R < sup.top) P.pos.y = sup.top + R;
    } else {
      P.onGround = false; P.standingBox = null;
    }
  }

  checkRings(dt);
  checkZones(dt);

  if (jetEdge) jetEdge = false;
  if (turnEdge) turnEdge = false;
  if (diveEdge) diveEdge = false;
}

function checkRings(dt) {
  for (const r of rings) {
    if (r.flash > 0) r.flash = Math.max(0, r.flash - dt * 2.4);
    const dz = P.pos.z - r.z, dx = P.pos.x - r.x, dy = P.pos.y - r.y;
    if (!r.passed) {
      if (Math.abs(dz) < 1.9 && dx * dx + dy * dy < r.r * r.r) onRingPass(r);
    } else if (P.pos.z > r.z + 7) r.passed = false;
  }
}
function onRingPass(r) {
  r.passed = true; r.flash = 1;
  ringsPassedCount++;
  const red = isRed();
  const mult = red ? TP.red : 1;
  redReady = 0;
  combo = (timer - lastRingT < 7) ? combo + 1 : 1;
  lastRingT = timer; maxCombo = Math.max(maxCombo, combo);
  P.fuel = FUEL_MAX;
  const dir = facing();
  const add = 7 * mult;
  let vx = P.vel.x + dir.x * add, vz = P.vel.z + dir.z * add - 2.0 * mult;
  let vy = P.vel.y + (red ? 3 : 1.5); if (vy > VY_UP_CAP) vy = VY_UP_CAP;
  const hs = Math.hypot(vx, vz), hmax = red ? 40 : 30;
  if (hs > hmax) { vx *= hmax / hs; vz *= hmax / hs; }
  P.vel.set(vx, vy, vz);
  P.snapBoostT = Math.max(P.snapBoostT, red ? 1.0 : 0.5);
  flameMode = red ? 'gold' : 'amber'; flameT = Math.max(flameT, red ? 1.4 : 0.7);
  spawnBurst(r.x, r.y, r.z, red ? 26 : 18, red ? [1, 0.9, 0.55] : [1, 0.72, 0.32], 10, 0, 0.5, 1.4);
  sfx.ring(combo, red); hitstopT = 0.04; shake = Math.max(shake, red ? 0.45 : 0.24);
  const txt = mult.toFixed(2).replace(/0$/, '');
  if (tutorialOn() && currentStep === 1 && r === ring0) {
    completeStep(1, red ? `링 통과! 레드존 ×${txt}` : '링 통과! 연료 풀', red ? 'gold' : 'amber', combo > 1 ? `콤보 ×${combo}` : '연료 100% 리필 + 속도 보너스');
    releaseSlow();
  } else if (tutorialOn() && currentStep === 4 && red) {
    completeStep(4, `레드존 부스트 ×${txt}!`, 'gold', '링 통과와 동시에 화이트·골드 슈퍼 부스트!');
    releaseSlow();
  } else {
    showBadge(red ? `RED ZONE RING ×${combo} · ×${txt}` : `BOOST RING ×${combo}`, red ? 'gold' : 'amber', combo > 1 ? `콤보 ×${combo}` : '연료 100% + 속도 보너스');
  }
}

function failStep(k) {
  if (stepFailCd > 0) return;
  stepFailCd = 0.65;
  respawnAt(STEP_START[k], 100);
  if (k === 5) resetGlass();
  showBadge(`다시! STEP ${k} · ${STEP_INFO[k].name}`, 'amber', STEP_INFO[k].retry);
  sfx.respawn();
  releaseSlow();
  jumpPulseT = 0.8;
}
function respawnAt(sp, fuel) {
  P.pos.set(sp.x, sp.top + R, sp.z); P.vel.set(0, 0, 0); P.yaw = PI; P.onGround = true; P.standingBox = null; P.fuel = fuel !== undefined ? fuel : FUEL_MAX;
  wallCoyote = 0; wallKickCd = 0; diveTimer = 0; jetBuffer = 0; redReady = 0; redCd = 0; diveCancelCd = 0; snapCd = 0;
  P.snapBoostT = 0; flameMode = 'amber'; flameT = 0; hitstopT = 0;
  redArmedAttempt = false; markerArmedAttempt = false;
  camYaw = P.yaw; snapCamera();
}
function respawnCheckpoint() {
  const cp = CP_POSES[clamp(lastCpIdx, 0, CP_POSES.length - 1)];
  respawnAt(cp, FUEL_MAX);
  showBadge('체크포인트 복귀', 'cyan', '타이머는 계속 진행 중');
  sfx.respawn();
  releaseSlow();
}

function checkZones(dt) {
  if (state !== 'play') return;
  if (P.onGround && P.standingBox) {
    const b = P.standingBox;
    // checkpoints
    if (b.label && CP_BY_LABEL[b.label] !== undefined) {
      const ci = CP_BY_LABEL[b.label];
      if (ci > lastCpIdx) { lastCpIdx = ci; sfx.checkpoint(); }
    }
    if (tutorialOn()) {
      const k = currentStep;
      if (k === 1 && b.label === 'p1') failStep(1);
      else if (k === 2 && b.label === 'p3') failStep(2);
      else if (k === 3 && b.label === 'p5') failStep(3);
      else if (k === 4 && b.label === 'plaza') failStep(4);
      else if (k === 5 && armed.step === 5 && !stepDone[5] && b.label === 'runway' && P.pos.z < Z_MARK - 1 && armed.time > 2.4 && slowT <= 0.02) failStep(5);
    }
  }
  // finish helipad (generous: stand on it, or skim low across the pad)
  // in tutorial it only counts after STEP 5 (스냅 턴) is cleared — otherwise crossing the pad on the way to the runway would end the run
  if (!(tutorialOn() && !stepDone[5])) {
    const dx = P.pos.x - HELI.x, dz = P.pos.z - HELI.z;
    const feet = P.pos.y - R;
    if (dx * dx + dz * dz < HELI.r * HELI.r && feet > HELI.top - 0.6 && feet < HELI.top + 1.8 && P.vel.y <= 5) { finishRun(); return; }
  }
  if (P.pos.y < KILL_Y) {
    if (tutorialOn() && !stepDone[currentStep]) failStep(currentStep);
    else respawnCheckpoint();
  }
}

/* ============================================================================
   TUTORIAL TRIGGERS (slow-mo situations)
   ========================================================================== */
function updateTutorialTriggers(dtReal) {
  if (state !== 'play' || guideOpen) return;
  armed.time += dtReal;
  if (!tutorialOn() || stepDone[currentStep]) return;
  const k = currentStep;
  const ha = heightAbove();
  if (k === 2) {
    if (wallCoyote > 0) armSlow(2);
  } else if (k === 3) {
    if (diveTimer > 0 && ha !== null && ha <= DIVE_SURF && P.vel.y < 0) armSlow(3);
  } else if (k === 4) {
    if (!P.onGround && P.pos.z < -191 && !redArmedAttempt) {
      redArmedAttempt = true;
      P.fuel = 20; // deterministic red zone (18~20%)
      redReady = 0;
      armSlow(4);
    }
  } else if (k === 5) {
    if (!markerArmedAttempt && P.pos.z < Z_MARK && Math.abs(P.pos.x) < 6.5 && P.pos.y < 34) {
      markerArmedAttempt = true;
      armSlow(5);
    }
  }
}

/* ============================================================================
   PARTICLES / GHOSTS / SPEED LINES
   ========================================================================== */
const MAXP = 560;
const pParts = new Array(MAXP);
const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3);
for (let i = 0; i < MAXP; i++) { pParts[i] = { life: 0 }; pPos[i * 3 + 1] = -999; }
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const pMat = new THREE.PointsMaterial({ size: 0.55, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, opacity: 1 });
const pPoints = new THREE.Points(pGeo, pMat);
pPoints.frustumCulled = false;
scene.add(pPoints);
let pCur = 0;
function emit(x, y, z, vx, vy, vz, life, r, g, b, grav, drag) {
  const p = pParts[pCur]; pCur = (pCur + 1) % MAXP;
  p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.max = life;
  p.r = r; p.g = g; p.b = b; p.grav = grav || 0; p.drag = drag || 0;
}
function spawnBurst(x, y, z, count, col, speed, grav, life, drag) {
  for (let i = 0; i < count; i++) {
    const th = Math.random() * PI * 2, ph = Math.acos(2 * Math.random() - 1);
    const sp = speed * (0.35 + Math.random() * 0.75);
    emit(x, y, z, Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp + speed * 0.25, Math.sin(ph) * Math.sin(th) * sp,
      (life || 0.5) * (0.6 + Math.random() * 0.6), col[0], col[1], col[2], grav === undefined ? 6 : grav, drag === undefined ? 0.6 : drag);
  }
}
function updateParticles(dt) {
  for (let i = 0; i < MAXP; i++) {
    const p = pParts[i];
    if (p.life <= 0) { pPos[i * 3 + 1] = -999; pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0; continue; }
    p.life -= dt;
    if (p.life <= 0) { p.life = 0; pPos[i * 3 + 1] = -999; pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0; continue; }
    p.vy -= p.grav * dt;
    const dg = Math.exp(-(p.drag || 0) * dt);
    p.vx *= dg; p.vy *= dg; p.vz *= dg;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const f = p.life / p.max;
    pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;
    pCol[i * 3] = p.r * f; pCol[i * 3 + 1] = p.g * f; pCol[i * 3 + 2] = p.b * f;
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;
}

/* ghost afterimages */
const ghostPool = [];
for (let i = 0; i < 10; i++) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.95, 4, 8), new THREE.MeshBasicMaterial({ color: 0x6fe3ff, transparent: true, opacity: 0, depthWrite: false }));
  m.visible = false; scene.add(m);
  ghostPool.push({ mesh: m, life: 0, max: 0.45, active: false });
}
let ghostCur = 0;
function spawnGhost(n, color) {
  const dir = facing();
  for (let i = 0; i < n; i++) {
    const g = ghostPool[ghostCur]; ghostCur = (ghostCur + 1) % ghostPool.length;
    const back = 0.6 + i * 1.15;
    g.mesh.position.set(P.pos.x - dir.x * back * 0.6 - P.vel.x * 0.015 * i, P.pos.y, P.pos.z - dir.z * back * 0.6 - P.vel.z * 0.015 * i);
    g.mesh.rotation.y = P.yaw;
    g.mesh.material.color.setHex(color || 0x6fe3ff);
    g.mesh.material.opacity = 0.34;
    g.mesh.visible = true;
    g.life = 0.45 + i * 0.05; g.max = g.life; g.active = true;
  }
}
function updateGhosts(dt) {
  for (const g of ghostPool) {
    if (!g.active) continue;
    g.life -= dt;
    if (g.life <= 0) { g.active = false; g.mesh.visible = false; continue; }
    g.mesh.material.opacity = 0.34 * (g.life / g.max);
  }
}

/* speed lines (camera-space) */
const speedLines = (() => {
  const N = 34;
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(N * 2 * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false; lines.renderOrder = 40;
  camera.add(lines);
  const data = [];
  for (let i = 0; i < N; i++) data.push({ a: Math.random() * PI * 2, r: 1.4 + Math.random() * 4.2, z: -4 - Math.random() * 28, len: 1 });
  return { geo, arr, mat, data, N, lines };
})();
function updateSpeedLines(dt, speed) {
  const f = clamp((speed - 16) / 26, 0, 1);
  speedLines.mat.opacity = f * 0.42;
  if (f <= 0.01) return;
  for (let i = 0; i < speedLines.N; i++) {
    const d = speedLines.data[i];
    d.z += (speed * 0.85) * dt + 2 * dt;
    if (d.z > -2.5) { d.z = -30 - Math.random() * 6; d.a = Math.random() * PI * 2; d.r = 1.4 + Math.random() * 4.2; }
    const x = Math.cos(d.a) * d.r, y = Math.sin(d.a) * d.r * 0.72;
    const len = 0.5 + speed * 0.035;
    const o = i * 6;
    speedLines.arr[o] = x; speedLines.arr[o + 1] = y; speedLines.arr[o + 2] = d.z;
    speedLines.arr[o + 3] = x; speedLines.arr[o + 4] = y; speedLines.arr[o + 5] = d.z - len;
  }
  speedLines.geo.attributes.position.needsUpdate = true;
}

/* ============================================================================
   PLAYER MODEL
   ========================================================================== */
const playerOuter = new THREE.Group();
const playerInner = new THREE.Group();
playerOuter.add(playerInner);
scene.add(playerOuter);
const flames = [];
let visorMat;
{
  const skin = new THREE.MeshLambertMaterial({ color: 0xf1c6a2 });
  const jacket = new THREE.MeshLambertMaterial({ color: 0x243149 });
  const pants = new THREE.MeshLambertMaterial({ color: 0x1a2334 });
  const amber = new THREE.MeshLambertMaterial({ color: 0xffb347 });
  const white = new THREE.MeshLambertMaterial({ color: 0xe8eefc });
  const hairM = new THREE.MeshLambertMaterial({ color: 0x121826 });
  const packM = new THREE.MeshLambertMaterial({ color: 0x3b4c66 });
  const darkM = new THREE.MeshLambertMaterial({ color: 0x121925 });

  const add = (geo, mat, x, y, z, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rz) m.rotation.z = rz; playerInner.add(m); return m; };
  // legs + big sneakers
  add(new THREE.CapsuleGeometry(0.13, 0.44, 4, 10), pants, -0.17, -0.44, 0);
  add(new THREE.CapsuleGeometry(0.13, 0.44, 4, 10), pants, 0.17, -0.44, 0);
  add(new THREE.BoxGeometry(0.27, 0.16, 0.44), amber, -0.17, -0.71, 0.07);
  add(new THREE.BoxGeometry(0.27, 0.16, 0.44), amber, 0.17, -0.71, 0.07);
  add(new THREE.BoxGeometry(0.29, 0.05, 0.46), white, -0.17, -0.795, 0.07);
  add(new THREE.BoxGeometry(0.29, 0.05, 0.46), white, 0.17, -0.795, 0.07);
  // torso
  add(new THREE.CapsuleGeometry(0.30, 0.40, 4, 12), jacket, 0, 0.16, 0);
  add(new THREE.BoxGeometry(0.50, 0.13, 0.08), amber, 0, 0.24, 0.28);
  // hood ring
  const hood = add(new THREE.TorusGeometry(0.24, 0.10, 8, 16), jacket, 0, 0.56, -0.04);
  hood.rotation.x = PI / 2;
  // arms
  add(new THREE.CapsuleGeometry(0.10, 0.34, 4, 8), jacket, -0.42, 0.20, 0.02, 0.28);
  add(new THREE.CapsuleGeometry(0.10, 0.34, 4, 8), jacket, 0.42, 0.20, 0.02, -0.28);
  add(new THREE.SphereGeometry(0.11, 10, 8), skin, -0.49, -0.06, 0.04);
  add(new THREE.SphereGeometry(0.11, 10, 8), skin, 0.49, -0.06, 0.04);
  // head
  add(new THREE.SphereGeometry(0.30, 18, 14), skin, 0, 0.86, 0);
  const hair = add(new THREE.SphereGeometry(0.315, 16, 12), hairM, 0, 0.95, -0.05);
  hair.scale.set(1, 0.78, 1.02);
  visorMat = new THREE.MeshBasicMaterial({ color: 0x8ef0ff });
  add(new THREE.BoxGeometry(0.46, 0.15, 0.12), visorMat, 0, 0.87, 0.24);
  add(new THREE.BoxGeometry(0.56, 0.09, 0.14), hairM, 0, 0.965, 0.21);
  // jetpack
  add(new THREE.BoxGeometry(0.58, 0.66, 0.26), packM, 0, 0.20, -0.37);
  add(new THREE.BoxGeometry(0.62, 0.09, 0.28), amber, 0, 0.38, -0.37);
  add(new THREE.BoxGeometry(0.16, 0.26, 0.2), packM, 0, 0.62, -0.38);
  add(new THREE.CylinderGeometry(0.14, 0.17, 0.30, 10), darkM, -0.21, -0.26, -0.40);
  add(new THREE.CylinderGeometry(0.14, 0.17, 0.30, 10), darkM, 0.21, -0.26, -0.40);
  // flames (pivot groups at nozzle exits)
  for (const sx of [-0.21, 0.21]) {
    const fg = new THREE.Group();
    fg.position.set(sx, -0.44, -0.40);
    const fm = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.0, 8), fm);
    cone.rotation.x = PI; // base up at nozzle, apex down
    cone.position.y = -0.5;
    fg.add(cone);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    core.rotation.x = PI; core.position.y = -0.3; fg.add(core);
    playerInner.add(fg);
    flames.push(fg);
  }
  // soft key light that travels with the runner so the character reads against the night city
  const key = new THREE.PointLight(0xffe0b8, 22, 13, 2);
  key.position.set(0, 2.2, 2.6);
  playerOuter.add(key);
}
/* landing shadow ring */
const shadowMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
const shadowRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.82, 32), shadowMat);
shadowRing.rotation.x = -PI / 2;
shadowRing.renderOrder = 3;
scene.add(shadowRing);

/* best ghost runner */
const bestGhost = new THREE.Group();
{
  const gm = new THREE.MeshBasicMaterial({ color: 0x6fe3ff, transparent: true, opacity: 0.30, depthWrite: false });
  const gm2 = new THREE.MeshBasicMaterial({ color: 0xa8ecff, transparent: true, opacity: 0.22, depthWrite: false });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.9, 4, 10), gm); body.position.y = 0.05; bestGhost.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), gm); head.position.y = 0.85; bestGhost.add(head);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.24), gm2); pack.position.set(0, 0.2, -0.36); bestGhost.add(pack);
}
bestGhost.visible = false;
scene.add(bestGhost);

/* ============================================================================
   AUDIO (Web Audio synthesis)
   ========================================================================== */
class Sfx {
  constructor(){ this.ctx = null; this.ready = false; this.muted = false; this.master = null; this.jetG = null; this.jetF = null; this.windG = null; this.windF = null; }
  init(){
    if (this.ctx) { if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} } return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = new AC(); this.ctx = ctx;
      const master = ctx.createGain(); master.gain.value = this.muted ? 0 : 0.75; master.connect(ctx.destination); this.master = master;
      const len = ctx.sampleRate * 2; const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      const mkLoop = (type, freq, q, target) => {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(f); f.connect(g); g.connect(master); src.start();
        if (target === 'jet') { this.jetG = g; this.jetF = f; } else { this.windG = g; this.windF = f; }
      };
      mkLoop('bandpass', 420, 0.55, 'jet');
      mkLoop('bandpass', 1300, 0.4, 'wind');
      this.ready = true;
    } catch (e) {}
  }
  setMuted(m){ this.muted = m; if (this.master && this.ctx) { try { this.master.gain.setTargetAtTime(m ? 0 : 0.75, this.ctx.currentTime, 0.03); } catch (e) {} } }
  update(jet, dive, speed){
    if (!this.ready || !this.ctx) return;
    const t = this.ctx.currentTime;
    try {
      this.jetG.gain.setTargetAtTime(jet ? 0.32 : 0, t, 0.05);
      this.jetF.frequency.setTargetAtTime(jet ? (dive ? 260 : 400) : 300, t, 0.08);
      const w = clamp((speed - 14) / 30, 0, 1);
      this.windG.gain.setTargetAtTime(w * 0.15, t, 0.12);
      this.windF.frequency.setTargetAtTime(900 + w * 1600, t, 0.12);
    } catch (e) {}
  }
  burst(dur, freq, q, gain, type, when){
    if (!this.ready || this.muted) return null;
    try {
      const ctx = this.ctx, t = ctx.currentTime + (when || 0);
      const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.03);
      return { f, g, t, ctx };
    } catch (e) { return null; }
  }
  tone(f0, f1, dur, type, gain, when, curve){
    if (!this.ready || this.muted) return;
    try {
      const ctx = this.ctx, t = ctx.currentTime + (when || 0);
      const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(Math.max(20, f0), t);
      if (f1 && f1 !== f0) { if (curve === 'lin') o.frequency.linearRampToValueAtTime(Math.max(20, f1), t + dur); else o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); }
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.04);
    } catch (e) {}
  }
  wallKick(red){
    this.burst(0.09, 1900, 0.9, 0.5); this.tone(240, 90, 0.14, 'square', 0.2); this.tone(120, 60, 0.18, 'sine', 0.3);
    if (red) { this.tone(74, 38, 0.4, 'sawtooth', 0.38); this.burst(0.35, 520, 0.5, 0.4, 'lowpass'); this.tone(1320, 1760, 0.22, 'triangle', 0.15, 0.03, 'lin'); }
  }
  diveCancel(red){
    this.tone(150, 42, 0.36, 'sine', 0.5); this.burst(0.3, 700, 0.4, 0.34, 'lowpass'); this.tone(520, 1040, 0.16, 'triangle', 0.12, 0.02, 'lin');
    if (red) { this.tone(82, 40, 0.45, 'sawtooth', 0.35); this.tone(1568, 2093, 0.25, 'triangle', 0.15, 0.05, 'lin'); }
  }
  redIgnite(){
    this.tone(92, 42, 0.45, 'sawtooth', 0.4); this.burst(0.4, 520, 0.5, 0.42, 'lowpass');
    this.tone(1175, 1760, 0.25, 'triangle', 0.17, 0.02, 'lin'); this.tone(1760, 2349, 0.3, 'triangle', 0.13, 0.1, 'lin');
  }
  ring(combo, red){
    const base = 740 * Math.pow(1.06, Math.min(combo - 1, 7)); const m = red ? 1.5 : 1;
    this.tone(base * m, base * m, 0.16, 'sine', 0.22); this.tone(base * m * 1.5, base * m * 1.5, 0.22, 'triangle', 0.17, 0.07);
    if (red) { this.tone(base * m * 2, base * m * 2, 0.3, 'sine', 0.18, 0.14); this.burst(0.3, 900, 0.5, 0.24); }
  }
  glass(){
    this.burst(0.32, 3200, 0.6, 0.5, 'highpass'); this.burst(0.2, 1500, 0.8, 0.34);
    for (let i = 0; i < 5; i++) this.tone(2200 + Math.random() * 2400, 1800, 0.12 + Math.random() * 0.1, 'triangle', 0.09, i * 0.025);
  }
  snap(){ const b = this.burst(0.26, 2400, 1.2, 0.28); if (b) { try { b.f.frequency.exponentialRampToValueAtTime(500, b.t + 0.24); } catch (e) {} } this.tone(300, 620, 0.18, 'triangle', 0.13, 0, 'lin'); }
  slow(on){ if (on) { this.tone(540, 150, 0.34, 'sine', 0.17); } else { this.tone(150, 540, 0.16, 'sine', 0.14); } }
  checkpoint(){ this.tone(660, 660, 0.12, 'triangle', 0.16); this.tone(990, 990, 0.18, 'triangle', 0.14, 0.08); }
  respawn(){ this.tone(320, 180, 0.16, 'sine', 0.16); }
  stepDone(){ [784, 988, 1319].forEach((f, i) => this.tone(f, f, 0.2, 'triangle', 0.17, i * 0.06)); }
  finish(){ [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { this.tone(f, f, 0.3, 'triangle', 0.2, i * 0.09); this.tone(f * 2, f * 2, 0.22, 'sine', 0.07, i * 0.09); }); this.burst(0.6, 1200, 0.4, 0.18, 'bandpass', 0.1); }
}
const sfx = new Sfx();

/* ============================================================================
   HUD / OVERLAYS
   ========================================================================== */
let badgeTO = null;
let lastStepBadgeT = -9999;
function showBadge(main, tone, sub, force){
  if (!force && performance.now() - lastStepBadgeT < 700) return;
  el.badgeMain.textContent = main || '';
  el.badgeSub.textContent = sub || '';
  el.badge.className = 'show tone-' + (tone || 'amber');
  clearTimeout(badgeTO);
  badgeTO = setTimeout(() => { el.badge.classList.remove('show'); }, 1150);
}
function fmtTime(t){
  if (t === null || t === undefined) return '--:--.--';
  const m = Math.floor(t / 60), s = Math.floor(t % 60), cs = Math.floor((t * 100) % 100);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
}
function showOverlay(o){ o.classList.add('open'); }
function hideOverlay(o){ o.classList.remove('open'); }

let lastHintKey = '', hintHideT = 0;
function setHint(pair){
  if (!pair) { if (el.hint.classList.contains('show')) { hintHideT += 0.05; if (hintHideT > 0.35) { el.hint.classList.remove('show'); lastHintKey = ''; } } return; }
  hintHideT = 0;
  const key = pair[0] + '|' + pair[1];
  if (key !== lastHintKey) { el.hint.textContent = pair[0]; el.hint.dataset.tone = pair[1] || 'amber'; el.hint.classList.add('show'); lastHintKey = key; }
  else if (!el.hint.classList.contains('show')) el.hint.classList.add('show');
}

function updateCalloutsAndHint(){
  let calls = { jet: null, dive: null, turn: null };
  let hint = null;
  if (state === 'play' && !guideOpen) {
    const ha = heightAbove();
    const tut = tutorialOn();
    if (tut) {
      const k = currentStep;
      if (k === 1) {
        if (P.onGround) calls.jet = { text: '눌러! · 이륙', cls: 'amber' };
        else if (!ring0.passed && P.pos.z > -40) calls.jet = { text: '이륙! · 링으로', cls: 'amber' };
        if (P.onGround) hint = ['JET를 길게 눌러 이륙 → 앞의 앰버 링을 통과!', 'amber'];
        else if (!ring0.passed) hint = ['링 통과 → 연료 풀 + 속도 보너스!', 'amber'];
        else hint = ['좋아! 착지하면 다음 스테이지!', 'green'];
      } else if (k === 2) {
        if (wallCoyote > 0) calls.jet = { text: '지금! · 월킥', cls: 'amber' };
        if (wallCoyote > 0) hint = ['지금 JET! → 월킥 부스트 +' + TP.wall.toFixed(2).replace(/0$/, '') + '×', 'gold'];
        else if (P.onGround) hint = ['앞의 큰 벽에 닿자마자 JET! → 월킥으로 튕겨 나가기', 'amber'];
        else hint = ['벽에 붙는 순간 JET → 월킥! (0.25초 안이면 OK)', 'amber'];
      } else if (k === 3) {
        if (diveTimer > 0 && ha !== null && ha <= DIVE_SURF) calls.jet = { text: '지금! · 캔슬', cls: 'gold' };
        else if (!P.onGround && ha !== null && ha > 6 && diveTimer <= 0) calls.dive = { text: '눌러봐! · 다이브', cls: 'cyan' };
        else if (P.onGround && P.standingBox && P.standingBox.label === 'p4') calls.jet = { text: '눌러! · 출발', cls: 'amber' };
        if (diveTimer > 0 && ha !== null && ha <= DIVE_SURF) hint = ['지금 JET! → 다이브 캔슬 폭주!', 'gold'];
        else if (!P.onGround && ha !== null && ha > DIVE_SURF) hint = diveTimer > 0 ? ['바닥 4.5m 전에 JET!', 'cyan'] : ['DIVE(Shift)를 눌러 급강하! → 바닥 직전 JET!', 'cyan'];
        else if (P.onGround) hint = ['발사대 앞에서 JET로 뛰어내리기 → DIVE!', 'amber'];
        else hint = ['바닥 직전 JET! → 다이브 캔슬!', 'cyan'];
      } else if (k === 4) {
        if (isRed()) calls.jet = { text: '지금! · 레드존', cls: 'red' };
        if (isRed()) hint = ['지금 JET! → 레드존 슈퍼 부스트!', 'red'];
        else if (P.onGround) hint = ['긴 점프! 연료가 25% 이하가 되면 JET 재점화!', 'amber'];
        else hint = ['긴 점프! 곧 레드존 진입 — JET를 다시 톡!', 'amber'];
      } else if (k === 5) {
        const atGate = armed.step === 5 || (P.pos.z < -298 && P.pos.z > -331 && Math.abs(P.pos.x) < 6.5 && P.pos.y < 34);
        if (atGate && !stepDone[5]) calls.turn = { text: '지금! · 180° 턴', cls: 'gold' };
        if (armed.step === 5 && !stepDone[5]) hint = ['지금 TURN! → 180° 급선회 → 유리↓ 헬리패드!', 'gold'];
        else if (stepDone[5]) hint = ['유리 패널 돌파 → 헬리패드에 착륙 골인!', 'cyan'];
        else if (P.onGround) hint = ['직선 활주로 끝 마커까지! 지나자마자 TURN 180°', 'amber'];
        else hint = ['활주로 끝 마커까지 직진 → TURN 180°!', 'amber'];
      }
    } else {
      if (isRed() && !P.onGround) { calls.jet = { text: '지금! · 레드존', cls: 'red' }; hint = ['RED ZONE! JET 재점화 / 링 통과 → 슈퍼 부스트!', 'red']; }
      else if (diveTimer > 0 && ha !== null && ha <= DIVE_SURF) { calls.jet = { text: '지금! · 캔슬', cls: 'gold' }; hint = ['지금 JET! → 다이브 캔슬!', 'gold']; }
      else if (wallCoyote > 0) { calls.jet = { text: '지금! · 월킥', cls: 'amber' }; hint = ['지금 JET! → 월킥!', 'gold']; }
      else if (!P.onGround && ha !== null && ha > 7 && diveTimer <= 0 && P.vel.y < 2) { calls.dive = { text: '눌러봐! · 다이브', cls: 'cyan' }; hint = ['DIVE 후 착지 직전 JET → 캔슬 가속', 'cyan']; }
      if (!hint) {
        if (allDone() && P.pos.z < -248 && P.pos.z > -300 && Math.abs(P.pos.x) < 7 && P.pos.y < 34) {
          hint = glassBrokenNow() ? ['헬리패드에 착륙 → 골인!', 'gold'] : ['활주로 끝 마커에서 TURN 180° → 유리 패널 돌파 → 헬리패드!', 'cyan'];
        }
        if (!hint && allDone() && P.pos.z > -232 && P.pos.z < -224 && Math.abs(P.pos.x) < 8) hint = ['앞의 헬리패드에 착륙하면 골인!', 'gold'];
        if (!hint) {
          let nr = null, bd = 1e9;
          for (const r of rings) { if (r.passed) continue; const dz = r.z - P.pos.z; if (dz < -2 && dz > -30 && -dz < bd) { bd = -dz; nr = r; } }
          if (nr) hint = [nr.label === 'ring4' ? '링 통과 → 연료 풀! (RED 상태면 슈퍼!)' : '링 통과 → 연료 풀 + 속도 보너스!', 'amber'];
          else if (!glassBrokenNow() && P.pos.z < -272 && P.pos.z > -310 && P.pos.y < 32) hint = ['돌진해서 유리 깨기! → 헬리패드 골인!', 'cyan'];
          else if (P.onGround && !timerStarted) hint = ['JET를 눌러 출발!', 'amber'];
        }
      }
    }
  }
  applyCall(el.btnJet, el.jetCall, calls.jet, isDesktop ? 'Space!' : '');
  applyCall(el.btnDive, el.diveCall, calls.dive, isDesktop ? 'Shift!' : '');
  applyCall(el.btnTurn, el.turnCall, calls.turn, isDesktop ? 'E!' : '');
  setHint(hint);
}
function glassBrokenNow(){ return boxes.some(b => b.type === 'glass' && b.broken); }
function applyCall(btn, call, info, pcKey){
  if (info) {
    btn.classList.remove('pulse-amber', 'pulse-cyan', 'pulse-gold', 'pulse-red');
    btn.classList.add('pulse-' + info.cls);
    call.textContent = info.text + (pcKey && isDesktop ? ' · ' + pcKey : '');
    call.className = 'call show ' + info.cls;
  } else {
    btn.classList.remove('pulse-amber', 'pulse-cyan', 'pulse-gold', 'pulse-red');
    call.classList.remove('show');
  }
}

function updateStepUI(){
  const all = allDone();
  if (all || freeRoam) {
    el.stepChip.classList.toggle('master', all);
    el.stepNum.textContent = all ? 'MASTER 5/5' : '자유 주행';
    el.stepName.textContent = all ? '스피드런' : '연습 자유';
  } else {
    el.stepChip.classList.remove('master');
    el.stepNum.textContent = 'STEP ' + currentStep + '/5';
    el.stepName.textContent = STEP_INFO[currentStep].name;
  }
  el.btnFree.classList.toggle('on', freeRoam);
  el.btnFree.textContent = freeRoam ? '자유 주행 ON' : '자유 주행';
  el.jumps.querySelectorAll('.jump').forEach(b => {
    const k = +b.dataset.step;
    b.classList.toggle('done', stepDone[k]);
    b.classList.toggle('cur', !freeRoam && !all && currentStep === k);
  });
  const n = [1, 2, 3, 4, 5].filter(k => stepDone[k]).length;
  el.guideChk.textContent = '완료 ' + n + '/5  ' + [1, 2, 3, 4, 5].map(k => (stepDone[k] ? '✓' : '·')).join(' ');
}
function updateGhostTag(){
  const on = (allDone() || freeRoam) && !!bestData && state === 'play';
  el.ghostTag.classList.toggle('on', on);
}

/* ---------- state transitions ---------- */
function startGame(){
  sfx.init();
  hideOverlay(el.start);
  resetRun(1, true);
}
function firstUnfinished(){
  for (let i = 1; i <= 5; i++) if (!stepDone[i]) return i;
  return 1;
}
function resetRun(toStep, silent){
  let k = toStep;
  if (!k) k = tutorialOn() ? currentStep : 1;
  if (k === 1) { if (tutorialOn()) currentStep = firstUnfinished(); else currentStep = 1; }
  else currentStep = k;
  state = 'play'; timer = 0; timerStarted = false; if (k === 1) assisted = false;
  recSamples = []; recAcc = 0; maxCombo = 0; ringsPassedCount = 0; glassBrokenCount = 0; ghostIdx = 0;
  lastCpIdx = 0;
  clearTransient();
  respawnAt(STEP_START[k], FUEL_MAX);
  hideOverlay(el.finish); hideOverlay(el.start);
  updateStepUI(); updateGhostTag();
  if (!silent) {
    if (k === 1 && (allDone() || freeRoam)) showBadge('READY', 'amber', 'JET를 누르면 출발!');
    else if (k === 1) { const cu = currentStep; showBadge('RESET · STEP ' + cu + '/5 · ' + STEP_INFO[cu].name, 'amber', 'JET를 누르면 시작'); }
    else showBadge('STEP ' + k + '/5 · ' + STEP_INFO[k].name, 'amber', 'JET를 누르면 시작');
  }
}
function doReset(){
  if (state === 'title') { startGame(); return; }
  if (state === 'finish') { resetRun(1); return; }
  resetRun(tutorialOn() ? currentStep : 1);
}
function jumpToStep(k){
  k = clamp(k | 0, 1, 5);
  sfx.init();
  stepDone[k] = false;
  currentStep = k; freeRoam = false; masterShown = false;
  hideOverlay(el.finish); hideOverlay(el.start);
  resetRun(k, true);
  assisted = true;
  updateStepUI();
  showBadge('STEP ' + k + '/5 · ' + STEP_INFO[k].name, 'amber', '전용 구간으로 이동 · JET를 누르면 시작');
  jumpPulseT = 1.0; stepFailCd = 0.5;
  sfx.checkpoint();
}
function toggleFree(){
  freeRoam = !freeRoam;
  if (freeRoam) { releaseSlow(); slowT = 0; document.body.classList.remove('slow'); showBadge('자유 주행', 'cyan', '슬로모션 OFF · 고스트 러너 스피드런'); }
  else { showBadge(tutorialOn() ? 'STEP ' + currentStep + '/5' : '5/5 마스터', 'amber', tutorialOn() ? STEP_INFO[currentStep].name : '스피드런'); }
  updateStepUI(); updateGhostTag();
}
function resetStepProgress(){
  for (let k = 1; k <= 5; k++) stepDone[k] = false;
  currentStep = 1; freeRoam = false; masterShown = false;
  resetRun(1, true);
  showBadge('단계 진행 초기화', 'amber', 'STEP 1/5 · 링 통과부터');
}
function onAnyInput(){
  if (state === 'play' && !timerStarted) {
    timerStarted = true; timer = 0;
    recSamples = [[0, +P.pos.x.toFixed(2), +P.pos.y.toFixed(2), +P.pos.z.toFixed(2), +P.yaw.toFixed(3)]];
    recAcc = 0; ghostIdx = 0;
  }
}

function finishRun(){
  if (state !== 'play') return;
  state = 'finish';
  const all = allDone();
  let newBest = false;
  if (!assisted && timer > 1 && (!bestData || timer < bestData.time)) {
    newBest = true;
    bestData = { time: timer, samples: recSamples.slice(), steps: Object.assign({}, stepDone) };
    try { localStorage.setItem(BEST_KEY, JSON.stringify(bestData)); } catch (e) {}
    ghostIdx = 0;
  }
  releaseSlow(); slowT = 0; document.body.classList.remove('slow');
  sfx.finish(); shake = Math.max(shake, 0.45);
  spawnBurst(P.pos.x, P.pos.y, P.pos.z, 44, [1, 0.9, 0.55], 12, 4, 0.8, 0.8);
  el.finTime.textContent = fmtTime(timer);
  el.finMsg.textContent = assisted ? '연습 완주 (기록 제외)' : (newBest ? 'NEW BEST!' : (all ? '5/5 마스터 완주!' : '완주!'));
  el.finBest.textContent = bestData ? ('BEST ' + fmtTime(bestData.time) + (newBest ? '' : (timer > bestData.time ? '  (+' + (timer - bestData.time).toFixed(2) + 's)' : ''))) : 'BEST --:--.--';
  el.finSteps.innerHTML = [1, 2, 3, 4, 5].map(k => '<span class="fchip ' + (stepDone[k] ? 'done' : '') + '">' + (stepDone[k] ? '✓ ' : '') + k + ' ' + STEP_INFO[k].name + '</span>').join('');
  setTimeout(() => { if (state === 'finish') showOverlay(el.finish); }, 600);
  updateStepUI(); updateGhostTag();
}

/* ---------- guide / tune / mute ---------- */
function toggleGuide(force){
  guideOpen = force === undefined ? !guideOpen : !!force;
  el.guide.classList.toggle('open', guideOpen);
  el.btnGuide.classList.toggle('on', guideOpen);
  clearAllInput();
  updateStepUI();
}
function toggleTune(force){
  tuneOpen = force === undefined ? !tuneOpen : !!force;
  el.tune.classList.toggle('open', tuneOpen);
  el.btnTune.classList.toggle('on', tuneOpen);
}
let muted = false;
function toggleMute(){
  muted = !muted;
  sfx.setMuted(muted);
  el.btnMute.textContent = muted ? '✕' : '♪';
  el.btnMute.classList.toggle('on', muted);
  try { localStorage.setItem('jjam_jetpack_mute', muted ? '1' : '0'); } catch (e) {}
}
try { if (localStorage.getItem('jjam_jetpack_mute') === '1') { muted = true; el.btnMute.textContent = '✕'; el.btnMute.classList.add('on'); } } catch (e) {}

/* tuning UI */
const TUNE_ROWS = [['grav', 'tGrav', 'oGrav', 'm/s²', 0], ['thrust', 'tThrust', 'oThrust', 'm/s²', 0], ['wall', 'tWall', 'oWall', '×', 2], ['dive', 'tDive', 'oDive', '×', 2], ['red', 'tRed', 'oRed', '×', 2]];
function syncTuneUI(){
  for (const [k, sid, oid, unit, dec] of TUNE_ROWS) {
    const s = el[sid], o = el[oid];
    if (s) s.value = TP[k];
    if (o) o.textContent = (dec ? Number(TP[k]).toFixed(dec) : Math.round(TP[k])) + unit;
  }
}
function saveTune(){ try { localStorage.setItem(TUNE_KEY, JSON.stringify(TP)); } catch (e) {} }
function tuneMsg(t){ el.tuneMsg.textContent = t; clearTimeout(el.tuneMsg._t); el.tuneMsg._t = setTimeout(() => { el.tuneMsg.textContent = ''; }, 1800); }
for (const [k, sid] of TUNE_ROWS) {
  const s = el[sid];
  if (!s) continue;
  s.addEventListener('input', () => {
    const v = parseFloat(s.value);
    if (isFinite(v)) { TP[k] = clamp(v, TUNE_LIM[k][0], TUNE_LIM[k][1]); saveTune(); syncTuneUI(); }
  });
}
if (el.btnTuneReset) el.btnTuneReset.addEventListener('click', () => { TP = Object.assign({}, TUNE_DEF); saveTune(); syncTuneUI(); tuneMsg('기본값으로 복원됨'); });
if (el.btnTuneCopy) el.btnTuneCopy.addEventListener('click', () => {
  const txt = 'JJ:AM 제트팩 튜닝 — 중력 ' + Math.round(TP.grav) + ' / 추진력 ' + Math.round(TP.thrust) + ' / 월킥 반동 ' + TP.wall.toFixed(2) + '× / 다이브 반동 ' + TP.dive.toFixed(2) + '× / 레드존 배율 ' + TP.red.toFixed(2) + '×';
  const done = () => tuneMsg('복사됨! 채팅에 붙여넣어 주세요');
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt, done));
    else fallbackCopy(txt, done);
  } catch (e) { fallbackCopy(txt, done); }
});
function fallbackCopy(txt, done){
  try {
    const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.focus(); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done();
  } catch (e) { tuneMsg('복사 실패: ' + txt); }
}
syncTuneUI();

/* ---------- input ---------- */
function setBtn(id, on){ const b = el[id]; if (b) b.classList.toggle('down', !!on); }
function clearAllInput(){
  input.jet = input.dive = input.left = input.right = input.fwd = input.back = false;
  for (const id of ['btnJet', 'btnDive', 'btnLeft', 'btnRight', 'btnTurn']) setBtn(id, false);
}
const KEYMAP = { Space: 'jet', ShiftLeft: 'dive', ShiftRight: 'dive', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back' };
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape') { if (guideOpen) toggleGuide(false); else if (tuneOpen) toggleTune(false); return; }
  if (state === 'title') { if (e.code === 'Space' || e.code === 'Enter') { if (guideOpen) toggleGuide(false); else startGame(); } return; }
  if (e.code === 'KeyR') { doReset(); return; }
  if (e.code === 'KeyH') { toggleGuide(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (guideOpen) return;
  if (state === 'finish') { if (e.code === 'Space' || e.code === 'Enter') { if (!el.finish.classList.contains('open')) return; resetRun(1); } return; }
  if (e.code === 'KeyE' || e.code === 'KeyQ') { sfx.init(); onAnyInput(); turnEdge = true; setBtn('btnTurn', true); setTimeout(() => setBtn('btnTurn', false), 110); return; }
  const k = KEYMAP[e.code]; if (!k) return;
  sfx.init(); onAnyInput();
  if (k === 'jet') { if (!input.jet) jetEdge = true; setBtn('btnJet', true); }
  if (k === 'dive') { if (!input.dive) diveEdge = true; setBtn('btnDive', true); }
  if (k === 'left') setBtn('btnLeft', true);
  if (k === 'right') setBtn('btnRight', true);
  input[k] = true;
});
window.addEventListener('keyup', (e) => {
  const k = KEYMAP[e.code]; if (!k) return;
  input[k] = false;
  if (k === 'jet') setBtn('btnJet', false);
  if (k === 'dive') setBtn('btnDive', false);
  if (k === 'left') setBtn('btnLeft', false);
  if (k === 'right') setBtn('btnRight', false);
});
window.addEventListener('blur', clearAllInput);

function bindHold(id, key){
  const b = el[id];
  const down = (e) => {
    e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch (_) {}
    sfx.init(); onAnyInput();
    b.classList.add('down');
    if (key === 'turn') {
      turnEdge = true;
      setTimeout(() => { if (!b._held) b.classList.remove('down'); }, 130);
    } else {
      if (key === 'jet' && !input.jet) jetEdge = true;
      if (key === 'dive' && !input.dive) diveEdge = true;
      input[key] = true; b._held = true;
    }
  };
  const up = (e) => {
    b.classList.remove('down');
    if (key !== 'turn') { input[key] = false; b._held = false; }
  };
  b.addEventListener('pointerdown', down);
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('lostpointercapture', up);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
bindHold('btnLeft', 'left'); bindHold('btnRight', 'right'); bindHold('btnJet', 'jet'); bindHold('btnDive', 'dive'); bindHold('btnTurn', 'turn');

el.btnStart.addEventListener('click', startGame);
el.btnAgain.addEventListener('click', () => resetRun(1));
el.btnReset.addEventListener('click', doReset);
el.btnGuide.addEventListener('click', () => toggleGuide());
el.btnGuideClose.addEventListener('click', () => toggleGuide(false));
el.btnFinishGuide.addEventListener('click', () => toggleGuide(true));
el.btnMute.addEventListener('click', toggleMute);
el.btnTune.addEventListener('click', () => toggleTune());
el.btnTuneClose.addEventListener('click', () => toggleTune(false));
el.btnFree.addEventListener('click', toggleFree);
el.btnChkReset.addEventListener('click', resetStepProgress);
el.jumps.querySelectorAll('.jump').forEach(b => b.addEventListener('click', () => jumpToStep(+b.dataset.step)));

/* ============================================================================
   CAMERA
   ========================================================================== */
let camYaw = PI;
const camDesired = new THREE.Vector3();
function desiredCamera(out){
  const dx = Math.sin(camYaw), dz = Math.cos(camYaw);
  const speed = Math.hypot(P.vel.x, P.vel.y, P.vel.z);
  const sf = clamp((speed - 15) / 28, 0, 1);
  const dist = 7.6 + sf * 1.7, height = 3.0 + sf * 0.35;
  out.set(P.pos.x - dx * dist, P.pos.y + height, P.pos.z - dz * dist);
  return out;
}
function snapCamera(){
  camYaw = P.yaw;
  desiredCamera(camDesired);
  camera.position.copy(camDesired);
  const dx = Math.sin(camYaw), dz = Math.cos(camYaw);
  camera.lookAt(P.pos.x + dx * 5, P.pos.y + (camera.aspect < 0.75 ? 0.2 : 1.4), P.pos.z + dz * 5);
  camera.fov = baseFov; camera.updateProjectionMatrix();
}

/* ============================================================================
   RENDER HELPERS
   ========================================================================== */
let innerLean = 0, bobT = 0;
function updatePlayerVisual(dtReal){
  playerOuter.position.copy(P.pos);
  playerOuter.rotation.y = P.yaw;
  bobT += dtReal;
  const hs = Math.hypot(P.vel.x, P.vel.z);
  let lean = P.onGround ? 0 : clamp(hs / 42, 0, 1) * 0.6;
  if (!P.onGround && P.vel.y < -6) lean = Math.max(lean, 0.72);
  if (!P.onGround && input.dive) lean = 0.95;
  if (state !== 'play') lean = 0;
  innerLean += (lean - innerLean) * (1 - Math.exp(-dtReal * 9));
  playerInner.rotation.x = innerLean;
  playerInner.position.y = P.onGround ? Math.sin(bobT * 2.2) * 0.025 : Math.sin(bobT * 9) * 0.02;

  if (flameT > 0) flameT = Math.max(0, flameT - dtReal);
  const jetOn = state === 'play' && input.jet && !P.onGround && P.fuel > 0;
  const diveOn = state === 'play' && input.dive && !P.onGround;
  const mode = flameT > 0 ? flameMode : (diveOn ? 'cyan' : 'amber');
  const power = jetOn ? 1 : (flameT > 0 ? 1.3 : (diveOn ? 0.7 : 0));
  const colHex = mode === 'gold' ? 0xffe08a : (mode === 'cyan' ? 0x6fe3ff : 0xffb347);
  for (let i = 0; i < flames.length; i++) {
    const f = flames[i];
    if (power <= 0) { f.visible = false; continue; }
    f.visible = true;
    const s = power * (0.85 + Math.sin(bobT * 42 + i * 1.7) * 0.13);
    f.scale.set(power * 0.9 + 0.25, s, power * 0.9 + 0.25);
    f.children[0].material.color.setHex(colHex);
    f.children[1].material.color.setHex(mode === 'gold' ? 0xfff6d8 : (mode === 'amber' ? 0xfff0c8 : 0xe6fbff));
  }
  // exhaust particles
  if (power > 0 && state === 'play' && !guideOpen) {
    const cosY = Math.cos(P.yaw), sinY = Math.sin(P.yaw);
    const dirx = Math.sin(P.yaw), dirz = Math.cos(P.yaw);
    const c = mode === 'gold' ? [1, 0.9, 0.55] : (mode === 'cyan' ? [0.42, 0.88, 1] : [1, 0.64, 0.24]);
    for (let n = 0; n < 2; n++) {
      const lx = (n === 0 ? -0.21 : 0.21), lz = -0.42;
      const wx = P.pos.x + lx * cosY + lz * sinY, wz = P.pos.z - lx * sinY + lz * cosY;
      emit(wx + (Math.random() - 0.5) * 0.15, P.pos.y - 0.55 + (Math.random() - 0.5) * 0.15, wz + (Math.random() - 0.5) * 0.15,
        P.vel.x * 0.15 - dirx * 4 + (Math.random() - 0.5) * 2.5, P.vel.y * 0.1 - 2 - Math.random() * 2, P.vel.z * 0.15 - dirz * 4 + (Math.random() - 0.5) * 2.5,
        0.3 + Math.random() * 0.12, c[0], c[1], c[2], -2, 0.8);
    }
  }
}
let heliT = 0;
function updateWorldVisual(dtReal){
  heliT += dtReal;
  if (heliBeam) heliBeam.material.opacity = 0.11 + 0.05 * Math.sin(heliT * 2.2);
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    r.group.rotation.z += dtReal * 0.45;
    if (r.flash > 0) {
      const s = 1 + r.flash * 0.5;
      r.group.scale.setScalar(s);
      r.mat.color.setHex(r.flash > 0.35 ? 0xffffff : 0xffe2a6);
    } else {
      r.group.scale.setScalar(1 + 0.03 * Math.sin(heliT * 3 + i * 1.3));
      r.mat.color.setHex(r.passed ? 0x8a6a3a : 0xffb347);
    }
  }
  // landing shadow ring
  const sb = surfaceBelowInfo();
  if (sb && state === 'play') {
    const h = P.pos.y - R - sb.top;
    if (h >= -0.05 && h < 50) {
      shadowRing.visible = true;
      shadowRing.position.set(P.pos.x, sb.top + 0.055, P.pos.z);
      const sc = 1 + h * 0.055;
      shadowRing.scale.set(sc, sc, 1);
      shadowMat.color.setHex(h < 2.5 ? 0xffd27a : 0x8fe6ff);
      shadowMat.opacity = clamp(0.9 - h * 0.032, 0.12, 0.9);
    } else shadowRing.visible = false;
  } else if (state === 'play' && !P.onGround && P.pos.y < 120) {
    // no surface below → red dashed-ish faint ring far down
    shadowRing.visible = true;
    shadowRing.position.set(P.pos.x, 0.2, P.pos.z);
    shadowRing.scale.set(1.7 + 0.08 * Math.sin(heliT * 8), 1.7 + 0.08 * Math.sin(heliT * 8), 1);
    shadowMat.color.setHex(0xff5f5f);
    shadowMat.opacity = 0.24 + 0.08 * Math.sin(heliT * 8);
  } else shadowRing.visible = false;
}

/* ghost runner */
function updateGhost(dtReal){
  const eligible = (allDone() || freeRoam) && bestData && bestData.samples && bestData.samples.length > 1 && !assisted;
  const show = eligible && state === 'play' && timerStarted && timer <= bestData.time + 0.2;
  bestGhost.visible = !!show;
  if (!show) return;
  const sm = bestData.samples;
  while (ghostIdx < sm.length - 2 && sm[ghostIdx + 1][0] <= timer) ghostIdx++;
  const a = sm[ghostIdx], b = sm[Math.min(ghostIdx + 1, sm.length - 1)];
  const t = b[0] > a[0] ? clamp((timer - a[0]) / (b[0] - a[0]), 0, 1) : 0;
  bestGhost.position.set(lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t));
  bestGhost.rotation.y = a[4] + angDiff(b[4], a[4]) * t;
}

/* ============================================================================
   MAIN LOOP
   ========================================================================== */
resetRun(1, true);
state = 'title';
showOverlay(el.start);
updateStepUI();
snapCamera();
let lastT = performance.now();
let perfT = 0;
let recDelta = 0;

function frame(now){
  requestAnimationFrame(frame);
  let dtReal = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
  lastT = now; perfT += dtReal;

  // slow-mo / hitstop timing (real time)
  if (slowT > 0) {
    slowT -= dtReal;
    if (slowT <= 0) { slowT = 0; slowCd = 0.5; document.body.classList.remove('slow'); if (state === 'play') sfx.slow(false); }
  }
  if (slowCd > 0) slowCd = Math.max(0, slowCd - dtReal);
  if (jumpPulseT > 0) jumpPulseT = Math.max(0, jumpPulseT - dtReal);

  let dtSim = 0;
  if (state === 'play' && !guideOpen) {
    if (hitstopT > 0) { hitstopT = Math.max(0, hitstopT - dtReal); dtSim = 0; }
    else dtSim = dtReal * (slowT > 0 ? SLOW_SCALE : 1);
  }

  if (state === 'play' && !guideOpen) {
    updateTutorialTriggers(dtReal);
    if (dtSim > 0) {
      if (timerStarted) {
        timer += dtSim;
        // record ghost samples
        recAcc += dtSim;
        if (!assisted && recAcc >= 0.05) {
          recAcc -= 0.05;
          if (recSamples.length < 8000) recSamples.push([+timer.toFixed(3), +P.pos.x.toFixed(2), +P.pos.y.toFixed(2), +P.pos.z.toFixed(2), +P.yaw.toFixed(3)]);
        }
      }
      stepPhysics(dtSim);
    }
  } else {
    jetEdge = false; turnEdge = false; diveEdge = false;
  }
  if (dtSim > 0) { jetEdge = false; turnEdge = false; diveEdge = false; }

  // visuals
  updatePlayerVisual(dtReal);
  updateWorldVisual(dtReal);
  updateParticles(dtSim > 0 ? dtSim : dtReal);
  updateGhosts(dtReal);
  updateGhost(dtReal);

  // camera
  if (state === 'play' || state === 'finish') {
    let targetYaw = P.yaw;
    if (camGuideT > 0) {
      const gy = guideTargetYaw();
      targetYaw = P.yaw + angDiff(gy, P.yaw) * 0.7;
      camGuideT = Math.max(0, camGuideT - dtReal);
    }
    const k = 1 - Math.exp(-dtReal * (camGuideT > 0 ? 10 : 8));
    camYaw += angDiff(targetYaw, camYaw) * k;
    desiredCamera(camDesired);
    camera.position.lerp(camDesired, 1 - Math.exp(-dtReal * 12));
    if (shake > 0.002) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.5;
      camera.position.y += (Math.random() - 0.5) * shake * 0.5;
      camera.position.z += (Math.random() - 0.5) * shake * 0.5;
      shake *= Math.exp(-dtReal * 10);
    } else shake = 0;
    const speedNow = Math.hypot(P.vel.x, P.vel.y, P.vel.z);
    const lookY = P.pos.y + (camera.aspect < 0.75 ? 0.2 : 1.5);
    camera.lookAt(P.pos.x + Math.sin(camYaw) * 5 + P.vel.x * 0.05, lookY, P.pos.z + Math.cos(camYaw) * 5 + P.vel.z * 0.05);
    const targetFov = baseFov + clamp((speedNow - 14) / 30, 0, 1) * 16 + (slowT > 0 ? -3 : 0);
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dtReal * 6));
    camera.updateProjectionMatrix();
    updateSpeedLines(dtSim > 0 ? dtSim : dtReal, speedNow);
  } else {
    // title: gentle idle camera
    const dx = Math.sin(camYaw), dz = Math.cos(camYaw);
    const sway = Math.sin(perfT * 0.5) * 0.9;
    camera.position.set(P.pos.x - dx * (8.2) + Math.cos(camYaw) * sway, P.pos.y + 3.3 + Math.sin(perfT * 0.7) * 0.25, P.pos.z - dz * 8.2 - Math.sin(camYaw) * sway);
    camera.lookAt(P.pos.x + dx * 4, P.pos.y + 1.6, P.pos.z + dz * 4);
  }

  // HUD
  updateHud(dtReal);
  updateCalloutsAndHint();

  // audio
  const jetOn = state === 'play' && input.jet && !P.onGround && P.fuel > 0;
  sfx.update(jetOn, input.dive && !P.onGround, Math.hypot(P.vel.x, P.vel.y, P.vel.z));

  renderer.render(scene, camera);
}

function updateHud(dtReal){
  el.timer.textContent = fmtTime(timerStarted || state === 'finish' ? timer : 0);
  el.best.textContent = 'BEST ' + (bestData ? fmtTime(bestData.time) : '--:--.--');
  const sp = Math.hypot(P.vel.x, P.vel.y, P.vel.z);
  el.speed.textContent = Math.round(sp * 3.6) + ' km/h';
  const prog = clamp(-P.pos.z / 300, 0, 1) * 100;
  el.progFill.style.width = prog.toFixed(1) + '%';
  el.progDot.style.left = prog.toFixed(1) + '%';
  const f = clamp(P.fuel, 0, 100);
  el.fuelFill.style.transform = 'scaleX(' + (f / 100).toFixed(3) + ')';
  el.fuelPct.textContent = Math.round(f) + '%';
  el.fuelWrap.classList.toggle('red', isRed());
  document.body.classList.toggle('slow', slowT > 0);
  // hint fade timing
  if (!el.hint.classList.contains('show') || lastHintKey === '') hintHideT = 0;
}

requestAnimationFrame(frame);

/* ============================================================================
   QA HOOK
   ========================================================================== */
window.__JJET = {
  version: VERSION,
  get state(){
    const call = (id) => { const c = el[id]; return c.classList.contains('show') ? c.textContent : null; };
    return {
      state, timer, timerStarted, currentStep, stepDone: Object.assign({}, stepDone), freeRoam, tutorialOn: tutorialOn(), allDone: allDone(), assisted,
      slowT, hitstopT, armedStep: armed.step, armedTime: armed.time, shake,
      x: P.pos.x, y: P.pos.y, z: P.pos.z, vx: P.vel.x, vy: P.vel.y, vz: P.vel.z, yaw: P.yaw,
      speed: Math.hypot(P.vel.x, P.vel.y, P.vel.z), kmh: Math.round(Math.hypot(P.vel.x, P.vel.y, P.vel.z) * 3.6),
      fuel: P.fuel, onGround: P.onGround, standing: P.standingBox ? P.standingBox.label : null,
      combo, maxCombo, red: isRed(), wallCoyote, wallKickCd, diveTimer, diveCancelCd, redCd, jetBuffer,
      heightAbove: heightAbove(),
      glassBroken: boxes.filter(b => b.type === 'glass' && b.broken).length,
      ringsPassed: rings.map(r => r.passed),
      best: bestData ? bestData.time : null,
      ghostVisible: bestGhost.visible,
      badge: el.badgeMain.textContent, badgeShown: el.badge.classList.contains('show'), badgeTone: el.badge.className,
      hint: el.hint.classList.contains('show') ? el.hint.textContent : null,
      calls: { jet: call('jetCall'), dive: call('diveCall'), turn: call('turnCall') },
      btnClass: { jet: el.btnJet.className, dive: el.btnDive.className, turn: el.btnTurn.className },
      guideOpen, tuneOpen, finishOpen: el.finish.classList.contains('open'), startOpen: el.start.classList.contains('open'),
      tune: Object.assign({}, TP),
      stepText: el.stepNum.textContent + ' ' + el.stepName.textContent
    };
  },
  debug: {
    setPose(x, y, z, yaw, opts){
      opts = opts || {};
      P.pos.set(x, y, z); if (yaw !== undefined) P.yaw = yaw;
      P.vel.set(opts.vx || 0, opts.vy || 0, opts.vz || 0);
      P.onGround = !!opts.ground;
      if (opts.fuel !== undefined) P.fuel = opts.fuel;
      P.standingBox = null;
      wallCoyote = 0; diveTimer = 0; jetBuffer = 0; wallKickCd = 0; diveCancelCd = 0; snapCd = 0; redCd = 0; redReady = 0; armed.step = 0;
      camYaw = P.yaw; snapCamera();
    },
    setFuel(v){ P.fuel = v; },
    boxes(){ return boxes.map(b => ({ cx: b.cx, cy: b.cy, cz: b.cz, hx: b.hx, hy: b.hy, hz: b.hz, rot: b.rot, type: b.type, label: b.label })); },
    rings(){ return rings.map(r => ({ x: r.x, y: r.y, z: r.z, r: r.r, label: r.label, passed: r.passed })); },
    resetSteps(){ resetStepProgress(); },
    setStep(k){ stepDone[k] = false; currentStep = k; updateStepUI(); }
  }
};

})();
