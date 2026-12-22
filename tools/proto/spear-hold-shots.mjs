// CQ01-SPEAR-HOLD pictures (proto only): the spear in third person on the grip page (`?mode=grips`), today against the study's places.
//   node tools/proto/spear-hold-shots.mjs http://127.0.0.1:4873 <out dir> <look,look,...> [rest]
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [base, out, looks, only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const T = { ahead: 0.3, down: 0.72, out: 0.05, tip: 0.2, inward: 0.32 };
const PLACES = { today: [T, 0], C: [T, 2], D: [{ ...T, ahead: 0.28, down: 0.68, tip: 0.35, inward: 0.45 }, 2] };
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 760 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('ERR', e.message));
// The page's clock goes 1/30 s a drawn frame (a strike is caught on the same frame each time), and can stand still.
await page.addInitScript(() => {
  let t = 1000;
  window.__hold = false;
  performance.now = () => t;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf(() => { if (!window.__hold) t += 1000 / 30; f(t); });
});
await page.goto(`${base}/?mode=grips&test=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__grips, null, { timeout: 240000 });
const F = Math.PI / 2;
for (const look of looks.split(',')) for (const [name, [g, slide]] of Object.entries(PLACES)) {
  await page.evaluate(async ([l, gd, sl]) => { window.__hold = false; window.__spearSlide = sl; window.__grips.spearGuard(gd); await window.__grips.look(0); await window.__grips.pose(l, 'core.spear', 'third'); }, [look, g, slide]);
  // (Which way is its left: the sign of the right shoulder's x on the page.)
  const side = await page.evaluate(() => Math.sign(window.__grips.joints().upperarm_r[0]) || 1);
  const shot = async (v, a, r, y) => {
    await page.evaluate(([al, ra]) => window.__grips.head(al, ra, Math.PI / 2 - 0.05), [a, r]);
    void y;
    await page.screenshot({ path: `${out}/${look.slice(5)}-${v}-${name}.png` });
  };
  const left = side > 0 ? Math.PI : 0;
  const frontLeft = F + (left - F) * 0.2;
  await shot('front', frontLeft, 4);
  await shot('face', F, 4);
  await shot('side', left, 4);
  await page.evaluate((s) => window.__grips.closeUp('hand_l', s, Math.PI / 2 - 0.2, 0.6), left);
  await page.screenshot({ path: `${out}/${look.slice(5)}-hand-${name}.png` });
  if (only === 'rest') continue;
  await page.evaluate(() => window.__grips.look(0.7));
  await shot('up', left, 4);
  await page.evaluate(() => window.__grips.drive({ speed: 3, pitch: 0 }, 0, 45));
  await shot('walk', frontLeft, 10);
  await page.evaluate(() => window.__grips.look(0));
  await page.evaluate(([a]) => window.__grips.head(a, 4, Math.PI / 2 - 0.05), [left]);
  // A strike at its furthest (0.13 s in).
  await page.evaluate(async () => { window.__grips.anim().trigger('melee'); let n = 0; await new Promise((ok) => { const f = () => (++n >= 4 ? ((window.__hold = true), ok()) : requestAnimationFrame(f)); requestAnimationFrame(f); }); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${look.slice(5)}-strike-${name}.png` });
  console.log(look, name);
}
await browser.close();
