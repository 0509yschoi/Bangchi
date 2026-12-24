'use strict';
// =====================================================
//  변방의 영지 - 화면과 입력
//  폰: 위쪽 자원, 전경, 목표 띠, 아래쪽 탭 다섯 개. 넓은 화면: 왼쪽 영지, 오른쪽 탭
// =====================================================

const UI = { tab: 'estate', more: 'today', modal: null, queue: [], confirmFn: null, setup: null, ptr: false, last: {}, sceneKey: null, trade: { town: 'river', good: 'wood', amt: 1e9, auto: false } };
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl = s => esc(s).replace(/\n/g, '<br>');
// 십만부터는 "12.3만"으로 줄여 적습니다
const fmt = n => { n = Math.floor(n); const a = Math.abs(n); return a >= 1e8 ? (n / 1e8).toFixed(1).replace('.0', '') + '억' : a >= 1e5 ? (n / 1e4).toFixed(a >= 1e6 ? 0 : 1).replace('.0', '') + '만' : n.toLocaleString('ko-KR'); };
const fmt1 = n => (Math.abs(n) >= 1e5 ? fmt(n) : (Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString('ko-KR'));
const costStr = c => RES_KEYS.filter(r => c[r]).map(r => `<span class="cost${(G.res[r] || 0) < c[r] ? ' short' : ''}">${RES_INFO[r].icon}${fmt(c[r])}</span>`).join('');
const showIron = () => G.rank >= 1 || lvl('mine') > 0 || G.res.iron > 0;
const wide = () => window.matchMedia('(min-width: 981px)').matches;
const sfxPlay = (n, o) => { if (window.Sfx) guard('sfx', () => Sfx.play(n, o)); };
const EMBLEM = '<svg class="emblem" viewBox="0 0 40 47" aria-hidden="true"><path d="M3,3 H37 V20 C37,32 28,40 20,44 C12,40 3,32 3,20 Z" fill="#7c2219" stroke="#c9a24a" stroke-width="2"/><path d="M12,32 V17 H15 V20 H18 V17 H22 V20 H25 V17 H28 V32 Z M18.5,32 V27 A1.5,1.5 0 0 1 21.5,27 V32 Z" fill="#e6c674" fill-rule="evenodd"/></svg>';

// 길잡이 자리에 앉은 가신이 탐험 성공률을 조금 올립니다 (최대 5%)
function exploreGuide() {
  const g = typeof seatedRetainer === 'function' ? seatedRetainer('guide') : null;
  return g ? Math.min(0.05, 0.02 + 0.003 * (g.lvl || 1)) : 0;
}

// ---------- 알림 ----------
function toast(text, cls) {
  const box = $('#toasts'), d = document.createElement('div');
  d.className = 'toast ' + (cls || '');
  d.textContent = text;
  box.appendChild(d);
  while (box.children.length > 2) box.firstChild.remove();
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, 3600);
}
const QUIET = { pop: 1, petition: 1 };   // 눈에 보이는 자리가 따로 있는 소식은 토스트로 또 알리지 않습니다
onLog = e => {
  // 전경의 반짝임이나 띠로 이미 보여 준 소식(완공, 작위, 목표 보상)은 겹쳐 알리지 않습니다
  const shown = e.kind === 'rank' || e.icon === '📌' || (e.kind === 'build' && (wide() || UI.tab === 'estate') && !UI.modal);
  if (!QUIET[e.kind] && !shown) toast(`${e.icon} ${e.text}`, e.kind === 'loss' ? 'bad' : '');
  if (e.kind === 'build') sfxPlay('done');
  else if (e.kind === 'trade' && e.icon === '⚖️') sfxPlay('coin');
  else if (e.kind === 'loss') sfxPlay('bad');
  else if (e.icon === '📨') sfxPlay('card');
};

// ---------- 위쪽 ----------
const MOODS = [[20, '😠', '험악함'], [38, '😟', '뒤숭숭함'], [58, '🙂', '무던함'], [78, '😊', '훈훈함'], [101, '🥰', '들썩임']];
const moodOf = n => MOODS.find(m => n < m[0]) || MOODS[4];
function renderTop() {
  const r = rates(), cap = storageCap();
  let h = '';
  for (const k of RES_KEYS) {
    if (k === 'iron' && !showIron()) continue;
    const full = k !== 'gold' && G.res[k] >= cap - 0.5, rate = r[k];
    const p = k === 'gold' ? 0 : clamp(G.res[k] / cap * 100, 0, 100);
    h += `<div class="res${full ? ' full' : ''}" data-res="${k}"><span class="ri">${RES_INFO[k].icon}</span><b>${fmt(G.res[k])}</b><small class="${rate < 0 ? 'neg' : full ? 'fulltxt' : ''}">${full ? '가득' : (rate >= 0 ? '+' : '') + fmt1(rate) + '/분'}</small>${k === 'gold' ? '' : `<i class="fill" style="width:${p.toFixed(0)}%"></i>`}</div>`;
  }
  setHtml('#res', 'res', h);
  $('#res').classList.toggle('five', showIron());
  const m = moodOf(G.mood), idle = idlePop();
  setHtml('#title', 'title', `<span class="eyebrow">${RANKS[G.rank].name}${G.legacy && G.legacy.gen > 1 ? ` · ${G.legacy.gen}대` : ''}</span>${esc(G.estate)} <span class="muted">${esc(G.lord)} ${RANKS[G.rank].title}</span>`);
  setHtml('#folk', 'folk', `<button class="chip" data-act="mood"><span>${m[1]}</span><b>${Math.round(G.mood)}</b><small>민심</small></button><button class="chip${idle ? ' hot' : ''}" data-act="folk"><span>👥</span><b>${G.pop}/${popCap()}</b><small>${idle ? `쉬는 이 ${idle}` : '모두 일함'}</small></button>`);
  document.body.classList.toggle('night', nightNow());
}

// ---------- 영지 ----------
function renderEstate() {
  setHtml('#e-quest', 'quest', guard('quests.bar', () => typeof questBarHtml === 'function' ? questBarHtml() : '', ''));
  setHtml('#e-act', 'act', actionRow());
  if (!wide() && UI.tab !== 'estate') return;   // 보이지 않는 카드는 그리지 않습니다
  setHtml('#e-rank', 'rank', rankCard());
  setHtml('#e-queue', 'queue', queueHtml());
  for (const k of BUILD_ORDER) setHtml('#card-' + k, 'card-' + k, buildingCard(k));
}
function actionRow() {
  let h = '';
  if (!awakeNow()) {
    const nc = nextChange(Date.now(), G.settings.wake, G.settings.sleep);
    h += `<div class="sleep-banner"><div class="moon">☾</div><div class="small"><b>영지가 쉬는 시간입니다.</b> ${kstWhen(nc, Date.now())}에 깨어납니다. 쉬지 않게 하려면 더보기의 설정에서 끄십시오.</div></div>`;
  }
  const n = G.petitions.length, first = n && petDef(G.petitions[0]);
  const L = [];   // 답을 기다리는 일들
  if (n) L.push(`<button class="letter" data-act="petition"><span class="letter-i">${first.icon}</span><span class="grow"><b>${esc(guard('pet', () => first.title(G.petitions[0].data), '청원'))}</b><small>영주님의 답을 기다립니다</small></span><span class="badge">${n}</span></button>`);
  if (perkPending()) L.push(`<button class="letter law-ready" data-act="perk:open"><span class="letter-i">⚖️</span><span class="grow"><b>영주의 결단</b><small>새 법을 하나 세울 수 있습니다</small></span><span class="badge">${perkPending()}</span></button>`);
  const gate = G.people && G.people.queue ? G.people.queue.length : 0;
  if (gate) L.push(`<button class="letter gate" data-act="people:open"><span class="letter-i">🚪</span><span class="grow"><b>성문 앞 지원자</b><small>가신이 되고 싶은 이들이 기다립니다</small></span><span class="badge">${gate}</span></button>`);
  if (L.length) h += `<div class="letters${L.length > 1 ? ' many' : ''}">${L.join('')}</div>`;
  if (G.buffs.length || (G.hot && G.hot.until > G.gt && lvl('market') > 0)) {
    h += '<div class="buffs">';
    if (G.hot && G.hot.until > G.gt && lvl('market') > 0) h += `<button class="buff hotb" data-act="hot">📣 ${townDef(G.hot.town).name} ${RES_INFO[G.hot.good].icon} 두 배 값 · ${roughly(G.hot.until - G.gt)}</button>`;
    for (const b of G.buffs) h += `<span class="buff${b.amt < 0 ? ' down' : ''}">${b.icon} ${esc(b.name)} ${EFF_NAME[b.kind]} ${b.amt > 0 ? '+' : ''}${Math.round(b.amt * 100)}% · ${roughly(b.end - G.gt)}</span>`;
    h += '</div>';
  }
  // 첫 공사 몇 건은 광고 없이 영지부터 익히게 합니다
  const ads = G.stats.built < 3 && !G.rank ? '' : adBtn('supply', { showWait: true }) + adBtn('feast');
  if (ads) h += `<div class="adrow">${ads}</div>`;
  return h;
}
const roughly = s => (s >= 60 ? Math.ceil(s / 60) + '분' : Math.ceil(s / 10) * 10 + '초');
function rankCard() {
  const n = RANKS[G.rank + 1];
  if (!n) return `<div class="rankcard"><span class="rk-i">👑</span><div class="grow"><b>공작령, 변방의 끝에서 가장 높은 자리</b><small class="muted">이제 가문의 이름을 다음 대로 이을 때입니다.</small></div><button class="btn sm primary" data-act="more" data-m="legacy">유산</button></div>`;
  const tl = totalLevels(), a = clamp(tl / n.levels, 0, 1), b = clamp(G.res.gold / n.gold, 0, 1), ok = !rankBlock();
  return `<div class="rankcard${ok ? ' ready' : ''}"><span class="rk-i">👑</span><div class="grow"><b>다음 작위: ${n.title}</b><div class="rk-row"><span>건물 ${Math.min(tl, n.levels)}/${n.levels}</span><span class="bar"><i style="width:${(a * 100).toFixed(0)}%"></i></span></div><div class="rk-row"><span>🪙${fmt(Math.min(G.res.gold, n.gold))}/${fmt(n.gold)}</span><span class="bar"><i style="width:${(b * 100).toFixed(0)}%"></i></span></div></div>${ok ? `<button class="btn primary" data-act="rank">작위<br>받기</button>` : `<button class="btn sm" data-act="more" data-m="rank">혜택</button>`}</div>`;
}
function queueHtml() {
  const free = queueSlots() - G.queue.length, idle = idlePop();
  let h = `<div class="qhead2"><h3>공사 <span class="muted small">인부 ${G.queue.length}/${queueSlots()}조</span></h3>`;
  h += G.rank >= 1
    ? `<button class="btn xs${G.auto ? ' on' : ''}" data-act="auto">${G.auto ? '✓ ' : ''}자동 배치</button><button class="btn xs" data-act="assign">다시 나누기</button></div>`
    : `<button class="btn xs${idle ? ' primary' : ''}" data-act="assign" ${idle ? '' : 'disabled'}>알아서 배치${idle ? ` (${idle}명)` : ''}</button></div>`;
  for (const q of G.queue) {
    const b = BUILDINGS[q.k], left = q.end - G.gt, p = clamp((G.gt - q.start) / (q.end - q.start), 0, 1);
    h += `<div class="qitem"><span class="qi">${b.icon}</span><div class="qbody"><div class="qtitle">${b.name} ${q.to}단계 <span class="muted small">${dur(left)}</span></div><div class="bar"><div style="width:${(p * 100).toFixed(1)}%"></div></div></div>${adBtn('build_skip', { cls: 'sm', data: { id: q.id } })}</div>`;
  }
  if (free > 0) h += `<p class="muted small qempty">${G.queue.length ? `인부 ${free}조가 더 일할 수 있습니다.` : '인부들이 쉬고 있습니다. 아래에서 건물을 골라 올리십시오.'}</p>`;
  return h;
}
function buildingCard(k) {
  const b = BUILDINGS[k], l = lvl(k);
  if (G.rank < b.rank && l === 0) return `<div class="bhead"><span class="bicon">${b.icon}</span><div class="bt"><b>${b.name}</b><div class="muted small">🔒 ${RANKS[b.rank].name}부터</div></div></div>`;
  const q = G.queue.find(x => x.k === k);
  let h = `<div class="bhead"><span class="bicon">${b.icon}</span><div class="bt"><b>${b.name}</b>${l ? `<span class="lv">${l}</span>` : ''}<div class="eff small">`;
  if (!l) h += `<span class="muted">${b.desc}</span>`;
  else if (b.job) h += `<b>${fmt1(goodRate(k))}</b> ${RES_INFO[b.good].icon}/분`;
  else if (k === 'house') h += `영지민 <b>${popCap()}</b>명까지`;
  else if (k === 'storage') h += `한도 <b>${fmt(storageCap())}</b>`;
  else if (k === 'market') h += `세금 <b>+${l * 15}%</b> 상단 ${caravanSlots()}대`;
  else if (k === 'smithy') h += `모든 생산 <b>+${l * 6}%</b>`;
  else if (k === 'chapel') h += `세금 <b>+${l * 10}%</b> 민심 +${l}`;
  h += `</div></div></div>`;
  if (b.job && l) {
    const w = G.b[k].w || 0, s = slots(k);
    h += `<div class="workers"><button class="btn wb" data-act="w" data-k="${k}" data-d="-1" ${w ? '' : 'disabled'} aria-label="${b.job} 빼기">−</button><span class="wn"><span class="wj">${b.job}</span> <b>${w}</b>/${s}<span class="wbar"><i style="width:${(w / s * 100).toFixed(0)}%"></i></span></span><button class="btn wb" data-act="w" data-k="${k}" data-d="1" ${w < s && idlePop() > 0 ? '' : 'disabled'} aria-label="${b.job} 더하기">+</button></div>`;
  }
  if (q) {
    h += `<div class="building small">🔨 ${q.to}단계 공사 중</div>`;
  } else if (l >= maxLevel()) h += `<div class="lockline">${G.rank < RANKS.length - 1 ? `${RANKS[G.rank + 1].name}이 되면 더 올립니다` : '최고 단계'}</div>`;
  else {
    const why = buildBlock(k), poor = why === '자원이 부족합니다';
    h += `<button class="btn up${why ? '' : ' can'}" data-act="build" data-k="${k}" ${why && !poor ? 'disabled' : ''}><span class="upl">${l ? '올리기' : '짓기'} <small>⏱${dur(buildTime(k, l))}</small></span><span class="upc">${costStr(buildCost(k, l))}</span></button>`;
  }
  return h;
}

// ---------- 상단 ----------
function panelTrade() {
  if (lvl('market') < 1) return `<div class="card note"><h3>아직 시장이 없습니다</h3><p>시장은 <b>남작령</b>이 되면 지을 수 있습니다. 남는 물자를 이웃 도시에 팔아 큰 금화를 벌 수 있습니다.</p><button class="btn" data-act="goto" data-tab="estate">영지로 간다</button></div>`;
  const T = UI.trade;
  if (G.rank < townDef(T.town).rank) T.town = 'river';
  const goods = GOODS.filter(g => g !== 'iron' || showIron());
  if (!goods.includes(T.good)) T.good = 'wood';
  const max = Math.min(caravanCap(), Math.floor(G.res[T.good])), amt = clamp(T.amt, 0, max);
  let h = `<div class="card"><h3>길 위의 상단 <span class="muted small">${G.caravans.length} / ${caravanSlots()}대</span></h3>`;
  if (!G.caravans.length) h += `<p class="muted small">말들이 심심해합니다. 아래에서 상단을 보내십시오.</p>`;
  for (const c of G.caravans) {
    const p = clamp((G.gt - c.depart) / (c.back - c.depart), 0, 1);
    h += `<div class="cv"><div class="grow"><div class="small cv-t"><span class="cvn">${c.sold ? `🪙${fmt(c.gold)}` : `${RES_INFO[c.good].icon}${fmt(c.amt)}`} ${c.sold ? '←' : '→'} <b>${townDef(c.town).name}</b>${c.auto ? ' 🔁' : ''}</span><span class="muted">${dur(c.back - G.gt)}</span></div><div class="bar road"><div style="width:${(p * 100).toFixed(1)}%"></div><span style="left:${(p * 94).toFixed(1)}%">🐴</span></div></div>${adBtn('caravan_rush', { cls: 'sm', data: { id: c.id } })}</div>`;
  }
  h += `</div>`;
  const best = {};   // 물건마다 가장 비싸게 사 주는 도시
  const open = TOWNS.filter(d => G.rank >= d.rank);
  for (const g of goods) best[g] = open.reduce((a, d) => (price(d.id, g) > price(a, g) ? d.id : a), open[0].id);
  h += `<div class="card"><h3>새 상단 보내기</h3><div class="seg">${goods.map(g => `<button class="${T.good === g ? 'on' : ''}" data-act="good" data-g="${g}">${RES_INFO[g].icon} ${RES_INFO[g].name}</button>`).join('')}</div><div class="towns">`;
  for (const d of TOWNS) {
    const locked = G.rank < d.rank;
    if (locked) { h += `<div class="town lock"><span>🔒 ${d.name}</span><span class="muted small">${RANKS[d.rank].name}부터</span></div>`; continue; }
    const hot = isHot(d.id, T.good), pr = price(d.id, T.good);
    h += `<button class="town${T.town === d.id ? ' on' : ''}${hot ? ' hot' : ''}" data-act="town" data-id="${d.id}"><span class="tn"><b>${d.name}</b><span class="muted small">왕복 ${dur(tripSec(d.id) * 2)}${d.risk ? ` · 도적 ${Math.round(d.risk * 100)}%` : ' · 안전'}</span></span><span class="tp"><b class="gold">🪙${pr.toFixed(2)}</b><small>${hot ? '📣 급히 찾음' : best[T.good] === d.id ? '가장 비쌈' : '개당'}</small></span></button>`;
  }
  const est = Math.round(amt * price(T.town, T.good)), why = caravanBlock(T.town, T.good, amt);
  h += `</div><div class="srow"><span>실을 양 <b class="cnt">${fmt(amt)}</b> <span class="muted small">/ ${fmt(caravanCap())}</span></span><span class="stepper"><button class="btn sm" data-act="amt" data-d="0.25">¼</button><button class="btn sm" data-act="amt" data-d="0.5">½</button><button class="btn sm" data-act="amt" data-d="1">가득</button></span></div>`;
  if (lvl('market') >= AUTO_TRADE_LVL) h += `<button class="btn sm${T.auto ? ' on' : ''}" data-act="tauto">${T.auto ? '✓ ' : ''}돌아오면 알아서 다시 떠난다</button>`;
  else h += `<p class="muted small">시장 ${AUTO_TRADE_LVL}단계부터 상단이 알아서 다시 떠납니다.</p>`;
  h += `<div class="sendbar"><span class="small">예상 수입 <b class="gold">🪙${fmt(est)}</b></span><button class="btn primary" data-act="send" ${why ? 'disabled' : ''}>상단 출발</button></div>`;
  if (why) h += `<p class="muted small">${esc(why)}</p>`;
  h += `</div>`;
  if (lvl('market') >= BUY_LVL) {
    const n = buyAmt(T.good), c = buyCost(T.good, n);
    h += `<div class="card"><h3>급히 사들이기</h3><div class="sendbar plain"><span class="small">${RES_INFO[T.good].icon} ${RES_INFO[T.good].name} <b>${fmt(n)}</b><br><span class="muted">시세의 네 배지만 바로 들어옵니다</span></span><button class="btn" data-act="buy" ${n > 0 && G.res.gold >= c ? '' : 'disabled'}>🪙${fmt(c)}</button></div></div>`;
  }
  return h;
}

// ---------- 더보기 ----------
const MORE = { today: '오늘', rank: '작위와 법', legacy: '유산', ach: '업적', log: '일지', set: '설정' };
function panelMore() {
  let h = `<div class="subnav">${Object.keys(MORE).map(k => `<button class="${UI.more === k ? 'on' : ''}" data-act="more" data-m="${k}">${MORE[k]}</button>`).join('')}</div>`;
  const f = { today: () => (typeof dailyHtml === 'function' ? dailyHtml() : ''), rank: () => panelRank() + lawsHtml(), legacy: legacyHtml, ach: () => (typeof achievementsHtml === 'function' ? achievementsHtml() : '') + talesHtml(), log: panelLog, set: panelSettings }[UI.more];
  return h + guard('more.' + UI.more, f, '');
}
function panelRank() {
  let h = `<div class="card"><h3>작위</h3><ol class="ranks">`;
  RANKS.forEach((r, i) => {
    const un = BUILD_ORDER.filter(k => BUILDINGS[k].rank === i && i > 0).map(k => BUILDINGS[k].name).concat(TOWNS.filter(t => t.rank === i && i > 0).map(t => t.name));
    if (i > 0) un.push('새 탐험지', '가신 지원자', '결단 하나');
    if (i === 2 || i === 4) un.push('인부 +1조');
    if (i === LEGACY_RANK) un.push('가문의 유산');
    h += `<li class="${i < G.rank ? 'done' : i === G.rank ? 'cur' : ''}"><b>${r.name}</b> <span class="muted small">${i <= G.rank ? '받음' : `🪙${fmt(r.gold)} · 건물 ${r.levels}단계`}</span><div class="muted small">건물 최대 ${r.maxLvl}단계${un.length ? ' · ' + un.join(', ') : ''}</div></li>`;
  });
  return h + `</ol></div>`;
}
function talesHtml() {
  const seen = id => (G.flags && G.flags[id]) || (G.legacy && G.legacy.tales && G.legacy.tales[id]), ids = Object.keys(TALE_ENDINGS), got = ids.filter(seen).length;
  const by = {};
  for (const id of ids) (by[TALE_ENDINGS[id].story] = by[TALE_ENDINGS[id].story] || []).push(id);
  return `<div class="card"><h3>영지 이야기 <span class="muted small">결말 ${got}/${ids.length}</span></h3><p class="muted small">청원에 어떻게 답하느냐에 따라 이야기의 끝이 달라집니다.</p>${Object.keys(by).map(s => `<div class="tale"><b class="small">${s}</b><div class="tale-r">${by[s].map(id => (seen(id) ? `<span class="tale-e">${TALE_ENDINGS[id].icon} ${TALE_ENDINGS[id].name}</span>` : '<span class="tale-e no">?</span>')).join('')}</div></div>`).join('')}</div>`;
}
function panelLog() {
  return `<div class="log">${G.log.slice(-80).reverse().map(e => `<div class="logitem k-${e.kind}"><div class="ldate">${kstStamp(e.t)}</div><div>${e.icon} ${esc(e.text)}</div></div>`).join('')}</div>`;
}
function hourOpts(sel) { let h = ''; for (let i = 0; i < 24; i++) h += `<option value="${i}" ${i === sel ? 'selected' : ''}>${String(i).padStart(2, '0')}:00</option>`; return h; }
function panelSettings() {
  const s = G.settings, rest = s.wake !== s.sleep, a = window.Sfx ? Sfx.settings() : null;
  const sw = (act, on, name, note) => `<button class="switch${on ? ' on' : ''}" data-act="${act}" role="switch" aria-checked="${on}"><span class="grow">${name}${note ? `<small class="muted">${note}</small>` : ''}</span><i></i></button>`;
  let h = '';
  if (a) h += `<div class="card"><h3>소리</h3>${sw('set-sound', a.sound, '효과음')}${sw('set-music', a.music, '배경 음악')}</div>`;
  h += `<div class="card"><h3>쉬는 시간</h3>${sw('set-rest', rest, '밤에는 영지도 쉽니다', '켜면 정한 시간 동안 생산, 공사, 상단이 멈춥니다')}`;
  if (rest) h += `<div class="hours"><label>깨어나는 시각 <select id="wake">${hourOpts(s.wake)}</select></label><label>쉬는 시각 <select id="sleep">${hourOpts(s.sleep)}</select></label></div>`;
  h += `</div><div class="card"><h3>계절</h3><p class="muted small">풍경은 한국의 실제 날짜를 따라 바뀝니다. 다른 계절도 미리 볼 수 있습니다.</p><label class="hours"><select id="season">${[['auto', `실제 날짜 따라 (지금 ${SEASON_NAMES[realSeason(Date.now())]})`], ['spring', '봄'], ['summer', '여름'], ['autumn', '가을'], ['winter', '겨울']].map(([v, n]) => `<option value="${v}" ${(s.season || 'auto') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>`;
  h += `<div class="card"><h3>영지 기록</h3><p class="muted small">${syncNote()}</p><p class="small">${new Date(G.created).toLocaleDateString('ko-KR')}에 시작 · 완공 ${G.stats.built}회 · 상단 ${G.stats.caravans}회 · 무역 수입 🪙${fmt(G.stats.goldEarned)}</p>
    <button class="btn sm" data-act="help">놀이 방법</button><button class="btn sm danger" data-act="reset">영지를 버리고 새로 시작</button></div>`;
  return h;
}
registerPanel('trade', { html: panelTrade });
registerPanel('more', { html: panelMore });

// ---------- 그리기 ----------
// 내용이 바뀐 곳만 DOM에 씁니다. 바뀌었으면 true
function setHtml(sel, key, html) {
  if (UI.last[key] === html) return false;
  UI.last[key] = html;
  const el = $(sel);
  if (!el) return false;
  const st = el.scrollTop;
  el.innerHTML = html;
  el.scrollTop = st;
  return true;
}
function renderSceneAll() {
  const night = nightNow();
  const want = (G.settings.season && G.settings.season !== 'auto') ? G.settings.season : realSeason(Date.now());
  if (want !== SEASON) { SEASON = want; UI.sceneBg = false; UI.sceneKey = null; }
  if (!UI.sceneBg) {
    $('#scene-bg').innerHTML = sceneBackground(); UI.sceneBg = true;
    $('#scene-fx').innerHTML = sceneWeather();
    const box = $('.scene-box');   // 좁은 화면에서는 성이 가운데 오도록
    if (box && box.scrollWidth > box.clientWidth) box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
  }
  // 전경은 무겁습니다. 건물이나 밤낮이 바뀔 때만 다시 그립니다
  const key = [SEASON, night, G.rank, G.settings.season, Object.keys(ART).length, BUILD_ORDER.map(k => lvl(k)).join(), G.queue.map(q => q.k).join()].join('|');
  if (UI.sceneKey !== key) {
    UI.sceneKey = key;
    $('#scene-dyn').innerHTML = renderScene(night);
    if (window.Sfx) guard('sfx', () => Sfx.mood(night ? 'night' : 'day'));
  }
  renderWork();
  const n = Math.min(9, Math.ceil(G.pop / 4));
  if (UI.last.walkN !== n) { UI.last.walkN = n; $('#scene-walk').innerHTML = sceneWalkers(); }
}
// 공사가 벌어지는 자리 (전경의 비계와 같은 곳). z만큼 위
function workSpot(k, l, z) {
  const s = k === 'house' ? [...HOUSE_SLOTS[Math.min(l, HOUSE_SLOTS.length - 1)], 1.1, 0.9] : k === 'farm' ? [...FIELD_SLOTS[Math.min(l + 1, FIELD_SLOTS.length - 1)], 1.9, 1.5] : [SPOT[k][0], SPOT[k][1], Math.min(SPOT[k][2], 2.6), Math.min(SPOT[k][3], 1.6)];
  return P(s[0] + s[2] / 2, s[1] + s[3] / 2, z);
}
// 공사 중인 자리에는 남은 만큼 차오르는 고리를 띄웁니다
function renderWork() {
  const key = G.queue.map(q => q.id).join(), box = $('#scene-work');
  if (!box) return;
  if (UI.last.work !== key) {
    UI.last.work = key;
    box.innerHTML = G.queue.map(q => {
      const [x, y] = workSpot(q.k, q.to - 1, q.k === 'farm' ? 4 : BH[q.k] + 34);
      return `<g transform="translate(${x.toFixed(0)},${y.toFixed(0)})"><g class="wk"><circle r="23" class="wk0"/><circle r="23" class="wk1" pathLength="100" data-q="${q.id}"/><text y="1" class="wkt">🔨</text></g></g>`;
    }).join('');
  }
  for (const q of G.queue) {
    const c = box.querySelector(`[data-q="${q.id}"]`);
    if (c) c.style.strokeDashoffset = (100 - clamp((G.gt - q.start) / (q.end - q.start), 0, 1) * 100).toFixed(0);
  }
}
// 완공: 전경의 그 건물이 빛나며 솟고, 건물 카드도 함께 반짝입니다
const FRESH = [];
registerMod({ id: 'ui', on(ev, d) { if (ev === 'build' && !SIM) FRESH.push(d); } });
function showFresh() {
  const due = FRESH.filter(d => !d.at || Date.now() >= d.at);
  for (const d of due) {
    FRESH.splice(FRESH.indexOf(d), 1);
    if (d.k === 'rank') {
      const man = document.querySelectorAll('#scene-dyn .bld[data-k="rank"]');
      man.forEach(e => e.classList.add('fresh'));
      if (window.Juice && man.length && !UI.modal) Juice.burst(man[man.length - 1], '🎉', 14);
      for (const k of BUILD_ORDER) if (BUILDINGS[k].rank === G.rank) { const c = document.getElementById('card-' + k); c.classList.add('fresh'); setTimeout(() => c.classList.remove('fresh'), 1300); }
      continue;
    }
    const card = document.getElementById('card-' + d.k);
    if (card) { card.classList.remove('fresh'); void card.offsetWidth; card.classList.add('fresh'); setTimeout(() => card.classList.remove('fresh'), 1300); }
    if ((!wide() && UI.tab !== 'estate') || UI.modal) continue;
    const els = [...document.querySelectorAll(`#scene-dyn .bld[data-k="${d.k}"]`)];
    els.forEach(e => e.classList.add('fresh'));
    if (!window.Juice) continue;
    const m = $('#scene').getScreenCTM(), [x, y] = workSpot(d.k, d.to - 1, 26);
    const at = { x: m.a * x + m.e, y: m.d * y + m.f }, top = $('.top').getBoundingClientRect().bottom, name = `${BUILDINGS[d.k].name} ${d.to}단계`;
    if (at.y > top + 10 && at.y < innerHeight - 60 && at.x > 0 && at.x < innerWidth) { Juice.burst(at, '✨', 12); Juice.float(at.x, at.y - 20, name, 'gold big'); }
    else if (card) Juice.burst(card, '✨', 8);
  }
}
const panelTab = () => (UI.tab === 'estate' ? (wide() ? 'explore' : null) : UI.tab);
function renderNav() {
  const count = {};
  for (const m of MODS) if (m.badge) count[m.id] = guard(m.id + '.badge', () => m.badge(), 0) || 0;
  const n = { estate: G.petitions.length + (count.perks || 0) + (rankBlock() ? 0 : 1), explore: count.explore, people: count.people, trade: lvl('market') > 0 ? Math.max(0, caravanSlots() - G.caravans.length) : 0, more: count.quests };
  const cur = wide() ? panelTab() : UI.tab;
  document.querySelectorAll('.tab').forEach(b => {
    const t = b.dataset.tab, on = cur === t, v = n[t] || 0;
    if (b.classList.contains('on') !== on) b.classList.toggle('on', on);
    const bd = b.querySelector('.badge'), txt = v > 9 ? '9+' : String(v);
    bd.hidden = !v; if (bd.textContent !== txt) bd.textContent = txt;
  });
}
function renderAll() {
  if (!G) return;
  if (document.body.dataset.tab !== UI.tab) document.body.dataset.tab = UI.tab;
  renderTop();
  renderNav();
  renderSceneAll();
  renderEstate();
  if (UI.modal) refreshAdSlots();
  const t = panelTab(), p = t && PANELS[t];
  if (p) {
    const html = guard('panel.' + t, () => p.html(), '');
    if (setHtml('#panel', 'panel', html) && p.after) guard('panel.after.' + t, () => p.after($('#panel')));
  }
  if (typeof sceneTapRender === 'function' && (wide() || UI.tab === 'estate')) guard('sceneTap', sceneTapRender);
  if (FRESH.length) guard('fresh', showFresh);
}
function gotoTab(tab) {
  if (UI.modal && !/^(must-|start)/.test(UI.modal)) closeModal();
  if (UI.tab === tab) { markDirty(); return; }
  UI.tab = tab; UI.last.panel = null;
  document.body.dataset.tab = tab;
  if (wide()) $('#panel').scrollTop = 0; else window.scrollTo(0, 0);
  renderAll();
}
function focusBuilding(k) {
  gotoTab('estate');
  renderAll();
  const c = k === 'rank' ? $('#e-rank') : document.getElementById('card-' + k);
  if (!c) return;
  c.scrollIntoView({ behavior: 'smooth', block: 'center' });
  c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash');
}

// ---------- 모달 ----------
function openModal(html, kind) {
  UI.modal = kind; UI.modalAt = Date.now();
  $('#modal-card').innerHTML = html;
  $('#modal-card').className = 'modal-card ' + kind;
  $('#modal').hidden = false;
  $('#modal-card').scrollTop = 0;
}
function closeModal() {
  UI.modal = null; UI.confirmFn = null; UI.closedAt = Date.now(); $('#modal').hidden = true; markDirty();
  if (UI.queue.length) setTimeout(nextModal, 260);
}
// 다른 창이 떠 있으면 닫힐 때까지 기다렸다가 엽니다
function queueModal(fn) { if (!UI.queue.includes(fn)) UI.queue.push(fn); setTimeout(nextModal, 60); }
// 저절로 뜨는 창(결단, 지원자)은 1분에 하나까지만, 손을 멈춘 틈에 엽니다. 버튼은 영지 화면에 늘 있습니다
const AUTO_MODAL = { openPerks: 1, openRecruit: 1 }, AUTO_GAP = 60000;
function nextModal() {
  if (UI.modal || !G || !UI.queue.length || document.hidden || ADS.busy) return;
  // 탐험하는 동안에는 끼어들지 않습니다
  if (UI.tab === 'explore' && G.explore && G.explore.run) return;
  const now = Date.now(), calm = now - (UI.autoAt || 0) >= AUTO_GAP && now - (UI.closedAt || 0) > 6000 && now - ptrAt > 1500;
  const i = UI.queue.findIndex(fn => calm || !AUTO_MODAL[fn.name]);
  if (i < 0) return;   // 1초마다 다시 살핍니다
  const fn = UI.queue.splice(i, 1)[0];
  guard('modal', fn);
  if (!UI.modal) { nextModal(); return; }
  if (AUTO_MODAL[fn.name]) {
    UI.autoAt = now;
    const c = $('#modal-card'); c.classList.add('guard'); setTimeout(() => c.classList.remove('guard'), 400);
  }
}
function confirmBox(title, text, yes, fn) {
  openModal(`<h2>${esc(title)}</h2><p>${nl(text)}</p><div class="choices"><button class="btn danger" data-act="yes">${esc(yes)}</button><button class="btn" data-act="no">취소</button></div>`, 'confirm');
  UI.confirmFn = fn;
}
function rulesHtml() {
  return `<ul class="rules">
    <li><b>전경의 방울을 톡톡 누르십시오.</b> 이어서 누르면 더 많이 거둡니다. 지나가는 손님도 반겨 주십시오.</li>
    <li><b>한스가 할 일을 알려 줍니다.</b> 그림 아래 띠를 따라가면 길을 잃지 않습니다.</li>
    <li><b>탐험은 욕심과의 싸움입니다.</b> 깊이 갈수록 짐이 무거워지고, 지치면 두고 와야 합니다.</li>
    <li><b>게임을 닫아도 영지는 계속 일합니다.</b> 자리를 비운 동안의 몫은 12시간치까지 쌓입니다.</li></ul>`;
}
function showStart() {
  if (!UI.setup) UI.setup = { estate: pick(ESTATE_PREFIX), lord: pick(LORD_NAMES) };
  const s = UI.setup;
  openModal(`<div class="crest">${EMBLEM}</div><h1>변방의 영지</h1><p class="lead">왕도에서 멀리 떨어진 변방, 작은 땅 한 조각이 당신에게 맡겨졌습니다. 지도에는 "아마도 땅"이라고 적혀 있습니다.</p>
    <div class="namecard"><div><span class="eyebrow">영지</span><b>${esc(s.estate)}</b></div><button class="btn sm" data-act="reroll-e">다른 이름</button></div>
    <div class="namecard"><div><span class="eyebrow">영주</span><b>${esc(s.lord)} 기사</b></div><button class="btn sm" data-act="reroll-l">다른 이름</button></div>
    <div class="choices"><button class="btn primary big" data-act="start">영지로 떠난다</button></div>`, 'start');
}
function showNews() {
  delete G.news;
  openModal(`<span class="eyebrow">왕도에서 온 전갈</span><h2>영지가 북적이기 시작했습니다</h2><p>쌓아 온 건물과 자원은 그대로입니다. 그 위에 이런 것이 생겼습니다.</p><ul class="rules"><li><b>탐험:</b> 더 갈지 돌아올지 고르며 유물을 찾습니다.</li><li><b>가신:</b> 열네 명의 재주꾼을 맞아 자리에 앉힙니다.</li><li><b>결단:</b> 영지가 자랄 때마다 법을 하나씩 고릅니다.</li><li><b>전경:</b> 방울을 거두고 손님을 맞이합니다.</li><li><b>청원:</b> 아흔 가지로 늘었고, 답에 따라 이야기가 이어집니다.</li><li><b>밤에도 멈추지 않습니다.</b> 쉬게 하고 싶다면 설정에서 켜십시오.</li></ul><div class="choices"><button class="btn primary" data-act="no">둘러본다</button></div>`, 'news');
}
// rep: { sec 비운 시간, work 일한 시간, d 자원 증감, pop, log }
function showReport(rep) {
  UI.rep = rep; if (UI.repWait === rep) UI.repWait = null;
  const got = {}; for (const k of RES_KEYS) got[k] = Math.max(0, Math.round(rep.d[k]));
  G.report = { res: got, sec: rep.sec, dbl: 0 };
  const lines = rep.log.filter(e => e.kind !== 'pop' && e.kind !== 'petition');
  const popD = rep.pop;
  let h = `<span class="eyebrow">집사 한스의 보고</span><h2>자리를 비운 동안</h2><p class="muted center">일한 시간 <b>${dur(rep.work)}</b>${rep.sec > rep.work ? ' (12시간까지 쌓입니다)' : ''}</p><div class="deltas">`;
  for (const k of RES_KEYS) {
    if (k === 'iron' && !showIron()) continue;
    const d = Math.round(rep.d[k]);
    h += `<div><span>${RES_INFO[k].icon}</span><b class="${d < 0 ? 'neg' : d > 0 ? 'pos' : ''}">${d > 0 ? '+' : ''}${fmt(d)}</b><small>${RES_INFO[k].name}</small></div>`;
  }
  h += `<div><span>👥</span><b class="${popD < 0 ? 'neg' : popD > 0 ? 'pos' : ''}">${popD > 0 ? '+' : ''}${popD}</b><small>영지민</small></div></div>`;
  const full = GOODS.filter(g => (g !== 'iron' || showIron()) && G.res[g] >= storageCap() - 0.5).map(g => RES_INFO[g].name);
  if (full.length) h += `<p class="warnline">${full.join(', ')} 창고가 가득 찼습니다. 창고를 올리거나 상단에 실어 보내십시오.</p>`;
  if (G.petitions.length) h += `<p class="center">청원 <b>${G.petitions.length}건</b>이 답을 기다립니다.</p>`;
  if (lines.length) h += `<div class="log">${lines.slice(-6).map(e => `<div class="logitem"><div class="ldate">${kstStamp(e.t)}</div><div>${e.icon} ${esc(e.text)}</div></div>`).join('')}</div>`;
  h += `<div class="choices">${adSlot('offline_double', 'primary')}<button class="btn" data-act="no">영지를 둘러본다</button></div>`;
  openModal(h, 'report');
}

// 청원을 편지로 엽니다
function openPetition(id) {
  const p = G.petitions.find(x => x.id === id) || G.petitions[0];
  if (!p) return false;
  const d = petDef(p), list = guard('petition.' + p.type, () => d.choices(p.data), []);
  let h = `<div class="pet-i">${d.icon}</div><h2>${esc(d.title(p.data))}</h2><p>${nl(d.text(p.data))}</p><div class="choices">`;
  list.forEach((c, i) => {
    const why = choiceBlock(c);
    h += `<button class="btn petc" data-act="pet" data-id="${p.id}" data-i="${i}" ${why ? 'disabled' : ''}><span class="petl">${esc(c.label)}${c.cost ? ` <span class="petcost">${RES_KEYS.filter(r => c.cost[r]).map(r => `<span class="${G.res[r] < c.cost[r] ? 'neg' : ''}">${RES_INFO[r].icon}−${fmt(c.cost[r])}</span>`).join(' ')}</span>` : ''}</span>${why || c.hint ? `<small>${esc(why || c.hint)}</small>` : ''}</button>`;
  });
  h += `</div><button class="linkbtn" data-act="no">나중에 답한다 (${roughly(p.expires - G.gt)} 남음)</button>`;
  openModal(h, 'petm');
  return true;
}
function petitionResult(r) {
  const n = G.petitions.length, m = r.text.match(/^([\s\S]+?)\s*\(([^()]*[+\-−]\d[^()]*)\)\s*$/);   // 끝에 붙은 결과는 따로 떼어 보여 줍니다
  const eff = m ? `<div class="pet-eff">${m[2].split(' · ').map(x => `<span class="${/[\-−]\d/.test(x) ? 'neg' : 'pos'}">${esc(x)}</span>`).join('')}</div>` : '';
  openModal(`<div class="pet-i">${r.icon}</div><span class="eyebrow">${esc(r.title)}</span><p class="pet-r">${nl(m ? m[1] : r.text)}</p>${eff}<div class="choices">${n ? `<button class="btn primary" data-act="petition">다음 청원 (${n}건)</button><button class="btn" data-act="no">이만 닫는다</button>` : '<button class="btn primary" data-act="no">알겠다</button>'}</div>`, 'petm');
}

// ---------- 입력 ----------
const CORE_ACTS = {
  tab: ds => { gotoTab(ds.tab); sfxPlay('step'); },
  goto: ds => gotoTab(ds.tab),
  more: ds => { UI.more = MORE[ds.m] ? ds.m : 'today'; UI.last.panel = null; gotoTab('more'); if (wide()) $('#panel').scrollTop = 0; else window.scrollTo(0, 0); },
  focus: ds => focusBuilding(ds.k),
  w: ds => { setWorkers(ds.k, +ds.d); sfxPlay('step'); },
  assign: (ds, el) => { const before = JSON.stringify(G.b), n = autoAssign(G.rank >= 1); sfxPlay('good'); if (JSON.stringify(G.b) === before) toast('지금 배치가 가장 알맞습니다.'); else if (n) toast(`${n}명에게 알맞은 일을 맡겼습니다.`); },
  auto: () => { G.auto = !G.auto; if (G.auto) autoAssign(); sfxPlay('tap'); },
  build: (ds, el) => {
    const r = startBuild(ds.k);
    if (r !== true) { toast(r === '자원이 부족합니다' ? lackText(buildCost(ds.k, lvl(ds.k))) : r, 'bad'); sfxPlay('bad'); return; }
    sfxPlay('build'); if (window.Juice) Juice.burst(el, '🔨', 5);
  },
  petition: () => { sfxPlay('open'); if (!openPetition()) closeModal(); },
  pet: ds => { const r = answerPetition(+ds.id, +ds.i); if (r) { sfxPlay('card'); petitionResult(r); } },
  mood: () => openModal(`<div class="pet-i">${moodOf(G.mood)[1]}</div><h2>민심 ${Math.round(G.mood)}: ${moodOf(G.mood)[2]}</h2><p>민심이 높으면 세금이 잘 걷히고 영지민이 빨리 늡니다. 지금은 <b>${Math.round(moodMult() * 100)}%</b>로 돌아갑니다.</p><p class="muted">청원에 답하고 손님을 반기면 오르고, 굶거나 억지를 부리면 내려갑니다. 그냥 두면 천천히 ${Math.round(moodBase())}으로 돌아갑니다.</p><div class="choices"><button class="btn primary" data-act="no">알겠다</button></div>`, 'info'),
  folk: () => { if (idlePop() > 0) { const n = autoAssign(); toast(n ? `쉬던 ${n}명에게 일을 맡겼습니다.` : '일자리가 모자랍니다. 농지나 벌목장을 올리십시오.'); sfxPlay(n ? 'good' : 'bad'); } else focusBuilding('house'); },
  hot: () => { if (!G.hot) return; UI.trade.town = G.hot.town; UI.trade.good = G.hot.good; UI.trade.amt = 1e9; gotoTab('trade'); },
  town: ds => { UI.trade.town = ds.id; sfxPlay('step'); },
  good: ds => { UI.trade.good = ds.g; UI.trade.amt = 1e9; sfxPlay('step'); },
  amt: ds => { UI.trade.amt = +ds.d >= 1 ? 1e9 : Math.floor(Math.min(caravanCap(), G.res[UI.trade.good]) * +ds.d); sfxPlay('step'); },
  buy: (ds, el) => { const g = UI.trade.good, r = buyGoods(g); if (r !== true) { toast(r, 'bad'); return; } sfxPlay('coin'); if (window.Juice) Juice.fly(el, g, 6); },
  tauto: () => { UI.trade.auto = !UI.trade.auto; },
  send: (ds, el) => {
    const T = UI.trade, amt = clamp(T.amt, 0, Math.min(caravanCap(), Math.floor(G.res[T.good]))), r = sendCaravan(T.town, T.good, amt, T.auto && lvl('market') >= AUTO_TRADE_LVL);
    if (r !== true) toast(r, 'bad'); else { sfxPlay('step'); if (window.Juice) Juice.burst(el, '🐴', 4); toast(`상단이 ${j(townDef(T.town).name, '으로')} 떠났습니다.`); }
  },
  rank: () => {
    const r = rankUp();
    if (r !== true) { toast(r, 'bad'); return; }
    sfxPlay('rank'); UI.closedAt = Date.now();   // 작위를 받는 순간에 다른 창이 겹치지 않게
    const open = BUILD_ORDER.filter(k => BUILDINGS[k].rank === G.rank).map(k => BUILDINGS[k].name);
    if (window.Juice) Juice.banner(`${RANKS[G.rank].title} 작위를 받다`, open.length ? `이제 ${j(open.join(', '), '을')} 지을 수 있습니다` : `이제 ${G.estate} ${RANKS[G.rank].name}`, '👑');
    FRESH.push({ k: 'rank', at: Date.now() + 2800 });   // 띠가 걷히면 새로 지은 성이 모습을 드러냅니다
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  'set-sound': () => Sfx.sound(!Sfx.settings().sound),
  'set-music': () => Sfx.music(!Sfx.settings().music),
  'set-rest': () => { update(Date.now()); const s = G.settings; if (s.wake !== s.sleep) { s.wake = s.sleep = 0; } else { s.wake = 7; s.sleep = 23; } },
  help: () => openModal(`<h2>놀이 방법</h2>${rulesHtml()}<div class="choices"><button class="btn primary" data-act="no">알겠다</button></div>`, 'info'),
  no: () => closeModal(),
  ad: ds => { watchAd(ds); },
};
function lackText(c) {
  const a = RES_KEYS.filter(k => (c[k] || 0) > G.res[k]).map(k => `${RES_INFO[k].icon}${fmt(Math.ceil(c[k] - G.res[k]))}`);
  const over = RES_KEYS.some(k => k !== 'gold' && (c[k] || 0) > storageCap());
  return over ? '창고가 작아 자재를 다 모을 수 없습니다. 창고부터 올리십시오.' : `${a.join(' ')} 모자랍니다.`;
}
function handle(act, ds, el) {
  switch (act) {   // 영지가 아직 없거나 사라지는 동작
    case 'reset': confirmBox('영지를 버리시겠습니까?', '지금까지의 영지와 가신, 유물, 가문 나무가 모두 사라지고 처음부터 시작합니다.', '새로 시작', () => { clearSave(); cloudClear(); G = null; UI.setup = null; UI.last = {}; UI.sceneKey = null; UI.queue = []; UI.repWait = null; showStart(); }); return;
    case 'yes': { const fn = UI.confirmFn; closeModal(); if (fn) fn(); if (G) { commit(); renderAll(); } return; }
    case 'reroll-e': UI.setup.estate = pick(ESTATE_PREFIX); showStart(); return;
    case 'reroll-l': UI.setup.lord = pick(LORD_NAMES); showStart(); return;
    case 'start':
      if (CLOUD.status === 'loading') { toast('저장된 영지가 있는지 확인하는 중입니다. 잠시만 기다려 주십시오.'); return; }
      newGame(UI.setup.estate, UI.setup.lord); closeModal(); UI.last = {}; UI.sceneKey = null; UI.tab = 'estate'; UI.autoAt = 0; window.scrollTo(0, 0); sfxPlay('rank'); break;
    default: {
      const fn = ACTS[act] || CORE_ACTS[act];
      if (!fn || !G) return;
      guard('act.' + act, () => fn(ds, el));
    }
  }
  if (!G) return;
  commit();
  markDirty();
  DIRTY = false; renderAll();
}
// 플레이어가 무언가를 바꿨을 때: 이 기기와 계정에 저장
function commit() { G.rev = Math.max(G.rev || 0, CLOUD.seenRev) + 1; G.savedAt = Date.now(); saveGame(); cloudSaveSoon(); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  // 방금 열린 창에 두 번 누른 손끝이 닿아 엉뚱한 것을 고르지 않게
  if (UI.modal && UI.modal !== 'start' && Date.now() - (UI.modalAt || 0) < 220 && b.closest('#modal')) return;
  handle(b.dataset.act, { ...b.dataset }, b);
});
document.addEventListener('change', e => {
  if (!G) return;
  if (e.target.id === 'season') G.settings.season = e.target.value;
  else if (e.target.id === 'wake' || e.target.id === 'sleep') { update(Date.now()); G.settings[e.target.id] = +e.target.value; } // 바꾸기 전까지의 시간은 이전 설정으로
  else return;
  commit(); markDirty();
});
// 누르고 있는 동안에는 다시 그리지 않습니다 (버튼이 손끝에서 사라지지 않게)
let ptrAt = 0;
document.addEventListener('pointerdown', () => { UI.ptr = true; ptrAt = Date.now(); });
document.addEventListener('pointerup', () => setTimeout(() => { UI.ptr = false; }, 0));
document.addEventListener('pointercancel', () => { UI.ptr = false; });
window.addEventListener('resize', markDirty);

// ---------- 시간 진행 ----------
// 밀린 시간이 5분 이상이면 보고서를 띄웁니다
function catchUp() {
  if (!G) return;
  const before = { res: { ...G.res }, pop: G.pop }, id0 = G.log[G.log.length - 1];
  const sec = update(Date.now());
  if (sec >= 300) {
    const rep = { sec, work: Math.min(sec, OFFLINE_MAX), d: {}, pop: G.pop - before.pop, log: G.log.slice(id0 ? G.log.lastIndexOf(id0) + 1 : 0) };
    for (const k of RES_KEYS) rep.d[k] = G.res[k] - before.res[k];
    // 아직 닫지 않았거나 차례를 기다리는 보고가 있으면 한 장으로 합칩니다
    const open = UI.modal === 'report' && !ADS.busy, old = open ? UI.rep : UI.repWait;
    if (old) { for (const k of RES_KEYS) old.d[k] += rep.d[k]; for (const k of ['sec', 'work', 'pop']) old[k] += rep[k]; old.log = old.log.concat(rep.log); }
    if (open) showReport(old);
    else if (!old && (UI.modal || ADS.busy)) { UI.repWait = rep; queueModal(() => showReport(rep)); }
    else if (!old) showReport(rep);
  }
  saveGame();
}
let saveTick = 0;
function tick() {
  if (!G || document.hidden) return;
  if (UI.ptr && Date.now() - ptrAt > 4000) UI.ptr = false;
  // 앱이 신호 없이 잠들었다 깨어난 경우에도 보고서를 냅니다
  if (Date.now() - G.lastReal >= 300e3) catchUp(); else update(Date.now());
  if (++saveTick % 10 === 0) saveGame();
  if (UI.queue.length && !UI.modal) nextModal();
  if (!UI.ptr) { DIRTY = false; renderAll(); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { catchUp(); markDirty(); } else saveGame(); });
window.addEventListener('pagehide', saveGame);

function boot() {
  $('#bgrid').innerHTML = BUILD_ORDER.map(k => `<div class="bcard" id="card-${k}"></div>`).join('');
  if (loadGame()) {
    if (G.news) queueModal(showNews);
    catchUp();
    renderAll();
  } else showStart();
  loadArt(() => { UI.sceneKey = null; markDirty(); if (G) renderAll(); });
  setInterval(tick, 1000);
  initCloud();
}
boot();
