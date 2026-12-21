// MR02-E (2026-12-20): GPT MASTER "MR02/MR04": the series excluded Save As, New and Import refusal with drafts.
// Real page, MapMaker at `/?mode=editor&test=1`, driven through its own MapSaving (window.__editor.saving), its New
// dialog and its Import file input. map_x is saved (Alpha), opened, and edited (renamed "Edited", unsaved); then:
//   saveas         File → Save as a copy
//   saveas-refused Save as a copy with the library's write refused (IndexedDB transactions on `files` refused)
//   new            New → Create
//   new-refused    New → Create with the draft write refused (`draftFiles`), then Stay
//   import-bad     Import of an unreadable file
//   import-same    Import of a valid file with map_x's own id (another name)
// Each case: what is on screen (map, name, unsaved, Undo), any question asked, and on a fresh page (a second page of
// the same browser profile) map_x's saved bytes, every draft and every saved map. "Edited" must be somewhere: on screen,
// in a draft, or saved; map_x's saved bytes must be Alpha's unless a Save was made of it.
// Run: `BASE=http://127.0.0.1:<port> CHROMIUM=<chrome> node <this file>` with the client's Vite dev server there.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE ?? 'http://127.0.0.1:5391';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
let pass = 0;
let all = 0;
const record = (name, ok, detail) => {
  all++;
  if (ok) pass++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} · ${detail}`);
};
const settle = (page, ms = 1500) => page.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);

const REFUSE = `(() => {
  const tx = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (names, mode, ...rest) {
    const list = typeof names === 'string' ? [names] : [...names];
    if (mode === 'readwrite' && window.__refuse && list.includes(window.__refuse)) throw new DOMException('refused (harness)', 'QuotaExceededError');
    return tx.call(this, names, mode, ...rest);
  };
})()`;

async function setUp() {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  await ctx.route('**/verify.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>verify</title>' }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(REFUSE);
  await page.goto(`${BASE}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 120000 });
  // map_x saved as Alpha, opened, then renamed Edited (unsaved).
  await page.evaluate(async () => {
    const L = await import('/src/localMaps.ts');
    await L.initLocalMaps();
    const doc = JSON.parse(JSON.stringify(window.__editor.doc));
    doc.metadata = { ...doc.metadata, id: 'map_x', name: 'Alpha', updatedAt: '2026-12-20T10:00:00.000Z' };
    const r = await L.saveLocalMapChecked({ id: 'map_x', name: 'Alpha', updatedAt: doc.metadata.updatedAt }, JSON.stringify(doc), { base: null, maxFormat: 999 });
    if (!r.ok) throw new Error(`seed: ${JSON.stringify(r)}`);
    if (!(await window.__editor.saving.openSaved('map_x', 'Alpha'))) throw new Error('map_x did not open');
    window.__editor.run('Rename', { kind: 'setMetadata', before: { name: window.__editor.doc.metadata.name }, after: { name: 'Edited' } });
  });
  const alpha = await page.evaluate(async () => (await import('/src/localMaps.ts')).readLocalMap('map_x'));
  return { ctx, page, errors, alpha };
}

const screen = (page) =>
  page.evaluate(() => ({
    id: window.__editor.doc.metadata.id,
    name: window.__editor.doc.metadata.name,
    dirty: window.__editor.saving.isDirty(),
    undo: window.__editor.history.canUndo,
    asked: document.querySelector('#ed-ask-dialog[open]') ? document.getElementById('ed-ask-title').textContent : null,
    toast: document.getElementById('ed-toast')?.textContent ?? '',
  }));

async function fresh(ctx) {
  const p = await ctx.newPage();
  await p.goto(`${BASE}/verify.html`);
  const r = await p.evaluate(async () => {
    const L = await import('/src/localMaps.ts');
    await L.initLocalMaps();
    const name = (t) => {
      try {
        return t ? JSON.parse(t).metadata.name : null;
      } catch {
        return '(unreadable)';
      }
    };
    const x = await L.readLocalMap('map_x');
    const maps = await Promise.all(L.listLocalMaps().map(async (m) => `${m.id}=${name(await L.readLocalMap(m.id))}`));
    const drafts = await Promise.all(L.listDraftEntries().map(async (d) => `${d.key ?? d.id}=${name(await L.readDraftText(d.key ?? d.id))}`));
    return { x, xName: name(x), maps, drafts };
  });
  await p.close();
  return r;
}

async function run(kind) {
  const { ctx, page, errors, alpha } = await setUp();
  let note = '';
  if (kind === 'saveas' || kind === 'saveas-refused') {
    if (kind === 'saveas-refused') await page.evaluate(() => (window.__refuse = 'files'));
    note = `saveCopy → ${await page.evaluate(() => window.__editor.saving.saveCopy())}`;
    await page.evaluate(() => (window.__refuse = null));
  } else if (kind === 'new' || kind === 'new-refused') {
    if (kind === 'new-refused') await page.evaluate(() => (window.__refuse = 'draftFiles'));
    await page.evaluate(() => window.__editor.saving.newMapDialog());
    await page.click('#ed-new-create');
    if (kind === 'new-refused') {
      const q = await page.waitForSelector('#ed-ask-dialog[open]', { timeout: 15000 }).then(() => true, () => false);
      note = `asked ${q ? await page.textContent('#ed-ask-title') : 'no'}`;
      await page.evaluate(() => (window.__refuse = null));
      if (q) await page.click('#ed-ask-dialog button[data-choice="stay"]');
    }
  } else {
    const file =
      kind === 'import-bad'
        ? { name: 'broken.cmap.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"tiletrigger.map", "metadata": {') }
        : {
            name: 'same-id.cmap.json',
            mimeType: 'application/json',
            buffer: Buffer.from(
              await page.evaluate(() => {
                const d = JSON.parse(JSON.stringify(window.__editor.doc));
                d.metadata = { ...d.metadata, id: 'map_x', name: 'Imported' };
                return JSON.stringify(d);
              }),
            ),
          };
    await page.setInputFiles('#ed-import-file', file);
  }
  await settle(page);
  const now = await screen(page);
  const f = await fresh(ctx);
  // (import-same: Save the imported map, to see what MapMaker asks before it replaces map_x.)
  let saveAsk = null;
  if (kind === 'import-same' && now.name === 'Imported') {
    void page.evaluate(() => window.__editor.saving.saveAsked()).catch(() => {});
    saveAsk = await page.waitForSelector('#ed-ask-dialog[open], #ed-save-dialog[open]', { timeout: 10000 }).then(async () => page.evaluate(() => (document.querySelector('#ed-ask-dialog[open]') ? document.getElementById('ed-ask-title').textContent : 'the Save name dialog')), () => 'nothing');
  }
  // (Save as a copy names the copy "<name> copy": the edits are in it.)
  const edited = (n) => n === 'Edited' || n === 'Edited copy';
  const editedKept = edited(now.name) || f.drafts.some((d) => edited(d.split('=')[1])) || f.maps.some((m) => edited(m.split('=')[1]));
  const xIntact = f.x === alpha || (kind === 'saveas' && f.xName === 'Alpha');
  const ok = editedKept && xIntact && errors.length === 0;
  record(
    kind,
    ok,
    `${note ? `${note}; ` : ''}screen ${now.id}/${now.name}${now.dirty ? ' (unsaved)' : ''}${now.undo ? ' undo' : ''}${now.asked ? `, asking "${now.asked}"` : ''}; toast "${now.toast}"; map_x ${f.x === alpha ? 'Alpha (same bytes)' : f.xName}; maps [${f.maps.join(', ')}]; drafts [${f.drafts.join(', ')}]${saveAsk ? `; Save of the import asks: ${saveAsk}` : ''}${errors.length ? `; errors ${errors.join(' | ')}` : ''}`,
  );
  await ctx.close();
}

for (const kind of ['saveas', 'saveas-refused', 'new', 'new-refused', 'import-bad', 'import-same']) {
  try {
    await run(kind);
  } catch (e) {
    record(kind, false, `harness error: ${e.message}`);
  }
}
console.log(`${pass}/${all}`);
await browser.close();
