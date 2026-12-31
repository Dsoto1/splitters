// cells.mjs <high|low> <views name:az:el:D,…> <id>…  → cells/<id>-<name>-<G>.png ; D in radii, or metres with an m (then the middle is cut out and enlarged)
import { chromium } from 'playwright'; import { createRequire } from 'node:module';
const sharp = createRequire(import.meta.url)('sharp'); const [G, vs, ...ids] = process.argv.slice(2); const S = (process.env.OUT ?? '.') + '/'; const [W, H] = [420, 280];
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: W * 2, height: H * 2 } }); p.on('pageerror', (e) => console.error('page:', e.message)); p.setDefaultTimeout(200000); await p.addInitScript((g) => localStorage.setItem('tiletrigger.graphics', g), G);
await p.goto(process.env.BASE + '/?mode=lineup&test=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__lineup, null, { polling: 300 });
for (const id of ids) { const q = (await p.evaluate((i) => window.__lineup.show([i], 'eye'), id)).props[0]; await p.evaluate(() => (document.getElementById('lineup-labels').style.display = 'none')); const [sx, sy, sz] = q.size, R = Math.hypot(sx, sy, sz) / 2;
  for (const v of vs.split(',')) { const [n, az, el, d] = v.split(':'); const far = d.endsWith('m'); const D = far ? +d.slice(0, -1) : +d * R; const a = +az * Math.PI / 180, e = +el * Math.PI / 180; const T = [q.at, sy / 2, 0]; const F = [T[0] - Math.sin(a) * Math.cos(e) * D, Math.max(.15, T[1] + Math.sin(e) * D), Math.cos(a) * Math.cos(e) * D];
    await p.evaluate(([f, t]) => window.__lineup.view(f, t, { bare: true }), [F, T]); let im = sharp(await p.screenshot());
    if (far) { const h = Math.min(H * 2, Math.max(40, Math.round((2.2 * R / D) * H * 2))); const w = Math.round(h * 1.5); im = im.extract({ left: Math.round(W - w / 2), top: Math.round(H - h / 2), width: w, height: h }).resize(W, H, { kernel: 'cubic' }); } else { const h = Math.round(H * 2 * (id.includes('crane') ? .8 : .62)), w = Math.round(h * 1.5); im = im.extract({ left: Math.round(W - w / 2), top: Math.round(H - h / 2), width: w, height: h }).resize(W, H); }
    await im.png().toFile(`${S}${id}-${n}-${G}.png`); } console.log(id, G); }
await b.close();
