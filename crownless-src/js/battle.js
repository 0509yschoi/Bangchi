'use strict';
// =====================================================
//  왕관 없는 땅 - 전투 장면 (전술 세 합)
//  돌격 > 사격 > 방진 > 돌격. 세 합의 결과가 우리 전투력에 곱해집니다 (0.85 ~ 1.25)
//  밖에서 쓰는 것: Battle.open(army), Battle.auto(army), Battle.busy(), Battle.simulate({...})
// =====================================================
const Battle = (() => {
  const TAC = {
    charge: { name: '돌격', beats: 'shot',   unit: 'cav',    tells: ['적 기병이 말에 올라탑니다', '적이 돌격 나팔을 불려고 합니다', '적의 맨 앞줄이 달릴 준비를 합니다'] },
    guard:  { name: '방어', beats: 'charge', unit: 'spear',  tells: ['적이 방패를 나란히 세웁니다', '적 창병이 바짝 붙어 섭니다', '적이 앞에 말뚝을 박습니다'] },
    shot:   { name: '사격', beats: 'guard',  unit: 'archer', tells: ['적 궁병이 활을 듭니다', '적 궁병이 화살통을 챙깁니다', '적 궁병이 거리를 재고 있습니다'] },
  };
  const KEYS = Object.keys(TAC), ROUNDS = 3;
  const counterOf = k => KEYS.find(x => TAC[x].beats === k);
  // 속임수: 뻔한 맞수를 잡아먹는 전술이 나옵니다. 보인 전술이 이기는 전술과 같습니다
  const bluffOf = shown => TAC[shown].beats;
  const GAIN = { win: 0.13, tie: 0.01, lose: -0.1 }, UNIT_GAIN = 0.03, MIN = 0.7, MAX = 1.42;
  const GUESS = { win: 0.5, tie: 0.2, lose: 0.3 };   // 남은 합의 승산을 어림할 때
  const NARR = {
    win: { charge: '적이 활을 쏘기 전에 덮쳤습니다', guard: '적의 돌격을 막아 냈습니다', shot: '막고만 있는 적에게 화살을 퍼부었습니다' },
    lose: { charge: '우리 돌격이 적의 방어에 막혔습니다', guard: '막고만 있다가 적의 화살에 당했습니다', shot: '활을 쏘기 전에 적이 덮쳤습니다' },
    tie: { charge: '양쪽이 함께 돌격해 맞부딪쳤습니다', guard: '양쪽 모두 막기만 했습니다', shot: '양쪽이 서로 활을 쏘았습니다' },
  };
  const VERDICT = { win: '성공', tie: '비김', lose: '실패' };
  let S = null;   // 지금 전투. 저장하지 않으므로 새로 열면 처음부터 다시 합니다

  const total = u => UNIT_KEYS.reduce((s, k) => s + ((u && u[k]) || 0), 0);
  const share = (u, k) => (total(u) ? (u[TAC[k].unit] || 0) / total(u) : 0);
  const sound = n => { if (typeof Sfx !== 'undefined') guard('sfx', () => Sfx.play(n)); };
  const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 계산 (화면 없이도 돕니다) ----------
  const judge = (mine, foe) => (mine === foe ? 'tie' : TAC[mine].beats === foe ? 'win' : 'lose');
  function tacticMul(units, picks, foes) {
    let m = 1;
    picks.forEach((p, i) => { const r = judge(p, foes[i]); m += GAIN[r] + (r === 'win' ? UNIT_GAIN * share(units, p) : 0); });
    return clamp(m, MIN, MAX);
  }
  function oddsOf(ratio, mul, left) {
    let p = 0;
    const walk = (m, n, w) => { if (!n) { if (ratio * clamp(m, MIN, MAX) > 1) p += w; return; } for (const k in GUESS) walk(m + GAIN[k], n - 1, w * GUESS[k]); };
    walk(mul, left, 1);
    return left ? clamp(p, 0.01, 0.99) : p;
  }
  // 상대가 무엇을 하고 무엇을 하는 척할지. traits 가 없으면 주인 없는 땅
  function planFoe(units, traits) {
    const has = k => (traits || []).includes(k);
    const w = { charge: 0.5 + share(units, 'charge'), guard: 0.5 + share(units, 'guard') * 0.7, shot: 0.5 + share(units, 'shot') };
    if (has('brave') || has('warlike')) w.charge += 0.7;
    if (has('craven') || has('peaceful') || has('paranoid')) w.guard += 0.6;
    if (has('cunning') || has('greedy')) w.shot += 0.3;
    const doubt = !traits ? 0.2 : has('cunning') ? 0.65 : has('paranoid') ? 0.5 : has('loyal') ? 0.12 : has('brave') ? 0.25 : 0.35;
    return Array.from({ length: ROUNDS }, () => {
      const real = weightedPick(KEYS.map(k => [k, w[k]]));
      const odd = chance(doubt), bluff = !chance(odd ? 0.45 : 0.9);
      const shown = bluff ? counterOf(real) : real;
      return { real, shown, odd, bluff, tell: pick(TAC[shown].tells) };
    });
  }
  function simulate(o) {
    const mine = o.side === 'def' ? o.def : o.att, picks = o.picks || [], foes = o.foes || [];
    const tac = tacticMul(mine, picks, foes) * (o.skill || 1), base = o.mul || { att: 1, def: 1 };
    const mul = o.side === 'def' ? { att: base.att, def: base.def * tac } : { att: base.att * tac, def: base.def };
    const r = battle(o.att, o.def, o.wall || 0, mul);
    return { tac, marks: picks.map((p, i) => judge(p, foes[i])), r, win: o.side === 'def' ? !r.attWin : r.attWin };
  }

  // ---------- 싸울 필요가 없어진 전투 ----------
  function settled(a) {
    const v = G.villages[a.to];
    if (!T(a.owner).alive || v.owner === a.owner) return true;
    if (v.owner >= 0 && (!atWar(a.owner, v.owner) || sameAlliance(a.owner, v.owner))) return true;
    return a.owner !== G.playerId && v.owner !== G.playerId;
  }
  // settled 이면 resolveArmy 가 다시 줄에 세우지 않습니다. 그래도 고리는 잠시 풀어 둡니다
  function dismiss(a) {
    G.battles = G.battles.filter(x => x !== a);
    const hook = G.battleHook;
    G.battleHook = false;
    try { resolveArmy(a); } finally { G.battleHook = hook; }
    markDirty();
  }
  function powers(a) {
    const v = G.villages[a.to], r = battle(a.units, v.units, v.b.wall, baseMul(a.owner, v.owner, v, a));
    return a.owner === G.playerId ? { me: r.A, foe: r.D } : { me: r.D, foe: r.A };
  }
  function lopsided(a) {
    const v = G.villages[a.to], p = powers(a), ratio = p.me / Math.max(0.01, p.foe);
    return !total(v.units) || total(a.units) + total(v.units) < 8 || ratio * MIN > 1 || ratio * MAX < 1;   // 전술로는 뒤집히지 않는 싸움은 바로 끝냅니다
  }

  // ---------- 끝맺음 ----------
  function settle(a, tac) {
    const res = finishBattle(a, tac);
    if (!res.win) {
      const lost = res.attId === G.playerId ? res.r.attLost : res.r.defLost, back = {};
      for (const k of UNIT_KEYS) back[k] = Math.ceil((lost[k] || 0) / 2);
      G.rally = total(back) ? { id: a.id, units: back, day: G.day, x: res.v.x, y: res.v.y, name: res.v.name, used: false } : null;
    }
    sound(res.win ? 'win' : 'lose');
    markDirty();
    if (typeof saveGame === 'function') saveGame();
    return res;
  }
  // 장면 없이 바로. 알림은 연대기 기록이 띄워 줍니다
  function auto(a) {
    if (!G.battles.includes(a)) return null;
    if (settled(a)) { dismiss(a); return null; }
    return settle(a);
  }

  // ---------- 여닫기 ----------
  const busy = () => !!S && S.g === G && !S.closed && UI.modal === 'battle';
  function open(a) {
    if (!G || G.over || !a || !G.battles.includes(a) || UI.modal) return false;
    if (settled(a)) { dismiss(a); return 'settled'; }
    if (S && S.g === G && S.a === a && !S.fin) { mount(); next(); return 'scene'; }   // 창만 닫혔던 전투는 이어서
    if (G.autoBattle) { auto(a); return 'auto'; }
    const quick = lopsided(a);
    S = makeState(a);
    if (quick) {
      S.fin = true; S.res = settle(a);
      if (S.res.win || (!S.attack && total(S.mine) < 8)) { S = null; return 'quick'; }   // 빈 성이 넘어간 일은 알림으로 충분합니다
      mount(); result(); return 'quick';
    }
    mount(); sound('horn');
    S.phase = 'intro';
    say('두 군대가 마주 섰습니다.', `${S.foe.title}`);
    later(1000, next);
    return 'scene';
  }
  function makeState(a) {
    const v = G.villages[a.to], att = T(a.owner), def = v.owner >= 0 ? T(v.owner) : null, attack = a.owner === G.playerId;
    const foeT = attack ? def : att, me = player();
    const foe = foeT ? { tribe: foeT, name: foeT.name, title: leaderTitle(foeT), lord: leaderName(foeT.leader), traits: foeT.leader.traits }
      : { tribe: { color: '#75614a', emoji: '⚑' }, name: '빈 땅', title: `${v.name}의 수비대`, lord: '수비대', traits: null };
    const oInfo = fn => (typeof Officers !== 'undefined' && typeof Officers[fn] === 'function' ? guard('officer', () => Officers[fn](attack ? a : v), null) : null);
    const officer = attack ? (a.officer != null ? oInfo('battleInfo') : null) : oInfo('defenderInfo');   // 방어 때는 그 영지에 머무는 가신
    return { g: G, a, v, attack, me, foe, officer, wall: v.b.wall, p: powers(a),
      mine: { ...(attack ? a.units : v.units) }, theirs: { ...(attack ? v.units : a.units) },
      plan: planFoe(attack ? v.units : a.units, foe.traits), picks: [], marks: [], skill: 1, skillUsed: false, fin: false, phase: '' };
  }
  function later(ms, fn) {
    const s = S;
    setTimeout(() => { if (S === s && busy() && s.root.isConnected) guard('battle', fn); }, calm() ? Math.min(ms, 500) : ms);
  }

  // ---------- 그림 ----------
  const FIG = `
    <g id="bt-spear"><path class="bt-limb" d="M-3,0 L-1.5,-9 M4,0 L2,-9"/><path class="bt-wood" d="M8,-1 L12,-37"/><path class="bt-steel" d="M12.6,-43 L15,-36 L9.6,-36.6Z"/>
      <path class="bt-coat" d="M-5,-20 Q0,-23 5,-20 L6.5,-7.5 L-6.5,-7.5Z"/><circle class="bt-skin" cx="0.5" cy="-25" r="4"/><path class="bt-steel" d="M-4.4,-24.4 A5,5.4 0 0 1 5.4,-24.4 L5.4,-23 H3.4 V-24.4Z"/>
      <path class="bt-shield" d="M2,-20 H12 V-13 Q12,-7 7,-4.5 Q2,-7 2,-13Z"/><path class="bt-trim" d="M7,-19 V-6 M3,-14.5 H11"/></g>
    <g id="bt-archer"><path class="bt-limb" d="M-4,0 L-1.5,-9 M4,0 L2,-9"/><path class="bt-wood" d="M-7,-24 L-4,-11" style="stroke-width:3.4"/>
      <path class="bt-coat" d="M-4.6,-20 Q0,-23 4.6,-20 L6,-7 L-6,-7Z"/><path class="bt-trim" d="M-5.4,-12 H5.6"/><circle class="bt-skin" cx="1" cy="-25" r="3.8"/><path class="bt-coat" d="M-4.2,-20.5 Q-5.5,-30.5 1.6,-30.2 Q5,-29.6 5,-26.6 Q0,-27.4 -0.6,-21Z"/>
      <path class="bt-limb" d="M1,-18 L10,-18" style="stroke-width:2.2"/><path class="bt-bow" d="M9,-30 Q17.5,-18 9,-6"/><path class="bt-string" d="M9,-30 L3,-18 L9,-6 M3,-18 H16"/></g>
    <g id="bt-cav"><path class="bt-horse" d="M-12,-17 Q-20,-16 -18,-5 Q-15,-9 -13,-12Z"/><path class="bt-limb bt-hl" d="M-9,-9 L-12,-4 L-11,0 M-5,-9 L-4,0 M6,-9 L5,0 M10,-10 L14,-5 L13,0"/>
      <path class="bt-horse" d="M-13,-15 Q-13,-21 -5,-21 H5 Q10,-23 13.5,-32 L15,-35 L17,-32 Q23,-28 25,-23.5 Q24,-20.5 21,-22 L17.5,-23.5 Q16.5,-12 11,-8.5 Q0,-6 -10,-8.5 Q-13,-10 -13,-15Z"/>
      <path class="bt-coat" d="M-11.5,-20 Q-2,-22.5 7,-20.5 L9,-8.5 Q-2,-5 -12,-8.5Z"/><path class="bt-coat" d="M-5,-33 Q-1,-35.5 3,-33 L4,-20 L-5,-20Z"/><circle class="bt-skin" cx="-0.5" cy="-37.5" r="3.7"/><path class="bt-steel" d="M-5,-37 A4.6,5 0 0 1 4.2,-37 L4.2,-35.6 H2.2 V-37Z"/>
      <path class="bt-limb" d="M0,-20 L4,-10" style="stroke-width:2.6"/><path class="bt-wood" d="M-9,-25 L26,-34"/><path class="bt-steel" d="M32,-35.6 L25.4,-36 L26.4,-31.8Z"/></g>`;
  const FIG_KEY = { charge: 'cav', guard: 'spear', shot: 'archer' };
  const icon = k => `<svg class="bt-ic" viewBox="-20 -45 54 47" aria-hidden="true"><use href="#bt-${FIG_KEY[k]}"/></svg>`;
  function figures(units) {
    const n = total(units), show = Math.min(14, n), out = [];
    if (!n) return out;
    const parts = UNIT_KEYS.filter(k => units[k]).map(k => ({ k, x: units[k] / n * show }));
    parts.forEach(p => { p.n = Math.max(1, Math.floor(p.x)); });
    let left = show - parts.reduce((s, p) => s + p.n, 0);
    parts.sort((a, b) => (b.x - b.n) - (a.x - a.n));
    for (let i = 0; left > 0; i++, left--) parts[i % parts.length].n++;
    for (const k of ['cav', 'spear', 'archer']) { const p = parts.find(q => q.k === k); if (p) for (let i = 0; i < p.n; i++) out.push(k); }
    return out.slice(0, 14);
  }
  function troops(units, side, walled, top) {
    const rows = walled ? [top + 2, top + 11, top + 20] : [134, 158, 183];
    const list = figures(units).map((k, i) => {
      const c = Math.floor(i / 3), r = [1, 2, 0][i % 3];
      return { k, x: 130 - c * 25 - (r === 0 ? 10 : r === 2 ? 4 : 0), y: rows[r], s: (walled ? 0.82 : 0.86) + r * 0.09, i };
    }).sort((a, b) => a.y - b.y);
    return list.map(u => `<g transform="translate(${side ? 360 - u.x : u.x} ${u.y}) scale(${side ? -u.s : u.s} ${u.s})"><g class="bt-u" data-i="${u.i}" data-k="${u.k}" style="--d:${(u.i % 5) * 40}ms"><ellipse class="bt-shadow" rx="${u.k === 'cav' ? 17 : 9}" ry="2.6"/><g class="bt-bob"><use href="#bt-${u.k}"/></g></g></g>`).join('');
  }
  function flag(t, side, y) {
    const x = side ? 336 : 24;
    return `<g transform="translate(${x} ${y})"><g class="bt-flag"><path class="bt-pole" d="M0,0 V-66"/><path class="bt-cloth" fill="${t.color}" d="${side ? 'M0,-65 H-30 L-23,-52 L-30,-39 H0Z' : 'M0,-65 H30 L23,-52 L30,-39 H0Z'}"/><text class="bt-sig" x="${side ? -12 : 12}" y="-51.5">${t.emoji}\uFE0E</text></g></g>`;
  }
  function wallSvg(side, lvl, top) {
    let m = ''; for (let x = 0; x < 130; x += 19) m += `<rect x="${x}" y="${top - 8}" width="11" height="9"/>`;
    let b = ''; for (let y = top + 11, r = 0; y < 200; y += 11, r++) { b += `M0,${y} H132 `; for (let x = r % 2 ? 12 : 24; x < 132; x += 26) b += `M${x},${y} v-11 `; }
    const t = top - 24;
    return `<g ${side ? 'transform="translate(360 0) scale(-1 1)"' : ''} class="bt-wall">${m}<rect x="-4" y="${top}" width="140" height="${204 - top}"/><path class="bt-brick" d="${b}"/>
      <rect x="126" y="${t}" width="32" height="${204 - t}"/><rect x="123" y="${t - 9}" width="9" height="11"/><rect x="137.5" y="${t - 9}" width="9" height="11"/><rect x="152" y="${t - 9}" width="9" height="11"/><path class="bt-slit" d="M142,${t + 13} v13 M142,${t + 48} v13"/></g>`;
  }
  const SKY = [['#c9b183', '#e9d6a6', '#9aa05e'], ['#a8806a', '#eec78a', '#9a9550'], ['#7f5a4c', '#e0a05c', '#a5803f'], ['#68707c', '#cbbfae', '#cfc8b6']];
  function sceneSvg() {
    const c = SKY[Math.floor((G.day % YEAR_DAYS) / SEASON_DAYS)] || SKY[0], wl = S.wall > 0, top = 152 - Math.min(S.wall, 6) * 4, defSide = S.attack ? 1 : 0;
    const side = i => `<g class="bt-side s${i}" style="color:${(i ? S.foe.tribe : S.me).color}">${flag(i ? S.foe.tribe : S.me, i, wl && i === defSide ? top + 4 : 150)}${troops(i ? S.theirs : S.mine, i, wl && i === defSide, top)}</g>`;
    return `<svg class="bt-scene" viewBox="0 0 360 200" role="img" aria-label="전투 장면"><defs>${FIG}<linearGradient id="bt-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".62" stop-color="${c[1]}"/></linearGradient></defs>
      <rect width="360" height="200" fill="url(#bt-sky)"/><circle cx="196" cy="74" r="20" fill="#fbe7b4" opacity=".75"/>
      <path d="M0,104 L42,74 L78,98 L122,66 L170,102 L216,78 L262,104 L306,70 L360,100 V130 H0Z" fill="#6d5a49" opacity=".38"/>
      <path d="M0,112 Q90,96 180,110 T360,106 V200 H0Z" fill="${c[2]}"/><path d="M0,138 Q120,126 230,140 T360,136 V200 H0Z" fill="#3a2a18" opacity=".12"/>
      <path class="bt-grass" d="M160,150 l2,-6 l2,6 M196,170 l2,-7 l2,7 M172,190 l2,-6 l2,6 M206,146 l2,-5 l2,5"/>
      ${side(defSide)}${wl ? wallSvg(defSide, S.wall, top) : ''}${side(1 - defSide)}<g class="bt-fx"></g></svg>`;
  }
  const who = (t, name, n, side) => `<div class="bt-who s${side}">${shieldSvg(t, 'sm')}<div><b>${esc(name)}</b><span>병력 <i>${n}</i></span></div></div>`;
  function mount() {
    const v = S.v, o = S.officer;
    openModal(`<div class="bt" id="bt">
      <div class="bt-title">${esc(v.name)} ${S.attack ? '공격' : '방어'}${v.id === G.throne ? ' <small>왕관이 걸린 전투</small>' : ''}</div>
      <div class="bt-heads">${who(S.me, leaderName(S.me.leader), total(S.mine), 0)}<div class="bt-odds"><small>이길 확률</small><b></b></div>${who(S.foe.tribe, S.foe.lord, total(S.theirs), 1)}</div>
      <div class="bt-bar" style="--l:${S.me.color};--r:${S.foe.tribe.color}"><i></i></div>
      <div class="bt-stage">${sceneSvg()}<div class="bt-tag s0"></div><div class="bt-tag s1"></div><div class="bt-stamp"></div><div class="bt-cut"></div></div>
      <div class="bt-low"><div class="bt-say" aria-live="polite"></div>
        <div class="bt-tacs">${KEYS.map(k => `<button class="btn bt-tac" data-t="${k}" disabled>${icon(k)}<b>${TAC[k].name}</b><span class="up">${j(TAC[TAC[k].beats].name, '을')} 이김</span><span class="dn">${TAC[counterOf(k)].name}에 짐</span>${share(S.mine, k) >= 0.3 ? `<em>${UNITS[TAC[k].unit].name}이 많아 유리</em>` : ''}</button>`).join('')}</div>
        ${o && o.skill ? `<button class="btn bt-skill" ${S.skillUsed ? 'data-used="1"' : ''} disabled><span class="bt-oic">${art(o.icon)}</span><span><b>${esc(o.skill.name)}</b><small>${esc(o.name)} · ${esc(o.skill.desc || '')}</small></span></button>` : ''}
        <div class="bt-foot"><span class="bt-pips" aria-label="지난 전술 결과"></span><button class="btn bt-skip">바로 끝내기</button></div></div></div>`, 'battle');
    S.root = $('#bt');
    S.root.addEventListener('click', onClick);
    refresh();
  }
  const art = i => (String(i || '').trim()[0] === '<' ? i : esc(i || '⚔'));
  const q = sel => S.root.querySelector(sel);
  const qa = sel => [...S.root.querySelectorAll(sel)];
  function say(main, sub, cls) { q('.bt-say').className = 'bt-say ' + (cls || ''); q('.bt-say').innerHTML = `<b>${esc(main)}</b><span>${sub || ''}</span>`; }
  const curMul = () => tacticMul(S.mine, S.picks, S.plan.map(p => p.real)) * S.skill;
  function refresh() {
    const m = curMul(), left = ROUNDS - S.picks.length, me = S.p.me * m, o = S.fin ? (S.res.win ? 1 : 0) : oddsOf(S.p.me * S.skill / Math.max(0.01, S.p.foe), m / S.skill, left);
    const el = q('.bt-odds b'), pct = Math.round(o * 100), was = +el.dataset.p;
    el.textContent = pct + '%'; el.dataset.p = pct;
    el.className = pct >= 65 ? 'hi' : pct >= 35 ? 'mid' : 'lo';
    if (el.dataset.seen && was !== pct && !calm() && el.animate) el.animate([{ transform: 'scale(1.45)' }, { transform: 'none' }], 420);
    el.dataset.seen = 1;
    q('.bt-bar i').style.width = clamp(me / (me + S.p.foe) * 100, 6, 94) + '%';
    q('.bt-pips').innerHTML = Array.from({ length: ROUNDS }, (_, i) => `<i class="${S.marks[i] || ''}">${S.marks[i] ? VERDICT[S.marks[i]] : i + 1 + '차'}</i>`).join('');
  }
  function lock(on) {
    qa('.bt-tac').forEach(b => { b.disabled = on; });
    const k = q('.bt-skill'); if (k) k.disabled = on || S.skillUsed;
  }

  // ---------- 흐름 ----------
  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled || !busy()) return;
    if (b.classList.contains('bt-tac')) choose(b.dataset.t, b);
    else if (b.classList.contains('bt-skill')) useSkill();
    else if (b.classList.contains('bt-skip')) finish(true);
    else if (b.classList.contains('bt-ok')) { S.closed = true; closeModal(); S = null; }
  }
  function next() {
    if (S.fin) return;
    refresh();
    if (S.picks.length >= ROUNDS) return finish();
    const p = S.plan[S.picks.length];
    S.phase = 'choose';
    qa('.bt-tag').forEach(t => t.classList.remove('on'));
    q('.bt-stamp').className = 'bt-stamp';
    say(p.tell + '.', p.odd ? `의심스러움: ${TAC[p.shown].name}인 척 <u>${TAC[bluffOf(p.shown)].name}</u>할 수 있음` : `거의 확실: <u>${TAC[p.shown].name}</u>`, p.odd ? 'odd' : 'sure');
    qa('.bt-tac').forEach(b => b.classList.remove('on'));
    lock(false);
  }
  function choose(k, btn) {
    if (S.phase !== 'choose' || !TAC[k]) return;
    S.phase = 'act';
    const p = S.plan[S.picks.length], r = judge(k, p.real);
    S.picks.push(k); S.marks.push(r);   // 창이 닫혀도 이 합은 이미 정해졌습니다
    lock(true); btn.classList.add('on'); sound('tap');
    [k, p.real].forEach((t, i) => { const el = q('.bt-tag.s' + i); el.textContent = TAC[t].name; el.className = `bt-tag s${i} on`; });
    say(p.bluff ? '적의 속임수였습니다!' : '적이 예상대로 움직였습니다.', `우리 ${TAC[k].name}, 적 ${TAC[p.real].name}`);
    act(0, k, p.real); act(1, p.real, k);
    later(k === 'charge' || p.real === 'charge' ? 560 : 760, () => {
      sound('clash'); hit(k, p.real);
      thin(0, r === 'lose' ? 2 : r === 'tie' ? 1 : 0); thin(1, r === 'win' ? 2 : r === 'tie' ? 1 : 0);
    });
    later(1050, () => {
      const st = q('.bt-stamp'); st.textContent = r === 'win' ? '성공!' : r === 'lose' ? '실패' : '비김'; st.className = 'bt-stamp on ' + r;
      say(NARR[r][k] + '.', r === 'win' ? '우리 전투력이 올랐습니다' : r === 'lose' ? '우리 전투력이 떨어졌습니다' : '전투력이 거의 그대로입니다', r);
      refresh();
    });
    later(2150, next);
  }
  function useSkill() {
    if (S.phase !== 'choose' || S.skillUsed || !S.officer) return;
    const o = S.officer;
    S.phase = 'skill'; S.skillUsed = true; S.skill = clamp(+o.skill.mul || 1, 1, 1.5);
    lock(true); sound('horn');
    const c = q('.bt-cut');
    c.innerHTML = `<div class="bt-band"><span>${art(o.icon)}</span><div><small>${esc(o.name)}</small><b>${esc(o.skill.name)}</b></div></div>`;
    c.className = 'bt-cut on';
    q('.bt-skill').dataset.used = 1;
    bob(0);
    later(1150, () => { c.className = 'bt-cut'; next(); });
  }
  function finish(fast) {
    if (S.fin) return;
    S.fin = true; S.phase = 'end';
    const m = curMul(), a = S.a;
    lock(true); q('.bt-skip').disabled = true;
    if (settled(a) || !G.battles.includes(a)) { if (G.battles.includes(a)) dismiss(a); S.closed = true; closeModal(); return; }
    S.res = settle(a, S.attack ? { att: m, def: 1 } : { att: 1, def: m });
    S.mul = m;
    if (fast || calm()) return result();
    say('마지막 공격입니다!', '모든 병사가 한꺼번에 맞붙습니다');
    qa('.bt-tag').forEach(t => t.classList.remove('on')); q('.bt-stamp').className = 'bt-stamp';
    act(0, 'charge', 'charge'); act(1, 'charge', 'charge'); sound('march');
    later(560, () => { sound('clash'); hit('charge', 'charge'); });
    later(1050, () => { rout(S.res.win ? 1 : 0); bob(S.res.win ? 0 : 1); });
    later(1900, result);
  }

  // ---------- 움직임 ----------
  const live = i => qa(`.bt-side.s${i} .bt-u:not(.gone)`);
  function act(i, k, other) {
    const far = k === 'charge' ? (other === 'charge' ? 58 : 82) : k === 'guard' ? 14 : 0;
    live(i).forEach(u => { u.style.transform = `translateX(${far}px)`; u.classList.toggle('guard', k === 'guard'); });
    if (k === 'charge') sound('march');
    if (k === 'shot') volley(i);
    later(1200, () => live(i).forEach(u => { u.style.transform = ''; u.classList.remove('guard'); }));
  }
  const NS = 'http://www.w3.org/2000/svg';
  function sprite(html) { const g = document.createElementNS(NS, 'g'); g.innerHTML = html; q('.bt-fx').appendChild(g); return g; }
  function volley(i) {
    if (calm()) return;
    for (let n = 0; n < 16; n++) {
      const dir = i ? -1 : 1, x0 = (i ? 300 : 60) + rnd(-34, 34), y0 = 122 + rnd(-6, 22), x1 = (i ? 85 : 275) + rnd(-52, 52), y1 = 150 + rnd(-16, 34), h = rnd(70, 105);
      const g = sprite('<path class="bt-arrow" d="M-9,0 H8"/><path class="bt-tip" d="M13,0 L6,-3 V3Z"/><path class="bt-feather" d="M-5,0 L-8,-2.6 H-13 L-10,0 L-13,2.6 H-8Z"/>'), fr = [];
      for (let t = 0; t <= 8; t++) {
        const f = t / 8, dx = x1 - x0, dy = y1 - y0 - 4 * h * (1 - 2 * f);
        fr.push({ transform: `translate(${x0 + dx * f}px,${y0 + (y1 - y0) * f - 4 * h * f * (1 - f)}px) rotate(${Math.atan2(dy, dx) * 180 / Math.PI}deg)`, opacity: t === 8 ? 0.6 : 1 });
      }
      g.style.opacity = 0;
      g.animate(fr, { duration: 640, delay: 60 + n * 14, easing: 'linear' }).onfinish = () => g.remove();
    }
  }
  function hit(mine, foe) {
    if (calm()) return;
    const melee = mine === 'charge' || foe === 'charge';
    const x = mine === foe || !melee ? 180 : mine === 'charge' ? 212 : 148, spots = melee ? [x] : [mine === 'shot' ? 275 : null, foe === 'shot' ? 85 : null].filter(v => v);
    for (const cx of spots) for (let n = 0; n < (melee ? 12 : 7); n++) {
      const g = sprite(n < (melee ? 4 : 0) ? '<path class="bt-spark" d="M0,-11 L2,-2 L11,0 L2,2 L0,11 L-2,2 L-11,0 L-2,-2Z"/>' : `<circle class="bt-dust" r="${rnd(5, 10)}"/>`);
      const sx = cx + rnd(-26, 26), sy = 158 + rnd(-24, 24);
      g.animate([{ transform: `translate(${sx}px,${sy}px) scale(.3)`, opacity: 1 }, { transform: `translate(${sx + rnd(-26, 26)}px,${sy - rnd(8, 34)}px) scale(1.6)`, opacity: 0 }], { duration: rnd(420, 760), easing: 'ease-out', fill: 'forwards' }).onfinish = () => g.remove();
    }
    if (melee) q('.bt-stage').animate([0, -5, 5, -4, 3, 0].map(d => ({ transform: `translate(${d}px,${-d / 2}px)` })), 320);
  }
  function thin(i, n) { const l = live(i); for (const u of shuffle(l).slice(0, Math.min(n, Math.max(0, l.length - 2)))) u.classList.add('gone'); }
  function rout(i) { live(i).forEach(u => u.classList.add('gone')); q(`.bt-side.s${i} .bt-flag`).classList.add('fall'); }
  function bob(i) { qa(`.bt-side.s${i}`).forEach(s => { s.classList.remove('cheer'); s.getBoundingClientRect(); s.classList.add('cheer'); }); }

  // ---------- 결과 ----------
  function result() {
    const r = S.res, win = r.win, atk = S.attack, mineLost = atk ? r.r.attLost : r.r.defLost, foeLost = atk ? r.r.defLost : r.r.attLost, nm = S.v.name;
    S.phase = 'result';
    rout(win ? 1 : 0); bob(win ? 0 : 1); refresh();
    if (r.conquered && S.wall) sprite(`<g transform="translate(${atk ? 218 : 142} ${120 - Math.min(S.wall, 6) * 4}) scale(.8)">${flag(atk ? S.me : S.foe.tribe, atk ? 1 : 0, 0).replace(/translate\(\d+ 0\)/, 'translate(0 0)')}</g>`);
    qa('.bt-tag').forEach(t => t.classList.remove('on'));
    const st = q('.bt-stamp'); st.textContent = win ? '승리' : '패배'; st.className = 'bt-stamp on end ' + (win ? 'win' : 'lose');
    let line;
    if (atk) line = !win ? `${j(nm, '을')} 공격했지만 졌습니다.` : r.conquered ? `${j(nm, '을')} 점령했습니다.` : `얻은 전리품 ${resStr(r.loot || {})}`;
    else line = win ? `${j(nm, '을')} 지켜 냈습니다.` : r.conquered ? `${j(nm, '을')} 적에게 빼앗겼습니다.` : `빼앗긴 자원 ${resStr(r.loot || {})}`;
    const w = S.marks.filter(m => m === 'win').length, l = S.marks.filter(m => m === 'lose').length, pct = Math.round(((S.mul || 1) - 1) * 100);
    const loss = (t, had, u) => `<div><small>${t} 손실</small><b>${total(u)}<i> / ${had}</i></b><span>${unitsStr(u)}</span></div>`;
    const ad = !win && G.rally && G.rally.id === S.a.id && typeof adBtn === 'function' ? guard('ad', () => adBtn('battle_rally', { data: { id: S.a.id } }), '') || '' : '';
    q('.bt-low').innerHTML = `<div class="bt-line ${win ? 'win' : 'lose'}">${esc(line)}</div>
      <div class="bt-loss">${loss('아군', total(S.mine), mineLost)}${loss('적군', total(S.theirs), foeLost)}</div>
      ${S.marks.length ? `<div class="bt-sum">전술 ${w}승 ${S.marks.length - w - l}무 ${l}패${S.skillUsed ? ', 가신 기술 사용' : ''} · 우리 전투력 ${pct >= 0 ? '+' : '-'}${Math.abs(pct)}%</div>` : ''}
      ${ad ? `<div class="bt-ad">${ad}</div>` : ''}<button class="btn primary big bt-ok" disabled>확인</button>`;
    // 맡기기를 두 번 누르다 결과를 지나치지 않게 잠깐 잠가 둡니다
    const ok = q('.bt-ok'); setTimeout(() => { ok.disabled = false; if (ok.isConnected) ok.focus({ preventScroll: true }); }, 450);
  }

  // ---------- 끼워 넣기 ----------
  registerDefaults(g => {
    g.autoBattle = !!g.autoBattle;
    if (g.rally === undefined) g.rally = null;
    if (typeof document !== 'undefined') g.battleHook = true;
  });
  const autoText = () => `전투 화면 ${G.autoBattle ? '꺼짐: 결과만 바로 봅니다' : '켜짐: 전술을 직접 고릅니다'}`;
  registerCard('menu', () => (G ? `<button class="btn bt-auto" data-act="battle:auto" aria-pressed="${!G.autoBattle}">${autoText()}</button>` : ''), 40);
  registerAct('battle:auto', () => {
    G.autoBattle = !G.autoBattle;
    document.querySelectorAll('[data-act="battle:auto"]').forEach(b => { b.textContent = autoText(); b.setAttribute('aria-pressed', !G.autoBattle); });
    markDirty();
  });
  const canRally = ds => !!(G && !G.over && G.rally && !G.rally.used && G.day - G.rally.day <= 30 && (!ds || ds.id == null || +ds.id === G.rally.id) && tribeVillages(G.playerId).length);
  registerAd('battle_rally', {
    label: () => '잃은 병사 절반 되찾기', perGame: 3, can: canRally,
    reward: ds => {
      if (!canRally(ds)) return;
      const y = G.rally, home = capital(G.playerId) || nearestOwnVillage(G.playerId, y);
      y.used = true;
      addUnits(home.units, y.units);   // 주둔 한도를 넘어도 받아 줍니다
      log('🏳️', `${y.name}에서 잃은 병사 일부가 ${j(home.name, '으로')} 돌아왔다. (${unitsStr(y.units)})`, 'battle', 2, [G.playerId]);
      const box = typeof document !== 'undefined' && document.querySelector('.bt-ad');
      if (box) box.innerHTML = `<div class="bt-back">${esc(home.name)}에 병사들이 돌아왔습니다. ${unitsStr(y.units)}</div>`;
      if (typeof saveGame === 'function') saveGame();
      markDirty();
    },
  });
  // 장면을 끈 사람도 병사를 되찾을 수 있게 영지 목록에 한 번 띄웁니다
  registerCard('overview', () => {
    if (!canRally() || typeof adBtn !== 'function') return '';
    const b = adBtn('battle_rally', { data: { id: G.rally.id } });
    return b ? `<div class="card note bt-rally"><h3>잃은 병사 되찾기</h3><p class="small">${esc(G.rally.name)} 전투에서 잃은 병사의 절반을 되찾을 수 있습니다. 돌아올 병사: ${unitsStr(G.rally.units)}</p>${b}</div>` : '';
  }, 30);

  return { open, auto, busy, simulate, planFoe, oddsOf, lopsided };
})();
