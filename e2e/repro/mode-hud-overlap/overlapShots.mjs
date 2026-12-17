// Pictures for the mode-HUD overlap fix: Breakthrough at target B2, Hostage on glasswork_office (1280 x 720), and a
// split screen (two seats) Breakthrough view at B2. Usage: node overlapShots.mjs <base url> <shots dir>
import { chromium } from 'playwright';
const [BASE, SHOTS] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const sim = (page, fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
const out = {};
const hidePause = (page) => page.evaluate(() => { const p = document.getElementById('pause'); if (p) p.style.visibility = 'hidden'; });
const measure = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('#hud')].map((h) => {
      const box = (el) => el && el.getBoundingClientRect();
      const hit = (a, c) => !!a && !!c && a.right > c.left && a.left < c.right && a.bottom > c.top && a.top < c.bottom;
      const hb = box(h);
      const strip = box(h.querySelector('#mode-status'));
      const map = box(h.querySelector('#minimap'));
      const marks = [...h.querySelectorAll('#mode-markers .mode-marker')];
      const labels = marks.map((m) => m.querySelector('span')).filter((s) => s && s.textContent);
      let overlaps = 0;
      for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) if (hit(box(labels[i]), box(labels[j]))) overlaps++;
      return { view: [Math.round(hb.left), Math.round(hb.top), Math.round(hb.width), Math.round(hb.height)], strip: strip && [Math.round(strip.left - hb.left), Math.round(strip.top - hb.top), Math.round(strip.right - hb.left), Math.round(strip.bottom - hb.top)], inView: !!strip && strip.left >= hb.left && strip.right <= hb.right, overMinimap: hit(strip, map), markersOnLine: marks.filter((m) => hit(box(m), strip)).map((m) => m.textContent), labels: labels.map((s) => s.textContent), labelOverlaps: overlaps };
    }),
  );
const atB2 = async (page) => {
  // (Pictures only: sector A's zones marked captured, so the mode's own sectorFalls moves play on to the guns.)
  await sim(page, (m) => {
    m.mode.clockEnd = Math.max(m.mode.clockEnd, m.tick + 60 * 400);
    for (const o of m.mode.sector.objectives) o.state = 3;
    for (let i = 0; i < 5; i++) m.step();
  });
  const hold = setInterval(() => sim(page, (m, me) => void (me.move = { pos: { x: 0, y: 0.2, z: 14 }, velY: 0, grounded: false })).catch(() => {}), 80);
  page.once('close', () => clearInterval(hold));
  page.__hold = hold;
  await page.waitForFunction(() => document.querySelector('#mode-status .ms.me'), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
};
const playing = (page) => page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 240000 });

for (const [name, url, w, h] of process.env.HOSTAGE_ONLY ? [] : [
  ['split-breakthrough-b2', '?test=1&god=1&name=Tester&offline=test_breakthrough&gamemode=core.breakthrough&bots=4&seats=2', 1280, 720],
]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`${BASE}/${url}`);
  await playing(page);
  await atB2(page);
  out[name] = await measure(page);
  console.log(name, JSON.stringify(out[name]));
  await hidePause(page);
  clearInterval(page.__hold);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 240000 });
  await ctx.close();
}
if (!process.env.SPLIT_ONLY) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/?test=1&god=1&offline=glasswork_office&gamemode=core.hostage&bots=6`);
  await playing(page);
  await page.waitForFunction(() => [...document.querySelectorAll('#mode-markers .mode-marker span')].some((s) => /Rescue/.test(s.textContent)), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1000);
  out['hostage'] = await measure(page);
  out['hostage-ids'] = await page.evaluate(() => [...document.querySelectorAll('#mode-markers .mode-marker')].map((m) => [m.dataset.id, m.textContent]));
  await hidePause(page);
  await page.screenshot({ path: `${SHOTS}/hostage.png`, timeout: 120000 });
  await ctx.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
