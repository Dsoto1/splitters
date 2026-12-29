// node first.mjs <dist> <tag> <seats> <run>: four rifles taken up for the first time, one after the other; every picture's time, and the cuts'. Draw calls left out.
import { spawn } from 'node:child_process'; import { setTimeout as sleep } from 'node:timers/promises'; import { appendFileSync } from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/wt-last/package.json')('playwright');
const [DIST, TAG, SEATS, RUN] = process.argv.slice(2), n = +SEATS, PORT = String(5400 + Math.floor(Math.random() * 90));
const server = spawn('npx', ['vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1', '--outDir', DIST], { cwd: '/home/user/wt-last/packages/client', stdio: 'ignore', detached: true }); const stop = () => { try { process.kill(-server.pid); } catch {} }; process.on('exit', stop);
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${PORT}`).then((r) => r.ok, () => false)); i++) await sleep(250);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const ctx = await b.newContext({ viewport: { width: 480, height: 270 } });
await ctx.addInitScript(() => { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); const st = (self.__nd = { on: false, links: 0 }); const P = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const o = P[k]; P[k] = function (...a) { if (!st.on) return o.apply(this, a); }; } const l = P.linkProgram; P.linkProgram = function (p) { st.links++; return l.call(this, p); }; });
const page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/?offline=mercy_ward&seed=1&bots=8&god=1${n > 1 ? `&seats=${n}` : ''}`);
await page.waitForFunction((n) => window.__cs?.local?.inventory?.size > 0 && __cs.phase() === 'playing' && (window.__couch?.seats?.length ?? 0) >= n - 1, n, { polling: 200 });
const begin = await page.evaluate(() => { __nd.on = true; return { t: performance.now(), cuts: (window.__fm ?? []).slice(), w: __cs.local.weapon?.id, inv: [...__cs.local.inventory.keys()] }; });
await page.waitForTimeout(12000);
await page.evaluate(() => { window.__fr = []; let last = performance.now(); const f = () => { const t = performance.now(); __fr.push([last, t - last, __nd.links]); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await page.waitForTimeout(4000);
const G = ['core.rifle', 'core.burst_rifle', 'core.battle_rifle', 'core.desert_carbine'], order = G.map((_, i) => G[(i + +RUN) % 4]); const out = [];
const quiet = await page.evaluate(() => __fr.map((f) => f[1]));
for (const g of order) {
  const r = await page.evaluate(async ([g, n]) => {
    const t0 = performance.now(), c0 = (window.__fm ?? []).length, l0 = __nd.links; window.__give(g);
    if (n > 1) await window.__sim.eval(((m, me, g) => { for (const c of m.combatants()) if (c !== me && !c.bot) { const mine = [...me.weapons.entries()].find(([, w]) => w.def.id === g); if (mine && !c.weapons.has(mine[0])) c.weapons.set(mine[0], { def: mine[1].def, mag: 5, reserve: 60, alt: 0 }); if (mine) { c.current = mine[0]; c.raiseTicks = 0; } } return 1; }).toString(), g);
    await new Promise((r) => setTimeout(r, 7000));
    const ids = [__cs.local, ...(window.__couch?.seats ?? []).map((s) => s.seat.local)].map((l) => l.weapon?.id);
    return { g, ids, links: __nd.links - l0, frames: __fr.filter((f) => f[0] + f[1] > t0).map((f) => [f[0] - t0, f[1]]), cuts: (window.__fm ?? []).slice(c0).map((c) => [c[0], c[1], c[2] - t0, c[3], c[4]]) };
  }, [g, n]); out.push(r);
}
quiet.sort((a, b) => a - b);
appendFileSync('/tmp/claude-0/s/635851531484/scratchpad/fu/first.jsonl', JSON.stringify({ tag: TAG, seats: n, run: +RUN, begin, quiet: [quiet[quiet.length >> 1], quiet.at(-1)], out }) + '\n');
console.log(TAG, n, RUN, 'held at start', begin.w, 'cuts by then', JSON.stringify(begin.cuts.map((c) => [c[0], +c[1].toFixed(1), Math.round(c[2])])), 'playing at', Math.round(begin.t), 'quiet', quiet[quiet.length >> 1].toFixed(1), quiet.at(-1).toFixed(1));
for (const r of out) { const w = r.frames.reduce((a, f) => (f[1] > a[1] ? f : a), [0, 0]); console.log('  ', r.g, r.ids.join('/'), 'worst', w[1].toFixed(1), 'at', Math.round(w[0]), 'links', r.links, 'cuts', r.cuts.map((c) => `${c[1].toFixed(1)}@${Math.round(c[2])}(${(r.frames.find((f) => f[0] <= c[2] && f[0] + f[1] >= c[2])?.[1] ?? 0).toFixed(0)})`).join(' ')); }
await b.close(); stop(); process.exit(0);
