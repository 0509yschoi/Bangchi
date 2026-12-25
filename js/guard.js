(globalThis.PV = globalThis.PV || {}).guard = '0f1f3ce7';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 안전망: 오류를 적어 두고, 게임이 켜지지 않거나 멈추면 안내 화면을 띄운다.
   다른 파일보다 먼저 불러오고 게임 코드를 쓰지 않는다. 뒤의 파일이 깨져도 혼자 돌아야 하기 때문이다.
   세이브 칸 이름은 js/data.js의 D.SAVE_KEY, js/state.js의 백업 칸과 같아야 한다 */
(function (G) {
  'use strict';
  const SAVE = 'bangchi_save_v1', BAK = SAVE + '_bak', BAD = SAVE + '_bad', LOG = 'bangchi_err', CRASH = 'bangchi_crash';
  const MAX = 8;                 // 적어 두는 오류 수
  const WAIT = 3000;             // 오류가 난 뒤 이만큼 한 번도 못 돌면 멈춘 것으로 본다
  const AGAIN = 180000;          // 이 안에 또 멈추면 백업으로 되돌리는 버튼을 보여 준다
  const now = () => performance.now();
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const del = (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } };
  const ver = () => (G.D && G.D.VERSION) || 0;

  // errT: 마지막 오류 시각, beatT: 게임이 한 박자를 끝까지 돈 마지막 시각 (js/main.js가 적는다). 둘 다 performance.now()
  // held: 다른 창에 넘기고 멈춘 창인지 (js/main.js가 적는다). 이 창은 박자를 일부러 세워 두고 저장도 하지 않는다
  const gd = G.guard = { fatal: false, held: false, errT: 0, beatT: 0, n: 0 };

  // ------------------------------------------------------------ 오류 기록
  let log = null, wroteT = 0, unsaved = false;
  function load() {
    if (log) return log;
    try { log = JSON.parse(get(LOG)); } catch (e) { log = null; }
    if (!Array.isArray(log)) log = [];
    return log;
  }
  function flush() { unsaved = false; wroteT = now(); put(LOG, JSON.stringify(load().slice(0, MAX))); }
  /** 주소에서 사이트 앞부분과 ?v= 표시를 떼어 짧게 */
  function short(u) {
    let s = String(u || '');
    try { s = s.split(location.origin).join(''); } catch (e) { /* ignore */ }
    return s.replace(/\?v=[0-9a-f]+/g, '');
  }
  /** 오류가 났을 때 게임이 어디에 있었는지 */
  function where() {
    try {
      const S = G.S, B = G.B, UI = G.UI, p = [];
      if (S) p.push('스테이지 ' + S.stage);
      if (B && B.mode) p.push(B.mode);
      if (UI) {
        // 탭은 아래 메뉴에 보이는 이름으로 (데이터가 아직 없으면 안쪽 이름)
        const nav = UI.tab && G.D && G.D.NAV ? G.D.NAV.find((n) => n.key === UI.tab) : null;
        if (UI.tab) p.push((nav ? nav.name : UI.tab) + ' 탭');
        if (UI.modalKey) p.push('창 ' + UI.modalKey);
        if (UI.sleeping) p.push('절전');
      }
      return p.join(', ');
    } catch (e) { return ''; }
  }
  function record(msg, at, stack) {
    const L = load(), top = L[0];
    msg = String(msg || '알 수 없는 오류').slice(0, 240); at = String(at || '').slice(0, 120);
    gd.n++; gd.errT = now();
    if (top && top.m === msg && top.a === at && top.v === ver()) { top.n = (top.n || 1) + 1; top.t = Date.now(); }
    else {
      L.unshift({ t: Date.now(), v: ver(), m: msg, a: at, s: String(stack || '').slice(0, 500), c: where(), n: 1 });
      if (L.length > MAX) L.length = MAX;
      wroteT = 0;
    }
    // 박자마다 나는 오류로 저장 공간을 두드리지 않게, 새 오류는 바로 적고 같은 오류는 2초에 한 번만 적는다
    if (now() - wroteT > 2000) flush(); else unsaved = true;
    probe();
  }
  gd.list = () => load().slice();
  gd.clear = () => { log = []; flush(); };

  /** 이 게임의 파일 주소인지 (브라우저 확장이나 바깥 서비스가 끼워 넣은 파일의 실패로 멈추면 안 된다) */
  const ours = (u, dir) => { try { return String(u).indexOf(new URL(dir, document.baseURI).href) === 0; } catch (e) { return false; } };
  const SKIP_MSG = /^ResizeObserver loop/;
  const SKIP_SRC = /^(chrome|moz|safari|safari-web)-extension:|^webkit-masked-url:/;
  window.addEventListener('error', (e) => {
    try {
      const t = e.target;
      if (t && t !== window && t.tagName) {          // 게임 스크립트를 받지 못하면 켜질 수 없다
        if (t.tagName === 'SCRIPT' && ours(t.src, 'js/')) {
          const name = short(t.src);
          record('파일을 받지 못했어요', name, '');
          fatal(name, true);
        }
        return;
      }
      const msg = String(e.message || (e.error && e.error.message) || '');
      if (SKIP_MSG.test(msg) || SKIP_SRC.test(String(e.filename || ''))) return;
      record(msg, e.filename ? short(e.filename) + ':' + e.lineno + ':' + e.colno : '', e.error && e.error.stack ? short(e.error.stack) : '');
    } catch (x) { /* 안전망이 오류를 내면 안 된다 */ }
  }, true);
  window.addEventListener('unhandledrejection', (e) => {
    try {
      const r = e.reason, name = r && r.name;
      if (name === 'AbortError' || name === 'NotAllowedError') return;      // 소리 재생이나 화면 켜 두기를 브라우저가 막았을 때. 게임에는 지장이 없다
      record('기다리던 일이 실패했어요: ' + String((r && r.message) || r), '', r && r.stack ? short(r.stack) : '');
    } catch (x) { /* ignore */ }
  });
  window.addEventListener('pagehide', () => { if (unsaved) flush(); });

  // ------------------------------------------------------------ 멈췄는지 살피기
  // 오류가 난 뒤로 게임이 한 박자도 끝까지 못 돌았으면 멈춘 것이다. 버튼 하나가 실패한 정도면 다음 박자가 돌아서 넘어간다.
  // 화면이 가려져 있으면 브라우저가 박자를 주지 않으므로, 박자를 받을 수 있는데도 게임이 못 돈 때에만 멈췄다고 본다
  let probing = false;
  function probe() {
    if (probing || gd.fatal) return;
    probing = true;
    const e0 = gd.errT;
    let alive = false;
    try { requestAnimationFrame(() => { alive = true; }); } catch (e) { /* ignore */ }
    setTimeout(() => {
      probing = false;
      if (gd.fatal) return;
      if (!alive || document.hidden) return;        // 돌아오면 다시 살핀다
      if (gd.held) return;                          // 멈춘 창은 박자가 서 있는 게 맞다. 덮어 버리면 '여기서 하기'가 가려진다
      // 아직 파일을 받는 중이라 한 번도 못 돈 것이면 기다린다 (느린 인터넷에서 켜지기도 전에 멈췄다고 하지 않게)
      if (!gd.beatT && document.readyState !== 'complete') { window.addEventListener('load', again, { once: true }); return; }
      if (gd.beatT < e0) fatal();
      else if (gd.errT > gd.beatT) probe();
    }, WAIT);
  }
  function again() { if (gd.errT > gd.beatT) probe(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });

  // ------------------------------------------------------------ 안내 화면
  function el(tag, css, text) {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }
  function ago(t) {
    const m = Math.max(1, Math.round((Date.now() - t) / 60000));
    return m < 60 ? m + '분 전' : m < 1440 ? Math.floor(m / 60) + '시간 전' : Math.floor(m / 1440) + '일 전';
  }
  /** nofile: 게임 파일을 받지 못해서 켜지 못한 경우. 세이브와는 상관이 없으므로 새로 고침만 권한다 */
  function show(again, why, nofile) {
    const top = load()[0], raw = get(SAVE);
    const FONT = 'Pretendard,system-ui,-apple-system,sans-serif';
    const BTN = 'display:block;flex:none;width:100%;max-width:260px;min-height:46px;margin:0;padding:6px 14px;border:2px solid #000;border-radius:0;font:800 15px ' + FONT + ';cursor:pointer;';
    const SUB = 'margin:0;color:#cdbfa8';
    // 바깥은 화면을 덮고, 안쪽은 가운데에 둔다. 화면이 낮아 다 못 담으면 위에서부터 보이고 스크롤된다
    const root = el('div', 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:1000;display:flex;overflow:auto;background:#120e0b;color:#f3e9d6;font:600 14px/1.6 ' + FONT + ';text-align:center;word-break:keep-all');
    const box = el('div', 'display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;margin:auto;padding:24px;box-sizing:border-box');
    root.id = 'guard';
    root.appendChild(box);
    box.appendChild(el('b', 'font-size:18px;color:#ffe9b5', nofile ? '게임을 불러오지 못했어요' : '문제가 생겨서 멈췄어요'));
    box.appendChild(el('p', SUB + ';margin-bottom:8px', nofile ? '인터넷을 확인하고 새로 고쳐 주세요.' : raw ? '진행은 저장돼 있어요. 새로 고쳐 주세요.' : '새로 고쳐 주세요.'));

    const reload = el('button', BTN + 'background:#e6b54a;color:#2a1b06', '새로 고침');
    reload.id = 'guard-reload';
    reload.onclick = () => location.reload();
    box.appendChild(reload);
    // 같은 창에서 새로 고치면 브라우저에 남은 옛 파일을 다시 쓰기도 한다. 창을 닫았다 열면 풀린다
    if (nofile) box.appendChild(el('p', SUB + ';font-size:13px', '그래도 안 되면 게임을 닫았다가 다시 열어 주세요.'));

    if (raw && !nofile) {
      const copy = el('button', BTN + 'background:#3a2d22;color:#f3e9d6', '세이브 코드 복사');
      const ta = el('textarea', 'display:none;flex:none;width:100%;max-width:260px;height:72px;box-sizing:border-box;padding:6px;border:2px solid #000;border-radius:0;resize:none;background:#0b090d;color:#cdbfa8;font:10px/1.4 monospace');
      copy.id = 'guard-copy'; ta.id = 'guard-code'; ta.readOnly = true;
      copy.onclick = () => {
        let code = '';
        try { code = btoa(unescape(encodeURIComponent(raw))); } catch (e) { /* ignore */ }
        const manual = () => { ta.style.display = 'block'; ta.value = code; ta.focus(); ta.select(); copy.textContent = '아래 코드를 복사해 주세요'; };
        try { navigator.clipboard.writeText(code).then(() => { copy.textContent = '복사했어요'; }, manual); } catch (e) { manual(); }
      };
      box.appendChild(copy);
      box.appendChild(ta);
    }

    // 새로 고쳐도 또 멈추면: 기다렸다 다시 열어 보라고 알리고, 자동 백업이 있으면 그리로 돌아가는 길을 연다 (지금 세이브는 따로 둔다)
    if (again && !nofile) {
      box.appendChild(el('p', SUB + ';margin-top:10px;font-size:13px', '계속 멈추면 조금 뒤에 다시 열어 주세요.'));
      let bt = 0;
      const bak = get(BAK);
      try { const b = JSON.parse(bak); bt = b && b.up ? (b.lastSeen || 1) : 0; } catch (e) { bt = 0; }
      if (bt && bak !== raw) {
        const back = el('button', BTN + 'background:#3a2d22;color:#f3e9d6', ago(bt) + ' 백업으로 되돌리기');
        back.id = 'guard-back';
        back.onclick = () => {
          if (raw) put(BAD, JSON.stringify({ t: Date.now(), raw: raw }));
          if (!put(SAVE, bak)) return;
          del(SAVE + '_new');      // 새 판이 마지막에 쓴 진행(js/state.js)이 되돌린 백업을 다시 이기지 않게
          del(CRASH);
          location.reload();
        };
        box.appendChild(back);
      }
    }

    const info = el('p', 'margin:14px 0 0;max-width:320px;color:#8d7f6b;font:11px/1.5 monospace;white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal',
      (top && Date.now() - top.t < 60000 ? top.m + (top.a ? '\n' + top.a : '') : why || '') + '\n버전 ' + ver());
    info.id = 'guard-info';
    box.appendChild(info);
    (document.body || document.documentElement).appendChild(root);
  }
  // ------------------------------------------------------------ 판이 섞였는지
  // 아래 스크립트는 첫 줄에서 PV에 자기 표시를 적는다 (tools/bump_version.py가 내용에서 뽑아 쓴다). index.html이 부르는 주소의 ?v= 도 같은 표시다.
  // 옛 서비스 워커(v145까지)는 받지 못한 파일을 표시만 다른 옛 파일로 채우기도 해서, 그러면 둘이 다르다 (옛 파일에는 표시가 아예 없다)
  const PV_NAMES = ['guard', 'util', 'data', 'state', 'battle', 'render', 'audio', 'ui', 'ads', 'miracle', 'moment', 'road', 'main'];
  /** 부른 주소의 표시와 받은 파일의 표시가 다른 스크립트 이름들 (섞이지 않았으면 빈 배열) */
  gd.mixed = () => {
    try {
      const pv = globalThis.PV || {}, out = [];
      Array.prototype.forEach.call(document.scripts, (s) => {
        const m = /\/js\/([a-z0-9_-]+)\.js\?v=([0-9a-f]+)/.exec(s.src || '');
        if (m && PV_NAMES.indexOf(m[1]) >= 0 && pv[m[1]] !== m[2]) out.push(m[1]);
      });
      return out;
    } catch (e) { return []; }
  };
  /** 파일을 제대로 받지 못해 켤 수 없을 때 (판이 섞였을 때, js/main.js). 세이브와는 상관이 없으므로 새로 고침만 권한다 */
  gd.nofile = (why) => fatal(why, true);
  function fatal(why, nofile) {
    if (gd.fatal) return;
    // 판이 섞여서 멈춘 것이면 파일을 받지 못한 것으로 다룬다 (멈춘 횟수를 세지 않고, 백업으로 되돌리는 버튼도 내지 않는다)
    if (!nofile) { const mx = gd.mixed(); if (mx.length) { nofile = true; why = mx.map((k) => 'js/' + k + '.js').join(' '); } }
    gd.fatal = true;              // 이때부터 게임은 박자를 멈추고 저장도 하지 않는다 (js/main.js, js/state.js)
    if (unsaved) flush();
    try { if (G.Audio && G.Audio.pause) G.Audio.pause(); } catch (e) { /* ignore */ }
    let again = false;
    if (!nofile) {
      try { const c = JSON.parse(get(CRASH)); again = !!c && Date.now() - c.t < AGAIN; } catch (e) { again = false; }
      put(CRASH, JSON.stringify({ t: Date.now() }));
    }
    try { show(again, why, nofile); } catch (e) { /* ignore */ }
  }
  /** 게임 쪽에서 스스로 멈췄다고 알릴 때 (타이틀에서 시작하지 못했을 때) */
  gd.fail = (why) => fatal(why, false);

  // 스타일 파일은 이 파일보다 먼저 받기 때문에 받지 못한 것을 위의 오류 듣기로는 알 수 없다. 여기서 한 번 보고 적어만 둔다.
  // (브라우저마다 알려 주는 방식이 달라 확실하지 않으므로 이것만으로 게임을 멈추지는 않는다)
  try {
    Array.prototype.forEach.call(document.querySelectorAll('link[rel="stylesheet"]'), (l) => {
      if (!ours(l.href, 'css/')) return;
      let n = 0;
      try { n = l.sheet ? l.sheet.cssRules.length : 0; } catch (e) { n = 0; }
      if (!n) record('스타일 파일을 받지 못했어요', short(l.href), '');
    });
  } catch (e) { /* ignore */ }
})(globalThis.G = globalThis.G || {});
