'use strict';
// =====================================================
//  왕관 없는 땅 - 보상형 광고
//  실제 광고는 원스토어 앱 안에서만 나옵니다 (window.OSAds, sdk.js).
//  광고를 쓸 수 없는 곳에서는 버튼이 아예 보이지 않습니다.
//  주소에 ?ads=demo 를 붙이거나 window.CROWN_DEMO_ADS = true 이면 가짜 광고로 시험합니다.
//
//  규칙: 전부 고르는 사람만 봅니다. 보지 않아도 잃는 것이 없고, 끝까지 본 때에만 보상을 줍니다.
//  perGame: 한 판에 볼 수 있는 횟수, cool: 다시 볼 때까지 게임 날짜
// =====================================================

const ADS = { busy: false, was: false, late: new Set() };
const demoAds = () => typeof window !== 'undefined' && (window.CROWN_DEMO_ADS === true || /[?&]ads=demo\b/.test(location.search));
function adsReady() {
  if (typeof window === 'undefined') return false;
  if (demoAds()) return true;
  return !!(window.OSAds && typeof window.OSAds.reward === 'function' && window.OSAds.canReward);
}
registerDefaults(g => { if (!g.ads || typeof g.ads !== 'object') g.ads = {}; });
const adUse = slot => G.ads[slot] || { n: 0, day: -9999 };
const adLeft = slot => Math.max(0, (AD_SLOTS[slot].perGame || 99) - adUse(slot).n);
const adWait = slot => Math.max(0, adUse(slot).day + (AD_SLOTS[slot].cool || 0) - G.day);
function adCan(slot, ds) {
  const d = AD_SLOTS[slot];
  return !!d && !!G && !ADS.late.has(slot) && adLeft(slot) > 0 && adWait(slot) <= 0 && !!guard('ad.' + slot, () => !d.can || d.can(ds || {}), false);
}
function adBtn(slot, o = {}) {
  const d = AD_SLOTS[slot];
  if (!d || !G || !adsReady() || !adCan(slot, o.data)) return '';
  const data = Object.keys(o.data || {}).map(k => ` data-${k}="${esc(o.data[k])}"`).join('');
  const label = typeof d.label === 'function' ? d.label(o.data || {}) : d.label;
  return `<button class="btn adbtn ${o.cls || ''}" data-act="ad" data-slot="${slot}"${data}><span class="adtag">광고</span><span>${esc(label)}</span></button>`;
}

const AD_MSG = {
  dismissed: '광고를 끝까지 봐야 보상을 받을 수 있습니다. 횟수는 줄지 않았습니다.',
  no_fill: '지금은 볼 수 있는 광고가 없습니다. 잠시 뒤 다시 눌러 주세요.',
  failed: '광고를 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.',
  unconfirmed: '광고를 끝까지 봤는지 확인되지 않아 보상을 드리지 못했습니다.',
};
function adVeil(html) {
  let v = document.getElementById('adveil');
  if (!html) { if (v) v.remove(); return null; }
  if (!v) { v = document.createElement('div'); v.id = 'adveil'; document.body.appendChild(v); }
  v.innerHTML = html;
  return v;
}
function waitVeil(msg, quit) {
  const v = adVeil(`<div class="adload">${msg}<br><br><button class="btn" id="adback">게임으로 돌아가기</button></div>`);
  v.querySelector('#adback').onclick = e => { e.stopPropagation(); quit(); };
}
async function watchAd(ds) {
  const slot = ds.slot, d = AD_SLOTS[slot];
  if (ADS.busy || !adsReady() || !adCan(slot, ds)) return;
  ADS.busy = true;
  const data = { ...ds }, game = G;
  if (!G.over) saveGame();
  guard('ad.quiet', () => { Juice.clear(); Sfx.pause(); });
  let left = false, timer = null, quitFn;
  const quit = new Promise(done => { quitFn = () => done('left'); });
  adVeil('<div class="adload">광고를 불러오고 있습니다…</div>');
  const job = (async () => {
    try { return demoAds() ? await demoAd() : await window.OSAds.reward(() => { if (!left) waitVeil('보상을 확인하고 있습니다…', quitFn); }); }
    catch (e) { return 'failed'; }
  })();
  // 광고 쪽에서 답이 오지 않아도 갇히지 않게 돌아갈 단추를 둡니다. 답이 늦게 오면 그때 보상을 드립니다
  if (!demoAds()) timer = setTimeout(() => { if (document.getElementById('adveil')) waitVeil('광고 응답을 기다리고 있습니다…', quitFn); }, 25000);
  let res = await Promise.race([job, quit]);
  left = res === 'left';
  clearTimeout(timer);
  adVeil('');
  ADS.busy = false;
  guard('ad.sound', () => Sfx.resume());
  if (left) { ADS.late.add(slot); if (window.OSGame && window.OSGame.resume) window.OSGame.resume(); toast('광고를 끝까지 본 것이 확인되면 바로 보상을 드립니다.'); markDirty(); res = await job; ADS.late.delete(slot); if (res !== 'granted') return; }
  if (G !== game) return;   // 기다리는 사이 새 연대기를 시작했다면 줄 곳이 없습니다
  if (res === 'granted') {
    const u = adUse(slot);
    G.ads[slot] = { n: u.n + 1, day: G.day };
    const msg = guard('ad.' + slot, () => d.reward(data));
    if (typeof msg === 'string') toast(msg, 'mine');
    guard('ad.good', () => Sfx.play('good'));
    if (!G.over) saveGame();
    if (UI.modal === 'event') { closeModal(); UI.closedAt = 0; }   // 남은 횟수에 맞추어 창을 다시 엽니다
  } else toast(AD_MSG[res] || AD_MSG.failed);
  markDirty();
}
registerAct('ad', ds => { watchAd(ds); });
// 광고 준비가 창보다 늦게 끝나면 열려 있는 창에 단추를 넣어 줍니다
function adsSync() {
  const now = adsReady();
  if (now === ADS.was) return;
  ADS.was = now;
  markDirty();
  if (UI.modal === 'over') showGameOver(); else if (UI.modal === 'event') { closeModal(); UI.closedAt = 0; }
}
// 전면 광고: 한 판이 끝났거나 영주가 바뀐 쉬는 순간에만 (간격은 sdk.js가 지킵니다)
function adBreak() { if (typeof window !== 'undefined' && window.OSAds && window.OSAds.break && !ADS.busy) window.OSAds.break(); }
// 미리보기용 가짜 광고
function demoAd() {
  return new Promise(done => {
    let left = 3, timer = null;
    const end = r => { clearInterval(timer); done(r); };
    const draw = () => {
      adVeil(`<div class="addemo"><span class="adtag">미리보기</span><b>여기에 진짜 광고가 나옵니다</b><p>원스토어 앱에서는 15~30초 영상 광고가 나옵니다.</p><div class="adcount">${left}</div><button class="btn" id="adquit">그만 보기</button></div>`)
        .querySelector('#adquit').onclick = e => { e.stopPropagation(); end('dismissed'); };
    };
    draw();
    timer = setInterval(() => { if (--left <= 0) end('granted'); else draw(); }, 1000);
  });
}
