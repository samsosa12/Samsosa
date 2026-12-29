/* ══════════════════════════════════════════════════════════════
   BATON 바통 — MVP 데모 app logic
   - 6 demo listings (marked 예시) + user listings created in-browser
   - 2-stage lock detail modal (teaser → NDA gate → full spec)
   - submit form with real SHA-256 (Web Crypto + pure-JS fallback)
   - everything persists in localStorage only. No network calls.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ────────────── constants ────────────── */
  var CATEGORIES = ['전체', '로블록스·게임', '비트·사운드', '3D·아트', '웹·앱'];
  var FORM_CATS = ['로블록스·게임', '비트·사운드', '3D·아트', '웹·앱'];
  var PROOF_TYPES = ['스케치', '데모 영상', '4마디 비트', '작업 파일', '초안 캡처'];
  var MODE_FILTERS = ['전체', '바로 인수', '바통 터치'];
  var STAGES = ['아이디어만', '초안 있음', '작동 데모'];
  var LS_KEY = 'baton.mvp.v2';
  var LS_KEY_V1 = 'baton.mvp.v1';

  var SEED_LISTINGS = [
    {
      "id": "baton-seed-01",
      "no": 1,
      "artId": "nightTank",
      "owner": "밤낚시",
      "title": "새벽 2시에만 열리는 낚시 게임 — 스크립트까지 됨",
      "category": "로블록스·게임",
      "stage": "작동 데모",
      "teaser": "수조에 물고기 넣고 도감 채우는 데까지 돌아갑니다. 모델링이랑 사운드에서 접었음. 스크립트 3개(420줄) 다 넘깁니다.",
      "brief": "구조\n- 매일 새벽 2시에만 90초 열림. 한 판에 8명까지\n- 물고기 24종, 희귀도 4단계. 낚는 방식은 타이밍 미니게임\n- 잡은 건 도감에 저장\n\n지금까지 된 것\n- 스폰 / 미니게임 / 도감 저장 스크립트 3개, 420줄. 스튜디오에서 돌아감\n\n남은 일\n- 수조 모델링, UI 마감, 사운드 4개. 혼자 하면 2주쯤\n\n수익 아이디어\n- 도감 50% 채우면 야간 수조 스킨(99R$) 팔기",
      "notes": "플레이스 파일째 넘기고, 1차 통화 한 번은 봐 줄 수 있음.\n연락: 텔레그램 @nighttank_dev",
      "proofType": "작업 파일",
      "mode": "touch",
      "share": 12,
      "createdAt": "2026-12-29T22:14:00+09:00",
      "demo": true,
      "hash": "40d2f9aa3dda7d403abd52f6bdc1bc3a959f20fcb568626730d93f55f47c9f81"
    },
    {
      "id": "baton-seed-02",
      "no": 2,
      "artId": "trapBeat",
      "owner": "한강산책",
      "title": "‘한강 다리 위’ 트랩 루프 4마디 (140 BPM · Fm)",
      "category": "비트·사운드",
      "stage": "초안 있음",
      "teaser": "새벽에 산책하다 찍어 둔 4마디. 808이랑 스네어만 남겼습니다. 랩 얹어서 쓰실 분 가져가요.",
      "brief": "구성\n- 140 BPM, F 마이너, 4마디 루프\n- 808 베이스, 스네어, 하이햇 16분, 신스 스탭 하나\n- WAV 스템 4개 + MIDI(808·신스) 같이 드림\n\n상태\n- 믹싱 전. 마스터만 -6dB 맞춰 둠\n- 벌스·브릿지는 안 만듦. 가져가서 늘리세요\n\n원본\n- 샘플팩 안 씀. 직접 연주·찍음",
      "notes": "스템은 인수하면 링크로 보내 드립니다. 스크린샷은 미리듣기용으로만 공개.\n연락: 문의에 메일 남겨 주시면 회신",
      "proofType": "4마디 비트",
      "mode": "buy",
      "price": 90000,
      "createdAt": "2026-12-29T18:02:00+09:00",
      "demo": true,
      "hash": "cdaa74234152668152a522915d839f1f204a204c6953753be028843056fc025a"
    },
    {
      "id": "baton-seed-03",
      "no": 3,
      "artId": "droneBlueprint",
      "owner": "그림쟁이K",
      "title": "배달 드론 ‘STORK-2’ 도면이랑 색 정리한 거",
      "category": "3D·아트",
      "stage": "초안 있음",
      "teaser": "장바구니 매다는 접이식 배달 드론. 탑뷰·측면 도면 3장이랑 색 4개 정리해 뒀습니다. 모델링은 손 안 댔습니다.",
      "brief": "들어 있는 것\n- 탑뷰·측면·접힌 모습 도면 3장 (2048px PNG)\n- 색 4개: 회색 3톤 + 경고 주황\n- 치수 메모: 로터 4개, 날개 폭 480mm, 접으면 190mm\n\n손 안 댄 것\n- 3D 모델링. 로우폴리로 하면 3일 정도라고 봄\n- 세계관·이름은 가져가서 바꾸셔도 됨\n\n조건\n- 상업 이용 가능. 원본 PNG 그대로 드림",
      "notes": "작업 파일(PSD, PNG) 전부 넘깁니다. 이름은 자유롭게 바꾸세요.\n연락: 디스코드 DM",
      "proofType": "초안 캡처",
      "mode": "buy",
      "price": 140000,
      "createdAt": "2026-12-29T11:40:00+09:00",
      "demo": true,
      "hash": "19103a9b3f74bc0d2be66c582814b84189a6d33d27b777887bcbb8d7f241c351"
    },
    {
      "id": "baton-seed-04",
      "no": 4,
      "artId": "transferApp",
      "owner": "퇴근길",
      "title": "‘갈아타’ — 환승할 때 몇 초 남았는지 알려 주는 미니 앱",
      "category": "웹·앱",
      "stage": "작동 데모",
      "teaser": "출근길에 뛸지 말지 알려 주는 앱입니다. 화면 5개까지 나왔고 도착정보 API 키만 붙이면 돼요. 미루다 접었습니다.",
      "brief": "뭘 하는지\n- 출발역·도착역 한 번 저장. 출근 30분 전에 자동으로 계산\n- 지금 있는 위치 기준으로 ‘뛰면 몇 초 남는지’ 표시\n- 처음엔 환승역 3곳(2→9호선 등)만 지원\n\n지금 상태\n- React + Vite, 화면 5개 정적 동작. 클릭은 다 됨\n- 공공데이터 도착정보 API 키 등록만 남음\n- 마감까지 열흘쯤\n\n돈\n- 무료 하루 3번, 프리미엄 월 2,900원(무제한 알림)",
      "notes": "코드 저장소는 인수 후 비공개로 옮겨 드립니다. 유저 20명 인터뷰 메모 같이 드림.\n연락: 문의에 메일 남겨 주시면 회신",
      "proofType": "작업 파일",
      "mode": "touch",
      "share": 8,
      "createdAt": "2026-12-28T20:25:00+09:00",
      "demo": true,
      "hash": "028c64b929c7de409f2393da9f9920269068deea2c9174c1bdfdb52085f67258"
    },
    {
      "id": "baton-seed-05",
      "no": 5,
      "artId": "clayRing",
      "owner": "노트정리",
      "title": "‘CLAY RING’ 이상한 조형 대회 — 규칙이랑 점수표 손글씨 노트",
      "category": "로블록스·게임",
      "stage": "아이디어만",
      "teaser": "이상하게 만든 사람이 이기는 찰흙 대회. 3라운드 규칙이랑 랭킹 계산 초안을 노트에 다 적어 뒀습니다. 코드는 없어요.",
      "brief": "게임 흐름\n- 8명 입장, 3라운드. 제작 90초 → 전시 20초 → 투표 15초\n- 주제 카드 40장. ‘이상할수록 점수 잘 줌’ 보정 넣음\n- 투표 1~5점. 최종 = 조형 점수 70% + 투표 30%\n\n랭킹 초안\n- ELO 비슷하게. 신규가 상위권 이기면 가중치 1.4배\n- 시즌 2주, 상위 10명한테 왕관 스킨\n\n상태\n- 노트 7장 + UI 손그림 4컷 스캔본\n- 코드 없음. 스튜디오 만져 본 사람이면 바로 가능",
      "notes": "스캔 PDF랑 주제 카드 목록 전체 넘깁니다. 런칭 후 규칙 조정 미팅 1회 가능.\n연락: 텔레그램",
      "proofType": "스케치",
      "mode": "buy",
      "price": 220000,
      "createdAt": "2026-12-28T14:03:00+09:00",
      "demo": true,
      "hash": "649d85edb33da590eeb6eead2b0fe1e7834045cf19c87bd6ba95d0c4e7ce7703"
    },
    {
      "id": "baton-seed-06",
      "no": 6,
      "artId": "hanok24",
      "owner": "디오라마집",
      "title": "‘한옥 24’ 한옥 편의점 디오라마 — 씬 파일이랑 회전 영상",
      "category": "3D·아트",
      "stage": "작동 데모",
      "teaser": "기와집 아래 24시 편의점에 불 켜 놓은 저녁 디오라마. 블렌더 씬이랑 1분 돌아가는 영상 있습니다. 크레딧만 남겨 주실 분.",
      "brief": "씬 구성\n- 한옥 골조 + 유리문 가게 + 간판·에어컨·자판기 소품 11개\n- 저녁 조명: 실내는 따뜻하게, 바깥은 파랗게, 안개 살짝\n- 폴리곤 4.2만. 게임용 최적화는 안 함\n\n드리는 것\n- .blend 씬 파일, 1분 회전 영상(mp4), 4K 스틸 3장\n\n조건\n- 스톡이나 아트북으로 팔면 수익의 10%\n- 에셋 스토어에 올릴 땐 원작자 크레딧 한 줄",
      "notes": "상업 이용 가능. 렌더는 Eevee로 뽑았습니다. 소품 하나 추가는 도와드릴 수 있음.\n연락: 문의에 메일 남겨 주시면 회신",
      "proofType": "데모 영상",
      "mode": "touch",
      "share": 10,
      "createdAt": "2026-12-27T23:31:00+09:00",
      "demo": true,
      "hash": "ff030623dcdf4338143639a7fa1f9f19047862e0073153cdea0d69203fadeeef"
    }
  ];

  /* ────────────── tiny helpers ────────────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtKRW(n) { return Number(n || 0).toLocaleString('ko-KR'); }

  var KST_FMT = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  function kstParts(iso) {
    var o = {}, parts = KST_FMT.formatToParts(new Date(iso));
    for (var i = 0; i < parts.length; i++) o[parts[i].type] = parts[i].value;
    return o;
  }
  function fmtKST(iso) { var p = kstParts(iso); return p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute + ':' + p.second + ' KST'; }
  function fmtKSTShort(iso) { var p = kstParts(iso); return p.year + '.' + p.month + '.' + p.day + ' ' + p.hour + ':' + p.minute; }
  function fmtDot(iso) { var p = kstParts(iso); return p.year + '.' + p.month + '.' + p.day; }

  /* ────────────── SHA-256 (Web Crypto + JS fallback) ────────────── */
  function sha256Fallback(bytes) {
    var K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var l = bytes.length, bitLen = l * 8;
    var total = Math.ceil((l + 9) / 64) * 64;
    var m = new Uint8Array(total);
    m.set(bytes); m[l] = 0x80;
    var dv = new DataView(m.buffer);
    dv.setUint32(total - 8, Math.floor(bitLen / 0x100000000));
    dv.setUint32(total - 4, bitLen >>> 0);
    var w = new Uint32Array(64);
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var off = 0; off < total; off += 64) {
      var i;
      for (i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (i = 16; i < 64; i++) {
        var s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        var S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map(function (x) { return x.toString(16).padStart(8, '0'); }).join('');
  }
  function sha256Hex(str) {
    var bytes = new TextEncoder().encode(str);
    if (globalThis.crypto && crypto.subtle && crypto.subtle.digest) {
      return crypto.subtle.digest('SHA-256', bytes).then(function (buf) {
        return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      }).catch(function () { return sha256Fallback(bytes); });
    }
    return Promise.resolve(sha256Fallback(bytes));
  }
  function stageIndex(stage) {
    var i = STAGES.indexOf(stage);
    return i < 0 ? 1 : i;
  }
  function stageOf(l) { return l.stage || '초안 있음'; }
  function stageHTML(l) {
    var idx = stageIndex(stageOf(l));
    return '<span class="stage" data-stage="' + idx + '">' +
      '<i class="stage__bars" aria-hidden="true"><b></b><b></b><b></b></i>' + esc(STAGES[idx]) + '</span>';
  }
  function canonicalString(l) {
    var terms = l.mode === 'buy' ? ('buy:' + l.price) : ('touch:' + l.share);
    if (!l.stage) {
      // v1 listings saved before 진행 단계 existed still verify against the old canonical string
      return ['BATONv1', l.id, l.title, l.category, l.proofType, terms, l.teaser, l.brief || '', l.notes || '', l.createdAt].join('\n');
    }
    return ['BATONv2', l.id, l.title, l.category, l.stage, l.proofType, terms, l.teaser, l.brief || '', l.notes || '', l.createdAt].join('\n');
  }

  /* ────────────── state ────────────── */
  var state = { listings: [], inquiries: [], unlocked: {}, identity: null };
  var filter = { cat: '전체', mode: '전체' };
  var activeDetail = null;
  var highlightId = null;
  var lastSubmittedId = null;
  var pendingImage = null;

  function validListing(l) {
    return l && typeof l.id === 'string' && typeof l.title === 'string' &&
      typeof l.createdAt === 'string' && typeof l.hash === 'string' && typeof l.teaser === 'string';
  }
  function loadState() {
    try {
      var raw = localStorage.getItem(LS_KEY) || localStorage.getItem(LS_KEY_V1);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      state.listings = Array.isArray(o.listings) ? o.listings.filter(validListing) : [];
      state.inquiries = Array.isArray(o.inquiries) ? o.inquiries : [];
      state.unlocked = (o.unlocked && typeof o.unlocked === 'object') ? o.unlocked : {};
      state.identity = (o.identity && typeof o.identity === 'object') ? o.identity : null;
    } catch (e) { /* corrupted storage → start clean */ }
  }
  function saveState() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); }
    catch (e) { throw new Error('STORAGE_FULL'); }
  }

  function allListings() { return state.listings.concat(SEED_LISTINGS); }
  function listingById(id) {
    var all = allListings();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function termsText(l) { return l.mode === 'buy' ? ('바로 인수 · ₩' + fmtKRW(l.price)) : ('바통 터치 · 수익 ' + l.share + '%'); }
  function termsShort(l) { return l.mode === 'buy' ? ('바로 인수 · ₩' + fmtKRW(l.price)) : ('바통 터치 · ' + l.share + '%'); }

  function artHTML(l, suffix) {
    var A = window.BATON_ART || {};
    if (l.image) return '<img class="art" src="' + esc(l.image) + '" alt="' + esc(l.title) + ' 첨부 이미지">';
    if (l.artId && typeof A[l.artId] === 'function') return A[l.artId]((suffix || '') + l.no);
    return A.placeholder(esc(l.category), (suffix || '') + l.no);
  }

  /* ────────────── toast ────────────── */
  function toast(msg) {
    var box = $('#toasts');
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, 2300);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2650);
  }

  /* ────────────── modal manager ────────────── */
  var openStack = [];
  function openModal(id, trigger) {
    var scrim = document.getElementById(id);
    if (!scrim) return;
    if (openStack.some(function (o) { return o.scrim === scrim; })) return;
    scrim.hidden = false;
    void scrim.offsetWidth;
    scrim.classList.add('is-open');
    document.documentElement.classList.add('no-scroll');
    openStack.push({ scrim: scrim, trigger: trigger || document.activeElement });
    var sheet = scrim.querySelector('.sheet');
    setTimeout(function () { try { sheet.focus({ preventScroll: true }); } catch (e) {} }, 30);
  }
  function closeModal(scrim) {
    if (!scrim) return;
    var idx = -1;
    for (var i = 0; i < openStack.length; i++) if (openStack[i].scrim === scrim) idx = i;
    if (idx < 0) return;
    var trigger = openStack[idx].trigger;
    openStack.splice(idx, 1);
    scrim.classList.remove('is-open');
    setTimeout(function () { if (!scrim.classList.contains('is-open')) scrim.hidden = true; }, 180);
    if (!openStack.length) document.documentElement.classList.remove('no-scroll');
    if (trigger && typeof trigger.focus === 'function' && document.contains(trigger)) {
      try { trigger.focus({ preventScroll: true }); } catch (e) {}
    }
  }
  function closeTop() { if (openStack.length) closeModal(openStack[openStack.length - 1].scrim); }

  /* ────────────── header / counts ────────────── */
  function renderCounts() {
    var own = state.listings.length, inq = state.inquiries.length, total = SEED_LISTINGS.length + own;
    $('#stat-count').textContent = pad2(total);
    $('#stat-own').textContent = own;
    var ic = $('#inq-count');
    ic.textContent = inq;
    ic.classList.toggle('has', inq > 0);
    $('#ft-local').textContent = '로컬 저장 · 내 등록 ' + own + ' · 신청 ' + inq;
  }

  /* ────────────── filters + grid ────────────── */
  function buildFilters() {
    $('#filter-cat').innerHTML = CATEGORIES.map(function (c) {
      return '<button class="chip" type="button" data-cat="' + esc(c) + '" aria-pressed="' + (c === filter.cat) + '">' + esc(c) + '</button>';
    }).join('');
    $('#filter-mode').innerHTML = MODE_FILTERS.map(function (m) {
      return '<button class="chip" type="button" data-mode="' + esc(m) + '" aria-pressed="' + (m === filter.mode) + '">' + esc(m) + '</button>';
    }).join('');
    $('#filter-cat').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-cat]'); if (!b) return;
      filter.cat = b.dataset.cat; syncFilterUI(); renderGrid();
    });
    $('#filter-mode').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]'); if (!b) return;
      filter.mode = b.dataset.mode; syncFilterUI(); renderGrid();
    });
    $('#filter-reset').addEventListener('click', resetFilters);
  }
  function resetFilters() { filter.cat = '전체'; filter.mode = '전체'; syncFilterUI(); renderGrid(); }
  function syncFilterUI() {
    $$('#filter-cat .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cat === filter.cat)); });
    $$('#filter-mode .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === filter.mode)); });
    $('#filter-reset').hidden = (filter.cat === '전체' && filter.mode === '전체');
  }
  function filteredListings() {
    return allListings().filter(function (l) {
      if (filter.cat !== '전체' && l.category !== filter.cat) return false;
      if (filter.mode === '바로 인수' && l.mode !== 'buy') return false;
      if (filter.mode === '바통 터치' && l.mode !== 'touch') return false;
      return true;
    });
  }
  function cardHTML(l) {
    return '<article class="card' + (l.id === highlightId ? ' is-new' : '') + '" data-id="' + esc(l.id) + '">' +
      '<div class="card__top">' +
        '<span class="badge' + (l.demo ? '' : ' badge--own') + '">' + (l.demo ? '예시' : '내 등록') + '</span>' +
        '<span class="card__no">NO.' + pad2(l.no) + '</span>' +
      '</div>' +
      '<div class="card__media">' + artHTML(l, 'c') + '</div>' +
      '<div class="card__body">' +
        '<div class="card__meta"><span>' + esc(l.category) + '</span>' + stageHTML(l) + '<span class="card__date">' + fmtDot(l.createdAt) + '</span></div>' +
        '<h3 class="card__title">' + esc(l.title) + '</h3>' +
        '<p class="card__teaser">' + esc(l.teaser) + '</p>' +
        '<div class="card__foot">' +
          '<span class="pill ' + (l.mode === 'buy' ? 'pill--buy' : 'pill--touch') + '">' + esc(termsShort(l)) + '</span>' +
          '<span class="card__open">잠금 2단 <span aria-hidden="true">→</span></span>' +
        '</div>' +
      '</div>' +
      '<button class="card__hit" type="button" data-open="' + esc(l.id) + '" aria-label="' + esc(l.title) + ' — 상세 보기 (2단 잠금)"></button>' +
    '</article>';
  }
  function renderGrid() {
    var grid = $('#grid');
    var list = filteredListings(), total = allListings().length, own = state.listings.length;
    $('#result-count').textContent = list.length + '건' + (list.length !== total ? ' / 전체 ' + total + '건' : '') + ' · 예시 ' + SEED_LISTINGS.length + ' + 내 등록 ' + own;
    $('#filter-reset').hidden = (filter.cat === '전체' && filter.mode === '전체');
    if (!list.length) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><p>이 분야 · 거래 방식으로 걸리는 매물이 없습니다.</p><button class="btn btn--line btn--sm" type="button" id="empty-reset">필터 초기화</button></div>';
      var er = $('#empty-reset');
      if (er) er.addEventListener('click', resetFilters);
      return;
    }
    grid.innerHTML = list.map(cardHTML).join('');
  }

  /* ────────────── copy helper ────────────── */
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    } catch (e) {}
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { fallbackCopy(text); });
    }
    fallbackCopy(text);
    return Promise.resolve();
  }

  /* ────────────── detail modal ────────────── */
  var ICON_LOCK = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="4" y="10.5" width="16" height="10" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 10.5V8a4 4 0 018 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
  var ICON_OPEN = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="4" y="10.5" width="16" height="10" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 10.5V8a4 4 0 017.6-1.7" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';

  function openDetail(id, trigger) {
    var l = listingById(id);
    if (!l) return;
    activeDetail = l;
    var unlockedInfo = state.unlocked[l.id];
    var blurHTML =
      '<div class="bl"><span class="bl__k">풀 스펙</span><p>' + esc(l.brief || '작성된 스펙이 없습니다.') + '</p></div>' +
      '<div class="bl"><span class="bl__k">작업 노트 · 연락 방법</span><p>' + esc(l.notes || '작성된 노트가 없습니다. 문의로 물어보세요.') + '</p></div>';

    $('#detail-no').textContent = 'NO.' + pad2(l.no);
    $('#detail-bar-mode').textContent = termsText(l);
    $('#detail-note').textContent = '이 브라우저에만 저장 · 실제 전송·결제 없음';

    $('#detail-scroll').innerHTML =
      '<div class="detail__pad">' +
        '<div class="detail__top">' +
          '<div class="detail__thumb">' + artHTML(l, 'd') + '</div>' +
          '<div class="detail__topr">' +
            '<div class="d-pills">' +
              '<span class="pill ' + (l.mode === 'buy' ? 'pill--buy' : 'pill--touch') + '">' + esc(termsShort(l)) + '</span>' +
              stageHTML(l) +
              '<span class="pill pill--proof">' + esc(l.proofType) + '</span>' +
              '<span class="badge' + (l.demo ? '' : ' badge--own') + '">' + (l.demo ? '예시' : '내 등록') + '</span>' +
              '<span class="d-cat">' + esc(l.category) + '</span>' +
            '</div>' +
            '<h2 class="detail__title" id="detail-title">' + esc(l.title) + '</h2>' +
          '</div>' +
        '</div>' +
        '<p class="detail__teaser">' + esc(l.teaser) + '</p>' +

        '<section class="block block--lock" id="stage2" aria-label="잠금 영역 — 풀 스펙">' +
          '<div class="block__head"><span class="block__id">잠금 · 풀 스펙</span><span class="block__k">서명하면 열리는 70%</span></div>' +
          '<div class="lockwrap' + (unlockedInfo ? ' is-unlocked' : '') + '" id="lockwrap">' +
            '<div class="lockblur" id="lockblur">' +
              '<div class="unlocked-bar" id="unlocked-bar"' + (unlockedInfo ? '' : ' hidden') + '>' +
                ICON_OPEN + '<span>잠금 해제됨</span><span class="mono" id="unlocked-meta"></span>' +
              '</div>' + blurHTML +
            '</div>' +
            '<div class="gate" id="gate"' + (unlockedInfo ? ' hidden' : '') + '>' +
              '<span class="gate__lock">' + ICON_LOCK + '</span>' +
              '<h3>풀 스펙은 서명하면 열립니다</h3>' +
              '<p>이름이랑 포트폴리오 한 줄 남기고, “복붙 안 함”에 체크하세요. 이 브라우저에서 바로 풀립니다.</p>' +
              '<form id="gate-form" novalidate>' +
                '<div class="field"><label for="g-name">이름 또는 핸들</label><input id="g-name" type="text" maxlength="30" autocomplete="nickname" placeholder="예: @dev_min / 김민" value="' + esc(state.identity && state.identity.name || '') + '"></div>' +
                '<div class="field"><label for="g-url">포트폴리오 · 작업 이력 한 줄</label><input id="g-url" type="text" maxlength="120" placeholder="https://… 또는 @handle / 간단 소개" value="' + esc(state.identity && state.identity.portfolio || '') + '"></div>' +
                '<label class="check"><input type="checkbox" id="g-nda"><span>복붙 금지(간단 NDA)에 동의 — 열람한 내용을 그대로 복제하거나 다시 팔지 않겠습니다.</span></label>' +
                '<p class="gate__err" id="g-err" role="alert" hidden></p>' +
                '<button class="btn btn--sig btn--lg btn--full" id="g-unlock" type="submit" disabled>잠금 풀고 풀 스펙 보기</button>' +
              '</form>' +
              '<p class="honest">데모입니다 — 실제 서비스에선 본인 인증 뒤에 열립니다. 지금은 이 브라우저에만 기록됩니다.</p>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="detail__proof" aria-label="최초 등록 증명">' +
          '<div class="block__head"><span class="block__id block__id--plain">최초 등록 증명</span><span class="block__k">올린 시각 · 내용 지문</span></div>' +
          '<dl class="pmeta">' +
            '<div><dt>올린 사람</dt><dd><span class="owner">' + esc(l.owner || '나') + '</span></dd></div>' +
            '<div><dt>올린 시각</dt><dd>' + fmtKST(l.createdAt) + '</dd></div>' +
            '<div><dt>거래 조건</dt><dd>' + esc(termsText(l)) + '</dd></div>' +
          '</dl>' +
          '<div class="fp">' +
            '<div class="fp__k"><span>내용 지문 <em>· sha256</em></span>' +
              '<span class="hash-acts">' +
                '<button class="mini-btn" type="button" id="hash-copy">지문 복사</button>' +
                '<button class="mini-btn" type="button" id="hash-verify">다시 검증</button>' +
                '<span class="verify-out" id="hash-out" aria-live="polite"></span>' +
              '</span>' +
            '</div>' +
            '<code class="hashcode" id="detail-hash">' + esc(l.hash) + '</code>' +
          '</div>' +
        '</section>' +
      '</div>';

    if (unlockedInfo) {
      var meta = $('#unlocked-meta');
      if (meta) meta.textContent = unlockedInfo.name + ' · ' + fmtKSTShort(unlockedInfo.at);
    } else {
      bindGate(l);
    }

    syncInquiryButton(l);
    $('#detail-scroll').scrollTop = 0;
    openModal('scrim-detail', trigger);
  }

  function bindGate(l) {
    var gName = $('#g-name'), gUrl = $('#g-url'), gNda = $('#g-nda'), gBtn = $('#g-unlock'), gErr = $('#g-err');
    function sync() { gBtn.disabled = !(gName.value.trim().length >= 2 && gUrl.value.trim().length >= 2 && gNda.checked); }
    [gName, gUrl].forEach(function (el) {
      el.addEventListener('input', function () { el.classList.remove('is-invalid'); gErr.hidden = true; sync(); });
    });
    gNda.addEventListener('change', function () { gErr.hidden = true; sync(); });
    sync();
    $('#gate-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = gName.value.trim(), url = gUrl.value.trim();
      if (name.length < 2) { gErr.textContent = '이름 또는 핸들을 2자 이상 적어 주세요.'; gErr.hidden = false; gName.classList.add('is-invalid'); gName.focus(); return; }
      if (url.length < 2) { gErr.textContent = '포트폴리오 링크나 작업 이력 한 줄을 적어 주세요.'; gErr.hidden = false; gUrl.classList.add('is-invalid'); gUrl.focus(); return; }
      if (!gNda.checked) { gErr.textContent = '복붙 금지에 동의해야 열립니다.'; gErr.hidden = false; gNda.focus(); return; }
      var info = { name: name, portfolio: url, at: new Date().toISOString() };
      state.unlocked[l.id] = info;
      state.identity = { name: name, portfolio: url };
      try { saveState(); } catch (err) { toast('저장 공간이 부족해 이번 화면에서만 열립니다'); }
      applyUnlocked(l, info);
    });
  }

  function applyUnlocked(l, info) {
    var wrap = $('#lockwrap'); if (!wrap) return;
    wrap.classList.add('is-unlocked');
    var bar = $('#unlocked-bar'); if (bar) bar.hidden = false;
    var meta = $('#unlocked-meta'); if (meta) meta.textContent = info.name + ' · ' + fmtKSTShort(info.at);
    var gate = $('#gate'); if (gate) gate.hidden = true;
    syncInquiryButton(l);
    toast('잠금 풀림 — 풀 스펙 열렸어요');
  }

  function syncInquiryButton(l) {
    var btn = $('#btn-inquiry'); if (!btn) return;
    var sent = null;
    for (var i = 0; i < state.inquiries.length; i++) if (state.inquiries[i].listingId === l.id) sent = state.inquiries[i];
    var unlocked = !!state.unlocked[l.id];
    btn.classList.remove('btn--ink', 'btn--sig', 'btn--done');
    if (sent) {
      btn.disabled = true;
      btn.classList.add('btn--ink', 'btn--done');
      btn.textContent = '신청 저장됨 ✓ (' + fmtKSTShort(sent.at) + ')';
    } else if (unlocked) {
      btn.disabled = false;
      btn.classList.add(l.mode === 'buy' ? 'btn--ink' : 'btn--sig');
      btn.innerHTML = (l.mode === 'buy' ? '인수 문의 보내기' : '바통 터치 신청 보내기') + ' <span class="arr" aria-hidden="true">→</span>';
    } else {
      btn.disabled = true;
      btn.classList.add('btn--ink');
      btn.textContent = '잠금 풀면 문의할 수 있어요';
    }
  }

  function sendInquiry() {
    if (!activeDetail) return;
    var l = activeDetail;
    var info = state.unlocked[l.id];
    if (!info) return;
    for (var i = 0; i < state.inquiries.length; i++) if (state.inquiries[i].listingId === l.id) return;
    var inq = {
      id: 'inq-' + Date.now().toString(36),
      listingId: l.id, title: l.title, no: l.no, category: l.category,
      terms: termsText(l), name: info.name, portfolio: info.portfolio,
      at: new Date().toISOString()
    };
    state.inquiries.unshift(inq);
    try { saveState(); }
    catch (e) { state.inquiries.shift(); toast('저장 공간이 부족해요. 브라우저 저장소를 비우고 다시 해보세요.'); return; }
    renderCounts();
    syncInquiryButton(l);
    $('#detail-note').textContent = '방금 내 신청 내역에 저장됨 (로컬) · 실제로 보내진 않음';
    toast('신청이 내 신청 내역에 저장됐어요 (로컬)');
  }

  /* ────────────── inquiries modal ────────────── */
  function renderInquiries() {
    var body = $('#inq-body');
    if (!state.inquiries.length) {
      body.innerHTML = '<div class="inq-empty"><p>아직 보낸 문의가 없습니다.<br>매물 카드를 열어 잠금을 풀고 문의를 보내 보세요.</p>' +
        '<button class="btn btn--line btn--sm" type="button" id="inq-go">매물 보러 가기</button></div>';
      var go = $('#inq-go');
      if (go) go.addEventListener('click', function () {
        closeModal($('#scrim-inq'));
        var sec = document.getElementById('listings');
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return;
    }
    body.innerHTML = state.inquiries.map(function (i) {
      return '<div class="inq-item">' +
        '<div class="inq-top"><span>NO.' + pad2(i.no) + ' · ' + esc(i.category) + '</span><span>' + fmtKSTShort(i.at) + '</span></div>' +
        '<div class="inq-title">' + esc(i.title) + '</div>' +
        '<div class="inq-who">' + esc(i.name) + ' · ' + esc(i.portfolio) + ' · ' + esc(i.terms) + '</div>' +
        '<button class="link-btn inq-act" type="button" data-inq-open="' + esc(i.listingId) + '">매물 다시 보기</button>' +
      '</div>';
    }).join('');
  }

  /* ────────────── submit form ────────────── */
  var counterUpdaters = [];
  function buildFormRadios() {
    $('#f-cat').innerHTML = FORM_CATS.map(function (c, i) {
      return '<label class="chip"><input type="radio" name="f-cat" value="' + esc(c) + '"' + (i === 0 ? ' checked' : '') + '><span>' + esc(c) + '</span></label>';
    }).join('');
    $('#f-proof').innerHTML = PROOF_TYPES.map(function (p) {
      return '<label class="chip"><input type="radio" name="f-proof" value="' + esc(p) + '"><span>' + esc(p) + '</span></label>';
    }).join('');
    $('#f-stage').innerHTML = STAGES.map(function (s) {
      return '<label class="chip"><input type="radio" name="f-stage" value="' + esc(s) + '"><span>' + esc(s) + '</span></label>';
    }).join('');
  }

  function readFile(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(String(fr.result)); };
      fr.onerror = function () { rej(fr.error); };
      fr.readAsDataURL(file);
    });
  }
  function shrinkImage(file) {
    return readFile(file).then(function (dataUrl) {
      return new Promise(function (res) {
        var img = new Image();
        img.onload = function () {
          try {
            var maxW = 960, scale = Math.min(1, maxW / (img.naturalWidth || maxW));
            var w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
            var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
            var ctx = cv.getContext('2d');
            ctx.fillStyle = '#F2EFE8'; ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            res(cv.toDataURL('image/jpeg', 0.82));
          } catch (e) { res(dataUrl); }
        };
        img.onerror = function () { res(dataUrl); };
        img.src = dataUrl;
      });
    });
  }

  function bindSubmitForm() {
    var form = $('#submit-form');
    form.addEventListener('input', function () {
      var fe = $('#form-err'); if (fe && !fe.hidden) { fe.hidden = true; fe.textContent = ''; }
    });

    [['#f-title', '#c-title', 48], ['#f-teaser', '#c-teaser', 140], ['#f-brief', '#c-brief', 700], ['#f-notes', '#c-notes', 300]].forEach(function (t) {
      var inp = $(t[0]), c = $(t[1]);
      var upd = function () { c.textContent = inp.value.length + ' / ' + t[2]; };
      inp.addEventListener('input', function () { inp.classList.remove('is-invalid'); upd(); });
      counterUpdaters.push(upd);
      upd();
    });

    $$('input[name="mode"]').forEach(function (r) {
      r.addEventListener('change', function () {
        var buy = $('input[name="mode"]:checked').value === 'buy';
        $('#panel-buy').hidden = !buy;
        $('#panel-touch').hidden = buy;
      });
    });

    var priceInput = $('#f-price');
    priceInput.addEventListener('input', function () {
      var digits = priceInput.value.replace(/\D/g, '').slice(0, 9);
      priceInput.value = digits ? Number(digits).toLocaleString('en-US') : '';
      priceInput.classList.remove('is-invalid');
    });

    var shareRange = $('#f-share'), shareNum = $('#share-num');
    shareRange.addEventListener('input', function () { shareNum.value = shareRange.value; });
    shareNum.addEventListener('input', function () {
      var v = parseInt(shareNum.value, 10);
      if (isNaN(v)) return;
      v = Math.max(5, Math.min(15, v));
      shareRange.value = v;
    });
    shareNum.addEventListener('blur', function () {
      var v = parseInt(shareNum.value, 10);
      if (isNaN(v)) v = 10;
      v = Math.max(5, Math.min(15, v));
      shareNum.value = v; shareRange.value = v;
    });

    var fileInput = $('#f-image');
    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { toast('이미지 파일만 붙일 수 있어요'); fileInput.value = ''; return; }
      if (file.size > 6 * 1024 * 1024) { toast('6MB 넘는 파일은 안 됩니다'); fileInput.value = ''; return; }
      shrinkImage(file).then(function (dataUrl) {
        pendingImage = dataUrl;
        $('#upload-img').src = dataUrl;
        $('#upload-prev').hidden = false;
        $('#c-img').textContent = Math.round(dataUrl.length / 1024) + 'KB · 960px';
      }).catch(function () {
        toast('이미지를 못 읽었어요. 다른 파일로 해보세요');
        fileInput.value = '';
      });
    });
    $('#upload-remove').addEventListener('click', function () {
      pendingImage = null; fileInput.value = '';
      $('#upload-prev').hidden = true; $('#upload-img').removeAttribute('src');
      $('#c-img').textContent = '없음';
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors();
      var title = $('#f-title').value.trim();
      var catEl = form.querySelector('input[name="f-cat"]:checked');
      var cat = catEl ? catEl.value : '';
      var stageEl = form.querySelector('input[name="f-stage"]:checked');
      var stage = stageEl ? stageEl.value : '';
      var teaser = $('#f-teaser').value.trim();
      var proofEl = form.querySelector('input[name="f-proof"]:checked');
      var proof = proofEl ? proofEl.value : '';
      var brief = $('#f-brief').value.trim();
      var notes = $('#f-notes').value.trim();
      var modeEl = form.querySelector('input[name="mode"]:checked');
      var mode = modeEl ? modeEl.value : 'buy';
      var price = 0, share = 0;

      if (title.length < 4) return showFormError('제목을 4자 이상 적어 주세요.', 'title');
      if (!cat) return showFormError('분야를 골라 주세요.', 'cat');
      if (!stage) return showFormError('진행 단계를 골라 주세요.', 'stage');
      if (teaser.length < 10) return showFormError('티저를 10자 이상 적어 주세요. 두세 줄이면 충분합니다.', 'teaser');
      if (!proof) return showFormError('증빙 유형을 골라 주세요.', 'proof');
      if (brief.length < 20) return showFormError('풀 스펙을 20자 이상 적어 주세요.', 'brief');
      if (mode === 'buy') {
        price = parseInt(String($('#f-price').value).replace(/\D/g, ''), 10) || 0;
        if (price < 10000) return showFormError('인수 가격은 10,000원 이상으로 적어 주세요.', 'mode');
        if (price > 99000000) return showFormError('인수 가격은 99,000,000원까지만 됩니다.', 'mode');
      } else {
        share = parseInt(shareNum.value, 10);
        if (isNaN(share) || share < 5 || share > 15) return showFormError('수익 지분은 5–15% 사이로 정해 주세요.', 'mode');
      }

      var btn = $('#btn-submit-listing');
      var prev = btn.innerHTML;
      btn.disabled = true; btn.textContent = '등록 증명 계산 중…';

      var now = new Date().toISOString();
      var listing = {
        id: 'u-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 46656).toString(36),
        no: SEED_LISTINGS.length + state.listings.length + 1,
        demo: false, owner: '나',
        title: title, category: cat, stage: stage, teaser: teaser, proofType: proof,
        brief: brief, notes: notes, mode: mode,
        createdAt: now
      };
      if (mode === 'buy') listing.price = price; else listing.share = share;
      if (pendingImage) listing.image = pendingImage;

      sha256Hex(canonicalString(listing)).then(function (hash) {
        listing.hash = hash;
        state.listings.unshift(listing);
        try { saveState(); }
        catch (err) {
          state.listings.shift();
          btn.disabled = false; btn.innerHTML = prev;
          showFormError('브라우저 저장 공간이 부족해요. 첨부 이미지를 빼고 다시 올려 주세요.', 'image');
          return;
        }
        lastSubmittedId = listing.id;
        // reset the form
        form.reset();
        pendingImage = null; fileInput.value = '';
        $('#upload-prev').hidden = true; $('#upload-img').removeAttribute('src');
        $('#c-img').textContent = '없음';
        counterUpdaters.forEach(function (u) { u(); });
        $('#panel-buy').hidden = false; $('#panel-touch').hidden = true;
        shareNum.value = 10; shareRange.value = 10;
        btn.disabled = false; btn.innerHTML = prev;

        closeModal($('#scrim-submit'));
        filter.cat = '전체'; filter.mode = '전체';
        highlightId = listing.id;
        renderCounts(); syncFilterUI(); renderGrid();
        setTimeout(function () {
          var el = document.querySelector('.card[data-id="' + listing.id + '"]');
          if (el) el.classList.remove('is-new');
          if (highlightId === listing.id) highlightId = null;
        }, 4000);
        showReceipt(listing);
      });
    });
  }

  function clearErrors() {
    $$('.field.is-invalid', $('#submit-form')).forEach(function (el) { el.classList.remove('is-invalid'); });
    var err = $('#form-err'); err.hidden = true; err.textContent = '';
  }
  function showFormError(msg, fieldName) {
    var err = $('#form-err');
    err.textContent = msg; err.hidden = false;
    if (fieldName) {
      var f = $('#submit-form').querySelector('[data-field="' + fieldName + '"]');
      if (f) {
        f.classList.add('is-invalid');
        var inp = f.querySelector('input:not([type="radio"]), textarea');
        if (inp) { inp.focus({ preventScroll: true }); f.scrollIntoView({ block: 'center' }); }
        else f.scrollIntoView({ block: 'center' });
      }
    }
  }

  /* ────────────── receipt ────────────── */
  function showReceipt(l) {
    $('#rc-body').innerHTML =
      '<div class="rc-head">' +
        '<div><div class="rc-no">NO.' + pad2(l.no) + ' · ' + esc(l.category) + '</div><h3 class="rc-title">' + esc(l.title) + '</h3></div>' +
        '<span class="rc-stamp" aria-hidden="true">기록됨</span>' +
      '</div>' +
      '<div class="hashbox">' +
        '<div class="hashbox__k"><span>최초 등록 증명 <em>· sha256</em></span><button class="mini-btn" type="button" id="rc-copy">지문 복사</button></div>' +
        '<code>' + esc(l.hash) + '</code>' +
      '</div>' +
      '<dl class="meta">' +
        '<div><dt>기록 시각</dt><dd>' + fmtKST(l.createdAt) + '</dd></div>' +
        '<div><dt>진행 단계</dt><dd>' + esc(stageOf(l)) + '</dd></div>' +
        '<div><dt>증명 대상</dt><dd>제목 · 분야 · 진행 단계 · 증빙 유형 · 거래 조건 · 티저 · 풀 스펙 · 작업 노트 · 시각</dd></div>' +
        '<div><dt>거래 조건</dt><dd>' + esc(termsText(l)) + '</dd></div>' +
      '</dl>' +
      '<p class="rc-note">위 항목을 한 줄로 묶어 지문(sha256)을 계산했습니다. 상세 화면에서 ‘다시 검증’을 누르면 같은 값이 나오는지 확인할 수 있어요. 이 기록은 이 브라우저에만 저장됩니다.</p>';
    var cp = $('#rc-copy');
    if (cp) cp.addEventListener('click', function () { copyText(l.hash); toast('지문 복사됨'); });
    openModal('scrim-receipt', null);
  }

  /* ────────────── reset local data ────────────── */
  var resetArmed = false, resetTimer = null;
  function bindReset() {
    var btn = $('#btn-reset-local');
    btn.addEventListener('click', function () {
      if (!resetArmed) {
        resetArmed = true;
        btn.textContent = '한 번 더 누르면 전부 지웁니다';
        resetTimer = setTimeout(function () { resetArmed = false; btn.textContent = '내 로컬 데이터 지우기'; }, 3200);
        return;
      }
      clearTimeout(resetTimer); resetArmed = false;
      btn.textContent = '내 로컬 데이터 지우기';
      state = { listings: [], inquiries: [], unlocked: {}, identity: null };
      try { localStorage.removeItem(LS_KEY); localStorage.removeItem(LS_KEY_V1); } catch (e) {}
      renderCounts(); renderGrid();
      toast('내 로컬 데이터를 지웠어요');
    });
  }

  /* ────────────── global wiring ────────────── */
  function init() {
    loadState();
    buildFilters();
    buildFormRadios();
    bindSubmitForm();
    bindReset();
    renderCounts(); syncFilterUI(); renderGrid();

    var ticket = $('#ticket-hash');
    if (ticket && SEED_LISTINGS[0]) {
      ticket.textContent = 'sha256 ' + SEED_LISTINGS[0].hash.slice(0, 4) + '…' + SEED_LISTINGS[0].hash.slice(-4);
    }

    // open detail from cards
    $('#grid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-open]');
      if (b) openDetail(b.dataset.open, b);
    });

    // detail: copy hash / re-verify hash (delegated, scroll container persists)
    $('#detail-scroll').addEventListener('click', function (e) {
      if (!activeDetail) return;
      var l = activeDetail;
      if (e.target.closest('#hash-copy')) {
        copyText(l.hash);
        toast('지문 복사됨');
      }
      if (e.target.closest('#hash-verify')) {
        var out = $('#hash-out');
        if (!out) return;
        out.textContent = '계산 중…'; out.className = 'verify-out';
        sha256Hex(canonicalString(l)).then(function (h) {
          if (h === l.hash) { out.textContent = '✓ 일치'; out.className = 'verify-out ok'; toast('등록 증명 일치 — 기록된 내용 그대로'); }
          else { out.textContent = '✗ 불일치'; out.className = 'verify-out bad'; }
        });
      }
    });

    // detail inquiry button
    $('#btn-inquiry').addEventListener('click', sendInquiry);

    // inquiries modal
    $('#btn-inquiries').addEventListener('click', function (e) {
      renderInquiries();
      openModal('scrim-inq', e.currentTarget);
    });
    $('#inq-body').addEventListener('click', function (e) {
      var b = e.target.closest('[data-inq-open]');
      if (!b) return;
      var id = b.dataset.inqOpen;
      closeModal($('#scrim-inq'));
      setTimeout(function () { openDetail(id, null); }, 190);
    });

    // submit modal openers
    function openSubmit(trigger) {
      openModal('scrim-submit', trigger);
      if (window.matchMedia('(min-width: 720px)').matches) {
        setTimeout(function () { var t = $('#f-title'); if (t) t.focus({ preventScroll: true }); }, 80);
      }
    }
    $('#btn-open-submit').addEventListener('click', function (e) { openSubmit(e.currentTarget); });
    $('#hero-submit').addEventListener('click', function (e) { openSubmit(e.currentTarget); });

    // receipt: view my listing
    $('#rc-view').addEventListener('click', function () {
      var l = lastSubmittedId ? listingById(lastSubmittedId) : null;
      closeModal($('#scrim-receipt'));
      if (l) setTimeout(function () { openDetail(l.id, null); }, 190);
    });

    // close buttons + backdrop
    document.addEventListener('click', function (e) {
      var c = e.target.closest('[data-close]');
      if (c) { var sc = c.closest('.scrim'); if (sc) closeModal(sc); return; }
      if (e.target && e.target.classList && e.target.classList.contains('scrim')) closeModal(e.target);
    });

    // ESC + focus trap
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if (openStack.length) { e.preventDefault(); closeTop(); } return; }
      if (e.key === 'Tab' && openStack.length) {
        var scrim = openStack[openStack.length - 1].scrim;
        var sheet = scrim.querySelector('.sheet');
        var f = $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])', scrim).filter(function (el) {
          return el.offsetParent !== null || el === document.activeElement;
        });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        var active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || active === sheet || !scrim.contains(active)) { e.preventDefault(); last.focus(); }
        } else {
          if (active === last || !scrim.contains(active)) { e.preventDefault(); first.focus(); }
        }
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
