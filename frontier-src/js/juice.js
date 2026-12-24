'use strict';
// =====================================================
//  변방의 영지 - 효과(Juice)와 소리(Sfx)
//  다른 파일 없이 혼자서도 돈다. 실패해도 게임을 멈추지 않는다.
//  생김새는 css/juice.css
// =====================================================

// ---------- 효과 ----------
(function () {
  const MAX = 60;                    // 동시에 떠 있는 조각 수 상한
  const BANNER_MS = 2200;
  const ICON = { food: '🌾', wood: '🪵', stone: '🪨', iron: '⛓️', gold: '🪙', pop: '👥', mood: '🙂' };
  const CLS = /^(gain|gold|bad|big)( (gain|gold|bad|big))*$/;
  const PAPER = ['#e6c674', '#fff0bd', '#c9a24a', '#a8362c', '#e4d2aa', '#7f9a4c'];

  let layer = null;
  const live = new Set();            // {el, kind, end}
  const last = { x: 0, y: 0, ok: false };
  let recent = [];                   // 같은 자리에 겹쳐 뜨는 글자를 위로 쌓기 위한 기록

  const safe = fn => function () { try { return fn.apply(null, arguments); } catch (e) { return undefined; } };
  const rand = (a, b) => a + Math.random() * (b - a);
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const calm = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const vw = () => host().clientWidth || window.innerWidth;   // 페이지가 옆으로 넘쳐도 보이는 폭 기준
  const vh = () => host().clientHeight || window.innerHeight;
  const px = n => Math.round(n * 10) / 10 + 'px';
  const at = (x, y, rest) => `translate(${px(x)}, ${px(y)})${rest ? ' ' + rest : ''}`;

  function host() {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement('div');
    layer.id = 'juice';
    document.body.appendChild(layer);
    return layer;
  }
  const node = t => (typeof t === 'string' ? document.querySelector(t) : t);

  // 요소, 선택자, {x,y}, null 무엇이 와도 화면 좌표로. 이미 지워진 요소면 마지막으로 누른 자리.
  function spot(t) {
    t = node(t);
    if (t && t.getBoundingClientRect) {
      const r = t.getBoundingClientRect();
      if (t.isConnected !== false && (r.width || r.height)) return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, w: r.width, h: r.height };
    } else if (t && typeof t.x === 'number' && typeof t.y === 'number') return { x: t.x, y: t.y, top: t.y, w: 0, h: 0 };
    if (last.ok) return { x: last.x, y: last.y, top: last.y - 12, w: 0, h: 0 };
    return { x: vw() / 2, y: vh() / 2, top: vh() / 2, w: 0, h: 0 };
  }
  const onScreen = p => p.x > -20 && p.x < vw() + 20 && p.y > -20 && p.y < vh() + 20;

  function drop(it) {
    if (!live.has(it)) return;
    live.delete(it);
    clearTimeout(it.timer);
    try { it.el.remove(); } catch (e) { /* 이미 사라짐 */ }
    if (it.done) { const f = it.done; it.done = null; safe(f)(); }
  }
  // 자리가 없으면: 글자는 가장 오래된 조각을 밀어내고, 조각은 그냥 포기한다
  function room(force) {
    if (live.size < MAX) return true;
    if (!force) return false;
    for (const it of live) if (it.kind !== 'float') { drop(it); return true; }
    drop(live.values().next().value);
    return true;
  }
  function run(el, frames, opt, kind, done) {
    const it = { el, kind, done: done || null, timer: 0 };
    live.add(it);
    const total = (opt.duration || 0) + (opt.delay || 0);
    try {
      const a = el.animate(frames, Object.assign({ fill: 'both', easing: 'linear' }, opt));
      a.onfinish = () => drop(it);
    } catch (e) { el.style.opacity = 1; }
    it.timer = setTimeout(() => drop(it), total + 250); // 탭이 가려져 끝 신호가 안 와도 치운다
    return it;
  }
  function bit(content) {
    const el = document.createElement('div');
    el.className = 'jc-bit';
    fillIcon(el, content);
    return el;
  }
  function fillIcon(el, c) {
    if (c && c.nodeType) el.appendChild(c.cloneNode(true));
    else if (typeof c === 'string' && /^\s*<(svg|img)\b/i.test(c)) el.innerHTML = c; // 게임 안 그림 코드만 넘어온다
    else el.textContent = c == null ? '✦' : String(c);
  }

  // 글자 띄우기: float(el, text, cls) / float(x, y, text, cls)
  function float(a, b, c, d) {
    if (document.hidden) return;
    let p, text, cls;
    if (typeof a === 'number') { p = { x: a, y: +b || 0, top: +b || 0, w: 0, h: 0 }; text = c; cls = d; }
    else {
      p = spot(a);
      const skip = c != null && (b == null || (typeof b === 'number' && !CLS.test(String(c)))); // float(el, null, text, cls)도 받는다
      text = skip ? c : b; cls = skip ? d : c;
    }
    if (text == null || text === '' || !onScreen(p)) return;
    room(true);
    const el = document.createElement('div');
    el.className = 'jc-float' + (cls ? ' ' + String(cls).replace(/[^\w -]/g, '') : '');
    el.textContent = String(text);
    host().appendChild(el);
    const big = /\bbig\b/.test(cls || ''), now = performance.now();
    const w = el.offsetWidth, h = el.offsetHeight;
    const x = clampN(p.x - w / 2, 6, Math.max(6, vw() - w - 6));
    let y = p.top - h * 0.35;
    recent = recent.filter(r => now - r.t < 420);
    const near = Math.min(5, recent.filter(r => Math.abs(r.x - x - w / 2) < 60 && Math.abs(r.y - p.top) < 30).length);
    recent.push({ t: now, x: x + w / 2, y: p.top });
    y = clampN(y - near * (h + 1), 62, vh() - h - 6);
    const up = Math.min(big ? 58 : 46, Math.max(14, y - 8));
    if (calm()) {
      run(el, [{ opacity: 0, transform: at(x, y - 14) }, { opacity: 1, transform: at(x, y - 14), offset: 0.15 }, { opacity: 1, transform: at(x, y - 14), offset: 0.7 }, { opacity: 0, transform: at(x, y - 14) }], { duration: 800 }, 'float');
      return;
    }
    run(el, [
      { opacity: 0, transform: at(x, y + 8, 'scale(.6)'), easing: 'cubic-bezier(.2,.9,.3,1)' },
      { opacity: 1, transform: at(x, y - up * 0.2, 'scale(1.16)'), offset: 0.13, easing: 'ease-out' },
      { opacity: 1, transform: at(x, y - up * 0.34, 'scale(1)'), offset: 0.26, easing: 'linear' },
      { opacity: 1, transform: at(x, y - up * 0.78, 'scale(1)'), offset: 0.72, easing: 'ease-in' },
      { opacity: 0, transform: at(x, y - up, 'scale(.96)') },
    ], { duration: big ? 1650 : 1150, delay: near * 55 }, 'float');
  }

  // 조각 튀기: burst(elOrPoint, emoji, n) (emoji는 배열도 됨)
  function burst(t, emoji, n) {
    if (document.hidden || calm()) return;
    const p = spot(t);
    if (!onScreen(p)) return;
    const list = Array.isArray(emoji) ? emoji : [emoji || '✨'];
    n = clampN(n == null ? 8 : n | 0, 0, 24);
    for (let i = 0; i < n && room(); i++) {
      const el = bit(list[i % list.length]);
      host().appendChild(el);
      const ang = -Math.PI / 2 + (n > 1 ? (i / (n - 1) - 0.5) : 0) * 2.5 + rand(-0.22, 0.22);
      const v = rand(150, 260), vx = Math.cos(ang) * v, vy = Math.sin(ang) * v * 1.12, T = rand(0.62, 0.86), g = 780;
      const s = rand(0.72, 1.12), rot = rand(-210, 210), f = [];
      for (let k = 0; k <= 7; k++) {
        const u = k / 7, q = u * T;
        f.push({
          transform: at(p.x - 13 + vx * q, p.y - 13 + vy * q + g * q * q / 2, `rotate(${Math.round(rot * u)}deg) scale(${(k === 0 ? s * 0.4 : s * (1 - 0.28 * u)).toFixed(2)})`),
          opacity: k === 0 ? 0.2 : k < 5 ? 1 : k === 5 ? 0.85 : k === 6 ? 0.45 : 0,
        });
      }
      run(el, f, { duration: T * 1000, delay: rand(0, 40) }, 'bit');
    }
  }

  // 자원 칸 찾기. 위로 밀려 안 보이면 화면 위 끝으로 날린다.
  function cellOf(key) {
    const k = String(key).replace(/[^\w-]/g, '');
    return document.querySelector(`#res [data-res="${k}"]`) || document.querySelector(`[data-res="${k}"]`);
  }
  function goal(key) {
    const el = cellOf(key), bar = el || document.querySelector('#res');
    const r = bar && bar.getBoundingClientRect();
    if (!r || !(r.width || r.height)) return { x: vw() / 2, y: 14 };
    const icon = el && el.querySelector('.ri');
    const ir = icon && icon.getBoundingClientRect();
    const x = ir && ir.width ? ir.left + ir.width / 2 : r.left + r.width / 2;
    return { x: clampN(x, 14, vw() - 14), y: clampN(r.top + r.height / 2, 6, vh() - 10) };
  }
  const glowAt = {};
  function arrive(key) {
    const el = cellOf(key), now = performance.now();
    if (!el || (glowAt[key] && now - glowAt[key] < 90)) return;
    glowAt[key] = now;
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh() || !r.width) return;
    pulse(el, 1.12);
    // 자원 칸은 1초마다 다시 그려질 수 있어, 빛은 따로 위에 얹는다
    if (room()) {
      const g = document.createElement('div');
      g.className = 'jc-glow';
      g.style.width = px(r.width); g.style.height = px(r.height);
      host().appendChild(g);
      run(g, [{ opacity: 0.95, transform: at(r.left, r.top) }, { opacity: 0, transform: at(r.left, r.top, calm() ? '' : 'scale(1.08)') }], { duration: 380, easing: 'ease-out' }, 'glow');
    }
  }
  // 자원 칸으로 빨려 들어가기: fly(el, 'gold', 6)
  function fly(t, key, n, emoji) {
    if (document.hidden) return;
    const p = spot(t);
    if (calm() || !onScreen(p)) { arrive(key); return; }
    const g = goal(key), icon = emoji || ICON[key] || '✦';
    n = clampN(n == null ? 6 : n | 0, 1, 14);
    let sent = 0;
    for (let i = 0; i < n && room(); i++, sent++) {
      const el = bit(icon);
      host().appendChild(el);
      const ang = -Math.PI / 2 + (n > 1 ? (i / (n - 1) - 0.5) : 0) * 3.6 + rand(-0.3, 0.3), d = rand(26, 58);
      const sx = p.x + Math.cos(ang) * d, sy = p.y + Math.sin(ang) * d * 0.8;
      const mx = (sx + g.x) / 2 + rand(-46, 46) + (sx - g.x) * 0.18, my = Math.max(sy, g.y) * 0.62 + Math.min(sy, g.y) * 0.38; // 휘어 들어가는 길목
      const s = rand(0.85, 1.1), f = [
        { opacity: 0, transform: at(p.x - 13, p.y - 13, 'scale(.3)'), easing: 'cubic-bezier(.15,.8,.3,1)' },
        { opacity: 1, transform: at(sx - 13, sy - 13, `scale(${(s * 1.15).toFixed(2)})`), offset: 0.3, easing: 'linear' },
      ];
      for (let k = 1; k <= 7; k++) {
        const u = Math.pow(k / 7, 1.75), a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
        f.push({ opacity: k === 7 ? 0.35 : 1, offset: 0.38 + 0.62 * k / 7, transform: at(a * sx + b * mx + c * g.x - 13, a * sy + b * my + c * g.y - 13, `scale(${(s * (1.1 - 0.5 * u)).toFixed(2)})`) });
      }
      f.splice(2, 0, { opacity: 1, transform: at(sx - 13, sy - 11, `scale(${(s * 1.1).toFixed(2)})`), offset: 0.38, easing: 'linear' });
      run(el, f, { duration: 640 + rand(0, 60), delay: i * 38 }, 'bit', () => arrive(key));
    }
    if (!sent) arrive(key);
  }

  // 요소 흔들기, 두근거리기. 요소가 이미 가진 transform(SVG의 transform 속성 포함) 위에 더한다.
  function onTop(el, frames, ms) {
    const opt = { duration: ms, easing: 'ease-out', composite: 'add' };
    try { return el.animate(frames, opt); } catch (e) { return null; }
  }
  function shake(t) {
    const el = node(t);
    if (!el || !el.animate || calm() || document.hidden) return;
    onTop(el, [0, -6, 6, -5, 4, -2, 0].map(x => ({ transform: `translate(${x}px, 0px)` })), 380);
  }
  function pulse(t, amount) {
    const el = node(t);
    if (!el || !el.animate || document.hidden) return;
    if (calm()) { try { el.animate([{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], { duration: 240 }); } catch (e) { /* 생략 */ } return; }
    const k = typeof amount === 'number' ? amount : 1.14;
    let wrap = s => `scale(${s})`;
    if (el.getBBox && el.ownerSVGElement) { // SVG 조각은 제 가운데를 축으로
      const b = el.getBBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
      wrap = s => `translate(${cx}px, ${cy}px) scale(${s}) translate(${-cx}px, ${-cy}px)`;
    }
    onTop(el, [{ transform: wrap(1) }, { transform: wrap(k), offset: 0.3 }, { transform: wrap(1 - (k - 1) * 0.28), offset: 0.65 }, { transform: wrap(1) }], 320);
  }

  // 숫자 굴리기: count(el, from, to, {ms, format})
  const counting = new WeakMap();
  function count(t, from, to, o) {
    const el = node(t);
    if (!el) return;
    o = o || {};
    from = +from || 0; to = +to || 0;
    const show = v => { const s = o.format ? o.format(v) : Math.round(v).toLocaleString('ko-KR'); if (el.textContent !== s) el.textContent = s; };
    const id = (counting.get(el) || 0) + 1, ms = o.ms || 650;
    counting.set(el, id);
    if (calm() || document.hidden || from === to) { show(to); return; }
    const t0 = performance.now();
    show(from);
    const step = safe(now => {
      if (counting.get(el) !== id || !el.isConnected) return;
      const u = clampN((now - t0) / ms, 0, 1);
      show(from + (to - from) * (1 - Math.pow(1 - u, 3)));
      if (u < 1) requestAnimationFrame(step);
    });
    requestAnimationFrame(step);
    setTimeout(safe(() => { if (counting.get(el) === id) show(to); }), ms + 120);
  }

  // 큰 순간의 띠. 차례대로 하나씩, 누르면 바로 닫힌다.
  const queue = [];
  let now = null;
  function banner(title, sub, icon) {
    if (title == null || title === '') return;
    const key = title + '\n' + (sub || '');
    if ((now && now.key === key) || queue.some(q => q.key === key)) return;
    queue.push({ key, title: String(title), sub: sub ? String(sub) : '', icon });
    if (queue.length > 6) queue.shift();
    next();
  }
  function next() {
    if (now || !queue.length || document.hidden) return;
    const q = queue.shift(), still = calm(), hold = queue.length > 1 ? BANNER_MS * 0.75 : BANNER_MS;
    now = q;
    const el = document.createElement('div');
    el.className = 'jc-banner';
    el.setAttribute('role', 'status');
    el.innerHTML = '<div class="jc-dim"></div><div class="jc-rays"></div><div class="jc-band"><div class="jc-cloth"></div><div class="jc-seal"></div><div class="jc-title"></div><div class="jc-sub"></div></div>';
    const $ = c => el.querySelector(c);
    fillIcon($('.jc-seal'), q.icon || '⚜️');
    $('.jc-title').textContent = q.title;
    if (q.title.length > 11) $('.jc-title').classList.add('long');
    if (q.sub) $('.jc-sub').textContent = q.sub; else $('.jc-sub').remove();
    host().appendChild(el);
    q.el = el;
    const play = (c, f, o) => { try { return $(c).animate(f, Object.assign({ fill: 'both', easing: 'ease-out' }, o)); } catch (e) { return null; } };
    if (still) {
      $('.jc-rays').remove();
      play('.jc-dim', [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
      play('.jc-band', [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    } else {
      play('.jc-dim', [{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
      play('.jc-rays', [{ opacity: 0, transform: 'rotate(-12deg) scale(.55)' }, { opacity: 1, transform: 'rotate(0deg) scale(1)', offset: 0.16 }, { opacity: 0.85, transform: 'rotate(34deg) scale(1.06)' }], { duration: hold + 400, easing: 'linear' });
      play('.jc-cloth', [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 300, easing: 'cubic-bezier(.2,.85,.25,1)' });
      play('.jc-seal', [{ opacity: 0, transform: 'scale(2.1) rotate(-14deg)' }, { opacity: 1, transform: 'scale(.92) rotate(0deg)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 130 });
      play('.jc-title', [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 260 });
      if (q.sub) play('.jc-sub', [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 360 });
      confetti(el);
    }
    const close = safe(fast => {
      if (q.closed) return;
      q.closed = true;
      clearTimeout(q.timer);
      el.classList.add('off');
      const ms = fast ? 140 : 280;
      try { el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'both', easing: 'ease-in' }); } catch (e) { /* 그냥 지운다 */ }
      setTimeout(() => { el.remove(); if (now === q) now = null; safe(next)(); }, ms + 10);
    });
    q.close = close;
    $('.jc-band').addEventListener('click', e => { e.stopPropagation(); close(true); });
    q.timer = setTimeout(close, hold);
  }
  function confetti(el) {
    const W = vw(), y0 = el.getBoundingClientRect().top - 54;
    for (let i = 0; i < 26 && room(); i++) {
      const p = document.createElement('div');
      p.className = 'jc-paper';
      const w = rand(5, 8), h = rand(8, 13);
      p.style.cssText = `width:${px(w)};height:${px(h)};background:${PAPER[i % PAPER.length]}`;
      host().appendChild(p);
      const side = i % 2 ? 1 : -1, vx = side * rand(30, 0.62 * W), vy = -rand(170, 430), T = rand(1.35, 2.0), f = [];
      const spin = rand(-540, 540), flip = rand(2, 4) * 180, x0 = W / 2 + side * rand(4, 30), drag = 1.5;
      for (let k = 0; k <= 10; k++) {
        const u = k / 10, q = u * T, e = (1 - Math.exp(-drag * q)) / drag; // 공기 저항으로 나풀나풀
        f.push({
          transform: at(x0 + vx * e * 1.25 + Math.sin(q * 6 + i) * 7, y0 + vy * e + 250 * q * q / (1 + 0.45 * q), `rotate(${Math.round(spin * u)}deg) rotateX(${Math.round(flip * u)}deg)`),
          opacity: k === 0 ? 0 : k < 8 ? 1 : k === 8 ? 0.8 : k === 9 ? 0.4 : 0,
        });
      }
      run(p, f, { duration: T * 1000, delay: 150 + rand(0, 160) }, 'paper');
    }
  }

  // 떠 있는 것을 모두 치운다 (광고 직전, 새 영지 시작 등)
  function clear() {
    queue.length = 0;
    for (const it of Array.from(live)) { it.done = null; drop(it); }
    if (now) { clearTimeout(now.timer); now.closed = true; if (now.el) now.el.remove(); now = null; }
  }

  try {
    window.addEventListener('pointerdown', e => { last.x = e.clientX; last.y = e.clientY; last.ok = true; }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) safe(next)(); });
  } catch (e) { /* 생략 */ }

  window.Juice = {
    float: safe(float), burst: safe(burst), fly: safe(fly), banner: safe(banner),
    shake: safe(shake), pulse: safe(pulse), count: safe(count), clear: safe(clear),
    _live: () => live.size,
  };
})();

// ---------- 소리 ----------
// 류트 줄, 종, 나무, 뿔나팔을 표본 배열로 직접 계산해 한 번만 만들어 두고, 울릴 때는 그 표본만 튼다.
// (노드가 거의 없어 휴대폰에서도 가볍다. 외부 파일 없음)
(function () {
  const KEY = 'frontier-audio-v1';
  const TAU = Math.PI * 2;
  const safe = fn => function () { try { return fn.apply(null, arguments); } catch (e) { return undefined; } };
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);

  // ----- 표본 만들기 -----
  function noiseGen(seed) { // 늘 같은 소리가 나도록 씨앗이 있는 잡음
    let s = seed | 0;
    return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; };
  }
  // 줄 뜯기 (Karplus-Strong). soft 0~1: 클수록 거트현처럼 어둡다
  function pluck(o, sr, t0, f, dur, amp, soft, seed) {
    const nz = noiseGen(seed || Math.round(f * 7)), P = sr / f, s = 0.18 + soft * 0.32;
    let M = Math.floor(P - s - 0.1);
    const fr = P - s - M, ap = (1 - fr) / (1 + fr), line = new Float32Array(M), peak = 0.21;
    let lp = 0;
    const k = 0.75 - soft * 0.5;
    for (let i = 0; i < M; i++) { // 손끝으로 당긴 줄 모양 + 살짝 긁히는 소리
      const u = i / M, tri = u < peak ? u / peak : (1 - u) / (1 - peak);
      lp += k * (nz() - lp);
      line[i] = (tri - 0.5) * 0.85 + lp * 0.42;
    }
    let mean = 0;
    for (let i = 0; i < M; i++) mean += line[i] / M;
    for (let i = 0; i < M; i++) line[i] -= mean;
    const g = Math.pow(0.001, 1 / (f * dur * 1.25)), n0 = Math.round(t0 * sr), n = Math.min(o.length - n0, Math.round(dur * sr)), rel = Math.round(n * 0.25), att = Math.round(sr * 0.0012);
    let p = 0, x1 = 0, a1 = 0, y1 = 0;
    for (let i = 0; i < n; i++) {
      const x = line[p], v = ((1 - s) * x + s * x1) * g;
      x1 = x;
      const y = ap * v + a1 - ap * y1; // 음정을 맞추는 올패스
      a1 = v; y1 = y;
      line[p] = y;
      if (++p >= M) p = 0;
      let e = amp;
      if (i < att) e *= i / att;
      if (i > n - rel) e *= (n - i) / rel;
      o[n0 + i] += x * e;
    }
  }
  // 울림통이 있는 배음들 (종, 나무, 쇠). parts: [배수, 크기, 잔향 초]
  function modes(o, sr, t0, f, amp, parts, attack) {
    const n0 = Math.round(t0 * sr), att = Math.max(1, Math.round((attack || 0.0015) * sr));
    for (const [r, a, tau] of parts) {
      const w = TAU * f * r / sr;
      if (w > 2.8) continue;
      const c = 2 * Math.cos(w), d = Math.exp(-1 / (tau * sr)), n = Math.min(o.length - n0, Math.round(tau * 7 * sr));
      let y1 = -Math.sin(w), y2 = -Math.sin(2 * w), e = amp * a;
      for (let i = 0; i < n; i++) {
        const y = c * y1 - y2; y2 = y1; y1 = y;
        o[n0 + i] += y * e * (i < att ? i / att : 1);
        e *= d;
      }
    }
  }
  const BELL = [[0.5, 0.35, 0.32], [1, 1, 0.26], [1.19, 0.4, 0.2], [1.5, 0.22, 0.15], [2, 0.5, 0.14], [2.74, 0.2, 0.08], [4.07, 0.1, 0.05]];
  const COIN = [[1, 0.9, 0.065], [1.47, 0.5, 0.075], [2.09, 0.26, 0.045], [2.56, 0.1, 0.03]];
  const WOOD = [[1, 1, 0.03], [2.42, 0.55, 0.017], [3.9, 0.3, 0.01], [5.6, 0.12, 0.006]];
  const DRUM = [[1, 1, 0.075], [1.59, 0.45, 0.045], [2.14, 0.22, 0.03]];
  // 바람 같은 잡음 (양피지, 발소리). 중심 주파수가 f0에서 f1로 미끄러진다
  function swish(o, sr, t0, dur, f0, f1, amp, q, shape, seed) {
    const nz = noiseGen(seed), n0 = Math.round(t0 * sr), n = Math.min(o.length - n0, Math.round(dur * sr));
    let lo = 0, bd = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n, fc = 2 * Math.sin(Math.PI * Math.min(0.16, (f0 + (f1 - f0) * u) / sr));
      const hi = nz() - lo - q * bd;
      bd += fc * hi; lo += fc * bd;
      o[n0 + i] += bd * amp * shape(u);
    }
  }
  // 뿔나팔: 세게 불수록 밝아진다
  function horn(o, sr, t0, f, dur, amp, vib) {
    const n0 = Math.round(t0 * sr), n = Math.min(o.length - n0, Math.round(dur * sr)), K = Math.min(9, Math.floor(6500 / f)), B = 64;
    const env = u => { const t = u * dur, a = Math.min(1, t / 0.035), r = Math.min(1, (dur - t) / Math.min(0.16, dur * 0.5)); return Math.max(0, a * r) * (t < 0.09 ? 1 : 0.8 + 0.2 * Math.exp(-(t - 0.09) * 9)); };
    const ph = new Float64Array(K);
    for (let i = 0; i < n; i += B) {
      const e0 = env(i / n), e1 = env(Math.min(1, (i + B) / n)), t = i / sr, bend = 1 + (vib ? 0.0035 * Math.min(1, t / 0.4) * Math.sin(TAU * 5.1 * t) : 0) - 0.012 * Math.exp(-t * 45);
      const m = Math.min(B, n - i);
      for (let k = 0; k < K; k++) {
        const h = k + 1, w = TAU * f * h * bend / sr, a = Math.pow(h, -1.05) * (h % 2 ? 1 : 0.82);
        const g0 = Math.pow(e0, 1 + k * 0.42) * a * amp, dg = (Math.pow(e1, 1 + k * 0.42) * a * amp - g0) / B, c = 2 * Math.cos(w);
        let y1 = Math.sin(ph[k]), y2 = Math.sin(ph[k] - w), g = g0;
        for (let j = 0; j < m; j++) { o[n0 + i + j] += y1 * g; g += dg; const y = c * y1 - y2; y2 = y1; y1 = y; }
        ph[k] = (ph[k] + w * m) % TAU;
      }
    }
  }
  // 돌벽 방 안의 짧은 울림을 표본에 미리 입힌다
  function hall(o, sr, wet, size) {
    const n = o.length, inp = o.slice(), sum = new Float32Array(n);
    for (const d of [0.0297, 0.0371, 0.0411, 0.0437]) {
      const L = Math.round(d * sr * size), g = Math.pow(0.001, d * size / (0.55 * size)), buf = new Float32Array(L);
      let p = 0, lp = 0;
      for (let i = 0; i < n; i++) { const y = buf[p]; lp += 0.45 * (y - lp); buf[p] = inp[i] + lp * g; if (++p >= L) p = 0; sum[i] += y * 0.25; }
    }
    for (const d of [0.005, 0.0017]) {
      const L = Math.round(d * sr), buf = new Float32Array(L);
      let p = 0;
      for (let i = 0; i < n; i++) { const b = buf[p], x = sum[i], y = b - 0.6 * x; buf[p] = x + 0.6 * y; if (++p >= L) p = 0; sum[i] = y; }
    }
    for (let i = 0; i < n; i++) o[i] += sum[i] * wet;
  }
  // 소리마다 크기 맞추기: 가장 큰 50ms의 RMS를 목표로, 봉우리는 상한 아래로
  function level(o, sr, rms, top) {
    const w = Math.round(sr * 0.05), end = Math.round(o.length * 0.28);
    let s = 0, best = 0, pk = 0, dc = 0;
    for (let i = 0; i < o.length; i++) { const x = o[i]; dc += 0.004 * (x - dc); o[i] = x - dc; }
    for (let i = 0; i < o.length; i++) { const x = o[i]; s += x * x; if (i >= w) s -= o[i - w] * o[i - w]; if (s > best) best = s; const a = Math.abs(x); if (a > pk) pk = a; }
    const g = Math.min(rms / (Math.sqrt(best / w) || 1), top / (pk || 1));
    for (let i = 0; i < o.length; i++) o[i] *= g;
    for (let i = 0; i < end; i++) { const u = i / end; o[o.length - 1 - i] *= u * u * (3 - 2 * u); } // 꼬리가 뚝 끊기지 않게
  }

  const bump = u => Math.sin(Math.PI * Math.pow(u, 0.6));
  // [길이 초, 목표 RMS, 만들기]
  const MAKE = {
    tap: [0.24, 0.085, (o, r) => { pluck(o, r, 0, 440, 0.23, 1, 0.35); modes(o, r, 0, 760, 0.16, WOOD); }],
    tap2: [0.22, 0.075, (o, r) => { pluck(o, r, 0, 880, 0.21, 1, 0.3); modes(o, r, 0, 900, 0.14, WOOD); }],
    coin: [0.36, 0.06, (o, r) => { modes(o, r, 0, 1760, 0.6, COIN); modes(o, r, 0.066, 2349, 0.75, COIN); modes(o, r, 0.066, 1175, 0.3, [[1, 1, 0.08]]); hall(o, r, 0.22, 0.6); }],
    build: [0.4, 0.105, (o, r) => { modes(o, r, 0, 330, 1, WOOD); swish(o, r, 0, 0.02, 1500, 900, 0.5, 0.9, u => 1 - u, 5); modes(o, r, 0.15, 400, 0.85, WOOD); swish(o, r, 0.15, 0.02, 1700, 900, 0.4, 0.9, u => 1 - u, 6); modes(o, r, 0.15, 1870, 0.09, [[1, 1, 0.06], [1.52, 0.6, 0.04]]); hall(o, r, 0.32, 0.7); }],
    done: [0.95, 0.095, (o, r) => { [50, 57, 62, 69].forEach((m, i) => pluck(o, r, i * 0.075, midi(m), 0.75 - i * 0.05, i === 3 ? 0.9 : 0.75, 0.4)); modes(o, r, 0.225, midi(74), 0.2, BELL); modes(o, r, 0.3, midi(81), 0.12, BELL); hall(o, r, 0.4, 1); }],
    rank: [2.05, 0.15, (o, r) => {
      const hit = (t, d, notes, a, v) => notes.forEach((m, i) => horn(o, r, t, midi(m), d, a * (i === notes.length - 1 ? 1 : 0.7), v));
      hit(0, 0.13, [50, 57, 62], 0.3); hit(0.16, 0.13, [50, 57, 62], 0.32); hit(0.32, 0.3, [50, 57, 66], 0.36); hit(0.66, 0.92, [50, 57, 62, 66, 69], 0.38, true);
      for (const [t, a] of [[0, 0.5], [0.16, 0.35], [0.32, 0.6], [0.66, 0.9]]) modes(o, r, t, 98, a, DRUM);
      modes(o, r, 0.66, midi(74), 0.22, BELL); modes(o, r, 0.82, midi(81), 0.16, BELL); modes(o, r, 0.98, midi(78), 0.13, BELL); modes(o, r, 1.14, midi(86), 0.1, BELL);
      hall(o, r, 0.5, 1.25);
    }],
    good: [0.6, 0.09, (o, r) => { pluck(o, r, 0, midi(69), 0.42, 0.85, 0.35); pluck(o, r, 0.085, midi(74), 0.46, 1, 0.3); modes(o, r, 0.085, midi(86), 0.1, BELL); hall(o, r, 0.32, 0.9); }],
    bad: [0.62, 0.09, (o, r) => { pluck(o, r, 0, midi(65), 0.4, 0.9, 0.5); pluck(o, r, 0.13, midi(62), 0.46, 0.9, 0.5); pluck(o, r, 0.13, midi(58), 0.46, 0.8, 0.5); modes(o, r, 0.13, 120, 0.3, DRUM); modes(o, r, 0.13, 420, 0.22, WOOD); hall(o, r, 0.28, 0.9); }],
    open: [0.5, 0.075, (o, r) => { swish(o, r, 0, 0.2, 900, 2600, 0.32, 0.75, u => bump(u) * (0.65 + 0.35 * Math.sin(u * 46)), 11); pluck(o, r, 0.09, midi(50), 0.38, 0.75, 0.6); pluck(o, r, 0.12, midi(57), 0.36, 0.6, 0.55); hall(o, r, 0.25, 0.8); }],
    step: [0.19, 0.06, (o, r) => { modes(o, r, 0, 150, 0.55, [[1, 1, 0.02], [2.3, 0.5, 0.014]], 0.004); swish(o, r, 0.004, 0.12, 1500, 800, 0.75, 0.8, u => Math.pow(1 - u, 1.6) * (0.55 + 0.45 * Math.abs(Math.sin(u * 23))), 21); }],
    find: [1.0, 0.085, (o, r) => { [74, 76, 81, 86].forEach((m, i) => { pluck(o, r, i * 0.062, midi(m), 0.5, 0.7, 0.25); modes(o, r, i * 0.062, midi(m), 0.13 + i * 0.03, BELL); }); modes(o, r, 0.33, midi(93), 0.05, BELL); hall(o, r, 0.5, 1.1); }],
    card: [0.19, 0.06, (o, r) => { swish(o, r, 0, 0.11, 1100, 2500, 0.5, 0.75, bump, 31); modes(o, r, 0.085, 620, 0.28, WOOD); hall(o, r, 0.12, 0.5); }],
  };
  const GAP = { tap: 0.03, coin: 0.05, step: 0.07, card: 0.04 };        // 같은 소리가 겹쳐 뭉개지지 않을 최소 간격
  const WOBBLE = { tap: 0.004, coin: 0.035, build: 0.04, step: 0.09, card: 0.06, open: 0.02 };
  const TAP_STEPS = [0, 2, 5, 7, 10, 12, 14, 17, 19, 22];               // 콤보에 따라 오르는 음 (반음)
  const DUCK = { rank: 1.7, done: 0.7, find: 0.8 };                     // 이 소리가 나는 동안 음악을 낮춘다

  // ----- 소리 길 (효과음, 음악 → 부드러운 천장 → 스피커) -----
  function makeGraph(ctx) {
    const g = { ctx, buf: {}, voices: 0, lastAt: {}, flip: 0 };
    const gain = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const N = 2049, curve = new Float32Array(N); // 들어온 값 ±2까지, 나가는 값은 0.7을 넘지 않는다 (-3dB)
    for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.45 ? a : 0.45 + 0.25 * Math.tanh((a - 0.45) / 0.25)); }
    const shaper = ctx.createWaveShaper();
    shaper.curve = curve;
    g.master = gain(0.5);
    g.master.connect(shaper); shaper.connect(ctx.destination);
    g.sfx = gain(1); g.sfx.connect(g.master);
    // 음악: 높은 소리를 깎고, 느린 메아리를 좌우로
    g.fade = gain(0); g.duck = gain(1); g.fade.connect(g.duck); g.duck.connect(g.master);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.3; lp.connect(g.fade);
    g.tone = lp;
    const side = p => { if (!ctx.createStereoPanner) return lp; const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(lp); return n; };
    g.lute = gain(0.9); g.lute.connect(side(-0.12));
    g.pad = gain(0.5); g.pad.connect(side(0.15));
    g.send = gain(0.3);
    const d1 = ctx.createDelay(1), d2 = ctx.createDelay(1), back = gain(0.42), soft = ctx.createBiquadFilter();
    d1.delayTime.value = 0.29; d2.delayTime.value = 0.41; soft.type = 'lowpass'; soft.frequency.value = 1700;
    g.send.connect(soft); soft.connect(d1); d1.connect(d2); d2.connect(back); back.connect(soft);
    d1.connect(side(-0.6)); d2.connect(side(0.6));
    g.lute.connect(g.send);
    return g;
  }
  function sample(g, name) {
    if (g.buf[name]) return g.buf[name];
    const m = MAKE[name], sr = Math.min(48000, g.ctx.sampleRate), o = new Float32Array(Math.ceil(m[0] * sr));
    m[2](o, sr);
    level(o, sr, m[1], 0.5);
    const b = g.ctx.createBuffer(1, o.length, sr);
    b.getChannelData(0).set(o);
    return (g.buf[name] = b);
  }
  function fire(g, buf, dest, t, rate, vol) {
    const s = g.ctx.createBufferSource(), v = g.ctx.createGain();
    s.buffer = buf; s.playbackRate.value = rate; v.gain.value = vol;
    s.connect(v); v.connect(dest);
    const n = dest === g.sfx ? 1 : 0; // 효과음 수만 센다
    g.voices += n;
    s.onended = () => { g.voices -= n; try { s.disconnect(); v.disconnect(); } catch (e) { /* 이미 정리됨 */ } };
    s.start(t);
    return { s, v };
  }
  function playOn(g, name, o, t) {
    if (!MAKE[name]) return false;
    o = o || {};
    if (g.lastAt[name] != null && t - g.lastAt[name] < (GAP[name] || 0.06)) return false;
    if (g.voices >= 14) return false;
    g.lastAt[name] = t;
    let rate = o.rate || 1, key = name;
    if (name === 'tap') {
      let n = Math.max(0, Math.round(+o.step || 0));
      const L = TAP_STEPS.length;
      if (n >= L) n = L - 1 - (n - L + 1) % 2; // 꼭대기에서는 두 음을 오간다
      let semi = TAP_STEPS[n];
      if (semi >= 10) { key = 'tap2'; semi -= 12; }
      rate *= Math.pow(2, semi / 12);
    } else if (name === 'step') { g.flip ^= 1; rate *= g.flip ? 1.06 : 0.94; }
    const w = o.exact ? 0 : WOBBLE[name] || 0;
    rate *= 1 + (Math.random() * 2 - 1) * w;
    fire(g, sample(g, key), g.sfx, t, rate, o.vol == null ? 1 : Math.max(0, Math.min(1.5, +o.vol)));
    if (DUCK[name]) {
      const d = g.duck.gain;
      d.cancelScheduledValues(t);
      d.setTargetAtTime(0.35, t, 0.05);
      d.setTargetAtTime(1, t + DUCK[name], 0.5);
    }
    return true;
  }

  // ----- 배경 음악 -----
  const MSR = 22050; // 음악은 어두운 음색이라 낮은 표본율로 충분
  function luteBuf(g, m) {
    const k = 'L' + m;
    if (g.buf[k]) return g.buf[k];
    const dur = m < 50 ? 2.6 : m < 62 ? 2.3 : 1.8, o = new Float32Array(Math.ceil(dur * MSR));
    pluck(o, MSR, 0, midi(m), dur, 1, 0.62);
    modes(o, MSR, 0, 196, 0.05, [[1, 1, 0.09], [2.05, 0.5, 0.05]]); // 울림통
    level(o, MSR, 0.16, 0.6);
    const b = g.ctx.createBuffer(1, o.length, MSR);
    b.getChannelData(0).set(o);
    return (g.buf[k] = b);
  }
  function padBuf(g) { // 작은 손풍금 같은 소리. 3초가 이음매 없이 돈다
    if (g.buf.pad) return g.buf.pad;
    const S = 3, n = S * MSR, o = new Float32Array(n), nz = noiseGen(77);
    for (const cyc of [440, 441, 439]) for (let h = 1; h <= 7; h++) {
      const w = TAU * cyc * h / n, c = 2 * Math.cos(w), ph = nz() * Math.PI, a = Math.pow(h, -1.7) * (h % 2 ? 1 : 0.6);
      let y1 = Math.sin(ph), y2 = Math.sin(ph - w);
      for (let i = 0; i < n; i++) { o[i] += y1 * a; const y = c * y1 - y2; y2 = y1; y1 = y; }
    }
    let e = 0; for (let i = 0; i < n; i++) e += o[i] * o[i];
    const k = 0.14 / Math.sqrt(e / n);
    const b = g.ctx.createBuffer(1, n, MSR), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = o[i] * k;
    b.base = 440 / S; // 146.67Hz = 거의 D3
    return (g.buf.pad = b);
  }
  // 낮: 레 믹솔리디아(볕 드는 들판), 밤: 레 도리아(화롯가)
  const MOODS = {
    day: {
      scale: [0, 2, 4, 5, 7, 9, 10], beat: 0.36, tone: 3400, pad: 0.5, rest: 0.1, reg: [69, 83], strum: 0.75,
      prog: [[0, 6, 3, 0], [0, 4, 3, 0], [0, 3, 6, 0], [0, 1, 3, 0], [3, 0, 6, 0], [0, 6, 4, 0]],
      rhythm: [[2, 1, 2, 1], [3, 3], [2, 1, 3], [1, 1, 1, 3], [3, 2, 1], [4, 2], [2, 2, 2]],
    },
    night: {
      scale: [0, 2, 3, 5, 7, 9, 10], beat: 0.46, tone: 2100, pad: 0.72, rest: 0.26, reg: [62, 77], strum: 0.4,
      prog: [[0, 6, 0, 4], [0, 2, 6, 0], [0, 3, 0, 6], [0, 6, 2, 0], [0, 4, 6, 0]],
      rhythm: [[6], [3, 3], [4, 2], [2, 4], [3, 2, 1], [2, 1, 3]],
    },
  };
  const ROOT = 62; // 레
  function composer(g, mood) {
    const R = Math.random, pick = a => a[Math.floor(R() * a.length)];
    let M = MOODS[mood] || MOODS.day, want = mood, bar = 0, sec = null, prevProg = null, tune = null;
    const note = deg => ROOT + M.scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
    const degNear = (m, set) => { let best = 0, bd = 99; for (let d = -9; d < 17; d++) { if (set && !set.includes(((d % 7) + 7) % 7)) continue; const x = Math.abs(note(d) - m); if (x < bd) { bd = x; best = d; } } return best; };

    function lute(t, m, vel, dur) {
      let base = 40 + Math.round((m - 40) / 5) * 5; // 다섯 반음마다 한 벌만 만들어 두고 속도로 음을 맞춘다
      base = Math.max(40, Math.min(85, base));
      const v = fire(g, luteBuf(g, base), g.lute, t, Math.pow(2, (m - base) / 12), vel * (m > 74 ? 0.8 : 1));
      if (dur) { v.v.gain.setValueAtTime(vel * (m > 74 ? 0.8 : 1), t + dur); v.v.gain.setTargetAtTime(0, t + dur, 0.12); v.s.stop(t + dur + 0.8); }
    }
    function pad(t, m, vel, dur) {
      const b = padBuf(g), s = g.ctx.createBufferSource(), v = g.ctx.createGain();
      s.buffer = b; s.loop = true; s.playbackRate.value = midi(m) / b.base;
      const a = Math.min(1.5, dur * 0.4), r = 1.8;
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vel, t + a); v.gain.setValueAtTime(vel, t + dur); v.gain.linearRampToValueAtTime(0, t + dur + r);
      s.connect(v); v.connect(g.pad);
      s.onended = () => { try { s.disconnect(); v.disconnect(); } catch (e) { /* 이미 정리됨 */ } };
      s.start(t, R() * 2.5); s.stop(t + dur + r + 0.05);
    }
    // 두 마디 가락: [박 위치, 길이, 음계 걸음]
    function motif() {
      const out = [];
      for (let b = 0; b < 2; b++) {
        let at = b * 6;
        for (const d of pick(M.rhythm)) { out.push([at, d, pick([-1, 1, 1, -1, -2, 2, 0, 1, -1])]); at += d; }
      }
      return out;
    }
    // 한 단락: 8마디 (가 가' 나 맺음). 두 번 부르고 쉬었다가 새 가락
    function newSection() {
      M = MOODS[want] || MOODS.day;
      let prog; do { prog = pick(M.prog); } while (prog === prevProg);
      prevProg = prog;
      const kind = !sec ? 'intro' : sec.kind === 'rest' || sec.kind === 'intro' ? 'song' : sec.times < 1 ? 'again' : 'rest';
      if (kind === 'song' || !tune) tune = { a: motif(), b: motif(), start: M.reg[0] + R() * (M.reg[1] - M.reg[0]) * 0.6, prog, arp: pick([[0, 2, 4], [0, 3], [0, 2, 3, 5], [0, 4]]) };
      sec = { kind, bars: kind === 'intro' ? 2 : kind === 'rest' ? 4 : 8, prog: kind === 'again' ? tune.prog : prog, times: kind === 'again' ? 1 : 0, sing: kind === 'song' || kind === 'again', high: kind === 'again' && R() < 0.4 };
      bar = 0;
      try { g.tone.frequency.setTargetAtTime(M.tone, g.ctx.currentTime, 1.5); } catch (e) { /* 생략 */ }
    }
    let deg = null, sung = null, same = 0;
    return {
      set(m) { want = m; },
      next(t) { // 한 마디를 예약하고 그 길이(초)를 돌려준다
        if (!sec || bar >= sec.bars || (MOODS[want] !== M && bar % 4 === 0)) newSection();
        const B = M.beat, len = B * 6, hum = () => (R() - 0.5) * 0.022;
        const ci = Math.floor(bar / 2) % 4, c = sec.prog[ci], tones = [c % 7, (c + 2) % 7, (c + 4) % 7];
        const low = note(c) - 24 + (note(c) - 24 < 38 ? 12 : 0);
        if (bar % 2 === 0) { // 화음은 두 마디에 한 번 천천히 바뀐다
          pad(t, low, 0.55 * M.pad, len * 2 - 0.4);
          pad(t, note(c + 4) - (note(c + 4) > 69 ? 12 : 0), 0.42 * M.pad, len * 2 - 0.4);
          if (R() < 0.7) pad(t, note(c + (R() < 0.75 ? 2 : 1)), 0.2 * M.pad, len * 2 - 0.4);
        }
        // 받쳐 주는 줄
        const quiet = sec.kind === 'rest' ? 0.75 : 1;
        if (R() < (sec.sing ? 0.95 : 0.8)) lute(t + 0.004, low, 0.42 * quiet);
        if (R() < M.strum || !sec.sing) for (const p of tune.arp.slice(1)) if (R() < 0.85) lute(t + p * B + hum(), note(c + pick([2, 4, 4, 7])) - 12, (0.17 + R() * 0.08) * quiet);
        // 가락
        if (sec.sing) {
          const half = bar % 2, part = ci === 2 ? tune.b : tune.a;
          if (deg === null || (bar === 0)) deg = degNear(tune.start + (sec.high ? 5 : 0), tones);
          if (ci === 3 && half === 1) {
            deg = degNear(note(deg), [0]);
            lute(t + hum(), note(deg), 0.6);
            if (R() < 0.35) lute(t + 3 * B + hum(), note(deg + pick([4, 2, -3])), 0.28);
          } else for (const [at, d, st] of part) {
            if ((at >= 6 ? 1 : 0) !== half) continue;
            const b = at % 6;
            deg += st;
            if (note(deg) > M.reg[1]) deg -= 2; else if (note(deg) < M.reg[0]) deg += 2;
            if (b === 0 || (b === 3 && R() < 0.6)) deg = degNear(note(deg), tones);
            if (b !== 0 && R() < M.rest) continue;
            same = deg === sung ? same + 1 : 0;
            if (same >= (d >= 3 ? 1 : 2)) { // 같은 음에 머물러 있으면 옆으로 비켜 간다
              const up = st > 0 || (st === 0 && R() < 0.5) ? 1 : -1;
              deg = b === 0 ? degNear(note(deg) + up * 4, tones) : deg + up;
              if (note(deg) > M.reg[1] || note(deg) < M.reg[0]) deg -= up * 2;
              same = 0;
            }
            sung = deg;
            const vel = (b === 0 ? 0.62 : b === 3 ? 0.52 : 0.42) + R() * 0.08, tt = t + b * B + hum();
            if (d >= 3 && sec.kind === 'again' && R() < 0.3) { // 두 번째는 꾸밈음
              lute(tt, note(deg + 1), vel * 0.7, 0.12); lute(tt + 0.13, note(deg), vel);
            } else lute(tt, note(deg), vel);
          }
        } else if (want === 'night' && bar === 1 && R() < 0.5) modesBell(t + B * 2);
        bar++;
        return len;
      },
    };
    function modesBell(t) { // 멀리서 들리는 예배당 종
      if (!g.buf.far) {
        const o = new Float32Array(Math.ceil(3.2 * MSR));
        modes(o, MSR, 0, midi(62), 1, BELL.map(([r, a, d]) => [r, a, d * 2.6]), 0.012);
        level(o, MSR, 0.1, 0.4);
        g.buf.far = g.ctx.createBuffer(1, o.length, MSR);
        g.buf.far.getChannelData(0).set(o);
      }
      fire(g, g.buf.far, g.lute, t, 1, 0.3);
    }
  }
  const MUSIC_VOL = 0.55;

  // ----- 상태 -----
  const set = { sound: true, music: true };
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (typeof s.sound === 'boolean') set.sound = s.sound; if (typeof s.music === 'boolean') set.music = s.music; } catch (e) { /* 기본값 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* 저장 못 해도 이번 판은 유지 */ } };

  let G = null, dead = false, held = false, hidden = false, moodNow = 'day';
  let comp = null, nextAt = 0, timer = 0, idle = 0, startOk = 0, dozing = false;
  try { hidden = document.hidden; } catch (e) { /* 생략 */ }
  const nowMs = () => performance.now();

  function resumeCtx() {
    dozing = false;
    if (!G || G.ctx.state === 'running' || G.ctx.state === 'closed') return;
    const p = G.ctx.resume();
    if (p && p.catch) p.catch(() => {});
  }
  function suspendCtx() {
    if (!G || G.ctx.state !== 'running') return;
    const p = G.ctx.suspend();
    if (p && p.catch) p.catch(() => {});
  }
  // 사용자가 무언가를 누른 뒤에만 켠다
  const wake = safe(() => {
    if (dead || held || hidden || (!set.sound && !set.music)) return;
    if (G) { if (G.ctx.state !== 'running' && !dozing) { startOk = nowMs() + 1500; resumeCtx(); startMusic(); } return; }
    const ua = navigator.userActivation;
    if (ua && !ua.isActive && !ua.hasBeenActive) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { dead = true; return; }
    try { G = makeGraph(new AC({ latencyHint: 'interactive' })); } catch (e) { dead = true; G = null; return; }
    startOk = nowMs() + 1500;
    resumeCtx();
    // 자주 쓰는 소리부터 조금씩 미리 만들어 둔다
    const list = ['tap', 'coin', 'card', 'step', 'good', 'build', 'open', 'tap2', 'bad', 'done', 'find', 'rank'];
    const warm = safe(() => { const k = list.shift(); if (!k || !G) return; if (set.sound) sample(G, k); setTimeout(warm, 60); });
    setTimeout(warm, 30);
    setTimeout(startMusic, 700);
    touchIdle();
  });
  // 음악이 꺼져 있고 한동안 조용하면 오디오 장치를 쉬게 한다
  function touchIdle() {
    clearTimeout(idle);
    if (!G || set.music) return;
    idle = setTimeout(safe(() => { if (!set.music && G && G.ctx.state === 'running') { dozing = true; suspendCtx(); } }), 12000);
  }

  const loop = safe(() => {
    clearTimeout(timer); timer = 0;
    if (!G || !comp || !set.music || held || hidden) return;
    const t = G.ctx.currentTime;
    if (G.ctx.state === 'running') {
      if (nextAt < t + 0.08) nextAt = t + 0.12;
      try { nextAt += comp.next(nextAt); } catch (e) { comp = null; return; }
    }
    timer = setTimeout(loop, Math.max(250, (nextAt - G.ctx.currentTime - 0.7) * 1000)); // 한 마디에 한 번만 깨어난다
  });
  const startMusic = safe(() => {
    if (!G || !set.music || held || hidden || timer) return;
    if (!comp) { comp = composer(G, moodNow); nextAt = 0; }
    const v = G.fade.gain, t = G.ctx.currentTime;
    v.cancelScheduledValues(t); v.setTargetAtTime(MUSIC_VOL, t, 0.6);
    loop();
  });
  function stopMusic(quick) {
    clearTimeout(timer); timer = 0;
    if (!G) return;
    const v = G.fade.gain, t = G.ctx.currentTime;
    v.cancelScheduledValues(t); v.setTargetAtTime(0, t, quick ? 0.03 : 0.18);
  }

  function play(name, o) {
    if (!set.sound || dead || held || hidden || !MAKE[name]) return;
    if (!G) { wake(); if (!G) return; }
    const st = G.ctx.state;
    if (st === 'closed') { G = null; comp = null; timer = 0; return; }
    if (st !== 'running') {
      const ok = dozing || nowMs() < startOk; // 막힌 동안의 소리가 나중에 한꺼번에 터지지 않게
      resumeCtx();
      if (!ok) return;
    }
    playOn(G, name, o, G.ctx.currentTime + 0.004);
    touchIdle();
  }
  function halt(quick) {
    stopMusic(true);
    if (!G) return;
    if (quick) { suspendCtx(); return; }
    const m = G.master.gain, t = G.ctx.currentTime;
    m.cancelScheduledValues(t); m.setTargetAtTime(0, t, 0.02);
    setTimeout(safe(() => { if (held || hidden) suspendCtx(); }), 120);
  }
  function revive() {
    if (held || hidden || !G) return;
    const m = G.master.gain, t = G.ctx.currentTime;
    m.cancelScheduledValues(t); m.setTargetAtTime(0.5, t, 0.03);
    if (set.music || set.sound) resumeCtx();
    startMusic();
    touchIdle();
  }

  try {
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', safe(() => { hidden = document.hidden; if (hidden) halt(true); else revive(); }));
    window.addEventListener('pagehide', safe(() => { hidden = true; halt(true); }));
    window.addEventListener('pageshow', safe(() => { hidden = document.hidden; if (!hidden) revive(); }));
  } catch (e) { dead = true; }

  window.Sfx = {
    play: safe(play),
    sound: safe(b => { if (b === undefined) return set.sound; set.sound = !!b; save(); if (set.sound) wake(); touchIdle(); return set.sound; }),
    music: safe(b => { if (b === undefined) return set.music; set.music = !!b; save(); if (set.music) { wake(); if (G) { resumeCtx(); startMusic(); } } else stopMusic(); touchIdle(); return set.music; }),
    mood: safe(m => { m = m === 'night' ? 'night' : 'day'; if (m === moodNow) return; moodNow = m; if (comp) comp.set(m); }),
    settings: () => ({ sound: set.sound, music: set.music }),
    pause: safe(() => { held = true; halt(false); }),
    resume: safe(() => { held = false; revive(); }),
    names: Object.keys(MAKE).filter(k => k !== 'tap2'),
    // 점검용: 스피커 없이 같은 길로 렌더한다
    _offline(name, o, sec, rate) { const c = new OfflineAudioContext(2, Math.ceil(sec * (rate || 48000)), rate || 48000), g = makeGraph(c); for (const e of [].concat(o || {})) playOn(g, name, e, e.at || 0); return c.startRendering(); },
    _offlineMusic(mood, sec, rate) { const c = new OfflineAudioContext(2, Math.ceil(sec * (rate || 48000)), rate || 48000), g = makeGraph(c), m = composer(g, mood); g.fade.gain.value = MUSIC_VOL; let t = 0.1; while (t < sec) t += m.next(t); return c.startRendering(); },
    _state: () => ({ made: !!G, dead, held, hidden, ctx: G ? G.ctx.state : null, time: G ? G.ctx.currentTime : 0, voices: G ? G.voices : 0, looping: !!timer, mood: moodNow }),
  };
})();
