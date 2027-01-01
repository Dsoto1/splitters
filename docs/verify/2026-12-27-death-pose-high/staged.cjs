// node staged.cjs <dist> <out prefix> <map> <preset> <bots>: Team Deathmatch, bodies Stay. (1) A gun's files are held back until its carriers are dead, then let in.
// (2) A new page: every character's files are held back until all fighters have died once. Each picture: guns shown over the dead, fighters with two guns.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [dist, out, map, preset = 'high', bots = '23'] = process.argv.slice(2);
const T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let f = path.join(dist, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' }), r.end(b))); });
const GUNS = [['core.apc9', /guns\/apc9/], ['core.amarillo', /guns\/amarillo/], ['core.arc_caster', /arcstorm|arc_caster/], ['core.anti_materiel', /antimateriel/]];
async function start(b, held) {
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message)); p.setDefaultTimeout(240000);
  const waiting = []; p.asked = [];
  await p.route(/\.(glb|gltf|bin|ktx2)(\?|$)/, async (r) => { const u = r.request().url(); if (held.some((h) => h.test(u))) { p.asked.push(u.split('/').pop()); await new Promise((k) => waiting.push([u, k])); } await r.continue().catch(() => {}); });
  p.letIn = (re) => { const i = held.indexOf(re); if (i >= 0) held.splice(i, 1); let n = 0; for (const w of waiting.splice(0)) if (re.test(w[0])) { n++; w[1](); } else waiting.push(w); return n; };
  await p.addInitScript(([map, bots, preset]) => { localStorage.setItem('tiletrigger.graphics', preset); localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('cs.bodies', 'stay'); localStorage.setItem('cs.arcade', JSON.stringify({ map, mode: 'core.tdm', bots: +bots, skill: 'normal', scoreLimit: 5000, minutes: 240 })); }, [map, bots, preset]);
  await p.goto(`http://127.0.0.1:${srv.address().port}/?test=1&god=1&name=Tester`);
  await p.waitForSelector('#nav-play'); await p.click('#nav-play'); await p.waitForTimeout(3000); await p.click('#arcade-start');
  await p.waitForFunction((m) => window.__cs?.phase?.() === 'playing' && window.__cs.map === m && !!window.__match, map);
  await p.evaluate(() => {
    const v = window.__cs.view, sc = v.scene, M = window.__match, H = (window.__h = { f: 0, bad: {}, two: {}, late: 0, was: new Map(), bodyLate: 0, noBody: new Set() });
    H.bots = () => M.combatants().filter((c) => c.slot !== window.__cs.slot);
    sc.onAfterRenderObservable.add(() => { H.f++;
      const all = [...[...v.avatars.values()].map((a) => [a, a.anim?.dead === true || a.wasAlive === false]), ...v.corpses.map((c) => [c.a, true])];
      const per = new Map(); for (const t of sc.transformNodes) if (/^held_\d+$/.test(t.name) && !t.isDisposed()) { let r = t; while (r.parent) r = r.parent; (per.get(r) ?? per.set(r, []).get(r)).push(t); }
      for (const [a, dead] of all) { const g = per.get(a.root) ?? [], key = a.root.uniqueId + ':' + a.slot;
        if (g.length > 1) H.two[key] = (H.two[key] ?? 0) + 1;
        if (dead && a.root.isEnabled() && g.some((t) => t.isEnabled())) H.bad[key] = (H.bad[key] ?? 0) + 1;
        const id = g.map((t) => t.uniqueId).join(), w = H.was.get(key); if (dead && w && w.dead && w.id !== id && id) H.late++; H.was.set(key, { dead, id });
        if (dead && !a.anim) H.noBody.add(key); if (dead && a.anim && H.noBody.delete(key)) H.bodyLate++; }
    }); });
  return p;
}
const say = (p, l) => p.evaluate(() => { const H = window.__h, v = window.__cs.view, r = { pictures: H.f, gunsInAfterDeath: H.late, bodiesInAfterDeath: H.bodyLate, deadWithoutBody: H.noBody.size, shownOverDead: { ...H.bad }, two: { ...H.two }, corpses: v.corpses.length, avatars: v.avatars.size, alive: H.bots().filter((c) => c.alive).length }; H.bad = {}; H.two = {}; H.late = 0; H.bodyLate = 0; H.f = 0; return r; }).then((r) => console.log(l, JSON.stringify(r)));
const killAll = (p) => p.evaluate(() => { const M = window.__match, H = window.__h; let n = 0; for (const c of H.bots()) if (c.alive) { M.kill(c, null, 'core.rifle'); n++; } return n; });
const pics = (p, n) => p.evaluate((n) => { window.__h.to = window.__h.f + n; }, n).then(() => p.waitForFunction(() => window.__h.f >= window.__h.to, null, { timeout: 600000 }));
srv.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let p; try {
    p = await start(b, GUNS.map((g) => g[1])); await pics(p, 25); await say(p, 'settled');
    for (const [id, re] of GUNS) {
      await p.evaluate((id) => { const M = window.__match, H = window.__h; clearInterval(H.t); const arm = () => { for (const c of H.bots()) if (c.hand !== id) { c.hand = id; if (c.alive) M.holdOnSpawn(c, id, true); } }; arm(); H.t = setInterval(arm, 300); }, id);
      await pics(p, 12); await say(p, id + ' given, file held');
      const n = await killAll(p); await pics(p, 2); await say(p, id + ' killed ' + n);
      const k = p.letIn(re); await pics(p, 10); await say(p, id + ' files let in: ' + k); await p.screenshot({ path: `${out}-${id}.png` });
      await pics(p, 12); await say(p, id + ' next life'); await killAll(p); await pics(p, 8); await say(p, id + ' died again');
    }
    console.log('errors', JSON.stringify(p.errors.slice(0, 5))); await p.close();
    const re = /\/characters\//; p = await start(b, [re]); await pics(p, 4); await say(p, 'bodies held; asked ' + p.asked.length); await p.screenshot({ path: `${out}-nobody.png` });
    const n = await killAll(p); await pics(p, 2); await say(p, 'killed ' + n); const k = p.letIn(re); await pics(p, 10); await say(p, 'bodies let in: ' + k); await p.screenshot({ path: `${out}-bodies.png` }); await pics(p, 25); await say(p, 'next life'); await killAll(p); await pics(p, 10); await say(p, 'died again');
    console.log('errors', JSON.stringify(p.errors.slice(0, 5)));
  } catch (e) { console.log('STOPPED', e.message); await p?.screenshot({ path: `${out}-stop.png` }).catch(() => {}); }
  await b.close(); srv.close();
});
