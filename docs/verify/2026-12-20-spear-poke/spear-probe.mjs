// The arsenal step "fire pokes with the Spear and keeps it in hand", alone, N times: the Spear raised and ready, fire
// (2) held, the step's own condition polled as meWait polls it (a sim call, then 100 ms), with the host's swings traced.
//   node spear-probe.mjs <url> <query> <runs>
import { chromium } from 'playwright';
const [base, query, runs = '5'] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await page.addInitScript(() => { try { localStorage.setItem('cs.mapVote', '0'); } catch {} });
await page.goto(`${base}/?${query}`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && !!window.__sim, null, { timeout: 1800000, polling: 1000 });
const sim = (fn, a) => page.evaluate(([s, x]) => window.__sim.eval(s, x), [fn.toString(), a]);
await page.evaluate(() => { window.__autoInput = { buttons: 0 }; window.__give('core.spear'); window.__cs.input.pitch = -0.35; window.__fr = []; let last = performance.now(); const f = () => { const n = performance.now(); window.__fr.push(n - last); last = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await sim((m, me) => {
  globalThis.__sw = [];
  const P = Object.getPrototypeOf(m);
  if (!P.fire.__w) {
    const orig = P.fire;
    P.fire = function (c, ...r) {
      if (c === me) globalThis.__sw.push([this.tick, c.lastSeq, c.fireCooldown, c.weapons.get(c.current)?.mag, c.weapons.get(c.current)?.def.id]);
      return orig.apply(this, [c, ...r]);
    };
    P.fire.__w = true;
  }
});
const out = [];
for (let r = 0; r < Number(runs); r++) {
  await page.evaluate(() => (window.__autoInput = { buttons: 0 }));
  const t0 = Date.now();
  while (Date.now() - t0 < 60000 && !(await sim((m, me) => me.weapons.get(me.current)?.def.id === 'core.spear' && me.raiseTicks === 0 && me.fireCooldown === 0))) await sleep(100);
  await sleep(1500);
  await sim(() => (globalThis.__sw.length = 0));
  await page.evaluate(() => (window.__fr.length = 0));
  const polls = [];
  await page.evaluate(() => (window.__autoInput = { buttons: 2 }));
  let seen = false;
  const t1 = Date.now();
  while (Date.now() - t1 < 8000) {
    const p = await sim((m, me) => [m.tick, me.lastSeq, me.fireCooldown, me.weapons.get(me.current)?.mag, m.projectiles.filter((x) => x.spec.visual === 'spear').length, me.prevButtons]);
    polls.push(p);
    if (p[2] > 0 && p[3] === 1 && p[4] === 0) { seen = true; break; }
    await sleep(100);
  }
  await page.evaluate(() => (window.__autoInput = { buttons: 0 }));
  await sleep(1000);
  const swings = await sim(() => globalThis.__sw.slice());
  const fr = (await page.evaluate(() => window.__fr.slice())).sort((a, b) => a - b);
  out.push({ run: r, seen, swings, polls: polls.slice(0, 12), pollCount: polls.length, frameMs: { p50: Math.round(fr[fr.length >> 1] ?? 0), max: Math.round(fr.at(-1) ?? 0) } });
  console.error(JSON.stringify(out.at(-1)));
}
console.log(JSON.stringify(out));
await browser.close();
