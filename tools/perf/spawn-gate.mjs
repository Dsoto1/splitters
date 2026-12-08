// The start gate on a first visit, as an iPad makes it (QUEUE Bugs "St. Jasper's on an iPad: what's left", item 5;
// docs/LOADING.md "The structures in view of the spawn"): a fresh profile (nothing cached), the iPad's Safari (its
// desktop-mode user agent with touch points), a throttled line, an offline match with bots. From the welcome to a few
// seconds into play it reads, once a second, how many of the map's props round the camera (within GATE_RADIUS m: the
// spawn you see at the countdown and at Go) have their model in (a copy in its batch, or a node with meshes), and the
// loading screen's lines; at Go and GATE_AFTER s later it takes a picture.
//
//   node tools/perf/spawn-gate.mjs                (after `pnpm build`; serves the build on a free port)
//   GATE_MAP=st_johns  GATE_BOTS=16  GATE_QUALITY=medium  GATE_MBIT=20 (0: not throttled)  GATE_RTT=40 (ms)
//   GATE_CPU=1 (CDP CPU throttling rate)  GATE_RADIUS=60  GATE_AFTER=10 (s after Go)  GATE_DPR=1
//   GATE_DIST=<dist folder>  GATE_SHOTS=<dir>  GATE_TAG=<name for the pictures>  GATE_JSON=<file>  GATE_QUERY=&…
//   CHROMIUM=<path>
//
// Software rendering here (SwiftShader): times are this machine's, not an iPad's; what is compared is how much of the
// spawn's view is in when play starts, before and after, under the same line.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const env = process.env;
const MAP = env.GATE_MAP ?? 'st_johns';
const BOTS = Number(env.GATE_BOTS ?? 16);
const QUALITY = env.GATE_QUALITY ?? 'medium';
const MBIT = Number(env.GATE_MBIT ?? 20);
const RTT = Number(env.GATE_RTT ?? 40);
const CPU = Number(env.GATE_CPU ?? 1);
const RADIUS = Number(env.GATE_RADIUS ?? 60);
const AFTER = Number(env.GATE_AFTER ?? 10);
const SHOTS = env.GATE_SHOTS;
const TAG = env.GATE_TAG ?? 'gate';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';

const freePort = () =>
  new Promise((res, rej) => {
    const s = createServer();
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });
const PORT = String(await freePort());
const CLIENT = `http://127.0.0.1:${PORT}`;
const dist = env.GATE_DIST ? ['--outDir', resolve(env.GATE_DIST)] : [];
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', ...dist, '--host', '127.0.0.1', '--port', PORT, '--strictPort'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));
for (let i = 0; i < 160 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);

const browser = await chromium.launch({ executablePath: env.CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 905 }, screen: { width: 1366, height: 1024 }, deviceScaleFactor: Number(env.GATE_DPR ?? 1), hasTouch: true, isMobile: false, userAgent: UA });
await ctx.addInitScript((quality) => {
  try {
    localStorage.setItem('tiletrigger.graphics', quality);
    localStorage.setItem('tiletrigger.renderScale', 'auto');
  } catch {}
  Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 });
  performance.setResourceTimingBufferSize?.(20000);
}, QUALITY);
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Network.enable');
if (MBIT > 0) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: RTT, downloadThroughput: (MBIT * 1e6) / 8, uploadThroughput: (MBIT * 1e6) / 8 });
if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });

const t0 = Date.now();
const at = () => Math.round((Date.now() - t0) / 100) / 10;
/** Downloads finished by family (the URL's first folder), and when the last of each came in: the line's order. */
const fam = (url) => {
  const p = new URL(url).pathname;
  if (/\/models\/guns\//.test(p)) return 'guns';
  if (/\/characters\/|\/gear\//.test(p)) return 'characters';
  const m = p.match(/^\/(?:models\/)?([a-z0-9_-]+)\//i);
  return m ? m[1] : 'other';
};
const downloads = {};
page.on('requestfinished', async (r) => {
  const f = fam(r.url());
  const d = (downloads[f] ??= { n: 0, mb: 0, first: at(), last: 0 });
  d.n++;
  d.last = at();
  try {
    const s = await r.sizes();
    d.mb += s.responseBodySize / 1048576;
  } catch {}
});
const dl = () => Object.entries(downloads).sort((a, b) => b[1].mb - a[1].mb).slice(0, 9).map(([k, d]) => `${k} ${d.n}/${Math.round(d.mb)}MB`).join(' ');

/** The props round the camera with their model in, and the loading screen's text. */
const read = (radius) =>
  page.evaluate((r) => {
    const cs = window.__cs;
    const view = cs?.view;
    const cam = view?.scene?.activeCamera;
    if (!view || !cam) return null;
    const c = cam.globalPosition;
    let near = 0;
    let inNear = 0;
    let all = 0;
    let inAll = 0;
    const missing = {};
    for (const root of view.props?.values?.() ?? []) {
      if (root.isDisposed?.()) continue;
      const p = root.getAbsolutePosition();
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      const isIn = root.getChildMeshes(false).length > 0 || !!view.propBatches?.copyState?.(root);
      all++;
      if (isIn) inAll++;
      if (d > r) continue;
      near++;
      if (isIn) inNear++;
      else {
        const k = root.name.replace(/^prop_/, '').replace(/_?\d+$/, '');
        missing[k] = (missing[k] ?? 0) + 1;
      }
    }
    // Textures of the scene not ready yet (their pictures still coming or decoding).
    const texNotReady = view.scene.textures.filter((t) => t.url && !t.isReady()).length;
    const ls = document.querySelector('#loading-screen, .loading-screen, #hud .loading');
    const lines = [...document.querySelectorAll('[id^="ls-"], .ls-line, .ls-progress, #ls-structures, .ls-detail')].map((e) => e.textContent?.trim()).filter(Boolean);
    return { phase: cs.phase?.() ?? null, cam: [Math.round(c.x), Math.round(c.y), Math.round(c.z)], near, inNear, all, inAll, texNotReady, missing, gate: view.spawnGate?.state?.() ?? null, loading: !!ls && getComputedStyle(ls).display !== 'none', lines };
  }, radius);

const readings = [];
await page.goto(`${CLIENT}/?offline=${MAP}&test=1&bots=${BOTS}${env.GATE_QUERY ?? ''}`);
let goAt = null;
let countdownAt = null;
let shotLoad = false;
const deadline = Date.now() + Number(env.GATE_MAX_S ?? 600) * 1000;
while (Date.now() < deadline) {
  await sleep(1000);
  const r = await Promise.race([read(RADIUS).catch(() => null), sleep(20000).then(() => null)]);
  if (!r) continue;
  readings.push({ t: at(), ...r });
  const line = `${at()} s ${r.phase ?? '-'}: near ${r.inNear}/${r.near}, all ${r.inAll}/${r.all}, textures not ready ${r.texNotReady}${r.gate ? `, gate ${JSON.stringify(r.gate)}` : ''}${r.lines.length ? `, lines ${JSON.stringify(r.lines)}` : ''} | ${dl()}`;
  console.log(line);
  if (SHOTS && !shotLoad && r.gate && r.gate.total > 0 && r.gate.done < r.gate.total && r.phase === 'waiting') {
    shotLoad = true;
    await page.screenshot({ path: `${SHOTS}/${TAG}-loading.jpg`, quality: 80, timeout: 180000 }).catch(() => {});
  }
  if (!countdownAt && r.phase === 'countdown') countdownAt = { t: at(), ...r };
  if (!goAt && r.phase && r.phase !== 'waiting' && r.phase !== 'countdown') {
    goAt = { t: at(), ...r };
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${TAG}-go.jpg`, quality: 80, timeout: 180000 }).catch(() => {});
  }
  if (goAt && at() - goAt.t >= AFTER) {
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${TAG}-go+${AFTER}.jpg`, quality: 80, timeout: 180000 }).catch(() => {});
    break;
  }
}
const after = readings.at(-1);
const sum = (r) => (r ? `${r.t} s: near ${r.inNear}/${r.near} in (${Math.round((100 * r.inNear) / Math.max(1, r.near))} %), all ${r.inAll}/${r.all}, textures not ready ${r.texNotReady}, missing ${JSON.stringify(r.missing)}` : 'never');
console.log(`\n${MAP}, ${QUALITY}, ${BOTS} bots, ${MBIT ? `${MBIT} Mbit ${RTT} ms` : 'line not throttled'}, CPU x${CPU}`);
console.log(`countdown  ${sum(countdownAt)}`);
console.log(`go         ${sum(goAt)}`);
console.log(`go+${AFTER}      ${sum(after)}`);
console.log('downloads by family (n, MB, first and last finished, s):');
for (const [k, d] of Object.entries(downloads).sort((a, b) => a[1].first - b[1].first)) console.log(`  ${k.padEnd(14)} ${String(d.n).padStart(5)} ${d.mb.toFixed(1).padStart(7)} MB  ${d.first}-${d.last}`);
// When each family's requests were made (the page's resource timing, s from navigation): what was asked for first.
const asked = await page
  .evaluate(() => performance.getEntriesByType('resource').map((r) => [r.name, Math.round(r.startTime / 100) / 10, Math.round(r.responseEnd / 100) / 10]))
  .catch(() => []);
const byFam = {};
for (const [url, start, end] of asked) {
  const f = fam(url);
  const a = (byFam[f] ??= { n: 0, firstAsked: start, lastAsked: start, lastIn: end });
  a.n++;
  a.firstAsked = Math.min(a.firstAsked, start);
  a.lastAsked = Math.max(a.lastAsked, start);
  a.lastIn = Math.max(a.lastIn, end);
}
console.log('asked for (s from navigation: first asked, last asked, last in):');
for (const [k, a] of Object.entries(byFam).sort((x, y) => x[1].firstAsked - y[1].firstAsked)) console.log(`  ${k.padEnd(14)} ${String(a.n).padStart(5)}  ${a.firstAsked}  ${a.lastAsked}  ${a.lastIn}`);
if (env.GATE_JSON) writeFileSync(env.GATE_JSON, JSON.stringify({ map: MAP, quality: QUALITY, bots: BOTS, mbit: MBIT, cpu: CPU, radius: RADIUS, countdownAt, goAt, after, readings, downloads }, null, 1));
await browser.close();
stop();
process.exit(0);
