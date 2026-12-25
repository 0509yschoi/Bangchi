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
  const resTxt = (o, sign) => RES.filter(r => o[r]).map(r => `${RES_INFO[r].icon}${sign}${o[r]}`).join(' ');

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
  const KEYN = { prod: '생산', 'prod.wood': '목재 생산', 'prod.stone': '석재 생산', 'prod.food': '식량 생산', atk: '공격력', def: '방어력',
    speed: '행군 속도', 'build.cost': '건설 비용', 'train.cost': '징집 비용', loot: '약탈물', rel: '예물 효과', xp: '위세 획득', cap: '주둔 한도' };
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
      return `<span class="chip ${good ? 'good' : 'bad'}">${b.icon} ${b.name} · ${KEYN[b.key] || ''} ${pct(b.amt)} · ${b.until - G.day}일</span>`;
    });
    if (G.heir && TRAITS[G.heir.trait]) list.push(`<span class="chip">📖 후계자가 배우는 것 · ${TRAITS[G.heir.trait].name}</span>`);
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
    rec('📖', `선대가 공들여 가르친 대로, 새 영주 ${leaderName(l)}에게서는 ${TRAITS[k].name}의 기질이 엿보였다.`, 'leader');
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
    if (o.cost) s.push(resTxt(o.cost, '-'));
    if (o.men) s.push(`병사 ${o.men}`);
    if (o.gain) s.push(resTxt(o.gain, '+'));
    if (o.loss) s.push(resTxt(o.loss, '-'));
    if (o.hurt) s.push(`병사 -${Math.min(o.hurt, Math.max(0, garrison() - 2))}`);
    if (o.units) for (const k of UNIT_KEYS) if (o.units[k]) s.push(`${UNITS[k].name} +${o.units[k]}`);
    if (o.build) s.push(`수도 ${BUILDINGS[o.build[0]].name} ${o.build[1] > 0 ? '+' : ''}${o.build[1]}단계`);
    if (o.buff) for (const b of many(o.buff)) s.push(`${b[4]}일간 ${KEYN[b[2]]} ${pct(b[3])}`);
    if (o.rel) for (const [t, n] of many(o.rel)) s.push(`${t.name} 관계 ${n > 0 ? '+' : ''}${n}`);
    if (o.relAll) s.push(`이웃 모두와 관계 ${o.relAll > 0 ? '+' : ''}${o.relAll}`);
    if (o.officer) s.push(hasOff() ? '가신 후보가 찾아옴' : `창병 +${men(5)}`);
    if (o.age) s.push(o.age < 0 ? `영주 나이 ${o.age}살(회복)` : `영주 나이 +${o.age}살(과로)`);
    if (o.trait) s.push(`영주의 성정에 ${TRAITS[o.trait].name}`);
    if (o.heir) s.push(`후계자가 ${j(TRAITS[o.heir].name, '을')} 배움`);
    if (o.peace) s.push(`${j(o.peace.name, '과')} 화친`);
    if (o.war || o.foeWar) s.push(`${j((o.war || o.foeWar).name, '과')} 전쟁`);
    if (o.xp && hasXp()) s.push(`위세 ${o.xp > 0 ? '+' : ''}${o.xp}`);
    if (o.odds) s.push(`성공 ${Math.round(o.odds.p * 100)}%: ${describe(o.odds.win) || '무사'} / 실패: ${describe(o.odds.lose) || '얻는 것 없음'}`);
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
    if (def.choices.every(c => c.disabled)) def.choices.push(ch('지금은 어쩔 도리가 없다', { note: '물자가 모자람', say: '아쉽지만 다음을 기약하였습니다.' }));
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
    icon: '🗝️', title: '집사장의 첫 물음',
    text: `삼대째 가문을 섬긴 집사장 베르트가 열쇠 꾸러미를 내려놓습니다.\n\n"일꾼은 한정되어 있고 할 일은 끝이 없습니다. 망치부터 들릴까요, 창부터 들릴까요? 선대께서는 이 물음에 꼬박 사흘을 고민하셨지요."`,
    choices: [
      ch('망치를 먼저 들린다', { buff: ['망치 소리', '🔨', 'build.cost', -0.15, 20], say: '성안에 망치 소리가 울려 퍼집니다.' }),
      ch('창을 먼저 들린다', { buff: ['신병 모집', '🛡️', 'train.cost', -0.2, 20], say: '젊은이들이 병영 앞에 줄을 섰습니다.' }),
      ch('나도 함께 삽을 들겠다', { tr: 'diligent', buff: [['솔선수범', '⛏️', 'prod', 0.15, 25]], say: '영주가 삽을 들자 쉬던 이들도 일어섰습니다.' }),
      ch('"베르트, 자네가 알아서 하게"', { tr: 'lazy', gain: { wood: 3, stone: 3, food: 3 }, say: '베르트는 한숨을 쉬었지만, 일은 아주 훌륭하게 해냈습니다.' }),
    ] }));

  S('settlers', 4, () => G.day < 70, () => ({
    icon: '🛒', title: '수레 세 대의 가족',
    text: `낡은 수레 세 대가 ${cap().name} 앞에 멈췄습니다. 땅을 찾아 석 달을 걸어온 개척민들입니다.\n\n맨 앞의 할머니가 말합니다. "밭이든 숲이든 좋습니다. 우리는 그저, 아이들에게 고향이라 부를 곳을 주고 싶습니다."`,
    choices: [
      ch('강가의 빈 밭을 내준다', { cost: { food: 3 }, build: ['farm', 1], say: '첫 이랑에 할머니가 씨앗을 뿌렸습니다.', log: ['🛒', '세 대의 수레를 끌고 온 개척민들이 우리 땅에 뿌리를 내렸다.'] }),
      ch('숲 어귀에 살게 한다', { cost: { food: 3 }, build: ['lumber', 1], say: '숲 어귀에 새 굴뚝 연기가 피어오릅니다.' }),
      ch('겨울 양식까지 얹어 준다', { tr: 'generous', cost: { food: 5 }, build: ['farm', 1], units: { spear: men(3) }, xp: 8, say: '개척민의 두 아들이 은혜를 갚겠다며 창을 들었습니다.' }),
      ch('지금은 받을 형편이 못 된다', { gain: { wood: 2 }, note: '고맙다며 땔감을 두고 감', say: '수레는 말없이 다시 길을 떠났습니다.' }),
    ] }));

  S('first_tax', 4, () => G.day < 80, () => ({
    icon: '🌱', title: '빈 자루를 든 농부들',
    text: `농부들이 빈 자루를 들고 찾아왔습니다. 씨앗이 모자라 이번 세금을 미루어 달라는 청입니다.\n\n촌장 우르가 모자를 벗습니다. "올해만 봐주시면, 가을에는 자루를 채워 오겠습니다. 이 우르가 수염을 걸지요."`,
    choices: [
      ch('세금을 미루어 준다', { loss: { food: 2 }, buff: ['넉넉한 씨앗', '🌱', 'prod.food', 0.25, 25], say: '우르의 수염은 무사할 것 같습니다.' }),
      ch('정한 대로 거둔다', { gain: { food: 5 }, buff: ['모자란 씨앗', '🥀', 'prod.food', -0.1, 20], say: '자루는 찼지만 농부들의 어깨가 처졌습니다.' }),
      ch('씨앗을 이자 받고 빌려준다', { tr: 'greedy', gain: { food: 3 }, buff: ['이자 붙은 씨앗', '⚖️', 'prod.food', 0.15, 20], say: '우르가 중얼거립니다. "씨앗에도 새끼가 있는 줄은 몰랐네."' }),
    ] }));

  S('greeting', 4, d => G.day < 80 && house(d, near), d => {
    const t = house(d, near); if (!t) return null;
    const v = voice(t, {
      warlike: '"긴 인사는 질색이오. 싸울 상대인지 밥친구인지, 그것만 알려 주시오."',
      kind: '"빵은 오늘 아침 구운 것입니다. 식기 전에 닿았기를 바랍니다."',
      cunning: '"좋은 이웃은 서로의 비밀을 지켜 주는 법이지요. 그대의 비밀은 무엇입니까?"',
      paranoid: '"빵에 독은 없소. 못 믿겠거든 사절이 먼저 먹을 것이오."',
      greedy: '"빵은 거저 드리오. 다음 빵부터는 값을 상의합시다."',
      lazy: '"직접 가려 했으나 말이 피곤해 보여서 편지로 대신하오."',
    }, '"빵과 소금을 나눈 사이는 함부로 칼을 겨누지 않는다지요. 받아 주시겠습니까?"');
    return { portrait: t, title: '빵과 소금',
      text: `${t.name}의 사절이 빵과 소금을 들고 왔습니다. 이웃이 된 것을 기념하는 옛 풍습입니다. ${j(lord(t), '이')} 보낸 짧은 편지도 있습니다.\n\n${v}`,
      choices: [
        ch('답례로 곡식을 보낸다', { cost: { food: 2 }, rel: [t, 18], say: `${t.name}의 사절이 환한 얼굴로 돌아갔습니다.` }),
        ch('사절에게 병영을 구경시킨다', { rel: [t, -5], buff: ['얕보이지 않는 가문', '🛡️', 'def', 0.12, 30], say: '사절은 돌아가는 내내 창의 수를 세었습니다.' }),
        ch('빵을 나누어 먹고 노래를 부른다', { tr: 'kind', rel: [t, 26], say: '사절은 하루를 더 묵었고, 떠날 때는 후렴을 외웠습니다.' }),
        ch('빵을 사절에게 먼저 먹인다', { tr: 'paranoid', rel: [t, -2], xp: 8, buff: ['철저한 경계', '👁️', 'def', 0.15, 30], say: '빵은 멀쩡했습니다. 그래도 조심해서 나쁠 것은 없지요.' }),
      ] };
  });

  S('boar', 3, () => G.day < 120, () => ({
    icon: '🐗', title: '창고의 불청객',
    text: `집채만 한 멧돼지가 곡식 창고에 들어앉았습니다. 창고지기는 지붕 위에서 이틀째 내려오지 못하고 있습니다.\n\n"나리! 저놈이 순무를 다 먹고 이제 저를 봅니다!"`,
    choices: [
      ch('병사들을 보내 몰아낸다', { odds: { p: 0.65, win: { gain: { food: 4 }, say: '그날 저녁, 온 성에 고기 굽는 냄새가 가득했습니다.' }, lose: { loss: { food: 2 }, say: '멧돼지는 창고 벽에 새 문을 내고 떠났습니다.' } } }),
      ch('도토리 길을 깔아 숲으로 꾄다', { cost: { food: 1 }, buff: ['평온한 창고', '🌰', 'prod.food', 0.12, 15], say: '멧돼지는 도토리를 따라 점잖게 퇴장하였습니다.' }),
      ch('내가 직접 들어간다', { tr: 'brave', gain: { food: 5 }, xp: 10, say: '문이 열렸을 때, 영주는 멧돼지를 타고 있었습니다.', log: ['🐗', `${j(lord(P()), '이')} 창고에 든 멧돼지를 맨손으로 몰아냈다.`] }),
    ] }));

  // =====================================================
  //  2. 가볍고 우스운 일
  // =====================================================
  S('goat', 1.4, d => house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { icon: '🐐', title: '조약서를 먹은 염소',
      text: `${t.name}에서 온 우호 문서를 서기의 염소가 먹어 치웠습니다. 남은 것은 인장 반쪽과 만족스러운 트림뿐입니다.\n\n서기 필이 무릎을 꿇습니다. "염소는 죄가 없습니다. 잉크에서 버섯 향이 났습니다."`,
      choices: [
        ch('있는 그대로 사과한다', { odds: { p: 0.7, win: { rel: [t, 15], say: `${lord(t)}의 답장: "우리 염소도 작년에 유언장을 먹었소."` }, lose: { rel: [t, -8], say: '답장은 짧았습니다. "농담이라면 재미없소."' } } }),
        ch('기억을 더듬어 새로 쓴다', { cost: { wood: 1 }, rel: [t, 5], say: '새 문서는 원본보다 조금 더 다정해졌습니다.' }),
        ch('우리에게 유리하게 새로 쓴다', { tr: 'cunning', gain: { wood: 4, stone: 3 }, say: '아무도 눈치채지 못했습니다. 염소만이 진실을 압니다.' }),
      ] };
  });

  S('hen', 1.2, null, () => ({
    icon: '🥚', title: '투구 속의 암탉',
    text: `훈련대장 그림의 투구에 암탉이 알을 낳았습니다. 그림은 사흘째 맨머리로 병사들을 가르칩니다.\n\n"부화할 때까지 투구를 쓰지 않겠습니다. 생명을 지키는 것도 기사의 일입니다."`,
    choices: [
      ch('그림의 뜻을 존중한다', { buff: ['병아리 수호대', '🐣', 'def', 0.1, 25], cost: { food: 1 }, say: '병아리 여섯 마리가 태어났고, 병사들은 이름을 지어 주었습니다.' }),
      ch('새 투구를 맞추어 준다', { cost: { stone: 2 }, buff: ['새 투구의 위엄', '⛑️', 'atk', 0.1, 25], say: '암탉은 새 투구에도 관심을 보이고 있습니다.' }),
      ch('훈련은 하루 쉬기로 한다', { tr: 'lazy', gain: { food: 2 }, buff: ['달콤한 휴식', '💤', 'prod', 0.1, 15], say: '모두가 푹 쉬었습니다. 암탉이 가장 깊이 잤습니다.' }),
    ] }));

  S('kitchen_ghost', 1.2, null, () => ({
    icon: '👻', title: '부엌의 유령',
    text: `밤마다 부엌에서 달그락 소리가 나고 치즈가 사라집니다. 하인들은 옛 영주의 유령이라 믿습니다.\n\n요리장 마르타가 국자를 쥐고 말합니다. "유령이면 절하고, 도둑이면 때리겠습니다. 어느 쪽인지만 알려 주십시오."`,
    choices: [
      ch('밤새 숨어서 지켜본다', { gain: { food: 3 }, say: '범인은 서기 필이었습니다. 벌로 밤참 당번을 맡겼더니 솜씨가 좋습니다.' }),
      ch('유령에게 바칠 상을 차린다', { cost: { food: 1 }, relAll: 4, note: '소문이 이웃에 퍼짐', say: '"유령도 대접하는 성"이라는 소문이 이웃까지 퍼졌습니다.' }),
      ch('무서우니 문을 잠그고 잔다', { tr: 'craven', gain: { stone: 3 }, build: ['wall', 1], say: '새로 단 빗장과 벽은 유령보다 적군에게 더 쓸모가 있었습니다.' }),
    ] }));

  S('bard', 1.4, null, () => ({
    icon: '🎵', title: '박자를 놓친 시인',
    text: `떠돌이 시인 핀이 영주의 노래를 지어 왔습니다. 문제는 노래 속의 영주가 늘 말에서 떨어진다는 것입니다.\n\n"떨어져야 다시 일어나지요! 듣는 사람들은 넘어지는 영웅을 더 좋아합니다."`,
    choices: [
      ch('마음껏 부르게 한다', { cost: { food: 1.5 }, relAll: 6, say: '이웃 가문들까지 후렴을 따라 부릅니다. "일어나라, 또 일어나라."' }),
      ch('이기는 노래로 고치게 한다', { cost: { food: 1.5 }, buff: ['개선의 노래', '🎵', 'atk', 0.12, 25], say: '병사들이 행군하며 새 노래를 부릅니다.' }),
      ch('정복의 서사시를 주문한다', { tr: 'ambitious', cost: { food: 2 }, buff: ['왕의 서사시', '👑', 'atk', 0.15, 30], xp: 12, say: '노래의 마지막 절은 아직 비어 있습니다. 우리가 채울 자리입니다.' }),
    ] }));

  S('portrait', 1.1, null, () => ({
    icon: '🎨', title: '정직한 화가',
    text: `이름난 화가 루치가 영주의 초상을 완성했습니다. 천을 걷자 방 안이 조용해집니다. 코가 실제보다 조금, 아니 꽤 큽니다.\n\n"저는 본 대로 그립니다. 코에서 기품이 넘쳐흘렀습니다."`,
    choices: [
      ch('껄껄 웃고 대전에 건다', { cost: { wood: 1 }, relAll: 5, say: '찾아온 사절마다 그림 앞에서 웃고, 이야기가 부드러워집니다.' }),
      ch('이웃 영주의 초상이라 우긴다', { odds: { p: 0.5, win: { gain: { stone: 4 }, say: '그림은 비싼 값에 팔렸습니다. 산 사람은 매우 흡족해했습니다.' }, lose: { relAll: -4, say: '소문이 먼저 도착했습니다. 이웃들이 조금 언짢아합니다.' } } }),
      ch('두 점을 더 그려 팔게 한다', { tr: 'greedy', gain: { wood: 2, stone: 4 }, say: '세상에는 큰 코를 좋아하는 부자가 많았습니다.' }),
    ] }));

  S('pigeon', 1.6, d => others(calm).length >= 2 && house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { icon: '🕊️', title: '길 잃은 전서구',
      text: `비에 젖은 비둘기가 창가에 앉았습니다. 다리에는 ${t.name}의 인장이 찍힌 밀서가 묶여 있습니다.\n\n서기 필이 속삭입니다. "봉인은 촛불에 살짝 데우면 감쪽같습니다. 물론 제가 해 봤다는 뜻은 아닙니다."`,
      choices: [
        ch('뜯지 않고 돌려보낸다', { rel: [t, 14], say: `${lord(t)}의 짧은 답신: "그대의 품격을 기억하겠소."` }),
        ch('몰래 읽고 돌려보낸다', { odds: { p: 0.6, win: { gain: { wood: 3, stone: 3, food: 3 }, say: '밀서에는 버려진 창고의 위치가 적혀 있었습니다.' }, lose: { rel: [t, -18], say: '봉인에 촛농이 묻었습니다. 상대는 모든 것을 알아챘습니다.' } } }),
        ch('내용을 고쳐 보낸다', { tr: 'cunning', buff: ['뒤섞인 밀서', '🕊️', 'def', 0.18, 35], rel: [t, 6], say: `${t.name}의 정찰대가 한동안 엉뚱한 언덕을 지킬 것입니다.` }),
        ch('비둘기를 돌보아 준다', { tr: 'kind', cost: { food: 1 }, rel: [t, 20], say: '비둘기는 배불리 먹고 떠났다가, 이레 뒤 감사 편지를 달고 돌아왔습니다.' }),
      ] };
  });

  S('soup', 1.1, null, () => ({
    icon: '🍲', title: '세기의 수프 대결',
    text: `요리장 마르타와 병영의 취사병 오토가 서로 제 수프가 으뜸이라며 국자를 겨누고 있습니다. 온 성이 두 편으로 갈렸습니다.\n\n마르타가 묻습니다. "영주님, 간이 맞습니까, 아니면 오토의 수프가 맞습니까?"`,
    choices: [
      ch('마르타의 손을 들어 준다', { buff: ['든든한 부엌', '🍲', 'prod.food', 0.15, 20], say: '오토는 조용히 비법을 물으러 갔습니다.' }),
      ch('오토의 손을 들어 준다', { buff: ['뜨끈한 병영', '🥄', 'train.cost', -0.12, 20], say: '병영의 사기가 하늘을 찌릅니다. 한동안 우리 식사는 싱거울 것입니다.' }),
      ch('두 수프를 섞는다', { odds: { p: 0.4, win: { gain: { food: 5 }, xp: 6, say: '기적의 맛이었습니다. 이웃 마을에서도 그릇을 들고 옵니다.' }, lose: { loss: { food: 1 }, say: '두 사람은 처음으로 의견이 같아졌습니다. "이건 아닙니다."' } } }),
      ch('두 그릇을 끝까지 비운다', { tr: 'generous', cost: { food: 1 }, buff: ['화목한 성', '❤️', 'prod', 0.12, 20], say: '영주의 배는 터질 듯하고, 온 성이 웃었습니다.' }),
    ] }));

  S('cat', 1, null, () => ({
    icon: '🐈', title: '회색 고양이의 출근',
    text: `언제부턴가 회색 고양이 한 마리가 매일 아침 곡식 창고로 출근합니다. 창고지기의 장부에는 이렇게 적혀 있습니다.\n\n"쥐 열한 마리. 급여 생선 한 토막. 성실함."`,
    choices: [
      ch('정식으로 벼슬을 내린다', { cost: { food: 1 }, buff: ['창고 경비 대장', '🐈', 'prod.food', 0.15, 30], say: '고양이는 임명장 위에서 낮잠을 잤습니다.' }),
      ch('아이들에게 이름을 맡긴다', { relAll: 3, xp: 5, say: '고양이의 이름은 열네 개가 되었고, 어느 것에도 대답하지 않습니다.' }),
      ch('나도 창고에서 함께 잔다', { tr: 'lazy', age: -1, buff: ['고양이의 가르침', '💤', 'prod', 0.08, 20], say: '햇볕 드는 곡식 더미는 성에서 가장 좋은 침대였습니다.' }),
    ] }));

  // =====================================================
  //  3. 철마다 오는 일
  // =====================================================
  S('flood', 3, d => season() === 0 && myVillage(d), d => {
    const v = myVillage(d); if (!v) return null;
    return { icon: '🌊', title: '눈 녹은 물',
      text: `겨우내 쌓인 눈이 한꺼번에 녹아 ${v.name}의 강둑이 위태롭습니다. 물소리에 밤잠을 이루지 못한 주민들이 횃불을 들고 모였습니다.\n\n"돌을 쌓든 짐을 싸든, 오늘 밤 안에 정해야 합니다."`,
      choices: [
        ch('석재를 부어 둑을 쌓는다', { cost: { stone: 3 }, buff: ['튼튼한 강둑', '🌊', 'prod.food', 0.18, 30], say: '물은 둑 앞에서 멈추었고, 밭에는 기름진 흙만 남았습니다.' }),
        ch('사람부터 피신시킨다', { loss: { food: 3 }, xp: 5, say: '밭은 잠겼지만 이름이 불린 사람은 모두 대답했습니다.' }),
        ch('밤새 함께 자루를 나른다', { tr: 'diligent', buff: ['진흙투성이 영주', '💪', 'prod', 0.15, 25], say: '새벽에 해가 떴을 때, 영주와 농부를 구별할 수 없었습니다.' }),
      ] };
  });

  S('sowing', 2.5, () => season() === 0, () => ({
    icon: '🌼', title: '첫 이랑의 풍습',
    text: `봄의 첫 이랑은 영주가 직접 갈아야 한다는 옛 풍습이 있습니다. 소는 준비되었고, 마을 사람들은 벌써 구경하러 모였습니다.\n\n촌장 우르가 귀띔합니다. "똑바로 가실 거라 믿는 사람은 저 하나뿐입니다."`,
    choices: [
      ch('풍습대로 쟁기를 잡는다', { cost: { food: 1 }, buff: ['영주의 이랑', '🌼', 'prod.food', 0.2, 25], say: '이랑은 뱀처럼 구불구불했지만, 웃음 속에 싹이 텄습니다.' }),
      ch('축제에 곡식을 푼다', { cost: { food: 3 }, relAll: 6, xp: 5, say: '이웃 마을 사람들까지 춤추러 왔습니다.' }),
      ch('소에게 맡기고 구경한다', { tr: 'lazy', buff: ['소의 이랑', '🐂', 'prod.food', 0.22, 25], say: '소는 자로 그은 듯 똑바로 갔습니다. 우르의 믿음은 소가 지켜 주었습니다.' }),
    ] }));

  S('drought', 3, () => season() === 1, () => ({
    icon: '☀️', title: '마른 하늘',
    text: `스무 날째 비가 오지 않습니다. 우물가의 줄은 아침마다 길어지고, 잎사귀는 종이처럼 바스락거립니다.\n\n"나리, 하늘은 어쩔 수 없어도 물길은 어찌해 볼 수 있지 않겠습니까?"`,
    choices: [
      ch('수로를 파서 물을 끌어온다', { cost: { stone: 2, wood: 2 }, build: ['farm', 1], say: '첫 물줄기가 흘러오자 아이들이 먼저 뛰어들었습니다.' }),
      ch('창고를 열어 버틴다', { cost: { food: 3 }, buff: ['나누어 버틴 여름', '☀️', 'prod', 0.1, 20], say: '비는 결국 왔고, 사람들은 그동안의 빵을 기억합니다.' }),
      ch('비를 기다린다', { odds: { p: 0.45, win: { gain: { food: 4 }, say: '이튿날 새벽, 지붕을 두드리는 소리에 모두가 깨었습니다.' }, lose: { buff: ['시든 밭', '🥀', 'prod.food', -0.2, 20], say: '구름은 이웃 땅 위에서만 머물다 갔습니다.' } } }),
    ] }));

  S('summer_night', 2.2, d => season() === 1 && house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { icon: '🎆', title: '한여름 밤의 등불',
      text: `한여름 밤, 강에 등불을 띄우는 날입니다. 올해는 ${t.name}의 영주 ${lord(t)}도 조용히 강가에 와 있습니다. 호위도 없이, 작은 등불 하나만 들고서.\n\n"오늘 밤은 영주가 아니라 이웃으로 왔소. 물 위에서는 어느 집 등불인지 알 수 없더군요."`,
      choices: [
        ch('나란히 등불을 띄운다', { cost: { wood: 1 }, rel: [t, 20], say: '두 등불은 물굽이를 돌 때까지 나란히 떠내려갔습니다.', log: ['🎆', `한여름 밤, 두 가문의 영주가 강가에서 나란히 등불을 띄웠다. 상대는 ${ida(lord(t), true)}.`, 'diplo'] }),
        ch('등불 장터를 열어 손님을 모은다', { cost: { wood: 2 }, gain: { food: 4, stone: 2 }, say: '강가의 노점들은 동이 틀 때까지 붐볐습니다.' }),
        ch('배 뒤편의 호위를 찾아낸다', { tr: 'paranoid', rel: [t, 6], xp: 10, say: `갈대숲에 숨은 기사가 여섯이었습니다. ${j(lord(t), '이')} 웃음을 터뜨렸습니다. "역시 그대요."` }),
      ] };
  });

  S('harvest_moon', 3, () => season() === 2, () => ({
    icon: '🌕', title: '넘치는 창고',
    text: `올가을은 창고 문이 닫히지 않을 만큼 풍성합니다. 집사장 베르트가 처음으로 웃는 얼굴을 보였습니다.\n\n"이런 해는 십 년에 한 번입니다. 쌓아 둘지, 팔지, 나눌지 정하시지요. 저는 쌓는 쪽이 좋습니다만."`,
    choices: [
      ch('차곡차곡 쌓아 둔다', { gain: { food: 7 }, say: '베르트는 자루를 세 번 세고 네 번째로 세러 갔습니다.' }),
      ch('대상에게 판다', { gain: { wood: 4, stone: 4 }, say: '곡식 수레가 나가고 돌과 나무가 들어왔습니다.' }),
      ch('이웃 마을까지 나누어 준다', { gain: { food: 2 }, relAll: 9, say: '빈 자루마다 이웃들의 편지가 담겨 돌아왔습니다.' }),
      ch('값이 오를 때까지 쥐고 있는다', { tr: 'greedy', gain: { food: 4, wood: 4, stone: 4 }, relAll: -4, say: '값은 금세 올라, 곡식 한 자루가 돌 한 수레가 되었습니다.' }),
    ] }));

  S('hunt', 2.4, d => season() === 2 && house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { portrait: t, title: '가을 사냥 대회',
      text: `${t.name}의 영주 ${j(lord(t), '이')} 가을 사냥 대회에 우리를 초대했습니다.\n\n${voice(t, { craven: '"너무 큰 짐승은 피합시다. 토끼 정도가 품위 있고 좋지 않소?"', warlike: '"가장 큰 뿔을 가져오는 쪽이 이기는 것이오. 봐주는 것은 없소!"', greedy: '"잡은 것은 각자 가져가되, 뿔은 내 것이오."' }, '"사냥개가 몸이 달았소. 그대의 솜씨도 보고 싶구려."')}`,
      choices: [
        ch('적당히 져 준다', { rel: [t, 16], say: `${j(lord(t), '은')} 하루 종일 기분이 좋았습니다.` }),
        ch('실력대로 겨룬다', { odds: { p: 0.5, win: { gain: { food: 4 }, xp: 10, rel: [t, 4], say: '가장 큰 뿔은 우리 몫이었습니다.' }, lose: { rel: [t, 8], say: '빈손이었지만 이야깃거리는 잔뜩 얻었습니다.' } } }),
        ch('맨 앞에서 말을 달린다', { tr: 'brave', gain: { food: 4 }, rel: [t, 10], xp: 12, say: '놀란 사슴보다 놀란 사냥꾼이 더 많았습니다.' }),
        ch('사냥터 지형을 눈에 담는다', { tr: 'cunning', rel: [t, 6], buff: ['외워 둔 샛길', '🗺️', 'speed', 0.2, 40], say: '화살은 한 발도 쏘지 않았지만, 샛길은 모두 외웠습니다.' }),
      ] };
  });

  S('wolves', 3, () => season() === 3, () => ({
    icon: '🐺', title: '눈 위의 발자국',
    text: `눈이 깊어지자 늑대들이 마을 가까이 내려왔습니다. 목동 소년이 피리를 꼭 쥐고 말합니다.\n\n"큰 놈이 한 마리 있어요. 그런데 이상해요. 양은 안 물고, 저만 가만히 봐요."`,
    choices: [
      ch('병사들과 횃불 순찰을 돈다', { men: -men(2), buff: ['횃불 순찰', '🔥', 'prod', 0.12, 20], say: '병사 몇은 아예 마을에 남아 파수꾼이 되었습니다.' }),
      ch('숲 가에 먹이를 놓아둔다', { cost: { food: 2 }, odds: { p: 0.7, win: { buff: ['늑대의 친구', '🐺', 'def', 0.15, 40], say: '늑대들은 숲으로 돌아갔고, 밤마다 낯선 자가 오면 먼저 울어 줍니다.' }, lose: { loss: { food: 1.5 }, say: '늑대들은 더 달라는 눈빛으로 다시 찾아왔습니다.' } } }),
      ch('소년과 함께 큰 늑대를 만나러 간다', { tr: 'brave', units: { cav: men(3) }, xp: 10, say: '늑대는 눈 속에 갇힌 말 떼에게 우리를 데려갔습니다.', log: ['🐺', '눈 덮인 숲에서 큰 늑대가 우리를 길 잃은 말 떼에게 이끌었다.'] }),
    ] }));

  S('winter_door', 5, () => season() === 3, () => ({
    icon: '❄️', title: '눈보라 속의 문 두드림',
    text: `눈보라 치는 밤, 성문을 두드리는 소리가 났습니다. 얼어붙은 행렬 끝에서 한 아이가 동생을 업고 서 있습니다.\n\n"저는 서서 자도 돼요. 동생만 불 옆에 있게 해 주세요."`,
    choices: [
      ch('모두 들이고 불을 지핀다', { cost: { food: 3, wood: 1 }, later: [[25, 40], 'winter_door_2', {}], xp: 6, note: '이 겨울을 기억할 사람들이 생김', say: '그날 밤 대전의 불은 새벽까지 꺼지지 않았습니다.', log: ['❄️', '눈보라 치던 밤, 우리는 성문을 열어 떠돌던 이들을 모두 들였다.'] }),
      ch('아이들과 노인만 들인다', { cost: { food: 1.5 }, buff: ['무거운 마음', '🕯️', 'prod', -0.05, 10], units: { spear: men(2) }, say: '아이의 아버지는 고개 숙여 인사하고 성벽의 파수를 맡았습니다.' }),
      ch('내 방을 내어 준다', { tr: 'kind', cost: { food: 2 }, later: [[25, 40], 'winter_door_2', {}], buff: ['따뜻한 성', '❤️', 'prod', 0.12, 25], say: '동생은 영주의 침대에서, 영주는 의자에서 잠들었습니다.' }),
      ch('마을 여관으로 안내한다', { note: '치르는 것도 남는 것도 없음', say: '행렬은 다시 눈 속으로 걸어갔습니다. 발자국은 금세 지워졌습니다.' }),
    ] }));
  K('winter_door_2', null, () => ({
    icon: '🧣', title: '돌아온 목도리',
    text: `그 겨울 성문을 두드렸던 아이가 다시 찾아왔습니다. 이제 볼이 통통해진 동생이 제 발로 걸어옵니다.\n\n"어머니가 짜셨어요. 영주님 목이 추워 보이셨대요." 목도리 뒤로, 함께 겨울을 난 어른들이 연장을 들고 서 있습니다.`,
    choices: [
      ch('일손을 고맙게 받는다', { build: ['lumber', 1], buff: ['돌아온 겨울', '🧣', 'prod', 0.15, 25], say: '목도리는 조금 짧았지만, 아주 따뜻했습니다.', log: ['🧣', '눈보라 속에서 들인 이들이 연장을 들고 돌아와 은혜를 갚았다.'] }),
      ch('원하는 이에게 창을 쥐여 준다', { units: { spear: men(6), archer: men(2) }, say: '"이 성에는 갚을 것이 있습니다." 그들은 그렇게만 말했습니다.' }),
    ] }));

  // =====================================================
  //  4. 전쟁 중에
  // =====================================================
  const foe = t => atWar(t.id, pid());
  S('deserters', 4, d => house(d, foe), d => {
    const t = house(d, foe); if (!t) return null;
    const n = men(6);
    return { icon: '🏳️', title: '깃발을 버린 자들',
      text: `새벽안개 속에서 ${t.name}의 병사들이 창을 거꾸로 들고 다가왔습니다. 고향에 돌아가고 싶지만 돌아갈 길이 없다고 합니다.\n\n맨 앞의 병사가 말합니다. "저희 영주님은 저희 이름을 모르십니다. 이곳은 다르다고 들었습니다."`,
      choices: [
        ch('이름을 묻고 받아들인다', { cost: { food: 2 }, odds: { p: 0.75, win: { units: { spear: n, archer: Math.ceil(n / 3) }, say: '모두의 이름이 병적에 또박또박 적혔습니다.' }, lose: { loss: { wood: 2, food: 1 }, say: '이튿날 아침, 침상과 함께 창고의 물자도 비어 있었습니다.' } } }),
        ch('노잣돈을 주어 고향에 보낸다', { cost: { food: 1 }, score: [t, 2], rel: [t, 5], note: '화친이 가까워짐', say: '소문을 들은 적진에서 밤마다 모닥불이 줄어듭니다.' }),
        ch('하나씩 불러 속을 떠본다', { tr: 'paranoid', units: { spear: n }, buff: ['캐낸 진영 배치', '👁️', 'atk', 0.12, 20], say: '거짓말쟁이 둘을 돌려보내고, 나머지에게서는 진영의 배치를 들었습니다.' }),
      ] };
  });

  S('soldier_letter', 3.5, () => warring(), () => ({
    icon: '✉️', title: '부치지 못한 편지',
    text: `병영 침상 밑에서 편지 한 통이 나왔습니다. 글을 갓 배운 듯 삐뚤빼뚤합니다.\n\n"어머니, 저는 잘 먹고 잘 잡니다. 사실은 조금 무섭습니다. 그래도 옆 사람도 무섭다고 해서 괜찮습니다. 봄에 가겠습니다."`,
    choices: [
      ch('편지를 어머니께 전하게 한다', { cost: { food: 1 }, buff: ['고향에서 온 답장', '✉️', 'def', 0.15, 30], say: '답장에는 말린 사과가 들어 있었습니다. 온 막사가 나누어 먹었습니다.' }),
      ch('그 병사에게 휴가를 준다', { men: -1, xp: 8, buff: ['돌아올 이유', '🏡', 'atk', 0.12, 25], say: '그는 뛰다시피 떠났습니다. 남은 병사들의 눈빛이 달라졌습니다.', log: ['✉️', '전쟁이 한창인 때, 어느 병사가 봄이 오기 전에 어머니 곁으로 돌아갔다.'] }),
      ch('나도 무섭다고 털어놓는다', { tr: 'craven', buff: ['함께 떠는 용기', '🤝', 'def', 0.22, 30], say: '병사들은 웃었고, 그날부터 아무도 혼자 떨지 않았습니다.' }),
    ] }));

  S('duel', 3.5, d => house(d, foe), d => {
    const t = house(d, foe); if (!t) return null;
    return { portrait: t, title: '일대일 결투 신청',
      text: `${t.name}의 기사가 홀로 말을 타고 와 성문 앞에 장갑을 던졌습니다. 영주 ${j(lord(t), '이')} 보낸 자입니다.\n\n"병사들의 목숨을 아끼자는 것이오. 한 사람 대 한 사람, 해가 지기 전에!"`,
      choices: [
        ch('훈련대장 그림을 내보낸다', { odds: { p: 0.55, win: { score: [t, 3], buff: ['결투의 승리', '🏆', 'atk', 0.15, 25], xp: 12, say: '그림이 이겼습니다. 투구 속 암탉이 행운을 주었다고 합니다.' }, lose: { buff: ['꺾인 사기', '🥀', 'atk', -0.1, 15], say: '그림은 어깨를 다쳤지만, 웃으며 돌아왔습니다.' } } }),
        ch('성벽 위에서 거절한다', { buff: ['굳게 닫힌 문', '🏰', 'def', 0.1, 20], say: '기사는 장갑을 도로 주워 갔습니다. 조금 쑥스러워 보였습니다.' }),
        ch('내가 직접 나간다', { tr: 'warlike', odds: { p: 0.75, win: { score: [t, 4], buff: ['영주의 결투', '⚔️', 'atk', 0.22, 30], xp: 20, say: '세 합 만에 상대의 창이 부러졌습니다. 온 성벽이 떠나갈 듯했습니다.', log: ['⚔️', `우리 영주가 ${t.name}의 기사와 일대일로 겨루어 이겼다.`, 'war'] }, lose: { age: 2, say: '무승부였습니다. 다만 허리가 전 같지 않습니다.' } } }),
      ] };
  });

  S('prisoners', 3.5, d => house(d, foe), d => {
    const t = house(d, foe); if (!t) return null;
    return { icon: '⛓️', title: '붙잡힌 젊은 기사',
      text: `정찰대가 ${t.name}의 젊은 기사 유안을 붙잡아 왔습니다. 갑옷은 형에게 물려받은 듯 헐렁합니다.\n\n"몸값을 받으시려거든 서두르십시오. 저희 집은 가난해서, 어머니가 소를 파시기 전에 끝내고 싶습니다."`,
      choices: [
        ch('아무 조건 없이 풀어 준다', { rel: [t, 12], xp: 5, later: [[25, 40], 'prisoner_2', { t: t.id }], note: '그가 은혜를 기억할지도 모름', say: '유안은 몇 번이나 뒤를 돌아보며 떠났습니다.' }),
        ch('몸값을 받는다', { gain: { food: 4, wood: 2 }, rel: [t, -4], say: '몸값은 제때 왔습니다. 소 울음소리가 함께 들린 것만 같습니다.' }),
        ch('말과 새 갑옷까지 들려 보낸다', { tr: 'generous', cost: { stone: 1.5 }, rel: [t, 20], score: [t, 2], later: [[20, 30], 'prisoner_2', { t: t.id }], say: '적진에서 우리 영주의 이름을 나쁘게 말하는 이가 줄었습니다.' }),
      ] };
  });
  K('prisoner_2', d => house(d), d => {
    const t = house(d); if (!t) return null;
    const w = atWar(t.id, pid());
    return { icon: '🛡️', title: '유안의 귀환',
      text: `풀어 주었던 젊은 기사 유안이 스스로 성문 앞에 나타났습니다. 이번에는 갑옷이 몸에 꼭 맞습니다.\n\n"빚을 갚으러 왔습니다. ${w ? '저희 영주님께 화친을 말씀드릴 수도 있고, 이 창을 여기 바칠 수도 있습니다.' : '두 집안의 다리가 될 수도 있고, 이 창을 여기 바칠 수도 있습니다.'} 정해 주십시오."`,
      choices: [
        w ? ch('화친의 말을 전해 달라', { odds: { p: 0.65, win: { peace: t, xp: 10, say: '한 사람의 은혜가 두 가문의 칼을 거두게 하였습니다.' }, lose: { rel: [t, 10], score: [t, 1], say: '그의 영주는 고개를 저었지만, 오래 생각에 잠겼다고 합니다.' } } })
          : ch('두 집안의 다리가 되어 달라', { rel: [t, 22], say: '유안은 두 가문을 오가며 웃음과 편지를 날랐습니다.' }),
        ch('벗들을 데려와 함께 싸우자고 한다', { officer: true, rel: [t, -8], say: '유안이 창을 바닥에 내려놓았습니다. 그의 뒤에서 말발굽 소리가 들려옵니다.' }),
      ] };
  });

  S('spy', 3, d => house(d, foe), d => {
    const t = house(d, foe); if (!t) return null;
    return { icon: '🕯️', title: '빵집의 첩자',
      text: `성안 빵집의 새 견습생이 ${t.name}의 첩자로 밝혀졌습니다. 빵집 주인은 울먹입니다.\n\n"첩자인 건 알겠는데요, 나리, 이 녀석 꿀빵이 기가 막힙니다."`,
      choices: [
        ch('거짓 소식을 흘려 이용한다', { odds: { p: 0.6, win: { buff: ['엉뚱한 곳을 지키는 적', '🎭', 'atk', 0.18, 25], say: '적군은 텅 빈 골짜기에서 사흘을 기다렸습니다.' }, lose: { loss: { food: 2 }, buff: ['새어 나간 비밀', '🕳️', 'def', -0.08, 15], say: '그는 우리보다 한 수 위였습니다. 빵 반죽도 함께 사라졌습니다.' } } }),
        ch('정중히 국경까지 배웅한다', { rel: [t, 8], score: [t, 1], buff: ['단속된 성문', '🗝️', 'def', 0.1, 20], say: '그는 떠나며 꿀빵 만드는 법을 적어 두고 갔습니다.' }),
        ch('두 배를 주고 우리 첩자로 삼는다', { tr: 'cunning', cost: { food: 2 }, buff: [['두 얼굴의 제빵사', '🥐', 'atk', 0.15, 30], ['두 얼굴의 제빵사', '🥐', 'def', 0.1, 30]], say: '빵 바구니 밑에는 날마다 새 소식이 깔려 있습니다.' }),
      ] };
  });

  S('ploughs', 3, () => warring(), () => ({
    icon: '⚒️', title: '쟁기를 녹일 것인가',
    text: `대장장이 브로나가 달군 쇠를 내려놓습니다. 창날을 더 만들려면 농부들의 쟁기를 녹여야 한다고 합니다.\n\n"저는 쇠로 무엇이든 만들 수 있습니다. 하지만 창으로 밭을 갈 수는 없더군요. 말씀만 하십시오."`,
    choices: [
      ch('쟁기를 녹여 창을 만든다', { units: { spear: men(7) }, buff: ['쟁기 없는 밭', '🥀', 'prod.food', -0.15, 25], say: '대장간의 불이 밤새 붉었습니다.' }),
      ch('쟁기는 그대로 둔다', { buff: ['지켜 낸 밭', '🌾', 'prod.food', 0.12, 25], say: '브로나가 씩 웃었습니다. "사실 그 말씀을 기다렸습니다."' }),
      ch('성문의 장식 쇠를 뜯어 쓴다', { tr: 'warlike', cost: { stone: 2 }, units: { spear: men(6), cav: men(2) }, xp: 5, say: '볼품은 없어졌지만, 우리 성은 원래 멋으로 버틴 적이 없습니다.' }),
    ] }));

  S('truce_night', 3.5, d => season() === 3 && house(d, foe), d => {
    const t = house(d, foe); if (!t) return null;
    return { icon: '🌨️', title: '강 건너의 노래',
      text: `긴 겨울밤, 강 건너 ${t.name}의 진영에서 노랫소리가 들려옵니다. 우리 병사들도 아는 자장가입니다. 어느새 양쪽이 함께 부르고 있습니다.\n\n훈련대장 그림이 조용히 묻습니다. "말릴까요, 아니면 저도 불러도 되겠습니까?"`,
      choices: [
        ch('수프 솥을 들고 강을 건넌다', { cost: { food: 2 }, odds: { p: 0.5, win: { peace: t, xp: 10, say: '아침이 되었을 때, 아무도 창을 찾지 않았습니다.', log: ['🌨️', `겨울밤의 자장가가 우리와 ${t.name} 사이의 전쟁을 멈추게 하였다.`, 'diplo'] }, lose: { rel: [t, 12], score: [t, 1], say: '하룻밤의 평화였습니다. 그래도 그 하룻밤을 모두가 기억합니다.' } } }),
        ch('노래가 끝나기를 기다려 준다', { rel: [t, 6], buff: ['겨울밤의 노래', '🎵', 'def', 0.12, 25], say: '노래는 자정까지 이어졌습니다.' }),
        ch('모두 노래하는 틈에 진영을 옮긴다', { tr: 'cunning', rel: [t, -10], buff: ['소리 없는 행군', '🌙', 'atk', 0.2, 20], say: '적이 마지막 절을 부를 때, 우리는 이미 언덕 위에 있었습니다.' }),
        ch('화친을 청하는 노래로 답한다', { tr: 'peaceful', odds: { p: 0.8, win: { peace: t, xp: 12, say: '긴 침묵 끝에, 강 건너에서 같은 노래가 돌아왔습니다.' }, lose: { rel: [t, 15], say: '대답은 없었지만 적진의 북소리도 멎었습니다.' } } }),
      ] };
  });

  // =====================================================
  //  5. 왕도와 왕관
  // =====================================================
  S('throne_room', 7, throneOurs, () => ({
    icon: '👑', title: '빈 왕좌 앞에서',
    text: `백 년 동안 아무도 앉지 않은 왕좌에 먼지가 눈처럼 쌓여 있습니다. 팔걸이에는 마지막 왕이 새긴 작은 글씨가 있습니다.\n\n"앉기는 쉬웠고, 일어서기는 어려웠다."`,
    choices: [
      ch('앉지 않고 글씨만 닦아 둔다', { relAll: 8, xp: 10, say: '영주가 왕좌를 비워 두었다는 소식에 이웃들의 말투가 누그러졌습니다.' }),
      ch('자리에 앉아 본다', { buff: ['왕좌의 무게', '👑', 'def', 0.2, 30], relAll: -5, say: '의자는 차갑고 딱딱했습니다. 하지만 병사들의 허리가 꼿꼿해졌습니다.' }),
      ch('글씨 밑에 내 이름을 새긴다', { tr: 'ambitious', cost: { stone: 2 }, buff: [['새겨진 이름', '👑', 'def', 0.18, 35], ['새겨진 이름', '👑', 'atk', 0.12, 35]], xp: 15, say: '정 소리가 텅 빈 대전에 오래 울렸습니다.', log: ['👑', `${lord(P())}, 옛 왕좌의 팔걸이에 제 이름을 새겼다.`] }),
    ] }));

  S('pilgrims', 6, throneOurs, () => ({
    icon: '🕯️', title: '왕도로 오는 사람들',
    text: `왕도에 불이 켜졌다는 소문에 사람들이 모여듭니다. 백 살이 되었다는 노파가 성벽을 쓰다듬습니다.\n\n"내 할머니가 이 문에서 사과를 파셨지. 문이 열리는 걸 보는 게 평생소원이라 하셨는데, 내가 대신 보는구려."`,
    choices: [
      ch('빵과 잠자리를 마련한다', { cost: { food: 4 }, relAll: 6, buff: ['돌아온 백성들', '🏘️', 'prod', 0.18, 25], say: '왕도의 골목에 백 년 만에 빨래가 널렸습니다.' }),
      ch('성벽 쌓는 일을 맡긴다', { cost: { food: 2 }, act: () => { const v = G.villages[G.throne]; if (v.owner === pid()) v.b.wall = Math.min(MAX_LEVEL, v.b.wall + 1); }, note: '왕도 성벽 +1단계', say: '저마다 돌 하나씩을 얹고, 그 돌에 이름을 적었습니다.' }),
      ch('노파의 사과 가게를 다시 열어 준다', { tr: 'kind', cost: { food: 2 }, relAll: 10, xp: 12, say: '첫 사과는 영주의 몫이었습니다. 아주 시고, 아주 좋은 맛이었습니다.', log: ['🍎', '백 년 만에 옛 왕도의 성문 앞에 사과 가게가 다시 열렸다.'] }),
    ] }));

  S('crownsmith', 5, () => throneOurs() && mySize() >= 5, () => ({
    icon: '💎', title: '왕관을 만드는 사람',
    text: `세공사 이사벨이 빈 상자를 들고 찾아왔습니다. 대대로 왕관을 만들던 집안이지만, 정작 그녀는 왕관을 만들어 본 적이 없다고 합니다.\n\n"무엇으로 만들까요? 금은 눈부시고, 쇠는 튼튼하고, 떡갈나무 가지는 가볍습니다."`,
    choices: [
      ch('쇠로 만들게 한다', { cost: { stone: 3 }, buff: ['쇠의 왕관', '⚔️', 'def', 0.22, 30], say: '이사벨이 고개를 끄덕입니다. "지킬 줄 아는 분이시군요."' }),
      ch('떡갈나무 가지로 만들게 한다', { cost: { wood: 2 }, relAll: 9, say: '가벼운 왕관이라는 소문에, 이웃들의 두려움도 가벼워졌습니다.' }),
      ch('눈부신 금으로 만들게 한다', { tr: 'greedy', cost: { stone: 4 }, buff: ['황금 왕관', '💰', 'prod', 0.22, 30], relAll: -3, say: '왕관을 구경하러 온 상인들로 장터가 들썩입니다.' }),
    ] }));

  S('old_gatekeeper', 4, () => G.day >= 80 && G.day < G.throneDay + 60 && !throneOurs(), () => ({
    icon: '🏛️', title: '마지막 문지기의 후손',
    text: `허리 굽은 사내가 녹슨 열쇠를 내밉니다. 옛 왕도의 마지막 문지기가 증조부였다고 합니다.\n\n"다들 이 열쇠가 쓸모없다 합니다. 자물쇠가 먼저 삭았으니까요. 그래도 저는 어느 돌이 헐거운지는 압니다."`,
    choices: [
      ch('그의 이야기를 끝까지 듣는다', { cost: { food: 1.5 }, buff: ['헐거운 돌의 비밀', '🗝️', 'atk', 0.18, 40], say: '이야기는 새벽까지 이어졌고, 지도 한 장이 완성되었습니다.' }),
      ch('열쇠를 비싸게 사 준다', { cost: { food: 2 }, xp: 12, buff: ['왕도의 열쇠', '🗝️', 'speed', 0.15, 40], say: '사내는 열쇠를 건네고 한참 동안 손을 놓지 못했습니다.' }),
      ch('조용히 돌려보낸다', { gain: { stone: 1 }, note: '문양이 든 돌을 남기고 감', say: '사내는 오래된 돌 하나를 문 앞에 두고 갔습니다.' }),
    ] }));

  // =====================================================
  //  6. 약할 때와 강할 때
  // =====================================================
  S('veterans', 5, () => weak() && G.day > 40, () => ({
    icon: '🎖️', title: '백발의 지원병',
    text: `가문이 어렵다는 소문에 은퇴한 노병들이 모였습니다. 이가 빠지고 무릎은 삐걱대지만 창 끝은 반짝입니다.\n\n"스무 해 전에 맡겨 둔 자리를 찾으러 왔소. 설마 벌써 남에게 준 건 아니겠지요?"`,
    choices: [
      ch('옛 자리로 모신다', { cost: { food: 2 }, units: { spear: men(8) }, say: '병영에서 옛 군가가 흘러나옵니다. 음정은 엉망이고 목소리는 우렁찹니다.', log: ['🎖️', '가문이 위태롭던 때, 백발의 노병들이 스스로 창을 들고 돌아왔다.'] }),
      ch('신병을 가르치게 한다', { cost: { food: 1 }, buff: [['노병의 가르침', '🎖️', 'train.cost', -0.25, 25], ['노병의 가르침', '🎖️', 'def', 0.1, 25]], say: '젊은 병사들은 노병이 낮잠 자는 동안에도 한 번을 이기지 못했습니다.' }),
      ch('한 사람 한 사람 이름을 부른다', { tr: 'loyal', units: { spear: men(10) }, xp: 10, say: '영주가 모두의 이름을 기억하자, 가장 무뚝뚝한 노병이 돌아서서 눈을 훔쳤습니다.' }),
    ] }));

  S('kind_neighbor', 5, d => weak() && G.day > 40 && house(d, t => calm(t) && rel(t) > 0), d => {
    const t = house(d, t => calm(t) && rel(t) > 0); if (!t) return null;
    return { portrait: t, title: '어려울 때 온 편지',
      text: `우리 사정을 들은 ${t.name}의 영주 ${j(lord(t), '이')} 수레를 보냈습니다.\n\n${voice(t, { greedy: '"공짜는 아니오. 아니, 이번만은 공짜로 하지. 마음 변하기 전에 받으시오."', warlike: '"약한 이웃은 싸우는 재미가 없소. 얼른 강해지시오."', cunning: '"빚이라 생각하지 마시오. 물론 나는 기억해 두겠지만."' }, '"좋은 시절의 벗은 많으나, 나쁜 시절의 벗은 적은 법이오. 사양하지 마시오."')}`,
      choices: [
        ch('감사히 받는다', { gain: { food: 5, wood: 4 }, rel: [t, 6], say: '수레 안에는 곡식과 함께 말린 꽃 한 다발이 있었습니다.' }),
        ch('절반만 받고 훗날 갚겠다 한다', { gain: { food: 2.5, wood: 2 }, rel: [t, 18], say: '"그 말이 곡식보다 값지오." 그렇게 답장이 왔습니다.' }),
        ch('무릎을 맞대고 도움을 청한다', { tr: 'craven', gain: { food: 5, wood: 4, stone: 3 }, units: { archer: men(3) }, rel: [t, 6], say: '체면은 조금 잃었지만, 궁수들이 우리 성벽에 섰습니다.' }),
      ] };
  });

  S('flatterer', 4, strong, () => ({
    icon: '🦚', title: '비단옷의 아첨꾼',
    text: `공작 깃을 단 손님이 바닥에 닿도록 절을 합니다. 가문이 커지니 이런 손님도 많아졌습니다.\n\n"태양보다 빛나는 영주시여! 저를 곁에 두시면 매일 아침 새로운 칭찬을 지어 올리겠습니다. 사흘 치는 이미 준비해 두었지요."`,
    choices: [
      ch('이웃에 사절로 보낸다', { cost: { food: 1 }, relAll: 7, say: '그의 재주는 멀리 있을 때 가장 빛났습니다.' }),
      ch('칭찬 대신 충고를 해 보라 한다', { buff: ['쓴소리 담당', '🦚', 'build.cost', -0.12, 25], say: '그는 창백해졌다가, 놀랍게도 창고 장부의 틀린 곳을 짚어 냈습니다.' }),
      ch('무슨 속셈인지 뒤를 밟게 한다', { tr: 'paranoid', gain: { wood: 3, stone: 4 }, xp: 5, say: '여관방에서 다른 성 다섯 곳의 은수저가 나왔습니다.' }),
      ch('아침 칭찬을 듣기로 한다', { tr: 'lazy', cost: { food: 1 }, buff: ['달콤한 아침', '🍯', 'prod', 0.15, 20], say: '"일어나신 것만으로도 위업이십니다!" 하루의 시작이 나쁘지 않습니다.' }),
    ] }));

  S('petition_girl', 4, () => mySize() >= 4, () => ({
    icon: '📜', title: '줄 맨 끝의 소녀',
    text: `청원을 받는 날, 해가 질 무렵에야 줄 끝의 소녀 차례가 왔습니다. 소녀는 종이가 아니라 신발 한 짝을 내밉니다.\n\n"오빠가 새 영지를 짓는 데 갔어요. 이거 놓고 갔어요. 영주님은 어디든 가실 수 있으니까, 전해 주세요."`,
    choices: [
      ch('파발에게 신발을 맡긴다', { cost: { food: 0.5 }, buff: ['신발을 전한 파발', '👞', 'speed', 0.15, 30], xp: 5, say: '사흘 뒤 답장이 왔습니다. "발이 시렸는데, 어떻게 아셨습니까."' }),
      ch('일꾼들에게 며칠 휴가를 준다', { loss: { wood: 2, stone: 2 }, buff: ['집에 다녀온 사람들', '🏡', 'prod', 0.2, 25], say: '돌아온 일꾼들의 망치 소리가 전보다 가볍습니다.' }),
      ch('말에 소녀를 태우고 직접 간다', { tr: 'kind', cost: { food: 1 }, relAll: 5, buff: ['소녀와 신발', '👞', 'prod', 0.15, 25], xp: 10, say: '오빠는 삽을 떨어뜨렸고, 소녀는 신발부터 신겼습니다.', log: ['👞', '영주가 어린 소녀를 말에 태우고, 오라비에게 신발 한 짝을 전하러 갔다.'] }),
    ] }));

  S('worried_neighbor', 5, d => strong() && house(d, near), d => {
    const t = house(d, near); if (!t) return null;
    return { portrait: t, title: '성벽을 높이는 이웃',
      text: `우리가 강해지자 ${t.name}이 국경에 망루를 세우기 시작했습니다. 영주 ${lord(t)}의 편지에는 가시가 돋아 있습니다.\n\n${voice(t, { brave: '"망루는 높고 우리 활은 멀리 나가오. 부디 확인할 일이 없기를."', craven: '"저희는 그저 새를 보려고 망루를 세운 것입니다. 정말로 새입니다."', cunning: '"요즘 잠이 오지 않는 것이 나뿐인지, 다른 가문에도 물어볼 참이오."' }, '"그대의 깃발이 보이지 않는 창가가 우리 성에는 이제 없소."')}`,
      choices: [
        ch('국경의 병사를 뒤로 물린다', { rel: [t, 20], buff: ['느슨한 국경', '🏕️', 'def', -0.06, 15], say: '이튿날, 망루의 횃불이 절반으로 줄었습니다.' }),
        ch('우리도 망루를 세운다', { cost: { wood: 3 }, rel: [t, -8], build: ['wall', 1], say: '두 망루의 파수꾼들은 밤마다 서로 손을 흔든다고 합니다.' }),
        ch('마주 앉아 국경을 새로 긋는다', { tr: 'peaceful', cost: { food: 1 }, rel: [t, 30], xp: 10, say: '지도 한 장과 차 한 주전자로 오래된 걱정이 풀렸습니다.' }),
        ch('망루 앞에서 크게 훈련을 벌인다', { tr: 'warlike', rel: [t, -12], buff: ['위풍당당', '🥁', 'atk', 0.18, 25], xp: 8, say: '북소리에 이웃 망루의 새들이 모두 날아갔습니다.' }),
      ] };
  });

  // =====================================================
  //  7. 이웃 가문들
  // =====================================================
  S('neighbor_wedding', 2.2, d => house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { portrait: t, title: '이웃의 혼례',
      text: `${t.name}에 혼례가 있습니다. 영주 ${j(lord(t), '이')} 우리 자리를 상석에 마련했다고 합니다.\n\n집사장 베르트가 헛기침을 합니다. "빈손으로 가면 두고두고 노래가 되고, 너무 화려하면 신랑이 울 것입니다."`,
      choices: [
        ch('정성껏 고른 선물을 보낸다', { cost: { wood: 2, food: 2 }, rel: [t, 22], say: '신부가 가장 먼저 풀어 본 선물이 우리 것이었습니다.' }),
        ch('축하 편지만 보낸다', { rel: [t, 3], say: '편지는 정중했고, 답장도 정중했습니다.' }),
        ch('춤으로 자리를 빛낸다', { tr: 'generous', cost: { food: 1.5 }, rel: [t, 25], relAll: 4, say: '영주의 춤은 서툴렀지만, 자리에 앉아 있는 이가 없었습니다.' }),
        ch('짚 속에서 창을 센다', { tr: 'paranoid', rel: [t, 4], buff: ['잔칫날의 눈썰미', '👁️', 'atk', 0.12, 30], say: '창은 마흔둘, 의자는 백둘. 오늘은 정말 잔치만 하는 모양입니다.' }),
      ] };
  });

  S('border_well', 2.4, d => house(d, near), d => {
    const t = house(d, near), v = myVillage(d); if (!t || !v) return null;
    return { icon: '⛲', title: '국경의 우물',
      text: `${j(v.name, '과')} ${t.name}의 땅 사이에 새 우물이 터졌습니다. 물은 하나인데 두레박은 둘입니다.\n\n${t.name}의 촌장이 외칩니다. "돌은 그쪽 땅에 있지만, 물은 우리 땅 밑에서 왔소!" 우리 촌장도 지지 않습니다. "그럼 물더러 돌아가라 하시오!"`,
      choices: [
        ch('하루씩 번갈아 쓰게 한다', { rel: [t, 14], buff: ['사이좋은 우물', '⛲', 'prod.food', 0.1, 25], say: '두 촌장은 이제 우물가에서 장기를 둡니다.' }),
        ch('우리 우물이라 못 박는다', { rel: [t, -15], build: ['farm', 1], say: '새 울타리 안에서 밭이 푸르게 자랍니다. 울타리 밖의 눈초리는 따갑습니다.' }),
        ch('물값을 받는다', { tr: 'greedy', gain: { wood: 4, stone: 3 }, rel: [t, -5], say: '두레박마다 작은 눈금이 새겨졌습니다.' }),
        ch('말없이 우물을 하나 더 판다', { tr: 'diligent', cost: { stone: 2 }, build: ['farm', 1], rel: [t, 10], say: '이레 만에 두 번째 물줄기가 솟았습니다. 다툴 이유가 사라졌습니다.' }),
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
    return { portrait: a, title: '두 통의 편지',
      text: `${j(a.name, '과')} ${j(b.name, '이')} 싸우고 있습니다. 같은 날 아침, 두 가문의 편지가 나란히 도착했습니다.\n\n${lord(a)}: "정의는 우리에게 있소." ${lord(b)}: "저쪽 편지는 읽지 마시오."`,
      choices: [
        ch('두 가문을 한 상에 앉힌다', { cost: { food: 3 }, odds: { p: 0.5, win: { act: () => makePeace(a.id, b.id), rel: [[a, 14], [b, 14]], xp: 12, say: '접시가 비워질 무렵, 두 영주는 겸연쩍게 손을 잡았습니다.' }, lose: { rel: [[a, 3], [b, 3]], say: '국이 식기 전에 고성이 오갔습니다. 그래도 애썼다는 말은 들었습니다.' } } }),
        ch(`${x.name}의 편을 든다`, { cost: { wood: 2 }, rel: [[x, 20], [y, -16]], say: `${x.name}에 목재를 실은 수레가 떠났습니다.` }),
        ch('두 편지를 바꾸어 보낸다', { tr: 'cunning', gain: { wood: 4, stone: 4 }, note: '두 가문 모두에게 물자를 팖', say: '서로의 속마음을 읽은 두 영주는 더 바빠졌고, 우리 상인들도 바빠졌습니다.' }),
        ch('사흘 동안 두 진영을 오간다', { tr: 'peaceful', odds: { p: 0.8, win: { act: () => makePeace(a.id, b.id), rel: [[a, 18], [b, 18]], xp: 15, say: '사흘째 밤, 두 진영의 모닥불이 하나가 되었습니다.', log: ['🕊️', `우리 영주가 사흘을 오가며 ${j(a.name, '과')} ${b.name}의 싸움을 멈추게 하였다.`, 'diplo'] }, lose: { rel: [[a, 8], [b, 8]], say: '싸움은 멈추지 않았지만, 두 가문 모두 우리의 정성을 알아주었습니다.' } } }),
      ] };
  });

  S('sick_lord', 2.4, d => house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { portrait: t, title: '이웃 영주의 병환',
      text: `${t.name}의 영주 ${j(lord(t), '이')} 열병으로 누웠습니다. ${t.leader.age}세의 몸으로 열흘째 앓고 있다고 합니다. 우리 약초사 미라가 약을 알고 있습니다.\n\n"귀한 뿌리라 한 그릇 달이는 데 한 해 모은 것이 다 들어갑니다. 보내시겠습니까?"`,
      choices: [
        ch('약을 달여 보낸다', { cost: { food: 2 }, rel: [t, 25], say: `열흘 뒤, ${t.name}에서 손수 쓴 감사 편지가 왔습니다. 글씨가 아직 떨립니다.` }),
        ch('쾌유를 비는 말만 전한다', { rel: [t, 2], say: '답장은 시종이 대신 썼습니다.' }),
        ch('미라와 함께 직접 문병을 간다', { tr: 'kind', cost: { food: 2 }, rel: [t, 35], xp: 8, say: '두 영주는 밤새 수수께끼를 내며 열이 내리기를 기다렸습니다.' }),
        ch('약값을 넉넉히 받는다', { tr: 'greedy', gain: { stone: 5, wood: 3 }, rel: [t, 5], say: '병은 나았고, 영수증을 받아 본 영주의 혈색은 다시 나빠졌습니다.' }),
      ] };
  });

  // 이웃의 아이 (2부작)
  S('foster', 2.6, d => house(d, t => calm(t) && rel(t) > -20), d => {
    const t = house(d, t => calm(t) && rel(t) > -20); if (!t) return null;
    return { portrait: t, title: '맡겨진 아이',
      text: `${t.name}의 영주 ${j(lord(t), '이')} 열 살 난 조카 엘리를 우리 성에 한동안 맡기고 싶다고 합니다. 두 가문의 믿음을 쌓는 옛 방식입니다.\n\n마차에서 내린 아이가 또박또박 말합니다. "저는 볼모가 아니라 손님이래요. 그러니까 간식도 주셔야 해요."`,
      choices: [
        ch('책과 이야기로 가르친다', { cost: { food: 2 }, rel: [t, 12], later: [[30, 45], 'foster_2', { t: t.id, way: 'book' }], note: '훗날 아이가 돌아옴', say: '엘리는 첫 주에 서고의 사다리를 독차지했습니다.' }),
        ch('말타기와 활쏘기를 가르친다', { cost: { food: 2 }, rel: [t, 10], later: [[30, 45], 'foster_2', { t: t.id, way: 'bow' }], note: '훗날 아이가 돌아옴', say: '엘리의 첫 화살은 베르트의 모자를 맞혔습니다.' }),
        ch('정중히 사양한다', { rel: [t, -6], say: '마차는 왔던 길로 돌아갔습니다. 간식은 들려 보냈습니다.' }),
      ] };
  });
  K('foster_2', d => house(d), d => {
    const t = house(d); if (!t) return null;
    const w = atWar(t.id, pid()), book = d.way === 'book';
    return { icon: book ? '📚' : '🏹', title: '엘리의 작별 인사',
      text: `집으로 돌아갈 날이 된 엘리가 인사를 왔습니다. 올 때보다 한 뼘이나 자랐습니다. ${w ? '두 가문이 싸우는 중이라 마차에는 흰 천을 둘렀습니다.' : '마차에는 온 성이 챙겨 준 간식이 가득합니다.'}\n\n${book ? '"여기서 읽은 책을 삼촌께도 읽어 드릴 거예요. 특히 이웃끼리 사이좋게 지내는 부분이요."' : '"다음에 올 때는 제가 과녁 한가운데를 맞힐게요. 베르트 아저씨 모자는 걱정하지 마세요."'}`,
      choices: [
        w ? ch('아이 편에 화친의 편지를 들려 보낸다', { odds: { p: book ? 0.75 : 0.6, win: { peace: t, say: '삼촌은 편지보다 아이의 얼굴을 먼저 보았고, 칼을 거두었습니다.' }, lose: { rel: [t, 15], say: '편지는 돌아왔지만, 아이의 그림 한 장이 함께 들어 있었습니다.' } } })
          : ch('언제든 다시 오라고 한다', { rel: [t, 25], xp: 6, say: '엘리는 마차 창문으로 보이지 않을 때까지 손을 흔들었습니다.' }),
        ch('떠나는 길에 선물을 묻는다', { gain: book ? { stone: 5, wood: 2 } : { food: 5, wood: 2 }, rel: [t, 8], say: '엘리의 가문에서 그동안의 간식값을 넉넉히 보내왔습니다.' }),
      ] };
  });

  S('insult', 2.2, d => house(d, t => calm(t) && rel(t) < 25), d => {
    const t = house(d, t => calm(t) && rel(t) < 25); if (!t) return null;
    const risk = afterGrace();
    return { portrait: t, title: '연회의 말 한마디',
      text: `연회에서 ${t.name}의 영주 ${j(lord(t), '이')} 우리 가문의 깃발을 보고 말했습니다.\n\n${voice(t, { warlike: '"저 문장은 도망치는 모습을 그린 것이오?"', cunning: '"참 독특한 무늬군요. 빨래터에서 흔히 보던데."', lazy: '"미안하오, 하품이 나서. 뭐라고 했더라? 아, 깃발이 졸리게 생겼소."', kind: '"아이들이 그린 그림 같아서 아주 사랑스럽습니다." 칭찬인 듯한데, 모두가 숨을 죽였습니다.' }, '"식탁보로 쓰면 딱 좋은 크기로군."')}\n\n온 연회장이 우리를 바라봅니다.`,
      choices: [
        ch('농담으로 받아친다', { odds: { p: 0.65, win: { rel: [t, 14], xp: 8, say: '연회장이 웃음바다가 되었습니다. 가장 크게 웃은 것은 상대였습니다.' }, lose: { rel: [t, -8], say: '농담은 식은 수프처럼 조용히 가라앉았습니다.' } } }),
        ch('엄하게 사과를 요구한다', risk ? { odds: { p: 0.7, win: { xp: 15, rel: [t, -5], say: '긴 침묵 끝에 사과를 받아 냈습니다. 우리를 보는 눈이 달라졌습니다.' }, lose: { foeWar: t, say: '사과 대신 장갑이 날아왔습니다.' } } } : { xp: 10, rel: [t, -10], say: '사과는 받았지만, 악수는 짧았습니다.' }),
        ch('잔을 내려놓고 결판을 청한다', { tr: 'warlike', war: t, buff: ['끓어오르는 명예', '🔥', 'atk', 0.25, 30], xp: 10, say: '연회는 끝났고, 북소리가 시작되었습니다.' }),
        ch('웃으며 상대의 깃발을 칭찬한다', { tr: 'peaceful', rel: [t, 18], say: '무안해진 상대가 먼저 자리를 옮겨 옆에 앉았습니다.' }),
      ] };
  });

  S('tournament', 2.2, () => G.day > 40 && others(calm).length >= 2, d => {
    const t = house(d, calm); if (!t) return null;
    return { icon: '🏇', title: '마상 시합',
      text: `${j(t.name, '이')} 여는 마상 시합에 온 땅의 기사들이 모였습니다. 상품은 준마 여러 필입니다. 훈련대장 그림은 벌써 창을 닦고 있습니다.\n\n"나가기만 하면 우승입니다. 단지 제 말이 다른 말을 보면 수줍어해서 문제입니다."`,
      choices: [
        ch('그림을 내보낸다', { cost: { food: 1.5 }, odds: { p: 0.45, win: { units: { cav: men(5) }, xp: 12, say: '수줍던 말이 눈을 질끈 감고 달렸고, 우승하였습니다.' }, lose: { rel: [t, 8], say: '말은 관중석으로 갔습니다. 관객들은 가장 큰 박수를 보냈습니다.' } } }),
        ch('관람하며 이웃들과 사귄다', { cost: { food: 1 }, relAll: 6, say: '승부보다 옆자리의 이야기가 더 재미있었습니다.' }),
        ch('이름을 숨기고 직접 출전한다', { tr: 'brave', odds: { p: 0.7, win: { units: { cav: men(6) }, xp: 20, say: '투구를 벗자 관중석이 뒤집혔습니다.', log: ['🏇', `이름 없는 기사가 마상 시합에서 우승하였다. 투구를 벗으니 ${ida(lord(P()), true)}.`] }, lose: { age: 1, xp: 6, say: '준우승이었습니다. 며칠은 앉을 때마다 신음이 납니다.' } } }),
        ch('관중석에서 군밤을 판다', { tr: 'greedy', gain: { wood: 4, food: 4 }, say: '우승은 다른 가문이 했지만, 가장 많이 벌어 간 것은 우리였습니다.' }),
      ] };
  });

  // 빌려준 곡식 (2부작)
  S('loan', 2.8, d => G.day > 30 && house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    const n = days({ food: 4 }).food;
    return { portrait: t, title: '곡식을 빌려 달라는 청',
      text: `흉년이 든 ${t.name}의 영주 ${j(lord(t), '이')} 곡식을 빌려 달라고 합니다.\n\n${voice(t, { cunning: '"반드시 갚겠소. 내 눈을 보시오. 아니, 너무 자세히는 말고."', loyal: '"가문의 이름을 걸고 이자까지 갚겠소. 이름은 내게 남은 가장 비싼 것이오."', greedy: '"이자라는 말은 입에 담지 맙시다. 벗끼리 정 없게."' }, '"아이들이 도토리로 끼니를 잇고 있소. 부디 헤아려 주시오."')}`,
      choices: [
        ch('빌려준다', { cost: { food: 4 }, rel: [t, 15], note: '갚을지는 그들의 성정에 달림', act: () => { t.res.food += n; }, later: [[25, 40], 'loan_2', { t: t.id, owed: { food: n } }], say: '곡식 수레가 국경을 넘어갔습니다.' }),
        ch('거절한다', { rel: [t, -10], say: '사절은 빈 수레를 끌고 돌아갔습니다. 바퀴 소리가 유난히 컸습니다.' }),
        ch('빌려주는 대신 그냥 준다', { tr: 'generous', cost: { food: 3 }, rel: [t, 32], relAll: 4, say: '"갚지 말라"는 말에 사절은 한동안 고개를 들지 못했습니다.', log: ['🌾', `흉년이 든 ${t.name}에 곡식을 내주고 갚지 말라 하였다.`, 'diplo'] }),
        ch('땅문서를 담보로 잡는다', { tr: 'paranoid', cost: { food: 3 }, gain: { stone: 5 }, rel: [t, 3], say: '돌산 하나의 문서를 받아 두니, 잠이 잘 옵니다.' }),
      ] };
  });
  K('loan_2', d => house(d) && d.owed, d => {
    const t = house(d); if (!t) return null;
    const p = pers(t), bad = p.betray > 0 || p.raid > 0 || atWar(t.id, pid());
    const o = d.owed.food, good = Math.round(o * 1.5 / 5) * 5, half = Math.round(o * 0.5 / 5) * 5;
    const give = n => () => { P().res.food += n; };
    if (!bad) return { portrait: t, title: '약속을 지킨 수레',
      text: `${t.name}에서 수레가 돌아왔습니다. 빌려 간 것보다 자루가 더 많습니다. 영주 ${lord(t)}의 쪽지가 꽂혀 있습니다.\n\n"배고픈 날의 한 끼는 배부른 날의 열 끼와 같소."`,
      choices: [
        ch('모두 받는다', { act: give(good), note: `🌾+${good}`, rel: [t, 5], say: '창고도, 마음도 든든해졌습니다.' }),
        ch('빌려준 만큼만 받는다', { act: give(o), note: `🌾+${o}`, rel: [t, 20], xp: 6, say: '남은 자루는 쪽지와 함께 돌려보냈습니다. "다음 흉년을 위하여."' }),
      ] };
    return { portrait: t, title: '모른 척하는 이웃',
      text: `갚기로 한 날이 지나도 ${t.name}은 말이 없습니다. 재촉하자 영주 ${lord(t)}의 답장이 왔습니다.\n\n"곡식? 아, 그 선물 말이오? 맛있게 먹었소."`,
      choices: [
        ch('절반이라도 받아 낸다', { act: give(half), note: `🌾+${half}`, rel: [t, -5], say: '모래가 조금 섞여 있었지만, 절반은 절반입니다.' }),
        ch('온 땅에 소문을 낸다', { rel: [t, -18], act: () => { for (const x of others()) if (x.id !== t.id) { addRel(x.id, t.id, -12); if (calm(x)) addRel(x.id, pid(), 6); } }, note: '다른 가문들이 우리 편을 들어 줌', say: '이제 아무도 그 가문에 곡식을 빌려주지 않을 것입니다.' }),
        ch('약속의 무게를 직접 일깨운다', { tr: 'loyal', act: give(o), note: `🌾+${o}`, xp: 10, rel: [t, 5], say: '영주가 문 앞에 하루를 말없이 서 있자, 창고 문이 열렸습니다.' }),
      ] };
  });

  S('ally_feast', 3, d => house(d, t => sameAlliance(t.id, pid())), d => {
    const t = house(d, t => sameAlliance(t.id, pid())); if (!t) return null;
    const al = allianceOf(pid());
    return { portrait: t, title: '맹우의 근심',
      text: `「${al.name}」의 맹우, ${t.name}의 영주 ${j(lord(t), '이')} 늦은 밤 찾아왔습니다. 외투에 흙먼지가 가득합니다.\n\n"소문이 돌고 있소. 우리 맹약이 종잇장이라는 소문이오. 그대의 입으로 직접 듣고 싶었소."`,
      choices: [
        ch('밤새 화롯가에서 이야기한다', { cost: { food: 1.5 }, rel: [t, 20], say: '새벽녘, 두 사람은 소문의 출처를 두고 크게 웃었습니다.' }),
        ch('함께 훈련하기로 한다', { cost: { food: 1 }, rel: [t, 10], buff: ['맹우의 창', '🤝', 'atk', 0.12, 30], say: '두 깃발이 나란히 언덕을 올랐습니다.' }),
        ch('맹약의 글을 다시 소리 내어 읽는다', { tr: 'loyal', rel: [t, 30], buff: [['되새긴 맹약', '📜', 'def', 0.18, 40]], xp: 10, say: '마지막 구절에서 상대의 목소리도 함께 떨렸습니다.', log: ['📜', `한밤중에 찾아온 맹우 앞에서 「${al.name}」의 맹세를 다시 읽었다.`, 'alliance'] }),
      ] };
  });

  S('old_enemy', 3, d => house(d, t => calm(t) && rel(t) <= -15), d => {
    const t = house(d, t => calm(t) && rel(t) <= -15); if (!t) return null;
    return { icon: '🍂', title: '두 무덤 사이의 길',
      text: `국경 언덕에는 무덤이 둘 있습니다. 하나는 우리 가문의 것, 하나는 ${t.name}의 것입니다. 오늘 누군가 두 무덤에 똑같은 꽃을 놓고 갔습니다.\n\n파수병이 말합니다. "${t.name}의 영주였습니다. 우리 쪽 무덤 앞에서도 한참 서 있었습니다."`,
      choices: [
        ch('우리도 두 무덤에 꽃을 놓는다', { cost: { food: 0.5 }, rel: [t, 22], xp: 5, say: '꽃은 말라도, 두 가문의 파수병들은 이제 서로 고개를 숙입니다.', log: ['🍂', `국경의 두 무덤에 같은 꽃이 놓였다. ${j(t.name, '과')} 우리의 오랜 미움이 조금 옅어졌다.`, 'diplo'] }),
        ch('순찰만 늘린다', { buff: ['촘촘한 순찰', '👣', 'def', 0.12, 25], say: '꽃은 바람에 날려 갔습니다.' }),
        ch('편지를 써서 만나자고 한다', { tr: 'peaceful', rel: [t, 32], say: '두 영주는 언덕에서 만나, 싸움이 아니라 조상들의 흉을 보았습니다.' }),
        ch('무덤 앞에서 원수를 되새긴다', { tr: 'warlike', rel: [t, -10], buff: ['식지 않은 맹세', '🔥', 'atk', 0.2, 30], say: '병사들이 말없이 숫돌을 꺼냈습니다.' }),
      ] };
  });

  // =====================================================
  //  8. 가문의 사람들
  // =====================================================
  // 후계자 수업 (3부작)
  const PATH = { brave: '검술 스승 하겐', diligent: '학자 오르벤', kind: '약초사 미라', cunning: '영주' };
  const heirStarted = () => G.heir || G.storyQueue.some(q => q.id.startsWith('heir_'));
  S('heir_tutor', 5, () => !heirStarted() && G.day > 30, () => ({
    icon: '📖', title: '후계자의 스승',
    text: `가문의 후계자가 스승을 모실 나이가 되었습니다. 문밖에 세 사람이 기다립니다.\n\n검술 스승 하겐: "넘어지는 법부터 가르치겠소." 학자 오르벤: "하루 한 쪽, 십 년이면 산이 됩니다." 약초사 미라: "아픈 것을 알아보는 눈부터 길러야지요."`,
    choices: [
      ...[['하겐에게 맡긴다', 'brave'], ['오르벤에게 맡긴다', 'diligent'], ['미라에게 맡긴다', 'kind']].map(([l, k]) =>
        ch(l, { cost: { food: 1.5 }, heir: k, later: [[25, 35], 'heir_2', {}], say: `후계자가 ${PATH[k]}의 뒤를 쫄래쫄래 따라갑니다.` })),
      ch('내가 직접 세상을 읽는 법을 가르친다', { tr: 'cunning', heir: 'cunning', later: [[25, 35], 'heir_2', {}], say: '첫 수업은 장기판에서 몰래 말을 옮기는 법이었습니다.' }),
    ] }));
  K('heir_2', () => G.heir, () => {
    const k = G.heir.trait, txt = {
      brave: ['지붕 위의 후계자', '후계자가 성탑 지붕에 올라갔습니다. 하겐이 아래에서 팔을 벌리고 있습니다.\n\n"무섭지 않아요! 조금은 무섭지만, 그건 용감하다는 뜻이래요!"'],
      diligent: ['촛불 도둑', '밤마다 촛불이 사라지더니, 후계자가 이불 속에서 책을 읽다 들켰습니다.\n\n"딱 한 쪽만 더 읽으려고 했어요. 그런데 그 한 쪽이 자꾸 새로 생겨요."'],
      kind: ['침대 밑의 병원', '후계자의 침대 밑에서 다리 다친 여우와 눈 먼 닭, 감기 걸린 사냥개가 나왔습니다.\n\n"환자들이에요. 떠들면 안 돼요. 여우랑 닭은 자리를 떼어 놓았어요."'],
      cunning: ['사라진 과자의 행방', '과자 단지가 비었는데 범인은 열두 명이나 됩니다. 후계자가 모두에게 한 개씩 나누어 준 것입니다.\n\n"다 같이 먹었으니까, 아무도 이를 수 없어요."'],
    }[k] || ['훌쩍 자란 후계자', '후계자가 하루가 다르게 자랍니다. 스승이 묻습니다.\n\n"이제 어느 쪽으로 이끌어 드릴까요?"'];
    return { icon: '🏰', title: txt[0], text: txt[1], choices: [
      ch('웃으며 격려한다', { heir: k, buff: ['후계자의 웃음소리', '🎈', 'prod', 0.1, 15], later: [[25, 35], 'heir_3', {}], say: '배움은 더 깊어졌고, 웃음소리도 커졌습니다.' }),
      ch('나누는 법을 함께 가르친다', { cost: { food: 1 }, heir: 'generous', later: [[25, 35], 'heir_3', {}], say: '후계자가 아끼던 것을 처음으로 남에게 건넸습니다.' }),
      ch('약속을 지키는 법을 가르친다', { tr: 'loyal', heir: 'loyal', xp: 8, later: [[25, 35], 'heir_3', {}], say: '새끼손가락을 건 약속은, 해가 바뀌어도 지켜졌습니다.' }),
      ch('더 큰 꿈을 가지라 이른다', { tr: 'ambitious', heir: 'ambitious', xp: 8, later: [[25, 35], 'heir_3', {}], say: '그날 밤 후계자의 방에는 온 땅의 지도가 걸렸습니다.' }),
    ] };
  });
  K('heir_3', () => G.heir, () => {
    const k = G.heir.trait;
    return { icon: '🗡️', title: '성년의 아침',
      text: `후계자가 성년을 맞았습니다. 어깨에 맞춘 망토가 이제는 끌리지 않습니다. 스승이 물러나며 말합니다.\n\n"${j(TRAITS[k].name, '은')} 충분히 배웠습니다. 남은 것은 세상이 가르칠 것입니다."`,
      choices: [
        ch('가문의 검을 물려준다', { heir: k, cost: { food: 2 }, buff: ['든든한 후계자', '🗡️', 'def', 0.15, 40], xp: 10, note: '다음 영주가 물려받음', say: '검은 아직 조금 무겁지만, 손은 떨리지 않았습니다.', log: ['🗡️', `가문의 후계자가 성년을 맞았다. ${j(TRAITS[k].name, '을')} 배운 젊은이였다.`, 'leader'] }),
        ch('넓은 세상을 보고 오게 한다', { act: () => { G.heir = { trait: chance(0.5) ? 'ambitious' : 'loyal' }; }, gain: { wood: 3, stone: 3 }, note: '야심이나 충직 중 하나로 바뀜', say: '길 떠난 후계자의 첫 편지와 함께, 먼 땅의 물건을 실은 수레가 도착했습니다.' }),
      ] };
  });

  // 영주의 동생 (2부작)
  S('sibling', 3.5, () => mySize() >= 3, () => ({
    icon: '🎭', title: '둘째의 자리',
    text: `영주의 동생 로엔이 오랜만에 저녁을 함께하자고 합니다. 접시가 비워지도록 말이 없더니, 마침내 입을 엽니다.\n\n"어릴 때 성 쌓기 놀이를 하면 늘 내가 성문이었지. 이제는 나도 성 하나쯤 맡아 보고 싶어."`,
    choices: [
      ch('영지의 살림을 맡긴다', { cost: { wood: 2 }, later: [[25, 40], 'sibling_2', { way: 'trust' }], note: '잘 해낼지는 두고 볼 일', say: '로엔은 그날 밤 짐을 쌌고, 새벽에 벌써 떠나 있었습니다.' }),
      ch('병사를 맡겨 국경에 보낸다', { men: -men(3), later: [[25, 40], 'sibling_2', { way: 'guard' }], note: '훗날 공을 세워 돌아올지도 모름', say: '로엔이 투구를 고쳐 쓰며 말했습니다. "이번엔 성문이 아니라 성벽이네."' }),
      ch('아직 이르다고 타이른다', { buff: ['서먹한 저녁', '🍽️', 'prod', -0.06, 15], later: [[25, 40], 'sibling_2', { way: 'no' }], say: '로엔은 웃었지만, 눈은 웃지 않았습니다.' }),
      ch('둘만의 맹세를 다시 한다', { tr: 'loyal', xp: 8, buff: ['둘만의 맹세', '🤝', 'prod', 0.12, 30], later: [[25, 40], 'sibling_2', { way: 'trust', sure: true }], say: '손바닥을 맞대던 어릴 적 그대로였습니다.' }),
    ] }));
  K('sibling_2', d => d.way, d => {
    if (d.way === 'no') return { icon: '🌧️', title: '로엔의 빈 방',
      text: `로엔이 편지 한 장을 남기고 떠났습니다. 방에는 어릴 적 쌓던 나무 성이 그대로 놓여 있습니다. 성문이 있던 자리만 비어 있습니다.\n\n"나를 찾지 마. 하지만 찾아오면, 화는 안 낼게."`,
      choices: [
        ch('직접 찾아 나선다', { cost: { food: 2 }, units: { spear: men(4) }, xp: 8, say: '로엔은 국경 여관에 있었습니다. 그를 따르는 젊은이들과 함께 돌아왔습니다.', log: ['🌧️', '집을 떠났던 영주의 동생이 돌아왔다. 두 사람은 밤새 나무 성을 다시 쌓았다.', 'leader'] }),
        ch('스스로 돌아오기를 기다린다', { odds: { p: 0.5, win: { officer: true, say: '얼마 뒤, 햇볕에 그을린 로엔이 뜻밖의 벗과 함께 돌아왔습니다.' }, lose: { loss: { wood: 2, food: 2 }, say: '로엔의 몫이었던 물자가 조용히 빠져나갔습니다.' } } }),
      ] };
    const p = d.sure ? 1 : 0.7, ok = d.ok != null ? d.ok : (d.ok = chance(p));
    if (ok) return { icon: '🏅', title: d.way === 'guard' ? '성벽이 된 동생' : '로엔의 장부',
      text: d.way === 'guard'
        ? `국경에서 로엔이 돌아왔습니다. 뺨에 작은 흉터가 하나 늘었고, 뒤따르는 병사는 떠날 때보다 많습니다.\n\n"다들 나더러 성벽이래. 넘어지지도 않고, 고집도 세다고."`
        : `로엔이 맡은 영지의 장부가 도착했습니다. 숫자마다 옆에 작은 그림이 있습니다. 웃는 소, 뚱뚱한 자루, 춤추는 농부.\n\n"재미없으면 아무도 안 읽잖아. 끝 장만 봐. 거기가 제일 뚱뚱하니까."`,
      choices: [
        d.way === 'guard' ? ch('병사들과 함께 맞이한다', { units: { spear: men(5), cav: men(3) }, say: '환영 잔치에서 로엔은 끝까지 성문 옆자리를 지켰습니다.' })
          : ch('뚱뚱한 자루를 받는다', { gain: { food: 5, wood: 4, stone: 4 }, say: '정말로 끝 장이 가장 뚱뚱했습니다.' }),
        ch('온 가문 앞에서 칭찬한다', { cost: { food: 1 }, xp: 14, buff: ['우애 깊은 가문', '❤️', 'prod', 0.18, 30], say: '로엔의 귀가 빨개졌습니다. 어릴 때와 똑같습니다.' }),
      ] };
    return { icon: '🕳️', title: '로엔의 실수',
      text: `로엔이 고개를 숙이고 서 있습니다. 야심 차게 벌인 일이 크게 어그러졌습니다. ${d.way === 'guard' ? '길을 잘못 들어 병사들이 늪에서 사흘을 헤맸다고 합니다.' : '염소 이백 마리를 샀는데, 모두 숫염소였다고 합니다.'}\n\n"역시 나는 성문이나 할걸 그랬지."`,
      choices: [
        ch('다시 기회를 준다', { cost: { wood: 2 }, buff: ['두 번째 기회', '🌱', 'prod', 0.15, 30], xp: 8, say: '"넘어진 성문은 다시 세우면 된다." 로엔은 그 말을 오래 기억했습니다.' }),
        ch('곁에 두고 일을 돕게 한다', { gain: { food: 2 }, say: '로엔은 투덜거리면서도 날마다 제시간에 나타납니다.' }),
      ] };
  });

  // 사촌의 주장 (2부작)
  S('cousin', 3, d => G.day > 60 && house(d, calm), d => {
    const t = house(d, calm); if (!t) return null;
    return { icon: '🦊', title: '사촌 마그누스의 족보',
      text: `먼 사촌 마그누스가 두꺼운 족보를 들고 나타났습니다. 자기가 이 가문의 진짜 주인이라고 합니다. ${t.name}의 문장이 찍힌 새 외투가 눈에 띕니다.\n\n"여기 보시오! 증조부의 둘째 부인의 첫째 아들이! 아, 잠깐, 이 장이 어디 갔지?"`,
      choices: [
        ch('땅과 이름을 주어 달랜다', { cost: { wood: 2, stone: 2 }, later: [[25, 40], 'cousin_2', { t: t.id, way: 'kept' }], note: '당분간 조용해짐', say: '마그누스는 작은 저택에 큰 문패를 달았습니다.' }),
        ch('성 밖으로 내보낸다', { rel: [t, -8], later: [[25, 40], 'cousin_2', { t: t.id, way: 'out' }], note: '이대로 물러날 사람은 아님', say: '"두고 보시오!" 족보에서 종이 몇 장이 날아갔습니다.' }),
        ch('족보를 한 장씩 따져 본다', { tr: 'paranoid', xp: 15, rel: [t, 5], say: '잉크가 아직 덜 말라 있었습니다. 마그누스는 뒷문으로 나갔습니다.' }),
        ch('"그럼 일도 자네가 하게"', { tr: 'lazy', buff: ['대신 일하는 사촌', '📚', 'prod', 0.18, 30], say: '산더미 같은 서류를 본 마그누스는 사흘을 밤새 일하고 권리를 포기했습니다.' }),
      ] };
  });
  K('cousin_2', d => house(d) && d.way, d => {
    const t = house(d); if (!t) return null;
    if (d.way === 'kept') return { icon: '🏡', title: '마그누스의 정원',
      text: `저택에 살던 마그누스가 바구니를 들고 찾아왔습니다. 안에는 주먹만 한 순무가 가득합니다.\n\n"족보는 재미가 없어서 접었소. 대신 순무를 길렀는데, 이 녀석들은 내가 주인인 걸 의심하지 않더군."`,
      choices: [
        ch('농지를 맡겨 본다', { build: ['farm', 1], say: '마그누스는 순무의 족보를 쓰기 시작했습니다.' }),
        ch('함께 순무 수프를 먹는다', { gain: { food: 4 }, buff: ['화해의 순무', '❤️', 'prod', 0.1, 20], say: '"우리 증조부도 순무를 좋아하셨소." 이번 말은 믿기로 했습니다.' }),
      ] };
    return { icon: '🎺', title: '마그누스의 군대',
      text: `마그누스가 군대를 끌고 왔습니다. 군대라고는 하나 ${t.name}에서 빌린 갑옷에, 절반은 길에서 만난 유랑 악단입니다.\n\n"나와서 자리를 내놓으시오! 아니면, 음, 우리가 다시 한 곡 연주하겠소!"`,
      choices: [
        ch('병사들을 내보내 흩어지게 한다', { odds: { p: 0.75, win: { gain: { stone: 3 }, units: { spear: men(3) }, say: '악단은 북을 내려놓고 우리 병영에 취직했습니다.' }, lose: { hurt: men(3), loss: { food: 2 }, say: '북소리에 놀란 말들이 창고를 휩쓸고 지나갔습니다.' } } }),
        ch('성문을 열고 잔칫상을 차린다', { cost: { food: 3 }, rel: [t, 10], buff: ['떠들썩한 악단', '🎺', 'prod', 0.15, 25], say: '세 번째 접시쯤에서 마그누스는 무엇을 주장하러 왔는지 잊었습니다.' }),
        ch('혼자 걸어 나가 어깨를 두드린다', { tr: 'brave', xp: 15, units: { spear: men(5) }, say: '마그누스의 병사들이 먼저 박수를 쳤습니다.' }),
      ] };
  });

  S('love', 3, () => P().leader.age < 50, () => ({
    icon: '💐', title: '영주의 마음',
    text: `집사장 베르트가 심각한 얼굴로 보고합니다. 영주가 요즘 하루 세 번 정원에 간다는 소문입니다. 정원사 로잘린 때문이라고들 합니다.\n\n"가문을 위해서라면 이웃 명문가와의 혼담이 옳습니다. 다만, 정원의 장미가 올해처럼 잘 핀 적도 없습니다."`,
    choices: [
      ch('마음이 가는 대로 한다', { cost: { food: 2 }, buff: ['장미가 핀 성', '🌹', 'prod', 0.2, 35], xp: 5, say: '혼례에는 이웃 영주 대신 온 마을 사람이 왔습니다.', log: ['💐', '영주가 정원사와 혼례를 올렸다. 그해 장미는 겨울까지 피었다.', 'leader'] }),
      ch('이웃 명문가의 혼담을 받는다', { cost: { food: 2 }, relAll: 10, say: '성대한 혼례였습니다. 정원의 장미는 그해 일찍 졌습니다.' }),
      ch('바쁘다는 핑계로 달아난다', { tr: 'craven', buff: ['일에 파묻힌 영주', '📚', 'build.cost', -0.18, 25], say: '덕분에 밀린 서류가 모두 끝났습니다. 베르트가 고개를 젓습니다.' }),
    ] }));

  S('old_letter', 2.6, () => G.day > 60, () => ({
    icon: '🕯️', title: '벽 속의 편지',
    text: `낡은 벽을 고치다 편지 한 통이 나왔습니다. 이 성을 처음 세운 분이 남긴 것입니다.\n\n"이 글을 읽는 이에게. 나는 성벽을 높이느라 딸이 걷는 것을 보지 못했다. 돌은 다시 쌓을 수 있더라. 부디 나보다 자주 창밖을 보아라."`,
    choices: [
      ch('하루 일을 접고 가족과 보낸다', { loss: { wood: 1, stone: 1 }, age: -1, buff: ['창밖을 본 날', '🌅', 'prod', 0.12, 25], say: '별일 없는 하루였습니다. 그래서 오래 기억에 남을 것입니다.' }),
      ch('편지를 벽 속에 다시 넣는다', { cost: { stone: 1.5 }, build: ['wall', 1], xp: 5, say: '우리의 편지도 한 장 곁에 넣어 두었습니다.', log: ['🕯️', '벽 속에서 옛 편지를 찾아 읽고, 우리의 편지를 곁에 함께 넣어 두었다.'] }),
      ch('나는 다르게 살겠다고 답을 쓴다', { tr: 'ambitious', xp: 15, buff: ['답장의 결의', '✒️', 'atk', 0.15, 30], say: '"걱정 마십시오. 저는 성벽도, 창밖도 다 가지겠습니다."' }),
    ] }));

  S('old_lord', 4, () => P().leader.age >= 45, () => ({
    icon: '🍵', title: '계단이 길어진 날',
    text: `영주가 탑 계단 중간에서 걸음을 멈추었습니다. 언제부터 이 계단이 이렇게 길었을까요. 약초사 미라가 말없이 차를 건넵니다.\n\n"몸은 정직합니다. 거짓말하는 건 늘 입이지요. 오늘은 몇 계단에서 쉬셨습니까?"`,
    choices: [
      ch('한동안 푹 쉰다', { age: -3, buff: ['쉬어 가는 나날', '🍵', 'prod', -0.08, 15], say: '늦잠과 산책이 약보다 잘 들었습니다.' }),
      ch('쉬지 않고 일을 마무리한다', { age: 1, buff: ['서두르는 영주', '⏳', 'build.cost', -0.2, 25], say: '"아직 할 일이 남았네." 미라는 찻잔만 다시 채웠습니다.' }),
      ch('백성들과 아침마다 걷는다', { tr: 'kind', age: -2, relAll: 4, xp: 8, say: '산책길은 날마다 길어졌고, 뒤따르는 아이들도 늘었습니다.' }),
      ch('낮잠을 나라의 법으로 정한다', { tr: 'lazy', age: -4, xp: 5, say: '점심이 지나면 온 성이 조용해집니다. 적의 첩자도 함께 잠들었습니다.' }),
    ] }));

  // =====================================================
  //  9. 이어지는 이야기들
  // =====================================================
  // 낡은 지도 (3부작)
  S('map', 3, () => G.day < 220, () => ({
    icon: '🗺️', title: '반쪽짜리 지도',
    text: `서고의 책 사이에서 반쪽짜리 지도가 떨어졌습니다. 붉은 실로 꿰맨 길 끝에 작은 왕관이 그려져 있습니다.\n\n서기 필의 눈이 커집니다. "나머지 반쪽이 어디 있는지 압니다. 문제는, 그 여관 주인이 저를 아주 싫어한다는 겁니다."`,
    choices: [
      ch('필에게 노잣돈을 준다', { cost: { food: 1.5 }, later: [[15, 25], 'map_2', { half: 'phil' }], note: '이야기가 이어짐', say: '필은 가짜 수염을 붙이고 떠났습니다. 누가 봐도 필이었습니다.' }),
      ch('지도를 골동품상에게 판다', { gain: { stone: 4 }, say: '골동품상이 지나치게 빨리 값을 치렀습니다.' }),
      ch('여관 주인의 약점부터 알아 둔다', { tr: 'cunning', gain: { stone: 1 }, later: [[12, 18], 'map_2', { half: 'sly' }], note: '이야기가 이어짐', say: '여관 주인은 수프에 물을 탔습니다. 이제 우리와 그만 아는 비밀입니다.' }),
    ] }));
  K('map_2', null, d => ({
    icon: '🧭', title: '맞추어진 지도',
    text: `${d.half === 'sly' ? '여관 주인이 떨리는 손으로 나머지 반쪽을 내밀었습니다.' : '필이 돌아왔습니다. 가짜 수염은 반쪽만 남았지만, 지도는 온전한 한 장이 되었습니다.'} 붉은 실은 안개 골짜기의 무너진 예배당으로 이어집니다.\n\n그런데 뒷면에 작은 글씨가 있습니다. "욕심으로 오는 이는 발밑을, 그리움으로 오는 이는 머리 위를 보라."`,
    choices: [
      ch('튼튼히 채비하여 탐사대를 보낸다', { cost: { food: 2, wood: 2 }, later: [[10, 18], 'map_3', { how: 'team' }], note: '무사히 다녀올 준비', say: '밧줄과 등불, 그리고 필이 만든 도시락이 함께 떠났습니다.' }),
      ch('소수만 가볍게 보낸다', { men: -men(1), later: [[8, 14], 'map_3', { how: 'light' }], note: '빠르지만 길을 잃을 수 있음', say: '발 빠른 이들이 안개 속으로 사라졌습니다.' }),
      ch('내가 앞장서겠다', { tr: 'brave', later: [[8, 14], 'map_3', { how: 'team' }], xp: 6, note: '이야기가 이어짐', say: '베르트가 말리는 소리는 성문에서 끊겼습니다.' }),
    ] }));
  K('map_3', d => d.how, d => {
    const lost = d.how === 'light' && (d.lost != null ? d.lost : (d.lost = chance(0.35)));
    if (lost) return { icon: '🌫️', title: '안개 골짜기',
      text: `탐사대가 빈손으로 돌아왔습니다. 안개 속에서 사흘을 돌았더니 처음의 그 나무가 또 나왔다고 합니다.\n\n대장이 주머니에서 무언가를 꺼냅니다. "그래도 이 버섯은 정말 맛있습니다. 세 가마쯤 따 왔습니다."`,
      choices: [
        ch('버섯 잔치를 연다', { gain: { food: 4 }, relAll: 3, say: '보물 대신 버섯 노래가 하나 생겼습니다.' }),
        ch('안개 지도를 그리게 한다', { buff: ['안개 골짜기 지름길', '🌫️', 'speed', 0.2, 40], say: '보물은 없지만, 적이 모르는 지름길을 얻었습니다.' }),
      ] };
    return { icon: '👑', title: '예배당 천장 아래',
      text: `무너진 예배당 천장에 별자리가 그려져 있었습니다. 별 하나를 누르자 벽이 열리고, 마지막 왕의 물건이 담긴 궤짝이 나왔습니다.\n\n맨 위에는 어린아이의 나무 왕관이 놓여 있습니다. 안쪽에 "아빠에게"라고 새겨져 있습니다.`,
      choices: [
        ch('궤짝의 재물을 가져온다', { gain: { wood: 7, stone: 9, food: 5 }, say: '수레 세 대가 가득 찼습니다. 나무 왕관은 제자리에 두었습니다.', log: ['👑', '안개 골짜기의 예배당에서 마지막 왕의 궤짝을 찾아냈다.'] }),
        ch('나무 왕관만 모시고 온다', { xp: 20, relAll: 8, buff: ['나무 왕관', '👑', 'def', 0.15, 40], say: '재물을 두고 왔다는 소문이 재물보다 멀리 퍼졌습니다.', log: ['👑', '마지막 왕의 궤짝에서 아이가 만든 나무 왕관 하나만을 모셔 왔다.'] }),
        ch('재물을 골짜기 마을과 나눈다', { tr: 'generous', gain: { wood: 4, stone: 5, food: 3 }, relAll: 8, xp: 12, say: '골짜기 사람들은 백 년 동안 지켜 온 이야기를 우리에게 들려주었습니다.' }),
      ] };
  });

  // 점쟁이의 예언 (2부작)
  S('oracle', 2.4, null, () => ({
    icon: '🔮', title: '우물가의 점쟁이',
    text: `한쪽 눈에 안대를 한 점쟁이 오딜이 우물가에 자리를 폈습니다. 안대는 날마다 반대쪽 눈으로 옮겨 다닙니다.\n\n"세 가지가 보입니다. 불, 물, 그리고 오리. 어느 것을 막아 드릴까요? 오리는 비쌉니다."`,
    choices: [
      ch('불을 막아 달라 한다', { cost: { food: 1 }, later: [[18, 30], 'oracle_2', { sign: 'fire' }], note: '예언이 맞을지는 두고 볼 일', say: '오딜은 우물물을 지붕에 뿌리라 하고 복채를 챙겼습니다.' }),
      ch('비싼 오리를 막아 달라 한다', { cost: { food: 2 }, later: [[18, 30], 'oracle_2', { sign: 'duck' }], note: '예언이 맞을지는 두고 볼 일', say: '"현명하십니다. 다들 오리를 얕보지요." 오딜이 처음으로 진지해졌습니다.' }),
      ch('웃으며 지나간다', { note: '복채는 아끼지만 어쩐지 찜찜함', later: [[18, 30], 'oracle_2', { sign: 'none' }], say: '등 뒤에서 오딜이 외쳤습니다. "오리입니다! 저는 분명히 말씀드렸습니다!"' }),
      ch('안대를 바꿔 쓰는 까닭을 묻는다', { tr: 'paranoid', gain: { food: 2 }, xp: 5, say: '오딜은 멋쩍게 웃으며 그날 번 복채를 나누어 주었습니다.' }),
    ] }));
  K('oracle_2', d => d.sign, d => {
    if (d.sign === 'fire') return { icon: '🔥', title: '정말로 난 불',
      text: `한밤중 목재 창고에서 불길이 올랐습니다. 그런데 예언을 믿은 창고지기가 지붕마다 물통을 올려 둔 덕에 불은 금세 꺼졌습니다.\n\n점쟁이 오딜이 군중 속에서 가장 놀란 얼굴을 하고 있습니다. "맞았네? 아니, 맞지요! 그럼요!"`,
      choices: [
        ch('오딜에게 후한 상을 준다', { cost: { food: 1 }, buff: ['불조심 온 성', '🔥', 'prod', 0.14, 30], say: '오딜은 성의 불조심 담당이 되었습니다. 본업보다 잘합니다.' }),
        ch('물통을 온 마을에 놓게 한다', { cost: { wood: 1.5 }, xp: 10, relAll: 4, say: '이웃 마을에서도 물통 놓는 법을 배우러 왔습니다.' }),
      ] };
    const duck = d.sign === 'duck';
    return { icon: '🦆', title: '오리 떼의 습격',
      text: `하늘이 어두워지더니 오리 수천 마리가 밭에 내려앉았습니다. ${duck ? '다행히 오딜이 시킨 대로 세워 둔 커다란 허수아비 덕에, 오리들은 점잖게 줄을 서 있습니다.' : '오딜이 멀리서 팔짱을 끼고 있습니다.'}\n\n"꽥." 오리들의 우두머리로 보이는 녀석이 말했습니다.`,
      choices: [
        duck ? ch('오리들과 협상한다', { gain: { food: 6 }, xp: 5, say: '해충은 사라지고 알은 산더미입니다. 그날부터 오딜의 점은 두 배로 비싸졌습니다.' })
          : ch('온 성이 나가 쫓는다', { odds: { p: 0.5, win: { gain: { food: 3 }, say: '냄비 두드리는 소리에 오리들은 떠났고, 알이 남았습니다.' }, lose: { loss: { food: 3 }, say: '오리들은 배불리 먹고, 단체로 꽥 하고는 떠났습니다.' } } }),
        ch('며칠 머물다 가게 둔다', { cost: { food: 1.5 }, buff: ['오리가 다녀간 밭', '🦆', 'prod.food', 0.25, 30], say: '오리들이 떠난 자리에 밭은 어느 때보다 기름졌습니다.' }),
        ch('나도 연못가에 눕는다', { tr: 'lazy', gain: { food: 3 }, age: -1, say: '오리 한 마리가 영주의 배 위에서 알을 품었습니다.' }),
      ] };
  });

  // 강 위의 다리 (2부작)
  S('bridge', 3, d => G.day > 25 && house(d, near), d => {
    const t = house(d, near); if (!t) return null;
    return { icon: '🌉', title: '강 위의 약속',
      text: `우리와 ${t.name} 사이의 강에는 다리가 없습니다. 편지 한 통을 전하려 해도 이틀을 돌아갑니다. 석공 자매 하나와 두나가 설계도를 펼칩니다.\n\n하나: "다리는 돌로 놓지요." 두나: "하지만 버티는 건 약속이에요. 양쪽이 다 잡고 있어야 하거든요."`,
      choices: [
        ch('튼튼한 돌다리를 놓는다', { cost: { stone: 4 }, rel: [t, 12], later: [[20, 30], 'bridge_2', { t: t.id, kind: 'stone' }], note: '완성되면 큰 이득', say: '첫 돌에는 두 가문의 문장이 함께 새겨졌습니다.' }),
        ch('나무다리를 놓는다', { cost: { wood: 2.5 }, rel: [t, 6], later: [[12, 20], 'bridge_2', { t: t.id, kind: 'wood' }], note: '큰물에 약함', say: '망치 소리가 강물 소리보다 커졌습니다.' }),
        ch('강은 해자와 같다며 그만둔다', { buff: ['건널 수 없는 강', '🌊', 'def', 0.12, 30], say: '자매는 설계도를 말아 쥐고 한참 강을 바라보았습니다.' }),
        ch('자매와 함께 물에 들어간다', { tr: 'diligent', cost: { stone: 2.5 }, rel: [t, 14], xp: 6, later: [[15, 22], 'bridge_2', { t: t.id, kind: 'stone' }], note: '완성되면 큰 이득', say: '강물은 찼고, 영주의 손에는 굳은살이 박였습니다.' }),
      ] };
  });
  K('bridge_2', d => house(d) && d.kind, d => {
    const t = house(d); if (!t) return null;
    const w = atWar(t.id, pid()), gone = d.kind === 'wood' && (d.gone != null ? d.gone : (d.gone = chance(0.3)));
    if (gone) return { icon: '🌊', title: '떠내려간 다리',
      text: `밤새 불어난 물에 나무다리가 떠내려갔습니다. 아침 강가에는 양쪽 마을 사람들이 나란히 서 있습니다.\n\n두나가 말합니다. "다리는 떠내려가도, 다들 건너는 법을 이미 배워 버렸네요."`,
      choices: [
        ch('다시, 이번에는 돌로 짓는다', { cost: { stone: 3 }, rel: [t, 16], buff: ['두 번 지은 다리', '🌉', 'prod', 0.18, 35], say: '이번에는 강 건너 사람들이 먼저 돌을 날랐습니다.' }),
        ch('떠내려온 목재를 건진다', { gain: { wood: 3 }, say: '목재의 절반은 돌아왔습니다. 나머지는 바다를 보러 갔나 봅니다.' }),
      ] };
    return { icon: '🌉', title: '다리의 첫날',
      text: w ? `다리가 완성된 날, 강 건너 ${j(t.name, '과')} 우리는 싸우는 중입니다. 다리 한가운데 두 가문의 파수병이 어색하게 마주 서 있습니다.\n\n하나가 이마의 땀을 닦습니다. "다리는 건너라고 지었지, 노려보라고 지은 게 아닌데요."`
        : `다리가 완성되었습니다. 누가 먼저 건널지 정하지 못해 모두가 머뭇거리는 사이, 강 건너에서 닭 한 마리가 태연히 걸어왔습니다.\n\n하나가 웃음을 터뜨립니다. "역사책에는 다르게 적어 주세요."`,
      choices: [
        w ? ch('다리 위에서 화친을 청한다', { odds: { p: 0.6, win: { peace: t, xp: 10, say: '두 영주가 다리 한가운데에서 만났습니다. 정확히 가운데였습니다.' }, lose: { rel: [t, 8], score: [t, 1], say: '상대는 오지 않았지만, 다리를 끊지도 않았습니다.' } } })
          : ch('누구나 건너게 한다', { rel: [t, 20], buff: ['열린 다리', '🌉', 'prod', d.kind === 'stone' ? 0.25 : 0.15, 35], say: '다리 위에 장이 섰습니다. 닭은 명예 파수꾼이 되었습니다.', log: ['🌉', `${j(t.name, '과')} 우리 땅을 잇는 다리가 놓였다. 가장 먼저 건넌 것은 닭이었다.`] }),
        ch('통행세를 받는다', { gain: d.kind === 'stone' ? { wood: 5, stone: 5, food: 5 } : { wood: 3, stone: 3, food: 3 }, rel: [t, -4], say: '닭에게도 통행세를 매길지 논의가 길어지고 있습니다.' }),
        ch('기습의 길로 삼는다', { tr: 'warlike', buff: [['강을 건너는 군대', '🥁', 'speed', 0.25, 35], ['강을 건너는 군대', '🥁', 'atk', 0.12, 35]], rel: [t, -10], say: '하나와 두나는 말없이 연장을 챙겨 떠났습니다.' }),
      ] };
  });

  // 활 쏘는 고아 (2부작)
  S('orphan', 3, () => G.day > 20, () => ({
    icon: '🏹', title: '사과를 맞히는 아이',
    text: `사과 도둑을 잡고 보니 열두 살 아이 나디아입니다. 담 밖에서 새총으로 꼭지만 맞혀 떨어뜨렸다고 합니다. 훈련대장 그림이 거리를 재 보고 입을 다물지 못합니다.\n\n"훔친 거 아니에요. 사과가 떨어진 거예요. 저는 그냥, 떨어질 자리를 알았던 거고요."`,
    choices: [
      ch('활을 쥐여 주고 가르친다', { cost: { wood: 1.5, food: 1 }, later: [[35, 55], 'orphan_2', { way: 'bow' }], note: '훗날 큰 인물이 될지도 모름', say: '나디아의 첫 질문은 이것이었습니다. "점심도 주나요?"' }),
      ch('과수원 일을 맡긴다', { buff: ['꼬마 과수원지기', '🍎', 'prod.food', 0.18, 25], say: '그날부터 사과는 한 알도 헛되이 떨어지지 않았습니다.' }),
      ch('내 식탁에 자리를 하나 더 놓는다', { tr: 'kind', cost: { food: 1 }, xp: 8, later: [[30, 45], 'orphan_2', { way: 'home' }], note: '훗날 큰 인물이 될지도 모름', say: '나디아는 빵을 주머니에 숨겼다가, 내일도 있다는 말에 도로 꺼냈습니다.' }),
    ] }));
  K('orphan_2', d => d.way, d => ({
    icon: '🎯', title: '과녁 위의 사과',
    text: `세월이 흘러 활 시합 날이 되었습니다. 나디아가 백 걸음 밖에서 사과 꼭지만 맞혀 떨어뜨리자 온 성이 조용해졌다가 떠나갈 듯 환호합니다.\n\n${d.way === 'home' ? '"식탁의 제 자리, 아직 있지요? 이제는 제가 지킬게요. 그 자리도, 이 성도."' : '"이제 사과값을 갚을 때가 된 것 같아요. 아주 많이 먹었거든요."'}`,
    choices: [
      ch('나디아의 이름으로 인재를 부른다', { officer: true, xp: 8, say: '소문이 퍼졌습니다. "사과 도둑도 귀하게 쓰는 성이라더라."', log: ['🎯', '사과 도둑이라 불리던 아이 나디아가 온 성이 아끼는 명궁이 되었다.'] }),
      ch('궁수들의 스승으로 삼는다', { units: { archer: men(6) }, buff: ['나디아의 가르침', '🏹', 'atk', 0.12, 30], say: '궁수들은 한 달째 사과 꼭지만 노려보고 있습니다.' }),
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
    return { icon: '⛰️', title: '주인 없는 마을의 편지',
      text: `어느 가문에도 속하지 않은 ${v.name}에서 촌장의 딸 이다가 찾아왔습니다. 손에는 마을 사람 모두가 이름을 적은 종이가 있습니다.\n\n"저희는 아무도 섬기지 않습니다. 다만 지난겨울이 너무 길었습니다. 섬기지 않는 이웃도 도와주십니까?"`,
      choices: [
        ch('식량과 연장을 넉넉히 보낸다', { cost: { food: 3, wood: 2 }, xp: 5, later: [[18, 28], 'free_village_2', { w: d.w, way: 'help' }], note: '마을의 마음을 얻을지도 모름', say: '이다는 종이 맨 밑에 우리 영주의 이름을 적어 넣었습니다.' }),
        ch('우리 깃발을 세우면 돕겠다 한다', { cost: { food: 1 }, later: [[18, 28], 'free_village_2', { w: d.w, way: 'deal' }], note: '이다의 표정이 굳음', say: '"어른들께 전하겠습니다." 이다는 뒤돌아보지 않았습니다.' }),
        ch('지금은 도울 힘이 없다고 한다', { say: '이다는 고개를 끄덕였습니다. 이런 대답에 익숙한 얼굴이었습니다.', note: '이야기가 여기서 끝남' }),
      ] };
  });
  K('free_village_2', d => keptFree(d) && d.way, d => {
    const v = keptFree(d); if (!v) return null;
    const help = d.way === 'help';
    const join = { act: () => {
      if (v.owner !== -1) return;
      v.owner = pid(); v.capital = false; G.stats.conquered++;
      rec('🚩', `주인 없던 ${j(v.name, '이')} 스스로 우리 깃발을 올렸다.`);
      emit('villageJoined', { v });
    }, xp: 10, say: `${v.name}의 언덕에 우리 깃발이 올랐습니다. 화살 한 대 날지 않았습니다.` };
    return { icon: '🚩', title: `${v.name}의 대답`,
      text: help ? `이다가 돌아왔습니다. 이번에는 혼자가 아닙니다. 마을 사람들이 고갯길을 가득 메우고, 맨 앞의 촌장이 접힌 천을 들고 있습니다.\n\n"밤새 바느질했습니다. 문양이 조금 비뚤어도 봐주십시오. 저희 마을에도, 이 깃발을 걸어도 되겠습니까?"`
        : `${v.name}에서 답이 왔습니다. 마을은 둘로 갈라졌다고 합니다. 이다의 글씨는 반듯하지만 차갑습니다.\n\n"도움에 값이 있다면 셈을 하겠습니다. 깃발이냐, 곡식이냐. 저희도 값을 치를 줄은 압니다."`,
      choices: [
        help ? ch('비뚤어진 깃발을 기쁘게 건다', Object.assign({ note: `${v.name}, 우리 영지가 됨` }, join))
          : ch('깃발을 올리라고 설득한다', { cost: { food: 2 }, odds: { p: 0.45, win: Object.assign({ desc: `${v.name}, 우리 영지가 됨` }, join), lose: { desc: '마을이 등을 돌림', act: () => { v.units.spear += 2; }, say: '문은 열리지 않았습니다. 성벽 위에 창이 몇 자루 늘었습니다.' } } }),
        help ? ch('벗으로 남자고 한다', { units: { archer: men(5) }, buff: ['자유로운 이웃', '⛰️', 'prod', 0.18, 35], say: '이다가 처음으로 환하게 웃었습니다. 산골의 명궁들이 우리 곁에 남았습니다.' })
          : ch('곡식값으로 셈을 끝낸다', { gain: { stone: 4, wood: 2 }, say: '돌과 목재가 정확히 약속한 만큼 왔습니다. 한 줌도 더 없었습니다.' }),
        help ? null : ch('조건을 거두고 진심으로 사과한다', { tr: 'loyal', cost: { food: 1 }, odds: { p: 0.8, win: Object.assign({ desc: `${v.name}, 우리 영지가 됨` }, join), lose: { units: { archer: men(3) }, say: '깃발은 사양했지만, 젊은이 몇이 따라왔습니다.' } } }),
      ] };
  });

  // 수도사의 나무 (2부작)
  S('monk', 2.6, () => G.day > 15, () => ({
    icon: '🌳', title: '나무 심는 수도사',
    text: `맨발의 수도사 토마가 도토리 한 자루를 메고 왔습니다. 민둥산에 숲을 만들고 싶다고 합니다.\n\n"저는 이 나무 그늘에 앉지 못할 겁니다. 그래도 누군가는 앉겠지요. 땅 한 자락만 빌려주십시오."`,
    choices: [
      ch('산자락을 내주고 일손을 보탠다', { cost: { wood: 1, food: 1.5 }, later: [[40, 60], 'monk_2', { way: 'help' }], note: '오래 기다려야 열매를 봄', say: '첫 도토리는 토마가, 두 번째는 영주가 심었습니다.' }),
      ch('목재로 쓸 나무를 심게 한다', { cost: { food: 1 }, build: ['lumber', 1], say: '토마는 잠시 침묵하다 말했습니다. "그것도 나무지요."' }),
      ch('나무 심는 날을 명절로 정한다', { tr: 'generous', cost: { food: 2 }, relAll: 6, later: [[35, 50], 'monk_2', { way: 'fest' }], note: '오래 기다려야 열매를 봄', say: '그날 온 백성의 손톱 밑이 까매졌습니다.' }),
    ] }));
  K('monk_2', null, d => ({
    icon: '🌳', title: '토마의 숲',
    text: `어느새 무릎 높이로 자란 숲에서 새들이 웁니다. 토마는 지난 계절 조용히 눈을 감았고, 그의 자루에는 도토리 한 알이 남아 있었습니다.\n\n쪽지에는 이렇게 적혀 있습니다. "마지막 한 알은 이 땅의 주인께. 그늘은 잘 있습니까?"`,
    choices: [
      ch('마지막 한 알을 성 한가운데 심는다', { xp: 15, relAll: 6, buff: ['토마의 숲', '🌳', 'prod.wood', 0.3, 45], say: '물은 아이들이 번갈아 주기로 했습니다.', log: ['🌳', '수도사 토마가 남긴 마지막 도토리를 성 한가운데 심었다.'] }),
      ch(d.way === 'fest' ? '숲에서 백성들과 잔치를 연다' : '숲을 알뜰히 가꾸어 쓴다', { gain: { wood: 6, food: 3 }, build: ['lumber', 1], say: '솎아 낸 나무만으로도 온 마을이 따뜻했습니다.' }),
    ] }));

  // 검은 여우 (2부작)
  S('fox', 3, () => G.day > 35, () => ({
    icon: '🦊', title: '검은 여우의 쪽지',
    text: `세금 수레가 또 비었습니다. 수레 안에는 쪽지 한 장뿐입니다. 의적 '검은 여우'의 솜씨입니다.\n\n"영주님께. 부자 창고에서 꺼내 가난한 부엌에 넣었습니다. 영수증을 동봉합니다. 추신, 베르트 씨의 비밀 서랍에는 사탕뿐이더군요."`,
    choices: [
      ch('현상금을 걸고 쫓는다', { cost: { food: 1.5 }, later: [[18, 28], 'fox_2', { way: 'hunt' }], note: '이야기가 이어짐', say: '방이 붙었습니다. 이튿날 초상화에 수염이 그려져 있었습니다.' }),
      ch('가난한 부엌부터 살핀다', { cost: { food: 2 }, later: [[18, 28], 'fox_2', { way: 'care' }], buff: ['따뜻한 부엌들', '🍞', 'prod', 0.1, 20], say: '쪽지에 적힌 집마다 정말로 솥이 비어 있었습니다.' }),
      ch('사탕 서랍에 답장을 넣어 둔다', { tr: 'cunning', later: [[12, 20], 'fox_2', { way: 'care' }], xp: 6, note: '이야기가 이어짐', say: '이튿날 서랍에는 답장이 있었습니다. 사탕은 없었습니다.' }),
    ] }));
  K('fox_2', d => d.way, d => (d.way === 'hunt' ? {
    icon: '🕸️', title: '덫에 걸린 여우',
    text: `마침내 검은 여우가 붙잡혔습니다. 가면을 벗기니 빨래터의 과부 베시입니다. 모여든 사람들은 말이 없습니다. 여러 집의 솥이 그녀 덕에 끓었기 때문입니다.\n\n"변명은 없어요. 다만 빨래가 덜 말랐으니, 가둘 거면 볕 드는 방으로 부탁해요."`,
    choices: [
      ch('법대로 볕 드는 방에 가둔다', { gain: { food: 4, wood: 2 }, buff: ['조용한 빨래터', '🌧️', 'prod', -0.08, 15], say: '빼앗긴 물자는 되찾았지만, 빨래터의 노래가 멎었습니다.' }),
      ch('풀어 주고 구휼을 맡긴다', { cost: { food: 1.5 }, xp: 12, buff: ['베시의 부엌', '🍞', 'prod', 0.2, 30], say: '온 성이 숨을 내쉬었습니다. 베시는 장부를 받아 들고 웃었습니다.', log: ['🦊', '의적 검은 여우를 붙잡았으나 벌하지 않고 백성의 부엌을 맡겼다.'] }),
    ] } : {
    icon: '🦊', title: '가면을 벗은 여우',
    text: `달 밝은 밤, 검은 여우가 창턱에 걸터앉아 스스로 가면을 벗었습니다. 빨래터의 과부 베시입니다.\n\n"부엌마다 영주님 수레가 먼저 다녀갔더군요. 일거리를 빼앗겼으니, 새 일거리를 주셔야지요."`,
    choices: [
      ch('가문의 눈과 귀가 되어 달라 한다', { buff: [['검은 여우의 발소리', '🦊', 'atk', 0.15, 35], ['검은 여우의 발소리', '🦊', 'def', 0.1, 35]], say: '이제 닫힌 문 너머의 소식이 아침마다 빨래와 함께 옵니다.' }),
      ch('숨은 인재를 찾아 달라 한다', { officer: true, xp: 6, say: '"사람 보는 눈은 제가 최고지요." 베시는 악수하며 빼 간 반지를 웃으며 돌려주었습니다.' }),
      ch('훔치는 재주로 물자를 구해 오라 한다', { tr: 'greedy', gain: { wood: 5, stone: 5 }, say: '어디서 났는지는 묻지 않기로 하였습니다. 영수증은 동봉되어 있었습니다.' }),
    ] }));

  // 발명가 (2부작)
  S('inventor', 2.8, () => G.day > 20, () => ({
    icon: '⚙️', title: '발명가 피포의 설계도',
    text: `눈썹이 그을린 발명가 피포가 두루마리를 펼칩니다. 바람으로 돌고, 물로 움직이고, 가끔 불이 난다는 기계입니다.\n\n"이번에는 폭발하지 않습니다! 지난번에도 그렇게 말씀드렸지만, 이번에는 정말 느낌이 좋습니다."`,
    choices: [
      ch('넉넉히 지원한다', { cost: { wood: 3, stone: 2 }, later: [[15, 25], 'inventor_2', { p: 'big' }], note: '열에 여덟은 성공할 듯함', say: '피포는 기쁨의 춤을 추다 잉크병을 엎질렀습니다.' }),
      ch('조금만 지원한다', { cost: { wood: 1.5 }, later: [[15, 25], 'inventor_2', { p: 'small' }], note: '성공은 반반', say: '"나무로 될까요? 됩니다! 아마도요!"' }),
      ch('성 밖 멀리에서 하라고 한다', { gain: { wood: 1 }, note: '사고도 발명도 남의 일이 됨', say: '사흘 뒤 먼 언덕 너머에서 "펑" 하는 소리가 들려왔습니다.' }),
      ch('밤새 함께 톱니를 깎는다', { tr: 'diligent', cost: { wood: 1 }, later: [[12, 20], 'inventor_2', { p: 'sure' }], xp: 5, note: '성공이 확실해 보임', say: '영주가 깎은 톱니 하나가 문제의 원인을 찾아냈습니다.' }),
    ] }));
  K('inventor_2', d => d.p, d => {
    const ok = d.ok != null ? d.ok : (d.ok = chance(d.p === 'sure' ? 1 : d.p === 'big' ? 0.8 : 0.5));
    if (!ok) return { icon: '💥', title: '펑 하고 난 소리',
      text: `아침 식사 중에 창문이 모두 덜컹거렸습니다. 연기 속에서 피포가 걸어 나옵니다. 눈썹은 이제 하나도 없습니다.\n\n"다친 사람은 없습니다! 그리고 알아냈습니다. 어떻게 하면 안 되는지를요!"`,
      choices: [
        ch('한 번 더 해 보라고 한다', { cost: { wood: 1.5 }, build: ['quarry', 1], say: '이번에는 돌산에서 터뜨렸습니다. 뜻밖에 훌륭한 채석 방법이 되었습니다.' }),
        ch('축제의 불꽃으로 쓰게 한다', { relAll: 7, say: '밤하늘에 핀 불꽃을 보러 이웃 영주들이 찾아왔습니다.' }),
      ] };
    return { icon: '⚙️', title: '돌아가는 기계',
      text: `기계가 돌아갑니다. 덜컹거리고, 휘파람 소리를 내고, 가끔 비둘기를 내보내지만, 분명히 돌아갑니다. 피포가 울고 있습니다.\n\n"정말로 되네요. 저, 사실 이다음은 생각해 본 적이 없습니다. 무엇에 쓸까요?"`,
      choices: [
        ch('물을 퍼 올려 밭을 적신다', { build: ['farm', 1], buff: ['피포의 물레', '⚙️', 'prod.food', 0.2, 35], say: '비둘기가 나올 때마다 농부들이 손뼉을 칩니다.' }),
        ch('돌과 나무를 나르게 한다', { buff: ['피포의 기중기', '⚙️', 'build.cost', -0.22, 35], say: '일꾼 열 명의 일을 기계 하나와 비둘기 한 마리가 해냅니다.' }),
        ch('성벽 위에 올려 겁을 준다', { tr: 'craven', build: ['wall', 1], buff: ['정체 모를 기계', '⚙️', 'def', 0.18, 35], say: '적의 정찰병이 휘파람 소리만 듣고 돌아갔다고 합니다.' }),
      ] };
  });

  // 떠돌이 행상 도르 (몇 번이고 돌아옵니다. 광고 자리가 있는 사건)
  const PEDDLER = [
    '당나귀 한 마리에 산더미 같은 짐을 실은 행상 도르가 왔습니다. 짐 꼭대기에서 주전자가 딸랑거립니다.\n\n"없는 것 빼고 다 있습니다! 있는 것 중에도 없는 게 조금 있고요!"',
    '익숙한 주전자 소리입니다. 행상 도르가 다시 왔습니다. 당나귀가 먼저 우리를 알아보고 웁니다.\n\n"지난번에 여기서 먹은 수프를 이 녀석이 못 잊더군요. 저도 그렇고요."',
    '행상 도르가 이번에는 당나귀 두 마리와 왔습니다. 새 당나귀의 이름은 영주의 이름을 땄다고 합니다.\n\n"영광으로 아십시오. 고집이 아주 똑같습니다."',
    '도르의 머리에 흰 눈 같은 것이 내려앉았습니다. 이제 이 길이 가장 좋다고 말합니다.\n\n"장사는 길에서 하는 것이고, 벗은 문 앞에서 기다려 주는 사람이지요. 오늘은 싸게 드리겠습니다."',
  ];
  function peddler(d) {
    const n = Math.min(3, (d.n || '').length);   // 몇 번째 방문인지. 가문 번호와 섞이지 않게 글자 수로 셉니다
    const back = n < 3 ? { later: [[45, 65], 'peddler_2', { n: (d.n || '') + '+' }] } : {};
    const has2 = RES.slice().sort((a, b) => P().res[b] - P().res[a]), g = has2[0], r = has2[2];
    const c = (l, e) => ch(l, Object.assign({}, back, e));
    return { icon: '🎒', title: n ? '다시 찾아온 도르' : '행상 도르의 보따리', adSlot: 'story_gift', text: PEDDLER[n],
      choices: [
        c(`${j(RES_INFO[g].name, '을')} 주고 ${j(RES_INFO[r].name, '을')} 받는다`, { cost: { [g]: 3 }, gain: { [r]: 4 + n * 0.5 }, say: '도르는 저울에서 손가락을 떼지 않으려다 들켰습니다.' }),
        c('수상한 상자를 산다', { cost: { food: 1.5 }, odds: { p: 0.5 + n * 0.05, win: { gain: { wood: 4, stone: 4 }, say: '상자 속에 상자, 그 속에 상자, 그 속에 진짜 물건이 있었습니다.' }, lose: { buff: ['끝없이 우는 인형', '🎎', 'def', 0.06, 15], say: '상자에는 울음을 그치지 않는 인형이 들어 있었습니다. 적이 싫어합니다.' } } }),
        c('끝까지 값을 깎는다', { tr: 'greedy', cost: { [g]: 1.5 }, gain: { [r]: 4 }, say: '도르가 가슴을 움켜쥐었습니다. "이렇게 아픈 거래는 처음입니다!"' }),
        c('차 한 잔 대접하고 보낸다', { buff: ['길 위의 소식', '🍵', 'speed', 0.1, 20], say: '도르는 차값으로 지름길 하나를 알려 주었습니다.' }),
      ] };
  }
  S('peddler', 6, () => G.day < 200, peddler);
  K('peddler_2', null, peddler);
  registerAd('story_gift', {
    perGame: 4,
    label: () => '행상에게서 덤 받기',
    can: () => !!alive(),
    reward: () => {
      const g = days({ wood: 5, stone: 5, food: 5 });
      for (const r of RES) P().res[r] += g[r];
      markDirty();
      return `도르가 덤을 얹어 주었습니다. ${resTxt(g, '+')}`;
    },
  });

  // =====================================================
  //  10. 땅에서 일어나는 일
  // =====================================================
  S('fever', 3, () => G.day > 50, d => {
    const v = myVillage(d); if (!v) return null;
    return { icon: '🌿', title: '문에 걸린 흰 천',
      text: `${v.name}에 열병이 돌아 집집마다 문에 흰 천이 걸렸습니다. 약초사 미라가 소매를 걷습니다.\n\n"먹을 것과 깨끗한 천, 그리고 잠을 안 자도 되는 사람 셋이 필요합니다. 한 명은 벌써 찾았어요. 접니다."`,
      choices: [
        ch('필요한 것을 모두 보낸다', { cost: { food: 3, wood: 1 }, xp: 10, buff: ['걷힌 흰 천', '🌿', 'prod', 0.12, 25], say: '보름 만에 마지막 흰 천이 내려졌습니다. 미라는 이틀을 내리 잤습니다.', log: ['🌿', `${v.name}에 돌던 열병이 약초사 미라의 손에 물러갔다.`] }),
        ch('길을 막고 나을 때까지 기다린다', { buff: ['막힌 길', '🚧', 'prod', -0.15, 20], say: '병은 퍼지지 않았지만, 길도 마음도 한동안 막혀 있었습니다.' }),
        ch('나머지 두 명 중 하나가 되겠다', { tr: 'kind', cost: { food: 1.5 }, xp: 18, relAll: 6, age: 1, say: '환자들은 이마의 물수건을 갈아 준 손이 누구 손인지 나중에야 알았습니다.' }),
        ch('겁이 나지만 약초를 캐러 간다', { tr: 'craven', cost: { food: 1 }, buff: ['떨리는 손의 약초', '🌿', 'prod', 0.12, 25], xp: 10, say: '손은 떨렸지만 바구니는 가득 찼습니다.' }),
      ] };
  });

  S('mine', 3, () => G.day > 30, () => ({
    icon: '⛏️', title: '무너진 갱도',
    text: `채석장 갱도가 무너져 다섯 사람이 갇혔습니다. 벽 너머에서 돌을 두드리는 소리가 들립니다. 똑, 똑똑, 똑.\n\n채석공 노라가 귀를 대고 말합니다. "우리끼리 쓰는 신호예요. '점심은 먹었냐'는 뜻이에요. 다들 무사해요!"`,
    choices: [
      ch('버팀목을 아끼지 않고 구해 낸다', { cost: { wood: 3 }, xp: 10, buff: ['다섯 번의 대답', '⛏️', 'prod.stone', 0.25, 30], say: '다섯이 모두 걸어 나왔습니다. 첫마디는 역시 "점심은?"이었습니다.', log: ['⛏️', '무너진 갱도에서 다섯 사람을 모두 구해 냈다.'] }),
      ch('조심조심 손으로 파낸다', { loss: { stone: 2 }, buff: ['멈춘 채석장', '🚧', 'prod.stone', -0.25, 15], say: '이틀이 걸렸지만, 모두가 햇빛을 보았습니다.' }),
      ch('맨 앞에서 돌을 나른다', { tr: 'diligent', xp: 15, build: ['quarry', 1], say: '갱도는 전보다 넓고 튼튼해졌습니다. 입구에는 두드리는 신호가 새겨졌습니다.' }),
    ] }));

  S('apple_trial', 2.4, null, () => ({
    icon: '⚖️', title: '사과나무 재판',
    text: `두 형제가 아버지의 사과나무를 두고 다투다 재판을 청했습니다. 형은 뿌리가 제 땅에 있다 하고, 아우는 가지가 제 지붕을 덮었다 합니다.\n\n나무를 심었다는 어머니는 뒤에서 말이 없습니다. 다만 사과 두 알을 치마에 닦고 있습니다.`,
    choices: [
      ch('나무를 반으로 나누라 한다', { gain: { wood: 2 }, note: '땔감 절반은 성의 몫', say: '도끼를 들자 두 형제가 함께 막아섰습니다. 그걸로 재판은 끝났고, 대신 마른 가지를 바쳤습니다.' }),
      ch('어머니에게 묻는다', { xp: 10, relAll: 4, say: '어머니는 말없이 사과를 한 알씩 쥐여 주었습니다. 형제는 고개를 들지 못했습니다.' }),
      ch('나무를 옮겨 심을 삯을 대신 낸다', { tr: 'generous', cost: { food: 1 }, buff: ['형제의 과수원', '🍎', 'prod.food', 0.22, 30], say: '담이 헐리고, 두 집 사이에 과수원이 생겼습니다.' }),
      ch('판결문을 돌에 새겨 법으로 삼는다', { tr: 'ambitious', cost: { stone: 1.5 }, xp: 15, buff: ['돌에 새긴 법', '⚖️', 'prod', 0.12, 30], say: '첫 번째 법은 이러합니다. "나무를 심은 이에게 먼저 물어라."' }),
    ] }));

  S('bell', 2.4, () => G.day > 40, () => ({
    icon: '🔔', title: '소리 나지 않는 종',
    text: `새로 만든 종이 울리지 않습니다. 종지기 할아버지 요한이 귀를 대고 한참을 듣더니 고개를 끄덕입니다.\n\n"소리가 안 나는 게 아니라, 아직 무슨 소리를 낼지 정하지 못한 겝니다. 무엇을 알리는 종으로 하시렵니까?"`,
    choices: [
      ch('밥때를 알리는 종', { cost: { food: 1 }, buff: ['점심 종소리', '🔔', 'prod', 0.15, 25], say: '첫 종소리에 온 들판이 숟가락을 들고 달려왔습니다.' }),
      ch('위험을 알리는 종', { cost: { stone: 1 }, buff: ['파수의 종', '🔔', 'def', 0.18, 35], say: '종소리가 골짜기 끝까지 닿는 것을 확인하였습니다.' }),
      ch('출정을 알리는 종', { tr: 'warlike', cost: { wood: 1 }, buff: ['출정의 종', '🔔', 'atk', 0.2, 30], say: '낮고 무거운 소리입니다. 요한은 조금 슬퍼 보였습니다.' }),
      ch('전쟁이 끝났음을 알리는 종', { tr: 'peaceful', relAll: 10, xp: 8, say: '아직 한 번도 울리지 않은 종을 보러, 이웃들이 먼 길을 옵니다.', log: ['🔔', '전쟁이 끝나는 날에만 울리기로 한 종이 걸렸다.'] }),
    ] }));

  S('hotspring', 2, null, d => {
    const v = myVillage(d); if (!v) return null;
    return { icon: '♨️', title: '김이 나는 웅덩이',
      text: `${v.name}의 돼지들이 며칠째 집에 돌아오지 않더니, 뒷산의 뜨거운 샘에 나란히 들어앉아 있었습니다. 표정이 몹시 평화롭습니다.\n\n돼지치기가 묻습니다. "저 녀석들을 끌어낼까요, 아니면 저도 들어가도 될까요?"`,
      choices: [
        ch('누구나 쓰는 목욕터로 만든다', { cost: { wood: 2 }, relAll: 5, buff: ['뜨끈한 목욕터', '♨️', 'prod', 0.12, 25], say: '이웃 마을 사람들까지 수건을 들고 옵니다. 돼지 자리도 따로 두었습니다.' }),
        ch('병사들의 쉼터로 삼는다', { cost: { wood: 1 }, buff: ['풀린 어깨', '♨️', 'def', 0.15, 30], say: '훈련대장 그림이 처음으로 콧노래를 불렀습니다.' }),
        ch('돼지들 옆자리에 들어간다', { tr: 'lazy', age: -3, say: '해가 질 때까지 아무도 나오지 않았습니다. 십 년은 젊어진 기분입니다.' }),
      ] };
  });

  S('sculptor', 2, () => mySize() >= 3, () => ({
    icon: '🗿', title: '광장의 빈 받침돌',
    text: `광장 한가운데 받침돌만 있고 석상이 없습니다. 석공들이 누구를 세울지 묻자, 온 마을이 저마다 다른 이름을 댑니다.\n\n대장장이는 창병을, 농부는 소를, 아이들은 회색 고양이를 원합니다. 베르트는 헛기침을 하며 허리를 폅니다.`,
    choices: [
      ch('이름 없는 창병을 세운다', { cost: { stone: 2 }, buff: ['이름 없는 창병', '🗿', 'def', 0.15, 30], say: '병사들이 지날 때마다 석상의 어깨를 툭 치고 갑니다.' }),
      ch('소를 세운다', { cost: { stone: 2 }, buff: ['위대한 소', '🐂', 'prod.food', 0.2, 30], say: '제막식에서 진짜 소가 한참 동안 석상을 바라보았습니다.' }),
      ch('받침돌을 비워 둔다', { relAll: 3, xp: 5, say: '아이들이 날마다 번갈아 올라가 석상이 되었습니다.' }),
      ch('가문의 첫 영주와 그 벗을 세운다', { tr: 'loyal', cost: { stone: 1.5 }, xp: 14, buff: ['두 사람의 석상', '🗿', 'rel', 0.3, 40], say: '두 석상은 서로를 보고 있습니다. 이웃 사절들이 그 앞에서 오래 머뭅니다.' }),
    ] }));

  S('night_market', 2.2, () => G.day > 30, () => ({
    icon: '🏮', title: '달빛 아래의 장터',
    text: `허가 없는 장터가 달밤마다 성 밖에 섭니다. 등불 아래에서 먼 땅의 향료와 노래, 그리고 어느 가문의 것인지 모를 물건들이 오갑니다.\n\n장터의 여주인 세라가 부채를 접습니다. "단속하러 오셨나요, 아니면 구경하러 오셨나요? 구경꾼에게는 꿀떡이 한 개 거저입니다."`,
    choices: [
      ch('허가를 내주고 자릿세를 받는다', { gain: { wood: 3, stone: 3 }, buff: ['달빛 장터', '🏮', 'prod', 0.08, 20], say: '세라가 첫 자릿세를 꿀떡과 함께 가져왔습니다.' }),
      ch('숨은 물건을 거두어들인다', { gain: { wood: 4, stone: 4, food: 4 }, relAll: -5, say: '창고는 찼지만, 달밤의 노래는 이웃 땅으로 옮겨 갔습니다.' }),
      ch('꿀떡을 먹으며 소문을 모은다', { tr: 'cunning', buff: [['장터의 소문', '🏮', 'atk', 0.15, 30]], xp: 8, say: '세 개째 꿀떡에서 적장의 버릇이, 다섯 개째에서 배탈이 나왔습니다.' }),
      ch('몰래 구경만 하고 온다', { tr: 'craven', gain: { food: 3 }, buff: ['몰래 다녀온 밤', '🌙', 'prod', 0.1, 20], say: '아무도 못 알아본 줄 알았지만, 꿀떡 봉투에는 "영주님께"라고 적혀 있었습니다.' }),
    ] }));

  S('school', 2.4, () => mySize() >= 3, () => ({
    icon: '🏫', title: '헛간의 학교',
    text: `베르트의 손녀 안나가 헛간에서 아이들에게 글을 가르치고 있었습니다. 칠판은 문짝이고 분필은 석회 조각입니다.\n\n"글을 읽는 아이가 열둘이 되었어요. 한 명은 벌써 세금 장부의 틀린 곳을 찾았고요. 혼내실 건가요?"`,
    choices: [
      ch('제대로 된 학교를 지어 준다', { cost: { wood: 3, stone: 1 }, xp: 10, buff: ['안나의 학교', '🏫', 'prod', 0.2, 35], say: '첫 수업의 글감은 "우리 영주님의 코"였습니다. 못 본 척하기로 했습니다.', log: ['🏫', '헛간에서 시작한 학교가 지붕과 창문을 얻었다.'] }),
      ch('글 아는 아이들을 서기로 쓴다', { gain: { food: 2 }, buff: ['꼬마 서기들', '✏️', 'build.cost', -0.12, 25], say: '필은 갑자기 생긴 열두 명의 후배에게 염소를 소개했습니다.' }),
      ch('나도 뒷자리에 앉아 배운다', { tr: 'diligent', cost: { wood: 1 }, xp: 12, buff: ['뒷자리의 학생', '📚', 'prod', 0.18, 30], say: '영주는 받아쓰기에서 두 개를 틀렸고, 안나는 봐주지 않았습니다.' }),
    ] }));

  S('new_moon', 2, d => G.day > 45 && house(d, near), d => {
    const t = house(d, near); if (!t) return null;
    return { icon: '🔥', title: '국경의 이상한 불빛',
      text: `그믐밤마다 ${t.name} 쪽 국경에서 불빛이 깜빡입니다. 세 번 길게, 한 번 짧게. 파수병들 사이에 온갖 소문이 돕니다.\n\n훈련대장 그림이 속삭입니다. "신호가 틀림없습니다. 무슨 신호인지는 전혀 모르겠지만, 틀림없습니다."`,
      choices: [
        ch('병사들을 몰래 보내 본다', { odds: { p: 0.6, win: { gain: { stone: 3, food: 3 }, say: '밀수꾼의 배였습니다. 그들은 짐을 두고 노를 저어 달아났습니다.' }, lose: { rel: [t, -12], say: '저쪽 파수병의 고장 난 등불이었습니다. 서로 몹시 놀랐습니다.' } } }),
        ch(`${t.name}에 알리고 함께 살핀다`, { cost: { food: 1 }, rel: [t, 14], say: '두 가문의 병사들은 덤불 속에서 도시락을 나누어 먹었습니다. 불빛은 반딧불이였습니다.' }),
        ch('국경의 문을 모두 닫아건다', { tr: 'paranoid', build: ['wall', 1], rel: [t, -4], say: '불빛의 정체는 끝내 몰랐지만, 덕분에 담이 한 뼘 높아졌습니다.' }),
        ch('횃불로 똑같이 신호를 보낸다', { tr: 'ambitious', rel: [t, 5], units: { archer: men(4) }, say: '이튿날 새벽, 주인을 찾던 유랑 궁수들이 찾아왔습니다. "부르셨습니까?"' }),
      ] };
  });

  S('snow_lantern', 2.4, () => season() === 3, () => ({
    icon: '⛄', title: '성벽을 지키는 눈사람',
    text: `아이들이 밤새 성벽 위에 눈사람 서른 개를 만들었습니다. 저마다 냄비 투구를 쓰고 빗자루 창을 들었습니다. 멀리서 보면 영락없는 수비대입니다.\n\n요리장 마르타가 외칩니다. "다 좋은데, 내 냄비로는 뭘 끓이라는 거야!"`,
    choices: [
      ch('눈사람 부대를 그대로 둔다', { cost: { food: 1 }, buff: ['눈사람 수비대', '⛄', 'def', 0.2, 20], say: '적의 정찰병이 수비대가 두 배로 늘었다고 보고했답니다.' }),
      ch('눈싸움 대회를 연다', { cost: { food: 1.5 }, relAll: 4, buff: ['눈싸움의 기억', '❄️', 'atk', 0.12, 25], say: '우승은 마르타였습니다. 냄비를 되찾으려는 의지가 남달랐습니다.' }),
      ch('난로 앞에서 창밖으로 응원한다', { tr: 'lazy', gain: { food: 2 }, buff: ['따뜻한 창가', '🔥', 'prod', 0.1, 20], say: '창문을 열라는 아이들의 외침은 못 들은 것으로 하였습니다.' }),
    ] }));

  S('old_soldier', 2.6, () => G.stats.won > 0 && G.day > 40, () => ({
    icon: '🌙', title: '밤마다 켜지는 등',
    text: `훈련대장 그림의 방에는 밤마다 등이 켜져 있습니다. 문틈으로 보니, 떠나보낸 병사들의 이름을 한 줄씩 옮겨 적고 있습니다.\n\n"잊을까 봐 그럽니다. 저까지 잊으면 이 녀석들이 있었다는 걸 아무도 모르니까요."`,
    choices: [
      ch('이름을 새길 돌을 세운다', { cost: { stone: 2.5 }, buff: ['이름이 새겨진 돌', '🕯️', 'def', 0.18, 40], xp: 10, say: '그날 밤, 그림의 방에 처음으로 등이 일찍 꺼졌습니다.', log: ['🕯️', '떠나보낸 병사들의 이름을 돌에 새겨 성문 곁에 세웠다.'] }),
      ch('곁에 앉아 함께 적는다', { loss: { wood: 0.5 }, buff: ['함께 적은 이름', '✒️', 'atk', 0.12, 30], say: '아는 이름이 나올 때마다, 그림은 짧은 이야기를 하나씩 들려주었습니다.' }),
      ch('다시는 한 줄도 늘리지 않겠다고 약속한다', { tr: 'peaceful', relAll: 7, age: -1, say: '그림은 오래 말이 없다가, 공책을 덮고 고개를 숙였습니다.' }),
    ] }));

  return { later, addBuff, days, fixTrait: addTrait };
})();
