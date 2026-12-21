// SS9-MASK probe: (1) a mesh added to a seat's character between frames reads as in that seat's own view until the
// next frame's maskSeats; (2) whether any seat camera ever draws its own character's meshes (checked right before
// each camera draws, every frame), across the match's start, a character swap, and meshes added between frames.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const WT = process.env.WT || process.cwd(); // the checkout whose e2e/run.mjs is read
const require = createRequire(`${WT}/e2e/`);
const { chromium } = require('playwright');
const [port = '4397'] = process.argv.slice(2);
const src = readFileSync(`${WT}/e2e/run.mjs`, 'utf8');
const grab = (name) => { const s = src.indexOf(`async function ${name}(`); const e = src.indexOf('\nasync function ', s + 10); return src.slice(s, e); };
const CLIENT = `http://127.0.0.1:${port}`;
const T = (ms) => ms * 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sim = (page, fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
async function simWait(page, fn, arg, ms) { const until = Date.now() + ms; while (Date.now() < until) { if (await sim(page, fn, arg).catch(() => false)) return true; await sleep(100); } return false; }
const ride = grab('splitRide').replace("await page.goto(", "await page.addInitScript(() => { window.__seen = { frames: 0, bad: [] }; const hook = () => { const v = window.__cs?.view; if (!v?.scene || window.__hooked) return; window.__hooked = true; v.scene.onBeforeCameraRenderObservable.add((cam) => { const cs = window.__cs; const seats = [cs.slot, ...(window.__couch?.seats ?? []).map((o) => o.slot)]; const i = v.seats.findIndex((s) => s.camera === cam); if (i < 0) return; const slot = seats[i]; const own = i === 0 ? !cs.thirdPerson() : !window.__couch.seats[i - 1].viewState().thirdPerson; if (!own) return; const a = v.avatars.get(slot); if (!a || !a.root.isEnabled()) return; const vis = a.root.getChildMeshes(false).filter((x) => x.isEnabled() && x.isVisible && (x.layerMask & cam.layerMask) !== 0); window.__seen.frames++; if (vis.length) window.__seen.bad.push({ seat: i, n: vis.length, names: vis.slice(0, 3).map((x) => x.name), t: performance.now() }); }); }; setInterval(hook, 50); }); await page.goto(");
const body = [ride, grab('holdBots'), grab('splitPlay'), grab('playWithoutMouse')].join('\n');
const { splitRide } = new Function('CLIENT', 'T', 'livePages', 'sim', 'simWait', 'sleep', 'check', `${body}; return { splitRide };`)(CLIENT, T, new Set(), sim, simWait, sleep, () => {});
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const out = {};
try {
  const { page, state } = await splitRide(browser, 'iron_compound', { assist: 'off' });
  await sleep(3000);
  out.startFrames = await page.evaluate(() => ({ ...window.__seen, bad: window.__seen.bad.length }));
  // the read the flow makes, for both seats
  const bodyRead = () => page.evaluate(() => { const cs = window.__cs, v = cs.view; const r = []; for (const [i, slot] of [[0, cs.slot], [1, window.__couch.seats[0].slot]]) { v.useSeat(i); const mask = v.camera.layerMask; const a = v.avatars.get(slot); r.push(!!a && a.root.isEnabled() && a.root.getChildMeshes(false).some((x) => x.isEnabled() && x.isVisible && (x.layerMask & mask) !== 0)); v.useSeat(0); } return r; });
  out.before = await bodyRead();
  // (1) fault proof: a mesh added to each seat's character between frames (as a model that has just loaded is)
  const add = () => page.evaluate(() => { const cs = window.__cs, v = cs.view; const B = v.scene.meshes[0].constructor; for (const slot of [cs.slot, window.__couch.seats[0].slot]) { const a = v.avatars.get(slot); const src = a.root.getChildMeshes(false).find((m) => m.getTotalVertices?.() > 0); const m = src.clone(`ss9-probe-${slot}-${performance.now()}`, a.root); if (m) { m.layerMask = 0x0fffffff; m.isVisible = true; m.setEnabled(true); } window.__probeInfo = { src: src?.name, cls: src?.getClassName(), made: !!m }; } });
  out.sameTask = await page.evaluate(() => {
    const cs = window.__cs, v = cs.view;
    const read = () => { const r = []; for (const [i, slot] of [[0, cs.slot], [1, window.__couch.seats[0].slot]]) { v.useSeat(i); const mask = v.camera.layerMask; const a = v.avatars.get(slot); r.push(!!a && a.root.isEnabled() && a.root.getChildMeshes(false).some((x) => x.isEnabled() && x.isVisible && (x.layerMask & mask) !== 0)); v.useSeat(0); } return r; };
    const before = read();
    for (const slot of [cs.slot, window.__couch.seats[0].slot]) { const a = v.avatars.get(slot); const src = a.root.getChildMeshes(false).find((m) => m.getTotalVertices?.() > 0); const m = src.clone(`ss9-same-${slot}`, a.root); m.layerMask = 0x0fffffff; m.isVisible = true; m.setEnabled(true); (window.__dbg ??= []).push({ slot, root: a.root.isEnabled(), en: m.isEnabled(), vis: m.isVisible, mask: m.layerMask.toString(16), inKids: a.root.getChildMeshes(false).includes(m), cams: v.seats.map((s) => s.camera.layerMask.toString(16)), ownSeat: a.ownSeat, seatMask: a.seatMask }); }
    return { before, justAdded: read(), dbg: window.__dbg };
  });
  out.sameTaskNextFrame = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
  out.sameTaskNextFrame = await bodyRead();
  await add();
  out.probeMeshes = await page.evaluate(() => { const v = window.__cs.view; return v.scene.meshes.filter((m) => m.name.startsWith('ss9-probe')).map((m) => ({ n: m.name.slice(0, 20), mask: m.layerMask.toString(16), en: m.isEnabled(), vis: m.isVisible, parent: m.parent?.name, cls: m.getClassName() })); });
  out.betweenFrames = await bodyRead();
  out.afterOneFrame = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
  out.afterOneFrame = await bodyRead();
  // and the same read made inside the frame, after the scene's draw (onAfterRender): what the fix would read
  await add();
  out.afterRenderRead = await page.evaluate(() => new Promise((r) => { const v = window.__cs.view; const o = v.scene.onAfterRenderObservable.addOnce(() => { const cs = window.__cs; const res = []; for (const [i, slot] of [[0, cs.slot], [1, window.__couch.seats[0].slot]]) { v.useSeat(i); const mask = v.camera.layerMask; const a = v.avatars.get(slot); res.push(a.root.getChildMeshes(false).some((x) => x.isEnabled() && x.isVisible && (x.layerMask & mask) !== 0)); v.useSeat(0); } r(res); }); }));
  // (2) meshes added between frames for 200 frames: does any seat camera draw its own character's meshes?
  const s0 = await page.evaluate(() => ({ ...window.__seen, bad: window.__seen.bad.length }));
  for (let k = 0; k < 40; k++) { await add(); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))); }
  out.injected = await page.evaluate(() => ({ frames: window.__seen.frames, bad: window.__seen.bad.length, sample: window.__seen.bad.slice(0, 3) }));
  out.injectedFrom = s0;
  // a character swap (a new look: its model replaces the old one) for both seats
  await sim(page, (m, me, who) => { for (const c of [me, m.slots[who]]) { const looks = ['mechanic', 'scout', 'medic', 'soldier']; c.look = { ...(c.look ?? {}), body: looks[Math.floor(Math.random() * 4)] }; } }, await page.evaluate(() => window.__couch.seats[0].slot)).catch((e) => (out.swapErr = String(e)));
  await sleep(4000);
  out.final = await page.evaluate(() => ({ frames: window.__seen.frames, bad: window.__seen.bad.length, sample: window.__seen.bad.slice(0, 3) }));
} catch (e) { out.error = String(e.stack).slice(0, 600); }
console.log(JSON.stringify(out, null, 1));
await browser.close();
