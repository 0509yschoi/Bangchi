'use strict';
// =====================================================
//  왕관 없는 땅 - 목표(한 판 안의 길잡이)와 유산(판을 넘어 남는 것)
//  밖에서 쓰는 이름: Goals, Legacy, HOUSE_PERKS
// =====================================================

// ---------- 가문마다 하나뿐인 특기 (TRIBE_TEMPLATES 순서) ----------
// mod(key, ctx): 0.1 은 +10%
const HOUSE_PERKS = [
  { name: '비옥한 땅', desc: '모든 자원 생산량 +6%', mod: k => (k === 'prod' ? 0.06 : 0) },
  { name: '빠른 행군', desc: '행군 속도 +15%', mod: k => (k === 'speed' ? 0.15 : 0) },
  { name: '선물 잘하는 가문', desc: '선물로 오르는 관계 +40%', mod: k => (k === 'rel' ? 0.4 : 0) },
  { name: '왕가의 후손', desc: '가문 경험치 획득량 +25%, 병사 모집 비용 -5%', mod: k => (k === 'xp' ? 0.25 : k === 'train.cost' ? -0.05 : 0) },
  { name: '튼튼한 방패', desc: '방어력 +10%', mod: k => (k === 'def' ? 0.1 : 0) },
  { name: '솜씨 좋은 목수', desc: '건설 비용 -8%', mod: k => (k === 'build.cost' ? -0.08 : 0) },
  { name: '날카로운 칼', desc: '공격력 +8%', mod: k => (k === 'atk' ? 0.08 : 0) },
  { name: '사이좋은 이웃', desc: '시작할 때 모든 가문과의 관계 +12', rel: 12, mod: () => 0 },
  { name: '넓은 논밭', desc: '식량 생산량 +18%', mod: k => (k === 'prod.food' ? 0.18 : 0) },
  { name: '큰 성채', desc: '영지마다 병사 한도 +20%', mod: k => (k === 'cap' ? 0.2 : 0) },
];

// =====================================================
//  목표
// =====================================================
const Goals = (() => {
  const me = () => G.playerId;
  const mine = () => tribeVillages(me());
  const st = () => G.goals;
  const cnt = k => st().c[k] || 0;
  const bump = (k, n = 1) => { st().c[k] = cnt(k) + n; };
  const maxLvl = k => Math.max(0, ...mine().map(v => v.b[k]));
  const say = (t, c) => { if (typeof toast === 'function') toast(t, c); };
  const sfx = n => { if (typeof Sfx !== 'undefined') Sfx.play(n); };
  const hasOfficers = () => typeof Officers !== 'undefined' || !!G.officers;
  const troops = () => mine().reduce((s, v) => s + sumUnits(v.units), 0) + G.armies.reduce((s, a) => s + (a.owner === me() ? sumUnits(a.units) : 0), 0);

  // ---------- 어디를 눌러야 하는지 ----------
  const atCap = () => { const c = capital(me()); return c ? { act: 'village', vid: c.id } : null; };
  const atBest = k => {   // k가 가장 높은 우리 영지
    const v = mine().sort((a, b) => b.b[k] - a.b[k])[0];
    return v ? { act: 'village', vid: v.id } : null;
  };
  function easiest(list) {
    let best = null, bs = Infinity;
    for (const v of list) {
      const home = nearestOwnVillage(me(), v);
      if (!home) continue;
      const s = dist(home, v) + defensePower(v.units, { spear: 1 }, v.b.wall) * 0.9;
      if (s < bs) { bs = s; best = v; }
    }
    return best ? { act: 'target', vid: best.id } : null;
  }
  function landHint() {
    const open = G.villages.filter(v => v.id !== G.throne);
    return easiest(open.filter(v => v.owner < 0)) || easiest(open.filter(v => atWar(me(), v.owner))) ||
      easiest(open.filter(v => v.owner !== me() && !sameAlliance(me(), v.owner)));
  }
  const diplo = () => ({ act: 'tab', tab: 'diplo' });

  // ---------- 차례대로 주어지는 큰 목표 ----------
  // k: 며칠치 자원을 주는지. opt: 45일 안에 못 하면 넘어감. old: 옛 저장에서 이미 지난 일로 볼지
  const past = () => G.day > 25;
  const MAIN = [
    { id: 'build', icon: '🔨', text: '건물 1번 올리기', k: 4, need: 1, have: () => cnt('built'), old: past, hint: atCap, tip: '수도에서 벌목장이나 농지를 한 단계 올리세요.' },
    { id: 'spear', icon: '🛡️', text: '창병 5명 모집하기', k: 4, need: 5, have: () => cnt('spear'), old: past, hint: atCap, tip: '수도 화면의 병사 모집에서 창병을 모집하세요.' },
    { id: 'land', icon: '🚩', text: '빈 땅 차지하기', k: 5, need: 2, have: () => mine().length, n: h => [Math.min(1, h - 1), 1], hint: landHint, tip: '테두리가 점선인 곳이 빈 땅입니다. 병사를 보내 점령하세요.' },
    { id: 'eco', icon: '🌾', text: '생산 건물 3개를 2단계로', k: 5, need: 3, have: () => Math.max(0, ...mine().map(v => ['lumber', 'quarry', 'farm'].filter(k => v.b[k] >= 2).length)), hint: atCap, tip: '한 영지에서 벌목장, 채석장, 농지를 모두 2단계로 올리세요.' },
    { id: 'land3', icon: '🚩', text: '영지 3곳 갖기', k: 5, need: 3, have: () => mine().length, hint: landHint, tip: '가까운 빈 땅부터 차지하세요.' },
    { id: 'barracks', icon: '⚔️', text: '병영 2단계로 올리기', k: 5, need: 2, have: () => maxLvl('barracks'), hint: () => atBest('barracks'), tip: '병영을 올리면 궁병을 모집할 수 있고 병사 한도도 늘어납니다.' },
    { id: 'gift', opt: true, icon: '🎁', text: '다른 가문에 선물 보내기', k: 6, need: 1, have: () => cnt('gift'), old: () => Object.keys(G.cooldowns).some(k => k.startsWith('gift')), hint: diplo, tip: '외교 화면에서 친해지고 싶은 가문에 선물을 보내세요.' },
    { id: 'officer', opt: true, icon: '🎖️', text: '가신과 함께 이기기', k: 5, need: 1, when: hasOfficers, have: () => cnt('officerWin'), hint: landHint, tip: '공격할 때 가신을 함께 보내 이기세요.' },
    { id: 'wall', opt: true, icon: '🏰', text: '성벽 2단계로 올리기', k: 5, need: 2, have: () => maxLvl('wall'), hint: atCap, tip: '수도의 성벽을 올리면 적의 공격을 막기 쉬워집니다.' },
    { id: 'land5', icon: '🚩', text: '영지 5곳 갖기', k: 6, need: 5, have: () => mine().length, hint: landHint, tip: '빈 땅이 없으면 약한 가문을 공격하세요.' },
    { id: 'rival', opt: true, icon: '⚔️', text: '다른 가문의 영지 빼앗기', k: 7, need: 1, have: () => cnt('rival'), hint: rivalHint, tip: '흰 칼 표시가 있는 곳은 선전포고하면 이길 수 있는 영지입니다.' },
    { id: 'army', icon: '⚔️', text: '병사 80명 모으기', k: 6, need: 80, have: troops, hint: () => atBest('barracks'), tip: '병영을 올리고 병사를 모집하세요. 행군 중인 병사도 포함됩니다.' },
    { id: 'land7', icon: '🚩', text: '영지 7곳 갖기', k: 6, need: 7, have: () => mine().length, hint: landHint, tip: '왕이 되려면 영지가 7곳 이상 필요합니다.' },
    { id: 'throne', icon: '👑', text: '옛 왕성 차지하기', k: 7, need: 1, have: () => (G.villages[G.throne].owner === me() ? 1 : 0), wait: () => Math.max(0, G.throneDay - G.day), hint: () => ({ act: 'target', vid: G.throne }), tip: '지도 가운데 있는 옛 왕성에 병사를 많이 보내세요.' },
    { id: 'hold', icon: '👑', text: '옛 왕성을 15일 지키기', k: 7, need: 15, have: held, hint: holdHint, tip: '옛 왕성을 포함해 영지 7곳 이상을 계속 지키세요. 모자라면 처음부터 다시 셉니다.' },
    { id: 'crown', icon: '👑', text: '옛 왕성을 30일 지키기', k: 7, need: CROWN_DAYS, have: held, hint: holdHint, tip: '남은 날 동안 옛 왕성을 지키면 이깁니다.' },
  ];
  function rivalHint() {
    const v = G.villages.filter(x => x.owner >= 0 && x.owner !== me() && !sameAlliance(me(), x.owner) && x.id !== G.throne).sort((a, b) => sumUnits(a.units) + a.b.wall * 5 - sumUnits(b.units) - b.b.wall * 5)[0];
    return v ? { act: 'target', vid: v.id } : null;
  }
  function held() {
    const left = G.villages[G.throne].owner === me() ? crownLeft() : null;
    return left == null ? 0 : CROWN_DAYS - left;
  }
  function holdHint() {
    if (G.villages[G.throne].owner !== me()) return { act: 'target', vid: G.throne };
    return mine().length < crownNeed() ? landHint() : { act: 'village', vid: G.throne };
  }

  // ---------- 돌아가며 나오는 곁 목표 ----------
  // make: 저장할 값(JSON) 또는 null
  const hname = id => T(id).name.replace(' 가문', '');
  const near = f => G.tribes.filter(t => t.alive && !t.isPlayer && !sameAlliance(me(), t.id) && f(t));
  const SIDE = {
    win: { icon: '⚔️', k: 4, make: () => ({ need: 2, base: cnt('won') }), text: () => '전투에서 2번 이기기', have: s => cnt('won') - s.base, hint: landHint, tip: () => '공격과 방어 모두 포함됩니다.' },
    from: {
      icon: '🚩', k: 6, make() {
        const ok = near(t => tribeVillages(t.id).length && minVillageDist(me(), t.id) < 420);
        const war = ok.filter(t => atWar(me(), t.id)), t = (war.length ? war : G.day > 60 ? ok : []).sort((a, b) => tribeStrength(a.id) - tribeStrength(b.id))[0];
        return t ? { tid: t.id, need: 1, base: cnt('from' + t.id) } : null;
      },
      ok: s => T(s.tid).alive && !sameAlliance(me(), s.tid), text: s => `${hname(s.tid)} 가문의 영지 빼앗기`, have: s => cnt('from' + s.tid) - s.base,
      hint: s => easiest(tribeVillages(s.tid)), tip: s => `${hname(s.tid)} 가문의 영지를 점령하세요.`,
    },
    rel: {
      icon: '🎁', k: 4, make() {
        const l = near(t => !atWar(me(), t.id) && getRel(me(), t.id) < 24 && getRel(me(), t.id) > -20).sort((a, b) => getRel(me(), b.id) - getRel(me(), a.id));
        return l.length ? { tid: l[0].id, need: 30 } : null;
      },
      ok: s => T(s.tid).alive && !atWar(me(), s.tid), text: s => `${hname(s.tid)} 가문과 관계 30 만들기`, have: s => Math.round(getRel(me(), s.tid)),
      hint: diplo, tip: s => `${hname(s.tid)} 가문에 선물을 보내거나 혼인을 제안하세요.`,
    },
    store: {
      icon: '🪵', k: 3, make() {
        const pr = tribeProd(player()), r = pick(RES);
        return { r, need: Math.max(200, Math.ceil((player().res[r] + pr[r] * 6) / 50) * 50) };
      },
      text: s => `${RES_INFO[s.r].name} ${s.need} 모으기`, have: s => Math.floor(player().res[s.r]), iconOf: s => RES_INFO[s.r].icon,
      hint: atCap, tip: s => `${j(RES_INFO[s.r].name, '을')} 쓰지 말고 모으세요.`,
    },
    train: { icon: '🛡️', k: 4, make: () => { const need = Math.max(10, Math.round(troops() * 0.25 / 5) * 5); return { need, base: cnt('trained') }; }, text: s => `병사 ${s.need}명 모집하기`, have: s => cnt('trained') - s.base, hint: () => atBest('barracks'), tip: () => '어느 영지에서 어떤 병사를 모집해도 됩니다.' },
    build: { icon: '🔨', k: 4, make: () => ({ need: 4, base: cnt('built') }), text: () => '건물 4번 올리기', have: s => cnt('built') - s.base, hint: atCap, tip: () => '단계가 낮은 건물일수록 비용이 적게 듭니다.' },
    level: {
      icon: '🏰', k: 5, make() { const k = pick(BUILD_ORDER), l = maxLvl(k) + 1; return l < MAX_LEVEL && l > 2 ? { b: k, need: l } : null; },
      text: s => `${BUILDINGS[s.b].name} ${s.need}단계로 올리기`, have: s => maxLvl(s.b), iconOf: s => BUILDINGS[s.b].icon, hint: s => atBest(s.b), tip: s => `한 영지에서 ${j(BUILDINGS[s.b].name, '을')} 계속 올리세요.`,
    },
    raid: { icon: '💰', k: 4, make: () => (near(t => atWar(me(), t.id)).length ? { need: 1, base: cnt('raid') } : null), text: () => '약탈 1번 성공하기', have: s => cnt('raid') - s.base, hint: () => easiest(G.villages.filter(v => atWar(me(), v.owner))) || landHint(), tip: () => '공격할 때 "약탈"을 고르면 자원을 빼앗아 돌아옵니다.' },
    ally: { icon: '🤝', k: 6, make: () => (G.day > 50 && player().allianceId == null ? { need: 1 } : null), text: () => '동맹 맺기', have: () => (player().allianceId != null ? 1 : 0), hint: diplo, tip: () => '관계가 좋은 가문에 동맹을 제안하세요.' },
  };
  const SIDE_LIFE = 70;

  // ---------- 상태 ----------
  registerDefaults(g => {
    g.goals = Object.assign({ fresh: true, step: 0, done: false, mainN: 0, sideN: 0, side: [], lastSide: '', c: {}, maxV: 1, foes: [] }, g.goals || {});
    if (!g.runId) g.runId = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  });
  const active = g => !!g && (!g.when || g.when());
  const cur = () => { const s = st(); while (s.step < MAIN.length && !active(MAIN[s.step])) s.step++; return MAIN[s.step] || null; };
  const reward = k => { const pr = tribeProd(player()), o = {}; for (const r of RES) o[r] = Math.min(1500, Math.max(12 * k, Math.round(pr[r] * k / 5) * 5)); return o; };
  const sideText = s => SIDE[s.type].text(s);
  const sideIcon = s => (SIDE[s.type].iconOf ? SIDE[s.type].iconOf(s) : SIDE[s.type].icon);

  on('newGame', () => { st().fresh = false; });
  on('loaded', () => {
    const s = st();
    if (!s.fresh) return;
    // 목표가 없던 옛 저장: 이미 이룬 것은 조용히 넘깁니다
    s.fresh = false; s.maxV = Math.max(1, mine().length);
    for (let g = cur(); g && ((g.old && g.old()) || g.have() >= g.need); g = cur()) s.step++;
  });

  function finish(text, id, quiet) {
    if (!quiet) log('📜', `목표를 달성했다. 「${text}」`, 'story', 1, []);
    sfx('good');
    emit('goal', { id });
    markDirty();
  }
  let busy = false;
  function check(quiet) {
    if (!G || G.over || busy || !player().alive || st().fresh) return;
    busy = true;
    try {
      const s = st(), g = cur();
      s.maxV = Math.max(s.maxV, mine().length);
      if (g && !s.done && g.have() >= g.need) { s.done = true; s.mainN++; finish(g.text, g.id, quiet); }
      // 있어도 그만인 목표에 오래 묶이지 않게, 45일이 지나면 다음으로 넘어갑니다
      if (s.stepAt !== s.step) { s.stepAt = s.step; s.stepDay = G.day; }
      if (g && g.opt && !s.done && G.day - s.stepDay > 45) { s.step++; markDirty(); }
      // 곁 목표: 길잡이를 조금 따라온 뒤에 나타납니다
      s.side = s.side.filter(x => SIDE[x.type] && (x.done || ((!SIDE[x.type].ok || SIDE[x.type].ok(x)) && G.day - x.born < SIDE_LIFE)));
      const want = s.step >= 8 ? 2 : s.step >= 4 ? 1 : 0;
      let guardN = 0;
      while (s.side.length < want && guardN++ < 20) {
        const type = pick(Object.keys(SIDE));
        if (type === s.lastSide || s.side.some(x => x.type === type)) continue;
        const d = SIDE[type].make();
        if (!d) continue;
        const x = Object.assign({ type, born: G.day }, d);
        if (SIDE[type].have(x) >= x.need) continue;
        s.side.push(x); s.lastSide = type; markDirty();
      }
      for (const x of s.side) if (!x.done && SIDE[x.type].have(x) >= x.need) { x.done = true; s.sideN++; finish(sideText(x), 'side:' + x.type, false); }
    } finally { busy = false; }
  }
  function pay2(k) {
    const r = reward(k), p = player();
    for (const x of RES) p.res[x] += r[x];
    sfx('coin');
    say(`보상을 받았습니다. ${resStr(r)}`, 'mine');
    markDirty();
  }
  function claimMain() {
    const s = st(), g = cur();
    if (!g || !s.done || G.over) return false;
    s.done = false; s.step++;
    pay2(g.k); Legacy.xp(12); check(true);
    return true;
  }
  function claimSide(i) {
    const s = st(), x = s.side[i];
    if (!x || !x.done || G.over) return false;
    s.side.splice(i, 1);
    pay2(SIDE[x.type].k); Legacy.xp(8); check(true);
    return true;
  }

  on('built', () => { bump('built'); check(); });
  on('trained', ({ k, n }) => { bump('trained', n); if (k === 'spear') bump('spear', n); check(); });
  on('gift', () => { bump('gift'); check(); });
  on('allied', () => check());
  on('armyHome', () => check());
  on('battle', b => {
    const c = b.attId === me();
    if (b.win) {
      bump('won');
      if (c && b.a.officer != null) bump('officerWin');
      if (!c) bump('defended');
      if (c && b.loot) bump('raid');
      if (c && b.conquered && b.defId >= 0) { bump('from' + b.defId); bump('rival'); if (!T(b.defId).alive) bump('ended'); }
    }
    if (!c && b.conquered) st().lastLost = b.v.id;
    check();
  });
  on('succession', () => bump('lords'));
  on('day', () => {
    if (!player().alive) return;
    st().foes = enemiesOf(me());
    st().maxT = Math.max(st().maxT || 0, troops());
    check();
  });

  // ---------- 화면 ----------
  function hint() {
    if (!G || G.over) return null;
    const g = cur();
    return g && !st().done ? guard('goals.hint', g.hint, null) : null;
  }
  function jump(h, tip) {
    if (h && typeof UI !== 'undefined') {
      if (h.act === 'tab') { UI.tab = h.tab; const p = document.querySelector('#panel'); if (p) p.scrollTop = 0; }
      else if (typeof selectVillage === 'function') selectVillage(h.vid);
    }
    if (tip) say(tip, 'mine');
    markDirty();
  }
  const short = n => (n >= 10000 ? Math.floor(n / 1000) / 10 + '만' : n);
  function prog(g, have) {
    const [h, n] = g.n ? g.n(have) : [have, g.need];
    return [clamp(Math.floor(h), 0, n), n];
  }
  function row(g) {   // 큰 목표 한 줄의 내용
    const s = st(), w = g.wait ? g.wait() : 0, [h, n] = prog(g, s.done ? g.need : g.have());
    return { h, n, pct: Math.round(h / n * 100), side: s.done ? '' : w > 0 ? `${w}일 뒤 열림` : `${short(h)}/${short(n)}` };
  }
  function stripHtml() {
    if (!G || !G.goals || G.over) return '';
    const s = st(), g = cur();
    let h = '';
    if (g) {
      const r = row(g);
      h += `<button class="gl-main${s.done ? ' done' : ''}" data-act="goals:go" aria-label="${esc(g.text)} ${s.done ? '보상 받기' : r.side}"><span class="gl-ic">${g.icon}</span><span class="gl-tx"><b>${esc(g.text)}</b><small>${g.id === 'crown' ? '달성하면 게임에서 승리' : '보상 ' + resStr(reward(g.k))}</small></span>` +
        (s.done ? '<span class="gl-claim">받기</span>' : `<span class="gl-n">${r.side}</span>`) + `<i class="gl-bar" style="width:${r.pct}%"></i></button>`;
    }
    s.side.forEach((x, i) => {
      const p = x.done ? 100 : Math.round(clamp(SIDE[x.type].have(x) / x.need, 0, 1) * 100);
      h += `<button class="gl-side${x.done ? ' done' : ''}" style="--p:${p}%" data-act="goals:side" data-i="${i}" aria-label="${esc(sideText(x))}"><span>${sideIcon(x)}</span>${x.done ? '<em>받기</em>' : ''}</button>`;
    });
    return `<div class="gl-strip">${h}</div>`;
  }
  // 영지 목록 화면: 글로 다 적은 목표
  registerCard('overview', () => {
    if (!G || !G.goals || G.over) return '';
    const s = st(), g = cur(), out = [];
    const line = (icon, text, k, have, need, done, act, i, label) => `<button class="gl-row${done ? ' done' : ''}" data-act="${act}" data-i="${i}"><span class="gl-ic">${icon}</span><span class="gl-tx"><b>${esc(text)}</b><small>보상 ${resStr(reward(k))}</small></span>${done ? '<span class="gl-claim">받기</span>' : `<span class="gl-n">${label || short(have) + '/' + short(need)}</span>`}</button>`;
    if (g) { const r = row(g); out.push(line(g.icon, g.text, g.k, r.h, r.n, s.done, 'goals:go', 0, r.side)); }
    s.side.forEach((x, i) => out.push(line(sideIcon(x), sideText(x), SIDE[x.type].k, clamp(SIDE[x.type].have(x), 0, x.need), x.need, x.done, 'goals:side', i)));
    return `<div class="card gl-card"><h3>목표 <small>${s.mainN + s.sideN}개 달성</small></h3>${out.join('')}</div>`;
  }, 20);
  registerAct('goals:go', () => {
    if (!G || G.over) return;
    if (claimMain()) return;
    const g = cur();
    if (g) jump(hint(), g.tip);
  });
  registerAct('goals:side', ds => {
    if (!G || G.over || claimSide(+ds.i)) return;
    const x = st().side[+ds.i];
    if (x) jump(guard('goals.side', () => SIDE[x.type].hint(x), null), `${sideText(x)}. ${SIDE[x.type].tip(x)}`);
  });

  return { stripHtml, hint, check, claimMain, claimSide, count: k => cnt(k), troops, current: cur, total: MAIN.length };
})();

// =====================================================
//  유산: 가문의 명성, 업적, 연대기 보관함
// =====================================================
const Legacy = (() => {
  const KEY = 'crownless-legacy-v1';
  const say = (t, c) => { if (typeof toast === 'function') toast(t, c); };
  const sfx = n => { if (typeof Sfx !== 'undefined') Sfx.play(n); };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

  // ---------- 유산 나무 ----------
  const TREE = [
    { id: 'store', cat: 'home', icon: '📦', name: '시작 자원', cost: [12, 30, 55], desc: l => `목재, 석재, 식량 각각 +${60 * l}` },
    { id: 'prod', cat: 'home', icon: '🌾', name: '자원 생산', cost: [15, 40, 75, 120], desc: l => `모든 자원 생산량 +${3 * l}%` },
    { id: 'build', cat: 'home', icon: '🔨', name: '건설 할인', cost: [14, 38, 70, 110], desc: l => `건물 짓는 비용 -${3 * l}%` },
    { id: 'train', cat: 'home', icon: '📜', name: '모집 할인', cost: [14, 38, 70], desc: l => `병사 모집 비용 -${3 * l}%` },
    { id: 'speed', cat: 'home', icon: '🐎', name: '빠른 행군', cost: [10, 26, 48], desc: l => `병사 이동 속도 +${4 * l}%` },
    { id: 'guard', cat: 'war', icon: '🛡️', name: '시작 병사', cost: [12, 32, 58], desc: l => `창병 +${3 * l}명을 데리고 시작` },
    { id: 'barracks', cat: 'war', icon: '⚔️', name: '시작 병영', cost: [50], desc: () => '수도의 병영이 2단계인 상태로 시작' },
    { id: 'atk', cat: 'war', icon: '🗡️', name: '공격력', cost: [20, 52, 95], desc: l => `모든 병사의 공격력 +${2 * l}%` },
    { id: 'def', cat: 'war', icon: '🏯', name: '방어력', cost: [16, 44, 80], desc: l => `모든 영지의 방어력 +${2 * l}%` },
    { id: 'keep', cat: 'war', icon: '🏰', name: '수도 방어', cost: [14, 38, 68], desc: l => `수도의 방어력 +${6 * l}% 추가` },
    { id: 'officer', cat: 'court', icon: '🎖️', name: '빠른 첫 가신', cost: [55], desc: () => '첫 가신이 더 일찍 찾아옴' },
    { id: 'reroll', cat: 'court', icon: '🃏', name: '정책 바꾸기', cost: [25, 70], desc: l => `정책 후보를 무료로 바꾸기 +${l}번` },
    { id: 'envoy', cat: 'court', icon: '🕊️', name: '좋은 첫인상', cost: [12, 32, 60], desc: l => `시작할 때 모든 가문과의 관계 +${4 * l}` },
    { id: 'loot', cat: 'court', icon: '💰', name: '전리품 늘리기', cost: [10, 26, 48], desc: l => `약탈로 얻는 전리품 +${10 * l}%` },
    { id: 'fame', cat: 'court', icon: '🖋️', name: '명성 보너스', cost: [20, 45, 80, 125], desc: l => `한 판이 끝날 때 받는 명성 +${5 * l}%` },
  ];
  const UP = {}; for (const u of TREE) UP[u.id] = u;
  const CATS = { home: '자원', war: '군대', court: '가문', book: '지난 판' };
  // 처음에는 닫혀 있는 가문
  const LOCKS = {
    3: { feat: 'win', hint: '게임에서 한 번 이기면 열립니다' },
    6: { feat: 'hard', hint: '어려움 난이도에서 이기면 열립니다' },
    7: { feat: 'alliance', hint: '모든 가문과 동맹을 맺어 이기면 열립니다' },
    9: { feat: 'v10', hint: '한 판에서 영지 10곳을 가지면 열립니다' },
  };

  // ---------- 보관 ----------
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const num = (x, d = 0) => (Number.isFinite(x) && x >= 0 ? Math.floor(x) : d);
  function clean(raw) {
    const r = obj(raw), rec = obj(r.rec), wins = obj(rec.wins);
    const L = { v: 1, pts: num(r.pts), total: num(r.total), buy: {}, ach: {}, feats: {}, led: {}, runs: [], daily: typeof r.daily === 'string' ? r.daily : '',
      rec: { runs: num(rec.runs), best: num(rec.best), maxV: num(rec.maxV), wins: { easy: num(wins.easy), normal: num(wins.normal), hard: num(wins.hard) }, houses: Array.isArray(rec.houses) ? rec.houses.filter(i => TRIBE_TEMPLATES[i]) : [] } };
    for (const u of TREE) { const l = Math.min(num(obj(r.buy)[u.id]), u.cost.length); if (l) L.buy[u.id] = l; }
    for (const a of ACH) if (obj(r.ach)[a.id]) L.ach[a.id] = 1;
    for (const f of ['win', 'hard', 'alliance', 'v10']) if (obj(r.feats)[f]) L.feats[f] = 1;
    for (const [k, e] of Object.entries(obj(r.led)).slice(-20)) if (e && typeof e === 'object') L.led[k] = { paid: num(e.paid), dbl: !!e.dbl, daily: !!e.daily };
    if (Array.isArray(r.runs)) L.runs = r.runs.filter(x => x && typeof x === 'object' && x.id && TRIBE_TEMPLATES[x.house]).slice(0, 10)
      .map(x => ({ id: String(x.id), house: x.house, lord: String(x.lord || ''), win: !!x.win, kind: String(x.kind || ''), diff: String(x.diff || ''), day: num(x.day), v: num(x.v), fame: num(x.fame) }));
    return L;
  }
  let L = null;
  function load() { let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* 깨진 기록은 버립니다 */ } L = clean(raw); }
  const data = () => { if (!L) load(); return L; };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) { /* 저장 불가 환경 */ } }
  const level = id => data().buy[id] || 0;
  function gain(n) { const l = data(); l.pts += n; l.total += n; }

  // ---------- 업적 ----------
  const vN = () => tribeVillages(G.playerId).length;
  const c = k => Goals.count(k);
  const lvMax = k => Math.max(0, ...tribeVillages(G.playerId).map(v => (k ? v.b[k] : Math.max(...BUILD_ORDER.map(b => v.b[b])))));
  const overIs = f => !!(G.over && f(G.over));
  const ACH = [
    { id: 'land', icon: '🚩', name: '첫 땅', desc: '영지를 2곳으로 늘리기', f: 3, t: () => vN() >= 2 },
    { id: 'win1', icon: '⚔️', name: '첫 승리', desc: '전투에서 1번 이기기', f: 3, t: () => G.stats.won >= 1 },
    { id: 'v5', icon: '🚩', name: '영지 다섯 곳', desc: '영지 5곳 갖기', f: 5, t: () => vN() >= 5 },
    { id: 'v10', icon: '🏯', name: '영지 열 곳', desc: '영지 10곳 갖기', f: 10, t: () => vN() >= 10 },
    { id: 'win20', icon: '⚔️', name: '백전노장', desc: '한 판에서 전투 20번 이기기', f: 8, t: () => G.stats.won >= 20 },
    { id: 'def5', icon: '🛡️', name: '철벽 수비', desc: '한 판에서 적의 공격 5번 막기', f: 5, t: () => c('defended') >= 5 },
    { id: 'raid5', icon: '💰', name: '약탈 전문가', desc: '한 판에서 5번 약탈하기', f: 4, t: () => c('raid') >= 5 },
    { id: 'end1', icon: '🏴', name: '마지막 성', desc: '다른 가문의 마지막 영지 빼앗기', f: 6, t: () => c('ended') >= 1 },
    { id: 'ally', icon: '🤝', name: '첫 동맹', desc: '동맹 맺기', f: 4, t: () => player().allianceId != null },
    { id: 'lead', icon: '🏵️', name: '동맹의 대표', desc: '세 가문 이상 모인 동맹의 맹주 되기', f: 6, t: () => { const a = allianceOf(G.playerId); return !!a && a.leader === G.playerId && a.members.length >= 3; } },
    { id: 'love', icon: '🕊️', name: '모두의 친구', desc: '네 가문과 관계 30 이상 만들기', f: 8, t: () => G.tribes.filter(t => t.alive && !t.isPlayer && getRel(G.playerId, t.id) >= 30).length >= 4 },
    { id: 'gift8', icon: '🎁', name: '선물 부자', desc: '한 판에서 선물 8번 보내기', f: 4, t: () => c('gift') >= 8 },
    { id: 'wall5', icon: '🏰', name: '높은 성벽', desc: '성벽 5단계 만들기', f: 4, t: () => lvMax('wall') >= 5 },
    { id: 'lv8', icon: '🔨', name: '건축의 달인', desc: '건물 하나를 8단계로 올리기', f: 6, t: () => lvMax() >= 8 },
    { id: 'army', icon: '🎖️', name: '대군', desc: '병사 200명 모으기', f: 6, t: () => Goals.troops() >= 200 },
    { id: 'lord3', icon: '🕯️', name: '삼대째', desc: '한 판에서 영주가 두 번 바뀌기', f: 5, t: () => c('lords') >= 2 },
    { id: 'day240', icon: '⏳', name: '4년 생존', desc: '4년 버티기', f: 5, t: () => G.day >= 240 },
    { id: 'throne', icon: '👑', name: '옛 왕성 점령', desc: '성문이 열린 옛 왕성 차지하기', f: 6, t: () => throneOpen() && G.villages[G.throne].owner === G.playerId },
    { id: 'crown', icon: '👑', name: '왕이 되다', desc: '옛 왕성을 지켜 승리하기', f: 15, t: () => overIs(o => o.win && o.kind === 'crown') },
    { id: 'conq', icon: '🗺️', name: '천하 통일', desc: '전체 영지의 60%를 차지해 승리하기', f: 15, t: () => overIs(o => o.win && o.kind === 'conquest') },
    { id: 'peace', icon: '🕊️', name: '모두가 동맹', desc: '모든 가문과 한 동맹이 되어 승리하기', f: 15, t: () => overIs(o => o.win && o.kind === 'alliance') },
    { id: 'hard', icon: '🔥', name: '어려움 정복', desc: '어려움 난이도에서 승리하기', f: 20, t: () => overIs(o => o.win && G.diff === 'hard') },
    { id: 'fast', icon: '🐎', name: '빠른 승리', desc: '3년이 지나기 전에 승리하기', f: 12, t: () => overIs(o => o.win && o.day < 180) },
    { id: 'five', icon: '📚', name: '다섯 가문 체험', desc: '서로 다른 다섯 가문으로 게임 끝까지 하기', f: 10, t: () => data().rec.houses.length >= 5 },
  ];
  function checkAch() {
    const l = data(), got = [];
    if (vN() >= 10 && !l.feats.v10) { l.feats.v10 = 1; opened(9); save(); }
    for (const a of ACH) if (!l.ach[a.id] && guard('ach.' + a.id, a.t, false)) { l.ach[a.id] = 1; gain(a.f); got.push(a); }
    if (!got.length) return;
    G.achFame = (G.achFame || 0) + got.reduce((s, a) => s + a.f, 0);
    save(); sfx('card');
    const f = got.reduce((s, a) => s + a.f, 0);
    say(got.length === 1 ? `업적 달성: 「${got[0].name}」 명성 +${f}` : `업적 ${got.length}개를 달성했습니다. 명성 +${f}`, 'lg-toast');
  }
  const opened = i => { say(`이제 ${TRIBE_TEMPLATES[i].name} 가문을 고를 수 있습니다.`, 'lg-toast'); if (G && G.over) (G.over.opened = G.over.opened || []).push(i); };
  on('battle', () => { if (!G.over) checkAch(); });
  on('allied', checkAch);
  on('gift', checkAch);
  on('built', checkAch);
  on('day', () => { if (player().alive) checkAch(); });

  // ---------- 보정 ----------
  registerDefaults(g => {
    if (g.house == null || !TRIBE_TEMPLATES[g.house]) g.house = Math.max(0, TRIBE_TEMPLATES.findIndex(t => t.name + ' 가문' === g.tribes[g.playerId].name));
    if (g.legacyReroll == null) g.legacyReroll = level('reroll');
    if (g.legacyOfficer == null) g.legacyOfficer = level('officer');
  });
  const perk = i => HOUSE_PERKS[i] || HOUSE_PERKS[0];
  registerMod((key, tid, ctx) => {
    if (!G || tid !== G.playerId) return 0;
    let s = perk(G.house).mod(key, ctx || {}) || 0;
    switch (key) {
      case 'prod': s += 0.03 * level('prod'); break;
      case 'build.cost': s -= 0.03 * level('build'); break;
      case 'train.cost': s -= 0.03 * level('train'); break;
      case 'speed': s += 0.04 * level('speed'); break;
      case 'atk': s += 0.02 * level('atk'); break;
      case 'loot': s += 0.1 * level('loot'); break;
      case 'def':
        s += 0.02 * level('def');
        if (ctx && ctx.v && ctx.v.capital && ctx.v.owner === tid) s += 0.06 * level('keep');
        if (G.windUntil > G.day) s += 0.3;
    }
    return s;
  });
  on('newGame', () => {
    const p = player(), cap = capital(p.id);
    for (const r of RES) p.res[r] += 60 * level('store');
    cap.units.spear += 3 * level('guard');
    if (level('barracks')) cap.b.barracks = Math.max(2, cap.b.barracks);
    const rel = 4 * level('envoy') + (perk(G.house).rel || 0);
    if (rel) for (const t of G.tribes) if (!t.isPlayer) addRel(p.id, t.id, rel);
  });

  // ---------- 명성 계산 ----------
  const KINDS = { crown: ['왕이 되어 승리', 60], conquest: ['땅을 넓혀 승리', 50], alliance: ['동맹으로 승리', 45] };
  function fame(entry) {
    const g = G.goals, rows = [
      ['한 판을 끝냄', 10],
      [`버틴 날 ${G.day}일`, Math.min(40, Math.floor(G.day / 8))],
      [`가장 많았을 때 영지 ${g.maxV}곳`, 2 * Math.min(14, g.maxV)],
      [`이긴 전투 ${G.stats.won}번`, Math.min(25, G.stats.won)],
      [`달성한 목표 ${g.mainN + g.sideN}개`, 2 * g.mainN + Math.min(15, g.sideN)],
    ];
    const o = G.over || {};
    if (o.win && KINDS[o.kind]) rows.push(KINDS[o.kind]);
    let sum = rows.reduce((s, r) => s + r[1], 0);
    const times = (name, x) => { const add = Math.round(sum * x); if (add) { rows.push([name, add]); sum += add; } };
    if (G.diff === 'hard') times('어려움 난이도 +50%', 0.5);
    times(`명성 보너스 강화 +${5 * level('fame')}%`, 0.05 * level('fame'));
    if (entry.daily) times('오늘 첫 판 +50%', 0.5);
    return { rows: rows.filter(r => r[1] > 0), sum };
  }
  // 한 판(runId)에 준 명성을 장부에 적어 두고, 언제나 모자란 만큼만 더 줍니다.
  // 다시 일어선 뒤 두 번째로 끝나도 겹쳐 받지 않습니다
  function settle() {
    const l = data(), e = l.led[G.runId] = l.led[G.runId] || { paid: 0, dbl: false, daily: false };
    const f = fame(e), due = f.sum * (e.dbl ? 2 : 1), add = Math.max(0, due - e.paid), before = e.paid;
    e.paid += add; gain(add);
    const run = l.runs.find(r => r.id === G.runId);
    if (run) run.fame = e.paid;
    G.over.tally = { rows: f.rows, sum: f.sum, dbl: e.dbl, before, add };
    save();
    return add;
  }
  on('over', o => {
    const l = data(), led = l.led[G.runId], p = player();
    if (!led) {
      const daily = l.daily !== today();
      l.led[G.runId] = { paid: 0, dbl: false, daily };
      if (daily) l.daily = today();
      const ks = Object.keys(l.led); while (ks.length > 20) delete l.led[ks.shift()];
    }
    const old = l.runs.find(r => r.id === G.runId);
    const run = Object.assign(old || {}, { id: G.runId, house: G.house, lord: leaderName(p.leader), win: !!o.win, kind: o.kind, diff: G.diff, day: G.day, v: G.goals.maxV, fame: 0 });
    if (!old) { l.runs.unshift(run); l.runs.length = Math.min(10, l.runs.length); l.rec.runs++; }
    l.rec.maxV = Math.max(l.rec.maxV, G.goals.maxV);
    if (!l.rec.houses.includes(G.house)) l.rec.houses.push(G.house);
    if (o.win) {
      if (l.rec.wins[G.diff] != null) l.rec.wins[G.diff]++;
      if (!l.rec.best || G.day < l.rec.best) { o.record = l.rec.best > 0; l.rec.best = G.day; }
      const feat = (k, i) => { if (!l.feats[k]) { l.feats[k] = 1; opened(i); } };
      feat('win', 3);
      if (G.diff === 'hard') feat('hard', 6);
      if (o.kind === 'alliance') feat('alliance', 7);
    }
    settle();
    checkAch();
  });

  // ---------- 살 수 있는 유산 ----------
  const costOf = u => u.cost[level(u.id)];
  const buyable = () => TREE.filter(u => costOf(u) != null && costOf(u) <= data().pts);
  function buy(id) {
    const u = UP[id], cost = u && costOf(u);
    if (!u || cost == null || data().pts < cost) return false;
    L.pts -= cost; L.buy[id] = level(id) + 1; save();
    return true;
  }

  // ---------- 첫 화면: 가문의 유산 ----------
  const view = { open: null, cat: 'home' };
  function redraw() {
    const card = document.querySelector('#modal-card'), y = card ? card.scrollTop : 0;
    showStart();
    if (card) card.scrollTop = y;
  }
  registerAct('legacy:open', () => { view.open = !isOpen(); sfx('page'); redraw(); });
  registerAct('legacy:cat', ds => { if (CATS[ds.c]) view.cat = ds.c; sfx('tap'); redraw(); });
  registerAct('legacy:buy', ds => {
    if (buy(ds.id)) { sfx('coin'); say(`강화했습니다. 다음 판부터 적용됩니다: ${UP[ds.id].desc(level(ds.id))}`, 'mine'); } else say('명성이 부족합니다. 한 판을 끝내면 명성을 받습니다.');
    redraw();
  });
  const isOpen = () => (view.open == null ? data().rec.runs > 0 && buyable().length > 0 : view.open);
  const pips = (n, m) => `<span class="lg-pips" aria-hidden="true">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(m - n)}</span>`;
  function treeHtml(cat) {
    return TREE.filter(u => u.cat === cat).map(u => {
      const n = level(u.id), cost = costOf(u), can = cost != null && cost <= L.pts;
      return `<div class="lg-up${n ? ' own' : ''}"><span class="lg-ic">${u.icon}</span><div class="lg-tx"><b>${u.name}</b><small>${u.desc(n || 1)}${n && cost != null ? ` <em>→ ${u.desc(n + 1).match(/[+-]\d+[%명번]*/) || ''}</em>` : ''}</small><span class="lg-lv">${pips(n, u.cost.length)}${n}/${u.cost.length}단계</span></div>` +
        (cost == null ? '<span class="lg-full">최고 단계</span>' : `<button class="btn lg-buy${can ? ' can' : ''}" data-act="legacy:buy" data-id="${u.id}" aria-label="${u.name} 강화, 명성 ${cost} 필요"><small>${can ? '강화하기' : '명성 부족'}</small>명성 ${cost}</button>`) + '</div>';
    }).join('');
  }
  const RESULT = { crown: '왕이 되어 승리', conquest: '땅을 넓혀 승리', alliance: '동맹으로 승리', fall: '패배: 영지를 모두 잃음', other: '패배: 다른 가문이 왕이 됨' };
  function bookHtml() {
    const r = L.rec, w = r.wins, wins = w.easy + w.normal + w.hard;
    let h = `<div class="lg-rec"><div><b>${r.runs}</b><span>끝낸 판</span></div><div><b>${wins}</b><span>승리한 판</span></div><div><b>${r.best ? r.best + '일' : '없음'}</b><span>가장 빠른 승리</span></div></div>
      <p class="lg-note">난이도별 승리: 쉬움 ${w.easy} · 보통 ${w.normal} · 어려움 ${w.hard}<br>가장 많이 가진 영지 ${r.maxV}곳 · 업적 ${Object.keys(L.ach).length}/${ACH.length}</p>`;
    if (!L.runs.length) return h + '<p class="lg-note">아직 끝낸 판이 없습니다.</p>';
    for (const x of L.runs) {
      const t = TRIBE_TEMPLATES[x.house];
      h += `<div class="lg-run${x.win ? ' win' : ''}">${shieldSvg({ color: t.color, emoji: t.sigil }, 'sm')}<div><b>${t.name} 가문 ${esc(x.lord)}</b><small>${RESULT[x.kind] || '기록 없음'}${DIFFS[x.diff] ? ' · ' + DIFFS[x.diff].name : ''}</small><small>${x.day}일 · 영지 ${x.v}곳 · 명성 ${x.fame}</small></div>${x.win ? '<span class="lg-crown">♛&#xFE0E;</span>' : ''}</div>`;
    }
    return h;
  }
  registerCard('start', () => {
    data();
    // 첫 판에는 살 수 있는 것이 없으므로 무엇인지만 한 줄로 알립니다
    if (!L.rec.runs && !L.pts) return '<p class="lg-first"><b>져도 괜찮습니다.</b> 한 판이 끝날 때마다 명성을 받고, 그 명성으로 다음 판을 더 강하게 시작할 수 있습니다.</p>';
    const op = isOpen(), nb = buyable().length, first = L.daily !== today();
    const sub = nb ? `지금 할 수 있는 강화 ${nb}개` : '명성이 모이면 강화할 수 있습니다';
    let h = `<section class="lg-box${op ? ' open' : ''}"><button class="lg-head" data-act="legacy:open" aria-expanded="${op}"><span class="lg-seal">⚜&#xFE0E;</span><span class="lg-tx"><b>다음 판 강화</b><small>${sub}</small></span><span class="lg-pts"><small>가진 명성</small><b>${fmtN(L.pts)}</b></span><span class="lg-arrow">${op ? '▴' : '▾'}</span></button>`;
    if (first && L.rec.runs) h += '<div class="lg-daily">오늘 처음 끝내는 판은 명성을 50% 더 받습니다</div>';
    if (op) h += '<p class="lg-how">한 판이 끝나면 이기든 지든 명성을 받습니다. 여기서 강화한 효과는 <b>다음 판부터 계속</b> 적용됩니다.</p>';
    if (op) {
      h += `<div class="lg-cats" role="tablist">${Object.entries(CATS).map(([k, n]) => `<button role="tab" aria-selected="${view.cat === k}" class="${view.cat === k ? 'on' : ''}" data-act="legacy:cat" data-c="${k}">${n}${k !== 'book' && buyable().some(u => u.cat === k) ? '<i class="lg-dot"></i>' : ''}</button>`).join('')}</div>`;
      h += `<div class="lg-body">${view.cat === 'book' ? bookHtml() : treeHtml(view.cat)}</div>`;
    }
    return h + '</section>';
  }, 40);
  const fmtN = n => Math.floor(n).toLocaleString('ko-KR');

  // ---------- 메뉴: 업적 ----------
  registerCard('menu', () => {
    data();
    const n = Object.keys(L.ach).length;
    return `<details class="lg-ach"><summary><b>업적</b><span>${n}/${ACH.length}</span></summary><div>${ACH.map(a => `<div class="lg-a${L.ach[a.id] ? ' got' : ''}"><span class="lg-ic">${a.icon}</span><div class="lg-tx"><b>${a.name}</b><small>${a.desc}</small></div><span class="lg-f">${L.ach[a.id] ? '달성' : '명성 +' + a.f}</span></div>`).join('')}</div></details>`;
  }, 60);

  // ---------- 결과 화면 ----------
  const ad = (slot, o) => (typeof adBtn === 'function' ? adBtn(slot, o || {}) || '' : '');
  const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countUp(from, to, delay) {
    if (typeof document === 'undefined' || typeof requestAnimationFrame !== 'function' || calm()) return;
    setTimeout(() => {
      const el = document.querySelector('#lg-total');
      if (!el) return;
      const t0 = performance.now() + delay;
      el.textContent = from;
      const step = now => {
        const p = clamp((now - t0) / 700, 0, 1);
        el.textContent = Math.round(from + (to - from) * p);
        if (p < 1 && el.isConnected) requestAnimationFrame(step); else sfx('coin');
      };
      requestAnimationFrame(step);
    }, 0);
  }
  registerCard('over', () => {   // 다시 일어서기
    if (!G || !G.over || !canWind()) return '';
    const b = ad('second_wind', { cls: 'primary' });
    if (!b) return '';
    return `<section class="lg-wind"><b>한 번 더 기회가 있습니다</b><p>${G.over.kind === 'fall' ? '영지 한 곳과 병사를 받아 이어서 합니다. 싸우던 가문들과는 휴전합니다.' : '지원군을 받아 이어서 합니다. 상대의 대관식이 미뤄지고 옛 왕성을 지키는 병사가 절반으로 줄어듭니다.'}</p>${b}</section>`;
  }, 20);
  registerCard('over', () => {   // 명성 셈
    const o = G && G.over, t = o && o.tally;
    if (!t) return '';
    const fresh = !o.shown, total = t.before + t.add; o.shown = true;
    const rows = t.rows.slice();
    if (t.dbl) rows.push(['두 배로 받음', t.sum]);
    if (t.before && !o.doubled) rows.push(['이미 받은 명성', -t.before]);
    const dl = i => (fresh ? ` style="animation-delay:${i * 130}ms"` : '');
    const big = o.doubled ? total : t.add;
    if (fresh || o.pulse) countUp(o.pulse ? t.sum : 0, big, fresh ? rows.length * 130 : 0);
    o.pulse = false;
    const opened = (o.opened || []).map(i => `<div class="lg-new">${shieldSvg({ color: TRIBE_TEMPLATES[i].color, emoji: TRIBE_TEMPLATES[i].sigil }, 'sm')}<span><b>${TRIBE_TEMPLATES[i].name} 가문을 고를 수 있게 되었습니다</b><small>${HOUSE_PERKS[i].name}: ${HOUSE_PERKS[i].desc}</small></span></div>`).join('');
    const nb = buyable().length;
    return `<section class="lg-tally${fresh ? ' anim' : ''}"><h3>이번 판에서 받은 명성</h3><div class="lg-rows">${rows.map((r, i) => `<div${dl(i)}><span>${r[0]}</span><i></i><b>${r[1] > 0 ? '+' : ''}${r[1]}</b></div>`).join('')}</div>
      <div class="lg-sum"${dl(rows.length)}><span>명성</span><b id="lg-total">${big}</b></div>
      ${G.achFame ? `<p class="lg-note">이번 판에서 업적으로 받은 명성 ${G.achFame}점은 따로 쌓였습니다.</p>` : ''}${o.record ? '<p class="lg-note"><b>가장 빠른 승리 신기록입니다!</b></p>' : ''}
      ${ad('fame_double')}${opened}
      <p class="lg-note">가진 명성 <b>${fmtN(data().pts)}</b>. ${nb ? `지금 할 수 있는 강화가 <b>${nb}개</b> 있습니다. 첫 화면의 "다음 판 강화"에서 고르세요.` : '첫 화면의 "다음 판 강화"에서 쓸 수 있습니다.'}</p></section>`;
  }, 30);
  function redrawOver() { if (UI.inGame && typeof showGameOver === 'function' && G && G.over) showGameOver(); markDirty(); }

  // ---------- 광고 ----------
  registerAd('fame_double', {
    perGame: 1, label: () => '명성 두 배로 받기',
    can: () => !!(G && G.over && G.over.tally && !(data().led[G.runId] || {}).dbl),
    reward() {
      if (!G || !G.over || !G.over.tally) return;
      const e = data().led[G.runId];
      if (!e || e.dbl) return;
      e.dbl = true;
      settle();
      G.over.doubled = G.over.pulse = true;
      say(`명성 ${G.over.tally.add}점을 더 받았습니다.`, 'mine');
      redrawOver();
    },
  });

  const canWind = () => !!(G && G.over && !G.over.win && (G.over.kind === 'fall' || G.over.kind === 'other') && !G.wind);
  const helpers = n => { const k = Math.round(n * (1 + G.day / 200)); const a = Math.round(k * 0.3), h = Math.round(k * 0.2); return { spear: k - a - h, archer: a, cav: h }; };
  function refuge() {
    const lost = G.villages[G.goals.lastLost] || { x: MAP_W / 2, y: MAP_H / 2 };
    const byDist = l => l.sort((a, b) => dist(a, lost) - dist(b, lost))[0], all = G.villages.filter(v => v.id !== G.throne);
    const count = v => tribeVillages(v.owner).length;
    return byDist(all.filter(v => v.owner < 0)) ||
      all.filter(v => !v.capital && count(v) > 1).sort((a, b) => sumUnits(a.units) - sumUnits(b.units))[0] ||
      all.sort((a, b) => sumUnits(a.units) - sumUnits(b.units))[0];
  }
  function revive() {
    if (!canWind()) return;
    const kind = G.over.kind, p = player(); let at;
    if (kind === 'fall') {
      const v = refuge(), old = v.owner;
      v.owner = p.id; v.capital = true;
      for (const k of BUILD_ORDER) v.b[k] = 3;
      v.units = helpers(40);
      p.alive = true;
      for (const r of RES) p.res[r] = Math.max(p.res[r], 200);
      if (old >= 0) { const nv = tribeVillages(old); if (nv.length && !nv.some(x => x.capital)) nv[0].capital = true; checkElimination(T(old)); }
      // 멸문할 때 전쟁은 이미 지워졌으므로 마지막까지 싸우던 가문을 기억해 두었다가 휴전합니다
      for (const t of G.tribes) if (!t.isPlayer && t.alive && (atWar(p.id, t.id) || G.goals.foes.includes(t.id))) {
        delete G.wars[relKey(p.id, t.id)];
        addRel(p.id, t.id, Math.max(20, -getRel(p.id, t.id)));
      }
      G.battles = []; at = v;
      log('🚩', `${j(p.name, '이')} ${v.name}에서 다시 일어섰다. 싸우던 가문들과 휴전했다.`, 'story', 3, [p.id]);
      // 다른 가문의 대관식이 코앞이면 숨 돌릴 틈을 줍니다
      const left = crownLeft();
      if (left != null && left < 20) G.throneSince += 20 - left;
    } else {
      const s = G.villages[G.throne], king = s.owner; at = capital(p.id);
      G.throneSince = G.day;
      addUnits(at.units, helpers(60));
      if (king !== p.id) for (const k of UNIT_KEYS) s.units[k] = Math.floor(s.units[k] / 2);
      log('🎺', `지원군이 ${at.name}에 도착했다. 옛 왕성의 병사 절반이 달아나 대관식이 미뤄졌다.`, 'story', 3, [p.id]);
    }
    G.wind = G.day || 1; G.windUntil = G.day + 30;
    G.over = null;
    saveGame();
    if (!UI.inGame) enterGame(); else closeModal();
    if (typeof selectVillage === 'function') selectVillage(at.id);
    sfx('horn');
    say('지원군이 왔습니다. 30일 동안 방어력이 30% 오릅니다.', 'mine');
    markDirty();
  }
  registerAd('second_wind', { perGame: 1, label: () => '지원군 받고 이어서 하기', can: canWind, reward: revive });

  const supply = () => { const pr = tribeProd(player()), o = {}; for (const r of RES) o[r] = Math.max(60, Math.round(pr[r] * 6)); return o; };
  registerAd('supply', {
    perGame: 6, cool: 40, label: () => '6일 치 자원 받기',
    can: () => !!(G && !G.over && player().alive),
    reward() {
      const r = supply(), p = player();
      for (const k of RES) p.res[k] += r[k];
      sfx('coin'); say(`자원을 받았습니다. ${resStr(r)}`, 'mine'); markDirty();
    },
  });
  registerCard('overview', () => {
    const b = G && !G.over ? ad('supply') : '';
    return b ? `<div class="card lg-supply"><div><b>자원 보급</b><small>${resStr(supply())}</small></div>${b}</div>` : '';
  }, 90);

  return {
    KEY, TREE, ACH, data, reload: load, level, buy, buyable, fame: () => fame(data().led[G.runId] || {}),
    points: () => data().pts, perk,
    houseOpen: i => !LOCKS[i] || !!data().feats[LOCKS[i].feat],
    houseHint: i => (LOCKS[i] && !data().feats[LOCKS[i].feat] ? LOCKS[i].hint : ''),
    xp: n => { if (typeof gainPrestige === 'function') guard('legacy.xp', () => gainPrestige(n)); },
  };
})();
