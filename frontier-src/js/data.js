'use strict';
// =====================================================
//  변방의 영지 - 게임 데이터 (밸런스는 여기서 조절)
//  모든 속도는 "깨어 있는 시간 1분당" 기준입니다.
// =====================================================

const SAVE_KEY = 'frontier-estate-save-v1';
const SAVE_VERSION = 1;
const DEFAULT_WAKE = 0, DEFAULT_SLEEP = 0;   // 같으면 늘 깨어 있습니다
const OFFLINE_MAX = 12 * 3600;               // 자리를 비운 동안 쌓이는 최대 시간(초)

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
  farm:    { name: '농지',   icon: '🌾', job: '농부',   good: 'food',  rate: 9, base: { wood: 20, stone: 6 },  time: 6,  rank: 0, desc: '농부가 식량을 기릅니다' },
  lumber:  { name: '벌목장', icon: '🪓', job: '나무꾼', good: 'wood',  rate: 8, base: { wood: 14, stone: 10 }, time: 6,  rank: 0, desc: '나무꾼이 목재를 벱니다' },
  quarry:  { name: '채석장', icon: '⛏️', job: '석공',   good: 'stone', rate: 6, base: { wood: 28, stone: 6 },  time: 8,  rank: 0, desc: '석공이 석재를 캡니다' },
  house:   { name: '민가',   icon: '🏠', base: { wood: 30, stone: 14 }, time: 8,  rank: 0, desc: '단계마다 영지민 상한 +4' },
  storage: { name: '창고',   icon: '📦', base: { wood: 40, stone: 30 }, time: 10,  rank: 0, desc: '단계마다 저장 한도 +50%' },
  market:  { name: '시장',   icon: '⚖️', base: { wood: 60, stone: 40 }, time: 15,  rank: 1, desc: '상단 파견, 단계마다 세금 +15%' },
  mine:    { name: '광산',   icon: '⚒️', job: '광부',   good: 'iron',  rate: 3, base: { wood: 80, stone: 60 }, time: 20, rank: 1, desc: '광부가 철을 캡니다' },
  smithy:  { name: '대장간', icon: '🔨', base: { wood: 70, stone: 40, iron: 30 }, time: 25, rank: 2, desc: '단계마다 모든 생산 +6%' },
  chapel:  { name: '예배당', icon: '⛪', base: { stone: 160, iron: 20, gold: 120 }, time: 30, rank: 3, desc: '영지민이 빨리 늘고 세금 +10%' },
};
const BUILD_ORDER = ['farm', 'lumber', 'quarry', 'mine', 'house', 'storage', 'market', 'smithy', 'chapel'];

const FOOD_PER_PERSON = 2.2;   // 영지민 1명이 1분에 먹는 식량
const TAX_PER_PERSON = 0.5;   // 영지민 1명이 1분에 내는 금화
const COST_GROWTH = 2.4;      // 단계가 오를 때마다 건설 비용 배수
const TIME_GROWTH = 1.6;       // 단계가 오를 때마다 공사 시간 배수
const COST_TOP = 1;          // 한 번에 드는 자재는 같은 단계 창고 한도의 이만큼을 넘지 않습니다
const GOLD_FROM = 5;           // 이 단계에서 더 올릴 때부터 품삯(금화)도 듭니다
const GOLD_COST = 100, GOLD_GROWTH = 2.05; // 품삯의 시작 크기와 단계마다 커지는 배수
const MAX_BUILD_SECONDS = 7200; // 공사는 아무리 길어도 2시간
const GROW_SECONDS = 16;       // 영지민이 1명 느는 데 걸리는 시간 (여기에 1명당 1.6초씩 더 걸립니다)
const STARVE_SECONDS = 90;     // 식량이 없을 때 1명이 떠나는 시간

// 작위: 금화와 건물 총 단계로 올립니다
const RANKS = [
  { name: '기사령', title: '기사',   gold: 0, levels: 0,   maxLvl: 5 },
  { name: '남작령', title: '남작',   gold: 160, levels: 15,  maxLvl: 8 },
  { name: '자작령', title: '자작',   gold: 3000, levels: 34,  maxLvl: 11 },
  { name: '백작령', title: '백작',   gold: 22000, levels: 62,  maxLvl: 14 },
  { name: '후작령', title: '후작',   gold: 150000, levels: 98,  maxLvl: 17 },
  { name: '공작령', title: '공작',   gold: 800000, levels: 142, maxLvl: 20 },
];

// 상단이 오가는 이웃 도시. dist = 편도 이동 시간(분)
const TOWNS = [
  { id: 'river',  name: '강변 장터',   dist: 1,  rank: 1, risk: 0,    mult: { food: 1.2, wood: 0.9, stone: 1.0, iron: 1.0 } },
  { id: 'abbey',  name: '회색 수도원', dist: 3,  rank: 1, risk: 0.03, mult: { food: 1.0, wood: 1.2, stone: 1.3, iron: 0.9 } },
  { id: 'port',   name: '소금 항구',   dist: 6,  rank: 2, risk: 0.07, mult: { food: 1.4, wood: 1.4, stone: 0.9, iron: 1.3 } },
  { id: 'crown',  name: '옛 왕도',     dist: 12, rank: 3, risk: 0.1,  mult: { food: 1.1, wood: 1.1, stone: 1.5, iron: 1.7 } },
];
const BASE_PRICE = { food: 0.5, wood: 0.6, stone: 0.9, iron: 2.2 };

const ESTATE_PREFIX = ['회색바위', '까마귀', '서리', '붉은여울', '검은숲', '늑대', '은빛호수', '잿빛', '가시덤불', '북녘', '버드나무', '참나무', '안개', '흰벼랑', '마른강'];
const LORD_NAMES = ['에드릭', '알다르', '브란', '세드릭', '로완', '오스윈', '레오릭', '가렛', '하랄드', '토린', '이벨린', '로제타', '아델라', '세레나', '마틸다', '엘레노어', '이졸데', '카트린'];

// 저잣거리 소문: 어느 도시가 어떤 물건을 급히 찾습니다
const HOT_MULT = 1.8;
const MOOD_BASE = 55;          // 민심이 저절로 돌아가는 자리

// 결단: 작위가 오르거나 영지가 자랄 때마다 셋 중 하나를 골라 법으로 남깁니다
// eff: bonus 종류별 보탬, mood: 민심이 머무는 자리, max: 같은 법을 겹칠 수 있는 횟수
const PERKS = {
  dawn:     { icon: '🐓', name: '새벽종 규칙',     text: '닭보다 먼저 종을 친다. 닭들이 항의했으나 기각되었다.', eff: { prod: .1 }, max: 3 },
  granary:  { icon: '🌾', name: '곡창 칙령',       text: '빈 땅이 보이면 일단 뿌린다. 화분도 예외가 아니다.', eff: { food: .25 }, max: 3 },
  forest:   { icon: '🌲', name: '벌목 허가장',     text: '한 그루 베면 두 그루 심는다. 다람쥐 대표가 서명하였다.', eff: { wood: .25 }, max: 3 },
  stone:    { icon: '⛏️', name: '돌길 포고',       text: '길에 깔 돌을 구한다는 핑계로 돌을 많이 캔다.', eff: { stone: .25 }, max: 3 },
  deep:     { icon: '🔦', name: '깊은 갱도',       text: '더 깊이 판다. 메아리가 대답보다 먼저 온다.', eff: { iron: .3 }, max: 3, rank: 1 },
  lighttax: { icon: '🕊️', name: '가벼운 세금',     text: '걷을 것을 덜 걷는다. 영지민이 도리어 의심한다.', eff: { tax: -.08, grow: .3 }, mood: 14, max: 1 },
  heavytax: { icon: '🧾', name: '꼼꼼한 세금',     text: '굴뚝 수, 창문 수, 고양이 수까지 센다.', eff: { tax: .35 }, mood: -10, max: 2 },
  night:    { icon: '🏮', name: '등불 공사',       text: '밤에도 망치 소리가 들린다. 이웃은 솜으로 귀를 막았다.', eff: { build: .35, prod: -.04 }, max: 2 },
  masons:   { icon: '📐', name: '석공 조합의 셈법', text: '두 번 재고 한 번 자른다. 자재가 남기 시작하였다.', eff: { cost: .08 }, max: 2 },
  banner:   { icon: '🚩', name: '상단의 깃발',     text: '깃발이 크면 흥정도 커진다. 바람 부는 날은 말이 고생이다.', eff: { trade: .25 }, max: 3, rank: 1 },
  horses:   { icon: '🐎', name: '갈아타는 말',     text: '길목마다 쉬는 말을 둔다. 상단이 4분의 1 빨리 돌아온다.', eff: { haste: .25 }, max: 2, rank: 1 },
  cellar:   { icon: '📦', name: '두 겹 곳간',      text: '곳간 밑에 곳간을 판다. 쥐들도 길을 잃는다.', eff: { store: .3 }, max: 3 },
  cradle:   { icon: '🍼', name: '요람 보조금',     text: '아이가 태어나면 담요를 준다. 담요 짜는 이도 바쁘다.', eff: { grow: .6 }, max: 2 },
  boots:    { icon: '🥾', name: '튼튼한 장화',     text: '탐험대에게 좋은 장화를 준다. 물집이 절반으로 줄었다.', eff: { explore: .2 }, max: 3 },
  basket:   { icon: '🧺', name: '영주의 바구니',   text: '영주가 몸소 거두러 다닌다. 모두가 모르는 척 응원한다.', eff: { tap: .6 }, max: 3 },
  well:     { icon: '⛲', name: '광장의 우물',     text: '소문과 물이 함께 솟는다. 사람들이 오래 머문다.', eff: { prod: .04 }, mood: 12, max: 1 },
  crew:     { icon: '🔨', name: '인부 조합',       text: '인부를 한 조 더 부린다. 공사를 하나 더 벌일 수 있다.', eff: {}, slot: 1, max: 1 },
  wagon:    { icon: '🛞', name: '여분의 수레',     text: '수레 한 대를 더 장만하였다. 상단을 하나 더 보낼 수 있다.', eff: {}, wagon: 1, max: 1, rank: 1 },
};
const PERK_EVERY = 7;          // 건물 총 단계가 이만큼 오를 때마다 결단 하나
const PERK_FROM = 9;           // 첫 결단이 오는 총 단계

// 가문의 유산: 백작령부터 후계자에게 영지를 물려주고 새 땅에서 다시 시작합니다
const LEGACY_RANK = 3;
const LEGACY = {
  roots:   { icon: '🌳', name: '깊은 뿌리',     text: '모든 생산',        eff: { prod: 0.35 }, max: 10 },
  coffer:  { icon: '🏦', name: '가문의 금고',   text: '세금',             eff: { tax: 0.6 }, max: 10 },
  hammer:  { icon: '⚒️', name: '대대로 쓴 망치', text: '공사 속도',       eff: { build: 0.35 }, max: 8 },
  crest:   { icon: '⚜️', name: '이름난 문장',   text: '상단 수입',        eff: { trade: 0.4 }, max: 8 },
  atlas:   { icon: '🗺️', name: '할아버지의 지도', text: '탐험 전리품',   eff: { explore: 0.25 }, max: 8 },
  cellar:  { icon: '🏺', name: '돌벽 곳간',     text: '저장 한도',        eff: { store: 0.25 }, max: 6 },
  start:   { icon: '🏘️', name: '먼저 간 사람들', text: '새 땅의 건물이 한 단계 높게 시작', eff: {}, max: 4 },
  dowry:   { icon: '💰', name: '이삿짐 수레',   text: '새 땅에서 시작할 때 받는 자재 두 배', eff: {}, max: 4 },
};
// 후계자: 셋 중 하나를 골라 다음 대를 맡깁니다
const HEIRS = [
  { icon: '📚', trait: '책벌레', text: '밭 가는 법을 책으로 배웠다. 놀랍게도 효과가 있다.', eff: { prod: .2 } },
  { icon: '🧮', trait: '셈이 빠른', text: '세 살 때 유모의 품삯을 다시 계산해 주었다.', eff: { tax: .3 } },
  { icon: '🔨', trait: '못질을 좋아하는', text: '생일마다 망치를 받았다. 모두 다른 망치다.', eff: { build: .3 } },
  { icon: '🐎', trait: '길 위에서 자란', text: '말과 이야기한다. 말은 주로 듣는 편이다.', eff: { trade: .3 } },
  { icon: '🧭', trait: '집에 잘 없는', text: '저녁 먹으러 온다더니 산 너머에서 편지가 왔다.', eff: { explore: .25 } },
  { icon: '🧺', trait: '손이 야무진', text: '떨어진 이삭 하나도 그냥 지나치지 못한다.', eff: { tap: .8 } },
  { icon: '🎻', trait: '누구에게나 다정한', text: '영지민 모두의 생일을 외운다. 염소까지 포함해서다.', eff: { grow: .5 }, mood: 12 },
];
