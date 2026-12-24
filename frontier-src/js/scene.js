'use strict';
// =====================================================
//  변방의 영지 - 마을 전경 (등각 시점 SVG 디오라마)
//  격자 좌표 (x, y)는 0~16 칸, z는 높이(픽셀)입니다.
//  x는 화면 오른쪽 아래, y는 왼쪽 아래로 늘어납니다. 빛은 왼쪽 위에서 옵니다.
// =====================================================

const SCENE_W = 960, SCENE_H = 560;
const N = 16, TW = 56, TH = 28, OX = 480, OY = 40, CLIFF = 56;
const P = (x, y, z = 0) => [OX + (x - y) * TW / 2, OY + (x + y) * TH / 2 - z];
const f1 = n => Math.round(n * 10) / 10;
const pts = arr => arr.map(p => { const [a, b] = P(p[0], p[1], p[2] || 0); return f1(a) + ',' + f1(b); }).join(' ');
const poly = (arr, fill, cls) => `<polygon points="${pts(arr)}" fill="${fill}"${cls ? ` class="${cls}"` : ''}/>`;
const line = (a, b, cls) => { const [x1, y1] = P(...a), [x2, y2] = P(...b); return `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" class="${cls}"/>`; };
function rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); }
function shade(h, f) {
  return '#' + rgb(h).map(v => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)).map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}
// ---------- 계절 ----------
let SEASON = 'summer';
const SEASON_NAMES = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
function realSeason(t) { const m = new Date(t + 9 * 3600e3).getUTCMonth() + 1; return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn'; }
const SEASON_PAL = {
  spring: { g: ['#a7cc6a', '#88b253', '#628c3c'], leaf: ['#b4dc78', '#62a03e', '#336a2a'], leaf2: ['#fbd3e0', '#f19bb8', '#c4627f'], blade: '#6a9a3e', lip: '#5c8a36', crops: ['#9cc25a', '#86b04c', '#a9cc66', '#7fae48'], hills: ['#a3ad92', '#86947a'], water: ['#86bccb', '#4a8396'] },
  summer: { g: ['#97bb5f', '#7aa24c', '#5d843b'], leaf: ['#8fbd55', '#4f7f35', '#2f5322'], leaf2: ['#9cc85e', '#5a8a3a', '#335c25'], blade: '#5a8436', lip: '#4f7a30', crops: ['#d8b34c', '#a8b54a', '#c99d43', '#b9b552'], hills: ['#9ca58c', '#7f8c71'], water: ['#7fb3c2', '#3f7487'] },
  autumn: { g: ['#b8ad5e', '#9c9347', '#787133'], leaf: ['#f6c04e', '#d0702a', '#7e3618'], leaf2: ['#f8dc6a', '#d99a2e', '#8a5a1a'], blade: '#8d7d3c', lip: '#6f6a30', crops: ['#d0a64a', '#b88c3a', '#d8b358', '#a9853a'], hills: ['#ada086', '#8f8470'], water: ['#78a6b1', '#3d6a78'] },
  winter: { g: ['#f6f8fa', '#e4eaf0', '#c3ceda'], leaf: null, blade: '#cdd6df', lip: '#b8c4d0', crops: ['#eef2f5', '#e6ebef', '#f2f5f7', '#e9eef2'], hills: ['#c9cfd3', '#a9b2b8'], water: ['#d6e8ee', '#a9c8d3'] },
};
const PAL = () => SEASON_PAL[SEASON];
const SNOW = '#f5f8fb', SNOW_DK = '#d5dee8';
function srand(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

const C = {
  plaster: '#eadcb9', timber: '#5b3b21', thatch: '#c8a259', tile: '#a5472d', slate: '#4f5664', stone: '#aaa395',
  plank: '#9b6b3f', grass: '#7fa650', dirt: '#b99567', water: '#5f97a8', leaf: '#4f7f35', pine: '#3b6533',
};

// ---------- 기본 도형 ----------
// 상자: 바닥 모서리 (x, y), 폭 w(x방향), 깊이 d(y방향), 높이 h, 바닥 높이 z
function box(x, y, w, d, h, col, z = 0, o = {}) {
  const top = o.top || shade(col, 0.12), L = o.left || col, R = o.right || shade(col, -0.3);
  return poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], R, 'e') +
    poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], L, 'e') +
    (o.noTop ? '' : poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], SEASON === 'winter' ? SNOW : top, 'e'));
}
// y = yf 평면(왼쪽 아래를 보는 밝은 면) 위의 사각형
const faceY = (yf, x0, x1, z0, z1, fill, cls) => poly([[x0, yf, z0], [x1, yf, z0], [x1, yf, z1], [x0, yf, z1]], fill, cls);
// x = xf 평면(오른쪽 아래를 보는 어두운 면) 위의 사각형
const faceX = (xf, y0, y1, z0, z1, fill, cls) => poly([[xf, y0, z0], [xf, y1, z0], [xf, y1, z1], [xf, y0, z1]], fill, cls);

function windowsY(x, w, yf, z0, z1, n) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const cx = x + w * (i + 0.5) / n, hw = Math.min(0.11, w / n * 0.22);
    s += faceY(yf + 0.001, cx - hw - 0.03, cx + hw + 0.03, z0 - 2, z1 + 2, C.timber) + faceY(yf + 0.002, cx - hw, cx + hw, z0, z1, '#2a2118', 'win');
  }
  return s;
}
function windowsX(xf, y, d, z0, z1, n) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const cy = y + d * (i + 0.5) / n, hw = Math.min(0.11, d / n * 0.22);
    s += faceX(xf + 0.001, cy - hw - 0.03, cy + hw + 0.03, z0 - 2, z1 + 2, shade(C.timber, -0.3)) + faceX(xf + 0.002, cy - hw, cy + hw, z0, z1, '#1f1912', 'win');
  }
  return s;
}
// 반목조 벽: 기둥과 가로대, 엇갈린 버팀목
function timberY(x, w, yf, z0, h) {
  let s = '';
  const n = Math.max(2, Math.round(w / 0.45));
  for (let i = 0; i <= n; i++) s += line([x + w * i / n, yf + 0.001, z0], [x + w * i / n, yf + 0.001, z0 + h], 'tb');
  s += line([x, yf + 0.001, z0 + h * 0.5], [x + w, yf + 0.001, z0 + h * 0.5], 'tb') + line([x, yf + 0.001, z0 + h], [x + w, yf + 0.001, z0 + h], 'tb');
  s += line([x, yf + 0.001, z0], [x + w / n, yf + 0.001, z0 + h * 0.5], 'tb') + line([x + w, yf + 0.001, z0], [x + w - w / n, yf + 0.001, z0 + h * 0.5], 'tb');
  return s;
}
function timberX(xf, y, d, z0, h) {
  let s = '';
  const n = Math.max(2, Math.round(d / 0.45));
  for (let i = 0; i <= n; i++) s += line([xf + 0.001, y + d * i / n, z0], [xf + 0.001, y + d * i / n, z0 + h], 'tb dk');
  s += line([xf + 0.001, y, z0 + h * 0.5], [xf + 0.001, y + d, z0 + h * 0.5], 'tb dk');
  return s;
}
// 돌 줄눈
function bricksY(x, w, yf, z0, h, step = 6) {
  let s = '';
  for (let z = z0 + step; z < z0 + h; z += step) s += line([x, yf + 0.001, z], [x + w, yf + 0.001, z], 'mortar');
  return s;
}
function bricksX(xf, y, d, z0, h, step = 6) {
  let s = '';
  for (let z = z0 + step; z < z0 + h; z += step) s += line([xf + 0.001, y, z], [xf + 0.001, y + d, z], 'mortar dk');
  return s;
}
function doorY(cx, yf, hw, h, col = C.timber) {
  return faceY(yf + 0.002, cx - hw - 0.03, cx + hw + 0.03, 0, h + 2, shade(col, -0.35)) + faceY(yf + 0.003, cx - hw, cx + hw, 0, h, col, 'door');
}

// 박공지붕. 용마루가 x 방향이면 ax='x', y 방향이면 ax='y'
function roof(x, y, w, d, z, rh, col, ax, o = {}) {
  const ov = o.ov ?? 0.12, rows = o.rows ?? 4, wall = o.wall || C.plaster;
  const lit = col, dark = shade(col, -0.32), back = shade(col, 0.08);
  let s = '';
  if (ax === 'x') {
    const ym = y + d / 2;
    s += poly([[x - ov, y - ov, z], [x + w + ov, y - ov, z], [x + w + ov, ym, z + rh], [x - ov, ym, z + rh]], back, 'e');
    s += poly([[x + w, y, z], [x + w, y + d, z], [x + w, ym, z + rh]], shade(wall, -0.3), 'e');
    s += poly([[x - ov, ym, z + rh], [x + w + ov, ym, z + rh], [x + w + ov, y + d + ov, z], [x - ov, y + d + ov, z]], lit, 'e');
    for (let i = 1; i <= rows; i++) {
      const t = i / (rows + 1), yy = ym + (y + d + ov - ym) * t, zz = z + rh * (1 - t);
      s += line([x - ov, yy, zz], [x + w + ov, yy, zz], o.thatch ? 'th' : 'rf');
    }
    s += line([x - ov, ym, z + rh], [x + w + ov, ym, z + rh], 'ridge');
    if (SEASON === 'winter') {
      const t = 0.62, yb = y - ov + (ym - y + ov) * (1 - t), zb = z + rh * (1 - t), yf = ym + (y + d + ov - ym) * t;
      s += poly([[x - ov, yb, zb], [x + w + ov, yb, zb], [x + w + ov, ym, z + rh], [x - ov, ym, z + rh]], SNOW_DK, 'snow');
      s += poly([[x - ov, ym, z + rh], [x + w + ov, ym, z + rh], [x + w + ov, yf, z + rh * (1 - t)], [x - ov, yf, z + rh * (1 - t)]], SNOW, 'snow');
      s += poly([[x - ov, yf, z + rh * (1 - t)], [x + w + ov, yf, z + rh * (1 - t)], [x + w + ov, yf + 0.04, z + rh * (1 - t) - 2], [x - ov, yf + 0.04, z + rh * (1 - t) - 2]], '#ffffff', 'snowedge');
    }
  } else {
    const xm = x + w / 2;
    s += poly([[x - ov, y - ov, z], [x - ov, y + d + ov, z], [xm, y + d + ov, z + rh], [xm, y - ov, z + rh]], back, 'e');
    s += poly([[x, y + d, z], [x + w, y + d, z], [xm, y + d, z + rh]], wall, 'e');
    s += poly([[xm, y - ov, z + rh], [xm, y + d + ov, z + rh], [x + w + ov, y + d + ov, z], [x + w + ov, y - ov, z]], dark, 'e');
    for (let i = 1; i <= rows; i++) {
      const t = i / (rows + 1), xx = xm + (x + w + ov - xm) * t, zz = z + rh * (1 - t);
      s += line([xx, y - ov, zz], [xx, y + d + ov, zz], o.thatch ? 'th dk' : 'rf dk');
    }
    s += line([xm, y - ov, z + rh], [xm, y + d + ov, z + rh], 'ridge');
    if (SEASON === 'winter') {
      const t = 0.62, xb = x - ov + (xm - x + ov) * (1 - t), xf = xm + (x + w + ov - xm) * t, zt = z + rh * (1 - t);
      s += poly([[xb, y - ov, zt], [xb, y + d + ov, zt], [xm, y + d + ov, z + rh], [xm, y - ov, z + rh]], SNOW, 'snow');
      s += poly([[xm, y - ov, z + rh], [xm, y + d + ov, z + rh], [xf, y + d + ov, zt], [xf, y - ov, zt]], SNOW_DK, 'snow');
    }
  }
  return s;
}
// 사각뿔 지붕 (탑, 종루)
function pyramid(x, y, w, d, z, rh, col) {
  const cx = x + w / 2, cy = y + d / 2;
  let s = poly([[x, y + d, z], [x + w, y + d, z], [cx, cy, z + rh]], col, 'e') + poly([[x + w, y, z], [x + w, y + d, z], [cx, cy, z + rh]], shade(col, -0.32), 'e');
  if (SEASON === 'winter') {
    const k = 0.45, L = (a, b) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], A = [cx, cy, z + rh];
    s += poly([L(A, [x, y + d, z]), L(A, [x + w, y + d, z]), A], SNOW, 'snow') + poly([L(A, [x + w, y, z]), L(A, [x + w, y + d, z]), A], SNOW_DK, 'snow');
  }
  return s;
}
// 원통 탑과 원뿔 지붕
function cyl(cx, cy, r, h, z, col, o = {}) {
  const [sx, sy] = P(cx, cy, z), rx = r * TW * 0.707, ry = r * TH * 0.707;
  const id = o.grad || 'gStone';
  let s = `<ellipse cx="${f1(sx)}" cy="${f1(sy)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${shade(col, -0.35)}" class="e"/>`;
  s += `<rect x="${f1(sx - rx)}" y="${f1(sy - h)}" width="${f1(rx * 2)}" height="${f1(h)}" fill="url(#${id})"/>`;
  s += `<path d="M${f1(sx - rx)},${f1(sy - h)} V${f1(sy)} A${f1(rx)},${f1(ry)} 0 0 0 ${f1(sx + rx)},${f1(sy)} V${f1(sy - h)}" fill="none" class="e"/>`;
  if (o.bricks) for (let k = 7; k < h; k += 7) s += `<path d="M${f1(sx - rx)},${f1(sy - k)} A${f1(rx)},${f1(ry)} 0 0 0 ${f1(sx + rx)},${f1(sy - k)}" class="mortar" fill="none"/>`;
  if (o.win) s += `<rect x="${f1(sx - 3)}" y="${f1(sy - h * 0.55)}" width="6" height="9" rx="3" fill="#1f1912" class="win"/>`;
  if (o.cone) {
    const ch = o.coneH || r * 70, ov = 3;
    s += `<ellipse cx="${f1(sx)}" cy="${f1(sy - h)}" rx="${f1(rx + ov)}" ry="${f1(ry + ov / 2)}" fill="${shade(o.cone, -0.4)}"/>`;
    s += `<path d="M${f1(sx - rx - ov)},${f1(sy - h)} L${f1(sx)},${f1(sy - h - ch)} L${f1(sx + rx + ov)},${f1(sy - h)} A${f1(rx + ov)},${f1(ry + ov / 2)} 0 0 1 ${f1(sx - rx - ov)},${f1(sy - h)} Z" fill="url(#${o.coneGrad || 'gConeTile'})" class="e"/>`;
    if (SEASON === 'winter') s += `<path d="M${f1(sx - (rx + ov) * 0.45)},${f1(sy - h - ch * 0.55)} L${f1(sx)},${f1(sy - h - ch)} L${f1(sx + (rx + ov) * 0.45)},${f1(sy - h - ch * 0.55)} Q${f1(sx)},${f1(sy - h - ch * 0.5)} ${f1(sx - (rx + ov) * 0.45)},${f1(sy - h - ch * 0.55)} Z" fill="${SNOW}" class="snow"/>`;
    if (o.flag) s += flagAt(sx, sy - h - ch, o.flag);
  } else {
    s += `<ellipse cx="${f1(sx)}" cy="${f1(sy - h)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${SEASON === 'winter' ? SNOW : shade(col, 0.1)}" class="e"/>`;
    if (o.crenel) for (let a = 0; a < 8; a++) {
      const ang = Math.PI * (a / 7), px = sx - Math.cos(ang) * rx * 0.95, py = sy - h + Math.sin(ang) * ry * 0.95;
      s += `<rect x="${f1(px - 3)}" y="${f1(py - 7)}" width="6" height="7" fill="${shade(col, a < 4 ? 0.05 : -0.25)}" class="e"/>`;
    }
    if (o.flag) s += flagAt(sx, sy - h - 4, o.flag);
  }
  return s;
}
function flagAt(x, y, col) {
  return `<path d="M${f1(x)},${f1(y)} V${f1(y - 24)}" class="pole"/><path d="M${f1(x)},${f1(y - 24)} q8,-3 16,1 t0,8 q-8,-3 -16,1 Z" fill="${col}" class="e flag"/>`;
}
function smokeAt(x, y) {
  return `<g class="smoke"><circle cx="${f1(x)}" cy="${f1(y - 6)}" r="4"/><circle cx="${f1(x + 2)}" cy="${f1(y - 16)}" r="6"/><circle cx="${f1(x + 5)}" cy="${f1(y - 29)}" r="8"/></g>`;
}
function chimney(x, y, zBase, h) {
  const [sx, sy] = P(x + 0.1, y + 0.1, zBase + h);
  return box(x, y, 0.2, 0.2, h, '#8d8679', zBase) + smokeAt(sx, sy - 2);
}
function shadowPoly(x, y, w, d, h) {
  const k = Math.min(1.6, h / 38);
  return poly([[x, y + d], [x, y], [x + w + k, y - k * 0.15], [x + w + k, y + d], [x + w, y + d + 0.05]], '#1c2410');
}

// ---------- 나무 ----------
function tree(x, y, s = 1, kind = 0, v = 0) {
  const [sx, sy] = P(x, y);
  const sc = f1(s);
  if (kind === 1 && SEASON === 'winter') {
    return `<g transform="translate(${f1(sx)},${f1(sy)}) scale(${sc})"><ellipse cx="7" cy="1" rx="11" ry="4" class="tshadow"/><rect x="-1.5" y="-7" width="3" height="8" fill="#4a3220"/>` +
      `<path d="M0,-42 L11,-18 H6 L14,-6 H-14 L-6,-18 H-11 Z" fill="url(#gPine)" class="e"/>` +
      `<path d="M0,-42 L6,-30 L2,-31 L0,-28 L-3,-31 L-6,-30 Z M-11,-18 L-6,-18 L-3,-21 L0,-18 L4,-21 L6,-18 L11,-18 L8,-22 L-8,-22 Z M-14,-6 L-6,-6 L-2,-9 L3,-6 L8,-9 L14,-6 L10,-10 L-10,-10 Z" fill="${SNOW}"/></g>`;
  }
  if (kind === 0 && SEASON === 'winter') {
    return `<g transform="translate(${f1(sx)},${f1(sy)}) scale(${sc})"><ellipse cx="7" cy="1" rx="11" ry="4" class="tshadow"/><path d="M-2,0 L-1.2,-16 L1.2,-16 L2,0 Z" fill="#4a3220"/>` +
      `<path d="M0,-14 L-9,-26 M-5,-20 L-8,-30 M0,-16 L8,-27 M5,-22 L10,-24 M0,-16 L1,-33 M1,-26 L-4,-34 M1,-27 L6,-35" class="branch"/>` +
      `<path d="M-10,-26 l3,-1 M-9,-30 l2,0 M7,-27 l3,-1 M0,-33 l2,-1 M-5,-34 l2,0 M5,-35 l2,0" class="branchsnow"/></g>`;
  }
  if (kind === 1) {
    return `<g transform="translate(${f1(sx)},${f1(sy)}) scale(${sc})"><ellipse cx="7" cy="1" rx="11" ry="4" class="tshadow"/><rect x="-1.5" y="-7" width="3" height="8" fill="#4a3220"/>` +
      `<path d="M0,-42 L11,-18 H6 L14,-6 H-14 L-6,-18 H-11 Z" fill="url(#gPine)" class="e"/><path d="M0,-42 L-11,-18 H-6 L-14,-6 H0 Z" fill="#fff" opacity=".08"/></g>`;
  }
  return `<g transform="translate(${f1(sx)},${f1(sy)}) scale(${sc})"><ellipse cx="7" cy="1" rx="13" ry="5" class="tshadow"/><path d="M-2,0 L-1.5,-12 L1.5,-12 L2,0 Z" fill="#4a3220"/>` +
    `<circle cx="-6" cy="-15" r="9" fill="url(#${v ? 'gLeaf2' : 'gLeaf'})" class="e"/><circle cx="6" cy="-14" r="9" fill="url(#${v ? 'gLeaf2' : 'gLeaf'})" class="e"/><circle cx="0" cy="-23" r="10" fill="url(#${v ? 'gLeaf2' : 'gLeaf'})" class="e"/><circle cx="-3" cy="-26" r="4" fill="#fffbe0" opacity=".22"/></g>`;
}
function bush(x, y) {
  const [sx, sy] = P(x, y);
  if (SEASON === 'winter') return `<g transform="translate(${f1(sx)},${f1(sy)})"><ellipse cx="0" cy="-2" rx="8" ry="4.5" fill="${SNOW}" class="e"/><path d="M-5,-3 l-2,-4 M2,-4 l1,-5 M5,-2 l3,-3" class="branch"/></g>`;
  return `<g transform="translate(${f1(sx)},${f1(sy)})"><ellipse cx="4" cy="1" rx="8" ry="3" class="tshadow"/><circle cx="-3" cy="-3" r="5" fill="url(#gLeaf)" class="e"/><circle cx="3" cy="-4" r="5" fill="url(#gLeaf)" class="e"/></g>`;
}
function haystack(x, y) {
  const [sx, sy] = P(x, y);
  return `<g transform="translate(${f1(sx)},${f1(sy)})"><ellipse cx="5" cy="1" rx="10" ry="4" class="tshadow"/><path d="M-9,0 Q-9,-14 0,-17 Q9,-14 9,0 Z" fill="url(#gHay)" class="e"/><path d="M-6,-6 Q0,-9 6,-6" class="th"/>${SEASON === 'winter' ? `<path d="M-6,-11 Q0,-19 6,-11 Q0,-9 -6,-11 Z" fill="${SNOW}"/>` : ''}</g>`;
}
function barrel(x, y) {
  const [sx, sy] = P(x, y);
  return `<g transform="translate(${f1(sx)},${f1(sy)})"><rect x="-4" y="-10" width="8" height="10" rx="2" fill="url(#gWood)" class="e"/><path d="M-4,-7 H4 M-4,-3 H4" class="hoop"/><ellipse cx="0" cy="-10" rx="4" ry="1.6" fill="#7a5230"/></g>`;
}
function crate(x, y, z = 0) { return box(x, y, 0.28, 0.28, 8, '#b5834d', z); }
function person(x, y, col) {
  const [sx, sy] = P(x, y);
  return `<g transform="translate(${f1(sx)},${f1(sy)})"><ellipse cx="2" cy="0.5" rx="4" ry="1.5" class="tshadow"/><path d="M-2.5,0 L-2,-7 H2 L2.5,0 Z" fill="${col}"/><circle cy="-9" r="2.2" fill="#e5c39a"/></g>`;
}

// ---------- 지형 ----------
const RIVER = { y0: 2.25, y1: 3.45 };
const ROAD_MAIN = [[16.4, 16.4], [13.2, 13.2], [11.2, 11.4], [10.1, 10.6], [9.6, 9.9]];
const ROAD_NORTH = [[9.2, 7.4], [9.2, 5.6], [9.2, 3.8], [9.2, 2.0], [8.8, 0.6]];
function roadPoly(pl, wdt) {
  let s = '';
  for (let i = 0; i < pl.length - 1; i++) {
    const [ax, ay] = pl[i], [bx, by] = pl[i + 1];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), nx = -dy / L * wdt, ny = dx / L * wdt;
    s += poly([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]], 'url(#gDirt)');
    const [cx, cy] = P(bx, by);
    s += `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(wdt * TW * 0.7)}" ry="${f1(wdt * TH * 0.7)}" fill="url(#gDirt)"/>`;
  }
  return s;
}
function riverPoly() {
  const top = [], bot = [];
  for (let x = 0; x <= N; x += 0.5) {
    top.push([x, RIVER.y0 + Math.sin(x * 0.9) * 0.12]);
    bot.push([x, RIVER.y1 + Math.sin(x * 0.8 + 1) * 0.12]);
  }
  const all = top.concat(bot.reverse());
  let s = poly(all.map(p => [p[0], p[1] - 0.08]), '#6d8a4a') + poly(all, 'url(#gWater)', 'water');
  if (SEASON === 'winter') { for (let i = 0; i < 9; i++) { const x = 0.8 + i * 1.7; s += line([x, 2.6 + (i % 3) * 0.25, 0], [x + 0.7, 2.9 + (i % 2) * 0.2, 0], 'icecrack'); } }
  else for (let i = 0; i < 6; i++) { const x = 1.5 + i * 2.5; s += line([x, 2.75 + (i % 2) * 0.3, 0], [x + 0.9, 2.75 + (i % 2) * 0.3, 0], 'ripple'); }
  return s;
}
function sceneBackground() {
  const rr = srand(5);
  let s = `<defs>
    <linearGradient id="gSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SEASON === 'winter' ? '#e6ebef' : '#e2dcc4'}"/><stop offset=".55" stop-color="${SEASON === 'winter' ? '#bcc5cc' : '#b9bfa3'}"/><stop offset="1" stop-color="${SEASON === 'winter' ? '#77838c' : '#6d7a62'}"/></linearGradient>
    <radialGradient id="gGround" cx="45%" cy="35%" r="75%"><stop offset="0" stop-color="${PAL().g[0]}"/><stop offset=".7" stop-color="${PAL().g[1]}"/><stop offset="1" stop-color="${PAL().g[2]}"/></radialGradient>
    <linearGradient id="gCliffL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7a52"/><stop offset="1" stop-color="#5e4529"/></linearGradient>
    <linearGradient id="gCliffR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f5537"/><stop offset="1" stop-color="#3b2a19"/></linearGradient>
    <linearGradient id="gWater" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${PAL().water[0]}"/><stop offset="1" stop-color="${PAL().water[1]}"/></linearGradient>
    <linearGradient id="gFall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc9d4"/><stop offset="1" stop-color="#e9f4f4"/></linearGradient>
    <linearGradient id="gDirt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfae7c"/><stop offset="1" stop-color="#ad8a5a"/></linearGradient>
    <linearGradient id="gStone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c7c0b1"/><stop offset=".45" stop-color="#a9a294"/><stop offset="1" stop-color="#6f6a60"/></linearGradient>
    <linearGradient id="gWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b78450"/><stop offset="1" stop-color="#6e4a2a"/></linearGradient>
    <linearGradient id="gConeTile" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c25a39"/><stop offset=".5" stop-color="#9b4029"/><stop offset="1" stop-color="#5e2618"/></linearGradient>
    <linearGradient id="gConeSlate" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6c7484"/><stop offset="1" stop-color="#2f343e"/></linearGradient>
    <linearGradient id="gConeThatch" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#dcb96b"/><stop offset="1" stop-color="#8f6f33"/></linearGradient>
    <radialGradient id="gLeaf" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${(PAL().leaf || SEASON_PAL.summer.leaf)[0]}"/><stop offset=".6" stop-color="${(PAL().leaf || SEASON_PAL.summer.leaf)[1]}"/><stop offset="1" stop-color="${(PAL().leaf || SEASON_PAL.summer.leaf)[2]}"/></radialGradient>
    <radialGradient id="gLeaf2" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${(PAL().leaf2 || SEASON_PAL.summer.leaf2)[0]}"/><stop offset=".6" stop-color="${(PAL().leaf2 || SEASON_PAL.summer.leaf2)[1]}"/><stop offset="1" stop-color="${(PAL().leaf2 || SEASON_PAL.summer.leaf2)[2]}"/></radialGradient>
    <linearGradient id="gPine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${SEASON === 'autumn' ? '#5a7a3c' : '#4f7d3f'}"/><stop offset="1" stop-color="#223f22"/></linearGradient>
    <radialGradient id="gHay" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#f0d488"/><stop offset="1" stop-color="#a88534"/></radialGradient>
    <radialGradient id="gRock" cx="30%" cy="25%" r="85%"><stop offset="0" stop-color="#cfc8b8"/><stop offset="1" stop-color="#7a7468"/></radialGradient>
    <radialGradient id="gGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd36b" stop-opacity=".85"/><stop offset="1" stop-color="#ffb43a" stop-opacity="0"/></radialGradient>
    <radialGradient id="gVig" cx="50%" cy="45%" r="70%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#140d05" stop-opacity=".5"/></radialGradient>
    <filter id="fBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="fSoft"><feGaussianBlur stdDeviation="12"/></filter>
    <filter id="fGrain"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .3  0 0 0 0 .1  0 0 0 .18 0"/></filter>
    <clipPath id="cIsland"><polygon points="${pts([[0, 0], [N, 0], [N, N], [0, N]])}"/></clipPath>
  </defs>`;
  s += `<rect width="${SCENE_W}" height="${SCENE_H}" fill="url(#gSky)"/>`;
  // 먼 산 실루엣
  s += `<path d="M0,170 L70,120 L130,150 L210,90 L290,140 L360,110 L420,150 L480,120 L560,160 L640,105 L720,150 L800,115 L880,150 L960,120 V300 H0 Z" fill="${PAL().hills[0]}" opacity=".55"/>`;
  s += `<path d="M0,230 L90,190 L170,220 L260,180 L330,215 L620,210 L700,175 L790,205 L870,185 L960,210 V320 H0 Z" fill="${PAL().hills[1]}" opacity=".5"/>`;
  // 섬 그림자
  s += `<ellipse cx="${OX + 20}" cy="${OY + N * TH + CLIFF + 12}" rx="440" ry="26" fill="#1d2414" opacity=".35" filter="url(#fSoft)"/>`;
  // 절벽
  s += poly([[0, N, 0], [N, N, 0], [N, N, -CLIFF], [0, N, -CLIFF]], 'url(#gCliffL)', 'e');
  s += poly([[N, 0, 0], [N, N, 0], [N, N, -CLIFF], [N, 0, -CLIFF]], 'url(#gCliffR)', 'e');
  for (const z of [-14, -28, -42]) { s += line([0, N, z], [N, N, z], 'strata') + line([N, 0, z], [N, N, z], 'strata dk'); }
  for (let i = 0; i < 26; i++) { const t = rr() * N; s += line([t, N, -4 - rr() * 10], [t + 0.15, N, -20 - rr() * 30], 'crack'); }
  // 폭포 (강이 오른쪽 절벽으로 떨어집니다)
  s += faceX(N + 0.01, RIVER.y0 + 0.1, RIVER.y1 - 0.05, -CLIFF - 6, 0, 'url(#gFall)', 'fall');
  for (let i = 0; i < 5; i++) { const yy = RIVER.y0 + 0.2 + i * 0.2; s += line([N + 0.02, yy, -2], [N + 0.02, yy, -CLIFF], 'fallline'); }
  const [fx, fy] = P(N, (RIVER.y0 + RIVER.y1) / 2, -CLIFF);
  s += `<ellipse cx="${f1(fx + 6)}" cy="${f1(fy + 4)}" rx="26" ry="9" fill="#eef6f6" opacity=".65" filter="url(#fBlur)" class="mist"/>`;
  // 땅
  s += poly([[0, 0], [N, 0], [N, N], [0, N]], 'url(#gGround)');
  s += `<rect width="${SCENE_W}" height="${SCENE_H}" filter="url(#fGrain)" clip-path="url(#cIsland)" opacity=".9"/>`;
  s += `<g style="--lip:${PAL().lip}">` + line([0, N, 0], [N, N, 0], 'lip') + line([N, 0, 0], [N, N, 0], 'lip dk') + `</g>`;
  if (SEASON === 'winter') s += poly([[0, N, 0], [N, N, 0], [N, N, -5], [0, N, -4]], SNOW, 'snowedge') + poly([[N, 0, 0], [N, N, 0], [N, N, -5], [N, 0, -4]], SNOW_DK, 'snowedge');
  // 풀 무늬
  const g2 = srand(9);
  for (let i = 0; i < 140; i++) {
    const x = g2() * N, y = g2() * N;
    if (y > RIVER.y0 - 0.2 && y < RIVER.y1 + 0.2) continue;
    const [gx, gy] = P(x, y);
    s += `<path d="M${f1(gx)},${f1(gy)} l-1.5,-4 M${f1(gx + 2)},${f1(gy)} l1,-5 M${f1(gx + 4)},${f1(gy)} l2,-3" class="blade" stroke="${PAL().blade}"/>`;
    if (SEASON === 'spring' && i % 5 === 0) s += `<circle cx="${f1(gx + 1)}" cy="${f1(gy - 4)}" r="1.6" fill="${['#f7e27a', '#f4a6c0', '#ffffff'][i % 3]}"/>`;
    if (SEASON === 'autumn' && i % 4 === 0) s += `<ellipse cx="${f1(gx + 2)}" cy="${f1(gy - 1)}" rx="2" ry="1" fill="${['#d0702a', '#e9b043', '#9b3e1c'][i % 3]}"/>`;
  }
  s += riverPoly();
  s += `<g clip-path="url(#cIsland)">${roadPoly(ROAD_MAIN, 0.42) + roadPoly(ROAD_NORTH, 0.3)}</g>`;
  // 다리
  s += box(8.75, RIVER.y0 - 0.25, 0.9, RIVER.y1 - RIVER.y0 + 0.5, 4, C.plank, 0);
  for (let k = 0; k < 7; k++) { const yy = RIVER.y0 - 0.2 + k * 0.24; s += line([8.75, yy, 4.1], [9.65, yy, 4.1], 'plank'); }
  s += line([8.75, RIVER.y0 - 0.25, 10], [8.75, RIVER.y1 + 0.25, 10], 'rail') + line([9.65, RIVER.y0 - 0.25, 10], [9.65, RIVER.y1 + 0.25, 10], 'rail');
  // 구름 그림자 (땅 위를 천천히 지나갑니다)
  s += `<g clip-path="url(#cIsland)"><ellipse cx="300" cy="200" rx="120" ry="45" class="cloudshadow c1"/><ellipse cx="640" cy="360" rx="150" ry="55" class="cloudshadow c2"/></g>`;
  return s;
}

// ---------- 건물 ----------
const SPOT = {
  manor: [7.6, 7.3, 2.8, 2.2], chapel: [6.0, 5.9, 1.5, 1.1], storage: [3.2, 5.8, 2.0, 1.5], smithy: [3.9, 8.3, 1.4, 1.1],
  lumber: [1.6, 10.4, 1.5, 1.1], quarry: [1.0, 0.3, 4.2, 1.8], mine: [10.6, 0.4, 2.6, 1.6], market: [12.2, 11.0, 3.4, 2.0],
  house: [11.6, 4.0, 4.2, 6.9], farm: [4.8, 12.2, 8.6, 3.6],
};
const HOUSE_SLOTS = [[11.8, 4.1], [13.4, 4.1], [14.9, 4.4], [12.5, 5.7], [14.1, 5.8], [11.8, 7.2], [13.4, 7.3], [14.9, 7.1], [12.4, 8.8], [14.0, 8.9], [14.8, 10.1], [11.7, 10.0]];
const FIELD_SLOTS = [[5.0, 12.4], [7.2, 12.4], [9.4, 12.4], [5.0, 14.3], [7.2, 14.3], [9.4, 14.3], [11.6, 14.6]];
const ROOF_COLS = [C.tile, '#8e5a34', C.thatch, '#9a4a35', C.slate, '#b0603a'];

function houseAt(x, y, i, big) {
  const rr = srand(i * 13 + 3);
  const w = big ? 1.4 : 1.0 + rr() * 0.25, d = big ? 1.0 : 0.85 + rr() * 0.15, h = 20 + rr() * 6;
  const col = ROOF_COLS[i % ROOF_COLS.length], thatch = col === C.thatch, ax = rr() > 0.45 ? 'x' : 'y';
  let s = box(x, y, w, d, h, C.plaster, 0, { right: '#bba982' }) + timberY(x, w, y + d, 0, h) + timberX(x + w, y, d, 0, h);
  s += doorY(x + w * 0.3, y + d, 0.1, 11) + windowsY(x + w * 0.45, w * 0.5, y + d, 9, 15, 1) + windowsX(x + w, y, d, 9, 15, 1);
  s += roof(x, y, w, d, h, 18, col, ax, { thatch, rows: 3 });
  if (rr() > 0.5) s += chimney(x + w * 0.65, y + d * 0.25, h, 22);
  return { depth: x + y + w + d, svg: s, shadow: shadowPoly(x, y, w, d, h + 18) };
}
function drawHouses(l) {
  const n = Math.min(l, HOUSE_SLOTS.length);
  const parts = HOUSE_SLOTS.slice(0, n).map(([x, y], i) => houseAt(x, y, i));
  return parts;
}
function drawManor() {
  const r = G.rank, [x, y] = SPOT.manor, out = [];
  if (r <= 1) {
    // 반목조 장원 저택 (기사)
    let s = box(x, y, 2.4, 1.4, 26, C.plaster, 0, { right: '#bba982' }) + timberY(x, 2.4, y + 1.4, 0, 26) + timberX(x + 2.4, y, 1.4, 0, 26);
    s += doorY(x + 1.2, y + 1.4, 0.16, 14) + windowsY(x, 2.4, y + 1.4, 11, 18, 4) + windowsX(x + 2.4, y, 1.4, 11, 18, 2);
    s += roof(x, y, 2.4, 1.4, 26, 26, r === 0 ? C.thatch : C.tile, 'x', { thatch: r === 0, rows: 4 });
    s += chimney(x + 0.4, y + 0.3, 26, 30);
    out.push({ depth: x + y + 3.8, svg: s, shadow: shadowPoly(x, y, 2.4, 1.4, 52) });
    if (r === 1) {
      let t = box(x + 2.6, y - 0.1, 0.8, 0.8, 52, C.plank) + windowsY(x + 2.6, 0.8, y + 0.7, 34, 42, 1);
      t += pyramid(x + 2.5, y - 0.2, 1.0, 1.0, 52, 24, C.tile);
      const [fx, fy] = P(x + 3.0, y + 0.3, 76); t += flagAt(fx, fy, '#9b2d24');
      out.push({ depth: x + y + 3.5, svg: t, shadow: shadowPoly(x + 2.6, y - 0.1, 0.8, 0.8, 76) });
    }
    return out;
  }
  // 돌 성채: 작위가 오를수록 커집니다
  const kh = 50 + r * 8;
  let hall = box(x, y + 0.8, 2.6, 1.3, 30, C.stone, 0, { right: '#7c766b' }) + bricksY(x, 2.6, y + 2.1, 0, 30) + bricksX(x + 2.6, y + 0.8, 1.3, 0, 30);
  hall += windowsY(x + 0.2, 2.2, y + 2.1, 14, 22, 3) + doorY(x + 1.3, y + 2.1, 0.2, 16, '#4a3220');
  hall += roof(x, y + 0.8, 2.6, 1.3, 30, 22, C.slate, 'x', { rows: 3, wall: C.stone });
  out.push({ depth: x + y + 4.7, svg: hall, shadow: shadowPoly(x, y + 0.8, 2.6, 1.3, 52) });
  let keep = box(x + 0.6, y, 1.3, 1.0, kh, C.stone, 0, { right: '#7c766b' }) + bricksY(x + 0.6, 1.3, y + 1.0, 0, kh, 7) + bricksX(x + 1.9, y, 1.0, 0, kh, 7);
  keep += windowsY(x + 0.6, 1.3, y + 1.0, kh - 22, kh - 12, 2) + windowsX(x + 1.9, y, 1.0, kh - 22, kh - 12, 1);
  for (let i = 0; i < 5; i++) keep += box(x + 0.6 + i * 0.29, y + 0.85, 0.15, 0.15, 7, C.stone, kh) + box(x + 1.75, y + i * 0.21, 0.15, 0.15, 7, C.stone, kh);
  const [kx, ky] = P(x + 1.25, y + 0.5, kh + 6); keep += flagAt(kx, ky, '#9b2d24');
  out.push({ depth: x + y + 2.9, svg: keep, shadow: shadowPoly(x + 0.6, y, 1.3, 1.0, kh) });
  if (r >= 4) {
    for (const [tx, ty] of [[x - 0.1, y + 2.3], [x + 2.9, y + 2.3]]) out.push({ depth: tx + ty + 0.6, svg: cyl(tx, ty, 0.36, kh - 10, 0, C.stone, { bricks: true, win: true, cone: '#2f343e', coneGrad: 'gConeSlate', coneH: 30, flag: '#c9a24a' }), shadow: '' });
  }
  return out;
}
function drawChapel(l) {
  const [x, y] = SPOT.chapel, h = 26 + Math.min(l, 10) * 1.5;
  let s = box(x, y, 1.5, 1.1, h, '#e6ddc8', 0, { right: '#b3a98f' }) + bricksY(x, 1.5, y + 1.1, 0, h, 8);
  s += doorY(x + 0.4, y + 1.1, 0.13, 15, '#5b3b21') + windowsX(x + 1.5, y, 1.1, h - 16, h - 6, 2);
  s += roof(x, y, 1.5, 1.1, h, 20, C.slate, 'y', { rows: 3, wall: '#e6ddc8' });
  const th = h + 34 + Math.min(l, 10) * 2;
  let t = box(x + 0.95, y - 0.15, 0.5, 0.5, th, '#e6ddc8', 0, { right: '#b3a98f' }) + windowsY(x + 0.95, 0.5, y + 0.35, th - 16, th - 6, 1);
  t += pyramid(x + 0.9, y - 0.2, 0.6, 0.6, th, 34, C.slate);
  const [cx, cy] = P(x + 1.2, y + 0.1, th + 34); t += `<path d="M${f1(cx)},${f1(cy)} v-10 M${f1(cx - 4)},${f1(cy - 7)} h8" class="pole"/>`;
  return [{ depth: x + y + 2.6, svg: s, shadow: shadowPoly(x, y, 1.5, 1.1, h + 20) }, { depth: x + y + 1.5, svg: t, shadow: shadowPoly(x + 0.95, y - 0.15, 0.5, 0.5, th) }];
}
function drawStorage(l) {
  const [x, y] = SPOT.storage, w = 1.5 + Math.min(l, 10) * 0.05, d = 1.2 + Math.min(l, 10) * 0.03, h = 24 + Math.min(l, 10) * 1.2;
  let s = box(x, y, w, d, h, C.plank, 0, { right: '#6a4628' });
  for (let k = 4; k < h; k += 4) s += line([x, y + d + 0.001, k], [x + w, y + d + 0.001, k], 'plank') + line([x + w + 0.001, y, k], [x + w + 0.001, y + d, k], 'plank dk');
  s += faceY(y + d + 0.002, x + w * 0.3, x + w * 0.7, 0, h * 0.7, '#5a3a20') + line([x + w * 0.3, y + d + 0.003, 0], [x + w * 0.7, y + d + 0.003, h * 0.7], 'tb') + line([x + w * 0.7, y + d + 0.003, 0], [x + w * 0.3, y + d + 0.003, h * 0.7], 'tb');
  s += roof(x, y, w, d, h, 20, '#6b3a23', 'x', { rows: 4, wall: C.plank });
  let props = '';
  const n = Math.min(l, 6);
  for (let i = 0; i < n; i++) props += i % 2 ? barrel(x - 0.25 - (i % 3) * 0.3, y + d + 0.2 + Math.floor(i / 3) * 0.3) : crate(x + w + 0.15, y + 0.2 + i * 0.25);
  return [{ depth: x + y + w + d, svg: s + props, shadow: shadowPoly(x, y, w, d, h + 20) }];
}
function drawSmithy(l) {
  const [x, y] = SPOT.smithy;
  let s = box(x, y, 1.4, 1.1, 22, C.stone, 0, { right: '#7c766b' }) + bricksY(x, 1.4, y + 1.1, 0, 22) + bricksX(x + 1.4, y, 1.1, 0, 22);
  s += faceY(y + 1.102, x + 0.3, x + 0.75, 0, 13, '#2a1a10') + faceY(y + 1.103, x + 0.35, x + 0.7, 0, 9, '#ff8a2a', 'forge');
  s += roof(x, y, 1.4, 1.1, 22, 14, C.slate, 'x', { rows: 2, wall: C.stone });
  s += chimney(x + 1.0, y + 0.2, 22, 26);
  const [ax, ay] = P(x + 1.0, y + 1.6);
  s += `<path d="M${f1(ax - 7)},${f1(ay)} h4 v-4 h-4 v-3 h14 v3 h-4 v4 h4" fill="#2e2a27" class="e"/><circle cx="${f1(ax + 1)}" cy="${f1(ay - 9)}" r="2" class="spark"/>`;
  return [{ depth: x + y + 2.6, svg: s, shadow: shadowPoly(x, y, 1.4, 1.1, 36) }];
}
function drawMarket(l) {
  const [x, y] = SPOT.market, n = Math.min(Math.max(l, 1), 6);
  const cols = ['#9b2d24', '#2f5b8c', '#c9a24a', '#566b2d', '#7c3b6b', '#9a5522'];
  const out = [];
  // 광장 바닥 돌
  let plaza = poly([[x - 0.2, y - 0.2], [x + 3.6, y - 0.2], [x + 3.6, y + 2.2], [x - 0.2, y + 2.2]], '#c6b28c');
  for (let i = 1; i < 6; i++) plaza += line([x - 0.2 + i * 0.63, y - 0.2, 0], [x - 0.2 + i * 0.63, y + 2.2, 0], 'pave');
  out.push({ depth: -100, svg: plaza, shadow: '' });
  for (let i = 0; i < n; i++) {
    const sx = x + (i % 3) * 1.15, sy = y + Math.floor(i / 3) * 1.1;
    let s = box(sx, sy + 0.25, 0.8, 0.45, 9, C.plank);
    s += `<g>` + [0.15, 0.4, 0.62].map((t, k) => { const [gx, gy] = P(sx + t, sy + 0.45, 11); return `<circle cx="${f1(gx)}" cy="${f1(gy)}" r="2.6" fill="${['#d9a441', '#8fb35a', '#c0453a'][k]}"/>`; }).join('') + `</g>`;
    for (const [px, py] of [[sx, sy + 0.7], [sx + 0.8, sy + 0.7]]) s += line([px, py, 0], [px, py, 24], 'pole');
    // 줄무늬 차양
    const c = cols[i];
    s += poly([[sx - 0.08, sy, 26], [sx + 0.88, sy, 26], [sx + 0.88, sy + 0.8, 18], [sx - 0.08, sy + 0.8, 18]], c, 'e');
    for (let k = 1; k < 4; k++) { const xx = sx - 0.08 + k * 0.24; s += poly([[xx, sy, 26], [xx + 0.12, sy, 26], [xx + 0.12, sy + 0.8, 18], [xx, sy + 0.8, 18]], '#f1e3c0', 'stripe'); }
    s += poly([[sx - 0.08, sy + 0.8, 18], [sx + 0.88, sy + 0.8, 18], [sx + 0.88, sy + 0.8, 14], [sx - 0.08, sy + 0.8, 14]], shade(c, -0.2), 'e');
    out.push({ depth: sx + sy + 1.6, svg: s, shadow: shadowPoly(sx, sy, 0.9, 0.8, 22) });
  }
  return out;
}
function drawFarm(l) {
  const n = Math.min(l + 1, FIELD_SLOTS.length), out = [];
  const crops = PAL().crops;
  FIELD_SLOTS.slice(0, n).forEach(([fx, fy], i) => {
    let s = poly([[fx, fy], [fx + 1.9, fy], [fx + 1.9, fy + 1.5], [fx, fy + 1.5]], '#7c5a32') + poly([[fx + 0.05, fy + 0.05], [fx + 1.85, fy + 0.05], [fx + 1.85, fy + 1.45], [fx + 0.05, fy + 1.45]], crops[i % 4], 'field');
    for (let k = 1; k < 8; k++) s += line([fx + 0.05, fy + k * 0.18, 0], [fx + 1.85, fy + k * 0.18, 0], 'furrow');
    out.push({ depth: -50, svg: s, shadow: '' });
    if (i % 2 === 0) out.push({ depth: fx + fy + 1.6, svg: haystack(fx + 1.6, fy + 1.3), shadow: '' });
  });
  // 울타리
  let fence = '';
  for (let k = 0; k <= 10; k++) fence += line([4.7 + k * 0.45, 12.15, 0], [4.7 + k * 0.45, 12.15, 7], 'post');
  fence += line([4.7, 12.15, 5], [9.2, 12.15, 5], 'rail');
  out.push({ depth: 4.7 + 12.15, svg: fence, shadow: '' });
  return out;
}
function drawLumber(l) {
  const [x, y] = SPOT.lumber, out = [];
  let s = box(x, y, 1.5, 1.1, 18, C.plank, 0, { right: '#6a4628' }) + faceY(y + 1.102, x + 0.2, x + 1.3, 0, 12, '#3a2614');
  s += roof(x, y, 1.5, 1.1, 18, 14, '#5b3b21', 'x', { rows: 2, wall: C.plank });
  const [wx, wy] = P(x + 1.6, y + 0.6, 12);
  s += `<circle cx="${f1(wx)}" cy="${f1(wy)}" r="9" fill="#cfc9bb" class="e saw"/><circle cx="${f1(wx)}" cy="${f1(wy)}" r="2" fill="#555"/>`;
  out.push({ depth: x + y + 2.6, svg: s, shadow: shadowPoly(x, y, 1.5, 1.1, 32) });
  const n = Math.min(l, 8);
  let logs = '';
  for (let i = 0; i < n; i++) {
    const [lx, ly] = P(x + 0.2 + (i % 4) * 0.28, y + 1.6 + Math.floor(i / 4) * 0.35, Math.floor(i / 4) * 0);
    logs += `<g transform="translate(${f1(lx)},${f1(ly)})"><rect x="-9" y="-6" width="16" height="6" rx="3" fill="url(#gWood)" class="e"/><ellipse cx="-9" cy="-3" rx="2.2" ry="3" fill="#d9b483" class="e"/></g>`;
  }
  out.push({ depth: x + y + 3.2, svg: logs, shadow: '' });
  return out;
}
function rock(x, y, s, z = 0) {
  const [sx, sy] = P(x, y, z);
  return `<g transform="translate(${f1(sx)},${f1(sy)}) scale(${f1(s)})"><path d="M-16,0 L-12,-14 L-2,-22 L10,-17 L17,-4 L12,2 L-8,3 Z" fill="url(#gRock)" class="e"/><path d="M-2,-22 L0,-6 L17,-4 M0,-6 L-12,2" class="crack"/></g>`;
}
function drawQuarry(l) {
  const [x, y] = SPOT.quarry, out = [];
  let s = rock(x + 0.6, y + 0.8, 1.6) + rock(x + 1.8, y + 0.5, 2.1) + rock(x + 3.2, y + 0.9, 1.7) + rock(x + 2.6, y + 1.5, 1.2);
  // 깎아 낸 단
  s += box(x + 1.3, y + 1.2, 1.2, 0.5, 10, '#b7b0a1', 0, { right: '#868073' });
  const n = Math.min(l, 8);
  for (let i = 0; i < n; i++) s += box(x + 0.3 + (i % 4) * 0.36, y + 1.55 + Math.floor(i / 4) * 0.3, 0.3, 0.24, 7, '#c9c2b2', 0, { right: '#8c8578' });
  // 기중기
  const [c1x, c1y] = P(x + 3.4, y + 1.6), [c2x, c2y] = P(x + 3.4, y + 1.6, 46);
  s += `<path d="M${f1(c1x)},${f1(c1y)} L${f1(c2x)},${f1(c2y)} L${f1(c2x - 26)},${f1(c2y + 6)} M${f1(c2x - 24)},${f1(c2y + 6)} v14" class="pole"/>`;
  out.push({ depth: x + y + 2.5, svg: s, shadow: '' });
  return out;
}
function drawMine(l) {
  const [x, y] = SPOT.mine, out = [];
  let s = rock(x + 0.6, y + 0.6, 1.9) + rock(x + 1.9, y + 0.5, 2.2);
  s += box(x + 1.0, y + 1.0, 0.9, 0.3, 22, C.timber) + faceY(y + 1.302, x + 1.15, x + 1.75, 0, 17, '#120d0a');
  for (let k = 0; k < 4; k++) s += line([x + 1.45 + k * 0.05, y + 1.4 + k * 0.4, 0], [x + 1.45 + k * 0.05 + 0.3, y + 1.4 + k * 0.4, 0], 'plank');
  s += line([x + 1.4, y + 1.3, 0.5], [x + 1.6, y + 2.9, 0.5], 'rail') + line([x + 1.75, y + 1.3, 0.5], [x + 1.95, y + 2.9, 0.5], 'rail');
  let cart = box(x + 1.45, y + 2.0, 0.45, 0.35, 8, '#5a5048', 2);
  if (l >= 2) { const [ox, oy] = P(x + 1.67, y + 2.17, 12); cart += `<circle cx="${f1(ox - 3)}" cy="${f1(oy)}" r="3" fill="#77736b"/><circle cx="${f1(ox + 3)}" cy="${f1(oy)}" r="3" fill="#8a857b"/>`; }
  out.push({ depth: x + y + 2.5, svg: s + cart, shadow: '' });
  return out;
}
function drawWalls() {
  const r = G.rank;
  if (r < 1) return [];
  const x0 = 5.6, y0 = 5.4, x1 = 11.2, y1 = 10.5, out = [];
  const gateS = [9.5, 10.7], gateN = [8.7, 9.7];
  const seg = (ax, ay, bx, by) => {
    const stone = r >= 3, h = stone ? 18 : 14, t = 0.22;
    const dx = bx - ax, dy = by - ay;
    let s;
    if (stone) {
      s = Math.abs(dx) > 0 ? box(ax, ay - t / 2, dx, t, h, C.stone, 0, { right: '#7c766b' }) + bricksY(ax, dx, ay + t / 2, 0, h) : box(ax - t / 2, ay, t, dy, h, C.stone, 0, { right: '#7c766b' }) + bricksX(ax + t / 2, ay, dy, 0, h);
      const n = Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / 0.35);
      for (let i = 0; i < n; i += 2) s += Math.abs(dx) > 0 ? box(ax + i * dx / n, ay - t / 2, dx / n, t, 5, C.stone, h) : box(ax - t / 2, ay + i * dy / n, t, dy / n, 5, C.stone, h);
    } else {
      s = '';
      const n = Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / 0.16);
      for (let i = 0; i <= n; i++) {
        const px = ax + dx * i / n, py = ay + dy * i / n, [sx, sy] = P(px, py), [tx, ty] = P(px, py, h + (i % 2) * 2);
        s += `<path d="M${f1(sx - 2.5)},${f1(sy)} V${f1(ty + 3)} L${f1(tx)},${f1(ty - 2)} L${f1(sx + 2.5)},${f1(ty + 3)} V${f1(sy)} Z" fill="${i % 2 ? '#8a5e36' : '#a0703f'}" class="e"/>`;
      }
    }
    return { depth: Math.max(ax, bx) + Math.max(ay, by) - 0.2, svg: s, shadow: '' };
  };
  out.push(seg(x0, y0, gateN[0], y0), seg(gateN[1], y0, x1, y0), seg(x0, y0, x0, y1), seg(x1, y0, x1, y1), seg(x0, y1, gateS[0], y1), seg(gateS[1], y1, x1, y1));
  if (r >= 3) {
    for (const [tx, ty] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) out.push({ depth: tx + ty + 0.3, svg: cyl(tx, ty, 0.34, 30, 0, C.stone, { bricks: true, crenel: true }), shadow: '' });
    for (const gx of gateS) out.push({ depth: gx + y1 + 0.3, svg: cyl(gx, y1, 0.26, 26, 0, C.stone, { crenel: true, win: true }), shadow: '' });
  }
  // 성문 횃불 (밤에 빛납니다)
  for (const gx of gateS) { const [sx, sy] = P(gx, y1 + 0.3, 16); out.push({ depth: gx + y1 + 0.5, svg: `<circle cx="${f1(sx)}" cy="${f1(sy)}" r="2.5" fill="#ffb43a" class="torch"/>`, shadow: '' }); }
  return out;
}
function emptyPlot(x, y, w, d) {
  let s = poly([[x, y], [x + w, y], [x + w, y + d], [x, y + d]], '#b09068', 'plot');
  for (const [px, py] of [[x, y], [x + w, y], [x + w, y + d], [x, y + d]]) s += line([px, py, 0], [px, py, 9], 'post');
  s += line([x, y + d, 6], [x + w, y + d, 6], 'rope') + line([x + w, y, 6], [x + w, y + d, 6], 'rope');
  const [sx, sy] = P(x + w * 0.5, y + d * 0.5);
  s += `<path d="M${f1(sx)},${f1(sy)} v-16" class="pole"/><rect x="${f1(sx - 9)}" y="${f1(sy - 22)}" width="18" height="9" fill="#c9a26a" class="e"/>`;
  return s;
}
function scaffold(x, y, w, d, h) {
  let s = '';
  for (const [px, py] of [[x - 0.1, y + d + 0.1], [x + w + 0.1, y + d + 0.1], [x + w + 0.1, y - 0.1]]) s += line([px, py, 0], [px, py, h], 'scaf');
  for (const z of [h * 0.35, h * 0.7, h]) s += line([x - 0.1, y + d + 0.1, z], [x + w + 0.1, y + d + 0.1, z], 'scaf') + line([x + w + 0.1, y + d + 0.1, z], [x + w + 0.1, y - 0.1, z], 'scaf');
  s += line([x - 0.1, y + d + 0.1, 0], [x + w + 0.1, y + d + 0.1, h * 0.7], 'scaf');
  const [hx, hy] = P(x + w + 0.1, y + d * 0.5, h + 4);
  s += `<g class="hammer" transform="translate(${f1(hx)},${f1(hy)})"><path d="M0,0 L8,-8" class="pole"/><rect x="5" y="-13" width="8" height="5" fill="#77736b" transform="rotate(45 9 -10)"/></g>`;
  return s;
}
// 건물 높이 (공사용 비계와 이름표 위치)
const BH = { manor: 60, chapel: 70, storage: 44, smithy: 36, lumber: 30, quarry: 30, mine: 30, market: 28, house: 38, farm: 10 };
const LABEL_AT = { farm: [7.2, 12.1], house: [13.6, 3.9], market: [13.4, 10.9] };

function plaque(x, y, z, text, sub) {
  const [sx, sy] = P(x, y, z);
  const w = text.length * 12.5 + (sub ? String(sub).length * 7.5 + 10 : 0) + 18;
  return `<g class="plaque" transform="translate(${f1(sx)},${f1(sy)})"><rect x="${f1(-w / 2)}" y="-10" width="${f1(w)}" height="19" rx="2"/><text x="${f1(-w / 2 + 9)}" y="0">${text}${sub !== undefined ? ` <tspan class="pl">${sub}</tspan>` : ''}</text></g>`;
}

// 나무와 덤불 (자리 고정)
let DECO_CACHE = null, DECO_SEASON = null;
function decoItems() {
  if (DECO_CACHE && DECO_SEASON === SEASON) return DECO_CACHE;
  DECO_SEASON = SEASON;
  const rr = srand(21), items = [];
  const free = (x, y) => !(y > RIVER.y0 - 0.4 && y < RIVER.y1 + 0.4) &&
    !Object.values(SPOT).some(([sx, sy, w, d]) => x > sx - 0.4 && x < sx + w + 0.3 && y > sy - 0.4 && y < sy + d + 0.3) &&
    !(x > 5.3 && x < 11.5 && y > 5.1 && y < 10.8) && Math.abs(x - y) > 0.9 && !(x > 8.4 && x < 10 && y < 7.6);
  // 숲 (왼쪽)
  for (let i = 0; i < 46; i++) { const x = rr() * 4.2, y = 8.6 + rr() * 7.2; if (free(x, y)) items.push({ x, y, k: rr() > 0.45 ? 1 : 0, s: 0.8 + rr() * 0.45 }); }
  // 강 건너 숲
  for (let i = 0; i < 26; i++) { const x = 5.2 + rr() * 5.2, y = rr() * 2.0; if (free(x, y)) items.push({ x, y, k: 1, s: 0.75 + rr() * 0.4 }); }
  for (let i = 0; i < 10; i++) { const x = 13.4 + rr() * 2.5, y = rr() * 2.0; if (free(x, y)) items.push({ x, y, k: 1, s: 0.75 + rr() * 0.3 }); }
  // 흩어진 나무와 덤불
  for (let i = 0; i < 40; i++) { const x = rr() * N, y = 3.6 + rr() * 12.3; if (free(x, y) && !(x > 11 && y > 3.8 && y < 11)) items.push({ x, y, k: rr() > 0.7 ? 1 : rr() > 0.4 ? 0 : 2, s: 0.7 + rr() * 0.4 }); }
  const vr = srand(31);
  DECO_CACHE = items.map(t => ({ depth: t.x + t.y, svg: t.k === 2 ? bush(t.x, t.y) : tree(t.x, t.y, t.s, t.k, (SEASON === 'spring' ? vr() < 0.3 : SEASON === 'autumn' ? vr() < 0.5 : false) ? 1 : 0), shadow: '' }));
  return DECO_CACHE;
}

const DRAW = { chapel: drawChapel, storage: drawStorage, smithy: drawSmithy, market: drawMarket, house: drawHouses, farm: drawFarm, lumber: drawLumber, quarry: drawQuarry, mine: drawMine };

// 그림 파일이 있으면 그것으로, 없으면 null (코드 그림 사용)
function artParts(k, l) {
  const [x, y, w, d] = SPOT[k];
  if (k === 'farm') return null;
  if (k === 'house') {
    if (!ART['house-1'] && !ART['house-2'] && !ART['house-3']) return null;
    const n = Math.min(l, HOUSE_SLOTS.length);
    return HOUSE_SLOTS.slice(0, n).map(([hx, hy], i) => {
      const a = artFor('house', (i % 3) + 1) || artFor('house', 3) || artFor('house', 2);
      return { depth: hx + hy + 2, svg: spriteAt(a, hx + 0.55, hy + 0.45, 'house'), shadow: '' };
    });
  }
  const a = artFor(k, artTier(l));
  if (!a) return null;
  const parts = [{ depth: x + y + w + d, svg: spriteAt(a, x + w / 2, y + d / 2, k), shadow: '' }];
  if (k === 'market') parts.unshift(DRAW.market(l)[0]); // 광장 바닥은 그대로
  return parts;
}

function renderScene(night) {
  const items = [...decoItems(), ...drawWalls()], plaques = [];
  const [mx, my, mw, md] = SPOT.manor;
  const manArt = artFor('manor', G.rank <= 1 ? 1 : G.rank <= 3 ? 2 : 3);
  const man = manArt ? [{ depth: mx + my + mw + md, svg: spriteAt(manArt, mx + mw / 2, my + md / 2, 'manor'), shadow: '' }] : drawManor();
  man.forEach(m => { m.svg = `<g class="bld" data-act="focus" data-k="rank">${m.svg}</g>`; });
  items.push(...man);
  plaques.push(plaque(mx + mw / 2, my + md + 0.4, 0, RANKS[G.rank].name.replace('령', '') + '의 성'));
  for (const k of Object.keys(DRAW)) {
    const b = BUILDINGS[k], l = lvl(k), q = G.queue.find(z => z.k === k), [x, y, w, d] = SPOT[k];
    if (G.rank < b.rank && l === 0) continue;
    let parts;
    if (l === 0) {
      const pw = Math.min(w, 1.6), pd = Math.min(d, 1.2), px = k === 'house' ? HOUSE_SLOTS[0][0] : k === 'farm' ? FIELD_SLOTS[0][0] : x, py = k === 'house' ? HOUSE_SLOTS[0][1] : k === 'farm' ? FIELD_SLOTS[0][1] : y;
      parts = [{ depth: px + py + pw + pd, svg: emptyPlot(px, py, pw, pd), shadow: '' }];
    } else parts = artParts(k, l) || DRAW[k](l);
    if (q) {
      const [sx, sy, sw, sd] = k === 'house' ? [...HOUSE_SLOTS[Math.min(l, HOUSE_SLOTS.length - 1)], 1.1, 0.9] : k === 'farm' ? [...FIELD_SLOTS[Math.min(l + 1, FIELD_SLOTS.length - 1)], 1.9, 1.5] : [x, y, Math.min(w, 2.6), Math.min(d, 1.6)];
      parts.push({ depth: sx + sy + sw + sd + 0.2, svg: scaffold(sx, sy, sw, sd, BH[k]), shadow: '' });
    }
    for (const p of parts) { if (p.depth > -10) p.svg = `<g class="bld${q ? ' busy' : ''}" data-act="focus" data-k="${k}">${p.svg}</g>`; else p.svg = `<g class="bld flat" data-act="focus" data-k="${k}">${p.svg}</g>`; }
    items.push(...parts);
    const la = LABEL_AT[k] || [x + w / 2, y + d + 0.35];
    plaques.push(plaque(la[0], la[1], k === 'farm' || k === 'house' || k === 'market' ? 0 : 0, b.name, l ? l : '빈 터'));
  }
  items.sort((a, b) => a.depth - b.depth);
  const shadows = items.map(i => i.shadow).filter(Boolean).join('');
  let s = `<g class="shadows" filter="url(#fBlur)" clip-path="url(#cIsland)">${shadows}</g>` + items.map(i => i.svg).join('');
  if (night) {
    const wins = s.match(/<polygon [^>]*class="win"\/>|<rect [^>]*class="win"\/>/g) || [];
    s += `<rect width="${SCENE_W}" height="${SCENE_H}" class="night-veil"/>`;
    const rr = srand(11);
    for (let i = 0; i < 50; i++) s += `<circle cx="${f1(rr() * SCENE_W)}" cy="${f1(rr() * 150)}" r="${f1(0.5 + rr() * 1.2)}" class="star"/>`;
    s += `<circle cx="860" cy="60" r="20" class="moon-disc"/><circle cx="869" cy="54" r="18" class="moon-cut"/>`;
    s += wins.map(w => w.replace('class="win"', 'class="win lit"').replace(/fill="[^"]*"/, 'fill="#ffd56b"')).join('');
    const torches = s.match(/<circle [^>]*class="torch"\/>/g) || [];
    s += torches.map(t => t.replace('class="torch"', 'class="torch lit"').replace(/r="[^"]*"/, 'r="14" fill="url(#gGlow)"')).join('');
    const forge = s.match(/<polygon [^>]*class="forge"\/>/g) || [];
    s += forge.join('');
  }
  s += `<rect width="${SCENE_W}" height="${SCENE_H}" fill="url(#gVig)" pointer-events="none"/>`;
  s += `<g class="plaque season" transform="translate(66,26)"><rect x="-46" y="-11" width="92" height="22" rx="2"/><text x="0" y="0" text-anchor="middle">${SEASON_NAMES[SEASON]}${G.settings.season && G.settings.season !== 'auto' ? ' (미리보기)' : ''}</text></g>`;
  return s + plaques.join('');
}

// 영지민이 길을 오갑니다
function screenPath(pl) { return 'M' + pl.map(p => P(p[0], p[1]).map(f1).join(',')).join(' L'); }
function sceneWalkers() {
  const n = Math.min(9, Math.ceil(G.pop / 4));
  const paths = [screenPath(ROAD_MAIN), screenPath(ROAD_NORTH), screenPath([[9.6, 9.9], [9.2, 7.4]]), screenPath([[11.2, 11.4], [12.6, 11.8]]), screenPath([[6.8, 11.8], [9.6, 11.4]])];
  const cols = ['#8e3b2a', '#2f5b8c', '#566b2d', '#7a4a2a', '#7c3b6b', '#9a5522'];
  let s = '';
  for (let i = 0; i < n; i++) {
    const p = paths[i % paths.length], dur = 26 + (i * 7) % 15, begin = -(i * 6.1);
    s += `<g class="walker"><ellipse cx="2" cy="0.5" rx="4" ry="1.5" class="tshadow"/><path d="M-2.5,0 L-2,-7 H2 L2.5,0 Z" fill="${cols[i % cols.length]}"/><circle cy="-9" r="2.2" fill="#e5c39a"/><animateMotion dur="${dur}s" begin="${begin}s" repeatCount="indefinite" path="${p}" keyPoints="${i % 2 ? '1;0' : '0;1'}" keyTimes="0;1" calcMode="linear"/></g>`;
  }
  return s;
}

// 내리는 눈, 꽃잎, 낙엽
function sceneWeather(night) {
  if (SEASON === 'summer') return '';
  const rr = srand(SEASON.length * 17), n = SEASON === 'winter' ? 90 : 26;
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = rr() * SCENE_W, dur = (SEASON === 'winter' ? 7 : 11) + rr() * 6, delay = -rr() * dur, drift = (rr() - 0.5) * 120;
    const style = `animation-duration:${f1(dur)}s;animation-delay:${f1(delay)}s;--drift:${f1(drift)}px`;
    if (SEASON === 'winter') s += `<circle cx="${f1(x)}" cy="-10" r="${f1(1 + rr() * 1.8)}" class="flake" style="${style}"/>`;
    else s += `<ellipse cx="${f1(x)}" cy="-10" rx="2.6" ry="1.4" fill="${SEASON === 'spring' ? ['#f9c6d6', '#ffffff', '#f4a6c0'][i % 3] : ['#d0702a', '#e9b043', '#9b3e1c'][i % 3]}" class="leaf" style="${style}"/>`;
  }
  return s;
}
