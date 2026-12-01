/* 부트스트랩 · 메인 루프 · 방치 보상 */
(function (G) {
  'use strict';
  const D = G.D, B = G.B, R = G.R, UI = G.UI;
  const $ = (id) => document.getElementById(id);

  let running = false, last = 0, saveT = 0, secT = 0, hiddenAt = 0;
  let pendingOffline = 0;

  function layout() {
    const g = $('game');
    const w = g.clientWidth, h = g.clientHeight;
    const fh = Math.round(Math.max(150, Math.min(w * 0.65, h * 0.36)));
    g.style.setProperty('--fh', fh + 'px');
    R.resize();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) return;
    if (dt > 0.1) dt = 0.1;
    if (running) {
      let left = dt * G.S.opt.speed;
      while (left > 0.0001) {
        const step = Math.min(left, 1 / 30);
        B.update(step);
        left -= step;
      }
      secT += dt; saveT += dt;
      if (secT >= 1) {
        secT = 0;
        // 버프 만료 반영 · 날짜 변경 확인
        const a = G.buffOn('atk'), g = G.buffOn('gold');
        if (a !== frame.a || g !== frame.g) { frame.a = a; frame.g = g; G.calc(); }
        if (G.dailyTick()) UI.dirty = true;
      }
      if (saveT >= 10) { saveT = 0; G.save(); }
      UI.update(dt);
    }
    R.draw(dt);
  }

  function grantOffline(sec) {
    if (sec < 60) return;
    G.dailyTick();
    G.calc();
    const idle = G.S.idle;
    idle.total += Math.min(sec, 30 * 86400); idle.times++;
    if (sec > idle.longest) idle.longest = Math.min(sec, 30 * 86400);
    UI.showOffline(G.offlineReward(sec), () => { if (!G.S.named) setTimeout(() => UI.openNaming(true), 700); });
  }

  function start() {
    if (running) return;
    G.Audio.unlock();
    G.Audio.music('bgm_main');
    $('title').classList.add('out');
    setTimeout(() => { $('title').style.display = 'none'; }, 500);
    running = true;
    G.S.seenTitle = true;
    if (pendingOffline >= 60) { grantOffline(pendingOffline); pendingOffline = 0; } else if (!G.S.introSeen) UI.showIntro(); else if (!G.S.named) UI.openNaming(true);
  }

  function boot() {
    const info = G.load();
    if (!info.fresh) pendingOffline = Math.max(0, (Date.now() - G.S.lastSeen) / 1000);
    B.init();
    UI.init();
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('orientationchange', () => setTimeout(layout, 200));

    // 캔버스 피해 숫자에 쓰는 픽셀 폰트를 미리 불러 둔다
    if (document.fonts && document.fonts.load) {
      ['700 24px Galmuri11', '12px Galmuri11', '20px Galmuri9', '15px Galmuri14'].forEach((f) => { try { document.fonts.load(f, '가0'); } catch (e) { /* ignore */ } });
    }

    R.init($('cv'), () => {
      layout();
      $('title-start').textContent = '용사들 보러 가기 ▶';
      $('title').addEventListener('click', start);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        G.save();
        G.Audio.pause();
      } else {
        const away = hiddenAt ? (Date.now() - hiddenAt) / 1000 : 0;
        hiddenAt = 0;
        UI.markInput(true);
        last = performance.now();
        if (running) {
          G.Audio.resume();
          if (away >= 60 && !UI.modalKey && B.mode === 'stage') grantOffline(away);
        }
      }
    });
    window.addEventListener('pagehide', () => G.save());
    window.addEventListener('beforeunload', () => G.save());

    last = performance.now();
    requestAnimationFrame(frame);

    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/claude|localhost|127\.0\.0\.1/.test(location.hostname)) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  // 디버그/테스트용 훅
  G.debug = { start, isRunning: () => running };
  void D;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(globalThis.G = globalThis.G || {});
