// A bullet hole in a road and in a walk (HOLE-UNDER-ROAD), in the game's page: real shots from 2 m off, then the same holes
// seen from near and from far, each picture as wide as 1.8 m of the ground. BASE: a served build; NAME: what it is; OUT; CHROMIUM.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path';
const BASE = process.env.BASE ?? 'http://127.0.0.1:9191', NAME = process.env.NAME ?? 'x', OUT = process.env.OUT ?? join(tmpdir(), 'road-hole'), GRAPHICS = process.env.GRAPHICS ?? 'medium';
mkdirSync(OUT, { recursive: true });
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), NAME, ...a);
const b = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }), errors = [];
await ctx.addInitScript((g) => localStorage.setItem('tiletrigger.graphics', g), GRAPHICS);
const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
await page.goto(`${BASE}/?test=1&god=1&name=Tester&offline=${process.env.MAP ?? 'st_johns'}&gamemode=core.tdm`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 240000, polling: 500 });
await page.waitForFunction(() => window.__cs.view.prewarmed, null, { timeout: 240000, polling: 500 }).catch(() => say('no warm-up seen'));
const sim = (fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
await sim((m) => { m.phaseEndTick = Infinity; for (const c of m.combatants()) if (c.kind === 'bot') m.remove(c.slot); });
await page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged(true); });
const frames = (n) => page.evaluate((n) => new Promise((r) => { const f = () => (--n > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); }), n);
await page.evaluate(() => window.__give('core.rifle')); await page.waitForFunction(() => window.__cs.local.raiseTicks === 0, null, { timeout: 60000 }).catch(() => {});
say('in play');
/** Where on the ground, and from which side it is shot at: a road off its middle line, on that line, a paved walk, the road where the walk joins it. */
const spots = JSON.parse(process.env.SPOTS ?? '[["road",-59.6,-91.5],["road-line",-61.17,-91.5],["walk",14.9,81],["concrete-walk",75.7,-8.35]]');
const out = {};
for (const [what, x, z] of spots) {
  const y = await sim((m, _me, [x, z]) => { const hit = m.physics.moveRay({ x, y: 40, z }, { x: 0, y: -1, z: 0 }, 80); return hit === null ? null : typeof hit === 'number' ? 40 - hit : hit.point ? hit.point.y : 40 - (hit.toi ?? hit.dist ?? hit.t ?? NaN); }, [x, z]);
  await sim((_m, me, p) => { me.move = { pos: { x: p[0], y: p[1] + 0.05, z: p[2] - 2.2 }, velY: 0, grounded: true }; }, [x, y, z]); await frames(12);
  const before = await page.evaluate(() => window.__cs.view.impacts.holesInLevel), hits = [];
  for (const [dx, dz] of [[0, 0], [-0.4, 0.05], [0.4, -0.05], [0.1, 0.4], [-0.15, -0.35]]) {
    const hit = await page.evaluate(async ({ x, z, y }) => { const cs = window.__cs, e = cs.local.eye, d = { x: x - e.x, y: y - e.y, z: z - e.z }, l = Math.hypot(d.x, d.y, d.z); cs.input.yaw = Math.atan2(d.x, d.z); cs.input.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); const h = cs.view.raycastLevel(e, { x: d.x / l, y: d.y / l, z: d.z / l }, 10); return h && { y: Math.round((h.point?.y ?? e.y + (d.y / l) * h.dist) * 1000) / 1000, up: h.normal.y, pitch: cs.input.pitch }; }, { x: x + dx, z: z + dz, y });
    await frames(4); const off = await page.evaluate(({ x, y, z }) => { const c = window.__cs.view.scene.activeCamera, f = c.getForwardRay(1).direction, p = c.globalPosition, to = { x: x - p.x, y: y - p.y, z: z - p.z }, l = Math.hypot(to.x, to.y, to.z); return Math.acos(Math.min(1, (f.x * to.x + f.y * to.y + f.z * to.z) / l)) * 180 / Math.PI; }, { x: x + dx, z: z + dz, y }); if (!(off < 6)) { say(what, 'the player looks', off, 'degrees past the spot: stopped'); process.exit(2); } const n = await page.evaluate(() => window.__cs.view.impacts.holesInLevel);
    await page.evaluate(() => (window.__autoInput = { forward: 0, right: 0, buttons: 2 })); await page.waitForFunction((n) => window.__cs.view.impacts.holesInLevel > n, n, { timeout: 20000, polling: 'raf' }).catch(() => { say(what, 'no hole made: stopped'); process.exit(3); }); await page.evaluate(() => (window.__autoInput = { forward: 0, right: 0, buttons: 0 })); hits.push(hit); await frames(14);
  }
  const made = (await page.evaluate(() => window.__cs.view.impacts.holesInLevel)) - before; await frames(30);
  // The player's own look at it, gun and all.
  await page.evaluate(({ x, y, z }) => { const cs = window.__cs, e = cs.local.eye; cs.input.yaw = Math.atan2(x - e.x, z - e.z); cs.input.pitch = Math.atan2(y - e.y, Math.hypot(x - e.x, z - e.z)); }, { x, y, z }); await frames(8);
  writeFileSync(`${OUT}/${NAME}-${what}-own.jpg`, await page.screenshot({ type: 'jpeg', quality: 88 }));
  // The same holes from [along, up] metres off, by the game's own camera for one picture.
  for (const [d, up] of [[2, 1.6], [4, 1.6], [8, 3], [16, 8], [30, 14], [60, 24]]) {
    const url = await page.evaluate(({ x, y, z, d, up }) => { const v = window.__cs.view, s = v.scene, c = s.activeCamera, keep = { p: c.position.clone(), r: c.rotation.clone(), q: c.rotationQuaternion?.clone() ?? null, f: c.fov, parent: c.parent }; const mine = s.meshes.filter((m) => { for (let p = m.parent; p; p = p.parent) if (p === c) return m.isVisible; return false; }); for (const m of mine) m.isVisible = false;
      const far = Math.hypot(d, up); c.parent = null; c.rotationQuaternion = null; c.position.set(x + d * 0.35, y + up, z - d * 0.94); c.rotation.set(Math.atan2(up, d), Math.atan2(-d * 0.35, d * 0.94), 0); c.fov = 2 * Math.atan(0.5 / far); c.computeWorldMatrix?.(true); s.render(); const url = v.scene.getEngine().getRenderingCanvas().toDataURL('image/jpeg', 0.9);
      c.parent = keep.parent; c.position.copyFrom(keep.p); c.rotation.copyFrom(keep.r); c.rotationQuaternion = keep.q; c.fov = keep.f; for (const m of mine) m.isVisible = true; return url; }, { x, y, z, d, up });
    writeFileSync(`${OUT}/${NAME}-${what}-${String(d).padStart(2, '0')}m.jpg`, Buffer.from(url.split(',')[1], 'base64')); await frames(2);
  }
  // How high each of these holes lies over the ground it was shot in.
  const lie = await page.evaluate(({ n }) => { const fx = window.__cs.view.impacts, a = []; for (let i = n; i < fx.holesInLevel; i++) a.push(Math.round(fx.holeMatrices[i * 16 + 13] * 1000) / 1000); return a; }, { n: before });
  out[what] = { y, made, hits, lie }; say(what, `ground ${y?.toFixed?.(3)}, ${made} holes at`, JSON.stringify(lie), 'the rounds met', JSON.stringify(hits.map((h) => h?.y)));
}
writeFileSync(`${OUT}/${NAME}.json`, JSON.stringify({ out, errors }, null, 1)); say('page errors', JSON.stringify(errors)); await b.close(); process.exit(0);
