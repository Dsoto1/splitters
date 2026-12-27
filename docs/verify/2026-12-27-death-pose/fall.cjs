// node fall.cjs <dist> <out> <map> <kind> ...: a bot in a creature's skin 3.5 m before you, alive, then dead; the HUD off.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [dist, out, map, ...kinds] = process.argv.slice(2);
const T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let f = path.join(dist, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' }), r.end(b))); });
srv.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 480 } }); p.setDefaultTimeout(120000);
  try {
    await p.addInitScript(() => { localStorage.setItem('tiletrigger.graphics', 'medium'); localStorage.setItem('tiletrigger.sim', 'main'); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/?test=1&god=1&name=Tester&offline=${map}&gamemode=core.tdm`);
    await p.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__match && window.__cs.local?.alive, null, { timeout: 240000 });
    await p.evaluate(() => { window.__cs.input.setTouchEngaged(true); const s = document.createElement('style'); s.textContent = 'body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important } #hud, #hud * , #touch, #touch * { visibility: hidden !important }'; document.head.append(s); });
    for (const kind of kinds) {
      await p.waitForFunction(() => window.__match.combatants().some((q) => q.slot !== window.__cs.slot && q.alive && !String(q.look).startsWith('npc:')));
      const slot = await p.evaluate((kind) => {
        const M = window.__match, me = M.combatants().find((q) => q.slot === window.__cs.slot); clearInterval(window.__hold);
        const t = M.combatants().find((q) => q.slot !== me.slot && q.alive && !String(q.look).startsWith('npc:')); t.look = 'npc:' + kind; M.pendingEvents.push({ e: 'rl', a: 'swap', s: t.slot, l: t.look });
        const home = (window.__home ??= { ...me.move.pos, yaw: window.__cs.input.yaw });
        window.__alive = true; window.__hold = setInterval(() => { const i = window.__cs.input; i.yaw = home.yaw; i.pitch = -0.28; for (const c of M.combatants()) { const keep = c.slot === t.slot || c.slot === me.slot; if (!keep && c.alive) { c.move.pos.x = home.x - Math.sin(home.yaw) * 30; c.move.pos.z = home.z - Math.cos(home.yaw) * 30; } } if (window.__alive && t.alive) { Object.assign(t.move.pos, { x: home.x + Math.sin(home.yaw) * 3.6, y: home.y, z: home.z + Math.cos(home.yaw) * 3.6 }); t.yaw = home.yaw + Math.PI * 0.6; } }, 16);
        window.__t = t; return t.slot; }, kind);
      await p.waitForFunction(([s, k]) => { const a = window.__cs.view.avatars.get(s); return a?.anim?.ch?.kind === k && !!a.anim.weapon; }, [slot, kind], { timeout: 90000 });
      await p.waitForTimeout(6000); await p.screenshot({ path: `${out}-${kind}-1alive.png` });
      await p.evaluate(() => { window.__alive = false; window.__match.kill(window.__t, null, 'core.rifle'); });
      await p.waitForFunction((s) => window.__cs.view.corpses.some((c) => c.slot === s), slot); await p.waitForTimeout(5000);
      console.log(kind, await p.evaluate((s) => { const c = window.__cs.view.corpses.find((x) => x.slot === s), w = c.a.anim.weapon; return JSON.stringify({ gunShown: !!w && w.isEnabled(), gunAbove: w && +(w.getAbsolutePosition().y - c.a.root.position.y).toFixed(2) }); }, slot));
      await p.screenshot({ path: `${out}-${kind}-2dead.png` });
    }
  } catch (e) { console.log('STOPPED', e.message); await p.screenshot({ path: `${out}-stop.png` }).catch(() => {}); }
  await b.close(); srv.close();
});
