(globalThis.PV = globalThis.PV || {}).audio = '22ddd579';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 사운드 — 효과음은 WebAudio(내장 base64), 배경음은 <audio> 루프
   효과음, 배경음 파일은 빌드할 때 같은 기준 음량으로 맞춰 두었고(tools/build_assets.py),
   여기서는 종류별 크기(VOL)와 설정의 음량 슬라이더만 곱한다. */
(function (G) {
  'use strict';
  const Au = (G.Audio = {});
  let ctx = null, master = null, unlocked = false;
  const buffers = {}, last = {}, playing = {};
  let voices = 0;
  const MAX_VOICES = 14;                // 동시에 울리는 효과음 수 제한 (뭉개짐 방지)
  const MAX_SAME = { hit1: 3, hit2: 3, slash1: 2, slash2: 2, die: 3, coin: 2, card: 4, card_hi: 3, fire: 2, zap: 2 };
  const MIN_GAP = { hit1: 0.06, hit2: 0.06, slash1: 0.08, slash2: 0.08, die: 0.07, coin: 0.12, upgrade: 0.05, crit: 0.08, fire: 0.1, card: 0.04, buy: 0.08, build: 0.09, scroll: 0.08 };
  // 종류별 크기 — 전투음은 작게, 버튼은 중간, 축하 징글은 크게
  const VOL = {
    slash1: 0.32, slash2: 0.32, hit1: 0.4, hit2: 0.4, crit: 0.55, die: 0.34, coin: 0.28, shoot: 0.3, wind: 0.4, fire: 0.42, ice: 0.42, zap: 0.36, heal: 0.45, buff: 0.5,
    click: 0.4, tab: 0.38, open: 0.42, close: 0.38, upgrade: 0.42, confirm: 0.5, error: 0.45, equip: 0.5, cloth: 0.45, merge: 0.5, enhance: 0.5, card: 0.42, card_hi: 0.6, buy: 0.5, page: 0.5, stamp: 0.7, build: 0.55, scroll: 0.5, rushkill: 0.6,
    levelup: 0.6, clear: 0.55, fail: 0.55, reward: 0.55, jackpot: 0.65, welcome: 0.55, achieve: 0.6, rebirth: 0.7,
    boss: 0.6, warn: 0.5, land: 0.85, roar: 0.6,
  };
  const BGM_BASE = 0.32;                // 모든 곡이 같은 크기(-20 LUFS)라 하나의 값으로 충분
  let bgm = null, bgmKey = null, wantKey = null, fadeTimer = 0, duckK = 1, duckTimer = 0;
  let held = false;                     // 절전이나 화면 숨김으로 멈춘 동안에는 효과음도 새 곡도 틀지 않는다

  const sfxVol = () => (G.S && G.S.opt.sfxVol !== undefined ? G.S.opt.sfxVol : 0.8);
  const bgmVol = () => (G.S && G.S.opt.bgmVol !== undefined ? G.S.opt.bgmVol : 0.7);

  function decodeAll() {
    const data = globalThis.SFX_DATA || {};
    Object.keys(data).forEach((k) => {
      try {
        const bin = atob(data[k]);
        const buf = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        const p = ctx.decodeAudioData(buf.buffer, (b) => { buffers[k] = b; }, () => {});
        if (p && p.catch) p.catch(() => {});
      } catch (e) { /* ignore */ }
    });
  }

  /** 첫 사용자 입력에서 호출 (모바일 자동재생 제한 해제) */
  Au.unlock = function () {
    if (unlocked) { if (ctx && ctx.state === 'suspended') ctx.resume(); return; }
    unlocked = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        ctx = new AC();
        // 여러 소리가 겹쳐도 찢어지지 않게 마지막에 가벼운 압축을 건다
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
        master = ctx.createGain();
        master.gain.value = 1;
        master.connect(comp); comp.connect(ctx.destination);
        decodeAll();
      }
    } catch (e) { ctx = null; }
    if (wantKey) Au.music(wantKey);
  };

  Au.play = function (name, vol) {
    if (!ctx || held || !G.S || !G.S.opt.sfx) return;
    const b = buffers[name];
    if (!b) return;
    const now = ctx.currentTime, gap = MIN_GAP[name] || 0.03;
    if (last[name] && now - last[name] < gap) return;
    if (voices >= MAX_VOICES || (playing[name] || 0) >= (MAX_SAME[name] || 4)) return;
    last[name] = now;
    try {
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = b;
      // 자주 나는 전투음은 높낮이를 살짝 흔들어 같은 소리 반복이 덜 거슬리게
      if (/^(hit|slash|die|coin|shoot)/.test(name)) src.playbackRate.value = 0.9 + Math.random() * 0.22;
      g.gain.value = (vol === undefined ? 1 : vol) * (VOL[name] === undefined ? 0.5 : VOL[name]) * sfxVol();
      src.connect(g); g.connect(master);
      voices++; playing[name] = (playing[name] || 0) + 1;
      src.onended = () => { voices--; playing[name]--; };
      src.start();
    } catch (e) { /* ignore */ }
  };

  // ------------------------------------------------------------ 배경음: 곡이 바뀔 때 0.5초 줄였다가 새 곡을 0.8초에 걸쳐 키운다
  function target() { return BGM_BASE * bgmVol() * duckK; }
  function fadeTo(el, to, sec, done) {
    clearInterval(fadeTimer);
    const from = el.volume, t0 = performance.now();
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / (sec * 1000));
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k >= 1) { clearInterval(fadeTimer); if (done) done(); }
    }, 30);
  }
  function start(key) {
    if (held) { bgm = null; bgmKey = null; return; }   // 멈춘 동안 곡이 바뀌면 다시 켤 때 새로 튼다
    const el = new Audio();
    const ogg = el.canPlayType && el.canPlayType('audio/ogg; codecs="vorbis"');
    el.src = 'assets/audio/' + key + (ogg ? '.ogg' : '.mp3');
    el.loop = true; el.volume = 0;
    bgm = el; bgmKey = key;
    const p = el.play();
    if (p && p.catch) p.catch(() => {});
    fadeTo(el, target(), 0.8);
  }
  Au.music = function (key) {
    wantKey = key;
    if (!unlocked || held) return;
    const on = G.S && G.S.opt.bgm && bgmVol() > 0;
    if (!on || !key) { if (bgm) { const el = bgm; fadeTo(el, 0, 0.3, () => el.pause()); } return; }
    if (bgmKey === key && bgm) {
      if (bgm.paused) { const p = bgm.play(); if (p && p.catch) p.catch(() => {}); }
      fadeTo(bgm, target(), 0.4);
      return;
    }
    if (bgm && !bgm.paused) {
      const old = bgm;
      fadeTo(old, 0, 0.45, () => { old.pause(); old.src = ''; start(key); });
      bgmKey = key;
    } else { if (bgm) { bgm.pause(); bgm.src = ''; } start(key); }
  };
  /** 잠깐 배경음을 줄인다 (보스 등장처럼 효과음이 주인공인 순간) */
  Au.duck = function (k, sec) {
    duckK = k; clearTimeout(duckTimer);
    if (bgm) fadeTo(bgm, target(), 0.15);
    duckTimer = setTimeout(() => { duckK = 1; if (bgm) fadeTo(bgm, target(), 0.6); }, sec * 1000);
  };
  /** 챕터 분위기에 맞는 곡: 노을, 달밤 챕터는 차분한 곡 */
  Au.fieldMusic = function (theme) { return theme === 5 || theme === 6 || theme === 8 || theme === 10 ? 'bgm_night' : 'bgm_main'; };
  Au.refresh = function () { if (bgm && G.S.opt.bgm) bgm.volume = target(); Au.music(wantKey); };
  Au.pause = function () { held = true; if (bgm) bgm.pause(); if (ctx && ctx.state === 'running' && ctx.suspend) ctx.suspend(); };
  Au.resume = function () { held = false; if (ctx && ctx.state === 'suspended') ctx.resume(); Au.music(wantKey); };

  G.on('sfx', (name) => Au.play(name));
})(globalThis.G = globalThis.G || {});
