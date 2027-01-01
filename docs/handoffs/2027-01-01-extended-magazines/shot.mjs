// shot.mjs <outdir> <preset>: a real offline match; each rifle with its own and with the extended magazine: first person at rest, through a reload, and in another fighter's hands at 3 m
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); const [out, g] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const jd = readFileSync(new URL('../river/jd-run.mjs', import.meta.url), 'utf8'); const fn = (n) => { const i = jd.indexOf('async function ' + n); return jd.slice(i, jd.indexOf('\n}\n', i) + 2); }; const F = Object.fromEntries(['pagePlace', 'pageSettle'].map((n) => [n, fn(n)]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript((g) => { for (const [k, v] of [['tiletrigger.graphics', g], ['tiletrigger.sim', 'main'], ['cs.mapVote', '0'], ['tiletrigger.frameCap', '0'], ['tiletrigger.renderScale', 'sharp'], ['tiletrigger.setup', '1']]) localStorage.setItem(k, v); }, g);
const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:4871/?test=1&seed=1&god=1&offline=${process.env.MAP ?? 'st_johns'}&gamemode=core.tdm&bots=3`, { timeout: 180000 });
await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 500000, polling: 500 });
const sim = (f, arg) => page.evaluate(([s, x]) => window.__sim.eval(s, x), [f.toString(), arg]); const call = (n, arg) => page.evaluate(`(${F[n]})(${JSON.stringify(arg)})`);
await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 500000, polling: 500 }).catch(() => console.log('warm-up not done'));
const slot = await page.evaluate(() => window.__cs.slot);
const foe = await sim((m, _me, slot) => { let f = null; for (const c of m.slots) { if (!c || c.slot === slot) continue; if (f === null && c.alive) { f = c.slot; c.invulnerable = true; c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: 0, yaw: c.__yaw ?? 0, pitch: 0 }))); } else Object.assign(c, { alive: false, respawnTick: 1e12 }); } return f; }, slot);
await sim((m, _me, f) => { const c = m.slots[f], look = 'core.operative'; m.swapLook ? m.swapLook(c, look) : (c.look = look); c.ownLook = look; }, foe);
const P = [-3, -14], H = Math.PI;
const feet = await sim((m, _me, a) => { const h = m.physics.raycastWorld({ x: a[0], y: a[2], z: a[1] }, { x: 0, y: -1, z: 0 }, 60); return a[2] - (typeof h === 'number' ? h : h.dist) + 0.02; }, [P[0], P[1], 9]);
await sleep(8000); console.log(g, 'preset', await page.evaluate(() => window.__cs.view.atmosphere.quality), 'foe', foe);
const shot = async (n) => writeFileSync(`${out}/${n}-${g}.png`, await page.screenshot());
for (const id of (process.env.GUNS ?? 'rifle,burst_rifle,desert_carbine,battle_rifle').split(',')) for (const mag of ['own', 'ext']) {
  const key = `core.${id}-mg`;
  const ok = await page.evaluate(async ([key, ext, foe]) => { const p = await import('/src/opticPrefs.ts'), o = await import('/src/game/optics.ts'); p.setMyOptic(key, ext ? 'extmag' : null); o.setRosterOptics([{ slot: window.__cs.slot, ...(ext ? { op: { [key]: 'extmag' } } : {}) }, { slot: foe, ...(ext ? { op: { [key]: 'extmag' } } : {}) }], window.__cs.slot); return [JSON.stringify(o.picksFor()), JSON.stringify(o.picksFor(foe))]; }, [key, mag === 'ext', foe]);
  await sim((m, _me, [slot, foe, id, op]) => { m.setOptics(slot, op); for (const s of [slot, foe]) { const c = m.slots[s]; m.give(c, 'core.pistol'); m.give(c, id); c.raiseTicks = 0; } return 1; }, [slot, foe, `core.${id}`, mag === 'ext' ? { [key]: 'extmag' } : {}]);
  // The other fighter 3 m ahead, turned so that the gun is seen from the side.
  await sim((m, _me, [f, p, yaw]) => { const c = m.slots[f]; c.__yaw = yaw; c.move = { ...c.move, pos: { x: p[0], y: p[1], z: p[2] }, velY: 0, grounded: true }; }, [foe, [P[0] + .9, feet, P[1] - 2.9], H + Math.PI * .55]);
  await call('pagePlace', [0, { pos: [P[0], feet, P[1]], yaw: H, pitch: -.03 }]); await sleep(3500); await call('pageSettle', false); await sleep(400); await shot(`${id}-${mag}-rest`);
  // Through a reload: every picture drawn is kept with how far the reload is.
  const seen = []; for (const [n, f] of [['r1', .74], ['r2', .15]]) { const r = await page.evaluate(async ([f]) => { const v = window.__cs.view; if (!v.__wr) { v.__wr = v.workReload; v.workReload = function (dt, def, now) { const h = window.__hold; if (!h) return v.__wr.call(this, dt, def, now); let p; for (let i = 0; i < 12; i++) p = v.__wr.call(this, .05, def, { def, run: h(def) }); return p; }; }
      window.__hold = (def) => { const total = def.reload?.tactical ?? def.reloadTicks, q = def.reload ?? { out: .35, in: 1 }, a = Math.max(1, Math.round(total * q.out)), b = Math.min(Math.max(a, Math.round(total * q.in)), Math.max(Math.round(total * .84), total - 18)); return { kind: 'tactical', t: Math.round(a + (b - a) * f), total, stage: 1 }; }; return 1; }, [f]);
    await sleep(3000); seen.push(await page.evaluate(() => { const p = window.__cs.view.seat.reloadMotion.pose; return [!!p?.magOut, +(p?.mag ?? 0).toFixed(3)]; })); await shot(`${id}-${mag}-${n}`); }
  await page.evaluate(() => { window.__hold = null; });
  console.log(id, mag, ok.join(' '), JSON.stringify(seen));
  if (process.env.ONE) break;
}
await browser.close();
