#!/usr/bin/env python3
"""밖에서 그려 온 그림을 게임용 작은 도트 그림으로 바꿔서 그림 묶음에 넣는다.

챗지피티 같은 그림 도구는 1024px쯤 되는 큰 그림을 준다. 도트처럼 보여도 칸이 고르지 않고
가장자리가 번져 있어서 그대로는 못 쓴다. 이 도구가 배경을 지우고, 도트 한 칸의 크기를 찾아
칸마다 색 하나를 뽑아 진짜 도트 그림으로 만든다.

필요한 것: Python 3, Pillow. 원본 소재 묶음 없이 돌아간다 (assets/atlas.png 를 직접 고친다).

  python3 tools/import_art.py art/src/ic_token.png             이름은 파일 이름에서 따온다: ic_token
  python3 tools/import_art.py 그림.png --as ic_stone --size 13    긴 쪽이 13칸을 넘으면 13칸으로 줄인다
  python3 tools/import_art.py --apply                          art/sprites 의 그림을 묶음에 다시 넣는다
  python3 tools/import_art.py --ref                            참고 그림 두 장(art/style-reference.png, art/current-icons.png)을 다시 만든다

하는 일
  1. 배경 지우기: 투명 배경은 그대로 쓰고, 단색이나 체크무늬 배경은 가장자리에서 이어진 부분만 지운다
  2. 격자 찾기: 그림 속 도트 한 칸의 크기를 찾아 칸마다 색 하나를 뽑는다 (못 찾으면 그냥 줄인다)
  3. 크기 맞추기, 색 수 줄이기, 테두리 넣기 (어두운 테두리가 이미 있으면 넣지 않는다)
  4. art/sprites/<이름>.png 로 저장하고 assets/atlas.png, assets/atlas_white.png, js/atlas.js 에 넣는다
  5. art/preview.png 에 원본, 전, 후를 나란히 그려 둔다 (눈으로 확인하는 용도)

게임에 넣은 뒤에는 sw.js 의 CACHE 이름을 올려야 이미 깔린 기기에도 새 그림이 간다.
"""
import argparse
import json
import os
import sys

from PIL import Image, ImageChops, ImageFilter

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ART = os.path.join(ROOT, 'art')
SPR = os.path.join(ART, 'sprites')
ATLAS_PNG = os.path.join(ROOT, 'assets', 'atlas.png')
WHITE_PNG = os.path.join(ROOT, 'assets', 'atlas_white.png')
ATLAS_JS = os.path.join(ROOT, 'js', 'atlas.js')

OUTLINE = (63, 38, 49, 255)      # 게임의 작은 아이콘이 쓰는 테두리 색
WORK = 512                       # 계산은 긴 쪽 512px 로 줄여서 한다
PAD = 2                          # 묶음 안에서 그림 사이 간격
NO_DITHER = getattr(getattr(Image, 'Dither', Image), 'NONE', 0)
MEDIANCUT = getattr(getattr(Image, 'Quantize', Image), 'MEDIANCUT', 0)


def pixels(im):
    """그림의 칸들을 (r, g, b, a) 목록으로. 새 Pillow 는 getdata 대신 get_flattened_data 를 쓴다."""
    return list((getattr(im, 'get_flattened_data', None) or im.getdata)())


# ---------------------------------------------------------------- 1. 배경 지우기
def border_pixels(im):
    w, h = im.size
    px = im.load()
    out = [px[x, 0] for x in range(w)] + [px[x, h - 1] for x in range(w)]
    out += [px[0, y] for y in range(h)] + [px[w - 1, y] for y in range(h)]
    return out


def flood_from_border(near):
    """near: 배경 색과 비슷한 곳이 255 인 그림. 가장자리에서 이어진 곳만 255 로 남긴다."""
    w, h = near.size
    buf = bytearray(near.tobytes())
    stack = [x for x in range(w)] + [(h - 1) * w + x for x in range(w)]
    stack += [y * w for y in range(h)] + [y * w + w - 1 for y in range(h)]
    last = w * (h - 1)
    while stack:
        i = stack.pop()
        if buf[i] != 255:
            continue
        buf[i] = 128
        x = i % w
        if x:
            stack.append(i - 1)
        if x < w - 1:
            stack.append(i + 1)
        if i >= w:
            stack.append(i - w)
        if i < last:
            stack.append(i + w)
    return Image.frombytes('L', (w, h), bytes(buf)).point(lambda v: 255 if v == 128 else 0)


def remove_bg(im, tol=30):
    """배경을 투명하게 만든다. (그림, 한 줄 설명)을 돌려준다."""
    edge = border_pixels(im)
    if sum(1 for p in edge if p[3] < 24) / len(edge) >= 0.6:
        return im, '투명 배경이라 그대로 썼어요'
    # 가장자리 색을 비슷한 것끼리 묶는다
    groups = []          # [합 r, 합 g, 합 b, 개수]
    for p in edge:
        for g in groups:
            c = (g[0] / g[3], g[1] / g[3], g[2] / g[3])
            if max(abs(p[0] - c[0]), abs(p[1] - c[1]), abs(p[2] - c[2])) <= tol * 0.6:
                g[0] += p[0]; g[1] += p[1]; g[2] += p[2]; g[3] += 1
                break
        else:
            groups.append([p[0], p[1], p[2], 1])
    groups.sort(key=lambda g: -g[3])
    share = [g[3] / len(edge) for g in groups]
    if share[0] >= 0.7:
        picked = groups[:1]
    elif len(groups) > 1 and share[0] + share[1] >= 0.8 and share[1] >= 0.2:
        picked = groups[:2]            # 두 색이 번갈아 나오는 가짜 투명 체크무늬
    else:
        return im, '배경이 단색이 아니라서 지우지 못했어요. 투명 배경이나 단색 배경으로 다시 받아 주세요'
    bgs = [tuple(int(round(g[i] / g[3])) for i in range(3)) for g in picked]
    rgb = im.convert('RGB')
    near = Image.new('L', im.size, 0)
    for c in bgs:
        r, g, b = ImageChops.difference(rgb, Image.new('RGB', im.size, c)).split()
        m = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v <= tol else 0)
        near = ImageChops.lighter(near, m)
    # 진분홍이나 초록처럼 그림에 안 쓰는 쨍한 색이면 고리 구멍 같은 안쪽까지 지운다.
    # 흰색이나 회색은 그림 안의 흰 부분까지 지워질 수 있어서 가장자리에서 이어진 곳만 지운다
    key = len(bgs) == 1 and max(bgs[0]) >= 128 and (max(bgs[0]) - min(bgs[0])) / max(bgs[0]) >= 0.6
    bg = near if key else flood_from_border(near)
    keep = ImageChops.invert(bg).filter(ImageFilter.MinFilter(3))       # 배경과 섞인 가장자리 한 겹을 걷어 낸다
    out = im.copy()
    out.putalpha(ImageChops.darker(im.getchannel('A'), keep))
    return out, ('체크무늬 배경을 지웠어요' if len(bgs) > 1 else '쨍한 단색 배경을 안쪽 구멍까지 지웠어요' if key else '단색 배경을 지웠어요')


def trim(im, thr=32):
    box = im.getchannel('A').point(lambda v: 255 if v >= thr else 0).getbbox()
    return im.crop(box) if box else im


# ---------------------------------------------------------------- 2. 격자 찾기
def profiles(im):
    """세로 경계마다, 가로 경계마다 색이 얼마나 바뀌는지. ex[i] 는 x = i + 1 자리의 세로 경계."""
    w, h = im.size
    flat = Image.frombytes('RGBA', im.size, im.convert('RGBa').tobytes())      # 투명한 곳의 색은 0 으로 눌러 둔다

    def diff(a, b):
        d = ImageChops.difference(a, b).split()
        s = d[0]
        for t in d[1:]:
            s = ImageChops.add(s, t)
        return s

    dx = diff(flat.crop((0, 0, w - 1, h)), flat.crop((1, 0, w, h))).tobytes()
    dy = diff(flat.crop((0, 0, w, h - 1)), flat.crop((0, 1, w, h))).tobytes()
    ex = [0] * (w - 1)
    for y in range(h):
        o = y * (w - 1)
        for x in range(w - 1):
            ex[x] += dx[o + x]
    ey = [sum(dy[y * w:(y + 1) * w]) for y in range(h - 1)]
    return ex, ey


def smooth(e):
    n = len(e)
    return [(e[i - 1] if i else 0) + e[i] + (e[i + 1] if i < n - 1 else 0) for i in range(n)]


def best_phase(e3, total, p):
    """간격 p 로 선을 그을 때 경계가 가장 많이 걸리는 시작 자리. (걸린 비율, 시작 자리)
    e3 는 양옆 한 칸씩을 더한 값이라, 선에서 한 칸 어긋난 경계까지 센다."""
    n = len(e3)
    best = (0.0, 0.0)
    ph = 0.0
    while ph < p:
        tot = cnt = 0
        pos = ph
        while pos <= n:
            i = int(round(pos)) - 1
            if 0 <= i < n:
                tot += e3[i]
                cnt += 1
            pos += p
        if cnt >= 4 and tot / total > best[0]:
            best = (tot / total, ph)
        ph += 0.5
    return best


def find_grid(im):
    """도트 한 칸의 크기와 격자 시작 자리. 못 찾으면 None. 돌려주는 값: (칸 크기, x 시작, y 시작, 점수)

    진짜 도트 그림은 색이 바뀌는 경계가 모두 격자선 위에 있다. 간격 p 로 선을 그어 경계의 몇 할이 선에
    걸리는지 재고, 아무 그림에서나 우연히 걸릴 비율(3/p)을 뺀 값이 가장 큰 p 를 고른다.
    p 의 배수는 선이 듬성해서 절반만 걸리고, p 의 절반은 다 걸리지만 우연 몫이 커서 진다."""
    w, h = im.size
    if min(w, h) < 24:
        return None
    ex, ey = profiles(im)
    tx, ty = sum(ex) or 1, sum(ey) or 1
    ex, ey = smooth(ex), smooth(ey)

    def score(p):
        cx, phx = best_phase(ex, tx, p)
        cy, phy = best_phase(ey, ty, p)
        return (cx + cy) / 2 - 3.0 / p, phx, phy

    best = None
    p = 4.0
    top = min(w, h) / 4.0
    while p <= top:
        sc = score(p)[0]
        if best is None or sc > best[0]:
            best = (sc, p)
        p += 0.1 if p < 24 else 0.25
    if best is None or best[0] < 0.3:
        return None

    def refine(p0):
        out = None
        for k in range(-30, 31):             # 그 둘레를 더 촘촘히
            p = p0 + k * 0.01
            sc, phx, phy = score(p)
            if out is None or sc > out[3]:
                out = (p, phx, phy, sc)
        return out

    out = refine(best[1])
    # 선을 하나 걸러(또는 둘 걸러) 그어도 걸리는 경계가 거의 그대로면, 찾은 간격은 진짜 칸의 절반(또는 삼분의 일)이다
    while True:
        cap = out[3] + 3.0 / out[0]
        for mul in (2, 3):
            if out[0] * mul > top:
                continue
            big = refine(out[0] * mul)
            if big[3] + 3.0 / big[0] >= cap * 0.88:
                out = big
                break
        else:
            break
    return out


def walk_lines(e3, p, ph, n):
    """격자선 자리들. 칸 크기가 조금씩 다른 그림도 따라가도록, 선마다 근처에서 경계가 가장 센 자리로 맞춘다."""
    m = len(e3)

    def strength(pos):
        i = int(round(pos)) - 1
        return e3[i] if 0 <= i < m else 0

    comb = []
    pos = ph - p * int(ph / p)
    while pos <= n:
        comb.append(pos)
        pos += p
    if not comb:
        return [0.0, float(n)]
    floor = 0.35 * sum(strength(c) for c in comb) / len(comb)
    reach = max(1, int(p * 0.3))

    def snap(pos):
        c = int(round(pos))
        cand = max(range(c - reach, c + reach + 1), key=lambda q: strength(q) - abs(q - pos) * 1e-6)
        return float(cand) if strength(cand) > floor else pos

    start = max(comb, key=strength)          # 가장 뚜렷한 선에서 시작해 양쪽으로 걸어 나간다
    lines = [start]
    pos = start + p
    while pos < n - p * 0.25:
        pos = snap(pos)
        lines.append(pos)
        pos += p
    pos = start - p
    while pos > p * 0.25:
        pos = snap(pos)
        lines.insert(0, pos)
        pos -= p
    if lines[0] > p * 0.5:
        lines.insert(0, 0.0)
    else:
        lines[0] = 0.0
    if n - lines[-1] > p * 0.5:
        lines.append(float(n))
    else:
        lines[-1] = float(n)
    return lines


def sample_grid(im, p, phx, phy):
    """격자 칸마다 가운데 절반의 평균색을 뽑아 작은 그림을 만든다."""
    w, h = im.size
    ex, ey = profiles(im)
    lx, ly = walk_lines(smooth(ex), p, phx, w), walk_lines(smooth(ey), p, phy, h)
    out = Image.new('RGBA', (len(lx) - 1, len(ly) - 1), (0, 0, 0, 0))
    px = out.load()
    for j in range(len(ly) - 1):
        y0, y1 = ly[j], ly[j + 1]
        for i in range(len(lx) - 1):
            x0, x1 = lx[i], lx[i + 1]
            mx, my = (x1 - x0) * 0.25, (y1 - y0) * 0.25
            bx, by = int(round(x0 + mx)), int(round(y0 + my))
            box = (bx, by, max(bx + 1, int(round(x1 - mx))), max(by + 1, int(round(y1 - my))))
            c = im.crop(box).resize((1, 1), Image.BOX).getpixel((0, 0))
            if c[3] >= 128:
                px[i, j] = (c[0], c[1], c[2], 255)
    return out


# ---------------------------------------------------------------- 3. 다듬기
def hard_alpha(im):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            px[x, y] = (p[0], p[1], p[2], 255) if p[3] >= 128 else (0, 0, 0, 0)
    return im


def fit(im, size):
    """긴 쪽이 size 칸을 넘으면 줄인다 (늘리지는 않는다)."""
    w, h = im.size
    if max(w, h) <= size:
        return im, False
    k = size / max(w, h)
    return hard_alpha(im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.BOX)), True


def reduce_colors(im, n):
    data = pixels(im)
    solid = [p[:3] for p in data if p[3]]
    if not n or len(set(solid)) <= n:
        return im
    strip = Image.new('RGB', (len(solid), 1))
    strip.putdata(solid)
    it = iter(pixels(strip.quantize(colors=n, method=MEDIANCUT, dither=NO_DITHER).convert('RGB')))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.putdata([next(it) + (255,) if p[3] else (0, 0, 0, 0) for p in data])
    return out


def has_dark_edge(im):
    """가장자리 칸의 대부분이 이미 어두우면 테두리가 있는 그림으로 본다."""
    px = im.load()
    w, h = im.size
    edge = dark = 0
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if not p[3]:
                continue
            if x == 0 or y == 0 or x == w - 1 or y == h - 1 or not (px[x - 1, y][3] and px[x + 1, y][3] and px[x, y - 1][3] and px[x, y + 1][3]):
                edge += 1
                dark += max(p[:3]) < 110
    return edge > 0 and dark / edge >= 0.6


def outline(im, color=OUTLINE):
    """한 칸짜리 테두리를 두른다 (사방으로 한 칸씩 커진다). build_assets.py 의 outline 과 같다."""
    w, h = im.size
    out = Image.new('RGBA', (w + 2, h + 2), (0, 0, 0, 0))
    out.paste(im, (1, 1))
    src = out.copy().load()
    px = out.load()
    for y in range(h + 2):
        for x in range(w + 2):
            if src[x, y][3] > 40:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w + 2 and 0 <= ny < h + 2 and src[nx, ny][3] > 40:
                    px[x, y] = color
                    break
    return out


def convert(path, size=0, colors=16, edge='auto', grid='auto', log=print):
    """큰 그림 하나를 게임용 작은 그림으로. (작은 그림, 배경 지운 원본)을 돌려준다."""
    im = Image.open(path).convert('RGBA')
    log('  원본 %dx%d' % im.size)
    k = 1.0
    if max(im.size) > WORK:
        k = WORK / max(im.size)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.BOX)
    im, note = remove_bg(im)
    log('  배경: ' + note)
    im = trim(im)
    src = im
    g = find_grid(im) if grid == 'auto' else None
    if grid not in ('auto', 'off'):
        cell = max(im.size) / float(grid)             # 긴 쪽을 몇 칸으로 볼지 직접 정한 경우
        ex, ey = profiles(im)
        g = (cell, best_phase(smooth(ex), sum(ex) or 1, cell)[1], best_phase(smooth(ey), sum(ey) or 1, cell)[1], 0)
    if g:
        small = trim(sample_grid(im, g[0], g[1], g[2]), 1)
        log('  격자: 원본에서 한 칸이 %.1fpx (점수 %.2f), 도트 %dx%d' % (g[0] / k, g[3], small.width, small.height))
    else:
        small = im
        log('  격자: 못 찾았어요. 도트 그림이 아니거나 칸이 고르지 않아요')
        if not size:
            size = 32
            log('  크기를 정하지 않아 긴 쪽 32칸으로 줄여요 (--size 로 바꿀 수 있어요)')
    if size:
        want = size - (2 if edge == 'on' else 0)
        small, shrunk = fit(small, want)
        if shrunk:
            log('  크기: 긴 쪽 %d칸으로 줄였어요. 도트가 뭉개질 수 있으니 미리보기를 꼭 보세요' % want)
    small = reduce_colors(hard_alpha(small), colors)
    if edge == 'on' or (edge == 'auto' and not has_dark_edge(small)):
        if size and max(small.size) + 2 > size:
            small, _ = fit(small, size - 2)
            small = reduce_colors(small, colors)
        small = outline(small)
        log('  테두리: 넣었어요')
    else:
        log('  테두리: 그림에 이미 있어서 넣지 않았어요' if edge == 'auto' else '  테두리: 넣지 않았어요')
    log('  결과 %dx%d, 색 %d가지' % (small.width, small.height, len(set(p for p in pixels(small) if p[3]))))
    return small, src


# ---------------------------------------------------------------- 4. 그림 묶음에 넣기
def load_atlas():
    with open(ATLAS_JS, encoding='utf-8') as fh:
        text = fh.read()
    a = text.index('window.ATLAS=') + len('window.ATLAS=')
    b = text.rindex(';')
    return text[:a], json.loads(text[a:b]), text[b:]


def white_of(im):
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.putdata([(255, 255, 255, p[3]) if p[3] else (0, 0, 0, 0) for p in pixels(im)])
    return out


def apply_sprites(items, log=print):
    """items: {이름: 그림}. 같은 크기면 제자리에, 더 작으면 같은 칸 안에, 아니면 묶음 아래에 덧붙인다."""
    head, meta, tail = load_atlas()
    atlas = Image.open(ATLAS_PNG).convert('RGBA')
    white = Image.open(WHITE_PNG).convert('RGBA')
    frames = meta['f']
    add = []
    done = 0
    for name, im in items.items():
        old = frames.get(name)
        if old:
            box = (old[0], old[1], old[0] + old[2], old[1] + old[3])
            if (old[2], old[3]) == im.size and pixels(atlas.crop(box)) == pixels(im):
                continue                                   # 이미 같은 그림
            blank = Image.new('RGBA', (old[2], old[3]), (0, 0, 0, 0))
            atlas.paste(blank, box[:2])
            white.paste(blank, box[:2])
            if im.width <= old[2] and im.height <= old[3]:
                atlas.paste(im, box[:2])
                white.paste(white_of(im), box[:2])
                frames[name] = [old[0], old[1], im.width, im.height]
                log('  %s: 제자리에 넣었어요 (%dx%d)' % (name, im.width, im.height))
                done += 1
                continue
        add.append((name, im))
    if add:
        add.sort(key=lambda t: (-t[1].height, -t[1].width, t[0]))
        w = meta['w']
        box = atlas.getchannel('A').getbbox()
        x, y, shelf = PAD, (box[3] if box else 0) + PAD, 0
        place = []
        for name, im in add:
            if x + im.width + PAD > w:
                x, y, shelf = PAD, y + shelf + PAD, 0
            place.append((name, im, x, y))
            shelf = max(shelf, im.height)
            x += im.width + PAD
        h = (y + shelf + PAD + 3) // 4 * 4
        if h > atlas.height:
            def grow(sheet):
                out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
                out.paste(sheet, (0, 0))
                return out
            atlas, white = grow(atlas), grow(white)
            meta['h'] = h
        for name, im, px, py in place:
            atlas.paste(im, (px, py))
            white.paste(white_of(im), (px, py))
            frames[name] = [px, py, im.width, im.height]
            log('  %s: 묶음 아래에 덧붙였어요 (%dx%d)' % (name, im.width, im.height))
            done += 1
    if not done:
        return 0
    atlas.save(ATLAS_PNG, optimize=True)
    white.save(WHITE_PNG, optimize=True)
    with open(ATLAS_JS, 'w', encoding='utf-8') as fh:
        fh.write(head + json.dumps(meta, separators=(',', ':')) + tail)
    return done


def sprite_files():
    if not os.path.isdir(SPR):
        return {}
    return {fn[:-4]: Image.open(os.path.join(SPR, fn)).convert('RGBA') for fn in sorted(os.listdir(SPR)) if fn.endswith('.png')}


# ---------------------------------------------------------------- 5. 미리보기, 참고 그림
PANEL = (34, 26, 20, 255)        # 게임 창 바탕색
LIGHT = (214, 200, 170, 255)     # 밝은 바탕에서도 보이는지 확인용


def atlas_sprite(name, atlas=None, frames=None):
    if frames is None:
        frames = load_atlas()[1]['f']
    if atlas is None:
        atlas = Image.open(ATLAS_PNG).convert('RGBA')
    f = frames.get(name)
    return atlas.crop((f[0], f[1], f[0] + f[2], f[1] + f[3])) if f else None


def up(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def preview(rows, path):
    """rows: [(이름, 배경 지운 원본, 전 그림 또는 None, 새 그림)]. 원본, 전 4배, 후 1배 2배 4배 8배를 어두운 바탕과 밝은 바탕에."""
    cellh = 150
    sheet = Image.new('RGBA', (860, cellh * len(rows)), PANEL)
    for r, (name, src, old, new) in enumerate(rows):
        y = r * cellh
        sheet.paste(Image.new('RGBA', (300, cellh), LIGHT), (560, y))
        x = 10
        if src is not None:
            t = src.copy()
            t.thumbnail((128, 128), Image.LANCZOS)
            sheet.alpha_composite(t, (x, y + (cellh - t.height) // 2))
        x = 160
        if old is not None:
            t = up(old, 4)
            sheet.alpha_composite(t, (x, y + (cellh - t.height) // 2))
        x = 250
        for k in (1, 2, 4):
            t = up(new, k)
            sheet.alpha_composite(t, (x, y + (cellh - t.height) // 2))
            x += t.width + 14
        x = 570
        for k in (1, 2, 4):
            t = up(new, k)
            sheet.alpha_composite(t, (x, y + (cellh - t.height) // 2))
            x += t.width + 14
    sheet.save(path)


REF_ROWS = [
    ['knight_m_idle_f0', 'elf_f_idle_f0', 'wizzard_m_idle_f0', 'goblin_idle_f0', 'big_demon_idle_f0'],
    ['ic_gem', 'ic_gold', 'ic_scroll', 'ic_journal', 'ic_ticket_gold', 'ic_rl_lamp', 'ic_potion', 'ic_orb'],
    ['ic_coin_s', 'ic_gem_s', 'ui_heart_full', 'ic_st_fire', 'ic_st_atk', 'ic_st_crit'],
]


def style_reference(path):
    """챗지피티에 함께 올릴 참고 그림: 게임 안에서 쓰는 캐릭터와 아이콘을 크게 늘려 한 장에."""
    _, meta, _ = load_atlas()
    atlas = Image.open(ATLAS_PNG).convert('RGBA')
    scale = [6, 5, 8]
    rows = []
    for names, k in zip(REF_ROWS, scale):
        rows.append([up(s, k) for s in (atlas_sprite(n, atlas, meta['f']) for n in names) if s is not None])
    gap = 28
    w = max(sum(t.width for t in row) + gap * (len(row) + 1) for row in rows)
    h = sum(max(t.height for t in row) for row in rows) + gap * (len(rows) + 1)
    sheet = Image.new('RGBA', (w, h), PANEL)
    y = gap
    for row in rows:
        rh = max(t.height for t in row)
        x = (w - sum(t.width for t in row) - gap * (len(row) - 1)) // 2
        for t in row:
            sheet.alpha_composite(t, (x, y + rh - t.height))
            x += t.width + gap
        y += rh + gap
    sheet.convert('RGB').save(path, optimize=True)


HAND_DRAWN = ['ic_token', 'ic_stone', 'ic_mail', 'ic_ingot', 'ic_exp', 'ic_lock']     # 게임 안에서 직접 찍어 그린 작은 그림들


def current_icons(path):
    """지금 게임에 들어 있는 작은 그림들을 크게 늘려 한 장에. 다시 그려 달라고 할 때 구도 참고용."""
    from PIL import ImageDraw
    _, meta, _ = load_atlas()
    atlas = Image.open(ATLAS_PNG).convert('RGBA')
    tiles = [(n, up(atlas_sprite(n, atlas, meta['f']), 12)) for n in HAND_DRAWN if n in meta['f']]
    gap, label = 28, 22
    w = sum(t.width for _, t in tiles) + gap * (len(tiles) + 1)
    h = max(t.height for _, t in tiles) + gap * 2 + label
    sheet = Image.new('RGBA', (w, h), PANEL)
    draw = ImageDraw.Draw(sheet)
    x = gap
    for name, t in tiles:
        sheet.alpha_composite(t, (x, gap + (h - gap * 2 - label - t.height) // 2))
        draw.text((x + t.width // 2, h - gap // 2 - label // 2), name, fill=(230, 214, 180, 255), anchor='mm')
        x += t.width + gap
    sheet.convert('RGB').save(path, optimize=True)


# ---------------------------------------------------------------- 실행
def main():
    ap = argparse.ArgumentParser(description='밖에서 그려 온 그림을 게임용 도트 그림으로 바꿔 넣는다')
    ap.add_argument('files', nargs='*', help='큰 그림 파일들 (보통 art/src/ 안)')
    ap.add_argument('--as', dest='name', help='게임 안 그림 이름 (없으면 파일 이름). 파일이 하나일 때만')
    ap.add_argument('--size', type=int, default=0, help='긴 쪽의 최대 칸 수 (테두리 포함). 넘을 때만 줄인다')
    ap.add_argument('--colors', type=int, default=16, help='남길 색 수 (0 이면 줄이지 않는다)')
    ap.add_argument('--edge', choices=['auto', 'on', 'off'], default='auto', help='테두리: 없을 때만 넣기, 항상, 안 넣기')
    ap.add_argument('--grid', default='auto', help="auto, off, 또는 긴 쪽의 칸 수를 직접 (예: 16)")
    ap.add_argument('--no-apply', action='store_true', help='art/sprites 에만 저장하고 묶음은 건드리지 않는다')
    ap.add_argument('--apply', action='store_true', help='art/sprites 의 모든 그림을 묶음에 다시 넣는다')
    ap.add_argument('--ref', action='store_true', help='art/style-reference.png 와 art/current-icons.png 를 다시 만든다')
    a = ap.parse_args()
    if a.ref:
        os.makedirs(ART, exist_ok=True)
        style_reference(os.path.join(ART, 'style-reference.png'))
        current_icons(os.path.join(ART, 'current-icons.png'))
        print('art/style-reference.png 와 art/current-icons.png 를 만들었어요')
    if a.name and len(a.files) != 1:
        sys.exit('--as 는 파일이 하나일 때만 쓸 수 있어요')
    if a.files:
        os.makedirs(SPR, exist_ok=True)
    rows, made = [], {}
    for path in a.files:
        name = a.name or os.path.splitext(os.path.basename(path))[0]
        print(name + '  <-  ' + path)
        small, src = convert(path, a.size, a.colors, a.edge, a.grid)
        rows.append((name, src, atlas_sprite(name), small))
        small.save(os.path.join(SPR, name + '.png'), optimize=True)
        made[name] = small
    if rows:
        preview(rows, os.path.join(ART, 'preview.png'))
        print('미리보기: art/preview.png (왼쪽부터 원본, 전 4배, 후 1배 2배 4배)')
    if a.apply:
        made = sprite_files()
        if not made:
            print('art/sprites 에 넣을 그림이 아직 없어요')
            return
    if made and not a.no_apply:
        print('그림 묶음에 넣는 중')
        if apply_sprites(made):
            # 그림이 바뀌었으니 그림 주소 뒤의 표시도 다시 쓴다 (옛 그림이 브라우저에 남아 섞이지 않게)
            import subprocess
            subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bump_version.py'), '--fix'])
            print('끝. 올릴 때는 python3 tools/bump_version.py <다음 번호> <이름> 으로 버전을 올려 주세요')
        else:
            print('  바뀐 그림이 없어요')
    elif not (rows or a.ref):
        ap.print_help()


if __name__ == '__main__':
    main()
