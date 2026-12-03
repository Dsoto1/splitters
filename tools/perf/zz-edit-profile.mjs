import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = '4293';
const CLIENT = `http://127.0.0.1:${PORT}`;
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', PORT, '--strictPort'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240; i++) { if (await fetch(CLIENT).then((r) => r.ok, () => false)) break; await sleep(250); }
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await page.goto(`${CLIENT}/?mode=editor&test=1`);
await page.waitForFunction(() => window.__editor, null, { timeout: 180000 });
await page.evaluate(() => window.__editor.setOwner?.(true));
await page.click('#ed-open');
const rowSel = `#ed-library li:has-text("St. Jasper's Military Academy")`;
await page.waitForSelector(rowSel, { timeout: 60000 });
const before = await page.evaluate(() => window.__editor.doc.metadata.id);
await page.locator(rowSel).first().locator('button').first().click();
await page.waitForFunction((b) => window.__editor.doc.metadata.id !== b, before, { timeout: 300000 });
await page.waitForFunction(() => window.__editor.checks.prebuilt && !window.__editor.checks.navRunning, null, { timeout: 600000, polling: 250 });
const spot = await page.evaluate(() => {
  const ed = window.__editor;
  ed.setLevel(0, true);
  ed.setTool({ kind: 'build', part: 'room', style: 'window', stair: 'straight' });
  const b = ed.doc.bounds ?? { min: [-200, -200], max: [200, 200] };
  for (let x = b.min[0] + 20; x < b.max[0] - 20; x += 8)
    for (let z = b.min[1] + 20; z < b.max[1] - 20; z += 8) {
      const [cx, cz] = [Math.floor(x / 4) * 4 + 2, Math.floor(z / 4) * 4 + 2];
      ed.hoverPoint = { x: cx, y: 0, z: cz };
      ed.build.update();
      if (ed.build.action && !('error' in ed.build.action.result)) { ed.build.pointerDown(false); ed.build.pointerUp(); return [cx, cz]; }
    }
  return null;
});
await page.waitForFunction(() => window.__editor.renderedRevision === window.__editor.history.revision);
await sleep(3000);
await page.evaluate(() => {
  const v = window.__editor.view;
  const g = v.foliage.grow.bind(v.foliage);
  window.__grows = [];
  v.foliage.grow = (...a) => { window.__grows.push({ key: v.foliageKey, terrainSame: a[0] === window.__lastT }); window.__lastT = a[0]; return g(...a); };
});
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
const prof = [];
for (const [i, style] of ['door', 'window', 'slit'].entries()) {
  await sleep(2000);
  await cdp.send('Profiler.start');
  const r = await page.evaluate(([x, z, style]) => {
    const ed = window.__editor;
    const r = ed.history.revision;
    const t0 = performance.now();
    ed.setTool({ kind: 'build', part: 'opening', style, stair: 'straight' });
    ed.hoverPoint = { x, y: 0, z: z - 1.7 };
    ed.build.update();
    const t1 = performance.now();
    ed.build.pointerDown(false);
    const t2 = performance.now();
    return { r, cmd: t1 - t0, run: t2 - t1 };
  }, [...spot, style]);
  await page.waitForFunction((r) => window.__editor.history.revision !== r && window.__editor.renderedRevision === window.__editor.history.revision, r.r);
  const { profile } = await cdp.send('Profiler.stop');
  prof.push(profile);
  console.log('round', i, JSON.stringify(r));
  const gr = await page.evaluate(() => { const g = window.__grows; window.__grows = []; return g.map((x) => ({ t: x.terrainSame, len: x.key.length, head: x.key.slice(0, 80) })); });
  console.log('  grows', JSON.stringify(gr));
}
// Self and inclusive time per function.
const self = new Map();
const incl = new Map();
for (const p of prof) {
  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const dt = p.timeDeltas;
  p.samples.forEach((id, i) => {
    const ms = (dt[i + 1] ?? 0) / 1000;
    const n = byId.get(id);
    const name = (n) => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber}`;
    self.set(name(n), (self.get(name(n)) ?? 0) + ms);
    const seen = new Set();
    for (let k = id; k !== undefined; k = parent.get(k)) {
      const nm = name(byId.get(k));
      if (seen.has(nm)) continue;
      seen.add(nm);
      incl.set(nm, (incl.get(nm) ?? 0) + ms);
    }
  });
}
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / prof.length).toFixed(1).padStart(7)} ms  ${k}`).join('\n');
const out = `SELF\n${top(self, 40)}\n\nINCLUSIVE\n${top(incl, 80)}`;
writeFileSync('/dev/shm/profile.txt', out);
await page.waitForFunction(() => !window.__editor.checks.navRunning, null, { timeout: 600000, polling: 250 });
await sleep(1500);
const t0 = Date.now();
await page.evaluate(() => { document.getElementById('ed-bots').value = '3'; window.__editor.test(); });
for (let i = 0; i < 60; i++) {
  await sleep(1000);
  const st = await page.evaluate(() => ({ ready: window.__testStartMs ?? null, toast: document.getElementById('ed-toast')?.textContent, editor: !document.getElementById('editor').hidden, loading: !document.getElementById('loading-screen')?.hidden, lt: document.getElementById('loading-screen')?.textContent?.slice(0, 200) }));
  if (i % 5 === 0 || st.ready) console.log(Date.now() - t0, JSON.stringify(st));
  if (st.ready) break;
}
await browser.close();
process.exit(0);
