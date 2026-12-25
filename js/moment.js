(globalThis.PV = globalThis.PV || {}).moment = '61d083ac';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 보스의 큰 공격과 여신 강림.
   큰 공격: 보스가 세 번에 한 번 힘을 모은다. 때맞춰 전투 화면을 누르면 여신의 방패로 막고 보스가 비틀거린다.
     막지 않아도 손해는 없다: 힘을 모으는 동안 못 때린 만큼만 아프다 (켜 두기만 하는 사람이 전보다 불리하지 않게).
   여신 강림: 지켜보는 동안 차오르는 게이지. 다 차면 버튼을 눌러 여신님을 부른다 */
(function (G) {
  'use strict';
  const D = G.D, U = G.U, B = G.B;
  // 시간은 모두 눈으로 보는 초 (배속이어도 누를 틈은 같다)
  const T = (D.MOMENT = {
    from: 3, vary: 12, every: 3,                          // 큰 공격이 나오는 스테이지, 여러 모양이 섞이는 스테이지, 몇 번째 공격마다
    win: 0.7, windup: 1.6, gap: 0.95, cast: 3, taps: 7,   // 막을 수 있는 틈, 힘 모으기, 두 번 치기의 사이, 긴 주문, 끊는 데 드는 터치
    stag: 2.5, stagMul: 2,                                // 비틀거리는 시간과 그동안 받는 피해
    gemEvery: 10, gem: 20, gemDay: 3,                     // 막은 수 10번마다 다이아, 하루 3번까지
    unlock: 5, dur: 8, mul: 2, rain: 1.2, rainGap: 0.35, beam: 1.5, beamGap: 0.12, beamR: 26,
    record: { mul: 1.25, rain: 0.3, beam: 0.35 },         // 기록을 겨루는 토벌과 러시에서는 약하게
    fill: { sec: 0.0075, kill: 0.0035, tap: 0.0012, block: 0.08, boss: 0.03 },
  });
  const VARIANT = { ogre: 'one', ogre_red: 'one', ogre_gold: 'one', ogre_frost: 'double', big_zombie: 'double', big_zombie_dark: 'cast', big_demon: 'cast', big_demon_frost: 'cast', big_demon_void: 'double', big_demon_holy: 'cast' };
  const M = (G.Moment = { charge: null, descent: null, view: null });
  const num = (v, max) => { v = +v; return v > 0 && isFinite(v) ? Math.min(v, max || 1e9) : 0; };
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  let gFix = null, dFix = null;      // 바로잡아 둔 칸 (세이브가 바뀌면 다시 본다)
  /** 방패 기록 { n: 막은 수, run: 지금 연속, best: 최고 연속, seen: 배웠는가 } */
  const guard = () => {
    const S = G.S;
    if (S.guard !== gFix || !gFix) { const g = obj(S.guard); gFix = S.guard = { n: Math.floor(num(g.n)), run: Math.floor(num(g.run)), best: Math.floor(num(g.best)), seen: g.seen ? 1 : 0 }; }
    return gFix;
  };
  /** 강림 상태 { g: 게이지 0~1, n: 부른 수, told: 열림을 알렸는가 } */
  const desc = () => {
    const S = G.S;
    if (S.descent !== dFix || !dFix) { const d = obj(S.descent); dFix = S.descent = { g: num(d.g, 1), n: Math.floor(num(d.n)), told: d.told ? 1 : 0 }; }
    return dFix;
  };
  M.guard = guard; M.state = desc;
  const spd = () => G.speedNow() || 1;
  const calm = () => (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const flash = (v) => { if (!calm()) B.flash = Math.max(B.flash, v); };
  const awake = () => typeof document !== 'undefined' && !document.hidden && !!G.UI && !G.UI.sleeping && !G.UI.modalKey;
  const record = () => B.mode === 'dungeon' && B.dg && (B.dg.type === 'raid' || B.dg.type === 'rush');
  M.open = () => G.unlocked(T.unlock);
  M.fill = function (v) { if (!M.open() || M.descent) return; const d = desc(), was = d.g; d.g = Math.min(1, d.g + v); if (was < 1 && d.g >= 1) G.emit('descentReady'); };

  // ------------------------------------------------------------ 보스의 큰 공격
  function variantOf(m) {
    if (G.S.maxStage < T.vary) return 'one';
    if (VARIANT[m.key]) return VARIANT[m.key];
    let h = 0; for (const c of m.key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return ['one', 'double', 'one', 'cast'][h % 4];
  }
  function canBig(m) {
    if (!m.boss || m !== B.boss || M.descent) return false;
    if (B.mode === 'boss') return G.S.stage >= T.from;
    return B.mode === 'dungeon' && !/^(gold|raid|rush)$/.test(B.dg.type);
  }
  B.hook('mobAtk', (o) => {
    const m = o.m;
    if (M.charge && M.charge.m === m) { o.skip = true; return; }
    if (m.stagT > 0) { o.skip = true; return; }
    if (!canBig(m)) return;
    m.bigN = (m.bigN || 0) + 1;
    if (m.bigN % T.every) return;
    o.skip = true;
    const kind = variantOf(m), s = spd(), at = kind === 'cast' ? [T.cast * s] : kind === 'double' ? [T.windup * s, (T.windup + T.gap) * s] : [T.windup * s];
    // 피해 합 = 평소 한 번 + 힘을 모으느라 못 때린 만큼. 가만히 두면 전과 같은 빠르기로 맞는다
    const total = 1 + at[at.length - 1] / m.atkInt;
    M.charge = { m, kind, at, i: 0, t: 0, s, dmg: m.atk * total / at.length, blocked: 0, taps: 0, big: total };
    B.emote(m, 'anger', 1.2); B.sfx('warn');
  });
  const inWindow = (c) => c.kind !== 'cast' && c.at[c.i] - c.t <= T.win * c.s;
  function stagger(m, sec) {
    m.stagT = Math.max(m.stagT || 0, sec * spd()); m.kb = 5; m.atkT = Math.max(m.atkT, sec * spd());
    B.emote(m, 'swirl', sec);
  }
  function endCharge() { const c = M.charge; M.charge = null; if (c && c.m.state !== 'dead') c.m.atkT = Math.max(c.m.atkT, c.m.atkInt); }
  function shieldFx(big) {
    const h = B.hero;
    M.shield = { t: 0, life: big ? 0.55 : 0.4 };
    B.addFx({ k: 'ring', x: h.x + 4, y: h.y - 11, r0: 8, r1: big ? 52 : 34, life: 0.4, color: '#fff3a0' });
    B.stars(h.x + 14, h.y - 12, big ? 12 : 6, '#fff3a0', true);
    B.particles(h.x + 14, h.y - 12, big ? 18 : 8, '#ffe28a', 110, 0.5);
    B.shake = Math.max(B.shake, 0.22); B.hitStop = Math.max(B.hitStop, 0.09); flash(0.1);
    B.sfx('crit'); B.sfx('ice');
  }
  function blocked(c) {
    const g = guard(), m = c.m, last = c.kind === 'cast' || c.i === c.at.length - 1;
    c.blocked++; g.seen = 1;
    shieldFx(last);
    if (!last) { c.t = c.at[c.i]; c.i++; return; }
    const full = c.blocked >= c.at.length, talk = g.n === 0 || Math.random() < 0.3;
    M.quietTo = B.t + 0.8 * spd();
    m.stagAt = B.t + (full && talk ? 1e9 : 0.9 * spd());      // 방패 글이나 말풍선과 겹치지 않게 조금 뒤에 '피해 ×2'를 띄운다
    endCharge();
    stagger(m, full ? T.stag : T.stag * 0.4);
    B.text(B.hero.x, B.hero.y - 32, c.kind === 'cast' ? '주문 끊기!' : '여신의 방패!', 'rare');
    if (!full) return;
    g.n++; g.run++; g.best = Math.max(g.best, g.run);
    G.count('guard'); M.fill(T.fill.block);
    if (g.n % T.gemEvery === 0) {
      G.dailyTick(); const d = G.S.daily;
      if (num(d.guard) < T.gemDay) { d.guard = num(d.guard) + 1; G.gain({ gem: T.gem }); if (G.UI && G.UI.toast) { G.UI.toast('방패 ' + g.n + '번째! 다이아 +' + T.gem, 'good'); G.UI.bump('cur-gem'); } }
    }
    if (talk) B.after(0.8 * spd(), () => B.say('hero', ['막아 주셨다! 지금이에요!', '여신님 방패, 최고!', '방금 보셨죠? 보스가 휘청해요!', '이건 여신님이랑 저랑 같이 막은 거예요!']));
  }
  function strike(c) {
    const m = c.m, last = c.i === c.at.length - 1;
    m.lungeT = 0;
    const h = B.hero;
    B.addFx({ k: 'ring', x: h.x, y: h.y - 6, r0: 4, r1: 34, life: 0.35, color: '#ff5a4d' });
    B.particles(h.x, h.y - 8, 12, '#ff7a5a', 100, 0.5);
    B.shake = Math.max(B.shake, 0.25); B.sfx('land');
    if (last) { endCharge(); if (awake()) guard().run = 0; } else c.i++;
    B.hurtHero(c.dmg, m);
  }
  /** 전투 화면을 눌렀을 때. 막았으면 true */
  M.press = function () {
    const c = M.charge;
    if (!c || B.intro > 0 || B.hero.state === 'dead') return false;
    if (c.kind === 'cast') {
      c.taps++; c.pop = 0.12; B.sfx('hit1');
      if (c.taps >= T.taps) { blocked(c); return true; }
      return false;
    }
    if (!inWindow(c)) return false;
    blocked(c); return true;
  };

  // ------------------------------------------------------------ 여신 강림
  M.ready = () => M.open() && !M.descent && desc().g >= 1 && B.hero.state !== 'dead';
  M.start = function () {
    if (!M.ready()) return false;
    const d = desc(), h = B.hero;
    d.g = 0; d.n++;
    M.descent = { t: 0, dur: T.dur, acc: 0, beamT: 0 };
    if (M.charge) { const m = M.charge.m; endCharge(); stagger(m, T.stag); }
    h.hp = G.C.hp;
    B.addFx({ k: 'pillar', x: h.x, y: h.y, life: 0.8 }); flash(0.3);
    B.sfx('rebirth'); G.count('descent');
    B.emote(h, 'exclamations', 1.6); for (const a of B.allies) B.emote(a, U.pick(['heart', 'hearts', 'faceHappy', 'exclamations']), 1.8);
    M.quietTo = B.t + 1.8 * spd();      // 내려오는 모습을 먼저 보여 주고 한마디
    B.after(1.8 * spd(), () => B.say('hero', d.n === 1 ? ['진짜로 와 주셨어!'] : ['진짜로 와 주셨어!', '여신님이다! 다들 힘내!', '오늘은 방치 아니네요!', '보고만 계신 게 아니었어!']));
    G.save();
    return true;
  };
  function extraGold(n, x, y) {
    const v = D.monGold(G.S.stage) * G.C.goldMul * n;
    if (!(v > 0) || !isFinite(v)) return;
    G.S.gold += v; G.S.rec.gold += v;
    if (B.fxOn && B.coins.length < 36) B.coins.push({ x, y, vx: U.rand(-28, 20), vy: U.rand(-95, -55), gy: 72 + U.rand(-4, 5), t: 0, phase: 0, f: Math.random() * 4 });
  }
  /** 강림하는 동안 누른 곳에 빛기둥 */
  M.beam = function (x) {
    const d = M.descent;
    if (!d || d.beamT > 0) return false;
    d.beamT = T.beamGap;
    const p = record() ? T.record.beam : T.beam;
    B.addFx({ k: 'pillar', x, y: 74, life: 0.35 }); B.addFx({ k: 'ring', x, y: 70, r0: 4, r1: T.beamR, life: 0.3, color: '#fff3a0' });
    B.shake = Math.max(B.shake, 0.1); B.sfx('zap');
    for (const m of B.aliveMobs()) if (B.onScreen(m) && Math.abs(m.x - x) <= T.beamR + m.w * m.scale * 0.3) B.hurtMob(m, B.heroDamage(p), { color: '#fff3a0', style: 'ally', quiet: true });
    return true;
  };
  function tickDescent(dt) {
    const d = M.descent, r = dt / spd();
    d.t += r; d.acc += r; if (d.beamT > 0) d.beamT -= r;
    if (d.acc >= T.rainGap) {
      d.acc -= T.rainGap;
      const p = record() ? T.record.rain : T.rain;
      let gold = false;
      for (const m of B.aliveMobs()) if (B.onScreen(m)) {
        B.addFx({ k: 'pillar', x: m.x + U.rand(-4, 4), y: m.y, life: 0.25, thin: true });
        if (!gold && m.boss) { gold = true; extraGold(0.4, m.x, m.y - m.h); }
        B.hurtMob(m, B.heroDamage(p), { color: '#fff3a0', style: 'ally', quiet: true });
      }
    }
    if (d.t >= d.dur) {
      M.descent = null;
      B.addFx({ k: 'ring', x: B.hero.x, y: B.hero.y - 10, r0: 6, r1: 60, life: 0.5, color: '#fff3a0' });
      B.sfx('buff');
      if (Math.random() < 0.5) B.say('hero', ['또 와 주실 거죠?', '벌써 가세요…?', '빛이 아직 따뜻해요.']);
    }
  }

  // ------------------------------------------------------------ 전투에 끼우기
  B.hook('dmg', (o) => {
    if (o.m.stagT > 0) o.d.dmg *= T.stagMul;
    if (M.descent) o.d.dmg *= record() ? T.record.mul : T.mul;
  });
  B.hook('heroHurt', (o) => { if (M.descent) o.dmg = 0; });
  B.hook('kill', (m) => {
    M.fill(m.boss ? T.fill.boss : T.fill.kill);
    if (M.descent && m.goldMul > 0) extraGold(m.goldMul, m.x, m.y - m.h);
  });
  let pressAt = -1e9;
  B.hook('tap', (o) => {
    M.fill(T.fill.tap);
    // 손가락이 닿는 순간은 화면 쪽(아래 pointerdown)이 먼저 받는다. 그 길을 거치지 않은 손길만 여기서 받는다
    if (typeof performance !== 'undefined' && performance.now() - pressAt < 1200) return;
    M.press(); if (M.descent) M.beam(o.x);
  });
  const reset = () => { M.charge = null; };
  B.hook('bossStart', reset); B.hook('battleEnd', reset);
  G.on('rebirth', () => { M.charge = null; M.descent = null; });
  B.hook('tick', (dt) => {
    M.fill(T.fill.sec * dt / spd());
    const b = B.boss; if (b && b.stagT > 0) b.stagT -= dt;
    if (M.descent) tickDescent(dt);
    const c = M.charge;
    if (!c) return;
    if (c.m.state === 'dead' || B.mobs.indexOf(c.m) < 0 || B.boss !== c.m || B.hero.state === 'dead') { M.charge = null; return; }
    if (c.pop > 0) c.pop -= dt;
    if (c.m.freezeT > 0) return;               // 얼면 힘 모으기도 멈춘다 (평소 공격처럼)
    c.m.atkT = Math.max(c.m.atkT, 0.3);        // 모으는 동안은 따로 때리지 않는다
    // 처음 한 번은 누를 때까지 시간을 거의 멈추고 가르쳐 준다 (길어야 5초)
    if (!guard().seen && inWindow(c) && awake() && !G.UI.storyBusy()) {
      if (!c.teach) c.teach = performance.now();
      if (performance.now() - c.teach < 5000) { B.hitStop = Math.max(B.hitStop, 0.05); }
      else guard().seen = 1;
    }
    c.t += dt;
    if (c.t >= c.at[c.i]) strike(c);
  });

  // ------------------------------------------------------------ 화면
  if (typeof document === 'undefined') return;
  const $ = (id) => document.getElementById(id);
  const FILL_ICON = '<i class="dcgod"></i>';      // 여신 형체 (css에서 그림을 빛 색으로 찍는다)

  // 여신 그림: 검정 형체를 빛 색으로 물들여 둔다
  let light = null;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = 600; c.height = 430;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 600, 430);
    x.globalCompositeOperation = 'source-in';
    const g = x.createLinearGradient(0, 0, 0, 430); g.addColorStop(0, '#fff3c0'); g.addColorStop(0.5, '#ffdf86'); g.addColorStop(1, '#ffc85000');
    x.fillStyle = g; x.fillRect(0, 0, 600, 430);
    light = c;
  };
  img.src = 'assets/goddess.png';

  function drawGoddess(ctx, dt) {
    const d = M.descent, k = Math.min(1, d.t / 0.7, (d.dur - d.t) / 0.7), e = 1 - (1 - Math.max(0, k)) * (1 - Math.max(0, k));
    // 스테이지 칸 아래부터 길까지 사이에 맞춘다 (낮은 화면에서는 작게)
    const sb = $('stagebox'), room = 66 - G.R.worldY(sb.offsetTop + sb.offsetHeight), w = Math.min(B.viewW * 0.92, 150, Math.max(70, room * 600 / 430)), h = w * 430 / 600, bottom = 66, top = bottom - h, cx = B.viewW / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 하늘에서 내려오는 빛
    for (let i = 0; i < 5; i++) {
      const x = cx + (i - 2) * B.viewW * 0.22 + Math.sin(B.t * 0.7 + i * 2) * 4, a = (0.07 + 0.03 * Math.sin(B.t * 2 + i)) * e;
      const g = ctx.createLinearGradient(0, B.top, 0, 82); g.addColorStop(0, 'rgba(255,240,180,' + a * 1.6 + ')'); g.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 5, B.top); ctx.lineTo(x + 5, B.top); ctx.lineTo(x + 16, 82); ctx.lineTo(x - 16, 82); ctx.fill();
    }
    if (light) {
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = 0.85 * e;
      ctx.drawImage(light, cx - w / 2, top - (1 - e) * 40 + Math.sin(B.t * 1.6) * 1.5, w, h);
      ctx.imageSmoothingEnabled = false;
    }
    // 빛비
    ctx.fillStyle = '#fff3a0';
    for (let i = 0; i < 26; i++) {
      const sp = 90 + (i * 37) % 60, y = B.top + ((B.t * sp + i * 53) % (84 - B.top)), x = (i * 47.3) % B.viewW;
      ctx.globalAlpha = 0.55 * e; ctx.fillRect(x, y, 1, 6);
    }
    ctx.restore();
  }
  function drawCharge(ctx) {
    const c = M.charge, h = B.hero, x = h.x, y = h.y - 9;
    ctx.save();
    const m = c.m, p = Math.min(1, c.t / c.at[c.at.length - 1]);
    // 힘을 모으는 보스: 붉은 기운이 커진다
    ctx.globalCompositeOperation = 'lighter';
    const my = m.y - m.h * m.scale * 0.5, mr = m.h * m.scale * (0.6 + 0.35 * p), g = ctx.createRadialGradient(m.x, my, 1, m.x, my, mr);
    g.addColorStop(0, c.kind === 'cast' ? 'rgba(190,110,255,' + 0.6 * p + ')' : 'rgba(255,90,50,' + 0.6 * p + ')'); g.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = g; ctx.fillRect(m.x - mr, my - mr, mr * 2, mr * 2);
    ctx.globalCompositeOperation = 'source-over';
    // 발밑 위험 표시
    const on = inWindow(c), blink = 0.3 + 0.15 * Math.sin(B.t * 16);
    ctx.fillStyle = on ? 'rgba(255,220,90,' + (blink + 0.15) + ')' : 'rgba(255,50,40,' + blink + ')';
    ctx.beginPath(); ctx.ellipse(x, h.y, 20, 6, 0, 0, 7); ctx.fill();
    if (c.kind === 'cast') {
      // 긴 주문: 누른 만큼 고리가 채워진다
      const mt = m.y - m.h * m.scale - 9;
      ctx.lineWidth = 3.4; ctx.strokeStyle = '#120812'; ctx.beginPath(); ctx.arc(m.x, my, mr * 0.95, 0, 7); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = '#7a4ac0'; ctx.beginPath(); ctx.arc(m.x, my, mr * 0.95, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#ffe28a'; ctx.beginPath(); ctx.arc(m.x, my, mr * 0.95, -1.571, -1.571 + 6.283 * Math.min(1, c.taps / T.taps)); ctx.stroke();
      ctx.fillStyle = '#120812'; ctx.fillRect(m.x - 13, mt, 26, 4); ctx.fillStyle = '#c48aff'; ctx.fillRect(m.x - 12, mt + 1, 24 * (1 - p), 2);
    } else {
      // 줄어드는 고리가 안쪽 고리에 닿을 때가 맞는 순간
      const start = c.i ? c.at[c.i - 1] : 0, left = U.clamp((c.at[c.i] - c.t) / (c.at[c.i] - start), 0, 1), R0 = 15, r = R0 + left * 30;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,6,8,.75)'; ctx.beginPath(); ctx.arc(x, y, R0, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.strokeStyle = on ? '#fff3a0' : '#ffffffb0'; ctx.beginPath(); ctx.arc(x, y, R0, 0, 7); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = on ? '#ffd23f' : '#ff4a3d'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }
  function drawStag(ctx, m) {
    const cy = m.y - m.h * m.scale - 3;
    for (let i = 0; i < 4; i++) { const a = B.t * 5 + i * 1.571; G.R.spr('em_star', m.x + Math.cos(a) * 11, cy + Math.sin(a) * 3, 0.55, 0, 1); }
  }
  function drawShield(ctx, dt) {
    const s = M.shield; s.t += dt; const p = s.t / s.life, h = B.hero;
    if (p >= 1) { M.shield = null; return; }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - p;
    const x = h.x + 4, y = h.y - 11, r = 19 + p * 4, g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r);
    g.addColorStop(0, 'rgba(255,240,170,.05)'); g.addColorStop(1, 'rgba(255,225,120,.65)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff6c8'; ctx.stroke(); ctx.restore();
  }
  /** 보스 위 글: 지금!, 연타!, 처음의 설명 */
  let cueSig = '', hushed = false;
  function cue() {
    const el = $('momentcue'), c = M.charge; if (!el) return;
    let txt = '', cls = '';
    if (c && !G.UI.sleeping) {
      const on = inWindow(c);
      if (c.kind === 'cast') { txt = '연타! <small>' + Math.min(c.taps, T.taps) + '/' + T.taps + '</small>'; cls = 'cast'; }
      else if (on) { txt = c.teach && !guard().seen ? '지금 전투 화면을 누르세요!' : '지금!'; cls = 'now' + (c.teach && !guard().seen ? ' teach' : ''); }
      else { txt = c.kind === 'double' ? '두 번 막기 <small>' + (c.i + 1) + '/2</small>' : '큰 공격!'; cls = 'wait'; }
    } else if (B.boss && B.boss.stagT > 0 && B.boss.state !== 'dead' && B.t > (B.boss.stagAt || 0)) { txt = '피해 ×' + T.stagMul; cls = 'stag'; }
    const hush = !!(c && txt) || B.t < (M.quietTo || 0);
    if (hush !== hushed) { hushed = hush; $('field').classList.toggle('cueon', hush); }
    const sig = cls + txt;
    if (sig === cueSig) return;
    cueSig = sig; el.className = txt ? 'on ' + cls : ''; if (txt) el.innerHTML = '<b>' + txt + '</b>';
    if (txt) {
      const R = G.R, f = $('field'), y = R.cssY(cls === 'stag' ? B.boss.y - B.boss.h * B.boss.scale - 8 : B.hero.y - 44), sb = $('stagebox');
      const w = el.offsetWidth / 2 + 4, side = 54;
      const x = R.cssX(cls === 'stag' || c && c.kind === 'cast' ? B.boss.x : B.hero.x + 6);
      el.style.left = U.clamp(x, side + w, Math.max(side + w, f.clientWidth - side - w)) + 'px';
      el.style.top = Math.max(sb.offsetTop + sb.offsetHeight + 4, y - el.offsetHeight) + 'px';
    }
  }

  function gaugeText() { const g = desc().g; return g >= 1 ? '가득 찼어요' : Math.floor(g * 100) + '%'; }
  function openInfo() {
    const UI = G.UI, body = () => {
      const g = guard(), d = desc(), left = Math.max(0, T.gemDay - (G.S.daily.guard | 0));
      return '<div class="dcbox"><div class="dcart">' + FILL_ICON + '</div><div class="dcbar"><i style="width:' + (d.g * 100).toFixed(1) + '%"></i><span>' + gaugeText() + '</span></div></div>' +
        '<p class="mtext">여신님이 ' + T.dur + '초 동안 내려와요.<br>모든 적에게 빛이 쏟아지고, 용사들의 피해가 ' + T.mul + '배가 돼요.<br>그동안은 다치지 않고, 화면을 누르면 빛기둥이 떨어져요.</p>' +
        '<p class="mtext"><small>지켜보고, 화면을 누르고, 큰 공격을 막으면 게이지가 차요</small></p>' +
        '<div class="dcguard"><b>여신의 방패</b><span>막은 큰 공격 ' + U.comma(g.n) + '번, 최고 연속 ' + U.comma(g.best) + '번</span><small>' + T.gemEvery + '번 막을 때마다 다이아 ' + T.gem + ' (오늘 ' + left + '번 남음)</small></div>';
    };
    const foot = () => (desc().g >= 1 ? '<button class="btn gold" data-act="descentGo">여신님 부르기</button>' : '<button class="btn gray" data-act="close">닫기</button>' + G.Ads.btn('descent', '', '바로 채우기'));
    let sig = '';
    const render = () => { const f = foot(); $('mbody').innerHTML = body(); if (f !== sig) { sig = f; $('mfoot').innerHTML = f; } };
    sig = foot();
    UI.modal({ key: 'descent', title: '여신 강림', body: body(), foot: sig, render });
  }

  G.on('descentReady', () => {
    if (!G.UI || G.UI.sleeping) return;
    B.sfx('buff');
    if (desc().n < 3) G.emit('say', 'hero', '하늘이 반짝여요. 여신님, 와 주실 거예요?');
  });

  G.on('uiReady', () => {
    const UI = G.UI, ACT = UI.ACT, cv = $('cv');
    const btn = document.createElement('button');
    btn.id = 'btn-descent'; btn.setAttribute('data-act', 'descent'); btn.setAttribute('aria-label', '여신 강림'); btn.style.display = 'none';
    btn.innerHTML = '<i class="dcfill"></i>' + FILL_ICON + '<em>강림</em>';
    $('skillslots').after(btn);
    const el = document.createElement('div'); el.id = 'momentcue'; $('field').appendChild(el);

    // 길게 누르면 설명, 짧게 누르면 부르기 (덜 찼으면 설명)
    let holdT = 0, held = false;
    btn.addEventListener('pointerdown', () => { held = false; clearTimeout(holdT); holdT = setTimeout(() => { held = true; openInfo(); }, 450); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((e) => btn.addEventListener(e, () => clearTimeout(holdT)));
    ACT.descent = () => {
      if (held) { held = false; return; }
      if (M.descent || !M.open()) return;
      if (M.ready()) M.start(); else openInfo();
    };
    ACT.descentGo = () => { UI.closeModal(true); if (!M.start()) UI.fail('잠시 뒤에 다시 눌러 주세요'); };
    G.Ads.on.descent = () => { desc().g = 1; B.sfx('jackpot'); UI.toast('강림 게이지가 가득 찼어요', 'good'); if (UI.modalKey === 'descent') UI.refreshModal(); };

    // 막기는 손가락이 닿는 순간에 잰다 (click은 뗄 때 온다)
    cv.addEventListener('pointerdown', (ev) => {
      if (UI.modalKey || UI.sleeping) return;
      pressAt = performance.now();
      M.press();
      if (M.descent) { const r = cv.getBoundingClientRect(); M.beam(G.R.worldX(ev.clientX - r.left)); }
    });

    let shown = '', gsig = -1;
    G.R.layers.push((ctx, dt) => {
      if ($('game').classList.contains('titling')) return;
      if (M.descent) drawGoddess(ctx, dt);
      if (B.boss && B.boss.stagT > 0 && B.boss.state !== 'dead') drawStag(ctx, B.boss);
      if (M.charge && !(B.intro > 0)) drawCharge(ctx);
      if (M.shield) drawShield(ctx, dt);
      cue();
      const open = M.open(), d = desc(), g = M.descent ? 1 - M.descent.t / M.descent.dur : d.g;
      const st = !open ? 'no' : M.descent ? 'live' : d.g >= 1 ? 'full' : 'fill';
      if (st !== shown) { shown = st; btn.style.display = open ? '' : 'none'; btn.className = st; btn.querySelector('em').textContent = st === 'full' ? '강림!' : '강림'; }
      const q = Math.round(g * 100);
      if (q !== gsig) { gsig = q; btn.firstChild.style.height = q + '%'; if (UI.modalKey === 'descent') UI.refreshModal(); }
      if (open && !d.told && !UI.modalKey && B.mode === 'stage' && !UI.storyBusy()) { d.told = 1; d.g = Math.max(d.g, 0.6); const note = () => { if (UI.modalKey || UI.sleeping || B.mode !== 'stage' || document.querySelector('#banner .bn') && performance.now() - (UI.bannerT || 0) < 1800) return setTimeout(note, 700); UI.bigNote('여신 강림 열림', '빛이 차면 여신님을 부를 수 있어요'); }; setTimeout(note, 3200); }
    });
  });
})(globalThis.G = globalThis.G || {});
