// MR06: a save in tab A (no IndexedDB) against the move into IndexedDB in tab B, in every order of their localStorage
// steps: one tab is held just before its step k (a busy loop, so nothing else runs in it), the other runs to its end,
// then the held one goes on. After it: what the next page has, and a page two minutes later. Needs no lucky timing.
// BASE = the client's Vite dev server. `node hold.mjs [new|overwrite]`
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW ?? import.meta.url)('playwright');
const BASE = process.env.BASE, b = await chromium.launch({ executablePath: process.env.CHROMIUM });
const T = '2026-12-19T12:00:00.000Z', T1 = '2026-12-19T12:00:01.000Z';
const file = (name, at, id) => JSON.stringify({ formatVersion: 79, metadata: { id, name, updatedAt: at } });
/** Counts localStorage calls once armed; before call `at` it tells the harness and waits `ms`. */
const HOOK = `(() => { window.__h = { on: false, n: 0, at: -1, ms: 0, log: [] }; const h = window.__h; for (const m of ['getItem', 'setItem', 'removeItem', 'key']) { const f = Storage.prototype[m];
  Storage.prototype[m] = function (...a) { if (h.on && m !== 'key' && String(a[0]).startsWith('cs.map')) { const i = h.n++; h.log.push(m + ' ' + String(a[0]).replace(/\\.[a-z0-9]{8,}$/, '.*')); if (i === h.at) { window.held(); const t = performance.now(); while (performance.now() - t < h.ms); } } return f.apply(this, a); }; } })();`;
async function tab(ctx, { noIdb, later } = {}) { const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
  if (noIdb) await p.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }));
  if (later) await p.addInitScript(() => { const d = Date.now; Date.now = () => d() + 120000; });
  await p.addInitScript(HOOK); await p.goto(`${BASE}/blank-page`); await p.evaluate(() => import('/src/localMaps.ts')); return p; }
const look = (p) => p.evaluate(async () => { const L = await import('/src/localMaps.ts'); await L.initLocalMaps(); const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('cs.map')) ls[k] = localStorage.getItem(k); }
  return { maps: await Promise.all(L.listLocalMaps().map(async (m) => ({ id: m.id, name: m.name, text: await L.readLocalMap(m.id) }))), versions: await Promise.all(['map_x', 'map_n'].flatMap((id) => L.listVersions(id)).map(async (v) => ({ id: v.id, name: v.name }))), drafts: await Promise.all(L.listDraftEntries().map(async (d) => ({ id: d.id, name: d.name, note: d.note, text: await L.readDraftText(d.key ?? d.id) }))), ls }; });
/** `who` is held before its step `k` (null: nobody; B after A). */
async function one(what, who, k, open) {
  const ctx = await b.newContext(); // (An empty page of the same origin: the dev server's own fallback is the whole game, which opens the library by itself.)
  await ctx.route('**/blank-page', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>blank</title>' })); let other = null, run = null;
  await ctx.exposeBinding('held', () => { run ??= other(); });
  const A = await tab(ctx, { noIdb: true });
  const first = file('Rev 1', T, 'map_x');
  await A.evaluate(async (x) => { const L = await import('/src/localMaps.ts'); await L.initLocalMaps(); await L.writeLocalMap({ id: 'map_x', name: 'Rev 1', updatedAt: x.at }, x.text); }, { at: T, text: first });
  const B = await tab(ctx);
  const id = what === 'new' ? 'map_n' : 'map_x', name = what === 'new' ? 'New map' : 'Rev 2', text = file(name, T1, id);
  const arm = (p, on) => p.evaluate((o) => Object.assign(window.__h, { n: 0, log: [], ...o }), on);
  const save = () => A.evaluate(async (x) => { const L = await import('/src/localMaps.ts'); const e = L.localMapEntry(x.id); const base = e ? { updatedAt: e.updatedAt, bytes: e.bytes, ...(e.rev ? { rev: e.rev } : {}) } : null;
    const r = await L.saveLocalMapChecked({ id: x.id, name: x.name, updatedAt: x.at }, x.text, { base, maxFormat: 999 }); return { ok: r.ok, reason: r.reason, log: window.__h.log }; }, { id, name, at: T1, text });
  const move = () => B.evaluate(async () => { const L = await import('/src/localMaps.ts'); await L.initLocalMaps(); return { log: window.__h.log }; });
  let saved, moved;
  if (who === 'B') { other = save; await arm(B, { on: true, at: k, ms: 700 }); await arm(A, { on: true, at: -1 }); moved = await move(); saved = run ? await run : await save(); }
  else { other = move; await arm(A, { on: true, at: k, ms: 1500 }); await arm(B, { on: true, at: -1 }); saved = await save(); moved = run ? await run : await move(); }
  const held = run !== null;
  const raw = await B.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const q = localStorage.key(i); if (q.startsWith('cs.map')) o[q] = localStorage.getItem(q); } return o; });
  const next = await look(await tab(ctx)); const later = await look(await tab(ctx, { later: true })); await ctx.close();
  const where = (s) => (s.maps.some((m) => m.id === id && m.text === text) ? 'saved map' : s.drafts.some((d) => d.id === id && d.text === text) ? 'draft' : 'NOWHERE');
  const old = (s) => s.maps.some((m) => m.text === first) || s.versions.some((v) => v.name === 'Rev 1') || s.drafts.some((d) => d.text === first) || (what === 'overwrite' && s.maps.some((m) => m.text === text));
  return { held, ok: saved.ok, reason: saved.reason, logs: { A: saved.log, B: moved.log }, step: k === null ? '' : (who === 'B' ? moved : saved).log[k], next: where(next), later: where(later), old: old(next) && old(later), raw, nextLook: next };
}
let bad = 0, other = 0;
/** What each order gives: a draft from the move's last reading of the list to its removal of it, else the saved map. */
const expected = (who, steps, k) => (who === 'B' && k >= steps.lastIndexOf('getItem cs.maps.index') && k <= steps.indexOf('removeItem cs.maps.index') ? 'draft' : 'saved map');
for (const what of process.argv[2] ? [process.argv[2]] : ['new', 'overwrite'])
  for (const who of ['B', 'A']) {
    const plain = await one(what, who, -1); const steps = plain.logs[who];
    console.log(`\n${what === 'new' ? 'A NEW MAP' : 'AN OVERWRITE'} saved in A, ${who} held; its ${steps.length} localStorage steps`);
    for (let k = 0; k < steps.length; k++) { const r = await one(what, who, k); const lost = r.ok && (r.next === 'NOWHERE' || r.later === 'NOWHERE') || !r.old; const want = expected(who, steps, k), right = r.ok && r.held && r.next === want && r.later === want; if (lost) bad++; else if (!right) other++;
      console.log(`${lost ? 'FAIL LOST' : right ? 'PASS' : 'FAIL not as expected (' + want + ')'} ${what}, ${who} held ${String(k).padStart(2)} before "${r.step}": save ok ${r.ok}${r.reason ? ' ' + r.reason : ''}; next page: ${r.next}; 2 min later: ${r.later}; Rev 1 ${r.old ? 'there' : 'GONE'}${r.held ? '' : ' (never held)'}`);
      if (process.env.RAW === `${what}${who}${k}`) console.log(JSON.stringify({ raw: r.raw, next: r.nextLook, logs: r.logs }, null, 1)); }
  }
console.log(`\nlost: ${bad}; not as expected: ${other}`); await b.close(); process.exit(bad || other ? 1 : 0);
