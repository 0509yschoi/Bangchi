(globalThis.PV = globalThis.PV || {}).render = 'c4469eb2';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 전투 화면 캔버스 렌더러
   야외 스테이지는 하늘 → 구름 → 먼 실루엣 → 지면과 나무,집 → 캐릭터 → 앞쪽 풀 순서로 겹쳐 그리고(패럴랙스),
   던전 콘텐츠는 벽과 바닥으로 된 실내 배경을 그린다. */
(function (G) {
  'use strict';
  const U = G.U, B = G.B, D = G.D;
  const R = (G.R = {});

  // 월드 좌표: 지평선 y=40, 싸움터(길) y=56~88, 그 아래 y=88~106은 스킬 슬롯이 얹히는 앞쪽 풀밭.
  // 화면은 아래쪽(WORLD_BOT)에 맞춰 붙이고, 높이가 남는 만큼 하늘이 위로 더 보인다 (HUD는 그 하늘 위에 뜬다).
  const TILE = 16, STRIP_COLS = 60, HORIZON = 40;
  const WORLD_BOT = 138;                 // 캔버스 아래 끝에 오는 월드 y
  const DESIGN_H = 250;                  // 보이는 높이의 기준값 — 여기에 가장 가까운 정수 배율을 고른다
  const OUT_TOP = -8, DG_TOP = -168;      // 지면 스트립(야외, 던전)이 시작하는 월드 y
  const WY = -8, FLOOR_Y = WY + 48;      // 던전 배경용
  let cv, ctx, img, imgW, dpr = 1, cssW = 0, cssH = 0;
  let S = 6, viewH = DESIGN_H, yTop = WORLD_BOT - DESIGN_H;   // S: 아트 1픽셀 = 기기 픽셀 S개 (항상 정수)
  const snap = (v) => Math.round(v * S) / S;                  // 기기 픽셀 격자에 맞추기
  let A = null;                         // atlas frames
  const strips = {};
  let curTheme = null, fade = 0;
  const motes = [];

  // ------------------------------------------------------------ 야외 장면 정의
  // sky: 위→아래 색 3개 / orb: [색, 가로 위치(0~1), 지평선 위 높이, 반지름] / far: 먼 실루엣 세트 / g: 지면 타일 접두어 / trees: 나무 타일 / forest: 빽빽한 숲 비율
  const SCENES = {
    0: { sky: ['#3da8f5', '#7fd2ff', '#cdf3ff'], orb: ['#fff6b0', 0.76, 19, 6], cloud: '#ffffff', far: 'a', g: 'tt', trees: ['tt_16', 'tt_16', 'tt_4', 'tt_28', 'tt_15', 'tt_5'], forest: 0, houses: 0.16, fences: 0.14, props: ['tt_29', 'tt_17', 'tt_83', 'tt_94', 'tt_104', 'tt_5'], density: 0.5, mote: 'petal', shadow: '50,80,40' },
    1: { sky: ['#2b9bd6', '#74d6c8', '#d3f7c8'], orb: ['#fffbd0', 0.24, 20, 5], cloud: '#f2fff4', far: 'c', g: 'tt', trees: ['tt_16', 'tt_4', 'tt_28', 'tt_16', 'tt_5'], forest: 0.55, houses: 0, fences: 0, props: ['tt_29', 'tt_29', 'tt_17', 'tt_5', 'tt_17'], density: 0.75, mote: 'leafg', shadow: '30,70,40' },
    2: { sky: ['#ef8748', '#ffc078', '#ffe8b0'], orb: ['#fff1b0', 0.74, 17, 7], cloud: '#fff3dc', far: 'b', g: 'tt', trees: ['tt_15', 'tt_3', 'tt_27', 'tt_15', 'tt_16'], forest: 0.3, forestTrees: ['tt_15', 'tt_3', 'tt_27'], houses: 0.1, roof: 'gray', fences: 0.12, props: ['tt_29', 'tt_83', 'tt_94', 'tt_17'], density: 0.6, mote: 'leafo', tint: ['source-atop', 'rgba(255,170,70,0.10)'], shadow: '90,60,30' },
    3: { sky: ['#37aef0', '#a6e3ff', '#fff0c0'], orb: ['#fffbe0', 0.72, 21, 8], cloud: '#ffffff', far: 'b', g: 'ts', trees: ['tt_3', 'tt_27', 'sk_81', 'sk_81'], forest: 0, houses: 0, fences: 0.05, props: ['sk_81', 'tt_83', 'tt_95', 'sk_81'], density: 0.22, mote: 'dust', shadow: '120,90,40' },
    4: { sky: ['#78bbff', '#c6e4ff', '#f6fbff'], orb: ['#ffffff', 0.26, 20, 5], cloud: '#ffffff', far: 'a', g: 'tw', trees: ['sk_6', 'sk_30', 'sk_18', 'sk_6', 'sk_30'], forest: 0.25, forestTrees: ['sk_6', 'sk_30'], houses: 0.12, roof: 'gray', fences: 0.08, props: ['sk_69', 'sk_81', 'sk_69'], density: 0.55, mote: 'snow', shadow: '90,110,150' },
    5: { sky: ['#5a3e9c', '#ff7d68', '#ffd47c'], orb: ['#fff0a8', 0.72, 10, 9], cloud: '#ffb199', far: 'b', farTint: 'rgba(120,40,70,0.45)', g: 'tt', trees: ['tt_15', 'tt_3', 'tt_27', 'tt_15'], forest: 0.2, forestTrees: ['tt_15', 'tt_3'], houses: 0.1, fences: 0.12, props: ['tt_29', 'tt_83', 'tt_17'], density: 0.5, mote: 'ember', tint: ['source-atop', 'rgba(255,105,70,0.22)'], shadow: '90,40,50' },
    6: { sky: ['#131842', '#262f72', '#4f5ab0'], orb: ['#fdf6d8', 0.76, 20, 6], moon: true, stars: true, cloud: '#5a66b8', far: 'a', farTint: 'rgba(40,50,130,0.62)', g: 'tt', trees: ['tt_16', 'tt_4', 'tt_28', 'tt_16', 'tt_5'], forest: 0.25, houses: 0.14, roof: 'gray', fences: 0.12, props: ['tt_29', 'tt_17', 'tt_83', 'tt_104'], density: 0.55, mote: 'firefly', tint: ['source-atop', 'rgba(34,44,150,0.5)'], shadow: '15,20,60' },
    7: { sky: ['#63bdff', '#b9e6ff', '#ffe1ee'], orb: ['#fff8c8', 0.24, 20, 6], cloud: '#ffffff', far: 'a', g: 'tt', trees: ['tp_16', 'tp_4', 'tp_28', 'tp_16', 'tp_5', 'tt_16'], forest: 0.35, forestTrees: ['tp_16', 'tp_4', 'tp_28'], houses: 0.1, fences: 0.14, props: ['tt_29', 'tt_17', 'tt_83', 'tp_5'], density: 0.6, mote: 'petal', shadow: '60,80,50' },
  };
  // 엔딩 뒤 지역: 별빛 설원(눈 + 밤하늘), 여신의 정원(벚꽃 + 새벽빛)
  SCENES[8] = Object.assign({}, SCENES[4], { sky: ['#0d1238', '#1d2a66', '#4a5aa8'], orb: ['#fdf6d8', 0.3, 21, 6], moon: true, stars: true, cloud: '#55629f', farTint: 'rgba(40,50,130,0.62)', tint: ['source-atop', 'rgba(34,44,150,0.38)'], shadow: '15,20,60' });
  SCENES[9] = Object.assign({}, SCENES[7], { sky: ['#3a2a78', '#c86aa8', '#ffd9a0'], orb: ['#fff4c0', 0.5, 9, 10], cloud: '#ffc9d8', far: 'b', farTint: 'rgba(110,60,120,0.4)', forest: 0.5, houses: 0, mote: 'firefly', tint: ['source-atop', 'rgba(255,170,120,0.14)'], shadow: '80,50,70' });
  // 유성 사막(사막 + 밤하늘), 하늘 끝 마을(첫 마을 + 구름 위 새벽)
  SCENES[10] = Object.assign({}, SCENES[3], { sky: ['#1a1040', '#4a2a78', '#c8683a'], orb: ['#ffe9c0', 0.26, 20, 6], moon: true, stars: true, cloud: '#6a4a90', farTint: 'rgba(70,30,90,0.55)', mote: 'ember', tint: ['source-atop', 'rgba(90,40,130,0.34)'], shadow: '40,20,60' });
  SCENES[11] = Object.assign({}, SCENES[0], { sky: ['#6fb8ff', '#bfe6ff', '#fff3c8'], orb: ['#fffbe0', 0.5, 24, 12], cloud: '#ffffff', farTint: 'rgba(255,255,255,0.35)', houses: 0.22, forest: 0, mote: 'petal', tint: ['source-atop', 'rgba(255,240,190,0.12)'], shadow: '70,90,120' });
  // 어두운 판타지 톤: 배경(하늘, 지면, 소품)만 어둡게 눌러 캐릭터와 이펙트가 도드라지게 한다
  const DARK = 'rgba(16,12,26,0.42)', DARK_SKY = '#120e1e', DARK_SKY_K = 0.45;
  function darken(c, w, h, a) {
    const g = c.getContext('2d');
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = a || DARK; g.fillRect(0, 0, w, h);
    g.restore();
  }
  // 던전 분위기 (빛 색, 어둠 색, 먼지)
  const DMOOD = {
    2: { light: '255,150,70', dark: '14,8,6', wash: '150,80,30', mote: 'dust' },
    6: { light: '200,120,255', dark: '8,4,18', wash: '110,50,190', mote: 'wisp' },
    7: { light: '255,215,120', dark: '14,11,5', wash: '200,160,60', mote: 'dust' },
  };

  R.ready = false;
  R.init = function (canvas, done) {
    cv = canvas;
    ctx = cv.getContext('2d');
    A = globalThis.ATLAS.f;
    let left = 2;
    const ok = () => { if (--left === 0) { R.ready = true; R.resize(); done && done(); } };
    // 그림 주소 뒤의 표시는 index.html이 알려 준다 (그림이 바뀌면 표시도 바뀌어, 옛 그림이 브라우저에 남아 있어도 새로 받는다)
    const av = (k) => { const v = (globalThis.ASSET_V || {})[k]; return v ? '?v=' + v : ''; };
    img = new Image(); img.onload = ok; img.onerror = ok; img.src = 'assets/atlas.png' + av('atlas');
    imgW = new Image(); imgW.onload = ok; imgW.onerror = ok; imgW.src = 'assets/atlas_white.png' + av('atlas_white');
    for (let i = 0; i < 26; i++) motes.push({ x: Math.random() * 200, y: -30 + Math.random() * (WORLD_BOT + 30), s: Math.random(), p: Math.random() * 6.28 });
    window.addEventListener('resize', R.resize);
  };

  R.resize = function () {
    if (!cv) return;
    const r = cv.parentElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    cssW = r.width; cssH = r.height;
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    // 픽셀이 고르게 보이도록 배율은 기기 픽셀 기준 정수로만 잡는다
    // 타이틀은 장면이 화면 전체를 채우므로 기준 높이를 키워 위쪽 하늘을 더 보여 준다
    const tall = document.getElementById('game').classList.contains('titling');
    S = Math.max(2, Math.round(cv.height / (tall ? DESIGN_H * 1.7 : DESIGN_H)));
    R.tall = tall;
    viewH = cv.height / S;
    yTop = WORLD_BOT - viewH;
    B.viewW = cv.width / S;
    B.unitPx = S / dpr;   // 화면 1px이 게임 좌표로 얼마인지 (긴 글씨 위치 잡기용)
    B.top = yTop;
  };

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return [c, g];
  }
  function tile(g, name, x, y) {
    const f = A[name];
    if (f) g.drawImage(img, f[0], f[1], f[2], f[3], Math.round(x), Math.round(y), f[2], f[3]);
  }

  // ------------------------------------------------------------ 야외 배경 만들기
  function buildOutdoor(id) {
    const sc = SCENES[id] || SCENES[0];
    const rnd = U.rng(700 + id * 53);
    const W = STRIP_COLS * TILE;
    const P = sc.g + '_';

    // 지면 + 나무와 집,울타리
    const [main, g] = mk(W, WORLD_BOT - OUT_TOP);
    g.translate(0, -OUT_TOP);
    const rnd2 = U.rng(9100 + id * 31);
    for (let col = 0; col < STRIP_COLS; col++) {
      const x = col * TILE, r = rnd(), r2 = rnd2();
      tile(g, P + (r < 0.66 ? 0 : (r < 0.88 ? 1 : 2)), x, HORIZON);
      tile(g, P + 13, x, HORIZON + 16);
      tile(g, P + 37, x, HORIZON + 32);
      tile(g, P + (r2 < 0.78 ? 0 : (r2 < 0.92 ? 1 : 2)), x, HORIZON + 48);      // 앞쪽 풀밭
      tile(g, P + 0, x, HORIZON + 64);
      tile(g, P + (rnd2() < 0.85 ? 0 : 1), x, HORIZON + 80);
      tile(g, P + (rnd2() < 0.85 ? 0 : 2), x, HORIZON + 96);
    }
    const objs = [];
    // 키 큰 나무는 윗동 + 밑동 두 장으로 세운다 (윗동만 놓으면 밑이 뚫린 채로 보인다)
    const TALL = { tt_4: 'tt_16', tt_3: 'tt_15', tp_4: 'tp_16', sk_6: 'sk_18', sk_7: 'sk_19' };
    const tree = (n, tx, ty, z) => {
      if (TALL[n]) { objs.push({ n: TALL[n], x: tx, y: ty, z }); objs.push({ n, x: tx, y: ty - 16, z: z + 0.01 }); } else objs.push({ n, x: tx, y: ty, z });
    };
    const roofs = sc.roof === 'gray' ? [[48, 49, 50], [60, 61, 62], [76, 89, 79]] : [[52, 53, 54], [64, 65, 66], [72, 85, 75]];
    const forestTrees = sc.forestTrees || sc.trees.filter((t) => /_(16|4|28|15|3|27|6|30|18)$/.test(t));
    let x = 6;
    while (x < W - 56) {
      const r = rnd();
      if (sc.houses && r < sc.houses) {
        const wide = rnd() < 0.35 && sc.roof !== 'gray';
        const rows = wide ? [[52, 53, 53, 54], [64, 65, 67, 66], [84, 73, 86, 87]] : (rnd() < 0.5 ? roofs : [[48, 49, 50], [60, 61, 62], [76, 89, 79]]);
        rows.forEach((row, ri) => row.forEach((t, ci) => objs.push({ n: 'tt_' + t, x: x + ci * 16, y: HORIZON - 44 + ri * 16, z: HORIZON + 4 })));
        x += rows[0].length * 16 + 6 + rnd() * 14;
      } else if (sc.forest && r < sc.houses + sc.forest) {
        const n = 3 + Math.floor(rnd() * 4);
        for (let i = 0; i < n; i++) tree(U.pick(forestTrees), x + i * 10, HORIZON - 19 - rnd() * 2, HORIZON - 3);
        for (let i = 0; i < n - 1; i++) tree(U.pick(forestTrees), x + 5 + i * 10, HORIZON - 12 + rnd() * 2, HORIZON + 4);
        x += n * 10 + 8 + rnd() * 10;
      } else if (sc.fences && r < sc.houses + sc.forest + sc.fences) {
        const rail = rnd() < 0.5 ? [44, 45, 46] : [80, 81, 82];
        rail.forEach((t, ci) => objs.push({ n: 'tt_' + t, x: x + ci * 16, y: HORIZON - 7, z: HORIZON + 9 }));
        x += 52 + rnd() * 10;
      } else if (r < sc.houses + sc.forest + sc.fences + sc.density) {
        const yy = HORIZON - 13 + rnd() * 4;
        tree(U.pick(sc.trees), x, yy, yy + 16);
        x += 12 + rnd() * 12;
      } else x += 10 + rnd() * 22;
    }
    // 풀밭 위 소품
    for (let i = 0; i < 14; i++) {
      const yy = HORIZON - 6 + rnd() * 7;
      objs.push({ n: U.pick(sc.props), x: rnd() * (W - 20), y: yy, z: yy + 16.5 });
    }
    objs.sort((a, b) => a.z - b.z);
    for (const o of objs) tile(g, o.n, o.x, o.y);
    // 길 가장자리에 살짝 그늘
    g.fillStyle = 'rgba(' + sc.shadow + ',0.10)';
    g.fillRect(0, HORIZON + 14, W, 3);
    if (sc.tint) { g.globalCompositeOperation = sc.tint[0]; g.fillStyle = sc.tint[1]; g.fillRect(0, OUT_TOP, W, WORLD_BOT - OUT_TOP); g.globalCompositeOperation = 'source-over'; }

    // 먼 실루엣
    const far = mk(24 * 16, 24);
    const names = Object.keys(A).filter((k) => k.indexOf('far_' + sc.far + '_') === 0);
    for (let i = 0; i < 16; i++) tile(far[1], U.pick(names.length ? names : ['far_a_0']), i * 24, 0);
    if (sc.farTint) { far[1].globalCompositeOperation = 'source-atop'; far[1].fillStyle = sc.farTint; far[1].fillRect(0, 0, 24 * 16, 24); }

    // 구름 (픽셀 단위로 원을 합쳐 찍는다)
    const clouds = mk(360, 30);
    const cg = clouds[1];
    const shade = mix(sc.cloud, sc.sky[1], 0.4);
    for (let i = 0; i < 6; i++) {
      const cx = 20 + i * 58 + rnd() * 20, base = 10 + rnd() * 16, n = 3 + Math.floor(rnd() * 3);
      const blobs = [];
      for (let k = 0; k < n; k++) blobs.push([cx + k * 7 - n * 3.5 + rnd() * 3, base - 2 - rnd() * 3, 4 + rnd() * 3.5 - Math.abs(k - (n - 1) / 2)]);
      for (let py = 0; py < 30; py++) {
        for (let pxx = Math.floor(cx - 30); pxx < cx + 30; pxx++) {
          if (py > base) continue;
          let inside = false;
          for (const b of blobs) if ((pxx - b[0]) * (pxx - b[0]) + (py - b[1]) * (py - b[1]) <= b[2] * b[2]) { inside = true; break; }
          if (inside) { cg.fillStyle = py >= base - 1 ? shade : sc.cloud; cg.fillRect(((pxx % 360) + 360) % 360, py, 1, 1); }
        }
      }
    }

    // 화면 맨 앞을 스치는 풀과 덤불
    const fg = mk(640, 18);
    const pre = sc.trees.some((t) => t.indexOf('tp_') === 0) ? 'tp_' : 'tt_', autumn = sc.trees[0] === 'tt_15';
    const fgItems = sc.g === 'tw' ? ['sk_81', 'sk_30', 'sk_31'] : (sc.g === 'ts' ? ['sk_81', 'tt_27', 'tt_17'] : [pre + '5', 'tt_29', 'tt_17', pre + '5', autumn ? 'tt_27' : pre + '28']);
    for (let fx = 10; fx < 620; fx += 46 + rnd() * 60) tile(fg[1], U.pick(fgItems), fx, 2 + rnd() * 3);
    if (sc.tint) { fg[1].globalCompositeOperation = 'source-atop'; fg[1].fillStyle = sc.tint[1]; fg[1].fillRect(0, 0, 640, 18); }

    darken(main, W, main.height);
    darken(far[0], 24 * 16, 24, 'rgba(16,12,26,0.5)');
    darken(clouds[0], 360, 30, 'rgba(16,12,26,0.5)');
    darken(fg[0], 640, 18, 'rgba(8,6,14,0.55)');
    const stars = [];
    if (sc.stars) for (let i = 0; i < 34; i++) stars.push([rnd(), rnd(), rnd() * 6.28, rnd() < 0.2 ? 2 : 1]);
    return { outdoor: true, sc, main, far: far[0], clouds: clouds[0], fg: fg[0], stars };
  }

  // ------------------------------------------------------------ 던전 배경 만들기
  function buildDungeon(theme) {
    const [c, g] = mk(STRIP_COLS * TILE, WORLD_BOT - DG_TOP);
    g.translate(0, -DG_TOP);
    const rnd = U.rng(1000 + theme * 77), rnd2 = U.rng(4400 + theme * 13);
    const put = (name, x, y) => tile(g, 't' + theme + '_' + name, x, y);
    const mood = DMOOD[theme] || DMOOD[2];
    g.fillStyle = 'rgb(' + mood.dark + ')';
    g.fillRect(0, DG_TOP, c.width, WORLD_BOT - DG_TOP);
    const fountains = [];
    const banners = ['wall_banner_red', 'wall_banner_blue', 'wall_banner_green', 'wall_banner_yellow'];
    const themeBanner = theme === 7 ? 3 : (theme === 6 ? 1 : 0);
    const doorAt = 26;
    for (let col = 0; col < STRIP_COLS; col++) {
      const x = col * TILE;
      for (let wy = WY + 32; wy >= DG_TOP; wy -= 16) put('wall_mid', x, wy);      // 높은 벽 — 위쪽은 어둠에 잠긴다
      for (let row = 0; row < 3; row++) put('floor_' + (rnd() < 0.62 ? 1 : 2 + Math.floor(rnd() * 7)), x, FLOOR_Y + row * 16);
      for (let row = 3; row < 7; row++) put('floor_' + (rnd2() < 0.7 ? 1 : 2 + Math.floor(rnd2() * 7)), x, FLOOR_Y + row * 16);
    }
    for (let col = 0; col < STRIP_COLS; col++) {
      const x = col * TILE, m = col % 12;
      if (col >= doorAt && col < doorAt + 4) continue;
      if (m === 1 || m === 7) {
        put('wall_column_top', x, WY - 32); for (let wy = WY - 16; wy <= WY + 32; wy += 16) put('wall_column_mid', x, wy); put('wall_coulmn_base', x, FLOOR_Y);
      } else if (m === 4) {
        put('wall_fountain_top', x, WY + 16);
        fountains.push({ x, kind: theme === 2 ? 'red' : 'blue' });
      } else if (m === 2 || m === 9) {
        put(rnd() < 0.7 ? banners[themeBanner] : U.pick(banners), x, WY + 17);
      } else if (m === 10 && rnd() < 0.6) {
        put('wall_goo', x, WY + 32); put('wall_goo_base', x, FLOOR_Y);
      } else if (rnd() < 0.16) {
        put(rnd() < 0.5 ? 'wall_hole_1' : 'wall_hole_2', x, rnd() < 0.5 ? WY + 16 : WY + 32);
      }
    }
    put('doors_all', doorAt * TILE, FLOOR_Y - 35);
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(rnd() * (STRIP_COLS - 2)) * TILE + Math.floor(rnd() * 8);
      if (x > doorAt * TILE - 10 && x < (doorAt + 4) * TILE + 10) continue;
      const big = rnd() >= 0.55;
      tile(g, big ? 'crate' : 'skull', x, FLOOR_Y + 1 + Math.floor(rnd() * 3) - (big ? 8 : 0));
    }
    const sh = g.createLinearGradient(0, FLOOR_Y, 0, FLOOR_Y + 12);
    sh.addColorStop(0, 'rgba(0,0,0,0.42)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(0, FLOOR_Y, c.width, 12);
    darken(c, c.width, c.height, 'rgba(10,8,16,0.3)');
    return { outdoor: false, theme, mood, main: c, fountains };
  }
  function strip(key) {
    if (typeof key !== 'string') key = 'o' + key;
    if (!strips[key]) strips[key] = key.charAt(0) === 'd' ? buildDungeon(+key.slice(1)) : buildOutdoor(+key.slice(1));
    return strips[key];
  }

  // ------------------------------------------------------------ 스프라이트
  /** 발끝(x, y) 기준. sx/sy: 찌그러짐 배율, rot: 회전 */
  function spr(name, x, y, sc, flip, alpha, white, rot, sx, sy) {
    const f = A[name];
    if (!f) return;
    const w = f[2] * sc * (sx || 1), h = f[3] * sc * (sy || 1);
    if (alpha !== undefined && alpha !== 1) ctx.globalAlpha = alpha;
    if (flip || rot) {
      ctx.save();
      if (rot) ctx.translate(x, y - h / 2); else ctx.translate(snap(x - w / 2) + w / 2, snap(y - h) + h / 2);
      if (rot) ctx.rotate(rot);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(white ? imgW : img, f[0], f[1], f[2], f[3], -w / 2, -h / 2, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(white ? imgW : img, f[0], f[1], f[2], f[3], snap(x - w / 2), snap(y - h), w, h);
    }
    if (alpha !== undefined && alpha !== 1) ctx.globalAlpha = 1;
  }
  function sprC(name, x, y, sc, rot, alpha) {
    const f = A[name];
    if (!f) return;
    const w = f[2] * sc, h = f[3] * sc;
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    if (rot) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.drawImage(img, f[0], f[1], f[2], f[3], -w / 2, -h / 2, w, h);
      ctx.restore();
    } else ctx.drawImage(img, f[0], f[1], f[2], f[3], x - w / 2, y - h / 2, w, h);
    ctx.globalAlpha = 1;
  }
  let shadowRgb = '0,0,0';
  function shadow(x, y, w, a) {
    ctx.fillStyle = 'rgba(' + shadowRgb + ',' + (a || 0.3) + ')';
    ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.32, 0, 0, 6.283); ctx.fill();
  }
  function glow(x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function hexRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }
  function bar(x, y, w, h, p, color) {
    x = snap(x); y = snap(y);
    ctx.fillStyle = '#3f2631'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#6b4a4f'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x, y, snap(w * U.clamp(p, 0, 1)), h);
  }
  function drawEmote(e, x, y) {
    if (!e) return;
    const pop = e.t < 0.14 ? U.easeOutBack(e.t / 0.14) : 1;
    const a = e.t > e.life - 0.2 ? Math.max(0, (e.life - e.t) / 0.2) : 1;
    const f = A['em_' + e.n];
    if (!f) return;
    const w = f[2] * pop, h = f[3] * pop, bob = Math.sin(e.t * 7) * 0.8;
    ctx.globalAlpha = a;
    ctx.drawImage(img, f[0], f[1], f[2], f[3], x - w / 2 + 6, y - h + bob, w, h);
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ 개체
  function drawHero() {
    const h = B.hero, S = G.S;
    const dead = h.state === 'dead';
    let x = h.x;
    const y = h.y;
    const swingP = h.swingT >= 0 ? h.swingT / h.swingDur : -1;
    const lunge = swingP >= 0 ? Math.sin(swingP * Math.PI) : 0;
    x += lunge * 4;
    shadow(h.x, h.y, 6.5);
    // 돌진 잔상
    if (h.trail && h.trail.length) {
      const nm = G.heroSkin() + '_run_f1';
      for (let i = 0; i < h.trail.length; i += 2) { const tr = h.trail[i]; spr(nm, tr.x, y, 1, false, 0.5 * (1 - tr.t / 0.22), true); }
    }
    // 여신의 응원: 단계가 높을수록 많은 하트가 기사 곁에서 떠오른다
    const cheer = dead ? 0 : G.cheerStep();
    if (cheer) {
      const n = cheer >= 7 ? 3 : cheer >= 4 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const u = (B.t * 0.45 + i / n + 0.13 * i) % 1, hx = Math.round(h.x + [-14, 9, -3][i] + Math.sin(u * 6 + i * 2) * 1.5), hy = Math.round(y - (i === 2 ? 30 : 10) - u * 18);
        ctx.globalAlpha = Math.sin(u * 3.14) * 0.9;
        ctx.fillStyle = '#3a1020'; ctx.fillRect(hx - 1, hy, 7, 3); ctx.fillRect(hx, hy - 1, 5, 5); ctx.fillRect(hx + 1, hy + 3, 3, 2);
        ctx.fillStyle = '#ff7a9c'; ctx.fillRect(hx, hy, 2, 2); ctx.fillRect(hx + 3, hy, 2, 2); ctx.fillRect(hx, hy + 1, 5, 1); ctx.fillRect(hx + 1, hy + 2, 3, 1); ctx.fillRect(hx + 2, hy + 3, 1, 1);
        ctx.fillStyle = '#ffd0dc'; ctx.fillRect(hx, hy, 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    // 승급 오라: 칭호마다 색이 다른 빛이 발밑에서 피어오른다
    const rk = D.RANKS[G.S.rank || 0];
    if (rk && rk.aura && !dead) {
      ctx.globalCompositeOperation = 'lighter';
      glow(x, y - 8, 18 + Math.sin(B.t * 3) * 2, rk.aura, 0.45);
      ctx.fillStyle = 'rgba(' + rk.aura + ',0.9)';
      for (let i = 0; i < 4; i++) {
        const k = (B.t * 0.7 + i / 4) % 1;
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.9;
        ctx.fillRect(Math.round(x - 7 + ((i * 37) % 14)), Math.round(y - 2 - k * 22), 1, 1);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    if (B.buff.berserk > 0 || B.buff.haste > 0) {
      ctx.globalCompositeOperation = 'lighter';
      glow(x, y - 9, 20, B.buff.berserk > 0 ? '255,70,50' : '90,190,255', 0.34 + 0.1 * Math.sin(B.t * 12));
      ctx.globalCompositeOperation = 'source-over';
    }
    if (dead) {
      const p = Math.min(1, h.deadT / 0.3);
      spr(G.heroSkin() + '_hit_f0', x - 2, y + 4 * p, 1, false, 1 - Math.max(0, h.deadT - 0.9) / 0.6, false, -1.57 * p);
      drawEmote(h.emote, h.x, h.y - 14);
      return;
    }
    const run = h.state === 'run';
    const fi = Math.floor(h.animT * (run ? 11 : 6)) % 4;
    const sk = G.heroSkin(), name = h.hurtT > 0.07 ? sk + '_hit_f0' : sk + '_' + (run ? 'run' : 'idle') + '_f' + fi;
    // 승급 장식: 망토와 날개는 몸 뒤에, 왕관과 뿔과 후광은 몸 앞에
    const look = D.RANK_LOOK[G.S.rank || 0] || [];
    const sway = run ? Math.round(Math.sin(h.animT * 11)) : 0, hov = Math.round(Math.sin(B.t * 2.4));
    const piece = (p) => {
      const nm = p.anim ? p.s + '_' + (Math.floor(B.t * 7) % p.anim) : p.s, py = y + p.o[1] + (p.hov ? hov : 0) + (p.sway ? sway : 0);
      spr(nm, x + p.o[0] - (p.sway && run ? 1 : 0), py, 1);
      if (p.pair) spr(nm, x - p.o[0] - 1, py, 1, true);
    };
    look.forEach((p) => { if (!p.front) piece(p); });
    // 공격할 때 몸을 앞으로 기울이며 살짝 늘어난다
    spr(name, x, y, 1, false, 1, false, lunge * 0.14, 1 + lunge * 0.06, 1 - lunge * 0.05);
    look.forEach((p) => { if (p.front) piece(p); });
    if (h.hurtT > 0) spr(name, x, y, 1, false, 0.6, true);
    const wi = G.weaponLook();
    const wf = A['weapon_' + wi];
    if (wf) {
      const down = h.swingN % 2 === 0;
      let ang;
      if (swingP >= 0) ang = down ? -1.2 + U.easeOut(swingP) * 3.4 : 2.3 - U.easeOut(swingP) * 3.2;
      else if (run) ang = 0.85 + Math.sin(h.animT * 11) * 0.14;
      else ang = 0.45 + Math.sin(h.animT * 3) * 0.07;
      const bob = run ? Math.abs(Math.sin(h.animT * 11)) : 0;
      const px = x + 5, py = y - 8 - bob;
      if (swingP >= 0 && swingP < 0.8) {
        // 검기: 초승달 모양 잔상
        const k = 1 - swingP / 0.8, rr = wf[3] * 0.78;
        const a0 = down ? ang - 1.9 - 1.5 * k : ang - 1.25, a1 = down ? ang - 1.35 : ang - 0.7 + 1.5 * k;
        ctx.save();
        ctx.globalAlpha = 0.85 * k;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, rr, a0, a1);
        ctx.arc(px, py, rr * 0.62, a1, a0, true);
        ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.5 * k; ctx.fillStyle = '#ffe45c';
        ctx.beginPath(); ctx.arc(px, py, rr * 1.08, a0, a1); ctx.arc(px, py, rr * 0.95, a1, a0, true); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.drawImage(img, wf[0], wf[1], wf[2], wf[3], -wf[2] / 2, -wf[3] + 4, wf[2], wf[3]);
      ctx.restore();
    }
    if (!B.attracting) bar(h.x - 8, h.y - 30, 16, 2, h.hp / G.C.hp, h.hp / G.C.hp > 0.35 ? '#5fe07a' : '#ff5a5a');
    drawEmote(h.emote, h.x, h.y - 31);
  }

  /** 펫: 기사 뒤를 따라오며 저마다 버릇이 하나씩 있다 (보는 재미만, 능력치와는 무관)
      복실이는 떨어진 골드로 달려가고, 뭉게는 가끔 높이 뛰고, 꿀꿀이는 싸움이 길어지면 졸고,
      퐁당은 크게 뛰어서 다니고, 불씨는 불똥을 쏘고, 천사꿀은 반짝인다 */
  const PS = R.pet = { k: null, lt: 0, ox: 0, idle: 0, cd: 3, jt: -1, spark: null, tw: -1 };
  function drawPet() {
    const k = G.S.pets && G.S.pets.eq;
    if (!k || !G.S.pets.lv[k]) return;
    const p = D.PETS[k], h = B.hero, run = h.state === 'run' || B.attracting;
    if (PS.k !== k) { PS.k = k; PS.ox = 0; PS.idle = 0; PS.cd = 3; PS.jt = -1; PS.spark = null; PS.tw = -1; PS.carry = 0; }
    const dt = Math.max(0, Math.min(0.1, B.t - PS.lt)); PS.lt = B.t;
    PS.idle = run ? 0 : PS.idle + dt;
    PS.cd -= dt;
    const bx = h.x - 13 + Math.sin(B.t * 1.3) * 1.5, py = h.y + 6;
    const name = G.petSprite(k);

    if (k === 'quokka') {
      // 바닥에 떨어진 골드가 있으면 그쪽으로 달려간다
      let tx = 0;
      for (const c of B.coins) if (c.phase < 2 && c.x > bx) { const d = Math.min(46, c.x - bx - 4); if (d > tx) tx = d; }
      const sp = tx > PS.ox ? 110 : 70, moving = Math.abs(tx - PS.ox) > 1;
      PS.ox += Math.max(-sp * dt, Math.min(sp * dt, tx - PS.ox));
      // 골드에 닿으면 하나를 머리 위에 이고 돌아온다. 나가 있는 동안은 한 줄 앞쪽으로 달려 싸움에 묻히지 않게 한다
      if (tx > 6 && tx - PS.ox < 2) PS.carry = 1.1;
      if (PS.carry > 0) PS.carry -= dt;
      const lane = Math.min(4, PS.ox * 0.4);
      const px = bx + PS.ox, qy = py + lane, go = run || moving, hop = go ? Math.abs(Math.sin(B.t * (moving ? 13 : 9))) * 2.5 : Math.abs(Math.sin(B.t * 2.5)) * 0.8;
      shadow(px, qy, 5, 0.24);
      spr(name + (go && Math.floor(B.t * (moving ? 12 : 8)) % 2 ? '_w' : ''), px, qy - hop, 1, !(moving && tx < PS.ox));
      if (PS.carry > 0) spr('coin_f' + (Math.floor(B.t * 10) % 4), px, qy - hop - 13 - Math.max(0, PS.carry - 0.9) * 20, 1, false, Math.min(1, PS.carry * 4));
      return;
    }
    if (k === 'firebat') {
      const fy = py - 12 + Math.sin(B.t * 4) * 2;
      // 가끔 가까운 적에게 작은 불똥을 쏜다
      if (PS.cd <= 0 && !PS.spark) {
        let m = null;
        for (const q of B.mobs) if (q.hp > 0 && q.x > bx && q.x < bx + 110 && (!m || q.x < m.x)) m = q;
        if (m) { PS.spark = { t: 0, x: bx + 5, y: fy - 4, tx: m.x - 2, ty: m.y - 8 }; PS.cd = 3.5 + Math.random() * 2.5; } else PS.cd = 0.5;
      }
      shadow(bx, py, 4, 0.18);
      spr(name + (Math.floor(B.t * 7) % 2 ? '_w' : ''), bx - (PS.spark && PS.spark.t < 0.12 ? 1 : 0), fy, 1, true);
      if (PS.spark) {
        const q = PS.spark; q.t += dt;
        const u = q.t / 0.45;
        if (u < 1) {
          const x = Math.round(q.x + (q.tx - q.x) * u), y = Math.round(q.y + (q.ty - q.y) * u - Math.sin(u * 3.14) * 14);
          glow(x, y, 7, '255,170,60', 0.6);
          ctx.fillStyle = '#ff7a2a'; ctx.fillRect(x - 2, y - 1, 4, 3); ctx.fillRect(x - 1, y - 2, 2, 5); ctx.fillRect(x - 4, y, 2, 1);
          ctx.fillStyle = '#fff2a0'; ctx.fillRect(x - 1, y - 1, 2, 2);
        } else if (u < 1.6) {
          const r = 2 + (u - 1) * 12; ctx.fillStyle = 'rgba(255,200,90,' + Math.min(1, (1.6 - u) * 2) + ')';
          for (let a = 0; a < 6; a++) ctx.fillRect(Math.round(q.tx + Math.cos(a * 1.05) * r), Math.round(q.ty + Math.sin(a * 1.05) * r), 2, 2);
        } else PS.spark = null;
      }
      return;
    }
    if (k === 'hog' && PS.idle > 1.8) {
      // 싸움이 길어지면 엎드려 존다
      const br = Math.sin(B.t * 2) * 0.03;
      shadow(bx, py, 6, 0.24);
      spr(name, bx, py + 1, 1, true, 1, false, 0, 1.1 + br, 0.82 - br);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 2; i++) {
        const u = (B.t * 0.6 + i * 0.5) % 1, zx = Math.round(bx - 9 - u * 5 - i), zy = Math.round(py - 11 - u * 10), z = i ? 3 : 4;
        ctx.globalAlpha = Math.sin(u * 3.14);
        ctx.fillRect(zx, zy, z, 1); ctx.fillRect(zx, zy + z - 1, z, 1);
        for (let d = 1; d < z - 1; d++) ctx.fillRect(zx + z - 1 - d, zy + d, 1, 1);
      }
      ctx.globalAlpha = 1;
      return;
    }
    let hop, sx = 1, sy = 1, walk = run && Math.floor(B.t * 8) % 2;
    if (k === 'frog') {
      // 걷지 않고 크게 뛰어서 다닌다
      const u = (B.t * (run ? 1.7 : 0.45)) % 1, air = run ? 0.62 : 0.22;
      hop = u < air ? Math.sin(u / air * 3.14) * (run ? 7 : 5) : 0;
      walk = hop > 0.5;
      if (!walk) { const w = run ? 0.08 : 0.04; sx = 1 + w; sy = 1 - w; }
    } else {
      hop = run ? Math.abs(Math.sin(B.t * 9)) * 2.5 : Math.abs(Math.sin(B.t * 2.5)) * 0.8;
      if (hop < 0.3) { sx = 1.06; sy = 0.94; }
    }
    if (k === 'sheep') {
      // 가끔 신이 나서 높이 뛴다
      if (PS.cd <= 0 && PS.jt < 0) { PS.jt = 0; PS.cd = 5 + Math.random() * 4; }
      if (PS.jt >= 0) { PS.jt += dt; const u = PS.jt / 0.55; if (u >= 1) PS.jt = -1; else { hop = Math.sin(u * 3.14) * 11; sx = 1 - Math.sin(u * 3.14) * 0.08; sy = 1 + Math.sin(u * 3.14) * 0.1; walk = Math.floor(u * 6) % 2; } }
    }
    if (k === 'angelpig') {
      // 가끔 후광이 반짝이며 살짝 떠오른다
      if (PS.cd <= 0 && PS.tw < 0) { PS.tw = 0; PS.cd = 5 + Math.random() * 3; }
      if (PS.tw >= 0) { PS.tw += dt; if (PS.tw >= 1.2) PS.tw = -1; else hop += Math.sin(PS.tw / 1.2 * 3.14) * 4; }
    }
    shadow(bx, py, 5 - Math.min(2, hop * 0.15), 0.24);
    spr(name + (walk ? '_w' : ''), bx, py - hop, 1, true, 1, false, 0, sx, sy);
    if (k === 'angelpig' && PS.tw >= 0) {
      const u = PS.tw / 1.2;
      glow(bx, py - hop - 10, 12, '255,240,170', 0.35 * Math.sin(u * 3.14));
      ctx.fillStyle = '#fff6c0';
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + u * 2, r = 7 + u * 5, x = Math.round(bx + Math.cos(a) * r), y = Math.round(py - hop - 9 + Math.sin(a) * r * 0.7);
        if (Math.floor(u * 10 + i) % 2) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } else ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function drawAlly(a) {
    const run = B.hero.state === 'run' || a.leaving;
    const fi = Math.floor(a.animT * (run ? 11 : 6)) % 4;
    const rec = a.shootT < 0.14 ? 1 - a.shootT / 0.14 : 0;
    shadow(a.x, a.y, 5.5, 0.26);
    // 각성 오라: 별 수에 따라 색이 달라지고, 별이 많을수록 빛 알갱이가 많다
    const stars = a.leaving ? 0 : D.allyStars(G.S.allies.lv[a.key] || 0);
    if (stars) {
      const au = D.ALLY_STAR_AURA[stars - 1];
      ctx.globalCompositeOperation = 'lighter';
      glow(a.x, a.y - 7, 11 + stars + Math.sin(B.t * 3 + a.slot) * 1.2, au, 0.22 + stars * 0.05);
      ctx.fillStyle = 'rgb(' + au + ')';
      for (let i = 0; i < stars + 1; i++) {
        const k = (B.t * 0.8 + i / (stars + 1) + a.slot * 0.3) % 1;
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.9;
        ctx.fillRect(Math.round(a.x - 6 + ((i * 29 + a.slot * 7) % 12)), Math.round(a.y - 2 - k * 20), 1, 1);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    // 버릇: 동료마다 가끔 하는 짓이 하나씩 있다 (보는 재미만)
    const hb = a.hb || (a.hb = { cd: 4 + Math.random() * 6, t: -1, lt: B.t });
    const hdt = Math.max(0, Math.min(0.1, B.t - hb.lt)); hb.lt = B.t;
    if (hb.t >= 0) { hb.t += hdt; if (hb.t >= 1.4) hb.t = -1; } else if (!a.leaving) { hb.cd -= hdt; if (hb.cd <= 0) { hb.t = 0; hb.cd = 7 + Math.random() * 7; } }
    const u = hb.t >= 0 && !a.leaving ? hb.t / 1.4 : -1, bell = u >= 0 ? Math.sin(u * 3.14) : 0, k = a.key;
    let rot = -rec * 0.1, flip = false, alpha = 1, dx = 0;
    if (u >= 0) {
      if (k === 'elf_f') { rot += Math.sin(Math.min(1, u * 2.2) * 3.14) * 0.45; dx = Math.sin(Math.min(1, u * 2.2) * 3.14) * 3; }      // 발이 걸려 기우뚱
      else if (k === 'wizzard_m') rot -= bell * 0.22;                 // 허리를 편다
      else if (k === 'elf_m') alpha = 1 - bell * 0.85;                // 스르륵 숨었다 나타난다
      else if (k === 'wizzard_f') flip = u > 0.15 && u < 0.8;         // 여신님 쪽을 힐끗 본다
      else if (k === 'knight_f') {                                    // 기도: 위에서 빛이 내린다
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,240,170,' + (bell * 0.35) + ')'; ctx.fillRect(Math.round(a.x) - 5, Math.round(a.y) - 60, 10, 60);
        ctx.fillStyle = 'rgba(255,250,210,' + (bell * 0.4) + ')'; ctx.fillRect(Math.round(a.x) - 2, Math.round(a.y) - 60, 4, 60);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    spr(G.allySkin(a.key) + (run ? '_run_f' : '_idle_f') + fi, a.x - rec * 1.5 + dx, a.y, 1, flip, alpha, false, rot, 1 + rec * 0.08, 1 - rec * 0.06);
    if (u >= 0) {
      const ax = Math.round(a.x), ay = Math.round(a.y);
      ctx.globalAlpha = Math.min(1, bell * 3);
      if (k === 'lizard_m') {
        // 고기를 꺼내 우물우물
        const my = ay - 13 + (Math.floor(u * 12) % 2);
        ctx.fillStyle = '#2a1408'; ctx.fillRect(ax + 5, my - 1, 7, 6); ctx.fillRect(ax + 11, my + 1, 4, 2);
        ctx.fillStyle = '#c8552e'; ctx.fillRect(ax + 6, my, 5, 4); ctx.fillStyle = '#e88a52'; ctx.fillRect(ax + 7, my, 2, 1);
        ctx.fillStyle = '#f4ead8'; ctx.fillRect(ax + 11, my + 1, 3, 1); ctx.fillRect(ax + 13, my, 1, 3);
      } else if (k === 'lizard_f') {
        // 보라색 버섯을 한 입, 보글보글
        const my = ay - 14;
        ctx.fillStyle = '#1c0f2a'; ctx.fillRect(ax + 5, my - 1, 7, 4); ctx.fillRect(ax + 7, my + 3, 3, 3);
        ctx.fillStyle = '#a45ae0'; ctx.fillRect(ax + 6, my, 5, 2); ctx.fillStyle = '#e6c8ff'; ctx.fillRect(ax + 7, my, 1, 1); ctx.fillRect(ax + 9, my + 1, 1, 1);
        ctx.fillStyle = '#f0e6d0'; ctx.fillRect(ax + 8, my + 2, 1, 3);
        ctx.fillStyle = '#c88cff';
        for (let i = 0; i < 3; i++) { const v = (u * 2 + i * 0.33) % 1; ctx.fillRect(ax - 2 + i * 3, Math.round(ay - 24 - v * 8), 1 + (i % 2), 1 + (i % 2)); }
      } else if (k === 'wizzard_m') {
        // 우두둑
        ctx.fillStyle = '#fff2a0'; const sx = ax - 8, sy = ay - 10 - Math.round(bell * 3);
        ctx.fillRect(sx - 2, sy, 5, 1); ctx.fillRect(sx, sy - 2, 1, 5);
      } else if (k === 'wizzard_f' && flip) {
        // 볼이 발그레
        ctx.fillStyle = '#ff8fa8'; ctx.fillRect(ax - 4, ay - 12, 2, 1);
      } else if (k === 'elf_f' && u < 0.5) {
        ctx.fillStyle = '#ffffff'; ctx.fillRect(ax - 5, ay - 24 - Math.round(u * 8), 1, 2); ctx.fillRect(ax - 7, ay - 22 - Math.round(u * 8), 1, 2);      // 땀
      } else if (k === 'knight_f') {
        ctx.fillStyle = '#fff6c0';
        for (let i = 0; i < 3; i++) { const v = (u * 1.5 + i * 0.33) % 1; ctx.fillRect(ax - 6 + i * 6, Math.round(ay - 8 - v * 22), 1, 1); }
      }
      ctx.globalAlpha = 1;
    }
    // 오늘의 당번: 머리 위에 작은 노란 깃발
    if (!a.leaving && G.duty() === a.key) {
      const fx = Math.round(a.x + 3), fy = Math.round(a.y - 33 + Math.sin(B.t * 2.2) * 1);
      ctx.fillStyle = '#2a1d12'; ctx.fillRect(fx - 1, fy - 1, 8, 5); ctx.fillRect(fx - 1, fy, 3, 10);
      ctx.fillStyle = '#d8c39a'; ctx.fillRect(fx, fy, 1, 9);
      ctx.fillStyle = '#ffd24a'; ctx.fillRect(fx + 1, fy, 5, 3);
      ctx.fillStyle = '#e39a2a'; ctx.fillRect(fx + 1, fy + 2, 5, 1);
    }
    drawEmote(a.emote, a.x, a.y - 29);
  }

  function drawMob(m) {
    const def = m.def, frames = def.frames || 4;
    const walk = m.state === 'walk';
    const base = m.key === 'mimic' ? 'mimic_f' : m.key + (walk && !def.noRun ? '_run_f' : '_idle_f');
    const fi = Math.floor(m.animT * (walk ? 9 : 5)) % frames;
    const sc = m.scale;
    let x = m.x + m.kb, y = m.y;
    if (m.drop) {
      // 하늘에서 떨어지는 중: 그림자가 먼저 커지고, 몸은 위에서 내려온다
      const p = U.clamp(m.drop.t / m.drop.dur, 0, 1);
      if (m.drop.t > -0.35) shadow(m.x, m.y, m.w * sc * 0.34 * (0.3 + 0.7 * Math.max(0, (m.drop.t + 0.35) / (m.drop.dur + 0.35))), 0.4);
      if (m.drop.t < 0) return;
      const fall = (1 - p * p) * 140, land = m.drop.t > m.drop.dur ? Math.max(0, 1 - (m.drop.t - m.drop.dur) / 0.25) : 0;
      ctx.globalCompositeOperation = 'lighter';
      glow(x, y - m.h * sc * 0.45 - fall, m.h * sc * 0.8, '255,70,50', 0.25);
      ctx.globalCompositeOperation = 'source-over';
      spr(base + '0', x, y - fall, sc, true, 1, false, 0, p < 1 ? 0.9 : 1 + land * 0.25, p < 1 ? 1.15 : 1 - land * 0.28);
      return;
    }
    if (m.state === 'dead') {
      // 맞고 날아가며 빙글 돌다가 펑
      const t = m.deadT, life = m.boss ? 0.9 : 0.5;
      const dx = m.tvx * t, dy = Math.min(0, m.tvy * t + 210 * t * t);
      const a = t > life * 0.7 ? Math.max(0, 1 - (t - life * 0.7) / (life * 0.3)) : 1;
      shadow(m.x + dx, m.y, m.w * sc * 0.3 * a, 0.2 * a);
      spr(base + fi, x + dx, y + dy, sc, true, a, t < 0.09, m.spin * t);
      return;
    }
    const hop = walk && !m.boss ? Math.abs(Math.sin(m.animT * 9)) * 1.6 : 0;
    if (m.lungeT < 0.24) x -= Math.sin(m.lungeT / 0.24 * Math.PI) * (m.boss ? 6 : 4);
    shadow(m.x, m.y, m.w * sc * 0.34 * (1 - hop * 0.08), m.boss ? 0.36 : 0.28);
    if (m.boss) {
      ctx.globalCompositeOperation = 'lighter';
      glow(x, y - m.h * sc * 0.45, m.h * sc * 0.75, '255,70,50', 0.16 + 0.05 * Math.sin(B.t * 5));
      ctx.globalCompositeOperation = 'source-over';
    }
    const k = m.sq > 0 ? m.sq / 0.16 : 0;                        // 맞으면 납작해졌다 돌아온다
    const breathe = m.boss ? Math.sin(B.t * 3) * 0.02 : 0;
    spr(base + fi, x, y - hop, sc, true, 1, false, 0, 1 + k * 0.22, 1 - k * 0.2 + breathe);
    if (m.hitT > 0) spr(base + fi, x, y - hop, sc, true, Math.min(1, m.hitT / 0.12) * (m.boss ? 0.3 : 0.85), true, 0, 1 + k * 0.22, 1 - k * 0.2);
    if (m.freezeT > 0) {
      spr(base + fi, x, y, sc, true, 0.45, true);
      ctx.globalCompositeOperation = 'lighter';
      glow(x, y - m.h * sc * 0.5, m.h * sc * 0.6, '120,200,255', 0.35);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (!m.boss && m.hp < m.maxHp) bar(m.x - 7, m.y - m.h * sc - 3, 14, 2, m.hp / m.maxHp, '#ff5a5a');
    drawEmote(m.emote, m.x, m.y - m.h * sc - 2);
  }

  // ------------------------------------------------------------ 이펙트
  function starPath(x, y, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = rot + i * 0.7854, rr = i % 2 ? r * 0.34 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function drawFx(f) {
    const p = f.t / f.life;
    switch (f.k) {
      case 'part': {
        ctx.globalAlpha = 1 - p * p;
        ctx.fillStyle = f.color;
        if (f.plus) { ctx.fillRect(f.x - 1.5, f.y - 0.5, 3, 1); ctx.fillRect(f.x - 0.5, f.y - 1.5, 1, 3); } else if (f.spin) { const w = f.size * Math.abs(Math.cos(f.t * 11 + f.x)); ctx.fillRect(f.x - w / 2, f.y, Math.max(0.6, w), f.size); } else ctx.fillRect(f.x, f.y, f.size, f.size);
        ctx.globalAlpha = 1;
        break;
      }
      case 'star': {
        const r = f.r * (p < 0.3 ? 0.6 + p / 0.3 * 0.4 : 1 - (p - 0.3) / 0.7);
        ctx.fillStyle = f.color; starPath(f.x, f.y, r, f.rot + f.t * 5); ctx.fill();
        ctx.fillStyle = '#ffffff'; starPath(f.x, f.y, r * 0.5, f.rot + f.t * 5); ctx.fill();
        break;
      }
      case 'tap': {
        // 여신님이 누른 자리: 퍼지는 고리 + 반짝이
        const r = 3 + U.easeOut(p) * 9;
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = 2 * (1 - p) + 0.5;
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 6.283); ctx.stroke();
        ctx.fillStyle = '#ffffff'; starPath(f.x, f.y, 5 * (1 - p * 0.7), p * 3); ctx.fill();
        ctx.fillStyle = '#ffe45c'; starPath(f.x, f.y, 2.6 * (1 - p * 0.7), p * 3); ctx.fill();
        ctx.globalAlpha = 1;
        break;
      }
      case 'dust': {
        ctx.fillStyle = 'rgba(255,255,255,' + 0.55 * (1 - p) + ')';
        const r = 1.2 + p * 2;
        ctx.beginPath(); ctx.arc(f.x, f.y - p * 3, r, 0, 6.283); ctx.arc(f.x - 3, f.y - 1 - p * 2, r * 0.75, 0, 6.283); ctx.fill();
        break;
      }
      case 'pillar': {
        const w = (f.thin ? 7 : 13) * (1 - p * 0.6);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, f.y - 70, 0, f.y);
        g.addColorStop(0, 'rgba(255,245,170,0)'); g.addColorStop(1, 'rgba(255,245,170,' + 0.85 * (1 - p) + ')');
        ctx.fillStyle = g; ctx.fillRect(f.x - w / 2, f.y - 70, w, 70);
        ctx.fillStyle = 'rgba(255,255,255,' + 0.6 * (1 - p) + ')'; ctx.fillRect(f.x - w / 5, f.y - 70, w / 2.5, 70);
        ctx.restore();
        break;
      }
      case 'spr': {
        const fr = f.frames.length > 1 ? f.frames[Math.min(f.frames.length - 1, Math.floor(f.t * (f.fps || 12)))] : f.frames[0];
        if (f.add) ctx.globalCompositeOperation = 'lighter';
        sprC(fr, f.x, f.y, f.scale * (1 + (f.grow || 0) * p), 0, f.fade || f.add ? 1 - p * p : 1);
        ctx.globalCompositeOperation = 'source-over';
        break;
      }
      case 'slash': {
        // 적에게 꽂히는 초승달 베기
        const r = f.big ? 17 : 11, cx = f.x - r * 0.7 + p * 5, th = (f.big ? 5 : 3.2) * (1 - p);
        ctx.save();
        ctx.globalAlpha = 1 - p * p;
        ctx.fillStyle = f.color;
        ctx.beginPath(); ctx.arc(cx, f.y, r, -1.2, 1.2); ctx.arc(cx - th, f.y, r, 1.2, -1.2, true); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx, f.y, r, -0.85, 0.85); ctx.arc(cx - th * 0.5, f.y, r, 0.85, -0.85, true); ctx.closePath(); ctx.fill();
        ctx.restore();
        break;
      }
      case 'ring': {
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.strokeStyle = f.color; ctx.lineWidth = 2.4 * (1 - p) + 0.5;
        const rr = U.lerp(f.r0, f.r1, U.easeOut(p));
        ctx.beginPath(); ctx.ellipse(f.x, f.y, rr, rr * 0.55, 0, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case 'bolt': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.globalAlpha = 1 - p;
        for (let pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass ? '#ffffff' : f.color; ctx.lineWidth = pass ? 0.9 : 3;
          ctx.beginPath();
          f.pts.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])));
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'beam': {
        const wv = (p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8) * 13;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, f.y - wv, 0, f.y + wv);
        g.addColorStop(0, 'rgba(255,220,120,0)'); g.addColorStop(0.5, 'rgba(255,250,220,0.95)'); g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g; ctx.fillRect(f.x, f.y - wv, B.viewW - f.x + 4, wv * 2);
        glow(f.x, f.y, 16, '255,240,180', 0.8 * (1 - p));
        ctx.restore();
        break;
      }
      case 'cloud': {
        const a = Math.min(1, f.t / 0.3) * Math.min(1, (f.life - f.t) / 0.5) * 0.5;
        for (let i = 0; i < 4; i++) {
          const fr = f.frames[(Math.floor(f.t * 4) + i) % f.frames.length];
          sprC(fr, f.x + Math.sin(f.t * 1.3 + i * 1.7) * f.radius * 0.55, f.y + Math.cos(f.t * 1.1 + i * 2.3) * 4 + 2, 0.95, 0, a);
        }
        break;
      }
      case 'tornado': {
        const a = Math.min(1, f.t / 0.15) * Math.min(1, (f.life - f.t) / 0.25);
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 8; i++) {
          const yy = f.y + 12 - i * 3.8;
          const rx = 2.5 + i * 2 + Math.sin(f.t * 9 + i) * 0.8;
          const ph = f.t * 15 + i * 0.9;
          ctx.strokeStyle = i % 2 ? 'rgba(190,232,255,' + 0.85 * a + ')' : 'rgba(255,255,255,' + 0.98 * a + ')';
          ctx.beginPath(); ctx.ellipse(f.x + Math.sin(f.t * 6 + i * 0.5) * 1.6, yy, rx, rx * 0.3, 0, ph, ph + 4.4); ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'puff': {
        const r = f.r * (0.45 + p * 0.9);
        ctx.fillStyle = 'rgba(255,255,255,' + 0.75 * (1 - p) + ')';
        for (let i = 0; i < 5; i++) {
          const ang = i * 1.2566 + f.seed;
          ctx.beginPath(); ctx.arc(f.x + Math.cos(ang) * r * 0.65, f.y + Math.sin(ang) * r * 0.45 - p * 4, r * 0.5 * (1 - p * 0.5), 0, 6.283); ctx.fill();
        }
        break;
      }
      case 'speed': {
        ctx.globalAlpha = 0.75 * (1 - p);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(f.x), Math.round(f.y), Math.round(f.len * (1 - p * 0.5)), 1);
        ctx.globalAlpha = 1;
        break;
      }
      case 'meteor': {
        const x = U.lerp(f.x, f.tx, p), y = U.lerp(f.y, f.ty, p);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,150,60,0.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - 14, y - 22); ctx.lineTo(x, y); ctx.stroke();
        glow(x, y, 10, '255,180,80', 0.8);
        ctx.restore();
        sprC('fx_flame1', x, y, 0.9, 0, 1);
        break;
      }
    }
  }

  // 피해 숫자 — 픽셀 폰트가 뭉개지지 않도록 화면(기기) 픽셀 좌표에서 정수 배율 크기로 그린다
  const TEXT_STYLE = {
    dmg: { fam: 'Galmuri11', px: 12, bold: true, fill: '#ffffff', stroke: '#000000' },
    crit: { fam: 'Galmuri11', px: 24, bold: true, fill: '#ffd93d', stroke: '#5a1400' },
    ally: { fam: 'Galmuri9', px: 10, fill: '#d6efff', stroke: '#000000' },
    poison: { fam: 'Galmuri9', px: 10, fill: '#b6ff7a', stroke: '#0c2a08' },
    gold: { fam: 'Galmuri9', px: 10, fill: '#ffe45c', stroke: '#3a2200' },
    hurt: { fam: 'Galmuri9', px: 10, fill: '#ff9c9c', stroke: '#3a0610' },
    heal: { fam: 'Galmuri11', px: 12, bold: true, fill: '#8dffa8', stroke: '#06300f' },
    item: { fam: 'Galmuri9', px: 10, fill: '#a8f0ff', stroke: '#06283a' },
    rare: { fam: 'Galmuri11', px: 13, bold: true, fill: '#ffd86b', stroke: '#3a1d00' },
    level: { fam: 'Galmuri11', px: 24, bold: true, fill: '#ffe46a', stroke: '#5a1400' },
  };
  function drawText(t, s, ox, oy) {
    const st = TEXT_STYLE[t.style] || TEXT_STYLE.dmg;
    const p = t.t / t.life;
    const px = Math.round(st.px * dpr * (1));
    // 통통 튀어 오르는 숫자
    const hop = t.t < 0.16 ? Math.sin(t.t / 0.16 * Math.PI) * (t.style === 'crit' ? 9 : 5) : 0;
    const x = Math.round((t.x + t.vx * p) * s + ox), y = Math.round((t.y - 14 * U.easeOut(p)) * s + oy - hop * dpr);
    ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    ctx.font = (st.bold ? '700 ' : '') + px + 'px ' + st.fam + ', monospace';
    ctx.lineWidth = Math.max(2, Math.round(px / 5)); ctx.strokeStyle = st.stroke; ctx.lineJoin = 'miter'; ctx.miterLimit = 2;
    ctx.strokeText(t.str, x, y);
    ctx.fillStyle = st.fill;
    ctx.fillText(t.str, x, y);
    ctx.globalAlpha = 1;
  }

  function drawMotes(kind, dt) {
    const run = B.hero.state === 'run';
    for (const m of motes) {
      let a = 0.7, col = '255,255,255', w = 1, h = 1;
      if (kind === 'petal') { m.y += (9 + m.s * 9) * dt; m.x -= (10 + Math.sin(B.t * 2 + m.p) * 8) * dt; col = m.s > 0.5 ? '255,170,200' : '255,255,255'; w = 2; a = 0.9; } else if (kind === 'leafg' || kind === 'leafo') { m.y += (10 + m.s * 10) * dt; m.x -= (8 + Math.sin(B.t * 3 + m.p) * 12) * dt; col = kind === 'leafg' ? (m.s > 0.5 ? '120,210,90' : '190,240,120') : (m.s > 0.5 ? '255,150,50' : '255,200,80'); w = 2; a = 0.9; } else if (kind === 'snow') { m.y += (8 + m.s * 12) * dt; m.x -= (4 + Math.sin(B.t + m.p) * 4) * dt; w = m.s > 0.7 ? 2 : 1; h = w; a = 0.95; } else if (kind === 'ember') { m.y -= (8 + m.s * 14) * dt; m.x += Math.sin(B.t * 2 + m.p) * 6 * dt; col = '255,190,90'; a = 0.5 + 0.4 * Math.sin(B.t * 5 + m.p); } else if (kind === 'firefly') { m.y += Math.sin(B.t * 1.3 + m.p) * 5 * dt; m.x += Math.cos(B.t * 0.9 + m.p) * 5 * dt; col = '220,255,130'; a = 0.5 + 0.5 * Math.sin(B.t * 3 + m.p); w = m.s > 0.6 ? 2 : 1; h = w; } else if (kind === 'wisp') { m.y += Math.sin(B.t * 1.5 + m.p) * 5 * dt; m.x -= (2 + m.s * 3) * dt; col = '200,150,255'; a = 0.4; } else { m.y += Math.sin(B.t + m.p) * 2 * dt; m.x -= (1 + m.s * 2) * dt; col = '255,240,210'; a = 0.3 + 0.2 * Math.sin(B.t * 2 + m.p); }
      if (run) m.x -= 22 * dt;
      if (m.y < yTop - 2) m.y = WORLD_BOT + 1; else if (m.y > WORLD_BOT + 2) m.y = yTop - 1;
      if (m.x < -2) m.x = B.viewW + 1; else if (m.x > B.viewW + 2) m.x = -1;
      ctx.fillStyle = 'rgba(' + col + ',' + U.clamp(a, 0, 1) + ')';
      ctx.fillRect(m.x, m.y, w, h);
    }
  }

  function tileX(canvas, off, y, wrapW) {
    const o = Math.floor((((off % wrapW) + wrapW) % wrapW) * S) / S;
    for (let x = -o; x < B.viewW + 2; x += wrapW) ctx.drawImage(canvas, x, y);
  }

  /** 켠 별자리가 전투 하늘에도 뜬다 (밤에는 또렷하게, 낮에는 옅게) */
  function drawConstellation(sc) {
    const st = G.S && G.S.star;
    if (!st) return;
    const night = !!sc.stars, base = night ? 0.9 : 0.35, top = Math.round(yTop + (HORIZON - yTop) * 0.4), h = Math.max(16, HORIZON - 46 - top);
    const pos = (a) => [Math.round(B.viewW * (0.22 + a.x * 0.0058)), Math.round(top + a.y * 0.01 * h)];
    let prev = null;
    for (const k of D.STAR_ORDER) {
      const a = D.STARS[k], lv = st.lv[k] || 0, p = pos(a);
      if (prev && lv && prev.lv) {
        ctx.strokeStyle = 'rgba(255,240,190,' + (base * 0.35) + ')'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(prev.p[0] + 0.5, prev.p[1] + 0.5); ctx.lineTo(p[0] + 0.5, p[1] + 0.5); ctx.stroke();
      }
      prev = { p, lv };
    }
    for (const k of D.STAR_ORDER) {
      const a = D.STARS[k], lv = st.lv[k] || 0;
      if (!lv) continue;
      const [x, y] = pos(a), tw = 0.75 + 0.25 * Math.sin(B.t * 2.2 + x), r = lv >= 30 ? 2 : lv >= 10 ? 1 : 0;
      ctx.globalAlpha = base * tw;
      ctx.globalCompositeOperation = 'lighter';
      glow(x + 0.5, y + 0.5, 5 + r * 2, hexRgb(a.color), night ? 0.35 : 0.18);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = a.color;
      ctx.fillRect(x - 1 - r, y, 3 + r * 2, 1); ctx.fillRect(x, y - 1 - r, 1, 3 + r * 2);
      ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function drawOutdoor(st, dt) {
    const sc = st.sc, vw = B.viewW + 4;
    // 하늘: 계단식 그라데이션 — 화면 맨 위부터 지평선까지
    const skyH = HORIZON + 4 - yTop, BANDS = 14, bh = skyH / BANDS;
    for (let i = 0; i < BANDS; i++) {
      const t = i / (BANDS - 1);
      const c = t < 0.5 ? mixHex(sc.sky[0], sc.sky[1], t * 2) : mixHex(sc.sky[1], sc.sky[2], (t - 0.5) * 2);
      ctx.fillStyle = mix(c, DARK_SKY, DARK_SKY_K + (1 - t) * 0.12);
      ctx.fillRect(-2, snap(yTop + i * bh), vw, bh + 1);
    }
    for (const s of st.stars) {
      ctx.fillStyle = 'rgba(255,255,230,' + (0.5 + 0.5 * Math.sin(B.t * 2 + s[2])) + ')';
      ctx.fillRect(Math.floor(s[0] * B.viewW), Math.floor(yTop + 2 + s[1] * (HORIZON - 12 - yTop)), s[3], s[3]);
    }
    drawConstellation(sc);
    // 해 / 달
    const ox = Math.round(B.viewW * sc.orb[1]), oy = HORIZON - sc.orb[2], or = sc.orb[3];
    ctx.globalCompositeOperation = 'lighter';
    glow(ox, oy, or * 3.2, hexRgb(sc.orb[0]), sc.moon ? 0.22 : 0.4);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = sc.orb[0];
    ctx.beginPath(); ctx.arc(ox, oy, or, 0, 6.283); ctx.fill();
    if (sc.moon) { ctx.fillStyle = sc.sky[0]; ctx.beginPath(); ctx.arc(ox + or * 0.45, oy - or * 0.2, or * 0.85, 0, 6.283); ctx.fill(); }
    // 구름, 먼 실루엣
    ctx.globalAlpha = sc.moon ? 0.4 : 0.55;
    tileX(st.clouds, B.scroll * 0.04 + B.t * 0.9 + 170, Math.round(yTop + 6), 360);      // 높이 뜬 먼 구름
    ctx.globalAlpha = sc.moon ? 0.7 : 0.95;
    tileX(st.clouds, B.scroll * 0.07 + B.t * 1.6, HORIZON - 40, 360);
    if (R.tall) {
      // 타이틀처럼 하늘이 넓게 보일 때: 높이마다 구름을 한 겹씩 더 띄워 위쪽이 비지 않게
      const span = HORIZON - 40 - yTop;
      [[0.22, 0.32, 1.1, 90], [0.45, 0.45, 1.3, 230], [0.68, 0.6, 1.5, 20]].forEach((c) => {
        ctx.globalAlpha = (sc.moon ? 0.6 : 1) * c[1];
        tileX(st.clouds, B.scroll * 0.05 + B.t * c[2] + c[3], Math.round(yTop + span * c[0]), 360);
      });
      // 위쪽 하늘의 반짝임 (낮에는 은은하게)
      for (let i = 0; i < 28; i++) {
        const x = (i * 97.3 + 13) % B.viewW, y = yTop + 6 + ((i * 53.7) % (span * 0.55));
        const a = (sc.moon ? 0.8 : 0.35) * (0.5 + 0.5 * Math.sin(B.t * 1.6 + i * 2.3));
        ctx.fillStyle = 'rgba(255,250,225,' + a.toFixed(3) + ')';
        ctx.fillRect(Math.floor(x), Math.floor(y), i % 5 ? 1 : 2, i % 5 ? 1 : 2);
      }
    }
    ctx.globalAlpha = 1;
    tileX(st.far, B.scroll * 0.22, HORIZON - 21, 384);
    // 먼 산과 숲 사이에 옅은 안개 띠 (깊이감)
    const fog = ctx.createLinearGradient(0, HORIZON - 22, 0, HORIZON + 2);
    const fc = sc.moon ? '120,130,200' : '255,240,220';
    fog.addColorStop(0, 'rgba(' + fc + ',0)'); fog.addColorStop(0.6, 'rgba(' + fc + ',' + (sc.moon ? 0.12 : 0.18) + ')'); fog.addColorStop(1, 'rgba(' + fc + ',0.05)');
    ctx.fillStyle = fog; ctx.fillRect(-2, HORIZON - 22, B.viewW + 4, 24);
    // 지면
    tileX(st.main, B.scroll, OUT_TOP, st.main.width);
    // 위에서 비스듬히 내려오는 빛줄기 (천천히 흔들린다)
    ctx.globalCompositeOperation = 'lighter';
    const lc = sc.moon ? '150,170,255' : hexRgb(sc.orb[0]);
    for (let i = 0; i < 4; i++) {
      const bx = ((i * 71 + 30 - B.scroll * 0.05) % (B.viewW + 80) + B.viewW + 80) % (B.viewW + 80) - 40;
      const a = (sc.moon ? 0.035 : 0.06) * (0.6 + 0.4 * Math.sin(B.t * 0.7 + i * 1.9));
      const lg = ctx.createLinearGradient(0, yTop, 0, HORIZON + 30);
      lg.addColorStop(0, 'rgba(' + lc + ',' + a + ')'); lg.addColorStop(1, 'rgba(' + lc + ',0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(bx, yTop); ctx.lineTo(bx + 14 + i * 3, yTop); ctx.lineTo(bx + 44 + i * 3, HORIZON + 30); ctx.lineTo(bx + 24, HORIZON + 30); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function mixHex(a, b, t) {
    const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    const h = (v) => ('0' + Math.round(v).toString(16)).slice(-2);
    return '#' + h(U.lerp((x >> 16) & 255, (y >> 16) & 255, t)) + h(U.lerp((x >> 8) & 255, (y >> 8) & 255, t)) + h(U.lerp(x & 255, y & 255, t));
  }
  function mix(a, b, t) {
    const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    const r = Math.round(U.lerp((x >> 16) & 255, (y >> 16) & 255, t)), g = Math.round(U.lerp((x >> 8) & 255, (y >> 8) & 255, t)), bl = Math.round(U.lerp(x & 255, y & 255, t));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function drawDungeon(st) {
    const mood = st.mood, sw = st.main.width;
    tileX(st.main, B.scroll, DG_TOP, sw);
    const off = ((B.scroll % sw) + sw) % sw;
    const ff = Math.floor(B.t * 6) % 3;
    for (const f of st.fountains) {
      for (let x = f.x - off; x < B.viewW + 16; x += sw) {
        if (x < -16) continue;
        const a = A['t' + st.theme + '_wall_fountain_mid_' + f.kind + '_f' + ff], b = A['t' + st.theme + '_wall_fountain_basin_' + f.kind + '_f' + ff];
        if (a) ctx.drawImage(img, a[0], a[1], 16, 16, x, WY + 32, 16, 16);
        if (b) ctx.drawImage(img, b[0], b[1], 16, 16, x, FLOOR_Y, 16, 16);
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    const span = 96, lo = B.scroll % span;
    for (let x = -lo - span; x < B.viewW + span; x += span) {
      glow(x + 48, 22, 44, mood.light, 0.16 + 0.03 * Math.sin(B.t * 7 + x));
      glow(x + 48, 62, 38, mood.light, 0.05);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (mood.wash) { ctx.fillStyle = 'rgba(' + mood.wash + ',0.07)'; ctx.fillRect(-4, yTop - 4, B.viewW + 8, viewH + 8); }
  }

  // ------------------------------------------------------------ 프레임
  const ents = [];
  /** 따로 둔 파일이 전투 화면 위에 더 그리는 곳. 좌표는 월드 단위 (B.hero.x 와 같은 칸) */
  R.layers = []; R.spr = sprC;
  R.draw = function (dt) {
    if (!R.ready || !cssW) return;
    const s = S;
    const theme = B.theme;
    if (theme !== curTheme) { curTheme = theme; fade = 1; }
    const st = strip(theme);
    shadowRgb = st.outdoor ? st.sc.shadow : '0,0,0';

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    let shx = 0, shy = 0;
    if (B.shake > 0 && G.S.opt.shake) { const k = Math.min(1, B.shake / 0.3) * 2.2; shx = U.rand(-k, k); shy = U.rand(-k, k); }
    const tx = Math.round(shx * s), ty = Math.round((shy - yTop) * s);
    ctx.setTransform(s, 0, 0, s, tx, ty);

    if (st.outdoor) drawOutdoor(st, dt); else drawDungeon(st);
    // 화면 위(HUD 아래)와 아래(스킬 줄 아래)를 한 번 더 어둡게 — 비네트
    const vt = ctx.createLinearGradient(0, yTop, 0, yTop + viewH * 0.42);
    vt.addColorStop(0, 'rgba(8,6,12,0.55)'); vt.addColorStop(1, 'rgba(8,6,12,0)');
    ctx.fillStyle = vt; ctx.fillRect(-4, yTop - 4, B.viewW + 8, viewH * 0.42 + 4);
    const vb = ctx.createLinearGradient(0, WORLD_BOT - 34, 0, WORLD_BOT);
    vb.addColorStop(0, 'rgba(8,6,12,0)'); vb.addColorStop(1, 'rgba(8,6,12,0.5)');
    ctx.fillStyle = vb; ctx.fillRect(-4, WORLD_BOT - 34, B.viewW + 8, 38);

    ents.length = 0;
    ents.push({ y: B.hero.y, f: drawHero });
    ents.push({ y: B.hero.y + 6, f: drawPet });
    for (const a of B.allies) ents.push({ y: a.y, f: drawAlly, o: a });
    for (const m of B.mobs) ents.push({ y: m.y + (m.boss ? 0.5 : 0), f: drawMob, o: m });
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.f(e.o);

    for (const c of B.coins) {
      const f = A['coin_f' + (Math.floor(c.f) % 4)];
      if (f) ctx.drawImage(img, f[0], f[1], f[2], f[3], snap(c.x - f[2] / 2), snap(c.y - f[3] + 1), f[2], f[3]);
    }
    for (const p of B.projs) {
      if (p.glow) { ctx.globalCompositeOperation = 'lighter'; glow(p.x, p.y, 9 * p.scale, hexRgb(p.glow), 0.55); ctx.globalCompositeOperation = 'source-over'; }
      const fr = p.frames[Math.floor(p.t * (p.fps || 12)) % p.frames.length];
      sprC(fr, p.x, p.y, p.scale, p.rotate ? p.ang : (p.spin ? p.t * p.spin : 0), 1);
    }
    for (const f of B.fx) drawFx(f);
    for (const f of R.layers) f(ctx, dt);

    if (st.outdoor) {
      tileX(st.fg, B.scroll * 1.45, WORLD_BOT - 19, 640);
      drawMotes(st.sc.mote, dt);
      // 지평선의 옅은 안개 — 캐릭터와 배경을 살짝 떼어 준다
      const hz = ctx.createLinearGradient(0, HORIZON - 14, 0, HORIZON + 2);
      hz.addColorStop(0, 'rgba(255,255,255,0)'); hz.addColorStop(1, 'rgba(255,255,255,' + (st.sc.moon ? 0.04 : 0.07) + ')');
      ctx.fillStyle = hz; ctx.fillRect(-4, HORIZON - 14, B.viewW + 8, 16);
    } else {
      drawMotes(st.mood.mote, dt);
      const mood = st.mood;
      const vg = ctx.createLinearGradient(0, yTop, 0, WORLD_BOT);
      vg.addColorStop(0, 'rgba(' + mood.dark + ',0.86)'); vg.addColorStop(0.34, 'rgba(' + mood.dark + ',0)');
      vg.addColorStop(0.8, 'rgba(' + mood.dark + ',0)'); vg.addColorStop(1, 'rgba(' + mood.dark + ',0.6)');
      ctx.fillStyle = vg; ctx.fillRect(-4, yTop - 4, B.viewW + 8, viewH + 8);
    }
    if (B.mode !== 'stage') {
      const k = (st.outdoor ? 0.2 : 0.14) + 0.06 * Math.sin(B.t * 4);
      const cx = B.viewW / 2, cy = yTop + viewH / 2;
      const bg = ctx.createRadialGradient(cx, cy, Math.min(B.viewW, viewH) * 0.42, cx, cy, Math.max(B.viewW, viewH) * 0.74);
      bg.addColorStop(0, 'rgba(255,50,40,0)'); bg.addColorStop(1, 'rgba(255,50,40,' + k + ')');
      ctx.fillStyle = bg; ctx.fillRect(-4, yTop - 4, B.viewW + 8, viewH + 8);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 보스 등장: 어둡게 + 위아래 검은 띠(레터박스)
    if (B.intro > 0) {
      const el = B.INTRO_LEN - B.intro, k = Math.min(1, el / 0.25, B.intro / 0.3);
      ctx.fillStyle = 'rgba(40,0,10,' + 0.35 * k + ')'; ctx.fillRect(0, 0, cv.width, cv.height);
      const bh = Math.round(cv.height * 0.13 * k);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, bh); ctx.fillRect(0, cv.height - bh, cv.width, bh);
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    for (const t of B.texts) drawText(t, s, tx, ty);

    if (B.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.6, B.flash * 1.4) + ')'; ctx.fillRect(0, 0, cv.width, cv.height); }
    if (fade > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + fade + ')'; ctx.fillRect(0, 0, cv.width, cv.height);
      fade = Math.max(0, fade - dt * 2.2);
    }
  };

  // 화면(CSS 픽셀) ↔ 월드 좌표 — 말풍선 위치와 터치 좌표 변환에 쓴다
  R.scale = () => S / dpr;
  R.cssX = (x) => x * S / dpr;
  R.cssY = (y) => (y - yTop) * S / dpr;
  R.worldX = (px) => px * dpr / S;
  R.worldY = (py) => py * dpr / S + yTop;
  /** 지금 장면의 하늘 맨 위 색 (브라우저 상단 바 색을 맞추는 데 쓴다) */
  R.skyTop = () => { const st = curTheme !== null && strips[typeof curTheme === 'string' ? curTheme : 'o' + curTheme]; return st ? (st.outdoor ? st.sc.sky[0] : 'rgb(' + st.mood.dark + ')') : '#3da8f5'; };
})(globalThis.G = globalThis.G || {});
