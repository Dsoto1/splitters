// foam4.mjs <client url> <out folder>: four players on one screen, each with the Barrier Foam Cannon at another charge; the compact panel and the dial.
import { chromium } from 'playwright';
const [CLIENT, OUT] = process.argv.slice(2), T0 = Date.now();
const log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0).padStart(4), ...a), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const c = await b.newContext({ viewport: { width: 1600, height: 900 } });
await c.addInitScript(() => localStorage.setItem('tiletrigger.graphics', 'medium'));
const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=arena&gamemode=core.tdm&bots=0&seats=4`);
const sim = (fn, arg) => p.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
await p.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__couch?.seats?.length === 3 && window.__cs.view.prewarmed, null, { timeout: 300000 }); log('plays');
await p.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged(true); });
const slots = await p.evaluate(() => [window.__cs.slot, ...window.__couch.seats.map((o) => o.slot)]);
const L = await sim((m) => { const P = m.physics, down = (x, z, y) => { const d = P.raycastWorld({ x, y: y + 1.2, z }, { x: 0, y: -1, z: 0 }, 3); return d === null ? null : y + 1.2 - d; };
  m.phaseEndTick = m.tick + 60 * 1200;
  for (const o of m.spawnPoints) for (const r of [6, 9, 12, 15]) for (let k = 0; k < 16; k++) { const x = o.pos.x + Math.sin((k * Math.PI) / 8) * r, z = o.pos.z + Math.cos((k * Math.PI) / 8) * r, y = down(x, z, o.pos.y); if (y === null) continue;
    for (let q = 0; q < 16; q++) { const yaw = (q * Math.PI) / 8, f = [Math.sin(yaw), Math.cos(yaw)], g = [f[1], -f[0]]; let good = true;
      for (let s = 0; s <= 11 && good; s++) for (const w of [-2.6, 0, 2.6]) { const h = down(x + f[0] * s + g[0] * w, z + f[1] * s + g[1] * w, y); if (h === null || Math.abs(h - y) > 0.06) good = false; }
      if (good) for (const up of [0.4, 1.5]) for (const w of [-2.6, 0, 2.6]) if (P.raycastWorld({ x: x + g[0] * w, y: y + up, z: z + g[1] * w }, { x: f[0], y: 0, z: f[1] }, 11) !== null) good = false;
      if (good) return { x, y, z, yaw }; } } return null; });
log('line', JSON.stringify(L), 'slots', slots.join());
// Players 1 and 2 side by side, 3 and 4 opposite them; a wall in the middle for each pair.
const at = [[0, -1.4, 0], [0, 1.4, 0], [10, -1.4, 1], [10, 1.4, 1]], charges = [3, 2, 4, 0];
const place = () => sim((m, me, [L, slots, at]) => slots.map((s, i) => { const c = m.combatants().find((c) => c.slot === s), [fwd, side, back] = at[i], f = [Math.sin(L.yaw), Math.cos(L.yaw)], g = [f[1], -f[0]];
  c.invulnerable = true; c.move = { pos: { x: L.x + f[0] * fwd + g[0] * side, y: L.y + 0.02, z: L.z + f[1] * fwd + g[1] * side }, velY: 0, grounded: true }; c.yaw = L.yaw + (back ? Math.PI : 0); return c.alive; }), [L, slots, at]);
const look = () => p.evaluate(([yaw, at]) => { const ins = [window.__cs.input, ...window.__couch.seats.map((o) => o.seat.input)]; ins.forEach((x, i) => { x.yaw = yaw + (at[i][2] ? Math.PI : 0); x.pitch = -0.12; }); }, [L.yaw, at]);
log('placed', JSON.stringify(await place())); await look();
await sim((m, me, slots) => slots.forEach((s) => m.give(m.combatants().find((c) => c.slot === s), 'core.barrier_foam')), slots);
const hold = () => p.evaluate(() => { const want = 101; const cs = window.__cs; if (cs.local.held !== want) window.__give('core.barrier_foam'); for (const o of window.__couch.seats) if (o.seat.local.held !== want && o.seat.local.inventory.has(want)) o.seat.ask(want); return [cs.local.held, ...window.__couch.seats.map((o) => o.seat.local.held)]; });
for (let i = 0; i < 40; i++) { const h = await hold(); if (h.every((x) => x === 101)) { log('all hold', h.join()); break; } await sleep(1500); if (i === 39) log('NOT ALL HOLD', h.join()); }
await sim((m, me, [slots, charges, L]) => { const f = [Math.sin(L.yaw), Math.cos(L.yaw)], g = [f[1], -f[0]]; slots.forEach((s, i) => { const c = m.combatants().find((c) => c.slot === s), w = c.weapons.get(101); w.mag = charges[i];
  if (i > 1) return; const spec = w.def.projectile, side = i ? 1.4 : -1.4, d = 3.4 + i * 1.2;
  m.deployCover({ by: c, side: c.faction, owner: c.slot, weapon: 'core.barrier_foam', spec, vel: { x: f[0], y: 0, z: f[1] } }, { x: L.x + f[0] * d + g[0] * side, y: L.y + 0.1, z: L.z + f[1] * d + g[1] * side }, spec.cover); }); }, [slots, charges, L]);
const panel = () => p.evaluate(() => [document.getElementById('hud'), ...document.querySelectorAll('.hud-seat')].map((h) => { const a = h.querySelector('#ammo'), n = h.querySelector('#ammo-count'), r = a.getBoundingClientRect(), q = n.getBoundingClientRect(); return { text: a.innerText.replace(/\s+/g, ' ').trim(), html: n.innerHTML.slice(0, 160), box: [r.x, r.y, r.width, r.height].map(Math.round), count: [q.x, q.y, q.width, q.height].map(Math.round), named: a.classList.contains('named') }; }));
for (const [w, h] of [[1600, 900], [1280, 720]]) {
  await p.setViewportSize({ width: w, height: h }); await place(); await look(); await sleep(6000); await place(); await look();
  await sim((m, me, [slots, charges]) => slots.forEach((s, i) => (m.combatants().find((c) => c.slot === s).weapons.get(101).mag = charges[i])), [slots, charges]); await sleep(2500);
  log(`${w}`, JSON.stringify(await panel())); await p.screenshot({ path: `${OUT}/four-foam-${w}.png`, timeout: 120000 }); log('picture', w);
}
log('errors', JSON.stringify(errs)); await b.close();
