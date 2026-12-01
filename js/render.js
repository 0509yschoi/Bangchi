/* 전투 화면 캔버스 렌더러 */
(function (G) {
  'use strict';
  const D = G.D, U = G.U, B = G.B;
  const R = (G.R = {});

  const VIEW_H = 88, TILE = 16, STRIP_COLS = 60;
  const WY = -8;                        // 벽 윗단 시작 y (윗부분은 화면 밖으로 잘림)
  const FLOOR_Y = WY + 48;
  let cv, ctx, img, imgW, dpr = 1, cssW = 0, cssH = 0, scale = 2.5;
  let A = null;                         // atlas frames
  const strips = {};                    // theme -> { canvas, fountains[] }
  let curTheme = -1, fade = 0;
  const motes = [];

  // 테마별 분위기: 빛 색, 어둠 색, 먼지 종류
  const MOOD = [
    { light: '255,170,90', dark: '8,8,14', wash: null, mote: 'dust' },
    { light: '120,255,170', dark: '5,12,10', wash: '40,120,80', mote: 'spore' },
    { light: '255,150,70', dark: '14,8,6', wash: '150,80,30', mote: 'dust' },
    { light: '190,150,255', dark: '9,7,16', wash: '80,60,140', mote: 'wisp' },
    { light: '150,220,255', dark: '6,10,18', wash: '90,160,230', mote: 'snow' },
    { light: '255,110,60', dark: '16,5,4', wash: '190,50,20', mote: 'ember' },
    { light: '200,120,255', dark: '8,4,18', wash: '110,50,190', mote: 'wisp' },
    { light: '255,215,120', dark: '14,11,5', wash: '200,160,60', mote: 'dust' },
  ];

  R.ready = false;
  R.init = function (canvas, done) {
    cv = canvas;
    ctx = cv.getContext('2d');
    A = globalThis.ATLAS.f;
    let left = 2;
    const ok = () => { if (--left === 0) { R.ready = true; R.resize(); done && done(); } };
    img = new Image(); img.onload = ok; img.onerror = ok; img.src = 'assets/atlas.png';
    imgW = new Image(); imgW.onload = ok; imgW.onerror = ok; imgW.src = 'assets/atlas_white.png';
    for (let i = 0; i < 26; i++) motes.push({ x: Math.random() * 200, y: Math.random() * VIEW_H, s: Math.random(), p: Math.random() * 6.28 });
    window.addEventListener('resize', R.resize);
  };

  R.resize = function () {
    if (!cv) return;
    const r = cv.parentElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    cssW = r.width; cssH = r.height;
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    scale = cssH / VIEW_H;
    B.viewW = cssW / scale;
  };

  // ------------------------------------------------------------ 배경 스트립
  function buildStrip(theme) {
    const c = document.createElement('canvas');
    c.width = STRIP_COLS * TILE; c.height = VIEW_H;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const rnd = U.rng(1000 + theme * 77);
    const T = (n) => 't' + theme + '_' + n;
    const put = (name, x, y) => { const f = A[T(name)]; if (f) g.drawImage(img, f[0], f[1], f[2], f[3], x, y, f[2], f[3]); };
    const mood = MOOD[theme];
    g.fillStyle = 'rgb(' + mood.dark + ')';
    g.fillRect(0, 0, c.width, VIEW_H);
    const fountains = [];
    const banners = ['wall_banner_red', 'wall_banner_blue', 'wall_banner_green', 'wall_banner_yellow'];
    const themeBanner = [0, 2, 0, 1, 1, 0, 1, 3][theme];
    let doorAt = 26;
    for (let col = 0; col < STRIP_COLS; col++) {
      const x = col * TILE;
      put('wall_top_mid', x, WY);
      put('wall_mid', x, WY + 16);
      put('wall_mid', x, WY + 32);
      for (let row = 0; row < 3; row++) {
        const r = rnd();
        const fl = r < 0.62 ? 1 : 2 + Math.floor(rnd() * 7);
        put('floor_' + fl, x, FLOOR_Y + row * 16);
      }
    }
    // 장식 — 일정 간격으로 기둥, 깃발, 분수, 문
    for (let col = 0; col < STRIP_COLS; col++) {
      const x = col * TILE, m = col % 12;
      if (col >= doorAt && col < doorAt + 4) continue;
      if (m === 1 || m === 7) {
        put('wall_column_top', x, WY); put('wall_column_mid', x, WY + 16); put('wall_column_mid', x, WY + 32); put('wall_coulmn_base', x, FLOOR_Y);
      } else if (m === 4) {
        put('wall_fountain_top', x, WY + 16);
        fountains.push({ x, kind: (theme === 5 || theme === 2 || (theme === 0 && rnd() < 0.5)) ? 'red' : 'blue' });
      } else if (m === 2 || m === 9) {
        put(rnd() < 0.7 ? banners[themeBanner] : U.pick(banners), x, WY + 17);
      } else if (m === 10 && rnd() < 0.6) {
        put('wall_goo', x, WY + 32); put('wall_goo_base', x, FLOOR_Y);
      } else if (rnd() < 0.16) {
        put(rnd() < 0.5 ? 'wall_hole_1' : 'wall_hole_2', x, rnd() < 0.5 ? WY + 16 : WY + 32);
      }
    }
    put('doors_all', doorAt * TILE, FLOOR_Y - 35);
    // 바닥 소품
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(rnd() * (STRIP_COLS - 2)) * TILE + Math.floor(rnd() * 8);
      if (x > doorAt * TILE - 10 && x < (doorAt + 4) * TILE + 10) continue;
      const f = A[rnd() < 0.55 ? 'skull' : 'crate'];
      if (f) g.drawImage(img, f[0], f[1], f[2], f[3], x, FLOOR_Y + 1 + Math.floor(rnd() * 3) - (f[3] > 16 ? 8 : 0), f[2], f[3]);
    }
    // 벽 아래 그림자
    const sh = g.createLinearGradient(0, FLOOR_Y, 0, FLOOR_Y + 12);
    sh.addColorStop(0, 'rgba(0,0,0,0.42)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(0, FLOOR_Y, c.width, 12);
    return { canvas: c, fountains };
  }
  function strip(theme) {
    if (!strips[theme]) strips[theme] = buildStrip(theme);
    return strips[theme];
  }

  // ------------------------------------------------------------ 스프라이트
  function spr(name, x, y, sc, flip, alpha, white, rot) {
    const f = A[name];
    if (!f) return;
    const w = f[2] * sc, h = f[3] * sc;
    if (alpha !== undefined && alpha !== 1) ctx.globalAlpha = alpha;
    if (flip || rot) {
      ctx.save();
      ctx.translate(x, y - h / 2);
      if (rot) ctx.rotate(rot);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(white ? imgW : img, f[0], f[1], f[2], f[3], -w / 2, -h / 2, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(white ? imgW : img, f[0], f[1], f[2], f[3], x - w / 2, y - h, w, h);
    }
    if (alpha !== undefined && alpha !== 1) ctx.globalAlpha = 1;
  }
  /** 중심 기준으로 그리기 (이펙트용) */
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
  function shadow(x, y, w, a) {
    ctx.fillStyle = 'rgba(0,0,0,' + (a || 0.32) + ')';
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
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x - 0.5, y - 0.5, w + 1, h + 1);
    ctx.fillStyle = color; ctx.fillRect(x, y, w * U.clamp(p, 0, 1), h);
  }

  // ------------------------------------------------------------ 개체
  function drawHero() {
    const h = B.hero, S = G.S;
    const dead = h.state === 'dead';
    let x = h.x, y = h.y;
    const swingP = h.swingT >= 0 ? h.swingT / h.swingDur : -1;
    if (swingP >= 0) x += Math.sin(swingP * Math.PI) * 3;
    shadow(h.x, h.y + 0.5, 6);
    if (B.buff.berserk > 0 || B.buff.haste > 0) {
      ctx.globalCompositeOperation = 'lighter';
      glow(x, y - 9, 20, B.buff.berserk > 0 ? '255,70,50' : '90,190,255', 0.32 + 0.08 * Math.sin(B.t * 12));
      ctx.globalCompositeOperation = 'source-over';
    }
    if (dead) {
      const p = Math.min(1, h.deadT / 0.3);
      spr('knight_m_hit_f0', x - 2, y + 4 * p, 1, false, 1 - Math.max(0, h.deadT - 0.9) / 0.6, false, -1.57 * p);
      return;
    }
    const run = h.state === 'run';
    const fi = Math.floor(h.animT * (run ? 11 : 6)) % 4;
    const name = h.hurtT > 0.07 ? 'knight_m_hit_f0' : 'knight_m_' + (run ? 'run' : 'idle') + '_f' + fi;
    spr(name, x, y, 1, false);
    if (h.hurtT > 0) spr(name, x, y, 1, false, 0.55, true);
    // 무기
    const wi = Math.max(0, S.gear.weapon.eq);
    const wf = A['weapon_' + wi];
    if (wf) {
      let ang;
      if (swingP >= 0) ang = -1.15 + U.easeOut(swingP) * 3.3;
      else if (run) ang = 0.85 + Math.sin(h.animT * 11) * 0.12;
      else ang = 0.45 + Math.sin(h.animT * 3) * 0.06;
      const bob = run ? Math.abs(Math.sin(h.animT * 11)) * 1 : 0;
      ctx.save();
      ctx.translate(x + 4.5, y - 7 - bob);
      ctx.rotate(ang);
      ctx.drawImage(img, wf[0], wf[1], wf[2], wf[3], -wf[2] / 2, -wf[3] + 3, wf[2], wf[3]);
      ctx.restore();
      if (swingP >= 0 && swingP < 0.75) {
        // 검기 잔상
        ctx.save();
        ctx.globalAlpha = 0.55 * (1 - swingP / 0.75);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(x + 4.5, y - 7, wf[3] * 0.72, ang - 1.9, ang - 1.35);
        ctx.stroke();
        ctx.restore();
      }
    }
    bar(h.x - 8, h.y - 27, 16, 2, h.hp / G.C.hp, h.hp / G.C.hp > 0.35 ? '#5fe07a' : '#ff5a5a');
  }

  function drawAlly(a) {
    const fi = Math.floor(a.animT * 6) % 4;
    const rec = a.shootT < 0.14 ? -1.5 * (1 - a.shootT / 0.14) : 0;
    shadow(a.x, a.y + 0.5, 5.5, 0.28);
    spr(a.key + (B.hero.state === 'run' ? '_run_f' : '_idle_f') + (B.hero.state === 'run' ? Math.floor(a.animT * 11) % 4 : fi), a.x + rec, a.y, 1, false);
  }

  function drawMob(m) {
    const def = m.def, frames = def.frames || 4;
    const base = m.key === 'mimic' ? 'mimic_f' : m.key + (m.state === 'walk' && !def.noRun ? '_run_f' : '_idle_f');
    const fi = Math.floor(m.animT * (m.state === 'walk' ? 9 : 5)) % frames;
    let x = m.x + m.kb, y = m.y, sc = m.scale, alpha = 1;
    if (m.lungeT < 0.24) x -= Math.sin(m.lungeT / 0.24 * Math.PI) * (m.boss ? 6 : 4);
    if (m.state === 'dead') {
      const p = Math.min(1, m.deadT / 0.35);
      alpha = 1 - p; y -= p * 3;
      spr(base + fi, x, y, sc, true, alpha, true);
      return;
    }
    shadow(m.x, m.y + 0.5, m.w * sc * 0.36, m.boss ? 0.4 : 0.3);
    if (m.boss) {
      ctx.globalCompositeOperation = 'lighter';
      glow(x, y - m.h * sc * 0.45, m.h * sc * 0.75, '255,60,40', 0.16 + 0.05 * Math.sin(B.t * 5));
      ctx.globalCompositeOperation = 'source-over';
    }
    spr(base + fi, x, y, sc, true);
    if (m.hitT > 0) spr(base + fi, x, y, sc, true, Math.min(1, m.hitT / 0.12) * (m.boss ? 0.5 : 0.8), true);
    if (m.freezeT > 0) {
      spr(base + fi, x, y, sc, true, 0.4, true);
      ctx.globalCompositeOperation = 'lighter';
      glow(x, y - m.h * sc * 0.5, m.h * sc * 0.6, '120,200,255', 0.35);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (!m.boss && m.hp < m.maxHp) bar(m.x - 7, m.y - m.h * sc - 3, 14, 1.6, m.hp / m.maxHp, '#ff5a5a');
  }

  // ------------------------------------------------------------ 이펙트
  function drawFx(f) {
    const p = f.t / f.life;
    switch (f.k) {
      case 'part': {
        ctx.globalAlpha = 1 - p * p;
        ctx.fillStyle = f.color;
        if (f.plus) { ctx.fillRect(f.x - 1.5, f.y - 0.5, 3, 1); ctx.fillRect(f.x - 0.5, f.y - 1.5, 1, 3); } else ctx.fillRect(f.x, f.y, f.size, f.size);
        ctx.globalAlpha = 1;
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
        const r = f.big ? 15 : 10;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = f.color; ctx.lineWidth = (f.big ? 4 : 2.6) * (1 - p * 0.5);
        ctx.beginPath(); ctx.arc(f.x - r * 0.75 + p * 4, f.y, r, -1.15 + p * 0.5, 1.15 + p * 0.5); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (f.big ? 1.6 : 1.1) * (1 - p * 0.5);
        ctx.beginPath(); ctx.arc(f.x - r * 0.75 + p * 4, f.y, r, -0.9 + p * 0.5, 0.9 + p * 0.5); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'ring': {
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.strokeStyle = f.color; ctx.lineWidth = 2.2 * (1 - p) + 0.4;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, U.lerp(f.r0, f.r1, U.easeOut(p)), U.lerp(f.r0, f.r1, U.easeOut(p)) * 0.55, 0, 0, 6.283); ctx.stroke();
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
          ctx.strokeStyle = i % 2 ? 'rgba(190,232,255,' + 0.8 * a + ')' : 'rgba(255,255,255,' + 0.95 * a + ')';
          ctx.beginPath(); ctx.ellipse(f.x + Math.sin(f.t * 6 + i * 0.5) * 1.6, yy, rx, rx * 0.3, 0, ph, ph + 4.4); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        glow(f.x, f.y, 20, '170,220,255', 0.22 * a);
        ctx.restore();
        break;
      }
      case 'puff': {
        const r = f.r * (0.45 + p * 0.9);
        ctx.fillStyle = 'rgba(255,255,255,' + 0.6 * (1 - p) + ')';
        for (let i = 0; i < 5; i++) {
          const ang = i * 1.2566 + f.seed;
          ctx.beginPath(); ctx.arc(f.x + Math.cos(ang) * r * 0.65, f.y + Math.sin(ang) * r * 0.45 - p * 4, r * 0.5 * (1 - p * 0.5), 0, 6.283); ctx.fill();
        }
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
    dmg: { fam: 'Galmuri11', px: 24, bold: true, fill: '#ffffff', stroke: '#0b0912' },
    crit: { fam: 'Galmuri11', px: 36, bold: true, fill: '#ffd24a', stroke: '#4a1500' },
    ally: { fam: 'Galmuri9', px: 20, fill: '#bfe6ff', stroke: '#0b0912' },
    poison: { fam: 'Galmuri9', px: 20, fill: '#9cff6e', stroke: '#0b0912' },
    gold: { fam: 'Galmuri9', px: 20, fill: '#ffe066', stroke: '#2a1c00' },
    hurt: { fam: 'Galmuri9', px: 20, fill: '#ff8f8f', stroke: '#2a0808' },
    heal: { fam: 'Galmuri11', px: 24, bold: true, fill: '#7dffa0', stroke: '#06220f' },
    item: { fam: 'Galmuri9', px: 20, fill: '#8fe8ff', stroke: '#0b0912' },
    level: { fam: 'Galmuri11', px: 24, bold: true, fill: '#ffe27a', stroke: '#3a2000' },
  };
  function drawText(t, s, ox, oy) {
    const st = TEXT_STYLE[t.style] || TEXT_STYLE.dmg;
    const p = t.t / t.life;
    const px = Math.round(st.px * dpr * (st.px >= 24 && cssW < 340 ? 0.75 : 1));
    const hop = t.t < 0.1 ? (1 - t.t / 0.1) * (t.style === 'crit' ? 10 : 5) : 0;       // 튀어 오르는 등장
    const x = Math.round((t.x + t.vx * p) * s + ox), y = Math.round((t.y - 16 * U.easeOut(p)) * s + oy - hop * dpr);
    ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    ctx.font = (st.bold ? '700 ' : '') + px + 'px ' + st.fam + ', monospace';
    ctx.lineWidth = Math.max(2, Math.round(px / 5)); ctx.strokeStyle = st.stroke; ctx.lineJoin = 'miter'; ctx.miterLimit = 2;
    ctx.strokeText(t.str, x, y);
    ctx.fillStyle = st.fill;
    ctx.fillText(t.str, x, y);
    ctx.globalAlpha = 1;
  }

  function drawMotes(mood, dt) {
    const kind = mood.mote;
    for (const m of motes) {
      let a = 0.25 + 0.2 * Math.sin(B.t * 2 + m.p), col = '255,240,210', size = 1;
      if (kind === 'ember') { m.y -= (8 + m.s * 14) * dt; m.x += Math.sin(B.t * 2 + m.p) * 6 * dt; col = '255,150,60'; a += 0.3; } else if (kind === 'snow') { m.y += (7 + m.s * 10) * dt; m.x -= 5 * dt; col = '235,245,255'; a += 0.25; } else if (kind === 'spore') { m.y -= (2 + m.s * 4) * dt; m.x += Math.sin(B.t + m.p) * 4 * dt; col = '150,255,160'; } else if (kind === 'wisp') { m.y += Math.sin(B.t * 1.5 + m.p) * 5 * dt; m.x -= (2 + m.s * 3) * dt; col = '200,150,255'; a += 0.15; size = m.s > 0.7 ? 2 : 1; } else { m.y += Math.sin(B.t + m.p) * 2 * dt; m.x -= (1 + m.s * 2) * dt; }
      if (B.hero.state === 'run') m.x -= 20 * dt;
      if (m.y < -2) m.y = VIEW_H + 1; else if (m.y > VIEW_H + 2) m.y = -1;
      if (m.x < -2) m.x = B.viewW + 1; else if (m.x > B.viewW + 2) m.x = -1;
      ctx.fillStyle = 'rgba(' + col + ',' + U.clamp(a, 0, 1) + ')';
      ctx.fillRect(m.x, m.y, size, size);
    }
  }

  // ------------------------------------------------------------ 프레임
  const ents = [];
  R.draw = function (dt) {
    if (!R.ready || !cssW) return;
    const s = scale * dpr;
    const theme = B.theme;
    if (theme !== curTheme) { curTheme = theme; fade = 1; }
    const mood = MOOD[theme], st = strip(theme);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    let shx = 0, shy = 0;
    if (B.shake > 0 && G.S.opt.shake) { const k = Math.min(1, B.shake / 0.3) * 2.2; shx = U.rand(-k, k); shy = U.rand(-k, k); }
    ctx.setTransform(s, 0, 0, s, shx * s, shy * s);

    // 배경
    const sw = st.canvas.width;
    const off = Math.floor((B.scroll % sw) * s) / s;
    for (let x = -off; x < B.viewW + 4; x += sw) ctx.drawImage(st.canvas, x, 0);
    // 분수 애니메이션
    const ff = Math.floor(B.t * 6) % 3;
    for (const f of st.fountains) {
      for (let x = f.x - off; x < B.viewW + 16; x += sw) {
        if (x < -16) continue;
        const a = A['t' + theme + '_wall_fountain_mid_' + f.kind + '_f' + ff], b = A['t' + theme + '_wall_fountain_basin_' + f.kind + '_f' + ff];
        if (a) ctx.drawImage(img, a[0], a[1], 16, 16, x, WY + 32, 16, 16);
        if (b) ctx.drawImage(img, b[0], b[1], 16, 16, x, FLOOR_Y, 16, 16);
      }
    }
    // 조명: 벽을 따라 흐르는 빛 웅덩이
    ctx.globalCompositeOperation = 'lighter';
    const span = 96, lo = B.scroll % span;
    for (let x = -lo - span; x < B.viewW + span; x += span) {
      glow(x + 48, 22, 44, mood.light, 0.16 + 0.03 * Math.sin(B.t * 7 + x));
      glow(x + 48, 62, 38, mood.light, 0.05);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (mood.wash) { ctx.fillStyle = 'rgba(' + mood.wash + ',0.07)'; ctx.fillRect(-4, -4, B.viewW + 8, VIEW_H + 8); }

    // 개체 정렬 (y 기준)
    ents.length = 0;
    ents.push({ y: B.hero.y, f: drawHero });
    for (const a of B.allies) ents.push({ y: a.y, f: drawAlly, o: a });
    for (const m of B.mobs) ents.push({ y: m.y + (m.boss ? 0.5 : 0), f: drawMob, o: m });
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.f(e.o);

    // 동전
    for (const c of B.coins) {
      const f = A['coin_f' + (Math.floor(c.f) % 4)];
      if (f) ctx.drawImage(img, f[0], f[1], f[2], f[3], c.x - 4, c.y - 8, 8, 8);
    }
    // 투사체
    for (const p of B.projs) {
      if (p.glow) { ctx.globalCompositeOperation = 'lighter'; glow(p.x, p.y, 9 * p.scale, hexRgb(p.glow), 0.55); ctx.globalCompositeOperation = 'source-over'; }
      const fr = p.frames[Math.floor(p.t * (p.fps || 12)) % p.frames.length];
      sprC(fr, p.x, p.y, p.scale, p.rotate ? p.ang : (p.spin ? p.t * p.spin : 0), 1);
    }
    for (const f of B.fx) drawFx(f);

    drawMotes(mood, dt);

    // 비네트
    const vg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    vg.addColorStop(0, 'rgba(' + mood.dark + ',0.72)'); vg.addColorStop(0.26, 'rgba(' + mood.dark + ',0)');
    vg.addColorStop(0.8, 'rgba(' + mood.dark + ',0)'); vg.addColorStop(1, 'rgba(' + mood.dark + ',0.6)');
    ctx.fillStyle = vg; ctx.fillRect(-4, -4, B.viewW + 8, VIEW_H + 8);
    const hg = ctx.createLinearGradient(0, 0, B.viewW, 0);
    hg.addColorStop(0, 'rgba(' + mood.dark + ',0.5)'); hg.addColorStop(0.16, 'rgba(' + mood.dark + ',0)');
    hg.addColorStop(0.84, 'rgba(' + mood.dark + ',0)'); hg.addColorStop(1, 'rgba(' + mood.dark + ',0.55)');
    ctx.fillStyle = hg; ctx.fillRect(-4, -4, B.viewW + 8, VIEW_H + 8);
    if (B.mode !== 'stage') {
      // 보스/던전: 붉은 테두리 긴장감
      const k = 0.14 + 0.05 * Math.sin(B.t * 4);
      const bg = ctx.createRadialGradient(B.viewW / 2, VIEW_H / 2, VIEW_H * 0.45, B.viewW / 2, VIEW_H / 2, B.viewW * 0.7);
      bg.addColorStop(0, 'rgba(255,40,30,0)'); bg.addColorStop(1, 'rgba(255,40,30,' + k + ')');
      ctx.fillStyle = bg; ctx.fillRect(-4, -4, B.viewW + 8, VIEW_H + 8);
    }

    // 피해 숫자
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    for (const t of B.texts) drawText(t, s, shx * s, shy * s);

    if (B.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.6, B.flash * 1.4) + ')'; ctx.fillRect(0, 0, cv.width, cv.height); }
    if (fade > 0) {
      ctx.fillStyle = 'rgba(' + mood.dark + ',' + fade + ')'; ctx.fillRect(0, 0, cv.width, cv.height);
      fade = Math.max(0, fade - dt * 2);
    }
  };

  /** DOM 좌표(전투 화면 기준) → 화면 비율. 동전이 날아갈 목표 등을 맞출 때 사용 */
  R.scale = () => scale;
})(globalThis.G = globalThis.G || {});
