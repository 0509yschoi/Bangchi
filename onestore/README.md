# 원스토어 웹게임 묶음

원스토어 "웹" 상품으로 올리는 네 게임이다. `goddess`(여신 원정대), `abyss`(심연의 슬레이어), `crownless`(왕관 없는 땅), `frontier`(변방의 영지).

- 실행 URL: `https://0509yschoi.github.io/Bangchi/onestore/<게임>/?v=1.0.0`
- 개인정보처리방침: `https://0509yschoi.github.io/Bangchi/onestore/privacy.html`
- 게임 폴더는 `tools/build.py`가 만든 결과물이라 직접 고치지 않는다. 원본을 고치고 다시 만든다.
- `sdk.js`는 네 게임이 같이 쓰는 원스토어 SDK 연동이다. 일반 브라우저에서는 아무 일도 하지 않는다.
- 전면 광고: 원스토어에서 받은 광고 ID를 `<게임>/config.js`의 `interstitial`에 적으면 켜진다. `null`이면 광고가 나오지 않는다.
- 보상형 광고: `<게임>/config.js`의 `rewarded`에 광고 ID를 적으면 켜진다. 게임에서는 `OSAds.canReward`일 때만 버튼을 보이고 `await OSAds.reward()`가 `'granted'`일 때만 보상을 준다.
- 배포: `gh-pages` 브랜치에 올리면 1~2분 뒤 반영된다. 바꾼 뒤에는 원스토어 실행 URL의 `?v=`를 올린다.
