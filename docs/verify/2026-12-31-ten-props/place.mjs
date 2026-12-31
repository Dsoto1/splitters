// place.mjs <out prefix> <map> <old|new> <G> <name:ex,ey,ez:tx,ty,tz> …   pictures of a map in play, with the ten swapped in the served tables only ("new")
import { chromium } from 'playwright';
const [out, map, which, G, ...views] = process.argv.slice(2);
const AL = { cargo_scifi_crate: 'works.cargo_case', mp_control_cabinet: 'works.control_cabinet', smithy_workbench: 'works.smith_bench', street_fuel_can: 'works.jerrycan', tiled_well: 'works.tiled_well', vehicle_armored_truck: 'motor.armoured_truck', lcvp_beached: 'motor.landing_craft', dc_crane: 'motor.crawler_crane', mining_haul_truck: 'motor.haul_truck', vehicle_raider_buggy: 'motor.raider_buggy' };
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => console.error('page:', e.message)); p.setDefaultTimeout(280000);
await p.addInitScript((g) => { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.sim', 'main'); }, G);
let hit = 0;
if (which === 'new') await p.route(/kitProps\.generated\.ts/, async (r) => {
  const res = await r.fetch(); let t = await res.text(); const add = Object.entries(AL).map(([f, m]) => `{ from: 'prop.${f}', model: 'kit.${m}', variant: 0, scale: 1 },`).join('');
  const i = t.indexOf('[', t.indexOf('KIT_ALIASES')); if (i > 0) hit++; await r.fulfill({ response: res, body: t.slice(0, i + 1) + add + t.slice(i + 1) }); });
await p.goto(`${process.env.BASE}/?offline=${map}&test=1`, { waitUntil: 'domcontentloaded', timeout: 280000 });
await p.waitForFunction(() => window.__match && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { polling: 500 });
await p.addStyleTag({ content: '#hud,#pause,#crosshair,#countdown,#loading-screen,#toast,.toast{display:none!important}' });
await p.evaluate(() => { const m = window.__match; for (const c of m.slots) if (c && c.slot !== window.__cs.slot) Object.assign(c, { alive: false, respawnTick: 1e12 });
  const v = window.__cs.view, pc = v.camera; const pose = () => { const q = window.__pose; if (!q) return; pc.parent = null; pc.position.copyFrom(q.pos); pc.setTarget(q.target); pc.fov = 0.9; pc.computeWorldMatrix(true); for (const c of pc.getChildMeshes(false)) c.layerMask = 0; for (const a of v.avatars?.values() ?? []) { a.root.setEnabled(false); a.placeholder?.setEnabled(false); } }; v.scene.onBeforeRenderObservable.add(pose); const R = v.render.bind(v); v.render = () => { pose(); R(); }; });
for (const q of views) { const [n, e, t] = q.split(':'); const [E, T] = [e, t].map((x) => x.split(',').map(Number));
  await p.evaluate(async ([E, T]) => { const v = window.__cs.view, V = v.camera.position.constructor; window.__pose = { pos: new V(...E), target: new V(...T) }; const f0 = v.scene.getFrameId(), t0 = Date.now(); while ((v.scene.getFrameId() < f0 + 25 || !v.scene.isReady()) && Date.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 100)); }, [E, T]);
  await p.screenshot({ path: `${out}-${n}.png`, timeout: 200000 }); }
console.log(map, which, 'done', which === 'new' ? `aliases put in ${hit}` : ''); await b.close();
