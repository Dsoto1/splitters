// Real-page MapMaker save-safety check, part B (2026-12-20): the ask dialog's Cancel / Escape / close and Undo around a
// refused or a done Save; Save as a copy, New and Import with unsaved drafts about; drafts from before sessions (a bare
// map-id row, or moved in from localStorage); a Save whose draft cleanup is cut short; and pages with no IndexedDB, an
// IndexedDB that won't open, or file reads that fail. The editor at `/?mode=editor&test=1`, driven by its own keys
// (Ctrl+S, Ctrl+Z, Escape), dialogs and window.__editor.saving; maps seeded through its own /src/localMaps.ts.
// Store state is read raw (every IndexedDB store's rows and every localStorage key, without the library, so reading
// changes nothing) and compared exactly (JSON of the rows: byte-for-byte on the files). A blank page for the raw reads
// is served by Playwright (`/verify.html`, routed): nothing is added to the tree.
// Run: `BASE=http://127.0.0.1:5397 CHROMIUM=<chrome> node <this file> [part]` with the client's Vite dev server there;
// parts: ask, copy, legacy, cleanup, storage.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE ?? 'http://127.0.0.1:5397';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? `\n     ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function context() {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  await ctx.route('**/verify.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>verify</title>' }));
  return ctx;
}

/** The editor page; `init` scripts run before the app. Every toast is logged in window.__toasts. */
async function editor(ctx, init = [], { lib = true } = {}) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => /harness/.test(e.message) || errors.push(e.message));
  for (const s of init) await page.addInitScript(s);
  await page.goto(`${BASE}/?mode=editor&test=1`);
  await ready(page, lib);
  return { page, errors };
}
async function ready(page, lib = true) {
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 120000 });
  await page.evaluate(async (lib) => {
    window.__toasts ??= [];
    const app = window.__editor;
    if (!app.__logged) {
      app.__logged = true;
      const t = app.toast.bind(app);
      app.toast = (m, e) => (window.__toasts.push(m), t(m, e));
    }
    if (lib) {
      window.__lib = await import('/src/localMaps.ts');
      await window.__lib.initLocalMaps();
    }
  }, lib);
}
const toastLog = (page) => page.evaluate(() => window.__toasts.splice(0));
/** Toasts said before the harness hooked the toast (as the page started): the latest one only, from the DOM. */
const toastNow = (page) => page.evaluate(() => document.getElementById('ed-toast')?.textContent ?? '');

/** Saves each name in turn under `id` (each a version), from the editor's own document. */
const seed = (page, id, names) =>
  page.evaluate(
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
        if (!r.ok) throw new Error(`seed ${id} ${name}: ${JSON.stringify(r)}`);
      }
      return L.listVersions(id).map((v) => v.key);
    },
    [id, names],
  );
const rename = (page, name) =>
  page.evaluate((name) => window.__editor.run('Rename', { kind: 'setMetadata', before: { name: window.__editor.doc.metadata.name }, after: { name } }), name);
/** Waits for the autosave (400 ms) and its write. */
const settle = async (page) => {
  await page.waitForTimeout(450);
  await page.waitForFunction(() => window.__editor.saving.autosaveTimer === undefined, null, { timeout: 10000 }).catch(() => {});
  return page.evaluate(() => window.__editor.saving.draftWrites);
};
const current = (page) => page.evaluate(() => ({ id: window.__editor.doc.metadata.id, name: window.__editor.doc.metadata.name, dirty: window.__editor.saving.isDirty() }));
const askState = (page) =>
  page.evaluate(() => {
    const d = document.getElementById('ed-ask-dialog');
    if (!d?.open) return null;
    const buttons = [1, 2, 3].map((i) => document.getElementById(`ed-ask-${i}`)).filter((b) => !b.hidden).map((b) => `${b.dataset.choice}:${b.textContent}`);
    return { title: document.getElementById('ed-ask-title').textContent, msg: document.getElementById('ed-ask-msg').textContent, buttons };
  });
const waitAsk = (page) => page.waitForFunction(() => document.querySelector('#ed-ask-dialog[open]'), null, { timeout: 15000 }).then(() => true, () => false);
const key = async (page, combo) => {
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press(combo);
};

/** Another tab saves `id` as `name` (checked against what it finds, as a tab with it open would). */
async function otherTabSaves(ctx, id, name) {
  const p = await ctx.newPage();
  await p.goto(`${BASE}/verify.html`);
  const r = await p.evaluate(
    async ([id, name]) => {
      const L = await import('/src/localMaps.ts');
      await L.initLocalMaps();
      const e = L.localMapEntry(id);
      const text = await L.readLocalMap(id);
      const doc = JSON.parse(text);
      const at = new Date(Date.parse(e.updatedAt) + 3600000).toISOString();
      doc.metadata = { ...doc.metadata, name, updatedAt: at };
      return L.saveLocalMapChecked({ id, name, updatedAt: at }, JSON.stringify(doc), { base: { updatedAt: e.updatedAt, bytes: e.bytes, ...(e.rev ? { rev: e.rev } : {}) }, maxFormat: 999 });
    },
    [id, name],
  );
  await p.close();
  if (!r.ok) throw new Error(`other tab's save: ${JSON.stringify(r)}`);
}

/** Every IndexedDB store's rows and every localStorage key, read raw (no library: reading changes nothing). */
async function raw(ctx) {
  const p = await ctx.newPage();
  await p.goto(`${BASE}/verify.html`);
  const out = await p.evaluate(async () => {
    const ls = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith('cs.') || k.startsWith('tiletrigger')) ls[k] = localStorage.getItem(k);
    }
    const dbs = (await indexedDB.databases()).map((d) => d.name);
    const stores = {};
    if (dbs.includes('tiletrigger-maps')) {
      const db = await new Promise((res, rej) => {
        const r = indexedDB.open('tiletrigger-maps');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      for (const n of db.objectStoreNames) {
        const rows = await new Promise((res) => (db.transaction(n).objectStore(n).getAll().onsuccess = (e) => res(e.target.result)));
        stores[n] = rows;
      }
      db.close();
    }
    return { ls, stores };
  });
  await p.close();
  return out;
}
const nameOf = (t) => {
  try {
    return typeof t === 'string' ? JSON.parse(t).metadata.name : null;
  } catch {
    return '(unreadable)';
  }
};
/** A readable summary of a raw dump: the saved files, versions and drafts by name. */
function sum(r) {
  const s = r.stores;
  const files = (s.files ?? []).map((f) => `${f.id}=${nameOf(f.text)}`);
  const versions = (s.versionFiles ?? []).map((f) => nameOf(f.text));
  const drafts = (s.draftFiles ?? []).map((f) => `${f.id.replace(/~p[0-9a-z]+:/, '~p:')}=${nameOf(f.text)}`);
  const lsDrafts = r.ls['cs.editor.drafts'] ? JSON.parse(r.ls['cs.editor.drafts']).map((d) => d.map?.metadata?.name) : [];
  const lsMaps = r.ls['cs.maps.index'] ? JSON.parse(r.ls['cs.maps.index']).map((e) => `${e.id}=${e.name}`) : [];
  return `files [${files}] versions [${versions}] drafts [${drafts}]${lsDrafts.length ? ` ls-drafts [${lsDrafts}]` : ''}${r.ls['cs.editor.autosave'] ? ' ls-autosave' : ''}${lsMaps.length ? ` ls-maps [${lsMaps}]` : ''}`;
}
/** Which stores (and localStorage keys) differ, exactly. */
function diff(a, b) {
  const out = [];
  for (const n of new Set([...Object.keys(a.stores), ...Object.keys(b.stores)])) if (JSON.stringify(a.stores[n]) !== JSON.stringify(b.stores[n])) out.push(n);
  for (const k of new Set([...Object.keys(a.ls), ...Object.keys(b.ls)])) if (a.ls[k] !== b.ls[k] && !k.startsWith('tiletrigger.editor') && !k.startsWith('tiletrigger.test')) out.push(`ls:${k}`);
  return out;
}
const fileText = (r, id) => (r.stores.files ?? []).find((f) => f.id === id)?.text ?? null;
const draftTexts = (r, id) => (r.stores.draftMeta ?? []).filter((m) => (m.mapId ?? m.id) === id).map((m) => (r.stores.draftFiles ?? []).find((f) => f.id === m.id)?.text);
const versionTexts = (r, id) => (r.stores.versionFiles ?? []).filter((v) => v.key.startsWith(`${id} `)).map((v) => v.text);
const sameRows = (a, b, stores) => stores.every((n) => JSON.stringify(a.stores[n]) === JSON.stringify(b.stores[n]));
const SAVED = ['meta', 'files', 'versionMeta', 'versionFiles'];

// ================================================================ 1. the ask dialog: Cancel, Escape, close; Undo
/**
 * map_x saved (Alpha), opened, renamed Mine (unsaved; its draft written). Another tab saves map_x (Theirs). Ctrl+S:
 * "Saved somewhere else" asks; it is dismissed `how` (cancel: its Cancel button; escape: the Escape key; close: the
 * dialog's close(); requestClose: the browser's close request). Expected: nothing written (exact rows), Mine is still
 * the map being edited and its draft; a later Ctrl+S asks again, and Replace there saves Mine with Theirs in Versions.
 */
async function askDismissed(how) {
  const ctx = await context();
  const { page, errors } = await editor(ctx);
  await seed(page, 'map_x', ['Alpha']);
  await page.evaluate(() => window.__editor.saving.openSaved('map_x', 'Alpha'));
  await rename(page, 'Mine');
  await settle(page);
  await otherTabSaves(ctx, 'map_x', 'Theirs');
  const before = await raw(ctx);
  await toastLog(page);
  await key(page, 'Control+s');
  const asked = await waitAsk(page);
  const q = await askState(page);
  if (how === 'cancel') await page.click('#ed-ask-dialog button[data-choice="cancel"]:not([hidden])');
  else if (how === 'escape') await page.keyboard.press('Escape');
  else if (how === 'close') await page.evaluate(() => document.getElementById('ed-ask-dialog').close());
  else await page.evaluate(() => document.getElementById('ed-ask-dialog').requestClose());
  await page.waitForTimeout(300);
  const closed = (await askState(page)) === null;
  const now = await current(page);
  await settle(page);
  const after = await raw(ctx);
  const said = await toastLog(page);
  // (Saved rows exact; the draft row may be written again with the same map: compared by its file's bytes.)
  const nothingWritten = sameRows(before, after, SAVED) && JSON.stringify(draftTexts(before, 'map_x')) === JSON.stringify(draftTexts(after, 'map_x'));
  if (process.env.DEBUG_DRAFT) {
    const [a, b] = [draftTexts(before, 'map_x')[0] ?? '', draftTexts(after, 'map_x')[0] ?? ''];
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    console.log('draft differs at', i, JSON.stringify(a.slice(i - 80, i + 120)), '\n  vs', JSON.stringify(b.slice(i - 80, i + 120)), JSON.stringify(before.stores.draftMeta), JSON.stringify(after.stores.draftMeta));
  }
  const draftMine = draftTexts(after, 'map_x').map(nameOf).includes('Mine');
  // Later Save: asks again; Replace saves Mine, Theirs stays in Versions.
  await key(page, 'Control+s');
  const askedAgain = await waitAsk(page);
  await page.click('#ed-ask-dialog button[data-choice="replace"]:not([hidden])');
  await page.waitForFunction(() => !window.__editor.saving.isDirty(), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(200);
  const said2 = await toastLog(page);
  const fin = await raw(ctx);
  const replaced = nameOf(fileText(fin, 'map_x')) === 'Mine' && versionTexts(fin, 'map_x').map(nameOf).includes('Theirs') && draftTexts(fin, 'map_x').length === 0;
  const good = asked && closed && now.id === 'map_x' && now.name === 'Mine' && now.dirty && nothingWritten && draftMine && askedAgain && replaced && errors.length === 0;
  record(
    `1 ask "Saved somewhere else" dismissed by ${how}: nothing written, Mine kept (editor + draft); a later Save asks again and Replace keeps Theirs in Versions`,
    good,
    `asked: ${q ? `"${q.title}: ${q.msg}" [${q.buttons}]` : 'NO'}; closed ${closed}; now ${now.id}/${now.name} dirty ${now.dirty}; said [${said.join(' | ')}]; saved rows ${nothingWritten ? 'unchanged (exact), draft file same bytes' : 'CHANGED'} (rows rewritten: [${diff(before, after)}]) ${sum(after)}; later Save asked ${askedAgain}, said [${said2.join(' | ')}], after Replace ${sum(fin)}${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

/** Ctrl+Z after a refused (cancelled) Save: the stored copies stay; the undo is the draft; Redo brings Mine back; Save still asks. */
async function undoAfterRefused() {
  const ctx = await context();
  const { page, errors } = await editor(ctx);
  await seed(page, 'map_x', ['Alpha']);
  await page.evaluate(() => window.__editor.saving.openSaved('map_x', 'Alpha'));
  await rename(page, 'Mine');
  await settle(page);
  await otherTabSaves(ctx, 'map_x', 'Theirs');
  await key(page, 'Control+s');
  await waitAsk(page);
  await page.click('#ed-ask-dialog button[data-choice="cancel"]:not([hidden])');
  await page.waitForTimeout(200);
  const before = await raw(ctx);
  await toastLog(page);
  await key(page, 'Control+z');
  await page.waitForTimeout(100);
  const undone = await current(page);
  await settle(page);
  const afterUndo = await raw(ctx);
  const saidUndo = await toastLog(page);
  await key(page, 'Control+y');
  await page.waitForTimeout(100);
  let redone = await current(page);
  if (redone.name !== 'Mine') {
    await key(page, 'Control+Shift+z');
    await page.waitForTimeout(100);
    redone = await current(page);
  }
  await settle(page);
  const afterRedo = await raw(ctx);
  await key(page, 'Control+s');
  const askedAgain = await waitAsk(page);
  const q = await askState(page);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const fin = await raw(ctx);
  const savedSame = sameRows(before, fin, SAVED);
  const good =
    undone.name === 'Alpha' && undone.dirty && draftTexts(afterUndo, 'map_x').map(nameOf).join() === 'Alpha' && redone.name === 'Mine' && draftTexts(afterRedo, 'map_x').map(nameOf).join() === 'Mine' && askedAgain && savedSame && nameOf(fileText(fin, 'map_x')) === 'Theirs' && errors.length === 0;
  record(
    '1 Ctrl+Z after a refused Save: saved copies unchanged, the draft follows (Alpha), Redo brings Mine back as the draft, Save still asks',
    good,
    `after undo ${undone.name} dirty ${undone.dirty}, said [${saidUndo.join(' | ')}], ${sum(afterUndo)}; after redo ${redone.name}, ${sum(afterRedo)}; Save asked again ${askedAgain} (${q?.title}); saved rows ${savedSame ? 'unchanged (exact)' : `CHANGED ${diff(before, fin)}`}${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

/** Ctrl+Z after a Save: the save stays as saved; the undone state is a draft (based on that save); Save keeps it without asking; then another tab's save makes it ask. */
async function undoAfterSave() {
  const ctx = await context();
  const { page, errors } = await editor(ctx);
  await seed(page, 'map_x', ['Alpha']);
  await page.evaluate(() => window.__editor.saving.openSaved('map_x', 'Alpha'));
  await rename(page, 'Mine');
  await settle(page);
  await toastLog(page);
  await key(page, 'Control+s');
  await page.waitForFunction(() => !window.__editor.saving.isDirty(), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(200);
  const saved = await raw(ctx);
  const saidSave = await toastLog(page);
  await key(page, 'Control+z');
  await page.waitForTimeout(100);
  const undone = await current(page);
  await settle(page);
  const afterUndo = await raw(ctx);
  const savedKept = sameRows(saved, afterUndo, SAVED) && nameOf(fileText(afterUndo, 'map_x')) === 'Mine';
  const draftAlpha = draftTexts(afterUndo, 'map_x').map(nameOf).join() === 'Alpha';
  // Save the undone state: straight through (its base is the save just made).
  await key(page, 'Control+s');
  await page.waitForFunction(() => !window.__editor.saving.isDirty() || document.querySelector('#ed-ask-dialog[open]'), null, { timeout: 15000 }).catch(() => {});
  const askedOwn = await askState(page);
  await page.waitForTimeout(200);
  const afterSave2 = await raw(ctx);
  // Another edit, another tab saves, Ctrl+S asks; Escape; the edit stays as the draft.
  await rename(page, 'Mine');
  await settle(page);
  await otherTabSaves(ctx, 'map_x', 'Theirs');
  await key(page, 'Control+s');
  const askedOther = await waitAsk(page);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const fin = await raw(ctx);
  const good =
    saidSave.some((t) => /Saved "Mine"/.test(t)) && undone.name === 'Alpha' && undone.dirty && savedKept && draftAlpha && !askedOwn && nameOf(fileText(afterSave2, 'map_x')) === 'Alpha' && draftTexts(afterSave2, 'map_x').length === 0 && askedOther && nameOf(fileText(fin, 'map_x')) === 'Theirs' && draftTexts(fin, 'map_x').map(nameOf).join() === 'Mine' && errors.length === 0;
  record(
    '1 Ctrl+Z after a Save: the save stays (exact rows), the undone map is a draft, Save keeps it without asking; after another tab saves, Save asks',
    good,
    `save said [${saidSave.join(' | ')}]; after undo ${undone.name} dirty ${undone.dirty}, saved rows ${savedKept ? 'unchanged' : `CHANGED ${diff(saved, afterUndo)}`}, ${sum(afterUndo)}; second Save ${askedOwn ? `ASKED ${askedOwn.title}` : 'went through'}: ${sum(afterSave2)}; after the other tab, Save asked ${askedOther}: ${sum(fin)}${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

// ================================================================ 2. Save as a copy, New, Import with drafts about
/**
 * map_x (Alpha) and map_y (Yolo) saved. map_y opened and edited (Yolo edited), then map_x opened (map_y's edit kept as
 * a draft), edited (X edited, its draft written). Then `how`: copy (Save as a copy, from the conflict question after
 * another tab saved map_x), copyDirect (MapSaving.saveCopy), new (New map… → Create), newFail (New with draft writes
 * refused: asks; Stay), import (Import file… of another map), importSame (Import of a file of map_y itself).
 */
async function withDrafts(how) {
  const ctx = await context();
  const hook = `(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () { if (window.__blockDrafts && (this.name === 'draftFiles' || this.name === 'draftMeta')) throw new DOMException('blocked by the harness', 'QuotaExceededError'); return put.apply(this, arguments); };
  })()`;
  const { page, errors } = await editor(ctx, [hook]);
  await seed(page, 'map_x', ['Alpha']);
  await seed(page, 'map_y', ['Yolo']);
  await page.evaluate(() => window.__editor.saving.openSaved('map_y', 'Yolo'));
  await rename(page, 'Yolo edited');
  await settle(page);
  await page.evaluate(() => window.__editor.saving.swapTo(() => window.__editor.saving.readSaved('map_x', 'Alpha')));
  await rename(page, 'X edited');
  await settle(page);
  const before = await raw(ctx);
  const yDraft = draftTexts(before, 'map_y');
  await toastLog(page);
  let detail = '';
  let good = false;
  if (how === 'copy' || how === 'copyDirect') {
    if (how === 'copy') {
      await otherTabSaves(ctx, 'map_x', 'Theirs');
      await key(page, 'Control+s');
      await waitAsk(page);
      const q = await askState(page);
      detail += `asked "${q?.title}" [${q?.buttons}]; `;
      await page.click('#ed-ask-dialog button[data-choice="copy"]:not([hidden])');
    } else await page.evaluate(() => window.__editor.saving.saveCopy());
    await page.waitForFunction(() => !window.__editor.saving.isDirty(), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(300);
    const now = await current(page);
    const after = await raw(ctx);
    const copyId = now.id;
    const xSame = nameOf(fileText(after, 'map_x')) === (how === 'copy' ? 'Theirs' : 'Alpha');
    const copySaved = copyId !== 'map_x' && nameOf(fileText(after, copyId)) === 'X edited copy';
    const yKept = JSON.stringify(draftTexts(after, 'map_y')) === JSON.stringify(yDraft);
    good = xSame && copySaved && yKept && !now.dirty && errors.length === 0;
    detail += `now ${now.id}/${now.name} dirty ${now.dirty}; said [${(await toastLog(page)).join(' | ')}]; ${sum(after)}; map_y's draft ${yKept ? 'kept (exact bytes)' : 'CHANGED/LOST'}; map_x's draft ${draftTexts(after, 'map_x').length ? 'kept' : 'cleared (its changes are in the copy)'}`;
  } else if (how === 'new' || how === 'newFail') {
    if (how === 'newFail') {
      await page.evaluate(() => (window.__blockDrafts = true));
      await rename(page, 'X edited more');
    }
    await page.evaluate(() => window.__editor.saving.newMapDialog());
    await page.click('#ed-new-create');
    let q = null;
    if (how === 'newFail') {
      await waitAsk(page);
      q = await askState(page);
      await page.keyboard.press('Escape'); // closing it is Stay
      await page.waitForTimeout(300);
      await page.evaluate(() => (window.__blockDrafts = false));
    } else await page.waitForFunction((id) => window.__editor.doc.metadata.id !== id, 'map_x', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(300);
    const now = await current(page);
    if (how === 'newFail') await settle(page);
    const after = await raw(ctx);
    const yKept = JSON.stringify(draftTexts(after, 'map_y')) === JSON.stringify(yDraft);
    const xSaved = sameRows(before, after, SAVED);
    if (how === 'new') good = now.id !== 'map_x' && draftTexts(after, 'map_x').map(nameOf).join() === 'X edited' && yKept && xSaved && errors.length === 0;
    else good = !!q && now.id === 'map_x' && now.name === 'X edited more' && now.dirty && yKept && xSaved && draftTexts(after, 'map_x').map(nameOf).join() === 'X edited' && errors.length === 0; // (its last kept draft; writes were refused, and said)
    detail += `${q ? `asked "${q.title}: ${q.msg}" [${q.buttons}], Escape; ` : ''}now ${now.id}/${now.name} dirty ${now.dirty}; said [${(await toastLog(page)).join(' | ')}]; ${sum(after)}; saved rows ${xSaved ? 'unchanged' : 'CHANGED'}; map_y's draft ${yKept ? 'kept (exact bytes)' : 'CHANGED/LOST'}`;
    if (how === 'newFail') {
      // Undo still there: the map came back with its history.
      const undo = await page.evaluate(() => window.__editor.history.canUndo);
      detail += `; Undo available ${undo}`;
      good &&= undo;
    }
  } else {
    const target = how === 'importSame' ? 'map_y' : 'map_i';
    const doc = await page.evaluate((target) => {
      const d = JSON.parse(JSON.stringify(window.__editor.doc));
      d.metadata = { ...d.metadata, id: target, name: target === 'map_y' ? 'Yolo from file' : 'Imported' };
      return d;
    }, target);
    await page.setInputFiles('#ed-import-file', { name: 'imported.cmap.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
    await page.waitForFunction((t) => window.__editor.doc.metadata.id === t, target, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(300);
    const now = await current(page);
    const after = await raw(ctx);
    const yKept = JSON.stringify(draftTexts(after, 'map_y')) === JSON.stringify(yDraft);
    good = now.id === target && draftTexts(after, 'map_x').map(nameOf).join() === 'X edited' && yKept && sameRows(before, after, SAVED) && errors.length === 0;
    detail += `now ${now.id}/${now.name} dirty ${now.dirty}; said [${(await toastLog(page)).join(' | ')}]; ${sum(after)}; map_y's draft ${yKept ? 'kept (exact bytes)' : 'CHANGED/LOST'}`;
    if (how === 'importSame') {
      // Save of the imported map_y: it has no base, so it asks; Replace; map_y's other draft (Yolo edited) stays.
      await rename(page, 'Yolo from file, edited');
      await key(page, 'Control+s');
      const asked = await waitAsk(page);
      const q = await askState(page);
      await page.click('#ed-ask-dialog button[data-choice="replace"]:not([hidden])');
      await page.waitForFunction(() => !window.__editor.saving.isDirty(), null, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(300);
      const fin = await raw(ctx);
      const yStill = draftTexts(fin, 'map_y').some((t) => yDraft.includes(t));
      good &&= asked && nameOf(fileText(fin, 'map_y')) === 'Yolo from file, edited' && versionTexts(fin, 'map_y').map(nameOf).includes('Yolo') && yStill;
      detail += `; its Save asked ${asked} ("${q?.title}"), Replace: ${sum(fin)}; the earlier map_y draft ${yStill ? 'kept' : 'LOST'}`;
    }
  }
  const label = { copy: 'Save as a copy (from "Saved somewhere else")', copyDirect: 'Save as a copy (saveCopy)', new: 'New map… → Create', newFail: 'New map… with draft writes refused (asks; Escape = Stay)', import: 'Import of another map', importSame: 'Import of a file of the map that has a draft' }[how];
  record(`2 ${label}, with drafts of the current map and of another: no draft dropped, saved copies untouched`, good, `${detail}${errors.length ? `; errors ${errors}` : ''}`);
  await ctx.close();
}

// ================================================================ 3. drafts from before sessions
/**
 * map_x saved (Alpha, then Beta). A draft "Old draft" from before sessions: `where` 'idb' (a draftMeta row keyed
 * map_x, no mapId/session/base/doc) or 'ls' (localStorage cs.editor.drafts [{map,savedAt}]) or 'autosave'
 * (cs.editor.autosave {map,savedAt}). Draft time `age`: 'older' (before Beta) or 'newer'. Then a new editor page:
 * Open… must list it; open the saved map_x, edit, Save (and after another tab saves, Replace): the old draft stays.
 * Then open the draft itself, Save (asks if older; Replace): now it is cleared (that save covers it).
 */
async function legacyDraft(where, age) {
  const ctx = await context();
  const { page: p0 } = await editor(ctx);
  await seed(p0, 'map_x', ['Alpha', 'Beta']);
  const entry = await p0.evaluate(() => window.__lib.localMapEntry('map_x'));
  const at = new Date(Date.parse(entry.updatedAt) + (age === 'older' ? -30000 : 30000)).toISOString();
  await p0.evaluate(
    async ([where, at]) => {
      const doc = JSON.parse(JSON.stringify(window.__editor.doc));
      doc.metadata = { ...doc.metadata, id: 'map_x', name: 'Old draft', updatedAt: at };
      const text = JSON.stringify(doc);
      if (where === 'idb') {
        const db = await new Promise((res) => (indexedDB.open('tiletrigger-maps').onsuccess = (e) => res(e.target.result)));
        const t = db.transaction(['draftMeta', 'draftFiles'], 'readwrite');
        t.objectStore('draftMeta').put({ id: 'map_x', name: 'Old draft', savedAt: at, bytes: text.length });
        t.objectStore('draftFiles').put({ id: 'map_x', text });
        await new Promise((r) => (t.oncomplete = r));
        db.close();
      } else if (where === 'ls') localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: doc, savedAt: at }]));
      else localStorage.setItem('cs.editor.autosave', JSON.stringify({ map: doc, savedAt: at }));
    },
    [where, at],
  );
  await p0.close();
  const { page, errors } = await editor(ctx);
  const start = await raw(ctx);
  const draftKeys = await page.evaluate(() => window.__lib.listDraftEntries().map((d) => `${d.key}=${d.name}`));
  // Open… lists it.
  await page.evaluate(() => window.__editor.saving.openDialog());
  await page.waitForTimeout(500);
  const rows = await page.evaluate(() => [...document.querySelectorAll('#ed-library li.draft button')].map((b) => b.textContent));
  await page.evaluate(() => document.getElementById('ed-open-dialog').close());
  const listed = rows.some((t) => /Old draft/.test(t));
  // Open the saved map, edit, Save: the old draft is not covered by it.
  await page.evaluate(() => window.__editor.saving.openSaved('map_x', 'Beta'));
  await rename(page, 'Beta 2');
  await settle(page);
  await toastLog(page);
  await key(page, 'Control+s');
  await page.waitForFunction(() => !window.__editor.saving.isDirty(), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(200);
  const afterSave = await raw(ctx);
  const keptAfterSave = draftTexts(afterSave, 'map_x').map(nameOf).includes('Old draft');
  // Another tab saves; edit; Save asks; Replace: still not covered.
  await otherTabSaves(ctx, 'map_x', 'Theirs');
  await rename(page, 'Beta 3');
  await settle(page);
  await key(page, 'Control+s');
  const asked = await waitAsk(page);
  await page.click('#ed-ask-dialog button[data-choice="replace"]:not([hidden])');
  await page.waitForFunction(() => !window.__editor.saving.isDirty(), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(200);
  const afterReplace = await raw(ctx);
  const keptAfterReplace = draftTexts(afterReplace, 'map_x').map(nameOf).includes('Old draft');
  const said1 = await toastLog(page);
  // Open the old draft itself (Open… row), Save it: asks (its base is older or none); Replace; cleared then.
  await page.evaluate(() => window.__editor.saving.openDialog());
  await page.waitForTimeout(400);
  const clicked = await page.evaluate(() => {
    const b = [...document.querySelectorAll('#ed-library li.draft button')].find((x) => /Old draft/.test(x.textContent));
    b?.click();
    return !!b;
  });
  await page.waitForFunction(() => window.__editor.doc.metadata.name === 'Old draft', null, { timeout: 15000 }).catch(() => {});
  const opened = await current(page);
  await key(page, 'Control+s');
  await page.waitForFunction(() => !window.__editor.saving.isDirty() || document.querySelector('#ed-ask-dialog[open]'), null, { timeout: 15000 }).catch(() => {});
  const q = await askState(page);
  if (q) await page.click('#ed-ask-dialog button[data-choice="replace"]:not([hidden])');
  await page.waitForFunction(() => !window.__editor.saving.isDirty(), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
  const fin = await raw(ctx);
  const said2 = await toastLog(page);
  const cleared = !draftTexts(fin, 'map_x').map(nameOf).includes('Old draft') && nameOf(fileText(fin, 'map_x')) === 'Old draft';
  const versionsKept = ['Alpha', 'Beta', 'Beta 2', 'Theirs', 'Beta 3'].every((n) => versionTexts(fin, 'map_x').map(nameOf).includes(n));
  const good = listed && keptAfterSave && asked && keptAfterReplace && clicked && opened.name === 'Old draft' && cleared && versionsKept && errors.length === 0;
  record(
    `3 a draft from before sessions (${where === 'idb' ? 'IndexedDB row keyed by the bare map id' : where === 'ls' ? 'localStorage cs.editor.drafts' : 'localStorage cs.editor.autosave'}, ${age} than the save): found; a Save and a Replace that don't cover it keep it; Save of it clears it`,
    good,
    `at start ${sum(start)}; listed [${draftKeys}] Open… rows [${rows.map((r) => r.slice(0, 60))}]; after Save ${keptAfterSave ? 'kept' : 'LOST'}; Replace asked ${asked}, after it ${keptAfterReplace ? 'kept' : 'LOST'}; said [${said1.join(' | ')}]; opened it: ${opened.name} dirty ${opened.dirty}; its Save ${q ? `asked "${q.title}" → Replace` : 'went through'}; said [${said2.join(' | ')}]; end ${sum(fin)}${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

/** Two localStorage drafts of one map: cs.editor.drafts (older) and cs.editor.autosave (newer), and the reverse; and one of a key IndexedDB already has newer. Which survive the move? */
async function legacyBoth(order) {
  const ctx = await context();
  const { page: p0 } = await editor(ctx);
  await seed(p0, 'map_x', ['Alpha']);
  await p0.evaluate(async (order) => {
    const mk = (name, at) => {
      const doc = JSON.parse(JSON.stringify(window.__editor.doc));
      doc.metadata = { ...doc.metadata, id: 'map_x', name, updatedAt: at };
      return doc;
    };
    const t1 = '2026-12-20T09:00:00.000Z';
    const t2 = '2026-12-20T09:05:00.000Z';
    if (order === 'autosave-newer') {
      localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: mk('List draft (older)', t1), savedAt: t1 }]));
      localStorage.setItem('cs.editor.autosave', JSON.stringify({ map: mk('Autosave (newer)', t2), savedAt: t2 }));
    } else if (order === 'list-newer') {
      localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: mk('List draft (newer)', t2), savedAt: t2 }]));
      localStorage.setItem('cs.editor.autosave', JSON.stringify({ map: mk('Autosave (older)', t1), savedAt: t1 }));
    } else {
      // IndexedDB already has a bare-key draft, newer; localStorage has an older, different one of the same map.
      const doc = mk('IDB draft (newer)', t2);
      const text = JSON.stringify(doc);
      const db = await new Promise((res) => (indexedDB.open('tiletrigger-maps').onsuccess = (e) => res(e.target.result)));
      const t = db.transaction(['draftMeta', 'draftFiles'], 'readwrite');
      t.objectStore('draftMeta').put({ id: 'map_x', name: 'IDB draft (newer)', savedAt: t2, bytes: text.length });
      t.objectStore('draftFiles').put({ id: 'map_x', text });
      await new Promise((r) => (t.oncomplete = r));
      db.close();
      localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: mk('LS draft (older)', t1), savedAt: t1 }]));
    }
  }, order);
  const start = await raw(ctx);
  await p0.close();
  const { page, errors } = await editor(ctx);
  const listed = await page.evaluate(() => window.__lib.listDraftEntries().map((d) => d.name));
  const after = await raw(ctx);
  const names = [...draftTexts(after, 'map_x').map(nameOf), ...Object.values(after.ls).filter((v) => /"map"/.test(v)).map(() => '(ls)')];
  const startNames = order === 'autosave-newer' ? ['List draft (older)', 'Autosave (newer)'] : order === 'list-newer' ? ['List draft (newer)', 'Autosave (older)'] : ['IDB draft (newer)', 'LS draft (older)'];
  const lost = startNames.filter((n) => !names.includes(n) && !listed.includes(n));
  const newest = startNames.find((n) => /newer/.test(n));
  // The newest must be found; the other (older, of the same map, same pre-session key) is reported.
  const good = listed.includes(newest) && errors.length === 0;
  record(
    `3 two pre-session drafts of one map (${order}): the newest is found${lost.length ? ` (dropped at the move: ${lost})` : ''}`,
    good,
    `before ${sum(start)}; listed [${listed}]; after the move ${sum(after)}; dropped: [${lost}]${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

/** After a reload, with a pre-session draft keyed by the bare id (older than the save) and the saved map being edited: what comes back, and what is said. */
async function legacyResume() {
  const ctx = await context();
  const { page, errors } = await editor(ctx);
  await seed(page, 'map_x', ['Alpha', 'Beta']);
  await page.evaluate(async () => {
    const doc = JSON.parse(JSON.stringify(window.__editor.doc));
    doc.metadata = { ...doc.metadata, id: 'map_x', name: 'Old draft', updatedAt: '2026-12-20T09:00:00.000Z' };
    const text = JSON.stringify(doc);
    const db = await new Promise((res) => (indexedDB.open('tiletrigger-maps').onsuccess = (e) => res(e.target.result)));
    const t = db.transaction(['draftMeta', 'draftFiles'], 'readwrite');
    t.objectStore('draftMeta').put({ id: 'map_x', name: 'Old draft', savedAt: '2026-12-20T09:00:00.000Z', bytes: text.length });
    t.objectStore('draftFiles').put({ id: 'map_x', text });
    await new Promise((r) => (t.oncomplete = r));
    db.close();
  });
  await page.evaluate(() => window.__editor.saving.openSaved('map_x', 'Beta'));
  await page.waitForTimeout(200);
  const before = await raw(ctx);
  await page.reload();
  await ready(page);
  await page.waitForTimeout(1500);
  const now = await current(page);
  const said = await toastNow(page);
  const after = await raw(ctx);
  const unchanged = diff(before, after).filter((n) => n !== 'draftMeta' && n !== 'draftFiles').length === 0 && draftTexts(after, 'map_x').map(nameOf).includes('Old draft');
  // Honest only if it says a newer save is there (it opened an older draft over a clean saved map).
  const good = unchanged && (now.name !== 'Old draft' || /newer save/.test(said)) && errors.length === 0;
  record(
    '3 a reload while editing the saved map, with a pre-session draft (older than the save) of it: what comes back is said for what it is',
    good,
    `came back: ${now.id}/${now.name} dirty ${now.dirty}; said "${said}"; stores ${unchanged ? 'unchanged' : `CHANGED ${diff(before, after)}`}${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

// ================================================================ 4. a Save whose draft cleanup is cut short
/**
 * `how`: reload (the page reloads the moment Save resolves), slowSave (Save held up past the 400 ms autosave: another
 * connection holds the stores; the autosave fires during the Save), blockDelete (the draft delete in Save's write
 * throws), noIdb (the localStorage fallback: its Save never clears drafts). Then a reload: what comes back and is said.
 */
async function cleanup(how) {
  const ctx = await context();
  const hooks = [];
  if (how === 'blockDelete')
    hooks.push(`(() => { const del = IDBObjectStore.prototype.delete; IDBObjectStore.prototype.delete = function () { if (window.__blockDel && this.name === 'draftMeta') throw new DOMException('blocked by the harness', 'UnknownError'); return del.apply(this, arguments); }; })()`);
  if (how === 'noIdb') hooks.push(`Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })`);
  const { page, errors } = await editor(ctx, hooks);
  await seed(page, 'map_x', ['Alpha']);
  await page.evaluate(() => window.__editor.saving.openSaved('map_x', 'Alpha'));
  await rename(page, 'Mine');
  await settle(page);
  const before = await raw(ctx);
  await toastLog(page);
  let r;
  if (how === 'slowSave') {
    await rename(page, 'Mine 2');
    // Hold the stores from another connection for 900 ms, then Save at once (before the 400 ms autosave).
    r = await page.evaluate(async () => {
      const db = await new Promise((res) => (indexedDB.open('tiletrigger-maps').onsuccess = (e) => res(e.target.result)));
      const t = db.transaction(['meta'], 'readwrite');
      const st = t.objectStore('meta');
      const end = performance.now() + 900;
      const spin = () => {
        if (performance.now() < end) st.get('nothing').onsuccess = spin;
      };
      spin();
      const ok = await window.__editor.saving.save();
      db.close();
      return ok;
    });
  } else {
    if (how === 'blockDelete') await page.evaluate(() => (window.__blockDel = true));
    r = await page.evaluate(() => window.__editor.saving.save());
  }
  const said = await toastLog(page);
  // Reload at once.
  await page.reload();
  await ready(page);
  await page.waitForTimeout(1500);
  const now = await current(page);
  const back = await toastNow(page);
  const after = await raw(ctx);
  let good;
  const savedName = how === 'noIdb' ? JSON.parse(after.ls['cs.maps.index'] ?? '[]').map((e) => e.name).join() : nameOf(fileText(after, 'map_x'));
  const want = how === 'slowSave' ? 'Mine 2' : 'Mine';
  const draftsLeft = how === 'noIdb' ? JSON.parse(after.ls['cs.editor.drafts'] ?? '[]').map((d) => d.map?.metadata?.name) : draftTexts(after, 'map_x').map(nameOf);
  if (how === 'blockDelete') good = r === false && sameRows(before, after, SAVED) && draftsLeft.includes('Mine') && now.name === 'Mine';
  else good = r === true && savedName === want && (draftsLeft.length === 0 || /newer save|already saved|saved/.test(back) || !now.dirty);
  // (A draft that is the same as the save, brought back as "unsaved changes" with "a newer save is in your maps", is not a loss; reported.)
  record(
    `4 Save then the page reloads at once (${{ reload: 'plain', slowSave: 'Save held past the autosave', blockDelete: "the Save's draft delete throws", noIdb: 'no IndexedDB: the localStorage fallback' }[how]}): saved file intact; what comes back is said for what it is`,
    good && errors.length === 0,
    `Save ${r}; said [${said.join(' | ')}]; after reload: ${now.id}/${now.name} dirty ${now.dirty}, said "${back}"; saved: ${savedName}; drafts left [${draftsLeft}]; ${sum(after)}${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

// ================================================================ 5. no storage, storage that won't open, reads that fail
/**
 * map_x saved (Alpha, Beta) with a draft (Draft); then an editor page where `how`: noIdb (window.indexedDB removed),
 * openFails (indexedDB.open fires error), getThrows (IDBObjectStore.get on `files` throws), getEmpty (it finds nothing),
 * getErrors (its request fails, asynchronously). What is said; then Open… map_x, edit and Save; the stores read raw
 * before and after must be equal for what was there (exact rows), and a later healthy page still finds it all.
 */
async function storage(how) {
  const ctx = await context();
  const { page: p0 } = await editor(ctx);
  await seed(p0, 'map_x', ['Alpha', 'Beta']);
  await p0.evaluate(() => window.__editor.saving.openSaved('map_x', 'Beta'));
  await rename(p0, 'Draft');
  await settle(p0);
  await p0.close();
  const before = await raw(ctx);
  const hook = {
    noIdb: `Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })`,
    noIdbSame: `Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })`,
    openFails: `(() => { const f = IDBFactory.prototype.open; IDBFactory.prototype.open = function (name) { return f.call(this, name, 1); }; })()`, // (VersionError: the database is at 2)
    getThrows: `(() => { const g = IDBObjectStore.prototype.get; IDBObjectStore.prototype.get = function () { if (this.name === 'files') throw new DOMException('read failed (harness)', 'UnknownError'); return g.apply(this, arguments); }; })()`,
    getEmpty: `(() => { const g = IDBObjectStore.prototype.get; IDBObjectStore.prototype.get = function () { if (this.name === 'files') return g.call(this, '__nothing__'); return g.apply(this, arguments); }; })()`,
    getErrors: `(() => { const g = IDBObjectStore.prototype.get; IDBObjectStore.prototype.get = function () { if (this.name === 'files') { const r = g.call(this, '__nothing__'); r.addEventListener('success', (e) => { e.stopImmediatePropagation(); try { this.transaction.abort(); } catch {} }, { once: true }); return r; } return g.apply(this, arguments); }; })()`,
  }[how];
  const { page, errors } = await editor(ctx, [hook]);
  await page.waitForTimeout(800);
  const atStart = [await toastNow(page), ...(await toastLog(page))].filter(Boolean);
  const inDb = await page.evaluate(() => window.__lib.localMapsInDatabase());
  const listed = await page.evaluate(() => ({ maps: window.__lib.listLocalMaps().map((e) => e.name), drafts: window.__lib.listDraftEntries().map((d) => d.name) }));
  // Open… map_x (as the list's button does), then edit and Save.
  const opened = await page.evaluate(() => window.__editor.saving.swapTo(() => window.__editor.saving.readSaved('map_x', 'Beta')));
  const now = await current(page);
  const saidOpen = await toastLog(page);
  await rename(page, 'After');
  // (noIdbSame: the map being saved is map_x itself, as an Import of its file would make it.)
  if (how === 'noIdbSame') await page.evaluate(() => window.__editor.run('Make it map_x', { kind: 'setMetadata', before: { id: window.__editor.doc.metadata.id }, after: { id: 'map_x' } }));
  await settle(page);
  const saved = await page.evaluate(() => window.__editor.saving.save());
  await page.waitForTimeout(300);
  const saidSave = await toastLog(page);
  const q = await askState(page);
  if (q) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }
  await page.close();
  const after = await raw(ctx);
  const changed = diff(before, after);
  // What was there before is still there, exact: the saved file and versions of map_x, and its draft.
  const xFileSame = fileText(after, 'map_x') === fileText(before, 'map_x');
  const versionsKept = versionTexts(before, 'map_x').every((t) => versionTexts(after, 'map_x').includes(t));
  const draftKept = draftTexts(before, 'map_x').every((t) => draftTexts(after, 'map_x').includes(t) || Object.values(after.ls).some((v) => v.includes(JSON.stringify(t).slice(1, 200))));
  // A healthy page afterwards (it moves fallback saves in): every earlier save still reachable (file, a version, or a draft).
  const h = await ctx.newPage();
  await h.goto(`${BASE}/verify.html`);
  const healthy = await h.evaluate(async () => {
    const L = await import('/src/localMaps.ts');
    await L.initLocalMaps();
    const file = await L.readLocalMap('map_x');
    const versions = await Promise.all(L.listVersions('map_x').map((v) => L.readVersionText(v.key)));
    const drafts = await Promise.all(L.listDraftEntries().map((d) => L.readDraftText(d.key)));
    return { file, versions, drafts };
  });
  await h.close();
  const reach = [healthy.file, ...healthy.versions, ...healthy.drafts].filter(Boolean);
  const all = [fileText(before, 'map_x'), ...versionTexts(before, 'map_x'), ...draftTexts(before, 'map_x')];
  const stillReachable = all.every((t) => reach.includes(t)) && (!saved || reach.some((t) => nameOf(t) === 'After'));
  // Without the database the maker must be told the library isn't there (at start, in Open…, or when saving);
  // with failed reads, that the map can't be read.
  const told = how.startsWith('noIdb') || how === 'openFails' ? [...atStart, ...saidOpen, ...saidSave].some((t) => /browser storage|IndexedDB|unavailable|not available|isn't available/i.test(t) && !/not found in local storage/.test(t)) : [...saidOpen, ...saidSave].some((t) => /can't be (read|opened)|couldn't|could not/i.test(t));
  // (getEmpty: the file reads as missing, so its newest version opens and Save keeps it over the file: the file's
  // bytes are then expected to change, and must still be reachable, as a version.)
  const good = (xFileSame || how === 'getEmpty') && versionsKept && draftKept && stillReachable && told && errors.length === 0;
  record(
    `5 ${{ noIdb: 'no IndexedDB (removed before scripts)', noIdbSame: 'no IndexedDB, and map_x saved there too (as an Import of its file)', openFails: 'IndexedDB open fails', getThrows: "reads of 'files' throw", getEmpty: "reads of 'files' find nothing", getErrors: "reads of 'files' fail (request error, async)" }[how]}: the editor says so; nothing stored is overwritten or deleted`,
    good,
    `in database ${inDb}; listed maps [${listed.maps}] drafts [${listed.drafts}]; said at start [${atStart.join(' | ')}]; Open… map_x ${opened} → ${now.id}/${now.name} dirty ${now.dirty}, said [${saidOpen.join(' | ')}]; Save ${saved}, said [${saidSave.join(' | ')}]${q ? `, asked "${q.title}: ${q.msg}"` : ''}; stores changed: [${changed}]; map_x file ${xFileSame ? 'same bytes' : 'CHANGED'}, versions ${versionsKept ? 'kept' : 'LOST'}, draft ${draftKept ? 'kept' : 'LOST'}; after ${sum(after)}; a healthy page later reaches every earlier copy: ${stillReachable}, and finds file=${nameOf(healthy.file)} versions [${healthy.versions.map(nameOf)}] drafts [${healthy.drafts.map(nameOf)}]${errors.length ? `; errors ${errors}` : ''}`,
  );
  await ctx.close();
}

const only = process.argv[2];
const run = async (part, f) => {
  if (only && only !== part) return;
  try {
    await f();
  } catch (e) {
    record(`${part}: harness`, false, e.stack);
  }
};
await run('ask', async () => {
  for (const how of ['cancel', 'escape', 'close', 'requestClose'].filter((h) => !process.argv[3] || h === process.argv[3])) await askDismissed(how);
  if (process.argv[3]) return;
  await undoAfterRefused();
  await undoAfterSave();
});
await run('copy', async () => {
  for (const how of ['copy', 'copyDirect', 'new', 'newFail', 'import', 'importSame']) await withDrafts(how);
});
await run('legacy', async () => {
  for (const where of ['idb', 'ls', 'autosave']) for (const age of ['older', 'newer']) await legacyDraft(where, age);
  for (const order of ['autosave-newer', 'list-newer', 'idb-newer']) await legacyBoth(order);
  await legacyResume();
});
await run('cleanup', async () => {
  for (const how of ['reload', 'slowSave', 'blockDelete', 'noIdb'].filter((h) => !process.argv[3] || h === process.argv[3])) await cleanup(how);
});
await run('storage', async () => {
  for (const how of ['noIdb', 'noIdbSame', 'openFails', 'getThrows', 'getEmpty', 'getErrors']) await storage(how);
});
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
