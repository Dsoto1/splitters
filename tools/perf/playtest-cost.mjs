// MapMaker's Test against the same map played from the menu (QUEUE Bugs "MapMaker playtest runs at 30 fps", owner's
// recordings 2026-12-05): what the page carries and does while a Test runs that a match from the menu doesn't.
//
//   node tools/perf/playtest-cost.mjs [map file id] [Open-dialog name]      (after `pnpm build`; default backwoods)
//   COST_BOTS=16 (bots besides you)   COST_MODE=core.tdm   COST_WARM=20 (s before measuring)   COST_SECONDS=15
//   COST_PATHS=menu,mapmaker   COST_QUERY=perfoff=... (more URL parameters)   COST_JSON=<file>
//   COST_PORT / COST_URL / CHROMIUM / COST_SIZE=480x270
//
// For each path, after the warm-up: the game's own frame split (window.__perf, as match-profile.mjs), the page's DOM
// nodes (all, and those inside MapMaker's #editor), Babylon's scenes, their render targets and textures, what the
// page's other scenes still have going (render-loop observers, timers), a CPU profile's top functions while playing,
// and the pointer-lock change handlers' time (a 'pointerlockchange' sent to the document, timed, three times).
// Software rendering here: frame times are this machine's; compare the two paths with each other.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const MAP = process.argv[2] ?? 'backwoods';
const MAP_NAME = process.argv[3] ?? 'Backwoods Lodge';
const PORT = process.env.COST_PORT ?? '4993';
const CLIENT = process.env.COST_URL ?? `http://localhost:${PORT}`;
const BOTS = Number(process.env.COST_BOTS ?? 16);
const MODE = process.env.COST_MODE ?? 'core.tdm';
const WARM = Number(process.env.COST_WARM ?? 20);
const SECONDS = Number(process.env.COST_SECONDS ?? 15);
const PATHS = (process.env.COST_PATHS ?? 'menu,mapmaker').split(',');
const QUERY = process.env.COST_QUERY ? `&${process.env.COST_QUERY}` : '';
const [VW, VH] = (process.env.COST_SIZE ?? '480x270').split('x').map(Number);

const server = process.env.COST_URL ? { pid: 0 } : spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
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

/** What the page holds and runs now. */
const census = (page) =>
  page.evaluate(() => {
    const engine = window.__cs?.view?.scene?.getEngine();
    const scenes = engine?.scenes ?? [];
    const game = window.__cs?.view?.scene;
    const ed = document.getElementById('editor');
    return {
      dom: document.getElementsByTagName('*').length,
      editorDom: ed ? ed.getElementsByTagName('*').length : 0,
      editorAttached: !!ed && ed.childElementCount > 0,
      scenes: scenes.length,
      otherScenes: scenes
        .filter((s) => s !== game)
        .map((s) => ({
          meshes: s.meshes.length,
          textures: s.textures.length,
          renderTargets: s.customRenderTargets.length + (s.activeCamera?.customRenderTargets?.length ?? 0),
          beforeRender: s.onBeforeRenderObservable.observers.length,
        })),
      engineTextures: engine?.getLoadedTexturesCache?.().length ?? null,
      gameMeshes: game?.meshes.length ?? null,
      gameRenderTargets: game ? game.customRenderTargets.length : null,
      engineBeginFrame: engine?.onBeginFrameObservable.observers.length ?? null,
      engineEndFrame: engine?.onEndFrameObservable.observers.length ?? null,
    };
  });

async function split(page, seconds) {
  return page.evaluate(async (s) => {
    const p = window.__perf;
    p.keep = 0;
    p.use('profile', true);
    p.reset();
    const gaps = [];
    let last = performance.now();
    let on = true;
    const tick = (now) => {
      gaps.push(now - last);
      last = now;
      if (on) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    await new Promise((r) => setTimeout(r, s * 1000));
    on = false;
    const f = p.frames.slice();
    p.use('profile', false);
    const avg = (get) => f.reduce((a, x) => a + get(x), 0) / Math.max(1, f.length);
    const sys = ['avatars', 'anim', 'skin', 'fx', 'ragdoll', 'flames', 'hud', 'shadow', 'post', 'cull'];
    const sorted = gaps.slice(1).sort((a, b) => a - b);
    return {
      frames: f.length,
      frameMs: avg((x) => x.dt),
      rafMedian: sorted[Math.floor(sorted.length / 2)] ?? 0,
      js: avg((x) => x.js),
      render: avg((x) => x.render),
      msg: avg((x) => x.msg),
      sim: avg((x) => x.sim),
      sys: Object.fromEntries(sys.map((k, i) => [k, avg((x) => x.sys[i])])),
    };
  }, seconds);
}

async function cpu(cdp, seconds) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
  await sleep(seconds * 1000);
  const { profile } = await cdp.send('Profiler.stop');
  const dt = new Map();
  for (let i = 0; i < profile.samples.length; i++) dt.set(profile.samples[i], (dt.get(profile.samples[i]) ?? 0) + (profile.timeDeltas[i] ?? 0));
  const self = new Map();
  let total = 0;
  for (const n of profile.nodes) {
    const t = (dt.get(n.id) ?? 0) / 1000;
    total += t;
    const k = `${n.callFrame.functionName || '(anonymous)'} ${(n.callFrame.url || '').split('/').pop()}:${n.callFrame.lineNumber + 1}`;
    self.set(k, (self.get(k) ?? 0) + t);
  }
  const perS = (t) => Math.round((t / (total / 1000)) * 100) / 100;
  return {
    idleMsPerS: perS([...self].filter(([k]) => k.startsWith('(idle)')).reduce((a, [, t]) => a + t, 0)),
    top: [...self].filter(([k]) => !k.startsWith('(idle)')).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, t]) => [k, perS(t)]),
  };
}

/** The pointer-lock change handlers, timed (a forced style and layout included: the handlers' own reads ask for it). */
const lockHandlers = (page) =>
  page.evaluate(() => {
    const out = [];
    for (let i = 0; i < 3; i++) {
      const t = performance.now();
      document.dispatchEvent(new Event('pointerlockchange'));
      void document.body.offsetHeight;
      out.push(Math.round((performance.now() - t) * 100) / 100);
    }
    return out;
  });

async function run(browser, path) {
  const context = await browser.newContext({ viewport: { width: VW, height: VH } });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tiletrigger.graphics', 'high');
      localStorage.setItem('cs.mapVote', '0');
      localStorage.setItem('tiletrigger.frameCap', '0');
    } catch {}
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  const cdp = await context.newCDPSession(page);
  if (path === 'menu') {
    await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=${MODE}&bots=${BOTS + 1}${QUERY}`);
  } else {
    await page.goto(`${CLIENT}/?mode=editor${QUERY}`);
    await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
    await page.evaluate(() => window.__editor.setOwner?.(true));
    await page.click('#ed-open');
    const rowSel = `#ed-library li:has-text(${JSON.stringify(MAP_NAME)})`;
    await page.waitForSelector(rowSel, { timeout: 60000 });
    const before = await page.evaluate(() => window.__editor.doc.metadata.id);
    await page.locator(rowSel).first().locator('button').first().click();
    await page.waitForFunction((b) => window.__editor.doc.metadata.id !== b, before, { timeout: 180000 });
    // As the owner works: the map open a while (its checks, thumbnails and panels done) before Test.
    await sleep(15000);
    await page.evaluate((bots) => {
      const sel = document.getElementById('ed-bots');
      if (sel && [...sel.options].some((o) => o.value === String(bots))) sel.value = String(bots);
      window.__editor.test();
    }, BOTS);
  }
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 600000, polling: 1000 });
  await page.evaluate(() => {
    const me = window.__match?.slots?.[window.__cs.slot];
    if (me) setInterval(() => (me.health = 100), 50);
    const t0 = performance.now();
    setInterval(() => {
      if (window.__cs.local?.state) window.__cs.input.yaw = ((performance.now() - t0) / 1000) * (Math.PI / 2);
    }, 16);
  });
  await sleep(WARM * 1000);
  const out = { path, players: await page.evaluate(() => window.__match?.combatants?.().length ?? null) };
  out.census = await census(page);
  out.split = await split(page, SECONDS);
  out.cpu = await cpu(cdp, SECONDS);
  out.lock = await lockHandlers(page);
  await context.close();
  return out;
}

await (process.env.COST_URL ? Promise.resolve() : waitForHttp(CLIENT));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const rows = [];
try {
  for (const p of PATHS) {
    const row = await run(browser, p);
    rows.push(row);
    console.log(JSON.stringify(row, null, 1));
  }
} finally {
  await browser.close();
  stop();
}
if (process.env.COST_JSON) writeFileSync(process.env.COST_JSON, JSON.stringify(rows, null, 1));
