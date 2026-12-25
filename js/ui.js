(globalThis.PV = globalThis.PV || {}).ui = '048b1dcc';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* DOM UI — 상단 바, 전투 HUD, 하단 탭 패널, 팝업 */
(function (G) {
  'use strict';
  const D = G.D, U = G.U, B = G.B, A = G.A;
  const UI = (G.UI = { tab: 'grow', sub: { grow: 'up', gear: 'weapon', summon: 'sum', ally: 'ally' }, dirty: true, modalKey: null });
  const $ = (id) => document.getElementById(id);
  const S = () => G.S;
  const sfx = (n) => G.Audio.play(n);

  // ------------------------------------------------------------ 스프라이트 HTML
  // 스프라이트 그림을 캔버스(render.js)와 같은 주소로 받는다: index.html이 알려 준 표시를 붙여 style.css의 주소를 덮어쓴다
  { const v = (globalThis.ASSET_V || {}).atlas;
    if (v) { const st = document.createElement('style'); st.textContent = '.spr{background-image:url("assets/atlas.png?v=' + v + '")}'; document.head.appendChild(st); } }
  function sprStyle(f, sc) {
    const AT = globalThis.ATLAS;
    return 'width:' + (f[2] * sc) + 'px;height:' + (f[3] * sc) + 'px;background-position:-' + (f[0] * sc) + 'px -' + (f[1] * sc) + 'px;background-size:' + (AT.w * sc) + 'px ' + (AT.h * sc) + 'px';
  }
  function spr(name, sc) {
    const f = globalThis.ATLAS.f[name];
    return f ? '<i class="spr" style="' + sprStyle(f, sc) + '"></i>' : '';
  }
  /** 정사각 박스 안에 맞춘 아이콘 — 픽셀이 고르게 보이도록 배율은 정수로만 쓴다 (1배보다 작아질 때만 0.5배).
   *  force: 배율을 직접 지정 (무기처럼 비스듬히 놓여 박스를 조금 넘쳐도 되는 그림) */
  /** 광고 제거 아이콘: 'ADS' 글자에 빨간 사선 (직접 그린 16x16 픽셀) */
  const NOADS_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#1a1208" d="M1 4h10v1h-10zM14 4h1v1h-1zM1 5h1v1h-1zM14 5h1v1h-1zM1 6h1v1h-1zM14 6h1v1h-1zM1 7h1v1h-1zM14 7h1v1h-1zM1 8h1v1h-1zM14 8h1v1h-1zM1 9h1v1h-1zM14 9h1v1h-1zM1 10h1v1h-1zM14 10h1v1h-1zM1 11h1v1h-1zM14 11h1v1h-1zM1 12h2v1h-2zM6 12h9v1h-9z"/><path fill="#f3e6c4" d="M2 5h8v1h-8zM13 5h1v1h-1zM2 6h2v1h-2zM5 6h2v1h-2zM2 7h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM12 7h2v1h-2zM2 8h1v1h-1zM6 8h1v1h-1zM10 8h1v1h-1zM2 9h1v1h-1zM4 9h1v1h-1zM10 9h3v1h-3zM2 10h1v1h-1zM4 10h1v1h-1zM9 10h2v1h-2zM2 11h2v1h-2zM7 11h7v1h-7z"/><path fill="#3a2a14" d="M4 6h1v1h-1zM7 6h2v1h-2zM12 6h2v1h-2zM3 7h1v1h-1zM5 7h1v1h-1zM7 7h1v1h-1zM11 7h1v1h-1zM3 8h3v1h-3zM11 8h3v1h-3zM3 9h1v1h-1zM5 9h1v1h-1zM9 9h1v1h-1zM13 9h1v1h-1zM3 10h1v1h-1zM8 10h1v1h-1zM11 10h3v1h-3z"/><path fill="#e8443c" d="M14 1h1v1h-1zM13 2h2v1h-2zM12 3h2v1h-2zM11 4h2v1h-2zM10 5h2v1h-2zM9 6h2v1h-2zM8 7h2v1h-2zM7 8h2v1h-2zM6 9h2v1h-2zM5 10h2v1h-2zM4 11h2v1h-2zM3 12h2v1h-2zM2 13h2v1h-2zM1 14h2v1h-2z"/><path fill="#7a1616" d="M13 4h1v1h-1zM12 5h1v1h-1zM11 6h1v1h-1zM10 7h1v1h-1zM9 8h1v1h-1zM8 9h1v1h-1zM7 10h1v1h-1zM6 11h1v1h-1zM5 12h1v1h-1z"/></svg>';
  function ibox(name, box, force) {
    if (name === 'ic_noads') return '<span class="ibox" style="width:' + box + 'px;height:' + box + 'px">' + NOADS_SVG.replace('<svg ', '<svg width="' + Math.round(box * 0.9) + '" height="' + Math.round(box * 0.9) + '" ') + '</span>';
    if (name === 'ic_gem') name = 'ic_gem_s';      // 다이아는 어디서나 위쪽 재화 표시와 같은 그림
    const f = globalThis.ATLAS.f[name];
    if (!f) return '<span class="ibox" style="width:' + box + 'px;height:' + box + 'px"></span>';
    const wpn = name.indexOf('weapon_') === 0;
    const chr = !wpn && f[2] >= 18 && f[2] <= 24 && f[3] === 30;      // 캐릭터: 아래 정렬 + 머리 위 여백 잘라내기
    let sc;
    if (wpn) sc = box * 1.5 / ((f[2] + f[3]) / 1.414);   // 45도로 눕혔을 때의 폭 기준
    else if (chr) sc = box / 20;
    else sc = box / Math.max(f[2], f[3]);
    const q = force || (sc >= 1 ? Math.floor(sc + 0.001) : (sc >= 0.75 ? 1 : 0.5));
    return '<span class="ibox' + (wpn ? ' rot' : '') + (chr ? ' chr' : '') + '" style="width:' + box + 'px;height:' + box + 'px"><i class="spr" style="' + sprStyle(f, q) + '"></i></span>';
  }
  /** 캐릭터 얼굴(머리~어깨)만 2배로 잘라 보여 준다 */
  function face(key, box) {
    const f = globalThis.ATLAS.f[key + '_idle_f0'];
    if (!f) return ibox('', box);
    return '<span class="ibox face" style="width:' + box + 'px;height:' + box + 'px"><i class="spr" style="' + sprStyle(f, 2) + ';margin-top:-16px"></i></span>';
  }
  UI.spr = spr; UI.ibox = ibox;

  const gname = (g) => D.GRADES[g].name;
  const gtag = (g) => '<span class="gtag g' + g + '">' + gname(g) + '</span>';
  // 글자 옆에 놓이는 재화 아이콘은 작은 전용 그림을 1배로 쓴다 (강화석과 증표는 작은 그림 하나를 어디서나 쓴다)
  const SMALL = { ic_gold: 'ic_coin_s', ic_gem: 'ic_gem_s', ic_stone: 'ic_stone', ic_token: 'ic_token' };
  const sico = (icon) => spr(SMALL[icon] || icon, 1);
  /** 문장 안에 끼워 넣는 증표 그림 (글자와 같은 줄에 놓인다) */
  const tki = () => '<span class="tki">' + spr('ic_token', 1) + '</span>';
  const cost = (icon, n) => '<span class="cost">' + sico(icon) + '<b>' + U.fmt(n) + '</b></span>';
  const need = (cur, n) => ' data-need="' + cur + ':' + n + '"';
  const cant = (cur, n) => (S()[cur] < n ? ' cant' : '');
  function prog(cur, needN, label) {
    const p = U.clamp(cur / needN, 0, 1) * 100;
    return '<div class="prog' + (cur >= needN ? ' full' : '') + '"><div class="pbar"><i style="width:' + p + '%"></i></div><span>' + (label || cur + '/' + needN) + '</span></div>';
  }
  function lockText(n) { return '스테이지 ' + D.stageLabel(n) + ' 클리어 시 열림'; }
  /** 작은 잠김 표시: 빨간 마름모 자물쇠와 여는 조건 */
  const lockTag = (n) => '<span class="ltag"><i class="lk"></i>' + D.stageLabel(n) + ' 클리어 시 열림</span>';
  /** 잠긴 화면 미리보기: 위에 자물쇠와 조건, 아래에 흐린 내용 */
  const lockBox = (inner, n) => '<div class="lockbox"><div class="lockhead"><span class="lk"></span><b>' + D.stageLabel(n) + ' 클리어 시 열림</b></div><div class="lbin">' + inner + '</div></div>';
  /** 자정까지 남은 시간 (N시간, 1시간 아래면 N분) */
  function untilMid() { const now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), sec = (mid - now) / 1000; return sec >= 3600 ? Math.floor(sec / 3600) + '시간' : Math.max(1, Math.floor(sec / 60)) + '분'; }
  /** 주간 기록이 초기화되는 월요일까지 */
  function untilWeek() { const d = (8 - new Date().getDay()) % 7 || 7; return d === 1 ? untilMid() : d + '일'; }
  /** 던전 입장 횟수 글 (카드와 창이 같은 말을 쓰게) */
  const keyText = (n) => (n > 0 ? '입장 ' + n + '회' : untilMid() + ' 뒤 충전');
  const keyTag = (n) => '<span class="keys' + (n > 0 ? '' : ' none') + '">' + keyText(n) + '</span>';
  const lockMark = (n, sc) => spr('ic_lock', sc || 1) + '<span>' + D.stageLabel(n) + '</span>';
  const ARR = '<s>▶</s>';
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  /** 공지, 우편 본문: 받침 ㄹ 뒤의 '수'(볼 수, 받을 수)를 줄이 안 바뀌는 빈칸(\u00a0)으로 붙인다. 줄 고르기(pretty)가 '수'만 다음 줄 머리로 보내지 않게 */
  const keepSu = (t) => t.replace(/([가-힣]) 수(?=[ .,!?]|[가는도] |밖에|$)/g, (m, c) => ((c.charCodeAt(0) - 0xac00) % 28 === 8 ? c + '\u00a0수' : m));

  // ------------------------------------------------------------ 토스트 / 배너
  UI.toast = function (text, cls) {
    const root = $('toast-root');
    while (root.children.length >= 3) root.removeChild(root.firstChild);
    const el = document.createElement('div');
    el.className = 'toast ' + (cls || '');
    el.innerHTML = text;
    root.appendChild(el);
    setTimeout(() => el.remove(), 1850);
  };
  /** 알림 띠와 보스 등장 카드의 자리. 화면 40% 높이가 기본인데 낮은 화면에서는 스테이지 칸에 걸리므로,
   *  스테이지 칸 아래와 스킬 칸 위 사이에 놓고 모자라면 통째로 줄인다. 많이 줄여야 하면 경고 띠를 빼고 이름 카드만 남긴다 */
  function placeBanner() {
    const bn = $('banner'), field = $('field'), sb = $('stagebox'), el = bn.firstElementChild;
    if (!el) return;
    el.classList.remove('tight'); bn.style.transform = '';
    const fr = field.getBoundingClientRect();
    if (fr.height < 80 || !bn.offsetHeight) { bn.style.top = ''; return; }
    const slot = $('skillslots').firstElementChild || $('btn-auto');
    const lo = sb.offsetTop + sb.offsetHeight + 6;
    const hi = (slot && slot.offsetHeight ? slot.getBoundingClientRect().top - fr.top : fr.height) - 6;
    const fit = () => {
      const h = bn.offsetHeight;
      let top = Math.max(fr.height * 0.4, lo), k = 1;
      if (top + h > hi) top = Math.max(lo, hi - h);
      if (top + h > hi) k = (hi - top) / h;
      return { top, k };
    };
    let p = fit();
    if (p.k < 0.8) { el.classList.add('tight'); p = fit(); }
    bn.style.top = Math.round(p.top) + 'px';
    bn.style.transform = p.k < 1 ? 'scale(' + Math.max(0.6, p.k).toFixed(3) + ')' : '';
  }
  UI.placeBanner = placeBanner;
  const hideBubbles = () => ['bubble-hero', 'bubble-boss'].forEach((id) => { const b = $(id); if (b) b.classList.remove('on'); });
  UI.banner = function (text, cls, small) {
    UI.bannerT = performance.now();
    hideBubbles();
    $('banner').innerHTML = '<div class="bn ' + (cls || '') + '">' + text + (small ? '<small>' + small + '</small>' : '') + '</div>';
    placeBanner();
  };
  /** 큰 소식: 전투 화면이 보이면 배너, 장비 탭처럼 가려져 있으면 알림으로 */
  function bigNote(title, small) {
    if ($('game').classList.contains('sheetup') || UI.modalKey) UI.toast(title + ': ' + small, 'good');
    else UI.banner(title, 'gold', small);
  }
  function fail(msg) { sfx('error'); UI.toast(msg, 'bad'); }
  /** 같은 유물 조각은 한 칸으로 합친다 */
  function mergeRelics(list) { const m = {}; (list || []).forEach((q) => { m[q.k] = (m[q.k] || 0) + q.n; }); return Object.keys(m).map((k) => ({ k, n: m[k] })); }
  /** 던전에 못 들어가는 까닭: 보스전이나 다른 던전이 끝나야 한다 */
  const busyMsg = (verb) => (B.mode === 'boss' ? '보스전이 끝나면 ' + verb + '할 수 있어요' : B.mode === 'dungeon' || B.hold ? '던전이 끝나면 ' + verb + '할 수 있어요' : '잠시 뒤에 다시 눌러 주세요');
  /** 아직 받을 수 없는 보상: 회색 버튼으로 이미 보이므로 알림 없이 소리만 */
  function nope() { sfx('error'); }

  // ------------------------------------------------------------ 모달
  /** 창 제목 왼쪽에 얼굴을 내미는 대원 */
  function peek(key) {
    const k = D.MODAL_PEEK[key];
    return k && G.S.allies.lv[k] > 0 ? '<span class="mpeek">' + spr(k + '_idle_f0', 3) + '</span>' : '';
  }
  UI.modal = function (o) {
    if (UI.modalKey === 'held') return;      // 다른 창에서 하는 중이면 이 창은 그 안내만 둔다
    const root = $('modal-root');
    UI.modalKey = o.key || 'm';
    UI.modalRender = o.render || null;
    UI.modalOnClose = o.onClose || null;
    root.innerHTML = '<div class="backdrop" data-act="backdrop"><div class="modal ' + (o.cls || '') + '">' +
      '<div class="mhead">' + peek(o.key) + o.title + (o.noClose ? '' : '<button class="mclose" data-act="close" aria-label="닫기">×</button>') + '</div>' +
      '<div class="mbody" id="mbody">' + (o.body || '') + '</div>' +
      (o.foot ? '<div class="mfoot" id="mfoot">' + o.foot + '</div>' : '') + '</div></div>';
    if (!o.silent) sfx('open');
  };
  UI.closeModal = function (silent) {
    if (!UI.modalKey || UI.modalKey === 'held') return;
    const cb = UI.modalOnClose;
    $('modal-root').innerHTML = '';
    UI.modalKey = null; UI.modalRender = null; UI.modalOnClose = null;
    if (!silent) sfx('close');
    if (cb) cb();
  };
  function refreshModal() { if (UI.modalRender) UI.modalRender(); }
  /** 다른 창(탭, 설치한 앱)에서 이어서 하는 중이라 이 창은 멈췄다. 누르면 저장 공간의 진행으로 새로 연다 (main.js) */
  UI.showHeld = function () {
    // 게임 화면 위 보상 카드(z 65)가 멈춤 창(z 60)을 가리지 않게 지운다. 멈춘 창은 더 저장하지 않으므로 잃는 것이 없다
    document.querySelectorAll('.claimpop').forEach((el) => el.remove());
    suppressClick = performance.now() + 400;      // 두드리던 손가락이 막 뜬 '여기서 하기'를 바로 누르지 않게
    UI.modal({ key: 'held', title: '다른 창에서 하는 중', noClose: true, silent: true,
      body: '<p class="mtext" style="padding:8px 0">' + (G.otherOld() ? '옛 버전 창에서 이어서 하고 있어요.<br>그 창을 닫고 여기서 하기를 눌러 주세요.' : '다른 창에서 이어서 하고 있어요.<br>이 창은 멈춰 둘게요.') + '</p>',
      foot: '<button class="btn gold" data-act="here">여기서 하기</button>' });
  };

  // ============================================================ 패널: 성장
  function upValText(k, L) {
    const d = D.UP[k], v = G.upValue(k, L);
    if (d.pct) return (d.raw ? '+' : '') + U.pct(v);
    if (k === 'regen') return U.fmt1(v) + '/초';
    return U.fmt(v);
  }
  const MULTS = [1, 10, 100, 'max'];
  /** 자동 기능 스위치 줄 (열리기 전에는 언제 열리는지 보여 준다) */
  function autoRow(k, label, desc) {
    const s = S(), u = D.AUTO_UNLOCK[k], open = G.unlocked(u), on = s.auto[k] && open;
    return '<div class="autorow' + (on ? ' on' : '') + '"><div class="rinfo"><div class="rname">' + label + '</div><div class="rsub">' + (open ? desc : lockTag(u)) + '</div></div>' +
      (open ? '<button class="switch' + (on ? ' on' : '') + '" data-act="autoOpt" data-arg="' + k + '"></button>' : '') + '</div>';
  }
  // ============================================================ 여신님의 별자리
  /** 도트 별 (7x7). 테두리를 먼저 깔고 색을 얹는다 */
  const STAR_PX = ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '##...##'];
  function starIco(color, size, dim) {
    let r = '';
    STAR_PX.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === '#') r += '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="1" height="1"/>'; });
    return '<svg class="pstar' + (dim ? ' dim' : '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 9 9" shape-rendering="crispEdges">' +
      '<g fill="#1a120b" transform="translate(0.5 0.5)">' + r + '</g><g fill="#1a120b" transform="translate(-0.5 -0.5)">' + r + '</g><g fill="' + color + '">' + r + '</g><rect x="4" y="3" width="1" height="1" fill="#fff" opacity=".8"/></svg>';
  }
  const dustCost = (n) => '<span class="cost">' + starIco('#bfe3ff', 14) + '<b>' + U.fmt(n) + '</b></span>';
  function starDot() { const st = S().star; return !!st && D.STAR_ORDER.some((k) => (st.lv[k] || 0) < D.STAR.max && st.dust >= D.STAR.cost(st.lv[k] || 0)); }
  function renderStars() {
    const st = G.starS();
    // 별자리판: 별끼리 선으로 잇고, 레벨이 오를수록 크고 밝아진다
    let lines = '', nodes = '';
    D.STAR_ORDER.forEach((k, i) => {
      const a = D.STARS[k], lv = st.lv[k] || 0;
      if (i > 0) { const b = D.STARS[D.STAR_ORDER[i - 1]], on = lv > 0 && (st.lv[D.STAR_ORDER[i - 1]] || 0) > 0;
        lines += '<line x1="' + b.x + '" y1="' + b.y + '" x2="' + a.x + '" y2="' + a.y + '" class="' + (on ? 'on' : '') + '"/>'; }
      const sz = 16 + Math.min(lv, 30) * 0.5;
      nodes += '<span class="snode' + (lv ? ' lit' : '') + '" style="left:' + (6 + a.x * 0.88).toFixed(1) + '%;top:' + (10 + a.y * 0.72).toFixed(1) + '%;--c:' + a.color + '">' + starIco(a.color, Math.round(sz), !lv) + '<i>' + (lv ? 'Lv.' + lv : '') + '</i></span>';
    });
    let h = '<div class="starboard"><svg class="slines" viewBox="0 0 100 100" preserveAspectRatio="none">' + lines + '</svg>' + nodes +
      '<div class="sdust">' + starIco('#bfe3ff', 18) + '<b>' + U.comma(st.dust) + '</b><span>별가루</span></div></div>';
    if (starDot()) h += '<button class="btn green wide" data-act="starAuto">별가루 모두 써서 고르게 올리기</button>';
    { const set = G.starSet(), nx = D.STAR_SET[set], low = Math.min(...D.STAR_ORDER.map((k) => st.lv[k] || 0)), got = D.STAR_SET.slice(0, set).reduce((n, x) => n + x.final, 0);
      h += '<div class="row sset"><div class="rinfo"><div class="rname">별자리 완성<span class="lv">' + set + '단계 / ' + D.STAR_SET.length + '</span></div>' +
        '<div class="rsub">' + (nx ? '모든 별 Lv.' + nx.lv + ' 되면 최종 피해 +' + U.pct(nx.final) : '모두 완성했어요') + '</div>' +
        (nx ? prog(low, nx.lv, 'Lv.' + low + ' / ' + nx.lv) : '') + '</div><div class="sset-v">' + (got ? '+' + U.pct(got) : '') + '</div></div>'; }
    D.STAR_ORDER.forEach((k) => {
      const a = D.STARS[k], lv = st.lv[k] || 0, max = lv >= D.STAR.max, c = D.STAR.cost(lv);
      h += '<div class="row"><div class="slot">' + starIco(a.color, 28, !lv) + '</div>' +
        '<div class="rinfo"><div class="rname">' + a.name + '<span class="lv">Lv.' + lv + '</span></div>' +
        '<div class="rval"><span class="hql">' + a.label + ' </span><b>+' + U.pct(lv * a.per) + '</b>' + (max ? '' : ARR + '<u>+' + U.pct((lv + 1) * a.per) + '</u>') + '</div></div>' +
        (max ? '<button class="btn max">최대</button>' : '<button class="btn green' + (st.dust >= c ? '' : ' cant') + '" data-act="starUp" data-arg="' + k + '" data-hold="1"><small>강화 +1</small>' + dustCost(c) + '</button>') + '</div>';
    });
    return h + charNote('star', '별가루는 ' + D.STAR.from + ' 스테이지부터 모여요. 재소환해도 남아요.');
  }
  /** 한 줄 도구 안에 들어가는 작은 자동 스위치. 잠겨 있으면 빈 문자열 */
  function autoChip(k, label) {
    const s = S(), open = G.unlocked(D.AUTO_UNLOCK[k]), on = s.auto[k] && open;
    return open ? '<button class="autochip' + (on ? ' on' : '') + '" data-act="autoOpt" data-arg="' + k + '"><span>' + label + '</span><i class="switch' + (on ? ' on' : '') + '"></i></button>' : '';
  }
  /** 대원 얼굴과 말풍선. 그 대원이 아직 없으면 빈 문자열 */
  function charLine(key, text, cls) {
    if (!(S().allies.lv[key] > 0)) return '';
    return '<div class="cnote' + (cls ? ' ' + cls : '') + '"><span class="cface">' + spr(key + '_idle_f0', 2) + '</span><p><b>' + D.ALLIES[key].name + '</b>' + keepSu(text) + '</p></div>';
  }
  /** 탭 안내: 맡은 대원이 있으면 그 말투로, 없으면 원래 문장 */
  function charNote(k, plain) {
    const off = S().noteOff || {};
    if (off[k]) return '';
    const c = D.CHAR_NOTE[k], x = '<button class="nclose" data-act="noteHide" data-arg="' + k + '" aria-label="닫기">×</button>';
    const h = (c && charLine(c.who, c.text)) || '<p class="note">' + plain + '</p>';
    return '<div class="tipwrap">' + h + x + '</div>';
  }
  function renderGrow() {
    const s = S(), mult = s.opt.mult || 1;
    let h = '<div class="tabs"><button class="tab' + (UI.sub.grow === 'up' ? ' on' : '') + '" data-act="sub" data-arg="grow:up">능력치</button>' +
      '<button class="tab' + (UI.sub.grow === 'trait' ? ' on' : '') + '" data-act="sub" data-arg="grow:trait">특성<i class="dot' + (s.tp > 0 ? ' on' : '') + '"></i></button>' +
      '<button class="tab' + (UI.sub.grow === 'rank' ? ' on' : '') + '" data-act="sub" data-arg="grow:rank">승급<i class="dot' + (G.rankReady() ? ' on' : '') + '"></i></button>' +
      '<button class="tab' + (UI.sub.grow === 'rb' ? ' on' : '') + '" data-act="sub" data-arg="grow:rb">재소환<i class="dot' + (rebirthReady() ? ' on' : '') + '"></i></button>';
    h += '<button class="tab' + (UI.sub.grow === 'hq' ? ' on' : '') + '" data-act="sub" data-arg="grow:hq">본부' + newTag('hq') + '</button>';
    if (G.starOpen()) h += '<button class="tab' + (UI.sub.grow === 'star' ? ' on' : '') + '" data-act="sub" data-arg="grow:star">별자리<i class="dot' + (starDot() ? ' on' : '') + '"></i></button>';
    h += '</div>';
    if (UI.sub.grow === 'up') {
      // 자동 강화 스위치와 강화 단위를 한 줄에 둔다 (잠겨 있을 때는 아래에 안내 줄)
      h += '<div class="upgrade-tools">' + (autoChip('up', '자동') || '<span class="ltag"><i class="lk"></i>자동 ' + D.stageLabel(D.AUTO_UNLOCK.up) + '</span>') +
        '<div class="chips" role="group" aria-label="강화 단위">';
      MULTS.forEach((m) => { h += '<button class="chip' + (mult === m ? ' on' : '') + '" data-act="mult" data-arg="' + m + '">' + (m === 'max' ? '최대' : '×' + m) + '</button>'; });
      h += '</div></div>';
    }
    if (UI.sub.grow === 'up') {
      D.UP_ORDER.forEach((k) => {
        const d = D.UP[k], L = s.up[k], max = L >= d.max;
        const b = max ? null : G.upBulk(k, mult);
        h += '<div class="row' + (UI.flashKey === k ? ' flash' : '') + '"><div class="slot t-' + d.tone + '">' + ibox(d.icon, 30) + '</div>' +
          '<div class="rinfo"><div class="rname">' + d.name + '<span class="lv">Lv.' + U.comma(L) + '</span></div>' +
          '<div class="rval"><b>' + upValText(k, L) + '</b>' + (max ? '' : ARR + '<u>' + upValText(k, L + b.n) + '</u>') + '</div></div>' +
          (max ? '<button class="btn max">최대</button>'
            : '<button class="btn green' + (b.afford ? '' : ' cant') + '" data-act="up" data-arg="' + k + '" data-hold="1"' + need('gold', b.cost) + '><small>강화 +' + b.n + '</small>' + cost('ic_gold', b.cost) + '</button>') +
          '</div>';
      });
      h += charNote('up', '길게 누르면 계속 강화돼요.');
    } else if (UI.sub.grow === 'hq') {
      h += renderHq();
    } else if (UI.sub.grow === 'star') {
      h += renderStars();
    } else if (UI.sub.grow === 'rb') {
      h += renderRebirth();
    } else if (UI.sub.grow === 'rank') {
      h += renderRank();
    } else {
      const used = s.traits.str + s.traits.vit + s.traits.agi + s.traits.luk;
      // 오른쪽 위 작은 글씨로 남은 포인트, 그 아래 한 줄에 초기화(왼쪽)와 투자 단위(오른쪽)
      const tm = s.opt.tmult || 1;
      h += '<p class="tphead">남은 포인트 <b>' + s.tp + '</b></p>' +
        '<div class="upgrade-tools"><button class="btn gray sm rowbtn' + (used ? '' : ' cant') + '" data-act="traitReset">초기화' + cost('ic_gem', D.TRAIT_RESET_COST) + '</button>' +
        '<div class="chips" role="group" aria-label="투자 단위">' + [1, 10, 100].map((m) => '<button class="chip' + (tm === m ? ' on' : '') + '" data-act="tmult" data-arg="' + m + '">×' + m + '</button>').join('') + '</div></div>';
      D.TRAIT_ORDER.forEach((k) => {
        const d = D.TRAITS[k], n = s.traits[k], max = n >= d.max;
        h += '<div class="row' + (UI.flashKey === k ? ' flash' : '') + '"><div class="slot t-' + d.tone + '">' + ibox(d.icon, 30) + '</div>' +
          '<div class="rinfo"><div class="rname">' + d.name + '<span class="lv">Lv.' + n + '</span></div>' +
          '<div class="rval">' + d.desc + ' <u>+' + U.pct(Math.min(n, d.max) * d.per) + '</u></div><div class="rsub">포인트당 +' + U.pct(d.per) + '</div></div>' +
          (max ? '<button class="btn max sm">최대</button>'
            : '<button class="btn green' + (s.tp > 0 ? '' : ' cant') + '" data-act="trait" data-arg="' + k + ':' + tm + '" data-hold="1">+' + tm + '</button>') +
          '</div>';
      });
    }
    return h;
  }

  // ============================================================ 원정대 본부
  function renderHq() {
    const s = S(), total = G.hqLevel(), full = D.HQ_ORDER.length * D.HQ_MAX;
    let h = '<div class="hqhead"><div class="hqmark">' + ibox('ic_nav_shield', 36) + '</div><div class="hqinfo"><b>원정대 본부 <em>Lv.' + total + '</em></b>' +
      '<span>재소환해도 남아요<small class="hqn">' + total + ' / ' + full + '</small></span><div class="hqbar"><i style="width:' + (total / full * 100).toFixed(1) + '%"></i></div></div></div>';
    if (!G.hqOpen()) {
      // 잠겨 있어도 어떤 시설이 생기는지는 흐리게 보여 준다
      let pv = '';
      D.HQ_ORDER.forEach((k) => { const d = D.HQ[k]; pv += '<div class="row"><div class="slot t-' + d.tone + '">' + ibox(d.icon, 30) + '</div><div class="rinfo"><div class="rname">' + d.name + '</div><div class="rval"><span class="hql">' + d.label + ' </span><b>레벨마다 +' + U.pct(d.per) + '</b></div></div></div>'; });
      return h + lockBox(pv, D.HQ_UNLOCK);
    }
    // 고르게 증축: 골드가 모자라도 숨기지 않고 흐리게만 (자동 강화로 다시 그릴 때 아래 줄이 들썩이지 않게).
    // 다만 첫 재소환 전에는 숨긴다: 그때까지는 같은 골드를 능력치 강화에 쓰는 편이 훨씬 강해지고, 재소환할 때 남은 골드는 알아서 본부에 쓰인다
    const nx = G.hqNext();
    if (nx < Infinity && s.rb.n > 0) h += '<button class="btn green wide' + (s.gold >= nx ? '' : ' cant') + '" data-act="hqAuto"' + need('gold', nx) + '>골드 모두 써서 고르게 증축</button>';
    D.HQ_ORDER.forEach((k) => {
      const d = D.HQ[k], lv = s.hq[k] || 0, max = lv >= D.HQ_MAX, c = D.hqCost(k, lv);
      h += '<div class="row' + (UI.flashKey === k ? ' flash' : '') + '"><div class="slot t-' + d.tone + '">' + ibox(d.icon, 30) + '</div>' +
        '<div class="rinfo"><div class="rname">' + d.name + '<span class="lv">Lv.' + lv + '</span></div>' +
        '<div class="rval"><span class="hql">' + d.label + ' </span><b>+' + U.pct(d.per * lv) + '</b>' + (max ? '' : ARR + '<u>+' + U.pct(d.per * (lv + 1)) + '</u>') + '</div></div>' +
        (max ? '<button class="btn max">최대</button>'
          : '<button class="btn green' + (s.gold >= c ? '' : ' cant') + '" data-act="hqUp" data-arg="' + k + '" data-hold="1"' + need('gold', c) + '><small>증축</small>' + cost('ic_gold', c) + '</button>') +
        '</div>';
    });
    // 모두 최대면 재소환 때 골드를 쓸 곳이 없으니 이 안내는 빼고 머리의 '재소환해도 남아요'만 둔다
    return h + (nx < Infinity ? charNote('rb', '재소환할 때 남은 골드는 본부 증축에 써요.') : '');
  }

  // ============================================================ 요일 이벤트
  /** 잠긴 칸 위에 얹는 자물쇠와 한 줄 안내 */
  const lockOver = (text) => '<div class="lockover"><span class="lk"></span><b>' + text + '</b></div>';
  function openEvent(popup) {
    UI.modal({ key: 'event', title: '오늘의 이벤트', body: eventBody(popup), foot: '<button class="btn gray" data-act="close">확인</button>', render: () => { $('mbody').innerHTML = eventBody(popup); } });
  }
  /** 오늘의 이벤트 창 본문 (켜 둔 채 자정이 지나면 'day'에서 새 날로 다시 그린다) */
  function eventBody(popup) {
    const today = new Date().getDay(), left = untilMid();
    let h = '';
    // 오늘은 크게 펼치고, 나머지 요일은 한 줄씩 흐리게 (요일, 이름, 효과)
    for (let i = 0; i < 7; i++) {
      const d = (today + i) % 7, ev = D.EVENTS[d];
      if (i === 0) {
        h += '<div class="evcard on' + (ev.weekend ? ' wk' : '') + '"><div class="evhead"><b>[' + D.DAY_NAMES[d] + '요일] ' + ev.name + '</b><em>오늘</em><small class="evleft">' + left + ' 남음</small></div>' +
          '<div class="evbody"><div class="evart">' + ibox(ev.icon, ev.isz ? ev.isz + 12 : 40) + '</div><div class="evtext"><p>' + ev.desc + '</p></div></div>' +
          (popup ? charLine(D.EVENT_LINE[d][0], D.EVENT_LINE[d][1]) : '') + '</div>';
        h += '<div class="gridhead evnext"><b>다음 이벤트</b></div>';
      } else {
        h += '<div class="evrow' + (ev.weekend ? ' wk' : '') + '"><b class="evday">' + (i === 1 ? '내일' : D.DAY_NAMES[d]) + '</b><div><b>' + ev.name + '</b><span>' + ev.desc + '</span></div></div>';
      }
    }
    h += '<p class="note">주말에는 추가로 다이아 선물이 있어요!</p>';
    return h;
  }

  // ============================================================ 우편함, 공지
  function rewardText(r) {
    const p = [];
    if (r.gem) p.push(sico('ic_gem') + U.comma(r.gem));
    if (r.stone) p.push(sico('ic_stone') + U.comma(r.stone));
    if (r.gold) p.push(sico('ic_gold') + U.fmt(r.gold));
    if (r.scroll) p.push(sico('ic_sscroll') + U.comma(r.scroll));
    return p.join(' ');
  }
  const NOTICE_SHOW = 10;      // 공지는 최근 것만 먼저 보여 준다
  function openMail(tab) {
    if (tab) UI.mailTab = tab;
    UI.noticeAll = false;
    const render = () => {
      const s = S(), list = s.mail.list;
      let h = '<div class="tabs mtabs"><button class="tab' + (UI.mailTab !== 'notice' ? ' on' : '') + '" data-act="mailTab" data-arg="mail">우편함 ' + list.length + '<i class="dot' + (list.length ? ' on' : '') + '"></i></button>' +
        '<button class="tab' + (UI.mailTab === 'notice' ? ' on' : '') + '" data-act="mailTab" data-arg="notice">공지<i class="dot' + (G.noticeNew() ? ' on' : '') + '"></i></button></div>';
      if (UI.mailTab === 'notice') {
        s.mail.notice = D.NOTICES[0].id; updateDots();
        // 맨 위 공지만 펼쳐 두고, 나머지는 제목만. 누르면 펼친다
        const openId = UI.noticeOpen === undefined ? D.NOTICES[0].id : UI.noticeOpen;
        const rest = UI.noticeAll ? 0 : Math.max(0, D.NOTICES.length - NOTICE_SHOW);
        D.NOTICES.slice(0, D.NOTICES.length - rest).forEach((n) => { const on = n.id === openId; h += '<div class="row notice' + (on ? ' on' : '') + '" data-act="noticeOpen" data-arg="' + n.id + '"><div class="rinfo"><div class="rname">' + esc(n.title) + '</div>' + (on ? '<p class="nbody">' + keepSu(esc(n.body)) + '</p>' : '') + '</div><i class="ncaret"></i></div>'; });
        if (rest) h += '<button class="btn gray wide noticemore" data-act="noticeAll">지난 공지 ' + rest + '개 더 보기</button>';
        return { body: h, foot: '<button class="btn gray" data-act="close">닫기</button>' };
      }
      if (!list.length) h += (charLine('elf_f', '우편이 하나도 없어요. 여신님은 편지를 잘 안 쓰시거든요. 챕터를 넘거나 처음 해내는 일이 있으면 와요!') || '<p class="mtext" style="padding:22px 0">받을 우편이 없어요.<br><small>챕터를 넘거나 처음 해내는 일이 있으면 우편이 와요.</small></p>');
      list.forEach((m) => {
        // 글은 지금 데이터의 것으로 그린다 (옛 세이브에 든 옛 글도 지금 글과 줄 안 바뀌는 빈칸으로). 보상은 받을 때 세이브에 든 것을 쓴다
        const w = D.MAILS.find((d) => d.id === m.id) || m;
        h += '<div class="row mailrow"><div class="slot ' + (m.reward && m.reward.gem ? 't-blue' : m.reward && m.reward.stone ? 't-teal' : 't-yellow') + '">' + ibox(m.reward && m.reward.gem ? 'ic_gem_s' : m.reward && m.reward.stone ? 'ic_stone' : 'ic_mail', 32) + '</div><div class="rinfo"><div class="rname">' + esc(w.title) + '<small>' + esc(w.from) + '</small></div>' +
          '<p class="nbody">' + keepSu(esc(w.body)) + '</p><div class="rval sgive">' + rewardText(m.reward) + '</div></div>' +
          '<button class="btn gold sm" data-act="mailClaim" data-arg="' + m.id + '">받기</button></div>';
      });
      return { body: h, foot: list.length ? '<button class="btn gray" data-act="close">닫기</button><button class="btn gold" data-act="mailClaim">모두 받기</button>' : '<button class="btn gray" data-act="close">닫기</button>' };
    };
    const r = render();
    UI.modal({ key: 'mail', title: '우편함', body: r.body, foot: r.foot, render: () => { const x = render(); $('mbody').innerHTML = x.body; $('mfoot').innerHTML = x.foot; } });
  }

  // ============================================================ 여신님 출석부
  const ATT_ICON = { gem: 'ic_gem', stone: 'ic_stone' };
  function openAttend(stampIdx) {
    const render = () => {
      const s = S(), can = G.attendCan(), n = s.att.n, L = D.ATTEND.length;
      const doneN = can ? n % L : ((n - 1) % L) + 1, today = can ? n % L : -1;
      let h = '<p class="attsub">누적 <b>' + n + '일</b></p><div class="attend">';
      D.ATTEND.forEach((r, i) => {
        const k = r.gem ? 'gem' : 'stone', amt = r[k], d7 = i === L - 1;
        h += '<div class="acell' + (d7 ? ' d7' : '') + (i < doneN ? ' done' : '') + (i === today ? ' today' : '') + '"><span class="aday">' + (i + 1) + '일차</span>' +
          (d7 ? '<span class="achest">' + ibox(i < doneN && i !== stampIdx ? 'chest_f2' : 'chest_f1', 40) + '</span>' : ibox(ATT_ICON[k], 32)) + '<b>' + (d7 ? sico('ic_gem') + ' ' : '') + U.comma(amt) + '</b>' +
          (i < doneN ? '<span class="stamp' + (i === stampIdx ? ' new' : '') + '"><i>출석</i></span>' : '') + '</div>';
      });
      h += '</div>';
      const foot = can ? '<button class="btn gold" data-act="attendClaim">출석 도장 찍기</button>'
        : '<button class="btn gray" data-act="close">' + untilMidnight() + ' 뒤에 또 와 주세요</button>';
      return { body: h, foot };
    };
    const r = render();
    UI.modal({ key: 'attend', title: '여신님 출석부', body: r.body, foot: r.foot, render: () => { const x = render(); $('mbody').innerHTML = x.body; $('mfoot').innerHTML = x.foot; } });
  }
  function untilMidnight() {
    const now = new Date(), m = new Date(now); m.setHours(24, 0, 0, 0);
    const min = Math.ceil((m - now) / 60000);
    return min >= 60 ? Math.floor(min / 60) + '시간 ' + (min % 60) + '분' : min + '분';
  }

  // ============================================================ 승급
  /** 칭호 r의 기사 모습 (장식을 겹쳐 그린다). sc = 확대 배율 */
  function rankLook(r, sc) {
    const AT = globalThis.ATLAS.f, look = D.RANK_LOOK[r] || [], W = 46, H = 36, cx = 23, by = 33;
    const put = (name, dx, dy, flip) => { const f = AT[name]; if (!f) return ''; return '<i class="spr" style="position:absolute;left:' + ((cx + dx - Math.floor(f[2] / 2)) * sc) + 'px;top:' + ((by + dy - f[3]) * sc) + 'px;' + (flip ? 'transform:scaleX(-1);' : '') + sprStyle(f, sc) + '"></i>'; };
    const piece = (p) => { const nm = p.anim ? p.s + '_0' : p.s; return put(nm, p.o[0], p.o[1]) + (p.pair ? put(nm, -p.o[0] - 1, p.o[1], true) : ''); };
    let h = '<div class="rklook" style="width:' + (W * sc) + 'px;height:' + (H * sc) + 'px">';
    look.forEach((p) => { if (!p.front) h += piece(p); });
    h += put(G.heroSkin(r) + '_idle_f0', 0, 0);
    look.forEach((p) => { if (p.front) h += piece(p); });
    return h + '</div>';
  }
  function renderRank() {
    const s = S(), cur = D.RANKS[s.rank], next = G.nextRank();
    const card = (r, i, tag) => '<div class="rkcard' + (tag === '지금' ? ' now' : '') + '" style="--au:' + (r.aura || '200,200,210') + '"><em>' + tag + '</em>' + rankLook(i, 3) +
      '<b>' + r.name + '</b><span>' + D.RANK_LOOK_TEXT[i] + '</span></div>';
    let h = '<div class="rkpair">' + card(cur, s.rank, '지금') + (next ? '<i class="rkarrow">▶</i>' + card(next, s.rank + 1, '다음') : '') + '</div>';
    h += '<p class="rknote">' + esc(s.heroName) + '의 공격력과 체력 ×' + G.C.rankMul.toFixed(2).replace(/\.?0+$/, '') + ' (승급마다 ×' + D.RANK_MUL + ')<br>칭호 ' + (s.rank + 1) + ' / ' + D.RANKS.length + '</p>';
    if (!next) return h + '<p class="note">가장 높은 칭호에 올랐어요. 여신님도 자랑스러워하실 거예요.</p>';
    const can = s.lv >= next.lv;
    h += '<div class="row"><div class="rinfo"><div class="rname">다음 칭호: ' + next.name + '</div>' +
      '<div class="rsub">레벨 ' + next.lv + ' 이상, 시험관 40초 안에 처치</div>' + prog(Math.min(s.lv, next.lv), next.lv, 'Lv.' + Math.min(s.lv, next.lv) + ' / ' + next.lv) + '</div>' +
      '<button class="btn red' + (can ? '' : ' cant') + '" data-act="rankTry"><small>승급 시련</small>도전</button></div>';
    h += '<button class="btn ' + (G.lookClaimable() ? 'gold' : 'gray') + ' lookbtn" data-act="looks">' + (G.lookClaimable() ? '보상 수령' : '외형 모음') + '</button>';
    h += '<p class="note">시련에 실패해도 잃는 건 없어요. 더 강해져서 다시 도전하세요.<br>승급하면 다이아 ' + D.RANK_GEM + '을 받고 기사 외형이 달라져요.</p>';
    return h;
  }

  // ============================================================ 재소환
  /** 지금 재소환하면 손해가 아닌 때(받을 증표가 지금 가진 만큼 이상)에 알림 점을 띄운다 */
  /** 한동안 이번 원정 최고보다 더 가지 못하고 있는가 (이번 접속 기준, 자리를 비운 시간은 빼고) */
  function stuck() { if (!UI.advT) UI.advT = performance.now(); return (performance.now() - UI.advT) / 1000 >= D.REBIRTH_HINT.stuck; }
  function rebirthReady() { const k = G.rebirthHint().k; return k === 'good' || (k === 'ok' && stuck()); }
  /** 곧 재소환할 참인가: 재소환을 눌러 방치 일지를 받기를 기다리는 중이거나, 자동 재소환할 때가 됐는데 창, 일지, 쓰러짐 같은 것에 막혀 기다리는 중.
   *  그동안 자동 강화는 쉰다 (곧 처음으로 돌아갈 능력치 대신 본부 증축에 골드가 가게, main.js) */
  UI.rbSoon = () => !!UI.rbAfterAway || (!!S().auto.rb && G.unlocked(D.AUTO_UNLOCK.rb) && B.mode === 'stage' && rebirthReady());
  function renderRebirth() {
    const s = S(), RB = D.REBIRTH, pts = s.rb.pts, gain = G.rebirthGain();
    const pct = (k, p) => '+' + U.pct(p * RB[k]);
    let h = '<div class="rbhero"><div class="rbglow">' + spr(G.heroSkin() + '_idle_f0', 3) + '</div>' +
      '<div class="rbtitle tk">여신의 증표' + ibox('ic_token', 26) + '<b>' + U.comma(pts) + '</b></div>' +
      '<p>여신님이 원정대를 다시 불러내요.<br>처음부터 다시 걷지만, 증표는 사라지지 않아요.</p></div>';
    if (!G.rebirthOpen()) {
      const pv = '<div class="statbox rbstat"><div>공격력<b>증표 하나마다 +' + U.pct(RB.atk) + '</b></div><div>체력<b>증표 하나마다 +' + U.pct(RB.hp) + '</b></div><div>골드 획득<b>증표 하나마다 +' + U.pct(RB.gold) + '</b></div></div>' +
        '<p class="note">초기화: 스테이지, 골드, 능력치 강화<br>유지: 본부, 레벨, 특성, 장비, 스킬, 동료, 다이아, 던전 기록</p>';
      return h + lockBox(pv, RB.unlock);
    }
    h += '<div class="statbox rbstat"><div>공격력<b>' + pct('atk', pts) + (gain ? ' <u>▶ ' + pct('atk', pts + gain) + '</u>' : '') + '</b></div>' +
      '<div>체력<b>' + pct('hp', pts) + (gain ? ' <u>▶ ' + pct('hp', pts + gain) + '</u>' : '') + '</b></div>' +
      '<div>골드 획득<b>' + pct('gold', pts) + (gain ? ' <u>▶ ' + pct('gold', pts + gain) + '</u>' : '') + '</b></div>' +
      '<div>이번 원정 최고 스테이지<b>' + D.stageLabel(s.rb.best) + '</b></div>' +
      '<div>재소환 횟수<b>' + s.rb.n + '회</b></div></div>';
    h += autoRow('rb', '자동 재소환', '추천 시점이나 막혔을 때 알아서 재소환');
    const hint = G.rebirthHint(), st = stuck();
    const tip = hint.k === 'good' ? ['지금 재소환 추천', '증표가 한 번에 <b>' + (pts ? U.pct(hint.up) : U.comma(gain) + '개') + '</b> 늘어나요.']
      : hint.k === 'ok' ? [st ? '막혔다면 지금 재소환' : '재소환해도 괜찮아요', st ? '한동안 새 스테이지를 못 넘었어요. 증표 <b>+' + U.pct(hint.up) + '</b>로 다시 달리면 더 빨라요.' : '증표 <b>+' + U.pct(hint.up) + '</b>. 진행이 느려지면 바로 재소환하세요.']
      : ['조금 더 가세요', '<b>' + D.stageLabel(hint.target) + '</b>까지 가면 증표가 ' + U.pct(hint.okPct) + ' 이상 늘어나요.'];
    h += '<div class="rbhint ' + (hint.k === 'ok' && st ? 'good' : hint.k) + '"><b>' + tip[0] + '</b><span>' + tip[1] + '</span></div>';
    h += '<button class="btn gold rbbtn' + (gain > 0 ? '' : ' cant') + '" data-act="rebirth"><small>재소환하고 증표 받기</small><span class="cost">' + sico('ic_token') + '+' + U.comma(gain) + '</span></button>';
    h += '<p class="note">초기화: 스테이지, 골드, 능력치 강화<br>유지: 본부, 레벨, 특성, 장비, 스킬, 동료, 다이아, 던전 기록<br>' +
      (gain > 0 ? '더 멀리 갈수록 증표를 많이 받아요.' : D.stageLabel(D.rebirthFirst()) + '까지 가면 증표를 받을 수 있어요.') + '</p>';
    return h;
  }

  // ============================================================ 패널: 장비
  function gearCell(type, i, opt) {
    opt = opt || {};
    const g = S().gear[type], grade = D.gearGrade(i), own = g.own[i] || opt.forceOwn;
    const box = opt.box || 36;
    let h = '<div class="cell g' + grade + (own ? '' : ' locked') + (!opt.bare && g.eq === i ? ' eq' : '') + (opt.cls ? ' ' + opt.cls : '') + '"' + (opt.act ? ' data-act="' + opt.act + '" data-arg="' + type + ':' + i + '"' : '') + (opt.style ? ' style="' + opt.style + '"' : '') + '>';
    h += ibox(D.GEAR[type].icon(i), box, type === 'weapon' && !opt.fit ? 1.5 : (box < 40 ? 1 : 0));
    if (!opt.bare) {
      h += '<i class="tier">' + gname(grade) + D.gearTier(i) + '</i>';
      if (g.enh[i] > 0) h += '<i class="enh">+' + g.enh[i] + '</i>';
      if (g.eq === i) h += '<i class="eqb">장착</i>';
      const n = g.n[i];
      // 아직 없는 장비는 0/5 막대 없이 그림자만
      if (!own) h += '';
      else if (i < 23) h += '<div class="cnt' + (n >= D.MERGE_NEED ? ' full' : '') + '"><div class="pbar"><i style="width:' + Math.min(100, n / D.MERGE_NEED * 100) + '%"></i></div><span>' + n + '/' + D.MERGE_NEED + '</span></div>';
      else h += '<div class="cnt"><div class="pbar"></div><span>×' + n + '</span></div>';
    }
    if (opt.isNew) h += '<i class="newb">신규</i>';
    return h + '</div>';
  }
  function gearName(type, i) { return D.GEAR[type].names[i]; }
  /** 지금 낀 것보다 좋은 장비를 갖고 있는가 */
  function betterGear(t) { const g = S().gear[t]; for (let i = 23; i > g.eq; i--) if (g.own[i]) return true; return false; }
  function gearDot(t) {
    const g = S().gear[t];
    if (A.anyMerge(t)) return true;
    for (let i = 23; i > g.eq; i--) if (g.own[i]) return true;
    return false;
  }
  // ============================================================ 챕터 스토리
  // 지금 보여 줄 수 없는 이야기는 미뤄 둔다. 처음 보는 이야기는 세이브의 storyDue에 적어 두어, 보기 전에 게임을 닫아도 다음에 켜면 들려준다.
  // storyLater: 미뤄 둔 다시 보기 [ci, true]. storyAt: 미뤄 둔 이야기를 꺼내도 되는 가장 이른 때
  let story = null, storyLater = null, storyAt = 0;
  // 한 번만 나오는 장면(별자리, 구매 감사, 분실물). 분실물은 본 표시가 묶음 완료 표시도 겸해 먼저 적히므로 꺼낼 때 다시 보기로 부른다
  const ONCE = ['star', 'thanks', 'lost', 'lost2'];
  /** 한 번만 나오는 장면을 세이브의 storyDue에 바로 넣고 ms 뒤부터 들려준다 (그 전에 끄거나, 창이나 시트에 가려도 다음에 들려준다) */
  function storyOnce(ci, ms) { const d = S().storyDue; if (!d.includes(ci)) d.push(ci); storyAt = Math.max(storyAt, performance.now() + ms); }
  const storyBoss = () => (story && typeof story.ci === 'number' ? D.CHAPTERS[story.ci].boss : D.chapterOf(S().stage).boss);
  function storyFace(who) {
    if (who === 'hero') return spr(G.heroSkin() + '_idle_f0', 3);
    if (who === 'goddess') return '<i class="goddess"></i>';
    if (who === 'boss') return spr(storyBoss() + '_idle_f0', 2);
    return spr(who + '_idle_f0', 3);
  }
  function storyName(who) {
    if (who === 'hero') return S().heroName;
    if (who === 'goddess') return story && (story.ci === 'end' || story.ci === 'end2' || story.ci >= 8 || (typeof story.ci === 'string' && S().story.end)) ? '여신님' : '???';
    if (who === 'boss') return D.MOBS[storyBoss()].name;
    return D.ALLIES[who] ? D.ALLIES[who].name : '';
  }
  /** 이야기를 지금 보여 줄 수 있나: 절전, 창, 타이틀이 없고 시트가 전투 화면을 덮지 않았을 때 (다시 보기가 아니면 전투 중일 때만. 연속 등반의 층 사이도 아님) */
  function storyFree(replay) {
    const g = $('game');
    return !UI.sleeping && !UI.modalKey && S().named && !g.classList.contains('sheetup') && !g.classList.contains('titling') && (replay || (B.mode === 'stage' && !B.hold));
  }
  /** 미뤄 둔 첫 이야기 목록에서 뺀다 */
  function undue(ci) { const d = S().storyDue; if (d.includes(ci)) S().storyDue = d.filter((x) => x !== ci); }
  /** ci: 챕터 번호(0~7) 또는 'end'. replay면 이미 본 것도 다시 */
  function playStory(ci, replay) {
    const lines = ci === 'end' ? D.ENDING : ci === 'end2' ? D.ENDING2 : ci === 'lost' ? D.LOST_END : ci === 'lost2' ? D.LOST_END2 : ci === 'star' ? D.STAR_OPEN : ci === 'thanks' ? D.IAP_THANKS : D.STORY[ci];
    if (!lines || (!replay && S().story[ci])) { undue(ci); return; }
    // 재소환이나 후퇴로 그 챕터보다 앞에 있으면 들려주지 않고 빼 둔다. 본 것으로 적지 않으니 다시 들어설 때 'stage'가 부른다
    if (!replay && typeof ci === 'number' && ci > D.chapterOf(S().stage).index) { undue(ci); return; }
    // 지금 보여 줄 수 없으면 버리지 않고 미뤄 두었다가 보일 때 들려준다 (storyTick).
    // 처음 보는 이야기와 한 번만 나오는 장면은 밀린 것을 모두 세이브에 (엔딩과 9장 이야기가 함께 밀려도 둘 다). 다시 보기는 마지막 하나만, 큰 장면이 챕터 이야기에 밀리지 않게
    if (!storyFree(replay)) {
      if (!replay || ONCE.includes(ci)) { if (!S().storyDue.includes(ci)) S().storyDue.push(ci); }
      else if (!storyLater || typeof ci === 'string' || typeof storyLater[0] === 'number') storyLater = [ci, true];
      return;
    }
    S().story[ci] = 1;
    undue(ci);
    if (story) clearTimeout(story.timer);
    story = { lines, i: -1, ci };
    if (ci === 'end') UI.banner('여신 강림', 'gold', '원정대 이야기: 마지막 장');
    else if (ci === 'end2') UI.banner('다녀왔습니다', 'gold', '원정대 이야기: 그 뒤의 장');
    else if (ci === 'star') UI.banner('여신님의 별자리', 'gold', '새 성장이 열렸어요');
    else if (ci === 'thanks') UI.banner('고마워요!', 'gold', '응원이 원정대에 닿았어요');
    else if (ci === 'lost' || ci === 'lost2') UI.banner('여신님의 분실물', 'gold', ci === 'lost' ? '다섯 가지를 모두 찾았어요' : '열 가지를 모두 찾았어요');
    else UI.banner(D.CHAPTERS[ci].name, 'gold', '챕터 ' + (ci + 1));
    setTimeout(() => storyStep(), 1400);
  }
  function storyStep() {
    if (!story) return;
    clearTimeout(story.timer);
    story.i++;
    const el = $('story');
    if (story.i >= story.lines.length) { el.classList.remove('on'); story = null; return; }
    const [who, text] = story.lines[story.i];
    el.className = 'on' + (who === 'boss' ? ' boss' : who === 'goddess' ? ' goddess' : '');
    el.querySelector('.sface').innerHTML = storyFace(who);
    el.querySelector('b').textContent = storyName(who);
    el.querySelector('p').textContent = text;
    sfx('page');
    story.timer = setTimeout(storyStep, 3600);
  }
  /** 이야기 대사를 바로 접는다. 던전처럼 다른 장면으로 넘어갈 때 쓴다 (못 본 대사는 일지에서 다시 볼 수 있다) */
  function stopStory() {
    if (!story) return;
    clearTimeout(story.timer);
    story = null;
    $('story').classList.remove('on');
  }
  /** 매 프레임: 미뤄 둔 이야기는 전투 화면이 비고(나오는 이야기, 배너도 없이) 0.9초 지나면 들려준다.
   *  다시 보기가 먼저, 그다음 큰 장면(엔딩 등), 그다음 챕터 이야기. 출석부와 오늘의 이벤트 창은 그동안과 이야기가 끝날 때까지 기다린다 (lateStory) */
  function storyTick() {
    const due = S().storyDue;
    if (!storyLater && !due.length) return;
    // 한 번만 나오는 장면은 본 표시가 이미 있으니 다시 보기로 꺼내되, 첫 이야기처럼 전투 화면일 때만
    const ci = due.find((x) => typeof x === 'string') || due[0];
    const a = storyLater || [ci, ONCE.includes(ci)];
    const now = performance.now();
    if (story || !storyFree(a === storyLater) || now - (UI.bannerT || -1e9) < 1600) { storyAt = Math.max(storyAt, now + 900); return; }
    if (now < storyAt) return;
    if (a === storyLater) storyLater = null;
    playStory(a[0], a[1]);      // 그사이 이미 본 것이면 목록에서 빼고 넘어간다
    if (story) story.late = true;
  }
  UI.playStory = playStory;
  // 조금 뒤에 들려주려고 걸어 둔 이야기 수. 기다리는 사이 방치 일지가 먼저 떠서 이야기(엔딩도)를 밀어내지 않게 이야기 중으로 친다
  let storyNext = 0;
  function storySoon(ms, fn) { storyNext++; setTimeout(() => { storyNext--; fn(); }, ms); }
  /** 이야기가 나오는 중이거나, 곧 나올 차례인지: 걸어 둔 이야기, 지금 들려줄 수 있는 미뤄 둔 다시 보기와 첫 이야기 (방치 일지는 그 뒤에 띄운다).
   *  시트나 창에 막혀 미룬 것은 일지를 막지 않는다 (그 탭에 머무는 동안 일지와 자동 재소환이 멈추지 않게) */
  UI.storyBusy = () => !!story || (!!storyLater && storyFree(true)) || storyNext > 0 || (S().storyDue.length > 0 && storyFree(false));

  // ============================================================ 유물
  const relicDot = () => D.RELIC_ORDER.some(A.relicCanUp);
  const relicVal = (k, lv) => '+' + U.pct(D.RELICS[k].per * lv);
  function renderRelics() {
    const s = S();
    // 한 줄에 하나 (한 화면에 셋): 그림, 이름과 효과, 조각 막대, 오른쪽에 강화 버튼
    let h = '';
    D.RELIC_ORDER.forEach((k) => {
      const r = D.RELICS[k], lv = s.relic.lv[k] || 0, n = s.relic.n[k] || 0, need = D.relicNeed(lv), max = lv >= D.RELIC_MAX, can = A.relicCanUp(k);
      h += '<div class="rlcard g' + Math.min(5, Math.floor(lv / 6) + 1) + (lv ? '' : ' locked') + (can ? ' up' : '') + '" data-act="relicSel" data-arg="' + k + '">' +
        '<div class="rlart">' + ibox('ic_rl_' + k, 64, 2) + '</div>' +
        '<div class="rlinfo"><div class="rlname"><b>' + r.name + '</b>' + (lv ? '<span>Lv.' + lv + '</span>' : '') + '</div>' +
        '<div class="rleff">' + r.label + ' <b>' + relicVal(k, lv) + '</b>' + (max ? '' : ' <u>▶ ' + relicVal(k, lv + 1) + '</u>') + '</div>' +
        prog(max ? 1 : n, max ? 1 : need, max ? '최대' : n + ' / ' + need) + '</div>' +
        (max ? '<button class="btn max sm">최대</button>' : !lv && !can ? '' : '<button class="btn sm ' + (can ? 'gold' : 'gray cant') + '" data-act="relicUp" data-arg="' + k + '">' + (lv ? '강화' : '획득') + '</button>') + '</div>';
    });
    return h;
  }
  function openRelic(k) {
    const render = () => {
      const r = D.RELICS[k], s = S(), lv = s.relic.lv[k] || 0, n = s.relic.n[k] || 0, max = lv >= D.RELIC_MAX;
      const body = '<div class="rays">' + ibox('ic_rl_' + k, 64, 2) + '</div><p class="mtext"><b>' + r.name + '</b>' + (lv ? ' Lv.' + lv : '') + '</p>' +
        '<div class="statbox"><div>' + r.label + '<b>' + relicVal(k, lv) + (max ? '' : ' <u>▶ ' + relicVal(k, lv + 1) + '</u>') + '</b></div><div>모은 조각<b>' + n + (max ? '' : ' / ' + D.relicNeed(lv)) + '</b></div></div><p class="note">조각은 보스, 시련의 탑, 거대 보스 토벌, 주간 미션에서 나와요</p>';
      const foot = '<button class="btn gray" data-act="close">닫기</button>' + (max ? '<button class="btn max">최대</button>' : '<button class="btn gold' + (A.relicCanUp(k) ? '' : ' cant') + '" data-act="relicUp" data-arg="' + k + '">' + (lv ? '강화' : '획득') + '</button>');
      return { body, foot };
    };
    const x = render();
    UI.modal({ key: 'relic', title: '유물 정보', body: x.body, foot: x.foot, render: () => { const y = render(); $('mbody').innerHTML = y.body; $('mfoot').innerHTML = y.foot; } });
  }

  // ============================================================ 각인
  function runeRow(type) {
    const s = S(), open = G.unlocked(D.RUNE_UNLOCK), list = s.rune[type] || [];
    let lines = '';
    if (!open) lines = '<span class="rline">' + lockTag(D.RUNE_UNLOCK) + '</span>';
    else if (!list.length) lines = '<span class="rline">각인 없음</span>';
    else list.forEach((r) => { const p = D.RUNE_POOL.find((x) => x.k === r.k); lines += '<span class="rline g' + r.g + '"><i class="gtag">' + gname(r.g) + '</i> ' + p.label + ' <b>+' + U.pct(G.runeValue(r)) + '</b></span>'; });
    return '<div class="runerow"><div class="rinfo"><div class="rname">' + D.GEAR[type].name + ' 칸 각인</div>' + lines + '</div>' +
      (open ? '<button class="btn sm' + cant('stone', D.RUNE_COST) + '" data-act="runeRoll" data-arg="' + type + '"' + need('stone', D.RUNE_COST) + '><small>' + (list.length ? '다시 새기기' : '새기기') + '</small>' + cost('ic_stone', D.RUNE_COST) + '</button>' : '') + '</div>';
  }

  /** 세트 효과 줄: 세 부위의 등급과 지금, 다음 세트 보너스 */
  function setRow() {
    const s = S(), sg = G.C.set.grade, nx = sg + 1 < D.SET_BONUS.length ? sg + 1 : -1;
    let h = '<div class="gset' + (sg >= 0 ? ' on g' + sg : '') + '"><div class="gsetinfo"><b>세트 효과' + (sg >= 0 ? ' <span class="gname g' + sg + '">' + D.GRADES[sg].name + '</span>' : '') + '</b>' +
      '<span>' + (sg >= 0 ? '공격력과 체력 <em>+' + U.pct(D.SET_BONUS[sg]) + '</em>' : '세 부위 장착 시 +' + U.pct(D.SET_BONUS[0])) +
      (sg >= 0 && nx >= 0 ? ' <i>다음 ' + D.GRADES[nx].name + ' +' + U.pct(D.SET_BONUS[nx]) + '</i>' : '') + '</span></div><div class="gsetpips">';
    D.GEAR_TYPES.forEach((t) => {
      const e = s.gear[t].eq, gr = e >= 0 ? D.gearGrade(e) : -1;
      h += '<span class="gpip' + (gr >= 0 ? ' g' + gr : ' none') + (gr >= 0 && gr === sg && nx >= 0 ? ' low' : '') + '">' + D.GEAR[t].name + '<small>' + (gr >= 0 ? D.GRADES[gr].name : '없음') + '</small></span>';
    });
    return h + '</div></div>';
  }
  function renderGear() {
    const s = S(), type = UI.sub.gear, def = D.GEAR[type] || {}, g = s.gear[type];
    let h = '<div class="tabs">';
    D.GEAR_TYPES.forEach((t) => {
      h += '<button class="tab' + (t === type ? ' on' : '') + '" data-act="sub" data-arg="gear:' + t + '">' + D.GEAR[t].name + '<i class="dot' + (gearDot(t) ? ' on' : '') + '"></i></button>';
    });
    h += '<button class="tab' + (type === 'relic' ? ' on' : '') + '" data-act="sub" data-arg="gear:relic">유물<i class="dot' + (relicDot() ? ' on' : '') + '"></i></button>';
    h += '</div>';
    if (type === 'relic') return h + renderRelics();
    const eqBtns = '<div class="btns"><button class="btn' + (A.anyMerge(type) ? ' gold' : ' gray cant') + '" data-act="mergeAll">일괄 합성</button>' +
      '<button class="btn ' + (betterGear(type) ? 'green fillcall' : 'gray') + '" data-act="equipBest">최고 장착</button></div>';
    if (g.eq >= 0) {
      const i = g.eq, grade = D.gearGrade(i);
      h += '<div class="row eqcard">' + gearCell(type, i, { cls: 'big', box: 40, bare: true, fit: true, act: 'gearSel' }) +
        '<div class="rinfo"><div class="rname"><span class="gname g' + grade + '">' + gearName(type, i) + '</span>' + (g.enh[i] ? '<span class="lv">+' + g.enh[i] + '</span>' : '') + '</div>' +
        '<div class="rsub">장착 ' + def.eqLabel + ' <b>+' + U.pct(G.gearEq(type, i, g.enh[i])) + '</b></div>' +
        '<div class="rsub">보유 ' + def.ownLabel + ' <b>+' + U.pct(G.C.own[type]) + '</b></div></div>' + eqBtns + '</div>';
    } else {
      h += '<div class="row eqcard"><div class="cell big g0 locked">' + ibox(def.icon(0), 40) + '</div><div class="rinfo"><div class="rname">장착한 ' + def.name + ' 없음</div>' +
        '<div class="rsub">' + (g.own.some(Boolean) ? '가진 ' + U.josa(def.name, '을/를') + ' 장착해 보세요' : '소환으로 ' + U.josa(def.name, '을/를') + ' 얻어 보세요') + '</div><div class="rsub">보유 ' + def.ownLabel + ' <b>+' + U.pct(G.C.own[type]) + '</b></div></div>' + eqBtns + '</div>';
    }
    h += setRow();
    h += runeRow(type);
    if (G.unlocked(D.AUTO_UNLOCK.gear)) h += '<div class="gridhead"><b>보유 ' + def.name + '</b>' + autoChip('gear', '자동 합성') + '</div>';
    else h += autoRow('gear', '자동 합성과 장착', '');
    h += '<div class="grid">';
    for (let i = 0; i < 24; i++) h += gearCell(type, i, { act: 'gearSel' });
    h += '</div>' + charNote('gear', '같은 장비 ' + D.MERGE_NEED + '개를 합치면 다음 단계 1개가 돼요.');
    return h;
  }
  function openGear(type, i) {
    const render = () => {
      const s = S(), def = D.GEAR[type], g = s.gear[type], grade = D.gearGrade(i), own = g.own[i];
      const enh = g.enh[i], maxE = D.gearMaxEnh(i), ec = D.gearEnhCost(i, enh);
      let body = '<div class="idetail">' + gearCell(type, i, { cls: 'big', box: 40, bare: true, fit: true, forceOwn: true }) +
        '<div><h4 class="gname g' + grade + '">' + gearName(type, i) + (enh ? ' +' + enh : '') + '</h4><p>' + gtag(grade) + ' ' + D.gearTier(i) + '등급 ' + def.name + (own ? '' : ' (미획득)') + '</p></div></div>';
      body += '<div class="statbox">' +
        '<div>장착 효과: ' + def.eqLabel + '<b>+' + U.pct(G.gearEq(type, i, enh)) + (own && enh < maxE ? ' <u>▶ +' + U.pct(G.gearEq(type, i, enh + 1)) + '</u>' : '') + '</b></div>' +
        '<div>보유 효과: ' + def.ownLabel + '<b>+' + U.pct(G.gearOwn(type, i, enh)) + (own && enh < maxE ? ' <u>▶ +' + U.pct(G.gearOwn(type, i, enh + 1)) + '</u>' : '') + '</b></div>' +
        '<div>강화 단계<b>' + enh + ' / ' + maxE + '</b></div>' +
        '<div>보유 수량<b>' + g.n[i] + (i < 23 ? ' / ' + D.MERGE_NEED : '') + '</b></div>' +
        '<div>보유 강화석<b>' + U.fmt(s.stone) + '</b></div></div>';
      let foot = '';
      if (own) {
        foot += g.eq === i ? '<button class="btn max">장착 중</button>' : '<button class="btn green" data-act="equip" data-arg="' + type + ':' + i + '">장착</button>';
        foot += enh >= maxE ? '<button class="btn max">강화 완료</button>'
          : '<button class="btn gold' + cant('stone', ec) + '" data-act="enhance" data-arg="' + type + ':' + i + '" data-hold="1"' + need('stone', ec) + '><small>강화</small>' + cost('ic_stone', ec) + '</button>';
        if (i < 23) foot += '<button class="btn' + (A.canMerge(type, i) ? '' : ' cant') + '" data-act="merge" data-arg="' + type + ':' + i + '">합성</button>';
      } else {
        body += '<p class="mtext">아직 얻지 못한 장비예요.<br>소환이나 합성으로 얻을 수 있어요.</p>';
        foot = '<button class="btn gray" data-act="close">확인</button>';
      }
      return { body, foot };
    };
    const r = render();
    UI.modal({ key: 'gear', title: D.GEAR[type].name + ' 정보', body: r.body, foot: r.foot, render: () => { const x = render(); $('mbody').innerHTML = x.body; $('mfoot').innerHTML = x.foot; } });
  }

  // ============================================================ 패널: 스킬
  function skillDesc(key) {
    const d = D.SKILLS[key], lv = Math.max(1, S().skills.lv[key]);
    let s = '';
    if (d.type === 'heal') s = '회복 ' + U.pct(d.heal * (1 + 0.02 * (lv - 1)));
    else if (d.type === 'buff') s = (d.buff === 'berserk' ? '공격력 +' : '공격 속도 +') + U.pct(d.amount * (1 + 0.03 * (lv - 1))) + ' ' + d.dur + '초';
    else s = '피해 ' + U.pct(G.skillPct(key, lv)) + (d.hits ? ' ×' + d.hits : '') + (d.ticks ? ' ×' + d.ticks : '');
    return s + ', 쿨타임 ' + d.cd + '초';
  }
  function skillCell(key, opt) {
    opt = opt || {};
    const d = D.SKILLS[key], lv = S().skills.lv[key];
    return '<div class="cell sq skill g' + d.grade + (lv || opt.forceOwn ? '' : ' locked') + (opt.cls ? ' ' + opt.cls : '') + '"' + (opt.act ? ' data-act="' + opt.act + '" data-arg="' + key + '"' : '') + (opt.style ? ' style="' + opt.style + '"' : '') + '>' + ibox('ic_sk_' + key, opt.box || 40) + (opt.isNew ? '<i class="newb">신규</i>' : '') + '</div>';
  }
  /** 빈 칸에 넣을 후보: 아직 안 낀 것 중 등급 높은 순(동료는 오늘의 당번 먼저), 그다음 레벨 순으로 빈 칸 수만큼 */
  function fillPick(kind) {
    const sk = kind === 'skill', box = sk ? S().skills : S().allies, open = sk ? G.skillSlotsOpen() : G.allySlotsOpen(), defs = sk ? D.SKILLS : D.ALLIES;
    let empty = 0;
    const duty = sk ? null : G.duty();
    for (let i = 0; i < open; i++) if (!box.slots[i]) empty++;
    if (!empty) return [];
    return (sk ? D.SKILL_ORDER : D.ALLY_ORDER).filter((k) => box.lv[k] && box.slots.indexOf(k) < 0)
      .sort((a, b) => (defs[b].grade - defs[a].grade) || (!sk && (duty === b) - (duty === a)) || (box.lv[b] - box.lv[a])).slice(0, empty);
  }
  /** 일괄 레벨업과 빈 칸 채우기 버튼 줄 (해당하는 것만) */
  function bulkRow(up, fill, fillLabel) {
    if (!up && !fill) return '';
    return '<div class="bulkrow">' + (fill ? '<button class="btn green fillcall" data-act="' + fill + '">' + fillLabel + '</button>' : '') + (up ? '<button class="btn gold" data-act="' + up + '">일괄 레벨업</button>' : '') + '</div>';
  }
  function renderSkill() {
    const s = S(), sk = s.skills, open = G.skillSlotsOpen();
    let h = '<div class="presets"><span>스킬 조합</span>' + [0, 1, 2].map((i) => '<button class="pset' + (sk.preset === i ? ' on' : '') + '" data-act="preset" data-arg="' + i + '">' + (i + 1) + '</button>').join('') +
      '</div>';
    h += '<div class="slotrow"><div class="lbl">장착<br>스킬</div>';
    for (let i = 0; i < 4; i++) {
      if (i >= open) h += '<div class="eslot locked">' + lockMark(D.SKILL_SLOT_UNLOCK[i]) + '</div>';
      else if (sk.slots[i]) h += '<div class="eslot sk" data-act="skillSel" data-arg="' + sk.slots[i] + '">' + ibox('ic_sk_' + sk.slots[i], 34) + '</div>';
      else h += '<div class="eslot empty"></div>';
    }
    h += '</div>';
    h += bulkRow(D.SKILL_ORDER.some(A.skillCanLevel) && 'skillUpAll', fillPick('skill').length && 'skillFill', '자동 장착');
    // 4열 카드: 빛나는 아이콘, 장착(+)/해제(−) 표시, 진행 막대, 이름. 누르면 상세
    h += '<div class="cgrid">';
    const skOrder = D.SKILL_ORDER.slice().sort((a, b) => (!!sk.lv[b] - !!sk.lv[a]) || (D.SKILLS[b].grade - D.SKILLS[a].grade));
    skOrder.forEach((key) => {
      const d = D.SKILLS[key], lv = sk.lv[key], eqd = sk.slots.indexOf(key) >= 0;
      const need = D.skillNeed(Math.max(1, lv)), full = lv >= D.SKILL_MAX_LV;
      h += '<div class="ccard g' + d.grade + (lv ? '' : ' locked') + (eqd ? ' eq' : '') + (A.skillCanLevel(key) ? ' up' : '') + '" data-act="skillSel" data-arg="' + key + '">' +
        '<div class="cicon sk">' + ibox('ic_sk_' + key, 64, 2) + (lv ? '<button class="cbadge" data-act="' + (eqd ? 'skillUnequip' : 'skillEquip') + '" data-arg="' + key + '">' + (eqd ? '−' : '+') + '</button>' : '') + '</div>' +
        '<div class="cbar' + (full || (lv && sk.n[key] >= need) ? ' full' : '') + '"><i style="width:' + (lv ? (full ? 100 : Math.min(100, sk.n[key] / need * 100)) : 0) + '%"></i><span>' + (lv ? (full ? '최대' : sk.n[key] + ' / ' + need) : '미획득') + '</span></div>' +
        '<b class="cname gname g' + d.grade + '">' + d.name + '</b><span class="clv">' + (lv ? 'Lv.' + lv : gname(d.grade)) + '</span></div>';
    });
    h += '</div>';
    h += charNote('skill', '갖고만 있어도 공격력이 올라요. 겹친 스킬은 레벨업 재료예요.');
    return h;
  }
  function openSkill(key) {
    const render = () => {
      const d = D.SKILLS[key], sk = S().skills, lv = sk.lv[key], eqd = sk.slots.indexOf(key) >= 0;
      let body = '<div class="idetail">' + skillCell(key, { cls: 'lg', box: 40, forceOwn: true }) + '<div><h4 class="gname g' + d.grade + '">' + d.name + (lv ? ' Lv.' + lv : '') + '</h4><p>' + gtag(d.grade) + ' 액티브 스킬</p></div></div>' +
        '<p class="mtext" style="text-align:left">' + d.desc + '</p><div class="statbox"><div>효과<b>' + skillDesc(key) + '</b></div>' +
        '<div>보유 효과: 공격력<b>+' + U.pct(D.SKILL_OWN[d.grade] * Math.max(1, lv)) + (lv && lv < D.SKILL_MAX_LV ? ' <u>▶ +' + U.pct(D.SKILL_OWN[d.grade] * (lv + 1)) + '</u>' : '') + '</b></div>' +
        (lv ? '<div>레벨업 재료<b>' + sk.n[key] + ' / ' + D.skillNeed(lv) + '</b></div>' : '') + '</div>';
      if (lv && lv < D.SKILL_MAX_LV && G.unlocked(D.DUNGEONS.tome.unlock)) {
        const c = D.scrollCost(key), full = sk.n[key] >= D.skillNeed(lv);
        body += '<div class="row scrollrow"><div class="slot t-purple">' + ibox('ic_sscroll', 30) + '</div><div class="rinfo"><div class="rname">스킬 두루마리<span class="lv">보유 ' + U.comma(S().scroll) + '</span></div><div class="rsub">' + c + '개로 재료 1개를 채워요</div></div>' +
          '<button class="btn green sm' + (!full && S().scroll >= c ? '' : ' cant') + '" data-act="skillScroll" data-arg="' + key + '" data-hold="1">재료 +1</button></div>';
      }
      let foot;
      if (!lv) foot = '<button class="btn gray" data-act="close">확인</button>';
      else foot = (eqd ? '<button class="btn gray" data-act="skillUnequip" data-arg="' + key + '">해제</button>' : '<button class="btn green" data-act="skillEquip" data-arg="' + key + '">장착</button>') +
        '<button class="btn gold' + (A.skillCanLevel(key) ? '' : ' cant') + '" data-act="skillUp" data-arg="' + key + '">레벨업</button>';
      return { body, foot };
    };
    const r = render();
    UI.modal({ key: 'skill', title: '스킬 정보', body: r.body, foot: r.foot, render: () => { const x = render(); $('mbody').innerHTML = x.body; $('mfoot').innerHTML = x.foot; } });
  }

  // ============================================================ 패널: 동료
  /** 각성 별: 픽셀 별 5칸 중 st칸이 빛난다 */
  function starsHtml(st) { let h = '<i class="stars">'; for (let i = 0; i < 5; i++) h += '<b' + (i < st ? ' class="on"' : '') + '></b>'; return h + '</i>'; }
  function allyCell(key, opt) {
    opt = opt || {};
    const d = D.ALLIES[key], lv = S().allies.lv[key];
    const st = lv ? D.allyStars(lv) : 0;
    return '<div class="cell sq g' + d.grade + (lv || opt.forceOwn ? '' : ' locked') + (opt.cls ? ' ' + opt.cls : '') + '"' + (opt.style ? ' style="' + opt.style + '"' : '') + (st ? ' data-star="' + st + '"' : '') + '>' + ibox(G.allySkin(key) + '_idle_f0', opt.box || 44) + (opt.isNew ? '<i class="newb">신규</i>' : '') + (st ? starsHtml(st) : '') + '</div>';
  }
  function renderAlly() {
    const s = S(), al = s.allies, open = G.allySlotsOpen();
    let h = '<div class="tabs"><button class="tab' + (UI.sub.ally !== 'pet' ? ' on' : '') + '" data-act="sub" data-arg="ally:ally">동료</button>' +
      '<button class="tab' + (UI.sub.ally === 'pet' ? ' on' : '') + '" data-act="sub" data-arg="ally:pet">펫<i class="dot' + (petDot() ? ' on' : '') + '"></i></button></div>';
    if (UI.sub.ally === 'pet') return h + renderPets();
    { const d = G.duty(); if (d) h += charLine(d, D.DUTY.line[d] + '<em>오늘의 당번: 피해 +' + U.pct(D.DUTY.pct) + '</em>', 'duty'); }
    h += '<div class="slotrow"><div class="lbl">출전<br>동료</div>';
    for (let i = 0; i < 3; i++) {
      if (i >= open) h += '<div class="eslot locked">' + lockMark(D.ALLY_SLOT_UNLOCK[i]) + '</div>';
      else if (al.slots[i]) h += '<div class="eslot">' + ibox(G.allySkin(al.slots[i]) + '_idle_f0', 40) + '</div>';
      else h += '<div class="eslot empty"></div>';
    }
    h += '</div>';
    const syn = G.C.syn;
    h += '<button class="synrow' + (syn.length ? ' on' : '') + '" data-act="synergy"><b>시너지 ' + syn.length + '개</b><span>' +
      (syn.length ? syn.map((y) => y.name + ' <em>' + y.label + ' +' + U.pct(y.v) + '</em>').join(', ') : '짝을 맞춰 출전하면 발동') + '</span><i>목록</i></button>';
    h += bulkRow(D.ALLY_ORDER.some(A.allyCanLevel) && 'allyUpAll', fillPick('ally').length && 'allyFill', '자동 출전');
    h += '<div class="cgrid">';
    D.ALLY_ORDER.slice().sort((a, b) => (!!al.lv[b] - !!al.lv[a]) || (D.ALLIES[b].grade - D.ALLIES[a].grade)).forEach((key) => {
      const d = D.ALLIES[key], lv = al.lv[key], out = al.slots.indexOf(key) >= 0, st = lv ? D.allyStars(lv) : 0;
      const need = D.allyNeed(Math.max(1, lv)), full = lv >= D.ALLY_MAX_LV;
      h += '<div class="ccard g' + d.grade + (lv ? '' : ' locked') + (out ? ' eq' : '') + (A.allyCanLevel(key) ? ' up' : '') + '" data-act="allySel" data-arg="' + key + '">' +
        '<div class="cicon">' + ibox(G.allySkin(key) + '_idle_f0', 48) + (st ? starsHtml(st) : '') + (lv ? '<button class="cbadge" data-act="' + (out ? 'allyRecall' : 'allyDeploy') + '" data-arg="' + key + '">' + (out ? '−' : '+') + '</button>' : '') + '</div>' +
        '<div class="cbar' + (full || (lv && al.n[key] >= need) ? ' full' : '') + '"><i style="width:' + (lv ? (full ? 100 : Math.min(100, al.n[key] / need * 100)) : 0) + '%"></i><span>' + (lv ? (full ? '최대' : al.n[key] + ' / ' + need) : '미획득') + '</span></div>' +
        '<b class="cname gname g' + d.grade + '">' + d.name + '</b><span class="clv">' + (lv ? 'Lv.' + lv : gname(d.grade)) + '</span></div>';
    });
    h += '</div>';
    h += charNote('ally', '출전하지 않아도 보유 효과는 들어가요.');
    return h;
  }

  function openSynergy() {
    G.count('synView');
    const al = S().allies, act = G.C.syn;
    let h = '<p class="attsub">짝이 함께 출전하면 발동해요. 지금 <b>' + act.length + '개</b></p>';
    D.SYNERGY.forEach((y) => {
      const on = act.indexOf(y) >= 0;
      h += '<div class="row syn' + (on ? ' on' : '') + '"><div class="synpair">' + y.need.map((k) => '<span class="' + (al.lv[k] ? (al.slots.indexOf(k) >= 0 ? 'out' : '') : 'none') + '">' + ibox(G.allySkin(k) + '_idle_f0', 32) + '</span>').join('') + '</div>' +
        '<div class="rinfo"><div class="rname">' + y.name + (on ? '<span class="lv">발동 중</span>' : '') + '</div><div class="rsub">' + y.need.map((k) => D.ALLIES[k].name).join(' + ') + ': ' + y.label + ' <b>+' + U.pct(y.v) + '</b></div></div></div>';
    });
    UI.modal({ key: 'synergy', title: '시너지', body: h, foot: '<button class="btn gray" data-act="close">닫기</button>' });
  }
  /** 모습이 바뀌는 순간: 옛 모습이 빛에 싸였다가 새 모습으로 바뀐다 (승급 장면과 같은 방식) */
  function lookScene(o) {
    UI.modal({ key: 'lookup', title: o.title, silent: true, onClose: o.back || null,
      body: '<div class="rays rkup" style="--au:' + (o.au || '255,220,140') + '"><div class="rkold">' + spr(o.from, o.sc || 3) + '</div><i class="rkflash"></i><div class="rknew">' + spr(o.to, o.sc || 3) + '</div></div><p class="mtext">' + o.text + '</p>',
      foot: '<button class="btn gold" data-act="close">' + (o.ok || '멋져요!') + '</button>' });
    sfx('rebirth'); setTimeout(() => { if (UI.modalKey === 'lookup') { sfx('equip'); B.confetti(40); } }, 900);
  }
  /** 동료 정보 창의 한마디. 누를 때마다 다른 말로 바뀐다 */
  const talkNow = {};
  function allyTalkLine(key, next) {
    const t = D.ALLIES[key].talk, pool = [t.hi].concat(t.idle);
    if (G.duty() === key) pool.push(D.DUTY.line[key]);
    if (next || !talkNow[key]) { let x; do { x = U.pick(pool); } while (pool.length > 1 && x === talkNow[key]); talkNow[key] = x; }
    return talkNow[key];
  }
  function openAlly(key) {
    const render = () => {
      const d = D.ALLIES[key], al = S().allies, lv = al.lv[key], out = al.slots.indexOf(key) >= 0, st = lv ? D.allyStars(lv) : 0;
      let body = '<div class="idetail">' + allyCell(key, { cls: 'lg', box: 44, forceOwn: true }) + '<div><h4 class="gname g' + d.grade + '">' + d.name + (lv ? ' Lv.' + lv : '') + '</h4><p>' + gtag(d.grade) + ' ' + d.title + ' ' + d.char + '</p><p class="habit">버릇: ' + D.ALLY_HABIT[key] + '</p></div></div>' +
        (lv ? '<button class="atalk" data-act="allyTalk" data-arg="' + key + '">' + (G.duty() === key ? '<em>오늘의 당번</em>' : '') + esc(allyTalkLine(key)) + '</button>' : '') +
        '<div class="statbox"><div>피해<b>' + U.pct(G.allyPct(key, Math.max(1, lv))) + ' / ' + d.interval + '초</b></div>' +
        '<div>보유 ' + D.ALLY_OWN_LABEL[d.own.k] + '<b>+' + U.pct(d.own.v * Math.max(1, lv)) + '</b></div>' +
        '<div>필살기: ' + D.ALLY_ULT[key].name + '<b>' + (st ? D.ALLY_ULT[key].cd + '초마다' : '★1(Lv.5)부터') + '</b></div>' +
        '<div>각성<b>' + (st ? '★' + st : '없음') + (lv && st < 5 ? ', 다음 Lv.' + D.ALLY_STAR_LV[st] : '') + '</b></div>' +
        (lv ? '<div>레벨업 재료<b>' + al.n[key] + ' / ' + D.allyNeed(lv) + '</b></div>' : '') + '</div>';
      {
        const tr = G.allyTier(key), nm = D.ALLY_LOOK[key];
        body += '<div class="row outfit"><div class="outpair">' + D.ALLY_LOOK_STARS.map((n, i) => '<span class="' + (tr === i + 1 ? 'on' : tr > i ? '' : 'none') + '">' + ibox(G.allySkin(key, i + 1) + '_idle_f0', 32) + '</span>').join('') + '</div>' +
          '<div class="rinfo"><div class="rname">각성 외형</div><div class="rsub">' + (tr >= 3 ? '장비를 모두 갖췄어요' : '★' + D.ALLY_LOOK_STARS[tr] + '에 ' + U.josa(nm[tr], '이/가') + ' 생겨요') + '</div></div></div>';
      }
      if (lv) {
        const can = lv >= D.ALLY_SKIN_LV, alt = !!S().skin.ally[key] && can;
        body += '<div class="row outfit"><div class="outpair"><span class="' + (alt ? '' : 'on') + '">' + ibox(key + '_idle_f0', 32) + '</span><span class="' + (alt ? 'on' : '') + (can ? '' : ' none') + '">' + ibox(key + '_alt_idle_f0', 32) + '</span></div>' +
          '<div class="rinfo"><div class="rname">외형</div><div class="rsub">' + (can ? (alt ? '다른 색 옷을 입는 중' : '기본 옷을 입는 중') : 'Lv.' + D.ALLY_SKIN_LV + '에 다른 색 옷이 열려요') + '</div></div>' +
          '<button class="btn gray sm' + (can ? '' : ' cant') + '" data-act="allySkin" data-arg="' + key + '">갈아입기</button></div>';
      }
      const foot = !lv ? '<button class="btn gray" data-act="close">확인</button>'
        : (out ? '<button class="btn gray" data-act="allyRecall" data-arg="' + key + '">휴식</button>' : '<button class="btn green" data-act="allyDeploy" data-arg="' + key + '">출전</button>') +
          '<button class="btn gold' + (A.allyCanLevel(key) ? '' : ' cant') + '" data-act="allyUp" data-arg="' + key + '">레벨업</button>';
      return { body, foot };
    };
    const r = render();
    UI.modal({ key: 'ally', title: '동료 정보', body: r.body, foot: r.foot, render: () => { const x = render(); $('mbody').innerHTML = x.body; $('mfoot').innerHTML = x.foot; } });
  }

  // ============================================================ 펫
  const petDot = () => D.PET_ORDER.some((k) => !S().pets.lv[k] && G.unlocked(D.PETS[k].unlock) && S().gem >= D.PETS[k].gem);
  function petBonus(k, lv) { return D.PETS[k].label + ' +' + U.pct(G.petValue(k, lv)); }
  function renderPets() {
    const s = S(), eq = s.pets.eq;
    let h = '';
    if (eq) {
      const p = D.PETS[eq];
      h += '<div class="rbhero pethero"><div class="rbglow">' + spr(G.petSprite(eq), 3) + '</div><div class="rbtitle">' + p.name + ' <b>Lv.' + s.pets.lv[eq] + '</b></div><p>함께 다니는 중: ' + petBonus(eq) + '<br>' + (G.petTier(eq) >= 3 ? '장식을 모두 갖췄어요' : 'Lv.' + D.PET_LOOK_LV[G.petTier(eq)] + '에 ' + U.josa(D.PET_LOOK[eq][G.petTier(eq)], '이/가') + ' 생겨요') + '</p></div>';
    }
    D.PET_ORDER.forEach((k) => {
      const p = D.PETS[k], lv = s.pets.lv[k], locked = !G.unlocked(p.unlock), max = lv >= D.PET_MAX_LV;
      h += '<div class="row acard pet' + (lv ? '' : ' locked') + '"><div class="slot t-' + ({ gold: 'yellow', hp: 'green', idle: 'orange', exp: 'blue', atk: 'red', critD: 'purple' }[p.bonus]) + '">' + ibox(G.petSprite(k), 40, 2) + '</div>' +
        '<div class="rinfo"><div class="rname">' + p.name + (lv ? '<span class="lv">Lv.' + lv + '</span>' : '') + '<small>' + p.kind + '</small></div>' +
        '<div class="rsub habit">' + D.PET_HABIT[k] + '</div>' +
        '<div class="rsub">' + (lv ? petBonus(k) + (max ? '' : ' <u>▶ +' + U.pct(G.petValue(k, lv + 1)) + '</u>') : locked ? lockTag(p.unlock) : petBonus(k, 1)) + '</div></div>';
      if (!lv) h += '<button class="btn' + (locked ? ' max' : cant('gem', p.gem)) + '" data-act="petAdopt" data-arg="' + k + '"' + (p.gem ? need('gem', p.gem) : '') + '>' + (locked ? '잠김' : p.gem ? '<small>데려오기</small>' + cost('ic_gem', p.gem) : '<small>데려오기</small>무료') + '</button>';
      else {
        h += '<div class="btns">' + (eq === k ? '<button class="btn max">동행 중</button>' : '<button class="btn gray" data-act="petEquip" data-arg="' + k + '">데리고 가기</button>') +
          (max ? '<button class="btn max">최대</button>' : '<button class="btn green' + cant('gold', G.petCost(k)) + '" data-act="petUp" data-arg="' + k + '" data-hold="1"' + need('gold', G.petCost(k)) + '>레벨업' + cost('ic_gold', G.petCost(k)) + '</button>') + '</div>';
      }
      h += '</div>';
    });
    h += charNote('pet', '펫은 한 마리만 데리고 다닐 수 있어요.');
    return h;
  }

  // ============================================================ 패널: 던전
  function rewardLine(r) {
    let h = '';
    if (r.gold) h += '<span>' + sico('ic_gold') + U.fmt(r.gold) + '</span>';
    if (r.gem) h += '<span>' + sico('ic_gem') + U.fmt(r.gem) + '</span>';
    if (r.stone) h += '<span>' + sico('ic_stone') + U.fmt(r.stone) + '</span>';
    if (r.scroll) h += '<span>' + sico('ic_sscroll') + U.fmt(r.scroll) + '</span>';
    if (r.relic) h += '<span class="rlt">유물 ' + r.relic + '</span>';
    return h;
  }
  /** 던전 카드의 보상 표시: 작은 아이콘 + 이름 */
  const RW_NAME = { ic_gold: '골드', ic_gem: '다이아', ic_stone: '강화석', ic_sscroll: '두루마리', relic: '유물' };
  const rwChip = (list) => '<span class="rwico">' + list.map((i) => '<span>' + (SMALL[i] ? sico(i) : '<i class="rlico">' + ibox(i === 'relic' ? 'ic_rl_horn' : i, 16) + '</i>') + RW_NAME[i] + '</span>').join('') + '</span>';
  /** 토벌, 보스 러시 카드: 밖에는 보상 종류만, 자세한 건 눌러서 창으로 */
  function weekCard(k) {
    const s = S(), raid = k === 'raid', def = D.DUNGEONS[k], open = G.unlocked(def.unlock), keys = s.dg[k].keys;
    if (raid) G.raidWeek(); else G.rushWeek();
    const icons = rwChip(raid ? ['ic_gem', 'relic'] : ['ic_gem', 'ic_stone']);
    let h = '<div class="dcard raid' + (raid ? '' : ' rush') + (open ? '' : ' locked') + '"><div class="dbody">' + sumArt(raid ? 'raid' : 'rush') +
      '<div class="rinfo"><div class="dname">' + def.name + newTag(k) + '</div>';
    // 이번 주 단계 보상을 다 받았으면 횟수 대신 완료 표시. 판을 돌면 던전 입장(러시는 보스 처치도)으로 세지만 다른 던전과 보스전으로 채워지므로 권하지 않는다.
    // 창의 시작 버튼(회색)으로는 들어갈 수 있다
    if (open) h += '<div class="meta">' + icons + (G.weekDone(k) ? '<span class="keys">이번 주 완료</span>' : keyTag(keys)) + '</div>';
    h += '</div>';
    if (open) h += '<div class="btns"><button class="btn red" data-act="weekInfo" data-arg="' + k + '">' + (raid ? '토벌' : '도전') + '</button></div>';
    return h + '</div>' + (!open || keys > 0 || G.weekDone(k) ? '' : G.Ads.btn('key', k, '한 번 더 입장 (오늘 ' + G.Ads.left('key') + '번)', 'wide')) + (open ? '' : lockOver(D.stageLabel(def.unlock) + ' 클리어 시 열림')) + '</div>';
  }
  /** 토벌, 보스 러시 자세히: 다음 보상, 단계별 보상, 입장. 자정에 입장 횟수와 주간 보상이 바뀌면 다시 그린다 (render) */
  function openWeek(k) {
    const render = () => {
      const s = S(), raid = k === 'raid', def = D.DUNGEONS[k], keys = s.dg[k].keys;
      if (raid) G.raidWeek(); else G.rushWeek();
      const body = '<div class="wkhead">' + ibox(raid ? G.raidBoss() + '_idle_f0' : def.icon, 54) + '<div><b>' + (raid ? D.MOBS[G.raidBoss()].name : def.name) + '</b>' +
        '<span>' + (raid ? def.time + '초 동안 준 피해가 점수' : def.time + '초 안에 보스를 연달아 처치') + '</span></div></div>' + nextGoal(k) +
        '<div class="gridhead wkgrid"><b>주간 보상</b><span>초기화까지 ' + untilWeek() + '</span></div>' + weekTiers(k);
      // 이번 주 보상을 다 받았으면 시작 버튼은 회색 (카드의 '이번 주 완료', 결과 창에 '한 번 더'가 없는 것과 맞춘다). 누르면 들어갈 수는 있다
      const foot = '<button class="btn gray" data-act="close">닫기</button>' +
        '<button class="btn ' + (G.weekDone(k) ? 'gray' : 'red') + (keys > 0 ? '' : ' cant') + '" data-act="dgEnter" data-arg="' + k + '"><small>' + keyText(keys) + '</small><b>' + (raid ? '토벌 시작' : '도전 시작') + '</b></button>';
      return { body, foot };
    };
    const x = render();
    UI.modal({ key: 'week', title: D.DUNGEONS[k].name, body: x.body, foot: x.foot, render: () => { const y = render(); $('mbody').innerHTML = y.body; $('mfoot').innerHTML = y.foot; } });
  }
  /** 일반 던전 카드: 보상은 종류만 그림으로 */
  const DG_ICONS = { gold: ['ic_gold'], stone: ['ic_stone'], tome: ['ic_sscroll'], tower: ['ic_gem', 'ic_stone', 'relic'] };
  const dgIcons = (k) => rwChip(DG_ICONS[k]);
  const DG_RULE = { gold: '황금 미믹을 모두 처치', stone: '광산 골렘 처치', tome: '서고 사서 처치', tower: '층마다 수호자 처치' };
  /** 일반 던전 자세히: 다음 단계 보상, 소탕 보상, 입장과 소탕 */
  function openDungeon(k) {
    const render = () => {
      const def = D.DUNGEONS[k], st = S().dg[k], next = st.lv + 1, tower = k === 'tower';
      const rw = (lv) => { const r = D.dungeonReward(k, lv); if (r.gold) r.gold = Math.floor(r.gold * G.C.goldMul); if (tower) r.relic = 2; return rewardLine(r); };
      const lbl = (lv) => (tower ? lv + '층' : 'Lv.' + lv);
      let body = '<div class="wkhead">' + ibox(def.icon, 54) + '<div><b>' + def.name + '</b><span>' + def.time + '초 안에 ' + DG_RULE[k] + '</span></div></div>' +
        '<div class="gridhead wkgrid"><b>보상</b>' + (def.keys ? '<span>' + keyText(st.keys) + '</span>' : '') + '</div>' +
        '<div class="row tier now"><div class="rinfo"><div class="rname">' + (tower ? '다음 층' : '다음 단계') + ' <span class="lv">' + lbl(next) + '</span></div><div class="meta">' + rw(next) + '</div></div></div>';
      if (def.keys && st.lv > 0) body += '<div class="row tier"><div class="rinfo"><div class="rname">소탕 <span class="lv">' + lbl(st.lv) + '</span></div><div class="meta">' + rw(st.lv) + '</div></div></div>';
      const can = !def.keys || st.keys > 0;
      const foot = '<button class="btn gray" data-act="close">닫기</button>' +
        (def.keys ? '<button class="btn gray' + (st.lv > 0 && st.keys > 0 ? '' : ' cant') + '" data-act="dgSweep" data-arg="' + k + '">소탕</button>' : '') +
        '<button class="btn red' + (can ? '' : ' cant') + '" data-act="dgEnter" data-arg="' + k + '">' + (tower ? '도전' : '입장') + '</button>';
      return { body, foot };
    };
    const x = render();
    UI.modal({ key: 'dg', title: D.DUNGEONS[k].name, body: x.body, foot: x.foot, render: () => { const y = render(); $('mbody').innerHTML = y.body; $('mfoot').innerHTML = y.foot; } });
  }
  /** 지금 바로 소탕할 수 있는 횟수 (한 번 이상 클리어했고 입장 횟수가 남은 던전) */
  function sweepLeft() { const s = S(); return D.DUNGEON_ORDER.reduce((n, k) => n + (D.DUNGEONS[k].keys && s.dg[k].lv > 0 && G.unlocked(D.DUNGEONS[k].unlock) ? s.dg[k].keys : 0), 0); }
  /** 일반 던전 카드 */
  function dgCard(k) {
    const def = D.DUNGEONS[k], st = S().dg[k], unlocked = G.unlocked(def.unlock), next = st.lv + 1;
    const tap = unlocked ? ' data-act="dgInfo" data-arg="' + k + '"' : '';
    let h = '<div class="dcard k-' + k + (unlocked ? '' : ' locked') + '"><div class="dbody">' + sumArt(k, tap) +
      '<div class="rinfo"' + tap + '><div class="dname">' + def.name + newTag(k) + (unlocked ? '<small>' + (k === 'tower' ? next + '층' : 'Lv.' + next) + '</small>' : '') + '</div>';
    if (unlocked) {
      h += '<div class="meta">' + dgIcons(k) + (def.keys ? keyTag(st.keys) : '') + '</div>';
    }
    h += '</div>';
    if (unlocked) {
      const can = !def.keys || st.keys > 0;
      h += '<div class="btns"><button class="btn red' + (can ? '' : ' cant') + '" data-act="dgEnter" data-arg="' + k + '">' + (k === 'tower' ? '도전' : '입장') + '</button>';
      if (def.keys) h += '<button class="btn gray' + (st.lv > 0 && st.keys > 0 ? '' : ' cant') + '" data-act="dgSweep" data-arg="' + k + '">소탕</button>';
      if (k === 'tower') h += '<button class="btn gray" data-act="climb">연속 등반</button>';
      h += '</div>';
    }
    return h + '</div>' + (unlocked && def.keys && st.keys <= 0 ? G.Ads.btn('key', k, '한 번 더 입장 (오늘 ' + G.Ads.left('key') + '번)', 'wide') : '') + (unlocked ? '' : lockOver(D.stageLabel(def.unlock) + ' 클리어 시 열림')) + '</div>';
  }
  function renderDungeon() {
    let h = '';
    const sw = sweepLeft();
    if (sw >= 2) h += '<button class="btn gold wide" data-act="sweepAll">모두 소탕 ' + sw + '회</button>';
    // 들어갈 수 있는 던전을 먼저, 잠긴 던전은 맨 아래로 (저마다의 순서는 그대로)
    const all = ['raid', 'rush'].concat(D.DUNGEON_ORDER), open = (k) => G.unlocked(D.DUNGEONS[k].unlock);
    all.filter(open).concat(all.filter((k) => !open(k))).forEach((k) => { h += k === 'raid' || k === 'rush' ? weekCard(k) : dgCard(k); });
    h += charNote('dungeon', '실패하면 입장 횟수가 줄지 않아요. 소탕은 최고 단계 보상을 바로 줘요.');
    return h;
  }

  // ============================================================ 패널: 소환
  function renderSummon() {
    let h = '<div class="tabs"><button class="tab' + (UI.sub.summon !== 'shop' && UI.sub.summon !== 'col' ? ' on' : '') + '" data-act="sub" data-arg="summon:sum">소환<i class="dot' + (sumDot() ? ' on' : '') + '"></i></button>' +
      '<button class="tab' + (UI.sub.summon === 'shop' ? ' on' : '') + '" data-act="sub" data-arg="summon:shop">상점<i class="dot' + (shopFree() ? ' on' : '') + '"></i></button>' +
      '<button class="tab' + (UI.sub.summon === 'col' ? ' on' : '') + '" data-act="sub" data-arg="summon:col">도감<i class="dot' + (G.colClaimable() ? ' on' : '') + '"></i></button></div>';
    if (UI.sub.summon === 'shop') return h + renderShop();
    if (UI.sub.summon === 'col') return h + renderCollection();
    D.SUMMON_ORDER.forEach((k) => {
      const def = D.SUMMON[k], unlocked = G.unlocked(def.unlock), p = G.summonProgress(k);
      h += '<div class="dcard k-' + k + (unlocked ? '' : ' locked') + '"><div class="dbody">' + sumArt(k) +
        '<div class="rinfo"><div class="dname">' + def.name + (unlocked ? '<small>Lv.' + p.lv + '</small>' : '') + '</div>' +
        '<p>' + (unlocked ? (G.pityLeft(k) > 0 ? '<span class="pity">' + (G.pityLeft(k) === 1 ? '다음 소환은 ' + gname(D.SUMMON_PITY[k].grade) + ' 등급 확정' : G.pityLeft(k) + '회 안에 ' + gname(D.SUMMON_PITY[k].grade) + ' 등급 확정') + '</span>' : '') : '') + '</p>' +
        (unlocked ? '<div class="sumlv">' + prog(p.cur, p.need, p.max ? '최대' : p.cur + ' / ' + p.need) + '<button class="linkbtn" data-act="rates" data-arg="' + k + '">확률표</button></div>' : '') + '</div></div>';
      if (unlocked) {
        h += '<div class="sumbtns">';
        D.SUMMON_COUNTS.forEach((n) => {
          const c = D.SUMMON_COST[n];
          h += '<button class="btn' + (n === 35 ? ' gold' : n === 100 ? ' green' : '') + cant('gem', c) + '" data-act="summon" data-arg="' + k + ':' + n + '"' + need('gem', c) + '><small>' + n + '회 소환</small>' + cost('ic_gem', c) + '</button>';
        });
        h += '</div>' + G.Ads.btn('summon', k, '11회 무료 소환 (오늘 ' + G.Ads.left('summon') + '번)', 'wide');
      }
      h += (unlocked ? '' : lockOver(D.stageLabel(def.unlock) + ' 클리어 시 열림')) + '</div>';
    });
    h += charNote('summon', '많이 소환할수록 좋은 등급이 잘 나와요.');
    return h;
  }
  /** 소환 카드 그림: 빛이 도는 배경 위에 여러 그림을 겹쳐 놓는다 */
  function sumArt(k, tap) {
    const at = (name, sc, x, y, cls) => { const f = globalThis.ATLAS.f[name]; return f ? '<i class="spr' + (cls ? ' ' + cls : '') + '" style="' + sprStyle(f, sc) + (x == null ? '' : ';left:' + x + 'px;top:' + y + 'px') + '"></i>' : ''; };
    let h = '';
    if (k === 'gear') h = at('ic_armor_22', 1, -2, 28, 'sback') + at('ic_acc_22', 1, 34, 28, 'sback') + at('weapon_19', 2, 20, 4, 'sfront');
    else if (k === 'skill') h = at('ic_book', 1, 16, 16, 'sfront') + '<span class="sorbit">' + at('ic_sk_fireball', 0.5) + at('ic_sk_icicle', 0.5) + at('ic_sk_chain', 0.5) + '</span>';
    else if (k === 'ally') h = at('wizzard_m_idle_f0', 1.25, 0, 16, 'sback') + at('lizard_m_idle_f0', 1.25, 41, 16, 'sback') + at('elf_f_idle_f0', 1.75, 16, 9, 'sfront');
    // 던전: 그 던전의 몬스터와 보상을 겹쳐서
    else if (k === 'gold') h = at('ic_ingot', 1, 2, 48, 'sback') + at('ic_ingot', 1, 42, 48, 'sback') + at('ic_coin_s', 1, 6, 30, 'sback') + at('ic_coin_s', 1, 50, 26, 'sback') + at('mimic_f0', 2, 14, 18, 'sfront');
    else if (k === 'stone') h = at('ic_stone', 1, 2, 47, 'sback') + at('ic_stone', 1, 47, 47, 'sback') + at('ogre_gold_idle_f0', 1.5, 6, 6, 'sfront');
    else if (k === 'tower') h = at('ic_dg_tower', 1.5, 8, 4, 'sfront') + at('ic_gem_s', 1.5, 42, 44, 'sback');
    else if (k === 'raid') h = at(G.raidBoss() + '_idle_f0', 1.5, 6, 2, 'sfront');
    else if (k === 'rush') h = at('ogre_red_idle_f0', 1.5, 6, 6, 'sfront');
    else if (k === 'tome') h = at('ic_sscroll', 0.5, 0, 46, 'sback') + at('ic_book', 0.5, 48, 46, 'sback') + at('big_zombie_dark_idle_f0', 1.25, 11, 10, 'sfront');
    return '<div class="art sumart sa-' + k + '"' + (tap || '') + '><i class="sarays"></i>' + h + '<i class="saspark"></i></div>';
  }
  // ============================================================ 도감
  function colIcons(k) {
    const s = S();
    if (k === 'skill') return D.SKILL_ORDER.map((key) => skillCell(key, { cls: 'mini', box: 28 }).replace('cell sq skill', 'cell mini skill')).join('');
    if (k === 'ally') return D.ALLY_ORDER.map((key) => allyCell(key, { cls: 'mini', box: 30 }).replace('cell sq', 'cell')).join('');
    let h = '';
    for (let i = 0; i < 24; i++) h += gearCell(k, i, { bare: true, fit: true, cls: 'mini', box: 28 });
    void s;
    return h;
  }
  function renderCollection() {
    // 종류별 메뉴로 나눠 한 번에 하나만 (한 화면에 다 들어오게): 무기, 방어구, 장신구, 스킬, 동료
    if (!D.COL.some((c) => c.k === UI.colTab)) { const r = D.COL.find((c) => G.colState(c).ready); UI.colTab = r ? r.k : D.COL[0].k; }
    let h = '<div class="coltabs">' + D.COL.map((c) => '<button class="ctab' + (c.k === UI.colTab ? ' on' : '') + '" data-act="colTab" data-arg="' + c.k + '">' + c.name.replace(' 도감', '') +
      '<i class="dot' + (G.colState(c).ready ? ' on' : '') + '"></i></button>').join('') + '</div>';
    const c = D.COL.find((x) => x.k === UI.colTab), st = G.colState(c), lab = c.label.replace(' 획득', '');
    h += '<div class="dcard colcard"><div class="colhead"><b>' + st.have + ' / ' + st.total + '</b><div class="pbar"><i style="width:' + Math.floor(st.have / st.total * 100) + '%"></i></div>' +
      '<span>' + lab + ' <em>+' + Math.round(st.got * D.COL_BONUS * 100) + '%</em></span></div>' +
      '<div class="colgrid' + (st.total <= 12 ? ' few' : '') + '">' + colIcons(c.k) + '</div><div class="colsteps">';
    st.goals.forEach((g, i) => {
      const done = i < st.got, ready = i === st.got && st.have >= g;
      h += '<button class="colstep' + (done ? ' done' : ready ? ' ready' : '') + '"' + (ready ? ' data-act="colClaim" data-arg="' + c.k + '"' : '') + '>' +
        '<em>' + Math.round(D.COL_STEPS[i] * 100) + '%<span>' + (done ? '받음' : sico('ic_gem') + D.COL_GEM[i]) + '</span></em><b>' + lab + ' +' + Math.round(D.COL_BONUS * 100) + '%</b></button>';
    });
    return h + '</div></div>';
  }

  // ============================================================ 상점
  const shopFree = () => G.shopBought('free') < 1;
  /** 소환 점: 오늘 일일 미션 '소환 11회'를 아직 못 채웠고 11회 소환할 다이아가 있을 때 (그 미션이 없으면 다이아만 본다) */
  function sumDot() { const s = S(), m = D.DAILY.find((x) => x.k === 'summon'); return s.gem >= D.SUMMON_COST[11] && (!m || (s.daily.c.summon || 0) < m.n); }
  function renderShop() {
    const s = S();
    let h = '';
    D.SHOP.forEach((it) => {
      const locked = it.unlock && !G.unlocked(it.unlock), n = G.shopBought(it.k), sold = n >= it.limit, p = G.shopPrice(it);
      let give = it.give.gem ? sico('ic_gem') + U.comma(it.give.gem) : it.give.stone ? sico('ic_stone') + U.comma(it.give.stone) : it.give.goldMin ? sico('ic_gold') + U.fmt(G.goldMinutes(it.give.goldMin)) : '입장 +' + it.give.keys;
      h += '<div class="row shop' + (sold || locked ? ' sold' : '') + '"><div class="slot t-' + ({ free: 'blue', gold: 'yellow', stone: 'teal', trade: 'orange', key: 'purple' }[it.k]) + '">' + ibox(it.icon, 32) + '</div>' +
        '<div class="rinfo"><div class="rname">' + it.name + '<span class="lv">' + (locked ? '잠김' : '오늘 ' + n + '/' + it.limit) + '</span></div>' +
        '<div class="rsub">' + (locked ? lockTag(it.unlock) : it.desc) + '</div><div class="rval sgive">' + give + '</div></div>';
      if (locked) h += '<button class="btn max">잠김</button>';
      else if (sold) h += '<button class="btn max">매진</button>';
      else if (!p) h += '<button class="btn gold" data-act="shopBuy" data-arg="' + it.k + '">무료</button>';
      else h += '<button class="btn' + (p.cur === 'gold' ? ' green' : '') + cant(p.cur, p.n) + '" data-act="shopBuy" data-arg="' + it.k + '"' + need(p.cur, p.n) + '><small>구매</small>' + cost(p.cur === 'gem' ? 'ic_gem' : 'ic_gold', p.n) + '</button>';
      h += '</div>';
    });
    h += '<div class="gridhead"><b>프리미엄</b></div>';
    D.IAP_ORDER.forEach((k) => {
      const it = D.IAP[k], own = G.owns(k) && !it.timed;
      h += '<div class="row shop iap' + (own ? ' sold' : '') + '"><div class="slot t-orange">' + ibox(it.icon, 32) + '</div>' +
        '<div class="rinfo"><div class="rname">' + it.name + '<span class="lv">' + (it.timed ? (G.monthLeft() ? G.monthLeft() + '일 남음' : it.days + '일') : '한 번 구매') + '</span></div><div class="rsub">' + it.desc + '</div></div>' +
        (own ? '<button class="btn max">보유 중</button>' : '<button class="btn gold" data-act="iapBuy" data-arg="' + k + '"><small>구매</small><b>' + U.comma(it.price) + '원</b></button>') + '</div>';
    });
    h += '<p class="note">구매 한도는 매일 자정에 초기화돼요.<br>골드 자루와 강화석 교환은 지금 스테이지에 맞춰 달라져요.</p>';
    return h;
  }

  /** 주간 보상표: 토벌은 누적 점수, 러시는 최고 마릿수 단계마다 */
  function weekTiers(k) {
    const raid = k === 'raid', T = raid ? D.RAID_TIERS : D.RUSH_TIERS, R = raid ? D.RAID_REWARD : D.RUSH_REWARD, got = S()[k].got;
    let h = '';
    T.forEach((t, i) => {
      const done = i < got;
      h += '<div class="row tier' + (done ? ' done' : i === got ? ' now' : '') + '"><div class="rinfo"><div class="rname">' + (i + 1) + '단계<span class="lv">' + (raid ? '누적 ' + U.comma(t) + '점' : t + '마리') + '</span></div>' +
        '<div class="meta">' + rewardLine(R[i]) + '</div></div>' + (done ? '<span class="tdone">받음</span>' : '') + '</div>';
    });
    return h;
  }
  /** 결과 창: 다음 주간 보상까지 얼마나 남았는지 */
  function nextGoal(k) {
    const raid = k === 'raid', T = raid ? D.RAID_TIERS : D.RUSH_TIERS, R = raid ? D.RAID_REWARD : D.RUSH_REWARD, got = S()[k].got;
    if (got >= T.length) return '<p class="note">이번 주 보상을 모두 받았어요</p>';
    const prev = got ? T[got - 1] : 0, cur = raid ? S().raid.total : S().rush.best;
    return '<div class="nextgoal"><div class="nghead"><b>다음 보상</b><div class="meta">' + rewardLine(R[got]) + '</div></div>' +
      prog(Math.max(0, cur - prev), T[got] - prev, raid ? U.comma(cur) + ' / ' + U.comma(T[got]) + '점' : cur + ' / ' + T[got] + '마리') + '</div>';
  }

  function openRates(kind) {
    const def = D.SUMMON[kind], lv = G.summonLevel(kind);
    const grades = kind === 'ally' ? [2, 3, 4, 5] : (kind === 'skill' ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5]);
    let h = '<table class="rate"><tr><th>Lv</th>' + grades.map((g) => '<th class="gname g' + g + '">' + gname(g) + '</th>').join('') + '</tr>';
    def.rates.forEach((row, i) => {
      h += '<tr' + (i + 1 === lv ? ' class="now"' : '') + '><td>' + (i + 1) + '</td>' + row.map((v) => '<td>' + (v ? v + '%' : '-') + '</td>').join('') + '</tr>';
    });
    h += '</table>';
    if (kind === 'gear') h += '<p class="credits">같은 등급 안의 단계 확률: 4등급 ' + def.tier[0] + '%, 3등급 ' + def.tier[1] + '%, 2등급 ' + def.tier[2] + '%, 1등급 ' + def.tier[3] + '%<br>무기, 방어구, 장신구는 같은 확률로 나와요.</p>';
    { const g = gname(D.SUMMON_PITY[kind].grade); h += '<p class="credits">' + g + ' 등급이 나올 수 있는 소환 레벨부터, ' + D.SUMMON_PITY.n + '회 동안 ' + g + ' 등급 이상이 없으면 다음 한 번은 ' + g + ' 등급 확정이에요. ' + (kind === 'gear' ? '가장 약한 부위로 나와요.' : '아직 없는\u00a0것부터 나와요.') + '</p>'; }
    UI.modal({ key: 'rates', title: def.name + ' 확률표', body: h, foot: '<button class="btn gray" data-act="close">확인</button>' });
  }
  function showSummon(kind, res) {
    const list = res.results;
    let hi = 0, news = 0, h = '<div class="gres' + (list.length > 35 ? ' many' : '') + '">';
    // 많이 뽑았을 때는 같은 것끼리 묶어 등급 높은 순으로 보여 준다
    let show = list;
    const gcount = [0, 0, 0, 0, 0, 0];
    if (list.length > 35) {
      const map = {};
      list.forEach((r) => { const id = r.kind + ':' + (r.kind === 'gear' ? r.type + ':' + r.i : r.key); gcount[r.grade]++; if (map[id]) { map[id].cnt++; map[id].isNew = map[id].isNew || r.isNew; } else map[id] = Object.assign({ cnt: 1 }, r); });
      show = Object.keys(map).map((k) => map[k]).sort((a, b) => (b.grade - a.grade) || (b.cnt - a.cnt));
    }
    const badge = (html, r) => (r.cnt > 1 ? html.replace(/<\/div>$/, '<i class="gcnt">×' + r.cnt + '</i></div>') : html);
    show.forEach((r, i) => {
      const style = 'animation-delay:' + (Math.min(i, 40) * (list.length > 35 ? 0.02 : 0.045)).toFixed(3) + 's';
      const cls = r.grade >= 3 ? 'hi' : '';
      hi = Math.max(hi, r.grade);
      if (r.isNew) news++;
      if (r.kind === 'gear') h += badge(gearCell(r.type, r.i, { bare: true, fit: true, forceOwn: true, isNew: r.isNew, cls, style, box: 40 }), r);
      else if (r.kind === 'skill') h += badge(skillCell(r.key, { forceOwn: true, isNew: r.isNew, cls, style, box: 40 }).replace('cell sq', 'cell'), r);
      else h += badge(allyCell(r.key, { forceOwn: true, isNew: r.isNew, cls, style, box: 44 }).replace('cell sq', 'cell'), r);
    });
    if (list.length > 35) h += '</div><div class="gtally">' + gcount.map((n, g) => (n ? '<span class="gname g' + g + '">' + gname(g) + ' ' + n + '</span>' : '')).join('') + '</div><div>';
    h += '</div><p class="gsum">' + (list.length > 35 ? list.length + '회 소환, ' : '') + '최고 등급 <b class="gname g' + hi + '">' + gname(hi) + '</b>' + (news ? ', 신규 <b>' + news + '</b>종' : '') +
      (list.some((r) => r.pity) ? '<br><span class="pity">' + gname(D.SUMMON_PITY[kind].grade) + ' 등급 확정으로 나온 ' + (kind === 'gear' ? '장비가' : kind === 'skill' ? '스킬이' : '동료가') + ' 들어 있어요</span>' : '') +
      (res.lvAfter > res.lvBefore ? '<br><b>소환 레벨 상승! Lv.' + res.lvAfter + '</b>' : '') + '</p>';
    { const own = D.ALLY_ORDER.filter((k) => S().allies.lv[k] > 0 && !list.some((r) => r.kind === 'ally' && r.isNew && r.key === k));
      if (own.length) { const k = U.pick(own); h += charLine(k, D.GACHA_LINE[k][hi >= 3 ? 1 : 0], 'gline'); } }
    const c = D.SUMMON_COST[list.length];
    const foot = '<button class="btn gray" data-act="close">확인</button><button class="btn' + cant('gem', c) + '" data-act="summon" data-arg="' + kind + ':' + list.length + '"' + need('gem', c) + '><small>한 번 더</small>' + cost('ic_gem', c) + '</button>';
    // 상자가 덜컹거리다 열리는 연출 → 결과 공개
    const token = (UI.summonToken = (UI.summonToken || 0) + 1);
    UI.modal({ key: 'summon', title: D.SUMMON[kind].name, silent: true, noClose: true,
      body: '<div class="sumcast sc' + Math.min(hi, 5) + '"><div class="scstage"><i class="scbeam"></i><svg class="scring" viewBox="0 0 120 36"><ellipse class="r1" cx="60" cy="18" rx="56" ry="15"/><ellipse class="r2" cx="60" cy="18" rx="40" ry="10"/></svg>' +
        '<div class="scart">' + sumArt(kind) + '</div></div><p>' + (hi >= 4 ? '눈부신 빛이…!' : (hi >= 3 ? '엇, 뭔가 반짝인다!' : '두근두근…')) + '</p></div>' });
    sfx('open');
    setTimeout(() => {
      if (UI.modalKey !== 'summon' || UI.summonToken !== token) return;
      UI.modal({ key: 'summon', title: D.SUMMON[kind].name + ' 결과', body: h, silent: true, foot });
      const n = Math.min(list.length, 12);
      for (let i = 0; i < n; i++) setTimeout(() => sfx(list[i].grade >= 3 ? 'card_hi' : 'card'), i * 50);
      if (hi >= 3) setTimeout(() => sfx('jackpot'), list.length * 45 + 80);
      // 전설 이상: 결과가 열리는 순간 화면이 그 등급 색으로 번쩍
      if (hi >= 4) { const f = document.createElement('i'); f.className = 'gflash g' + hi; $('app').appendChild(f); setTimeout(() => f.remove(), 900); }
      const newAlly = list.find((r) => r.kind === 'ally' && r.isNew);
      setTimeout(() => { if (newAlly) B.react('newAlly', newAlly.key); else B.react('gacha', hi); }, 500);
    }, hi >= 3 ? 900 : 600);
  }

  // ============================================================ 팝업들
  function openDaily(tab) {
    if (tab) UI.missionTab = tab;
    const render = () => {
      const st = G.dailyState();
      let h = '<div class="tabs mtabs"><button class="tab' + (!['ach', 'week', 'quest', 'pass'].includes(UI.missionTab) ? ' on' : '') + '" data-act="missionTab" data-arg="daily">일일<i class="dot' + (G.dailyClaimable() ? ' on' : '') + '"></i></button>' +
        '<button class="tab' + (UI.missionTab === 'week' ? ' on' : '') + '" data-act="missionTab" data-arg="week">주간<i class="dot' + (G.weeklyClaimable() ? ' on' : '') + '"></i></button>' +
        '<button class="tab' + (UI.missionTab === 'ach' ? ' on' : '') + '" data-act="missionTab" data-arg="ach">업적<i class="dot' + (G.achClaimable() ? ' on' : '') + '"></i></button>' +
        '<button class="tab' + (UI.missionTab === 'quest' ? ' on' : '') + '" data-act="missionTab" data-arg="quest">의뢰<i class="dot' + (G.questState().done ? ' on' : '') + '"></i></button>' +
        '<button class="tab' + (UI.missionTab === 'pass' ? ' on' : '') + '" data-act="missionTab" data-arg="pass">패스<i class="dot' + (G.passClaimable() ? ' on' : '') + '"></i></button></div>';
      if (UI.missionTab === 'quest') return h + questListHtml();
      if (UI.missionTab === 'pass') return h + passHtml();
      if (UI.missionTab === 'week') {
        const w = G.weeklyState();
        h += '<p class="attsub">매주 월요일에 새로 시작해요</p>' + claimAllBtn('week');
        w.list.forEach((x) => {
          h += '<div class="row mission' + (x.claimed ? ' claimed' : '') + '"><div class="rinfo"' + goAttr(x) + '><div class="rname">' + x.m.text + goTag(x) + '</div>' + prog(x.cur, x.m.n, U.fmt(x.cur) + '/' + U.fmt(x.m.n)) + '</div>' +
            (x.claimed ? '<button class="btn max">완료</button>' : '<button class="btn wk' + (x.done ? ' gold' : ' gray cant') + '" data-act="weeklyClaim" data-arg="' + x.m.k + '">' + cost('ic_gem', x.m.r.gem) + (x.m.r.scroll ? '<small>두루마리 +' + x.m.r.scroll + '</small>' : '') + '</button>') + '</div>';
        });
        h += '<div class="row mission bonus' + (w.bonus ? ' claimed' : '') + '"><div class="rinfo"><div class="rname">주간 미션 모두 완료 보너스</div><div class="rsub">유물 조각 ' + D.WEEKLY_BONUS.relic + '개 포함</div>' + bonusProg(w.list) + '</div>' +
          (w.bonus ? '<button class="btn max">완료</button>' : '<button class="btn' + (w.allClaimed ? ' gold' : ' gray cant') + '" data-act="weeklyBonus">' + cost('ic_gem', D.WEEKLY_BONUS.gem) + '</button>') + '</div>';
        return h;
      }
      if (UI.missionTab === 'ach') {
        // 받을 수 있는 것 → 진행 중 → 다 끝난 것 순서
        const list = D.ACH.map(G.achState).sort((x, y) => (y.ready - x.ready) || (x.done - y.done));
        h += claimAllBtn('ach');
        list.forEach((x) => {
          h += '<div class="row mission' + (x.done ? ' claimed' : '') + '"><div class="rinfo"><div class="rname">' + x.a.name + '<span class="lv">' + Math.min(x.got + 1, x.a.tiers.length) + '단계 / ' + x.a.tiers.length + '</span></div>' +
            '<div class="rsub">' + (x.a.pre || '') + U.comma(x.goal) + x.a.unit + (x.got < D.NICK_TIER ? ', ' + D.NICK_TIER + '단계에서 별명' : ', 별명 <span class="nobr">‘' + D.NICK[x.a.k].name + '’</span>') + '</div>' + prog(Math.min(x.cur, x.goal), x.goal, U.fmt(Math.min(x.cur, x.goal)) + '/' + U.fmt(x.goal)) + '</div>' +
            (x.done ? '<button class="btn max">완료</button>' : '<button class="btn' + (x.ready ? ' gold' : ' gray cant') + '" data-act="achClaim" data-arg="' + x.a.k + '">' + cost('ic_gem', x.reward) + '</button>') + '</div>';
        });
        return h;
      }
      h += claimAllBtn('daily');
      st.list.forEach((x) => {
        h += '<div class="row mission' + (x.claimed ? ' claimed' : '') + '"><div class="rinfo"' + goAttr(x) + '><div class="rname">' + x.m.text + goTag(x) + '</div>' + prog(x.cur, x.m.n) + '</div>' +
          (x.claimed ? '<button class="btn max">완료</button>' : '<button class="btn' + (x.done ? ' gold' : ' gray cant') + '" data-act="dailyClaim" data-arg="' + x.m.k + '">' + cost('ic_gem', x.m.r) + '</button>') + '</div>';
      });
      h += '<div class="row mission bonus' + (st.bonus ? ' claimed' : '') + '"><div class="rinfo"><div class="rname">일일 미션 모두 완료 보너스</div>' + bonusProg(st.list) + '</div>' +
        (st.bonus ? '<button class="btn max">완료</button>' : '<button class="btn' + (st.allClaimed ? ' gold' : ' gray cant') + '" data-act="dailyBonus">' + cost('ic_gem', D.DAILY_BONUS) + '</button>') + '</div>';
      return h;
    };
    UI.modal({ key: 'daily', title: '미션', cls: 'tall', body: render(), render: () => { $('mbody').innerHTML = render(); } });
  }
  /** 받은 보상을 카드로 잠깐 보여 준다: 열린 창이 있으면 그 위에, 없으면 게임 화면 위에. 숫자가 차오르고 누르면 닫힘
   *  r: { gem, stone, gold, scroll, relicList: [{k, n}], relic: 개수 }, note: 카드 아래 한 줄 */
  function rewardPop(title, r, note) {
    const card = (icon, n, label, fmt) => '<div class="rw">' + icon + '<b data-n="' + n + '">' + fmt(n) + '</b><span>' + label + '</span></div>';
    let rw = '';
    if (r.gold) rw += card(ibox('ic_coin_s', 32), r.gold, '골드', U.fmt);
    if (r.gem) rw += card(ibox('ic_gem', 32), r.gem, '다이아', U.comma);
    if (r.stone) rw += card(ibox('ic_stone', 32), r.stone, '강화석', U.comma);
    if (r.scroll) rw += card(ibox('ic_sscroll', 32), r.scroll, '두루마리', U.comma);
    mergeRelics(r.relicList).forEach((q) => { rw += '<div class="rw">' + ibox('ic_rl_' + q.k, 32) + '<b>+' + q.n + '</b><span>' + D.RELICS[q.k].name + '</span></div>'; });
    if (r.relic) note = (note ? note + ', ' : '') + '유물 조각 +' + r.relic;
    const host = document.querySelector('#modal-root .modal') || $('app');
    document.querySelectorAll('.claimpop').forEach((el) => el.remove());
    host.insertAdjacentHTML('beforeend', '<div class="claimpop" data-act="claimPopClose"><div class="cpbox"><b>' + title + '</b><div class="rewards">' + rw + '</div>' +
      (note ? '<p class="cpnote">' + note + '</p>' : '') + '<small>눌러서 닫기</small></div></div>');
    const pop = host.lastElementChild;
    // 창이 카드보다 낮으면 카드가 잘리므로 화면 전체 위로 옮긴다
    if (host !== $('app') && pop.firstElementChild.offsetHeight + 12 > host.clientHeight) $('app').appendChild(pop);
    countUp(pop.querySelectorAll('.rw b[data-n]'));
  }
  /** 미션에서 바로 그 화면으로: 강화, 소환, 던전처럼 갈 곳이 있는 것만 */
  const MISSION_GO = { upgrade: ['grow', 'up'], summon: ['summon', 'sum'], dungeon: ['dungeon'] };
  const canGo = (x) => !x.done && !x.claimed && MISSION_GO[x.m.k] && G.unlocked((D.NAV.find((n) => n.key === MISSION_GO[x.m.k][0]) || {}).unlock || 0);
  const goAttr = (x) => (canGo(x) ? ' data-act="missionGo" data-arg="' + x.m.k + '"' : '');
  const goTag = (x) => (canGo(x) ? '<span class="mgo">바로 가기 ›</span>' : '');
  /** 완료 보너스: 받은 미션 수 막대 */
  const bonusProg = (list) => { const n = list.filter((x) => x.claimed).length; return prog(n, list.length, n + '/' + list.length); };
  /** 미션 탭에서 지금 받을 수 있는 개수 (완료 보너스 포함) */
  function claimCount(tab) {
    if (tab === 'ach') return D.ACH.filter((a) => G.achState(a).ready).length;
    if (tab === 'week') { const w = G.weeklyState(); return w.list.filter((x) => x.done && !x.claimed).length + (w.allClaimed && !w.bonus ? 1 : 0); }
    const st = G.dailyState(); return st.list.filter((x) => x.done && !x.claimed).length + (st.allClaimed && !st.bonus ? 1 : 0);
  }
  /** 두 개 이상 받을 게 있으면 탭 맨 위에 '모두 받기' */
  const claimAllBtn = (tab) => (claimCount(tab) >= 2 ? '<button class="btn gold wide" data-act="claimAll" data-arg="' + tab + '">모두 받기</button>' : '');
  /** 원정 패스: 최고 스테이지 10마다 무료 한 칸, 황금 한 칸 */
  function passHtml() {
    const own = G.owns('pass'), ps = G.passS();
    const rw = (r) => '<span class="prw">' + sico('ic_gem') + U.comma(r.gem) + '</span>' + (r.scroll ? '<span class="prw rl sc">두루마리 ' + r.scroll + '</span>' : '') + (r.relic ? '<span class="prw rl">유물 ' + r.relic + '</span>' : '');
    let h = '<div class="passhead"><div><b>원정 패스</b><span>최고 스테이지 ' + D.PASS.step + '마다 보상</span></div>' +
      (own ? '<em class="pown">황금 보상 열림</em>' : '<button class="btn gold sm" data-act="iapBuy" data-arg="pass">' + U.comma(D.IAP.pass.price) + '원</button>') + '</div>' +
      '<div class="pcols"><span></span><span>무료</span><span class="gold">황금</span></div>';
    for (let i = 0; i < D.PASS.n; i++) {
      const reach = G.passReached(i), cell = (prem) => {
        const got = ps[prem ? 'p' : 'f'][i], ready = G.passReady(i, prem), lock = prem && !own;
        return '<button class="pcell' + (prem ? ' prem' : '') + (got ? ' got' : ready ? ' ready' : '') + (lock ? ' lock' : '') + '" data-act="passClaim" data-arg="' + i + (prem ? ':p' : '') + '">' + rw(prem ? D.passPrem(i) : D.passFree(i)) + (got ? '<i class="pchk">받음</i>' : lock ? spr('ic_lock', 1) : '') + '</button>';
      };
      h += '<div class="prow' + (reach ? ' on' : '') + '"><b class="pst">' + D.stageLabel((i + 1) * D.PASS.step) + '</b>' + cell(false) + cell(true) + '</div>';
    }
    if (G.passClaimable()) h = '<button class="btn gold wide" data-act="passAll">모두 받기</button>' + h;
    return h;
  }
  function openProfile() {
    const s = S(), C = G.C;
    const rows = [
      ['이름', esc(s.heroName)], ['별명', G.nickOwned(s.nick) ? D.NICK[s.nick].name : '없음'], ['칭호', D.RANKS[s.rank].name],
      ['레벨', 'Lv.' + s.lv + ' (' + U.fmt(s.exp) + ' / ' + U.fmt(D.expNeed(s.lv)) + ')'],
      ['전투력', U.fmt(C.power)], ['공격력', U.fmt(C.atk)], ['체력', U.fmt(C.hp)], ['체력 회복', U.fmt1(C.regen) + '/초'],
      ['치명타 확률', U.pct(C.critC)], ['치명타 피해', U.pct(C.critD)], ['공격 속도', C.aspd.toFixed(2) + '회/초'],
      ['최종 피해', '+' + U.pct(C.final - 1)], ['골드 획득', '+' + U.pct(C.goldMul - 1)], ['경험치 획득', '+' + U.pct(C.expMul - 1)],
      ['최고 스테이지', D.stageLabel(s.maxStage)], ['누적 처치', U.comma(s.cnt.kills)],
      ['재소환', s.rb.n + '회, 증표 ' + U.comma(s.rb.pts)],
      ['여신의 응원', G.cheerStep() ? '공격력과 체력 +' + U.pct(G.cheerStep() * D.CHEER.per) : '없음'],
      ['여신의 손길', U.comma(s.cnt.bless || 0) + '회'], ['총 방치 시간', U.time(s.idle.total)], ['최장 방치 기록', U.time(s.idle.longest)],
    ];
    let skins = '<div class="skins">';
    D.SKINS.forEach((sk) => {
      const own = G.skinOwned(sk), on = s.skin.eq === sk.k;
      skins += '<button class="skin' + (on ? ' on' : '') + (own ? '' : ' locked') + '" data-act="skin" data-arg="' + sk.k + '">' + ibox(G.heroSkin(null, sk.k) + '_idle_f0', 40) + '<b>' + sk.name + '</b><span>' + (on ? '착용 중' : own ? '착용하기' : sk.gem ? sico('ic_gem') + U.comma(sk.gem) : sk.desc) + '</span></button>';
    });
    skins += '</div><button class="btn ' + (G.lookClaimable() ? 'gold' : 'gray') + ' lookbtn" data-act="looks">' + (G.lookClaimable() ? '보상 수령' : '외형 모음') + '</button>';
    let nicks = '<p class="attsub">별명</p><div class="nicks">';
    D.ACH.forEach((a) => {
      const n = D.NICK[a.k], own = G.nickOwned(a.k), on = own && s.nick === a.k;
      nicks += '<button class="nick' + (on ? ' on' : '') + (own ? '' : ' locked') + '" data-act="nick" data-arg="' + a.k + '"><b>' + n.name + '</b><span>' + (own ? n.label + ' +' + U.pct(n.v) : (a.pre || '') + U.comma(a.tiers[D.NICK_TIER - 1]) + a.unit) + '</span></button>';
    });
    nicks += '</div>';
    const wg = s.gear.weapon, look = s.skin.weapon >= 0 && wg.own[s.skin.weapon] ? s.skin.weapon : -1;
    let wl = '<p class="attsub">무기 모양</p><div class="wlooks"><button class="wlook auto' + (look < 0 ? ' on' : '') + '" data-act="wlook" data-arg="-1">장착<br>그대로</button>';
    for (let i = 0; i < 24; i++) if (wg.own[i]) wl += '<button class="wlook g' + D.gearGrade(i) + (look === i ? ' on' : '') + '" data-act="wlook" data-arg="' + i + '">' + ibox('weapon_' + i, 30, 2) + '</button>';
    wl += '</div>';
    UI.modal({ key: 'profile', title: '원정대 정보', render: () => openProfile(), body: '<p class="attsub">기사 외형</p>' + skins + wl + nicks + '<div class="statbox">' + rows.map((r) => '<div>' + r[0] + '<b>' + r[1] + '</b></div>').join('') + '</div>', foot: '<button class="btn gray" data-act="rename">이름 바꾸기</button><button class="btn gold" data-act="records">명예의 전당</button><button class="btn gray" data-act="close">확인</button>' });
  }
  function openRecords() {
    const s = S(), r = s.rec, now = Date.now();
    const days = Math.max(1, Math.ceil((now - s.created) / 86400000));
    const cards = [
      ['최고 전투력', U.fmt(r.power)], ['최대 콤보', U.comma(r.combo)], ['최고 한 방', U.fmt(r.hit)],
      ['최고 스테이지', D.stageLabel(s.maxStage)], ['누적 처치', U.fmt(s.cnt.kills)], ['누적 골드', U.fmt(r.gold)],
      ['보스 처치', U.comma(s.cnt.boss)], ['여신의 손길', U.comma(s.cnt.bless || 0)], ['함께한 날', days + '일'],
      ['시련의 탑', s.dg.tower.lv + '층'], ['한 번에 오른 탑', (r.climb || 0) + '층'], ['보스 러시 최고', s.dg.rush.lv + '마리'],
    ];
    let h = '<div class="recs">' + cards.map((c) => '<div class="rec"><span>' + c[0] + '</span><b>' + c[1] + '</b></div>').join('') + '</div>';
    { const got = s.lostGot || {}, shown = D.LOST.items.slice(0, s.story.lost ? 10 : 5), n = shown.filter((x, i) => got[i]).length;
      h += '<div class="lostrow"><div class="rinfo"><div class="rname">여신님의 분실물 ' + n + ' / ' + shown.length + '</div><div class="rsub">' + (n >= D.LOST.items.length ? '모두 찾아 드렸어요' : '가끔 전투 화면에 반짝이는 물건을 눌러 보세요') + '</div></div>' +
        '<div class="losticons">' + shown.map((x, i) => '<span class="' + (got[i] ? 'on' : '') + '" title="' + (got[i] ? x.name : '???') + '">' + ibox(x.icon, 30) + '</span>').join('') + '</div></div>'; }
    // 원정 기록: 이번 원정 + 지난 재소환 회차를 최고 스테이지 막대로 비교
    const runs = [{ n: s.rb.n + 1, best: s.rb.best, start: s.runStart || s.created, end: now, cur: true }].concat(s.runs);
    const top = Math.max.apply(null, runs.map((x) => x.best));
    h += '<p class="attsub" style="margin-top:10px">원정 기록: 최고 스테이지 비교</p>';
    runs.forEach((x) => {
      const dur = U.time((x.end - x.start) / 1000);
      h += '<div class="runrow' + (x.cur ? ' now' : '') + '"><em>' + x.n + '차</em><div class="rbar"><i style="width:' + Math.max(4, x.best / top * 100) + '%"></i><span' + (x.best / top < 0.2 ? ' style="left:calc(' + Math.max(4, x.best / top * 100) + '% + 5px)"' : '') + '>' + D.stageLabel(x.best) + '</span></div><small>' + (x.cur ? '진행 중' : dur + (x.gain ? ', 증표 +' + x.gain : '')) + '</small></div>';
    });
    if (!s.runs.length) h += '<p class="note">' + keepSu('재소환하면 지난 원정이 여기에 쌓여 비교할 수 있어요.') + '</p>';
    UI.modal({ key: 'records', title: '명예의 전당', body: h, foot: '<button class="btn gray" data-act="profile">돌아가기</button><button class="btn gray" data-act="close">닫기</button>' });
  }
  // ============================================================ 기능 안내, 신규 표시
  const newTag = (k) => (S().newFeat[k] ? '<em class="newtag">신규</em>' : '');
  /** 지금 보고 있는 화면의 신규 표시를 지운다 (다른 화면으로 넘어갈 때) */
  function clearNew() {
    const nf = S().newFeat;
    D.FEATURES.forEach((f) => { if (nf[f.k] && f.tab === UI.tab && (!f.sub || UI.sub[f.tab] === f.sub)) delete nf[f.k]; });
  }
  /** 아직 안 열린 것 중 가장 가까운 것 (전투 화면 위 '다음 열림' 표시) */
  /** 스테이지를 깨면 열리는 것 전부: 메뉴, 칸, 기능, 별자리 (전투 화면의 안내 칩과 도움말 창이 같이 쓴다) */
  const NAV_DESC = { skill: '스킬을 얻어 전투에 쓰기', ally: '동료를 얻어 함께 출전', dungeon: '골드와 강화석을 모으는 곳' };
  let unlockCache = null;
  function unlockList() {
    if (unlockCache) return unlockCache;
    const list = [];
    D.NAV.forEach((n) => { if (n.unlock) list.push({ k: 'nav_' + n.key, unlock: n.unlock, name: n.name + ' 메뉴', where: '아래 메뉴', desc: NAV_DESC[n.key] || '' }); });
    D.SKILL_SLOT_UNLOCK.forEach((u, i) => { if (i) list.push({ k: 'sslot' + i, unlock: u, name: '스킬 칸 ' + (i + 1), where: '스킬', desc: '스킬을 하나 더 장착' }); });
    D.ALLY_SLOT_UNLOCK.forEach((u, i) => { if (i) list.push({ k: 'aslot' + i, unlock: u, name: '동료 칸 ' + (i + 1), where: '동료', desc: '동료를 하나 더 출전' }); });
    D.FEATURES.forEach((f) => list.push(f));
    list.push({ k: 'star', unlock: D.STAR.from, name: '여신님의 별자리', where: '성장 › 별자리', desc: '별가루로 별을 키워 능력치 증가' });
    return (unlockCache = list.sort((a, b) => a.unlock - b.unlock));
  }
  function nextUnlock() {
    const now = G.cleared(), up = unlockList().filter((x) => x.unlock > now);
    return up[0] ? [up[0].unlock, up[0].name] : null;
  }
  /** 상품 권하기: 막힌 순간에 하루 한 번만. 띄웠으면 true */
  function offer(k, force) {
    const s = S(), it = D.IAP[k], day = U.today();
    if (G.owns(k) || UI.modalKey) return false;
    s.offerDay = s.offerDay || {};
    if (s.offerDay[k] === day && !force) return false;
    s.offerDay[k] = day;
    const [who, line] = D.IAP_PITCH[k] || ['hero', '여신님, 이것도 여신님 선물이에요?'];
    const talk = (who !== 'hero' && charLine(who, line)) || '<div class="cnote"><p><b>' + esc(S().heroName) + '</b>' + (who === 'hero' ? line : '조금만 더 빨리 걸을 수 있으면 좋겠다…') + '</p></div>';
    const body = '<div class="offer"><div class="ofhead">' + ibox(it.icon, 44) + '<div><b>' + it.name + '</b><p>' + it.desc + '</p></div></div>' + talk +
      '<p class="note">' + (it.timed ? it.days + '일 동안 매일 우편으로 와요' : '한 번 사면 계속 쓸 수 있어요') + '</p></div>';
    sfx('page');
    UI.modal({ key: 'offer', title: '프리미엄', body, foot: '<button class="btn gray" data-act="close">다음에</button><button class="btn gold" data-act="iapBuy" data-arg="' + k + '"><small>구매</small><b>' + U.comma(it.price) + '원</b></button>' });
    return true;
  }
  function openFeatures() {
    const now = G.cleared();
    const row = (f, open) => '<div class="row feat' + (open ? '' : ' locked') + '"><div class="rinfo"><div class="rname">' + f.name + newTag(f.k) + '<span class="lv">' + f.where + '</span></div>' +
      '<div class="rsub">' + (open ? f.desc : lockTag(f.unlock)) + '</div></div>' +
      (open && f.tab ? '<button class="btn gray sm" data-act="goFeat" data-arg="' + f.k + '">가기</button>' : '') + '</div>';
    const all = unlockList(), locked = all.filter((f) => now < f.unlock), opened = D.FEATURES.filter((f) => now >= f.unlock);
    let h = '';
    // 바로 다음 기능은 크게: 무엇인지, 어디까지 왔는지
    const nx = locked[0];
    if (nx) {
      const prev = all.reduce((m, f) => (f.unlock <= now ? Math.max(m, f.unlock) : m), 0);
      h += '<div class="featnext"><div class="fnhead"><em>다음</em><b>' + nx.name + '</b><span>' + nx.where + '</span></div><p>' + nx.desc + '</p>' +
        prog(now - prev, nx.unlock - prev, (now ? D.stageLabel(now) : '시작') + ' / ' + D.stageLabel(nx.unlock)) + '</div>';
    }
    if (locked.length > 1) { h += '<div class="gridhead"><b>앞으로 열려요</b></div>'; locked.slice(1).forEach((f) => (h += row(f, false))); }
    if (opened.length) { h += '<div class="gridhead"><b>열린 기능</b></div>'; opened.slice().reverse().forEach((f) => (h += row(f, true))); }
    UI.modal({ key: 'features', title: '도움말', body: h, foot: '<button class="btn gray" data-act="close">닫기</button>' });
  }
  // ------------------------------------------------------------ 설정
  // 탭 셋으로 나눠 스크롤 없이 보이게 한다. 마지막에 본 탭을 기억한다
  const SET_TABS = [['view', '화면과 소리'], ['game', '게임'], ['save', '세이브']];
  UI.setTab = 'view';
  let saveDraft = '';      // 세이브 탭에 적어 둔 코드: 탭을 옮기거나 확인 창을 다녀와도 남는다
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  /** 저장한 때 */
  const whenText = (t) => { if (!t) return ''; const d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
  /** 세이브 요약: 최고 스테이지와 레벨 */
  const saveLine = (S2) => { const i = G.saveInfo(S2); return i.stage + ', Lv.' + i.lv; };
  const errCount = () => { try { return G.guard && G.guard.list ? G.guard.list().length : 0; } catch (e) { return 0; } };
  function openSettings(tab) {
    if (tab && SET_TABS.some((t) => t[0] === tab)) UI.setTab = tab;
    const render = () => {
      const s = S(), o = s.opt, cur = UI.setTab;
      const row = (label, right, cls) => '<div class="setrow' + (cls ? ' ' + cls : '') + '">' + label + right + '</div>';
      const btn = (act, text) => '<button class="btn gray sm" data-act="' + act + '">' + text + '</button>';
      const sw = (k, label) => row(label, '<button class="switch' + (o[k] ? ' on' : '') + '" data-act="opt" data-arg="' + k + '"></button>');
      const vol = (k, sk, label) => '<div class="setrow vol"><span class="vlabel">' + label + '</span><input type="range" min="0" max="100" step="5" value="' + Math.round((o[k] === undefined ? 0.8 : o[k]) * 100) + '" data-vol="' + k + '"' + (o[sk] ? '' : ' disabled') + '><span class="vnum">' + Math.round((o[k] === undefined ? 0.8 : o[k]) * 100) + '</span><button class="switch' + (o[sk] ? ' on' : '') + '" data-act="opt" data-arg="' + sk + '"></button></div>';
      const chips = (list, now, act, name) => '<div class="chips">' + list.map((n) => '<button class="chip' + (now === n ? ' on' : '') + '" data-act="' + act + '" data-arg="' + n + '">' + name(n) + '</button>').join('') + '</div>';
      let h = '<div class="tabs mtabs">' + SET_TABS.map((t) => '<button class="tab' + (cur === t[0] ? ' on' : '') + '" data-act="setTab" data-arg="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
        (UI.newVer ? row('새 버전이 있어요', '<button class="btn gold sm" data-act="reloadNew">새로 고침</button>', 'newver') : '') + '<div class="setpane' + (cur === 'save' ? ' sv' : '') + '">';
      if (cur === 'view') {
        h += row('절전 모드', btn('sleepOn', '시작')) +
          row('자동 절전', chips([5, 15, 30, 0], G.sleepMin(), 'sleepOpt', (n) => (n ? n + '분' : '끄기'))) +
          (G.wakeOk() ? sw('awake', '화면 켜 두기') : '') + sw('shake', '화면 흔들림') +
          vol('sfxVol', 'sfx', '효과음') + vol('bgmVol', 'bgm', '배경 음악');
      } else if (cur === 'game') {
        h += row('기사 이름: ' + esc(s.heroName), btn('rename', '바꾸기')) +
          row('대원 수다', chips([3, 2, 1, 0], G.chatLevel(), 'chatOpt', (n) => D.CHAT[n].name)) +
          sw('guide', '초보 안내') +
          row('도움말', btn('features', '보기')) +
          (Object.keys(s.noteOff || {}).length ? row('닫은 탭 도움말', btn('noteShow', '다시 보기')) : '') +
          row('홈 화면에 추가', btn('install', '방법'));
      } else {
        const p = G.prevSave();
        h += (G.storageOk() ? '' : '<p class="setwarn">이 브라우저는 저장이 막혀 있어요</p>') +
          '<textarea class="save" id="save-text" placeholder="세이브 코드" spellcheck="false"></textarea>' +
          '<div class="btnrow"><button class="btn gray" data-act="export">내보내기</button><button class="btn gray" data-act="import">불러오기</button></div>' +
          (p ? row('<span class="setlab">이전 세이브<small>' + saveLine(p.s) + '</small></span>', btn('prevBack', '되돌리기')) : '') +
          (G.badCode() ? row('문제가 있던 세이브', btn('badCopy', '복사')) : '') +
          row('처음부터 다시 하기', '<button class="btn red sm" data-act="reset">초기화</button>');
      }
      const en = errCount();
      return h + '</div><div class="setfoot"><button class="linkbtn" data-act="credits">크레딧</button>' + (en ? '<button class="linkbtn" data-act="errors">오류 기록 ' + en + '건</button>' : '') + '<span>버전 ' + D.VERSION + '</span></div>';
    };
    const fill = () => { const t = $('save-text'); if (t) t.value = saveDraft; };
    UI.modal({ key: 'settings', title: '설정', body: render(), render: () => { const t = $('save-text'); if (t) saveDraft = t.value; $('mbody').innerHTML = render(); fill(); } });
    fill();
  }
  /** 진행을 통째로 바꾸기 전에: 지금 진행과 바꿀 세이브를 나란히 보여 주고 묻는다 */
  function swapAsk(title, S2, label, act, yes) {
    const line = (name, S3, when, cls) => '<div class="svrow' + cls + '"><span>' + name + '</span><b>' + saveLine(S3) + '</b>' + (when ? '<small>' + when + '</small>' : '') + '</div>';
    UI.modal({ key: 'confirm', title: title,
      body: '<p class="mtext">지금 진행 대신 이 세이브로 바꿀까요?</p><div class="svcmp">' + line('지금', S(), '', '') + line(label, S2, whenText(G.saveInfo(S2).t), ' to') + '</div>' +
        (G.canUndo() ? '<p class="mtext"><small>바꾼 뒤에도 7일 동안은 설정에서 되돌릴 수 있어요.</small></p>' : ''),
      foot: '<button class="btn gray" data-act="settings" data-arg="save">취소</button><button class="btn gold" data-act="' + act + '">' + yes + '</button>' });
  }
  /** 진행이 통째로 바뀐 뒤: 전투와 화면을 새 진행에 맞춘다 */
  function afterSwap(msg, kind) {
    UI.rbAfterAway = false;      // 바꾸기 전 진행에서 누른 재소환은 잇지 않는다
    UI.climb = null;      // 하던 연속 등반도 잇지 않는다 (남아 있으면 탑을 한 번 깰 때 연속 등반처럼 이어 오른다)
    B.init(); UI.closeModal(true); UI.dirty = true; renderNav(); updateDots();
    UI.toast(msg, kind);
  }
  /** 세이브에 일이 있었을 때 알린다. kind: restored(백업으로 시작), lost(새로 시작), fixed(깨진 숫자를 고침), nosave(저장이 막힘) */
  UI.saveNote = function (kind, t, done) {
    const kept = '<br>설정의 세이브에서 복사할 수 있어요.</small>';
    const body = kind === 'restored' ? '세이브를 읽지 못해서 자동 백업으로 시작했어요.<br><b>' + whenText(t) + '</b>에 저장한 진행이에요.'
      : kind === 'lost' ? '세이브를 읽지 못해서 새로 시작했어요.<br><small>읽지 못한 세이브는 지우지 않았어요.' + kept
      : kind === 'fixed' ? '세이브에 깨진 숫자가 있어서 고쳤어요.<br><small>고치기 전 세이브는 지우지 않았어요.' + kept
        : '이 브라우저는 저장이 막혀 있어요.<br>창을 닫으면 진행이 사라져요.<br><small>다른 브라우저로 열어 주세요.<br>설정의 세이브에서 코드를 내보내 보관할 수도 있어요.</small>';
    UI.modal({ key: 'savenote', title: kind === 'nosave' ? '저장이 안 돼요' : '세이브 안내', body: '<p class="mtext" style="padding:8px 0">' + body + '</p>', foot: '<button class="btn gold" data-act="close">확인</button>', onClose: done || null });
  };
  /** 오류 기록: 폰에서는 개발자 도구를 볼 수 없으니, 무슨 일이 있었는지 여기서 보고 보낼 수 있게 한다 */
  function errText(e) { return whenText(+e.t) + ', 버전 ' + (+e.v || 0) + (e.n > 1 ? ', ' + (+e.n) + '번' : '') + '\n' + e.m + (e.a ? '\n' + e.a : '') + (e.c ? '\n' + e.c : '') + (e.s ? '\n' + e.s : ''); }
  function openErrors() {
    const L = G.guard && G.guard.list ? G.guard.list() : [];
    let h = L.length ? '' : '<p class="mtext" style="padding:16px 0">기록이 없어요.</p>';
    L.forEach((e) => {
      h += '<div class="errrow"><div class="errhead"><b>' + whenText(+e.t) + '</b><span>버전 ' + (+e.v || 0) + (e.n > 1 ? ', ' + U.comma(+e.n) + '번' : '') + '</span></div><p>' + esc(e.m) + '</p>' +
        (e.a ? '<small>' + esc(e.a) + '</small>' : '') + (e.c ? '<small>' + esc(e.c) + '</small>' : '') + '</div>';
    });
    UI.modal({ key: 'errors', title: '오류 기록', body: h, foot: (L.length ? '<button class="btn gray" data-act="errClear">지우기</button><button class="btn gray" data-act="errCopy">복사</button>' : '') + '<button class="btn gray" data-act="settings" data-arg="' + UI.setTab + '">닫기</button>' });
  }
  /** 글을 복사한다. 브라우저가 막으면 fallback을 부른다 */
  function copyText(text, ok, fallback) {
    try { navigator.clipboard.writeText(text).then(ok, fallback); } catch (e) { fallback(); }
  }
  // ============================================================ 편지, 이름
  const pick = U.pick;
  /** 방치 일지 본문: 비운 시간, 처치 수, 출전한 동료 이야기로 매번 다르게 쓴다 */
  function idleLetter(r) {
    const s = S(), hrs = r.sec / 3600;
    const kills = Math.max(1, Math.floor(r.sec / 60 * D.OFFLINE_KILLS_PER_MIN));
    const where = D.chapterOf(s.stage).name;
    const open = hrs >= 11.5 ? pick(['…반나절이나 방치하시다니요.', '열두 시간이에요, 열두 시간!', '오늘은 정말 안 오시는 줄 알았어요.'])
      : hrs >= 4 ? pick(['한참 안 오셔서 저희끼리 열심히 했어요.', '오랜만이에요, 여신님. 정말로요.', '기다리다 목이 빠질 뻔했어요.'])
        : hrs >= 1 ? pick(['잠깐 자리 비우신 동안 이만큼 모아 뒀어요!', '여신님 없는 동안에도 쉬지 않았어요!', '한 시간 넘게 어디 가셨어요? 궁금해요.'])
          : pick(['금방 오셨네요! 반가워요.', '벌써 오셨어요? 헤헤, 반가워요!']);
    const fight = '그사이 ' + where + '에서 몬스터를 ' + U.comma(kills) + '마리쯤 물리쳤어요.';
    const out = s.allies.slots.filter(Boolean);
    const gossip = out.length && Math.random() < 0.75 ? D.ALLIES[pick(out)].gossip : '';
    const close = hrs >= 11.5 ? pick(['그래도 여신님 몫은 챙겨 뒀어요. 흥.', '다음엔 꼭 일찍 와 주세요. 약속!'])
      : hrs >= 4 ? pick(['칭찬은 두 배로 해 주세요.', '오늘은 오래 봐 주실 거죠?'])
        : pick(['다음에도 금방 와 주세요!', '오늘도 힘낼게요!']);
    // 한 문장씩 줄을 바꾸면 뚝뚝 끊겨 읽히므로 본문은 한 문단으로 잇고, 맺는 말만 줄을 바꾼다
    return [open, fight, gossip].filter(Boolean).join(' ') + '\n' + close;
  }
  // 옛 세이브에 든 편지도 '여신님 / 거'로 갈리지 않게 (새 편지는 쓸 때부터 줄 안 바뀌는 빈칸)
  function letterHtml(e) {
    const d = new Date(e.t || Date.now()), pad = (n) => (n < 10 ? '0' : '') + n;
    return '<div class="letter k-' + e.kind + '"><div class="lhead"><b>' + esc(e.title) + '</b><span>#' + e.n + ' ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '</span></div>' +
      '<p>' + esc(e.body).replace(/여신님 거 맞죠/g, '여신님\u00a0거 맞죠') + '</p>' + (e.sign ? '<p class="sign">' + esc(e.sign) + '</p>' : '') + (e.meta ? '<div class="lmeta">' + esc(e.meta) + '</div>' : '') + '</div>';
  }
  /** 보상 숫자를 0부터 차오르게: 카드가 하나씩 뜨는 순서에 맞춰 조금씩 늦게 시작한다 */
  function countUp(els, quick) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { els.forEach((el) => { el.textContent = U.fmt(+el.dataset.n); }); return; }
    els.forEach((el, i) => {
      const n = +el.dataset.n, from = +(el.dataset.from || 0); if (!(n > 0)) return;
      const t0 = performance.now() + (quick ? 0 : 120 + i * 70), dur = quick ? 550 : 700;
      el.textContent = U.fmt(from);
      const tick = (now) => {
        if (!el.isConnected) return;
        const k = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
        el.textContent = U.fmt(k >= 1 ? n : Math.floor(from + (n - from) * e));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  UI.showOffline = function (r, onClaim) {
    if (!(r.gold > 0)) return;
    UI.offlineClaim = function (x2) {
      // 2배는 늘 무료, 3배는 광고를 본 뒤 (js/ads.js의 offline 자리)
      const mul = x2 === 3 ? 3 : 2;
      const done = () => {
        // 보상을 넣고 받을 몫을 비우는 것(onClaim)을 한 번에 먼저 한다. 주워 둔 분실물의 다이아도 받을 때 넣는다
        G.gain(r);
        if (onClaim) onClaim();
        delete e.wait; s.awayLost = null;
        if (found && lostKeep(found)) { bump('cur-gem'); lostCheckDone(1500); }
        sfx('reward'); UI.closeModal(true); UI.dirty = true; B.emote(B.hero, 'heart', 1.6); G.emit('say', 'hero', U.pick(B.LINES.back));
        // 재소환을 누른 길로 띄운 일지면 받은 뒤 이어서 재소환한다 (같은 흐름에서 바로: 받은 골드가 그대로 본부 증축으로 간다).
        // 일지 뒤에서 보스전이 시작됐으면 끝난 뒤에 잇는다 (UI.update)
        if (UI.rbAfterAway && B.mode === 'stage') { UI.rbAfterAway = false; ACT.rebirthYes(); }
      };
      UI.offlineClaim = null;
      if (!x2) { done(); return; }
      // 2배: 숫자가 두 배로 차오르는 걸 보여 준 뒤 받는다
      r = { sec: r.sec, gold: r.gold * mul, exp: r.exp * mul, stone: r.stone * mul, dust: (r.dust || 0) * mul };
      UI.toast('방치 보상 ' + mul + '배!', 'good'); sfx('coin');
      document.querySelectorAll('#modal-root .mfoot .btn').forEach((b) => { b.disabled = true; });
      const els = document.querySelectorAll('#modal-root .rw b[data-n]');
      els.forEach((el) => { el.dataset.from = el.dataset.n; el.dataset.n = +el.dataset.n * mul; el.closest('.rw').classList.add('x2'); });
      countUp(els, true);
      setTimeout(done, 900); };
    const s = S(), found = lostAway(r.sec);
    // 받기 전에 새로 고쳐지거나 창이 닫혀 다시 띄우는 것이면, 그때 써 둔 받지 않은 편지는 빼고 새로 쓴다 (같은 편지가 두 번 쌓이지 않게)
    const old = s.journal.findIndex((x) => x.wait);
    if (old >= 0) { if (s.journal[old].n === s.journalN) s.journalN--; s.journal.splice(old, 1); }
    const meta = '골드 +' + U.fmt(r.gold) + ', 경험치 +' + U.fmt(r.exp) + (r.stone ? ', 강화석 +' + r.stone : '') + (r.dust ? ', 별가루 +' + U.comma(r.dust) : '') + (found ? ', 다이아 +' + D.LOST.gem : '');
    // '여신님 거' 사이는 줄이 안 바뀌는 빈칸(\u00a0): '거'만 다음 줄 머리로 떨어지지 않게
    const ps = found ? '\n참, ' + (found.who ? U.josa(found.who, '이/가') : '저희가') + ' ' + U.josa(found.item.name, '을/를') + ' 주워 뒀어요. 여신님\u00a0거 맞죠?' : '';
    const e = G.addLetter({ kind: 'idle', title: U.time(r.sec) + ' 방치', body: idleLetter(r) + ps, sign: '— ' + s.heroName + ' 올림', meta });
    e.wait = 1;      // 받기를 누르면 지운다
    const bonus = G.C.pet.idle + G.C.relic.idle;
    s.journalNew = Math.max(0, s.journalNew - 1);      // 지금 바로 읽으므로 새 편지로 세지 않는다
    UI.modal({ key: 'offline', title: '방치 일지 #' + e.n, noClose: true, silent: true,
      body: '<div class="letters">' + letterHtml({ kind: e.kind, title: e.title, body: e.body, sign: e.sign, t: e.t, n: e.n }) + '</div>' +
        (r.sec >= D.OFFLINE_MAX ? '<p class="mtext"><small>방치 보상은 최대 12시간까지 쌓여요</small></p>' : '') +
        (bonus > 0 ? '<p class="offsum">방치 보너스 <b>+' + U.pct(bonus) + '</b></p>' : '') +
        '<div class="rewards"><div class="rw">' + ibox('ic_coin_s', 42, 3) + '<b data-n="' + r.gold + '">' + U.fmt(r.gold) + '</b><span>골드</span></div>' +
        '<div class="rw">' + ibox('ic_exp', 42, 2) + '<b data-n="' + r.exp + '">' + U.fmt(r.exp) + '</b><span>경험치</span></div>' +
        // 그림 상자는 모두 42칸으로 (숫자 줄이 골드, 경험치와 같은 높이에 오게). 강화석은 배율 2로 그림 크기를 그대로 둔다
        (r.stone ? '<div class="rw">' + ibox('ic_stone', 42, 2) + '<b data-n="' + r.stone + '">' + U.fmt(r.stone) + '</b><span>강화석</span></div>' : '') +
        (r.dust ? '<div class="rw"><span class="ibox" style="width:42px;height:42px">' + starIco('#bfe3ff', 30) + '</span><b data-n="' + r.dust + '">' + U.fmt(r.dust) + '</b><span>별가루</span></div>' : '') + '</div>',
      foot: G.owns('noAds') ? '<button class="btn gold" data-act="offlineX2">2배로 받기</button>'
        : G.Ads.ready('offline') ? '<button class="btn gray" data-act="offlineX2"><small>무료</small><b>2배로 받기</b></button>' + G.Ads.btn('offline', '', '3배로 받기')
        : '<button class="btn gray" data-act="offlineClaim">받기</button><button class="btn gold" data-act="offlineX2"><small>무료</small><b>2배로 받기</b></button>' });
    countUp(document.querySelectorAll('#modal-root .rw b[data-n]'));
    sfx('welcome');
  };
  const INTRO = '여신님께.\n\n용사로 소환해 놓으시고는\n벌써 사흘째 소식이 없으시네요…\n\n기다리다 지쳐서 저희끼리 먼저 출발합니다.\n가끔이라도 들여다봐 주세요.\n화면을 눌러 주시면 힘이 날 거예요.';
  /** 처음 시작할 때 한 번: 용사들의 편지 */
  UI.showIntro = function () {
    UI.modal({ key: 'intro', title: '용사들의 편지', noClose: true, silent: true,
      body: '<div class="letters"><div class="letter k-intro"><p>' + esc(INTRO) + '</p><p class="sign">— 방치된 용사 일동</p></div></div>',
      foot: '<button class="btn gold" data-act="introOk">미안! 이제 볼게</button>' });
  };
  /** 기사 이름 짓기 (first: 처음 한 번 — 닫기 버튼 없음) */
  UI.openNaming = function (first) {
    const s = S();
    UI.modal({ key: first ? 'naming' : 'rename', title: first ? '이름 지어 주기' : '이름 바꾸기', noClose: !!first, silent: !!first,
      body: '<div class="rays">' + spr(G.heroSkin() + '_idle_f0', 3) + '</div>' +
        '<p class="mtext">' + (first ? '맨 앞에서 싸우는 이 기사에게<br>이름을 지어 주세요.' : '새 이름을 지어 주세요.') + '</p>' +
        '<div class="namebox"><input id="name-input" type="text" maxlength="8" autocomplete="off" spellcheck="false" value="' + esc(s.heroName) + '" aria-label="기사 이름"></div>' +
        '<p class="mtext"><small>한글, 영문, 숫자 1~8자</small></p>',
      foot: (first ? '' : '<button class="btn gray" data-act="close">취소</button>') + '<button class="btn gold" data-act="nameOk">이 이름으로!</button>' });
    UI.namingFirst = !!first;
    setTimeout(() => { const el = $('name-input'); if (el && !first) { el.focus(); el.select(); } }, 50);
  };
  /** 몬스터 도감: 챕터별로 만난 몬스터와 처치 수. 예전 저장은 지나온 스테이지로 만난 것을 채운다 */
  /** 외형 모음: 칭호 갑옷, 동료 장비, 펫 장식. 아직 없는 것은 그림자와 조건으로 보인다 */
  function openLooks() {
    const s = S();
    G.count('looksView');
    let got = 0, all = 0;
    const cell = (on, pic, name, cond) => { all++; if (on) got++; return '<div class="dexc' + (on ? '' : ' no') + '">' + pic + '<b>' + name + '</b><span>' + (on ? '획득' : cond) + '</span></div>'; };
    const sec = (title, cells, n, m) => '<div class="dexhead"><b>' + title + '</b><span>' + n + ' / ' + m + '</span></div><div class="dexgrid">' + cells + '</div>';
    let c = '', body = '';
    D.RANKS.forEach((r, i) => { c += cell(s.rank >= i, ibox(G.heroSkin(i) + '_idle_f0', 48), D.RANK_ARMOR[i], r.name); });
    body += sec('칭호 갑옷', c, Math.min(s.rank, 7) + 1, D.RANKS.length);
    c = ''; let n = 0;
    D.ALLY_ORDER.forEach((k) => { const t = G.allyTier(k); n += t;
      D.ALLY_LOOK[k].forEach((nm, i) => { c += cell(t > i, ibox(k + '_s' + (i + 1) + '_idle_f0', 48), nm, D.ALLIES[k].name + ' ★' + D.ALLY_LOOK_STARS[i]); }); });
    body += sec('동료 장비', c, n, D.ALLY_ORDER.length * 3);
    c = ''; n = 0;
    D.PET_ORDER.forEach((k) => { const t = G.petTier(k); n += t;
      D.PET_LOOK[k].forEach((nm, i) => { c += cell(t > i, ibox(G.petSprite(k, i + 1), 48, 2), nm, D.PETS[k].name + ' Lv.' + D.PET_LOOK_LV[i]); }); });
    body += sec('펫 장식', c, n, D.PET_ORDER.length * 3);
    UI.modal({ key: 'looks', title: '외형 모음', body: (() => { const nx = G.lookNext(), can = G.lookClaimable(), lg = s.lookGot || 0;
        return '<div class="row dexkill"><div class="rinfo"><div class="rname">모은 외형 ' + got + ' / ' + all + '</div><div class="rsub">' + (lg ? '받은 보너스: 공격력, 체력 +' + U.pct(lg * D.LOOK_PER) + '<br>' : '') + (nx ? nx.n + '개를 모으면 다이아와 공격력, 체력 +' + U.pct(D.LOOK_PER) : '모든 보상을 받았어요') + '</div></div>' +
          (nx ? '<button class="btn' + (can ? ' gold' : ' gray cant') + '" data-act="lookClaim">' + (can ? '<small>받기</small>' : '<small>' + got + ' / ' + nx.n + '</small>') + cost('ic_gem', nx.gem) + '</button>' : '<button class="btn max">완료</button>') + '</div>'; })() + body, foot: '<button class="btn gray" data-act="close">확인</button>' });
  }
  function dexHtml() {
    let total = 0, found = 0, h = '';
    D.CHAPTERS.forEach((ch, ci) => {
      const d = G.dexChapter(ci);
      let cells = '';
      d.list.forEach((x) => {
        const big = D.MOBS[x.k].big;
        total++; if (x.on) found++;
        const nx = big ? null : G.dexKillNext(x.k), rdy = nx && x.kills >= nx.n;
        cells += '<div class="dexc' + (x.on ? '' : ' no') + (big ? ' big' : '') + (rdy ? ' rdy' : '') + '">' + ibox(x.k + '_idle_f0', 48) + '<b>' + (x.on ? D.MOBS[x.k].name : '???') + '</b><span>' + (x.on ? (rdy ? '보상 받기' : x.kills ? '처치 ' + U.fmt(x.kills) + (nx ? '/' + U.fmt(nx.n) : '') : big ? '보스' : '만남') : big ? '보스' : '미발견') + '</span></div>';
      });
      h += '<div class="dexhead"><b>' + (ci + 1) + '장 ' + ch.name + '</b><span>' + d.n + ' / ' + d.list.length + '</span>' +
        (d.got ? '<em class="dexgot">보상 받음</em>' : '<button class="btn sm dexbtn' + (d.ready ? ' gold' : ' gray cant') + '" data-act="dexClaim" data-arg="' + ci + '">' + cost('ic_gem', D.DEX_REWARD.gem) + '</button>') + '</div><div class="dexgrid">' + cells + '</div>';
    });
    const sp = G.dexSpecial();
    let sc = '';
    sp.list.forEach((x) => {
      total++; if (x.on) found++;
      sc += '<div class="dexc big' + (x.on ? '' : ' no') + '">' + ibox(x.k, 48) + '<b>' + (x.on ? x.name : '???') + '</b><span>' + (x.on ? (x.kills ? '처치 ' + U.fmt(x.kills) : '만남') : '던전') + '</span></div>';
    });
    h += '<div class="dexhead"><b>특별편: 던전의 상대</b><span>' + sp.n + ' / ' + sp.list.length + '</span>' +
      (sp.got ? '<em class="dexgot">보상 받음</em>' : '<button class="btn sm dexbtn' + (sp.ready ? ' gold' : ' gray cant') + '" data-act="dexClaim" data-arg="sp">' + cost('ic_gem', D.DEX_REWARD.gem) + '</button>') + '</div><div class="dexgrid">' + sc + '</div>';
    const kr = G.dexKillReady(), kgem = kr.reduce((a, x) => a + x.gem, 0);
    h = '<div class="row dexkill"><div class="rinfo"><div class="rname">처치 보상</div><div class="rsub">' + D.DEX_KILL.map((t) => U.comma(t.n)).join(', ') + '마리째에 다이아</div></div>' +
      '<button class="btn' + (kr.length ? ' gold' : ' gray cant') + '" data-act="dexKill">' + (kr.length ? '<small>' + kr.length + '개 모두 받기</small>' + cost('ic_gem', kgem) : '<small>받을 보상 없음</small>') + '</button></div>' + h;
    return '<p class="attsub">만난 몬스터 <b>' + found + '</b> / ' + total + ', 도감 보너스 공격력과 체력 <b>+' + G.C.dexN + '%</b></p>' +
      '<p class="note">챕터의 몬스터 다섯과 첫 보스를 모두 만나면 다이아를 받고, 공격력과 체력도 1%씩 올라요. 두 번째 보스는 다음 바퀴에서 만나요.</p>' + h;
  }
  /** 의뢰 목록: 지금 의뢰와 다음 의뢰들 */
  function questListHtml() {
    const st = G.questState(), idx = S().quest.idx;
    // 갈 곳이 없는 의뢰(스테이지, 몬스터 처치)는 '바로 가기' 없이 보상만 보여 준다
    const go = st.q.act || (st.q.go && G.unlocked(D.NAV.find((n) => n.key === st.q.go).unlock));
    let h = '<p class="attsub">의뢰는 순서대로 하나씩 나와요</p>';
    h += '<div class="row mission qnow"><div class="rinfo"><div class="rname">' + st.q.text + '<span class="lv">진행 중</span></div>' + prog(Math.min(st.cur, st.need), st.need, U.fmt(Math.min(st.cur, st.need)) + '/' + U.fmt(st.need)) + '</div>' +
      (st.done ? '<button class="btn gold" data-act="questGo">' + cost('ic_gem', st.q.r) + '</button>'
        : go ? '<button class="btn gray" data-act="questGo"><small>바로 가기</small>' + cost('ic_gem', st.q.r) + '</button>'
          : '<span class="qrw">' + cost('ic_gem', st.q.r) + '</span>') + '</div>';
    for (let i = 1; i <= 6; i++) {
      const q = D.guideAt(idx + i);
      h += '<div class="row mission qnext"><div class="rinfo"><div class="rname"><span class="qno">' + i + '</span>' + q.text + '</div></div><span class="qrw">' + cost('ic_gem', q.r) + '</span></div>';
    }
    return h;
  }
  function openJournal(tab) {
    const s = S();
    if (tab) UI.journalTab = tab;
    s.journalNew = 0;
    updateDots();
    const list = s.journal;
    const tabs = '<div class="tabs mtabs"><button class="tab' + (UI.journalTab !== 'story' && UI.journalTab !== 'dex' ? ' on' : '') + '" data-act="journalTab" data-arg="letters">편지</button><button class="tab' + (UI.journalTab === 'story' ? ' on' : '') + '" data-act="journalTab" data-arg="story">이야기</button><button class="tab' + (UI.journalTab === 'dex' ? ' on' : '') + '" data-act="journalTab" data-arg="dex">도감<i class="dot' + (G.dexClaimable() ? ' on' : '') + '"></i></button></div>';
    if (UI.journalTab === 'dex') { UI.modal({ key: 'journal', title: '몬스터 도감', body: tabs + dexHtml(), silent: true }); return; }
    if (UI.journalTab === 'story') {
      // 지나온 지역(최고 스테이지 기준)과 이미 본 이야기는 다시 볼 수 있다
      const reached = Math.min(7, Math.floor((s.maxStage - 1) / D.STAGES_PER_CHAPTER));
      let h = tabs;
      D.STORY.forEach((lines, i) => {
        const open = i <= reached || s.story[i];
        h += '<div class="row storyrow' + (open ? '' : ' locked') + '"><div class="rinfo"><div class="rname">' + (i + 1) + '장 ' + D.CHAPTERS[i].name + '</div><div class="rsub">' + (open ? esc(lines[0][1]) : '아직 도착하지 않은 곳') + '</div></div>' +
          (open ? '<button class="btn gray sm" data-act="storyReplay" data-arg="' + i + '">보기</button>' : '') + '</div>';
      });
      const end = !!s.story.end;
      h += '<div class="row storyrow' + (end ? ' end' : ' locked') + '"><div class="rinfo"><div class="rname">마지막 장: 여신 강림</div><div class="rsub">' + (end ? '…다 봤어. 처음부터 끝까지, 전부.' : '황금 사막의 보스를 쓰러뜨리면…') + '</div></div>' + (end ? '<button class="btn gold sm" data-act="storyReplay" data-arg="end">보기</button>' : '') + '</div>';
      const end2 = !!s.story.end2;
      h += '<div class="row storyrow' + (end2 ? ' end' : ' locked') + '"><div class="rinfo"><div class="rname">그 뒤의 장: 다녀왔습니다</div><div class="rsub">' + (end2 ? '어서 와. 긴 길이었지.' : '하늘 끝 마을의 보스를 쓰러뜨리면…') + '</div></div>' + (end2 ? '<button class="btn gold sm" data-act="storyReplay" data-arg="end2">보기</button>' : '') + '</div>';
      UI.modal({ key: 'journal', title: '지난 이야기', body: h, silent: true });
      return;
    }
    const body = tabs + (list.length ? '<div class="letters">' + list.map(letterHtml).join('') + '</div>'
      : '<p class="mtext" style="padding:16px 0">아직 받은 편지가 없어요.<br><small>자리를 비우거나 챕터를 깨면 편지가 와요</small></p>');
    UI.modal({ key: 'journal', title: '방치 일지' + (list.length ? ' ' + list.length + '통' : ''), body, silent: true });
    sfx('page');
  }
  /** 연속 등반 끝: 오른 층수와 모은 보상을 한 번에. quiet는 다른 전투가 이미 시작됐을 때 (창 대신 알림만) */
  function climbEnd(c, quiet) {
    UI.climb = null;
    const n = S().dg.tower.lv - c.from, best = n > (S().rec.climb || 0);
    if (best) S().rec.climb = n;
    if (quiet) { UI.toast('연속 등반 끝, ' + n + '층 올랐어요', 'good'); return; }
    suppressClick = performance.now() + 400;      // 나가기를 거푸 누르던 손가락이 막 뜬 결과 창을 바로 닫지 않게 (아래 던전 결과 창과 같다)
    UI.modal({ key: 'dgres', title: '연속 등반 끝', silent: true, body: '<div class="rays"><b class="raidscore">+' + n + '층</b></div><p class="mtext">지금 <b>' + S().dg.tower.lv + '층</b>까지 올랐어요.' + (best && n ? '<br>한 번에 오른 층수 <b>신기록</b>!' : '') + '</p>' +
      (n ? '<div class="rewards"><div class="rw">' + ibox('ic_gem', 32) + '<b>' + U.comma(c.gem) + '</b><span>다이아</span></div><div class="rw">' + ibox('ic_stone', 32) + '<b>' + U.comma(c.stone) + '</b><span>강화석</span></div>' +
        (c.relic ? '<div class="rw">' + ibox('ic_rl_horn', 32) + '<b>' + U.comma(c.relic) + '</b><span>유물 조각</span></div>' : '') + '</div>' : ''),
      foot: '<button class="btn gray" data-act="close">확인</button>' });
    sfx(n ? 'reward' : 'fail');
  }
  /** 던전 결과 창 아래 버튼: 입장 횟수가 남았으면 '한 번 더'(토벌, 러시는 이번 주 완료가 아닐 때), 다른 던전은 '다음 단계'.
   *  켜 둔 채 자정에 횟수가 차거나 월요일에 주간이 비워지면 'day'에서 이 버튼만 다시 그린다 (본문은 끝난 판의 결과 그대로) */
  function dgResFoot(type) {
    const def = D.DUNGEONS[type], keys = S().dg[type].keys, wk = type === 'raid' || type === 'rush';
    const ok = wk ? keys > 0 && !G.weekDone(type) : (!def.keys || keys > 0);
    return '<button class="btn gray" data-act="close">확인</button>' + (ok ? '<button class="btn red" data-act="dgEnter" data-arg="' + type + '">' + (wk ? '한 번 더' : type === 'tower' ? '다음 층' : '다음 단계') + '</button>' : '');
  }
  const dgResRender = (type) => () => { $('mfoot').innerHTML = dgResFoot(type); };
  function showDungeonResult(e) {
    const def = D.DUNGEONS[e.type];
    if (e.type === 'tower' && UI.climb) {
      const c = UI.climb;
      if (e.win) {
        c.gem += e.reward.gem || 0; c.stone += e.reward.stone || 0; c.relic += (e.relic || []).reduce((a, q) => a + q.n, 0);
        UI.toast(e.lv + '층 돌파, 계속 올라가요', 'good');
        B.hold = true;      // 다음 층에 들어가기 전에 보스전이 끼어들어 등반이 끊기지 않게
        // 쉼 사이에 다른 싸움이 시작됐거나 재소환, 불러오기로 판이 바뀌었으면(B.hold 가 이미 풀림) 다음 층에 들어가지 않고 알림으로 끝낸다
        // (전에는 그 싸움이 0.9초 안에 끝나면 그 결과 창 밑에서 탑을 다시 올랐다)
        setTimeout(() => { const keep = B.hold; B.hold = false; if (UI.climb === c && !(keep && B.mode === 'stage' && B.enterDungeon('tower', S().dg.tower.lv + 1))) climbEnd(c, true); UI.dirty = true; }, 900);
        return;
      }
      climbEnd(c);
      return;
    }
    // 여기부터는 모두 결과 창을 띄운다. '나가기'를 거푸 누르던 손가락이 막 뜬 창을 바로 닫지 않게 (이긴 뒤 0.7초 사이의 나가기는 받지 않아 한 번 더 누르기 쉽다)
    suppressClick = performance.now() + 400;
    if (e.type === 'raid') {
      const x = e.raid, rw = (x.gem ? '<div class="rw">' + ibox('ic_gem', 32) + '<b>' + U.comma(x.gem) + '</b><span>다이아</span></div>' : '') +
        mergeRelics(x.relic).map((q) => '<div class="rw">' + ibox('ic_rl_' + q.k, 32) + '<b>+' + q.n + '</b><span>' + D.RELICS[q.k].name + '</span></div>').join('');
      UI.modal({ key: 'dgres', title: '토벌 결과', silent: true, body: '<div class="rays"><b class="raidscore">' + U.comma(x.score) + '점</b></div><p class="mtext">이번 주 누적 <b>' + U.comma(x.total) + '점</b>' + (x.gem ? '<br>새 단계 보상을 받았어요!' : '') + '</p>' + (rw ? '<div class="rewards">' + rw + '</div>' : '') + nextGoal('raid'),
        foot: dgResFoot('raid'), render: dgResRender('raid') });
      sfx(x.gem ? 'jackpot' : 'reward');
      return;
    }
    if (e.type === 'rush') {
      const x = e.rush, rw = x.gem ? '<div class="rewards"><div class="rw">' + ibox('ic_gem', 32) + '<b>' + U.comma(x.gem) + '</b><span>다이아</span></div><div class="rw">' + ibox('ic_stone', 32) + '<b>' + U.comma(x.stone) + '</b><span>강화석</span></div></div>' : '';
      UI.modal({ key: 'dgres', title: '보스 러시 결과', silent: true, body: '<div class="rays"><b class="raidscore">' + x.n + '마리</b></div><p class="mtext">' + (x.isBest ? '이번 주 <b>신기록</b>이에요!' : '이번 주 최고 <b>' + x.best + '마리</b>') + (x.gem ? '<br>새 단계 보상을 받았어요!' : '') + '</p>' + rw + nextGoal('rush'),
        foot: dgResFoot('rush'), render: dgResRender('rush') });
      sfx(x.gem ? 'jackpot' : 'reward');
      return;
    }
    if (e.type === 'trial') {
      if (e.win) {
        const rk = D.RANKS[e.lv];
        UI.modal({ key: 'dgres', title: '승급 성공!', silent: true, body: '<div class="rays rkup" style="--au:' + rk.aura + '"><div class="rkold">' + rankLook(e.lv - 1, 3) + '</div><i class="rkflash"></i><div class="rknew">' + rankLook(e.lv, 3) + '</div></div><p class="mtext">' + esc(S().heroName) + ', 이제부터 <b>' + rk.name + '</b>' + U.josa(rk.name, '이에요/예요').slice(rk.name.length) + '.<br>공격력과 체력 ×' + D.RANK_MUL + ', 다이아 +' + D.RANK_GEM + '</p>',
          foot: '<button class="btn gold" data-act="close">여신님 감사합니다!</button>' });
        sfx('rebirth'); B.levelFx(); setTimeout(() => { sfx('equip'); B.confetti(60); }, 900);
        UI.banner('승급!', 'gold', rk.name);
        G.addLetter({ kind: 'chapter', title: rk.name + ' 승급', body: '여신님! 시험관을 쓰러뜨리고 ' + U.josa(rk.name, '이/가') + ' 되었어요.\n칼이 전보다 훨씬 가벼워요.\n이 칭호, 여신님 덕분이에요.', sign: '— ' + S().heroName + ' 올림', meta: '승급: ' + rk.name });
        setTimeout(() => G.emit('say', 'hero', rk.name + '! 저 멋있죠, 여신님?'), 600);
      } else {
        UI.modal({ key: 'dgres', title: '승급 실패', silent: true, body: '<p class="mtext" style="padding:10px 0">시험관이 아직은 강하네요.<br>능력치와 장비를 강화한 뒤 다시 도전하세요.<br><small>실패해도 잃는 건 없어요.</small></p>', foot: '<button class="btn gray" data-act="close">확인</button>' });
      }
      return;
    }
    if (e.win) {
      const r = e.reward;
      let rw = '';
      if (r.gold) rw += '<div class="rw">' + ibox('ic_coin_s', 32) + '<b data-n="' + r.gold + '">' + U.fmt(r.gold) + '</b><span>골드</span></div>';
      if (r.gem) rw += '<div class="rw">' + ibox('ic_gem', 32) + '<b data-n="' + r.gem + '">' + U.fmt(r.gem) + '</b><span>다이아</span></div>';
      if (r.stone) rw += '<div class="rw">' + ibox('ic_stone', 32) + '<b data-n="' + r.stone + '">' + U.fmt(r.stone) + '</b><span>강화석</span></div>';
      if (r.scroll) rw += '<div class="rw">' + ibox('ic_sscroll', 32) + '<b data-n="' + r.scroll + '">' + U.fmt(r.scroll) + '</b><span>두루마리</span></div>';
      rw += mergeRelics(e.relic).map((q) => '<div class="rw">' + ibox('ic_rl_' + q.k, 32) + '<b>+' + q.n + '</b><span>' + D.RELICS[q.k].name + '</span></div>').join('');
      UI.modal({ key: 'dgres', title: def.name + ' 클리어!', silent: true, body: '<div class="rays"><div class="bigart">' + sumArt(e.type) + '</div></div><p class="mtext">' + (e.type === 'tower' ? '<b>' + e.lv + '층</b>을 돌파했어요.' : '<b>Lv.' + e.lv + '</b> 클리어!') + '</p><div class="rewards">' + rw + '</div>',
        foot: dgResFoot(e.type), render: dgResRender(e.type) });
      countUp(document.querySelectorAll('#modal-root .rw b[data-n]'));
    } else {
      UI.modal({ key: 'dgres', title: '도전 실패', silent: true, body: '<div class="dgfail"><div class="bigart">' + sumArt(e.type) + '</div></div><p class="mtext">' + (def.keys ? '입장 횟수는 그대로예요' : '조금 더 강해져서 다시 와요') + '</p>', foot: '<button class="btn gray" data-act="close">확인</button><button class="btn green" data-act="goGrow">강화하러 가기</button>' });
    }
  }

  // ============================================================ 패널 렌더
  const RENDER = { grow: renderGrow, gear: renderGear, skill: renderSkill, ally: renderAlly, dungeon: renderDungeon, summon: renderSummon };
  function renderPanel() {
    $('panel-body').innerHTML = RENDER[UI.tab]();
    UI.dirty = false;
    UI.flashKey = null;
    reapplyPressed();
    sheetUp();
  }
  /** 장비, 스킬, 동료 탭: 보유 목록까지 한 번에 보이도록 패널을 위로 올린다 (위쪽 프로필과 재화 줄은 남긴다) */
  let upNow = 0;
  let downT = 0;
  function sheetUp() {
    const g = $('game'), p = $('panel');
    let up = 0;
    const on = ['gear', 'skill', 'ally'].includes(UI.tab) && !g.classList.contains('titling');
    g.classList.toggle('geartab', on);
    if (on) {
      // 올라가는 중에도 값이 흔들리지 않게, 올리기 전 패널 높이를 화면 크기로 바로 계산한다
      const cs = getComputedStyle(p), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), field = $('field');
      const base = g.clientHeight - field.offsetHeight - $('nav').offsetHeight - $('questbar').offsetHeight;
      const need = $('panel-body').offsetHeight + pad - base;
      const prof = document.querySelector('#top .profile');
      const max = field.offsetHeight - (prof.getBoundingClientRect().bottom - field.getBoundingClientRect().top) - 6;
      up = need > 0 ? Math.round(max) : 0;      // 조금이라도 넘치면 프로필 줄 바로 아래까지 (사이로 전투 화면이 삐죽 보이지 않게)
    }
    if (Math.abs(up - upNow) < 2) return;
    upNow = up;
    clearTimeout(downT);
    if (up) g.classList.add('sheetup');
    else downT = setTimeout(() => { if (!upNow) g.classList.remove('sheetup'); }, 320);   // 다 내려간 뒤에 전투 화면 버튼을 위로
    $('sheet').style.marginTop = up ? -up + 'px' : '';
  }
  UI.sheetUp = () => { upNow = -99; sheetUp(); };
  let navSig = '';
  function navSignature() { return UI.tab + '|' + D.NAV.map((n) => (G.unlocked(n.unlock) ? 1 : 0)).join(''); }
  function renderNav() {
    let h = '';
    D.NAV.forEach((n) => {
      const un = G.unlocked(n.unlock);
      h += '<button class="navbtn' + (UI.tab === n.key ? ' on' : '') + (un ? '' : ' locked') + '" data-act="nav" data-arg="' + n.key + '"><span class="nico">' + (n.icon.indexOf('_idle_') > 0 ? face(n.icon.split('_idle_')[0], 30) : ibox(n.icon, 30)) + '</span><span>' + n.name + '</span><i class="dot" id="dot-' + n.key + '"></i></button>';
    });
    $('nav').innerHTML = h;
    navSig = navSignature();
    updateDots();
  }
  function dotFor(key) {
    const s = S();
    if (!G.unlocked(D.NAV.find((n) => n.key === key).unlock)) return false;
    if (D.FEATURES.some((f) => f.tab === key && s.newFeat[f.k])) return true;
    switch (key) {
      case 'grow': return s.tp > 0 || rebirthReady() || G.rankReady() || (G.starOpen() && starDot());
      case 'gear': return D.GEAR_TYPES.some(gearDot) || relicDot();
      case 'skill': {
        const open = G.skillSlotsOpen(), used = s.skills.slots.filter(Boolean).length;
        const owned = D.SKILL_ORDER.filter((k) => s.skills.lv[k] > 0);
        return (used < open && owned.length > used) || owned.some(A.skillCanLevel);
      }
      case 'ally': {
        if (petDot()) return true;
        const open = G.allySlotsOpen(), used = s.allies.slots.filter(Boolean).length;
        const owned = D.ALLY_ORDER.filter((k) => s.allies.lv[k] > 0);
        return (used < open && owned.length > used) || owned.some(A.allyCanLevel);
      }
      // 이번 주 단계 보상을 다 받은 토벌과 러시는 돌아도 받을 것이 없으므로 빼고 센다
      case 'dungeon': return ['raid', 'rush'].filter((k) => !G.weekDone(k)).concat(D.DUNGEON_ORDER).some((k) => D.DUNGEONS[k].keys && G.unlocked(D.DUNGEONS[k].unlock) && s.dg[k].keys > 0);
      case 'summon': return sumDot() || shopFree() || G.colClaimable();
    }
    return false;
  }
  function updateDots() {
    D.NAV.forEach((n) => { const el = $('dot-' + n.key); if (el) el.classList.toggle('on', dotFor(n.key)); });
    $('btn-daily').querySelector('.dot').classList.toggle('on', G.dailyClaimable() || G.achClaimable() || G.weeklyClaimable() || G.passClaimable());
    $('btn-journal').querySelector('.dot').classList.toggle('on', S().journalNew > 0 || G.dexClaimable());
    $('btn-attend').querySelector('.dot').classList.toggle('on', G.attendCan());
    $('btn-mail').querySelector('.dot').classList.toggle('on', G.mailCount() > 0 || G.noticeNew());
  }
  function refreshAfford() {
    const s = S();
    document.querySelectorAll('[data-need]').forEach((el) => {
      const p = el.getAttribute('data-need').split(':');
      el.classList.toggle('cant', s[p[0]] < +p[1]);
    });
  }

  // ------------------------------------------------------------ 스킬 바
  let slotSig = '';
  function renderSkillbar() {
    const s = S(), open = G.skillSlotsOpen();
    let h = '';
    for (let i = 0; i < 4 && i <= open; i++) {      // 잠긴 칸은 다음에 열릴 한 칸만 보여 준다
      const key = s.skills.slots[i];
      if (i >= open) h += '<div class="sslot locked" data-act="slot" data-arg="' + i + '">' + lockMark(D.SKILL_SLOT_UNLOCK[i], 1) + '</div>';
      else if (!key) h += '<div class="sslot empty" data-act="slot" data-arg="' + i + '"></div>';
      else h += '<div class="sslot" id="ss-' + i + '" data-act="slot" data-arg="' + i + '">' + ibox('ic_sk_' + key, 34) + '<i class="cd"></i><i class="cdt"></i></div>';
    }
    $('skillslots').innerHTML = h;
    slotSig = s.skills.slots.join() + '|' + open;
  }

  // ------------------------------------------------------------ HUD 갱신
  const cache = {};
  function setText(id, v) { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } }
  function setW(id, p) { const v = (U.clamp(p, 0, 1) * 100).toFixed(1) + '%'; if (cache['w' + id] !== v) { cache['w' + id] = v; $(id).style.width = v; } }
  function setCls(el, cls, on, key) { if (cache[key] !== on) { cache[key] = on; el.classList.toggle(cls, on); } }
  let tSlow = 0, tAff = 0, pipEls = null, evQuiet = 0, evCalm = 0;     // evQuiet: 오늘의 이벤트 창을 띄울 때를 세기 시작한 때. evCalm: 배너, 알림, 보상 카드, 보스전이 마지막으로 끝난 뒤 조용해진 때
  // 가린 동안은 세지 않는다. 돌아오면 세기 시작한 때를 가린 시간만큼 뒤로 민다 (안 보인 시간이 20초에 들어가 조용한 3초를 건너뛰지 않게).
  // 보인 동안 센 것은 남긴다 (처음부터 다시 세면 짧게 자주 다른 앱을 오가는 사람에게는 끝내 뜨지 않는다). 조용한 3초는 돌아온 뒤부터 다시 센다
  let evHid = 0;
  document.addEventListener('visibilitychange', () => {
    const t = performance.now();
    if (document.hidden) { if (!evHid) evHid = t; } else if (evHid) { if (evQuiet) evQuiet += t - evHid; evHid = 0; }      // 가림 알림이 거푸 와도 처음 가린 때부터 센다
    evCalm = 0;
  });

  // ============================================================ 여신님의 분실물
  const lost = { next: D.LOST.first, left: 0, item: null };
  function lostTick(dt) {
    const el = $('lost'); if (!el) return;
    if (lost.left > 0) {
      lost.left -= dt;
      if (lost.left <= 0 || B.mode !== 'stage') { el.classList.remove('on'); lost.left = 0; lost.next = U.rand(D.LOST.gap[0], D.LOST.gap[1]); }
      return;
    }
    if (B.mode !== 'stage' || UI.modalKey || !S().named) return;
    lost.next -= dt;
    if (lost.next > 0) return;
    { const got = S().lostGot || {}, set = lostSet(), left = set ? D.LOST.items.slice(set.from, set.from + set.n).filter((x, i) => !got[set.from + i]) : [];
      lost.item = U.pick(left.length ? left : D.LOST.items.slice(0, S().story.lost ? 10 : 5)); }
    lost.left = D.LOST.life;
    el.innerHTML = ibox(lost.item.icon, 30); el.setAttribute('aria-label', lost.item.name);
    el.style.left = Math.round(U.rand(50, 72)) + '%';
    el.classList.add('on');
  }
  UI.lostShow = () => { lost.next = 0; };
  /** 지금 묶음을 다 모았으면 delay 뒤에 보상과 장면 */
  function lostCheckDone(delay) {
    const s = S(), got = s.lostGot || {}, set = lostSet();
    if (!set || !D.LOST.items.slice(set.from, set.from + set.n).every((x, i) => got[set.from + i])) return;
    s.story[set.story] = 1;
    // 다이아는 표시와 함께 바로 넣고(알림 전에 꺼도 남게), 장면은 세이브의 대기열에 (가려도, 꺼도 다음에 들려준다)
    G.gain({ gem: set.done });
    storyOnce(set.story, delay);
    storySoon(delay, () => { bump('cur-gem'); UI.toast('분실물을 다 모았어요! 다이아 +' + set.done, 'good'); });
  }
  /** 자리를 비운 동안 대원이 주워 둔 분실물을 고르기만 한다 (없으면 null). 받기를 누를 때 lostKeep으로 넣는다.
      뽑기는 받을 때까지 한 번만 하고 세이브(awayLost)에 둔다: 받기 전에 새로 고쳐 다시 뽑을 수 없게 */
  function lostAway(sec) {
    const s = S(), set = lostSet();
    if (!set || !s.named || sec < D.LOST.away) return null;
    const got = s.lostGot || {}, left = [];
    for (let i = set.from; i < set.from + set.n; i++) if (!got[i]) left.push(i);
    if (!left.length) return null;
    if (s.awayLost == null) { const out = s.allies.slots.filter(Boolean); s.awayLost = Math.random() < D.LOST.awayP ? { i: U.pick(left), who: out.length ? U.pick(out) : '' } : 0; }
    const f = s.awayLost;
    if (!f) return null;
    if (left.indexOf(f.i) < 0) f.i = U.pick(left);      // 뽑아 둔 것을 그사이 찾았으면 남은 것 가운데서
    return { i: f.i, item: D.LOST.items[f.i], who: D.ALLY_ORDER.indexOf(f.who) >= 0 ? D.ALLIES[f.who].name : '' };      // 동료 목록에 있는 이름만 (손으로 고친 코드의 'toString' 같은 값을 거른다)
  }
  /** 고른 분실물을 넣는다. 이미 찾은 것이면 넣지 않는다 */
  function lostKeep(f) {
    const s = S(), got = s.lostGot || (s.lostGot = {});
    if (got[f.i]) return false;
    got[f.i] = 1; s.cnt.lost = (s.cnt.lost || 0) + 1; G.gain({ gem: D.LOST.gem });
    return true;
  }
  /** 지금 모으는 묶음 (다 모았으면 null) */
  function lostSet() { return D.LOST.sets.find((x) => !S().story[x.story]) || null; }
  UI.update = function (dt) {
    const s = S(), C = G.C;
    setText('t-gold', U.fmt(s.gold));
    setText('t-gem', U.fmt(s.gem));
    setText('t-lv', 'Lv.' + s.lv);
    setText('t-name', s.heroName);
    {
      // 기사 머리 위 별명표: 싸우는 동안만, 연출 중이나 말풍선이 떠 있을 때는 숨긴다
      // (기사와 동료의 말풍선이 별명표 자리를 덮는다. 기사 말풍선 머리에는 별명이 이미 적혀 있다)
      const tag = $('herotag'), nk = G.nickOwned(s.nick) ? D.NICK[s.nick].name : '';
      const show = !!nk && B.hero.state !== 'dead' && !B.intro && !$('game').classList.contains('titling') && !$('story').classList.contains('on') && !$('bubble-hero').classList.contains('on');
      setText('herotag', nk);
      setCls(tag, 'on', show, 'herotagOn');      // 글자와 다른 칸에 둔다 (같은 칸이면 매 프레임 글자를 다시 쓴다)
      if (show) { tag.style.left = G.R.cssX(B.hero.x) + 'px'; tag.style.top = (G.R.cssY(B.hero.y - 30) - 16) + 'px'; }
    }
    setW('t-exp', s.exp / D.expNeed(s.lv));
    // 콤보: 5번 이상 연속으로 때리면 보인다
    const cb = B.comboT > 0 ? B.combo : 0, cel = $('combo');
    if (cache.combo !== cb) {
      cache.combo = cb; setCls(cel, 'on', cb >= 5, 'comboOn');
      if (cb >= 5) { $('t-combo').textContent = U.comma(cb); cel.classList.remove('pop'); void cel.offsetWidth; cel.classList.add('pop'); cel.classList.toggle('hot', cb >= 50); }
    }
    setText('t-exppct', (s.exp / D.expNeed(s.lv) * 100).toFixed(2) + '%');
    setText('t-power', U.fmt(C.power));

    const field = $('field');
    const special = B.mode !== 'stage';
    setCls(field, 'bossmode', special, 'bossmode');
    setCls(field, 'dgmode', B.mode === 'dungeon' || !!(B.hold && UI.climb), 'dgmode');      // 연속 등반의 층 사이 쉼에도 '나가기'를 그대로 둔다 (그 자리의 출석부가 눌리지 않게)
    if (B.mode === 'dungeon') {
      const def = D.DUNGEONS[B.dg.type];
      setText('t-stage', B.dg.type === 'tower' ? B.dg.lv + '층' : B.dg.type === 'raid' ? '토벌' : B.dg.type === 'rush' ? (B.dg.killed + 1) + '번째' : 'Lv.' + B.dg.lv);
      setText('t-chapter', def.name);
    } else {
      setText('t-stage', D.stageLabel(s.stage));
      setText('t-chapter', D.chapterOf(s.stage).name);
    }
    if (special) {
      // 보스전과 던전에서는 보스 도전 줄을 내린다 (진 뒤 기다리는 중이면 #stagebox.wait 규칙이 .bossmode 숨김을 이겨, 싸우는 동안에도 '더 강해지면 재도전, 보스 도전!'이 보이고 안내 고리가 그 단추를 짚었다)
      setCls($('stage-prog'), 'ready', false, 'bossready');
      if (B.mode === 'dungeon') setText('t-bname', D.DUNGEONS[B.dg.type].name);
      if (B.mode === 'dungeon' && B.dg.type === 'raid') {
        const r = S().raid, score = Math.floor(B.dg.dmg / B.dg.unit), next = r.got < D.RAID_TIERS.length ? D.RAID_TIERS[r.got] : r.total + score || 1;
        setW('t-bhp', Math.min(1, (r.total + score) / next));
        setText('t-bhptxt', '점수 ' + U.comma(score) + ', 누적 ' + U.comma(r.total + score));
      } else if (B.mode === 'dungeon' && B.dg.type === 'gold') {
        setW('t-bhp', 1 - B.dg.killed / B.dg.total);
        setText('t-bhptxt', '남은 미믹 ' + (B.dg.total - B.dg.killed) + ' / ' + B.dg.total);
      } else if (B.boss) {
        if (B.mode !== 'dungeon') setText('t-bname', B.boss.name);
        setW('t-bhp', B.boss.hp / B.boss.maxHp);
        setText('t-bhptxt', U.fmt(Math.max(0, B.boss.hp)) + ' / ' + U.fmt(B.boss.maxHp));
      }
      setText('t-btime', Math.ceil(B.timeLeft) + '초');
      setW('t-btimer', B.timeLeft / B.timeMax);
    } else {
      const kn = B.killsNeed(), k = Math.min(B.kills, kn);
      if (cache.pips !== k + '/' + kn) {
        cache.pips = k + '/' + kn;
        for (let i = 0; i < pipEls.length; i++) { pipEls[i].style.display = i < kn ? '' : 'none'; pipEls[i].classList.toggle('on', i < k); }
      }
      // 자동 도전이 꺼졌거나, 진 뒤 더 강해지기를 기다리는 중이면 직접 도전할 수 있게 버튼을 띄운다
      const wait = G.bossWaiting();
      setCls($('stage-prog'), 'ready', B.canChallenge() && !B.hold && (!s.autoBoss || wait), 'bossready');      // 연속 등반의 층 사이 쉼에는 띄우지 않는다 (쉼에 시작한 보스전에 '나가기'가 남는다)
      setCls($('btn-autoboss'), 'on', s.autoBoss, 'autoboss');
      setCls($('stagebox'), 'wait', wait, 'bosswait');
      setCls($('stagebox'), 'weak', G.bossWeak(), 'bossweak');      // 진 뒤로 아직 약하면 보스 버튼을 조르지 않는다 (안내 고리가 강화를 짚는 동안)
    }

    // 스킬 슬롯
    if (slotSig !== s.skills.slots.join() + '|' + G.skillSlotsOpen()) renderSkillbar();
    for (let i = 0; i < 4; i++) {
      const key = s.skills.slots[i], el = $('ss-' + i);
      if (!key || !el) continue;
      const cd = B.cd[key] > 0 ? B.cd[key] : 0, total = D.SKILLS[key].cd;
      const p = Math.ceil(cd / total * 20) * 5;
      if (cache['cd' + i] !== p) { cache['cd' + i] = p; el.firstChild.nextSibling.style.setProperty('--p', p + '%'); }
      const txt = cd > 0 ? (cd >= 10 ? '' + Math.ceil(cd) : cd.toFixed(1)) : '';
      if (cache['cdt' + i] !== txt) { cache['cdt' + i] = txt; el.lastChild.textContent = txt; }
      setCls(el, 'ready', cd <= 0, 'rdy' + i);
    }
    setCls($('btn-auto'), 'on', s.skills.auto && G.autoSkillOpen(), 'autoskill');
    setCls($('btn-auto'), 'locked', !G.autoSkillOpen(), 'autolock');
    setCls($('btn-speed'), 'on', G.speedNow() > 1, 'speedon');
    setCls($('btn-speed'), 'locked', G.speeds().length < 2, 'speedlock');
    setText('t-speed', '×' + G.speedNow());

    // 퀘스트
    const q = G.questState();
    const qt = q.q.text + '|' + q.cur + '|' + q.done;
    if (cache.quest !== qt) {
      cache.quest = qt;
      // 완료하면 '받기 ▶'. 이름이 길면 이름 쪽이 줄어들고 '받기 ▶'는 늘 다 보인다 (#questbar.done .qtext)
      $('t-quest').innerHTML = '<span class="qname">' + q.q.text + '</span> <small>' + (q.done ? '받기 ▶' : '(' + U.comma(q.cur) + '/' + U.comma(q.need) + ')') + '</small>';
      $('questbar').classList.toggle('done', q.done);
      $('t-qreward').textContent = q.q.r;
    }

    tSlow += dt; tAff += dt;
    updateGuide(dt);
    storyTick();
    // 오늘 처음 들어오면 (편지, 이름 짓기가 끝난 뒤) 출석부를 한 번 펼친다.
    // 켜 둔 채 날이 바뀌어 다시 펼칠 때는 손을 뗀 지 1.5초가 지난 뒤에 (두드리는 손가락에 바로 닫히지 않게).
    // 보상 카드와 배너(재소환 축하의 본부 증축 줄 같은 것)가 사라진 뒤에
    // 처음 시작한 날은 첫 싸움부터 보여 주고, 몇 스테이지 지난 뒤에 펼친다
    if (!UI.attendShown && G.attendCan() && (G.unlocked(4) || U.today(s.created) !== U.today()) && !UI.modalKey && !UI.sleeping && !lateStory() && !story && s.introSeen && s.named && B.mode === 'stage' &&
        !document.querySelector('.claimpop') && !(UI.attendDay && performance.now() - UI.lastInput < 1500)) {
      UI.attendT = (UI.attendT || 0) + dt;
      // 배너는 펼치는 순간에만 본다 (배속으로 빠르게 오를 때는 클리어 배너와 다음 보스 경고 사이가 3초보다 짧다)
      // 펼치는 순간에는 손을 뗀 지 1.5초가 지나야 한다 (첫 접속에 전투 화면을 두드리던 손가락에 바로 닫히지 않게).
      // 화면을 누르고 있는 동안에도 펼치지 않는다 (누르는 동안은 손댄 때가 새로 적히지 않아, 손가락 밑에 뜬 창이 뗄 때 닫힐 수 있다)
      if (UI.attendT > 1.5 && performance.now() - (UI.bannerT || -1e9) > 1600 && performance.now() - UI.lastInput > 1500 && !fingers && !hold) { UI.attendShown = true; UI.attendDay = false; openAttend(); }
    } else UI.attendT = 0;
    checkAfk();
    // 오래 만지지 않으면 절전으로 넘어간다 (보스전, 던전, 이야기는 끝난 뒤에)
    { const m = G.sleepMin();
      if (m && !UI.sleeping && B.mode === 'stage' && performance.now() - UI.lastInput >= m * 60000 && !$('story').classList.contains('on')) UI.sleep(true); }
    if (tAff > 0.25 && !UI.sleeping) { tAff = 0; refreshAfford(); }
    lostTick(dt);
    // 접속하고 조금 지나면 오늘의 당번이 한마디 (출전 중일 때만, 접속마다 한 번)
    if (!UI.dutySaid && B.mode === 'stage' && s.named && !UI.modalKey && G.chatLevel() > 0) {
      UI.dutyT = (UI.dutyT || 0) + dt;
      const d = G.duty();
      if (UI.dutyT > 6) { UI.dutySaid = true; if (d && B.allies.some((x) => x.key === d)) G.emit('say', d, D.DUTY.line[d]); }
    }
    if (tSlow > 0.5) {
      tSlow = 0;
      { const n = G.cheerStep(); if (cache.cheer !== n) { cache.cheer = n; const el = $('btn-cheer'); el.style.display = n ? '' : 'none'; el.querySelector('em').textContent = '+' + U.pct(n * D.CHEER.per); } }
      ['atk', 'gold'].forEach((k) => {
        const el = $('buff-' + k), on = G.buffOn(k);
        setCls(el, 'on', on, 'buff' + k);
        const inf = G.owns('noAds'), t = on && !inf ? U.clock((s.buffs[k] - Date.now()) / 1000) : (k === 'atk' ? '공격×2' : '골드×2'), left = G.buffLeft(k);
        if (cache['bt' + k] !== t + left + inf) { cache['bt' + k] = t + left + inf; el.querySelector('em').textContent = t; const d = el.querySelector('.dot'); d.classList.toggle('on', !on && left > 0); d.classList.add('num'); d.textContent = left; el.classList.toggle('spent', !on && !left); }
      });
      // 브라우저 상단 바 색을 지금 장면의 하늘색에 맞춘다
      const sky = UI.sleeping ? '#000000' : G.R.skyTop();
      if (cache.sky !== sky) { cache.sky = sky; const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', sky); }
      if (G.mailTick()) { const mb = $('btn-mail'); mb.classList.remove('ring'); void mb.offsetWidth; mb.classList.add('ring'); sfx('page'); }
      // 자동 재소환이 켜져 있으면 막힘 알림은 띄우지 않는다 (막는 것이 풀리면 저절로 재소환하고 배너가 알려 준다)
      const autoRb = s.auto.rb && G.unlocked(D.AUTO_UNLOCK.rb);
      // 일지를 받은 뒤 보스전이 이어져 미뤄 둔 재소환은 보스전이 끝나고 창과 이야기가 없을 때 잇는다
      if (UI.rbAfterAway && !(+s.awayPend >= 60) && B.mode === 'stage' && !B.hold && !UI.modalKey && B.hero.state !== 'dead' && !UI.storyBusy()) { UI.rbAfterAway = false; ACT.rebirthYes(); }
      // 연속 등반의 층 사이 쉼(B.hold)에는 하지 않는다 (등반이 끝난 뒤에 한다)
      if (autoRb && rebirthReady() && B.mode === 'stage' && !B.hold && !UI.modalKey && B.hero.state !== 'dead' && !UI.storyBusy()) {
        // 받지 않은 방치 보상이 있으면 받은 뒤에 한다 (재소환 축하와 방치 일지가 겹치지 않게)
        // 따로 토스트를 띄우지 않는다 (토스트 자리가 재소환 배너의 증표, 본부 증축 줄을 가린다. 제목을 '자동 재소환'으로 늘리면 좁은 화면에서 콤보 숫자에 닿는다)
        if (!(+s.awayPend >= 60)) ACT.rebirthYes();
      } else if (!autoRb && !UI.stuckTold && !UI.sleeping && G.rebirthHint().k === 'ok' && stuck()) { UI.stuckTold = true; UI.toast('지금 재소환하면 증표 +' + U.comma(G.rebirthGain()) + ' (성장\u00a0›\u00a0재소환)', 'good'); UI.dirty = true; }
      const ev = G.event();
      { const nx = nextUnlock(), key = nx ? nx.join() : '';
        if (cache.nx !== key) { cache.nx = key; $('nextchip').style.display = nx ? '' : 'none'; if (nx) { $('t-next').textContent = nx[1]; $('t-nextat').textContent = D.stageLabel(nx[0]); } } }
      if (cache.ev !== ev.name) { cache.ev = ev.name; $('t-event').textContent = ev.name + ': ' + ev.desc.split(', ')[0]; $('evchip').classList.toggle('weekend', !!ev.weekend); $('evchip').classList.add('mini'); $('btn-event').style.display = ''; G.calc(); }
      // 오늘의 이벤트: 하루 한 번 창으로 알려 준다. 창과 이야기 없이 3초가 지난 뒤, 배너, 알림, 보상 카드가 모두 사라진 때에.
      // 처음 시작한 날은 던전이 열린 뒤에 (그 전에는 전투 화면의 이벤트 버튼만)
      // 손을 뗀 지 4초가 지나야 띄운다 (안내 고리는 2.5초에 뜬다. 고리를 따라 누른 곳 위로 창이 바로 덮이지 않게)
      { const now = performance.now(), quiet = now - (UI.bannerT || -1e9) > 1600 && !$('toast-root').children.length && !document.querySelector('.claimpop');
        const open = G.unlocked(U.today(S().created) === U.today() ? D.NAV.find((n) => n.key === 'dungeon').unlock : 5);
        // 배너, 알림, 보상 카드, 보스전이 끝나고 3초 조용하면 띄운다. 빨리 오르는 중에는 2~3초마다 배너와 보스전이 와서 조용한 3초가 몇 분씩 오지 않으므로,
        // 세기 시작한 지 20초가 넘으면 그것들은 펼치는 순간만 막는다
        if (S().evSeen !== U.today() && S().named && open && !UI.modalKey && !UI.sleeping && !lateStory() && !$('story').classList.contains('on')) {
          if (!evQuiet) evQuiet = now;
          if (!quiet || B.mode !== 'stage') evCalm = 0; else if (!evCalm) evCalm = now;
          if (now - evQuiet >= 3000 && evCalm && (now - evCalm >= 3000 || now - evQuiet >= 20000) && now - UI.lastInput > 4000 && !fingers && !hold) { evQuiet = 0; evCalm = 0; S().evSeen = U.today(); openEvent(true); }
        } else { evQuiet = 0; evCalm = 0; } }
      if (navSig !== navSignature()) renderNav(); else updateDots();
      // MAX 단위 강화는 골드가 쌓일수록 살 수 있는 수가 달라지므로 주기적으로 다시 그린다
      if (UI.tab === 'grow' && UI.sub.grow === 'up' && s.opt.mult === 'max' && !hold) UI.dirty = true;
    }
    if (UI.dirty && !UI.sleeping) renderPanel();   // 절전 중에 바뀐 것은 깨어날 때 한 번에 그린다
  };

  // ------------------------------------------------------------ 행동
  const ACT = {
    nav(arg) {
      const n = D.NAV.find((x) => x.key === arg);
      if (!G.unlocked(n.unlock)) return fail(lockText(n.unlock));
      if (UI.tab !== arg) { clearNew(); UI.tab = arg; $('panel').scrollTop = 0; const pb = $('panel-body'); pb.classList.remove('swap'); void pb.offsetWidth; pb.classList.add('swap'); }
      UI.dirty = true; renderNav(); sfx('tab');
    },
    // 다른 하위 탭으로 바꾸면 목록을 맨 위부터 보여 준다 (탭을 바꿀 때와 같게)
    sub(arg) { const p = arg.split(':'); clearNew(); if (UI.sub[p[0]] !== p[1]) $('panel').scrollTop = 0; UI.sub[p[0]] = p[1]; UI.dirty = true; sfx('tab'); },
    skillFill() {
      const ks = fillPick('skill').filter((k) => A.skillEquip(k));
      if (!ks.length) return nope();
      sfx('equip'); UI.toast(ks.map((k) => D.SKILLS[k].name).join(', ') + ' 장착', 'good'); UI.dirty = true; B.react('skill');
    },
    allyFill() {
      const ks = fillPick('ally').filter((k) => A.allyDeploy(k));
      if (!ks.length) return nope();
      B.syncAllies(); sfx('equip'); UI.toast(ks.map((k) => D.ALLIES[k].name).join(', ') + ' 출전', 'good'); UI.dirty = true;
    },
    allyUpAll() {
      let n = 0, woke = null;
      D.ALLY_ORDER.forEach((k) => { const b = D.allyStars(S().allies.lv[k] || 0); while (A.allyLevelUp(k)) n++; const st = D.allyStars(S().allies.lv[k] || 0); if (st > b) woke = { k, st }; });
      if (!n) return nope();
      sfx('jackpot'); UI.toast('동료 레벨업 ' + n + '회', 'good'); UI.dirty = true;
      if (woke) UI.banner('★' + woke.st + ' 각성', 'gold', D.ALLIES[woke.k].name);
    },
    skillUpAll() {
      let n = 0;
      D.SKILL_ORDER.forEach((k) => { while (A.skillLevelUp(k)) n++; });
      if (!n) return nope();
      sfx('jackpot'); UI.toast('스킬 레벨업 ' + n + '회', 'good'); UI.dirty = true;
    },
    tmult(arg) { S().opt.tmult = +arg; UI.dirty = true; sfx('tab'); },
    mult(arg) { S().opt.mult = arg === 'max' ? 'max' : +arg; UI.dirty = true; sfx('tab'); },
    up(k) {
      const n = A.upgradeN(k, S().opt.mult || 1);
      if (n) { sfx('upgrade'); UI.flashKey = k; UI.dirty = true; B.react('upgrade'); return true; }
      if (S().up[k] < D.UP[k].max) fail('골드가 부족해요');
      return false;
    },
    hqUp(k) {
      if (A.hqUp(k)) { sfx('build'); UI.flashKey = k; UI.dirty = true; B.react('upgrade'); return true; }
      if ((S().hq[k] || 0) < D.HQ_MAX) fail('골드가 부족해요');
      return false;
    },
    hqAuto() { const n = A.hqAuto(); if (!n) return fail('골드가 부족해요'); sfx('build'); UI.toast('본부 증축 ' + n + '회', 'good'); UI.dirty = true; B.react('upgrade'); },
    trait(arg) { const p = arg.split(':'); if (A.trait(p[0], +p[1])) { sfx('upgrade'); UI.flashKey = p[0]; UI.dirty = true; return true; } fail(S().tp > 0 ? '더 올릴 수 없어요' : '특성 포인트가 없어요'); return false; },
    noteShow() { S().noteOff = {}; sfx('click'); UI.dirty = true; refreshModal(); },
    noteHide(k) { const s = S(); (s.noteOff || (s.noteOff = {}))[k] = 1; sfx('click'); UI.dirty = true; },
    traitReset() {
      const s = S(), used = s.traits.str + s.traits.vit + s.traits.agi + s.traits.luk;
      if (!used) return fail('초기화할 특성이 없어요');
      if (s.gem < D.TRAIT_RESET_COST) return fail('다이아가 부족해요');
      sfx('click');
      UI.modal({ key: 'confirm', title: '특성 초기화', body: '<p class="mtext" style="padding:8px 0">투자한 포인트 <b>' + U.comma(used) + '</b>' + U.josa(String(used), '을/를').slice(String(used).length) + ' 모두 돌려받아요.<br>다시 원하는 대로 투자할 수 있어요.</p>',
        foot: '<button class="btn gray" data-act="close">취소</button><button class="btn red" data-act="traitResetYes">초기화' + cost('ic_gem', D.TRAIT_RESET_COST) + '</button>' });
    },
    traitResetYes() { if (A.traitReset()) { sfx('confirm'); UI.closeModal(true); UI.toast('특성을 초기화했어요', 'good'); bump('cur-gem'); UI.dirty = true; } else { UI.closeModal(true); nope(); } },
    gearSel(arg) { const p = arg.split(':'); openGear(p[0], +p[1]); },
    equip(arg) { const p = arg.split(':'); if (A.equip(p[0], +p[1])) { sfx('equip'); UI.toast(gearName(p[0], +p[1]) + ' 장착', 'good'); UI.dirty = true; refreshModal(); B.react('gear', p[0]); } },
    equipBest() { if (A.equipBest(UI.sub.gear)) { sfx('equip'); UI.toast('제일 좋은 장비로 바꿨어요', 'good'); UI.dirty = true; B.react('gear', UI.sub.gear); } else UI.toast(S().gear[UI.sub.gear].own.some(Boolean) ? '이미 제일 좋은 장비예요' : '장착할 장비가 없어요'); },
    enhance(arg) {
      const p = arg.split(':');
      if (!A.enhance(p[0], +p[1])) { fail('강화석이 부족해요'); return false; }
      sfx('enhance'); UI.dirty = true; refreshModal();
      // 강화 성공 연출: 장비 칸이 번쩍이며 튀고, "+N 강화!"가 떠오른다
      const cell = document.querySelector('.modal .idetail .cell');
      if (cell) {
        cell.classList.add('enhpop');
        const t = document.createElement('i'); t.className = 'enhtext'; t.textContent = '+' + S().gear[p[0]].enh[+p[1]] + ' 강화!';
        cell.parentNode.appendChild(t); setTimeout(() => t.remove(), 700);
      }
      return true;
    },
    merge(arg) { const p = arg.split(':'); const t = A.merge(p[0], +p[1]); if (t) { sfx('merge'); UI.toast(gearName(p[0], +p[1] + 1) + ' ×' + t + ' 획득!', 'good'); UI.dirty = true; refreshModal(); } else fail('같은 장비 ' + D.MERGE_NEED + '개가 필요해요'); },
    mergeAll() { const r = A.mergeAll(UI.sub.gear); if (r.total) { sfx('merge'); UI.toast('합성 ' + r.total + '회, 최고 ' + gearName(UI.sub.gear, r.top), 'good'); UI.dirty = true; } else fail('합성할 장비가 없어요'); },
    skillSel(key) { openSkill(key); },
    allySel(key) { openAlly(key); },
    passClaim(a) {
      const [i, p] = String(a).split(':'), prem = p === 'p';
      if (prem && !G.owns('pass')) { UI.closeModal(true); if (!offer('pass', true)) fail('결제는 아직 준비 중이에요'); return; }
      const r = A.passClaim(+i, prem); if (!r) return nope();
      sfx('reward'); bump('cur-gem'); refreshModal(); updateDots(); UI.dirty = true; rewardPop('패스 보상', r);
    },
    passAll() { const r = A.passAll(); if (!r) return nope(); sfx('jackpot'); bump('cur-gem'); refreshModal(); updateDots(); UI.dirty = true; rewardPop('패스 보상', r); },
    iapBuy(k) { sfx('click'); UI.toast('결제는 아직 준비 중이에요', 'bad'); },
    starAuto() { const n = A.starAuto(); if (!n) return nope(); sfx('up'); UI.toast('별 강화 ' + n + '회', 'good'); UI.dirty = true; },
    // 모자라면 false 를 돌려 길게 누르던 것을 멈춘다 (다른 강화 버튼과 같게. 안 그러면 누르는 동안 알림이 끝없이 뜬다)
    // 최대 레벨에 닿아 멈출 때는 알리지 않는다 (버튼이 '최대'로 바뀐다. 성장 강화, 본부 증축과 같게. 별가루가 남았는데 '부족해요'가 뜨지 않게)
    starUp(k) { if (!A.starUp(k)) { if ((G.starS().lv[k] || 0) < D.STAR.max) fail('별가루가 부족해요'); return false; } sfx('up'); UI.dirty = true; return true; },
    allyTalk(key) { allyTalkLine(key, true); sfx('click'); refreshModal(); },
    skillEquip(key) { if (A.skillEquip(key)) { sfx('equip'); UI.dirty = true; refreshModal(); B.react('skill'); } else fail(G.skillSlotsOpen() ? '빈 칸이 없어요. 먼저 스킬을 해제하세요' : '스킬 칸이 아직 안 열렸어요'); },
    skillUnequip(key) { if (A.skillUnequip(key)) { sfx('cloth'); UI.dirty = true; refreshModal(); } },
    skillUp(key) { if (A.skillLevelUp(key)) { sfx('confirm'); UI.toast(D.SKILLS[key].name + ' Lv.' + S().skills.lv[key], 'good'); UI.dirty = true; refreshModal(); } else fail('같은 스킬이 더 필요해요'); },
    synergy() { openSynergy(); },
    allySkin(key) { if (!A.allySkinToggle(key)) return fail('Lv.' + D.ALLY_SKIN_LV + '부터 갈아입을 수 있어요'); sfx('cloth'); UI.dirty = true; refreshModal(); },
    wlook(i) { if (A.weaponLook(+i)) { sfx('equip'); refreshModal(); } },
    climb() {
      if (B.mode !== 'stage' || B.hold) return fail(busyMsg('입장'));      // 층 사이 쉼(B.hold)에도 이미 오르는 중이다 (새 등반으로 시작하면 앞에서 오른 층이 빠진다)
      const lv = S().dg.tower.lv;
      if (!B.enterDungeon('tower', lv + 1)) return fail(busyMsg('입장'));
      UI.climb = { from: lv, gem: 0, stone: 0, relic: 0 }; UI.closeModal(true); UI.dirty = true;
    },
    skillScroll(key) {
      const sk = S().skills;
      if (sk.n[key] >= D.skillNeed(sk.lv[key])) { fail('재료가 다 찼어요. 먼저 레벨업!'); return false; }
      if (!A.skillScroll(key)) { fail('두루마리가 부족해요 (던전\u00a0›\u00a0마법\u00a0서고)'); return false; }
      sfx('scroll'); UI.dirty = true; refreshModal(); return true;
    },
    weeklyClaim(k) {
      const r = A.claimWeekly(k);
      if (!r) return nope();
      sfx('reward'); bump('cur-gem'); refreshModal(); updateDots();
    },
    weeklyBonus() {
      const r = A.claimWeeklyBonus();
      if (!r) return nope();
      sfx('jackpot'); bump('cur-gem'); refreshModal(); updateDots(); rewardPop('주간 미션 보너스', { gem: r.gem, relic: D.WEEKLY_BONUS.relic });
    },
    features() { openFeatures(); },
    goFeat(k) {
      const f = D.FEATURES.find((x) => x.k === k);
      if (!f || !f.tab) return;
      if (!G.unlocked(D.NAV.find((n) => n.key === f.tab).unlock)) return fail(lockText(D.NAV.find((n) => n.key === f.tab).unlock));
      UI.closeModal(true); UI.tab = f.tab; if (f.sub) UI.sub[f.tab] = f.sub; $('panel').scrollTop = 0; UI.dirty = true; renderNav(); sfx('tab');
    },
    nick(k) { if (!G.nickOwned(k)) return fail('업적 ' + D.NICK_TIER + '단계를 받으면 얻어요'); A.nickSet(k); sfx('equip'); UI.dirty = true; refreshModal(); },
    claimPopClose(arg, el) { el.remove(); },
    missionGo(k) {
      const g = MISSION_GO[k]; if (!g) return;
      UI.closeModal(true); clearNew(); UI.tab = g[0]; if (g[1]) UI.sub[g[0]] = g[1]; $('panel').scrollTop = 0; UI.dirty = true; renderNav(); sfx('tab');
    },
    colTab(k) { UI.colTab = k; sfx('tab'); UI.dirty = true; },
    offlineX2() { if (UI.offlineClaim) UI.offlineClaim(true); },
    allyDeploy(key) { if (A.allyDeploy(key)) { B.syncAllies(); sfx('equip'); UI.toast(D.ALLIES[key].name + ' 출전!', 'good'); UI.dirty = true; refreshModal(); setTimeout(() => G.emit('say', key, D.ALLIES[key].talk.hi), 250); } else fail(G.allySlotsOpen() ? '빈 칸이 없어요. 먼저 동료를 쉬게 하세요' : lockText(D.ALLY_SLOT_UNLOCK[0])); },
    allyRecall(key) { if (A.allyRecall(key)) { B.syncAllies(); sfx('cloth'); UI.dirty = true; refreshModal(); } },
    allyUp(key) {
      const before = D.allyStars(S().allies.lv[key] || 0);
      if (!A.allyLevelUp(key)) return fail('같은 동료가 더 필요해요');
      const lv = S().allies.lv[key], st = D.allyStars(lv), li = D.ALLY_LOOK_STARS.indexOf(st);
      UI.dirty = true; refreshModal();
      if (st > before && li >= 0) {
        const nm = D.ALLIES[key].name, it = D.ALLY_LOOK[key][li];
        lookScene({ title: '★' + st + ' 각성!', from: G.allySkin(key, li) + '_idle_f0', to: G.allySkin(key, li + 1) + '_idle_f0', au: '255,215,120', back: () => openAlly(key),
          text: U.josa(nm, '이/가') + ' <b>' + it + '</b>' + U.josa(it, '을/를').slice(it.length) + ' 갖췄어요.<br>피해 +10%' });
      }
      if (st > before) {
        // 각성!
        sfx('jackpot'); UI.banner('★' + st + ' 각성', 'gold', D.ALLIES[key].name + ' 피해 +10%');
        const a = B.allies.find((x) => x.key === key);
        if (a) { B.emote(a, 'stars', 1.8); }
        G.emit('say', key, U.pick(['새로운 힘이 느껴져요!', '각성했다! 여신님 보셨죠?', '이 빛, 마음에 들어요!']));
      } else { sfx('confirm'); UI.toast(D.ALLIES[key].name + ' Lv.' + lv, 'good'); G.emit('say', key, D.ALLIES[key].talk.up); }
    },
    dgEnter(k) {
      const st = S().dg[k], def = D.DUNGEONS[k];
      if (def.keys && st.keys <= 0) return fail('오늘 입장 횟수를 다 썼어요');
      if (B.mode !== 'stage') return fail(busyMsg('입장'));
      if (B.enterDungeon(k, st.lv + 1)) { UI.closeModal(true); UI.dirty = true; } else fail(busyMsg('입장'));
    },
    dgSweep(k) {
      const st = S().dg[k];
      if (st.lv <= 0) return fail('한 번 클리어해야 소탕할 수 있어요');
      const r = B.sweep(k);
      if (!r) return fail('오늘 입장 횟수를 다 썼어요');
      sfx('reward'); UI.dirty = true; refreshModal(); rewardPop(D.DUNGEONS[k].name + ' 소탕', r);
    },
    sweepAll() {
      const sum = {}; let n = 0;
      D.DUNGEON_ORDER.forEach((k) => { if (!G.unlocked(D.DUNGEONS[k].unlock)) return; let r; while ((r = B.sweep(k))) { n++; for (const x in r) if (typeof r[x] === 'number') sum[x] = (sum[x] || 0) + r[x]; } });
      if (!n) return nope();
      sfx('jackpot'); bump('cur-gold'); UI.dirty = true; updateDots(); rewardPop('소탕 ' + n + '회', sum);
    },
    summon(arg) {
      const p = arg.split(':'), n = +p[1];
      if (S().gem < D.SUMMON_COST[n]) return fail('다이아가 부족해요');
      const res = A.summon(p[0], n);
      if (!res) return fail('아직 소환할 수 없어요');
      UI.dirty = true;
      showSummon(p[0], res);
    },
    rates(k) { openRates(k); },
    weekInfo(k) { openWeek(k); },
    dgInfo(k) { openDungeon(k); },
    noticeAll() { UI.noticeAll = true; sfx('click'); refreshModal(); },
    noticeOpen(id) { UI.noticeOpen = UI.noticeOpen === +id || (UI.noticeOpen === undefined && +id === D.NOTICES[0].id) ? 0 : +id; sfx('click'); refreshModal(); },
    goGrow() { UI.closeModal(true); UI.sub.grow = 'up'; ACT.nav('grow'); },
    dexKill() {
      const r = A.dexKillClaim();
      if (!r) { nope(); return; }
      sfx('reward'); bump('cur-gem'); UI.dirty = true;
      const b = $('mbody'), y = b ? b.scrollTop : 0; openJournal('dex'); if ($('mbody')) $('mbody').scrollTop = y;
      rewardPop('처치 보상 ' + r.n + '개', { gem: r.gem });
    },
    dexClaim(ci) {
      const r = A.dexClaim(ci === 'sp' ? 'sp' : +ci);
      if (!r) { fail(ci === 'sp' ? '던전의 상대를 모두 만나야 해요' : '이 챕터의 몬스터 다섯과 보스를 모두 만나야 해요'); return; }
      sfx('reward'); bump('cur-gem'); UI.dirty = true;
      const b = $('mbody'), y = b ? b.scrollTop : 0; openJournal('dex'); if ($('mbody')) $('mbody').scrollTop = y;
      rewardPop('도감 보상', { gem: r }, '공격력과 체력 +1%');
    },
    questGo() {
      const st = G.questState();
      if (st.done) { ACT.quest(); refreshModal(); return; }
      if (!st.q.go && !st.q.act) return;
      UI.closeModal(true); ACT.quest();
    },
    quest() {
      const st = G.questState();
      if (st.done) { const r = A.claimQuest(); sfx('reward'); bump('cur-gem'); UI.dirty = true; B.react('quest'); rewardPop('의뢰 완료!', { gem: r }); } else if (st.q.act === 'weekly') openDaily('week'); else if (st.q.act === 'looks') openLooks();
      else if (st.q.go && G.unlocked(D.NAV.find((n) => n.key === st.q.go).unlock)) {
        if (st.q.sub && UI.sub[st.q.go] !== st.q.sub) { UI.sub[st.q.go] = st.q.sub; $('panel').scrollTop = 0; }
        ACT.nav(st.q.go);
      }
      else if (!st.q.go && !UI.modalKey) openDaily('quest');
    },
    daily() { openDaily(); },
    claimAll(tab) {
      let gem = 0, scroll = 0, relic = [], n = 0;
      if (tab === 'ach') {
        D.ACH.forEach((a) => { let r; while ((r = A.claimAch(a.k))) { gem += r; n++; if (S().ach[a.k] === D.NICK_TIER) { UI.toast('별명 획득: ' + D.NICK[a.k].name, 'good'); if (!S().nick) A.nickSet(a.k); } } });
      } else if (tab === 'week') {
        G.weeklyState().list.forEach((x) => { const r = x.done && !x.claimed && A.claimWeekly(x.m.k); if (r) { gem += r.gem; scroll += r.scroll || 0; n++; } });
        const b = A.claimWeeklyBonus(); if (b) { gem += b.gem; relic = b.relic || []; n++; }
      } else {
        G.dailyState().list.forEach((x) => { const r = x.done && !x.claimed && A.claimDaily(x.m.k); if (r) { gem += r; n++; } });
        const b = A.claimDailyBonus(); if (b) { gem += b; n++; B.react('daily'); }
      }
      if (!n) return nope();
      sfx('jackpot'); bump('cur-gem');
      refreshModal(); updateDots(); UI.dirty = true;
      rewardPop('미션 보상 ' + n + '개', { gem, scroll, relicList: relic });
    },
    dailyClaim(k) { const r = A.claimDaily(k); if (r) { sfx('reward'); bump('cur-gem'); refreshModal(); UI.dirty = true; } else nope(); },
    dailyBonus() { const r = A.claimDailyBonus(); if (r) { sfx('jackpot'); bump('cur-gem'); refreshModal(); rewardPop('일일 미션 보너스', { gem: r }); B.react('daily'); } else nope(); },
    settings(tab) { if (!tab) saveDraft = ''; openSettings(tab); },
    setTab(k) { UI.setTab = k; sfx('tab'); refreshModal(); },
    credits() {
      UI.modal({ key: 'credits', title: '크레딧', body: '<p class="mtext credtext">캐릭터와 던전<b>0x72 DungeonTileset II</b>아이콘과 이펙트<b>Dungeon Crawl Stone Soup tiles</b>효과음과 음악<b>Kenney</b>글꼴<b>Pretendard, Galmuri</b><small>그림과 소리는 모두 CC0, 글꼴은 SIL OFL</small></p>',
        foot: '<button class="btn gray" data-act="settings" data-arg="' + UI.setTab + '">확인</button>' });
    },
    errors() { openErrors(); },
    errClear() { if (G.guard && G.guard.clear) G.guard.clear(); sfx('click'); openSettings(); },
    errCopy() {
      const text = (G.guard && G.guard.list ? G.guard.list() : []).map(errText).join('\n\n');
      copyText(text, () => UI.toast('복사했어요', 'good'), () => UI.toast('복사하지 못했어요. 화면을 찍어 주세요', 'bad'));
    },
    profile() { openProfile(); },
    looks() { openLooks(); },
    lookClaim() { const g = A.lookClaim(); if (!g) return nope(); sfx('reward'); bump('cur-gem'); UI.dirty = true; openLooks(); rewardPop('외형 모음 보상', { gem: g }, '공격력과 체력 +' + U.pct(D.LOOK_PER)); },
    chatOpt(n) { S().opt.chat = +n; sfx('click'); refreshModal(); },
    sleepOpt(n) { S().opt.sleepMin = +n; sfx('click'); refreshModal(); },
    reloadNew() { sfx('click'); G.reloadNew(); },
    sleepOn() { sfx('click'); UI.closeModal(true); UI.sleep(true, true); },
    wake() { if (nap && performance.now() - nap.t0 > 500) UI.sleep(false); },
    opt(k) { const o = S().opt; o[k] = !o[k]; sfx('click'); if (k === 'bgm') G.Audio.refresh(); if (k === 'awake') G.applyWake(); refreshModal(); },
    export() {
      const t = $('save-text'); t.value = saveDraft = G.exportSave(); t.select();
      copyText(t.value, () => UI.toast('세이브 코드를 복사했어요. 안전한 곳에 붙여 두세요', 'good'), () => UI.toast('세이브 코드를 복사해 보관하세요'));
    },
    import() {
      const t = $('save-text'); if (t) saveDraft = t.value;
      const S2 = G.readSave(saveDraft);
      if (!S2) return fail('올바른 세이브 코드가 아니에요');
      swapAsk('세이브 불러오기', S2, '불러올 세이브', 'importYes', '불러오기');
    },
    // 다른 창이 그사이 진행을 써서 멈췄으면 알림 없이 끝낸다 (멈춤 창이 이미 알려 준다)
    importYes() { if (G.importSave(saveDraft)) { saveDraft = ''; afterSwap('불러왔어요', 'good'); } else if (!G.held()) fail('올바른 세이브 코드가 아니에요'); },
    prevBack() { const p = G.prevSave(); if (!p) return refreshModal(); swapAsk('이전 세이브로 되돌리기', p.s, '이전 세이브', 'prevYes', '되돌리기'); },
    prevYes() { if (G.restorePrev()) afterSwap('되돌렸어요', 'good'); else if (!G.held()) fail('되돌리지 못했어요'); },
    badCopy() {
      const code = G.badCode();
      if (!code) return refreshModal();
      copyText(code, () => UI.toast('복사했어요', 'good'), () => { saveDraft = code; const t = $('save-text'); if (t) { t.value = code; t.select(); } UI.toast('위 칸에 넣었어요. 복사해 주세요'); });
    },
    reset() {
      UI.modal({ key: 'confirm', title: '데이터 초기화', body: '<p class="mtext" style="padding:8px 0">지금 진행을 지우고<br>처음부터 다시 시작할까요?' + (G.canUndo() ? '<br><small>7일 동안은 설정에서 되돌릴 수 있어요.</small>' : '') + '</p>', foot: '<button class="btn gray" data-act="settings" data-arg="save">취소</button><button class="btn red" data-act="resetYes">초기화</button>' });
    },
    resetYes() { if (!G.resetSave()) return; UI.tab = 'grow'; afterSwap('처음부터 다시 시작해요'); },
    boss() { if (B.hold) return; if (B.challengeBoss()) sfx('click'); },      // 연속 등반의 층 사이 쉼에는 받지 않는다 (자동 도전도 쉼에는 기다린다, battle.js)
    autoboss() { const s = S(); s.autoBoss = !s.autoBoss; if (s.autoBoss) s.bossWait = 0; sfx('click'); UI.toast(s.autoBoss ? '보스 자동 도전 켜짐' : '보스 자동 도전 꺼짐'); },
    autoskill() { if (!G.autoSkillOpen()) return fail('자동 스킬은 ' + lockText(D.AUTO_UNLOCK.skill)); const s = S(); s.skills.auto = !s.skills.auto; sfx('click'); },
    speed() { const s = S(), list = G.speeds(); if (list.length < 2) { if (G.unlocked(5) && offer('speed3')) return; return fail('배속은 ' + lockText(D.SPEED_UNLOCK[1.5])); } const i = list.indexOf(G.speedNow()); s.opt.speed = list[(i + 1) % list.length]; sfx('click'); if (s.opt.speed === 1.5 && !G.unlocked(D.SPEED_UNLOCK[2])) UI.toast('2배속은 ' + lockText(D.SPEED_UNLOCK[2])); },
    cheerInfo() {
      const n = G.cheerStep(), c = D.CHEER;
      UI.modal({ key: 'cheer', title: '여신의 응원', body: '<p class="mtext" style="padding:8px 0">지금 <b>' + n + '단계</b>: 공격력과 체력 +' + U.pct(n * c.per) + '<br><br>이번 원정의 최고 기록 근처에서 오래 막혀 있으면<br>' + (c.step / 60) + '분마다 한 단계씩 올라요. (최대 ' + c.max + '단계)<br>기록을 넘을 때마다 ' + c.clear + '단계씩 줄어들어요.</p>', foot: '<button class="btn gray" data-act="close">확인</button>' });
    },
    buff(k) { if (G.owns('noAds')) return UI.toast('가호가 늘 켜져 있어요', 'good'); if (!G.buffOn(k) && G.buffLeft(k) <= 0) { if (G.Ads.offerBuff(k)) return; if (offer('noAds')) return; return fail('오늘 가호는 다 받았어요. 내일 다시 채워져요'); } if (A.buff(k)) { sfx('buff'); B.emote(B.hero, 'hearts', 1.4); UI.toast('여신의 가호: ' + (k === 'atk' ? '공격력 2배' : '골드 획득 2배') + ' (' + (D.BUFF_DUR / 60) + '분, 오늘 ' + G.buffLeft(k) + '번 남음)', 'good'); } },
    bless(arg, el, ev) { const r = el.getBoundingClientRect(), R = G.R; B.bless(R.worldX(ev.clientX - r.left), R.worldY(ev.clientY - r.top)); },
    slot(i) {
      const s = S(), key = s.skills.slots[+i];
      if (+i >= G.skillSlotsOpen()) return fail(lockText(D.SKILL_SLOT_UNLOCK[+i]));
      if (!key) { if (G.unlocked(5)) ACT.nav('skill'); return; }
      if (!B.cast(key, false)) { if (B.cd[key] > 0) sfx('error'); } else s.cnt.skillTap = (s.cnt.skillTap || 0) + 1;
    },
    // 연속 등반의 층 사이 쉼(0.9초)에 누르면 등반을 끝낸다 (다음 층에 들어가지 않는다)
    leave() { if (B.mode !== 'dungeon' && B.hold && UI.climb) { B.hold = false; climbEnd(UI.climb); UI.dirty = true; return; } B.leaveDungeon(); },
    offlineClaim() { if (UI.offlineClaim) UI.offlineClaim(); },
    introOk() {
      const s = S();
      s.introSeen = true;
      if (!s.journal.some((e) => e.kind === 'intro')) { G.addLetter({ kind: 'intro', title: '첫 편지', body: INTRO, sign: '— 방치된 용사 일동' }); s.journalNew = Math.max(0, s.journalNew - 1); }
      sfx('confirm'); UI.closeModal(true); B.emote(B.hero, 'hearts', 1.8); G.emit('say', 'hero', '여신님이다!! 드디어!');
      G.save();
      if (!s.named) setTimeout(() => UI.openNaming(true), 900);
    },
    rename() { UI.openNaming(false); },
    nameOk() {
      const s = S(), el = $('name-input');
      const name = G.cleanName(el ? el.value : '');
      if (!name) return fail('이름을 한 글자 이상 지어 주세요');
      const first = UI.namingFirst;
      s.heroName = name; s.named = true;
      UI.closeModal(true); sfx('confirm'); UI.dirty = true;
      B.emote(B.hero, 'hearts', 1.8);
      G.emit('say', 'hero', first ? name + '! 마음에 들어요, 여신님!' : '오늘부터 저는 ' + name + '! 잘 부탁해요!');
      // 첫 이야기는 이름을 부르는 말풍선이 지나간 뒤에. 대기열에 넣어 두어 출석부가 먼저 뜨지 않게 한다 (lateStory)
      if (first && !s.story[0]) { if (!s.storyDue.includes(0)) s.storyDue.push(0); storyAt = performance.now() + 2600; }
      G.save();
    },
    journal() { openJournal(); },
    attend() { openAttend(); },
    relicSel(k) { openRelic(k); },
    storyNext() { storyStep(); },
    preset(i) { if (A.skillPreset(+i)) { sfx('equip'); UI.dirty = true; UI.toast('스킬 조합 ' + (+i + 1) + '번 (자동 저장)'); } },
    install() {
      UI.modal({ key: 'install', title: '홈 화면에 추가', body: '<p class="mtext" style="text-align:left">앱처럼 전체 화면으로 하고 싶다면<br><br><b>안드로이드 (크롬)</b><br>오른쪽 위 ⋮ 메뉴 › <b>홈 화면에 추가</b><br><br><b>아이폰 (사파리)</b><br>아래 공유 버튼 › <b>홈 화면에 추가</b><br><br><small>한 번 열고 나면 인터넷이 없어도 실행돼요.</small><br><br><small>아이폰 사파리는 일주일 넘게 안 들어오면 저장한 진행을 지울 수 있어요. 홈 화면에 추가해 두면 괜찮아요.</small><br><br><small>추가한 앱이 처음부터 시작되면, 하던 곳에서 세이브 코드를 내보내 앱에서 불러오면 돼요.</small></p>', foot: '<button class="btn gray" data-act="close">확인</button>' });
    },
    journalTab(t) { openJournal(t); sfx('tab'); },
    storyReplay(k) { UI.closeModal(true); playStory(k === 'end' || k === 'end2' ? k : +k, true); },
    runeRoll(type) {
      const r = A.runeRoll(type);
      if (!r) return fail(G.unlocked(D.RUNE_UNLOCK) ? '강화석이 부족해요' : lockText(D.RUNE_UNLOCK));
      const top = Math.max.apply(null, r.map((x) => x.g));
      sfx(top >= 3 ? 'jackpot' : 'enhance'); UI.dirty = true;
      UI.toast('각인: ' + r.map((x) => gname(x.g) + ' ' + D.RUNE_POOL.find((p) => p.k === x.k).label).join(' / '), top >= 3 ? 'good' : '');
    },
    relicUp(k) {
      const first = !(S().relic.lv[k]);
      if (!A.relicUp(k)) return fail('유물 조각이 부족해요');
      sfx(first ? 'jackpot' : 'enhance'); UI.toast(D.RELICS[k].name + (first ? ' 획득!' : ' Lv.' + S().relic.lv[k]), 'good');
      if (first) B.levelFx();
      refreshModal(); UI.dirty = true; updateDots();
    },
    records() { openRecords(); },
    skin(k) {
      const sk = D.SKINS.find((x) => x.k === k);
      if (S().skin.eq === k) return;
      if (!G.skinOwned(sk) && !sk.need && S().gem < sk.gem) return fail('다이아가 부족해요');
      if (!G.skinOwned(sk) && sk.need) return fail(sk.desc + ' 후 열려요');
      if (!A.skinSet(k)) return;
      sfx('equip'); $('avatar-spr').outerHTML = spr(G.heroSkin() + '_idle_f0', 1).replace('<i class="spr"', '<i id="avatar-spr" class="spr"');
      UI.toast(sk.name + ' 착용!', 'good'); B.emote(B.hero, 'stars', 1.4); openProfile();
    },
    autoOpt(k) {
      const s = S();
      if (!G.unlocked(D.AUTO_UNLOCK[k])) return fail(lockText(D.AUTO_UNLOCK[k]));
      s.auto[k] = !s.auto[k]; sfx('click'); UI.dirty = true;
      UI.toast((k === 'up' ? '자동 강화' : k === 'rb' ? '자동 재소환' : '자동 합성과 장착') + (s.auto[k] ? ' 켜짐' : ' 꺼짐'));
    },
    // 이벤트 버튼으로 먼저 본 날은 같은 창을 저절로 또 띄우지 않는다 (그날 처음 볼 때는 저절로 뜰 때처럼 당번 한마디도 함께)
    event() { const first = S().evSeen !== U.today(); S().evSeen = U.today(); openEvent(first); },
    lost() {
      if (!(lost.left > 0) || !lost.item) return;
      const it = lost.item; lost.left = 0; lost.next = U.rand(D.LOST.gap[0], D.LOST.gap[1]); $('lost').classList.remove('on');
      const s = S(); G.gain({ gem: D.LOST.gem }); s.cnt.lost = (s.cnt.lost || 0) + 1;
      sfx('reward'); bump('cur-gem'); UI.dirty = true; B.text(B.hero.x, B.hero.y - 40, '다이아 +' + D.LOST.gem, 'item');
      B.emote(B.hero, 'heart', 1.2); G.emit('say', 'hero', it.line);
      const got = s.lostGot || (s.lostGot = {}); got[D.LOST.items.indexOf(it)] = 1;
      lostCheckDone(3200);
    },
    mail() { openMail(S().mail.list.length || !G.noticeNew() ? 'mail' : 'notice'); },
    mailTab(t) { UI.mailTab = t; sfx('tab'); refreshModal(); },
    mailClaim(id) {
      const r = A.claimMail(id || null);
      if (!r.gem && !r.stone && !r.gold) return;
      sfx('reward'); if (r.gem) bump('cur-gem');
      refreshModal(); updateDots(); UI.dirty = true;
      rewardPop(id ? '우편을 받았어요' : '우편을 모두 받았어요', r);
    },
    petAdopt(k) {
      const p = D.PETS[k];
      if (!G.unlocked(p.unlock)) return fail(lockText(p.unlock));
      if (!A.petAdopt(k)) return fail('다이아가 부족해요');
      sfx('jackpot'); UI.toast(p.kind + ' ' + U.josa(p.name, '을/를') + ' 데려왔어요!', 'good'); UI.dirty = true; updateDots();
      setTimeout(() => G.emit('say', 'hero', U.pick(['귀여워! 같이 가자, ' + p.name + '!', p.name + ', 잘 부탁해!'])), 300);
    },
    petEquip(k) { if (A.petEquip(k)) { sfx('equip'); UI.dirty = true; UI.toast(D.PETS[k].name + ': ' + D.PETS[k].talk, 'good'); } },
    petUp(k) { const bt = G.petTier(k); if (A.petLevelUp(k)) { sfx('upgrade'); UI.dirty = true; const t = G.petTier(k); if (t > bt) { const it = D.PET_LOOK[k][t - 1]; if (stopHold()) holdDead = true; lookScene({ title: D.PETS[k].name + ' Lv.' + S().pets.lv[k], from: G.petSprite(k, t - 1), to: G.petSprite(k, t), au: '150,230,255', sc: 4, ok: '귀여워요!', text: U.josa(D.PETS[k].name, '이/가') + ' <b>' + it + '</b>' + U.josa(it, '을/를').slice(it.length) + ' 얻었어요.' }); } return true; } fail(S().pets.lv[k] >= D.PET_MAX_LV ? '최대 레벨이에요' : '골드가 부족해요'); return false; },
    colClaim(k) {
      const c = D.COL.find((x) => x.k === k), r = A.claimCol(k);
      if (!r) return nope();
      sfx('jackpot'); bump('cur-gem');
      UI.dirty = true; updateDots(); B.levelFx();
      rewardPop(c.name + ' 달성', { gem: r }, c.label + ' +' + Math.round(D.COL_BONUS * 100) + '%');
    },
    missionTab(t) { UI.missionTab = t; sfx('tab'); refreshModal(); },
    achClaim(k) {
      const a = D.ACH.find((x) => x.k === k), r = A.claimAch(k);
      if (!r) return nope();
      sfx('achieve'); bump('cur-gem');
      const nick = S().ach[k] === D.NICK_TIER; if (nick && !S().nick) A.nickSet(k);
      refreshModal(); updateDots(); B.react('quest');
      rewardPop('업적 달성', { gem: r }, nick ? '별명 ' + D.NICK[k].name + ' 획득' : a.name);
    },
    shopBuy(k) {
      const it = D.SHOP.find((x) => x.k === k), p = G.shopPrice(it);
      const r = A.shopBuy(k);
      if (!r) { if (G.shopBought(k) >= it.limit) return fail('오늘은 매진이에요'); return fail(p && p.cur === 'gold' ? '골드가 부족해요' : '다이아가 부족해요'); }
      sfx('buy');
      if (r.gold) bump('cur-gold');
      if (r.gem) bump('cur-gem');
      rewardPop(it.name, { gold: r.gold, gem: r.gem, stone: r.stone }, it.give.keys ? '던전 입장 +' + it.give.keys : '');
      if (k === 'free') { B.emote(B.hero, 'cash', 1.4); G.emit('say', 'hero', U.pick(['여신님 용돈이다!', '헤헤, 잘 쓸게요!'])); }
      UI.dirty = true; updateDots();
    },
    attendClaim() {
      const res = A.attend();
      if (!res) return nope();
      sfx('stamp'); setTimeout(() => sfx(res.idx === D.ATTEND.length - 1 ? 'jackpot' : 'reward'), 180);
      const k = res.r.gem ? 'gem' : 'stone';
      if (k === 'gem') bump('cur-gem');
      UI.dirty = true; updateDots();
      openAttend(res.idx);
      $('mfoot').innerHTML = '<button class="btn gray" data-act="close">확인</button>' + G.Ads.btn('attend', res.idx, '한 번 더 받기');
      // 7일차: 상자가 덜컹거리다 열리며 빛이 터진다
      if (res.idx === D.ATTEND.length - 1) {
        const c = document.querySelector('#modal-root .acell.d7');
        if (c) {
          c.classList.add('opening');
          setTimeout(() => { const ch = c.querySelector('.achest'); if (!ch) return; ch.innerHTML = ibox('chest_f2', 40); c.classList.add('opened'); sfx('chest'); }, 650);
        }
      }
      setTimeout(() => { if (UI.modalKey === 'attend') rewardPop('출석 ' + res.n + '일째', { [k]: res.r[k] }); }, res.idx === D.ATTEND.length - 1 ? 1100 : 450);
      B.emote(B.hero, 'hearts', 1.6);
      setTimeout(() => G.emit('say', 'hero', res.idx === D.ATTEND.length - 1 ? '일주일 개근! 여신님 최고예요!' : U.pick(['오늘도 와 주셨네요!', '여신님 출석 확인했어요!', '헤헤, 도장 꾹!'])), 400);
    },
    rankTry() {
      const next = G.nextRank();
      if (!next) return;
      if (S().lv < next.lv) return fail('레벨 ' + next.lv + '부터 도전할 수 있어요');
      if (B.mode !== 'stage') return fail(busyMsg('도전'));
      if (B.enterDungeon('trial', S().rank + 1)) { UI.dirty = true; } else fail(busyMsg('도전'));
    },
    rebirth() {
      const gain = G.rebirthGain(), s0 = S();
      if (!G.rebirthOpen()) return fail(lockText(D.REBIRTH.unlock));
      if (gain <= 0) return fail('더 멀리 가야 증표를 받을 수 있어요');
      if (B.mode !== 'stage') return fail('전투가 끝난 뒤에 재소환할 수 있어요');
      UI.modal({ key: 'rebirth', title: '재소환', body: '<div class="rays">' + spr(G.heroSkin() + '_idle_f0', 3) + '</div>' +
        '<p class="mtext">스테이지, 골드, 능력치 강화가 처음으로 돌아가요.<br>대신 <b>' + tki() + '여신의 증표 +' + U.comma(gain) + '</b>' + U.josa(String(gain), '을/를').slice(String(gain).length) + ' 받아요.</p>' +
        '<p class="mtext"><small>레벨, 특성, 장비, 스킬, 동료, 다이아, 본부는 그대로예요.' + (G.hqCan() ? '<br>남은 골드는 본부 증축에 써요.' : '') + '</small></p>',
        foot: '<button class="btn gold" data-act="rebirthYes">재소환!' + (s0.rbBonus ? '<small>증표 +30%</small>' : '') + '</button>' + (s0.rbBonus ? '' : G.Ads.btn('rebirth', '', '증표 +' + U.comma(Math.ceil(gain * 0.3)) + ' 더 받기')),
        onClose: () => { UI.rbAfterAway = false; } });      // 일지를 기다리는 사이 이 창을 다시 열어 닫으면 마음을 바꾼 것으로 본다
    },
    rebirthYes() {
      // 받지 않은 방치 보상이 있으면 그것부터 띄우고, 받으면 이어서 재소환한다 (재소환 축하와 방치 일지가 겹치지 않게. 받은 골드는 그 재소환의 본부 증축에 쓴다).
      // 이야기 때문에 지금 띄울 수 없으면 이야기 뒤에 일지를 띄우고 받은 뒤 이어서 한다. 보스전이나 던전 중이면 끝난 뒤에 다시 누른다
      if (+S().awayPend >= 60 && G.offerAway) {
        UI.closeModal(true);
        if (G.offerAway() && UI.modalKey === 'offline') { UI.rbAfterAway = true; return; }
        if (+S().awayPend >= 60) {
          if (B.mode === 'stage' && UI.storyBusy()) { UI.rbAfterAway = true; UI.toast('방치 보상부터 받고 재소환해요'); return; }
          return fail(busyMsg('재소환'));
        }
      }
      UI.rbAfterAway = false;
      if (B.mode !== 'stage') return fail(busyMsg('재소환'));      // 창을 연 사이 보스전이 시작됐으면 끝난 뒤에 (보스전 한가운데서 재소환하지 않게)
      const s = S(), best = s.rb.best;
      if (!G.rebirthOpen() || G.rebirthGain() <= 0) return fail('지금은 재소환할 수 없어요');
      const hq = A.hqAuto(), gain = A.rebirth();      // 사라질 골드는 먼저 본부 증축에 쓴다 (자동 재소환도 여기를 지난다)
      if (!gain) { UI.dirty = true; return fail('지금은 재소환할 수 없어요'); }      // 증축한 본부는 재소환과 상관없이 남는다
      B.init(); UI.closeModal(true); UI.dirty = true; renderNav(); UI.advT = performance.now(); UI.stuckTold = false;
      sfx('rebirth'); B.levelFx(); B.confetti(70);
      UI.banner('재소환', 'gold', tki() + '여신의 증표 +' + U.comma(gain) + (hq ? '<br>본부 증축 ' + hq + '회' : ''));
      G.addLetter({ kind: 'chapter', title: s.rb.n + '번째 재소환', body: '여신님, 또 불러 주셨네요!\n지난번엔 ' + D.stageLabel(best) + '까지 갔었죠.\n이번엔 증표가 ' + U.comma(s.rb.pts) + '개나 있으니까, 훨씬 빨리 갈게요.', sign: '— ' + s.heroName + ' 올림', meta: '여신의 증표 +' + U.comma(gain) });
      setTimeout(() => G.emit('say', 'hero', U.pick(['다시 처음부터! 근데 몸이 가벼워요!', '증표 받았다! 이번엔 더 멀리!', '여신님이 또 불러 주셨어!'])), 700);
      G.save();
    },
    close() { UI.closeModal(); },
    here() { G.takeOver(); },
    // 도장을 찍기 전의 출석부는 바깥을 눌러도 닫지 않는다 (두드리던 손가락에 도장 없이 닫히지 않게. × 로는 닫힌다)
    backdrop(arg, el, ev) { if (ev.target === el && !/^(offline|intro|naming|summon)$/.test(UI.modalKey) && !(UI.modalKey === 'attend' && G.attendCan())) UI.closeModal(); },
  };
  function bump(id) { const el = $(id); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

  // ------------------------------------------------------------ 초보 안내: 지금 의뢰를 하려면 눌러야 할 곳을 짚어 준다
  const q$ = (sel) => document.querySelector(sel);
  function navStep(tab, sub, subArg) {
    if (UI.modalKey) return null;
    if (UI.tab !== tab) return { el: q$('[data-act="nav"][data-arg="' + tab + '"]'), tip: D.NAV.find((n) => n.key === tab).name + ' 탭을 눌러 보세요' };
    if (sub && UI.sub[sub[0]] !== sub[1]) return { el: q$('[data-act="sub"][data-arg="' + subArg + '"]'), tip: '여기를 눌러 보세요' };
    return false;      // 이미 그 화면이다
  }
  function guideTarget() {
    const st = G.questState(), q = st.q;
    // 끝낸 의뢰는 의뢰 띠만 짚는다. 띠에 '받기 ▶'가 적혀 있어 풍선은 띄우지 않는다 (상단 바와 스킬 칸도 가리지 않게)
    if (st.done) return UI.modalKey ? null : { el: $('questbar'), tip: '' };
    // 자동 스킬이 열리기 전: 스킬을 직접 눌러 쓰는 법을 세 번까지 짚어 준다 (시트가 스킬 칸을 덮고 있으면 성장 탭으로 돌아왔을 때)
    { const s = S(), k = s.skills.slots[0];
      if (!UI.modalKey && k && !G.autoSkillOpen() && (s.cnt.skillTap || 0) < 3 && B.mode === 'stage' && !(B.cd[k] > 0) && $('ss-0') && !$('game').classList.contains('sheetup')) return { el: $('ss-0'), tip: '눌러서 스킬 사용' }; }
    let step, sel, tip = '눌러 보세요';
    const ok = (el) => (el && !el.classList.contains('cant') ? el : null);
    switch (q.t) {
      case 'up':
        step = navStep('grow', ['grow', 'up'], 'grow:up'); if (step !== false) return step;
        return { el: ok(q$('[data-act="up"][data-arg="' + q.k + '"]')), tip: '눌러서 강화, 길게 누르면 연속 강화' };
      case 'summon': case 'summonAll':
        step = navStep('summon', ['summon', 'sum'], 'summon:sum'); if (step !== false) return step;
        return { el: ok(q$('[data-act="summon"][data-arg="' + (q.k || 'gear') + ':11"]')), tip: '다이아로 소환!' };
      case 'stage': {
        if (UI.modalKey) return null;
        // 보스에게 진 뒤로 아직 충분히 강해지지 않았으면 보스 대신 강화를 짚는다 (자동 도전을 꺼 두었어도. 켜져 있으면 강해진 뒤 알아서 다시 도전한다)
        if (G.bossWeak()) {
          // 자동 강화가 켜져 있으면 골드는 알아서 쓰이므로 짚지 않는다
          if (S().auto.up && G.unlocked(D.AUTO_UNLOCK.up)) return null;
          step = navStep('grow', ['grow', 'up'], 'grow:up'); if (step !== false) return step;
          // 전투력에 들어가는 공격력, 체력만 짚는다 (골드 획득, 치명타 같은 싼 줄로 고리가 옮겨 다니지 않게)
          const up = ok(q$('[data-act="up"][data-arg="atk"]')) || ok(q$('[data-act="up"][data-arg="hp"]'));
          return up ? { el: up, tip: '눌러서 강화, 길게 누르면 연속 강화' } : null;
        }
        // 시트가 전투 화면을 덮고 있으면 보스 버튼이 가려 있으므로 성장 탭부터
        const bb = q$('#stage-prog.ready #btn-boss');
        if (bb && $('game').classList.contains('sheetup')) return navStep('grow');
        return { el: bb, tip: '보스에게 도전!' };
      }
      case 'cnt':
        switch (q.k) {
          case 'equip': {
            // 더 좋은 장비가 있는 부위의 최고 장착을 짚는다 (보던 부위에 있으면 그대로). 무기에 새것이 없으면 방어구나 장신구로
            const cur = UI.sub.gear, t = D.GEAR_TYPES.includes(cur) && betterGear(cur) ? cur : D.GEAR_TYPES.find(betterGear);
            if (!t) return null;
            step = navStep('gear', ['gear', t], 'gear:' + t); if (step !== false) return step; sel = '[data-act="equipBest"]'; tip = '가장 좋은 장비를 한 번에 장착'; break;
          }
          case 'merge': {
            // 합성할 수 있는 부위가 있으면 그 화면의 일괄 합성을 (보던 부위가 되면 그대로), 하나도 없으면 장비를 더 소환하게 한다
            const cur = UI.sub.gear, t = D.GEAR_TYPES.includes(cur) && A.anyMerge(cur) ? cur : D.GEAR_TYPES.find((x) => A.anyMerge(x));
            if (!t) {
              // 다이아가 11회 소환 값에 모자라면 소환 탭으로 데려가도 할 일이 없으므로 짚지 않는다 (다이아가 모이면 다시 짚는다)
              if (UI.modalKey || S().gem < D.SUMMON_COST[11]) return null;
              tip = '같은 장비 ' + D.MERGE_NEED + '개를 모아 보세요';
              if (UI.tab !== 'summon') return { el: q$('[data-act="nav"][data-arg="summon"]'), tip };
              step = navStep('summon', ['summon', 'sum'], 'summon:sum'); if (step !== false) return step;
              return { el: ok(q$('[data-act="summon"][data-arg="gear:11"]')), tip };
            }
            step = navStep('gear', ['gear', t], 'gear:' + t); if (step !== false) return step; sel = '[data-act="mergeAll"].gold'; tip = '같은 장비 5개로 합성'; break;
          }
          case 'enhance': {
            if (UI.modalKey === 'gear') return { el: ok(q$('[data-act="enhance"]')), tip: '강화석으로 강화' };
            // 보던 부위에 장착한 장비가 없으면 (합성하다 장신구 화면에 남은 경우 등) 장착한 장비가 있는 부위로
            const cur = UI.sub.gear, has = (x) => S().gear[x].eq >= 0;
            const t = D.GEAR_TYPES.includes(cur) && has(cur) ? cur : D.GEAR_TYPES.find(has) || cur;
            step = navStep('gear', ['gear', t], 'gear:' + t); if (step !== false) return step; sel = '.grid .cell.eq'; tip = '장착한 장비를 눌러 강화'; break;
          }
          // 자동 스킬(2-5)이 열리기 전에는 자동으로 쓴다고 말하지 않는다 (그때는 스킬 칸을 눌러 쓴다)
          case 'skillEquip': step = navStep('skill'); if (step !== false) return step; sel = '[data-act="skillEquip"]'; tip = G.autoSkillOpen() ? '스킬을 장착하면 자동으로 써요' : '스킬을 장착해 보세요'; break;
          case 'allyDeploy': step = navStep('ally', ['ally', 'ally'], 'ally:ally'); if (step !== false) return step; sel = '[data-act="allyDeploy"]'; tip = '동료를 출전시켜 함께 싸워요'; break;
          case 'trait': step = navStep('grow', ['grow', 'trait'], 'grow:trait'); if (step !== false) return step; sel = '[data-act="trait"]:not(.cant)'; tip = '특성 포인트를 써 보세요'; break;
          case 'dg_gold': case 'dg_stone': case 'tower':
            // 보스전이나 던전 중에는 들어갈 수 없으므로 짚지 않는다 (끝나면 다시 짚는다)
            if (B.mode !== 'stage') return null;
            step = navStep('dungeon'); if (step !== false) return step;
            sel = '[data-act="dgEnter"][data-arg="' + (q.k === 'dg_gold' ? 'gold' : q.k === 'dg_stone' ? 'stone' : 'tower') + '"]'; tip = '던전에 들어가 보세요'; break;
          default: return null;
        }
        if (UI.modalKey) return null;
        return { el: ok(q$(sel)), tip };
    }
    return null;
  }
  // 목록 아래에 가려진 대상은 손을 뗀 지 2.5초가 지나고 패널 스크롤도 2.5초 멈췄을 때, 대상이 보일 만큼 한 번만 내려 준다.
  // 화면에 손가락이 닿아 있거나 길게 누르는 중에는 내리지 않는다 (fingers, hold).
  // 사람이 다시 올리면 그 화면에서는 더 내리지 않는다 (다른 화면에 다녀오면 다시 한 번). paneT: 패널이 마지막으로 움직인 때
  // 부드럽게 굴리지 않고 바로 옮긴다 (굴러가는 중에 탭을 바꾸면 새 화면이 엉뚱한 자리에 멈춘다)
  let guideScroll = '', guideView = '', paneT = 0;
  function visibleRect(el) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const pane = el.closest('#panel');
    if (pane) {
      const p = pane.getBoundingClientRect();
      // 하위 탭 줄은 패널 맨 위에 붙어 있어 그대로 짚는다. 목록은 그 탭 줄 밑에 가려 있으면 짚지 않는다
      // (탭 줄이 없는 던전, 스킬 화면은 패널 위끝이 기준. 맨 위 카드의 버튼도 짚을 수 있게)
      const bar = pane.querySelector('.tabs'), topY = bar ? bar.getBoundingClientRect().bottom - 6 : p.top;
      if (!el.closest('.tabs') && r.top < topY) return null;
      if (r.bottom > p.bottom) {
        const k = S().quest.idx + '|' + (el.dataset.act || '') + '|' + (el.dataset.arg || '');
        if (guideScroll !== k && !fingers && !hold && performance.now() - paneT > 2500) { guideScroll = k; pane.scrollTop += r.bottom - p.bottom + 12; }
        return null;
      }
    }
    if (r.bottom < 0 || r.top > window.innerHeight) return null;
    return r;
  }
  let guideT = 0, guideKey = '';
  function updateGuide(dt) {
    guideT += dt;
    if (guideT < 0.2) return;
    guideT = 0;
    const s = S(), g = $('guide');
    const view = UI.tab + ':' + UI.sub[UI.tab];
    if (view !== guideView) { guideView = view; guideScroll = ''; }
    const early = s.quest.idx < D.GUIDE.length && G.cleared() < 60;
    const idle = (performance.now() - UI.lastInput) / 1000;
    // 이야기가 나오는 동안(배너도)과 곧 들려줄 미뤄 둔 첫 이야기가 있는 동안은 고리를 숨긴다 (이야기 상자와 함께 뜨지 않게)
    const want = s.opt.guide !== false && early && s.introSeen && s.named && !$('game').classList.contains('titling') && !story && !(s.storyDue.length > 0 && storyFree(false));
    const t = want ? guideTarget() : null;
    const r = t && idle >= (G.questState().done ? 1 : 2.5) && visibleRect(t.el);
    if (!r) { g.classList.remove('on'); guideKey = ''; return; }
    const app = $('app').getBoundingClientRect(), pad = 4;
    const ring = g.firstChild, tip = g.lastChild;
    // 화면 끝에 붙은 대상(끝낸 의뢰 띠, 아래 탭)은 고리를 화면 안으로 들이고, 그때는 크기 맥박 없이 빛만 맥박친다 (옆선이 밖으로 밀려 안 보이지 않게)
    const x0 = r.left - app.left - pad, x1 = r.right - app.left + pad, L = Math.max(2, x0), R = Math.min(app.width - 2, x1);
    ring.classList.toggle('edge', L !== x0 || R !== x1);
    ring.style.left = L + 'px'; ring.style.top = (r.top - app.top - pad) + 'px';
    ring.style.width = (R - L) + 'px'; ring.style.height = (r.height + pad * 2) + 'px';
    tip.firstChild.textContent = t.tip;
    tip.style.display = t.tip ? '' : 'none';      // 안내 글이 없는 대상(끝낸 의뢰 띠)은 고리만
    // 말풍선은 대상 위쪽에, 위가 좁으면 아래쪽에. 하위 탭은 늘 아래쪽에 (바로 위의 상단 바나 의뢰 띠를 가리지 않게)
    const above = !t.el.closest('.tabs') && r.top - app.top > 60;
    tip.classList.toggle('below', !above);
    // 글자 수가 많은 안내도 화면 밖으로 나가지 않게, 풍선 너비의 절반만큼 안쪽에 둔다
    const hw = (tip.offsetWidth || t.tip.length * 11.5 + 26) / 2 + 6;
    const cx = Math.max(hw, Math.min(app.width - hw, r.left - app.left + r.width / 2));
    tip.style.left = cx + 'px';
    tip.style.top = (above ? r.top - app.top - pad - 8 : r.bottom - app.top + pad + 8) + 'px';
    tip.style.setProperty('--ax', (r.left - app.left + r.width / 2 - cx) + 'px');
    const key = t.tip + Math.round(r.left) + Math.round(r.top);
    if (!g.classList.contains('on') || key !== guideKey) { g.classList.remove('on'); void g.offsetWidth; g.classList.add('on'); }
    guideKey = key;
  }

  // ------------------------------------------------------------ 새 버전 알림
  // 조르지 않는다: 설정 버튼에 점 하나, 설정 맨 위에 줄 하나. 확인은 main.js의 G.checkVersion이 한다
  UI.newVer = 0;
  UI.setNewVer = function (n) {
    if (UI.newVer === n) return;
    UI.newVer = n;
    const b = document.querySelector('.menubtn'); if (b) b.classList.toggle('new', !!n);
    if (UI.modalKey === 'settings') refreshModal();
  };

  // ------------------------------------------------------------ 절전 모드
  // 화면을 어둡게 덮고 그리기와 소리를 멈춘다. 전투와 보상은 그대로 이어진다.
  // 화면을 누르거나 다른 앱에서 돌아오면 깬다. 계산 주기는 main.js의 G.nap이 맡는다.
  let nap = null;
  /** 미뤄 둔 이야기(절전, 창, 시트 때문에)가 아직 남았거나 나오는 중인지 */
  const lateStory = () => !!storyLater || S().storyDue.length > 0 || !!(story && story.late);
  // 같은 자리에 오래 비치지 않게 1분마다 글 자리를 옮긴다. 남는 공간에 대한 비율 [가로, 세로]
  const SLEEP_AT = [[0, 0], [-0.5, -0.8], [0.6, 0.6], [0.3, -0.4], [-0.7, 0.9], [0.8, -0.6], [-0.3, 0.3]];
  UI.sleeping = false;
  UI.sleepKeep = false;
  /** on: 절전 시작과 끝. manual: 설정에서 직접 시작했는지 (그때는 화면 켜 두기 설정과 상관없이 화면을 붙든다) */
  UI.sleep = function (on, manual) {
    if (!!on === !!nap) return;
    const app = $('app');
    if (on) {
      const s = S();
      nap = { t0: performance.now(), kills: 0, gold: 0, k: s.cnt.kills, g: s.rec.gold, sig: '' };      // 화면 안의 짧은 간격은 기기 시계와 상관없이 잰다
      UI.sleeping = true; UI.sleepKeep = !!manual;
      B.fxOn = false;
      G.Audio.pause();
      $('sleep-box').innerHTML = '<div class="slart">' + spr(G.heroSkin() + '_idle_f0', 3) + '<span class="slz">' + spr('em_sleep', 2) + '</span></div><b>절전 모드</b><p id="sl-stage"></p>' +
        '<div class="slnum"><span>처치<b id="sl-kills"></b></span><span>골드<b id="sl-gold"></b></span></div><p id="sl-time"></p><small>화면을 누르면 돌아와요</small>';
      $('sleep').style.display = 'flex';
      UI.sleepTick();
      app.classList.add('sleeping');
      G.nap(true);
    } else {
      const sec = (performance.now() - nap.t0) / 1000;
      nap = null;
      UI.sleeping = false; UI.sleepKeep = false;
      app.classList.remove('sleeping');
      $('sleep').style.display = 'none';
      B.fxOn = true;
      G.nap(false);
      G.Audio.resume();
      UI.dirty = true;
      UI.lastInput = performance.now(); UI.afkStep = 0;
      if (sec >= 60) B.react('back');
      // 미뤄 둔 이야기는 0.9초 뒤에 먼저 들려준다 (storyTick). 출석부 같은 창은 이야기가 끝난 뒤에 뜬다 (lateStory)
      storyAt = Math.max(storyAt, performance.now() + 900);
    }
  };
  /** 절전 화면의 숫자. 재소환으로 누적 수치가 되돌아가도 줄지 않게, 늘어난 만큼만 더한다 */
  UI.sleepTick = function () {
    if (!nap) return;
    const s = S();
    if (s.cnt.kills > nap.k) nap.kills += s.cnt.kills - nap.k;
    if (s.rec.gold > nap.g) nap.gold += s.rec.gold - nap.g;
    nap.k = s.cnt.kills; nap.g = s.rec.gold;
    const min = Math.max(0, Math.floor((performance.now() - nap.t0) / 60000));
    const where = B.mode === 'dungeon' ? D.DUNGEONS[B.dg.type].name : D.stageLabel(s.stage) + ' ' + D.chapterOf(s.stage).name;
    const box = $('sleep-box'), app = $('app');
    const sig = where + '|' + nap.kills + '|' + U.fmt(nap.gold) + '|' + min + '|' + app.clientWidth + 'x' + app.clientHeight;
    if (sig === nap.sig) return;
    nap.sig = sig;
    $('sl-stage').textContent = where;
    $('sl-kills').textContent = U.comma(nap.kills);
    $('sl-gold').textContent = U.fmt(nap.gold);
    $('sl-time').textContent = min < 1 ? '방금 시작했어요' : U.time(min * 60) + '째';      // 5분째, 1시간째, 1시간 5분째
    const at = SLEEP_AT[min % SLEEP_AT.length];
    const rx = Math.max(0, Math.min(app.clientWidth * 0.12, (app.clientWidth - box.offsetWidth) / 2 - 8)), ry = Math.max(0, Math.min(app.clientHeight * 0.24, (app.clientHeight - box.offsetHeight) / 2 - 12));
    box.style.transform = 'translate(' + Math.round(at[0] * rx) + 'px,' + Math.round(at[1] * ry) + 'px)';
  };

  // ------------------------------------------------------------ 켜 둔 채 방치 감지
  // 입력이 없으면 1분, 3분, 10분, 이후 5분마다 용사들이 눈치를 챈다. 다시 만지면 반가워한다.
  const AFK_AT = [60, 180, 600];
  UI.lastInput = performance.now();
  UI.afkStep = 0;
  UI.markInput = function (silent) {
    const idle = (performance.now() - UI.lastInput) / 1000;
    if (!silent && UI.afkStep > 0) {
      B.react('back');
      const st = S().idle;
      st.total += idle;
      if (idle > st.longest) st.longest = idle;
    }
    UI.lastInput = performance.now();
    UI.afkStep = 0;
  };
  function checkAfk() {
    const idle = (performance.now() - UI.lastInput) / 1000;
    const next = UI.afkStep < AFK_AT.length ? AFK_AT[UI.afkStep] : 600 + (UI.afkStep - 2) * 300;
    if (idle < next || B.mode !== 'stage' || B.hero.state === 'dead') return;   // 보스전과 던전 중이면 끝난 뒤에 말한다
    B.react('afk', UI.afkStep);
    UI.afkStep++;
  }

  /** 따로 둔 파일(기적, 강림, 사건, 광고)이 자기 버튼과 창을 보탤 때 쓴다 */
  Object.assign(UI, { ACT, rewardPop, bigNote, bump, fail, esc, sfx, refreshModal, starIco });
  UI.act = (name, arg) => ACT[name](arg);
  // ------------------------------------------------------------ 입력 (탭 + 길게 누르기)
  let hold = null, fingers = 0;      // fingers: 화면에 닿아 있는 손가락 수
  function reapplyPressed() {
    if (!hold || !hold.active) return;
    const el = document.querySelector('[data-act="' + hold.act + '"][data-arg="' + hold.arg + '"]');
    if (el) el.classList.add('pressed');
  }
  function stopHold() {
    if (!hold) return;
    clearTimeout(hold.timer);
    document.querySelectorAll('.btn.pressed').forEach((e) => e.classList.remove('pressed'));
    const wasActive = hold.active;
    hold = null;
    return wasActive;
  }
  // holdDead: 길게 누르기가 스스로 멈췄는데(모자람, 최대, 펫 모습 바뀜 창) 아직 손을 떼지 않았다. 뗄 때 오는 click 도 받지 않는다
  // (그 사이 패널이 다시 그려져 줄이 밀리거나 창이 뜨면 손가락 밑에 다른 단추가 온다. 별자리가 최대에 닿아 자동 단추가 사라질 때, 결과 창이 뜰 때)
  let suppressClick = 0, holdDead = false;
  function bindInput() {
    const app = $('app');
    app.addEventListener('click', (ev) => {
      const el = ev.target.closest('[data-act]');
      if (!el) return;
      if (performance.now() < suppressClick && el.getAttribute('data-act') !== 'wake') return;      // 절전 화면 깨우기는 막지 않는다 (밑에 막 뜬 창은 깬 뒤 남은 시간 동안 그대로 막는다)
      const fn = ACT[el.getAttribute('data-act')];
      if (fn) fn(el.getAttribute('data-arg'), el, ev);
    });
    // 설정의 음량 슬라이더: 움직이는 동안 바로 반영하고, 효과음은 놓을 때 한 번 들려준다
    app.addEventListener('input', (ev) => {
      const k = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-vol');
      if (!k) return;
      S().opt[k] = +ev.target.value / 100;
      const n = ev.target.parentNode.querySelector('.vnum'); if (n) n.textContent = ev.target.value;
      if (k === 'bgmVol') G.Audio.refresh();
    });
    app.addEventListener('change', (ev) => { const k = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-vol'); if (k === 'sfxVol') sfx('coin'); if (k) G.save(); });
    window.addEventListener('keydown', (ev) => { UI.markInput(); if (UI.sleeping) ACT.wake(); if (ev.key === 'Enter' && ev.target && ev.target.id === 'name-input') { ev.preventDefault(); ACT.nameOk(); } });
    app.addEventListener('pointerdown', (ev) => {
      G.Audio.unlock();
      UI.markInput();
      holdDead = false;
      const el = ev.target.closest('[data-hold]');
      if (!el) return;
      stopHold();
      const h = { act: el.getAttribute('data-act'), arg: el.getAttribute('data-arg'), x: ev.clientX, y: ev.clientY, active: false, n: 0, timer: 0 };
      hold = h;
      const tick = () => {
        if (hold !== h) return;
        h.active = true; h.n++;
        const ok = ACT[h.act](h.arg);
        reapplyPressed();
        if (ok === false) { suppressClick = performance.now() + 400; stopHold(); holdDead = true; return; }
        h.timer = setTimeout(tick, Math.max(32, 120 - h.n * 6));
      };
      h.timer = setTimeout(tick, 320);
    });
    const end = () => { if (stopHold() || holdDead) suppressClick = performance.now() + 350; holdDead = false; };
    // 손을 뗀 때도 손댄 때로 친다 (안내 고리는 손을 뗀 뒤부터 센다)
    const up = () => { end(); UI.lastInput = performance.now(); };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', end);
    // 손가락 수는 처음 닿은 요소에서 센다. 길게 누르는 동안 패널을 다시 그려 그 요소가 빠지면 touchend가 위로 올라오지 않는다
    // (같은 함수라 여러 번 달아도 하나만 남는다)
    const fin = (ev) => { fingers = ev.touches.length; if (!fingers) UI.lastInput = performance.now(); };
    app.addEventListener('touchstart', (ev) => {
      fingers = ev.touches.length;
      ev.target.addEventListener('touchend', fin, { passive: true });
      ev.target.addEventListener('touchcancel', fin, { passive: true });
    }, { passive: true });
    // 가려진 동안 손을 떼면 touchend 가 오지 않을 수 있다. 손가락 수가 남으면 출석부와 이벤트 창이 다음 터치까지 뜨지 않으니 0 으로 돌린다.
    // 길게 누르기도 끝낸다 (뒤로 가기로 떠났다 돌아오면 blur 도 pointerup 도 오지 않아, 손을 뗐는데도 강화가 계속된다). pagehide 만 오는 브라우저도 있어 거기서도 정리한다
    const away = () => { fingers = 0; end(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
    window.addEventListener('pagehide', away);
    app.addEventListener('pointermove', (ev) => {
      if (hold && !hold.active && Math.hypot(ev.clientX - hold.x, ev.clientY - hold.y) > 10) stopHold();
    });
    app.addEventListener('contextmenu', (ev) => ev.preventDefault());
    // 패널을 스크롤한 때 (안내 고리가 목록을 내려 줄지 정할 때 쓴다, visibleRect)
    $('panel').addEventListener('scroll', () => { paneT = performance.now(); }, { passive: true });
  }

  // ------------------------------------------------------------ 게임 이벤트
  function bindEvents() {
    let lastCleared = G.cleared();
    // 켜 둔 채 날짜가 바뀌면: 하루 단위로 바뀌는 창(미션, 출석부, 우편함, 던전)이 열려 있으면 새 날짜로 다시 그린다.
    // 화면을 그리는 도중에 바뀔 수도 있어서 그 박자가 끝난 뒤에 그린다
    G.on('day', () => {
      UI.dirty = true;
      // 새 날에도 출석부를 한 번 펼친다 (열려 있으면 그 창이 새 날로 바뀐다)
      // 열려 있으면 그 창이 새 날로 바뀌므로 펼친 것으로 친다 (도장 없이 닫았을 때 같은 창이 또 뜨지 않게)
      if (UI.modalKey !== 'attend') { UI.attendShown = false; UI.attendDay = true; } else UI.attendShown = true;
      // 오늘의 이벤트 창이 열려 있으면 새 날 이벤트로 바뀌므로 본 것으로 친다 (닫은 뒤 같은 창이 또 뜨지 않게)
      if (UI.modalKey === 'event') S().evSeen = U.today();
      setTimeout(() => { if (/^(daily|attend|mail|dg|week|dgres|event)$/.test(UI.modalKey || '')) refreshModal(); }, 0);
    });
    G.on('iap', (k) => {
      UI.closeModal(true); UI.dirty = true; sfx('jackpot'); UI.toast(D.IAP[k].name + ' 구매 완료!', 'good');
      if (!S().story.thanks) storyOnce('thanks', 1200);
    });
    G.on('starSet', (n) => {
      sfx('jackpot'); UI.banner('별자리 완성 ' + n + '단계', 'gold', '최종 피해 +' + U.pct(D.STAR_SET[n - 1].final));
      setTimeout(() => G.emit('say', 'hero', n === 1 ? '여신님, 하늘에 별자리가 떴어요! 보이세요?' : '별자리가 더 밝아졌어요!'), 1800);
    });
    G.on('starOpen', () => {
      bigNote('별자리 열림', '성장 › 별자리'); UI.dirty = true;
      if (!S().story.star) storyOnce('star', 2500);
    });
    G.on('stage', () => {
      const ch = D.chapterOf(S().stage);
      if (ch.loop === 0 && ch.sub === 1 && !S().story[ch.index]) storySoon(1600, () => playStory(ch.index));
      else if (ch.sub === 1 && G.chatLevel() > 0 && D.ARRIVE[ch.index % D.CHAPTERS.length]) {
        // 이미 아는 지역에 다시 들어설 때: 출전한 대원이 그곳 이야기를 한마디
        const ok = D.ARRIVE[ch.index % D.CHAPTERS.length].filter((l) => B.allies.some((x) => x.key === l[0]));
        if (ok.length) { const l = U.pick(ok); setTimeout(() => { if (B.mode === 'stage') G.emit('say', l[0], l[1]); }, 1800); }
      }
    });
    G.on('stageclear', (e) => {
      // 이번 원정 최고를 넘으면 막힘 시계를 다시 잰다 (재소환 뒤 다시 오르는 중에는 막힌 것이 아니다)
      if (e.best) { UI.advT = performance.now(); UI.stuckTold = false; }
      if (e.chapterBoss) UI.banner('챕터 정복!', 'gold', D.chapterOf(e.stage).name + ' 클리어');
      if (e.reward.loop) UI.toast('다음 바퀴 정복 보상: 다이아 +' + D.LOOP_BONUS.gem + ', 두루마리 +' + D.LOOP_BONUS.scroll, 'good');
      if (e.chapterBoss && e.first && D.chapterOf(e.stage).index === 7 && !S().story.end) {
        // 엔딩: 여신님이 나타난다
        storySoon(2200, () => {
          B.flash = 0.6; B.levelFx(); B.confetti(90); sfx('rebirth');
          G.gain(D.ENDING_GIFT); bump('cur-gem');
          G.addLetter({ kind: 'intro', title: '여신님의 편지', body: '나의 용사들에게.\n\n소환해 놓고 오래 비워 둬서 미안해.\n너희가 걸어온 길은 하나도 빠짐없이 보고 있었어.\n\n이제부터 함께 가자.', sign: '— 여신 올림', meta: '다이아 +' + U.comma(D.ENDING_GIFT.gem) + ', 강화석 +' + D.ENDING_GIFT.stone });
          playStory('end');
        });
      }
      if (e.chapterBoss && e.first && D.chapterOf(e.stage).index === D.ENDING2_CHAPTER && !S().story.end2) {
        // 두 번째 엔딩: 하늘 끝 마을에서 여신님과 다시 만난다
        storySoon(2200, () => {
          B.flash = 0.6; B.levelFx(); B.confetti(120); sfx('rebirth');
          G.gain(D.ENDING2_GIFT); bump('cur-gem');
          G.addLetter({ kind: 'intro', title: '여신님의 두 번째 편지', body: '나의 용사들에게.\n\n이번엔 처음부터 끝까지, 한 번도 눈을 떼지 않았어.\n너희가 걸어온 길이 내 자랑이야.\n\n밥은 식기 전에 먹고, 내일 또 떠나자.', sign: '— 여신 올림', meta: '다이아 +' + U.comma(D.ENDING2_GIFT.gem) + ', 강화석 +' + D.ENDING2_GIFT.stone });
          playStory('end2');
        });
      }
      if (e.chapterBoss && e.first) {
        const ch = D.chapterOf(e.stage), next = D.chapterOf(e.stage + 1), boss = D.MOBS[ch.boss].name;
        G.addLetter({ kind: 'chapter', title: ch.name + ' 정복',
          body: '여신님! ' + ch.name + '의 ' + U.josa(boss, '을/를') + ' 물리쳤어요.\n' +
            U.pick(['솔직히 조금 무서웠어요.', '보고 계셨으면 더 멋있게 했을 거예요.', '동료들 덕분이에요. 저는 칼만 휘둘렀어요.', '보셨어요? …안 보셨죠. 괜찮아요.']) +
            '\n다음 목적지는 ' + next.name + '. 거기서도 지켜봐 주실 거죠?',
          sign: '— ' + S().heroName + ' 올림', meta: '챕터 ' + ch.no + ' 정복' });
      }
      else UI.banner(D.stageLabel(e.stage) + ' 클리어!', 'gold');
      if (e.first && e.reward.gem) { bump('cur-gem'); }
      const now = G.cleared();
      // 새로 열린 것들은 클리어 배너가 지나간 뒤 배너 한 장에 모아서
      const opened = [], hit = (u) => u > lastCleared && u <= now;
      D.NAV.forEach((n) => { if (hit(n.unlock)) opened.push(n.name + ' 메뉴'); });
      D.SKILL_SLOT_UNLOCK.forEach((u, i) => { if (i > 0 && hit(u)) opened.push('스킬 칸 ' + (i + 1)); });
      D.ALLY_SLOT_UNLOCK.forEach((u, i) => { if (i > 0 && hit(u)) opened.push('동료 칸 ' + (i + 1)); });
      D.FEATURES.forEach((f) => { if (hit(f.unlock)) { S().newFeat[f.k] = 1; opened.push(f.name); } });
      if (opened.length) setTimeout(() => { bigNote('새로 열림', opened.slice(0, 3).join(', ') + (opened.length > 3 ? ' 외 ' + (opened.length - 3) + '개' : '')); sfx('achieve'); }, 1400);
      lastCleared = now;
      UI.dirty = true;
    });
    // 알림 띠가 떠 있는 동안 스테이지 칸이나 전투 화면 크기가 바뀌면 자리를 다시 잡는다
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => placeBanner()); ro.observe($('stagebox')); ro.observe($('field')); }
    G.on('boss', (name, chapter) => {
      // 경고 띠 → 보스 이름 카드
      $('banner').innerHTML = '<div class="bossintro' + (chapter ? ' chapter' : '') + '"><div class="warn"><i></i><span>경 고</span><i></i></div>' +
        '<div class="bcard"><small>' + (chapter ? '챕터 보스: ' + esc(D.chapterOf(S().stage).name) : '스테이지 보스') + '</small><b>' + esc(name) + '</b></div></div>';
      // 경고 띠가 지나가는 1.9초 동안은 말풍선을 띄우지 않는다
      UI.bannerT = performance.now() + 250;
      hideBubbles();
      placeBanner();
      if (!window.ResizeObserver) setTimeout(placeBanner, 120);     // 보스 체력 줄이 나오면서 스테이지 칸 높이가 바뀐다
      G.Audio.duck(0.3, 1.6);
      G.Audio.music('bgm_boss');
    });
    G.on('stage', () => { G.Audio.music(G.Audio.fieldMusic(D.chapterOf(S().stage).theme)); const sp = $('stagebox'); sp.classList.remove('bump'); void sp.offsetWidth; sp.classList.add('bump'); });
    // 말풍선
    const timers = {}, SIDEW = 56;     // 양옆 버튼 줄 너비
    /* 큰 배너가 떠 있는 동안에는 말풍선이 배너 글자를 가리므로, 배너가 지나간 뒤에 띄운다 */
    const trySay = (who, text) => {
      const wait = 1650 - (performance.now() - (UI.bannerT || -1e9));
      if (wait > 0) setTimeout(() => trySay(who, text), wait); else showSay(who, text);
    };
    G.on('say', (who, text) => setTimeout(() => trySay(who, text), 0));
    const showSay = (who, text) => {
      const boss = who === 'boss';
      const el = $(boss ? 'bubble-boss' : 'bubble-hero');
      const R = G.R, field = $('field'), fw = field.clientWidth, fh = field.clientHeight;
      let ent = null, name = '';
      if (boss) { ent = B.boss; if (!ent) return; }
      else if (who === 'hero') { ent = B.hero; name = (G.nickOwned(S().nick) ? D.NICK[S().nick].name + ' ' : '') + S().heroName; }
      else { ent = B.allies.find((x) => x.key === who); if (!ent) return; name = D.ALLIES[who].name; }
      // 글을 먼저 넣고 풍선 높이를 잰 다음, 스테이지 카드(보스 체력 막대 포함)를 가리지 않는 자리에 둔다
      el.innerHTML = (name ? '<small>' + name + '</small>' : '') + esc(text);
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
      // 말풍선은 한 번에 하나만: 둘 다 스테이지 카드 바로 아래에 놓여 서로 가린다
      $(boss ? 'bubble-hero' : 'bubble-boss').classList.remove('on');
      const sb = $('stagebox'), minY = sb.offsetTop + sb.offsetHeight + el.offsetHeight + 8;
      if (boss) {
        // 보스 머리 위. 오른쪽 버튼 줄 밑으로 들어가지 않게 안쪽으로 당기고, 꼬리는 보스 쪽에 둔다
        const br = Math.max(4, fw - R.cssX(ent.x) - 28), rx = Math.max(SIDEW, Math.min(br, fw - SIDEW - el.offsetWidth));
        el.style.left = 'auto'; el.style.right = rx + 'px'; el.style.setProperty('--tx', Math.max(8, 14 - (rx - br)) + 'px');
        el.style.bottom = (fh - Math.max(minY, R.cssY(ent.y - ent.h * ent.scale - 3) - 6)) + 'px';
      } else {
        const bl = Math.max(4, R.cssX(ent.x) - 20), lx = Math.max(4, Math.min(bl, fw - 176 - SIDEW));
        el.style.left = lx + 'px'; el.style.setProperty('--tx', Math.min(150, 12 + bl - lx) + 'px');
        el.style.bottom = (fh - Math.max(minY, R.cssY(ent.y - 34) - 6)) + 'px';
      }
      clearTimeout(timers[el.id]);
      timers[el.id] = setTimeout(() => el.classList.remove('on'), 2600);
    };
    G.on('bossfail', (why) => { UI.banner('도전 실패', 'red', why === 'time' ? '시간이 모자랐어요' : '쓰러졌어요'); UI.dirty = true; });
    G.on('cheer', (n) => { if (B.hero) B.text(B.hero.x, B.hero.y - 44, '여신의 응원 ' + n + '단계', 'rare'); sfx('buff'); B.emote(B.hero, 'heart', 1.6); if (n === 1) G.emit('say', 'hero', '어, 힘이 나요. 여신님이 보고 계신가?'); UI.dirty = true; });
    // 자동 도전이 기다리는 중이면 알아서 다시 도전하므로 그 말로 (기다림은 battle.js가 후퇴 알림보다 먼저 적는다).
    // 꺼 두었으면 강화를 권한다 (안내 고리가 공격력이나 체력 강화를 짚으므로 '체력'만 꼭 집어 말하지 않는다)
    G.on('retreat', () => { UI.banner('후퇴', 'blue', G.bossWaiting() ? '더 강해지면 다시 도전해요' : '강화한 뒤 다시 도전하세요'); UI.dirty = true; });
    G.on('levelup', () => { B.text(B.hero.x + 4, B.hero.y - 34, '레벨업!', 'level'); B.levelFx(); sfx('levelup');
      { const pf = document.querySelector('#top .profile'); if (pf) { pf.classList.remove('lvup'); void pf.offsetWidth; pf.classList.add('lvup'); } }      /* 왼쪽 위 프로필도 금빛으로 반짝 */ if (B.hero.state !== 'dead') B.hero.hp = G.C.hp; if (UI.tab === 'grow') UI.dirty = true; });
    G.on('dungeon', (type, lv) => { stopStory(); UI.banner(D.DUNGEONS[type].name, 'red', type === 'tower' ? lv + '층' : type === 'raid' ? '45초 동안 최대한 많은 피해를!' : type === 'rush' ? '시간 안에 최대한 많은 보스를!' : 'Lv.' + lv); G.Audio.music('bgm_dungeon'); });
    G.on('setup', (g) => { bigNote(D.GRADES[g].name + ' 세트 완성', '공격력과 체력 +' + U.pct(D.SET_BONUS[g])); sfx('jackpot'); UI.dirty = true; });
    G.on('rushnext', (n) => { UI.toast(n + '번째 보스! ' + D.RUSH.bonus + '초 추가'); sfx('rushkill'); });
    G.on('dungeonEnd', (e) => { showDungeonResult(e); UI.dirty = true; });
    G.on('newmob', (key) => { if (B.mode === 'stage') setTimeout(() => { const m = B.mobs.find((x) => x.key === key && x.hp > 0); if (m) B.text(m.x, m.y - m.h * m.scale - 10, '처음 보는 ' + D.MOBS[key].name, 'rare'); }, 700); });
    G.on('relicdrop', (list) => { if (B.hero) list.forEach((x, i) => setTimeout(() => B.hero && B.text(B.hero.x, B.hero.y - 40 - i * 14, D.RELICS[x.k].name + ' +' + x.n, 'rare'), i * 250)); sfx('reward'); UI.dirty = true; });
    G.on('cutin', (key) => {
      const d = D.SKILLS[key], el = $('cutin');
      el.innerHTML = '<div class="cut g' + d.grade + '"><i class="cutimg">' + ibox('ic_sk_' + key, 64, 2) + '</i><b>' + d.name + '</b><small>' + gname(d.grade) + ' 스킬</small></div>';
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    });
    G.on('cast', (key) => { const i = S().skills.slots.indexOf(key), el = $('ss-' + i); if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } });
  }

  // ------------------------------------------------------------ 초기화
  UI.init = function () {
    document.querySelectorAll('[data-ico]').forEach((el) => { el.innerHTML = ibox(el.getAttribute('data-ico'), +el.getAttribute('data-size') || 32); });
    $('avatar-spr').outerHTML = spr(G.heroSkin() + '_idle_f0', 1).replace('<i class="spr"', '<i id="avatar-spr" class="spr"');
    let pips = '';
    for (let i = 0; i < D.KILLS_PER_STAGE; i++) pips += '<i></i>';
    $('pips').innerHTML = pips + '<em>보스</em>';
    pipEls = $('pips').querySelectorAll(':scope > i');
    renderNav();
    renderSkillbar();
    renderPanel();
    // 화면 전체를 덮는 층 둘: 절전 화면과 가로 화면 안내. index.html과 따로 받아져도 어긋나지 않게 여기서 만들고,
    // 꼭 필요한 모양은 직접 적어 둔다 (스타일 파일이 옛것이어도 절전 화면이 뜨고, 누르면 돌아온다)
    const layer = (id, css, html) => { const el = document.createElement('div'); el.id = id; el.style.cssText = css; el.innerHTML = html; $('app').appendChild(el); return el; };
    layer('sleep', 'position:absolute;inset:0;z-index:90;background:#000;display:none', '<div class="slbox" id="sleep-box"></div>').setAttribute('data-act', 'wake');
    layer('rotate', 'display:none', '<i class="rtphone"></i><p>화면을 세로로 돌려 주세요</p>');
    bindInput();
    bindEvents();
    G.emit('uiReady');
  };
})(globalThis.G = globalThis.G || {});
