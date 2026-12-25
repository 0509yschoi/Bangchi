'use strict';
// =====================================================
//  왕관 없는 땅 - 뼈대: 모듈들이 서로를 고치지 않고 끼어드는 자리
//  불러오는 순서: data → core → game → (모듈들) → ads → ui
// =====================================================

// ---------- 알림: on('이름', fn) / emit('이름', 값) ----------
const HOOKS = {};
function on(ev, fn) { (HOOKS[ev] = HOOKS[ev] || []).push(fn); }
function emit(ev, data) { for (const fn of HOOKS[ev] || []) guard(ev, () => fn(data || {})); }
// 모듈 하나가 잘못되어도 게임은 계속 돌아갑니다
function guard(name, fn, fallback) {
  try { return fn(); } catch (e) { if (typeof console !== 'undefined') console.error('[' + name + ']', e); return fallback; }
}

// ---------- 보정: registerMod((key, tid, ctx) => 더할 값) ----------
// 0.1 은 +10%. 쓰는 이름은 docs/crownless-modules.md 에 있습니다
const MODS = [];
function registerMod(fn) { MODS.push(fn); }
function mod(key, tid, ctx) {
  let s = 0;
  for (const fn of MODS) s += guard('mod.' + key, () => fn(key, tid, ctx || {}), 0) || 0;
  return s;
}
const mult = (key, tid, ctx) => Math.max(0.2, 1 + mod(key, tid, ctx));

// ---------- 저장에 새 칸 만들기: registerDefaults(g => { g.내칸 = g.내칸 || ... }) ----------
// 새 게임과 불러오기(옛 저장 포함) 모두에서 불립니다
const DEFAULTS = [];
function registerDefaults(fn) { DEFAULTS.push(fn); }
function applyDefaults(g) { for (const fn of DEFAULTS) guard('defaults', () => fn(g)); }

// ---------- 화면 조각 ----------
const CARDS = {};      // 자리 이름 → [{ order, fn }]
function registerCard(place, fn, order = 50) { (CARDS[place] = CARDS[place] || []).push({ fn, order }); CARDS[place].sort((a, b) => a.order - b.order); }
const cards = (place, arg) => (CARDS[place] || []).map(c => guard('card.' + place, () => c.fn(arg), '') || '').join('');
const ACTS = {};       // data-act="이름" → fn(dataset)
function registerAct(name, fn) { ACTS[name] = fn; }

// ---------- 떠돌이 사건: registerStory({ id, weight, when, make }) ----------
const STORIES = [];
function registerStory(s) { STORIES.push(s); }

// ---------- 보상형 광고 자리 (내용은 ads.js) ----------
const AD_SLOTS = {};
function registerAd(slot, d) { AD_SLOTS[slot] = d; }
