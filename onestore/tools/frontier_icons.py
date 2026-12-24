#!/usr/bin/env python3
"""변방의 영지에 나오는 그림 문자를 게임에 담을 글꼴로 만든다 → frontier-src/css/icons.css

기기 글꼴에 없는 그림 문자는 빈 네모로 나오므로, 쓰는 것만 골라 게임이 직접 들고 다닌다.
새 그림 문자를 쓰면 build.py 가 알려 준다. 그때 이것을 다시 돌린다.

  pip install fonttools brotli
  python3 onestore/tools/frontier_icons.py <글꼴 폴더>

글꼴 폴더에 없는 글꼴은 내려받는다. 모두 SIL Open Font License 1.1 이라 게임에 담아 팔 수 있다.
"""
import base64, io, pathlib, re, sys, urllib.request

SRC = pathlib.Path(__file__).resolve().parents[2] / 'frontier-src'
URL = {
    'Noto-COLRv1.ttf': 'https://raw.githubusercontent.com/googlefonts/noto-emoji/v2.047/fonts/Noto-COLRv1.ttf',
    'NotoColorEmoji.ttf': 'https://raw.githubusercontent.com/googlefonts/noto-emoji/v2.047/fonts/NotoColorEmoji.ttf',
    'NotoSansSymbols2-Regular.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/notosanssymbols2/NotoSansSymbols2-Regular.ttf',
}
MARKS = '★✦✓'   # 색이 없는 기호
EMOJI = re.compile('[\u2300-\u27BF\u2B00-\u2BFF\U0001F000-\U0001FAFF]')
# 2020년 뒤에 나온 그림 문자. 옛 브라우저에도 따로 챙겨 준다
RECENT = re.compile('[\U0001F6D6-\U0001F6DF\U0001F6FB-\U0001F6FF\U0001F90C\U0001F972\U0001F977\U0001F978\U0001F9A3\U0001F9A4\U0001F9AB-\U0001F9AD\U0001F9CB\U0001FA74-\U0001FA77\U0001FA7B-\U0001FA7F\U0001FA83-\U0001FA8F\U0001FA96-\U0001FAFF]')


def used():
    text = ''.join(p.read_text(encoding='utf-8') for p in [*sorted((SRC / 'js').glob('*.js')), SRC / 'index.html'])
    return sorted(set(EMOJI.findall(text)))


def covered():
    css = (SRC / 'css/icons.css').read_text(encoding='utf-8')
    return {chr(int(h, 16)) for r in re.findall(r'unicode-range: ([^;]+);', css) for h in re.findall(r'U\+([0-9A-F]+)', r)}


def missing():
    have = covered()
    return [c for c in used() if c not in have]


def font(folder, name, chars):
    from fontTools import subset
    p = folder / name
    if not p.exists():
        folder.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(URL[name], p)
    opt = subset.Options(flavor='woff2', layout_features=['*'], hinting=False, name_IDs=[0, 1, 2, 13, 14])
    f = subset.load_font(str(p), opt)
    lack = [c for c in chars if ord(c) not in f.getBestCmap()]
    if lack:
        raise SystemExit(f'{name}에 없는 글자: {" ".join(lack)}')
    s = subset.Subsetter(opt)
    s.populate(unicodes=[ord(c) for c in chars] + [0x200D, 0xFE0F])
    s.subset(f)
    out = io.BytesIO()
    subset.save_font(f, out, opt)
    print(f'{name}: {len(chars)}자 {len(out.getvalue()) // 1024}KB')
    return f"url(data:font/woff2;base64,{base64.b64encode(out.getvalue()).decode()}) format('woff2')"


def main(folder):
    icons = [c for c in used() if c not in MARKS]
    recent = [c for c in icons if RECENT.match(c)]
    span = lambda cs: ', '.join(f'U+{ord(c):04X}' for c in cs)
    (SRC / 'css/icons.css').write_text(f"""/* onestore/tools/frontier_icons.py 가 만든 파일입니다. 직접 고치지 않습니다.
   그림: Noto Color Emoji, 기호: Noto Sans Symbols 2. Copyright Google LLC, SIL Open Font License 1.1 (https://openfontlicense.org) */
/* 옛 브라우저: 최근에 생긴 그림 문자만 채운다 */
@font-face {{
  font-family: 'Game Icons Old'; font-display: block;
  src: {font(folder, 'NotoColorEmoji.ttf', recent)};
  unicode-range: {span(recent)};
}}
@font-face {{
  font-family: 'Game Icons'; font-display: block;
  src: {font(folder, 'Noto-COLRv1.ttf', icons)} tech(color-COLRv1);
  unicode-range: {span(icons)}, U+FE0F, U+200D;
}}
@font-face {{
  font-family: 'Game Marks'; font-display: block;
  src: {font(folder, 'NotoSansSymbols2-Regular.ttf', [c for c in MARKS])};
  unicode-range: {span(MARKS)};
}}
""", encoding='utf-8')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(pathlib.Path(sys.argv[1]))
