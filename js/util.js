(globalThis.PV = globalThis.PV || {}).util = '186a45b8';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 공용 유틸 — 숫자 표기, 난수, 이벤트 */
(function (G) {
  'use strict';
  const U = (G.U = {});

  const UNITS = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정', '재', '극', '항하사', '아승기', '나유타', '불가사의', '무량대수'];

  function comma(n) {
    return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  U.comma = comma;

  /** 한국식 단위 표기: 12,345 → 1.23만, 1.5e9 → 15억 */
  U.fmt = function (n) {
    if (!isFinite(n)) return '∞';
    if (n < 0) return '-' + U.fmt(-n);
    if (n < 10000) return comma(Math.round(n));
    let idx = Math.floor(Math.log10(n) / 4);
    let v = n / Math.pow(10, idx * 4);
    if (v >= 9999.5) { v /= 10000; idx++; }
    if (idx >= UNITS.length) return n.toExponential(2).replace('+', '');
    let s;
    if (v < 10) s = v.toFixed(2);
    else if (v < 100) s = v.toFixed(2);
    else if (v < 1000) s = v.toFixed(1);
    else s = comma(Math.round(v));
    if (s.indexOf('.') >= 0) s = s.replace(/\.?0+$/, '');
    return s + UNITS[idx];
  };

  /** 소수 첫째 자리까지 (작은 값용) */
  U.fmt1 = function (n) {
    if (n >= 1000) return U.fmt(n);
    const s = (Math.round(n * 10) / 10).toFixed(1);
    return s.replace(/\.0$/, '');
  };

  /** 배율(0.25 → 25%) — 큰 값은 단위 표기 */
  U.pct = function (x) {
    const p = x * 100;
    if (p >= 10000) return U.fmt(p) + '%';
    if (p >= 100) return comma(Math.round(p)) + '%';
    const s = (Math.round(p * 10) / 10).toFixed(1).replace(/\.0$/, '');
    return s + '%';
  };

  /** 걸린 시간: 큰 단위 둘까지, 0인 작은 단위는 뺀다 (12시간, 2일 13시간, 5분) */
  U.time = function (sec) {
    sec = Math.max(0, Math.floor(sec));
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (d > 0) return d + '일' + (h ? ' ' + h + '시간' : '');
    if (h > 0) return h + '시간' + (m ? ' ' + m + '분' : '');
    if (m > 0) return m + '분' + (s ? ' ' + s + '초' : '');
    return s + '초';
  };
  U.clock = function (sec) {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  };

  /** 받침에 맞는 조사: U.josa('깡통', '이/가') → '깡통이' */
  U.josa = function (word, pair) {
    const p = pair.split('/'), w = String(word);
    const c = w.charCodeAt(w.length - 1);
    // 숫자로 끝나면 읽는 소리의 받침을 따른다 (0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔은 받침이 있고 1, 7, 8은 ㄹ)
    if (c >= 48 && c <= 57) { const d = c - 48, jo = '1101001110'[d] === '1'; if (p[0] === '으로') return w + (jo && d !== 1 && d !== 7 && d !== 8 ? '으로' : '로'); return w + (jo ? p[0] : p[1]); }
    if (c < 0xac00 || c > 0xd7a3) return w + p[1];
    const jong = (c - 0xac00) % 28;
    if (p[0] === '으로') return w + (jong === 0 || jong === 8 ? '로' : '으로');
    return w + (jong ? p[0] : p[1]);
  };

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.irand = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.easeOut = (t) => 1 - (1 - t) * (1 - t);
  U.easeOutBack = (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  /** 오늘 날짜 글자. t(밀리초 시각)를 주면 그날의 날짜 */
  U.today = function (t) {
    const d = t ? new Date(t) : new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  };

  /** 가중치 추첨: weights 배열 → 인덱스 */
  U.weighted = function (weights) {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) sum += weights[i];
    let r = Math.random() * sum;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r < 0) return i;
    }
    return weights.length - 1;
  };

  /** 시드 난수 (배경 생성용) */
  U.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---- 간단한 이벤트 버스
  const handlers = {};
  G.on = function (ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); };
  G.emit = function (ev, a, b, c) {
    const hs = handlers[ev];
    if (!hs) return;
    for (let i = 0; i < hs.length; i++) hs[i](a, b, c);
  };
})(globalThis.G = globalThis.G || {});
