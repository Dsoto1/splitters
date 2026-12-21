// MR06-G (2026-12-20): the remaining MR06 gaps GPT lists (MASTER f47a1cde5, "MR06 · B follow-ups"): the page closed
// inside Save's transaction, the Quit dialog's Discard, and draft writes failing during Save as a copy. MapMaker at
// `/?mode=editor&test=1`, a fresh context per case, with IndexedDB and without it (removed before any script). What a
// fresh page then finds (each map's file, versions and drafts, read through /src/localMaps.ts on a blank page of the
// origin, `/verify.html`, routed) is compared by name and exact bytes with what was there and what was typed.
// Run: `BASE=http://127.0.0.1:<port> CHROMIUM=<chrome> node <this file> [case]` with the client's Vite dev server there.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE ?? 'http://127.0.0.1:5397';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}\n     ${detail}`);
};

async function context(noIdb, init = []) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  await ctx.route('**/verify.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>verify</title>' }));
  if (noIdb) await ctx.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }));
  for (const s of init) await ctx.addInitScript(s);
  return ctx;
}
async function editor(ctx) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => /harness|Failed to fetch dynamically imported|Importing a module script failed/.test(e.message) || errors.push(e.message));
  await page.goto(`${BASE}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 120000 });
  await page.evaluate(async () => {
    window.__toasts = [];
    const app = window.__editor;
    const t = app.toast.bind(app);
    app.toast = (m, e) => (window.__toasts.push(m), t(m, e));
    window.__lib = await import('/src/localMaps.ts');
    await window.__lib.initLocalMaps();
  });
  return { page, errors };
}
/** Saves `names` in turn as map `id` (each a version) from the editor's document, then opens it in the editor. */
async function seedAndOpen(page, id, names) {
  await page.evaluate(
    async ([id, names]) => {
      const L = window.__lib;
      let t = Date.parse('2026-12-20T10:00:00.000Z');
      for (const name of names) {
        t += 60000;
        const at = new Date(t).toISOString();
        const e0 = L.localMapEntry(id);
        const base = e0 ? { updatedAt: e0.updatedAt, bytes: e0.bytes, ...(e0.rev ? { rev: e0.rev } : {}) } : null;
        const doc = JSON.parse(JSON.stringify(window.__editor.doc));
        doc.metadata = { ...doc.metadata, id, name, updatedAt: at };
        const r = await L.saveLocalMapChecked({ id, name, updatedAt: at }, JSON.stringify(doc), { base, maxFormat: 999 });
        if (!r.ok) throw new Error(`harness seed ${id} ${name}: ${JSON.stringify(r)}`);
      }
      if (!(await window.__editor.saving.openSaved(id, names.at(-1)))) throw new Error('harness: open');
    },
    [id, names],
  );
}
const rename = (page, name) => page.evaluate((name) => window.__editor.run('Rename', { kind: 'setMetadata', before: { name: window.__editor.doc.metadata.name }, after: { name } }), name);
const settle = async (page) => {
  await page.waitForTimeout(450);
  await page.waitForFunction(() => window.__editor.saving.autosaveTimer === undefined, null, { timeout: 10000 }).catch(() => {});
  return page.evaluate(() => window.__editor.saving.draftWrites);
};
/** What a fresh page finds: every map's file (name, bytes), versions' names, every draft (key, name). */
async function fresh(ctx) {
  const p = await ctx.newPage();
  await p.goto(`${BASE}/verify.html`);
  const out = await p.evaluate(async () => {
    const L = await import('/src/localMaps.ts');
    await L.initLocalMaps();
    const name = (t) => (t ? JSON.parse(t).metadata.name : null);
    const maps = {};
    for (const e of L.listLocalMaps()) {
      const text = await L.readLocalMap(e.id);
      maps[e.id] = { name: name(text), text, versions: await Promise.all(L.listVersions(e.id).map(async (v) => name(await L.readVersionText(v.key)))) };
    }
    const drafts = await Promise.all(L.listDraftEntries().map(async (d) => ({ key: d.key, id: d.id, name: name(await L.readDraftText(d.key)) })));
    return { maps, drafts, inDb: L.localMapsInDatabase() };
  });
  await p.close();
  return out;
}
const all = (f) => [...Object.values(f.maps).flatMap((m) => [m.name, ...m.versions]), ...f.drafts.map((d) => d.name)];
const said = (page) => page.evaluate(() => window.__toasts.splice(0));

// G1 · the page closed inside Save's transaction (IndexedDB only: the fallback's Save has no transaction). The page
// navigates away synchronously at a chosen moment of the Save's readwrite transaction on the maps' files.
async function closeInSave(when) {
  const ctx = await context(false);
  const { page, errors } = await editor(ctx);
  await seedAndOpen(page, 'map_x', ['Alpha', 'Alpha two']);
  await rename(page, 'Beta');
  await settle(page);
  const before = await fresh(ctx);
  await page.evaluate((when) => {
    const leave = () => (location.href = '/verify.html');
    const tx = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (names, mode) {
      const t = tx.call(this, names, mode);
      const list = [].concat(names);
      if (mode === 'readwrite' && list.includes('files')) {
        if (when === 'at the start') leave();
        else if (when === 'after the first write') {
          const put = IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put = function (...a) {
            const r = put.apply(this, a);
            IDBObjectStore.prototype.put = put;
            r.addEventListener('success', leave);
            return r;
          };
        } else t.addEventListener('complete', leave);
      }
      return t;
    };
    void window.__editor.saving.save();
  }, when);
  await page.waitForURL('**/verify.html', { timeout: 15000 }).catch(() => {});
  await page.close();
  const after = await fresh(ctx);
  const x = after.maps.map_x;
  const whole = [before.maps.map_x.text].includes(x?.text) || x?.name === 'Beta';
  const betaKept = all(after).includes('Beta');
  const older = ['Alpha', 'Alpha two'].every((n) => all(after).includes(n));
  record(
    `G1 page closed inside Save's transaction (${when}): the file is whole (old or new), Beta and the earlier saves are reachable`,
    !!x && whole && betaKept && older && errors.length === 0,
    `file ${x?.name} (${whole ? 'whole' : 'NOT the old or the new bytes'}); versions [${x?.versions}]; drafts [${after.drafts.map((d) => `${d.key}=${d.name}`)}]; Beta ${betaKept ? 'reachable' : 'LOST'}; earlier saves ${older ? 'kept' : 'LOST'}${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

// G2 · Quit → Discard: this document's draft goes; the saved file, another tab's draft of the map and other maps' drafts stay.
async function quitDiscard(noIdb) {
  const ctx = await context(noIdb);
  const { page, errors } = await editor(ctx);
  await seedAndOpen(page, 'map_y', ['Other map']);
  await rename(page, 'Other map, unsaved');
  await settle(page);
  await seedAndOpen(page, 'map_x', ['Alpha']);
  // Another tab's draft of map_x (its own document).
  await page.evaluate(async () => {
    const doc = JSON.parse(JSON.stringify(window.__editor.doc));
    doc.metadata = { ...doc.metadata, name: 'Other tab, unsaved' };
    if (!(await window.__lib.writeDraftText('map_x', 'Other tab, unsaved', JSON.stringify(doc), { session: 'another-tab', base: null, doc: 'theirs', editRev: 3 }))) throw new Error('harness: other draft');
  });
  await rename(page, 'Beta, to discard');
  await settle(page);
  const before = await fresh(ctx);
  await page.evaluate(() => window.__editor.saving.quit());
  await page.waitForSelector('#ed-quit-dialog[open]', { timeout: 10000 });
  await page.click('#ed-quit-discard');
  await page.waitForTimeout(800);
  const after = await fresh(ctx);
  const fileSame = after.maps.map_x?.text === before.maps.map_x?.text && after.maps.map_y?.text === before.maps.map_y?.text;
  const names = after.drafts.map((d) => d.name);
  const good = fileSame && names.includes('Other tab, unsaved') && names.includes('Other map, unsaved') && !names.includes('Beta, to discard') && errors.length === 0;
  record(
    `G2 Quit → Discard (${noIdb ? 'no IndexedDB' : 'IndexedDB'}): only this document's draft goes`,
    good,
    `files ${fileSame ? 'unchanged' : 'CHANGED'}; drafts before [${before.drafts.map((d) => d.name)}] after [${names}]${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

// G3 · draft writes failing, then Save as a copy (and, worse, the copy's own save refused too).
async function copyWithDraftsFailing(noIdb, copyFails) {
  const ctx = await context(noIdb, [
    () => {
      window.__failDrafts = false;
      window.__failLibrary = false;
      if (window.indexedDB) {
        const tx = IDBDatabase.prototype.transaction;
        IDBDatabase.prototype.transaction = function (names, mode) {
          const list = [].concat(names);
          const t = tx.call(this, names, mode);
          const drafts = list.includes('draftFiles') && !list.includes('files');
          if (mode === 'readwrite' && ((window.__failDrafts && drafts) || (window.__failLibrary && list.includes('files')))) queueMicrotask(() => t.abort());
          return t;
        };
      } else {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (window.__failDrafts && k === 'cs.editor.drafts') throw new DOMException('full', 'QuotaExceededError');
          if (window.__failLibrary && /^cs\.map/.test(k)) throw new DOMException('full', 'QuotaExceededError');
          return set.call(this, k, v);
        };
      }
    },
  ]);
  const { page, errors } = await editor(ctx);
  await seedAndOpen(page, 'map_x', ['Alpha']);
  await rename(page, 'Beta (draft kept)');
  await settle(page);
  await page.evaluate(() => (window.__failDrafts = true));
  await rename(page, 'Gamma (draft refused)');
  await settle(page);
  const saidDraft = await said(page);
  if (copyFails) await page.evaluate(() => (window.__failLibrary = true));
  const copied = await page.evaluate(() => window.__editor.saving.saveCopy());
  await page.waitForTimeout(600);
  const saidCopy = await said(page);
  const now = await page.evaluate(() => ({ id: window.__editor.doc.metadata.id, name: window.__editor.doc.metadata.name, dirty: window.__editor.saving.isDirty() }));
  await page.evaluate(() => ((window.__failDrafts = false), (window.__failLibrary = false)));
  const after = await fresh(ctx);
  const names = all(after);
  const gamma = Object.values(after.maps).some((m) => /^Gamma/.test(m.name ?? '')) || names.some((n) => /^Gamma/.test(n ?? ''));
  const gammaInEditor = /^Gamma/.test(now.name);
  const alpha = after.maps.map_x?.name === 'Alpha';
  // Copy refused: the work must still be in the editor (dirty) and the maker told; or kept somewhere.
  const good = alpha && (gamma || (copyFails && gammaInEditor && now.dirty && saidCopy.some((t) => /not|couldn't|could not|isn't|refused|full/i.test(t)))) && errors.length === 0;
  record(
    `G3 draft writes refused, then Save as a copy${copyFails ? ' that is refused too' : ''} (${noIdb ? 'no IndexedDB' : 'IndexedDB'}): the latest edit is kept or still open and said`,
    good,
    `copy ${copied}; editor ${now.id}/${now.name} dirty ${now.dirty}; map_x file ${after.maps.map_x?.name}; maps [${Object.entries(after.maps).map(([k, m]) => `${k}=${m.name}`)}]; drafts [${after.drafts.map((d) => `${d.key}=${d.name}`)}]; said on the refused draft [${saidDraft.join(' | ')}]; said on the copy [${saidCopy.join(' | ')}]${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

const only = process.argv[2];
const run = async (name, f) => {
  if (only && only !== name) return;
  try {
    await f();
  } catch (e) {
    record(`${name}: harness`, false, e.stack);
  }
};
await run('G1', async () => {
  for (const when of ['at the start', 'after the first write', 'once it completed']) await closeInSave(when);
});
await run('G2', async () => {
  for (const noIdb of [false, true]) await quitDiscard(noIdb);
});
await run('G3', async () => {
  for (const noIdb of [false, true]) for (const copyFails of [false, true]) await copyWithDraftsFailing(noIdb, copyFails);
});
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
