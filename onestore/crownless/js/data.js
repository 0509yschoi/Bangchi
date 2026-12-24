'use strict';
// =====================================================
//  왕관 없는 땅 - 게임 기본 데이터
//  숫자를 바꾸면 게임 밸런스를 쉽게 조절할 수 있어요.
// =====================================================

const MAP_W = 1100, MAP_H = 760;
const YEAR_DAYS = 60, SEASON_DAYS = 15, MONTH_DAYS = 10;
const SEASONS = ['봄', '여름', '가을', '겨울'];
const NUM_TRIBES = 7;
const NUM_VILLAGES = 28;
const SAVE_VERSION = 2;
const SAVE_KEY = 'crownless-lands-save-v2';

const RES = ['wood', 'stone', 'food'];
const RES_INFO = {
  wood: { name: '목재', icon: '🪵' },
  stone: { name: '석재', icon: '🪨' },
  food: { name: '식량', icon: '🌾' },
};

const BUILDINGS = {
  lumber:   { name: '벌목장', icon: '🪓', desc: '목재 생산', res: 'wood',  base: { wood: 25, stone: 20, food: 10 } },
  quarry:   { name: '채석장', icon: '⛏️', desc: '석재 생산', res: 'stone', base: { wood: 35, stone: 10, food: 10 } },
  farm:     { name: '농지',   icon: '🌾', desc: '식량 생산', res: 'food',  base: { wood: 30, stone: 20, food: 0 } },
  barracks: { name: '병영',   icon: '⚔️', desc: '새 병종 해금, 주둔 한도 +15', base: { wood: 60, stone: 50, food: 30 } },
  wall:     { name: '성벽',   icon: '🏰', desc: '단계마다 방어력 +12%', base: { wood: 30, stone: 60, food: 0 } },
};
const BUILD_ORDER = ['lumber', 'quarry', 'farm', 'barracks', 'wall'];
const MAX_LEVEL = 10;

// 상성: 창병 > 기병 > 궁병 > 창병
const UNITS = {
  spear:  { name: '창병', icon: '🛡️', atk: 10, def: 15, speed: 1.0, carry: 10, cost: { wood: 25, stone: 5,  food: 15 }, req: 1, beats: 'cav',    desc: '기병에 강함' },
  archer: { name: '궁병', icon: '🏹', atk: 13, def: 11, speed: 1.0, carry: 8,  cost: { wood: 30, stone: 10, food: 15 }, req: 2, beats: 'spear',  desc: '창병에 강함' },
  cav:    { name: '기병', icon: '🐎', atk: 16, def: 9,  speed: 1.7, carry: 20, cost: { wood: 15, stone: 15, food: 35 }, req: 3, beats: 'archer', desc: '궁병에 강하고 빠름' },
};
const UNIT_KEYS = ['spear', 'archer', 'cav'];

// 영주의 성정: AI의 행동과 관계를 결정합니다
// aggr 공격성, diplo 외교성, eco 경제, expand 확장욕, betray 배신 성향, loyal 충성, raid 약탈욕
const TRAITS = {
  brave:     { name: '용맹', adj: '용맹한',       opp: 'craven',   aggr: 1, desc: '싸움을 두려워하지 않는다' },
  craven:    { name: '소심', adj: '소심한',       opp: 'brave',    aggr: -1, diplo: 1, desc: '싸움보다 동맹에 기댄다' },
  warlike:   { name: '호전', adj: '호전적인',     opp: 'peaceful', aggr: 2, diplo: -1, desc: '전쟁을 즐긴다' },
  peaceful:  { name: '온건', adj: '온건한',       opp: 'warlike',  aggr: -2, diplo: 1, desc: '전쟁을 꺼린다' },
  ambitious: { name: '야심', adj: '야심 찬',      expand: 2, betray: 1, desc: '더 넓은 영토를 탐낸다' },
  loyal:     { name: '충직', adj: '충직한',       opp: 'cunning',  loyal: 2, betray: -2, desc: '맹약을 끝까지 지킨다' },
  cunning:   { name: '교활', adj: '교활한',       opp: 'loyal',    loyal: -1, betray: 2, desc: '배신을 서슴지 않는다' },
  greedy:    { name: '탐욕', adj: '탐욕스러운',   opp: 'generous', raid: 2, eco: 1, desc: '약탈을 즐기고 생산 +8%' },
  generous:  { name: '관대', adj: '관대한',       opp: 'greedy',   diplo: 1, raid: -1, desc: '예물을 아끼지 않는다' },
  kind:      { name: '자애', adj: '자애로운',     opp: 'paranoid', diplo: 2, desc: '누구와도 잘 지낸다' },
  paranoid:  { name: '의심', adj: '의심 많은',    opp: 'kind',     diplo: -2, desc: '남을 쉽게 믿지 않는다' },
  diligent:  { name: '근면', adj: '근면한',       opp: 'lazy',     eco: 2, desc: '자원 생산 +16%' },
  lazy:      { name: '나태', adj: '나태한',       opp: 'diligent', eco: -1, desc: '자원 생산 -8%' },
};
const TRAIT_KEYS = Object.keys(TRAITS);

// 가문: sigil은 방패에 새겨지는 문장 기호
const TRIBE_TEMPLATES = [
  { name: '발렌',   sigil: '⚜', color: '#9b2d24' },
  { name: '모르반', sigil: '☾', color: '#4b5a6e' },
  { name: '에버린', sigil: '✿', color: '#8a3a68' },
  { name: '칼도르', sigil: '♛', color: '#a8842c' },
  { name: '하르발', sigil: '✠', color: '#6e4b2a' },
  { name: '세일린', sigil: '✦', color: '#2f5b8c' },
  { name: '로스크', sigil: '⚔', color: '#566b2d' },
  { name: '아스테르', sigil: '❖', color: '#634a8e' },
  { name: '그레이번', sigil: '☩', color: '#2f6a5a' },
  { name: '드라켄', sigil: '♜', color: '#9a5522' },
];

const LEADER_NAMES = ['에드릭', '알다르', '브란', '세드릭', '로완', '오스윈', '레오릭', '가렛', '이소르', '마르텐',
  '엘리안', '하랄드', '울프릭', '토린', '베인', '카엘', '다리안', '로데릭', '아르센', '레너드', '고드윈', '발터',
  '헬가', '이벨린', '로제타', '아델라', '세레나', '마틸다', '엘레노어', '브리엔', '이졸데', '카트린', '아그네스', '오필리아'];

const VILLAGE_PREFIX = ['회색바위', '까마귀', '서리', '붉은여울', '검은숲', '늑대', '철문', '은빛호수', '바람', '잿빛',
  '가시덤불', '황야', '북녘', '겨울', '핏빛', '마른강', '버드나무', '돌다리', '안개', '참나무', '독수리', '사슴', '흰벼랑', '옛성터'];
const VILLAGE_SUFFIX = ['성', '요새', '언덕', '여울', '골', '보루', '고개'];

const ALLIANCE_ADJ = ['철의', '은빛', '북부의', '서리의', '붉은', '검은', '황금', '잿빛', '새벽의', '성스러운', '오래된', '피의'];
const ALLIANCE_NOUN = ['맹약', '동맹', '서약', '연합', '협약'];
const ALLIANCE_EMBLEMS = ['⚜', '✠', '☩', '✦', '❖', '♛', '☾', '⚔'];

const DEATH_OLD = ['노환으로 세상을 떠났다', '긴 병환 끝에 숨을 거두었다', '잠든 채 다시 깨어나지 못하였다'];
const DEATH_YOUNG = ['사냥 중 낙마하여 목숨을 잃었다', '역병에 쓰러졌다', '연회 뒤 원인 모를 병으로 숨졌다. 독살이라는 소문이 돌았다',
  '국경을 순찰하던 중 매복에 당해 전사하였다', '겨울 열병을 이기지 못하였다'];
const FEUDS = ['국경의 사냥터를 두고 다툰 끝에', '연회에서 벌어진 모욕 사건으로', '혼약이 파기된 일로',
  '강의 통행세 문제로', '도망친 농노들의 송환을 거부한 일로', '사절이 억류된 사건으로'];
