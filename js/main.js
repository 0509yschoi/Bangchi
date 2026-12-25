(globalThis.PV = globalThis.PV || {}).main = '93106547';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 부트스트랩, 메인 루프, 방치 보상 */
(function (G) {
  'use strict';
  // 판이 섞였으면(옛 서비스 워커가 받지 못한 파일을 옛것으로 채웠을 때) 시작하지 않고 안전망의 '불러오지 못했어요' 화면을 띄운다.
  // 시작하면 없는 함수를 부르다 멈추거나 매초 오류가 난다. 다시 열면 한 판으로 켜진다 (js/guard.js)
  { const gd = G.guard || {}, mx = gd.mixed ? gd.mixed() : [];
    if (mx.length) { gd.nofile(mx.map((k) => 'js/' + k + '.js').join(' ')); return; } }
  const D = G.D, U = G.U, B = G.B, R = G.R, UI = G.UI, A = G.A;
  const $ = (id) => document.getElementById(id);

  let running = false, last = 0, saveT = 0, secT = 0, hiddenAt = 0, hiddenPerf = 0;
  const AWAY_MAX = 30 * 86400;   // 받지 않은 방치 시간은 30일까지만 센다 (방치 기록과 같은 상한. 보상은 따로 12시간에서 자른다)
  const GD = G.guard || {};      // 안전망 (js/guard.js). 없어도 게임은 돈다
  let loadInfo = {}, saveWarned = false;

  /** 옆 버튼 줄(한쪽에 넷)이 아래 스킬 줄에 닿지 않게 버튼 높이, 간격, 그림 크기를 남는 높이에 맞춘다. 기준 치수는 theme.css의 --sq0, --sqtop, --sqbar */
  function fitSide(g, fh) {
    const cs = getComputedStyle(g), px = (k) => parseFloat(cs.getPropertyValue(k)) || 0;
    const h0 = px('--sq0'), room = fh - px('--sqtop') - px('--sqbar');
    if (!h0) return;
    const gap = Math.max(3, Math.min(9, Math.floor((room - 4 * h0) / 3)));
    const h = Math.max(22, Math.min(h0, Math.floor((room - 3 * gap) / 4)));
    const sc = Math.min(1, (h - 18) / 28);
    g.style.setProperty('--sqg', gap + 'px');
    g.style.setProperty('--sqh', h + 'px');
    g.style.setProperty('--sqih', Math.max(0, Math.round(28 * sc)) + 'px');
    g.style.setProperty('--sqi', Math.max(0, sc).toFixed(3));
    g.classList.toggle('sqfit', h < h0);      // 줄어든 만큼 그림도 줄인다
    g.classList.toggle('sqtiny', h < 34);     // 그림이 못 들어갈 만큼 낮으면 글자만
  }

  // ------------------------------------------------------------ 화면 켜 두기
  // 손을 대지 않고 지켜보는 시간이 긴 게임이라, 게임이 보이는 동안에는 화면이 저절로 꺼지지 않게 잡아 둔다.
  // 지원하는 브라우저에서만 되고, 다른 앱으로 나가면 브라우저가 알아서 풀어 주므로 돌아올 때 다시 잡는다
  let wake = null, wakeBusy = false, wakeBlocked = false;
  /** 설정에 스위치를 보여 줄지: 기능이 있고, 브라우저가 거절한 적이 없을 때만 */
  G.wakeOk = () => 'wakeLock' in navigator && !wakeBlocked;
  function applyWake() {
    if (!('wakeLock' in navigator)) return;
    if (wake && wake.released) wake = null;
    const want = running && !G.held() && !document.hidden && (G.S.opt.awake !== false || !!UI.sleepKeep);   // 직접 시작한 절전은 설정이 꺼져 있어도 화면을 붙든다
    if (!want) { if (wake) { const w = wake; wake = null; w.release().catch(() => {}); } return; }
    if (wake || wakeBusy) return;
    wakeBusy = true;
    navigator.wakeLock.request('screen').then((w) => {
      wakeBusy = false; wakeBlocked = false;
      wake = w;
      w.addEventListener('release', () => { if (wake === w) wake = null; });
      applyWake();      // 기다리는 사이에 설정을 껐거나 화면을 벗어났으면 바로 푼다
    }).catch((e) => { wakeBusy = false; if (e && e.name === 'NotAllowedError' && !document.hidden) wakeBlocked = true; });
  }
  G.applyWake = applyWake;
  // 돌아왔을 때 바로 다시 잡지 못하는 브라우저가 있어서, 화면을 누를 때도 가끔 확인한다
  let wakeTry = 0;
  document.addEventListener('pointerdown', () => {
    if (wake || performance.now() - wakeTry < 10000) return;
    wakeTry = performance.now();
    applyWake();
  }, { passive: true, capture: true });

  function layout() {
    const g = $('game');
    const w = g.clientWidth, h = g.clientHeight;
    // Keep combat readable while leaving room for the scrollable upgrade panel.
    const fh = Math.round(Math.max(240, Math.min(w * 1.02, h * 0.46)));
    g.style.setProperty('--fh', fh + 'px');
    fitSide(g, fh);
    R.resize();
    if (UI.sheetUp) UI.sheetUp();
  }

  /** 게임 한 박자: 전투 계산, 1초마다 하는 일, 저장, 화면 글자 갱신. 평소에는 화면 주기마다, 절전 중에는 0.5초마다 부른다 */
  function tick(dt) {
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
      G.dailyTick();      // 날짜가 바뀌면 'day' 알림을 받은 화면이 스스로 고친다
      offerAway();
      // 자동 강화, 자동 합성/장착 (1초마다)
      const au = G.S.auto;
      // 곧 재소환할 참이면 자동 강화는 쉰다 (그 골드는 재소환 때 본부 증축으로)
      if (au.up && G.unlocked(D.AUTO_UNLOCK.up) && !UI.rbSoon() && A.autoUpgrade()) { if (UI.tab === 'grow') UI.dirty = true; }
      if (au.gear && G.unlocked(D.AUTO_UNLOCK.gear) && A.autoGear()) { if (UI.tab === 'gear') UI.dirty = true; }
      if (live && performance.now() - verT > 3600000) G.checkVersion();      // 켜 둔 채로도 한 시간에 한 번
      // 저장이 막힌 브라우저라면 한 번은 알려 준다 (모르고 하다가 창을 닫으면 다 사라지므로)
      if (!saveWarned && G.storageOk && !G.storageOk() && G.S.named && !UI.modalKey && !UI.sleeping && B.mode === 'stage' && !$('story').classList.contains('on')) { saveWarned = true; UI.saveNote('nosave'); }
    }
    if (saveT >= 10) { saveT = 0; G.save(); }
    UI.update(dt);
  }

  // ------------------------------------------------------------ 새 버전 확인
  // 켜 둔 채 오래 두는 게임이라, 새 버전이 올라와도 새로 고치기 전에는 옛 버전이 계속 돈다.
  // sw.js의 캐시 이름에 적힌 숫자를 가끔 읽어 보고, 지금보다 높으면 설정에서 알려 준다 (저절로 새로 고치지는 않는다).
  // 한 번 새로 고쳤는데도 그대로인 버전은 다시 알리지 않는다 (올리는 쪽 실수로 숫자가 어긋났을 때 계속 뜨지 않게).
  const live = D.LIVE;
  const VER_KEY = 'bangchi_ver_tried';
  let verT = 0;
  G.checkVersion = function (force) {
    if (!force && (!live || (verT && performance.now() - verT < 15 * 60000))) return Promise.resolve(0);
    verT = performance.now();
    return fetch('sw.js', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((t) => {
      const m = /bangchi-v(\d+)/.exec(t), n = m ? +m[1] : 0;
      let tried = 0;
      try { tried = +localStorage.getItem(VER_KEY) || 0; } catch (e) { /* ignore */ }
      if (n > D.VERSION && n !== tried) UI.setNewVer(n);
      return n;
    }).catch(() => 0);
  };
  /** 새 버전 받기: 저장하고 새로 고친다 */
  G.reloadNew = function () {
    try { localStorage.setItem(VER_KEY, String(UI.newVer || 0)); } catch (e) { /* ignore */ }
    G.save();
    location.reload();
  };

  // 한 박자를 끝까지 돌 때마다 GD.beatT에 시각을 적는다. 오류가 난 뒤로 이 시각이 멈춰 있으면 안전망이 안내 화면을 띄우고,
  // 그때부터는 박자를 멈춘다 (어긋난 채로 계속 돌거나 저장하지 않게)
  let looping = false, napT = 0, avgDt = 0;
  function frame(now) {
    if (napT || GD.fatal || G.held()) { looping = false; return; }   // 절전 중에는 화면 주기에 맞춰 돌지 않는다. 다른 창에 넘긴 뒤에는 멈춘다
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0) {
      // 한 프레임은 0.1초까지만 센다 (잠깐 멈춘 한 프레임 뒤에 화면이 건너뛰지 않게).
      // 다만 기기가 계속 느리면(10fps 아래) 0.25초까지 늘려 게임 시간이 실제만큼 흐르게 한다. 전투는 tick에서 1/30초씩 나눠 계산한다
      avgDt += (Math.min(dt, 0.25) - avgDt) * 0.1;
      dt = Math.min(dt, U.clamp(avgDt * 1.5, 0.1, 0.25));
      if (G.Ads && G.Ads.busy) { /* 광고가 떠 있는 동안 전투를 멈춘다 */ } else if (running) tick(dt);
      else if (B.hero) B.attract(dt);      // 타이틀: 용사들이 걷는 모습만 보여 준다
      R.draw(dt);
    }
    GD.beatT = performance.now();
  }

  // 절전: 그리지 않고 계산만 0.5초에 한 번 몰아서 한다. 그사이에는 화면도 기기도 쉰다.
  // 페이지가 가려진 동안은 세지 않는다 (그 시간은 돌아왔을 때 방치 보상으로 준다).
  function napTick() {
    if (GD.fatal || G.held()) { clearInterval(napT); return; }
    const now = performance.now(), dt = (now - last) / 1000;
    last = now;
    if (!document.hidden && running && dt > 0) {
      tick(Math.min(dt, 1));
      UI.sleepTick();
    }
    GD.beatT = performance.now();
  }
  G.nap = function (on) {
    if (!!on === !!napT) return;
    last = performance.now();
    if (on) napT = setInterval(napTick, 500);
    else {
      clearInterval(napT); napT = 0;
      if (!looping) { looping = true; requestAnimationFrame(frame); }
    }
    applyWake();
  };

  // 방치 보상: 비운 시간은 받기를 누를 때까지 세이브의 awayPend에 남겨 둔다.
  // 저장할 때마다 lastSeen이 지금으로 바뀌므로, 받기 전에 새로 고치거나 탭이 정리돼도 그 시간이 사라지지 않게 하려는 것이다
  /** 비운 시간을 받을 몫에 더한다. 1분이 안 되는 것은 지금처럼 버린다 */
  function addAway(sec) {
    if (!(sec >= 60)) return;
    G.S.awayPend = Math.min(AWAY_MAX, (+G.S.awayPend || 0) + sec);
  }
  /** 받을 몫이 있고 지금 띄워도 되면 방치 일지를 띄운다. 보스전, 던전(연속 등반의 층 사이도), 열린 창, 보상 카드, 절전, 이야기(곧 나올 것도),
      처음 온 사람의 편지와 이름 짓기가 끝나기를 기다린다 */
  function offerAway() {
    const s = G.S, sec = +s.awayPend || 0;
    if (sec < 60 || !running || G.held() || UI.modalKey || UI.sleeping || B.mode !== 'stage' || B.hold || !s.introSeen || !s.named || UI.storyBusy() || document.querySelector('.claimpop')) return false;
    grantOffline(sec);
    return true;
  }
  G.offerAway = offerAway;
  function grantOffline(sec) {
    G.dailyTick();
    G.calc();
    // 받았을 때만 방치 기록을 세고, 보여 준 만큼 받을 몫에서 뺀다
    try {
      UI.showOffline(G.offlineReward(sec), () => {
        const s = G.S, idle = s.idle, t = Math.min(sec, AWAY_MAX);
        s.awayPend = Math.max(0, (+s.awayPend || 0) - sec);
        idle.total += t; idle.times++;
        if (t > idle.longest) idle.longest = t;
      });
    } finally {
      // 줄 것이 없어 창을 띄우지 못했거나 그리다 오류가 났으면 비운다 (1초마다 다시 부르지 않게)
      if (UI.modalKey !== 'offline') { G.S.awayPend = 0; G.S.awayLost = null; }
    }
  }

  /** 타이틀을 누르면 편지를 잠깐 보여 주며 불러오고, 한 번 더 누르면 바로 시작 */
  let loadT = 0, startWatch = 0;
  function tapTitle() {
    if (running || G.held()) return;
    // 누른 뒤에도 끝내 시작하지 못하면 안전망에 알린다 (타이틀에 갇혀 있지 않게)
    if (!startWatch) startWatch = setTimeout(() => { if (!running && GD.fail) GD.fail('시작하지 못했어요'); }, 8000);
    if (loadT) { clearTimeout(loadT); start(); return; }
    G.Audio.unlock();
    $('title').classList.add('loading');
    void $('title-bar').offsetWidth;
    $('title-bar').style.width = '100%';
    summonScene();
    loadT = setTimeout(start, 2400);
  }

  /** 불러오는 동안: 마법진 위로 기사가 빛에서 떠오르고, 아래 글이 차례로 바뀐다 */
  let heroT = 0;
  function summonScene() {
    const k = G.heroSkin(), at = globalThis.ATLAS.f, el = $('title-hero');
    if (!at[k + '_idle_f0']) return;
    // 출전 중인 동료 둘이 조금 늦게 기사 양옆에 나타난다 (동료가 없으면 기사 혼자)
    const al = G.S.allies.slots.filter((a) => a && at[a + '_idle_f0']).slice(0, 2), side = [$('title-al'), $('title-ar')];
    let f = 0;
    const draw = () => {
      el.innerHTML = UI.spr(k + '_idle_f' + f, 3);
      al.forEach((a, i) => { side[i].innerHTML = UI.spr(a + '_idle_f' + ((f + 2 * i + 1) % 4), 2); });
      f = (f + 1) % 4;
    };
    draw(); heroT = setInterval(draw, 160);
    [[al.length ? '동료 깨우는 중' : '길 살피는 중', 900], ['출발 준비 중', 1700]].forEach(([t, ms]) => setTimeout(() => { if (!running) $('title-lab').textContent = t; }, ms));
  }

  function start() {
    if (running || G.held()) return;
    G.Audio.unlock();
    G.Audio.music(G.Audio.fieldMusic(D.chapterOf(G.S.stage).theme));
    clearInterval(heroT);
    $('title').classList.add('out');
    $('game').classList.remove('titling');
    layout();
    setTimeout(() => { $('title').style.display = 'none'; }, 500);
    B.endAttract();
    running = true;
    applyWake();
    setTimeout(() => G.checkVersion(), 8000);
    if (G.keepStorage) G.keepStorage();
    G.S.seenTitle = true;
    const go = () => { if (offerAway()) return; if (!G.S.introSeen) UI.showIntro(); else if (!G.S.named) UI.openNaming(true); };
    // 세이브를 읽지 못해 백업으로 시작했거나 새로 시작했거나, 깨진 숫자를 고쳤으면 그것부터 알린다
    if (loadInfo.restored) UI.saveNote('restored', loadInfo.restored, go); else if (loadInfo.lost) UI.saveNote('lost', 0, go);
    else if (loadInfo.fixed && loadInfo.fixed.length) UI.saveNote('fixed', 0, go); else go();
  }


  /** 편지에 쓰는 비운 시간: 하루가 안 되면 시간으로, 넘으면 날로 센다 (분은 뺀다) */
  function awayWords(sec) {
    const d = Math.floor(sec / 86400);
    return d < 1 ? Math.floor(sec / 3600) + '시간' : ['하루', '이틀', '사흘', '나흘'][d - 1] || d + '일';
  }
  /** 타이틀의 편지: 이어 하는 사람에게는 자리를 비운 시간과 지금 있는 곳을 적어 보낸다 */
  function titleLetter(fresh) {
    const s = G.S;
    const card = (top, label) => '<div class="tcard">' + top + '<span>' + label + '</span></div>';
    if (fresh || !s.introSeen) {
      // 처음 온 사람: 이 게임이 어떤 게임인지 세 마디로
      $('title-info').innerHTML = card(UI.ibox('em_sleep', 36), '꺼 둬도 알아서<br>싸워요') + card(UI.ibox('em_heart', 36), '화면을 누르면<br>힘이 나요') + card(UI.ibox('ic_journal', 36), '가끔 편지가<br>와요');
      return;
    }
    // 받지 않은 방치 시간(새로 고쳐도 남는다)과 마지막으로 본 뒤 지난 시간 중 긴 쪽 (받을 몫은 30일에서 잘리므로).
    // 챕터 이름 안 빈칸은 줄이 안 바뀌는 빈칸으로 (좁은 화면에서 '유성 / 사막'처럼 이름이 갈리지 않게)
    const where = D.chapterOf(s.stage).name.replace(/ /g, '\u00a0'), away = Math.max(+s.awayPend || 0, (Date.now() - s.lastSeen) / 1000 || 0);
    $('title-letter').textContent = away >= 3600 ? '여신님께.\n' + awayWords(away) + ' 만이네요. 저희는 ' + where + '까지 왔어요.\n…기다린 건 아니에요. 정말로요.'
      : away >= 60 ? '여신님께.\n금방 오셨네요! 저희는 아직 ' + U.josa(where, '이에요/예요') + '.\n오늘은 오래 봐 주실 거죠?'
        : '여신님께.\n저희는 지금 ' + U.josa(where, '을/를') + ' 걷고 있어요.\n가끔 화면도 눌러 주세요.';
    { const d = G.duty(); if (d) $('title-letter').textContent += '\n' + D.DUTY.ps[d]; }
    if (s.named) $('title-sign').textContent = '— ' + s.heroName + ' 올림';
    G.calc();
    // 총 방치는 카드에 맞게 큰 단위 하나로 (3일, 5시간, 20분). 원정대 정보에는 '3일 2시간'처럼 둘까지 나온다
    const it = s.idle.total, idleTxt = it >= 86400 ? Math.floor(it / 86400) + '일' : it >= 3600 ? Math.floor(it / 3600) + '시간' : Math.floor(it / 60) + '분';
    $('title-info').innerHTML = card('<b>' + D.stageLabel(s.maxStage) + '</b>', '최고 스테이지') + card('<b>' + U.fmt(G.C.power) + '</b>', '전투력') + card('<b>' + idleTxt + '</b>', '총 방치');
  }

  // 다른 창에서 이어서 하는 중이라 멈춘 창: 저장 공간의 진행으로 새로 열고, 열자마자 한 번 써서 그 다른 창을 멈춘다
  const HERE_KEY = 'bangchi_here';
  G.takeOver = function () {
    try { sessionStorage.setItem(HERE_KEY, '1'); } catch (e) { /* ignore */ }
    location.reload();
  };
  G.onHold = function () {
    GD.held = true;           // 안전망: 박자가 서 있어도 멈춤 화면을 띄우지 않는다 (js/guard.js)
    clearTimeout(loadT); clearTimeout(startWatch); clearInterval(heroT);      // 타이틀을 누르고 불러오던 중이면 시작하지 않는다
    UI.sleep(false);          // 절전 화면이 창을 가리지 않게
    G.Audio.pause();
    UI.showHeld();
    applyWake();
  };
  /** 다른 창이 세이브를 고쳐 썼으면 이 창을 멈춘다. 옛 버전 창이 덜 나아간 진행을 썼으면 멈추지 않고 이 창의 진행으로 다시 쓴다
   *  (타이틀에서는 쓰지 않고 시작한 뒤 첫 저장 때 덮는다) */
  function checkOther() { if (!G.held() && G.otherWrote()) { if (!G.oldWrote()) G.hold(); else if (running) G.save(); } return G.held(); }

  function boot() {
    const info = loadInfo = G.load();
    let here = false;
    try { here = sessionStorage.getItem(HERE_KEY) === '1'; sessionStorage.removeItem(HERE_KEY); } catch (e) { /* ignore */ }
    // 게임 이름은 D.TITLE 한 곳에서: 창 제목과 타이틀 화면 제목이 따라간다
    document.title = D.TITLE; document.querySelector('#title h1').textContent = D.TITLE;
    // 여신 둘레의 별자리: 선이 천천히 그어졌다가 옅어지고, 꼭짓점 별은 반짝인다
    { const C = [[[28, 42], [58, 28], [86, 50], [72, 86], [40, 78], [22, 112]], [[312, 36], [342, 52], [368, 30], [354, 86], [322, 98]],
        [[18, 198], [46, 180], [70, 212], [52, 240]], [[302, 186], [332, 170], [362, 198], [344, 226]]];
      let h = '';
      C.forEach((pts, i) => {
        const d = 'M' + pts.map((p) => p.join(' ')).join(' L'), len = pts.reduce((n, p, j) => n + (j ? Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]) : 0), 0);
        h += '<path class="cline" d="' + d + '" style="--len:' + Math.ceil(len) + ';animation-delay:' + (i * 2.3).toFixed(1) + 's"/>';
        pts.forEach((p, j) => { h += '<circle class="cstar" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (j % 2 ? 1.3 : 1.8) + '" style="animation-delay:' + ((i * 7 + j * 3) % 10 / 4).toFixed(2) + 's"/>'; });
      });
      const sv = $('title-stars'); sv.setAttribute('viewBox', '0 0 390 260'); sv.setAttribute('preserveAspectRatio', 'xMidYMin meet'); sv.innerHTML = h; }
    // 여신의 두 손에서 빛 부스러기가 천천히 떨어진다 (왼손, 오른손 번갈아)
    { let h = ''; for (let i = 0; i < 16; i++) { const L = i % 2 === 0, x = (L ? 14 : 80) + ((i * 37) % 9), d = 4.5 + ((i * 53) % 30) / 10;
      h += '<i style="left:' + x + '%;animation-delay:' + (-(i * 0.71) % d).toFixed(2) + 's;animation-duration:' + d.toFixed(1) + 's;--dx:' + (L ? 1 : -1) * (6 + (i * 13) % 14) + 'px"></i>'; }
      $('title-glim').innerHTML = h; }
    { const e = G.event(); $('title-ev').innerHTML = '<span><b>오늘은 ' + e.name + '</b><em>' + e.desc + '</em></span>'; }
    if (!info.fresh) addAway((Date.now() - G.S.lastSeen) / 1000);
    // 뒤 탭에서 열려 처음부터 가려져 있으면 가려짐 알림이 오지 않으므로, 지금부터 가려진 것으로 센다 (처음 보일 때 막힘 시계를 밀고 비운 시간에 더한다)
    if (document.hidden) { hiddenAt = Date.now(); hiddenPerf = performance.now(); }
    if (here && !info.fresh) G.save();
    titleLetter(info.fresh);
    B.init();
    UI.init();
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('orientationchange', () => setTimeout(layout, 200));

    // 캔버스 피해 숫자에 쓰는 픽셀 폰트를 미리 불러 둔다
    if (document.fonts && document.fonts.load) {
      ['700 12px Galmuri11', '700 24px Galmuri11', '12px Galmuri11', '10px Galmuri9', '15px Galmuri14'].forEach((f) => { try { const p = document.fonts.load(f, '가0'); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } });
    }

    R.init($('cv'), () => {
      layout();
      $('title-start').textContent = '눌러서 보러 가기';
      $('title').addEventListener('click', tapTitle);
    });

    // 타이틀에서는 저장하지 않는다: 시작하지 않은 창이 닫히거나 가려지면서 다른 창에서 하던 진행을 덮지 않게
    // (비운 시간은 lastSeen이 그대로 남으니 다음에 열 때 다시 센다)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        hiddenAt = Date.now(); hiddenPerf = performance.now();
        if (running) G.save();
        G.Audio.pause();
      } else {
        const away = hiddenAt ? (Date.now() - hiddenAt) / 1000 : 0;
        hiddenAt = 0;
        const awayPerf = hiddenPerf ? performance.now() - hiddenPerf : 0;
        hiddenPerf = 0;
        if (checkOther()) return;            // 가려진 사이 다른 창이 이어서 했으면 여기서는 멈춘다
        // 자리를 비운 동안은 막힌 시간으로 세지 않는다 (막힘은 이번 접속 기준. 막힘 시계와 같은 시계로 잰다)
        if (UI.advT) UI.advT += awayPerf;
        UI.sleep(false);                     // 다른 앱에서 돌아오면 절전도 끝낸다
        UI.markInput(true);
        last = performance.now();
        applyWake();
        G.Audio.resume();
        const more = away >= 60 && UI.modalKey === 'offline' && !!UI.offlineClaim;
        // 돌아온 순간 보스전이나 던전, 열린 창이면 끝난 뒤에 준다. 시작 전 타이틀에서 가려진 시간은 이름을 지은 세이브만 센다
        // (처음 온 사람이 시작 전 타이틀에서 잠깐 나갔다 와도 이름 짓기와 첫 이야기 뒤에 방치 일지가 끼어들지 않게)
        if (running || G.S.named) addAway(away);
        // 방치 일지를 띄워 둔 채 또 비웠으면 늘어난 몫으로 같은 일지를 다시 쓴다 (받자마자 일지가 한 번 더 뜨지 않게)
        if (more) grantOffline(+G.S.awayPend || 0); else offerAway();
        if (running) G.checkVersion();
      }
    });
    window.addEventListener('pagehide', () => { if (running) G.save(); });
    window.addEventListener('beforeunload', () => { if (running) G.save(); });
    // 다른 창이 세이브를 쓰면 이 창은 멈춘다 (이 창이 쓸 때는 오지 않는다). 뒤로 가기로 되살아난 창도 한 번 본다
    window.addEventListener('storage', (e) => { if (e.key === D.SAVE_KEY && e.newValue !== null) checkOther(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) checkOther(); });

    last = performance.now();
    looping = true;
    requestAnimationFrame(frame);

    if ('serviceWorker' in navigator && live) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  // 디버그/테스트용 훅
  G.debug = { start, isRunning: () => running, loadInfo: () => loadInfo };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(globalThis.G = globalThis.G || {});
