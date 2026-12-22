// CQ01-RECOIL R2 animation cost: the grip sheet's crowd (n bodies of a look, each holding the gun, every one evaluated
// every frame at full detail: the worst case), every body firing 10 rounds a second (trigger('shoot'), its shot clip as
// shipped), the kick on and off alternately in the same page (off: the animator's shotKicked made a no-op). Per round:
// the grip sheet's own measure (`crowd`: clip evaluation and the animators' after-clip work, ms a frame).
//   CHROMIUM=... node cost.mjs <url> <out.json> [look] [n] [rounds] [seconds]
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [base, outFile, look = 'core.aztecjaguar', n = '24', rounds = '4', seconds = '4'] = process.argv.slice(2);
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
await page.goto(`${base}/?test=1&mode=grips`);
await page.waitForFunction(() => window.__grips, null, { timeout: 300000, polling: 500 });
await page.evaluate(([l]) => window.__grips.pose(l, 'core.rifle', 'third'), [look]);
await page.evaluate(() => {
  const proto = Object.getPrototypeOf(window.__grips.anim());
  const kicked = proto.shotKicked;
  window.__kick = (on) => { proto.shotKicked = on ? kicked : function () {}; };
  const upd = proto.update;
  proto.update = function (...args) {
    const now = performance.now();
    if (now - (this.__lastShot ?? -1e9) >= 100) { this.__lastShot = now; this.trigger('shoot'); }
    return upd.apply(this, args);
  };
  window.__kicking = () => {
    let k = 0, all = 0;
    for (const a of window.__allAnims ?? []) { all++; if (a.kickNow > 0) k++; }
    return { k, all };
  };
});
const first = await page.evaluate(([l, n, s]) => window.__grips.crowd(l, Number(n), 'core.rifle', Number(s)), [look, n, seconds]);
console.log('warm', JSON.stringify(first));
const res = [];
for (let i = 0; i < Number(rounds); i++) {
  for (const on of i % 2 ? [false, true] : [true, false]) {
    await page.evaluate((on) => window.__kick(on), on);
    const r = await page.evaluate(([l, s]) => window.__grips.crowd(l, -1, 'core.rifle', Number(s)), [look, seconds]);
    // Whether the posed body is kicking (sampled: one of the crowd's own)
    const kickNow = await page.evaluate(() => window.__grips.anim().kickNow);
    res.push({ round: i, kick: on, ...r, sampleKick: kickNow });
    console.log(i, on ? 'kick on ' : 'kick off', JSON.stringify(r), 'sample kickNow', kickNow);
  }
}
const mean = (on, k) => { const v = res.filter((r) => r.kick === on).map((r) => r[k]); return v.reduce((a, b) => a + b, 0) / v.length; };
const summary = { look, n: Number(n), seconds: Number(seconds), on: { animMs: mean(true, 'animMs'), afterMs: mean(true, 'afterMs') }, off: { animMs: mean(false, 'animMs'), afterMs: mean(false, 'afterMs') } };
console.log('summary', JSON.stringify(summary));
writeFileSync(outFile, JSON.stringify({ summary, res, errors }, null, 1));
await browser.close();
