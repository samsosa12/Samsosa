/* ══════════════════════════════════════════════════════════════
   BATON — inline SVG artwork (400×225, 16:9)
   Hand-wobbled, xerox / riso-print style thumbnails for the six demo
   listings. Two ink colours max (ink + vermilion on paper, or reversed),
   uneven strokes, halftone dots, slightly mis-registered overprints.
   No gradients, no glow, no glossy vector illustration.
   Every function takes an optional suffix `u` so element ids stay
   unique when the same artwork appears in a card and in the modal.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var MONO = "'JetBrains Mono VF', ui-monospace, Menlo, monospace";
  var BOTH = "'JetBrains Mono VF', 'Pretendard Variable', 'Noto Sans KR', sans-serif";
  var KR = "'Pretendard Variable', Pretendard, 'Noto Sans KR', sans-serif";
  var INK = '#171715', PAPER = '#EFEAE0', SIG = '#D6400E', NIGHT = '#1A1915';

  /* deterministic pseudo-random so a listing always draws the same */
  function rng(seed) {
    var t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function F(n) { return Math.round(n * 10) / 10; }

  /* wobbly line between two points */
  function rLine(x1, y1, x2, y2, a, r) {
    var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L, ny = dx / L;
    function j() { return (r() - 0.5) * 2 * a; }
    var c1x = x1 + dx * 0.3 + nx * j(), c1y = y1 + dy * 0.3 + ny * j();
    var c2x = x1 + dx * 0.7 + nx * j(), c2y = y1 + dy * 0.7 + ny * j();
    return 'M' + F(x1) + ' ' + F(y1) + ' C' + F(c1x) + ' ' + F(c1y) + ' ' + F(c2x) + ' ' + F(c2y) + ' ' + F(x2) + ' ' + F(y2);
  }

  /* wobbly rectangle, corners slightly overshoot like a marker stroke */
  function rRect(x, y, w, h, a, r, over) {
    over = over == null ? 2 : over;
    return rLine(x - over, y, x + w + over, y, a, r) + ' ' +
      rLine(x + w, y - over, x + w, y + h + over, a, r) + ' ' +
      rLine(x + w + over, y + h, x - over, y + h, a, r) + ' ' +
      rLine(x, y + h + over, x, y - over, a, r);
  }

  /* wobbly, slightly open circle (hand-drawn) */
  function rCircle(cx, cy, rr, a, r) {
    var N = 9, s = r() * Math.PI * 2, e = s + Math.PI * 2 - 0.35, pts = [], i, ang, rad;
    for (i = 0; i <= N; i++) {
      ang = s + (e - s) * i / N;
      rad = rr * (1 + (r() - 0.5) * a * 2);
      pts.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad]);
    }
    var d = 'M' + F(pts[0][0]) + ' ' + F(pts[0][1]);
    for (i = 1; i < N; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += ' Q' + F(pts[i][0]) + ' ' + F(pts[i][1]) + ' ' + F(mx) + ' ' + F(my);
    }
    return d + ' L' + F(pts[N][0]) + ' ' + F(pts[N][1]);
  }

  /* lumpy clay blob */
  function blob(cx, cy, rr, r) {
    var N = 7, pts = [], i, ang, rad;
    for (i = 0; i < N; i++) {
      ang = (i / N) * Math.PI * 2 + r() * 0.5;
      rad = rr * (0.8 + r() * 0.4);
      pts.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad]);
    }
    var p0 = pts[N - 1], q0 = pts[0];
    var d = 'M' + F((p0[0] + q0[0]) / 2) + ' ' + F((p0[1] + q0[1]) / 2);
    for (i = 0; i < N; i++) {
      var p = pts[i], q = pts[(i + 1) % N];
      d += ' Q' + F(p[0]) + ' ' + F(p[1]) + ' ' + F((p[0] + q[0]) / 2) + ' ' + F((p[1] + q[1]) / 2);
    }
    return d + ' Z';
  }

  function halftone(id, color, size, rad, op) {
    return '<pattern id="' + id + '" width="' + size + '" height="' + size + '" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + rad + '" fill="' + color + '" fill-opacity="' + op + '"/></pattern>';
  }

  function stamp(x, y, text, color, u, rot) {
    return '<g transform="rotate(' + rot + ' ' + x + ' ' + y + ')">' +
      '<rect x="' + x + '" y="' + y + '" width="' + (text.length * 13 + 14) + '" height="22" fill="none" stroke="' + color + '" stroke-width="2"/>' +
      '<text x="' + (x + (text.length * 13 + 14) / 2) + '" y="' + (y + 15.5) + '" text-anchor="middle" font-family="' + KR + '" font-weight="800" font-size="11.5" letter-spacing="2" fill="' + color + '">' + text + '</text>' +
    '</g>';
  }

  /* ── 01 심야 수족관 — night poster ─────────────────────────── */
  function nightTank(u) {
    u = u || '';
    var r = rng(11), id = 'nt' + u;
    function fish(x, y, s, dir, fill, eye) {
      return '<g transform="translate(' + x + ' ' + y + ') scale(' + (dir * s) + ' ' + s + ')">' +
        '<path d="M-24 0 C-12 -13 10 -14 24 0 C10 12 -12 13 -24 0 Z" fill="' + fill + '"/>' +
        '<path d="M-23 0 L-42 -12 L-42 12 Z" fill="' + fill + '"/>' +
        '<circle cx="12" cy="-3" r="2.3" fill="' + eye + '"/>' +
      '</g>';
    }
    var bub = '';
    [[236, 150, 4], [248, 134, 3], [240, 120, 2.2], [270, 118, 2]].forEach(function (c) {
      bub += '<path d="' + rCircle(c[0], c[1], c[2], 0.08, r) + '" fill="none" stroke="' + PAPER + '" stroke-opacity=".55" stroke-width="1.4"/>';
    });
    return '<svg class="art" viewBox="0 0 400 225" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img" aria-label="심야 수족관 — 야간 수조에 물고기가 헤엄치는 삽화">' +
      '<defs>' + halftone(id, PAPER, 7, 1.7, .3) + '</defs>' +
      '<rect width="400" height="225" fill="' + NIGHT + '"/>' +
      '<circle cx="316" cy="58" r="30" fill="url(#' + id + ')"/>' +
      '<path d="' + rCircle(316, 58, 30, 0.03, r) + '" fill="none" stroke="' + PAPER + '" stroke-opacity=".4" stroke-width="1.4"/>' +
      /* stencilled clock, orange copy offset behind */
      '<text x="48" y="69" font-family="' + MONO + '" font-weight="800" font-size="38" letter-spacing="-1" fill="' + SIG + '">02:00</text>' +
      '<text x="45" y="66" font-family="' + MONO + '" font-weight="800" font-size="38" letter-spacing="-1" fill="' + PAPER + '">02:00</text>' +
      '<text x="46" y="88" font-family="' + KR + '" font-weight="700" font-size="12" fill="' + SIG + '">매일 새벽 2시 · 90초만 열림</text>' +
      /* tank frame */
      '<path d="' + rRect(26, 98, 348, 104, 1.6, r, 3) + '" fill="none" stroke="' + PAPER + '" stroke-width="2.2"/>' +
      '<path d="' + rLine(28, 117, 372, 117, 1, r) + '" fill="none" stroke="' + PAPER + '" stroke-opacity=".4" stroke-width="1.2" stroke-dasharray="4 6"/>' +
      fish(122, 148, 1.12, 1, SIG, NIGHT) +
      fish(244, 172, 0.86, -1, PAPER, NIGHT) +
      fish(206, 124, 0.58, 1, SIG, NIGHT) +
      '<g opacity=".55">' + fish(310, 150, 0.62, -1, PAPER, NIGHT) + '</g>' +
      bub +
      /* seabed scribble */
      '<path d="M28 190 Q90 180 150 189 T270 184 T372 188" fill="none" stroke="' + PAPER + '" stroke-opacity=".35" stroke-width="1.4"/>' +
      '<text x="28" y="219" font-family="' + BOTH + '" font-size="9.5" fill="' + PAPER + '" fill-opacity=".55">스크립트 420줄 · 데모 영상 있음</text>' +
      '<text x="372" y="219" text-anchor="end" font-family="' + BOTH + '" font-size="9.5" fill="' + SIG + '">로블록스 · 코어 루프</text>' +
    '</svg>';
  }

  /* ── 02 한강 다리 위 — trap loop, paper ────────────────────── */
  function trapBeat(u) {
    u = u || '';
    var r = rng(23);
    var rows = ['x.....x...x.....', '....x.......x...', 'x.x.x.x.x.x.x.x.', 'x......x..x...x.'];
    var x0 = 24, y0 = 64, step = 19, cell = 14, i, j, cells = '', grid = '';

    for (i = 0; i <= 16; i++) {
      grid += '<path d="' + rLine(x0 + i * step - 2.5, y0 - 5, x0 + i * step - 2.5, y0 + 4 * step - 2, 0.8, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".16" stroke-width="1"/>';
    }
    for (j = 0; j < 4; j++) {
      for (i = 0; i < 16; i++) {
        if (rows[j].charAt(i) !== 'x') continue;
        var x = x0 + i * step, y = y0 + j * step, rot = (r() - 0.5) * 7;
        var hot = (j === 0 || j === 3);
        var cx = x + cell / 2, cy = y + cell / 2;
        if (hot) {
          cells += '<rect x="' + F(x + 2) + '" y="' + F(y + 2) + '" width="' + cell + '" height="' + cell + '" fill="' + SIG + '" fill-opacity=".85" transform="rotate(' + F(rot) + ' ' + cx + ' ' + cy + ')"/>';
        }
        cells += '<rect x="' + F(x) + '" y="' + F(y) + '" width="' + cell + '" height="' + cell + '" fill="' + INK + '" transform="rotate(' + F(rot) + ' ' + cx + ' ' + cy + ')"/>';
      }
    }
    var bars = '';
    for (i = 0; i < 42; i++) {
      var bx = 24 + i * 8.35;
      var h = 7 + Math.abs(Math.sin(i * 0.7)) * 10 + Math.abs(Math.cos(i * 1.9)) * 15 * (i % 7 === 3 ? 1.25 : 1);
      var hotBar = (i >= 19 && i <= 22);
      bars += '<rect x="' + F(bx) + '" y="' + F(180 - h / 2) + '" width="' + F(4 + r() * 2.4) + '" height="' + F(h) + '" fill="' + (hotBar ? SIG : INK) + '" transform="rotate(' + F((r() - 0.5) * 3) + ' ' + F(bx) + ' 180)"/>';
    }
    return '<svg class="art" viewBox="0 0 400 225" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img" aria-label="트랩 비트 4마디 — 손으로 찍은 16스텝 그리드와 파형">' +
      '<rect width="400" height="225" fill="' + PAPER + '"/>' +
      grid + cells +
      '<text x="46" y="52" font-family="' + MONO + '" font-weight="800" font-size="30" letter-spacing="-1" fill="' + INK + '">140</text>' +
      '<text x="110" y="39" font-family="' + MONO + '" font-weight="700" font-size="10" fill="' + INK + '">BPM</text>' +
      '<text x="110" y="52" font-family="' + MONO + '" font-weight="700" font-size="10" fill="' + SIG + '">Fm · 16STEP</text>' +
      '<text x="340" y="36" text-anchor="end" font-family="' + KR + '" font-weight="700" font-size="13.5" fill="' + INK + '">‘한강 다리 위’ 4마디</text>' +
      '<text x="340" y="50" text-anchor="end" font-family="' + MONO + '" font-size="9" fill="' + INK + '" fill-opacity=".55">TRAP LOOP / STEREO WAV</text>' +
      '<path d="' + rLine(22, 58, 378, 58, 1, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".5" stroke-width="1.3"/>' +
      '<path d="' + rLine(22, 146, 378, 146, 1, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".3" stroke-width="1" stroke-dasharray="3 5"/>' +
      bars +
      '<path d="' + rCircle(200, 176, 38, 0.07, r) + '" fill="none" stroke="' + SIG + '" stroke-width="2.6"/>' +
      '<text x="24" y="218" font-family="' + BOTH + '" font-size="9.5" fill="' + INK + '" fill-opacity=".6">808 · 스네어 · 하이햇 16분</text>' +
      '<text x="378" y="218" text-anchor="end" font-family="' + BOTH + '" font-size="9.5" fill="' + INK + '" fill-opacity=".6">스템 4 + MIDI</text>' +
    '</svg>';
  }

  /* ── 03 STORK-2 — pencil sketch on paper ───────────────────── */
  function droneBlueprint(u) {
    u = u || '';
    var r = rng(37);
    var cx = 200, cy = 118, R = [[104, 56], [296, 56], [104, 180], [296, 180]];
    var arms = '', rotors = '';
    R.forEach(function (p, i) {
      arms += '<path d="' + rLine(cx, cy, p[0], p[1], 2.2, r) + '" fill="none" stroke="' + INK + '" stroke-width="2"/>';
      arms += '<path d="' + rLine(cx + 2, cy + 2, p[0] + 2, p[1] + 2, 2.6, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".4" stroke-width="1.2"/>';
      rotors += '<path d="' + rCircle(p[0], p[1], 30, 0.05, r) + '" fill="none" stroke="' + INK + '" stroke-width="2"/>';
      rotors += '<path d="' + rCircle(p[0], p[1], 31, 0.07, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".4" stroke-width="1.1"/>';
      rotors += '<path d="' + rLine(p[0] - 27, p[1], p[0] + 27, p[1], 3, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".5" stroke-width="1.3"/>';
      rotors += '<path d="' + rLine(p[0], p[1] - 27, p[0], p[1] + 27, 3, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".5" stroke-width="1.3"/>';
      rotors += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6.5" fill="' + INK + '"/>';
      if (i === 3) {
        rotors += '<path d="' + rCircle(p[0], p[1], 39, 0.05, r) + '" fill="none" stroke="' + SIG + '" stroke-width="3"/>';
        rotors += '<path d="' + rCircle(p[0], p[1], 43, 0.08, r) + '" fill="none" stroke="' + SIG + '" stroke-opacity=".5" stroke-width="1.6"/>';
      }
    });
    var hatch = '';
    for (var i = 0; i < 5; i++) {
      hatch += '<path d="' + rLine(176 + i * 9, 136, 190 + i * 9, 104, 1, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".45" stroke-width="1.1"/>';
    }
    return '<svg class="art" viewBox="0 0 400 225" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img" aria-label="STORK-2 배달 드론 — 연필로 그린 탑뷰 도면 스케치">' +
      '<rect width="400" height="225" fill="' + PAPER + '"/>' +
      '<g opacity=".9">' + arms + rotors + '</g>' +
      '<path d="' + rRect(170, 98, 60, 40, 1.2, r, 3) + '" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      hatch +
      '<rect x="190" y="109" width="20" height="18" fill="' + SIG + '"/>' +
      '<rect x="190" y="109" width="20" height="18" fill="none" stroke="' + INK + '" stroke-width="1.4"/>' +
      /* hand dimension line */
      '<path d="' + rLine(104, 211, 296, 211, 1.2, r) + '" fill="none" stroke="' + INK + '" stroke-width="1.3"/>' +
      '<path d="M104 205 V217 M296 205 V217" stroke="' + INK + '" stroke-width="1.3"/>' +
      '<rect x="166" y="203" width="68" height="15" fill="' + PAPER + '"/>' +
      '<text x="200" y="214" text-anchor="middle" font-family="' + MONO + '" font-weight="700" font-size="10" fill="' + INK + '">480 mm</text>' +
      '<text x="46" y="40" font-family="' + MONO + '" font-weight="800" font-size="18" letter-spacing="1.5" fill="' + INK + '">STORK-2</text>' +
      '<text x="46" y="55" font-family="' + KR + '" font-weight="600" font-size="11.5" fill="' + INK + '" fill-opacity=".72">접이식 배달 드론 · 탑뷰 도면</text>' +
      '<text x="378" y="220" text-anchor="end" font-family="' + BOTH + '" font-size="9.5" fill="' + INK + '" fill-opacity=".6">도면 3장 + 색 4개 · 모델링 전</text>' +
      stamp(288, 18, '초안', SIG, u, -5) +
    '</svg>';
  }

  /* ── 04 갈아타 — commute tool, marker sketch on paper ──────── */
  function transferApp(u) {
    u = u || '';
    var r = rng(53);
    return '<svg class="art" viewBox="0 0 400 225" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img" aria-label="갈아타 — 환승 남은 시간을 알려 주는 미니 앱 화면 스케치">' +
      '<rect width="400" height="225" fill="' + PAPER + '"/>' +
      /* phone */
      '<path d="' + rRect(28, 18, 112, 190, 1.4, r, 3) + '" fill="#F8F5EE" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="' + rLine(64, 29, 104, 29, 1, r) + '" fill="none" stroke="' + INK + '" stroke-width="3"/>' +
      '<text x="46" y="68" font-family="' + MONO + '" font-weight="800" font-size="20" fill="' + INK + '">08:12</text>' +
      '<text x="46" y="80" font-family="' + KR + '" font-weight="600" font-size="9" fill="' + INK + '" fill-opacity=".6">수요일 · 출근</text>' +
      '<path d="' + rRect(44, 90, 82, 46, 1.2, r, 2) + '" fill="' + SIG + '"/>' +
      '<text x="52" y="113" font-family="' + MONO + '" font-weight="800" font-size="19" fill="' + INK + '">3분</text>' +
      '<text x="52" y="127" font-family="' + KR + '" font-weight="700" font-size="9" fill="' + INK + '">환승 여유 남음</text>' +
      '<path d="' + rLine(46, 150, 122, 150, 1, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".25" stroke-width="4"/>' +
      '<path d="' + rLine(46, 162, 100, 162, 1, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".25" stroke-width="4"/>' +
      '<path d="' + rRect(46, 176, 78, 18, 1, r, 1.5) + '" fill="none" stroke="' + INK + '" stroke-width="1.8"/>' +
      '<text x="85" y="188.5" text-anchor="middle" font-family="' + KR + '" font-weight="700" font-size="8.5" fill="' + INK + '">경로 저장</text>' +
      /* route, drawn like a thick marker */
      '<path d="' + rLine(170, 72, 240, 70, 3, r) + '" fill="none" stroke="' + INK + '" stroke-width="5.5" stroke-linecap="round"/>' +
      '<path d="' + rLine(240, 70, 238, 122, 3, r) + '" fill="none" stroke="' + INK + '" stroke-width="5.5" stroke-linecap="round"/>' +
      '<path d="' + rLine(240, 122, 364, 120, 3, r) + '" fill="none" stroke="' + SIG + '" stroke-width="5.5" stroke-linecap="round"/>' +
      '<path d="' + rCircle(190, 72, 6, 0.08, r) + '" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
      '<path d="' + rCircle(240, 121, 11, 0.06, r) + '" fill="' + SIG + '" stroke="' + INK + '" stroke-width="2.6"/>' +
      '<path d="' + rCircle(304, 121, 6, 0.08, r) + '" fill="' + PAPER + '" stroke="' + SIG + '" stroke-width="2.8"/>' +
      '<path d="' + rCircle(346, 121, 6, 0.08, r) + '" fill="' + PAPER + '" stroke="' + SIG + '" stroke-width="2.8"/>' +
      '<text x="170" y="58" font-family="' + KR + '" font-weight="700" font-size="10" fill="' + INK + '">신정네거리</text>' +
      '<text x="304" y="108" text-anchor="middle" font-family="' + KR + '" font-weight="700" font-size="10" fill="' + INK + '">여의도</text>' +
      '<text x="346" y="108" text-anchor="middle" font-family="' + KR + '" font-weight="700" font-size="10" fill="' + INK + '">노량진</text>' +
      '<text x="256" y="146" font-family="' + KR + '" font-weight="800" font-size="10" fill="' + SIG + '">여기서 환승</text>' +
      /* alert block */
      '<path d="' + rRect(166, 158, 210, 42, 1.4, r, 3) + '" fill="' + INK + '"/>' +
      '<circle cx="184" cy="179" r="4.5" fill="' + SIG + '"/>' +
      '<text x="197" y="183" font-family="' + KR + '" font-weight="700" font-size="11" fill="' + PAPER + '">환승 3분 앞당김 · 지금 출발</text>' +
      '<text x="166" y="38" font-family="' + BOTH + '" font-size="9.5" fill="' + INK + '" fill-opacity=".6">출근길 환승 알림 · 화면 5개</text>' +
      '<text x="166" y="218" font-family="' + BOTH + '" font-size="9.5" fill="' + INK + '" fill-opacity=".55">도착정보 API 키만 붙이면 됨</text>' +
    '</svg>';
  }

  /* ── 05 CLAY RING — screen print on vermilion ──────────────── */
  function clayRing(u) {
    u = u || '';
    var r = rng(71);
    function critter(cx, cy, rr, fill, eye, mouth) {
      var d = blob(cx, cy, rr, r);
      var ey = cy - rr * 0.18, ex = rr * 0.32;
      return '<path d="' + d + '" fill="' + fill + '"/>' +
        '<circle cx="' + F(cx - ex) + '" cy="' + F(ey) + '" r="' + F(rr * 0.14) + '" fill="' + eye + '"/>' +
        '<circle cx="' + F(cx + ex) + '" cy="' + F(ey) + '" r="' + F(rr * 0.14) + '" fill="' + eye + '"/>' +
        '<path d="M' + F(cx - rr * 0.22) + ' ' + F(cy + rr * 0.3) + ' Q' + F(cx) + ' ' + F(cy + rr * 0.48) + ' ' + F(cx + rr * 0.22) + ' ' + F(cy + rr * 0.3) + '" fill="none" stroke="' + mouth + '" stroke-width="2.2" stroke-linecap="round"/>';
    }
    return '<svg class="art" viewBox="0 0 400 225" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img" aria-label="CLAY RING — 찰흙 덩이 다섯 개가 놓인 링과 시상대">' +
      '<rect width="400" height="225" fill="' + SIG + '"/>' +
      '<path d="' + rCircle(200, 106, 64, 0.04, r) + '" fill="none" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="' + rCircle(200, 106, 66, 0.05, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".4" stroke-width="1.3"/>' +
      '<path d="' + rCircle(200, 106, 86, 0.03, r) + '" fill="none" stroke="' + INK + '" stroke-width="1.6" stroke-dasharray="1 8" stroke-linecap="round"/>' +
      /* crown over the winner */
      '<path d="M182 32 L188 46 L200 36 L212 46 L218 32 L211 36 L200 22 L189 36 Z" fill="' + INK + '"/>' +
      critter(200, 52, 22, INK, SIG, SIG) +
      critter(264, 106, 19, PAPER, INK, INK) +
      critter(136, 106, 20, INK, SIG, SIG) +
      critter(166, 160, 18, PAPER, INK, INK) +
      critter(234, 160, 19, INK, SIG, SIG) +
      /* podium */
      '<rect x="186" y="186" width="28" height="26" fill="' + INK + '"/>' +
      '<rect x="152" y="195" width="30" height="17" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.8"/>' +
      '<rect x="218" y="199" width="30" height="13" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.8"/>' +
      '<text x="200" y="204" text-anchor="middle" font-family="' + MONO + '" font-weight="800" font-size="11" fill="' + PAPER + '">1</text>' +
      '<text x="167" y="208" text-anchor="middle" font-family="' + MONO + '" font-weight="800" font-size="10" fill="' + INK + '">2</text>' +
      '<text x="233" y="210" text-anchor="middle" font-family="' + MONO + '" font-weight="800" font-size="10" fill="' + INK + '">3</text>' +
      '<path d="' + rLine(22, 213, 378, 213, 1, r) + '" fill="none" stroke="' + INK + '" stroke-width="2"/>' +
      '<text x="46" y="33" font-family="' + MONO + '" font-weight="800" font-size="15" letter-spacing="1.5" fill="' + INK + '">CLAY RING</text>' +
      '<text x="46" y="48" font-family="' + KR + '" font-weight="700" font-size="10.5" fill="' + INK + '">괴짜 조형 대회 · 손글씨 기획 노트</text>' +
      '<rect x="284" y="16" width="56" height="20" fill="' + INK + '"/>' +
      '<text x="312" y="30" text-anchor="middle" font-family="' + MONO + '" font-weight="700" font-size="9.5" letter-spacing="1" fill="' + SIG + '">90 SEC</text>' +
      '<text x="378" y="222" text-anchor="end" font-family="' + BOTH + '" font-size="9" fill="' + INK + '" fill-opacity=".8">점수 = 조형 70 + 투표 30</text>' +
    '</svg>';
  }

  /* ── 06 한옥 24 — night cut-out poster ─────────────────────── */
  function hanok24(u) {
    u = u || '';
    var r = rng(89), stars = '', i;
    for (i = 0; i < 14; i++) {
      stars += '<circle cx="' + F(14 + r() * 372) + '" cy="' + F(8 + r() * 60) + '" r="' + F(0.8 + r() * 1.1) + '" fill="' + PAPER + '" fill-opacity="' + F(0.25 + r() * 0.4) + '"/>';
    }
    var tiles = '';
    for (i = 0; i < 9; i++) {
      var tx = 122 + i * 19.5;
      tiles += '<path d="' + rLine(tx, 95, tx + 5, 104, 0.8, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".5" stroke-width="1.2"/>';
    }
    return '<svg class="art" viewBox="0 0 400 225" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img" aria-label="한옥 24 — 밤에 불 켜진 한옥 편의점 포스터">' +
      '<rect width="400" height="225" fill="' + NIGHT + '"/>' +
      stars +
      /* moon with orange mis-registered copy */
      '<circle cx="322" cy="54" r="20" fill="' + SIG + '"/>' +
      '<circle cx="317" cy="50" r="20" fill="' + PAPER + '"/>' +
      /* low roofs silhouette */
      '<path d="M0 204 V188 L22 176 L46 188 L58 180 L76 192 V204 Z" fill="' + PAPER + '" fill-opacity=".13"/>' +
      '<path d="M400 204 V182 L380 172 L360 184 L348 178 L332 190 V204 Z" fill="' + PAPER + '" fill-opacity=".13"/>' +
      /* hanok roof: paper cut with flared eaves */
      '<path d="M112 84 H288 L354 112 L342 126 Q300 121 292 102 H108 Q100 121 58 126 L46 112 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/>' +
      tiles +
      '<circle cx="110" cy="84" r="4.5" fill="' + INK + '"/><circle cx="290" cy="84" r="4.5" fill="' + INK + '"/>' +
      /* facade */
      '<rect x="94" y="118" width="212" height="86" fill="#DCD4C2" stroke="' + INK + '" stroke-width="1.8"/>' +
      /* orange awning (slightly off-register) */
      '<rect x="104" y="131" width="192" height="12" fill="' + SIG + '"/>' +
      '<path d="' + rLine(104, 143, 296, 143, 0.6, r) + '" fill="none" stroke="' + INK + '" stroke-width="1.4"/>' +
      /* 24 sign box */
      '<rect x="106" y="151" width="42" height="42" fill="' + INK + '"/>' +
      '<text x="127" y="179" text-anchor="middle" font-family="' + MONO + '" font-weight="800" font-size="19" fill="' + SIG + '">24</text>' +
      /* glass door */
      '<rect x="160" y="151" width="78" height="53" fill="#F8F5EE" stroke="' + INK + '" stroke-width="1.8"/>' +
      '<line x1="199" y1="151" x2="199" y2="204" stroke="' + INK + '" stroke-width="1.4"/>' +
      '<line x1="192" y1="176" x2="192" y2="188" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<line x1="206" y1="176" x2="206" y2="188" stroke="' + INK + '" stroke-width="2.2"/>' +
      /* lit window */
      '<rect x="250" y="151" width="44" height="36" fill="' + SIG + '" stroke="' + INK + '" stroke-width="1.8"/>' +
      '<line x1="250" y1="163" x2="294" y2="163" stroke="' + INK + '" stroke-width="1.3"/>' +
      '<line x1="250" y1="175" x2="294" y2="175" stroke="' + INK + '" stroke-width="1.3"/>' +
      '<line x1="272" y1="151" x2="272" y2="187" stroke="' + INK + '" stroke-width="1.3"/>' +
      '<text x="272" y="199" text-anchor="middle" font-family="' + MONO + '" font-size="8" letter-spacing="1" fill="' + INK + '" fill-opacity=".75">OPEN 24H</text>' +
      /* lantern */
      '<line x1="60" y1="124" x2="60" y2="136" stroke="' + PAPER + '" stroke-opacity=".7" stroke-width="1.5"/>' +
      '<circle cx="60" cy="143" r="7" fill="' + SIG + '"/>' +
      '<path d="' + rLine(22, 205, 378, 205, 0.8, r) + '" fill="none" stroke="' + PAPER + '" stroke-opacity=".45" stroke-width="1.3"/>' +
      '<text x="46" y="32" font-family="' + MONO + '" font-weight="800" font-size="15" letter-spacing="1.5" fill="' + PAPER + '">HANOK 24</text>' +
      '<text x="46" y="47" font-family="' + KR + '" font-weight="600" font-size="10.5" fill="' + PAPER + '" fill-opacity=".7">한옥 편의점 디오라마 · 블렌더 씬</text>' +
      '<text x="20" y="220" font-family="' + BOTH + '" font-size="9.5" fill="' + PAPER + '" fill-opacity=".55">1분 회전 영상 · 4K 스틸 3장</text>' +
      '<text x="340" y="32" text-anchor="end" font-family="' + MONO + '" font-size="9.5" fill="' + PAPER + '" fill-opacity=".55">EVENING / 42K POLY</text>' +
    '</svg>';
  }

  /* fallback: user listing without an attached image */
  function placeholder(category, u) {
    u = u || '';
    var r = rng(7);
    var hatch = '';
    for (var i = 0; i < 12; i++) {
      hatch += '<path d="' + rLine(-20 + i * 40, 225, 20 + i * 40, 0, 2, r) + '" fill="none" stroke="' + INK + '" stroke-opacity=".1" stroke-width="10"/>';
    }
    return '<svg class="art" viewBox="0 0 400 225" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img" aria-label="첨부 이미지 없음 — ' + category + '">' +
      '<rect width="400" height="225" fill="#E6E0D2"/>' +
      hatch +
      '<path d="' + rRect(18, 18, 364, 189, 2.5, r, 4) + '" fill="none" stroke="' + INK + '" stroke-width="2" stroke-dasharray="10 7"/>' +
      '<text x="200" y="108" text-anchor="middle" font-family="' + KR + '" font-weight="800" font-size="26" letter-spacing="2" fill="' + INK + '">사진 없음</text>' +
      '<text x="200" y="132" text-anchor="middle" font-family="' + BOTH + '" font-size="11" fill="' + INK + '" fill-opacity=".6">' + category + ' · 캡처나 스케치를 안 올림</text>' +
    '</svg>';
  }

  window.BATON_ART = {
    nightTank: nightTank,
    trapBeat: trapBeat,
    droneBlueprint: droneBlueprint,
    transferApp: transferApp,
    clayRing: clayRing,
    hanok24: hanok24,
    placeholder: placeholder
  };
})();
