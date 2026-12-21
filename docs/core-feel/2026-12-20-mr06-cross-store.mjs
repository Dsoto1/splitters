// MR06-LD across stores (2026-12-20): GPT MASTER, "MR06-LD · different stores": a draft in IndexedDB and a draft in the
// localStorage fallback (`cs.editor.drafts`, as an older tab or a refused IndexedDB write leaves it) with the same key
// and the very same time. Each case, in a fresh context (a disposable profile):
//   1. MapMaker loaded; the page's own localMaps.ts writes the IndexedDB draft of `map_x` (time T: whatever the clock says);
//   2. the fallback draft of `map_x` put in localStorage at T (or T + 1 ms), with other bytes or the same;
//   3. reloaded: the drafts of `map_x` listed and read (bytes compared exactly), the raw stores read;
//   4. reloaded again, the same; 5. (other bytes only) the IndexedDB one discarded (deleteDraft), reloaded, read again.
// Cases: other bytes (both must stay), the same bytes (one draft), a newer fallback copy (it is the one kept).
// MR06-X2: other bytes with the move refused at startup (IndexedDB writes refused), then the map edited and reloaded:
// the fallback copy must still be there.
// Run: `BASE=http://127.0.0.1:<port> CHROMIUM=<chrome> node <this file>` with the client's Vite dev server there.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE ?? 'http://127.0.0.1:5397';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const doc = (name) => JSON.stringify({ format: 'tiletrigger.map', formatVersion: 1, metadata: { id: 'map_x', name }, note: `bytes of ${name}` });
const IDB = doc('In IndexedDB');
const LS = doc('In localStorage');
const EDITED = doc('Edited');

const load = async (page) => {
  await page.waitForFunction(() => window.__editor?.saving, null, { timeout: 120000 });
};
const look = (page) =>
  page.evaluate(async () => {
    const L = await import('/src/localMaps.ts');
    await L.initLocalMaps();
    const listed = await Promise.all(L.listDraftEntries().filter((d) => d.id === 'map_x').map(async (d) => ({ key: d.key, savedAt: d.savedAt, text: await L.readDraftText(d.key) })));
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('tiletrigger-maps');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const rows = await new Promise((res) => {
      const out = [];
      const t = db.transaction(['draftFiles'], 'readonly');
      const c = t.objectStore('draftFiles').openCursor();
      c.onsuccess = () => (c.result ? (out.push({ key: c.result.key, text: c.result.value.text }), c.result.continue()) : res(out));
    });
    db.close();
    return { listed, rows, fallback: localStorage.getItem('cs.editor.drafts'), autosave: localStorage.getItem('cs.editor.autosave') };
  });

async function run(kind) {
  const ctx = await browser.newContext();
  // (MR06-X2's case: while sessionStorage 'refuseIdbWrites' is set, every IndexedDB write transaction is refused, as a
  // full disk refuses it.)
  await ctx.addInitScript(() => {
    const open = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (names, mode, ...rest) {
      if (mode === 'readwrite' && sessionStorage.getItem('refuseIdbWrites')) throw new DOMException('refused (harness)', 'QuotaExceededError');
      return open.call(this, names, mode, ...rest);
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${BASE}/?mode=editor&test=1`);
  await load(page);
  const at = await page.evaluate(async (text) => {
    const L = await import('/src/localMaps.ts');
    await L.initLocalMaps();
    await L.writeDraftText('map_x', 'In IndexedDB', text);
    return L.listDraftEntries().find((d) => d.key === 'map_x').savedAt;
  }, IDB);
  const lsAt = kind === 'a newer fallback copy' ? new Date(Date.parse(at) + 1).toISOString() : at;
  const lsText = kind === 'the same bytes' ? IDB : LS;
  await page.evaluate(([t, a]) => localStorage.setItem('cs.editor.drafts', `[{"map":${t},"savedAt":"${a}"}]`), [lsText, lsAt]);
  const want = kind.startsWith('other bytes') ? [IDB, LS] : kind === 'the same bytes' ? [IDB] : [LS];
  const texts = (r) => r.listed.map((d) => d.text).sort();
  const same = (r, w) => JSON.stringify(texts(r)) === JSON.stringify([...w].sort());
  const steps = [];
  if (kind === 'other bytes, the move refused, then the map edited') {
    await page.evaluate(() => sessionStorage.setItem('refuseIdbWrites', '1'));
    await page.reload();
    await load(page);
    const refused = await look(page);
    steps.push(['startup with the move refused', same(refused, want), refused]);
    await page.evaluate(() => sessionStorage.removeItem('refuseIdbWrites'));
    await page.evaluate(async (text) => {
      const L = await import('/src/localMaps.ts');
      await L.writeDraftText('map_x', 'Edited', text);
    }, EDITED);
    await page.reload();
    await load(page);
    const after = await look(page);
    steps.push(['the map edited, reload', same(after, [EDITED, LS]), after]);
    await ctx.close();
    return { kind, at, lsAt, steps, errors };
  }
  await page.reload();
  await load(page);
  const first = await look(page);
  steps.push(['startup', same(first, want), first]);
  await page.reload();
  await load(page);
  const second = await look(page);
  steps.push(['reload', same(second, want), second]);
  if (kind === 'other bytes') {
    await page.evaluate(async (key) => {
      const L = await import('/src/localMaps.ts');
      await L.deleteDraft(key);
    }, 'map_x');
    await page.reload();
    await load(page);
    const third = await look(page);
    steps.push(['the IndexedDB one discarded, reload', same(third, [LS]), third]);
  }
  await ctx.close();
  return { kind, at, lsAt, steps, errors };
}

let pass = 0;
let all = 0;
for (const kind of ['other bytes', 'the same bytes', 'a newer fallback copy', 'other bytes, the move refused, then the map edited']) {
  const r = await run(kind);
  for (const [step, ok, seen] of r.steps) {
    all++;
    if (ok) pass++;
    const names = seen.listed.map((d) => `${d.key}=${JSON.parse(d.text ?? 'null')?.metadata?.name ?? null}`).join(', ');
    console.log(`${ok ? 'PASS' : 'FAIL'} ${r.kind} · ${step}: listed [${names}] · IndexedDB rows [${seen.rows.filter((x) => /^map_x/.test(x.key)).map((x) => x.key).join(', ')}] · fallback ${seen.fallback === null ? 'removed' : 'kept'}`);
  }
  if (r.errors.length) console.log(`  page errors: ${r.errors.join('; ')}`);
}
console.log(`${pass}/${all}`);
await browser.close();
