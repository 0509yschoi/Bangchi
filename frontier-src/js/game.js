'use strict';
// =====================================================
//  변방의 영지 - 게임 규칙
//  G.gt = 지금까지 흐른 "깨어 있는 시간"(초). 모든 타이머는 이 값을 기준으로 합니다.
// =====================================================

let G = null;
let DIRTY = true;
let onLog = null;
let SIM = null; // 밀린 시간을 계산하는 중일 때, 사건의 실제 시각을 추정하기 위한 정보
const markDirty = () => { DIRTY = true; };

const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const chance = p => Math.random() < p;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function j(word, type) {
  const s = String(word), c = s.charCodeAt(s.length - 1);
  const forms = { '이': ['이', '가'], '을': ['을', '를'], '은': ['은', '는'], '과': ['과', '와'], '으로': ['으로', '로'] }[type];
  if (c < 0xAC00 || c > 0xD7A3) return s + forms[0] + '(' + forms[1] + ')';
  const jong = (c - 0xAC00) % 28;
  if (type === '으로') return s + (jong === 0 || jong === 8 ? '로' : '으로');
  return s + (jong ? forms[0] : forms[1]);
}
const resStr = r => RES_KEYS.filter(k => r[k] >= 1).map(k => RES_INFO[k].icon + Math.floor(r[k])).join(' ');

// ---------- 새 영지 ----------
const START_RES = { food: 160, wood: 120, stone: 70, iron: 0, gold: 40 };
function freshLand() {   // 새 땅: 새 게임과 대물림이 함께 씁니다
  return {
    gt: 0, rank: 0, res: { ...START_RES }, pop: 6, growAcc: 0, starveAcc: 0, mood: 60, moodAcc: 0,
    b: {
      farm: { lvl: 1, w: 2 }, lumber: { lvl: 1, w: 2 }, quarry: { lvl: 1, w: 1 }, mine: { lvl: 0, w: 0 },
      house: { lvl: 1 }, storage: { lvl: 1 }, market: { lvl: 0 }, smithy: { lvl: 0 }, chapel: { lvl: 0 },
    },
    queue: [], caravans: [],
    towns: TOWNS.map(t => ({ id: t.id, f: { food: 1, wood: 1, stone: 1, iron: 1 }, sat: { food: 0, wood: 0, stone: 0, iron: 0 } })),
    nextDrift: 300, hot: null, petitions: [], nextPetition: 75, follow: [], petRecent: [], petSeen: {}, flags: {}, buffs: [], auto: false,
  };
}
function newGame(estate, lord) {
  const now = Date.now();
  G = {
    v: SAVE_VERSION, econ: 2, created: now, lastReal: now,
    settings: { wake: DEFAULT_WAKE, sleep: DEFAULT_SLEEP },
    estate, lord, log: [], nid: 1,
    stats: { built: 0, goldEarned: 0, caravans: 0 },
    ...freshLand(),
  };
  initMods();
  log('📜', `${G.lord} 기사가 변방의 ${G.estate} 영지를 하사받았다. 영지민 여섯이 그를 맞았다.`, 'story');
}
// 옛 판의 저장을 지금 규칙에 맞춥니다. 쌓아 온 것은 그대로 둡니다
function migrate() {
  const old = G.econ !== 2, f = freshLand();
  for (const k of ['mood', 'moodAcc', 'hot', 'follow', 'petRecent', 'petSeen', 'flags', 'buffs', 'auto']) if (G[k] === undefined) G[k] = f[k];
  if (old) {
    // 밤에 멈추는 규칙은 이제 고르는 사람만 씁니다 (옛 기본값 그대로였다면 끕니다)
    if (G.settings.wake === 10 && G.settings.sleep === 22) { G.settings.wake = DEFAULT_WAKE; G.settings.sleep = DEFAULT_SLEEP; }
    for (const q of G.queue) { const d = Math.min(q.end - G.gt, 60); q.end = G.gt + d; q.start = Math.min(q.start, G.gt); }
    G.nextDrift = G.gt + 300; G.nextPetition = G.gt + 60;
    G.econ = 2;
    G.news = 1;   // 켜자마자 달라진 점을 알립니다
  }
  G.petitions = G.petitions.filter(p => PETITION_DEFS[p.type]);
}

// ---------- 계산 ----------
const lvl = k => G.b[k].lvl;
const popCap = () => 6 + 4 * lvl('house');
const storageCap = () => Math.round(250 * Math.pow(1.5, lvl('storage')) * bonus('store') / 10) * 10;
const slots = k => (BUILDINGS[k].job && lvl(k) > 0 ? 2 + lvl(k) : 0);
const workersUsed = () => BUILD_ORDER.reduce((s, k) => s + (G.b[k].w || 0), 0);
const idlePop = () => G.pop - workersUsed();
const maxLevel = () => RANKS[G.rank].maxLvl;
const queueSlots = () => 1 + (G.rank >= 2 ? 1 : 0) + (G.rank >= 4 ? 1 : 0) + perkSum('slot');
const totalLevels = () => BUILD_ORDER.reduce((s, k) => s + lvl(k), 0);
const prodMult = k => (1 + 0.1 * (lvl(k) - 1)) * (1 + 0.06 * lvl('smithy'));
function goodRate(k) { const b = BUILDINGS[k]; return b.job && lvl(k) > 0 ? (G.b[k].w || 0) * b.rate * prodMult(k) * goodBonus(b.good) : 0; }
const goodBonus = good => Math.max(0.3, bonus('prod') + bonus(good) - 1);
// 민심 60이면 1, 100이면 1.25, 0이면 0.62. 세금과 인구가 느는 속도에 곱합니다
const moodMult = () => 0.625 + G.mood * 0.00625;
const taxMult = () => (1 + 0.15 * lvl('market') + 0.1 * lvl('chapel')) * bonus('tax') * moodMult();
function rates() {
  const r = { food: 0, wood: 0, stone: 0, iron: 0, gold: 0 };
  for (const k of BUILD_ORDER) { const b = BUILDINGS[k]; if (b.good) r[b.good] += goodRate(k); }
  r.food -= G.pop * FOOD_PER_PERSON;
  r.gold = G.pop * TAX_PER_PERSON * taxMult();
  return r;
}
// 지금 속도로 min분 동안 버는 양. 보상 크기의 기준이고, 초반에도 볼품없지 않게 바닥을 둡니다
const INCOME_FLOOR = { food: 12, wood: 12, stone: 8, iron: 3, gold: 4 };
function income(min) {
  const r = rates(), out = {}, gross = goodRate('farm');
  r.food = Math.max(r.food, gross * 0.35);
  for (const k of RES_KEYS) {
    if (k === 'iron' && lvl('mine') < 1) { out[k] = 0; continue; }
    out[k] = Math.max(0, r[k], INCOME_FLOOR[k] * (1 + G.rank * 0.8)) * min;
  }
  return out;
}
// 자원을 받습니다. over면 창고 한도의 두 배까지 마당에 쌓아 둡니다. 실제로 받은 양을 돌려줍니다
function gain(res, opt) {
  const got = {}, cap = storageCap() * (opt && opt.over ? 2 : 1);
  for (const k of RES_KEYS) {
    const n = Math.round(+res[k] || 0);
    if (n <= 0) continue;
    const add = k === 'gold' ? n : clamp(cap - G.res[k], 0, n);
    G.res[k] += add; got[k] = Math.floor(add);
  }
  markDirty();
  return got;
}
function addMood(n) { G.mood = clamp(G.mood + n, 0, 100); markDirty(); }
const moodBase = () => clamp(MOOD_BASE + perkSum('mood') + lvl('chapel'), 20, 90);
function buildCost(k, l) {
  const b = BUILDINGS[k].base, cut = Math.max(0.5, 2 - bonus('cost')), m = Math.pow(COST_GROWTH, l), c = {};
  // 가장 많이 드는 자재가 같은 단계 창고 한도를 넘지 않게 전체를 눌러 줍니다
  const over = Math.max(...GOODS.map(g => b[g] || 0)) * m / (COST_TOP * 250 * Math.pow(1.5, Math.max(1, l))), fit = m / Math.hypot(1, over) * cut;
  for (const r of GOODS) if (b[r]) c[r] = Math.round(b[r] * fit);
  if (b.gold || l >= GOLD_FROM) c.gold = Math.round(((b.gold || 0) + (l >= GOLD_FROM ? GOLD_COST * Math.pow(GOLD_GROWTH, l - GOLD_FROM) : 0)) * cut);
  return c;
}
const buildTime = (k, l) => Math.min(MAX_BUILD_SECONDS, Math.max(3, Math.round(BUILDINGS[k].time * Math.pow(TIME_GROWTH, l) / bonus('build'))));
const canAfford = c => RES_KEYS.every(r => (G.res[r] || 0) >= (c[r] || 0));
function pay(c) { for (const r of RES_KEYS) if (c[r]) G.res[r] -= c[r]; }

// 건설할 수 없는 이유 (없으면 null)
function buildBlock(k) {
  const b = BUILDINGS[k];
  if (G.rank < b.rank) return `${RANKS[b.rank].name}부터 지을 수 있습니다`;
  if (G.queue.some(q => q.k === k)) return '이미 공사 중입니다';
  if (lvl(k) >= maxLevel()) return G.rank < RANKS.length - 1 ? '작위를 올리면 더 지을 수 있습니다' : '최고 단계입니다';
  if (G.queue.length >= queueSlots()) return '공사 인부가 모두 일하는 중입니다';
  if (!canAfford(buildCost(k, lvl(k)))) return '자원이 부족합니다';
  return null;
}
function startBuild(k) {
  const why = buildBlock(k);
  if (why) return why;
  const l = lvl(k), d = buildTime(k, l);
  pay(buildCost(k, l));
  G.queue.push({ id: G.nid++, k, to: l + 1, start: G.gt, end: G.gt + d });
  emit('buildstart', { k });
  markDirty();
  return true;
}
function setWorkers(k, delta) {
  const b = G.b[k], cur = b.w || 0;
  let n = clamp(cur + delta, 0, slots(k));
  if (n > cur) n = Math.min(n, cur + idlePop());
  b.w = n;
  if (n !== cur) emit('worker', { k });
  markDirty();
}
// 놀고 있는 사람을 알맞은 자리에. all이면 처음부터 다시 나눕니다
function autoAssign(all) {
  const jobs = ['farm', 'lumber', 'quarry', 'mine'].filter(k => slots(k) > 0);
  if (all) for (const k of jobs) G.b[k].w = 0;
  let moved = 0;
  const cap = storageCap(), need = all ? G.pop * 0.15 : 0;
  while (idlePop() > 0) {
    const open = jobs.filter(k => G.b[k].w < slots(k));
    if (!open.length) break;
    let k;
    if (open.includes('farm') && rates().food < need) k = 'farm';
    else {
      // 곳간이 찬 물건은 뒤로 미루고, 자리가 가장 많이 빈 곳부터 채웁니다
      const score = x => G.b[x].w / slots(x) + (G.res[BUILDINGS[x].good] >= cap * 0.98 ? 1 : 0) + (x === 'farm' ? 0.35 : 0);
      k = open.reduce((a, b) => (score(b) < score(a) ? b : a));
    }
    G.b[k].w++; moved++;
  }
  if (moved) emit('worker', { k: 'all' });
  markDirty();
  return moved;
}
// 영지민이 줄면 놀고 있는 사람부터, 그다음 일꾼이 빠집니다 (농부는 마지막)
function removeOnePerson() {
  G.pop = Math.max(0, G.pop - 1);
  if (idlePop() >= 0) return;
  const order = ['mine', 'quarry', 'lumber', 'farm'];
  for (const k of order) if ((G.b[k].w || 0) > 0) { G.b[k].w--; return; }
}

// ---------- 상단 ----------
const AUTO_TRADE_LVL = 5;   // 이 단계부터 상단이 알아서 다시 떠날 수 있습니다
const caravanSlots = () => (lvl('market') > 0 ? 1 + Math.floor(lvl('market') / 4) + perkSum('wagon') : 0);
const caravanCap = () => Math.round(35 * Math.max(1, lvl('market')) * Math.pow(1.06, Math.max(0, lvl('market') - 1)) / 10) * 10;
const townDef = id => TOWNS.find(t => t.id === id);
const townState = id => G.towns.find(t => t.id === id);
function price(id, good) {
  const d = townDef(id), s = townState(id);
  return BASE_PRICE[good] * d.mult[good] * s.f[good] * (1 - s.sat[good]) * (isHot(id, good) ? HOT_MULT : 1) * bonus('trade');
}
const isHot = (id, good) => !!G.hot && G.hot.town === id && G.hot.good === good && G.hot.until > G.gt;
const tripSec = id => Math.max(20, Math.round(townDef(id).dist * 60 / bonus('haste')));   // 편도
function caravanBlock(id, good, amt) {
  const d = townDef(id);
  if (lvl('market') < 1) return '시장을 먼저 지어야 합니다';
  if (G.rank < d.rank) return `${RANKS[d.rank].name}부터 거래할 수 있습니다`;
  if (G.caravans.length >= caravanSlots()) return '모든 상단이 길 위에 있습니다';
  if (amt <= 0) return '실을 물건을 정하십시오';
  if (amt > caravanCap()) return `한 번에 ${caravanCap()}까지 실을 수 있습니다`;
  if (G.res[good] < amt) return '물건이 부족합니다';
  return null;
}
function sendCaravan(id, good, amt, auto) {
  amt = Math.floor(amt);
  const why = caravanBlock(id, good, amt);
  if (why) return why;
  G.res[good] -= amt;
  const t = tripSec(id);
  G.caravans.push({ id: G.nid++, town: id, good, amt, depart: G.gt, arrive: G.gt + t, back: G.gt + t * 2, sold: false, gold: 0, lost: false, auto: !!auto });
  G.stats.caravans++;
  emit('caravan-sent', { town: id });
  markDirty();
  return true;
}

// 금화로 자재를 사들입니다. 비싸지만 바로 옵니다
const BUY_LVL = 3, BUY_MULT = 4;
const buyAmt = good => Math.max(0, Math.min(Math.round(storageCap() * 0.25), Math.floor(storageCap() - G.res[good])));
const buyCost = (good, n) => Math.ceil(n * BASE_PRICE[good] * BUY_MULT);
function buyGoods(good) {
  const n = buyAmt(good), c = buyCost(good, n);
  if (lvl('market') < BUY_LVL) return `시장 ${BUY_LVL}단계부터 사들일 수 있습니다`;
  if (n < 1) return '창고에 더 들일 자리가 없습니다';
  if (G.res.gold < c) return '금화가 모자랍니다';
  G.res.gold -= c; G.res[good] += n;
  markDirty();
  return true;
}

// ---------- 작위 ----------
function rankBlock() {
  const n = RANKS[G.rank + 1];
  if (!n) return '이미 최고 작위입니다';
  if (totalLevels() < n.levels) return `건물 총 단계 ${n.levels}이 필요합니다 (지금 ${totalLevels()})`;
  if (G.res.gold < n.gold) return `금화 ${n.gold}이 필요합니다`;
  return null;
}
function rankUp() {
  const why = rankBlock();
  if (why) return why;
  const n = RANKS[G.rank + 1];
  G.res.gold -= n.gold;
  G.rank++;
  log('👑', `왕도에서 사절이 와 ${G.lord}에게 ${n.title} 작위를 내렸다. 이제 ${j(G.estate, '은')} ${n.name}이다.`, 'rank');
  emit('rank', { rank: G.rank });
  markDirty();
  return true;
}

// ---------- 청원 (이야기는 petitions.js) ----------
const PETITION_MAX = 3, PETITION_WAIT = 1200;
const petDef = p => PETITION_DEFS[p.type];
function pushPetition(type, data) {
  const def = PETITION_DEFS[type];
  if (!def) return false;
  const base = def.data ? guard('petition.' + type, () => def.data(), {}) : {};
  const p = { id: G.nid++, type, data: Object.assign({}, base, data || {}), at: G.gt, expires: G.gt + PETITION_WAIT };
  const title = guard('petition.' + type, () => def.title(p.data));
  if (!title) return false;
  G.petitions.push(p);
  G.petRecent = G.petRecent.concat(type).slice(-8);
  G.petSeen[type] = (G.petSeen[type] || 0) + 1;
  log('📨', `청원이 들어왔다: ${title}`, 'petition');
  return true;
}
function spawnPetition() {
  const pool = [];
  for (const id in PETITION_DEFS) {
    const d = PETITION_DEFS[id], w = d.weight;
    if (!(w > 0) || G.petRecent.includes(id) || G.petitions.some(p => p.type === id)) continue;
    if (d.once && G.petSeen[id]) continue;
    if (d.when && !guard('petition.' + id, () => d.when(), false)) continue;
    pool.push([id, w * (G.petSeen[id] ? 1 : 3)]);   // 처음 보는 이야기를 먼저
  }
  let r = Math.random() * pool.reduce((a, x) => a + x[1], 0);
  for (const [id, w] of pool) if ((r -= w) <= 0) return pushPetition(id);
  return false;
}
function followUp(type, sec, data) { G.follow.push({ type, at: G.gt + sec, data: data || null }); }
function choiceBlock(c) {
  if (c.disabled) return '지금은 고를 수 없습니다';
  if (c.cost && !canAfford(c.cost)) return '자원이 모자랍니다';
  if (c.need && !c.need()) return c.why || '지금은 고를 수 없습니다';
  return null;
}
// 답을 내리고 결과 문장을 돌려줍니다
function answerPetition(id, i) {
  const p = G.petitions.find(x => x.id === id);
  if (!p) return null;
  const def = petDef(p), c = def.choices(p.data)[i];
  if (!c || choiceBlock(c)) return null;
  G.petitions = G.petitions.filter(x => x !== p);
  if (c.cost) pay(c.cost);
  const title = def.title(p.data), text = guard('petition.' + p.type, () => c.fn(p.data), '') || '그렇게 하기로 하였다.';
  log(def.icon, `${title}: ${text}`, 'petition');
  G.stats.petitions = (G.stats.petitions || 0) + 1;
  emit('petition', { id: p.type, choice: i });
  markDirty();
  return { icon: def.icon, title, text };
}
function tickPetitions(dt) {
  const quiet = SIM && SIM.long;   // 자리를 비운 동안에는 두 건까지만 쌓이고, 기다려 줍니다
  if (quiet) for (const p of G.petitions) p.expires += dt;
  for (const p of G.petitions.filter(p => G.gt >= p.expires)) {
    G.petitions = G.petitions.filter(x => x !== p);
    const d = petDef(p);
    if (d.expire) guard('petition.' + p.type, () => d.expire(p.data));
  }
  const room = quiet ? 2 : PETITION_MAX;
  const f = G.follow.find(x => G.gt >= x.at);
  if (f && G.petitions.length < room) { G.follow = G.follow.filter(x => x !== f); pushPetition(f.type, f.data); }
  if (G.gt >= G.nextPetition) {
    G.nextPetition = G.gt + rint(110, 220);
    if (G.petitions.length < room) spawnPetition();
  }
}

// ---------- 시간 흐름 ----------
function log(icon, text, kind) {
  text = String(text);
  const t = SIM ? realTimeAfterActive(SIM.start, SIM.el, G.settings.wake, G.settings.sleep) : Date.now();
  const e = { t, icon, text, kind: kind || 'misc' };
  G.log.push(e);
  if (G.log.length > 300) G.log.shift();
  if (onLog && !SIM) onLog(e);
  markDirty();
}
function advance(dt) {
  G.gt += dt;
  const r = rates(), cap = storageCap();
  for (const g of GOODS) {
    const v = G.res[g] + r[g] * dt / 60;
    G.res[g] = Math.max(0, G.res[g] > cap ? Math.min(v, G.res[g]) : Math.min(v, cap));
  }
  G.res.gold += r.gold * dt / 60;
  // 굶주림과 인구 증가
  // 자리를 비운 동안에는 굶어도 떠나지 않고 기다립니다
  if (G.res.food <= 0 && r.food < 0) {
    if (!(SIM && SIM.long)) G.starveAcc += dt; G.growAcc = 0;
    if (G.starveAcc >= STARVE_SECONDS && G.pop > 1) { G.starveAcc = 0; removeOnePerson(); emit('pop', { pop: G.pop }); addMood(-4); log('🥀', '식량이 떨어져 영지민 한 명이 영지를 떠났다.', 'loss'); }
  } else {
    G.starveAcc = 0;
    if (G.pop < popCap() && G.res.food > 10) {
      G.growAcc += dt * (1 + 0.15 * lvl('chapel')) * bonus('grow') * moodMult();
      if (G.growAcc >= GROW_SECONDS + G.pop * 1.6) { G.growAcc = 0; G.pop++; if (G.auto) autoAssign(); emit('pop', { pop: G.pop }); }
    } else G.growAcc = 0;
  }
  // 건설 완료
  for (const q of G.queue.filter(q => G.gt >= q.end)) {
    G.queue = G.queue.filter(x => x !== q);
    G.b[q.k].lvl = q.to; G.stats.built++;
    if (G.auto) autoAssign();
    log(BUILDINGS[q.k].icon, `${BUILDINGS[q.k].name} ${q.to}단계 공사가 끝났다.`, 'build');
    emit('build', { k: q.k, to: q.to });
  }
  // 상단
  for (const c of G.caravans) {
    if (!c.sold && G.gt >= c.arrive) {
      c.sold = true;
      const d = townDef(c.town), s = townState(c.town);
      c.gold = Math.round(c.amt * price(c.town, c.good));
      s.sat[c.good] = Math.min(0.75, s.sat[c.good] + 0.3 * c.amt / caravanCap());
      if (chance(d.risk)) { c.lost = true; c.gold = Math.round(c.gold * 0.4); log('🗡️', `${j(d.name, '으로')} 가던 상단이 도적을 만나 짐을 버리고 달아났다. 절반 넘게 잃었다.`, 'loss'); }
    }
  }
  for (const c of G.caravans.filter(c => G.gt >= c.back)) {
    G.caravans = G.caravans.filter(x => x !== c);
    G.res.gold += c.gold; G.stats.goldEarned += c.gold;
    if (!c.lost) log('⚖️', `상단이 ${townDef(c.town).name}에서 ${RES_INFO[c.good].name} ${fmt(c.amt)}만큼을 팔고 🪙${fmt(c.gold)}을 벌어 돌아왔다.`, 'trade');
    else log('🐴', `상단이 남은 짐을 팔아 🪙${fmt(c.gold)}만 들고 돌아왔다.`, 'loss');
    emit('caravan-back', { gold: c.gold });
    if (c.auto && lvl('market') >= AUTO_TRADE_LVL) { const n = Math.min(caravanCap(), Math.floor(G.res[c.good])); if (n >= caravanCap() * 0.3) sendCaravan(c.town, c.good, n, true); }
  }
  // 시세 변동
  if (G.gt >= G.nextDrift) {
    G.nextDrift = G.gt + 300;
    for (const s of G.towns) for (const g of GOODS) {
      s.f[g] = clamp(s.f[g] * rnd(0.86, 1.16) + (1 - s.f[g]) * 0.1, 0.7, 1.4);
      s.sat[g] *= 0.4;
    }
    // 저잣거리 소문: 가끔 한 도시가 한 가지를 비싸게 찾습니다
    if (lvl('market') > 0 && (!G.hot || G.hot.until <= G.gt)) {
      const t = pick(TOWNS.filter(t => G.rank >= t.rank)), g = pick(GOODS.filter(g => g !== 'iron' || lvl('mine') > 0));
      G.hot = { town: t.id, good: g, until: G.gt + 600 };
      log('📣', `소문이 돈다. ${t.name}에서 ${j(RES_INFO[g].name, '을')} 거의 두 배 값에 찾는다고 한다.`, 'trade');
    }
  }
  // 민심은 천천히 제자리로 돌아갑니다
  G.moodAcc += dt;
  if (G.moodAcc >= 45) {
    G.moodAcc = 0;
    const b = moodBase();
    if (Math.abs(G.mood - b) >= 1) G.mood += G.mood < b ? 1 : -1; else G.mood = b;
  }
  tickPetitions(dt);
  tickMods(dt);
}
// 실제 시각 now까지 밀린 시간을 계산합니다. 반환값: 흐른 깨어 있는 시간(초)
function update(now) {
  if (now <= G.lastReal) { G.lastReal = Math.min(G.lastReal, now); return 0; }
  const { wake, sleep } = G.settings;
  const act = activeMs(G.lastReal, now, wake, sleep) / 1000;
  const start = G.lastReal;
  G.lastReal = now;
  if (act <= 0) return 0;
  const step = act > 3600 ? 20 : 2;
  SIM = act > 5 ? { start, el: 0, long: act > 120 } : null;
  let left = Math.min(act, OFFLINE_MAX);
  // 아주 오래 비웠다면 12시간치만 셉니다. 공사와 상단은 그 안에 모두 끝납니다
  while (left > 1e-9) {
    const dt = Math.min(step, left);
    advance(dt);
    if (SIM) SIM.el += dt;
    left -= dt;
  }
  SIM = null;
  markDirty();
  return act;
}
// 풍경의 밤 (한국 시간 저녁 7시 ~ 아침 6시). 영지가 쉬는 시간과는 따로입니다
const nightNow = () => { const h = kstParts(Date.now()).h; return h >= 19 || h < 6; };
const awakeNow = () => isAwake(Date.now(), G.settings.wake, G.settings.sleep);
// 깨어 있는 시간으로 sec초 뒤의 실제 시각
const realEnd = sec => realTimeAfterActive(Date.now(), sec, G.settings.wake, G.settings.sleep);

// ---------- 저장 ----------
function saveGame() { try { if (G) localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) { /* 저장 불가 환경 */ } }
function loadGame() {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    if (!s) return false;
    const g = JSON.parse(s);
    if (!g || g.v !== SAVE_VERSION) return false;
    G = g; migrate(); initMods(); return true;
  } catch (e) {   // 읽지 못한 저장은 버리지 않고 옆에 남겨 둡니다
    G = null;
    try { const s = localStorage.getItem(SAVE_KEY); if (s) localStorage.setItem(SAVE_KEY + '-broken', s); } catch (e2) { /* 저장 불가 환경 */ }
    return false;
  }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 무시 */ } }
