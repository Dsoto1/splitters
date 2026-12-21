import { chromium } from 'playwright';
const [base, query] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await page.addInitScript(() => { try { localStorage.setItem('tiletrigger.autoReload', '0'); } catch {} });
await page.goto(`${base}/?${query}`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && !!window.__sim, null, { timeout: 1800000, polling: 1000 });
const sim = (fn, a) => page.evaluate(([s, x]) => window.__sim.eval(s, x), [fn.toString(), a]);
await page.evaluate(() => window.__give('core.pistol'));
await sleep(3000);
await sim((m, me) => {
  const w = me.weapons.get(me.current); w.mag = 4; w.reserve = 24;
  globalThis.__tr = [];
  const P = Object.getPrototypeOf(m);
  for (const name of ['advanceReload', 'cancelReload', 'startReload']) {
    const orig = P[name];
    if (orig.__w) continue;
    P[name] = function (c, ...r) {
      const before = c === me ? [c.reloadTicks, c.reload?.t, c.reload?.total, c.weapons.get(c.current).mag] : null;
      const out = orig.call(this, c, ...r);
      if (c === me) globalThis.__tr.push([this.tick, name, before, [c.reloadTicks, c.reload?.t, c.reload?.total, c.weapons.get(c.current).mag], c.prevButtons]);
      return out;
    };
    P[name].__w = true;
  }
});
await page.evaluate(() => (window.__autoInput = { buttons: 4 }));
for (let i = 0; i < 80; i++) { if (await sim((m, me) => { if (me.reloadTicks > 0 && me.reload) { me.reload.total = me.reload.t + 600; return true; } return false; })) break; await sleep(50); }
await page.evaluate(() => (window.__autoInput = { buttons: 2048 }));
await sleep(4000);
await page.evaluate(() => (window.__autoInput = { buttons: 0 }));
const tr = await sim(() => globalThis.__tr);
const compact = []; let last = '';
for (const x of tr) { const k = x[1] + JSON.stringify(x[3]) ; if (x[1] !== 'advanceReload' || x[3][0] === 0 || (x[2] && x[2][0] === 0) || x[4] & 2048) compact.push(x); }
const keep = tr.filter((x, i) => x[1] !== 'advanceReload' && x[1] !== 'startReload' || (x[4] & 2048) || (i > 0 && tr[i-1][4] !== x[4]) || (x[3][3] !== x[2]?.[3]) || (x[3][0] === 0 && x[2]?.[0] > 0));
console.log(JSON.stringify(keep.slice(0, 30)));
console.log('total', tr.length, 'max total seen', Math.max(...tr.map(x=>x[3][2]||0)));
await browser.close();
