// MapMaker's two reported times on a big map (MapMaker phase 0, docs/MAPMAKER_PARTS.md; phase 1 turns them into CI
// gates: 100 ms an edit, Test in 5 s): (a) one edit, from the command to the map drawn again (EditorApp.refresh, of
// which EditorView.setMap), and (b) Test start, from pressing Test to the match ready and to the loading screen gone.
// Also the navigation check's time and the browser's memory around it (the 2026-11-29 out-of-memory bug).
//
//   node tools/perf/mapmaker-times.mjs [map name as the Open dialog lists it]      (after `pnpm build`; default St. Jasper's)
//   TIMES_ROUNDS=<n>     edits measured per kind (default 3; the median is reported)
//   TIMES_JSON=<file>    the numbers as JSON
//   TIMES_QUERY=<query>  more of the page's query (`&perfoff=navend`: the check's worker kept, as before phase 0)
//   TIMES_PORT / TIMES_URL / CHROMIUM   as tools/perf/editor-edit.mjs
//   TIMES_MAX_EDIT_MS / TIMES_MAX_TEST_MS  the CI gates (`pnpm perf:mapmaker`): fail when the Build tool edit's refresh
//                        (median) or Test's match ready takes longer. The budgets are the reference machine's: on a
//                        slower one (CI's 4-core runners, ~2.5x) they grow by how much slower it does a fixed piece of
//                        work (`benchmark`); never shrink. TIMES_SCALE=0: as given.
//
// The last line is `MAPMAKER_TIMES map=… edit_ms=… edit_setmap_ms=… move_ms=… build_room_ms=… build_edit_ms=… build_edit_refresh_ms=… test_ready_ms=… test_loading_gone_ms=…
// nav_check_ms=… browser_peak_mb=… browser_after_check_mb=…`. Software rendering here: the times are this machine's, compare runs on one machine.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.TIMES_PORT ?? '4291';
const CLIENT = process.env.TIMES_URL ?? `http://127.0.0.1:${PORT}`;
const MAP = process.argv[2] ?? "St. Jasper's Military Academy";
const ROUNDS = Number(process.env.TIMES_ROUNDS ?? 3);
const QUERY = process.env.TIMES_QUERY ?? '';
// The reference machine's time for `benchmark` (the box the budgets were set on: 100 ms an edit, Test in 5 s), and
// whether the budgets scale by this machine's time for it (TIMES_SCALE=0: the budgets as given).
const REFERENCE_BENCH_MS = 90;
const SCALE = process.env.TIMES_SCALE !== '0';

/** A fixed piece of work in the page, like the editor's own: boxes made, sorted and clipped against each other. */
function benchmark() {
  const once = () => {
    const t = performance.now();
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const boxes = [];
    for (let i = 0; i < 20000; i++) {
      const x = rnd() * 400, z = rnd() * 400, y = Math.floor(rnd() * 4) * 3;
      boxes.push({ min: [x, y, z], max: [x + 0.2 + rnd() * 6, y + 3, z + 0.2 + rnd() * 6], id: `b${i % 97}` });
    }
    boxes.sort((a, b) => a.min[0] - b.min[0] || a.min[2] - b.min[2]);
    let faces = 0;
    for (let i = 0; i < boxes.length; i++) {
      const a = boxes[i];
      const cut = [];
      for (let j = i + 1; j < boxes.length && boxes[j].min[0] <= a.max[0]; j++) {
        const b = boxes[j];
        if (b.min[2] > a.max[2] || b.max[2] < a.min[2] || b.min[1] > a.max[1] || b.max[1] < a.min[1]) continue;
        cut.push([Math.max(a.min[0], b.min[0]), Math.max(a.min[2], b.min[2]), Math.min(a.max[0], b.max[0]), Math.min(a.max[2], b.max[2])]);
      }
      faces += 6 - Math.min(cut.length, 5) + new Set(cut.map((c) => c.map((v) => v.toFixed(2)).join())).size;
    }
    return [performance.now() - t, faces];
  };
  const times = [];
  for (let k = 0; k < 7; k++) times.push(once()[0]);
  times.sort((a, b) => a - b);
  return times[3];
}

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
  const own = () => (treeMB(process.pid) ?? 0) - (process.env.TIMES_URL ? 0 : treeMB(server.pid) ?? 0) - Math.round(process.memoryUsage().rss / 1048576);
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?mode=editor&test=1&memory=1${QUERY}`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
  await page.evaluate(() => window.__editor.setOwner?.(true));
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
  // This machine against the reference one (the gates' budgets are its times): a fixed piece of work like the editor's
  // own (boxes made, sorted and clipped), on the page with MapMaker open, the median of 7.
  const speed = await page.evaluate(benchmark);
  const factor = SCALE ? Math.max(1, speed / REFERENCE_BENCH_MS) : 1;
  console.log(`  this machine: the reference work in ${speed.toFixed(1)} ms (${REFERENCE_BENCH_MS} on the reference machine): budgets ×${factor.toFixed(2)}`);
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
  await browser.close();

  const out = { map: MAP, openMs, navCheckMs: navMs, navBuild: build, browserPeakMB: peak, browserAfterCheckMB: settled, heapMB: { afterCheck: heapAfterCheck, beforeEdits: heapBeforeEdits, afterEdits: heapAfterEdits }, wallEdit, moveEdit, roomEdit, openingEdit, testStart: start };
  if (process.env.TIMES_JSON) writeFileSync(process.env.TIMES_JSON, JSON.stringify(out, null, 1));
  // The CI gates (MapMaker phase 1, `pnpm perf:mapmaker`): a Build tool edit on the map (an opening on a building: the
  // one building derived again and the editor's refresh after it, the median of the rounds) and Test's match ready.
  const fails = [];
  const maxEdit = Math.round(Number(process.env.TIMES_MAX_EDIT_MS ?? 0) * factor);
  if (maxEdit && !(openingEdit && openingEdit.refreshMs <= maxEdit)) fails.push(`a Build tool edit took ${openingEdit?.refreshMs ?? '(not measured)'} ms (at most ${maxEdit})`);
  const maxTest = Math.round(Number(process.env.TIMES_MAX_TEST_MS ?? 0) * factor);
  if (maxTest && !(start.readyMs <= maxTest)) fails.push(`Test was ready in ${start.readyMs} ms (at most ${maxTest})`);
  if (fails.length) {
    console.log(`MAPMAKER_TIMES_FAILED ${fails.join('; ')}`);
    process.exitCode = 1;
  } else if (maxEdit || maxTest) console.log(`MAPMAKER_TIMES_OK edit within ${maxEdit || '-'} ms, Test within ${maxTest || '-'} ms`);
  console.log(`MAPMAKER_TIMES map=${JSON.stringify(MAP)} edit_ms=${wallEdit.refreshMs} edit_setmap_ms=${wallEdit.setMapMs} move_ms=${moveEdit.refreshMs} build_room_ms=${roomEdit?.wallMs ?? 'na'} build_edit_ms=${openingEdit?.wallMs ?? 'na'} build_edit_refresh_ms=${openingEdit?.refreshMs ?? 'na'} test_ready_ms=${start.readyMs} speed_factor=${factor.toFixed(2)} test_loading_gone_ms=${start.loadingGoneMs} nav_check_ms=${navMs} browser_peak_mb=${peak} browser_after_check_mb=${settled}`);
} finally {
  stop();
}
