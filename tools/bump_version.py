#!/usr/bin/env python3
"""버전 번호와 파일 주소 표시를 한 번에 맞춘다. 올리기(커밋) 전에 돌린다.

버전 번호는 두 군데에 적혀 있고 늘 같아야 한다. 게임이 서버의 sw.js를 읽어 새 버전이 나왔는지 안다.
  sw.js           CACHE 이름 (bangchi-v143-이름)
  js/data.js      D.VERSION

파일 주소 뒤의 ?v= 표시는 파일 내용에서 뽑는다. 내용이 바뀐 파일만 주소가 달라지므로,
새 버전을 올린 뒤에 옛 파일이 브라우저에 남아 섞이지 않고, 안 바뀐 파일은 다시 받지 않는다.
  index.html      스타일과 스크립트 주소, 스프라이트 그림 표시(ASSET_V)
  sw.js           미리 받아 두는 파일 목록(VERSIONED)

쓰는 법:
  python3 tools/bump_version.py              확인만 (맞지 않으면 끝냄 값 1)
  python3 tools/bump_version.py --fix        버전은 그대로 두고 주소 표시만 다시 쓴다
  python3 tools/bump_version.py 144 name     144로 올리고 캐시 이름 끝을 name으로, 주소 표시도 다시 쓴다
"""
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = [('atlas', 'assets/atlas.png'), ('atlas_white', 'assets/atlas_white.png')]
TAG = re.compile(r'((?:href|src)=")((?:css|js)/[a-z]+\.(?:css|js))(?:\?v=[0-9a-f]+)?(")')
ASSET_LINE = re.compile(r'window\.ASSET_V=\{[^}]*\};')
SW_LIST = re.compile(r'(const VERSIONED = \[\n)(.*?)(\];\n)', re.S)
SW_CACHE = re.compile(r"const CACHE = 'bangchi-v(\d+)-([a-z0-9]+)'")
DATA_VER = re.compile(r'D\.VERSION = (\d+);')


def read(name):
    with open(os.path.join(ROOT, name), encoding='utf-8') as f:
        return f.read()


def write(name, text):
    with open(os.path.join(ROOT, name), 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def mark(name):
    """파일 내용에서 뽑은 여덟 글자 표시"""
    with open(os.path.join(ROOT, name), 'rb') as f:
        return hashlib.sha1(f.read()).hexdigest()[:8]


def build(html, sw):
    """index.html과 sw.js에 지금 파일 내용에 맞는 표시를 넣은 글을 돌려준다"""
    files = [m.group(2) for m in TAG.finditer(html)]
    html2 = TAG.sub(lambda m: '%s%s?v=%s%s' % (m.group(1), m.group(2), mark(m.group(2)), m.group(3)), html)
    html2 = ASSET_LINE.sub(lambda m: 'window.ASSET_V=%s;' % json.dumps({k: mark(p) for k, p in ASSETS}, separators=(',', ':')), html2)
    urls = ['%s?v=%s' % (p, mark(p)) for p in files] + ['%s?v=%s' % (p, mark(p)) for _, p in ASSETS]
    rows = []
    for kind in ('css/', 'js/', 'assets/'):
        row = ["'%s'" % u for u in urls if u.startswith(kind)]
        if row:
            rows.append('  ' + ', '.join(row) + ',\n')
    sw2 = SW_LIST.sub(lambda m: m.group(1) + ''.join(rows) + m.group(3), sw)
    return html2, sw2, len(files)


def versions():
    sw = SW_CACHE.search(read('sw.js'))
    data = DATA_VER.search(read('js/data.js'))
    return (int(sw.group(1)) if sw else None, sw.group(2) if sw else None, int(data.group(1)) if data else None)


def main():
    args = sys.argv[1:]
    fix = args == ['--fix']
    if args and not fix:
        new = int(args[0])
        tag = args[1] if len(args) > 1 else versions()[1]
        if not re.fullmatch(r'[a-z0-9]+', tag or ''):
            print('캐시 이름 끝은 영어 소문자와 숫자만 써요')
            return 1
        write('sw.js', SW_CACHE.sub("const CACHE = 'bangchi-v%d-%s'" % (new, tag), read('sw.js')))
        write('js/data.js', DATA_VER.sub('D.VERSION = %d;' % new, read('js/data.js')))
    html, sw = read('index.html'), read('sw.js')
    html2, sw2, n = build(html, sw)
    stale = (html2 != html) + (sw2 != sw)
    if args:
        write('index.html', html2)
        write('sw.js', sw2)
    v_sw, tag, v_data = versions()
    same = v_sw is not None and v_sw == v_data
    print('버전: sw.js %s (%s), js/data.js %s%s' % (v_sw, tag, v_data, '' if same else '  << 서로 달라요'))
    if args:
        print('주소 표시: 파일 %d개와 그림 %d개%s' % (n, len(ASSETS), ', 바뀐 것을 다시 썼어요' if stale else ', 그대로예요'))
        return 0 if same else 1
    print('주소 표시: ' + ('지금 파일과 맞아요' if not stale else '지금 파일과 달라요. --fix로 다시 쓰세요'))
    return 0 if same and not stale else 1


if __name__ == '__main__':
    sys.exit(main())
