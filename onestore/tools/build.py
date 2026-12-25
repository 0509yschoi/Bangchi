#!/usr/bin/env python3
"""원스토어 웹게임 묶음을 만든다. onestore/<게임>/ 이 결과물이며 직접 고치지 않는다.

  python3 onestore/tools/build.py --abyss <abyss-slayer>/docs/index.html --crownless crownless-src --frontier frontier-src
준 것만 새로 만든다. 여신 원정대는 이 저장소의 파일로 항상 만든다.
"""
import argparse, pathlib, shutil

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'onestore'
HEAD = '<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">\n'


def swap(text, old, new, count=1):
    if text.count(old) != count:
        raise SystemExit(f'원본이 바뀌었어요 ({text.count(old)}곳, {count}곳이어야 함): {old[:70]}')
    return text.replace(old, new)


def glue(js):
    return ('<script src="config.js"></script>\n<script>\n' + js.strip() + '\n</script>\n'
            '<script type="module" src="../sdk.js"></script>\n')


def write(name, files):
    d = OUT / name
    d.mkdir(parents=True, exist_ok=True)
    for rel, text in files.items():
        p = d / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding='utf-8')
    cfg = d / 'config.js'
    if not cfg.exists():   # 광고 ID는 원스토어에서 받은 뒤 여기에 적는다. 다시 만들어도 덮어쓰지 않는다
        cfg.write_text('window.OS_CONFIG = { interstitial: null };\n', encoding='utf-8')
    print('만듦', d.relative_to(ROOT))


def goddess():
    d = OUT / 'goddess'
    for sub in ('assets', 'css', 'js'):
        shutil.rmtree(d / sub, ignore_errors=True)
        shutil.copytree(ROOT / sub, d / sub)
    read = lambda p: (ROOT / p).read_text(encoding='utf-8')
    # 스토어판은 서비스 워커와 새 버전 확인을 쓰지 않는다
    data = read('js/data.js')
    i = data.index('  D.LIVE = '); j = data.index('\n', i)
    data = data[:i] + '  D.LIVE = false;' + data[j:]
    lines = data.split('\n')   # 결제와 광고 제거를 말하는 지난 공지를 뺀다
    data = '\n'.join(l for l in lines if not (l.strip().startswith(('{ id: 25,', '{ id: 26,'))))
    data = swap(data, '\\n광고 제거를 산 분은 방치 보상을 늘 2배로 받아요.', '')
    # 결제가 아직 없으므로 살 수 없는 상품과 권유를 보이지 않는다
    ui = read('js/ui.js')
    ui = swap(ui, "    h += '<div class=\"gridhead\"><b>프리미엄</b></div>';\n    D.IAP_ORDER.forEach(", "    [].forEach(")
    ui = swap(ui, "  function offer(k, force) {\n", "  function offer(k, force) {\n    return false;\n")
    ui = swap(ui, """'<button class="btn gold sm" data-act="iapBuy" data-arg="pass">' + U.comma(D.IAP.pass.price) + '원</button>'""", "''")
    ui = swap(ui, "결제는 아직 준비 중이에요", "지금은 열 수 없어요", 2)
    html = read('index.html')
    html = swap(html, '</body>', glue("""
window.OSGame = {
  save() { if (G.debug.isRunning()) G.save(); },
  pause() { G.Audio.pause(); },
  resume() { G.Audio.resume(); },
  back() {
    if (!G.UI.modalKey || /^(offline|intro|naming|summon|held)$/.test(G.UI.modalKey)) return false;
    G.UI.closeModal();
    return true;
  },
};
document.addEventListener('click', (e) => {   // 방치 보상을 받은 직후가 쉬는 순간
  if (e.target.closest('[data-act^="offline"]')) setTimeout(() => { if (!G.UI.modalKey && window.OSAds) window.OSAds.break(); }, 900);
});
""") + '</body>')
    html = '\n'.join(l for l in html.split('\n') if 'manifest.webmanifest' not in l)
    write('goddess', {'index.html': html, 'js/data.js': data, 'js/ui.js': ui})


def abyss(src):
    s = pathlib.Path(src).read_text(encoding='utf-8')
    # 광고 보상은 하루 횟수 제한 그대로 두고 바로 준다 (보상형 광고는 서버가 있어야 붙일 수 있다)
    s = swap(s, '  const br = window.AbyssAds;\n', '  onReward(); return;\n  const br = null;\n')
    s = swap(s, 'function adTag() { return S.noAds ?', 'function adTag() { return true ?')
    s = swap(s, '광고를 끝까지 보면 보상을 받습니다.', '하루 정해진 횟수만큼 보상을 받습니다.')
    s = swap(s, '광고로 ${roulAdLe', '추가로 ${roulAdLe')
    # 결제가 없으므로 루비 충전과 광고 제거를 숨긴다. 루비는 플레이 보상으로만 얻는다
    i = s.index('  { k: "rNoAds"'); s = s[:i] + s[s.index('\n', i) + 1:]
    s = swap(s, 'const RUBY_PACKS = [', 'const RUBY_PACKS = []; const RUBY_PACKS_OFF = [')
    s = swap(s, '<div class="grp">루비 충전</div>', '')
    i = s.index('루비는 유료 재화입니다'); j = s.index('</span>', i)
    s = s[:i] + '루비는 퀘스트와 순위 보상으로 얻습니다' + s[j:]
    s = swap(s, "결제는 정식 출시 때 열립니다", "지금은 열 수 없습니다")
    s = swap(s, '</body>', glue("""
// 업데이트 소식에서 이 판에 없는 광고, 결제, 개발자 버전 이야기를 뺀다
for (const c of CHANGELOG) c.items = c.items.filter((t) => !/광고|유료|개발자/.test(t));
for (let i = CHANGELOG.length - 1; i >= 0; i--) if (!CHANGELOG[i].items.length) CHANGELOG.splice(i, 1);
window.OSGame = {
  save() { save(); },
  back() { if (!MODAL || MODAL.locked) return false; closeModal(); return true; },
};
document.addEventListener('click', (e) => {
  if (e.target.closest('#claimBtn, #claim2Btn')) setTimeout(() => { if (!MODAL && window.OSAds) window.OSAds.break(); }, 900);
});
""") + '</body>')
    write('abyss', {'index.html': s})


def page(folder, glue_js, edits):
    f = pathlib.Path(folder)
    html = (f / 'index.html').read_text(encoding='utf-8')
    title = html[html.index('<title>'):]
    title = title.replace('</body></html>', '').rstrip()
    i = title.index('<div')
    out = HEAD + '<style>*{-webkit-tap-highlight-color:transparent}body{margin:0}[hidden]{display:none!important}</style>\n' + title[:i] + '</head>\n<body>\n' + title[i:] + '\n' + glue(glue_js) + '</body>\n</html>\n'
    files = {'index.html': out, 'style.css': (f / 'style.css').read_text(encoding='utf-8')}
    for p in sorted((f / 'js').glob('*.js')):
        files['js/' + p.name] = p.read_text(encoding='utf-8')
    for rel, old, new in edits:
        files[rel] = swap(files[rel], old, new)
    return files


def crownless(folder):
    import crownless_icons
    if crownless_icons.missing():   # 기기 글꼴에 없으면 빈 네모로 나온다
        raise SystemExit('icons.css 에 없는 그림 문자: ' + ' '.join(crownless_icons.missing()) + ' → crownless_icons.py 를 다시 돌리세요')
    files = page(folder, """
window.OSGame = {
  save() { const s = G && G.speed; if (G && UI.osSpeed) G.speed = UI.osSpeed; saveGame(); if (G) G.speed = s; },   // 멈춘 채 저장되지 않게
  pause() { Sfx.pause(); if (G && G.speed > 0) { UI.osSpeed = G.speed; G.speed = 0; markDirty(); } },
  resume() { Sfx.resume(); if (G && UI.osSpeed) { G.speed = UI.osSpeed; UI.osSpeed = 0; markDirty(); } },
  back() {
    if (ADS.busy) return true;
    if (UI.modal) { if (/^(start|event|over|battle)$/.test(UI.modal)) return false; closeModal(); return true; }
    if (UI.inGame && (UI.sel != null || UI.tab !== 'village')) { UI.sel = null; UI.tab = 'village'; markDirty(); return true; }
    return false;
  },
};
""", [('js/ui.js', '<li>스페이스바로 시간을 멈추고, 속도 버튼으로 빠르게 할 수 있습니다.', '<li>정지 버튼으로 시간을 멈추고, 속도 버튼으로 빠르게 할 수 있습니다.'),
      ('js/ads.js', "const demoAds = () => typeof window !== 'undefined' && (window.CROWN_DEMO_ADS === true || /[?&]ads=demo\\b/.test(location.search));", "const demoAds = () => false;")])
    files['icons.css'] = (pathlib.Path(folder) / 'icons.css').read_text(encoding='utf-8')
    for p in sorted((pathlib.Path(folder) / 'css').glob('*.css')):
        files['css/' + p.name] = p.read_text(encoding='utf-8')
    write('crownless', files)


def frontier(folder):
    import frontier_icons
    if frontier_icons.missing():   # 기기 글꼴에 없으면 빈 네모로 나온다
        raise SystemExit('css/icons.css 에 없는 그림 문자: ' + ' '.join(frontier_icons.missing()) + ' → frontier_icons.py 를 다시 돌리세요')
    files = page(folder, """
window.OSGame = {
  save() { saveGame(); },
  pause() { if (window.Sfx) Sfx.pause(); },
  resume() { if (window.Sfx) Sfx.resume(); },
  back() {
    if (ADS.busy) return true;
    if (UI.modal && !/^(must-|start)/.test(UI.modal)) { closeModal(); return true; }
    if (!UI.modal && G && UI.tab !== 'estate') { gotoTab('estate'); return true; }
    return false;
  },
};
document.addEventListener('click', (e) => {   // 쉬는 순간: 자리를 비운 동안의 보고를 닫은 직후, 탐험 결과를 정리한 직후
  const report = UI.modal === 'report' && e.target.closest('[data-act="no"]'), trip = e.target.closest('[data-act="explore:done"]');
  if (report || trip) setTimeout(() => { if (window.OSAds && !UI.modal && !ADS.busy) window.OSAds.break(); }, 400);
}, true);
""", [('js/cloud.js', '이 브라우저에만 저장됩니다. claude.ai의 플레이 링크에서 로그인하고 열면 여러 기기에서 이어 할 수 있습니다.', '진행 상황은 이 기기에 자동으로 저장됩니다.'),
      ('js/art.js', "  for (const name of ART_NAMES)", "  for (const name of [])"),
      ('js/ads.js', "const demoAds = () => window.FRONTIER_DEMO_ADS === true || /[?&]ads=demo\\b/.test(location.search);", "const demoAds = () => false;")])
    for p in sorted((pathlib.Path(folder) / 'css').glob('*.css')):
        files['css/' + p.name] = p.read_text(encoding='utf-8')
    write('frontier', files)


a = argparse.ArgumentParser()
for n in ('abyss', 'crownless', 'frontier'):
    a.add_argument('--' + n)
o = a.parse_args()
goddess()
if o.abyss: abyss(o.abyss)
if o.crownless: crownless(o.crownless)
if o.frontier: frontier(o.frontier)
