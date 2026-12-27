// node play.cjs <dist> <out> : a Custom Match from Match Setup's own saved choice, then two changes of map through the pause menu.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [dist, out, A, B, C] = process.argv.slice(2);
const T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let f = path.join(dist, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' }), r.end(b))); });
srv.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  const rows = [];
  try {
    await p.addInitScript((map) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('cs.arcade', JSON.stringify({ map, mode: 'core.koth', bots: 5, skill: 'easy', scoreLimit: 90, minutes: 12, teams: [3, 3], teamNames: ['Reds', 'Blues'], teamColors: ['#aa2222', '#2222aa'], teamEmblems: ['tide', 'ember'], lethality: 'tactical', ballistics: 'advanced', hill: 45, combat: { headshots: 'only' }, healthScale: 1.5 })); } }, A);
    await p.goto(`http://127.0.0.1:${srv.address().port}/?test=1&name=Tester`);
    await p.waitForSelector('#nav-play', { timeout: 90000 }); await p.click('#nav-play');
    await p.waitForFunction(() => document.getElementById('setup-size')?.textContent === '3v3', null, { timeout: 60000 });
    await p.click('#arcade-start');
    const read = async (map, step) => {
      await p.waitForFunction((m) => window.__cs?.phase?.() === 'playing' && window.__cs.map === m, map, { timeout: 150000 });
      const r = await p.evaluate(() => { const c = window.__cs, x = c.rules(), l = c.transport.liveRules(); const pick = (o) => Object.fromEntries(['mode','lethality','ballistics','teamNames','teamColors','teamEmblems','hillSeconds','flagReturnSeconds','scoreLimit','timeLimitSeconds','headshots','teamSizes'].map((k) => [k, o[k] ?? null])); return { shown: pick(x), live: pick(l), board: [...document.querySelectorAll('.sb-team, #scoreboard th, #scoreboard .team-name')].map((e) => e.textContent).slice(0, 6) }; });
      rows.push({ step, map, ...r }); console.log(step, map, JSON.stringify(r.live), JSON.stringify(r.board));
      await p.waitForFunction(() => document.getElementById('loading-screen').hidden || !document.getElementById('loading-screen').offsetParent, null, { timeout: 120000 }); await p.waitForTimeout(6000); await p.keyboard.down('Tab'); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}-${step}.png` }); await p.keyboard.up('Tab');
    };
    await read(A, 1);
    const go = async (id, mode) => {
      for (let k = 0; k < 6 && await p.evaluate(() => document.getElementById('pause').hidden); k++) { if (await p.evaluate(() => !!document.pointerLockElement && (document.exitPointerLock(), true))) await p.waitForTimeout(1500); else { await p.keyboard.press('Escape'); await p.waitForTimeout(1500); } }
      await p.waitForFunction(() => !document.getElementById('pause').hidden, null, { timeout: 10000 });
      await p.waitForFunction(() => performance.now() - (window.__unlockAt ?? -1e9) > 300);
      await p.evaluate(() => { document.getElementById('host-controls').open = true; document.getElementById('hc-map').click(); });
      await p.waitForSelector('#host-maps', { timeout: 60000 });
      const has = await p.evaluate(([m, k]) => { const t = document.querySelector(`#host-maps .hm-modes [data-mode="${k}"]`), c = document.querySelector(`#host-maps .map-card[data-id="${m}"]`); t?.click(); (document.querySelector(`#host-maps .map-card[data-id="${m}"]`) ?? c)?.click(); const g = document.getElementById('hm-go'); const ok = !!t && !g.disabled; const said = document.querySelector('.hm-chosen')?.textContent; g.click(); return { ok, said }; }, [id, mode]);
      console.log('picked', JSON.stringify(has)); if (!has.ok) throw new Error('not picked');
    };
    await go(B, 'core.koth'); await read(B, 2); await go(C, 'core.ctf'); await read(C, 3);
  } catch (e) { console.log('STOPPED', e.message); await p.screenshot({ path: `${out}-stop.png` }); }
  console.log('page errors', JSON.stringify(errors)); fs.writeFileSync(`${out}.json`, JSON.stringify({ rows, errors }, null, 1)); await b.close(); srv.close();
});
