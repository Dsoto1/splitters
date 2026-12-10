// Attachment pictures (docs/ATTACHMENTS_FIT.md): every gun with every sight, muzzle, grip, side-rail piece and magazine
// it can take, drawn by the game's own code on the sight sheet (`?mode=sights`, tools/sightSheet.ts `attach`), first
// person aimed and from the side, top and rear, at 2x; one contact sheet per gun.
//
//   pnpm --filter @tiletrigger/client exec vite --port 4871      (or a vite preview of a build)
//   node tools/content/attach-pictures.mjs http://127.0.0.1:4871 <out dir> [prefix]
//
// Writes <out>/<prefix>-<gun>.jpg (default prefix attach-audit). ONLY=<weapon ids> for some guns; SLOTS=sight,muzzle,...
// for some slots; TILE=<css px width> (default 300). MAGS=1 instead: one sheet, <prefix>-magazines.jpg, every gun that
// takes the extended magazine bare | with it, close on the magazine from the side, whole from the side, and at the hip.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://127.0.0.1:4871';
const out = resolve(process.argv[3] ?? 'docs/pictures');
const prefix = process.argv[4] ?? 'attach-audit';
const only = process.env.ONLY?.split(',').filter(Boolean);
const slotsOnly = process.env.SLOTS?.split(',').filter(Boolean);
const W = Number(process.env.TILE) || 300;
const H = Math.round(W * 0.62);
const SCALE = 2;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${base}/?mode=sights&test=1`, { waitUntil: 'domcontentloaded', timeout: 600_000 });
await page.waitForFunction(() => window.__sights, null, { timeout: 300_000 });
await page.evaluate(() => window.__sights.marks(false, false));

/** Every gun and what it can take: its sights (built housings and scopes of our own) and its attachment slots. */
const guns = await page.evaluate(() => window.__sights.attachPlan());

const label = (text) => Buffer.from(`<svg width="${W * SCALE}" height="${26 * SCALE}"><rect width="100%" height="100%" fill="#000" fill-opacity="0.55"/><text x="8" y="${18 * SCALE}" font-family="sans-serif" font-size="${14 * SCALE}" fill="#fff">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`);

async function shot(text) {
  const png = await page.screenshot({ type: 'png' });
  return sharp(png).composite([{ input: label(text), top: 0, left: 0 }]).png().toBuffer();
}

if (process.env.MAGS) {
  const rows = [];
  for (const g of guns) {
    if (!g.slots.magazine || (only && !only.includes(g.id))) continue;
    const at = g.at.magazine;
    const tiles = [];
    for (const view of ['close', 'side', 'hip']) {
      for (const [name, attach] of [['bare', undefined], ['extended magazine', { magazine: g.slots.magazine[0] }]]) {
        await page.evaluate(([id, o]) => window.__sights.show(id, o), [g.id, { ads: view === 'hip' ? 0 : 1, ...(g.irons ? { optic: 'irons' } : {}), ...(attach ? { attach } : {}) }]);
        if (view === 'hip') await page.evaluate(() => window.__sights.inspect(null));
        else await page.evaluate(([f]) => window.__sights.inspect('side', f), [view === 'close' ? { focus: [at[0], at[1] - 0.12, at[2]], span: 0.4 } : undefined]);
        tiles.push(await shot(`${g.name} · ${name} · ${view === 'close' ? 'magazine (close)' : view}`));
      }
    }
    await page.evaluate(() => window.__sights.inspect(null));
    rows.push(tiles);
  }
  const tw = W * SCALE;
  const th = H * SCALE;
  const cols = Math.max(...rows.map((r) => r.length));
  const file = join(out, `${prefix}-magazines.jpg`);
  await sharp({ create: { width: cols * tw, height: rows.length * th, channels: 3, background: '#222' } }).composite(rows.flatMap((r, i) => r.map((t, j) => ({ input: t, top: i * th, left: j * tw })))).jpeg({ quality: 70 }).toFile(file);
  console.log(`${file}: ${rows.length} guns`);
  await browser.close();
  process.exit(0);
}

for (const g of guns) {
  if (only && !only.includes(g.id)) continue;
  const rows = [];
  const t0 = Date.now();
  // Bare gun first, then each attachment alone (sights aimed too).
  const configs = [{ name: 'bare', opts: {}, focus: g.mount ?? g.at.magazine ?? null }];
  for (const k of g.sights) if (!slotsOnly || slotsOnly.includes('sight')) configs.push({ name: k, slot: 'sight', opts: { optic: k }, aimed: true, focus: [g.mount[0], g.mount[1] + 0.03, g.mount[2]] });
  for (const [slot, kinds] of Object.entries(g.slots)) {
    if (slotsOnly && !slotsOnly.includes(slot)) continue;
    for (const k of kinds) configs.push({ name: `${slot} ${k}`, slot, opts: { optic: g.irons ? 'irons' : undefined, attach: { [slot]: k } }, focus: g.at[slot] });
  }
  for (const c of configs) {
    const tiles = [];
    const opts = { ads: 1, ...Object.fromEntries(Object.entries(c.opts).filter(([, v]) => v !== undefined)) };
    await page.evaluate(([id, o]) => window.__sights.show(id, o), [g.id, opts]);
    if (c.aimed) {
      await page.evaluate(() => window.__sights.inspect(null));
      tiles.push(await shot(`${g.name} · ${c.name} · aimed`));
    }
    await page.evaluate(() => window.__sights.inspect('side'));
    tiles.push(await shot(`${g.name} · ${c.name} · side`));
    // Close views on the attachment: from the side, from above, and along the barrel (from behind for a sight, from
    // ahead for a muzzle device; the whole gun from ahead for what hangs under or beside it).
    const along = c.slot === 'muzzle' ? ['front', true] : c.slot && c.slot !== 'sight' ? ['front', false] : ['rear', true];
    for (const [v, close] of [['side', true], ['top', true], along]) {
      const focus = close && c.focus ? { focus: c.focus, span: 0.22 } : undefined;
      await page.evaluate(([view, f]) => window.__sights.inspect(view, f), [v, focus]);
      tiles.push(await shot(`${g.name} · ${c.name} · ${v}${focus ? ' (close)' : ''}`));
    }
    await page.evaluate(() => window.__sights.inspect(null));
    rows.push(tiles);
  }
  const cols = Math.max(...rows.map((r) => r.length));
  const tw = W * SCALE;
  const th = H * SCALE;
  const sheet = sharp({ create: { width: cols * tw, height: rows.length * th, channels: 3, background: '#222' } }).composite(rows.flatMap((r, i) => r.map((t, j) => ({ input: t, top: i * th, left: (cols - r.length + j) * tw }))));
  const file = join(out, `${prefix}-${g.id.replace(/^core\./, '')}.jpg`);
  await sheet.jpeg({ quality: 62 }).toFile(file);
  console.log(`${file}: ${rows.length} rows, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
if (errors.length) console.error('page errors:', errors.slice(0, 5));
await browser.close();
