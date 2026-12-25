(globalThis.PV = globalThis.PV || {}).road = 'd85a4017';      // 판 표시 (tools/bump_version.py가 이 파일 내용에서 뽑아 쓴다. 안전망이 섞였는지 본다)
/* 길 위의 사건: 걷다 보면 만나는 사람과 물건, 도망치는 황금 미믹, 갈림길.
   눌러야 시작되고, 그냥 두면 조용히 지나간다 (자리를 비운 사람이 손해 보지 않게). 진행은 S.road에 둔다 */
(function (G) {
  'use strict';
  const D = G.D, U = G.U, B = G.B;

  // ------------------------------------------------------------ 데이터
  // 사건: spr 그림, name 만난 상대, min 나오기 시작하는 깬 스테이지, who 이 동료가 있어야 나온다, need(f) 이어지는 이야기의 조건, once 한 번만
  //   text  [말하는 이, 말]. 말하는 이: h 기사, n 만난 상대, d 설명, 동료 이름표
  //   add   그 동료를 데리고 있으면 끼어드는 한마디
  //   opts  t 버튼, d 버튼 밑 설명(대가와 확률), who 그 동료가 있을 때만, cost {gold: 분, stone}, out 결과 목록 [{ p 확률, say, r 보상, mod 효과, f 기억 }]
  // 보상 gold는 지금 스테이지 기준 방치 몇 분어치. 효과(mod)는 left 스테이지 동안: eh 적 체력, ea 적 공격, gold 처치 골드, dmg 주는 피해, def 받는 피해 (모두 배율)
  const danger = (left) => ({ k: 'danger', name: '위험한 길', left: left || 3, eh: 1.4, ea: 1.25, gold: 3 });
  const strong = (name, left, dmg) => ({ k: 'strong', name, left: left || 5, dmg: dmg || 1.2 });
  const tough = (name, left, def) => ({ k: 'tough', name, left: left || 5, def: def || 0.75 });
  const lucky = (name, left, gold) => ({ k: 'lucky', name, left: left || 5, gold: gold || 1.5 });
  const R = (D.ROAD = {
    first: [60, 90], gap: [150, 240], wait: 40, from: 5, setGem: 100,
    fork: { from: 20, gap: 300, wait: 12, left: 10 },
    mimic: { p: 0.2, time: 8, gold: 0.5, catch: 12, taps: 14 },
  });
  R.WAYS = [
    { k: 'easy', name: '편한 길', d: '늘 걷던 길이에요. 달라지는 건 없어요.' },
    { k: 'hard', name: '험한 길', d: '열 스테이지 동안 적 체력 +35%, 공격 +20%. 처치 골드 2.5배. 끝까지 가면 큰 상자를 받아요.', mod: { k: 'way', way: 'hard', name: '험한 길', left: 10, eh: 1.35, ea: 1.2, gold: 2.5 } },
    { k: 'odd', name: '수상한 길', d: '열 스테이지 동안 적 체력 +10%. 깰 때마다 뭔가 나올지도 몰라요. 꽝도 있어요.', mod: { k: 'way', way: 'odd', name: '수상한 길', left: 10, eh: 1.1, ea: 1 } },
  ];
  R.HARD_END = { gold: 25, stone: 20, relic: 1 };
  R.ODD = [{ p: 35, r: { gold: 4 } }, { p: 25, r: { stone: 5 } }, { p: 10, r: { gem: 10 } }, { p: 30, say: ['발밑에서 부스럭. 돌이었어요.', '반짝! …유리 조각이네요.', '누가 웃었는데 아무도 없어요.', '상자다! …빈 상자예요.'] }];
  R.EVENTS = [
    // ---- 이어지는 이야기: 길 잃은 아기 슬라임
    { id: 'slime1', once: 1, spr: 'swampy', name: '아기 슬라임',
      text: [['d', '길가에서 작은 슬라임이 훌쩍거려요.'], ['n', '엄마… 엄마 어디 있어…'], ['h', '몬스터인데… 울고 있잖아요.']],
      add: { lizard_f: '말랑말랑해! 독 안 줄게. 진짜야.', wizzard_f: '…추워 보이네. 아니, 그냥 그렇다고.' },
      opts: [{ t: '같이 걸어 주기', d: '보상은 없지만 뒷이야기가 있어요', out: [{ say: [['n', '진짜? 손 잡아도 돼? 나 손 없지만!'], ['h', '여신님, 식구가 늘었어요.']], r: { gold: 3 }, f: { slime: 1 } }] },
        { t: '간식 쥐여 보내기', d: '골드 2분어치. 뒷이야기가 있어요', cost: { gold: 2 }, out: [{ say: [['n', '냠. 고마워! 이거 줄게. 내 보물이야.'], ['d', '반짝이는 조약돌을 받았어요.']], r: { stone: 12 }, f: { slime: 2 } }] }] },
    { id: 'slime2', once: 1, need: (f) => f.slime >= 1 && !f.slimeB, spr: 'swampy', name: '아기 슬라임',
      text: [['n', '형아! 또 만났다!'], ['d', '그새 조금 컸어요. 등에 나뭇잎 가방도 멨어요.'], ['n', '꽃잎 냄새가 나는 데가 우리 집이야. 분홍색이야!']],
      add: { elf_f: '리아 누나라고 불러 봐! 누나!', elf_m: '…분홍. 동쪽 언덕.' },
      opts: [{ t: '집 찾아 주기', d: '다음 5 스테이지 처치 골드 1.5배', out: [{ say: [['n', '형아는 진짜 용사구나!'], ['h', '…들으셨죠, 여신님? 저 진짜 용사래요.']], mod: lucky('슬라임의 응원'), f: { slimeB: 1 } }] },
        { t: '싸우는 법 알려 주기', d: '다음 5 스테이지 주는 피해 +20%', out: [{ say: [['n', '얍! 얍! 이렇게?'], ['h', '좋아요. 근데 저 말고 저쪽 보고요.']], mod: strong('함께한 연습'), f: { slimeB: 2 } }] }] },
    { id: 'slime3', once: 1, need: (f) => !!f.slimeB, spr: 'swampy_pink', name: '엄마 슬라임',
      text: [['n', '우리 애를 데려다준 용사님이시죠?'], ['d', '아기 슬라임이 엄마 뒤에서 꼼지락거려요.'], ['n', '이 은혜를 어떻게 갚아야 할지…']],
      add: { knight_f: '다 여신님께서 굽어살피신 덕입니다!', lizard_m: '…가족. 좋다.' },
      opts: [{ t: '보물 주머니 받기', d: '다이아 30, 강화석 20', out: [{ say: [['n', '작은 거지만 받아 주세요.'], ['d', '아기 슬라임이 끝까지 손을 흔들었어요. 손은 없지만요.']], r: { gem: 30, stone: 20 }, f: { slimeC: 1 } }] },
        { t: '저녁 얻어먹기', d: '유물 조각 3개, 받는 피해 -25%로 8 스테이지', out: [{ say: [['h', '여신님, 슬라임 수프는 생각보다 맛있어요.'], ['d', '재료는 묻지 않기로 했어요.']], r: { relic: 3 }, mod: tough('따뜻한 저녁', 8), f: { slimeC: 1 } }] }] },
    // ---- 이어지는 이야기: 여신님을 못 믿는 순례자
    { id: 'pilgrim1', once: 1, min: 12, spr: 'necromancer', name: '두건 쓴 순례자',
      text: [['n', '여신? 그런 건 없소. 평생 기도했는데 답장 한 번 없었거든.'], ['h', '어… 저희도 답장은 잘 못 받는데요.']],
      add: { knight_f: '지금! 뭐라고! 하셨습니까!!', wizzard_m: '에잉, 이 사람 말도 아주 틀린 건 아니구먼.' },
      opts: [{ t: '화면 쪽 가리키기', d: '뒷이야기가 달라져요', out: [{ say: [['h', '저기요. 저기서 보고 계세요.'], ['n', '…아무것도 안 보이는데. 근데 뒷목이 간질간질하군.']], r: { gold: 8 }, f: { pil: 1 } }] },
        { t: '같이 투덜거리기', d: '뒷이야기가 달라져요', out: [{ say: [['h', '사흘이나 연락이 없으셨다니까요?'], ['n', '사흘? 난 사십 년이오.'], ['h', '…죄송해요.']], r: { stone: 10 }, f: { pil: 2 } }] }] },
    { id: 'pilgrim2', once: 1, need: (f) => !!f.pil, spr: 'necromancer', name: '두건 쓴 순례자',
      text: [['n', '이보게! 어젯밤 하늘에서 빛이 툭 떨어졌소!'], ['h', '아, 그거 여신님이 화면 누르신 거예요.'], ['n', '…사십 년 만의 답장이 그런 거라니.']],
      add: { knight_f: '축하드립니다! 이제 같이 기도하시죠! 매일! 새벽 네 시에!', wizzard_f: '…답장, 오긴 오는구나.' },
      opts: [{ t: '축하해 주기', d: '다이아 20, 골드 10분어치', out: [{ say: [['n', '자네들도 너무 재촉하지 말게. 좀 늦으실 뿐이야.'], ['h', '네. 알고 있어요.']], r: { gem: 20, gold: 10 }, f: { pilB: 1 } }] },
        { t: '축복 나눠 받기', d: '8 스테이지 동안 주는 피해 +25%', out: [{ say: [['d', '순례자가 이마에 손을 얹어 줬어요. 조금 차가웠어요.']], mod: strong('늦은 답장', 8, 1.25), f: { pilB: 1 } }] }] },
    // ---- 이어지는 이야기: 견습 도둑
    { id: 'thief1', once: 1, min: 8, spr: 'goblin', name: '견습 도둑 고블린',
      text: [['n', '소, 손 들어! 가진 거 다 내놔!'], ['d', '들고 있는 건 나뭇가지예요. 다리도 떨고 있어요.'], ['h', '혹시… 오늘이 처음이에요?'], ['n', '…티 나요?']],
      add: { elf_m: '…발소리부터 틀렸어.', lizard_m: '…고기 줄까.' },
      opts: [{ t: '용돈 주기', d: '골드 3분어치. 나중에 갚을지도요', cost: { gold: 3 }, out: [{ say: [['n', '이, 이거 훔친 거 맞죠? 저 해낸 거죠?'], ['h', '네. 아주 무서웠어요.']], f: { thief: 1 } }] },
        { t: '겁줘서 돌려보내기', d: '골드 6분어치', out: [{ say: [['h', '우리 여신님이 다 보고 계시거든요?'], ['n', '으아앙!'], ['d', '도망가면서 주머니를 흘리고 갔어요.']], r: { gold: 6 }, f: { thief: 2 } }] }] },
    { id: 'thief2', once: 1, need: (f) => f.thief === 1, spr: 'goblin_blue', name: '빵집 고블린',
      text: [['n', '손님! 저 기억하시죠? 그때 그 나뭇가지!'], ['n', '도둑은 접고 빵집 차렸어요. 그 돈으로요!'], ['h', '여신님, 저희가 키웠어요. 빵집을요.']],
      add: { elf_f: '크림빵 있어요? 크림빵!', lizard_m: '…고기 빵은.' },
      opts: [{ t: '빌린 돈 돌려받기', d: '골드 20분어치', out: [{ say: [['n', '이자까지 쳤어요. 저 이제 정직해요!']], r: { gold: 20 }, f: { thiefB: 1 } }] },
        { t: '평생 빵 약속받기', d: '다이아 20, 8 스테이지 받는 피해 -25%', out: [{ say: [['n', '언제든 오세요. 용사님은 공짜!'], ['d', '갓 구운 빵 냄새가 한참 따라왔어요.']], r: { gem: 20 }, mod: tough('갓 구운 빵', 8), f: { thiefB: 1 } }] }] },
    { id: 'thief3', once: 1, need: (f) => f.thief === 2, spr: 'goblin', name: '견습 도둑 고블린',
      text: [['n', '저, 저번에 흘린 주머니… 그거 우리 엄마 건데요…'], ['h', '…아.']],
      add: { knight_f: '여신님의 기사라면 돌려줘야 합니다!', elf_m: '…돌려줘.' },
      opts: [{ t: '돌려주고 사과하기', d: '골드 4분어치', cost: { gold: 4 }, out: [{ say: [['n', '엄마가 이거 전해 드리래요. 정직한 사람한테 주는 거래요.'], ['h', '저 지금 엄청 찔려요, 여신님.']], r: { gem: 25, stone: 10 }, f: { thiefB: 1 } }] },
        { t: '모르는 척하기', d: '골드 2분어치. 마음은 불편해요', out: [{ say: [['h', '…여신님, 못 보신 걸로 해 주세요.']], r: { gold: 2 }, f: { thiefB: 1 } }] }] },
    // ---- 물건
    { id: 'chest', spr: 'chest_f0', name: '길가의 상자',
      text: [['d', '길 한가운데에 상자가 놓여 있어요. 너무 한가운데에요.'], ['h', '이거… 함정이죠? 그쵸?']],
      add: { elf_m: '…이빨 자국 있어.', lizard_f: '핥아 보면 알아요! 핥아 볼까요?' },
      opts: [{ t: '확 열어 보기', d: '65%로 골드 18분어치, 35%로 미믹에게 물려요', out: [{ p: 65, say: [['h', '진짜 상자였어요! 의심해서 미안해, 상자야.']], r: { gold: 18 } }, { p: 35, say: [['d', '앙! 상자가 물었어요.'], ['h', '아야야! 그래도 이빨 사이에 뭐가 끼어 있었어요.']], r: { stone: 3 } }] },
        { t: '막대기로 찔러 보기', d: '골드 7분어치', out: [{ say: [['d', '콕콕. 상자가 재채기를 하더니 금화를 뱉었어요.']], r: { gold: 7 } }] },
        { who: 'elf_m', t: '카이에게 맡기기', d: '골드 12분어치, 강화석 5', out: [{ say: [['elf_m', '…열었어.'], ['h', '언제요?!']], r: { gold: 12, stone: 5 } }] }] },
    { id: 'well', spr: 'tt_104', name: '소원 우물',
      text: [['d', '동전을 던지면 소원을 들어준다는 우물이에요.'], ['h', '저는 여신님이 자주 오시게 해 달라고 할래요.']],
      add: { wizzard_f: '나, 나는 소원 같은 거 없어. …작게 말할 거니까 듣지 마.', elf_f: '저는 비밀! 여신님한테만 말할래요!' },
      opts: [{ t: '동전 던지기', d: '골드 3분어치. 50% 강화석 25, 30% 골드 12분어치, 20% 다이아 30', cost: { gold: 3 }, out: [{ p: 50, say: [['d', '퐁당. 우물 바닥에서 반짝이는 돌이 떠올랐어요.']], r: { stone: 25 } }, { p: 30, say: [['d', '던진 것보다 많이 튀어나왔어요. 우물이 배부른가 봐요.']], r: { gold: 12 } }, { p: 20, say: [['d', '우물이 환하게 빛났어요!'], ['h', '여신님? 거기 계세요?']], r: { gem: 30 } }] },
        { t: '물만 마시기', d: '5 스테이지 받는 피해 -25%', out: [{ say: [['h', '캬. 시원해요. 소원은 직접 이룰게요!']], mod: tough('시원한 우물물') }] }] },
    { id: 'mushroom', spr: 'tt_29', name: '수상한 버섯',
      text: [['d', '빨간 버섯이 줄지어 자라 있어요. 냄새는 꽤 좋아요.'], ['h', '먹어도 되는 걸까요?']],
      add: { lizard_f: '먹어도 돼요! 반은 확실해요!', wizzard_m: '빨간 건 먹지 말라고 몇 번을 말했느냐.' },
      opts: [{ t: '한입 먹기', d: '60%로 주는 피해 +35%, 40%로 배탈(받는 피해 +20%). 4 스테이지', out: [{ p: 60, say: [['h', '으오오! 팔이 막 저절로 움직여요!']], mod: strong('버섯의 힘', 4, 1.35) }, { p: 40, say: [['h', '여신님… 배가… 꾸르륵거려요…'], ['d', '그래도 남은 버섯은 비싸게 팔았어요.']], r: { gold: 8 }, mod: { k: 'tough', name: '배탈', left: 4, def: 1.2 } }] },
        { t: '따서 팔기', d: '골드 7분어치', out: [{ say: [['h', '버섯 장수가 저보다 좋아하네요.']], r: { gold: 7 } }] },
        { who: 'lizard_f', t: '시아에게 주기', d: '주는 피해 +20% 6 스테이지, 강화석 5', out: [{ say: [['lizard_f', '우와, 매콤한 맛! 독에 섞을래요!'], ['h', '…점심에는 섞지 마세요.']], r: { stone: 5 }, mod: strong('매콤한 독', 6) }] }] },
    { id: 'hive', spr: 'tt_94', name: '꿀이 가득한 벌집',
      text: [['d', '나무에서 떨어진 벌집이에요. 꿀이 줄줄 흘러요.'], ['h', '달콤한 냄새… 그런데 윙윙 소리도 나요.']],
      add: { lizard_m: '…꿀 바른 고기.', wizzard_f: '벌은 추우면 잔대. …그냥 아는 거 말한 거야.' },
      opts: [{ t: '손 넣기', d: '55%로 골드 20분어치, 45%로 쏘여요', out: [{ p: 55, say: [['h', '꿀이다! 여신님 것도 남겨 둘게요!']], r: { gold: 20 } }, { p: 45, say: [['d', '윙! 투구가 부어올랐어요. 투구가요.'], ['h', '저 지금 어때 보여요? 솔직하게요.']], r: { gold: 3 } }] },
        { t: '떨어진 꿀만 줍기', d: '골드 7분어치', out: [{ say: [['h', '흙은 좀 묻었지만 괜찮아요. 조금 씹혀요.']], r: { gold: 7 } }] },
        { who: 'wizzard_f', t: '셀렌에게 부탁하기', d: '골드 15분어치', out: [{ say: [['wizzard_f', '…재웠어. 얼른 가져가.'], ['wizzard_f', '벌은 안 다쳤어. 확인 안 해도 돼.']], r: { gold: 15 } }] }] },
    { id: 'log', spr: 'tt_106', name: '길을 막은 통나무',
      text: [['d', '커다란 통나무가 길을 막고 있어요.'], ['h', '돌아가면 멀고, 넘어가면 높고…']],
      add: { lizard_m: '…도끼 있다.', wizzard_m: '허리 때문에 나는 못 넘는다네.' },
      opts: [{ t: '돌아가기', d: '골드 6분어치', out: [{ say: [['h', '돌아간 길에 누가 지갑을 흘렸어요! 여신님 건 아니죠?']], r: { gold: 6 } }] },
        { t: '둘러메고 가기', d: '위험한 길 3 스테이지: 적 체력 +40%, 공격 +25%, 골드 3배', out: [{ say: [['h', '이거 들고 다니면 강해 보일 것 같아서요!'], ['d', '몬스터들이 더 강한 놈을 불러왔어요.']], mod: danger(3) }] },
        { who: 'lizard_m', t: '가르가 쪼개기', d: '강화석 12, 골드 5분어치', out: [{ say: [['lizard_m', '…쪼갰다. 불 피운다. 고기 굽는다.'], ['h', '결론이 늘 고기네요.']], r: { stone: 12, gold: 5 } }] }] },
    { id: 'target', spr: 'tt_95', name: '버려진 과녁',
      text: [['d', '들판에 과녁이 하나 서 있어요. 쪽지도 붙어 있네요.'], ['d', '"한 번에 맞히면 상품 드림."']],
      add: { elf_f: '이건 리아 차례죠! 그쵸! 그쵸!', elf_m: '…지루해.' },
      opts: [{ t: '칼 던지기', d: '40%로 다이아 25, 60%로 골드 5분어치', out: [{ p: 40, say: [['h', '한가운데! 여신님, 방금 보셨죠? 꼭 보셨다고 해 주세요!']], r: { gem: 25 } }, { p: 60, say: [['d', '칼이 멀리 날아갔어요. 주우러 갔다가 동전을 주웠어요.']], r: { gold: 5 } }] },
        { t: '연습하고 가기', d: '5 스테이지 주는 피해 +20%', out: [{ say: [['h', '백 번쯤 던졌더니 감이 와요. 팔은 안 와요.']], mod: strong('과녁 연습') }] },
        { who: 'elf_f', t: '리아가 쏘기', d: '70%로 다이아 25, 30%로 골드 8분어치', out: [{ p: 70, say: [['elf_f', '봤죠! 봤죠! 백발백중!']], r: { gem: 25 } }, { p: 30, say: [['elf_f', '…바람이 불었어요. 진짜로요.']], r: { gold: 8 } }] }] },
    { id: 'sign', spr: 'tt_83', name: '낡은 표지판',
      text: [['d', '"왼쪽: 안전함. 오른쪽: 아주 안전함(진짜임)."'], ['h', '오른쪽이 더 수상한데요.']],
      add: { elf_m: '…오른쪽. 발자국 열둘.', wizzard_m: '글씨체를 보니 고블린이 썼구먼.' },
      opts: [{ t: '왼쪽으로', d: '골드 6분어치', out: [{ say: [['h', '진짜 안전했어요. 심심할 만큼요.']], r: { gold: 6 } }] },
        { t: '오른쪽으로', d: '위험한 길 3 스테이지: 적 체력 +40%, 공격 +25%, 골드 3배', out: [{ say: [['h', '여신님! 하나도 안 안전해요!']], mod: danger(3) }] }] },
    { id: 'bomb', spr: 'tt_105', name: '심지 달린 폭탄',
      min: 15, text: [['d', '까만 폭탄이 데굴데굴 굴러왔어요. 불은 꺼져 있어요.'], ['h', '누가 놓쳤나 봐요. 이런 건 좀 잘 챙기지.']],
      add: { wizzard_m: '손대지 말거라. 내 눈썹이 왜 없는지 아느냐.', lizard_f: '불붙이면 예쁠 텐데~' },
      opts: [{ t: '보스에게 쓰기', d: '3 스테이지 주는 피해 +40%', out: [{ say: [['h', '세 조각으로 나눴어요. 폭탄도 나눠지더라고요.']], mod: strong('폭탄 세 조각', 3, 1.4) }] },
        { t: '바위에 던지기', d: '50%로 강화석 30, 50%로 강화석 6', out: [{ p: 50, say: [['d', '쾅! 바위 속이 온통 강화석이었어요.']], r: { stone: 30 } }, { p: 50, say: [['d', '펑. 바위는 멀쩡하고 저희만 까매졌어요.']], r: { stone: 6 } }] }] },
    { id: 'flask', spr: 'flask_big_red', name: '이름표 없는 물약',
      text: [['d', '빨간 물약이에요. "흔들지 마시오"라고 적혀 있어요.'], ['h', '이미 뛰어오면서 엄청 흔들었는데요.']],
      add: { lizard_f: '딸기맛이다! 아마도!', wizzard_f: '정체도 모르고 마시게? …말리는 거 아니야.' },
      opts: [{ t: '마시기', d: '6 스테이지 동안 주는 피해 +20% 또는 받는 피해 -30% (반반)', out: [{ p: 50, say: [['h', '몸이 뜨거워요! 좋은 쪽으로요!']], mod: strong('뜨거운 물약', 6) }, { p: 50, say: [['h', '피부가 딴딴해졌어요. 볼 꼬집어 보실래요?']], mod: tough('딴딴한 물약', 6, 0.7) }] },
        { t: '연금술사에게 팔기', d: '골드 8분어치', out: [{ say: [['h', '손을 떨면서 사 가던데 괜찮은 거겠죠?']], r: { gold: 8 } }] }] },
    { id: 'skull', spr: 'skull', name: '말하는 해골',
      min: 20, text: [['n', '거기 자네, 내 몸 못 봤나?'], ['h', '으악! …몸이요?'], ['n', '사흘 전에 싸우고 나갔는데 안 돌아오는군.']],
      add: { lizard_m: '…뼈다귀.', knight_f: '사흘쯤은 기다리실 줄 알아야 합니다! 저희처럼!' },
      opts: [{ t: '몸 찾아 주기', d: '60%로 유물 조각 2개, 40%로 골드 6분어치', out: [{ p: 60, say: [['d', '언덕 뒤에서 몸이 혼자 춤추고 있었어요.'], ['n', '저 녀석, 나 없이 잘 지냈군.']], r: { relic: 2 } }, { p: 40, say: [['n', '그건 다른 사람 몸일세. 그래도 고맙네.']], r: { gold: 6 } }] },
        { t: '말동무 해 주기', d: '강화석 12', out: [{ say: [['n', '들어 줘서 고맙네. 돌아오면 먼저 사과해야겠어.']], r: { stone: 12 } }] }] },
    { id: 'rock', spr: 'sk_81', name: '유난히 반짝이는 바위',
      text: [['d', '바위 틈에서 파란빛이 새어 나와요.'], ['h', '이건 강화석 냄새예요. 저 이제 냄새로 알아요.']],
      add: { wizzard_m: '곡괭이질은 허리로 하는 게 아니다. 허리는 쓰지 마라.', lizard_m: '…머리로 깬다.' },
      opts: [{ t: '조심조심 캐기', d: '강화석 14', out: [{ say: [['h', '손톱에 흙이 잔뜩 꼈어요. 장갑인데도요.']], r: { stone: 14 } }] },
        { t: '있는 힘껏 내려치기', d: '50%로 강화석 30, 50%로 강화석 4', out: [{ p: 50, say: [['d', '쩍! 바위가 깨끗하게 둘로 갈라졌어요.']], r: { stone: 30 } }, { p: 50, say: [['d', '빛나는 돌이 가루가 됐어요.'], ['h', '…예쁘긴 했어요.']], r: { stone: 4 } }] }] },
    { id: 'campfire', spr: 'tt_107', name: '주인 없는 짐',
      text: [['d', '뚜껑 열린 짐 상자예요. 담요가 아직 따뜻해요.'], ['h', '주인이 금방 돌아올 것 같은데요.']],
      add: { knight_f: '여신님께서 보고 계십니다. 손은 뒤로!', lizard_m: '…육포 있다.' },
      opts: [{ t: '기다렸다가 돌려주기', d: '강화석 15', out: [{ say: [['d', '주인은 떠돌이 대장장이였어요. 고맙다며 돌을 나눠 줬어요.'], ['h', '착하게 살면 돌이 생기네요!']], r: { stone: 15 } }] },
        { t: '조금만 빌리기', d: '골드 14분어치. 대신 3 스테이지 받는 피해 +15%', out: [{ say: [['h', '쪽지 남겼어요. "나중에 갚을게요"라고요.'], ['d', '등 뒤가 자꾸 신경 쓰여요.']], r: { gold: 14 }, mod: { k: 'tough', name: '찔리는 마음', left: 3, def: 1.15 } }] }] },
    // ---- 사람(과 몬스터)
    { id: 'merchant', spr: 'necro_star', name: '떠돌이 상인',
      text: [['n', '좋은 물건 많소. 출처는 묻지 마시오.'], ['h', '물으면요?'], ['n', '비싸지오.']],
      add: { elf_m: '…저 자루, 어제 우리 거였어.', elf_f: '깎아 주세요! 네? 네? 네?' },
      opts: [{ t: '강화석 묶음 사기', d: '골드 6분어치로 강화석 25', cost: { gold: 6 }, out: [{ say: [['n', '좋은 거래였소. 환불은 안 되오.']], r: { stone: 25 } }] },
        { t: '덮어 둔 자루 사기', d: '골드 8분어치. 60% 유물 조각 2개, 40% 골드 14분어치', cost: { gold: 8 }, out: [{ p: 60, say: [['h', '유물 조각이에요! 상인 아저씨가 더 놀라던데요?']], r: { relic: 2 } }, { p: 40, say: [['d', '자루 안에 금화가 들어 있었어요. 산 값보다 많이요.'], ['n', '…계산을 잘못했군.']], r: { gold: 14 } }] },
        { t: '구경만 하기', d: '골드 3분어치', out: [{ say: [['n', '구경은 공짜요. 이건 떨어진 동전이고.']], r: { gold: 3 } }] }] },
    { id: 'dummy', spr: 'knight_white_idle_f0', name: '선배 용사',
      min: 10, text: [['n', '자네도 소환됐나? 나는 삼 년 전에 소환됐지.'], ['h', '와! 선배님 여신님은 어떤 분이세요?'], ['n', '…아직 못 만났네.']],
      add: { wizzard_m: '삼 년이라. 요즘 여신들은 정말이지…', knight_f: '우리 여신님은 다르십니다! 지금도 보고 계십니다!' },
      opts: [{ t: '검술 배우기', d: '6 스테이지 주는 피해 +20%', out: [{ say: [['n', '삼 년 동안 할 게 이것밖에 없었거든. 잘 보게.']], mod: strong('선배의 검술', 6) }] },
        { t: '밥 사 드리기', d: '골드 4분어치로 다이아 20', cost: { gold: 4 }, out: [{ say: [['n', '고맙네. 이건 언젠가 여신님 드리려던 건데, 자네 여신님께 드리게.'], ['h', '선배님 여신님도 꼭 오실 거예요.']], r: { gem: 20 } }] }] },
    { id: 'sheep', spr: 'pet_sheep', name: '길을 막은 양',
      text: [['n', '메에.'], ['h', '비켜 주실래요?'], ['n', '메에에.'], ['h', '여신님, 협상이 안 돼요.']],
      add: { lizard_m: '…양고기. 아니다. 귀엽다.', elf_f: '폭신폭신! 저 오늘 여기서 잘래요!' },
      opts: [{ t: '쓰다듬기', d: '5 스테이지 받는 피해 -25%', out: [{ say: [['d', '한참 쓰다듬었더니 양털을 한 뭉치 내어 줬어요. 갑옷 안에 넣으니 폭신해요.']], mod: tough('폭신한 양털') }] },
        { t: '양치기 찾기', d: '골드 9분어치', out: [{ say: [['d', '양치기는 나무 밑에서 자고 있었어요.'], ['h', '왠지 남 일 같지 않았어요, 여신님.']], r: { gold: 9 } }] }] },
    { id: 'pig', spr: 'pet_hog', name: '냄새 맡는 아기 돼지',
      text: [['d', '아기 돼지가 킁킁대며 땅을 파고 있어요.'], ['n', '꿀꿀!'], ['h', '여기 뭐가 있다는 거죠?']],
      add: { lizard_m: '…안 먹는다. 진짜다.', lizard_f: '송로버섯이면 제 거예요!' },
      opts: [{ t: '같이 파기', d: '45% 골드 18분어치, 45% 강화석 12, 10% 유물 조각 3개', out: [{ p: 45, say: [['h', '금화 항아리예요! 돼지야, 넌 천재야!']], r: { gold: 18 } }, { p: 45, say: [['d', '반짝이는 돌이 나왔어요. 돼지는 실망한 눈치예요.']], r: { stone: 12 } }, { p: 10, say: [['d', '아주 오래된 상자가 나왔어요!'], ['n', '꿀!!']], r: { relic: 3 } }] },
        { t: '간식 주고 가기', d: '골드 1분어치. 5 스테이지 처치 골드 1.5배', cost: { gold: 1 }, out: [{ say: [['d', '아기 돼지가 신나서 앞장서요. 금화 냄새도 맡나 봐요.']], mod: lucky('돼지 코') }] }] },
    { id: 'frog', spr: 'pet_frog', name: '저주받은 개구리',
      text: [['n', '나는 원래 왕자였다. 개굴.'], ['h', '정말요? 그럼 저주를 푸는 방법은…'], ['n', '뽀뽀다. 개굴.'], ['h', '…여신님?']],
      add: { elf_f: '저는 못 봤어요! 아무것도 못 봤어요!', wizzard_f: '저, 절대 안 해. 쳐다보지 마.' },
      opts: [{ t: '투구 쓴 채로 뽀뽀', d: '30%로 다이아 30, 70%로 골드 8분어치', out: [{ p: 30, say: [['d', '펑! 진짜 왕자였어요.'], ['n', '고맙다! 이건 왕관 값이다. 투구 맛은 별로였지만.']], r: { gem: 30 } }, { p: 70, say: [['n', '…사실 그냥 개구리다. 개굴. 미안하다.'], ['h', '여신님, 이건 일지에 안 쓸 거예요.']], r: { gold: 8 } }] },
        { t: '연못에 데려다주기', d: '강화석 10', out: [{ say: [['n', '왕자보다 이게 편하긴 하다. 개굴.']], r: { stone: 10 } }] }] },
    { id: 'orc', spr: 'orc_shaman', name: '점치는 오크',
      min: 14, text: [['n', '네 손금이… 보인다… 장갑을 벗어야 보인다…'], ['h', '아, 네.'], ['n', '오… 너는 곧 갈림길에 선다…']],
      add: { wizzard_m: '점이라니, 쯧쯧. …나도 한번 봐 주게.', elf_m: '…사기꾼.' },
      opts: [{ t: '복채 내기', d: '골드 4분어치. 8 스테이지 처치 골드 1.7배', cost: { gold: 4 }, out: [{ say: [['n', '재물운이 활짝 열렸다. 내 재물운도 방금 열렸다.']], mod: lucky('재물운', 8, 1.7) }] },
        { t: '공짜로 봐 달라고 하기', d: '50%로 5 스테이지 주는 피해 +20%, 50%로 골드 3분어치', out: [{ p: 50, say: [['n', '…뻔뻔함이 큰 힘이 될 것이다.']], mod: strong('뻔뻔함') }, { p: 50, say: [['n', '공짜 점괘: 발밑을 봐라.'], ['h', '어, 동전!']], r: { gold: 3 } }] }] },
    { id: 'ogre', spr: 'ogre', name: '길에서 우는 오우거',
      min: 25, text: [['n', '흐엉… 다들 나만 보면 도망가…'], ['h', '저희도 방금 도망가려고 했는데요.'], ['n', '흐어엉!']],
      add: { lizard_m: '…옆에 앉는다.', wizzard_f: '…손수건, 돌려줄 필요 없어.' },
      opts: [{ t: '이야기 들어 주기', d: '6 스테이지 받는 피해 -30%', out: [{ say: [['n', '고마워… 내가 뒤에서 지켜봐 줄게. 멀리서.'], ['d', '등 뒤가 아주 든든해졌어요.']], mod: tough('오우거 친구', 6, 0.7) }] },
        { t: '팔씨름 신청하기', d: '35%로 강화석 35, 65%로 강화석 8', out: [{ p: 35, say: [['h', '이겼다! 여신님, 저 오우거 이겼어요!'], ['n', '…처음으로 져 봤어. 재밌다.']], r: { stone: 35 } }, { p: 65, say: [['d', '팔이 땅에 박혔어요. 뽑다가 강화석을 찾았어요.']], r: { stone: 8 } }] }] },
    { id: 'snowman', spr: 'sk_69', name: '말 없는 눈사람',
      min: 30, text: [['d', '눈사람이 서 있어요. 분명 아까도 봤는데요.'], ['h', '아까보다 가까운 것 같지 않아요?'], ['n', '…']],
      add: { wizzard_f: '내가 만든 거 아니야. …코는 내가 달았어.', elf_f: '목도리 둘러 줄래요! 추워 보여요!' },
      opts: [{ t: '목도리 둘러 주기', d: '골드 2분어치로 강화석 14', cost: { gold: 2 }, out: [{ say: [['d', '돌아보니 눈사람 자리에 선물이 놓여 있었어요.'], ['h', '고맙다는 뜻이겠죠? 그쵸?']], r: { stone: 14 } }] },
        { t: '모르는 척 뛰기', d: '골드 7분어치', out: [{ say: [['h', '여신님, 뒤에 있어요? 없죠? 없다고 해 주세요!'], ['d', '정신없이 뛰다가 골드 주머니를 밟았어요.']], r: { gold: 7 } }] }] },
    { id: 'bard', spr: 'imp', name: '노래하는 임프',
      text: [['n', '깡깡 투구~ 텅텅 지갑~'], ['h', '저거 혹시 제 노래예요?'], ['n', '요즘 이 길에서 제일 유행해요!']],
      add: { elf_f: '2절은 제가 만들래요!', elf_m: '…음정이 나가.' },
      opts: [{ t: '같이 부르기', d: '5 스테이지 주는 피해 +20%', out: [{ say: [['h', '텅텅 지갑~ 어라, 은근히 신나요!']], mod: strong('텅텅 지갑 노래') }] },
        { t: '가사 바꿔 달라고 하기', d: '골드 3분어치로 5 스테이지 처치 골드 1.8배', cost: { gold: 3 }, out: [{ say: [['n', '번쩍 투구~ 묵직 지갑~'], ['h', '훨씬 낫네요. 진짜 묵직해지는 기분이에요!']], mod: lucky('묵직 지갑 노래', 5, 1.8) }] }] },
    { id: 'zombie', spr: 'tiny_zombie', name: '학교 가는 꼬마 좀비',
      text: [['n', '으어… 지각이다…'], ['h', '몬스터도 학교에 가요?'], ['n', '오늘 시험… 무는 법…']],
      add: { wizzard_m: '배우려는 자세는 훌륭하구먼. 과목이 문제지만.', lizard_m: '…무는 법. 가르친다.' },
      opts: [{ t: '지름길 알려 주기', d: '골드 6분어치, 강화석 3', out: [{ say: [['n', '으어! 고맙다… 이거 도시락 값…']], r: { gold: 6, stone: 3 } }] },
        { t: '시험 문제 풀어 주기', d: '50%로 두루마리 2개, 50%로 골드 4분어치', out: [{ p: 50, say: [['n', '백 점이다… 으어… 상으로 받은 거 줄게…']], r: { scroll: 2 } }, { p: 50, say: [['n', '빵점이다… 으어…'], ['h', '미안해요. 저는 물어 본 적이 없어서…']], r: { gold: 4 } }] }] },
    { id: 'demon', spr: 'chort', name: '계약서 든 꼬마 악마',
      min: 18, text: [['n', '여기 서명만 하시면 됩니다! 작은 글씨는 안 읽으셔도 돼요!'], ['h', '작은 글씨가 세 장인데요.']],
      add: { wizzard_m: '도장은 함부로 찍는 게 아니다! 내가 젊었을 때 말이야…', knight_f: '저희는 이미 여신님과 계약했습니다! 평생으로요!' },
      opts: [{ t: '일단 서명하기', d: '강화석 25. 대신 위험한 길 3 스테이지: 적 체력 +40%, 공격 +25%, 골드 3배', out: [{ say: [['n', '감사합니다! 그럼 친구들 불러올게요!'], ['h', '…친구들이요?']], r: { stone: 25 }, mod: danger(3) }] },
        { t: '작은 글씨 다 읽기', d: '골드 8분어치', out: [{ say: [['d', '세 시간 뒤, 꼬마 악마가 먼저 지쳤어요.'], ['n', '그냥 이거 받고 가 주세요…']], r: { gold: 8 } }] }] },
    { id: 'quokka', spr: 'pet_quokka', name: '웃고 있는 쿼카',
      text: [['d', '쿼카가 활짝 웃으며 다가와요. 손에 뭔가 쥐고 있어요.'], ['h', '귀여워! …근데 그거 제 지갑 아니에요?']],
      add: { elf_m: '…손버릇이 좋네.', lizard_f: '웃는 얼굴에 독 못 뱉죠~' },
      opts: [{ t: '같이 웃기', d: '골드 10분어치', out: [{ say: [['d', '쿼카가 지갑을 돌려줬어요. 들어 있던 것보다 두둑해요.'], ['h', '더 있는데요? …모르는 척할까요?']], r: { gold: 10 } }] },
        { t: '술래잡기 하기', d: '50%로 골드 20분어치, 50%로 골드 3분어치', out: [{ p: 50, say: [['h', '잡았다! 쿼카 비밀 창고까지 찾았어요!']], r: { gold: 20 } }, { p: 50, say: [['d', '쿼카는 여전히 웃고 있어요. 아주 멀리서요.']], r: { gold: 3 } }] }] },
    { id: 'library', spr: 'masked_orc', name: '책 반납하러 온 오크',
      min: 60, text: [['n', '이 책… 반납이 이백 년 늦었다. 사서가 무섭다.'], ['h', '연체료가 엄청나겠는데요.']],
      add: { wizzard_m: '책은 제때 돌려줘야지! …나도 두 권 있구먼.', wizzard_f: '그 책, 다음은 내 차례였어. …이백 년은 아니고.' },
      opts: [{ t: '대신 반납해 주기', d: '두루마리 3개', out: [{ say: [['d', '사서가 한참 노려보더니 두루마리를 내밀었어요.'], ['h', '착한 일 하고 이렇게 떨린 건 처음이에요.']], r: { scroll: 3 } }] },
        { t: '연체료 보태 주기', d: '골드 5분어치로 다이아 20', cost: { gold: 5 }, out: [{ say: [['n', '너, 착한 인간. 책갈피로 쓰던 거 준다.']], r: { gem: 20 } }] }] },
  ];
  const EV = {}; R.EVENTS.forEach((e) => { EV[e.id] = e; });
  const N = R.EVENTS.length, SETS = Math.floor(N / 8);

  // ------------------------------------------------------------ 상태
  const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
  const num = (v, a, b, d) => { v = +v; return isFinite(v) ? U.clamp(v, a, b) : d; };
  let checked = null;
  /** S.road = { seen: {사건: 만난 수}, f: 이야기 기억, mods: 걸려 있는 효과, last: 최근 만난 사건, got: 받은 모음 보상, n: 만난 수 } */
  function st() {
    const S = G.S;
    if (S.road && checked === S.road) return S.road;
    const r = obj(S.road), seen = obj(r.seen);
    r.seen = {}; Object.keys(seen).forEach((k) => { if (EV[k]) r.seen[k] = num(seen[k], 0, 1e6, 1); });
    r.f = obj(r.f);
    r.last = (Array.isArray(r.last) ? r.last : []).filter((k) => EV[k]).slice(-8);
    r.mods = (Array.isArray(r.mods) ? r.mods : []).filter((m) => m && typeof m === 'object' && m.name).slice(0, 4).map((m) => {
      const o = { k: String(m.k || ''), name: String(m.name).replace(/[<>&]/g, '').slice(0, 14), left: Math.floor(num(m.left, 0, 10, 0)) };
      if (m.way === 'hard' || m.way === 'odd') o.way = m.way;
      [['eh', 1, 1.5], ['ea', 1, 1.5], ['gold', 1, 3], ['dmg', 1, 1.5], ['def', 0.5, 1.5]].forEach((x) => { if (m[x[0]] !== undefined) o[x[0]] = num(m[x[0]], x[1], x[2], 1); });
      return o;
    }).filter((m) => m.left > 0);
    r.got = Math.floor(num(r.got, 0, SETS, 0)); r.n = Math.floor(num(r.n, 0, 1e9, 0));
    S.road = checked = r;
    return r;
  }
  const seenN = () => Object.keys(st().seen).length;
  const mul = (k) => { let v = 1; const M = st().mods; for (let i = 0; i < M.length; i++) if (M[i][k]) v *= M[i][k]; return v; };
  const owned = (k) => (G.S.allies.lv[k] || 0) > 0;
  function addMod(m) {
    const r = st(), old = r.mods.findIndex((x) => x.k === m.k);
    if (old >= 0) r.mods.splice(old, 1);      // 같은 종류는 겹치지 않고 새것으로 바뀐다
    r.mods.push(Object.assign({}, m)); draw();
  }

  // ------------------------------------------------------------ 전투에 끼어드는 곳
  /** 새로 나온 몬스터에게 길의 효과를 한 번 입힌다. 던전에서는 쓰지 않는다 */
  function dress(m) {
    m.road = true;
    if (!st().mods.length || B.mode === 'dungeon') return;
    const eh = mul('eh'), ea = mul('ea'), g = mul('gold');
    if (eh !== 1) { m.maxHp *= eh; m.hp *= eh; }
    m.atk *= ea; m.goldMul *= g;
  }
  B.hook('tick', () => { for (let i = 0; i < B.mobs.length; i++) if (!B.mobs[i].road) dress(B.mobs[i]); });
  B.hook('bossStart', (m) => { if (!m.road) dress(m); });
  B.hook('dmg', (o) => { if (B.mode !== 'dungeon' && st().mods.length) o.d.dmg *= mul('dmg'); });
  B.hook('heroHurt', (o) => { if (B.mode !== 'dungeon' && st().mods.length) o.dmg *= mul('def'); });
  /** 지거나 물러나면 적이 강해지는 길에서는 내려온다 (막힌 채로 남지 않게) */
  function lose() {
    const r = st(), bad = r.mods.filter((m) => m.eh > 1 || m.ea > 1);
    if (!bad.length) return;
    r.mods = r.mods.filter((m) => bad.indexOf(m) < 0); draw();
    toast(U.josa(bad[0].name, '을/를') + ' 벗어났어요');
  }
  G.on('bossfail', lose); G.on('retreat', lose);
  G.on('rebirth', () => { st().mods = []; drop(); draw(); });
  G.on('stageclear', () => {
    const r = st();
    if (!r.mods.length) return;
    const way = r.mods.find((m) => m.way), end = [];
    r.mods.forEach((m) => { m.left--; if (m.left <= 0) end.push(m); });
    r.mods = r.mods.filter((m) => m.left > 0);
    if (way && way.way === 'odd') {
      const o = roll(R.ODD);
      if (o.r) { const got = give(o.r); toast('수상한 길: ' + words(got), 'good'); } else toast('수상한 길: ' + U.pick(o.say));
    }
    end.forEach((m) => {
      if (m.way === 'hard') { const got = give(R.HARD_END); if (UI()) { UI().sfx('jackpot'); UI().bigNote('험한 길을 지났어요', words(got)); } } else if (!m.way) toast(m.name + ' 효과가 끝났어요');
    });
    draw();
  });

  // ------------------------------------------------------------ 보상
  const UI = () => (G.UI && G.UI.ACT ? G.UI : null);
  const toast = (t, c) => { const u = UI(); if (u && !u.sleeping) u.toast(t, c); };
  function roll(list) { return list.length < 2 ? list[0] : list[U.weighted(list.map((x) => x.p || 1))]; }
  const goldN = (min) => Math.max(1, Math.floor(G.goldMinutes(1) * min));
  /** 사건 보상을 넣고, 실제로 받은 것을 돌려준다 */
  function give(r) {
    const o = {};
    if (r.goldN || r.gold) o.gold = r.goldN || goldN(r.gold);
    ['gem', 'scroll'].forEach((k) => { if (r[k]) o[k] = r[k]; });
    if (r.stone) o.stone = r.set ? r.stone : Math.round(r.stone * (1 + Math.min(200, G.S.maxStage) / 100));      // 강화석은 멀리 갈수록 조금 더
    G.gain(o);
    if (r.relic) o.relicList = G.dropRelic(r.relic);
    if (UI()) { if (o.gem) UI().bump('cur-gem'); if (o.gold) UI().bump('cur-gold'); UI().dirty = true; }
    return o;
  }
  const relicN = (o) => (o.relicList || []).reduce((n, q) => n + q.n, 0);
  const words = (o) => [o.gold && '골드 +' + U.fmt(o.gold), o.gem && '다이아 +' + o.gem, o.stone && '강화석 +' + o.stone, o.scroll && '두루마리 +' + o.scroll, relicN(o) && '유물 조각 +' + relicN(o)].filter(Boolean).join(', ');
  const modWords = (m) => [m.eh > 1 && '적 체력 +' + U.pct(m.eh - 1), m.ea > 1 && '적 공격 +' + U.pct(m.ea - 1), m.gold && '처치 골드 ' + m.gold + '배', m.dmg && '주는 피해 +' + U.pct(m.dmg - 1), m.def && '받는 피해 ' + (m.def < 1 ? '-' : '+') + U.pct(Math.abs(m.def - 1)), m.way === 'odd' && '깰 때마다 뭔가 나와요'].filter(Boolean).join(', ');

  // ------------------------------------------------------------ 무엇을 만날까
  function pool() {
    const r = st(), c = G.cleared();
    return R.EVENTS.filter((e) => c >= (e.min || 0) && !(e.once && r.seen[e.id]) && (!e.need || e.need(r.f)) && (!e.who || owned(e.who)) && r.last.indexOf(e.id) < 0);
  }
  function choose() {
    const r = st(), P = pool();
    if (!P.length) return null;
    return P[U.weighted(P.map((e) => (e.need ? 5 : 1) * (r.seen[e.id] ? 1 : 3)))];
  }

  // ------------------------------------------------------------ 화면
  // cur = 길에 나와 있는 것 { kind: 'meet' | 'fork' | 'mimic', left 남은 초, ... }. 보스전이나 창이 뜬 동안에는 시계도 멈추고 숨는다
  let cur = null, next = U.rand(R.first[0], R.first[1]), forkAt = -1e9, forkDue = 0, clock = 0, last = 0, lastAd = null, talk = null;
  const el = {};
  const calm = () => {
    const u = UI();
    return !!u && G.debug && G.debug.isRunning() && !document.hidden && !(G.held && G.held()) && !(G.Ads && G.Ads.busy) && !u.sleeping && !u.modalKey && !u.storyBusy() && !UIclimb() &&
      B.mode === 'stage' && !B.hold && !B.descent && !(B.intro > 0) && B.hero.state !== 'dead' && G.S.named && !document.querySelector('.claimpop');
  };
  const UIclimb = () => !!G.UI.climb;
  function sprName(k) { const f = globalThis.ATLAS.f; return [k, k + '_idle_f0', k + '_f0'].find((n) => f[n]) || k; }
  /** 그림을 box 안에 꼭 맞는 정수 배율로 */
  function pic(k, box) { const n = sprName(k), f = globalThis.ATLAS.f[n]; return f ? G.UI.spr(n, Math.max(1, Math.floor(box / Math.max(f[2], f[3])))) : ''; }
  /** 한 사건의 그림이 움직이면 프레임을 돌린다 */
  function drop() { cur = null; ['npc', 'mimic', 'fork'].forEach((k) => { if (el[k]) el[k].classList.remove('on'); }); }
  function later() { next = U.rand(R.gap[0], R.gap[1]); }
  function showMeet(e) {
    cur = { kind: 'meet', e, left: R.wait };
    el.npc.innerHTML = '<b>!</b>' + pic(e.spr, 48); el.npc.setAttribute('aria-label', e.name);
    G.UI.sfx('page');
    if (Math.random() < 0.6) G.emit('say', 'hero', U.pick(['여신님, 저기 뭐가 있어요!', '어? 저기 좀 눌러 봐 주세요.', '누가 있는데요? 여신님이 정해 주세요!']));
  }
  function showFork() {
    cur = { kind: 'fork', left: R.fork.wait }; forkAt = clock;
    G.UI.sfx('page');
  }
  function showMimic() {
    cur = { kind: 'mimic', left: R.mimic.time, n: 0, sum: 0 };
    G.UI.sfx('warn'); G.emit('say', 'hero', '황금 미믹이 도망가요! 여신님, 잡아 주세요!');
  }
  function endMimic(caught) {
    const c = cur; drop(); later();
    if (!c.n) { return; }
    if (caught) {
      const got = give({ gold: R.mimic.catch });
      G.UI.sfx('jackpot'); G.UI.banner('미믹을 잡았어요!', 'gold', '골드 +' + U.fmt(c.sum + got.gold)); B.confetti(24);
    } else toast('미믹이 도망갔어요. 골드 +' + U.fmt(c.sum), 'good');
  }
  /** 걸려 있는 효과 표시. 여럿이면 급한 것 하나와 수 */
  function draw() {
    if (!el.chip) return;
    const M = st().mods, m = M.find((x) => x.k === 'danger') || M.find((x) => x.way) || M[M.length - 1];
    const sig = m ? m.name + m.left + M.length : '';
    if (el.sig !== sig) {
      el.sig = sig;
      if (m) { el.chip.innerHTML = '<b>' + m.name + '</b><span>' + m.left + '</span>' + (M.length > 1 ? '<em>+' + (M.length - 1) + '</em>' : ''); el.chip.className = m.eh > 1 ? 'red' : ''; }
    }
    el.chip.classList.toggle('on', !!m && B.mode !== 'dungeon' && !(cur && cur.kind === 'fork' && !el.hidden));
  }
  function place() {
    const f = document.getElementById('field'), b = document.getElementById('skillbar');
    if (!f || !b) return;
    const bot = Math.max(0, Math.round(f.getBoundingClientRect().bottom - b.getBoundingClientRect().top));
    if (el.bot !== bot) { el.bot = bot; f.style.setProperty('--road-b', bot + 'px'); }
  }
  function beat() {
    const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
    if (!UI() || !G.S) return;
    const ok = calm();
    el.hidden = !ok;
    el.npc.classList.toggle('on', ok && !!cur && cur.kind === 'meet');
    el.fork.classList.toggle('on', ok && !!cur && cur.kind === 'fork');
    if (cur && cur.kind === 'mimic') mimicBeat(ok, dt); else el.mimic.classList.remove('on');
    draw();
    if (!ok) return;
    place(); clock += dt;
    if (cur) {
      if (cur.kind === 'mimic') return;
      cur.left -= dt;
      el.npc.classList.toggle('bye', cur.kind === 'meet' && cur.left < 6);
      if (cur.kind === 'fork') { const t = '갈림길이에요 <span>' + Math.ceil(Math.max(0, cur.left)) + '</span>'; if (el.ft !== t) { el.ft = t; el.fork.innerHTML = t; } }
      if (cur.left <= 0) { const k = cur.kind; drop(); if (k === 'meet') later(); }
      return;
    }
    if (G.cleared() < R.from) return;
    if (forkDue && clock - forkDue < 12) { forkDue = 0; showFork(); return; }
    forkDue = 0;
    next -= dt;
    if (next > 0 || performance.now() - (G.UI.bannerT || -1e9) < 1700) return;
    if (st().n >= 2 && Math.random() < R.mimic.p) showMimic(); else { const e = choose(); if (e) showMeet(e); else showMimic(); }
  }
  /** 미믹은 오른쪽에서 왼쪽으로 달아났다가 되돌아온다. 보스전이 시작되면 숨고 끝나면 이어진다 */
  function mimicBeat(ok, dt) {
    el.mimic.classList.toggle('on', ok);
    if (!ok) return;
    cur.left -= dt;
    const p = 1 - cur.left / R.mimic.time, k = Math.abs(((p * 2.5 + 1) % 2) - 1), w = document.getElementById('field').clientWidth;
    const x = 78 + k * (w - 78 - 96);
    el.mimic.style.transform = 'translateX(' + Math.round(x) + 'px)';
    if (cur.left <= 0) endMimic(false);
  }
  G.on('stage', () => {
    if (!UI() || !G.S) return;
    const sub = D.chapterOf(G.S.stage).sub;
    if ((sub === 1 || sub === 11) && G.cleared() >= R.fork.from && G.S.stage > 1 && clock - forkAt > R.fork.gap && !cur && !st().mods.some((m) => m.way || m.k === 'danger')) forkDue = clock || 0.01;
  });

  // ------------------------------------------------------------ 창
  function who(e, k) { return k === 'h' ? G.S.heroName : k === 'n' ? e.name : D.ALLIES[k] ? D.ALLIES[k].name : ''; }
  function lines(e, L) {
    return '<div class="rdtalk">' + L.map((l) => (l[0] === 'd' ? '<p class="nar">' + l[1] + '</p>' : '<p class="' + (l[0] === 'h' ? 'me' : l[0] === 'n' ? 'npc' : 'al') + '"><b>' + G.UI.esc(who(e, l[0])) + '</b>' + l[1] + '</p>')).join('') + '</div>';
  }
  const footNote = () => { const r = st(), n = seenN(), to = Math.min(N, (r.got + 1) * 8); return '<p class="rdseen">만난 사건 ' + n + '/' + N + (r.got < SETS ? '<small>' + to + '개를 만나면 다이아 ' + R.setGem * (r.got + 1) + '</small>' : '') + '</p>'; };
  const costOf = (o) => (o.cost && o.cost.gold ? goldN(o.cost.gold) : 0);
  function openMeet(e) {
    const r = st();
    drop(); later();
    r.seen[e.id] = (r.seen[e.id] || 0) + 1; r.n++; r.last = r.last.concat(e.id).slice(-8);
    // 데리고 있는 동료 가운데 할 말이 있는 한 명 (출전 중인 동료 먼저)
    const say = Object.keys(e.add || {}).filter(owned), out = say.filter((k) => G.S.allies.slots.indexOf(k) >= 0), k = U.pick(out.length ? out : say);
    talk = { e, lines: k ? e.text.concat([[k, e.add[k]]]) : e.text, opts: e.opts.filter((o) => !o.who || owned(o.who)), done: false };
    lastAd = null;
    const render = () => {
      if (talk.done) return;
      document.getElementById('mfoot').innerHTML = talk.opts.map((o, i) => { const c = costOf(o); return '<button class="btn ' + (o.who ? 'green' : i ? 'gray' : 'gold') + ' rdopt' + (c > G.S.gold ? ' cant' : '') + '" data-act="roadPick" data-arg="' + i + '"><b>' + o.t + '</b><small>' + o.d + (c ? ' (' + U.fmt(c) + ')' : '') + '</small></button>'; }).join('');
    };
    G.UI.modal({ key: 'road', cls: 'road', title: e.name, body: '<div class="rdart">' + pic(e.spr, 72) + '</div>' + lines(e, talk.lines) + footNote(), foot: ' ', render,
      onClose: () => { talk = null; } });
    render();
    G.save();
  }
  function pickOpt(i) {
    const t = talk, o = t && !t.done && t.opts[i];
    if (!o) return;
    const c = costOf(o);
    if (c > G.S.gold) return G.UI.fail('골드가 부족해요');
    t.done = true;
    if (c) G.S.gold -= c;
    const res = roll(o.out), got = res.r ? give(res.r) : null;
    if (res.f) Object.assign(st().f, res.f);
    if (res.mod) addMod(res.mod);
    if (got) lastAd = got;
    const bonus = setBonus();
    G.UI.sfx(got && (got.gem || got.relicList) ? 'jackpot' : got ? 'reward' : 'buff');
    const rw = (ico, v, l) => '<div class="rw">' + G.UI.ibox(ico, 32) + '<b>' + v + '</b><span>' + l + '</span></div>';
    const cards = !got ? '' : '<div class="rewards">' + (got.gold ? rw('ic_coin_s', U.fmt(got.gold), '골드') : '') + (got.gem ? rw('ic_gem', got.gem, '다이아') : '') + (got.stone ? rw('ic_stone', got.stone, '강화석') : '') + (got.scroll ? rw('ic_sscroll', got.scroll, '두루마리') : '') +
      (got.relicList || []).map((q) => rw('ic_rl_' + q.k, '+' + q.n, D.RELICS[q.k].name)).join('') + '</div>';
    const m = res.mod, title = t.e.name;
    const foot = () => { document.getElementById('mfoot').innerHTML = (lastAd && lastAd === got ? G.Ads.btn('road', '', '보상 두 배') : '') + '<button class="btn gold" data-act="close">계속 걷기</button>'; };
    talk = null;
    G.UI.modal({ key: 'road', cls: 'road', title, silent: true, body: '<div class="rdart">' + pic(t.e.spr, 72) + '</div>' + lines(t.e, res.say) + cards +
      (m ? '<p class="rdmod' + (m.eh > 1 || m.def > 1 ? ' bad' : '') + '"><b>' + m.name + '</b>' + m.left + ' 스테이지 동안<br>' + modWords(m) + '</p>' : '') + (bonus ? '<p class="rdmod"><b>사건 ' + bonus.n + '개를 만났어요</b>다이아 +' + bonus.gem + '</p>' : '') + footNote(), foot: ' ', render: foot });
    foot();
    G.UI.dirty = true; G.save();
  }
  /** 여덟 가지를 만날 때마다 한 번씩 다이아 */
  function setBonus() {
    const r = st(); let gem = 0;
    while (r.got < SETS && seenN() >= (r.got + 1) * 8) { r.got++; gem += R.setGem * r.got; }
    if (!gem) return null;
    G.gain({ gem }); G.UI.bump('cur-gem');
    return { n: r.got * 8, gem };
  }
  function openFork() {
    drop();
    const btn = (w) => '<button class="btn ' + (w.k === 'easy' ? 'gray' : w.k === 'hard' ? 'red' : 'gold') + ' rdopt" data-act="roadWay" data-arg="' + w.k + '"><b>' + w.name + '</b><small>' + w.d + '</small></button>';
    G.UI.modal({ key: 'road', cls: 'road', title: '갈림길', body: '<div class="rdart">' + pic('tt_83', 72) + '</div>' + lines({ name: '' }, [['h', '길이 셋으로 갈라졌어요. 여신님, 어디로 갈까요?']]) + '<p class="rdhint">보스에게 지거나 물러나면 편한 길로 돌아와요</p>', foot: R.WAYS.map(btn).join('') });
  }

  // ------------------------------------------------------------ 시작
  G.on('uiReady', () => {
    const f = document.getElementById('field'), mk = (id, act, label) => { const b = document.createElement('button'); b.id = id; b.setAttribute('data-act', act); b.setAttribute('aria-label', label); f.appendChild(b); return b; };
    el.npc = mk('roadnpc', 'roadMeet', '길 위의 사건');
    el.mimic = mk('roadmimic', 'roadMimic', '황금 미믹 잡기'); el.mimic.innerHTML = '<i></i>' + pic('mimic_f2', 48);
    el.fork = mk('roadfork', 'roadFork', '갈림길 고르기');
    el.chip = mk('roadchip', 'roadInfo', '지금 걸린 효과');
    Object.assign(G.UI.ACT, {
      roadMeet() { if (cur && cur.kind === 'meet') openMeet(cur.e); },
      roadPick(i) { pickOpt(+i); },
      roadFork() { if (cur && cur.kind === 'fork') openFork(); },
      roadWay(k) {
        if (G.UI.modalKey !== 'road') return;
        const w = R.WAYS.find((x) => x.k === k); G.UI.closeModal(true);
        if (!w) return;
        G.UI.sfx('confirm');
        if (w.mod) { addMod(w.mod); G.UI.bigNote(w.name, w.k === 'hard' ? '끝까지 가면 큰 상자' : '뭐가 나올까요?'); G.emit('say', 'hero', w.k === 'hard' ? '여신님이 고르신 길이면… 가 볼게요!' : '으스스한데 조금 설레요.'); } else G.emit('say', 'hero', '역시 편한 길이 최고죠!');
        G.save();
      },
      roadMimic(a, e2) {
        if (!cur || cur.kind !== 'mimic') return;
        cur.n++; const g = give({ gold: R.mimic.gold }).gold; cur.sum += g;
        G.UI.sfx('coin'); e2.classList.remove('hit'); void e2.offsetWidth; e2.classList.add('hit');
        const s = document.createElement('u'); s.textContent = '+' + U.fmt(g); e2.appendChild(s); setTimeout(() => s.remove(), 600);
        if (cur.n >= R.mimic.taps) endMimic(true);
      },
      roadInfo() {
        const M = st().mods; if (!M.length) return;
        G.UI.modal({ key: 'road', cls: 'road', title: '지금 걸린 효과', body: M.map((m) => '<p class="rdmod' + (m.eh > 1 || m.def > 1 ? ' bad' : '') + '"><b>' + m.name + '</b>' + m.left + ' 스테이지 남음<br>' + modWords(m) + (m.way === 'hard' ? '<br>끝까지 가면 큰 상자' : '') + '</p>').join('') + footNote(), foot: '<button class="btn gray" data-act="close">확인</button>' });
      },
    });
    G.Ads.on.road = () => {
      const g = lastAd; lastAd = null;
      if (!g) return;
      const got = give({ goldN: g.gold, gem: g.gem, stone: g.stone, scroll: g.scroll, relic: relicN(g), set: 1 });
      G.UI.sfx('jackpot');
      if (G.UI.modalKey === 'road') G.UI.refreshModal();
      G.UI.rewardPop('보상 두 배', got);
    };
    last = performance.now();
    setInterval(beat, 100);
  });

  /** 시험과 다른 파일에서 쓰는 곳 */
  G.Road = { state: st, mods: () => st().mods, addMod, meet: (id) => { if (EV[id]) showMeet(EV[id]); }, open: (id) => { if (EV[id]) openMeet(EV[id]); }, pick: pickOpt, fork: showFork, mimic: showMimic, soon: (s) => { next = s || 0; }, cur: () => cur, give };
})(globalThis.G = globalThis.G || {});
