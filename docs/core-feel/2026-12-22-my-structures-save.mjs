// A structure that is also in My structures (34fe51501), saved and opened again on the real MapMaker page, and the same
// with a refused Save in the middle. BASE = the client's Vite dev server; each case a fresh context (a disposable profile).
// The edits go through the page's own commands with the library MapMaker's tools are handed (EditorApp.placeLib), and
// app.run; Save is Ctrl+S; the reads are a fresh page's.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE, SHARED = process.env.SHARED;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
let bad = 0;
const record = (n, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d ? `\n     ${d}` : ''}`); };
const HOOK = `(() => { window.__refuse = []; const tx = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (names, mode, ...rest) { const l = typeof names === 'string' ? [names] : [...names];
    if (mode === 'readwrite' && window.__refuse.some((n) => l.includes(n))) throw new DOMException('refused (harness)', 'QuotaExceededError'); return tx.call(this, names, mode, ...rest); }; })()`;
async function open(ctx, errors) {
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.addInitScript(HOOK); await page.goto(`${BASE}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 180000 });
  await page.evaluate(async (shared) => { window.__S = await import(shared); window.__L = await import('/src/localMaps.ts'); await window.__L.initLocalMaps(); }, SHARED);
  return page;
}
/** One change, by the tools' own command and library. */
const edit = (page, i) => page.evaluate((i) => {
  const e = window.__editor, S = window.__S, p = e.doc.setPieces.find((x) => x.piece === 'local.gatehouse');
  const bay = (dx) => [p.x * 2 + (p.bay?.[0] ?? 0) + dx, p.y * 2 + (p.bay?.[1] ?? 0)];
  const todo = [
    () => S.openingCommand(e.doc, { bay: bay(0), side: 'S' }, 0, 'window', false, e.placeLib),
    () => S.openingCommand(e.doc, { bay: bay(2), side: 'S' }, 0, 'window', false, e.placeLib),
    () => S.setRoofCommand(e.doc, p.id, 'gable', e.placeLib),
    () => S.openingCommand(e.doc, { bay: bay(0), side: 'W' }, 0, 'window', false, e.placeLib),
    () => S.openingCommand(e.doc, { bay: bay(2), side: 'E' }, 0, 'door', false, e.placeLib),
  ][i];
  const r = todo(); if ('error' in r) throw new Error(r.error);
  return e.run('Edit ' + i, r.command);
}, i);
/** Ctrl+S, as a maker: a map never saved asks its name first, and Save keeps it. */
async function save(page) {
  await page.evaluate(() => document.activeElement?.blur?.()); await page.keyboard.press('Control+s');
  // In the library already: no question.
  const known = await page.evaluate(() => window.__L.listLocalMaps().some((m) => m.id === window.__editor.doc.metadata.id));
  if (known) return;
  await page.waitForFunction(() => document.getElementById('ed-save-dialog').open, null, { timeout: 60000, polling: 200 });
  await page.evaluate(() => document.getElementById('ed-save-ok').click());
}
const WANT = JSON.stringify([['0,0:S', 'window'], ['0,0:W', 'window'], ['1,0:S', 'door'], ['2,0:E', 'door'], ['2,0:S', 'window']]);
const stateOf = (d) => { const b = d.setPieceDefs?.find((x) => x.id === 'local.gatehouse')?.building; const g = b?.storeys.find((s) => s.z === 0)?.edges ?? {}; return { edges: JSON.stringify(Object.entries(g).sort((a, c) => (a[0] < c[0] ? -1 : 1))), roof: b?.roof, copies: d.setPieces?.filter((p) => p.piece === 'local.gatehouse').length }; };
const docOf = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__editor.doc)));
const good = (s) => s.edges === WANT && s.roof === 'gable' && s.copies === 1;
async function run(refuse) {
  const name = refuse ? 'with a refused Save in the middle' : 'saved'; const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  const page = await open(ctx, errors);
  // Placed as MapMaker places one of your own structures: its version goes into the map with it, in one step.
  const seeded = await page.evaluate(async () => {
    const S = window.__S, e = window.__editor, St = await import('/src/editor/storage.ts');
    const def = { ...S.buildingDefinition('local.gatehouse', 'Gatehouse', { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'], edges: { '1,0:S': 'door' } }], rev: 2 }), category: 'My structures' };
    if (!St.saveSetPiece(def)) throw new Error('My structures full'); e.pieces.loadMyPieces();
    const own = e.pieces.myPieces.get('local.gatehouse'); if (!own) throw new Error('My structures did not take it');
    e.run('Rename', { kind: 'setMetadata', before: { name: e.doc.metadata.name }, after: { name: 'Gate town' } });
    const add = S.addSetPieceDefCommand(e.doc, own); if ('error' in add) throw new Error(add.error);
    let r; for (const [x, y] of [[0, 6], [6, 6], [-6, 6], [0, -8], [10, 0]]) { r = S.placeStructureCommand(S.applyCommand(e.doc, add), own, { x, y, rotation: 0, seat: { mode: 'free' }, ground: 'none', datum: 0 }, e.placeLib); if (!('error' in r)) break; }
    if ('error' in r) throw new Error('place: ' + r.error);
    e.run('Place Gatehouse', { kind: 'batch', commands: [add, r.command] });
    return { id: e.doc.metadata.id };
  });
  const libBefore = await page.evaluate(() => localStorage.getItem('cs.setpieces'));
  record(`${name}: placed from My structures, the map carries it`, (await docOf(page)).setPieceDefs?.some((d) => d.id === 'local.gatehouse') && (await docOf(page)).setPieces?.some((p) => p.piece === 'local.gatehouse'));
  for (let i = 0; i < 5; i++) {
    await edit(page, i);
    if (refuse && i === 2) {
      await page.evaluate(() => { window.__refuse = ['files']; }); await save(page); await page.waitForFunction(() => /^Not saved/.test(document.getElementById('ed-toast').textContent), null, { timeout: 60000, polling: 200 }).catch(() => {}); await page.waitForTimeout(3000);
      const r = await page.evaluate(async (id) => ({ toast: document.getElementById('ed-toast').textContent, dirty: window.__editor.saving.isDirty(), saved: !!(await window.__L.readLocalMap(id).catch(() => null)) }), seeded.id);
      record(`${name}: the Save is refused and says so`, !r.saved && r.dirty && !/New blank map/.test(r.toast) && /not saved|refused|couldn't save|could not save/i.test(r.toast), JSON.stringify(r));
      await page.evaluate(() => { window.__refuse = []; });
    }
  }
  const five = stateOf(await docOf(page)); record(`${name}: five edits, all there before Save`, good(five), good(five) ? '' : JSON.stringify(five));
  await save(page);
  await page.waitForFunction(async (id) => { const t = await window.__L.readLocalMap(id).catch(() => null); return !!t && t.includes('gable'); }, seeded.id, { timeout: 20000, polling: 300 }).catch(() => {});
  await page.evaluate(() => window.__editor.saving.draftWrites); await page.waitForTimeout(500);
  const file = stateOf(JSON.parse(await page.evaluate((id) => window.__L.readLocalMap(id), seeded.id))); record(`${name}: the saved file has all five`, good(file), good(file) ? '' : JSON.stringify(file));
  const said = await page.evaluate(() => ({ toast: document.getElementById('ed-toast').textContent, dirty: window.__editor.saving.isDirty() }));
  record(`${name}: the Save says it is saved, nothing left unsaved`, /^Saved "Gate town"/.test(said.toast) && !said.dirty, JSON.stringify(said));
  await page.close();
  const p2 = await open(ctx, errors); const opened = await p2.evaluate((id) => window.__editor.saving.openSaved(id, 'Gate town'), seeded.id);
  const again = stateOf(await docOf(p2)); record(`${name}: closed and opened again, everything there`, opened && good(again), good(again) ? '' : JSON.stringify(again));
  record(`${name}: the copy in My structures is untouched`, (await p2.evaluate(() => localStorage.getItem('cs.setpieces'))) === libBefore);
  // A sixth edit after opening starts from the map's version too.
  await p2.evaluate(() => { const e = window.__editor, S = window.__S, p = e.doc.setPieces.find((x) => x.piece === 'local.gatehouse'); e.run('Roof', S.setRoofCommand(e.doc, p.id, 'flat', e.placeLib).command); });
  const six = stateOf(await docOf(p2)); record(`${name}: a change after opening keeps the others`, six.edges === WANT && six.roof === 'flat', '');
  record(`${name}: no page errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
for (const r of [false, true]) await run(r).catch((e) => { bad++; console.log(`FAIL ${r ? 'refused' : 'saved'} threw: ${e.message}`); });
await browser.close(); console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
