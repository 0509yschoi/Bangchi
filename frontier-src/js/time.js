'use strict';
// =====================================================
//  변방의 영지 - 시간 계산
//  영지는 한국 시간(KST)으로 깨어 있는 동안에만 흘러갑니다.
//  wake ~ sleep 사이(예: 10시 ~ 22시)가 깨어 있는 시간입니다.
// =====================================================

const KST_OFFSET = 9 * 3600e3;
const DAY_MS = 864e5;

// KST 기준 하루 안에서 깨어 있는 구간들 [시작, 끝) (KST 기준 ms)
function awakeRanges(dayStartKst, wake, sleep) {
  const h = 3600e3;
  if (wake === sleep) return [[dayStartKst, dayStartKst + DAY_MS]];
  if (wake < sleep) return [[dayStartKst + wake * h, dayStartKst + sleep * h]];
  // 자정을 넘겨 깨어 있는 경우 (예: 18시 ~ 2시)
  return [[dayStartKst, dayStartKst + sleep * h], [dayStartKst + wake * h, dayStartKst + DAY_MS]];
}

// 실제 시각 a ~ b 사이에서 깨어 있던 시간(ms)
function activeMs(a, b, wake, sleep) {
  if (b <= a) return 0;
  const ka = a + KST_OFFSET, kb = b + KST_OFFSET;
  let total = 0;
  for (let d = Math.floor(ka / DAY_MS) * DAY_MS; d < kb; d += DAY_MS) {
    for (const [s, e] of awakeRanges(d, wake, sleep)) total += Math.max(0, Math.min(e, kb) - Math.max(s, ka));
  }
  return total;
}

function isAwake(t, wake, sleep) {
  const k = t + KST_OFFSET, d = Math.floor(k / DAY_MS) * DAY_MS;
  return awakeRanges(d, wake, sleep).some(([s, e]) => k >= s && k < e);
}

// t 이후 처음으로 깨어남/잠듦 상태가 바뀌는 실제 시각
function nextChange(t, wake, sleep) {
  if (wake === sleep) return Infinity;
  const k = t + KST_OFFSET;
  let best = Infinity;
  for (let d = Math.floor(k / DAY_MS) * DAY_MS - DAY_MS; d < k + 2 * DAY_MS; d += DAY_MS) {
    for (const [s, e] of awakeRanges(d, wake, sleep)) for (const x of [s, e]) if (x > k && x < best) best = x;
  }
  return best - KST_OFFSET;
}

// 지금(t)부터 깨어 있는 시간으로 sec초가 지나는 실제 시각
function realTimeAfterActive(t, sec, wake, sleep) {
  let left = sec * 1000, cur = t;
  for (let guard = 0; guard < 400 && left > 0; guard++) {
    const nc = nextChange(cur, wake, sleep);
    if (isAwake(cur, wake, sleep)) {
      if (cur + left <= nc) return cur + left;
      left -= nc - cur;
    }
    if (nc === Infinity) return cur + left;
    cur = nc;
  }
  return cur;
}

// KST 기준 시각 문자열
function kstParts(t) {
  const d = new Date(t + KST_OFFSET);
  return { mo: d.getUTCMonth() + 1, da: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), dayIndex: Math.floor((t + KST_OFFSET) / DAY_MS) };
}
const pad2 = n => String(n).padStart(2, '0');
function kstClock(t) { const p = kstParts(t); return `${pad2(p.h)}:${pad2(p.mi)}`; }
function kstStamp(t) { const p = kstParts(t); return `${p.mo}/${p.da} ${pad2(p.h)}:${pad2(p.mi)}`; }
// "오늘 14:05", "내일 오전 10:03" 처럼 실제 완료 시각을 사람이 읽기 쉽게
function kstWhen(t, now) {
  const a = kstParts(t), b = kstParts(now);
  const ampm = a.h < 12 ? '오전' : '오후';
  const h12 = a.h % 12 === 0 ? 12 : a.h % 12;
  const day = a.dayIndex === b.dayIndex ? '오늘' : a.dayIndex === b.dayIndex + 1 ? '내일' : `${a.mo}/${a.da}`;
  return `${day} ${ampm} ${h12}:${pad2(a.mi)}`;
}
// 초 -> "3분 20초", "1시간 5분"
function dur(sec) {
  sec = Math.max(0, Math.ceil(sec));
  if (sec < 60) return `${sec}초`;
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m < 60) return s && m < 10 ? `${m}분 ${s}초` : `${m}분`;
  const h = Math.floor(m / 60), mm = m % 60;
  return mm ? `${h}시간 ${mm}분` : `${h}시간`;
}

if (typeof module !== 'undefined') module.exports = { activeMs, isAwake, nextChange, realTimeAfterActive, kstClock, kstWhen, dur };
