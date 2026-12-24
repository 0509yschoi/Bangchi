'use strict';
// =====================================================
//  변방의 영지 - 탐험
//  "한 걸음 더 갈까, 지금 돌아갈까." 열 걸음짜리 욕심 놀이.
//  갈림길과 결과 난수는 길이 열리는 순간 정해 G.explore.run에 저장한다.
//  (껐다 켜도 같은 카드, 같은 결과가 나온다)
// =====================================================
(() => {

// ---------- 밸런스 ----------
const DEPTH = 10, MID = 5;
const MAX_HP = 5;
const MAX_CHARGE = 3, CHARGE_SEC = 1200, CHARGE_OVER = 6; // 20분에 1회, 보상으로는 6회까지 쌓임
const BAG_SLOTS = 4;
const KEEP_TIRED = 0.3;              // 기운이 바닥나면 짐의 30%만 가져온다
const REVIVE_HP = 2;
const SAFE_P = [1, 0.83, 0.69, 0.53, 0.89]; // 위험 1, 2, 3과 조심스러운 길의 첫걸음 성공률
const DEEP_P = 0.034;                // 한 걸음마다 줄어드는 성공률
const HURT = [0, 1, 2, 3, 1];        // 실패했을 때 깎이는 기운
const DEEP_HURT = 1;                 // 여섯째 걸음부터 실패하면 더 깎이는 기운
const REST_P = 0.08, ITEM_P = 0.16, THREE_P = 0.6, GUEST_P = 0.022; // 쉴 곳, 소지품, 세 갈래 길, 나그네가 나올 확률
const REWARD = [0.4, 0.9, 1.3, 2.0]; // 위험에 따른 보상 배수 (0번은 조심스러운 선택)
// 걸음마다 얻는 전리품 (영지 수입 몇 분치인가)
const STEP_MIN = [0, 1, 1.3, 1.7, 2, 3.4, 2.9, 3.2, 3.5, 3.8, 3.6];

// ---------- 지역 ----------
const REGIONS = [
  { id: 'mist',   name: '안개 숲',         icon: '🌫️', tint: '#8fc0a4', desc: '아침마다 길이 바뀌는 숲. 나무꾼들은 빵 부스러기를 챙겨 들어간다.', tip: '짐승이 많아 방울이 요긴하다.',
    go: '안개가 발목부터 삼켰다. 돌아보니 들어온 길이 벌써 없다.' },
  { id: 'abbey',  name: '가라앉은 수도원', icon: '⛪', tint: '#8fb6e0', desc: '호수에 반쯤 잠긴 수도원. 종은 물속에서도 제시간에 울린다.', tip: '젖은 곳을 오르내릴 밧줄이 요긴하다.',
    go: '물에 잠긴 문을 두드리자 안에서 "발 닦고 들어오시오" 하는 소리가 났다.' },
  { id: 'wind',   name: '바람 고개',       icon: '🌬️', tint: '#f0c265', desc: '하루 평균 모자 셋이 날아가는 고개. 고개지기의 장부에 적혀 있다.', tip: '벼랑이 많아 밧줄이 요긴하다.',
    go: '고개 어귀의 팻말이 말한다. "모자 보관소 없음."' },
  { id: 'giant',  name: '거인의 채석터',   icon: '🗿', tint: '#eda06d', desc: '돌 하나가 집채만 하다. 누가 깎았는지는 아무도 묻지 않는다.', tip: '덩치 큰 이들은 꿀에 약하다.',
    go: '발자국 하나를 건너는 데 백 걸음이 걸렸다. 채석터에 들어섰다.' },
  { id: 'ice',    name: '얼어붙은 호수',   icon: '❄️', tint: '#a5dcea', desc: '얼음 아래로 옛 마을의 지붕이 보인다. 굴뚝에서는 가끔 김이 오른다.', tip: '어둡고 추우니 횃불이 요긴하다.',
    go: '얼음이 낮게 울었다. 반갑다는 뜻이라고 믿기로 하였다.' },
  { id: 'king',   name: '옛 왕의 길',      icon: '👑', tint: '#e0a0c8', desc: '왕이 마지막으로 지나간 뒤 아무도 이정표를 고치지 않았다.', tip: '격식을 따지는 이가 많아 방울이 요긴하다.',
    go: '금이 간 포석 위로 노을이 깔렸다. 왕의 길은 아직 왕을 기다린다.' },
];

// ---------- 소지품 ----------
const ITEMS = {
  torch: { name: '횃불', s: '횃불',        icon: '🔥', desc: '어두운 곳을 밝힌다. 쓰면 반드시 성공한다.' },
  rope:  { name: '밧줄', s: '밧줄',        icon: '🪢', desc: '높고 깊은 곳을 오간다. 쓰면 반드시 성공한다.' },
  bell:  { name: '방울', s: '방울',        icon: '🔔', desc: '짐승을 물리고 예를 갖춘다. 쓰면 반드시 성공한다.' },
  honey: { name: '꿀단지', s: '꿀',      icon: '🍯', desc: '누구든 달랜다. 쓰면 반드시 성공한다.' },
  bread: { name: '말린 빵', s: '빵',     icon: '🍞', desc: '누르면 기운을 1 되찾는다.' },
  key:   { name: '녹슨 열쇠', s: '열쇠',   icon: '🗝️', desc: '잠긴 것을 연다. 길에서만 얻는다.' },
  map:   { name: '지도 조각', s: '지도',   icon: '🗺️', desc: '누르면 갈림길을 새로 찾는다. 길에서만 얻는다.' },
  coin:  { name: '네잎 부적', s: '부적',   icon: '🍀', desc: '한 번 헛디뎌도 기운이 깎이지 않는다. 길에서만 얻는다.' },
};
const KIT = ['bread', 'torch', 'rope', 'bell', 'honey']; // 출발할 때 하나를 고른다
const FOUND = ['torch', 'rope', 'bell', 'honey', 'bread', 'bread', 'key', 'key', 'map', 'coin'];

const KINDS = {
  food: { icon: '🌾', name: '식량' }, wood: { icon: '🪵', name: '목재' }, stone: { icon: '🪨', name: '석재' },
  iron: { icon: '⛓️', name: '철' }, gold: { icon: '🪙', name: '금화' }, mix: { icon: '📦', name: '모둠 짐' },
  item: { icon: '🎒', name: '소지품' }, rest: { icon: '🏕️', name: '쉴 곳' }, guest: { icon: '💬', name: '나그네' },
};

// ---------- 사건 ----------
// 선택지: B 위험을 무릅쓴다, N 소지품을 쓴다, S 안전하게 물러선다, H 쉰다
const B = (l, x, ok, no) => ({ l, x, ok, no });
const N = (l, need, ok) => ({ l, need, ok });
const S = (l, ok) => ({ l, safe: 1, ok });
const H = (l, ok) => ({ l, heal: 2, ok });
const EVENTS = {};
// 바로 결과가 나는 사건: 그림, 갈림길에서 보이는 단서, 보상, 위험, 성공 글, 실패 글
const E = (id, r, icon, hint, k, x, ok, no) => { EVENTS[id] = { id, r, icon, hint, k, x, c: [B('', x, ok, no)] }; };
// 고를 것이 있는 사건
const C = (id, r, icon, hint, k, x, text, ...c) => { EVENTS[id] = { id, r, icon, hint, k, x, text, c }; };

// 안개 숲
E('f_mush', 0, '🍄', '발밑에서 버섯 냄새가 올라온다', 'food', 1, '버섯 군락을 찾았다. 먹어도 되는 것만 골랐다고 요리사가 맹세하였다.', '버섯인 줄 알고 밟은 것은 두꺼비였다. 서로 놀라 한참을 뛰었다.');
C('f_bear', 0, '🐻', '덤불이 크게 들썩인다', 'gold', 3, '곰 한 마리가 누가 잃어버린 돈자루를 베고 낮잠을 잔다.',
  B('살금살금 자루를 뺀다', 3, '곰은 잠결에 앞발을 흔들어 배웅까지 해 주었다.', '곰이 기지개를 켰다. 일행은 나무 위에서 반나절을 보냈다.'),
  N('꿀단지로 베개를 바꿔 준다', 'honey', '곰은 더 달콤한 베개를 얻었고 우리는 자루를 얻었다.'),
  S('발끝으로 지나간다', '곰의 낮잠을 지켜 주었다. 자루에서 흘러나온 몇 닢만 주웠다.'));
E('f_crumb', 0, '🥖', '누가 빵 부스러기를 흘려 놓았다', 'item', 1, '부스러기 끝에 길 잃은 나무꾼이 있었다. 길을 알려 주니 보답으로 물건을 건넸다.', '부스러기를 따라 빙 돌아 제자리로 왔다. 우리가 흘린 것이었다.');
C('f_voice', 0, '🌫️', '안개 속에서 누가 이름을 부른다', 'mix', 2, '안개가 영주의 이름을 부른다. 발음이 썩 정확하다.',
  B('큰 소리로 대답한다', 2, '메아리가 사는 골짜기였다. 대답한 예의로 버려진 짐을 알려 주었다.', '대답할수록 목소리가 멀어졌다. 돌아오는 데 힘을 다 썼다.'),
  N('횃불을 들어 비춘다', 'torch', '불빛에 안개가 물러나자 버려진 짐수레가 드러났다.'),
  S('못 들은 척한다', '못 들은 척하였다. 안개가 조금 서운해하였다.'));
C('f_wolf', 0, '🐺', '젖은 발자국이 앞서 걷는다', 'wood', 2, '늑대 셋이 쓰러진 향나무 위에 앉아 길을 막고 있다.',
  B('나무를 두드려 쫓는다', 2, '늑대들이 시끄럽다는 얼굴로 자리를 비켰다. 향나무는 우리 차지다.', '박자가 마음에 안 든 모양이다. 먼 길로 돌아 달아났다.'),
  N('방울을 흔든다', 'bell', '방울 소리에 늑대들이 점잖게 물러났다. 향나무를 통째로 얻었다.'),
  S('잔가지만 줍는다', '눈을 마주치지 않고 잔가지만 한 아름 안고 돌아섰다.'));
E('f_hollow', 0, '🌳', '속이 빈 나무가 문처럼 서 있다', 'gold', 2, '나무 속은 다람쥐들의 금고였다. 도토리와 맞바꾸어 금화를 받았다.', '다람쥐들이 도토리를 던지며 영업이 끝났음을 알렸다.');
E('f_light', 0, '✨', '푸른 불빛이 줄지어 떠간다', 'mix', 3, '반딧불을 따라가니 옛 사냥꾼의 창고가 나왔다. 문패에 "아무나"라고 적혀 있다.', '반딧불은 늪을 참 좋아하였다. 장화 속까지 젖었다.');
E('f_spring', 0, '💧', '맑은 물소리가 들린다', 'rest', 0, '샘물에 발을 담그고 쉬었다. 발이 고맙다고 하였다.');

// 가라앉은 수도원
C('a_bell', 1, '🛎️', '물속에서 종이 울린다', 'gold', 3, '물에 잠긴 종탑에서 종이 열세 번 울렸다. 종 안에서 무언가 반짝인다.',
  B('숨을 참고 잠수한다', 3, '종 속에 수도원의 옛 헌금함이 걸려 있었다.', '물고기들이 먼저 와 줄을 서 있었다. 빈손으로 떠올랐다.'),
  N('밧줄을 타고 내려간다', 'rope', '밧줄을 타고 우아하게 내려가 헌금함을 끌어 올렸다.'),
  S('박자에 맞춰 묵례한다', '예의가 바르다며 종이 동전 몇 닢을 떨어뜨렸다.'));
E('a_candle', 1, '🕯️', '젖지 않는 촛불이 타고 있다', 'mix', 2, '촛불 아래 마른 창고가 있었다. 수도사들은 습기를 몹시 싫어하였다.', '촛불에 다가갈수록 계단이 길어졌다. 사백 계단까지 세고 포기하였다.');
C('a_scribe', 1, '📜', '깃펜 긁는 소리가 난다', 'gold', 2, '빈 의자 앞에서 깃펜이 저 혼자 장부를 적는다. 우리 이름도 있다.',
  B('틀린 셈을 고쳐 준다', 2, '깃펜이 고개를 끄덕이더니 밀린 품삯을 내주었다.', '셈은 깃펜이 맞았다. 밤새 검산을 도와야 하였다.'),
  N('횃불로 글씨를 비춰 준다', 'torch', '깃펜이 신나게 장부를 끝내고 잉크값을 나누어 주었다.'),
  S('조용히 문을 닫는다', '문틈으로 거스름돈이 굴러 나왔다.'));
E('a_fish', 1, '🐟', '복도에서 물고기가 튄다', 'food', 1, '식당이 그대로 양어장이 되어 있었다. 저녁거리가 제 지느러미로 왔다.', '미끄러운 복도에서 줄줄이 넘어졌다. 물고기만 웃었다.');
C('a_cellar', 1, '🔒', '잠긴 지하실 문이 있다', 'mix', 3, '문에 "수도원장 외 출입 금지"라고 적혀 있다. 아래에 작게 "진짜로"라고도.',
  B('어깨로 밀어 본다', 3, '잠긴 적이 없는 문이었다. 당기는 문이었을 뿐이다.', '문은 꿈쩍도 안 하고 어깨만 쑤신다.'),
  N('녹슨 열쇠를 꽂는다', 'key', '열쇠가 꼭 맞았다. 수도원장의 비상식량이 가지런하다.'),
  S('문패만 닦아 준다', '문패 뒤에 숨겨 둔 비상금이 나왔다. 조금이다.'));
E('a_choir', 1, '🐸', '합창 소리가 벽을 타고 흐른다', 'rest', 0, '개구리 성가대였다. 솜씨가 좋아 앉아서 끝까지 들었다.');
C('a_boat', 1, '🛶', '주인 없는 조각배가 흔들린다', 'wood', 2, '조각배가 저 혼자 노를 저어 다가온다. 타라는 듯이 멈춘다.',
  B('올라탄다', 2, '배가 목재 창고 앞에 정확히 세워 주었다. 뱃삯은 받지 않았다.', '배는 같은 자리를 서른 바퀴 돌았다. 멀미가 심하다.'),
  N('밧줄로 묶어 끌고 간다', 'rope', '배째로 끌고 왔다. 배는 조금 억울해 보인다.'),
  S('손을 흔들어 보낸다', '배가 노 하나를 선물로 두고 갔다.'));
E('a_stone', 1, '🧱', '무너진 회랑이 길을 막는다', 'stone', 1, '잘 다듬은 벽돌을 골라 담았다. 수도사들의 솜씨가 남아 있다.', '벽돌 더미가 한 번 더 무너졌다. 먼지를 한 되는 마셨다.');

// 바람 고개
E('w_hat', 2, '🎩', '모자 하나가 날아간다', 'gold', 2, '모자를 잡아 주인에게 돌려주었다. 사례금이 모자보다 비쌌다.', '모자는 잡았으나 우리 모자 둘이 날아갔다.');
C('w_mill', 2, '🎡', '풍차가 요란하게 삐걱거린다', 'food', 2, '풍차가 너무 빨리 돌아 방앗간 주인이 내리지 못하고 있다.',
  B('날개를 붙잡아 세운다', 2, '주인이 어질어질한 걸음으로 밀가루 자루를 내주었다.', '붙잡은 사람도 같이 돌았다. 온 일행이 어질어질하다.'),
  N('밧줄을 걸어 멈춘다', 'rope', '밧줄 한 번에 풍차가 섰다. 주인은 땅에 입을 맞추고 창고를 열었다.'),
  S('아래에서 응원한다', '주인이 돌면서 밀가루를 뿌려 주었다. 응원값이라고 한다.'));
E('w_goat', 2, '🐐', '벼랑에서 우물거리는 소리가 난다', 'item', 1, '절벽 염소가 남의 배낭을 물고 있었다. 눈싸움 끝에 넘겨받았다.', '눈싸움에서 염소가 이겼다. 염소는 한 번도 깜빡이지 않았다.');
E('w_kite', 2, '🪁', '연이 구름에 걸려 있다', 'mix', 3, '연줄 끝에 보따리가 묶여 있었다. 바람이 배달을 잘한다.', '연줄을 잡았다가 언덕 하나를 통째로 날아 넘었다.');
E('w_hut', 2, '🛖', '고갯마루 오두막에 불이 켜졌다', 'rest', 0, '고개지기가 수프를 내주었다. 바람 소리에 맞춰 숟가락이 떨렸다.');
C('w_ledge', 2, '⛰️', '벼랑길이 지름길이라 한다', 'iron', 3, '벼랑 중턱에 광부들이 두고 간 쇠 궤짝이 걸려 있다.',
  B('벽에 붙어 옆걸음 친다', 3, '아래를 보지 않은 것이 비결이었다. 궤짝째 안고 왔다.', '아래를 보고 말았다. 네 발로 기어 돌아왔다.'),
  N('밧줄을 걸고 내려간다', 'rope', '밧줄이 튼튼하였다. 궤짝과 함께 유유히 올라왔다.'),
  S('떨어지기를 기다린다', '못 몇 개가 떨어졌다. 그것도 쇠는 쇠다.'));
C('w_singer', 2, '🎐', '바람이 노래를 부른다', 'mix', 2, '바위 구멍을 지나는 바람이 노래를 한다. 2절에서 자꾸 막힌다.',
  B('2절을 불러 준다', 2, '바람이 신이 나서 묻힌 짐을 파헤쳐 주었다.', '바람은 음정에 엄격하였다. 모래를 한 움큼 뒤집어썼다.'),
  N('방울로 박자를 맞춘다', 'bell', '박자가 맞자 바람이 3절까지 부르고 답례를 두고 갔다.'),
  S('1절까지만 듣는다', '박수를 치자 바람이 동전 몇 닢을 굴려 보냈다.'));
E('w_bees', 2, '🐝', '달콤한 바람이 분다', 'food', 1, '바람막이 돌 뒤에 빈 벌집이 있었다. 벌들은 이사를 갔다.', '벌들은 이사를 간 것이 아니라 산책 중이었다. 마침 돌아왔다.');

// 거인의 채석터
C('q_shoe', 3, '🥾', '집채만 한 신발 한 짝이 있다', 'mix', 2, '거인의 신발이다. 안에서 달그락 소리가 난다.',
  B('안으로 기어든다', 2, '신발 속에 거인의 잔돈이 있었다. 거인은 잔돈도 크다.', '냄새가 문제였다. 아주 오래된 문제였다.'),
  N('횃불로 안을 비춘다', 'torch', '불을 비추자 굴러 들어간 짐들이 한눈에 보였다.'),
  S('신발 끈만 묶어 준다', '리본으로 단정히 묶었다. 밑창에 낀 것 몇 개를 챙겼다.'));
E('q_crane', 3, '🏗️', '낡은 기중기가 흔들린다', 'stone', 3, '기중기가 마지막 힘을 내어 다듬은 돌을 내려 주었다.', '기중기가 우리를 들어 올렸다. 내려오는 데 한나절이 걸렸다.');
E('q_chisel', 3, '⛏️', '정 소리가 규칙적으로 울린다', 'stone', 1, '은퇴한 석공이 심심풀이로 깎은 돌을 나누어 주었다.', '석공이 잠깐만 도와 달라고 하였다. 잠깐이 아니었다.');
C('q_face', 3, '🗿', '바위가 이쪽을 보고 있다', 'gold', 3, '바위 얼굴이 입을 벌리고 있다. 혀 위에 금화가 놓여 있다.',
  B('얼른 집는다', 3, '바위가 하품하는 사이에 집어 왔다.', '바위가 재채기를 하였다. 언덕 아래까지 굴렀다.'),
  N('꿀단지로 목을 축여 준다', 'honey', '바위가 만족하여 금화를 뱉어 주었다. 조금 끈적하다.'),
  S('이끼를 닦아 준다', '바위가 시원하다며 한 닢을 내밀었다.'));
C('q_nap', 3, '😴', '산이 코를 곤다', 'iron', 2, '거인이 자고 있다. 코를 골 때마다 쇠 단추가 들썩인다.',
  B('단추를 떼어 온다', 2, '한 알이 방패만 하다. 거인은 단추가 많으니 괜찮을 것이다.', '거인이 돌아누웠다. 일행은 골짜기 하나를 뛰어 건넜다.'),
  N('방울로 자장가를 들려준다', 'bell', '거인이 더 깊이 잠들었다. 떨어진 단추를 여유롭게 주웠다.'),
  S('이불을 덮어 준다', '이불자락에 붙은 쇳조각을 떼어 왔다.'));
E('q_cart', 3, '🛒', '외바퀴 수레가 굴러온다', 'item', 1, '수레가 서지 않기에 달리면서 물건을 내렸다. 수레는 계속 굴러갔다.', '수레를 피하느라 도랑에 들어갔다. 도랑이 깊었다.');
E('q_lunch', 3, '🧀', '돌판 위에 식탁보가 깔려 있다', 'rest', 0, '거인이 남긴 치즈 부스러기가 한 끼였다. 둘러앉아 먹고 쉬었다.');
E('q_vein', 3, '💎', '돌 틈이 은은하게 빛난다', 'iron', 2, '빛나는 틈을 따라가 쇠줄기를 찾았다.', '빛나던 것은 박쥐들의 눈이었다. 서로 실례하였다.');

// 얼어붙은 호수
E('l_fishing', 4, '🎣', '얼음 구멍에 낚싯대가 꽂혀 있다', 'food', 1, '당기니 청어가 줄줄이 올라왔다. 절반은 주인 몫으로 두었다.', '물고기가 더 힘이 셌다. 소매까지 젖었다.');
C('l_crack', 4, '🧊', '얼음이 쩡 하고 운다', 'gold', 3, '얇은 얼음 너머에 상인이 버리고 간 썰매가 박혀 있다.',
  B('엎드려 기어간다', 3, '배로 기어가 썰매 짐을 풀었다. 외투 앞섶이 반들반들하다.', '얼음이 먼저 금이 갔다. 꽁꽁 언 채로 돌아 나왔다.'),
  N('밧줄로 썰매를 끌어온다', 'rope', '올가미가 단번에 걸렸다. 썰매째 끌어왔다.'),
  S('가장자리만 살핀다', '얼음에 박힌 동전 몇 닢을 떼어 냈다.'));
E('l_aurora', 4, '🌌', '하늘빛이 얼음에 내려앉았다', 'rest', 0, '하늘빛을 덮고 잠시 쉬었다. 꿈에서도 따뜻하였다.');
C('l_snowman', 4, '⛄', '눈사람이 길을 가리킨다', 'mix', 2, '눈사람 셋이 서로 다른 길을 가리킨다. 가운데가 제일 자신 있어 보인다.',
  B('가운데를 믿는다', 2, '가운데가 옳았다. 감사의 뜻으로 목도리를 둘러 주었다.', '자신감과 길눈은 별개였다. 눈밭을 반나절 헤맸다.'),
  N('횃불로 발자국을 비춘다', 'torch', '발자국은 네 번째 길로 나 있었다. 셋 다 틀렸다.'),
  S('당근만 바로 꽂아 준다', '눈사람이 주머니에 있던 것을 내주었다. 주머니가 있었다.'));
E('l_seal', 4, '🦭', '얼음 아래로 그림자가 따라온다', 'food', 2, '물범이 물고기를 밀어 올렸다. 박수를 바라는 눈치라 넉넉히 쳐 주었다.', '물범이 물벼락을 뿌리고 스스로 박수를 쳤다.');
C('l_roof', 4, '🏠', '얼음 위로 지붕이 솟아 있다', 'wood', 2, '옛 마을의 지붕이다. 굴뚝에서 김이 오른다.',
  B('굴뚝으로 내려간다', 2, '다락에 마른 장작이 가득하였다. "필요한 만큼"이라는 쪽지가 있다.', '굴뚝이 우리보다 좁았다. 빼내는 데 온 일행이 매달렸다.'),
  N('다락문에 열쇠를 꽂는다', 'key', '다락문이 열리자 잘 마른 목재가 쏟아졌다.'),
  S('문을 두드려 본다', '대답 대신 지붕널 몇 장이 떨어졌다.'));
E('l_sled', 4, '🛷', '썰매 자국이 호수를 가른다', 'item', 1, '썰매 자국 끝에서 떨어진 꾸러미를 주웠다.', '썰매 자국은 눈 더미 속에서 끝났다. 우리도 그랬다.');
E('l_chest', 4, '🧰', '얼음 속에 검은 것이 보인다', 'iron', 3, '얼음을 깨니 쇠 궤짝이 나왔다. 얼음이 자물쇠였던 셈이다.', '곡괭이가 얼음에 붙었다. 장갑도 붙었다.');

// 옛 왕의 길
C('k_statue', 5, '🤴', '석상이 손을 내밀고 있다', 'gold', 3, '왕의 석상이 통행료를 받는 자세로 서 있다. 손바닥에 금화가 수북하다.',
  B('거스름돈을 요구한다', 3, '왕은 셈이 후하였다. 한 줌을 거슬러 주었다.', '석상의 손가락이 하나 접혔다. 놀라서 한참을 달렸다.'),
  N('방울을 울려 예를 갖춘다', 'bell', '석상이 흡족하여 손바닥을 기울여 주었다.'),
  S('고개 숙여 인사한다', '인사값으로 한 닢이 굴러떨어졌다.'));
E('k_sign', 5, '🪧', '이정표가 저 혼자 돌고 있다', 'mix', 2, '이정표가 멈춘 쪽에서 옛 역참 창고가 나왔다.', '이정표는 그저 도는 것을 좋아하였다. 따라 돌다 지쳤다.');
C('k_guard', 5, '🛡️', '갑옷이 보초를 서고 있다', 'iron', 2, '속이 빈 갑옷이 암호를 묻는다.',
  B('아무 말이나 당당히 한다', 2, '오늘의 암호가 마침 "아무 말"이었다. 갑옷이 창고를 열었다.', '틀렸다고 한다. 백 년 치 훈계를 서서 들었다.'),
  N('횃불로 투구 안을 비춘다', 'torch', '안에 암호 쪽지가 붙어 있었다. 갑옷도 자주 잊는 모양이다.'),
  S('헐거운 나사를 조여 준다', '갑옷이 남는 나사를 한 줌 주었다.'));
E('k_feast', 5, '🍽️', '빈 연회장에서 접시가 달그락댄다', 'food', 2, '백 년 늦은 손님이라며 접시들이 음식을 담아 주었다.', '접시들이 설거지부터 시켰다. 백 년 치였다.');
C('k_coach', 5, '🐎', '바퀴 자국이 금빛으로 빛난다', 'mix', 3, '왕의 마차가 도랑에 빠져 있다. 문은 잠겼고 커튼이 살짝 움직인다.',
  B('마차를 밀어 올린다', 3, '마차가 도랑을 나서며 짐칸을 활짝 열어 주었다.', '마차는 올라갔고 우리가 도랑에 남았다.'),
  N('마차 문에 열쇠를 꽂는다', 'key', '안에는 고양이 한 마리와 왕실 짐이 있었다. 고양이가 허락하였다.'),
  S('바퀴를 닦아 준다', '금가루가 묻어 나왔다. 걸레째 챙겼다.'));
E('k_well', 5, '⛲', '분수가 아직 흐른다', 'rest', 0, '왕의 분수에서 목을 축였다. 물맛에 품위가 있다.');
E('k_stone', 5, '🪨', '이정석에 숫자가 새겨져 있다', 'stone', 1, '쓰러진 이정석을 챙겼다. "왕궁까지 3"이라는데 단위가 없다.', '이정석을 들다가 허리가 먼저 항복하였다.');
E('k_horn', 5, '📯', '나팔 소리가 한 박자 늦게 들린다', 'item', 1, '지각한 나팔수가 사과의 뜻으로 물건을 나누어 주었다.', '나팔수가 처음부터 다시 불겠다고 하였다. 끝까지 들어야 하였다.');

// 어디서나
E('c_smoke', -1, '🔥', '연기가 피어오른다', 'mix', 1, '떠난 지 얼마 안 된 야영지였다. 고맙게도 짐을 조금 남겨 두었다.', '불씨를 끄다가 눈썹을 조금 그을렸다.');
C('c_bridge', -1, '🌉', '낡은 다리가 걸려 있다', 'mix', 2, '다리 판자가 앞니 빠진 것처럼 듬성듬성하다. 건너편에 짐 더미가 보인다.',
  B('뛰어서 건넌다', 2, '발이 닿기도 전에 건넜다. 짐 더미가 우리를 기다렸다.', '세 번째 판자가 거짓말을 하였다. 개울에서 한참 헤엄쳤다.'),
  N('밧줄을 난간 삼아 건넌다', 'rope', '밧줄을 잡고 산책하듯 건너 짐을 챙겼다.'),
  S('얕은 물로 돌아간다', '바지만 조금 젖었다. 떠내려온 것 몇 개를 건졌다.'));
C('c_cave', -1, '🦇', '어두운 굴이 입을 벌리고 있다', 'stone', 3, '굴 안쪽에서 찬 바람이 나온다. 바닥에 옛 곡괭이 자국이 있다.',
  B('더듬으며 들어간다', 3, '손끝에 걸린 것은 버려진 채굴 더미였다.', '손끝에 걸린 것은 박쥐였다. 박쥐도 크게 놀랐다.'),
  N('횃불을 켜고 들어간다', 'torch', '불을 켜니 옛 채굴꾼들이 두고 간 더미가 벽을 따라 줄지어 있었다.'),
  S('입구만 살핀다', '입구에 굴러 나온 것만 주웠다.'));
C('c_chest', -1, '🧰', '풀숲에 나무 모서리가 보인다', 'gold', 2, '자물쇠 달린 상자다. 누가 급히 묻었는지 반쯤 나와 있다.',
  B('돌로 두드려 연다', 2, '세 번 만에 뚜껑이 항복하였다.', '상자는 멀쩡하고 돌이 깨졌다. 손만 얼얼하다.'),
  N('녹슨 열쇠를 꽂는다', 'key', '열쇠가 돌아갔다. 상자는 문을 두드릴 줄 아는 손님을 반겼다.'),
  S('흔들어서 나온 것만 줍는다', '틈새로 동전 몇 닢이 나왔다.'));
E('c_crow', -1, '🐦', '새가 줄곧 따라온다', 'item', 1, '까치가 반짝이는 것을 물어다 주었다. 빵을 떼어 준 보람이 있다.', '까치가 점심을 물고 갔다. 매듭 푸는 솜씨가 예사롭지 않다.');
C('c_pedlar', -1, '🧳', '누가 혼잣말로 흥정을 한다', 'gold', 2, '길 잃은 봇짐장수가 지도를 거꾸로 들고 있다.',
  B('자신 있게 길을 일러 준다', 2, '우리가 아는 길이 맞았다. 사례를 넉넉히 받았다.', '우리도 모르는 길이었다. 다 함께 헤맸다.'),
  N('꿀단지로 기운을 북돋운다', 'honey', '봇짐장수가 단맛에 감동하여 돈주머니를 열었다.'),
  S('지도만 바로 돌려준다', '동전 몇 닢과 깊은 감사를 받았다.'));
E('c_short', -1, '🧭', '샛길이 숨어 있다', 'mix', 3, '샛길이 누군가의 보급 창고로 이어졌다. 주인은 오래전에 이사하였다.', '샛길은 가시덤불이 운영하고 있었다.');
C('c_boar', -1, '🐗', '큰 발자국이 나란히 찍혀 있다', 'food', 2, '멧돼지 가족이 호박 더미 앞에서 잔치를 벌이고 있다.',
  B('손뼉을 치며 쫓는다', 2, '멧돼지들이 후식을 포기하고 떠났다. 호박은 넉넉하다.', '멧돼지들은 손뼉을 응원으로 알아들었다. 우리가 쫓겨났다.'),
  N('방울을 흔들어 물린다', 'bell', '방울 소리에 잔치가 끝난 줄 알고 줄지어 돌아갔다.'),
  S('굴러온 호박만 챙긴다', '호박 하나가 제 발로 굴러왔다.'));
E('c_camp', -1, '⛺', '빈 천막이 펄럭인다', 'rest', 0, '천막에서 눈을 붙였다. "쓰고 나면 개어 놓을 것"이라기에 개어 놓았다.');
E('c_apple', -1, '🍎', '열매 떨어지는 소리가 난다', 'food', 1, '사과나무가 인심이 좋았다.', '사과나무가 인심이 지나쳤다. 머리에 혹이 셋이다.');
E('c_logs', -1, '🪵', '통나무 구르는 소리가 난다', 'wood', 1, '벌목꾼들이 두고 간 통나무를 챙겼다.', '통나무 위를 걷는 재주가 없다는 것을 알게 되었다.');
E('c_wall', -1, '🦔', '무너진 담장이 보인다', 'stone', 2, '담장 돌은 단단하고 주인은 없었다.', '주인이 있었다. 고슴도치 일가였다.');
E('c_pool', -1, '🪞', '거울 같은 웅덩이가 있다', 'gold', 3, '웅덩이 바닥에서 소원 동전을 건졌다. 소원은 그대로 두었다.', '웅덩이가 생각보다 깊었다. 많이 깊었다.');
C('c_nest', -1, '🪺', '나무 위가 반짝인다', 'gold', 2, '까치 둥지에 은수저와 단추가 가득하다.',
  B('나무를 탄다', 2, '까치가 없는 틈에 도토리 한 줌과 바꾸어 왔다.', '까치가 있었다. 까치의 친구들도 있었다.'),
  N('밧줄을 걸고 오른다', 'rope', '밧줄 덕에 까치보다 먼저 도착하였다.'),
  S('떨어진 것만 줍는다', '단추 몇 개와 동전 한 닢을 주웠다.'));
E('c_scare', -1, '🧑‍🌾', '허수아비가 손짓한다', 'food', 2, '허수아비가 가리킨 곳에 묻어 둔 곡식이 있었다.', '그냥 바람에 흔들린 것이었다. 밭을 세 바퀴나 돌았다.');
E('c_smith', -1, '🔨', '희미한 망치 소리가 난다', 'iron', 1, '떠돌이 대장장이가 자투리 쇠를 나누어 주었다.', '풀무질을 대신 해 주다가 팔이 풀렸다.');
E('c_paper', -1, '🗺️', '종이 한 장이 날아온다', 'item', 1, '누가 접어 둔 꾸러미 포장지였다. 꾸러미도 근처에 있었다.', '영수증이었다. 쫓아가느라 숨만 찼다.');
E('c_woods', -1, '🪓', '도끼가 그루터기에 꽂혀 있다', 'wood', 2, '도끼를 뽑아 주니 나무꾼이 장작 한 짐을 내주었다.', '도끼는 전설의 도끼였다. 선택받지 못하였다.');
E('c_guest', -1, '🧙', '모닥불 곁에 누가 앉아 있다', 'guest', 0, '나그네가 묻는다. "영지에 빈방이 있소?" 돌아가는 길에 함께 들르기로 하였다.');

// ---------- 다섯째 걸음: 특별한 곳 ----------
const SITES = {
  m_tea: { r: 0, k: 'mix', icon: '🫖', name: '숲지기의 찻집', text: '안개 한가운데 찻집이 열려 있다. 숲지기가 묻는다. "쉬어 가겠소, 심부름을 하겠소?"', c: [
    H('차를 마시며 쉰다', '찻잎이 가라앉을 때까지 쉬었다. 차값은 숲 이야기로 치렀다.'),
    B('버섯 심부름을 맡는다', 2, '바구니를 채워 주자 숲지기가 창고 문을 열었다.', '걸어 다니는 버섯이었다. 빈 바구니로 사과하였다.'),
    N('차에 꿀을 탄다', 'honey', '숲지기가 감격하여 손님방의 짐까지 싸 주었다.')] },
  m_upside: { r: 0, k: 'wood', icon: '🌲', name: '거꾸로 선 나무', text: '뿌리가 하늘로 솟은 나무다. 뿌리 끝마다 향나무 토막이 주렁주렁 달려 있다.', c: [
    H('그늘에 누워 쉰다', '그늘도 거꾸로 져서 해를 덮고 잤다. 개운하다.'),
    B('물구나무서서 딴다', 2, '거꾸로 서니 손이 닿았다. 한 아름 땄다.', '피가 머리로 쏠렸다. 한참 누워 있어야 하였다.'),
    N('밧줄을 던져 건다', 'rope', '밧줄 한 번에 토막이 우수수 떨어졌다.')] },
  m_library: { r: 1, k: 'gold', icon: '📚', name: '물에 잠긴 도서관', text: '책들이 물고기 떼처럼 헤엄친다. 사서가 손가락을 입에 댄다.', c: [
    H('조용히 앉아 쉰다', '가장 두꺼운 책을 베고 쉬었다. 사서가 담요를 덮어 주었다.'),
    B('도망친 책을 잡아 준다', 2, '백 년 치 연체료를 상으로 받았다.', '책이 훨씬 빨랐다. 장화만 젖었다.'),
    N('어두운 서가를 비춰 준다', 'torch', '잃어버린 책을 모두 찾아 주었다. 사서가 처음으로 소리 내어 웃었다.')] },
  m_abbot: { r: 1, k: 'mix', icon: '🕯️', name: '수도원장의 식탁', text: '물 위에 식탁이 떠 있다. 의자 하나가 비어 있고 죽이 아직 따뜻하다.', c: [
    H('앉아서 죽을 먹는다', '간이 심심하였으나 몸이 풀렸다. 그릇은 씻어 두었다.'),
    B('수수께끼에 답한다', 2, '"내일"이 정답이었다. 수도원장이 금고를 열어 주었다.', '답을 고민하는 동안 식탁이 반대편으로 떠내려갔다.'),
    N('찬장에 열쇠를 꽂는다', 'key', '백 년 만에 열린 찬장이 한숨을 쉬며 살림을 내놓았다.')] },
  m_market: { r: 2, k: 'gold', icon: '🎪', name: '바람의 장터', text: '바람이 실어 온 물건만 파는 장터다. 값은 노래로 치른다.', c: [
    H('바람막이 뒤에서 쉰다', '장터 사람들이 자리를 내주었다. 이불까지 빌렸다.'),
    B('목청껏 한 곡 뽑는다', 2, '앙코르가 나왔다. 앙코르값도 나왔다.', '바람이 대신 귀를 막았다. 목만 쉬었다.'),
    N('방울로 반주를 넣는다', 'bell', '장터가 떠나갈 듯 춤판이 벌어졌다. 모자 가득 동전이 모였다.')] },
  m_cairn: { r: 2, k: 'mix', icon: '🪨', name: '고갯마루 돌탑', text: '지나는 이마다 돌을 하나씩 얹은 탑이다. 꼭대기에 보따리가 걸려 있다.', c: [
    H('돌 하나 얹고 쉰다', '돌을 얹자 바람이 잠시 멎었다. 그 틈에 푹 쉬었다.'),
    B('탑을 타고 오른다', 2, '한 번도 흔들리지 않고 올라가 보따리를 내렸다.', '돌 하나를 잘못 디뎠다. 다시 쌓는 데 힘을 다 썼다.'),
    N('밧줄 고리를 던진다', 'rope', '고리가 단번에 걸렸다. 탑은 눈치채지 못하였다.')] },
  m_kitchen: { r: 3, k: 'food', icon: '🍲', name: '거인의 부엌', text: '솥 하나가 연못만 하다. 국자가 저 혼자 천천히 젓고 있다.', c: [
    H('국을 한 그릇 얻는다', '한 그릇에 온 일행이 들어앉아도 될 만큼 컸다. 배가 부르다.'),
    B('찬장을 기어오른다', 2, '찬장 위에 거인의 간식이 쌓여 있었다. 우리에게는 한 해 식량이다.', '후추통을 건드렸다. 재채기가 멎지 않는다.'),
    N('꿀단지로 간을 맞춘다', 'honey', '국자가 춤을 추었다. 답례로 자루마다 음식을 담아 주었다.')] },
  m_golem: { r: 3, k: 'stone', icon: '🗿', name: '제 얼굴을 깎는 석상', text: '석상이 제 얼굴을 깎다가 멈춰 있다. 코가 마음에 안 드는 모양이다.', c: [
    H('그늘에서 구경하며 쉰다', '석상은 반나절 동안 눈썹 하나를 깎았다. 우리는 푹 쉬었다.'),
    B('코를 대신 깎아 준다', 2, '석상이 물웅덩이를 보더니 깎아 둔 돌을 전부 내주었다.', '코가 조금 짧아졌다. 석상이 오래 노려보았다.'),
    N('횃불로 그림자를 잡아 준다', 'torch', '그림자 덕에 옆모습이 완성되었다. 석상이 통 크게 답례하였다.')] },
  m_inn: { r: 4, k: 'mix', icon: '🛏️', name: '얼음 속 여관', text: '얼음 아래 여관의 창이 환하다. "빈방 있음"이라 적혀 있다.', c: [
    H('하룻밤 묵는다', '눈 이불이 의외로 따뜻하였다. 숙박비는 녹지 않는 돈만 받는다기에 외상으로 하였다.'),
    B('지하 창고로 미끄러져 간다', 2, '계단이 미끄럼틀이 되어 있었다. 즐겁게 창고에 도착하였다.', '미끄럼틀이 한 번 더 꺾였다. 여관 밖이었다.'),
    N('언 문을 횃불로 녹인다', 'torch', '문이 녹자 여관 주인이 눈물을 글썽이며 창고를 열었다.')] },
  m_bear: { r: 4, k: 'gold', icon: '🛷', name: '흰 곰의 썰매 가게', text: '흰 곰이 썰매를 빌려준다. 간판에 "값은 간식"이라 적혀 있다.', c: [
    H('난롯가에서 쉰다', '흰 곰이 난로를 양보하였다. 본인은 덥다고 한다.'),
    B('시험 삼아 언덕을 내려간다', 2, '신기록이었다. 흰 곰이 상금을 내주었다.', '언덕이 생각보다 길고 나무가 생각보다 많았다.'),
    N('꿀단지로 값을 치른다', 'honey', '흰 곰이 가게를 통째로 맡기고 꿀에 전념하였다. 금고도 열려 있었다.')] },
  m_crown: { r: 5, k: 'gold', icon: '🎺', name: '멈춘 대관식', text: '깃발도 융단도 그대로인데 왕만 없다. 인형 시종들이 일제히 이쪽을 본다.', c: [
    H('귀빈석에 앉아 쉰다', '백 년 동안 비어 있던 자리가 푹신하였다.'),
    B('왕의 대사를 대신 읽는다', 2, '박수가 쏟아졌다. 답례품도 쏟아졌다.', '대사를 잊었다. 시종들이 처음부터 다시 시켰다.'),
    N('방울로 시작을 알린다', 'bell', '방울 소리에 대관식이 백 년 만에 끝났다. 시종들이 축의금을 나누어 주었다.')] },
  m_post: { r: 5, k: 'mix', icon: '📮', name: '왕의 마지막 역참', text: '역참지기가 장부를 내민다. 백 년 전 예약이 우리 이름으로 되어 있다.', c: [
    H('예약된 침대에서 쉰다', '백 년 묵은 침대치고는 훌륭하였다.'),
    B('밀린 우편을 배달한다', 2, '받는 이가 모두 이웃이었다. 배달료를 한꺼번에 받았다.', '답장까지 받아 와야 하였다. 다리가 풀렸다.'),
    N('보관함에 열쇠를 꽂는다', 'key', '찾아가지 않은 짐이 가득하였다. 역참지기가 속 시원해하였다.')] },
};

// ---------- 유물 ----------
const RELICS = [
  { id: 'r_bell',    r: 0, icon: '🔔', name: '숲지기의 은방울',    k: 'wood',    v: 0.08, lore: '길 잃은 나무꾼에게만 들린다는 방울. 이제 벌목장 처마에 걸려 있다.', clue: '가지 끝에서 맑은 소리가 난다.' },
  { id: 'r_moss',    r: 0, icon: '🌿', name: '마르지 않는 이끼',   k: 'food',    v: 0.08, lore: '가문 해에도 촉촉하다. 농지 한가운데 모셔 두었다.', clue: '뿌리 아래가 유난히 촉촉하다.' },
  { id: 'r_fog',     r: 0, icon: '🏺', name: '안개를 담은 항아리', k: 'explore', v: 0.08, lore: '뚜껑을 열면 길이 숨는다. 거꾸로 세우면 길이 나온다.', clue: '나무 구멍 속이 뿌옇다.' },
  { id: 'r_candle',  r: 1, icon: '🕯️', name: '물속에서 타는 초',   k: 'build',   v: 0.06, lore: '밤공사를 밝히는 초. 인부들은 썩 반기지 않았다.', clue: '제단 아래 물이 따뜻하다.' },
  { id: 'r_quill',   r: 1, icon: '🪶', name: '수도원장의 깃펜',    k: 'tax',     v: 0.08, lore: '셈이 틀리면 스스로 멈춘다. 세금 장부가 정직해졌다.', clue: '젖은 책상에서 긁는 소리가 난다.' },
  { id: 'r_font',    r: 1, icon: '🐚', name: '자장가 소라',        k: 'grow',    v: 0.10, lore: '귀에 대면 종소리가 자장가로 들린다. 온 영지의 아기가 잘 잔다.', clue: '물 빠진 제단 위에 무언가 말려 있다.' },
  { id: 'r_knot',    r: 2, icon: '🪢', name: '바람을 묶은 매듭',   k: 'trade',   v: 0.08, lore: '한 가닥 풀면 순풍이 분다. 상단 우두머리가 풀고 싶어 안달이다.', clue: '깃대 끝에서 바람이 버둥거린다.' },
  { id: 'r_hat',     r: 2, icon: '🎩', name: '고개지기의 모자',    k: 'tap',     v: 0.10, lore: '이 고개에서 날아간 적 없는 유일한 모자. 쓰면 손이 빨라진다.', clue: '바위 틈에 챙이 보인다.' },
  { id: 'r_vane',    r: 2, icon: '🐓', name: '쉬지 않는 풍향계',   k: 'prod',    v: 0.04, lore: '바람이 없어도 돈다. 보고 있으면 괜히 부지런해진다.', clue: '꼭대기에서 끼익끼익 소리가 난다.' },
  { id: 'r_thimble', r: 3, icon: '🪣', name: '거인의 골무',        k: 'stone',   v: 0.10, lore: '거인에게는 골무, 우리에게는 물통. 돌을 나르기에 그만이다.', clue: '반짇고리만 한 창고가 있다.' },
  { id: 'r_ruler',   r: 3, icon: '📐', name: '거인의 곱자',        k: 'build',   v: 0.08, lore: '눈금 하나가 어른 키만 하다. 이것으로 재면 기둥이 휘지 않는다.', clue: '설계도 위에 곧은 그림자가 누워 있다.' },
  { id: 'r_button',  r: 3, icon: '🔘', name: '별쇠 단추',          k: 'iron',    v: 0.08, lore: '떨어진 별로 만든 단추. 광부들이 하루 한 번 문지르고 내려간다.', clue: '외투 자락 끝이 반짝인다.' },
  { id: 'r_icicle',  r: 4, icon: '🧊', name: '녹지 않는 고드름',   k: 'store',   v: 0.10, lore: '창고에 매달아 두었더니 무엇도 상하지 않는다.', clue: '천장에 하나만 물방울이 없다.' },
  { id: 'r_bobber',  r: 4, icon: '🎣', name: '얼음 낚시꾼의 찌',   k: 'food',    v: 0.10, lore: '가라앉는 법을 모르는 찌. 밭에 꽂아도 풍년이 든다.', clue: '얼음 구멍에서 무언가 까딱인다.' },
  { id: 'r_yarn',    r: 4, icon: '🧶', name: '하늘빛 실타래',      k: 'prod',    v: 0.05, lore: '겨울 하늘빛을 감은 실. 이 실로 짠 장갑은 일을 멈추지 않는다.', clue: '물레가 하늘빛을 감고 있다.' },
  { id: 'r_seal',    r: 5, icon: '💍', name: '왕의 마지막 인장',   k: 'tax',     v: 0.10, lore: '찍을 문서가 백 년째 없었다. 우리 장부에 찍으니 반가워하였다.', clue: '밀랍 냄새가 나는 서랍이 있다.' },
  { id: 'r_needle',  r: 5, icon: '🧭', name: '왕을 찾는 나침반',   k: 'trade',   v: 0.10, lore: '늘 가장 값진 길을 가리킨다. 가끔 부엌을 가리킨다.', clue: '무언가 저 혼자 빙글 돈다.' },
  { id: 'r_crown',   r: 5, icon: '👑', name: '이름 없는 왕관',     k: 'prod',    v: 0.06, lore: '누구의 이름도 새겨지지 않았다. 부지런한 영지에 어울린다고 한다.', clue: '빈 옥좌 위가 은은하게 빛난다.' },
];
const RELIC = Object.fromEntries(RELICS.map(r => [r.id, r]));
const EFFECT = { prod: '모든 생산', food: '식량 생산', wood: '목재 생산', stone: '석재 생산', iron: '철 생산', tax: '세금', build: '공사 속도', trade: '상단 수입', grow: '인구 증가', explore: '탐험 전리품', store: '저장 한도', tap: '거두기 보상' };

// ---------- 열째 걸음: 길의 끝. 고른 곳에서 정해진 유물이 나온다 ----------
const ENDS = [
  { icon: '🌳', name: '안개의 심장', text: '안개가 걷히고 은빛 떡갈나무 한 그루가 서 있다. 나무가 말한다. "하나만 가져가시오."', c: [
    ['가지 끝을 흔든다', 'r_bell', '가지에서 은방울이 떨어져 손바닥에 안겼다.'],
    ['뿌리 아래를 살핀다', 'r_moss', '뿌리가 스스로 비켜 서며 푸른 이끼를 내주었다.'],
    ['나무 구멍에 손을 넣는다', 'r_fog', '손끝에 차가운 항아리가 닿았다. 안에서 안개가 하품한다.']] },
  { icon: '⛪', name: '물 아래 대성당', text: '물이 갈라지고 대성당이 모습을 드러냈다. 종이 세 번, 천천히 울린다.', c: [
    ['제단 아래를 살핀다', 'r_candle', '물속에서 초 하나가 조용히 타고 있었다.'],
    ['젖은 책상으로 간다', 'r_quill', '깃펜이 마지막 줄을 적고 스스로 손에 올라왔다.'],
    ['제단 위로 손을 뻗는다', 'r_font', '소라가 귓가에서 자장가를 불렀다.']] },
  { icon: '🌬️', name: '바람이 태어나는 곳', text: '고개 끝, 모든 바람이 여기서 첫걸음을 뗀다. 잃어버린 모자가 산처럼 쌓여 있다.', c: [
    ['깃대를 타고 오른다', 'r_knot', '깃대 끝에 묶인 바람이 손목에 얌전히 감겼다.'],
    ['바위 틈을 더듬는다', 'r_hat', '모자는 날아가지 않았다. 처음부터 여기 있었다.'],
    ['돌탑 꼭대기를 본다', 'r_vane', '수탉 모양 풍향계가 한 바퀴 돌고 품에 뛰어들었다.']] },
  { icon: '🗿', name: '거인의 작업실', text: '짓다 만 성이 산만 하게 서 있다. 거인은 쪽지를 남겼다. "잠깐 쉬러 감. 천 년쯤."', c: [
    ['반짇고리 창고를 연다', 'r_thimble', '골무 하나를 셋이서 굴려 나왔다.'],
    ['설계도 위를 걷는다', 'r_ruler', '그림자인 줄 알았던 것이 곱자였다.'],
    ['벗어 둔 외투를 뒤진다', 'r_button', '단추 하나가 별처럼 반짝이며 굴러 나왔다.']] },
  { icon: '❄️', name: '호수 밑 겨울궁', text: '얼음 문이 열렸다. 안은 봄처럼 환하고 물레 소리가 들린다.', c: [
    ['천장의 고드름을 딴다', 'r_icicle', '손안에서도 녹지 않는다. 손이 시릴 뿐이다.'],
    ['얼음 구멍을 들여다본다', 'r_bobber', '찌가 까딱하더니 저 혼자 튀어 올라왔다.'],
    ['물레 곁에 앉는다', 'r_yarn', '물레가 마지막 한 바퀴를 돌려 실타래를 건넸다.']] },
  { icon: '👑', name: '빈 옥좌', text: '길의 끝에 옥좌가 있다. 팻말에 "잠시 자리를 비움"이라 적혀 있고 먼지가 두껍다.', c: [
    ['책상 서랍을 연다', 'r_seal', '서랍이 백 년 만에 열리며 인장을 내밀었다.'],
    ['저 혼자 도는 것을 잡는다', 'r_needle', '나침반이 우리를 가리키고 멈추었다.'],
    ['옥좌 위를 올려다본다', 'r_crown', '왕관이 천천히 내려왔다. 머리보다 조금 크다.']] },
];
// 조심스럽게 물러서다 헛디뎠을 때
const SLIP = ['조심한다고 하였으나 제 신발 끈을 밟았다.', '물러서다가 하필 도랑에 빠졌다. 도랑은 얕았고 자존심은 깊었다.', '돌아가는 길이 더 멀었다. 두 배로 걸었다.', '발밑의 이끼가 우리보다 부지런하였다. 미끄러졌다.', '너무 살금살금 걷다가 쥐가 났다.', '뒷걸음질이 길어져 제자리로 돌아오는 데 힘을 썼다.'];
const TIRED = ['더는 발이 떨어지지 않는다. 배낭이 돌덩이 같다.', '일행이 길가에 주저앉았다. 장화가 먼저 누웠다.', '다리가 파업을 선언하였다. 협상의 여지가 없어 보인다.', '숨이 턱까지 찼다. 짐을 전부 지고는 돌아갈 수 없다.'];

// ---------- 상태 ----------
const X = () => G.explore;
const RES = ['gold', 'food', 'wood', 'stone', 'iron'];
let view = 'map';       // 'map' 지역 고르기, 'relic' 진열장 (저장하지 않는 화면 상태)
let fresh = false;      // 방금 일어난 일이라 움직임을 보여 줄 때만 true
let toTop = false;      // 화면이 크게 바뀌면 맨 위부터
let juiceQ = null;      // 그린 뒤에 터뜨릴 효과
let lastAct = 0, lastHtml = 0;

function initExplore() {
  const d = { chg: MAX_CHARGE, acc: 0, region: 0, kit: 'bread', relics: {}, best: [0, 0, 0, 0, 0, 0], fulls: [0, 0, 0, 0, 0, 0], runs: 0, back: 0, full: 0, tired: 0, recent: [], run: null, last: null };
  const x = (G.explore && typeof G.explore === 'object') ? G.explore : (G.explore = {});
  for (const k in d) if (x[k] === undefined || (d[k] !== null && x[k] === null)) x[k] = d[k];
  for (const k of ['best', 'fulls']) for (let i = 0; i < REGIONS.length; i++) x[k][i] = x[k][i] || 0;
  if (x.region > G.rank || !REGIONS[x.region]) x.region = 0;
  if (!KIT.includes(x.kit)) x.kit = 'bread';
  // 옛 판에서 없어진 사건을 가리키는 탐험은 짐을 전부 챙겨 돌려보낸다
  if (x.run && !validRun(x.run)) { const r = x.run; x.run = null; if (r && r.loot) try { gain(floorLoot(r.loot), { over: true }); } catch (e) { /* 무시 */ } }
}
function validRun(r) {
  if (!r || !REGIONS[r.region] || !r.loot || !r.inc) return false;
  if (r.phase === 'site') return !!SITES[r.site];
  if (r.phase === 'end' || r.phase === 'down') return true;
  return Array.isArray(r.cards) && r.cards.length > 0 && r.cards.every(c => EVENTS[c.e]) && (r.phase !== 'event' || !!r.cards[r.at]);
}

// 저장되는 난수 (탐험마다 씨앗 하나)
function rr(run) {
  run.seed = (run.seed + 0x6D2B79F5) | 0;
  let t = run.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rPick = (run, arr) => arr[Math.floor(rr(run) * arr.length)];
function rWeighted(run, arr, w) {
  let sum = 0; for (const a of arr) sum += w(a);
  let u = rr(run) * sum;
  for (const a of arr) { u -= w(a); if (u <= 0) return a; }
  return arr[arr.length - 1];
}

// ---------- 계산 ----------
const regionOpen = i => G.rank >= i;
function foodCost(i) {
  const f = (income(3 + i * 0.5).food || 0);
  return Math.max(15, Math.round(Math.min(f, storageCap() * 0.3) / 5) * 5);
}
const guideNow = () => { try { return clamp(typeof exploreGuide === 'function' ? +exploreGuide() || 0 : 0, 0, 0.1); } catch (e) { return 0; } };
// 성공률은 화면에 보이는 정수 그대로 판정한다
function chanceOf(run, x, depth) {
  if (!x) return 100;
  return Math.round(clamp(SAFE_P[x] - DEEP_P * (depth - 1) + run.guide, 0.2, 0.97) * 100);
}
// 고른 것의 위험: 0 반드시 성공, 1~3 카드의 위험, 4 조심스러운 길 (잘 다치지 않지만 얻는 것도 적다)
// 실패했을 때 깎이는 기운. 깊은 곳(특별한 곳 다음부터)에서는 1 더 깎인다
const hurtOf = (x, depth) => (x ? HURT[x] + (depth > MID ? DEEP_HURT : 0) : 0);
const riskOf = ch => (ch.x ? ch.x : ch.safe ? 4 : 0);
function lootFor(run, k, mult, depth, jit) {
  const m = STEP_MIN[depth] * mult * jit * run.bonus * (1 + 0.06 * run.region);
  const inc = run.inc, out = {};
  if (k === 'mix' || !KINDS[k] || k === 'item' || k === 'rest' || k === 'guest') for (const r of RES) out[r] = (inc[r] || 0) * m;
  else if (k === 'gold') out.gold = inc.gold * m * 2.4;
  else { out[k] = (inc[k] || 0) * m * 2.6; out.gold = inc.gold * m * 0.35; }
  let any = false;
  for (const r in out) { if (out[r] < 0.5) delete out[r]; else { out[r] = Math.max(1, Math.round(out[r])); any = true; } }
  if (!any) out.gold = 1;
  return { loot: out, min: m };
}
const floorLoot = l => { const o = {}; for (const r of RES) if (l[r] >= 1) o[r] = Math.floor(l[r]); return o; };
const addLoot = (run, l) => { for (const r in l.loot) run.loot[r] = (run.loot[r] || 0) + l.loot[r]; run.min += l.min; };
const hasIron = run => (run.inc.iron || 0) > 0;

// ---------- 갈림길 만들기 ----------
const RISK_MIX = d => d <= 2 ? [0, 0.56, 0.34, 0.1] : d <= 4 ? [0, 0.42, 0.38, 0.2] : d <= 7 ? [0, 0.32, 0.42, 0.26] : [0, 0.24, 0.42, 0.34];
function openWay(run) {
  const d = run.depth + 1;
  run.cards = []; run.at = -1; run.site = null;
  if (d === MID) {
    const seen = X().recent;
    const ids = Object.keys(SITES).filter(k => SITES[k].r === run.region);
    run.site = rWeighted(run, ids, k => seen.includes(k) ? 0.15 : 1);
    run.u = rr(run); run.jit = 0.9 + rr(run) * 0.2; run.phase = 'site';
    return;
  }
  if (d === DEPTH) { run.phase = 'end'; run.jit = 0.9 + rr(run) * 0.2; return; }
  run.phase = 'fork';
  const n = rr(run) < THREE_P ? 3 : 2, took = new Set(run.used.concat(run.prev || []));
  const rest = rr(run) < (run.rested ? 0 : REST_P), item = rr(run) < ITEM_P, guest = !run.guest && typeof offerRecruit === 'function' && rr(run) < GUEST_P;
  const mix = RISK_MIX(d);
  const pool = f => Object.values(EVENTS).filter(e => (e.r === run.region || e.r === -1) && !took.has(e.id) && (e.k !== 'iron' || hasIron(run)) && f(e));
  const wt = e => (e.r === -1 ? 0.7 : 1.5) * (X().recent.includes(e.id) ? 0.2 : 1);
  const kinds = new Set();
  const add = f => {
    let list = pool(e => f(e) && !kinds.has(e.k + e.x));
    if (!list.length) list = pool(f);
    if (!list.length) return false;
    const e = rWeighted(run, list, wt);
    took.add(e.id); kinds.add(e.k + e.x);
    run.cards.push({ e: e.id, u: rr(run), j: 0.85 + rr(run) * 0.3, it: rPick(run, FOUND) });
    return true;
  };
  if (guest) add(e => e.k === 'guest');
  if (rest) add(e => e.k === 'rest');
  if (item && run.cards.length < n) add(e => e.k === 'item');
  let guard = 0;
  while (run.cards.length < n && guard++ < 20) {
    const x = rWeighted(run, [1, 2, 3], i => mix[i]);
    add(e => e.x === x && e.k !== 'item' && e.k !== 'rest' && e.k !== 'guest') || add(e => e.k !== 'guest' && e.k !== 'rest');
  }
  // 자리 섞기
  for (let i = run.cards.length - 1; i > 0; i--) { const k = Math.floor(rr(run) * (i + 1)); [run.cards[i], run.cards[k]] = [run.cards[k], run.cards[i]]; }
  run.rested = run.cards.some(c => EVENTS[c.e].k === 'rest');
  run.prev = run.cards.map(c => c.e);
}

// ---------- 출발 ----------
function startBlock() {
  const x = X();
  if (x.run) return '이미 원정대가 길 위에 있습니다';
  if (!regionOpen(x.region)) return `${RANKS[x.region].name}이 되면 갈 수 있습니다`;
  if (x.chg < 1) return '원정대가 쉬고 있습니다';
  if (!canAfford({ food: foodCost(x.region) })) return '원정 식량이 부족합니다';
  return null;
}
function startRun() {
  const x = X(), why = startBlock();
  if (why) return why;
  const i = x.region, cost = foodCost(i);
  pay({ food: cost });
  x.chg--; x.runs++; x.last = null;
  const inc = income(1), clean = {};
  for (const r of RES) clean[r] = Math.max(0, +inc[r] || 0);
  if (G.rank < 1 && !(G.res.iron > 0)) clean.iron = 0; // 철이 아직 없는 영지에는 철 사건을 내지 않는다
  const run = x.run = {
    region: i, depth: 0, hp: MAX_HP, seed: (Math.random() * 4294967296) | 0, phase: 'fork',
    inc: clean, bonus: Math.max(1, bonus('explore') || 1), guide: guideNow(),
    loot: {}, min: 0, pile: [], items: [x.kit], used: [], prev: [], cards: [], at: -1, revived: false, guest: false,
    out: { icon: REGIONS[i].icon, text: REGIONS[i].go, start: true },
  };
  openWay(run);
  emit('explore-start', { region: i });
  return true;
}

// ---------- 걸음의 결과 ----------
function takeItem(run, id) {
  if (run.items.length < BAG_SLOTS) { run.items.push(id); return true; }
  return false;
}
function useUp(run, id) { const i = run.items.indexOf(id); if (i >= 0) run.items.splice(i, 1); return i >= 0; }

// ev: 사건이나 특별한 곳, ch: 고른 것, u: 미리 정한 난수
function settle(run, ev, ch, u, jit, card) {
  const d = run.depth + 1;
  const o = { icon: ev.icon, name: ev.name || '', ok: true, text: ch.ok };
  const x0 = riskOf(ch), p = chanceOf(run, x0, d);
  if (ch.need) useUp(run, ch.need);
  o.ok = u * 100 < p;
  if (o.ok) {
    const site = !!ev.name;
    let mult = ch.x ? REWARD[ch.x] : ch.need ? REWARD[ev.x || 2] * 1.15 : ch.heal ? (site ? 0.4 : 0) : REWARD[0];
    if (ev.k === 'rest' || ev.k === 'guest') mult = 0;
    if (ev.k === 'item') mult = 0.35;
    const heal = ch.heal || (ev.k === 'rest' ? 1 : 0);
    if (heal) { const b = run.hp; run.hp = Math.min(MAX_HP, run.hp + heal); o.hp = run.hp - b; if (!o.hp) mult = Math.max(mult, 0.4); }
    if (mult > 0) { const l = lootFor(run, ev.k, mult, d, jit); addLoot(run, l); o.gain = l.loot; run.pile.push(KINDS[ev.k] && !['item', 'rest', 'guest'].includes(ev.k) ? KINDS[ev.k].icon : '📦'); }
    if (ev.k === 'item') { if (takeItem(run, card.it)) o.item = card.it; else o.noRoom = card.it; }
    if (ev.k === 'guest') run.guest = true;
  } else {
    o.text = ch.no || SLIP[Math.floor(u * 997) % SLIP.length];
    if (useUp(run, 'coin')) o.coin = true;
    else { const h = hurtOf(x0, d); run.hp = Math.max(0, run.hp - h); o.hp = -h; }
  }
  run.depth = d;
  run.out = o;
  const x = X();
  const id = card ? card.e : run.site;
  run.used.push(id);
  x.recent = [id].concat(x.recent.filter(k => k !== id)).slice(0, 26);
  if (run.depth > x.best[run.region]) x.best[run.region] = run.depth;
  if (run.hp <= 0) { run.phase = 'down'; run.down = Math.floor(rr(run) * TIRED.length); }
  else openWay(run);
}
function chooseCard(i) {
  const run = X().run; if (!run || run.phase !== 'fork') return false;
  const c = run.cards[i]; if (!c) return false;
  const ev = EVENTS[c.e];
  if (ev.text) { run.phase = 'event'; run.at = i; return true; }
  settle(run, ev, ev.c[0], c.u, c.j, c);
  return true;
}
function chooseWay(i) {
  const run = X().run; if (!run) return false;
  if (run.phase === 'end') return finishEnd(i);
  const ev = run.phase === 'event' ? EVENTS[run.cards[run.at].e] : run.phase === 'site' ? SITES[run.site] : null;
  const ch = ev && ev.c[i];
  if (!ch || (ch.need && !run.items.includes(ch.need))) return false;
  if (run.phase === 'event') { const c = run.cards[run.at]; settle(run, ev, ch, c.u, c.j, c); }
  else settle(run, ev, ch, run.u, run.jit, null);
  return true;
}
function useItem(id) {
  const run = X().run; if (!run || !run.items.includes(id)) return '지금은 쓸 수 없습니다';
  if (id === 'bread') {
    if (run.phase === 'down') { useUp(run, id); run.hp = 1; run.out = { icon: '🍞', text: '마지막 빵을 나누어 먹고 일어섰다. 부스러기까지 셌다.', ok: true, hp: 1 }; openWay(run); return true; }
    if (run.hp >= MAX_HP) return '아직 배가 부릅니다';
    useUp(run, id); run.hp++; run.out = { icon: '🍞', text: '길가에 앉아 말린 빵을 나누어 먹었다. 이가 튼튼한 순서로 먹었다.', ok: true, hp: 1 };
    return true;
  }
  if (id === 'map') {
    if (run.phase !== 'fork') return '갈림길에서만 펼 수 있습니다';
    useUp(run, id); run.out = { icon: '🗺️', text: '지도 조각을 맞춰 보니 다른 길이 나왔다. 위아래는 아직 모른다.', ok: true };
    openWay(run); return true;
  }
  return `${ITEMS[id].name}: ${ITEMS[id].desc}`;
}

// ---------- 돌아오기 ----------
const dupGold = run => Math.max(5, Math.round((run ? run.inc.gold : income(1).gold) * 14));
function finishEnd(i) {
  const run = X().run, pickd = ENDS[run.region].c[i];
  if (!pickd) return false;
  const x = X(), rel = RELIC[pickd[1]];
  run.depth = DEPTH;
  const l = lootFor(run, 'mix', 1, DEPTH, run.jit);
  addLoot(run, l);
  const dup = !!x.relics[rel.id];
  if (dup) { run.loot.gold = (run.loot.gold || 0) + dupGold(run); x.relics[rel.id].n++; }
  else x.relics[rel.id] = { n: 1, at: Math.floor(G.gt) };
  x.best[run.region] = DEPTH; x.fulls[run.region]++; x.full++;
  finish('full', { relic: rel.id, dup, text: pickd[2] });
  return true;
}
function goHome() {
  const run = X().run;
  if (!run || run.depth < 1 || !['fork', 'site', 'end'].includes(run.phase)) return false;
  X().back++;
  finish('back', {});
  return true;
}
function goTired() {
  const run = X().run;
  if (!run || run.phase !== 'down') return false;
  X().tired++;
  const all = floorLoot(run.loot), keep = {}, left = {};
  for (const r in all) { keep[r] = Math.floor(all[r] * KEEP_TIRED); left[r] = all[r] - keep[r]; }
  run.loot = keep; run.min *= KEEP_TIRED;
  finish('tired', { left });
  return true;
}
function finish(result, extra) {
  const x = X(), run = x.run, loot = floorLoot(run.loot), R = REGIONS[run.region];
  x.run = null;
  gain(loot, { over: true });
  x.last = Object.assign({ region: run.region, depth: run.depth, result, loot, min: Math.round(run.min * 10) / 10, pile: run.pile.slice(-10), doubled: false }, extra);
  const got = resStr(loot);
  if (result === 'full') log('🏆', `${R.name}의 끝까지 다녀왔다. ${extra.dup ? '이미 있는 유물은 금화로 바꾸었다' : `${j(RELIC[extra.relic].name, '을')} 진열장에 모셨다`}. (${got})`, 'gain');
  else if (result === 'back') log('🧭', `${R.name}에서 ${run.depth}걸음을 다녀왔다. (${got || '빈손'})`, 'gain');
  else log('🥾', `${R.name}에서 지쳐 돌아왔다. 짐은 절반도 못 챙겼다. (${got || '빈손'})`, 'loss');
  emit('explore-end', { region: run.region, depth: run.depth, result });
  if (extra.relic && !extra.dup) emit('relic', { id: extra.relic });
  if (run.guest && typeof offerRecruit === 'function') try { offerRecruit('explore'); } catch (e) { console.error(e); }
  markDirty();
}

// ---------- 원정대 기운 ----------
function addExpedition(n) {
  if (!G || !G.explore) return 0;
  const x = X(), before = x.chg;
  x.chg = clamp(x.chg + (n | 0 || 1), 0, Math.max(CHARGE_OVER, x.chg));
  if (x.chg >= MAX_CHARGE) x.acc = 0;
  markDirty();
  return x.chg - before;
}
window.addExpedition = addExpedition;

// ---------- 지역 그림 (390x190, 옆으로 흐르도록 560까지 그림) ----------
const ART_CACHE = {};
function sr(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const f1 = n => Math.round(n * 10) / 10;
function hill(y, amp, step, seed, fill, extra) {
  const r = sr(seed); let d = `M-30,200 L-30,${y}`, px = -30, py = y;
  for (let x = -30 + step; x <= 600; x += step) { const ny = y - r() * amp; d += ` Q${f1(px + step / 2)},${f1(Math.min(py, ny) - amp * 0.25)} ${x},${f1(ny)}`; px = x; py = ny; }
  return `<path d="${d} L600,200 Z" fill="${fill}" ${extra || ''}/>`;
}
function crag(y, amp, step, seed, fill, snow) {
  const r = sr(seed); let d = `M-30,200 L-30,${y}`, caps = '';
  for (let x = -30; x < 600; x += step) {
    const h = amp * (0.55 + r() * 0.45), mx = x + step * (0.4 + r() * 0.2), py = y - h;
    d += ` L${f1(mx)},${f1(py)} L${x + step},${f1(y - r() * amp * 0.15)}`;
    if (snow) caps += `<path d="M${f1(mx)},${f1(py)} l${f1(-step * 0.16)},${f1(h * 0.36)} l${f1(step * 0.08)},-4 l${f1(step * 0.07)},6 l${f1(step * 0.08)},-7 l${f1(step * 0.1)},4 Z" fill="${snow}"/>`;
  }
  return `<path d="${d} L600,200 Z" fill="${fill}"/>${caps}`;
}
function fir(x, y, h, fill) {
  const w = h * 0.42;
  return `<path d="M${f1(x)},${f1(y - h)} l${f1(w * 0.42)},${f1(h * 0.34)} l${f1(-w * 0.16)},0 l${f1(w * 0.42)},${f1(h * 0.3)} l${f1(-w * 0.18)},0 l${f1(w * 0.44)},${f1(h * 0.28)} l${f1(-w * 0.8)},0 l0,${f1(h * 0.08)} l${f1(-w * 0.26)},0 l0,${f1(-h * 0.08)} l${f1(-w * 0.8)},0 l${f1(w * 0.44)},${f1(-h * 0.28)} l${f1(-w * 0.18)},0 l${f1(w * 0.42)},${f1(-h * 0.3)} l${f1(-w * 0.16)},0 Z" fill="${fill}"/>`;
}
const firs = (n, y, h0, h1, seed, fill) => { const r = sr(seed); let s = ''; for (let i = 0; i < n; i++) s += fir(-20 + (610 / n) * (i + r() * 0.7), y + r() * 6, h0 + r() * (h1 - h0), fill); return s; };
const grad = (id, stops, v) => `<linearGradient id="${id}" x1="0" y1="0" x2="${v ? 1 : 0}" y2="${v ? 0 : 1}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
const glow = (id, c) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity=".95"/><stop offset=".35" stop-color="${c}" stop-opacity=".45"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const fogBand = (y, h, c, o, cls) => `<g class="${cls}"><ellipse cx="90" cy="${y}" rx="190" ry="${h}" fill="${c}" opacity="${o}"/><ellipse cx="380" cy="${y + 5}" rx="230" ry="${h * 0.8}" fill="${c}" opacity="${o * 0.85}"/><ellipse cx="590" cy="${y - 3}" rx="150" ry="${h}" fill="${c}" opacity="${o}"/></g>`;

// 각 지역: 하늘, 먼 곳, 가운데, 가까운 곳 (p = 색 이름이 겹치지 않게 붙이는 말)
const SCENES = [
  // 안개 숲
  p => {
    const r = sr(77); let wisps = '';
    for (let i = 0; i < 6; i++) wisps += `<g class="x-float" style="animation-delay:-${f1(i * 0.9)}s"><circle cx="${f1(60 + i * 86 + r() * 30)}" cy="${f1(98 + r() * 34)}" r="9" fill="url(#${p}w)"/><circle cx="0" cy="0" r="0"/></g>`;
    const trunk = (x, w, lean) => `<path d="M${x},196 C${x + 3},140 ${x - 4 + lean},70 ${x + lean},-10 L${x + w + lean},-10 C${x + w - 5 + lean},70 ${x + w + 2},140 ${x + w + 9},196 Z" fill="#1d3129"/><path d="M${x + w * 0.5 + lean * 0.6},64 q26,-10 34,-34 M${x + 4 + lean * 0.5},92 q-22,-8 -30,-26" stroke="#1d3129" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M${x + 4},180 C${x + 6},130 ${x + lean * 0.8},80 ${x + 3 + lean},0" stroke="#3b5a4a" stroke-width="2" fill="none" opacity=".7"/>`;
    const shroom = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-3,0 L-2,-10 L3,-10 L4,0 Z" fill="#efe3c6"/><path d="M-11,-9 Q0,-24 12,-9 Z" fill="#b8493a"/><circle cx="-3" cy="-13" r="1.7" fill="#f6e6d3"/><circle cx="4" cy="-12" r="1.4" fill="#f6e6d3"/></g>`;
    return { defs: grad(p + 's', [[0, '#7fa79b'], [0.55, '#c3d5bd'], [1, '#ece6c4']]) + glow(p + 'w', '#c9fff0') + glow(p + 'm', '#fffbe0'),
      sky: `<circle cx="262" cy="52" r="58" fill="url(#${p}m)"/><circle cx="262" cy="52" r="17" fill="#fffbe4" opacity=".85"/>`,
      far: firs(17, 134, 48, 88, 11, '#93b3a2') + fogBand(128, 17, '#e8efdc', 0.62, 'x-drift slow'),
      mid: firs(13, 158, 70, 122, 23, '#4f7867') + hill(158, 7, 62, 9, '#436a5a') + fogBand(153, 11, '#dfe9d6', 0.42, 'x-drift') + wisps,
      near: trunk(24, 25, 8) + trunk(322, 30, -10) + trunk(505, 24, 6) + hill(172, 9, 64, 5, '#1d3129') + shroom(96, 175, 0.9) + shroom(111, 178, 0.6) + shroom(296, 175, 0.8) + shroom(448, 176, 1) };
  },
  // 가라앉은 수도원
  p => {
    const win = (x, y, w, h, lit) => `<path d="M${x},${y + h} V${y + h * 0.45} Q${x},${y + h * 0.12} ${x + w / 2},${y} Q${x + w},${y + h * 0.12} ${x + w},${y + h * 0.45} V${y + h} Z" fill="${lit ? '#ffd98a' : '#1b2347'}"/>`;
    const abbey = `<g><path d="M150,124 V70 L158,63 H282 L290,70 V124 Z" fill="#414a78"/><path d="M150,70 L158,63 H282 L290,70 L276,46 H166 Z" fill="#2c345c"/>
      ${[0, 1, 2, 3, 4].map(i => win(161 + i * 25, 82, 14, 40, i !== 2)).join('')}<path d="M148,124 V70 M172,124 V76 M197,124 V76 M222,124 V76 M247,124 V76 M272,124 V76" stroke="#586397" stroke-width="3"/>
      <path d="M288,124 V34 H326 V124 Z" fill="#4c5688"/><path d="M288,34 V124 H296 V34 Z" fill="#6672a8"/><path d="M284,35 L307,-8 L330,35 Z" fill="#2c345c"/><path d="M307,-8 V-20 M302,-15 H312" stroke="#d9c08a" stroke-width="2"/>${win(299, 44, 16, 26, true)}<circle cx="307" cy="86" r="9" fill="#ffd98a"/><path d="M307,77 V95 M298,86 H316 M301,80 L313,92 M313,80 L301,92" stroke="#4c5688" stroke-width="1.6"/>
      <path d="M104,124 V84 Q104,66 118,62 L112,70 Q128,58 138,74 V124 H130 V92 Q121,74 112,92 V124 Z" fill="#414a78"/><path d="M428,124 V80 l6,-9 6,10 5,-6 5,12 V124 Z" fill="#414a78"/><path d="M470,124 V96 q10,-20 20,0 V124 h-5 V100 q-5,-9 -10,0 V124 Z" fill="#414a78"/></g>`;
    let rip = ''; const r = sr(31);
    for (let i = 0; i < 26; i++) rip += `M${f1(r() * 560)},${f1(130 + i * 2.1)} h${f1(14 + r() * 40)} `;
    let reeds = ''; for (let i = 0; i < 30; i++) { const x = i < 15 ? 6 + i * 4 : 400 + i * 5, h = 24 + r() * 28; reeds += `M${f1(x)},196 q${f1(r() * 6 - 3)},${f1(-h * 0.6)} ${f1(r() * 10 - 3)},${f1(-h)} `; }
    return { defs: grad(p + 's', [[0, '#1f2b57'], [0.42, '#6a6397'], [0.66, '#e79f84']]) + grad(p + 'w', [[0, '#c98f8b'], [0.18, '#5e669c'], [1, '#162144']]) + glow(p + 'm', '#ffeccb'),
      sky: `<g fill="#fff6df" opacity=".8"><circle cx="40" cy="20" r="1"/><circle cx="96" cy="38" r="1.3"/><circle cx="150" cy="14" r="1"/><circle cx="220" cy="28" r=".9"/><circle cx="352" cy="42" r="1.2"/></g><circle cx="78" cy="54" r="46" fill="url(#${p}m)"/><circle cx="78" cy="54" r="19" fill="#fff0d2"/><circle cx="72" cy="49" r="3.5" fill="#ecd4ae"/><circle cx="84" cy="60" r="2.4" fill="#ecd4ae"/>`,
      far: hill(116, 26, 78, 8, '#5b5c92') + hill(122, 14, 52, 19, '#484d80'),
      mid: `<rect x="-30" y="122" width="640" height="80" fill="url(#${p}w)"/>${abbey}<g transform="translate(0,246) scale(1,-1)" opacity=".32">${abbey}</g><path d="${rip}" stroke="#f7d6b8" stroke-width="1" opacity=".42" class="x-ripple" fill="none"/>`,
      near: `<g class="x-bob"><path d="M352,170 q26,13 54,0 l-7,12 h-40 Z" fill="#3a2a22"/><path d="M352,170 q26,8 54,0" stroke="#8a6a3c" stroke-width="2" fill="none"/><path d="M378,170 V150" stroke="#8a6a3c" stroke-width="2"/><circle cx="378" cy="149" r="11" fill="url(#${p}m)"/><circle cx="378" cy="149" r="3" fill="#ffe2a0"/></g><path d="${reeds}" stroke="#0f1833" stroke-width="2.2" fill="none" stroke-linecap="round"/>` + hill(182, 4, 80, 4, '#10193a') };
  },
  // 바람 고개
  p => {
    const mill = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-15,0 L-9,-54 H9 L15,0 Z" fill="#f3e0b4"/><path d="M2,-54 H9 L15,0 H4 Z" fill="#cfa66a"/><path d="M-12,-53 Q0,-74 12,-53 Z" fill="#9b4a2a"/><path d="M-5,0 V-13 Q0,-19 5,-13 V0 Z" fill="#6b4524"/><rect x="-3" y="-38" width="6" height="8" fill="#6b4524"/><g transform="translate(0,-56)"><g class="x-spin">${[0, 90, 180, 270].map(a => `<g transform="rotate(${a + 20})"><path d="M0,0 V-44" stroke="#6b4524" stroke-width="2.4"/><path d="M1,-12 H12 V-43 H1 Z" fill="#fff3d3" stroke="#a5763f" stroke-width="1"/><path d="M1,-22 H12 M1,-32 H12" stroke="#a5763f" stroke-width=".8"/></g>`).join('')}</g><circle r="3.6" fill="#6b4524"/></g></g>`;
    const r = sr(5); let grass = '', flags = '';
    for (let i = 0; i < 74; i++) { const x = -10 + i * 8, h = 9 + r() * 14; grass += `M${f1(x)},${f1(181 + r() * 8)} q${f1(4 + r() * 3)},${f1(-h * 0.8)} ${f1(13 + r() * 6)},${f1(-h)} `; }
    const fc = ['#b9402f', '#f7ead0', '#3f7f86', '#e6b64a'];
    for (let i = 0; i < 9; i++) { const x = 306 + i * 13, y = 92 + Math.sin(i / 8 * 3.14) * 13; flags += `<path class="x-flap" style="animation-delay:-${f1(i * 0.17)}s" d="M${f1(x)},${f1(y)} l11,3 l-3,13 l-10,-3 Z" fill="${fc[i % 4]}"/>`; }
    return { defs: grad(p + 's', [[0, '#e9994a'], [0.5, '#f8cf7c'], [1, '#fff1c9']]) + glow(p + 'm', '#fffbe6'),
      sky: `<circle cx="318" cy="44" r="60" fill="url(#${p}m)"/><circle cx="318" cy="44" r="20" fill="#fffdf0"/><g fill="#fff4da" opacity=".85" class="x-drift slow"><path d="M20,34 q30,-18 62,-6 q22,-10 44,4 q-50,10 -106,2 Z"/><path d="M180,24 q24,-13 48,-3 q16,-6 30,3 q-34,8 -78,0 Z"/><path d="M400,64 q30,-15 60,-4 q22,-7 38,5 q-44,8 -98,-1 Z"/></g>`,
      far: crag(126, 56, 92, 13, '#dba468') + hill(134, 22, 86, 21, '#c98a4c'),
      mid: hill(150, 26, 118, 3, '#a7752f') + mill(196, 136, 1.05) + mill(462, 138, 0.8) + `<path d="M300,152 V84 M424,150 V84" stroke="#5f3f1f" stroke-width="3"/><path d="M300,88 Q362,116 424,88" stroke="#7b5a34" stroke-width="1.2" fill="none"/>${flags}`,
      near: hill(174, 11, 90, 9, '#6d6424') + `<path d="${grass}" stroke="#4b4a19" stroke-width="2.2" fill="none" stroke-linecap="round"/><g stroke="#fffaf0" stroke-width="2" fill="none" stroke-linecap="round" opacity=".75" class="x-gust"><path d="M30,72 h70 q14,0 12,-11 q-3,-8 -11,-3"/><path d="M150,112 h96 q12,0 10,9 q-3,7 -10,3"/><path d="M322,66 h58"/></g><g class="x-hat"><ellipse cx="96" cy="100" rx="16" ry="4" fill="#4a2e18"/><path d="M86,99 V86 Q96,82 106,86 V99 Z" fill="#5f3c20"/><path d="M86,96 H106" stroke="#c9a24a" stroke-width="3"/></g>` };
  },
  // 거인의 채석터
  p => {
    const block = (x, y, w, h, d) => `<path d="M${x},${y} h${w} v${h} h${-w} Z" fill="#a85e3c"/><path d="M${x},${y} l${d},${-d * 0.6} h${w} l${-d},${d * 0.6} Z" fill="#e2a676"/><path d="M${x + w},${y} l${d},${-d * 0.6} v${h} l${-d},${d * 0.6} Z" fill="#6f3722"/><path d="M${x + w * 0.3},${y + 3} v${h - 6} M${x + w * 0.65},${y + 4} v${h - 9}" stroke="#8c4a2e" stroke-width="1.3"/>`;
    const strata = (x0, x1, ys, c) => `<path d="${ys.map(y => `M${x0},${y} q${(x1 - x0) / 4},4 ${(x1 - x0) / 2},0 t${(x1 - x0) / 2},0`).join(' ')}" stroke="${c}" stroke-width="2" fill="none" opacity=".55"/>`;
    const face = `<g><path d="M186,160 V74 Q190,38 232,32 Q282,28 292,68 L298,160 Z" fill="#c37c54"/><path d="M262,33 Q288,40 292,68 L298,160 H270 Q282,96 262,33 Z" fill="#9c5638"/><path d="M196,82 q16,-11 32,-2 M250,80 q16,-9 30,2" stroke="#74381f" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M203,93 q10,7 21,0 M255,92 q10,7 20,0" stroke="#5c2a17" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M237,84 L230,113 Q240,121 250,113 L246,84 Z" fill="#dc9a6e"/><path d="M246,84 L250,113 Q246,117 242,117 Z" fill="#9c5638"/><path d="M214,129 q24,8 50,-1" stroke="#5c2a17" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M224,141 q15,5 31,0" stroke="#8c4a2e" stroke-width="3" fill="none"/><path d="M186,74 Q180,60 192,50 M196,46 l8,-10 M212,38 l6,-9" stroke="#8c4a2e" stroke-width="3" fill="none"/></g>`;
    const crane = `<g stroke="#5b3517" fill="none" stroke-linecap="round"><path d="M352,162 L372,44 L392,162 M360,118 H384 M356,142 H388" stroke-width="4"/><path d="M340,66 L440,30" stroke-width="5"/><path d="M372,46 L436,32" stroke-width="2"/><g class="x-sway"><path d="M434,33 V92" stroke-width="1.8"/></g></g><g class="x-sway">${block(420, 94, 26, 18, 9)}</g>`;
    return { defs: grad(p + 's', [[0, '#b95f45'], [0.5, '#eba671'], [1, '#fbdfb0']]) + glow(p + 'm', '#fff0cf'),
      sky: `<circle cx="112" cy="58" r="52" fill="url(#${p}m)"/><circle cx="112" cy="58" r="17" fill="#fff3d6"/><g stroke="#7d3f2b" stroke-width="1.6" fill="none"><path d="M52,34 q5,-5 9,0 q5,-5 9,0"/><path d="M78,24 q4,-4 7,0 q4,-4 7,0"/></g>`,
      far: `<path d="M-30,200 V96 H26 L38,66 H112 L122,92 H176 L190,58 H330 L342,88 H392 L404,60 H498 L512,94 H600 V200 Z" fill="#d48f63"/>` + strata(38, 112, [78, 90], '#a9613f') + strata(190, 330, [72, 86], '#a9613f') + strata(404, 498, [74, 88], '#a9613f'),
      mid: `<path d="M-30,200 V122 H44 V104 H104 V128 H168 V200 Z" fill="#b26a45"/><path d="M-30,122 H44 V126 H-30 Z M44,104 H104 V108 H44 Z M104,128 H168 V132 H104 Z" fill="#e2a676"/><path d="M300,200 V134 H346 V118 H470 V104 H600 V200 Z" fill="#b26a45"/><path d="M300,134 H346 V138 H300 Z M346,118 H470 V122 H346 Z M470,104 H600 V108 H470 Z" fill="#e2a676"/>${face}${crane}`,
      near: hill(176, 6, 70, 12, '#5d2f1e') + block(18, 146, 44, 30, 14) + block(60, 158, 26, 20, 9) + block(318, 152, 36, 25, 12) + block(486, 142, 52, 34, 15) + `<path d="M128,178 l30,-24 M150,150 q12,2 17,13" stroke="#3a2416" stroke-width="4" fill="none" stroke-linecap="round"/>` };
  },
  // 얼어붙은 호수
  p => {
    const r = sr(47); let stars = '', snow = '';
    for (let i = 0; i < 40; i++) stars += `<circle cx="${f1(r() * 560)}" cy="${f1(r() * 74)}" r="${f1(0.5 + r() * 1)}"/>`;
    for (let i = 0; i < 26; i++) snow += `<circle class="x-snow" style="animation-delay:-${f1(r() * 7)}s;animation-duration:${f1(5 + r() * 4)}s" cx="${f1(r() * 560)}" cy="0" r="${f1(1 + r() * 1.7)}"/>`;
    const roof = (x, y, s, smoke) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-30,4 L-16,-22 H18 L34,4 Z" fill="#5d4a58"/><path d="M-32,0 L-17,-26 H19 L36,0 L27,0 Q22,-5 17,0 Q10,6 4,0 Q-4,-6 -10,1 Q-18,6 -22,0 Z" fill="#f2f8fd"/><path d="M6,-26 V-42 H15 V-26 Z" fill="#7a5f63"/><path d="M4,-42 H17 V-46 H4 Z" fill="#f2f8fd"/><path d="M-14,-6 h9 v8 h-9 Z" fill="#ffcf78"/>${smoke ? '<g class="x-smoke" fill="#dfeaf2"><circle cx="11" cy="-52" r="5"/><circle cx="14" cy="-60" r="7"/><circle cx="11" cy="-70" r="9"/></g>' : ''}<ellipse cx="2" cy="6" rx="42" ry="4" fill="#4f7f9d" opacity=".5"/></g>`;
    return { defs: grad(p + 's', [[0, '#0a1433'], [0.45, '#1c3f6b'], [0.72, '#5f9db4']]) + grad(p + 'i', [[0, '#cfeaf2'], [0.4, '#8dc0d4'], [1, '#3f7595']]) + grad(p + 'a', [[0, '#7bffc6', 0], [0.55, '#7bffc6', 0.75], [1, '#8fd8ff', 0]]) + grad(p + 'b', [[0, '#ff9ee2', 0], [0.6, '#b78bff', 0.6], [1, '#7bffc6', 0]]),
      sky: `<g fill="#fff" opacity=".85">${stars}</g><g class="x-aurora"><path d="M-60,58 Q50,8 150,42 T330,32 T640,52 L640,16 Q470,-14 330,-6 T150,2 T-60,14 Z" fill="url(#${p}a)"/><path d="M-60,74 Q90,34 240,60 T440,52 T640,72 L640,44 Q450,22 330,26 T90,30 T-60,40 Z" fill="url(#${p}b)"/></g>`,
      far: crag(120, 74, 104, 17, '#3f6488', '#e9f4fb') + crag(122, 38, 66, 29, '#5c86a6', '#f4fafd'),
      mid: `<rect x="-30" y="118" width="640" height="84" fill="url(#${p}i)"/><path d="M-30,120 q60,-6 130,-1 t170,0 t160,-1 t170,2 v5 H-30 Z" fill="#f2f9fc"/><g stroke="#f4fcff" stroke-width="1.3" fill="none" opacity=".85"><path d="M40,142 l38,8 l22,-7 l30,12 M78,150 l-10,14 l16,10 M250,136 l30,10 l44,-6 M280,146 l8,18 l-18,10 M400,148 l36,-8 l30,10 M436,140 l12,-10"/></g>${roof(166, 142, 0.95, true)}${roof(330, 134, 0.62, false)}${roof(486, 146, 1, true)}`,
      near: hill(178, 9, 84, 6, '#eaf5fa') + fir(14, 182, 74, '#17324c') + fir(40, 186, 52, '#21425f') + fir(560, 184, 80, '#17324c') + `<g transform="translate(296,176)"><circle cy="-6" r="11" fill="#fff"/><circle cy="-22" r="8" fill="#fff"/><circle cx="-3" cy="-24" r="1.2" fill="#20303f"/><circle cx="3" cy="-24" r="1.2" fill="#20303f"/><path d="M0,-21 l9,2 l-9,1 Z" fill="#e58a3a"/><path d="M-7,-15 h14 l3,8 h-4 l-2,-5 h-11 Z" fill="#a8362c"/><path d="M10,-10 L25,-20" stroke="#5a4028" stroke-width="2"/></g><g fill="#fff" opacity=".9">${snow}</g>` };
  },
  // 옛 왕의 길
  p => {
    const col = (x, y, s, broken) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-11,0 H11 V-7 H-11 Z" fill="#c29a86"/><path d="M-8,-7 V${broken ? -46 : -86} ${broken ? 'l5,-6 l4,5 l4,-8 l3,6' : 'H8'} V-7 Z" fill="#a97c78"/><path d="M-8,-7 V${broken ? -46 : -86} h5 V-7 Z" fill="#e2b89a"/><path d="M-1,-9 V${broken ? -48 : -84} M3,-9 V${broken ? -44 : -84}" stroke="#7d5563" stroke-width="1.3"/>${broken ? '' : '<path d="M-13,-86 H13 V-95 H-13 Z" fill="#d6ab93"/>'}</g>`;
    const statue = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-14,0 H14 V-15 H-14 Z" fill="#8d6370"/><path d="M-14,-15 H14 V-19 H-14 Z" fill="#c29a86"/><path d="M-11,-19 Q-9,-58 0,-60 Q9,-58 11,-19 Z" fill="#a97c78"/><path d="M-11,-19 Q-9,-58 0,-60 Q-5,-40 -4,-19 Z" fill="#d6ab93"/><circle cy="-66" r="7" fill="#c29a86"/><path d="M-7,-71 l2,-8 l3,5 l2,-7 l2,7 l3,-5 l2,8 Z" fill="#f0c86a"/><path d="M8,-46 L23,-40 L21,-36 L7,-38 Z" fill="#c29a86"/><path d="M-9,-46 V-10" stroke="#5a3a54" stroke-width="2.4"/></g>`;
    const banner = (x, y) => `<path d="M${x},${y} V${y - 74}" stroke="#2a1738" stroke-width="3.4"/><g class="x-flap"><path d="M${x + 1},${y - 72} h25 v38 l-12,-8 l-13,8 Z" fill="#9b2d24"/><path d="M${x + 13},${y - 64} l3,6 h6 l-5,5 l2,7 l-6,-4 l-6,4 l2,-7 l-5,-5 h6 Z" fill="#f0c86a"/></g>`;
    const r = sr(61); let petals = '';
    for (let i = 0; i < 16; i++) petals += `<path class="x-petal" style="animation-delay:-${f1(r() * 9)}s;animation-duration:${f1(7 + r() * 5)}s" d="M${f1(r() * 600)},-6 q5,-4 7,2 q-3,5 -7,-2 Z" fill="#ffd98a"/>`;
    return { defs: grad(p + 's', [[0, '#2b1c4b'], [0.45, '#8f4673'], [0.72, '#f4a866']]) + grad(p + 'r', [[0, '#f6c98c'], [1, '#6b4358']]) + glow(p + 'm', '#ffe9a8'),
      sky: `<g fill="#ffeecb" opacity=".8"><circle cx="30" cy="18" r="1.1"/><circle cx="112" cy="30" r="1"/><circle cx="330" cy="16" r="1.2"/><circle cx="366" cy="40" r=".9"/></g><circle cx="222" cy="102" r="94" fill="url(#${p}m)"/><circle cx="222" cy="102" r="36" fill="#ffe7a6"/><g fill="#5b2f5f" opacity=".45"><path d="M10,58 q34,-10 80,-2 q-30,9 -80,2 Z"/><path d="M280,46 q40,-11 92,0 q-40,9 -92,0 Z"/></g>`,
      far: `<path d="M-30,200 V124 Q60,108 150,120 T360,118 T600,122 V200 Z" fill="#6b3a64"/><path d="M178,122 V92 h7 v-10 h5 v10 h7 V70 l8,-16 l8,16 v14 h8 V60 l9,-20 l9,20 v24 h7 V74 l8,-14 l8,14 v18 h6 v-8 h5 v38 Z" fill="#55305c"/><g fill="#ffd98a"><rect x="203" y="78" width="3" height="6"/><rect x="228" y="70" width="3" height="7"/><rect x="250" y="84" width="3" height="5"/></g>`,
      mid: `<path d="M214,120 H234 L372,202 H60 Z" fill="url(#${p}r)"/><path d="M205,126 H240 M192,134 H254 M172,146 H276 M146,162 H304 M112,182 H338" stroke="#5a3450" stroke-width="1.5" opacity=".55"/><path d="M222,120 L214,134 M228,134 L232,146 M206,146 L190,162 M244,162 L258,182 M176,162 L158,182" stroke="#5a3450" stroke-width="1.2" opacity=".45"/>${col(172, 134, 0.42)}${col(268, 134, 0.42)}${col(146, 146, 0.62, true)}${col(296, 146, 0.62)}${statue(108, 162, 0.8)}${col(336, 164, 0.92, true)}${col(420, 160, 0.9)}${statue(478, 164, 0.95)}${col(528, 162, 0.9, true)}`,
      near: hill(182, 5, 74, 14, '#2a1738') + banner(34, 188) + banner(388, 188) + `<g transform="translate(300,186) rotate(-7)"><path d="M0,0 h62 v-15 h-62 Z" fill="#4a2c50"/><path d="M0,-15 h62 v5 h-62 Z" fill="#8d6370"/><path d="M12,-10 v10 M26,-10 v10 M40,-10 v10 M52,-10 v10" stroke="#2a1738" stroke-width="1.5"/></g>${petals}` };
  },
];

// 원정대: 등불을 든 길잡이와 손수레. 짐이 수레 위에 쌓인다
const PILE_AT = [[-9, -21], [5, -21], [-2, -31], [-16, -20], [12, -20], [-9, -31], [6, -32], [-2, -41], [-13, -40], [9, -42]];
function partySvg(pile, isNew) {
  const items = pile.slice(-10);
  return `<g class="x-party">
    <g transform="translate(150,172)"><g class="x-cart"><path d="M-24,-16 H20 L16,-3 H-20 Z" fill="#6b4524" stroke="#2a1a0c" stroke-width="1.4"/><path d="M-22,-11 H18" stroke="#a5763f" stroke-width="1.6"/><path d="M20,-14 L44,-19" stroke="#2a1a0c" stroke-width="3" stroke-linecap="round"/>
    ${items.map((ic, i) => `<text x="${PILE_AT[i][0]}" y="${PILE_AT[i][1] + 4}" class="x-pile${isNew && i === items.length - 1 ? ' drop' : ''}">${ic}</text>`).join('')}
    <path d="M-24,-16 H20" stroke="#8a5c30" stroke-width="3"/><g class="x-wheel"><circle cy="0" cx="-3" r="8.5" fill="#3a2614" stroke="#a5763f" stroke-width="2"/><path d="M-3,-8 V8 M-11,0 H5" stroke="#a5763f" stroke-width="1.6"/></g></g>
    <g class="x-walker"><path d="M42,7 L45,-20 Q50,-34 58,-20 L62,7 Z" fill="#7c2219" stroke="#210d09" stroke-width="1.2"/><path d="M50,-31 Q58,-31 61,-18 L62,7 H55 Z" fill="#53140e"/><circle cx="53" cy="-28" r="7.4" fill="#53140e"/><path d="M50,-31 Q59,-33 60,-26 Q59,-21 53,-22 Z" fill="#f0c9a0"/><path d="M56,-14 L70,-19" stroke="#53140e" stroke-width="4.4" stroke-linecap="round"/><path d="M70,-21 V-13" stroke="#2a1a0c" stroke-width="1.4"/><circle class="x-lamp" cx="70" cy="-9" r="21" fill="url(#xlamp)"/><rect x="66.6" y="-13" width="7" height="9" rx="1.5" fill="#ffe08a" stroke="#4a2f14" stroke-width="1.2"/></g></g></g>`;
}
// opts: depth(걸음), from(이전 걸음), party(짐 목록), still(멈춘 그림)
function scene(i, o) {
  o = o || {};
  const p = 'x' + i + (o.still ? 't' : 'm');
  const key = p, S = ART_CACHE[key] || (ART_CACHE[key] = SCENES[i](p));
  const d = o.depth || 0, from = o.from === undefined ? d : o.from;
  const layer = (html, k) => `<g class="x-layer" style="--a:${f1(-from * k)}px;--b:${f1(-d * k)}px">${html}</g>`;
  const dark = Math.min(0.42, d * 0.045);
  return `<svg class="x-svg${o.still ? ' still' : ''}" viewBox="0 0 390 190" preserveAspectRatio="xMidY${o.low ? 'Max' : 'Mid'} slice" aria-hidden="true"><defs>${S.defs}${o.party ? glow('xlamp', '#ffd98a') : ''}${d ? `<radialGradient id="${p}v" cx=".52" cy=".72" r=".75"><stop offset=".3" stop-color="#0a0710" stop-opacity="0"/><stop offset="1" stop-color="#0a0710" stop-opacity="${f1(dark * 2)}"/></radialGradient>` : ''}</defs>
    <rect width="390" height="190" fill="url(#${p}s)"/>${S.sky}${layer(S.far, 3)}${layer(S.mid, 8)}${layer(S.near, 15)}${d ? `<rect width="390" height="190" fill="url(#${p}v)"/>` : ''}${o.party ? partySvg(o.party, o.isNew) : ''}</svg>`;
}

// ---------- 화면 조각 ----------
const ad = (slot, cls) => (typeof adBtn === 'function' ? adBtn(slot, { cls: cls || '' }) || '' : '');
const lootChips = l => RES.filter(r => l && l[r] >= 1).map(r => `<span class="x-chip">${RES_INFO[r].icon}<b>${fmt(l[r])}</b></span>`).join('');
const minText = m => (m >= 1 ? `수입 ${Math.round(m)}분치` : '아직 가볍다');
const pct = v => `${Math.round(v * 100)}%`;
const riskPips = x => `<span class="x-risk r${x}" aria-label="위험 ${x}">${[1, 2, 3].map(i => `<i class="${i <= x ? 'on' : ''}"></i>`).join('')}</span>`;
const oddsCls = p => (p >= 74 ? 'hi' : p >= 55 ? 'mid' : 'lo');
const flame = on => `<svg viewBox="0 0 16 20" class="x-flame${on ? ' on' : ''}" aria-hidden="true"><path d="M8,1 Q15,8 14,13 A6,6 0 0 1 2,13 Q2,9 5,7 Q5,10 7,10 Q9,6 8,1 Z"/></svg>`;
const hpBar = (hp, hurt) => `<div class="x-hp${hurt ? ' hurt' : ''}" role="img" aria-label="기운 ${hp} / ${MAX_HP}"><span>기운</span>${Array.from({ length: MAX_HP }, (_, i) => flame(i < hp)).join('')}</div>`;
function wayDots(run, best) {
  const d = run ? run.depth : 0;
  let h = '';
  for (let i = 1; i <= DEPTH; i++) {
    const cls = [i <= d ? 'done' : '', run && i === d ? 'cur' : '', i === MID ? 'mid' : i === DEPTH ? 'end' : '', !run && i <= best ? 'best' : ''].filter(Boolean).join(' ');
    h += `<i class="${cls}">${i === MID ? '⛺' : i === DEPTH ? '★' : i}</i>`;
  }
  return `<div class="x-way-dots" style="--p:${(Math.max(0, (run ? d : best) - 1) / (DEPTH - 1)).toFixed(3)}" role="img" aria-label="${run ? `${d}걸음째, 모두 ${DEPTH}걸음` : `최고 ${best}걸음`}">${h}</div>`;
}

// ---------- 지역 고르기 ----------
function chargeLine() {
  const x = X(), left = CHARGE_SEC - x.acc;
  const pips = Array.from({ length: Math.max(MAX_CHARGE, x.chg) }, (_, i) => `<i class="${i < x.chg ? 'on' : ''}"></i>`).join('');
  return `<div class="x-charge"><span class="x-pips">${pips}</span><span>원정 채비 <b>${x.chg}</b>${x.chg < MAX_CHARGE ? `<span class="muted"> · ${left < 60 ? '곧' : `${Math.ceil(left / 60)}분 뒤`} 하나 더</span>` : '<span class="muted"> · 모두 준비됨</span>'}</span></div>`;
}
function mapHtml() {
  const x = X(), i = x.region, R = REGIONS[i], cost = foodCost(i), why = startBlock();
  const have = RELICS.filter(r => x.relics[r.id]).length;
  let h = `<div class="x-top">${chargeLine()}<button class="btn sm x-relbtn" data-act="explore:view" data-v="relic">🏺 진열장 ${have}/${RELICS.length}</button></div>`;
  h += `<section class="x-hero" style="--rt:${R.tint}"><div class="x-frame">${scene(i)}<div class="x-name"><h2>${R.name}</h2><span>${x.fulls[i] ? `끝까지 ${x.fulls[i]}번` : x.best[i] ? `최고 ${x.best[i]}걸음` : '아직 가 보지 않은 길'}</span></div>
    <div class="x-mini">${RELICS.filter(r => r.r === i).map(r => `<span class="${x.relics[r.id] ? 'got' : ''}" title="${x.relics[r.id] ? r.name : '아직 찾지 못한 유물'}">${r.icon}</span>`).join('')}</div></div>
    <div class="x-herotext"><p>${R.desc}</p><p class="muted small">${R.tip}</p></div></section>`;
  h += `<div class="x-regions">${REGIONS.map((r, k) => {
    const open = regionOpen(k);
    return `<button class="x-reg${k === i ? ' on' : ''}${open ? '' : ' lock'}" style="--rt:${r.tint}" data-act="explore:region" data-i="${k}" aria-pressed="${k === i}">${scene(k, { still: true })}<span>${open ? r.name : `🔒 ${RANKS[k].name}`}</span></button>`;
  }).join('')}</div>`;
  h += `<div class="card x-kit"><div class="label">챙겨 갈 것 하나</div><div class="x-kits">${KIT.map(k => `<button class="x-kitb${x.kit === k ? ' on' : ''}" data-act="explore:kit" data-k="${k}" aria-pressed="${x.kit === k}"><b>${ITEMS[k].icon}</b><span>${ITEMS[k].name}</span></button>`).join('')}</div><p class="small muted">${ITEMS[x.kit].desc}</p></div>`;
  h += `<div class="x-go"><button class="btn primary big" data-act="explore:go" ${why ? 'disabled' : ''}>원정 출발 <span class="x-cost">${costStr({ food: cost })}</span></button>`;
  if (why && x.chg < 1) h += ad('explore_charge', 'x-adbtn');
  h += `<p class="small muted center">${why && x.chg >= 1 ? esc(why) + '.' : `언제든 짐을 전부 챙겨 돌아올 수 있다. 기운이 바닥나면 짐의 ${pct(KEEP_TIRED)}만 남는다.`}</p></div>`;
  return h;
}

// ---------- 길 위 ----------
const OUT_GOOD = o => o.ok && !o.start;
function outHtml(run) {
  const o = run.out; if (!o) return '';
  const chips = [];
  if (o.gain) chips.push(lootChips(o.gain).replace(/<b>/g, '<b>+'));
  if (o.hp > 0) chips.push(`<span class="x-chip good">기운 <b>+${o.hp}</b></span>`);
  if (o.hp < 0) chips.push(`<span class="x-chip bad">기운 <b>−${-o.hp}</b></span>`);
  if (o.coin) chips.push('<span class="x-chip good">🍀 부적이 대신 닳았다</span>');
  if (o.item) chips.push(`<span class="x-chip good">${ITEMS[o.item].icon} ${ITEMS[o.item].name}</span>`);
  if (o.noRoom) chips.push(`<span class="x-chip">${ITEMS[o.noRoom].icon} 자리가 없어 두고 왔다</span>`);
  return `<div class="x-out ${o.start ? '' : o.ok ? 'ok' : 'no'}${fresh ? ' flip' : ''}"><span class="x-oicon">${o.icon}</span><div><p>${esc(o.text)}</p>${chips.length ? `<div class="x-chips">${chips.join('')}</div>` : ''}</div></div>`;
}
function rewardTag(run, ev, jit) {
  const d = run.depth + 1;
  if (ev.k === 'rest') return run.hp < MAX_HP ? '기운 +1' : '잠깐 숨 돌리기';
  if (ev.k === 'guest') return '이야기';
  if (ev.k === 'item') return '소지품 하나';
  const l = lootFor(run, ev.k, REWARD[ev.x], d, jit).loot;
  if (ev.k === 'mix') return `모둠 짐 🪙${fmt(l.gold || 0)}`;
  return `${KINDS[ev.k].name} +${fmt(l[ev.k] || l.gold || 0)}`;
}
// 실패했을 때 무슨 일이 생기는지 숨기지 않는다
function ifFail(run, x, short) {
  const h = hurtOf(x, run.depth + 1), w = short ? '' : '기운 ';
  if (run.items.includes('coin')) return `<span class="x-if ok">${short ? '' : '실패하면 '}🍀 부적이 막음</span>`;
  return h >= run.hp ? `<span class="x-if fatal">실패하면 ${w}바닥</span>` : `<span class="x-if">실패하면 ${w}−${h}</span>`;
}
function forkHtml(run) {
  const d = run.depth + 1;
  const cards = run.cards.map((c, i) => {
    const ev = EVENTS[c.e], p = chanceOf(run, ev.x, d);
    const need = ev.text && ev.c.find(q => q.need && run.items.includes(q.need));
    return `<button class="x-card r${ev.x}${fresh ? ' deal' : ''}" style="--i:${i}" data-act="explore:card" data-i="${i}"><span class="x-cicon">${KINDS[ev.k].icon}</span><span class="x-chint">${ev.hint}</span><span class="x-crew">${rewardTag(run, ev, c.j)}</span><span class="x-codds">${ev.x ? `${riskPips(ev.x)}<em class="${oddsCls(p)}">성공 ${p}%</em>${ifFail(run, ev.x, true)}` : '<em class="hi">안전</em>'}</span>${need ? `<span class="x-chelp">${ITEMS[need.need].icon} 쓸모 있음</span>` : ev.text ? '<span class="x-chelp dim">방법 여럿</span>' : ''}</button>`;
  }).join('');
  return `<div class="x-label"><span>${d}걸음째 갈림길</span>${run.depth === 0 && X().runs <= 2 ? '<em>위험할수록 보상이 크다</em>' : d === MID - 1 || d === DEPTH - 1 ? `<em>다음 걸음은 ${d === MID - 1 ? '특별한 곳' : '길의 끝'}</em>` : ''}</div><div class="x-fork n${run.cards.length}">${cards}</div>`;
}
function wayBtn(run, ev, ch, i, jit) {
  const d = run.depth + 1, p = chanceOf(run, riskOf(ch), d);
  const has = !ch.need || run.items.includes(ch.need), site = !!ev.name;
  const mult = ch.x ? REWARD[ch.x] : ch.need ? REWARD[ev.x || 2] * 1.15 : ch.heal ? 0.4 : REWARD[0];
  const l = lootChips(lootFor(run, ev.k, mult, d, jit).loot).replace(/<b>/g, '<b>+');
  let tag, sub;
  if (ch.x) { tag = `<em class="${oddsCls(p)}">성공 ${p}%</em>`; sub = `${l}${ifFail(run, ch.x)}`; }
  else if (ch.need) { tag = has ? '<em class="hi">반드시 성공</em>' : `<em class="off">${ITEMS[ch.need].name} 없음</em>`; sub = has ? `${l}<span class="x-if">${ITEMS[ch.need].icon} ${j(ITEMS[ch.need].name, '을')} 쓴다</span>` : ''; }
  else if (ch.heal) { tag = '<em class="hi">안전</em>'; sub = `<span class="x-chip good">기운 <b>+${ch.heal}</b></span>${site ? l : ''}`; }
  else { tag = `<em class="${oddsCls(p)}">성공 ${p}%</em>`; sub = `${l}${ifFail(run, 4)}`; }
  return `<button class="x-way${ch.need ? ' item' : ''}${ch.x ? ' bold' : ''}" data-act="explore:way" data-i="${i}" ${has ? '' : 'disabled'}><span class="x-wtop"><b>${ch.need ? ITEMS[ch.need].icon + ' ' : ''}${ch.l}</b>${tag}</span>${sub ? `<span class="x-wsub">${sub}</span>` : ''}</button>`;
}
function eventHtml(run) {
  const c = run.cards[run.at], ev = EVENTS[c.e];
  return `<div class="x-scene-card${fresh ? ' flip' : ''}"><div class="x-ev"><span class="x-evicon">${ev.icon}</span><p>${esc(ev.text)}</p></div><div class="x-ways">${ev.c.map((ch, i) => wayBtn(run, ev, ch, i, c.j)).join('')}</div></div>`;
}
function siteHtml(run) {
  const s = SITES[run.site];
  return `<div class="x-scene-card special${fresh ? ' flip late' : ''}"><div class="eyebrow">다섯째 걸음, 특별한 곳</div><div class="x-ev"><span class="x-evicon">${s.icon}</span><div><h3>${s.name}</h3><p>${esc(s.text)}</p></div></div><div class="x-ways">${s.c.map((ch, i) => wayBtn(run, { ...s, x: 2 }, ch, i, run.jit)).join('')}</div></div>`;
}
function endHtml(run) {
  const e = ENDS[run.region], x = X();
  return `<div class="x-scene-card special end${fresh ? ' flip late' : ''}"><div class="eyebrow">길의 끝</div><div class="x-ev"><span class="x-evicon">${e.icon}</span><div><h3>${e.name}</h3><p>${esc(e.text)}</p></div></div><div class="x-ways">${e.c.map(([l, id], i) => {
    const got = x.relics[id];
    return `<button class="x-way relic" data-act="explore:way" data-i="${i}"><span class="x-wtop"><b><span class="x-shade${got ? ' got' : ''}">${RELIC[id].icon}</span> ${l}</b><em class="hi">${got ? `금화 +${fmt(dupGold(run))}` : '새 유물'}</em></span><span class="x-wsub">${got ? `${j(RELIC[id].name, '은')} 이미 진열장에 있다` : esc(RELIC[id].clue)}</span></button>`;
  }).join('')}</div></div>`;
}
function downHtml(run) {
  const all = floorLoot(run.loot), keep = {};
  for (const r in all) keep[r] = Math.floor(all[r] * KEEP_TIRED);
  const revive = run.revived ? '' : ad('explore_revive', 'x-adbtn');
  return `<div class="x-scene-card down${fresh ? ' flip late' : ''}"><div class="x-ev"><span class="x-evicon">🥾</span><div><h3>기운이 바닥났다</h3><p>${TIRED[run.down || 0]}</p></div></div>
    <div class="x-ways">${revive}${run.items.includes('bread') ? '<button class="x-way item" data-act="explore:item" data-k="bread"><span class="x-wtop"><b>🍞 말린 빵을 나누어 먹는다</b><em class="hi">기운 1로 계속</em></span></button>' : ''}
    <button class="x-way" data-act="explore:tired"><span class="x-wtop"><b>짐을 덜고 돌아간다</b><em class="lo">${pct(KEEP_TIRED)}만 챙김</em></span><span class="x-wsub">${lootChips(keep) || '빈손으로 돌아간다'}</span></button></div></div>`;
}
function bagHtml(run) {
  const chips = lootChips(floorLoot(run.loot));
  let slots = '';
  for (let i = 0; i < BAG_SLOTS; i++) {
    const it = run.items[i];
    slots += it ? `<button class="x-slot" data-act="explore:item" data-k="${it}" aria-label="${ITEMS[it].name}"><b>${ITEMS[it].icon}</b><span>${ITEMS[it].s}</span></button>` : '<span class="x-slot empty"></span>';
  }
  return `<div class="x-bag"><div class="x-loot"><span class="x-lt">수레의 짐 <em>${minText(run.min)}</em></span><div class="x-chips">${chips || '<span class="muted small">비어 있다</span>'}</div></div><div class="x-slots">${slots}</div></div>`;
}
function runHtml(run) {
  const R = REGIONS[run.region], o = run.out || {}, hurt = fresh && o.hp < 0;
  const moved = fresh && !o.start && run.phase !== 'event' && !(o.icon === '🍞' || o.icon === '🗺️');
  let h = `<div class="x-run${hurt ? ' shake' : ''}${run.hp <= 2 && run.phase !== 'down' ? ' low' : ''}" style="--rt:${R.tint}"><div class="x-frame">${scene(run.region, { depth: run.depth, from: moved ? run.depth - 1 : run.depth, party: run.pile, isNew: moved && !!o.gain })}<div class="x-hud">${hpBar(run.hp, hurt)}<span class="x-where">${R.name} <b>${run.depth}</b>/${DEPTH}</span></div></div>${wayDots(run)}`;
  if (run.phase !== 'event') h += outHtml(run);
  h += { fork: forkHtml, event: eventHtml, site: siteHtml, end: endHtml, down: downHtml }[run.phase](run);
  if (run.phase !== 'down') {
    h += bagHtml(run);
    if (run.phase !== 'event') {
      h += run.depth < 1 ? '<p class="small muted center x-first">카드를 골라 첫걸음을 떼십시오.</p>'
        : `<button class="btn x-home" data-act="explore:home"><b>짐을 챙겨 돌아간다</b><span>${run.min >= 1 ? `${minText(run.min)}를 전부 지킨다` : '지금 돌아가면 전부 내 것'}</span></button>`;
    }
  }
  return h + '</div>';
}

// ---------- 돌아온 뒤 ----------
function lastHtmlOf(l) {
  const R = REGIONS[l.region], rel = l.relic && RELIC[l.relic];
  const title = { full: '길의 끝까지 다녀왔다', back: '무사히 돌아왔다', tired: '지쳐서 돌아왔다' }[l.result];
  const line = l.result === 'full' ? l.text : l.result === 'back'
    ? (l.depth >= 8 ? '한 걸음만 더 갔으면 어땠을까. 그래도 짐은 전부 여기 있다.' : l.depth >= 5 ? '욕심을 접는 것도 솜씨다. 짐이 묵직하다.' : '가볍게 다녀왔다. 장화에 흙도 덜 묻었다.')
    : '짐을 많이 두고 왔다. 길은 도망가지 않으니 다시 가면 된다.';
  let h = `<div class="x-run x-end ${l.result}" style="--rt:${R.tint}"><div class="x-frame short">${scene(l.region, { depth: l.depth, party: l.pile || [], low: true })}<div class="x-name"><h2>${title}</h2><span>${R.name} · ${l.depth}걸음</span></div></div>${wayDots({ depth: l.depth })}<p class="center x-line">${esc(line)}</p>`;
  if (rel) h += `<div class="x-relicard${fresh ? ' reveal' : ''}${l.dup ? ' dup' : ''}"><span class="x-ricon">${rel.icon}</span><div><div class="eyebrow">${l.dup ? '이미 있는 유물, 금화로 바꾸었다' : '새 유물'}</div><h3>${rel.name}</h3><p class="small">${esc(rel.lore)}</p><span class="x-chip good">${EFFECT[rel.k]} <b>+${pct(rel.v)}</b></span></div></div>`;
  const rs = RES.filter(r => l.loot[r] >= 1);
  h += `<div class="card x-spoils"><div class="label">가져온 짐 <span class="muted">${l.min >= 1 ? `영지 수입 약 ${Math.round(l.min)}분치` : ''}${l.doubled ? ' · 두 번 받음' : ''}</span></div><div class="x-spoil">${rs.map((r, i) => `<div class="${fresh ? 'pop' : ''}" style="--i:${i}"><span>${RES_INFO[r].icon}</span><b>+${fmt(l.loot[r] * (l.doubled ? 2 : 1))}</b><small>${RES_INFO[r].name}</small></div>`).join('') || '<p class="muted small">빈손이지만 이야깃거리는 얻었다.</p>'}</div>${l.left && lootChips(l.left) ? `<p class="small muted">길에 두고 온 짐: ${resStr(l.left)}</p>` : ''}${rs.length && !l.doubled ? ad('explore_double', 'x-adbtn') : ''}</div>`;
  h += `<div class="x-go"><button class="btn primary big" data-act="explore:done">${X().chg > 0 ? '다음 원정을 준비한다' : '지도를 접는다'}</button></div></div>`;
  return h;
}

// ---------- 진열장 ----------
function relicHtml() {
  const x = X(), sum = {};
  for (const r of RELICS) if (x.relics[r.id]) sum[r.k] = (sum[r.k] || 0) + r.v;
  const have = RELICS.filter(r => x.relics[r.id]).length;
  let h = `<div class="x-top"><div><h2 class="x-h">유물 진열장</h2><span class="small muted">${have} / ${RELICS.length}점 · 길의 끝에서 하나씩 얻는다</span></div><button class="btn sm x-relbtn" data-act="explore:view" data-v="map">지도로</button></div>`;
  h += `<div class="x-sum">${Object.keys(sum).map(k => `<span class="x-chip good">${EFFECT[k]} <b>+${pct(sum[k])}</b></span>`).join('') || '<span class="small muted">아직 진열장이 비어 있다. 먼지만 단정하다.</span>'}</div><div class="x-case">`;
  REGIONS.forEach((R, i) => {
    const rs = RELICS.filter(r => r.r === i), all = rs.every(r => x.relics[r.id]);
    h += `<div class="x-shelf" style="--rt:${R.tint}"><div class="x-shead"><b>${R.name}</b><span>${all ? '모두 모음' : regionOpen(i) ? `${rs.filter(r => x.relics[r.id]).length} / 3` : `${RANKS[i].name}부터`}</span></div><div class="x-row">${rs.map(r => {
      const g = x.relics[r.id];
      return `<button class="x-rel${g ? ' got' : ''}" data-act="explore:relic" data-k="${r.id}"><span class="x-ped">${r.icon}</span><b>${g ? r.name : '???'}</b><small>${g ? `${EFFECT[r.k]} +${pct(r.v)}` : esc(r.clue)}</small></button>`;
    }).join('')}</div></div>`;
  });
  return h + '</div>';
}
function relicModal(id) {
  const r = RELIC[id], g = X().relics[id]; if (!r) return;
  openModal(`<span class="eyebrow">${REGIONS[r.r].name}</span><div class="x-modal-relic${g ? ' got' : ''}">${r.icon}</div><h2>${g ? r.name : '아직 찾지 못한 유물'}</h2><p class="lead">${esc(g ? r.lore : r.clue)}</p>${g ? `<p class="center"><b>${EFFECT[r.k]} +${pct(r.v)}</b>${g.n > 1 ? `<br><span class="muted small">${g.n}번 만났다. 두 번째부터는 금화로 바꾸었다.</span>` : ''}</p>` : `<p class="center muted small">${REGIONS[r.r].name}의 끝, ${ENDS[r.r].name}에 있다고 한다.</p>`}<div class="choices"><button class="btn primary" data-act="no">진열장을 닫는다</button></div>`, 'relic');
}

// ---------- 등록 ----------
function panelHtml() {
  if (!G || !G.explore) return '';
  const t = Date.now();
  if (t - lastHtml > 2600) fresh = false; // 다른 탭에 갔다 오면 움직임을 다시 틀지 않는다
  lastHtml = t;
  const x = X();
  return `<div class="x-wrap">${x.run ? runHtml(x.run) : x.last ? lastHtmlOf(x.last) : view === 'relic' ? relicHtml() : mapHtml()}</div>`;
}
function scrollTop(root) {
  let el = root;
  while (el && el !== document.body && el !== document.documentElement) { if (el.scrollTop > 0) el.scrollTop = 0; el = el.parentElement; }
  const w = root.querySelector('.x-wrap');
  if (w && w.getBoundingClientRect().top < 0) w.scrollIntoView({ block: 'start' });
}
function afterPanel(root) {
  if (toTop) { toTop = false; scrollTop(root); }
  const q = juiceQ; juiceQ = null;
  if (!q) return;
  const J = window.Juice, el = s => root.querySelector(s);
  if (!J) return;
  if (q.gain) { const t = el('.x-pile.drop') || el('.x-cart'); if (t) { J.float(t, q.gain, 'gain'); J.burst(t, q.icon || '✨', 5); } }
  if (q.hp) { const t = el('.x-hp'); if (t) J.float(t, `기운 ${q.hp > 0 ? '+' : '−'}${Math.abs(q.hp)}`, q.hp > 0 ? 'gain' : 'bad'); }
  if (q.banner) J.banner(...q.banner);
  if (q.spoil) { const t = el('.x-spoil'); if (t) J.burst(t, '🪙', 10); }
}
const sfx = n => { if (window.Sfx) try { Sfx.play(n); } catch (e) { /* 소리 없음 */ } };
function queueOut(run) {
  const o = run && run.out; if (!o) return;
  juiceQ = { icon: run.pile[run.pile.length - 1] };
  if (o.gain) { const r = Object.keys(o.gain).sort((a, b) => (b === 'gold') - (a === 'gold'))[0]; juiceQ.gain = `+${fmt(o.gain[r])} ${RES_INFO[r].icon}`; }
  if (o.hp) juiceQ.hp = o.hp;
  sfx(!o.ok ? 'bad' : o.gain ? 'coin' : 'good');
}
// 모든 입력: 너무 빠른 두 번 누르기를 막고, 결과를 저장한 뒤 화면이 바뀐다
function act(name, fn, quick) {
  registerAct('explore:' + name, (ds, el) => {
    const t = Date.now();
    if (!G || !G.explore) return;
    if (!quick) { if (t - lastAct < 320) return; lastAct = t; }
    lastHtml = t;
    fn(ds, el);
    if (typeof saveGame === 'function') saveGame();
  });
}
const say = (r, bad) => { if (typeof r === 'string' && typeof toast === 'function') toast(r, bad ? 'bad' : ''); return r === true; };

if (typeof registerMod === 'function') {
  registerMod({
    id: 'explore',
    init: initExplore,
    tick(dt) {
      const x = G.explore; if (!x || x.chg >= MAX_CHARGE) return;
      x.acc += dt;
      while (x.acc >= CHARGE_SEC && x.chg < MAX_CHARGE) { x.acc -= CHARGE_SEC; x.chg++; }
      if (x.chg >= MAX_CHARGE) x.acc = 0;
    },
    bonus(kind) {
      const x = G && G.explore; if (!x || !x.relics) return 0;
      let s = 0; for (const r of RELICS) if (r.k === kind && x.relics[r.id]) s += r.v;
      return s;
    },
    badge() {
      const x = G && G.explore; if (!x) return 0;
      if (x.run || x.last) return 1;
      return x.chg > 0 && canAfford({ food: foodCost(x.region) }) ? x.chg : 0;
    },
  });
  registerPanel('explore', { html: panelHtml, after: afterPanel });

  const keep = () => { markDirty(); if (typeof saveGame === 'function') saveGame(); };
  act('view', ds => { view = ds.v === 'relic' ? 'relic' : 'map'; fresh = false; toTop = true; }, true);
  act('region', ds => {
    const i = +ds.i; if (!REGIONS[i]) return;
    if (!regionOpen(i)) return say(`${j(REGIONS[i].name, '은')} ${RANKS[i].name}이 되면 갈 수 있습니다.`);
    X().region = i; fresh = false; sfx('card');
  }, true);
  act('kit', ds => { if (KIT.includes(ds.k)) { X().kit = ds.k; sfx('card'); } }, true);
  act('go', () => { fresh = true; if (say(startRun(), true)) { toTop = true; sfx('step'); } });
  act('card', ds => {
    fresh = true; if (!chooseCard(+ds.i)) return;
    const run = X().run; if (run.phase === 'event') sfx('card'); else { sfx('step'); queueOut(run); }
  });
  act('way', ds => {
    fresh = true; if (!chooseWay(+ds.i)) return;
    const x = X();
    if (x.run) return queueOut(x.run);
    const l = x.last, r = RELIC[l.relic]; toTop = true; sfx('find');
    juiceQ = { banner: [r.name, l.dup ? '이미 있는 유물이라 금화로 바꾸었다' : `${EFFECT[r.k]} +${pct(r.v)}`, r.icon] };
  });
  act('item', ds => {
    fresh = true; const r = useItem(ds.k); if (r !== true) fresh = false;
    if (say(r)) { sfx('good'); if (ds.k === 'bread') juiceQ = { hp: 1 }; }
  });
  act('home', () => { fresh = true; if (goHome()) { toTop = true; sfx('coin'); juiceQ = { spoil: 1 }; } });
  act('tired', () => { fresh = true; if (goTired()) { toTop = true; sfx('step'); } });
  act('done', () => { X().last = null; fresh = false; view = 'map'; toTop = true; });
  act('relic', ds => relicModal(ds.k), true);

  // 광고 (전부 고르는 사람만. 보지 않아도 길은 그대로다)
  registerAd('explore_revive', {
    label: () => `기운 ${REVIVE_HP} 되찾고 계속하기`,
    can: () => { const r = G && G.explore && G.explore.run; return !!r && r.phase === 'down' && !r.revived; },
    reward() {
      const r = G.explore.run; if (!r || r.phase !== 'down' || r.revived) return false;
      r.revived = true; r.hp = REVIVE_HP; r.out = { icon: '💪', text: '지나던 이의 응원을 듣고 벌떡 일어섰다. 다리가 다시 말을 듣는다.', ok: true, hp: REVIVE_HP };
      fresh = true; lastHtml = Date.now(); juiceQ = { hp: REVIVE_HP }; openWay(r); keep();
    },
    cool: 0, perDay: 8,
  });
  registerAd('explore_double', {
    label: () => '전리품 한 번 더 받기',
    can: () => { const l = G && G.explore && G.explore.last; return !!l && !l.doubled && RES.some(r => l.loot[r] >= 1); },
    reward() {
      const l = G.explore.last; if (!l || l.doubled) return false;
      l.doubled = true; gain(l.loot, { over: true });
      log('🧺', `두고 온 짐까지 마저 실어 왔다. (${resStr(l.loot)})`, 'gain');
      fresh = false; juiceQ = { spoil: 1 }; keep();
    },
    cool: 0, perDay: 8,
  });
  registerAd('explore_charge', {
    label: () => '원정 채비 하나 더',
    can: () => { const x = G && G.explore; return !!x && !x.run && x.chg < 1; },
    reward() { addExpedition(1); keep(); },   // 보는 사이 저절로 하나 찼어도 하나를 더 드립니다
    cool: 0, perDay: 5,
  });
}

// 시험과 다른 모듈이 읽는 창구
window.EXPLORE = { REGIONS, RELICS, EVENTS, SITES, ENDS, ITEMS, KIT, startRun, chooseCard, chooseWay, useItem, goHome, goTired, chanceOf, foodCost, setFresh: v => { fresh = v; } };
})();
