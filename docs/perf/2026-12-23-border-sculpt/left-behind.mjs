// MapMaker, the hard moments of a wooded edge: a stroke while the first trees are still on their way; strokes while the next ones are;
// ten strokes in a row; leaving MapMaker in that moment; the tree files not coming at all. The tree files are held back here as long as I like.
// What is left behind: the engine's own lists of MapMaker's scene, and the thrown-away nodes still in the heap.
//   PROBE_URL=<a served client build> SIDE=<its name> OUT=<folder> STEPS=3,3m node left-behind.mjs      (3: ten strokes, undone, redone; 3m: ten in the middle;
//   0-2, 4-8: the others, by their comments; one to two minutes each; KIND=forest)
import { mkdirSync, writeFileSync } from 'node:fs';
import { say, sleep, openBrowser, openMapMaker, setBorder, outside, settled, compare, line, BORDER } from './lib.mjs';
const { PROBE_URL: URL, SIDE, OUT } = process.env; mkdirSync(OUT, { recursive: true }); const KIND = process.env.KIND ?? 'forest'; const STEPS = (process.env.STEPS ?? '0,1,2,3,3m,4,5,7,8,6').split(','); const want = (n) => STEPS.includes(n);
const { browser, ctx, page, errors } = await openBrowser({ heap: true }); const cdp = await ctx.newCDPSession(page); await cdp.send('HeapProfiler.enable');
let hold = false, fail = false, asked = 0; const held = [];
await page.route(/\/env\/[^?]*\.glb/, async (route) => { asked++; if (hold) await new Promise((r) => held.push(r)); if (fail) return route.abort(); await route.continue(); });
const release = () => { hold = false; for (const r of held.splice(0)) r(); };
await openMapMaker(page, URL); say(SIDE, 'MapMaker is open');
const out = {}; const proto = `(() => { let p = Object.getPrototypeOf(window.__editor.view.scene.meshes[0]); while (Object.getPrototypeOf(p) !== Object.prototype) p = Object.getPrototypeOf(p); return p; })()`;
/** What MapMaker's scene holds, and the thrown-away nodes still in the heap, by name. */
async function count(label) {
  await sleep(1500); for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
  const id = (await cdp.send('Runtime.evaluate', { expression: proto })).result.objectId; const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: id });
  const r = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, returnByValue: true, functionDeclaration: `function () { const by = {}; let gone = 0, all = 0; for (const n of this) { let d = false; try { all++; d = n._isDisposed === true || (typeof n.isDisposed === 'function' && n.isDisposed()); } catch { continue; } if (!d) continue; gone++; const k = String(n.name).replace(/[0-9]+/g, '#').slice(0, 40); by[k] = (by[k] ?? 0) + 1; } return { all, gone, by }; }` });
  await cdp.send('Runtime.releaseObject', { objectId: objects.objectId });
  const s = await page.evaluate(() => { const s = window.__editor.view.scene, b = window.__editor.view.border; return { ticks: s.onBeforeRenderObservable.observers.filter((o) => !o._willBeUnregistered && /readSun/.test(String(o.callback))).length, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), onCard: s.getEngine()._internalTexturesCache.length,  meshes: s.meshes.length, trees: s.meshes.filter((m) => /^env_/.test(m.name)).length, border: s.meshes.filter((m) => /^border_/.test(m.name)).length, materials: s.materials.length, geometries: s.geometries.length, textures: s.textures.length, watchers: s.onBeforeRenderObservable.observers.length, scatters: b.scatters.length, leaving: b.leaving?.length ?? 0 }; });
  out[label] = { ...s, ...r.result.value }; say(label.padEnd(58), JSON.stringify(s), '· nodes in the heap', r.result.value.all, 'thrown away', r.result.value.gone, JSON.stringify(r.result.value.by)); return out[label];
}
const trees = () => page.evaluate(() => { const b = window.__editor.view.border; const n = (l) => (l ?? []).reduce((k, sc) => k + (sc.env?.groups ?? []).reduce((q, g) => q + g.copies.length, 0), 0); return { newOnes: n(b.scatters), lastOnes: n(b.leaving), band: b.meshes.length }; });
const S = { a: [[-80, 8], [-80, 28]], b: [[-80, -8], [-80, -28]], c: [[66, 80], [80, 80], [80, 66]] };
const stroke = (brush, path, frames = 45) => page.evaluate(([b, p, f]) => window.__bp.stroke(b, p, f), [brush, path, frames]);
const wooded = async (id) => { await page.evaluate(() => window.__editor.startFresh()); await settled(page); await page.evaluate(([i]) => { window.__bp.as(i, i); window.__bp.stroke('lower', [[34, 30], [36, 30]], 60); }, [id]); await setBorder(page, KIND, undefined, !hold); };
/** Saved, a blank map, opened again: what a fresh opening draws. */
const against = async (label, id) => { const now = await outside(page); await page.evaluate(() => window.__editor.saving.save()); await page.evaluate(() => window.__editor.startFresh()); await settled(page); await page.evaluate((i) => window.__editor.saving.openSaved(i, i), id); await settled(page); await sleep(600); const c = compare(now, await outside(page), BORDER); say(`${label}: against the same map opened afresh:`, line(c)); (out.against ??= {})[label] = line(c); };
const waitAsked = async (n) => { for (let i = 0; i < 200 && asked < n; i++) await sleep(50); };

// 0. A wooded map as it stands, and how it is left when nothing is going on.
await page.evaluate(() => window.__editor.startFresh()); await settled(page); await count('a blank map');
if (want('0')) { await wooded('wood_0'); await settled(page); await count('0. a wooded map, standing'); }
if (want('1')) {
// 1. A stroke while its first trees are on their way.
await page.evaluate(() => window.__editor.startFresh()); await settled(page); hold = true; asked = 0; await wooded('wood_1').catch((e) => say('!', e.message)); await waitAsked(1); say('1. the first trees asked for:', asked, 'files, held', JSON.stringify(await trees()));
await stroke('raise', S.a); await sleep(700); say('   after a stroke', JSON.stringify(await trees())); await stroke('lower', S.b); await sleep(700); say('   and another', JSON.stringify(await trees())); release(); await settled(page); say('   let through', JSON.stringify(await trees()));
await count('1. strokes while the first trees were on their way'); await against('1', 'wood_1');
}
if (want('2')) {
// 2. A stroke on a standing forest, the new trees held back: the old ones stand; two more strokes meanwhile.
await wooded('wood_2'); await settled(page); const before = await trees(); hold = true; await stroke('raise', S.a); const saw = []; for (const ms of [100, 900, 2000]) { await sleep(ms); saw.push(await trees()); } say('2. standing', JSON.stringify(before), 'after a stroke, new trees held', JSON.stringify(saw)); await stroke('lower', S.b); await sleep(500); say('   a second stroke', JSON.stringify(await trees())); await stroke('raise', S.c); await sleep(500); say('   a third', JSON.stringify(await trees())); release(); await settled(page); say('   let through', JSON.stringify(await trees()));
await count('2. three strokes while the next trees were on their way'); await against('2', 'wood_2');
}
if (want('3')) {
// 3. Ten strokes one after another, a frame between.
await wooded('wood_3'); await settled(page); await count('3. standing, before ten strokes'); await page.evaluate(async () => { const b = window.__bp; for (let i = 0; i < 10; i++) { b.stroke(i % 2 ? 'lower' : 'raise', [[-80, -40 + i * 8], [-80, -34 + i * 8]], 12); await b.frame(); await b.frame(); } }); await settled(page); await count('3. after ten strokes in a row');
// The ten undone, and redone; then ten strokes in the middle of the same map.
await page.evaluate(async () => { for (let i = 0; i < 10; i++) { window.__editor.undo(); await window.__bp.settled(); } }); await settled(page); await count('3. the ten undone, one by one'); await page.evaluate(async () => { for (let i = 0; i < 10; i++) { window.__editor.redo(); await window.__bp.settled(); } }); await settled(page); await count('3. and redone'); await against('3', 'wood_3');
}
if (want('3m')) { await wooded('wood_3m'); await settled(page); await count('3m. standing, before ten strokes in the middle'); await page.evaluate(async () => { const b = window.__bp; for (let i = 0; i < 10; i++) { b.stroke(i % 2 ? 'lower' : 'raise', [[-20, -40 + i * 8], [-20, -34 + i * 8]], 12); await b.frame(); await b.frame(); } }); await settled(page); await count('3m. after ten strokes in the middle'); }
// 4. Left in that moment: a stroke, the new trees held, Quit without saving; then they come.
const quit = async () => { await page.evaluate(() => window.__editor.saving.quit()); await page.waitForTimeout(200); if (await page.evaluate(() => document.getElementById('ed-quit-dialog').open)) await page.click('#ed-quit-discard'); await page.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 20000 }); };
const back = async (wait = true) => { await page.evaluate(() => document.getElementById('nav-mapmaker').click()); await page.waitForFunction(() => !document.getElementById('editor').hidden, null, { timeout: 30000 }); if (wait) await settled(page); else await sleep(1500); };
if (want('4')) { await wooded('wood_4'); await settled(page); await quit(); await sleep(1500); await count('4. left with everything standing (nothing going on)');
await back(); await count('4. and come back: the blank map');
await wooded('wood_5'); await settled(page); hold = true; await stroke('raise', S.a); await sleep(400); say('   left with', JSON.stringify(await trees())); await quit(); say('   in the menu', JSON.stringify(await trees())); release(); await sleep(4000); say('   the trees came', JSON.stringify(await trees())); await count('4. left while the new trees were on their way'); await back(); await count('4. and come back: the blank map (2)');
}
// 5. Come back before they have come.
if (want('5')) { await wooded('wood_6'); await settled(page); hold = true; await stroke('raise', S.a); await sleep(400); await quit(); await back(false); say('5. back before they came', JSON.stringify(await trees())); release(); await sleep(4000); await count('5. left and come back before the trees came: the blank map');
}
// 7. Another border chosen, and an undo, while the new trees are on their way.
if (want('7')) { await wooded('wood_8'); await settled(page); hold = true; await stroke('raise', S.a); await sleep(400); await setBorder(page, 'cliffs', undefined, false); say('7. cliffs chosen while the new trees were held', JSON.stringify(await trees())); release(); await sleep(3000); await settled(page); say('   let through', JSON.stringify(await trees())); await count('7. cliffs instead, chosen while the trees were on their way'); await against('7', 'wood_8');
}
if (want('8')) { await wooded('wood_9'); await settled(page); const b0 = await outside(page); hold = true; await stroke('raise', S.a); await sleep(400); await page.evaluate(() => window.__editor.undo()); await sleep(700); say('8. undone while the new trees were held', JSON.stringify(await trees())); release(); await settled(page); await sleep(600); await settled(page); const c8 = line(compare(b0, await outside(page), BORDER)); say('   let through, against before the stroke:', c8); out.undoneWhileHeld = c8;
}
// 6. The files don't come at all.
if (want('6')) { await wooded('wood_7'); await settled(page); const stood = await trees(); fail = true; await stroke('raise', S.a); await settled(page); await sleep(1500); await settled(page); say('6. the tree files refused after a stroke: before', JSON.stringify(stood), 'after', JSON.stringify(await trees())); fail = false; await stroke('lower', S.b); await settled(page); say('   the next stroke, files served again', JSON.stringify(await trees())); out.refused = { stood, after: await trees() };
}
writeFileSync(`${OUT}/${SIDE}-leave-${KIND}-${STEPS.join('_')}.json`, JSON.stringify(out)); say('page errors:', errors.length ? JSON.stringify(errors.slice(0, 8)) : 'none'); say('done'); await browser.close();
