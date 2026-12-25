(globalThis.PV = globalThis.PV || {}).battle = '4a8b585c';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 전투 시뮬레이션 — DOM/캔버스에 의존하지 않습니다 (렌더러는 render.js) */
(function (G) {
  'use strict';
  const D = G.D, U = G.U;

  const HERO_X = 100, HERO_Y = 72, ENGAGE = 50, SCROLL_SPD = 48;
  const LANES = [71, 66, 77, 62, 82];
  const ALLY_POS = [[84, 79], [70, 66], [57, 80]];

  const B = (G.B = {
    viewW: 130, top: -20,                // 보이는 폭, 화면 맨 위의 월드 y (렌더러가 화면 크기에 맞춰 갱신)
    fxOn: true,
    mode: 'stage', t: 0, theme: 0,
    hero: null, allies: [], mobs: [], projs: [], fx: [], texts: [], coins: [], timers: [],
    kills: 0, scroll: 0, timeLeft: 0, timeMax: 0, boss: null, dg: null,
    cd: {}, buff: { berserk: 0, haste: 0 },
    shake: 0, flash: 0, spawnT: 0, pendingBoss: 0, hold: false, nextId: 1, hitStop: 0, chatT: 9,
    HERO_X, HERO_Y,
  });

  function frameSize(name) {
    const A = globalThis.ATLAS;
    const f = A && A.f[name];
    return f ? [f[2], f[3]] : [16, 16];
  }

  // ------------------------------------------------------------ 초기화
  B.init = function () {
    B.hero = { x: HERO_X, y: HERO_Y, hp: G.C.hp, state: 'run', atkT: 0.3, swingT: -1, swingDur: 0.2, hitDone: true, hurtT: 0, deadT: 0, animT: 0, lunge: 0, dustT: 0, swingN: 0, emote: null, lowHp: false };
    B.mobs.length = 0; B.projs.length = 0; B.fx.length = 0; B.texts.length = 0; B.coins.length = 0; B.timers.length = 0;
    B.mode = 'stage'; B.kills = 0; B.boss = null; B.dg = null; B.pendingBoss = 0; B.hold = false;
    B.theme = 'o' + D.chapterOf(G.S.stage).theme;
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
      B.allies.push({ key, def: D.ALLIES[key], slot: i, x: ALLY_POS[i][0], y: ALLY_POS[i][1], t: prev ? prev.t : 0.3 + i * 0.2, shootT: 1, animT: i * 0.37, emote: null });
    }
  };

  // ------------------------------------------------------------ 끼움 자리
  // 기적(miracle.js), 보스 패턴과 강림(moment.js), 길 위의 사건(road.js)이 전투에 끼어드는 곳. 받은 객체를 고치면 전투에 반영된다.
  //   dmg {m, d:{dmg, crit}, opt}   몬스터가 맞기 직전 (d.dmg를 고친다)      hit {m, d, opt}  맞은 뒤 (쓰러졌을 수 있다)
  //   swing {m, d, n}   기사의 기본 공격이 맞은 뒤 (n = 몇 번째 휘두름)      kill m           쓰러뜨린 뒤
  //   heroHurt {dmg, from}   기사가 맞기 직전 (0이면 막음. from = 때린 몬스터)      heroDown {save}  쓰러지기 직전 (save = 0~1이면 그만큼의 체력으로 버틴다)
  //   mobAtk {m, skip}   몬스터가 때리려는 순간 (skip = true면 이번 공격은 하지 않는다)      tap {x, y, m}   여신의 손길이 닿은 뒤
  //   bossStart m / battleEnd   보스전이나 던전의 시작과 끝      tick dt   싸우는 동안 매 박자
  const hooks = {};
  B.hook = (name, fn) => { (hooks[name] = hooks[name] || []).push(fn); };
  function run(name, o) { const l = hooks[name]; if (l) for (let i = 0; i < l.length; i++) l[i](o); return o; }

  // ------------------------------------------------------------ 연출 헬퍼
  function fx(o) { if (B.fxOn && B.fx.length < 220) { o.t = 0; B.fx.push(o); } return o; }
  function sfx(name) { if (B.fxOn) G.emit('sfx', name); }
  B.text = function (x, y, str, style) {
    if (!B.fxOn) return;
    if (B.texts.length > 48) B.texts.shift();
    // 긴 글씨(rare)는 양옆 버튼에 가리지 않게 안쪽으로 당긴다
    // 위쪽 해금 안내 칩이 금색 글씨를 가리지 않게 잠깐 숨긴다
    if (style === 'rare') { const nc = document.getElementById('nextchip'); if (nc) { nc.classList.add('hush'); clearTimeout(B.hushT); B.hushT = setTimeout(() => nc.classList.remove('hush'), 1700); } }
    const hw = style === 'rare' ? (str.length * 7 + 58) / (B.unitPx || 1.5) : 22;
    x = hw * 2 < B.viewW ? U.clamp(x + U.rand(-4, 4), hw, B.viewW - hw) : B.viewW / 2;
    B.texts.push({ x, y: Math.max(y, B.top + 108), str, style: style || 'dmg', t: 0, life: style === 'rare' ? 1.6 : style === 'crit' ? 0.9 : 0.7, vx: U.rand(-6, 6) });
  };
  function particles(x, y, n, color, spd, life, grav) {
    if (!B.fxOn) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = U.rand(0.3, 1) * spd;
      fx({ k: 'part', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - spd * 0.3, g: grav === undefined ? 160 : grav, life: U.rand(0.5, 1) * life, color, size: Math.random() < 0.5 ? 1 : 2 });
    }
  }
  function after(t, fn) { B.timers.push({ t, fn }); }
  /** 머리 위 이모티콘 말풍선 */
  function emote(who, name, life) { if (B.fxOn && who) who.emote = { n: name, t: 0, life: life || 1.4 }; }
  B.emote = emote;
  function say(who, lines) { if (B.fxOn) G.emit('say', who, U.pick(lines)); }
  function stars(x, y, n, color, big) {
    if (!B.fxOn) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = U.rand(2, big ? 12 : 7);
      fx({ k: 'star', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: U.rand(big ? 4 : 2.5, big ? 8 : 5), life: U.rand(0.16, 0.28), color: color || '#fff6a8', rot: Math.random() * 1.5 });
    }
  }
  const CONFETTI = ['#ff6b7f', '#ffd23f', '#6fd451', '#5bb8ff', '#c48aff', '#ffffff'];
  B.confetti = function (n) {
    if (!B.fxOn) return;
    for (let i = 0; i < (n || 36); i++) {
      fx({ k: 'part', x: U.rand(0, B.viewW), y: B.top + U.rand(-14, 4), vx: U.rand(-18, 18), vy: U.rand(20, 80), g: 70, life: U.rand(1.1, 1.9), color: U.pick(CONFETTI), size: Math.random() < 0.5 ? 2 : 3, spin: true });
    }
  };
  B.levelFx = function () {
    const h = B.hero;
    fx({ k: 'pillar', x: h.x, y: h.y, life: 0.6 });
    fx({ k: 'ring', x: h.x, y: h.y - 3, r0: 4, r1: 30, life: 0.45, color: '#fff3a0' });
    stars(h.x, h.y - 16, 8, '#fff3a0', true);
    emote(h, 'star', 1.6);
  };
  // 용사들은 자기들을 소환해 놓고 깜빡한 '여신님'(= 플레이어)에게 말을 건다
  const LINES = {
    idle: ['여신님, 보고 계시죠?', '또 폰만 보시는 거 아니죠…?', '방치돼도 괜찮아요. 익숙하니까…', '저희끼리도 잘해요! 진짜예요!', '여신님 간식 드시러 가셨나…', '소환만 해 놓고… 흥.', '오늘은 몇 시간 방치하실 거예요?', '가끔 쓰다듬어 주셔도 되는데…', '골드는 제가 벌게요, 여신님은 쉬세요', '레벨 오르면 칭찬해 주실 거죠?', '여신님 없이도 씩씩하게!', '방치가 체질이 되어 버렸어…', '화면 한 번만 눌러 주세요, 네?'],
    boss: ['여신님! 지금은 좀 봐 주세요!', '크다…! 가호가 필요해요!', '쫄지 마, 방치된 용사의 저력!'],
    bossSay: ['여신에게 버림받은 녀석들이군!', '주인 없는 용사 따위!', '너희 여신은 자러 갔다던데?', '여긴 못 지나간다!'],
    bossReply: ['버, 버림받은 거 아니거든!', '잠깐 깜빡하신 것뿐이야!', '여신님은 바쁘신 거라고!'],
    clear: ['여신님, 방금 거 보셨죠?!', '칭찬은… 나중에 몰아서 받을게요', '해냈다! 방치의 힘!', '다음으로 가요!'],
    fail: ['으악… 여신님, 조금만 도와주세요…', '강해져서 다시 올게요…', '이건 방치 탓이에요, 흥!'],
    bless: ['헤헤, 여신님 손길이다!', '역시 보고 계셨군요!', '가호 감사합니다!', '힘이 나요!', '더, 더 해 주세요!', '오늘은 방치 아니네요!'],
    back: ['여신님! 돌아오셨군요!', '어디 갔다 오셨어요…?', '기다렸어요!', '앗, 여신님이다!'],
    power: ['힘이 솟아요!', '여신님 감사합니다!', '근육이… 커졌어요!', '이 힘이면 보스도 한 방!', '골드는 이렇게 쓰는 거죠!'],
    gear: {
      weapon: ['새 무기다! 여신님 최고!', '오, 손에 착 감겨요!', '이거면 보스도 문제없어요!'],
      armor: ['튼튼해요! 이제 안 아파요!', '반짝반짝 새 갑옷!'],
      acc: ['예쁘다… 저 어때요?', '목걸이다! 소중히 할게요!'],
    },
    gachaGreat: ['여신님… 혹시 금손이세요?!', '이건 전설이에요! 전설!', '와아아아! 대박!!'],
    gachaGood: ['오, 좋은 거 나왔다!', '반짝반짝! 감사합니다!', '이번 소환 괜찮은데요?'],
    gachaMeh: ['다, 다음엔 좋은 거 나올 거예요!', '…괜찮아요, 합성하면 돼요!'],
    skill: ['새 기술 연습해 볼게요!', '이 기술, 멋지게 써 볼게요!'],
    quest: ['의뢰 들어주셔서 감사해요!', '역시 여신님!', '다음 의뢰도 잘 부탁해요!'],
    daily: ['오늘 할 일 끝! 여신님 최고!', '오늘은 방치 아니었네요! 헤헤'],
    // 화면을 켜 둔 채 손을 떼고 있을 때 (1분, 3분, 10분 이후)
    afk: [
      ['여신님…? 화면 켜 놓고 어디 가셨어요?', '혹시… 또 딴짓하세요?', '여신님? 여보세요~?'],
      ['쉿, 여신님 주무시나 봐', '다들 조용히 싸우자…', '켜 놓고 주무시는 거 다 알아요'],
      ['이게 진짜 방치구나…', '괜찮아요, 저희는 익숙하니까요', '여신님 몫까지 열심히 벌게요!', '(깨시면 칭찬받아야지…)'],
    ],
  };
  B.LINES = LINES;
  Object.assign(B, { addFx: fx, sfx, particles, after, stars, say });
  function mobCenter(m) { return [m.x, m.y - m.h * m.scale * 0.5]; }

  // ------------------------------------------------------------ 몬스터 생성
  function makeMob(key, stage, opt) {
    opt = opt || {};
    const seen = G.S.seenMobs || (G.S.seenMobs = {});
    if (!seen[key] && B.fxOn) { seen[key] = 1; if (Object.keys(seen).length > 3) G.emit('newmob', key); }
    const def = D.MOBS[key];
    const sz = frameSize(key + '_idle_f0');
    const scale = opt.scale || 1;
    const m = {
      id: B.nextId++, key, def, name: opt.name || def.name,
      x: opt.x, y: opt.y, w: sz[0], h: sz[1], scale,
      hp: 1, maxHp: 1, atk: 1,
      spd: (def.spd || 30) * (opt.boss ? 0.8 : 1), state: 'walk', atkT: U.rand(0.3, 0.9), atkInt: opt.boss ? 1.5 : 1.3,
      deadT: 0, hitT: 0, kb: 0, lungeT: 1, freezeT: 0, animT: Math.random(), sq: 0, emote: null, tvx: 0, tvy: 0, spin: 0,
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
    // 등장 연출: 싸울 자리 바로 위 하늘에서 떨어진다
    m.x = B.hero.x + 15 + m.w * scale * 0.32 + 8;
    m.drop = { t: -B.INTRO_DROP_AT, dur: 0.36 };
    m.state = 'fight';
    B.boss = m;
    run('bossStart', m);
    return m;
  }

  function clearMobs(poof) {
    if (B.boss) run('battleEnd');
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
    B.theme = 'o' + D.chapterOf(G.S.stage).theme;
    B.spawnT = 0.3;
    G.emit('stage');
  };

  /** 보스가 나오기까지 잡을 수. 예전에 한참 지나온 길은 빨리 지나간다 (재소환 뒤 같은 길을 되풀이하지 않게) */
  B.killsNeed = () => (G.S.stage <= G.S.maxStage - D.FAST_BACK ? D.KILLS_FAST : D.KILLS_PER_STAGE);
  B.canChallenge = function () {
    return B.mode === 'stage' && B.kills >= B.killsNeed() && B.hero.state !== 'dead' && !B.pendingBoss;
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
      spawnBoss(key, S.stage, D.CHAPTER_BOSS_HP, D.BOSS_ATK * 1.3, D.MOBS[key].name, 1.45);
    } else {
      const key = ch.mobs[(ch.sub - 1) % ch.mobs.length];
      spawnBoss(key, S.stage, D.BOSS_HP, D.BOSS_ATK, '정예 ' + D.MOBS[key].name, 1.9);
    }
    B.intro = B.INTRO_LEN;
    sfx('warn');
    after(0.35, () => sfx('boss'));
    emote(B.hero, 'exclamation', 1.3);
    for (const a of B.allies) emote(a, U.pick(['exclamation', 'alert', 'drops']), 1.2);
    const bossRef = B.boss;
    const taunt = Math.random() < 0.6;          // 매번 떠들면 질리므로 가끔만 도발한다
    after(1.3, () => { if (B.boss === bossRef) { emote(bossRef, 'anger', 1.5); sfx('roar'); if (taunt) say('boss', LINES.bossSay); } });
    after(4.1, () => {
      if (!taunt || B.boss !== bossRef || B.hero.state === 'dead') return;
      // 광신도 성기사가 있으면 여신님 험담에 먼저 발끈한다
      if (B.allies.some((a) => a.key === 'knight_f') && Math.random() < 0.7) say('knight_f', ['여신님을 모욕하다니, 용서 못 한다!', '감히 여신님을! 각오해라!']);
      else say('hero', Math.random() < 0.6 ? LINES.bossReply : LINES.boss);
    });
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
      if (chapterBoss && ch.loop >= 1) { reward.gem += D.LOOP_BONUS.gem; reward.scroll = D.LOOP_BONUS.scroll; reward.loop = true; }
      S.maxStage = S.stage + 1;
    }
    // 별가루: 200 이후 스테이지는 깰 때마다 (처음이 아니어도)
    { const d = D.STAR.dust(S.stage); if (d > 0) { const open = !!S.star; G.starS(); reward.dust = d; if (!open) G.emit('starOpen'); if (B.hero) B.text(B.hero.x, B.hero.y - 34, '별가루 +' + d, 'item'); } }
    G.gain(reward);
    // 유물 조각: 챕터 첫 정복 5개, 보스 25% 확률로 1개
    const drops = first && chapterBoss ? 5 : Math.random() < 0.25 * (G.event().bossRelic || 1) ? 1 : 0;
    if (drops) G.emit('relicdrop', G.dropRelic(drops));
    G.count('boss');
    S.bossWait = 0;
    const prevTheme = D.chapterOf(S.stage).theme;
    S.stage++;
    const best = S.rb.best < S.stage;      // 이번 원정 최고를 넘었는가 (처음 깨는 스테이지도 여기에 든다)
    if (best) {
      S.rb.best = S.stage;
      // 기록을 넘었다: 응원이 조금 줄어든다
      const c0 = G.cheerStep();
      if (c0) { S.cheerT = Math.max(0, (c0 - D.CHEER.clear) * D.CHEER.step); G.calc(); }
      else S.cheerT = 0;
    }
    B.kills = 0;
    // 보스와 거의 같은 때 쓰러졌어도 이겼으면 일으킨다 (남은 쓰러짐 처리가 다음 스테이지에서 후퇴로 처리되지 않게)
    B.hero.hp = G.C.hp; B.hero.state = 'run'; B.hero.deadT = 0;
    sfx('clear');
    B.confetti(chapterBoss ? 70 : 30);
    emote(B.hero, U.pick(['heart', 'music', 'laugh', 'star']), 1.6);
    for (const a of B.allies) if (Math.random() < 0.6) emote(a, U.pick(['music', 'laugh', 'heart']), 1.4);
    if (chapterBoss || Math.random() < 0.3) say('hero', LINES.clear);
    G.emit('stageclear', { stage: S.stage - 1, first, best, reward, chapterBoss, newChapter: D.chapterOf(S.stage).theme !== prevTheme });
    B.startStage();
    B.spawnT = 1.0;
    G.save();
  }

  /** 보스에 지거나 쓰러져 물러났을 때: 그때의 전투력을 적고, 자동 도전은 켜 둔 채 지금보다 강해질 때까지 기다린다.
   *  직접 끈 자동 도전은 그대로 두지만 전투력은 적어 둔다 (안내 고리가 보스 대신 강화를 짚게).
   *  이미 약한 동안이면 처음 진 때의 기준을 그대로 둔다 (기다리다 또 쓰러질 때마다 올리면 영영 다시 도전하지 못한다) */
  function bossWait() {
    const S = G.S;
    if (!G.bossWeak()) S.bossWait = G.C.powerBase;
  }

  function failBoss(reason) {
    bossWait();
    clearMobs(true);
    B.hero.hp = G.C.hp; B.hero.state = 'run'; B.hero.deadT = 0;
    sfx('fail');
    emote(B.hero, 'drops', 1.8);
    say('hero', LINES.fail);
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
    B.mode = 'dungeon'; B.pendingBoss = 0; B.hold = false;
    B.dg = { type, lv, stage: def.stageOf(lv), total: 0, spawned: 0, killed: 0 };
    B.timeMax = B.timeLeft = def.time;
    B.theme = 'd' + def.theme;
    B.hero.hp = G.C.hp;
    G.count('dg_enter');
    if (type === 'gold') {
      B.dg.total = 12;
      B.spawnT = 0.5;
    } else if (type === 'stone') {
      B.dg.total = 1;
      spawnBoss('ogre_gold', B.dg.stage, 25, 2, '광산 골렘', 1.45);
    } else if (type === 'raid') {
      B.dg.total = 1; B.dg.dmg = 0; B.dg.unit = D.monHp(S.maxStage);
      spawnBoss(G.raidBoss(), S.maxStage, 1e7, 1.6, '거대 ' + D.MOBS[G.raidBoss()].name, 2.2);
    } else if (type === 'tome') {
      B.dg.total = 1;
      spawnBoss('big_zombie_dark', B.dg.stage, 26, 2.2, '서고의 사서', 1.45);
    } else if (type === 'rush') {
      B.dg.total = 1e9; B.dg.n = 0;
      rushNext();
    } else if (type === 'trial') {
      B.dg.total = 1;
      const rk = D.RANKS[lv];
      spawnBoss(rk.boss, B.dg.stage, 22, 2.2, rk.name + ' 시험관', 1.6);
    } else {
      B.dg.total = 1;
      const key = D.TOWER_BOSSES[(lv - 1) % D.TOWER_BOSSES.length];
      spawnBoss(key, B.dg.stage, 30, 2.4, lv + '층 수호자', 1.45);
    }
    if (B.boss) B.intro = B.INTRO_LEN;           // 던전 보스도 하늘에서 떨어지는 등장 연출
    sfx('boss');
    G.emit('dungeon', type, lv);
    return true;
  };

  /** 보스 러시: 다음 보스 등장 (n번째, 0부터) */
  function rushNext() {
    const R = D.RUSH, n = B.dg.n, key = D.TOWER_BOSSES[n % D.TOWER_BOSSES.length];
    const stage = Math.max(5, B.dg.stage - R.back + n * R.step);
    spawnBoss(key, stage, R.hp, R.atk, (n + 1) + '번째 ' + D.MOBS[key].name, 1.45);
    if (n > 0) { B.boss.drop = { t: 0, dur: 0.36 }; G.emit('rushnext', n + 1); }
  }

  function grantDungeon(type, lv) {
    const r = D.dungeonReward(type, lv);
    if (r.gold) r.gold = Math.floor(r.gold * G.C.goldMul);
    G.gain(r);
    return r;
  }

  function endDungeon(win) {
    const S = G.S, dg = B.dg;
    let reward = null, raid = null, rush = null, relic = null;
    if (dg.type === 'raid') {
      // 토벌은 실패가 없다: 준 피해만큼 점수
      win = true;
      G.raidWeek();
      const r = S.raid, score = Math.floor(dg.dmg / dg.unit);
      r.total += score; r.best = Math.max(r.best, score);
      raid = { score, total: r.total, gem: 0, relic: [] };
      while (r.got < D.RAID_TIERS.length && r.total >= D.RAID_TIERS[r.got]) {
        const rw = D.RAID_REWARD[r.got];
        raid.gem += rw.gem; raid.relic = raid.relic.concat(G.dropRelic(rw.relic)); r.got++;
      }
      if (raid.gem) G.gain({ gem: raid.gem });
    }
    if (dg.type === 'rush') {
      // 러시도 실패가 없다: 잡은 수가 기록
      win = true;
      G.rushWeek();
      const r = S.rush, n = dg.killed;
      rush = { n, best: Math.max(r.best, n), isBest: n > r.best, gem: 0, stone: 0 };
      r.best = rush.best; dg.lv = n;
      while (r.got < D.RUSH_TIERS.length && r.best >= D.RUSH_TIERS[r.got]) { const rw = D.RUSH_REWARD[r.got]; rush.gem += rw.gem; rush.stone += rw.stone; r.got++; }
      if (n > 0) { G.count('rushKill', n); G.count('boss', n); }      // 러시에서 잡은 보스도 미션과 업적의 '보스 처치'로 센다
      if (rush.gem) G.gain({ gem: rush.gem, stone: rush.stone });
    }
    if (win) {
      const def = D.DUNGEONS[dg.type];
      if (def.keys) S.dg[dg.type].keys--;
      S.dg[dg.type].lv = Math.max(S.dg[dg.type].lv, dg.lv);
      if (dg.type === 'trial') { S.rank = Math.max(S.rank, dg.lv); G.calc(); }
      if (dg.type === 'tower') { relic = G.dropRelic(2); G.emit('relicdrop', relic); }
      reward = grantDungeon(dg.type, dg.lv);
      G.count(dg.type === 'tower' ? 'tower' : 'dg_' + dg.type);
      // 보스를 쓰러뜨리고 이긴 던전(광산, 서고, 탑, 승급 시련)도 '보스 처치'로 센다. 황금 던전은 미믹이고 토벌은 쓰러뜨리지 않는다
      if (dg.type !== 'gold' && dg.type !== 'raid' && dg.type !== 'rush') G.count('boss');
      sfx('clear');
    } else {
      sfx('fail');
    }
    clearMobs(true);
    B.hero.hp = G.C.hp; B.hero.state = 'run'; B.hero.deadT = 0;
    G.emit('dungeonEnd', { win, type: dg.type, lv: dg.lv, reward, raid, rush, relic });
    B.startStage();
    B.spawnT = 1.0;
    G.save();
  }
  // 마지막 상대를 쓰러뜨리고 이긴 것으로 끝나기를 기다리는 0.7초 사이의 '나가기'는 받지 않는다 (쓰러뜨렸는데 '도전 실패'가 되지 않게. 러시는 total 이 아주 커서 늘 나갈 수 있다)
  B.leaveDungeon = function () { if (B.mode === 'dungeon' && !(B.dg.total && B.dg.killed >= B.dg.total)) endDungeon(false); };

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
    // 판이 바뀌며 치운 몬스터(B.mobs 에 없음)는 맞지 않는다. 날아가던 투사체나 돌진이 앞 판 몬스터를 쓰러뜨려 새 던전의 처치로 세지 않게
    if (m.state === 'dead' || B.mobs.indexOf(m) < 0) return;
    opt = opt || {};
    if (m.boss && G.C.relic.boss) d.dmg *= 1 + G.C.relic.boss;
    run('dmg', { m, d, opt });
    if (B.dg && B.dg.type === 'raid' && m.boss) B.dg.dmg += Math.min(d.dmg, Math.max(0, m.hp));
    m.hp -= d.dmg;
    m.hitT = 0.12;
    B.combo = (B.comboT > 0 ? B.combo : 0) + 1; B.comboT = 1.6;
    const rec = G.S.rec; if (B.combo > rec.combo) rec.combo = B.combo; if (d.dmg > rec.hit) rec.hit = d.dmg;
    m.sq = 0.16;
    if (!m.boss) m.kb = Math.min(5, m.kb + (d.crit ? 3.5 : 1.8));
    const c = mobCenter(m);
    if (!opt.noSpark) stars(c[0], c[1], d.crit ? 3 : 1, d.crit ? '#ffe45c' : (opt.color || '#ffffff'), d.crit);
    if (d.crit && !opt.quiet) B.hitStop = Math.max(B.hitStop, 0.05);
    B.text(m.x, m.y - m.h * m.scale - 3, U.fmt(Math.max(1, d.dmg)), d.crit ? 'crit' : (opt.style || 'dmg'));
    if (d.crit && !opt.quiet) { B.shake = Math.max(B.shake, 0.12); }
    if (!opt.noSpark) particles(c[0], c[1], d.crit ? 6 : 3, opt.color || '#fff3c4', 55, 0.3);
    if (m.hp <= 0) killMob(m);
    run('hit', { m, d, opt });
  }
  B.hurtMob = hurtMob;

  function killMob(m) {
    const S = G.S, C = G.C;
    m.state = 'dead'; m.deadT = 0; m.hp = 0;
    { const dk = B.mode === 'dungeon' && B.dg ? 'dg_' + B.dg.type : D.MOBS[m.key] ? m.key : ''; if (dk) { if (!S.dex) S.dex = {}; S.dex[dk] = (S.dex[dk] || 0) + 1; } }   // 던전 상대는 도감 특별편으로
    m.tvx = m.boss ? 14 : U.rand(34, 70); m.tvy = m.boss ? -40 : -U.rand(70, 120); m.spin = m.boss ? 2 : U.rand(7, 13);
    const c = mobCenter(m);
    stars(c[0], c[1], m.boss ? 14 : 4, '#fff6a8', m.boss);
    if (m.boss) B.hitStop = Math.max(B.hitStop, 0.3);
    if (B.fxOn) {
      fx({ k: 'puff', x: c[0], y: c[1], r: 7 * m.scale, life: 0.4, seed: Math.random() * 6 });
      particles(c[0], c[1], m.boss ? 26 : 7, '#ffffff', m.boss ? 110 : 70, 0.5);
    }
    sfx('die');
    if (m.goldMul > 0) {
      const gold = D.monGold(m.stage) * C.goldMul * m.goldMul;
      S.gold += gold; S.rec.gold += gold;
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
    run('kill', m);
    if (B.mode === 'stage') {
      B.kills++;
      if (B.kills === B.killsNeed()) G.emit('bossReady');
    } else if (B.mode === 'boss' && m === B.boss) {
      B.shake = 0.45; B.flash = 0.18;
      // 이번 보스전의 보스일 때만 (주인공이 쓰러져 진 뒤 곧바로 다시 도전한 새 보스전에서 앞 보스의 클리어가 돌지 않게)
      after(0.7, () => { if (B.mode === 'boss' && B.boss === m) stageClear(); });
    } else if (B.mode === 'dungeon') {
      B.dg.killed++;
      if (B.dg.type === 'rush') {
        B.shake = 0.35; B.flash = 0.14; B.dg.n++;
        B.timeLeft = Math.min(B.timeMax, B.timeLeft + D.RUSH.bonus);
        // 이번 러시일 때만 (러시가 끝나고 곧바로 다시 들어간 새 러시에 앞 러시의 다음 보스가 겹쳐 나오지 않게)
        const dg = B.dg;
        after(0.6, () => { if (B.mode === 'dungeon' && B.dg === dg) rushNext(); });
      } else if (B.dg.killed >= B.dg.total) {
        B.shake = 0.4; B.flash = 0.16;
        // 이번 던전일 때만 (진 뒤 곧바로 다시 들어간 던전이 싸움 없이 이긴 것으로 끝나지 않게)
        const dg = B.dg;
        after(0.7, () => { if (B.mode === 'dungeon' && B.dg === dg) endDungeon(true); });
      }
    }
  }

  function hurtHero(dmg, from) {
    const h = B.hero;
    if (h.state === 'dead') return;
    dmg = run('heroHurt', { dmg, from }).dmg;
    if (!(dmg > 0)) return;
    h.hp -= dmg;
    h.hurtT = 0.14;
    if (Math.random() < 0.35) B.text(h.x - 6, h.y - 26, '-' + U.fmt(Math.max(1, dmg)), 'hurt');
    if (!h.lowHp && h.hp > 0 && h.hp < G.C.hp * 0.3) { h.lowHp = true; emote(h, 'drops', 1.4); }
    if (h.hp <= 0) { const o = run('heroDown', { save: 0 }); if (o.save > 0) h.hp = G.C.hp * o.save; }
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
    // 일반 스테이지에서 쓰러지면 한 스테이지 후퇴하고, 더 강해질 때까지 그 앞으로 나가지 않는다
    bossWait();
    if (S.stage > 1) S.stage--;
    B.kills = 0;
    clearMobs(true);
    h.hp = G.C.hp; h.state = 'run'; h.deadT = 0;
    emote(h, 'drops', 1.8);
    say('hero', LINES.fail);
    G.emit('retreat');
    B.startStage();
    B.spawnT = 1.0;
  }

  // ------------------------------------------------------------ 여신의 손길 (전투 화면 터치)
  B.blessT = 0; B.blessN = 0;
  B.bless = function (wx, wy) {
    const h = B.hero;
    if (h.state === 'dead') return false;
    if (wx === undefined) { wx = h.x + 40; wy = h.y - 12; }
    fx({ k: 'tap', x: wx, y: wy, life: 0.32 });
    if (B.blessT > 0) return false;
    B.blessT = 0.16;
    B.blessN++;
    G.count('bless');
    let m = null, best = 1e9;
    for (const o of B.mobs) {
      if (o.state === 'dead' || !onScreen(o)) continue;
      const c = mobCenter(o), d = Math.hypot(c[0] - wx, c[1] - wy);
      if (d < best) { best = d; m = o; }
    }
    if (m) {
      fx({ k: 'pillar', x: m.x, y: m.y, life: 0.28, thin: true });
      hurtMob(m, heroDamage(0.6 * (G.event().bless || 1)), { color: '#fff3a0', style: 'ally', quiet: true });
    } else {
      stars(wx, wy, 3, '#fff3a0');
    }
    if (B.blessN % 12 === 1) { emote(h, U.pick(['heart', 'hearts', 'faceHappy', 'music']), 1.3); if (Math.random() < 0.7) say('hero', LINES.bless); }
    run('tap', { x: wx, y: wy, m });
    sfx('card');
    return true;
  };
  B.hurtHero = hurtHero;

  // ------------------------------------------------------------ 플레이어 행동에 대한 반응
  const REACT_GAP = { upgrade: 30, gear: 6, gacha: 4, newAlly: 4, skill: 10, quest: 20, daily: 10 };
  const lastReact = {};
  let lastAny = -Infinity;
  /** kind 에 맞는 대사와 이모티콘. 너무 자주 떠들지 않도록 종류별과 전체 간격을 둔다 */
  B.react = function (kind, arg) {
    const h = B.hero;
    if (!B.fxOn || h.state === 'dead') return false;
    const now = performance.now() / 1000;      // 기기 시계가 뒤로 가도 대사가 끊기지 않게
    const force = kind === 'afk' || kind === 'back';
    if (!force && (now - lastAny < 3 || (lastReact[kind] && now - lastReact[kind] < (REACT_GAP[kind] || 10)))) return false;
    let lines = null, em = null;
    switch (kind) {
      case 'upgrade': if (Math.random() > 0.35) return false; lines = LINES.power; em = 'exclamation'; break;
      case 'gear': lines = LINES.gear[arg] || LINES.gear.weapon; em = 'star'; break;
      case 'gacha':
        if (arg >= 4) { lines = LINES.gachaGreat; em = 'hearts'; } else if (arg >= 3) { lines = LINES.gachaGood; em = 'stars'; } else if (Math.random() < 0.3) { lines = LINES.gachaMeh; em = 'drop'; } else return false;
        break;
      case 'newAlly': { const n = D.ALLIES[arg].name; lines = [n + ', 환영해!', '어서 와, ' + n + '!', '새 동료다! 반가워, ' + n + '!']; em = 'heart'; break; }
      case 'skill': lines = LINES.skill; em = 'idea'; break;
      case 'quest': if (Math.random() > 0.5) return false; lines = LINES.quest; break;
      case 'daily': lines = LINES.daily; em = 'stars'; break;
      case 'afk': lines = LINES.afk[Math.min(arg, LINES.afk.length - 1)]; em = arg === 0 ? 'question' : (arg === 1 ? 'sleep' : 'drop'); break;
      case 'back':
        lines = LINES.back; em = 'exclamations';
        for (const a of B.allies) emote(a, U.pick(['heart', 'hearts', 'faceHappy']), 1.6);
        break;
      default: return false;
    }
    lastReact[kind] = now; lastAny = now;
    if (em) emote(h, em, 1.6);
    if (lines) say('hero', lines);
    return true;
  };

  // ------------------------------------------------------------ 대상 선택
  function frontMob() {
    let best = null;
    for (const m of B.mobs) {
      if (m.state === 'dead') continue;
      if (!best || m.x < best.x) best = m;
    }
    return best;
  }
  function updateDash(dt) {
    const h = B.hero, d = h.dash;
    d.t += dt;
    if (d.t <= d.dur) {
      const p = d.t / d.dur;
      h.x = U.lerp(d.x0, d.x1, 1 - (1 - p) * (1 - p));
      B.scroll += 260 * dt;
      if (B.fxOn) for (let i = 0; i < 3; i++) fx({ k: 'speed', x: h.x + U.rand(-10, 60), y: h.y - U.rand(2, 26), len: U.rand(14, 34), life: U.rand(0.12, 0.22), vx: -420 });
    } else if (!d.hit) {
      d.hit = true;
      // 지나친 적들을 한꺼번에 벤다
      d.list.forEach((m, i) => {
        if (m.state === 'dead') return;
        const c = mobCenter(m);
        after(i * 0.03, () => {
          if (m.state === 'dead') return;
          fx({ k: 'slash', x: c[0], y: c[1], life: 0.2, big: true, color: d.big ? '#bfe8ff' : '#ffffff' });
          hurtMob(m, heroDamage(d.pct), { color: d.big ? '#bfe8ff' : '#ffffff' });
        });
      });
      B.shake = Math.max(B.shake, d.big ? 0.32 : 0.2); B.hitStop = 0.07; B.flash = Math.max(B.flash, d.big ? 0.12 : 0.05);
      sfx('crit');
    } else {
      const p = Math.min(1, (d.t - d.dur - 0.08) / d.back);
      if (p > 0) h.x = U.lerp(d.x1, HERO_X, p * p);
      if (p >= 1) { h.x = HERO_X; h.dash = null; }
    }
    if (h.dash || d) { (h.trail = h.trail || []).push({ x: h.x, t: 0 }); }
  }
  B.frontMob = frontMob; B.mobCenter = mobCenter;
  function aliveMobs() { return B.mobs.filter((m) => m.state !== 'dead'); }
  function onScreen(m) { return m.x < B.viewW + 4; }
  B.aliveMobs = aliveMobs; B.onScreen = onScreen;

  // ------------------------------------------------------------ 스킬
  B.skillReady = function (key) { return !(B.cd[key] > 0); };

  B.cast = function (key, auto) {
    const def = D.SKILLS[key], h = B.hero;
    if (!def || !G.S.skills.lv[key] || B.cd[key] > 0 || h.state === 'dead') return false;
    const target = frontMob();
    const hasTarget = target && onScreen(target);
    const lvPct = G.skillPct(key) * (1 + G.C.relic.skill);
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
      if (def.type === 'dash') {
        // 돌진: 앞의 적들을 꿰뚫고 지나갔다가 제자리로 돌아온다
        const list = aliveMobs().filter(onScreen).sort((a, b) => a.x - b.x).slice(0, def.reach);
        const endX = Math.min(B.viewW - 10, list[list.length - 1].x + 16);
        h.dash = { t: 0, dur: def.reach > 3 ? 0.17 : 0.12, x0: h.x, x1: endX, back: 0.24, hit: false, list, pct: lvPct, big: def.reach > 3 };
        h.trail = h.trail || [];
        h.swingT = -1;
        sfx('slash1'); sfx('wind');
      } else if (key === 'strike') {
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
    if (def.grade >= 3 && B.fxOn) { G.emit('cutin', key); B.hitStop = Math.max(B.hitStop, 0.1); }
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

  // ------------------------------------------------------------ 동료 필살기
  function allyUlt(a, ult) {
    const pct = G.allyPct(a.key) * ult.pct, list = aliveMobs().filter(onScreen), h = B.hero;
    if (!list.length) return;
    emote(a, 'exclamations', 1); B.text(a.x, a.y - 30, ult.name + '!', 'item');
    G.emit('allyult', a.key, ult.name);
    const hit = (m, mul, col) => { if (m.state !== 'dead') hurtMob(m, heroDamage(pct * (mul || 1)), { style: 'ally', color: col || '#fff' }); };
    switch (a.key) {
      case 'elf_f':   // 화살비: 화면의 적들에게 화살이 쏟아진다
        for (let i = 0; i < 10; i++) after(i * 0.06, () => { const m = U.pick(aliveMobs().filter(onScreen)); if (!m) return; const c = mobCenter(m);
          B.projs.push({ side: 'hero', frames: ['fx_parrow'], x: c[0] - 30, y: c[1] - 70, target: m, tx: c[0], ty: c[1], speed: 320, scale: 0.7, rotate: true, t: 0, onHit: (x, y, mm) => { if (mm) hit(mm, 0.3, '#c8ff9a'); } }); });
        sfx('shoot'); break;
      case 'lizard_m':   // 대지 강타: 충격파 + 잠깐 기절
        fx({ k: 'ring', x: h.x + 20, y: h.y - 2, r0: 6, r1: 70, life: 0.5, color: '#e0b070' }); B.shake = Math.max(B.shake, 0.3);
        list.forEach((m) => { hit(m, 1, '#ffd9a0'); if (!m.boss) m.freezeT = Math.max(m.freezeT, 0.8); }); sfx('land'); break;
      case 'wizzard_m': {   // 작은 유성
        const m = list[0], tx = m.x, ty = m.y - 2;
        fx({ k: 'meteor', x: tx - 60, y: ty - 100, tx, ty, life: 0.3 });
        after(0.3, () => { fx({ k: 'spr', frames: ['fx_fcloud0', 'fx_fcloud1', 'fx_fcloud2'], x: tx, y: ty - 8, scale: 1.4, life: 0.4, fps: 9, add: true }); B.shake = Math.max(B.shake, 0.2);
          aliveMobs().forEach((o) => { if (Math.abs(o.x - tx) < 36) hit(o, 1, '#ff9a3c'); }); sfx('fire'); });
        break;
      }
      case 'elf_m': {   // 그림자 일격: 가장 강한 적 하나를 크게
        const m = list.reduce((x, y) => (y.hp > x.hp ? y : x)), c = mobCenter(m);
        fx({ k: 'slash', x: c[0], y: c[1], life: 0.25, big: true, color: '#c9a0ff' }); fx({ k: 'spr', frames: ['fx_burst_m'], x: c[0], y: c[1], scale: 1.4, life: 0.3, add: true, fade: true });
        hit(m, 1, '#c9a0ff'); B.hitStop = 0.05; sfx('crit'); break;
      }
      case 'wizzard_f':   // 얼음 폭풍: 모두 얼린다
        list.forEach((m) => { const c = mobCenter(m); fx({ k: 'spr', frames: ['fx_frost0', 'fx_frost1'], x: c[0], y: c[1], scale: 1.2, life: 0.4, fps: 6, add: true }); hit(m, 1, '#bdf1ff'); if (m.state !== 'dead') m.freezeT = Math.max(m.freezeT, m.boss ? 1 : 2.5); });
        B.flash = Math.max(B.flash, 0.1); sfx('ice'); break;
      case 'lizard_f': {   // 맹독 안개: 넓은 독구름이 계속 피해
        const cx = list[0].x + 10;
        fx({ k: 'cloud', frames: ['fx_pcloud0', 'fx_pcloud1', 'fx_pcloud2'], x: cx, y: HERO_Y - 6, life: 4.2, radius: 50 });
        for (let i = 0; i < 8; i++) after(0.3 + i * 0.5, () => aliveMobs().forEach((m) => { if (Math.abs(m.x - cx) < 50) hurtMob(m, heroDamage(pct), { style: 'poison', color: '#8cff6a', noSpark: true, quiet: true }); }));
        sfx('wind'); break;
      }
      case 'knight_f':   // 성광: 기사 회복 + 빛줄기
        fx({ k: 'beam', x: h.x + 6, y: h.y - 12, life: 0.5 }); fx({ k: 'pillar', x: h.x, y: h.y, life: 0.5 });
        h.hp = Math.min(G.C.hp, h.hp + G.C.hp * 0.25); B.text(h.x, h.y - 30, '+' + U.fmt(G.C.hp * 0.25), 'heal');
        after(0.1, () => list.forEach((m) => hit(m, 1, '#fff2b0'))); sfx('zap'); break;
    }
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

  function tickFx(dt, running) {
    for (let i = B.fx.length - 1; i >= 0; i--) {
      const f = B.fx[i];
      f.t += dt;
      if (f.k === 'part') { f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; } else if (f.vx) f.x += f.vx * dt;
      if (running && (f.k === 'dust' || f.k === 'puff')) f.x -= SCROLL_SPD * dt * 0.6;
      if (f.t >= f.life) B.fx.splice(i, 1);
    }
  }

  /** 타이틀 화면용: 싸움 없이 용사들이 걷기만 한다 */
  B.attract = function (dt) {
    const h = B.hero;
    if (!B.attracting) {
      B.attracting = true;
      // 아직 동료가 없으면 타이틀에서만 원정대원들이 함께 걷는다 — 시작하면 "먼저 갈게요" 하고 앞서 달려 나간다
      if (!B.allies.length) ['elf_f', 'wizzard_m', 'lizard_m'].forEach((key, i) => B.allies.push({ key, def: D.ALLIES[key], slot: i, x: ALLY_POS[i][0], y: ALLY_POS[i][1], t: 99, shootT: 1, animT: i * 0.37, emote: null, show: true }));
    }
    B.t += dt;
    h.state = 'run'; h.animT += dt;
    B.scroll += SCROLL_SPD * dt;
    h.dustT -= dt;
    if (h.dustT <= 0) { h.dustT = 0.2; fx({ k: 'dust', x: h.x - 5, y: h.y - 1, life: 0.35, vx: -14 }); }
    for (const a of B.allies) a.animT += dt;
    tickFx(dt, true);
  };

  // ------------------------------------------------------------ 보스 등장 연출 (이 동안은 싸움, 제한 시간이 멈춘다)
  B.INTRO_LEN = 1.9; B.INTRO_DROP_AT = 0.7; B.intro = 0;
  function updateIntro(dt) {
    const h = B.hero, m = B.boss;
    B.intro -= dt;
    h.animT += dt;
    if (h.swingT >= 0) { h.swingT += dt; if (h.swingT >= h.swingDur) h.swingT = -1; }
    if (h.emote) { h.emote.t += dt; if (h.emote.t >= h.emote.life) h.emote = null; }
    for (const a of B.allies) { a.animT += dt; if (a.emote) { a.emote.t += dt; if (a.emote.t >= a.emote.life) a.emote = null; } }
    if (m && m.drop) {
      const before = m.drop.t;
      m.drop.t += dt;
      m.animT += dt;
      if (before < m.drop.dur && m.drop.t >= m.drop.dur) {
        // 쿵!
        B.shake = 0.55; B.flash = 0.16; B.hitStop = 0.08;
        sfx('land'); sfx('crit');
        const fy = m.y;
        fx({ k: 'ring', x: m.x, y: fy - 1, r0: 6, r1: 46, life: 0.45, color: '#ffd9a0' });
        fx({ k: 'ring', x: m.x, y: fy - 1, r0: 3, r1: 30, life: 0.32, color: '#ffffff' });
        for (let i = 0; i < 10; i++) fx({ k: 'puff', x: m.x + U.rand(-22, 22), y: fy - U.rand(0, 4), r: U.rand(4, 7), life: U.rand(0.35, 0.6), seed: Math.random() * 6, vx: U.rand(-40, 40) });
        particles(m.x, fy - 2, 16, '#c9a27a', 90, 0.6);
        emote(h, 'drops', 1.1);
      }
      if (m.drop.t >= m.drop.dur + 0.2) { m.emote = m.emote || null; }
    }
    if (m && m.emote) { m.emote.t += dt; if (m.emote.t >= m.emote.life) m.emote = null; }
    tickFx(dt, false);
    for (let i = B.texts.length - 1; i >= 0; i--) { const t = B.texts[i]; t.t += dt; if (t.t >= t.life) B.texts.splice(i, 1); }
    if (B.intro <= 0) { B.intro = 0; if (m) { m.drop = null; m.state = 'walk'; } }
  }

  B.endAttract = function () {
    B.attracting = false;
    for (const a of B.allies) if (a.show) { a.leaving = true; emote(a, U.pick(['music', 'laugh', 'exclamation']), 1.2); }
  };

  // ------------------------------------------------------------ 메인 업데이트
  B.update = function (dt) {
    const S = G.S, C = G.C, h = B.hero;
    if (B.hitStop > 0) { B.hitStop -= dt; dt *= 0.06; }      // 치명타와 보스 처치 순간의 짧은 멈춤
    B.t += dt;

    // 예약된 효과
    for (let i = B.timers.length - 1; i >= 0; i--) {
      const tm = B.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) { B.timers.splice(i, 1); tm.fn(); }
    }

    if (B.shake > 0) B.shake -= dt * (B.intro > 0 ? 1 : 0);
    if (B.flash > 0 && B.intro > 0) B.flash -= dt;
    if (B.intro > 0) { updateIntro(dt); return; }
    // 여신의 응원: 이번 원정의 최고 기록 근처에 막혀 있는 동안만 쌓인다 (후퇴해서 힘을 기르는 동안도 포함)
    if (B.mode === 'stage' && S.stage >= S.rb.best - 3 && S.rb.best > 10) {
      const c0 = G.cheerStep();
      S.cheerT = (S.cheerT || 0) + dt;
      if (c0 < D.CHEER.max && G.cheerStep() > c0) { G.calc(); G.emit('cheer', G.cheerStep()); }
    }

    // 쿨다운 / 버프
    for (const k in B.cd) if (B.cd[k] > 0) B.cd[k] -= dt;
    if (B.blessT > 0) B.blessT -= dt;
    if (B.buff.berserk > 0) B.buff.berserk -= dt;
    if (B.buff.haste > 0) B.buff.haste -= dt;
    if (B.shake > 0) B.shake -= dt;
    if (B.flash > 0) B.flash -= dt;
    if (B.comboT > 0) { B.comboT -= dt; if (B.comboT <= 0) B.combo = 0; }

    // ---- 영웅
    const front = frontMob();
    if (h.dash) updateDash(dt);
    if (h.trail) { for (const tr of h.trail) tr.t += dt; while (h.trail.length && h.trail[0].t > 0.22) h.trail.shift(); }
    h.animT += dt;
    if (h.hurtT > 0) h.hurtT -= dt;
    if (h.state === 'dead') {
      h.deadT += dt;
      if (h.deadT > 1.5) resolveHeroDeath();
    } else {
      h.hp = Math.min(C.hp, h.hp + C.regen * dt);
      if (h.lowHp && h.hp > C.hp * 0.5) h.lowHp = false;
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
            run('swing', { m: tg, d, n: h.swingN });
            sfx(d.crit ? 'crit' : (Math.random() < 0.5 ? 'hit1' : 'hit2'));
          }
        }
        if (h.swingT >= h.swingDur) h.swingT = -1;
      }
      if (engaged && h.atkT <= 0 && h.swingT < 0 && !h.dash) {
        h.swingT = 0; h.hitDone = false; h.swingN++;
        h.swingDur = Math.min(0.2, 0.55 / aspd);
        h.atkT = 1 / aspd;
        sfx(Math.random() < 0.5 ? 'slash1' : 'slash2');
      }
    }
    const running = h.state === 'run';
    if (running) {
      B.scroll += SCROLL_SPD * dt;
      h.dustT -= dt;
      if (h.dustT <= 0) { h.dustT = 0.2; fx({ k: 'dust', x: h.x - 5, y: h.y - 1, life: 0.35, vx: -14 }); }
    }
    if (h.emote) { h.emote.t += dt; if (h.emote.t >= h.emote.life) h.emote = null; }
    // 가끔 혼잣말
    if (B.mode === 'stage' && h.state !== 'dead') {
      B.chatT -= dt;
      const cl = G.chatLevel();      // 설정의 수다 빈도: 0 끄기, 1 적게, 2 보통, 3 자주
      // 이야기가 나오는 동안은 미룬다 (시계는 0 아래로 남아 이야기가 끝나면 바로 한마디)
      if (B.chatT <= 0 && cl > 0 && !(G.UI && G.UI.storyBusy && G.UI.storyBusy())) {
        B.chatT = U.rand(14, 26) * D.CHAT[cl].gap;
        const out = B.allies.map((x) => x.key), bt = B.fxOn && Math.random() < D.CHAT[cl].banter ? D.BANTER.concat(G.S.star && D.STAR_ORDER.some((k) => G.S.star.lv[k]) ? D.BANTER_STAR : []).filter((c) => c.every((l) => out.indexOf(l[0]) >= 0)) : [];
        if (bt.length) {
          // 대원끼리 주고받기: 한 줄씩 2.8초 간격
          const c = U.pick(bt); B.chatT = (14 + c.length * 2.8) * Math.max(1, D.CHAT[cl].gap);
          c.forEach((l, i) => setTimeout(() => { if (B.mode === 'stage' && B.allies.some((x) => x.key === l[0])) G.emit('say', l[0], l[1]); }, i * 2800));
        } else if (B.allies.length && Math.random() < 0.45) { const d = B.allies.find((x) => x.key === G.duty()), a = d && Math.random() < 0.5 ? d : U.pick(B.allies); say(a.key, a.def.talk.idle); } else say('hero', LINES.idle);
      }
    }

    // ---- 자동 스킬
    if (S.skills.auto && G.autoSkillOpen() && h.state !== 'dead') {
      const slots = S.skills.slots;
      for (let i = 0; i < slots.length; i++) if (slots[i] && !(B.cd[slots[i]] > 0)) B.cast(slots[i], true);
    }

    // ---- 동료
    for (let i = B.allies.length - 1; i >= 0; i--) {      // 타이틀에서 함께 걷던 대원들은 앞서 달려 나간다
      const a = B.allies[i];
      if (a.leaving) { a.x += 86 * dt; if (a.x > B.viewW + 16) B.allies.splice(i, 1); }
    }
    for (const a of B.allies) {
      a.animT += dt; a.shootT += dt;
      if (a.leaving) { a.animT += dt * 0.5; if (a.emote) { a.emote.t += dt; if (a.emote.t >= a.emote.life) a.emote = null; } continue; }
      if (a.emote) { a.emote.t += dt; if (a.emote.t >= a.emote.life) a.emote = null; }
      if (a.t > 0) a.t -= dt;
      if (a.t <= 0 && h.state !== 'dead' && front && front.x < B.viewW - 2) {
        allyShoot(a, front);
        a.t = a.def.interval;
      }
      // 필살기
      const ult = D.ALLY_ULT[a.key];
      if (ult && D.allyStars(G.S.allies.lv[a.key] || 0) >= 1 && h.state !== 'dead') {
        a.ultT = (a.ultT === undefined ? ult.cd * 0.5 : a.ultT) - dt;
        if (a.ultT <= 0 && front && onScreen(front)) { a.ultT = ult.cd; allyUlt(a, ult); }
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
      if (m.sq > 0) m.sq -= dt;
      if (m.emote) { m.emote.t += dt; if (m.emote.t >= m.emote.life) m.emote = null; }
      m.lungeT += dt;
      if (m.state === 'dead') {
        m.deadT += dt;
        if (running) m.x -= SCROLL_SPD * dt;
        if (m.deadT > (m.boss ? 0.9 : 0.5)) { if (B.fxOn) fx({ k: 'puff', x: m.x + m.tvx * m.deadT, y: Math.min(m.y, m.y - m.h * 0.4 + m.tvy * m.deadT + 210 * m.deadT * m.deadT), r: 6 * m.scale, life: 0.3, seed: Math.random() * 6 }); B.mobs.splice(i, 1); }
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
            if (run('mobAtk', { m, skip: false }).skip) {
              // 이번 공격은 다른 것으로 대신한다 (보스의 큰 공격 준비)
            } else if (m.ranged) {
              B.projs.push({ side: 'mob', frames: m.ranged === 'dart' ? ['fx_dart0', 'fx_dart1', 'fx_dart2'] : ['fx_sting0', 'fx_sting1'], x: m.x - 5, y: m.y - m.h * 0.6, target: null, tx: h.x, ty: h.y - 10, speed: 120, scale: 0.75, glow: m.ranged === 'dart' ? '#d07bff' : '#9dff5c', t: 0, fps: 12, dmg: m.atk, from: m });
            } else {
              m.lungeT = 0;
              hurtHero(m.atk, m);
            }
          }
        }
      }
    }

    run('tick', dt);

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
        if (p.side === 'mob') { if (h.state !== 'dead') hurtHero(p.dmg, p.from); } else p.onHit(p.tx, p.ty, p.target);
        continue;
      }
      p.x += dx / dist * step; p.y += dy / dist * step;
    }

    // ---- 연출 수명
    tickFx(dt, running);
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
        c.x = U.lerp(c.sx, B.viewW * 0.62, e); c.y = U.lerp(c.sy, B.top + 8, e);      // 화면 위 골드 표시 쪽으로
        if (k >= 1) B.coins.splice(i, 1);
      }
    }

    // ---- 진행 관리
    if (h.state !== 'dead') {
      const alive = B.mobs.some((m) => m.state !== 'dead');
      if (B.mode === 'stage') {
        // B.hold: 연속 등반에서 다음 층으로 넘어가는 사이. 보스전도 몬스터도 잠깐 멈춘다
        if (B.kills >= B.killsNeed() && S.autoBoss && !B.pendingBoss && !B.hold && !G.bossWaiting()) {
          B.pendingBoss = 1;
          after(0.45, () => { if (B.mode === 'stage' && B.pendingBoss && B.hero.state !== 'dead') startBoss(); else B.pendingBoss = 0; });
        }
        if (!alive && !B.pendingBoss && !B.hold) {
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
