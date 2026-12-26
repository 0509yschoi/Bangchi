'use strict';
// =====================================================
//  왕관 없는 땅 - 떠돌이 사건 (이야기 묶음)
//  사건마다 고를 것이 2~3개 있고, 영주의 성정에 따라 특별한 선택지가 더 열립니다.
//  새 사건은 S(...)로, 이어지는 뒷이야기는 K(...)로 적습니다.
//  결과는 E 묶음으로 적으면 작은 설명(sub)이 저절로 만들어집니다.
// =====================================================

const Stories = (() => {
  // ---------- 기본 도우미 ----------
  const P = () => player();
  const pid = () => G.playerId;
  const cap = () => capital(G.playerId);
  const has = k => P().leader.traits.includes(k);
  const season = () => Math.floor((G.day % YEAR_DAYS) / SEASON_DAYS);   // 0 봄 1 여름 2 가을 3 겨울
  const lord = t => leaderTitle(t);
  const mySize = () => tribeVillages(pid()).length;
  const warring = () => enemiesOf(pid()).length > 0;
  const throneOurs = () => throneOpen() && G.villages[G.throne].owner === pid();
  const men = n => Math.max(1, Math.round(n * (1 + G.day / 160)));       // 뒤로 갈수록 병력 수도 커집니다
  const garrison = () => (cap() ? sumUnits(cap().units) : 0);
  const others = f => G.tribes.filter(t => t.alive && !t.isPlayer && tribeVillages(t.id).length && (!f || f(t)));
  const calm = t => !atWar(t.id, pid());
  const near = t => calm(t) && isNeighbor(t.id, pid());
  const rel = t => getRel(t.id, pid());
  const strRank = () => G.tribes.filter(t => t.alive).sort((a, b) => tribeStrength(b.id) - tribeStrength(a.id)).findIndex(t => t.isPlayer);
  const weak = () => { const n = G.tribes.filter(t => t.alive).length; return n >= 3 && strRank() >= n - 2; };
  const strong = () => mySize() >= 5 && strRank() === 0;
  const afterGrace = () => G.day > diff().grace;

  // 하루 생산량을 기준으로 한 자원 묶음: days({ food: 4 }) = 식량 나흘 치
  function days(o) {
    const pr = tribeProd(P()), out = {};
    for (const r of RES) if (o && o[r]) out[r] = Math.max(5, Math.round(Math.max(8, pr[r]) * o[r] / 5) * 5);
    return out;
  }
  const lossOf = o => { const w = days(o), out = {}; for (const r of RES) if (w[r]) out[r] = Math.floor(Math.min(w[r], Math.max(0, P().res[r]) * 0.4)); return out; };
  const resTxt = (o, sign) => RES.filter(r => o[r]).map(r => `${RES_INFO[r].name} ${sign}${o[r]}`).join(', ');

  // 사건이 다시 그려져도 같은 가문, 같은 영지가 나오도록 d에 적어 둡니다
  function house(d, f) {
    if (d.t != null) { const t = T(d.t); return t && t.alive && !t.isPlayer && (!f || f(t)) ? t : null; }
    const list = others(f);
    if (!list.length) return null;
    const t = pick(list); d.t = t.id; return t;
  }
  function myVillage(d, notCap) {
    if (d.v) { const v = G.villages[+d.v.slice(1)]; if (v && v.owner === pid()) return v; }
    const vs = tribeVillages(pid()), out = notCap ? vs.filter(v => v !== cap()) : vs;
    const v = pick(out.length ? out : vs);
    if (v) d.v = 'v' + v.id;
    return v || null;
  }
  // 상대 영주의 성정에 맞는 말투를 고릅니다
  const voice = (t, map, base) => { const k = t.leader.traits.find(x => map[x]); return k ? map[k] : base; };

  // ---------- 잠시 머무는 효과 ----------
  const KEYN = { prod: '모든 생산량', 'prod.wood': '목재 생산량', 'prod.stone': '석재 생산량', 'prod.food': '식량 생산량', atk: '공격력', def: '방어력',
    speed: '행군 속도', 'build.cost': '건설 비용', 'train.cost': '모집 비용', loot: '전리품', rel: '선물 효과', xp: '가문 경험치 획득량', cap: '병사 한도' };
  const pct = a => (a > 0 ? '+' : '-') + Math.round(Math.abs(a) * 100) + '%';
  function addBuff(name, icon, key, amt, len) {
    G.buffs = G.buffs.filter(b => !(b.name === name && b.key === key));
    G.buffs.push({ id: 'b' + (G.nid++), name, icon, key, amt, until: G.day + len });
    markDirty();
  }
  registerDefaults(g => {
    g.buffs = g.buffs || [];
    g.storyQueue = g.storyQueue || [];
    if (g.heir === undefined) g.heir = null;
  });
  registerMod((key, tid) => {
    if (!G || !G.buffs || tid !== G.playerId) return 0;
    let s = 0;
    for (const b of G.buffs) if (b.key === key && b.until > G.day) s += b.amt;
    return s;
  });
  registerCard('overview', () => {
    if (!G || !G.buffs) return '';
    const list = G.buffs.filter(b => b.until > G.day).map(b => {
      const good = b.key.endsWith('.cost') ? b.amt < 0 : b.amt > 0;
      return `<span class="chip ${good ? 'good' : 'bad'}">${b.icon} ${b.name} · ${KEYN[b.key] || ''} ${pct(b.amt)} · ${b.until - G.day}일 남음</span>`;
    });
    if (G.heir && TRAITS[G.heir.trait]) list.push(`<span class="chip">📖 후계자가 배우는 성격 · ${TRAITS[G.heir.trait].name}</span>`);
    return list.length ? `<div class="chips st-buffs" style="margin-bottom:8px">${list.join('')}</div>` : '';
  }, 30);

  // ---------- 이어지는 이야기 ----------
  function later(len, id, data) { G.storyQueue.push({ id, day: G.day + (Array.isArray(len) ? rint(len[0], len[1]) : len), data: data || {} }); }
  on('day', () => {
    if (!G.buffs) return;
    if (G.buffs.some(b => b.until <= G.day)) { G.buffs = G.buffs.filter(b => b.until > G.day); markDirty(); }
    if (!G.storyQueue.length || G.events.length > 4 || !P().alive) return;
    const i = G.storyQueue.findIndex(q => q.day <= G.day);
    if (i < 0) return;
    const q = G.storyQueue.splice(i, 1)[0];
    if (q.data.t != null && !T(q.data.t).alive) return;   // 상대 가문이 사라졌으면 이야기도 끝납니다
    queueEvent('story', Object.assign({ id: q.id, k: true }, q.data));
  });

  // ---------- 영주와 후계자 ----------
  function addTrait(l, k) {
    if (!TRAITS[k] || l.traits.includes(k)) return false;
    const i = l.traits.findIndex(x => TRAITS[x].opp === k || TRAITS[k].opp === x);
    if (i >= 0) l.traits[i] = k;
    else if (l.traits.length >= 3) l.traits[l.traits.length - 1] = k;
    else l.traits.push(k);
    return true;
  }
  on('succession', () => {
    G.storyQueue = G.storyQueue.filter(q => !q.id.startsWith('heir_'));
    if (!G.heir) return;
    const k = G.heir.trait, l = P().leader;
    G.heir = null;
    if (!TRAITS[k]) return;
    addTrait(l, k);
    rec('📖', `새 영주 ${j(leaderName(l), '은')} 어릴 때 배운 대로 ${TRAITS[k].adj} 성격을 갖게 됐다.`, 'leader');
  });

  // 연대기에만 적습니다 (알림은 선택 결과가 대신하므로 겹치지 않게)
  function rec(icon, text, kind) { const f = onLog; onLog = null; try { log(icon, text, kind || 'story', 2, [pid()]); } finally { onLog = f; } }
  const hasXp = () => typeof Legacy !== 'undefined' && !!Legacy.xp;
  const hasOff = () => typeof Officers !== 'undefined' && !!Officers.offer;

  // ---------- 결과 묶음 E ----------
  // cost 낼 자원(일수), gain 얻을 자원(일수), loss 잃을 자원(가진 것의 40%까지), units 병사 얻기, men 보낼 병사(음수), hurt 잃을 병사,
  // buff [이름,그림,key,값,날수] 또는 그 배열, rel [가문,값] 또는 그 배열, relAll, build [건물,값], xp, age, trait, heir,
  // officer, peace, war, foeWar, score [가문,값], later [날수,id,data], act 함수, note 덧붙일 설명, desc 설명 바꾸기, log [그림,글,종류], say 결과 글
  const many = x => (Array.isArray(x[0]) ? x : [x]);
  function fix(e) {   // 그 순간의 숫자로 굳힙니다
    const o = Object.assign({}, e);
    if (e.cost) o.cost = days(e.cost);
    if (e.gain) o.gain = days(e.gain);
    if (e.loss) o.loss = lossOf(e.loss);
    if (e.odds) o.odds = { p: Math.max(0.05, Math.min(0.95, e.odds.p)), win: fix(e.odds.win), lose: fix(e.odds.lose) };
    return o;
  }
  function describe(o) {
    const s = [];
    if (o.desc) return o.desc;
    if (o.cost) s.push(`${resTxt(o.cost, '')} 사용`);
    if (o.men) s.push(`병사 ${-o.men}명 줄어듦`);
    if (o.gain) s.push(resTxt(o.gain, '+'));
    if (o.loss && resTxt(o.loss, '')) s.push(`${resTxt(o.loss, '')} 잃음`);
    if (o.hurt) s.push(`병사 ${Math.min(o.hurt, Math.max(0, garrison() - 2))}명 잃음`);
    if (o.units) for (const k of UNIT_KEYS) if (o.units[k]) s.push(`${UNITS[k].name} +${o.units[k]}`);
    if (o.build) s.push(`수도 ${BUILDINGS[o.build[0]].name} ${o.build[1] > 0 ? '+' : ''}${o.build[1]}단계`);
    if (o.buff) for (const b of many(o.buff)) s.push(`${KEYN[b[2]]} ${pct(b[3])} (${b[4]}일)`);
    if (o.rel) for (const [t, n] of many(o.rel)) s.push(`${j(t.name, '과')} 관계 ${n > 0 ? '+' : ''}${n}`);
    if (o.relAll) s.push(`다른 가문 모두와 관계 ${o.relAll > 0 ? '+' : ''}${o.relAll}`);
    if (o.officer) s.push(hasOff() ? '새 가신 후보가 찾아옴' : `창병 +${men(5)}`);
    if (o.age) s.push(o.age < 0 ? `영주가 건강해져 나이 ${o.age}` : `영주 건강이 나빠져 나이 +${o.age}`);
    if (o.trait) s.push(`영주가 ${TRAITS[o.trait].adj} 성격을 얻음`);
    if (o.heir) s.push(`후계자가 ${TRAITS[o.heir].adj} 성격을 배움`);
    if (o.peace) s.push(`${j(o.peace.name, '과')} 평화 협정`);
    if (o.war || o.foeWar) s.push(`${j((o.war || o.foeWar).name, '과')} 전쟁 시작`);
    if (o.xp && hasXp()) s.push(`가문 경험치 ${o.xp > 0 ? '+' : ''}${o.xp}`);
    if (o.odds) s.push(`성공 확률 ${Math.round(o.odds.p * 100)}% (성공: ${describe(o.odds.win).split(' · ').join(', ') || '아무 일 없음'} / 실패: ${describe(o.odds.lose).split(' · ').join(', ') || '얻는 것 없음'})`);
    if (o.note) s.push(o.note);
    return s.filter(Boolean).join(' · ');
  }
  function takeMen(n) {
    const c = cap(); if (!c) return;
    n = Math.min(n, Math.max(0, sumUnits(c.units) - 2));
    while (n > 0) { const k = UNIT_KEYS.reduce((a, b) => (c.units[a] >= c.units[b] ? a : b)); if (c.units[k] <= 0) break; c.units[k]--; n--; }
  }
  function apply(o) {
    const p = P(), c = cap();
    if (!p || !p.alive) return '';
    for (const r of RES) {
      if (o.cost && o.cost[r]) p.res[r] = Math.max(0, p.res[r] - o.cost[r]);
      if (o.loss && o.loss[r]) p.res[r] = Math.max(0, p.res[r] - o.loss[r]);
      if (o.gain && o.gain[r]) p.res[r] += o.gain[r];
    }
    if (o.men) takeMen(-o.men);
    if (o.hurt) takeMen(o.hurt);
    if (o.units && c) addUnits(c.units, o.units);
    if (o.build && c) c.b[o.build[0]] = clamp(c.b[o.build[0]] + o.build[1], o.build[0] === 'wall' ? 0 : 1, MAX_LEVEL);
    if (o.buff) for (const b of many(o.buff)) addBuff(...b);
    if (o.rel) for (const [t, n] of many(o.rel)) addRel(p.id, t.id, n);
    if (o.relAll) for (const t of others(calm)) addRel(p.id, t.id, o.relAll);
    if (o.xp && hasXp()) guard('stories.xp', () => Legacy.xp(o.xp));
    if (o.age) p.leader.age = Math.max(18, p.leader.age + o.age);
    if (o.trait) addTrait(p.leader, o.trait);
    if (o.heir) G.heir = { trait: o.heir };
    if (o.officer) { if (!(hasOff() && guard('stories.officer', () => Officers.offer(), false)) && c) c.units.spear += men(5); }
    if (o.score) { const w = G.wars[relKey(p.id, o.score[0].id)]; if (w) w.sc[p.id] = (w.sc[p.id] || 0) + o.score[1]; }
    if (o.peace) makePeace(p.id, o.peace.id);
    if (o.war) declareWar(p.id, o.war.id, 'player');
    if (o.foeWar) declareWar(o.foeWar.id, p.id, 'grudge');
    if (o.later) later(...o.later);
    if (o.act) o.act();
    if (o.log) rec(...o.log);
    let say = o.say || '';
    if (o.odds) { const r = apply(chance(o.odds.p) ? o.odds.win : o.odds.lose); say = r || say; }
    markDirty();
    return say;
  }
  // 선택지. e.tr 이 있으면 영주에게 그 성정이 있을 때만 나옵니다
  function ch(label, e = {}) {
    if (e.tr && !has(e.tr)) return null;
    const o = fix(e), c = cap();
    const broke = !!(o.cost && !canAfford(P().res, o.cost)) || !!(o.men && garrison() < -o.men + 2);
    const full = !!(o.build && o.build[1] > 0 && c && c.b[o.build[0]] >= MAX_LEVEL);
    const sub = describe(o);
    return { label: (e.tr ? `[${TRAITS[e.tr].name}] ` : '') + label, sub: full ? '이미 최고 단계입니다' : sub, disabled: broke || full,
      icon: e.icon, trait: e.tr, fn: () => apply(o) };
  }
  function build(fn, d) {
    const def = fn(d);
    if (!def) return null;
    def.choices = def.choices.filter(Boolean);
    if (def.choices.every(c => c.disabled)) def.choices.push(ch('아무것도 하지 않는다', { note: '자원이나 병사가 모자람', say: '자원이나 병사가 모자라 그냥 넘어갔습니다.' }));
    return def;
  }
  const alive = () => !!(G && !G.over && P().alive && cap());
  // 떠돌이 사건과 뒷이야기
  function S(id, weight, when, make) { registerStory({ id, weight, when: d => alive() && !(d && d.k) && (!when || !!when(d || {})), make: d => build(make, d || {}) }); }
  function K(id, when, make) { registerStory({ id, weight: 0, chain: true, when: d => alive() && !!(d && d.k) && (!when || !!when(d)), make: d => build(make, d) }); }

  // =====================================================
  //  1. 처음 걸음 (60일 이전)
  // =====================================================
  S('steward', 5, () => G.day < 60, () => ({
    icon: '🗝️', title: '무엇부터 할까요?',
    text: `집사 베르트가 할 일 목록을 들고 찾아왔습니다.\n\n"영주님, 일꾼이 모자라 한꺼번에 다 할 수는 없습니다. 건물부터 지을까요, 병사부터 모을까요?"`,
    choices: [
      ch('건물부터 짓는다', { buff: ['건설 우선', '🔨', 'build.cost', -0.15, 20], say: '일꾼들이 공사를 시작했습니다. 당분간 건설 비용이 줄어듭니다.' }),
      ch('병사부터 모은다', { buff: ['병사 모집 우선', '🛡️', 'train.cost', -0.2, 20], say: '병영 앞에 지원자들이 줄을 섰습니다. 당분간 모집 비용이 줄어듭니다.' }),
      ch('나도 일꾼들과 함께 일한다', { tr: 'diligent', buff: [['함께 일하는 영주', '⛏️', 'prod', 0.15, 25]], say: '영주가 직접 삽을 들자 모두 더 열심히 일했습니다. 생산량이 늘어납니다.' }),
      ch('베르트에게 전부 맡긴다', { tr: 'lazy', gain: { wood: 3, stone: 3, food: 3 }, say: '베르트가 한숨을 쉬면서도 일을 훌륭하게 해냈습니다. 창고에 자원이 쌓였습니다.' }),
    ] }));

  S('settlers', 4, () => G.day < 70, () => ({
    icon: '🛒', title: '살 곳을 찾는 가족',
    text: `짐수레를 끌고 온 가족이 ${cap().name}에 도착했습니다. 살 곳을 찾아 석 달을 걸었다고 합니다.\n\n할머니가 부탁합니다. "농사든 나무 베는 일이든 열심히 하겠습니다. 여기서 살게 해 주세요."`,
    choices: [
      ch('밭을 주고 농사를 맡긴다', { cost: { food: 3 }, build: ['farm', 1], say: '가족이 빈 밭을 일구었습니다. 수도의 농지가 1단계 올랐습니다.', log: ['🛒', '살 곳을 찾아온 가족을 받아들여 밭을 주었다.'] }),
      ch('숲 근처에 집을 주고 나무 베는 일을 맡긴다', { cost: { food: 3 }, build: ['lumber', 1], say: '가족이 벌목 일을 시작했습니다. 수도의 벌목장이 1단계 올랐습니다.' }),
      ch('밭과 함께 겨울 식량까지 준다', { tr: 'generous', cost: { food: 5 }, build: ['farm', 1], units: { spear: men(3) }, xp: 8, say: '가족이 밭을 일구었고, 아들들은 은혜를 갚겠다며 친구들과 함께 창병이 되었습니다.' }),
      ch('형편이 어려워 돌려보낸다', { gain: { wood: 2 }, note: '짐을 덜려고 목재를 두고 감', say: '가족은 무거운 목재를 내려놓고 다시 길을 떠났습니다.' }),
    ] }));

  S('first_tax', 4, () => G.day < 80, () => ({
    icon: '🌱', title: '세금을 미뤄 달라는 농부들',
    text: `농부들이 찾아왔습니다. 세금을 내고 나면 밭에 뿌릴 씨앗이 모자란다고 합니다.\n\n촌장 우르가 부탁합니다. "이번 세금만 미뤄 주시면 농사를 잘 지어 보답하겠습니다."`,
    choices: [
      ch('세금을 미뤄 준다', { loss: { food: 2 }, buff: ['넉넉한 씨앗', '🌱', 'prod.food', 0.25, 25], say: '농부들이 씨앗을 넉넉히 뿌렸습니다. 당분간 식량이 더 많이 납니다.' }),
      ch('세금을 그대로 걷는다', { gain: { food: 5 }, buff: ['모자란 씨앗', '🥀', 'prod.food', -0.1, 20], say: '세금은 다 걷었지만 씨앗이 모자랍니다. 당분간 식량 생산량이 줄어듭니다.' }),
      ch('씨앗을 빌려주고 이자를 받는다', { tr: 'greedy', gain: { food: 3 }, buff: ['빌려준 씨앗', '⚖️', 'prod.food', 0.15, 20], say: '이자도 받고 밭에 씨앗도 다 뿌렸습니다. 우르는 조금 서운한 얼굴입니다.' }),
    ] }));

  S('greeting', 4, d => G.day < 80 && house(d, near), d => {
    const t = house(d, near); if (!t) return null;
    const v = voice(t, {
      warlike: '"긴 인사는 싫소. 우리와 싸울 생각인지, 친하게 지낼 생각인지만 알려 주시오."',
      kind: '"오늘 아침에 구운 빵입니다. 맛있게 드시고 앞으로 잘 지내요."',
      cunning: '"친하게 지냅시다. 서로 도울 일이 생길지도 모르니까요."',
      paranoid: '"빵에 독은 없소. 못 믿겠으면 우리 사절에게 먼저 먹여 보시오."',
      greedy: '"이번 빵은 공짜요. 다음부터는 돈을 받겠소."',
      lazy: '"직접 가려고 했는데 너무 멀어서 편지로 대신하오."',
    }, '"이웃이 되었으니 앞으로 사이좋게 지냅시다."');
    return { portrait: t, title: '이웃 가문의 첫인사',
      text: `이웃인 ${t.name}에서 사절이 빵을 선물로 들고 왔습니다. ${j(lord(t), '이')} 쓴 편지도 있습니다.\n\n${v}`,
      choices: [
        ch('답례로 식량을 보낸다', { cost: { food: 2 }, rel: [t, 18], say: `${t.name}의 사절이 기뻐하며 돌아갔습니다. 두 가문 사이가 좋아졌습니다.` }),
        ch('사절에게 우리 병사들을 보여 준다', { rel: [t, -5], buff: ['튼튼한 수비', '🛡️', 'def', 0.12, 30], say: '사절이 겁을 먹고 돌아갔습니다. 병사들은 더 열심히 성을 지킵니다.' }),
        ch('사절과 빵을 나눠 먹으며 논다', { tr: 'kind', rel: [t, 26], say: '사절이 즐거워서 하루 더 묵고 갔습니다. 두 가문 사이가 아주 좋아졌습니다.' }),
        ch('사절에게 빵을 먼저 먹여 본다', { tr: 'paranoid', rel: [t, -2], xp: 8, buff: ['철저한 경계', '👁️', 'def', 0.15, 30], say: '빵에는 아무 문제가 없었습니다. 사절은 조금 서운해했지만, 성의 경계는 더 단단해졌습니다.' }),
      ] };
  });

  S('boar', 3, () => G.day < 120, () => ({
    icon: '🐗', title: '창고에 들어온 멧돼지',
    text: `커다란 멧돼지가 식량 창고에 들어와 나가지 않습니다. 창고지기는 이틀째 지붕 위에 피해 있습니다.\n\n"영주님, 살려 주세요! 순무를 다 먹더니 이제 저를 쳐다봅니다!"`,
    choices: [
      ch('병사들을 보내 잡는다', { odds: { p: 0.65, win: { gain: { food: 4 }, say: '병사들이 멧돼지를 잡았습니다. 저녁에 다 함께 고기를 구워 먹고도 남았습니다.' }, lose: { loss: { food: 2 }, say: '멧돼지가 창고 벽을 부수고 달아났습니다. 식량도 일부 잃었습니다.' } } }),
      ch('먹이를 놓아 숲으로 돌려보낸다', { cost: { food: 1 }, buff: ['안전한 창고', '🌰', 'prod.food', 0.12, 15], say: '멧돼지가 먹이를 따라 얌전히 숲으로 돌아갔습니다. 일꾼들도 마음 놓고 일합니다.' }),
      ch('내가 직접 쫓아낸다', { tr: 'brave', gain: { food: 5 }, xp: 10, say: '영주가 맨손으로 멧돼지를 몰아냈습니다. 놀란 주민들이 식량을 선물했습니다.', log: ['🐗', `${j(lord(P()), '이')} 창고에 들어온 멧돼지를 맨손으로 쫓아냈다.`] }),
    ] }));

  // =====================================================
  //  2. 가볍고 우스운 일
  // =====================================================
  S('goat', 1.4, d => house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { icon: '🐐', title: '편지를 먹은 염소',
      text: `${j(t.name, '이')} 친하게 지내자는 편지를 보냈는데, 우리 염소가 먹어 버렸습니다. 답장을 해야 하는데 내용을 모릅니다.\n\n서기 필이 고개를 숙입니다. "죄송합니다. 잠깐 한눈판 사이에 그만..."`,
      choices: [
        ch('솔직하게 말하고 사과한다', { odds: { p: 0.7, win: { rel: [t, 15], say: `${j(lord(t), '이')} 답장을 보냈습니다. "하하, 우리 염소도 작년에 편지를 먹었소. 괜찮소."` }, lose: { rel: [t, -8], say: '상대가 화를 냈습니다. "지금 우리를 놀리는 것이오?"' } } }),
        ch('편지 내용을 짐작해서 답장한다', { cost: { wood: 1 }, rel: [t, 5], say: '다행히 짐작이 맞았습니다. 상대는 아무것도 모르고 답장에 만족했습니다.' }),
        ch('선물을 보내겠다는 내용이었다고 우긴다', { tr: 'cunning', gain: { wood: 4, stone: 3 }, say: '상대가 그 말을 믿고 목재와 석재를 보냈습니다. 진실은 염소만 압니다.' }),
      ] };
  });

  S('hen', 1.2, null, () => ({
    icon: '🥚', title: '투구에 알을 낳은 암탉',
    text: `암탉이 훈련대장 브람의 투구 안에 알을 낳았습니다. 브람은 사흘째 투구를 못 쓰고 있습니다.\n\n"병아리가 나올 때까지만 이대로 두면 안 되겠습니까?"`,
    choices: [
      ch('병아리가 나올 때까지 기다려 준다', { buff: ['병아리 지킴이', '🐣', 'def', 0.1, 25], cost: { food: 1 }, say: '병아리 여섯 마리가 태어났습니다. 병사들이 병아리를 지키려고 성을 더 열심히 지킵니다.' }),
      ch('브람에게 새 투구를 만들어 준다', { cost: { stone: 2 }, buff: ['새 투구', '⛑️', 'atk', 0.1, 25], say: '새 투구를 받은 브람이 신나서 병사들을 훈련시킵니다. 공격력이 올랐습니다.' }),
      ch('이참에 모두 쉬게 한다', { tr: 'lazy', gain: { food: 2 }, buff: ['꿀 같은 휴식', '💤', 'prod', 0.1, 15], say: '모두 푹 쉬고 나니 일이 더 잘됩니다. 생산량이 올랐습니다.' }),
    ] }));

  S('kitchen_ghost', 1.2, null, () => ({
    icon: '👻', title: '부엌에 나타난 유령',
    text: `밤마다 부엌에서 이상한 소리가 나고 치즈가 없어집니다. 하인들은 유령이 나온다며 무서워합니다.\n\n요리장 마르타가 말합니다. "유령인지 도둑인지 모르겠지만, 이러다 치즈가 다 없어지겠어요."`,
    choices: [
      ch('밤에 숨어서 지켜본다', { gain: { food: 3 }, say: '범인은 배고픈 서기 필이었습니다. 필이 숨겨 둔 식량도 되찾았습니다.' }),
      ch('유령에게 음식을 차려 준다', { cost: { food: 1 }, relAll: 4, note: '좋은 소문이 퍼짐', say: '유령에게도 친절한 영주라는 소문이 퍼졌습니다. 다른 가문들이 우리를 좋게 봅니다.' }),
      ch('무서우니 벽을 고치고 문을 잠근다', { tr: 'craven', gain: { stone: 3 }, build: ['wall', 1], say: '유령이 무서워 벽을 고쳤는데 성벽이 더 튼튼해졌습니다. 쓰고 남은 석재도 챙겼습니다.' }),
    ] }));

  S('bard', 1.4, null, () => ({
    icon: '🎵', title: '영주님의 노래',
    text: `떠돌이 시인 핀이 영주님의 노래를 지어 왔습니다. 그런데 노래 속 영주는 자꾸 말에서 떨어집니다.\n\n"떨어져도 다시 일어나는 영웅입니다! 사람들은 이런 이야기를 좋아해요."`,
    choices: [
      ch('재미있으니 그대로 부르게 한다', { cost: { food: 1.5 }, relAll: 6, say: '노래가 다른 가문에서도 인기를 끌었습니다. 모두가 우리를 친근하게 여깁니다.' }),
      ch('싸움에서 이기는 노래로 바꾸게 한다', { cost: { food: 1.5 }, buff: ['승리의 노래', '🎵', 'atk', 0.12, 25], say: '병사들이 새 노래를 부르며 힘을 냅니다. 공격력이 올랐습니다.' }),
      ch('내가 왕이 되는 노래를 만들게 한다', { tr: 'ambitious', cost: { food: 2 }, buff: ['왕의 노래', '👑', 'atk', 0.15, 30], xp: 12, say: '노래를 들은 병사들이 영주를 왕으로 만들겠다며 의욕에 넘칩니다.' }),
    ] }));

  S('portrait', 1.1, null, () => ({
    icon: '🎨', title: '코가 큰 초상화',
    text: `유명한 화가 루치가 영주님의 초상화를 완성했습니다. 그런데 그림 속 코가 실제보다 훨씬 큽니다.\n\n루치가 당당하게 말합니다. "저는 본 대로 그렸습니다."`,
    choices: [
      ch('웃어넘기고 벽에 걸어 둔다', { cost: { wood: 1 }, relAll: 5, say: '찾아온 사절마다 초상화를 보고 웃습니다. 덕분에 다른 가문들과 친해졌습니다.' }),
      ch('다른 영주의 초상화라고 속여 판다', { odds: { p: 0.5, win: { gain: { stone: 4 }, say: '초상화가 비싸게 팔렸습니다. 값은 석재로 받았습니다.' }, lose: { relAll: -4, say: '거짓말이 들통났습니다. 다른 가문들이 기분 나빠합니다.' } } }),
      ch('두 장을 더 그리게 해서 판다', { tr: 'greedy', gain: { wood: 2, stone: 4 }, say: '뜻밖에 인기가 많아 모두 팔렸습니다. 값은 목재와 석재로 받았습니다.' }),
    ] }));

  S('pigeon', 1.6, d => others(calm).length >= 2 && house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { icon: '🕊️', title: '잘못 날아온 비둘기',
      text: `편지를 나르는 비둘기가 길을 잃고 우리 성에 왔습니다. 다리에 ${t.name}의 비밀 편지가 묶여 있습니다.\n\n서기 필이 속삭입니다. "몰래 뜯어보고 다시 붙일 수 있습니다. 어떻게 할까요?"`,
      choices: [
        ch('읽지 않고 돌려보낸다', { rel: [t, 14], say: `${j(lord(t), '이')} 답장을 보냈습니다. "읽지 않고 돌려주어 고맙소. 잊지 않겠소."` }),
        ch('몰래 읽고 돌려보낸다', { odds: { p: 0.6, win: { gain: { wood: 3, stone: 3, food: 3 }, say: '편지에 버려진 창고의 위치가 적혀 있었습니다. 찾아가서 자원을 가져왔습니다.' }, lose: { rel: [t, -18], say: '몰래 읽은 것을 들켰습니다. 상대가 크게 화를 냈습니다.' } } }),
        ch('가짜 편지로 바꿔 보낸다', { tr: 'cunning', buff: ['가짜 편지', '🕊️', 'def', 0.18, 35], rel: [t, 6], say: `${j(t.name, '이')} 가짜 편지를 믿었습니다. 우리를 든든한 이웃으로 여기고, 우리 성의 약점은 잘못 알게 되었습니다.` }),
        ch('비둘기를 돌봐 주고 돌려보낸다', { tr: 'kind', cost: { food: 1 }, rel: [t, 20], say: '비둘기가 기운을 차리고 돌아갔습니다. 며칠 뒤 고맙다는 편지가 왔습니다.' }),
      ] };
  });

  S('soup', 1.1, null, () => ({
    icon: '🍲', title: '수프 대결',
    text: `요리장 마르타와 병영 요리사 오토가 누구 수프가 더 맛있는지 다투고 있습니다. 성 사람들도 두 편으로 나뉘었습니다.\n\n둘이 영주님께 수프를 내밉니다. "드셔 보시고 누가 이겼는지 정해 주세요!"`,
    choices: [
      ch('마르타의 수프를 고른다', { buff: ['든든한 식사', '🍲', 'prod.food', 0.15, 20], say: '신난 마르타가 농부들에게도 수프를 나눠 주었습니다. 식량 생산량이 올랐습니다.' }),
      ch('오토의 수프를 고른다', { buff: ['맛있는 병영 식사', '🥄', 'train.cost', -0.12, 20], say: '병영 밥이 맛있다는 소문에 지원자가 늘었습니다. 모집 비용이 줄어듭니다.' }),
      ch('두 수프를 섞어 본다', { odds: { p: 0.4, win: { gain: { food: 5 }, xp: 6, say: '섞었더니 정말 맛있습니다! 이웃 마을 사람들이 식량을 들고 와서 바꿔 갔습니다.' }, lose: { loss: { food: 1 }, say: '맛이 없어서 모두 버렸습니다. 재료만 낭비했습니다.' } } }),
      ch('둘 다 칭찬하고 모두에게 나눠 준다', { tr: 'generous', cost: { food: 1 }, buff: ['사이좋은 성', '❤️', 'prod', 0.12, 20], say: '마르타와 오토가 화해했습니다. 배부른 사람들이 더 열심히 일합니다.' }),
    ] }));

  S('cat', 1, null, () => ({
    icon: '🐈', title: '쥐 잡는 고양이',
    text: `회색 고양이 한 마리가 매일 아침 식량 창고에 와서 쥐를 잡습니다. 어제는 열한 마리나 잡았습니다.\n\n창고지기가 묻습니다. "정말 쓸모 있는 녀석입니다. 상을 줄까요?"`,
    choices: [
      ch('생선을 주고 창고를 맡긴다', { cost: { food: 1 }, buff: ['창고지기 고양이', '🐈', 'prod.food', 0.15, 30], say: '고양이 덕분에 쥐가 사라졌습니다. 버리는 식량이 없어 생산량이 올랐습니다.' }),
      ch('아이들에게 이름을 짓게 한다', { relAll: 3, xp: 5, say: '아이들이 이름을 열네 개나 지었습니다. 이 귀여운 이야기가 다른 가문에도 퍼졌습니다.' }),
      ch('고양이 옆에서 낮잠을 잔다', { tr: 'lazy', age: -1, buff: ['편안한 낮잠', '💤', 'prod', 0.08, 20], say: '영주가 푹 자고 건강해졌습니다. 성 분위기도 한결 편안합니다.' }),
    ] }));

  // =====================================================
  //  3. 철마다 오는 일
  // =====================================================
  S('flood', 3, d => season() === 0 && myVillage(d), d => {
    const v = myVillage(d); if (!v) return null;
    return { icon: '🌊', title: '넘치려는 강물',
      text: `봄이 되어 눈이 녹으면서 ${v.name} 옆의 강물이 크게 불었습니다. 오늘 밤 강둑이 무너질 수 있습니다.\n\n주민들이 묻습니다. "둑을 쌓을까요, 아니면 대피할까요?"`,
      choices: [
        ch('석재로 둑을 쌓는다', { cost: { stone: 3 }, buff: ['튼튼한 강둑', '🌊', 'prod.food', 0.18, 30], say: '둑이 강물을 막아 냈습니다. 밭에 물이 넉넉해 식량 생산량이 올랐습니다.' }),
        ch('주민들을 대피시킨다', { loss: { food: 3 }, xp: 5, say: '밭이 물에 잠겨 식량을 잃었습니다. 다행히 다친 사람은 없습니다.' }),
        ch('밤새 주민들과 모래주머니를 쌓는다', { tr: 'diligent', buff: ['앞장서는 영주', '💪', 'prod', 0.15, 25], say: '아침까지 모두 힘을 합쳐 강물을 막았습니다. 감동한 주민들이 더 열심히 일합니다.' }),
      ] };
  });

  S('sowing', 2.5, () => season() === 0, () => ({
    icon: '🌼', title: '봄의 첫 밭갈이',
    text: `이 마을에서는 봄마다 영주가 첫 밭을 갑니다. 마을 사람들이 벌써 구경하러 모였습니다.\n\n촌장 우르가 웃으며 말합니다. "영주님, 소는 준비해 두었습니다. 직접 해 보시겠습니까?"`,
    choices: [
      ch('직접 밭을 간다', { cost: { food: 1 }, buff: ['영주의 밭', '🌼', 'prod.food', 0.2, 25], say: '줄은 삐뚤빼뚤했지만 모두 즐거워했습니다. 식량 생산량이 올랐습니다.' }),
      ch('식량을 나눠 주고 축제를 연다', { cost: { food: 3 }, relAll: 6, xp: 5, say: '다른 가문 사람들도 놀러 와 함께 즐겼습니다. 다른 가문들과 사이가 좋아졌습니다.' }),
      ch('소에게 맡기고 구경만 한다', { tr: 'lazy', buff: ['똑똑한 소', '🐂', 'prod.food', 0.22, 25], say: '소가 혼자서도 밭을 반듯하게 갈았습니다. 영주가 하는 것보다 나았습니다.' }),
    ] }));

  S('drought', 3, () => season() === 1, () => ({
    icon: '☀️', title: '비가 오지 않는 여름',
    text: `20일째 비가 오지 않아 우물이 말라 가고 농작물이 시들고 있습니다.\n\n농부가 부탁합니다. "영주님, 이대로 두면 농사를 망칩니다. 물길을 내든 식량을 풀든 도와주세요."`,
    choices: [
      ch('강에서 밭까지 물길을 낸다', { cost: { stone: 2, wood: 2 }, build: ['farm', 1], say: '밭에 물이 들어왔습니다. 수도의 농지가 1단계 올랐습니다.' }),
      ch('창고의 식량을 나눠 준다', { cost: { food: 3 }, buff: ['고마운 주민들', '☀️', 'prod', 0.1, 20], say: '얼마 뒤 비가 왔습니다. 배를 곯지 않은 주민들이 더 열심히 일합니다.' }),
      ch('비가 올 때까지 기다린다', { odds: { p: 0.45, win: { gain: { food: 4 }, say: '다음 날 새벽에 비가 쏟아졌습니다. 농작물이 살아나 식량을 거두었습니다.' }, lose: { buff: ['시든 밭', '🥀', 'prod.food', -0.2, 20], say: '비가 오지 않아 농작물이 시들었습니다. 당분간 식량 생산량이 줄어듭니다.' } } }),
    ] }));

  S('summer_night', 2.2, d => season() === 1 && house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { icon: '🎆', title: '여름밤 등불 축제',
      text: `여름밤, 강에 등불을 띄우는 축제가 열렸습니다. ${t.name}의 영주도 놀러 왔습니다.\n\n${j(lord(t), '이')} 말합니다. "오늘은 영주가 아니라 이웃으로 왔소. 같이 즐겨도 되겠소?"`,
      choices: [
        ch('함께 등불을 띄운다', { cost: { wood: 1 }, rel: [t, 20], say: '두 영주가 나란히 등불을 띄우며 이야기를 나눴습니다. 사이가 많이 좋아졌습니다.', log: ['🎆', `여름 축제에서 ${t.name}의 영주와 함께 등불을 띄웠다.`, 'diplo'] }),
        ch('등불 시장을 열어 물건을 판다', { cost: { wood: 2 }, gain: { food: 4, stone: 2 }, say: '시장이 새벽까지 붐볐습니다. 등불을 팔아 식량과 석재를 벌었습니다.' }),
        ch('숨어 있는 호위병이 없는지 살핀다', { tr: 'paranoid', rel: [t, 6], xp: 10, say: `수풀에 숨은 호위병 여섯 명을 찾아냈습니다. ${j(lord(t), '이')} 웃으며 말했습니다. "눈이 참 좋으시오. 들켰구려."` }),
      ] };
  });

  S('harvest_moon', 3, () => season() === 2, () => ({
    icon: '🌕', title: '큰 풍년',
    text: `올해 농사가 아주 잘돼 창고에 다 넣지 못할 만큼 식량이 많습니다.\n\n집사 베르트가 웃으며 묻습니다. "이런 풍년은 십 년 만입니다. 남는 식량을 어떻게 할까요?"`,
    choices: [
      ch('모두 저장한다', { gain: { food: 7 }, say: '창고가 식량으로 가득 찼습니다. 베르트가 뿌듯해합니다.' }),
      ch('상인에게 판다', { gain: { wood: 4, stone: 4 }, say: '식량을 팔고 목재와 석재를 받았습니다.' }),
      ch('다른 가문들과 나눈다', { gain: { food: 2 }, relAll: 9, say: '식량을 받은 가문들이 고맙다는 편지를 보내왔습니다.' }),
      ch('값이 오를 때까지 기다렸다가 판다', { tr: 'greedy', gain: { food: 4, wood: 4, stone: 4 }, relAll: -4, say: '비싸게 팔아 자원을 많이 벌었습니다. 하지만 다른 가문들은 욕심이 많다고 흉을 봅니다.' }),
    ] }));

  S('hunt', 2.4, d => season() === 2 && house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { portrait: t, title: '가을 사냥 대회',
      text: `${j(t.name, '이')} 가을 사냥 대회에 우리를 초대했습니다. 가장 큰 사슴을 잡는 쪽이 이깁니다.\n\n${j(lord(t), '이')} 말합니다. ${voice(t, { craven: '"너무 큰 짐승은 무서우니 피합시다. 토끼 정도가 딱 좋소."', warlike: '"봐주지 않겠소. 최선을 다해 덤비시오!"', greedy: '"고기는 나눠도 사슴뿔은 내가 갖겠소."' }, '"그대의 사냥 솜씨가 궁금하오. 재미있게 겨뤄 봅시다."')}`,
      choices: [
        ch('일부러 져 준다', { rel: [t, 16], say: `대회에서 이긴 ${j(lord(t), '은')} 하루 종일 기분이 좋았습니다. 두 가문 사이가 좋아졌습니다.` }),
        ch('최선을 다해 겨룬다', { odds: { p: 0.5, win: { gain: { food: 4 }, xp: 10, rel: [t, 4], say: '우리가 가장 큰 사슴을 잡아 이겼습니다! 고기도 넉넉히 챙겼습니다.' }, lose: { rel: [t, 8], say: '사냥에는 졌지만 함께 웃고 떠들며 친해졌습니다.' } } }),
        ch('맨 앞에서 말을 달린다', { tr: 'brave', gain: { food: 4 }, rel: [t, 10], xp: 12, say: '영주가 누구보다 빨리 달려 사슴을 잡았습니다. 모두가 그 용기에 감탄했습니다.' }),
        ch('사냥하는 척하며 지름길을 알아 둔다', { tr: 'cunning', rel: [t, 6], buff: ['알아 둔 지름길', '🗺️', 'speed', 0.2, 40], say: '사슴은 못 잡았지만 지름길을 많이 알아냈습니다. 행군 속도가 빨라집니다.' }),
      ] };
  });

  S('wolves', 3, () => season() === 3, () => ({
    icon: '🐺', title: '마을에 내려온 늑대',
    text: `겨울이 되자 배고픈 늑대들이 마을 근처까지 내려왔습니다. 주민들이 밖에 나가기를 무서워합니다.\n\n양치기 소년이 말합니다. "큰 늑대가 한 마리 있는데, 양은 안 물고 저만 쳐다봐요. 할 말이 있는 것 같아요."`,
    choices: [
      ch('병사들을 보내 마을을 지킨다', { men: -men(2), buff: ['안전한 마을', '🔥', 'prod', 0.12, 20], say: '병사 몇 명이 마을에 남아 지키기로 했습니다. 주민들이 안심하고 일합니다.' }),
      ch('숲 앞에 먹이를 놓아둔다', { cost: { food: 2 }, odds: { p: 0.7, win: { buff: ['늑대 친구들', '🐺', 'def', 0.15, 40], say: '늑대들이 숲으로 돌아갔습니다. 이제 낯선 사람이 오면 울어서 알려 줍니다.' }, lose: { loss: { food: 1.5 }, say: '맛을 들인 늑대들이 다시 와서 창고의 식량까지 먹었습니다.' } } }),
      ch('소년과 함께 큰 늑대를 따라간다', { tr: 'brave', units: { cav: men(3) }, xp: 10, say: '늑대가 눈 속에 갇힌 말들이 있는 곳으로 데려갔습니다. 말을 구해 기병을 늘렸습니다.', log: ['🐺', '큰 늑대를 따라가 눈 속에 갇힌 말들을 구했다.'] }),
    ] }));

  S('winter_door', 5, () => season() === 3, () => ({
    icon: '❄️', title: '눈보라 속의 피난민',
    text: `눈보라가 치는 밤, 추위에 떠는 피난민들이 성문을 두드립니다. 한 아이가 어린 동생을 업고 있습니다.\n\n"저는 괜찮아요. 동생만이라도 따뜻한 데서 재워 주세요."`,
    choices: [
      ch('모두 들어오게 한다', { cost: { food: 3, wood: 1 }, later: [[25, 40], 'winter_door_2', {}], xp: 6, note: '나중에 은혜를 갚으러 옴', say: '피난민들이 따뜻한 밥을 먹고 불 옆에서 푹 잤습니다. 이 은혜를 잊지 않겠다고 합니다.', log: ['❄️', '눈보라가 치던 밤, 성문을 열어 피난민을 모두 받아들였다.'] }),
      ch('아이와 노인만 들어오게 한다', { cost: { food: 1.5 }, buff: ['무거운 마음', '🕯️', 'prod', -0.05, 10], units: { spear: men(2) }, say: '아이들의 아버지가 고맙다며 동료와 함께 창병이 되었습니다. 남은 이들을 돌려보낸 일로 성 분위기는 무겁습니다.' }),
      ch('모두 들이고 내 방까지 내준다', { tr: 'kind', cost: { food: 2 }, later: [[25, 40], 'winter_door_2', {}], buff: ['따뜻한 성', '❤️', 'prod', 0.12, 25], say: '아이들은 영주의 침대에서, 영주는 의자에서 잤습니다. 감동한 사람들이 더 열심히 일합니다.' }),
      ch('마을 여관으로 보낸다', { note: '얻는 것도 잃는 것도 없음', say: '피난민들은 여관을 찾아 다시 눈길을 걸어갔습니다.' }),
    ] }));
  K('winter_door_2', null, () => ({
    icon: '🧣', title: '은혜를 갚으러 온 피난민',
    text: `지난 눈보라 때 도와준 피난민들이 다시 찾아왔습니다. 업혀 있던 동생도 건강해져서 직접 걸어옵니다.\n\n아이가 목도리를 내밉니다. "엄마가 영주님 드리려고 짰어요. 어른들도 영주님을 돕고 싶대요."`,
    choices: [
      ch('일손을 도와 달라고 한다', { build: ['lumber', 1], buff: ['고마운 일손', '🧣', 'prod', 0.15, 25], say: '피난민들이 벌목장을 넓혀 주었습니다. 목도리도 아주 따뜻합니다.', log: ['🧣', '눈보라 때 도와준 피난민들이 돌아와 일손을 도왔다.'] }),
      ch('원하는 사람을 병사로 받는다', { units: { spear: men(6), archer: men(2) }, say: '많은 사람이 은혜를 갚겠다며 창병과 궁병이 되었습니다.' }),
    ] }));

  // =====================================================
  //  4. 전쟁 중에
  // =====================================================
  const foe = t => atWar(t.id, pid());
  S('deserters', 4, d => house(d, foe), d => {
    const t = house(d, foe); if (!t) return null;
    const n = men(6);
    return { icon: '🏳️', title: '도망쳐 온 적 병사들',
      text: `전쟁 중인 ${t.name}의 병사들이 도망쳐 와 항복했습니다. 더는 싸우고 싶지 않다고 합니다.\n\n한 병사가 부탁합니다. "그곳 영주는 저희를 함부로 대합니다. 여기서 받아 주시면 안 되겠습니까?"`,
      choices: [
        ch('우리 병사로 받아들인다', { cost: { food: 2 }, odds: { p: 0.75, win: { units: { spear: n, archer: Math.ceil(n / 3) }, say: '도망쳐 온 병사들이 우리 편이 되었습니다.' }, lose: { loss: { wood: 2, food: 1 }, say: '거짓 항복이었습니다. 밤사이 창고에서 자원을 훔쳐 달아났습니다.' } } }),
        ch('여비를 주어 고향에 보낸다', { cost: { food: 1 }, score: [t, 2], rel: [t, 5], note: '전쟁을 끝내기 쉬워짐', say: '이 소문을 들은 적 병사들이 하나둘 고향으로 돌아갑니다. 적의 기세가 꺾였습니다.' }),
        ch('한 명씩 조사한 뒤 받아들인다', { tr: 'paranoid', units: { spear: n }, buff: ['적의 정보', '👁️', 'atk', 0.12, 20], say: '첩자 두 명을 찾아내 쫓아냈습니다. 나머지는 우리 편이 되어 적의 약점을 알려 주었습니다.' }),
      ] };
  });

  S('soldier_letter', 3.5, () => warring(), () => ({
    icon: '✉️', title: '병사의 편지',
    text: `병영을 청소하다가 한 병사가 부치지 못한 편지를 찾았습니다.\n\n"어머니, 저는 잘 지냅니다. 사실 전쟁이 조금 무섭습니다. 그래도 다들 무섭다고 하니 괜찮습니다. 봄에는 꼭 집에 갈게요."`,
    choices: [
      ch('편지를 어머니께 보내 준다', { cost: { food: 1 }, buff: ['어머니의 답장', '✉️', 'def', 0.15, 30], say: '어머니가 답장과 말린 사과를 보내왔습니다. 병사들이 나눠 먹고 힘을 냅니다.' }),
      ch('그 병사를 집에 보내 준다', { men: -1, xp: 8, buff: ['지켜야 할 가족', '🏡', 'atk', 0.12, 25], say: '병사는 기뻐하며 집으로 갔습니다. 남은 병사들도 영주를 더 믿고 따릅니다.', log: ['✉️', '전쟁 중에 어머니를 그리워하던 병사를 집으로 보내 주었다.'] }),
      ch('병사들에게 나도 무섭다고 말한다', { tr: 'craven', buff: ['서로 믿는 병사들', '🤝', 'def', 0.22, 30], say: '병사들이 웃으며 마음을 열었습니다. 서로 더 믿고 힘을 합쳐 성을 지킵니다.' }),
    ] }));

  S('duel', 3.5, d => house(d, foe), d => {
    const t = house(d, foe); if (!t) return null;
    return { portrait: t, title: '일대일 결투 신청',
      text: `전쟁 중인 ${t.name}의 기사가 혼자 성문 앞에 와서 일대일 결투를 신청했습니다.\n\n"병사들을 다치게 하지 말고 한 명씩 나와 겨루자! 누가 나오겠느냐?"`,
      choices: [
        ch('훈련대장 브람을 내보낸다', { odds: { p: 0.55, win: { score: [t, 3], buff: ['결투 승리', '🏆', 'atk', 0.15, 25], xp: 12, say: '브람이 이겼습니다! 병사들이 환호하며 자신감을 얻었습니다.' }, lose: { buff: ['떨어진 사기', '🥀', 'atk', -0.1, 15], say: '브람이 결투에서 졌습니다. 병사들의 사기가 떨어졌습니다.' } } }),
        ch('거절하고 성을 지킨다', { buff: ['굳게 닫힌 성문', '🏰', 'def', 0.1, 20], say: '기다리던 기사가 머쓱해하며 돌아갔습니다. 병사들은 성을 단단히 지킵니다.' }),
        ch('내가 직접 나가 싸운다', { tr: 'warlike', odds: { p: 0.75, win: { score: [t, 4], buff: ['영주의 승리', '⚔️', 'atk', 0.22, 30], xp: 20, say: '영주가 상대를 단번에 쓰러뜨렸습니다! 병사들의 환호가 성에 울려 퍼집니다.', log: ['⚔️', `우리 영주가 ${t.name}의 기사와 일대일로 싸워 이겼다.`, 'war'] }, lose: { age: 2, say: '승부가 나지 않았습니다. 영주가 허리를 다쳐 건강이 나빠졌습니다.' } } }),
      ] };
  });

  S('prisoners', 3.5, d => house(d, foe), d => {
    const t = house(d, foe); if (!t) return null;
    return { icon: '⛓️', title: '붙잡힌 젊은 기사',
      text: `정찰병이 전쟁 중인 ${t.name}의 젊은 기사 유안을 붙잡아 왔습니다.\n\n유안이 말합니다. "저희 집은 가난합니다. 몸값을 내려면 어머니가 소를 파셔야 합니다."`,
      choices: [
        ch('아무 조건 없이 풀어 준다', { rel: [t, 12], xp: 5, later: [[25, 40], 'prisoner_2', { t: t.id }], note: '나중에 은혜를 갚으러 올 수 있음', say: '유안이 몇 번이나 고개 숙여 인사하고 떠났습니다.' }),
        ch('몸값을 받고 풀어 준다', { gain: { food: 4, wood: 2 }, rel: [t, -4], say: '몸값을 받고 유안을 돌려보냈습니다. 상대 가문은 우리를 원망합니다.' }),
        ch('말과 새 갑옷을 주고 풀어 준다', { tr: 'generous', cost: { stone: 1.5 }, rel: [t, 20], score: [t, 2], later: [[20, 30], 'prisoner_2', { t: t.id }], say: '유안이 깊이 감동하고 떠났습니다. 적 병사들도 우리와 싸우기를 망설입니다.' }),
      ] };
  });
  K('prisoner_2', d => house(d), d => {
    const t = house(d); if (!t) return null;
    const w = atWar(t.id, pid());
    return { icon: '🛡️', title: '다시 찾아온 유안',
      text: `예전에 풀어 준 ${t.name}의 기사 유안이 은혜를 갚겠다며 찾아왔습니다.\n\n"${w ? '저희 영주님께 전쟁을 끝내자고 말씀드려 보겠습니다. 아니면 제가 이곳에서 함께 싸우겠습니다.' : '두 가문이 친해지도록 돕겠습니다. 아니면 제가 이곳에서 함께 싸우겠습니다.'} 어느 쪽이 좋으십니까?"`,
      choices: [
        w ? ch('전쟁을 끝내도록 설득해 달라고 한다', { odds: { p: 0.65, win: { peace: t, xp: 10, say: '유안이 자기 영주를 설득했습니다. 두 가문이 평화 협정을 맺고 전쟁을 끝냈습니다.' }, lose: { rel: [t, 10], score: [t, 1], say: '유안의 영주가 평화 협정을 거절했습니다. 그래도 우리를 조금 좋게 보게 되었습니다.' } } })
          : ch('두 가문이 친해지게 도와 달라고 한다', { rel: [t, 22], say: '유안이 두 가문을 오가며 애썼습니다. 덕분에 사이가 많이 좋아졌습니다.' }),
        ch('우리 편이 되어 싸워 달라고 한다', { officer: true, rel: [t, -8], say: '유안이 믿을 만한 동료를 데려왔습니다. 대신 유안의 원래 가문은 서운해합니다.' }),
      ] };
  });

  S('spy', 3, d => house(d, foe), d => {
    const t = house(d, foe); if (!t) return null;
    return { icon: '🕯️', title: '빵집에 숨은 첩자',
      text: `성안 빵집의 새 직원이 ${t.name}에서 보낸 첩자로 밝혀졌습니다.\n\n빵집 주인이 울먹입니다. "첩자인 건 알겠는데요, 이 녀석이 만든 꿀빵이 정말 맛있습니다. 꼭 쫓아내야 하나요?"`,
      choices: [
        ch('모르는 척하고 거짓 정보를 흘린다', { odds: { p: 0.6, win: { buff: ['속아 넘어간 적', '🎭', 'atk', 0.18, 25], say: '적이 거짓 정보를 믿고 엉뚱한 곳을 지킵니다. 지금 공격하면 유리합니다.' }, lose: { loss: { food: 2 }, buff: ['새어 나간 비밀', '🕳️', 'def', -0.08, 15], say: '첩자가 눈치채고 식량과 우리 비밀을 훔쳐 달아났습니다. 방어력이 떨어졌습니다.' } } }),
        ch('다치게 하지 않고 돌려보낸다', { rel: [t, 8], score: [t, 1], buff: ['철저한 성문 검사', '🗝️', 'def', 0.1, 20], say: '첩자가 고맙다며 꿀빵 만드는 법을 적어 주고 갔습니다. 성문 검사도 더 꼼꼼해졌습니다.' }),
        ch('식량을 더 주고 우리 첩자로 만든다', { tr: 'cunning', cost: { food: 2 }, buff: [['꿀빵 첩자', '🥐', 'atk', 0.15, 30], ['꿀빵 첩자', '🥐', 'def', 0.1, 30]], say: '첩자가 우리 편이 되었습니다. 매일 빵 바구니에 적의 정보를 숨겨 보냅니다.' }),
      ] };
  });

  S('ploughs', 3, () => warring(), () => ({
    icon: '⚒️', title: '창을 만들 쇠가 부족합니다',
    text: `전쟁 중이라 창이 더 필요한데 쇠가 떨어졌습니다. 대장장이 브로나는 농부들의 쟁기를 녹이면 창을 만들 수 있다고 합니다.\n\n"대신 올해 농사는 힘들어질 거예요. 어떻게 할까요?"`,
    choices: [
      ch('쟁기를 녹여 창을 만든다', { units: { spear: men(7) }, buff: ['쟁기 부족', '🥀', 'prod.food', -0.15, 25], say: '새 창을 든 창병이 늘었습니다. 대신 쟁기가 모자라 식량 생산이 줄었습니다.' }),
      ch('쟁기는 그대로 둔다', { buff: ['농사에 집중', '🌾', 'prod.food', 0.12, 25], say: '농부들이 안심하고 농사에 힘을 쏟습니다. 브로나도 "잘 생각하셨어요."라며 웃었습니다.' }),
      ch('성문 장식의 쇠를 뜯어 쓴다', { tr: 'warlike', cost: { stone: 2 }, units: { spear: men(6), cav: men(2) }, xp: 5, say: '성문은 볼품없어졌지만, 그 쇠로 병사들을 더 무장시켰습니다.' }),
    ] }));

  S('truce_night', 3.5, d => season() === 3 && house(d, foe), d => {
    const t = house(d, foe); if (!t) return null;
    return { icon: '🌨️', title: '적군이 부르는 노래',
      text: `추운 겨울밤, 전쟁 중인 ${t.name}의 진영에서 노랫소리가 들립니다. 우리 병사들도 아는 자장가라서 양쪽이 함께 따라 부르고 있습니다.\n\n훈련대장이 묻습니다. "그만 부르게 할까요? 아니면 저도 같이 불러도 될까요?"`,
      choices: [
        ch('따뜻한 수프를 들고 적진에 찾아간다', { cost: { food: 2 }, odds: { p: 0.5, win: { peace: t, xp: 10, say: '함께 수프를 먹은 두 군대는 더 싸우지 않기로 했습니다. 전쟁이 끝났습니다.', log: ['🌨️', `겨울밤에 병사들이 함께 노래를 부른 일로 ${t.name}과 전쟁을 끝냈다.`, 'diplo'] }, lose: { rel: [t, 12], score: [t, 1], say: '전쟁을 끝내지는 못했습니다. 그래도 하룻밤을 함께 보내며 사이가 조금 좋아졌습니다.' } } }),
        ch('노래가 끝날 때까지 그냥 둔다', { rel: [t, 6], buff: ['푹 쉰 병사들', '🎵', 'def', 0.12, 25], say: '노래는 자정까지 이어졌습니다. 병사들은 오랜만에 마음 편히 쉬었습니다.' }),
        ch('적이 노래하는 사이에 몰래 움직인다', { tr: 'cunning', rel: [t, -10], buff: ['유리한 자리', '🌙', 'atk', 0.2, 20], say: '적이 노래하는 동안 공격하기 좋은 언덕을 차지했습니다. 뒤늦게 안 적은 크게 화를 냈습니다.' }),
        ch('전쟁을 끝내자고 제안한다', { tr: 'peaceful', odds: { p: 0.8, win: { peace: t, xp: 12, say: '상대가 제안을 받아들였습니다. 전쟁이 끝났습니다.' }, lose: { rel: [t, 15], say: '상대는 제안을 거절했지만, 먼저 말을 꺼내 준 것은 고마워했습니다.' } } }),
      ] };
  });

  // =====================================================
  //  5. 왕도와 왕관
  // =====================================================
  S('throne_room', 7, throneOurs, () => ({
    icon: '👑', title: '비어 있는 왕좌',
    text: `우리가 차지한 옛 왕성에는 백 년 동안 아무도 앉지 않은 왕좌가 있습니다. 이웃 가문들은 우리가 왕좌를 어떻게 할지 지켜보고 있습니다.\n\n팔걸이에는 마지막 왕이 새긴 글이 있습니다. "앉기는 쉬워도 지키기는 어렵다."`,
    choices: [
      ch('앉지 않고 비워 둔다', { relAll: 8, xp: 10, say: '왕좌를 비워 두었다는 소식에 이웃 가문들이 마음을 놓았습니다.' }),
      ch('왕좌에 앉는다', { buff: ['왕좌의 주인', '👑', 'def', 0.2, 30], relAll: -5, say: '병사들의 사기가 올랐습니다. 하지만 이웃 가문들은 우리를 경계하기 시작했습니다.' }),
      ch('왕좌에 내 이름을 새긴다', { tr: 'ambitious', cost: { stone: 2 }, buff: [['왕좌에 새긴 이름', '👑', 'def', 0.18, 35], ['왕좌에 새긴 이름', '👑', 'atk', 0.12, 35]], xp: 15, say: '영주의 이름이 왕좌에 새겨졌습니다. 그 모습을 본 병사들이 환호했습니다.', log: ['👑', `${lord(P())} 영주가 옛 왕좌에 자기 이름을 새겼다.`] }),
    ] }));

  S('pilgrims', 6, throneOurs, () => ({
    icon: '🕯️', title: '옛 왕성을 찾아온 사람들',
    text: `옛 왕성에 다시 사람이 산다는 소문을 듣고 백성들이 모여듭니다. 그중 한 할머니가 성문을 쓰다듬으며 말합니다.\n\n"우리 할머니가 이 문 앞에서 사과를 파셨대요. 문이 다시 열린 걸 보니 꿈만 같네요."`,
    choices: [
      ch('먹을 것과 잠자리를 준다', { cost: { food: 4 }, relAll: 6, buff: ['새로 온 백성들', '🏘️', 'prod', 0.18, 25], say: '사람들이 옛 왕성에 자리를 잡고 일을 시작했습니다. 이웃 가문들도 우리를 칭찬합니다.' }),
      ch('성벽 쌓는 일을 맡긴다', { cost: { food: 2 }, act: () => { const v = G.villages[G.throne]; if (v.owner === pid()) v.b.wall = Math.min(MAX_LEVEL, v.b.wall + 1); }, note: '옛 왕성의 성벽 +1단계', say: '모두가 힘을 보태 옛 왕성의 성벽을 더 튼튼하게 쌓았습니다.' }),
      ch('할머니에게 사과 가게를 열어 준다', { tr: 'kind', cost: { food: 2 }, relAll: 10, xp: 12, say: '할머니가 첫 사과를 영주에게 선물했습니다. 이 소식이 퍼져 이웃 가문들도 우리를 좋게 봅니다.', log: ['🍎', '옛 왕성 성문 앞에 백 년 만에 사과 가게가 다시 열렸다.'] }),
    ] }));

  S('crownsmith', 5, () => throneOurs() && mySize() >= 5, () => ({
    icon: '💎', title: '왕관을 만들어 드릴까요?',
    text: `세공사 이사벨이 찾아왔습니다. 대대로 왕관을 만들던 집안 사람인데, 우리 영주에게 왕관을 만들어 주고 싶다고 합니다.\n\n"사실 저도 왕관은 처음 만들어 봐요. 재료는 무엇으로 할까요?"`,
    choices: [
      ch('튼튼한 쇠로 만든다', { cost: { stone: 3 }, buff: ['쇠 왕관', '⚔️', 'def', 0.22, 30], say: '단단한 쇠 왕관이 완성되었습니다. 병사들이 든든한 영주를 믿고 성을 굳게 지킵니다.' }),
      ch('소박한 나뭇가지로 만든다', { cost: { wood: 2 }, relAll: 9, say: '소박한 왕관을 본 이웃 가문들이 우리에 대한 걱정을 덜었습니다.' }),
      ch('화려한 금으로 만든다', { tr: 'greedy', cost: { stone: 4 }, buff: ['황금 왕관', '💰', 'prod', 0.22, 30], relAll: -3, say: '황금 왕관을 구경하러 상인들이 몰려와 장터가 북적입니다. 이웃 가문들은 조금 못마땅해합니다.' }),
    ] }));

  S('old_gatekeeper', 4, () => G.day >= 80 && G.day < G.throneDay + 60 && !throneOurs(), () => ({
    icon: '🏛️', title: '옛 왕성 문지기의 후손',
    text: `한 남자가 녹슨 열쇠를 들고 찾아왔습니다. 증조할아버지가 옛 왕성의 마지막 문지기였다고 합니다.\n\n"자물쇠가 삭아서 열쇠는 이제 쓸모가 없어요. 하지만 성벽의 약한 곳과 지름길은 제가 다 압니다."`,
    choices: [
      ch('성벽의 약한 곳을 물어본다', { cost: { food: 1.5 }, buff: ['성벽의 약점', '🗝️', 'atk', 0.18, 40], say: '남자에게 밥을 대접하고 이야기를 들었습니다. 덕분에 성을 공격하는 요령을 알게 되었습니다.' }),
      ch('열쇠를 사고 지름길을 배운다', { cost: { food: 2 }, xp: 12, buff: ['문지기의 지름길', '🗝️', 'speed', 0.15, 40], say: '남자가 고마워하며 지름길을 모두 알려 주었습니다. 병사들이 더 빨리 움직일 수 있습니다.' }),
      ch('그냥 돌려보낸다', { gain: { stone: 1 }, note: '남자가 석재를 두고 감', say: '남자는 만나 줘서 고맙다며 가져온 석재를 두고 떠났습니다.' }),
    ] }));

  // =====================================================
  //  6. 약할 때와 강할 때
  // =====================================================
  S('veterans', 5, () => weak() && G.day > 40, () => ({
    icon: '🎖️', title: '돌아온 노병들',
    text: `우리 가문이 어렵다는 소문을 듣고, 오래전에 은퇴한 병사들이 돕겠다며 찾아왔습니다. 머리는 하얗게 세었지만 창은 잘 닦여 있습니다.\n\n"스무 해 전에는 우리가 이 성을 지켰지요. 아직 자리가 남아 있습니까?"`,
    choices: [
      ch('다시 병사로 받아들인다', { cost: { food: 2 }, units: { spear: men(8) }, say: '노병들이 다시 병영에 들어왔습니다. 아침이면 누구보다 먼저 일어납니다.', log: ['🎖️', '가문이 어려울 때 은퇴한 노병들이 돌아와 다시 창을 들었다.'] }),
      ch('신병 훈련을 맡긴다', { cost: { food: 1 }, buff: [['노병의 가르침', '🎖️', 'train.cost', -0.25, 25], ['노병의 가르침', '🎖️', 'def', 0.1, 25]], say: '노병들이 신병을 잘 가르친 덕분에 병사를 더 싸게 모으고, 성도 더 잘 지키게 되었습니다.' }),
      ch('한 명씩 이름을 부르며 맞이한다', { tr: 'loyal', units: { spear: men(10) }, xp: 10, say: '영주가 모두의 이름을 기억하고 있었습니다. 감동한 노병들이 옛 동료들까지 더 불러왔습니다.' }),
    ] }));

  S('kind_neighbor', 5, d => weak() && G.day > 40 && house(d, t => calm(t) && rel(t) > 0), d => {
    const t = house(d, t => calm(t) && rel(t) > 0); if (!t) return null;
    return { portrait: t, title: '이웃이 보낸 도움',
      text: `우리 가문이 어렵다는 말을 듣고 ${t.name}의 ${lord(t)} 영주가 식량과 목재를 실은 수레를 보냈습니다.\n\n${voice(t, { greedy: '"나는 원래 공짜로 주는 법이 없소. 이번만 특별이오. 마음 바뀌기 전에 어서 받으시오."', warlike: '"약한 상대와 싸우면 재미가 없소. 얼른 다시 강해지시오."', cunning: '"빚이라고 생각하지는 마시오. 내가 기억은 해 두겠소."' }, '"어려울 때 돕는 게 이웃 아니겠소. 사양하지 말고 받으시오."')}`,
      choices: [
        ch('고맙게 모두 받는다', { gain: { food: 5, wood: 4 }, rel: [t, 6], say: '받은 물자로 창고를 채웠습니다. 급한 고비는 넘겼습니다.' }),
        ch('절반만 받고 꼭 갚겠다고 한다', { gain: { food: 2.5, wood: 2 }, rel: [t, 18], say: '상대 영주가 우리의 태도를 아주 마음에 들어 했습니다. 두 가문이 훨씬 가까워졌습니다.' }),
        ch('병사도 보내 달라고 부탁한다', { tr: 'craven', gain: { food: 5, wood: 4, stone: 3 }, units: { archer: men(3) }, rel: [t, 6], say: '조금 창피했지만 솔직하게 부탁한 보람이 있었습니다. 물자와 함께 궁병까지 왔습니다.' }),
      ] };
  });

  S('flatterer', 4, strong, () => ({
    icon: '🦚', title: '칭찬만 하는 손님',
    text: `가문이 커지자 잘 보이려는 사람들이 찾아옵니다. 오늘은 비단옷을 입은 남자가 바닥에 닿도록 절을 합니다.\n\n"세상에서 가장 훌륭하신 영주님! 저를 곁에 두시면 매일 아침 새로운 칭찬을 해 드리겠습니다. 사흘 치는 벌써 준비해 왔습니다."`,
    choices: [
      ch('이웃 가문에 사절로 보낸다', { cost: { food: 1 }, relAll: 7, say: '남자가 가는 곳마다 칭찬을 늘어놓은 덕분에 이웃 가문들과 사이가 좋아졌습니다.' }),
      ch('칭찬 말고 고칠 점을 말하라고 한다', { buff: ['꼼꼼한 장부 검사', '🦚', 'build.cost', -0.12, 25], say: '남자는 당황하더니 창고 장부에서 틀린 곳을 찾아냈습니다. 새어 나가던 건설 비용이 줄었습니다.' }),
      ch('수상하니 몰래 조사한다', { tr: 'paranoid', gain: { wood: 3, stone: 4 }, xp: 5, say: '알고 보니 여러 성을 돌며 물건을 훔친 사기꾼이었습니다. 숨겨 둔 물자를 모두 거두어들였습니다.' }),
      ch('매일 아침 칭찬을 듣는다', { tr: 'lazy', cost: { food: 1 }, buff: ['기분 좋은 아침', '🍯', 'prod', 0.15, 20], say: '"일어나시다니 대단하십니다!" 매일 기분 좋게 하루를 시작하니 일도 잘됩니다.' }),
    ] }));

  S('petition_girl', 4, () => mySize() >= 4, () => ({
    icon: '📜', title: '신발을 들고 온 소녀',
    text: `백성들의 부탁을 듣는 날, 한 소녀가 신발 한 켤레를 들고 왔습니다. 오빠가 새 영지를 짓는 공사장에 가면서 두고 간 신발입니다.\n\n"오빠한테 전해 주세요. 영주님은 어디든 가실 수 있잖아요."`,
    choices: [
      ch('전령에게 신발을 보내게 한다', { cost: { food: 0.5 }, buff: ['발 빠른 전령', '👞', 'speed', 0.15, 30], xp: 5, say: '사흘 뒤 오빠에게서 고맙다는 답장이 왔습니다. 전령이 찾아낸 빠른 길은 병사들도 쓰게 되었습니다.' }),
      ch('공사장 일꾼들에게 휴가를 준다', { loss: { wood: 2, stone: 2 }, buff: ['푹 쉰 일꾼들', '🏡', 'prod', 0.2, 25], say: '공사가 늦어져 목재와 석재를 조금 버렸습니다. 하지만 가족을 만나고 온 일꾼들이 더 열심히 일합니다.' }),
      ch('소녀를 말에 태우고 직접 데려다준다', { tr: 'kind', cost: { food: 1 }, relAll: 5, buff: ['따뜻한 소문', '👞', 'prod', 0.15, 25], xp: 10, say: '소녀는 오빠를 만나자마자 신발부터 신겨 주었습니다. 이 이야기가 이웃 땅까지 퍼졌습니다.', log: ['👞', '영주가 소녀를 말에 태워 오빠가 일하는 공사장까지 직접 데려다주었다.'] }),
    ] }));

  S('worried_neighbor', 5, d => strong() && house(d, near), d => {
    const t = house(d, near); if (!t) return null;
    return { portrait: t, title: '우리를 경계하는 이웃',
      text: `우리 가문이 강해지자 불안해진 ${j(t.name, '이')} 국경에 망루를 세우기 시작했습니다. ${lord(t)} 영주가 편지도 보냈습니다.\n\n${voice(t, { brave: '"우리 망루는 높고 활은 멀리 나가오. 그걸 쓸 일이 없기를 바라오."', craven: '"그냥 새를 구경하려고 세운 망루입니다. 정말 새만 볼 겁니다."', cunning: '"요즘 그대가 무섭다는 가문이 많더군. 다른 영주들과도 이야기해 볼 참이오."' }, '"그대의 가문이 너무 커져서 걱정이오. 우리도 대비를 해야겠소."')}`,
      choices: [
        ch('국경의 병사를 뒤로 물린다', { rel: [t, 20], buff: ['느슨한 국경', '🏕️', 'def', -0.06, 15], say: '상대가 안심하고 망루의 병사를 줄였습니다. 대신 우리 국경의 수비도 잠시 약해졌습니다.' }),
        ch('우리도 성벽을 높인다', { cost: { wood: 3 }, rel: [t, -8], build: ['wall', 1], say: '우리 성벽이 더 튼튼해졌습니다. 상대는 더욱 불안해합니다.' }),
        ch('직접 만나 국경을 새로 정한다', { tr: 'peaceful', cost: { food: 1 }, rel: [t, 30], xp: 10, say: '지도를 펴고 차분히 이야기해 국경을 정했습니다. 상대의 걱정이 풀렸습니다.' }),
        ch('망루 앞에서 크게 훈련을 한다', { tr: 'warlike', rel: [t, -12], buff: ['힘을 보여 준 군대', '🥁', 'atk', 0.18, 25], xp: 8, say: '우리 병사들의 사기가 크게 올랐습니다. 지켜보던 상대는 단단히 화가 났습니다.' }),
      ] };
  });

  // =====================================================
  //  7. 이웃 가문들
  // =====================================================
  S('neighbor_wedding', 2.2, d => house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { portrait: t, title: '이웃 가문의 결혼식',
      text: `${t.name}에서 결혼식이 열립니다. ${lord(t)} 영주가 우리를 가장 좋은 자리에 초대했습니다.\n\n집사 베르트가 말합니다. "빈손으로 가면 두고두고 말이 나올 겁니다. 어떻게 축하할까요?"`,
      choices: [
        ch('정성껏 고른 선물을 보낸다', { cost: { wood: 2, food: 2 }, rel: [t, 22], say: '신랑과 신부가 우리 선물을 가장 마음에 들어 했습니다. 두 가문이 많이 가까워졌습니다.' }),
        ch('축하 편지만 보낸다', { rel: [t, 3], say: '정중한 감사 답장이 왔습니다. 사이는 조금만 좋아졌습니다.' }),
        ch('잔치에 가서 신나게 춤춘다', { tr: 'generous', cost: { food: 1.5 }, rel: [t, 25], relAll: 4, say: '춤은 서툴렀지만 분위기는 최고였습니다. 손님으로 온 다른 가문들과도 친해졌습니다.' }),
        ch('잔치에 가서 병사 수를 몰래 센다', { tr: 'paranoid', rel: [t, 4], buff: ['몰래 살핀 정보', '👁️', 'atk', 0.12, 30], say: '축하도 하고, 상대 병사가 몇 명인지도 알아냈습니다. 싸울 일이 생기면 도움이 될 것입니다.' }),
      ] };
  });

  S('border_well', 2.4, d => house(d, near), d => {
    const t = house(d, near), v = myVillage(d); if (!t || !v) return null;
    return { icon: '⛲', title: '국경에서 발견된 우물',
      text: `우리 영지 ${j(v.name, '과')} ${t.name}의 땅 사이에서 새 우물이 나왔습니다. 양쪽 마을 사람들이 서로 자기 우물이라며 다투고 있습니다.\n\n${t.name} 쪽 촌장이 외칩니다. "물은 우리 땅 밑에서 나왔소!" 우리 촌장도 맞섭니다. "우물이 있는 곳은 우리 땅이오!"`,
      choices: [
        ch('하루씩 번갈아 쓰게 한다', { rel: [t, 14], buff: ['함께 쓰는 우물', '⛲', 'prod.food', 0.1, 25], say: '다툼이 끝나고 두 마을 모두 물 걱정이 없어졌습니다. 이제 두 촌장은 우물가에서 장기를 둡니다.' }),
        ch('우리 우물이라고 선언한다', { rel: [t, -15], build: ['farm', 1], say: '우물물로 농지를 넓혔습니다. 우물을 빼앗긴 상대 가문은 화가 났습니다.' }),
        ch('상대에게 물값을 받는다', { tr: 'greedy', gain: { wood: 4, stone: 3 }, rel: [t, -5], say: '상대가 투덜거리면서도 물값으로 목재와 석재를 보냈습니다.' }),
        ch('옆에 우물을 하나 더 판다', { tr: 'diligent', cost: { stone: 2 }, build: ['farm', 1], rel: [t, 10], say: '우물이 두 개가 되니 다툴 일이 없어졌습니다. 남는 물로 우리 농지도 넓혔습니다.' }),
      ] };
  });

  function warPair(d) {   // 우리와 싸우지 않는 두 가문이 서로 싸우는 경우
    if (d.t != null && d.u != null) { const a = T(d.t), b = T(d.u); return a.alive && b.alive && atWar(a.id, b.id) && calm(a) && calm(b) ? [a, b] : null; }
    const list = [], ts = others(calm);
    for (const a of ts) for (const b of ts) if (a.id < b.id && atWar(a.id, b.id)) list.push([a, b]);
    if (!list.length) return null;
    const p = pick(list); d.t = p[0].id; d.u = p[1].id; return p;
  }
  S('mediate', 3, warPair, d => {
    const pr = warPair(d); if (!pr) return null;
    const [a, b] = pr, [x, y] = rel(a) >= rel(b) ? [a, b] : [b, a];
    return { portrait: a, title: '서로 도와 달라는 두 가문',
      text: `${j(a.name, '과')} ${j(b.name, '이')} 전쟁 중입니다. 오늘 아침, 두 가문이 동시에 우리에게 편지를 보내 자기편을 들어 달라고 합니다.\n\n${lord(a)} 영주: "우리가 옳소. 도와주시오."\n${lord(b)} 영주: "저쪽 말은 믿지 마시오."`,
      choices: [
        ch('두 영주를 불러 화해시킨다', { cost: { food: 3 }, odds: { p: 0.5, win: { act: () => makePeace(a.id, b.id), rel: [[a, 14], [b, 14]], xp: 12, say: '두 영주가 함께 밥을 먹고 화해했습니다. 두 가문의 전쟁이 끝났습니다.' }, lose: { rel: [[a, 3], [b, 3]], say: '두 영주는 밥을 먹다 말고 다시 싸웠습니다. 그래도 애써 줘서 고맙다는 말은 들었습니다.' } } }),
        ch(`${x.name}의 편을 든다`, { cost: { wood: 2 }, rel: [[x, 20], [y, -16]], say: `${x.name}에 목재를 보냈습니다. 그 소식을 들은 ${j(y.name, '은')} 크게 화를 냈습니다.` }),
        ch('양쪽 모두에게 물건을 판다', { tr: 'cunning', gain: { wood: 4, stone: 4 }, note: '두 가문은 계속 싸움', say: '두 가문 모두 우리 물건을 비싸게 사 갔습니다. 전쟁은 계속되고, 우리 창고는 가득 찼습니다.' }),
        ch('사흘 동안 양쪽을 오가며 설득한다', { tr: 'peaceful', odds: { p: 0.8, win: { act: () => makePeace(a.id, b.id), rel: [[a, 18], [b, 18]], xp: 15, say: '끈질기게 설득한 끝에 두 가문이 싸움을 멈추기로 했습니다.', log: ['🕊️', `우리 영주가 사흘 동안 설득해 ${j(a.name, '과')} ${b.name}의 전쟁을 끝냈다.`, 'diplo'] }, lose: { rel: [[a, 8], [b, 8]], say: '전쟁을 멈추지는 못했습니다. 그래도 두 가문 모두 우리의 노력을 고마워합니다.' } } }),
      ] };
  });

  S('sick_lord', 2.4, d => house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { portrait: t, title: '병에 걸린 이웃 영주',
      text: `${t.name}의 ${lord(t)} 영주가 열병으로 열흘째 누워 있습니다. 나이는 ${t.leader.age}세입니다. 마침 우리 약초사 미라가 약을 만들 줄 압니다.\n\n"약 한 그릇에 일 년 동안 모은 약초가 다 들어가요. 그래도 보낼까요?"`,
      choices: [
        ch('약을 만들어 보낸다', { cost: { food: 2 }, rel: [t, 25], say: `열흘 뒤 병이 나았다는 소식이 왔습니다. ${t.name}의 영주가 직접 쓴 감사 편지도 함께 왔습니다.` }),
        ch('위로 편지만 보낸다', { rel: [t, 2], say: '짧은 감사 답장이 왔습니다. 사이는 거의 그대로입니다.' }),
        ch('미라와 함께 직접 찾아간다', { tr: 'kind', cost: { food: 2 }, rel: [t, 35], xp: 8, say: '밤새 곁에서 돌본 끝에 열이 내렸습니다. 상대 영주는 이 은혜를 잊지 않겠다고 했습니다.' }),
        ch('약값을 비싸게 받고 보낸다', { tr: 'greedy', gain: { stone: 5, wood: 3 }, rel: [t, 5], say: '병은 나았습니다. 하지만 약값을 본 영주의 얼굴이 다시 하얘졌습니다.' }),
      ] };
  });

  // 이웃의 아이 (2부작)
  S('foster', 2.6, d => house(d, t => calm(t) && rel(t) > -20), d => {
    const t = house(d, t => calm(t) && rel(t) > -20); if (!t) return null;
    return { portrait: t, title: '이웃이 맡긴 아이',
      text: `${t.name}의 ${lord(t)} 영주가 열 살 된 조카 엘리를 한동안 우리 성에 맡기고 싶어 합니다. 아이를 맡길 만큼 우리를 믿는다는 뜻입니다.\n\n마차에서 내린 엘리가 또박또박 말합니다. "저는 손님이래요. 그러니까 간식도 주셔야 해요."`,
      choices: [
        ch('맡아서 책 읽기를 가르친다', { cost: { food: 2 }, rel: [t, 12], later: [[30, 45], 'foster_2', { t: t.id, way: 'book' }], note: '한 달쯤 뒤 이야기가 이어짐', say: '엘리는 첫날부터 서재에서 나오지 않습니다. 책이 아주 마음에 든 모양입니다.' }),
        ch('맡아서 활쏘기를 가르친다', { cost: { food: 2 }, rel: [t, 10], later: [[30, 45], 'foster_2', { t: t.id, way: 'bow' }], note: '한 달쯤 뒤 이야기가 이어짐', say: '엘리의 첫 화살이 집사 베르트의 모자를 맞혔습니다. 다행히 다친 사람은 없습니다.' }),
        ch('정중히 거절한다', { rel: [t, -6], say: '엘리에게 간식을 챙겨 주고 돌려보냈습니다. 상대 영주는 조금 서운해합니다.' }),
      ] };
  });
  K('foster_2', d => house(d), d => {
    const t = house(d); if (!t) return null;
    const w = atWar(t.id, pid()), book = d.way === 'book';
    return { icon: book ? '📚' : '🏹', title: '집으로 돌아가는 엘리',
      text: `우리 성에서 지내던 엘리가 ${t.name}으로 돌아가는 날입니다. ${w ? '지금은 두 가문이 전쟁 중이라, 공격받지 않도록 마차에 흰 천을 둘렀습니다.' : '성 사람들이 챙겨 준 간식이 마차에 가득합니다.'}\n\n${book ? '"여기서 읽은 책을 집에 가서 어른들께도 읽어 드릴 거예요. 이웃끼리 사이좋게 지내는 이야기요."' : '"다음에는 과녁 한가운데를 맞힐게요. 베르트 아저씨 모자는 이제 안 쏠 거예요."'}`,
      choices: [
        w ? ch('엘리 편에 휴전하자는 편지를 보낸다', { odds: { p: book ? 0.75 : 0.6, win: { peace: t, say: '무사히 돌아온 조카를 본 상대 영주가 휴전을 받아들였습니다. 전쟁이 끝났습니다.' }, lose: { rel: [t, 15], say: '휴전은 거절당했습니다. 그래도 엘리를 잘 돌봐 줘서 고맙다는 답장이 왔습니다.' } } })
          : ch('언제든 또 놀러 오라고 한다', { rel: [t, 25], xp: 6, say: '엘리는 마차가 보이지 않을 때까지 손을 흔들었습니다. 두 가문이 더욱 가까워졌습니다.' }),
        ch('그동안 돌봐 준 비용을 받는다', { gain: book ? { stone: 5, wood: 2 } : { food: 5, wood: 2 }, rel: [t, 8], say: '엘리의 가문이 고맙다며 물자를 넉넉히 보내왔습니다. 간식값도 들어 있습니다.' }),
      ] };
  });

  S('insult', 2.2, d => house(d, t => calm(t) && rel(t) < 25), d => {
    const t = house(d, t => calm(t) && rel(t) < 25); if (!t) return null;
    const risk = afterGrace();
    return { portrait: t, title: '깃발을 놀리는 영주',
      text: `여러 가문이 모인 잔치에서 ${t.name}의 ${lord(t)} 영주가 우리 가문의 깃발을 놀렸습니다.\n\n${voice(t, { warlike: '"저 깃발은 도망가는 모습을 그린 것이오?"', cunning: '"참 특이한 무늬군요. 빨랫줄에서 본 것 같은데."', lazy: '"미안하오, 하품이 나서. 깃발이 참 졸리게 생겼소."', kind: '"아이가 그린 그림 같아서 참 귀엽네요." 칭찬으로 한 말 같지만, 다들 우리 눈치를 봅니다.' }, '"식탁보로 쓰면 딱 좋겠군."')}\n\n모두가 우리의 대답을 기다립니다.`,
      choices: [
        ch('농담으로 받아친다', { odds: { p: 0.65, win: { rel: [t, 14], xp: 8, say: '모두가 웃음을 터뜨렸습니다. 상대 영주도 크게 웃으며 술을 권했습니다.' }, lose: { rel: [t, -8], say: '아무도 웃지 않았습니다. 분위기만 더 나빠졌습니다.' } } }),
        ch('사과하라고 요구한다', risk ? { odds: { p: 0.7, win: { xp: 15, rel: [t, -5], say: '상대가 마지못해 사과했습니다. 다른 가문들도 이제 우리를 얕보지 못합니다.' }, lose: { foeWar: t, say: '상대가 사과 대신 전쟁을 선포했습니다.' } } } : { xp: 10, rel: [t, -10], say: '사과는 받았지만 상대는 기분이 상했습니다.' }),
        ch('그 자리에서 전쟁을 선포한다', { tr: 'warlike', war: t, buff: ['화난 병사들', '🔥', 'atk', 0.25, 30], xp: 10, say: '전쟁이 시작되었습니다. 깃발을 놀린 말에 화가 난 병사들의 공격력이 올랐습니다.' }),
        ch('웃으며 상대의 깃발을 칭찬한다', { tr: 'peaceful', rel: [t, 18], say: '부끄러워진 상대가 먼저 사과하고 옆자리에 와서 앉았습니다.' }),
      ] };
  });

  S('tournament', 2.2, () => G.day > 40 && others(calm).length >= 2, d => {
    const t = house(d, calm); if (!t) return null;
    return { icon: '🏇', title: '기마 시합',
      text: `${j(t.name, '이')} 말을 타고 창으로 겨루는 시합을 엽니다. 우승하면 좋은 말을 여러 마리 받습니다. 훈련대장이 나가고 싶어 합니다.\n\n"실력은 제가 최고입니다. 다만 제 말이 낯을 좀 가립니다."`,
      choices: [
        ch('훈련대장을 시합에 내보낸다', { cost: { food: 1.5 }, odds: { p: 0.45, win: { units: { cav: men(5) }, xp: 12, say: '훈련대장이 우승했습니다! 상으로 받은 말 덕분에 기병이 늘었습니다.' }, lose: { rel: [t, 8], say: '훈련대장의 말이 놀라서 관중석으로 달아났습니다. 시합은 졌지만 모두를 크게 웃겨 주었습니다.' } } }),
        ch('구경하며 이웃 영주들과 어울린다', { cost: { food: 1 }, relAll: 6, say: '함께 시합을 보며 이웃 영주들과 친해졌습니다.' }),
        ch('이름을 숨기고 직접 나간다', { tr: 'brave', odds: { p: 0.7, win: { units: { cav: men(6) }, xp: 20, say: '우승한 뒤 투구를 벗자 관중이 깜짝 놀라 환호했습니다. 상으로 받은 말로 기병도 늘렸습니다.', log: ['🏇', `이름을 숨긴 기사가 기마 시합에서 우승했다. 투구를 벗으니 ${ida(lord(P()), true)}.`] }, lose: { age: 1, xp: 6, say: '아쉽게 준우승을 했습니다. 무리한 탓에 며칠 동안 온몸이 아팠습니다.' } } }),
        ch('관중에게 군밤을 판다', { tr: 'greedy', gain: { wood: 4, food: 4 }, say: '군밤이 불티나게 팔렸습니다. 우승 상품보다 더 많이 벌었습니다.' }),
      ] };
  });

  // 빌려준 곡식 (2부작)
  S('loan', 2.8, d => G.day > 30 && house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    const n = days({ food: 4 }).food;
    return { portrait: t, title: '식량을 빌려 달라는 이웃',
      text: `${t.name}에 흉년이 들었습니다. ${lord(t)} 영주가 식량을 빌려 달라고 부탁합니다.\n\n${voice(t, { cunning: '"꼭 갚겠소. 내 눈을 보시오. 아니, 너무 자세히 보지는 말고."', loyal: '"가문의 이름을 걸고 이자까지 꼭 갚겠소."', greedy: '"꼭 갚겠소. 그런데 친구 사이에 이자는 받지 맙시다."' }, '"아이들이 도토리로 끼니를 때우고 있소. 부디 도와주시오."')}`,
      choices: [
        ch('식량을 빌려준다', { cost: { food: 4 }, rel: [t, 15], note: '갚을지는 상대 영주의 성격에 달림', act: () => { t.res.food += n; }, later: [[25, 40], 'loan_2', { t: t.id, owed: { food: n } }], say: '식량을 보냈습니다. 한 달쯤 뒤에 돌려받기로 했습니다.' }),
        ch('거절한다', { rel: [t, -10], say: '상대가 보낸 사람이 빈 수레를 끌고 돌아갔습니다. 상대 영주는 서운해합니다.' }),
        ch('갚지 않아도 된다며 그냥 준다', { tr: 'generous', cost: { food: 3 }, rel: [t, 32], relAll: 4, say: '상대가 눈물을 글썽이며 고마워했습니다. 소문을 들은 다른 가문들도 우리를 좋게 봅니다.', log: ['🌾', `흉년이 든 ${t.name}에 식량을 그냥 나누어 주었다.`, 'diplo'] }),
        ch('석재를 담보로 받고 빌려준다', { tr: 'paranoid', cost: { food: 3 }, gain: { stone: 5 }, rel: [t, 3], say: '식량을 보내고 석재를 미리 받아 두었습니다. 떼일 걱정이 없습니다.' }),
      ] };
  });
  K('loan_2', d => house(d) && d.owed, d => {
    const t = house(d); if (!t) return null;
    const p = pers(t), bad = p.betray > 0 || p.raid > 0 || atWar(t.id, pid());
    const o = d.owed.food, good = Math.round(o * 1.5 / 5) * 5, half = Math.round(o * 0.5 / 5) * 5;
    const give = n => () => { P().res.food += n; };
    if (!bad) return { portrait: t, title: '빌려준 식량이 돌아왔습니다',
      text: `${j(t.name, '이')} 빌려 간 식량을 갚으러 왔습니다. 이자까지 붙여서 빌려준 것보다 많이 가져왔습니다. ${lord(t)} 영주의 편지도 있습니다.\n\n"덕분에 모두 굶지 않고 버텼소. 정말 고맙소."`,
      choices: [
        ch('이자까지 모두 받는다', { act: give(good), note: `식량 +${good}`, rel: [t, 5], say: '빌려준 것보다 많은 식량이 창고에 들어왔습니다.' }),
        ch('빌려준 만큼만 받는다', { act: give(o), note: `식량 +${o}`, rel: [t, 20], xp: 6, say: '이자는 돌려보냈습니다. 상대 영주가 크게 감동했습니다.' }),
      ] };
    return { portrait: t, title: '식량을 갚지 않는 이웃',
      text: `갚기로 한 날이 지났는데 ${j(t.name, '은')} 아무 말이 없습니다. 식량을 돌려 달라고 하자 ${lord(t)} 영주가 뻔뻔한 답장을 보냈습니다.\n\n"그 식량은 선물 아니었소? 아주 맛있게 먹었소."`,
      choices: [
        ch('절반이라도 받아 낸다', { act: give(half), note: `식량 +${half}`, rel: [t, -5], say: '여러 번 재촉한 끝에 절반은 돌려받았습니다.' }),
        ch('다른 가문들에 소문을 낸다', { rel: [t, -18], act: () => { for (const x of others()) if (x.id !== t.id) { addRel(x.id, t.id, -12); if (calm(x)) addRel(x.id, pid(), 6); } }, note: '다른 가문들과 우리 관계 +6', say: '모두가 그 가문을 욕하고 우리 편을 들어 줍니다. 식량은 돌려받지 못했습니다.' }),
        ch('직접 찾아가 약속을 지키라고 한다', { tr: 'loyal', act: give(o), note: `식량 +${o}`, xp: 10, rel: [t, 5], say: '성문 앞에서 하루 종일 기다리자, 부끄러워진 상대가 빌려 간 식량을 모두 돌려주었습니다.' }),
      ] };
  });

  S('ally_feast', 3, d => house(d, t => sameAlliance(t.id, pid())), d => {
    const t = house(d, t => sameAlliance(t.id, pid())); if (!t) return null;
    const al = allianceOf(pid());
    return { portrait: t, title: '걱정이 많은 동맹',
      text: `「${al.name}」에 함께 속한 ${t.name}의 ${lord(t)} 영주가 밤늦게 급히 찾아왔습니다.\n\n"우리 동맹이 곧 깨진다는 소문이 돌고 있소. 정말인지 그대에게 직접 듣고 싶어서 왔소."`,
      choices: [
        ch('밤새 이야기하며 안심시킨다', { cost: { food: 1.5 }, rel: [t, 20], say: '이야기를 나눠 보니 헛소문이었습니다. 두 영주는 마음을 놓고 함께 웃었습니다.' }),
        ch('함께 군사 훈련을 한다', { cost: { food: 1 }, rel: [t, 10], buff: ['동맹 합동 훈련', '🤝', 'atk', 0.12, 30], say: '두 가문의 병사들이 함께 훈련하며 손발을 맞췄습니다. 소문도 사라졌습니다.' }),
        ch('동맹의 약속을 함께 다시 읽는다', { tr: 'loyal', rel: [t, 30], buff: [['굳건한 동맹', '📜', 'def', 0.18, 40]], xp: 10, say: '두 영주가 서로를 끝까지 지키겠다고 다시 약속했습니다. 동맹이 더 단단해졌습니다.', log: ['📜', `밤에 찾아온 ${t.name}의 영주와 「${al.name}」의 약속을 다시 확인했다.`, 'alliance'] }),
      ] };
  });

  S('old_enemy', 3, d => house(d, t => calm(t) && rel(t) <= -15), d => {
    const t = house(d, t => calm(t) && rel(t) <= -15); if (!t) return null;
    return { icon: '🍂', title: '무덤에 놓인 꽃',
      text: `국경 언덕에는 옛 전투에서 죽은 우리 병사들과 ${t.name} 병사들의 무덤이 나란히 있습니다. 오늘 누군가 두 무덤에 똑같은 꽃을 놓고 갔습니다.\n\n경비병이 말합니다. "${t.name}의 영주였습니다. 우리 병사들의 무덤 앞에도 한참 서 있었습니다."`,
      choices: [
        ch('우리도 두 무덤에 꽃을 놓는다', { cost: { food: 0.5 }, rel: [t, 22], xp: 5, say: '소식을 들은 상대가 고마워했습니다. 이제 국경의 경비병들이 서로 인사를 나눕니다.', log: ['🍂', `국경의 두 무덤에 꽃을 놓았다. ${j(t.name, '과')} 사이가 조금 풀렸다.`, 'diplo'] }),
        ch('혹시 모르니 순찰을 늘린다', { buff: ['촘촘한 순찰', '👣', 'def', 0.12, 25], say: '국경의 수비가 더 튼튼해졌습니다. 상대와의 사이는 그대로입니다.' }),
        ch('상대 영주에게 만나자고 편지를 쓴다', { tr: 'peaceful', rel: [t, 32], say: '두 영주가 언덕에서 만나 오래 이야기했습니다. 쌓였던 미움이 많이 풀렸습니다.' }),
        ch('병사들 앞에서 복수를 다짐한다', { tr: 'warlike', rel: [t, -10], buff: ['복수의 다짐', '🔥', 'atk', 0.2, 30], say: '병사들이 이를 악물고 무기를 손질합니다. 상대와의 사이는 더 나빠졌습니다.' }),
      ] };
  });

  // =====================================================
  //  8. 가문의 사람들
  // =====================================================
  // 후계자 수업 (3부작)
  const PATH = { brave: '검술 스승 하겐', diligent: '학자 오르벤', kind: '약초사 미라', cunning: '영주' };
  const heirStarted = () => G.heir || G.storyQueue.some(q => q.id.startsWith('heir_'));
  S('heir_tutor', 5, () => !heirStarted() && G.day > 30, () => ({
    icon: '📖', title: '후계자의 스승 고르기',
    text: `다음 영주가 될 후계자가 공부를 시작할 나이가 되었습니다. 스승이 누구냐에 따라 후계자의 성격이 달라집니다.\n\n검술 스승 하겐: "겁내지 않는 법을 가르치겠습니다."\n학자 오르벤: "매일 조금씩 공부하는 습관을 길러 드리지요."\n약초사 미라: "아픈 사람을 돌보는 마음을 가르칠게요."`,
    choices: [
      ...[['하겐에게 맡긴다', 'brave'], ['오르벤에게 맡긴다', 'diligent'], ['미라에게 맡긴다', 'kind']].map(([l, k]) =>
        ch(l, { cost: { food: 1.5 }, heir: k, later: [[25, 35], 'heir_2', {}], say: `후계자가 ${PATH[k]}에게 배우기 시작했습니다.` })),
      ch('내가 직접 속임수를 가르친다', { tr: 'cunning', heir: 'cunning', later: [[25, 35], 'heir_2', {}], say: '첫 수업은 장기판에서 몰래 말을 옮기는 법이었습니다. 후계자가 아주 좋아합니다.' }),
    ] }));
  K('heir_2', () => G.heir, () => {
    const k = G.heir.trait, txt = {
      brave: ['지붕에 올라간 후계자', '용기를 배우던 후계자가 성 지붕 위까지 올라갔습니다. 스승 하겐이 아래에서 받을 준비를 하고 있습니다.\n\n"하나도 안 무서워요! 사실 조금 무서운데, 그래도 할 수 있어요!"'],
      diligent: ['밤새 책 읽는 후계자', '요즘 양초가 자꾸 없어졌습니다. 알고 보니 후계자가 밤마다 이불 속에서 책을 읽고 있었습니다.\n\n"딱 한 쪽만 더 읽으려고 했어요. 그런데 다음 쪽이 더 재미있어요."'],
      kind: ['침대 밑의 동물 병원', '후계자의 침대 밑에서 다리 다친 여우와 감기 걸린 강아지, 아픈 닭이 나왔습니다. 후계자가 몰래 돌보고 있었습니다.\n\n"환자들이니까 조용히 해 주세요. 여우랑 닭은 멀리 떼어 놓았어요."'],
      cunning: ['과자 도둑이 된 후계자', '부엌의 과자가 모두 사라졌습니다. 후계자가 훔쳐서 열두 명의 아이에게 하나씩 나누어 주었습니다.\n\n"다 같이 먹었으니까 아무도 못 일러요."'],
    }[k] || ['훌쩍 자란 후계자', '후계자가 하루가 다르게 자라고 있습니다. 스승이 묻습니다.\n\n"앞으로는 무엇을 더 가르칠까요?"'];
    return { icon: '🏰', title: txt[0], text: txt[1], choices: [
      ch('지금처럼 잘하라고 격려한다', { heir: k, buff: ['신난 후계자', '🎈', 'prod', 0.1, 15], later: [[25, 35], 'heir_3', {}], say: '칭찬을 들은 후계자가 더 열심히 배웁니다. 성 분위기도 밝아졌습니다.' }),
      ch('남과 나누는 법을 가르친다', { cost: { food: 1 }, heir: 'generous', later: [[25, 35], 'heir_3', {}], say: '후계자가 가장 아끼던 장난감을 친구에게 선물했습니다.' }),
      ch('약속을 지키는 법을 가르친다', { tr: 'loyal', heir: 'loyal', xp: 8, later: [[25, 35], 'heir_3', {}], say: '후계자는 이제 작은 약속도 꼭 지킵니다.' }),
      ch('더 큰 꿈을 꾸라고 한다', { tr: 'ambitious', heir: 'ambitious', xp: 8, later: [[25, 35], 'heir_3', {}], say: '후계자가 방에 온 땅의 지도를 붙였습니다. 언젠가 모두 다스리겠다고 합니다.' }),
    ] };
  });
  K('heir_3', () => G.heir, () => {
    const k = G.heir.trait;
    return { icon: '🗡️', title: '어른이 된 후계자',
      text: `후계자가 어른이 되어 공부를 마쳤습니다. 집사 베르트가 말합니다.\n\n"언젠가 ${TRAITS[k].adj} 영주가 되실 것 같습니다."\n\n후계자에게 무엇을 해 줄까요?`,
      choices: [
        ch('가문의 검을 준다', { heir: k, cost: { food: 2 }, buff: ['든든한 후계자', '🗡️', 'def', 0.15, 40], xp: 10, note: '다음 영주가 이 성격을 가짐', say: '후계자가 검을 받고 가문을 지키겠다고 약속했습니다.', log: ['🗡️', `가문의 후계자가 어른이 되었다. 배운 성격은 ${ida(TRAITS[k].name)}.`, 'leader'] }),
        ch('여행을 보내 넓은 세상을 보게 한다', { act: () => { G.heir = { trait: chance(0.5) ? 'ambitious' : 'loyal' }; }, gain: { wood: 3, stone: 3 }, note: '배운 성격이 야심이나 의리로 바뀜', say: '여행을 떠난 후계자가 첫 편지와 함께 목재와 석재를 보내왔습니다. 생각도 많이 달라졌다고 합니다.' }),
      ] };
  });

  // 영주의 동생 (2부작)
  S('sibling', 3.5, () => mySize() >= 3, () => ({
    icon: '🎭', title: '동생 로엔의 부탁',
    text: `영주의 동생 로엔이 함께 저녁을 먹다가 어렵게 말을 꺼냅니다. 자기도 가문을 위해 중요한 일을 맡고 싶다고 합니다.\n\n"어릴 때 성 놀이를 하면 나는 늘 문지기만 했잖아. 이제 나한테도 큰일을 맡겨 줘."`,
    choices: [
      ch('영지 하나의 살림을 맡긴다', { cost: { wood: 2 }, later: [[25, 40], 'sibling_2', { way: 'trust' }], note: '한 달쯤 뒤 결과가 나옴 (성공 확률 70%)', say: '로엔은 신이 나서 그날 밤 바로 짐을 싸 떠났습니다.' }),
      ch('병사를 주고 국경을 지키게 한다', { men: -men(3), later: [[25, 40], 'sibling_2', { way: 'guard' }], note: '한 달쯤 뒤 결과가 나옴 (성공 확률 70%)', say: '로엔이 병사들을 이끌고 국경으로 떠났습니다. "이번에는 문지기가 아니라 대장이네!"' }),
      ch('아직 이르다고 거절한다', { buff: ['서먹한 분위기', '🍽️', 'prod', -0.06, 15], later: [[25, 40], 'sibling_2', { way: 'no' }], say: '로엔은 알겠다고 했지만 많이 서운해 보입니다. 성 분위기도 가라앉았습니다.' }),
      ch('서로 돕기로 약속하고 일을 맡긴다', { tr: 'loyal', xp: 8, buff: ['서로 돕는 가족', '🤝', 'prod', 0.12, 30], later: [[25, 40], 'sibling_2', { way: 'trust', sure: true }], say: '로엔이 절대 실망시키지 않겠다고 약속했습니다. 한 달쯤 뒤 좋은 소식이 올 것 같습니다.' }),
    ] }));
  K('sibling_2', d => d.way, d => {
    if (d.way === 'no') return { icon: '🌧️', title: '집을 나간 로엔',
      text: `일을 맡지 못해 서운했던 동생 로엔이 편지를 남기고 성을 떠났습니다.\n\n"나를 찾지 마. 그래도 찾아온다면 화는 안 낼게."`,
      choices: [
        ch('직접 찾으러 간다', { cost: { food: 2 }, units: { spear: men(4) }, xp: 8, say: '국경 마을에서 로엔을 찾아 화해했습니다. 로엔을 따르던 젊은이들도 함께 와서 창병이 되었습니다.', log: ['🌧️', '영주가 집을 나간 동생 로엔을 찾아가 화해하고 함께 돌아왔다.', 'leader'] }),
        ch('스스로 돌아오기를 기다린다', { odds: { p: 0.5, win: { officer: true, say: '얼마 뒤 로엔이 돌아왔습니다. 여행 중에 사귄 친구도 함께 데려왔습니다.' }, lose: { loss: { wood: 2, food: 2 }, say: '로엔은 돌아오지 않았습니다. 대신 사람을 보내 자기 몫의 물자를 챙겨 갔습니다.' } } }),
      ] };
    const p = d.sure ? 1 : 0.7, ok = d.ok != null ? d.ok : (d.ok = chance(p));
    if (ok) return { icon: '🏅', title: d.way === 'guard' ? '국경을 지켜 낸 로엔' : '영지를 잘 키운 로엔',
      text: d.way === 'guard'
        ? `국경을 지키러 갔던 동생 로엔이 큰 공을 세우고 돌아왔습니다. 로엔을 따르겠다는 병사들도 많이 데려왔습니다.\n\n"사람들이 나보고 성벽 같대. 튼튼하고 고집이 세다고."`
        : `동생 로엔이 맡은 영지를 훌륭하게 키웠습니다. 보내온 장부에는 숫자 옆마다 웃는 소와 춤추는 농부 그림이 있습니다.\n\n"그림이라도 있어야 끝까지 읽지. 마지막 장을 봐. 엄청 많이 벌었어!"`,
      choices: [
        d.way === 'guard' ? ch('데려온 병사들을 받아들인다', { units: { spear: men(5), cav: men(3) }, say: '창병과 기병이 늘었습니다. 로엔은 아주 뿌듯해합니다.' })
          : ch('로엔이 번 물자를 창고에 넣는다', { gain: { food: 5, wood: 4, stone: 4 }, say: '로엔이 보낸 물자로 창고가 가득 찼습니다.' }),
        ch('모두 앞에서 로엔을 칭찬한다', { cost: { food: 1 }, xp: 14, buff: ['사이좋은 가족', '❤️', 'prod', 0.18, 30], say: '로엔의 귀가 빨개졌습니다. 사이좋은 모습에 성 사람들도 기분 좋게 일합니다.' }),
      ] };
    return { icon: '🕳️', title: '로엔의 실수',
      text: `동생 로엔이 맡은 일을 망치고 고개를 숙이고 있습니다. ${d.way === 'guard' ? '길을 잘못 들어 병사들과 사흘 동안 늪에서 헤맸다고 합니다.' : '새끼를 쳐서 팔려고 염소 이백 마리를 샀는데, 모두 수컷이었다고 합니다.'}\n\n"미안해. 나는 역시 문지기나 할걸 그랬나 봐."`,
      choices: [
        ch('다시 기회를 준다', { cost: { wood: 2 }, buff: ['다시 얻은 기회', '🌱', 'prod', 0.15, 30], xp: 8, say: '로엔이 이번에는 누구보다 열심히 일합니다. 덕분에 생산량이 늘었습니다.' }),
        ch('성에서 쉬운 일을 돕게 한다', { gain: { food: 2 }, say: '로엔은 투덜거리면서도 매일 성실하게 창고 일을 돕습니다.' }),
      ] };
  });

  // 사촌의 주장 (2부작)
  S('cousin', 3, d => G.day > 60 && house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { icon: '🦊', title: '자기가 영주라는 사촌',
      text: `먼 사촌 마그누스가 족보를 들고 나타나 자기가 이 가문의 진짜 주인이라고 우깁니다. 그런데 입고 있는 옷은 ${j(t.name, '이')} 사 준 새 옷입니다. 그 가문이 뒤에서 부추긴 모양입니다.\n\n"여기 족보에 다 쓰여 있소! 어, 잠깐. 그 장이 어디 갔지?"`,
      choices: [
        ch('작은 집과 땅을 주어 달랜다', { cost: { wood: 2, stone: 2 }, later: [[25, 40], 'cousin_2', { t: t.id, way: 'kept' }], note: '한 달쯤 뒤 이야기가 이어짐', say: '마그누스는 작은 집을 받고 만족했습니다. 문패만은 아주 크게 달았습니다.' }),
        ch('성 밖으로 쫓아낸다', { rel: [t, -8], later: [[25, 40], 'cousin_2', { t: t.id, way: 'out' }], note: '나중에 다시 찾아올 수 있음', say: '"두고 봅시다! 꼭 다시 오겠소!" 마그누스가 소리치며 쫓겨났습니다.' }),
        ch('족보가 진짜인지 꼼꼼히 살핀다', { tr: 'paranoid', xp: 15, rel: [t, 5], say: '글씨의 잉크가 아직 마르지도 않은 가짜였습니다. 들통난 마그누스는 뒷문으로 도망쳤습니다.' }),
        ch('"그럼 영주 일도 대신 하게"', { tr: 'lazy', buff: ['대신 일하는 사촌', '📚', 'prod', 0.18, 30], say: '산더미 같은 서류를 본 마그누스가 며칠 일해 보더니, 영주는 안 하겠다고 했습니다. 밀린 일은 다 끝났습니다.' }),
      ] };
  });
  K('cousin_2', d => house(d) && d.way, d => {
    const t = house(d); if (!t) return null;
    if (d.way === 'kept') return { icon: '🏡', title: '농부가 된 마그누스',
      text: `우리가 준 집에 살던 사촌 마그누스가 순무를 한 바구니 들고 왔습니다. 영주 자리는 포기하고 농사를 짓는다고 합니다.\n\n"해 보니 이게 더 재미있소. 순무는 내가 주인이 맞는지 따지지도 않고 말이오."`,
      choices: [
        ch('우리 농지를 맡긴다', { build: ['farm', 1], say: '마그누스가 농사 솜씨를 발휘해 농지를 넓혔습니다.' }),
        ch('함께 순무 수프를 먹는다', { gain: { food: 4 }, buff: ['사촌과 화해', '❤️', 'prod', 0.1, 20], say: '수프를 먹으며 화해했습니다. 마그누스는 남은 순무도 모두 주고 갔습니다.' }),
      ] };
    return { icon: '🎺', title: '군대를 끌고 온 마그누스',
      text: `쫓겨났던 사촌 마그누스가 군대를 끌고 돌아왔습니다. ${t.name}에서 갑옷을 빌려 입었지만, 절반은 길에서 만난 악단입니다.\n\n"영주 자리를 내놓으시오! 안 그러면 음, 한 곡 더 연주하겠소!"`,
      choices: [
        ch('병사를 내보내 쫓아낸다', { odds: { p: 0.75, win: { gain: { stone: 3 }, units: { spear: men(3) }, say: '마그누스의 군대는 바로 항복했습니다. 몇 명은 우리 병사가 되었습니다.' }, lose: { hurt: men(3), loss: { food: 2 }, say: '북소리에 놀란 말들이 날뛰는 바람에 병사들이 다치고 식량도 잃었습니다.' } } }),
        ch('성문을 열고 음식을 대접한다', { cost: { food: 3 }, rel: [t, 10], buff: ['흥겨운 악단', '🎺', 'prod', 0.15, 25], say: '배불리 먹은 마그누스는 싸울 마음이 사라졌습니다. 악단은 남아서 흥을 돋워 줍니다.' }),
        ch('혼자 걸어 나가 돌아가라고 말한다', { tr: 'brave', xp: 15, units: { spear: men(5) }, say: '영주의 용기에 감탄한 마그누스의 병사들이 우리 편으로 넘어왔습니다.' }),
      ] };
  });
  S('love', 3, () => P().leader.age < 50, () => ({
    icon: '💐', title: '영주의 결혼',
    text: `영주가 정원사 로잘린을 좋아한다는 소문이 성에 퍼졌습니다. 그런데 마침 이웃 명문가에서도 혼인하자는 제안이 왔습니다.\n\n집사 베르트가 묻습니다. "가문을 생각하면 명문가와 혼인하는 게 좋습니다. 하지만 영주님 마음도 중요하지요. 어떻게 하시겠습니까?"`,
    choices: [
      ch('정원사 로잘린과 결혼한다', { cost: { food: 2 }, buff: ['영주의 신혼', '🌹', 'prod', 0.2, 35], xp: 5, say: '온 마을 사람이 결혼식에 와서 축하했습니다. 영주도 백성도 신이 나서 일합니다.', log: ['💐', '영주가 정원사 로잘린과 결혼했다.', 'leader'] }),
      ch('이웃 명문가와 혼인한다', { cost: { food: 2 }, relAll: 10, say: '성대한 결혼식을 올렸습니다. 이웃 가문들과 사이가 좋아졌습니다.' }),
      ch('일이 바쁘다며 결혼을 미룬다', { tr: 'craven', buff: ['일에 파묻힌 영주', '📚', 'build.cost', -0.18, 25], say: '영주가 결혼 이야기를 피해 일만 했습니다. 덕분에 밀린 공사 준비가 모두 끝났습니다.' }),
    ] }));

  S('old_letter', 2.6, () => G.day > 60, () => ({
    icon: '🕯️', title: '벽 속에서 나온 편지',
    text: `낡은 성벽을 고치다가 오래된 편지를 찾았습니다. 이 성을 처음 세운 영주가 남긴 편지입니다.\n\n"나는 성벽을 쌓느라 딸이 크는 모습을 보지 못했다. 이 글을 읽는 그대는 가족과 더 많은 시간을 보내길 바란다."`,
    choices: [
      ch('일을 쉬고 가족과 하루를 보낸다', { loss: { wood: 1, stone: 1 }, age: -1, buff: ['가족과 보낸 하루', '🌅', 'prod', 0.12, 25], say: '영주가 가족과 즐거운 하루를 보냈습니다. 푹 쉰 덕분에 몸도 가벼워졌습니다.' }),
      ch('편지를 도로 넣고 성벽을 튼튼히 고친다', { cost: { stone: 1.5 }, build: ['wall', 1], xp: 5, say: '성벽이 더 튼튼해졌습니다. 다음 영주가 읽을 편지도 한 장 써서 함께 넣었습니다.', log: ['🕯️', '성벽에서 첫 영주의 편지를 찾았다. 우리가 쓴 편지도 함께 넣어 두었다.'] }),
      ch('가족도 가문도 모두 지키겠다고 다짐한다', { tr: 'ambitious', xp: 15, buff: ['영주의 다짐', '✒️', 'atk', 0.15, 30], say: '영주가 병사들 앞에서 다짐을 밝혔습니다. 병사들의 사기가 올랐습니다.' }),
    ] }));

  S('old_lord', 4, () => P().leader.age >= 45, () => ({
    icon: '🍵', title: '지친 영주',
    text: `나이 든 영주가 계단을 오르다가 숨이 차서 멈춰 섰습니다. 약초사 미라가 달려와 따뜻한 차를 건넵니다.\n\n"요즘 너무 무리하셨어요. 이제는 건강도 챙기셔야 합니다."`,
    choices: [
      ch('한동안 푹 쉰다', { age: -3, buff: ['쉬는 영주', '🍵', 'prod', -0.08, 15], say: '영주가 푹 쉬고 건강을 되찾았습니다. 대신 영지 일은 조금 느려졌습니다.' }),
      ch('쉬지 않고 일을 계속한다', { age: 1, buff: ['서두르는 영주', '⏳', 'build.cost', -0.2, 25], say: '공사는 빨라졌지만, 영주의 몸은 더 지쳤습니다. 약초사가 한숨을 쉽니다.' }),
      ch('아침마다 백성들과 산책한다', { tr: 'kind', age: -2, relAll: 4, xp: 8, say: '영주가 산책을 하며 건강해졌습니다. 함께 걷는 사람도 날마다 늘었습니다.' }),
      ch('모두가 낮잠 자는 시간을 만든다', { tr: 'lazy', age: -4, xp: 5, say: '점심을 먹고 나면 온 성이 낮잠을 잡니다. 영주가 가장 먼저 잠들고, 몸도 한결 좋아졌습니다.' }),
    ] }));

  // =====================================================
  //  9. 이어지는 이야기들
  // =====================================================
  // 낡은 지도 (3부작)
  S('map', 3, () => G.day < 220, () => ({
    icon: '🗺️', title: '반쪽짜리 보물 지도',
    text: `서고에서 반쪽짜리 보물 지도가 나왔습니다. 길 끝에는 왕관이 그려져 있습니다.\n\n서기 필이 말합니다. "나머지 반쪽은 어느 여관 주인이 갖고 있습니다. 그런데 그 사람이 저를 아주 싫어합니다."`,
    choices: [
      ch('필에게 식량을 주고 나머지 지도를 구해 오게 한다', { cost: { food: 1.5 }, later: [[15, 25], 'map_2', { half: 'phil' }], note: '이야기가 이어짐', say: '필이 가짜 수염을 붙이고 여관으로 떠났습니다. 아무리 봐도 필입니다.' }),
      ch('지도를 골동품 상인에게 판다', { gain: { stone: 4 }, say: '상인이 바로 값을 치르고 지도를 가져갔습니다.' }),
      ch('여관 주인의 약점을 알아낸다', { tr: 'cunning', gain: { stone: 1 }, later: [[12, 18], 'map_2', { half: 'sly' }], note: '이야기가 이어짐', say: '여관 주인이 수프에 물을 타서 판다는 것을 알아냈습니다. 이걸로 지도를 받아 낼 수 있습니다.' }),
    ] }));
  K('map_2', null, d => ({
    icon: '🧭', title: '완성된 보물 지도',
    text: `${d.half === 'sly' ? '약점을 잡힌 여관 주인이 나머지 반쪽을 순순히 내놓았습니다.' : '서기 필이 여관에서 나머지 반쪽을 구해 왔습니다.'} 지도를 맞춰 보니, 보물은 안개 골짜기의 무너진 예배당에 있습니다.\n\n골짜기는 안개가 짙어서 길을 잃기 쉽습니다. 누구를 보낼까요?`,
    choices: [
      ch('준비를 단단히 하고 탐사대를 보낸다', { cost: { food: 2, wood: 2 }, later: [[10, 18], 'map_3', { how: 'team' }], note: '반드시 도착함', say: '탐사대가 밧줄과 등불, 식량을 챙겨 떠났습니다.' }),
      ch('병사 몇 명만 빨리 보낸다', { men: -men(1), later: [[8, 14], 'map_3', { how: 'light' }], note: '35% 확률로 길을 잃음', say: '병사들이 가벼운 차림으로 안개 골짜기를 향해 떠났습니다.' }),
      ch('내가 직접 탐사대를 이끈다', { tr: 'brave', later: [[8, 14], 'map_3', { how: 'team' }], xp: 6, note: '반드시 도착함', say: '집사가 말렸지만, 영주는 탐사대를 이끌고 성을 나섰습니다.' }),
    ] }));
  K('map_3', d => d.how, d => {
    const lost = d.how === 'light' && (d.lost != null ? d.lost : (d.lost = chance(0.35)));
    if (lost) return { icon: '🌫️', title: '길을 잃은 탐사대',
      text: `탐사대가 보물을 찾지 못하고 돌아왔습니다. 안개 속에서 사흘 동안 같은 곳만 돌았다고 합니다.\n\n대장이 자루를 내려놓습니다. "보물은 없었지만, 맛있는 버섯을 잔뜩 따 왔습니다."`,
      choices: [
        ch('이웃을 불러 버섯 잔치를 연다', { gain: { food: 4 }, relAll: 3, say: '모두가 버섯을 배불리 먹었습니다. 남은 버섯은 창고에 넣었습니다.' }),
        ch('탐사대가 다닌 길을 지도로 만든다', { buff: ['안개 골짜기 지름길', '🌫️', 'speed', 0.2, 40], say: '지도를 그리다가 적이 모르는 지름길을 찾았습니다. 군대가 더 빨리 움직입니다.' }),
      ] };
    return { icon: '👑', title: '마지막 왕의 보물',
      text: `탐사대가 무너진 예배당에서 마지막 왕의 보물 상자를 찾았습니다.\n\n상자 안에는 재물이 가득합니다. 맨 위에는 왕의 아이가 만든 작은 나무 왕관이 놓여 있습니다.`,
      choices: [
        ch('재물을 모두 가져온다', { gain: { wood: 7, stone: 9, food: 5 }, say: '수레 세 대에 재물을 가득 싣고 돌아왔습니다.', log: ['👑', '안개 골짜기 예배당에서 마지막 왕의 보물을 찾았다.'] }),
        ch('재물은 두고 나무 왕관만 가져온다', { xp: 20, relAll: 8, buff: ['마지막 왕의 나무 왕관', '👑', 'def', 0.15, 40], say: '영주가 재물을 욕심내지 않았다는 소문이 퍼졌습니다. 이웃들이 우리를 좋게 봅니다.', log: ['👑', '마지막 왕의 보물 중에서 아이가 만든 나무 왕관만 가져왔다.'] }),
        ch('골짜기 마을과 재물을 나눈다', { tr: 'generous', gain: { wood: 4, stone: 5, food: 3 }, relAll: 8, xp: 12, say: '재물을 절반쯤 나누어 주었습니다. 골짜기 사람들이 무척 고마워했고, 이웃들도 우리를 칭찬합니다.' }),
      ] };
  });

  // 점쟁이의 예언 (2부작)
  S('oracle', 2.4, null, () => ({
    icon: '🔮', title: '우물가의 점쟁이',
    text: `점쟁이 오딜이 우물가에 자리를 잡고 영주를 불러 세웠습니다.\n\n"이 성에 곧 나쁜 일이 생깁니다. 불이 나거나, 오리 떼가 밭을 덮칠 겁니다. 식량을 주시면 하나는 막아 드리지요."`,
    choices: [
      ch('불을 막아 달라고 한다', { cost: { food: 1 }, later: [[18, 30], 'oracle_2', { sign: 'fire' }], note: '예언이 맞을지는 나중에 알게 됨', say: '오딜이 식량을 받고 말했습니다. "지붕마다 물통을 올려 두세요."' }),
      ch('오리 떼를 막아 달라고 한다', { cost: { food: 2 }, later: [[18, 30], 'oracle_2', { sign: 'duck' }], note: '예언이 맞을지는 나중에 알게 됨', say: '오딜이 식량을 받고 말했습니다. "밭에 아주 큰 허수아비를 세우세요."' }),
      ch('믿지 않고 그냥 지나간다', { note: '예언이 맞을지는 나중에 알게 됨', later: [[18, 30], 'oracle_2', { sign: 'none' }], say: '뒤에서 오딜이 외쳤습니다. "나중에 오리 떼가 와도 저는 모릅니다!"' }),
      ch('사기꾼이 아닌지 따져 묻는다', { tr: 'paranoid', gain: { food: 2 }, xp: 5, say: '오딜이 당황해서 사람들에게 받은 식량을 내놓고 달아났습니다.' }),
    ] }));
  K('oracle_2', d => d.sign, d => {
    if (d.sign === 'fire') return { icon: '🔥', title: '진짜로 난 불',
      text: `밤중에 목재 창고에서 불이 났습니다. 다행히 점쟁이 말대로 지붕에 올려 둔 물통 덕분에 금방 껐습니다.\n\n예언한 오딜이 가장 놀란 얼굴입니다. "어, 진짜 맞았네? 아니, 제 말이 맞지요!"`,
      choices: [
        ch('오딜에게 상을 주고 불조심을 맡긴다', { cost: { food: 1 }, buff: ['불조심하는 성', '🔥', 'prod', 0.14, 30], say: '오딜이 날마다 성을 돌며 불씨를 살핍니다. 모두가 마음 놓고 일합니다.' }),
        ch('온 마을에 물통을 놓는다', { cost: { wood: 1.5 }, xp: 10, relAll: 4, say: '마을마다 물통을 놓았습니다. 이웃 마을에서도 보고 배워 갔습니다.' }),
      ] };
    const duck = d.sign === 'duck';
    return { icon: '🦆', title: '밭에 나타난 오리 떼',
      text: `오리 수천 마리가 밭에 내려앉았습니다. 점쟁이의 예언이 맞았습니다.\n\n${duck ? '다행히 미리 세워 둔 허수아비 덕분에 오리들이 곡식은 건드리지 않습니다.' : '이대로 두면 오리들이 곡식을 다 먹어 치울지도 모릅니다.'} 어떻게 할까요?`,
      choices: [
        duck ? ch('오리 알을 모은다', { gain: { food: 6 }, xp: 5, say: '오리들이 해충을 잡아먹고 알도 잔뜩 낳았습니다. 식량이 크게 늘었습니다.' })
          : ch('온 성 사람이 나가 오리를 쫓는다', { odds: { p: 0.5, win: { gain: { food: 3 }, say: '냄비를 두드리자 오리들이 놀라 달아났습니다. 밭에 남은 알을 모았습니다.' }, lose: { loss: { food: 3 }, say: '아무리 쫓아도 오리들이 다시 왔습니다. 결국 곡식을 먹고 나서야 떠났습니다.' } } }),
        ch('먹이를 주고 며칠 머물게 둔다', { cost: { food: 1.5 }, buff: ['기름진 밭', '🦆', 'prod.food', 0.25, 30], say: '오리들이 며칠 머물다 떠났습니다. 오리 똥이 거름이 되어 곡식이 잘 자랍니다.' }),
        ch('오리들 옆에서 함께 쉰다', { tr: 'lazy', gain: { food: 3 }, age: -1, say: '영주가 연못가에서 낮잠을 푹 잤습니다. 일어나 보니 옆에 오리 알이 가득했습니다.' }),
      ] };
  });

  // 강 위의 다리 (2부작)
  S('bridge', 3, d => G.day > 25 && house(d, near), d => {
    const t = house(d, near); if (!t) return null;
    return { icon: '🌉', title: '강에 다리 놓기',
      text: `우리와 ${t.name} 사이에는 큰 강이 있습니다. 다리가 없어서 오가려면 이틀을 돌아가야 합니다.\n\n석공 자매가 설계도를 들고 찾아왔습니다. "저희가 다리를 놓겠습니다. 두 가문이 훨씬 가까워질 거예요."`,
      choices: [
        ch('튼튼한 돌다리를 놓는다', { cost: { stone: 4 }, rel: [t, 12], later: [[20, 30], 'bridge_2', { t: t.id, kind: 'stone' }], note: '완성되면 큰 이득', say: '돌다리 공사를 시작했습니다. 첫 돌에 두 가문의 깃발 무늬를 함께 새겼습니다.' }),
        ch('값싼 나무다리를 놓는다', { cost: { wood: 2.5 }, rel: [t, 6], later: [[12, 20], 'bridge_2', { t: t.id, kind: 'wood' }], note: '30% 확률로 떠내려감', say: '나무다리 공사를 시작했습니다. 돌다리보다 빨리 끝날 것입니다.' }),
        ch('적이 건너오지 못하게 다리를 놓지 않는다', { buff: ['우리를 지키는 강', '🌊', 'def', 0.12, 30], say: '다리를 놓지 않기로 했습니다. 강이 우리 땅을 지켜 줍니다.' }),
        ch('나도 직접 다리 공사를 돕는다', { tr: 'diligent', cost: { stone: 2.5 }, rel: [t, 14], xp: 6, later: [[15, 22], 'bridge_2', { t: t.id, kind: 'stone' }], note: '완성되면 큰 이득', say: '영주가 강물에 들어가 함께 돌을 날랐습니다. 강 건너 사람들도 감동했습니다.' }),
      ] };
  });
  K('bridge_2', d => house(d) && d.kind, d => {
    const t = house(d); if (!t) return null;
    const w = atWar(t.id, pid()), gone = d.kind === 'wood' && (d.gone != null ? d.gone : (d.gone = chance(0.3)));
    if (gone) return { icon: '🌊', title: '떠내려간 다리',
      text: `밤새 강물이 불어나서 나무다리가 떠내려갔습니다. 다리를 쓰던 두 마을 사람들이 강가에 모여 아쉬워합니다.\n\n석공 자매가 묻습니다. "이번에는 돌로 다시 지을까요?"`,
      choices: [
        ch('돌다리로 다시 짓는다', { cost: { stone: 3 }, rel: [t, 16], buff: ['새로 지은 돌다리', '🌉', 'prod', 0.18, 35], say: '강 건너 사람들도 함께 돌을 날랐습니다. 이번 다리는 아주 튼튼합니다.' }),
        ch('떠내려간 목재만 건진다', { gain: { wood: 3 }, say: '떠내려간 목재를 일부 건져 냈습니다. 다리는 다시 짓지 않기로 했습니다.' }),
      ] };
    return { icon: '🌉', title: '다리 완성',
      text: w ? `다리가 완성되었습니다. 그런데 지금 우리는 강 건너 ${j(t.name, '과')} 전쟁 중입니다. 다리 위에서 양쪽 병사들이 서로 노려보고 있습니다.\n\n석공 자매가 묻습니다. "이 다리를 어떻게 쓰시겠어요?"`
        : `우리 땅과 ${j(t.name, '을')} 잇는 다리가 완성되었습니다. 양쪽 마을 사람들이 구경하러 모였습니다. 가장 먼저 건너온 것은 닭 한 마리였습니다.\n\n석공 자매가 묻습니다. "이 다리를 어떻게 쓰시겠어요?"`,
      choices: [
        w ? ch('다리에서 만나 평화 협정을 제안한다', { odds: { p: 0.6, win: { peace: t, xp: 10, say: '두 영주가 다리 한가운데에서 만나 평화 협정을 맺었습니다.' }, lose: { rel: [t, 8], score: [t, 1], say: '상대 영주는 나오지 않았습니다. 그래도 우리를 조금은 좋게 보게 되었습니다.' } } })
          : ch('누구나 공짜로 건너게 한다', { rel: [t, 20], buff: ['모두가 건너는 다리', '🌉', 'prod', d.kind === 'stone' ? 0.25 : 0.15, 35], say: '다리 위에 시장이 열렸습니다. 두 가문의 사이도 가까워졌습니다.', log: ['🌉', `${j(t.name, '과')} 우리 땅을 잇는 다리를 놓았다.`] }),
        ch('다리를 건널 때 통행세를 받는다', { gain: d.kind === 'stone' ? { wood: 5, stone: 5, food: 5 } : { wood: 3, stone: 3, food: 3 }, rel: [t, -4], say: '통행세로 자원이 많이 들어왔습니다. 강 건너 사람들은 조금 투덜거립니다.' }),
        ch('군대가 지나는 길로 쓴다', { tr: 'warlike', buff: [['강을 건너는 군대', '🥁', 'speed', 0.25, 35], ['강을 건너는 군대', '🥁', 'atk', 0.12, 35]], rel: [t, -10], say: `군대가 다리를 건너 빠르게 움직입니다. 강 건너 ${j(t.name, '은')} 우리를 경계합니다.` }),
      ] };
  });

  // 활 쏘는 고아 (2부작)
  S('orphan', 3, () => G.day > 20, () => ({
    icon: '🏹', title: '활 솜씨가 뛰어난 아이',
    text: `과수원에서 사과를 훔치던 열두 살 고아 나디아를 잡았습니다. 담 밖에서 새총으로 사과 꼭지를 맞혀 떨어뜨렸다고 합니다.\n\n훈련대장이 깜짝 놀랍니다. "이 거리에서 맞혔다고요? 제대로 가르치면 대단한 궁수가 될 겁니다."`,
    choices: [
      ch('활 쏘는 법을 가르친다', { cost: { wood: 1.5, food: 1 }, later: [[35, 55], 'orphan_2', { way: 'bow' }], note: '나중에 이야기가 이어짐', say: '나디아가 활을 받아 들고 물었습니다. "점심도 주나요?" 훈련대장이 웃으며 고개를 끄덕였습니다.' }),
      ch('과수원 일을 맡긴다', { buff: ['꼬마 과수원지기', '🍎', 'prod.food', 0.18, 25], say: '나디아가 과수원에서 일하게 되었습니다. 높은 가지의 사과도 새총으로 척척 땁니다.' }),
      ch('내 가족으로 받아들인다', { tr: 'kind', cost: { food: 1 }, xp: 8, later: [[30, 45], 'orphan_2', { way: 'home' }], note: '나중에 이야기가 이어짐', say: '나디아가 영주의 가족이 되었습니다. 이제 배를 곯지 않아도 됩니다.' }),
    ] }));
  K('orphan_2', d => d.way, d => ({
    icon: '🎯', title: '명궁이 된 나디아',
    text: `사과를 훔치던 나디아가 훌륭한 궁수로 자랐습니다. 오늘 활쏘기 대회에서는 백 걸음 밖의 사과를 맞혀 우승했습니다.\n\n${d.way === 'home' ? '"영주님이 저를 가족으로 받아 주셨잖아요. 이제는 제가 이 성을 지킬게요."' : '"그때 저를 혼내지 않고 가르쳐 주셔서 고맙습니다. 이제 제가 은혜를 갚을게요."'}`,
    choices: [
      ch('나디아의 이야기를 알려 인재를 모은다', { officer: true, xp: 8, say: '"고아도 재주가 있으면 키워 주는 성"이라는 소문이 났습니다. 소문을 듣고 인재가 찾아왔습니다.', log: ['🎯', '고아였던 나디아가 온 성이 자랑하는 명궁이 되었다.'] }),
      ch('나디아에게 궁병 훈련을 맡긴다', { units: { archer: men(6) }, buff: ['나디아의 활 수업', '🏹', 'atk', 0.12, 30], say: '나디아가 새 궁병들을 길러 냈습니다. 군대의 활 솜씨가 좋아졌습니다.' }),
    ] }));

  // 산골 마을의 청원 (2부작)
  const freeNear = () => {
    const mine = tribeVillages(pid());
    return G.villages.filter(v => v.owner === -1 && v.id !== G.throne && !G.battles.some(a => a.to === v.id) && mine.some(m => dist(m, v) < 260))
      .sort((a, b) => sumUnits(a.units) - sumUnits(b.units))[0] || null;
  };
  const keptFree = d => { const v = d.w && G.villages[+d.w.slice(1)]; return v && v.owner === -1 && !G.battles.some(a => a.to === v.id) ? v : null; };
  S('free_village', 4, () => G.day > 25 && freeNear(), d => {
    const v = keptFree(d) || freeNear(); if (!v) return null;
    d.w = 'w' + v.id;
    return { icon: '⛰️', title: '도움을 청하는 마을',
      text: `어느 가문에도 속하지 않은 ${v.name}에서 촌장의 딸이 찾아왔습니다.\n\n"지난겨울이 너무 추워서 식량이 다 떨어졌습니다. 저희는 영주님의 백성이 아니지만, 그래도 도와주실 수 있나요?"`,
      choices: [
        ch('식량과 목재를 넉넉히 보낸다', { cost: { food: 3, wood: 2 }, xp: 5, later: [[18, 28], 'free_village_2', { w: d.w, way: 'help' }], note: '마을이 우리 편이 될 수 있음', say: '수레가 마을에 도착하자 사람들이 뛰어나와 반겼습니다. 촌장의 딸이 몇 번이나 고맙다고 했습니다.' }),
        ch('우리 영지가 되면 돕겠다고 한다', { cost: { food: 1 }, later: [[18, 28], 'free_village_2', { w: d.w, way: 'deal' }], note: '마을이 언짢아함', say: '촌장의 딸이 굳은 얼굴로 말했습니다. "마을 어른들께 전하겠습니다." 우선 식량을 조금 들려 보냈습니다.' }),
        ch('도와줄 수 없다고 거절한다', { say: '촌장의 딸이 힘없이 돌아갔습니다.', note: '이야기가 여기서 끝남' }),
      ] };
  });
  K('free_village_2', d => keptFree(d) && d.way, d => {
    const v = keptFree(d); if (!v) return null;
    const help = d.way === 'help';
    const join = { act: () => {
      if (v.owner !== -1) return;
      v.owner = pid(); v.capital = false; G.stats.conquered++;
      rec('🚩', `빈 땅이던 ${j(v.name, '이')} 스스로 우리 영지가 되었다.`);
      emit('villageJoined', { v });
    }, xp: 10, say: `${j(v.name, '이')} 우리 영지가 되었습니다. 싸움 없이 새 땅을 얻었습니다.` };
    return { icon: '🚩', title: `${v.name}의 대답`,
      text: help ? `우리가 도와준 ${v.name}에서 촌장의 딸이 마을 사람들과 함께 찾아왔습니다. 손에는 직접 만든 우리 가문의 깃발을 들고 있습니다.\n\n"덕분에 겨울을 넘겼습니다. 저희도 영주님의 백성이 되고 싶습니다. 받아 주시겠어요?"`
        : `우리 영지가 되라고 했던 ${v.name}에서 답이 왔습니다. 마을 사람들의 의견이 둘로 갈렸다고 합니다.\n\n촌장의 딸이 편지에 썼습니다. "영주님 밑으로 들어가기 싫다는 사람이 많습니다. 차라리 받은 식량의 값을 치르겠습니다."`,
      choices: [
        help ? ch('마을을 우리 영지로 받아들인다', Object.assign({ note: `${j(v.name, '이')} 우리 영지가 됨` }, join))
          : ch('우리 영지가 되라고 설득한다', { cost: { food: 2 }, odds: { p: 0.45, win: Object.assign({ desc: `${j(v.name, '이')} 우리 영지가 됨` }, join), lose: { desc: '마을의 수비 병사가 늘어남', act: () => { v.units.spear += 2; }, say: '마을이 거절하고 성문을 닫았습니다. 우리가 쳐들어올까 봐 병사도 더 세웠습니다.' } } }),
        help ? ch('좋은 이웃으로 지내자고 한다', { units: { archer: men(5) }, buff: ['고마운 이웃 마을', '⛰️', 'prod', 0.18, 35], say: '마을이 활 잘 쏘는 젊은이들을 보내 주었습니다. 앞으로 서로 돕고 지내기로 했습니다.' })
          : ch('식량값을 받고 끝낸다', { gain: { stone: 4, wood: 2 }, say: '마을이 석재와 목재로 식량값을 치렀습니다.' }),
        help ? null : ch('조건을 단 것을 사과하고 식량을 보낸다', { tr: 'loyal', cost: { food: 1 }, odds: { p: 0.8, win: Object.assign({ desc: `${j(v.name, '이')} 우리 영지가 됨` }, join), lose: { units: { archer: men(3) }, say: '마을은 우리 영지가 되지는 않기로 했습니다. 대신 궁병이 되겠다는 젊은이 몇 명이 찾아왔습니다.' } } }),
      ] };
  });

  // 수도사의 나무 (2부작)
  S('monk', 2.6, () => G.day > 15, () => ({
    icon: '🌳', title: '나무 심는 수도사',
    text: `수도사 토마가 도토리 한 자루를 메고 찾아왔습니다. 나무가 없는 산에 숲을 만들고 싶다고 합니다.\n\n"저는 늙어서 다 자란 숲을 못 볼 겁니다. 그래도 다음 세대는 보겠지요. 땅을 조금만 빌려주십시오."`,
    choices: [
      ch('땅을 빌려주고 일손도 보탠다', { cost: { wood: 1, food: 1.5 }, later: [[40, 60], 'monk_2', { way: 'help' }], note: '오래 뒤에 결과가 나옴', say: '토마와 영주가 함께 첫 도토리를 심었습니다.' }),
      ch('목재로 쓸 나무를 심게 한다', { cost: { food: 1 }, build: ['lumber', 1], say: '토마가 벌목장 옆에 나무를 심었습니다. 조금 아쉬운 얼굴이지만 열심히 일했습니다.' }),
      ch('다 함께 나무 심는 날을 만든다', { tr: 'generous', cost: { food: 2 }, relAll: 6, later: [[35, 50], 'monk_2', { way: 'fest' }], note: '오래 뒤에 결과가 나옴', say: '온 백성이 모여 나무를 심고 음식을 나누어 먹었습니다. 이웃 마을에서도 도우러 왔습니다.' }),
    ] }));
  K('monk_2', null, d => ({
    icon: '🌳', title: '토마가 남긴 숲',
    text: `수도사 토마가 심은 나무들이 자라 작은 숲이 되었습니다. 안타깝게도 토마는 얼마 전 세상을 떠났습니다.\n\n토마는 마지막 도토리 한 알과 쪽지를 남겼습니다. "이 도토리는 영주님께 드립니다. 숲을 잘 부탁합니다."`,
    choices: [
      ch('마지막 도토리를 성안에 심는다', { xp: 15, relAll: 6, buff: ['토마의 숲', '🌳', 'prod.wood', 0.3, 45], say: '도토리를 성 한가운데에 심었습니다. 아이들이 돌아가며 물을 주기로 했습니다.', log: ['🌳', '수도사 토마가 남긴 마지막 도토리를 성 한가운데에 심었다.'] }),
      ch(d.way === 'fest' ? '숲에서 백성들과 잔치를 연다' : '숲에서 목재와 열매를 얻는다', { gain: { wood: 6, food: 3 }, build: ['lumber', 1], say: '숲에서 목재와 먹을거리를 잔뜩 얻었습니다. 벌목장도 더 커졌습니다.' }),
    ] }));

  // 검은 여우 (2부작)
  S('fox', 3, () => G.day > 35, () => ({
    icon: '🦊', title: '도둑 검은 여우',
    text: `세금을 실은 수레가 또 털렸습니다. 부자의 재물을 훔쳐 가난한 집에 나누어 주는 도둑 '검은 여우'가 한 일입니다.\n\n수레에는 쪽지가 남아 있습니다. "영주님, 가난한 집에는 먹을 것이 없습니다. 이 세금은 그 집들에 나누어 주겠습니다."`,
    choices: [
      ch('현상금을 걸고 도둑을 쫓는다', { cost: { food: 1.5 }, later: [[18, 28], 'fox_2', { way: 'hunt' }], note: '이야기가 이어짐', say: '마을 곳곳에 현상금을 알리는 종이를 붙였습니다. 병사들이 검은 여우를 찾아다닙니다.' }),
      ch('가난한 집에 먼저 식량을 나누어 준다', { cost: { food: 2 }, later: [[18, 28], 'fox_2', { way: 'care' }], buff: ['배부른 백성들', '🍞', 'prod', 0.1, 20], say: '가난한 집마다 식량을 보냈습니다. 배를 채운 백성들이 다시 힘내서 일합니다.' }),
      ch('검은 여우에게 만나자는 편지를 남긴다', { tr: 'cunning', later: [[12, 20], 'fox_2', { way: 'care' }], xp: 6, note: '이야기가 이어짐', say: '다음 날 편지가 사라졌습니다. 검은 여우가 가져간 것이 틀림없습니다.' }),
    ] }));
  K('fox_2', d => d.way, d => (d.way === 'hunt' ? {
    icon: '🕸️', title: '붙잡힌 검은 여우',
    text: `병사들이 검은 여우를 잡았습니다. 정체는 빨래터에서 일하는 베시였습니다. 도움을 받은 백성들이 베시를 용서해 달라고 합니다.\n\n베시가 말합니다. "훔친 건 잘못이에요. 하지만 굶는 이웃을 그냥 볼 수 없었어요."`,
    choices: [
      ch('법대로 감옥에 가둔다', { gain: { food: 4, wood: 2 }, buff: ['실망한 백성들', '🌧️', 'prod', -0.08, 15], say: '훔쳐 간 물자를 되찾았습니다. 하지만 백성들이 실망해서 일할 마음을 잃었습니다.' }),
      ch('용서하고 가난한 집 돕는 일을 맡긴다', { cost: { food: 1.5 }, xp: 12, buff: ['베시의 무료 급식', '🍞', 'prod', 0.2, 30], say: '백성들이 크게 기뻐했습니다. 베시는 이제 훔치지 않고 떳떳하게 이웃을 돕습니다.', log: ['🦊', '도둑 검은 여우를 용서하고 가난한 백성을 돕는 일을 맡겼다.'] }),
    ] } : {
    icon: '🦊', title: '스스로 찾아온 검은 여우',
    text: `밤중에 검은 여우가 영주의 방으로 찾아와 가면을 벗었습니다. 정체는 빨래터에서 일하는 베시였습니다.\n\n"영주님이 백성을 걱정하는 분인 걸 알았어요. 이제 도둑질은 그만두고 영주님을 돕고 싶어요."`,
    choices: [
      ch('적의 소식을 알아 오게 한다', { buff: [['베시가 알아 온 소식', '🦊', 'atk', 0.15, 35], ['베시가 알아 온 소식', '🦊', 'def', 0.1, 35]], say: '베시가 적의 움직임을 미리 알려 줍니다. 싸울 때 큰 도움이 됩니다.' }),
      ch('숨은 인재를 찾아 달라고 한다', { officer: true, xp: 6, say: '베시가 마을을 돌아다니며 재주 있는 사람을 찾아 데려왔습니다.' }),
      ch('몰래 자원을 구해 오게 한다', { tr: 'greedy', gain: { wood: 5, stone: 5 }, say: '베시가 목재와 석재를 잔뜩 가져왔습니다. 어디서 났는지는 묻지 않기로 했습니다.' }),
    ] }));

  // 발명가 (2부작)
  S('inventor', 2.8, () => G.day > 20, () => ({
    icon: '⚙️', title: '발명가의 새 기계',
    text: `발명가 피포가 새 기계의 설계도를 들고 와서 도와 달라고 합니다. 바람과 물의 힘으로 무거운 것을 옮기는 기계입니다.\n\n"지난번 기계는 폭발했지만, 이번에는 정말 자신 있습니다!"`,
    choices: [
      ch('재료를 넉넉히 대 준다', { cost: { wood: 3, stone: 2 }, later: [[15, 25], 'inventor_2', { p: 'big' }], note: '성공 확률 80%', say: '피포가 신이 나서 바로 작업을 시작했습니다.' }),
      ch('재료를 조금만 대 준다', { cost: { wood: 1.5 }, later: [[15, 25], 'inventor_2', { p: 'small' }], note: '성공 확률 50%', say: '피포가 말했습니다. "조금 모자라지만, 아마 될 겁니다!"' }),
      ch('위험하니 다른 데서 하라고 한다', { gain: { wood: 1 }, note: '이야기가 여기서 끝남', say: '피포가 목재를 조금 남겨 두고 떠났습니다. 사흘 뒤 먼 곳에서 "펑!" 하는 소리가 들렸습니다.' }),
      ch('나도 함께 기계를 만든다', { tr: 'diligent', cost: { wood: 1 }, later: [[12, 20], 'inventor_2', { p: 'sure' }], xp: 5, note: '반드시 성공함', say: '영주가 밤새 함께 일하다가 설계도에서 틀린 곳을 찾아냈습니다. 이제 성공할 것 같습니다.' }),
    ] }));
  K('inventor_2', d => d.p, d => {
    const ok = d.ok != null ? d.ok : (d.ok = chance(d.p === 'sure' ? 1 : d.p === 'big' ? 0.8 : 0.5));
    if (!ok) return { icon: '💥', title: '폭발한 기계',
      text: `아침을 먹는데 "펑!" 소리가 났습니다. 피포가 만들던 기계가 폭발했습니다. 다행히 다친 사람은 없습니다.\n\n피포가 까맣게 그을린 얼굴로 말합니다. "기계는 실패했지만, 터지는 가루를 만드는 법은 알아냈습니다!"`,
      choices: [
        ch('채석장에서 바위를 깨는 데 쓴다', { cost: { wood: 1.5 }, build: ['quarry', 1], say: '가루를 터뜨려 큰 바위를 쉽게 깼습니다. 채석장이 더 커졌습니다.' }),
        ch('불꽃놀이를 연다', { relAll: 7, say: '밤하늘에 멋진 불꽃이 터졌습니다. 구경하러 온 이웃 영주들도 좋아했습니다.' }),
      ] };
    return { icon: '⚙️', title: '완성된 기계',
      text: `피포의 기계가 완성되었습니다. 덜컹거리지만 잘 움직입니다. 피포가 기뻐서 눈물을 흘립니다.\n\n"정말 됐습니다! 이제 이 기계를 어디에 쓸까요?"`,
      choices: [
        ch('밭에 물을 대는 데 쓴다', { build: ['farm', 1], buff: ['피포의 물 대는 기계', '⚙️', 'prod.food', 0.2, 35], say: '기계가 밭에 쉬지 않고 물을 댑니다. 농지가 넓어지고 곡식도 잘 자랍니다.' }),
        ch('공사장에서 돌과 나무를 나르게 한다', { buff: ['피포의 짐 나르는 기계', '⚙️', 'build.cost', -0.22, 35], say: '기계가 일꾼 열 명 몫을 합니다. 건설 비용이 크게 줄었습니다.' }),
        ch('성벽 위에 올려 적을 겁준다', { tr: 'craven', build: ['wall', 1], buff: ['성벽 위의 기계', '⚙️', 'def', 0.18, 35], say: '기계가 내는 무서운 소리에 적의 정찰병이 달아났습니다. 기계를 올리면서 성벽도 더 튼튼하게 고쳤습니다.' }),
      ] };
  });

  // 떠돌이 행상 도르 (몇 번이고 돌아옵니다. 광고 자리가 있는 사건)
  const PEDDLER = [
    '떠돌이 상인 도르가 당나귀에 짐을 가득 싣고 찾아왔습니다.\n\n"목재, 석재, 식량, 뭐든 바꿔 드립니다! 뭐가 들었는지 모르는 상자도 하나 있습니다. 구경해 보세요!"',
    '상인 도르가 다시 찾아왔습니다. 당나귀도 우리를 알아보고 반가워합니다.\n\n"지난번에 잘해 주셔서 또 왔습니다. 이번에는 값을 더 좋게 쳐 드리지요."',
    '상인 도르가 이번에는 당나귀 두 마리와 함께 왔습니다.\n\n"새 당나귀에게 영주님 이름을 붙였습니다. 고집 센 게 아주 닮았거든요! 오늘도 좋은 물건 많습니다."',
    '상인 도르가 또 찾아왔습니다. 이제는 우리 성의 오랜 단골입니다.\n\n"저도 나이가 들어 먼 길은 이번이 마지막입니다. 그동안 고마웠으니 제일 좋은 값에 드리겠습니다."',
  ];
  function peddler(d) {
    const n = Math.min(3, (d.n || '').length);   // 몇 번째 방문인지. 가문 번호와 섞이지 않게 글자 수로 셉니다
    const back = n < 3 ? { later: [[45, 65], 'peddler_2', { n: (d.n || '') + '+' }] } : {};
    const has2 = RES.slice().sort((a, b) => P().res[b] - P().res[a]), g = has2[0], r = has2[2];
    const c = (l, e) => ch(l, Object.assign({}, back, e));
    return { icon: '🎒', title: n ? '다시 찾아온 상인 도르' : '떠돌이 상인 도르', adSlot: 'story_gift', text: PEDDLER[n],
      choices: [
        c(`${j(RES_INFO[g].name, '을')} 주고 ${j(RES_INFO[r].name, '을')} 받는다`, { cost: { [g]: 3 }, gain: { [r]: 4 + n * 0.5 }, say: '자원을 바꾸었습니다. 서로 만족스러운 거래였습니다.' }),
        c('뭐가 들었는지 모르는 상자를 산다', { cost: { food: 1.5 }, odds: { p: 0.5 + n * 0.05, win: { gain: { wood: 4, stone: 4 }, say: '상자 안에 값비싼 보석이 들어 있었습니다. 보석을 목재와 석재로 바꾸었습니다.' }, lose: { buff: ['시끄럽게 우는 인형', '🎎', 'def', 0.06, 15], say: '상자에는 시끄럽게 우는 인형이 들어 있었습니다. 성벽에 걸어 두니 적들이 싫어합니다.' } } }),
        c('끝까지 값을 깎는다', { tr: 'greedy', cost: { [g]: 1.5 }, gain: { [r]: 4 }, say: '도르가 울상을 지으며 반값에 넘겼습니다. "이렇게 손해 본 거래는 처음입니다!"' }),
        c('거래하지 않고 차만 대접한다', { buff: ['도르가 알려 준 지름길', '🍵', 'speed', 0.1, 20], say: '도르가 차를 맛있게 마시고, 고맙다며 지름길을 알려 주었습니다.' }),
      ] };
  }
  S('peddler', 6, () => G.day < 200, peddler);
  K('peddler_2', null, peddler);
  registerAd('story_gift', {
    perGame: 4,
    label: () => '상인에게 덤 받기',
    can: () => !!alive(),
    reward: () => {
      const g = days({ wood: 5, stone: 5, food: 5 });
      for (const r of RES) P().res[r] += g[r];
      markDirty();
      return `상인 도르에게 덤을 받았습니다. ${resTxt(g, '+')}`;
    },
  });

  // =====================================================
  //  10. 땅에서 일어나는 일
  // =====================================================
  S('fever', 3, () => G.day > 50, d => {
    const v = myVillage(d); if (!v) return null;
    return { icon: '🌿', title: '마을에 퍼진 열병',
      text: `${v.name}에 열병이 퍼졌습니다. 앓아누운 사람이 날마다 늘고 있습니다.\n\n약초사 미라가 말합니다. "먹을 것과 깨끗한 천이 필요해요. 환자를 돌볼 사람도 모자랍니다. 도와주세요."`,
      choices: [
        ch('식량과 천을 넉넉히 보낸다', { cost: { food: 3, wood: 1 }, xp: 10, buff: ['건강해진 마을', '🌿', 'prod', 0.12, 25], say: '보름 만에 모두가 나았습니다. 건강해진 사람들이 다시 힘내서 일합니다.', log: ['🌿', `${v.name}에 열병이 퍼졌지만, 약초사 미라가 모두 고쳤다.`] }),
        ch('병이 옮지 않게 길을 막는다', { buff: ['막힌 길', '🚧', 'prod', -0.15, 20], say: '병이 다른 마을로 퍼지지는 않았습니다. 하지만 길이 막혀 한동안 일을 제대로 못 합니다.' }),
        ch('내가 직접 환자를 돌본다', { tr: 'kind', cost: { food: 1.5 }, xp: 18, relAll: 6, age: 1, say: '영주가 밤새 환자들을 돌보았습니다. 몸은 지쳤지만, 영주를 칭찬하는 소문이 널리 퍼졌습니다.' }),
        ch('병이 무서우니 산에서 약초를 캐 온다', { tr: 'craven', cost: { food: 1 }, buff: ['영주가 캐 온 약초', '🌿', 'prod', 0.12, 25], xp: 10, say: '영주가 약초를 한 바구니 가득 캐 왔습니다. 약초사가 그 약초로 환자들을 고쳤습니다.' }),
      ] };
  });

  S('mine', 3, () => G.day > 30, () => ({
    icon: '⛏️', title: '무너진 채석장',
    text: `채석장 굴이 무너져서 일꾼 다섯 명이 안에 갇혔습니다. 안쪽에서 돌을 두드리는 소리가 들립니다.\n\n채석공 노라가 외칩니다. "모두 살아 있어요! 빨리 구해야 합니다!"`,
    choices: [
      ch('목재로 굴을 받치고 빨리 구한다', { cost: { wood: 3 }, xp: 10, buff: ['다시 힘내는 채석장', '⛏️', 'prod.stone', 0.25, 30], say: '다섯 명을 모두 구했습니다. 일꾼들이 고마워하며 더 열심히 일합니다.', log: ['⛏️', '무너진 채석장에서 일꾼 다섯 명을 모두 구했다.'] }),
      ch('손으로 조금씩 돌을 치운다', { loss: { stone: 2 }, buff: ['멈춘 채석장', '🚧', 'prod.stone', -0.25, 15], say: '이틀이 걸렸지만 모두 구했습니다. 채석장은 한동안 제대로 일하지 못합니다.' }),
      ch('내가 앞장서서 돌을 나른다', { tr: 'diligent', xp: 15, build: ['quarry', 1], say: '영주와 일꾼들이 힘을 모아 다섯 명을 모두 구했습니다. 굴도 전보다 넓고 튼튼해졌습니다.' }),
    ] }));

  S('apple_trial', 2.4, null, () => ({
    icon: '⚖️', title: '사과나무 다툼',
    text: `두 형제가 사과나무 한 그루를 두고 다투다가 영주를 찾아왔습니다. 형은 뿌리가 자기 땅에 있다고 하고, 동생은 가지가 자기 집 쪽에 있다고 합니다.\n\n나무를 심은 어머니는 뒤에서 속상한 얼굴로 서 있습니다. 어떻게 판결할까요?`,
    choices: [
      ch('나무를 베어 반씩 나누라고 한다', { gain: { wood: 2 }, note: '마른 가지는 성에서 가져감', say: '나무를 베려고 하자 형제가 함께 말렸습니다. 다툼은 끝났고, 마른 가지만 잘라 왔습니다.' }),
      ch('나무를 심은 어머니에게 묻는다', { xp: 10, relAll: 4, say: '어머니가 "사이좋게 나눠 먹어라"라고 했습니다. 형제는 부끄러워하며 화해했습니다.' }),
      ch('식량을 주고 사과나무를 더 심게 한다', { tr: 'generous', cost: { food: 1 }, buff: ['형제의 과수원', '🍎', 'prod.food', 0.22, 30], say: '두 집 사이에 과수원이 생겼습니다. 형제가 함께 사과를 기릅니다.' }),
      ch('이런 다툼을 풀 법을 만든다', { tr: 'ambitious', cost: { stone: 1.5 }, xp: 15, buff: ['새로 만든 법', '⚖️', 'prod', 0.12, 30], say: '"나무는 심은 사람의 것이다"라는 법을 돌에 새겼습니다. 다툼이 줄어 모두가 일에 집중합니다.' }),
    ] }));

  S('bell', 2.4, () => G.day > 40, () => ({
    icon: '🔔', title: '새 종은 언제 칠까요?',
    text: `성에 커다란 종을 새로 달았습니다. 종지기 할아버지 요한이 묻습니다.\n\n"언제 종을 칠지 정해 주십시오. 그래야 사람들이 듣고 무슨 뜻인지 알지요."`,
    choices: [
      ch('점심시간을 알린다', { cost: { food: 1 }, buff: ['점심 종소리', '🔔', 'prod', 0.15, 25], say: '종이 울리자 모두가 밥을 먹으러 달려왔습니다. 제때 먹으니 일도 잘됩니다.' }),
      ch('적이 오면 알린다', { cost: { stone: 1 }, buff: ['적을 알리는 종', '🔔', 'def', 0.18, 35], say: '종소리가 골짜기 끝까지 들립니다. 이제 적이 와도 미리 막을 준비를 할 수 있습니다.' }),
      ch('군대가 공격하러 갈 때 알린다', { tr: 'warlike', cost: { wood: 1 }, buff: ['공격을 알리는 종', '🔔', 'atk', 0.2, 30], say: '크고 힘찬 종소리에 병사들의 사기가 올랐습니다.' }),
      ch('전쟁이 끝나는 날에만 울린다', { tr: 'peaceful', relAll: 10, xp: 8, say: '우리가 평화를 바란다는 소문이 퍼졌습니다. 이웃들이 우리를 좋게 봅니다.', log: ['🔔', '전쟁이 끝나는 날에만 울릴 종을 달았다.'] }),
    ] }));

  S('hotspring', 2, null, d => {
    const v = myVillage(d); if (!v) return null;
    return { icon: '♨️', title: '돼지가 찾은 온천',
      text: `${v.name}의 돼지들이 며칠째 보이지 않았습니다. 찾아보니 뒷산의 따뜻한 온천에 들어가 쉬고 있었습니다.\n\n돼지치기가 묻습니다. "이런 곳에 온천이 있을 줄은 몰랐습니다. 어떻게 쓸까요?"`,
      choices: [
        ch('누구나 쓰는 목욕탕을 만든다', { cost: { wood: 2 }, relAll: 5, buff: ['마을 목욕탕', '♨️', 'prod', 0.12, 25], say: '이웃 마을 사람들까지 목욕하러 옵니다. 피로가 풀려 모두 일을 잘합니다.' }),
        ch('병사들의 쉼터로 만든다', { cost: { wood: 1 }, buff: ['병사들의 온천', '♨️', 'def', 0.15, 30], say: '온천에서 푹 쉰 병사들이 더 든든하게 성을 지킵니다.' }),
        ch('나도 온천에 들어가 쉰다', { tr: 'lazy', age: -3, say: '영주가 돼지들 옆에서 온종일 쉬었습니다. 몸이 훨씬 가벼워졌습니다.' }),
      ] };
  });

  S('sculptor', 2, () => mySize() >= 3, () => ({
    icon: '🗿', title: '광장에 세울 석상',
    text: `광장에 석상을 세우기로 했습니다. 그런데 누구의 석상을 세울지 의견이 모두 다릅니다.\n\n병사들은 창병을, 농부들은 소를 세우자고 합니다. 집사 베르트는 은근히 자기 석상을 바라는 눈치입니다.`,
    choices: [
      ch('성을 지킨 창병의 석상을 세운다', { cost: { stone: 2 }, buff: ['창병 석상', '🗿', 'def', 0.15, 30], say: '병사들이 석상을 보며 자랑스러워합니다. 성을 지키려는 마음도 더 커졌습니다.' }),
      ch('농사를 돕는 소의 석상을 세운다', { cost: { stone: 2 }, buff: ['소 석상', '🐂', 'prod.food', 0.2, 30], say: '농부들이 무척 좋아합니다. 신이 나서 농사도 더 열심히 짓습니다.' }),
      ch('석상 없이 아이들 놀이터로 쓴다', { relAll: 3, xp: 5, say: '아이들이 날마다 광장에 모여 놉니다. 이웃 마을 아이들도 놀러 옵니다.' }),
      ch('첫 영주와 그 친구의 석상을 세운다', { tr: 'loyal', cost: { stone: 1.5 }, xp: 14, buff: ['우정의 석상', '🗿', 'rel', 0.3, 40], say: '우정을 소중히 하는 가문이라는 소문이 났습니다. 이웃 가문과 친해지기가 쉬워졌습니다.' }),
    ] }));

  S('night_market', 2.2, () => G.day > 30, () => ({
    icon: '🏮', title: '허가 없는 밤 시장',
    text: `밤마다 성 밖에 허가받지 않은 시장이 열립니다. 신기한 물건이 많지만, 훔친 물건도 섞여 있는 것 같습니다.\n\n시장 주인 세라가 웃으며 묻습니다. "혼내러 오셨나요, 구경하러 오셨나요? 구경하시면 꿀떡을 하나 드릴게요."`,
    choices: [
      ch('허가를 내주고 자릿세를 받는다', { gain: { wood: 3, stone: 3 }, buff: ['활기찬 밤 시장', '🏮', 'prod', 0.08, 20], say: '상인들이 자릿세를 냈습니다. 시장이 커지면서 영지에도 활기가 돕니다.' }),
      ch('시장을 막고 물건을 빼앗는다', { gain: { wood: 4, stone: 4, food: 4 }, relAll: -5, say: '창고는 가득 찼습니다. 하지만 물건을 빼앗긴 이웃 상인들이 화를 냅니다.' }),
      ch('손님인 척하며 적의 소문을 모은다', { tr: 'cunning', buff: [['시장에서 들은 소문', '🏮', 'atk', 0.15, 30]], xp: 8, say: '꿀떡을 먹으며 상인들 이야기를 들었습니다. 적의 약점을 몇 가지 알아냈습니다.' }),
      ch('모르는 척 구경만 하고 온다', { tr: 'craven', gain: { food: 3 }, buff: ['밤 시장 나들이', '🌙', 'prod', 0.1, 20], say: '영주는 아무도 자기를 못 알아본 줄 알았습니다. 하지만 세라가 준 음식 꾸러미에는 "영주님께"라고 적혀 있었습니다.' }),
    ] }));

  S('school', 2.4, () => mySize() >= 3, () => ({
    icon: '🏫', title: '헛간에 생긴 학교',
    text: `집사 베르트의 손녀 안나가 헛간에서 아이들에게 글을 가르치고 있었습니다. 배우는 아이가 벌써 열두 명입니다.\n\n안나가 걱정스럽게 묻습니다. "허락 없이 시작해서 죄송해요. 계속 가르쳐도 될까요?"`,
    choices: [
      ch('제대로 된 학교를 지어 준다', { cost: { wood: 3, stone: 1 }, xp: 10, buff: ['안나의 학교', '🏫', 'prod', 0.2, 35], say: '아이들이 새 학교에서 공부합니다. 글을 아는 사람이 늘어 영지 일이 잘 돌아갑니다.', log: ['🏫', '안나가 헛간에서 시작한 학교에 새 건물을 지어 주었다.'] }),
      ch('글을 배운 아이들에게 서류 일을 맡긴다', { gain: { food: 2 }, buff: ['꼬마 서기들', '✏️', 'build.cost', -0.12, 25], say: '아이들이 공사 장부에서 틀린 곳을 찾아냈습니다. 새는 돈이 줄었습니다.' }),
      ch('나도 함께 수업을 듣는다', { tr: 'diligent', cost: { wood: 1 }, xp: 12, buff: ['공부하는 영주', '📚', 'prod', 0.18, 30], say: '영주가 받아쓰기에서 두 개를 틀렸습니다. 그 모습을 보고 어른들도 공부하러 왔습니다.' }),
    ] }));

  S('new_moon', 2, d => G.day > 45 && house(d, near), d => {
    const t = house(d, near); if (!t) return null;
    return { icon: '🔥', title: '국경의 수상한 불빛',
      text: `밤마다 ${t.name} 쪽 국경에서 불빛이 깜빡입니다. 병사들이 불안해합니다.\n\n훈련대장이 말합니다. "누군가 신호를 보내는 것 같습니다. 어떻게 할까요?"`,
      choices: [
        ch('병사들을 몰래 보내 알아본다', { odds: { p: 0.6, win: { gain: { stone: 3, food: 3 }, say: '밀수꾼들이 보내는 신호였습니다. 밀수꾼들은 짐을 버리고 달아났고, 우리가 그 짐을 가져왔습니다.' }, lose: { rel: [t, -12], say: `${t.name} 병사의 고장 난 등불이었습니다. 몰래 다가갔다가 들켜서 상대가 화를 냈습니다.` } } }),
        ch(`${j(t.name, '과')} 함께 알아본다`, { cost: { food: 1 }, rel: [t, 14], say: '두 가문의 병사들이 함께 가 보니 반딧불이였습니다. 도시락을 나누어 먹으며 친해졌습니다.' }),
        ch('국경을 막고 성벽을 높인다', { tr: 'paranoid', build: ['wall', 1], rel: [t, -4], say: '불빛의 정체는 알아내지 못했습니다. 그래도 성벽은 더 튼튼해졌습니다.' }),
        ch('횃불로 똑같이 신호를 보낸다', { tr: 'ambitious', rel: [t, 5], units: { archer: men(4) }, say: '길을 잃은 떠돌이 궁병들이 보낸 신호였습니다. 우리 신호를 보고 찾아와 부하가 되었습니다.' }),
      ] };
  });

  S('snow_lantern', 2.4, () => season() === 3, () => ({
    icon: '⛄', title: '성벽 위의 눈사람',
    text: `아이들이 성벽 위에 눈사람 서른 개를 만들었습니다. 냄비를 씌우고 빗자루를 들려 놓아서, 멀리서 보면 진짜 병사 같습니다.\n\n요리장 마르타가 소리칩니다. "내 냄비 다 어디 갔나 했더니!"`,
    choices: [
      ch('눈사람을 그대로 둔다', { cost: { food: 1 }, buff: ['눈사람 병사들', '⛄', 'def', 0.2, 20], say: '적의 정찰병이 눈사람을 진짜 병사로 착각했습니다. 적이 쉽게 덤비지 못합니다.' }),
      ch('눈싸움 대회를 연다', { cost: { food: 1.5 }, relAll: 4, buff: ['눈싸움 훈련', '❄️', 'atk', 0.12, 25], say: '병사와 아이들이 신나게 눈싸움을 했습니다. 우승은 냄비를 되찾으러 온 요리장이 했습니다.' }),
      ch('따뜻한 방에서 구경만 한다', { tr: 'lazy', gain: { food: 2 }, buff: ['따뜻한 휴식', '🔥', 'prod', 0.1, 20], say: '영주가 난로 앞에서 푹 쉬었습니다. 요리장은 냄비를 되찾아 맛있는 음식을 만들었습니다.' }),
    ] }));

  S('old_soldier', 2.6, () => G.stats.won > 0 && G.day > 40, () => ({
    icon: '🌙', title: '잠 못 드는 훈련대장',
    text: `훈련대장의 방에 밤마다 불이 켜져 있습니다. 들어가 보니, 전투에서 죽은 병사들의 이름을 공책에 적고 있었습니다.\n\n"저라도 이 이름들을 기억해야 합니다. 잊으면 너무 미안하니까요."`,
    choices: [
      ch('이름을 새긴 추모비를 세운다', { cost: { stone: 2.5 }, buff: ['병사들의 추모비', '🕯️', 'def', 0.18, 40], xp: 10, say: '병사들이 추모비 앞에서 성을 꼭 지키겠다고 다짐했습니다. 훈련대장도 그날 밤은 푹 잤습니다.', log: ['🕯️', '전투에서 죽은 병사들의 이름을 추모비에 새겨 성문 옆에 세웠다.'] }),
      ch('곁에 앉아 함께 이름을 적는다', { loss: { wood: 0.5 }, buff: ['함께 적은 이름', '✒️', 'atk', 0.12, 30], say: '훈련대장이 병사들의 이야기를 하나씩 들려주었습니다. 이야기를 전해 들은 병사들이 더 용감하게 싸웁니다.' }),
      ch('더는 병사를 잃지 않겠다고 약속한다', { tr: 'peaceful', relAll: 7, age: -1, say: '훈련대장이 눈물을 닦으며 고맙다고 했습니다. 이웃들도 평화를 바라는 영주를 좋게 봅니다.' }),
    ] }));

  return { later, addBuff, days, fixTrait: addTrait };
})();
