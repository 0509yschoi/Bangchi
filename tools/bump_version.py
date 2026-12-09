#!/usr/bin/env python3
"""버전 번호와 파일 주소 표시를 한 번에 맞춘다. 올리기(커밋) 전에 돌린다.

버전 번호는 두 군데에 적혀 있고 늘 같아야 한다. 게임이 서버의 sw.js를 읽어 새 버전이 나왔는지 안다.
  sw.js           CACHE 이름 (bangchi-v<번호>-<이름>, 이름은 영어 소문자와 숫자)
  js/data.js      D.VERSION

파일 주소 뒤의 ?v= 표시는 파일 내용에서 뽑는다. 내용이 바뀐 파일만 주소가 달라지므로,
새 버전을 올린 뒤에 옛 파일이 브라우저에 남아 섞이지 않고, 안 바뀐 파일은 다시 받지 않는다.
  index.html      스타일과 스크립트 주소, 스프라이트 그림 표시(ASSET_V)
  sw.js           미리 받아 두는 파일 목록(VERSIONED)
  js/*.js 첫 줄   판 표시 (globalThis.PV). 주소의 ?v= 와 같은 값이다. 안전망(js/guard.js)이 둘을 견주어 판이 섞였는지 본다.
                  표시는 첫 줄의 값을 0으로 두고 뽑으므로 표시를 다시 써도 표시가 바뀌지 않는다

표시가 없는 파일(assets/goddess.png, 아이콘, 글꼴)은 서비스 워커가 캐시에 든 것을 쓰고 새 버전을 깔 때만 다시 받는다.
그래서 무엇을 바꿔 올리든 꼭 번호를 올린다. 확인만 할 때는 index.html과 css가 가리키는 파일이 sw.js 목록에 다 있는지도 본다.

쓰는 법:
  python3 tools/bump_version.py                  확인만 (맞지 않으면 끝냄 값 1)
  python3 tools/bump_version.py <번호> <이름>    번호를 올리고 캐시 이름 끝을 <이름>으로, 주소 표시도 다시 쓴다 (올릴 때는 늘 이것)
  python3 tools/bump_version.py --fix            번호는 그대로 두고 주소 표시만 다시 쓴다 (올리지 않고 확인할 때만)
"""
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = [('atlas', 'assets/atlas.png'), ('atlas_white', 'assets/atlas_white.png')]
TAG = re.compile(r'((?:href|src)=")((?:css|js)/[a-z0-9_-]+\.(?:css|js))(?:\?v=[0-9a-f]+)?(")')
ASSET_LINE = re.compile(r'window\.ASSET_V=\{[^}]*\};')
PV_LINE = re.compile(r"^(\(globalThis\.PV = globalThis\.PV \|\| \{\}\)\.([a-z0-9_]+) = ')([0-9a-f]{8})(';)")
PV_NAMES = re.compile(r"const PV_NAMES = \[([^\]]*)\];")
SW_LIST = re.compile(r'(const VERSIONED = \[\n)(.*?)(\];\n)', re.S)
SW_CACHE = re.compile(r"const CACHE = 'bangchi-v(\d+)-([a-z0-9]+)'")
DATA_VER = re.compile(r'D\.VERSION = (\d+);')
SW_FILES = re.compile(r'const FILES = \[\n(.*?)\]\.concat', re.S)
REF_HTML = re.compile(r'(?:href|src)="([^"#:?]+)(?:\?[^"]*)?"')
REF_CSS = re.compile(r'url\(\s*[\'"]?(?!data:)([^\'")?#]+)')


def read(name):
    with open(os.path.join(ROOT, name), encoding='utf-8') as f:
        return f.read()


def write(name, text):
    with open(os.path.join(ROOT, name), 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def mark(name):
    """파일 내용에서 뽑은 여덟 글자 표시. 첫 줄에 판 표시가 있는 스크립트는 그 값을 0으로 두고 뽑는다"""
    with open(os.path.join(ROOT, name), 'rb') as f:
        data = f.read()
    head, sep, rest = data.partition(b'\n')
    m = PV_LINE.match(head.decode('utf-8', 'replace'))
    if m:
        data = (m.group(1) + '00000000' + m.group(4) + head.decode('utf-8')[m.end():]).encode('utf-8') + sep + rest
    return hashlib.sha1(data).hexdigest()[:8]


def pv(name):
    """스크립트 첫 줄의 판 표시 (이름, 값). 없으면 None"""
    m = PV_LINE.match(read(name).split('\n', 1)[0])
    return (m.group(2), m.group(3)) if m else None


def stamp(name):
    """판 표시를 지금 내용의 표시로 다시 쓴다"""
    text = read(name)
    head, sep, rest = text.partition('\n')
    m = PV_LINE.match(head)
    if m and m.group(3) != mark(name):
        write(name, m.group(1) + mark(name) + m.group(4) + head[m.end():] + sep + rest)


def pv_problems(files):
    """판 표시가 어긋난 곳: 값이 내용과 다름, 이름이 파일과 다름, 안전망의 목록(PV_NAMES)과 다름"""
    out = []
    marked = []
    for f in files:
        if not f.endswith('.js'):
            continue
        p = pv(f)
        if not p:
            continue
        base = os.path.basename(f)[:-3]
        marked.append(base)
        if p[0] != base:
            out.append('%s 첫 줄의 이름이 %s' % (f, p[0]))
        elif p[1] != mark(f):
            out.append('%s 판 표시가 내용과 달라요' % f)
    g = PV_NAMES.search(read('js/guard.js'))
    names = re.findall(r"'([a-z0-9_]+)'", g.group(1)) if g else []
    if sorted(names) != sorted(marked):
        out.append('판 표시가 있는 파일(%s)과 js/guard.js의 PV_NAMES(%s)가 달라요' % (', '.join(sorted(marked)), ', '.join(sorted(names))))
    return out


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


def missing(sw):
    """index.html과 css가 가리키는 파일 가운데 sw.js 목록(FILES, VERSIONED)에 없는 것. 없으면 처음 켤 때 받아 두지 않아 오프라인에서 빠진다"""
    a, b = SW_FILES.search(sw), SW_LIST.search(sw)
    listed = set(u.split('?')[0] for u in re.findall(r"'([^']+)'", (a.group(1) if a else '') + (b.group(2) if b else '')))
    refs = set(REF_HTML.findall(read('index.html')))
    for css in sorted(f for f in os.listdir(os.path.join(ROOT, 'css')) if f.endswith('.css')):
        for u in REF_CSS.findall(read('css/' + css)):
            refs.add(os.path.normpath(os.path.join('css', u.strip())).replace(os.sep, '/'))
    return sorted(r for r in refs if r not in listed)


def versions():
    sw = SW_CACHE.search(read('sw.js'))
    data = DATA_VER.search(read('js/data.js'))
    return (int(sw.group(1)) if sw else None, sw.group(2) if sw else None, int(data.group(1)) if data else None)


def main():
    args = sys.argv[1:]
    fix = args == ['--fix']
    if args and not fix and not args[0].isdigit():
        print(__doc__)
        return 2
    if args and not fix:
        new = int(args[0])
        tag = args[1] if len(args) > 1 else versions()[1]
        if versions()[0] is not None and new < versions()[0]:
            print('새 번호 %d가 지금 번호 %d보다 낮아요' % (new, versions()[0]))
            return 1
        if not re.fullmatch(r'[a-z0-9]+', tag or ''):
            print('캐시 이름 끝은 영어 소문자와 숫자만 써요')
            return 1
        write('sw.js', SW_CACHE.sub("const CACHE = 'bangchi-v%d-%s'" % (new, tag), read('sw.js')))
        write('js/data.js', DATA_VER.sub('D.VERSION = %d;' % new, read('js/data.js')))
    if args:
        for f in [m.group(2) for m in TAG.finditer(read('index.html'))]:
            stamp(f)
    html, sw = read('index.html'), read('sw.js')
    html2, sw2, n = build(html, sw)
    bad = pv_problems([m.group(2) for m in TAG.finditer(html)])
    stale = (html2 != html) + (sw2 != sw) + len(bad)
    if args:
        write('index.html', html2)
        write('sw.js', sw2)
    v_sw, tag, v_data = versions()
    same = v_sw is not None and v_sw == v_data
    print('버전: sw.js %s (%s), js/data.js %s%s' % (v_sw, tag, v_data, '' if same else '  << 서로 달라요'))
    if args:
        print('주소 표시: 파일 %d개와 그림 %d개%s' % (n, len(ASSETS), ', 바뀐 것을 다시 썼어요' if stale else ', 그대로예요'))
        for b in bad:
            print('  ' + b)
        lost = missing(sw2)
        if lost:
            print('sw.js 목록에 없는 파일: ' + ', '.join(lost))
        return 0 if same and not bad and not lost else 1
    print('주소 표시: ' + ('지금 파일과 맞아요' if not stale else '지금 파일과 달라요. 올릴 거면 번호를 올려 다시 쓰세요 (--fix는 번호 그대로)'))
    for b in bad:
        print('  ' + b)
    lost = missing(sw)
    if lost:
        print('sw.js 목록에 없는 파일: ' + ', '.join(lost))
    return 0 if same and not stale and not lost else 1


if __name__ == '__main__':
    sys.exit(main())
