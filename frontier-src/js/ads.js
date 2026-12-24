'use strict';
// =====================================================
//  변방의 영지 - 보상형 광고
//  실제 광고는 원스토어 앱 안에서만 나옵니다 (window.OSAds, sdk.js).
//  광고를 쓸 수 없는 곳에서는 버튼이 아예 보이지 않습니다.
//  주소에 ?ads=demo 를 붙이거나 window.FRONTIER_DEMO_ADS = true 이면 가짜 광고로 시험합니다.
//
//  규칙: 전부 고르는 사람만 봅니다. 보지 않아도 잃는 것이 없고, 끝까지 본 때에만 보상을 줍니다.
// =====================================================

const AD_SLOTS = {};
function registerAd(slot, d) { AD_SLOTS[slot] = d; }

const ADS = { busy: false };
const demoAds = () => window.FRONTIER_DEMO_ADS === true || /[?&]ads=demo\b/.test(location.search);
function adsReady() {
  if (demoAds()) return true;
  return !!(window.OSAds && typeof window.OSAds.reward === 'function' && window.OSAds.canReward);
}
// 하루 횟수와 쉬는 시간 (한국 날짜 기준)
function adState() {
  const day = kstParts(Date.now()).dayIndex;
  if (!G.ads || typeof G.ads !== 'object') G.ads = { day, n: {}, at: {} };
  if (G.ads.day !== day) { G.ads.day = day; G.ads.n = {}; }
  return G.ads;
}
const adLeft = slot => Math.max(0, (AD_SLOTS[slot].perDay || 99) - (adState().n[slot] || 0));
function adWait(slot) {   // 다시 볼 수 있을 때까지 남은 초
  const at = adState().at[slot] || 0, cool = AD_SLOTS[slot].cool || 0, past = (Date.now() - at) / 1000;
  return past < 0 ? 0 : Math.max(0, cool - past);
}
function adCan(slot, ds) {
  const d = AD_SLOTS[slot];
  return !!d && !!G && adLeft(slot) > 0 && adWait(slot) <= 0 && !!guard('ad.' + slot, () => d.can(ds || {}), false);
}
// 버튼. 광고를 쓸 수 없거나 지금 받을 것이 없으면 빈 문자열
function adBtn(slot, o = {}) {
  const d = AD_SLOTS[slot];
  if (!d || !G || !adsReady()) return '';
  const data = Object.keys(o.data || {}).map(k => ` data-${k}="${esc(o.data[k])}"`).join('');
  if (!adCan(slot, o.data)) {
    if (!o.showWait || adLeft(slot) <= 0 || adWait(slot) <= 0) return '';
    return `<button class="btn adbtn wait ${o.cls || ''}" disabled><span class="adtag">광고</span><span>${esc(d.label(o.data || {}))}<small>${dur(Math.ceil(adWait(slot) / 10) * 10)} 뒤</small></span></button>`;
  }
  return `<button class="btn adbtn ${o.cls || ''}" data-act="ad" data-slot="${slot}"${data} ${ADS.busy ? 'disabled' : ''}><span class="adtag">광고</span><span>${esc(d.label(o.data || {}))}</span></button>`;
}
// 창 안에 두는 광고 자리. 광고 준비가 창보다 늦게 끝나거나 받은 뒤에도 renderAll이 버튼을 맞춰 줍니다
const adSlot = (slot, cls) => `<span class="adslot" style="display:contents" data-adslot="${slot}" data-cls="${cls || ''}">${adBtn(slot, { cls })}</span>`;
function refreshAdSlots() {
  document.querySelectorAll('#modal-card [data-adslot]').forEach(el => {
    const h = adBtn(el.dataset.adslot, { cls: el.dataset.cls });
    if (el.adHtml !== h) { el.adHtml = h; el.innerHTML = h; }
  });
}

const AD_MSG = {
  dismissed: '광고를 끝까지 보아야 받을 수 있습니다. 잃은 것은 없습니다.',
  no_fill: '지금은 준비된 광고가 없습니다. 조금 뒤에 다시 눌러 주십시오.',
  failed: '광고를 불러오지 못했습니다. 조금 뒤에 다시 눌러 주십시오.',
  unconfirmed: '광고를 보았다는 확인이 오지 않아 보상을 드리지 못했습니다.',
};
const AD_LATE = { ms: 25000, msg: '광고의 답을 기다리는 중…' };
let veilQuit = null;
function waitVeil(msg, quit) {
  if (quit) veilQuit = quit;
  const v = adVeil(`<div class="adload">${msg}${veilQuit ? '<br><br><button class="btn sm" id="adback">기다리지 않고 돌아가기</button>' : ''}</div>`), b = v.querySelector('#adback');
  if (b) b.onclick = e => { e.stopPropagation(); const f = veilQuit; if (f) f(); };
}
function adVeil(html) {
  let v = document.getElementById('adveil');
  if (!html) { veilQuit = null; if (v) v.remove(); return null; }
  if (!v) { v = document.createElement('div'); v.id = 'adveil'; document.body.appendChild(v); }
  v.innerHTML = html;
  return v;
}
async function watchAd(ds) {
  const slot = ds.slot, d = AD_SLOTS[slot];
  if (ADS.busy || !adsReady() || !adCan(slot, ds)) return;
  ADS.busy = true;
  const data = { ...ds };
  saveGame();
  if (window.Juice && Juice.clear) Juice.clear();
  if (window.Sfx && Sfx.pause) Sfx.pause();
  let res = 'failed', left = false, timer = null;
  adVeil('<div class="adload">광고를 불러오는 중…</div>');
  const job = (async () => { try { return demoAds() ? await demoAd() : await window.OSAds.reward(() => { if (!left) waitVeil('보상을 확인하는 중…'); }); } catch (e) { return 'failed'; } })();
  // 광고 쪽에서 답이 오지 않아도 갇히지 않게 돌아갈 단추를 둡니다. 답이 늦게 오면 그때 보상을 드립니다
  const quit = new Promise(done => {
    timer = setTimeout(() => { if (document.getElementById('adveil')) waitVeil(AD_LATE.msg, () => done('left')); }, demoAds() ? 1e9 : AD_LATE.ms);
  });
  res = await Promise.race([job, quit]);
  left = res === 'left';
  clearTimeout(timer);
  adVeil('');
  ADS.busy = false;
  if (window.Sfx && Sfx.resume) Sfx.resume();
  if (left) { toast('확인이 오는 대로 보상을 드리겠습니다.'); renderAll(); res = await job; if (res !== 'granted') return; }
  if (!G) return;
  if (res === 'granted') {
    const st = adState();
    st.n[slot] = (st.n[slot] || 0) + 1;
    st.at[slot] = Date.now();
    // 보는 사이 받을 것이 사라졌다면 (reward가 false) 자재로라도 갚습니다
    if (guard('ad.' + slot, () => d.reward(data)) === false) log('🧺', `한스가 그만큼을 자재로 바꾸어 왔다. (${resStr(gain(income(6), { over: true }))})`, 'gain');
    emit('ad', { slot });
    if (window.Sfx) Sfx.play('good');
  } else toast(AD_MSG[res] || AD_MSG.failed, 'bad');
  commit();
  markDirty();
  renderAll();
}
// 미리보기용 가짜 광고
function demoAd() {
  return new Promise(done => {
    let left = 3;
    const v = adVeil('');
    const draw = () => adVeil(`<div class="addemo"><span class="adtag">미리보기</span><b>여기에 진짜 광고가 나옵니다</b><p>원스토어 앱에서는 이 자리에 15~30초 영상 광고가 나옵니다.</p><div class="adcount">${left}</div><button class="btn sm" id="adquit">그만 보기</button></div>`);
    let timer = null;
    const end = r => { clearInterval(timer); done(r); };
    const bind = () => { const b = document.getElementById('adquit'); if (b) b.onclick = e => { e.stopPropagation(); end('dismissed'); }; };
    draw(); bind();
    timer = setInterval(() => { if (--left <= 0) end('granted'); else { draw(); bind(); } }, 1000);
  });
}

// ---------- 코어가 쓰는 광고 자리 ----------
const FEAST_SEC = 1800;
registerAd('offline_double', {
  label: () => '비운 동안 번 것 한 번 더 받기',
  can: () => !!G.report && !G.report.dbl && RES_KEYS.some(k => G.report.res[k] >= 1),
  reward() {
    if (!G.report || G.report.dbl) return false;
    G.report.dbl = 1;
    const got = gain(G.report.res, { over: true });
    log('🧾', `집사가 장부를 다시 세어 빠뜨린 몫을 찾아냈다. (${resStr(got)})`, 'gain');
    if (UI.modal === 'report') closeModal();
  },
  cool: 0, perDay: 8,
});
registerAd('build_skip', {
  label: ds => { const q = G.queue.find(x => x.id === +ds.id); return q && q.end - G.gt <= 1800 ? '바로 완공' : '30분 앞당기기'; },
  can: ds => { const q = G.queue.find(x => x.id === +ds.id); return !!q && q.end - G.gt > 20; },
  reward(ds) {
    const q = G.queue.find(x => x.id === +ds.id);
    if (!q) return false;   // 보는 사이 공사가 끝났다면 자재로 드립니다
    const cut = Math.min(1800, q.end - G.gt);
    q.start -= cut; q.end -= cut;
  },
  cool: 0, perDay: 12,
});
registerAd('feast', {
  label: () => '풍년 축제: 30분간 모든 생산 2배',
  can: () => { const b = G.buffs.find(x => x.id === 'feast'); return !b || b.end - G.gt < 300; },
  reward() {
    const b = G.buffs.find(x => x.id === 'feast'), left = b ? Math.max(0, b.end - G.gt) : 0;
    addBuff({ id: 'feast', name: '풍년 축제', icon: '🎉', kind: 'prod', amt: 1, sec: left + FEAST_SEC });
    addMood(5);
    log('🎉', '풍년 축제가 열렸다. 30분 동안 모든 생산이 두 배가 된다.', 'gain');
    if (window.Juice) Juice.banner('풍년 축제', '30분 동안 모든 생산 2배', '🎉');
  },
  cool: 0, perDay: 8,
});
registerAd('supply', {
  label: () => '왕도 보급 수레 받기',
  can: () => true,
  reward() {
    const got = gain(income(12), { over: true });
    log('🛷', `왕도의 보급 수레가 닿았다. (${resStr(got)})`, 'gain');
  },
  cool: 480, perDay: 10,
});
registerAd('caravan_rush', {
  label: () => '지름길로 바로 귀환',
  can: ds => { const c = G.caravans.find(x => x.id === +ds.id); return !!c && c.back - G.gt > 30; },
  reward(ds) {
    const c = G.caravans.find(x => x.id === +ds.id);
    if (!c) { gain({ gold: income(8).gold }); return; }
    if (!c.sold) { c.sold = true; c.gold = Math.round(c.amt * price(c.town, c.good)); }   // 지름길에는 도적이 없습니다
    c.arrive = Math.min(c.arrive, G.gt); c.back = G.gt;
  },
  cool: 0, perDay: 8,
});
registerAd('perk_reroll', {
  label: () => '다른 안건 세 가지 더 보기',
  can: () => !!G.perks && G.perks.cur && G.perks.cur.length > 0 && !G.perks.rr && perkPool().length > G.perks.cur.length,
  reward() { return perkReroll(); },
  cool: 0, perDay: 6,
});
