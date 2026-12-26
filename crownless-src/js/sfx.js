'use strict';
// =====================================================
//  왕관 없는 땅 - 소리(Sfx)와 효과(Juice)
//  소리 파일 없이 표본을 직접 계산해 튼다. 실패해도 게임은 멈추지 않는다.
//  생김새는 css/juice.css. 화면이 없는 곳(시험용 node)에서도 불러올 수 있다.
// =====================================================

// ---------- 소리 ----------
var Sfx = (function () {
  const KEY_SOUND = 'crownless-sound', KEY_MUSIC = 'crownless-music';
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

  const SWORD = [[1, 0.8, 0.16], [1.53, 0.7, 0.12], [2.31, 0.6, 0.1], [2.97, 0.45, 0.08], [3.83, 0.35, 0.05], [4.9, 0.2, 0.035]];
  const drum = (o, r, t, a, f) => { modes(o, r, t, f || 104, a, DRUM); swish(o, r, t, 0.03, 900, 400, 0.5 * a, 0.8, u => 1 - u, 41); };
  const steps = (o, r, t, a) => swish(o, r, t, 0.09, 1500, 700, 0.5 * a, 0.8, u => Math.pow(1 - u, 1.6) * (0.5 + 0.5 * Math.abs(Math.sin(u * 23))), 21);
  const chord = (o, r, t, d, notes, a, v) => notes.forEach((m, i) => horn(o, r, t, midi(m), d, a * (i === notes.length - 1 ? 1 : 0.7), v));

  // 이름: [길이 초, 목표 RMS, 만들기]
  const MAKE = {
    tap: [0.22, 0.07, (o, r) => { pluck(o, r, 0, midi(69), 0.21, 1, 0.4); modes(o, r, 0, 720, 0.16, WOOD); }],
    build: [0.55, 0.1, (o, r) => {
      for (const [t, f, a] of [[0, 320, 0.8], [0.14, 330, 0.7], [0.29, 390, 1]]) { modes(o, r, t, f, a, WOOD); swish(o, r, t, 0.02, 1600, 900, 0.45 * a, 0.9, u => 1 - u, 5); }
      modes(o, r, 0.29, 1760, 0.12, [[1, 1, 0.07], [1.52, 0.6, 0.05]]); hall(o, r, 0.32, 0.8);
    }],
    train: [0.75, 0.085, (o, r) => { // 칼집에서 칼을 뽑고 북을 한 번
      swish(o, r, 0, 0.26, 1500, 5200, 0.42, 0.35, u => Math.pow(u, 0.7) * (1 - u * u), 13);
      modes(o, r, 0.2, 1480, 0.16, SWORD, 0.004); drum(o, r, 0.24, 0.55); steps(o, r, 0.36, 0.5); hall(o, r, 0.35, 0.9);
    }],
    march: [1.25, 0.11, (o, r) => {
      for (const [t, a] of [[0, 1], [0.22, 0.6], [0.44, 0.9], [0.55, 0.45], [0.66, 0.65], [0.88, 1]]) drum(o, r, t, a);
      for (const t of [0.02, 0.24, 0.46, 0.68, 0.9]) steps(o, r, t, 0.6);
      hall(o, r, 0.3, 1);
    }],
    horn: [1.7, 0.12, (o, r) => { horn(o, r, 0, midi(50), 0.34, 0.6); chord(o, r, 0.36, 0.95, [50, 57], 0.6, true); hall(o, r, 0.5, 1.3); }],
    clash: [0.8, 0.1, (o, r) => {
      for (const [t, f, a] of [[0, 1180, 0.9], [0.15, 1410, 0.65], [0.31, 1050, 1]]) { modes(o, r, t, f, 0.5 * a, SWORD, 0.001); swish(o, r, t, 0.05, 4200, 2500, 0.8 * a, 0.6, u => (1 - u) * (1 - u), 17 + f); }
      drum(o, r, 0.31, 0.6); hall(o, r, 0.35, 0.9);
    }],
    win: [1.9, 0.14, (o, r) => {
      chord(o, r, 0, 0.13, [50, 57, 62], 0.3); chord(o, r, 0.16, 0.13, [50, 57, 62], 0.32); chord(o, r, 0.32, 0.26, [52, 57, 64], 0.36); chord(o, r, 0.6, 0.85, [50, 57, 62, 66], 0.4, true);
      for (const [t, a] of [[0, 0.5], [0.16, 0.35], [0.32, 0.6], [0.6, 1]]) drum(o, r, t, a);
      modes(o, r, 0.6, midi(74), 0.2, BELL); hall(o, r, 0.5, 1.2);
    }],
    lose: [2.1, 0.105, (o, r) => {
      [[0, 62], [0.24, 60], [0.48, 58], [0.76, 57]].forEach(([t, m]) => pluck(o, r, t, midi(m), 0.9, 0.8, 0.55));
      pluck(o, r, 0.76, midi(45), 1.2, 0.9, 0.6); pluck(o, r, 0.79, midi(52), 1.1, 0.6, 0.6);
      drum(o, r, 0, 0.35, 92); drum(o, r, 0.76, 0.6, 92); modes(o, r, 0.76, midi(57), 0.12, BELL.map(([m, a, d]) => [m, a, d * 1.8])); hall(o, r, 0.45, 1.25);
    }],
    coin: [0.4, 0.055, (o, r) => { modes(o, r, 0, 1661, 0.6, COIN); modes(o, r, 0.06, 2217, 0.75, COIN); modes(o, r, 0.13, 1865, 0.45, COIN); hall(o, r, 0.22, 0.6); }],
    card: [0.2, 0.06, (o, r) => { swish(o, r, 0, 0.11, 1100, 2500, 0.5, 0.75, bump, 31); modes(o, r, 0.085, 620, 0.28, WOOD); hall(o, r, 0.12, 0.5); }],
    good: [0.75, 0.085, (o, r) => { [62, 69, 74].forEach((m, i) => pluck(o, r, i * 0.08, midi(m), 0.55, 0.7 + i * 0.12, 0.38)); modes(o, r, 0.16, midi(86), 0.09, BELL); hall(o, r, 0.35, 1); }],
    bad: [0.7, 0.085, (o, r) => { pluck(o, r, 0, midi(65), 0.42, 0.9, 0.5); pluck(o, r, 0.13, midi(63), 0.5, 0.9, 0.5); pluck(o, r, 0.13, midi(57), 0.5, 0.8, 0.5); modes(o, r, 0.13, 120, 0.3, DRUM); hall(o, r, 0.28, 0.9); }],
    crown: [3.6, 0.14, (o, r) => { // 대관식: 나팔, 북, 종, 류트 훑기
      chord(o, r, 0, 0.2, [50, 57, 62], 0.3); chord(o, r, 0.24, 0.2, [52, 57, 64], 0.32); chord(o, r, 0.48, 0.42, [50, 59, 66], 0.35); chord(o, r, 0.96, 0.4, [55, 59, 67], 0.36); chord(o, r, 1.42, 1.4, [50, 57, 62, 66, 69], 0.4, true);
      for (const [t, a] of [[0, 0.6], [0.24, 0.4], [0.48, 0.7], [0.96, 0.7], [1.19, 0.4], [1.42, 1]]) drum(o, r, t, a);
      [50, 57, 62, 66, 69, 74].forEach((m, i) => pluck(o, r, 1.42 + i * 0.045, midi(m), 1.5, 0.45, 0.35));
      [74, 81, 78, 86, 81, 90].forEach((m, i) => modes(o, r, 1.42 + i * 0.2, midi(m), 0.2 - i * 0.02, BELL.map(([k, a, d]) => [k, a, d * 1.5])));
      hall(o, r, 0.55, 1.35);
    }],
    page: [0.36, 0.06, (o, r) => { swish(o, r, 0, 0.24, 900, 2700, 0.4, 0.75, u => bump(u) * (0.6 + 0.4 * Math.sin(u * 46)), 11); swish(o, r, 0.17, 0.07, 1600, 900, 0.3, 0.8, u => 1 - u, 12); hall(o, r, 0.2, 0.7); }],
    tick: [0.8, 0.09, (o, r) => { drum(o, r, 0, 0.8); modes(o, r, 0, midi(62), 0.3, BELL); hall(o, r, 0.35, 1.1); }], // 대관식 초읽기
  };
  // 같은 소리가 겹쳐 뭉개지지 않을 최소 간격(초)
  const GAP = { tap: 0.05, coin: 0.09, card: 0.05, build: 0.12, train: 0.18, page: 0.2, clash: 0.3, good: 0.25, bad: 0.3, march: 0.9, horn: 2.5, win: 1.2, lose: 1.5, crown: 4, tick: 0.2 };
  const WOBBLE = { tap: 0.012, coin: 0.035, build: 0.04, train: 0.03, card: 0.06, page: 0.05, clash: 0.04 };
  const DUCK = { win: 1.5, lose: 1.6, crown: 3.1, horn: 1.2 };   // 이 소리가 나는 동안 음악을 낮춘다

  // ----- 소리 길: (효과음, 음악) → 부드러운 천장 → 스피커 -----
  const MASTER = 1.1, MUSIC_VOL = 0.34;
  function makeGraph(ctx) {
    const g = { ctx, buf: {}, voices: 0, lastAt: {} };
    const gain = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const N = 2049, curve = new Float32Array(N); // 나가는 값은 0.7을 넘지 않는다
    for (let i = 0; i < N; i++) { const x = i / (N - 1) * 2 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.45 ? a : 0.45 + 0.25 * Math.tanh((a - 0.45) / 0.25)); }
    const sh = ctx.createWaveShaper(); sh.curve = curve;
    g.master = gain(MASTER); g.master.connect(sh); sh.connect(ctx.destination);
    g.sfx = gain(1); g.sfx.connect(g.master);
    g.fade = gain(0); g.duck = gain(1); g.fade.connect(g.duck); g.duck.connect(g.master);
    g.tone = ctx.createBiquadFilter(); g.tone.type = 'lowpass'; g.tone.frequency.value = 2800; g.tone.Q.value = 0.3; g.tone.connect(g.fade);
    g.inst = gain(0.9); g.inst.connect(g.tone);
    const d = ctx.createDelay(1), back = gain(0.36), soft = ctx.createBiquadFilter(), send = gain(0.3); // 돌벽에 울리는 메아리
    d.delayTime.value = 0.33; soft.type = 'lowpass'; soft.frequency.value = 1500;
    g.inst.connect(send); send.connect(soft); soft.connect(d); d.connect(back); back.connect(soft); d.connect(g.tone);
    return g;
  }
  function toBuf(g, o, sr) { const b = g.ctx.createBuffer(1, o.length, sr); b.getChannelData(0).set(o); return b; }
  function sample(g, name) {
    if (g.buf[name]) return g.buf[name];
    const m = MAKE[name], sr = Math.max(22050, Math.min(44100, g.ctx.sampleRate)), o = new Float32Array(Math.ceil(m[0] * sr));
    m[2](o, sr); level(o, sr, m[1], 0.6);
    return (g.buf[name] = toBuf(g, o, sr));
  }
  function fire(g, buf, dest, t, rate, vol) {
    const s = g.ctx.createBufferSource(), v = g.ctx.createGain(), n = dest === g.sfx ? 1 : 0;
    s.buffer = buf; s.playbackRate.value = rate; v.gain.value = vol;
    s.connect(v); v.connect(dest); g.voices += n;
    s.onended = () => { g.voices -= n; try { s.disconnect(); v.disconnect(); } catch (e) { /* 이미 정리됨 */ } };
    s.start(t);
    return { s, v };
  }
  function playOn(g, name, t) {
    if (g.lastAt[name] != null && t - g.lastAt[name] < (GAP[name] || 0.08)) return;
    if (g.voices >= 10 && !DUCK[name]) return;
    g.lastAt[name] = t;
    fire(g, sample(g, name), g.sfx, t, 1 + (Math.random() * 2 - 1) * (WOBBLE[name] || 0), 1);
    if (DUCK[name]) {
      const d = g.duck.gain;
      d.cancelScheduledValues(t); d.setTargetAtTime(0.3, t, 0.05); d.setTargetAtTime(1, t + DUCK[name], 0.5);
    }
  }

  // ----- 배경 음악: 느린 류트 가락, 지속음, 북 -----
  const MSR = 22050;
  const MOODS = {
    // 레 도리아: 고요한 영지
    peace: { scale: [0, 2, 3, 5, 7, 9, 10], beat: 0.33, tone: 2800, drone: 0.34, rest: 0.24, reg: [62, 79],
      prog: [[0, 6, 3, 0], [0, 2, 6, 0], [0, 3, 6, 0], [0, 4, 3, 0]], rhythm: [[3, 1, 4], [2, 2, 4], [4, 4], [3, 3, 2], [6, 2], [2, 2, 2, 2]] },
    // 레 프리지아: 낮은 줄과 진군의 북
    war: { scale: [0, 1, 3, 5, 7, 8, 10], beat: 0.235, tone: 2300, drone: 0.42, rest: 0.18, reg: [57, 74],
      prog: [[0, 0, 1, 0], [0, 5, 1, 0], [0, 6, 5, 0], [0, 3, 1, 0]], rhythm: [[3, 3, 2], [2, 1, 1, 4], [4, 2, 2], [3, 1, 2, 2]],
      drum: [[0.9, 0, 0, 0.45, 0, 0, 0.6, 0], [0.9, 0, 0, 0.45, 0.6, 0, 0.4, 0.35]] },
    // 레 믹솔리디아: 엄숙한 대관식, 멀리서 종
    throne: { scale: [0, 2, 4, 5, 7, 9, 10], beat: 0.29, tone: 3000, drone: 0.46, rest: 0.14, reg: [62, 81], bell: true,
      prog: [[0, 6, 3, 0], [0, 3, 6, 0], [0, 4, 6, 0]], rhythm: [[4, 4], [3, 1, 4], [4, 2, 2], [2, 2, 4]],
      drum: [[0.8, 0, 0, 0, 0.45, 0, 0, 0], [0.8, 0, 0, 0, 0.45, 0, 0.35, 0.25]] },
  };
  function luteBuf(g, m) {
    const k = 'L' + m;
    if (g.buf[k]) return g.buf[k];
    const dur = m < 50 ? 2.8 : m < 62 ? 2.4 : 1.9, o = new Float32Array(Math.ceil(dur * MSR));
    pluck(o, MSR, 0, midi(m), dur, 1, 0.66); modes(o, MSR, 0, 196, 0.05, [[1, 1, 0.09], [2.05, 0.5, 0.05]]);
    level(o, MSR, 0.16, 0.6);
    return (g.buf[k] = toBuf(g, o, MSR));
  }
  function extraBuf(g, k) {
    if (g.buf[k]) return g.buf[k];
    const n = Math.round((k === 'drone' ? 3 : k === 'mbell' ? 3 : 0.6) * MSR), o = new Float32Array(n);
    if (k === 'drone') { // 손풍금 같은 지속음. 3초가 이음매 없이 돈다 (440/3 Hz, 거의 레)
      const nz = noiseGen(77); let e = 0;
      for (const cyc of [440, 441, 439]) for (let h = 1; h <= 7; h++) { const ph = nz() * Math.PI, a = Math.pow(h, -1.6) * (h % 2 ? 1 : 0.6), w = TAU * cyc * h / n; for (let i = 0; i < n; i++) o[i] += Math.sin(w * i + ph) * a; }
      for (let i = 0; i < n; i++) e += o[i] * o[i];
      e = 0.14 / Math.sqrt(e / n); for (let i = 0; i < n; i++) o[i] *= e;
    } else if (k === 'mbell') { modes(o, MSR, 0, midi(62), 1, BELL.map(([r, a, d]) => [r, a, d * 2.4]), 0.01); level(o, MSR, 0.1, 0.4); }
    else { drum(o, MSR, 0, 1, 98); level(o, MSR, 0.16, 0.6); }
    return (g.buf[k] = toBuf(g, o, MSR));
  }
  function composer(g, mood) {
    const R = Math.random, any = a => a[Math.floor(R() * a.length)];
    let want = mood, cur = mood, M = MOODS[mood], bar = 0, sec = -1, bars = 0, prog = null, tune = null, deg = 0;
    const note = d => 62 + M.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const near = (m, set) => { let b = 0, bd = 99; for (let d = -9; d < 17; d++) { if (!set.includes(((d % 7) + 7) % 7)) continue; const x = Math.abs(note(d) - m); if (x < bd) { bd = x; b = d; } } return b; };
    function lute(t, m, vel) {
      const base = Math.max(38, Math.min(83, 38 + Math.round((m - 38) / 5) * 5)); // 다섯 반음마다 한 벌만 만들고 속도로 음을 맞춘다
      fire(g, luteBuf(g, base), g.inst, t, Math.pow(2, (m - base) / 12), vel);
    }
    function drone(t, m, vel, dur) {
      const s = g.ctx.createBufferSource(), v = g.ctx.createGain(), a = v.gain;
      s.buffer = extraBuf(g, 'drone'); s.loop = true; s.playbackRate.value = midi(m) / (440 / 3);
      a.setValueAtTime(0, t); a.linearRampToValueAtTime(vel, t + Math.min(1.3, dur * 0.4)); a.setValueAtTime(vel, t + dur); a.linearRampToValueAtTime(0, t + dur + 1.4);
      s.connect(v); v.connect(g.inst); s.onended = () => { try { s.disconnect(); v.disconnect(); } catch (e) { /* 정리됨 */ } };
      s.start(t, R() * 2.5); s.stop(t + dur + 1.45);
    }
    const motif = () => { const out = []; for (let b = 0; b < 2; b++) { let at = b * 8; for (const d of any(M.rhythm)) { out.push([at, d, any([-1, 1, 1, -1, -2, 2, 0, 1, -1])]); at += d; } } return out; };
    function section() {
      M = MOODS[want]; const moved = cur !== want; cur = want;
      sec = moved || sec < 0 ? 0 : sec % 3 + 1;              // 0 들머리, 1 가락, 2 되풀이, 3 쉼
      bars = [2, 8, 8, 4][sec]; bar = 0;
      if (sec !== 2 || !prog) prog = any(M.prog);
      if (sec === 1 || !tune) tune = { a: motif(), b: motif(), start: M.reg[0] + R() * (M.reg[1] - M.reg[0]) * 0.6 };
      g.tone.frequency.setTargetAtTime(M.tone, g.ctx.currentTime, 1);
    }
    return {
      set(m) { want = m; },
      next(t) { // 한 마디를 예약하고 그 길이(초)를 돌려준다
        if (bar >= bars || (want !== cur && bar % 2 === 0)) section();
        const B = M.beat, len = B * 8, hum = () => (R() - 0.5) * 0.02, sing = sec === 1 || sec === 2;
        const ci = Math.floor(bar / 2) % 4, c = prog[ci], tones = [c % 7, (c + 2) % 7, (c + 4) % 7], low = note(c) - 24 + (note(c) - 24 < 38 ? 12 : 0);
        if (bar % 2 === 0) { drone(t, 38 + 12, M.drone * 0.6, len * 2 - 0.3); drone(t, note(c + 4) - 12 * (note(c + 4) > 67 ? 1 : 0), M.drone * 0.42, len * 2 - 0.3); }
        lute(t, low, 0.42);
        for (const p of sing ? [4] : [2, 4, 6]) if (R() < 0.8) lute(t + p * B + hum(), note(c + any([2, 4, 4, 7])) - 12, 0.18 + R() * 0.07);
        if (M.drum) any(M.drum).forEach((v, i) => { if (v) fire(g, extraBuf(g, 'mdrum'), g.inst, t + i * B + hum() * 0.4, 0.96 + R() * 0.08, v * 0.55); });
        if (M.bell && bar % 4 === 0) fire(g, extraBuf(g, 'mbell'), g.inst, t, 1, 0.4);
        if (sing) {
          const half = bar % 2;
          if (bar === 0) deg = near(tune.start, tones);
          if (ci === 3 && half) { deg = near(note(deg), [0]); lute(t + hum(), note(deg), 0.55); }
          else for (const [at, d, st] of ci === 2 ? tune.b : tune.a) {
            if ((at >= 8 ? 1 : 0) !== half) continue;
            const b = at % 8;
            deg += st; if (note(deg) > M.reg[1]) deg -= 2; else if (note(deg) < M.reg[0]) deg += 2;
            if (b === 0 || (b === 4 && R() < 0.6)) deg = near(note(deg), tones);
            if (b && R() < M.rest) continue;
            const v = (b === 0 ? 0.55 : 0.42) + R() * 0.08, tt = t + b * B + hum();
            if (d >= 3 && sec === 2 && R() < 0.3) { lute(tt, note(deg + 1), v * 0.6); lute(tt + 0.11, note(deg), v); } else lute(tt, note(deg), v);
          }
        }
        bar++;
        return len;
      },
    };
  }

  // ----- 상태 -----
  const read = k => { try { return localStorage.getItem(k) !== '0'; } catch (e) { return true; } };
  const write = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* 저장 못 해도 이번 판은 유지 */ } };
  let sound = read(KEY_SOUND), music = read(KEY_MUSIC);
  let g = null, dead = false, held = false, hidden = false, moodNow = 'peace', comp = null, nextAt = 0, timer = 0, startOk = 0, lastPlay = -1e9;
  const ms = () => Date.now();
  function resumeCtx() {
    if (!g || g.ctx.state === 'running' || g.ctx.state === 'closed') return;
    const p = g.ctx.resume(); if (p && p.catch) p.catch(() => {});
  }
  function suspendCtx() {
    if (!g || g.ctx.state !== 'running') return;
    const p = g.ctx.suspend(); if (p && p.catch) p.catch(() => {});
  }
  // 사용자가 무언가를 누른 뒤에만 켠다
  const wake = safe(() => {
    if (dead || held || hidden || (!sound && !music)) return;
    if (g && g.ctx.state === 'closed') { g = null; comp = null; clearTimeout(timer); timer = 0; }
    if (g) { if (g.ctx.state !== 'running') { startOk = ms() + 1500; resumeCtx(); } startMusic(); return; }
    const ua = typeof navigator !== 'undefined' && navigator.userActivation;
    if (ua && !ua.isActive && !ua.hasBeenActive) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { dead = true; return; }
    try { g = makeGraph(new AC({ latencyHint: 'interactive' })); } catch (e) { dead = true; g = null; return; }
    startOk = ms() + 1500;
    resumeCtx();
    const list = ['tap', 'build', 'page', 'coin', 'train', 'march', 'good', 'card', 'clash', 'bad', 'win', 'horn', 'lose', 'tick', 'crown']; // 미리 조금씩 만든다
    const warm = safe(() => { const k = list.shift(); if (!k || !g) return; if (sound) sample(g, k); setTimeout(warm, 70); });
    setTimeout(warm, 30);
    setTimeout(startMusic, 600);
  });
  const loop = safe(() => {
    clearTimeout(timer); timer = 0;
    if (!g || !comp || !music || held || hidden) return;
    const t = g.ctx.currentTime;
    if (g.ctx.state === 'running') {
      if (nextAt < t + 0.08) nextAt = t + 0.12;
      try { nextAt += comp.next(nextAt); } catch (e) { comp = null; return; }
    }
    timer = setTimeout(loop, Math.max(250, (nextAt - t - 0.6) * 1000));
  });
  const startMusic = safe(() => {
    if (!g || !music || held || hidden || timer) return;
    if (!comp) { comp = composer(g, moodNow); nextAt = 0; }
    const v = g.fade.gain, t = g.ctx.currentTime;
    v.cancelScheduledValues(t); v.setTargetAtTime(MUSIC_VOL, t, 0.8);
    loop();
  });
  function stopMusic() {
    clearTimeout(timer); timer = 0;
    if (!g) return;
    const v = g.fade.gain, t = g.ctx.currentTime;
    v.cancelScheduledValues(t); v.setTargetAtTime(0, t, 0.12);
  }
  function rest() { if (!sound && !music) setTimeout(safe(() => { if (!sound && !music) suspendCtx(); }), 700); } // 둘 다 끄면 오디오 장치도 쉰다
  function halt() { stopMusic(); suspendCtx(); }
  function revive() {
    if (held || hidden || !g) return;
    if (sound || music) resumeCtx();
    startMusic();
  }
  function play(name) {
    if (!Object.prototype.hasOwnProperty.call(MAKE, name) || !sound || dead || held || hidden) return;
    if (!g) wake();
    if (!g) return;
    lastPlay = ms();
    if (g.ctx.state !== 'running') { const ok = ms() < startOk; resumeCtx(); if (!ok) return; } // 막힌 동안의 소리가 나중에 한꺼번에 터지지 않게
    playOn(g, name, g.ctx.currentTime + 0.004);
  }
  try {
    hidden = !!document.hidden;
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', safe(() => { hidden = !!document.hidden; if (hidden) halt(); else revive(); }));
    window.addEventListener('pagehide', safe(() => { hidden = true; halt(); }));
    window.addEventListener('pageshow', safe(() => { hidden = !!document.hidden; revive(); }));
  } catch (e) { dead = true; }

  const api = {
    play: safe(play),
    pause: safe(() => { held = true; halt(); }),
    resume: safe(() => { held = false; revive(); }),
    mood: safe(m => { if (!Object.prototype.hasOwnProperty.call(MOODS, m) || m === moodNow) return; moodNow = m; if (comp) comp.set(m); }),
    names: Object.keys(MAKE),
    quietFor: () => ms() - lastPlay,       // 마지막 효과음 뒤로 흐른 밀리초
    // 점검용: 스피커 없이 같은 길로 렌더한다
    _offline(name, sec) { const c = new OfflineAudioContext(1, Math.ceil(sec * 44100), 44100); playOn(makeGraph(c), name, 0); return c.startRendering(); },
    _offlineMusic(mood, sec) { const c = new OfflineAudioContext(1, Math.ceil(sec * 44100), 44100), q = makeGraph(c), m = composer(q, mood); q.fade.gain.value = MUSIC_VOL; let t = 0.1; while (t < sec) t += m.next(t); return c.startRendering(); },
    _state: () => ({ made: !!g, dead, held, hidden, ctx: g ? g.ctx.state : null, looping: !!timer, mood: moodNow }),
  };
  // Sfx.on = 효과음, Sfx.music = 음악. 값을 넣으면 저장된다
  Object.defineProperty(api, 'on', { enumerable: true, get: () => sound, set: safe(v => { sound = !!v; write(KEY_SOUND, sound); if (sound) wake(); rest(); }) });
  Object.defineProperty(api, 'music', { enumerable: true, get: () => music, set: safe(v => { music = !!v; write(KEY_MUSIC, music); if (music) { wake(); revive(); } else stopMusic(); rest(); }) });
  return api;
})();

// ---------- 효과 ----------
var Juice = (function () {
  const NONE = typeof document === 'undefined' || !document.createElement;
  const safe = fn => function () { if (NONE) return undefined; try { return fn.apply(null, arguments); } catch (e) { return undefined; } };
  const SVGNS = 'http://www.w3.org/2000/svg';
  const q = s => document.querySelector(s);
  const calm = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const fast = () => typeof G !== 'undefined' && !!G && G.speed >= 4;
  const rand = (a, b) => a + Math.random() * (b - a);
  const modalOpen = () => { const m = q('#modal'); return !!m && !m.hidden; };
  const timers = new Set();
  function later(fn, wait) { const id = setTimeout(() => { timers.delete(id); safe(fn)(); }, wait); timers.add(id); return id; }

  function layer() {
    let l = q('#juice');
    if (!l) { l = document.createElement('div'); l.id = 'juice'; document.body.appendChild(l); }
    return l;
  }
  function mapRect() { // 화면에 보이는 지도 자리. 거의 가려졌으면 화면 위쪽
    const W = document.documentElement.clientWidth || window.innerWidth, H = window.innerHeight;
    const m = q('.mapwrap') || q('#map'), r = m && m.getBoundingClientRect();
    if (r) {
      const x = Math.max(0, r.left), y = Math.max(0, r.top), w = Math.min(W, r.right) - x, h = Math.min(H, r.bottom) - y;
      if (w > 200 && h > 110) return { x, y, w, h };
    }
    return { x: 0, y: H * 0.12, w: W, h: H * 0.5 };
  }

  // ----- 큰 띠 -----
  const waiting = [];
  let now = null, poll = 0;
  // 창이 떠 있는 동안 생긴 띠와 지도 효과는 창이 닫힌 뒤에 보여 준다
  function wait() { if (!poll) poll = later(() => { poll = 0; flush(); }, 180); }
  function flush() {
    if (modalOpen() || document.hidden) { if (waiting.length || held.length) wait(); return; }
    if (held.length) held.splice(0).forEach((f, i) => later(() => draw(f[0], f[1], f[2]), i * 160));
    next();
  }
  function banner(title, sub, icon, kind) {
    if (title == null || title === '') return;
    const key = title + '|' + (sub || '');
    if ((now && now.key === key) || waiting.some(b => b.key === key)) return;
    waiting.push({ key, title: String(title), sub: sub ? String(sub) : '', icon, kind });
    while (waiting.length + (now ? 1 : 0) > 3) waiting.shift();
    flush();
  }
  function next() {
    if (now || !waiting.length) return;
    const b = waiting.shift(), r = mapRect(), life = fast() ? 1350 : 1850, el = document.createElement('div');
    now = b; b.el = el;
    el.className = 'jc-banner ' + (/^(good|bad|crown|war)$/.test(b.kind) ? b.kind : 'good');
    el.setAttribute('role', 'status');
    el.style.cssText = `left:${r.x}px;width:${r.w}px;top:${r.y + 14}px;--life:${life}ms`;
    el.innerHTML = '<div class="jc-tail l"></div><div class="jc-tail r"></div><div class="jc-band"><span class="jc-icon"></span><span class="jc-txt"><b></b><small></small></span></div>';
    const ic = el.querySelector('.jc-icon'), t = el.querySelector('b'), s = el.querySelector('small');
    if (typeof b.icon === 'string' && /^\s*<svg\b/i.test(b.icon)) ic.innerHTML = b.icon; // 게임 안 그림만 넘어온다
    else if (b.icon) ic.textContent = b.icon; else ic.remove();
    t.textContent = b.title; if (b.title.length > 10) t.className = 'long';
    if (b.sub) s.textContent = b.sub; else s.remove();
    layer().appendChild(el);
    b.timer = later(() => { el.remove(); if (now === b) now = null; flush(); }, life + 60);
  }

  // ----- 자원 칸 옆에 떠오르는 글 -----
  let floats = [];
  function floatRes(html) {
    if (html == null || html === '' || document.hidden) return;
    const bar = q('#res'), r = bar && bar.getBoundingClientRect(), W = document.documentElement.clientWidth || window.innerWidth;
    floats = floats.filter(f => f.isConnected);
    if (floats.length >= 4) floats.shift().remove();
    const el = document.createElement('div');
    el.className = 'jc-float';
    el.innerHTML = String(html);
    const slot = [0, 1, 2, 3].find(i => !floats.some(f => +f.dataset.slot === i)) || 0;
    el.dataset.slot = slot;
    el.style.top = (r && r.bottom > 0 ? Math.min(r.bottom + 6, window.innerHeight - 160) : 8) + slot * 30 + 'px';
    el.style.left = (r && r.width ? Math.min(W, Math.max(0, r.left + r.width / 2)) : W / 2) + 'px';
    layer().appendChild(el);
    floats.push(el);
    later(() => el.remove(), 1700);
  }

  // ----- 지도 위 효과 (지도는 통째로 다시 그려질 수 있어 자리를 기억해 두지 않는다) -----
  const SHIELD = 'M-14,-17 H14 V-2 C14,9 7,15 0,18 C-7,15 -14,9 -14,-2 Z';
  const CROWN = 'M-30,16 L-36,-16 L-18,-1 L0,-28 L18,-1 L36,-16 L30,16 Z';
  const SWORDP = 'M-2.6,16 L-2.6,-34 L0,-42 L2.6,-34 L2.6,16 Z';
  const HILT = 'M-10,16 H10 V20 H-10 Z M-2,20 H2 V31 H-2 Z M-3.4,31 H3.4 V36 H-3.4 Z';
  const STAR = 'M0,-9 L2,-2 L9,0 L2,2 L0,9 L-2,2 L-9,0 L-2,-2 Z';
  const LIFE = { conquer: 2000, battle: 1150, build: 1150, raid: 1300, crown: 2600, tick: 1000 };
  const held = [];
  // n개를 둥글게 흩뿌린다. a0~a1은 각도(도)
  function spray(n, a0, a1, d0, d1, make) {
    let h = '';
    for (let i = 0; i < n; i++) {
      const a = (a0 + (a1 - a0) * (n > 1 ? i / (n - 1) : 0.5) + rand(-8, 8)) * Math.PI / 180, d = rand(d0, d1);
      h += `<g class="jx-fly" style="--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d).toFixed(0)}px;--d:${Math.round(rand(0, 130))}ms">${make(i)}</g>`;
    }
    return h;
  }
  const PAINT = {
    conquer(v, col, sig, lite) {
      return `<circle class="jx-ring" r="70" stroke="${col}"/>${lite ? '' : `<circle class="jx-ring two" r="92" stroke="${col}"/>`}` +
        (lite ? '' : spray(9, -200, 20, 46, 82, i => `<path d="${STAR}" class="jx-star" transform="scale(${rand(0.7, 1.2).toFixed(2)})"/>`)) +
        `<g class="jx-plant"><path class="jx-pole" d="M0,6 V-74"/><circle class="jx-knob" cy="-77" r="4"/><g class="jx-wave"><path class="jx-cloth" d="M2,-72 C16,-79 28,-65 46,-71 L39,-54 L46,-37 C28,-31 16,-45 2,-38 Z" fill="${col}"/><text class="jx-sig" x="20" y="-54">${sig}</text></g></g>`;
    },
    battle(v, col, sig, lite) {
      const sw = c => `<g class="jx-sword ${c}"><path class="jx-blade" d="${SWORDP}"/><path class="jx-hilt" d="${HILT}"/></g>`;
      return `<path class="jx-flash" d="M0,-58 L10,-18 L46,-36 L22,-4 L60,8 L20,16 L30,52 L0,26 L-30,52 L-20,16 L-60,8 L-22,-4 L-46,-36 L-10,-18 Z"/>${sw('l')}${sw('r')}` +
        (lite ? '' : spray(8, 0, 315, 44, 74, () => '<circle class="jx-spark" r="3.4"/>'));
    },
    build(v, col, sig, lite) {
      return spray(lite ? 3 : 7, -190, 10, 26, 48, i => `<circle class="jx-dust" cy="10" r="${(9 + i % 3 * 3)}"/>`) +
        spray(lite ? 2 : 6, -165, -15, 34, 64, () => `<path class="jx-star" d="${STAR}" transform="scale(${rand(0.9, 1.5).toFixed(2)})"/>`);
    },
    raid(v, col, sig, lite) {
      return spray(lite ? 4 : 10, -160, -20, 44, 86, () => '<g class="jx-coin"><circle r="8.5"/><circle class="in" r="5"/></g>');
    },
    crown(v, col, sig, lite) {
      let rays = '';
      if (!lite) for (let i = 0; i < 12; i++) rays += `<path d="M-9,-50 L0,-${i % 2 ? 90 : 114} L9,-50 Z" transform="rotate(${i * 30})"/>`;
      return `<g class="jx-rays">${rays}</g><circle class="jx-glow" r="52"/><g class="jx-crown"><path class="jx-gold" d="${CROWN}"/><path class="jx-gold" d="M-30,19 H30 V27 H-30 Z"/><circle class="jx-gem" cy="10" r="4.5"/><circle class="jx-gem b" cx="-17" cy="11" r="3.2"/><circle class="jx-gem b" cx="17" cy="11" r="3.2"/><circle class="jx-pearl" cy="-29" r="4.5"/><circle class="jx-pearl" cx="-36" cy="-17" r="3.6"/><circle class="jx-pearl" cx="36" cy="-17" r="3.6"/></g>`;
    },
    tick(v, col, sig, lite, n) {
      return `<circle class="jx-ring" r="58" stroke="${col}"/><g class="jx-num"><path d="${SHIELD}" transform="scale(1.5)" fill="${col}"/><text y="1">${Number(n) || 0}</text></g>`;
    },
  };
  function mapFx(kind, vid, n) {
    if (!Object.prototype.hasOwnProperty.call(PAINT, kind) || document.hidden) return;
    if (modalOpen()) { if (kind !== 'tick') { held.push([kind, vid, n]); if (held.length > 5) held.shift(); wait(); } return; }
    draw(kind, vid, n);
  }
  function draw(kind, vid, n) {
    if (typeof G === 'undefined' || !G || document.hidden) return;
    const v = G.villages[vid == null && kind === 'crown' ? G.throne : vid], svg = q('#map');
    if (!v || !svg) return;
    let fx = svg.querySelector('#L-fx');
    if (!fx) {
      fx = document.createElementNS(SVGNS, 'g'); fx.setAttribute('id', 'L-fx');
      const after = svg.querySelector('#L-army');
      if (after) after.after(fx); else svg.appendChild(fx);
    }
    const lite = fast() || calm();
    while (fx.children.length >= (lite ? 4 : 8)) fx.firstChild.remove();
    const t = v.owner >= 0 ? G.tribes[v.owner] : null, el = document.createElementNS(SVGNS, 'g');
    el.setAttribute('class', 'jx jx-' + kind);
    el.setAttribute('transform', `translate(${v.x},${v.y}) scale(${kind === 'crown' || kind === 'tick' ? 1 : 1.12})`);
    el.innerHTML = PAINT[kind](v, t ? t.color : '#7a6248', t ? t.emoji + '\uFE0E' : '', lite, n);
    fx.appendChild(el);
    later(() => el.remove(), LIFE[kind] * (fast() ? 0.8 : 1));
  }
  // 대관식이 코앞일 때 지도 가장자리가 두근거린다
  function edge(bad) {
    if (calm() || modalOpen()) return;
    const old = q('.jc-edge'); if (old) old.remove();
    const r = mapRect(), el = document.createElement('div');
    el.className = 'jc-edge' + (bad ? ' bad' : '');
    el.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
    layer().appendChild(el);
    later(() => el.remove(), 900);
  }
  function clear() {
    for (const id of timers) clearTimeout(id);
    timers.clear(); poll = 0; now = null; waiting.length = 0; held.length = 0; floats = [];
    const l = q('#juice'); if (l) l.textContent = '';
    const fx = q('#L-fx'); if (fx) fx.textContent = '';
  }
  return { banner: safe(banner), floatRes: safe(floatRes), mapFx: safe(mapFx), edge: safe(edge), clear: safe(clear) };
})();

// ---------- 게임과 잇기 ----------
(function () {
  const hasDom = typeof document !== 'undefined' && !!document.addEventListener;
  const mineId = () => (G ? G.playerId : -1);

  // 메뉴의 두 단추
  const label = (k, v) => `${k === 'sound' ? '효과음' : '배경 음악'} <b>${v ? '켜짐' : '꺼짐'}</b>`;
  const btn = (k, v) => `<button class="btn sfx-btn${v ? ' on' : ''}" data-act="sfx:${k}" aria-pressed="${v}">${label(k, v)}</button>`;
  if (typeof registerCard === 'function') registerCard('menu', () => `<div class="sfx-row">${btn('sound', Sfx.on)}${btn('music', Sfx.music)}</div>`, 20);
  function flip(k, v) {
    if (!hasDom) return;
    document.querySelectorAll(`[data-act="sfx:${k}"]`).forEach(b => { b.innerHTML = label(k, v); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); });
  }
  if (typeof registerAct === 'function') {
    registerAct('sfx:sound', () => { Sfx.on = !Sfx.on; flip('sound', Sfx.on); Sfx.play('good'); });
    registerAct('sfx:music', () => { Sfx.music = !Sfx.music; flip('music', Sfx.music); });
  }
  if (typeof on !== 'function' || !hasDom) return;

  // 분위기: 대관식 > 전쟁 > 평화
  let was = 'peace';
  function setMood(quiet) {
    if (!G || !G.villages || !G.villages.length) return;
    const war = enemiesOf(mineId()).length > 0, m = !G.over && crownLeft() !== null ? 'throne' : war && !G.over ? 'war' : 'peace';
    if (!quiet && m === 'war' && was === 'peace') Sfx.play('horn');
    was = m; Sfx.mood(m);
  }
  const fresh = () => { Juice.clear(); setMood(true); Sfx.play('page'); };
  on('newGame', fresh);
  on('loaded', fresh);
  on('day', () => {
    setMood();
    if (G.day === G.throneDay) Sfx.play('horn');
    const left = G.over ? null : crownLeft();
    if (left == null || left > 5 || left < 1) return;
    const o = G.villages[G.throne].owner, us = o === mineId();
    Sfx.play('tick'); Juice.mapFx('tick', G.throne, left); Juice.edge(!us);
    if (left === 5) Juice.banner('대관식까지 5일', us ? '옛 왕성을 끝까지 지키세요' : `${j(T(o).name, '이')} 곧 왕이 됩니다. 막으세요`, '👑', us ? 'crown' : 'bad');
  });
  on('built', ({ v }) => { Sfx.play('build'); Juice.mapFx('build', v.id); });
  on('trained', () => Sfx.play('train'));
  on('armySent', ({ a }) => {
    if (a.owner === mineId()) Sfx.play('march');
    else if (a.type !== 'move' && a.type !== 'return' && G.villages[a.to].owner === mineId()) Sfx.play('horn');
  });
  on('armyHome', ({ a }) => {
    if (a.owner !== mineId() || !a.loot || !RES.some(k => a.loot[k] >= 1)) return;
    Sfx.play('coin');
    Juice.floatRes(RES.filter(k => a.loot[k] >= 1).map(k => `${RES_INFO[k].icon} +${Math.floor(a.loot[k])}`).join(' '));
  });
  on('battle', b => {
    const id = b.v.id, attack = b.attId === mineId();
    const m = document.querySelector('#modal'), scene = !!m && !m.hidden;  // 전투 장면이 떠 있으면 소리는 그쪽이 낸다
    Juice.mapFx('battle', id);
    if (!scene) Sfx.play('clash');
    setTimeout(() => {
      if (!scene) Sfx.play(b.win ? 'win' : 'lose');
      if (b.conquered) Juice.mapFx('conquer', id);
      else if (b.loot) { Juice.mapFx('raid', id); if (b.win) Sfx.play('coin'); }
    }, 420);
    if (!b.conquered) return;
    if (!attack) { Juice.banner(`${b.v.name} 빼앗김`, `${T(b.attId).name}의 영지가 되었습니다`, '🏴', 'bad'); return; }
    if (id === G.throne && throneOpen()) {
      Juice.banner(`${b.v.name} 점령`, `영지 ${crownNeed()}곳 이상으로 ${CROWN_DAYS}일을 지키면 왕이 됩니다`, '👑', 'crown');
      setTimeout(() => Juice.mapFx('crown', id), 1300);
      return;
    }
    Juice.banner(`${b.v.name} 점령`, `${b.defId >= 0 ? `${T(b.defId).name}의 땅을 빼앗아 ` : ''}우리 영지가 ${tribeVillages(mineId()).length}곳이 되었습니다`, '🚩', 'good');
  });
  on('allied', ({ al }) => { Sfx.play('good'); Juice.banner('동맹을 맺었습니다', al ? `「${al.name}」의 동맹원입니다` : '', '🤝', 'good'); });
  on('goal', () => {
    const e = G.log[G.log.length - 1], t = e && e.day === G.day && /목표.*「(.+)」/.exec(e.text); // 방금 적힌 목표 이름
    Sfx.play('good'); Juice.banner('목표 달성', t ? t[1] : '가문 목표를 하나 달성했습니다', '📜', 'good');
  });
  on('decree', () => { Sfx.play('page'); Juice.banner('새 정책 시작', '모든 영지에 적용됩니다', '📜', 'good'); });
  on('succession', () => { Sfx.play('lose'); Juice.banner('새 영주가 뒤를 이었습니다', leaderTitle(player()), typeof shieldSvg === 'function' ? shieldSvg(player(), 'sm') : '👑', 'crown'); });
  on('over', o => { Juice.clear(); Sfx.mood('peace'); was = 'peace'; Sfx.play(o.win ? 'crown' : 'lose'); });

  // 단추 누르는 소리. 그 단추가 이미 제 소리를 냈으면 겹쳐 내지 않는다
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target.closest('[data-act], .vil') : null;
    if (t && !t.disabled) setTimeout(() => { if (Sfx.quietFor() > 60) Sfx.play('tap'); }, 0);
  });
  // 사건 창이 열릴 때 양피지 넘기는 소리
  const watch = () => {
    const m = document.querySelector('#modal');
    if (!m || typeof MutationObserver === 'undefined') return;
    let open = !m.hidden;
    new MutationObserver(() => {
      const o = !m.hidden, c = m.querySelector('.modal-card');
      if (o && !open && c && c.classList.contains('event')) Sfx.play('page');
      open = o;
    }).observe(m, { attributes: true, attributeFilter: ['hidden'] });
  };
  if (document.querySelector && document.querySelector('#modal')) watch(); else document.addEventListener('DOMContentLoaded', watch);
})();
