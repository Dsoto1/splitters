// Real-browser check of MapMaker's local map store (packages/client/src/localMaps.ts) on integrated main.
// Pages in one browser context share IndexedDB and localStorage, as tabs do; a tab without IndexedDB is a page whose
// `indexedDB` is removed before any script runs. Every "fresh page" is a new page that imports the module anew.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE ?? 'http://127.0.0.1:5391';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};

const T = '2026-12-19T12:00:00.000Z';
const T1 = '2026-12-19T12:00:01.000Z';
const T_OLD = '2026-12-19T11:59:55.000Z';
const file = (name, at, id = 'map_x') => JSON.stringify({ formatVersion: 79, metadata: { id, name, updatedAt: at } });

/** A tab: a page on the blank route; `noIdb` removes IndexedDB first; `init` scripts run before the page's own. */
async function tab(ctx, { noIdb = false, init = [] } = {}) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  page error:', e.message));
  if (noIdb) await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }));
  for (const s of init) await page.addInitScript(s);
  await page.goto(`${BASE}/verify.html`);
  return page;
}
/** Runs `fn(L, arg)` in the page with the library opened there (imported and initialised once per page). */
const lib = (page, fn, arg) =>
  page.evaluate(
    async ([src, a]) => {
      const L = await import('/src/localMaps.ts');
      if (!window.__opened) {
        window.__opened = true;
        await L.initLocalMaps();
      }
      return new Function('L', 'a', `return (${src})(L, a);`)(L, a);
    },
    [fn.toString(), arg],
  );
/** What a fresh page finds for `id`: the file's bytes, its card, its versions (name and bytes) and drafts. */
async function fresh(ctx, id = 'map_x') {
  const p = await tab(ctx);
  const out = await lib(
    p,
    async (L, id) => {
      const text = await L.readLocalMap(id);
      const entry = L.localMapEntry(id) ?? null;
      const versions = await Promise.all(L.listVersions(id).map(async (v) => ({ key: v.key, text: await L.readVersionText(v.key) })));
      const drafts = await Promise.all(L.listDraftEntries().filter((d) => d.id === id).map(async (d) => ({ key: d.key, text: await L.readDraftText(d.key ?? d.id) })));
      return { text, entry, versions, drafts };
    },
    id,
  );
  await p.close();
  const name = (t) => (t ? JSON.parse(t).metadata.name : null);
  return { ...out, saved: name(out.text), versionNames: out.versions.map((v) => name(v.text)), draftNames: out.drafts.map((d) => name(d.text)) };
}

// ---------------------------------------------------------------- MR06 equal-time and its controls
/**
 * Tab A (no IndexedDB) saves map_x First at T; tab B (IndexedDB) opens and moves it in (`older`: an Older version saved
 * first). A deletes map_x (the fallback's note). B saves `later` over First, as MapMaker's Save does (checked against
 * First). `when`: before page C opens; as C reads `store` (draftMeta or versionMeta); or not at all ('none').
 * `note`: change the note before C opens ('strip' its token, or 'other' token). Returns what a fresh page finds.
 */
async function equalTime({ when, older = false, store = 'draftMeta', same = true, note = null }) {
  const ctx = await browser.newContext();
  if (older) {
    const p0 = await tab(ctx);
    const ok = await lib(p0, (L, a) => L.writeLocalMapVersion({ id: 'map_x', name: 'Older', updatedAt: a.at }, a.text), { at: T_OLD, text: file('Older', T_OLD) });
    if (!ok) throw new Error('older version not written');
    await p0.close();
  }
  const a = await tab(ctx, { noIdb: true });
  if (!(await lib(a, (L, x) => L.writeLocalMap({ id: 'map_x', name: 'First', updatedAt: x.at }, x.text), { at: T, text: file('First', T) }))) throw new Error('A save');
  const b = await tab(ctx);
  const first = await lib(b, async (L) => ({ entry: L.localMapEntry('map_x'), text: await L.readLocalMap('map_x') }));
  if (first.entry?.name !== 'First') throw new Error(`B did not move First in (${JSON.stringify(first.entry)})`);
  await lib(a, (L) => L.deleteLocalMap('map_x'));
  const noteBefore = await a.evaluate(() => JSON.parse(localStorage.getItem('cs.maps.deleted') ?? '[]').at(-1));
  if (note) {
    await a.evaluate((how) => {
      const notes = JSON.parse(localStorage.getItem('cs.maps.deleted'));
      if (how === 'strip') delete notes.at(-1).rev;
      else notes.at(-1).rev = 'another';
      localStorage.setItem('cs.maps.deleted', JSON.stringify(notes));
    }, note);
  }
  const at = same ? T : T1;
  const laterText = file('Later', at);
  if (same && laterText.length !== first.text.length) throw new Error('lengths differ');
  const later = () =>
    lib(b, (L, x) => L.saveLocalMapChecked({ id: 'map_x', name: 'Later', updatedAt: x.at }, x.text, { base: { updatedAt: x.base.updatedAt, bytes: x.base.bytes }, maxFormat: 999 }), { at, text: laterText, base: first.entry });
  let saving = null;
  let saveResult = null;
  if (when === 'before') {
    saveResult = await later();
    if (!saveResult.ok) throw new Error(`B's save refused ${JSON.stringify(saveResult)}`);
  }
  const init = [];
  if (when === 'during') {
    // Page C: B's save starts as C first reads `store` (wrapping IDBObjectStore's reads).
    init.push(
      `(() => { const want = ${JSON.stringify(store)}; let fired = false; for (const m of ['get', 'getAll', 'getAllKeys', 'openCursor']) { const f = IDBObjectStore.prototype[m]; IDBObjectStore.prototype[m] = function (...args) { if (!fired && this.name === want) { fired = true; window.hit(); } return f.apply(this, args); }; } })()`,
    );
  }
  let fired = false;
  if (when === 'during') await ctx.exposeBinding('hit', () => void ((fired = true), (saving = later())));
  const c = await tab(ctx, { init });
  await lib(c, () => true);
  if (when === 'during') {
    if (!fired) throw new Error(`C never read ${store}`);
    saveResult = await saving;
  }
  const found = await fresh(ctx);
  await ctx.close();
  return { ...found, laterText, firstText: first.text, firstRev: first.entry.rev, noteBefore, saveResult };
}

async function mr06EqualTime() {
  for (const older of [false, true]) {
    const h = older ? ', with an older version' : '';
    for (const [when, store] of [['during', 'draftMeta'], ['during', 'versionMeta'], ['before', null]]) {
      const label = when === 'before' ? 'made before page C opens' : `made as page C reads ${store}`;
      const f = await equalTime({ when, older, store: store ?? 'draftMeta' });
      // No loss either way: B's Save went through and a fresh page opens it (exact bytes); or C's delete came first
      // (B's Save then found another copy and was refused, as MapMaker's "Saved somewhere else" asks) and the stored
      // copy is what the delete leaves (none, or the older version, exact bytes).
      const through = f.saveResult?.ok && f.saved === 'Later' && f.text === f.laterText && (!older || f.versionNames.includes('Older'));
      const refused = f.saveResult && !f.saveResult.ok && f.saveResult.reason === 'conflict' && (older ? f.saved === 'Older' && f.text === file('Older', T_OLD) : f.saved === null);
      const how = through ? 'saved; a fresh page opens it' : refused ? `C's delete first; B's Save refused (asks), stored: ${f.saved}` : 'LOST';
      record(`MR06 equal-time: B's Save ${label}${h}: nothing lost`, !!(through || refused), `${how}; bytes ${f.text === f.laterText ? 'B\'s' : f.text === null ? 'none' : 'other'}, versions [${f.versionNames}], note rev ${f.noteBefore?.rev === f.firstRev ? 'is the copy\'s' : JSON.stringify(f.noteBefore)}`);
    }
  }
  for (const older of [false, true]) {
    const f = await equalTime({ when: 'none', older });
    const ok = older ? f.saved === 'Older' && f.text === file('Older', T_OLD) : f.saved === null;
    record(`MR06 control: no Save, the delete is done${older ? ' (the older version back, exact bytes)' : ''}`, ok, `saved ${f.saved}`);
  }
  {
    const f = await equalTime({ when: 'before', same: false });
    record('MR06 control: B\'s Save a second later stays, exact bytes', f.saved === 'Later' && f.text === f.laterText, `saved ${f.saved}`);
  }
  {
    const f = await equalTime({ when: 'none', note: 'strip' });
    // Since MR06-L (ecd9e89c4): such a note can't tell the copy from a Save of the same time and length, so a copy that
    // has a token is kept (a deleted map can come back rather than a Save be lost).
    record('MR06-L control: a note without a token (an older build\'s) keeps a copy that has one, exact bytes', !!f.firstRev && f.saved === 'First' && f.text === f.firstText, `saved ${f.saved}, its token ${f.firstRev ? 'there' : 'missing'}`);
  }
  {
    const f = await equalTime({ when: 'none', note: 'other' });
    record('MR06 control: a note with another token leaves the copy, exact bytes', f.saved === 'First' && f.text === f.firstText, `saved ${f.saved}`);
  }
}

// ---------------------------------------------------------------- MR05: a stale edit of the same time and length
async function mr05(noIdb) {
  const where = noIdb ? 'the localStorage fallback' : 'IndexedDB';
  const ctx = await browser.newContext();
  const a = await tab(ctx, { noIdb });
  const save = (p, name, base, replace = false) =>
    lib(p, (L, x) => L.saveLocalMapChecked({ id: 'map_x', name: x.name, updatedAt: x.at }, x.text, { base: x.base, maxFormat: 999, ...(x.replace ? { replace: true } : {}) }), { name, at: T, text: file(name, T), base, replace });
  const aa = await save(a, 'Rev AA', null);
  const baseAA = await lib(a, (L) => L.localMapEntry('map_x'));
  const b = await tab(ctx, { noIdb });
  const bBase = await lib(b, (L) => L.localMapEntry('map_x'));
  const bb = await save(a, 'Rev BB', { updatedAt: baseAA.updatedAt, bytes: baseAA.bytes, ...(baseAA.rev ? { rev: baseAA.rev } : {}) });
  const cc = await save(b, 'Rev CC', { updatedAt: bBase.updatedAt, bytes: bBase.bytes, ...(bBase.rev ? { rev: bBase.rev } : {}) });
  const afterStale = await fresh(ctx);
  record(`MR05 ${where}: a stale Save of the same time and length is refused, the save in between stays (exact bytes)`, aa.ok && bb.ok && !cc.ok && cc.reason === 'conflict' && afterStale.saved === 'Rev BB' && afterStale.text === file('Rev BB', T), `AA ${aa.ok}, BB ${bb.ok}, CC ${JSON.stringify(cc.ok ? cc : { ok: cc.ok, reason: cc.reason })}, fresh ${afterStale.saved}, versions [${afterStale.versionNames}]`);
  const rep = await save(b, 'Rev CC', { updatedAt: bBase.updatedAt, bytes: bBase.bytes, ...(bBase.rev ? { rev: bBase.rev } : {}) }, true);
  const afterReplace = await fresh(ctx);
  // (In the fallback the fresh pages have IndexedDB: the first moved Rev BB in, so B's Replace, still in localStorage at
  // the same time, meets a database copy no older than it at the next move: kept as a draft, by design, not moved over.)
  const asDraft = afterReplace.drafts.some((d) => d.text === file('Rev CC', T));
  record(`MR05 ${where} control: Replace writes it${noIdb ? ' (in the fallback; a fresh IndexedDB page then keeps it, as the saved file or as a draft, exact bytes)' : ''}`, rep.ok && ((afterReplace.saved === 'Rev CC' && afterReplace.text === file('Rev CC', T)) || (noIdb && asDraft)), `replace ${rep.ok}, fresh ${afterReplace.saved}, versions [${afterReplace.versionNames}], drafts [${afterReplace.draftNames}]`);
  await ctx.close();
}

// ---------------------------------------------------------------- MR06: map files under no list (recovery keys)
async function noList() {
  const stamp = (Date.now() - 120_000).toString(36);
  const key = (s) => `cs.map.map_x.${stamp}${s}`;
  const later = JSON.stringify({ formatVersion: 79, metadata: { id: 'map_x', name: 'BBB', updatedAt: '2026-12-17T12:00:02.000Z' } });
  const f = (n) => JSON.stringify({ formatVersion: 79, metadata: { id: 'map_x', name: n, updatedAt: '2026-12-17T12:00:01.000Z' } });
  const seed = async (ctx, pairs) => {
    const p = await tab(ctx);
    await p.evaluate((kv) => kv.forEach(([k, v]) => localStorage.setItem(k, v)), pairs);
    await p.close();
  };
  const bytes = (r) => r.drafts.map((d) => d.text).sort();
  const left = async (ctx) => {
    const p = await tab(ctx);
    const keys = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('cs.map.map_x.')));
    await p.close();
    return keys;
  };
  {
    const ctx = await browser.newContext();
    await seed(ctx, [[key('aaaa'), f('AAA')], [key('bbbb'), f('BBB')]]);
    const one = await fresh(ctx);
    const two = await fresh(ctx);
    const ok = JSON.stringify(bytes(one)) === JSON.stringify([f('AAA'), f('BBB')]) && JSON.stringify(bytes(two)) === JSON.stringify([f('AAA'), f('BBB')]);
    record('Recovery keys: two of one map and time found in one scan both come back, again on the next page, exact bytes', ok, `drafts [${one.draftNames}] then [${two.draftNames}], source keys left ${(await left(ctx)).length}`);
    await ctx.close();
  }
  {
    const ctx = await browser.newContext();
    await seed(ctx, [[key('aaaa'), f('AAA')]]);
    const one = await fresh(ctx);
    await seed(ctx, [[key('bbbb'), f('BBB')]]);
    const two = await fresh(ctx);
    record('Recovery keys: one found after the other was recovered comes back too, exact bytes', JSON.stringify(bytes(two)) === JSON.stringify([f('AAA'), f('BBB')]), `drafts [${one.draftNames}] then [${two.draftNames}]`);
    await ctx.close();
  }
  {
    const ctx = await browser.newContext();
    await seed(ctx, [[key('aaaa'), f('AAA')], [key('bbbb'), later]]);
    const one = await fresh(ctx);
    record('Recovery keys control: a second apart, both come back, exact bytes', JSON.stringify(bytes(one)) === JSON.stringify([f('AAA'), later].sort()), `drafts [${one.draftNames}]`);
    await ctx.close();
  }
}

// ---------------------------------------------------------------- MR06: a fallback save during another tab's move
/** Tab A (no IndexedDB) saves map_x Rev 1; `when` the move into IndexedDB (tab B) writes, or before B opens, A saves. */
async function move(when, what) {
  const ctx = await browser.newContext();
  const a = await tab(ctx, { noIdb: true });
  await lib(a, (L, x) => L.writeLocalMap({ id: 'map_x', name: 'Rev 1', updatedAt: x.at }, x.text), { at: T, text: file('Rev 1', T) });
  let wrote = null;
  const save = async () => {
    if (what === 'overwrite') {
      const base = await lib(a, (L) => L.localMapEntry('map_x'));
      const text = file('Rev 2', T1);
      const r = await lib(a, (L, x) => L.saveLocalMapChecked({ id: 'map_x', name: 'Rev 2', updatedAt: x.at }, x.text, { base: x.base, maxFormat: 999 }), { at: T1, text, base: { updatedAt: base.updatedAt, bytes: base.bytes, ...(base.rev ? { rev: base.rev } : {}) } });
      wrote = { id: 'map_x', text, ok: r.ok };
    } else {
      const text = file('New map', T1, 'map_n');
      const r = await lib(a, (L, x) => L.saveLocalMapChecked({ id: 'map_n', name: 'New map', updatedAt: x.at }, x.text, { base: null, maxFormat: 999 }), { at: T1, text });
      wrote = { id: 'map_n', text, ok: r.ok };
    }
  };
  if (when === 'before') await save();
  let saving = null;
  const init = [];
  if (when === 'during') {
    // B's move: A saves as B first writes to the library (its read of localStorage done, its write not yet committed).
    init.push(`(() => { let fired = false; const f = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...args) { if (!fired && this.name === 'meta') { fired = true; window.hit(); } return f.apply(this, args); }; })()`);
    await ctx.exposeBinding('hit', () => void (saving = save()));
  }
  const b = await tab(ctx, { init });
  await lib(b, () => true);
  if (when === 'during') {
    if (!saving) throw new Error('the move never wrote');
    await saving;
  }
  const found = await fresh(ctx, wrote.id);
  const other = what === 'new' ? await fresh(ctx, 'map_x') : null;
  // Either is no loss (decided 2026-12-22): the saved map, or a recovered draft with this save's exact bytes, which is
  // where it lands when the move's clean-up takes the list away with this save's entry on it. Which of the two belongs
  // to which order of steps is held exactly by 2026-12-22-mr06-move-orders.mjs.
  const as = found.text === wrote.text ? 'the saved map' : found.drafts.some((d) => d.text === wrote.text) ? 'a recovered draft' : 'NOWHERE';
  const ok = wrote.ok && as !== 'NOWHERE' && (!other || other.saved === 'Rev 1');
  record(`MR06 move: ${what === 'overwrite' ? 'an overwrite' : 'a new map'} saved ${when} the move is on a fresh page, exact bytes`, ok, `as ${as}; save ${wrote.ok}, fresh ${found.saved}, versions [${found.versionNames}], drafts [${found.drafts.map((d) => (d.text === wrote.text ? 'this save, exact bytes' : d.id ?? d.key))}]${other ? `, map_x ${other.saved}` : ''}`);
  await ctx.close();
}

const only = process.argv[2];
try {
  if (!only || only === 'equal') await mr06EqualTime();
  if (!only || only === 'mr05') {
    await mr05(false);
    await mr05(true);
  }
  if (!only || only === 'nolist') await noList();
  if (!only || only === 'move') for (const when of ['during', 'before']) for (const what of ['overwrite', 'new']) await move(when, what);
} catch (e) {
  record('harness', false, e.stack);
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
