// LAGCOMP-ROUND, the two seats of a shared screen: does one see the other later? Both players run side by side in the
// same frames; each frame, where each view drew the other against the match's own history of them (recorded once a tick
// for both, so the order they are stepped in does not enter). CLIENT, CHROMIUM, OUT as cover-frames.mjs. FPS=30,60.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const here = new URL('../../../e2e/', import.meta.url);
const { chromium } = createRequire(here)('playwright');
const { installFrameClock } = await import(new URL('frameClock.mjs', here).href);
const { CLIENT, OUT = '.' } = process.env;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
for (const fps of (process.env.FPS ?? '30,60').split(',').map(Number)) {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  await page.addInitScript(() => { const pad = { id: 'e2e pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [pad, null, null, null]; localStorage.setItem('tiletrigger.sim', 'main'); });
  await page.addInitScript(installFrameClock);
  await page.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=iron_compound&gamemode=core.deathmatch&seats=2`);
  await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__couch?.seats?.[0]?.seat.local?.alive, null, { timeout: 300000 });
  await page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged(true); });
  const sim = (fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
  const slots = [await page.evaluate(() => window.__cs.slot), await page.evaluate(() => window.__couch.seats[0].slot)];
  await sim((m, me, slots) => {
    m.rules.scoreLimit = 0; m.phaseEndTick = Infinity;
    for (const c of m.combatants()) { if (slots.includes(c.slot)) { c.health = 1e9; continue; } if (!c.bot) continue; c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } }; if (!c.queue.held) { c.queue.push = (...i) => Array.prototype.push.apply(c.queue, i.map((x) => ({ ...x, forward: 0, right: 0, buttons: 0 }))); c.queue.held = true; } }
  }, slots);
  await page.evaluate((slots) => {
    const v = window.__cs.view;
    window.__saw = [null, null];
    v.scene.onBeforeCameraRenderObservable.add((cam) => { const i = v.seats.findIndex((s) => s.camera === cam); if (i < 0) return; const a = v.avatars.get(slots[1 - i]); if (a) window.__saw[i] = a.root.getAbsolutePosition().x; });
    window.__frameClock.freeze();
  }, slots);
  const FT = 1000 / fps;
  const step = (ms) => page.evaluate((ms) => { window.__frameClock.step(ms); return { saw: [...window.__saw], tick: window.__cs.viewTick() }; }, ms);
  const go = (forward) => page.evaluate((forward) => { window.__autoInput = { forward, buttons: 0 }; window.__autoInput1 = { forward, buttons: 0 }; }, forward);
  await go(0);
  for (let pass = 0; pass < 8; pass++) {
    // (Frames fall at another point between ticks and snapshots each pass: a snapshot is 33 ms.)
    await step(1 + pass * 4.3);
    for (const [i, z] of [[0, 66], [1, 64]]) await sim((m, me, [s, z]) => void (m.slots[s].move = { pos: { x: 2, y: 0.2, z }, velY: 0, grounded: false }), [slots[i], z]);
    await page.evaluate(() => { for (const i of [window.__cs.input, window.__couch.seats[0].seat.input]) Object.assign(i, { yaw: Math.PI / 2, pitch: 0 }); });
    for (let i = 0; i < 0.6 * fps; i++) await step(FT);
    await go(1);
    const seen = [], hist = {};
    for (let i = 0; i < 1.6 * fps; i++) {
      seen.push(await step(FT));
      Object.assign(hist, await sim((m, me, slots) => Object.fromEntries([...m.history].filter((e) => e?.at?.get(slots[0])).map((e) => [e.tick, slots.map((s) => e.at.get(s).x)])), slots));
    }
    await go(0);
    const ticks = Object.keys(hist).map(Number).sort((a, b) => a - b);
    const when = (who, x) => { for (let k = 1; k < ticks.length; k++) { const [a, b] = [hist[ticks[k - 1]][who], hist[ticks[k]][who]]; if (a <= x && x <= b && b > a) return ticks[k - 1] + (ticks[k] - ticks[k - 1]) * ((x - a) / (b - a)); } return null; };
    for (const f of seen.slice(Math.round(0.6 * fps))) {
      const at = [0, 1].map((i) => when(1 - i, f.saw[i]));
      if (at[0] !== null && at[1] !== null) rows.push({ fps, pass, tick: +f.tick.toFixed(2), first: +(at[0] - f.tick).toFixed(2), second: +(at[1] - f.tick).toFixed(2) });
    }
  }
  await page.context().close();
}
await browser.close();
writeFileSync(`${OUT}/seats-drawn.json`, JSON.stringify(rows));
const mean = (a) => +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2);
for (const fps of new Set(rows.map((r) => r.fps))) for (let p = 0; p < 8; p++) { const a = rows.filter((r) => r.fps === fps && r.pass === p); if (a.length) console.log(fps, 'pass', p, 'frames', a.length, '| ticks drawn ahead of the view tick: first', mean(a.map((r) => r.first)), 'second', mean(a.map((r) => r.second)), '| second less first', mean(a.map((r) => r.second - r.first))); }
