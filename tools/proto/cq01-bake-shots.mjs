// CQ01 study (proto/cq01-balam only; never merges): matched close-ups of a character's body built different ways
// (the shipped file, and rebakes from tools/content/prepare-meshy-characters.mjs with CQ01_OUT /
// CQ01_HEAD_DENSITY), on the grip page (`?mode=grips`: the game's renderer and animator), the variant's GLB served in
// place of the shipped one (Playwright route). Views: the face (front and three-quarter), the torso from the front,
// the left forearm and hand, and the head at 6 m in the game's field of view (a crop at the size players see it).
//
//   node tools/proto/cq01-bake-shots.mjs http://127.0.0.1:4871 <out dir> shipped=- r25=<glb> r15=<glb> …
//   CQ_LOOK=core.aztecjaguar  CQ_FILE=meshy_aztecjaguar.glb  CHROMIUM=<browser>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const [base, out, ...variants] = process.argv.slice(2);
const LOOK = process.env.CQ_LOOK ?? 'core.aztecjaguar';
const FILE = process.env.CQ_FILE ?? 'meshy_aztecjaguar.glb';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const held = {};
for (const v of variants) {
  const [name, path] = v.split('=');
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
  if (path !== '-') {
    const body = readFileSync(path);
    await ctx.route(`**/characters/${FILE}*`, (route) => route.fulfill({ status: 200, contentType: 'model/gltf-binary', body }));
  }
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(`${base}/?mode=grips&test=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__grips, null, { timeout: 180_000 });
  await page.evaluate((l) => window.__grips.pose(l, 'core.knife', 'third'), LOOK);
  // Which maps the body holds (the grip page has no match, so no in-match 1024 cap: expected 2048 colour, 1024 normal).
  held[name] = await page.evaluate(() => {
    const maps = {};
    for (const m of window.__grips.anim()?.ch?.meshes ?? [])
      for (const sm of m.material?.subMaterials ?? [m.material])
        for (const slot of ['albedoTexture', 'bumpTexture']) {
          const t = sm?.[slot];
          if (t) maps[slot] = `${t.getSize().width}x${t.getSize().height}`;
        }
    return { maps, charTextures: window.__charTextures?.() ?? null };
  });
  const shot = async (view, crop) => {
    const png = await page.screenshot({ type: 'png' });
    const img = crop ? sharp(png).extract(crop) : sharp(png);
    await img.jpeg({ quality: 90 }).toFile(join(out, `bake-${view}-${name}.jpg`));
  };
  await page.evaluate(() => window.__grips.head(Math.PI / 2, 0.75));
  await shot('face-front');
  await page.evaluate(() => window.__grips.head(Math.PI / 2 - 0.7, 0.75));
  await shot('face-34');
  await page.evaluate(() => window.__grips.upper('front'));
  await shot('torso-front');
  await page.evaluate(() => window.__grips.closeUp('lowerarm_l', Math.PI / 2 + 0.6, 1.3, 0.45));
  await shot('forearm-l');
  await page.evaluate(() => window.__grips.closeUp('lowerarm_r', Math.PI / 2 - 0.6, 1.3, 0.45));
  await shot('forearm-r');
  await page.evaluate(() => window.__grips.body('front'));
  await shot('body-front');
  // At 6 m in the game's field of view: the middle of the frame, as large as on a 1080-line screen.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.__grips.head(Math.PI / 2, 6));
  await shot('head-6m', { left: 810, top: 390, width: 300, height: 300 });
  console.log(`${name}: done, maps ${JSON.stringify(held[name])}`);
  await ctx.close();
}
await browser.close();
writeFileSync(join(out, 'bake-maps.json'), JSON.stringify({ held, errors }, null, 1));
if (errors.length) console.log(`page errors: ${errors.slice(0, 5).join(' | ')}`);
