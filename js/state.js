(globalThis.PV = globalThis.PV || {}).state = '09619920';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 세이브 데이터, 능력치 계산, 성장/소환 등 모든 "행동" */
(function (G) {
  'use strict';
  const D = G.D, U = G.U;

  // ------------------------------------------------------------ 기본 상태
  function gearSlot(eq) {
    const z = () => new Array(24).fill(0);
    return { n: z(), own: z(), enh: z(), eq: eq };
  }
  G.newState = function () {
    const S = {
      v: 1, created: Date.now(), lastSeen: Date.now(),
      gold: 0, gem: 500, stone: 0,
      lv: 1, exp: 0, tp: 0, traits: { str: 0, vit: 0, agi: 0, luk: 0 },
      up: { atk: 0, hp: 0, regen: 0, critC: 0, critD: 0, gold: 0 },
      stage: 1, maxStage: 1, autoBoss: true, bossWait: 0,     // bossWait: 보스에 졌을 때의 전투력 (더 강해지면 다시 도전, 0이면 기다리지 않음. 자동 도전을 꺼도 적어 두어 안내 고리가 강화를 짚는다)
      rb: { n: 0, pts: 0, best: 1 },
      hq: {},
      scroll: 0,
      weekly: { wk: '', c: {}, claimed: {}, bonus: false },
      newFeat: {}, noteOff: {},
      nick: '',
      att: { n: 0, last: '' },
      ach: {},
      col: {},
      pets: { lv: {}, eq: null },
      mail: { list: [], got: {}, notice: 0 },
      auto: { up: false, gear: false, rb: false },
      skin: { eq: 'knight_m', own: { knight_m: 1 }, ally: {}, weapon: -1 },
      relic: { lv: {}, n: {} },
      rune: { weapon: [], armor: [], acc: [] },
      dex: {}, dexGot: {}, dexTier: {},                                       // 몬스터 도감: 종류별 처치 수
      story: {},                                     // 본 챕터 스토리      // 각인: 칸마다 [{k, g}, {k, g}]                    // 유물 레벨, 모은 조각
      storyDue: [],                                  // 미뤄 둔 채 아직 못 본 첫 이야기와 한 번만 나오는 장면 (보일 때, 또는 다음에 켰을 때 들려준다)
      rec: { power: 0, combo: 0, hit: 0, gold: 0, climb: 0 },  // 최고 기록, 누적 골드
      runs: [], runStart: Date.now(),                // 지난 원정(재소환 회차) 기록  // 기사 외형            // 자동 강화, 자동 합성/장착       // 우편함, 받은 우편 id, 읽은 공지 번호                   // 펫: 레벨(0 = 아직 없음), 데리고 다니는 펫                                      // 도감: 받은 단계 수                                      // 업적: 받은 단계 수                      // 출석: 누적 일수, 마지막으로 찍은 날                // 재소환 횟수, 여신의 증표, 이번 원정 최고 스테이지
      gear: { weapon: gearSlot(0), armor: gearSlot(-1), acc: gearSlot(-1) },
      skills: { lv: {}, n: {}, slots: [null, null, null, null], auto: true, preset: 0, presets: [null, null, null] },
      allies: { lv: {}, n: {}, slots: [null, null, null] },
      summon: { gear: 0, skill: 0, ally: 0 },
      dg: { gold: { lv: 0, keys: 2 }, stone: { lv: 0, keys: 2 }, tower: { lv: 0, keys: 0 }, trial: { lv: 0, keys: 0 }, raid: { lv: 0, keys: 3 }, rush: { lv: 0, keys: 2 }, tome: { lv: 0, keys: 2 } },
      rush: { wk: '', best: 0, got: 0 },               // 주간 보스 러시: 이번 주 최고 처치 수, 받은 단계
      raid: { wk: '', total: 0, best: 0, got: 0 },    // 주간 토벌: 이번 주 누적 점수, 최고 점수, 받은 단계
      rank: 0,                                      // 승급 단계 (칭호)
      quest: { idx: 0 },
      daily: { date: U.today(), c: {}, claimed: {}, bonus: false },
      cnt: { kills: 0, boss: 0, equip: 0, skillEquip: 0, allyDeploy: 0, trait: 0, merge: 0, enhance: 0, dg_gold: 0, dg_stone: 0, tower: 0, upgrade: 0, skill: 0, bless: 0 },
      idle: { total: 0, longest: 0, times: 0 },     // 방치 기록 (초)
      awayPend: 0,                                  // 아직 받지 않은 방치 시간 (초). 방치 일지에서 받기를 눌러야 비운다
      awayLost: null,                               // 그 방치 일지의 분실물 뽑기 결과 ({ i, who } 또는 0). 받으면 비운다
      introSeen: false,
      heroName: '깡통', named: false,
      journal: [], journalN: 0, journalNew: 0,      // 방치 일지 (최근 40통)
      buffs: { atk: 0, gold: 0 },
      opt: { sfx: true, bgm: true, sfxVol: 0.8, bgmVol: 0.7, speed: 1, shake: true, mult: 1, guide: true, awake: true },
      seenTitle: false,
    };
    S.gear.weapon.own[0] = 1;
    S.gear.weapon.n[0] = 1;
    D.SKILL_ORDER.forEach((k) => { S.skills.lv[k] = 0; S.skills.n[k] = 0; });
    D.ALLY_ORDER.forEach((k) => { S.allies.lv[k] = 0; S.allies.n[k] = 0; });
    return S;
  };

  let fixed = [];      // 불러오면서 기본값으로 되돌린 숫자 칸
  function mergeDefaults(dst, def) {
    for (const k in def) {
      const dv = def[k];
      if (dst[k] === undefined || dst[k] === null && dv !== null && typeof dv === 'object') {
        dst[k] = dv;
      } else if (dst[k] === null && typeof dv === 'number') {
        dst[k] = dv; fixed.push(k);      // 계산이 어긋나 숫자가 아니게 된 값은 저장될 때 null이 된다. 기본값으로 되돌린다
      } else if (dv && typeof dv === 'object' && !Array.isArray(dv) && typeof dst[k] === 'object') {
        mergeDefaults(dst[k], dv);
      }
    }
    return dst;
  }

  // ------------------------------------------------------------ 저장 / 불러오기
  // 세이브는 브라우저 저장 공간에 네 칸으로 둔다 (칸 이름은 js/guard.js와 같아야 한다)
  //   SAVE_KEY            지금 진행. 10초마다 쓴다
  //   SAVE_KEY + '_bak'   자동 백업. 켜고 1분 뒤부터 5분마다, 숫자가 멀쩡하고 최근에 오류가 없을 때만 쓴다. 지금 진행을 못 읽으면 이걸로 시작한다
  //   SAVE_KEY + '_prev'  불러오기나 초기화로 바꾸기 전의 진행 { t, s }. 설정에서 되돌릴 수 있고 7일 지나면 지운다
  //   SAVE_KEY + '_bad'   읽지 못했거나 계속 멈추던 세이브 원본 { t, raw }. 지우지 않고 30일 둔다
  //   SAVE_KEY + '_new'   v146부터의 창이 마지막에 쓴 진행(지금 진행과 같은 글). 옛 버전(v145까지) 창은 이 칸을 모르므로 덮지 못한다
  const K_BAK = D.SAVE_KEY + '_bak', K_PREV = D.SAVE_KEY + '_prev', K_BAD = D.SAVE_KEY + '_bad', K_NEW = D.SAVE_KEY + '_new';
  const BAK_EVERY = 5 * 60000, BAK_FIRST = 60000, BAK_QUIET = 10 * 60000, PREV_KEEP = 7 * 86400000, BAD_KEEP = 30 * 86400000;
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const del = (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } };
  const parse = (raw) => { try { const S = JSON.parse(raw); return S && typeof S === 'object' && S.up ? S : null; } catch (e) { return null; } };
  const CORE = ['gold', 'gem', 'stone', 'lv', 'exp', 'stage', 'maxStage'];
  /** 큰 숫자들이 멀쩡한지: 어긋난 진행으로 백업을 덮지 않으려고 본다 */
  const sane = (S) => CORE.every((k) => typeof S[k] === 'number' && isFinite(S[k]));
  const GD = G.guard || {};      // 안전망 (js/guard.js). 없어도 저장은 된다

  let storageOk = true, bakT = 0;
  // 같은 게임을 두 창(탭, 설치한 앱)에서 열면 저장 공간을 같이 쓴다. 이 창이 마지막으로 읽거나 쓴 세이브 글을 들고 있다가,
  // 저장 공간의 것이 그와 다르면 다른 창이 그사이 진행을 썼다는 뜻이므로 이 창은 멈춘다 (뒤에 있던 창의 옛 진행이 새 진행을 덮지 않게)
  let lastRaw = null, held = false;
  G.storageOk = () => storageOk;
  /** 다른 창이 세이브를 고쳐 썼는지 */
  G.otherWrote = function () { const cur = get(D.SAVE_KEY); return cur !== null && cur !== lastRaw; };
  /** 다른 창이 쓴 세이브가 옛 버전(v145까지) 것인지. v146부터 세이브에는 늘 awayPend 칸이 있다 */
  G.otherOld = function () { const cur = get(D.SAVE_KEY); if (cur === null || cur === lastRaw) return false; try { return !('awayPend' in JSON.parse(cur)); } catch (e) { return false; } };
  /** 같은 게임의 두 진행 중 a가 b보다 더 나아갔는지. 재소환 횟수, 가장 멀리 간 스테이지, 누적 골드 차례로 본다
   *  (옛 창은 다시 보일 때 방치 보상을 또 받아 골드만 부풀 수 있어서 골드는 마지막에 본다) */
  const ahead = (a, b) => {
    const k = (s) => [+(s.rb && s.rb.n) || 0, +s.maxStage || 0, +(s.rec && s.rec.gold) || 0];
    const x = k(a), y = k(b), i = x.findIndex((v, j) => v !== y[j]);
    return i >= 0 && x[i] > y[i];
  };
  /** 옛 버전 창이 이 창보다 더 나아가지 않은 진행을 썼는지. 옛 버전에는 멈추는 장치가 없어서, 업데이트 전에 열어 둔 탭이
   *  가려지거나 닫힐 때 들고 있던 옛 진행을 쓴다. 그때는 멈추지 않고 이 창의 진행으로 다시 쓴다 (v145까지처럼 마지막에 쓴 창이 이긴다) */
  G.oldWrote = function () {
    if (!G.S || !G.otherOld()) return false;
    // 같은 게임(created가 같음)일 때만 다시 쓴다. 옛 창에서 초기화하거나 다른 게임을 불러왔으면 사람이 고른 것이라 멈춘다
    try { const o = JSON.parse(get(D.SAVE_KEY)); return o.created === G.S.created && !ahead(o, G.S); } catch (e) { return false; }
  };
  G.held = () => held;
  /** 다른 창에 진행을 넘기고 이 창은 더 저장하지 않는다. 박자와 화면은 G.onHold가 멈춘다 */
  G.hold = function () {
    if (held) return;
    held = true;
    if (G.onHold) G.onHold();
  };
  G.save = function () {
    if (!G.S) return false;
    // 멈춘 뒤와, 오류가 난 뒤로 아직 한 박자도 못 돈 동안에는 쓰지 않는다 (어긋난 진행이 멀쩡한 세이브를 덮지 않게)
    if (GD.fatal || GD.errT > GD.beatT || held) return storageOk;
    if (G.otherWrote()) {
      if (!G.oldWrote()) { G.hold(); return storageOk; }
      bakT = 0;      // 옛 창은 백업도 옛 진행으로 덮었을 수 있으니 백업도 바로 다시 쓴다
    }
    G.S.lastSeen = Date.now();
    let json = '';
    try {
      json = JSON.stringify(G.S);
      localStorage.setItem(D.SAVE_KEY, json);
      storageOk = true;
      lastRaw = get(D.SAVE_KEY);
      put(K_NEW, json);
    } catch (e) { storageOk = false; }
    if (storageOk && Date.now() - bakT >= BAK_EVERY && sane(G.S) && !(GD.errT && performance.now() - GD.errT < BAK_QUIET)) { bakT = Date.now(); put(K_BAK, json); }
    return storageOk;
  };
  /** 세이브 하나를 지금 진행으로 삼는다 (없으면 새로 시작). 모양이 어긋난 세이브면 여기서 오류가 난다 */
  function adopt(S) {
    fixed = [];
    G.S = S ? mergeDefaults(S, G.newState()) : G.newState();
    G._setSeen = undefined;      // 불러온 직후에는 '세트 완성' 알림을 띄우지 않는다
    if (G.S.rb.best < G.S.stage) G.S.rb.best = G.S.stage;
    G.S.heroName = G.cleanName(G.S.heroName) || '깡통';      // 남이 준 세이브 코드에 이상한 글자가 섞여 있어도 화면에 그대로 내보내지 않는다
    // 손으로 고친 코드의 새 칸이 어긋나 있으면 조용히 바로잡는다 (켤 때마다 멈추거나 방치 일지가 1초마다 실패하지 않게)
    { const s = G.S, due = Array.isArray(s.storyDue) ? s.storyDue : [], L = s.awayLost;
      s.storyDue = due.filter((k, i) => due.indexOf(k) === i && ((Number.isInteger(k) && !!D.STORY[k]) || ['end', 'end2', 'star', 'thanks', 'lost', 'lost2'].includes(k)));
      s.awayPend = Math.min(30 * 86400, Math.max(0, +s.awayPend || 0));
      if (!(L === 0 || (L && typeof L === 'object' && !Array.isArray(L)))) s.awayLost = null;
      s.journal = Array.isArray(s.journal) ? s.journal.filter((e) => e && typeof e === 'object') : []; }
    G.dailyTick();
    G.calc();
    G.mailTick();
  }
  function keepBad(raw) { if (raw) put(K_BAD, JSON.stringify({ t: Date.now(), raw: raw })); }
  /** 지금 진행을 읽고, 못 쓰면 자동 백업으로 시작한다. 둘 다 못 쓰는데 세이브가 있었다면 덮어쓰지 않도록 오류를 그대로 낸다 */
  G.load = function () {
    const raw = get(D.SAVE_KEY), bak = parse(get(K_BAK)), mineRaw = get(K_NEW), mine = parse(mineRaw);
    let main = parse(raw);
    // 배포 전에 열어 둔 옛 버전 창이 이 판이 마지막에 쓴 진행을 같은 게임의 다른 진행으로 덮었으면(본편에 awayPend가 없음.
    // 새 창을 먼저 닫고 옛 창을 나중에 닫거나 다시 볼 때) 더 나아간 쪽으로 시작하고, 고르지 않은 쪽은 설정에서 되돌릴 수 있게 _prev에 둔다.
    // 다른 게임이면(옛 창에서 초기화하거나 불러옴) 사람이 고른 것이라 그대로 둔다
    if (main && mine && mineRaw !== raw && !('awayPend' in main) && mine.created === main.created) {
      const win = ahead(mine, main);
      put(K_PREV, '{"t":' + Date.now() + ',"s":' + (win ? raw : mineRaw) + '}');
      if (win) main = mine;
    }
    lastRaw = raw;
    let from = '', err = null;
    if (main) { try { adopt(main); from = 'main'; } catch (e) { err = e; } }
    if (!from && bak) { try { adopt(bak); from = 'bak'; } catch (e) { err = err || e; } }
    if (raw && (from !== 'main' || fixed.length)) keepBad(raw);
    if (!from) { if (err) throw err; adopt(null); }
    bakT = Date.now() - BAK_EVERY + BAK_FIRST;      // 백업은 한 걸음 늦게 따라온다: 켜고 1분은 지난번 백업을 그대로 둔다 (켜자마자 멈추는 진행으로 덮지 않게)
    { const p = readPrev(), b = readBad(); if (p && Date.now() - p.t > PREV_KEEP) del(K_PREV); if (b && Date.now() - b.t > BAD_KEEP) del(K_BAD); }
    return { fresh: !from, restored: from === 'bak' ? G.S.lastSeen || 1 : 0, lost: !from && !!raw, fixed: fixed.slice() };
  };
  /** 세이브 코드로 바꾼 글 */
  const toCode = (json) => { try { return btoa(unescape(encodeURIComponent(json))); } catch (e) { return ''; } };
  G.exportSave = function () {
    G.save();
    return toCode(JSON.stringify(G.S));
  };
  /** 세이브 코드를 읽어만 본다 (지금 진행은 그대로). 못 읽으면 null */
  G.readSave = function (text) {
    try {
      const S = JSON.parse(decodeURIComponent(escape(atob(String(text).trim()))));
      return S && typeof S === 'object' && S.up && S.gear ? S : null;
    } catch (e) { return null; }
  };
  /** 갓 시작한 진행인지: 되돌릴 거리가 없어서 따로 두지 않는다 */
  const trivial = (S) => S.maxStage <= 2 && S.lv <= 3 && !S.rb.n;
  /** 지금 진행을 바꾸면 되돌릴 수 있게 남는지 */
  G.canUndo = () => !trivial(G.S);
  /** 한눈에 알아볼 요약 */
  G.saveInfo = (S) => ({ stage: D.stageLabel(Math.max(1, Math.floor(+S.maxStage || +S.stage || 1))), lv: Math.floor(+S.lv || 1), t: +S.lastSeen || 0 });
  function readPrev() { try { const p = JSON.parse(get(K_PREV)); return p && p.s && p.s.up ? p : null; } catch (e) { return null; } }
  function readBad() { try { const b = JSON.parse(get(K_BAD)); return b && b.raw ? b : null; } catch (e) { return null; } }
  G.prevSave = function () { const p = readPrev(); return p && Date.now() - p.t <= PREV_KEEP ? p : null; };
  G.badCode = function () { const b = readBad(); return b ? toCode(b.raw) : ''; };
  /** 지금 진행을 통째로 바꾼다. 바꾸기 전 진행은 되돌릴 수 있게 따로 둔다.
      갓 시작한 진행은 따로 두지 않는다: 그 전에 보관해 둔 것이 있으면 그대로 두고, 방금 그 보관분으로 되돌린 것이면(fromPrev) 비운다 */
  function swap(S, fromPrev) {
    // 다른 창이 그사이 진행을 썼으면 아무것도 바꾸지 않고 멈춘다 (불러온 것이 저장되지 않고 사라지거나 _prev를 덮지 않게).
    // 옛 버전 창이 쓴 덜 나아간 진행이면 먼저 이 창의 진행으로 다시 쓰고 바꾼다
    if (!held && G.otherWrote() && G.oldWrote()) G.save();
    if (held || G.otherWrote()) { G.hold(); return false; }
    const old = G.S, json = JSON.stringify(old);
    try { adopt(S); } catch (e) { G.S = old; G._setSeen = undefined; G.calc(); return false; }
    if (!trivial(old)) put(K_PREV, '{"t":' + Date.now() + ',"s":' + json + '}'); else if (fromPrev) del(K_PREV);
    bakT = Date.now();           // 방금 바꾼 진행이 5분은 지나야 백업을 덮는다
    G.save();
    return true;
  }
  G.importSave = function (text) {
    const S = G.readSave(text);
    return !!S && swap(S);
  };
  G.restorePrev = function () {
    const p = G.prevSave();
    return !!p && swap(p.s, true);
  };
  G.resetSave = function () {
    if (!swap(null)) return false;
    del(K_BAK);      // 자동 백업은 바꾸기가 됐을 때만 지운다
    return true;
  };
  /** 브라우저가 저장 공간을 함부로 비우지 않게 부탁해 둔다 (들어줄지는 브라우저가 정한다). 파이어폭스는 물어보는 창을 띄우므로 뺀다 */
  G.keepStorage = function () {
    try {
      if (navigator.storage && navigator.storage.persist && !/Firefox\//.test(navigator.userAgent)) navigator.storage.persist().then((ok) => { G.persisted = !!ok; }, () => {});
    } catch (e) { /* ignore */ }
  };

  // ------------------------------------------------------------ 방치 일지
  G.JOURNAL_MAX = 40;
  /** e = { kind: 'intro' | 'idle' | 'chapter', title, body, meta } */
  G.addLetter = function (e) {
    const S = G.S;
    S.journalN = (S.journalN || 0) + 1;
    e.n = S.journalN; e.t = Date.now();
    S.journal.unshift(e);
    if (S.journal.length > G.JOURNAL_MAX) S.journal.length = G.JOURNAL_MAX;
    S.journalNew = (S.journalNew || 0) + 1;
    G.emit('letter', e);
    return e;
  };
  G.cleanName = function (raw) {
    return String(raw || '').replace(/<[^>]*>/g, '').replace(/[^0-9A-Za-z가-힣 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8).trim();
  };

  // ------------------------------------------------------------ 공식
  G.upValue = function (k, L) {
    const d = D.UP[k];
    if (L === undefined) L = G.S.up[k];
    if (d.add !== undefined) return d.base + d.add * L;
    return d.base + d.inc * (Math.pow(d.r, L) - 1) / (d.r - 1);
  };
  G.upCost = function (k, L) {
    const d = D.UP[k];
    if (L === undefined) L = G.S.up[k];
    return Math.ceil(d.cost * Math.pow(d.q, L));
  };
  G.gearEq = function (type, i, enh) {
    return D.GEAR[type].eq * Math.pow(D.GEAR_EQ_GROWTH, i) * (1 + D.GEAR_ENH_STEP * (enh || 0));
  };
  G.gearOwn = function (type, i, enh) {
    return D.GEAR[type].own * Math.pow(D.GEAR_OWN_GROWTH, i) * (1 + D.GEAR_ENH_STEP * (enh || 0));
  };
  G.summonLevel = function (kind) {
    const n = G.S.summon[kind];
    let lv = 1;
    for (let i = 0; i < D.SUMMON_LV_AT.length; i++) if (n >= D.SUMMON_LV_AT[i]) lv = i + 1;
    return lv;
  };
  G.summonProgress = function (kind) {
    const n = G.S.summon[kind], lv = G.summonLevel(kind);
    if (lv >= D.SUMMON_LV_AT.length) return { lv, cur: 1, need: 1, max: true };
    const a = D.SUMMON_LV_AT[lv - 1], b = D.SUMMON_LV_AT[lv];
    return { lv, cur: n - a, need: b - a, max: false };
  };
  G.cleared = () => G.S.maxStage - 1;
  G.rebirthGain = () => D.rebirthGain(G.S.rb.best);
  G.attendCan = () => G.S.att.last !== U.today();
  /** 지금 스테이지 기준 '방치 n분어치' 골드 */
  G.goldMinutes = (min) => Math.max(1, Math.floor(D.monGold(G.S.stage) * G.C.goldMulBase * min * D.OFFLINE_KILLS_PER_MIN));
  G.shopBought = (k) => (G.S.daily.shop && G.S.daily.shop[k]) || 0;
  G.shopPrice = (it) => (!it.cost ? null : it.cost.gem ? { cur: 'gem', n: it.cost.gem } : { cur: 'gold', n: G.goldMinutes(it.cost.goldMin) });
  G.rebirthOpen = () => G.cleared() >= D.REBIRTH.unlock;
  G.unlocked = (n) => G.cleared() >= n;
  /** 보스에 진 뒤로 아직 충분히 강해지지 않았는가 (가호를 뺀 전투력으로 잰다). 자동 도전을 꺼도 맞으므로 안내 고리는 이것을 본다 */
  G.bossWeak = () => { const S = G.S; return !!S.bossWait && G.C.powerBase < S.bossWait * D.BOSS_RETRY; };
  /** 보스에 진 뒤 더 강해지기를 기다리는 중인가 (자동 도전이 켜져 있을 때만. 강해지면 스스로 다시 도전한다) */
  G.bossWaiting = () => !!G.S.autoBoss && G.bossWeak();
  /** 보상형 광고 자리: 실제 광고가 붙으면 여기서 광고를 띄우고, 끝까지 본 뒤에 done을 부른다. 지금은 바로 넘어간다 */
  G.showAd = (done) => { done(); };
  G.owns = (k) => { const v = G.S.iap && G.S.iap[k]; return !!v && (!D.IAP[k] || !D.IAP[k].timed || v > Date.now()); };
  /** 매일 다이아 선물(월정액) 남은 날 */
  G.monthLeft = () => { const v = G.S.iap && G.S.iap.month; return v && v > Date.now() ? Math.ceil((v - Date.now()) / 86400000) : 0; };
  // ---- 원정 패스
  G.passS = () => (G.S.pass = G.S.pass || { f: {}, p: {} });
  G.passReached = (i) => G.cleared() >= (i + 1) * D.PASS.step;
  G.passReady = (i, prem) => G.passReached(i) && !G.passS()[prem ? 'p' : 'f'][i] && (!prem || G.owns('pass'));
  G.passClaimable = () => { for (let i = 0; i < D.PASS.n; i++) if (G.passReady(i) || G.passReady(i, true)) return true; return false; };
  G.buffOn = (k) => G.owns('noAds') || G.S.buffs[k] > Date.now();
  G.skillPct = function (key, lv) {
    const d = D.SKILLS[key];
    if (lv === undefined) lv = Math.max(1, G.S.skills.lv[key]);
    return (d.pct || 0) * (1 + D.SKILL_LV_STEP * (lv - 1));
  };
  G.allyPct = function (key, lv) {
    if (lv === undefined) lv = Math.max(1, G.S.allies.lv[key]);
    return D.ALLIES[key].pct * (1 + D.ALLY_LV_STEP * (lv - 1)) * (1 + 0.1 * D.allyStars(lv)) * (1 + ((G.C && G.C.relic && G.C.relic.ally) || 0)) * (G.duty() === key ? 1 + D.DUTY.pct : 1);
  };
  /** 별자리 상태 (없으면 만든다) */
  G.starS = () => G.S.star || (G.S.star = { dust: 0, lv: {} });
  G.starOpen = () => Math.max(G.S.rb.best || 0, G.S.maxStage || 0) >= D.STAR.from || !!G.S.star;
  /** 별자리 완성 단계 (여섯 별 중 가장 낮은 레벨 기준) */
  G.starSet = () => { const st = G.S.star; if (!st) return 0; const m = Math.min(...D.STAR_ORDER.map((k) => st.lv[k] || 0)); return D.STAR_SET.filter((x) => m >= x.lv).length; };
  G.starBonus = function () {
    const o = { atk: 0, hp: 0, bless: 0, ally: 0, boss: 0, gold: 0, set: 0, final: 0 };
    if (!G.S.star) return o;
    D.STAR_ORDER.forEach((k) => { o[k] = (G.S.star.lv[k] || 0) * D.STARS[k].per; });
    o.set = G.starSet(); o.final = D.STAR_SET.slice(0, o.set).reduce((n, x) => n + x.final, 0);
    return o;
  };
  /** 수다 빈도 0~3 (없으면 보통) */
  G.chatLevel = () => { const c = G.S.opt.chat; return c === undefined ? 2 : c; };
  /** 만지지 않으면 절전으로 넘어가기까지의 분 (0이면 끔, 없으면 15분) */
  G.sleepMin = () => { const m = G.S.opt.sleepMin; return m === undefined ? 15 : m; };
  /** 오늘의 당번: 데리고 있는 대원 중에서 날짜(내 기기 기준)에 따라 돌아가며 정한다. 아무도 없으면 null */
  G.duty = function () {
    const own = D.ALLY_ORDER.filter((k) => G.S.allies.lv[k] > 0);
    if (!own.length) return null;
    const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
    return own[day % own.length];
  };
  G.skillSlotsOpen = function () {
    let n = 0;
    for (let i = 0; i < D.SKILL_SLOT_UNLOCK.length; i++) if (G.unlocked(D.SKILL_SLOT_UNLOCK[i])) n++;
    return n;
  };
  G.allySlotsOpen = function () {
    let n = 0;
    for (let i = 0; i < D.ALLY_SLOT_UNLOCK.length; i++) if (G.unlocked(D.ALLY_SLOT_UNLOCK[i])) n++;
    return n;
  };

  // ------------------------------------------------------------ 파생 능력치
  G.calcHooks = [];
  G.calc = function () {
    const S = G.S, C = {};
    const eq = {}, own = {};
    D.GEAR_TYPES.forEach((t) => {
      const g = S.gear[t];
      let o = 0;
      for (let i = 0; i < 24; i++) if (g.own[i]) o += G.gearOwn(t, i, g.enh[i]);
      own[t] = o;
      eq[t] = g.eq >= 0 ? G.gearEq(t, g.eq, g.enh[g.eq]) : 0;
    });
    let skillOwn = 0;
    D.SKILL_ORDER.forEach((k) => { skillOwn += S.skills.lv[k] * D.SKILL_OWN[D.SKILLS[k].grade]; });
    const ao = { atk: 0, hp: 0, critD: 0, gold: 0, final: 0 };
    D.ALLY_ORDER.forEach((k) => {
      const lv = S.allies.lv[k];
      if (!lv) return;
      const o = D.ALLIES[k].own;
      if (o.k === 'atkhp') { ao.atk += o.v * lv; ao.hp += o.v * lv; } else ao[o.k] += o.v * lv;
    });
    const tr = S.traits;
    const hpMul = (1 + eq.armor) * (1 + own.armor + ao.hp) * (1 + tr.vit * D.TRAITS.vit.per);

    const colB = { atk: 0, hp: 0, gold: 0 };
    D.COL.forEach((c) => { colB[c.bonus] += (S.col[c.k] || 0) * D.COL_BONUS; });
    C.colB = colB;
    C.rankMul = Math.pow(D.RANK_MUL, S.rank || 0);
    const rel = { atk: 0, hp: 0, gold: 0, aspd: 0, boss: 0, skill: 0, ally: 0, idle: 0 };
    D.RELIC_ORDER.forEach((k) => { const lv = S.relic.lv[k] || 0; if (lv) rel[D.RELICS[k].bonus] += D.RELICS[k].per * lv; });
    const hq = { atk: 0, hp: 0, exp: 0, boss: 0, skill: 0, idle: 0 };
    D.HQ_ORDER.forEach((k) => { hq[D.HQ[k].bonus] = D.HQ[k].per * (S.hq[k] || 0); });
    C.hq = hq;
    rel.atk += hq.atk; rel.hp += hq.hp; rel.boss += hq.boss; rel.skill += hq.skill; rel.idle += hq.idle;
    C.syn = G.synActive();
    C.syn.forEach((y) => { rel[y.bonus] += y.v; });
    let nickExp = 0;
    const nk = G.nickOwned(S.nick) ? D.NICK[S.nick] : null;
    if (nk) { if (nk.bonus === 'exp') nickExp = nk.v; else rel[nk.bonus] += nk.v; }
    C.dexN = Object.keys(S.dexGot || {}).length;
    rel.atk += C.dexN * D.DEX_REWARD.per; rel.hp += C.dexN * D.DEX_REWARD.per;
    rel.atk += (S.lookGot || 0) * D.LOOK_PER; rel.hp += (S.lookGot || 0) * D.LOOK_PER;
    { const ch = G.cheerStep() * D.CHEER.per; rel.atk += ch; rel.hp += ch; }
    const sg = G.setGrade();
    C.set = { grade: sg, bonus: sg >= 0 ? D.SET_BONUS[sg] : 0 };
    rel.atk += C.set.bonus; rel.hp += C.set.bonus;
    if (G._setSeen !== undefined && sg > G._setSeen) G.emit('setup', sg);
    G._setSeen = sg;
    let runeCritD = 0;
    D.GEAR_TYPES.forEach((t) => (S.rune[t] || []).forEach((r) => { const v = G.runeValue(r); if (r.k === 'critD') runeCritD += v; else rel[r.k] += v; }));
    // 기적, 사건처럼 따로 붙는 보너스. 함수마다 rel(유물과 같은 칸)이나 x(치명타, 곱하는 칸)를 고친다
    const x = { critC: 0, critD: 0, atkMul: 1, hpMul: 1, goldMul: 1, expMul: 1 };
    G.calcHooks.forEach((f) => f(rel, x));
    C.relic = rel; C.x = x;
    const pet = { gold: 0, hp: 0, idle: 0, exp: 0, atk: 0, critD: 0 };
    if (S.pets.eq && S.pets.lv[S.pets.eq]) pet[D.PETS[S.pets.eq].bonus] = G.petValue(S.pets.eq);
    C.pet = pet;
    const st = G.starBonus();
    C.star = st;
    rel.ally += st.ally; rel.boss += st.boss;
    const rb = S.rb.pts, RB = D.REBIRTH, bm = 1 + st.bless;
    C.bless = { atk: rb * RB.atk * bm, hp: rb * RB.hp * bm, gold: rb * RB.gold * bm };
    C.baseAtk = G.upValue('atk');
    C.atk = C.baseAtk * (1 + eq.weapon) * (1 + own.weapon + skillOwn + ao.atk) * (1 + tr.str * D.TRAITS.str.per) * (1 + C.bless.atk) * (1 + colB.atk) * C.rankMul * (1 + pet.atk) * (1 + rel.atk) * (G.buffOn('atk') ? 2 : 1);
    C.atk *= (1 + st.atk) * x.atkMul;
    C.hp = (1 + st.hp) * G.upValue('hp') * hpMul * (1 + C.bless.hp) * (1 + colB.hp) * C.rankMul * (1 + pet.hp) * (1 + rel.hp) * x.hpMul;
    C.regen = G.upValue('regen') * hpMul;
    C.critC = Math.min(1, G.upValue('critC') + x.critC);
    C.critD = G.upValue('critD') + ao.critD + pet.critD + runeCritD + x.critD;
    C.aspd = 1.7 * (1 + Math.min(tr.agi, D.TRAITS.agi.max) * D.TRAITS.agi.per) * (1 + rel.aspd);
    C.final = (1 + eq.acc + ao.final) * (1 + G.starBonus().final);
    C.goldMul = (1 + G.upValue('gold') + own.acc + tr.luk * D.TRAITS.luk.per + ao.gold) * (1 + C.bless.gold) * (1 + colB.gold) * (1 + pet.gold) * (1 + rel.gold) * (G.event().gold || 1) * (G.buffOn('gold') ? 2 : 1);
    C.goldMul *= (1 + st.gold) * x.goldMul;
    C.goldMulBase = C.goldMul / (G.buffOn('gold') ? 2 : 1);
    C.expMul = (1 + tr.luk * D.TRAITS.luk.per) * (1 + pet.exp) * (1 + hq.exp + nickExp) * (G.event().exp || 1) * x.expMul;
    C.eq = eq; C.own = own; C.skillOwn = skillOwn; C.allyOwn = ao;
    C.power = C.atk * C.final * (1 + C.critC * (C.critD - 1)) * C.aspd + C.hp * 0.25;
    // 15분짜리 가호(공격 2배)를 뺀 전투력: 보스 재도전 기준은 가호가 켜졌는지와 상관없이 이것으로 잰다
    C.powerBase = G.buffOn('atk') ? C.atk / 2 * C.final * (1 + C.critC * (C.critD - 1)) * C.aspd + C.hp * 0.25 : C.power;
    if (S.rec && C.power > S.rec.power) S.rec.power = C.power;
    G.C = C;
    return C;
  };

  // ------------------------------------------------------------ 재화 / 경험치
  G.count = function (k, n) {
    const S = G.S;
    n = n || 1;
    S.cnt[k] = (S.cnt[k] || 0) + n;
    const dk = k === 'dg_enter' ? 'dungeon' : k;
    S.daily.c[dk] = (S.daily.c[dk] || 0) + n;
    G.weekTick();
    S.weekly.c[dk] = (S.weekly.c[dk] || 0) + n;
  };
  // ------------------------------------------------------------ 주간 미션
  G.weekTick = function () { const w = G.S.weekly, k = G.weekOf(); if (w.wk !== k) { w.wk = k; w.c = {}; w.claimed = {}; w.bonus = false; } };
  G.weeklyState = function () {
    const S = G.S; G.weekTick();
    let all = true;
    const list = D.WEEKLY.map((m) => {
      const cur = Math.min(m.n, m.get ? m.get(S) : (S.weekly.c[m.k] || 0)), done = cur >= m.n, claimed = !!S.weekly.claimed[m.k];
      if (!claimed) all = false;
      return { m, cur, done, claimed };
    });
    return { list, allClaimed: all, bonus: S.weekly.bonus };
  };
  G.weeklyClaimable = function () { const st = G.weeklyState(); return st.list.some((x) => x.done && !x.claimed) || (st.allClaimed && !st.bonus); };
  G.addExp = function (amount) {
    const S = G.S;
    // 넘친 값(무한대, NaN)으로 한 번에 수백 레벨씩 오르지 않게
    if (!isFinite(S.exp)) S.exp = 0;
    if (!(amount > 0) || !isFinite(amount)) return 0;
    S.exp += amount;
    let ups = 0;
    while (S.exp >= D.expNeed(S.lv) && ups < 200) {
      S.exp -= D.expNeed(S.lv);
      S.lv++; S.tp++; ups++;
    }
    if (ups) { G.calc(); G.emit('levelup', S.lv, ups); }
    return ups;
  };
  G.gain = function (r) {
    const S = G.S;
    if (r.gold) { S.gold += r.gold; S.rec.gold += r.gold; }
    if (r.gem) S.gem += r.gem;
    if (r.scroll) S.scroll += r.scroll;
    if (r.stone) S.stone += r.stone;
    if (r.dust) G.starS().dust += r.dust;
    if (r.exp) G.addExp(r.exp);
  };

  // ------------------------------------------------------------ 일일 초기화
  G.dailyTick = function () {
    const S = G.S, today = U.today();
    if (S.daily.date === today) return false;
    S.daily = { date: today, c: {}, claimed: {}, bonus: false };
    S.dg.raid.keys = Math.max(S.dg.raid.keys, D.DUNGEONS.raid.keys);
    G.raidWeek();
    S.dg.rush.keys = Math.max(S.dg.rush.keys, D.DUNGEONS.rush.keys);
    D.DUNGEON_ORDER.forEach((k) => {
      const def = D.DUNGEONS[k];
      if (def.keys) S.dg[k].keys = Math.max(S.dg[k].keys, def.keys);
    });
    G.emit('day');      // 켜 둔 채 날짜가 바뀌면 열린 창도 새 날짜로 (ui.js)
    return true;
  };

  // ------------------------------------------------------------ 퀘스트
  G.questState = function () {
    const S = G.S, q = D.guideAt(S.quest.idx);
    let cur = 0;
    if (q.t === 'up') cur = S.up[q.k];
    else if (q.t === 'stage') cur = Math.min(q.n, G.cleared());
    else if (q.t === 'summon') cur = S.summon[q.k];
    else if (q.t === 'summonAll') cur = S.summon.gear + S.summon.skill + S.summon.ally;
    else if (q.t === 'cnt') cur = S.cnt[q.k] || 0;
    else if (q.t === 'set') cur = G.setGrade() >= q.g ? 1 : 0;
    else if (q.t === 'allyStar') cur = D.ALLY_ORDER.reduce((m, k) => Math.max(m, D.allyStars(S.allies.lv[k] || 0)), 0);
    else if (q.t === 'petLv') cur = D.PET_ORDER.reduce((m, k) => Math.max(m, S.pets.lv[k] || 0), 0);
    else if (q.t === 'look') cur = G.lookCount();
    return { q, cur: Math.min(cur, q.n), need: q.n, done: cur >= q.n };
  };
  G.dailyState = function () {
    const S = G.S;
    let all = true;
    const list = D.DAILY.map((m) => {
      const cur = Math.min(m.n, S.daily.c[m.k] || 0);
      const done = cur >= m.n, claimed = !!S.daily.claimed[m.k];
      if (!claimed) all = false;
      return { m, cur, done, claimed };
    });
    return { list, allClaimed: all, bonus: S.daily.bonus };
  };
  /** 업적 하나의 현재 상태: 받을 단계, 목표, 진행 */
  G.achState = function (a) {
    const S = G.S, got = S.ach[a.k] || 0, cur = a.get(S), done = got >= a.tiers.length;
    const goal = done ? a.tiers[a.tiers.length - 1] : a.tiers[got];
    return { a, got, cur, goal, done, ready: !done && cur >= goal, reward: D.ACH_REWARD[Math.min(got, D.ACH_REWARD.length - 1)] };
  };
  G.achClaimable = () => D.ACH.some((a) => G.achState(a).ready);
  /** 도감 한 칸의 { 모은 수, 전체, 받은 단계, 다음 단계 목표, 받을 수 있는지 } */
  G.colState = function (c) {
    const S = G.S;
    let have = 0, total = 0;
    if (c.k === 'skill') { total = D.SKILL_ORDER.length; have = D.SKILL_ORDER.filter((k) => S.skills.lv[k] > 0).length; }
    else if (c.k === 'ally') { total = D.ALLY_ORDER.length; have = D.ALLY_ORDER.filter((k) => S.allies.lv[k] > 0).length; }
    else { total = 24; have = S.gear[c.k].own.filter(Boolean).length; }
    const got = S.col[c.k] || 0, goals = D.COL_STEPS.map((p) => Math.ceil(total * p));
    return { c, have, total, got, goals, ready: got < goals.length && have >= goals[got] };
  };
  /** 지금 기사 외형의 그림 이름 앞부분 */
  // 칭호가 오르면 갑옷 그림도 바뀐다. r을 주면 그 칭호의 모습 (미리 보기용)
  G.heroSkin = (r, sk) => { const k = sk || (G.S && G.S.skin && G.S.skin.eq) || 'knight_m', n = r == null ? ((G.S && G.S.rank) || 0) : r; return n > 0 ? k + '_r' + Math.min(7, n) : k; };
  /** 동료가 지금 입은 옷의 그림 이름 */
  /** 각성 모습 단계 0~3 (별 1, 3, 5개에서 장비가 더해진다) */
  G.allyTier = (key) => { const st = D.allyStars((G.S && G.S.allies.lv[key]) || 0); return D.ALLY_LOOK_STARS.filter((n) => st >= n).length; };
  G.allySkin = (key, tier) => { const t = tier == null ? G.allyTier(key) : tier;
    return (G.S && G.S.skin.ally && G.S.skin.ally[key] && (G.S.allies.lv[key] || 0) >= D.ALLY_SKIN_LV ? key + '_alt' : key) + (t > 0 ? '_s' + t : ''); };
  /** 손에 든 무기 모양: 고른 것이 있고 가지고 있으면 그것, 아니면 장착한 무기 */
  G.weaponLook = () => { const S = G.S, w = S.skin.weapon; return w >= 0 && S.gear.weapon.own[w] ? w : Math.max(0, S.gear.weapon.eq); };
  G.skinOwned = (sk) => !!G.S.skin.own[sk.k] || (sk.need && sk.need(G.S));
  /** 이번 주 월요일 날짜 */
  G.weekOf = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  G.raidWeek = function () { const r = G.S.raid, w = G.weekOf(); if (r.wk !== w) { r.wk = w; r.total = 0; r.best = 0; r.got = 0; } };
  G.rushWeek = function () { const r = G.S.rush, w = G.weekOf(); if (r.wk !== w) { r.wk = w; r.best = 0; r.got = 0; } };
  /** 토벌이나 러시의 이번 주 단계 보상을 모두 받았는가 (지난주 기록이면 아니다) */
  G.weekDone = (k) => { const r = G.S[k], T = k === 'raid' ? D.RAID_TIERS : D.RUSH_TIERS; return r.wk === G.weekOf() && r.got >= T.length; };
  G.raidBoss = () => D.RAID_BOSSES[Math.abs(G.weekOf().split('-').reduce((a, b) => a + +b, 0)) % D.RAID_BOSSES.length];
  G.colClaimable = () => D.COL.some((c) => G.colState(c).ready);
  /** 조건을 새로 만족한 우편을 우편함에 넣는다. 넣은 수를 돌려준다 */
  G.mailTick = function () {
    const S = G.S, m = S.mail;
    let n = 0;
    D.MAILS.forEach((d) => {
      if (m.got[d.id] || !d.when(S)) return;
      m.got[d.id] = 1;
      m.list.unshift({ id: d.id, title: d.title, from: d.from, body: d.body, reward: d.reward, t: Date.now() });
      n++;
    });
    if (G.event().weekend && !m.got[G.weekendKey()]) {
      m.got[G.weekendKey()] = 1;
      m.list.unshift({ id: G.weekendKey(), title: '여신님 쉬는 날', from: '여신 사무소', body: '여신님은 오늘 쉬세요.\n쉬는 동안 골드 2배, 경험치 1.5배!', reward: D.WEEKEND_GIFT, t: Date.now() });
      n++;
    }
    if (G.monthLeft() && !m.got['mo' + U.today()]) {
      m.got['mo' + U.today()] = 1;
      m.list.unshift({ id: 'mo' + U.today(), title: '매일 다이아 선물', from: '여신님', body: '오늘 몫이야. ' + G.monthLeft() + '일 남았어.\n…아껴 쓰라는 말은 안 할게.', reward: { gem: D.IAP.month.daily }, t: Date.now() });
      n++;
    }
    if (m.list.length > D.MAIL_KEEP) m.list.length = D.MAIL_KEEP;
    return n;
  };
  G.mailCount = () => G.S.mail.list.length;
  /** 오늘의 요일 이벤트 */
  G.event = () => G.D.EVENTS[new Date().getDay()];
  /** 주말마다 한 번 오는 선물 우편의 이름표 (그 주 토요일 날짜) */
  G.weekendKey = () => { const d = new Date(); if (d.getDay() === 0) d.setDate(d.getDate() - 1); return 'wk' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  G.noticeNew = () => D.NOTICES[0].id > (G.S.mail.notice || 0);
  /** 모은 모습 수: 칭호 갑옷 + 동료 장비 + 펫 장식 */
  G.lookCount = () => Math.min(G.S.rank || 0, 7) + 1 + D.ALLY_ORDER.reduce((n, k) => n + G.allyTier(k), 0) + D.PET_ORDER.reduce((n, k) => n + G.petTier(k), 0);
  /** 여신의 응원 단계 (0..max) */
  G.cheerStep = () => Math.min(D.CHEER.max, Math.floor(((G.S && G.S.cheerT) || 0) / D.CHEER.step));
  G.lookNext = () => D.LOOK_REWARD[G.S.lookGot || 0] || null;
  G.lookClaimable = () => { const x = G.lookNext(); return !!x && G.lookCount() >= x.n; };
  /** 펫 장식 단계 0~3 */
  G.petTier = (k) => { const lv = (G.S && G.S.pets.lv[k]) || 0; return D.PET_LOOK_LV.filter((n) => lv >= n).length; };
  G.petSprite = (k, tier) => { const t = tier == null ? G.petTier(k) : tier; return 'pet_' + k + (t > 0 ? '_s' + t : ''); };
  G.petValue = (k, lv) => { const p = D.PETS[k]; return p.base + p.per * ((lv === undefined ? G.S.pets.lv[k] : lv) - 1); };
  G.petCost = (k) => Math.ceil(G.goldMinutes(4) * Math.pow(1.07, (G.S.pets.lv[k] || 1) - 1));
  /** 다음 승급: 없으면 null */
  G.nextRank = () => (G.S.rank + 1 < D.RANKS.length ? D.RANKS[G.S.rank + 1] : null);
  G.rankReady = () => { const n = G.nextRank(); return !!n && G.S.lv >= n.lv; };
  G.dailyClaimable = function () {
    const st = G.dailyState();
    return st.list.some((x) => x.done && !x.claimed) || (st.allClaimed && !st.bonus);
  };

  // ------------------------------------------------------------ 소환 추첨
  function rollOne(kind, lv) {
    const def = D.SUMMON[kind], rates = def.rates[lv - 1];
    const gi = U.weighted(rates);
    if (kind === 'gear') {
      const type = U.pick(D.GEAR_TYPES), tier = U.weighted(def.tier);
      return { kind, type, i: gi * 4 + tier, grade: gi };
    }
    if (kind === 'skill') {
      const pool = D.SKILL_ORDER.filter((k) => D.SKILLS[k].grade === gi);
      return { kind, key: U.pick(pool), grade: gi };
    }
    const grade = gi + 2;
    const pool = D.ALLY_ORDER.filter((k) => D.ALLIES[k].grade === grade);
    return { kind, key: U.pick(pool), grade };
  }
  function applyResult(r) {
    const S = G.S;
    if (r.kind === 'gear') {
      const g = S.gear[r.type];
      r.isNew = !g.own[r.i];
      g.own[r.i] = 1; g.n[r.i]++;
    } else {
      const box = r.kind === 'skill' ? S.skills : S.allies;
      if (!box.lv[r.key]) { box.lv[r.key] = 1; r.isNew = true; } else { box.n[r.key]++; r.isNew = false; }
    }
  }

  // ------------------------------------------------------------ 행동
  const A = (G.A = {});
  A.passClaim = function (i, prem) {
    if (!G.passReady(i, prem)) return null;
    const r = prem ? D.passPrem(i) : D.passFree(i);
    G.passS()[prem ? 'p' : 'f'][i] = 1; G.gain(r); if (r.relic) G.dropRelic(r.relic); G.calc();
    return r;
  };
  A.passAll = function () { const sum = { gem: 0, scroll: 0, relic: 0 }; for (let i = 0; i < D.PASS.n; i++) [false, true].forEach((p) => { const r = A.passClaim(i, p); if (r) for (const k in r) sum[k] += r[k]; }); return sum.gem || sum.scroll || sum.relic ? sum : null; };
  /** 별 하나 강화 */
  /** 별가루가 바닥날 때까지 가장 싼 별부터 고르게 올린다. 올린 횟수 */
  A.starAuto = function () {
    let n = 0;
    for (;;) {
      const st = G.starS(), k = D.STAR_ORDER.filter((x) => (st.lv[x] || 0) < D.STAR.max).sort((a, b) => D.STAR.cost(st.lv[a] || 0) - D.STAR.cost(st.lv[b] || 0))[0];
      if (!k || !A.starUp(k)) break;
      n++;
    }
    return n;
  };
  A.starUp = function (k) {
    const st = G.starS(), lv = st.lv[k] || 0, c = D.STAR.cost(lv);
    if (!D.STARS[k] || lv >= D.STAR.max || st.dust < c) return false;
    const before = G.starSet(); st.dust -= c; st.lv[k] = lv + 1; G.calc(); if (G.starSet() > before) G.emit('starSet', G.starSet());
    return true;
  };

  A.upgrade = function (k) {
    const S = G.S, d = D.UP[k];
    if (S.up[k] >= d.max) return false;
    const c = G.upCost(k);
    if (S.gold < c) return false;
    S.gold -= c; S.up[k]++;
    G.count('upgrade');
    G.calc();
    return true;
  };
  /** n 레벨(또는 'max')을 한 번에 살 때의 { n: 실제 가능한 레벨 수, cost: 총 비용 } */
  G.upBulk = function (k, want) {
    const S = G.S, d = D.UP[k];
    const limit = want === 'max' ? 500 : want;
    let L = S.up[k], gold = S.gold, n = 0, cost = 0;
    while (n < limit && L < d.max) {
      const c = G.upCost(k, L);
      if (want === 'max' && c > gold) break;
      cost += c; gold -= c; L++; n++;
    }
    if (n === 0 && S.up[k] < d.max) return { n: 1, cost: G.upCost(k), afford: false };
    return { n, cost, afford: cost <= S.gold && n > 0 };
  };
  A.upgradeN = function (k, want) {
    const S = G.S, b = G.upBulk(k, want);
    if (!b.afford || b.n <= 0) return 0;
    S.gold -= b.cost; S.up[k] += b.n;
    G.count('upgrade', b.n);
    G.calc();
    return b.n;
  };
  /** 재소환: 스테이지, 골드, 능력치 강화만 처음으로. 레벨, 특성, 장비, 스킬, 동료, 다이아, 던전은 그대로 */
  A.claimWeekly = function (k) {
    const st = G.weeklyState(), x = st.list.find((y) => y.m.k === k);
    if (!x || !x.done || x.claimed) return null;
    G.S.weekly.claimed[k] = 1; G.gain(x.m.r); G.count('weeklyClaim');
    return x.m.r;
  };
  A.claimWeeklyBonus = function () {
    const st = G.weeklyState();
    if (!st.allClaimed || st.bonus) return null;
    G.S.weekly.bonus = true; G.gain({ gem: D.WEEKLY_BONUS.gem });
    return { gem: D.WEEKLY_BONUS.gem, relic: G.dropRelic(D.WEEKLY_BONUS.relic) };
  };
  /** 스킬 두루마리: 레벨업 재료 1개를 대신한다 */
  D.scrollCost = (key) => D.SCROLL_COST[D.SKILLS[key].grade];
  A.skillScroll = function (key) {
    const S = G.S, sk = S.skills, lv = sk.lv[key];
    if (!lv || lv >= D.SKILL_MAX_LV || sk.n[key] >= D.skillNeed(lv) || S.scroll < D.scrollCost(key)) return false;
    S.scroll -= D.scrollCost(key); sk.n[key] = (sk.n[key] || 0) + 1; G.count('scrollUse');
    return true;
  };
  /** 원정대 본부 시설 강화 */
  /** 세트 등급: 장착한 세 부위 중 가장 낮은 등급 (하나라도 비면 -1) */
  G.setGrade = () => D.GEAR_TYPES.reduce((m, t) => { const e = G.S.gear[t].eq; return Math.min(m, e >= 0 ? D.gearGrade(e) : -1); }, 9);
  /** 지금 발동 중인 동료 시너지 목록 */
  G.synActive = () => { const sl = G.S.allies.slots; return D.SYNERGY.filter((y) => y.need.every((k) => sl.indexOf(k) >= 0)); };
  G.nickOwned = (k) => !!D.NICK[k] && (G.S.ach[k] || 0) >= D.NICK_TIER;
  A.nickSet = function (k) {
    const S = G.S;
    if (k && !G.nickOwned(k)) return false;
    S.nick = S.nick === k ? '' : k;
    G.calc();
    return true;
  };
  G.hqOpen = () => G.unlocked(D.HQ_UNLOCK);
  G.hqLevel = () => D.HQ_ORDER.reduce((a, k) => a + (G.S.hq[k] || 0), 0);
  /** 가장 싼 다음 증축 값 (모두 최대면 Infinity) */
  G.hqNext = () => Math.min(...D.HQ_ORDER.filter((k) => (G.S.hq[k] || 0) < D.HQ_MAX).map((k) => D.hqCost(k, G.S.hq[k] || 0)));
  /** 지금 골드로 증축할 수 있는 시설이 있는가 */
  G.hqCan = () => G.hqOpen() && G.S.gold >= G.hqNext();
  A.hqUp = function (k) {
    const S = G.S, lv = S.hq[k] || 0;
    if (!D.HQ[k] || !G.hqOpen() || lv >= D.HQ_MAX) return false;
    const c = D.hqCost(k, lv);
    if (S.gold < c) return false;
    S.gold -= c; S.hq[k] = lv + 1; G.count('hqUp');
    G.calc();
    return true;
  };
  /** 골드가 모자랄 때까지 가장 싼 시설부터 고르게 증축한다. 올린 횟수 */
  A.hqAuto = function () {
    const S = G.S;
    let n = 0;
    for (;;) {
      const k = D.HQ_ORDER.filter((x) => (S.hq[x] || 0) < D.HQ_MAX).sort((a, b) => D.hqCost(a, S.hq[a] || 0) - D.hqCost(b, S.hq[b] || 0))[0];
      if (!k || !A.hqUp(k)) break;
      n++;
    }
    return n;
  };
  A.rebirth = function () {
    const S = G.S, gain = G.rebirthGain();
    if (!G.rebirthOpen() || gain <= 0) return 0;
    S.runs.unshift({ n: S.rb.n + 1, best: S.rb.best, start: S.runStart || S.created, end: Date.now(), gain, lv: S.lv });
    if (S.runs.length > 20) S.runs.length = 20;
    S.runStart = Date.now();
    S.rb.pts += gain; S.rb.n++; S.rb.best = 1; S.cheerT = 0;
    S.stage = 1; S.gold = 0;
    S.autoBoss = true; S.bossWait = 0;      // 꺼 둔 보스 자동 도전도 다시 켜고 기다리던 것도 푼다 (새 원정은 처음부터 달려야 한다)
    Object.keys(S.up).forEach((k) => { S.up[k] = 0; });
    G.calc();
    G.emit('rebirth', gain);
    return gain;
  };
  /** 출석 도장: 오늘 처음이면 이번 주 다음 칸 보상을 받는다 */
  /** 모습 모음 보상 받기 */
  A.lookClaim = function () {
    if (!G.lookClaimable()) return 0;
    const x = G.lookNext();
    G.S.lookGot = (G.S.lookGot || 0) + 1; G.gain({ gem: x.gem }); G.calc();
    return x.gem;
  };
  A.petAdopt = function (k) {
    const S = G.S, p = D.PETS[k];
    if (!p || S.pets.lv[k] || !G.unlocked(p.unlock) || S.gem < p.gem) return false;
    S.gem -= p.gem; S.pets.lv[k] = 1;
    if (!S.pets.eq) S.pets.eq = k;
    G.calc();
    return true;
  };
  A.petEquip = function (k) {
    const S = G.S;
    if (!S.pets.lv[k] || S.pets.eq === k) return false;
    S.pets.eq = k; G.calc();
    return true;
  };
  A.petLevelUp = function (k) {
    const S = G.S, lv = S.pets.lv[k];
    if (!lv || lv >= D.PET_MAX_LV) return false;
    const c = G.petCost(k);
    if (S.gold < c) return false;
    S.gold -= c; S.pets.lv[k]++; G.calc();
    return true;
  };
  /** 우편 받기 (id 없으면 모두) → 받은 보상 합계 */
  A.claimMail = function (id) {
    const m = G.S.mail, sum = { gem: 0, stone: 0, gold: 0 };
    m.list = m.list.filter((x) => {
      if (id && x.id !== id) return true;
      Object.keys(x.reward).forEach((k) => { sum[k] = (sum[k] || 0) + x.reward[k]; });
      return false;
    });
    G.gain(sum);
    return sum;
  };
  /** 자동 강화: 공격력을 중심으로 체력, 회복, 치명타를 고르게. 산 횟수를 돌려준다 */
  A.autoUpgrade = function () {
    const S = G.S, has = (k) => S.gold >= G.upCost(k) && S.up[k] < D.UP[k].max;
    let n = 0;
    for (let guard = 0; guard < 40; guard++) {
      let bought = 0;
      if (has('atk') && A.upgrade('atk')) bought++;
      if (S.up.hp < S.up.atk * 0.8 && has('hp') && A.upgrade('hp')) bought++;
      if (S.up.regen < S.up.atk * 0.5 && has('regen') && A.upgrade('regen')) bought++;
      if (G.upCost('critC') < S.gold * 0.25 && has('critC') && A.upgrade('critC')) bought++;
      if (G.upCost('critD') < S.gold * 0.25 && has('critD') && A.upgrade('critD')) bought++;
      if (G.upCost('gold') < S.gold * 0.15 && has('gold') && A.upgrade('gold')) bought++;
      if (!bought) break;
      n += bought;
    }
    return n;
  };
  /** 자동 합성, 장착 → 무언가 바뀌었는지 */
  A.autoGear = function () {
    let changed = false;
    D.GEAR_TYPES.forEach((t) => { if (A.mergeAll(t).total) changed = true; if (A.equipBest(t)) changed = true; });
    return changed;
  };
  /** 유물 조각 n개를 무작위 유물에 준다 → [{k, n}] */
  G.dropRelic = function (n) {
    const S = G.S, got = {};
    for (let i = 0; i < n; i++) { const k = U.pick(D.RELIC_ORDER); S.relic.n[k] = (S.relic.n[k] || 0) + 1; got[k] = (got[k] || 0) + 1; }
    return Object.keys(got).map((k) => ({ k, n: got[k] }));
  };
  G.runeValue = (r) => D.RUNE_POOL.find((p) => p.k === r.k).base * D.RUNE_GRADE_MUL[r.g];
  A.runeRoll = function (type) {
    const S = G.S;
    if (!G.unlocked(D.RUNE_UNLOCK) || S.stone < D.RUNE_COST) return null;
    S.stone -= D.RUNE_COST;
    const pick2 = U.pick(D.RUNE_POOL.map((p) => p.k));
    let k2 = U.pick(D.RUNE_POOL.map((p) => p.k)); while (k2 === pick2) k2 = U.pick(D.RUNE_POOL.map((p) => p.k));
    S.rune[type] = [pick2, k2].map((k) => ({ k, g: U.weighted(D.RUNE_GRADE_W) }));
    G.count('rune');
    G.calc();
    return S.rune[type];
  };
  /** 스킬 프리셋: 바꾸기 전 조합을 지금 칸에 저장하고, 고른 칸의 조합을 불러온다 */
  A.skillPreset = function (i) {
    const sk = G.S.skills;
    if (i === sk.preset) return false;
    sk.presets[sk.preset] = sk.slots.slice();
    const next = sk.presets[i];
    sk.preset = i;
    if (next) sk.slots = next.map((k) => (k && sk.lv[k] ? k : null));
    return true;
  };
  A.relicCanUp = (k) => { const S = G.S, lv = S.relic.lv[k] || 0; return lv < D.RELIC_MAX && (S.relic.n[k] || 0) >= D.relicNeed(lv); };
  A.relicUp = function (k) {
    const S = G.S, lv = S.relic.lv[k] || 0;
    if (!A.relicCanUp(k)) return false;
    S.relic.n[k] -= D.relicNeed(lv); S.relic.lv[k] = lv + 1; G.calc();
    return true;
  };
  A.allySkinToggle = function (key) {
    const S = G.S;
    if ((S.allies.lv[key] || 0) < D.ALLY_SKIN_LV) return false;
    if (S.skin.ally[key]) delete S.skin.ally[key]; else S.skin.ally[key] = 1;
    return true;
  };
  A.weaponLook = function (i) { const S = G.S; if (i >= 0 && !S.gear.weapon.own[i]) return false; S.skin.weapon = i; return true; };
  A.skinSet = function (k) {
    const S = G.S, sk = D.SKINS.find((x) => x.k === k);
    if (!sk) return false;
    if (!G.skinOwned(sk)) { if (!sk.gem || S.gem < sk.gem) return false; S.gem -= sk.gem; S.skin.own[k] = 1; }
    S.skin.eq = k;
    return true;
  };
  A.claimCol = function (k) {
    const S = G.S, c = D.COL.find((x) => x.k === k), st = c && G.colState(c);
    if (!st || !st.ready) return 0;
    const gem = D.COL_GEM[st.got];
    S.col[k] = st.got + 1;
    S.gem += gem;
    G.calc();
    return gem;
  };
  A.claimAch = function (k) {
    const S = G.S, a = D.ACH.find((x) => x.k === k), st = a && G.achState(a);
    if (!st || !st.ready) return 0;
    S.ach[k] = st.got + 1;
    S.gem += st.reward;
    return st.reward;
  };
  A.shopBuy = function (k) {
    const S = G.S, it = D.SHOP.find((x) => x.k === k);
    if (!it || (it.unlock && !G.unlocked(it.unlock)) || G.shopBought(k) >= it.limit) return null;
    const p = G.shopPrice(it);
    if (p && S[p.cur] < p.n) return null;
    if (p) S[p.cur] -= p.n;
    const r = {};
    if (it.give.gem) r.gem = it.give.gem;
    if (it.give.stone) r.stone = it.give.stone;
    if (it.give.goldMin) r.gold = G.goldMinutes(it.give.goldMin);
    G.gain(r);
    if (it.give.keys) D.DUNGEON_ORDER.forEach((d) => { if (D.DUNGEONS[d].keys) S.dg[d].keys += it.give.keys; });
    S.daily.shop = S.daily.shop || {};
    S.daily.shop[k] = (S.daily.shop[k] || 0) + 1;
    return r;
  };
  A.attend = function () {
    const S = G.S;
    if (!G.attendCan()) return null;
    const idx = S.att.n % D.ATTEND.length, r = D.ATTEND[idx];
    G.gain(r);
    S.att.n++; S.att.last = U.today();
    return { idx, r, n: S.att.n };
  };
  A.trait = function (k, n) {
    const S = G.S, d = D.TRAITS[k];
    n = Math.min(n || 1, S.tp, d.max - S.traits[k]);
    if (n <= 0) return false;
    S.tp -= n; S.traits[k] += n;
    G.count('trait', n);
    G.calc();
    return true;
  };
  A.traitReset = function () {
    const S = G.S;
    const used = S.traits.str + S.traits.vit + S.traits.agi + S.traits.luk;
    if (!used || S.gem < D.TRAIT_RESET_COST) return false;
    S.gem -= D.TRAIT_RESET_COST;
    S.tp += used;
    S.traits = { str: 0, vit: 0, agi: 0, luk: 0 };
    G.calc();
    return true;
  };

  A.equip = function (type, i) {
    const g = G.S.gear[type];
    if (!g.own[i] || g.eq === i) return false;
    g.eq = i;
    G.count('equip');
    G.calc();
    return true;
  };
  A.equipBest = function (type) {
    const g = G.S.gear[type];
    let best = -1;
    for (let i = 23; i >= 0; i--) if (g.own[i]) { best = i; break; }
    if (best < 0 || best === g.eq) return false;
    return A.equip(type, best);
  };
  A.canMerge = function (type, i) {
    return i < 23 && G.S.gear[type].n[i] >= D.MERGE_NEED;
  };
  A.merge = function (type, i) {
    const g = G.S.gear[type];
    if (!A.canMerge(type, i)) return 0;
    const times = Math.floor(g.n[i] / D.MERGE_NEED);
    g.n[i] -= times * D.MERGE_NEED;
    g.n[i + 1] += times; g.own[i + 1] = 1;
    G.count('merge', times);
    G.calc();
    return times;
  };
  A.mergeAll = function (type) {
    let total = 0, top = -1;
    for (let i = 0; i < 23; i++) {
      const t = A.merge(type, i);
      if (t) { total += t; top = i + 1; }
    }
    return { total, top };
  };
  A.anyMerge = function (type) {
    const g = G.S.gear[type];
    for (let i = 0; i < 23; i++) if (g.n[i] >= D.MERGE_NEED) return true;
    return false;
  };
  A.enhance = function (type, i) {
    const S = G.S, g = S.gear[type];
    if (!g.own[i] || g.enh[i] >= D.gearMaxEnh(i)) return false;
    const c = D.gearEnhCost(i, g.enh[i]);
    if (S.stone < c) return false;
    S.stone -= c; g.enh[i]++;
    G.count('enhance');
    G.calc();
    return true;
  };

  A.summon = function (kind, count) {
    const S = G.S, cost = D.SUMMON_COST[count];
    if (!cost || S.gem < cost) return null;
    if (!G.unlocked(D.SUMMON[kind].unlock)) return null;
    S.gem -= cost;
    const lvBefore = G.summonLevel(kind);
    const results = [];
    const P = D.SUMMON_PITY[kind], pityOn = D.SUMMON[kind].rates[lvBefore - 1][P.at] > 0;
    const pk = kind === 'gear' ? 'pity' : kind === 'skill' ? 'pityS' : 'pityA';      // 장비는 예전 세이브와 같은 자리를 쓴다
    for (let i = 0; i < count; i++) {
      let r;
      if (pityOn && (S[pk] || 0) >= D.SUMMON_PITY.n) {
        // 운이 나빴던 만큼 받쳐 준다
        if (kind === 'gear') {
          const best = (tp) => S.gear[tp].own.lastIndexOf(1), low = Math.min.apply(null, D.GEAR_TYPES.map(best));
          r = { kind, type: U.pick(D.GEAR_TYPES.filter((tp) => best(tp) === low)), i: 12 + U.weighted(D.SUMMON.gear.tier), grade: 3, pity: true };
        } else {
          const box = kind === 'skill' ? S.skills : S.allies, all = (kind === 'skill' ? D.SKILL_ORDER : D.ALLY_ORDER).filter((k) => (kind === 'skill' ? D.SKILLS : D.ALLIES)[k].grade === P.grade);
          const fresh = all.filter((k) => !box.lv[k]);
          r = { kind, key: U.pick(fresh.length ? fresh : all), grade: P.grade, pity: true };
        }
      } else r = rollOne(kind, lvBefore);
      if (pityOn) S[pk] = r.grade >= P.grade ? 0 : (S[pk] || 0) + 1;
      applyResult(r);
      results.push(r);
    }
    S.summon[kind] += count;
    G.count('summon', count);
    G.calc();
    return { results, lvBefore, lvAfter: G.summonLevel(kind) };
  };

  /** 장비 소환에서 영웅 확정까지 남은 횟수 (영웅이 아직 나올 수 없는 소환 레벨이면 -1) */
  G.pityLeft = (kind) => { const k = kind || 'gear', P = D.SUMMON_PITY[k], n = G.S[k === 'gear' ? 'pity' : k === 'skill' ? 'pityS' : 'pityA'] || 0; return D.SUMMON[k].rates[G.summonLevel(k) - 1][P.at] > 0 ? Math.max(1, D.SUMMON_PITY.n - n + 1) : -1; };

  A.skillLevelUp = function (key) {
    const sk = G.S.skills, lv = sk.lv[key];
    if (!lv || lv >= D.SKILL_MAX_LV) return false;
    const need = D.skillNeed(lv);
    if (sk.n[key] < need) return false;
    sk.n[key] -= need; sk.lv[key]++;
    G.calc();
    return true;
  };
  A.skillCanLevel = function (key) {
    const sk = G.S.skills, lv = sk.lv[key];
    return lv > 0 && lv < D.SKILL_MAX_LV && sk.n[key] >= D.skillNeed(lv);
  };
  A.skillEquip = function (key, slot) {
    const sk = G.S.skills;
    if (!sk.lv[key]) return false;
    const open = G.skillSlotsOpen();
    const cur = sk.slots.indexOf(key);
    if (slot === undefined) {
      if (cur >= 0) return false;
      slot = -1;
      for (let i = 0; i < open; i++) if (!sk.slots[i]) { slot = i; break; }
      if (slot < 0) return false;
    }
    if (slot >= open) return false;
    if (cur >= 0) sk.slots[cur] = sk.slots[slot];   // 자리 교체
    sk.slots[slot] = key;
    G.count('skillEquip');
    return true;
  };
  A.skillUnequip = function (key) {
    const sk = G.S.skills, cur = sk.slots.indexOf(key);
    if (cur < 0) return false;
    sk.slots[cur] = null;
    return true;
  };

  A.allyLevelUp = function (key) {
    const al = G.S.allies, lv = al.lv[key];
    if (!lv || lv >= D.ALLY_MAX_LV) return false;
    const need = D.allyNeed(lv);
    if (al.n[key] < need) return false;
    al.n[key] -= need; al.lv[key]++;
    G.calc();
    return true;
  };
  A.allyCanLevel = function (key) {
    const al = G.S.allies, lv = al.lv[key];
    return lv > 0 && lv < D.ALLY_MAX_LV && al.n[key] >= D.allyNeed(lv);
  };
  A.allyDeploy = function (key) {
    const al = G.S.allies;
    if (!al.lv[key] || al.slots.indexOf(key) >= 0) return false;
    const open = G.allySlotsOpen();
    for (let i = 0; i < open; i++) {
      if (!al.slots[i]) {
        al.slots[i] = key;
        G.count('allyDeploy');
        G.calc();
        return true;
      }
    }
    return false;
  };
  A.allyRecall = function (key) {
    const al = G.S.allies, cur = al.slots.indexOf(key);
    if (cur < 0) return false;
    al.slots[cur] = null;
    G.calc();
    return true;
  };

  /** 도감: 챕터 ci의 몬스터 목록과 수집 상태. 예전 저장은 지나온 스테이지로 만난 것을 채운다 */
  G.dexChapter = function (ci) {
    const S = G.S, dex = S.dex || {}, top = S.maxStage, per = D.STAGES_PER_CHAPTER, N = D.CHAPTERS.length, ch = D.CHAPTERS[ci];
    const met = (at) => top > ci * per + at;
    const list = ch.mobs.map((k, i) => ({ k, seen: met(i < 3 ? 0 : i === 3 ? 7 : 13) }))
      .concat([{ k: ch.boss, seen: top > (ci + 1) * per }, { k: ch.boss2, seen: top > (ci + 1 + N) * per, extra: true }]);
    list.forEach((x) => { x.kills = dex[x.k] || 0; x.on = x.seen || x.kills > 0; });
    const full = list.every((x) => x.extra || x.on), got = !!(S.dexGot && S.dexGot[ci]);
    return { list, n: list.filter((x) => x.on).length, full, got, ready: full && !got };
  };
  /** 도감 특별편: 던전 상대. 예전 저장은 던전 기록으로 만난 것을 채운다 */
  G.dexSpecial = function () {
    const S = G.S, dex = S.dex || {}, c = S.cnt;
    const old = { gold: c.dg_gold, stone: c.dg_stone, tome: c.dg_tome, tower: S.dg.tower.lv, trial: S.rank, raid: c.dg_raid, rush: c.rushKill };
    const list = D.DEX_SPECIAL.map((x) => { const kills = dex['dg_' + x.k] || 0; return { k: x.spr, name: x.name, kills, on: kills > 0 || (old[x.k] || 0) > 0 }; });
    const full = list.every((x) => x.on), got = !!(S.dexGot && S.dexGot.sp);
    return { list, n: list.filter((x) => x.on).length, full, got, ready: full && !got };
  };
  /** 처치 수 단계 보상: 받을 수 있는 몬스터 목록 [{k, tier, gem}] */
  G.dexKillReady = function () {
    const S = G.S, dex = S.dex || {}, got = S.dexTier || {}, out = [];
    D.CHAPTERS.forEach((ch) => ch.mobs.forEach((k) => {
      for (let t = got[k] || 0; t < D.DEX_KILL.length && (dex[k] || 0) >= D.DEX_KILL[t].n; t++) out.push({ k, tier: t + 1, gem: D.DEX_KILL[t].gem });
    }));
    return out;
  };
  /** 몬스터 k의 다음 처치 목표 (다 받았으면 null) */
  G.dexKillNext = (k) => D.DEX_KILL[(G.S.dexTier || {})[k] || 0] || null;
  A.dexKillClaim = function () {
    const S = G.S, list = G.dexKillReady();
    if (!list.length) return null;
    if (!S.dexTier) S.dexTier = {};
    let gem = 0;
    list.forEach((x) => { S.dexTier[x.k] = Math.max(S.dexTier[x.k] || 0, x.tier); gem += x.gem; });
    G.gain({ gem });
    return { n: list.length, gem };
  };
  G.dexClaimable = () => D.CHAPTERS.some((c, i) => G.dexChapter(i).ready) || G.dexSpecial().ready || G.dexKillReady().length > 0;
  /** 재소환 안내: good(추천), ok(괜찮음), wait(더 가기), none */
  G.rebirthHint = function () {
    const S = G.S, gain = G.rebirthGain(), pts = S.rb.pts;
    let H = D.REBIRTH_HINT;
    D.REBIRTH_HINT_LATE.forEach((x) => { if (pts >= x.pts) H = x; });
    if (!G.rebirthOpen()) return { k: 'none', gain: 0 };
    const need = Math.max(5, pts * H.good), target = D.rebirthTarget(pts, H.ok);
    const k = gain >= need ? 'good' : gain > 0 && gain >= Math.max(5, pts * H.ok) ? 'ok' : 'wait';
    return { k, gain, target, up: pts ? gain / pts : 0, okPct: H.ok };
  };
  A.dexClaim = function (ci) {
    const S = G.S;
    if (ci === 'sp' ? !G.dexSpecial().ready : (!D.CHAPTERS[ci] || !G.dexChapter(ci).ready)) return 0;
    if (!S.dexGot) S.dexGot = {};
    S.dexGot[ci] = 1; G.gain({ gem: D.DEX_REWARD.gem }); G.calc();
    return D.DEX_REWARD.gem;
  };
  A.claimQuest = function () {
    const st = G.questState();
    if (!st.done) return 0;
    G.S.gem += st.q.r;
    G.S.quest.idx++;
    return st.q.r;
  };
  A.claimDaily = function (k) {
    const S = G.S, m = D.DAILY.find((x) => x.k === k);
    if (!m || S.daily.claimed[k] || (S.daily.c[k] || 0) < m.n) return 0;
    S.daily.claimed[k] = 1;
    S.gem += m.r;
    return m.r;
  };
  A.claimDailyBonus = function () {
    const S = G.S, st = G.dailyState();
    if (!st.allClaimed || S.daily.bonus) return 0;
    S.daily.bonus = true;
    G.count('dailyBonus');
    S.gem += D.DAILY_BONUS;
    return D.DAILY_BONUS;
  };
  /** 가호 오늘 남은 무료 횟수 (날짜가 바뀌면 daily와 함께 다시 채워진다) */
  G.buffLeft = (k) => { G.dailyTick(); return Math.max(0, D.BUFF_FREE - ((G.S.daily.buff || {})[k] || 0)); };
  /** 열린 배속 단계 */
  G.speeds = () => [1].concat(Object.keys(D.SPEED_UNLOCK).map(Number).filter((v) => G.unlocked(D.SPEED_UNLOCK[v])).sort((a, b) => a - b), G.owns('speed3') ? [3] : []);
  G.speedNow = () => { const v = G.S.opt.speed; return v === 1 || (v === 3 ? G.owns('speed3') : G.unlocked(D.SPEED_UNLOCK[v] || 1e9)) ? v : 1; };
  /** 결제가 끝난 뒤 혜택을 지급한다 (결제 연동이 붙으면 여기서 호출) */
  A.iapGrant = function (k) { if (!D.IAP[k]) return false; G.S.iap = G.S.iap || {}; const it = D.IAP[k]; if (it.timed) { G.S.iap[k] = Math.max(G.S.iap[k] || 0, Date.now()) + it.days * 86400000; G.gain({ gem: it.now }); G.mailTick(); } else G.S.iap[k] = Date.now(); G.calc(); G.save(); G.emit('iap', k); return true; };
  G.autoSkillOpen = () => G.unlocked(D.AUTO_UNLOCK.skill);
  A.buff = function (k) {
    if (G.buffOn(k) || G.buffLeft(k) <= 0) return false;
    const d = G.S.daily; d.buff = d.buff || {}; d.buff[k] = (d.buff[k] || 0) + 1;
    G.S.buffs[k] = Date.now() + D.BUFF_DUR * 1000;
    G.calc();
    return true;
  };

  // ------------------------------------------------------------ 방치 보상
  G.offlineReward = function (sec) {
    const S = G.S, C = G.C;
    sec = Math.min(sec, D.OFFLINE_MAX);
    const kills = (sec / 60) * D.OFFLINE_KILLS_PER_MIN;
    const at = (st) => ({
      sec: sec,
      gold: Math.floor(D.monGold(st) * C.goldMulBase * kills * (1 + C.pet.idle + C.relic.idle)),
      exp: Math.floor(D.monExp(st) * C.expMul * kills * (1 + C.pet.idle + C.relic.idle)),
      stone: Math.floor(sec / 600) * (G.event().stone || 1),
      // 별가루: 자리를 비운 동안 깬 스테이지 수의 절반만큼
      dust: S.star ? Math.floor((kills / D.KILLS_PER_STAGE) * D.STAR.dust(st) * 0.5) : 0,
    });
    // 2배로 받아도 넘치지 않는 값인가 (손으로 고친 코드의 터무니없는 스테이지로 무한대가 되면 골드가 0이 된다)
    const ok = (r) => isFinite(r.gold * 2) && isFinite(r.exp * 2) && isFinite(r.dust * 2);
    // 가장 멀리 간 스테이지로 셈한다: 접속 중에 재소환해 낮은 스테이지에서 끝내도 방치 보상이 줄지 않게
    let r = at(Math.max(S.stage, S.maxStage));
    if (!ok(r)) r = at(S.stage);
    if (!ok(r)) { r.gold = 0; r.exp = 0; r.dust = 0; }
    return r;
  };
})(globalThis.G = globalThis.G || {});
