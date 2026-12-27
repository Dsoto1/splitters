// MapMaker's edits on a big map, timed on several builds in turn on one machine (docs/perf/2026-12-22-mapmaker-save.md):
// what CI's gate times (mapmaker-times.mjs: the redraw after an edit, EditorApp.refresh, of which EditorView.setMap),
// side by side, so a difference is the code's and not the runner's or the hour's.
//
//   node tools/perf/mapmaker-compare.mjs main=http://127.0.0.1:4401 mine=http://127.0.0.1:4402
//   (each a built client being served: `npx vite preview --outDir <dir> --port 4401` in packages/client)
//
//   PASSES=5     a browser for each build in each pass, the order turned round every pass
//   ROUNDS=6     edits timed per kind in a pass (even for the ones that go there and back)
//   THROTTLE=2.5 the page's script slowed that many times (CDP), about CI's runners; 0: as this machine runs it
//   KINDS=wall,move,build,save,save1   which: breakable walls on a set piece, the last set piece moved a cell and back,
//                an opening on a one-bay building with the Build tool, the Structure Designer's Save of a one-bay house
//                (a basement and an upper room added) with 10 linked copies, undone and done again on the map, and the
//                same Save with one copy (a diagnostic: what a Save costs whatever the copies). And two for what one
//                linked copy has otherwise (Only this copy, map format 80; docs/MAPMAKER_BLOCKS.md 9), not in the default:
//                one (a wall of one of the ten copies, undone and done again) and save5 (the Save with five of the ten
//                different)
//   MAP="…"      the map as the Open dialog lists it (default St. Jasper's)
//   OUT=<file>   every sample as JSON;  PROFILE=<prefix>  a CPU profile of each edit of the first pass
//   SHOTS=<prefix>  a picture of the view after each kind (the first pass)
//   CHANGED=1    also how much of the map each kind's first two edits really changed (the first pass): drawn boxes and
//                their faces, the ground's points and cuts, entities, chunks of plants
//
// Software rendering: absolute times are this machine's. The order of the kinds is fixed, each on the map the ones
// before left (there and back, or undone).
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { openInMapMaker } from './openMap.mjs';

const builds = process.argv.slice(2).map((a) => a.split(/=(.*)/s).slice(0, 2));
if (!builds.length || builds.some(([, url]) => !url)) {
  console.log('usage: node tools/perf/mapmaker-compare.mjs <name>=<url> [<name>=<url> …]');
  process.exit(2);
}
const PASSES = Number(process.env.PASSES ?? 5);
const ROUNDS = Number(process.env.ROUNDS ?? 6);
const THROTTLE = Number(process.env.THROTTLE ?? 0);
const KINDS = (process.env.KINDS ?? 'wall,move,build,save,save1').split(',');
const MAP = process.env.MAP ?? "St. Jasper's Military Academy";
/** Quiet time before each edit (ms), so the last one's frames and collections are over. */
const GAP = Number(process.env.GAP ?? 1500);

const sorted = (xs) => [...xs].sort((a, b) => a - b);
const at = (xs, q) => sorted(xs)[Math.min(xs.length - 1, Math.floor(xs.length * q))];
const median = (xs) => at(xs, 0.5);

/** Time the editor's refresh and the view's setMap (the slowest of the step, inclusive, ms), as mapmaker-times.mjs does. */
function instrument() {
  const ed = window.__editor;
  const t = (window.__times = { refresh: 0, setMap: 0 });
  const wrap = (obj, name, key) => {
    const fn = obj[name];
    obj[name] = function (...args) {
      const t0 = performance.now();
      try {
        return fn.apply(this, args);
      } finally {
        t[key] = Math.max(t[key], performance.now() - t0);
      }
    };
  };
  wrap(ed, 'refresh', 'refresh');
  wrap(ed.view, 'setMap', 'setMap');
}

/** Keep what the view drew last, for `changed` after the next edit. */
function note() {
  const v = window.__editor.view;
  window.__was = { boxes: v.faceCache?.boxes ?? [], ground: v.shownTerrain, cuts: v.drawnBores ?? [], entities: v.drawnDoc?.entities ?? [], plants: new Map(v.foliage?.placed?.out ?? []) };
}

/** How much of what the view draws the edit since `note` changed, as text. */
function changed() {
  const v = window.__editor.view;
  const was = window.__was;
  /** How many of a's are not among b's and the other way round, by value. */
  const apart = (a, b, key) => {
    const n = new Map();
    for (const x of a) n.set(key(x), (n.get(key(x)) ?? 0) + 1);
    let fresh = 0;
    for (const x of b) {
      const k = key(x);
      if (n.get(k)) n.set(k, n.get(k) - 1);
      else fresh++;
    }
    return `${fresh} new, ${[...n.values()].reduce((t, k) => t + k, 0)} gone of ${b.length}`;
  };
  const cache = v.faceCache;
  const faces = cache.of ? cache.of.reduce((t, l) => t + (l?.length ?? 0), 0) : cache.faces.length;
  const boxes = apart(was.boxes, cache.boxes, (b) => JSON.stringify([b.sourceId, b.kind, b.min, b.max, b.yaw, b.pitch, b.roll, b.surface, b.roof]));
  const [g0, g1] = [was.ground?.heights ?? [], v.shownTerrain?.heights ?? []];
  const moved = g0 === g1 ? 0 : g1.reduce((t, h, i) => t + (h === g0[i] ? 0 : 1), 0);
  const cuts = apart(was.cuts, v.drawnBores ?? [], (c) => JSON.stringify([c.min, c.max]));
  const before = new Map(was.entities.map((e) => [e.id, e]));
  const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  let [fresh, other] = [0, 0];
  for (const e of v.drawnDoc?.entities ?? []) {
    const o = before.get(e.id);
    if (!o) fresh++;
    else if (!same(o, e)) other++;
    before.delete(e.id);
  }
  const plants = new Map(v.foliage?.placed?.out ?? []);
  const lists = (m) => JSON.stringify([...(m ?? [])]);
  let chunks = 0;
  for (const k of new Set([...was.plants.keys(), ...plants.keys()])) if (was.plants.get(k) !== plants.get(k) && lists(was.plants.get(k)) !== lists(plants.get(k))) chunks++;
  return `drawn boxes ${boxes}; faces ${cache.removed ? `${cache.added.length} new, ${cache.removed.length} gone` : 'all'} of ${faces}; ground points ${moved} of ${g1.length}; ground cuts ${cuts}; entities ${fresh} new, ${before.size} gone, ${other} changed of ${v.drawnDoc?.entities.length ?? 0}; plant beds ${chunks} of ${plants.size}`;
}

/** Open ground for a one-bay room, as mapmaker-times.mjs finds it. */
function openGround() {
  const ed = window.__editor;
  ed.setLevel(0, true);
  ed.setTool({ kind: 'build', part: 'room', style: 'window', stair: 'straight' });
  const b = ed.doc.bounds ?? { min: [-200, -200], max: [200, 200] };
  for (let x = b.min[0] + 20; x < b.max[0] - 20; x += 8)
    for (let z = b.min[1] + 20; z < b.max[1] - 20; z += 8) {
      const [cx, cz] = [Math.floor(x / 4) * 4 + 2, Math.floor(z / 4) * 4 + 2];
      ed.hoverPoint = { x: cx, y: 0, z: cz };
      ed.build.update();
      if (ed.build.action && !('error' in ed.build.action.result)) return [cx, cz];
    }
  return null;
}

/** The room's building placed as `more` further linked copies (Snap · average, Ground: Fit), the first seated too. */
function placeCopies([sx, sz, more]) {
  const ed = window.__editor;
  const doc = ed.doc;
  const first = doc.setPieces[doc.setPieces.length - 1];
  const def = ed.pieceDef(first.piece);
  const b = doc.bounds ?? { min: [-200, -200], max: [200, 200] };
  const spots = [];
  ed.setTool({ kind: 'build', part: 'room', style: 'window', stair: 'straight' });
  for (let x = b.min[0] + 24; x < b.max[0] - 24 && spots.length < more; x += 24)
    for (let z = b.min[1] + 24; z < b.max[1] - 24 && spots.length < more; z += 24) {
      const [cx, cz] = [Math.floor(x / 4) * 4 + 2, Math.floor(z / 4) * 4 + 2];
      if (Math.hypot(cx - sx, cz - sz) < 24) continue;
      ed.hoverPoint = { x: cx, y: 0, z: cz };
      ed.build.update();
      if (ed.build.action && !('error' in ed.build.action.result)) spots.push([cx, cz]);
    }
  ed.setTool({ kind: 'setpiece', piece: def.id });
  ed.pieces.structSeat = { mode: 'snap', at: 'average' };
  ed.pieces.structGround = 'fit';
  for (const [x, z] of spots) {
    ed.hoverPoint = { x, y: 0, z };
    ed.hoverCell = [Math.round(x / 8), Math.round(z / 8), 0];
    ed.pieces.placeStructure(def);
  }
  ed.run('Seat', { kind: 'updateSetPieces', before: [first], after: [{ ...first, seat: { mode: 'snap', at: 'average' }, ground: 'fit' }] });
  ed.setTool({ kind: 'select' });
  // (The level mapmaker-times.mjs is on by then: the first copy's own.)
  ed.setLevel(ed.placementOf(window.__testHouse).z, true);
  return ed.doc.setPieces.filter((p) => p.piece === def.id).length;
}

/**
 * A wall of their own for the first `n` linked copies of the seated building (Only this copy), as the panel writes it: the
 * even ones have an arched window on the south, the odd ones a plain wall; -1: the last copy's east side alone. One step.
 */
function ownWalls(n) {
  const ed = window.__editor;
  const { piece } = ed.placementOf(window.__testHouse);
  const copies = ed.doc.setPieces.filter((p) => p.piece === piece);
  const which = n < 0 ? copies.slice(-1) : copies.slice(0, n);
  if (!which.length) return;
  const own = (p, i) => ({ ...p.overrides?.edges?.[0], ...(n < 0 ? { '0,0:E': 'wall' } : { '0,0:S': i % 2 ? 'wall' : 'window_arched' }) });
  ed.run('Only this copy', { kind: 'updateSetPieces', before: which, after: which.map((p, i) => ({ ...p, overrides: { ...p.overrides, edges: { 0: own(p, i) } } })) });
}

function drawRoom([x0, z0, x1, z1, level]) {
  const ed = window.__editor;
  ed.setLevel(level, true);
  ed.setTool({ kind: 'build', part: 'room', style: 'door', stair: 'straight' });
  ed.hoverPoint = { x: x0, y: level * 4, z: z0 };
  ed.build.update();
  ed.build.pointerDown(false);
  ed.hoverPoint = { x: x1, y: level * 4, z: z1 };
  ed.build.update();
  ed.build.pointerUp();
  ed.setLevel(0, true);
}

async function pass(label, url, n) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
  const out = {};
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    page.on('pageerror', (e) => console.log(`  page error (${label}): ${e.message}`));
    await page.goto(`${url}/?mode=editor&test=1`);
    await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
    await page.evaluate(() => window.__editor.setOwner?.(true));
    await openInMapMaker(page, MAP);
    const onPieces = KINDS.filter((k) => k === 'wall' || k === 'move');
    if (onPieces.length && !(await page.evaluate(() => window.__editor.doc.setPieces?.length))) throw new Error(`"${MAP}" has no set piece, and ${onPieces.join(' and ')} change one: leave them out of KINDS, or take another map`);
    // (The navigation check held, as mapmaker-times.mjs holds it: the edit's own redraw is timed, not a build beside it.)
    await page.evaluate(() => window.__editor.checks.pause());
    await sleep(6000);
    await page.evaluate(instrument);
    const cdp = await page.context().newCDPSession(page);
    if (THROTTLE) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    const settled = () => page.waitForFunction(() => window.__editor.renderedRevision === window.__editor.history.revision, null, { timeout: 120000 });
    const edit = async (kind, act, rounds, arg = null) => {
      const rows = [];
      const changes = [];
      for (let i = 0; i < rounds; i++) {
        const asked = process.env.CHANGED && n === 0 && i < 2;
        if (asked) await page.evaluate(note);
        await sleep(GAP);
        await page.evaluate(() => Object.assign(window.__times, { refresh: 0, setMap: 0 }));
        const r = await page.evaluate(() => window.__editor.history.revision);
        const profiled = process.env.PROFILE && n === 0;
        if (profiled) {
          await cdp.send('Profiler.enable');
          await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
          await cdp.send('Profiler.start');
        }
        await page.evaluate(act, arg ? [i, arg] : i);
        await page.waitForFunction((was) => window.__editor.history.revision !== was && window.__editor.renderedRevision === window.__editor.history.revision, r, { timeout: 120000 });
        if (profiled) writeFileSync(`${process.env.PROFILE}-${label}-${kind}${i}.cpuprofile`, JSON.stringify((await cdp.send('Profiler.stop')).profile));
        const t = await page.evaluate(() => ({ ...window.__times }));
        rows.push([Math.round(t.refresh * 10) / 10, Math.round(t.setMap * 10) / 10]);
        if (asked) changes.push(await page.evaluate(changed));
      }
      out[kind] = rows;
      const what = await page.evaluate(() => {
        const v = window.__editor.view;
        const { full, redone, why } = v.faceCache ?? {};
        return `level ${window.__editor.level}, redraws ${JSON.stringify({ ...v.redraws, ...v.area.redraws })}, faces ${full ? `all (${why})` : redone}`;
      });
      console.log(`  ${label} ${n + 1}/${PASSES} ${kind}: refresh ${median(rows.map((x) => x[0]))} ms (setMap ${median(rows.map((x) => x[1]))}) · ${rows.map((x) => x.join('/')).join(', ')} · ${what}`);
      for (const c of changes) console.log(`    changed: ${c}`);
      if (process.env.SHOTS && n === 0) await page.screenshot({ path: `${process.env.SHOTS}-${label}-${kind}.png` });
    };
    const even = ROUNDS + (ROUNDS % 2);
    if (KINDS.includes('wall'))
      await edit(
        'wall',
        () => {
          const ed = window.__editor;
          const p = ed.doc.setPieces[0];
          const { breakWalls, ...rest } = p;
          ed.run('Breakable walls', { kind: 'updateSetPieces', before: [p], after: [breakWalls ? rest : { ...p, breakWalls: {} }] });
        },
        even,
      );
    if (KINDS.includes('move'))
      await edit(
        'move',
        (i) => {
          const ed = window.__editor;
          const p = ed.doc.setPieces[ed.doc.setPieces.length - 1];
          ed.run('Move', { kind: 'updateSetPieces', before: [p], after: [{ ...p, x: p.x + (i % 2 ? -1 : 1) }] });
        },
        even,
      );
    if (['build', 'save', 'save1', 'one', 'save5'].some((k) => KINDS.includes(k))) {
      const spot = await page.evaluate(openGround);
      if (!spot) throw new Error('no open ground found for a room');
      await page.evaluate(([x, z]) => {
        const ed = window.__editor;
        ed.setTool({ kind: 'build', part: 'room', style: 'window', stair: 'straight' });
        ed.hoverPoint = { x, y: 0, z };
        ed.build.update();
        ed.build.pointerDown(false);
        ed.build.pointerUp();
      }, spot);
      await settled();
      // (The test house, by its ID: the map has seated buildings of its own.)
      await page.evaluate(() => {
        window.__testHouse = window.__editor.doc.setPieces.at(-1).id;
      });
      if (KINDS.includes('build'))
        await edit(
          'build',
          ([i, [x, z]]) => {
            const ed = window.__editor;
            ed.setTool({ kind: 'build', part: 'opening', style: ['window', 'door', 'window_arched', 'door_arched'][i % 4], stair: 'straight' });
            ed.hoverPoint = { x, y: 0, z: z - 1.7 };
            ed.build.update();
            ed.build.pointerDown(false);
          },
          ROUNDS,
          spot,
        );
      // One copy first (the diagnostic), then ten: each the designer's Save, its undo step taken back and done again. Then
      // copies that have something otherwise (`differ` of them): the Save, and one copy's own change on the map it left.
      for (const [kind, copies, differ, alone] of [
        ['save1', 1, 0],
        ['save', 10, 0, 'one'],
        ['save5', 10, 5],
      ]) {
        // (A build from before map format 80 has nothing of one copy's own to show.)
        const own = (await page.evaluate(() => window.__editor.doc.formatVersion)) >= 80;
        const asked = [kind, alone].filter((k) => k && KINDS.includes(k) && (own || (k !== 'one' && k !== 'save5')));
        if (!asked.length) continue;
        const has = await page.evaluate(() => window.__editor.doc.setPieces.filter((p) => p.piece === window.__editor.placementOf(window.__testHouse).piece).length);
        const placed = await page.evaluate(placeCopies, [...spot, copies - has]);
        if (placed !== copies) console.log(`  (${label}: ${placed} copies placed of ${copies})`);
        await settled();
        await page.evaluate(ownWalls, differ);
        await settled();
        await page.evaluate(() => {
          const ed = window.__editor;
          ed.designer.open(ed.pieceDef(ed.placementOf(window.__testHouse).piece));
        });
        await settled();
        const bay = await page.evaluate(() => {
          const p = window.__editor.doc.setPieces[0];
          return [p.x * 8 + (p.bay?.[0] ?? 0) * 4 + 2, p.y * 8 + (p.bay?.[1] ?? 0) * 4 + 2];
        });
        for (const level of [-1, 1]) await page.evaluate(drawRoom, [bay[0], bay[1], bay[0], bay[1], level]);
        await settled();
        await sleep(500);
        await page.evaluate(() => window.__editor.designer.save(() => window.__editor.designer.close(), 'Perf house'));
        await settled();
        await sleep(2000);
        const there = (i) => (i % 2 === 0 ? window.__editor.undo() : window.__editor.redo());
        if (asked.includes(kind)) await edit(kind, there, even);
        if (alone && asked.includes(alone)) {
          await page.evaluate(ownWalls, -1);
          await settled();
          await edit(alone, there, even);
          await page.evaluate(() => window.__editor.undo());
          await settled();
        }
        // (Back to the one-bay room for the next: the Save taken back.)
        await page.evaluate(() => window.__editor.undo());
        await settled();
      }
    }
  } finally {
    await browser.close();
  }
  return out;
}

const all = Object.fromEntries(builds.map(([label]) => [label, {}]));
for (let n = 0; n < PASSES; n++) {
  // (In turn, the first of a pass changing: neither build always runs on the warmer machine.)
  for (const [label, url] of n % 2 ? [...builds].reverse() : builds) {
    for (const [kind, rows] of Object.entries(await pass(label, url, n))) (all[label][kind] ??= []).push(rows);
    if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ map: MAP, throttle: THROTTLE, rounds: ROUNDS, builds: all }));
  }
}
console.log(`\n${MAP} · ${PASSES} passes of ${ROUNDS} · throttle ${THROTTLE || 'none'} · refresh, ms: median (10th to 90th percentile, all samples) · of which setMap · each pass's median`);
for (const kind of KINDS) {
  // (A Save's undo puts the simpler house back and its redo the bigger one: apart, and together as the gate takes them.)
  const parts = kind.startsWith('save') || kind === 'one' ? [['undo', 0], ['redo', 1], ['both', null]] : [['', null]];
  for (const [name, odd] of parts)
    for (const [label] of builds) {
      const runs = (all[label][kind] ?? []).map((rows) => rows.filter((_, i) => odd === null || i % 2 === odd));
      if (!runs.length) continue;
      const refresh = runs.flat().map((x) => x[0]);
      console.log(`${`${kind}${name ? ` ${name}` : ''}`.padEnd(11)} ${label.padEnd(8)} ${String(median(refresh)).padStart(7)} (${at(refresh, 0.1)} to ${at(refresh, 0.9)}) · ${median(runs.flat().map((x) => x[1]))} · ${runs.map((r) => median(r.map((x) => x[0]))).join(', ')}`);
    }
}
