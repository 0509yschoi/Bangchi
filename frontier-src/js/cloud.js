'use strict';
// =====================================================
//  변방의 영지 - 여러 기기 동기화
//  claude.ai 플레이 링크에서 열면, 로그인한 사람만 읽고 쓸 수 있는
//  개인 저장 공간(data/users/<내 id>/estate)에 영지를 저장합니다.
//  그 밖의 곳(파일로 직접 열기 등)에서는 이 브라우저에만 저장됩니다.
//
//  규칙: 플레이어가 명령을 내릴 때마다 저장 번호(rev)를 하나 올려 저장하고,
//  번호가 더 큰 쪽이 이깁니다. 기기마다 시계가 조금 달라도 순서가 꼬이지 않습니다.
//  불러온 뒤에는 그 뒤로 흐른 시간을 계산합니다.
// =====================================================

const CLOUD = {
  ref: null, status: 'local', device: Math.random().toString(36).slice(2, 10),
  writing: Promise.resolve(), timer: null, lastWritten: 0, seenRev: 0, readOnly: false,
};

const SYNC_TEXT = {
  local: ['이 기기에만 저장', '이 브라우저에만 저장됩니다. claude.ai의 플레이 링크에서 로그인하고 열면 여러 기기에서 이어 할 수 있습니다.'],
  loading: ['계정에 연결 중…', '계정에 저장된 영지를 확인하고 있습니다.'],
  synced: ['☁ 계정에 저장됨', '계정에 저장됩니다. 같은 계정으로 이 링크를 열면 어느 기기에서든 이어 할 수 있습니다.'],
  offline: ['☁ 연결 지연', '계정 저장소에 아직 닿지 않았습니다. 이 기기에는 저장되고 있으며, 연결되면 다시 맞춥니다.'],
  error: ['계정 저장 실패', '계정 저장소에 저장하지 못했습니다. 이 기기에는 저장되고 있습니다.'],
};
function setSync(st) {
  CLOUD.status = st;
  const el = document.getElementById('sync');
  if (el) { el.textContent = SYNC_TEXT[st][0]; el.className = 'sync s-' + st; el.title = SYNC_TEXT[st][1]; }
  markDirty();
}
function syncNote() { return SYNC_TEXT[CLOUD.status][1]; }

async function initCloud() {
  setSync('local');
  if (!window.claude || typeof window.claude.use !== 'function') return;
  let db, user;
  try { [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); } catch (e) { return; }
  if (!db || !user) return;
  const uid = await user.id();
  if (!uid) return;
  try { CLOUD.ref = db.doc('data/users/' + uid + '/estate'); } catch (e) { return; }
  setSync('loading');
  const slow = setTimeout(() => { if (CLOUD.status === 'loading') setSync('offline'); }, 10000);
  CLOUD.ref.onSnapshot(snap => {
    if (!snap.metadata.fromCache) clearTimeout(slow);
    applyCloud(snap);
  }, () => { clearTimeout(slow); setSync('error'); });
}

// 계정에 저장된 영지를 받았을 때
function applyCloud(snap) {
  if (!snap.metadata.fromCache && CLOUD.status !== 'error') setSync('synced');
  if (!snap.exists) {
    if (G && !snap.metadata.fromCache) cloudSaveSoon(0); // 처음 연결: 이 기기의 영지를 올립니다
    return;
  }
  const d = snap.data();
  if (!d || typeof d.save !== 'string') return;
  const rev = d.rev || 0;
  CLOUD.seenRev = Math.max(CLOUD.seenRev, rev);
  if (d.device === CLOUD.device && rev <= CLOUD.lastWritten) return; // 내가 쓴 것이 돌아온 것
  const localRev = G ? (G.rev || 0) : -1;
  if (G && localRev > rev) { cloudSaveSoon(0); return; } // 이 기기 쪽이 더 최근
  if (G && localRev === rev && d.device === CLOUD.device) return;
  let g;
  try { g = JSON.parse(d.save); } catch (e) { return; }
  if (!g || g.v !== SAVE_VERSION) return;
  const fromOther = !!G;
  G = g;
  migrate(); initMods();   // 옛 판으로 저장한 기기에서 왔을 수 있습니다
  saveGame();
  if (UI.modal === 'start') closeModal();
  UI.last = {};
  catchUp();
  markDirty();
  renderAll();
  if (fromOther) toast('☁ 다른 기기에서 내린 명령을 불러왔습니다.');
}

// 명령이 몰릴 때는 잠시 모았다가 한 번에 저장합니다
function cloudSaveSoon(delay = 1200) {
  if (!CLOUD.ref || !G || CLOUD.readOnly) return;
  clearTimeout(CLOUD.timer);
  CLOUD.timer = setTimeout(cloudWrite, delay);
}
function cloudWrite() {
  if (!CLOUD.ref || !G) return;
  const body = { save: JSON.stringify(G), rev: G.rev || 0, savedAt: G.savedAt || 0, device: CLOUD.device, estate: G.estate };
  CLOUD.lastWritten = body.rev;
  CLOUD.writing = CLOUD.writing.then(() => CLOUD.ref.set(body)).then(() => {
    if (CLOUD.status !== 'synced') setSync('synced');
  }).catch(e => {
    if (e && e.code === 'invalid_argument') { CLOUD.readOnly = true; setSync('local'); }
    else setSync('error');
  });
}
function cloudClear() {
  if (!CLOUD.ref) return;
  CLOUD.lastWritten = 0; CLOUD.seenRev = 0;
  CLOUD.writing = CLOUD.writing.then(() => CLOUD.ref.delete()).catch(() => {});
}
// 다른 기기에 남긴 명령이 있는지, 창을 다시 볼 때 확인합니다
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !CLOUD.ref) return;
  CLOUD.ref.get().then(applyCloud).catch(() => {});
});
