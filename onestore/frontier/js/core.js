'use strict';
// =====================================================
//  변방의 영지 - 모듈을 잇는 뼈대
//  각 모듈은 registerMod로 규칙을, registerPanel로 화면을, registerAct로 버튼을,
//  registerAd로 광고 자리를 등록합니다. 코어는 모듈의 속을 알지 못합니다.
// =====================================================

const MODS = [];
const PANELS = {};
const ACTS = {};

function registerMod(m) { MODS.push(m); }
function registerPanel(tab, p) { PANELS[tab] = p; }
function registerAct(name, fn) { ACTS[name] = fn; }

// 모듈 하나의 오류가 게임 전체를 멈추지 않게 합니다 (같은 오류는 한 번만 적습니다)
const GUARDED = {};
function guard(where, fn, fallback) {
  try { return fn(); } catch (e) {
    const key = where + ':' + (e && e.message);
    if (!GUARDED[key]) { GUARDED[key] = 1; console.error('[' + where + ']', e); }
    return fallback;
  }
}
function initMods() { for (const m of MODS) if (m.init) guard(m.id + '.init', () => m.init()); }
function tickMods(dt) { for (const m of MODS) if (m.tick) guard(m.id + '.tick', () => m.tick(dt)); }
function emit(ev, data) { for (const m of MODS) if (m.on) guard(m.id + '.on', () => m.on(ev, data || {})); }

// 1 + 모든 모듈이 보태는 값. 아무리 깎여도 0.3 아래로는 내려가지 않습니다
function bonus(kind) {
  let s = 1;
  for (const m of MODS) if (m.bonus) s += guard(m.id + '.bonus', () => +m.bonus(kind) || 0, 0);
  return Math.max(0.3, s);
}

// 저장에 남는 깃발 (이야기 진행)
function setFlag(name, value = 1) { G.flags[name] = value; }
function flag(name) { return G.flags ? G.flags[name] : undefined; }

// 잠시 이어지는 효과
function addBuff(b) {
  const old = G.buffs.find(x => x.id === b.id), end = G.gt + b.sec;
  if (old) { old.end = Math.max(old.end, end); old.amt = b.amt; old.name = b.name; old.icon = b.icon; }
  else G.buffs.push({ id: b.id, name: b.name, icon: b.icon, kind: b.kind, amt: b.amt, end });
  markDirty();
}
registerMod({
  id: 'buffs',
  init() { if (!Array.isArray(G.buffs)) G.buffs = []; if (!G.flags) G.flags = {}; },
  tick() { if (G.buffs.length && G.buffs.some(b => G.gt >= b.end)) G.buffs = G.buffs.filter(b => G.gt < b.end); },
  bonus(kind) { let s = 0; for (const b of G.buffs) if (b.kind === kind) s += b.amt; return s; },
});
