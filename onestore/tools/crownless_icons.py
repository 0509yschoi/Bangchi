#!/usr/bin/env python3
"""왕관 없는 땅에서 쓰는 최근 그림 문자를 게임에 담는다 → crownless-src/icons.css

2018년 뒤에 생긴 그림 문자는 옛 안드로이드나 윈도우 10에서 빈 네모로 나온다. 그것만 골라 글꼴로 들고 다닌다.
새 그림 문자를 쓰면 build.py 가 알려 준다. 그때 이것을 다시 돌린다.

  pip install fonttools brotli
  python3 onestore/tools/crownless_icons.py <글꼴 폴더>

글꼴 폴더에 없는 글꼴은 내려받는다. Noto Emoji 는 SIL Open Font License 1.1 이라 게임에 담아 팔 수 있다.
"""
import base64, io, pathlib, re, sys, urllib.request

SRC = pathlib.Path(__file__).resolve().parents[2] / 'crownless-src'
URL = 'https://raw.githubusercontent.com/googlefonts/noto-emoji/v2.047/fonts/'
# 이모지 11판(2018년) 뒤에 생긴 그림 문자
RECENT = re.compile('[\U0001F6D5-\U0001F6DF\U0001F6F9-\U0001F6FF\U0001F7E0-\U0001F7FF\U0001F90C-\U0001F90F\U0001F93F'
                    '\U0001F94D-\U0001F94F\U0001F96C-\U0001F97F\U0001F998-\U0001F9BF\U0001F9C1-\U0001F9CF'
                    '\U0001F9E7-\U0001F9FF\U0001FA00-\U0001FAFF]')


def used():
    text = ''.join(p.read_text(encoding='utf-8') for p in [*sorted((SRC / 'js').glob('*.js')), SRC / 'index.html'])
    return sorted(set(RECENT.findall(text)))


def missing():
    css = (SRC / 'icons.css').read_text(encoding='utf-8')
    have = {chr(int(h, 16)) for h in re.findall(r'U\+([0-9A-F]+)', css)}
    return [c for c in used() if c not in have]


def font(folder, name, chars):
    from fontTools import subset
    p = folder / name
    if not p.exists():
        folder.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(URL + name, p)
    opt = subset.Options(flavor='woff2', layout_features=['*'], hinting=False, name_IDs=[0, 1, 2, 13, 14])
    f = subset.load_font(str(p), opt)
    lack = [c for c in chars if ord(c) not in f.getBestCmap()]
    if lack:
        raise SystemExit(f'{name}에 없는 글자: {" ".join(lack)}')
    s = subset.Subsetter(opt)
    s.populate(unicodes=[ord(c) for c in chars])
    s.subset(f)
    out = io.BytesIO()
    subset.save_font(f, out, opt)
    print(f'{name}: {len(chars)}자 {len(out.getvalue()) // 1024}KB')
    return f"url(data:font/woff2;base64,{base64.b64encode(out.getvalue()).decode()}) format('woff2')"


def main(folder):
    icons = used()
    (SRC / 'icons.css').write_text(f"""/* onestore/tools/crownless_icons.py 가 만든 파일입니다. 직접 고치지 않습니다.
   그림: Noto Color Emoji, Copyright Google LLC, SIL Open Font License 1.1 (https://openfontlicense.org) */
@font-face {{
  font-family: 'Game Icons'; font-display: block;
  src: {font(folder, 'NotoColorEmoji.ttf', icons)};   /* 옛 브라우저 */
  src: {font(folder, 'Noto-COLRv1.ttf', icons)} tech(color-COLRv1);
  unicode-range: {', '.join(f'U+{ord(c):04X}' for c in icons)};
}}
""", encoding='utf-8')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(pathlib.Path(sys.argv[1]))
