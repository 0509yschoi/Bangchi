'use strict';
// =====================================================
//  변방의 영지 - 화면과 입력
// =====================================================

const UI = { tab: 'petition', modal: null, confirmFn: null, setup: null, ptr: false, last: {}, trade: { town: 'river', good: 'wood', amt: 30 } };
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl = s => esc(s).replace(/\n/g, '<br>');
const fmt = n => Math.floor(n).toLocaleString('ko-KR');
const fmt1 = n => (Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString('ko-KR');
const costHtml = c => RES_KEYS.filter(r => c[r]).map(r => `<span class="cost${(G.res[r] || 0) < c[r] ? ' short' : ''}">${RES_INFO[r].icon}${fmt(c[r])}</span>`).join('');
const showIron = () => G.rank >= 1 || lvl('mine') > 0 || G.res.iron > 0;

// ---------- 알림 ----------
function toast(text, cls) {
  const box = $('#toasts');
  const d = document.createElement('div');
  d.className = 'toast ' + (cls || '');
  d.textContent = text;
  box.appendChild(d);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, 4200);
}
onLog = e => { if (e.kind !== 'pop') toast(`${e.icon} ${e.text}`, e.kind === 'loss' ? 'bad' : ''); };

// ---------- 상단 바 ----------
function renderTop() {
  const r = rates(), cap = storageCap();
  let h = '';
  for (const k of RES_KEYS) {
    if (k === 'iron' && !showIron()) continue;
    const full = k !== 'gold' && G.res[k] >= cap - 0.5;
    const rate = r[k];
    h += `<div class="res${full ? ' full' : ''}" title="${RES_INFO[k].name}"><span class="ri">${RES_INFO[k].icon}</span><b>${fmt(G.res[k])}</b>${k !== 'gold' ? `<span class="cap">/${fmt(cap)}</span>` : ''}<small class="${rate < 0 ? 'neg' : ''}">${rate >= 0 ? '+' : ''}${fmt1(rate)}/분</small></div>`;
  }
  const idle = idlePop();
  h += `<div class="res pop" title="영지민"><span class="ri">👥</span><b>${G.pop}</b><span class="cap">/${popCap()}</span>${idle > 0 ? `<small class="idle">놀고 있음 ${idle}</small>` : ''}</div>`;
  $('#res').innerHTML = h;
  $('#title').innerHTML = `<span class="eyebrow">${RANKS[G.rank].name}</span>${esc(G.estate)} <span class="muted">· ${esc(G.lord)} ${RANKS[G.rank].title}</span>`;
  const now = Date.now(), awake = awakeNow(), nc = nextChange(now, G.settings.wake, G.settings.sleep);
  $('#clock').innerHTML = `<b>${kstClock(now)}</b> <span class="muted">한국 시간</span><span class="state ${awake ? 'on' : 'off'}">${awake ? '☀ 깨어 있음' : '☾ 잠듦'}</span><small>${awake ? '잠들기까지' : '깨어나기까지'} ${dur((nc - now) / 1000)}</small>`;
  document.body.classList.toggle('night', !awake);
}

// ---------- 영지 (건물) ----------
function renderEstate() {
  const now = Date.now(), awake = awakeNow();
  let h = '';
  if (!awake) {
    const nc = nextChange(now, G.settings.wake, G.settings.sleep);
    h += `<div class="sleep-banner"><div class="moon">☾</div><div><b>영지가 잠들었습니다.</b><div class="small">${kstWhen(nc, now)}에 깨어납니다. 그때까지 생산과 공사, 상단이 모두 멈춥니다. 명령은 미리 내려 둘 수 있습니다.</div></div></div>`;
  }
  // 공사 대기열
  h += `<div class="queue"><div class="qhead"><h3>공사</h3><span class="muted small">인부 ${G.queue.length} / ${queueSlots()}</span></div>`;
  if (!G.queue.length) h += `<p class="muted small qempty">진행 중인 공사가 없습니다. 아래에서 건물을 골라 올리십시오.</p>`;
  for (const q of G.queue) {
    const b = BUILDINGS[q.k], left = q.end - G.gt, p = clamp((G.gt - q.start) / (q.end - q.start), 0, 1);
    h += `<div class="qitem"><span class="qi">${b.icon}</span><div class="qbody"><div class="qtitle">${b.name} ${q.to}단계 <span class="muted small">${dur(left)} 남음 · ${kstWhen(realEnd(left), now)} 완공</span></div><div class="bar"><div style="width:${(p * 100).toFixed(1)}%"></div></div></div></div>`;
  }
  h += `</div><div class="bgrid">`;
  for (const k of BUILD_ORDER) h += buildingCard(k);
  h += `</div>`;
  return h;
}
function buildingCard(k) {
  const b = BUILDINGS[k], l = lvl(k);
  if (G.rank < b.rank && l === 0) {
    return `<div class="bcard locked"><div class="bhead"><span class="bicon">${b.icon}</span><div><b>${b.name}</b><div class="muted small">${b.desc}</div></div></div><div class="lockline">${RANKS[b.rank].name}이 되면 지을 수 있습니다</div></div>`;
  }
  const q = G.queue.find(x => x.k === k);
  let h = `<div class="bcard${l === 0 ? ' unbuilt' : ''}" id="card-${k}"><div class="bhead"><span class="bicon">${b.icon}</span><div class="bt"><b>${b.name}</b> ${l ? `<span class="lv">${l}단계</span>` : '<span class="lv dim">미건설</span>'}<div class="muted small">${b.desc}</div></div></div>`;
  // 효과
  let eff = '';
  if (b.job) {
    if (l) eff = `<div class="eff">생산 <b>${fmt1(goodRate(k))}</b> ${RES_INFO[b.good].icon}/분 <span class="muted small">(${b.job} 1명당 ${fmt1(b.rate * prodMult(k))})</span></div>`;
  } else if (k === 'house') eff = `<div class="eff">영지민 상한 <b>${popCap()}</b></div>`;
  else if (k === 'storage') eff = `<div class="eff">저장 한도 <b>${fmt(storageCap())}</b></div>`;
  else if (k === 'market') eff = l ? `<div class="eff">세금 <b>+${l * 15}%</b> · 상단 ${caravanSlots()}대 · 적재 ${caravanCap()}</div>` : '';
  else if (k === 'smithy') eff = l ? `<div class="eff">모든 생산 <b>+${l * 6}%</b></div>` : '';
  else if (k === 'chapel') eff = l ? `<div class="eff">인구 증가 <b>+${l * 25}%</b> · 세금 +${l * 10}%</div>` : '';
  h += eff;
  if (b.job && l) {
    const w = G.b[k].w || 0, s = slots(k);
    h += `<div class="workers"><span>${b.job} <b>${w}</b> / ${s}</span><span class="pips">${'<i class="on"></i>'.repeat(w)}${'<i></i>'.repeat(Math.max(0, s - w))}</span>
      <span class="wbtn"><button class="btn xs" data-act="w" data-k="${k}" data-d="-1" ${w ? '' : 'disabled'} aria-label="${b.job} 빼기">−</button><button class="btn xs" data-act="w" data-k="${k}" data-d="1" ${w < s && idlePop() > 0 ? '' : 'disabled'} aria-label="${b.job} 더하기">+</button></span></div>`;
  }
  if (q) {
    const p = clamp((G.gt - q.start) / (q.end - q.start), 0, 1);
    h += `<div class="building"><div class="bar"><div style="width:${(p * 100).toFixed(1)}%"></div></div><span class="small">공사 중 · ${dur(q.end - G.gt)} 남음</span></div>`;
  } else {
    const why = buildBlock(k), maxed = l >= maxLevel();
    if (maxed) h += `<div class="lockline">${why}</div>`;
    else {
      const c = buildCost(k, l), t = buildTime(k, l);
      h += `<button class="btn up" data-act="build" data-k="${k}" ${why ? 'disabled' : ''} title="${why ? esc(why) : ''}"><span class="upl">${l ? `${l + 1}단계로` : '짓기'}</span><span class="upc">${costHtml(c)}</span><span class="upt">⏱ ${dur(t)}</span></button>`;
    }
  }
  return h + `</div>`;
}

// ---------- 옆 패널 ----------
function panelPetition() {
  if (!G.petitions.length) {
    const left = G.nextPetition - G.gt;
    return `<div class="card note"><p>지금은 들어온 청원이 없습니다.</p><p class="muted small">다음 청원은 깨어 있는 시간으로 약 ${dur(left)} 뒤에 들어올 것입니다. 청원은 40분 동안 기다리며, 답하지 않으면 사라집니다.</p></div>`;
  }
  let h = '';
  for (const p of G.petitions) {
    const d = PETITIONS[p.type](p.data);
    h += `<div class="card pet"><div class="phead"><span class="picon">${d.icon}</span><div><h3>${esc(d.title)}</h3><span class="muted small">${dur(p.expires - G.gt)} 뒤 만료</span></div></div><p>${nl(d.text)}</p><div class="choices">${d.choices.map((c, i) => `<button class="btn sm${i === 0 ? ' primary' : ''}" data-act="pet" data-id="${p.id}" data-i="${i}" ${c.disabled ? 'disabled' : ''}>${esc(c.label)}</button>`).join('')}</div></div>`;
  }
  return h;
}
function panelTrade() {
  if (lvl('market') < 1) return `<div class="card note"><p>시장이 있어야 상단을 보낼 수 있습니다.</p><p class="muted small">시장은 남작령이 되면 지을 수 있습니다. 남는 물자를 이웃 도시에 팔아 금화를 벌 수 있습니다.</p></div>`;
  const T = UI.trade;
  if (G.rank < townDef(T.town).rank) T.town = 'river';
  const goods = GOODS.filter(g => g !== 'iron' || showIron());
  if (!goods.includes(T.good)) T.good = 'wood';
  T.amt = clamp(T.amt, 0, Math.min(caravanCap(), Math.floor(G.res[T.good])));
  let h = `<div class="card"><h3>길 위의 상단 <span class="muted small">${G.caravans.length} / ${caravanSlots()}</span></h3>`;
  if (!G.caravans.length) h += `<p class="muted small">지금 나가 있는 상단이 없습니다.</p>`;
  for (const c of G.caravans) {
    const d = townDef(c.town), p = clamp((G.gt - c.depart) / (c.back - c.depart), 0, 1);
    h += `<div class="cv"><div class="small">${RES_INFO[c.good].icon}${c.amt} → ${d.name} · ${c.sold ? (c.lost ? '도적을 만남' : `🪙${c.gold}을 받고 귀환 중`) : '가는 중'} · ${dur(c.back - G.gt)} 뒤 귀환</div><div class="bar"><div style="width:${(p * 100).toFixed(1)}%"></div></div></div>`;
  }
  h += `</div><div class="card"><h3>새 상단 보내기</h3><div class="label">행선지 <span class="muted">(시세: 금화/개)</span></div><div class="towns">`;
  for (const d of TOWNS) {
    const locked = G.rank < d.rank;
    h += `<button class="town${T.town === d.id ? ' on' : ''}" data-act="town" data-id="${d.id}" ${locked ? 'disabled' : ''}><div class="tn"><b>${d.name}</b><span class="muted small">${locked ? RANKS[d.rank].name + '부터' : `왕복 ${d.dist * 2}분${d.risk ? ` · 도적 ${Math.round(d.risk * 100)}%` : ''}`}</span></div>`;
    if (!locked) h += `<div class="prices">${goods.map(g => `<span class="${g === T.good ? 'hl' : ''}">${RES_INFO[g].icon}${price(d.id, g).toFixed(2)}</span>`).join('')}</div>`;
    h += `</button>`;
  }
  h += `</div><div class="label">실을 물건</div><div class="seg">${goods.map(g => `<button class="${T.good === g ? 'on' : ''}" data-act="good" data-g="${g}">${RES_INFO[g].icon} ${RES_INFO[g].name}</button>`).join('')}</div>`;
  h += `<div class="srow"><span>수량 <b class="cnt">${T.amt}</b> <span class="muted small">/ 최대 ${caravanCap()}</span></span><span class="stepper"><button class="btn xs" data-act="amt" data-d="-10">-10</button><button class="btn xs" data-act="amt" data-d="10">+10</button><button class="btn xs" data-act="amt" data-d="max">최대</button></span></div>`;
  const est = Math.round(T.amt * price(T.town, T.good));
  const why = caravanBlock(T.town, T.good, T.amt);
  h += `<div class="sendbar"><span class="small">예상 수입 <b class="gold">🪙${est}</b><br><span class="muted">도착할 때 시세로 팝니다</span></span><button class="btn primary" data-act="send" ${why ? 'disabled' : ''} title="${why ? esc(why) : ''}">출발</button></div>`;
  if (why && T.amt > 0) h += `<p class="muted small">${esc(why)}</p>`;
  return h + `</div>`;
}
function panelRank() {
  let h = `<div class="card"><h3>작위</h3><p class="muted small">금화를 바치고 영지를 키우면 왕도에서 더 높은 작위를 내립니다. 작위가 오르면 새 건물과 거래처가 열리고, 건물을 더 높이 올릴 수 있습니다.</p><ol class="ranks">`;
  RANKS.forEach((r, i) => {
    const cls = i < G.rank ? 'done' : i === G.rank ? 'cur' : '';
    const unlocks = BUILD_ORDER.filter(k => BUILDINGS[k].rank === i && i > 0).map(k => BUILDINGS[k].name)
      .concat(TOWNS.filter(t => t.rank === i && i > 0).map(t => t.name));
    h += `<li class="${cls}"><div><b>${r.name}</b> <span class="muted small">${r.title}</span></div>`;
    if (i > 0) h += `<div class="small">${i <= G.rank ? '받음' : `🪙${fmt(r.gold)} · 건물 총 ${r.levels}단계`}</div>`;
    h += `<div class="muted small">건물 최대 ${r.maxLvl}단계${unlocks.length ? ' · ' + unlocks.join(', ') : ''}${i === 2 || i === 4 ? ' · 공사 인부 +1' : ''}</div></li>`;
  });
  h += `</ol>`;
  const why = rankBlock();
  if (RANKS[G.rank + 1]) h += `<div class="sendbar"><span class="small">건물 총 단계 <b>${totalLevels()}</b> · 금화 <b>${fmt(G.res.gold)}</b></span><button class="btn primary" data-act="rank" ${why ? 'disabled' : ''}>${RANKS[G.rank + 1].title} 작위 받기</button></div>${why ? `<p class="muted small">${esc(why)}</p>` : ''}`;
  return h + `</div>`;
}
function panelLog() {
  const list = G.log.slice(-120).reverse();
  return `<div class="log">${list.map(e => `<div class="logitem k-${e.kind}"><div class="ldate">${kstStamp(e.t)}</div><div>${e.icon} ${esc(e.text)}</div></div>`).join('')}</div>`;
}
function hourOpts(sel) { let h = ''; for (let i = 0; i < 24; i++) h += `<option value="${i}" ${i === sel ? 'selected' : ''}>${String(i).padStart(2, '0')}:00</option>`; return h; }
function panelSettings() {
  const s = G.settings;
  return `<div class="card"><h3>잠드는 시간</h3><p class="muted small">한국 시간 기준으로 영지가 깨어 있는 시간을 정합니다. 깨어 있는 동안에만 생산과 공사, 상단, 청원이 진행됩니다.</p>
    <div class="hours"><label>깨어나는 시각 <select id="wake">${hourOpts(s.wake)}</select></label><label>잠드는 시각 <select id="sleep">${hourOpts(s.sleep)}</select></label></div>
    <p class="small">하루 ${(s.sleep - s.wake + 24) % 24 || 24}시간 동안 깨어 있습니다.</p></div>
    <div class="card"><h3>계절</h3><p class="muted small">영지의 풍경은 한국의 실제 날짜를 따라 바뀝니다. 다른 계절을 미리 볼 수도 있습니다. (생산에는 영향이 없습니다)</p>
    <label class="hours"><select id="season">${[['auto', `실제 날짜 따라 (지금 ${SEASON_NAMES[realSeason(Date.now())]})`], ['spring', '봄'], ['summer', '여름'], ['autumn', '가을'], ['winter', '겨울']].map(([v, n]) => `<option value="${v}" ${(s.season || 'auto') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div class="card"><h3>영지 기록</h3><p class="muted small">${syncNote()}</p><p class="small">${new Date(G.created).toLocaleDateString('ko-KR')}에 시작 · 완공 ${G.stats.built}회 · 상단 ${G.stats.caravans}회 · 무역 수입 🪙${fmt(G.stats.goldEarned)}</p>
    <button class="btn xs danger" data-act="reset">영지를 버리고 새로 시작</button></div>`;
}
function renderSide() {
  const n = G.petitions.length;
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === UI.tab));
  $('.tab[data-tab="petition"]').innerHTML = `청원${n ? ` <span class="badge">${n}</span>` : ''}`;
  const f = { petition: panelPetition, trade: panelTrade, rank: panelRank, log: panelLog, settings: panelSettings }[UI.tab];
  return f();
}

function setHtml(sel, key, html) {
  if (UI.last[key] === html) return;
  UI.last[key] = html;
  const el = $(sel), st = el.scrollTop;
  el.innerHTML = html;
  el.scrollTop = st;
}
function renderSceneAll() {
  const night = !awakeNow();
  const want = (G.settings.season && G.settings.season !== 'auto') ? G.settings.season : realSeason(Date.now());
  if (want !== SEASON) { SEASON = want; UI.sceneBg = false; UI.last.scene = null; }
  if (!UI.sceneBg) {
    $('#scene-bg').innerHTML = sceneBackground(); UI.sceneBg = true;
    $('#scene-fx').innerHTML = sceneWeather();
    const box = $('.scene-box'); // 좁은 화면에서는 성이 가운데 오도록
    if (box && box.scrollWidth > box.clientWidth) box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
  }
  const dyn = renderScene(night);
  if (UI.last.scene !== dyn) { UI.last.scene = dyn; $('#scene-dyn').innerHTML = dyn; }
  const wk = night ? '' : sceneWalkers();
  if (UI.last.walk !== wk) { UI.last.walk = wk; $('#scene-walk').innerHTML = wk; }
}
function renderAll() {
  renderTop();
  renderSceneAll();
  setHtml('#estate', 'estate', renderEstate());
  setHtml('#panel', 'panel', renderSide());
}

// ---------- 모달 ----------
function openModal(html, kind) {
  UI.modal = kind;
  $('#modal-card').innerHTML = html;
  $('#modal-card').className = 'modal-card ' + kind;
  $('#modal').hidden = false;
  $('#modal-card').scrollTop = 0;
}
function closeModal() { UI.modal = null; UI.confirmFn = null; $('#modal').hidden = true; markDirty(); }
function confirmBox(title, text, yes, fn) {
  openModal(`<h2>${esc(title)}</h2><p>${nl(text)}</p><div class="choices"><button class="btn danger" data-act="yes">${esc(yes)}</button><button class="btn" data-act="no">취소</button></div>`, 'confirm');
  UI.confirmFn = fn;
}
function rulesHtml() {
  return `<ul class="rules">
    <li><b>현실 시간으로 흘러갑니다.</b> 브라우저를 닫아도 영지는 계속 일합니다. 다시 들어오면 그동안의 일이 보고됩니다.</li>
    <li><b>밤에는 영지도 잠듭니다.</b> 한국 시간 밤 10시부터 오전 10시까지는 모든 것이 멈춥니다. 설정에서 바꿀 수 있습니다.</li>
    <li><b>틈날 때 들르십시오.</b> 공사는 몇 분에서 수십 분, 상단은 왕복 몇 분에서 30분쯤 걸립니다. 창고가 가득 차면 생산이 헛돌고, 청원은 40분이 지나면 사라집니다.</li>
    <li>영지민을 일자리에 배치하고, 건물을 올리고, 남는 물자를 팔아 금화를 모아 작위를 올리십시오.</li></ul>`;
}
function showStart() {
  if (!UI.setup) UI.setup = { estate: pick(ESTATE_PREFIX), lord: pick(LORD_NAMES) };
  const s = UI.setup;
  openModal(`<div class="crest"><svg class="emblem" viewBox="0 0 40 47" aria-hidden="true"><path d="M3,3 H37 V20 C37,32 28,40 20,44 C12,40 3,32 3,20 Z" fill="#7c2219" stroke="#c9a24a" stroke-width="2"/><path d="M12,32 V17 H15 V20 H18 V17 H22 V20 H25 V17 H28 V32 Z M18.5,32 V27 A1.5,1.5 0 0 1 21.5,27 V32 Z" fill="#e6c674" fill-rule="evenodd"/></svg></div><h1>변방의 영지</h1><p class="lead">왕도에서 멀리 떨어진 변방, 작은 땅 한 조각이 당신에게 맡겨졌습니다.</p>
    <div class="namecard"><div><span class="eyebrow">영지</span><b>${esc(s.estate)}</b></div><button class="btn xs" data-act="reroll-e">다른 이름</button></div>
    <div class="namecard"><div><span class="eyebrow">영주</span><b>${esc(s.lord)} 기사</b></div><button class="btn xs" data-act="reroll-l">다른 이름</button></div>
    ${rulesHtml()}
    <div class="choices"><button class="btn primary big" data-act="start">영지로 떠난다</button></div>`, 'start');
}
function showReport(sec, before, logFrom) {
  const after = {}; for (const k of RES_KEYS) after[k] = G.res[k] - before.res[k];
  const lines = G.log.slice(logFrom).filter(e => e.kind !== 'pop' && e.kind !== 'petition');
  const popD = G.pop - before.pop;
  let h = `<span class="eyebrow">집사의 보고</span><h2>자리를 비운 동안</h2><p class="muted center">영지가 깨어 있던 시간: <b>${dur(sec)}</b></p><div class="deltas">`;
  for (const k of RES_KEYS) {
    if (k === 'iron' && !showIron()) continue;
    const d = Math.round(after[k]);
    h += `<div><span>${RES_INFO[k].icon}</span><b class="${d < 0 ? 'neg' : d > 0 ? 'pos' : ''}">${d > 0 ? '+' : ''}${fmt(d)}</b><small>${RES_INFO[k].name}</small></div>`;
  }
  h += `<div><span>👥</span><b class="${popD < 0 ? 'neg' : popD > 0 ? 'pos' : ''}">${popD > 0 ? '+' : ''}${popD}</b><small>영지민</small></div></div>`;
  const full = GOODS.filter(g => (g !== 'iron' || showIron()) && G.res[g] >= storageCap() - 0.5).map(g => RES_INFO[g].name);
  if (full.length) h += `<p class="warnline">창고가 가득 차서 ${full.join(', ')} 생산이 헛돌고 있습니다.</p>`;
  if (G.petitions.length) h += `<p class="center"><b>청원 ${G.petitions.length}건</b>이 답을 기다리고 있습니다.</p>`;
  if (lines.length) h += `<div class="log">${lines.slice(-12).map(e => `<div class="logitem"><div class="ldate">${kstStamp(e.t)}</div><div>${e.icon} ${esc(e.text)}</div></div>`).join('')}</div>`;
  else h += `<p class="muted center">특별한 일은 없었습니다.</p>`;
  h += `<div class="choices"><button class="btn primary" data-act="no">영지를 둘러본다</button></div>`;
  openModal(h, 'report');
}

// ---------- 입력 ----------
function handle(act, ds, el) {
  switch (act) {
    case 'tab': UI.tab = ds.tab; $('#panel').scrollTop = 0; break;
    case 'focus': {
      if (ds.k === 'rank') { UI.tab = 'rank'; break; }
      const c = document.getElementById('card-' + ds.k);
      if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
      return;
    }
    case 'w': setWorkers(ds.k, +ds.d); break;
    case 'build': { const r = startBuild(ds.k); if (r !== true) toast(r, 'bad'); else toast(`${BUILDINGS[ds.k].name} 공사를 시작했습니다.`); break; }
    case 'pet': answerPetition(+ds.id, +ds.i); break;
    case 'town': UI.trade.town = ds.id; break;
    case 'good': UI.trade.good = ds.g; UI.trade.amt = Math.min(caravanCap(), Math.floor(G.res[ds.g])); break;
    case 'amt': UI.trade.amt = ds.d === 'max' ? caravanCap() : UI.trade.amt + +ds.d; break;
    case 'send': { const T = UI.trade; const r = sendCaravan(T.town, T.good, T.amt); if (r !== true) toast(r, 'bad'); else toast(`상단이 ${townDef(T.town).name}(으)로 떠났습니다.`); break; }
    case 'rank': { const r = rankUp(); if (r !== true) toast(r, 'bad'); break; }
    case 'reset': confirmBox('영지를 버리시겠습니까?', '지금까지의 영지가 모두 사라지고 처음부터 시작합니다. 계정에 저장된 영지도 함께 지워집니다.', '새로 시작', () => { clearSave(); cloudClear(); G = null; UI.setup = null; UI.last = {}; showStart(); }); return;
    case 'yes': { const fn = UI.confirmFn; closeModal(); if (fn) fn(); return; }
    case 'no': closeModal(); break;
    case 'reroll-e': UI.setup.estate = pick(ESTATE_PREFIX); showStart(); return;
    case 'reroll-l': UI.setup.lord = pick(LORD_NAMES); showStart(); return;
    case 'start':
      if (CLOUD.status === 'loading') { toast('계정에 저장된 영지가 있는지 확인하는 중입니다. 잠시만 기다려 주십시오.'); return; }
      newGame(UI.setup.estate, UI.setup.lord); closeModal(); UI.last = {}; break;
  }
  if (G) commit();
  markDirty();
  if (G && !UI.ptr) { DIRTY = false; renderAll(); }
}
// 플레이어가 무언가를 바꿨을 때: 이 기기와 계정에 저장
function commit() { G.rev = Math.max(G.rev || 0, CLOUD.seenRev) + 1; G.savedAt = Date.now(); saveGame(); cloudSaveSoon(); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) handle(b.dataset.act, b.dataset, b);
});
document.addEventListener('change', e => {
  if (G && e.target.id === 'season') { G.settings.season = e.target.value; commit(); markDirty(); return; }
  if (!G || (e.target.id !== 'wake' && e.target.id !== 'sleep')) return;
  update(Date.now()); // 바꾸기 전까지의 시간은 이전 설정으로 계산
  G.settings[e.target.id] = +e.target.value;
  commit(); markDirty();
});
document.addEventListener('pointerdown', () => { UI.ptr = true; });
document.addEventListener('pointerup', () => setTimeout(() => { UI.ptr = false; }, 0));
document.addEventListener('pointercancel', () => { UI.ptr = false; });

// ---------- 시간 진행 ----------
// 밀린 시간이 2분 이상이면 보고서를 띄웁니다
function catchUp() {
  if (!G) return;
  if (UI.modal === 'report') return;
  const before = { res: { ...G.res }, pop: G.pop }, logFrom = G.log.length;
  const sec = update(Date.now());
  if (sec >= 120 && !UI.modal) showReport(sec, before, logFrom);
  saveGame();
}
let saveTick = 0;
function tick() {
  if (!G) return;
  update(Date.now());
  if (++saveTick % 10 === 0) saveGame();
  markDirty();
  if (DIRTY && !UI.ptr) { DIRTY = false; renderAll(); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { catchUp(); markDirty(); } else saveGame(); });
window.addEventListener('pagehide', saveGame);

if (loadGame()) { catchUp(); renderAll(); } else showStart();
loadArt(() => { UI.last.scene = null; markDirty(); if (G) renderAll(); });
setInterval(tick, 1000);
initCloud();
