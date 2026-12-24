// SPLIT-EDGE-SHADE: the same frozen frame drawn with the edge measured as before and as now, every seat at the same spot looking the same way,
// beside one player's page of a view's size. Bodies, guns and HUD left out so that only the picture is compared.
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const { chromium } = createRequire('/home/user/splitters/package.json')('playwright');
const [url, dir] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const SPOTS = { dark: [[-32.08, 0.1, 61.2], Number(process.env.YAW_IN ?? 1.57)] };
const pages = JSON.parse(process.env.PAGES);
for (const g of (process.env.G ?? 'low,medium,high').split(',')) for (const [n, w, h] of pages) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript((g) => { localStorage.setItem('tiletrigger.graphics', g); const pads = [0, 1, 2].map((i) => ({ id: 'pad' + i, index: i, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) })); navigator.getGamepads = () => [...pads, null]; }, g);
  await p.goto(`${url}/?test=1&god=1&name=Tester&offline=st_johns&gamemode=core.tdm&bots=0${n > 1 ? `&seats=${n}` : ''}`);
  await p.waitForFunction((n) => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && (n < 2 || (window.__couch?.seats?.length === n - 1 && window.__couch.seats.every((s) => s.slot >= 0 && s.seat.local?.alive))), n, { timeout: 300000 });
  await p.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 300000 }).catch(() => console.log(g, n, 'not prewarmed'));
  await p.addStyleTag({ content: '#hud, .hud-seat { visibility: hidden !important }' });
  await p.evaluate(() => { const v = window.__cs.view; v.scene.onBeforeActiveMeshesEvaluationObservable.add(() => { for (const a of v.avatars.values()) a.root.setEnabled(false); for (const s of v.seats) s.viewRoot.setEnabled(false); }); });
  for (const [spot, [at, yaw]] of Object.entries(SPOTS)) {
    await p.evaluate(([at]) => window.__sim.eval(`(m, me, at) => { clearInterval(globalThis.__pin); globalThis.__pin = setInterval(() => { for (const c of m.combatants()) if (c.kind === 'human') c.move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: true }; }, 4); }`, at), [at]);
    const end = Date.now() + 12000;
    while (Date.now() < end) { await p.evaluate(([yaw]) => { Object.assign(window.__cs.input, { yaw, pitch: 0 }); for (const s of window.__couch?.seats ?? []) Object.assign(s.seat.input, { yaw, pitch: 0 }); }, [yaw]); await new Promise((r) => setTimeout(r, 300)); }
    const r = await p.evaluate(([at, yaw, FOV]) => {
      const v = window.__cs.view, s = v.scene, ip = s.imageProcessingConfiguration, c = s.getEngine().getRenderingCanvas(); const F = ['outputTextureWidth', 'outputTextureHeight', 'vignetteCenterX', 'vignetteCenterY'];
      const programs = () => Object.keys(s.getEngine()._compiledEffects ?? {}).length;
      const realNow = Date.now, T0 = performance.now(), D0 = Date.now(), en = s.getEngine(); performance.now = () => T0; Date.now = () => D0; en.getDeltaTime = () => 0; s.animationsEnabled = false;
      const clouds = s.meshes.filter((m) => /cloud/i.test(m.name) || /cloud/i.test(m.material?.name ?? '')).map((m) => [m.name, m.isEnabled(), m.isVisible, m.visibility, m.layerMask, m.renderingGroupId, m.position.asArray().map(Math.round)]);
      const shot = () => { s.render(); return c.toDataURL('image/png'); };
      const cams = () => v.seats.map((q) => { const m = q.camera; m.computeWorldMatrix(true); return [...m.globalPosition.asArray(), ...m.getForwardRay().direction.asArray(), m.fov].map((x) => +x.toFixed(4)); });
      const steady = () => { shot(); shot(); shot(); const a = shot(); return [a, a === shot()]; };
      const eyes = cams(); const [asIs, st0] = steady();
      // Every camera at one pose (the pinned place, a standing eye's height, level), for this frozen frame.
      for (const q of v.seats) { const m = q.camera; m.parent = null; m.position.set(at[0], at[1] + 1.52, at[2]); if (m.rotationQuaternion) m.rotationQuaternion = null; m.rotation.set(0, yaw, 0); m.fov = FOV; }
      const [level, st1] = steady(); const eyes2 = cams();
      const w0 = ip.vignetteWeight; ip.vignetteWeight = 0; const [noEdge, st2] = steady(); ip.vignetteWeight = w0;
      delete performance.now; Date.now = realNow; delete en.getDeltaTime; s.animationsEnabled = true; return { asIs, level, noEdge, steady: [st0, st1, st2], eyes, eyes2, w0, vign: ip.vignetteEnabled, size: [c.width, c.height] };
    }, [at, yaw, (w === 1280 && h === 360) || n === 2 ? 0.9673 : 1.35]);
    for (const k of ['asIs', 'level', 'noEdge']) writeFileSync(`${dir}/${g}-${n}-${w}x${h}-${spot}-${k}.png`, Buffer.from(r[k].split(',')[1], 'base64'));
    delete r.asIs; delete r.level; delete r.noEdge; console.log(new Date().toISOString().slice(11, 19), g, n, `${w}x${h}`, spot, JSON.stringify(r), 'errors', errs.length, errs[0] ?? '');
  }
  await ctx.close();
}
await b.close();
