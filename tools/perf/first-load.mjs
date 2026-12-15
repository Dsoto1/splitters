// First visit: how long a fresh browser takes to show the main menu, what it downloads on the way, and how long
// Play then takes to put you in a match, on a throttled network. The build is served the way the hub serves it
// (packages/server/src/site.ts: gzip, hashed assets cached). docs/LOADING.md has the numbers.
// Usage: pnpm build && node tools/perf/first-load.mjs [dist dir ...]
//   LOAD_MBPS=10 (download and upload, Mbit/s), LOAD_RTT=40 (ms added to every request), LOAD_RUNS=3,
//   LOAD_IDLE=3 (seconds on the menu before Play: the idle prefetch's chance), LOAD_PORT=4296,
//   LOAD_GPU=1 (the machine's GPU instead of SwiftShader).
// Several dist dirs (e.g. a build of main and one of a branch) are measured in turn, alternating runs.
//
// GPT audit L01 (docs/audits/gpt/ARCH-LOADING.md): `?test=1` releases the start-up screen at once, so the menu probe
// alone said nothing about when a visitor can click. Each run now measures two pages (LOAD_PAGES=test,ordinary: the
// old control and an ordinary visit) and two routes (LOAD_ROUTES=custom,quick: Custom match → Start, and Play's quick
// match), each timed separately: the menu probe, the start-up screen letting go of input (`#boot.done`, or capped:
// at its 12 s limit), the first accepted click (the route's button pressed and its screen open) and Play → a
// controllable match. LOAD_HOLD_PORTRAIT=<ms> holds one shipped portrait that long (off screen: the overlay must wait
// for it or its limit; GPT's isolated control). Failures are kept in the run's line, not dropped.
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { siteHandler } from '../../packages/server/src/site.ts';

const dists = (process.argv.slice(2).length ? process.argv.slice(2) : ['packages/client/dist']).map((d) => resolve(d));
const MBPS = Number(process.env.LOAD_MBPS ?? 10);
const RTT = Number(process.env.LOAD_RTT ?? 40);
const RUNS = Number(process.env.LOAD_RUNS ?? 3);
const IDLE = Number(process.env.LOAD_IDLE ?? 3);
const PORT = Number(process.env.LOAD_PORT ?? 4296);
const PAGES = (process.env.LOAD_PAGES ?? 'test,ordinary').split(',').filter(Boolean);
const ROUTES = (process.env.LOAD_ROUTES ?? 'custom,quick').split(',').filter(Boolean);
const HOLD = Number(process.env.LOAD_HOLD_PORTRAIT ?? 0);
/** The start-up screen's own limit (packages/client/src/boot.ts BOOT_MAX_MS): letting go then means it was capped. */
const BOOT_MAX_MS = 12_000;

const servers = await Promise.all(
  dists.map(
    (dir, i) =>
      new Promise((ok) => {
        const handle = siteHandler(dir);
        const s = createServer((req, res) => void handle(req, res, () => ((res.statusCode = 404), res.end())));
        s.listen(PORT + i, () => ok(s));
      }),
  ),
);

const args = process.env.LOAD_GPU ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
// CHROMIUM (or PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH): the browser binary to launch instead of Playwright's own (as client-perf.mjs).
const exe = process.env.CHROMIUM || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser = await chromium.launch(exe ? { args, executablePath: exe } : { args });

/** The menu is up: the same test as the visual check's (e2e/run.mjs), fonts in, pictures in, the 3D view faded in. */
const menuShown = () =>
  new Promise((done) => {
    const check = () => {
      const ok = window.__front && document.fonts.status === 'loaded' && [...document.images].every((i) => i.complete) && !document.getElementById('menu').hidden && !document.getElementById('view').classList.contains('veiled');
      if (ok) done(performance.now());
      else requestAnimationFrame(check);
    };
    check();
  });

/** When the start-up screen let go of input (`#boot.done`, or gone), on the page's clock. */
const overlayReleased = () =>
  new Promise((done) => {
    const check = () => {
      const b = document.getElementById('boot');
      if (!b || b.classList.contains('done')) done(performance.now());
      else requestAnimationFrame(check);
    };
    check();
  });

async function run(dir, port, kind, route) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  // One shipped portrait held back (an off-screen one: not drawn on the menu), as GPT's control held one.
  if (HOLD > 0) {
    let held = false;
    await page.route(/\/portraits\/.*\.webp/, async (r) => {
      if (held) return r.continue();
      held = true;
      await new Promise((ok) => setTimeout(ok, HOLD));
      return r.continue().catch(() => {});
    });
  }
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: RTT, downloadThroughput: (MBPS * 1e6) / 8, uploadThroughput: (MBPS * 1e6) / 8 });
  const types = new Map();
  const loaded = [];
  let navAt = null;
  const sent = new Map();
  cdp.on('Network.requestWillBeSent', (e) => ((navAt ??= e.timestamp), sent.set(e.requestId, e.timestamp)));
  cdp.on('Network.responseReceived', (e) => types.set(e.requestId, { type: e.type, url: e.response.url }));
  cdp.on('Network.loadingFinished', (e) => loaded.push({ ...types.get(e.requestId), id: e.requestId, bytes: e.encodedDataLength, at: e.timestamp, from: sent.get(e.requestId) }));
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const start = Date.now();
  await page.goto(`http://localhost:${port}/?${kind === 'test' ? 'test=1&' : ''}name=Tester`, { waitUntil: 'commit' });
  const [menuMs, overlayMs] = await Promise.all([page.evaluate(menuShown), page.evaluate(overlayReleased)]);
  // Everything that finished loading by the time the menu was up (CDP timestamps: seconds, from the page's first request).
  const before = loaded.filter((l) => l.at - navAt <= menuMs / 1000 + 0.05);
  const js = before.filter((l) => l.type === 'Script');
  const sum = (xs) => xs.reduce((a, l) => a + (l.bytes ?? 0), 0);
  // Play: a few seconds on the menu (the idle prefetch's chance), then Play → Start, until the match is on screen.
  // The first accepted click, straight after the menu probe: Playwright presses the button once nothing covers it (the
  // start-up screen takes clicks until it lets go), and it counts once the route's own screen is open.
  let acceptMs = null;
  const failures = [];
  try {
    await page.click(route === 'quick' ? '#nav-go' : '#nav-play', { timeout: 30000 });
    await page.waitForSelector(route === 'quick' ? '#quick-play' : '#arcade-start', { timeout: 30000 });
    acceptMs = await page.evaluate(() => performance.now());
  } catch (e) {
    failures.push(`first click: ${e.message.split('\n')[0]}`);
  }
  // (Back to the menu for the old sequence's idle time; the prefetch's chance.)
  if (route === 'custom') await page.goBack().catch(() => {});
  await page.waitForTimeout(IDLE * 1000); // wait-ok: the player reading the menu, what the prefetch is for
  const jsAtPlay = sum(loaded.filter((l) => l.type === 'Script'));
  let t0 = null;
  try {
    if (route === 'quick') {
      if (!(await page.$('#quick-play'))) await page.click('#nav-go', { timeout: 180000 });
      const go = await page.waitForSelector('#qp-again, #quick-play .qp-mode:not(:disabled)', { timeout: 180000 });
      t0 = await page.evaluate(() => performance.now());
      await go.click({ timeout: 180000 });
    } else {
      if (!(await page.$('#arcade-start'))) await page.click('#nav-play', { timeout: 180000 });
      await page.waitForSelector('#arcade-start', { timeout: 180000 });
      t0 = await page.evaluate(() => performance.now());
      await page.click('#arcade-start', { timeout: 180000 });
    }
  } catch (e) {
    failures.push(`play: ${e.message.split('\n')[0]}`);
  }
  // A controllable match: the session up, its loading screen gone, the HUD shown, and a frame drawn after that.
  const t1 =
    t0 === null
      ? null
      : await page
          .evaluate(
            () =>
              new Promise((done) => {
                const check = () => (window.__cs && document.getElementById('loading-screen').hidden && !document.getElementById('hud').hidden ? requestAnimationFrame(() => done(performance.now())) : requestAnimationFrame(check));
                check();
              }),
          )
          .catch((e) => (failures.push(`match: ${e.message.split('\n')[0]}`), null));
  // Requests still running when the menu probe passed (what an early click competes with).
  const outstanding = [...sent.keys()].filter((id) => !loaded.some((l) => l.id === id)).length;
  const total = sum(loaded);
  // LOAD_TRACE: every request after the menu, seconds from navigation (start → end), and when Start was pressed and the match showed.
  if (process.env.LOAD_TRACE && t0 !== null && t1 !== null) {
    console.log(`  Start pressed at ${(t0 / 1000).toFixed(2)} s, in match at ${(t1 / 1000).toFixed(2)} s`);
    for (const l of loaded.filter((x) => x.at - navAt > menuMs / 1000).sort((a, b) => a.from - b.from)) console.log(`  ${(l.from - navAt).toFixed(2).padStart(6)} → ${(l.at - navAt).toFixed(2).padStart(6)} s ${(l.bytes / 1e3).toFixed(1).padStart(8)} kB  ${l.type} ${l.url?.replace(/^.*\//, '')}`);
  }
  if (process.env.LOAD_LIST) for (const l of before.filter((x) => x.type === 'Script')) console.log(`  ${(l.bytes / 1e3).toFixed(1).padStart(8)} kB  ${l.url.replace(/^.*\//, '')}`);
  await ctx.close();
  return { dir, kind, route, menuMs, overlayMs, capped: overlayMs >= BOOT_MAX_MS - 50, acceptMs, jsBytes: sum(js), jsFiles: js.length, allBytes: sum(before), jsAtPlay, playMs: t0 !== null && t1 !== null ? t1 - t0 : null, outstanding, totalBytes: total, wallMs: Date.now() - start, errors, failures };
}

const s = (ms) => (ms === null || ms === undefined ? 'n/a' : `${(ms / 1000).toFixed(2)} s`);
const results = new Map();
for (let i = 0; i < RUNS; i++) {
  for (const kind of PAGES) {
    for (const route of ROUTES) {
      for (const [j, dir] of dists.entries()) {
        const r = await run(dir, PORT + j, kind, route);
        const key = `${dir} · ${kind} · ${route}`;
        if (!results.has(key)) results.set(key, []);
        results.get(key).push(r);
        console.log(`${key}: menu probe ${s(r.menuMs)}, input released ${s(r.overlayMs)}${r.capped ? ' (capped at the limit)' : ''}, first click accepted ${s(r.acceptMs)}, Play → controllable ${s(r.playMs)}; JS before menu ${(r.jsBytes / 1e6).toFixed(2)} MB in ${r.jsFiles} files, ${r.outstanding} requests outstanding${r.failures.length ? `; FAILED: ${r.failures.join('; ')}` : ''}${r.errors.length ? `; page errors: ${r.errors.join('; ')}` : ''}`);
      }
    }
  }
}
const median = (xs) => {
  const v = xs.filter((x) => x !== null && x !== undefined).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
};
console.log(`\nMedians (${RUNS} runs, ${MBPS} Mbit/s, ${RTT} ms RTT, ${IDLE} s on the menu before Play${HOLD ? `, one portrait held ${HOLD} ms` : ''}):`);
for (const [key, rs] of results) {
  console.log(`${key}\n  menu probe ${s(median(rs.map((r) => r.menuMs)))} · input released ${s(median(rs.map((r) => r.overlayMs)))} (capped ${rs.filter((r) => r.capped).length} of ${rs.length}) · first click ${s(median(rs.map((r) => r.acceptMs)))} · Play → controllable ${s(median(rs.map((r) => r.playMs)))} · JS before menu ${(median(rs.map((r) => r.jsBytes)) / 1e6).toFixed(2)} MB · failed ${rs.filter((r) => r.failures.length).length}`);
}
await browser.close();
for (const s of servers) s.close();
