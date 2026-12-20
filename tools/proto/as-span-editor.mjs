// PROTO as-span (proto/as-span, never merged): the MapMaker walkthrough of docs/design/art/2026-12-20-as-span.md,
// in the real editor: import the study map, Change style on one span copy, paint one diamond "This surface only",
// undo, the accents option and a part's tick, save, reload and reopen, export and import the export. Prints one line
// per step (ok / FAIL and what the document says) and saves a few editor pictures.
//   pnpm build && (cd packages/client && pnpm exec vite preview --port 4893 --strictPort --host 127.0.0.1 &)
//   node tools/proto/as-span-editor.mjs --out <dir>
// What goes through the UI: the File menu, the import input, the style cards and a click in the view, the piece-scope
// select and a click in the view, Ctrl+Z, the inspector's option select and part tick, the save dialog, the Open
// dialog, the export download. What is set by script: the camera (focus), the Paint tool's material (as the e2e flows do).
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const base = a.base ?? 'http://127.0.0.1:4893', out = a.out ?? '/tmp/as-span-editor';
mkdirSync(out, { recursive: true });
const mapFile = fileURLToPath(new URL('../../maps/art01_study.json', import.meta.url));
const log = [];
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const say = (ok, step, detail) => { const line = `${ok ? 'ok  ' : 'FAIL'} ${step}${detail ? ' · ' + JSON.stringify(detail) : ''}`; log.push(line); console.log(line); };
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('dialog', (d) => { console.log('dialog', d.type(), d.message().slice(0, 120)); void d.accept(); });
const frames = (n = 3) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const fileItem = async (id) => { if ((await page.getAttribute('#ed-file-btn', 'aria-expanded')) !== 'true') await page.click('#ed-file-btn'); await page.click(`#${id}`); };
const piece = (id) => page.evaluate((id) => JSON.parse(JSON.stringify(window.__editor.doc.setPieces?.find((p) => p.id === id) ?? null)), id);
const undoLabel = () => page.evaluate(() => window.__editor.history.undoLabel);
const drawn = (id, i) => page.evaluate(([id, i]) => { const e = window.__editor.viewDoc.entities.find((x) => x.id === `sp_${id}_${i}`); return e ? `${e.material}${e.tint ? ' ' + e.tint : ''}` : null; }, [id, i]);
// Looks at the span of courtyard (cx, cz) from the approach, 12 m out and a little up.
const lookAtSpan = (cx, cz) => page.evaluate(([cx, cz]) => { const ed = window.__editor; ed.view.yaw = 0; ed.view.pitch = 0.05; ed.view.applyCamera(); ed.view.camera.position.set(cx, 5.5, cz + 1); }, [cx, cz]);
const project = (p) => page.evaluate((p) => window.__editor.view.project(p), p);
const hoverAt = async (p) => { const q = await project(p); await page.mouse.move(q.x, q.y); await frames(4); return { q, line: (await page.textContent('#ed-target')) ?? '' }; };

await page.goto(`${base}/?mode=editor&test=1`);
await page.waitForFunction(() => window.__editor, null, { timeout: 600000 });

// 1. Import.
await page.setInputFiles('#ed-import-file', mapFile);
await page.waitForFunction(() => window.__editor.doc.setPieces?.length === 4, null, { timeout: 120000 }).catch(() => {});
const imported = await page.evaluate(() => ({ id: window.__editor.doc.metadata.id, name: window.__editor.doc.metadata.name, pieces: window.__editor.doc.setPieces?.map((p) => `${p.id}:${p.pack}`), defs: window.__editor.doc.setPieceDefs?.map((d) => d.id), drawnParts: window.__editor.viewDoc.entities.filter((e) => e.id.startsWith('sp_span_')).length }));
say(imported.pieces?.length === 4 && imported.drawnParts === 44, '1 import maps/art01_study.json (File → Import file…)', imported);

// 2. The inspector of one copy.
await page.evaluate(() => window.__editor.setSelection({ tiles: [], entities: [], setPieces: ['span_jc'] }));
await frames(4);
const insp = await page.evaluate(() => ({
  style: document.getElementById('ed-sp-insp-look')?.value,
  styles: document.querySelectorAll('#ed-sp-insp-look option').length,
  accents: document.getElementById('ed-sp-insp-opt-accents')?.value,
  parts: document.querySelectorAll('.ed-sp-parts input[type=checkbox]').length,
  roleSelects: [...document.querySelectorAll('#ed-inspector select')].map((s) => s.id || s.dataset.role || s.dataset.option || '?'),
}));
say(insp.style === 'jungle' && insp.accents === 'on' && insp.parts === 11, '2 select span_jc: inspector shows its style, the Accents option and 11 part ticks', insp);
await lookAtSpan(-32, -88);
await frames(8);
await page.screenshot({ path: `${out}/ed-0-imported-jc.png` });

// 3. Change style (Dress → Styles → Desert City card, click the copy).
await page.evaluate(() => window.__editor.setSelection({ tiles: [], entities: [], setPieces: [] }));
await page.click('#ed-modes [data-ws="props"]');
await page.click('#ed-pal-tabs [data-pane="paint"]');
await frames(3);
const card = await page.$('#ed-styles .style-btn[data-look="desert"]');
if (card) await card.click();
await frames(3);
const armed = await page.evaluate(() => ({ tool: window.__editor.tool, scope: document.getElementById('ed-style-scope')?.value }));
let h = await hoverAt({ x: -32 + 2.5, y: 3, z: -88 + 12.3 });
say(armed.tool.kind === 'style' && armed.tool.style === 'desert', '3a the Desert City card puts Change style in hand', { ...armed, hover: h.line.slice(0, 120) });
await page.mouse.click(h.q.x, h.q.y);
await frames(6);
let jc = await piece('span_jc');
say(jc.pack === 'desert' && jc.overrides?.paint?.['9']?.material === 'core.lapis' && (await undoLabel()) === 'Change style', '3b click on the copy: Desert City, the hand-painted diamond kept, one undo step', { pack: jc.pack, overrides: jc.overrides, undo: await undoLabel(), pier: await drawn('span_jc', 0), diamond9: await drawn('span_jc', 9), others: (await piece('span_dc')).pack });
await page.screenshot({ path: `${out}/ed-1-restyled-jc.png` });

// 4. Undo.
await page.keyboard.press('Control+z');
await frames(4);
jc = await piece('span_jc');
say(jc.pack === 'jungle' && (await drawn('span_jc', 0)) === 'core.carved_stone', '4 Ctrl+Z: back to Jungle Ruins', { pack: jc.pack, pier: await drawn('span_jc', 0) });

// 5. Override one accent: Paint (B), "This surface only", the left diamond.
await page.keyboard.press('Escape');
await page.keyboard.press('KeyB');
await frames(3);
await page.selectOption('#ed-piece-scope', 'part');
await page.evaluate(() => (window.__editor.paint.paintStyle = { material: 'core.temple_inlay', tint: null }));
await lookAtSpan(-32, -88);
await frames(6);
h = await hoverAt({ x: -32 - 1.5, y: 6.975, z: -88 + 12.3 - 0.08 });
await page.mouse.click(h.q.x, h.q.y);
await frames(6);
jc = await piece('span_jc');
say(jc.overrides?.paint?.['8']?.material === 'core.temple_inlay', '5 Paint, On a set piece: This surface only, click the left diamond: one part painted', { hover: h.line.slice(0, 160), paint: jc.overrides?.paint, undo: await undoLabel() });
// And the same click with "Across the piece" (what a designer gets by default) for the record.
await page.selectOption('#ed-piece-scope', 'piece');
await page.evaluate(() => (window.__editor.paint.paintStyle = { material: 'core.pbr_marble_black', tint: null }));
h = await hoverAt({ x: -32 + 1.5, y: 6.975, z: -88 + 12.3 - 0.08 });
await page.mouse.click(h.q.x, h.q.y);
await frames(6);
const across = await piece('span_jc');
say(true, '5b (record) the same click Across the piece on the right diamond', { hover: h.line.slice(0, 160), overrides: across.overrides, d8: await drawn('span_jc', 8), d9: await drawn('span_jc', 9), d10: await drawn('span_jc', 10), pier: await drawn('span_jc', 0) });
await page.keyboard.press('Control+z');
await frames(4);

// 6. Restyle again: both hand-painted diamonds stay.
await page.keyboard.press('Escape');
await page.click('#ed-pal-tabs [data-pane="paint"]').catch(() => {});
await (await page.$('#ed-styles .style-btn[data-look="desert"]'))?.click();
await frames(3);
h = await hoverAt({ x: -32 + 2.5, y: 3, z: -88 + 12.3 });
await page.mouse.click(h.q.x, h.q.y);
await frames(6);
jc = await piece('span_jc');
say(jc.pack === 'desert' && jc.overrides?.paint?.['8'] && jc.overrides?.paint?.['9'], '6 Change style again: both painted diamonds survive', { pack: jc.pack, paint: jc.overrides?.paint, d8: await drawn('span_jc', 8), d9: await drawn('span_jc', 9), d10: await drawn('span_jc', 10) });
await page.screenshot({ path: `${out}/ed-2-painted-restyled-jc.png` });

// 7. The accents group off (inspector option), back on; one part's tick.
await page.keyboard.press('KeyV');
await page.evaluate(() => window.__editor.setSelection({ tiles: [], entities: [], setPieces: ['span_jc'] }));
await frames(4);
await page.selectOption('#ed-sp-insp-opt-accents', 'off');
await frames(4);
jc = await piece('span_jc');
const off = await page.evaluate(() => window.__editor.viewDoc.entities.filter((e) => e.id.startsWith('sp_span_jc_')).length);
say(jc.overrides?.options?.accents === 'off' && off === 8, '7a Options → Accents: None removes the three diamonds (paint kept for when they return)', { options: jc.overrides?.options, paint: jc.overrides?.paint, parts: off, undo: await undoLabel() });
await page.screenshot({ path: `${out}/ed-3-accents-off-jc.png` });
await page.keyboard.press('Control+z');
await frames(4);
await page.evaluate(() => window.__editor.setSelection({ tiles: [], entities: [], setPieces: ['span_jc'] }));
await frames(4);
await page.click('.ed-sp-parts input[data-part="10"]');
await frames(4);
jc = await piece('span_jc');
say(JSON.stringify(jc.overrides?.hide) === '[10]', '7b untick part 10 in Parts: one diamond left out', { hide: jc.overrides?.hide, undo: await undoLabel() });
await page.keyboard.press('Control+z');
await frames(4);

// 8. Save (File → Save, named).
const before = await piece('span_jc');
await fileItem('ed-save');
const asked = await page.waitForSelector('#ed-save-dialog[open], #ed-ask-dialog[open]', { timeout: 10000 }).then((e) => e.getAttribute('id')).catch(() => null);
let askInfo = null;
if (asked === 'ed-save-dialog') { await page.fill('#ed-save-name', 'AS span study'); await page.click('#ed-save-ok'); }
else if (asked === 'ed-ask-dialog') {
  askInfo = await page.evaluate(() => ({ title: document.getElementById('ed-ask-title').textContent, buttons: [1, 2, 3].map((i) => document.getElementById(`ed-ask-${i}`)).filter((b) => !b.hidden).map((b) => b.textContent) }));
  await page.click('#ed-ask-1');
  if (await page.waitForSelector('#ed-save-dialog[open]', { timeout: 3000 }).then(() => true, () => false)) { await page.fill('#ed-save-name', 'AS span study'); await page.click('#ed-save-ok'); }
}
const clean = await page.waitForFunction(() => !document.getElementById('ed-dirty').classList.contains('on'), null, { timeout: 20000 }).then(() => true, () => false);
const savedId = await page.evaluate(() => window.__editor.doc.metadata.id);
say(clean, '8 File → Save: saved in this browser', { asked, askInfo, savedId, name: await page.evaluate(() => window.__editor.doc.metadata.name) });

// 9. Reload, File → Open…, the saved map.
await page.reload();
await page.waitForFunction(() => window.__editor, null, { timeout: 600000 });
await frames(5);
const afterReload = await page.evaluate(() => ({ id: window.__editor.doc.metadata.id, pieces: window.__editor.doc.setPieces?.length ?? 0 }));
await fileItem('ed-open');
await page.waitForSelector('#ed-open-dialog[open]', { timeout: 10000 });
const rows = await page.$$eval('#ed-library li button:first-of-type', (bs) => bs.map((b) => b.textContent));
const row = await page.$(`#ed-library li:not(.draft) button:first-of-type:has-text("AS span study")`);
if (row) await row.click();
await page.waitForFunction(() => window.__editor.doc.setPieces?.length === 4, null, { timeout: 60000 }).catch(() => {});
await frames(5);
const reopened = await piece('span_jc');
const reopenedName = await page.evaluate(() => `${window.__editor.doc.metadata.name}`);
say(canon(reopened) === canon(before) && reopenedName === 'AS span study', '9 reload, File → Open…, the saved map: span_jc as saved', { afterReload, rows: rows.slice(0, 2), reopenedName, reopened });

// 10. Export, then import the export.
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), fileItem('ed-export')]);
const exported = `${out}/exported.json`;
await dl.saveAs(exported);
const ex = JSON.parse(readFileSync(exported, 'utf8'));
await page.setInputFiles('#ed-import-file', exported);
await frames(10);
await page.waitForSelector('#ed-ask-dialog[open]', { timeout: 3000 }).then(async () => { console.log('import asked', await page.textContent('#ed-ask-title')); await page.click('#ed-ask-1'); }).catch(() => {});
await page.waitForFunction(() => window.__editor.doc.setPieces?.length === 4, null, { timeout: 60000 }).catch(() => {});
const again = await piece('span_jc');
say(canon(again) === canon(before) && ex.setPieceDefs?.[0]?.options?.length === 1, '10 File → Export file, then Import file… the export: the same placement and the definition with its option', { formatVersion: ex.formatVersion, defs: ex.setPieceDefs?.map((d) => d.id), parts: ex.setPieceDefs?.[0]?.parts?.length, again });
writeFileSync(`${out}/walkthrough.txt`, log.join('\n') + '\n');
await browser.close();
