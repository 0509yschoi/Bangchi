'use strict';
// =====================================================
//  변방의 영지 - 게임 데이터 (밸런스는 여기서 조절)
//  모든 속도는 "깨어 있는 시간 1분당" 기준입니다.
// =====================================================

const SAVE_KEY = 'frontier-estate-save-v1';
const SAVE_VERSION = 1;
const DEFAULT_WAKE = 10, DEFAULT_SLEEP = 22;

const GOODS = ['food', 'wood', 'stone', 'iron'];
const RES_INFO = {
  food:  { name: '식량', icon: '🌾' },
  wood:  { name: '목재', icon: '🪵' },
  stone: { name: '석재', icon: '🪨' },
  iron:  { name: '철',   icon: '⛓️' },
  gold:  { name: '금화', icon: '🪙' },
};
const RES_KEYS = ['food', 'wood', 'stone', 'iron', 'gold'];

// job이 있는 건물은 일꾼을 배치해 생산합니다. 일자리 = 2 + 레벨
const BUILDINGS = {
  farm:    { name: '농지',   icon: '🌾', job: '농부',   good: 'food',  rate: 2.0, base: { wood: 20, stone: 6 },  time: 40,  rank: 0, desc: '농부가 식량을 기릅니다' },
  lumber:  { name: '벌목장', icon: '🪓', job: '나무꾼', good: 'wood',  rate: 1.6, base: { wood: 14, stone: 10 }, time: 40,  rank: 0, desc: '나무꾼이 목재를 벱니다' },
  quarry:  { name: '채석장', icon: '⛏️', job: '석공',   good: 'stone', rate: 1.1, base: { wood: 28, stone: 6 },  time: 50,  rank: 0, desc: '석공이 석재를 캡니다' },
  house:   { name: '민가',   icon: '🏠', base: { wood: 30, stone: 14 }, time: 45,  rank: 0, desc: '단계마다 영지민 상한 +4' },
  storage: { name: '창고',   icon: '📦', base: { wood: 40, stone: 30 }, time: 60,  rank: 0, desc: '단계마다 저장 한도 +50%' },
  market:  { name: '시장',   icon: '⚖️', base: { wood: 60, stone: 40 }, time: 90,  rank: 1, desc: '상단 파견, 단계마다 세금 +15%' },
  mine:    { name: '광산',   icon: '⚒️', job: '광부',   good: 'iron',  rate: 0.6, base: { wood: 80, stone: 60 }, time: 120, rank: 1, desc: '광부가 철을 캡니다' },
  smithy:  { name: '대장간', icon: '🔨', base: { wood: 70, stone: 40, iron: 30 }, time: 150, rank: 2, desc: '단계마다 모든 생산 +6%' },
  chapel:  { name: '예배당', icon: '⛪', base: { stone: 160, iron: 20, gold: 120 }, time: 200, rank: 3, desc: '영지민이 빨리 늘고 세금 +10%' },
};
const BUILD_ORDER = ['farm', 'lumber', 'quarry', 'mine', 'house', 'storage', 'market', 'smithy', 'chapel'];

const FOOD_PER_PERSON = 0.5;   // 영지민 1명이 1분에 먹는 식량
const TAX_PER_PERSON = 0.05;   // 영지민 1명이 1분에 내는 금화
const COST_GROWTH = 1.55;      // 단계가 오를 때마다 건설 비용 배수
const TIME_GROWTH = 1.38;      // 단계가 오를 때마다 공사 시간 배수
const MAX_BUILD_SECONDS = 7200; // 공사는 아무리 길어도 2시간
const GROW_SECONDS = 300;      // 영지민이 1명 느는 데 걸리는 시간
const STARVE_SECONDS = 180;    // 식량이 없을 때 1명이 떠나는 시간

// 작위: 금화와 건물 총 단계로 올립니다
const RANKS = [
  { name: '기사령', title: '기사',   gold: 0,     levels: 0,   maxLvl: 5 },
  { name: '남작령', title: '남작',   gold: 200,    levels: 13,  maxLvl: 8 },
  { name: '자작령', title: '자작',   gold: 2500,   levels: 34,  maxLvl: 11 },
  { name: '백작령', title: '백작',   gold: 12000,  levels: 58,  maxLvl: 14 },
  { name: '후작령', title: '후작',   gold: 50000,  levels: 88,  maxLvl: 17 },
  { name: '공작령', title: '공작',   gold: 180000, levels: 125, maxLvl: 20 },
];

// 상단이 오가는 이웃 도시. dist = 편도 이동 시간(분)
const TOWNS = [
  { id: 'river',  name: '강변 장터',   dist: 3,  rank: 1, risk: 0,    mult: { food: 1.2, wood: 0.9, stone: 1.0, iron: 1.0 } },
  { id: 'abbey',  name: '회색 수도원', dist: 6,  rank: 1, risk: 0.03, mult: { food: 1.0, wood: 1.2, stone: 1.3, iron: 0.9 } },
  { id: 'port',   name: '소금 항구',   dist: 10, rank: 2, risk: 0.07, mult: { food: 1.4, wood: 1.4, stone: 0.9, iron: 1.3 } },
  { id: 'crown',  name: '옛 왕도',     dist: 16, rank: 3, risk: 0.1,  mult: { food: 1.1, wood: 1.1, stone: 1.5, iron: 1.7 } },
];
const BASE_PRICE = { food: 0.5, wood: 0.6, stone: 0.9, iron: 2.6 };

const ESTATE_PREFIX = ['회색바위', '까마귀', '서리', '붉은여울', '검은숲', '늑대', '은빛호수', '잿빛', '가시덤불', '북녘', '버드나무', '참나무', '안개', '흰벼랑', '마른강'];
const LORD_NAMES = ['에드릭', '알다르', '브란', '세드릭', '로완', '오스윈', '레오릭', '가렛', '하랄드', '토린', '이벨린', '로제타', '아델라', '세레나', '마틸다', '엘레노어', '이졸데', '카트린'];
