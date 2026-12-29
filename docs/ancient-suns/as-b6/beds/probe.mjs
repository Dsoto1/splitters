// AS-B6 open part: the map's ambience beds (outdoor and indoor) in solo and in split, on St. Jasper's (campus + hall).
// Which player's place sets the beds when one is inside and the other out. Env: CLIENT, SEATS, TAG, OUT, CHROMIUM.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const { CLIENT, TAG, OUT } = process.env;
const SEATS = +(process.env.SEATS ?? 2);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => { const pad = { id: 'e2e pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [pad, null, null, null]; localStorage.setItem('tiletrigger.graphics', 'medium'); });
await page.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=st_johns&gamemode=core.tdm${SEATS > 1 ? `&seats=${SEATS}` : ''}`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 240000 });
const sim = (fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
const second = SEATS > 1 ? await page.evaluate(() => window.__couch.seats[0].slot) : null;
await sim((m) => { for (const c of m.combatants()) { if (!c.bot) continue; c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } }; if (c.queue.held) continue; c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: 0 }))); c.queue.held = true; } });
const put = (who, at) => sim((m, me, [who, at]) => void ((who === null ? me : m.slots[who]).move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: false }), [who, at]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rooms = () => page.evaluate(() => ({ ...window.__cs.interiors(), cams: (window.__cs.view.seats?.length ? window.__cs.view.seats.map((s) => s.camera) : [window.__cs.view.scene.activeCamera]).map((c) => window.__cs.view.roomShape ? !!window.__cs.view.roomShape(c.globalPosition) : null) }));
const spawn = await page.evaluate(() => { const p = window.__cs.local.state.pos; return [p.x, p.y, p.z]; });
// Inside: the listener's room test (view.roomShape) at a stand on the navmesh; outside: none, 8 m or more away.
const grid = await page.evaluate((spawn) => { const v = window.__cs.view, inn = [], out = []; for (let dx = -120; dx <= 120; dx += 3) for (let dz = -120; dz <= 120; dz += 3) { const p = { x: spawn[0] + dx, y: spawn[1] + 1.6, z: spawn[2] + dz }; (v.roomShape(p) ? inn : out).push([p.x, spawn[1], p.z, Math.hypot(dx, dz)]); } return { inn: inn.sort((a, b) => a[3] - b[3]).slice(0, 150), out: out.sort((a, b) => a[3] - b[3]).slice(0, 60) }; }, spawn);
const nav = await sim((m, me, pts) => pts.map((p) => { const q = m.nav.closestPoint({ x: p[0], y: p[1], z: p[2] }, { x: 0.5, y: 3, z: 0.5 }); return q ? [q.x, q.y + 0.05, q.z] : null; }), [...grid.inn, ...grid.out]);
const innN = nav.slice(0, grid.inn.length).filter(Boolean), outN = nav.slice(grid.inn.length).filter(Boolean);
const insideAt = async (at) => { await put(null, at); await sleep(800); return page.evaluate(() => { const v = window.__cs.view; return !!v.roomShape(v.cameraPosition()); }); };
let IN = null, OUTS = null;
for (const c of innN) if (await insideAt(c)) { IN = c; break; }
for (const o of outN) if (IN && Math.hypot(o[0] - IN[0], o[2] - IN[2]) > 8 && !(await insideAt(o))) { OUTS = o; break; }
const out = { tag: TAG, seats: SEATS, spawn, IN, OUT: OUTS, cases: [], errs };
if (!IN || !OUTS) { console.log(JSON.stringify({ noSpots: true, inn: innN.length, out: outN.length })); writeFileSync(`${OUT}/${TAG}.json`, JSON.stringify(out, null, 1)); await browser.close(); process.exit(1); }
const cases = SEATS > 1 ? [['p1-in_p2-out', IN, OUTS], ['p1-out_p2-in', OUTS, IN], ['both-in', IN, IN], ['both-out', OUTS, OUTS]] : [['solo-in', IN], ['solo-out', OUTS]];
for (const [name, a, b] of cases) {
  await put(null, a); if (b) await put(second, b);
  await sleep(3500); // the indoor level eases over about a second, the beds fade over 0.1-2 s
  const r = await rooms();
  await page.screenshot({ path: `${OUT}/${TAG}-${name}.png` });
  out.cases.push({ order: name, ...r }); console.log(JSON.stringify(out.cases.at(-1)));
}
writeFileSync(`${OUT}/${TAG}.json`, JSON.stringify(out, null, 1));
await browser.close();
