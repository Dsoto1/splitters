// CL01 on integrated main, in a real MapMaker page. BASE = a served build of main.
import { createRequire } from 'module'; const require = createRequire('/home/user/splitters/package.json'); const { chromium } = require('playwright');
import fs from 'fs'; import os from 'os'; import path from 'path';
const BASE = process.env.BASE; const results = []; const ok = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name} :: ${JSON.stringify(detail).slice(0, 400)}`); };
const T = 60000; const dialogLeftOpen = [];
async function open(ctx) {
  const page = await ctx.newPage();
  page.on('dialog', (d) => d.accept().catch(() => {}));
  page.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await page.goto(`${BASE}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  return page;
}
async function newMap(page) {
  if ((await page.getAttribute('#ed-file-btn', 'aria-expanded')) !== 'true') await page.click('#ed-file-btn');
  await page.click('#ed-new');
  await page.click('#ed-new-sizes [data-size="0"]');
  await page.selectOption('#ed-new-start', 'empty');
  await page.click('#ed-new-create');
  await page.waitForFunction(() => !window.__editor.doc.terrain, null, { timeout: T });
  await page.evaluate(() => { const ed = window.__editor; const doc = structuredClone(ed.doc); doc.classicStructure.tiles = [{ id: 'tile_starter', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }, { id: 'tile_two', tile: 'core.room', x: 8, y: 0, z: 0, rotation: 0 }]; ed.saving.replaceDocument(doc); });
}
const toast = (page) => page.evaluate(() => document.getElementById('ed-toast')?.textContent ?? '');
const clearToast = (page) => page.evaluate(() => { const t = document.getElementById('ed-toast'); if (t) t.textContent = ''; });
const pieces = (page) => page.evaluate(() => localStorage.getItem('cs.setpieces') ?? '[]');
const looks = (page) => page.evaluate(() => localStorage.getItem('cs.looks') ?? '[]');
const ids = (s, k) => JSON.parse(s).map((e) => e[k].id);
async function savePiece(page, name) {
  await clearToast(page);
  await page.evaluate(() => window.__editor.setSelection({ tiles: ['tile_starter', 'tile_two'], entities: [], setPieces: [] }));
  await page.waitForSelector('#ed-insp-save-piece', { timeout: T });
  await page.click('#ed-insp-save-piece');
  await page.fill('#ed-sp-save-name', name);
  await page.dispatchEvent('#ed-sp-save-name', 'input');
  await page.click('#ed-sp-save-ok');
  await page.waitForTimeout(800);
  const t = await toast(page);
  const open = await page.evaluate(() => document.getElementById('ed-sp-save-dialog')?.open ?? false);
  if (open) { dialogLeftOpen.push(name); await page.evaluate(() => document.getElementById('ed-sp-save-dialog').close()); }
  return t;
}
async function saveStyle(page, name) {
  await clearToast(page);
  await page.evaluate(() => {
    const ed = window.__editor;
    if (!(ed.doc.setPieces ?? []).some((p) => p.id === 'cage')) ed.history.execute('Place', { kind: 'addSetPieces', setPieces: [{ id: 'cage', piece: 'setpiece.cage_block', x: 2, y: -3, z: 0, rotation: 0, mirror: false }] });
    ed.showPane('setpieces');
    ed.setSelection({ tiles: [], entities: [], setPieces: ['cage'] });
  });
  await page.waitForSelector('#ed-inspector select[data-role="paving"]', { timeout: T });
  await page.selectOption('#ed-inspector select[data-role="paving"]', 'core.pbr_brick_old');
  await page.click('#ed-sp-save-look');
  await page.waitForFunction(() => document.getElementById('ed-look-dialog').open, null, { timeout: T });
  await page.fill('#ed-look-name', name);
  await page.click('#ed-look-ok');
  await page.waitForTimeout(800);
  const t = await toast(page);
  const open = await page.evaluate(() => document.getElementById('ed-look-dialog')?.open ?? false);
  if (open) { dialogLeftOpen.push(name); await page.evaluate(() => document.getElementById('ed-look-dialog').close()); }
  return t;
}
const pick = async (page, id) => { await page.evaluate((id) => { window.__editor.showPane('setpieces'); const el = document.querySelector(`#ed-setpieces [data-tool="setpiece:${id}"]`); el.scrollIntoView({ block: 'center' }); el.click(); }, id); await page.waitForTimeout(400); };
const myPieceButtons = (page) => page.evaluate(() => document.querySelectorAll('#ed-setpieces [data-tool^="setpiece:local."]').length);
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
  const oldTab = await open(ctx); await newMap(oldTab); // opened before anything is saved
  const page = await open(ctx);
  await page.evaluate(() => { localStorage.removeItem('cs.setpieces'); localStorage.removeItem('cs.looks'); });
  await newMap(page);
  // ---- Set pieces: one through the UI, then 63 more of the same shape (as the app wrote it), reload.
  const t1 = await savePiece(page, 'Piece 01');
  const one = JSON.parse(await pieces(page));
  ok('a piece saves through Save as set piece', one.length === 1 && one[0].def.id === 'local.piece_01', { toast: t1, ids: ids(await pieces(page), 'def') });
  await page.evaluate((proto) => {
    const list = JSON.parse(localStorage.getItem('cs.setpieces'));
    for (let i = 2; i <= 64; i++) { const e = structuredClone(proto); const n = String(i).padStart(2, '0'); e.def.id = `local.piece_${n}`; e.def.displayName = `Piece ${n}`; list.push(e); }
    localStorage.setItem('cs.setpieces', JSON.stringify(list));
  }, one[0]);
  await page.reload(); await page.waitForFunction(() => window.__editor, null, { timeout: 180000 }); await newMap(page);
  const full = await pieces(page);
  ok('My set pieces holds 64 after a reload', JSON.parse(full).length === 64, { stored: JSON.parse(full).length, buttons: await myPieceButtons(page) });
  // 65th refused, nothing evicted (bytes).
  const t65 = await savePiece(page, 'Overflow');
  ok('a 65th set piece is refused with the message, storage byte-identical', /My set pieces is full \(64\)/.test(t65) && (await pieces(page)) === full, { toast: t65 });
  // Save as set piece with an existing name makes a new id (freeLocalId): a 65th, refused. Shown, not assumed.
  const tSame = await savePiece(page, 'Piece 01');
  ok('Save as set piece under an existing name is a new piece (a new id), so it is refused too', /full \(64\)/.test(tSame) && (await pieces(page)) === full, { toast: tSame });
  // An update of a piece already there (Import of a file carrying its id) saves at capacity.
  const dirU = fs.mkdtempSync(path.join(os.tmpdir(), 'cl01u-'));
  const fU = path.join(dirU, 'update.json'); fs.writeFileSync(fU, JSON.stringify({ ...one[0].def, id: 'local.piece_05', displayName: 'Piece 05 renamed' }));
  await clearToast(page); await page.setInputFiles('#ed-sp-import-file', fU); await page.waitForTimeout(1200);
  const tUp = await toast(page);
  const afterUp = await pieces(page);
  const p05 = JSON.parse(afterUp).find((e) => e.def.id === 'local.piece_05');
  ok('an update of a piece already in a full library saves (Import of its id): 64 kept, same ids, renamed', JSON.parse(afterUp).length === 64 && ids(afterUp, 'def').sort().join() === ids(full, 'def').sort().join() && ids(afterUp, 'def')[0] === 'local.piece_05' && p05?.def.displayName === 'Piece 05 renamed' && /Imported 1 of 1/.test(tUp), { toast: tUp });
  const snapshot = afterUp;
  // Old tab (opened before the fill, its list empty): its save is refused too, nothing evicted.
  const tOld = await savePiece(oldTab, 'Old tab piece');
  ok('an old tab saving a new piece is refused, storage unchanged', /full \(64\)/.test(tOld) && (await pieces(page)) === snapshot, { toast: tOld });
  // Import one new into a full library.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cl01-'));
  const def = (id, name) => ({ ...one[0].def, id, displayName: name });
  const f1 = path.join(dir, 'one.json'); fs.writeFileSync(f1, JSON.stringify(def('local.import_a', 'Import A')));
  await clearToast(page); await page.setInputFiles('#ed-sp-import-file', f1); await page.waitForTimeout(1200);
  const tI1 = await toast(page);
  ok('Import of one new piece into a full library says it did not fit, storage unchanged', /didn.t fit/.test(tI1) && (await pieces(page)) === snapshot, { toast: tI1 });
  // A fresh page: all 64 intact, byte for byte.
  const fresh = await open(ctx);
  ok('a fresh page reads all 64, byte-identical', (await pieces(fresh)) === snapshot, { n: JSON.parse(await pieces(fresh)).length });
  await newMap(fresh);
  ok('the fresh page lists 64 in My set pieces', (await myPieceButtons(fresh)) === 64, { buttons: await myPieceButtons(fresh) });
  // Delete one through the UI, then save again.
  await pick(fresh, 'local.piece_64');
  await fresh.waitForSelector('#ed-sp-delete', { timeout: T });
  await fresh.click('#ed-sp-delete');
  await fresh.waitForTimeout(600);
  const after63 = JSON.parse(await pieces(fresh));
  ok('Delete removes exactly that piece (63 left, the rest unchanged)', after63.length === 63 && !after63.some((e) => e.def.id === 'local.piece_64') && JSON.stringify(after63) === JSON.stringify(JSON.parse(snapshot).filter((e) => e.def.id !== 'local.piece_64')), { n: after63.length });
  // Import 3 new into 63: 1 saved, 2 didn't fit.
  const f3 = path.join(dir, 'three.json'); fs.writeFileSync(f3, JSON.stringify({ pieces: [def('local.import_b', 'Import B'), def('local.import_c', 'Import C'), def('local.import_d', 'Import D')] }));
  await clearToast(fresh); await fresh.setInputFiles('#ed-sp-import-file', f3); await fresh.waitForTimeout(1200);
  const tI3 = await toast(fresh); const afterI3 = JSON.parse(await pieces(fresh));
  ok('Import of 3 into 63 saves 1 and says 2 did not fit', /Imported 1 of 3/.test(tI3) && /2 didn.t fit/.test(tI3) && afterI3.length === 64 && afterI3.filter((e) => e.def.id.startsWith('local.import_')).length === 1, { toast: tI3, n: afterI3.length });
  // Delete one and save one through the UI, reload, all intact.
  await pick(fresh, 'local.piece_63'); await fresh.waitForSelector('#ed-sp-delete', { timeout: T }); await fresh.click('#ed-sp-delete'); await fresh.waitForTimeout(600);
  const tNew = await savePiece(fresh, 'New after delete');
  const final = await pieces(fresh);
  await fresh.reload(); await fresh.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  ok('after a delete a new piece saves, and a reload reads the same 64 bytes', JSON.parse(final).length === 64 && ids(final, 'def').includes('local.new_after_delete') && (await pieces(fresh)) === final, { toast: tNew });
  // Quota: with 63, fill the browser's storage, then save a new piece: refused, nothing lost.
  await fresh.evaluate(() => { const l = JSON.parse(localStorage.getItem('cs.setpieces')); l.pop(); localStorage.setItem('cs.setpieces', JSON.stringify(l)); });
  await newMap(fresh);
  const before = await pieces(fresh);
  const filled = await fresh.evaluate(() => { let n = 0; for (const size of [262144, 16384, 1024, 64, 4, 1]) { const chunk = 'x'.repeat(size); for (;;) { try { localStorage.setItem(`cl01_${n++}`, chunk); } catch { break; } } } let probe = true; try { localStorage.setItem('cl01_probe', 'x'); } catch { probe = false; } return { keys: n, roomForOneChar: probe }; });
  const tQ = await savePiece(fresh, 'Quota piece');
  const atQuota = await pieces(fresh);
  await fresh.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('cl01_')) localStorage.removeItem(k); });
  ok('at the browser quota a save is refused with a message and nothing is lost', /Could not save/.test(tQ) && atQuota === before, { toast: tQ, filled });
  // ---- Styles: one through the UI, 63 more, reload; 65th refused; delete; save.
  const ts1 = await saveStyle(page, 'Style 01');
  const l1 = JSON.parse(await looks(page));
  ok('a style saves through Save as my style', l1.length === 1, { toast: ts1, ids: ids(await looks(page), 'look') });
  await page.evaluate((proto) => {
    const list = JSON.parse(localStorage.getItem('cs.looks'));
    for (let i = 2; i <= 64; i++) { const e = structuredClone(proto); const n = String(i).padStart(2, '0'); e.look.id = `my_style_${n}`; e.look.displayName = `Style ${n}`; list.push(e); }
    localStorage.setItem('cs.looks', JSON.stringify(list));
  }, l1[0]);
  await page.reload(); await page.waitForFunction(() => window.__editor, null, { timeout: 180000 }); await newMap(page);
  const lfull = await looks(page);
  const ts65 = await saveStyle(page, 'Overflow style');
  ok('a 65th style is refused with the message, storage byte-identical', /My styles is full \(64\)/.test(ts65) && (await looks(page)) === lfull, { toast: ts65, n: JSON.parse(lfull).length });
  const freshL = await open(ctx);
  ok('a fresh page reads all 64 styles, byte-identical', (await looks(freshL)) === lfull, {});
  await freshL.evaluate(() => window.__editor.pieces.deleteMyLook('my_style_64'));
  const l63 = JSON.parse(await looks(freshL));
  await newMap(freshL);
  const tsN = await saveStyle(freshL, 'Style after delete');
  const lfinal = await looks(freshL);
  await freshL.reload(); await freshL.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  ok('deleting a style frees a place; a new one saves; a reload reads it all', l63.length === 63 && JSON.parse(lfinal).length === 64 && (await looks(freshL)) === lfinal, { toast: tsN });
  fs.writeFileSync(process.env.OUT ?? path.join(os.tmpdir(), 'cl01verify.json'), JSON.stringify(results, null, 1));
  console.log('dialogs left open after Save (name kept):', dialogLeftOpen.join(', '));
  console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`);
  await b.close();
})().catch((e) => { console.log('SCRIPT ERROR', e.message); process.exit(1); });
