'use strict';
// =====================================================
//  변방의 영지 - 목표와 전경 거두기
//  1) 목표 사슬: 항상 지금 할 일 하나를 전경 아래에 보여 줍니다 (집사 한스)
//  2) 오늘의 할 일 3개와 출석 도장
//  3) 업적: 동/은/금, 받으면 작은 영구 보너스
//  4) 전경에 떠오르는 방울과 지나가는 손님
//
//  밖으로 내보내는 것: questBarHtml, dailyHtml, achievementsHtml, sceneTapRender
//  저장: G.quests (구조는 fill() 참고)
// =====================================================
(() => {

const NUM_KO = n => Math.floor(n).toLocaleString('ko-KR');
const has = n => typeof window[n] === 'function';
const st = () => G.quests.st;
const sfx = n => { if (window.Sfx) Sfx.play(n); };

// ---------- 저장 구조 ----------
const ST0 = {
  tap: 0, combo: 0, combo4: 0, visitor: 0, stag: 0,            // 방울, 최고 연속, 연속 5 달성 횟수, 손님, 황금 사슴
  explore: 0, depth: 0, petition: 0, caravan: 0, trade: 0,     // 탐험, 최고 깊이, 청원 답, 상단, 상단 수입
  build: 0, start: 0, worker: 0, recruit: 0, rlvl: 0, seat: 0, // 완공, 착공, 배치, 영입, 단련, 자리 앉히기
  box: 0, stamp: 0, ad: 0, legacy: 0,                          // 일일 궤짝, 출석, 광고, 유산
  rank: 0, pop: 0, tot: 0, gold: 0, relic: 0, ret: 0,          // 여기부터는 지금까지의 최고 기록
};
function fill() {
  const q = G.quests = G.quests || {};
  q.done = q.done || {};            // 보상을 받은 목표 { id: 1 }
  q.st = Object.assign({}, ST0, q.st);
  q.st.tk = q.st.tk || {};          // 자원별 거둔 방울 { farm, lumber, quarry, mine, house }
  q.st.lv = q.st.lv || {};          // 건물별 최고 단계 { farm: 3, ... }
  q.seen = q.seen || {};            // 손님 도감 { sheep: 4, ... }
  q.ach = q.ach || {};              // 받은 업적 단계 { tap: 2, ... }
  q.daily = q.daily || { day: 0, t: [], box: 0, dbl: 0 };
  q.att = q.att || { day: 0, n: 0 }; // 마지막 출석 날짜, 누적 도장 수
  q.end = q.end || { n: 0, at: -1, base: 0 }; // 사슬이 끝난 뒤의 이어지는 목표
  q.stag = q.stag || 0;             // 광고로 불러 둔 황금 사슴 (누를 때까지 기다립니다)
  // 옛 저장: 이미 쌓아 온 기록을 인정합니다
  const s = q.st, old = G.stats || {};
  s.build = Math.max(s.build, old.built || 0);
  s.start = Math.max(s.start, old.built || 0);
  s.caravan = Math.max(s.caravan, old.caravans || 0);
  s.trade = Math.max(s.trade, old.goldEarned || 0);
  s.petition = Math.max(s.petition, old.petitions || 0);
  s.explore = Math.max(s.explore, old.explores || 0);
}
// 지금 상태에서 최고 기록을 갱신합니다 (가문을 새로 열어 건물이 낮아져도 기록은 남습니다)
function records() {
  const s = st();
  let tot = 0;
  for (const k of BUILD_ORDER) { const l = G.b[k] ? G.b[k].lvl : 0; tot += l; if (l > (s.lv[k] || 0)) s.lv[k] = l; }
  if (tot > s.tot) s.tot = tot;
  if (G.rank > s.rank) s.rank = G.rank;
  if (G.pop > s.pop) s.pop = G.pop;
  if (G.res.gold > s.gold) s.gold = Math.floor(G.res.gold);
  const r = relicN(), p = retN();
  if (r > s.relic) s.relic = r;
  if (p > s.ret) s.ret = p;
}

// ---------- 다른 모듈 엿보기 (없어도 돌아갑니다) ----------
const modOn = id => !!G[id];
const count = o => (Array.isArray(o) ? o.length : o && typeof o === 'object' ? Object.keys(o).filter(k => o[k]).length : 0);
function retN() { return G.people ? count(G.people.list) : 0; }
function relicN() { return G.explore ? count(G.explore.relics) : 0; }
function seatN() { return G.people ? count(G.people.seats) : 0; }

// ---------- 보상 ----------
// { m: 모든 자원 몇 분치, g: 금화만 몇 분치 더, mood: 민심, fame: 신망, trip: 원정 }
const REW = 0.4;   // 목표와 일일 보상의 크기 (m, g에 곱합니다)
function rewRes(r) {
  const out = {}, a = r.m ? income(r.m * REW) : {}, g = r.g ? income(r.g * REW).gold || 0 : 0;
  for (const k of RES_KEYS) if (a[k] >= 1) out[k] = nice(a[k]);
  if (g) out.gold = nice((a.gold || 0) + g);
  return out;
}
// 보기 좋은 숫자로 (매초 조금씩 흔들려 화면을 다시 그리지 않게)
function nice(n) { if (n < 20) return Math.max(1, Math.round(n)); const p = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; }
const canFame = () => has('addFame') && modOn('people');
const canTrip = () => has('addExpedition') && modOn('explore');
function rewText(r) {
  const res = rewRes(r), a = RES_KEYS.filter(k => res[k]).map(k => RES_INFO[k].icon + NUM_KO(res[k]));
  if (r.mood) a.push(`민심+${r.mood}`);
  if (r.fame && canFame()) a.push(`신망+${r.fame}`);
  if (r.trip && canTrip()) a.push(`원정+${r.trip}`);
  return a.join(' ');
}
function give(r) {
  const t = rewText(r), res = rewRes(r);
  gain(res, { over: true });
  if (r.mood && has('addMood')) addMood(r.mood);
  if (r.fame && canFame()) addFame(r.fame);
  if (r.trip && canTrip()) addExpedition(r.trip);
  return t;
}

// =====================================================
//  1. 목표 사슬
//  v() >= n 이면 달성. 모두 누적 통계나 최고 기록이라 뒤로 가지 않습니다.
//  on() 이 거짓이면 그 목표는 건너뜁니다 (해당 모듈이 없을 때).
//  go: 'b:건물', 't:탭', 'scene', 'rank', 'petition'
// =====================================================
const L = k => () => st().lv[k] || 0;
const S = k => () => st()[k];
const b = (id, k, n, r, say, ok, t) => ({ id, t: t || (n === 1 ? `${j(BUILDINGS[k].name, '을')} 짓기` : `${j(BUILDINGS[k].name, '을')} ${n}단계로 올리기`), n, v: L(k), go: 'b:' + k, r, say, ok });
const rk = (id, n, r, say, ok) => ({ id, t: `${RANKS[n].title} 작위 받기`, n: 1, v: () => (st().rank >= n ? 1 : 0), go: 'rank', r, say, ok });
const PEOPLE = () => modOn('people'), EXPLORE = () => modOn('explore');

const CHAIN = [
  // --- 여기까지가 튜토리얼 ---
  { id: 'work', t: '노는 이에게 일거리 주기', n: 1, v: () => (st().worker > 0 || idlePop() <= 0 || BUILD_ORDER.reduce((n, k) => n + (G.b[k].w || 0), 0) > 6 ? 1 : 0), go: 'b:farm', r: { m: 2, g: 6 }, say: '저기 하품하는 자에게 괭이를 쥐여 주시지요.', ok: '하품이 멎었습니다. 저만 빼고요.' },
  b('lum2', 'lumber', 2, { m: 2, g: 8 }, '도끼는 있는데 세워 둘 자리가 없답니다.', '나무들이 긴장하기 시작했습니다.'),
  { id: 'tap5', t: '전경에 뜬 방울 5개 거두기', n: 5, v: S('tap'), go: 'scene', r: { m: 2, g: 8 }, say: '톡 누르십시오. 체면은 제가 지켜 드리지요.', ok: '손끝이 제법 야무지십니다.' },
  { id: 'exp1', t: '첫 탐험 다녀오기', n: 1, v: S('explore'), go: 't:explore', on: EXPLORE, r: { m: 18, g: 14, fame: 2 }, say: '숲 너머가 저도 사십 년째 궁금합니다.', ok: '무사하시군요. 장화 값은 장부에 달았습니다.' },
  b('house2', 'house', 2, { m: 3, g: 10 }, '한 집에 여섯이 자니 코골이가 합창입니다.', '오늘 밤은 조용히 자겠습니다.'),
  { id: 'rec1', t: '첫 가신 맞이하기', n: 1, v: S('ret'), go: 't:people', on: PEOPLE, r: { m: 3, g: 10, trip: 1 }, say: '저 혼자서는 이제 계단이 벅찹니다.', ok: '드디어 험담을 나눌 동료가 생겼습니다.' },
  { id: 'seat1', t: '가신을 자리에 앉히기', n: 1, v: () => Math.max(st().seat, seatN()), go: 't:people', on: PEOPLE, r: { m: 3, g: 10, fame: 2 }, say: '서 있는 가신은 밥만 축냅니다.', ok: '의자가 모자라 제 것을 내주었습니다.' },
  b('farm3', 'farm', 3, { m: 4, g: 12 }, '빵이 있어야 충성도 부풉니다.', '밀밭이 제 걱정보다 넓어졌습니다.'),
  { id: 'pet1', t: '청원에 답하기', n: 1, v: S('petition'), go: 'petition', r: { m: 4, g: 12, mood: 3 }, say: '문 앞에 줄이 깁니다. 그중 하나는 염소입니다.', ok: '염소도 만족하고 돌아갔습니다.' },
  rk('rank1', 1, { m: 8, fame: 3, trip: 1 }, '왕도에 보낼 편지는 삼 년 전에 써 두었습니다.', '남작님! 입에 착 붙습니다.'),
  // --- 남작령 ---
  b('mkt1', 'market', 1, { m: 5, g: 5 }, '남는 목재를 쌓아 두느니 파는 편이 낫습니다.', '벌써 누가 제 모자 값을 묻습니다.'),
  { id: 'cv1', t: '첫 상단 보내기', n: 1, v: S('caravan'), go: 't:trade', r: { m: 5, g: 5 }, say: '실으면 짐이고, 팔고 오면 금화입니다.', ok: '반대쪽으로 갔다가 다시 떠났습니다.' },
  { id: 'combo3', t: '방울 3개 연속으로 거두기', n: 3, v: S('combo'), go: 'scene', r: { m: 5 }, say: '2초 안에 이어 누르면 덤이 붙습니다.', ok: '방금 손이 안 보였습니다.' },
  b('quarry3', 'quarry', 3, { m: 5 }, '돌은 배신하지 않습니다. 발등에 떨어질 뿐.', '석공이 제 발등에 사과했습니다.'),
  { id: 'vis3', t: '전경에 온 손님 3번 맞이하기', n: 3, v: S('visitor'), go: 'scene', r: { m: 5, mood: 4 }, say: '양이나 악사가 지나가면 눌러 주십시오.', ok: '소문이 났습니다. 다행히 좋은 쪽으로요.' },
  b('sto3', 'storage', 3, { m: 6 }, '창고가 넘쳐 제 방에 감자가 쌓입니다.', '드디어 제 침대를 되찾았습니다.'),
  b('mine1', 'mine', 1, { m: 6 }, '땅속에 철이 있답니다. 두더지에게 들었습니다.', '두더지에게 사례를 보냈습니다.'),
  { id: 'exp5', t: '탐험 5번 다녀오기', n: 5, v: S('explore'), go: 't:explore', on: EXPLORE, r: { m: 6, fame: 4 }, say: '지도의 빈칸이 영주님을 부릅니다. 저 말고요.', ok: '지도가 낙서장 신세를 벗었습니다.' },
  { id: 'ret2', t: '가신 2명 거느리기', n: 2, v: S('ret'), go: 't:people', on: PEOPLE, r: { m: 6, trip: 1 }, say: '둘이면 말다툼, 저까지 셋이면 회의입니다.', ok: '첫 회의 안건은 점심이었습니다.' },
  b('lum5', 'lumber', 5, { m: 7 }, '벌목장이 자꾸 숲을 노려봅니다. 키워 주시지요.', '숲이 한 걸음 물러섰습니다.'),
  { id: 'pet6', t: '청원 6건에 답하기', n: 6, v: S('petition'), go: 'petition', r: { m: 7, mood: 5 }, say: '답장이 명문입니다. 글씨만 빼면요.', ok: '대필가를 구하자는 청원이 새로 왔습니다.' },
  { id: 'pop18', t: '영지민 18명 모으기', n: 18, v: S('pop'), go: 'b:house', r: { m: 8 }, say: '이름 외우기가 벅차지만 더 부르시지요.', ok: "이제 다들 '거기 자네'로 부릅니다." },
  { id: 'cv5', t: '상단 5번 보내기', n: 5, v: S('caravan'), go: 't:trade', r: { m: 8, g: 6 }, say: '강변에서 우리 돌빵이 유명합니다. 진짜 돌이라서요.', ok: '환불 요청은 제가 잘 묻어 두었습니다.' },
  { id: 'tap60', t: '방울 60개 거두기', n: 60, v: S('tap'), go: 'scene', r: { m: 8 }, say: '영주님의 엄지가 영지의 셋째 일꾼입니다.', ok: '엄지에게도 품삯을 줘야겠습니다.' },
  { id: 'tot2', t: () => `건물 총 단계 ${tot(2)} 채우기`, n: () => tot(2), v: S('tot'), go: 't:estate', r: { m: 10 }, say: '왕도 사절은 지붕부터 셉니다.', ok: '사절이 세다가 졸았다고 합니다.' },
  rk('rank2', 2, { m: 12, fame: 6, trip: 2 }, '자작 의자는 남작 의자보다 삐걱임이 덜합니다.', '자작님, 삐걱임은 제 무릎 소리였습니다.'),
  // --- 자작령 ---
  b('smi1', 'smithy', 1, { m: 8 }, '숟가락으로 땅을 파는 자가 있습니다. 연장을 주시지요.', '숟가락이 식탁으로 돌아왔습니다.'),
  { id: 'relic1', t: '탐험에서 유물 1점 찾기', n: 1, v: S('relic'), go: 't:explore', on: EXPLORE, r: { m: 10, fame: 5 }, say: '옛 물건은 깊은 곳에 있습니다. 저처럼 지하실에요.', ok: '먼지를 턴 것은 저입니다. 적어 두십시오.' },
  { id: 'rlv3', t: '가신 3번 단련하기', n: 3, v: S('rlvl'), go: 't:people', on: PEOPLE, r: { m: 10, trip: 1 }, say: '가신도 밭과 같습니다. 가꾸면 자랍니다.', ok: '팔 굽혀 펴기는 저만 면제받았습니다.' },
  { id: 'dep5', t: '탐험에서 다섯 걸음 깊이 들어가기', n: 5, v: S('depth'), go: 't:explore', on: EXPLORE, r: { m: 10, fame: 4 }, say: '한 걸음만 더. 다들 그러다 양말을 잃습니다.', ok: '양말이 한 짝 비지만 훌륭하십니다.' },
  b('mine5', 'mine', 5, { m: 10 }, '두더지가 자기 몫을 늘려 달라 합니다.', '두더지와의 협상은 순조롭습니다.'),
  { id: 'dex6', t: '손님 도감 6종 채우기', n: 6, v: () => dexN(), go: 'scene', r: { m: 10, mood: 5 }, say: '손님을 그려 두고 있습니다. 양은 참 못 그리겠더군요.', ok: '제 그림 실력은 묻지 말아 주십시오.' },
  { id: 'cv15', t: '상단 15번 보내기', n: 15, v: S('caravan'), go: 't:trade', r: { m: 12 }, say: '수레바퀴는 구를 때가 가장 조용합니다.', ok: '이제 말들이 길을 알아서 갑니다.' },
  b('house8', 'house', 8, { m: 12 }, '이웃 영지에서 이삿짐이 온답니다. 방이 없습니다.', '집집마다 문패 자랑이 한창입니다.'),
  { id: 'ret4', t: '가신 4명 거느리기', n: 4, v: S('ret'), go: 't:people', on: PEOPLE, r: { m: 12, trip: 2 }, say: '넷이면 식탁 네 귀퉁이가 찹니다. 저는 서지요.', ok: '제 의자는 끝내 돌아오지 않았습니다.' },
  rk('rank3', 3, { m: 15, fame: 10, trip: 2 }, '백작이 되시면 저도 백작의 집사가 됩니다.', '백작의 집사 한스입니다. 울림이 다르군요.'),
  // --- 백작령 ---
  b('cha1', 'chapel', 1, { m: 12, mood: 5 }, '종이 없어 제가 소리로 시각을 알리고 있습니다.', '댕. 마지막으로 해 보았습니다.'),
  { id: 'exp15', t: '탐험 15번 다녀오기', n: 15, v: S('explore'), go: 't:explore', on: EXPLORE, r: { m: 12, fame: 6 }, say: '이제 숲이 영주님을 보면 길을 비킵니다.', ok: '장화만 열두 켤레째입니다.' },
  { id: 'tap250', t: '방울 250개 거두기', n: 250, v: S('tap'), go: 'scene', r: { m: 14 }, say: '제 조카도 방울을 좋아합니다. 네 살입니다.', ok: '조카가 영주님을 존경한답니다.' },
  b('smi5', 'smithy', 5, { m: 14 }, '망치 소리에 맞춰 닭이 웁니다. 하루 종일요.', '닭이 박자를 완전히 익혔습니다.'),
  { id: 'relic3', t: '유물 3점 모으기', n: 3, v: S('relic'), go: 't:explore', on: EXPLORE, r: { m: 14, fame: 8 }, say: '진열장을 짰습니다. 지금은 제 찻잔이 전시 중입니다.', ok: '찻잔은 명예롭게 물러났습니다.' },
  { id: 'pop40', t: '영지민 40명 모으기', n: 40, v: S('pop'), go: 'b:house', r: { m: 15 }, say: '마흔이면 축제 때 줄다리기가 됩니다.', ok: '줄이 끊어졌습니다. 모두 이겼다고 합니다.' },
  rk('rank4', 4, { m: 18, fame: 12, trip: 3 }, '후작 망토는 깁니다. 밟고 넘어지는 건 제 몫이고요.', '첫날에만 세 번 넘어졌습니다. 제가요.'),
  // --- 후작령 ---
  { id: 'ret6', t: '가신 6명 거느리기', n: 6, v: S('ret'), go: 't:people', on: PEOPLE, r: { m: 15, trip: 2 }, say: '여섯이면 노래패도 되고 말썽도 됩니다.', ok: '말썽이 먼저였습니다.' },
  b('mkt10', 'market', 10, { m: 15, g: 10 }, '왕도 상인이 우리 시장을 구경 온답니다.', '구경 왔다가 가게를 차렸습니다.'),
  { id: 'relic6', t: '유물 6점 모으기', n: 6, v: S('relic'), go: 't:explore', on: EXPLORE, r: { m: 18, fame: 10 }, say: '학자들이 편지를 보냅니다. 전부 빌려 달라는군요.', ok: '빌려주면 안 돌아옵니다. 제 의자처럼요.' },
  { id: 'tot5', t: () => `건물 총 단계 ${tot(5)} 채우기`, n: () => tot(5), v: S('tot'), go: 't:estate', r: { m: 18 }, say: '변방이라 부르기 민망한 지붕 숲입니다.', ok: '지도 만드는 이가 종이를 더 샀습니다.' },
  rk('rank5', 5, { m: 30, fame: 20, trip: 3 }, '공작령입니다, 영주님. 제 무릎이 먼저 떱니다.', '공작님. 사십 년 모신 보람이 있습니다.'),
  // --- 공작령, 그 뒤 ---
  { id: 'leg1', t: '가문의 유산 남기기', n: 1, v: S('legacy'), go: 't:more', on: () => has('legacyHtml') || has('legacyCan') || G.legacy !== undefined, r: { m: 20, fame: 10, trip: 3 }, say: '이름은 돌보다 오래갑니다. 다음 대를 여시지요.', ok: '새 영주님, 한스입니다. 네, 그 한스입니다.' },
];
function tot(r) { return Math.max(1, RANKS[r].levels - (r > 2 ? 10 : 4)); }

// 사슬이 끝나면 이어지는 목표. 시작할 때의 기록(base)에서 n만큼 더 하면 됩니다.
const ENDLESS = [
  { k: 'tap', n: 60, t: n => `방울 ${n}개 더 거두기`, go: 'scene', say: '엄지는 녹슬지 않는 연장입니다.' },
  { k: 'explore', n: 4, t: n => `탐험 ${n}번 더 다녀오기`, go: 't:explore', on: EXPLORE, say: '지도 뒷면도 비어 있더군요.' },
  { k: 'visitor', n: 6, t: n => `손님 ${n}번 더 맞이하기`, go: 'scene', say: '찻물은 늘 올려 두고 있습니다.' },
  { k: 'petition', n: 4, t: n => `청원 ${n}건 더 답하기`, go: 'petition', say: '오늘은 거위가 줄을 섰습니다.' },
  { k: 'caravan', n: 5, t: n => `상단 ${n}번 더 보내기`, go: 't:trade', on: () => lvl('market') > 0, say: '말들이 산책을 기다립니다.' },
  { k: 'start', n: 2, t: n => `공사 ${n}건 벌이기`, go: 't:estate', on: () => BUILD_ORDER.some(k => G.rank >= BUILDINGS[k].rank && lvl(k) < RANKS[G.rank].maxLvl), say: '망치 소리가 없으니 허전합니다.' },
];
function endless() {
  const e = G.quests.end, D = i => ENDLESS[i % ENDLESS.length];
  // 지금 할 수 없는 일이면 다음 것으로 넘깁니다 (방울은 늘 할 수 있습니다)
  for (let i = 0; i < ENDLESS.length && D(e.n).on && !D(e.n).on(); i++) e.n++;
  const d = D(e.n);
  if (e.at !== e.n) { e.at = e.n; e.base = st()[d.k]; } // 기준선은 그 목표를 처음 볼 때
  return { id: 'end' + e.n, end: true, t: d.t(d.n), n: d.n, v: () => Math.max(0, st()[d.k] - e.base), go: d.go, r: { m: 10, fame: 3 }, say: d.say, ok: '훌륭합니다. 장부에 금색으로 적겠습니다.' };
}
let CUR = null; // 지금 목표 (받거나 새로 불러오면 다시 찾습니다)
function current() {
  if (CUR && !CUR.end && !G.quests.done[CUR.id] && (!CUR.on || CUR.on())) return CUR;
  CUR = CHAIN.find(q => !G.quests.done[q.id] && (!q.on || q.on())) || endless();
  return CUR;
}
const val = x => (typeof x === 'function' ? x() : x);
const isDone = q => q.v() >= val(q.n);

const HANS = `<svg class="qhans" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="#4a3a26"/><circle cx="24" cy="24" r="22" fill="#6d5a3c"/>
<path d="M6,46 Q7,35 17,33 H31 Q41,35 42,46 Q24,50 6,46Z" fill="#231c18"/><path d="M19,33 L24,45 L29,33 Q24,36 19,33Z" fill="#f3ead6"/><path d="M24,37 l-4.5,-2.6 v5.2z M24,37 l4.5,-2.6 v5.2z" fill="#9b2d24"/>
<path d="M13,20 Q12,8 24,8 Q36,8 35,20 Q35,34 24,35 Q13,34 13,20Z" fill="#e9c6a0"/><path d="M13,24 Q9,20 11,13 Q13,10 16,11 Q13,16 14,24Z M35,24 Q39,20 37,13 Q35,10 32,11 Q35,16 34,24Z" fill="#f4efe4"/>
<path d="M16,17.5 q3,-2.6 6,-.8 M26,16.2 q3,-2.4 6,.4" stroke="#f4efe4" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="19.3" cy="21" r="1.3" fill="#2a1c12"/><circle cx="28.7" cy="21" r="1.3" fill="#2a1c12"/>
<circle cx="28.7" cy="21" r="4.2" fill="#fff" fill-opacity=".18" stroke="#d9b45a" stroke-width="1.2"/><path d="M32.6,22.6 Q35,30 32,36" stroke="#d9b45a" stroke-width=".8" fill="none"/>
<path d="M24,21 q-2.4,4.6 .4,5" stroke="#c0906a" stroke-width="1.2" fill="none"/><path d="M24,27 Q20,24.6 15.4,29.4 Q20.4,31.4 24,28.8 Q27.6,31.4 32.6,29.4 Q28,24.6 24,27Z" fill="#fbf7ee"/>
<circle cx="24" cy="24" r="22.4" fill="none" stroke="#c9a24a" stroke-width="1.4"/></svg>`;

function questBarHtml() {
  if (!G || !G.quests) return '';
  records();
  rollDaily(); // 모든 모듈이 준비된 뒤라야 할 수 있는 일만 고를 수 있습니다
  const q = current(), n = val(q.n), v = Math.min(n, Math.floor(q.v())), done = v >= n;
  const cnt = n > 1 ? `<span class="qcnt">${NUM_KO(v)}/${NUM_KO(n)}</span>` : '';
  const pct = done ? 100 : Math.round(v / n * 100);
  const body = `${HANS}<span class="qtx"><span class="qhead"><b>${esc(val(q.t))}</b>${cnt}</span><span class="qsay">${esc(done ? q.ok : q.say)}</span>` +
    `<span class="qrew"><span class="qprog" aria-hidden="true"><i style="width:${pct}%"></i></span><span class="qgift">${rewText(q.r)}</span></span></span>`;
  if (done) return `<button class="qbar ready" data-act="quests:claim" data-id="${q.id}">${body}<span class="qbtn claim">보상<br>받기</span></button>`;
  return `<button class="qbar" data-act="quests:go">${body}<span class="qbtn">가기</span></button>`;
}
function claim(ds, el) {
  records();
  const q = current();
  if (ds.id !== q.id || !isDone(q)) return;
  if (q.end) G.quests.end.n++; else G.quests.done[q.id] = 1;
  CUR = null;
  const t = give(q.r);
  if (window.Juice && el) { Juice.burst(el, '🪙', 10); Juice.float(el, t, 'gold'); }
  sfx('good');
  log('📌', `${val(q.t)} 완수. ${t}`, 'gain');
  emit('quest', { id: q.id });
  if (q.id === 'pet1' && window.Juice && Juice.banner) Juice.banner('영지 살림 수습 끝', '이제 왕도에 이름을 알릴 때입니다', '👑');
}
function go(ds) {
  const [w, k] = String(ds.go || current().go).split(':');
  if (w === 'b') return has('focusBuilding') && focusBuilding(k);
  if (w === 't') return tabTo(k);
  if (w === 'rank') return goRank();
  if (w === 'petition') return goPetition();
  tabTo('estate');
  hintScene();
}
function tabTo(t) { if (has('gotoTab')) gotoTab(t); }
function goRank() { if (has('focusBuilding')) focusBuilding('rank'); else tabTo('estate'); }
function goPetition() { tabTo('estate'); if (G.petitions.length) CORE_ACTS.petition(); else { if (has('toast')) toast('새 청원이 곧 들어옵니다.'); } }
function hintScene() {
  const box = document.querySelector('.scene-box'), g = document.getElementById('scene-tap');
  if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (g) { g.classList.remove('hint'); void g.getBoundingClientRect(); g.classList.add('hint'); }
}

// =====================================================
//  2. 오늘의 할 일과 출석
// =====================================================
const today = () => Math.floor((Date.now() + 9 * 3600e3) / 864e5); // 한국 날짜
const DAILY = [
  { k: 'tap', n: 30, t: '방울 30개 거두기', go: 'scene' },
  { k: 'visitor', n: 3, t: '손님 3번 맞이하기', go: 'scene' },
  { k: 'combo4', n: 2, t: '방울 4연속 거두기 2번', go: 'scene', on: () => tapKinds() >= 4 },
  { k: 'petition', n: 3, t: '청원 3건 답하기', go: 'petition' },
  { k: 'explore', n: 2, t: '탐험 2번 다녀오기', go: 't:explore', on: EXPLORE },
  { k: 'caravan', n: 3, t: '상단 3번 보내기', go: 't:trade', on: () => lvl('market') > 0 },
  { k: 'start', n: 2, t: '공사 2건 벌이기', go: 't:estate', on: () => BUILD_ORDER.filter(k => G.rank >= BUILDINGS[k].rank && lvl(k) < RANKS[G.rank].maxLvl).length >= 2 },
  { k: 'housetap', n: 8, t: '세금 방울 8개 거두기', go: 'scene' },
];
const DAILY_BOX = { m: 20, mood: 3, fame: 3 };
const ATTEND = [{ m: 6 }, { trip: 1, m: 4 }, { m: 10 }, { fame: 4, m: 6 }, { m: 14 }, { trip: 2, m: 8 }, { m: 30, fame: 8 }];
function rollDaily() {
  const d = G.quests.daily, t = today();
  if (d.day === t) return;
  if (t < d.day && t > d.day - 2) return; // 시계가 조금 뒤로 간 경우에는 그대로 둡니다
  if (d.t.length && dailyDone() && !d.box) { st().box++; log('🎁', `어제 열지 않은 궤짝을 한스가 챙겨 두었다. ${give(DAILY_BOX)}`, 'gain'); }
  const pool = DAILY.filter(x => !x.on || x.on()), out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  G.quests.daily = { day: t, t: out.map(x => ({ k: x.k, c: 0 })), box: 0, dbl: 0 };
  markDirty();
}
const dailyDef = k => DAILY.find(x => x.k === k);
function dailyAdd(k, n) {
  for (const x of G.quests.daily.t) if (x.k === k) { const m = dailyDef(k).n, was = x.c; x.c = Math.min(m, x.c + n); if (was < m && x.c >= m) { sfx('good'); log('📋', `오늘의 할 일 완료: ${dailyDef(k).t}`, 'misc'); } }
}
const dailyDone = () => G.quests.daily.t.length > 0 && G.quests.daily.t.every(x => x.c >= (dailyDef(x.k) || { n: 0 }).n);
const canStamp = () => G.quests.att.day < today() || G.quests.att.day > today() + 1;
function badgeN() {
  if (!G || !G.quests) return 0;
  return (canStamp() ? 1 : 0) + (dailyDone() && !G.quests.daily.box ? 1 : 0) + achReady();
}

const CHEST = open => `<svg class="qchest${open ? ' open' : ''}" viewBox="0 0 64 52" aria-hidden="true">${open ? '<ellipse cx="32" cy="22" rx="26" ry="14" fill="#ffd97a" opacity=".55"/><path d="M8,20 L12,4 H52 L56,20Z" fill="#6e4424" stroke="#2a1c0f" stroke-width="1.5"/><path d="M12,21 q5,-8 10,-3 q5,-8 10,-1 q6,-7 11,0 q5,-4 9,4z" fill="#f0c84e" stroke="#8a6a1c"/>' : '<path d="M8,22 Q8,6 20,6 H44 Q56,6 56,22Z" fill="#8a5630" stroke="#2a1c0f" stroke-width="1.5"/><path d="M17,6.6 V22 M47,6.6 V22" stroke="#c9a24a" stroke-width="4"/>'}
<path d="M8,22 H56 V46 H8Z" fill="#7a4a28" stroke="#2a1c0f" stroke-width="1.5"/><path d="M8,30 H56 M8,38 H56" stroke="#4a2c16" stroke-width="1"/><path d="M17,22 V46 M47,22 V46" stroke="#c9a24a" stroke-width="4"/><path d="M8,22 H56" stroke="#c9a24a" stroke-width="3"/><rect x="26" y="18" width="12" height="13" rx="2" fill="#e6c674" stroke="#5a3e1e"/><circle cx="32" cy="23.5" r="1.8" fill="#3a2a18"/><path d="M32,24 v4" stroke="#3a2a18" stroke-width="1.6"/></svg>`;

function dailyHtml() {
  if (!G || !G.quests) return '';
  rollDaily();
  const d = G.quests.daily, done = dailyDone();
  const left = Math.ceil((864e5 - (Date.now() + 9 * 3600e3) % 864e5) / 6e4) * 60;
  let h = `<div class="card qdaily"><div class="qdh"><h3>오늘의 할 일</h3><span class="muted small">${dur(left)} 뒤 교체</span></div><div class="qdlist">`;
  for (const x of d.t) {
    const f = dailyDef(x.k); if (!f) continue;
    const ok = x.c >= f.n;
    h += `<button class="qdrow${ok ? ' ok' : ''}" data-act="quests:go" data-go="${f.go}" ${ok ? 'disabled' : ''}><span class="qck">${ok ? '✓' : ''}</span><span class="qdt">${f.t}</span><span class="qcnt">${Math.min(x.c, f.n)}/${f.n}</span></button>`;
  }
  h += `</div><div class="qbox">${CHEST(!!d.box)}<div class="qboxt">`;
  if (d.box) h += `<b>오늘 궤짝을 열었습니다</b><span class="muted small">내일 새 할 일과 궤짝이 옵니다</span>`;
  else h += `<b>${done ? '궤짝을 열 수 있습니다' : '셋 다 마치면 열립니다'}</b><span class="small qgift">${rewText(DAILY_BOX)}</span>`;
  h += `</div>${d.box ? '' : `<button class="btn${done ? ' primary qshine' : ''}" data-act="quests:box" ${done ? '' : 'disabled'}>열기</button>`}</div>`;
  if (d.box && !d.dbl && has('adBtn')) h += adBtn('daily_double');
  h += `</div>`;
  // 출석
  const a = G.quests.att, can = canStamp(), at = can ? a.n % 7 : (a.n - 1) % 7;
  h += `<div class="card qatt"><div class="qdh"><h3>출석 도장</h3><span class="muted small">${a.n ? `지금까지 ${a.n}일` : '하루 한 번'}</span></div><div class="qdays">`;
  for (let i = 0; i < 7; i++) {
    const got = i < at || (i === at && !can);
    h += `<div class="qday${got ? ' got' : ''}${i === at && can ? ' now' : ''}${i === 6 ? ' big' : ''}"><small>${i + 1}일</small><span>${got ? '✓' : attIcon(ATTEND[i], i)}</span></div>`;
  }
  h += `</div>`;
  if (can) h += `<button class="btn primary qshine" data-act="quests:stamp">도장 찍기 <span class="qgift">${rewText(ATTEND[at])}</span></button>`;
  else h += `<p class="muted small">내일은 ${rewText(ATTEND[a.n % 7])}. 며칠 쉬어도 도장은 이어집니다.</p>`;
  h += `</div>`;
  // 귀한 손님 부르기
  const ab = has('adBtn') ? adBtn('golden_visitor') : '';
  if (ab) h += `<div class="card qstagc"><div class="qstagr"><svg viewBox="-30 -58 60 62" aria-hidden="true">${GOLD_DEF}${ART_V.stag}</svg><div><b>황금 사슴</b><span class="muted small">부르면 전경에 나타나 누를 때까지 기다립니다. ${STAG_CALL}분치 자원을 남깁니다.</span></div></div>${ab}</div>`;
  return h;
}
function attIcon(r, i) { return i === 6 ? '🎁' : r.trip && canTrip() ? '🥾' : r.fame && canFame() ? '📯' : '🧺'; }
function openBox(ds, el) {
  const d = G.quests.daily;
  if (d.box || !dailyDone()) return;
  d.box = 1; st().box++;
  const t = give(DAILY_BOX);
  if (window.Juice && el) Juice.burst(el, '✨', 12);
  sfx('open');
  log('🎁', `오늘의 궤짝을 열었다. ${t}`, 'gain');
  const ad = typeof adSlot === 'function' ? adSlot('daily_double') : '';
  openModal(`<div class="qboxm">${CHEST(true)}</div><h2>오늘의 궤짝</h2><p class="center qbig">${t}</p><p class="center muted">“먼지까지 제가 닦아 두었습니다.”<br>집사 한스</p><div class="choices">${ad}<button class="btn primary" data-act="no">챙긴다</button></div>`, 'qchestm');
}
function stamp(ds, el) {
  if (!canStamp()) return;
  const a = G.quests.att, r = ATTEND[a.n % 7];
  a.n++; a.day = today(); st().stamp++;
  const t = give(r);
  if (window.Juice && el) Juice.burst(el, a.n % 7 === 0 ? '🎁' : '✨', 10);
  sfx('good');
  log('📅', `출석 도장 ${a.n}번째. ${t}`, 'gain');
}

// =====================================================
//  3. 업적
//  k: 보너스 종류, bon: 단계마다 더하는 값 (받은 단계만큼 합)
// =====================================================
const TK = k => () => st().tk[k] || 0;
const ACH = [
  { id: 'tap', i: '🫧', t: '톡톡 영주', d: '방울 거두기', v: S('tap'), n: [100, 1000, 5000], k: 'tap', bon: 0.05 },
  { id: 'combo', i: '⚡', t: '보이지 않는 손', d: '방울 4연속', v: S('combo4'), n: [10, 80, 300], k: 'tap', bon: 0.05 },
  { id: 'tfarm', i: '🌾', t: '이삭 줍는 영주', d: '식량 방울', v: TK('farm'), n: [40, 300, 1500], k: 'food', bon: 0.02 },
  { id: 'tlum', i: '🪵', t: '장작 패는 영주', d: '목재 방울', v: TK('lumber'), n: [40, 300, 1500], k: 'wood', bon: 0.02 },
  { id: 'tqua', i: '🪨', t: '돌 나르는 영주', d: '석재 방울', v: TK('quarry'), n: [40, 300, 1500], k: 'stone', bon: 0.02 },
  { id: 'tmine', i: '⛏️', t: '쇳내 나는 영주', d: '철 방울', v: TK('mine'), n: [30, 250, 1200], k: 'iron', bon: 0.02 },
  { id: 'thou', i: '🪙', t: '동전 줍는 영주', d: '세금 방울', v: TK('house'), n: [40, 300, 1500], k: 'tax', bon: 0.02 },
  { id: 'vis', i: '🫖', t: '문 열린 집', d: '손님 맞이', v: S('visitor'), n: [15, 100, 500], k: 'grow', bon: 0.04 },
  { id: 'dex', i: '📖', t: '손님 화첩', d: '도감 종류', v: () => dexN(), n: [5, 8, 11], k: 'explore', bon: 0.03 },
  { id: 'stag', i: '🦌', t: '황금 발자국', d: '황금 사슴', v: S('stag'), n: [1, 5, 20], k: 'tap', bon: 0.05 },
  { id: 'tot', i: '🏗️', t: '지붕 위의 지붕', d: '건물 총 단계', v: S('tot'), n: [20, 60, 120], k: 'build', bon: 0.03 },
  { id: 'max', i: '🗼', t: '한 우물', d: '한 건물 단계', v: () => Math.max(0, ...Object.values(st().lv)), n: [6, 12, 18], k: 'build', bon: 0.03 },
  { id: 'pop', i: '👥', t: '북적북적', d: '영지민 최고', v: S('pop'), n: [15, 35, 65], k: 'grow', bon: 0.04 },
  { id: 'gold', i: '💰', t: '두둑한 곳간', d: '한때 가진 금화', v: S('gold'), n: [500, 15000, 200000], k: 'tax', bon: 0.02 },
  { id: 'cv', i: '🐴', t: '말발굽 소리', d: '상단 파견', v: S('caravan'), n: [10, 60, 250], k: 'trade', bon: 0.03 },
  { id: 'trade', i: '⚖️', t: '흥정의 달인', d: '상단 수입', v: S('trade'), n: [500, 20000, 300000], k: 'trade', bon: 0.03 },
  { id: 'exp', i: '🧭', t: '닳은 장화', d: '탐험 횟수', v: S('explore'), n: [10, 60, 250], k: 'explore', bon: 0.03, on: EXPLORE },
  { id: 'relic', i: '🏺', t: '먼지 털기', d: '유물 수집', v: S('relic'), n: [2, 5, 9], k: 'explore', bon: 0.03, on: EXPLORE },
  { id: 'pet', i: '📨', t: '귀 밝은 영주', d: '청원 답변', v: S('petition'), n: [10, 60, 300], k: 'prod', bon: 0.01 },
  { id: 'ret', i: '🎖️', t: '긴 식탁', d: '가신 수', v: S('ret'), n: [3, 6, 10], k: 'prod', bon: 0.01, on: PEOPLE },
  { id: 'rlv', i: '💪', t: '스승의 마음', d: '가신 단련', v: S('rlvl'), n: [5, 25, 80], k: 'prod', bon: 0.01, on: PEOPLE },
  { id: 'rank', i: '👑', t: '왕도의 편지', d: '작위', v: S('rank'), n: [1, 3, 5], k: 'prod', bon: 0.01, f: n => RANKS[n].title },
  { id: 'box', i: '🎁', t: '부지런한 하루', d: '일일 궤짝', v: S('box'), n: [3, 20, 80], k: 'store', bon: 0.05 },
  { id: 'att', i: '📅', t: '한결같은 발걸음', d: '출석 도장', v: S('stamp'), n: [7, 30, 100], k: 'store', bon: 0.05 },
];
const BON_NAME = { prod: '모든 생산', food: '식량 생산', wood: '목재 생산', stone: '석재 생산', iron: '철 생산', tax: '세금', build: '공사 속도', trade: '상단 수입', grow: '인구 증가', explore: '탐험 전리품', store: '저장 한도', tap: '방울 보상' };
const MEDAL = ['동', '은', '금'];
let BON = {}; // bonus()가 자주 불리므로 미리 더해 둡니다
function calcBonus() {
  BON = {};
  for (const a of ACH) { const t = G.quests.ach[a.id] || 0; if (t) BON[a.k] = (BON[a.k] || 0) + a.bon * t; }
}
const achOn = a => !a.on || a.on();
const achCan = a => { const t = G.quests.ach[a.id] || 0; return t < 3 && a.v() >= a.n[t]; };
const achReady = () => ACH.reduce((s, a) => s + (achOn(a) && achCan(a) ? 1 : 0), 0);
let achAll = false;
function achievementsHtml() {
  if (!G || !G.quests) return '';
  const got = ACH.reduce((s, a) => s + (G.quests.ach[a.id] || 0), 0);
  const list = ACH.filter(achOn).map((a, i) => { const t = G.quests.ach[a.id] || 0, n = a.n[Math.min(t, 2)], p = t > 2 ? -1 : Math.min(1, a.v() / n); return { a, t, n, p, i }; });
  list.sort((x, y) => (y.p >= 1) - (x.p >= 1) || (achAll ? x.i - y.i : y.p - x.p) || x.i - y.i);
  const ready = list.filter(x => x.p >= 1).length, show = achAll ? list : list.slice(0, Math.max(6, ready + (ready % 2)));
  let h = `<div class="card qach"><div class="qdh"><h3>업적</h3><span class="muted small">훈장 ${got}/${ACH.length * 3}</span></div><div class="qagrid">`;
  for (const { a, t, n, p } of show) {
    const v = Math.min(n, a.v()), can = p >= 1, f = a.f || NUM_KO;
    h += `<${can ? 'button' : 'div'} class="qa${can ? ' can' : ''} m${t}"${can ? ` data-act="quests:ach" data-id="${a.id}"` : ''}><span class="qai">${a.i}</span><span class="qat"><b>${a.t}</b><span class="qam">${[0, 1, 2].map(i => `<i class="${i < t ? 'g' + i : ''}"></i>`).join('')}</span></span>`;
    if (t > 2) h += `<small>${a.d} ${f(a.n[2])}</small><small class="qabon">${BON_NAME[a.k]} +${Math.round(a.bon * 300)}%</small>`;
    else h += `<small>${a.d} ${a.f ? f(n) : `${NUM_KO(v)}/${NUM_KO(n)}`}</small>${can ? `<small class="qaget">${MEDAL[t]} 훈장 받기 · ${BON_NAME[a.k]} +${Math.round(a.bon * 100)}%</small>` : `<span class="qprog"><i style="width:${Math.round(p * 100)}%"></i></span>`}`;
    h += `</${can ? 'button' : 'div'}>`;
  }
  h += `</div><button class="btn sm" data-act="quests:achall">${achAll ? '가까운 것만 보기' : `업적 ${list.length}개 모두 보기`}</button></div>`;
  // 손님 도감
  h += `<div class="card qdex"><div class="qdh"><h3>손님 화첩</h3><span class="muted small">${dexN()}/${VIS.length}종</span></div><div class="qdgrid">`;
  for (const s of VIS) {
    const c = G.quests.seen[s.id] || 0;
    h += `<div class="qdx${c ? '' : ' un'}"><svg viewBox="-28 -54 56 58" aria-hidden="true">${ART_V[s.id]}</svg><b>${c ? s.name : '???'}</b><small>${c ? `${c}번` : s.hint}</small></div>`;
  }
  return h + `</div></div>`;
}
function claimAch(ds, el) {
  const a = ACH.find(x => x.id === ds.id);
  if (!a || !achCan(a)) return;
  const t = G.quests.ach[a.id] || 0;
  G.quests.ach[a.id] = t + 1;
  calcBonus();
  if (window.Juice) { if (el) Juice.burst(el, '🏅', 8); if (Juice.banner && t === 2) Juice.banner(`금 훈장: ${a.t}`, `${BON_NAME[a.k]} +${Math.round(a.bon * 100)}%`, '🏅'); }
  sfx('rank');
  log('🏅', `업적 '${a.t}' ${MEDAL[t]} 훈장. ${BON_NAME[a.k]} +${Math.round(a.bon * 100)}%`, 'gain');
}
// =====================================================
//  4. 전경에서 톡톡
//  방울: 생산 건물마다 하나씩만. 저장하지 않고 쌓이지도 않습니다.
//  손님: 40~80초에 하나, 13초쯤 머물다 갑니다.
//  DOM은 생기고 사라질 때만 건드립니다. 움직임은 css/quests.css
// =====================================================
const TAPK = { farm: 'food', lumber: 'wood', quarry: 'stone', mine: 'iron', house: 'gold' };
const TAP_AT = { farm: [8.9, 14.4, 14], lumber: [2.4, 10.9, 52], quarry: [2.7, 1.1, 58], mine: [11.9, 1.2, 58], house: [13.9, 6.4, 52] }; // 격자 x, y, 높이
const TAP_SEC = 14, STAG_FREE = 5, STAG_CALL = 9; // 방울 하나 = 14초치, 황금 사슴 = 몇 분치
const COMBO_MS = 2000, STAY_MS = 13500;
const T = { layer: null, id: 0, bub: {}, next: {}, vis: null, nextVis: 0, last: null, combo: 0, at: 0, scale: 1, x0: 0, x1: 960, top: 0 };

const GOLD_DEF = '<defs><linearGradient id="qGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".45" stop-color="#f2c84b"/><stop offset="1" stop-color="#b9791c"/></linearGradient></defs>';
const BUB_DEF = '<defs><radialGradient id="qBub" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#fffdf2"/><stop offset=".55" stop-color="#f6e4b4"/><stop offset="1" stop-color="#d3a650"/></radialGradient></defs>';
// 방울 안의 그림 (이모지가 없는 옛 폰에서도 보이도록 직접 그립니다)
const ICO = {
  food: '<path d="M0,10 V-3" stroke="#8a6414" stroke-width="1.8"/><g fill="#e0a526" stroke="#7d5710" stroke-width=".9"><path d="M0,-12 q3.4,3.6 0,8 q-3.4,-4.4 0,-8z"/><path d="M-1,-1.5 q-6,-.4 -6,-6 q5.6,.4 6,6z M1,-1.5 q6,-.4 6,-6 q-5.6,.4 -6,6z M-1,4 q-6,-.4 -6,-6 q5.6,.4 6,6z M1,4 q6,-.4 6,-6 q-5.6,.4 -6,6z"/></g>',
  wood: '<g stroke="#4a2c14" stroke-width="1"><path d="M-8,-7 H5 V1 H-8z" fill="#a86f3c"/><path d="M-4,0 H9 V8 H-4z" fill="#b97f48"/><ellipse cx="-8" cy="-3" rx="2.7" ry="4" fill="#eecb96"/><ellipse cx="-4" cy="4" rx="2.7" ry="4" fill="#f3d5a4"/><ellipse cx="-4" cy="4" rx="1" ry="1.7" fill="none"/></g><path d="M0,2.5 h6 M1,5.5 h6 M-3,-4.5 h5" stroke="#6e4420" stroke-width=".9"/>',
  stone: '<path d="M-10,5 L-8,-4 L-1,-9 L7,-6 L10,3 L6,8 H-6z" fill="#a9a498" stroke="#4c483f" stroke-width="1.1"/><path d="M-1,-9 L1,-1 L10,3 M1,-1 L-8,-4 M1,-1 L-2,8" stroke="#6b665b" stroke-width="1" fill="none"/><path d="M-8,-4 L-1,-9 L1,-1z" fill="#d6d1c4"/>',
  iron: '<g stroke="#2e333b" stroke-width="1"><path d="M-10,8 L-7,1 H1 L4,8z" fill="#7f8896"/><path d="M-2,8 L1,1 H8 L11,8z" fill="#6d7583"/><path d="M-6,1 L-3,-6 H5 L8,1z" fill="#a8b1bf"/><path d="M-3,-6 H5 L3.5,-8 H-1.5z" fill="#dbe1ea"/></g>',
  gold: '<circle r="9.5" fill="#e9b93a" stroke="#7d5710" stroke-width="1.2"/><circle r="6.8" fill="#f7d86c" stroke="#b9861f" stroke-width=".9"/><path d="M-3.6,2.6 V-2.2 L-1.5,-.2 L0,-3.6 L1.5,-.2 L3.6,-2.2 V2.6z" fill="#b9791c"/>',
};

// ---------- 손님 그림: 발밑이 (0,0), 오른쪽을 봅니다 ----------
const SH = (rx, cx = 0) => `<ellipse cx="${cx}" cy="0" rx="${rx}" ry="${(rx * 0.24).toFixed(1)}" fill="#10180a" opacity=".28"/>`;
// 사람: 옷 색, 머리 위에 얹을 것, 손에 들 것
const folk = (robe, dark, hat, hand, k = 1) => `${SH(11)}<g transform="scale(${k})"><path d="M-3.5,0 V-9 M3.5,0 V-9" stroke="#3d2917" stroke-width="3.6" stroke-linecap="round"/><path d="M-8.5,-6 L-5.5,-22 Q0,-26 5.5,-22 L8.5,-6 Q0,-3 -8.5,-6z" fill="${robe}" class="ol"/><path d="M1,-24 L5.5,-22 L8.5,-6 Q5,-4.6 2,-4.4z" fill="${dark}"/><path d="M-6.5,-12 H7" stroke="#3d2917" stroke-width="1.6"/><circle cy="-29" r="6.2" fill="#edc9a2" class="ol"/><circle cx="1.4" cy="-29.5" r=".95" fill="#2a1c12"/><circle cx="4.6" cy="-29.5" r=".95" fill="#2a1c12"/><path d="M1.6,-26.6 q1.6,1.2 3,0" stroke="#8a4a34" stroke-width=".9" fill="none"/><circle cx="-.4" cy="-27.4" r="1.2" fill="#e59a80" opacity=".6"/>${hat}${hand}</g>`;
const ART_V = {
  sheep: `${SH(15)}<path d="M-8,0 V-8 M-3,0 V-8 M4,0 V-8 M9,0 V-8" stroke="#3b3128" stroke-width="2.5" stroke-linecap="round"/><path d="M-13,-9 q-5,-5 0,-10 q1,-7 8,-6 q5,-4 9,0 q7,-1 7,6 q4,6 -2,9 q-4,5 -9,2 q-7,3 -13,-1z" fill="#fdf9ee" class="ol"/><path d="M-8,-16 q2,-3 5,-1 M0,-18 q3,-3 5,0 M-4,-11 q3,-3 6,0" stroke="#d9cfb8" stroke-width="1.3" fill="none"/><path d="M12,-22 q8,-2 9,4 q0,6 -5,7 q-6,0 -6,-6z" fill="#4a3d33" class="ol"/><path d="M12,-21 q-5,0 -5,4 q3,1 5,-1z" fill="#3a2f27"/><circle cx="17" cy="-18" r="1.5" fill="#fff"/><circle cx="17.4" cy="-18" r=".8" fill="#111"/><path d="M8,-13 q2,3 5,2" stroke="#c0453a" stroke-width="1.8" fill="none"/><circle cx="11" cy="-10" r="1.9" fill="#e6c674" class="ol"/>`,
  bard: folk('#2f6b5c', '#235246', '<path d="M-7.5,-31 q0,-7 8,-7 q7,0 7.5,6 q-7,-2 -15.5,1z" fill="#8c2b22" class="ol"/><path d="M-5,-36 q-8,-3 -9,-11 q7,1 10,9z" fill="#f2e2b0" class="ol"/>', '<g transform="rotate(-24 2 -14)"><ellipse cx="0" cy="-13" rx="6.5" ry="5" fill="#c98a45" class="ol"/><circle cx="1" cy="-13" r="1.7" fill="#4a2c14"/><path d="M5,-14.5 H17 v3 H5z" fill="#7a4a28" class="ol"/><path d="M-4,-13 H16" stroke="#f3e6c0" stroke-width=".6"/></g><path d="M-5,-19 q-2,6 3,7 M5,-19 q6,1 7,1" stroke="#edc9a2" stroke-width="2.6" fill="none" stroke-linecap="round"/>') + '<g class="qv-note"><path d="M14,-37 v-8 l5,-1.5 v8" stroke="#3a2a18" stroke-width="1.3" fill="none"/><circle cx="12.6" cy="-37" r="1.9" fill="#3a2a18"/><circle cx="17.6" cy="-38.5" r="1.9" fill="#3a2a18"/></g>',
  merchant: folk('#8a5a9a', '#6b4379', '<path d="M-8,-31 q8,-4 16,0 l-2,-7 q-6,-4 -12,0z" fill="#d9a441" class="ol"/><circle cy="-40" r="1.7" fill="#c0453a"/>', '<path d="M-9,-30 q-13,1 -12,14 q1,10 13,8 q2,-12 -1,-22z" fill="#a9763f" class="ol"/><path d="M-19,-20 q6,3 12,0 M-10,-29 l-3,-5 l5,1z" stroke="#5a3a1c" stroke-width="1.3" fill="#a9763f"/>') + '<g fill="#f0c84e" stroke="#7d5710" stroke-width=".8"><circle cx="-19" cy="-2" r="2.3"/><circle cx="-25" cy="-1" r="2"/><circle cx="-14" cy="0" r="1.9"/></g>',
  magpie: '<g class="qv-flap"><path d="M-3,-24 Q-12,-42 -24,-42 Q-20,-34 -16,-31 Q-10,-24 -2,-20z" fill="#2f3b52" class="ol"/><path d="M-6,-25 Q-13,-36 -20,-38 Q-16,-30 -8,-23z" fill="#f7f5ee"/></g><path d="M-10,-18 L-31,-13 L-28,-19 L-12,-23z" fill="#1d2433" class="ol"/><path d="M-12,-18 Q-8,-27 3,-27 Q8,-32 14,-29 Q17,-26 14,-22 Q8,-13 -2,-13 Q-9,-13 -12,-18z" fill="#1d2433" class="ol"/><path d="M-8,-15 Q0,-22 9,-19 Q4,-13 -2,-13 Q-6,-13 -8,-15z" fill="#f7f5ee"/><circle cx="11.5" cy="-27" r="1.3" fill="#fff"/><path d="M15.5,-27.5 L22,-25 L15,-24z" fill="#3a3a3a"/><path d="M18,-24 q-2,6 4,7 q6,-2 3,-7" stroke="#f0c84e" stroke-width="1.5" fill="none"/><path d="M19,-17 l3,-2.6 l3,2.6 l-3,4z" fill="#e0675a" class="ol"/><path d="M28,-22 l1.4,-3 l1.4,3 l3,1.4 l-3,1.4 l-1.4,3 l-1.4,-3 l-3,-1.4z" fill="#fff3b8"/>',
  child: folk('#d98b3a', '#b56d25', '<path d="M-6.5,-29 q-1,-8 6.5,-8 q8,0 6.5,7 q-3,-4 -7,-3.5 q-4,.5 -6,4.5z" fill="#6e4424" class="ol"/><path d="M1,-37 q2,-4 5,-3" stroke="#6e4424" stroke-width="1.6" fill="none"/>', '<path d="M-6,-19 q-6,-4 -4,-10 M6,-19 q7,-3 5,-10" stroke="#edc9a2" stroke-width="2.8" fill="none" stroke-linecap="round"/>', 0.84),
  cat: `${SH(13)}<path d="M-11,-7 q-9,-1 -8,-11 q1,-5 5,-4" stroke="#3a322c" stroke-width="4.6" fill="none" stroke-linecap="round"/><path d="M-11,-7 q-9,-1 -8,-11 q1,-5 5,-4" stroke="#d98a3c" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-8,0 V-7 M-4,0 V-7 M5,0 V-7 M9,0 V-7" stroke="#c4752b" stroke-width="3" stroke-linecap="round"/><path d="M-13,-8 Q-13,-17 -4,-17 H7 Q12,-15 11,-8 Q0,-3 -13,-8z" fill="#e39a4c" class="ol"/><path d="M-7,-17 l1.5,5 M-2,-17 l1,5 M3,-17 l.5,5" stroke="#a65a1c" stroke-width="1.7"/><path d="M6,-26 l2,6 h9 l2,-6 l-5,3 h-3z" fill="#e39a4c" class="ol"/><circle cx="12.5" cy="-17.5" r="6.8" fill="#eaa75c" class="ol"/><circle cx="10.5" cy="-18.5" r="1.1"/><circle cx="15" cy="-18.5" r="1.1"/><path d="M11.6,-15.5 h2.4 l-1.2,1.4z" fill="#8a3a2a"/><path d="M6,-16 h-4 M6.5,-14 l-3.5,1 M19,-16 h4 M18.5,-14 l3.5,1" stroke="#fff" stroke-width=".7"/>`,
  duck: (() => { const d = (x, s, c1, c2) => `<g transform="translate(${x},0) scale(${s})"><path d="M-2,0 V-3 M2,0 V-3" stroke="#d9822a" stroke-width="1.8"/><path d="M-11,-10 Q-9,-3 0,-3 Q9,-3 8,-11 Q8,-14 5,-15 L-2,-10z" fill="${c1}" class="ol"/><path d="M-7,-9 q5,4 10,-1" stroke="${c2}" stroke-width="1.7" fill="none"/><circle cx="6" cy="-17" r="4.7" fill="${c1}" class="ol"/><circle cx="7.4" cy="-18" r="1" fill="#222"/><path d="M10,-17.5 l6,1.4 l-6,1.6z" fill="#e8952e" class="ol"/></g>`; return SH(20, -6) + d(12, 1.15, '#fbf7ec', '#cfc6b0') + d(-6, 0.62, '#f6d873', '#d3a93a') + d(-17, 0.62, '#f6d873', '#d3a93a') + d(-27, 0.62, '#f6d873', '#d3a93a'); })(),
  monk: folk('#7a5a3a', '#5e4329', '<path d="M-7,-27 Q-8,-38 1,-38 Q8,-37 6.5,-31 Q2,-35 -2,-32 Q-4,-30 -4,-24z" fill="#6b4c2f" class="ol"/>', '<path d="M5,-18 q5,2 6,3" stroke="#edc9a2" stroke-width="2.8" fill="none" stroke-linecap="round"/><g class="ol"><path d="M9,-13 h13 v4 h-13z" fill="#2f5b8c"/><path d="M10,-17 h11 v4 h-11z" fill="#9b2d24"/><path d="M9.5,-21 h12 v4 h-12z" fill="#566b2d"/><path d="M11,-25 h9 v4 h-9z" fill="#c9a24a"/></g><path d="M22,-9 q-6,1 -12,0" stroke="#edc9a2" stroke-width="2.4" fill="none"/>'),
  goat: `${SH(14)}<path d="M-8,0 V-9 M-4,0 V-9 M5,0 V-9 M9,0 V-9" stroke="#5f564a" stroke-width="2.5" stroke-linecap="round"/><path d="M-13,-10 Q-13,-20 -4,-20 H8 L15,-29 L19,-22 L12,-10 Q0,-6 -13,-10z" fill="#e9e2d2" class="ol"/><path d="M-13,-17 l-4,-5 l5,1z" fill="#e9e2d2" class="ol"/><path d="M12,-29 Q14,-35 19,-34 L25,-28 Q25,-24 20,-24 L14,-24z" fill="#e9e2d2" class="ol"/><path d="M14,-33 Q9,-38 5,-36 M17,-34 Q13,-41 8,-41" stroke="#8a7a5a" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="19" cy="-29.5" r="1.1" fill="#222"/><path d="M21,-24 q0,5 -3,7 q-1,-4 0,-7z" fill="#cfc5b0" class="ol"/><path d="M25,-26 q4,0 5,-3 q2,3 -1,5z" fill="#7fae48"/>`,
  tax: folk('#33527a', '#263f60', '<path d="M-7,-32 h14 l-1.5,-8 h-11z" fill="#263041" class="ol"/><path d="M-10,-32 h20" stroke="#263041" stroke-width="2.6" stroke-linecap="round"/><path d="M-6,-34 h12" stroke="#c9a24a" stroke-width="1.5"/>', '<path d="M5,-18 q5,2 6,2" stroke="#edc9a2" stroke-width="2.8" fill="none" stroke-linecap="round"/><path d="M9,-24 q6,-2 9,1 v14 q-4,-2 -9,0z" fill="#f3e6c0" class="ol"/><path d="M11,-20 h5 M11,-17 h5 M11,-14 h4" stroke="#8a6a3c" stroke-width=".9"/>'),
  // 계절 손님
  hare: `${SH(12)}<path d="M-12,-5 Q-13,-17 -2,-17 Q8,-17 9,-7 Q9,-1 2,-1 H-8 Q-12,-1 -12,-5z" fill="#fdfeff" class="ol"/><circle cx="-12.5" cy="-6" r="3.3" fill="#fff" class="ol"/><path d="M5,-23 Q1,-38 5,-39 Q9,-38 9,-24z M10,-23 Q9,-37 13,-37 Q16,-35 13,-23z" fill="#fdfeff" class="ol"/><path d="M6,-25 Q4,-35 5.6,-36 M11.5,-25 Q11.5,-33 12.8,-34" stroke="#f0b7b7" stroke-width="1.6"/><circle cx="9" cy="-18" r="7" fill="#fdfeff" class="ol"/><circle cx="11.5" cy="-19.5" r="1.2" fill="#5a2a2a"/><circle cx="15.6" cy="-17.5" r="1" fill="#e58f8f"/><path d="M3,-12 q6,4 11,0 l2,3 q-7,4 -14,1z" fill="#c0453a" class="ol"/><path d="M4,-1 h6" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  butter: `<g class="qv-flut">${[[0, -22, 1, '#f19bb8', '#f7d3e0'], [-17, -10, 0.7, '#f3cf5a', '#fff0b0'], [15, -8, 0.62, '#8fb8e8', '#d7e8fa']].map(([x, y, s, a, c]) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M0,0 Q-14,-16 -15,-3 Q-14,4 0,1z M0,0 Q14,-16 15,-3 Q14,4 0,1z" fill="${a}" class="ol"/><path d="M0,1 Q-11,3 -8,10 Q-3,11 0,3z M0,1 Q11,3 8,10 Q3,11 0,3z" fill="${c}" class="ol"/><path d="M0,-4 V7" stroke="#3a2a18" stroke-width="2" stroke-linecap="round"/><path d="M0,-4 q-2,-5 -5,-5 M0,-4 q2,-5 5,-5" stroke="#3a2a18" stroke-width=".9" fill="none"/></g>`).join('')}</g>`,
  frog: `${SH(13)}<path d="M-13,-1 Q-17,-9 -8,-11 M12,-1 Q16,-9 8,-11" fill="none" stroke="#3f7a35" stroke-width="5" stroke-linecap="round"/><path d="M-12,-5 Q-12,-19 0,-19 Q12,-19 12,-5 Q8,0 0,0 Q-8,0 -12,-5z" fill="#67ab4b" class="ol"/><path d="M-8,-4 Q0,-10 8,-4 Q4,0 0,0 Q-4,0 -8,-4z" fill="#dcecb0"/><circle cx="-6" cy="-20" r="4.3" fill="#67ab4b" class="ol"/><circle cx="6" cy="-20" r="4.3" fill="#67ab4b" class="ol"/><circle cx="-6" cy="-20.5" r="2.5" fill="#fff"/><circle cx="6" cy="-20.5" r="2.5" fill="#fff"/><circle cx="-5.5" cy="-20.5" r="1.3"/><circle cx="6.5" cy="-20.5" r="1.3"/><path d="M-6,-12 Q0,-7 6,-12" stroke="#2f5526" stroke-width="1.4" fill="none"/><path d="M-6,-25 l1.5,-7 l3,4 l2.5,-6 l2.5,6 l3,-4 l1.5,7z" fill="#f0c84e" class="ol"/>`,
  squirrel: `${SH(11)}<path d="M-6,-2 Q-22,-6 -18,-24 Q-14,-35 -5,-29 Q-10,-22 -4,-12z" fill="#c4682c" class="ol"/><path d="M-9,-8 Q-17,-13 -13,-25" stroke="#e8a566" stroke-width="2.2" fill="none"/><path d="M-6,-1 Q-9,-16 2,-18 Q9,-14 7,-2 Q0,1 -6,-1z" fill="#d57a38" class="ol"/><path d="M0,-2 Q0,-12 5,-13 Q8,-7 5,-2z" fill="#f6dfba"/><path d="M1,-27 l-1,-6 l5,4z" fill="#d57a38" class="ol"/><circle cx="5" cy="-22" r="6.2" fill="#d57a38" class="ol"/><circle cx="7.6" cy="-23" r="1.2"/><circle cx="11" cy="-21" r=".9"/><path d="M5,-10 q3,1 5,0" stroke="#a65a24" stroke-width="2.6" stroke-linecap="round"/><path d="M9,-13 q4,-3 7,0 q0,7 -3.5,8 q-4,-1 -3.5,-8z" fill="#a9763f" class="ol"/><path d="M8.5,-12.5 q4,-5 8,0z" fill="#6e4424" class="ol"/>`,
  stag: `${SH(17)}<g stroke="#8a5a14" stroke-width=".9" stroke-linejoin="round"><path d="M-12,0 L-11,-14 L-7,-14 L-9,0z M-5,0 L-6,-13 L-2,-13 L-3,0z M6,0 L5,-13 L9,-13 L8,0z M13,0 L10,-14 L14,-14 L15,0z" fill="#d79a2c"/><path d="M-15,-20 Q-15,-12 -8,-11 Q2,-9 11,-11 Q16,-14 15,-21 L20,-33 L12,-34 Q10,-25 3,-24 H-9 Q-14,-24 -15,-20z" fill="url(#qGold)"/><path d="M-14,-23 q-5,-1 -5,3 q3,3 5,1z" fill="#fff3b8"/><path d="M12,-34 Q12,-41 18,-41 L27,-36 Q28,-32 23,-32 L17,-31z" fill="url(#qGold)"/><path d="M12,-39 q-6,-2 -7,1 q4,3 7,1z" fill="#e6b440"/></g><g fill="none" stroke-linecap="round"><path d="M14,-41 Q6,-46 8,-56 M9,-49 L2,-51 M8.5,-52 L13,-57 M17,-41 Q19,-48 26,-51 M20,-46 L18,-53 M23,-49.5 L28,-46" stroke="#8a5a14" stroke-width="3.2"/><path d="M14,-41 Q6,-46 8,-56 M9,-49 L2,-51 M8.5,-52 L13,-57 M17,-41 Q19,-48 26,-51 M20,-46 L18,-53 M23,-49.5 L28,-46" stroke="#fbe08a" stroke-width="1.8"/></g><circle cx="20" cy="-37" r="1.2" fill="#3a2408"/><circle cx="26.5" cy="-35" r="1" fill="#5a3408"/><g class="qv-tw" fill="#fff8d0"><path d="M-22,-30 l1.3,-3.5 l1.3,3.5 l3.5,1.3 l-3.5,1.3 l-1.3,3.5 l-1.3,-3.5 l-3.5,-1.3z"/><path d="M-2,-33 l1,-2.5 l1,2.5 l2.5,1 l-2.5,1 l-1,2.5 l-1,-2.5 l-2.5,-1z"/></g>`,
};
// way: walk(길 따라), fly(하늘), pop(한자리에 나타남), hide(세 번 찾아야 함). w: 나올 비중, s: 계절
// r: 보상, say: 눌렀을 때 한마디
const VIS = [
  { id: 'sheep', name: '길 잃은 양', way: 'walk', w: 10, r: { k: 'food', m: 3 }, hint: '음매', say: ['양이 고맙다는 듯 빵 자루를 끌고 왔습니다.', '양치기가 세다가 잠들었답니다. 양은 무사합니다.', '음매. 통역하자면 감사하다는 뜻입니다.'] },
  { id: 'bard', name: '떠돌이 악사', way: 'walk', w: 10, r: { mood: 3 }, hint: '노랫소리', say: ['영주님 노래를 지었는데 운율이 안 맞습니다.', '삼 절까지 불렀습니다. 다들 이 절까지만 좋아했습니다.', '앙코르를 외친 것은 악사 본인이었습니다.'] },
  { id: 'merchant', name: '짐 흘린 상인', way: 'walk', w: 10, r: { k: 'gold', m: 4 }, hint: '짤랑짤랑', say: ['주워 드렸더니 반은 가지랍니다.', '자루에 구멍이 있다고 알려 주니 울먹입니다.', '흘린 금화로 길이 생겨 쉽게 찾았습니다.'] },
  { id: 'magpie', name: '보물 문 까치', way: 'fly', w: 8, r: { k: 'gold', m: 5 }, hint: '반짝, 까악', say: ['까치가 놀라 보석을 떨어뜨렸습니다.', '지난달에 없어진 한스의 숟가락도 나왔습니다.', '까치와 눈이 마주쳤습니다. 먼저 피한 건 까치입니다.'] },
  { id: 'child', name: '숨바꼭질하는 아이', way: 'hide', w: 8, r: { mood: 4, m: 1 }, hint: '키득키득', say: ['“찾았다!” 이제 영주님이 숨을 차례랍니다.', '세 번 다 들켰지만 가장 크게 웃었습니다.'] },
  { id: 'cat', name: '창고지기 고양이', way: 'walk', w: 9, r: { k: 'food', m: 3, mood: 1 }, hint: '골골골', say: ['쥐를 세 마리 쫓았다고 보고하는 눈빛입니다.', '쓰다듬을 시간은 딱 세 번 주었습니다.', '한스의 의자를 차지했습니다. 이제 고양이 의자입니다.'] },
  { id: 'duck', name: '오리 가족', way: 'walk', w: 9, r: { k: 'food', m: 3 }, hint: '꽥꽥 줄지어', say: ['길을 비켜 주니 막내가 고개를 숙였습니다.', '마지막 오리가 인원을 세다가 자신을 빼먹었습니다.', '행군 대형이 병사들보다 낫습니다.'] },
  { id: 'monk', name: '책 나르는 수도사', way: 'walk', w: 7, r: { fame: 2, k: 'stone', m: 2 }, hint: '책 냄새', say: ['넘어지기 직전에 맨 위 책을 받아 냈습니다.', '영지 이야기를 연대기 각주에 적어 준답니다.'] },
  { id: 'goat', name: '청원서 먹는 염소', way: 'walk', w: 8, r: { k: 'wood', m: 3 }, hint: '우물우물', say: ['청원서 한 장을 이미 먹었습니다. 맛은 보통이랍니다.', '염소가 울타리 말뚝을 답례로 두고 갔습니다.'] },
  { id: 'tax', name: '길 묻는 사절', way: 'walk', w: 5, r: { fame: 2, k: 'gold', m: 2 }, hint: '왕도 말씨', say: ['지도를 거꾸로 들고 있었습니다. 못 본 척했습니다.', '왕도에 가서 친절한 영지라고 전하겠답니다.'] },
  { id: 'butter', name: '봄 나비', way: 'fly', w: 12, s: 'spring', r: { mood: 3, k: 'food', m: 2 }, hint: '봄에만', say: ['나비가 잠깐 영주님 코에 앉았습니다.', '꽃밭이 옮겨 다니는 줄 알았습니다.'] },
  { id: 'frog', name: '왕관 쓴 개구리', way: 'pop', w: 12, s: 'summer', r: { mood: 2, k: 'gold', m: 3 }, hint: '여름에만', say: ['자기가 왕자라고 우깁니다. 정중히 돌려보냈습니다.', '개굴. 세금은 면제해 달라는 뜻 같습니다.'] },
  { id: 'squirrel', name: '도토리 다람쥐', way: 'pop', w: 12, s: 'autumn', r: { k: 'wood', m: 4 }, hint: '가을에만', say: ['묻어 둔 곳을 잊어버려 같이 찾아 주었습니다.', '도토리 하나를 세금으로 내고 갔습니다.'] },
  { id: 'hare', name: '목도리 두른 눈토끼', way: 'pop', w: 12, s: 'winter', r: { mood: 2, k: 'food', m: 3 }, hint: '겨울에만', say: ['발자국이 하트 모양입니다. 우연이랍니다.', '목도리는 예배당 할머니가 떠 주었답니다.'] },
  { id: 'stag', name: '황금 사슴', way: 'pop', w: 2, r: { m: STAG_FREE }, hint: '아주 드물게', say: ['황금 사슴이 고개를 숙이고 숲으로 돌아갔습니다.'] },
];
const dexN = () => VIS.reduce((s, v) => s + (G.quests.seen[v.id] ? 1 : 0), 0);
// 걷는 길 [x1, y1, x2, y2] (격자). 화면에 보이는 길만 고릅니다.
const WAYS = [[4.6, 11.2, 9.0, 11.2], [9.0, 11.2, 4.6, 11.2], [15.4, 15.2, 10.4, 10.9], [11.0, 11.6, 15.6, 15.6], [2.2, 4.6, 9.0, 4.5], [10.6, 4.6, 4.4, 4.7], [4.9, 15.8, 12.8, 15.8], [11.4, 13.6, 15.6, 13.6]];
const SPOTS = [[8.0, 11.3], [10.6, 11.6], [6.0, 11.4], [11.3, 13.7], [13.6, 13.8], [6.4, 4.6], [3.6, 4.8], [10.3, 5.0], [4.0, 10.2], [11.8, 15.4], [8.6, 15.7]];

// 전경이 화면에서 얼마나 크게, 어디까지 보이는지
function measure() {
  const svg = T.layer.ownerSVGElement;
  if (!svg) return false;
  const r = svg.getBoundingClientRect();
  if (!r.width) return false;
  const vb = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width ? svg.viewBox.baseVal : { x: 0, y: 0, width: 960, height: 560 };
  // slice로 잘려 보여도 맞도록 실제 배율을 구합니다
  const m = svg.getScreenCTM(), sc = m && m.a ? m.a : r.width / vb.width, ox = m ? m.e : r.left, oy = m ? m.f : r.top;
  const box = (svg.closest('.scene-box') || svg).getBoundingClientRect();
  const L = Math.max(r.left, box.left, 0), R = Math.min(r.right, box.right, document.documentElement.clientWidth);
  const x0 = (L - ox) / sc, x1 = (R - ox) / sc, top = (Math.max(r.top, box.top) - oy) / sc;
  const moved = Math.abs(sc - T.scale) > 0.004 || Math.abs(x0 - T.x0) > 4 || Math.abs(x1 - T.x1) > 4;
  T.scale = sc; T.x0 = x0; T.x1 = x1; T.top = top;
  return moved ? 2 : 1;
}
const tapRate = k => { // 분당 생산 (방울 크기의 기준)
  if (k === 'house') return Math.max(0, rates().gold);
  return lvl(k) > 0 && (G.b[k].w || 0) > 0 ? goodRate(k) : 0;
};
const tapKinds = () => Object.keys(TAPK).filter(k => tapRate(k) > 0).length;
function tapGain(k, mult) {
  const base = tapRate(k) * TAP_SEC / 60, low = Math.min(k === 'house' ? 1.5 : k === 'mine' ? 2 : 4, base * 3 + 1);
  return Math.max(1, Math.max(base, low) * (typeof bonus === 'function' ? bonus('tap') : 1) * mult);
}
function bubPos(k) {
  const [gx, gy, z] = TAP_AT[k], [x, y] = P(gx, gy, z), pad = 27 / T.scale;
  // 화면 끝에 걸린 방울은 살짝만 안으로 당깁니다
  let nx = clamp(x, T.x0 + pad, T.x1 - pad);
  if (Math.abs(nx - x) > 70) nx = x;
  return [nx, Math.max(y, T.top + pad * 0.9)];
}
function placeBub(k) { const [x, y] = bubPos(k); T.bub[k].setAttribute('transform', `translate(${f1(x)},${f1(y)}) scale(${(1 / T.scale).toFixed(3)})`); }
function addG(html) {
  T.layer.insertAdjacentHTML('beforeend', html);
  return T.layer.lastElementChild;
}
function spawnBub(k) {
  const el = addG(`<g class="qb" data-act="quests:tap" data-k="${k}" role="button" aria-label="${RES_INFO[TAPK[k]].name} 방울 거두기"><circle r="25" fill="#fff" fill-opacity="0"/><g class="qb-a"><g class="qb-in" style="animation-delay:-${f1(rnd(0, 2.4))}s"><path d="M-5,15 L0,22 L5,15z" fill="#d3a650" stroke="#5a3e1e" stroke-width="1.2"/><circle r="17" fill="url(#qBub)" stroke="#5a3e1e" stroke-width="1.4"/><circle r="14.6" fill="none" stroke="#fff6d8" stroke-width="1" opacity=".8"/>${ICO[TAPK[k]]}<path d="M-11,-7 Q-8,-12.5 -2,-13" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".85"/></g></g></g>`);
  T.bub[k] = el;
  placeBub(k);
}
const nextBub = () => Date.now() + rnd(12, 25) * 1000;
function dropBub(k, cls) {
  const el = T.bub[k];
  delete T.bub[k];
  T.next[k] = nextBub();
  if (!el) return;
  el.removeAttribute('data-act');
  el.classList.add(cls || 'gone');
  setTimeout(() => el.remove(), 320);
}
function tapBub(ds, el) {
  const k = ds.k;
  if (!T.bub[k]) return;
  const now = Date.now();
  T.combo = now - T.at <= COMBO_MS ? T.combo + 1 : 1;
  T.at = now;
  const mult = Math.min(2, 1 + 0.25 * (T.combo - 1)), res = TAPK[k];
  const got = gain({ [res]: tapGain(k, mult) }, { over: true }) || {}, n = got[res] === undefined ? tapGain(k, mult) : got[res];
  const s = st();
  s.tap++;
  s.tk[k] = (s.tk[k] || 0) + 1;
  if (T.combo > s.combo) s.combo = T.combo;
  if (T.combo % 4 === 0) { s.combo4++; dailyAdd('combo4', 1); }
  dailyAdd('tap', 1);
  if (k === 'house') dailyAdd('housetap', 1);
  if (window.Juice) {
    Juice.float(el, `+${n >= 10 ? NUM_KO(Math.round(n)) : fmt1(n)}${T.combo > 1 ? `  ${T.combo}연속` : ''}`, T.combo >= 4 ? 'gold big' : k === 'house' ? 'gold' : 'gain');
    Juice.fly(el, res, Math.min(6, 2 + T.combo));
  }
  if (window.Sfx) Sfx.play('tap', { step: Math.min(12, T.combo - 1) });
  dropBub(k, 'popped');
  emit('tap', { k, combo: T.combo });
}

// ---------- 손님 ----------
const vScale = v => clamp((v === 'stag' ? 50 : 44) / (40 * T.scale), 1.05, 2.4);
function pickVis() {
  const pool = VIS.filter(v => (!v.s || v.s === SEASON) && v.id !== T.last);
  let r = Math.random() * pool.reduce((s, v) => s + v.w, 0);
  for (const v of pool) if ((r -= v.w) <= 0) return v;
  return pool[0];
}
const inView = (x, m = 0) => x > T.x0 + m && x < T.x1 - m;
function pathFor(v) {
  const w = T.x1 - T.x0, k = vScale(v.id), m = 26 * k;
  if (v.way === 'fly') {
    const r = chance(0.5), a = T.x0 + m, c = T.x1 - m, y = Math.max(150, T.top + 60 * k);
    return r ? [a, y + rnd(20, 90), c, y + rnd(-20, 40)] : [c, y + rnd(20, 90), a, y + rnd(-20, 40)];
  }
  if (v.way === 'walk') {
    const ok = WAYS.map(([a, bb, c, d]) => [...P(a, bb), ...P(c, d)]).filter(p => inView(p[0], m) && inView(p[2], m) && p[1] > T.top + 44 * k);
    if (ok.length) return pick(ok);
    const mid = (T.x0 + T.x1) / 2, y = P(8, 11.4)[1];
    return [mid - w * 0.3, y, mid + w * 0.3, y];
  }
  const ok = SPOTS.map(s => P(...s)).filter(p => inView(p[0], m) && p[1] > T.top + 60 * k && (!T.vis || !T.vis.p || Math.hypot(p[0] - T.vis.p[0], p[1] - T.vis.p[1]) > 90));
  const p = ok.length ? pick(ok) : [(T.x0 + T.x1) / 2, P(8, 11.4)[1]];
  return [p[0], p[1], p[0], p[1]];
}
function spawnVis(v, wait) {
  const p = pathFor(v), k = vScale(v.id), flip = p[2] < p[0] ? -1 : 1, ms = v.way === 'hide' ? 9000 : STAY_MS;
  const c = f1((p[0] + p[2]) / 2), cy = f1((p[1] + p[3]) / 2);
  const el = addG(`<g class="qv qv-${v.way}${v.id === 'stag' ? ' qv-stag' : ''}${wait ? ' stay' : ''}" data-act="quests:visitor" role="button" aria-label="${v.name}" style="--x0:${f1(p[0])}px;--y0:${f1(p[1])}px;--x1:${f1(p[2])}px;--y1:${f1(p[3])}px;--xm:${c}px;--ym:${cy}px;--ms:${ms}ms"><g transform="scale(${k.toFixed(2)})"><g class="qv-a">${v.id === 'stag' ? '<ellipse cx="0" cy="-24" rx="40" ry="36" fill="url(#gGlow)" class="qv-glow"/>' : ''}<g class="qv-bob"><g transform="scale(${flip},1)">${ART_V[v.id]}</g></g><g class="qv-ex" transform="translate(${flip * 4},${v.id === 'stag' ? -72 : v.way === 'fly' ? -54 : -54})"><path d="M-7,-8 h14 q3,0 3,3 v7 q0,3 -3,3 h-5 l-2,4 l-2,-4 h-5 q-3,0 -3,-3 v-7 q0,-3 3,-3z" fill="#f6ead0" stroke="#3a2a18" stroke-width="1.2"/><path d="M0,-5.5 v5" stroke="#9b2d24" stroke-width="2.6" stroke-linecap="round"/><circle cy="2.8" r="1.5" fill="#9b2d24"/></g></g></g><ellipse cx="0" cy="${f1(-20 * k)}" rx="${f1(Math.max(26 / T.scale, 24 * k))}" ry="${f1(Math.max(26 / T.scale, 26 * k))}" fill="#fff" fill-opacity="0"/></g>`);
  T.vis = { v, el, p, until: wait ? Infinity : Date.now() + ms, left: v.way === 'hide' ? 2 : 0, wait: !!wait, flip };
}
function dropVis(cls) {
  const x = T.vis;
  T.vis = null;
  if (!x) return;
  T.nextVis = Date.now() + rnd(40, 80) * 1000;
  T.last = x.v.id;
  x.el.removeAttribute('data-act');
  x.el.classList.add(cls);
  setTimeout(() => x.el.remove(), 420);
}
function visRew(v, called) {
  const o = v.r, out = {};
  if (v.id === 'stag') return { res: rewRes({ m: called ? STAG_CALL : STAG_FREE }) };
  if (o.k) { const inc = income(o.m); let n = inc[o.k] || 0; if (o.k !== 'gold' && n < 5) n = Math.max(n, (inc.wood || 5) * 0.6, 5); out[o.k] = nice(n); } else if (o.m) Object.assign(out, rewRes({ m: o.m }));
  return { res: out, mood: o.mood, fame: o.fame };
}
function tapVis(ds, el) {
  const x = T.vis;
  if (!x) return;
  const v = x.v;
  if (x.left > 0) { // 숨바꼭질: 다른 곳으로 달아납니다
    const left = x.left - 1;
    x.el.removeAttribute('data-act');
    x.el.classList.add('gone');
    const old = x.el;
    setTimeout(() => old.remove(), 420);
    if (window.Juice) Juice.float(el, left ? '들켰다!' : '한 번만 더!', 'gain');
    sfx('step');
    spawnVis(v);
    T.vis.left = left;
    return;
  }
  const r = visRew(v, x.wait), q = G.quests, first = !q.seen[v.id];
  q.seen[v.id] = (q.seen[v.id] || 0) + 1;
  st().visitor++;
  if (v.id === 'stag') { st().stag++; if (x.wait) q.stag = Math.max(0, q.stag - 1); }
  dailyAdd('visitor', 1);
  gain(r.res, { over: true });
  if (r.mood && has('addMood')) addMood(r.mood);
  if (r.fame && canFame()) addFame(r.fame);
  const t = [RES_KEYS.filter(k => r.res[k]).map(k => RES_INFO[k].icon + NUM_KO(r.res[k])).join(' '), r.mood ? `민심+${r.mood}` : '', r.fame && canFame() ? `신망+${r.fame}` : ''].filter(Boolean).join(' ');
  if (window.Juice) {
    Juice.float(el, t, v.id === 'stag' ? 'gold big' : 'gain');
    for (const k of RES_KEYS) if (r.res[k]) Juice.fly(el, k, v.id === 'stag' ? 4 : 5);
    if (!Object.keys(r.res).length) Juice.burst(el, r.mood ? '🎵' : '✨', 7);
    if (first) Juice.banner(v.name, '손님 화첩에 새로 그려 넣었습니다', `<svg viewBox="-32 -60 64 66">${v.id === 'stag' ? GOLD_DEF : ''}${ART_V[v.id]}</svg>`);
  }
  sfx(v.id === 'stag' ? 'rank' : 'find');
  const say = pick(v.say);
  if (first || v.id === 'stag') log(v.id === 'stag' ? '🦌' : '📖', `${v.name}: ${say} ${t}`, 'gain');
  else if (has('toast')) toast(`${v.name}: ${say}`, 'good');
  dropVis('met');
  emit('visitor', { type: v.id });
}

function resetScene(layer) {
  layer.innerHTML = GOLD_DEF + BUB_DEF;
  T.layer = layer; T.id = G.created; T.bub = {}; T.next = {}; T.vis = null; T.combo = 0;
  T.nextVis = Date.now() + rnd(14, 26) * 1000;
  let d = 900;
  for (const k of Object.keys(TAPK)) { T.next[k] = Date.now() + d; d += rnd(900, 2600); } // 켜자마자 차례로 떠오릅니다
}
function sceneTapRender() {
  if (!G || !G.quests) return;
  const layer = document.getElementById('scene-tap');
  if (!layer) return;
  if (layer !== T.layer || T.id !== G.created || !layer.firstChild) resetScene(layer);
  const m = measure();
  if (!m) return;
  if (m === 2) for (const k in T.bub) placeBub(k);
  if (document.hidden) return;
  const now = Date.now(), awake = has('awakeNow') ? awakeNow() : typeof awakeNow === 'undefined' || awakeNow();
  for (const k in TAPK) {
    const on = awake && tapRate(k) > 0;
    if (T.bub[k]) { if (!on) dropBub(k); } else if (on && now >= (T.next[k] || 0)) { if (T.next[k]) spawnBub(k); else T.next[k] = nextBub(); }
  }
  if (T.vis) { if (now > T.vis.until) dropVis('gone'); }
  else if (G.quests.stag > 0) spawnVis(VIS.find(v => v.id === 'stag'), true);
  else if (awake && now >= T.nextVis) spawnVis(pickVis());
}

// =====================================================
//  등록
// =====================================================
const EV = {
  tap() {}, visitor() {},
  worker() { st().worker++; },
  buildstart() { st().start++; dailyAdd('start', 1); },
  build() { st().build++; },
  petition() { st().petition++; dailyAdd('petition', 1); },
  'caravan-sent'() { st().caravan++; dailyAdd('caravan', 1); },
  'caravan-back'(d) { st().trade += Math.max(0, (d && d.gold) || 0); },
  'explore-end'(d) { const s = st(); s.explore++; if (d && d.depth > s.depth) s.depth = d.depth; dailyAdd('explore', 1); },
  recruit() { st().recruit++; },
  seat() { st().seat++; },
  'retainer-level'() { st().rlvl++; },
  legacy() { st().legacy++; T.layer = null; },
  ad() { st().ad++; },
};
registerMod({
  id: 'quests',
  init() { fill(); CUR = null; calcBonus(); records(); },
  tick() {},
  bonus: kind => BON[kind] || 0,
  on(ev, d) {
    if (!G || !G.quests) return;
    if (EV[ev]) EV[ev](d);
    if (ev === 'build' || ev === 'rank' || ev === 'pop' || ev === 'recruit' || ev === 'relic') records();
  },
  badge: badgeN,
});
registerAct('quests:go', go);
registerAct('quests:claim', claim);
registerAct('quests:tap', tapBub);
registerAct('quests:visitor', tapVis);
registerAct('quests:box', openBox);
registerAct('quests:stamp', stamp);
registerAct('quests:ach', claimAch);
registerAct('quests:achall', () => { achAll = !achAll; });

if (typeof registerAd === 'function') {
  registerAd('daily_double', {
    label: () => '궤짝 한 번 더 받기',
    can: () => !!G && !!G.quests && !!G.quests.daily.box && !G.quests.daily.dbl,
    reward() {
      const d = G.quests.daily;
      if (!d.box || d.dbl) return false;
      d.dbl = 1;
      const t = give(DAILY_BOX);
      sfx('open');
      if (window.Juice) Juice.banner('궤짝 하나 더', t, '🎁');
      log('🎁', `한스가 궤짝을 하나 더 찾아왔다. ${t}`, 'gain');
    },
    cool: 0, perDay: 1,
  });
  registerAd('golden_visitor', {
    label: () => '황금 사슴 부르기',
    can: () => !!G && !!G.quests && !G.quests.stag,
    reward() {
      G.quests.stag++;
      if (T.vis && T.vis.v.id !== 'stag') dropVis('gone');
      log('🦌', '숲가에 황금 사슴이 나타났다. 전경에서 눌러 맞이하십시오.', 'story');
      tabTo('estate');
      hintScene();
    },
    cool: 300, perDay: 3,
  });
}

Object.assign(window, { questBarHtml, dailyHtml, achievementsHtml, sceneTapRender });
// 확인용 (게임에는 쓰이지 않습니다)
window.QuestsDebug = { art: id => ART_V[id], CHAIN, ENDLESS, VIS, ACH, DAILY, current, isDone, val, spawnVis: id => { if (T.vis) { T.vis.el.remove(); T.vis = null; } spawnVis(VIS.find(v => v.id === id)); }, T };
})();
