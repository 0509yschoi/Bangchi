(globalThis.PV = globalThis.PV || {}).miracle = '51dc3765';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 여신의 기적: 원정마다 고르는 카드.
   이번 원정에서 스테이지를 깨 나가면 셋 중 하나를 고른다. 재소환하면 모두 사라지고 처음부터 다시 고른다.
   세이브는 S.mir = { n: 이번 원정에서 받은 고르기 수, pend: 기다리는 고르기 수, lv: {기적: 레벨}, offer: 지금 보여 주는 카드, rr: 다시 뽑았는가,
                     ex: 광고로 한 장 더 고르는 중인가(1), 이미 썼는가(2), took: 이번 고르기에서 이미 고른 카드, auto: 알아서 고르기, seen: 처음 창을 봤는가 } */
(function (G) {
  'use strict';
  const D = G.D, U = G.U, B = G.B;

  // ------------------------------------------------------------ 자료
  const FAM = {
    bolt: { name: '번개', col: '#8fdcff', dark: '#173246', icon: 'ic_sk_chain', aw: '천둥의 심판', cd: 8, pct: 5, desc: '8초마다 벼락이 화면의 적 모두를 내리쳐요. 공격력의 500% 피해' },
    fire: { name: '불꽃', col: '#ff9d5c', dark: '#43200f', icon: 'ic_sk_fireball', aw: '불사조', cd: 7, pct: 4.5, desc: '7초마다 불사조가 화면을 가로질러요. 닿는 적에게 공격력의 450% 피해' },
    light: { name: '빛', col: '#ffe48a', dark: '#3f3412', icon: 'ic_sk_ray', aw: '여신의 눈길', cd: 9, pct: 7, desc: '9초마다 빛기둥이 맨 앞의 적에게 공격력의 700% 피해를 주고 체력을 15% 채워요' },
    dark: { name: '그림자', col: '#c79bff', dark: '#2b1a43', icon: 'ic_sk_blink', aw: '그림자 군단', cd: 7, pct: 1.6, desc: '7초마다 그림자 넷이 튀어나와 저마다 공격력의 160%로 적을 베어요' },
  };
  const FAMS = Object.keys(FAM), NEED = 3, MAX = 3;
  const p = U.pct;
  // v = 레벨마다의 값, d(v) = 설명
  const M = {
    chain: { f: 'bolt', name: '번개 사슬', icon: 'ic_sk_chain', v: [[2, 0.5], [3, 0.7], [4, 0.9]], d: (v) => '치명타가 터지면 번개가 적 ' + v[0] + '명에게 튀어요. 공격력의 ' + p(v[1]) + ' 피해' },
    storm: { f: 'bolt', name: '먹구름', icon: 'ic_sk_tornado', v: [[5, 2.5], [4, 2.8], [3, 3]], d: (v) => v[0] + '초마다 맨 앞의 적에게 벼락이 떨어져요. 공격력의 ' + p(v[1]) + ' 피해' },
    swift: { f: 'bolt', name: '번개 걸음', icon: 'ic_sk_dash', v: [0.08, 0.14, 0.2], d: (v) => '공격 속도가 ' + p(v) + ' 빨라져요' },
    spark: { f: 'bolt', name: '정전기', icon: 'ic_st_agi', v: [[25, 1], [20, 1.3], [16, 1.6]], d: (v) => '적을 ' + v[0] + '번 때릴 때마다 전기가 터져 화면의 적 모두에게 공격력의 ' + p(v[1]) + ' 피해' },
    shock: { f: 'bolt', name: '마비 번개', icon: 'ic_sk_haste', v: [0.08, 0.12, 0.16], d: (v) => '기본 공격이 ' + p(v) + ' 확률로 적을 1초 동안 멈춰요. 보스는 0.5초' },
    charge: { f: 'bolt', name: '충전', icon: 'ic_rl_lamp', v: [0.3, 0.5, 0.7], d: (v) => '적을 쓰러뜨릴 때마다 스킬 대기 시간이 ' + v + '초씩 줄어요' },
    blast: { f: 'fire', name: '불씨 폭발', icon: 'ic_sk_meteor', v: [0.8, 1.2, 1.7], d: (v) => '쓰러진 적이 폭발해 둘레의 적에게 공격력의 ' + p(v) + ' 피해' },
    wave: { f: 'fire', name: '불꽃 파도', icon: 'ic_sk_fireball', v: [0.8, 1.2, 1.6], d: (v) => '네 번째 휘두를 때마다 불꽃이 적을 모두 꿰뚫어요. 공격력의 ' + p(v) + ' 피해' },
    burn: { f: 'fire', name: '타오르는 검', icon: 'ic_st_fire', v: [0.25, 0.4, 0.55], d: (v) => '기본 공격에 맞은 적이 3초 동안 불타요. 1초마다 공격력의 ' + p(v) + ' 피해' },
    rage: { f: 'fire', name: '전투 열기', icon: 'ic_sk_berserk', v: [0.12, 0.2, 0.3], d: (v) => '공격력이 ' + p(v) + ' 올라요' },
    ember: { f: 'fire', name: '마지막 불꽃', icon: 'ic_rl_lantern', v: [0.25, 0.4, 0.6], d: (v) => '체력이 절반 아래면 주는 피해가 ' + p(v) + ' 늘어요' },
    giant: { f: 'fire', name: '거인 사냥', icon: 'ic_st_str', v: [0.15, 0.27, 0.4], d: (v) => '보스에게 주는 피해가 ' + p(v) + ' 늘어요' },
    orb: { f: 'light', name: '빛의 고리', icon: 'ic_sk_ray', v: [1, 2, 3], d: (v) => '기사 둘레를 도는 빛 ' + v + '개가 1초마다 가까운 적을 때려요. 하나에 공격력의 50% 피해' },
    save: { f: 'light', name: '여신의 손', icon: 'ui_heart_full', v: [0.3, 0.5, 0.7], d: (v) => '전투마다 한 번, 쓰러질 순간에 체력 ' + p(v) + '로 다시 일어나요' },
    touch: { f: 'light', name: '따뜻한 손길', icon: 'em_heart', v: [[0.3, 0.01], [0.5, 0.015], [0.8, 0.02]], d: (v) => '화면을 누르면 빛이 한 번 더 때려요. 공격력의 ' + p(v[0]) + ' 피해, 체력 ' + p(v[1]) + ' 회복' },
    guard: { f: 'light', name: '빛의 보호막', icon: 'ic_shield', v: [12, 9, 6], d: (v) => v + '초마다 보호막이 생겨 공격을 한 번 막아요' },
    dew: { f: 'light', name: '새벽 이슬', icon: 'ic_sk_heal', v: [0.02, 0.03, 0.045], d: (v) => '적을 쓰러뜨릴 때마다 체력을 ' + p(v) + ' 채워요' },
    luck: { f: 'light', name: '행운의 길', icon: 'ic_gold_big', v: [0.12, 0.2, 0.3], d: (v) => '골드와 경험치를 ' + p(v) + ' 더 얻어요' },
    reaper: { f: 'dark', name: '사신의 낫', icon: 'ic_sk_strike', v: [[0.1, 0.03], [0.14, 0.05], [0.18, 0.07]], d: (v) => '체력이 ' + p(v[0]) + ' 아래인 적을 바로 쓰러뜨려요. 보스는 ' + p(v[1]) },
    clone: { f: 'dark', name: '그림자 분신', icon: 'ic_sk_blink', v: [0.2, 0.3, 0.4], d: (v) => '분신이 기본 공격을 따라 해요. 원래 피해의 ' + p(v) },
    echo: { f: 'dark', name: '메아리 화살', icon: 'ic_sk_spear', v: [0.25, 0.4, 0.55], d: (v) => '동료의 공격이 ' + p(v) + ' 확률로 한 번 더 맞아요' },
    vital: { f: 'dark', name: '급소 찌르기', icon: 'ic_st_crit', v: [0.05, 0.08, 0.12], d: (v) => '치명타 확률이 ' + p(v) + ' 올라요' },
    soul: { f: 'dark', name: '영혼 수확', icon: 'ic_sk_poison', v: [0.02, 0.03, 0.045], d: (v) => '적을 쓰러뜨리면 6초 동안 피해 +' + p(v) + '. 다섯 번까지 쌓여요' },
    first: { f: 'dark', name: '첫 일격', icon: 'ic_st_critd', v: [0.4, 0.7, 1], d: (v) => '체력이 90% 넘게 남은 적에게 주는 피해가 ' + p(v) + ' 늘어요' },
  };
  const ORDER = Object.keys(M);
  D.MIRACLES = M; D.MIR_FAM = FAM;

  const Mir = (G.Mir = {});
  /** 이번 원정에서 스테이지를 c개 깼을 때까지 받는 고르기 수: 3, 6, 10, 그 뒤로 5마다 */
  Mir.due = (c) => (c >= 3 ? 1 : 0) + (c >= 6 ? 1 : 0) + (c >= 10 ? 1 + Math.floor((c - 10) / 5) : 0);

  // ------------------------------------------------------------ 상태
  let checked = null, on = {}, awake = {};      // checked: 확인을 마친 S.mir, on: 가진 기적의 지금 값, awake: 깨어난 갈래
  const int = (x, a, b) => (Number.isFinite(+x) ? U.clamp(Math.floor(+x), a, b) : a);
  function st() {
    const S = G.S;
    if (checked && checked === S.mir) return checked;
    const due = Mir.due((S.rb.best || 1) - 1), o = S.mir;
    if (!o || typeof o !== 'object' || Array.isArray(o)) S.mir = { n: due, pend: Math.min(3, due), lv: {}, offer: [], rr: 0, ex: 0, took: '', auto: false, seen: false };
    else {
      // 손으로 고친 코드나 어긋난 세이브도 멈추지 않게 모양을 맞춘다
      const lv = {};
      if (o.lv && typeof o.lv === 'object') ORDER.forEach((k) => { const n = int(o.lv[k], 0, MAX); if (n) lv[k] = n; });
      o.lv = lv; o.n = int(o.n, 0, 1e6); o.pend = int(o.pend, 0, ORDER.length * MAX);
      o.offer = Array.isArray(o.offer) ? o.offer.filter((k, i, a) => ORDER.indexOf(k) >= 0 && a.indexOf(k) === i && (lv[k] || 0) < MAX).slice(0, 3) : [];
      o.rr = o.rr ? 1 : 0; o.ex = int(o.ex, 0, 2); o.took = M[o.took] ? o.took : ''; o.auto = !!o.auto; o.seen = !!o.seen;
    }
    checked = S.mir;
    refresh();
    return S.mir;
  }
  Mir.state = st;
  function refresh() {
    const lv = G.S.mir.lv;
    on = {}; awake = {};
    ORDER.forEach((k) => { if (lv[k]) on[k] = M[k].v[lv[k] - 1]; });
    FAMS.forEach((f) => { if (famCount(f) >= NEED) awake[f] = true; });
  }
  const famCount = (f) => ORDER.reduce((n, k) => n + (M[k].f === f && G.S.mir.lv[k] ? 1 : 0), 0);
  Mir.count = () => { const lv = st().lv; return Object.keys(lv).length; };
  Mir.awake = (f) => { st(); return !!awake[f]; };

  function open(k) { return (G.S.mir.lv[k] || 0) < MAX; }
  /** 이미 고른 갈래와 카드가 조금 더 잘 나온다 */
  function draw() {
    const pool = ORDER.filter(open), out = [];
    while (out.length < 3 && pool.length) {
      const w = pool.map((k) => 1 + 0.35 * Math.min(3, famCount(M[k].f)) + (G.S.mir.lv[k] ? 0.5 : 0));
      out.push(pool.splice(U.weighted(w), 1)[0]);
    }
    return out;
  }
  function ensureOffer() {
    const m = st();
    if (m.pend > 0 && !m.offer.length) { m.offer = draw(); m.rr = 0; m.ex = 0; m.took = ''; if (!m.offer.length) m.pend = 0; }
    return m.offer;
  }
  /** 지금 보여 주는 카드 하나를 고른다 */
  Mir.pick = function (k) {
    const m = st(), i = m.offer.indexOf(k);
    if (m.pend <= 0 || i < 0 || !open(k)) return null;
    const f = M[k].f, was = !!awake[f];
    m.lv[k] = (m.lv[k] || 0) + 1;
    if (m.ex === 1 && !m.took && m.offer.length > 1) { m.took = k; m.offer.splice(i, 1); }      // 광고로 얻은 한 장이 남았다
    else { m.pend--; m.offer = []; m.rr = 0; m.ex = 0; m.took = ''; }
    refresh(); G.calc();
    G.count('miracle');
    const r = { k, lv: m.lv[k], awake: !was && awake[f] ? f : null };
    G.emit('miracle', r);
    return r;
  };
  Mir.reroll = function () { const m = st(); if (m.pend <= 0 || m.rr || m.took || !m.offer.length) return false; m.rr = 1; m.offer = draw(); return true; };
  /** 알아서 하나 고른다: 곧 깨어날 갈래, 이미 가진 갈래 차례로. 고른 결과나 null */
  Mir.autoPick = function () {
    const m = st();
    if (!ensureOffer().length) return null;
    const score = (k) => { const n = famCount(M[k].f), own = m.lv[k] || 0; return (!own && n < NEED ? n * 2 : 0) + own + Math.random(); };
    const best = m.offer.slice().sort((a, b) => score(b) - score(a))[0];
    return Mir.pick(best);
  };

  G.calcHooks.push((rel, x) => {
    if (!G.S.mir && !(G.S.rb && G.S.rb.best > 3)) return;
    st();
    if (on.rage) x.atkMul *= 1 + on.rage;
    if (on.swift) rel.aspd += on.swift;
    if (on.giant) rel.boss += on.giant;
    if (on.vital) x.critC += on.vital;
    if (on.luck) { x.goldMul *= 1 + on.luck; x.expMul *= 1 + on.luck; }
  });
  G.on('stageclear', () => {
    const m = st(), due = Mir.due(G.S.rb.best - 1);
    if (due <= m.n) return;
    m.pend += due - m.n; m.n = due;
    if (ensureOffer().length && !m.auto) { B.sfx('page'); G.emit('miracleReady'); }
  });
  G.on('rebirth', () => {
    const o = st();
    G.S.mir = { n: 0, pend: 0, lv: {}, offer: [], rr: 0, ex: 0, took: '', auto: o.auto, seen: o.seen };
    checked = G.S.mir; clearRun(); refresh(); G.calc();
    if (G.UI && G.UI.modalKey === 'miracle') G.UI.closeModal(true);
  });

  // ------------------------------------------------------------ 전투
  // 기적이 준 피해에는 opt.mir를 달고, 그 피해로는 다른 기적이 다시 터지지 않는다 (불씨 폭발만 이어진다: 적은 한 번만 쓰러지므로 끝이 있다)
  const T = { storm: 0, orb: 0, guard: 0, chain: 0, burn: 0, soul: 0, soulN: 0, hits: 0, fam: {}, saved: false, clone: 9, ang: 0, bird: null, ghosts: [] };
  function clearRun() { T.saved = false; T.soul = 0; T.soulN = 0; T.hits = 0; T.bird = null; T.ghosts = []; T.clone = 9; FAMS.forEach((f) => { T.fam[f] = FAM[f].cd * 0.5; }); }
  clearRun();
  const seen = () => B.aliveMobs().filter(B.onScreen);
  const deal = (m, mul, col, style) => B.hurtMob(m, B.heroDamage(mul), { mir: true, quiet: true, color: col, style: style || 'ally' });
  /** 하늘에서 떨어지는 벼락 */
  function skyBolt(m, wide) {
    if (!B.fxOn) return;
    const c = B.mobCenter(m), pts = [[c[0] + U.rand(-14, 14), B.top]], n = 7;
    for (let i = 1; i < n; i++) pts.push([U.lerp(pts[0][0], c[0], i / n) + U.rand(-6, 6), U.lerp(B.top, c[1], i / n)]);
    pts.push(c);
    B.addFx({ k: 'bolt', pts, life: 0.28, color: FAM.bolt.col });
    B.addFx({ k: 'ring', x: c[0], y: m.y - 2, r0: 3, r1: wide ? 24 : 16, life: 0.3, color: FAM.bolt.col });
  }

  B.hook('dmg', (o) => {
    const m = o.m, h = B.hero;
    let k = 1;
    if (on.ember && h.hp < G.C.hp * 0.5) k += on.ember;
    if (on.first && m.hp > m.maxHp * 0.9) k += on.first;
    if (on.soul && T.soul > 0) k += on.soul * T.soulN;
    if (k !== 1) o.d.dmg *= k;
    if (on.reaper && !(B.dg && B.dg.type === 'raid')) {
      const left = m.hp - o.d.dmg;
      if (left > 0 && left <= m.maxHp * on.reaper[m.boss ? 1 : 0]) {
        o.d.dmg = m.hp;
        const c = B.mobCenter(m);
        B.addFx({ k: 'slash', x: c[0], y: c[1], life: 0.28, big: true, color: FAM.dark.col });
        B.text(c[0], c[1] - 16, '처형!', 'item');
      }
    }
  });
  B.hook('hit', (o) => {
    if (o.opt.mir) return;
    const m = o.m;
    if (on.chain && o.d.crit && T.chain <= 0) {
      T.chain = 0.4;
      let a = B.mobCenter(m);
      seen().filter((x) => x !== m || B.mobs.length === 1).slice(0, on.chain[0]).forEach((x) => {
        const c = B.mobCenter(x), mid = [(a[0] + c[0]) / 2 + U.rand(-5, 5), (a[1] + c[1]) / 2 - U.rand(4, 12)];
        B.addFx({ k: 'bolt', pts: [a, mid, c], life: 0.26, color: FAM.bolt.col });
        deal(x, on.chain[1], FAM.bolt.col); a = c;
      });
    }
    if (on.spark && ++T.hits >= on.spark[0]) {
      T.hits = 0;
      B.addFx({ k: 'ring', x: B.hero.x + 24, y: B.hero.y - 8, r0: 6, r1: 80, life: 0.4, color: FAM.bolt.col });
      seen().forEach((x) => deal(x, on.spark[1], FAM.bolt.col)); B.sfx('zap');
    }
    // 동료가 쏜 것만 (여신의 손길도 같은 글씨를 쓰지만 색이 다르다)
    if (on.echo && o.opt.style === 'ally' && o.opt.color !== '#fff3a0' && Math.random() < on.echo) {
      const dmg = o.d.dmg;
      B.after(0.14, () => { const x = m.state !== 'dead' ? m : B.frontMob(); if (!x || !B.onScreen(x)) return; const c = B.mobCenter(x);
        B.addFx({ k: 'slash', x: c[0], y: c[1], life: 0.16, color: FAM.dark.col }); B.hurtMob(x, { dmg, crit: false }, { mir: true, quiet: true, style: 'ally', color: FAM.dark.col }); });
    }
  });
  B.hook('swing', (o) => {
    const m = o.m, h = B.hero;
    if (on.shock && m.state !== 'dead' && Math.random() < on.shock) { m.freezeT = Math.max(m.freezeT, m.boss ? 0.5 : 1); B.text(m.x, m.y - m.h * m.scale - 10, '마비', 'item'); }
    if (on.burn && m.state !== 'dead') m.mirBurn = 3;
    if (on.wave && o.n % 4 === 0) {
      B.addFx({ k: 'beam', x: h.x + 8, y: h.y - 9, life: 0.22, color: FAM.fire.col });
      seen().forEach((x) => { const c = B.mobCenter(x); B.addFx({ k: 'spr', frames: ['fx_flame0', 'fx_flame1', 'fx_flame2'], x: c[0], y: c[1], scale: 1, life: 0.28, fps: 12, add: true }); deal(x, on.wave, FAM.fire.col); });
      B.sfx('fire');
    }
    if (on.clone) {
      T.clone = 0;
      const dmg = o.d.dmg * on.clone;
      B.after(0.12, () => { const x = m.state !== 'dead' ? m : B.frontMob(); if (!x || x.x - h.x > 60) return; const c = B.mobCenter(x);
        B.addFx({ k: 'slash', x: c[0] - 2, y: c[1] - 3, life: 0.18, color: FAM.dark.col }); B.hurtMob(x, { dmg, crit: false }, { mir: true, quiet: true, noSpark: true, style: 'ally', color: FAM.dark.col }); });
    }
  });
  B.hook('kill', (m) => {
    const h = B.hero;
    if (on.charge) for (const k in B.cd) if (B.cd[k] > 0) B.cd[k] = Math.max(0, B.cd[k] - on.charge);
    if (on.dew && h.state !== 'dead') h.hp = Math.min(G.C.hp, h.hp + G.C.hp * on.dew);
    if (on.soul) { T.soul = 6; T.soulN = Math.min(5, T.soulN + 1); }
    if (on.blast) {
      const c = B.mobCenter(m), x0 = m.x;
      B.after(0.08, () => {
        const list = seen().filter((x) => Math.abs(x.x - x0) <= 30);
        B.addFx({ k: 'spr', frames: ['fx_fcloud0', 'fx_fcloud1', 'fx_fcloud2'], x: c[0], y: c[1], scale: 1.1, life: 0.32, fps: 10, add: true });
        B.addFx({ k: 'ring', x: c[0], y: c[1], r0: 3, r1: 28, life: 0.26, color: FAM.fire.col });
        list.forEach((x) => deal(x, on.blast, FAM.fire.col));
      });
    }
  });
  B.hook('tap', (o) => {
    if (!on.touch) return;
    const h = B.hero;
    h.hp = Math.min(G.C.hp, h.hp + G.C.hp * on.touch[1]);
    if (o.m && o.m.state !== 'dead') deal(o.m, on.touch[0], FAM.light.col);
  });
  B.hook('heroHurt', (o) => {
    if (!on.guard || T.guard > 0 || !(o.dmg > 0)) return;
    T.guard = on.guard; o.dmg = 0;
    const h = B.hero;
    B.text(h.x, h.y - 28, '막음!', 'heal'); B.addFx({ k: 'ring', x: h.x, y: h.y - 10, r0: 12, r1: 24, life: 0.3, color: FAM.light.col }); B.stars(h.x + 8, h.y - 12, 5, FAM.light.col);
  });
  B.hook('heroDown', (o) => {
    if (!on.save || T.saved || o.save > 0) return;
    T.saved = true; o.save = on.save;
    const h = B.hero;
    B.addFx({ k: 'pillar', x: h.x, y: h.y, life: 0.8 }); B.addFx({ k: 'ring', x: h.x, y: h.y - 8, r0: 4, r1: 44, life: 0.5, color: FAM.light.col });
    B.flash = Math.max(B.flash, 0.2); B.text(h.x, h.y - 40, '여신의 손이 일으켜요', 'rare'); B.sfx('heal');
  });
  B.hook('bossStart', () => { T.saved = false; });
  G.on('stage', () => { T.saved = false; });

  B.hook('tick', (dt) => {
    const m = G.S.mir;
    if (!m || checked !== m) { if (m || (G.S.rb && G.S.rb.best > 3)) st(); return; }
    if (T.chain > 0) T.chain -= dt;
    if (T.guard > 0) T.guard -= dt;
    if (T.soul > 0) { T.soul -= dt; if (T.soul <= 0) T.soulN = 0; }
    T.clone += dt; T.ang += dt * 3.2;
    for (let i = T.ghosts.length - 1; i >= 0; i--) { T.ghosts[i].t += dt; if (T.ghosts[i].t > 0.45) T.ghosts.splice(i, 1); }
    if (T.bird) bird(dt);
    if (on.burn) {
      T.burn -= dt;
      if (T.burn <= 0) {
        T.burn = 0.5;
        for (const x of B.mobs.slice()) if (x.mirBurn > 0 && x.state !== 'dead') { x.mirBurn -= 0.5; const c = B.mobCenter(x); B.addFx({ k: 'spr', frames: ['fx_flame0', 'fx_flame1', 'fx_flame2'], x: c[0] + U.rand(-3, 3), y: c[1], scale: 0.6, life: 0.35, fps: 9, add: true });
          B.hurtMob(x, B.heroDamage(on.burn * 0.5), { mir: true, quiet: true, noSpark: true, style: 'poison', color: FAM.fire.col }); }
      }
    }
    if (B.hero.state === 'dead') return;
    const front = B.frontMob();
    if (!front || !B.onScreen(front)) return;
    if (on.storm) { T.storm -= dt; if (T.storm <= 0) { T.storm = on.storm[0]; skyBolt(front); deal(front, on.storm[1], FAM.bolt.col); B.sfx('zap'); } }
    if (on.orb) { T.orb -= dt; if (T.orb <= 0) { T.orb = 1; seen().filter((x) => x.x - B.hero.x < 62).slice(0, on.orb).forEach((x, i, l) => { for (let n = i; n < on.orb; n += l.length) if (x.state !== 'dead') deal(x, 0.5, FAM.light.col); }); } }
    for (let i = 0; i < FAMS.length; i++) {
      const f = FAMS[i];
      if (!awake[f]) continue;
      T.fam[f] -= dt;
      if (T.fam[f] <= 0) { T.fam[f] = FAM[f].cd; AWAKE[f](front); }
    }
  });

  const AWAKE = {
    bolt() {
      B.flash = Math.max(B.flash, 0.14); B.shake = Math.max(B.shake, 0.25); B.sfx('zap');
      seen().forEach((m, i) => B.after(i * 0.05, () => { if (m.state === 'dead') return; skyBolt(m, true); deal(m, FAM.bolt.pct, FAM.bolt.col, 'crit'); }));
    },
    fire() { T.bird = { x: -20, t: 0, hit: [] }; B.sfx('fire'); },
    light(front) {
      const h = B.hero;
      for (let i = -1; i < 2; i++) B.addFx({ k: 'pillar', x: front.x + i * 5, y: front.y, life: 0.7 - Math.abs(i) * 0.15 });
      B.addFx({ k: 'ring', x: front.x, y: front.y - 4, r0: 4, r1: 40, life: 0.5, color: FAM.light.col });
      B.addFx({ k: 'pillar', x: h.x, y: h.y, life: 0.5, thin: true });
      B.shake = Math.max(B.shake, 0.2); B.sfx('heal');
      deal(front, FAM.light.pct, FAM.light.col, 'crit');
      h.hp = Math.min(G.C.hp, h.hp + G.C.hp * 0.15);
    },
    dark() {
      B.sfx('wind');
      for (let i = 0; i < 4; i++) B.after(i * 0.11, () => {
        const l = seen(); if (!l.length) return;
        const m = l[i % l.length], c = B.mobCenter(m);
        if (B.fxOn) T.ghosts.push({ x0: B.hero.x - 10, x1: m.x + 12, y: m.y, t: 0 });
        B.addFx({ k: 'slash', x: c[0], y: c[1], life: 0.24, big: true, color: FAM.dark.col });
        deal(m, FAM.dark.pct, FAM.dark.col);
      });
    },
  };
  function bird(dt) {
    const b = T.bird;
    b.t += dt; b.x += 210 * dt;
    B.addFx({ k: 'part', x: b.x - 8, y: B.hero.y - 16 + U.rand(-8, 8), vx: -30, vy: U.rand(-10, 20), g: 20, life: 0.5, color: U.pick(['#ffd23f', '#ff8a3c', '#ff5a3c']), size: 2 });
    for (const m of seen()) if (m.x <= b.x + 6 && b.hit.indexOf(m) < 0) {
      b.hit.push(m);
      const c = B.mobCenter(m);
      B.addFx({ k: 'spr', frames: ['fx_fcloud0', 'fx_fcloud1', 'fx_fcloud2'], x: c[0], y: c[1], scale: 1.3, life: 0.35, fps: 9, add: true });
      deal(m, FAM.fire.pct, FAM.fire.col, 'crit');
    }
    if (b.x > B.viewW + 30) T.bird = null;
  }

  // ------------------------------------------------------------ 전투 화면에 그리기
  function layer(ctx) {
    if (!G.S.mir || B.attracting) return;
    const R = G.R, h = B.hero;
    if (h.state !== 'dead') {
      if (on.clone && T.clone < 0.4) R.spr(G.heroSkin() + '_run_f' + (Math.floor(B.t * 12) % 4), h.x + 7, h.y - 13, 1, 0, 0.4 * (1 - T.clone / 0.4));
      if (on.guard && T.guard <= 0) {
        ctx.save(); ctx.globalAlpha = 0.5 + 0.15 * Math.sin(B.t * 3); ctx.strokeStyle = FAM.light.col; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(h.x, h.y - 10, 12, 15, 0, 0, 6.29); ctx.stroke();
        ctx.globalAlpha *= 0.22; ctx.fillStyle = FAM.light.col; ctx.fill(); ctx.restore();
      }
      if (on.orb) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < on.orb; i++) {
          const a = T.ang + i * 6.283 / on.orb, x = h.x + Math.cos(a) * 21, y = h.y - 9 + Math.sin(a) * 8;
          const g = ctx.createRadialGradient(x, y, 0, x, y, 6); g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(1, 'rgba(255,210,90,0)');
          ctx.fillStyle = g; ctx.fillRect(x - 6, y - 6, 12, 12);
          ctx.fillStyle = '#fffbe0'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
        }
        ctx.restore();
      }
    }
    for (const g of T.ghosts) { const k = Math.min(1, g.t / 0.16), a = 0.7 * (1 - g.t / 0.45);
      for (let i = 0; i < 3; i++) R.spr(G.heroSkin() + '_run_f' + i, U.lerp(g.x0, g.x1, Math.max(0, k - i * 0.16)), g.y - 13, 1, 0, a / (i + 1)); }
    if (T.bird) phoenix(ctx, T.bird);
  }
  // 불사조: 날개를 퍼덕이는 도트 새
  const BIRD = [
    ['....................', '......r.............', '.....rro............', '....rroo............', '...rrooy............', '..rrrooyy...........', '...rroooyyy..yy.....', 'r...rroooyyyyyyww...', 'rrr..rooooyyyywwkyy.', '.rrroooooyyyywwwy...', 'rrr..rooooyyyyy.....', 'r......roooyy.......', '....................'],
    ['....................', '....................', '....................', '....................', '....................', '.............yy.....', 'r........yyyyyyww...', 'rrr..rooooyyyywwkyy.', '.rrroooooyyyywwwy...', 'rrr..rooooyyyyy.....', 'r...rrooooyy........', '..rrrooooy..........', '...rrroo............'],
  ];
  const BCOL = { r: '#e8432e', o: '#ff8a2a', y: '#ffd23f', w: '#fff6c8', k: '#5a1a10' };
  function phoenix(ctx, b) {
    const f = BIRD[Math.floor(b.t * 9) % 2], s = 2, x0 = Math.round(b.x) - 20, y0 = Math.round(B.hero.y - 32 + Math.sin(b.t * 6) * 2);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(b.x, y0 + 14, 2, b.x, y0 + 14, 30); g.addColorStop(0, 'rgba(255,150,40,.55)'); g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g; ctx.fillRect(b.x - 30, y0 - 16, 60, 60); ctx.restore();
    f.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const c = BCOL[row[x]]; if (c) { ctx.fillStyle = c; ctx.fillRect(x0 + x * s, y0 + y * s, s, s); } } });
  }

  // ------------------------------------------------------------ 화면
  let chip = null, sig = '', calm = 0;
  const pips = (n, max) => { let h = '<i class="mpips">'; for (let i = 0; i < max; i++) h += '<b' + (i < n ? ' class="on"' : '') + '></b>'; return h + '</i>'; };
  const famStyle = (f) => ' style="--mc:' + FAM[f].col + ';--md:' + FAM[f].dark + '"';
  /** 고르는 카드 한 장 */
  function card(k) {
    const d = M[k], lv = G.S.mir.lv[k] || 0, f = FAM[d.f], n = famCount(d.f), last = !lv && n === NEED - 1;
    return '<button class="mircard"' + famStyle(d.f) + ' data-act="mirPick" data-arg="' + k + '"><span class="mico">' + G.UI.ibox(d.icon, 40) + '</span>' +
      '<span class="mtxt"><span class="mname"><b>' + d.name + '</b><em>' + (lv ? 'Lv.' + lv + ' ▶ ' + (lv + 1) : '새 기적') + '</em></span>' +
      '<span class="mdesc">' + d.d(d.v[lv]) + '</span>' +
      '<span class="mfam">' + f.name + ' ' + pips(Math.min(NEED, n), NEED) + (last ? '<u>고르면 ' + f.aw + ' 각성</u>' : awake[d.f] ? '<u>각성함</u>' : '') + '</span></span></button>';
  }
  function pickBody() {
    const m = st(), first = !m.seen || !Object.keys(m.lv).length;
    return (first ? '<div class="cnote mirnote"><p><b>' + G.UI.esc(G.S.heroName) + '</b>여신님, 하늘에서 카드가 내려왔어요! 골라 주시면 이번 원정 내내 힘이 될게요.</p></div>' : '') +
      '<p class="mirhint">' + (m.took ? '<b>' + M[m.took].name + '</b> 획득! 한 장 더 고르세요' : m.ex === 1 ? '이번에는 두 장을 고를 수 있어요' : '셋 중 하나를 고르세요. 재소환하면 사라져요') + (m.pend > 1 ? ' <em>남은 고르기 ' + m.pend + '</em>' : '') + '</p>' +
      '<div class="mircards">' + m.offer.map(card).join('') + '</div>';
  }
  function pickFoot() {
    const m = st();
    return '<button class="btn gray' + (m.rr || m.took ? ' cant' : '') + '" data-act="mirReroll">' + (m.rr ? '다시 뽑음' : '다시 뽑기 (1회)') + '</button>' +
      (!m.ex && m.offer.length > 1 ? G.Ads.btn('miracle', '', '한 장 더 고르기') : '');
  }
  function openPick() {
    const UI = G.UI;
    if (!ensureOffer().length) return openOwned();
    UI.modal({ key: 'miracle', title: '여신의 기적', cls: 'mirmodal', body: pickBody(), foot: pickFoot(), render: () => { if (!ensureOffer().length) return openOwned(); document.getElementById('mbody').innerHTML = pickBody(); const ft = document.getElementById('mfoot'); if (ft) ft.innerHTML = pickFoot(); } });
    st().seen = true;
  }
  function ownedBody() {
    const m = st();
    let h = '<div class="mirauto"><span>알아서 고르기<small>기적을 고를 때가 되면 저절로 골라요</small></span><button class="btn sm ' + (m.auto ? 'green' : 'gray') + '" data-act="mirAuto">' + (m.auto ? '켜짐' : '꺼짐') + '</button></div>';
    FAMS.forEach((f) => {
      const F = FAM[f], own = ORDER.filter((k) => M[k].f === f && m.lv[k]), n = Math.min(NEED, own.length);
      h += '<div class="mirfam' + (awake[f] ? ' awake' : '') + '"' + famStyle(f) + '><div class="mfhead"><b>' + F.name + '</b>' + pips(n, NEED) + '<em>' + F.aw + (awake[f] ? ' 각성' : '') + '</em></div><p class="mfdesc">' + (awake[f] ? '' : '서로 다른 ' + F.name + ' 기적 ' + NEED + '장을 모으면: ') + F.desc + '</p>' +
        own.map((k) => '<div class="mirown">' + G.UI.ibox(M[k].icon, 28) + '<span><b>' + M[k].name + '</b> <em>Lv.' + m.lv[k] + '</em><small>' + M[k].d(M[k].v[m.lv[k] - 1]) + '</small></span></div>').join('') + '</div>';
    });
    return h;
  }
  function openOwned() {
    const next = nextAt();
    G.UI.modal({ key: 'miracle', title: '이번 원정의 기적', cls: 'mirmodal', body: '<p class="mirhint">다음 기적은 <b>' + D.stageLabel(next) + '</b> 클리어 뒤에 와요</p>' + ownedBody(),
      foot: '<button class="btn gray" data-act="close">닫기</button>', render: openOwned, silent: G.UI.modalKey === 'miracle' });
  }
  /** 다음 고르기를 받는 스테이지 */
  function nextAt() { const n = st().n; return n < 1 ? 3 : n < 2 ? 6 : 10 + (n - 2) * 5; }

  function announce(r) {
    const UI = G.UI, d = M[r.k], h = B.hero;
    if (r.awake) {
      const F = FAM[r.awake];
      T.fam[r.awake] = 1.2;      // 깨어나자마자 한 번 보여 준다
      UI.sfx('jackpot'); UI.bigNote(F.aw + ' 각성!', F.name + ' 기적 ' + NEED + '장을 모았어요');
      if (h) { B.levelFx(); B.confetti(40); B.addFx({ k: 'ring', x: h.x, y: h.y - 8, r0: 6, r1: 90, life: 0.7, color: F.col }); }
      G.emit('say', 'hero', '이 힘… 여신님이 바로 곁에 계신 것 같아요!');
    } else { UI.sfx('card_hi'); UI.toast(d.name + ' Lv.' + r.lv, 'good'); if (h) { B.stars(h.x, h.y - 14, 8, FAM[d.f].col, true); B.emote(h, 'star', 1.4); } }
    UI.dirty = true;
  }

  function uiTick() {
    const UI = G.UI, S = G.S;
    if (!chip || !G.debug || !G.debug.isRunning() || G.held()) return;
    const m = st();
    ensureOffer();
    const quiet = !UI.modalKey && !UI.sleeping && !UI.storyBusy() && !document.querySelector('.claimpop');
    if (m.auto && m.pend > 0 && UI.modalKey !== 'miracle') { const r = Mir.autoPick(); if (r) announce(r); }
    const n = Mir.count(), s = !S.named || (!n && !m.pend) ? '' : m.pend > 0 ? 'p' + m.pend : 'n' + n;
    if (s !== sig) {
      sig = s;
      chip.className = 'glass' + (s ? ' on' : '') + (m.pend > 0 ? ' ready' : '');
      chip.innerHTML = m.pend > 0 ? UI.ibox('em_star', 16) + '<b>기적 고르기</b>' + (m.pend > 1 ? '<em>' + m.pend + '</em>' : '') : '<span>기적</span><b>' + n + '</b>';
    }
    // 맨 처음 한 번은 조용할 때 저절로 펼친다 (그 뒤로는 버튼만 반짝인다)
    if (!m.seen && m.pend > 0 && !m.auto && S.named && S.introSeen && quiet && B.mode === 'stage' && !B.pendingBoss && performance.now() - (UI.bannerT || -1e9) > 1600 && performance.now() - UI.lastInput > 1200) {
      if (++calm >= 3) { calm = 0; openPick(); G.emit('say', 'hero', '여신님! 하늘에서 뭔가 내려와요!'); }
    } else calm = 0;
  }

  G.on('uiReady', () => {
    const UI = G.UI, ACT = UI.ACT;
    chip = document.createElement('button');
    chip.id = 'mirchip'; chip.className = 'glass'; chip.setAttribute('data-act', 'mirOpen');
    document.getElementById('nextchip').insertAdjacentElement('afterend', chip);
    G.R.layers.push(layer);
    setInterval(uiTick, 400);
    ACT.mirOpen = () => { if (st().pend > 0) openPick(); else openOwned(); };
    ACT.mirPick = (k) => {
      const r = Mir.pick(k); if (!r) return;
      announce(r); G.save(); sig = '-';
      if (st().offer.length || (st().pend > 0 && ensureOffer().length)) openPick(); else UI.closeModal(true);
    };
    ACT.mirReroll = () => { if (!Mir.reroll()) return UI.sfx('error'); UI.sfx('page'); G.save(); UI.refreshModal(); };
    ACT.mirAuto = () => { const m = st(); m.auto = !m.auto; UI.sfx('click'); G.save(); UI.refreshModal(); };
    // 광고를 다 본 뒤: 지금 고르는 것에 한 장을 더한다. 그사이 고르기가 끝났거나 새 원정이 됐으면 고르기 하나로 준다 (보고도 못 받는 일이 없게)
    G.Ads.on.miracle = () => {
      const m = st();
      if (m.pend > 0 && m.offer.length > 1 && !m.ex) { m.ex = 1; m.took = ''; } else m.pend++;
      sig = '-';
      if (!UI.modalKey || UI.modalKey === 'miracle') openPick();
    };
  });
})(globalThis.G = globalThis.G || {});
