'use strict';
// =====================================================
//  왕관 없는 땅 - 화면 그리기와 입력 처리
// =====================================================

const UI = {
  inGame: false, tab: 'village', sel: null, from: null,
  send: { spear: 0, archer: 0, cav: 0 }, mission: 'conquer',
  modal: null, confirmFn: null, logFilter: 'all', setup: null, prevSpeed: 1,
  armyEls: new Map(), ptr: false, lastPanel: '', lastVil: '',
};
const $ = s => document.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.floor(n).toLocaleString('ko-KR');
const costHtml = c => RES.filter(r => c[r]).map(r => `<span class="cost">${RES_INFO[r].icon}${c[r]}</span>`).join('');
const nl = s => esc(s).replace(/\n/g, '<br>');
const TXT = '︎'; // 문장 기호를 이모지가 아닌 글자 모양으로 표시

// ---------- 방패 문장 ----------
const SHIELD_PATH = 'M3,3 H37 V20 C37,32 28,40 20,44 C12,40 3,32 3,20 Z';
function shieldSvg(t, cls) {
  return `<svg class="shield ${cls || ''}" viewBox="0 0 40 47" aria-hidden="true"><path d="${SHIELD_PATH}" fill="${t.color}" class="sh-body"/><path d="M7,7 H33 V20 C33,29 26,35 20,38.5 C14,35 7,29 7,20 Z" class="sh-inner"/><text x="20" y="22" class="sh-sigil">${t.emoji}${TXT}</text></svg>`;
}

// ---------- 알림 ----------
function toast(text, cls) {
  const box = $('#toasts');
  const d = document.createElement('div');
  d.className = 'toast ' + (cls || '');
  d.textContent = text;
  box.appendChild(d);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, 4500);
}
onLog = e => { if (UI.inGame && (e.imp >= 2 || e.mine)) toast(e.text, e.mine ? 'mine' : ''); };

// ---------- 지도 ----------
function decoSvg(d) {
  const { x, y } = d, s = d.s / 22;
  switch (d.i) {
    case 'tree': return `<g transform="translate(${x},${y}) scale(${s})"><path class="ink-l" d="M0,10 V2"/><circle class="m-tree" cx="0" cy="-3" r="7"/></g>`;
    case 'pine': return `<g transform="translate(${x},${y}) scale(${s})"><path class="ink-l" d="M0,11 V6"/><path class="m-tree" d="M0,-12 L7,6 H-7 Z"/></g>`;
    case 'mount': return `<g transform="translate(${x},${y}) scale(${s * 1.4})"><path class="m-mount" d="M-16,8 L-5,-10 L2,0 L7,-6 L16,8 Z"/><path class="ink-l" d="M-5,-10 L-3,-2 M-7,-4 L-4,4 M7,-6 L8,0"/></g>`;
    case 'hill': return `<g transform="translate(${x},${y}) scale(${s * 1.3})"><path class="ink-l" d="M-14,6 Q0,-10 14,6"/><path class="ink-l" d="M-6,6 Q0,-1 6,6"/></g>`;
    default: return `<g transform="translate(${x},${y}) scale(${s})"><path class="ink-l thin" d="M-6,4 L-4,-2 M-2,4 L0,-4 M2,4 L4,-1"/></g>`;
  }
}
function buildMap() {
  const svg = $('#map');
  let h = `<defs>
    <radialGradient id="vignette" cx="50%" cy="50%" r="72%"><stop offset="60%" stop-color="#5a3d1e" stop-opacity="0"/><stop offset="100%" stop-color="#4a2f14" stop-opacity=".55"/></radialGradient>
    <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .24  0 0 0 0 .12  0 0 0 .09 0"/></filter>
  </defs>`;
  h += `<rect class="m-bg" x="0" y="0" width="${MAP_W}" height="${MAP_H}"/>`;
  h += `<rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" filter="url(#rough)"/>`;
  for (const l of G.lakes) h += `<ellipse class="m-lake" cx="${l.x}" cy="${l.y}" rx="${l.rx}" ry="${l.ry}"/><ellipse class="m-lake-line" cx="${l.x}" cy="${l.y}" rx="${l.rx - 7}" ry="${l.ry - 6}"/>`;
  h += `<g id="L-terr"></g>`;
  for (const [a, b] of G.roads) {
    const A = G.villages[a], B = G.villages[b];
    const mx = (A.x + B.x) / 2 + (B.y - A.y) * 0.1, my = (A.y + B.y) / 2 - (B.x - A.x) * 0.1;
    h += `<path class="m-road" d="M${A.x},${A.y} Q${mx.toFixed(0)},${my.toFixed(0)} ${B.x},${B.y}"/>`;
  }
  for (const d of G.deco) h += decoSvg(d);
  // 나침반
  h += `<g class="m-compass" transform="translate(${MAP_W - 62},${MAP_H - 66})"><circle r="30"/><path d="M0,-38 L6,-6 L0,0 L-6,-6 Z" class="c-n"/><path d="M0,38 L6,6 L0,0 L-6,6 Z"/><path d="M-38,0 L-6,-6 L0,0 L-6,6 Z"/><path d="M38,0 L6,-6 L0,0 L6,6 Z"/><text y="-44">N</text></g>`;
  h += `<rect class="m-frame" x="6" y="6" width="${MAP_W - 12}" height="${MAP_H - 12}"/>`;
  h += `<g id="L-lines"></g><g id="L-vil"></g><g id="L-army"></g>`;
  h += `<rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="url(#vignette)" pointer-events="none"/>`;
  svg.innerHTML = h;
  UI.armyEls.clear();
  UI.lastVil = '';
}
const HUT = 'M-9,10 V0 L0,-9 L9,0 V10 Z';
const TOWER = 'M-6,10 V-6 H-8 V-12 H-5 V-9 H-2 V-12 H2 V-9 H5 V-12 H8 V-6 H6 V10 Z';
const CASTLE = 'M-13,10 V-3 H-15 V-9 H-12 V-6 H-10 V-9 H-7 V-3 H-5 V-1 H5 V-3 H7 V-9 H10 V-6 H12 V-9 H15 V-3 H13 V10 Z';
const KEEP = 'M-4,10 V-9 H-6 V-15 H-3 V-12 H-1 V-15 H1 V-12 H3 V-15 H6 V-9 H4 V10 Z';
const DOOR = 'M-2.5,10 V5 A2.5,2.5 0 0 1 2.5,5 V10 Z';
function renderVillages() {
  const incoming = new Set(G.armies.filter(a => a.type !== 'return' && a.type !== 'move' && a.owner !== G.playerId &&
    G.villages[a.to].owner === G.playerId).map(a => a.to));
  let terr = '', vil = '';
  for (const v of G.villages) if (v.owner >= 0) terr += `<circle class="m-terr" cx="${v.x}" cy="${v.y}" r="74" fill="${T(v.owner).color}"/>`;
  for (const v of G.villages) {
    const t = v.owner >= 0 ? T(v.owner) : null;
    const lvl = BUILD_ORDER.reduce((s, k) => s + v.b[k], 0);
    const mine = t && t.isPlayer;
    let icon;
    if (!t || lvl < 10) icon = `<path class="v-bld" d="${HUT}"/>`;
    else if (lvl < 18) icon = `<path class="v-bld" d="${TOWER}"/>`;
    else if (lvl < 30) icon = `<path class="v-bld" d="${CASTLE}"/>`;
    else icon = `<path class="v-bld" d="${CASTLE}"/><path class="v-bld" d="${KEEP}"/>`;
    vil += `<g class="vil${mine ? ' mine' : ''}${UI.sel === v.id ? ' sel' : ''}" data-vid="${v.id}" transform="translate(${v.x},${v.y})" tabindex="0" role="button" aria-label="${esc(v.name)}">`;
    if (UI.sel === v.id) vil += `<circle r="36" class="v-selring"/>`;
    if (incoming.has(v.id)) vil += `<circle r="31" class="v-danger"/>`;
    vil += `<circle r="23" class="v-base${t ? '' : ' barb'}" style="${t ? `stroke:${t.color}` : ''}"/>`;
    vil += `<g transform="translate(0,1)">${icon}<path class="v-door" d="${DOOR}"/></g>`;
    if (t) vil += `<g transform="translate(13,-34) scale(.55)"><path d="${SHIELD_PATH}" fill="${t.color}" class="v-shield"/><text x="20" y="22" class="v-sigil">${t.emoji}${TXT}</text></g>`;
    if (v.capital && t) vil += `<text class="v-crown" x="-17" y="-20">♛${TXT}</text>`;
    const label = v.name + (mine ? ` · ${sumUnits(v.units)}` : '');
    const w = label.length * 12.5 + 18;
    vil += `<g transform="translate(0,39)"><rect class="v-label-bg" x="${-w / 2}" y="-10" width="${w}" height="20" rx="3"/><text class="v-label" y="1">${esc(label)}</text></g></g>`;
  }
  const html = terr + '|' + vil;
  if (html === UI.lastVil) return;
  UI.lastVil = html;
  $('#L-terr').innerHTML = terr;
  $('#L-vil').innerHTML = vil;
}
function renderArmies() {
  const layer = $('#L-army'), lines = $('#L-lines');
  if (!layer) return;
  const seen = new Set();
  for (const a of G.armies) {
    seen.add(a.id);
    const from = G.villages[a.from], to = G.villages[a.to];
    let e = UI.armyEls.get(a.id);
    if (!e) {
      const t = T(a.owner);
      const hostile = a.owner !== G.playerId && to.owner === G.playerId && a.type !== 'return' && a.type !== 'move';
      const line = document.createElementNS(NS, 'line');
      line.setAttribute('class', 'a-line' + (hostile ? ' hostile' : ''));
      if (!hostile) line.style.stroke = t.color;
      lines.appendChild(line);
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'army' + (hostile ? ' hostile' : ''));
      g.innerHTML = `<path d="M-1,-24 V-6" class="a-pole"/><path d="M-1,-24 L13,-20 L-1,-15 Z" fill="${t.color}" class="a-flag"/><circle r="10" fill="${t.color}" class="a-body"/><text class="a-sigil" y="1">${t.emoji}${TXT}</text>`;
      layer.appendChild(g);
      e = { g, line };
      UI.armyEls.set(a.id, e);
    }
    const p = clamp((G.time - a.depart) / (a.arrive - a.depart), 0, 1);
    const x = from.x + (to.x - from.x) * p, y = from.y + (to.y - from.y) * p;
    e.g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
    e.line.setAttribute('x1', x.toFixed(1)); e.line.setAttribute('y1', y.toFixed(1));
    e.line.setAttribute('x2', to.x); e.line.setAttribute('y2', to.y);
  }
  for (const [id, e] of UI.armyEls) if (!seen.has(id)) { e.g.remove(); e.line.remove(); UI.armyEls.delete(id); }
}

// ---------- 상단 바 ----------
function renderTop() {
  const p = player(), pr = tribeProd(p);
  $('#res').innerHTML = RES.map(r => `<div class="res" title="${RES_INFO[r].name}"><span class="ri">${RES_INFO[r].icon}</span><span class="rn">${RES_INFO[r].name}</span><b>${fmt(p.res[r])}</b><small>+${Math.round(pr[r])}</small></div>`).join('');
  const s = Math.floor((G.day % YEAR_DAYS) / SEASON_DAYS);
  $('#date').innerHTML = `<small>왕관 없는 시대</small> ${Math.floor(G.day / YEAR_DAYS) + 1}년 ${SEASONS[s]} ${(G.day % SEASON_DAYS) + 1}일`;
  document.querySelectorAll('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.s === G.speed));
}

// ---------- 공통 조각 ----------
const traitChips = ts => ts.map(k => `<span class="chip" title="${esc(TRAITS[k].desc)}">${TRAITS[k].name}</span>`).join('');
function leaderCard(t) {
  const l = t.leader;
  return `<div class="card leader">${shieldSvg(t)}<div class="linfo">
    <div class="eyebrow">${esc(t.name)} 영주 · ${dateStr(l.since)} 즉위</div>
    <div class="lname">${esc(leaderTitle(t))} <span class="muted">${l.age}세</span></div>
    <div class="traits">${traitChips(l.traits)}</div></div></div>`;
}
function relStatus(t) {
  if (atWar(G.playerId, t.id)) return `<span class="chip bad">전쟁 중</span>`;
  if (sameAlliance(G.playerId, t.id)) return `<span class="chip good">맹우</span>`;
  return `<span class="chip">평화</span>`;
}

// ---------- 패널: 영지 ----------
function panelVillage() {
  if (UI.sel == null) return panelOverview();
  const v = G.villages[UI.sel];
  return v.owner === G.playerId ? panelMyVillage(v) : panelTarget(v);
}
function panelOverview() {
  const p = player(), vs = tribeVillages(p.id);
  let h = leaderCard(p);
  h += `<div class="card"><h3>영지 ${vs.length}곳</h3><div class="list">`;
  for (const v of vs) h += `<button class="row-btn" data-act="sel" data-vid="${v.id}"><span>${v.capital ? '♛' + TXT + ' ' : ''}${esc(v.name)}</span><span class="muted small">병력 ${sumUnits(v.units)} / ${villageCap(v)}</span></button>`;
  h += `</div></div>`;
  const threats = G.armies.filter(a => a.owner !== p.id && a.type !== 'return' && a.type !== 'move' && G.villages[a.to].owner === p.id);
  if (threats.length) {
    h += `<div class="card danger-card"><h3>접근 중인 적군</h3>`;
    for (const a of threats) h += `<div class="small">${esc(T(a.owner).name)} → ${esc(G.villages[a.to].name)} · 병력 ${sumUnits(a.units)} · ${Math.max(0, Math.ceil(a.arrive - G.time))}일 후</div>`;
    h += `</div>`;
  }
  const mine = G.armies.filter(a => a.owner === p.id);
  if (mine.length) {
    h += `<div class="card"><h3>행군 중인 아군</h3>`;
    const label = { conquer: '점령', raid: '약탈', move: '이동', return: '귀환' };
    for (const a of mine) h += `<div class="small">[${label[a.type]}] ${esc(G.villages[a.to].name)} · ${unitsStr(a.units)} · ${Math.max(0, Math.ceil(a.arrive - G.time))}일 후</div>`;
    h += `</div>`;
  }
  h += `<p class="hint">지도에서 영지를 선택하십시오. 점선 테두리의 영지는 주인 없는 땅이라 병력을 보내 차지할 수 있습니다.</p>`;
  return h;
}
function panelMyVillage(v) {
  const t = player();
  let h = `<div class="vhead"><button class="btn xs" data-act="desel">← 목록</button><div class="eyebrow">${v.capital ? '수도' : '영지'}</div><h2>${esc(v.name)}</h2>
    <div class="muted small">병력 ${sumUnits(v.units)} / ${villageCap(v)} · 성벽 ${v.b.wall}단계</div></div>`;
  h += `<div class="card"><h3>건물</h3>`;
  for (const k of BUILD_ORDER) {
    const b = BUILDINGS[k], lvl = v.b[k], max = lvl >= MAX_LEVEL, c = buildCost(k, lvl), ok = !max && canAfford(t.res, c);
    const eff = b.res ? `하루 +${prodRate(lvl)}${max ? '' : ` → ${prodRate(lvl + 1)}`}` : k === 'barracks' ? `주둔 한도 ${villageCap(v)}` : `방어 +${lvl * 12}%`;
    h += `<div class="brow"><div class="bicon">${b.icon}</div><div class="binfo"><b>${b.name}</b> <span class="lv">${lvl}단계</span>
      <div class="muted small">${b.desc} · ${eff}</div></div>
      <button class="btn sm up" data-act="up" data-k="${k}" ${ok ? '' : 'disabled'}>${max ? '최고 단계' : costHtml(c)}</button></div>`;
  }
  h += `</div><div class="card"><h3>병력 징집</h3>`;
  for (const k of UNIT_KEYS) {
    const u = UNITS[k], locked = v.b.barracks < u.req, m = maxTrainable(t, v, k);
    h += `<div class="brow${locked ? ' locked' : ''}"><div class="bicon">${u.icon}</div><div class="binfo"><b>${u.name}</b> <span class="lv">${v.units[k]}명</span>
      <div class="muted small">공격 ${u.atk} · 방어 ${u.def} · ${u.desc}</div><div class="small">${costHtml(u.cost)}</div></div>`;
    if (locked) h += `<div class="muted small lockmsg">병영 ${u.req}단계 필요</div>`;
    else h += `<div class="tbtns"><button class="btn xs" data-act="train" data-k="${k}" data-n="1" ${m >= 1 ? '' : 'disabled'}>+1</button><button class="btn xs" data-act="train" data-k="${k}" data-n="5" ${m >= 1 ? '' : 'disabled'}>+5</button><button class="btn xs" data-act="train" data-k="${k}" data-n="max" ${m >= 1 ? '' : 'disabled'}>최대 ${m}</button></div>`;
    h += `</div>`;
  }
  h += `</div>`;
  if (tribeVillages(t.id).length > 1) h += sendForm(v, 'move');
  h += `<p class="hint">다른 영지를 선택해 공격하거나, 주인 없는 땅을 차지하십시오.</p>`;
  return h;
}
function panelTarget(v) {
  const p = player(), t = v.owner >= 0 ? T(v.owner) : null;
  let h = `<div class="vhead"><button class="btn xs" data-act="desel">← 목록</button><div class="eyebrow">${t ? esc(t.name) + ' 영지' : '주인 없는 땅'}</div><h2>${esc(v.name)}</h2>`;
  h += t ? `<div class="chips">${relStatus(t)}</div>` : `<div class="muted small">유랑민이 지키고 있습니다. 차지하면 우리 영지가 됩니다.</div>`;
  h += `</div><div class="card"><h3>정찰 보고</h3><div class="intel">${UNIT_KEYS.map(k => `<span>${UNITS[k].icon} ${UNITS[k].name} <b>${v.units[k]}</b></span>`).join('')}<span>🏰 성벽 <b>${v.b.wall}</b>단계</span></div></div>`;
  if (t) h += `<div class="card leader-mini">${shieldSvg(t, 'sm')}<div><div><b>${esc(leaderTitle(t))}</b> <span class="muted small">${t.leader.age}세</span></div><div class="traits">${traitChips(t.leader.traits)}</div></div><button class="btn xs" data-act="tab" data-tab="diplo">외교 →</button></div>`;
  if (t && sameAlliance(p.id, t.id)) h += `<div class="card note">같은 동맹의 가문이라 공격할 수 없습니다.</div>`;
  else if (t && !atWar(p.id, t.id)) h += `<div class="card note"><p>지금은 평화 상태입니다. 공격하려면 먼저 선전포고해야 합니다.</p><button class="btn danger sm" data-act="war" data-tid="${t.id}">선전포고</button></div>`;
  else h += sendForm(v, 'attack');
  return h;
}
function sendForm(target, mode) {
  const p = player();
  const srcs = tribeVillages(p.id).filter(x => x.id !== target.id).sort((a, b) => dist(a, target) - dist(b, target));
  if (!srcs.length) return `<div class="card note">병력을 보낼 영지가 없습니다.</div>`;
  if (UI.from == null || !srcs.some(s => s.id === UI.from)) UI.from = srcs[0].id;
  const src = G.villages[UI.from];
  for (const k of UNIT_KEYS) UI.send[k] = clamp(UI.send[k], 0, src.units[k]);
  let h = `<div class="card send"><h3>${mode === 'move' ? '이 영지로 병력 이동' : '출정'}</h3>`;
  h += `<div class="label">출발 영지</div><div class="srcs">` + srcs.map(s => `<button class="src${s.id === UI.from ? ' on' : ''}" data-act="from" data-vid="${s.id}">${esc(s.name)}<small>병력 ${sumUnits(s.units)} · ${Math.ceil(dist(s, target) / 45)}일 거리</small></button>`).join('') + `</div>`;
  for (const k of UNIT_KEYS) {
    h += `<div class="srow"><span class="sname">${UNITS[k].icon} ${UNITS[k].name}<small> / ${src.units[k]}</small></span>
      <span class="stepper"><button class="btn xs" data-act="cnt" data-k="${k}" data-d="-5">-5</button><button class="btn xs" data-act="cnt" data-k="${k}" data-d="-1">−</button><b class="cnt">${UI.send[k]}</b><button class="btn xs" data-act="cnt" data-k="${k}" data-d="1">+</button><button class="btn xs" data-act="cnt" data-k="${k}" data-d="all">전부</button></span></div>`;
  }
  const total = sumUnits(UI.send);
  if (mode === 'attack') {
    h += `<div class="label">임무</div><div class="seg"><button class="${UI.mission === 'conquer' ? 'on' : ''}" data-act="mission" data-m="conquer">점령</button><button class="${UI.mission === 'raid' ? 'on' : ''}" data-act="mission" data-m="raid">약탈</button></div>`;
    h += `<div class="muted small">${UI.mission === 'conquer' ? '승리하면 영지를 차지하고 살아남은 병력이 그곳에 주둔합니다.' : '승리하면 물자를 빼앗아 귀환합니다.'}</div>`;
    if (total) {
      const r = battle(UI.send, target.units, target.b.wall), ratio = r.A / r.D;
      const f = ratio > 1.5 ? ['good', '승리가 확실합니다'] : ratio > 1.1 ? ['good', '우세합니다'] : ratio > 0.9 ? ['warn', '승패를 알 수 없습니다'] : ['bad', '패배할 것입니다'];
      const loss = r.attWin ? Math.round(Math.pow(r.D / r.A, 1.5) * 100) : 100;
      h += `<div class="forecast ${f[0]}"><b>참모의 판단: ${f[1]}</b><span class="small">공격력 ${Math.round(r.A)} 대 방어력 ${Math.round(r.D)} · 예상 손실 ${loss}%</span></div>`;
    }
  }
  const days = total ? Math.ceil(travelDays(src, target, UI.send)) : 0;
  h += `<div class="sendbar"><span class="small">${total ? `행군 ${days}일` : '보낼 병력을 정하십시오'}</span><button class="btn primary" data-act="go" data-mode="${mode}" ${total ? '' : 'disabled'}>${mode === 'move' ? '이동 명령' : '출정 명령'}</button></div></div>`;
  return h;
}

// ---------- 패널: 외교 ----------
function panelDiplo() {
  const p = player();
  let h = leaderCard(p);
  const others = G.tribes.filter(t => !t.isPlayer).sort((a, b) => (b.alive - a.alive) || getRel(p.id, b.id) - getRel(p.id, a.id));
  for (const t of others) {
    if (!t.alive) { h += `<div class="card tribe dead">${shieldSvg(t, 'sm')}<div><b>${esc(t.name)}</b><div class="muted small">멸문한 가문</div></div></div>`; continue; }
    const r = Math.round(getRel(p.id, t.id)), rl = relLabel(r), al = allianceOf(t.id);
    const sr = tribeStrength(t.id) / Math.max(1, tribeStrength(p.id));
    const sLabel = sr > 1.6 ? '압도적' : sr > 1.15 ? '우리보다 강함' : sr > 0.85 ? '대등' : sr > 0.5 ? '우리보다 약함' : '미약함';
    const foes = enemiesOf(t.id).filter(x => x !== p.id).map(x => T(x).name).join(', ');
    h += `<div class="card tribe"><div class="thead">${shieldSvg(t, 'sm')}<div class="tinfo">
      <div><b>${esc(t.name)}</b> <span class="muted small">영지 ${tribeVillages(t.id).length} · 군세 ${sLabel}</span></div>
      <div class="small">영주 ${esc(leaderTitle(t))} (${t.leader.age}세)</div></div></div>
      <div class="traits">${traitChips(t.leader.traits)}</div>
      <div class="relrow"><span class="small rel ${rl.cls}">${rl.name} ${r > 0 ? '+' : ''}${r}</span><div class="relbar"><div class="relfill ${r < 0 ? 'neg' : 'pos'}" style="left:${r < 0 ? 50 + r / 2 : 50}%;width:${Math.abs(r) / 2}%"></div></div></div>
      <div class="chips">${relStatus(t)}${al ? `<span class="chip">${al.emblem}${TXT} ${esc(al.name)}${al.leader === t.id ? ' 맹주' : ''}</span>` : ''}${foes ? `<span class="chip bad">교전: ${esc(foes)}</span>` : ''}</div>
      <div class="dactions">${diploButtons(t)}</div></div>`;
  }
  return h;
}
function diploButtons(t) {
  const p = player(), war = atWar(p.id, t.id);
  let h = '';
  if (!war) h += `<button class="btn xs" data-act="gift" data-tid="${t.id}">예물 ${costHtml(GIFT_COST)}</button>`;
  if (!war) h += `<button class="btn xs" data-act="marry" data-tid="${t.id}">혼약 <span class="cost">🌾80</span></button>`;
  const kind = allianceActionKind(t.id);
  if (!war && kind) h += `<button class="btn xs" data-act="ally" data-tid="${t.id}">${{ found: '맹약 제안', request: '그 동맹에 가입 청원', invite: '우리 동맹에 초대' }[kind]}</button>`;
  if (war) h += `<button class="btn xs" data-act="peace" data-tid="${t.id}">화친 제안 <span class="muted">(수락 가능성 ${peaceChanceLabel(t.id)})</span></button>`;
  else h += `<button class="btn xs danger" data-act="war" data-tid="${t.id}">선전포고</button>`;
  return h;
}

// ---------- 패널: 동맹 ----------
function panelAlliance() {
  const p = player(), pal = allianceOf(p.id);
  let h = `<div class="card"><h3>우리의 동맹</h3>`;
  if (pal) {
    h += `<div class="alname">${pal.emblem}${TXT} ${esc(pal.name)}</div><div class="muted small">${dateStr(pal.founded)} 결성 · 맹주 ${esc(T(pal.leader).name)}</div><div class="list">`;
    for (const m of pal.members) {
      const t = T(m), r = Math.round(getRel(p.id, m));
      h += `<div class="mrow"><span>${shieldSvg(t, 'xs')} ${esc(t.name)}${pal.leader === m ? ' <span class="chip">맹주</span>' : ''}</span><span class="muted small">${t.isPlayer ? '우리 가문' : `${relLabel(r).name} ${r > 0 ? '+' : ''}${r}`}</span></div>`;
    }
    h += `</div><button class="btn xs danger" data-act="leaveal">동맹 탈퇴</button>`;
  } else h += `<p class="muted small">아직 어느 동맹에도 속해 있지 않습니다. 외교 탭에서 관계가 좋은 가문에 맹약을 제안하거나, 초대를 기다리십시오.</p>`;
  h += `</div><div class="card"><h3>이 땅의 동맹들</h3>`;
  if (!G.alliances.length) h += `<p class="muted small">아직 맺어진 동맹이 없습니다. 가문들이 서로를 저울질하는 중입니다.</p>`;
  for (const al of G.alliances) {
    const vcount = al.members.reduce((s, m) => s + tribeVillages(m).length, 0);
    const foes = new Set(); for (const m of al.members) for (const e of enemiesOf(m)) if (!al.members.includes(e)) foes.add(e);
    h += `<div class="alcard"><div class="alname">${al.emblem}${TXT} ${esc(al.name)}</div>
      <div class="small">${al.members.map(m => `${esc(T(m).name)}${al.leader === m ? '(맹주)' : ''}`).join(' · ')}</div>
      <div class="muted small">${dateStr(al.founded)} 결성 · 영지 ${vcount}곳${foes.size ? ` · 교전 상대: ${[...foes].map(e => esc(T(e).name)).join(', ')}` : ''}</div></div>`;
  }
  h += `</div><div class="card"><h3>진행 중인 전쟁</h3>`;
  const wars = Object.entries(G.wars);
  if (!wars.length) h += `<p class="muted small">지금은 온 땅이 평온합니다.</p>`;
  for (const [k, w] of wars) {
    const [a, b] = k.split('-').map(Number);
    h += `<div class="small warrow">${esc(T(a).name)} <b>${w.sc[a] || 0}</b> : <b>${w.sc[b] || 0}</b> ${esc(T(b).name)} <span class="muted">· ${G.day - w.start}일째</span></div>`;
  }
  h += `</div>`;
  return h;
}

// ---------- 패널: 연대기 ----------
const LOG_FILTERS = { all: '전체', mine: '우리 가문', war: '전쟁', diplo: '외교', leader: '영주' };
function panelChron() {
  let h = `<div class="seg filters">` + Object.entries(LOG_FILTERS).map(([k, n]) => `<button class="${UI.logFilter === k ? 'on' : ''}" data-act="filter" data-f="${k}">${n}</button>`).join('') + `</div>`;
  const f = UI.logFilter;
  const list = G.log.filter(e => f === 'all' || (f === 'mine' && e.mine) || (f === 'war' && (e.kind === 'war' || e.kind === 'battle')) ||
    (f === 'diplo' && (e.kind === 'diplo' || e.kind === 'alliance')) || (f === 'leader' && e.kind === 'leader')).slice(-150).reverse();
  if (!list.length) h += `<p class="muted small">아직 기록된 일이 없습니다.</p>`;
  h += `<div class="log">`;
  for (const e of list) h += `<div class="logitem imp${e.imp}${e.mine ? ' mine' : ''}"><div class="ldate">${dateStr(e.day)} ${(e.day % SEASON_DAYS) + 1}일</div><div>${esc(e.text)}</div></div>`;
  return h + `</div>`;
}

function renderPanel() {
  const box = $('#panel');
  let h;
  if (UI.tab === 'diplo') h = panelDiplo();
  else if (UI.tab === 'alliance') h = panelAlliance();
  else if (UI.tab === 'chron') h = panelChron();
  else h = panelVillage();
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === UI.tab));
  const pend = G.armies.some(a => a.owner !== G.playerId && a.type !== 'return' && a.type !== 'move' && G.villages[a.to].owner === G.playerId);
  $('.tab[data-tab="village"]').classList.toggle('alert', pend);
  if (h === UI.lastPanel) return;
  UI.lastPanel = h;
  const st = box.scrollTop;
  box.innerHTML = h;
  box.scrollTop = st;
}
function renderAll() { renderTop(); renderVillages(); renderPanel(); }

// ---------- 모달 ----------
function openModal(html, kind) {
  UI.modal = kind;
  $('#modal-card').innerHTML = html;
  $('#modal-card').className = 'modal-card ' + kind;
  $('#modal').hidden = false;
  $('#modal-card').scrollTop = 0;
  const first = $('#modal-card').querySelector('button:not([disabled])');
  if (first && kind !== 'start') first.focus({ preventScroll: true });
}
function closeModal() { UI.modal = null; UI.confirmFn = null; $('#modal').hidden = true; markDirty(); }
function confirmBox(title, text, yesLabel, fn) {
  UI.modal = null;
  openModal(`<div class="seal">!</div><h2>${esc(title)}</h2><p>${nl(text)}</p><div class="choices"><button class="btn danger" data-act="yes">${esc(yesLabel)}</button><button class="btn" data-act="no">취소</button></div>`, 'confirm');
  UI.confirmFn = fn;
}
function showNextEvent() {
  while (G.events.length) {
    const ev = G.events[0];
    const def = EVENTS[ev.type] ? EVENTS[ev.type](ev.data) : null;
    if (!def) { G.events.shift(); continue; }
    UI.curEvent = def;
    const head = def.portrait ? shieldSvg(def.portrait, 'lg') : `<div class="ev-icon">${def.icon}</div>`;
    openModal(`${head}<div class="eyebrow">${dateStr(G.day)}</div><h2>${esc(def.title)}</h2><p>${nl(def.text)}</p><div class="choices">${def.choices.map((c, i) => `<button class="btn${i === 0 ? ' primary' : ''}" data-act="choice" data-i="${i}" ${c.disabled ? 'disabled' : ''}>${esc(c.label)}</button>`).join('')}</div>`, 'event');
    return;
  }
}
function howToHtml() {
  return `<details class="howto"><summary>통치의 기본</summary><ul>
    <li>목재, 석재, 식량은 매일 모입니다. 벌목장, 채석장, 농지를 올리면 생산이 늘어납니다.</li>
    <li>병영을 올리면 궁병(2단계)과 기병(3단계)을 징집할 수 있습니다.</li>
    <li>상성: 창병은 기병에, 기병은 궁병에, 궁병은 창병에 강합니다.</li>
    <li>다른 영지를 선택해 병력을 보내 점령하거나 약탈하십시오. 행군에는 며칠이 걸립니다.</li>
    <li>관계가 깊어지면 맹약을 맺을 수 있습니다. 맹우가 공격받으면 원군 요청이 옵니다.</li>
    <li>영주는 늙고 죽습니다. 후계자의 성정에 따라 가문의 앞날이 달라집니다.</li>
    <li>정지 버튼으로 시간을 멈추고, 속도 버튼으로 빠르게 할 수 있습니다. 진행 상황은 자동 저장됩니다.</li></ul></details>`;
}
function showStart() {
  UI.inGame = false;
  if (!UI.setup) UI.setup = { mascot: Math.floor(Math.random() * TRIBE_TEMPLATES.length), leader: makeLeader({}) };
  const s = UI.setup, tp = TRIBE_TEMPLATES[s.mascot];
  const fake = { color: tp.color, emoji: tp.sigil };
  let h = `<div class="start-hero">${shieldSvg(fake, 'lg')}<h1>왕관 없는 땅</h1>
    <p class="lead">왕관이 사라진 지 백 년. 일곱 가문이 패권을 다툰다.<br>영주는 늙고, 후계자는 다른 꿈을 꾼다. 당신 가문의 연대기를 써 내려가십시오.</p></div>`;
  h += `<h3>가문 선택</h3><div class="houses">` + TRIBE_TEMPLATES.map((t, i) => `<button class="house${i === s.mascot ? ' on' : ''}" data-act="mascot" data-i="${i}">${shieldSvg({ color: t.color, emoji: t.sigil }, 'sm')}<small>${t.name}</small></button>`).join('') + `</div>`;
  h += `<h3>초대 영주</h3><div class="card leader start-leader"><div class="linfo"><div class="eyebrow">${tp.name} 가문</div><div class="lname">${TRAITS[s.leader.traits[0]].adj} ${esc(s.leader.name)} <span class="muted">${s.leader.age}세</span></div>
    <div class="traits">${traitChips(s.leader.traits)}</div><div class="small muted">${s.leader.traits.map(k => `${TRAITS[k].name}: ${TRAITS[k].desc}`).join(' · ')}</div></div>
    <button class="btn sm" data-act="reroll">다른 후보</button></div>`;
  h += `<div class="startbtns">${hasSave() ? '<button class="btn" data-act="continue">이어서 하기</button>' : ''}<button class="btn primary big" data-act="start">연대기를 시작한다</button></div>`;
  h += howToHtml();
  openModal(h, 'start');
}
function showMenu() {
  openModal(`<h2>메뉴</h2>${howToHtml()}<div class="choices"><button class="btn primary" data-act="no">계속하기</button><button class="btn danger" data-act="newgame">새 연대기 시작</button></div><p class="muted small">진행 상황은 5일마다 이 브라우저에 자동 저장됩니다.</p>`, 'menu');
}
function showGameOver() {
  const o = G.over, p = player();
  const story = G.log.filter(e => e.mine && e.imp >= 2).slice(-8);
  const title = o.win ? (o.kind === 'alliance' ? '동맹의 평화' : '새로운 왕조') : '가문의 몰락';
  const lead = o.win
    ? `${j(p.name, '이')} ${dateStr(o.day)}에 연대기의 마지막 장을 썼습니다.`
    : `${j(p.name, '은')} ${dateStr(o.day)}에 마지막 영지를 잃었습니다. 그러나 그 이름은 연대기에 남았습니다.`;
  let h = `${shieldSvg(p, 'lg')}<h2>${title}</h2><p>${esc(lead)}</p>
    <div class="stats"><div><b>${tribeVillages(p.id).length}</b><span>영지</span></div><div><b>${G.stats.won}</b><span>승리한 전투</span></div><div><b>${G.stats.lost}</b><span>패배한 전투</span></div><div><b>${G.stats.conquered}</b><span>점령</span></div></div>`;
  if (story.length) h += `<h3>${esc(p.name)}의 연대기</h3><div class="log">${story.map(e => `<div class="logitem"><div class="ldate">${dateStr(e.day)}</div><div>${esc(e.text)}</div></div>`).join('')}</div>`;
  h += `<div class="choices"><button class="btn primary" data-act="newgame">새 연대기 시작</button></div>`;
  openModal(h, 'over');
}

// ---------- 게임 시작 ----------
function enterGame() {
  buildMap();
  UI.inGame = true; UI.sel = null; UI.tab = 'village'; UI.lastPanel = ''; UI.from = null;
  UI.send = { spear: 0, archer: 0, cav: 0 };
  closeModal();
  renderAll();
  // 좁은 화면에서는 지도를 우리 수도 쪽으로 스크롤
  const sc = $('.mapscroll'), c = capital(G.playerId);
  if (sc && c && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = c.x / MAP_W * sc.scrollWidth - sc.clientWidth / 2;
}
function selectVillage(id) {
  if (UI.sel !== id) {
    UI.sel = id; UI.from = null; UI.send = { spear: 0, archer: 0, cav: 0 };
    UI.mission = 'conquer';
  }
  if (UI.tab !== 'village') { UI.tab = 'village'; $('#panel').scrollTop = 0; }
  markDirty();
}

// ---------- 입력 ----------
function handle(act, ds) {
  const p = G ? player() : null;
  switch (act) {
    case 'tab': UI.tab = ds.tab; $('#panel').scrollTop = 0; break;
    case 'sel': selectVillage(+ds.vid); break;
    case 'desel': UI.sel = null; break;
    case 'up': { const r = upgradeBuilding(p.id, UI.sel, ds.k); if (r !== true) toast(r); break; }
    case 'train': {
      const v = G.villages[UI.sel];
      const n = ds.n === 'max' ? maxTrainable(p, v, ds.k) : +ds.n;
      if (!trainUnits(p.id, UI.sel, ds.k, n)) toast('자원이 부족하거나 주둔 한도가 찼습니다.');
      break;
    }
    case 'from': UI.from = +ds.vid; UI.send = { spear: 0, archer: 0, cav: 0 }; break;
    case 'cnt': {
      const have = G.villages[UI.from].units[ds.k];
      UI.send[ds.k] = ds.d === 'all' ? have : clamp(UI.send[ds.k] + +ds.d, 0, have);
      break;
    }
    case 'mission': UI.mission = ds.m; break;
    case 'go': {
      const target = G.villages[UI.sel];
      if (ds.mode === 'attack' && target.owner >= 0 && (!atWar(p.id, target.owner) || sameAlliance(p.id, target.owner))) { toast('이 가문과는 전쟁 중이 아닙니다.'); break; }
      const a = sendArmy(p.id, UI.from, UI.sel, UI.send, ds.mode === 'move' ? 'move' : UI.mission);
      if (a) {
        toast(`병력 ${sumUnits(a.units)}이 ${target.name}${ds.mode === 'move' ? '(으)로 이동합니다' : '(으)로 출정했습니다'}. ${Math.ceil(a.arrive - G.time)}일 뒤 도착합니다.`, 'mine');
        UI.send = { spear: 0, archer: 0, cav: 0 };
      }
      break;
    }
    case 'war': {
      const t = T(+ds.tid), same = sameAlliance(p.id, t.id), al = allianceOf(t.id);
      confirmBox(`${t.name}에 선전포고하시겠습니까?`,
        `${same ? '같은 동맹의 맹우입니다. 선전포고하면 맹약을 저버리고 동맹에서 이탈하게 됩니다.\n' : ''}${al && !same ? `그들은 「${al.name}」 소속이라 맹우들이 원군을 보낼 수 있습니다.\n` : ''}관계가 크게 나빠집니다.`,
        '선전포고', () => playerDeclareWar(t.id));
      return;
    }
    case 'gift': case 'marry': case 'ally': case 'peace': {
      const fn = { gift: playerGift, marry: playerMarriage, ally: playerAllianceAction, peace: playerProposePeace }[act];
      const r = fn(+ds.tid);
      if (r.msg) toast(r.msg, r.ok ? 'mine' : '');
      break;
    }
    case 'leaveal': confirmBox('동맹에서 탈퇴하시겠습니까?', '맹우들과의 관계가 나빠집니다.', '탈퇴', playerLeaveAlliance); return;
    case 'yes': { const fn = UI.confirmFn; closeModal(); if (fn) fn(); break; }
    case 'no': closeModal(); break;
    case 'speed': { const s = +ds.s; if (s === 0 && G.speed > 0) UI.prevSpeed = G.speed; G.speed = s; break; }
    case 'choice': {
      const def = UI.curEvent; G.events.shift(); closeModal();
      const c = def && def.choices[+ds.i];
      if (c && !c.disabled) c.fn();
      break;
    }
    case 'filter': UI.logFilter = ds.f; break;
    case 'menu': if (UI.inGame && !UI.modal) showMenu(); return;
    case 'newgame': UI.setup = null; closeModal(); showStart(); return;
    case 'mascot': UI.setup.mascot = +ds.i; showStart(); return;
    case 'reroll': UI.setup.leader = makeLeader({}); showStart(); return;
    case 'start': clearSave(); newGame(UI.setup); enterGame(); return;
    case 'continue': if (loadGame()) enterGame(); else toast('저장된 연대기를 불러오지 못했습니다.'); return;
  }
  markDirty();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) { handle(b.dataset.act, b.dataset); return; }
  const v = e.target.closest('.vil');
  if (v && UI.inGame && !UI.modal) selectVillage(+v.dataset.vid);
});
document.addEventListener('keydown', e => {
  if (!UI.inGame) return;
  if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('vil')) { selectVillage(+e.target.dataset.vid); return; }
  if (e.code === 'Space' && !UI.modal && !/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)) {
    e.preventDefault();
    if (G.speed > 0) { UI.prevSpeed = G.speed; G.speed = 0; } else G.speed = UI.prevSpeed || 1;
    markDirty();
  }
  if (e.key === 'Escape' && UI.modal === 'menu') closeModal();
});
// 버튼을 누르는 동안에는 화면을 다시 그리지 않습니다 (클릭이 사라지지 않도록)
document.addEventListener('pointerdown', () => { UI.ptr = true; });
document.addEventListener('pointerup', () => setTimeout(() => { UI.ptr = false; }, 0));
document.addEventListener('pointercancel', () => { UI.ptr = false; });

// ---------- 메인 루프 ----------
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.2, (now - lastT) / 1000);
  lastT = now;
  if (G && UI.inGame) {
    if (!G.over && !UI.modal && G.speed > 0) {
      G.time += dt * G.speed;
      processArrivals();
      while (G.day < Math.floor(G.time) && !G.over) { G.day++; dailyTick(); }
    }
    renderArmies();
    if (DIRTY && !UI.ptr) { DIRTY = false; renderAll(); }
    if (!UI.modal) { if (G.over) showGameOver(); else if (G.events.length) showNextEvent(); }
  }
  requestAnimationFrame(loop);
}
showStart();
requestAnimationFrame(loop);
