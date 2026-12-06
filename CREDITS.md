# 크레딧과 라이선스

게임에 쓰인 그림과 소리는 모두 **CC0 (퍼블릭 도메인)** 으로 공개된 무료 에셋입니다.
출처 표기 의무는 없지만, 훌륭한 작업물을 공개해 주신 분들께 감사의 뜻으로 적어 둡니다.

| 용도 | 에셋 | 제작 | 라이선스 |
| --- | --- | --- | --- |
| 캐릭터, 몬스터, 무기, 던전(실내) 타일 | 16x16 DungeonTileset II (v1.3) | [0x72](https://0x72.itch.io/dungeontileset-ii) | CC0 1.0 |
| 야외 배경(풀밭, 길, 나무, 집, 울타리, 눈밭) | Tiny Town, Tiny Ski | [Kenney](https://kenney.nl) | CC0 1.0 |
| 먼 배경 실루엣 | Pixel Platformer (backgrounds) | [Kenney](https://kenney.nl) | CC0 1.0 |
| 이모티콘 말풍선 | Emote Pack (pixel) | [Kenney](https://kenney.nl) | CC0 1.0 |
| 방어구, 장신구, 스킬 아이콘, 재화, 메뉴 아이콘, 스킬 이펙트, 펫(동물 타일을 축소) | Dungeon Crawl Stone Soup 32x32 tiles (Nov-2015 릴리스) | [DCSS 기여자들](https://github.com/crawl/tiles) | CC0 1.0 |
| 효과음 | RPG Audio, Impact Sounds, Interface Sounds, Music Jingles, Retro Sounds 2 | [Kenney](https://kenney.nl) | CC0 1.0 |
| 배경 음악 | Music Loops — "Retro Mystic", "Mission Plausible" | [Kenney](https://kenney.nl) | CC0 1.0 |
| 글꼴 | Galmuri (Galmuri11, Galmuri11 Bold, Galmuri9, Galmuri14) | [quiple](https://github.com/quiple/galmuri) | SIL Open Font License 1.1 |
| 글꼴 | Pretendard (Medium, ExtraBold, 게임에 쓰는 글자만 남긴 서브셋) | [orioncactus](https://github.com/orioncactus/pretendard) | SIL Open Font License 1.1 |
| 글꼴 | 나눔손글씨 펜 (Nanum Pen Script, 요일 글자만 남긴 서브셋) | NHN, 산돌커뮤니케이션 ([Google Fonts](https://fonts.google.com/specimen/Nanum+Pen+Script)) | SIL Open Font License 1.1 |

## 참고

- **글꼴만 CC0가 아닙니다.** 글꼴 Galmuri, Pretendard, 나눔손글씨 펜은 SIL OFL 1.1 로, 상업적 이용, 수정, 재배포, 게임 내 임베드가 모두 무료로 허용되지만
  저작권 자체는 원작자에게 있습니다. 라이선스 전문은 [`assets/fonts/LICENSE.txt`](assets/fonts/LICENSE.txt), [`LICENSE-Pretendard.txt`](assets/fonts/LICENSE-Pretendard.txt), [`LICENSE-NanumPenScript.txt`](assets/fonts/LICENSE-NanumPenScript.txt) 에 있습니다.
  게임에는 한글, 라틴 문자만 남긴 서브셋(woff2)을 넣었습니다.
- DCSS 타일은 라이선스가 불분명한 일부 타일을 제외하고 배포되는 공식 CC0 릴리스(`releases/Nov-2015`)만 사용했습니다.
- 색을 바꾼 몬스터/무기/벚꽃 나무/모래, 눈 지면, 캐릭터에 두른 외곽선은 위 CC0 원본을 `tools/build_assets.py` 에서 가공한 것입니다.
- 하늘, 구름, 해와 달은 코드로 직접 그립니다.
- 원본 파일은 이 작업 환경에서 접근 가능한 공개 GitHub 저장소(위 에셋들의 미러)에서 받았습니다:
  `crawl/tiles`, `lewiji/MagicMissile`(0x72 프레임 포함), `AAyberkU/game-assets`(Kenney All-in-1).
- UI(버튼, 패널, 아이콘 프레임)는 이미지 없이 직접 만든 CSS 픽셀 스타일입니다.
- UI 구성은 한국 방치형 RPG 장르의 공통 관례(상단 전투, 하단 탭, 행 리스트 강화, 등급색 장비 칸, 소환 확률표 등)를 참고했으며,
  특정 게임의 이름, 캐릭터, 그림은 사용하지 않았습니다.
