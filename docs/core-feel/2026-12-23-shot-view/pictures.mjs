// NO-FLASH-GUNS: one shot of each gun, player 1's own view (above) and player 2 looking on (below), in first then third person.
//   node pictures.mjs <url> <outdir>     (from the repo's root; a frozen page clock, one picture a frame; GUNS=core.crossbow,...)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { installFrameClock } from '../../../e2e/frameClock.mjs';
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const ctx = await browser.newContext({ viewport: { width: Number(process.env.W ?? 1280), height: Number(process.env.H ?? 720) }, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('tiletrigger.graphics', 'medium');
  localStorage.setItem('tiletrigger.sim', 'main');
  localStorage.setItem('cs.mapVote', '0');
});
await ctx.addInitScript(installFrameClock);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
const sim = (fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
await page.goto(`${base}/?test=1&god=1&name=Tester&offline=arena&gamemode=core.tdm&seats=2&bots=0`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__couch?.seats?.[0]?.seat?.local?.alive, null, { timeout: 300000, polling: 500 });
console.log('playing');
const slots = await page.evaluate(() => [window.__cs.slot, window.__couch.seats[0].seat.slot]);
const GUNS = (process.env.GUNS ?? 'core.crossbow,core.heart_taser,core.rifle').split(',');
// (FRAMES pictures; the trigger held for HOLD frames.)
const FRAMES = Number(process.env.FRAMES ?? 6), HOLD = Number(process.env.HOLD ?? 3);
const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__frameClock.step(1000 / 60); }, n);
const input = (o) => page.evaluate((o) => void Object.assign(window.__cs.input, o), o);
for (const id of GUNS) {
  await page.evaluate((id) => window.__give(id), id);
  await page.waitForTimeout(1500);
}
await page.waitForTimeout(4000);
for (const third of [false, true]) {
  if ((await page.evaluate(() => window.__cs.thirdPerson())) !== third) await page.keyboard.press('KeyH');
  await page.waitForTimeout(500);
  await page.evaluate(() => { if (!window.__frameClock.frozen) window.__frameClock.freeze(); });
  for (const id of GUNS) {
    await sim((m, me, a) => {
      m.projectiles.length = 0;
      for (const b of m.combatants()) if (b.slot !== a.s && b.slot !== a.w) b.move = { ...b.move, pos: { x: -200, y: 50, z: -200 } };
      const c = m.slots[a.s];
      const o = m.slots[a.w];
      const [code, w] = [...c.weapons].find(([, w]) => w.def.id === a.id);
      w.mag = Math.max(1, w.def.magazine);
      c.current = code;
      c.raiseTicks = 0;
      const p = (globalThis.__spot ??= { ...me.move.pos });
      c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: false };
      o.move = { ...o.move, pos: { x: p.x + 2.2, y: p.y, z: p.z + 1.6 }, velY: 0, grounded: false };
    }, { s: slots[0], w: slots[1], id });
    await input({ yaw: 0.2, pitch: -0.05 });
    await page.evaluate(() => Object.assign(window.__couch.seats[0].seat.input, { yaw: Math.atan2(-2.2, -1.6), pitch: -0.12 }));
    await step(50);
    await page.waitForTimeout(400);
    await step(20);
    const held = await sim((m, me, s) => m.slots[s].weapons.get(m.slots[s].current)?.def.id, slots[0]);
    const before = await page.evaluate(() => ({ ...window.__cs.view.ownFlashes }));
    for (let f = 0; f < FRAMES; f++) {
      const png = await page.evaluate(([f, hold]) => {
        window.__autoInput = { forward: 0, right: 0, buttons: f < hold ? 2 : 0 };
        window.__frameClock.step(1000 / 60);
        return document.querySelector('canvas').toDataURL('image/png').slice(22);
      }, [f, HOLD]);
      writeFileSync(`${out}/${id.slice(5)}-${third ? 'third' : 'first'}-${f}.png`, Buffer.from(png, 'base64'));
    }
    const after = await page.evaluate(() => ({ ...window.__cs.view.ownFlashes }));
    console.log(JSON.stringify({ third, id, held, flashes: after.right - before.right }));
    await step(40);
  }
  await page.evaluate(() => window.__frameClock.resume());
}
console.log('errors', JSON.stringify(errors));
await browser.close();
