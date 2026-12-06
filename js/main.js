/* 부트스트랩, 메인 루프, 방치 보상 */
(function (G) {
  'use strict';
  const D = G.D, U = G.U, B = G.B, R = G.R, UI = G.UI, A = G.A;
  const $ = (id) => document.getElementById(id);

  let running = false, last = 0, saveT = 0, secT = 0, hiddenAt = 0;
  let pendingOffline = 0;

  function layout() {
    const g = $('game');
    const w = g.clientWidth, h = g.clientHeight;
    // Keep combat readable while leaving room for the scrollable upgrade panel.
    const fh = Math.round(Math.max(240, Math.min(w * 1.02, h * 0.46)));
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
      let left = dt * G.speedNow();
      while (left > 0.0001) {
        const step = Math.min(left, 1 / 30);
        B.update(step);
        left -= step;
      }
      secT += dt; saveT += dt;
      if (secT >= 1) {
        secT = 0;
        // 버프 만료 반영, 날짜 변경 확인
        const a = G.buffOn('atk'), g = G.buffOn('gold');
        if (a !== frame.a || g !== frame.g) { frame.a = a; frame.g = g; G.calc(); }
        if (G.dailyTick()) UI.dirty = true;
        // 자동 강화, 자동 합성/장착 (1초마다)
        const au = G.S.auto;
        if (au.up && G.unlocked(D.AUTO_UNLOCK.up) && A.autoUpgrade()) { if (UI.tab === 'grow') UI.dirty = true; }
        if (au.gear && G.unlocked(D.AUTO_UNLOCK.gear) && A.autoGear()) { if (UI.tab === 'gear') UI.dirty = true; }
      }
      if (saveT >= 10) { saveT = 0; G.save(); }
      UI.update(dt);
    } else if (B.hero) B.attract(dt);      // 타이틀: 용사들이 걷는 모습만 보여 준다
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

  /** 타이틀을 누르면 편지를 잠깐 보여 주며 불러오고, 한 번 더 누르면 바로 시작 */
  let loadT = 0;
  function tapTitle() {
    if (running) return;
    if (loadT) { clearTimeout(loadT); start(); return; }
    G.Audio.unlock();
    $('title').classList.add('loading');
    void $('title-bar').offsetWidth;
    $('title-bar').style.width = '100%';
    loadT = setTimeout(start, 2400);
  }

  function start() {
    if (running) return;
    G.Audio.unlock();
    G.Audio.music(G.Audio.fieldMusic(D.chapterOf(G.S.stage).theme));
    $('title').classList.add('out');
    $('game').classList.remove('titling');
    layout();
    setTimeout(() => { $('title').style.display = 'none'; }, 500);
    B.endAttract();
    running = true;
    G.S.seenTitle = true;
    if (pendingOffline >= 60) { grantOffline(pendingOffline); pendingOffline = 0; } else if (!G.S.introSeen) UI.showIntro(); else if (!G.S.named) UI.openNaming(true);
  }

  /** 타이틀 하늘의 여신 실루엣: 형체만 보이는 그림자 (후광, 깃털 날개, 바람에 날리는 머리, 긴 치맛자락) */
  const GODDESS_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260"><g fill="#000"><path d="M90 98 C76 70 52 40 26 28 A11.4 11.4 0 0 0 30 46 A10.6 10.6 0 0 0 36 62 A10.5 10.5 0 0 0 44 77 A10.2 10.2 0 0 0 54 90 A10.5 10.5 0 0 0 66 102 A10.7 10.7 0 0 0 80 112 L88 112 Z"/><path d="M110 98 C124 70 148 40 174 28 A11.4 11.4 0 0 1 170 46 A10.6 10.6 0 0 1 164 62 A10.5 10.5 0 0 1 156 77 A10.2 10.2 0 0 1 146 90 A10.5 10.5 0 0 1 134 102 A10.7 10.7 0 0 1 120 112 L112 112 Z"/><ellipse cx="99" cy="58" rx="11.5" ry="14.5" transform="rotate(-8 99 58)"/><path d="M94 45 C104 40 114 46 113 58 C112 72 118 86 130 98 C140 108 152 114 162 116 C156 122 146 124 136 120 C142 128 150 134 158 136 C148 142 134 138 124 128 C114 118 108 100 106 84 C104 74 102 62 94 45 Z"/><path d="M95 70 L104 70 L105 84 L94 84 Z"/><path d="M94 82 C86 84 78 88 74 94 C68 104 62 120 56 138 C54 146 52 152 50 158 C54 158 56 156 58 152 C62 142 68 128 76 116 C78 126 80 134 84 142 C80 168 72 206 58 252 C76 248 92 252 104 258 C118 252 134 252 150 256 C136 214 122 170 116 142 C120 134 122 126 124 116 C132 128 138 142 142 152 C144 156 146 158 150 158 C148 152 146 146 144 138 C138 120 132 104 126 94 C122 88 114 84 106 82 Z"/></g><ellipse cx="99" cy="36" rx="18" ry="4.5" fill="none" stroke="#000" stroke-width="2.4"/></svg>';
  const goddessArt = () => 'data:image/svg+xml;utf8,' + encodeURIComponent(GODDESS_SVG);

  /** 타이틀의 편지: 이어 하는 사람에게는 자리를 비운 시간과 지금 있는 곳을 적어 보낸다 */
  function titleLetter(fresh) {
    const s = G.S;
    const card = (top, label) => '<div class="tcard">' + top + '<span>' + label + '</span></div>';
    if (fresh || !s.introSeen) {
      // 처음 온 사람: 이 게임이 어떤 게임인지 세 마디로
      $('title-info').innerHTML = card(UI.ibox('em_sleep', 36), '꺼 둬도 알아서<br>싸워요') + card(UI.ibox('em_heart', 36), '화면을 누르면<br>힘이 나요') + card(UI.ibox('ic_journal', 36), '가끔 편지가<br>와요');
      return;
    }
    const where = D.chapterOf(s.stage).name, away = pendingOffline;
    $('title-letter').textContent = away >= 3600 ? '여신님께.\n' + U.time(away) + ' 만이네요. 저희는 ' + where + '까지 왔어요.\n…기다린 건 아니에요. 정말로요.'
      : away >= 60 ? '여신님께.\n금방 오셨네요! 저희는 아직 ' + where + '예요.\n오늘은 오래 봐 주실 거죠?'
        : '여신님께.\n저희는 지금 ' + U.josa(where, '을/를') + ' 걷고 있어요.\n가끔 화면도 눌러 주세요.';
    { const d = G.duty(); if (d) $('title-letter').textContent += '\n' + D.DUTY.ps[d]; }
    if (s.named) $('title-sign').textContent = '— ' + s.heroName + ' 올림';
    G.calc();
    $('title-info').innerHTML = card('<b>' + D.stageLabel(s.maxStage) + '</b>', '최고 스테이지') + card('<b>' + U.fmt(G.C.power) + '</b>', '전투력') + card('<b>' + (s.idle.total >= 3600 ? Math.floor(s.idle.total / 3600) + '시간' : Math.floor(s.idle.total / 60) + '분') + '</b>', '총 방치');
  }

  function boot() {
    const info = G.load();
    // 게임 이름은 D.TITLE 한 곳에서: 창 제목과 타이틀 화면 제목이 따라간다
    document.title = D.TITLE; document.querySelector('#title h1').textContent = D.TITLE;
    try { $('title-goddess').style.backgroundImage = 'url("' + goddessArt() + '")'; } catch (e) { /* 그림이 없어도 타이틀은 뜬다 */ }
    { const e = G.event(); $('title-ev').innerHTML = '<span><b>오늘은 ' + e.name + '</b><em>' + e.desc + '</em></span>'; }
    if (!info.fresh) pendingOffline = Math.max(0, (Date.now() - G.S.lastSeen) / 1000);
    titleLetter(info.fresh);
    B.init();
    UI.init();
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('orientationchange', () => setTimeout(layout, 200));

    // 캔버스 피해 숫자에 쓰는 픽셀 폰트를 미리 불러 둔다
    if (document.fonts && document.fonts.load) {
      ['700 12px Galmuri11', '700 24px Galmuri11', '12px Galmuri11', '10px Galmuri9', '15px Galmuri14'].forEach((f) => { try { document.fonts.load(f, '가0'); } catch (e) { /* ignore */ } });
    }

    R.init($('cv'), () => {
      layout();
      $('title-start').textContent = '눌러서 보러 가기';
      $('title').addEventListener('click', tapTitle);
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

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(globalThis.G = globalThis.G || {});
