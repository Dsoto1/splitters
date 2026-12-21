// Before/after pictures of the crates and barriers (the Meshy downloads and the kit families that play them, through
// content/kitprops.json `aliases`), in the game's renderer (the prop lineup, tools/propLineup.ts): for each pair a
// sheet of a close-up of the long side from 1 m, each end from 1.5 m and a view from about 20 m. The containers'
// script (kit-container-pictures.mjs) with the crate and barrier aliases.
//
//   pnpm --filter @tiletrigger/client exec vite --port 4893     (or a built client served)
//   node tools/content/kit-crate-pictures.mjs http://127.0.0.1:4893 <out dir> [before|after|both]
//
// PAIRS=<old id>=<kit id#variant>,… picks the pairs (default: every crate and barrier alias). CHROMIUM=<path> uses that browser.
// CLOSE=1 also writes each close-up at full size.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const base = process.argv[2] ?? 'http://127.0.0.1:4893';
const out = resolve(process.argv[3] ?? join(ROOT, 'docs/pictures'));
const which = process.argv[4] ?? 'both';
const aliases = JSON.parse(readFileSync(join(ROOT, 'content/kitprops.json'), 'utf8')).aliases;
/** The Meshy crates and barriers the kit replaces (docs/PROP_QUALITY.md, "in-house rebuild"). */
const MESHY = ['cargo_wooden_crate', 'cargo_wooden_crate_cube', 'cargo_wooden_crate_low', 'cargo_crate_stack', 'cargo_army_crate', 'ww2_ammo_crate', 'jersey_barrier_hazard', 'hazard_block_barrier', 'plastic_road_barrier'].map((id) => `prop.${id}`);
const pairs = process.env.PAIRS
  ? process.env.PAIRS.split(',').map((p) => p.split('='))
  : Object.entries(aliases).filter(([from]) => MESHY.includes(from)).map(([from, a]) => [from, `${a.model}#${a.variant}`]);

mkdirSync(out, { recursive: true });
const W = 960;
const H = 540;
const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.error('page:', e.message));
await page.goto(`${base}/?mode=lineup&test=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__lineup, null, { timeout: 300_000, polling: 500 });

/** Three views of one prop: [close side, door end, far]. `doorEnd`: -1 or 1, the world x end its doors face. */
async function shots(id) {
  const r = await page.evaluate(async (id) => window.__lineup.show([id], 'eye'), id);
  await page.evaluate(() => (document.getElementById('lineup-labels').style.display = 'none'));
  const p = r.props[0];
  const [sx, sy, sz] = p.size;
  // Low props: look at their middle, not at a container's door height.
  const ty = Math.min(1.3, sy * 0.55);
  const ty2 = Math.min(1.25, sy * 0.5);
  const along = sx >= sz;
  const hx = sx / 2;
  const hz = sz / 2;
  const at = p.at;
  // Shown turned half a turn (facing the lineup's camera): model +x is world -x, model +z is world -z.
  const views = along
    ? [
        [[at + 0.4, 1.6, -hz - 1], [at - 0.2, ty, -hz]],
        [[at - hx - 1.5, 1.6, -0.3], [at - hx, ty2, 0]],
        [[at - 13, 1.8, -hz - 15], [at, ty2, 0]],
        [[at + hx + 1.5, 1.6, 0.3], [at + hx, ty2, 0]],
      ]
    : [
        [[at - hx - 1, 1.6, 0.4], [at - hx, ty, -0.2]],
        [[at - 0.3, 1.6, -hz - 1.5], [at, ty2, -hz]],
        [[at - 15, 1.8, -hz - 13], [at, ty2, 0]],
        [[at + 0.3, 1.6, hz + 1.5], [at, ty2, hz]],
      ];
  const pics = [];
  for (const [i, [from, to]] of views.entries()) {
    const bare = i !== 2;
    await page.evaluate(([f, t, bare]) => window.__lineup.view(f, t, { bare }), [from, to, bare]);
    pics.push(await page.screenshot({ type: 'png' }));
  }
  return pics;
}

const label = (s, w) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="28"><rect width="100%" height="100%" fill="#15181d"/><text x="10" y="19" font-family="sans-serif" font-size="15" font-weight="600" fill="#e8e8e8">${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`);

const TW = 480;
const TH = 270;
const names = ['1 m, long side', '1.5 m, one end', '20 m', '1.5 m, other end'];
for (const [from, to] of pairs) {
  const rows = [];
  if (which !== 'after') rows.push({ title: `before: ${from} (Meshy download)`, pics: await shots(from) });
  if (which !== 'before') rows.push({ title: `after: ${to} (kit, generated)`, pics: await shots(to) });
  const layers = [];
  let y = 0;
  for (const row of rows) {
    layers.push({ input: label(`${row.title}   |   ${names.join('   |   ')}`, TW * 4), top: y, left: 0 });
    y += 28;
    for (const [i, pic] of row.pics.entries()) layers.push({ input: await sharp(pic).resize(TW, TH).toBuffer(), top: y, left: i * TW });
    y += TH;
  }
  const sheet = await sharp({ create: { width: TW * 4, height: y, channels: 3, background: '#15181d' } }).composite(layers).jpeg({ quality: 78 }).toBuffer();
  const name = `kit-crates-${from.replace(/^prop\.(cargo_)?/, '').replace(/_/g, '-')}.jpg`;
  writeFileSync(join(out, name), sheet);
  // CLOSE=1: the full-size close-ups too, to judge sharpness at 1 m (for a scratch folder: not committed).
  if (process.env.CLOSE) for (const row of rows) writeFileSync(join(out, `${name.replace('.jpg', '')}-${row.title.split(':')[0]}-close.png`), row.pics[0]);
  console.log(`${name}: ${sheet.length} B`);
}
await browser.close();
