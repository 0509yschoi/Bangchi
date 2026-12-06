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

  /** 타이틀 하늘에 희미하게 비치는 여신: 후광, 둥근 날개, 가슴 앞에 모은 두 손, 감은 눈 (직접 그린 SVG) */
  const GODDESS_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260"><defs><linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#ffe3a0" stop-opacity="0"/></linearGradient><linearGradient id="hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a8"/><stop offset=".75" stop-color="#f7c96a" stop-opacity=".7"/><stop offset="1" stop-color="#f7c96a" stop-opacity="0"/></linearGradient></defs><defs><radialGradient id="wing" cx=".5" cy=".42" r=".5"><stop offset=".15" stop-color="#fff4d0" stop-opacity=".6"/><stop offset="1" stop-color="#fff4d0" stop-opacity=".08"/></radialGradient></defs><g fill="url(#wing)"><path d="M88 108 C70 92 46 80 22 82 Q14 90 24 94 Q12 100 22 106 Q12 114 26 116 Q18 124 32 126 Q28 134 42 132 C56 130 70 126 84 124 Z"/><path d="M112 108 C130 92 154 80 178 82 Q186 90 176 94 Q188 100 178 106 Q188 114 174 116 Q182 124 168 126 Q172 134 158 132 C144 130 130 126 116 124 Z"/></g><ellipse cx="100" cy="30" rx="24" ry="6" fill="none" stroke="#fff3c4" stroke-width="2.6"/><path fill="url(#hair)" d="M100 38 C78 38 72 58 74 80 C76 100 70 120 64 146 C58 172 60 200 54 232 C66 216 72 198 76 180 L124 180 C128 198 134 216 146 232 C140 200 142 172 136 146 C130 120 124 100 126 80 C128 58 122 38 100 38 Z"/><path fill="#fff6d8" d="M96 78 L104 78 L106 94 L94 94 Z"/><path fill="url(#body)" d="M94 92 C84 93 76 96 72 104 C70 112 74 124 80 134 C84 144 84 156 80 170 C72 200 62 230 50 260 L150 260 C138 230 128 200 120 170 C116 156 116 144 120 134 C126 124 130 112 128 104 C124 96 116 93 106 92 Z"/><path fill="#fbe6b4" opacity=".9" d="M74 104 C66 120 62 140 64 162 C70 156 78 150 86 146 C90 140 92 136 96 134 C88 128 80 118 78 106 Z"/><path fill="#fbe6b4" opacity=".9" d="M126 104 C134 120 138 140 136 162 C130 156 122 150 114 146 C110 140 108 136 104 134 C112 128 120 118 122 106 Z"/><path fill="#fff8e4" d="M95 124 C95 118 98 114 100 112 C102 114 105 118 105 124 C105 132 102 138 100 138 C98 138 95 132 95 124 Z"/><ellipse cx="100" cy="62" rx="12.5" ry="16" fill="#fff8e4"/><path fill="#ffe2a0" d="M89 54 C86 66 86 80 85 94 C84 106 82 116 79 124 C85 120 89 110 90 98 C91 84 92 68 92 58 Z"/><path fill="#ffe2a0" d="M111 54 C114 66 114 80 115 94 C116 106 118 116 121 124 C115 120 111 110 110 98 C109 84 108 68 108 58 Z"/><path fill="#ffe7a8" d="M87 60 C86 46 94 40 102 40 C112 40 116 48 114 58 C108 50 100 48 92 56 C90 58 88 60 87 60 Z"/><path fill="none" stroke="#f0cf8a" stroke-width="1.2" opacity=".55" d="M94 174 C90 204 84 232 76 258 M106 174 C110 204 116 232 124 258 M100 172 L100 258"/><path fill="none" stroke="#c89a50" stroke-width="1.4" stroke-linecap="round" d="M92 64 q3 2.4 6 0 M102 64 q3 2.4 6 0 M98 72 q2 1 4 0"/></svg>';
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
    { const e = G.event(); $('title-ev').innerHTML = UI.ibox(e.icon, 24) + '<span><b>오늘은 ' + e.name + '</b><em>' + e.desc + '</em></span>'; }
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
