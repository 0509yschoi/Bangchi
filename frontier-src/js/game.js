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
function newGame(estate, lord) {
  const now = Date.now();
  G = {
    v: SAVE_VERSION, created: now, lastReal: now, gt: 0,
    settings: { wake: DEFAULT_WAKE, sleep: DEFAULT_SLEEP },
    estate, lord, rank: 0,
    res: { food: 120, wood: 90, stone: 50, iron: 0, gold: 20 },
    pop: 6, growAcc: 0, starveAcc: 0,
    b: {
      farm: { lvl: 1, w: 3 }, lumber: { lvl: 1, w: 2 }, quarry: { lvl: 1, w: 1 }, mine: { lvl: 0, w: 0 },
      house: { lvl: 1 }, storage: { lvl: 1 }, market: { lvl: 0 }, smithy: { lvl: 0 }, chapel: { lvl: 0 },
    },
    queue: [], caravans: [],
    towns: TOWNS.map(t => ({ id: t.id, f: { food: 1, wood: 1, stone: 1, iron: 1 }, sat: { food: 0, wood: 0, stone: 0, iron: 0 } })),
    nextDrift: 600, petitions: [], nextPetition: 360, log: [], nid: 1,
    stats: { built: 0, goldEarned: 0, caravans: 0 },
  };
  log('📜', `${G.lord} 기사가 변방의 ${G.estate} 영지를 하사받았다. 영지민 여섯이 그를 맞았다.`, 'story');
}

// ---------- 계산 ----------
const lvl = k => G.b[k].lvl;
const popCap = () => 6 + 4 * lvl('house');
const storageCap = () => Math.round(150 * Math.pow(1.5, lvl('storage')) / 10) * 10;
const slots = k => (BUILDINGS[k].job && lvl(k) > 0 ? 2 + lvl(k) : 0);
const workersUsed = () => BUILD_ORDER.reduce((s, k) => s + (G.b[k].w || 0), 0);
const idlePop = () => G.pop - workersUsed();
const maxLevel = () => RANKS[G.rank].maxLvl;
const queueSlots = () => 1 + (G.rank >= 2 ? 1 : 0) + (G.rank >= 4 ? 1 : 0);
const totalLevels = () => BUILD_ORDER.reduce((s, k) => s + lvl(k), 0);
const prodMult = k => (1 + 0.1 * (lvl(k) - 1)) * (1 + 0.06 * lvl('smithy'));
function goodRate(k) { const b = BUILDINGS[k]; return b.job && lvl(k) > 0 ? (G.b[k].w || 0) * b.rate * prodMult(k) : 0; }
const taxMult = () => 1 + 0.15 * lvl('market') + 0.1 * lvl('chapel');
function rates() {
  const r = { food: 0, wood: 0, stone: 0, iron: 0, gold: 0 };
  for (const k of BUILD_ORDER) { const b = BUILDINGS[k]; if (b.good) r[b.good] += goodRate(k); }
  r.food -= G.pop * FOOD_PER_PERSON;
  r.gold = G.pop * TAX_PER_PERSON * taxMult();
  return r;
}
function buildCost(k, l) {
  const b = BUILDINGS[k].base, m = Math.pow(COST_GROWTH, l), c = {};
  for (const r of RES_KEYS) if (b[r]) c[r] = Math.round(b[r] * m);
  return c;
}
const buildTime = (k, l) => Math.min(MAX_BUILD_SECONDS, Math.round(BUILDINGS[k].time * Math.pow(TIME_GROWTH, l)));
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
  markDirty();
  return true;
}
function setWorkers(k, delta) {
  const b = G.b[k], cur = b.w || 0;
  let n = clamp(cur + delta, 0, slots(k));
  if (n > cur) n = Math.min(n, cur + idlePop());
  b.w = n;
  markDirty();
}
// 영지민이 줄면 놀고 있는 사람부터, 그다음 일꾼이 빠집니다 (농부는 마지막)
function removeOnePerson() {
  G.pop = Math.max(0, G.pop - 1);
  if (idlePop() >= 0) return;
  const order = ['mine', 'quarry', 'lumber', 'farm'];
  for (const k of order) if ((G.b[k].w || 0) > 0) { G.b[k].w--; return; }
}

// ---------- 상단 ----------
const caravanSlots = () => (lvl('market') > 0 ? 1 + Math.floor(lvl('market') / 3) : 0);
const caravanCap = () => 30 + 30 * lvl('market');
const townDef = id => TOWNS.find(t => t.id === id);
const townState = id => G.towns.find(t => t.id === id);
function price(id, good) {
  const d = townDef(id), s = townState(id);
  return BASE_PRICE[good] * d.mult[good] * s.f[good] * (1 - s.sat[good]);
}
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
function sendCaravan(id, good, amt) {
  amt = Math.floor(amt);
  const why = caravanBlock(id, good, amt);
  if (why) return why;
  const d = townDef(id);
  G.res[good] -= amt;
  G.caravans.push({ id: G.nid++, town: id, good, amt, depart: G.gt, arrive: G.gt + d.dist * 60, back: G.gt + d.dist * 120, sold: false, gold: 0, lost: false });
  G.stats.caravans++;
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
  markDirty();
  return true;
}

// ---------- 청원 ----------
const PETITIONS = {
  refugees(d) {
    const room = popCap() - G.pop, cost = d.n * 10;
    return { icon: '🧺', title: '떠돌이 가족',
      text: `전쟁을 피해 떠나온 ${d.n}명이 영지에 정착하기를 청합니다. 식량 🌾${cost}만큼을 나눠 주면 받아들일 수 있습니다.${room <= 0 ? '\n민가에 빈자리가 없습니다. 민가를 더 지어야 받아들일 수 있습니다.' : room < d.n ? `\n민가에 빈자리가 ${room}개뿐이라 ${room}명만 받을 수 있습니다.` : ''}`,
      choices: [
        { label: `받아들인다 (🌾${cost})`, disabled: room <= 0 || G.res.food < cost, fn() {
          const n = Math.min(d.n, room); G.res.food -= cost; G.pop += n;
          log('🧺', `떠돌이 ${n}명이 ${G.estate}에 정착하였다.`, 'pop');
        } },
        { label: '돌려보낸다', fn() {} }] };
  },
  merchant(d) {
    return { icon: '🐴', title: '떠돌이 상인',
      text: `짐말을 끄는 상인이 물물교환을 제안합니다. ${RES_INFO[d.give].name} ${d.g}만큼을 주면 ${RES_INFO[d.get].name} ${d.r}만큼을 주겠다고 합니다.`,
      choices: [
        { label: `교환한다 (${RES_INFO[d.give].icon}${d.g} → ${RES_INFO[d.get].icon}${d.r})`, disabled: G.res[d.give] < d.g, fn() {
          G.res[d.give] -= d.g; G.res[d.get] = Math.min(G.res[d.get] + d.r, d.get === 'gold' ? Infinity : storageCap());
        } },
        { label: '거절한다', fn() {} }] };
  },
  bandits(d) {
    return { icon: '🗡️', title: '도적떼의 통행료',
      text: `숲에 숨어 지내는 도적떼가 금화 🪙${d.gold}을 내지 않으면 창고를 털겠다고 위협합니다.\n답하지 않고 두면 거절한 것으로 여깁니다.`,
      choices: [
        { label: `금화를 내준다 (🪙${d.gold})`, disabled: G.res.gold < d.gold, fn() { G.res.gold -= d.gold; log('🗡️', `도적떼에게 통행료 🪙${d.gold}을 내주었다.`, 'loss'); } },
        { label: '거절한다', fn() { banditRaid(); } }] };
  },
  cart(d) {
    return { icon: '🛒', title: '버려진 수레',
      text: `길가에서 주인 잃은 수레를 발견했습니다. 수레에는 ${j(RES_INFO[d.good].name, '이')} ${d.n}만큼 실려 있습니다.`,
      choices: [
        { label: `영지로 가져온다 (${RES_INFO[d.good].icon}+${d.n})`, fn() { G.res[d.good] = Math.min(G.res[d.good] + d.n, storageCap()); log('🛒', `버려진 수레에서 ${RES_INFO[d.good].name} ${d.n}만큼을 거두었다.`, 'gain'); } },
        { label: `주인을 찾아 돌려준다 (🪙+${Math.round(d.n * 0.4)})`, fn() { G.res.gold += Math.round(d.n * 0.4); log('🛒', '수레를 주인에게 돌려주고 사례금을 받았다.', 'gain'); } }] };
  },
  sickness(d) {
    return { icon: '🤒', title: '열병',
      text: `민가에 열병이 돌고 있습니다. 약초 달인 죽을 끓이려면 식량 🌾${d.food}이 필요합니다. 그냥 두면 영지민을 잃을 수 있습니다.`,
      choices: [
        { label: `죽을 끓인다 (🌾${d.food})`, disabled: G.res.food < d.food, fn() { G.res.food -= d.food; log('🤒', '열병을 무사히 넘겼다.', 'pop'); } },
        { label: '버틴다', fn() { sicknessLoss(); } }] };
  },
};
function banditRaid() {
  if (chance(0.4)) { log('🛡️', '도적떼의 위협은 허세였다. 그들은 아무것도 하지 못하고 물러났다.', 'gain'); return; }
  const lost = {};
  for (const g of ['food', 'wood']) { lost[g] = Math.floor(G.res[g] * 0.25); G.res[g] -= lost[g]; }
  log('🔥', `도적떼가 창고를 털어 갔다. (${resStr(lost)} 잃음)`, 'loss');
}
function sicknessLoss() {
  const n = chance(0.5) ? 2 : 1;
  for (let i = 0; i < n && G.pop > 1; i++) removeOnePerson();
  log('🕯️', `열병으로 영지민 ${n}명을 잃었다.`, 'loss');
}
function spawnPetition() {
  const type = pick(['refugees', 'refugees', 'merchant', 'merchant', 'bandits', 'cart', 'cart', 'sickness']);
  let data;
  if (type === 'refugees') data = { n: rint(2, 4) };
  else if (type === 'merchant') {
    const goods = G.rank >= 1 ? GOODS : ['food', 'wood', 'stone'];
    const give = pick(goods); let get = pick(goods.concat(['gold'])); if (get === give) get = 'gold';
    const g = rint(4, 8) * 10;
    const val = g * BASE_PRICE[give] * rnd(1.1, 1.5);
    data = { give, get, g, r: Math.max(5, Math.round(get === 'gold' ? val : val / BASE_PRICE[get])) };
  } else if (type === 'bandits') data = { gold: Math.max(10, Math.round(G.res.gold * 0.15 / 5) * 5) };
  else if (type === 'cart') data = { good: pick(G.rank >= 1 ? GOODS : ['food', 'wood', 'stone']), n: rint(3, 8) * 10 };
  else data = { food: 30 + 5 * G.pop };
  G.petitions.push({ id: G.nid++, type, data, at: G.gt, expires: G.gt + 2400 });
  log('📨', `청원이 들어왔다: ${PETITIONS[type](data).title}`, 'petition');
}
function answerPetition(id, i) {
  const p = G.petitions.find(x => x.id === id);
  if (!p) return;
  const c = PETITIONS[p.type](p.data).choices[i];
  if (!c || c.disabled) return;
  G.petitions = G.petitions.filter(x => x !== p);
  c.fn();
  markDirty();
}

// ---------- 시간 흐름 ----------
function log(icon, text, kind) {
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
  if (G.res.food <= 0 && r.food < 0) {
    G.starveAcc += dt; G.growAcc = 0;
    if (G.starveAcc >= STARVE_SECONDS && G.pop > 1) { G.starveAcc = 0; removeOnePerson(); log('🥀', '식량이 떨어져 영지민 한 명이 영지를 떠났다.', 'loss'); }
  } else {
    G.starveAcc = 0;
    if (G.pop < popCap() && G.res.food > 10) {
      G.growAcc += dt * (1 + 0.25 * lvl('chapel'));
      if (G.growAcc >= GROW_SECONDS) { G.growAcc = 0; G.pop++; log('👶', `영지민이 한 명 늘었다. (${G.pop}명)`, 'pop'); }
    } else G.growAcc = 0;
  }
  // 건설 완료
  for (const q of G.queue.filter(q => G.gt >= q.end)) {
    G.queue = G.queue.filter(x => x !== q);
    G.b[q.k].lvl = q.to; G.stats.built++;
    log(BUILDINGS[q.k].icon, `${BUILDINGS[q.k].name} ${q.to}단계 공사가 끝났다.`, 'build');
  }
  // 상단
  for (const c of G.caravans) {
    if (!c.sold && G.gt >= c.arrive) {
      c.sold = true;
      const d = townDef(c.town), s = townState(c.town);
      if (chance(d.risk)) { c.lost = true; log('🗡️', `${j(d.name, '으로')} 가던 상단이 도적을 만나 짐을 모두 잃었다.`, 'loss'); }
      else { c.gold = Math.round(c.amt * price(c.town, c.good)); s.sat[c.good] = Math.min(0.5, s.sat[c.good] + c.amt / 600); }
    }
  }
  for (const c of G.caravans.filter(c => G.gt >= c.back)) {
    G.caravans = G.caravans.filter(x => x !== c);
    if (!c.lost) {
      G.res.gold += c.gold; G.stats.goldEarned += c.gold;
      log('⚖️', `상단이 ${townDef(c.town).name}에서 ${RES_INFO[c.good].name} ${c.amt}만큼을 팔고 🪙${c.gold}을 벌어 돌아왔다.`, 'trade');
    } else log('🐴', '빈 수레만 끌고 상단의 생존자들이 돌아왔다.', 'loss');
  }
  // 시세 변동
  if (G.gt >= G.nextDrift) {
    G.nextDrift = G.gt + 600;
    for (const s of G.towns) for (const g of GOODS) {
      s.f[g] = clamp(s.f[g] * rnd(0.86, 1.16) + (1 - s.f[g]) * 0.1, 0.7, 1.4);
      s.sat[g] *= 0.5;
    }
  }
  // 청원
  for (const p of G.petitions.filter(p => G.gt >= p.expires)) {
    G.petitions = G.petitions.filter(x => x !== p);
    if (p.type === 'bandits') { log('🗡️', '도적떼의 요구에 답하지 않았다.', 'loss'); banditRaid(); }
    else if (p.type === 'sickness') sicknessLoss();
  }
  if (G.gt >= G.nextPetition) {
    G.nextPetition = G.gt + rint(900, 2100);
    if (G.petitions.length < 3) spawnPetition();
  }
}
// 실제 시각 now까지 밀린 시간을 계산합니다. 반환값: 흐른 깨어 있는 시간(초)
function update(now) {
  if (now <= G.lastReal) { G.lastReal = Math.min(G.lastReal, now); return 0; }
  const { wake, sleep } = G.settings;
  const act = activeMs(G.lastReal, now, wake, sleep) / 1000;
  const start = G.lastReal;
  G.lastReal = now;
  if (act <= 0) return 0;
  const step = act > 3600 ? 10 : 2;
  SIM = act > 5 ? { start, el: 0 } : null;
  let left = act;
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
    G = g; return true;
  } catch (e) { return false; }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 무시 */ } }
