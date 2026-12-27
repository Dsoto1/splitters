// The repeat probe for the worn-down tab (docs/PERF_MAPMAKER_TRACE_2026-11-15.md, fix 3b): what a long session leaves
// behind. In one page: MapMaker on a big map, then rounds of a small edit → Test with bots for a while → Back to
// MapMaker; then plain matches back to back from the menu. After each round it collects garbage and reads the page's
// numbers (the memory readout, `window.__memory`, and Chrome's own counts: script heap, DOM nodes, event listeners,
// documents), so what grows round on round shows.
//
//   node tools/perf/memory-probe.mjs                      (after `pnpm build`; serves the build on PROBE_PORT)
//   PROBE_MAP="Iron Maw"      the map as the Open dialog lists it (its remix is opened)
//   PROBE_ROUNDS=10           Test rounds;  PROBE_MATCHES=10  plain matches (0: none)
//   PROBE_EDIT=prop           each round's edit: `prop` (a prop moved 1 m and back), `piece` (a set piece moved a cell and back:
//                             the map's last one with room beside it) or `walls` (breakable walls on its first set piece, on and off)
//   PROBE_PIECE=<id>          the set piece `piece` moves
//   PROBE_SCENES=1            also what each of the engine's scenes holds (MapMaker's, the match's, the rest)
//   PROBE_TEST_S=20           seconds in each Test or match;  PROBE_BOTS=15 (in the plain matches: two teams of you and them)
//   PROBE_ARCADE_MAP=iron_maw the plain matches' map, by its key
//   PROBE_JSON=<file>         every reading as JSON
//   PROBE_HEAP=<dir>          a heap snapshot after the first and the last round (open in DevTools → Memory). On a map as big as
//                             St. Jasper's the page needs 12 GB to write one, and this container ends it: PROBE_KEPT there
//   PROBE_KEPT=1              what the rounds leave, by who made it: from the first return on the browser notes about one in every
//                             16 KB a function allocates; after the last return, garbage collected, what is still there of it
//                             (the browser's sampling heap profiler: next to no memory of its own)
//   PROBE_URL=<url>           a client already being served;  CHROMIUM=<path>  another Chromium
//   PROBE_SAMPLE_S=0          also read every this many seconds while a Test plays (collected first): what a Test
//                             itself leaves (the owner's trace of 2026-11-24 rose in a Test; docs/PERF_EDITOR_IDLE_2026-11-24.md)
//   PROBE_LATER_S=0           also read this many seconds after each Back (what a Test's loading waits still hold)
//   PROBE_QUERY=<query>       more of the page's query (`&perfoff=…`)
//   PROBE_PLAYER=1            the page as a player has it: no test mode, and a browser that doesn't say a script drives it.
//                             On a page a script drives the game leaves out "Leave this game?", the tips, the key card,
//                             the music, the career, the day's passing and the frame governor: what one of those holds
//                             shows in no other reading ("Leave this game?" kept every match from the menu, for a month)
//   PROBE_GRAPHICS=medium     the graphics level: low, medium or high (medium is what every page here has; without it a
//                             PROBE_PLAYER page's first launch would pick Low for this renderer)
//   PROBE_COLD=1              don't wait for a match's shader warm-up (minutes here) before its PROBE_TEST_S begin: every
//                             reading after a match left before its warm-up ended says "(cold)", a different series
//   PROBE_GLASS=1             break every other pane of the map a second into each Test and the rest halfway (shards and their
//                             sounds are made then; it says how many broke)
//   PROBE_CHECK=<MB>,<nodes>,<listeners>   fail (exit 1) if, from the second round back in MapMaker to the last, the
//                             script heap grew more than <MB>, or DOM nodes or listeners more than those counts
//
// Software rendering here: frame rate says nothing, memory does.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, createWriteStream } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { mapErrors, matchAsAsked, openInMapMaker, startTest, testWithBots } from './openMap.mjs';

const PORT = process.env.PROBE_PORT ?? '5003';
const CLIENT = process.env.PROBE_URL ?? `http://localhost:${PORT}`;
const MAP = process.env.PROBE_MAP ?? 'Iron Maw';
const ARCADE_MAP = process.env.PROBE_ARCADE_MAP ?? 'iron_maw';
const ROUNDS = Number(process.env.PROBE_ROUNDS ?? 10);
const MATCHES = Number(process.env.PROBE_MATCHES ?? 10);
const PLAY_S = Number(process.env.PROBE_TEST_S ?? 20);
const BOTS = Number(process.env.PROBE_BOTS ?? 15);
const HEAP = process.env.PROBE_HEAP;
const KEPT = process.env.PROBE_KEPT === '1';
const SAMPLE_S = Number(process.env.PROBE_SAMPLE_S ?? 0);
const LATER_S = Number(process.env.PROBE_LATER_S ?? 0);
const QUERY = process.env.PROBE_QUERY ?? '';
const EDIT = process.env.PROBE_EDIT ?? 'prop';
const PIECE = process.env.PROBE_PIECE;
const COLD = process.env.PROBE_COLD === '1';
const PLAYER = process.env.PROBE_PLAYER === '1';
const GLASS = process.env.PROBE_GLASS === '1';
const GRAPHICS = process.env.PROBE_GRAPHICS ?? 'medium';
/** The plain matches' setup, whole: without `teams` a match takes the map's own team sizes, whatever the bots. */
const ARCADE = { map: ARCADE_MAP, mode: 'core.tdm', bots: BOTS, teams: [Math.ceil((BOTS + 1) / 2), Math.floor((BOTS + 1) / 2)], skill: 'normal', scoreLimit: 999, minutes: 20 };
const CHECK = process.env.PROBE_CHECK ? process.env.PROBE_CHECK.split(',').map(Number) : null;
if (HEAP) mkdirSync(HEAP, { recursive: true });

const server = process.env.PROBE_URL ? { pid: 0 } : spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    if (server.pid) process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));

async function waitForHttp(url) {
  for (let i = 0; i < 120; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await sleep(250);
  }
  throw new Error(`${url} did not come up`);
}

/**
 * Every object of a kind still in the heap after collection, the disposed ones counted apart: a disposed scene, node or
 * geometry that is still reachable is a leak (something holds it), whatever the scenes' own lists say.
 */
async function heapObjects(cdp) {
  const proto = async (expr) => (await cdp.send('Runtime.evaluate', { expression: expr })).result.objectId;
  const kinds = {
    scenes: [`Object.getPrototypeOf(window.__editor.view.scene)`, `function () { return [this.length, this.filter((s) => s.isDisposed).length]; }`],
    nodes: [`(() => { let p = Object.getPrototypeOf(window.__editor.view.scene.meshes[0]); while (Object.getPrototypeOf(p) !== Object.prototype) p = Object.getPrototypeOf(p); return p; })()`, `function () { let d = 0; for (const n of this) { try { if (n.isDisposed()) d++; } catch {} } return [this.length, d]; }`],
    geometries: [`Object.getPrototypeOf(window.__editor.view.scene.geometries[0])`, `function () { return [this.length, this.filter((g) => !g.getScene || !g.getScene() || g.getScene().isDisposed).length]; }`],
    gpuTextures: [`Object.getPrototypeOf(window.__editor.view.scene.getEngine().getLoadedTexturesCache()[0])`, `function () { const live = new Set(window.__editor.view.scene.getEngine().getLoadedTexturesCache()); return [this.length, this.filter((t) => !live.has(t)).length]; }`],
    materials: [`(() => { let p = Object.getPrototypeOf(window.__editor.view.scene.materials[0]); while (Object.getPrototypeOf(p) !== Object.prototype) p = Object.getPrototypeOf(p); return p; })()`, `function () { return [this.length, this.filter((m) => !m.getScene() || m.getScene().isDisposed).length]; }`],
    // Every element in the heap, and those not in the page (detached: held by something, or garbage the collection missed).
    // (The query also returns the browser's own prototypes, HTMLElement.prototype and the rest: asking one of those throws,
    // and it isn't counted.)
    elements: ['Element.prototype', `function () { let n = 0, off = 0; for (const e of this) { try { if (!e.isConnected) off++; n++; } catch {} } return [n, off]; }`],
    // Web Audio nodes: all, and those of a closed context.
    audioNodes: ['AudioNode.prototype', `function () { let n = 0, closed = 0; for (const a of this) { try { if (a.context.state === 'closed') closed++; n++; } catch {} } return [n, closed]; }`],
    // Babylon's observers: all, and those whose observable's owner is gone (an observer left on a disposed thing is a leak).
    observers: [`Object.getPrototypeOf(window.__editor.view.scene.onBeforeRenderObservable.observers[0] ?? window.__editor.view.scene.onDisposeObservable.add(() => {}))`, `function () { return [this.length, this.filter((o) => o._willBeUnregistered).length]; }`],
  };
  const out = {};
  for (const [k, [expr, count]] of Object.entries(kinds)) {
    try {
      const id = await proto(expr);
      const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: id });
      const r = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, functionDeclaration: count, returnByValue: true });
      out[k] = r.result.value;
      await cdp.send('Runtime.releaseObject', { objectId: objects.objectId });
    } catch (e) {
      out[k] = String(e.message ?? e).slice(0, 60);
    }
  }
  return out;
}

const readings = [];
let base = null;

/** Collect garbage (twice: what a first collection frees can free more), then read everything. */
async function read(page, cdp, label) {
  await sleep(1500);
  for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
  const metrics = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const m = await page.evaluate(() => window.__memory.sample());
  const dom = await cdp.send('Memory.getDOMCounters').catch(() => null);
  // Observers on the scenes' own observables (onBeforeRender and the rest), all scenes.
  const sceneObservers = await page.evaluate(() => {
    let n = 0;
    for (const sc of window.__editor.view.scene.getEngine().scenes) for (const v of Object.values(sc)) if (v && typeof v === 'object' && Array.isArray(v._observers)) n += v._observers.length;
    return n;
  });
  const r = {
    label,
    heapMB: Math.round((metrics.JSHeapUsedSize / 1048576) * 10) / 10,
    listeners: metrics.JSEventListeners,
    nodes: metrics.Nodes,
    documents: metrics.Documents,
    domCounterNodes: dom?.nodes,
    sceneObservers,
    frames: metrics.Frames,
    ...Object.fromEntries(['scenes', 'meshes', 'materials', 'geometries', 'textures', 'gpuTextures', 'gpuTextureMB', 'renderTargets', 'skeletons', 'animationGroups', 'transformNodes', 'domNodes', 'workers'].map((k) => [k, m[k]])),
  };
  if (process.env.PROBE_SCENES)
    r.perScene = await page.evaluate(() => {
      const ed = window.__editor.view.scene;
      const match = window.__cs?.view?.scene;
      return ed.getEngine().scenes.map((s, i) => ({ scene: s === ed ? 'MapMaker' : s === match ? 'match' : `scene ${i}`, meshes: s.meshes.length, nodes: s.transformNodes.length, geometries: s.geometries.length, materials: s.materials.length, textures: s.textures.length, lights: s.lights.length, hidden: s.meshes.filter((m) => !m.isEnabled()).length }));
    });
  r.heap = await heapObjects(cdp);
  readings.push(r);
  base ??= r;
  const d = (k) => {
    const x = r[k] - base[k];
    return `${r[k]}${x ? ` (${x > 0 ? '+' : ''}${Math.round(x * 10) / 10})` : ''}`;
  };
  console.log(`${label.padEnd(26)} heap ${d('heapMB')} MB · listeners ${d('listeners')} · DOM ${d('nodes')} · docs ${d('documents')} · scenes ${d('scenes')} · meshes ${d('meshes')} · materials ${d('materials')} · geometries ${d('geometries')} · textures ${d('textures')} · GPU textures ${d('gpuTextures')} (${d('gpuTextureMB')} MB, ${d('renderTargets')} targets) · skeletons ${d('skeletons')} · anim groups ${d('animationGroups')} · nodes ${d('transformNodes')} · scene observers ${d('sceneObservers')} · workers ${d('workers')}\n${''.padEnd(27)}in the heap (all / disposed or off-scene): ${Object.entries(r.heap).map(([k, v]) => `${k} ${Array.isArray(v) ? v.join(' / ') : v}`).join(' · ')}`);
  for (const { scene, ...n } of r.perScene ?? []) console.log(`${''.padEnd(27)}${scene}: ${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  return r;
}

async function heapSnapshot(cdp, name) {
  if (!HEAP) return;
  // Every disposed scene still in the heap carries a `LeakedScene`: tools/perf/heap-retainers.mjs --match=LeakedScene
  // prints what holds it.
  try {
    const proto = (await cdp.send('Runtime.evaluate', { expression: 'Object.getPrototypeOf(window.__editor.view.scene)' })).result.objectId;
    const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto });
    await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, functionDeclaration: 'function () { class LeakedScene {} for (const s of this) if (s.isDisposed) s.__leak = new LeakedScene(); }' });
    await cdp.send('Runtime.releaseObject', { objectId: objects.objectId });
  } catch {}
  const out = createWriteStream(`${HEAP}/${name}.heapsnapshot`);
  const onChunk = (e) => out.write(e.chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', onChunk);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', onChunk);
  await new Promise((r) => out.end(r));
}

/** From here on the browser notes who allocates what (PROBE_KEPT); `kept` says what of it is still there. */
const noteKept = (cdp) => KEPT && cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384 });

/** What was allocated since `noteKept` and is still there (garbage collected first), by function: its place in the build, and who called it. */
async function kept(cdp) {
  if (!KEPT) return;
  for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  const rows = new Map();
  let all = 0;
  const where = ({ functionName, url, lineNumber, columnNumber }) => `${functionName || '(no name)'}${url ? ` ${url.split('/').pop()}:${lineNumber + 1}:${columnNumber + 1}` : ''}`;
  const walk = (node, path) => {
    const at = where(node.callFrame);
    if (node.selfSize) {
      all += node.selfSize;
      const r = rows.get(at) ?? { size: 0, from: new Map() };
      r.size += node.selfSize;
      const by = path.slice(-4).reverse().join(' < ');
      r.from.set(by, (r.from.get(by) ?? 0) + node.selfSize);
      rows.set(at, r);
    }
    for (const c of node.children ?? []) walk(c, [...path, at]);
  };
  walk(profile.head, []);
  const mb = (v) => (v / 1048576).toFixed(2);
  console.log(`made since the first return and still there: ${mb(all)} MB`);
  for (const [at, r] of [...rows].sort((a, b) => b[1].size - a[1].size).slice(0, 40)) {
    const [by, size] = [...r.from].sort((a, b) => b[1] - a[1])[0];
    console.log(`${mb(r.size).padStart(8)} MB  ${at}  (${mb(size)} from ${by || 'the page'})`);
  }
}

/**
 * A match (Test or plain) fit to be read: you have a seat in it, it plays (past the countdown), its shaders are warmed up
 * (PROBE_COLD: not waited for), and it is the one asked for, or the run stops here.
 */
async function inMatch(page, want) {
  await page.waitForFunction(() => !!window.__cs?.local && !document.getElementById('editor')?.offsetParent && window.__cs.phase() === 'playing', null, { timeout: 240000 });
  if (!COLD) await page.waitForFunction(() => !!window.__cs?.view?.prewarmed, null, { timeout: 900000, polling: 1000 });
  await matchAsAsked(page, want);
}

/** Every other breakable pane left on the map shot through from a metre off: how many went (the scenario's own `shootGlass`, as a shot does it). */
const breakWindows = (page, all) =>
  page.evaluate(
    (all) =>
      window.__sim.eval(`(m, me) => {
        let broke = 0;
        [...m.scenario.glass].filter((d) => d.alive && d.b.glass === 'breakable').forEach((d, i) => {
          if (i % 2 && !${all}) return;
          const { center: c } = d.b.box;
          broke += m.scenario.shootGlass({ x: c.x + 0.7, y: c.y, z: c.z + 0.7 }, { x: -Math.SQRT1_2, y: 0, z: -Math.SQRT1_2 }, 2, me.slot);
        });
        return broke;
      }`),
    all,
  );

/** The set piece PROBE_EDIT=piece moves: the one named, else the map's last one that can go a cell over without an error. */
async function pieceWithRoom(page) {
  const ids = PIECE ? [PIECE] : await page.evaluate(() => (window.__editor.doc.setPieces ?? []).map((p) => p.id).reverse());
  let why = 'it has none';
  for (const id of ids) {
    if (!(await movePiece(page, id, 1))) throw new Error(`this map has no set piece ${id}`);
    const errors = await mapErrors(page);
    await page.evaluate(() => window.__editor.undo());
    if (!errors.length) return id;
    why = `${id}: ${errors[0]}`;
  }
  throw new Error(`no set piece of this map can be moved a cell (${why})`);
}

/** Move a set piece `by` cells, as one edit. False when the map has no such piece. */
const movePiece = (page, id, by) =>
  page.evaluate(([id, by]) => {
    const ed = window.__editor;
    const p = (ed.doc.setPieces ?? []).find((x) => x.id === id);
    if (p) ed.run('Move', { kind: 'updateSetPieces', before: [p], after: [{ ...p, x: p.x + by }] });
    return !!p;
  }, [id, by]);

/** Back out of the match. Resolves to ' (cold)' if its warm-up was still going, else '': for the labels of what follows. */
async function leave(page) {
  return page.evaluate(() => {
    const cold = !window.__cs?.view?.prewarmed;
    document.getElementById('exitmatch').click();
    return cold ? ' (cold)' : '';
  });
}

async function main() {
  await waitForHttp(CLIENT);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc', ...(PLAYER ? ['--disable-blink-features=AutomationControlled'] : [])], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // The plain matches' setup, there before the page starts: the menu reads the saved setup once, as it is made.
  await context.addInitScript(([setup, graphics]) => {
    localStorage.setItem('cs.arcade', JSON.stringify(setup));
    localStorage.setItem('tiletrigger.graphics', graphics);
  }, [ARCADE, GRAPHICS]);
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  page.on('crash', () => console.log('  PAGE CRASHED'));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.enable');

  // MapMaker on the map's remix.
  await page.goto(`${CLIENT}/?mode=editor${PLAYER ? '' : '&test=1'}${QUERY}`);
  if (PLAYER && (await page.evaluate(() => navigator.webdriver))) throw new Error('this browser still says a script drives it: not the page a player has');
  await page.waitForFunction(() => !!(window.__editor && window.__memory), null, { timeout: 120000 });
  await read(page, cdp, 'MapMaker, blank');
  await openInMapMaker(page, MAP);
  console.log(`opened ${await page.evaluate(() => `${window.__editor.doc.metadata.name}: ${window.__editor.doc.entities.length} things`)}`);
  const opened = await page.evaluate(() => window.__editor.doc.metadata.id);
  await testWithBots(page, BOTS);
  await sleep(5000);
  await read(page, cdp, 'MapMaker, map open');
  await heapSnapshot(cdp, 'map-open');

  const piece = EDIT === 'piece' && ROUNDS ? await pieceWithRoom(page) : null;
  if (piece) console.log(`each round moves the set piece ${piece} a cell`);

  for (let i = 1; i <= ROUNDS; i++) {
    // An edit, taken back by the next round's (PROBE_EDIT).
    if (piece) await movePiece(page, piece, i % 2 ? 1 : -1);
    else await page.evaluate(([i, kind]) => {
      const ed = window.__editor;
      const pieces = ed.doc.setPieces ?? [];
      if (kind === 'walls' && pieces.length) {
        const { breakWalls, ...rest } = pieces[0];
        ed.run('Breakable walls', { kind: 'updateSetPieces', before: [pieces[0]], after: [breakWalls ? rest : { ...pieces[0], breakWalls: {} }] });
      } else {
        const e = ed.doc.entities.find((x) => x.kind === 'prop');
        if (e) ed.run('Move', { kind: 'updateEntities', before: [e], after: [{ ...e, position: [e.position[0] + (i % 2 ? 1 : -1), e.position[1], e.position[2]] }] });
      }
    }, [i, EDIT]);
    await page.waitForFunction(() => window.__editor.renderedRevision === window.__editor.history.revision, null, { timeout: 60000 }).catch(() => {});
    await sleep(1000);
    await startTest(page);
    await inMatch(page, { map: opened, players: BOTS + 1 });
    if (SAMPLE_S > 0) {
      for (let t = SAMPLE_S; t <= PLAY_S; t += SAMPLE_S) {
        await sleep(SAMPLE_S * 1000);
        await read(page, cdp, `test ${i}, ${t} s in`);
      }
    } else if (GLASS) {
      await sleep(1000);
      const first = await breakWindows(page, false);
      await sleep(PLAY_S * 500);
      console.log(`  test ${i}: ${first} panes broken, then ${await breakWindows(page, true)}`);
      await sleep(PLAY_S * 500);
    } else {
      await sleep(PLAY_S * 1000);
      if (i === 1 || i === ROUNDS) await read(page, cdp, `test ${i}, playing`);
    }
    const cold = await leave(page);
    await page.waitForFunction(() => !document.getElementById('editor').hidden, null, { timeout: 60000 });
    await sleep(3000);
    await read(page, cdp, `round ${i}, back in MapMaker${cold}`);
    if (LATER_S > 0) {
      await sleep(LATER_S * 1000);
      await read(page, cdp, `round ${i}, ${LATER_S} s later${cold}`);
    }
    if (i === 1) await heapSnapshot(cdp, 'after-round-1');
    if (i === 1) await noteKept(cdp);
  }
  if (ROUNDS > 1) await kept(cdp);
  if (ROUNDS) await heapSnapshot(cdp, `after-round-${ROUNDS}`);

  if (MATCHES) {
    // Plain matches: to the menu, then Play → Start, back to back.
    await page.evaluate(() => window.__editor.host.goHome());
    await page.waitForFunction(() => !!window.__front && !document.getElementById('menu').hidden, null, { timeout: 60000 });
    await read(page, cdp, 'menu');
    for (let i = 1; i <= MATCHES; i++) {
      await page.evaluate(() => document.getElementById('nav-play').click());
      // (Every wait returns a boolean: a handle to a page object would keep it, and what it holds, alive.)
      await page.waitForFunction(() => !!document.getElementById('arcade-start'), null, { timeout: 30000 });
      await page.evaluate(() => document.getElementById('arcade-start').click());
      await inMatch(page, { map: ARCADE.map, mode: ARCADE.mode, players: BOTS + 1 });
      await sleep(PLAY_S * 1000);
      const cold = await leave(page);
      await page.waitForFunction(() => !!window.__front && !document.getElementById('menu').hidden, null, { timeout: 60000 });
      await sleep(3000);
      await read(page, cdp, `match ${i}, back at the menu${cold}`);
      if (i === 1) await heapSnapshot(cdp, 'after-match-1');
    }
    await heapSnapshot(cdp, `after-match-${MATCHES}`);
  }
  await browser.close();
  if (process.env.PROBE_JSON) writeFileSync(process.env.PROBE_JSON, JSON.stringify(readings, null, 1));
  // The rounds back in MapMaker, from the second (the first round fills caches) to the last.
  const back = readings.filter((r) => /back in MapMaker/.test(r.label));
  if (back.length >= 3) {
    const [a, b] = [back[1], back[back.length - 1]];
    const grew = { heapMB: Math.round((b.heapMB - a.heapMB) * 10) / 10, nodes: b.nodes - a.nodes, listeners: b.listeners - a.listeners };
    console.log(`round 2 → ${back.length} back in MapMaker: heap ${grew.heapMB >= 0 ? '+' : ''}${grew.heapMB} MB, DOM ${grew.nodes >= 0 ? '+' : ''}${grew.nodes}, listeners ${grew.listeners >= 0 ? '+' : ''}${grew.listeners}`);
    if (CHECK && (grew.heapMB > CHECK[0] || grew.nodes > CHECK[1] || grew.listeners > CHECK[2])) {
      console.log(`FAIL: over the margin (${CHECK.join(', ')})`);
      process.exitCode = 1;
    }
  }
}

try {
  await main();
} finally {
  stop();
}
