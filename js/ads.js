(globalThis.PV = globalThis.PV || {}).ads = '4cde25c6';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 보상형 광고 자리. 광고를 띄우는 일은 원스토어 연동(onestore/sdk.js의 OSAds)이 하고, 여기서는 자리마다 하루 횟수와 보상만 다룬다.
   광고를 띄울 수 없는 곳(일반 브라우저, 광고 ID가 없을 때)에서는 버튼을 아예 보이지 않는다 */
(function (G) {
  'use strict';
  const D = G.D;
  // 자리마다 하루에 볼 수 있는 횟수
  D.ADS = {
    offline: 6,        // 방치 보상 3배 (무료 2배는 그대로)
    buff: 4,           // 무료 가호를 다 쓴 뒤 한 번 더 (공격, 골드 합쳐서)
    summon: 3,         // 11회 소환 (장비, 스킬, 동료 합쳐서)
    key: 3,            // 던전 입장 한 번 더 (던전 전부 합쳐서)
    boss: 5,           // 보스에게 진 뒤 여신의 힘을 받고 바로 다시
    rebirth: 3,        // 재소환 증표 +30%
    attend: 1,         // 출석 보상 한 번 더
    miracle: 5,        // 기적 카드 한 장 더
    descent: 5,        // 여신 강림 바로 채우기
    road: 6,           // 길 위의 사건 보상 두 배
  };
  const Ads = (G.Ads = { on: {}, busy: false });
  const demo = () => globalThis.GODDESS_DEMO_ADS === true;
  const OS = () => globalThis.OSAds;
  Ads.can = () => !Ads.busy && (demo() || !!(OS() && OS().canReward));
  const used = () => { G.dailyTick(); const d = G.S.daily; return d.ad || (d.ad = {}); };
  Ads.left = (p) => Math.max(0, (D.ADS[p] || 0) - (used()[p] || 0));
  /** 이 자리의 버튼을 지금 보여도 되는가 */
  Ads.ready = (p) => Ads.can() && Ads.left(p) > 0;
  /** 광고 버튼 글. 보여 줄 수 없으면 빈 글. 누르면 Ads.on[p](arg)가 광고를 다 본 뒤 불린다 */
  Ads.btn = (p, arg, label, cls) => (Ads.ready(p) ? '<button class="btn adbtn ' + (cls || '') + '" data-act="ad" data-arg="' + p + ':' + (arg === undefined ? '' : arg) + '"><i class="adplay"></i><span>' + label + '</span></button>' : '');

  /** 미리보기용 가짜 광고: 3초 뒤에 닫을 수 있다 */
  function fake() {
    return new Promise((ok) => {
      const el = document.createElement('div');
      el.className = 'fakead';
      el.innerHTML = '<div><b>광고가 나오는 자리</b><p>미리보기라서 가짜 광고가 나와요</p><button class="btn gold" disabled>3</button><button class="btn gray">그만 보기</button></div>';
      document.getElementById('app').appendChild(el);
      const b = el.querySelectorAll('button');
      let n = 3;
      const end = (r) => { clearInterval(t); el.remove(); ok(r); };
      const t = setInterval(() => { n--; if (n > 0) b[0].textContent = n; else { clearInterval(t); b[0].disabled = false; b[0].textContent = '보상 받기'; b[1].remove(); } }, 1000);
      b[0].onclick = () => end('granted'); b[1].onclick = () => end('dismissed');
    });
  }
  /** 광고를 보여 주고 끝까지 봤으면 done을 부른다. 하루 횟수는 보상을 줄 때만 센다 */
  Ads.show = async function (p, done) {
    if (!Ads.ready(p)) { G.UI.toast('지금은 볼 수 있는 광고가 없어요', 'bad'); return false; }
    Ads.busy = true;
    let r = 'failed', wait = null;
    try {
      r = demo() ? await fake() : await OS().reward(() => {
        wait = document.createElement('div'); wait.className = 'fakead'; wait.innerHTML = '<div><b>보상을 확인하고 있어요</b><p>잠깐만 기다려 주세요</p></div>';
        document.getElementById('app').appendChild(wait);
      });
    } catch (e) { r = 'failed'; }
    if (wait) wait.remove();
    Ads.busy = false;
    if (r === 'granted' && !(G.held && G.held())) { const u = used(); u[p] = (u[p] || 0) + 1; G.count('ad'); done(); G.save(); G.UI.dirty = true; return true; }
    if (r !== 'granted') G.UI.toast(r === 'dismissed' ? '끝까지 봐야 보상을 받아요' : r === 'unconfirmed' ? '광고 확인이 늦어져서 보상을 못 드렸어요' : '지금은 볼 수 있는 광고가 없어요', 'bad');
    return false;
  };

  // ------------------------------------------------------------ 자리마다 주는 것
  const S = () => G.S, B = G.B, A = G.A, UI = () => G.UI;
  Ads.on.offline = () => { if (UI().offlineClaim) UI().offlineClaim(3); };
  /** 오늘 무료 가호를 다 썼을 때: 광고로 한 번 더 받을지 묻는다 */
  Ads.offerBuff = function (k) {
    if (!Ads.ready('buff')) return false;
    UI().modal({ key: 'adbuff', title: k === 'atk' ? '공격력 2배 가호' : '골드 2배 가호', body: '<p class="mtext" style="padding:8px 0">오늘 무료 가호는 다 받았어요.<br>광고를 보면 15분 더 받을 수 있어요.</p>',
      foot: '<button class="btn gray" data-act="close">다음에</button>' + Ads.btn('buff', k, '가호 받기') });
    return true;
  };
  Ads.on.buff = (k) => { G.dailyTick(); const d = S().daily; if (d.buff && d.buff[k]) d.buff[k]--; if (UI().modalKey === 'adbuff') UI().closeModal(true); UI().ACT.buff(k); };
  Ads.on.summon = (k) => { S().gem += D.SUMMON_COST[11]; UI().ACT.summon(k + ':11'); };
  Ads.on.key = (k) => { S().dg[k].keys++; UI().refreshModal(); UI().toast(D.DUNGEONS[k].name + ' 입장 +1', 'good'); };
  Ads.on.attend = (i) => { const r = D.ATTEND[+i]; if (!r) return; G.gain(r); if (UI().modalKey === 'attend') UI().closeModal(true); UI().rewardPop('출석 보상 한 번 더', r); };
  Ads.on.rebirth = () => { S().rbBonus = 1; UI().ACT.rebirthYes(); };

  // 보스에게 진 뒤: 여신의 힘을 받고 바로 다시. 그 보스전에서만 피해 3배, 받는 피해 절반
  let offerT = 0, offerStage = 0;
  Ads.power = 0;
  const hideBoss = () => { offerT = 0; const el = document.getElementById('adboss'); if (el) { el.classList.remove('on'); el.innerHTML = ''; } };
  Ads.on.boss = () => {
    hideBoss();
    if (B.mode === 'dungeon' || !B.hero) return;
    Ads.power = S().stage; S().bossWait = 0;
    if (B.mode === 'stage') { if (B.hero.state === 'dead') return; B.kills = Math.max(B.kills, B.killsNeed()); B.pendingBoss = 0; B.challengeBoss(); }
  };
  const powered = () => Ads.power > 0 && B.mode === 'boss' && Ads.power === S().stage;
  B.hook('dmg', (o) => { if (Ads.power && powered()) o.d.dmg *= 3; });
  B.hook('heroHurt', (o) => { if (Ads.power && powered()) o.dmg *= 0.5; });
  G.on('stageclear', () => { Ads.power = 0; if (offerT) hideBoss(); });
  G.on('rebirth', () => { Ads.power = 0; if (offerT) hideBoss(); });
  G.on('bossfail', () => {
    Ads.power = 0;
    const el = globalThis.document && document.getElementById('adboss');
    if (!el || !Ads.ready('boss')) return;
    el.innerHTML = Ads.btn('boss', '', '여신의 힘으로 다시 도전'); el.classList.add('on'); offerT = 20; offerStage = S().stage;
  });
  B.hook('tick', (dt) => { if (offerT > 0 && ((offerT -= dt) <= 0 || S().stage !== offerStage || B.mode !== 'stage')) hideBoss(); });

  G.on('uiReady', () => {
    const el = document.createElement('div'); el.id = 'adboss'; document.getElementById('field').appendChild(el);
    G.UI.ACT.ad = (a) => { const i = a.indexOf(':'), p = a.slice(0, i), arg = a.slice(i + 1), f = Ads.on[p]; if (f && !Ads.busy) Ads.show(p, () => f(arg)); };
  });
})(globalThis.G = globalThis.G || {});
