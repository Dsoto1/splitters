// Does MapMaker's border follow when the map's edge is sculpted? For each kind of border (KINDS) on a small map made in the page, or each of our maps (MAPS)
// opened as a copy in the page: before; at the end of one stroke on the map's edge; after three more (two at once, one a frame later); after undo;
// after redo; a stroke in the middle; saved and opened again in the same page; and, last, all of them opened on a page loaded anew.
//   PROBE_URL=<a served client build> SIDE=<its name> OUT=<folder> KINDS=cliffs,forest,coast,mixed node moments.mjs      (about 50 s a kind; SHOTS=0: no pictures)
//   ... MAPS="Backwoods Lodge,Rockfall Canyon=brick_wall" node moments.mjs      (`=kind`: the page's copy gets that border first)
// It writes every state to OUT/<SIDE>-<kinds|maps>-<first>.json, so two builds' runs can be compared with lib.mjs's compare().
import { mkdirSync, writeFileSync } from 'node:fs';
import { openInMapMaker } from '../../../tools/perf/openMap.mjs';
import { say, sleep, small, full, openBrowser, openMapMaker, setBorder, outside, settled, compare, line, BORDER, LAND } from './lib.mjs';
const { PROBE_URL: URL, SIDE, OUT } = process.env; mkdirSync(OUT, { recursive: true });
const SIDES = { coast: { west: 'coast', south: 'water', north: 'coast' }, mixed: { north: 'cliffs', east: 'skyline', south: 'fence', west: 'forest' }, mixed2: { north: 'forest', east: 'coast', south: 'water', west: 'brick_wall' } };
const list = (process.env.MAPS ?? process.env.KINDS).split(',').filter(Boolean); const shipped = !!process.env.MAPS;
const { browser, page, errors } = await openBrowser(); await openMapMaker(page, URL); say(SIDE, 'MapMaker is open');
const results = {};
const shot = async (name, at) => {
  await full(page); await page.evaluate((c) => window.__bp.look(...c), at); await page.addStyleTag({ content: '#editor, #toast, .toast { visibility: hidden !important; }' }).then((h) => (shot.tag = h));
  await sleep(900); await page.screenshot({ path: `${OUT}/${SIDE}-${name}.png`, timeout: 60000 }); await shot.tag.evaluate((n) => n.remove()); await small(page);
};
for (const kind of list) {
  const [mapName, other] = kind.split('='); const id = `border_${kind.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`, name = `Border ${kind}`; const r = (results[kind] = { id, name, side: SIDE });
  await full(page); if (shipped) { await openInMapMaker(page, mapName); await page.evaluate(([i, n]) => window.__bp.as(i, n), [id, name]); if (other) { await page.evaluate(() => { const ed = window.__editor, b = ed.doc.backdrop; if (b?.borderSides) ed.run('One border for all sides', { kind: 'setBackdrop', before: b, after: { ...b, borderSides: undefined } }); }); await setBorder(page, other); } }
  else {
    await page.evaluate(() => window.__editor.startFresh()); await settled(page);
    // The blank map as MapMaker makes it, under a fixed id; its border set as Map properties sets it; a pit in the middle, so the map's lowest ground
    // stays where it is whatever the edge does (as on any map with relief).
    await page.evaluate(([i, n]) => window.__bp.as(i, n), [id, name]);
    if (kind !== 'none') await setBorder(page, kind, SIDES[kind]);
    await page.evaluate(() => window.__bp.stroke('lower', [[34, 30], [36, 30]], 60));
  }
  await settled(page); await sleep(shipped ? 2500 : 300); await settled(page);
  const rect = await page.evaluate(() => window.__bp.rect()); const [x0, z0] = rect.min, [x1, z1] = rect.max, L = z1 - z0, W = x1 - x0; const zc = (z0 + z1) / 2, xc = (x0 + x1) / 2;
  // Strokes on the edge: up on the west side, down on the west side, up round the north-east corner, down on the south side.
  const S = { up: [[x0, zc + 8], [x0, zc + 28]], down: [[x0, zc - 8], [x0, zc - 28]], corner: [[x1 - 14, z1], [x1, z1], [x1, z1 - 14]], south: [[xc - 12, z0], [xc + 12, z0]] };
  const deepest = await page.evaluate(([x0, z0, x1, z1]) => { const g = window.__bp.ground, low = Math.min(...window.__editor.doc.terrain.heights) / 100; const all = []; const run = (at, side) => { for (let k = 24; k <= at.len - 44; k += 4) { let m = Infinity; for (let j = -10; j <= 30; j += 2) m = Math.min(m, g(...at.p(k + j))); all.push({ m: +(m - low).toFixed(2), side, a: at.p(k), b: at.p(k + 20) }); } }; run({ len: z1 - z0, p: (k) => [x0, z0 + k] }, 'west'); run({ len: x1 - x0, p: (k) => [x0 + k, z0] }, 'south'); run({ len: x1 - x0, p: (k) => [x0 + k, z1] }, 'north'); run({ len: z1 - z0, p: (k) => [x1, z0 + k] }, 'east'); return all.filter((a) => !(a.side === 'west' && Math.min(a.a[1], a.b[1]) < (z0 + z1) / 2 + 44 && Math.max(a.a[1], a.b[1]) > (z0 + z1) / 2 - 8)).sort((p, q) => q.m - p.m)[0]; }, [x0, z0, x1, z1]);
  const lower = !shipped || deepest.m > 5.6; if (shipped && lower) S.down = [deepest.a, deepest.b]; say(kind, 'the second stroke', lower ? 'digs' : 'raises (no side stands high enough over the lowest ground)', JSON.stringify(deepest));
  const CAMS = JSON.parse(process.env.CAMS ?? '{}');
  const eye = await page.evaluate(([x, z, xe]) => { const g = window.__bp.ground; let top = -Infinity; for (let k = 0; k <= 10; k++) top = Math.max(top, g(x + ((xe - x) * k) / 10, z)); return top; }, [x0 + 40, zc, x0]); const cam = CAMS[mapName] ?? [x0 + 40, eye + 7, zc, -Math.PI / 2, -0.14];
  await small(page); const M = {}; r.ticks = {}; const keep = async (label) => { r.ticks[label] = await page.evaluate(() => window.__editor.view.scene.onBeforeRenderObservable.observers.filter((x) => !x._willBeUnregistered && /readSun/.test(String(x.callback))).length); return (M[label] = await outside(page)); };
  r.rect = rect; r.cam = cam; r.edges = await page.evaluate(() => window.__editor.doc.backdrop?.borderSides ?? window.__editor.doc.backdrop?.border ?? 'none');
  await keep('before'); if (process.env.SHOTS !== '0') await shot(`${id}-1before`, cam);
  // One stroke, and frame by frame what stands until everything does again.
  const one = await page.evaluate(async (p) => { const b = window.__bp, w = b.watch(); const s = b.stroke('raise', p); await b.settled(); return { s, w: w.end() }; }, S.up); await settled(page); await keep('stroke'); r.stroke = one;
  // Two strokes with no frame between, a third one frame after, while the models of the first may still be loading.
  const quick = await page.evaluate(async ([S, lower, south]) => { const b = window.__bp, w = b.watch(); const s = [b.stroke(lower ? 'lower' : 'raise', S.down), b.stroke('raise', S.corner)]; await b.frame(); await b.frame(); s.push(b.stroke(south, S.south)); await b.settled(); return { s, w: w.end() }; }, [S, lower, shipped ? 'raise' : 'lower']); await settled(page); await keep('four'); r.quick = quick;
  if (process.env.SHOTS !== '0') await shot(`${id}-2after`, cam);
  const undo = async (n) => { for (let i = 0; i < n; i++) { await page.evaluate(() => window.__editor.undo()); await settled(page); } }, redo = async (n) => { for (let i = 0; i < n; i++) { await page.evaluate(() => window.__editor.redo()); await settled(page); } };
  await undo(3); await keep('undo3'); await undo(1); await keep('undo4'); await redo(4); await keep('redo4');
  // In the middle: up (nothing outside may change), then down past the map's lowest ground.
  await page.evaluate(([x, z]) => window.__bp.stroke('raise', [[x - 4, z], [x + 4, z]], 20), [xc - 20, zc - 24]); await settled(page); await keep('middleUp'); await undo(1); await keep('middleUpUndone');
  const deep = await page.evaluate(async ([x, z]) => { const b = window.__bp, w = b.watch(); const s = b.stroke('lower', [[x - 1, z], [x + 1, z]], 150); await b.settled(); return { s, w: w.end() }; }, [xc - 20, zc - 24]); await settled(page); await keep('middleDeep'); r.deep = deep; await undo(1);
  await keep('last'); r.saved = await page.evaluate(() => window.__editor.saving.save()); r.again = await page.evaluate(([i, n]) => window.__editor.saving.openSaved(i, n), [id, name]); await settled(page); await sleep(500); await settled(page); await keep('openedAtOnce');
  r.M = M; const c = (a, b, only) => compare(M[a], M[b], only);
  say(`   the tree drawer's ticks: ${JSON.stringify(r.ticks)}`);
  say(`== ${kind} (${JSON.stringify(r.edges)}) ${SIDE}: stroke ${JSON.stringify(one.s)}; lowest ground before ${M.before.floorY}, after four ${M.four.floorY}`);
  for (const [who, only] of [['border', BORDER], ['land outside', LAND]]) { if (who === 'border' && kind === 'none') continue; say(`   ${who}: at the stroke's end ${line(c('before', 'stroke', only))}`); say(`   ${who}: after four ${line(c('before', 'four', only))}`); say(`   ${who}: three undone, against the first stroke's end: ${line(c('stroke', 'undo3', only))}; all undone, against before: ${line(c('before', 'undo4', only))}; redone: ${line(c('four', 'redo4', only))}`); say(`   ${who}: a stroke up in the middle: ${line(c('redo4', 'middleUp', only))}; one digging the lowest ground: ${line(c('redo4', 'middleDeep', only))}`); say(`   ${who}: opened again at once: ${line(c('last', 'openedAtOnce', only))}`); }
  const w = (x) => `${x.w.log.map((s) => `${s.ms}ms ${s.meshes}/${s.copies}/${s.trees} x${s.n}`).join(' · ')} (longest frame ${x.w.longest} ms)`; say(`   what stood, ms meshes/copies/trees: one stroke: ${w(one)}`); say(`   three quick ones: ${w(quick)}`); say(`   the deep one in the middle: ${w(deep)}`);
}
// The page loaded anew: each saved map opened, drawn from nothing.
await openMapMaker(page, URL); await small(page); await page.evaluate(() => window.__editor.startFresh()); await settled(page); say('the page loaded anew');
for (const kind of list) {
  const r = results[kind]; const ok = await page.evaluate(([i, n]) => window.__editor.saving.openSaved(i, n), [r.id, r.name]); await settled(page); await sleep(shipped ? 2500 : 300); await settled(page); r.M.afresh = await outside(page);
  if (process.env.SHOTS !== '0') await shot(`${r.id}-3again`, r.cam);
  for (const [who, only] of [['border', BORDER], ['land outside', LAND]]) { if (who === 'border' && kind === 'none') continue; const c = compare(r.M.last, r.M.afresh, only); say(`== ${kind} ${SIDE}: ${who} before saving, against opened on a new page (${ok}): ${line(c)}`); }
}
writeFileSync(`${OUT}/${SIDE}-${shipped ? 'maps' : 'kinds'}-${list[0].toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`, JSON.stringify(results)); say('page errors:', errors.length ? JSON.stringify(errors.slice(0, 5)) : 'none'); say('done'); await browser.close();
