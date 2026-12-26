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
  barracks: { name: '병영',   icon: '⚔️', desc: '단계마다 병사 한도 +15, 2단계에 궁병, 3단계에 기병 모집', base: { wood: 60, stone: 50, food: 30 } },
  wall:     { name: '성벽',   icon: '🏰', desc: '단계마다 방어력 +12%', base: { wood: 30, stone: 60, food: 0 } },
};
const BUILD_ORDER = ['lumber', 'quarry', 'farm', 'barracks', 'wall'];
const MAX_LEVEL = 10;

// 상성: 창병 > 기병 > 궁병 > 창병
const UNITS = {
  spear:  { name: '창병', icon: '🛡️', atk: 10, def: 15, speed: 1.0, carry: 10, cost: { wood: 25, stone: 5,  food: 15 }, req: 1, beats: 'cav',    desc: '기병에게 강함' },
  archer: { name: '궁병', icon: '🏹', atk: 13, def: 11, speed: 1.0, carry: 8,  cost: { wood: 30, stone: 10, food: 15 }, req: 2, beats: 'spear',  desc: '창병에게 강함' },
  cav:    { name: '기병', icon: '🐎', atk: 16, def: 9,  speed: 1.7, carry: 20, cost: { wood: 15, stone: 15, food: 35 }, req: 3, beats: 'archer', desc: '궁병에게 강하고 빠름' },
};
const UNIT_KEYS = ['spear', 'archer', 'cav'];

// 영주의 성정: AI의 행동과 관계를 결정합니다
// aggr 공격성, diplo 외교성, eco 경제, expand 확장욕, betray 배신 성향, loyal 충성, raid 약탈욕
const TRAITS = {
  brave:     { name: '용맹', adj: '용맹한',       opp: 'craven',   aggr: 1, desc: '먼저 공격하는 편' },
  craven:    { name: '소심', adj: '소심한',       opp: 'brave',    aggr: -1, diplo: 1, desc: '싸움을 피하고 동맹을 찾음' },
  warlike:   { name: '난폭', adj: '난폭한',       opp: 'peaceful', aggr: 2, diplo: -1, desc: '전쟁을 자주 벌임' },
  peaceful:  { name: '온화', adj: '온화한',       opp: 'warlike',  aggr: -2, diplo: 1, desc: '전쟁을 싫어함' },
  ambitious: { name: '야심', adj: '야심 찬',      expand: 2, betray: 1, desc: '영지를 계속 넓히려 함' },
  loyal:     { name: '의리', adj: '의리 있는',    opp: 'cunning',  loyal: 2, betray: -2, desc: '동맹을 배신하지 않음' },
  cunning:   { name: '교활', adj: '교활한',       opp: 'loyal',    loyal: -1, betray: 2, desc: '동맹을 배신할 수 있음' },
  greedy:    { name: '탐욕', adj: '탐욕스러운',   opp: 'generous', raid: 2, eco: 1, desc: '약탈을 자주 함, 자원 생산량 +8%' },
  generous:  { name: '관대', adj: '관대한',       opp: 'greedy',   diplo: 1, raid: -1, desc: '선물을 자주 보냄' },
  kind:      { name: '친절', adj: '친절한',       opp: 'paranoid', diplo: 2, desc: '누구와도 잘 지냄' },
  paranoid:  { name: '의심', adj: '의심 많은',    opp: 'kind',     diplo: -2, desc: '다른 가문을 잘 믿지 않음' },
  diligent:  { name: '성실', adj: '성실한',       opp: 'lazy',     eco: 2, desc: '자원 생산량 +16%' },
  lazy:      { name: '나태', adj: '게으른',       opp: 'diligent', eco: -1, desc: '자원 생산량 -8%' },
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

const VILLAGE_PREFIX = ['회색바위', '까마귀', '서리', '붉은강', '검은숲', '늑대', '사자', '은빛호수', '바람', '잿빛',
  '가시나무', '곰바위', '눈꽃', '겨울', '노을', '갈대', '버드나무', '돌다리', '안개', '참나무', '독수리', '사슴', '흰바위', '별빛'];
const VILLAGE_SUFFIX = ['성', '요새', '언덕', '마을', '계곡', '들판', '고개'];

const ALLIANCE_ADJ = ['강철', '은빛', '북부', '서리', '붉은', '검은', '황금', '푸른', '새벽', '불꽃', '별빛', '폭풍'];
const ALLIANCE_NOUN = ['동맹', '연합', '연맹'];
const ALLIANCE_EMBLEMS = ['⚜', '✠', '☩', '✦', '❖', '♛', '☾', '⚔'];

const DEATH_OLD = ['노환으로', '오랜 병 끝에', '잠자던 중에'];
const DEATH_YOUNG = ['사냥 중 말에서 떨어져', '전염병에 걸려', '연회에서 독이 든 술을 마시고',
  '국경을 순찰하다 습격을 받아', '심한 열병을 앓다가'];
const FEUDS = ['국경의 사냥터를 두고 다투면서', '연회에서 말싸움이 벌어져', '약속한 혼인이 깨지면서',
  '강을 건너는 통행세 문제로', '도망친 농부들을 돌려보내지 않아', '사절이 붙잡힌 일로'];
