// doorcost.mjs <dist> : one page load; the fight held still, the made doors shown and hidden by turns; then one of them swinging; then all at rest.
import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { setTimeout as sleep } from 'node:timers/promises'; import { writeFileSync } from 'node:fs';
const { chromium } = createRequire('/home/user/wt/belt/package.json')('playwright'); const [DIST, Q = 'high'] = process.argv.slice(2), PORT = '4871', S = '/tmp/claude-0/s/944716166288/scratchpad/walk';
const p0 = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { cwd: '/home/user/wt/belt', stdio: 'ignore', detached: true }); const end = () => { try { process.kill(-p0.pid); } catch {} }; process.on('exit', end); for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => process.exit(1));
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${PORT}`).then((r) => r.ok, () => false)); i++) await sleep(250);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'], executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
await ctx.addInitScript((q) => { localStorage.setItem('tiletrigger.graphics', q); localStorage.setItem('cs.mapVote', '0'); window.__n = 0; const P = WebGL2RenderingContext.prototype; for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const d = P[f]; P[f] = function (...a) { window.__n++; if (!window.__noDraw) return d.apply(this, a); }; } }, Q);
const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message.slice(0, 300))); page.on('response', (r) => r.status() >= 400 && console.log('MISSING', r.url().split('/').slice(3).join('/')));
const t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0), 's', ...a);
await page.goto(`http://127.0.0.1:${PORT}/?test=1&seed=1&god=1&offline=st_johns&gamemode=core.ctf&weapons=chaos&bots=63&seats=1`, { timeout: 600000 });
await page.waitForFunction(() => window.__cs?.view?.prewarmed && window.__cs.local && window.__cs.phase() === 'playing', null, { timeout: 1500000, polling: 1000 }); say('playing'); await page.waitForTimeout(8000);
const spots = [['Chapel, front', -41.6, 0, 56, -52, 60], ['Student hall, north front', -86, -0.65, -112.25, -80, -122], ['Harlan end', -76.25, 0, -80, -69, -77], ['Red church, front', 100.25, 2.4, -60, 90, -56], ['Post office', 144, -7.5, -124.25, 148, -134], ['Locker room', 160, 0, 20, 161.5, 14], ['Chapel from afar', -41.6, 0, 56, -80, 62]];
const out = await page.evaluate(async (spots) => {
  const v = window.__cs.view, sc = v.scene, cache = v.atmosphere.cache, V3 = v.camera.position.constructor; const real = sc.render.bind(sc); sc.render = () => {}; const now = performance.now.bind(performance), at = now(); let clock = at; performance.now = () => clock;
  const doors = sc.meshes.filter((m) => /_(hung|handle|straps)\d/.test(m.name) || m.metadata?.doorNumber), up = (m) => { let p = m.parent; while (p && !/_leaf\d$/.test(p.name)) p = p.parent; return p; }, hinges = [...new Set(doors.map(up).filter(Boolean))];
  const E = new V3(0, 0, 0), L = new V3(0, 0, 0); sc.onBeforeRenderObservable.add(() => { const c = sc.activeCamera ?? v.camera; c.parent = null; c.position.copyFrom(E); c.setTarget(L); });
  const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]; const res = { doors: doors.length, hinges: hinges.length, cache: !!cache, rows: [] };
  const own = (on) => { for (const m of doors) m.isVisible = on; };
  let held = false, doorMoves = 0; const st = cache?.still, ch = st?.change; if (ch) st.change = function (q, i) { if (doors.includes(q.copies[i])) doorMoves++; return ch.call(this, q, i); };
  const pic = () => { if (!held) clock += 1000 / 60; window.__n = 0; const t = now(); real(); return [now() - t, window.__n, cache ? cache.redraw.filter(Boolean).length : 0]; };
  for (const [name, x, y, z, ex, ez] of spots) {
    E.set(ex, y + 1.7, ez); L.set(x, y + 1.5, z); window.__noDraw = false; for (let i = 0; i < 6; i++) real(); let shot = null; { const c = document.querySelector('canvas'); real(); shot = c.toDataURL('image/jpeg', 0.85); }
    window.__noDraw = true; own(true); held = true; for (let i = 0; i < 260; i++) pic();
    const A = { on: [], off: [] }, D = { on: [], off: [] };
    for (let k = 0; k < 10; k++) for (const on of k % 2 ? [true, false] : [false, true]) { own(on); for (let i = 0; i < 100; i++) pic(); for (let i = 0; i < 40; i++) { const [ms, n, l] = pic(); if (l) continue; A[on ? 'on' : 'off'].push(ms); D[on ? 'on' : 'off'].push(n); } }
    own(true); held = false; for (let i = 0; i < 260; i++) pic(); doorMoves = 0;
    // At rest: 600 pictures with nothing moving. Then the nearest door swings to and fro.
    const rest = []; for (let i = 0; i < 600; i++) rest.push(pic()); const h = hinges.map((q) => [q, V3.Distance(q.getAbsolutePosition(), L)]).sort((a, b) => a[1] - b[1]).slice(0, 2).map((q) => q[0]), ry = h.map((q) => q.rotation.y); const restMoves = doorMoves; doorMoves = 0; const move = [];
    for (let i = 0; i < 240; i++) { const go = Math.abs(((i / 30) % 2) - 1); h.forEach((q, k) => (q.rotation.y = ry[k] + (1 - go) * 1.5 * (k ? 1 : -1))); move.push(pic()); } h.forEach((q, k) => (q.rotation.y = ry[k]));
    await new Promise((r) => setTimeout(r, 50)); res.rows.push({ name, spread: [[Math.min(...D.on), Math.max(...D.on)], [Math.min(...D.off), Math.max(...D.off)]], restMoves, doorMoves, ms: [mid(A.on), mid(A.off)], draws: [mid(D.on), mid(D.off)], rest: { afresh: rest.filter((r) => r[2]).length, draws: mid(rest.map((r) => r[1])) }, moving: { ms: mid(move.map((r) => r[0])), draws: mid(move.map((r) => r[1])), most: Math.max(...move.map((r) => r[1])), afresh: move.filter((r) => r[2]).length }, shot });
  }
  return res; }, spots);
for (const [i, r] of out.rows.entries()) { writeFileSync(`${S}/doorcost-${Q}-${i}.jpg`, Buffer.from(r.shot.split(',')[1], 'base64')); delete r.shot; console.log(JSON.stringify(r)); } delete out.rows; say(JSON.stringify(out)); await browser.close(); process.exit(0);
