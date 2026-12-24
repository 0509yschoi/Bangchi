'use strict';
// =====================================================
//  변방의 영지 - 그림 파일(스프라이트) 불러오기
//  assets/art/ 폴더에 정해진 이름의 PNG를 넣으면 그 건물은 그림으로 바뀝니다.
//  그림이 없는 건물은 코드로 그린 그림이 그대로 나옵니다.
//  이름 규칙은 ART_GUIDE.md를 보십시오.
// =====================================================

const ART = {};
const ART_DIR = 'assets/art/';
// 건물-단계. 단계 1 = 건물 1~3단계, 2 = 4~7단계, 3 = 8단계 이상. 영주관은 작위 기준.
const ART_NAMES = ['manor-1', 'manor-2', 'manor-3', 'house-1', 'house-2', 'house-3']
  .concat(...['storage', 'smithy', 'market', 'lumber', 'quarry', 'mine', 'chapel'].map(k => [1, 2, 3].map(t => `${k}-${t}`)));

// 그림마다 크기와 위치를 미세 조정하는 곳입니다.
// w: 화면에서의 너비, ay: 그림 위에서부터 땅이 닿는 지점의 비율, ox/oy: 좌우/상하 이동
const ART_SIZE = { manor: 200, house: 80, storage: 130, smithy: 105, market: 210, lumber: 115, quarry: 210, mine: 175, chapel: 125 };
const ART_TUNE = {};

function loadArt(onChange) {
  let pending = null;
  const changed = () => { clearTimeout(pending); pending = setTimeout(onChange, 50); };
  for (const name of ART_NAMES) for (const suf of ['', '-winter']) {
    const img = new Image();
    img.onload = () => { ART[name + suf] = { file: img.src, ratio: img.naturalHeight / img.naturalWidth }; changed(); };
    img.onerror = () => {};
    img.src = ART_DIR + name + suf + '.png';
  }
}
const artTier = l => (l <= 3 ? 1 : l <= 7 ? 2 : 3);
// 이 건물·단계에 쓸 그림 (없으면 더 낮은 단계 그림, 그래도 없으면 null)
function artFor(base, tier) {
  for (let t = tier; t >= 1; t--) {
    const key = `${base}-${t}`;
    const a = (SEASON === 'winter' && ART[key + '-winter']) || ART[key];
    if (a) return { ...a, key };
  }
  return null;
}
// 땅 위의 점 (gx, gy)에 그림을 세웁니다
function spriteAt(a, gx, gy, kind) {
  const t = ART_TUNE[a.key] || {}, w = t.w || ART_SIZE[kind] || 120, h = w * a.ratio, ay = t.ay ?? 0.86;
  const [sx, sy] = P(gx, gy);
  const x = sx - w / 2 + (t.ox || 0), y = sy - h * ay + (t.oy || 0);
  return `<image href="${a.file}" x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" class="sprite"/>`;
}
