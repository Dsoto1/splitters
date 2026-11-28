// The iPad probe (QUEUE Bugs "St. Jasper's on an iPad, High", 2026-11-28): a first visit to a map as an iPad would make
// it, in headless Chromium. An iPad's Safari (its desktop-mode user agent, touch points, 1366 x 905 at 2x), a fresh
// profile (nothing cached), High graphics; optionally a throttled line. It logs every load that fails and why (HTTP
// errors, aborted or failed requests, the page's errors and warnings: decode errors, out of memory, a KTX2 transcode,
// a context loss), and reads the GPU's textures by asset family (characters, kit, props, guns…) as the match loads
// and plays, with their real sizes on the card (compressed formats at their own bytes a texel).
//
//   node tools/perf/ipad-probe.mjs                 (after `pnpm build`; serves the build)
//   PROBE_MAP=st_johns  PROBE_BOTS=16  PROBE_QUALITY=high  PROBE_SECONDS=60 (in the match after it starts)
//   PROBE_MBIT=0        throttle the line to this many Mbit/s (0: not throttled), PROBE_RTT=60 ms
//   PROBE_DEVICE=ipad   ipad | ipad-ua (an iPadOS user agent, not Safari's desktop one) | desktop
//   PROBE_QUERY=        more of the page's query (`&texcap=off` to try without the device cap)
//   PROBE_DPR=2         device pixels per CSS pixel (1: far quicker on SwiftShader; render targets a quarter)
//   PROBE_MAX_S=900     give up after this long
//   PROBE_JSON=<file>   every reading as JSON;  PROBE_SHOTS=<dir>  pictures during the load and in play
//   CHROMIUM=<path>     another Chromium
//
// Software rendering here (SwiftShader): frame times say nothing, which loads fail and the texture memory do.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const MAP = process.env.PROBE_MAP ?? 'st_johns';
const BOTS = Number(process.env.PROBE_BOTS ?? 16);
const QUALITY = process.env.PROBE_QUALITY ?? 'high';
const SECONDS = Number(process.env.PROBE_SECONDS ?? 60);
const MBIT = Number(process.env.PROBE_MBIT ?? 0);
const RTT = Number(process.env.PROBE_RTT ?? 60);
const DEVICE = process.env.PROBE_DEVICE ?? 'ipad';
const QUERY = process.env.PROBE_QUERY ?? '';
const SHOTS = process.env.PROBE_SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

/** Safari on an iPad asks for desktop sites by default: a Mac's user agent, told apart only by its touch points. */
const UA = {
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  'ipad-ua': 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  desktop: undefined,
};

const freePort = () =>
  new Promise((res) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });

const PORT = process.env.PROBE_PORT ?? String(await freePort());
const CLIENT = process.env.PROBE_URL ?? `http://127.0.0.1:${PORT}`;
const server = process.env.PROBE_URL ? { pid: 0 } : spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', PORT, '--strictPort'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    if (server.pid) process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));
for (let i = 0; i < 120 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const touch = DEVICE !== 'desktop';
const ctx = await browser.newContext({ viewport: { width: 1366, height: 905 }, screen: { width: 1366, height: 1024 }, deviceScaleFactor: Number(process.env.PROBE_DPR ?? 2), hasTouch: touch, isMobile: false, userAgent: UA[DEVICE] });
await ctx.addInitScript(
  ([quality, touch]) => {
    try {
      localStorage.setItem('tiletrigger.graphics', quality);
      localStorage.setItem('tiletrigger.renderScale', 'auto');
    } catch {}
    // An iPad: touch points (Safari's desktop user agent is told apart by them) and no hover.
    if (touch) Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 });
    // Context losses on any canvas, as they happen.
    window.__probeLost = [];
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...a) {
      const c = get.apply(this, a);
      if (c && !this.__probed) {
        this.__probed = true;
        this.addEventListener('webglcontextlost', () => window.__probeLost.push({ t: performance.now() / 1000, lost: true }));
        this.addEventListener('webglcontextrestored', () => window.__probeLost.push({ t: performance.now() / 1000, restored: true }));
      }
      return c;
    };
  },
  [QUALITY, touch],
);
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
if (MBIT > 0) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: RTT, downloadThroughput: (MBIT * 1e6) / 8, uploadThroughput: (MBIT * 1e6) / 8 });

const t0 = Date.now();
const at = () => Math.round((Date.now() - t0) / 100) / 10;
const fails = [];
const logs = [];
page.on('requestfailed', (r) => fails.push({ t: at(), url: r.url().replace(CLIENT, ''), why: r.failure()?.errorText ?? 'failed' }));
page.on('response', (r) => r.status() >= 400 && fails.push({ t: at(), url: r.url().replace(CLIENT, ''), why: `HTTP ${r.status()}` }));
page.on('pageerror', (e) => logs.push({ t: at(), kind: 'pageerror', text: e.message.slice(0, 300) }));
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push({ t: at(), kind: m.type(), text: m.text().slice(0, 300) }));
page.on('crash', () => logs.push({ t: at(), kind: 'crash', text: 'the page crashed' }));

/** The GPU's textures by family: what each image texture came from (its URL's folder), at its real bytes on the card. */
const readTextures = () =>
  page.evaluate(() => {
    const engine = window.__cs?.view?.scene?.getEngine?.();
    if (!engine) return null;
    // Bytes a texel for the compressed formats the transcoder picks (GL enums).
    const BPT = { 0x93b0: 1, 0x93d0: 1, 0x8e8c: 1, 0x8e8d: 1, 0x83f0: 0.5, 0x83f1: 0.5, 0x83f3: 1, 0x9274: 0.5, 0x9275: 0.5, 0x9278: 1, 0x9279: 1, 0x8d64: 0.5, 0x8c00: 0.5, 0x8c02: 0.5 };
    const fam = {};
    let total = 0;
    let estimate = 0;
    for (const t of engine.getLoadedTexturesCache()) {
      const url = t.url || '';
      const src = t.source;
      let family;
      if (src === 5 || src === 6 || src === 14 || src === 12) family = 'render targets';
      else if (/\/characters\//.test(url)) family = 'characters';
      else if (/\/gear\//.test(url)) family = 'characters (gear)';
      else if (/\/models\/guns\//.test(url)) family = 'guns';
      else if (/\/models\//.test(url)) family = 'models (vehicles, pickups…)';
      else if (/\/kit\//.test(url)) family = 'kit';
      else if (/\/props\//.test(url)) family = 'props';
      else if (/\/(packs|city)\//.test(url)) family = 'packs, city';
      else if (/\/env\//.test(url)) family = 'env';
      else if (/\/textures\/|\/surfaces\//.test(url)) family = 'level textures';
      else if (/\/skies\//.test(url)) family = 'sky';
      else if (/\/vfx\//.test(url)) family = 'vfx';
      else family = url ? `other (${url.split('/').slice(0, 3).join('/').slice(0, 40)})` : 'other (made in code)';
      const compressed = BPT[t.format];
      const texel = compressed ?? (t.type === 1 ? 16 : t.type === 2 ? 8 : 4);
      const layers = t.isCube ? 6 : t.is3D || t.is2DArray ? Math.max(1, t.depth || 1) : 1;
      const mips = t.generateMipMaps ? 4 / 3 : 1;
      const bytes = t.width * t.height * texel * layers * mips;
      const est = t.width * t.height * (t.type === 1 ? 16 : t.type === 2 ? 8 : 4) * layers * mips;
      total += bytes;
      estimate += est;
      const f = (fam[family] ??= { n: 0, mb: 0, sizes: {}, compressed: 0 });
      f.n++;
      f.mb += bytes / 1048576;
      const k = Math.max(t.width, t.height);
      f.sizes[k] = (f.sizes[k] ?? 0) + 1;
      if (compressed) f.compressed++;
    }
    for (const f of Object.values(fam)) f.mb = Math.round(f.mb * 10) / 10;
    const budget = window.__deviceBudget?.() ?? null;
    return { totalMB: Math.round(total / 104857.6) / 10, readoutMB: Math.round(estimate / 104857.6) / 10, families: fam, budget };
  });

const readMap = () =>
  page.evaluate(() => {
    const cs = window.__cs;
    const s = cs?.view?.scene;
    if (!s) return null;
    const props = cs.view.props ? [...cs.view.props.values()] : [];
    // A prop whose model never came in has no children (its batch copy or its own copy).
    const empty = props.filter((p) => !p.getChildren().length && !p.metadata?.batched).length;
    return { phase: cs.phase?.(), meshes: s.meshes.length, props: props.length, propsEmpty: empty, lost: window.__probeLost, models: window.__modelLoads?.() ?? null };
  });

const readings = [];
await page.goto(`${CLIENT}/?offline=${MAP}&test=1&bots=${BOTS}${QUERY}`);
let started = null;
const deadline = Date.now() + Number(process.env.PROBE_MAX_S ?? 900) * 1000;
let shot = 0;
while (Date.now() < deadline) {
  await sleep(5000);
  // (A busy page answers late: a reading waits 30 s at most.)
  const late = (p) => Promise.race([p.catch(() => null), sleep(30000).then(() => null)]);
  const phase = await late(page.evaluate(() => window.__cs?.phase?.() ?? null));
  const tex = await late(readTextures());
  const map = await late(readMap());
  readings.push({ t: at(), phase, tex, map });
  if (tex) console.log(`${at()} s ${phase ?? '-'}: textures ${tex.totalMB} MB on the card (readout ${tex.readoutMB}); ${Object.entries(tex.families).map(([k, f]) => `${k} ${f.mb}`).join(', ')}`);
  if (SHOTS && phase && shot++ % 5 === 0) await page.screenshot({ path: `${SHOTS}/load-${String(Math.round(at())).padStart(3, '0')}.png` }).catch(() => {});
  if (!started && phase && phase !== 'waiting' && phase !== 'countdown') started = at();
  if (started && at() - started >= SECONDS) break;
}
if (SHOTS) await page.screenshot({ path: `${SHOTS}/play.png` }).catch(() => {});
const last = readings.findLast((r) => r.tex) ?? readings.at(-1);
console.log(`\nstarted at ${started ?? 'never'} s (${MAP}, ${QUALITY}, ${DEVICE}${MBIT ? `, ${MBIT} Mbit` : ''})`);
console.log('budget', JSON.stringify(last?.tex?.budget ?? null));
console.log('textures by family at the end:');
for (const [k, f] of Object.entries(last?.tex?.families ?? {}).sort((a, b) => b[1].mb - a[1].mb)) console.log(`  ${k.padEnd(30)} ${String(f.mb).padStart(7)} MB  ${f.n} textures (${f.compressed} compressed)  sizes ${JSON.stringify(f.sizes)}`);
console.log(`  total ${last?.tex?.totalMB} MB (the readout's estimate, 4 bytes a texel: ${last?.tex?.readoutMB} MB)`);
console.log('map', JSON.stringify(last?.map ?? null));
console.log(`\nfailed loads (${fails.length}):`);
for (const f of fails) console.log(`  ${f.t} s  ${f.why}  ${f.url.slice(0, 120)}`);
console.log(`\nerrors and warnings (${logs.length}, the first 40):`);
for (const l of logs.slice(0, 40)) console.log(`  ${l.t} s  ${l.kind}  ${l.text}`);
if (process.env.PROBE_JSON) writeFileSync(process.env.PROBE_JSON, JSON.stringify({ map: MAP, quality: QUALITY, device: DEVICE, mbit: MBIT, started, readings, fails, logs }, null, 1));
await browser.close();
stop();
process.exit(0);
