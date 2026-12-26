'use strict';
// =====================================================
//  왕관 없는 땅 - 게임 로직 (상태, 경제, 전투, 외교, AI)
// =====================================================

let G = null;          // 전체 게임 상태 (JSON으로 저장 가능)
let onLog = null;      // UI가 연결하는 알림 훅
let DIRTY = true;      // 화면 다시 그리기 필요 여부
function markDirty() { DIRTY = true; }

// ---------- 유틸 ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const chance = p => Math.random() < p;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
  return a;
}
function weightedPick(opts) {
  let tot = 0; for (const o of opts) tot += Math.max(0, o[1]);
  let r = Math.random() * tot;
  for (const o of opts) { r -= Math.max(0, o[1]); if (r <= 0) return o[0]; }
  return opts[opts.length - 1][0];
}
// 한국어 조사: j('발렌 가문','이') -> '발렌 가문이'
function j(word, type) {
  const s = String(word); const c = s.charCodeAt(s.length - 1);
  const forms = { '이': ['이', '가'], '을': ['을', '를'], '은': ['은', '는'], '과': ['과', '와'], '으로': ['으로', '로'] }[type];
  if (c < 0xAC00 || c > 0xD7A3) return s + forms[0] + '(' + forms[1] + ')';
  const jong = (c - 0xAC00) % 28;
  if (type === '으로') return s + (jong === 0 || jong === 8 ? '로' : '으로');
  return s + (jong ? forms[0] : forms[1]);
}
// '발렌 가문' -> '발렌 가문이다', '에드릭' -> '에드릭이다'
function ida(word, past) {
  const s = String(word); const c = s.charCodeAt(s.length - 1);
  const jong = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 1;
  return s + (past ? (jong ? '이었다' : '였다') : (jong ? '이다' : '다'));
}

// ---------- 조회 도우미 ----------
const T = id => G.tribes[id];
const player = () => G.tribes[G.playerId];
const relKey = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
const getRel = (a, b) => G.rel[relKey(a, b)] || 0;
function addRel(a, b, d) { if (a === b || a < 0 || b < 0) return; const k = relKey(a, b); G.rel[k] = clamp((G.rel[k] || 0) + d, -100, 100); }
const atWar = (a, b) => a >= 0 && b >= 0 && a !== b && !!G.wars[relKey(a, b)];
const enemiesOf = id => G.tribes.filter(t => t.alive && t.id !== id && atWar(id, t.id)).map(t => t.id);
const getAlliance = id => G.alliances.find(a => a.id === id) || null;
function allianceOf(tid) { const t = G.tribes[tid]; return t && t.allianceId != null ? getAlliance(t.allianceId) : null; }
function sameAlliance(a, b) { if (a < 0 || b < 0) return false; const x = T(a).allianceId; return x != null && x === T(b).allianceId; }
const tribeVillages = id => G.villages.filter(v => v.owner === id);
const tribeLabel = t => `${t.emoji}\uFE0E ${t.name}`;
function pers(t) {
  const p = { aggr: 0, diplo: 0, eco: 0, expand: 0, betray: 0, loyal: 0, raid: 0 };
  for (const k of t.leader.traits) { const tr = TRAITS[k]; for (const f in p) if (tr[f]) p[f] += tr[f]; }
  return p;
}
const leaderName = l => l.name + (l.regnal > 1 ? ' ' + l.regnal + '세' : '');
const leaderTitle = t => TRAITS[t.leader.traits[0]].adj + ' ' + leaderName(t.leader);
function dateStr(day) {
  const y = Math.floor(day / YEAR_DAYS) + 1; const s = Math.floor((day % YEAR_DAYS) / SEASON_DAYS);
  return `${y}년 ${SEASONS[s]}`;
}
function relLabel(r) {
  if (r <= -50) return { name: '원수', cls: 'bad' };
  if (r <= -15) return { name: '적대', cls: 'bad' };
  if (r < 15) return { name: '중립', cls: '' };
  if (r < 50) return { name: '우호', cls: 'good' };
  return { name: '친밀', cls: 'good' };
}

function log(icon, text, kind, imp, tribes) {
  const e = { day: G.day, icon, text, kind: kind || 'world', imp: imp || 1, mine: (tribes || []).includes(G.playerId) };
  G.log.push(e);
  if (G.log.length > 400) G.log.shift();
  if (onLog) onLog(e);
  markDirty();
}

// ---------- 영주 ----------
function makeLeader(names, parent) {
  const traits = [];
  if (parent && chance(0.6)) traits.push(pick(parent.traits));
  const n = chance(0.4) ? 3 : 2;
  let guard = 0;
  while (traits.length < n && guard++ < 200) {
    const k = pick(TRAIT_KEYS);
    if (traits.includes(k)) continue;
    if (traits.some(x => TRAITS[x].opp === k)) continue;
    traits.push(k);
  }
  const name = pick(LEADER_NAMES);
  names[name] = (names[name] || 0) + 1;
  return { name, regnal: names[name], age: parent ? rint(17, 32) : rint(22, 44), traits, since: G ? G.day : 0 };
}
function compat(ta, tb) {
  let s = 0;
  for (const k of ta.leader.traits) {
    if (tb.leader.traits.includes(k)) s += 8;
    if (TRAITS[k].opp && tb.leader.traits.includes(TRAITS[k].opp)) s -= 8;
  }
  return s;
}

// ---------- 지도 생성 ----------
function genPoints(n) {
  let md = 122;
  for (let attempt = 0; attempt < 60; attempt++) {
    const pts = []; let tries = 0;
    while (pts.length < n && tries < 5000) {
      tries++;
      const p = { x: rnd(80, MAP_W - 80), y: rnd(65, MAP_H - 70) };
      if (pts.every(q => dist(p, q) > md)) pts.push(p);
    }
    if (pts.length === n) return pts;
    if (attempt % 3 === 2) md -= 4;
  }
  throw new Error('map generation failed');
}
function farthestPick(pts, k) {
  const chosen = [Math.floor(Math.random() * pts.length)];
  while (chosen.length < k) {
    let best = -1, bd = -1;
    pts.forEach((p, i) => {
      if (chosen.includes(i)) return;
      const d = Math.min(...chosen.map(c => dist(p, pts[c])));
      if (d > bd) { bd = d; best = i; }
    });
    chosen.push(best);
  }
  return chosen;
}
function genVillageNames(n) {
  const used = new Set(), usedPre = new Set(), out = [];
  let guard = 0;
  while (out.length < n && guard++ < 5000) {
    const pre = pick(VILLAGE_PREFIX);
    if (usedPre.has(pre) && guard < 2000) continue;
    const nm = pre + ' ' + pick(VILLAGE_SUFFIX);
    if (used.has(nm)) continue;
    used.add(nm); usedPre.add(pre); out.push(nm);
  }
  return out;
}
function genRoads(pts) {
  const set = new Set(), roads = [];
  pts.forEach((p, i) => {
    const near = pts.map((q, k) => [k, dist(p, q)]).filter(x => x[0] !== i).sort((a, b) => a[1] - b[1]).slice(0, 2);
    for (const [k] of near) { const key = relKey(i, k); if (!set.has(key)) { set.add(key); roads.push([i, k]); } }
  });
  return roads;
}
function genLakes(pts) {
  const lakes = []; let tries = 0;
  while (lakes.length < 3 && tries++ < 500) {
    const l = { x: rint(80, MAP_W - 80), y: rint(80, MAP_H - 80), rx: rint(40, 70), ry: rint(25, 42) };
    if (pts.some(p => Math.hypot((p.x - l.x) / (l.rx + 45), (p.y - l.y) / (l.ry + 45)) < 1)) continue;
    if (lakes.some(o => dist(o, l) < 180)) continue;
    lakes.push(l);
  }
  return lakes;
}
function genDeco(pts, lakes) {
  const deco = [], icons = ['tree', 'tree', 'tree', 'pine', 'pine', 'pine', 'mount', 'mount', 'hill', 'grass', 'grass'];
  let tries = 0;
  while (deco.length < 70 && tries++ < 4000) {
    const p = { x: rnd(20, MAP_W - 20), y: rnd(20, MAP_H - 20) };
    if (pts.some(q => dist(p, q) < 52)) continue;
    if (deco.some(q => dist(p, q) < 30)) continue;
    if (lakes.some(l => Math.hypot((p.x - l.x) / (l.rx + 10), (p.y - l.y) / (l.ry + 10)) < 1)) continue;
    deco.push({ x: Math.round(p.x), y: Math.round(p.y), i: pick(icons), s: rint(16, 26) });
  }
  return deco;
}

// ---------- 새 게임 ----------
const DIFFS = {
  easy:   { name: '쉬움', desc: '다른 가문이 약하고 늦게 공격합니다. 우리 생산량 +20%', grace: 130, prod: 0.2, atk: 0.08, foe: -0.12, hold: 80 },
  normal: { name: '보통', desc: '적당히 긴장되는 기본 난이도입니다.', grace: 90, prod: 0.08, atk: 0, foe: 0.1, hold: 60 },
  hard:   { name: '어려움', desc: '다른 가문이 강하고 일찍 공격합니다. 받는 명성 +50%', grace: 50, prod: 0, atk: 0, foe: 0.3, hold: 45 },
};
const diff = () => DIFFS[G.diff] || DIFFS.normal;
function newGame(setup) {
  G = {
    version: SAVE_VERSION, time: 0, day: 0, speed: 1,
    tribes: [], villages: [], armies: [], alliances: [], rel: {}, wars: {}, log: [],
    nid: 1, events: [], over: null, playerId: 0, nextFlavor: rint(14, 20), cooldowns: {},
    diff: setup.diff || 'normal', house: setup.mascot,
    stats: { won: 0, lost: 0, conquered: 0 }, roads: [], deco: [], lakes: [],
  };
  const pts = genPoints(NUM_VILLAGES);
  const others = shuffle(TRIBE_TEMPLATES.filter((_, i) => i !== setup.mascot)).slice(0, NUM_TRIBES - 1);
  const temps = [TRIBE_TEMPLATES[setup.mascot], ...others];
  temps.forEach((tp, i) => {
    const t = { id: i, name: tp.name + ' 가문', emoji: tp.sigil, color: tp.color, isPlayer: i === 0,
      res: { wood: 150, stone: 150, food: 150 }, alive: true, allianceId: null, names: {}, leader: null };
    G.tribes.push(t);
    if (i === 0) { t.leader = Object.assign({}, setup.leader, { since: 0, regnal: 1 }); t.names[t.leader.name] = 1; }
    else t.leader = makeLeader(t.names);
  });
  const names = genVillageNames(pts.length);
  const starts = farthestPick(pts, NUM_TRIBES);
  pts.forEach((p, i) => {
    const near = Math.min(...starts.map(s => dist(p, pts[s])));
    G.villages.push({
      id: i, name: names[i], x: Math.round(p.x), y: Math.round(p.y), owner: -1, capital: false,
      b: { lumber: rint(1, 2), quarry: rint(1, 2), farm: rint(1, 2), barracks: 1, wall: near > 300 ? 1 : 0 },
      units: { spear: rint(2, 4) + Math.floor(near / 110), archer: near > 220 ? rint(0, 3) : 0, cav: 0 },
    });
  });
  starts.forEach((vi, ti) => {
    const v = G.villages[vi];
    v.owner = ti; v.capital = true;
    v.b = { lumber: 1, quarry: 1, farm: 1, barracks: 1, wall: 0 };
    v.units = { spear: 10, archer: 0, cav: 0 };
  });
  G.roads = genRoads(pts); G.lakes = genLakes(pts); G.deco = genDeco(pts, G.lakes);
  for (let a = 0; a < NUM_TRIBES; a++) for (let b = a + 1; b < NUM_TRIBES; b++)
    G.rel[relKey(a, b)] = clamp(rint(-10, 15) + compat(G.tribes[a], G.tribes[b]), -60, 60);

  const p = player();
  log('📜', `왕이 사라진 지 100년, 일곱 가문이 이 땅을 나누어 다스리고 있었다. 우리 ${tribeLabel(p)}의 영주는 ${ida(leaderTitle(p), true)}.`, 'story', 1, [0]);
  for (const t of G.tribes) if (!t.isPlayer)
    log(t.emoji, `${t.name}의 영주는 ${leaderTitle(t)}, ${t.leader.age}세였다.`, 'story', 1, []);
  applyDefaults(G);
  emit('newGame', { setup });
  queueEvent('intro', {});
  markDirty();
}

// ---------- 경제 ----------
const prodRate = l => (l > 0 ? 5 + 3 * l : 0);
const UPKEEP = 0.2;   // 병사 한 명이 하루에 먹는 식량
const villageCap = v => Math.round((15 + 15 * v.b.barracks) * (v.owner >= 0 ? mult('cap', v.owner, { v }) : 1));
const sumUnits = u => (u.spear || 0) + (u.archer || 0) + (u.cav || 0);
function addUnits(a, b) { for (const k of UNIT_KEYS) a[k] = (a[k] || 0) + (b[k] || 0); }
function troopCount(id) {
  let n = 0;
  for (const v of G.villages) if (v.owner === id) n += sumUnits(v.units);
  for (const a of G.armies) if (a.owner === id) n += sumUnits(a.units);
  return n;
}
function tribeProd(t) {
  const p = { wood: 0, stone: 0, food: 0 };
  for (const v of G.villages) if (v.owner === t.id) {
    p.wood += prodRate(v.b.lumber); p.stone += prodRate(v.b.quarry); p.food += prodRate(v.b.farm);
  }
  const m = 1 + 0.08 * pers(t).eco;
  const all = mod('prod', t.id) + (t.isPlayer ? diff().prod : diff().foe);
  for (const r of RES) p[r] *= Math.max(0.2, m + all + mod('prod.' + r, t.id));
  p.food = Math.max(p.food * 0.25, p.food - UPKEEP * troopCount(t.id));   // 군대가 커지면 군량도 늘어납니다
  return p;
}
function buildCost(k, lvl, tid = -1) {
  const b = BUILDINGS[k].base, m = Math.pow(1.7, lvl) * (tid >= 0 ? mult('build.cost', tid, { k }) : 1);
  return { wood: Math.round(b.wood * m), stone: Math.round(b.stone * m), food: Math.round(b.food * m) };
}
function unitCost(k, tid) {
  const c = UNITS[k].cost, m = mult('train.cost', tid, { k }), o = {};
  for (const r of RES) o[r] = Math.round(c[r] * m);
  return o;
}
const canAfford = (res, cost, n = 1) => RES.every(r => res[r] >= (cost[r] || 0) * n);
function pay(res, cost, n = 1) { for (const r of RES) res[r] -= (cost[r] || 0) * n; }
function upgradeBuilding(tid, vid, k) {
  const t = T(tid), v = G.villages[vid];
  if (v.owner !== tid) return '우리 영지가 아닙니다.';
  if (v.b[k] >= MAX_LEVEL) return '이미 최고 단계입니다.';
  const c = buildCost(k, v.b[k], tid);
  if (!canAfford(t.res, c)) return '자원이 부족합니다.';
  pay(t.res, c); v.b[k]++; markDirty();
  if (t.isPlayer) emit('built', { v, k, lvl: v.b[k] });
  return true;
}
function maxTrainable(t, v, k) {
  if (v.b.barracks < UNITS[k].req) return 0;
  let n = villageCap(v) - sumUnits(v.units);
  const c = unitCost(k, t.id);
  for (const r of RES) if (c[r]) n = Math.min(n, Math.floor(t.res[r] / c[r]));
  return Math.max(0, n);
}
function trainUnits(tid, vid, k, n) {
  const t = T(tid), v = G.villages[vid];
  n = Math.min(n, maxTrainable(t, v, k));
  if (n <= 0) return 0;
  pay(t.res, unitCost(k, tid), n); v.units[k] += n; markDirty();
  if (t.isPlayer) emit('trained', { v, k, n });
  return n;
}

// ---------- 전투 ----------
function armyPower(units, vs, stat) {
  const vt = sumUnits(vs); let p = 0;
  for (const k of UNIT_KEYS) {
    const n = units[k] || 0; if (!n) continue;
    let m = 1;
    if (vt > 0) {
      m = 0;
      for (const o of UNIT_KEYS) {
        const s = (vs[o] || 0) / vt;
        m += s * (UNITS[k].beats === o ? 1.5 : UNITS[o].beats === k ? 0.7 : 1);
      }
    }
    p += n * UNITS[k][stat] * m;
  }
  return p;
}
const defensePower = (units, vsUnits, wall) => armyPower(units, vsUnits, 'def') * (1 + 0.12 * wall) + 6 + 8 * wall;
// 전투 전부터 정해진 힘. attId, defId는 가문 번호(-1은 주인 없는 땅), a는 군대, v는 영지
function baseMul(attId, defId, v, a) {
  const f = (id, k) => (id < 0 ? 1 : mult(k, id, { v, a, foe: id === attId ? defId : attId }) + (T(id).isPlayer ? diff().atk : diff().foe * 0.6));
  return { att: f(attId, 'atk'), def: f(defId, 'def') };
}
// mul: { att, def } 곱해지는 힘 (가신, 칙령, 전술)
function battle(att, def, wall, mul) {
  const A = armyPower(att, def, 'atk') * (mul ? mul.att : 1), D = defensePower(def, att, wall) * (mul ? mul.def : 1);
  const r = { A, D, attWin: A > D, attSurv: {}, defSurv: {}, attLost: {}, defLost: {} };
  if (r.attWin) {
    const loss = Math.pow(D / A, 1.5);
    for (const k of UNIT_KEYS) {
      r.attSurv[k] = Math.round((att[k] || 0) * (1 - loss)); r.attLost[k] = (att[k] || 0) - r.attSurv[k];
      r.defSurv[k] = 0; r.defLost[k] = def[k] || 0;
    }
  } else {
    const loss = A <= 0 ? 0 : Math.pow(A / D, 1.5);
    for (const k of UNIT_KEYS) {
      r.defSurv[k] = Math.round((def[k] || 0) * (1 - loss)); r.defLost[k] = (def[k] || 0) - r.defSurv[k];
      r.attSurv[k] = 0; r.attLost[k] = att[k] || 0;
    }
  }
  return r;
}
const unitsStr = u => UNIT_KEYS.filter(k => u[k]).map(k => UNITS[k].icon + u[k]).join(' ') || '없음';
const resStr = r => RES.filter(k => r[k] >= 1).map(k => RES_INFO[k].icon + Math.floor(r[k])).join(' ') || '없음';

// ---------- 군대 이동 ----------
function armySpeed(u) { let s = Infinity; for (const k of UNIT_KEYS) if (u[k] > 0) s = Math.min(s, UNITS[k].speed); return s === Infinity ? 1 : s; }
const travelDays = (a, b, u, tid = -1) => Math.max(1.2, dist(a, b) / (45 * armySpeed(u) * (tid >= 0 ? mult('speed', tid) : 1)));
function makeArmy(owner, fromId, toId, units, type, loot) {
  const from = G.villages[fromId], to = G.villages[toId];
  const a = { id: G.nid++, owner, from: fromId, to: toId, origin: fromId, units, type, loot: loot || null,
    depart: G.time, arrive: G.time + travelDays(from, to, units, owner) };
  G.armies.push(a);
  return a;
}
function sendArmy(ownerId, fromId, toId, units, type, extra) {
  const from = G.villages[fromId], to = G.villages[toId];
  if (from.owner !== ownerId || fromId === toId) return null;
  const u = {}; let total = 0;
  for (const k of UNIT_KEYS) { u[k] = clamp(Math.floor(units[k] || 0), 0, from.units[k]); total += u[k]; }
  if (!total) return null;
  for (const k of UNIT_KEYS) from.units[k] -= u[k];
  const a = Object.assign(makeArmy(ownerId, fromId, toId, u, type), extra || {});
  emit('armySent', { a });
  if (to.owner === G.playerId && ownerId !== G.playerId && type !== 'move') {
    log('🚨', `${tribeLabel(T(ownerId))}의 군대가 우리 영지 ${j(to.name, '을')} 공격하러 출발했다. (약 ${Math.ceil(a.arrive - G.time)}일 뒤 도착, 병력 ${sumUnits(u)})`, 'war', 2, [G.playerId]);
  }
  markDirty();
  return a;
}
function nearestOwnVillage(tid, pos) {
  let best = null, bd = Infinity;
  for (const v of G.villages) if (v.owner === tid) { const d = dist(v, pos); if (d < bd) { bd = d; best = v; } }
  return best;
}
function sendHome(a, units, loot, fromV) {
  const origin = G.villages[a.origin];
  const home = origin.owner === a.owner ? origin : nearestOwnVillage(a.owner, fromV);
  if (!home || sumUnits(units) === 0) return;
  const b = makeArmy(a.owner, fromV.id, home.id, units, 'return', loot);
  b.origin = home.id;
  if (a.officer != null) b.officer = a.officer;
}
function processArrivals() {
  if (!G.armies.length) return;
  const arrived = G.armies.filter(a => a.arrive <= G.time);
  if (!arrived.length) return;
  G.armies = G.armies.filter(a => a.arrive > G.time);
  arrived.sort((a, b) => a.arrive - b.arrive).forEach(resolveArmy);
  markDirty();
}
function resolveArmy(a) {
  const t = T(a.owner), v = G.villages[a.to];
  if (!t.alive) return;
  if (a.type === 'return' || a.type === 'move') {
    if (v.owner === a.owner) {
      addUnits(v.units, a.units);
      if (a.loot) for (const r of RES) t.res[r] += a.loot[r] || 0;
      emit('armyHome', { a, v });
    } else {
      const home = nearestOwnVillage(a.owner, v);
      if (home) { const b = makeArmy(a.owner, v.id, home.id, a.units, 'return', a.loot); if (a.officer != null) b.officer = a.officer; }
    }
    return;
  }
  if (v.owner === a.owner) { addUnits(v.units, a.units); emit('armyHome', { a, v }); return; }
  if (v.owner >= 0 && (!atWar(a.owner, v.owner) || sameAlliance(a.owner, v.owner))) {
    if (t.isPlayer) log('🕊️', `${v.name}에 도착했지만 전쟁 중이 아니어서 군대가 되돌아갔다.`, 'war', 1, [t.id]);
    sendHome(a, a.units, null, v);
    return;
  }
  // 우리 가문이 낀 전투는 전투 장면이 열릴 때까지 기다립니다 (화면이 없으면 바로 계산)
  if ((t.isPlayer || v.owner === G.playerId) && G.battleHook) { G.battles.push(a); markDirty(); return; }
  doBattle(a, v);
}
// 기다리던 전투를 끝냅니다. tac = { att, def } 는 전투 장면에서 얻은 곱
function finishBattle(a, tac) {
  G.battles = G.battles.filter(x => x !== a);
  return doBattle(a, G.villages[a.to], tac);
}
function doBattle(a, v, tac) {
  const att = T(a.owner), defT = v.owner >= 0 ? T(v.owner) : null;
  const mul = baseMul(a.owner, v.owner, v, a);
  if (tac) { mul.att *= tac.att || 1; mul.def *= tac.def || 1; }
  const before = { ...v.units }, prevOwner = v.owner, wallWas = v.b.wall;
  const r = battle(a.units, v.units, v.b.wall, mul);
  const pid = G.playerId, tribes = [att.id].concat(defT ? [defT.id] : []);
  const attP = att.isPlayer, defP = defT && defT.isPlayer;
  const w = defT ? G.wars[relKey(att.id, defT.id)] : null;
  if (attP) r.attWin ? G.stats.won++ : G.stats.lost++;
  if (defP) r.attWin ? G.stats.lost++ : G.stats.won++;
  const done = extra => {
    const res = Object.assign({ a, v, r, attId: att.id, defId: prevOwner, mine: attP || defP, win: attP ? r.attWin : defP ? !r.attWin : false, before, wall: wallWas, conquered: false, loot: null }, extra);
    if (attP || defP) emit('battle', res);
    return res;
  };

  if (!r.attWin) {
    v.units = r.defSurv;
    if (w) w.sc[defT.id] = (w.sc[defT.id] || 0) + 1;
    if (attP) log('💥', `${j(v.name, '을')} 공격했지만 우리 군이 전멸했다. (적 손실 ${unitsStr(r.defLost)})`, 'battle', 2, tribes);
    else if (defP) log('🛡️', `${v.name}에서 ${tribeLabel(att)}의 공격을 막아 냈다. (아군 손실 ${unitsStr(r.defLost)})`, 'battle', 2, tribes);
    return done();
  }
  v.units = { spear: 0, archer: 0, cav: 0 };
  const surv = sumUnits(r.attSurv);
  if (a.type === 'conquer' && surv > 0) {
    const old = v.owner, wasCapital = v.capital;
    v.owner = att.id; v.units = r.attSurv; v.capital = false;
    for (const k of BUILD_ORDER) v.b[k] = Math.max(k === 'wall' ? 0 : 1, v.b[k] - 1);
    if (attP) G.stats.conquered++;
    if (defT) {
      addRel(att.id, defT.id, -20);
      if (w) w.sc[att.id] = (w.sc[att.id] || 0) + 3;
      if (attP) log('🚩', `${defT.name}의 ${j(v.name, '을')} 점령했다. (아군 손실 ${unitsStr(r.attLost)})`, 'battle', 2, tribes);
      else if (defP) log('😭', `${j(v.name, '을')} ${tribeLabel(att)}에 빼앗겼다.`, 'battle', 3, tribes);
      else log('⚔️', `${j(tribeLabel(att), '이')} ${defT.name}의 ${j(v.name, '을')} 점령했다.`, 'war', 2, tribes);
      if (wasCapital) { const nv = tribeVillages(old)[0]; if (nv) nv.capital = true; }
      checkElimination(defT);
    } else {
      if (attP) log('🚩', `빈 땅 ${j(v.name, '을')} 점령했다. (아군 손실 ${unitsStr(r.attLost)})`, 'battle', 2, tribes);
      else log('🚩', `${j(tribeLabel(att), '이')} 빈 땅 ${j(v.name, '을')} 점령했다.`, 'war', 1, tribes);
    }
    if (v.id === G.throne) throneTaken(att);
    return done({ conquered: true });
  }
  // 약탈
  let carry = 0; for (const k of UNIT_KEYS) carry += (r.attSurv[k] || 0) * UNITS[k].carry;
  const loot = { wood: 0, stone: 0, food: 0 };
  const avail = {};
  if (defT) for (const k of RES) avail[k] = Math.max(0, defT.res[k] * 0.25);
  else for (const k of RES) avail[k] = 40 + G.day * 0.4;
  if (attP) for (const k of RES) avail[k] *= mult('loot', att.id);
  const totAvail = RES.reduce((s, k) => s + avail[k], 0);
  const f = totAvail > 0 ? Math.min(1, carry / totAvail) : 0;
  for (const k of RES) { loot[k] = Math.floor(avail[k] * f); if (defT) defT.res[k] = Math.max(0, defT.res[k] - loot[k]); }
  if (chance(0.5)) v.b.wall = Math.max(0, v.b.wall - 1);
  sendHome(a, r.attSurv, loot, v);
  if (defT) { addRel(att.id, defT.id, -8); if (w) w.sc[att.id] = (w.sc[att.id] || 0) + 1; }
  if (attP) log('💰', `${j(v.name, '을')} 약탈했다. 전리품 ${resStr(loot)} (아군 손실 ${unitsStr(r.attLost)})`, 'battle', 2, tribes);
  else if (defP) log('😣', `${j(tribeLabel(att), '이')} ${j(v.name, '을')} 약탈했다. 빼앗긴 자원 ${resStr(loot)}`, 'battle', 2, tribes);
  return done({ loot });
}
function checkElimination(t) {
  if (!t.alive || tribeVillages(t.id).length > 0) return;
  t.alive = false;
  if (t.allianceId != null) leaveAlliance(t.id, 'gone', true);
  for (const o of G.tribes) delete G.wars[relKey(t.id, o.id)];
  G.events = G.events.filter(e => !Object.values(e.data || {}).includes(t.id) || t.isPlayer);
  log('💀', `${j(tribeLabel(t), '이')} 영지를 모두 잃고 멸망했다. 마지막 영주는 ${ida(leaderTitle(t), true)}.`, 'war', 3, [t.id]);
}

// ---------- 세력 ----------
function unitStrength(u) { let s = 0; for (const k of UNIT_KEYS) s += (u[k] || 0) * (UNITS[k].atk + UNITS[k].def) / 2; return s; }
function tribeStrength(id) {
  let s = 0;
  for (const v of G.villages) if (v.owner === id) s += unitStrength(v.units) + 25 + v.b.wall * 8;
  for (const a of G.armies) if (a.owner === id) s += unitStrength(a.units);
  return s;
}
function blocStrength(id) {
  const al = allianceOf(id);
  if (!al) return tribeStrength(id);
  return al.members.reduce((s, m) => s + tribeStrength(m), 0);
}
function minVillageDist(a, b) {
  let m = Infinity;
  const va = tribeVillages(a), vb = tribeVillages(b);
  for (const x of va) for (const y of vb) { const d = dist(x, y); if (d < m) m = d; }
  return m;
}
const isNeighbor = (a, b) => minVillageDist(a, b) < 300;
function avgRelMembers(tid, al) {
  const ms = al.members.filter(m => m !== tid);
  if (!ms.length) return 0;
  return ms.reduce((s, m) => s + getRel(tid, m), 0) / ms.length;
}

// ---------- 전쟁과 평화 ----------
const WAR_REASON = { grudge: '오랜 원한 때문에', land: '영지를 넓히려고', greed: '자원을 빼앗으려고', ally: '동맹 가문을 도우려고',
  betray: '동맹을 배신하고', crown: '우리의 대관식을 막으려고', tribute: '공물을 거절당하자', leader: '맹주를 따라', player: '' };
function declareWar(a, b, reason, depth = 0) {
  if (a === b || atWar(a, b) || !T(a).alive || !T(b).alive) return false;
  const ta = T(a), tb = T(b);
  if (sameAlliance(a, b)) leaveAlliance(a, 'betray');
  G.wars[relKey(a, b)] = { start: G.day, by: a, sc: { [a]: 0, [b]: 0 } };
  addRel(a, b, -30);
  const why = WAR_REASON[reason] || '';
  log(reason === 'betray' ? '🗡️' : '⚔️', `${j(tribeLabel(ta), '이')} ${why ? why + ' ' : ''}${tribeLabel(tb)}에 선전포고했다.`,
    'war', depth === 0 || reason === 'betray' ? 2 : 1, [a, b]);
  if (tb.isPlayer) queueEvent('warDeclared', { from: a, reason });
  if (depth < 2) {
    const alB = allianceOf(b);
    if (alB) for (const m of alB.members.slice()) if (m !== b && m !== a) callToArms(m, b, a, depth);
    const alA = allianceOf(a);
    if (alA && alA.leader === a && reason !== 'ally' && reason !== 'leader') {
      for (const m of alA.members.slice()) {
        if (m === a || m === b || atWar(m, b) || sameAlliance(m, b)) continue;
        if (T(m).isPlayer) queueEvent('callToArms', { ally: a, enemy: b });
        else if (getRel(m, a) > 25 && chance(0.6)) declareWar(m, b, 'leader', depth + 1);
      }
    }
  }
  markDirty();
  return true;
}
function callToArms(m, ally, enemy, depth) {
  if (!T(m).alive || atWar(m, enemy) || sameAlliance(m, enemy)) return;
  if (T(m).isPlayer) { queueEvent('callToArms', { ally, enemy }); return; }
  const p = pers(T(m));
  const c = 0.55 + 0.15 * p.loyal + getRel(m, ally) / 250 - (p.aggr < 0 ? 0.1 : 0);
  if (chance(c)) declareWar(m, enemy, 'ally', depth + 1);
  else {
    addRel(m, ally, -20);
    log('🙈', `${j(tribeLabel(T(m)), '이')} 동맹 ${tribeLabel(T(ally))}의 지원군 요청을 거절했다.`, 'alliance', 1, [m, ally]);
  }
}
function makePeace(a, b, silent) {
  const k = relKey(a, b);
  if (!G.wars[k]) return;
  delete G.wars[k];
  addRel(a, b, 15);
  if (!silent) log('🕊️', `${j(tribeLabel(T(a)), '과')} ${j(tribeLabel(T(b)), '이')} 휴전했다.`, 'diplo', 2, [a, b]);
  markDirty();
}
function aiAcceptPeace(t, other) {
  const w = G.wars[relKey(t.id, other)]; if (!w) return true;
  const dur = G.day - w.start;
  if (dur < 25) return false;
  const p = pers(t);
  return blocStrength(t.id) < blocStrength(other) * 1.3 || (w.sc[other] || 0) > (w.sc[t.id] || 0) || chance(0.2 - 0.05 * p.aggr);
}

// ---------- 연맹 ----------
function allianceName() {
  for (let i = 0; i < 60; i++) {
    const n = pick(ALLIANCE_ADJ) + ' ' + pick(ALLIANCE_NOUN);
    if (!G.alliances.some(a => a.name === n)) return n;
  }
  return '이름 없는 동맹';
}
function createAlliance(a, b) {
  for (const m of [a, b]) if (T(m).allianceId != null) leaveAlliance(m, 'switch', true);
  const leader = tribeStrength(a) >= tribeStrength(b) ? a : b;
  const al = { id: G.nid++, name: allianceName(), emblem: pick(ALLIANCE_EMBLEMS), leader, members: [a, b], founded: G.day };
  G.alliances.push(al);
  T(a).allianceId = al.id; T(b).allianceId = al.id;
  makePeace(a, b, true);
  addRel(a, b, 10);
  if (a === G.playerId || b === G.playerId) emit('allied', { al });
  log(al.emblem, `${j(tribeLabel(T(a)), '과')} ${j(tribeLabel(T(b)), '이')} 「${al.name}」을 만들었다. 맹주는 ${ida(T(leader).name)}.`, 'alliance', 2, [a, b]);
  markDirty();
  return al;
}
function joinAlliance(tid, alId) {
  const al = getAlliance(alId);
  if (!al || al.members.includes(tid)) return false;
  if (T(tid).allianceId != null) leaveAlliance(tid, 'switch', true);
  if (!getAlliance(alId)) return false;
  for (const m of al.members) { makePeace(tid, m, true); addRel(tid, m, 10); }
  al.members.push(tid); T(tid).allianceId = alId;
  if (al.members.includes(G.playerId)) emit('allied', { al });
  log(al.emblem, `${j(tribeLabel(T(tid)), '이')} 「${al.name}」에 가입했다.`, 'alliance', 1, al.members);
  markDirty();
  return true;
}
function leaveAlliance(tid, why, silent) {
  const t = T(tid), al = getAlliance(t.allianceId);
  t.allianceId = null;
  if (!al) return;
  al.members = al.members.filter(m => m !== tid);
  if (!silent) {
    const msg = {
      betray: `「${al.name}」의 동맹 가문들을 배신하고 탈퇴했다.`,
      discontent: `「${al.name}」에 불만을 품고 탈퇴했다.`,
      succession: `「${al.name}」에서 탈퇴했다. 새 영주가 동맹을 원하지 않았다.`,
    }[why] || `「${al.name}」에서 탈퇴했다.`;
    log(why === 'betray' ? '🗡️' : '🚪', `${j(tribeLabel(t), '이')} ${msg}`, 'alliance', why === 'betray' ? 2 : 1, [tid, ...al.members]);
  }
  if (why !== 'gone' && why !== 'switch') for (const m of al.members) addRel(tid, m, why === 'betray' ? -40 : -15);
  if (al.members.length < 2) { dissolveAlliance(al); return; }
  if (al.leader === tid) {
    al.leader = al.members.slice().sort((x, y) => tribeStrength(y) - tribeStrength(x))[0];
    log('👑', `${j(tribeLabel(T(al.leader)), '이')} 「${al.name}」의 새 맹주가 되었다.`, 'alliance', 1, al.members);
  }
  markDirty();
}
function dissolveAlliance(al) {
  for (const m of al.members) T(m).allianceId = null;
  G.alliances = G.alliances.filter(a => a !== al);
  log('💔', `${al.emblem} ${j(al.name, '이')} 해체됐다.`, 'alliance', 1, al.members);
  markDirty();
}

// ---------- 영주의 죽음과 계승 ----------
function deathChance(age) { return age < 40 ? 0.02 : age < 55 ? 0.06 : age < 65 ? 0.16 : 0.32; }
function leaderDies(t, cause) {
  const old = t.leader, oldTitle = leaderTitle(t);
  t.leader = makeLeader(t.names, old);
  log('🕯️', `${t.name}의 영주 ${j(oldTitle, '이')} ${cause} 세상을 떠났다. (${old.age}세) ${j(leaderTitle(t), '이')} 새 영주가 되었다.`, 'leader', 2, [t.id]);
  for (const o of G.tribes) if (o.id !== t.id) { const k = relKey(t.id, o.id); G.rel[k] = Math.round((G.rel[k] || 0) * 0.7); }
  if (!t.isPlayer && t.allianceId != null) {
    const p = pers(t), al = getAlliance(t.allianceId);
    if (al && (p.loyal < 0 || p.diplo < 0) && avgRelMembers(t.id, al) < 25 && chance(0.5)) leaveAlliance(t.id, 'succession');
  }
  if (t.isPlayer) emit('succession', { old });
  if (t.isPlayer) queueEvent('succession', { old: oldTitle, age: old.age, cause });
  markDirty();
}

// ---------- 플레이어 이벤트 ----------
function queueEvent(type, data) {
  const key = JSON.stringify(data);
  if (G.events.some(e => e.type === type && JSON.stringify(e.data) === key)) return;
  if (G.events.length > 6 && ['merchant', 'wanderers', 'festival', 'marriage', 'story'].includes(type)) return;
  G.events.push({ type, data, day: G.day });
  markDirty();
}
function capital(tid) { return tribeVillages(tid).find(v => v.capital) || tribeVillages(tid)[0]; }

// 각 이벤트는 열리는 순간의 상황으로 내용을 만듭니다. null이면 건너뜁니다.
const traitList = l => l.traits.map(k => `${TRAITS[k].name}(${TRAITS[k].desc})`).join(', ');
const EVENTS = {
  story(d) {
    const s = STORIES.find(x => x.id === d.id);
    if (!s || (s.when && !s.when(d))) return null;
    return guard('story.' + d.id, () => s.make(d), null);
  },
  throneOpen() {
    const v = G.villages[G.throne];
    return { icon: '👑', title: '옛 왕성이 열렸습니다',
      text: `이제 ${j(v.name, '을')} 공격할 수 있습니다. 지도 가운데 왕관 표시가 있는 곳입니다.\n\n이곳을 점령하고 영지를 ${crownNeed()}곳 이상 가진 채 ${CROWN_DAYS}일을 버티면 왕이 되어 이깁니다. 다른 가문도 이곳을 노립니다.`,
      choices: [{ label: '확인', fn() {} }] };
  },
  throneFoe(d) {
    const t = T(d.from);
    if (!t.alive || G.villages[G.throne].owner !== d.from) return null;
    return { portrait: t, title: '왕이 되려는 가문',
      text: `${j(tribeLabel(t), '이')} 옛 왕성을 차지했습니다. 영지를 ${crownNeed()}곳 이상 가진 채 ${diff().hold}일을 버티면 왕이 되고, 우리는 집니다.\n\n막으려면 옛 왕성을 빼앗거나, 상대 영지를 ${crownNeed()}곳보다 적게 줄이세요.`,
      choices: [{ label: '확인', fn() {} }] };
  },
  intro() {
    const p = player();
    return { portrait: p, title: `${p.name}의 새 영주`,
      text: `당신은 ${p.name}의 영주 ${leaderName(p.leader)}입니다. 영지를 넓혀 이 땅의 왕이 되세요.\n\n먼저 지도에서 붉은 칼 표시가 있는 곳을 점령하고, 화면 위쪽의 목표를 따라가세요. 다른 영주들은 성격에 따라 동맹을 맺거나 배신합니다.\n\n셋 중 하나를 이루면 이깁니다.\n· 2년 가을에 열리는 옛 왕성을 점령하고, 영지 ${crownNeed()}곳 이상으로 ${CROWN_DAYS}일 버티기\n· 전체 영지의 60% 점령하기\n· 3년부터, 남은 모든 가문을 우리가 이끄는 동맹에 넣기`,
      choices: [{ label: '시작하기', fn() {} }] };
  },
  allianceInvite(d) {
    const al = getAlliance(d.al);
    if (!al || player().allianceId === al.id) return null;
    const lt = T(al.leader), cur = allianceOf(G.playerId);
    if (al.members.some(m => atWar(m, G.playerId))) return null;
    return { portrait: lt, title: '동맹 초대',
      text: `「${al.name}」의 맹주, ${tribeLabel(lt)}의 영주 ${j(leaderTitle(lt), '이')} 우리를 동맹에 초대했습니다.\n\n동맹원: ${al.members.map(m => tribeLabel(T(m))).join(', ')}${cur ? `\n\n가입하면 지금 속한 「${cur.name}」에서 탈퇴합니다.` : ''}`,
      choices: [
        { label: '동맹에 가입한다', fn() { joinAlliance(G.playerId, al.id); } },
        { label: '거절한다', fn() { addRel(G.playerId, al.leader, -5); } }] };
  },
  allianceFound(d) {
    const f = T(d.from);
    if (!f.alive || f.allianceId != null || atWar(f.id, G.playerId)) return null;
    const cur = allianceOf(G.playerId);
    return { portrait: f, title: '동맹 제안',
      text: `${tribeLabel(f)}의 영주 ${j(leaderTitle(f), '이')} 동맹을 제안했습니다.\n\n"우리가 힘을 합치면 아무도 쉽게 덤비지 못할 거요. 동맹을 맺읍시다."${cur ? `\n\n동맹을 맺으면 지금 속한 「${cur.name}」에서 탈퇴합니다.` : ''}`,
      choices: [
        { label: '동맹을 맺는다', fn() { createAlliance(f.id, G.playerId); } },
        { label: '거절한다', fn() { addRel(G.playerId, f.id, -5); } }] };
  },
  joinRequest(d) {
    const f = T(d.from), al = allianceOf(G.playerId);
    if (!f.alive || !al || al.leader !== G.playerId || al.members.includes(f.id) || al.members.some(m => atWar(m, f.id))) return null;
    return { portrait: f, title: '동맹 가입 신청',
      text: `${tribeLabel(f)}의 영주 ${j(leaderTitle(f), '이')} 「${al.name}」에 들어오고 싶어 합니다.\n\n성격: ${traitList(f.leader)}`,
      choices: [
        { label: '받아들인다', fn() { joinAlliance(f.id, al.id); } },
        { label: '거절한다', fn() { addRel(G.playerId, f.id, -10); } }] };
  },
  callToArms(d) {
    const ally = T(d.ally), enemy = T(d.enemy);
    if (!ally.alive || !enemy.alive || atWar(G.playerId, d.enemy) || sameAlliance(G.playerId, d.enemy) || !sameAlliance(G.playerId, d.ally) || !atWar(d.ally, d.enemy)) return null;
    return { portrait: ally, title: '지원군 요청',
      text: `동맹 ${tribeLabel(ally)}의 영주 ${j(leaderTitle(ally), '이')} ${j(tribeLabel(enemy), '과')}의 전쟁을 도와 달라고 합니다.\n\n도우면 우리도 ${j(enemy.name, '과')} 전쟁을 시작합니다. 거절하면 동맹 가문들과의 관계가 나빠집니다.`,
      choices: [
        { label: '함께 싸운다', fn() { addRel(G.playerId, ally.id, 10); declareWar(G.playerId, enemy.id, 'ally', 1); } },
        { label: '거절한다', fn() {
          addRel(G.playerId, ally.id, -25);
          const al = allianceOf(G.playerId);
          if (al) for (const m of al.members) if (m !== G.playerId && m !== ally.id) addRel(G.playerId, m, -8);
          log('🙈', `${j(player().name, '이')} 동맹 ${tribeLabel(ally)}의 지원군 요청을 거절했다.`, 'alliance', 1, [G.playerId]);
        } }] };
  },
  peaceOffer(d) {
    const f = T(d.from);
    if (!f.alive || !atWar(f.id, G.playerId)) return null;
    const w = G.wars[relKey(f.id, G.playerId)];
    return { portrait: f, title: '휴전 제안',
      text: `${tribeLabel(f)}의 영주 ${j(leaderTitle(f), '이')} 전쟁을 끝내자고 합니다.\n\n전쟁 ${G.day - w.start}일째 · 전쟁 점수 우리 ${w.sc[G.playerId] || 0} : 상대 ${w.sc[f.id] || 0}`,
      choices: [
        { label: '휴전한다', fn() { makePeace(f.id, G.playerId); } },
        { label: '계속 싸운다', fn() {} }] };
  },
  marriage(d) {
    const f = T(d.from);
    if (!f.alive || atWar(f.id, G.playerId)) return null;
    const ok = player().res.food >= 40;
    return { portrait: f, title: '혼인 제안',
      text: `${tribeLabel(f)}의 영주 ${j(leaderTitle(f), '이')} 두 가문의 자녀를 혼인시키자고 합니다.\n\n받아들이면 두 가문의 관계가 크게 좋아집니다. 결혼식에 식량 🌾40이 듭니다.`,
      choices: [
        { label: '혼인을 받아들인다 (🌾40)', disabled: !ok, fn() {
          player().res.food -= 40; addRel(G.playerId, f.id, 30);
          log('💍', `${j(player().name, '과')} ${j(f.name, '이')} 혼인을 맺었다. 관계가 크게 좋아졌다.`, 'diplo', 2, [G.playerId, f.id]);
        } },
        { label: '거절한다', fn() { addRel(G.playerId, f.id, -10); } }] };
  },
  tribute(d) {
    const f = T(d.from);
    if (!f.alive || atWar(f.id, G.playerId) || sameAlliance(f.id, G.playerId)) return null;
    const p = player(), amt = {};
    for (const r of RES) amt[r] = Math.floor(p.res[r] * 0.25);
    return { portrait: f, title: '공물 요구',
      text: `${tribeLabel(f)}의 영주 ${j(leaderTitle(f), '이')} 공물을 내놓으라고 합니다.\n\n"우리 군대가 훨씬 강한 것은 알 거요. ${resStr(amt)}만 내놓으면 공격하지 않겠소."\n\n거절하면 관계가 나빠지고 전쟁이 날 수 있습니다.`,
      choices: [
        { label: `공물을 바친다 (${resStr(amt)})`, fn() { pay(p.res, amt); f.res.wood += amt.wood; f.res.stone += amt.stone; f.res.food += amt.food; addRel(G.playerId, f.id, 10); log('💰', `${j(p.name, '이')} ${f.name}에 공물을 바쳤다.`, 'diplo', 1, [p.id, f.id]); } },
        { label: '거절한다', fn() { addRel(G.playerId, f.id, -25); if (chance(0.6)) declareWar(f.id, G.playerId, 'tribute'); } }] };
  },
  warDeclared(d) {
    const f = T(d.from);
    if (!f.alive || !atWar(f.id, G.playerId)) return null;
    const al = allianceOf(f.id);
    return { portrait: f, title: '선전포고',
      text: `${tribeLabel(f)}의 영주 ${j(leaderTitle(f), '이')} ${WAR_REASON[d.reason] ? WAR_REASON[d.reason] + ' ' : ''}우리에게 선전포고했습니다.${al ? `\n\n이 가문은 「${al.name}」의 동맹원입니다. 동맹 가문도 함께 공격할 수 있습니다.` : ''}\n\n성벽을 올리고 병사를 모집하세요. 우리를 공격하러 오는 군대는 지도에 붉은 선으로 보입니다.`,
      choices: [{ label: '확인', fn() {} }] };
  },
  succession(d) {
    const p = player(), l = p.leader;
    return { portrait: p, title: '영주의 죽음',
      text: `우리 영주 ${j(d.old, '이')} ${d.cause} 세상을 떠났습니다. (${d.age}세)\n\n${l.age}세의 ${j(leaderTitle(p), '이')} 새 영주가 되었습니다.\n성격: ${traitList(l)}\n\n영주가 바뀌면서 다른 가문과의 좋은 관계와 나쁜 관계가 모두 30%씩 약해졌습니다.`,
      choices: [{ label: '새 영주로 계속하기', fn() {} }] };
  },
  merchant(d) {
    const p = player();
    return { icon: '⚖️', title: '떠돌이 상인',
      text: '상인이 자원을 바꾸자고 합니다. 무엇을 바꿀까요?',
      choices: d.offers.map(o => ({
        label: `${RES_INFO[o.give].icon}${o.g} → ${RES_INFO[o.get].icon}${o.r}`, disabled: p.res[o.give] < o.g,
        fn() { p.res[o.give] -= o.g; p.res[o.get] += o.r; } })).concat([{ label: '바꾸지 않는다', fn() {} }]) };
  },
  wanderers(d) {
    const p = player(), cap = capital(p.id);
    if (!cap) return null;
    return { icon: '⚔️', title: '떠돌이 병사들',
      text: `갈 곳 없는 병사 ${d.n}명이 찾아왔습니다. 식량 🌾${d.cost}을 주면 ${cap.name}의 창병이 되겠다고 합니다.`,
      choices: [
        { label: `받아들인다 (🌾${d.cost})`, disabled: p.res.food < d.cost, fn() { p.res.food -= d.cost; cap.units.spear += d.n; } },
        { label: '돌려보낸다', fn() {} }] };
  },
  harvest(d) {
    return { icon: '🌾', title: '풍년', text: `날씨가 좋아 농사가 잘됐습니다. 얻은 식량: 🌾${d.n}`, choices: [{ label: '확인', fn() {} }] };
  },
  storm(d) {
    return { icon: '🔥', title: '창고 화재', text: `목재 창고에 불이 났습니다. 잃은 목재: 🪵${d.n}`, choices: [{ label: '확인', fn() {} }] };
  },
  festival(d) {
    const p = player();
    return { icon: '🍷', title: '연회',
      text: `다른 가문들을 초대해 연회를 열까요? 식량 🌾${d.cost}이 듭니다. 우리와 전쟁 중이 아닌 모든 가문과의 관계가 좋아집니다.`,
      choices: [
        { label: `연회를 연다 (🌾${d.cost})`, disabled: p.res.food < d.cost, fn() {
          p.res.food -= d.cost;
          for (const t of G.tribes) if (t.alive && !t.isPlayer && !atWar(t.id, p.id)) addRel(p.id, t.id, 8);
          log('🍷', `${j(p.name, '이')} 연회를 열었다. 다른 가문들과의 관계가 좋아졌다.`, 'diplo', 1, [p.id]);
        } },
        { label: '열지 않는다', fn() {} }] };
  },
};

// ---------- 플레이어 외교 행동 ----------
const GIFT_COST = { wood: 60, stone: 0, food: 60 };
const cdReady = (key, days) => (G.cooldowns[key] ?? -9999) + days <= G.day;
const cdLeft = (key, days) => Math.max(0, (G.cooldowns[key] ?? -9999) + days - G.day);
function setCd(key) { G.cooldowns[key] = G.day; }

function playerGift(tid) {
  const p = player(), t = T(tid);
  if (!cdReady('gift' + tid, 10)) return { ok: false, msg: `얼마 전에 선물을 보냈습니다. ${cdLeft('gift' + tid, 10)}일 뒤에 다시 보낼 수 있습니다.` };
  if (!canAfford(p.res, GIFT_COST)) return { ok: false, msg: '자원이 부족합니다.' };
  pay(p.res, GIFT_COST); t.res.wood += 60; t.res.food += 60;
  const bonus = Math.round((12 + (pers(t).raid > 0 ? 6 : 0)) * mult('rel', p.id));
  addRel(p.id, tid, bonus); setCd('gift' + tid);
  emit('gift', { tid });
  log('🎁', `${t.name}에 선물을 보냈다. (관계 +${bonus})`, 'diplo', 1, [p.id, tid]);
  return { ok: true, msg: `${t.name}에 선물을 보냈습니다.` };
}
function playerMarriage(tid) {
  const p = player(), t = T(tid);
  if (!cdReady('marry' + tid, 120)) return { ok: false, msg: `얼마 전에 혼인을 제안했습니다. ${cdLeft('marry' + tid, 120)}일 뒤에 다시 제안할 수 있습니다.` };
  if (p.res.food < 80) return { ok: false, msg: '결혼식에 쓸 식량 🌾80이 필요합니다.' };
  setCd('marry' + tid);
  if (getRel(p.id, tid) < 10) { addRel(p.id, tid, -3); return { ok: false, msg: `${leaderTitle(t)}: "혼인할 만큼 가까운 사이는 아니오." (관계 10 이상 필요)` }; }
  p.res.food -= 80; addRel(p.id, tid, 25);
  log('💍', `${j(p.name, '과')} ${j(t.name, '이')} 혼인을 맺었다.`, 'diplo', 2, [p.id, tid]);
  return { ok: true };
}
function allianceActionKind(tid) {
  const p = player(), pal = allianceOf(p.id), tal = allianceOf(tid);
  if (sameAlliance(p.id, tid)) return null;
  if (tal) return 'request';
  if (!pal) return 'found';
  if (pal.leader === p.id) return 'invite';
  return null;
}
function playerAllianceAction(tid) {
  const p = player(), t = T(tid), kind = allianceActionKind(tid);
  if (!kind) return { ok: false, msg: '지금은 할 수 없습니다.' };
  if (atWar(p.id, tid)) return { ok: false, msg: '전쟁 중인 가문과는 동맹을 맺을 수 없습니다.' };
  if (!cdReady('ally' + tid, 15)) return { ok: false, msg: `얼마 전에 사절을 보냈습니다. ${cdLeft('ally' + tid, 15)}일 뒤에 다시 보낼 수 있습니다.` };
  setCd('ally' + tid);
  const tp = pers(t), r = getRel(p.id, tid);
  if (kind === 'request') {
    const al = allianceOf(tid);
    if (al.members.some(m => atWar(m, p.id))) return { ok: false, msg: `「${al.name}」의 동맹원과 전쟁 중이라 가입할 수 없습니다.` };
    const avg = avgRelMembers(p.id, al);
    if (avg >= 15 && getRel(p.id, al.leader) >= 10) { joinAlliance(p.id, al.id); return { ok: true, msg: `「${al.name}」에 가입했습니다.` }; }
    return { ok: false, msg: `「${al.name}」에서 거절했습니다. 동맹원과의 평균 관계는 15 이상(지금 ${Math.round(avg)}), 맹주와의 관계는 10 이상이어야 합니다.` };
  }
  const need = 25 - 5 * tp.diplo;
  if (r < need) return { ok: false, msg: `${leaderTitle(t)}: "조금 더 친해진 뒤에 이야기합시다." (관계 ${Math.round(need)} 이상 필요)` };
  if (kind === 'found') { const al = createAlliance(p.id, tid); return { ok: true, msg: `「${al.name}」을 만들었습니다.` }; }
  joinAlliance(tid, allianceOf(p.id).id);
  return { ok: true, msg: `${j(t.name, '이')} 우리 동맹에 가입했습니다.` };
}
function peaceChanceLabel(tid) {
  const w = G.wars[relKey(G.playerId, tid)]; if (!w) return '';
  if (G.day - w.start < 15) return '낮음';
  const sRatio = blocStrength(tid) / Math.max(1, blocStrength(G.playerId));
  const score = (w.sc[G.playerId] || 0) - (w.sc[tid] || 0);
  if (sRatio < 1.2 || score > 1) return '높음';
  if (sRatio < 2) return '보통';
  return '낮음';
}
function playerProposePeace(tid) {
  const p = player(), t = T(tid);
  if (!atWar(p.id, tid)) return { ok: false, msg: '전쟁 중이 아닙니다.' };
  if (!cdReady('peace' + tid, 12)) return { ok: false, msg: `얼마 전에 거절당했습니다. ${cdLeft('peace' + tid, 12)}일 뒤에 다시 제안할 수 있습니다.` };
  const w = G.wars[relKey(p.id, tid)];
  if (G.day - w.start < 15) { setCd('peace' + tid); return { ok: false, msg: `${leaderTitle(t)}: "전쟁은 이제 막 시작됐소. 벌써 끝낼 수는 없소."` }; }
  const sRatio = blocStrength(tid) / Math.max(1, blocStrength(p.id));
  const score = (w.sc[p.id] || 0) - (w.sc[tid] || 0);
  const c = sRatio < 1.2 || score > 1 ? 0.85 : sRatio < 2 ? 0.45 : 0.15;
  if (chance(c - 0.05 * pers(t).aggr)) { makePeace(p.id, tid); return { ok: true, msg: `${j(t.name, '과')} 휴전했습니다.` }; }
  setCd('peace' + tid);
  return { ok: false, msg: `${leaderTitle(t)}: "아직 전쟁을 끝낼 생각이 없소."` };
}
function playerDeclareWar(tid) { declareWar(G.playerId, tid, 'player'); }
function playerLeaveAlliance() { leaveAlliance(G.playerId, 'player'); }

// ---------- AI ----------
function aiAct(t) {
  const p = pers(t), vs = tribeVillages(t.id);
  if (!vs.length) return;
  const wars = enemiesOf(t.id);
  const eco = clamp(0.55 + 0.08 * p.eco - 0.07 * p.aggr - (wars.length ? 0.2 : 0), 0.15, 0.9);
  for (const v of shuffle(vs)) {
    if (chance(eco)) aiBuild(t, v, wars.length > 0);
    aiTrain(t, v, p, wars);
  }
  aiAttack(t, p, wars);
}
function aiBuild(t, v, threatened) {
  const troops = sumUnits(v.units), cap = villageCap(v);
  const opts = [
    ['lumber', 3 / v.b.lumber], ['quarry', 3 / v.b.quarry], ['farm', 3 / v.b.farm],
    ['barracks', troops >= cap * 0.7 ? 3 : v.b.barracks < 3 ? 1.2 : 0.4],
    ['wall', threatened ? 2 : 0.4],
  ].filter(o => v.b[o[0]] < MAX_LEVEL);
  if (!opts.length) return;
  const k = weightedPick(opts), c = buildCost(k, v.b[k], t.id);
  if (canAfford(t.res, c)) { pay(t.res, c); v.b[k]++; }
}
function aiTrain(t, v, p, wars) {
  const room = villageCap(v) - sumUnits(v.units);
  if (room <= 0) return;
  const avail = UNIT_KEYS.filter(k => v.b.barracks >= UNITS[k].req);
  let k = null;
  if (wars.length && chance(0.6)) {
    const comp = { spear: 0, archer: 0, cav: 0 };
    for (const ev of G.villages) if (wars.includes(ev.owner)) addUnits(comp, ev.units);
    const dom = UNIT_KEYS.reduce((a, b) => (comp[a] >= comp[b] ? a : b));
    const counter = UNIT_KEYS.find(x => UNITS[x].beats === dom);
    if (avail.includes(counter)) k = counter;
  }
  if (!k) k = weightedPick(avail.map(x => [x, x === 'cav' ? 1 + p.raid * 0.5 : x === 'spear' ? 1.4 : 1]));
  const frac = clamp(0.45 + 0.1 * p.aggr, 0.2, 0.75);
  const c = UNITS[k].cost;
  let n = Math.min(room, 10);
  for (const r of RES) if (c[r]) n = Math.min(n, Math.floor(t.res[r] * frac / c[r]));
  if (n > 0) { pay(t.res, c, n); v.units[k] += n; }
}
function aiAttack(t, p, wars) {
  const outgoing = G.armies.filter(a => a.owner === t.id && a.type !== 'return' && a.type !== 'move').length;
  if (outgoing >= 2 + (p.aggr > 0 ? 1 : 0)) return;
  const myVs = tribeVillages(t.id), threatened = wars.length > 0;
  const keep = clamp((threatened ? 0.35 : 0.15) - 0.05 * p.aggr, 0.05, 0.5);
  let best = null;
  for (const tv of G.villages) {
    if (tv.owner === t.id || (tv.id === G.throne && G.day < G.throneDay)) continue;
    let kind;
    if (tv.owner === -1) kind = 'barb';
    else if (atWar(t.id, tv.owner)) kind = 'enemy';
    else continue;
    if (G.armies.some(a => a.owner === t.id && a.to === tv.id && a.type !== 'return')) continue;
    for (const sv of myVs) {
      const d = dist(sv, tv);
      if (d > 420) continue;
      const send = {};
      for (const k of UNIT_KEYS) send[k] = Math.floor(sv.units[k] * (1 - keep));
      if (sumUnits(send) < 4) continue;
      const ratio = armyPower(send, tv.units, 'atk') / defensePower(tv.units, send, tv.b.wall);
      if (ratio < 1.3 - 0.08 * p.aggr) continue;
      const score = Math.min(ratio, 3) * 10 - d / 40 + (kind === 'enemy' ? 10 + 3 * p.aggr : 5 + 3 * p.expand) + (tv.capital ? 3 : 0) + (tv.id === G.throne ? 14 : 0);
      if (!best || score > best.score) best = { score, sv, tv, send, ratio, kind };
    }
  }
  if (!best) return;
  let type = 'conquer';
  if (best.kind === 'enemy') type = best.ratio > 1.8 || (p.expand > 0 && best.ratio > 1.4) ? 'conquer' : 'raid';
  else if (p.raid > 0 && chance(0.3)) type = 'raid';
  sendArmy(t.id, best.sv.id, best.tv.id, best.send, type);
}
function aiDiplomacy(t) {
  const p = pers(t), me = t.id;
  // 1) 평화
  for (const e of enemiesOf(me)) {
    const w = G.wars[relKey(me, e)], dur = G.day - w.start;
    if (dur < 35) continue;
    const losing = blocStrength(me) < blocStrength(e) * 0.75 || (w.sc[e] || 0) > (w.sc[me] || 0) + 2;
    if (!(losing ? chance(0.5) : chance(0.06 - 0.02 * p.aggr + (dur > 180 ? 0.15 : 0)))) continue;
    if (T(e).isPlayer) { if (cdReady('po' + me, 40)) { setCd('po' + me); queueEvent('peaceOffer', { from: me }); } }
    else if (aiAcceptPeace(T(e), me)) makePeace(me, e);
  }
  // 2) 연맹
  const al = allianceOf(me);
  if (al) {
    if (avgRelMembers(me, al) < -5 && chance(0.4)) leaveAlliance(me, 'discontent');
    else if (p.betray >= 1 && G.day > 90 && chance(0.03 * p.betray)) {
      const myS = tribeStrength(me);
      const victim = al.members.find(m => m !== me && getRel(me, m) < 35 && isNeighbor(me, m) && tribeStrength(m) < myS * 0.75);
      if (victim != null) declareWar(me, victim, 'betray');
    } else if (al.leader === me && al.members.length < 4 && chance(0.3)) {
      const cands = G.tribes.filter(o => o.alive && o.id !== me && o.allianceId == null &&
        !al.members.some(m => atWar(m, o.id)) && getRel(me, o.id) > 22).sort((a, b) => getRel(me, b.id) - getRel(me, a.id));
      const o = cands[0];
      if (o) {
        if (o.isPlayer) queueEvent('allianceInvite', { al: al.id });
        else if (getRel(me, o.id) > 26 - 6 * pers(o).diplo) joinAlliance(o.id, al.id);
      }
    }
  } else if (chance(0.35 + 0.1 * p.diplo)) {
    const need = 22 - 6 * p.diplo;
    const cands = G.tribes.filter(o => o.alive && o.id !== me && !atWar(me, o.id) && getRel(me, o.id) >= need)
      .sort((a, b) => getRel(me, b.id) - getRel(me, a.id));
    const o = cands[0];
    if (o) {
      const oal = allianceOf(o.id);
      if (oal) {
        if (oal.members.length < 4 && !oal.members.some(m => atWar(m, me))) {
          if (T(oal.leader).isPlayer) queueEvent('joinRequest', { from: me });
          else if (avgRelMembers(me, oal) >= 8) joinAlliance(me, oal.id);
        }
      } else if (o.isPlayer) queueEvent('allianceFound', { from: me });
      else if (getRel(me, o.id) >= 20 - 6 * pers(o).diplo) createAlliance(me, o.id);
    }
  }
  // 3) 전쟁 선포
  const maxWars = p.aggr > 1 ? 2 : 1;
  if (G.day >= 45 && enemiesOf(me).length < maxWars) {
    const mine = tribeVillages(me);
    const barbNear = G.villages.some(v => v.owner === -1 && mine.some(x => dist(x, v) < 350));
    const myB = blocStrength(me);
    let best = null;
    for (const o of G.tribes) {
      if (!o.alive || o.id === me || atWar(me, o.id) || sameAlliance(me, o.id)) continue;
      if (o.isPlayer && G.day < Math.max(diff().grace, G.windUntil || 0)) continue;
      if (minVillageDist(me, o.id) > 380) continue;
      const ratio = myB / Math.max(1, blocStrength(o.id));
      if (ratio < 0.9) continue;
      const s = (G.villages[G.throne].owner === o.id && G.day >= G.throneDay ? 45 : 0) - getRel(me, o.id) + 12 * p.aggr + 8 * p.expand + 5 * p.raid + (barbNear ? 0 : 25) + (ratio - 1) * 35;
      if (!best || s > best.s) best = { o, s };
    }
    if (best && best.s > 50 && chance(0.4)) {
      const reason = getRel(me, best.o.id) < -30 ? 'grudge' : p.raid > 0 ? 'greed' : 'land';
      declareWar(me, best.o.id, reason);
    }
  }
  // 4) 선물
  if (p.diplo > 0 && chance(0.12)) {
    const o = shuffle(G.tribes.filter(x => x.alive && x.id !== me && !atWar(me, x.id) && getRel(me, x.id) > -10 && getRel(me, x.id) < 45))[0];
    if (o && t.res.food > 200 && t.res.wood > 200) {
      t.res.food -= 50; t.res.wood -= 50; o.res.food += 50; o.res.wood += 50;
      addRel(me, o.id, 10);
      if (o.isPlayer) log('🎁', `${tribeLabel(t)}의 영주 ${j(leaderTitle(t), '이')} 선물을 보냈다. (🪵50 🌾50)`, 'diplo', 2, [me, o.id]);
    }
  }
  // 5) 플레이어에게 오는 제안
  const pl = player();
  if (pl.alive && !atWar(me, pl.id) && !sameAlliance(me, pl.id)) {
    if (getRel(me, pl.id) > 30 && cdReady('marry' + me, 120) && chance(0.04)) queueEvent('marriage', { from: me });
    if ((p.raid > 0 || p.aggr > 1) && G.day > 60 && isNeighbor(me, pl.id) &&
      G.day > diff().grace && tribeStrength(me) > tribeStrength(pl.id) * 1.8 && chance(0.1)) queueEvent('tribute', { from: me });
  }
}
function dominantTribe() {
  const alive = G.tribes.filter(t => t.alive);
  if (alive.length < 3) return -1;
  const counts = alive.map(t => [t.id, tribeVillages(t.id).length]).sort((x, y) => y[1] - x[1]);
  const avg = counts.reduce((s, c) => s + c[1], 0) / counts.length;
  return counts[0][1] >= 5 && counts[0][1] >= avg * 1.6 ? counts[0][0] : -1;
}
function relTarget(a, b, dom) {
  const ta = T(a), tb = T(b);
  let t = compat(ta, tb) + 4 * (pers(ta).diplo + pers(tb).diplo) + 5;
  // 세력 균형: 너무 강한 가문이 이웃이면 나머지끼리 뭉쳐요
  if (dom >= 0 && a !== dom && b !== dom && isNeighbor(a, dom) && isNeighbor(b, dom)) t += 18;
  if (dom >= 0 && (a === dom || b === dom)) t -= 10;
  if (sameAlliance(a, b)) t += 25;
  if (atWar(a, b)) t -= 50;
  for (const c of G.tribes) if (c.alive && c.id !== a && c.id !== b && atWar(a, c.id) && atWar(b, c.id)) t += 12;
  if (isNeighbor(a, b)) t -= 6;
  return clamp(t, -80, 80);
}
function worldEvents() {
  const ais = G.tribes.filter(t => t.alive && !t.isPlayer);
  if (ais.length < 2) return;
  if (chance(0.12)) {
    const [a, b] = shuffle(ais);
    if (!atWar(a.id, b.id) && getRel(a.id, b.id) > 10) {
      addRel(a.id, b.id, 30);
      log('💍', `${j(tribeLabel(a), '과')} ${j(tribeLabel(b), '이')} 혼인을 맺어 가까워졌다.`, 'diplo', 1, [a.id, b.id]);
    }
  }
  if (chance(0.12)) {
    const [a, b] = shuffle(ais);
    if (isNeighbor(a.id, b.id) && !atWar(a.id, b.id)) {
      addRel(a.id, b.id, -30);
      log('😤', `${pick(FEUDS)} ${j(tribeLabel(a), '과')} ${tribeLabel(b)}의 사이가 나빠졌다.`, 'diplo', 1, [a.id, b.id]);
    }
  }
}
function flavorEvent() {
  const p = player();
  if (!p.alive) return;
  const pool = STORIES.filter(s => !(G.storySeen || {})[s.id] && (!s.when || guard('when.' + s.id, () => s.when({}), false)));
  if (pool.length && chance(0.96)) {
    const s = weightedPick(pool.map(x => [x, x.weight || 1]));
    G.storySeen[s.id] = G.day;
    queueEvent('story', { id: s.id });
    return;
  }
  const type = weightedPick([['merchant', 3], ['wanderers', 2], ['harvest', 2], ['storm', 1.5], ['festival', 2]]);
  if (type === 'merchant') {
    const offers = shuffle([['wood', 'stone'], ['stone', 'food'], ['food', 'wood'], ['wood', 'food'], ['stone', 'wood'], ['food', 'stone']])
      .slice(0, 2).map(([g, r]) => ({ give: g, get: r, g: 80, r: 60 + rint(0, 4) * 5 }));
    queueEvent('merchant', { offers });
  } else if (type === 'wanderers') queueEvent('wanderers', { n: rint(4, 8), cost: 60 });
  else if (type === 'harvest') { const n = rint(12, 24) * 5; p.res.food += n; queueEvent('harvest', { n }); }
  else if (type === 'storm') { const n = Math.min(Math.round(p.res.wood * 0.25), rint(40, 90)); p.res.wood -= n; queueEvent('storm', { n }); }
  else queueEvent('festival', { cost: 80 });
}

// ---------- 집사: 남는 자원으로 알아서 짓습니다 ----------
function stewardTick() {
  if (!G.steward) return;
  const t = player();
  if (!t.alive) return;
  for (const v of tribeVillages(t.id)) { let best = null; for (const k of BUILD_ORDER) {
    if (v.b[k] >= MAX_LEVEL) continue;
    const c = buildCost(k, v.b[k], t.id), sum = RES.reduce((s, r) => s + c[r], 0) * (k === 'wall' ? 1.6 : k === 'barracks' ? 1.1 : 1);
    if (!best || sum < best.sum) best = { v, k, sum, c };
  }
  // 병사를 뽑을 몫은 남겨 둡니다
  if (best && RES.every(r => t.res[r] >= best.c[r] * 2)) { pay(t.res, best.c); best.v.b[best.k]++; markDirty(); }
  }
}
// ---------- 장터: 가장 남는 자원의 셋 중 하나를 가장 모자란 자원으로 (절반 값) ----------
function tradeOffer() {
  const s = player().res, o = RES.slice().sort((a, b) => s[b] - s[a]), give = o[0], get = o[2];
  if (s[give] < 300 || s[give] < s[get] * 3) return null;
  const n = Math.floor(s[give] / 3);
  return { give, get, n, m: Math.floor(n / 2) };
}
// ---------- 모든 영지에서 징집: 영지마다 가장 센 병종으로 채웁니다 ----------
function levyAll() {
  let n = 0;
  const t = player();
  for (let more = true, g = 0; more && g < 60; g++) {   // 다섯씩 돌아가며 고르게
    more = false;
    for (const v of tribeVillages(t.id)) {
      const k = UNIT_KEYS.filter(x => maxTrainable(t, v, x) > 0).sort((a, b) => v.units[a] - v.units[b])[0];
      if (k) { n += trainUnits(t.id, v.id, k, 5); more = true; }
    }
  }
  return n;
}
// ---------- 병력 모으기: 다른 영지의 병사를 한곳으로 (영지마다 셋은 남김) ----------
function gatherTo(vid) {
  let n = 0;
  for (const v of tribeVillages(G.playerId)) {
    if (v.id === vid || (v.id === G.throne && throneOpen())) continue;
    const u = { ...v.units }; let keep = 3;
    for (const k of UNIT_KEYS) { const s = Math.min(keep, u[k]); u[k] -= s; keep -= s; }
    if (sumUnits(u) && sendArmy(G.playerId, v.id, vid, u, 'move')) n += sumUnits(u);
  }
  return n;
}

// ---------- 시간 흐름 ----------
function dailyTick() {
  for (const t of G.tribes) if (t.alive) { const pr = tribeProd(t); for (const r of RES) t.res[r] += pr[r]; }
  for (const t of G.tribes) if (t.alive && !t.isPlayer && (G.day + t.id) % 3 === 0) aiAct(t);
  if (G.day % MONTH_DAYS === 0) monthlyTick();
  if (G.day % YEAR_DAYS === 0) yearlyTick();
  stewardTick();
  throneTick();
  emit('day', { day: G.day });
  checkVictory();
  if (G.day % 5 === 0) saveGame();
  markDirty();
}

// ---------- 옛 왕도와 왕관 ----------
const CROWN_DAYS = 30, THRONE_DAY = 90;
// 필요한 영지. 세월이 길어지면 지친 땅이 왕을 바라게 되어 조건이 느슨해집니다 (끝나지 않는 판을 막음)
const crownNeed = () => clamp(7 - Math.floor((G.day - 210) / 60), 4, 7);
registerDefaults(g => {
  g.battles = g.battles || [];
  g.storySeen = g.storySeen || {};
  g.diff = g.diff || 'normal';
  if (g.throne == null) {   // 가운데에 가장 가까운 곳. 새 게임이면 아무의 수도도 아닌 곳
    const c = { x: MAP_W / 2, y: MAP_H / 2 };
    const list = g.villages.filter(v => !v.capital).sort((a, b) => dist(a, c) - dist(b, c));
    const v = list[0] || g.villages[0];
    g.throne = v.id;
    g.throneDay = Math.max(THRONE_DAY, g.day + 30);
    g.throneSince = g.day;
    if (v.owner < 0) {
      v.name = '옛 왕성';
      v.b = { lumber: 3, quarry: 3, farm: 3, barracks: 3, wall: 4 };
      v.units = { spear: 24, archer: 14, cav: 6 };
    }
  }
});
const throneOpen = () => G.day >= G.throneDay;
function throneTaken(t) {
  G.throneSince = G.day;
  if (!throneOpen()) return;
  log('👑', `${j(tribeLabel(t), '이')} 옛 왕성을 점령했다. 오래 지키면 왕이 된다.`, 'war', 3, [t.id]);
  if (!t.isPlayer) queueEvent('throneFoe', { from: t.id });
  else challengeCrown(2);
}
// 우리가 왕도를 쥐면 힘 있는 이웃들이 가만두지 않습니다
function challengeCrown(n) {
  if (G.day < (G.windUntil || 0)) return;
  const p = G.playerId;
  G.tribes.filter(t => t.alive && !t.isPlayer && !atWar(p, t.id) && !sameAlliance(p, t.id) && getRel(p, t.id) < 50)
    .sort((a, b) => tribeStrength(b.id) - tribeStrength(a.id)).slice(0, n).forEach(t => declareWar(t.id, p, 'crown', 1));
}
// 왕도 주인의 대관식까지 남은 날. 조건이 안 되면 null
function crownLeft() {
  const o = G.villages[G.throne].owner;
  if (!throneOpen() || o < 0 || tribeVillages(o).length < crownNeed()) return null;
  return Math.max(0, (T(o).isPlayer ? CROWN_DAYS : diff().hold) - (G.day - G.throneSince));
}
function throneTick() {
  const v = G.villages[G.throne];
  if (G.day === G.throneDay) {
    G.throneSince = G.day;
    log('👑', '옛 왕성이 100년 만에 열렸다. 이제 공격할 수 있다.', 'story', 3, [G.playerId]);
    if (v.owner >= 0 && !T(v.owner).isPlayer) queueEvent('throneFoe', { from: v.owner }); else if (v.owner < 0) queueEvent('throneOpen', {});
  }
  if (!throneOpen() || v.owner < 0) return;
  if (tribeVillages(v.owner).length < crownNeed()) { G.throneSince = G.day; return; }   // 영지가 모자라면 처음부터 다시 셉니다
  const left = crownLeft();
  if (left === 15 && T(v.owner).isPlayer) challengeCrown(1);
  if (left === 15) log('⏳', `${T(v.owner).isPlayer ? '우리' : T(v.owner).name}의 대관식까지 15일 남았다.`, 'war', 3, [G.playerId]);
}
function monthlyTick() {
  for (const v of G.villages) if (v.owner === -1 && v.id !== G.throne && sumUnits(v.units) < 6 + G.day / 25) {
    v.units.spear += rint(0, 2);
    if (G.day > 120 && chance(0.3)) v.units.archer += 1;
  }
  const dom = dominantTribe();
  if (dom !== (G.domId ?? -1)) {
    if (dom >= 0 && dom !== G.domLogged) G.domLogged = dom, log('👀', `${j(tribeLabel(T(dom)), '이')} 너무 강해졌다. 이웃 가문들이 경계하며 서로 친해지기 시작했다.`, 'diplo', 2, [dom]);
    G.domId = dom;
  }
  for (const a of G.tribes) for (const b of G.tribes) if (a.id < b.id && a.alive && b.alive) {
    const k = relKey(a.id, b.id);
    G.rel[k] += (relTarget(a.id, b.id, dom) - G.rel[k]) * 0.12;
  }
  for (const t of G.tribes) if (t.alive && chance(deathChance(t.leader.age) / 6))
    leaderDies(t, t.leader.age >= 55 ? pick(DEATH_OLD) : pick(DEATH_YOUNG));
  for (const t of shuffle(G.tribes)) if (t.alive && !t.isPlayer) aiDiplomacy(t);
  worldEvents();
  if (G.day >= G.nextFlavor) { flavorEvent(); G.nextFlavor = G.day + rint(18, 30); }
}
function yearlyTick() {
  for (const t of G.tribes) if (t.alive) t.leader.age++;
  const y = G.day / YEAR_DAYS + 1;
  const top = G.tribes.filter(t => t.alive).sort((a, b) => tribeVillages(b.id).length - tribeVillages(a.id).length)[0];
  log('🎆', `${y}년이 되었다. 영지가 가장 많은 가문은 ${ida(tribeLabel(top), true)}. (${tribeVillages(top.id).length}곳)`, 'story', 1, []);
}
function checkVictory() {
  if (G.over) return;
  const p = player();
  const end = o => { G.over = Object.assign({ day: G.day }, o); emit('over', G.over); clearSave(); };
  if (!p.alive) { end({ win: false, kind: 'fall' }); return; }
  const king = G.villages[G.throne].owner;
  if (crownLeft() === 0) {
    if (king === p.id) { log('🏆', `${j(leaderTitle(p), '이')} 옛 왕성에서 대관식을 올리고 왕이 되었다.`, 'story', 3, [p.id]); end({ win: true, kind: 'crown' }); }
    else { log('👑', `${tribeLabel(T(king))}의 영주 ${j(leaderTitle(T(king)), '이')} 왕이 되었다.`, 'story', 3, [p.id]); end({ win: false, kind: 'other', by: king }); }
    return;
  }
  const mine = tribeVillages(p.id).length;
  if (mine >= Math.ceil(G.villages.length * 0.6)) {
    log('🏆', `${j(tribeLabel(p), '이')} 전체 영지의 60%를 차지하고 왕이 되었다.`, 'story', 3, [p.id]);
    end({ win: true, kind: 'conquest' }); return;
  }
  const al = allianceOf(p.id);
  const others = G.tribes.filter(t => t.alive && !t.isPlayer);
  if (al && al.leader === p.id && G.day > YEAR_DAYS * 2 && others.length && others.every(t => t.allianceId === al.id)) {
    log('🏆', `살아남은 모든 가문이 「${al.name}」에 들어왔다. 맹주인 우리 영주가 왕이 되었다.`, 'story', 3, [p.id]);
    end({ win: true, kind: 'alliance' });
  }
}

// ---------- 저장 ----------
function saveGame() { try { if (G && !G.over) localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) { /* 저장 불가 환경 */ } }
function loadGame() {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    if (!s) return false;
    const g = JSON.parse(s);
    if (!g || g.version !== SAVE_VERSION || !['tribes', 'villages', 'events', 'armies', 'log'].every(k => Array.isArray(g[k]))) return false;
    if (!g.speed) g.speed = 1;
    G = g; applyDefaults(G); emit('loaded', {}); markDirty(); return true;
  } catch (e) { return false; }
}
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 무시 */ } }
