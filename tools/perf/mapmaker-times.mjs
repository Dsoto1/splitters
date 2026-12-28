// MapMaker's two reported times on a big map (MapMaker phase 0, docs/MAPMAKER_PARTS.md; phase 1 turns them into CI
// gates: 100 ms an edit, Test in 5 s): (a) one edit, from the command to the map drawn again (EditorApp.refresh, of
// which EditorView.setMap), and (b) Test start, from pressing Test to the match ready and to the loading screen gone.
// Also the navigation check's time and the browser's memory around it (the 2026-11-29 out-of-memory bug).
//
//   node tools/perf/mapmaker-times.mjs [map name as the Open dialog lists it]      (after `pnpm build`; default St. Jasper's)
//   TIMES_ROUNDS=<n>     edits measured per kind (default 3; the median is reported)
//   TIMES_JSON=<file>    the numbers as JSON
//   TIMES_PROFILE=<prefix>  also CPU profiles of the Save's undo and redo on the map, two each; TIMES_STOP_AFTER_SAVE=1 ends there
//   TIMES_CPU_THROTTLE=<x>  the page's script slowed x times once the map is open (CDP), a slower runner's main thread
//   TIMES_VIEWPORT=<w>x<h>  the page's size (default 1280x720; larger: software drawing takes longer a frame)
//   TIMES_QUERY=<query>  more of the page's query (`&perfoff=navend`: the check's worker kept, as before phase 0)
//   TIMES_PORT / TIMES_URL / CHROMIUM   as tools/perf/editor-edit.mjs
//   TIMES_MAX_STRUCT_MS / TIMES_MAX_GROUND_MS  structures' gates (docs/STRUCTURE_DESIGNER.md section 9): an edit to a
//                        structure with its 10 linked copies redrawn, and the ground step for 30 Fit copies (ms)
//   TIMES_MAX_DESIGN_OPEN_MS / TIMES_MAX_DESIGN_EDIT_MS / TIMES_MAX_DESIGN_SAVE_MS  the Structure Designer's gates (section 9
//                        of docs/STRUCTURE_DESIGNER.md): opening it on a 200-bay structure, an edit in it, Save with 10
//                        linked copies redrawn on the map (its step undone and done again, as an edit) (ms); Back to map
//                        (the whole map drawn again in place of the scratch one) is reported as design_back_ms
//   TIMES_MAX_EDIT_MS / TIMES_MAX_TEST_MS  the CI gates (`pnpm perf:mapmaker`): fail when the Build tool edit's refresh
//                        (median) or Test's match ready takes longer. The edits are timed with the navigation check
//                        held (as during a Test), so a Recast build on the other cores isn't timed with them.
//   TIMES_USUAL_BENCH_MS  the runner-speed baseline's usual time on the machine the gates are set for (CI's runner):
//                        the gates grow by how much slower this machine measures (runnerSpeed.mjs, timed in a blank
//                        page before and after), never shrink, at most TIMES_SPEED_CAP (default 1.5) times. Unset: the
//                        gates as given (the baseline is still measured and printed).
//
// The last line is `MAPMAKER_TIMES map=… edit_ms=… edit_setmap_ms=… move_ms=… build_room_ms=… build_edit_ms=… build_edit_refresh_ms=… test_ready_ms=… test_loading_gone_ms=…
// nav_check_ms=… bench_ms=…/… gate_scale=… browser_peak_mb=… browser_after_check_mb=…`. Software rendering here: the times are this machine's, compare runs on one machine.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { measureRunnerSpeed, scaledBudget, speedScale } from './runnerSpeed.mjs';

/** A full garbage collection in the page (Chrome's own, over CDP), so one doesn't land in the next timed call. */
async function collectGarbage(page) {
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.detach();
  } catch {}
}

const PORT = process.env.TIMES_PORT ?? '4291';
const CLIENT = process.env.TIMES_URL ?? `http://127.0.0.1:${PORT}`;
const MAP = process.argv[2] ?? "St. Jasper's Military Academy";
const ROUNDS = Number(process.env.TIMES_ROUNDS ?? 3);
const QUERY = process.env.TIMES_QUERY ?? '';
const USUAL_BENCH_MS = Number(process.env.TIMES_USUAL_BENCH_MS ?? 0);
const SPEED_CAP = Number(process.env.TIMES_SPEED_CAP ?? 1.5);

const server = process.env.TIMES_URL ? { pid: 0 } : spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', PORT, '--strictPort'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    if (server.pid) process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);

async function waitForHttp(url) {
  for (let i = 0; i < 240; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await sleep(250);
  }
  throw new Error(`${url} did not come up`);
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};

/** Resident memory of a process and every process under it (MB; Linux /proc, else null): the whole browser. */
function treeMB(pid) {
  try {
    const kids = new Map();
    for (const d of readdirSync('/proc')) {
      if (!/^\d+$/.test(d)) continue;
      try {
        const ppid = Number(readFileSync(`/proc/${d}/stat`, 'utf8').split(') ')[1].split(' ')[1]);
        if (!kids.has(ppid)) kids.set(ppid, []);
        kids.get(ppid).push(Number(d));
      } catch {}
    }
    let kb = 0;
    const walk = (p) => {
      try {
        kb += Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${p}/status`, 'utf8'))?.[1] ?? 0);
      } catch {}
      for (const k of kids.get(p) ?? []) walk(k);
    };
    walk(pid);
    return Math.round(kb / 1024);
  } catch {
    return null;
  }
}

/** Time the editor's refresh and the view's setMap per edit (inclusive, ms; the slowest refresh of the step). */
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

try {
  await waitForHttp(CLIENT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
  // (The browser is started under this process: everything below it but this process and the preview server.)
  const pid = process.pid;
  // This machine's speed now (a slow runner is slow at all of it): timed before MapMaker opens and again after Test.
  const bench = await measureRunnerSpeed(browser);
  const own = () => (treeMB(process.pid) ?? 0) - (process.env.TIMES_URL ? 0 : treeMB(server.pid) ?? 0) - Math.round(process.memoryUsage().rss / 1048576);
  const [vw, vh] = (process.env.TIMES_VIEWPORT ?? '1280x720').split('x').map(Number);
  const context = await browser.newContext({ viewport: { width: vw, height: vh } });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?mode=editor&test=1&memory=1${QUERY}`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  await page.evaluate(() => window.__editor.setOwner?.(true));
  // File → Open… (MapMaker 2a: the file buttons are the File menu's items).
  await page.click('#ed-file-btn');
  await page.click('#ed-open');
  const rowSel = `#ed-library li:has-text(${JSON.stringify(MAP)})`;
  await page.waitForSelector(rowSel, { timeout: 60000 });
  const before = await page.evaluate(() => window.__editor.doc.metadata.id);
  const opened0 = Date.now();
  await page.locator(rowSel).first().locator('button').first().click();
  await page.waitForFunction((b) => window.__editor.doc.metadata.id !== b, before, { timeout: 300000 });
  const openMs = Date.now() - opened0;
  // The map's navigation check, to its end, with the browser's memory sampled meanwhile.
  let peak = own();
  const sampler = setInterval(() => (peak = Math.max(peak, own())), 100);
  const c0 = Date.now();
  await page.evaluate(() => (window.__editor.checks.prebuilt = null));
  await page.waitForFunction(() => window.__editor.checks.prebuilt && !window.__editor.checks.navRunning, null, { timeout: 600000, polling: 250 });
  const navMs = Date.now() - c0;
  clearInterval(sampler);
  // What the browser holds once the check is over (its worker ended on a big map, or kept with `perfoff=navend`).
  await sleep(3000);
  const settled = own();
  const build = await page.evaluate(() => window.__editor.checks.lastBuild);
  const heap = async () => Math.round((await page.evaluate(() => performance.memory?.usedJSHeapSize ?? 0)) / 1048576);
  const heapAfterCheck = await heap();
  console.log(`${MAP}: opened in ${openMs} ms; navigation check ${navMs} ms (grid ${build?.grid.width}×${build?.grid.height}, Recast ${build ? Math.round(build.wasm.done / 1048576) : '?'} MB); browser peak ${peak} MB, ${settled} MB after it; page heap ${heapAfterCheck} MB`);
  await page.evaluate(instrument);
  if (process.env.TIMES_CPU_THROTTLE) {
    // A slower runner's main thread (CDP's CPU throttling: the page's script runs that many times slower).
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.TIMES_CPU_THROTTLE) });
  }
  // The edits are timed with the navigation check held (as while a Test runs: mapChecks pause), so what is timed is the
  // edit's own redraw, not a Recast build beside it on a machine with few cores. Started again before Test.
  await page.evaluate(() => window.__editor.checks.pause());

  // (a) One edit that redraws the whole map (a set piece's walls made breakable and back: the owner's 2.2 s edit), and
  // one move of a set piece by a metre. Each: from the command to the map drawn (renderedRevision caught up).
  const edit = async (label, act, rounds = ROUNDS, arg = null) => {
    const rows = [];
    for (let i = 0; i < rounds; i++) {
      await sleep(3000);
      await page.evaluate(() => Object.assign(window.__times, { refresh: 0, setMap: 0 }));
      const r = await page.evaluate(() => window.__editor.history.revision);
      const t0 = Date.now();
      await page.evaluate(act, arg ? [i, arg] : i);
      await page.waitForFunction((r) => window.__editor.history.revision !== r && window.__editor.renderedRevision === window.__editor.history.revision, r, { timeout: 120000 });
      const wall = Date.now() - t0;
      const t = await page.evaluate(() => window.__times);
      rows.push({ wallMs: wall, refreshMs: Math.round(t.refresh), setMapMs: Math.round(t.setMap) });
    }
    const out = { refreshMs: median(rows.map((x) => x.refreshMs)), setMapMs: median(rows.map((x) => x.setMapMs)), wallMs: median(rows.map((x) => x.wallMs)), rows };
    console.log(`  ${label}: refresh ${out.refreshMs} ms (setMap ${out.setMapMs} ms), command to drawn ${out.wallMs} ms · each: ${rows.map((x) => `${x.refreshMs}/${x.setMapMs}`).join(', ')}`);
    return out;
  };
  const heapBeforeEdits = await heap();
  const wallEdit = await edit('breakable walls on a set piece (whole map redrawn)', () => {
    const ed = window.__editor;
    const p = ed.doc.setPieces[0];
    const { breakWalls, ...rest } = p;
    ed.run('Breakable walls', { kind: 'updateSetPieces', before: [p], after: [breakWalls ? rest : { ...p, breakWalls: {} }] });
  });
  const moveEdit = await edit('move a set piece 1 m', (i) => {
    const ed = window.__editor;
    const p = ed.doc.setPieces[ed.doc.setPieces.length - 1];
    ed.run('Move', { kind: 'updateSetPieces', before: [p], after: [{ ...p, x: p.x + (i % 2 ? -1 : 1) }] });
  }, ROUNDS + (ROUNDS % 2));
  // (An even number of moves, there and back: the piece ends where it was, not overlapping its neighbour for the Test.)
  // (c) The Build tool (MapMaker phase 1): a one-bay room on open ground, then an opening on it changed (window, door,
  // …): each re-derives the one building and expands it (the phase 1 gate: 100 ms an edit on St. Jasper's).
  const spot = await page.evaluate(() => {
    const ed = window.__editor;
    ed.setLevel(0, true);
    ed.setTool({ kind: 'build', part: 'room', style: 'window', stair: 'straight' });
    const b = ed.doc.bounds ?? { min: [-200, -200], max: [200, 200] };
    for (let x = b.min[0] + 20; x < b.max[0] - 20; x += 8)
      for (let z = b.min[1] + 20; z < b.max[1] - 20; z += 8) {
        // (A bay's centre: x and z of the bay grid, 4 m.)
        const [cx, cz] = [Math.floor(x / 4) * 4 + 2, Math.floor(z / 4) * 4 + 2];
        ed.hoverPoint = { x: cx, y: 0, z: cz };
        ed.build.update();
        if (ed.build.action && !('error' in ed.build.action.result)) return [cx, cz];
      }
    return null;
  });
  let roomEdit = null;
  let openingEdit = null;
  if (spot) {
    roomEdit = await edit('Build tool: a one-bay room (a new building)', ([, [x, z]]) => {
      const ed = window.__editor;
      ed.setTool({ kind: 'build', part: 'room', style: 'window', stair: 'straight' });
      ed.hoverPoint = { x, y: 0, z };
      ed.build.update();
      ed.build.pointerDown(false);
      ed.build.pointerUp();
    }, 1, spot);
    openingEdit = await edit('Build tool: an opening on the building (re-derived)', ([i, [x, z]]) => {
      const ed = window.__editor;
      ed.setTool({ kind: 'build', part: 'opening', style: ['window', 'door', 'window_arched', 'door_arched'][i % 4], stair: 'straight' });
      ed.hoverPoint = { x, y: 0, z: z - 1.7 };
      ed.build.update();
      ed.build.pointerDown(false);
    }, ROUNDS, spot);
  } else console.log('  Build tool: no open ground found for a room');

  // (d) Structures (MapMaker step 1.5, docs/STRUCTURE_DESIGNER.md section 9): the room's building placed as 10 linked
  // copies (Snap · average, Ground: Fit) on open ground round the map; then an edit to the structure (an opening, as a
  // Save does: every copy re-expanded, the ground worked out again near them, redrawn), the placing ghost moved, and
  // the ground step's share of a load with 30 Fit copies. Test below then starts with the 10 copies on the map.
  let structEdit = null;
  let ghostMs = null;
  let groundMs = null;
  if (spot) {
    const placed = await page.evaluate(([sx, sz]) => {
      const ed = window.__editor;
      const doc = ed.doc;
      const first = doc.setPieces[doc.setPieces.length - 1];
      // (By its ID from here on: St. Jasper's has seated buildings of its own since 26 December 2026, and until the 27th the
      // first of those was taken for it, with one copy.)
      window.__testHouse = first.id;
      const def = ed.pieceDef(first.piece);
      if (!def?.building) return 0;
      const b = doc.bounds ?? { min: [-200, -200], max: [200, 200] };
      const spots = [];
      ed.setTool({ kind: 'build', part: 'room', style: 'window', stair: 'straight' });
      for (let x = b.min[0] + 24; x < b.max[0] - 24 && spots.length < 9; x += 24)
        for (let z = b.min[1] + 24; z < b.max[1] - 24 && spots.length < 9; z += 24) {
          const [cx, cz] = [Math.floor(x / 4) * 4 + 2, Math.floor(z / 4) * 4 + 2];
          if (Math.hypot(cx - sx, cz - sz) < 24) continue;
          ed.hoverPoint = { x: cx, y: 0, z: cz };
          ed.build.update();
          if (ed.build.action && !('error' in ed.build.action.result)) spots.push([cx, cz]);
        }
      ed.setTool({ kind: 'setpiece', piece: def.id });
      ed.pieces.structSeat = { mode: 'snap', at: 'average' };
      ed.pieces.structGround = 'fit';
      let n = 0;
      for (const [x, z] of spots) {
        ed.hoverPoint = { x, y: 0, z };
        ed.hoverCell = [Math.round(x / 8), Math.round(z / 8), 0];
        const before = ed.history.revision;
        ed.pieces.placeStructure(def);
        if (ed.history.revision !== before) n++;
      }
      // The first copy (the room's building) seated and fitted too.
      ed.run('Seat', { kind: 'updateSetPieces', before: [first], after: [{ ...first, seat: { mode: 'snap', at: 'average' }, ground: 'fit' }] });
      ed.setTool({ kind: 'select' });
      return n + 1;
    }, spot);
    console.log(`  structures: ${placed} linked copies placed (Snap · average, Ground: Fit)`);
    structEdit = await edit(`structure edit with ${placed} linked copies (every copy re-expanded, the ground worked out again, redrawn)`, ([i, [x, z]]) => {
      const ed = window.__editor;
      ed.setTool({ kind: 'build', part: 'opening', style: ['door', 'window', 'door_arched', 'window_arched'][i % 4], stair: 'straight' });
      ed.hoverPoint = { x, y: 0, z: z - 1.7 };
      ed.setLevel(ed.placementOf(window.__testHouse).z, true);
      // (Its first change asks whom it is for, client editor/copyScope.ts: all its copies, which is what is timed here.)
      ed.copyScope.set(window.__testHouse, 'all');
      ed.build.update();
      ed.build.pointerDown(false);
    }, ROUNDS, spot);
    ghostMs = await page.evaluate(([sx, sz]) => {
      const ed = window.__editor;
      const p = ed.placementOf(window.__testHouse);
      ed.setTool({ kind: 'setpiece', piece: p.piece });
      const times = [];
      for (let i = 0; i < 40; i++) {
        const x = sx + 30 + (i % 10) * 1.3;
        const z = sz + 30 + Math.floor(i / 10) * 1.3;
        ed.hoverPoint = { x, y: 0, z };
        ed.hoverCell = [Math.round(x / 8), Math.round(z / 8), 0];
        const t0 = performance.now();
        ed.pieces.updatePieceGhost();
        times.push(performance.now() - t0);
      }
      ed.setTool({ kind: 'select' });
      times.sort((a, b) => a - b);
      return Math.round(times[times.length >> 1] * 10) / 10;
    }, spot);
    // The ground step: a few milliseconds of pure JS (the median of 3 in the page), timed after the edits above left
    // the page's heap full of their garbage. CI's 74.2 ms against its usual 2-11 ms on the same code (run 47690862561;
    // the job's runner speed ×1.00, the ghost's 0.4 ms beside it) was a pause landing in two of the three samples, not
    // the step: a collection of that garbage (as in FLAKES.md, "starting explosion") or a lost time slice. The garbage
    // is collected first, and the median of three such medians is kept (each logged, so a repeat names itself).
    const grounds = [];
    for (let k = 0; k < 3; k++) {
      await collectGarbage(page);
      grounds.push(await page.evaluate(() => window.__editor.structureGroundMs(30)));
    }
    groundMs = grounds.some((g) => g === null) ? null : grounds.slice().sort((a, b) => a - b)[1];
    console.log(`  structures: the placing ghost moved ${ghostMs} ms a move (median of 40; target 16 ms); the ground step for 30 Fit copies ${groundMs} ms (${grounds.join(', ')})`);
  }
  // (e) The Structure Designer (MapMaker step 1.5 part B1, docs/STRUCTURE_DESIGNER.md section 9): opened on the
  // structure with its 10 linked copies, a basement bay and a Level 1 room drawn in it, then Save and Back to map (every
  // copy re-expanded, the ground worked out again near them, the map redrawn); then a 200-bay hall made in the designer
  // (two 10 × 10-bay storeys, a basement and a top room), opened again (timed), and edits in it (an opening changed:
  // the scratch map redrawn).
  let designOpenMs = null;
  let designEdit = null;
  let designSaveMs = null;
  let designSave = null;
  let designBackMs = null;
  if (spot) {
    // A rectangle of bays drawn with the Build tool's Room in the designer (bay corners in metres, on a level).
    const room = ([x0, z0, x1, z1, level]) => {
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
    };
    const settled = () => page.waitForFunction(() => window.__editor.renderedRevision === window.__editor.history.revision, null, { timeout: 120000 });
    // The work a step costs, as the edits are timed (the page's own work, not the frames SwiftShader takes to show it):
    // the call itself (its refresh inside) plus the longest refresh after it until the map is drawn.
    // (`fn` runs in the page and returns how long its call took.)
    const work = async (fn) => {
      const sync = await page.evaluate(fn);
      await page.evaluate(() => Object.assign(window.__times, { refresh: 0, setMap: 0 }));
      await settled();
      const after = await page.evaluate(() => window.__times.refresh);
      return Math.round(sync + after);
    };
    const copies = await page.evaluate(() => {
      const ed = window.__editor;
      const p = ed.placementOf(window.__testHouse);
      ed.designer.open(ed.pieceDef(p.piece));
      return ed.doc.setPieces?.length ?? 0;
    });
    await settled();
    // Its one bay on the scratch map: a basement bay under it and a Level 1 room over it.
    const bay = await page.evaluate(() => {
      const ed = window.__editor;
      const p = ed.doc.setPieces[0];
      const ax = p.x * 8 + (p.bay?.[0] ?? 0) * 4;
      const az = p.y * 8 + (p.bay?.[1] ?? 0) * 4;
      return [ax + 2, az + 2];
    });
    await page.evaluate(room, [bay[0], bay[1], bay[0], bay[1], -1]);
    await page.evaluate(room, [bay[0], bay[1], bay[0], bay[1], 1]);
    await settled();
    await sleep(1000);
    // Save and Back to map: the Save's command (one step on the map) and the mode switch, which draws the whole map
    // again in place of the scratch one (reported, not gated: the view keeps no meshes of the map while designing).
    const backMs = await work(() => {
      const ed = window.__editor;
      const t = performance.now();
      ed.designer.save(() => ed.designer.close(), 'Perf house');
      return performance.now() - t;
    });
    const saveCmdMs = await page.evaluate(() => window.__editor.designer.saveMs);
    const after = await page.evaluate(() => {
      const ed = window.__editor;
      const p = ed.placementOf(window.__testHouse);
      const def = ed.pieceDef(p.piece);
      return { copies: ed.doc.setPieces.filter((q) => q.piece === p.piece).length, storeys: def.building.storeys.length, rev: def.building.rev, undo: ed.history.undoLabel ?? '' };
    });
    console.log(`  designer: Save of a structure with ${after.copies} linked copies (the command ${Math.round(saveCmdMs)} ms; ${after.storeys} storeys, rev ${after.rev}; "${after.undo}") and Back to map, the whole map drawn again: ${backMs} ms of work (reported)`);
    designBackMs = backMs;
    // The Save on the map (the gate, section 9): its step undone and done again on the map, timed as an edit: every
    // copy re-expanded, the ground worked out again near them, redrawn.
    await settled();
    designSave = await edit(`designer: Save of a structure with ${after.copies} linked copies, on the map (its undo step taken back and done again: every copy re-expanded, the ground worked out again, redrawn)`, (i) => {
      const ed = window.__editor;
      if (i % 2 === 0) ed.undo();
      else ed.redo();
    }, ROUNDS % 2 ? ROUNDS + 1 : ROUNDS);
    designSaveMs = designSave.refreshMs;
    if (process.env.TIMES_PROFILE) {
      // The Save's undo and redo each profiled on their own (TIMES_PROFILE=<prefix>: <prefix>-undo<n>.cpuprofile, -redo<n>):
      // what the structure's new revision costs that its old one doesn't (docs/FLAKES.md "Save with 10 copies").
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
      for (let i = 0; i < Number(process.env.TIMES_PROFILE_ROUNDS ?? 4); i++) {
        const kind = i % 2 === 0 ? 'undo' : 'redo';
        await sleep(3000);
        await page.evaluate(() => Object.assign(window.__times, { refresh: 0, setMap: 0 }));
        const r = await page.evaluate(() => window.__editor.history.revision);
        if (process.env.TIMES_FACES) await page.evaluate(() => (window.__fb = window.__editor.view.faceCache?.boxes ?? []));
        await cdp.send('Profiler.start');
        await page.evaluate((k) => (k === 'undo' ? window.__editor.undo() : window.__editor.redo()), kind);
        await page.waitForFunction((r) => window.__editor.history.revision !== r && window.__editor.renderedRevision === window.__editor.history.revision, r, { timeout: 120000 });
        const { profile } = await cdp.send('Profiler.stop');
        const t = await page.evaluate(() => window.__times);
        writeFileSync(`${process.env.TIMES_PROFILE}-${kind}${i >> 1}.cpuprofile`, JSON.stringify(profile));
        const drawn = await page.evaluate(() => ({ ...window.__editor.view.redraws, faces: (({ full, redone, changed, why }) => ({ full, redone, changed, why }))(window.__editor.view.faceCache ?? {}) }));
        if (process.env.TIMES_FACES) {
          // What the step changed in the drawn boxes (by identity), grouped by kind and source: why a full pass.
          const d = await page.evaluate(() => {
            const before = new Set(window.__fb);
            const now = window.__editor.view.faceCache?.boxes ?? [];
            const after = new Set(now);
            const group = (list) => {
              const m = {};
              for (const b of list) {
                const k = `${b.kind}:${String(b.sourceId).replace(/[0-9a-f]{6,}|[0-9]+/g, '#').slice(0, 40)}`;
                m[k] = (m[k] ?? 0) + 1;
              }
              return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 12);
            };
            const fresh = now.filter((b) => !before.has(b));
            const gone = window.__fb.filter((b) => !after.has(b));
            return { before: window.__fb.length, now: now.length, fresh: fresh.length, gone: gone.length, freshBy: group(fresh), goneBy: group(gone) };
          });
          if (process.env.TIMES_FACES_DUMP) {
            const dump = await page.evaluate(() => {
              const all = [];
              const ids = new Map();
              const id = (b) => {
                let i = ids.get(b);
                if (i === undefined) ids.set(b, (i = all.push(b) - 1));
                return i;
              };
              return JSON.stringify({ all, before: window.__fb.map(id), now: (window.__editor.view.faceCache?.boxes ?? []).map(id) });
            });
            writeFileSync(`${process.env.TIMES_FACES_DUMP}-${kind}.json`, dump);
          }
          console.log(`  faces ${kind}: ${d.before} -> ${d.now} boxes; new objects ${d.fresh}, gone ${d.gone}`);
          console.log(`    new: ${JSON.stringify(d.freshBy)}`);
          console.log(`    gone: ${JSON.stringify(d.goneBy)}`);
        }
        console.log(`  profiled ${kind}: refresh ${Math.round(t.refresh)} ms (setMap ${Math.round(t.setMap)} ms); paths drawn again ${drawn?.paths}, kept ${drawn?.pathsKept} (since the map opened); faces ${drawn?.faces?.full ? `all clipped again (${drawn.faces.why})` : `${drawn?.faces?.redone} boxes clipped again`}`);
      }
      await cdp.detach();
      if (process.env.TIMES_STOP_AFTER_SAVE) {
        await browser.close();
        process.exit(0);
      }
    }
    // A 200-bay hall: two 10 × 10-bay storeys, a 2 × 2-bay basement and a 2 × 1-bay room on Level 2; saved, closed, opened again.
    await page.evaluate(() => window.__editor.designer.open(null));
    await settled();
    await page.evaluate(room, [-18, -18, 18, 18, 0]);
    await page.evaluate(room, [-18, -18, 18, 18, 1]);
    await page.evaluate(room, [-18, -18, -14, -14, -1]);
    await page.evaluate(room, [-18, -18, -14, -18, 2]);
    await settled();
    const hall = await page.evaluate(() => {
      const ed = window.__editor;
      const b = ed.doc.setPieces?.[0];
      const def = b && ed.pieceDef(b.piece);
      return def?.building ? def.building.storeys.reduce((n, s) => n + s.bays.length, 0) : 0;
    });
    await page.evaluate(() => window.__editor.designer.save(() => window.__editor.designer.close(), 'Perf hall'));
    await settled();
    await sleep(1000);
    const opens = [];
    for (let i = 0; i < 3; i++) {
      opens.push(
        await work(() => {
          const ed = window.__editor;
          const def = ed.pieces.myPieces.get(ed.doc.setPieceDefs.find((d) => d.displayName === 'Perf hall').id);
          const t = performance.now();
          ed.designer.open(def);
          return performance.now() - t;
        }),
      );
      if (i < 2) {
        await page.evaluate(() => window.__editor.designer.close());
        await settled();
        await sleep(500);
      }
    }
    designOpenMs = median(opens);
    console.log(`  designer: opened on a ${hall}-bay structure: ${designOpenMs} ms of work (each: ${opens.join(', ')})`);
    const hallBay = await page.evaluate(() => {
      const p = window.__editor.doc.setPieces[0];
      return [p.x * 8 + (p.bay?.[0] ?? 0) * 4 + 2, p.y * 8 + (p.bay?.[1] ?? 0) * 4 + 2];
    });
    designEdit = await edit('designer: an opening on the 200-bay, 3-storey structure with a basement (the scratch map redrawn)', ([i, [x, z]]) => {
      const ed = window.__editor;
      ed.setTool({ kind: 'build', part: 'opening', style: ['window', 'door', 'window_arched', 'door_arched'][i % 4], stair: 'straight' });
      ed.hoverPoint = { x, y: 0, z: z - 1.7 };
      ed.build.update();
      ed.build.pointerDown(false);
    }, ROUNDS, hallBay);
    await page.evaluate(() => window.__editor.designer.close());
    await settled();
  }
  const heapAfterEdits = await heap();
  console.log(`  page heap ${heapBeforeEdits} → ${heapAfterEdits} MB over the edits`);

  // (b) Test start: pressing Test (3 bots) to the match ready (`TEST ready`) and to the loading screen gone, once the
  // checks of the map as edited are done (the navigation check's navmesh is what Test takes: before it is back, the
  // match builds its own, 4-5 s more on this map).
  await page.evaluate(() => {
    window.__navBefore = window.__editor.checks.prebuilt;
    window.__editor.checks.resume();
  });
  await page.waitForFunction(() => !window.__editor.checks.stale, null, { timeout: 600000, polling: 250 });
  // (A map with errors gets no navigation check: said below. At most two minutes more for a check that never comes.)
  await page
    .waitForFunction(() => window.__editor.checks.allIssues().some((i) => i.severity === 'error') || (window.__editor.checks.prebuilt !== window.__navBefore && !window.__editor.checks.navRunning), null, { timeout: 120000, polling: 250 })
    .catch(() => console.log('  (no navigation check came back for the map as edited)'));
  await sleep(1500);
  await page.evaluate(() => {
    const f = (window.__startFrames = { loadingOff: 0 });
    const loading = document.getElementById('loading-screen');
    const tick = (now) => {
      if (!f.loadingOff && loading && loading.hidden && window.__cs) f.loadingOff = now;
      if (!f.loadingOff) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // (A Test refuses a map with errors: say which, rather than wait for a match that never starts.)
  const blocking = await page.evaluate(() => window.__editor.checks.allIssues().filter((i) => i.severity === 'error').map((i) => i.message));
  if (blocking.length) throw new Error(`the map has errors, so Test won't start: ${blocking.join('; ')}`);
  // (What the match said while it started: whether it took the check's navmesh, and what it waited on.)
  const said = [];
  page.on('console', (m) => said.push(m.text()));
  const t0 = await page.evaluate(() => {
    const t = performance.now();
    document.getElementById('ed-bots').value = '3';
    window.__editor.test();
    return t;
  });
  await page.waitForFunction(() => window.__testStartMs && window.__startFrames.loadingOff, null, { timeout: 300000 });
  const start = await page.evaluate((t0) => ({ readyMs: Math.round(window.__testStartMs), loadingGoneMs: Math.round(window.__startFrames.loadingOff - t0) }), t0);
  console.log(`  Test start: match ready ${start.readyMs} ms, loading screen gone ${start.loadingGoneMs} ms`);
  for (const line of said.filter((t) => /nav|TEST|ready|took|ms/i.test(t)).slice(0, 20)) console.log(`    ${line.slice(0, 200)}`);
  await context.close();
  bench.push(...(await measureRunnerSpeed(browser)));
  const scale = speedScale(bench, USUAL_BENCH_MS, SPEED_CAP);
  console.log(`  runner speed: the baseline in ${bench.join(', ')} ms${USUAL_BENCH_MS ? ` (usually ${USUAL_BENCH_MS}): gates ×${scale.toFixed(2)}` : ' (gates as given)'}`);
  await browser.close();

  const out = { map: MAP, benchMs: bench, gateScale: scale, openMs, navCheckMs: navMs, navBuild: build, browserPeakMB: peak, browserAfterCheckMB: settled, heapMB: { afterCheck: heapAfterCheck, beforeEdits: heapBeforeEdits, afterEdits: heapAfterEdits }, wallEdit, moveEdit, roomEdit, openingEdit, structEdit, structGhostMs: ghostMs, structGroundMs: groundMs, designOpenMs, designEdit, designSave, designSaveMs, designBackMs, testStart: start };
  if (process.env.TIMES_JSON) writeFileSync(process.env.TIMES_JSON, JSON.stringify(out, null, 1));
  // The CI gates (MapMaker phase 1, `pnpm perf:mapmaker`): a Build tool edit on the map (an opening on a building: the
  // one building derived again and the editor's refresh after it, the median of the rounds) and Test's match ready.
  const fails = [];
  const maxEdit = scaledBudget(Number(process.env.TIMES_MAX_EDIT_MS ?? 0), scale);
  if (maxEdit && !(openingEdit && openingEdit.refreshMs <= maxEdit)) fails.push(`a Build tool edit took ${openingEdit?.refreshMs ?? '(not measured)'} ms (at most ${maxEdit})`);
  const maxTest = scaledBudget(Number(process.env.TIMES_MAX_TEST_MS ?? 0), scale);
  if (maxTest && !(start.readyMs <= maxTest)) fails.push(`Test was ready in ${start.readyMs} ms (at most ${maxTest})`);
  // Structures (docs/STRUCTURE_DESIGNER.md section 9): an edit to a structure with its linked copies, and the ground step's share.
  const maxStruct = scaledBudget(Number(process.env.TIMES_MAX_STRUCT_MS ?? 0), scale);
  if (maxStruct && !(structEdit && structEdit.refreshMs <= maxStruct)) fails.push(`a structure edit with its copies took ${structEdit?.refreshMs ?? '(not measured)'} ms (at most ${maxStruct})`);
  // The Structure Designer (section 9): opening it on a 200-bay structure, an edit in it, Save with 10 copies and Back to map.
  const maxDesignOpen = scaledBudget(Number(process.env.TIMES_MAX_DESIGN_OPEN_MS ?? 0), scale);
  if (maxDesignOpen && !(designOpenMs !== null && designOpenMs <= maxDesignOpen)) fails.push(`opening the designer took ${designOpenMs ?? '(not measured)'} ms (at most ${maxDesignOpen})`);
  const maxDesignEdit = scaledBudget(Number(process.env.TIMES_MAX_DESIGN_EDIT_MS ?? 0), scale);
  if (maxDesignEdit && !(designEdit && designEdit.refreshMs <= maxDesignEdit)) fails.push(`an edit in the designer took ${designEdit?.refreshMs ?? '(not measured)'} ms (at most ${maxDesignEdit})`);
  const maxDesignSave = scaledBudget(Number(process.env.TIMES_MAX_DESIGN_SAVE_MS ?? 0), scale);
  if (maxDesignSave && !(designSaveMs !== null && designSaveMs <= maxDesignSave)) fails.push(`Save with 10 copies, redrawn on the map, took ${designSaveMs ?? '(not measured)'} ms (at most ${maxDesignSave})`);
  const maxGround = scaledBudget(Number(process.env.TIMES_MAX_GROUND_MS ?? 0), scale);
  if (maxGround && !(groundMs !== null && groundMs <= maxGround)) fails.push(`the ground step for 30 copies took ${groundMs ?? '(not measured)'} ms (at most ${maxGround})`);
  if (fails.length) {
    console.log(`MAPMAKER_TIMES_FAILED ${fails.join('; ')}`);
    process.exitCode = 1;
  } else if (maxEdit || maxTest) console.log(`MAPMAKER_TIMES_OK edit within ${maxEdit || '-'} ms, Test within ${maxTest || '-'} ms, a structure edit within ${maxStruct || '-'} ms, the ground step within ${maxGround || '-'} ms`);
  console.log(`MAPMAKER_TIMES map=${JSON.stringify(MAP)} edit_ms=${wallEdit.refreshMs} edit_setmap_ms=${wallEdit.setMapMs} move_ms=${moveEdit.refreshMs} build_room_ms=${roomEdit?.wallMs ?? 'na'} build_edit_ms=${openingEdit?.wallMs ?? 'na'} build_edit_refresh_ms=${openingEdit?.refreshMs ?? 'na'} struct_edit_ms=${structEdit?.refreshMs ?? 'na'} struct_ghost_ms=${ghostMs ?? 'na'} struct_ground_ms=${groundMs ?? 'na'} design_open_ms=${designOpenMs ?? 'na'} design_edit_ms=${designEdit?.refreshMs ?? 'na'} design_save_ms=${designSaveMs ?? 'na'} design_back_ms=${designBackMs ?? 'na'} test_ready_ms=${start.readyMs} test_loading_gone_ms=${start.loadingGoneMs} nav_check_ms=${navMs} bench_ms=${bench.join('/')} gate_scale=${scale.toFixed(2)} browser_peak_mb=${peak} browser_after_check_mb=${settled}`);
} finally {
  stop();
}
