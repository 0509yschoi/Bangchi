# 왕관 없는 땅 2.0 모듈 약속

원본은 `crownless-src/`. 불러오는 순서: data, core, game, sfx, battle, stories, officers, legacy, ads, ui. 전부 일반 `<script>`(모듈 아님)라 최상위 이름이 전역이고 서로 겹치면 안 된다. 모듈 최상위에서는 `UI`나 `openModal`(ui.js)을 부르지 말고, 함수 안에서만 쓴다. CSS는 `crownless-src/css/<모듈>.css`에 따로 둔다.

## 게임 방향
한 판 8~15분(1초=1일, 1~4배속). 땅을 넓히고 → 121일째 열리는 「옛 왕도」(G.throne)를 차지해 영지 7곳 이상으로 30일을 지키면 왕이 된다. 다른 가문이 왕관을 쓰면 진다. 폰 세로(360~430px)가 기준 화면이다. 분위기는 중세 연대기, 문장은 격식 있는 존댓말(사건 설명)과 '-하였다'(연대기).

## 쓸 수 있는 것
- `on(ev, fn)`: `newGame`, `loaded`, `day{day}`, `battle{a,v,r,attId,defId,mine,win,before,wall,conquered,loot}`(우리 가문이 낀 것만), `built{v,k,lvl}`, `trained{v,k,n}`, `armySent{a}`, `armyHome{a,v}`, `gift{tid}`, `allied{al}`, `succession{old}`, `over{win,kind,day}`(kind: crown/conquest/alliance/fall/other), `goal{id}`, `decree{id}`
- `registerMod((key, tid, ctx) => 더할 값)`: 0.1이면 +10%. key: `prod`, `prod.wood|stone|food`, `cap`, `build.cost`(ctx.k), `train.cost`(ctx.k), `atk`/`def`(ctx {v,a,foe}, a.officer가 있을 수 있음), `speed`, `loot`, `rel`(예물 효과), `xp`(위세 획득). 플레이어 것은 `tid !== G.playerId`이면 0을 돌려줄 것
- `registerDefaults(g => ...)`: 저장(G, JSON)에 내 칸을 만든다. 새 게임과 옛 저장 불러오기 모두에서 불린다. 이미 있는 값은 지우지 않는다
- `registerCard(place, fn, order)`: HTML 문자열을 끼운다. place: `overview`(영지 목록 화면 맨 위), `house`(가문 탭), `target`(v: 남의 영지), `sendform`({target, mode}: 출정 칸 안), `start`(첫 화면), `over`(결과 화면), `menu`
- `registerAct('이름', ds => {})`: `data-act="이름"` 버튼 처리. 이름은 `모듈:동작` 꼴
- `queueEvent(type, data)` + `EVENTS[type] = data => def | null`: 시간을 멈추고 창을 띄운다. def = `{ icon 또는 portrait: 가문, title, text, cls, html(선택, 본문 아래 넣는 HTML), adSlot(선택), choices: [{ label, sub(작은 설명), icon, disabled, fn }] }`. fn이 문자열을 돌려주면 알림으로 뜬다. data는 JSON이어야 한다
- `registerStory({ id, weight, when: () => bool, make: () => def })`: 떠돌이 사건. 한 판에 한 번씩, 18~30일마다 하나
- `registerAd(slot, { label: ds => 글, can: ds => bool, reward: ds => {}, perGame, cool })`와 `adBtn(slot, { data, cls })`(ads.js, 광고를 못 쓰면 빈 문자열)
- 그 밖에 game.js의 `player()`, `T(id)`, `tribeVillages(id)`, `capital(id)`, `pers(t)`, `addRel`, `log(icon, text, kind, imp, tribes)`, `addUnits`, `chance/pick/rint/shuffle/clamp`, `j(낱말,'이')`(조사), `toast(text, cls)`(ui.js), `esc`, `shieldSvg(tribe, 'sm')`, `openModal(html, kind)`, `closeModal()`, `markDirty()`
- `Sfx.play('이름')`은 `if (window.Sfx)`가 필요 없도록 sfx.js가 항상 먼저 불린다: `tap, build, train, march, horn, clash, win, lose, coin, card, good, bad, crown, page`

## 지킬 것
- 외부 파일, 외부 네트워크 금지. 그림은 SVG, CSS, 이모지(2018년 이전 것 권장)
- 사용자가 보는 글에 em 대시(—)와 영어를 쓰지 않는다
- 전투와 죽음은 피나 잔혹 묘사 없이 담담하게(등급: 전체이용가 수준)
- 화면 폭 360px에서 넘치지 않게. 누를 것은 높이 40px 이상. `prefers-reduced-motion` 존중
- 기존 색 변수(`--card`, `--ink`, `--gold`, `--crimson` 등, style.css)를 쓴다. 양피지 창(`.modal-card`) 안은 밝은 바탕이다
