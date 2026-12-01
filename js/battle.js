/* 전투 시뮬레이션 — DOM/캔버스에 의존하지 않습니다 (렌더러는 render.js) */
(function (G) {
  'use strict';
  const D = G.D, U = G.U;

  const HERO_X = 52, HERO_Y = 70, ENGAGE = 50, SCROLL_SPD = 48;
  const LANES = [69, 64, 75, 60, 79];
  const ALLY_POS = [[36, 76], [22, 64], [9, 77]];

  const B = (G.B = {
    viewW: 136, H: 88,
    fxOn: true,
    mode: 'stage', t: 0, theme: 0,
    hero: null, allies: [], mobs: [], projs: [], fx: [], texts: [], coins: [], timers: [],
    kills: 0, scroll: 0, timeLeft: 0, timeMax: 0, boss: null, dg: null,
    cd: {}, buff: { berserk: 0, haste: 0 },
    shake: 0, flash: 0, spawnT: 0, pendingBoss: 0, nextId: 1,
    HERO_X, HERO_Y,
  });

  function frameSize(name) {
    const A = globalThis.ATLAS;
    const f = A && A.f[name];
    return f ? [f[2], f[3]] : [16, 16];
  }

  // ------------------------------------------------------------ 초기화
  B.init = function () {
    B.hero = { x: HERO_X, y: HERO_Y, hp: G.C.hp, state: 'run', atkT: 0.3, swingT: -1, swingDur: 0.2, hitDone: true, hurtT: 0, deadT: 0, animT: 0, lunge: 0 };
    B.mobs.length = 0; B.projs.length = 0; B.fx.length = 0; B.texts.length = 0; B.coins.length = 0; B.timers.length = 0;
    B.mode = 'stage'; B.kills = 0; B.boss = null; B.dg = null; B.pendingBoss = 0;
    B.theme = D.chapterOf(G.S.stage).theme;
    B.spawnT = 0.4;
    B.syncAllies();
  };

  B.syncAllies = function () {
    const slots = G.S.allies.slots;
    const old = B.allies;
    B.allies = [];
    for (let i = 0; i < slots.length; i++) {
      const key = slots[i];
      if (!key) continue;
      const prev = old.find((a) => a.key === key);
      B.allies.push({ key, def: D.ALLIES[key], slot: i, x: ALLY_POS[i][0], y: ALLY_POS[i][1], t: prev ? prev.t : 0.3 + i * 0.2, shootT: 1, animT: i * 0.37 });
    }
  };

  // ------------------------------------------------------------ 연출 헬퍼
  function fx(o) { if (B.fxOn && B.fx.length < 220) { o.t = 0; B.fx.push(o); } return o; }
  function sfx(name) { if (B.fxOn) G.emit('sfx', name); }
  B.text = function (x, y, str, style) {
    if (!B.fxOn) return;
    if (B.texts.length > 48) B.texts.shift();
    B.texts.push({ x: U.clamp(x + U.rand(-4, 4), 14, B.viewW - 14), y: Math.max(y, 38), str, style: style || 'dmg', t: 0, life: style === 'crit' ? 0.9 : 0.7, vx: U.rand(-6, 6) });
  };
  function particles(x, y, n, color, spd, life, grav) {
    if (!B.fxOn) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = U.rand(0.3, 1) * spd;
      fx({ k: 'part', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - spd * 0.3, g: grav === undefined ? 160 : grav, life: U.rand(0.5, 1) * life, color, size: Math.random() < 0.5 ? 1 : 2 });
    }
  }
  function after(t, fn) { B.timers.push({ t, fn }); }
  function mobCenter(m) { return [m.x, m.y - m.h * m.scale * 0.5]; }

  // ------------------------------------------------------------ 몬스터 생성
  function makeMob(key, stage, opt) {
    opt = opt || {};
    const def = D.MOBS[key];
    const sz = frameSize(key + '_idle_f0');
    const scale = opt.scale || 1;
    const m = {
      id: B.nextId++, key, def, name: opt.name || def.name,
      x: opt.x, y: opt.y, w: sz[0], h: sz[1], scale,
      hp: 1, maxHp: 1, atk: 1,
      spd: (def.spd || 30) * (opt.boss ? 0.8 : 1), state: 'walk', atkT: U.rand(0.3, 0.9), atkInt: opt.boss ? 1.5 : 1.3,
      deadT: 0, hitT: 0, kb: 0, lungeT: 1, freezeT: 0, animT: Math.random(),
      boss: !!opt.boss, ranged: def.ranged || null, rank: 0,
      goldMul: opt.goldMul === undefined ? 1 : opt.goldMul, stage,
    };
    m.maxHp = m.hp = D.monHp(stage) * (opt.hpMul || def.hp || 1);
    m.atk = D.monAtk(stage) * (opt.atkMul || def.atk || 1);
    B.mobs.push(m);
    return m;
  }

  function spawnWave() {
    const S = G.S;
    if (B.mode === 'stage') {
      const ch = D.chapterOf(S.stage);
      const n = U.irand(3, 5);
      for (let i = 0; i < n; i++) {
        makeMob(U.pick(ch.mobs), S.stage, { x: B.viewW + 12 + i * U.rand(9, 15), y: LANES[i % LANES.length] + U.rand(-1.5, 1.5) });
      }
    } else if (B.mode === 'dungeon' && B.dg.type === 'gold' && B.dg.spawned < B.dg.total) {
      const n = Math.min(4, B.dg.total - B.dg.spawned);
      for (let i = 0; i < n; i++) {
        makeMob('mimic', B.dg.stage, { x: B.viewW + 12 + i * 13, y: LANES[i % LANES.length], hpMul: 1.6, atkMul: 0.7, goldMul: 0 });
      }
      B.dg.spawned += n;
    }
  }

  function spawnBoss(key, stage, hpMul, atkMul, name, scale) {
    const m = makeMob(key, stage, { x: B.viewW + 26, y: HERO_Y + 1, boss: true, hpMul, atkMul, name, scale, goldMul: 0 });
    B.boss = m;
    return m;
  }

  function clearMobs(poof) {
    for (const m of B.mobs) {
      if (m.state !== 'dead' && poof) fx({ k: 'puff', x: m.x, y: m.y - m.h * m.scale * 0.5, r: 7 * m.scale, life: 0.35, seed: Math.random() * 6 });
    }
    B.mobs.length = 0;
    B.projs = B.projs.filter((p) => p.side !== 'mob');
    B.boss = null;
  }

  // ------------------------------------------------------------ 스테이지 흐름
  B.startStage = function () {
    B.mode = 'stage'; B.boss = null; B.dg = null; B.pendingBoss = 0;
    B.theme = D.chapterOf(G.S.stage).theme;
    B.spawnT = 0.3;
    G.emit('stage');
  };

  B.canChallenge = function () {
    return B.mode === 'stage' && B.kills >= D.KILLS_PER_STAGE && B.hero.state !== 'dead' && !B.pendingBoss;
  };

  B.challengeBoss = function () {
    if (!B.canChallenge()) return false;
    startBoss();
    return true;
  };

  function startBoss() {
    const S = G.S, ch = D.chapterOf(S.stage);
    clearMobs(true);
    B.mode = 'boss'; B.pendingBoss = 0;
    B.timeMax = B.timeLeft = D.BOSS_TIME;
    B.hero.hp = G.C.hp;
    const chapterBoss = ch.sub === D.STAGES_PER_CHAPTER;
    if (chapterBoss) {
      let key = ch.boss;
      if (ch.loop > 0 && ch.theme === 4) key = 'big_demon_frost';
      spawnBoss(key, S.stage, D.CHAPTER_BOSS_HP, D.BOSS_ATK * 1.3, D.MOBS[key].name, 1.45);
    } else {
      const key = ch.mobs[(ch.sub - 1) % ch.mobs.length];
      spawnBoss(key, S.stage, D.BOSS_HP, D.BOSS_ATK, '정예 ' + D.MOBS[key].name, 1.9);
    }
    B.shake = 0.35;
    sfx('boss');
    G.emit('boss', B.boss.name, chapterBoss);
  }

  function stageClear() {
    const S = G.S, ch = D.chapterOf(S.stage);
    const first = S.stage >= S.maxStage;
    const chapterBoss = ch.sub === D.STAGES_PER_CHAPTER;
    const reward = { gem: 0, stone: 0 };
    if (first) {
      reward.gem = chapterBoss ? D.CHAPTER_GEM : D.STAGE_GEM;
      reward.stone = chapterBoss ? 10 : 2;
      S.maxStage = S.stage + 1;
    }
    G.gain(reward);
    G.count('boss');
    const prevTheme = B.theme;
    S.stage++;
    B.kills = 0;
    B.hero.hp = G.C.hp;
    sfx('clear');
    G.emit('stageclear', { stage: S.stage - 1, first, reward, chapterBoss, newChapter: D.chapterOf(S.stage).theme !== prevTheme });
    B.startStage();
    B.spawnT = 1.0;
    G.save();
  }

  function failBoss(reason) {
    G.S.autoBoss = false;
    clearMobs(true);
    B.hero.hp = G.C.hp; B.hero.state = 'run'; B.hero.deadT = 0;
    sfx('fail');
    G.emit('bossfail', reason);
    B.startStage();
    B.spawnT = 1.2;
  }

  // ------------------------------------------------------------ 던전
  B.enterDungeon = function (type, lv) {
    const def = D.DUNGEONS[type], S = G.S;
    if (B.mode !== 'stage' || B.hero.state === 'dead') return false;
    if (def.keys && S.dg[type].keys <= 0) return false;
    clearMobs(true);
    B.mode = 'dungeon'; B.pendingBoss = 0;
    B.dg = { type, lv, stage: def.stageOf(lv), total: 0, spawned: 0, killed: 0 };
    B.timeMax = B.timeLeft = def.time;
    B.theme = def.theme;
    B.hero.hp = G.C.hp;
    G.count('dg_enter');
    if (type === 'gold') {
      B.dg.total = 12;
      B.spawnT = 0.5;
    } else if (type === 'stone') {
      B.dg.total = 1;
      spawnBoss('ogre_gold', B.dg.stage, 25, 2, '광산 골렘', 1.45);
    } else {
      B.dg.total = 1;
      const key = D.TOWER_BOSSES[(lv - 1) % D.TOWER_BOSSES.length];
      spawnBoss(key, B.dg.stage, 30, 2.4, lv + '층 수호자', 1.45);
    }
    sfx('boss');
    G.emit('dungeon', type, lv);
    return true;
  };

  function grantDungeon(type, lv) {
    const r = D.dungeonReward(type, lv);
    if (r.gold) r.gold = Math.floor(r.gold * G.C.goldMul);
    G.gain(r);
    return r;
  }

  function endDungeon(win) {
    const S = G.S, dg = B.dg;
    let reward = null;
    if (win) {
      const def = D.DUNGEONS[dg.type];
      if (def.keys) S.dg[dg.type].keys--;
      S.dg[dg.type].lv = Math.max(S.dg[dg.type].lv, dg.lv);
      reward = grantDungeon(dg.type, dg.lv);
      G.count(dg.type === 'tower' ? 'tower' : 'dg_' + dg.type);
      sfx('clear');
    } else {
      sfx('fail');
    }
    clearMobs(true);
    B.hero.hp = G.C.hp; B.hero.state = 'run'; B.hero.deadT = 0;
    G.emit('dungeonEnd', { win, type: dg.type, lv: dg.lv, reward });
    B.startStage();
    B.spawnT = 1.0;
    G.save();
  }
  B.leaveDungeon = function () { if (B.mode === 'dungeon') endDungeon(false); };

  /** 소탕: 이미 클리어한 최고 단계 보상을 즉시 획득 */
  B.sweep = function (type) {
    const S = G.S, def = D.DUNGEONS[type], st = S.dg[type];
    if (!def.keys || st.keys <= 0 || st.lv <= 0) return null;
    st.keys--;
    G.count('dg_enter');
    G.count('dg_' + type);
    const r = grantDungeon(type, st.lv);
    G.save();
    return r;
  };

  // ------------------------------------------------------------ 피해 처리
  function heroDamage(mult) {
    const C = G.C;
    let dmg = C.atk * mult * C.final * U.rand(0.93, 1.07);
    if (B.buff.berserk > 0) dmg *= 1 + B.buff.berserkAmt;
    const crit = Math.random() < C.critC;
    if (crit) dmg *= C.critD;
    return { dmg, crit };
  }
  B.heroDamage = heroDamage;

  function hurtMob(m, d, opt) {
    if (m.state === 'dead') return;
    opt = opt || {};
    m.hp -= d.dmg;
    m.hitT = 0.12;
    if (!m.boss) m.kb = Math.min(4, m.kb + (d.crit ? 3 : 1.5));
    const c = mobCenter(m);
    B.text(m.x, m.y - m.h * m.scale - 3, U.fmt(Math.max(1, d.dmg)), d.crit ? 'crit' : (opt.style || 'dmg'));
    if (d.crit && !opt.quiet) { B.shake = Math.max(B.shake, 0.12); }
    if (!opt.noSpark) particles(c[0], c[1], d.crit ? 6 : 3, opt.color || '#fff3c4', 55, 0.3);
    if (m.hp <= 0) killMob(m);
  }

  function killMob(m) {
    const S = G.S, C = G.C;
    m.state = 'dead'; m.deadT = 0; m.hp = 0;
    const c = mobCenter(m);
    if (B.fxOn) {
      fx({ k: 'puff', x: c[0], y: c[1], r: 7 * m.scale, life: 0.4, seed: Math.random() * 6 });
      particles(c[0], c[1], m.boss ? 26 : 7, '#ffffff', m.boss ? 110 : 70, 0.5);
    }
    sfx('die');
    if (m.goldMul > 0) {
      const gold = D.monGold(m.stage) * C.goldMul * m.goldMul;
      S.gold += gold;
      G.addExp(D.monExp(m.stage) * C.expMul);
      if (B.fxOn) {
        const n = U.irand(1, 3);
        for (let i = 0; i < n && B.coins.length < 36; i++) {
          B.coins.push({ x: m.x, y: c[1], vx: U.rand(-28, 20), vy: U.rand(-95, -55), gy: m.y + U.rand(-2, 3), t: 0, phase: 0, f: Math.random() * 4 });
        }
        if (Math.random() < 0.35) B.text(m.x, m.y - m.h - 8, '+' + U.fmt(gold), 'gold');
      }
      if (Math.random() < 0.015) { S.stone += 1; B.text(m.x, m.y - m.h - 14, '강화석 +1', 'item'); }
    }
    G.count('kills');
    if (B.mode === 'stage') {
      B.kills++;
      if (B.kills === D.KILLS_PER_STAGE) G.emit('bossReady');
    } else if (B.mode === 'boss' && m === B.boss) {
      B.shake = 0.45; B.flash = 0.18;
      after(0.7, () => { if (B.mode === 'boss') stageClear(); });
    } else if (B.mode === 'dungeon') {
      B.dg.killed++;
      if (B.dg.killed >= B.dg.total) {
        B.shake = 0.4; B.flash = 0.16;
        after(0.7, () => { if (B.mode === 'dungeon') endDungeon(true); });
      }
    }
  }

  function hurtHero(dmg) {
    const h = B.hero;
    if (h.state === 'dead') return;
    h.hp -= dmg;
    h.hurtT = 0.14;
    if (Math.random() < 0.35) B.text(h.x - 6, h.y - 26, '-' + U.fmt(Math.max(1, dmg)), 'hurt');
    if (h.hp <= 0) {
      h.hp = 0; h.state = 'dead'; h.deadT = 0; h.swingT = -1;
      particles(h.x, h.y - 10, 14, '#ff6b6b', 80, 0.6);
      sfx('fail');
    }
  }

  function resolveHeroDeath() {
    const S = G.S, h = B.hero;
    if (B.mode === 'boss') { failBoss('dead'); return; }
    if (B.mode === 'dungeon') { endDungeon(false); return; }
    // 일반 스테이지에서 쓰러지면 한 스테이지 후퇴
    S.autoBoss = false;
    if (S.stage > 1) S.stage--;
    B.kills = 0;
    clearMobs(true);
    h.hp = G.C.hp; h.state = 'run'; h.deadT = 0;
    G.emit('retreat');
    B.startStage();
    B.spawnT = 1.0;
  }

  // ------------------------------------------------------------ 대상 선택
  function frontMob() {
    let best = null;
    for (const m of B.mobs) {
      if (m.state === 'dead') continue;
      if (!best || m.x < best.x) best = m;
    }
    return best;
  }
  function aliveMobs() { return B.mobs.filter((m) => m.state !== 'dead'); }
  function onScreen(m) { return m.x < B.viewW + 4; }

  // ------------------------------------------------------------ 스킬
  B.skillReady = function (key) { return !(B.cd[key] > 0); };

  B.cast = function (key, auto) {
    const def = D.SKILLS[key], h = B.hero;
    if (!def || !G.S.skills.lv[key] || B.cd[key] > 0 || h.state === 'dead') return false;
    const target = frontMob();
    const hasTarget = target && onScreen(target);
    const lvPct = G.skillPct(key);
    const hx = h.x + 6, hy = h.y - 12;

    if (def.type === 'heal') {
      if (auto && h.hp > G.C.hp * 0.65) return false;
      const amt = G.C.hp * def.heal * (1 + 0.02 * (G.S.skills.lv[key] - 1));
      h.hp = Math.min(G.C.hp, h.hp + amt);
      B.text(h.x, h.y - 30, '+' + U.fmt(amt), 'heal');
      fx({ k: 'ring', x: h.x, y: h.y - 10, r0: 4, r1: 26, life: 0.5, color: '#7dffa0' });
      if (B.fxOn) for (let i = 0; i < 10; i++) fx({ k: 'part', x: h.x + U.rand(-9, 9), y: h.y - U.rand(0, 18), vx: 0, vy: -U.rand(18, 40), g: 0, life: U.rand(0.4, 0.8), color: '#7dffa0', size: 2, plus: true });
      sfx('heal');
    } else if (def.type === 'buff') {
      if (auto && !(h.state === 'fight' && hasTarget)) return false;
      B.buff[def.buff] = def.dur;
      B.buff[def.buff + 'Amt'] = def.amount * (1 + 0.03 * (G.S.skills.lv[key] - 1));
      fx({ k: 'ring', x: h.x, y: h.y - 10, r0: 4, r1: 30, life: 0.45, color: def.buff === 'berserk' ? '#ff5a4d' : '#6fd3ff' });
      sfx('buff');
    } else {
      if (!hasTarget) return false;
      if (auto && target.x - h.x > 110) return false;
      const tc = mobCenter(target);
      if (key === 'strike') {
        fx({ k: 'slash', x: target.x - 2, y: tc[1], life: 0.28, big: true, color: '#ffe9a8' });
        hurtMob(target, heroDamage(lvPct), { color: '#ffe9a8' });
        B.shake = Math.max(B.shake, 0.18);
        sfx('crit');
      } else if (key === 'fireball') {
        B.projs.push({ side: 'hero', frames: ['fx_flame0', 'fx_flame1', 'fx_flame2'], x: hx, y: hy, target, tx: tc[0], ty: tc[1], speed: 170, scale: 0.8, glow: '#ff8a3c', t: 0,
          onHit: (x, y) => {
            fx({ k: 'spr', frames: ['fx_fcloud0', 'fx_fcloud1', 'fx_fcloud2'], x, y, scale: 1.5, life: 0.4, fps: 9, add: true });
            fx({ k: 'ring', x, y, r0: 4, r1: def.radius, life: 0.3, color: '#ffb347' });
            particles(x, y, 12, '#ffb347', 90, 0.5);
            for (const m of aliveMobs()) if (Math.abs(m.x - x) <= def.radius) hurtMob(m, heroDamage(lvPct), { color: '#ffb347' });
            B.shake = Math.max(B.shake, 0.15);
            sfx('fire');
          } });
        sfx('shoot');
      } else if (key === 'icicle') {
        B.projs.push({ side: 'hero', frames: ['fx_icicle'], x: hx, y: hy, target, tx: tc[0], ty: tc[1], speed: 260, scale: 1, rotate: true, glow: '#8fe3ff', t: 0,
          onHit: (x, y, m) => {
            fx({ k: 'spr', frames: ['fx_frost0', 'fx_frost1'], x, y, scale: 1.3, life: 0.3, fps: 8, add: true });
            particles(x, y, 9, '#bdf1ff', 80, 0.45);
            if (m && m.state !== 'dead') { hurtMob(m, heroDamage(lvPct), { color: '#bdf1ff' }); if (m.state !== 'dead') m.freezeT = m.boss ? def.freeze * 0.5 : def.freeze; }
            sfx('ice');
          } });
        sfx('shoot');
      } else if (key === 'poison') {
        const cx = target.x + 6, cy = HERO_Y - 6;
        const cloud = fx({ k: 'cloud', frames: ['fx_pcloud0', 'fx_pcloud1', 'fx_pcloud2'], x: cx, y: cy, life: def.ticks * 0.5 + 0.2, radius: def.radius });
        for (let i = 0; i < def.ticks; i++) {
          after(0.25 + i * 0.5, () => {
            for (const m of aliveMobs()) if (Math.abs(m.x - cx) <= def.radius) hurtMob(m, heroDamage(lvPct), { style: 'poison', color: '#8cff6a', noSpark: true, quiet: true });
          });
        }
        void cloud;
        sfx('wind');
      } else if (key === 'chain') {
        const list = aliveMobs().filter(onScreen).sort((a, b) => a.x - b.x).slice(0, def.targets);
        let px = hx, py = hy;
        list.forEach((m, i) => {
          const c = mobCenter(m);
          const pts = bolt(px, py, c[0], c[1]);
          fx({ k: 'bolt', pts, life: 0.22 + i * 0.03, color: '#9fe8ff' });
          fx({ k: 'spr', frames: ['fx_burst_c'], x: c[0], y: c[1], scale: 0.8, life: 0.25, add: true, fade: true });
          hurtMob(m, heroDamage(lvPct), { color: '#9fe8ff' });
          px = c[0]; py = c[1];
        });
        B.flash = Math.max(B.flash, 0.12);
        sfx('zap');
      } else if (key === 'tornado') {
        const tor = fx({ k: 'tornado', frames: ['fx_tornado0', 'fx_tornado1'], x: h.x + 14, y: HERO_Y - 12, life: def.hits * 0.28 + 0.2, vx: 34 });
        for (let i = 0; i < def.hits; i++) {
          after(0.1 + i * 0.28, () => {
            const tx = tor.x;
            for (const m of aliveMobs()) if (Math.abs(m.x - tx) <= def.radius) hurtMob(m, heroDamage(lvPct), { color: '#d6f4ff', quiet: true });
          });
        }
        sfx('wind');
      } else if (key === 'meteor') {
        const list = aliveMobs().filter(onScreen);
        const n = Math.max(4, Math.min(7, list.length + 2));
        for (let i = 0; i < n; i++) {
          const m = list[i % list.length];
          const tx = m.x + U.rand(-10, 10), ty = m.y - 2;
          after(i * 0.09, () => {
            fx({ k: 'meteor', x: tx - 70, y: ty - 110, tx, ty, life: 0.32 });
            after(0.32, () => {
              fx({ k: 'spr', frames: ['fx_fcloud0', 'fx_fcloud1', 'fx_fcloud2'], x: tx, y: ty - 8, scale: 1.4, life: 0.4, fps: 9, add: true });
              particles(tx, ty - 4, 10, '#ff9a3c', 100, 0.5);
              B.shake = Math.max(B.shake, 0.2);
              sfx('fire');
            });
          });
        }
        after(0.36, () => { for (const m of aliveMobs()) if (onScreen(m)) hurtMob(m, heroDamage(lvPct), { color: '#ff9a3c' }); });
      } else if (key === 'spear') {
        B.projs.push({ side: 'hero', frames: ['fx_spear'], x: hx - 6, y: hy - 2, target, tx: tc[0], ty: tc[1], speed: 330, scale: 2, rotate: true, glow: '#b4f3ff', t: 0,
          onHit: (x, y, m) => {
            fx({ k: 'ring', x, y, r0: 3, r1: 30, life: 0.3, color: '#d9fbff' });
            fx({ k: 'spr', frames: ['fx_burst_b'], x, y, scale: 1.6, life: 0.3, add: true, fade: true });
            particles(x, y, 16, '#d9fbff', 120, 0.5);
            if (m && m.state !== 'dead') hurtMob(m, heroDamage(lvPct), { color: '#d9fbff' });
            B.shake = Math.max(B.shake, 0.3);
            sfx('ice');
          } });
        sfx('shoot');
      } else if (key === 'ray') {
        fx({ k: 'beam', x: hx, y: hy, life: 0.55, color: '#fff2b0' });
        B.flash = Math.max(B.flash, 0.2);
        B.shake = Math.max(B.shake, 0.3);
        after(0.12, () => { for (const m of aliveMobs()) if (onScreen(m)) { hurtMob(m, heroDamage(lvPct), { color: '#fff2b0' }); } });
        sfx('zap');
      }
    }
    B.cd[key] = def.cd;
    G.count('skill');
    G.emit('cast', key);
    return true;
  };

  function bolt(x0, y0, x1, y1) {
    const pts = [[x0, y0]];
    const n = Math.max(3, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 9));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      pts.push([U.lerp(x0, x1, t) + U.rand(-4, 4), U.lerp(y0, y1, t) + U.rand(-5, 5)]);
    }
    pts.push([x1, y1]);
    return pts;
  }

  // ------------------------------------------------------------ 동료 공격
  function allyShoot(a, target) {
    const def = a.def, tc = mobCenter(target);
    let frames, rotate = false, spin = 0, glow = null, scale = 0.75;
    switch (def.proj) {
      case 'tomahawk': frames = ['fx_tomahawk0', 'fx_tomahawk1', 'fx_tomahawk2', 'fx_tomahawk3', 'fx_tomahawk4', 'fx_tomahawk5', 'fx_tomahawk6', 'fx_tomahawk7']; scale = 0.6; break;
      case 'dart': frames = ['fx_dart0', 'fx_dart1', 'fx_dart2']; glow = '#d07bff'; scale = 0.9; break;
      case 'sting': frames = ['fx_sting0', 'fx_sting1']; glow = '#9dff5c'; scale = 0.9; break;
      case 'ray': frames = ['fx_ray0', 'fx_ray1', 'fx_ray2']; glow = '#ffd76a'; scale = 0.8; spin = 9; break;
      default: frames = [def.proj]; rotate = true; scale = 0.7;
    }
    const pct = G.allyPct(a.key);
    B.projs.push({ side: 'hero', frames, x: a.x + 6, y: a.y - 13, target, tx: tc[0], ty: tc[1], speed: def.speed, scale, rotate, spin, glow, t: 0, fps: 14,
      onHit: (x, y, m) => {
        if (def.splash) {
          fx({ k: 'ring', x, y, r0: 2, r1: def.splash, life: 0.22, color: glow || '#ffffff' });
          for (const o of aliveMobs()) if (Math.abs(o.x - x) <= def.splash) hurtMob(o, heroDamage(pct), { style: 'ally', color: glow || '#fff', quiet: true });
        } else if (m && m.state !== 'dead') {
          hurtMob(m, heroDamage(pct), { style: 'ally', quiet: true, color: glow || '#fff3c4' });
          if (def.freeze && m.state !== 'dead' && !m.boss) m.freezeT = Math.max(m.freezeT, def.freeze);
        }
      } });
    a.shootT = 0;
  }

  // ------------------------------------------------------------ 메인 업데이트
  B.update = function (dt) {
    const S = G.S, C = G.C, h = B.hero;
    B.t += dt;

    // 예약된 효과
    for (let i = B.timers.length - 1; i >= 0; i--) {
      const tm = B.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) { B.timers.splice(i, 1); tm.fn(); }
    }

    // 쿨다운 / 버프
    for (const k in B.cd) if (B.cd[k] > 0) B.cd[k] -= dt;
    if (B.buff.berserk > 0) B.buff.berserk -= dt;
    if (B.buff.haste > 0) B.buff.haste -= dt;
    if (B.shake > 0) B.shake -= dt;
    if (B.flash > 0) B.flash -= dt;

    // ---- 영웅
    const front = frontMob();
    h.animT += dt;
    if (h.hurtT > 0) h.hurtT -= dt;
    if (h.state === 'dead') {
      h.deadT += dt;
      if (h.deadT > 1.5) resolveHeroDeath();
    } else {
      h.hp = Math.min(C.hp, h.hp + C.regen * dt);
      const engaged = front && front.x - h.x <= ENGAGE;
      h.state = engaged ? 'fight' : 'run';
      const aspd = C.aspd * (B.buff.haste > 0 ? 1 + B.buff.hasteAmt : 1);
      if (h.atkT > 0) h.atkT -= dt;
      if (h.swingT >= 0) {
        h.swingT += dt;
        if (!h.hitDone && h.swingT >= h.swingDur * 0.4) {
          h.hitDone = true;
          const tg = frontMob();
          if (tg && tg.x - h.x <= ENGAGE + 6) {
            const d = heroDamage(1);
            const tc = mobCenter(tg);
            fx({ k: 'slash', x: tg.x - 3, y: tc[1], life: 0.16, color: d.crit ? '#ffd257' : '#ffffff', big: d.crit });
            hurtMob(tg, d);
            sfx(d.crit ? 'crit' : (Math.random() < 0.5 ? 'hit1' : 'hit2'));
          }
        }
        if (h.swingT >= h.swingDur) h.swingT = -1;
      }
      if (engaged && h.atkT <= 0 && h.swingT < 0) {
        h.swingT = 0; h.hitDone = false;
        h.swingDur = Math.min(0.2, 0.55 / aspd);
        h.atkT = 1 / aspd;
        sfx(Math.random() < 0.5 ? 'slash1' : 'slash2');
      }
    }
    const running = h.state === 'run';
    if (running) B.scroll += SCROLL_SPD * dt;

    // ---- 자동 스킬
    if (S.skills.auto && h.state !== 'dead') {
      const slots = S.skills.slots;
      for (let i = 0; i < slots.length; i++) if (slots[i] && !(B.cd[slots[i]] > 0)) B.cast(slots[i], true);
    }

    // ---- 동료
    for (const a of B.allies) {
      a.animT += dt; a.shootT += dt;
      if (a.t > 0) a.t -= dt;
      if (a.t <= 0 && h.state !== 'dead' && front && front.x < B.viewW - 2) {
        allyShoot(a, front);
        a.t = a.def.interval;
      }
    }

    // ---- 몬스터
    let rank = 0;
    const order = B.mobs.filter((m) => m.state !== 'dead' && !m.ranged).sort((a, b) => a.x - b.x);
    for (const m of order) m.rank = rank++;
    let rr = 0;
    for (const m of B.mobs) if (m.state !== 'dead' && m.ranged) m.rank = rr++;

    for (let i = B.mobs.length - 1; i >= 0; i--) {
      const m = B.mobs[i];
      if (m.hitT > 0) m.hitT -= dt;
      if (m.kb > 0) m.kb = Math.max(0, m.kb - 22 * dt);
      m.lungeT += dt;
      if (m.state === 'dead') {
        m.deadT += dt;
        if (running) m.x -= SCROLL_SPD * dt;
        if (m.deadT > 0.35) B.mobs.splice(i, 1);
        continue;
      }
      const frozen = m.freezeT > 0;
      if (frozen) m.freezeT -= dt; else m.animT += dt;
      if (running) m.x -= SCROLL_SPD * dt;
      const stopX = m.boss ? h.x + 15 + m.w * m.scale * 0.32
        : m.ranged ? h.x + 36 + (m.rank % 3) * 7
          : h.x + 13 + Math.min(m.rank, 5) * 6;
      if (m.x > stopX + 0.5) {
        m.state = 'walk';
        if (!frozen) m.x = Math.max(stopX, m.x - m.spd * dt);
      } else {
        m.state = 'fight';
        if (h.state !== 'dead' && !frozen) {
          m.atkT -= dt;
          if (m.atkT <= 0) {
            m.atkT = m.atkInt * U.rand(0.9, 1.1);
            if (m.ranged) {
              B.projs.push({ side: 'mob', frames: m.ranged === 'dart' ? ['fx_dart0', 'fx_dart1', 'fx_dart2'] : ['fx_sting0', 'fx_sting1'], x: m.x - 5, y: m.y - m.h * 0.6, target: null, tx: h.x, ty: h.y - 10, speed: 120, scale: 0.75, glow: m.ranged === 'dart' ? '#d07bff' : '#9dff5c', t: 0, fps: 12, dmg: m.atk });
            } else {
              m.lungeT = 0;
              hurtHero(m.atk);
            }
          }
        }
      }
    }

    // ---- 투사체
    for (let i = B.projs.length - 1; i >= 0; i--) {
      const p = B.projs[i];
      p.t += dt;
      if (p.target && p.target.state !== 'dead') {
        const c = mobCenter(p.target);
        p.tx = c[0]; p.ty = c[1];
      } else if (p.side === 'mob') { p.tx = h.x; p.ty = h.y - 10; }
      const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy), step = p.speed * dt;
      p.ang = Math.atan2(dy, dx);
      if (dist <= step + 1 || p.t > 3) {
        B.projs.splice(i, 1);
        if (p.side === 'mob') { if (h.state !== 'dead') hurtHero(p.dmg); } else p.onHit(p.tx, p.ty, p.target);
        continue;
      }
      p.x += dx / dist * step; p.y += dy / dist * step;
    }

    // ---- 연출 수명
    for (let i = B.fx.length - 1; i >= 0; i--) {
      const f = B.fx[i];
      f.t += dt;
      if (f.k === 'part') { f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; } else if (f.vx) f.x += f.vx * dt;
      if (f.t >= f.life) B.fx.splice(i, 1);
    }
    for (let i = B.texts.length - 1; i >= 0; i--) {
      const t = B.texts[i];
      t.t += dt;
      if (t.t >= t.life) B.texts.splice(i, 1);
    }
    for (let i = B.coins.length - 1; i >= 0; i--) {
      const c = B.coins[i];
      c.t += dt; c.f += dt * 10;
      if (c.phase === 0) {
        c.vy += 420 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
        if (running) c.x -= SCROLL_SPD * dt;
        if (c.y >= c.gy && c.vy > 0) { c.y = c.gy; c.vy *= -0.4; c.vx *= 0.5; if (Math.abs(c.vy) < 22) { c.phase = 1; c.t = 0; } }
      } else if (c.phase === 1) {
        if (running) c.x -= SCROLL_SPD * dt;
        if (c.t > 0.18) { c.phase = 2; c.t = 0; c.sx = c.x; c.sy = c.y; if (Math.random() < 0.3) sfx('coin'); }
      } else {
        const k = Math.min(1, c.t / 0.38), e = k * k;
        c.x = U.lerp(c.sx, B.viewW * 0.56, e); c.y = U.lerp(c.sy, -8, e);
        if (k >= 1) B.coins.splice(i, 1);
      }
    }

    // ---- 진행 관리
    if (h.state !== 'dead') {
      const alive = B.mobs.some((m) => m.state !== 'dead');
      if (B.mode === 'stage') {
        if (B.kills >= D.KILLS_PER_STAGE && S.autoBoss && !B.pendingBoss) {
          B.pendingBoss = 1;
          after(0.45, () => { if (B.mode === 'stage' && B.pendingBoss && B.hero.state !== 'dead') startBoss(); else B.pendingBoss = 0; });
        }
        if (!alive && !B.pendingBoss) {
          B.spawnT -= dt;
          if (B.spawnT <= 0) { spawnWave(); B.spawnT = 0.25; }
        }
      } else if (B.mode === 'boss' || B.mode === 'dungeon') {
        if (B.mode === 'dungeon' && B.dg.type === 'gold' && !alive && B.dg.spawned < B.dg.total) {
          B.spawnT -= dt;
          if (B.spawnT <= 0) { spawnWave(); B.spawnT = 0.2; }
        }
        const done = B.mode === 'boss' ? (!B.boss || B.boss.state === 'dead') : B.dg.killed >= B.dg.total;
        if (!done) {
          B.timeLeft -= dt;
          if (B.timeLeft <= 0) {
            B.timeLeft = 0;
            if (B.mode === 'boss') failBoss('time'); else endDungeon(false);
          }
        }
      }
    }
  };
})(globalThis.G = globalThis.G || {});
