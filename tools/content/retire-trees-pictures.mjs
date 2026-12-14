// Before/after pictures of the retired Meshy plants (owner, 2026-12-13: "retire the trees, make in house banana plant"):
// each Meshy plant and the species it plays as (editor/natureSwap.ts), in the environment lab (tools/envLab.ts, its
// LINEUP6 and the "before" set), with the game's environment materials: a sheet per plant with a view from 1.5 m, one
// from 1.5 m on the other side and one from 20 m.
//
//   pnpm --filter @tiletrigger/client exec vite --port 4893     (or a built client served)
//   node tools/content/retire-trees-pictures.mjs http://127.0.0.1:4893 <out dir>
//
// ONLY=oak,banana makes just those. CHROMIUM=<path> uses that browser. LOD=<n> forces a level of detail (default: by distance, as in play).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const base = process.argv[2] ?? 'http://127.0.0.1:4893';
const out = resolve(process.argv[3] ?? join(ROOT, 'docs/pictures'));
const BEFORE_X = 90;
// [name, old prop, species label, x, z, close look-at height, height]
const PLANTS = [
  ['oak', 'prop.mn_oak', 'Oak (env.broadleaf.oak, ×0.8)', -14, -36, 2.2, 7],
  ['birch', 'prop.mn_birch', 'Silver Birch (env.broadleaf.birch, ×0.9)', -4, -36, 2.4, 9.8],
  ['fir', 'prop.mn_fir', 'Spruce (env.conifer.spruce, ×0.98)', 4, -36, 2.2, 8.6],
  ['banana', 'prop.mn_banana', 'Banana Plant (env.palm.banana, green)', 11, -38, 1.5, 3.2],
];

mkdirSync(out, { recursive: true });
const W = 960;
const H = 540;
const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.error('page:', e.message));
await page.goto(`${base}/?envlab&test=1&view=meshy-trees`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__envlab?.ready, null, { timeout: 300_000, polling: 500 });
await page.evaluate(() => (document.getElementById('envlab-panel').style.display = 'none'));
if (process.env.LOD) await page.evaluate((lod) => window.__envlab.set({ lod }), Number(process.env.LOD));

async function shot(from, to) {
  await page.evaluate(
    async ([f, t]) => {
      const cam = window.__envlab.scene.activeCamera;
      cam.position.set(f[0], f[1], f[2]);
      cam.setTarget(cam.position.clone().set(t[0], t[1], t[2]));
      await window.__envlab.set({});
    },
    [from, to],
  );
  const n = await page.evaluate(() => window.__envlab.frames());
  await page.waitForFunction((n) => window.__envlab.frames() > n + 3, n);
  return page.screenshot({ type: 'png' });
}

/** Three views of the plant standing at (x, z): 1.5 m from the south, 1.5 m from the north-east, 20 m. */
async function views(x, z, look, height) {
  const eye = 1.6;
  const r = height > 4 ? 1.5 + 0.3 : 1.5;
  return [
    await shot([x + 0.3, eye, z - r], [x, look, z]),
    await shot([x + r * 0.75, eye, z + r * 0.7], [x, look + 0.4, z]),
    await shot([x - 6, 1.8, z - 19], [x, height * 0.45, z]),
  ];
}

const label = (s, w) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="28"><rect width="100%" height="100%" fill="#15181d"/><text x="10" y="19" font-family="sans-serif" font-size="15" font-weight="600" fill="#e8e8e8">${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`);

const TW = 480;
const TH = 270;
const names = ['1.5 m', '1.5 m, other side', '20 m'];
for (const [name, old, species, x, z, look, height] of PLANTS.filter((p) => !process.env.ONLY || process.env.ONLY.split(',').includes(p[0]))) {
  const rows = [
    { title: `before: ${old} (Meshy community)`, pics: await views(x + BEFORE_X, z, look, height) },
    { title: `after: ${species}`, pics: await views(x, z, look, height) },
  ];
  const layers = [];
  let y = 0;
  for (const row of rows) {
    layers.push({ input: label(`${row.title}   |   ${names.join('   |   ')}`, TW * 3), top: y, left: 0 });
    y += 28;
    for (const [i, pic] of row.pics.entries()) layers.push({ input: await sharp(pic).resize(TW, TH).toBuffer(), top: y, left: i * TW });
    y += TH;
  }
  const sheet = await sharp({ create: { width: TW * 3, height: y, channels: 3, background: '#15181d' } }).composite(layers).jpeg({ quality: 80 }).toBuffer();
  const file = `retire-trees-${name}.jpg`;
  writeFileSync(join(out, file), sheet);
  if (process.env.CLOSE) for (const [i, row] of rows.entries()) writeFileSync(join(out, `${file.replace('.jpg', '')}-${i ? 'after' : 'before'}-close.png`), row.pics[0]);
  console.log(`${file}: ${sheet.length} B`);
}
// The banana's three looks side by side, from 5 m.
const looks = await shot([15, 1.7, -44.5], [15, 1.4, -38]);
writeFileSync(join(out, 'retire-trees-banana-looks.jpg'), await sharp(looks).jpeg({ quality: 82 }).toBuffer());
console.log('retire-trees-banana-looks.jpg');
await browser.close();
