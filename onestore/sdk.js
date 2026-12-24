// 원스토어 Web SDK 연동 (네 게임 공용). 일반 브라우저에서는 아무 일도 하지 않는다.
// 게임 쪽은 window.OSGame = { save, back, pause, resume } 만 제공하면 된다.
import { createSDK } from 'https://h5sdk.onestore.net/lib/v1.2.0/onestore-h5-sdk.min.js';

const sdk = createSDK();
const init = sdk.initializeAsync();   // 실행 URL 유효성 검사가 확인하는 호출이라 가장 먼저 부른다
init.catch(() => {});
const call = (name) => { try { const f = window.OSGame && window.OSGame[name]; return f ? f() : undefined; } catch (e) { return undefined; } };

sdk.on('pause', () => { call('save'); call('pause'); });
sdk.on('resume', () => call('resume'));
sdk.on('exit', () => call('save'));                    // 0.5초 안에 동기로 끝나야 한다
sdk.onBackPressed(() => call('back') === true);        // false면 앱이 종료 확인 창을 띄운다

// 전면 광고: 광고 ID가 있을 때만, 쉬는 순간에만, 처음 5분과 광고 사이 8분은 쉰다
const FIRST = 5 * 60000, GAP = 8 * 60000;
let ready = false, showing = false, last = performance.now() - GAP + FIRST;
window.OSAds = {
  async break() {
    const id = window.OS_CONFIG && window.OS_CONFIG.interstitial;
    if (!id || !ready || showing || performance.now() - last < GAP) return false;
    showing = true;
    call('save'); call('pause');
    try { return (await sdk.ads.showInterstitialAsync({ placementId: id })).status === 'completed'; }
    catch (e) { return false; }
    finally { showing = false; last = performance.now(); call('resume'); }
  },
  // 보상형 광고: config.js의 rewarded에 광고 ID가 있고, 지급 확인까지 되는 앱에서만 true
  get canReward() {
    const id = window.OS_CONFIG && window.OS_CONFIG.rewarded;
    try { return !!(id && ready && !showing && sdk.ads.isSupported('rewarded') && sdk.ads.isSupported('getRewardStatus')); } catch (e) { return false; }
  },
  // 결과: 'granted' | 'dismissed' | 'no_fill' | 'failed' | 'unconfirmed'. 'granted'일 때만 보상을 준다.
  // onWatched는 광고가 끝나고 지급 확인을 기다리기 시작할 때 부른다 (최대 30초쯤)
  async reward(onWatched) {
    if (!this.canReward) return 'failed';
    showing = true;
    call('save'); call('pause');
    const requestId = 'os-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
    let r;
    try { r = await sdk.ads.showRewardedAsync({ placementId: window.OS_CONFIG.rewarded, requestId }); }
    catch (e) { r = { status: 'failed' }; }
    finally { showing = false; last = performance.now(); call('resume'); }   // 바로 뒤에 전면 광고가 겹치지 않게 한다
    if (r.status === 'dismissed') return 'dismissed';
    if (r.status !== 'rewarded') return r.reason === 'no_fill' ? 'no_fill' : 'failed';
    if (onWatched) onWatched();
    for (let k = 0; k < 16; k++) {
      try { if ((await sdk.ads.getRewardStatusAsync(requestId)).status === 'received') return 'granted'; } catch (e) { /* 다시 묻는다 */ }
      await new Promise((s) => setTimeout(s, 2000));
    }
    return 'unconfirmed';
  },
};

const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }));
Promise.all([init, loaded]).then(([info]) => {
  if (info && info.err) return;                        // 원스토어 앱 밖
  ready = true;
  sdk.setLoadingProgress(100);
  return sdk.startGameAsync();
}).catch(() => {});
