// CQ01-P1-ACTIONS: the five actions of one player as the other seat draws them, on a stepped clock.
// Split screen (?seats=2) on the page's own match. Each phase: one seat acts, the other watches in first person.
// Counts anim.trigger() on each body (what the body really plays) and keeps pictures of the watcher's half.
//   node probe.mjs <url> <outdir>     (from the repo's root; PHASES=ABC, NOPICS=1)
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
// Every weapon the actions use, in both players' hands from the start, so each model is in before it is drawn.
const codes = {};
for (const id of ['core.rifle', 'core.knife', 'core.riot_shield']) {
  await page.evaluate((id) => window.__give(id), id);
  await page.waitForTimeout(1500);
  codes[id] = await sim((m, me, [id, two]) => {
    const [code, w] = [...me.weapons].find(([, w]) => w.def.id === id);
    (globalThis.__defs ??= {})[code] = w.def;
    m.slots[two].weapons.set(code, { def: w.def, mag: w.def.magazine, reserve: w.def.reserveMax, alt: 0, heat: 0 });
    return code;
  }, [id, slots[1]]);
}
await page.evaluate(() => {
  const v = window.__cs.view;
  window.__clips = [];
  const proto = Object.getPrototypeOf([...v.avatars.values()].find((a) => a.anim?.trigger).anim);
  const t = proto.trigger;
  proto.trigger = function (act) {
    for (const [s, a] of v.avatars) if (a.anim === this) window.__clips.push([s, act]);
    return t.call(this, act);
  };
});
const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__frameClock.step(1000 / 60); }, n);
const FIRE = 2, RELOAD = 4, THROW = 64, MELEE = 2048;
const ONLY = process.env.ACTS?.split(',');
const ACTS = [
  ['knife', 'core.knife', { buttons: FIRE }],
  ['knife-quick', 'core.knife', { buttons: MELEE }],
  ['punch', 'core.rifle', { buttons: MELEE }],
  ['kick', 'core.rifle', { buttons: MELEE, forward: 1 }],
  ['throw', 'core.rifle', { buttons: THROW }],
  ['plant', 'core.riot_shield', { buttons: RELOAD }],
].filter(([a]) => !ONLY || ONLY.includes(a));
const table = [];
async function phase(name, actor, third) {
  const tp = await page.evaluate(() => window.__cs.thirdPerson());
  if (tp !== (actor === 0 && third)) await page.keyboard.press('KeyH');
  await page.evaluate((on) => { window.__couch.seats[0].thirdPerson = on; }, actor === 1 && third);
  await page.waitForTimeout(500);
  await page.evaluate(() => { if (!window.__frameClock.frozen) window.__frameClock.freeze(); });
  for (const [act, weapon, input] of ACTS) {
    await sim((m, me, a) => {
      // (Nothing else in the picture: the last grenade gone, everyone but the two players far off.)
      m.projectiles.length = 0;
      for (const b of m.combatants()) if (b.slot !== a.s && b.slot !== a.w) b.move = { ...b.move, pos: { x: -200, y: 50, z: -200 } };
      const c = m.slots[a.s];
      const o = m.slots[a.w];
      // (Given again each time: a planted shield leaves the hands.)
      const def = globalThis.__defs[a.code];
      for (const cv of [...m.covers]) if (cv.kind > 0) m.removeCover(cv);
      c.weapons.set(a.code, { def, mag: def.magazine, reserve: def.reserveMax, alt: 0, heat: 0 });
      c.current = a.code;
      c.raiseTicks = 0;
      c.throwable = a.act === 'throw' ? { kind: 'frag', count: 1 } : null;
      const p = (globalThis.__spot ??= { ...me.move.pos });
      c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: false };
      o.move = { ...o.move, pos: { x: p.x + 2.6, y: p.y, z: p.z + a.dz }, velY: 0, grounded: false };
    }, { s: slots[actor], w: slots[1 - actor], code: codes[weapon], act, dz: act === 'plant' ? -1.4 : 1.8 });
    await page.evaluate(([actor, dz]) => {
      const inp = (i) => (i === 0 ? window.__cs.input : window.__couch.seats[0].seat.input);
      Object.assign(inp(actor), { yaw: 0.2, pitch: -0.05 });
      Object.assign(inp(1 - actor), { yaw: Math.atan2(-2.6, -dz), pitch: -0.12 });
    }, [actor, act === 'plant' ? -1.4 : 1.8]);
    await step(50);
    await page.waitForTimeout(300);
    await step(20);
    await page.evaluate(() => void (window.__clips.length = 0));
    const held = await sim((m, me, s) => m.slots[s].weapons.get(m.slots[s].current)?.def.id, slots[actor]);
    for (let f = 0; f < 42; f++) {
      const png = await page.evaluate(([key, input, f, w, want]) => {
        window[key] = f < 3 ? { forward: 0, right: 0, ...input } : { forward: 0, right: 0, buttons: 0 };
        window.__frameClock.step(1000 / 60);
        if (!want) return null;
        const v = window.__cs.view;
        const cv = v.scene.getEngine().getRenderingCanvas();
        const vp = v.seats[w].camera.viewport;
        const [x, y, W, H] = [vp.x * cv.width, (1 - vp.y - vp.height) * cv.height, vp.width * cv.width, vp.height * cv.height];
        const c = Object.assign(document.createElement('canvas'), { width: H, height: H });
        c.getContext('2d').drawImage(cv, x + (W - H) / 2, y, H, H, 0, 0, H, H);
        return c.toDataURL('image/png');
      }, [actor === 0 ? '__autoInput' : '__autoInput1', input, f, 1 - actor, !process.env.NOPICS && f % 6 === 0]);
      if (png) writeFileSync(`${out}/${name}-${act}-${String(f).padStart(2, '0')}.png`, Buffer.from(png.split(',')[1], 'base64'));
    }
    const clips = await page.evaluate(() => window.__clips.splice(0));
    const row = { phase: name, act, held, actor: clips.filter(([s]) => s === slots[actor]).map(([, c]) => c), watcher: clips.filter(([s]) => s === slots[1 - actor]).map(([, c]) => c) };
    table.push(row);
    console.log(JSON.stringify(row));
    await step(30);
  }
  await page.evaluate(() => { window.__autoInput = window.__autoInput1 = { forward: 0, buttons: 0 }; });
}
const ph = process.env.PHASES ?? 'ABC';
if (ph.includes('A')) await phase('A-player1-first', 0, false);
if (ph.includes('B')) await phase('B-player1-third', 0, true);
if (ph.includes('C')) await phase('C-player2-first', 1, false);
writeFileSync(`${out}/counts.json`, JSON.stringify({ table, errors }, null, 1));
console.log('errors', JSON.stringify(errors));
await browser.close();
