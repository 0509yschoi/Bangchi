(globalThis.PV = globalThis.PV || {}).data = 'dca9f6e9';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 게임 데이터 테이블 */
(function (G) {
  'use strict';
  const D = (G.D = {});

  D.TITLE = '여신 원정대';
  D.TAGLINE = '여신님이 깜빡한 용사들';
  D.SAVE_KEY = 'bangchi_save_v1';
  /** 올릴 때마다 하나씩 올리는 버전 번호. sw.js의 CACHE 이름에 적힌 숫자와 같아야 한다 (새 버전 알림이 이 둘을 견준다) */
  D.VERSION = 147;
  /** 실제로 서비스하는 주소인지 (미리보기와 개발용 주소가 아닌지). 서비스 워커와 새 버전 확인은 여기서만 켠다 */
  D.LIVE = typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && !/claude|localhost|127\.0\.0\.1/.test(location.hostname);

  // ------------------------------------------------------------ 등급
  D.GRADES = [
    { key: 'g0', name: '일반', color: '#a9b2c3' },
    { key: 'g1', name: '고급', color: '#5fd46b' },
    { key: 'g2', name: '희귀', color: '#4aa8ff' },
    { key: 'g3', name: '영웅', color: '#b872ff' },
    { key: 'g4', name: '전설', color: '#ffb52e' },
    { key: 'g5', name: '신화', color: '#ff4f64' },
  ];

  // ------------------------------------------------------------ 숫자 크기 조절
  // 스테이지, 강화, 장비의 '몇 배씩 커지는' 배율을 모두 같은 지수(SOFT)만큼 줄인다.
  // 서로의 비율(진행 속도)은 거의 그대로이고, 숫자가 커지는 속도만 느려진다.
  D.SOFT = 0.35;
  const soft = (g) => Math.pow(g, D.SOFT);

  // ------------------------------------------------------------ 골드 강화
  // value(L) = base + inc * (r^L - 1) / (r - 1)   |  cost(L) = cost * q^L
  // (비용 배율 q는 골드가 남아돌지 않도록 SOFT보다 가파르게 따로 정함 — tools/sim.js 의 ECON=1 로 확인)
  D.UP = {
    atk:   { name: '공격력', icon: 'ic_st_atk', tone: 'red', base: 10, inc: 2, r: soft(1.035), cost: 6, q: 1.031, max: 99999 },
    hp:    { name: '체력', icon: 'ui_heart_full', tone: 'green', base: 120, inc: 18, r: soft(1.035), cost: 15, q: 1.029, max: 99999 },
    regen: { name: '체력 회복', icon: 'ic_st_regen', tone: 'teal', base: 2, inc: 0.5, r: soft(1.035), cost: 20, q: 1.029, max: 99999, per: '/초' },
    critC: { name: '치명타 확률', icon: 'ic_st_crit', tone: 'orange', base: 0.05, add: 0.002, cost: 40, q: soft(1.07), max: 225, pct: true },
    critD: { name: '치명타 피해', icon: 'ic_st_critd', tone: 'purple', base: 1.5, add: 0.01, cost: 25, q: soft(1.04), max: 3000, pct: true },
    gold:  { name: '골드 획득', icon: 'ic_ingot', tone: 'yellow', base: 0, add: 0.01, cost: 60, q: soft(1.08), max: 1000, pct: true, raw: true },
  };
  D.UP_ORDER = ['atk', 'hp', 'regen', 'critC', 'critD', 'gold'];

  // ------------------------------------------------------------ 특성 (레벨업 포인트)
  D.TRAITS = {
    str: { name: '힘', desc: '공격력', icon: 'ic_st_str', tone: 'red', per: 0.02, max: 99999 },
    vit: { name: '활력', desc: '체력', icon: 'ic_st_vit', tone: 'green', per: 0.02, max: 99999 },
    agi: { name: '민첩', desc: '공격 속도', icon: 'ic_st_agi', tone: 'blue', per: 0.005, max: 200 },
    luk: { name: '행운', desc: '골드와 경험치', icon: 'ic_st_luk', tone: 'yellow', per: 0.01, max: 99999 },
  };
  D.TRAIT_ORDER = ['str', 'vit', 'agi', 'luk'];
  D.TRAIT_RESET_COST = 100;

  // ------------------------------------------------------------ 장비 (등급 6 × 4단계 = 24종)
  D.GEAR = {
    weapon: {
      name: '무기', icon: (i) => 'weapon_' + i, eq: 0.30, own: 0.06, eqLabel: '공격력', ownLabel: '공격력',
      names: ['낡은 단검', '녹슨 검', '병사의 검', '정글도',
        '푸줏간 식칼', '벌목 도끼', '철퇴', '가시 곤봉',
        '전투 망치', '강철 창', '결투가의 검', '카타나',
        '톱날검', '거인의 망치', '기사단장의 검', '숲의 지팡이',
        '홍염의 지팡이', '루비 대검', '용사의 대검', '황금 성검',
        '왕가의 보검', '천공의 성검', '심연의 대검', '종말의 검'],
    },
    armor: {
      name: '방어구', icon: (i) => 'ic_armor_' + i, eq: 0.30, own: 0.06, eqLabel: '체력', ownLabel: '체력',
      names: ['짐승 가죽', '가죽 갑옷', '수습생 로브', '고리 갑옷',
        '여행자 로브', '강화 고리 갑옷', '비늘 갑옷', '황동 고리 갑옷',
        '청동 비늘 갑옷', '홍동 비늘 갑옷', '흑철 판금 갑옷', '늪룡 갑옷',
        '얼룩룡 갑옷', '빙룡 갑옷', '청룡 비늘 갑옷', '은룡 비늘 갑옷',
        '암흑룡 비늘 갑옷', '수은룡 비늘 갑옷', '진주룡 갑옷', '황금룡 갑옷',
        '불도마뱀 갑주', '비취 판금 갑주', '태양왕의 갑주', '요정왕의 갑주'],
    },
    acc: {
      name: '장신구', icon: (i) => 'ic_acc_' + i, eq: 0.15, own: 0.03, eqLabel: '최종 피해', ownLabel: '골드 획득',
      names: ['뼈 목걸이', '철 목걸이', '물빛 펜던트', '풀빛 펜던트',
        '분홍 펜던트', '백수정 목걸이', '녹수정 목걸이', '홍수정 목걸이',
        '사파이어 목걸이', '에메랄드 목걸이', '루비 목걸이', '푸른 카메오',
        '붉은 카메오', '청십자 메달', '적십자 메달', '금십자 메달',
        '푸른 왕가의 문장', '초록 왕가의 문장', '자색 왕가의 문장', '예지의 눈',
        '태양의 인장', '폭풍의 날개', '생명의 정수', '태고의 심장'],
    },
  };
  D.GEAR_TYPES = ['weapon', 'armor', 'acc'];
  D.GEAR_EQ_GROWTH = soft(1.62);
  D.GEAR_OWN_GROWTH = soft(1.5);
  D.GEAR_ENH_STEP = 0.12;
  D.MERGE_NEED = 5;
  D.gearGrade = (i) => Math.floor(i / 4);
  // 세트 효과: 장착한 무기, 방어구, 장신구 중 가장 낮은 등급이 세트 등급. 공격력과 체력에 더해진다
  D.SET_BONUS = [0.02, 0.04, 0.07, 0.1, 0.15, 0.2];
  D.gearTier = (i) => 4 - (i % 4);          // 4등급(낮음) → 1등급(높음)
  D.gearMaxEnh = (i) => 20 + D.gearGrade(i) * 10;
  D.gearEnhCost = (i, lv) => Math.floor((2 + lv) * (1 + D.gearGrade(i) * 0.6));

  // ------------------------------------------------------------ 스킬
  // type: single | aoe | dot | heal | chain | buff | multi | beam
  D.SKILLS = {
    strike:   { name: '강타', grade: 0, cd: 5, type: 'single', pct: 3.5, desc: '앞의 적 하나를 강하게 내려쳐요.' },
    fireball: { name: '화염구', grade: 0, cd: 7, type: 'aoe', pct: 1.8, radius: 34, desc: '화염구가 터지면서 주변 적 모두에게 피해를 줘요.' },
    icicle:   { name: '얼음창', grade: 1, cd: 6, type: 'single', pct: 6, freeze: 2, desc: '얼음창으로 큰 피해를 주고 2초 동안 얼려요.' },
    poison:   { name: '독안개', grade: 1, cd: 12, type: 'dot', pct: 0.7, ticks: 10, radius: 38, desc: '5초 동안 독안개가 범위 안의 적을 계속 공격해요.' },
    heal:     { name: '치유의 빛', grade: 1, cd: 14, type: 'heal', heal: 0.35, desc: '최대 체력의 일부를 바로 회복해요.' },
    chain:    { name: '연쇄 번개', grade: 2, cd: 8, type: 'chain', pct: 3.2, targets: 5, desc: '번개가 적 5마리까지 튕겨요.' },
    berserk:  { name: '광폭화', grade: 2, cd: 22, type: 'buff', buff: 'berserk', dur: 8, amount: 0.6, desc: '8초 동안 공격력이 크게 올라요.' },
    tornado:  { name: '회오리', grade: 3, cd: 11, type: 'multi', pct: 1.3, hits: 8, radius: 26, desc: '회오리가 나아가며 닿는 적을 여러 번 베어요.' },
    haste:    { name: '신속', grade: 3, cd: 24, type: 'buff', buff: 'haste', dur: 8, amount: 0.8, desc: '8초 동안 공격 속도가 크게 올라요.' },
    meteor:   { name: '유성 낙하', grade: 3, cd: 13, type: 'aoe', pct: 11, radius: 999, desc: '유성이 쏟아져 화면의 모든 적을 강타해요.' },
    spear:    { name: '수정 창', grade: 4, cd: 9, type: 'single', pct: 30, desc: '거대한 수정 창으로 적 하나를 꿰뚫어요. 보스 잡기에 좋아요.' },
    dash:     { name: '돌진 베기', grade: 1, cd: 6, type: 'dash', pct: 4, reach: 3, desc: '번개처럼 돌진해 앞의 적 셋을 베고 돌아와요.' },
    blink:    { name: '섬광 질주', grade: 3, cd: 10, type: 'dash', pct: 9, reach: 99, desc: '화면 끝까지 달리며 지나치는 적을 모두 베어요.' },
    ray:      { name: '심판의 빛', grade: 4, cd: 15, type: 'beam', pct: 18, desc: '심판의 광선이 한 줄에 선 적을 모두 불태워요.' },
  };
  D.SKILL_ORDER = ['strike', 'fireball', 'icicle', 'poison', 'heal', 'chain', 'berserk', 'tornado', 'haste', 'meteor', 'spear', 'ray', 'dash', 'blink'];
  D.SKILL_LV_STEP = 0.08;                        // 레벨당 피해 +8%
  D.SKILL_OWN = [0.02, 0.04, 0.08, 0.15, 0.3];   // 등급별 보유 효과(공격력) / 레벨
  D.SKILL_MAX_LV = 50;
  D.skillNeed = (lv) => Math.min(lv + 1, 12);    // lv → lv+1 에 필요한 중복 수
  D.SKILL_SLOT_UNLOCK = [5, 15, 30, 50];         // 해당 스테이지 클리어 시 슬롯 개방

  // ------------------------------------------------------------ 동료
  // char: 한 줄 성격 / talk: 출전과 레벨업,평소 대사
  D.ALLIES = {
    elf_f:     { name: '리아', title: '엘프 궁수', char: '수다쟁이 막내', grade: 2, interval: 0.9, pct: 0.45, proj: 'fx_parrow', speed: 190, own: { k: 'atk', v: 0.05 }, desc: '화살을 빠르게 쏴요.',
      gossip: "리아는 화살을 줍다가 두 번 넘어졌어요.",
      talk: { hi: '리아 출동! 여신님 보고 계시죠?', up: '헤헤, 더 멀리 쏠 수 있겠다!', idle: ['여신님! 방금 백발백중 보셨어요?', '화살 줍는 것도 일이라구요~', '언니 오빠들, 나만 믿어!', '여신님 오늘 머리 예쁘세요! …아마도?'] } },
    lizard_m:  { name: '가르', title: '도마뱀 전사', char: '과묵한 먹보', grade: 2, interval: 1.3, pct: 0.7, proj: 'tomahawk', speed: 150, own: { k: 'hp', v: 0.05 }, desc: '빙글빙글 도는 도끼를 던져요.',
      gossip: "가르는 그 와중에 고기를 세 번 먹었어요.",
      talk: { hi: '…가르. 간다.', up: '…강해졌다. 고기 먹자.', idle: ['…배고프다.', '도끼. 던진다. 줍는다.', '…여신님. 고기.', '…(우물우물)'] } },
    wizzard_m: { name: '오르도', title: '대마법사', char: '잔소리꾼 할아버지', grade: 3, interval: 1.6, pct: 1.1, proj: 'dart', speed: 160, splash: 22, own: { k: 'critD', v: 0.05 }, desc: '터지는 마력탄으로 주변 적까지 피해를 줘요.',
      gossip: "오르도 할아버지는 \"요즘 여신은…\"을 열두 번 하셨어요.",
      talk: { hi: '어디 이 늙은이 솜씨 좀 보여 줄까.', up: '허허, 회춘하는 기분이로구먼!', idle: ['에잉, 요즘 여신은 소환만 하고 끝이구먼.', '내가 젊었을 땐 말이야…', '허리가… 아이고 허리야.', '이 늙은이도 아직 쓸 만하다네!'] } },
    elf_m:     { name: '카이', title: '정찰병', char: '말 짧은 냉미남', grade: 3, interval: 0.55, pct: 0.4, proj: 'fx_sarrow', speed: 240, own: { k: 'gold', v: 0.05 }, desc: '눈에 안 보일 만큼 빠르게 쏴요.',
      gossip: "카이는 한마디도 안 했어요. 평소랑 같아요.",
      talk: { hi: '카이. 정찰 시작.', up: '좀 더 빨라졌네.', idle: ['느려, 다들.', '이미 다 봤어.', '다음 적, 셋. 아니 넷.', '…여신님 또 딴짓.'] } },
    wizzard_f: { name: '셀렌', title: '빙결 마녀', char: '새침한 츤데레', grade: 4, interval: 1.8, pct: 1.7, proj: 'fx_icicle', speed: 170, freeze: 1.2, own: { k: 'atk', v: 0.12 }, desc: '얼음 송곳으로 적을 얼려요.',
      gossip: "셀렌은 여신님 안 기다렸대요. 근데 계속 화면 쪽만 봤어요.",
      talk: { hi: '불렀어? …딱히 기다린\u00a0건 아니야.', up: '…고, 고맙다고는 안 할 거야.', idle: ['딱히 여신님 기다린\u00a0거 아니거든.', '…추우면 말해. 녹여 줄 생각은 없지만.', '흥, 이 정도는 기본이야.', '여, 여신님이 보든 말든 상관없어!'] } },
    lizard_f:  { name: '시아', title: '독술사', char: '엉뚱한 4차원', grade: 4, interval: 1.0, pct: 1.0, proj: 'sting', speed: 180, own: { k: 'final', v: 0.06 }, desc: '맹독 침을 연달아 뱉어요.',
      gossip: "시아가 보라색 버섯을 먹었는데 멀쩡해요. 신기해요.",
      talk: { hi: '시아 왔어요~ 독 필요한 사람?', up: '독이 더 진해졌어요! 히히.', idle: ['이 버섯 먹어도 될까? 보라색인데.', '여신님께 독 선물 드릴게요! 농담~', '보글보글~ 오늘의 독은 딸기맛!', '저 몬스터 귀엽다. 독 줘야지.'] } },
    knight_f:  { name: '아리아', title: '성기사', char: '여신님 광신도', grade: 5, interval: 2.2, pct: 3.2, proj: 'ray', speed: 260, splash: 26, own: { k: 'atkhp', v: 0.1 }, desc: '성스러운 일격으로 적 무리를 심판해요.',
      gossip: "아리아는 여신님 쪽을 향해 기도만 했어요.",
      talk: { hi: '아리아, 여신님의 부름에 응했습니다!!', up: '여신님의 은총이… 온몸에…!', idle: ['여신님의 뜻대로!', '여신님이 보고 계신다… 흐흐흐.', '오늘의 승리도 여신님께!', '여신님 험담하는 자, 용서 못 한다!'] } },
  };
  D.ALLY_ORDER = ['elf_f', 'lizard_m', 'wizzard_m', 'elf_m', 'wizzard_f', 'lizard_f', 'knight_f'];
  // 동료 시너지: 짝이 함께 출전하면 발동
  D.SYNERGY = [
    { k: 'elves', name: '엘프 남매', need: ['elf_f', 'elf_m'], bonus: 'aspd', label: '공격 속도', v: 0.05 },
    { k: 'lizards', name: '도마뱀 일족', need: ['lizard_m', 'lizard_f'], bonus: 'hp', label: '체력', v: 0.12 },
    { k: 'mages', name: '마법 학회', need: ['wizzard_m', 'wizzard_f'], bonus: 'skill', label: '스킬 피해', v: 0.15 },
    { k: 'light', name: '빛과 그림자', need: ['knight_f', 'elf_m'], bonus: 'boss', label: '보스 피해', v: 0.15 },
    { k: 'family', name: '막내와 할아버지', need: ['elf_f', 'wizzard_m'], bonus: 'gold', label: '골드 획득', v: 0.1 },
    { k: 'venom', name: '독과 얼음', need: ['lizard_f', 'wizzard_f'], bonus: 'ally', label: '동료 피해', v: 0.15 },
    { k: 'shield', name: '여신의 방패', need: ['knight_f', 'lizard_m'], bonus: 'atk', label: '공격력', v: 0.1 },
  ];
  D.ALLY_SKIN_LV = 10;                           // 동료 외형(다른 색 옷)이 열리는 레벨
  D.ALLY_LV_STEP = 0.1;
  D.ALLY_MAX_LV = 50;
  // 동료 필살기: ★1(Lv.5)부터, cd초마다 자동. pct = 동료 피해 배율에 곱한다
  D.ALLY_ULT = {
    elf_f: { name: '화살비', cd: 14, pct: 6 },
    lizard_m: { name: '대지 강타', cd: 16, pct: 9 },
    wizzard_m: { name: '작은 유성', cd: 18, pct: 8 },
    elf_m: { name: '그림자 일격', cd: 12, pct: 14 },
    wizzard_f: { name: '얼음 폭풍', cd: 20, pct: 6 },
    lizard_f: { name: '맹독 안개', cd: 18, pct: 1.2 },
    knight_f: { name: '성광', cd: 22, pct: 8 },
  };
  // 동료 각성: 이 레벨마다 별이 하나씩 (별마다 피해 +10%, 오라 색이 바뀐다)
  D.ALLY_STAR_LV = [5, 10, 20, 30, 40];
  // 각성 모습: 별이 이만큼 모이면 장비가 하나씩 더해진다
  D.ALLY_LOOK_STARS = [1, 3, 5];
  D.ALLY_LOOK = {
    elf_f: ['화살통', '꽃 화관', '요정 날개'], lizard_m: ['송곳니 목걸이', '해골 투구', '큰 도끼'], wizzard_m: ['마법책', '별 모자', '마법진'],
    elf_m: ['붉은 목도리', '그림자 두건', '까마귀'], wizzard_f: ['눈꽃 장식', '얼음 조각', '얼음 망토'], lizard_f: ['독약 병', '버섯 모자', '독 방울'],
    knight_f: ['금 십자', '흰 망토', '후광'],
  };
  D.ALLY_STAR_AURA = ['120,255,150', '110,190,255', '200,130,255', '255,210,90', '255,90,90'];
  D.allyStars = (lv) => D.ALLY_STAR_LV.filter((n) => lv >= n).length;
  D.allyNeed = (lv) => Math.min(lv + 1, 10);
  D.ALLY_SLOT_UNLOCK = [10, 40, 80];
  D.ALLY_OWN_LABEL = { atk: '공격력', hp: '체력', critD: '치명타 피해', gold: '골드 획득', final: '최종 피해', atkhp: '공격력과 체력' };

  // ------------------------------------------------------------ 소환
  D.SUMMON = {
    gear: {
      name: '장비 소환', sub: '무기, 방어구, 장신구', icon: 'weapon_19', unlock: 0,
      // 소환 레벨별 등급 확률(%) : 일반/고급/희귀/영웅/전설/신화
      rates: [
        [78, 20, 2, 0, 0, 0],
        [68, 26, 5.5, 0.5, 0, 0],
        [58, 31, 9.5, 1.5, 0, 0],
        [48, 35, 14, 2.9, 0.1, 0],
        [38, 38, 18.5, 5.2, 0.3, 0],
        [29, 38, 24, 8.3, 0.7, 0],
        [21, 36, 29.5, 12, 1.45, 0.05],
        [14, 32, 34, 17, 2.85, 0.15],
        [8, 27, 37, 22.5, 5.1, 0.4],
        [4, 20, 38, 28, 9, 1],
      ],
      tier: [50, 30, 15, 5],   // 4등급 → 1등급
    },
    skill: {
      name: '스킬 소환', sub: '액티브 스킬 14종', icon: 'ic_book', unlock: 5,
      // 일반/고급/희귀/영웅/전설
      rates: [
        [72, 24, 4, 0, 0],
        [64, 28, 7, 1, 0],
        [56, 31, 10.5, 2.5, 0],
        [48, 33, 14, 4.8, 0.2],
        [41, 34, 17, 7.5, 0.5],
        [35, 34, 19.5, 10.5, 1],
        [30, 33, 21.5, 13.7, 1.8],
        [25, 31, 23.5, 17.5, 3],
        [21, 29, 25, 20.5, 4.5],
        [17, 27, 26, 23, 7],
      ],
    },
    ally: {
      name: '동료 소환', sub: '함께 싸울 원정대원', icon: 'elf_f_idle_f0', unlock: 10,
      // 희귀/영웅/전설/신화
      rates: [
        [88, 11, 1, 0],
        [84, 14, 2, 0],
        [80, 17, 2.9, 0.1],
        [76, 19.5, 4.2, 0.3],
        [72, 22, 5.5, 0.5],
        [68, 24, 7.2, 0.8],
        [64, 26, 8.8, 1.2],
        [60, 28, 10.3, 1.7],
        [56, 30, 11.7, 2.3],
        [52, 31, 14, 3],
      ],
    },
  };
  D.SUMMON_ORDER = ['gear', 'skill', 'ally'];
  // 여신의 응원: 이번 원정의 최고 기록에서 오래 막혀 있으면 공격력과 체력이 조금씩 오른다. 기록을 넘을 때마다 조금 줄어든다
  D.CHEER = { step: 600, per: 0.04, max: 10, clear: 3 };
  // 여신님의 분실물: 가끔 전투 화면에 떨어져 있다. 누르면 다이아를 받고 용사가 한마디 한다
  // away초 이상 비우면 awayP 확률로 대원이 지금 묶음의 물건 하나를 주워 둔다
  D.LOST = { first: 150, gap: [240, 480], life: 30, gem: 20, away: 7200, awayP: 0.5, items: [
    { icon: 'ic_rl_mirror', name: '여신님 손거울', line: '여신님 손거울이네요. 앞머리 보시다 떨어뜨리셨나 봐요.' },
    { icon: 'ic_book', name: '여신님 일기장', line: '여신님 일기장이다! …안 읽었어요. 진짜예요.' },
    { icon: 'flask_big_red', name: '먹다 남은 딸기 우유', line: '여신님 딸기 우유다. 딱 반 남았어요.' },
    { icon: 'ic_scroll', name: '여신님 장보기 목록', line: '장보기 목록 맨 아래에 \'용사들 챙기기\'라고 적혀 있어요!' },
    { icon: 'ic_mail', name: '부치지 못한 편지', line: '받는 사람이 저희예요! 왜 안 보내셨지…' },
    // 두 번째 묶음: 첫 묶음을 다 모으면 나오기 시작한다
    { icon: 'ic_orb', name: '여신님 수정구', line: '수정구에 저희가 비쳐요! 보고 계시긴 했나 봐요.' },
    { icon: 'ic_rl_fan', name: '여신님 부채', line: '여신님 부채다. 부채질하다가 조셨나 봐요.' },
    { icon: 'ic_rl_phial', name: '여신님 향수', line: '여신님 향수다. 뚜껑이 열려 있어서 반은 날아갔어요.' },
    { icon: 'ic_rl_box', name: '여신님 보석함', line: '보석함인데… 안에 사탕만 들었어요.' },
    { icon: 'ic_ticket_stone', name: '여신님 메모판', line: '\'내일 할 일: 용사들 챙기기\'… 날짜가 석 달 전이에요.' },
  ] };
  // 묶음: from부터 n개. 다 모으면 다이아 done과 장면(story 키)
  D.LOST.sets = [{ from: 0, n: 5, done: 300, story: 'lost' }, { from: 5, n: 5, done: 500, story: 'lost2' }];
  D.LOST_END = [
    ['goddess', '어… 내 손거울 어디 뒀더라… 일기장도 없고…'],
    ['hero', '여신님! 여기 다 있어요! 저희가 주워 뒀어요!'],
    ['goddess', '…어머. 고마워. 우유는… 마셔도 돼.'],
    ['hero', '…반 남은 거요?'],
  ];
  D.LOST_END2 = [
    ['goddess', '이상하다… 수정구가 또 없어졌네…'],
    ['hero', '여신님! 수정구 여기 있어요! 저희 보고 계셨던 거죠?'],
    ['goddess', '…그, 그건 그냥 날씨 보려고.'],
    ['hero', '여기 날씨 맑아요!'],
  ];
  // 창 제목 옆에 얼굴을 내미는 대원 (데리고 있을 때만)
  D.MODAL_PEEK = { mail: 'elf_f', daily: 'elf_m', attend: 'knight_f', settings: 'wizzard_m', journal: 'wizzard_f', records: 'lizard_m', looks: 'lizard_f' };
  // 지역에 들어설 때 대원 한마디 (이야기를 이미 본 지역일 때). 출전한 대원 중에서 고른다
  D.ARRIVE = [
    [['elf_f', '다시 햇살 마을이다! 처음 생각나요.'], ['wizzard_m', '허허, 고향 같은 곳이구먼.']],
    [['lizard_f', '이 숲 버섯은 초록색이라 괜찮아요!'], ['elf_m', '숲은 내 구역.']],
    [['wizzard_f', '단풍이 예쁘긴 하네. …딱히 감탄한 건 아니야.'], ['elf_f', '낙엽 밟는 소리 좋아요!']],
    [['knight_f', '어둠 속에서도 여신님의 빛이 함께합니다!'], ['lizard_m', '…밤이다. 야식.']],
    [['wizzard_f', '여기는 좀 편하네. 시원해서.'], ['lizard_m', '…춥다. 고기 굽자.']],
    [['wizzard_m', '노을이 지는구먼. 이 늙은이 마음도 붉어진다.'], ['elf_m', '…해 진다. 서두르자.']],
    [['elf_f', '벚꽃이다! 여신님도 보셨으면 좋겠다.'], ['knight_f', '여신님께 꽃잎을 한 장 바치겠습니다!']],
    [['lizard_m', '…덥다. 물.'], ['lizard_f', '모래 속에 뭐가 있을까요? 파 볼래요!']],
    [['wizzard_f', '별이 잘 보이네. …여신님도 보고 계실까.'], ['elf_m', '눈밭에선 발자국 조심.']],
    [['knight_f', '여신님의 정원…! 숨 쉬는 것도 황송합니다!'], ['wizzard_m', '정원 손질은 누가 하는 게야? 풀이 무성하구먼.']],
  ];
  // 여신님의 별자리: 최고 스테이지 from에 닿으면 열린다. 그 뒤 스테이지를 깰 때마다 별가루를 얻어 별을 키운다 (재소환해도 남는다)
  D.STAR = {
    from: 200,
    dust: (stage) => (stage < 200 ? 0 : 1 + Math.floor((stage - 200) / 10)),
    cost: (lv) => Math.ceil(5 * Math.pow(1.22, lv)),
    max: 60,
  };
  // x, y = 별자리판 위치 (0~100). per = 레벨마다 오르는 양
  D.STARS = {
    atk: { name: '검의 별', label: '공격력', per: 0.08, x: 14, y: 62, color: '#ff8a6a' },
    bless: { name: '증표의 별', label: '증표 효과', per: 0.04, x: 32, y: 24, color: '#ffe17a' },
    hp: { name: '방패의 별', label: '체력', per: 0.08, x: 50, y: 58, color: '#7ec8ff' },
    ally: { name: '동행의 별', label: '동료 피해', per: 0.1, x: 66, y: 20, color: '#9be38a' },
    boss: { name: '사냥의 별', label: '보스 피해', per: 0.06, x: 84, y: 50, color: '#d69bff' },
    gold: { name: '황금의 별', label: '골드 획득', per: 0.08, x: 92, y: 84, color: '#ffc94a' },
  };
  D.STAR_ORDER = ['atk', 'bless', 'hp', 'ally', 'boss', 'gold'];
  // 별자리 완성: 여섯 별이 모두 lv 이상이면 최종 피해가 오른다
  D.STAR_SET = [{ lv: 5, final: 0.05 }, { lv: 15, final: 0.1 }, { lv: 30, final: 0.15 }, { lv: 60, final: 0.25 }];
  D.STAR_OPEN = [
    ['goddess', '어… 내 별자리판이 왜 거기 떨어져 있지…'],
    ['hero', '여신님 거예요? 반짝이는 가루를 넣으니까 별이 켜져요!'],
    ['goddess', '…그냥 너희가 써. 대신 예쁘게 켜 줘.'],
    ['hero', '네! 하나도 빠짐없이 켜 드릴게요!'],
  ];
  // 설정의 수다 빈도 (전투 중 혼잣말과 대원끼리 대화). gap = 간격 배율, banter = 대화가 나올 확률
  D.CHAT = [{ name: '끄기' }, { name: '적게', gap: 2.5, banter: 0.15 }, { name: '보통', gap: 1, banter: 0.3 }, { name: '자주', gap: 0.6, banter: 0.45 }];
  // 대원끼리 주고받는 대화: 두 대원이 함께 출전해 있으면 가끔 나온다 (시너지 짝 위주)
  // 별자리가 열린 뒤에만 나오는 대화 (별을 하나라도 켰을 때)
  D.BANTER_STAR = [
    [['elf_f', '저기 하늘에 빨간 별! 저거 우리가 켠 거지?'], ['wizzard_f', '…검의 별. 내가 제일 많이 켰어.']],
    [['lizard_m', '…별가루. 먹을 수 있나.'], ['lizard_f', '아까 먹어 봤는데 아무 맛도 안 나~']],
    [['wizzard_m', '별자리판을 떨어뜨리는 여신이라니, 원.'], ['knight_f', '여신님은 일부러 맡기신 거예요! 분명히!']],
    [['elf_m', '…별, 다 켜면.'], ['elf_f', '켜면? 켜면 뭐?'], ['elf_m', '…예쁘겠지.']],
  ];
  D.BANTER = [
    [['elf_f', '오빠! 방금 내 화살 봤지?'], ['elf_m', '…빗나갔어.'], ['elf_f', '맞았거든!']],
    [['lizard_f', '가르 오빠, 이 버섯 먹어 볼래?'], ['lizard_m', '…보라색은 안 먹는다.'], ['lizard_f', '맛있는데…']],
    [['wizzard_m', '셀렌, 마력이 너무 차갑구먼.'], ['wizzard_f', '할아버지가 너무 뜨거운 거예요.'], ['wizzard_m', '에잉, 요즘 것들은…']],
    [['knight_f', '카이 님, 여신님께 같이 기도드려요!'], ['elf_m', '…패스.']],
    [['elf_f', '할아버지, 허리 괜찮으세요?'], ['wizzard_m', '허허, 리아 덕에 펴지는구먼.']],
    [['wizzard_f', '시아, 그 독 내 얼음에 묻히지 마.'], ['lizard_f', '섞으면 예쁜 색 나요!'], ['wizzard_f', '…조금만이야.']],
    [['knight_f', '가르 님은 여신님을 어떻게 생각하세요?'], ['lizard_m', '…고기 주면 좋다.']],
    [['wizzard_f', '…여신님이 그렇게 좋아?'], ['knight_f', '네!! 셀렌 님도 좋아하시잖아요!'], ['wizzard_f', '아, 아니거든!']],
    [['elf_f', '가르 오빠는 왜 맨날 먹어요?'], ['lizard_m', '…배고프니까.']],
    [['elf_m', '할아버지, 느려.'], ['wizzard_m', '이 녀석, 경로 우대도 모르나!']],
  ];
  // 오늘의 당번: 날마다 데리고 있는 대원 중 한 명이 돌아가며 맡는다. 그 대원 공격 +pct
  D.DUTY = { pct: 0.2, line: {
    elf_f: '오늘은 리아가 당번! 제일 많이 쏠 거예요!',
    lizard_m: '…오늘 당번. 고기 당번 아님.',
    wizzard_m: '오늘은 이 늙은이가 당번이다. 다들 줄 맞춰라.',
    elf_m: '당번. …알아서 할게.',
    wizzard_f: '당번이라서 하는\u00a0거야. 딱히 열심히 하는\u00a0거 아니야.',
    lizard_f: '오늘 당번은 시아! 점심은 버섯이에요.',
    knight_f: '여신님께서 맡기신 당번 일, 목숨 걸고 해내겠습니다!',
  }, ps: {
    elf_f: '추신. 오늘 당번은 리아예요! 벌써 신났어요.',
    lizard_m: '추신. 오늘 당번 가르는 아침부터 고기를 구워요.',
    wizzard_m: '추신. 오늘 당번 오르도 할아버지가 벌써 잔소리하세요.',
    elf_m: '추신. 오늘 당번 카이는 말없이 다 해 놨어요.',
    wizzard_f: '추신. 오늘 당번 셀렌이 여신님 언제 오냐고 세\u00a0번 물었어요.',
    lizard_f: '추신. 오늘 당번 시아가 점심은 버섯이래요…',
    knight_f: '추신. 오늘 당번 아리아는 새벽부터 기도 중이에요.',
  } };
  // 탭 안내를 맡은 대원과 그 말투. 아직 없는 대원이면 plain 문장을 그대로 보여 준다. \u00a0은 줄이 안 바뀌는 빈칸 ('건', '거' 같은 의존 명사와 '단계', '클리어'가 줄 머리로 가지 않게)
  D.CHAR_NOTE = {
    up: { who: 'wizzard_m', text: '버튼을 꾹 누르고 있으면 연달아 올라간다. 요즘 젊은 것들은 하나씩 누르더구먼.' },
    rb: { who: 'wizzard_m', text: '재소환할 때 남은 골드는 본부 증축에 쓰인다. 본부는 그대로 남으니 걱정 말거라.' },
    gear: { who: 'lizard_m', text: '…같은 거 다섯. 합치면 좋은 거 하나. 한 번 얻은\u00a0건 계속 힘이 된다.' },
    skill: { who: 'wizzard_f', text: '스킬은 갖고만 있어도 공격력이 올라. 겹친\u00a0건 레벨업 재료고. …딱히 알려 주려던\u00a0건 아니야.' },
    ally: { who: 'elf_f', text: '저희는 용사님 공격력을 따라 강해져요! 출전 안 해도 보유 효과는 그대로예요.' },
    pet: { who: 'lizard_f', text: '펫은 한 마리만 데려갈 수 있어요. 레벨업 비용은 지금 스테이지 따라 달라져요. 히히.' },
    dungeon: { who: 'elf_m', text: '입장 횟수는 매일 찬다. 실패하면 안 깎여. 소탕은 최고\u00a0단계 보상 바로.' },
    star: { who: 'wizzard_f', text: '별가루는 200 스테이지부터 깰 때마다 모여. 재소환해도 안 없어지고. …별 켜는\u00a0거, 꽤 예쁘네.' },
    summon: { who: 'knight_f', text: '많이 소환할수록 소환 레벨이 올라 좋은 등급이 잘 나옵니다! 다이아는 첫\u00a0클리어, 의뢰, 일일 미션, 시련의\u00a0탑에서 얻을 수 있습니다.' },
  };
  // 소환 결과 창의 한마디: [평범할 때, 영웅 이상이 나왔을 때]
  D.GACHA_LINE = {
    elf_f: ['다음엔 반짝이는 거 나올 거예요!', '우와아! 반짝반짝해요!'],
    lizard_m: ['…괜찮다. 다음.', '…좋다. 고기만큼.'],
    wizzard_m: ['에잉, 내 때는 이것도 감지덕지였어.', '허허, 운이 좋구먼!'],
    elf_m: ['…평범.', '…나쁘지 않네.'],
    wizzard_f: ['기, 기대 안 했어.', '…흥, 좀 하네.'],
    lizard_f: ['이것도 어딘가 쓸모가 있을 거예요.', '반짝이는 건 먹으면 안 되겠죠?'],
    knight_f: ['여신님께 다 뜻이 있으시겠지요!', '여신님의 은총이다!!'],
  };
  // 소환 확정: n회 동안 목표 등급 이상이 없으면 다음 한 번은 그 등급 확정. at = 확률표의 몇 번째 칸인지, grade = 결과에 찍히는 등급
  // 장비는 가장 약한 부위로, 스킬과 동료는 아직 없는 것부터 나온다
  D.SUMMON_PITY = { n: 80, gear: { at: 3, grade: 3 }, skill: { at: 3, grade: 3 }, ally: { at: 2, grade: 4 } };
  D.SUMMON_LV_AT = [0, 50, 150, 350, 700, 1200, 2000, 3200, 5000, 8000];   // 누적 소환 횟수
  D.SUMMON_COST = { 11: 500, 35: 1500, 100: 4000 };
  D.SUMMON_COUNTS = [11, 35, 100];

  // ------------------------------------------------------------ 몬스터 / 챕터
  D.MOBS = {
    tiny_zombie: { name: '꼬마 좀비', hp: 0.8, atk: 0.8, spd: 44 },
    goblin: { name: '고블린', hp: 1, atk: 1, spd: 40 },
    imp: { name: '임프', hp: 0.9, atk: 1.1, spd: 46 },
    skelet: { name: '해골 병사', hp: 1, atk: 1.1, spd: 38 },
    muddy: { name: '진흙 괴물', hp: 1.3, atk: 0.8, spd: 30 },
    swampy: { name: '늪 슬라임', hp: 1.1, atk: 0.9, spd: 34 },
    zombie: { name: '좀비', hp: 1.2, atk: 1, spd: 32 },
    ice_zombie: { name: '얼음 좀비', hp: 1.2, atk: 1, spd: 34 },
    masked_orc: { name: '가면 오크', hp: 1.1, atk: 1.1, spd: 40 },
    orc_warrior: { name: '오크 전사', hp: 1.2, atk: 1.2, spd: 38 },
    orc_shaman: { name: '오크 주술사', hp: 0.8, atk: 1.2, spd: 36, ranged: 'sting' },
    necromancer: { name: '강령술사', hp: 0.8, atk: 1.3, spd: 34, ranged: 'dart' },
    wogol: { name: '워골', hp: 1.1, atk: 1.1, spd: 42 },
    chort: { name: '꼬마 악마', hp: 1.2, atk: 1.2, spd: 44 },
    goblin_red: { name: '불고블린', hp: 1, atk: 1.2, spd: 44 },
    skelet_ice: { name: '서리 해골', hp: 1, atk: 1.1, spd: 38 },
    skelet_gold: { name: '황금 해골', hp: 1.2, atk: 1.1, spd: 38 },
    imp_void: { name: '공허 임프', hp: 0.9, atk: 1.2, spd: 48 },
    chort_void: { name: '공허 악마', hp: 1.2, atk: 1.2, spd: 44 },
    wogol_void: { name: '공허 워골', hp: 1.1, atk: 1.1, spd: 42 },
    orc_gold: { name: '신전 수호병', hp: 1.3, atk: 1.2, spd: 38 },
    necro_gold: { name: '신전 사제', hp: 0.9, atk: 1.3, spd: 34, ranged: 'dart' },
    zombie_dark: { name: '망자', hp: 1.2, atk: 1, spd: 32 },
    mimic: { name: '황금 미믹', hp: 1, atk: 0.6, spd: 36, frames: 3, noRun: true },
    big_zombie: { name: '잠꾸러기 거인', big: true },
    ogre: { name: '숲지기 오우거', big: true },
    ogre_red: { name: '족장 그롬', big: true },
    big_zombie_dark: { name: '달빛 거인', big: true },
    ogre_frost: { name: '서리 거인', big: true },
    big_demon: { name: '노을 대장', big: true },
    big_demon_void: { name: '꽃샘 대마왕', big: true },
    ogre_gold: { name: '황금 골렘', big: true },
    big_demon_frost: { name: '빙결의 군주', big: true },
    goblin_blue: { name: '파랑 고블린', hp: 1, atk: 1, spd: 42 },
    tiny_zombie_pink: { name: '분홍 꼬마 좀비', hp: 0.9, atk: 0.9, spd: 46 },
    imp_green: { name: '풀잎 임프', hp: 0.9, atk: 1.1, spd: 46 },
    wogol_green: { name: '이끼 워골', hp: 1.2, atk: 1, spd: 40 },
    chort_orange: { name: '단풍 악마', hp: 1.2, atk: 1.2, spd: 44 },
    masked_orc_red: { name: '붉은 가면 오크', hp: 1.2, atk: 1.2, spd: 40 },
    swampy_night: { name: '밤 슬라임', hp: 1.2, atk: 0.9, spd: 34 },
    goblin_dark: { name: '그림자 고블린', hp: 1, atk: 1.2, spd: 46 },
    muddy_snow: { name: '눈덩이 괴물', hp: 1.4, atk: 0.8, spd: 30 },
    goblin_frost: { name: '서리 고블린', hp: 1, atk: 1.1, spd: 42 },
    orc_shaman_red: { name: '불꽃 주술사', hp: 0.8, atk: 1.3, spd: 36, ranged: 'sting' },
    wogol_red: { name: '노을 워골', hp: 1.1, atk: 1.2, spd: 42 },
    swampy_pink: { name: '꽃잎 슬라임', hp: 1.1, atk: 0.9, spd: 36 },
    necro_void: { name: '꽃그늘 마법사', hp: 0.8, atk: 1.3, spd: 34, ranged: 'dart' },
    muddy_sand: { name: '모래 괴물', hp: 1.4, atk: 0.9, spd: 30 },
    chort_gold: { name: '황금 악마', hp: 1.2, atk: 1.3, spd: 44 },
    big_zombie_gold: { name: '황금 거인', big: true },
    ogre_void: { name: '숲의 망령왕', big: true },
    big_demon_red: { name: '불꽃 마왕', big: true },
    big_zombie_ice: { name: '얼음 거인', big: true },
    ogre_pink: { name: '푸른 오우거', big: true },
    big_demon_green: { name: '독안개 마왕', big: true },
    // 챕터 9, 10 전용
    skelet_star: { name: '별빛 해골', hp: 1.1, atk: 1.2, spd: 40 },
    wogol_snow: { name: '눈 워골', hp: 1.3, atk: 1, spd: 40 },
    imp_frost: { name: '서리 임프', hp: 0.9, atk: 1.2, spd: 48 },
    masked_orc_frost: { name: '설원 가면병', hp: 1.2, atk: 1.2, spd: 40 },
    orc_shaman_star: { name: '별점 주술사', hp: 0.8, atk: 1.3, spd: 36, ranged: 'sting' },
    big_zombie_star: { name: '별지기 거인', big: true },
    ogre_star: { name: '눈보라 오우거', big: true },
    goblin_bloom: { name: '꽃 고블린', hp: 1, atk: 1.2, spd: 44 },
    imp_gold: { name: '금빛 임프', hp: 0.9, atk: 1.3, spd: 48 },
    masked_orc_holy: { name: '정원 문지기', hp: 1.3, atk: 1.2, spd: 40 },
    swampy_gold: { name: '꿀 슬라임', hp: 1.3, atk: 0.9, spd: 36 },
    orc_shaman_holy: { name: '정원 사제', hp: 0.9, atk: 1.3, spd: 36, ranged: 'sting' },
    big_demon_holy: { name: '정원 수호자', big: true },
    big_zombie_bloom: { name: '꽃잠 거인', big: true },
    // 챕터 11, 12 전용
    skelet_ember: { name: '불씨 해골', hp: 1.1, atk: 1.2, spd: 40 },
    chort_star: { name: '별똥 악마', hp: 1.2, atk: 1.3, spd: 46 },
    muddy_star: { name: '유성 진흙', hp: 1.5, atk: 0.9, spd: 30 },
    orc_ember: { name: '모래불 전사', hp: 1.3, atk: 1.2, spd: 38 },
    necro_star: { name: '별 점쟁이', hp: 0.9, atk: 1.4, spd: 34, ranged: 'dart' },
    ogre_ember: { name: '유성 골렘', big: true },
    big_demon_star: { name: '밤하늘 마왕', big: true },
    tiny_zombie_sky: { name: '구름 꼬마', hp: 0.9, atk: 1, spd: 48 },
    wogol_sky: { name: '바람 워골', hp: 1.2, atk: 1.1, spd: 44 },
    zombie_cloud: { name: '안개 좀비', hp: 1.4, atk: 1, spd: 32 },
    chort_sky: { name: '하늘 악마', hp: 1.2, atk: 1.3, spd: 46 },
    necro_cloud: { name: '구름 사제', hp: 0.9, atk: 1.4, spd: 34, ranged: 'dart' },
    big_zombie_sky: { name: '구름 거인', big: true },
    ogre_sky: { name: '하늘지기 오우거', big: true },
  };

  // theme: 야외 배경 번호 (render.js 의 SCENES)
  D.CHAPTERS = [
    // mobs: 앞의 셋은 처음부터, 넷째는 8스테이지, 다섯째는 14스테이지부터 나온다 / boss2: 두 번째 바퀴부터의 챕터 보스
    { name: '햇살 마을', theme: 0, mobs: ['tiny_zombie', 'goblin', 'imp', 'goblin_blue', 'tiny_zombie_pink'], boss: 'big_zombie', boss2: 'big_zombie_gold' },
    { name: '초록 숲', theme: 1, mobs: ['muddy', 'swampy', 'zombie', 'imp_green', 'wogol_green'], boss: 'ogre', boss2: 'ogre_void' },
    { name: '단풍 고개', theme: 2, mobs: ['masked_orc', 'orc_warrior', 'orc_shaman', 'chort_orange', 'masked_orc_red'], boss: 'ogre_red', boss2: 'big_demon_red' },
    { name: '달빛 언덕', theme: 6, mobs: ['skelet', 'zombie_dark', 'necromancer', 'swampy_night', 'goblin_dark'], boss: 'big_zombie_dark', boss2: 'ogre_void' },
    { name: '눈꽃 마을', theme: 4, mobs: ['ice_zombie', 'skelet_ice', 'wogol', 'muddy_snow', 'goblin_frost'], boss: 'ogre_frost', boss2: 'big_demon_frost' },
    { name: '노을 평원', theme: 5, mobs: ['imp', 'chort', 'goblin_red', 'orc_shaman_red', 'wogol_red'], boss: 'big_demon', boss2: 'big_demon_green' },
    { name: '벚꽃 언덕', theme: 7, mobs: ['imp_void', 'chort_void', 'wogol_void', 'swampy_pink', 'necro_void'], boss: 'big_demon_void', boss2: 'ogre_pink' },
    { name: '황금 사막', theme: 3, mobs: ['skelet_gold', 'orc_gold', 'necro_gold', 'muddy_sand', 'chort_gold'], boss: 'ogre_gold', boss2: 'big_zombie_ice' },
    // 엔딩 뒤의 길
    { name: '별빛 설원', theme: 8, mobs: ['skelet_star', 'wogol_snow', 'imp_frost', 'masked_orc_frost', 'orc_shaman_star'], boss: 'big_zombie_star', boss2: 'ogre_star' },
    { name: '여신의 정원', theme: 9, mobs: ['goblin_bloom', 'imp_gold', 'swampy_gold', 'masked_orc_holy', 'orc_shaman_holy'], boss: 'big_demon_holy', boss2: 'big_zombie_bloom' },
    { name: '유성 사막', theme: 10, mobs: ['skelet_ember', 'chort_star', 'muddy_star', 'orc_ember', 'necro_star'], boss: 'ogre_ember', boss2: 'big_demon_star' },
    { name: '하늘 끝 마을', theme: 11, mobs: ['tiny_zombie_sky', 'wogol_sky', 'zombie_cloud', 'chort_sky', 'necro_cloud'], boss: 'big_zombie_sky', boss2: 'ogre_sky' },
  ];
  D.STAGES_PER_CHAPTER = 20;
  D.KILLS_PER_STAGE = 10;
  D.FAST_BACK = 12; D.KILLS_FAST = 4;      // 최고 기록보다 FAST_BACK 이상 뒤에서는 KILLS_FAST 마리만 잡으면 보스가 나온다
  D.BOSS_TIME = 30;
  D.BOSS_RETRY = 1.2;      // 보스에 지면 자동 도전은 켜 둔 채 기다렸다가, 가호를 뺀 전투력이 처음 진 때의 이만큼 되면 다시 도전
  const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];

  D.chapterOf = function (stage) {
    const ci = Math.floor((stage - 1) / D.STAGES_PER_CHAPTER);
    const base = D.CHAPTERS[ci % D.CHAPTERS.length];
    const loop = Math.floor(ci / D.CHAPTERS.length);
    return {
      index: ci, no: ci + 1, sub: ((stage - 1) % D.STAGES_PER_CHAPTER) + 1,
      name: base.name + (ROMAN[loop] !== undefined ? ROMAN[loop] : ' ' + (loop + 1)),
      theme: base.theme, loop,
      mobs: base.mobs.slice(0, ((stage - 1) % D.STAGES_PER_CHAPTER) + 1 >= 14 ? 5 : ((stage - 1) % D.STAGES_PER_CHAPTER) + 1 >= 8 ? 4 : 3),
      boss: loop % 2 === 1 && base.boss2 ? base.boss2 : base.boss,
    };
  };
  D.stageLabel = function (stage) {
    const c = D.chapterOf(stage);
    return c.no + '-' + c.sub;
  };

  // ------------------------------------------------------------ 밸런스 곡선
  D.BAL = {
    hpBase: 22, hpG: 1.16,               // 몬스터 체력 = hpBase × hpG^(stage-1)
    atkBase: 2, atkG: 1.0928,            // 몬스터 공격력
    goldBase: 4, goldG: soft(1.14),      // 처치 골드
    expBase: 6, expG: 1.085,         // 처치 경험치
    needBase: 40, needG: 1.13,     // 레벨업 필요 경험치
  };
  D.monHp = (s) => D.BAL.hpBase * Math.pow(D.BAL.hpG, s - 1);
  D.monAtk = (s) => D.BAL.atkBase * Math.pow(D.BAL.atkG, s - 1);
  D.monGold = (s) => D.BAL.goldBase * Math.pow(D.BAL.goldG, s - 1);
  D.monExp = (s) => D.BAL.expBase * Math.pow(D.BAL.expG, s - 1);
  D.expNeed = (lv) => Math.floor(D.BAL.needBase * Math.pow(D.BAL.needG, lv - 1));
  D.BOSS_HP = 12;          // 일반 보스 = 몬스터 체력 × 12
  D.CHAPTER_BOSS_HP = 26;  // 챕터 보스(챕터 마지막 스테이지)
  D.BOSS_ATK = 5;
  D.STAGE_GEM = 20;
  // 도감: 모은 비율 25, 50, 75, 100% 마다 다이아 + 영구 보너스
  D.COL = [
    { k: 'weapon', name: '무기 도감', bonus: 'atk', label: '공격력' },
    { k: 'armor', name: '방어구 도감', bonus: 'hp', label: '체력' },
    { k: 'acc', name: '장신구 도감', bonus: 'gold', label: '골드 획득' },
    { k: 'skill', name: '스킬 도감', bonus: 'atk', label: '공격력' },
    { k: 'ally', name: '동료 도감', bonus: 'hp', label: '체력' },
  ];
  D.COL_STEPS = [0.25, 0.5, 0.75, 1];
  D.COL_GEM = [100, 200, 300, 600];
  D.COL_BONUS = 0.1;
  // 챕터 스토리: 새 지역에 처음 도착했을 때 (who: hero, 동료 키, boss, goddess)
  D.STORY = [
    [['hero', '여신님이 소환해 놓고 사흘째 연락이 없어…'], ['hero', '좋아, 기다리느니 먼저 출발하자!'], ['goddess', '(화면 너머에서 누군가 보고 있다…)']],
    [['hero', '숲이다! 여신님, 보고 계세요?'], ['elf_f', '저기요! 저도 끼워 주세요! 리아예요!'], ['hero', '…또 소환 대기 중이던 용사인가 봐.'], ['boss', '내 숲에서 시끄럽게 굴지 마라.']],
    [['hero', '단풍이 예쁘다. 여신님도 보시면 좋을 텐데.'], ['lizard_m', '…배고프다.'], ['hero', '가르는 단풍도 먹을 것으로 보는구나.'], ['boss', '오크 족장 그롬이 길을 막는다! 크하하!']],
    [['hero', '밤이 됐어. 무섭지는… 않아.'], ['wizzard_m', '에잉, 요즘 용사들은 담력이 없어.'], ['hero', '오르도 할아버지는 졸린 거잖아요.'], ['boss', '달빛 아래 잠들어라…']],
    [['hero', '추워! 여신님, 목도리 하나만 소환해 주세요!'], ['wizzard_f', '흥, 내가 불 피워 줄 테니까 붙어 있지 마.'], ['hero', '셀렌, 고마워.'], ['wizzard_f', '고마워하지 마! 그냥 내가 추워서야!']],
    [['hero', '노을이 붉다. 끝이 가까운 걸까?'], ['knight_f', '여신님의 뜻이라면 끝까지 갑니다!'], ['hero', '아리아는 여신님을 만난 적도 없잖아.'], ['knight_f', '믿음에 만남은 필요 없습니다!']],
    [['hero', '꽃잎이 흩날린다… 여신님도 봄을 좋아하실까?'], ['elf_m', '좋아하실걸.'], ['hero', '카이가 한 문장 넘게 말했어!'], ['boss', '봄은 짧다. 너희 여정처럼.']],
    [['hero', '사막 끝에 여신님 신전이 있대!'], ['goddess', '…용사들아, 정말 미안해. 깜빡했어.'], ['hero', '여, 여신님 목소리다!!'], ['goddess', '조금만 더 와 줘. 이번엔 꼭 지켜볼게.']],
    [['hero', '신전 너머에도 길이 있었네. 밤하늘에 별이 가득해.'], ['goddess', '보고 있어. 이번엔 진짜로.'], ['wizzard_f', '흥, 눈밭은 내 구역이야. 따라오기나 해.'], ['boss', '여신의 눈길이 닿지 않던 곳에 잘도 왔구나.']],
    [['hero', '여기가… 여신님의 정원?'], ['goddess', '어서 와. 내가 가꾸다가 깜빡한 정원이야.'], ['lizard_m', '…먹어도 되는 꽃인가.'], ['goddess', '가르, 그건 안 돼! …후후, 끝까지 와 줘서 고마워.']],
    [['hero', '정원 밖은 또 사막이야. 그런데 하늘에서 별이 떨어져!'], ['wizzard_m', '에잉, 유성이구먼. 소원이나 빌어 두거라.'], ['hero', '여신님이 다시는 깜빡하지 않게 해 주세요.'], ['goddess', '…다 들려. 안 깜빡해!']],
    [['hero', '구름 위에 마을이 있어. 우리 마을이랑 닮았네.'], ['goddess', '너희가 떠나온 곳이 그리울까 봐, 똑같이 지어 봤어.'], ['elf_f', '여신님, 저희 집도 있어요?!'], ['goddess', '물론이지. 자, 마지막 문지기만 넘으면 돼.']],
  ];
  // 엔딩: 황금 사막 보스를 처음 쓰러뜨렸을 때
  D.ENDING = [
    ['goddess', '…다 봤어. 처음부터 끝까지, 전부.'], ['hero', '여, 여신님?! 정말 보고 계셨어요?'],
    ['goddess', '사실 깜빡한 게 아니라… 너희가 혼자서도 해낼 수 있는지 보고 싶었어.'], ['wizzard_f', '흥, 그런 핑계가 어딨어.'],
    ['knight_f', '역시 여신님! 깊은 뜻이 있으셨군요!'], ['lizard_m', '…밥은요?'],
    ['goddess', '이제부터는 정말 안 잊을게. 대신 원정은 계속돼. 세상은 넓으니까.'], ['hero', '네! 여신님이 보고 계시면 어디든 갈\u00a0수 있어요!'],
  ];
  D.ENDING_GIFT = { gem: 3000, stone: 300 };
  // 두 번째 엔딩: 하늘 끝 마을(12장)의 보스를 처음 쓰러뜨렸을 때
  D.ENDING2 = [
    ['hero', '…여기, 정말 우리 마을이랑 똑같아요.'], ['goddess', '어서 와. 긴 길이었지.'],
    ['elf_f', '여신님! 저희 집 지붕 색까지 똑같아요!'], ['lizard_m', '…밥 냄새가 난다.'],
    ['goddess', '후후, 상은 차려 놨어. 오늘은 다 같이 먹자.'], ['wizzard_f', '흥… 이번엔 안 깜빡했네.'],
    ['goddess', '응. 그리고 내일도, 그다음 날도. 길은 아직 남았으니까.'], ['hero', '네! 다녀오겠습니다, 여신님!'],
  ];
  D.ENDING2_GIFT = { gem: 5000, stone: 500 };
  D.ENDING2_CHAPTER = 11;
  // 몬스터 도감: 챕터의 몬스터 다섯과 첫 보스를 모두 만나면 보상
  D.DEX_REWARD = { gem: 200, per: 0.01 };
  // 몬스터별 처치 수 단계 보상 (보스가 아닌 몬스터만)
  D.DEX_KILL = [{ n: 100, gem: 20 }, { n: 1000, gem: 50 }];
  // 각인: 무기, 방어구, 장신구 칸마다 추가 옵션 2줄. 강화석으로 다시 뽑는다 (등급: 일반 ~ 영웅)
  D.RUNE_POOL = [
    { k: 'atk', label: '공격력', base: 0.05 }, { k: 'hp', label: '체력', base: 0.05 }, { k: 'gold', label: '골드 획득', base: 0.05 },
    { k: 'critD', label: '치명타 피해', base: 0.1 }, { k: 'aspd', label: '공격 속도', base: 0.015 }, { k: 'boss', label: '보스 피해', base: 0.06 },
    { k: 'skill', label: '스킬 피해', base: 0.06 },
  ];
  D.RUNE_GRADE_W = [58, 28, 10, 3.5, 0.5];             // 일반, 고급, 희귀, 영웅, 전설
  D.RUNE_GRADE_MUL = [1, 2, 3.5, 5.5, 8];
  D.RUNE_COST = 30;
  D.RUNE_UNLOCK = 50;
  // 유물: 보스에게서 조각을 모아 얻고 강화한다 (조각은 유물마다 따로)
  D.RELICS = {
    horn: { name: '전쟁의 뿔피리', bonus: 'atk', label: '공격력', per: 0.06 },
    phial: { name: '생명의 약병', bonus: 'hp', label: '체력', per: 0.06 },
    lamp: { name: '지니의 램프', bonus: 'gold', label: '골드 획득', per: 0.05 },
    fan: { name: '바람의 부채', bonus: 'aspd', label: '공격 속도', per: 0.015 },
    disc: { name: '폭풍의 원반', bonus: 'boss', label: '보스 피해', per: 0.08 },
    mirror: { name: '환영 거울', bonus: 'skill', label: '스킬 피해', per: 0.08 },
    box: { name: '동료의 상자', bonus: 'ally', label: '동료 피해', per: 0.08 },
    lantern: { name: '길잡이 등불', bonus: 'idle', label: '방치 보상', per: 0.05 },
  };
  D.RELIC_ORDER = ['horn', 'phial', 'lamp', 'fan', 'disc', 'mirror', 'box', 'lantern'];
  D.RELIC_MAX = 30;
  D.relicNeed = (lv) => (lv === 0 ? 5 : 3 + lv * 2);      // 다음 레벨까지 필요한 조각
  // 기사 외형: gem = 다이아로 구매 / need = 조건 달성 시 무료
  D.SKINS = [
    { k: 'knight_m', name: '기본 기사', desc: '처음부터' },
    { k: 'knight_red', name: '홍염 기사', desc: '다이아 1,500', gem: 1500 },
    { k: 'knight_violet', name: '자수정 기사', desc: '다이아 3,000', gem: 3000 },
    { k: 'knight_white', name: '백은 기사', desc: '정예 기사 승급', need: (S) => S.rank >= 2 },
    { k: 'knight_dark', name: '흑기사', desc: '재소환 3회', need: (S) => S.rb.n >= 3 },
    { k: 'knight_gold', name: '황금 기사', desc: '용사 승급', need: (S) => S.rank >= 4 },
  ];
  // 펫: 하나를 데리고 다니며 보너스를 받는다. 레벨업은 골드로 (남는 골드를 쓸 곳)
  D.PETS = {
    quokka: { name: '복실이', kind: '쿼카', bonus: 'gold', label: '골드 획득', base: 0.2, per: 0.04, gem: 0, unlock: 10, talk: '복실복실!' },
    sheep: { name: '뭉게', kind: '양', bonus: 'hp', label: '체력', base: 0.2, per: 0.04, gem: 800, unlock: 20, talk: '메에~' },
    hog: { name: '꿀꿀이', kind: '아기돼지', bonus: 'idle', label: '방치 보상', base: 0.2, per: 0.04, gem: 1500, unlock: 30, talk: '꿀꿀!' },
    frog: { name: '퐁당', kind: '개구리', bonus: 'exp', label: '경험치', base: 0.2, per: 0.04, gem: 2500, unlock: 40, talk: '개굴개굴' },
    firebat: { name: '불씨', kind: '불박쥐', bonus: 'atk', label: '공격력', base: 0.2, per: 0.04, gem: 4000, unlock: 60, fly: true, talk: '파닥파닥!' },
    angelpig: { name: '천사꿀', kind: '천사 돼지', bonus: 'critD', label: '치명타 피해', base: 0.3, per: 0.06, gem: 6000, unlock: 80, talk: '꿀~ (후광 반짝)' },
  };
  D.PET_ORDER = ['quokka', 'sheep', 'hog', 'frog', 'firebat', 'angelpig'];
  // 버릇: 전투 화면에서 가끔 하는 짓 (보는 재미만, 능력치와 무관)
  D.PET_HABIT = { quokka: '떨어진 골드를 주우러 달려가요', sheep: '신이 나면 높이 뛰어요', hog: '싸움이 길어지면 졸아요', frog: '걷지 않고 폴짝폴짝 뛰어요', firebat: '적에게 불똥을 쏴요', angelpig: '후광이 반짝이며 떠올라요' };
  D.ALLY_HABIT = { elf_f: '가끔 발이 걸려 넘어질 뻔해요', lizard_m: '틈만 나면 고기를 꺼내 먹어요', wizzard_m: '가끔 허리를 펴요', elf_m: '말없이 숨었다가 나타나요', wizzard_f: '여신님 쪽을 힐끗 봐요', lizard_f: '보라색 버섯을 먹어요', knight_f: '틈틈이 기도해요' };
  D.PET_MAX_LV = 50;
  // 펫 장식: 이 레벨마다 하나씩 더해진다
  D.PET_LOOK_LV = [10, 25, 40];
  D.PET_LOOK = { quokka: ['붉은 목수건', '밀짚모자', '금화 자루'], sheep: ['방울 목걸이', '꽃 화환', '작은 왕관'], hog: ['푸른 목도리', '잠옷 모자', '이불 보따리'],
    frog: ['나비넥타이', '연꽃', '학사모'], firebat: ['흰 뿔', '날개 불꽃', '불꽃 왕관'], angelpig: ['분홍 리본', '큰 날개', '큰 후광'] };
  // 요일 이벤트 (기기 날짜 기준, 0 = 일요일)
  D.EVENTS = [
    { name: '여신님 쉬는 날', desc: '골드 ×2, 경험치 ×1.5', gold: 2, exp: 1.5, weekend: true, icon: 'ic_gold', short: '휴무' },
    { name: '강화석의 날', desc: '강화석 광산, 방치 강화석 ×2', stone: 2, icon: 'ic_stone', short: '강화석' },
    { name: '보스 사냥의 날', desc: '보스 처치 시 유물 조각 확률 ×2', bossRelic: 2, icon: 'big_demon_idle_f0', isz: 30, short: '보스' },
    { name: '수련의 날', desc: '경험치 ×2', exp: 2, icon: 'ic_exp', short: '수련' },
    { name: '황금의 날', desc: '황금 던전 보상 ×2, 골드 ×1.3', goldDg: 2, gold: 1.3, icon: 'ic_ingot', short: '황금' },
    { name: '여신의 날', desc: '여신의 손길(화면 터치) 피해 ×3', bless: 3, icon: 'em_heart', short: '여신' },
    { name: '여신님 쉬는 날', desc: '골드 ×2, 경험치 ×1.5', gold: 2, exp: 1.5, weekend: true, icon: 'ic_gold', short: '휴무' },
  ];
  D.DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
  // 오늘의 이벤트 창에서 대원 한마디 (요일 순서: 일~토)
  D.EVENT_LINE = [
    ['elf_f', '여신님 쉬는 날이래! 골드 두 배! 맛있는 거 사 먹자!'],
    ['lizard_m', '…돌 줍는 날. 주머니가 무겁다.'],
    ['knight_f', '여신님께 바칠 보스를 사냥하는 날입니다!'],
    ['wizzard_m', '오늘은 수련이다. 꾀부리면 혼난다.'],
    ['elf_m', '…금. 많이.'],
    ['lizard_f', '여신님이 콕콕 눌러 주는 날~ 간지러워.'],
    ['wizzard_f', '여신님도 쉬시는데… 우리도 조금은 쉬어도 돼. 조금만.'],
  ];
  D.WEEKEND_GIFT = { gem: 300 };
  D.AUTO_UNLOCK = { up: 40, gear: 10, rb: 120, skill: 25 };   // 자동 강화, 자동 합성/장착, 자동 재소환, 자동 스킬이 열리는 스테이지
  D.SPEED_UNLOCK = { 1.5: 20, 2: 70 };                          // 배속 단계가 열리는 스테이지
  D.BUFF_FREE = 3;                                              // 가호(공격×2, 골드×2) 하루 무료 횟수
  // 유료 상품 (결제 연동 전: 가격과 혜택만 정해 두고, 버튼은 '준비 중'으로 안내)
  D.IAP = {
    noAds: { name: '광고 제거', icon: 'ic_noads', price: 7900, desc: '가호 늘 켜짐, 방치 보상 늘 2배' },
    speed3: { name: '3배속', icon: 'ic_sk_haste', price: 4400, desc: '배속 버튼에 ×3이 생겨요' },
    pass: { name: '원정 패스', icon: 'ic_scroll', price: 9900, desc: '패스의 황금 칸이 열려요' },
    month: { name: '매일 다이아 선물', icon: 'ic_gem', price: 4900, desc: '바로 300, 30일 동안 매일 100', days: 30, now: 300, daily: 100, timed: true },
  };
  D.IAP_ORDER = ['noAds', 'speed3', 'pass', 'month'];
  // 원정 패스: 최고 스테이지 10마다 한 칸. 무료 보상과 황금(유료) 보상
  D.PASS = { step: 10, n: 30 };
  D.passFree = (i) => ((i + 1) % 5 === 0 ? { gem: 100 + i * 10, scroll: 3 } : { gem: 50 + i * 5 });
  D.passPrem = (i) => ((i + 1) % 5 === 0 ? { gem: 300 + i * 20, relic: 5 } : { gem: 150 + i * 10, relic: 1 });
  // 상품을 처음 권할 때 대원이 거드는 말 (하루 한 번)
  D.IAP_PITCH = {
    noAds: ['hero', '여신님, 가호 한 번만 더… 안 될까요?'],
    speed3: ['elf_f', '언니 오빠들 너무 느려! 나 먼저 뛰어갈래!'],
    pass: ['lizard_m', '…황금 칸. 맛있는 거 들었나.'],
    month: ['wizzard_m', '매일 조금씩 받는 게 제일이야. 한꺼번에 받으면 다 써 버리거든.'],
  };
  // 구매 뒤 장면
  D.IAP_THANKS = [
    ['goddess', '…어라, 이쪽으로 빛이 조금 더 흘러가네.'],
    ['hero', '여신님! 갑자기 몸이 가벼워졌어요!'],
    ['goddess', '누가 너희를 응원해 줬나 봐. 고맙다는 말은 내가 대신 할게.'],
    ['hero', '고맙습니다! 더 멀리 가 볼게요!'],
  ];
  // 우편: 조건을 처음 만족하면 '여신 사무소'에서 보상 우편이 한 번 온다
  D.MAILS = [
    { id: 'welcome', title: '원정대 결성 축하', from: '여신 사무소', body: '여신님, 용사들을 소환하셨군요!\n깜빡하지 마시라고 작은 선물을 보내 드려요.', reward: { gem: 500 }, when: () => true },
    { id: 'update2', title: '원정 지원금', from: '여신 사무소', body: '용사들 키우는 데 쓰시라고 조금 더 보내 드려요.\n새 소식은 우편함의 공지 탭에서 볼 수 있어요.', reward: { gem: 1000, stone: 50 }, when: () => true },
    { id: 'pet', title: '복실이가 기다려요', from: '여신 사무소', body: '1-10을 클리어하셨군요!\n동료 탭 › 펫에서 쿼카 복실이를 무료로 데려갈 수 있어요.', reward: { gem: 100 }, when: (S) => S.maxStage > 10 },
    { id: 'rank1', title: '첫 승급 축하', from: '기사단', body: '견습 딱지를 떼셨다니 기쁩니다.\n기사단에서 강화석을 조금 보냅니다.', reward: { stone: 80 }, when: (S) => S.rank >= 1 },
    { id: 'rb1', title: '첫 재소환 축하', from: '여신 사무소', body: '처음부터 다시 걷는 용사들에게\n여신님 대신 응원을 보내요.', reward: { gem: 500 }, when: (S) => S.rb.n >= 1 },
  ];
  // 챕터에 처음 들어설 때마다 축하 우편. \u00a0은 줄이 안 바뀌는 빈칸 ('몇 번'이 갈리지 않게)
  const CH_LINE = ['', '', '나무가 많아서 길을 몇\u00a0번 잃었대요.', '단풍이 예뻐서 다들 걸음이 느려졌대요.', '밤길이라 횃불을 넉넉히 챙겼대요.', '다들 코끝이 빨개졌대요. 따뜻하게 입혀 주세요.',
    '해 질 녘 풍경에 잠깐 쉬어 갔대요.', '꽃잎이 투구 속까지 들어왔대요.', '신발마다 모래가 가득하대요.', '별이 가까워서 길 찾기는 쉽대요.', '여신님 정원이라 다들 조금 긴장했대요.'];
  for (let c = 2; c <= 10; c++) {
    const nm = D.CHAPTERS[c - 1].name;
    D.MAILS.push({ id: 'ch' + c, title: nm + ' 도착 축하', from: '여신 사무소', body: '원정대가 ' + nm + '에 들어섰어요.\n' + CH_LINE[c], reward: { gem: 200 + c * 50, stone: 20 * c }, when: (S) => S.maxStage > (c - 1) * 20 });
  }
  D.MAIL_KEEP = 30;
  // 공지: 새로 생긴 것들 (위가 최신)
  // 원정대 본부: 골드로 시설을 키운다. 재소환해도 사라지지 않는다
  D.HQ = {
    train: { name: '훈련장', icon: 'ic_hq_train', tone: 'red', bonus: 'atk', label: '공격력', per: 0.01, cost: 20000 },
    clinic: { name: '의무실', icon: 'ic_hq_clinic', tone: 'green', bonus: 'hp', label: '체력', per: 0.01, cost: 20000 },
    library: { name: '서고', icon: 'ic_hq_library', tone: 'teal', bonus: 'exp', label: '경험치', per: 0.01, cost: 30000 },
    forge: { name: '대장간', icon: 'ic_hq_forge', tone: 'orange', bonus: 'boss', label: '보스 피해', per: 0.01, cost: 30000 },
    war: { name: '작전실', icon: 'ic_hq_war', tone: 'purple', bonus: 'skill', label: '스킬 피해', per: 0.01, cost: 30000 },
    camp: { name: '야영지', icon: 'ic_hq_camp', tone: 'yellow', bonus: 'idle', label: '방치 보상', per: 0.01, cost: 30000 },
  };
  D.HQ_ORDER = ['train', 'clinic', 'library', 'forge', 'war', 'camp'];
  D.HQ_UNLOCK = 50; D.HQ_MAX = 50; D.HQ_Q = 1.45;
  D.hqCost = (k, lv) => Math.ceil(D.HQ[k].cost * Math.pow(D.HQ_Q, lv) / 1000) * 1000;
  // 공지(우편함의 공지 탭): 본문의 \u00a0은 줄이 안 바뀌는 빈칸 ('한 번 더', '한 번에', '두 배로', '재소환할 때', '보스 러시'처럼 의존 명사나 이름이 갈리지 않게. 받침 ㄹ 뒤의 '수'는 그릴 때 ui.js keepSu가 붙인다)
  D.NOTICES = [
    { id: 73, title: '여신의 기적과 강림', body: '원정 중에 여신의 기적을 골라요. 24가지 가운데 무엇을 모으느냐에 따라 싸우는 모습이 달라져요. 재소환하면 새로 골라요.\n보스가 큰 공격을 준비하면 때맞춰 화면을 눌러 막아 주세요. 막으면 보스가 비틀거려요.\n기운이 가득 차면 여신님이 직접 내려와요.\n길을 걷다 보면 이런저런 일이 생겨요. 황금 미믹이 도망치면 얼른 눌러 주세요.\n재소환한 뒤 이미 지나온 길은 훨씬 빨리 지나가요.' },
    { id: 72, title: '방치와 성장 손질', body: '방치 보상은 가장 멀리 간 스테이지 기준으로 받아요. 받기\u00a0전에 꺼도 다음에 다시 떠요.\n보스에게 져도 자동 도전이 꺼지지 않아요. 더 강해지면 다시 도전해요.\n재소환할\u00a0때 남은 골드는 본부 증축에 써요. 첫 재소환 뒤에는 본부에서 골드를 모두 써서 고르게 증축할 수도 있어요.\n능력치 강화 미션이 하루 10회, 주간 100회로 줄었어요. 보스\u00a0러시와 던전 보스도 보스 처치로 세어요.\n황금 던전 보상이 늘었어요.\n던전에 들어가자마자 끝나던 문제를 고쳤어요.\n다른 창에서 하는 중이면 이 창은 멈춰요. 진행이\u00a0덮이지 않게요.\n신호가 약해도 더 빨리 켜져요.' },
    { id: 71, title: '세이브 보호', body: '세이브를 5분마다 한 벌 더 보관해요. 세이브를 읽지 못하면 보관한\u00a0것으로 시작해요.\n세이브 코드를 불러오거나 초기화할 때 한\u00a0번\u00a0더 물어봐요. 바꾼 뒤에도 7일 동안은 설정에서 되돌릴 수 있어요.\n게임이 멈추면 새로 고침 버튼이 있는 안내 화면이 떠요.\n설정이 화면과 소리, 게임, 세이브 탭으로 나뉘었어요.\n지난 공지는 더 보기를 눌러야 보여요.' },
    { id: 70, title: '절전 모드', body: '설정에서 절전 모드를 시작하면 화면이 어두워지고 전투는 계속돼요. 화면을 누르면 돌아와요.\n오래 만지지 않으면 저절로 절전으로 넘어가요. 시간은 설정에서 바꾸거나 끌 수 있어요.\n폰을 가로로 눕히면 세로로 돌려 달라고 알려 줘요.\n새 버전이 나오면 설정에 새로 고침 버튼이 생겨요.' },
    { id: 69, title: '화면 켜 두기', body: '게임을 보는 동안 화면이 저절로 꺼지지 않아요. 설정에서 끌 수 있어요.\n브라우저가 지원하지 않으면 설정에 보이지 않아요.\n보스 등장 알림과 보상 카드가 다른 글자와 겹치지 않아요.' },
    { id: 68, title: '증표와 강화석 그림', body: '여신의 증표에 전용 그림이 생겼어요.\n강화석도 새 그림으로 바뀌었어요.' },
    { id: 67, title: '여신의 증표', body: '재소환으로 받는 여신의 축복이 여신의 증표로 이름이 바뀌었어요.\n가진 수와 효과는 그대로예요.' },
    { id: 66, title: '화면 맞춤과 글 다듬기', body: '낮은 화면에서 옆 버튼이 배속 버튼을 가리지 않아요.\n연속 등반이 중간에 끊기지 않고, 탑 결과에 유물 조각이 보여요.\n안내 글을 읽기 쉽게 다듬었어요.' },
    { id: 65, title: '별명 조건 표시', body: '아직 없는 별명에 얻는 조건이 보여요.\n기사 외형 가격은 다이아 아이콘으로 보여요.' },
    { id: 64, title: '지역 도착 편지', body: '새 지역에 들어서면 그 지역 이름과 함께 편지가 와요.\n아직 없는 장비 칸은 그림자만 보여요.' },
    { id: 63, title: '외형 모음', body: '원정대 정보의 외형 버튼 이름을 외형 모음으로 바꿨어요.\n전투 화면 금색 글씨가 해금 안내에 가리지 않아요.' },
    { id: 62, title: '던전 보상 이름 표시', body: '던전 카드에 보상 아이콘과 이름이 같이 보여요.\n닫은 탭 도움말은 설정에서 다시 볼 수 있어요.' },
    { id: 61, title: '도움말 닫기', body: '탭 아래 도움말은 ×를 누르면 다시 안 보여요.\n빈 칸이 있으면 자동 장착 버튼이 반짝여요.' },
    { id: 60, title: '큰 소식은 배너로', body: '새 메뉴와 기능이 열리거나 세트를 완성하면 전투 화면에 배너가 떠요.\n여신의 응원은 기사 머리 위에 보여요.' },
    { id: 59, title: '전투 화면 알림 정리', body: '유물 조각과 처음 보는 몬스터는 전투 화면 위 글씨로 알려줘요.\n출석 보상도 보상 카드로 보여요.' },
    { id: 58, title: '보상은 카드로, 우편은 흔들려요', body: '업적, 도감, 패스, 보너스 보상도 보상 카드로 보여요.\n새 우편이 오면 우편 버튼이 흔들려요.' },
    { id: 57, title: '보상 카드가 가려지지 않아요', body: '다른 창이 열려 있어도 보상 카드가 맨 위에 떠요.\n장비, 스킬, 동료 탭에서도 완료된 의뢰는 바로 보여요.' },
    { id: 56, title: '의뢰, 소탕, 상점도 보상 카드', body: '의뢰 완료, 던전 소탕, 상점 구매도 보상 카드로 보여요.\n소환 연출은 창 가운데로 옮겼어요.' },
    { id: 55, title: '보상 카드', body: '우편, 패스, 도감 보상을 받으면 보상 카드가 떠요.\n레벨이 오르면 프로필이 반짝이고, 전설 이상이 나오면 화면이 번쩍여요.' },
    { id: 54, title: '소환 마법진', body: '소환할 때 상자 대신 마법진 위로 소환 그림이 떠올라요. 좋은 등급이 나오면 빛 색이 바뀌어요.\n던전 결과 창과 미션 모두 받기에도 보상 카드가 떠요.' },
    { id: 53, title: '스킬, 동료 탭도 한 화면에', body: '스킬과 동료 탭도 장비 탭처럼 패널이 위로 올라가 보유 목록까지 한 번에 보여요.' },
    { id: 52, title: '미션 바로 가기', body: '강화, 소환, 던전 미션은 눌러서 바로 그 화면으로 가요.\n완료 보너스에 진행 막대가 생기고, 출석 7일차엔 상자가 열려요.' },
    { id: 51, title: '던전 그림 새로', body: '던전 카드에도 몬스터와 보상을 겹친 새 그림을 넣었어요.\n상점과 펫 그림 칸에는 은은한 빛이 돌아요.' },
    { id: 50, title: '동료도 함께 소환', body: '불러오는 동안 출전 중인 동료 둘이 기사 옆에 나타나요.\n방치 보상 2배로 받기를 누르면 숫자가 두\u00a0배로 차올라요.' },
    { id: 49, title: '소환 그림 새로', body: '장비, 스킬, 동료 소환 카드에 새 그림을 넣었어요.\n소환 버튼이 칸 밖으로 밀려나던 문제를 고쳤어요.' },
    { id: 48, title: '도감 메뉴, 보스 사냥의 날', body: '도감을 무기, 방어구, 장신구, 스킬, 동료로 나눴어요.\n보스 사냥의 날은 보스를 잡을 때 유물 조각이 두\u00a0배 잘 나와요.\n장비 탭은 패널이 위로 올라가 보유 장비까지 한\u00a0번에 보여요.' },
    { id: 47, title: '기사 소환 중', body: '게임을 불러오는 동안 마법진 위로 기사가 떠올라요.\n방치 일지 편지가 한 문단으로 이어지고, 보상 숫자가 차올라요.' },
    { id: 46, title: '방치 보상 2배는 무료', body: '방치 일지의 2배로 받기에 다이아가 들지 않아요.\n광고 제거를 산 분은 방치 보상을 늘 2배로 받아요.' },
    { id: 45, title: '여신님 둘레에 별자리', body: '타이틀 하늘에 별자리가 천천히 그어졌다 사라져요.\n오늘의 이벤트 창은 다른 요일을 한 줄씩 보기 쉽게 정리했어요.' },
    { id: 44, title: '여신님 곁에 달무리와 빛', body: '타이틀 여신님 뒤로 달무리가 비치고, 두 손에서 빛 부스러기가 떨어져요.\n소환 결과는 고급, 희귀 등급도 테두리 색으로 보이고, 스킬 목록은 높은 등급부터 보여요.' },
    { id: 43, title: '이름이 여신 원정대로 바뀌었어요', body: '게임 이름을 여신 원정대로 바꿨어요. 타이틀 하늘에 여신님의 그림자가 떠 있어요.\n미션의 일일, 주간, 업적 탭에 모두 받기 버튼이 생겼어요.' },
    { id: 42, title: '타이틀 화면 손질', body: '타이틀 하늘에 구름과 반짝임을 더하고 제목을 크게 키웠어요. 오늘의 이벤트도 타이틀에서 바로 보여요.\n방치 일지 창은 겹치는 줄을 덜어 냈어요.' },
    { id: 41, title: '새 타이틀 화면, 자동 장착', body: '타이틀에서 용사들이 화면 가득 걸어가요. 화면을 누르면 편지를 보여 주며 불러와요.\n스킬 탭에 자동 장착, 동료 탭에 자동 출전 버튼이 생겼어요. 빈 칸을 좋은 순서대로 채워 줘요.' },
    { id: 40, title: '던전 카드 정리', body: '던전 카드에는 보상 종류만 보이고, 카드를 누르면 다음 단계와 소탕 보상을 자세히 볼 수 있어요.\n창 안에서 바로 입장하거나 소탕할 수 있어요.' },
    { id: 39, title: '동료 일괄 레벨업, 유물과 특성 화면 정리', body: '동료 탭에 일괄 레벨업 버튼이 생겼어요.\n유물은 한 화면에 셋씩 보이고, 특성은 초기화와 투자 단위를 한\u00a0줄로 모았어요.' },
    { id: 38, title: '유물 크게 보기, 특성 투자 단위, 스킬 일괄 레벨업', body: '유물을 한 줄에 하나씩 크게 보여 주고, 바로 강화할 수 있어요.\n특성은 위에서 ×1, ×10, ×100을 고르고 버튼 하나로 올려요.\n스킬 탭에 일괄 레벨업 버튼이 생겼어요.' },
    { id: 37, title: '특성, 유물, 펫 화면 정리', body: '특성 수치가 잘려 보이던 문제를 고쳤어요.\n유물과 펫 탭의 긴 설명을 뺐어요.' },
    { id: 36, title: '공지 접기, 도감 보너스 정리', body: '공지는 맨 위 하나만 펼쳐 두고, 나머지는 눌러서 볼 수 있어요.\n도감 탭 위에 도감 보너스를 한 줄로 정리했어요.' },
    { id: 35, title: '출석부, 원정대 정보, 설정 정리', body: '출석부 7일차 상자 칸이 잘리던 문제를 고쳤어요.\n원정대 정보와 설정 창의 긴 설명을 줄였어요.' },
    { id: 34, title: '토벌과 보스 러시 정리', body: '토벌과 보스 러시 버튼을 누르면 다음 보상과 이번 주 단계별 보상이 나오고, 거기서 바로 시작할 수 있어요.\n결과 창에 다음 보상까지 남은 거리가 나와요.\n던전에서 지면 바로 강화하러 갈 수 있어요.' },
    { id: 33, title: '모두 소탕, 짧아진 안내', body: '던전 탭 맨 위의 모두 소탕 버튼으로 남은 입장 횟수를 한\u00a0번에 쓸 수 있어요.\n던전 카드와 탭 아래 안내 문구를 짧게 줄였어요.' },
    { id: 32, title: '여신님 쉬는 날, 충전 시간 표시', body: '토요일과 일요일 이벤트 이름이 여신님 쉬는 날로 바뀌었어요. 혜택은 그대로예요.\n던전 입장 횟수를 다 쓰면 다시 충전되기까지 남은 시간이 나와요.\n토벌과 보스 러시에는 주간 기록이 초기화되기까지 남은 시간이 나와요.' },
    { id: 31, title: '도움말 정리, 잠긴 본부와 재소환 미리보기', body: '도움말 맨 위에 다음에 열리는 기능과 남은 거리가 나와요.\n본부와 재소환은 열리기 전에도 무엇을 해 주는지 미리 볼 수 있어요.\n잠긴 기능은 모두 같은 빨간 자물쇠로 표시해요.' },
    { id: 30, title: '이벤트 목록, 잠긴 던전 표시', body: '오늘의 이벤트 창을 목록으로 바꿨어요. 오늘 이벤트는 펼쳐 보이고 남은 시간도 나와요.\n다른 요일과 아직 열리지 않은 던전은 자물쇠와 여는 조건만 보여 줘요.' },
    { id: 29, title: '이벤트 달력, 별가루 한 번에 쓰기', body: '오늘의 이벤트 창을 한 주 달력 모양으로 바꿨어요.\n별자리 탭에서 별가루를 한 번에 써서 여섯 별을 고르게 올릴 수 있어요.\n별을 켠 뒤에는 대원들이 별 이야기를 가끔 나눠요.' },
    { id: 28, title: '오늘의 이벤트, 방치 중 별가루', body: '그날의 이벤트는 처음 들어왔을 때 창으로 한 번 알려 드리고, 전투 화면 위에 계속 띄우지 않아요. 다시 보려면 오른쪽 이벤트 버튼을 누르세요.\n별자리가 열린 뒤에는 자리를 비운 동안에도 별가루가 모여요.' },
    { id: 27, title: '하늘의 별자리, 별자리 완성', body: '켠 별자리가 전투 화면 하늘에도 떠요. 밤 지역에서는 더 또렷하게 보여요.\n여섯 별을 모두 Lv.5, 15, 30, 60까지 올리면 별자리 완성\u00a0단계가 오르고 최종 피해가 늘어나요.\n자동 스킬이 열리기 전에는 스킬 칸을 눌러 쓰는 법을 알려 드려요.' },
    { id: 26, title: '원정 패스, 매일 다이아 선물', body: '미션 창에 패스 탭이 생겼어요. 최고 스테이지 10마다 무료 보상을 받을 수 있어요.\n상점에 원정 패스(황금 칸)와 매일 다이아 선물(30일 동안 매일 다이아)이 생겼어요. 결제는 아직 준비 중이에요.' },
    { id: 25, title: '가호 하루 3번, 프리미엄 상품', body: '공격×2, 골드×2 가호는 이제 하루에 3번씩 받을 수 있어요.\n상점에 프리미엄 상품 두 가지가 생겼어요. 광고 제거는 가호가 늘 켜져 있고, 3배속은 배속 버튼에 ×3이 생겨요.\n결제는 아직 준비 중이에요.' },
    { id: 24, title: '열리는 순서, 가호 횟수, 다음 열림', body: '새 기능이 한꺼번에 열리지 않도록 순서를 다시 정했어요. 이미 연 기능은 그대로 쓸 수 있어요.\n배속은 1-20, 2배속은 4-10, 자동 스킬은 2-5를 깨면 열려요.\n공격×2, 골드×2 가호는 하루에 3번씩 받을 수 있고, 버튼의 숫자가 남은 횟수예요.\n전투 화면 위에 다음에 열릴 기능이 보여요. 누르면 도움말이 열려요.' },
    { id: 23, title: '여신님의 별자리', body: '200 스테이지를 넘기면 여신님의 별자리가 열려요.\n200 스테이지부터 깰 때마다 별가루가 모이고, 성장 탭의 별자리에서 별 여섯 개를 키울 수 있어요.\n공격력, 체력, 재소환 증표 효과, 동료 피해, 보스 피해, 골드 획득이 오르고, 별가루와 별은 재소환해도 남아요.' },
    { id: 22, title: '새 단장, 오늘의 당번, 여신님의 분실물', body: '화면 전체를 따뜻한 색으로 새로 단장했어요.\n날마다 데리고 있는 대원 중 한 명이 당번을 맡아요. 당번은 그날 공격력이 20% 오르고, 머리 위에 노란 깃발을 달아요.\n전투 화면에 가끔 여신님이 떨어뜨린 물건이 반짝여요. 누르면 다이아를 받고, 다 모으면 여신님 이야기가 조금 나와요. 모은 물건은 명예의 전당에서 볼 수 있어요.\n함께 출전한 대원끼리 가끔 이야기를 나눠요. 너무 자주 말하면 설정의 대원 수다에서 줄이거나 끌 수 있어요.\n이벤트 안내는 잠시 뒤 오른쪽의 이벤트 버튼으로 들어가요.' },
    { id: 21, title: '여신의 응원, 소환 확정, 펫 버릇', body: '최고 기록 근처에서 오래 막혀 있으면 여신님의 응원으로 공격력과 체력이 조금씩 올라요. 전투 화면 왼쪽 하트를 눌러 보세요.\n소환을 80회 하는 동안 높은 등급이 안 나오면 다음 한 번은 확정이에요. 장비와 스킬은 영웅 등급, 동료는 전설 등급이에요.\n증표가 많이 쌓인 뒤에는 재소환 추천이 더 일찍 떠요. 자주 돌아가는 편이 빨라요.\n펫마다 버릇이 하나씩 생겼고, 동료 장비와 펫 장식을 얻을\u00a0때 연출이 나와요.\n프로필의 외형에서 지금까지 모은 외형을 보고 보상도 받으세요.' },
    { id: 20, title: '100회 소환, 자동 재소환, 승급 외형', body: '승급하면 목도리, 망토, 불꽃 망토, 용의 날개, 천사 날개처럼 칭호마다 기사의 외형이 달라져요. 승급 탭에서 다음 외형을 미리 볼 수 있어요.\n다이아가 넉넉하면 한 번에 100회 소환할 수 있어요. 결과는 종류별로 묶어 보여 드려요.\n재소환 탭에서 자동 재소환을 켜면 추천 시점에 알아서 재소환해요.\n도감의 몬스터를 100마리, 1,000마리 잡을 때마다 다이아를 받아요.' },
    { id: 19, title: '재소환 안내, 다음 바퀴 보상, 도감 특별편', body: '재소환 탭에서 지금 재소환하면 좋은지, 어디까지 가면 좋은지 알려 줘요.\n두 번째 바퀴부터 챕터를 처음 정복하면 다이아와 두루마리를 더 받아요.\n도감에 던전에서 만나는 상대를 모은 특별편이 생겼어요.' },
    { id: 18, title: '도감 보상, 두 번째 엔딩, 새 칭호', body: '도감에서 챕터 몬스터를 모두 만나면 다이아를 받고, 공격력과 체력도 1%씩 올라요.\n하늘 끝 마을(12장)의 보스를 쓰러뜨리면 또 하나의 이야기가 기다려요.\n승급에 일곱 번째 칭호 ‘여신의 기사’가 생겼어요.' },
    { id: 17, title: '새 지역, 몬스터 도감, 의뢰 목록', body: '여신의 정원 너머에 유성 사막(챕터 11)과 하늘 끝 마을(챕터 12)이 열렸어요.\n일지에 만난 몬스터를 모아 보는 도감이 생겼어요.\n미션 창의 의뢰 탭에서 다음 의뢰와 보상을 미리 볼 수 있어요.' },
    { id: 16, title: '새 지역, 새 아이콘', body: '황금 사막 너머에 별빛 설원(챕터 9)과 여신의 정원(챕터 10)이 열렸어요.\n스킬 두루마리와 본부 시설 아이콘을 새로 그렸어요.' },
    { id: 15, title: '외형, 탑 연속 등반', body: '동료가 Lv.10이 되면 다른 색 옷을 입힐 수 있어요(동료 정보).\n프로필에서 가진 무기 중 마음에 드는 모양을 골라 들 수 있어요.\n시련의 탑에 연속 등반이 생겼어요. 막힐 때까지 알아서 올라가요.' },
    { id: 14, title: '주간 미션, 마법 서고, 도움말', body: '미션 창에 한 주짜리 주간 미션이 생겼어요.\n던전 탭의 마법 서고(2-20 클리어 후)에서 스킬 두루마리를 얻어 원하는 스킬을 올리세요.\n설정 › 도움말에서 무엇이 언제 어디에 열리는지 볼 수 있어요.' },
    { id: 13, title: '별명, 시너지, 방치 보상 2배', body: '업적을 3단계까지 받으면 별명을 얻어요. 프로필에서 하나를 달면 작은 보너스!\n짝이 맞는 동료를 함께 출전시키면 시너지가 발동해요(동료 탭).\n돌아왔을 때 다이아 100으로 방치 보상을 2배로 받을 수 있어요.' },
    { id: 12, title: '장비 세트 효과', body: '무기, 방어구, 장신구를 같은 등급 이상으로 맞춰 장착하면 공격력과 체력이 올라요.\n장비 탭에서 지금 세트 등급을 확인하세요.' },
    { id: 11, title: '보스 러시', body: '던전 탭에 주간 도전 보스 러시가 열렸어요(스테이지 3-10 클리어 후).\n60초 안에 점점 강해지는 보스를 연달아 쓰러뜨리고, 이번 주 최고 기록 단계마다 다이아와 강화석을 받으세요.' },
    { id: 10, title: '원정대 본부', body: '성장 탭 › 본부에서 골드로 훈련장, 의무실 같은 시설을 키우세요.\n본부는 재소환해도 그대로 남아요.' },
    { id: 9, title: '동료 각성, 펫', body: '동료가 Lv.5, 10, 20, 30, 40에 각성해 별과 오라가 생겨요.\n동료 탭 › 펫에서 기사를 따라다니는 작은 친구를 데려가세요.' },
    { id: 8, title: '도트 화면 개편', body: '버튼, 창, 말풍선을 모두 도트 스타일로 다시 그렸어요.' },
    { id: 7, title: '승급', body: '레벨을 채우고 시험관을 이기면 칭호가 오르고 공격력과 체력이 1.3배가 돼요.\n성장 탭 › 승급' },
    { id: 6, title: '초보 안내, 소리 개선', body: '처음에는 눌러야 할 버튼을 빛나는 테두리로 짚어 드려요.\n효과음과 음악 음량을 맞추고, 설정에 음량 조절을 넣었어요.' },
    { id: 5, title: '도감, 업적', body: '모은 장비, 스킬, 동료가 도감에 기록되고, 비율에 따라 영구 보너스를 줘요(소환 탭 › 도감).\n미션 › 업적에서 단계별 보상을 받으세요.' },
    { id: 4, title: '상점, 출석부', body: '소환 탭 › 상점에서 매일 무료 다이아와 골드, 강화석을 살 수 있어요.\n하루 한 번 출석 도장, 7일째엔 다이아 1,500!' },
    { id: 3, title: '재소환', body: '3-20을 넘으면 재소환으로 처음부터 다시 걷는 대신, 사라지지 않는 여신의 증표를 받아요.' },
    { id: 2, title: '보스 등장 연출', body: '보스가 하늘에서 떨어져요. 등장하는 동안에는 제한 시간이 멈춰요.' },
    { id: 1, title: '여신 원정대를 시작해요', body: '켜 두기만 해도 용사들이 알아서 싸워요. 가끔 들여다보고, 화면도 눌러 주세요.' },
  ];
  // 업적: 단계마다 목표가 커지고, 단계가 오를수록 다이아 보상도 커진다
  D.ACH = [
    { k: 'kills', name: '몬스터 사냥꾼', pre: '몬스터 ', unit: '마리\u00a0처치', get: (S) => S.cnt.kills, tiers: [100, 1000, 5000, 20000, 100000, 500000, 2000000] },
    { k: 'boss', name: '보스 사냥꾼', pre: '보스 ', unit: '회 처치', get: (S) => S.cnt.boss, tiers: [10, 50, 150, 400, 1000, 2500, 6000] },
    { k: 'stage', name: '원정의 기록', pre: '스테이지 ', unit: '개\u00a0클리어', get: (S) => S.maxStage - 1, tiers: [20, 40, 60, 80, 100, 140, 180, 240] },
    { k: 'lv', name: '단련된 기사', pre: '레벨 ', unit: ' 달성', get: (S) => S.lv, tiers: [10, 30, 50, 80, 120, 160, 200] },
    { k: 'summon', name: '소환 애호가', pre: '소환 ', unit: '회', get: (S) => S.summon.gear + S.summon.skill + S.summon.ally, tiers: [50, 200, 500, 1000, 2500, 6000] },
    { k: 'upgrade', name: '성실한 수련', pre: '능력치 강화 ', unit: '회', get: (S) => S.cnt.upgrade || 0, tiers: [100, 500, 2000, 6000, 20000] },
    { k: 'bless', name: '여신의 손길', pre: '화면 터치 ', unit: '회', get: (S) => S.cnt.bless || 0, tiers: [50, 300, 1000, 3000, 10000] },
    { k: 'att', name: '성실한 여신님', pre: '출석 ', unit: '일', get: (S) => S.att.n, tiers: [3, 7, 14, 30, 60, 100] },
    { k: 'rb', name: '다시 만난 원정대', pre: '재소환 ', unit: '회', get: (S) => S.rb.n, tiers: [1, 3, 5, 10, 20] },
  ];
  // 별명: 업적을 NICK_TIER 단계까지 받으면 얻는다. 하나만 달 수 있고, 단 별명의 보너스만 적용
  D.NICK_TIER = 3;
  D.NICK = {
    kills: { name: '몬스터 사냥꾼', bonus: 'atk', label: '공격력', v: 0.05 },
    boss: { name: '보스 킬러', bonus: 'boss', label: '보스 피해', v: 0.1 },
    stage: { name: '길 위의 기사', bonus: 'gold', label: '골드 획득', v: 0.08 },
    lv: { name: '단련된 기사', bonus: 'exp', label: '경험치', v: 0.08 },
    summon: { name: '소환 중독', bonus: 'idle', label: '방치 보상', v: 0.08 },
    upgrade: { name: '노력파', bonus: 'hp', label: '체력', v: 0.05 },
    bless: { name: '여신의 총아', bonus: 'skill', label: '스킬 피해', v: 0.1 },
    att: { name: '개근상', bonus: 'aspd', label: '공격 속도', v: 0.03 },
    rb: { name: '돌아온 용사', bonus: 'ally', label: '동료 피해', v: 0.1 },
  };
  D.ACH_REWARD = [50, 100, 150, 200, 300, 400, 500, 700];
  // 상점: 하루 구매 한도는 일일 미션과 함께 자정에 초기화
  //   cost.gem = 다이아 / cost.goldMin = 지금 스테이지 기준 '방치 n분어치' 골드
  //   give.goldMin = 지금 스테이지 기준 n분어치 골드 (방치 보너스 없이. 방치 보상은 가장 멀리 간 스테이지 기준이라 다르다) / give.keys = 황금 던전, 강화석 광산, 마법 서고 입장 +n
  D.SHOP = [
    { k: 'free', name: '여신님 용돈', desc: '하루 한 번, 그냥 드려요', icon: 'ic_gem', cost: null, give: { gem: 50 }, limit: 1 },
    { k: 'gold', name: '골드 자루', desc: '지금 스테이지 30분어치 골드', icon: 'ic_ingot', cost: { gem: 100 }, give: { goldMin: 30 }, limit: 5 },
    { k: 'stone', name: '강화석 상자', desc: '강화석 30개', icon: 'ic_stone', cost: { gem: 150 }, give: { stone: 30 }, limit: 5 },
    { k: 'trade', name: '강화석 교환', desc: '남는 골드로 강화석 10개', icon: 'ic_stone', cost: { goldMin: 10 }, give: { stone: 10 }, limit: 10 },
    // 좁은 화면에서 던전 이름이 두 줄로 갈리지 않게 이름 안 빈칸은 \u00a0
    { k: 'key', name: '던전 입장권', desc: '황금\u00a0던전, 강화석\u00a0광산, 마법\u00a0서고', icon: 'ic_ticket_gold', cost: { gem: 300 }, give: { keys: 1 }, limit: 2, unlock: 15 },
  ];
  // 여신님 출석부: 하루 한 번, 7일 주기
  D.ATTEND = [{ gem: 200 }, { stone: 30 }, { gem: 300 }, { stone: 60 }, { gem: 500 }, { stone: 100 }, { gem: 1500 }];
  // 재소환(환생): 스테이지와 골드,능력치 강화를 처음으로 되돌리고 '여신의 증표'를 받는다
  D.REBIRTH = { unlock: 70, atk: 0.25, hp: 0.25, gold: 0.15 };
  /** 이번 원정에서 도달한 최고 스테이지 → 받는 증표 수 */
  D.rebirthGain = (best) => (best <= 60 ? 0 : Math.floor(Math.pow(best - 50, 1.3) / 4));
  /** 증표를 처음 받는 스테이지 (재소환 탭 안내) */
  D.rebirthFirst = () => { let b = 1; while (b < 9999 && D.rebirthGain(b) <= 0) b++; return b; };
  /** 증표를 지금의 ratio배만큼(적어도 5개) 더 받으려면 가야 하는 스테이지. 받는 수는 내림이라 필요한 수를 올림해서 잰다
   *  (재소환 안내의 '여기까지 가면'이 G.rebirthHint가 '괜찮아요'로 바뀌는 스테이지와 같게. 예전에는 5-1 아래로 내려가지 않아 4-1에서 이미 바뀌었다) */
  D.rebirthTarget = (pts, ratio) => 50 + Math.ceil(Math.pow(Math.ceil(Math.max(5, pts * ratio)) * 4, 1 / 1.3));
  D.REBIRTH_HINT = { good: 0.5, ok: 0.2, stuck: 600 };     // 추천, 괜찮음 기준(가진 증표 대비), 막힘 판단(초)
  // 증표가 많이 쌓인 뒤로는 한 번에 크게 받으려고 버티는 것보다 자주 돌아가는 편이 훨씬 빠르다 (시뮬레이션으로 확인)
  // 가진 증표가 pts 이상이면 그 줄의 기준을 쓴다 (증표가 적은 줄부터). 한 줄뿐이면 증표가 수천 개 넘은 뒤로 '기다려요'에서 며칠씩 멈춘다
  D.REBIRTH_HINT_LATE = [
    { pts: 400, good: 0.2, ok: 0.05 },
    { pts: 6000, good: 0.1, ok: 0.03 },
    { pts: 12000, good: 0.06, ok: 0.02 },
  ];
  D.CHAPTER_GEM = 200;
  // 두 번째 바퀴부터: 챕터를 처음 정복할 때 더 받는 보상
  D.LOOP_BONUS = { gem: 300, scroll: 3 };
  // 도감 특별편: 던전에서 만나는 상대 (k = 던전 종류)
  D.DEX_SPECIAL = [
    { k: 'gold', spr: 'mimic_f0', name: '황금 미믹' }, { k: 'stone', spr: 'ogre_gold_idle_f0', name: '광산 골렘' }, { k: 'tome', spr: 'big_zombie_dark_idle_f0', name: '서고의 사서' },
    { k: 'tower', spr: 'big_demon_idle_f0', name: '탑 수호자' }, { k: 'trial', spr: 'big_zombie_idle_f0', name: '승급 시험관' }, { k: 'raid', spr: 'big_demon_frost_idle_f0', name: '토벌 거대 보스' }, { k: 'rush', spr: 'ogre_red_idle_f0', name: '러시 보스' },
  ];
  D.OFFLINE_MAX = 12 * 3600;
  D.OFFLINE_KILLS_PER_MIN = 18;
  D.BUFF_DUR = 15 * 60;    // 버프 지속(초)

  // ------------------------------------------------------------ 던전
  D.DUNGEONS = {
    gold: {
      name: '황금 던전', icon: 'ic_dg_gold', unlock: 15, keys: 2, time: 30, theme: 7,
      desc: '제한 시간 안에 황금 미믹을 모두 처치하세요.', rewardIcon: 'ic_gold',
      stageOf: (lv) => lv * 6 + 4,
    },
    stone: {
      name: '강화석 광산', icon: 'ic_dg_stone', unlock: 25, keys: 2, time: 30, theme: 2,
      desc: '광산을 지키는 골렘을 쓰러뜨리고 강화석을 얻으세요.', rewardIcon: 'ic_stone',
      stageOf: (lv) => lv * 6 + 8,
    },
    tower: {
      name: '시련의 탑', icon: 'ic_dg_tower', unlock: 30, keys: 0, time: 30, theme: 6,
      desc: '층마다 기다리는 수호자를 쓰러뜨리세요. 첫 클리어 보상으로 다이아를 얻어요.', rewardIcon: 'ic_gem',
      stageOf: (lv) => lv * 5 + 15,
    },
    tome: {
      name: '마법 서고', icon: 'ic_book', unlock: 60, keys: 2, time: 30, theme: 6,
      desc: '서고를 지키는 사서를 쓰러뜨리고 스킬 두루마리를 얻으세요. 두루마리는 원하는 스킬의 레벨업 재료가 돼요.', rewardIcon: 'ic_sscroll',
      stageOf: (lv) => lv * 6 + 30,
    },
  };
  D.SCROLL_COST = [1, 1, 2, 3, 5, 8];           // 스킬 등급별: 레벨업 재료 1개를 대신하는 데 드는 두루마리
  // 주간 거대 보스 토벌: 45초 동안 준 피해가 점수. 점수는 '지금 최고 스테이지 몬스터 체력' 몇 마리분인지로 잰다
  D.DUNGEONS.raid = { name: '거대 보스 토벌', icon: 'big_demon_frost_idle_f0', unlock: 60, keys: 3, time: 45, theme: 6, desc: '', rewardIcon: 'ic_gem', stageOf: () => G.S.maxStage };
  D.RAID_TIERS = [60, 150, 300, 600, 1000, 1600, 2500];
  D.RAID_REWARD = [{ gem: 200, relic: 1 }, { gem: 300, relic: 2 }, { gem: 400, relic: 2 }, { gem: 500, relic: 3 }, { gem: 700, relic: 3 }, { gem: 900, relic: 4 }, { gem: 1200, relic: 5 }];
  D.RAID_BOSSES = ['big_demon_frost', 'big_demon_void', 'ogre_gold', 'big_zombie_dark'];
  // 주간 보스 러시: 한 번의 제한 시간 안에 점점 강해지는 보스를 몇 마리나 잡는지. 이번 주 최고 기록 단계마다 보상
  D.DUNGEONS.rush = { name: '보스 러시', icon: 'ogre_red_idle_f0', unlock: 70, keys: 2, time: 60, theme: 6, desc: '', rewardIcon: 'ic_gem', stageOf: () => G.S.maxStage };
  D.RUSH = { back: 24, step: 3, hp: 14, atk: 2, bonus: 5 };   // 최고 스테이지보다 back만큼 약한 보스부터, 한 마리마다 step 스테이지씩 강해지고 처치하면 bonus초 추가
  D.RUSH_TIERS = [2, 4, 6, 8, 10, 12, 14];
  D.RUSH_REWARD = [{ gem: 150, stone: 30 }, { gem: 200, stone: 40 }, { gem: 300, stone: 60 }, { gem: 400, stone: 80 }, { gem: 500, stone: 100 }, { gem: 700, stone: 140 }, { gem: 1000, stone: 200 }];
  // 승급 시련: 던전 목록에는 없고 성장 탭의 '승급'에서 들어간다
  D.DUNGEONS.trial = { name: '승급 시련', icon: 'ic_nav_hero', unlock: 0, keys: 0, time: 40, theme: 6, desc: '', rewardIcon: 'ic_gem', stageOf: (r) => D.RANKS[r].stage };
  // 승급: 레벨을 채우고 시련을 이기면 칭호가 오르고 공격력과 체력이 RANK_MUL 배
  D.RANKS = [
    { name: '견습 기사' },
    { name: '기사', lv: 20, stage: 15, boss: 'big_zombie', aura: '230,240,255' },
    { name: '정예 기사', lv: 45, stage: 40, boss: 'ogre', aura: '120,255,150' },
    { name: '성기사', lv: 80, stage: 85, boss: 'big_demon', aura: '110,190,255' },
    { name: '용사', lv: 120, stage: 110, boss: 'ogre_frost', aura: '200,130,255' },
    { name: '영웅', lv: 170, stage: 140, boss: 'big_demon_void', aura: '255,170,70' },
    { name: '전설의 용사', lv: 180, stage: 175, boss: 'big_demon_frost', aura: '255,90,90' },
    { name: '여신의 기사', lv: 200, stage: 215, boss: 'big_demon_holy', aura: '255,240,170' },
  ];
  // 칭호마다 달라지는 모습. s = 그림, o = 발밑 가운데 기준 [x, y] (도트 단위), front = 몸 앞에, pair = 좌우 한 쌍, anim = 프레임 수, hov = 둥실거림, sway = 달릴 때 펄럭임
  D.RANK_LOOK = [
    [],
    [{ s: 'rk_scarf', o: [-8, -8], sway: true }],
    [{ s: 'rk_cape_s', o: [-9, -2], sway: true }],
    [{ s: 'rk_cape_l', o: [-9, 0], sway: true }],
    [{ s: 'rk_cape_k', o: [-9, 0], sway: true }, { s: 'rk_crown', o: [1, -15], front: true }],
    [{ s: 'rk_flame', o: [-10, 0], anim: 2 }, { s: 'rk_crown_b', o: [1, -15], front: true }],
    [{ s: 'rk_dwing', o: [-11, -6], pair: true, hov: true }, { s: 'rk_horns', o: [1, -15], front: true }],
    [{ s: 'rk_awing', o: [-11, -6], pair: true, hov: true }, { s: 'rk_halo', o: [1, -22], front: true, hov: true }],
  ];
  // 모습 모음 보상: 모은 수가 n개가 될 때마다 다이아를 받고 공격력과 체력이 per만큼 오른다
  D.LOOK_REWARD = [{ n: 10, gem: 200 }, { n: 20, gem: 300 }, { n: 30, gem: 500 }, { n: 40, gem: 800 }, { n: 47, gem: 1500 }];
  D.LOOK_PER = 0.02;
  D.RANK_ARMOR = ['기본 갑옷', '가죽 갑옷', '강철 갑옷', '십자 투구', '금테 갑옷', '불꽃 갑옷', '용 갑옷', '여신의 갑옷'];
  D.RANK_LOOK_TEXT = ['기본 갑옷', '가죽 갑옷과 목도리', '강철 갑옷과 초록 망토', '십자 투구와 긴 망토', '금테 갑옷과 왕관', '불꽃 갑옷과 큰 왕관', '용 갑옷과 용의 날개', '여신의 갑옷과 천사 날개'];
  D.RANK_MUL = 1.3;                              // (고정 배율은 그대로 — 체감이 줄지 않게)
  D.RANK_GEM = 300;
  D.DUNGEON_ORDER = ['gold', 'stone', 'tome', 'tower'];
  D.dungeonReward = function (type, lv) {
    if (type === 'trial') return { gem: D.RANK_GEM };
    if (type === 'raid' || type === 'rush') return {};
    const ev = G.event();
    // 황금 던전: 단계 식과 지금 스테이지 방치 골드 (10 + 단계)분어치 중 큰 쪽 (스테이지가 올라가도 쓸모 있고 단계를 올릴수록 늘어난다)
    if (type === 'gold') return { gold: Math.max(D.monGold(lv * 6 + 12) * 350, D.monGold(G.S.stage) * (10 + lv) * D.OFFLINE_KILLS_PER_MIN) * (ev.goldDg || 1) };
    if (type === 'stone') return { stone: (30 + lv * 15) * (ev.stone || 1) };
    if (type === 'tome') return { scroll: 2 + Math.floor(lv / 3) };
    return { gem: lv % 5 === 0 ? 400 : 150, stone: 10 + lv * 2 };
  };
  D.TOWER_BOSSES = ['big_zombie', 'ogre', 'big_demon', 'ogre_frost', 'big_zombie_dark', 'ogre_red', 'big_demon_void', 'ogre_gold', 'big_demon_frost'];

  // ------------------------------------------------------------ 퀘스트
  const stageQ = (n, r, boss) => ({ t: 'stage', n, r, text: boss ? '챕터 ' + D.chapterOf(n).no + ' 보스 처치 (' + D.stageLabel(n) + ')' : '스테이지 ' + D.stageLabel(n) + ' 클리어' });
  D.GUIDE = [
    { t: 'up', k: 'atk', n: 5, r: 100, text: '공격력 Lv.5 달성', go: 'grow', sub: 'up' },
    stageQ(3, 100),
    { t: 'up', k: 'hp', n: 5, r: 100, text: '체력 Lv.5 달성', go: 'grow', sub: 'up' },
    { t: 'summon', k: 'gear', n: 11, r: 300, text: '장비 소환 11회', go: 'summon', sub: 'sum' },
    { t: 'cnt', k: 'equip', n: 1, r: 100, text: '새 장비 장착하기', go: 'gear' },
    stageQ(5, 150),
    { t: 'summon', k: 'skill', n: 11, r: 300, text: '스킬 소환 11회', go: 'summon', sub: 'sum' },
    { t: 'cnt', k: 'skillEquip', n: 1, r: 100, text: '스킬 장착하기', go: 'skill' },
    { t: 'up', k: 'critC', n: 5, r: 100, text: '치명타 확률 Lv.5 달성', go: 'grow', sub: 'up' },
    stageQ(10, 200),
    { t: 'summon', k: 'ally', n: 11, r: 300, text: '동료 소환 11회', go: 'summon', sub: 'sum' },
    { t: 'cnt', k: 'allyDeploy', n: 1, r: 100, text: '동료 출전시키기', go: 'ally', sub: 'ally' },
    { t: 'cnt', k: 'trait', n: 5, r: 100, text: '특성 포인트 5 사용', go: 'grow', sub: 'trait' },
    { t: 'cnt', k: 'merge', n: 1, r: 150, text: '장비 합성 1회', go: 'gear' },
    stageQ(15, 200),
    { t: 'cnt', k: 'dg_gold', n: 1, r: 200, text: '황금 던전 클리어', go: 'dungeon' },
    { t: 'cnt', k: 'enhance', n: 3, r: 150, text: '장비 강화 3회', go: 'gear' },
    stageQ(20, 300, true),
    { t: 'up', k: 'atk', n: 60, r: 150, text: '공격력 Lv.60 달성', go: 'grow', sub: 'up' },
    stageQ(25, 200),
    { t: 'cnt', k: 'dg_stone', n: 1, r: 200, text: '강화석 광산 클리어', go: 'dungeon' },
    { t: 'cnt', k: 'kills', n: 1000, r: 200, text: '몬스터 1,000마리 처치' },
    stageQ(30, 250),
    { t: 'cnt', k: 'tower', n: 1, r: 250, text: '시련의 탑 1층 클리어', go: 'dungeon' },
    { t: 'up', k: 'critD', n: 30, r: 150, text: '치명타 피해 Lv.30 달성', go: 'grow', sub: 'up' },
    { t: 'summonAll', n: 100, r: 300, text: '누적 소환 100회', go: 'summon', sub: 'sum' },
    stageQ(40, 400, true),
    // 새 기능을 한 번씩 써 보게 하는 의뢰
    { t: 'cnt', k: 'synView', n: 1, r: 100, text: '시너지', go: 'ally', sub: 'ally' },
    { t: 'set', g: 1, n: 1, r: 200, text: '세트 효과: 세 부위 모두 고급 이상\u00a0장착', go: 'gear' },
    { t: 'cnt', k: 'weeklyClaim', n: 1, r: 200, text: '주간 미션 보상 1개 받기', act: 'weekly' },
    stageQ(50, 300),
    { t: 'cnt', k: 'hqUp', n: 3, r: 200, text: '원정대 본부 증축 3회', go: 'grow', sub: 'hq' },
    stageQ(60, 300),
    { t: 'cnt', k: 'dg_tome', n: 1, r: 200, text: '마법 서고 클리어', go: 'dungeon' },
    { t: 'cnt', k: 'scrollUse', n: 1, r: 150, text: '두루마리로 스킬 재료 채우기', go: 'skill' },
    stageQ(70, 300),
    { t: 'cnt', k: 'rushKill', n: 1, r: 300, text: '보스 러시에서 보스 1마리 처치', go: 'dungeon' },
    // 모습이 바뀌는 재미를 알려 주는 의뢰
    { t: 'allyStar', n: 1, r: 200, text: '동료 ★1 각성시키기', go: 'ally', sub: 'ally' },
    { t: 'petLv', n: 10, r: 200, text: '펫 Lv.10 달성', go: 'ally', sub: 'pet' },
    { t: 'cnt', k: 'looksView', n: 1, r: 100, text: '외형', act: 'looks' },
    { t: 'look', n: 10, r: 300, text: '외형 10개 모으기', act: 'looks' },
  ];
  /** 가이드 퀘스트가 끝난 뒤 반복 생성되는 목표 */
  D.guideAt = function (idx) {
    if (idx < D.GUIDE.length) return D.GUIDE[idx];
    const k = idx - D.GUIDE.length, round = Math.floor(k / 4) + 1;
    switch (k % 4) {
      case 0: { const n = 40 + round * 5; return { t: 'stage', n, r: 200, text: '스테이지 ' + D.stageLabel(n) + ' 클리어' }; }
      case 1: { const n = 60 + round * 30; return { t: 'up', k: 'atk', n, r: 150, text: '공격력 Lv.' + n + ' 달성', go: 'grow', sub: 'up' }; }
      case 2: { const n = 1000 + round * 2000; return { t: 'cnt', k: 'kills', n, r: 150, text: '몬스터 ' + G.U.comma(n) + '마리 처치' }; }
      default: { const n = 100 + round * 50; return { t: 'summonAll', n, r: 200, text: '누적 소환 ' + n + '회', go: 'summon', sub: 'sum' }; }
    }
  };

  D.DAILY = [
    { k: 'kills', n: 300, r: 100, text: '몬스터 300마리 처치' },
    { k: 'boss', n: 5, r: 100, text: '보스 5회 처치' },
    { k: 'upgrade', n: 10, r: 100, text: '능력치 강화 10회' },
    { k: 'summon', n: 11, r: 100, text: '소환 11회' },
    { k: 'skill', n: 30, r: 100, text: '스킬 30회 사용' },
    { k: 'dungeon', n: 2, r: 100, text: '던전 2회 입장' },
    { k: 'bless', n: 50, r: 100, text: '화면 터치 50회' },
  ];
  D.DAILY_BONUS = 300;
  // 주간 미션: 월요일에 초기화. get이 있으면 그 값으로, 없으면 이번 주 누적 횟수로 잰다
  D.WEEKLY = [
    { k: 'kills', n: 5000, r: { gem: 200 }, text: '몬스터 5,000마리 처치' },
    { k: 'boss', n: 80, r: { gem: 200 }, text: '보스 80회 처치' },
    { k: 'upgrade', n: 100, r: { gem: 150 }, text: '능력치 강화 100회' },
    { k: 'summon', n: 110, r: { gem: 200 }, text: '소환 110회' },
    { k: 'dungeon', n: 20, r: { gem: 200, scroll: 3 }, text: '던전 20회 입장' },
    { k: 'dailyBonus', n: 5, r: { gem: 300 }, text: '일일 미션 모두 완료 5일' },
    { k: 'rush', n: 8, r: { gem: 200, scroll: 3 }, text: '보스 러시 8마리 기록', get: (S) => { G.rushWeek(); return S.rush.best; } },
    { k: 'raid', n: 3, r: { gem: 200, scroll: 3 }, text: '거대 보스 토벌 3단계', get: (S) => { G.raidWeek(); return S.raid.got; } },
  ];
  D.WEEKLY_BONUS = { gem: 500, relic: 5 };
  // 기능 안내: 언제 무엇이 어디에 열리는지 (설정 › 기능 안내, 새로 열리면 신규 표시). 설명의 \u00a0은 줄이 안 바뀌는 빈칸
  D.FEATURES = [
    { k: 'weekly', unlock: 0, name: '주간 미션', where: '미션 › 주간', desc: '한 주짜리 큰 목표. 다이아, 두루마리, 유물 조각' },
    { k: 'set', unlock: 0, name: '장비 세트 효과', where: '장비', tab: 'gear', desc: '세 부위 등급을 맞추면 공격력과 체력 증가' },
    { k: 'nick', unlock: 0, name: '별명', where: '프로필', desc: '업적 3단계에서 획득. 하나를 달면 보너스' },
    { k: 'autoGear', unlock: 10, name: '자동 합성과 장착', where: '장비', tab: 'gear', desc: '장비를 알아서 합성하고 더\u00a0좋은\u00a0것을 장착' },
    { k: 'gold', unlock: 15, name: '황금 던전', where: '던전', tab: 'dungeon', desc: '황금 미믹을 잡고 골드 획득' },
    { k: 'speed15', unlock: 20, name: '1.5배속', where: '전투 화면 오른쪽 아래', desc: '배속 버튼으로 전투를 빠르게' },
    { k: 'autoSkill', unlock: 25, name: '자동 스킬', where: '전투 화면 오른쪽 아래', desc: '스킬을 알아서 사용' },
    { k: 'stone', unlock: 25, name: '강화석 광산', where: '던전', tab: 'dungeon', desc: '장비 강화에 쓰는 강화석 획득' },
    { k: 'tower', unlock: 30, name: '시련의 탑', where: '던전', tab: 'dungeon', desc: '층마다 다이아, 강화석, 유물 조각' },
    { k: 'syn', unlock: 40, name: '시너지', where: '동료', tab: 'ally', desc: '짝이 맞는 동료를 함께 출전시키면 발동' },
    { k: 'autoUp', unlock: 40, name: '자동 강화', where: '성장 › 능력치', tab: 'grow', sub: 'up', desc: '골드가 모이면 능력치를 알아서 강화' },
    { k: 'rune', unlock: 50, name: '장비 각인', where: '장비', tab: 'gear', desc: '강화석으로 장비 칸마다 추가 효과' },
    { k: 'hq', unlock: 50, name: '원정대 본부', where: '성장 › 본부', tab: 'grow', sub: 'hq', desc: '골드로 시설을 키워 영구 보너스. 재소환해도 유지' },
    { k: 'raid', unlock: 60, name: '거대 보스 토벌', where: '던전', tab: 'dungeon', desc: '주간 누적 점수로 다이아, 유물 조각' },
    { k: 'tome', unlock: 60, name: '마법 서고', where: '던전', tab: 'dungeon', desc: '원하는 스킬을 올리는 두루마리 획득' },
    { k: 'rush', unlock: 70,  name: '보스 러시', where: '던전', tab: 'dungeon', desc: '보스를 연달아 처치하는 주간 도전' },
    { k: 'speed2', unlock: 70, name: '2배속', where: '전투 화면 오른쪽 아래', desc: '배속 버튼으로 전투를 두 배 빠르게' },
    { k: 'rb', unlock: 80, name: '재소환', where: '성장 › 재소환', tab: 'grow', sub: 'rb', desc: '처음부터 다시 걷고 여신의\u00a0증표를 받기' },
    { k: 'autoRb', unlock: 120, name: '자동 재소환', where: '성장 › 재소환', tab: 'grow', sub: 'rb', desc: '추천 시점이 되면 알아서 재소환' },
  ];

  D.NAV = [
    { key: 'grow', name: '성장', icon: 'ic_nav_hero', unlock: 0 },
    { key: 'gear', name: '장비', icon: 'ic_nav_shield', unlock: 0 },
    { key: 'skill', name: '스킬', icon: 'ic_book', unlock: 5 },
    { key: 'ally', name: '동료', icon: 'elf_f_idle_f0', unlock: 10 },
    { key: 'dungeon', name: '던전', icon: 'ic_dg_tower', unlock: 15 },
    { key: 'summon', name: '소환', icon: 'ic_orb', unlock: 0 },
  ];
})(globalThis.G = globalThis.G || {});
