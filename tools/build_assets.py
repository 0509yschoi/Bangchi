#!/usr/bin/env python3
"""
에셋 빌드 스크립트 — CC0 원본 에셋을 게임에서 쓰는 형태로 가공합니다.

  python3 tools/build_assets.py \
      --ox72   <0x72 DungeonTilesetII frames 폴더> \
      --dcss   <crawl-tiles releases/Nov-2015 폴더> \
      --kenney <Kenney Audio 폴더> \
      --kenney2d <Kenney "2D assets" 폴더 (Tiny Town, Tiny Ski, Pixel Platformer, Emote Pack)> \
      --font   <Galmuri 서브셋 woff2 폴더> \
      --out    <저장소 루트>

산출물
  assets/atlas.png, assets/atlas_white.png   스프라이트 아틀라스 (+ 피격 플래시용 흰색 실루엣)
  js/atlas.js                                프레임 좌표
  js/sfxdata.js                              효과음 (base64 mp3)
  assets/audio/bgm_*.ogg|mp3                 배경음
  assets/fonts/*.woff2                       폰트
  assets/icon-*.png                          앱 아이콘

원본 출처와 라이선스는 CREDITS.md 참고.
"""
import argparse, base64, colorsys, json, math, os, shutil, subprocess, sys
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--ox72', required=True)
ap.add_argument('--dcss', required=True)
ap.add_argument('--kenney', required=True)
ap.add_argument('--kenney2d', required=True)
ap.add_argument('--font', required=True)
ap.add_argument('--out', required=True)
A = ap.parse_args()

OUT = A.out
os.makedirs(os.path.join(OUT, 'assets', 'audio'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'assets', 'fonts'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'js'), exist_ok=True)

sprites = {}  # name -> RGBA image


def load(path):
    return Image.open(path).convert('RGBA')


def ox(name):
    return load(os.path.join(A.ox72, name + '.png'))


def dc(rel):
    im = load(os.path.join(A.dcss, rel + '.png'))
    if 'gui/spells' in rel:
        return im            # spell icons keep their dark frame
    return clean_bg(im)


def clean_bg(im):
    """Some DCSS tiles ship with a flat opaque backdrop — flood-fill it away from the corners."""
    px = im.load()
    w, h = im.size
    corners = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
    cols = [px[c] for c in corners]
    if not all(c[3] == 255 for c in cols) or len(set(cols)) != 1:
        return im
    key = cols[0]
    im = im.copy()
    px = im.load()
    stack = list(corners)
    seen = set()
    while stack:
        x, y = stack.pop()
        if (x, y) in seen or x < 0 or y < 0 or x >= w or y >= h:
            continue
        seen.add((x, y))
        if px[x, y] != key:
            continue
        px[x, y] = (0, 0, 0, 0)
        stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return im


# ---------------------------------------------------------------- recolor helpers
def map_colors(im, fn):
    """Apply fn(r,g,b)->(r,g,b) per unique colour, keeping alpha."""
    im = im.copy()
    px = im.load()
    cache = {}
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            k = (r, g, b)
            if k not in cache:
                cache[k] = tuple(int(max(0, min(255, round(v)))) for v in fn(r, g, b))
            px[x, y] = cache[k] + (a,)
    return im


def hue_shift(deg, sat=1.0, val=1.0, min_sat=0.12):
    def fn(r, g, b):
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        if s >= min_sat:
            h = (h + deg / 360.0) % 1.0
            s = min(1.0, s * sat)
        v = min(1.0, v * val)
        r2, g2, b2 = colorsys.hsv_to_rgb(h, s, v)
        return r2 * 255, g2 * 255, b2 * 255
    return fn


def colorize(tint, amount, val=1.0):
    tr, tg, tb = tint

    def fn(r, g, b):
        lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
        # keep contrast: push luminance through the tint colour
        cr, cg, cb = tr * lum * 1.9, tg * lum * 1.9, tb * lum * 1.9
        return ((r + (cr - r) * amount) * val,
                (g + (cg - g) * amount) * val,
                (b + (cb - b) * amount) * val)
    return fn


def set_hue(deg, sat_mul=1.0, sat_min=0.0, val=1.0):
    """Force every colour to one hue (keeps value structure) — strong recolour."""
    def fn(r, g, b):
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        s2 = min(1.0, max(sat_min if v > 0.2 else 0, s * sat_mul))
        r2, g2, b2 = colorsys.hsv_to_rgb(deg / 360.0, s2, min(1.0, v * val))
        return r2 * 255, g2 * 255, b2 * 255
    return fn


OUTLINE = (63, 38, 49, 255)     # Kenney Tiny 시리즈와 같은 외곽선 색


def outline(im, color=OUTLINE):
    """1px 외곽선을 둘러 밝은 배경에서도 또렷하게 (캔버스는 사방 1px 씩 커진다)."""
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


# ---------------------------------------------------------------- 0x72 characters
HEROES = ['knight_m', 'knight_f', 'elf_m', 'elf_f', 'wizzard_m', 'wizzard_f', 'lizard_m', 'lizard_f']
MONSTERS = ['tiny_zombie', 'goblin', 'imp', 'skelet', 'muddy', 'swampy', 'zombie', 'ice_zombie',
            'masked_orc', 'orc_warrior', 'orc_shaman', 'necromancer', 'wogol', 'chort',
            'big_zombie', 'ogre', 'big_demon']

for h in HEROES:
    for i in range(4):
        sprites[f'{h}_idle_f{i}'] = ox(f'{h}_idle_anim_f{i}')
        sprites[f'{h}_run_f{i}'] = ox(f'{h}_run_anim_f{i}')
    sprites[f'{h}_hit_f0'] = ox(f'{h}_hit_anim_f0')

for m in MONSTERS:
    for i in range(4):
        sprites[f'{m}_idle_f{i}'] = ox(f'{m}_idle_anim_f{i}')
        sprites[f'{m}_run_f{i}'] = ox(f'{m}_run_anim_f{i}')

# recoloured monster variants: new name -> (base, colour fn)
VARIANTS = {
    'goblin_red':     ('goblin', hue_shift(-110, 1.1)),
    'skelet_ice':     ('skelet', colorize((120, 190, 255), 0.55, 1.05)),
    'skelet_gold':    ('skelet', colorize((255, 200, 70), 0.65, 1.05)),
    'imp_void':       ('imp', hue_shift(-95, 1.0)),
    'chort_void':     ('chort', hue_shift(-90, 1.0)),
    'wogol_void':     ('wogol', hue_shift(200, 1.3)),
    'orc_gold':       ('orc_warrior', hue_shift(-60, 1.2, 1.1)),
    'necro_gold':     ('necromancer', hue_shift(120, 1.1, 1.1)),
    'zombie_dark':    ('zombie', hue_shift(160, 0.9, 0.85)),
    'ogre_red':       ('ogre', hue_shift(-100, 1.25)),
    'ogre_frost':     ('ogre', hue_shift(95, 1.1, 1.1)),
    'ogre_gold':      ('ogre', set_hue(44, 1.6, 0.45, 1.15)),
    'big_zombie_dark': ('big_zombie', hue_shift(150, 1.1, 0.9)),
    'big_demon_void': ('big_demon', hue_shift(-95, 1.05)),
    'big_demon_frost': ('big_demon', hue_shift(190, 0.9, 1.05)),
    # 챕터마다 늘어난 몬스터
    'goblin_blue':    ('goblin', hue_shift(110, 1.0)),
    'tiny_zombie_pink': ('tiny_zombie', hue_shift(-120, 1.1, 1.05)),
    'imp_green':      ('imp', hue_shift(110, 1.0)),
    'wogol_green':    ('wogol', hue_shift(-60, 1.1)),
    'chort_orange':   ('chort', hue_shift(35, 1.2, 1.05)),
    'masked_orc_red': ('masked_orc', hue_shift(-90, 1.2)),
    'swampy_night':   ('swampy', hue_shift(150, 0.9, 0.9)),
    'goblin_dark':    ('goblin', hue_shift(160, 0.6, 0.8)),
    'muddy_snow':     ('muddy', colorize((200, 225, 255), 0.7, 1.15)),
    'goblin_frost':   ('goblin', colorize((140, 200, 255), 0.6, 1.08)),
    'orc_shaman_red': ('orc_shaman', hue_shift(-100, 1.2)),
    'wogol_red':      ('wogol', hue_shift(150, 1.2)),
    'swampy_pink':    ('swampy', hue_shift(-130, 1.1, 1.05)),
    'necro_void':     ('necromancer', hue_shift(-70, 1.1)),
    'muddy_sand':     ('muddy', colorize((230, 190, 110), 0.65, 1.1)),
    'chort_gold':     ('chort', set_hue(44, 1.3, 0.4, 1.1)),
    # 두 번째 바퀴 챕터 보스
    'big_zombie_gold': ('big_zombie', set_hue(44, 1.3, 0.4, 1.1)),
    'ogre_void':      ('ogre', hue_shift(-95, 1.1)),
    'big_demon_red':  ('big_demon', hue_shift(-25, 1.3)),
    'big_zombie_ice': ('big_zombie', colorize((150, 200, 255), 0.6, 1.1)),
    'ogre_pink':      ('ogre', hue_shift(-140, 1.1, 1.05)),
    'big_demon_green': ('big_demon', hue_shift(110, 1.1)),
    # 챕터 9 별빛 설원, 챕터 10 여신의 정원 전용
    'skelet_star':    ('skelet', set_hue(265, 1.0, 0.38, 1.05)),
    'wogol_snow':     ('wogol', colorize((215, 232, 255), 0.72, 1.15)),
    'imp_frost':      ('imp', hue_shift(190, 0.9, 1.08)),
    'masked_orc_frost': ('masked_orc', colorize((150, 205, 255), 0.6, 1.08)),
    'orc_shaman_star': ('orc_shaman', hue_shift(150, 1.0, 1.05)),
    'big_zombie_star': ('big_zombie', set_hue(262, 1.2, 0.35, 1.1)),
    'ogre_star':      ('ogre', set_hue(225, 1.1, 0.4, 1.1)),
    'goblin_bloom':   ('goblin', set_hue(330, 0.95, 0.45, 1.5)),
    'imp_gold':       ('imp', set_hue(46, 1.2, 0.4, 1.12)),
    'masked_orc_holy': ('masked_orc', set_hue(150, 0.9, 0.35, 1.2)),
    'swampy_gold':    ('swampy', set_hue(50, 1.3, 0.4, 1.12)),
    'orc_shaman_holy': ('orc_shaman', set_hue(48, 0.9, 0.32, 1.25)),
    'big_demon_holy': ('big_demon', set_hue(48, 0.75, 0.32, 1.22)),
    'big_zombie_bloom': ('big_zombie', set_hue(325, 1.0, 0.4, 1.12)),
    # 챕터 11 유성 사막, 챕터 12 하늘 끝 마을 전용
    'skelet_ember':   ('skelet', set_hue(18, 1.2, 0.5, 1.08)),
    'chort_star':     ('chort', set_hue(248, 1.1, 0.45, 1.15)),
    'muddy_star':     ('muddy', set_hue(282, 1.1, 0.45, 1.15)),
    'orc_ember':      ('orc_warrior', set_hue(10, 1.2, 0.45, 1.1)),
    'necro_star':     ('necromancer', set_hue(205, 1.1, 0.45, 1.15)),
    'ogre_ember':     ('ogre', set_hue(16, 1.35, 0.5, 1.12)),
    'big_demon_star': ('big_demon', set_hue(250, 1.1, 0.45, 1.12)),
    'tiny_zombie_sky': ('tiny_zombie', set_hue(192, 0.9, 0.4, 1.3)),
    'wogol_sky':      ('wogol', set_hue(210, 0.8, 0.35, 1.3)),
    'zombie_cloud':   ('zombie', colorize((240, 246, 255), 0.78, 1.25)),
    'chort_sky':      ('chort', set_hue(178, 0.9, 0.4, 1.25)),
    'necro_cloud':    ('necromancer', colorize((255, 240, 205), 0.7, 1.25)),
    'big_zombie_sky': ('big_zombie', colorize((235, 244, 255), 0.8, 1.25)),
    'ogre_sky':       ('ogre', set_hue(195, 0.85, 0.35, 1.28)),
}
# 기사 외형(스킨): 갑옷 색만 바꾼다 (맞을 때 그림까지)
SKIN_FN = {
    'knight_red': hue_shift(-170, 1.3),
    'knight_gold': set_hue(44, 1.4, 0.4, 1.1),
    'knight_dark': hue_shift(80, 0.7, 0.62),
    'knight_white': colorize((235, 240, 255), 0.75, 1.2),
    'knight_violet': hue_shift(90, 1.2),
}
for new, fn in SKIN_FN.items():
    for i in range(4):
        sprites[f'{new}_idle_f{i}'] = map_colors(sprites[f'knight_m_idle_f{i}'], fn)
        sprites[f'{new}_run_f{i}'] = map_colors(sprites[f'knight_m_run_f{i}'], fn)
    sprites[f'{new}_hit_f0'] = map_colors(sprites['knight_m_hit_f0'], fn)

# 칭호별 갑옷: 색만 바꾸지 않고 투구 눈구멍, 테두리, 어깨, 허리띠 모양을 바꾼다.
# 원본 기사 그림에서 눈구멍 줄을 찾아 그 자리를 기준으로 그리므로 걷기, 맞기 그림에도 그대로 붙는다.
K_INK, K_LIGHT, K_DARK = (34, 34, 34), (114, 214, 206), (65, 112, 137)
A_GOLD, A_GOLDD, A_STEEL, A_STEELD = (248, 200, 72), (186, 124, 38), (200, 208, 222), (118, 128, 150)
A_BROWN, A_BROWND, A_RED, A_ORANGE, A_YEL = (150, 96, 58), (98, 60, 40), (232, 62, 48), (255, 150, 44), (255, 238, 130)
A_CYAN, A_BLUE, A_WHITE, A_NIGHT = (150, 240, 255), (64, 128, 250), (255, 252, 240), (26, 30, 52)


def rank_armor(base, skin, r, alt=False):
    """base = knight_m 원본(자리 찾기용), skin = 색을 바꾼 그림, r = 칭호 단계 1~7"""
    im = skin.copy()
    bp, px = base.load(), im.load()
    # 황금 갑옷은 금 장식이 묻히므로 백금 장식으로 바꾼다
    A_GOLD, A_GOLDD = ((236, 244, 255), (130, 146, 178)) if alt else (globals()['A_GOLD'], globals()['A_GOLDD'])
    W, H = base.size

    def cls(x, y):
        if not (0 <= x < W and 0 <= y < H) or bp[x, y][3] == 0:
            return None
        return bp[x, y][:3]
    V = X0 = None
    for y in range(H):
        for x in range(W - 8):
            if [cls(x + i, y) for i in range(7)] == [K_DARK, K_LIGHT, K_DARK, K_LIGHT, K_DARK, K_LIGHT, K_DARK]:
                V, X0 = y, x - 3
                break
        if V is not None:
            break
    assert V is not None, 'visor not found'
    Bt = next(y for y in range(V + 5, H) if cls(X0 + 2, y) == K_DARK and cls(X0 + 3, y) == K_DARK)
    light = next(px[x, y][:3] for y in range(H) for x in range(W) if cls(x, y) == K_LIGHT)
    dark = next(px[x, y][:3] for y in range(H) for x in range(W) if cls(x, y) == K_DARK)

    def put(hx, hy, c, any_=False):
        x, y = X0 + hx, V + hy
        if 0 <= x < W and 0 <= y < H and (any_ or bp[x, y][3]):
            px[x, y] = c + (255,)

    def body(hx, by, c, any_=False):
        x, y = X0 + hx, Bt + by
        if 0 <= x < W and 0 <= y < H and (any_ or bp[x, y][3]):
            px[x, y] = c + (255,)

    def rim(c, c2=None):                       # 투구 윗단 띠
        for hx in range(1, 9):
            if cls(X0 + hx, V - 3) in (K_LIGHT, (253, 247, 237)):
                put(hx, -3, c2 if (c2 and hx >= 7) else c)

    def ring(c):                               # 눈구멍 테두리
        for hx in range(3, 9):
            for hy in (-2, 4):
                if cls(X0 + hx, V + hy) == K_DARK:
                    put(hx, hy, c)
        for hy in range(-1, 4):
            put(3, hy, c)

    def inner(c):                              # 눈구멍 안쪽 전체
        for hy in range(-1, 4):
            for hx in range(4, 10):
                put(hx, hy, c)

    def belt(c, buckle=None):
        for hx in range(1, 9):
            body(hx, 0, c)
        if buckle:
            body(4, 0, buckle); body(5, 0, buckle)

    def pads(c, c2, spike=False):              # 어깨 보호대 (몸 밖으로 튀어나온다)
        for hx in (0, 9):
            put(hx, 5, c2, True); body(hx, 0, c, True)
        put(-1, 5, K_INK, True); body(-1, 0, K_INK, True); put(10, 5, K_INK, True); body(10, 0, K_INK, True)
        if spike:
            put(-1, 4, c, True); put(-2, 3, c2, True); put(10, 4, c, True)

    def boots(c):
        for y in range(Bt + 3, H):
            for x in range(W):
                if cls(x, y) == K_DARK:
                    px[x, y] = c + (255,)

    if r == 1:      # 가죽 갑옷: 투구 뒤를 감싼 가죽 두건, 가죽 조끼와 장화
        rim(A_BROWN, A_BROWND)
        for hy in range(-2, 6):
            put(1, hy, A_BROWND); put(2, hy, A_BROWN)
        for hy in (-1, 1, 3):
            put(2, hy, A_YEL)                  # 바느질 자국
        for hx in range(3, 9):
            put(hx, 5, A_BROWN)
        belt(A_BROWND, A_GOLD)
        for hx in range(1, 9):
            body(hx, 1, A_BROWN); body(hx, 2, A_BROWN)
        body(1, 1, A_BROWND); body(1, 2, A_BROWND); body(6, 1, A_YEL)
        pads(A_BROWND, A_BROWN)
        boots(A_BROWND)
    elif r == 2:    # 강철 갑옷: 강철 얼굴 가리개에 코가리개와 두 눈구멍, 강철 가슴판과 큰 어깨
        rim(A_STEEL, A_WHITE)
        ring(A_STEELD)
        inner(A_STEEL)
        for hx in (5, 6, 8, 9):
            put(hx, 0, K_INK)
        for hx in (5, 9):
            put(hx, 1, K_INK)
        for hy in range(-1, 4):
            put(7, hy, A_WHITE)
        for hx in (4, 5, 6, 8, 9):
            put(hx, 3, A_STEELD)
        for hx in range(1, 9):
            put(hx, 5, A_STEELD)
        belt(A_STEELD, A_WHITE)
        for hx in range(1, 9):
            body(hx, 1, A_STEEL); body(hx, 2, A_STEELD)
        body(2, 1, A_WHITE); body(3, 1, A_WHITE)
        pads(A_STEEL, A_WHITE, True)
        boots(A_STEELD)
    elif r == 3:    # 기사 대투구: 가로로 긴 눈구멍과 금 십자
        inner(light)
        for hx in range(4, 10):
            put(hx, 0, K_INK)
        for hx in (5, 9):
            put(hx, 2, K_INK)
        for hy in range(-3, 5):
            put(7, hy, A_GOLD)
        for hx in range(4, 10):
            put(hx, -1, A_GOLD)
        put(7, 0, A_GOLDD)
        rim(A_STEEL, A_WHITE); put(7, -3, A_GOLD)
        belt(A_STEELD, A_GOLD)
        pads(A_STEEL, A_WHITE)
    elif r == 4:    # 왕실 갑옷: 금테 두른 눈구멍, 이마 보석, 금 어깨
        ring(A_GOLD)
        for hx in range(1, 9):
            put(hx, -3, A_GOLD)
        put(4, -3, A_RED); put(8, -3, A_GOLDD)
        for hx in range(1, 9):
            put(hx, 5, A_GOLDD)
        belt(A_GOLD, A_RED)
        body(4, 1, A_GOLD); body(5, 1, A_GOLD); body(4, 2, A_GOLDD)
        pads(A_GOLD, A_YEL)
        boots(A_GOLDD)
    elif r == 5:    # 불꽃 갑옷: 아래에서 타오르는 무늬, 이글거리는 눈구멍
        ring(A_GOLDD)
        inner(K_INK)
        for hy in range(0, 3):
            for hx, c in ((5, A_YEL), (7, A_ORANGE), (9, A_YEL)):
                put(hx, hy, c)
        put(5, -1, A_ORANGE); put(9, 3, A_ORANGE)
        for hx in range(1, 9):
            put(hx, 5, A_RED)
        for hx in (1, 2):
            put(hx, 4, A_RED if hx == 1 else A_ORANGE); put(hx, 3, A_ORANGE if hx == 1 else light)
        put(1, 2, A_YEL)
        rim(A_RED, A_ORANGE); put(3, -3, A_YEL); put(6, -3, A_YEL)
        belt(A_GOLDD, A_YEL)
        for hx in range(1, 9):
            body(hx, 2, A_RED if hx % 2 else A_ORANGE)
        pads(A_RED, A_ORANGE, True)
        boots(A_RED)
    elif r == 6:    # 용 갑옷: 비늘 무늬, 치켜뜬 붉은 눈, 송곳니
        for y in range(H):
            for x in range(W):
                if cls(x, y) == K_LIGHT and (x + y) % 2 == 0:
                    px[x, y] = dark + (255,)
        inner(K_INK)
        for hx in range(5, 10):
            put(hx, 1, A_RED)
        put(5, 0, A_RED); put(4, -1, A_RED); put(9, 1, A_YEL); put(8, 1, A_ORANGE)
        ring(K_INK)
        for hx in (4, 6, 8):
            put(hx, 4, A_WHITE)
        rim(K_INK); put(2, -3, A_RED); put(5, -3, A_RED)
        belt(K_INK, A_RED)
        pads(K_INK, dark, True)
        boots(K_INK)
    elif r == 7:    # 여신의 갑옷: 흰 금빛 띠, 푸른 빛 눈구멍, 이마의 푸른 보석, 투구 옆 날개 장식
        ring(A_GOLD)
        inner(A_NIGHT)
        for hy in range(0, 3):
            for hx in (5, 7, 9):
                put(hx, hy, A_CYAN)
        put(5, 0, A_WHITE); put(7, 0, A_WHITE)
        for hx in range(1, 9):
            put(hx, -3, A_WHITE)
        put(5, -3, A_BLUE); put(4, -3, A_GOLD); put(6, -3, A_GOLD)
        for hx in range(1, 9):
            put(hx, 5, A_GOLD)
        put(1, 1, A_WHITE); put(1, 2, A_WHITE); put(2, 0, A_WHITE)
        put(-1, -2, A_GOLD, True); put(-1, -3, A_WHITE, True); put(-2, -4, A_WHITE, True); put(-1, -1, A_GOLDD, True); put(-2, -3, A_GOLD, True)
        belt(A_WHITE, A_BLUE)
        body(1, 1, A_GOLD); body(8, 1, A_GOLD); body(4, 1, A_WHITE); body(5, 1, A_WHITE); body(4, 2, A_GOLD); body(5, 2, A_GOLD)
        pads(A_GOLD, A_WHITE)
        boots(A_GOLD)
    return im


K_FRAMES = [f'idle_f{i}' for i in range(4)] + [f'run_f{i}' for i in range(4)] + ['hit_f0']
for skin in ['knight_m'] + list(SKIN_FN):
    for r in range(1, 8):
        for fr in K_FRAMES:
            sprites[f'{skin}_r{r}_{fr}'] = rank_armor(sprites[f'knight_m_{fr}'], sprites[f'{skin}_{fr}'], r, skin == 'knight_gold')

def cloth_shift(deg, sat=1.0, keep=(8, 52)):
    """옷 색만 바꾼다: 살, 머리카락 색조(keep 범위)는 그대로 둔다."""
    base = hue_shift(deg, sat)

    def fn(r, g, b):
        h = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)[0] * 360
        if keep[0] <= h <= keep[1]:
            return r, g, b
        return base(r, g, b)
    return fn


# 동료 외형: 동료마다 다른 색 한 벌 (Lv.10에 열림)
ALLY_SKIN_FN = {
    'elf_f': cloth_shift(150, 1.1),
    'lizard_m': hue_shift(-100, 1.15),
    'wizzard_m': cloth_shift(120, 1.1),
    'elf_m': cloth_shift(-170, 1.1),
    'wizzard_f': cloth_shift(70, 1.1),
    'lizard_f': hue_shift(170, 1.1),
    'knight_f': set_hue(44, 1.4, 0.4, 1.1),
}
for base, fn in ALLY_SKIN_FN.items():
    for i in range(4):
        sprites[f'{base}_alt_idle_f{i}'] = map_colors(sprites[f'{base}_idle_f{i}'], fn)
        sprites[f'{base}_alt_run_f{i}'] = map_colors(sprites[f'{base}_run_f{i}'], fn)

# 동료 각성 모습: 별 1, 3, 5개에서 동료마다 다른 장비가 하나씩 더해진다 (그림에 구워 넣는다).
# (단계, 앞/뒤, x, y, 그림). 좌표는 서 있는 첫 그림 기준이고, 머리 높이를 따라 함께 움직인다.
AP = {'k': (34, 34, 34), 'w': (255, 255, 255), 'y': (255, 214, 80), 'o': (240, 150, 50), 'n': (150, 96, 58), 'N': (96, 60, 42),
      'g': (86, 180, 76), 'G': (48, 112, 62), 'p': (244, 124, 164), 'r': (218, 64, 58), 'R': (150, 36, 50), 'b': (84, 140, 236),
      'c': (150, 226, 248), 'C': (216, 246, 255), 'v': (160, 96, 216), 'V': (96, 54, 146), 's': (178, 186, 200), 'S': (92, 98, 118),
      'd': (38, 40, 56), 'l': (156, 234, 92), 'e': (238, 228, 202)}


def _ring(r):
    rows = [['.'] * (2 * r + 1) for _ in range(2 * r + 1)]
    for i in range(48):
        a = i / 48 * 6.28318
        x, y = round(r + math.cos(a) * r), round(r + math.sin(a) * r)
        rows[y][x] = 'vcv.'[i % 4] if i % 12 else 'w'
    return '\n'.join(''.join(r_) for r_ in rows)


ALLY_ART = {
    'elf_f': [
        (3, 0, -3, 7, ".cc....\ncCCc...\ncCwCc..\ncCCCCc.\n.cCCCc.\n..cCCc.\n...ccc.\n..cCc..\n.cCCc..\n.cCc...\n..c...."),          # 요정 날개
        (1, 0, -3, 12, "w.w.w.\ny.y.y.\nkykyk.\nnnnnn.\nnNnnn.\nnnNnn.\n.nnNn.\n.nnnNn\n..nnnn"),                       # 화살통
        (2, 1, 3, 11, ".p..w..p..\npypgwygpyp"),                                                 # 꽃 화관
    ],
    'lizard_m': [
        (3, 0, -3, 7, "..ss....\n.ssSs...\nsssSsn..\nssSSsn..\n.ssSsn..\n..ss.n..\n.....n..\n.....n..\n.....n..\n.....n.."),  # 등에 멘 큰 도끼
        (1, 1, 1, 19, ".s..\nsSs.\nSSSs\nkSSk"),                                                # 가시 어깨받이
        (1, 1, 3, 20, "rrrrrrrrrr\n.w.w.w.w.."),                                                               # 뼈 목걸이
        (2, 1, 3, 7, "e..........e\nee........ee\n.ee......ee.\n..eeeeeeee..\n.eeeeeeeeee.\n.eSeeeeeeSe."),   # 뿔 달린 해골 투구
    ],
    'wizzard_m': [
        (3, 0, -1, 7, _ring(9)),                                                                # 마법진
        (1, 0, -3, 18, "krrrk\nryrrw\nrrrrw\nkrrrk"),                                           # 마법책
        (2, 1, 2, 5, "..y..\n.yyy.\nyywyy\n.yyy.\n..y.."),                                      # 모자 끝 별
        (2, 1, 3, 15, "yyyyyyyyyyy"),                                                           # 금 모자띠
    ],
    'elf_m': [
        (3, 0, -3, 5, "..dd..\n.dddy.\ndddd..\nddSd..\n.d.d.."),                                # 그림자 까마귀
        (1, 0, -3, 20, "..rrrr\n.rRRrr\nrR....\nr....."),                                       # 휘날리는 목도리
        (1, 1, 4, 21, "rrrrrrrr"),
        (2, 1, 1, 8, "...ddddddddd..\n..dSSSSSSSSSd.\n.dSSSSSSSSSSSd\n.dSSSSSSSSSSSd\n.dSSSSSSSSSSd.\n.dSd..........\n.dSd..........\n.dSd..........\n.dSd..........\n.dSd..........\n.dSSd........."),  # 두건
    ],
    'wizzard_f': [
        (3, 0, -3, 18, "...ccc\n..cCCc\n.cCCcc\n.cCcCc\ncCCcCc\ncCcCCc\ncCCcCc\nbcbcbc\n.b.b.b"),  # 얼음 망토
        (3, 1, 3, 4, ".C.\nCwC\nCcC\n.c."),                                                     # 모자 끝 얼음 수정
        (1, 1, 7, 10, "C.C.C\n.CCC.\nCCwCC\n.CCC.\nC.C.C"),                                     # 눈꽃 장식
        (2, 1, -3, 10, ".C.\nCcC\nCcC\ncbc\n.b."),                                              # 떠다니는 얼음 조각
        (2, 1, 16, 8, "C.\ncC\ncb\n.b"),
    ],
    'lizard_f': [
        (1, 1, 1, 19, "..n..\n.sws.\n.vlv.\nvlvvv\nvvvlv\n.vvv."),                                                    # 독약 병
        (2, 1, 2, 6, "....vvvvv....\n..vvwvvvvvv..\n.vvvvvvwwvvv.\nvwwvvvvwwvvvv\nvvvvvvvvvvvwv\n.keeeeeeeeek."),  # 버섯 모자
        (3, 1, -3, 12, ".ll.\nl.wl\nl..l\n.ll."),                                               # 독 방울
        (3, 1, 16, 5, ".l.\nl.l\n.l."),
        (3, 1, -2, 5, "lw\nll"),
    ],
    'knight_f': [
        (2, 0, -3, 15, "....ww\n...www\n..wwww\n..wwsw\n.wwwsw\n.wwsww\nwwwsww\nwwswww\nwwswww\nyyyyyy\n.y.y.y"),  # 흰 망토
        (1, 1, 4, 14, "yyyyyyyy"),                                                              # 금 투구띠와 십자
        (1, 1, 4, 16, ".y.\nyyy\n.y.\n.y."),
        (3, 1, 5, 3, ".yyyyy.\ny.....y\n.yyyyy."),                                              # 후광
    ],
}
ALLY_PAD = 3


def ally_look(im, base0, art, tier):
    """im = 이번 그림, base0 = 서 있는 첫 그림 (머리 높이 차이를 재는 기준)"""
    dy = im.getbbox()[1] - base0.getbbox()[1]
    out = Image.new('RGBA', (im.width + ALLY_PAD * 2, im.height), (0, 0, 0, 0))

    def draw(front):
        for t, f, ox_, oy_, a in art:
            if t > tier or f != front:
                continue
            for y, row in enumerate(a.split('\n')):
                for x, ch in enumerate(row):
                    X, Y = ox_ + x + ALLY_PAD, oy_ + y + dy
                    if ch != '.' and 0 <= X < out.width and 0 <= Y < out.height:
                        out.putpixel((X, Y), AP[ch] + (255,))
    draw(0)
    out.alpha_composite(im, (ALLY_PAD, 0))
    draw(1)
    return out


for ally, art in ALLY_ART.items():
    for sk in (ally, ally + '_alt'):
        for tier in (1, 2, 3):
            for kind in ('idle', 'run'):
                for i in range(4):
                    sprites[f'{sk}_s{tier}_{kind}_f{i}'] = ally_look(sprites[f'{sk}_{kind}_f{i}'], sprites[f'{sk}_idle_f0'], art, tier)

for new, (base, fn) in VARIANTS.items():
    for i in range(4):
        sprites[f'{new}_idle_f{i}'] = map_colors(sprites[f'{base}_idle_f{i}'], fn)
        sprites[f'{new}_run_f{i}'] = map_colors(sprites[f'{base}_run_f{i}'], fn)

# ---------------------------------------------------------------- weapons (24 = 6 grades x 4)
WEAPONS = [
    'knife', 'rusty_sword', 'regular_sword', 'machete',
    'cleaver', 'axe', 'mace', 'baton_with_spikes',
    'hammer', 'spear', 'duel_sword', 'katana',
    'saw_sword', 'big_hammer', 'knight_sword', 'green_magic_staff',
    'red_magic_staff', 'red_gem_sword', 'anime_sword', 'golden_sword',
    'lavish_sword',
]
for i, w in enumerate(WEAPONS):
    sprites[f'weapon_{i}'] = ox('weapon_' + w)
sprites['weapon_21'] = map_colors(ox('weapon_golden_sword'), set_hue(205, 1.3, 0.5, 1.1))   # 천공
sprites['weapon_22'] = map_colors(ox('weapon_anime_sword'), set_hue(280, 1.5, 0.5, 1.05))    # 심연
sprites['weapon_23'] = map_colors(ox('weapon_lavish_sword'), set_hue(355, 1.6, 0.6, 1.1))    # 종말

# ---------------------------------------------------------------- props
for i in range(4):
    sprites[f'coin_f{i}'] = ox(f'coin_anim_f{i}')
for i in range(3):
    sprites[f'chest_f{i}'] = ox(f'chest_full_open_anim_f{i}')
    sprites[f'mimic_f{i}'] = ox(f'chest_mimic_open_anim_f{i}')
for n in ['flask_big_red', 'flask_big_blue', 'flask_big_green', 'flask_big_yellow', 'skull', 'crate',
          'ui_heart_full', 'ui_heart_half', 'ui_heart_empty']:
    sprites[n] = ox(n)

for _k in list(sprites):
    sprites[_k] = outline(sprites[_k])

# ---------------------------------------------------------------- themed dungeon tiles
TILES = ['floor_1', 'floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8',
         'wall_mid', 'wall_top_mid', 'wall_hole_1', 'wall_hole_2', 'wall_goo', 'wall_goo_base',
         'wall_banner_red', 'wall_banner_blue', 'wall_banner_green', 'wall_banner_yellow',
         'wall_fountain_top',
         'wall_column_top', 'wall_column_mid', 'wall_coulmn_base',
         'column_top', 'column_mid', 'coulmn_base',
         'hole', 'edge', 'floor_ladder', 'doors_all']
ANIM_TILES = ['wall_fountain_mid_red', 'wall_fountain_basin_red', 'wall_fountain_mid_blue', 'wall_fountain_basin_blue']
KEEP_COLOR = ('banner', 'fountain_mid', 'fountain_basin', 'goo')   # tinted less

THEMES = [
    None,                                     # 0 지하 감옥 (원본)
    ((70, 120, 85), 0.42, 0.95),              # 1 이끼 수로
    ((165, 100, 60), 0.38, 1.0),              # 2 오크 요새
    ((100, 85, 140), 0.45, 0.9),              # 3 망자의 묘지
    ((105, 160, 215), 0.52, 1.08),            # 4 얼어붙은 회랑
    ((175, 62, 45), 0.46, 0.88),              # 5 불타는 심연
    ((80, 55, 135), 0.58, 0.82),              # 6 공허의 회랑
    ((195, 155, 70), 0.45, 1.05),             # 7 황금 신전
]
DUNGEON_THEMES = (2, 6, 7)     # 던전 콘텐츠(광산, 탑, 황금 던전)에서만 사용
for ti, th in enumerate(THEMES):
    if ti not in DUNGEON_THEMES:
        continue

    def themed(im, name):
        if th is None:
            return im
        tint, amt, val = th
        if any(k in name for k in KEEP_COLOR):
            amt = amt * 0.35
        return map_colors(im, colorize(tint, amt, val))
    for t in TILES:
        sprites[f't{ti}_{t}'] = themed(ox(t), t)
    for t in ANIM_TILES:
        for i in range(3):
            sprites[f't{ti}_{t}_f{i}'] = themed(ox(f'{t}_anim_f{i}'), t)

# ---------------------------------------------------------------- 야외 타일 (Kenney Tiny Town / Tiny Ski, 16x16)
K2 = A.kenney2d


def sheet_tiles(path, size):
    im = load(path)
    cols = im.width // size
    return lambda i: im.crop(((i % cols) * size, (i // cols) * size, (i % cols) * size + size, (i // cols) * size + size))


def keep_dark(fn, vmin=0.32):
    """외곽선 같은 어두운 색은 건드리지 않고 나머지만 재색칠."""
    def g(r, gg, b):
        if max(r, gg, b) / 255.0 < vmin:
            return r, gg, b
        return fn(r, gg, b)
    return g


def only_hue(lo, hi, fn):
    """색상(hue)이 lo~hi 도 사이인 색만 재색칠."""
    def g(r, gg, b):
        h, s_, v = colorsys.rgb_to_hsv(r / 255, gg / 255, b / 255)
        if s_ > 0.15 and lo <= h * 360 <= hi and v > 0.3:
            return fn(r, gg, b)
        return r, gg, b
    return g


tt = sheet_tiles(os.path.join(K2, 'Tiny Town', 'Tilemap', 'tilemap_packed.png'), 16)
sk = sheet_tiles(os.path.join(K2, 'Tiny Ski', 'Tilemap', 'tilemap_packed.png'), 16)
GROUND = [0, 1, 2, 12, 13, 14, 24, 25, 26, 36, 37, 38, 39, 40, 41, 42, 43]
FOLIAGE = [4, 5, 6, 7, 8, 16, 17, 18, 19, 20, 28, 30, 31, 32]
for i in range(108):
    sprites[f'tt_{i}'] = tt(i)
pink = only_hue(70, 170, hue_shift(215, 0.8, 1.12))                  # 초록 잎 → 벚꽃
sand = only_hue(70, 170, set_hue(44, 0.62, 0.3, 1.16))               # 풀 → 모래
snow_g = only_hue(70, 170, lambda r, g, b: (236, 244, 252) if g > 170 else (206, 224, 240))
snow_d = only_hue(10, 45, lambda r, g, b: tuple(min(255, v) for v in colorize((150, 190, 235), 0.9, 1.05)(r, g, b)))
for i in FOLIAGE:
    sprites[f'tp_{i}'] = map_colors(tt(i), pink)
for i in GROUND:
    sprites[f'ts_{i}'] = map_colors(tt(i), sand)
    sprites[f'tw_{i}'] = map_colors(map_colors(tt(i), snow_g), snow_d)
for i in (0, 5, 6, 7, 12, 17, 18, 19, 30, 31, 69, 81):
    sprites[f'sk_{i}'] = sk(i)

# 먼 배경 실루엣 (Kenney Pixel Platformer backgrounds, 24x24) — 하늘색은 투명하게 빼서 직접 그린 하늘과 겹친다
bgt = sheet_tiles(os.path.join(K2, 'Pixel Platformer', 'Tilemap', 'tilemap-backgrounds_packed.png'), 24)
for key, idxs in (('a', (8, 9, 10, 11)), ('b', (12, 13)), ('c', (14, 15))):
    for n, i in enumerate(idxs):
        im = bgt(i)
        sky = im.getpixel((0, 0))
        px = im.load()
        for yy in range(24):
            for xx in range(24):
                if px[xx, yy] == sky:
                    px[xx, yy] = (0, 0, 0, 0)
        sprites[f'far_{key}_{n}'] = im

# 이모티콘 말풍선 (Kenney Emote Pack, pixel style 3)
for e in ('alert', 'exclamation', 'exclamations', 'heart', 'hearts', 'star', 'stars', 'anger', 'drop', 'drops',
          'music', 'sleep', 'laugh', 'faceHappy', 'faceAngry', 'faceSad', 'idea', 'question', 'swirl', 'cash'):
    sprites[f'em_{e}'] = outline(load(os.path.join(K2, 'Emote Pack', 'PNG', 'Pixel', 'Style 3', f'emote_{e}.png')))

# ---------------------------------------------------------------- DCSS icons (32x32)
ARMOR = [
    'animal_skin1', 'leather_armour1', 'robe1', 'ring_mail1',
    'robe2', 'ring_mail2', 'scale_mail1', 'ring_mail3',
    'scale_mail2', 'scale_mail3', 'plate1', 'swamp_dragon_armour',
    'mottled_dragon_armour', 'ice_dragon_armour', 'blue_dragon_scale_mail', 'silver_dragon_scale_mail',
    'shadow_dragon_scale_mail', 'quicksilver_dragon_scale_mail', 'pearl_dragon_armour', 'gold_dragon_armour',
    'artefact/urand_salamander', 'artefact/urand_maxwell', 'artefact/urand_lear', 'artefact/urand_faerie',
]
ACC = [
    'bone_gray', 'cylinder_gray', 'stone1_cyan', 'stone1_green',
    'stone1_pink', 'crystal_white', 'crystal_green', 'crystal_red',
    'stone2_blue', 'stone2_green', 'stone2_red', 'cameo_blue',
    'cameo_orange', 'celtic_blue', 'celtic_red', 'celtic_yellow',
    'stone3_blue', 'stone3_green', 'stone3_magenta', 'eye_cyan',
    'penta_orange', 'artefact/urand_air', 'artefact/urand_vitality', 'artefact/urand_cekugob',
]
for i, a in enumerate(ARMOR):
    sprites[f'ic_armor_{i}'] = dc('item/armour/' + a)
for i, a in enumerate(ACC):
    sprites[f'ic_acc_{i}'] = dc('item/amulet/' + a)

SKILL_ICONS = {
    'strike': 'enchantment/sure_blade',
    'fireball': 'fire/fireball',
    'icicle': 'ice/throw_icicle',
    'poison': 'poison/poisonous_cloud',
    'heal': 'necromancy/regeneration',
    'chain': 'air/chain_lightning',
    'berserk': 'enchantment/berserker_rage',
    'tornado': 'air/tornado',
    'haste': 'enchantment/haste',
    'meteor': 'fire/fire_storm',
    'spear': 'earth/lehudibs_crystal_spear',
    'ray': 'conjuration/searing_ray',
    'dash': 'air/swiftness',
    'blink': 'translocation/controlled_blink',
}
for k, v in SKILL_ICONS.items():
    sprites[f'ic_sk_{k}'] = dc('gui/spells/' + v)

MISC_ICONS = {
    'gold': 'item/gold/05',
    'gold_big': 'item/gold/23',
    'gem': 'item/misc/runes/rune_cocytus',
    'ticket_gold': 'item/misc/misc_deck_legendary',
    'ticket_stone': 'item/misc/misc_deck',
    'dg_gold': 'dngn/gateways/trove_portal',
    'dg_stone': 'dngn/gateways/enter_vaults_open',
    'dg_tower': 'dngn/gateways/zig_portal',
    'nav_grow': 'gui/skills/fighting',
    'nav_gear': 'gui/skills/long_blades',
    'nav_skill': 'gui/skills/evocations',
    'nav_ally': 'gui/skills/charms',
    'nav_dungeon': 'gui/skills/traps',
    'nav_summon': 'gui/skills/summonings',
    'armour': 'gui/skills/armour',
    'shield': 'gui/skills/shields',
    # 능력치, 특성, 버프용 컬러 글리프 (여백을 잘라내고 크게 표시)
    'st_atk': 'item/ring/i-slaying',
    'st_regen': 'item/ring/i-regeneration',
    'st_crit': 'item/weapon/brands/i-explosion',
    'st_critd': 'item/weapon/brands/i-frenzy',
    'st_str': 'item/potion/i-might',
    'st_vit': 'item/armour/brands/i-protection',
    'st_agi': 'item/armour/brands/i-running',
    'st_luk': 'item/potion/i-experience',
    'st_fire': 'item/weapon/brands/i-flaming',
    'nav_hero': 'gui/startup/arena',
    'nav_shield': 'gui/startup/zot_defence',
    'buff_atk': 'gui/spells/enchantment/song_of_slaying',
    'buff_gold': 'gui/invocations/gozag_potion_petition',
    'book': 'item/book/artefact/' + sorted(os.listdir(os.path.join(A.dcss, 'item/book/artefact')))[0][:-4],
    'scroll': 'item/scroll/' + sorted(f for f in os.listdir(os.path.join(A.dcss, 'item/scroll')) if f.endswith('.png') and not f.startswith('i-'))[0][:-4],
    'orb': 'item/misc/misc_crystal',
    'journal': 'item/book/parchment',
    # 유물
    'rl_lamp': 'item/misc/misc_lamp', 'rl_horn': 'item/misc/misc_horn', 'rl_fan': 'item/misc/misc_fan', 'rl_phial': 'item/misc/misc_phial',
    'rl_lantern': 'item/misc/misc_lantern', 'rl_mirror': 'item/misc/misc_phantom_mirror', 'rl_disc': 'item/misc/misc_disc', 'rl_box': 'item/misc/misc_box',
    'potion': 'item/potion/' + sorted(f for f in os.listdir(os.path.join(A.dcss, 'item/potion')) if f.endswith('.png') and not f.startswith('i-'))[3][:-4],
}
for k, v in MISC_ICONS.items():
    sprites[f'ic_{k}'] = dc(v)

# 직접 그린 16×16 아이콘 (2배로 키워 32×32): 스킬 두루마리, 본부 시설
PIX_PAL = {'o': (27, 22, 34), 'P': (226, 200, 150), 'p': (176, 142, 96), 'C': (246, 234, 204), 'c': (214, 196, 160), 'v': (132, 84, 196),
           'W': (240, 240, 244), 'w': (190, 194, 206), 'R': (214, 64, 70), 'Y': (255, 212, 84), 'b': (150, 158, 176), 'T': (52, 150, 160),
           'S': (150, 160, 178), 's': (98, 106, 126), 'V': (126, 86, 190), 'E': (204, 150, 80), 'e': (150, 100, 50), 'B': (110, 78, 50)}
PIX_ICONS = {
    'sscroll': """
................
................
..oooooooooooo..
.oPPPPPPPPPPPPo.
.oPpppppppppPPo.
..oCCCCCCCCCCo..
..oCCvCCvvCCCo..
..oCvCvCCCvCCo..
..oCCvCCvvCCCo..
..oCCCCCCCCCCo..
..oCcccccccCCo..
.oPPPPPPPPPPPPo.
.oPpppppppppPPo.
..oooooooooooo..
................
................""",
    'hq_train': """
................
.....oooooo.....
...ooWWWWWWoo...
..oWWRRRRRRWWo..
..oWRRWWWWRRWo..
.oWRRWWRRWWRRWo.
.oWRWWRRRRWWRWo.
.oWRWWRYYRWWRWo.
.oWRWWRYYRWWRWo.
.oWRWWRRRRWWRWo.
.oWRRWWRRWWRRWo.
..oWRRWWWWRRWo..
..oWWRRRRRRWWo..
...ooWWWWWWoo...
.....oooooo.....
................""",
    'hq_clinic': """
................
................
..oooooooooooo..
.oWWWWWWWWWWWWo.
.oWWWWWRRWWWWWo.
.oWWWWWRRWWWWWo.
.oWWWWWRRWWWWWo.
.oWWRRRRRRRRWWo.
.oWWRRRRRRRRWWo.
.oWWWWWRRWWWWWo.
.oWWWWWRRWWWWWo.
.oWWWWWRRWWWWWo.
.oWwwwwwwwwwwWo.
..oooooooooooo..
................
................""",
    'hq_library': """
................
................
................
.oooooo..oooooo.
oWWWWWWooWWWWWWo
oWbbbbWooWbbbbWo
oWWWWWWooWWWWWWo
oWbbbbWooWbbbbWo
oWWWWWWooWWWWWWo
oWbbbWWooWbbbWWo
oWWWWWWooWWWWWWo
oTTTTTTooTTTTTTo
.oooooooooooooo.
................
................
................""",
    'hq_forge': """
................
.....Y....Y.....
...Y...Y........
................
.ooooooooooooo..
oSSSSSSSSSSSSSo.
oSsssssssssssso.
.oooSSSSSSoooo..
....oSSSSo......
....oSSSSo......
...oSSSSSSo.....
..oSSSSSSSSo....
.oSSssssssSSo...
.oooooooooooo...
................
................""",
    'hq_war': """
................
..oo............
..oBooooooo.....
..oBVVVVVVVoo...
..oBVVVVVVVVVo..
..oBVVYYVVVVo...
..oBVVYYVVoo....
..oBVVVVVVVVo...
..oBVVVVVVVVVo..
..oBooooooooo...
..oBo...........
..oBo...........
..oBo...........
..oBo...........
.ooooo..........
................""",
    'hq_camp': """
................
................
.......oo.......
......oEEo......
.....oEEEEo.....
....oEEeeEEo....
...oEEEeeEEEo...
..oEEEeooeEEEo..
.oEEEEeooeEEEEo.
oEEEEeeooeeEEEEo
oooooooooooooooo
................
................
................
................
................""",
}
for k, art in PIX_ICONS.items():
    rows = art.strip('\n').split('\n')
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), (k, [len(r) for r in rows])
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != '.':
                im.putpixel((x, y), PIX_PAL[ch] + (255,))
    sprites[f'ic_{k}'] = im.resize((32, 32), Image.NEAREST)

# ---------------------------------------------------------------- 승급 장식 (직접 그린 도트, 원래 크기 그대로)
# 칭호마다 모양이 다른 장식: 목도리, 짧은 망토, 긴 망토, 왕의 망토, 불꽃 망토, 용 날개, 천사 날개, 왕관, 큰 왕관, 뿔, 후광
RANK_ART = {
    'scarf': ({'o': (27, 22, 34), 'R': (226, 72, 78), 'r': (160, 44, 58)}, """
......oo
..ooooRo
.oRRRRRo
oRRrrRo.
.orro...
..oo....
"""),
    'cape_s': ({'o': (27, 22, 34), 'G': (104, 208, 118), 'g': (62, 156, 86), 'd': (38, 104, 64)}, """
....oo.
..ooGGo
.oGGGgo
.oGGggo
oGGgggo
oGgggdo
ogggddo
.ooooo.
"""),
    'cape_l': ({'o': (27, 22, 34), 'B': (96, 168, 250), 'b': (58, 112, 204), 'd': (38, 74, 150), 'Y': (255, 212, 84), 'y': (214, 160, 50)}, """
......oo.
....ooBBo
...oBBBBo
..oBBBbBo
..oBBbbBo
.oBBBbbBo
.oBBbbbBo
oBBBbbbBo
oBBbbbbbo
oBbbbbddo
oYYYYYYYo
oyyyyyyo.
.oooooo..
"""),
    'cape_k': ({'o': (27, 22, 34), 'P': (178, 112, 240), 'p': (124, 70, 190), 'd': (84, 44, 140), 'W': (246, 244, 250), 'w': (200, 200, 216)}, """
.....ooo.
...ooWWWo
..oWWwWWo
..oPPPpPo
..oPPppPo
.oPPPppPo
.oPPpppPo
oPPPpppPo
oPPpppppo
oPpppppdo
oWoWoWoWo
oWWwWWwo.
.oooooo..
"""),
    'flame_0': ({'o': (27, 22, 34), 'Y': (255, 232, 120), 'O': (255, 158, 54), 'R': (228, 70, 48)}, """
.......oo.
.....ooYYo
....oYYYYo
...oYYOOYo
.o.oYOOOYo
oOooOOOOOo
oOOOOORROo
.oOORRRROo
oOORRRRRo.
.oORRoRRo.
oRRRo.oRo.
.oRo...o..
..o.......
"""),
    'flame_1': ({'o': (27, 22, 34), 'Y': (255, 232, 120), 'O': (255, 158, 54), 'R': (228, 70, 48)}, """
.......oo.
.....ooYYo
....oYYYYo
...oYYOOYo
...oYOOOYo
.ooOOOOOOo
oOOOOORROo
oOOORRRROo
.oORRRRRo.
oORRoRRRo.
.oRo.oRRo.
..o...oRo.
.......o..
"""),
    'dwing': ({'o': (27, 22, 34), 'k': (70, 40, 56), 'R': (196, 52, 64), 'r': (136, 34, 52)}, """
..o..........
.oko...oo....
.okkooookko..
okRkkRRRRkko.
okRRkRRRRRkko
.okRRkRRRRRko
.okRRRkRRRRko
..okRRkrRRRko
..okrRRkrRrko
...okrRkorko.
....oko.o.o..
.....o.......
"""),
    'awing': ({'o': (27, 22, 34), 'W': (252, 252, 255), 'L': (176, 208, 244), 'Y': (255, 226, 130)}, """
....ooo.....
..ooWWWoo...
.oWWWWWWWo..
oWWWWWWWWWo.
oWWLWWWLWWWo
oWLWWWLWWWYo
.oWWLWWWLWYo
.oLWWLWWWLWo
..oWLWWLWWo.
..oLWoWLWo..
...oWo.oWo..
....o...o...
"""),
    'crown': ({'o': (27, 22, 34), 'Y': (255, 212, 84), 'y': (214, 160, 50), 'R': (214, 64, 70)}, """
.o.o.o.
oYoYoYo
oYYYYYo
oyRyRyo
.ooooo.
"""),
    'crown_b': ({'o': (27, 22, 34), 'Y': (255, 220, 96), 'y': (214, 160, 50), 'R': (232, 70, 70), 'B': (90, 190, 255)}, """
.o..o..o.
oYo.Yo.Yo
oYYoYoYYo
oYYYYYYYo
oYRYBYRYo
oyyyyyyyo
.ooooooo.
"""),
    'horns': ({'o': (27, 22, 34), 'C': (244, 236, 214), 'c': (190, 176, 150)}, """
oo.........oo
oCo.......oCo
oCCo.....oCCo
.oCco...ocCo.
..occo.occo..
...oo...oo...
"""),
    'halo': ({'o': (27, 22, 34), 'Y': (255, 236, 150), 'y': (255, 204, 84)}, """
..oooooo..
.oYYYYYYo.
oYyo..oyYo
.oYYYYYYo.
..oooooo..
"""),
}
def rank_piece(pal, art):
    rows = art.strip('\n').split('\n')
    w = max(len(r) for r in rows)
    im = Image.new('RGBA', (w, len(rows)), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != '.':
                im.putpixel((x, y), pal[ch] + (255,))
    return im
for k, (pal, art) in RANK_ART.items():
    sprites[f'rk_{k}'] = rank_piece(pal, art)

FX = {
    'flame0': 'effect/flame0', 'flame1': 'effect/flame1', 'flame2': 'effect/flame2',
    'frost0': 'effect/frost0', 'frost1': 'effect/frost1',
    'icicle': 'effect/icicle2', 'parrow': 'effect/poison_arrow2', 'sarrow': 'effect/stone_arrow2',
    'spear': 'effect/crystal_spear2', 'iron': 'effect/iron_shot2',
    'dart0': 'effect/magic_dart0', 'dart1': 'effect/magic_dart1', 'dart2': 'effect/magic_dart2',
    'sting0': 'effect/sting0', 'sting1': 'effect/sting1',
    'ray0': 'effect/searing_ray0', 'ray1': 'effect/searing_ray2', 'ray2': 'effect/searing_ray4',
    'zap0': 'effect/zap0', 'zap1': 'effect/zap1', 'zap2': 'effect/zap2', 'zap3': 'effect/zap3',
    'pcloud0': 'effect/cloud_poison0', 'pcloud1': 'effect/cloud_poison1', 'pcloud2': 'effect/cloud_poison2',
    'fcloud0': 'effect/cloud_fire0', 'fcloud1': 'effect/cloud_fire1', 'fcloud2': 'effect/cloud_fire2',
    'ccloud0': 'effect/cloud_cold0', 'ccloud1': 'effect/cloud_cold1', 'ccloud2': 'effect/cloud_cold2',
    'smoke': 'effect/cloud_grey_smoke',
    'tornado0': 'effect/tornado1', 'tornado1': 'effect/tornado2',
    'burst_b': 'effect/bolt01', 'burst_y': 'effect/bolt02', 'burst_c': 'effect/bolt03', 'burst_o': 'effect/bolt04',
    'burst_m': 'effect/bolt05', 'burst_w': 'effect/bolt07',
}
for i in range(8):
    FX[f'tomahawk{i}'] = f'effect/tomahawk{i}'
for k, v in FX.items():
    try:
        sprites[f'fx_{k}'] = dc(v)
    except FileNotFoundError:
        print('missing fx', v, file=sys.stderr)


# ---------------------------------------------------------------- 작은 UI 아이콘
# 재화 표시처럼 글자 옆에 작게 놓이는 아이콘은 32px 그림을 줄여 쓰면 뭉개지므로,
# 1px 외곽선을 가진 작은 그림을 따로 둔다 (정수 배율로만 확대해 쓴다).
pp = sheet_tiles(os.path.join(K2, 'Pixel Platformer', 'Tilemap', 'tilemap_packed.png'), 18)


def thin_outline(im, dark):
    """Kenney Pixel Platformer의 2px 외곽선을 1px로 깎고, 외곽선 색을 다른 스프라이트와 맞춘다."""
    im = im.copy()
    px = im.load()
    w, h = im.size
    edge = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if nx < 0 or ny < 0 or nx >= w or ny >= h or px[nx, ny][3] == 0:
                    edge.append((x, y))
                    break
    for x, y in edge:
        px[x, y] = (0, 0, 0, 0)
    for y in range(h):
        for x in range(w):
            if px[x, y][3] and px[x, y][:3] == dark:
                px[x, y] = OUTLINE
    return im.crop(im.getbbox())


def pixel_art(rows, pal):
    im = Image.new('RGBA', (len(rows[0]), len(rows)), (0, 0, 0, 0))
    px = im.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != '.':
                px[x, y] = pal[ch] + (255,)
    return im


sprites['ic_gem_s'] = thin_outline(pp(67), (67, 74, 95))


# 펫 (Dungeon Crawl 동물 타일 32px → 캐릭터 크기에 맞춰 축소, 바닥 그림자는 지운다)
def no_shadow(im):
    im = im.copy()
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and (a < 200 or (y > im.height * 0.7 and max(r, g, b) < 70 and max(r, g, b) - min(r, g, b) < 18)):
                px[x, y] = (0, 0, 0, 0)
    return im


# 펫: 기사, 동료와 같은 화풍으로 직접 그린 도트 (오른쪽을 보는 그림. 마지막에 뒤집어 저장한다)
# rows = 서 있는 그림, walk = 걷는 그림에서 바뀌는 아래 두 줄 (나는 펫은 날개를 내린 그림 전체)
PET_PAL = {
    'quokka': {'A': (186, 140, 90), 'a': (128, 90, 60), 'c': (240, 218, 176), 'k': (40, 30, 34), 'n': (90, 56, 48)},
    'sheep': {'w': (248, 248, 252), 'W': (204, 212, 228), 'g': (92, 90, 108), 'e': (255, 255, 255), 'p': (240, 150, 170), 'k': (40, 30, 34)},
    'hog': {'p': (248, 176, 186), 'P': (216, 122, 144), 'k': (40, 30, 34), 'w': (255, 255, 255)},
    'frog': {'g': (104, 200, 88), 'G': (54, 134, 66), 'b': (216, 240, 156), 'w': (255, 255, 255), 'k': (40, 30, 34), 'r': (214, 70, 80)},
    'firebat': {'o': (255, 146, 54), 'R': (206, 54, 44), 'r': (140, 32, 44), 'w': (255, 255, 255), 'y': (255, 226, 110), 'k': (40, 30, 34)},
    'angelpig': {'c': (255, 230, 220), 'C': (236, 176, 180), 'w': (255, 255, 255), 'W': (200, 222, 246), 'y': (255, 214, 80), 'k': (40, 30, 34)},
}
PET_BASE = {
    'quokka': ("""
..........a..a..
.........aAaaAa.
.........AAAAAA.
........AAAAkAAn
..AAAAAAAAAAAAc.
.AAAAAAAAAAAccc.
aAAAAAAAAAAccc..
aAAAAAAAAAAcc...
.AAAAAAAAAAc....
.AAAAAAAAAAA....
..Aa.....Aa.....
..aa.....aa.....
""", ".Aa.......Aa....\n.aa.......aa...."),
    'sheep': ("""
....wwww.www....
..wwwwwwwwwww...
.wwWwwwwWwwwg.g.
.wwwwwwwwwwggggg
wwwwWwwwwwwgekgg
wwwwwwwwwWwggggp
.wwWwwwwwwwwggg.
.wwwwwwWwwwww...
..wwwwwwwwww....
..g.g....g.g....
..g.g....g.g....
""", ".g..g...g..g....\n.g..g...g..g...."),
    'hog': ("""
..........P.P...
....ppppppPpPp..
P.pppppppppppp..
.PppppppppwkppPP
.PpppppppppppPkP
..ppppppppppppPP
..pppppppppppp..
..pppppppppppp..
...pppppppppp...
...Pp.....Pp....
...PP.....PP....
""", "..Pp.......Pp...\n..PP.......PP..."),
    'frog': ("""
.........ww..ww.
........wkwggwkw
......gggggggggg
....gggggggggggg
...ggggggggrrrrr
..ggggggggbbbb..
.gggGggggbbbbb..
.ggGGggggbbbb...
gGGGgggggbbb....
GGGG..ggg.gGG...
.GGGG.....GGG...
""", "GGGG..ggg..gGG..\nGGGG.......GGG.."),
    'firebat': ("""
.R............R.
RRR...o.o....RRR
RRRR..ooo...RRRR
RrRRRooooooRRRrR
R.rRRowkowkRRr.R
...rRooooooRr...
....rooyyoor....
.....ooyyoo.....
......o..o......
""", """
................
......o.o.......
......ooo.......
..RRRooooooRRR..
.RRRRowkowkRRRR.
RRrRRooooooRRrRR
Rr.rRooyyooRr.rR
R...rooyyoor...R
......o..o......
"""),
    'angelpig': ("""
..........yyyy..
................
....ccccccCcCc..
..cccwWccccccc..
C.ccwwWcccwkccCC
.CccwWcccccccCkC
..ccccccccccccCC
..cccccccccccc..
...cccccccccc...
...Cc.....Cc....
...CC.....CC....
""", "..Cc.......Cc...\n..CC.......CC..."),
}
# 펫 장식: 레벨이 오르면 펫마다 다른 장식이 하나씩 더해진다 (단계, 앞/뒤, x, y, 그림)
PET_ART = {
    'quokka': [
        (1, 1, 8, 4, "rrr\n.rr\n.r."),                                                           # 붉은 목수건
        (2, 1, 8, -2, "..yyyy..\n.yrrrry.\nyyyyyyyy"),                                           # 밀짚모자
        (3, 1, 1, 0, "..nn..\n.nyyn.\nnyyoyn\nnyoyyn\n.nnnn."),                                  # 금화 자루
    ],
    'sheep': [
        (1, 1, 10, 7, "bbb\n.y.\nyyy"),                                                          # 방울 목걸이
        (2, 1, 2, -1, ".p..w..p.\npypgwygpy"),                                                   # 꽃 화환
        (3, 1, 11, -1, "y.y.y\nyryby\nyyyyy"),                                                   # 작은 왕관
    ],
    'hog': [
        (1, 1, 8, 4, ".bb\nbbb\nbb.\n.b."),                                                      # 푸른 목도리
        (2, 1, 7, -4, "ww......\nwwb.....\n..bbb...\n..bcbb..\n.bbbcbb.\n.wwwwwww"),              # 잠옷 모자
        (3, 1, 2, -3, "..r.r.\n.rrrr.\nrrwrrr\nrwrrwr\nrrrwrr\n.rrrr."),                          # 이불 보따리
    ],
    'frog': [
        (1, 1, 10, 6, "b.b\nbbb\nb.b"),                                                          # 나비넥타이
        (2, 1, 1, 2, ".p.p.\npwypp\n.ppp.\n.gGg."),                                              # 연꽃
        (3, 1, 8, -4, "..dddd..\ndddddddd\n.dSSSSdy\n.......y"),                                 # 학사모
    ],
    'firebat': [
        (1, 1, 5, -1, "w....w\nww..ww"),                                                         # 흰 뿔
        (2, 0, 0, -2, "y..............y\noy............yo"),                                     # 날개 끝 불꽃
        (3, 1, 5, -4, "..y.y.\ny.oyo.y\noyoyoyo"),                                               # 불꽃 왕관
    ],
    'angelpig': [
        (1, 1, 9, 6, "p.p\nppp\np.p"),                                                           # 분홍 리본
        (2, 1, 1, -2, ".ww......\n.wCw.....\n.wCwCw...\n..wwCwCw.\n...wwCwww\n....wwwww"),        # 큰 날개
        (3, 1, 8, -2, ".yyyyyyy.\nyy.....yy\n.yyyyyyy."),                                        # 큰 후광
        (3, 1, 16, -5, ".y.\nywy\n.y."),
        (3, 1, -3, 4, ".y.\nywy\n.y."),
    ],
}
PET_PAD, PET_TOP = 3, 5


def pet_draw(k, walk, tier):
    rows = PET_BASE[k][0].strip('\n').split('\n')
    if walk:
        alt = PET_BASE[k][1].strip('\n').split('\n')
        rows = alt if len(alt) > 2 else rows[:-2] + alt
    w = max(len(r) for r in rows)
    out = Image.new('RGBA', (w + PET_PAD * 2, len(rows) + PET_TOP), (0, 0, 0, 0))
    dy = 1 if (walk and len(PET_BASE[k][1].strip('\n').split('\n')) > 2) else 0      # 날개를 내리면 몸이 한 칸 내려간다

    def draw(front):
        for t, f, ox_, oy_, a in PET_ART[k]:
            if t > tier or f != front:
                continue
            if walk and dy and f == 0:
                continue                                                           # 날개 끝 불꽃은 날개를 올렸을 때만
            for y, row in enumerate(a.split('\n')):
                for x, ch in enumerate(row):
                    X, Y = ox_ + x + PET_PAD, oy_ + y + PET_TOP + dy
                    if ch != '.' and 0 <= X < out.width and 0 <= Y < out.height:
                        out.putpixel((X, Y), AP[ch] + (255,))
    draw(0)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != '.':
                out.putpixel((x + PET_PAD, y + PET_TOP), PET_PAL[k][ch] + (255,))
    draw(1)
    out = out.crop((0, out.getbbox()[1], out.width, out.height))
    return outline(out).transpose(Image.FLIP_LEFT_RIGHT)


for k in PET_BASE:
    for tier in (0, 1, 2, 3):
        nm = 'pet_' + k + (f'_s{tier}' if tier else '')
        sprites[nm] = pet_draw(k, False, tier)
        sprites[nm + '_w'] = pet_draw(k, True, tier)
sprites['ic_coin_s'] = thin_outline(pp(151), (111, 62, 67))
# 강화석: 바위에 박힌 청록 결정 둘. 직접 그린 13x13 한 장을 글자 옆(1배), 보상 칸(2배) 어디서나 쓴다
sprites['ic_stone'] = outline(pixel_art([
    '...jJ......',
    '..jJJk.....',
    '.jJJJkk....',
    '.jJJJkk.jJ.',
    '.jJJJkkjJJk',
    '.jJJJkkjJJk',
    '.jJJJkkjJkk',
    '.jJJJkkjJkK',
    'mjJJJkKjJkK',
    'mmmJJkKKkdd',
    '.mmmmdddDD.',
], {'j': (196, 252, 226), 'J': (92, 222, 178), 'k': (40, 168, 142), 'K': (22, 112, 110), 'm': (160, 170, 186), 'd': (112, 122, 142), 'D': (78, 86, 108)}))
# 여신의 증표: 고리 달린 금테 메달, 남색 바탕에 흰 별 (직접 그린 11x13)
sprites['ic_token'] = outline(pixel_art([
    '...hYd...',
    '...Y.d...',
    '..hYYYd..',
    '.hYNWnYd.',
    'hYNNWnnYd',
    'YNNWWWnnY',
    'YNWWWWWnY',
    'YnnWWWnnG',
    'dYnnWnnYG',
    '.dYnWnYG.',
    '..dGGGG..',
], {'h': (255, 244, 176), 'Y': (254, 214, 84), 'd': (236, 164, 36), 'G': (196, 116, 22), 'W': (255, 255, 255), 'N': (72, 92, 178), 'n': (46, 58, 132)}))
sprites['ic_mail'] = outline(pixel_art([
    'WWWWWWWWWWWWWW',
    'WhwwwwwwwwwwhW',
    'WwhwwwwwwwwhwW',
    'WwwhwwwwwwhwwW',
    'WwwwhwwwwhwwwW',
    'WwwwwhrrhwwwwW',
    'WwwwwrRRrwwwwW',
    'WwwwwwrrwwwwwW',
    'WwwwwwwwwwwwwW',
    'WsssssssssssssW'[:14],
], {'W': (196, 170, 140), 'w': (252, 244, 226), 'h': (214, 196, 170), 'r': (214, 50, 60), 'R': (255, 110, 110), 's': (222, 206, 180)}))
# 금괴 더미 (보상 표시용)
sprites['ic_ingot'] = outline(pixel_art([
    '......hhhhhh......',
    '.....hYYYYYYd.....',
    '....hYYYYYYYYd....',
    '....GGGGGGGGGG....',
    '.hhhhhh..hhhhhh...',
    'hYYYYYYdhYYYYYYd..',
    'YYYYYYYYYYYYYYYYd.',
    'GGGGGGGGGGGGGGGGG.',
    'OOOOOOOOOOOOOOOOO.',
], {'h': (255, 250, 200), 'Y': (255, 214, 72), 'd': (236, 170, 40), 'G': (214, 138, 24), 'O': (160, 92, 16)}))
# EXP 배지
sprites['ic_exp'] = outline(pixel_art([
    'BBBBBBBBBBBBBBBBBBB',
    'BLLLLLLLLLLLLLLLLLB',
    'BLWWWLWLWLWWWLLLLLB',
    'BLWLLLWLWLWLWLLLLLB',
    'BLWWLLLWLLWWWLLLLLB',
    'BLWLLLWLWLWLLLLLLLB',
    'BLWWWLWLWLWLLLLLLLB',
    'BLLLLLLLLLLLLLLLLLB',
    'BDDDDDDDDDDDDDDDDDB',
    'BBBBBBBBBBBBBBBBBBB',
], {'B': (20, 60, 120), 'L': (60, 160, 240), 'D': (30, 100, 190), 'W': (255, 255, 255)}))
sprites['ic_lock'] = outline(pixel_art([
    '..sSSSs..',
    '.sS...Ss.',
    '.s.....s.',
    '.s.....s.',
    'ggggggggg',
    'GGGGGGGGG',
    'GGGGkGGGG',
    'GGGGkGGGG',
    'ddddddddd',
], {'s': (176, 168, 184), 'S': (226, 221, 232), 'g': (255, 226, 132), 'G': (246, 184, 60), 'd': (214, 142, 42), 'k': (104, 64, 40)}))

# ---------------------------------------------------------------- 밖에서 그려 온 그림
# art/sprites/<이름>.png 가 있으면 같은 이름의 그림을 그것으로 바꾼다 (tools/import_art.py 가 만든다. art/README.md 참고)
ART_SPRITES = os.path.join(OUT, 'art', 'sprites')
if os.path.isdir(ART_SPRITES):
    for fn in sorted(os.listdir(ART_SPRITES)):
        if fn.endswith('.png'):
            sprites[fn[:-4]] = Image.open(os.path.join(ART_SPRITES, fn)).convert('RGBA')
            print('art:', fn[:-4])

# ---------------------------------------------------------------- pack
def trim_ok(name):
    return name.startswith('fx_') or name.startswith('ic_st_')


PAD = 2
items = []
for name, im in sprites.items():
    if trim_ok(name):
        bbox = im.getbbox()
        if bbox:
            im = im.crop(bbox)
            sprites[name] = im
    items.append((name, im))
items.sort(key=lambda t: (-t[1].height, -t[1].width, t[0]))

W = 1024
x = y = PAD
shelf = 0
frames = {}
for name, im in items:
    if x + im.width + PAD > W:
        x = PAD
        y += shelf + PAD
        shelf = 0
    frames[name] = [x, y, im.width, im.height]
    shelf = max(shelf, im.height)
    x += im.width + PAD
H = y + shelf + PAD
H = (H + 3) // 4 * 4
atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
for name, im in items:
    fx, fy, _, _ = frames[name]
    atlas.paste(im, (fx, fy))
atlas.save(os.path.join(OUT, 'assets', 'atlas.png'), optimize=True)

white = Image.new('RGBA', (W, H), (0, 0, 0, 0))
wp, apx = white.load(), atlas.load()
for yy in range(H):
    for xx in range(W):
        a = apx[xx, yy][3]
        if a:
            wp[xx, yy] = (255, 255, 255, a)
white.save(os.path.join(OUT, 'assets', 'atlas_white.png'), optimize=True)

with open(os.path.join(OUT, 'js', 'atlas.js'), 'w') as fh:
    fh.write('/* generated by tools/build_assets.py — do not edit */\n')
    fh.write('window.ATLAS=' + json.dumps({'w': W, 'h': H, 'f': frames}, separators=(',', ':')) + ';\n')
print(f'atlas {W}x{H}, {len(frames)} frames')

# ---------------------------------------------------------------- app icons
def app_icon(size):
    """밝은 하늘 + 풀밭 위의 용사."""
    bg = Image.new('RGBA', (size, size), (0, 0, 0, 255))
    px = bg.load()
    horizon = int(size * 0.72)
    for yy in range(size):
        for xx in range(size):
            if yy < horizon:
                t = yy / horizon
                px[xx, yy] = (int(61 + (205 - 61) * t), int(168 + (243 - 168) * t), int(245 + (255 - 245) * t), 255)
            elif yy < horizon + max(2, size // 48):
                px[xx, yy] = (63, 38, 49, 255)
            else:
                px[xx, yy] = (132, 206, 110, 255) if (yy - horizon) < size * 0.06 else (116, 193, 96, 255)
    hero = sprites['knight_m_idle_f0']
    hero = hero.crop(hero.getbbox())
    sc = max(1, int(size * 0.56 / hero.height))
    hero = hero.resize((hero.width * sc, hero.height * sc), Image.NEAREST)
    sw = sprites['weapon_19'].rotate(-28, resample=Image.NEAREST, expand=True)
    sw = sw.resize((sw.width * sc, sw.height * sc), Image.NEAREST)
    hx = (size - hero.width) // 2 - sc * 2
    hy = horizon - hero.height + sc * 2
    bg.paste(sw, (hx + hero.width - sc * 5, hy - sc * 2), sw)
    bg.paste(hero, (hx, hy), hero)
    em = sprites['em_hearts']
    em = em.resize((em.width * sc // 2 * 2 // 2, em.height * sc // 2 * 2 // 2), Image.NEAREST)
    bg.paste(em, (hx + hero.width - sc, max(2, hy - em.height + sc * 2)), em)
    return bg


for s in (192, 512):
    app_icon(s).save(os.path.join(OUT, 'assets', f'icon-{s}.png'), optimize=True)

# ---------------------------------------------------------------- audio
K = A.kenney


def kfind(pack, name):
    for root, _, fs in os.walk(os.path.join(K, pack)):
        if name + '.ogg' in fs:
            return os.path.join(root, name + '.ogg')
    raise FileNotFoundError(f'{pack}/{name}')


def kany(name):
    for root, _, fs in os.walk(K):
        if name + '.ogg' in fs:
            return os.path.join(root, name + '.ogg')
    raise FileNotFoundError(name)


def measure(src):
    """평균, 최대 음량(dB)"""
    r = subprocess.run(['ffmpeg', '-v', 'info', '-i', src, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True)
    mean = float(r.stderr.split('mean_volume: ')[1].split(' dB')[0])
    peak = float(r.stderr.split('max_volume: ')[1].split(' dB')[0])
    return mean, peak


SFX = {
    'slash1': ('RPG Audio', 'knifeSlice', 0.9),
    'slash2': ('RPG Audio', 'knifeSlice2', 0.9),
    'hit1': ('Impact Sounds', 'impactPunch_medium_000', 1.0),
    'hit2': ('Impact Sounds', 'impactPunch_medium_002', 1.0),
    'crit': ('Impact Sounds', 'impactPunch_heavy_001', 1.0),
    'die': ('Impact Sounds', 'impactSoft_heavy_000', 1.0),
    'coin': ('RPG Audio', 'handleCoins', 0.9),
    'click': ('Interface Sounds', 'click_002', 1.0),
    'tab': ('Interface Sounds', 'select_002', 1.0),
    'open': ('Interface Sounds', 'open_001', 1.0),
    'close': ('Interface Sounds', 'close_002', 1.0),
    'upgrade': ('Interface Sounds', 'pluck_001', 1.0),
    'confirm': ('Interface Sounds', 'confirmation_001', 1.0),
    'error': ('Interface Sounds', 'error_004', 1.0),
    'equip': ('RPG Audio', 'drawKnife2', 1.0),
    'cloth': ('RPG Audio', 'cloth1', 1.0),
    'card': ('Interface Sounds', 'glass_001', 1.0),
    'card_hi': ('Interface Sounds', 'glass_005', 1.0),
    'merge': ('Impact Sounds', 'impactMetal_medium_002', 1.0),
    'enhance': ('Impact Sounds', 'impactMining_001', 1.0),
    'boss': ('Impact Sounds', 'impactBell_heavy_001', 1.0),
    'fire': ('Retro Sounds 2', 'explosion2', 0.8),
    'ice': ('Impact Sounds', 'impactGlass_heavy_001', 1.0),
    'zap': ('Retro Sounds 2', 'laser2', 0.7),
    'buff': ('Interface Sounds', 'maximize_008', 1.0),
    'heal': ('Interface Sounds', 'confirmation_003', 1.0),
    'wind': ('RPG Audio', 'cloth3', 1.0),
    'shoot': ('RPG Audio', 'drawKnife3', 0.8),
    'levelup': ('Music Jingles', 'jingles-retro_08', 0.9),
    'clear': ('Music Jingles', 'jingles-retro_11', 0.9),
    'fail': ('Music Jingles', 'jingles-retro_10', 0.9),
    'reward': ('Music Jingles', 'jingles-retro_13', 0.9),
    'jackpot': ('Music Jingles', 'jingles-retro_04', 0.9),
    'welcome': ('Music Jingles', 'jingles-pizzicato_00', 0.9),
    # 새 기능용
    'warn': ('*', 'radar1', 1.0),                       # 보스 경고
    'land': ('*', 'rumble1', 1.0),                      # 보스 착지
    'roar': ('*', 'creature3', 1.0),                    # 보스 포효
    'stamp': ('Impact Sounds', 'impactWood_heavy_002', 1.0),   # 출석 도장
    'buy': ('RPG Audio', 'handleCoins2', 1.0),          # 상점 구매
    'page': ('RPG Audio', 'bookFlip2', 1.0),            # 편지, 일지
    'achieve': ('Music Jingles', 'jingles-pizzicato_05', 0.9),
    'rebirth': ('Music Jingles', 'jingles-steel_10', 0.9),
    'build': ('Impact Sounds', 'impactPlank_medium_000', 1.0),   # 본부 증축
    'scroll': ('RPG Audio', 'bookOpen', 1.0),                    # 두루마리 사용
    'rushkill': ('Impact Sounds', 'impactBell_heavy_003', 1.0),  # 러시 보스 처치
}
sfx_out = {}
tmp = os.path.join(OUT, 'assets', 'audio', '_tmp.mp3')
# 효과음마다 원본 음량이 제각각이라, 평균 음량을 같은 기준(-20dB)으로 맞춘 뒤(최대값은 -1dB 넘지 않게)
# 게임 안의 VOL 표에서 종류별 크기를 정한다.
SFX_TARGET = -20.0
for key, (pack, name, vol) in SFX.items():
    src = kany(name) if pack == '*' else kfind(pack, name)
    mean, peak = measure(src)
    gain = min(SFX_TARGET - mean, -1.0 - peak)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '44100',
                    '-af', f'volume={gain:.1f}dB,afade=t=in:d=0.003', '-codec:a', 'libmp3lame', '-q:a', '6', tmp], check=True)
    with open(tmp, 'rb') as fh:
        sfx_out[key] = base64.b64encode(fh.read()).decode()
os.remove(tmp)
with open(os.path.join(OUT, 'js', 'sfxdata.js'), 'w') as fh:
    fh.write('/* generated by tools/build_assets.py — Kenney (CC0) sound effects, base64 mp3 */\n')
    fh.write('window.SFX_DATA=' + json.dumps(sfx_out, separators=(',', ':')) + ';\n')
print('sfx', len(sfx_out), 'bytes', sum(len(v) for v in sfx_out.values()))

MUSIC = {'bgm_main': ('Music Loops', 'Mishief Stroll'), 'bgm_dungeon': ('Music Loops', 'Retro Mystic'), 'bgm_boss': ('Music Loops', 'Mission Plausible'),
         'bgm_night': ('Music Loops', 'Night at the Beach')}
# 배경음도 곡마다 크기가 달라서 같은 체감 음량(-20 LUFS)으로 맞춘다
for key, (pack, name) in MUSIC.items():
    src = kfind(pack, name)
    norm = 'loudnorm=I=-20:TP=-2:LRA=11:linear=true'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', norm, '-ar', '44100', '-codec:a', 'libvorbis', '-q:a', '2',
                    os.path.join(OUT, 'assets', 'audio', key + '.ogg')], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', norm, '-ar', '44100', '-codec:a', 'libmp3lame', '-q:a', '5',
                    os.path.join(OUT, 'assets', 'audio', key + '.mp3')], check=True)

# ---------------------------------------------------------------- fonts
# Galmuri (픽셀 폰트, SIL OFL)를 한글과 라틴만 남겨 서브셋한 woff2 를 --font 폴더에 준비해 둔다:
#   pyftsubset Galmuri11.ttf --unicodes="U+0020-007E,U+00A0-00FF,U+2010-2027,U+2190-2199,U+25A0-25FF,U+2605-2606,U+3131-318E,U+AC00-D7A3" \
#       --flavor=woff2 --output-file=Galmuri11.subset.woff2      (Galmuri11-Bold, Galmuri9, Galmuri14 도 동일)
for fname in ('Galmuri11', 'Galmuri11-Bold', 'Galmuri9', 'Galmuri14'):
    shutil.copy(os.path.join(A.font, fname + '.subset.woff2'), os.path.join(OUT, 'assets', 'fonts', fname + '.subset.woff2'))
lic = os.path.join(A.font, 'LICENSE.txt')
if os.path.exists(lic):
    shutil.copy(lic, os.path.join(OUT, 'assets', 'fonts', 'LICENSE.txt'))
print('done')
