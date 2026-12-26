'use strict';
// =====================================================
//  왕관 없는 땅 - 가신과 칙령
//  가신: 찾아온 인물 셋 중 하나를 맞아들입니다 (G.officers)
//  칙령: 위세가 오를 때마다 석 장 중 하나를 내립니다 (G.prestige, G.decrees)
//  바깥에서 쓰는 이름: Officers, gainPrestige
// =====================================================

const Officers = (() => {
  const MAX_SERVE = 5, MAX_LV = 5, OFFER_GAP = 45, HURT_DAYS = 12;
  const LV_XP = [0, 40, 100, 180, 280];
  const scale = lv => 1 + 0.3 * (lv - 1);          // 5단계면 2.2배
  const pct = v => (v < 0 ? '-' : '+') + Math.round(Math.abs(v) * 100) + '%';
  const say = (text, cls) => { if (typeof toast === 'function') toast(text, cls || 'mine'); };
  const snd = n => { if (typeof Sfx !== 'undefined') Sfx.play(n); };
  const share = (u, k) => { const n = u ? sumUnits(u) : 0; return n ? (u[k] || 0) / n : 0; };
  const season = () => Math.floor((G.day % YEAR_DAYS) / SEASON_DAYS);
  const lands = () => tribeVillages(G.playerId).length;
  const warring = () => enemiesOf(G.playerId).length > 0;
  const peaceful = () => G.tribes.filter(t => t.alive && !t.isPlayer && !atWar(t.id, G.playerId));

  // =====================================================
  //  초상화: 부품을 겹쳐 그린 작은 흉상
  // =====================================================
  const INK = '#2a1c10';
  const HAIR_BACK = {
    long: c => `<path d="M19,25 C17,8 47,8 45,25 C46,36 49,44 47,52 H17 C15,44 18,36 19,25Z" fill="${c}"/>`,
    bob: c => `<path d="M18.5,26 C16,8 48,8 45.500,26 C46.500,33 46,38 44,41 H20 C18,38 17.500,33 18.500,26Z" fill="${c}"/>`,
    curly: c => `<g fill="${c}"><circle cx="20" cy="22" r="6"/><circle cx="19" cy="31" r="6"/><circle cx="20.500" cy="39" r="5"/><circle cx="44" cy="22" r="6"/><circle cx="45" cy="31" r="6"/><circle cx="43.500" cy="39" r="5"/><circle cx="26" cy="15" r="6"/><circle cx="38" cy="15" r="6"/></g>`,
    bun: c => `<circle cx="32" cy="9" r="5.500" fill="${c}"/>`,
    braid: c => `<path d="M43,24 C50,32 46,38 48,43 C50,49 45,52 46,59 L41,58 C41,51 43,48 42,43 C41,37 42,30 40,25Z" fill="${c}"/><path d="M43.500,37 L48,40 M43.500,45 L48.500,47 M42.500,52 L47,54" stroke="${INK}" stroke-width=".9" opacity=".5"/>`,
  };
  const HAIR = {
    short: c => `<path d="M20.500,26 C18,11 29,9 34,10.500 C43,10 46,18 43.500,26 C42.500,22 41,20 39,18.500 C34,21 26,20.500 24,18.500 C22,20.500 21.500,23 20.500,26Z" fill="${c}"/>`,
    swept: c => `<path d="M20.500,27 C16,12 30,6 41,11 C46,14 45,22 43.500,27 C43,22 41.500,19 39,17.500 C33,17 27,18 22.500,24Z" fill="${c}"/>`,
    parted: c => `<path d="M32,12 C40,10 46,16 44,28 C43,23 39,17.500 32,15 C25,17.500 21,23 20,28 C18,16 24,10 32,12Z" fill="${c}"/>`,
    fringe: c => `<path d="M20,28 C17,10 47,10 44,28 L43,22 C39,23 37,21.500 35,22.500 C32,21.500 30,23 27,22 C25,23 22,22 21,23Z" fill="${c}"/>`,
    tonsure: c => `<path d="M21,29 C18.500,22 20,17.500 23.500,16.500 L24.500,21 C22.500,23 22,26 21,29Z M43,29 C45.500,22 44,17.500 40.500,16.500 L39.500,21 C41.500,23 42,26 43,29Z" fill="${c}"/><path d="M23.500,17 C27,18.500 37,18.500 40.500,17 L40,20 C36,21.500 28,21.500 24,20Z" fill="${c}"/>`,
    sides: c => `<path d="M21,31 C18.500,26 19.500,21 22,19 L23,25Z M43,31 C45.500,26 44.500,21 42,19 L41,25Z" fill="${c}"/>`,
    pulled: c => `<path d="M20.500,26 C18,9 46,9 43.500,26 C42,19 38,16.500 32,16.500 C26,16.500 22,19 20.500,26Z" fill="${c}"/><path d="M26,17 L28,14.300 M32,16.500 V13.800 M38,17 L36,14.300" stroke="${INK}" stroke-width=".7" opacity=".4"/>`,
  };
  const BEARD = {
    full: c => `<path d="M21.500,28 C22,33 24,34 27,33.500 C30,32.800 34,32.800 37,33.500 C40,34 42,33 42.500,28 C43.500,38 39,46 32,46 C25,46 20.500,38 21.500,28Z" fill="${c}"/><path d="M29,37 Q32,38.300 35,37" stroke="${INK}" stroke-width="1.100" fill="none"/>`,
    long: c => `<path d="M21.500,28 C22,33 24,34 27,33.500 C30,32.800 34,32.800 37,33.500 C40,34 42,33 42.500,28 C44,40 39,50 32,57 C25,50 20,40 21.500,28Z" fill="${c}"/><path d="M29,37 Q32,38.300 35,37 M28,43 L30,50 M36,43 L34,50 M32,42 V52" stroke="${INK}" stroke-width=".9" fill="none" opacity=".55"/>`,
    goatee: c => `<path d="M28.500,38.300 Q32,40 35.500,38.300 L34,45 L32,46.500 L30,45Z" fill="${c}"/><path d="M27.500,35.300 Q32,33 36.500,35.300" stroke="${c}" stroke-width="1.700" fill="none" stroke-linecap="round"/>`,
    tash: c => `<path d="M32,34 C29,32.500 26,34.500 23.500,38 C27.500,37 30,37 32,35.500 C34,37 36.500,37 40.500,38 C38,34.500 35,32.500 32,34Z" fill="${c}"/>`,
    stubble: c => `<path d="M22.500,31 C24,42 40,42 41.500,31 C41,35 38,35 36,34.500 H28 C26,35 23,35 22.500,31Z" fill="${c}" opacity=".35"/>`,
  };
  const BODY = {
    cloth: (c, t) => `<path d="M5,65 C6,53 17,49 26,46.500 L32,51 L38,46.500 C47,49 58,53 59,65Z" fill="${c}" stroke="${INK}" stroke-width="1.200"/><path d="M26,46.500 L32,56 L38,46.500 L35.500,45.500 L32,50 L28.500,45.500Z" fill="${t}"/>`,
    plate: (c, t) => `<path d="M10,65 C11,55 20,50 26,47 H38 C44,50 53,55 54,65Z" fill="${c}" stroke="${INK}" stroke-width="1.200"/><path d="M4,65 C3,54 11,49.500 19,50.500 C22,54 21,60 19,65Z M60,65 C61,54 53,49.500 45,50.500 C42,54 43,60 45,65Z" fill="${c}" stroke="${INK}" stroke-width="1.200"/><path d="M7,58 C11,54 16,53.500 20.500,55 M57,58 C53,54 48,53.500 43.500,55" stroke="${t}" stroke-width="1.600" fill="none"/><path d="M25,46 C28,50 36,50 39,46 L40,50 C36,54 28,54 24,50Z" fill="${t}" stroke="${INK}" stroke-width=".9"/>`,
    fur: (c, t) => `<path d="M7,65 C8,55 17,51 26,48 H38 C47,51 56,55 57,65Z" fill="${c}" stroke="${INK}" stroke-width="1.200"/><path d="M13,55 L15,50 L19,52 L21,47.500 L25,49.500 L27,45.500 L32,49 L37,45.500 L39,49.500 L43,47.500 L45,52 L49,50 L51,55 L46,56 L43,60 L39,56 L36,60 L32,56 L28,60 L25,56 L21,60 L18,56Z" fill="${t}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/>`,
    robe: (c, t) => `<path d="M5,65 C6,53 17,49.500 25,46.500 C28,50 36,50 39,46.500 C47,49.500 58,53 59,65Z" fill="${c}" stroke="${INK}" stroke-width="1.200"/><path d="M29,51 H35 V65 H29Z" fill="${t}"/><path d="M29,51 V65 M35,51 V65" stroke="${INK}" stroke-width=".6" opacity=".5"/>`,
  };
  const HEAD = {
    open: (c, t) => `<path d="M19,27 C17,8 47,8 45,27 L45.500,38 L41,41 L41.500,25 C37,21.500 27,21.500 22.500,25 L23,41 L18.500,38Z" fill="${c}" stroke="${INK}" stroke-width="1.100" stroke-linejoin="round"/><path d="M30.700,11 H33.300 L33.500,31 L32,33 L30.500,31Z" fill="${t}" stroke="${INK}" stroke-width=".8"/><path d="M19.500,22.500 C26,18.500 38,18.500 44.500,22.500" stroke="${t}" stroke-width="1.500" fill="none"/>`,
    great: (c, t) => `<path d="M18.500,20 C19,9 45,9 45.500,20 L44.500,41 L32,46 L19.500,41Z" fill="${c}" stroke="${INK}" stroke-width="1.200" stroke-linejoin="round"/><path d="M32,12 L45.500,20 L44.500,41 L32,46Z" fill="#000" opacity=".14"/><path d="M21.500,25.500 H42.500 V28.300 H21.500Z" fill="#17100a"/><path d="M30.700,13 H33.300 V45 H30.700Z" fill="${t}" stroke="${INK}" stroke-width=".6"/><g fill="#17100a"><circle cx="25" cy="34" r=".9"/><circle cx="25" cy="37.500" r=".9"/><circle cx="28" cy="35.700" r=".9"/><circle cx="36" cy="35.700" r=".9"/><circle cx="39" cy="34" r=".9"/><circle cx="39" cy="37.500" r=".9"/></g>`,
    kettle: (c, t) => `<path d="M21,21 C22,9 42,9 43,21Z" fill="${c}" stroke="${INK}" stroke-width="1.100"/><path d="M14.500,24 C20,18.500 44,18.500 49.500,24 C44,22.800 20,22.800 14.500,24Z" fill="${c}" stroke="${INK}" stroke-width="1.100" stroke-linejoin="round"/><path d="M21.500,18.500 C27,16.800 37,16.800 42.500,18.500" stroke="${t}" stroke-width="1.700" fill="none"/>`,
    hood: (c, t) => `<path fill-rule="evenodd" d="M32,4 C46,6 50,20 48.500,34 C48,42 45,47 41,50 H23 C19,47 16,42 15.500,34 C14,20 18,6 32,4Z M32,13.500 C24,14 21,20 21.300,27 C21.500,35 26,42.500 32,43 C38,42.500 42.500,35 42.700,27 C43,20 40,14 32,13.500Z" fill="${c}" stroke="${INK}" stroke-width="1.200"/><path d="M32,13.500 C24,14 21,20 21.300,27 C21.500,35 26,42.500 32,43 C38,42.500 42.500,35 42.700,27 C43,20 40,14 32,13.500Z" fill="none" stroke="${t}" stroke-width="1.500"/>`,
    cap: (c, t) => `<path d="M18,20.500 C15,9 34,3.500 44,9 C51,13 50,19 45,20.500 C37,17.500 26,17.500 18,20.500Z" fill="${c}" stroke="${INK}" stroke-width="1.100"/><path d="M19,20.500 C27,17 37,17 45,20.500" stroke="${t}" stroke-width="2" fill="none"/>`,
    feather: (c, t) => `${HEAD.cap(c, t)}<path d="M42,14 C46,5 54,3 58,5 C56,11 50,15 43,17Z" fill="${t}" stroke="${INK}" stroke-width=".9"/><path d="M43,16 L55,6.500" stroke="${INK}" stroke-width=".7" opacity=".6"/>`,
    circlet: (c, t) => `<path d="M20.500,21.500 C26,18.500 38,18.500 43.500,21.500 L43.300,23.700 C38,20.900 26,20.900 20.700,23.700Z" fill="${c}" stroke="${INK}" stroke-width=".7"/><circle cx="32" cy="20.500" r="2" fill="${t}" stroke="${INK}" stroke-width=".7"/>`,
    scarf: (c, t) => `<path d="M19.500,23 C17,8 47,8 44.500,23 C38,18.500 26,18.500 19.500,23Z" fill="${c}" stroke="${INK}" stroke-width="1.100"/><path d="M44,20 L52,24 L49,27 L53,32 L46,29 L43.500,24Z" fill="${c}" stroke="${INK}" stroke-width="1"/><g fill="${t}"><circle cx="26" cy="16" r="1.100"/><circle cx="32" cy="14" r="1.100"/><circle cx="38" cy="16" r="1.100"/></g>`,
  };
  const EXTRA = {
    scar: `<path d="M37.500,22.500 L39.500,32" stroke="#8a4a38" stroke-width="1.200" stroke-linecap="round"/>`,
    patch: `<path d="M20.500,21 L43,26" stroke="${INK}" stroke-width="1.100"/><path d="M24,24.300 L31,25.700 C31,30 25,30.500 24,24.300Z" fill="${INK}"/>`,
    glasses: `<g fill="rgba(255,255,255,.25)" stroke="#6b5232" stroke-width="1.100"><circle cx="27.300" cy="27.500" r="3.500"/><circle cx="36.700" cy="27.500" r="3.500"/><path d="M30.800,27.200 H33.200"/></g>`,
    earring: `<circle cx="20.800" cy="33.500" r="1.500" fill="none" stroke="#d9b040" stroke-width="1.200"/>`,
    freckle: `<g fill="#a8623c" opacity=".7"><circle cx="25" cy="31.500" r=".6"/><circle cx="27" cy="32.500" r=".6"/><circle cx="37" cy="32.500" r=".6"/><circle cx="39" cy="31.500" r=".6"/></g>`,
    paint: `<path d="M23.500,30.500 L28,31.700 M23.800,33 L27.500,34 M40.500,30.500 L36,31.700 M40.200,33 L36.500,34" stroke="#3f6f8c" stroke-width="1.300" stroke-linecap="round"/>`,
  };
  function portrait(id, cls) {
    const p = WHO[id].p, f = p.f;   // f: 여성 얼굴선
    const face = f ? 'M22,25 C22,13.500 42,13.500 42,25 C42,33 37.500,41.500 32,41.500 C26.500,41.500 22,33 22,25Z' : 'M21.500,25 C21.500,13.500 42.500,13.500 42.500,25 C42.500,31 41,37 37.500,40 C34.500,42.300 29.500,42.300 26.500,40 C23,37 21.500,31 21.500,25Z';
    const brow = p.brow || p.hair;
    let s = `<svg class="off-face ${cls || ''}" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${p.bg}"/><circle cx="32" cy="28" r="25" fill="#fff" opacity=".13"/><path d="M0,64 L64,0 V64Z" fill="#000" opacity=".07"/>`;
    if (p.back) s += HAIR_BACK[p.back](p.hair);
    s += `<path d="M27,36 H37 V48 L32,52 L27,48Z" fill="${p.skin}" stroke="${INK}" stroke-width=".9"/><path d="M27,39 Q32,45 37,39 V44 L27,42Z" fill="#000" opacity=".2"/>`;
    s += BODY[p.body](p.c, p.t);
    if (p.head !== 'great') {
      s += `<path d="M21.800,26 C19,25 19.500,32 22.500,32Z M42.200,26 C45,25 44.500,32 41.500,32Z" fill="${p.skin}" stroke="${INK}" stroke-width=".8"/>`;
      s += `<path d="${face}" fill="${p.skin}" stroke="${INK}" stroke-width="1.100"/><path d="M33,15.500 C41,16 43,22 42.300,27 C42,34 38,40.500 33,41.300 C37,36 35,30 36,25 C36.500,21 35,18 33,15.500Z" fill="#6b3414" opacity=".16"/>`;
      // 눈, 눈썹, 코, 입
      s += [27.300, 36.700].map(x => `<path d="M${x - 2.600},27.600 Q${x},25.300 ${x + 2.600},27.600 Q${x},29.300 ${x - 2.600},27.600Z" fill="#fbf3e2"/><circle cx="${x}" cy="27.400" r="1.250" fill="${p.eye || INK}"/><path d="M${x - 2.900},27.500 Q${x},${f ? 24.700 : 25.200} ${x + 2.900},27.500" stroke="${INK}" stroke-width="${f ? 1.300 : 1}" fill="none" stroke-linecap="round"/>`).join('');
      const a = p.stern ? 1.300 : -0.300;
      s += `<path d="M23.800,${23.600 - a} L30,${23.600 + a * 0.600} M40.200,${23.600 - a} L34,${23.600 + a * 0.600}" stroke="${brow}" stroke-width="${f ? 1.200 : 1.800}" stroke-linecap="round"/>`;
      s += `<path d="M32,27.500 L30.500,32.300 Q32,33.400 33.500,32.500" stroke="#7a4426" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      s += f ? `<path d="M29.300,36.500 Q32,35.200 34.700,36.500 Q32,38.900 29.300,36.500Z" fill="#a8483c"/>` : `<path d="M28.800,36.800 Q32,${p.stern ? 36.200 : 38.300} 35.200,36.800" stroke="#7a3a26" stroke-width="1.200" fill="none" stroke-linecap="round"/>`;
      if (p.beard) s += BEARD[p.beard](p.hair);
      for (const e of p.x || []) if (e !== 'patch') s += EXTRA[e];
      if (p.front) s += HAIR[p.front](p.hair);
    }
    if (p.head) s += HEAD[p.head](p.hc, p.ht);
    if ((p.x || []).includes('patch')) s += EXTRA.patch;
    return s + '</svg>';
  }

  // =====================================================
  //  가신 열여섯 명
  //  장수: atk(이끌고 나설 때), def(머무는 영지), sp(고유 능력), skill(전투 기술)
  //  내정관: gov(다스림 보정)
  // =====================================================
  const GEN = 'gen', GOV = 'gov';
  const WHO = {
    torgan: { name: '토르간', epi: '철벽 노장', role: GEN, atk: 0.05, def: 0.18,
      sp: { text: s => `부대에 창병이 절반 이상이면 공격력 ${pct(0.08 * s)} 추가`, f: (k, c, s) => (k === 'atk' && share(c.a && c.a.units, 'spear') >= 0.5 ? 0.08 * s : 0) },
      skill: ['방패벽', '방패를 맞붙여 적의 공격을 막아 냅니다', 1.16],
      bio: ['영주 셋을 섬기는 동안 성문을 한 번도 빼앗기지 않았습니다.', '비 오기 전날이면 무릎이 쑤신다고 합니다.'], say: '제가 있는 성은 쉽게 안 무너집니다.',
      p: { bg: '#5d6a58', skin: '#e2b48e', hair: '#d9d5cc', front: 'sides', beard: 'long', body: 'plate', c: '#7d8086', t: '#b08d3c', stern: 1, x: ['scar'] } },
    bianca: { name: '비앙카', epi: '선봉 창기사', role: GEN, atk: 0.11, def: 0.08,
      sp: { text: s => `기병이 있는 적을 공격하면 공격력 ${pct(0.09 * s)} 추가`, f: (k, c, s) => (k === 'atk' && c.v && c.v.units && c.v.units.cav > 0 ? 0.09 * s : 0) },
      skill: ['선봉 돌격', '맨 앞에서 달려 나가 적의 앞줄을 무너뜨립니다', 1.2],
      bio: ['열여섯 살에 창 시합에서 우승하고 상금 대신 군마를 받았습니다.', '지는 것보다 기다리는 것을 더 싫어합니다.'], say: '맨 앞자리는 제 겁니다. 양보 못 해요.',
      p: { bg: '#7b3a30', skin: '#f0c9a6', hair: '#a63a1f', back: 'long', front: 'swept', body: 'plate', c: '#8c8f96', t: '#a33327', f: 1, stern: 1, eye: '#3d6b4a' } },
    sigrun: { name: '시그룬', epi: '북쪽 숲 궁수', role: GEN, atk: 0.09, def: 0.1,
      sp: { text: s => `겨울이거나 부대에 궁병이 3분의 1을 넘으면 공격력 ${pct(0.09 * s)} 추가`, f: (k, c, s) => (k === 'atk' && (season() === 3 || share(c.a && c.a.units, 'archer') > 0.33) ? 0.09 * s : 0) },
      skill: ['집중 사격', '모두 함께 활을 쏴 적의 기세를 꺾습니다', 1.19],
      bio: ['북쪽 숲에서 혼자 겨울을 난 사냥꾼입니다.', '말수는 적지만 활은 거의 빗나가지 않습니다.'], say: '바람이 바뀌었어요. 지금 쏘면 됩니다.',
      p: { bg: '#4a6478', skin: '#f3d6bd', hair: '#e3cf96', front: 'parted', body: 'fur', c: '#46586a', t: '#cfc6b4', head: 'hood', hc: '#5b7488', ht: '#dcd6c6', f: 1, eye: '#4a86a8', x: ['paint'] } },
    ragna: { name: '라그나', epi: '날쌘 기수', role: GEN, atk: 0.08, def: 0.04, speed: 0.2,
      sp: { text: s => `부대에 기병이 3분의 1을 넘으면 공격력 ${pct(0.1 * s)} 추가`, f: (k, c, s) => (k === 'atk' && share(c.a && c.a.units, 'cav') > 0.33 ? 0.1 * s : 0) },
      skill: ['옆구리 기습', '기병이 언덕을 돌아 적의 옆을 공격합니다', 1.21],
      bio: ['걷기보다 말타기를 먼저 배웠다고 자랑하는 기수입니다.', '지도 없이도 길을 잃지 않습니다.'], say: '적이 말에 오르기도 전에 도착할게요.',
      p: { bg: '#8a6a35', skin: '#d9a273', hair: '#6b3a1c', back: 'braid', front: 'pulled', body: 'fur', c: '#5f4a2c', t: '#b9793a', f: 1, x: ['freckle'], eye: '#6b4a1c' } },
    konrad: { name: '콘라드', epi: '빚 많은 기사', role: GEN, atk: 0.15, def: 0.05,
      sp: { text: s => `다른 가문을 공격하면 공격력 ${pct(0.05 * s)} 추가`, f: (k, c, s) => (k === 'atk' && c.foe >= 0 ? 0.05 * s : 0) },
      skill: ['정면 돌파', '갑옷을 믿고 적진 한가운데로 돌진합니다', 1.22],
      bio: ['빚쟁이가 알아볼까 봐 투구를 벗지 않습니다.', '그래도 칼 솜씨는 모두가 인정합니다.'], say: '이기면 보수는 넉넉히 주십시오. 갚을 빚이 많습니다.',
      p: { bg: '#4c4a5c', skin: '#e2b48e', hair: '#3a2a1c', body: 'plate', c: '#8f949c', t: '#6e5aa0', head: 'great', hc: '#a4a9b1', ht: '#c9a24a' } },
    molina: { name: '몰리나', epi: '전직 산적 두목', role: GEN, atk: 0.09, def: 0.04,
      sp: { text: s => `이끄는 부대의 전리품 ${pct(0.3 * s)}, 약탈할 때 공격력 ${pct(0.07 * s)} 추가`, f: (k, c, s) => (k === 'loot' ? 0.3 * s : k === 'atk' && c.a && c.a.type === 'raid' ? 0.07 * s : 0) },
      skill: ['샛길 기습', '남들이 모르는 샛길로 적의 뒤를 공격합니다', 1.2],
      bio: ['고갯길에서 멋대로 통행세를 걷던 산적 두목입니다.', '이제는 영주님 밑에서 당당하게 살겠다고 합니다.'], say: '훔치는 건 그만뒀어요. 전쟁터에서는 빼고요.',
      p: { bg: '#5b4a3a', skin: '#c98d62', hair: '#231811', back: 'curly', front: 'fringe', body: 'cloth', c: '#6b2f2a', t: '#d9c08a', head: 'scarf', hc: '#a8382c', ht: '#f0d9a0', f: 1, x: ['earring'], eye: '#3a2412' } },
    barto: { name: '바르토', epi: '성문 파괴자', role: GEN, atk: 0.09, def: 0.07,
      sp: { text: s => `성벽이 있는 영지를 공격하면 공격력 ${pct(0.1 * s)} 추가`, f: (k, c, s) => (k === 'atk' && c.v && c.v.b && c.v.b.wall > 0 ? 0.1 * s : 0) },
      skill: ['성문 부수기', '커다란 나무망치로 적의 성문을 부숩니다', 1.2],
      bio: ['대장간에서 일하다 망치를 든 채로 군대에 들어왔습니다.', '부수지 못할 문은 없다고 믿습니다.'], say: '문이 잠겼다고요? 그럼 부수면 됩니다.',
      p: { bg: '#6a4630', skin: '#c88a5e', hair: '#2c1d13', front: 'sides', beard: 'full', body: 'cloth', c: '#5a3c24', t: '#c9a56a', head: 'kettle', hc: '#7f8288', ht: '#8a5a24', stern: 1 } },
    ines: { name: '이네스', epi: '약속의 기사', role: GEN, atk: 0.09, def: 0.13,
      sp: { text: s => `공격력과 방어력 ${pct(0.03 * s)} 추가, 다쳤을 때 쉬는 기간 절반`, f: (k, c, s) => (k === 'atk' || k === 'def' ? 0.03 * s : 0) },
      skill: ['사기 북돋기', '큰 소리로 외쳐 병사들에게 용기를 줍니다', 1.18],
      bio: ['한번 한 약속은 반드시 지키는 기사입니다.', '약속 시간보다 늘 한 시간 먼저 와 있습니다.'], say: '영주님을 지키겠습니다. 약속합니다.',
      p: { bg: '#5a6f86', skin: '#8f5b3a', hair: '#1f1712', back: 'bob', front: 'short', body: 'plate', c: '#b9bec6', t: '#e0c876', head: 'open', hc: '#c4c9d1', ht: '#e0c876', f: 1, eye: '#2a1a10' } },
    ugo: { name: '우고', epi: '농부 출신 신병', role: GEN, atk: 0.06, def: 0.07, learn: 1.7,
      sp: { text: () => '우고가 얻는 경험치 +70%', f: () => 0 },
      skill: ['무작정 돌격', '겁 없이 적에게 뛰어듭니다', 1.17],
      bio: ['빌린 투구를 쓰고 찾아온 농부 집안의 막내입니다.', '누구보다 빨리 배웁니다.'], say: '저, 어디에 서면 됩니까? 맨 앞이요? 좋습니다!',
      p: { bg: '#74803f', skin: '#efc39a', hair: '#b98a3e', front: 'short', body: 'cloth', c: '#7a6a3c', t: '#e3d4a8', x: ['freckle'], eye: '#4a6a2c' } },
    clement: { name: '클레멘트', epi: '꼼꼼한 수도사', role: GOV, gov: { prod: 0.09 },
      bio: ['수도원 창고의 살림을 맡았던 회계 담당입니다.', '계산이 맞지 않으면 잠을 못 잡니다.'], say: '밀이 세 알 모자라네요. 꼭 찾아내겠습니다.',
      p: { bg: '#7a6138', skin: '#edc6a2', hair: '#6e4c2c', front: 'tonsure', body: 'robe', c: '#5b4028', t: '#d8c49a', x: ['glasses'] } },
    hanel: { name: '하넬', epi: '솜씨 좋은 석공', role: GOV, gov: { 'build.cost': -0.08, 'prod.stone': 0.08 },
      bio: ['돌을 두드려 소리만 들어도 어디가 약한지 압니다.', '공사비가 떨어져 성당을 짓다 만 도시가 세 곳이나 됩니다.'], say: '좋은 돌이네요. 백 년은 버티겠습니다.',
      p: { bg: '#6d6a63', skin: '#d6a27a', hair: '#574a3f', front: 'short', beard: 'full', body: 'cloth', c: '#77695a', t: '#c8b796', head: 'cap', hc: '#4f5a4c', ht: '#a08c5a' } },
    odette: { name: '오데트', epi: '노련한 외교관', role: GOV, gov: { rel: 0.25, 'train.cost': -0.04 },
      month: s => { for (const t of peaceful()) addRel(G.playerId, t.id, 0.8 * s); }, extra: s => `10일마다 전쟁 중이 아닌 가문과의 관계 +${(0.8 * s).toFixed(1)}`,
      bio: ['여러 가문의 궁정에서 일해 본 외교관입니다.', '정작 자기 고향이 어디인지는 말해 주지 않습니다.'], say: '전쟁은 돈이 많이 들죠. 편지는 거의 공짜고요.',
      p: { bg: '#6b4468', skin: '#f2d0b2', hair: '#3b2418', back: 'bun', front: 'parted', body: 'robe', c: '#6a3a68', t: '#e2c26c', head: 'circlet', hc: '#d9b64e', ht: '#8a2f4a', f: 1, eye: '#5a3a78' } },
    pherin: { name: '페이린', epi: '숲속 약초꾼', role: GOV, gov: { cap: 0.08, 'prod.food': 0.06 }, extra: () => '장수가 다쳤을 때 쉬는 기간 12일 → 9일',
      bio: ['약초를 팔러 왔다가 다친 사람들을 돌보느라 눌러앉았습니다.', '약이 쓰다고 투덜대도 꿀은 절대 넣어 주지 않습니다.'], say: '쓰죠? 그러니까 다음부터는 다치지 마세요.',
      p: { bg: '#48603f', skin: '#e8bd94', hair: '#7a3f1e', back: 'long', front: 'fringe', body: 'cloth', c: '#4a5a34', t: '#c6b37a', head: 'hood', hc: '#5f7844', ht: '#b9a45e', f: 1, eye: '#3f6a34' } },
    dugan: { name: '두간', epi: '인심 좋은 곡물상', role: GOV, gov: { 'prod.food': 0.14, 'train.cost': -0.05 },
      bio: ['흉년에도 곡식값을 올리지 않아 망할 뻔한 상인입니다.', '병사는 잘 먹어야 잘 싸운다는 말을 입에 달고 삽니다.'], say: '굶고 이기는 군대는 없습니다. 일단 드시죠.',
      p: { bg: '#8c6428', skin: '#eab98e', hair: '#4a2f1a', front: 'short', beard: 'tash', body: 'fur', c: '#6b3b22', t: '#c89a56', head: 'cap', hc: '#7a2f28', ht: '#d9b04a' } },
    selestin: { name: '셀레스틴', epi: '떠돌이 음유시인', role: GOV, gov: { xp: 0.18, rel: 0.1 },
      bio: ['영주님의 활약을 노래로 만들어 퍼뜨립니다.', '조금 부풀린 노래 덕분에 이웃 땅에는 영주님이 거인인 줄 아는 사람도 있습니다.'], say: '있는 그대로 부르면 재미가 없잖아요.',
      p: { bg: '#3f6470', skin: '#f0c8a2', hair: '#c79a48', back: 'bob', front: 'swept', beard: 'goatee', body: 'cloth', c: '#2f6a72', t: '#e3c878', head: 'feather', hc: '#2c5560', ht: '#d9a23c', eye: '#3a6a7a' } },
    nora: { name: '노라', epi: '말 조련사', role: GOV, gov: { speed: 0.07 },
      sp: { text: s => `기병 모집 비용 ${pct(-0.1 * s)}`, f: (k, c, s) => (k === 'train.cost' && c.k === 'cav' ? -0.1 * s : 0) },
      bio: ['아무리 사나운 말도 노라의 휘파람 소리에는 얌전해집니다.', '사람 이름은 잊어도 말 이름은 잊지 않습니다.'], say: '쉬, 겁내지 마. 아, 영주님 말고 말한테 한 얘기예요.',
      p: { bg: '#8a5a3a', skin: '#a56b42', hair: '#33221a', back: 'braid', front: 'pulled', body: 'cloth', c: '#8a6a3c', t: '#4a5f38', f: 1, eye: '#2e1c10' } },
  };
  for (const id in WHO) WHO[id].id = id;
  const GOV_LABEL = { prod: '모든 자원 생산량', 'prod.food': '식량 생산량', 'prod.stone': '석재 생산량', 'build.cost': '건설 비용', 'train.cost': '모집 비용', rel: '선물로 오르는 관계', xp: '가문 경험치 획득량', cap: '병사 한도', speed: '행군 속도' };
  // 둘이 함께 있으면 생기는 덤
  const PAIRS = [
    { a: 'torgan', b: 'ugo', name: '스승과 제자', text: '방어력 +6%', m: { def: 0.06 } },
    { a: 'bianca', b: 'konrad', name: '창 시합 라이벌', text: '공격력 +6%', m: { atk: 0.06 } },
    { a: 'ragna', b: 'nora', name: '말 전문가들', text: '행군 속도 +12%', m: { speed: 0.12 } },
    { a: 'clement', b: 'dugan', name: '알뜰한 살림꾼들', text: '모든 자원 생산량 +7%', m: { prod: 0.07 } },
    { a: 'odette', b: 'selestin', name: '말솜씨 좋은 두 사람', text: '선물로 오르는 관계 +20%, 가문 경험치 획득량 +10%', m: { rel: 0.2, xp: 0.1 } },
    { a: 'barto', b: 'hanel', name: '성벽 전문가들', text: '건설 비용 -7%, 공격력 +3%', m: { 'build.cost': -0.07, atk: 0.03 } },
    { a: 'sigrun', b: 'pherin', name: '숲에서 온 두 사람', text: '방어력 +4%, 식량 생산량 +6%', m: { def: 0.04, 'prod.food': 0.06 } },
    { a: 'molina', b: 'ines', name: '기사와 산적', text: '공격력 +3%, 전리품 +20%', m: { atk: 0.03, loot: 0.2 } },
  ];

  // ---------- 저장 칸 ----------
  registerDefaults(g => {
    const o = g.officers = g.officers && !Array.isArray(g.officers) ? g.officers : {};
    o.roster = (o.roster || []).filter(x => x && WHO[x.id]);
    o.offers = o.offers || {};
    o.told = o.told || {};
    if (o.nextOffer == null) o.nextOffer = Math.max(8, g.day + 2);
    if (o.nextTale == null) o.nextTale = g.day + 30;
    if (o.n == null) o.n = 0;
    g.prestige = g.prestige || { xp: 0, lvl: 0, pending: 0 };
    for (const k of ['xp', 'lvl', 'pending']) if (!Number.isFinite(g.prestige[k])) g.prestige[k] = 0;
    const d = g.decrees = g.decrees && !Array.isArray(g.decrees) ? g.decrees : {};
    d.own = (d.own || []).filter(id => DECREE[id]);
    d.offers = d.offers || {};
    if (d.free == null) d.free = 1;
  });

  // ---------- 조회 ----------
  const roster = () => (G && G.officers ? G.officers.roster : []);
  const mine = id => roster().find(o => o.id === id) || null;
  const armyOf = id => [...G.armies, ...(G.battles || [])].find(a => a.owner === G.playerId && a.officer === id) || null;
  const resting = o => o.rest > G.day;
  const ready = o => !resting(o) && !armyOf(o.id);
  const isGen = o => WHO[o.id].role === GEN;
  const usable = () => roster().filter(o => isGen(o) && ready(o));
  const homeId = () => { const c = capital(G.playerId); return c ? c.id : null; };
  const stationed = v => roster().filter(o => isGen(o) && ready(o) && o.at === v.id).sort((a, b) => WHO[b.id].def * scale(b.lvl) - WHO[a.id].def * scale(a.lvl))[0] || null;
  const pairsOn = () => PAIRS.filter(p => mine(p.a) && mine(p.b));

  // ---------- 보정 ----------
  let leading = null;    // 방금 계산한 공격의 장수 (전리품 계산에 이어 씁니다)
  registerMod((k, tid, c) => {
    if (!G.officers || tid !== G.playerId || !roster().length) return 0;
    let s = 0;
    for (const p of pairsOn()) s += p.m[k] || 0;
    for (const o of roster()) {
      const w = WHO[o.id];
      if (w.role !== GOV || resting(o)) continue;
      s += (w.gov[k] || 0) * scale(o.lvl);
      if (w.sp) s += w.sp.f(k, c, scale(o.lvl));
    }
    let g = null;
    if (k === 'atk') { g = c.a && c.a.officer != null ? mine(c.a.officer) : null; leading = g; }
    else if (k === 'loot') g = c.a ? mine(c.a.officer) : leading;
    else if (k === 'def' && c.v) g = stationed(c.v);
    if (g) { const w = WHO[g.id], x = scale(g.lvl); s += (k === 'atk' ? w.atk : k === 'def' ? w.def : 0) * x + w.sp.f(k, c, x); }
    return s;
  });

  // ---------- 성장과 부상 ----------
  function addXp(o, n) {
    if (o.lvl >= MAX_LV) return;
    o.xp += n * (WHO[o.id].learn || 1);
    while (o.lvl < MAX_LV && o.xp >= LV_XP[o.lvl]) {
      o.lvl++;
      say(`${j(WHO[o.id].name, '이')} 성장했습니다. 레벨 ${o.lvl} 달성! ${o.lvl === MAX_LV ? '최고 레벨입니다.' : '능력이 더 강해졌습니다.'}`, 'mine');
      snd('good');
    }
    markDirty();
  }
  function hurt(o) {
    let n = HURT_DAYS;
    if (o.id === 'ines') n *= 0.5;
    if (mine('pherin')) n *= 0.67;
    o.rest = G.day + Math.ceil(n); o.why = '부상'; o.at = homeId();
    log('🩹', `${j(WHO[o.id].name, '이')} 전투에서 다쳐 ${Math.ceil(n)}일 동안 쉬게 되었다.`, 'leader', 1, [G.playerId]);
  }
  on('armySent', ({ a }) => {
    if (a.owner !== G.playerId || a.officer == null) return;
    const o = mine(a.officer);
    if (!o || !isGen(o) || resting(o)) { delete a.officer; return; }
    o.at = null;
    const sp = WHO[o.id].speed;
    if (sp) a.arrive = a.depart + (a.arrive - a.depart) / (1 + sp * scale(o.lvl) * 0.8);
  });
  on('armyHome', ({ a, v }) => {
    if (a.owner !== G.playerId || a.officer == null) return;
    const o = mine(a.officer); if (o) o.at = v.id;
  });
  let caps = new Set();   // 다른 가문의 수도 (함락하면 표시가 사라지므로 미리 적어 둡니다)
  function markCaps() { caps = new Set(G.villages.filter(v => v.capital && v.owner >= 0 && v.owner !== G.playerId).map(v => v.id)); }
  on('newGame', () => { markCaps(); if (G.legacyOfficer > 0) G.officers.nextOffer = 3; }); on('loaded', () => { markCaps(); reconcile(); });

  on('battle', x => {
    const pid = G.playerId, att = x.attId === pid, wasCap = att && x.conquered && caps.has(x.v.id);
    // 가신
    const o = att ? (x.a.officer != null ? mine(x.a.officer) : null) : roster().find(q => isGen(q) && !resting(q) && !armyOf(q.id) && q.at === x.v.id);
    if (o) {
      if (x.win) { if (att && x.conquered) o.at = x.v.id; addXp(o, (att ? 26 : 22) + (x.conquered ? 8 : 0)); }
      else { hurt(o); addXp(o, 12); }
    }
    // 칙령의 효과
    fire('battle', Object.assign({ att, lost: att ? x.r.attLost : x.r.defLost }, x));
    // 위세
    const real = sumUnits(x.before) >= 4;       // 빈 마을을 거듭 치는 것은 자랑거리가 못 됩니다
    if (x.win) gain(att ? (x.conquered ? (x.v.id === G.throne ? 80 : wasCap ? 70 : x.defId < 0 ? 30 : 45) : real ? 15 : 3) : 25);
    markCaps();
    if (wasCap && G.villages.filter(v => v.owner === pid).length) offer();
  });

  // 장수가 어디에도 없는 채로 남지 않도록 날마다 맞춥니다
  function reconcile() {
    for (const o of roster()) {
      if (!isGen(o) || armyOf(o.id)) continue;
      const v = o.at != null ? G.villages[o.at] : null;
      if (!v || v.owner !== G.playerId) o.at = homeId();
    }
    if (G.prestige.pending > 0 && !G.events.some(e => e.type === 'decree')) queueEvent('decree', { key: 'L' + (G.prestige.lvl - G.prestige.pending + 1) });
  }
  on('day', ({ day }) => {
    if (!player().alive) return;
    reconcile();
    gain(0.8 + 0.15 * lands());      // 넓은 가문은 가만히 있어도 이름이 퍼집니다
    if (day % MONTH_DAYS === 0) {
      for (const o of roster()) if (!isGen(o) && !resting(o)) { addXp(o, 14); if (WHO[o.id].month) WHO[o.id].month(scale(o.lvl)); }
      fire('month', {});
    }
    if (day % SEASON_DAYS === 0) fire('season', {});
    if (day >= G.officers.nextOffer) {
      G.officers.nextOffer = day + OFFER_GAP;
      if (roster().length < MAX_SERVE) offer();
    }
    if (day >= G.officers.nextTale) {
      const t = TALES.filter(x => !G.officers.told[x.id] && x.who.every(id => mine(id) && !resting(mine(id)) && day - mine(id).since >= 15) && (!x.when || x.when()));
      if (t.length) { const s = pick(t); G.officers.told[s.id] = day; queueEvent('officerTale', { id: s.id }); G.officers.nextTale = day + rint(28, 45); }
      else G.officers.nextTale = day + 5;
    }
  });
  on('goal', () => gain(12));
  on('allied', ({ al }) => {     // 같은 동맹에서 두 번 얻지 않습니다
    const s = G.prestige.al = G.prestige.al || {};
    if (al && !s[al.id]) { s[al.id] = 1; gain(25); }
  });

  // ---------- 받아들이기 ----------
  function join(id) {
    if (!WHO[id] || mine(id) || roster().length >= MAX_SERVE) return false;
    roster().push({ id, lvl: 1, xp: 0, at: WHO[id].role === GEN ? homeId() : null, rest: 0, since: G.day });
    log('🤝', `${WHO[id].epi} ${j(WHO[id].name, '이')} 우리 가문의 가신이 되었다.`, 'leader', 2, [G.playerId]);
    markDirty();
    return true;
  }
  function rollThree(want) {
    const pool = shuffle(Object.keys(WHO).filter(id => !mine(id)));
    const out = (want || []).filter(id => pool.includes(id)).slice(0, 3);
    const add = f => { const id = pool.find(q => !out.includes(q) && f(q)); if (id && out.length < 3) out.push(id); };
    if (!out.some(id => WHO[id].role === GEN)) add(id => WHO[id].role === GEN);
    if (!out.some(id => WHO[id].role === GOV)) add(id => WHO[id].role === GOV);
    add(id => PAIRS.some(p => (p.a === id && mine(p.b)) || (p.b === id && mine(p.a))) && chance(0.5));
    while (out.length < 3 && pool.some(q => !out.includes(q))) add(() => true);
    return shuffle(out);
  }
  // 이야기나 다른 모듈에서도 부릅니다. ids를 주면 그 인물을 먼저 넣습니다
  function offer(ids) {
    if (!G.officers || G.events.some(e => e.type === 'officerJoin' || e.type === 'officerSwap')) return false;
    const three = rollThree(ids);
    if (!three.length) return false;
    const key = 'o' + (++G.officers.n);
    G.officers.offers = { [key]: three };
    queueEvent('officerJoin', { key });
    return true;
  }
  const roleName = w => (w.role === GEN ? '장수' : '내정관');
  function effects(id, lv) {
    const w = WHO[id], s = scale(lv), out = [];
    if (w.role === GEN) {
      out.push(`이끄는 부대 공격력 ${pct(w.atk * s)}, 머무는 영지 방어력 ${pct(w.def * s)}`);
      if (w.speed) out.push(`이끄는 부대 행군 속도 ${pct(w.speed * s * 0.8)}`);
    } else out.push(Object.entries(w.gov).map(([k, v]) => `${GOV_LABEL[k]} ${pct(v * s)}`).join(', '));
    if (w.sp) out.push(w.sp.text(s));
    if (w.extra) out.push(w.extra(s));
    return out;
  }
  const skillOf = o => { const [name, desc, m] = WHO[o.id].skill; return { name, desc, mul: +(m + 0.03 * (o.lvl - 1)).toFixed(2) }; };
  const pairNote = id => { const p = PAIRS.find(q => (q.a === id && mine(q.b)) || (q.b === id && mine(q.a))); return p ? `${WHO[p.a === id ? p.b : p.a].name}와 함께 있으면 ${p.text}`.replace(/(.)와 함께/, (m, c) => j(c, '과') + ' 함께') : ''; };

  EVENTS.officerJoin = d => {
    const ids = (G.officers.offers[d.key] || []).filter(id => !mine(id));
    if (!ids.length) return null;
    const gift = 100 + G.day, full = roster().length >= MAX_SERVE;
    return { icon: '🤝', title: '가신 후보가 찾아왔습니다', cls: 'officers',
      text: `가신이 되고 싶다는 사람들입니다. 한 명만 고를 수 있습니다. 장수는 부대를 이끌고, 내정관은 영지 살림을 돕습니다.${full ? '\n지금은 빈자리가 없어서, 새로 받으려면 기존 가신 한 명을 내보내야 합니다.' : ''}`,
      choices: ids.map(id => {
        const w = WHO[id], pn = pairNote(id);
        return { label: `${w.epi} ${w.name}`, sub: `${roleName(w)} · ${effects(id, 1).join('\n')}${pn ? '\n' + pn : ''}\n${w.bio[0]}`,
          iconHtml: portrait(id), icon: '', cls: 'offcard ' + w.role, fn() {
            if (roster().length >= MAX_SERVE) { G.events.unshift({ type: 'officerSwap', data: { who: id }, day: G.day }); return; }
            delete G.officers.offers[d.key]; join(id); snd('good');
            return `${w.name}: "${w.say}"`;
          } };
      }).concat([{ label: '아무도 받지 않는다', sub: `대신 목재, 석재, 식량을 ${gift}씩 얻습니다`, icon: '📦', cls: 'offnone', fn() {
        delete G.officers.offers[d.key];
        for (const r of RES) player().res[r] += gift;
        return `목재, 석재, 식량을 ${gift}씩 얻었습니다.`;
      } }]) };
  };
  EVENTS.officerSwap = d => {
    const w = WHO[d.who];
    if (!w || mine(d.who)) return null;
    const enter = () => { G.officers.offers = {}; join(d.who); snd('good'); return `${w.name}: "${w.say}"`; };
    if (roster().length < MAX_SERVE) return { icon: '🤝', title: '새 가신', text: `${j(w.name, '을')} 가신으로 받습니다.`, choices: [{ label: '가신으로 받는다', fn: enter }] };
    return { icon: '🕯️', title: '누구를 내보낼까요?', cls: 'officers',
      text: `${j(w.name, '을')} 받으려면 기존 가신 한 명을 내보내야 합니다. 내보낸 가신의 레벨은 사라집니다.`,
      choices: roster().map(o => ({ label: `${WHO[o.id].name} · 레벨 ${o.lvl}`, sub: armyOf(o.id) ? '행군 중이라 내보낼 수 없습니다' : effects(o.id, o.lvl).join(' · '), iconHtml: portrait(o.id), icon: '', cls: 'offcard ' + WHO[o.id].role, disabled: !!armyOf(o.id),
        fn() { G.officers.roster = roster().filter(q => q !== o); log('🕯️', `${j(WHO[o.id].name, '이')} 우리 가문을 떠났다.`, 'leader', 1, [G.playerId]); return enter(); } }))
        .concat([{ label: `${j(w.name, '을')} 받지 않는다`, icon: '🚪', cls: 'offnone', fn() { G.officers.offers = {}; } }]) };
  };

  // =====================================================
  //  가신들의 이야기
  // =====================================================
  const xpTo = (id, n) => { const o = mine(id); if (o) addXp(o, n); };
  const away = (id, n, why) => { const o = mine(id); if (o) { o.rest = G.day + n; o.why = why; if (isGen(o)) o.at = homeId(); } };
  const spend = c => { const r = player().res; for (const k in c) r[k] -= c[k]; };
  const has = c => Object.keys(c).every(k => player().res[k] >= c[k]);
  const recruits = (k, n) => { const v = capital(G.playerId); if (v) v.units[k] += n; };
  const TALES = [
    { id: 'ugoHome', who: ['ugo'], make: () => ({ title: '고향에서 온 편지',
      text: '우고가 어머니의 편지를 들고 찾아왔습니다.\n\n"고향 밭에 뿌릴 씨앗이 모자란답니다. 영주님, 도와주실 수 있을까요?"',
      choices: [
        { label: '씨앗을 보내 준다', sub: '식량 -90 · 우고 경험치 +93', disabled: !has({ food: 90 }), fn() { spend({ food: 90 }); xpTo('ugo', 55); return '우고: "정말 고맙습니다! 두 배로 열심히 하겠습니다!"'; } },
        { label: '고향에 다녀오라고 한다', sub: '우고가 10일 동안 자리를 비움 · 수도에 창병 +8', fn() { away('ugo', 10, '고향 방문'); recruits('spear', 8); return '우고가 고향으로 떠났습니다. 소식을 들은 고향 청년 8명이 창병이 되겠다고 먼저 찾아왔습니다.'; } }] }) },
    { id: 'konradDebt', who: ['konrad'], make: () => ({ title: '빚쟁이가 찾아왔습니다',
      text: '빚쟁이 셋이 성문 앞에서 콘라드에게 돈을 갚으라고 소리칩니다.\n\n"제 빚이 맞습니다. 지금은 한 푼도 없는데, 어떡하죠?"',
      choices: [
        { label: '빚을 대신 갚아 준다', sub: '목재 -110, 석재 -110 · 콘라드 경험치 +90', disabled: !has({ wood: 110, stone: 110 }), fn() { spend({ wood: 110, stone: 110 }); xpTo('konrad', 90); return '콘라드: "이 은혜는 전쟁터에서 갚겠습니다."'; } },
        { label: '결투로 해결하게 한다', sub: '이길 확률 65% · 이기면 가문 경험치 +25, 지면 콘라드가 다쳐 8일 쉼', fn() { if (chance(0.65)) { gain(25); return '콘라드가 결투에서 이겨 빚을 없앴습니다. 우리 가문의 이름도 널리 알려졌습니다.'; } away('konrad', 8, '부상'); return '콘라드가 결투에서 져 다쳤습니다. 그래도 빚은 절반으로 줄었습니다.'; } }] }) },
    { id: 'molinaGang', who: ['molina'], make: () => ({ title: '몰리나의 옛 부하들',
      text: '한밤중에 몰리나의 옛 산적 부하들이 배가 고프다며 찾아왔습니다.\n\n"가끔 물건을 훔치긴 해도 착한 애들이에요. 받아 주실래요?"',
      choices: [
        { label: '모두 병사로 받는다', sub: '수도에 창병 +9, 궁병 +5 · 전쟁 중이 아닌 가문과의 관계 -3', fn() { recruits('spear', 9); recruits('archer', 5); for (const t of peaceful()) addRel(G.playerId, t.id, -3); return '몰리나: "고마워요! 그래도 귀한 물건은 잘 숨겨 두세요."'; } },
        { label: '먹을 것을 주고 돌려보낸다', sub: '식량 -60 · 전쟁 중이 아닌 가문과의 관계 +5 · 몰리나 경험치 +25', disabled: !has({ food: 60 }), fn() { spend({ food: 60 }); for (const t of peaceful()) addRel(G.playerId, t.id, 5); xpTo('molina', 25); return '산적이 사라졌다며 이웃 가문들이 고마워합니다.'; } }] }) },
    { id: 'torganLast', who: ['torgan'], make: () => ({ title: '토르간의 부탁',
      text: '토르간이 훈련장을 둘러보다가 찾아왔습니다.\n\n"신병들이 방패 드는 법도 모릅니다. 열흘만 제게 맡겨 주십시오."',
      choices: [
        { label: '신병 훈련을 맡긴다', sub: '토르간이 10일 동안 자리를 비움 · 수도에 창병 +12', fn() { away('torgan', 10, '훈련'); recruits('spear', 12); return '토르간이 신병 훈련을 시작했습니다. 창병 12명이 새로 들어왔습니다.'; } },
        { label: '전투에 집중해 달라고 한다', sub: '토르간 경험치 +50', fn() { xpTo('torgan', 50); return '토르간: "허허, 아직 제가 쓸모가 있나 봅니다."'; } }] }) },
    { id: 'odetteSpy', who: ['odette'], make: () => ({ title: '오데트를 데려가려는 가문',
      text: '이웃 가문이 오데트에게 편지를 보냈습니다. 자기네로 오면 봉급을 두 배로 주겠다고 합니다.\n\n"저는 갈 생각이 없어요. 영주님은 어떻게 하시겠어요?"',
      choices: [
        { label: '오데트를 믿고 맡긴다', sub: '가문 경험치 +20 · 오데트 경험치 +25', fn() { gain(20); xpTo('odette', 25); return '오데트가 활짝 웃으며 제안을 거절했습니다.'; } },
        { label: '정중한 거절 편지를 함께 쓴다', sub: '전쟁 중이 아닌 가문과의 관계 +7', fn() { for (const t of peaceful()) addRel(G.playerId, t.id, 7); return '예의 바른 답장이 소문나 여러 가문이 우리를 좋게 봅니다.'; } }] }) },
    { id: 'pherinFever', who: ['pherin'], make: () => ({ title: '이웃 마을의 전염병',
      text: '이웃 가문의 마을에 전염병이 퍼졌습니다. 페이린이 약초를 챙겨 들고 찾아왔습니다.\n\n"남의 땅이라도 아픈 사람은 도와야죠. 보내 주세요."',
      choices: [
        { label: '보내 준다', sub: '페이린이 12일 동안 자리를 비움 · 전쟁 중이 아닌 가문과의 관계 +8 · 가문 경험치 +20', fn() { away('pherin', 12, '치료 봉사'); for (const t of peaceful()) addRel(G.playerId, t.id, 8); gain(20); return '페이린이 떠났습니다. 여러 가문이 고맙다는 편지를 보내왔습니다.'; } },
        { label: '우리 영지부터 돌보게 한다', sub: '식량 +80 · 페이린 경험치 +28', fn() { player().res.food += 80; xpTo('pherin', 28); return '페이린은 아쉬워했지만 우리 백성들을 정성껏 돌봤습니다.'; } }] }) },
    { id: 'inesMolina', who: ['ines', 'molina'], make: () => ({ title: '몰리나의 수배서',
      text: '이네스가 낡은 수배서를 꺼냈습니다. 산적 시절 몰리나의 얼굴이 그려져 있습니다.\n\n이네스: "제가 삼 년이나 쫓던 산적이 당신이었군요."\n몰리나: "제 코가 이렇게 크다고요? 너무하네요."',
      choices: [
        { label: '수배서를 태우고 화해시킨다', sub: '이네스, 몰리나 경험치 +35씩', fn() { xpTo('ines', 35); xpTo('molina', 35); return '두 사람은 지난 일을 잊고 악수했습니다.'; } },
        { label: '수배서를 연회장에 걸어 자랑한다', sub: '가문 경험치 +25', fn() { gain(25); return '유명한 산적도 우리 편이 되었다는 소문이 퍼졌습니다.'; } }] }) },
    { id: 'torganUgo', who: ['torgan', 'ugo'], make: () => ({ title: '스승과 제자의 훈련',
      text: '토르간과 훈련하던 우고가 백 번째로 넘어졌습니다.\n\n토르간: "그렇게 넘어지고도 또 일어나는 놈은 처음 본다."\n우고: "이길 때까지 할 겁니다, 스승님!"',
      choices: [
        { label: '우고에게 새 투구를 준다', sub: '석재 -60 · 우고 경험치 +102', disabled: !has({ stone: 60 }), fn() { spend({ stone: 60 }); xpTo('ugo', 60); return '우고: "드디어 제 투구가 생겼습니다! 감사합니다!"'; } },
        { label: '토르간에게 좋은 술을 선물한다', sub: '식량 -40 · 토르간 경험치 +45', disabled: !has({ food: 40 }), fn() { spend({ food: 40 }); xpTo('torgan', 45); return '토르간이 기뻐하며 우고와 술을 나눠 마셨습니다.'; } },
        { label: '그대로 지켜본다', sub: '우고 경험치 +25, 토르간 경험치 +15', fn() { xpTo('ugo', 15); xpTo('torgan', 15); } }] }) },
  ];
  EVENTS.officerTale = d => {
    const t = TALES.find(x => x.id === d.id);
    if (!t || !t.who.every(mine)) return null;
    return Object.assign({ icon: '💬', cls: 'officers tale', html: `<div class="off-duo">${t.who.map(id => portrait(id, 'big')).join('')}</div>` }, t.make());
  };

  // =====================================================
  //  칙령 서른여섯 장
  //  r: 0 평범, 1 귀한, 2 전설 / m: 보정 / on: 때마다 일어나는 일
  // =====================================================
  const RAR = ['일반', '희귀', '전설'], RAR_W = [58, 30, 9];
  const fam = (name, color, set, m, ic, onset) => ({ name, color, set, m, ic, on: onset });
  const TAGS = {
    wall: fam('방어', '#5d7a96', '방어력 +15%, 창병 모집 비용 -15%', (k, c) => (k === 'def' ? 0.15 : k === 'train.cost' && c.k === 'spear' ? -0.15 : 0),
      '<path d="M12,3 L20,6 V12 C20,17 16.500,20 12,22 C7.500,20 4,17 4,12 V6Z"/><path d="M12,6 V19 M7,11 H17" class="cut"/>'),
    horse: fam('진격', '#a8662c', '공격력 +10%, 행군 속도 +15%', k => (k === 'atk' ? 0.1 : k === 'speed' ? 0.15 : 0),
      '<path d="M6,21 C6,15 9,13 9,10 L5,11.500 L3.500,9 L9,4.500 L10,2 L12.500,4.500 C18,5.500 20,11 19.500,21Z"/><circle cx="10.500" cy="7.500" r="1" class="dot"/>'),
    trade: fam('상업', '#8f7a22', '모든 자원 생산량 +12%, 15일마다 영지 1곳당 목재, 석재, 식량을 10씩 얻음', k => (k === 'prod' ? 0.12 : 0),
      '<path d="M12,3 V20 M7,21 H17 M4,7 H20" class="ln"/><path d="M1.500,14 L4.500,7 L7.500,14 A3,2.500 0 0 1 1.500,14Z M16.500,14 L19.500,7 L22.500,14 A3,2.500 0 0 1 16.500,14Z"/>', { season: () => giveAll(10 * lands()) }),
    crown: fam('통치', '#8a3a68', '공격력, 방어력, 모든 자원 생산량 +7%', k => (k === 'atk' || k === 'def' || k === 'prod' ? 0.07 : 0),
      '<path d="M3,18 L2,7 L7.500,11.500 L12,4 L16.500,11.500 L22,7 L21,18Z"/><path d="M4,20.500 H20" class="ln"/>'),
    envoy: fam('외교', '#3f7a5c', '선물로 오르는 관계 +30%, 15일마다 전쟁 중이 아닌 가문 1곳당 목재, 석재, 식량을 20씩 얻음', k => (k === 'rel' ? 0.3 : 0),
      '<path d="M3,5 H21 V19 H3Z"/><path d="M3,6 L12,13 L21,6" class="cut"/><circle cx="12" cy="14.500" r="2.500" class="dot"/>', { season: () => giveAll(20 * peaceful().length) }),
    raid: fam('약탈', '#8f3328', '공격력 +8%, 전리품 +30%', k => (k === 'atk' ? 0.08 : k === 'loot' ? 0.3 : 0),
      '<path d="M8,10 H16 V13 C16,15 14.500,15.500 14,17 L13,22 H11 L10,17 C9.500,15.500 8,15 8,13Z"/><path d="M12,1 C16,4 15,6.500 14.500,9 H9.500 C8,6.500 11,5.500 12,1Z"/>'),
  };
  const giveAll = n => { for (const r of RES) player().res[r] += n; };
  // 돌아온 병사: 싸움이 끝난 뒤 잃은 병력의 일부를 되돌립니다
  function giveBack(x, f) {
    const u = {}; let n = 0;
    for (const k of UNIT_KEYS) { u[k] = Math.round((x.lost[k] || 0) * f); n += u[k]; }
    if (!n) return;
    const ret = x.att && !x.conquered ? G.armies.find(a => a.owner === G.playerId && a.type === 'return' && a.from === x.v.id && a.depart === G.time) : null;
    addUnits(ret ? ret.units : (x.v.owner === G.playerId ? x.v : capital(G.playerId)).units, u);
  }
  const D = (id, tag, r, name, text, m, onx, now) => ({ id, tag, r, name, text, m: m || (() => 0), on: onx, now });
  const DECREE_LIST = [
    // 창벽
    D('spearwall', 'wall', 0, '창병 방패벽', '창병이 절반 이상인 영지의 방어력 +22%', (k, c) => (k === 'def' && share(c.v && c.v.units, 'spear') >= 0.5 ? 0.22 : 0)),
    D('masonry', 'wall', 0, '성벽 공사 지원', '성벽 건설 비용 -35%, 모든 영지의 방어력 +6%', (k, c) => (k === 'build.cost' && c.k === 'wall' ? -0.35 : k === 'def' ? 0.06 : 0)),
    D('drill', 'wall', 0, '창병 훈련소', '창병 모집 비용 -20%, 창병이 절반 이상인 부대의 공격력 +10%', (k, c) => (k === 'train.cost' && c.k === 'spear' ? -0.2 : k === 'atk' && share(c.a && c.a.units, 'spear') >= 0.5 ? 0.1 : 0)),
    D('laststand', 'wall', 1, '작은 가문의 저력', '영지가 10곳보다 적으면, 모자란 1곳마다 모든 영지의 방어력 +5% (영지가 4곳이면 +30%)', k => (k === 'def' ? 0.05 * Math.max(0, 10 - lands()) : 0)),
    D('gatekeep', 'wall', 1, '수비병 치료', '영지 방어에 성공하면 그 전투에서 잃은 병사의 절반이 돌아옵니다', null, { battle: x => { if (!x.att && x.win) giveBack(x, 0.5); } }),
    D('unbroken', 'wall', 2, '철벽 요새', '모든 영지의 방어력 +35%. 방어에 성공할 때마다 그 영지의 성벽이 1단계 오릅니다 (최대 10단계)', k => (k === 'def' ? 0.35 : 0), { battle: x => { if (!x.att && x.win) x.v.b.wall = Math.min(MAX_LEVEL, x.v.b.wall + 1); } }),
    // 기마
    D('swift', 'horse', 0, '빠른 행군', '모든 부대의 행군 속도 +20%, 공격력 +4%', k => (k === 'speed' ? 0.2 : k === 'atk' ? 0.04 : 0)),
    D('stud', 'horse', 0, '군마 목장', '기병 모집 비용 -30%', (k, c) => (k === 'train.cost' && c.k === 'cav' ? -0.3 : 0)),
    D('springhunt', 'horse', 0, '봄여름 공세', '봄과 여름에 모든 부대의 공격력 +14%', k => (k === 'atk' && season() < 2 ? 0.14 : 0)),
    D('wedge', 'horse', 1, '기병 돌격대', '기병이 25%를 넘는 부대의 공격력 +22%', (k, c) => (k === 'atk' && share(c.a && c.a.units, 'cav') > 0.25 ? 0.22 : 0)),
    D('snowpath', 'horse', 1, '겨울 원정', '겨울에 모든 부대의 공격력 +25%, 행군 속도 +20%', k => (season() === 3 ? (k === 'atk' ? 0.25 : k === 'speed' ? 0.2 : 0) : 0)),
    D('thousand', 'horse', 2, '기병 대군단', '모든 부대의 공격력 +20%, 행군 속도 +25%. 15일마다 수도에 기병 5명이 들어옵니다. 대신 식량 생산량 -10%', k => (k === 'atk' ? 0.2 : k === 'speed' ? 0.25 : k === 'prod.food' ? -0.1 : 0), { season: () => recruits('cav', 5) }),
    // 상업
    D('fair', 'trade', 0, '장터 열기', '모든 자원 생산량 +10%', k => (k === 'prod' ? 0.1 : 0)),
    D('mill', 'trade', 0, '물레방아 건설', '식량 생산량 +25%', k => (k === 'prod.food' ? 0.25 : 0)),
    D('charter', 'trade', 0, '벌목과 채석 장려', '목재와 석재 생산량 +15%', k => (k === 'prod.wood' || k === 'prod.stone' ? 0.15 : 0)),
    D('guild', 'trade', 1, '건설 비용 지원', '모든 건물의 건설 비용 -20%', k => (k === 'build.cost' ? -0.2 : 0)),
    D('warbook', 'trade', 1, '전시 생산', '전쟁 중일 때 모든 자원 생산량 +28%', k => (k === 'prod' && warring() ? 0.28 : 0)),
    D('goldroad', 'trade', 2, '황금 무역로', '모든 자원 생산량 +25%. 15일마다 영지 1곳당 목재, 석재, 식량을 20씩 얻습니다', k => (k === 'prod' ? 0.25 : 0), { season: () => giveAll(20 * lands()) }),
    // 왕도
    D('progress', 'crown', 0, '가문 이름 알리기', '가문 경험치 획득량 +25%, 모든 자원 생산량 +4%', k => (k === 'xp' ? 0.25 : k === 'prod' ? 0.04 : 0)),
    D('barrack', 'crown', 0, '막사 확장', '모든 영지의 병사 한도 +20%', k => (k === 'cap' ? 0.2 : 0)),
    D('muster', 'crown', 0, '병사 모집 공고', '모든 병사의 모집 비용 -12%. 고르는 즉시 수도에 창병 8명이 들어옵니다', k => (k === 'train.cost' ? -0.12 : 0), null, () => recruits('spear', 8)),
    D('newland', 'crown', 1, '점령지 병사 모집', '영지를 점령할 때마다 그 영지에 창병 6명이 들어옵니다', null, { battle: x => { if (x.att && x.conquered) x.v.units.spear += 6; } }),
    D('kingroad', 'crown', 1, '넓은 영토의 힘', '우리 영지 1곳마다 공격력과 방어력 +1.8% (최대 +18%)', k => (k === 'atk' || k === 'def' ? Math.min(0.18, 0.018 * lands()) : 0)),
    D('shadow', 'crown', 2, '대영주 선언', '우리 영지가 6곳 이상이면 공격력과 방어력 +25%. 대신 고르는 즉시 모든 가문과의 관계 -10', k => ((k === 'atk' || k === 'def') && lands() >= 6 ? 0.25 : 0), null, () => { for (const t of G.tribes) if (!t.isPlayer && t.alive) addRel(G.playerId, t.id, -10); }),
    // 외교
    D('silver', 'envoy', 0, '선물 외교', '선물로 오르는 관계 +50%. 고르는 즉시 모든 가문과의 관계 +5', k => (k === 'rel' ? 0.5 : 0), null, () => { for (const t of G.tribes) if (!t.isPlayer && t.alive) addRel(G.playerId, t.id, 5); }),
    D('peaceyear', 'envoy', 0, '평화의 번영', '전쟁 중이 아닐 때 모든 자원 생산량 +18%', k => (k === 'prod' && !warring() ? 0.18 : 0)),
    D('letters', 'envoy', 0, '안부 편지', '모든 자원 생산량 +4%. 10일마다 전쟁 중이 아닌 가문과의 관계 +2', k => (k === 'prod' ? 0.04 : 0), { month: () => { for (const t of peaceful()) addRel(G.playerId, t.id, 2); } }),
    D('granary', 'envoy', 1, '이웃과 교역', '관계가 우호 이상인 가문 1곳마다 모든 자원 생산량 +7% (최대 +28%, 전쟁 중인 가문 제외)', k => (k === 'prod' ? Math.min(0.28, 0.07 * peaceful().filter(t => getRel(G.playerId, t.id) >= 15).length) : 0)),
    D('oathshield', 'envoy', 1, '동맹의 방패', '동맹에 속해 있는 동안 방어력 +22%, 공격력 +10%', k => (player().allianceId != null ? (k === 'def' ? 0.22 : k === 'atk' ? 0.1 : 0) : 0)),
    D('seal', 'envoy', 2, '굳건한 동맹', '동맹 가문 1곳마다 공격력과 방어력 +10% (최대 +30%). 10일마다 전쟁 중이 아닌 가문과의 관계 +2', k => { if (k !== 'atk' && k !== 'def') return 0; const al = allianceOf(G.playerId); return al ? Math.min(0.3, 0.1 * (al.members.length - 1)) : 0; }, { month: () => { for (const t of peaceful()) addRel(G.playerId, t.id, 2); } }),
    // 약탈
    D('carts', 'raid', 0, '전리품 수레', '전리품 +50%, 모든 부대의 행군 속도 +8%', k => (k === 'loot' ? 0.5 : k === 'speed' ? 0.08 : 0)),
    D('torches', 'raid', 0, '공격 우선', '모든 부대의 공격력 +13%. 대신 모든 영지의 방어력 -4%', k => (k === 'atk' ? 0.13 : k === 'def' ? -0.04 : 0)),
    D('grudge', 'raid', 0, '패배 설욕', '모든 부대의 공격력 +5%. 전투에서 지면 25일 동안 공격력 +30% 추가', k => (k === 'atk' ? (G.decrees.angry > G.day ? 0.35 : 0.05) : 0), { battle: x => { if (!x.win) G.decrees.angry = G.day + 25; } }),
    D('regroup', 'raid', 1, '부상병 구조', '공격에서 이기면 그 전투에서 잃은 병사의 30%가 돌아옵니다', null, { battle: x => { if (x.att && x.win) giveBack(x, 0.3); } }),
    D('blackflag', 'raid', 1, '약탈 부대', '약탈할 때 공격력 +25%. 전투에서 이길 때마다 목재, 석재, 식량을 25씩 얻습니다', (k, c) => (k === 'atk' && c.a && c.a.type === 'raid' ? 0.25 : 0), { battle: x => { if (x.win) giveAll(25); } }),
    D('wolf', 'raid', 2, '무자비한 약탈', '모든 부대의 공격력 +30%, 전리품 +50%. 대신 10일마다 전쟁 중이 아닌 가문과의 관계 -2', k => (k === 'atk' ? 0.3 : k === 'loot' ? 0.5 : 0), { month: () => { for (const t of peaceful()) addRel(G.playerId, t.id, -2); } }),
  ];
  const DECREE = {};
  for (const d of DECREE_LIST) DECREE[d.id] = d;

  const tagCount = t => G.decrees.own.filter(id => DECREE[id].tag === t).length;
  const setsOn = () => Object.keys(TAGS).filter(t => tagCount(t) >= 3);
  registerMod((k, tid, c) => {
    if (!G.decrees || tid !== G.playerId || !G.decrees.own.length) return 0;
    let s = 0;
    for (const id of G.decrees.own) s += DECREE[id].m(k, c);
    for (const t of setsOn()) s += TAGS[t].m(k, c);
    return s;
  });
  function fire(ev, x) {
    if (!G.decrees || !capital(G.playerId)) return;
    for (const id of G.decrees.own) { const o = DECREE[id].on; if (o && o[ev]) guard('decree.' + id, () => o[ev](x)); }
    for (const t of setsOn()) { const o = TAGS[t].on; if (o && o[ev]) guard('decree.' + t, () => o[ev](x)); }
  }

  // ---------- 위세 ----------
  // n단계에 필요한 위세 합계
  const need = n => Math.round([0, 42, 110, 195, 300][n] ?? 300 + 115 * (n - 4) + 5 * (n - 4) * (n - 5));
  function gain(n) {
    if (!G || !G.prestige || G.over || !(n > 0)) return;
    const p = G.prestige;
    p.xp += n * mult('xp', G.playerId);
    while (p.xp >= need(p.lvl + 1)) {
      p.lvl++; p.pending++;
      queueEvent('decree', { key: 'L' + p.lvl });
      markDirty();
    }
  }
  function rollDecrees(not) {
    let pool = DECREE_LIST.filter(d => !G.decrees.own.includes(d.id));
    const fresh = pool.filter(d => !(not || []).includes(d.id));
    if (fresh.length >= 3) pool = fresh;
    const out = [];
    while (out.length < 3 && pool.length) {
      const d = weightedPick(pool.map(x => [x, (RAR_W[x.r] + (x.r ? G.prestige.lvl * (x.r === 1 ? 1.5 : 1) : 0)) * (tagCount(x.tag) ? 1.5 : 1) * (out.some(o => DECREE[o].tag === x.tag) ? 0.35 : 1)]));
      out.push(d.id); pool = pool.filter(x => x !== d);
    }
    return out;
  }
  function reroll(key) {
    G.decrees.offers[key] = rollDecrees(G.decrees.offers[key]);
    const data = { key };
    G.events = G.events.filter(e => !(e.type === 'decree' && e.data.key === key));
    G.events.unshift({ type: 'decree', data, day: G.day });
    if (typeof UI !== 'undefined' && UI.modal === 'event' && typeof closeModal === 'function') closeModal();   // 닫으면 새 석 장으로 다시 열립니다
    if (typeof UI !== 'undefined') UI.closedAt = 0;
    saveGame();
    snd('card'); markDirty();
  }
  function grant(id) {
    const d = DECREE[id];
    if (!d || G.decrees.own.includes(id)) return false;
    const had = tagCount(d.tag);
    G.decrees.own.push(id);
    if (d.now) guard('decree.' + id, d.now);
    log('📜', `정책 「${d.name}」${j(d.name, '을').slice(d.name.length)} 골랐다.`, 'leader', 1, [G.playerId]);
    if (had === 2) say(`${TAGS[d.tag].name} 정책 3개를 모았습니다. 추가 효과: ${TAGS[d.tag].set}`, 'mine');
    snd('card'); markDirty();
    emit('decree', { id });
    return true;
  }
  const emblem = (tag, r) => `<svg class="dec-ic r${r}" style="--tc:${TAGS[tag].color}" viewBox="0 0 24 24" aria-hidden="true">${TAGS[tag].ic}</svg>`;
  EVENTS.decree = d => {
    const p = G.prestige, key = d.key;
    if (p.pending <= 0) return null;
    let ids = (G.decrees.offers[key] || []).filter(id => DECREE[id] && !G.decrees.own.includes(id));
    if (!ids.length) { ids = G.decrees.offers[key] = rollDecrees(); saveGame(); }
    if (!ids.length) { p.pending = 0; return null; }
    const free = G.decrees.free > 0;
    const def = { icon: '📜', title: '정책을 고르세요', cls: 'decree',
      text: `가문 레벨 ${key.slice(1)} 달성! 정책 하나를 고르세요. 효과는 이번 판이 끝날 때까지 이어집니다.`,
      choices: ids.map(id => {
        const c = DECREE[id], n = tagCount(c.tag);
        return { label: c.name, icon: '', iconHtml: emblem(c.tag, c.r), cls: 'dcard r' + c.r,
          sub: `${c.text}\n고르면 ${TAGS[c.tag].name} 정책 ${Math.min(3, n + 1)}/3${n === 2 ? '\n3개 추가 효과: ' + TAGS[c.tag].set : ''}`,
          fn() { p.pending = Math.max(0, p.pending - 1); delete G.decrees.offers[key]; grant(id); reconcile(); } };
      }) };
    if (free) def.choices.push({ label: '다른 정책 후보를 본다', sub: `무료 ${G.decrees.free}번 남음`, icon: '🔄', cls: 'redraw', fn() { G.decrees.free--; reroll(key); } });
    else def.adSlot = 'decree_reroll';
    return def;
  };
  registerAd('decree_reroll', { label: () => '다른 정책 후보 보기', perGame: 5,
    can: () => !!(G && G.events[0] && G.events[0].type === 'decree' && G.prestige.pending > 0),
    reward: () => { const e = G.events.find(x => x.type === 'decree'); if (e) reroll(e.data.key); } });
  const healable = id => { const o = G && mine(id); return !!(o && resting(o) && o.why === '부상'); };
  registerAd('officer_heal', { label: () => '부상 바로 회복하기', perGame: 4, can: ds => healable(ds.id),
    reward: ds => { const o = mine(ds.id); if (!o) return; o.rest = 0; say(`${j(WHO[o.id].name, '이')} 다 나아서 바로 싸울 수 있습니다.`, 'mine'); snd('good'); markDirty(); } });

  // =====================================================
  //  출정 칸에서 장수 고르기
  // =====================================================
  let chosen, mode = 'attack';     // undefined: 알아서, null: 혼자 보냄
  function current() {
    if (!G || !G.officers) return null;
    const list = usable();
    if (chosen === null) return null;
    if (chosen && list.some(o => o.id === chosen)) return chosen;
    if (mode === 'move') return null;
    const best = list.sort((a, b) => WHO[b.id].atk * scale(b.lvl) - WHO[a.id].atk * scale(a.lvl))[0];
    return best ? best.id : null;
  }
  registerCard('sendform', arg => {
    mode = (arg && arg.mode) || 'attack';
    const gens = roster().filter(isGen);
    if (!gens.length) return '';
    const cur = current(), sel = cur && mine(cur);
    let h = `<div class="off-send"><div class="label">부대를 이끌 장수</div><div class="off-chips"><button class="off-chip none${cur ? '' : ' on'}" data-act="officers:pick" data-id="">장수 없이</button>`;
    for (const o of gens) {
      const ok = ready(o), st = resting(o) ? `${o.why} ${o.rest - G.day}일` : armyOf(o.id) ? '행군 중' : `레벨 ${o.lvl}`;
      h += `<button class="off-chip${o.id === cur ? ' on' : ''}" data-act="officers:pick" data-id="${o.id}" ${ok ? '' : 'disabled'}>${portrait(o.id)}<span>${WHO[o.id].name}<small>${st}</small></span></button>`;
    }
    h += '</div>';
    if (sel) h += `<div class="small muted">${mode === 'move' ? `도착한 영지에 머물며 그곳의 방어력 ${pct(WHO[cur].def * scale(sel.lvl))}` : effects(cur, sel.lvl).map(t => t.replace(/, 머무는 영지.*/, '')).join(' · ')}</div>`;
    return h + '</div>';
  }, 20);
  registerAct('officers:pick', ds => { chosen = ds.id || null; snd('tap'); markDirty(); });

  // =====================================================
  //  가문 탭과 영지 목록 화면
  // =====================================================
  let open = null, moving = null;
  const bar = (v, cls) => `<div class="off-bar ${cls || ''}"><i style="width:${clamp(v * 100, 0, 100).toFixed(0)}%"></i></div>`;
  const pips = lv => `<span class="off-pips" aria-label="레벨 ${lv}">${'<i class="f"></i>'.repeat(lv)}${'<i></i>'.repeat(MAX_LV - lv)}</span>`;
  function prestigeBar() {
    const p = G.prestige, a = need(p.lvl), b = need(p.lvl + 1);
    return { f: (p.xp - a) / (b - a), left: Math.max(1, Math.ceil(b - p.xp)) };
  }
  function status(o) {
    if (resting(o)) return `<span class="chip bad">${o.why} ${o.rest - G.day}일 남음</span>`;
    if (!isGen(o)) return '<span class="chip good">내정 담당</span>';
    const a = armyOf(o.id);
    if (a) return `<span class="chip">${esc(G.villages[a.to].name)}${a.type === 'return' ? ' 귀환 중' : ' 행군 중'}</span>`;
    const v = G.villages[o.at];
    return `<span class="chip good">${v ? esc(v.name) + '에 머무는 중' : '대기 중'}</span>`;
  }
  function officerRow(o) {
    const w = WHO[o.id], on = open === o.id, s = o.lvl >= MAX_LV ? 1 : (o.xp - LV_XP[o.lvl - 1]) / (LV_XP[o.lvl] - LV_XP[o.lvl - 1]);
    let h = `<div class="off-row ${w.role}${resting(o) ? ' rest' : ''}"><button class="off-main" data-act="officers:open" data-id="${o.id}" aria-expanded="${on}">${portrait(o.id)}
      <span class="off-txt"><span class="off-epi">${w.epi}</span><span class="off-name"><b>${w.name}</b><em>${roleName(w)}</em>${pips(o.lvl)}</span>
      <span class="off-eff">${effects(o.id, o.lvl).join('<br>')}</span></span></button><div class="off-foot">${status(o)}${bar(s, 'thin')}</div>`;
    if (resting(o) && o.why === '부상' && typeof adBtn === 'function') h += adBtn('officer_heal', { data: { id: o.id }, cls: 'sm' }) || '';
    if (on) {
      h += `<div class="off-more"><p class="off-say">"${w.say}"</p><p>${w.bio.join('<br>')}</p>`;
      if (w.skill) { const k = skillOf(o); h += `<p><b>전투 기술 「${k.name}」</b> ${k.desc}. 전투마다 한 번 쓸 수 있고, 쓰면 그 전투에서 전투력 ${pct(k.mul - 1)}</p>`; }
      if (isGen(o) && ready(o) && lands() > 1) {
        h += moving === o.id
          ? `<div class="off-chips">${tribeVillages(G.playerId).filter(v => v.id !== o.at).map(v => `<button class="off-chip none" data-act="officers:station" data-id="${o.id}" data-vid="${v.id}">${esc(v.name)}</button>`).join('')}</div>`
          : `<button class="btn sm off-mv" data-act="officers:move" data-id="${o.id}">다른 영지로 보내기 (2일 걸림)</button>`;
      }
      h += '</div>';
    }
    return h + '</div>';
  }
  registerCard('house', () => {
    const p = G.prestige, b = prestigeBar(), own = G.decrees.own;
    let h = `<div class="card off-pres"><div class="off-presrow"><div class="off-lvl"><b>${p.lvl}</b><small>레벨</small></div><div class="off-presinfo"><h3>가문 레벨</h3>${bar(b.f)}
      <span class="small muted">새 정책까지 경험치 ${b.left} 남음</span></div></div><div class="small muted">영지를 점령하거나, 전투에서 이기거나, 동맹을 맺으면 가문 경험치가 크게 오릅니다.</div></div>`;
    h += `<div class="card"><h3>가신 ${roster().length}/${MAX_SERVE}</h3>`;
    if (!roster().length) h += `<p class="small muted">아직 가신이 없습니다. 며칠 안에 첫 가신 후보가 찾아옵니다.</p>`;
    for (const o of roster()) h += officerRow(o);
    if (roster().length && roster().length < MAX_SERVE) h += `<p class="off-empty small">빈자리 ${MAX_SERVE - roster().length}개</p>`;
    const near = PAIRS.filter(q => mine(q.a) || mine(q.b));
    if (near.length) {
      h += `<div class="off-pairs"><div class="off-sub">함께 있으면 좋은 가신</div>`;
      for (const q of near.sort((x, y) => !!(mine(y.a) && mine(y.b)) - !!(mine(x.a) && mine(x.b)))) {
        const full = mine(q.a) && mine(q.b);
        h += `<div class="off-pair${full ? ' on' : ''}"><span class="off-duo2">${portrait(q.a, mine(q.a) ? '' : 'dim')}${portrait(q.b, mine(q.b) ? '' : 'dim')}</span><span><b>${q.name}</b><small>${WHO[q.a].name}, ${WHO[q.b].name} · ${q.text}</small></span></div>`;
      }
      h += '</div>';
    }
    h += `</div><div class="card"><h3>정책 ${own.length}개</h3>`;
    h += `<div class="dec-sets">` + Object.entries(TAGS).map(([t, f]) => { const n = Math.min(3, tagCount(t)); return `<div class="dec-set${n >= 3 ? ' on' : ''}" style="--tc:${f.color}">${emblem(t, 0)}<span>${f.name}<i>${'●'.repeat(n)}${'○'.repeat(3 - n)}</i></span></div>`; }).join('') + '</div>';
    for (const t of setsOn()) h += `<div class="dec-bonus" style="--tc:${TAGS[t].color}"><b>${TAGS[t].name} 정책 3개 효과</b> ${TAGS[t].set}</div>`;
    if (!own.length) h += `<p class="small muted">같은 종류의 정책을 3개 모으면 추가 효과를 얻습니다.</p>`;
    h += own.map(id => DECREE[id]).map(d => `<div class="dec-row r${d.r}">${emblem(d.tag, d.r)}<div><b>${d.name}</b> <small>${RAR[d.r]} · ${TAGS[d.tag].name}</small><div class="small">${d.text}</div></div></div>`).join('');
    return h + '</div>';
  }, 30);
  registerCard('overview', () => {
    const b = prestigeBar();
    return `<button class="off-strip" data-act="tab" data-tab="house"><span class="off-strip-l">가문 레벨 <b>${G.prestige.lvl}</b></span>${bar(b.f)}<span class="off-strip-r">정책 ${G.decrees.own.length} · 가신 ${roster().length}/${MAX_SERVE}</span></button>`;
  }, 15);
  registerAct('officers:open', ds => { open = open === ds.id ? null : ds.id; moving = null; snd('tap'); markDirty(); });
  registerAct('officers:move', ds => { moving = ds.id; snd('tap'); markDirty(); });
  registerAct('officers:station', ds => {
    const o = mine(ds.id), v = G.villages[+ds.vid];
    moving = null; markDirty();
    if (!o || !ready(o) || !v || v.owner !== G.playerId) return;
    o.at = v.id; o.rest = G.day + 2; o.why = '이동';
    say(`${j(WHO[o.id].name, '이')} ${j(v.name, '으로')} 떠났습니다. 2일 뒤 도착합니다.`, 'mine'); snd('march');
  });

  const info = o => (o ? { name: `${WHO[o.id].name}`, icon: portrait(o.id), skill: skillOf(o) } : null);
  return {
    // 고른 장수의 번호. 출정 칸의 승산 계산에 { officer: Officers.pick } 으로 씁니다
    get pick() { return current(); }, set pick(id) { chosen = id; },
    // 출정 직전에 부릅니다. 장수가 없으면 undefined
    take() { const id = current(); chosen = undefined; return id == null ? undefined : id; },
    offer, join, reconcile, portrait, grantDecree: grant, gain,
    list: () => roster().map(o => Object.assign({ name: WHO[o.id].name, role: WHO[o.id].role, busy: !ready(o) }, o)),
    decrees: () => (G && G.decrees ? G.decrees.own.map(id => ({ id, name: DECREE[id].name, tag: TAGS[DECREE[id].tag].name, rarity: DECREE[id].r })) : []),
    battleInfo: a => (a && G.officers && a.owner === G.playerId && a.officer != null ? info(mine(a.officer)) : null),
    defenderInfo: v => (v && G.officers && v.owner === G.playerId ? info(stationed(v)) : null),
    WHO, PAIRS, TAGS, DECREES: DECREE_LIST, need,
  };
})();
function gainPrestige(n) { Officers.gain(n); }
