// SS9-MASK fault proofs for splitRide's state() (WT's e2e/run.mjs): (a) a mesh put on a seat's character between
// frames on the default layer (a model that has just loaded): the old read said body:true; the new one, read after a
// frame is drawn, false. (b) the masking really broken (maskAvatar a no-op, the meshes on the default layer): true.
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
const body = [grab('splitRide'), grab('holdBots'), grab('splitPlay'), grab('playWithoutMouse')].join('\n');
const { splitRide } = new Function('CLIENT', 'T', 'livePages', 'sim', 'simWait', 'sleep', 'check', `${body}; return { splitRide };`)(CLIENT, T, new Set(), sim, simWait, sleep, () => {});
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const out = {};
try {
  const { page, state } = await splitRide(browser, 'iron_compound', { assist: 'off' });
  await sleep(2000);
  const read = async () => { const v = await state(); return [v.first.body, v.second.body]; };
  out.settled = await read();
  // (a) the model that has just loaded: a visible mesh on each seat's character, on the default layer, between frames;
  // the read is asked in the same task, as the flow's evaluate can land there
  out.a = [];
  for (let k = 0; k < 5; k++) {
    const p = page.evaluate(() => { const cs = window.__cs, v = cs.view; for (const slot of [cs.slot, window.__couch.seats[0].slot]) { const a = v.avatars.get(slot); const src = a.root.getChildMeshes(false).find((m) => m.getTotalVertices?.() > 0); const m = src.clone(`ss9-a-${slot}-${performance.now()}`, a.root); m.layerMask = 0x0fffffff; m.isVisible = true; m.setEnabled(true); } });
    const [, v] = await Promise.all([p, read()]);
    out.a.push(v);
  }
  // (b) the masking broken for real: maskAvatar does nothing and the characters' meshes stay on the default layer
  await page.evaluate(() => { const v = window.__cs.view; v.maskAvatar = () => {}; for (const a of v.avatars.values()) { a.seatMask = undefined; for (const m of a.root.getChildMeshes(false)) if (m.layerMask !== 0) m.layerMask = 0x0fffffff; } });
  out.b = [];
  for (let k = 0; k < 3; k++) { await sleep(300); out.b.push(await read()); }
} catch (e) { out.error = String(e.stack).slice(0, 600); }
console.log(JSON.stringify(out));
await browser.close();
