/* 사운드 — 효과음은 WebAudio(내장 base64), 배경음은 <audio> 루프 */
(function (G) {
  'use strict';
  const Au = (G.Audio = {});
  let ctx = null, master = null, unlocked = false;
  const buffers = {}, last = {};
  const MIN_GAP = { hit1: 0.07, hit2: 0.07, slash1: 0.09, slash2: 0.09, die: 0.08, coin: 0.25, upgrade: 0.05, crit: 0.08, fire: 0.1, card: 0.04 };
  const VOL = { slash1: 0.25, slash2: 0.25, hit1: 0.4, hit2: 0.4, crit: 0.6, die: 0.35, coin: 0.25, click: 0.5, tab: 0.5, upgrade: 0.45, fire: 0.4, zap: 0.35, boss: 0.7, shoot: 0.3, wind: 0.5, card: 0.5, card_hi: 0.7 };
  let bgm = null, bgmKey = null, wantKey = null;
  // 원곡 음량 차이를 맞춘 값 (main · boss 는 dungeon 보다 약 7~9dB 크다)
  const BGM_VOL = { bgm_main: 0.12, bgm_boss: 0.13, bgm_dungeon: 0.26 };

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
        master = ctx.createGain();
        master.gain.value = 0.9;
        master.connect(ctx.destination);
        decodeAll();
      }
    } catch (e) { ctx = null; }
    if (wantKey) Au.music(wantKey);
  };

  Au.play = function (name, vol) {
    if (!ctx || !G.S || !G.S.opt.sfx) return;
    const b = buffers[name];
    if (!b) return;
    const now = ctx.currentTime, gap = MIN_GAP[name] || 0.03;
    if (last[name] && now - last[name] < gap) return;
    last[name] = now;
    try {
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = b;
      if (name === 'hit1' || name === 'hit2' || name === 'slash1' || name === 'slash2' || name === 'die') src.playbackRate.value = 0.92 + Math.random() * 0.2;
      g.gain.value = (vol === undefined ? 1 : vol) * (VOL[name] === undefined ? 0.6 : VOL[name]);
      src.connect(g); g.connect(master);
      src.start();
    } catch (e) { /* ignore */ }
  };

  Au.music = function (key) {
    wantKey = key;
    if (!unlocked) return;
    const on = G.S && G.S.opt.bgm;
    if (!on || !key) { if (bgm) bgm.pause(); return; }
    if (bgmKey !== key || !bgm) {
      if (bgm) { bgm.pause(); bgm.src = ''; }
      bgm = new Audio();
      const ogg = bgm.canPlayType && bgm.canPlayType('audio/ogg; codecs="vorbis"');
      bgm.src = 'assets/audio/' + key + (ogg ? '.ogg' : '.mp3');
      bgm.loop = true;
      bgm.volume = BGM_VOL[key] || 0.15;
      bgmKey = key;
    }
    const p = bgm.play();
    if (p && p.catch) p.catch(() => {});
  };
  Au.refresh = function () { Au.music(wantKey); };
  Au.pause = function () { if (bgm) bgm.pause(); if (ctx && ctx.state === 'running' && ctx.suspend) ctx.suspend(); };
  Au.resume = function () { if (ctx && ctx.state === 'suspended') ctx.resume(); Au.music(wantKey); };

  G.on('sfx', (name) => Au.play(name));
})(globalThis.G = globalThis.G || {});
