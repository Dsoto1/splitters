// Real-page MapMaker check on integrated main (MR02 switches with a late edit; MR04 / E01 a current file that is
// corrupt or missing, with readable and with unreadable history). The editor at `/?mode=editor&test=1`, driven through
// its own MapSaving (window.__editor.saving) and its Import file input; the library module it uses
// (/src/localMaps.ts, the same instance under Vite) seeds the maps. Fresh pages read the stores from a blank page.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE ?? 'http://127.0.0.1:5391';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};

/** The editor page; `init` scripts run before the app (hooks). */
async function editor(ctx, init = []) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const s of init) await page.addInitScript(s);
  await page.goto(`${BASE}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 120000 });
  await page.evaluate(async () => {
    window.__lib = await import('/src/localMaps.ts');
    await window.__lib.initLocalMaps();
  });
  return { page, errors };
}
/** Saves `name` (and earlier `history` names first, each a version) under `id`, built from the editor's own document. */
const seed = (page, id, names) =>
  page.evaluate(
    async ([id, names]) => {
      const L = window.__lib;
      let base = null;
      let t = Date.parse('2026-12-19T10:00:00.000Z');
      for (const name of names) {
        t += 60000;
        const at = new Date(t).toISOString();
        const doc = JSON.parse(JSON.stringify(window.__editor.doc));
        doc.metadata = { ...doc.metadata, id, name, updatedAt: at };
        const r = await L.saveLocalMapChecked({ id, name, updatedAt: at }, JSON.stringify(doc), { base, maxFormat: 999 });
        if (!r.ok) throw new Error(`seed ${id} ${name}: ${JSON.stringify(r)}`);
        const e = L.localMapEntry(id);
        base = { updatedAt: e.updatedAt, bytes: e.bytes, ...(e.rev ? { rev: e.rev } : {}) };
      }
      return L.listVersions(id).map((v) => v.key);
    },
    [id, names],
  );
const rename = (page, name) =>
  page.evaluate((name) => window.__editor.run('Rename', { kind: 'setMetadata', before: { name: window.__editor.doc.metadata.name }, after: { name } }), name);
const current = (page) => page.evaluate(() => ({ id: window.__editor.doc.metadata.id, name: window.__editor.doc.metadata.name, dirty: window.__editor.saving.isDirty(), undo: window.__editor.history.canUndo }));
const toasts = (page) => page.evaluate(() => [document.getElementById('ed-toast')?.textContent ?? ''].filter(Boolean));
const asked = (page) => page.evaluate(() => (document.querySelector('#ed-ask-dialog[open]') ? document.getElementById('ed-ask-title').textContent : null));

/** A fresh page's view of the stores for `id`: the file's bytes, versions (key and bytes), drafts (names). */
async function fresh(ctx, id) {
  const p = await ctx.newPage();
  await p.goto(`${BASE}/verify.html`);
  const r = await p.evaluate(async (id) => {
    const L = await import('/src/localMaps.ts');
    await L.initLocalMaps();
    const text = await L.readLocalMap(id);
    const versions = await Promise.all(L.listVersions(id).map(async (v) => ({ key: v.key, text: await L.readVersionText(v.key) })));
    const drafts = await Promise.all(L.listDraftEntries().filter((d) => d.id === id).map(async (d) => ({ key: d.key, text: await L.readDraftText(d.key ?? d.id) })));
    return { text, versions, drafts };
  }, id);
  await p.close();
  const name = (t) => {
    try {
      return t ? JSON.parse(t).metadata.name : null;
    } catch {
      return '(unreadable)';
    }
  };
  return { ...r, saved: name(r.text), draftNames: r.drafts.map((d) => name(d.text)), versionNames: r.versions.map((v) => name(v.text)) };
}

// ---------------------------------------------------------------- MR02: switches with a late edit
/**
 * The maker edits saved map_x (Alpha → Kept, unsaved), then switches by `how` (open: Open… map_o; restore: Restore a
 * version of map_o; import: Import a file) and makes one more edit (`Late`) `when`: 'read' (as the next map is read:
 * its file, or the imported file's text) or 'draft' (as the current map's draft is being written), or never ('none').
 * Nothing may be lost: `Late` is either still the map being edited (the switch called off or asked) or map_x's draft.
 */
async function lateEdit(how, when) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  const hook = `(() => {
    window.__late = null; // 'read' | 'draft' | null: armed by the harness
    const edit = () => { const w = window.__late; window.__late = null; setTimeout(() => window.__editor.run('Rename', { kind: 'setMetadata', before: { name: window.__editor.doc.metadata.name }, after: { name: 'Late' } }), 0); window.__lateDone = w; };
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) { if (window.__late === 'read' && this.name === 'files' && key === 'map_o') edit(); return get.apply(this, arguments); };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () { if (window.__late === 'draft' && this.name === 'draftFiles') edit(); return put.apply(this, arguments); };
    const text = Blob.prototype.text;
    Blob.prototype.text = function () { if (window.__late === 'read' && this instanceof File) edit(); return text.apply(this, arguments); };
  })()`;
  const { page, errors } = await editor(ctx, [hook]);
  await seed(page, 'map_x', ['Alpha']);
  const oKeys = await seed(page, 'map_o', ['Other 1', 'Other']);
  const opened = await page.evaluate(() => window.__editor.saving.openSaved('map_x', 'Alpha'));
  if (!opened) throw new Error('map_x did not open');
  await rename(page, 'Kept');
  if (when !== 'none') await page.evaluate((w) => (window.__late = w), when);
  let switched;
  if (how === 'open') switched = page.evaluate(() => window.__editor.saving.swapTo(() => window.__editor.saving.readSaved('map_o', 'Other')));
  else if (how === 'restore') switched = page.evaluate((key) => window.__editor.saving.restoreVersion(key, 'map_o'), oKeys.at(-1));
  else {
    const doc = await page.evaluate(() => {
      const d = JSON.parse(JSON.stringify(window.__editor.doc));
      d.metadata = { ...d.metadata, id: 'map_i', name: 'Imported' };
      return d;
    });
    await page.setInputFiles('#ed-import-file', { name: 'imported.cmap.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
    switched = page.waitForFunction(() => window.__editor.doc.metadata.id === 'map_i' || document.querySelector('#ed-ask-dialog[open]'), null, { timeout: 30000 }).then(() => true, () => false);
  }
  const ok = await Promise.race([switched, new Promise((r) => setTimeout(() => r('timeout'), 30000))]);
  await page.waitForTimeout(300); // (the hook's edit runs on a timer; settle)
  const fired = await page.evaluate(() => window.__lateDone ?? null);
  const now = await current(page);
  const q = await asked(page);
  const f = await fresh(ctx, 'map_x');
  const want = when === 'none' ? 'Kept' : 'Late';
  const keptHere = now.id === 'map_x' && now.name === want;
  const keptDraft = f.draftNames.includes(want);
  const target = how === 'import' ? 'map_i' : 'map_o';
  const label = `MR02 ${how === 'open' ? 'Open…' : how === 'restore' ? 'Restore of another map' : 'Import'}${when === 'none' ? ', control (no late edit)' : `, a late edit ${when === 'read' ? 'as the next map is read' : 'as the draft is written'}`}`;
  const good = (when === 'none' || fired === when) && (keptHere || keptDraft) && errors.length === 0;
  record(`${label}: nothing lost`, good, `switch ${ok}, now ${now.id}/${now.name}${now.id === target ? ' (switched)' : ''}, asked ${q ?? 'no'}, map_x draft [${f.draftNames}], saved ${f.saved}${when !== 'none' && fired !== when ? `, hook ${fired}` : ''}${errors.length ? `, errors ${errors.join('; ')}` : ''}`);
  await ctx.close();
}

// ---------------------------------------------------------------- MR04 / E01: the current file corrupt or missing
/**
 * map_x saved Alpha then Beta (versions). Its file `damage`d: 'truncate' (corrupt) or 'remove' (missing; its card
 * stays), `history`: 'readable' or 'unreadable' (every version's file truncated too). Then Open… map_x (from map_o), and
 * Restore of its oldest version. Expected: readable history: the newest readable version opens as unsaved changes, said;
 * unreadable: nothing opens, said, the map being edited stays; either way nothing in the stores changes (exact bytes).
 */
async function damaged(damage, history, how) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  const { page, errors } = await editor(ctx);
  const keys = await seed(page, 'map_x', ['Alpha', 'Beta']);
  await seed(page, 'map_o', ['Other']);
  await page.evaluate(() => window.__editor.saving.openSaved('map_o', 'Other'));
  // Damage the stores directly (as a crash or a full disk would leave them).
  await page.evaluate(
    async ([damage, history]) => {
      const db = await new Promise((res, rej) => {
        const r = indexedDB.open('tiletrigger-maps');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      const t = db.transaction(['files', 'versionFiles'], 'readwrite');
      const files = t.objectStore('files');
      const row = await new Promise((res) => (files.get('map_x').onsuccess = (e) => res(e.target.result)));
      if (damage === 'truncate') files.put({ ...row, text: row.text.slice(0, 120) });
      else files.delete('map_x');
      if (history === 'unreadable') {
        const vf = t.objectStore('versionFiles');
        const all = await new Promise((res) => (vf.getAll().onsuccess = (e) => res(e.target.result)));
        const keyPath = vf.keyPath;
        for (const v of all) {
          const k = typeof keyPath === 'string' ? v[keyPath] : null;
          if (k && String(k).startsWith('map_x ')) vf.put({ ...v, text: v.text.slice(0, 120) });
        }
      }
      await new Promise((res) => (t.oncomplete = res));
      db.close();
    },
    [damage, history],
  );
  const before = await fresh(ctx, 'map_x');
  await rename(page, 'Other edited');
  let r;
  if (how === 'open') r = await page.evaluate(() => window.__editor.saving.swapTo(() => window.__editor.saving.readSaved('map_x', 'Beta')));
  else r = await page.evaluate((key) => window.__editor.saving.restoreVersion(key, 'map_x'), keys[keys.length - 1] ?? keys[0]);
  await page.waitForTimeout(300);
  const now = await current(page);
  const after = await fresh(ctx, 'map_x');
  const o = await fresh(ctx, 'map_o');
  const said = (await toasts(page)).join(' | ');
  const unchanged = before.text === after.text && JSON.stringify(before.versions) === JSON.stringify(after.versions);
  let good;
  if (history === 'readable') good = r === true && now.id === 'map_x' && now.dirty && ['Alpha', 'Beta'].includes(now.name);
  else good = r === false && now.id === 'map_o' && now.name === 'Other edited';
  // What the maker is told: readable history, that the last save can't be opened and a version was opened instead
  // (Open…) or which version was opened (Restore); unreadable, that nothing opens (Open…) or the version can't be read.
  const toldRight = history === 'readable' ? (how === 'open' ? /can't be opened.*newest readable version/.test(said) : /Opened the version of|Restored the version of/.test(said)) : how === 'open' ? /can't be opened/.test(said) : /Could not read that version|can't be opened/.test(said);
  good = good && toldRight;
  // (The map left behind keeps its edit: as the map still open, or as its draft.)
  const otherKept = (now.id === 'map_o' && now.name === 'Other edited') || o.draftNames.includes('Other edited');
  record(
    `MR04 ${how === 'open' ? 'Open…' : 'Restore'} of a map whose file is ${damage === 'truncate' ? 'corrupt' : 'missing'}, ${history} history: ${history === 'readable' ? (how === 'open' ? 'its newest readable version opens as unsaved changes' : 'the chosen version opens as unsaved changes') : 'nothing opens, the map being edited stays'}; stores unchanged`,
    good && unchanged && otherKept && errors.length === 0,
    `result ${r}, now ${now.id}/${now.name} dirty ${now.dirty}, stores ${unchanged ? 'unchanged (exact bytes)' : 'CHANGED'}, map_o's edit ${otherKept ? 'kept' : 'LOST'}, said: ${said.slice(0, 160)}${errors.length ? `, errors ${errors.join('; ')}` : ''}`,
  );
  await ctx.close();
}

async function healthy(how) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  const { page, errors } = await editor(ctx);
  const keys = await seed(page, 'map_x', ['Alpha', 'Beta']);
  await seed(page, 'map_o', ['Other']);
  await page.evaluate(() => window.__editor.saving.openSaved('map_o', 'Other'));
  const before = await fresh(ctx, 'map_x');
  const r = how === 'open' ? await page.evaluate(() => window.__editor.saving.swapTo(() => window.__editor.saving.readSaved('map_x', 'Beta'))) : await page.evaluate((key) => window.__editor.saving.restoreVersion(key, 'map_x'), keys[keys.length - 1]);
  const now = await current(page);
  const after = await fresh(ctx, 'map_x');
  const unchanged = before.text === after.text && JSON.stringify(before.versions) === JSON.stringify(after.versions);
  const good = r === true && now.id === 'map_x' && (how === 'open' ? now.name === 'Beta' && !now.dirty : true) && unchanged && errors.length === 0;
  record(`MR04 control: ${how === 'open' ? 'Open…' : 'Restore'} of a healthy map`, good, `result ${r}, now ${now.id}/${now.name} dirty ${now.dirty}, stores ${unchanged ? 'unchanged' : 'CHANGED'}${errors.length ? `, errors ${errors.join('; ')}` : ''}`);
  await ctx.close();
}

const only = process.argv[2];
try {
  if (!only || only === 'late') for (const how of ['open', 'restore', 'import']) for (const when of ['none', 'read', 'draft']) await lateEdit(how, when);
  if (!only || only === 'damaged') {
    for (const how of ['open', 'restore']) await healthy(how);
    for (const how of ['open', 'restore']) for (const damage of ['truncate', 'remove']) for (const history of ['readable', 'unreadable']) await damaged(damage, history, how);
  }
} catch (e) {
  record('harness', false, e.stack);
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
