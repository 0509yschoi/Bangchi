'use strict';
// =====================================================
//  변방의 영지 - 영주의 결단(법)과 가문의 유산
//  G.perks  = { own: {id: 겹친 수}, given: 지금까지 받은 기회, cur: [지금 고를 안건], rr: 다시 뽑았나 }
//  G.legacy = { gen: 몇 대째, pts: 남은 명성, total, up: {id: 단계}, heir: HEIRS 번호, past: [] }
// =====================================================

const perkOwn = id => (G.perks && G.perks.own[id]) || 0;
// slot(인부), wagon(수레), mood(민심이 머무는 자리)처럼 더하기로 쓰는 값
function perkSum(key) {
  if (!G || !G.perks) return 0;
  let s = 0;
  for (const id in G.perks.own) if (PERKS[id] && PERKS[id][key]) s += PERKS[id][key] * G.perks.own[id];
  if (key === 'mood' && G.legacy && G.legacy.heir !== null && HEIRS[G.legacy.heir] && HEIRS[G.legacy.heir].mood) s += HEIRS[G.legacy.heir].mood;
  return s;
}
const perkDue = () => G.rank + Math.max(0, Math.floor((totalLevels() - PERK_FROM) / PERK_EVERY) + 1);
const perkPool = () => Object.keys(PERKS).filter(id => perkOwn(id) < PERKS[id].max && G.rank >= (PERKS[id].rank || 0));
function drawPerks(n, skip = []) {
  const pool = perkPool().filter(id => !skip.includes(id)), out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}
const perkPending = () => (G.perks ? Math.max(0, Math.min(perkDue() - G.perks.given, 9)) : 0);
function checkPerks() {
  const p = G.perks;
  if (!p.cur.length && perkPending() > 0) { p.cur = drawPerks(3); p.rr = 0; if (!p.cur.length) p.given = perkDue(); }
}
function perkReroll() {
  const p = G.perks;
  if (!p.cur.length || p.rr) return false;
  const next = drawPerks(3, p.cur);
  if (next.length) { p.cur = p.cur.concat(next); p.rr = 1; }
  if (UI.modal && UI.modal.includes('perkm')) openPerks();
}

const EFF_NAME = { prod: '모든 생산', food: '식량', wood: '목재', stone: '석재', iron: '철', tax: '세금', build: '공사 속도', trade: '상단 수입', grow: '인구 증가', explore: '탐험 전리품', store: '저장 한도', tap: '거두기', cost: '건설비 절약', haste: '상단 속도' };
function effLine(d, times = 1) {
  const a = Object.keys(d.eff || {}).map(k => { const v = Math.round(d.eff[k] * 100 * times); return `<span class="${v < 0 ? 'neg' : 'pos'}">${EFF_NAME[k]} ${v > 0 ? '+' : ''}${v}%</span>`; });
  if (d.mood) a.push(`<span class="${d.mood < 0 ? 'neg' : 'pos'}">민심 ${d.mood > 0 ? '+' : ''}${d.mood * times}</span>`);
  if (d.slot) a.push('<span class="pos">공사 인부 +1조</span>');
  if (d.wagon) a.push('<span class="pos">상단 +1대</span>');
  return a.join(' ');
}
function openPerks() {
  const p = G.perks;
  checkPerks();
  if (!p.cur.length) return;
  const cards = p.cur.map((id, i) => {
    const d = PERKS[id], n = perkOwn(id);
    return `<button class="perk${i >= 3 ? ' extra' : ''}" data-act="perk:take" data-id="${id}"><span class="perk-i">${d.icon}</span><span class="perk-b"><b>${d.name}${n ? ` <small>${n + 1}번째</small>` : ''}</b><span class="perk-e">${effLine(d)}</span><span class="perk-t">${d.text}</span></span></button>`;
  }).join('');
  openModal(`<span class="eyebrow">영주의 결단</span><h2>어떤 법을 세우시겠습니까?</h2><p class="center muted">하나만 고를 수 있고, 이 영지에 오래 남습니다.</p><div class="perks">${cards}</div>${adSlot('perk_reroll')}<button class="btn" data-act="no">나중에 정한다</button>`, 'perkm');
}
registerAct('perk:open', () => { if (window.Sfx) Sfx.play('card'); openPerks(); });
registerAct('perk:take', (ds, el) => {
  const p = G.perks;
  if (!p.cur.includes(ds.id)) return;
  p.own[ds.id] = perkOwn(ds.id) + 1;
  p.given++; p.cur = []; p.rr = 0;
  const d = PERKS[ds.id];
  log('⚖️', `새 법이 섰다: ${d.name}. ${d.text}`, 'story');
  if (window.Sfx) Sfx.play('rank');
  if (window.Juice) Juice.burst(el, d.icon, 12);
  emit('perk', { id: ds.id });
  checkPerks();
  if (p.cur.length) openPerks(); else closeModal();
});
function lawsHtml() {
  const own = Object.keys(G.perks.own).filter(id => PERKS[id]);
  let h = `<div class="card"><h3>영지의 법</h3>`;
  if (perkPending()) h += `<button class="btn primary" data-act="perk:open">결단 ${perkPending()}건이 기다립니다</button>`;
  else {
    const next = PERK_FROM + PERK_EVERY * Math.max(0, Math.floor((totalLevels() - PERK_FROM) / PERK_EVERY) + 1);
    h += `<p class="muted small">건물 총 ${next}단계가 되거나 작위가 오르면 다음 결단을 내립니다. (지금 ${totalLevels()}단계)</p>`;
  }
  if (!own.length) h += `<p class="muted small">아직 세운 법이 없습니다.</p>`;
  h += own.map(id => `<div class="law"><span class="perk-i">${PERKS[id].icon}</span><div><b>${PERKS[id].name}${G.perks.own[id] > 1 ? ` ×${G.perks.own[id]}` : ''}</b><div class="small perk-e">${effLine(PERKS[id], G.perks.own[id])}</div></div></div>`).join('');
  return h + `</div>`;
}

registerMod({
  id: 'perks',
  init() {
    const p = G.perks && typeof G.perks === 'object' ? G.perks : {};
    G.perks = { own: p.own || {}, given: p.given || 0, cur: (p.cur || []).filter(id => PERKS[id]), rr: p.rr || 0 };
    // 옛 저장: 지금까지 쌓인 결단이 너무 많으면 다섯 번까지만 한꺼번에 드립니다
    if (!p.own) G.perks.given = Math.max(0, perkDue() - 5);
    checkPerks();
  },
  bonus(kind) {
    let s = 0;
    for (const id in G.perks.own) { const d = PERKS[id]; if (d && d.eff[kind]) s += d.eff[kind] * G.perks.own[id]; }
    return s;
  },
  on(ev) {
    if (ev !== 'build' && ev !== 'rank') return;
    const before = G.perks.cur.length;
    checkPerks();
    if (!before && G.perks.cur.length && !SIM) queueModal(openPerks);
  },
  badge: () => perkPending(),
});

// ---------- 가문의 유산 ----------
const legacyCan = () => G.rank >= LEGACY_RANK;
const legacyGain = () => (legacyCan() ? [0, 0, 0, 9, 18, 34][G.rank] + Math.max(0, Math.floor((totalLevels() - RANKS[LEGACY_RANK].levels) / 8)) : 0);   // 백작에서 물려주면 적고, 공작까지 가면 큽니다
const legacyUp = id => (G.legacy && G.legacy.up[id]) || 0;
const legacyCost = id => 1 + legacyUp(id);
registerMod({
  id: 'legacy',
  init() {
    const l = G.legacy && typeof G.legacy === 'object' ? G.legacy : {};
    G.legacy = { gen: l.gen || 1, pts: l.pts || 0, total: l.total || 0, up: l.up || {}, heir: l.heir === undefined ? null : l.heir, past: l.past || [], tales: l.tales || {} };
  },
  bonus(kind) {
    let s = 0;
    for (const id in G.legacy.up) { const d = LEGACY[id]; if (d && d.eff[kind]) s += d.eff[kind] * G.legacy.up[id]; }
    const h = HEIRS[G.legacy.heir];
    if (h && h.eff[kind]) s += h.eff[kind];
    return s;
  },
});
function legacyHtml() {
  const L = G.legacy, h = HEIRS[L.heir];
  let s = `<div class="card"><h3>가문의 유산</h3><p class="small">${L.gen}대 영주 <b>${esc(G.lord)}</b>${h ? ` · ${h.icon} ${h.trait} (${effLine(h)})` : ''}</p>`;
  s += `<p class="muted small">백작이 되면 후계자에게 이름을 물려주고 새 땅에서 다시 시작할 수 있습니다. 건물과 자원, 법은 두고 가지만 <b>가신과 유물, 업적은 함께 갑니다.</b> 물려줄 때 얻는 명성으로 가문을 영원히 강하게 만듭니다.</p>`;
  if (legacyCan()) s += `<button class="btn primary" data-act="legacy:ask">후계자를 정한다 (명성 +${legacyGain()})</button>`;
  else s += `<div class="lockline">백작령이 되면 물려줄 수 있습니다</div>`;
  s += `</div><div class="card"><h3>가문 나무 <span class="muted small">남은 명성 <b class="gold">⚜️${L.pts}</b></span></h3>`;
  for (const id in LEGACY) {
    const d = LEGACY[id], n = legacyUp(id), c = legacyCost(id), v = Object.values(d.eff)[0];
    s += `<div class="law"><span class="perk-i">${d.icon}</span><div class="grow"><b>${d.name}</b> <span class="lv">${n}/${d.max}</span><div class="small muted">${d.text}${v ? ` +${Math.round(v * 100)}%씩` : ''}${v && n ? ` (지금 +${Math.round(v * 100 * n)}%)` : ''}</div></div>${n >= d.max ? '<span class="muted small">끝</span>' : `<button class="btn sm" data-act="legacy:up" data-id="${id}" ${L.pts >= c ? '' : 'disabled'}>⚜️${c}</button>`}</div>`;
  }
  s += `</div>`;
  if (L.past.length) s += `<div class="card"><h3>선대의 초상</h3>${L.past.slice(-6).reverse().map(p => `<div class="small">${p.gen}대 ${esc(p.lord)} · ${RANKS[p.rank].name} ${esc(p.estate)} · 건물 ${p.lv}단계</div>`).join('')}</div>`;
  return s;
}
registerAct('legacy:up', (ds, el) => {
  const c = legacyCost(ds.id), d = LEGACY[ds.id];
  if (!d || G.legacy.pts < c || legacyUp(ds.id) >= d.max) return;
  G.legacy.pts -= c; G.legacy.up[ds.id] = legacyUp(ds.id) + 1;
  if (window.Sfx) Sfx.play('good');
  if (window.Juice) Juice.burst(el, '⚜️', 8);
});
registerAct('legacy:ask', () => {
  if (!legacyCan()) return;
  if (!G.legacy.cand) { const a = HEIRS.map((_, i) => i).filter(i => i !== G.legacy.heir), names = LORD_NAMES.filter(n => n !== G.lord); G.legacy.cand = [0, 0, 0].map(() => ({ h: a.splice(rint(0, a.length - 1), 1)[0], n: names.splice(rint(0, names.length - 1), 1)[0] })); }
  const cards = G.legacy.cand.map((c, i) => `<button class="perk" data-act="legacy:pick" data-i="${i}"><span class="perk-i">${HEIRS[c.h].icon}</span><span class="perk-b"><b>${HEIRS[c.h].trait} ${c.n}</b><span class="perk-e">${effLine(HEIRS[c.h])}</span><span class="perk-t">${HEIRS[c.h].text}</span></span></button>`).join('');
  openModal(`<span class="eyebrow">가문의 유산</span><h2>누구에게 물려주시겠습니까?</h2><p>새 영주는 새 땅에서 기사령부터 시작합니다. 가신, 유물, 업적과 가문 나무는 함께 갑니다. <b>명성 +${legacyGain()}</b></p><div class="perks">${cards}</div><button class="btn" data-act="no">아직은 때가 아니다</button>`, 'perkm heirm');
});
registerAct('legacy:pick', ds => {
  const c = G.legacy.cand && G.legacy.cand[+ds.i];
  if (!c || !legacyCan()) return;
  confirmBox(`${c.n}에게 물려주시겠습니까?`, `${G.estate} 영지의 건물과 자원, 세운 법은 두고 떠납니다. 되돌릴 수 없습니다.\n명성 +${legacyGain()}을 얻습니다.`, '물려준다', () => passOn(c));
});
function passOn(c) {
  const L = G.legacy, got = legacyGain();
  if (!got) return;
  L.past.push({ gen: L.gen, lord: G.lord, estate: G.estate, rank: G.rank, lv: totalLevels() });
  for (const id in G.flags) if (/^end_/.test(id)) L.tales[id] = 1;   // 보았던 결말은 기억합니다
  L.gen++; L.pts += got; L.total += got; L.heir = c.h; delete L.cand;
  const lord = G.lord, land = freshLand(), up = legacyUp('start'), rich = 1 + legacyUp('dowry');
  Object.assign(G, land);
  for (const k of ['farm', 'lumber', 'quarry', 'house', 'storage']) G.b[k].lvl = 1 + up;
  for (const k of RES_KEYS) G.res[k] *= rich * 3;
  // 이름난 가문에는 따라나서는 이가 많습니다: 첫 세 시간 동안 빠르게 자리를 잡습니다
  addBuff({ id: 'settle', name: '정착 행렬', icon: '🚚', kind: 'prod', amt: 1.5, sec: 10800 });
  addBuff({ id: 'settle2', name: '따라온 목수들', icon: '🪚', kind: 'build', amt: 1, sec: 10800 });
  G.lord = c.n; G.estate = pick(ESTATE_PREFIX.filter(n => n !== G.estate));
  G.perks = { own: {}, given: perkDue(), cur: [], rr: 0 };   // 물려받은 단계만큼은 결단을 이미 내린 것으로 칩니다
  G.report = null;
  if (G.people && G.people.done) { G.people.done.rank = 0; G.people.done.pop = 0; }   // 새 땅에서도 새 가신이 찾아옵니다
  if (G.explore) { G.explore.run = null; G.explore.last = null; G.explore.region = 0; }
  UI.queue = []; UI.repWait = null;   // 떠나온 땅의 창은 띄우지 않습니다
  initMods();
  log('⚜️', `${lord}의 뒤를 이어 ${j(G.lord, '이')} ${L.gen}대 영주가 되었다. 가문은 ${G.estate} 땅에서 새로 시작한다.`, 'rank');
  emit('legacy', { gen: L.gen });
  UI.tab = 'estate'; UI.last = {}; UI.sceneKey = null;
  if (window.Sfx) Sfx.play('rank');
  if (window.Juice) Juice.banner(`${L.gen}대 영주 ${G.lord}`, `명성 +${got} · 가문 나무를 키워 보십시오`, '⚜️');
}
