#!/usr/bin/env node
/* 밸런스 확인용 헤드리스 시뮬레이션 — `node tools/sim.js [hours]`
   간단한 봇이 실제 게임 로직(js/*.js)으로 플레이하며 시간대별 진행도를 출력합니다. */
const path = require('path');
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
// SEED=숫자: 난수를 고정해 같은 판을 다시 돌려 볼 수 있다 (운에 따른 편차를 가려낼 때)
if (process.env.SEED) { let s = (+process.env.SEED) >>> 0; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
// 가짜 시계: 게임 안의 시각이 sim 시간만큼 흐른다 (요일 이벤트, 날짜와 주간 초기화가 sim 시간을 따른다).
// 기본은 월요일 0시(2026-12-07)에서 시작해 언제 돌려도 같은 결과가 나온다. CLOCK=2026-12-09T09:00 처럼 시작 시각을 바꿀 수 있고,
// CLOCK=real 이면 예전처럼 실제 시계를 쓴다 (돌린 날의 요일 이벤트가 sim 내내 켜지고, 날짜는 24시간마다 억지로 넘긴다)
const RealDate = Date, FAKE = process.env.CLOCK !== 'real';
let t = 0;
if (FAKE) {
  const BASE = process.env.CLOCK ? RealDate.parse(process.env.CLOCK) : new RealDate(2026, 11, 7).getTime();
  if (!isFinite(BASE)) throw new Error('CLOCK을 읽지 못했어요: ' + process.env.CLOCK);
  globalThis.Date = class SimDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(BASE + t * 1000); }
    static now() { return BASE + t * 1000; }
  };
}
for (const f of ['util', 'data', 'state', 'battle', 'ads', 'miracle', 'moment', 'road']) require(path.join(__dirname, '..', 'js', f + '.js'));
const G = globalThis.G, D = G.D, B = G.B, A = G.A;

const HOURS = parseFloat(process.argv[2] || '8');
// 밸런스 값 덮어쓰기: SIM='{"BAL":{"hpG":1.19},"UP":{"atk":{"q":1.06}}}' node tools/sim.js
// 목록은 통째로 주거나 번호로 고친다: SIM='{"REBIRTH_HINT_LATE":{"0":{"ok":0.04}}}'. 게임에 없는 이름은 오타일 수 있어 멈춘다
if (process.env.SIM) {
  const ov = JSON.parse(process.env.SIM);
  const apply = (dst, src, at) => {
    for (const k in src) {
      if (!dst || typeof dst !== 'object' || !(k in dst)) throw new Error('SIM: ' + at + k + '은(는) 게임 값에 없어요');
      if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k])) apply(dst[k], src[k], at + k + '.'); else dst[k] = src[k];
    }
  };
  apply(D, ov, '');
}
// PATCH='자바스크립트': 함수로 된 밸런스 값까지 바꿔 보는 실험용 (예: PATCH='D.rebirthGain = (b) => ...')
if (process.env.PATCH) eval(process.env.PATCH);
// OLD=1: 본부, 세트, 시너지, 별명: 두루마리가 없던 때와 비교
if (process.env.OLD) { D.HQ_UNLOCK = 1e9; D.SET_BONUS = D.SET_BONUS.map(() => 0); D.SYNERGY = []; D.NICK_TIER = 99; D.DUNGEONS.tome.unlock = 1e9; }
const reach = {}, reachLv = {};
const SPEED = parseFloat(process.argv[3] || '1');
G.load();
B.fxOn = false;
B.init();
const S = G.S;
let sumRR = 0;
let botBest = 0, botAdv = 0;
const marks = [60, 300, 600, 1800, 3600, 7200, 14400, 28800, 43200, 86400, 172800, 259200].filter((m) => m <= HOURS * 3600);
const econ = {};
const stat = { failTime: 0, failDead: 0, retreat: 0 };
G.on('bossfail', (why) => { if (why === 'time') stat.failTime++; else stat.failDead++; });
G.on('dungeonEnd', (e) => { if (e.type !== 'trial') return; if (e.win) console.log(`  승급 → ${G.D.RANKS[e.lv].name} @${(t / 60).toFixed(0)}분 Lv.${S.lv} 최고 ${S.maxStage}`); else { S._rankFail = G.C.power; stat.rankFail = (stat.rankFail || 0) + 1; } });
G.on('retreat', () => { stat.retreat++; });

function bot() {
  if (!process.env.NOMIR) while (G.Mir.autoPick()) { /* 기적 고르기 */ }
  // 퀘스트 / 일일
  { const q = G.questState().q; if (q.k === 'rushKill' && !G.S.cnt.rushKill) G.count('rushKill'); if (q.k === 'synView' && !G.S.cnt.synView) G.count('synView'); if (q.k === 'looksView' && !G.S.cnt.looksView) G.count('looksView'); if (G.lookClaimable()) G.A.lookClaim(); }   // 화면을 열어 보는 의뢰는 본 것으로 친다
  // 펫: 무료 펫을 데려와 골드의 10% 안쪽에서 키운다
  if (!G.S.pets.lv.quokka) A.petAdopt('quokka');
  { const k = G.S.pets.eq; let n = 0; while (k && n++ < 5 && G.S.pets.lv[k] < D.PET_MAX_LV && G.petCost(k) < G.S.gold * 0.1 && A.petLevelUp(k)); }
  while (A.claimQuest()) { /* claim */ }
  D.DAILY.forEach((m) => A.claimDaily(m.k)); A.claimDailyBonus();
  // 강화
  for (let guard = 0; guard < 400; guard++) {
    let bought = false;
    if (S.gold >= G.upCost('atk')) bought = A.upgrade('atk') || bought;
    if (S.up.hp < S.up.atk * 0.8 && S.gold >= G.upCost('hp')) bought = A.upgrade('hp') || bought;
    if (S.up.regen < S.up.atk * 0.5 && S.gold >= G.upCost('regen')) bought = A.upgrade('regen') || bought;
    if (G.upCost('critC') < S.gold * 0.25) bought = A.upgrade('critC') || bought;
    if (G.upCost('critD') < S.gold * 0.25) bought = A.upgrade('critD') || bought;
    if (G.upCost('gold') < S.gold * 0.15) bought = A.upgrade('gold') || bought;
    if (!bought) break;
  }
  // 본부
  if (G.hqOpen()) for (let guard = 0; guard < 50; guard++) {
    let k = null, c = Infinity;
    D.HQ_ORDER.forEach((x) => { const lv = S.hq[x] || 0; if (lv < D.HQ_MAX && D.hqCost(x, lv) < c) { c = D.hqCost(x, lv); k = x; } });
    if (!k || c > S.gold * (process.env.HQ ? +process.env.HQ : 0.4) || !A.hqUp(k)) break;
  }
  // 특성
  while (S.tp > 0) {
    const k = S.traits.agi < 80 && S.traits.agi < S.traits.str * 0.5 ? 'agi' : (S.traits.vit < S.traits.str * 0.4 ? 'vit' : (S.traits.luk < S.traits.str * 0.3 ? 'luk' : 'str'));
    if (!A.trait(k, 1)) break;
  }
  // 소환
  while (S.gem >= 500) {
    const kinds = D.SUMMON_ORDER.filter((k) => G.unlocked(D.SUMMON[k].unlock));
    const kind = sumRR % 4 === 0 && kinds.includes('skill') ? 'skill' : (sumRR % 4 === 2 && kinds.includes('ally') ? 'ally' : 'gear');
    sumRR++;
    if (!A.summon(kind, S.gem >= 1500 ? 35 : 11)) break;
  }
  D.GEAR_TYPES.forEach((tp) => {
    A.mergeAll(tp); A.equipBest(tp);
    const g = S.gear[tp];
    if (g.eq >= 0) while (A.enhance(tp, g.eq)) { /* enhance */ }
  });
  // 업적, 주간 미션, 별명: 두루마리
  D.ACH.forEach((x) => { while (A.claimAch(x.k)) { /* */ } });
  D.WEEKLY.forEach((m) => A.claimWeekly(m.k)); A.claimWeeklyBonus();
  if (G.nickOwned('kills') && S.nick !== 'kills') A.nickSet('kills'); else if (!S.nick) { const k = Object.keys(D.NICK).find(G.nickOwned); if (k) A.nickSet(k); }
  D.RELIC_ORDER.forEach((k) => { while (A.relicUp(k)) { /* */ } });
  A.passAll();
  if (G.starOpen() && !process.env.NOSTAR) A.starAuto();
  { const best = S.skills.slots.filter(Boolean).sort((a, b) => D.SKILLS[b].grade - D.SKILLS[a].grade)[0]; if (best) while (A.skillScroll(best)) { /* */ } }
  D.SKILL_ORDER.forEach((k) => { while (A.skillLevelUp(k)) { /* */ } });
  D.ALLY_ORDER.forEach((k) => { while (A.allyLevelUp(k)) { /* */ } });
  // 스킬/동료 편성: 높은 등급 우선
  const open = G.skillSlotsOpen();
  const owned = D.SKILL_ORDER.filter((k) => S.skills.lv[k] > 0).sort((a, b) => D.SKILLS[b].grade - D.SKILLS[a].grade).slice(0, open);
  if (owned.join() !== S.skills.slots.filter(Boolean).join()) { S.skills.slots = [null, null, null, null]; owned.forEach((k) => A.skillEquip(k)); }
  const aopen = G.allySlotsOpen();
  let aowned = D.ALLY_ORDER.filter((k) => S.allies.lv[k] > 0).sort((a, b) => D.ALLIES[b].grade - D.ALLIES[a].grade);
  if (D.SYNERGY.length && aopen >= 2 && aowned.length > aopen) {
    const top = aowned[0], pair = D.SYNERGY.find((y) => y.need.indexOf(top) >= 0 && y.need.every((k) => S.allies.lv[k] > 0));
    if (pair) aowned = pair.need.concat(aowned.filter((k) => pair.need.indexOf(k) < 0));
  }
  aowned = aowned.slice(0, aopen);
  if (aowned.join() !== S.allies.slots.filter(Boolean).join()) { S.allies.slots = [null, null, null]; aowned.forEach((k) => A.allyDeploy(k)); B.syncAllies(); }
  // 재소환: 받을 증표가 가진 증표의 절반 이상이면 (REBIRTH=1 일 때만)
  if (process.env.REBIRTH && B.mode === 'stage' && G.rebirthOpen()) {
    const g = G.rebirthGain();
    // 기본은 게임이 추천하는 시점을 그대로 따른다: '추천'이거나, '괜찮음'인데 최고 기록이 10분째 그대로일 때. RB=0.5 처럼 주면 그 비율로 고정
    if (S.rb.best !== botBest) { botBest = S.rb.best; botAdv = t; }
    const hint = G.rebirthHint().k;
    const go = process.env.RB ? g >= Math.max(5, S.rb.pts * +process.env.RB) : hint === 'good' || (hint === 'ok' && t - botAdv >= D.REBIRTH_HINT.stuck);
    if (g > 0 && go && A.rebirth()) { B.init(); console.log(`  재소환 ${S.rb.n}회 @${(t / 60).toFixed(0)}분, 증표 ${S.rb.pts}`); return; }
  }
  // 승급 시련: 레벨이 되면 도전, 실패하면 전투력이 25% 오른 뒤 다시
  if (B.mode === 'stage' && B.hero.state !== 'dead' && G.rankReady() && G.C.power > (S._rankFail || 0) * 1.25) {
    const r0 = S.rank;
    if (B.enterDungeon('trial', S.rank + 1)) { S._rankTry = r0; return; }
  }
  // 보스 재도전은 게임이 스스로 한다 (진 뒤 전투력이 D.BOSS_RETRY배가 되면 다시 도전). 봇이 따로 켜지 않는다
  // 던전
  if (B.mode === 'stage' && B.hero.state !== 'dead') {
    for (const k of D.DUNGEON_ORDER) {
      const def = D.DUNGEONS[k], st = S.dg[k];
      if (!G.unlocked(def.unlock)) continue;
      st._try = st._try || 0;
      if (def.keys) {
        if (st.keys > 0) {
          if (t - st._try > 1800) { st._try = t; if (B.enterDungeon(k, st.lv + 1)) return; } else if (st.lv > 0 && t - st._try > 600) B.sweep(k);
        }
      } else if (t - st._try > 900) { st._try = t; if (B.enterDungeon(k, st.lv + 1)) return; }
    }
  }
}

const dt = 0.05;
let nextBot = 0, mi = 0, day = 0;
const wall = RealDate.now();
while (t < HOURS * 3600) {
  B.update(dt * SPEED);
  t += dt;
  if (t >= nextBot) { if (FAKE) G.dailyTick(); bot(); nextBot = t + 1; }      // 게임처럼 1초마다 날짜가 바뀌었는지 본다
  const dec = Math.floor(S.maxStage / 10) * 10;
  if (dec > 0 && reach[dec] === undefined) {
    reach[dec] = t; reachLv[dec] = S.lv;
    // DIAG=1: 170 이후 10스테이지마다 무엇이 얼마나 쌓였는지 한 줄로 남긴다
    if (process.env.DIAG && dec >= 170) console.log(`  [${dec}] ${(t / 3600).toFixed(1)}h Lv.${S.lv} 칭호 ${S.rank} 재소환 ${S.rb.n}회 증표 ${S.rb.pts} | 장비 ${S.gear.weapon.eq}/${S.gear.armor.eq}/${S.gear.acc.eq} | 소환 ${S.summon.gear}/${S.summon.skill}/${S.summon.ally} | 동료 ${S.allies.slots.filter(Boolean).map((k) => k + '★' + ((S.allies.star || {})[k] || 0)).join(',')} | 스킬 ${S.skills.slots.filter(Boolean).join(',')} | 실패 ${stat.failTime}/${stat.failDead} 후퇴 ${stat.retreat} | 다이아 ${S.gem}`);
  }
  if (!FAKE && Math.floor(t / 86400) > day) { day++; S.daily.date = 'x'; G.dailyTick(); }
  if (mi < marks.length && t >= marks[mi]) {
    const m = marks[mi++];
    const g = S.gear;
    if (process.env.ECON) {
      // 경제 지표: 분당 골드 수입, 공격력 1레벨 비용이 수입 몇 분어치인지, 체력 1레벨
      const kpm = (S.cnt.kills - (econ.k || 0)) / ((m - (econ.t || 0)) / 60); econ.k = S.cnt.kills; econ.t = m;
      const inc = D.monGold(S.stage) * G.C.goldMul * kpm;
      console.log(`${(m / 60).toFixed(0).padStart(5)}분 | st ${S.stage} | 분당 처치 ${kpm.toFixed(1)} | 분당 골드 ${G.U.fmt(inc)} | 공격력 다음 1레벨 = ${(G.upCost('atk') / inc).toFixed(2)}분 | 체력 = ${(G.upCost('hp') / inc).toFixed(2)}분 | 공Lv ${S.up.atk}`);
    }
    if (!process.env.QUIET) console.log(`${(m / 60).toFixed(0).padStart(5)}분 | 스테이지 ${String(S.stage).padStart(3)} (${D.stageLabel(S.stage)}) 최고 ${S.maxStage} | Lv.${S.lv} | 공Lv ${S.up.atk} 체Lv ${S.up.hp} | 전투력 ${G.U.fmt(G.C.power)} | 골드 ${G.U.fmt(S.gold)} 다이아 ${S.gem} 강화석 ${S.stone} | 장비 ${g.weapon.eq}/${g.armor.eq}/${g.acc.eq} | 소환 ${S.summon.gear}/${S.summon.skill}/${S.summon.ally} | 던전 ${S.dg.gold.lv}/${S.dg.stone.lv}/${S.dg.tower.lv} | 처치 ${S.cnt.kills} 퀘 ${S.quest.idx}`);
  }
}
console.log('도달 시점 레벨: ' + Object.keys(reachLv).filter((k) => k % 20 === 0).map((k) => k + ':Lv.' + reachLv[k]).join('  '));
console.log('10스테이지 단위 도달 시각: ' + Object.keys(reach).map((k) => k + ':' + (reach[k] < 3600 ? (reach[k] / 60).toFixed(1) + 'm' : (reach[k] / 3600).toFixed(1) + 'h')).join('  '));
console.log('승급 실패 ' + (stat.rankFail || 0) + ' | 보스 실패(시간/사망) ' + stat.failTime + '/' + stat.failDead + ' 후퇴 ' + stat.retreat + ' | 퀘스트 ' + S.quest.idx + ' | 소환 ' + JSON.stringify(S.summon) + ' | 던전 ' + S.dg.gold.lv + '/' + S.dg.stone.lv + '/' + S.dg.tower.lv);
if (process.env.RUSH) {
  for (let i = 0; i < 3; i++) {
    for (let g = 0; g < 4000 && B.mode !== 'stage'; g++) B.update(0.05);
    S.dg.rush.keys = 2; let done = null; const off = (e) => { if (e.type === 'rush') done = e.rush; }; G.on('dungeonEnd', off);
    if (!B.enterDungeon('rush', 0)) { console.log('러시 입장 실패', B.mode); break; }
    let tt = 0; while (!done && tt < 600) { B.update(0.05); tt += 0.05; }
    console.log('보스 러시: ' + (done ? done.n + '마리 (' + tt.toFixed(0) + '초) 보상 ' + done.gem + '/' + done.stone : '끝나지 않음') + ', 최고 스테이지 ' + S.maxStage);
  }
}
console.log('본부 Lv.' + G.hqLevel() + ' ' + JSON.stringify(S.hq));
console.log('sim wall time', ((RealDate.now() - wall) / 1000).toFixed(1) + 's');
