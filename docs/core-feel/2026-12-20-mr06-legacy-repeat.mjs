// MR06-LD (2026-12-20): GPT MASTER f47a1cde5, "MR06 · legacy drafts": repeat the browser case of two drafts of one map
// left by a very old MapMaker (the drafts list `cs.editor.drafts` and the single `cs.editor.autosave`, keyed by the bare
// map id) with both storage paths (IndexedDB: the drafts are moved in at the first load; no IndexedDB: read from
// localStorage in place), the order reversed, and conflicting equal timestamps (same time, different bytes).
// Each case: a fresh context; the two drafts seeded on a blank page of the same origin (`/verify.html`, routed: nothing
// added to the tree); MapMaker loaded (`/?mode=editor&test=1`), then reloaded; then the library's drafts listed and read,
// and every localStorage value and IndexedDB draft row read raw. Bytes compared exactly.
// Run: `BASE=http://127.0.0.1:<port> CHROMIUM=<chrome> node <this file>` with the client's Vite dev server there.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE ?? 'http://127.0.0.1:5397';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const T1 = '2026-12-20T09:00:00.000Z';
const T2 = '2026-12-20T09:05:00.000Z';

// Each arrangement: the list's entries and the autosave (name, time), in storage order; `want`: what must be found.
const ARRANGEMENTS = {
  'autosave newer': { list: [['List (older)', T1]], autosave: ['Autosave (newer)', T2], want: 'newest' },
  'list newer': { list: [['List (newer)', T2]], autosave: ['Autosave (older)', T1], want: 'newest' },
  'two in the list, newer first': { list: [['First (newer)', T2], ['Second (older)', T1]], want: 'newest' },
  'two in the list, older first': { list: [['First (older)', T1], ['Second (newer)', T2]], want: 'newest' },
  'equal times, list and autosave': { list: [['List (same time)', T1]], autosave: ['Autosave (same time)', T1], want: 'both' },
  'equal times, two in the list': { list: [['First (same time)', T1], ['Second (same time)', T1]], want: 'both' },
};

async function run(arrangement, path) {
  const a = ARRANGEMENTS[arrangement];
  const ctx = await browser.newContext();
  await ctx.route('**/verify.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>verify</title>' }));
  if (path === 'no IndexedDB') await ctx.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }));
  const blank = await ctx.newPage();
  await blank.goto(`${BASE}/verify.html`);
  const seeded = await blank.evaluate((a) => {
    const doc = (name) => ({ format: 'tiletrigger.map', formatVersion: 1, metadata: { id: 'map_x', name }, note: `bytes of ${name}` });
    const texts = {};
    const entry = ([name, at]) => ((texts[name] = JSON.stringify(doc(name))), `{"map":${texts[name]},"savedAt":"${at}"}`);
    localStorage.setItem('cs.editor.drafts', `[${a.list.map(entry).join(',')}]`);
    if (a.autosave) localStorage.setItem('cs.editor.autosave', entry(a.autosave));
    return texts;
  }, a);
  await blank.close();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${BASE}/?mode=editor&test=1`);
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 120000 });
  await page.reload();
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 120000 });
  const found = await page.evaluate(async () => {
    const L = await import('/src/localMaps.ts');
    await L.initLocalMaps();
    const listed = await Promise.all(L.listDraftEntries().filter((d) => d.id === 'map_x').map(async (d) => ({ name: d.name, text: await L.readDraftText(d.key) })));
    const ls = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
    let rows = [];
    if (window.indexedDB) {
      const db = await new Promise((res, rej) => {
        const r = indexedDB.open('tiletrigger-maps');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      if (db.objectStoreNames.contains('draftFiles'))
        rows = await new Promise((res) => {
          const q = db.transaction('draftFiles').objectStore('draftFiles').getAll();
          q.onsuccess = () => res(q.result.map((r) => r.text));
        });
      db.close();
    }
    return { listed, ls, rows, inDb: L.localMapsInDatabase() };
  });
  await ctx.close();
  const names = Object.keys(seeded);
  const listedOk = (n) => found.listed.some((d) => d.name === n && d.text === seeded[n]);
  const stored = (n) => found.rows.includes(seeded[n]) || Object.values(found.ls).some((v) => v.includes(seeded[n]));
  const newest = (a.autosave && a.autosave[1] === T2 ? a.autosave[0] : a.list.find(([, at]) => at === T2)?.[0]) ?? null;
  const good = (a.want === 'newest' ? listedOk(newest) : names.every(listedOk)) && errors.length === 0;
  const each = names.map((n) => `${n}: ${listedOk(n) ? 'listed, same bytes' : stored(n) ? 'NOT listed, still stored' : 'GONE'}`);
  return { arrangement, path, good, each, inDb: found.inDb, errors };
}

const results = [];
for (const path of ['IndexedDB', 'no IndexedDB'])
  for (const arrangement of Object.keys(ARRANGEMENTS)) {
    const r = await run(arrangement, path);
    results.push(r);
    console.log(`${r.good ? 'PASS' : 'FAIL'} ${path} · ${arrangement} (want ${ARRANGEMENTS[arrangement].want}): ${r.each.join('; ')}${r.errors.length ? `; errors ${r.errors}` : ''}`);
  }
await browser.close();
const failed = results.filter((r) => !r.good);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
