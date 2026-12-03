// 옛 버전 세이브를 지금 빌드에서 불러와 모든 화면을 돌려 본다: node tools/oldsave.js <save.json>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
(async () => {
  await new Promise((r) => srv.listen(8771, r));
  const sv = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(([k, d]) => { if (!localStorage.getItem('__seeded')) { localStorage.setItem(k, d); localStorage.setItem('__seeded', '1'); } }, [sv.key, sv.data]);
  const page = await ctx.newPage(); const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
  await page.goto('http://localhost:8771/index.html'); await page.waitForTimeout(1200);
  await page.click('#title'); await page.waitForTimeout(1500);
  await page.click('.modal [data-act="offlineClaim"]', { force: true }).catch(() => {}); await page.waitForTimeout(400);
  const info = await page.evaluate(() => [G.S.maxStage, G.D.stageLabel(G.S.stage), G.D.chapterOf(G.S.stage).name, Math.round(G.C.power), G.hqLevel(), G.C.set.grade, G.C.syn.length]);
  for (const tab of ['grow', 'gear', 'skill', 'ally', 'dungeon', 'summon']) {
    await page.click('#nav [data-arg="' + tab + '"]', { force: true }); await page.waitForTimeout(250);
    const subs = await page.$$eval('#panel .tabs [data-act="sub"]', (els) => els.map((e) => e.dataset.arg));
    for (const s of subs) { await page.click('#panel .tabs [data-arg="' + s + '"]', { force: true }); await page.waitForTimeout(200); }
  }
  for (const b of ['#btn-daily', '#btn-mail', '#btn-journal', '.profile', '.menubtn']) { await page.click(b, { force: true }); await page.waitForTimeout(300); await page.evaluate(() => G.UI.closeModal(true)); }
  await page.evaluate(() => { G.S.dg.rush.keys = 2; G.B.enterDungeon('rush', 0); for (let i = 0; i < 3000 && G.B.mode === 'dungeon'; i++) G.B.update(0.05); G.UI.closeModal(true); G.save(); });
  await page.waitForTimeout(600);
  console.log(path.basename(path.dirname(process.argv[2])), JSON.stringify(info), errs.length ? errs.slice(0, 5).join(' | ') : '오류 없음');
  await browser.close(); srv.close();
})();
