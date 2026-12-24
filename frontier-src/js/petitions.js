'use strict';
// =====================================================
//  변방의 영지 - 청원 내용
//  엔진은 코어(game.js)에 있고, 여기에는 이야기와 숫자만 있습니다.
//
//  효과는 한 덩어리의 객체로 적습니다. 힌트와 결과 표기는 거기서 저절로 만들어지므로
//  "힌트에 적힌 것"과 "실제로 일어나는 일"이 어긋나지 않습니다.
//    { gold: 30, food: -20, mood: 5, pop: 1, raid: true, buff: B(...), flag: ['이름', 값],
//      next: ['id', 초, data?], maybe: [확률, 'id', 초, data?], end: '결말 id' }
//    sure(라벨, 효과, 결과 문장, { cost, need, why, note })
//    risk(라벨, 확률, [효과, 문장, 힌트?], [효과, 문장, 힌트?], { cost, need, why, note })
//    late: [효과 또는 d => 효과, 문장]   답하지 않았을 때
// =====================================================

// 이야기의 결말들. kind가 있으면 그 효과가 끝까지 남습니다. (G.flags에 저장)
const TALE_ENDINGS = {
  end_crestBear:     { story: '가문의 문장', name: '곰 문장', icon: '🐻', kind: 'build', amt: 0.03 },
  end_crestGoose:    { story: '가문의 문장', name: '거위 문장', icon: '🪿', kind: 'tax', amt: 0.02 },
  end_crestBread:    { story: '가문의 문장', name: '빵 문장', icon: '🍞', kind: 'food', amt: 0.03 },
  end_cats:          { story: '창고지기 고양이', name: '고양이 창고단', icon: '🐈', kind: 'store', amt: 0.05 },
  end_princeHome:    { story: '자칭 왕자', name: '왕자의 귀향', icon: '👑' },
  end_princeBread:   { story: '자칭 왕자', name: '왕관빵 명가', icon: '🥐', kind: 'food', amt: 0.04 },
  end_princeActors:  { story: '자칭 왕자', name: '두 배우의 밤', icon: '🎭' },
  end_princeFound:   { story: '자칭 왕자', name: '헛간의 왕자', icon: '🌰' },
  end_goatClerk:     { story: '염소 재판', name: '장부 담당 염소', icon: '📒', kind: 'tax', amt: 0.03 },
  end_goatKeeper:    { story: '염소 재판', name: '밭 관리인 염소', icon: '🌿', kind: 'food', amt: 0.04 },
  end_goatHome:      { story: '염소 재판', name: '새사람이 된 염소', icon: '🏡' },
  end_goatHaven:     { story: '염소 재판', name: '염소들의 피난처', icon: '🐐', kind: 'prod', amt: 0.02 },
  end_goatCheese:    { story: '염소 재판', name: '치즈 협정', icon: '🧀' },
  end_mapGold:       { story: '지도 장수', name: '마루 밑의 비상금', icon: '💰' },
  end_mapWall:       { story: '지도 장수', name: '벽에 건 지도', icon: '🗺️', kind: 'explore', amt: 0.05 },
  end_mapMaker:      { story: '지도 장수', name: '길 잃은 지도 제작관', icon: '🧭', kind: 'explore', amt: 0.05 },
  end_mapPond:       { story: '지도 장수', name: '구덩이 연못', icon: '🦆' },
  end_wellAlly:      { story: '우물 다툼', name: '우물 동맹', icon: '🤝', kind: 'trade', amt: 0.05 },
  end_wellCanal:     { story: '우물 다툼', name: '함께 낸 물길', icon: '💧', kind: 'food', amt: 0.04 },
  end_wellHat:       { story: '우물 다툼', name: '악수와 금화 주머니', icon: '👛' },
  end_wellWall:      { story: '우물 다툼', name: '투덜이의 담장', icon: '🧱', kind: 'stone', amt: 0.05 },
  end_wellSign:      { story: '우물 다툼', name: '우물보다 큰 이름표', icon: '🏷️' },
  end_painterSold:   { story: '떠돌이 화가', name: '왕도로 간 그림', icon: '🖼️' },
  end_painterStudio: { story: '떠돌이 화가', name: '루카의 화실', icon: '🎨', kind: 'tax', amt: 0.03 },
  end_painterKeep:   { story: '떠돌이 화가', name: '영지에 남은 그림', icon: '🖌️', kind: 'grow', amt: 0.05 },
  end_letterHome:    { story: '이름 없는 편지', name: '돌아온 사람들', icon: '🏠' },
  end_letterShop:    { story: '이름 없는 편지', name: '단추 가게', icon: '🧵', kind: 'tax', amt: 0.04 },
  end_letterCoat:    { story: '이름 없는 편지', name: '단추를 되찾은 외투', icon: '🧥' },
  end_letterLate:    { story: '이름 없는 편지', name: '조금 늦은 이불', icon: '🛏️' },
  end_letterThread:  { story: '이름 없는 편지', name: '실 한 가닥', icon: '🧶' },
  end_pumpkinHouse:  { story: '거대한 호박', name: '호박 집', icon: '🏚️', kind: 'grow', amt: 0.05 },
  end_pumpkinFeast:  { story: '거대한 호박', name: '사흘 동안의 잔치', icon: '🎃' },
  end_pumpkinSeed:   { story: '거대한 호박', name: '칭찬받은 씨앗', icon: '🌱', kind: 'food', amt: 0.05 },
  end_pumpkinPrize:  { story: '거대한 호박', name: '품평회 으뜸상', icon: '🏆' },
  end_pumpkinPie:    { story: '거대한 호박', name: '맛있는상', icon: '🥧' },
};

const PETITION_DEFS = (() => {
  // ---------- 숫자 ----------
  const nice = n => {
    if (n < 30) return Math.round(n);
    if (n < 200) return Math.round(n / 5) * 5;
    if (n < 1000) return Math.round(n / 10) * 10;
    const u = Math.pow(10, Math.floor(Math.log10(n)) - 1);
    return Math.round(n / u) * u;
  };
  // 자원 k의 min분치. 코어의 income이 0을 줘도 볼품없는 숫자가 나오지 않게 바닥을 둡니다.
  const amt = (k, min) => {
    const v = Number((income(min) || {})[k]) || 0;
    return Math.max(2, nice(Math.max(v, min * (k === 'gold' ? 1.5 : 4))));
  };
  // 치러야 할 값. 창고에 담을 수 없는 양을 요구하지 않습니다.
  const fee = (k, min) => (k === 'gold' ? amt(k, min) : Math.min(amt(k, min), Math.max(5, nice(storageCap() * 0.45))));
  const PRICE = { food: 0.5, wood: 0.6, stone: 0.9, iron: 2.6, gold: 1 };
  const goodsNow = () => (lvl('mine') > 0 ? ['food', 'wood', 'stone', 'iron'] : ['food', 'wood', 'stone']);
  const room = () => Math.max(0, popCap() - G.pop);
  const nameOf = k => RES_INFO[k].name;
  const F = k => { const v = flag(k); return v === true ? 1 : Number(v) || 0; };
  const season = () => (typeof SEASON === 'string' ? SEASON : 'summer');

  // ---------- 효과 ----------
  const KIND = {
    prod: ['모든 생산', '⚙️'], food: ['식량 생산', '🌾'], wood: ['목재 생산', '🪵'], stone: ['석재 생산', '🪨'], iron: ['철 생산', '⛓️'],
    tax: ['세금', '🪙'], build: ['공사 속도', '🔨'], trade: ['상단 수입', '⚖️'], grow: ['인구 증가', '👶'],
    explore: ['탐험 전리품', '🧭'], store: ['저장 한도', '📦'], tap: ['거두기 보상', '🧺'],
  };
  const sign = n => (n > 0 ? '+' : '-') + Math.abs(Math.round(n)).toLocaleString('ko-KR');
  const pct = a => (a > 0 ? '+' : '-') + Math.round(Math.abs(a) * 100) + '%';
  const B = (kind, a, min, name) => ({ kind, amt: a, min, name });
  const buffs = e => (!e.buff ? [] : Array.isArray(e.buff) ? e.buff : [e.buff]);
  const buffStr = b => `${b.min}분간 ${KIND[b.kind][0]} ${pct(b.amt)}`;
  const perk = id => { const t = TALE_ENDINGS[id]; return t && t.kind ? `앞으로 쭉 ${KIND[t.kind][0]} ${pct(t.amt)}` : ''; };

  function hintOf(e) {
    const out = [];
    if (e.pop > 0 && room() > 0) out.push(`영지민 +${Math.min(e.pop, room())}`);
    if (e.pop < 0) out.push(`영지민 ${-e.pop}명이 떠남`);
    for (const k of RES_KEYS) if (e[k] < 0) out.push(RES_INFO[k].icon + sign(e[k]));
    for (const k of RES_KEYS) if (e[k] > 0) out.push(RES_INFO[k].icon + sign(e[k]));
    if (e.raid) out.push('창고를 털림');
    if (e.mood) out.push('민심 ' + sign(e.mood));
    for (const b of buffs(e)) out.push(buffStr(b));
    if (e.end && perk(e.end)) out.push(perk(e.end));
    return out.join(' · ');
  }
  function leave(n) {
    let gone = 0;
    for (; gone < n && G.pop > 1; gone++) {
      if (typeof removeOnePerson === 'function') removeOnePerson();
      else G.pop--;
    }
    return gone;
  }
  function take(k, n) {
    const t = Math.max(0, Math.min(Math.floor(G.res[k] || 0), Math.round(n)));
    if (t) G.res[k] -= t;
    return t;
  }
  // 효과를 실제로 일으키고, 결과 문장 뒤에 붙일 표기를 돌려줍니다.
  function apply(e) {
    const out = [], plus = {};
    let full = false;
    if (e.pop > 0) { const n = Math.min(e.pop, room()); if (n) { G.pop += n; out.push(`영지민 +${n}`); } }
    if (e.pop < 0) { const n = leave(-e.pop); if (n) out.push(`영지민 -${n}`); }
    for (const k of RES_KEYS) {
      if (e[k] > 0) plus[k] = Math.round(e[k]);
      else if (e[k] < 0) { const t = take(k, -e[k]); if (t) out.push(RES_INFO[k].icon + sign(-t)); }
    }
    if (e.raid) for (const k of ['food', 'wood']) { const t = take(k, (G.res[k] || 0) * 0.15); if (t) out.push(RES_INFO[k].icon + sign(-t)); }
    if (Object.keys(plus).length) {
      const got = gain({ ...plus }, { over: true });
      const known = got && typeof got === 'object';
      for (const k of RES_KEYS) if (plus[k]) {
        const n = known ? Number(got[k]) || 0 : plus[k];
        if (n >= 1) out.push(RES_INFO[k].icon + sign(n));
        if (n < plus[k] - 1) full = true;
      }
    }
    if (e.mood) { addMood(e.mood); out.push('민심 ' + sign(e.mood)); }
    for (const b of buffs(e)) {
      addBuff({ id: 'pet_' + b.kind + (b.amt < 0 ? '_down' : '_up'), name: b.name, icon: KIND[b.kind][1], kind: b.kind, amt: b.amt, sec: b.min * 60 });
      out.push(buffStr(b));
    }
    if (e.flag) setFlag(e.flag[0], e.flag[1]);
    if (e.end) { setFlag(e.end, 1); if (perk(e.end)) out.push(perk(e.end)); }
    if (e.next) followUp(e.next[0], e.next[1], e.next[2]);
    if (e.maybe && chance(e.maybe[0])) followUp(e.maybe[1], e.maybe[2], e.maybe[3]);
    return (full ? ' 창고가 가득 차 일부는 이웃과 나누었다.' : '') + (out.length ? ` (${out.join(' · ')})` : '');
  }

  // ---------- 선택지 ----------
  const TEN = ['', '하나는', '둘은', '셋은', '넷은', '다섯은', '여섯은', '일곱은', '여덟은', '아홉은'];
  const blocked = o => (o.need && !o.need() ? o.why || '' : '');
  const sure = (label, e, say, o = {}) => ({
    label, cost: o.cost, need: o.need,
    hint: [blocked(o), hintOf(e), o.note].filter(Boolean).join(' · ') || '별일 없이 넘어간다',
    fn: () => say + apply(e),
  });
  const risk = (label, p, win, lose, o = {}) => ({
    label, cost: o.cost, need: o.need,
    hint: (blocked(o) ? blocked(o) + ' · ' : '')
      + `열에 ${TEN[Math.round(p * 10)]} ${win[2] || hintOf(win[0]) || '무사히 넘어감'}, 아니면 ${lose[2] || hintOf(lose[0]) || '헛수고'}`,
    fn: () => { const r = chance(p) ? win : lose; return r[1] + apply(r[0]); },
  });

  const D = {};

  // =====================================================
  //  예부터 있던 청원 (옛 저장과 같은 id, 같은 data 필드)
  // =====================================================
  D.refugees = {
    icon: '🧺', weight: 12, when: () => room() > 0,
    data: () => { const n = rint(2, 4); return { n, food: fee('food', 0.8 * n), v: rint(0, 2) }; },
    title: () => '떠돌이 가족',
    text: d => [
      `고향을 떠나온 ${d.n}명이 이곳에 살기를 청합니다. 가진 것은 보따리 셋과 이불 하나, 그리고 이름이 '이불'인 개 한 마리입니다.`,
      `${d.n}명이 성문 앞에 줄을 섰습니다. 무엇을 기다리느냐고 묻자 앞사람이 서 있길래 섰다고 합니다. 맨 앞사람은 살 곳을 찾는 중이었습니다.`,
      `손수레를 끄는 가족 ${d.n}명이 하룻밤만 묵겠다고 합니다. 그런데 손수레에서 커튼과 화분이 나오고 있습니다.`,
    ][d.v % 3] + (room() <= 0 ? '\n민가에 빈자리가 없습니다.' : room() < d.n ? `\n민가의 빈자리가 모자라 ${room()}명까지만 받을 수 있습니다.` : ''),
    choices: d => [
      sure('받아들인다', { pop: d.n }, '떠돌이 가족이 짐을 풀었다. 한 시간 뒤에는 벌써 이웃집 소금을 빌려 갔다.', { cost: { food: d.food }, need: () => room() > 0, why: '민가에 빈자리가 없음' }),
      sure('수프만 대접한다', { mood: 3 }, '따뜻한 수프를 먹여 보냈다. 그릇은 모두 돌려받았고, 숟가락은 하나 모자랐다.', { cost: { food: Math.max(3, nice(d.food / 3)) } }),
      sure('돌려보낸다', { mood: -3 }, '떠돌이 가족은 조용히 길을 떠났다. 배웅하던 사람들도 조용하였다.'),
    ],
  };
  D.merchant = {
    icon: '🐴', weight: 12,
    data: () => {
      const own = goodsNow().filter(k => G.res[k] >= 15), give = pick(own.length ? own : goodsNow()); // 가진 것을 달라고 합니다
      let get = pick(goodsNow().concat(['gold', 'gold']));
      if (get === give) get = 'gold';
      const g = own.length ? Math.max(5, Math.min(fee(give, rnd(2, 4)), nice(G.res[give] * 0.7))) : fee(give, rnd(2, 4)), val = g * PRICE[give] * rnd(1.15, 1.5);
      return { give, get, g, r: Math.max(4, nice(val / PRICE[get])), v: rint(0, 3) };
    },
    title: () => '떠돌이 상인',
    text: d => [
      '짐말을 끄는 상인이 물물교환을 제안합니다. 말이 먼저 고개를 끄덕이는 것으로 보아 장사는 말이 하는 듯합니다.',
      `'오늘만 이 값'이라고 적힌 깃발을 든 상인이 왔습니다. 깃발은 몹시 낡았습니다.`,
      '"밑지는 장사입니다." 상인이 활짝 웃으며 말합니다. 밑지는 사람의 얼굴은 아닙니다.',
      '상인이 성문 앞에 자리를 폈습니다. 물건보다 자랑이 먼저 나왔고, 자랑은 아직 끝나지 않았습니다.',
    ][d.v % 4] + `\n${nameOf(d.give)} ${fmt(d.g)}만큼을 주면 ${nameOf(d.get)} ${fmt(d.r)}만큼을 내놓겠다고 합니다.`,
    choices: d => [
      sure('교환한다', { [d.get]: d.r }, '물건을 맞바꾸었다. 상인은 손해를 보았다며 휘파람을 불고 떠났다.', { cost: { [d.give]: d.g } }),
      risk('값을 더 부른다', 0.5,
        [{ [d.give]: -d.g, [d.get]: nice(d.r * 1.4) }, '상인이 말과 한참 상의하더니 고개를 끄덕였다. 말이 더 후하였다.'],
        [{}, '상인이 말과 한참 상의하더니 그대로 떠났다. 말이 반대한 모양이다.', '상인이 떠남'],
        { need: () => G.res[d.give] >= d.g, why: `${j(nameOf(d.give), '이')} 모자람` }),
      sure('사양한다', {}, '상인은 옆 마을에서도 "오늘만 이 값"이라고 외쳤다.'),
    ],
  };
  D.bandits = {
    icon: '🌲', weight: 7, when: () => G.res.gold >= 15,
    data: () => ({ gold: Math.max(amt('gold', 1), Math.min(amt('gold', 3), nice(G.res.gold * 0.2))), food: fee('food', 1.5), v: rint(0, 1) }),
    title: () => '도적떼의 통행료',
    text: d => [
      `숲에 사는 도적떼가 금화 ${fmt(d.gold)}닢을 내지 않으면 창고를 털겠다고 합니다. 편지에는 맞춤법이 세 군데 틀려 있습니다.`,
      `도적 두목이 나무 위에서 통행료로 금화 ${fmt(d.gold)}닢을 요구합니다. 내려오는 법을 잊은 눈치이나 부하들은 진지합니다.`,
    ][d.v % 2] + '\n답하지 않고 두면 거절한 것으로 여깁니다.',
    choices: d => [
      sure('통행료를 내준다', {}, '도적떼가 영수증까지 써 주고 물러났다. 영수증에도 틀린 글자가 있었다.', { cost: { gold: d.gold }, note: '조용히 넘어간다' }),
      F('t_geese')
        ? sure('거위 부대를 내보낸다', { gold: nice(d.gold * 1.2), mood: 4, flag: ['t_geese', 0] }, '거위 서른 마리가 줄을 맞춰 나갔다. 도적떼는 자루까지 두고 달아났고, 거위들은 이 일을 끝으로 명예롭게 은퇴하였다.')
        : risk('수프를 끓여 타이른다', 0.7,
          room() > 0
            ? [{ mood: 4, pop: 1 }, '수프를 비운 도적 하나가 설거지까지 하더니 그대로 눌러앉았다. 나머지는 미안하다며 돌아갔다.']
            : [{ mood: 5 }, '도적떼가 수프를 두 그릇씩 비우고 미안하다며 돌아갔다.'],
          [{ raid: true }, '도적떼는 수프를 다 먹고 나서 원래 하려던 일도 하였다.'], { cost: { food: d.food } }),
      risk('거절한다', 0.4,
        [{ mood: 3 }, '도적떼의 으름장은 허풍이었다. "다음에는 진짜"라고 외치며 돌아갔다.'],
        [{ raid: true }, '도적떼가 밤사이 창고를 털어 갔다.']),
    ],
    expire() {
      if (chance(0.4)) log('🌲', '도적떼에게 답하지 않았더니 그들도 잊은 모양이다. 아무 일도 없었다.', 'misc');
      else log('🌲', '답을 기다리다 지친 도적떼가 창고를 털어 갔다.' + apply({ raid: true }), 'loss');
    },
  };
  D.cart = {
    icon: '🛒', weight: 11,
    data: () => { const good = pick(goodsNow()); return { good, n: amt(good, rnd(3, 5)), gold: amt('gold', 1.5), v: rint(0, 2) }; },
    title: () => '버려진 수레',
    text: d => [
      `길가에서 주인 없는 수레를 발견하였습니다. ${j(nameOf(d.good), '이')} ${fmt(d.n)}만큼 실려 있고, "잠깐 자리 비움"이라는 쪽지가 붙어 있습니다. 쪽지는 노랗게 바랬습니다.`,
      `수레 한 대가 비탈을 굴러 내려와 성문 앞에 얌전히 섰습니다. ${j(nameOf(d.good), '이')} ${fmt(d.n)}만큼 실려 있습니다. 끄는 이도 미는 이도 없습니다.`,
      `당나귀가 수레를 끌고 혼자 찾아왔습니다. ${j(nameOf(d.good), '이')} ${fmt(d.n)}만큼 실려 있습니다. 당나귀에게 주인을 물었으나 대답을 피합니다.`,
    ][d.v % 3],
    choices: d => [
      sure('영지로 들여온다', { [d.good]: d.n, maybe: [0.5, 'cartOwner', 420, { good: d.good, n: d.n }] }, '짐을 창고에 들였다. 수레에는 영지의 문양을 큼직하게 칠해 두었다.', { note: '주인이 나타날지도 모른다' }),
      sure('주인을 찾아 준다', { gold: d.gold, mood: 3 }, '물어물어 주인을 찾았다. 주인은 수레를 잃어버린 줄도 모르고 있었으나 사례는 하였다.'),
    ],
  };
  D.sickness = {
    icon: '🤒', weight: 7,
    data: () => ({ food: fee('food', 2.5) }),
    title: () => '열병',
    text: () => '민가에 열병이 돌고 있습니다. 약초 수프를 끓이면 금세 나을 일입니다. 힐다 할멈은 약초 대신 비법 양파탕을 권하는데, 냄새를 맡은 환자 둘이 벌써 다 나았다고 우깁니다.',
    choices: d => [
      sure('약초 수프를 끓인다', { mood: 3 }, '온 마을이 수프를 먹고 열이 내렸다. 멀쩡한 사람도 줄을 두 번 섰다.', { cost: { food: d.food } }),
      sure('할멈의 양파탕을 먹인다', { buff: B('prod', -0.1, 8, '양파탕 냄새') }, '모두 단숨에 나았다. 다시 아프겠다는 사람은 없었고, 한동안 서로 멀찍이 떨어져 일하였다.'),
      risk('푹 쉬게 하고 지켜본다', 0.6,
        [{}, '며칠 뒤 다들 털고 일어났다. 힐다 할멈은 양파탕 냄새 덕분이라고 한다.', '저절로 나음'],
        [{ pop: -1, mood: -3 }, '겁을 먹은 이웃이 짐을 싸서 친척 집으로 떠났다.']),
    ],
    expire() {
      if (chance(0.5)) log('🤒', '열병은 저절로 지나갔다. 힐다 할멈이 자기 덕분이라고 한다.', 'misc');
      else log('🤒', '열병이 오래가자 겁을 먹은 이웃이 친척 집으로 떠났다.' + apply({ pop: -1, mood: -2 }), 'loss');
    },
  };
  D.cartOwner = {
    icon: '🛒', weight: 0,
    data: () => ({ good: 'food', n: amt('food', 4) }),
    title: () => '수레의 주인',
    text: () => '"혹시 제 수레를 못 보셨습니까?" 상인이 자기 수레 바로 옆에 서서 묻습니다. 수레에는 영지의 문양이 큼직하게 칠해져 있고, 칠은 아직 덜 말랐습니다.',
    choices: d => [
      sure('짐을 돌려준다', { mood: 5 }, '주인은 절반만 받고 나머지는 보관료로 두고 갔다. 문양은 마음에 든다며 지우지 않았다.', { cost: { [d.good]: Math.max(2, nice(d.n / 2)) } }),
      risk('시치미를 뗀다', 0.5,
        [{}, '주인은 고개를 갸웃하며 떠났다. 당분간 그 수레는 밤에만 쓰기로 하였다.', '모르고 지나감'],
        [{ mood: -6 }, '하필 그때 핍이 붓과 물감통을 들고 지나갔다. 지켜보던 사람들이 영주 대신 얼굴을 붉혔다.']),
    ],
  };

  // =====================================================
  //  영지의 하루
  // =====================================================
  D.newLord = {
    icon: '🎁', weight: 45, once: true, when: () => G.rank === 0 && G.gt < 3600,
    data: () => ({ food: amt('food', 5), wood: amt('wood', 5) }),
    title: () => '환영 선물',
    text: () => '영지민들이 새 영주님께 드릴 환영 선물을 준비하였습니다. 셋 중 하나만 고르시라고 합니다. 까닭을 묻자 나머지 둘은 도로 가져가야 한다고 합니다.',
    choices: d => [
      sure('갓 구운 빵 한 수레', { food: d.food }, '빵집 마르타가 "하나는 제가 먹었습니다"라고 고백하였다. 정직한 영지다.'),
      sure('잘 마른 장작 한 더미', { wood: d.wood }, '석공 바스티안이 투덜거리며 날라 왔다. 무겁다, 멀다, 그래도 좋은 나무다.'),
      sure('아이 릴리의 그림', { mood: 8 }, '그림 속 영주는 다리가 셋이었다. 릴리는 하나가 지팡이라고 우겼다. 성 한가운데에 걸었다.'),
    ],
  };
  D.breadPrice = {
    icon: '🍞', weight: 10,
    data: () => ({ g: amt('gold', 2.5), s: fee('stone', 2) }),
    title: () => '작아진 빵',
    text: () => '마르타네 빵이 작아졌다는 고발이 들어왔습니다. 마르타는 빵이 작아진 것이 아니라 손님들 손이 커진 것이라고 합니다. 양쪽 모두 증거로 빵을 가져왔고, 증거는 방금 다 먹었습니다.',
    choices: d => [
      sure('마르타 편을 든다', { gold: d.g, mood: -3 }, '마르타가 고마운 마음에 세금을 넉넉히 냈다. 빵은 여전히 작다.'),
      sure('손님 편을 든다', { mood: 5, buff: B('tax', -0.08, 10, '빵집의 한숨') }, '빵이 도로 커졌다. 마르타는 한동안 장부에 숫자 대신 한숨을 적었다.'),
      sure('돌로 표준 빵을 만든다', { buff: B('tax', 0.12, 20, '표준 빵') }, '바스티안이 돌로 표준 빵을 깎아 광장에 두었다. 핍이 모르고 한 입 베어 물더니 오늘은 말이 없다.', { cost: { stone: d.s } }),
    ],
  };
  D.pipCloud = {
    icon: '☁️', weight: 14, once: true,
    data: () => ({ g: fee('gold', 2) }),
    title: () => '핍의 급보',
    text: () => '파수꾼 핍이 적이 몰려온다며 종을 쳤습니다. 나가 보니 양떼구름이었습니다. 이번 주에만 세 번째입니다. 핍은 "구름치고는 눈빛이 매서웠다"고 합니다.',
    choices: d => [
      sure('그래도 잘했다고 한다', { mood: 3, buff: B('prod', -0.08, 8, '잦은 종소리'), flag: ['t_pip', 1], next: ['pipReal', 600] }, '핍이 어깨를 폈다. 그 뒤로 참새에게도 종을 친다.'),
      sure('종에 자물쇠를 채운다', { buff: B('prod', 0.1, 12, '조용한 아침'), flag: ['t_pip', 2], next: ['pipReal', 600] }, '영지가 모처럼 조용해졌다. 열쇠는 잃어버리지 않게 창고 깊숙이 넣어 두었다.', { note: '진짜일 때가 걱정이다' }),
      sure('안경을 맞춰 준다', { flag: ['t_pip', 3], next: ['pipReal', 600] }, '안경을 쓴 핍이 구름을 보고 처음으로 "구름입니다"라고 보고하였다.', { cost: { gold: d.g }, note: '언젠가 쓸모가 있다' }),
    ],
    late: [{ flag: ['t_pip', 1], next: ['pipReal', 600] }, '핍이 구름을 끝까지 감시하였다. 구름은 해 질 녘에 물러났다.'],
  };
  D.pipReal = {
    icon: '🔔', weight: 0,
    data: () => ({ g: amt('gold', 5), f: fee('food', 1.5) }),
    title: () => '이번에는 진짜',
    text: () => ({
      2: '핍이 창문을 두드립니다. 도적떼가 창고로 오고 있다고 합니다. 종을 치려 하였으나 자물쇠가 걸려 있고, 열쇠는 창고 안에 있습니다.',
      3: '안경을 쓴 핍이 도적 열둘이 숲길로 온다고 보고하였습니다. 수염을 기른 사람이 넷, 신발을 짝짝이로 신은 사람이 하나라고 합니다. 아직 한참 먼 곳입니다.',
    }[F('t_pip')] || '핍이 또 종을 쳤습니다. 다들 구름을 보러 나왔는데 이번에는 진짜 도적떼였습니다. 온 마을이 나란히 서서 하늘만 올려다보고 있으니, 도적떼도 덩달아 하늘을 보고 있습니다.'),
    choices: d => {
      const f = F('t_pip') || 1;
      if (f === 3) return [
        sure('길목에 먼저 나가 기다린다', { gold: d.g }, '도적떼가 숲에서 나오자 온 마을이 "신발이 짝짝이시네요" 하고 인사하였다. 도적떼는 부끄러워 자루를 두고 달아났다.'),
        room() > 0
          ? sure('저녁상을 차려 맞이한다', { pop: 2, mood: 4 }, '열두 명이 저녁을 먹었고, 몇은 그대로 눌러앉았다. 짝짝이 신발은 제 짝을 찾았다.', { cost: { food: d.f } })
          : sure('저녁상을 차려 맞이한다', { mood: 8 }, '열두 명이 저녁을 먹고 설거지까지 하고 돌아갔다. 짝짝이 신발은 제 짝을 찾았다.', { cost: { food: d.f } }),
      ];
      return [
        risk(f === 1 ? '다 함께 함성을 지른다' : '냄비를 두드리게 한다', f === 1 ? 0.8 : 0.5,
          [{ mood: 5, gold: nice(d.g * 0.6) }, f === 1 ? '온 마을이 이미 나와 있던 덕에 함성이 산을 울렸다. 도적떼는 자루를 두고 달아났다.' : '냄비 소리가 종보다 우렁찼다. 도적떼는 자루를 두고 달아났고, 마르타네 냄비는 모두 찌그러졌다.'],
          [{ raid: true }, f === 1 ? '함성을 지르자 도적떼도 신이 나서 함께 외쳤다. 외치면서 창고를 털어 갔다.' : '냄비는 많았으나 두드릴 국자가 모자랐다. 도적떼는 창고를 털고 열쇠는 놓고 갔다.']),
        sure('창고 앞에 자루 하나를 내놓는다', { mood: 2 }, '도적떼는 자루를 받고 맥이 빠져 돌아갔다. 핍은 그동안 종 밑에 숨어 있었다.', { cost: { food: d.f }, note: '창고는 무사하다' }),
      ];
    },
    expire() { log('🔔', '핍의 보고에 아무도 답하지 않았다. 도적떼가 창고를 털어 갔다.' + apply({ raid: true }), 'loss'); },
  };
  D.bastian = {
    icon: '🪨', weight: 10,
    data: () => ({ s: amt('stone', 3), g: fee('gold', 2) }),
    title: () => '불만 마흔여덟 가지',
    text: () => '석공 바스티안이 불만을 새긴 석판을 들고 왔습니다. 모두 마흔여덟 가지인데, 마지막 항목은 "석판이 무겁다"입니다. 오는 길에 새긴 모양입니다.',
    choices: d => [
      sure('끝까지 들어 준다', { buff: [B('build', 0.15, 20, '개운한 바스티안'), B('prod', -0.08, 8, '길어진 하소연')] }, '세 시간이 걸렸다. 바스티안은 개운한 얼굴로 돌아가 두 배로 일하며 두 배로 투덜거렸다.'),
      sure('석판만 받아 둔다', { stone: d.s, mood: -3 }, '질 좋은 돌이었다. 마흔여덟 가지 불만은 이제 담장이 되어 영지를 지킨다.'),
      sure('새 망치를 사 준다', { buff: B('build', 0.2, 20, '새 망치') }, '마흔아홉 번째 불만은 "망치가 너무 좋아 헌 망치에게 미안하다"였다.', { cost: { gold: d.g } }),
    ],
  };
  D.lily = {
    icon: '🙋', weight: 10,
    data: () => ({ f: amt('food', 2) }),
    title: () => '릴리의 질문',
    text: () => '아이 릴리가 손을 번쩍 들고 묻습니다. "영주님은 왜 영주님이에요?" 제가 대신 답하려다 세 번 실패하였습니다. 어느새 어른들도 모여 귀를 기울이고 있습니다.',
    choices: d => [
      sure('실은 나도 모른다고 한다', { mood: 6, buff: B('tax', -0.08, 10, '왜요?') }, '솔직해서 좋다는 평이 돌았다. 다만 세금을 낼 때 "왜요?"라고 묻는 사람이 늘었다.'),
      sure('가문의 역사를 들려준다', { mood: -3, buff: B('tax', 0.15, 15, '긴 역사 이야기') }, '두 시간 뒤 깨어 있는 사람은 릴리뿐이었다. 어른들은 또 들을까 봐 세금을 서둘러 냈다.'),
      risk('릴리에게 하루 맡겨 본다', 0.6,
        [{ mood: 3, buff: B('prod', 0.1, 12, '하루 영주 릴리') }, '첫 포고령은 "일한 사람은 칭찬받을 것"이었다. 이상하게도 영지가 평소보다 잘 돌아갔다.'],
        [{ mood: 3, food: -d.f }, '첫 포고령은 "밥보다 후식을 먼저 먹을 것"이었다. 식량 창고가 눈에 띄게 줄었다.']),
    ],
  };
  D.ghost = {
    icon: '👻', weight: 9,
    data: () => ({ f: amt('food', 4), g: amt('gold', 5), w: fee('wood', 1.5) }),
    title: () => '방앗간의 유령',
    text: () => '밤마다 방앗간에서 덜그럭 소리가 납니다. 릴리는 유령이라 하고, 힐다 할멈은 젊을 때 알던 유령이라 합니다. 파수꾼 핍은 어제부터 이불 속에서 근무하고 있습니다.',
    choices: d => [
      risk('직접 들어가 본다', 0.7,
        [{ food: d.f }, '범인은 곡식을 모으던 오소리 가족이었다. 모은 솜씨가 훌륭하여 한 자루는 남겨 주고 나왔다.'],
        [{ mood: -4 }, '밀가루를 뒤집어쓰고 나온 영주를 보고 온 마을이 달아났다. 유령 소문은 더 커졌다.']),
      risk('유령에게 세금을 매긴다', 0.4,
        [{ gold: d.g }, '이튿날 방앗간 문 앞에 금화가 가지런히 놓여 있었다. 아무도 까닭을 묻지 않기로 하였다.'],
        [{}, '유령은 답하지 않았다. 서기 오도는 장부에 "체납"이라고 적었다.', '체납']),
      sure('등불을 넉넉히 단다', { mood: 4 }, '방앗간이 영지에서 가장 밝은 곳이 되었다. 덜그럭 소리는 그대로인데 이제는 다들 정겹다고 한다.', { cost: { wood: d.w } }),
    ],
  };
  D.eggs = {
    icon: '🥚', weight: 9, once: true,
    data: () => ({ g: amt('gold', 2), f: amt('food', 3) }),
    title: () => '달걀의 주인',
    text: () => '앞집 닭이 뒷집 마당에 알을 낳았습니다. 두 집은 달걀을 사이에 두고 사흘째 맞서고 있습니다. 그사이 달걀은 넷으로 늘었고, 닭은 양쪽 모두에게 실망한 눈치입니다.',
    choices: d => [
      sure('닭 주인의 것이다', { gold: d.g, mood: -2 }, '앞집이 고맙다며 세금을 미리 냈다. 뒷집은 담장을 한 뼘 높였다.'),
      sure('마당 주인의 것이다', { food: d.f, mood: -2 }, '뒷집이 고맙다며 달걀 요리를 한 솥 보내왔다. 앞집 닭은 아예 뒷집으로 이사하였다.'),
      sure('깨어날 때까지 기다린다', { next: ['chicks', 540] }, '두 집이 번갈아 알을 지키기로 하였다. 교대할 때마다 어색한 인사가 오갔다.', { note: '알이 깨면 다시 판결한다' }),
    ],
  };
  D.chicks = {
    icon: '🐣', weight: 0,
    data: () => ({ g: fee('gold', 1.5) }),
    title: () => '병아리 셋과 하나',
    text: () => '문제의 달걀이 깨어났습니다. 셋은 병아리이고 하나는 오리입니다. 두 집은 이제 병아리가 아니라 오리를 두고 다툽니다. 서로 자기네를 닮았다고 합니다.',
    choices: d => [
      sure('오리에게 고르게 한다', { mood: 7 }, '오리는 두 집 사이의 담장 위에 자리를 잡았다. 두 집은 담장을 허물고 그 자리에 연못을 팠다.'),
      sure('모두 사들여 성에서 기른다', { buff: B('food', 0.15, 25, '성의 닭장') }, '성의 아침이 부산해졌다. 달걀이 넉넉하니 부엌의 표정이 밝다. 오리는 자기가 닭인 줄 안다.', { cost: { gold: d.g } }),
    ],
  };
  D.taxHoliday = {
    icon: '🎏', weight: 9,
    data: () => ({ g: amt('gold', 2.5) }),
    title: () => '세금 없는 날',
    text: () => `영지민들이 하루만 세금을 쉬게 해 달라고 청합니다. 이름은 이미 '세금 없는 날'로 정하였고, 현수막도 걸었으며, 내년 날짜까지 잡아 두었습니다.`,
    choices: d => [
      sure('온종일 쉬게 한다', { mood: 9, buff: B('tax', -0.15, 12, '세금 없는 날') }, '광장에 노래가 울렸다. 서기 오도도 노래하였다. 오늘은 셈이 틀릴 일이 없기 때문이다.'),
      sure('반나절만 쉬게 한다', { mood: 4, buff: B('tax', -0.08, 8, '세금 없는 반나절') }, '현수막의 글자를 고쳤다. 오후가 되자 다들 유난히 천천히 지갑을 꺼냈다.'),
      sure('올해는 어렵다고 한다', { gold: d.g, mood: -4 }, '현수막은 고이 접어 두었다. 접는 소리가 유난히 컸다.'),
    ],
  };
  D.odo = {
    icon: '📒', weight: 9,
    data: () => ({ g: amt('gold', 3.5) }),
    title: () => '남는 금화',
    text: d => `서기 오도가 하얗게 질려 보고합니다. 금고의 금화가 장부보다 ${fmt(d.g)}닢 많습니다. 모자란 적은 많아도 남은 적은 처음이라 잠을 이루지 못하고 있습니다.`,
    choices: d => [
      risk('금고에 넣어 둔다', 0.7,
        [{ gold: d.g }, '장부의 숫자를 금화에 맞게 고쳤다. 오도는 비로소 잠들었다.'],
        [{ mood: -5 }, '이튿날 마르타가 맡겨 둔 빵값을 찾으러 왔다. 오도는 다시 일어나 앉았다.']),
      sure('주인을 찾는 방을 붙인다', { mood: 5 }, '자기 것이라는 사람이 마흔 명 나타났다. 한스 하나만 "제 것은 아닙니다만" 하고 찾아와, 상으로 그 금화를 받았다.'),
      sure('처음부터 다시 세게 한다', { buff: B('tax', 0.1, 15, '꼼꼼한 장부') }, '다시 세니 딱 맞았다. 지난번에 틀린 것인지 이번에 틀린 것인지는 묻지 않았다.'),
    ],
  };
  D.hans = {
    icon: '👥', weight: 9, when: () => G.pop >= 12,
    data: () => ({ f: fee('food', 2) }),
    title: () => '한스가 너무 많다',
    text: () => '영지에 한스가 여섯 명입니다. 저는 빼고 센 것입니다. 한스를 부르면 여섯 명이 오고, 한스에게 심부름을 시키면 여섯 명이 서로 쳐다봅니다. 어제는 한스 앞으로 온 편지를 여섯이 돌려 읽었습니다.',
    choices: d => [
      sure('번호를 붙인다', { mood: -3, buff: B('prod', 0.1, 15, '번호 붙은 한스들') }, '한스 1번부터 6번까지 정하였다. 일은 빨라졌으나 6번 한스가 내내 시무룩하다.'),
      sure('별명을 지어 준다', { mood: 5, buff: B('prod', -0.06, 8, '별명 짓기') }, '긴 한스, 졸린 한스, 웃는 한스, 옆집 한스, 그 옆집 한스. 하나는 끝내 정하지 못해 그냥 한스다.'),
      sure('한스 공사단을 꾸린다', { buff: B('build', 0.2, 20, '한스 공사단') }, '누구를 불러도 여섯 명이 달려오니 공사가 이보다 빠를 수 없었다.', { cost: { food: d.f } }),
    ],
  };
  D.troupe = {
    icon: '🎭', weight: 9,
    data: () => ({ g: fee('gold', 1.5), r: amt('gold', 2.5) }),
    title: () => '유랑 극단',
    text: () => '유랑 극단이 영주님의 이야기를 무대에 올리겠다고 합니다. 제목은 "결재를 미루는 영주"입니다. 극단은 어디까지나 지어낸 이야기라고 합니다.',
    choices: d => [
      sure('그대로 올리게 한다', { mood: 8, buff: B('tax', -0.1, 10, '웃느라 늦은 세금') }, '객석이 배를 잡고 웃었다. 영주도 웃었다. 결재는 하루 더 미루어졌다.'),
      risk('대본을 고치게 한다', 0.6,
        [{ mood: 4, buff: B('tax', 0.12, 15, '결재가 빠른 영주') }, '제목이 "결재가 빠른 영주"로 바뀌었다. 감동한 관객들이 서둘러 세금을 냈다.'],
        [{ mood: -3 }, '영주의 대사가 넉 장씩 늘어났다. 공연은 자정을 넘겼고, 끝까지 본 사람은 영주뿐이었다.'], { cost: { gold: d.g } }),
      sure('자릿세를 받는다', { gold: d.r, mood: -2 }, '극단은 자릿세를 내고 "자릿세를 받는 영주"라는 새 연극을 시작하였다.'),
    ],
  };
  D.duel = {
    icon: '🥣', weight: 8,
    data: () => ({ g: amt('gold', 5), f: fee('food', 1.5) }),
    title: () => '젊은 기사의 도전장',
    text: () => '이웃 영지의 젊은 기사가 실력을 겨루자고 합니다. 종목은 이쪽이 고를 수 있습니다. 목록에는 시 짓기와 수프 빨리 먹기가 있고, 나머지는 비에 젖어 읽을 수 없습니다.',
    choices: d => [
      risk('시로 겨룬다', 0.4,
        [{ gold: d.g, mood: 3 }, '영주의 시에 기사가 눈물을 흘렸다. 감동인지 고통인지는 밝히지 않고 상금을 내놓았다.'],
        [{ mood: -3 }, '두 번째 연에서 청중이 모두 돌아갔다. 기사는 예의 바르게 끝까지 남아 이겼다.']),
      risk('수프 빨리 먹기로 겨룬다', 0.7,
        [{ gold: nice(d.g * 0.8) }, '영주가 그릇째 들이켜는 묘수로 이겼다. 기사는 상금을 내고 조리법을 물었다.'],
        [{ mood: 2 }, '기사가 이겼다. 다만 이틀 동안 일어나지 못하였으니 비긴 셈이다.'], { cost: { food: d.f } }),
      sure('악수로 대신한다', { mood: 2 }, '서로 먼저 손을 놓지 않아 악수가 곧 승부가 되었다. 해 질 녘에 비겼다.'),
    ],
  };
  D.knee = {
    icon: '🌧️', weight: 9,
    data: () => ({ w: fee('wood', 1.5), f: amt('food', 3) }),
    title: () => '힐다 할멈의 무릎',
    text: () => '힐다 할멈의 왼쪽 무릎이 쑤신답니다. 오늘 밤 큰비가 온다는 뜻입니다. 다만 오른쪽 무릎은 생각이 다르다고 합니다.',
    choices: d => [
      sure('왼쪽 무릎을 믿는다', { mood: 4 }, '판자를 대어 곡식을 모두 덮었다. 비가 왔는지는 중요하지 않다. 할멈이 온종일 흐뭇해하였다.', { cost: { wood: d.w }, note: '비가 와도 안전하다' }),
      risk('오른쪽 무릎을 믿는다', 0.5,
        [{ buff: B('food', 0.12, 15, '맑은 하늘') }, '밤새 별이 총총하였다. 왼쪽 무릎은 끝내 사과하지 않았다.'],
        [{ food: -d.f }, '큰비가 쏟아져 곡식이 젖었다. 할멈은 아무 말 없이 왼쪽 무릎만 두드렸다.']),
    ],
  };
  D.chimney = {
    icon: '🏠', weight: 9,
    data: () => ({ f: fee('food', 1.5), s: amt('stone', 2.5) }),
    title: () => '굴뚝에 낀 한스',
    text: () => '굴뚝을 청소하던 한스가 굴뚝에 끼었습니다. 본인은 전망이 좋아 괜찮다고 하지만, 그 집은 이틀째 찬밥을 먹고 있습니다.',
    choices: d => [
      sure('버터를 바른다', { mood: 5 }, '한스가 소리도 없이 미끄러져 나왔다. 고소한 냄새에 온 마을 고양이가 한스를 따라다닌다.', { cost: { food: d.f } }),
      sure('굴뚝을 헌다', { stone: d.s, mood: -3 }, '한스를 꺼내고 벽돌도 거두었다. 집주인은 하늘이 잘 보인다고만 하였다.'),
      risk('밑에서 밀어 올린다', 0.5,
        [{ mood: 7 }, '한스가 시원하게 솟아올라 건초 더미에 내려앉았다. 아이들이 줄을 서기 시작하였다.'],
        [{ buff: B('prod', -0.08, 8, '굴뚝 속의 두 사람') }, '밀던 사람도 끼었다. 이제 둘 다 전망이 좋다고 한다. 꺼내는 데 한나절이 걸렸다.']),
    ],
  };
  D.loan = {
    icon: '🌾', weight: 9, when: () => !F('t_loan'),
    data: () => ({ f: fee('food', 3) }),
    title: () => '이웃 마을의 부탁',
    text: d => `이웃 마을에서 식량 ${fmt(d.f)}만큼을 빌리러 왔습니다. 꼭 갚겠다고 세 번 말하였는데, 세 번째에는 목소리가 조금 작아졌습니다.`,
    choices: d => [
      sure('흔쾌히 빌려준다', { mood: 3, flag: ['t_loan', 1], next: ['loanBack', 540, { n: d.f, kind: 1 }] }, '이웃들은 몇 번이나 고개를 숙이고 돌아갔다. 네 번째 "꼭 갚겠습니다"는 다시 우렁찼다.', { cost: { food: d.f }, note: '나중에 갚으러 온다' }),
      sure('문서를 쓰고 빌려준다', { mood: -2, flag: ['t_loan', 1], next: ['loanBack', 540, { n: d.f, kind: 2 }] }, '서기 오도가 문서를 석 장 썼다. 석 장의 숫자가 모두 달라 가장 큰 쪽으로 정하였다.', { cost: { food: d.f }, note: '나중에 이자까지 받는다' }),
      sure('우리도 빠듯하다고 한다', { mood: -4 }, '이웃들은 이해한다고 하였다. 때마침 마르타네 빵 냄새가 온 들판에 퍼졌다.'),
    ],
  };
  D.loanBack = {
    icon: '🤝', weight: 0,
    data: () => ({ n: fee('food', 3), kind: 1 }),
    title: () => '갚으러 온 이웃',
    text: d => (d.kind === 2
      ? '이웃 마을이 문서대로 식량을 갚으러 왔습니다. 이자는 치즈로 가져왔습니다. 문서에 치즈라는 말은 없으나, 치즈는 안 된다는 말도 없습니다.'
      : '이웃 마을 사람들이 정말로 식량을 갚으러 왔습니다. 곡식 자루 옆에 튼튼한 청년 넷이 서서, 고마운 마음에 일손을 보태도 좋다고 합니다.'),
    choices: d => (d.kind === 2 ? [
      sure('치즈까지 받는다', { food: nice(d.n * 1.9), mood: -2, flag: ['t_loan', 0] }, '문서대로 모두 받았다. 치즈가 문서보다 두꺼웠다.'),
      sure('이자는 돌려보낸다', { food: nice(d.n * 1.1), mood: 6, flag: ['t_loan', 0] }, '치즈를 돌려주자 이웃들이 웃으며 한 덩이를 잘라 두고 갔다.'),
    ] : [
      sure('곡식으로 받는다', { food: nice(d.n * 1.5), flag: ['t_loan', 0] }, '빌려준 것보다 자루가 묵직하였다. 바닥에 말린 사과가 숨어 있었다.'),
      sure('일손으로 받는다', { buff: B('build', 0.2, 25, '이웃의 일손'), flag: ['t_loan', 0] }, '청년 넷이 소매를 걷었다. 바스티안이 투덜거릴 틈이 없다고 투덜거렸다.'),
      sure('잊으라고 한다', { mood: 9, flag: ['t_loan', 0] }, '이웃들이 돌아가 이 이야기를 온 고을에 퍼뜨렸다. 이야기 속의 식량은 벌써 열 배가 되었다.'),
    ]),
    late: [d => ({ food: d.n, flag: ['t_loan', 0] }), '맞이하는 이가 없자 이웃들은 빌려 간 만큼을 창고 앞에 쌓아 두고 돌아갔다.'],
  };
  D.chest = {
    icon: '🧰', weight: 8,
    data: () => ({ c: fee('gold', 1.5), g: amt('gold', 5), s: amt('gold', 2) }),
    title: () => '밭에서 나온 상자',
    text: () => '농부가 밭을 갈다 잠긴 상자를 캐냈습니다. 흔들면 짤랑 소리가 납니다. 온 마을이 한 번씩 흔들어 보느라 아직 아무도 열지 못하였습니다.',
    choices: d => [
      risk('열쇠공을 부른다', 0.8,
        [{ gold: d.g }, '열쇠공이 눈을 감고 상자를 열었다. 안에는 옛 금화가 반듯하게 쌓여 있었다.'],
        [{ mood: 4 }, '안에는 방울 하나와 "속았지"라는 쪽지가 들어 있었다. 온 마을이 이틀을 웃었다.'], { cost: { gold: d.c } }),
      risk('바스티안에게 맡긴다', 0.5,
        [{ gold: d.g }, '바스티안이 투덜거리며 망치로 한 번 두드리자 상자가 얌전히 열렸다.'],
        [{}, '상자는 열렸다기보다 사라졌다. 바스티안은 요즘 상자가 약하다고 투덜거렸다.']),
      sure('닫힌 채로 판다', { gold: d.s }, '산 사람도 흔들어 보며 돌아갔다. 멀리서 짤랑 소리가 오래 들렸다.'),
    ],
  };
  D.geese = {
    icon: '🪿', weight: 9, when: () => !F('t_geese'),
    data: () => ({ c: fee('food', 1.5), f: amt('food', 4), g: amt('gold', 1.5) }),
    title: () => '거위들의 행진',
    text: () => '거위 서른 마리가 줄을 맞춰 영지로 들어왔습니다. 주인은 보이지 않고, 대장 거위가 성문 앞에서 허가를 기다리고 있습니다. 규율은 저희보다 낫습니다.',
    choices: d => [
      sure('경비대로 고용한다', { flag: ['t_geese', 1] }, '거위들이 그날 밤부터 순찰을 돌았다. 핍은 든든하다고 하면서도 거위를 피해 다닌다.', { cost: { food: d.c }, note: '도적떼가 오면 나선다' }),
      sure('재워 주고 알을 받는다', { food: d.f, mood: -2 }, '숙박비는 알로 받았다. 다만 거위들은 새벽 네 시에 점호를 하였다.'),
      sure('주인을 찾아 준다', { gold: d.g, mood: 2 }, '주인은 거위들이 휴가를 간 줄 알았다고 한다. 거위들은 줄을 맞춰 돌아갔다.'),
    ],
  };
  D.soup = {
    icon: '🥕', weight: 9,
    data: () => ({ f: fee('food', 2) }),
    title: () => '양파냐 당근이냐',
    text: () => '수프에 양파를 먼저 넣느냐 당근을 먼저 넣느냐로 영지가 둘로 갈라졌습니다. 양파 쪽은 울면서 주장하고, 당근 쪽은 밤에도 앞이 잘 보인다고 주장합니다.',
    choices: d => [
      sure('양파가 먼저다', { mood: -3, buff: B('food', 0.12, 15, '양파의 승리') }, '양파 쪽이 기쁨의 눈물을 흘리며 밭으로 달려갔다. 어쩌면 그냥 양파 때문이었다.'),
      sure('당근이 먼저다', { mood: -3, buff: B('wood', 0.12, 15, '당근의 승리') }, '당근 쪽이 밤눈을 뽐내느라 해가 지고도 나무를 베었다.'),
      sure('한꺼번에 넣어 대접한다', { mood: 7 }, '양쪽 모두 그런 법이 어디 있느냐고 외쳤다. 덕분에 한편이 되어 솥을 바닥까지 비웠다.', { cost: { food: d.f } }),
    ],
  };
  D.tower = {
    icon: '🗼', weight: 8,
    data: () => ({ w: amt('wood', 3), c: fee('wood', 2) }),
    title: () => '핍의 전근 신청',
    text: () => '파수꾼 핍이 전근을 신청하였습니다. 사유는 "망루가 높음"입니다. 희망 근무지는 "높지 않은 망루"입니다.',
    choices: d => [
      sure('망루를 반으로 낮춘다', { wood: d.w, buff: B('tax', -0.08, 10, '낮은 망루') }, '핍이 몹시 만족해하였다. 이제 담장 너머가 보이지 않으니 무서운 것도 보이지 않는다.'),
      sure('릴리를 말벗으로 붙인다', { mood: 5, buff: B('prod', -0.06, 8, '구름 이름 짓기') }, '둘이 구름마다 이름을 지었다. 다들 자기 이름이 붙은 구름을 보러 나오느라 일이 조금 밀렸다.'),
      sure('튼튼한 난간을 달아 준다', { mood: 2, buff: B('tax', 0.1, 15, '든든한 망루') }, '핍이 난간을 꼭 붙들고 근무한다. 멀리서 보면 무척 늠름하여 영지의 위신이 섰다.', { cost: { wood: d.c } }),
    ],
  };
  D.wedding = {
    icon: '💐', weight: 9, when: () => G.pop >= 8,
    data: () => ({ g: amt('gold', 3), f: fee('food', 2.5) }),
    title: () => '한스와 로자의 결혼식',
    text: () => '한스와 로자가 결혼합니다. 문제는 그날이 세금 걷는 날과 겹친다는 것입니다. 로자는 날짜를 바꾸어도 좋다고 하였습니다. 세금 쪽을 말입니다.',
    choices: d => [
      sure('세금 날을 미룬다', { mood: 7, buff: B('tax', -0.1, 10, '미뤄진 세금 날') }, '다들 꽃을 들고 모였다. 신랑 자리에 한스가 여섯 명 서 있어 잠시 혼란이 있었다.'),
      sure('커다란 케이크를 보낸다', { mood: 5, buff: B('grow', 0.25, 25, '들뜬 마을') }, '케이크가 너무 커서 식장 벽을 잠시 떼어 냈다. 하객들이 이 마을에 살고 싶다고 하였다.', { cost: { food: d.f } }),
      sure('세금부터 걷는다', { gold: d.g, mood: -5 }, '하객 전원이 세금을 내고 입장하였다. 축가는 조금 느렸다.'),
    ],
  };
  D.graffiti = {
    icon: '🖍️', weight: 9,
    data: () => ({ g: fee('gold', 1.5) }),
    title: () => '성벽의 낙서',
    text: () => '성벽에 "영주님은 잠꾸러기"라는 낙서가 생겼습니다. 살펴보니 맞춤법이 완벽하고, 글씨가 아름다우며, 내용도 사실입니다.',
    choices: d => [
      sure('지우게 한다', { mood: -3, buff: B('tax', 0.1, 10, '엄한 영주') }, '깨끗이 지웠다. 이튿날 같은 자리에 "주무시는 동안 지우셨네요"라고 적혀 있었다.'),
      sure('명필을 찾아 상을 준다', { mood: 2, buff: B('tax', 0.12, 20, '아름다운 간판') }, '마르타네 막내였다. 가게 간판을 모두 새로 쓰게 하였더니 손님들이 글씨를 보러 온다.', { cost: { gold: d.g } }),
      risk('밑에 답글을 단다', 0.6,
        [{ mood: 7 }, '"졸려서 그렇다"라고 적었다. 너도나도 답글을 달아 성벽이 사랑방이 되었다.'],
        [{ mood: -2 }, '영주의 답글에서 맞춤법이 세 군데 틀렸다. 누군가 붉은 분필로 고쳐 놓았다.']),
    ],
  };
  D.hermit = {
    icon: '⛰️', weight: 8, once: true,
    data: () => ({ f: fee('food', 1.5), g: amt('gold', 2.5) }),
    title: () => '심심한 은둔자',
    text: () => '언덕 위의 은둔자가 항의하러 내려왔습니다. 세상을 등지고 십 년을 살았는데, 그동안 아무도 말리러 오지 않았다는 것입니다.',
    choices: d => [
      sure('내려와 살라고 한다', { pop: 1, mood: 3 }, '은둔자는 세 번 사양하고 네 번째에 고개를 끄덕였다. 짐은 이미 문밖에 다 싸여 있었다.', { cost: { food: d.f }, need: () => room() > 0, why: '민가에 빈자리가 없음' }),
      sure('다 함께 말리러 간다', { mood: 6, buff: B('prod', -0.08, 8, '언덕 나들이') }, '다 같이 언덕에 올라 "가지 마시오"라고 외쳤다. 은둔자가 몹시 흡족해하였다. 도시락도 맛있었다.'),
      sure('더 열심히 등지라고 한다', { gold: d.g, mood: -2 }, '은둔자는 "나를 알아주는 분은 처음"이라며 십 년 모은 금화를 맡기고 올라갔다.'),
    ],
  };
  D.choir = {
    icon: '🎶', weight: 8,
    data: () => ({ g: amt('gold', 3), c: fee('gold', 2) }),
    title: () => '열 가지 노래 합창단',
    text: () => '영지 합창단이 광장에서 공연하겠다고 합니다. 단원 열 명이 저마다 다른 노래를 연습해 왔고, 저마다 나머지 아홉이 틀렸다고 믿고 있습니다.',
    choices: d => [
      sure('공연을 허락한다', { mood: 6, buff: B('tax', -0.08, 10, '열 가지 노래') }, '공연은 성황이었다. 세금을 걷던 오도는 뜻밖의 볼일이 생겨 일찍 돌아갔다.'),
      sure('귀마개를 만들어 판다', { gold: d.g, mood: -3 }, '귀마개가 모두 팔렸다. 단원들도 하나씩 사 갔는데, 옆 사람 노래가 시끄러워서라고 한다.'),
      risk('지휘자를 모셔 온다', 0.7,
        [{ mood: 10 }, '지휘자가 열 가지 노래를 하나로 엮었다. 바스티안이 눈에 돌가루가 들어갔다며 눈물을 닦았다.'],
        [{ mood: 2 }, '지휘자는 이틀 만에 네 박자로 쓴 사직서를 냈다. 단원들이 그 사직서를 열 가지 가락으로 불렀다.'], { cost: { gold: d.c } }),
    ],
  };

  // =====================================================
  //  계절
  // =====================================================
  D.sneeze = {
    icon: '🌸', weight: 14, when: () => season() === 'spring',
    data: () => ({ g: amt('gold', 2.5), c: fee('gold', 1.5) }),
    title: () => '온 영지의 재채기',
    text: () => '꽃가루 때문에 온 영지가 재채기를 합니다. 핍의 재채기에 종이 울려 오늘만 두 번 대피하였습니다. 두 번째에는 숲속의 도적떼도 함께 대피하였다고 합니다.',
    choices: d => [
      sure('하루 푹 쉬게 한다', { mood: 6, buff: B('prod', -0.1, 8, '꽃가루 휴일') }, '다들 창문을 닫고 푹 쉬었다. 저녁에는 집집마다 재채기로 인사를 나누었다.'),
      sure('손수건을 나눠 준다', { buff: B('prod', 0.12, 15, '손수건 부대') }, '집집마다 손수건이 돌아갔다. 릴리는 손수건으로 망토를 만들어 입었다.', { cost: { gold: d.c } }),
      sure('꽃을 꺾어 장에 내놓는다', { gold: d.g, mood: -3 }, '꽃은 잘 팔렸고 재채기는 이웃 마을로 옮겨 갔다. 들판이 조금 허전해졌다.'),
    ],
  };
  D.springClean = {
    icon: '🧹', weight: 14, when: () => season() === 'spring',
    data: () => ({ w: amt('wood', 4), s: amt('stone', 3) }),
    title: () => '아무도 모르는 문',
    text: () => '봄맞이 청소를 하다 창고 뒤에서 아무도 모르는 문을 찾았습니다. "열지 마시오. 지난번에 후회함."이라고 적혀 있습니다. 제 글씨입니다만, 저는 기억이 없습니다.',
    choices: d => [
      risk('문을 연다', 0.6,
        [{ wood: d.w, stone: d.s }, '지난해에 "내년에 치우자"며 넣어 둔 자재가 가득하였다. 후회한 까닭은 치울 양이었다.'],
        [{ mood: -3, buff: B('prod', -0.08, 8, '묵은 양배추 냄새') }, '삼 년 묵은 양배추절임이 나왔다. 창고 둘레 스무 걸음이 출입 금지가 되었다.']),
      sure('글씨를 믿는다', { mood: 3 }, '문에 한 줄을 더 적어 두었다. "이번에는 참았음." 다들 현명한 판단이라고 하였다.'),
    ],
  };
  D.bees = {
    icon: '🐝', weight: 12, when: () => season() === 'spring' || season() === 'summer',
    data: () => ({ w: fee('wood', 1.5), g: amt('gold', 5) }),
    title: () => '벌들의 이사',
    text: () => '벌떼가 영주님의 의자에 집을 지었습니다. 주인이 있는 의자라고 설명하였으나, 벌들은 앉은 쪽이 임자라는 태도입니다.',
    choices: d => [
      sure('의자를 내준다', { buff: [B('food', 0.15, 20, '의자 위의 꿀벌'), B('build', -0.08, 10, '서서 하는 결재')] }, '벌들이 밭의 꽃마다 부지런히 드나든다. 영주는 오늘도 서서 결재하고 있다.'),
      risk('벌통으로 모신다', 0.7,
        [{ gold: d.g }, '벌들이 새 벌통을 둘러보고 만족하였다. 첫 꿀이 장에서 비싸게 팔렸다.'],
        [{ mood: 5 }, '영주가 연못까지 쉬지 않고 달렸다. 영지 최고 기록이었고, 온 마을이 박수를 쳤다.'], { cost: { wood: d.w } }),
    ],
  };
  D.swim = {
    icon: '🏞️', weight: 14, when: () => season() === 'summer',
    data: () => ({ f: amt('food', 3) }),
    title: () => '강가의 오후',
    text: () => '날이 너무 더워 영지민들이 반나절만 강에서 놀게 해 달라고 청합니다. 대표로 온 석공 바스티안은 벌써 바지를 걷고 있습니다. 머리는 왜 젖어 있느냐고 물으니 비가 왔다고 합니다.',
    choices: d => [
      sure('모두 강으로 보낸다', { mood: 8, buff: B('prod', -0.12, 10, '강가의 오후') }, '강가가 웃음소리로 떠들썩하였다. 바스티안은 물이 차갑다고 투덜거리며 가장 늦게 나왔다.'),
      sure('일부터 마치라고 한다', { mood: -4, buff: B('prod', 0.12, 10, '서둘러 끝낸 일') }, '모두 무서운 속도로 일을 마쳤다. 강에 도착하니 해가 져 있었다.'),
      risk('영주가 앞장선다', 0.5,
        [{ mood: 9, food: d.f }, '영주가 뛰어들자 놀란 물고기들이 강둑으로 튀어 올랐다. 그날 저녁은 생선구이였다.'],
        [{ mood: -3 }, '영주가 뛰어들자 강물이 넘쳐 널어 둔 빨래가 모두 떠내려갔다. 다들 말없이 빨래를 쫓았다.']),
    ],
  };
  D.rooster = {
    icon: '🐓', weight: 12, when: () => season() === 'summer',
    data: () => ({ w: fee('wood', 1.5) }),
    title: () => '밤낮이 바뀐 수탉',
    text: () => '더위를 먹은 수탉이 한밤중에 웁니다. 농부들이 그 소리에 일어나 새벽 두 시부터 밭을 갈고 있습니다. 부지런해진 것은 좋으나 눈을 뜬 사람이 없습니다.',
    choices: d => [
      sure('그대로 둔다', { mood: -4, buff: B('food', 0.18, 12, '한밤의 밭일') }, '밭은 두 배로 갈렸다. 이랑이 모두 동그랗다.'),
      sure('수탉에게 그늘을 지어 준다', { mood: 5 }, '정신이 든 수탉이 아침에 울었다. 온 마을이 일어나 손뼉을 치고 다시 누웠다.', { cost: { wood: d.w } }),
      risk('핍이 대신 울게 한다', 0.5,
        [{ mood: 5, buff: B('prod', 0.08, 10, '핍의 아침 인사') }, '핍의 목청이 뜻밖에 훌륭하였다. 수탉이 옆에서 배우고 있다.'],
        [{ buff: B('prod', -0.08, 8, '단체 늦잠') }, '핍은 어두우면 무섭다며 해가 중천에 뜬 뒤에야 울었다. 닭까지 늦잠을 잤다.']),
    ],
  };
  D.fish = {
    icon: '🎣', weight: 9, when: () => season() !== 'winter',
    data: () => ({ w: fee('wood', 1.5), f: amt('food', 6), g: amt('gold', 1.5) }),
    title: () => '놓친 물고기',
    text: () => '어부가 집채만 한 물고기를 놓쳤다고 합니다. 어제는 수레만 하였고 그제는 팔뚝만 하였습니다. 놓친 뒤로도 쉬지 않고 자라는 모양입니다.',
    choices: d => [
      risk('큰 그물을 내준다', 0.5,
        [{ food: d.f }, '정말로 커다란 물고기가 올라왔다. 집채만 하지는 않았으나 개집만은 하였다.'],
        [{ mood: 3 }, '그물에는 어부의 장화 한 짝만 걸렸다. 어부는 장화도 조금 자란 것 같다고 하였다.'], { cost: { wood: d.w } }),
      sure('전설로 남겨 둔다', { gold: d.g, mood: 2 }, '구경 온 사람들이 강가에서 밥을 사 먹고 갔다. 이야기 속의 물고기는 이제 산만 하다.'),
    ],
  };
  D.potato = {
    icon: '🥔', weight: 12, when: () => season() === 'summer' || season() === 'autumn',
    data: () => ({ g: amt('gold', 3), f: amt('food', 3), c: fee('food', 1), r: amt('gold', 6) }),
    title: () => '영주님을 닮은 감자',
    text: () => '밭에서 영주님을 꼭 닮은 감자가 나왔습니다. 제가 보기에도 닮았습니다. 특히 결재를 미루실 때의 표정이 그렇습니다.',
    choices: d => [
      sure('광장에 전시한다', { gold: d.g, buff: B('prod', -0.08, 8, '감자 구경') }, '구경꾼이 몰려 일손이 잠시 멈추었다. 감자 앞에서 고개를 숙이는 사람도 있었다.'),
      sure('수프에 넣는다', { food: d.f, mood: -2 }, '맛은 좋았다. 다만 먹는 동안 아무도 영주와 눈을 마주치지 못하였다.'),
      risk('왕도에 초상화로 보낸다', 0.5,
        [{ gold: d.r }, '왕도에서 초상화 값을 치러 주었다. 감자라고 분명히 적었는데도 그러하였다.'],
        [{ mood: 3 }, '왕도에서 답장이 왔다. "맛있었음." 다들 이 편지를 돌려 읽으며 웃었다.'], { cost: { food: d.c } }),
    ],
  };
  D.harvest = {
    icon: '🌾', weight: 16, when: () => season() === 'autumn',
    data: () => ({ big: fee('food', 4), small: fee('food', 1.5), f: amt('food', 3) }),
    title: () => '추수 잔치',
    text: () => '곡식을 거두었으니 잔치를 열자는 청이 올라왔습니다. 마르타는 이미 반죽을 시작하였고, 한스들은 탁자를 날랐습니다. 허락은 나중에 받기로 한 모양입니다.',
    choices: d => [
      sure('크게 연다', { mood: 10, buff: B('tax', 0.2, 20, '추수 잔치') }, '이웃 마을에서도 손님이 왔다. 핍이 신나게 춤을 추었는데, 알고 보니 등에 벌이 들어간 것이었다.', { cost: { food: d.big } }),
      sure('조촐하게 연다', { mood: 4 }, '탁자 하나에 온 영지가 둘러앉았다. 팔꿈치가 부딪혀 더 정다웠다.', { cost: { food: d.small } }),
      sure('겨울을 대비하자고 한다', { food: d.f, mood: -5 }, '반죽은 말린 빵이 되어 창고로 갔다. 한스들이 탁자를 도로 날랐다. 아주 천천히.'),
    ],
  };
  D.leaves = {
    icon: '🍂', weight: 13, when: () => season() === 'autumn',
    data: () => ({ c: fee('gold', 1) }),
    title: () => '낙엽 소송',
    text: () => '옆집 나무의 낙엽이 자기 마당에 떨어진다는 소송이 열두 건 들어왔습니다. 열두 집이 모두 서로의 옆집이라, 고소한 사람과 고소당한 사람이 똑같습니다.',
    choices: d => [
      sure('각자 자기 마당을 쓸게 한다', { mood: -2, buff: B('prod', 0.08, 12, '깨끗한 마당') }, '열두 집이 한꺼번에 비질을 하였다. 낙엽은 옆집에서 옆집으로 한 바퀴를 돌아 제자리로 왔다.'),
      sure('모아서 거름을 만든다', { buff: [B('food', 0.15, 20, '낙엽 거름'), B('build', -0.08, 8, '낙엽 나르기')] }, '낙엽을 밭으로 날랐다. 소송 서류도 함께 묻었더니 밭이 기름지다.'),
      sure('높이 쌓아 놀게 한다', { mood: 7 }, '원고와 피고가 손을 잡고 낙엽 더미로 뛰어들었다. 빗자루는 여럿 부러졌다.', { cost: { gold: d.c } }),
    ],
  };
  D.snowball = {
    icon: '⛄', weight: 14, when: () => season() === 'winter',
    data: () => ({ f: fee('food', 1.5), g: amt('gold', 2) }),
    title: () => '눈싸움 도전장',
    text: () => '아이들이 정식 도전장을 보내왔습니다. 사유는 "심심해서"이고, 시각은 "간식 먹고 나서"입니다. 총대장 릴리의 손도장이 찍혀 있습니다. 잼으로 찍었습니다.',
    choices: d => [
      risk('정정당당히 맞선다', 0.4,
        [{ mood: 5, buff: B('prod', 0.1, 12, '눈싸움 승리') }, '영주 편이 이겼다. 아이들은 다시 겨루자며 간식을 두 배로 먹기 시작하였다.'],
        [{ mood: 4, buff: B('prod', -0.08, 8, '눈싸움 구경') }, '영주는 눈사람이 되어 졌다. 온 마을이 구경하느라 일손을 놓았다.']),
      sure('간식을 보내 화해한다', { mood: 6 }, '아이들이 간식을 받고 악수를 청하였다. 악수한 손에 눈덩이가 있었다.', { cost: { food: d.f } }),
      sure('일이 밀렸다고 답한다', { gold: d.g, mood: -4 }, '밀린 장부를 정리하였다. 창밖에서 눈덩이가 하나 날아와 결재 도장 옆에 떨어졌다.'),
    ],
  };
  D.socks = {
    icon: '🧦', weight: 13, when: () => season() === 'winter',
    data: () => ({ g: amt('gold', 3), c: fee('gold', 2.5) }),
    title: () => '사라진 양말 한 짝',
    text: () => '집집마다 양말이 꼭 한 짝씩 사라졌습니다. 본 사람은 없고, 다들 한쪽 발만 시립니다. 저도 그렇습니다.',
    choices: d => [
      risk('샅샅이 찾아본다', 0.6,
        [{ gold: d.g, mood: 3 }, '릴리의 다락에서 양말 인형 부대가 발견되었다. 전시회를 열고 구경값을 받았다.'],
        [{ buff: B('prod', -0.08, 8, '양말 수색') }, '하루를 뒤졌으나 양말은 없고 장갑 한 짝이 더 사라졌다.']),
      sure('짝짝이 양말의 날로 정한다', { mood: 6, buff: B('tax', -0.08, 10, '짝짝이 양말의 날') }, '줄무늬와 물방울무늬가 나란히 거리를 걸었다. 다들 까닭은 몰라도 즐거워하였다.'),
      sure('새 양말을 나눠 준다', { buff: B('prod', 0.14, 20, '따뜻한 발') }, '발이 따뜻하니 걸음이 빨라졌다. 이튿날 새 양말도 한 짝씩 사라졌다.', { cost: { gold: d.c } }),
    ],
  };
  D.snowLord = {
    icon: '☃️', weight: 13, when: () => season() === 'winter',
    data: () => ({ g: amt('gold', 1.5) }),
    title: () => '영주님을 닮은 눈사람',
    text: () => '광장에 영주님을 닮은 눈사람이 생겼습니다. 영지민들이 눈사람에게 먼저 허락을 받으러 가기 시작하였습니다. 말을 끝까지 들어 준다고 합니다.',
    choices: d => [
      sure('부영주로 임명한다', { gold: -d.g, buff: B('build', 0.18, 15, '부영주 눈사람') }, '눈사람은 반대하는 법이 없어 공사가 빨라졌다. 지출에도 반대하지 않았다.'),
      risk('나란히 서서 겨룬다', 0.5,
        [{ mood: 9 }, '영주가 눈사람보다 오래 서 있었다. 코에 고드름이 달린 채 박수를 받았다.'],
        [{ mood: 3, buff: B('prod', -0.06, 8, '영주의 코감기') }, '눈사람이 이겼다. 영주는 코감기를, 눈사람은 목도리를 얻었다.']),
      sure('볕이 드는 곳으로 옮긴다', { mood: -4, buff: B('tax', 0.1, 12, '하나뿐인 영주') }, '눈사람은 이틀 만에 물러났다. 당근은 지금도 그 자리에 놓여 있다.'),
    ],
  };

  // =====================================================
  //  건물
  // =====================================================
  D.scarecrow = {
    icon: '🎩', weight: 8, when: () => lvl('farm') >= 2 && season() !== 'winter',
    data: () => ({ g: fee('gold', 2.5) }),
    title: () => '허수아비의 옷차림',
    text: () => '허수아비가 영주님보다 옷을 잘 입는다는 소문이 돕니다. 둘을 나란히 세워 보자는 의견까지 나왔습니다. 제 생각에는 세우지 않는 편이 좋겠습니다.',
    choices: d => [
      sure('새 옷을 맞춘다', { mood: 2, buff: B('tax', 0.14, 20, '새 옷 입은 영주') }, '재단사가 치수를 재며 여러 번 한숨을 쉬었다. 옷은 훌륭하였고, 허수아비는 말이 없었다.', { cost: { gold: d.g } }),
      sure('허수아비와 옷을 바꿔 입는다', { mood: 6, buff: B('food', -0.1, 10, '으스대는 까마귀') }, '까마귀들이 허수아비에게는 인사를 하고, 영주의 어깨에는 앉았다.'),
      risk('나란히 서 본다', 0.3,
        [{ mood: 4, buff: B('tax', 0.12, 15, '한 표 차의 승리') }, '투표 결과 한 표 차로 영주가 이겼다. 그 한 표를 누가 던졌는지는 묻지 않았다.'],
        [{ mood: 2, buff: B('tax', -0.08, 10, '허수아비의 승리') }, '아홉 표 차로 허수아비가 이겼다. 허수아비는 소감을 사양하였다.']),
    ],
  };
  D.oak = {
    icon: '🌳', weight: 10, once: true, when: () => lvl('lumber') >= 2,
    data: () => ({ w: amt('wood', 6), c: fee('wood', 1.5) }),
    title: () => '할아버지 나무',
    text: () => '나무꾼들이 삼백 년 된 참나무 앞에서 도끼를 내려놓았습니다. 그늘에서 낮잠을 자다 정이 들었다고 합니다. 이름은 "할아버지"이고, 인사 없이 지나가면 혼내는 사람도 생겼습니다.',
    choices: d => [
      sure('그래도 벤다', { wood: d.w, mood: -6 }, '목재는 훌륭하였다. 나무꾼들은 그날부터 묘목 백 그루를 심고 모두 "손자"라 불렀다.'),
      sure('그대로 둔다', { mood: 5, buff: B('wood', -0.08, 8, '나무 그늘 낮잠') }, '나무꾼들이 기뻐하며 할아버지에게 소식을 전하러 갔다. 전하고 나서 낮잠도 잤다.'),
      sure('그늘에 의자를 놓는다', { mood: 2, next: ['oakShade', 600] }, '의자 여섯 개를 놓았다. 첫날부터 자리가 없었다.', { cost: { wood: d.c }, note: '소문이 날지도 모른다' }),
    ],
  };
  D.oakShade = {
    icon: '🪑', weight: 0,
    data: () => ({ g: amt('gold', 6) }),
    title: () => '소문난 그늘',
    text: () => '할아버지 나무의 그늘이 좋다는 소문이 왕도까지 났습니다. 여행객이 줄을 서고, 낮잠을 자러 이틀을 걸어온 사람도 있습니다. 너무 설레어 잠이 오지 않는다고 합니다.',
    choices: d => [
      sure('의자마다 자릿세를 받는다', { gold: d.g, mood: -2 }, '자릿세가 쏠쏠하였다. 나무꾼들은 할아버지 어깨를 주물러 드린다며 가지를 다듬었다.'),
      sure('누구나 쉬어 가게 한다', { mood: 6, pop: 1, buff: B('grow', 0.2, 20, '쉬어 가는 그늘') }, '쉬어 가던 사람 가운데 몇은 아예 살 집을 묻기 시작하였다.'),
    ],
  };
  D.shell = {
    icon: '🐚', weight: 8, when: () => lvl('quarry') >= 2,
    data: () => ({ g: amt('gold', 3.5), c: fee('food', 1), s: amt('stone', 5) }),
    title: () => '돌 속의 조개',
    text: () => '채석장의 돌 속에서 조개가 나왔습니다. 바다는 여기서 열흘 거리입니다. 바스티안은 조개가 길을 잃은 것이라 하고, 릴리는 바다가 길을 잃은 것이라 합니다.',
    choices: d => [
      sure('왕도의 학자에게 판다', { gold: d.g, mood: -2 }, '학자가 값을 후하게 쳐 주었다. 릴리는 이틀 동안 영주와 말을 하지 않았다.'),
      sure('릴리에게 준다', { mood: 5 }, '릴리가 조개를 귀에 대고 온 마을에 바다 소리를 들려주었다. 바스티안도 두 번 들었다.'),
      risk('그 둘레를 더 파 본다', 0.6,
        [{ stone: d.s }, '조개는 더 없었으나 아주 좋은 돌이 나왔다. 바스티안이 투덜거리는 것을 잠시 잊었다.'],
        [{}, '조개가 하나 더 나왔다. 꼭 다문 입이 "그만 파시오"라고 말하는 듯하여 그만 팠다.'], { cost: { food: d.c } }),
    ],
  };
  D.roof = {
    icon: '🏚️', weight: 9, when: () => lvl('house') >= 2,
    data: () => ({ w: fee('wood', 2.5), g: amt('gold', 2.5) }),
    title: () => '비 새는 지붕',
    text: () => '민가 세 채의 지붕이 샙니다. 사람들은 양동이 열두 개로 버티고 있으며, 물방울 소리에 맞춰 부르는 노래까지 지었습니다. 노래는 뜻밖에 좋습니다.',
    choices: d => [
      sure('지붕을 고쳐 준다', { mood: 7 }, '지붕은 말끔해졌다. 노래할 박자가 사라졌다며 섭섭해하는 사람도 있었다.', { cost: { wood: d.w } }),
      sure('광장에서 부르게 한다', { gold: d.g, mood: -3 }, '구경꾼들이 감동하여 금화를 던졌다. 양동이에 떨어지는 소리가 맑았다. 지붕은 아직 샌다.'),
      sure('다 함께 지붕에 오른다', { mood: 4, buff: B('prod', -0.08, 8, '지붕 위의 하루') }, '온 마을이 지붕에 올라 하루 만에 고쳤다. 내려오려고 보니 한스가 사다리까지 지붕에 올려 두었다.'),
    ],
  };
  D.cats = {
    icon: '🐈', weight: 11, once: true, when: () => lvl('storage') >= 2,
    data: () => ({ c: fee('food', 1.5), f: amt('food', 3) }),
    title: () => '창고지기 모집',
    text: () => '창고에 쥐가 늘어 창고지기를 구하였더니 고양이 셋이 왔습니다. 하나는 면접 중에 잠들었고, 하나는 지원서를 찢었고, 하나는 이미 창고에서 일하고 있습니다.',
    choices: d => [
      sure('셋 다 뽑는다', { mood: 2, next: ['catUnion', 720] }, '고양이 셋이 창고에 자리를 잡았다. 쥐들은 그날 밤 짐을 쌌다.', { cost: { food: d.c }, note: '쥐 걱정은 끝난다' }),
      risk('일하고 있는 하나만 뽑는다', 0.6,
        [{ food: d.f }, '혼자서도 훌륭히 해냈다. 쥐들이 숨겨 둔 곡식까지 찾아 가져왔다.'],
        [{ food: -nice(d.f * 0.6) }, '알고 보니 그 고양이는 쥐들과 친구였다. 창고에서 밤마다 모임이 열렸다.']),
      sure('쥐들과 협상한다', { food: -nice(d.f * 0.4), mood: 4 }, '쥐들은 치즈 조항만은 끝까지 양보하지 않았다. 벽에 붙인 협상문을 읽으며 다들 즐거워하였다.'),
    ],
  };
  D.catUnion = {
    icon: '🐾', weight: 0,
    data: () => ({ c: fee('food', 3), g: amt('gold', 2) }),
    title: () => '고양이 열일곱 마리',
    text: () => '창고지기 고양이가 셋에서 열일곱으로 늘었습니다. 쥐는 사라졌으나 사람도 창고에 들어가지 못합니다. 대표 고양이가 탁자 위의 물컵을 하나씩 밀어 떨어뜨리며 협상을 요구하고 있습니다.',
    choices: d => [
      sure('생선 급여를 올려 준다', { end: 'end_cats' }, '고양이들이 창고를 내주었을 뿐 아니라 물건을 반듯하게 쌓아 올렸다. 그 위에 눕기 위해서다.', { cost: { food: d.c } }),
      sure('집집마다 한 마리씩 보낸다', { mood: 8, gold: d.g }, '집집마다 고양이가 생겼다. 데려간 사람들은 자기가 고른 줄 알지만, 고양이들이 골랐다.'),
    ],
    late: [{ mood: 2 }, '답을 기다리다 지친 고양이들이 볕을 따라 뿔뿔이 흩어졌다.'],
  };
  D.toll = {
    icon: '🌉', weight: 9, when: () => lvl('market') > 0,
    data: () => ({ g: amt('gold', 3.5), w: fee('wood', 1) }),
    title: () => '릴리의 세관',
    text: () => '아이들이 다리 위에 세관을 세웠습니다. 통행료는 솔방울 하나입니다. 상인 셋은 솔방울이 없어 되돌아갔고, 하나는 금화를 주고 솔방울을 샀습니다.',
    choices: d => [
      sure('정식 세관으로 인정한다', { gold: d.g, buff: B('trade', -0.12, 12, '솔방울 통행료') }, '릴리가 모자를 쓰고 도장을 찍기 시작하였다. 서류는 오도의 것보다 깔끔하다.'),
      sure('다리 앞에 솔방울을 쌓아 둔다', { mood: 6 }, '상인도 아이들도 만족하였다. 같은 솔방울이 하루에 서른 번씩 다리를 건넌다.', { cost: { wood: d.w } }),
      sure('세관을 닫게 한다', { mood: -4, buff: B('trade', 0.12, 15, '막힘없는 다리') }, '세관이 문을 닫았다. 문에는 "영주님도 솔방울 안 냈음"이라는 쪽지가 남았다.'),
    ],
  };
  D.scales = {
    icon: '⚖️', weight: 9, when: () => lvl('market') > 0,
    data: () => ({ c: fee('gold', 2.5), g: amt('gold', 2) }),
    title: () => '저울 다섯 개',
    text: () => '시장의 저울 다섯 개가 모두 다른 무게를 가리킵니다. 상인들은 저마다 자기에게 좋은 저울을 "조상 대대로 정확한 저울"이라고 부릅니다.',
    choices: d => [
      sure('새 저울을 들인다', { buff: B('trade', 0.18, 25, '정직한 저울') }, '새 저울이 들어오자 먼 고을 상단도 찾아왔다. 헌 저울 다섯은 마지막까지 서로 다른 말을 하였다.', { cost: { gold: d.c } }),
      sure('다섯 개의 평균을 낸다', { mood: -3, buff: B('tax', 0.12, 15, '다섯 저울의 평균') }, '서기 오도가 평균을 내는 동안 줄이 다리까지 늘어섰다. 계산은 다섯 번 다 달랐다.'),
      risk('릴리가 들어 보고 정한다', 0.6,
        [{ mood: 6, gold: d.g }, '"이게 더 무거워요." 이상하게도 릴리의 팔이 가장 정확하였다. 시장이 북적였다.'],
        [{ gold: -nice(d.g * 0.7), mood: 2 }, '"사탕이 제일 무거워요." 그날은 사탕값이 쇳값을 넘었다.']),
    ],
  };
  D.miners = {
    icon: '⛏️', weight: 10, when: () => lvl('mine') > 0,
    data: () => ({ w: fee('wood', 1.5), g: amt('gold', 3) }),
    title: () => '빵집으로 난 굴',
    text: () => '광부들이 방향을 잘못 잡아 마르타네 빵집 지하로 나왔습니다. 광부들은 실수라고 합니다. 다만 점심때마다 같은 실수를 하고 있습니다.',
    choices: d => [
      sure('굴을 막는다', { buff: B('iron', 0.2, 20, '한눈팔지 않는 굴') }, '굴을 막자 철이 다시 나오기 시작하였다. 광부들은 식은 도시락을 먹으며 옛일을 그리워한다.', { cost: { wood: d.w } }),
      sure('지하 식당으로 쓴다', { mood: 7, buff: B('iron', -0.12, 12, '긴 점심시간') }, '광산에서 갓 구운 빵 냄새가 난다. 점심시간이 조금씩 길어지고 있다.'),
      sure('굴에 통행세를 매긴다', { gold: d.g, mood: -3 }, '광부들은 통행세를 내면서도 꼬박꼬박 빵을 사러 간다. 가장 기뻐하는 사람은 마르타다.'),
    ],
  };
  D.spoon = {
    icon: '🥄', weight: 10, when: () => lvl('smithy') > 0,
    data: () => ({ i: amt('iron', 4), f: fee('food', 2.5) }),
    title: () => '도르카의 걸작',
    text: () => '대장장이 도르카가 사흘 밤을 새워 걸작을 완성하였습니다. 사람 키의 두 배나 되는 숟가락입니다. 어디에 쓰느냐고 묻자 도르카가 그제야 생각에 잠겼습니다.',
    choices: d => [
      sure('영지의 보물로 삼는다', { mood: 5 }, '성문 옆에 세워 두었다. 여행객들이 거인이 사는 줄 알고 부쩍 예의가 발라졌다.'),
      sure('녹여서 다시 쓴다', { iron: d.i, mood: -4 }, '도르카는 고개를 끄덕이고 작은 숟가락 이백 개를 만들었다. 하나하나 조금씩 슬퍼 보인다.'),
      sure('큰 솥을 걸고 써 본다', { mood: 10 }, '여덟 사람이 숟가락을 들고 온 영지가 먹을 수프를 저었다. 도르카가 웃는 것을 다들 처음 보았다.', { cost: { food: d.f } }),
    ],
  };
  D.bells = {
    icon: '⛪', weight: 10, when: () => lvl('chapel') > 0,
    data: () => ({ g: fee('gold', 1.5) }),
    title: () => '너무 부지런한 종',
    text: () => '예배당의 안셀모 수사가 종 치는 재미에 빠졌습니다. 아침 종, 점심 종, 간식 종에 이어 오늘은 "방금 종을 쳤음을 알리는 종"을 쳤습니다.',
    choices: d => [
      sure('마음껏 치게 한다', { mood: -4, buff: B('prod', 0.14, 12, '쉴 틈 없는 종') }, '종이 울릴 때마다 다들 벌떡 일어나 일하였다. 앉는 법을 잊은 사람도 있다.'),
      sure('하루 세 번으로 정한다', { mood: 5, buff: B('prod', -0.05, 8, '고요한 오후') }, '수사는 세 번을 아껴서 쳤다. 한 번 한 번이 어찌나 정성스러운지 다들 손을 멈추고 들었다.'),
      risk('피리를 선물한다', 0.6,
        [{ mood: 9 }, '수사의 피리 솜씨가 뜻밖에 훌륭하였다. 저녁마다 예배당 계단에 사람들이 모인다.'],
        [{ mood: -2 }, '수사는 무슨 곡이든 종소리처럼 불었다. 댕, 댕, 피리로 댕.'], { cost: { gold: d.g } }),
    ],
  };

  // =====================================================
  //  작위
  // =====================================================
  D.crest = {
    icon: '🛡️', weight: 40, once: true, when: () => G.rank >= 1,
    title: () => '가문의 문장',
    text: () => '이제 작위가 있으니 가문의 문장도 있어야 합니다. 마지막 후보는 곰과 거위와 빵입니다. 곰은 용맹하고, 거위는 더 용맹하며, 빵은 마르타가 밀고 있습니다.',
    choices: () => [
      sure('곰', { end: 'end_crestBear' }, '깃발에 곰을 그렸다. 바스티안은 곰이 자기를 닮았다고 투덜거리면서도 공사장마다 깃발을 꽂았다.'),
      sure('거위', { end: 'end_crestGoose' }, '깃발에 거위를 그렸다. 눈빛이 어찌나 매서운지 세금을 미루는 집이 줄었다.'),
      sure('빵', { end: 'end_crestBread' }, '깃발에 빵을 그렸다. 깃발이 펄럭일 때마다 다들 배가 고파져 밭일에 열심이다.'),
    ],
  };
  D.statue = {
    icon: '🗿', weight: 10, once: true, when: () => G.rank >= 1,
    data: () => ({ s: fee('stone', 3), t: fee('stone', 1.5) }),
    title: () => '영주님의 동상',
    text: () => '영지민들이 영주님의 동상을 세우자고 합니다. 바스티안이 그린 설계도를 보니 키는 실물의 세 배이고 턱은 네 배입니다.',
    choices: d => [
      sure('설계도대로 세운다', { mood: 3, buff: B('tax', 0.18, 25, '위엄 있는 턱') }, '턱이 어찌나 큰지 비가 오면 열두 명이 그 밑에서 비를 피한다.', { cost: { stone: d.s } }),
      sure('그 돌로 다리를 고친다', { mood: 7 }, '다리에 "영주님의 턱이 될 뻔한 돌"이라는 글이 새겨졌다. 건너는 사람마다 웃는다.', { cost: { stone: d.t } }),
      sure('마음만 받겠다고 한다', { mood: -2, buff: B('build', 0.12, 12, '남는 힘') }, '바스티안은 "턱만이라도" 세우겠다고 버티다가, 남는 힘을 공사장에 쏟았다.'),
    ],
  };
  D.auditor = {
    icon: '🧐', weight: 10, when: () => G.rank >= 1,
    data: () => ({ g: amt('gold', 2), f: fee('food', 2), r: amt('gold', 5) }),
    title: () => '왕도의 감사관',
    text: () => '왕도에서 감사관이 왔습니다. 웃지 않고, 앉지 않으며, 벌써 창고 문의 경첩을 모두 세었습니다. 하나가 모자란다고 합니다.',
    choices: d => [
      sure('있는 그대로 보여 준다', { gold: -d.g, buff: B('tax', 0.2, 20, '정직한 영지') }, '밀린 세금을 바로 치렀다. 감사관이 "정직함"이라는 도장을 성문에 찍어 주어, 다들 본받는 중이다.'),
      risk('갓 구운 빵을 대접한다', 0.7,
        [{ gold: d.r }, '감사관이 빵을 한 입 먹고 십 년 만에 웃었다. 더 걷어 간 세금이 있었다며 돌려주었다.'],
        [{ mood: 2 }, '감사관은 밀가루에 재채기를 하는 사람이었다. 서른 번 재채기한 끝에 조사를 포기하였다.'], { cost: { food: d.f } }),
      risk('오도의 장부를 건넨다', 0.5,
        [{ mood: 5 }, '감사관은 밤을 꼬박 새운 뒤 조용히 장부를 덮고 떠났다. 오도에게 "힘내시오"라는 말을 남겼다.'],
        [{ gold: -nice(d.g * 1.5) }, '감사관이 장부를 모두 고쳐 써 주었다. 고친 장부에는 밀린 세금이 선명하였다.']),
    ],
  };
  D.inventor = {
    icon: '⚙️', weight: 9, when: () => G.rank >= 1,
    data: () => ({ w: fee('wood', 2), g: fee('gold', 1.5), s: fee('wood', 1), b: amt('wood', 2), f: amt('food', 2) }),
    title: () => '발명가 니콜',
    text: () => '발명가 니콜이 저절로 반죽하는 기계를 만들겠다며 도움을 청합니다. 지난번에 만든 저절로 닫히는 문은 지금도 닫혀 있습니다. 여는 기능은 다음에 넣겠다고 하였습니다.',
    choices: d => [
      risk('필요한 만큼 대 준다', 0.6,
        [{ buff: B('prod', 0.2, 25, '니콜의 기계') }, '기계가 정말로 움직였다. 반죽뿐 아니라 온갖 것을 저어 주어 일이 빨라졌다.'],
        [{ food: d.f, mood: 4 }, '반죽이 지붕을 넘어 이웃집까지 번졌다. 이레 동안 아침도 점심도 저녁도 빵이었다.'], { cost: { wood: d.w, gold: d.g } }),
      risk('작은 것부터 만들게 한다', 0.8,
        [{ buff: B('food', 0.12, 15, '저절로 젓는 숟가락') }, '저절로 젓는 숟가락이 나왔다. 멈추지 않는 것이 흠이나 부엌일이 수월해졌다.'],
        [{}, '저절로 젓는 숟가락이 창문으로 나가 버렸다. 본 사람은 연락 바란다.'], { cost: { wood: d.s } }),
      sure('닫힌 문부터 열라고 한다', { wood: d.b, mood: 1 }, '문이 두 해 만에 열렸다. 안에서 그때 잃어버린 목재가 고스란히 나왔다.'),
    ],
  };
  D.marquise = {
    icon: '🦚', weight: 10, when: () => G.rank >= 2,
    data: () => ({ f: fee('food', 3.5), g: amt('gold', 6) }),
    title: () => '후작 부인의 소풍',
    text: () => '후작 부인이 이 영지로 소풍을 오겠다고 합니다. 일행은 시종 스물, 양산 열둘, 그리고 낯을 가리는 공작새 한 마리입니다.',
    choices: d => [
      sure('성대히 맞이한다', { gold: d.g }, '후작 부인이 몹시 흡족해하며 선물을 두고 갔다. 공작새는 끝내 아무와도 눈을 맞추지 않았다.', { cost: { food: d.f } }),
      risk('영지민과 어울리게 한다', 0.6,
        [{ gold: nice(d.g * 0.6), mood: 6 }, '후작 부인이 신발을 벗고 릴리와 강가를 뛰었다. 양산 열둘은 허수아비들이 선물로 받았다.'],
        [{ mood: -3 }, '공작새가 핍을 노려보자 핍이 종을 쳤다. 소풍은 대피로 끝났다.']),
      sure('길이 험하다고 전한다', { mood: 2, buff: B('prod', 0.08, 12, '조용한 들판') }, '"다음 기회에"라는 답장이 왔다. 다들 안도하며 하던 일을 마저 하였다.'),
    ],
  };
  D.countGoat = {
    icon: '🐐', weight: 45, once: true, when: () => G.rank === 3 && F('t_goat') > 0,
    title: () => '두 백작',
    text: () => `영주님께서 백작이 되신 뒤로 혼란이 큽니다. "백작님이 또 담장을 넘으셨다"는 보고가 하루에 세 번 올라오는데, 모두 염소 '백작' 이야기입니다.`,
    choices: () => [
      sure('염소를 후작으로 올린다', { mood: 9, buff: B('tax', -0.1, 10, '후작이 된 염소') }, '이제 염소의 작위가 더 높다. 길에서 마주치면 영주가 먼저 비켜서야 한다.'),
      sure('염소 이름을 바꾼다', { mood: -4, buff: B('tax', 0.15, 15, '하나뿐인 백작') }, `새 이름은 '기사'로 정하였다. 염소는 온종일 등을 돌리고 앉아 있었다.`),
      sure('그냥 함께 쓰기로 한다', { mood: 4 }, '둘 다 백작인 채로 지내기로 하였다. 결재 서류가 염소에게 가는 일만 조심하면 된다.'),
    ],
  };
  D.coin = {
    icon: '👃', weight: 14, once: true, when: () => G.rank >= 4,
    data: () => ({ g: amt('gold', 6), c: fee('gold', 3), s: amt('gold', 1) }),
    title: () => '동전 속의 코',
    text: () => '왕도에서 영주님의 얼굴을 새긴 동전을 찍어 주겠다고 합니다. 견본이 왔는데 코가 조금 큽니다. 동전을 내려놓으면 코로 기대어 섭니다.',
    choices: d => [
      sure('그대로 찍는다', { gold: d.g, mood: -2 }, '동전이 널리 퍼졌다. 이제 먼 고을 사람들도 코를 보고 영주를 알아본다.'),
      sure('코를 다시 새기게 한다', { buff: B('tax', 0.2, 30, '알맞은 코') }, '이번에는 코가 알맞다. 다들 새 동전을 만져 보고 싶어 세금을 서둘러 냈다.', { cost: { gold: d.c } }),
      sure('릴리의 그림으로 찍는다', { gold: -d.s, mood: 9 }, '동전 속 영주는 다리가 셋이다. 다들 한 닢씩 간직하느라 아무도 쓰지 않는다.'),
    ],
  };
  D.kingNap = {
    icon: '🛌', weight: 14, when: () => G.rank >= 5,
    data: () => ({ g: amt('gold', 8), f: fee('food', 2.5) }),
    title: () => '전하의 낮잠',
    text: () => '이 영지가 낮잠 자기 좋다는 소문을 전하께서 들으셨다고 합니다. 언제 오시느냐고 묻기도 전에, 지금 성문 앞에 베개를 안고 서 계십니다.',
    choices: d => [
      sure('모두 까치발로 걷는다', { gold: d.g, buff: B('prod', -0.15, 10, '까치발 걷기') }, '발소리 하나 나지 않았다. 닭에게도 미리 양해를 구하였다. 전하께서 개운해하시며 상을 내리셨다.'),
      risk('평소처럼 지낸다', 0.5,
        [{ gold: nice(d.g * 0.7), mood: 5 }, '전하께서 바스티안의 투덜거림을 자장가 삼아 푹 주무셨다. 매일 밤 들을 수 없겠느냐고 물으셨다.'],
        [{ mood: -3 }, '핍이 전하의 코 고는 소리에 놀라 종을 쳤다. 그 뒤의 일은 모두 잊기로 하였다.']),
      sure('할멈의 옛이야기를 들려드린다', { mood: 6, buff: B('tax', 0.18, 20, '전하도 쉬어 간 곳') }, '힐다 할멈의 이야기가 시작되자마자 전하도, 시종도, 할멈도 잠들었다.', { cost: { food: d.f } }),
    ],
  };

  // =====================================================
  //  이야기 1: 자칭 왕자   t_prince: 1 손님, 2 빵집, 3 돌려보냄, 4 극진한 손님
  // =====================================================
  D.prince = {
    icon: '🤴', weight: 13, once: true,
    data: () => ({ f: fee('food', 2) }),
    title: () => '누더기를 걸친 왕자',
    text: () => '누더기를 걸친 청년 테오가 자신이 왕도의 셋째 왕자라고 합니다. 증거를 대라고 하자 종이 한 장을 내밀었습니다. "왕자임"이라고 적혀 있습니다. 본인 글씨입니다.',
    choices: d => [
      sure('손님방을 내준다', { flag: ['t_prince', 1], next: ['princeGuest', 360] }, '테오는 방을 둘러보고 "소박하군"이라 말한 뒤 사과를 네 개 먹고 잠들었다.', { cost: { food: d.f }, note: '진짜라면 큰 인연이다' }),
      sure('빵집에 일자리를 구해 준다', { mood: 2, flag: ['t_prince', 2], next: ['princeBaker', 360] }, '마르타가 앞치마를 던져 주었다. 테오는 앞치마를 망토처럼 둘렀다.'),
      sure('정중히 돌려보낸다', { flag: ['t_prince', 3], next: ['princeEnvoy', 600] }, '테오는 "후회하실 겁니다"라고 말하고, 길을 몰라 한 번 더 물은 뒤 떠났다.', { note: '뒷맛이 조금 남는다' }),
    ],
    late: [{ flag: ['t_prince', 3], next: ['princeEnvoy', 600] }, '기다리다 지친 테오가 "왕자 다녀감"이라고 적은 종이를 두고 떠났다.'],
  };
  D.princeGuest = {
    icon: '🌰', weight: 0,
    data: () => ({ g: fee('gold', 2), w: amt('wood', 2) }),
    title: () => '침대 밑의 완두콩',
    text: () => '테오가 침대 밑의 완두콩 때문에 한숨도 못 잤다고 합니다. 들추어 보니 완두콩이 아니라 호두 서른 알이었고, 본인이 간식으로 숨겨 둔 것이었습니다.',
    choices: d => [
      sure('새 이불을 장만해 준다', { flag: ['t_prince', 4], next: ['princeEnvoy', 540] }, '테오는 처음으로 고맙다고 말하였다. 그러고는 아끼던 호두를 한 알 나눠 주었다.', { cost: { gold: d.g }, note: '은혜를 잊지 않을 얼굴이다' }),
      sure('장작을 패게 한다', { wood: d.w, mood: 2, flag: ['t_prince', 1], next: ['princeEnvoy', 540] }, '도끼를 거꾸로 들고 시작하였으나 저녁에는 제법 쌓였다. 본인이 가장 놀란 얼굴이었다.'),
    ],
    late: [{ flag: ['t_prince', 1], next: ['princeEnvoy', 540] }, '테오는 호두를 다른 곳에 숨기고 푹 잤다.'],
  };
  D.princeBaker = {
    icon: '🥐', weight: 0,
    data: () => ({ g: amt('gold', 4) }),
    title: () => '왕관 모양의 빵',
    text: () => '테오가 구운 빵은 무엇을 넣어도 왕관 모양이 됩니다. 마르타는 "버릇은 못 고쳐도 맛은 가르칠 수 있다"며 두 손을 들었습니다. 요즘 아침마다 빵집 앞에 줄이 섭니다.',
    choices: d => [
      sure('이웃 마을에 내다 판다', { gold: d.g, next: ['princeEnvoy', 540] }, '왕관빵이 날개 돋친 듯 팔렸다. 소문이 왕도 쪽으로도 흘러간 모양이다.'),
      sure('집집마다 하나씩 돌린다', { mood: 7, next: ['princeEnvoy', 540] }, '집집마다 왕관을 하나씩 머리에 얹었다가 점심에 먹었다. 테오가 가장 크게 웃었다.'),
    ],
    late: [{ mood: 2, next: ['princeEnvoy', 540] }, '테오의 왕관빵이 조용히 입소문을 탔다.'],
  };
  D.princeEnvoy = {
    icon: '📜', weight: 0,
    data: () => ({ big: amt('gold', 11), best: amt('gold', 15), mid: amt('gold', 6), small: amt('gold', 3), f: fee('food', 2) }),
    title: () => '왕도에서 온 사절',
    text: () => (F('t_prince') === 3
      ? '왕도의 사절이 셋째 왕자를 찾고 있습니다. 누더기를 즐겨 입고, 사과를 좋아하며, 무엇이든 종이에 적어 증명하려 드는 분이라고 합니다. 얼마 전에 저희가 돌려보낸 그 청년입니다.'
      : `왕도의 사절이 셋째 왕자를 모시러 왔다며 성문 앞에 섰습니다. 테오는 ${F('t_prince') === 2 ? '밀가루를 뒤집어쓴 채 화덕 뒤에' : '이불을 뒤집어쓴 채 침대 밑에'} 숨어 "왕자 없음"이라고 적은 종이를 내밀고 있습니다.`),
    choices: d => (F('t_prince') === 3 ? [
      sure('사실대로 말한다', { gold: d.small, mood: 2 }, '사절은 한숨을 쉬며 "늘 있는 일입니다"라고 하였다. 수고비를 두고 다음 마을로 떠났다.'),
      risk('함께 찾으러 나선다', 0.6,
        [{ gold: d.big, end: 'end_princeFound' }, '이웃 마을 헛간에서 호두를 세고 있는 테오를 찾아냈다. 왕실에서 두둑한 사례가 왔다.'],
        [{ mood: 3 }, '들판을 헤맨 끝에 종이 한 장을 찾았다. "왕자 여기 없음"이라고 적혀 있었다.'], { cost: { food: d.f } }),
    ] : [
      sure('사절과 함께 보낸다', { gold: F('t_prince') === 4 ? d.best : d.big, mood: -4, end: 'end_princeHome' }, `테오는 정말로 왕자였다. ${F('t_prince') === 4 ? '새 이불을 끌어안은 채 자꾸 뒤를 돌아보았고, 며칠 뒤에 온 사례금 자루에는 호두가 섞여 있었다.' : '몇 번이고 뒤를 돌아보며 떠났고, 며칠 뒤 왕실의 사례금이 도착하였다.'}`),
      sure('테오가 스스로 고르게 한다', { mood: 5, end: 'end_princeBread' }, '테오는 왕관 대신 앞치마를 골랐다. 사절은 테오가 구운 빵을 먹어 보더니 "이해합니다"라고 말하고 돌아갔다.'),
      risk('사절의 신분부터 확인한다', 0.5,
        [{ gold: d.mid, mood: 8, end: 'end_princeActors' }, '사절이 내민 종이에는 "사절임"이라고 적혀 있었다. 둘은 극단에서 도망친 형제였다. 그날 밤 사과의 뜻으로 연 공연은 표가 모두 팔렸다.'],
        [{ gold: d.mid, mood: -3, end: 'end_princeHome' }, '왕실의 인장은 진짜였다. 토라진 사절이 테오를 데려갔고, 사례금도 조금 토라진 액수였다.']),
    ]),
    late: [{ mood: -2 }, '사절은 답을 기다리다 빈손으로 돌아갔다. 성문 앞에는 "왕자 정말로 없음"이라고 적은 종이만 남았다.'],
  };

  // =====================================================
  //  이야기 2: 염소 '백작'의 재판   t_goat: 1이면 염소를 안다
  // =====================================================
  D.goat = {
    icon: '🐐', weight: 15, once: true,
    data: () => ({ w: fee('wood', 1.5) }),
    title: () => '포고문을 먹은 염소',
    text: () => `마을 염소 '백작'이 영주님의 포고문을 먹었습니다. 포고문의 내용은 "염소에게 종이를 먹이지 말 것"이었습니다. 영지민들이 정식 재판을 요구하고 있습니다.`,
    choices: d => [
      sure('재판을 연다', { mood: 3, buff: B('prod', -0.06, 8, '재판 준비'), flag: ['t_goat', 1], next: ['goatTrial', 330] }, '재판 날짜를 잡았다. 염소에게도 출석 통지서를 보냈는데, 역시 먹었다.'),
      sure('없던 일로 한다', { mood: -2, flag: ['t_goat', 1], next: ['goatAgain', 480] }, '염소는 고맙다는 듯 고개를 끄덕이고, 이 결정을 적은 종이도 먹었다.', { note: '염소가 반성할지는 의문이다' }),
      sure('포고문을 더 높이 건다', { mood: 2, flag: ['t_goat', 1], next: ['goatAgain', 600] }, '바스티안이 염소 키의 세 배 높이에 걸었다. 이제 사람도 읽을 수 없다.', { cost: { wood: d.w }, note: '염소가 포기할지는 의문이다' }),
    ],
    late: [{ flag: ['t_goat', 1], next: ['goatAgain', 480] }, '염소의 일은 흐지부지되었다. 염소가 고발장도 먹었기 때문이다.'],
  };
  D.goatAgain = {
    icon: '📚', weight: 0,
    data: () => ({ f: fee('food', 2.5) }),
    title: () => '염소의 두 번째 식사',
    text: () => '염소 백작이 이번에는 세금 장부를 먹었습니다. 서기 오도는 어차피 틀린 장부였다며 안도하는 눈치입니다. 염소는 그중에서도 틀린 쪽부터 골라 먹었다고 합니다.',
    choices: d => [
      sure('이번에야말로 재판이다', { mood: 2, next: ['goatTrial', 330] }, '광장에 재판석을 차렸다. 피고석 둘레 열 걸음 안에는 종이를 들고 들어갈 수 없다.', { note: '광장에 재판이 열린다' }),
      sure('장부 담당으로 앉힌다', { end: 'end_goatClerk' }, '염소가 날마다 장부를 검토한다. 틀린 장부만 골라 먹으니 오도의 셈이 몰라보게 정확해졌다.', { cost: { food: d.f } }),
    ],
    late: [{ next: ['goatTrial', 330] }, '참다못한 영지민들이 스스로 재판석을 차리기 시작하였다.'],
  };
  D.goatTrial = {
    icon: '⚖️', weight: 0,
    data: () => ({ f: amt('food', 2.5), g: amt('gold', 3) }),
    title: () => '염소 재판',
    text: () => '재판이 열렸습니다. 고발인은 석공 바스티안, 변호인은 아이 릴리, 방청객은 영지민 전원입니다. 피고 염소는 방금 증거물을 먹었고, 지금은 판결문 쪽을 보고 있습니다.',
    choices: d => [
      sure('유죄, 풀 뜯기 봉사를 명한다', { food: d.f, mood: -2, next: ['goatWork', 540] }, '염소는 담담히 벌을 받아들였다. 표정만 보면 오히려 기뻐하는 듯하였다.'),
      sure('무죄를 선고한다', { mood: 6, next: ['goatFame', 540] }, '릴리가 "염소는 글을 못 읽으니 금지된 줄도 몰랐어요"라고 변론하였다. 바스티안조차 고개를 끄덕였다.'),
      risk('피고에게 직접 묻는다', 0.5,
        [{ mood: 5, gold: d.g, next: ['goatFame', 540] }, '"그대는 유죄인가?" "매애." 서기 오도는 "아니요"라고 적었다. 명판결이라는 소문에 구경꾼이 몰렸다.'],
        [{ mood: -2, next: ['goatWork', 540] }, '염소는 대답 대신 의사봉을 물고 갔다. 유죄로 보는 수밖에 없었다.']),
    ],
    late: [{ mood: 2, next: ['goatFame', 540] }, '판결을 기다리다 방청객이 모두 잠들었다. 염소는 무죄가 된 줄 알고 걸어 나갔다.'],
  };
  D.goatWork = {
    icon: '🌿', weight: 0,
    data: () => ({ g: amt('gold', 11), f: fee('food', 2) }),
    title: () => '퇴근하지 않는 염소',
    text: () => '봉사 기간이 끝났으나 염소 백작이 퇴근하지 않습니다. 성 앞의 잡초는 모두 사라졌고, 이제는 밭두렁을 순찰합니다. 농부들이 존댓말을 쓰기 시작하였습니다.',
    choices: d => [
      sure('밭 관리인으로 임명한다', { end: 'end_goatKeeper' }, '염소가 아침마다 밭을 한 바퀴 돈다. 그때마다 농부들이 허리를 펴고 줄을 맞춘다. 임명장은 그 자리에서 먹었다.', { cost: { food: d.f } }),
      sure('주인에게 돌려보낸다', { gold: d.g, mood: -2, end: 'end_goatHome' }, '주인은 염소가 새사람이 되어 돌아왔다며 금화를 싸 들고 왔다. 그래도 염소라고 바로잡았으나 듣지 않았다.'),
    ],
    late: [{ mood: 2, end: 'end_goatHome' }, '염소는 스스로 집에 돌아갔다. 밭두렁에는 가지런한 발자국이 남았다.'],
  };
  D.goatFame = {
    icon: '🐐', weight: 0,
    data: () => ({ f: fee('food', 3.5), g: amt('gold', 7), c: amt('food', 6) }),
    title: () => '염소들의 망명',
    text: () => '명판결 소문이 퍼져 이웃 마을 염소 열네 마리가 망명을 신청하였습니다. 모두 신청서를 물고 왔으나 접수하는 사이에 먹었습니다. 염소 백작이 통역을 맡겠다고 나섰습니다.',
    choices: d => [
      sure('모두 받아들인다', { mood: 5, end: 'end_goatHaven' }, '염소 열다섯 마리가 온 영지의 잡초와 묵은 서류를 말끔히 치웠다. 일하러 가는 길이 훤해졌다.', { cost: { food: d.f } }),
      sure('치즈 협정을 맺고 돌려보낸다', { gold: d.g, food: d.c, mood: -2, end: 'end_goatCheese' }, '염소를 돌려보내자 이웃 마을이 치즈와 금화를 보내왔다. 협정문은 염소 키보다 훨씬 높은 곳에 걸었다.'),
    ],
    late: [{ mood: 1 }, '접수대가 비어 있자 염소들은 접수대의 서류를 모두 먹고 돌아갔다.'],
  };

  // =====================================================
  //  이야기 3: 수상할 정도로 싼 지도 장수
  // =====================================================
  D.mapSeller = {
    icon: '🗺️', weight: 13, once: true,
    data: () => ({ g: fee('gold', 1.5) }),
    title: () => '수상할 정도로 싼 지도',
    text: d => `지도 장수가 보물 지도를 팔러 왔습니다. 금화 ${fmt(d.g)}닢, 수상할 정도로 싼 값입니다. 지도에는 X표가 아홉 개나 있는데, 장수는 "많을수록 좋지 않습니까"라고 합니다.`,
    choices: d => [
      sure('한 장 산다', { next: ['mapDig', 360] }, '장수는 거스름돈도 세지 않고 달려 나갔다. 썩 좋은 징조는 아니다.', { cost: { gold: d.g }, note: 'X표 아홉 곳을 찾아본다' }),
      sure('돌려보낸다', { next: ['mapReturn', 600] }, '장수는 세 걸음마다 한 번씩 뒤를 돌아보며 떠났다.', { note: '다시 올 것 같은 예감이 든다' }),
    ],
    late: [{ next: ['mapReturn', 600] }, '지도 장수는 지도를 거꾸로 들고 성문을 나섰다.'],
  };
  D.mapReturn = {
    icon: '🧭', weight: 0,
    data: () => ({ g: fee('gold', 3) }),
    title: () => '돌아온 지도 장수',
    text: () => '지도 장수가 돌아왔습니다. 이번에는 공짜로 주겠다고 합니다. 까닭을 묻자, 지도가 너무 많아 집으로 가는 지도를 찾을 수 없다고 합니다.',
    choices: d => [
      sure('한 장 받아 준다', { next: ['mapDig', 360] }, '지도 장수의 짐이 한 장만큼 가벼워졌다. 받은 지도에는 X표가 아홉 개 있었다.', { note: 'X표 아홉 곳을 찾아본다' }),
      sure('지도 제작관으로 고용한다', { end: 'end_mapMaker' }, '첫 일감으로 자기 집 가는 지도를 그리게 하였다. 그 뒤로 길을 잃는 탐험대가 눈에 띄게 줄었다.', { cost: { gold: d.g } }),
      sure('집까지 바래다준다', { mood: 5 }, '집은 언덕 바로 너머였다. 장수의 어머니가 고맙다며 파이를 한 수레 보내왔다.', { note: '이야기는 여기서 끝난다' }),
    ],
    late: [{ mood: 1 }, '지도 장수는 핍에게 길을 물었고, 둘이 함께 헤매다 집을 찾았다.'],
  };
  D.mapDig = {
    icon: '❌', weight: 0,
    data: () => ({ f: fee('food', 2), g: amt('gold', 4) }),
    title: () => '남은 X표 하나',
    text: () => 'X표 아홉 곳 가운데 여덟 곳을 확인하였습니다. 마르타네 빵집, 바스티안의 텃밭, 그리고 닭장 여섯 곳이었습니다. 남은 한 곳은 뒷산 언덕입니다.',
    choices: d => [
      risk('언덕을 판다', 0.7,
        [{ next: ['mapChest', 330] }, '삽 끝에 상자가 걸렸다. 밤에 여는 것만은 핍이 끝까지 반대하여, 날이 밝으면 열기로 하였다.', '무언가 나옴'],
        [{ mood: 9, end: 'end_mapPond' }, '커다란 구덩이만 남았다. 이튿날 비가 고여 연못이 되었고, 오리들이 이사를 왔다. 지금은 영지에서 가장 붐비는 곳이다.', '구덩이만 남음'], { cost: { food: d.f } }),
      sure('웃돈을 붙여 되판다', { gold: d.g, mood: -3 }, '사 간 사람은 알고 보니 지도 장수의 사촌이었다. 이 집안은 지도를 돌려 가며 파는 모양이다.', { note: '이야기는 여기서 끝난다' }),
    ],
    late: [{ mood: 1 }, '지도는 서랍 속에 들어갔다. 누군가 서랍에도 X표를 그려 두었다.'],
  };
  D.mapChest = {
    icon: '🧰', weight: 0,
    data: () => ({ w: fee('wood', 2), g: amt('gold', 14) }),
    title: () => '상자 속의 지도',
    text: () => '언덕에서 나온 상자를 열자 또 지도가 나왔습니다. 이번에는 X표가 하나뿐입니다. 위치는 영주님의 집무실, 지금 앉아 계신 의자 바로 밑입니다.',
    choices: d => [
      sure('마루를 뜯는다', { gold: d.g, end: 'end_mapGold' }, '마루 밑에서 옛 영주의 비상금이 나왔다. "부인에게는 비밀"이라는 쪽지도 함께 나와, 쪽지만 도로 묻어 두었다.', { cost: { wood: d.w } }),
      sure('지도를 벽에 걸어 둔다', { mood: 3, end: 'end_mapWall' }, '날마다 들여다보니 아이들까지 지도 읽는 법을 익혔다. 발밑의 보물은 훗날을 위해 남겨 두기로 하였다.'),
    ],
    late: [{ end: 'end_mapWall' }, '지도를 벽에 걸어 두었더니 다들 지나가며 한 번씩 읽는다.'],
  };

  // =====================================================
  //  이야기 4: 이웃 영주 곤트란 경과 우물   t_hat: 1이면 모자를 돌려주었다
  // =====================================================
  D.well = {
    icon: '🪣', weight: 13, once: true,
    data: () => ({ w: fee('wood', 1.5) }),
    title: () => '우물 앞의 이웃 영주',
    text: () => '이웃 영주 곤트란 경이 경계에 있는 우물이 자기 것이라고 합니다. 근거는 할아버지가 그 우물에 모자를 빠뜨렸다는 것입니다. 모자 값도 함께 청구하였습니다.',
    choices: d => [
      sure('모자부터 건져 준다', { next: ['wellHat', 330] }, '긴 갈고리를 만들어 우물 바닥을 훑기 시작하였다. 첫날에는 신발 세 짝이 나왔다.', { cost: { wood: d.w }, note: '모자가 정말 있는지 본다' }),
      sure('우리 우물이라고 답한다', { mood: 5, next: ['wellWar', 420] }, '석 줄로 답장을 보냈더니 곤트란 경이 열두 장으로 답하였다. 그중 석 장은 모자 이야기였다.', { note: '곤트란 경은 뒤끝이 길다' }),
    ],
    late: [{ next: ['wellWar', 420] }, '답장이 없자 곤트란 경이 직접 움직이기로 한 모양이다.'],
  };
  D.wellHat = {
    icon: '🎩', weight: 0,
    data: () => ({ g: amt('gold', 6) }),
    title: () => '모자 속의 편지',
    text: () => '우물에서 모자를 건졌습니다. 안감에 편지가 꿰매어져 있는데, 두 집안의 할아버지가 우물을 함께 팠다는 내용입니다. 모자에는 보석 단추도 하나 달려 있습니다.',
    choices: d => [
      sure('편지와 모자를 모두 보낸다', { mood: 3, flag: ['t_hat', 1], next: ['wellParty', 480] }, '곤트란 경은 한참 동안 답이 없었다. 이튿날 온 편지는 처음으로 한 장이었고, 끝이 조금 번져 있었다.', { note: '곤트란 경의 마음이 풀린다' }),
      sure('단추는 슬쩍 떼고 보낸다', { gold: d.g, mood: -3, flag: ['t_hat', 1], next: ['wellWar', 420] }, '곤트란 경이 답장에 모자 그림을 그려 보냈다. 단추 자리에는 동그라미를 스무 번 쳤다.', { note: '들킬 것이 뻔하다' }),
    ],
    late: [{ next: ['wellWar', 420] }, '모자를 말리는 사이 곤트란 경의 인내심도 말라 버렸다.'],
  };
  D.wellWar = {
    icon: '🏷️', weight: 0,
    data: () => ({ f: fee('food', 2), g: amt('gold', 9), s: fee('stone', 3) }),
    title: () => '이름표 다툼',
    text: () => '곤트란 경이 밤마다 우물에 자기 이름표를 붙이고 갑니다. 우리도 질세라 붙이다 보니 이름표가 서른 장을 넘었습니다. 두레박은 보이지 않고, 물에서는 풀 맛이 납니다.',
    choices: d => [
      sure('사과 파이를 보낸다', { next: ['wellParty', 420] }, '곤트란 경이 이틀 동안 조용하였다. 사흘째에 빈 접시가 돌아왔는데, "맛있었음"이라는 이름표가 붙어 있었다.', { cost: { food: d.f }, note: '화해의 실마리가 된다' }),
      risk('더 큰 이름표를 세운다', 0.5,
        [{ gold: d.g, mood: 5, end: 'end_wellSign' }, '우물보다 큰 이름표를 세우자 곤트란 경이 웃음을 터뜨렸다. 모자 값은 없던 일로 하고, 도리어 이름표를 비싸게 사 갔다.'],
        [{ stone: -d.s, mood: -4 }, '이름표가 넘어져 우물 담이 무너졌다. 두 영주가 나란히 돌을 날랐고, 그것으로 다툼도 끝났다.']),
      sure('반듯하게 담장을 쌓는다', { end: 'end_wellWall' }, '바스티안이 투덜거리며 눈 깜짝할 새에 담장을 쌓았다. 솜씨가 어찌나 좋은지 두 영지의 석공이 모두 배우러 왔다.', { cost: { stone: d.s } }),
    ],
    late: [{ mood: -2 }, '이름표가 비에 모두 떨어졌다. 다툼도 함께 흐지부지되었다.'],
  };
  D.wellParty = {
    icon: '🍽️', weight: 0,
    data: () => ({ f: fee('food', 3.5), s: fee('stone', 3.5), g: amt('gold', 10) }),
    title: () => '우물 위의 식탁',
    text: () => '곤트란 경이 화해의 뜻으로 식사를 청하였습니다. 장소는 우물 바로 위입니다. 식탁의 다리 둘은 저쪽 땅에, 둘은 우리 땅에 놓자고 합니다.',
    choices: d => [
      sure('음식을 싸 들고 응한다', { mood: 4, end: 'end_wellAlly' }, (F('t_hat') ? '두 영주가 할아버지의 모자를 번갈아 써 보았다.' : '식사 도중 두레박에 웬 모자가 걸려 올라왔다. 두 영주가 말없이 번갈아 써 보았다.') + ' 그날부터 두 영지의 상단이 함께 다닌다.', { cost: { food: d.f } }),
      sure('물길을 함께 내자고 한다', { mood: 2, end: 'end_wellCanal' }, '두 영지의 일꾼이 양쪽에서 물길을 파다가 한가운데서 만나 악수하였다. 밭마다 물이 넉넉하다.', { cost: { stone: d.s } }),
      sure('악수만 하고 돌아온다', { gold: d.g, end: 'end_wellHat' }, '곤트란 경이 악수하는 손에 금화 주머니를 쥐여 주었다. ' + (F('t_hat') ? '모자를 찾아 준 값이라고 하였다.' : '사과 파이 값이라고 하였다.')),
    ],
    late: [{ mood: 2 }, '곤트란 경은 우물 위에서 혼자 밥을 먹고, 한 사람 몫을 남겨 두고 갔다.'],
  };

  // =====================================================
  //  이야기 5: 떠돌이 화가 루카   t_painter: 1 무난한 그림, 2 코가 둘, 3 영지민 그림, 4 성벽 그림
  // =====================================================
  D.painter = {
    icon: '🎨', weight: 13, once: true,
    data: () => ({ g: fee('gold', 2), f: fee('food', 1.5) }),
    title: () => '떠돌이 화가',
    text: () => '떠돌이 화가 루카가 초상화를 그려 드리겠다고 합니다. 지난 영지에서는 보름 만에 쫓겨났는데, 본인 말로는 시대를 너무 앞서간 탓이라고 합니다.',
    choices: d => [
      sure('초상화를 맡긴다', { next: ['painterNose', 420] }, '영주는 온종일 꼼짝하지 못하고 앉아 있었다. 루카는 "코가 말을 걸어온다"고 중얼거렸다.', { cost: { gold: d.g }, note: '어떤 그림이 될지 모른다' }),
      sure('영지민들을 그려 달라 한다', { next: ['painterVillage', 420] }, '루카가 수첩을 들고 골목을 누빈다. 마르타는 벌써 세 번이나 자세를 바꾸었다.', { cost: { food: d.f }, note: '누가 어떻게 나올지 모른다' }),
      sure('정중히 사양한다', { next: ['painterWall', 540] }, '루카는 고개를 끄덕이고, 성벽을 아주 오래 바라보다 떠났다.', { note: '눈빛이 심상치 않다' }),
    ],
    late: [{ next: ['painterWall', 540] }, '루카는 답을 기다리는 동안 성벽을 아주 오래 바라보았다.'],
  };
  D.painterNose = {
    icon: '👃', weight: 0,
    title: () => '코가 둘인 초상화',
    text: () => '초상화가 완성되었습니다. 코가 둘입니다. 루카는 앞모습과 옆모습을 한 번에 담은 것이라고 합니다. 저는 어느 쪽 코에 대고 인사를 드려야 할지 모르겠습니다.',
    choices: () => [
      sure('걸작이라고 한다', { mood: -2, flag: ['t_painter', 2], next: ['painterFame', 720] }, '영주가 걸작이라 하니 다들 걸작이라고 하였다. 핍만 그림 앞을 지날 때 눈을 감는다.', { note: '안목은 나중에 드러난다' }),
      sure('코를 하나로 고치게 한다', { mood: 4, flag: ['t_painter', 1], next: ['painterFame', 720] }, '루카는 코를 지우며 눈물을 훔쳤다. 평범하지만 잘 그린 그림이 되었다.', { note: '무난한 그림이 된다' }),
    ],
    late: [{ flag: ['t_painter', 2], next: ['painterFame', 720] }, '코가 둘인 초상화가 그대로 복도에 걸렸다.'],
  };
  D.painterVillage = {
    icon: '🖼️', weight: 0,
    data: () => ({ g: amt('gold', 4.5) }),
    title: () => '그림 속의 영지민',
    text: () => '루카가 온 영지민을 한 폭에 담았습니다. 그림 속의 핍은 늠름하고 바스티안은 웃고 있습니다. 두 사람 모두 자기 얼굴이 빠졌다며 항의하러 왔습니다.',
    choices: d => [
      sure('광장에 걸어 둔다', { mood: 7, flag: ['t_painter', 3], next: ['painterFame', 720] }, '저녁마다 그림 앞에 사람이 모인다. 핍은 그림 속 자세를 따라 하다 어깨를 삐끗하였다.'),
      sure('지나던 상인에게 판다', { gold: d.g, mood: -3, flag: ['t_painter', 1], next: ['painterFame', 720] }, '그림이 수레에 실려 떠났다. 루카는 말없이 작은 그림을 새로 그리기 시작하였다.', { note: '남은 그림은 평범하다' }),
    ],
    late: [{ mood: 2, flag: ['t_painter', 3], next: ['painterFame', 720] }, '영지민들이 스스로 그림을 광장에 걸었다.'],
  };
  D.painterWall = {
    icon: '🧱', weight: 0,
    title: () => '성벽을 채운 그림',
    text: () => '하룻밤 사이에 성벽 전체가 거대한 염소 그림이 되었습니다. 구석에 작게 "거절당한 루카"라고 적혀 있습니다. 어디에 서도 염소와 눈이 마주칩니다.',
    choices: () => [
      sure('그대로 둔다', { mood: 4, flag: ['t_painter', 4], next: ['painterFame', 720] }, '여행객들이 멀리서도 길을 찾아온다. 진짜 염소들은 벽 앞에서 한참 서 있다가 간다.'),
      sure('깨끗이 씻어 낸다', { mood: -2, buff: B('build', 0.15, 20, '새것 같은 성벽') }, '성벽이 새것처럼 되었다. 바스티안이 신이 나서 다른 벽까지 손보고 있다. 투덜거리면서.', { note: '이야기는 여기서 끝난다' }),
    ],
    late: [{ flag: ['t_painter', 4], next: ['painterFame', 720] }, '아무도 나서지 않아 염소 그림이 성벽에 자리를 잡았다.'],
  };
  D.painterFame = {
    icon: '🖌️', weight: 0,
    data: () => ({ a: amt('gold', 8), b: amt('gold', 15), c: amt('gold', 11), w: fee('wood', 3.5) }),
    title: () => '왕도에서 온 수집가',
    text: () => '왕도의 이름난 수집가가 루카의 그림을 보러 왔습니다. ' + ({
      1: '그림을 보고 고개를 두 번 끄덕이더니 "잘 그렸군요"라고 하였습니다. 루카는 그 말이 세상에서 가장 슬프다고 합니다.',
      2: '코가 둘인 초상화 앞에서 한 시간째 말을 잇지 못하고 있습니다. 방금 "코가 하나인 그림은 이제 못 보겠다"고 하였습니다.',
      3: '그림 속 얼굴을 영지민들과 하나하나 견주어 보더니, 핍만은 끝내 찾지 못하였습니다. 핍은 바로 옆에 서 있었습니다.',
      4: '성벽 앞에 앉아 염소와 두 시간째 눈을 맞추고 있습니다. 먼저 눈을 돌린 쪽은 수집가였습니다.',
    }[F('t_painter')] || '그림 앞에서 한참 동안 말이 없습니다.'),
    choices: d => {
      const f = F('t_painter'), g = f === 2 ? d.b : f >= 3 ? d.c : d.a;
      return [
        sure(f === 4 ? '성벽 돌째로 판다' : '그림을 판다', { gold: g, mood: -4, end: 'end_painterSold' }, f === 4 ? '수집가가 그림이 그려진 돌만 하나씩 빼 갔다. 성벽은 새로 쌓았고 금고는 묵직해졌다.' : '그림이 왕도로 떠났다. 벽에 네모난 자국이 남았는데, 루카는 그것도 작품이라고 한다.'),
        sure('루카에게 화실을 지어 준다', { end: 'end_painterStudio' }, '화실이 문을 열자 먼 고을에서도 배우러 온다. 이제 이 영지의 간판에는 코가 하나나 둘씩 그려져 있다.', { cost: { wood: d.w } }),
        sure('영지에 남겨 둔다', { mood: 7, end: 'end_painterKeep' }, '수집가는 아쉬워하며 돌아가 온 왕도에 소문을 냈다. 그림이 있는 마을에 살고 싶다는 사람들이 찾아온다.'),
      ];
    },
    late: [{ end: 'end_painterKeep' }, '수집가는 답을 기다리는 동안 그림을 실컷 보고 만족하여 돌아갔다.'],
  };

  // =====================================================
  //  이야기 6: 이름 없는 편지   t_letter: 1 수프, 2 답장, 3 핍 / 두 번째 뒤 11 이불을 놓음, 12 서랍에 넣음
  // =====================================================
  D.letter = {
    icon: '✉️', get weight() { return season() === 'winter' ? 24 : 9; }, once: true,
    data: () => ({ f: fee('food', 1.5) }),
    title: () => '이름 없는 편지',
    text: () => (season() === 'winter' ? '겨울마다 오는 이름 없는 편지가 올해도 왔습니다.' : '겨울마다 오던 이름 없는 편지가 올해는 철보다 일찍 왔습니다.')
      + ' "그해 겨울의 수프 한 그릇을 잊지 않았습니다." 봉투에는 나무 단추 하나가 들어 있고, 발자국은 문 앞에서 끊겨 있습니다.',
    choices: d => [
      sure('문 앞에 수프를 내놓는다', { mood: 2, flag: ['t_letter', 1], next: ['letterReply', 480] }, '아침에 보니 그릇이 비어 있었다. 설거지까지 되어 있었다.', { cost: { food: d.f } }),
      sure('답장을 써서 걸어 둔다', { flag: ['t_letter', 2], next: ['letterReply', 480] }, '무어라 쓸지 몰라 "별말씀을"이라고만 적었다. 이튿날 답장은 사라지고 없었다.', { note: '답이 올지도 모른다' }),
      sure('핍을 문 앞에 세운다', { mood: 1, flag: ['t_letter', 3], next: ['letterReply', 480] }, '핍은 밤새 눈을 부릅뜨고 지켰다고 한다. 아침에 보니 핍의 주머니에도 단추가 하나 들어 있었다.'),
    ],
    late: [{ next: ['letterReply', 480] }, '편지는 책상 위에 놓여 있었다. 누군가 단추가 굴러떨어지지 않게 접시를 받쳐 두었다.'],
  };
  D.letterReply = {
    icon: '📨', weight: 0,
    data: () => ({ g: fee('gold', 2.5) }),
    title: () => '두 번째 편지',
    text: () => '두 번째 편지가 왔습니다. ' + ({
      1: '"수프는 여전히 조금 싱겁더군요. 그 맛이 그리웠습니다."',
      2: '"글씨가 참 작으시더군요. 손이 시리셨나 봅니다."',
      3: '"파수꾼께서 문에 기대어 주무시기에 목도리를 둘러 드렸습니다."',
    }[F('t_letter')] || '"잘 지내시는 듯하여 마음이 놓입니다."') + ' 이번에는 단추가 둘이고, 부탁이 하나 적혀 있습니다. "남쪽 다리 밑에 이불 세 채만 놓아 주시겠습니까."',
    choices: d => [
      sure('새 이불 세 채를 놓아 둔다', { mood: 2, flag: ['t_letter', 11], next: ['letterLast', 600] }, '핍이 이불을 들고 갔다가, 베개도 있어야 한다며 자기 것을 두고 왔다.', { cost: { gold: d.g } }),
      sure('집집마다 이불을 거둔다', { mood: -4, flag: ['t_letter', 11], next: ['letterLast', 600] }, '다들 투덜거리며 이불을 내놓았다. 바스티안이 가장 크게 투덜거리며 가장 두꺼운 것을 내놓았다.'),
      sure('편지를 서랍에 넣는다', { flag: ['t_letter', 12], next: ['letterLast', 600] }, '서랍을 닫았다. 단추 셋이 안에서 달그락거렸다.', { note: '아무것도 들지 않는다' }),
    ],
    late: [{ flag: ['t_letter', 12], next: ['letterLast', 600] }, '편지는 다른 서류 밑에 깔렸다.'],
  };
  D.letterLast = {
    icon: '🧥', weight: 0,
    data: () => ({ w: fee('wood', 3), g: fee('gold', 2.5) }),
    title: () => (F('t_letter') === 12 ? '마지막 편지' : '단추 장수의 방문'),
    text: () => (F('t_letter') === 12
      ? '마지막 편지가 왔습니다. "이제 그만 보내겠습니다. 그래도 수프는 고마웠습니다." 봉투에는 단추 대신 실 한 가닥이 들어 있습니다.'
      : '단추 장수가 아이 둘을 데리고 찾아왔습니다. 어느 추운 겨울, 이 영지에서 수프 한 그릇을 얻어먹고 다시 길을 나선 사람입니다. 외투에는 단추가 하나도 없습니다. 모두 편지에 넣어 보냈기 때문입니다.'),
    choices: d => (F('t_letter') === 12 ? [
      risk('이제라도 이불을 들고 나선다', 0.6,
        [{ pop: 3, mood: 8, end: 'end_letterLate' }, '다리 밑에서 세 사람을 만났다. 이불은 조금 늦었지만 충분히 따뜻하였다.'],
        [{ mood: 3 }, '다리 밑에는 발자국만 남아 있었다. 이불은 다음에 올 사람을 위해 두고 왔다.'], { cost: { gold: d.g } }),
      sure('실을 간직한다', { mood: -2, end: 'end_letterThread' }, '실은 장부에 묶어 두었다. 그 뒤로 이 영지의 수프는 조금 더 짭짤해졌다.', { note: '이야기는 여기서 끝난다' }),
    ] : [
      sure('함께 살자고 한다', { pop: 3, mood: 5, end: 'end_letterHome' }, '세 사람이 영지에 짐을 풀었다. 첫날 저녁 수프는 단추 장수가 끓였고, 과연 싱겁지 않았다.', { need: () => room() > 0, why: '민가에 빈자리가 없음' }),
      sure('단추 가게를 내준다', { end: 'end_letterShop' }, '광장에 단추 가게가 생겼다. 멀리서도 단추를 사러 온다. 이제 이 영지에는 단추가 떨어진 외투가 없다.', { cost: { wood: d.w } }),
      sure('외투에 단추를 달아 준다', { mood: 12, end: 'end_letterCoat' }, '모아 둔 단추를 온 영지가 한 땀씩 나누어 달아 주었다. 바스티안은 바늘귀가 작다고 투덜거리며 코를 훌쩍였다.'),
    ]),
    late: [{ mood: 1, end: 'end_letterThread' }, '문 앞에 실 한 가닥과 "다녀갑니다"라는 쪽지가 남아 있었다.'],
  };

  // =====================================================
  //  이야기 7: 거대한 호박   t_pumpkin: 1 보통, 2 거름, 3 언덕만 함
  // =====================================================
  D.pumpkin = {
    icon: '🎃', weight: 15, once: true, when: () => season() !== 'winter',
    data: () => ({ c: fee('food', 2), f: amt('food', 6) }),
    title: () => '릴리의 호박',
    text: () => '릴리가 심은 호박이 하룻밤 사이에 사람만큼 자랐습니다. 비결을 묻자 "날마다 칭찬해 주었어요"라고 합니다. 농부들이 밭에 나가 무에게 말을 걸기 시작하였습니다.',
    choices: d => [
      sure('거름을 듬뿍 준다', { flag: ['t_pumpkin', 2], next: ['pumpkinBig', 480] }, '거름을 주자 호박이 트림을 하였다는 보고가 들어왔다. 보고한 사람은 핍이다.', { cost: { food: d.c }, note: '더 크게 자란다' }),
      sure('칭찬만 계속하게 한다', { mood: 2, flag: ['t_pumpkin', 1], next: ['pumpkinBig', 600] }, '온 마을이 지나가며 한마디씩 칭찬하였다. 바스티안은 "나쁘지 않다"고 하였다. 최고의 칭찬이다.'),
      sure('지금 따서 수프를 끓인다', { food: d.f, mood: -4 }, '맛있는 수프였다. 릴리는 두 그릇을 먹으면서 두 그릇만큼 울었다.', { note: '이야기는 여기서 끝난다' }),
    ],
    late: [{ flag: ['t_pumpkin', 1], next: ['pumpkinBig', 600] }, '아무도 말리지 않아 호박은 계속 자랐다.'],
  };
  D.pumpkinBig = {
    icon: '🎃', weight: 0,
    data: () => ({ f: amt('food', 6), w: fee('wood', 2.5) }),
    title: () => '길을 막은 호박',
    text: () => `호박이 ${F('t_pumpkin') === 2 ? '창고' : '민가'}만 해졌습니다. 빵집 문이 막혀 손님들이 창문으로 드나듭니다. 호박 위에는 핍이 올라가 있습니다. 망루보다 낮고 푹신하여 마음에 든다고 합니다.`,
    choices: d => [
      risk('더 키운다', F('t_pumpkin') === 2 ? 0.7 : 0.5,
        [{ flag: ['t_pumpkin', 3], next: ['pumpkinGiant', 600] }, '호박이 밤새 우지끈 소리를 내며 자랐다. 핍은 아침에 내려오는 데 한참이 걸렸다.', '훨씬 더 커짐'],
        [{ food: d.f, mood: 3 }, '호박이 시원하게 터졌다. 지붕도 담장도 핍도 주황빛이 되었고, 한동안 끼니마다 호박이었다.']),
      sure('품평회에 내보낸다', { next: ['pumpkinFair', 420] }, '한스 여섯이 달려들어 호박을 수레에 실었다. 수레가 먼저 주저앉아 새 수레를 구하였다.', { note: '이웃 영주의 순무와 겨룬다' }),
      sure('속을 파서 집을 만든다', { pop: 2, mood: 3, end: 'end_pumpkinHouse' }, '창문 넷에 굴뚝 하나를 냈다. 겨울에도 따뜻하고, 배가 고프면 벽을 조금 먹으면 된다.', { cost: { wood: d.w } }),
    ],
    late: [d => ({ food: Math.max(1, nice(d.f * 0.5)), mood: 3 }), '기다리다 못한 호박이 스스로 터졌다. 고양이까지 주황빛이 되었다.'],
  };
  D.pumpkinGiant = {
    icon: '⛰️', weight: 0,
    data: () => ({ f: amt('food', 14) }),
    title: () => '언덕이 된 호박',
    text: () => `호박이 성보다 커졌습니다. 이웃 영지의 지도에는 이미 '주황 언덕'으로 실렸고, 등산객도 셋 다녀갔습니다. 릴리는 지금도 날마다 칭찬하고 있습니다.`,
    choices: d => [
      sure('사흘 동안 호박 잔치를 연다', { food: d.f, mood: 8, end: 'end_pumpkinFeast' }, '호박 수프, 호박 파이, 호박 구이, 그리고 이름을 정하지 못한 호박 요리가 나왔다. 언덕은 사흘 만에 평지가 되었다.'),
      sure('씨앗을 거두어 심는다', { end: 'end_pumpkinSeed' }, '씨앗 하나가 방패만 하였다. 농부들이 심고 나서 한 시간씩 칭찬하였더니 밭이 달라졌다.'),
      sure('왕도 품평회로 굴려 보낸다', { next: ['pumpkinFair', 480] }, '온 영지가 밀고, 비탈이 거들었다. 가는 길에 다리 하나와 표지판 넷에게 사과하였다.', { note: '이 크기라면 승산이 크다' }),
    ],
    late: [{ mood: 4, end: 'end_pumpkinFeast' }, '참다못한 영지민들이 저마다 숟가락을 들고 언덕으로 올라갔다.'],
  };
  D.pumpkinFair = {
    icon: '🏆', weight: 0,
    data: () => ({ g: amt('gold', 14), s: amt('gold', 4), c: fee('food', 2.5), p: amt('gold', 9) }),
    title: () => '호박 품평회',
    text: () => '왕도 품평회 날입니다. 맞수는 곤트란 경의 순무입니다. 곤트란 경은 순무에 작은 망토까지 입혔고, 심사위원들은 벌써 배가 고파 보입니다.',
    choices: d => [
      risk('크기로 당당히 겨룬다', F('t_pumpkin') === 3 ? 0.8 : 0.5,
        [{ gold: d.g, mood: 5, end: 'end_pumpkinPrize' }, '으뜸상을 받았다. 소감을 말하러 나간 릴리가 호박을 칭찬하자, 호박이 그 자리에서 한 뼘 더 자랐다.'],
        [{ gold: d.s, mood: 2 }, '순무의 망토가 심사위원의 마음을 움직였다. 참가상으로 똑같은 망토를 받아 왔다.']),
      sure('파이를 구워 심사위원에게 낸다', { gold: d.p, mood: 2, end: 'end_pumpkinPie' }, '심사위원들은 접시를 비우고 나서야 심사를 떠올렸다. 급히 만든 "맛있는상"을 받았다.', { cost: { food: d.c } }),
    ],
    late: [d => ({ gold: d.s, mood: 1 }), '품평회는 영주 없이 치러졌다. 호박은 참가상을 받고 혼자 굴러 돌아왔다.'],
  };

  // ---------- 엔진에 넘기기 전에 다듬기 ----------
  // 빠진 숫자(옛 저장, 후속 예약)를 채우고, 결과 함수가 인자 없이 불려도 되게 합니다.
  const checked = new WeakSet(), defs = {};
  for (const id of Object.keys(D)) {
    const s = D[id];
    const fill = d => {
      if (!d || typeof d !== 'object') return s.data ? s.data() : {};
      if (!checked.has(d)) {
        if (s.data) { const f = s.data(); for (const k in f) if (d[k] === undefined || d[k] === null) d[k] = f[k]; }
        checked.add(d);
      }
      return d;
    };
    const def = {
      icon: s.icon, get weight() { return s.weight; }, once: !!s.once,
      when: s.when || (() => true),
      data: s.data || (() => ({})),
      title: d => s.title(fill(d)),
      text: d => s.text(fill(d)),
      choices: d => s.choices(fill(d)),
    };
    if (s.expire) def.expire = () => s.expire();
    else if (s.late) def.expire = d => { const e = s.late[0]; log(s.icon, s.late[1] + apply(typeof e === 'function' ? e(fill(d)) : e), 'misc'); };
    defs[id] = def;
  }
  return defs;
})();

// 이야기의 결말이 남긴 영구 효과
if (typeof registerMod === 'function') {
  registerMod({
    id: 'tales',
    init() { if (!G.flags || typeof G.flags !== 'object') G.flags = {}; },
    bonus(kind) {
      const f = (G && G.flags) || {};
      let s = 0;
      for (const id in TALE_ENDINGS) if (f[id] && TALE_ENDINGS[id].kind === kind) s += TALE_ENDINGS[id].amt;
      return s;
    },
  });
}
