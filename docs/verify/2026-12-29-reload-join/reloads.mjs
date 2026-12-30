// node shots.mjs <base> <out dir>: reloads stepped frame by frame on both halves; pictures at given ticks and a log of each frame.
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
import { installFrameClock } from '/home/user/wt-last/e2e/frameClock.mjs';
const { chromium } = createRequire('/home/user/wt-last/package.json')('playwright');
const [base, out] = process.argv.slice(2);
const FIRE = 2, RELOAD = 4, SPRINT = 128, MELEE = 2048, USE = 16;
const C = [
  ['rifle-empty', 'core.rifle', 0, [28, 60, 72, 76, 92, 107]],
  ['pair', 'core.pistol', 5, [14, 32, 40, 60, 80, 86], null, true],
  ['shotgun', 'core.shotgun', 3, [16, 24, 31, 40, 70, 78]],
  ['spin', 'core.lmg', 20, [40, 110, 176, 192, 208, 211]],
  ['rifle-sprint-off', 'core.rifle', 0, [40, 44, 60], [42, { buttons: SPRINT, forward: 1 }, 12]],
  ['rifle-swap-off', 'core.rifle', 0, [40, 44, 60], [42, 'swap']],
  ['shotgun-fire-off', 'core.shotgun', 3, [34, 40, 60], [36, { buttons: FIRE }]],
  ['pair-swap-off', 'core.pistol', 5, [20, 26, 60], [22, 'swap', 1, 'Digit4'], true],
];
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const log = [];
for (const seats of (process.env.SEATS ?? '1,2').split(',').map(Number)) {
  const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }); await ctx.addInitScript(installFrameClock);
  await ctx.addInitScript(() => { localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('tiletrigger.autoReload', '0'); localStorage.setItem('cs.autoReload', '0'); const st = (self.__nd = { on: false }); for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const o = WebGL2RenderingContext.prototype[n]; WebGL2RenderingContext.prototype[n] = function (...a) { if (!st.on) return o.apply(this, a); }; } });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)));
  await page.goto(`${base}/?test=1&god=1&name=Tester&offline=${process.env.MAP ?? 'mercy_ward'}&bots=0&akimbo=1${seats > 1 ? `&seats=${seats}` : ''}`);
  await page.waitForFunction((n) => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && (window.__couch?.seats?.length ?? 0) >= n - 1 && window.__give, seats);
  await page.evaluate(() => window.__cs.input.setTouchEngaged(true)); await page.waitForTimeout(4000);
  await page.evaluate((seats) => {
    window.__L = () => [window.__cs.local, ...(window.__couch?.seats ?? []).map((s) => s.seat.local)]; window.__H = () => [window.__cs.hud, ...(window.__couch?.seats ?? []).map((s) => s.seat.hud)];
    const audio = window.__cs.sfx?.audio ?? window.__cs.audio; if (audio?.play) { const o = audio.play.bind(audio); window.__heard = []; audio.play = (id, ...r) => { if (/^reload|foley.25|pump/.test(id)) __heard.push(id); return o(id, ...r); }; }
  }, seats);
  for (const [name, id, mag, at, cut, pair] of C.filter((c) => !process.env.ONLY || process.env.ONLY.split(',').includes(c[0]))) {
    // Both players hold it: the same gun, the second player's reload starting 20 ticks later.
    await page.evaluate(() => { __nd.on = false; window.__frameClock.frozen && window.__frameClock.resume(); });
    const ok = await page.evaluate(async ([id, mag, pair]) => {
      window.__give(id); const until = async (f) => { const t = performance.now(); while (!f() && performance.now() - t < 15000) await new Promise((r) => setTimeout(r, 50)); return f(); };
      await until(() => __cs.local.weapon?.id === id);
      const code = __cs.local.held;
      const r = await window.__sim.eval(((m, me, [code, mag, pair]) => { const w = me.weapons.get(code); if (!w) return 'none'; for (const c of m.combatants()) if (c === me || c.human || !c.bot) { let x = c.weapons.get(code); if (!x) c.weapons.set(code, (x = { def: w.def, mag: 0, reserve: 0, alt: 0 })); x.mag = mag; x.reserve = 60; x.unchambered = false; c.current = code; c.raiseTicks = 0; c.reload = null; c.reloadTicks = 0; if (pair) { m.makePair(c, x, 2); c.fireCooldown2 = 0; } } return 'ok'; }).toString(), [code, mag, pair]);
      await until(() => __L().every((l) => l.held === code && l.inventory.get(code)?.[0] === mag && !l.raiseTicks && !l.reloadTicks)); await new Promise((r) => setTimeout(r, 2500));
      return [r, __L().map((l) => [l.weapon?.id, l.inventory.get(l.held), l.reloadTicks])];
    }, [id, mag, pair]);
    console.log(seats, name, JSON.stringify(ok));
    await page.evaluate(() => { __frameClock.freeze(); for (let i = 0; i < 4; i++) __frameClock.step(1000 / 60); window.__heard && (__heard.length = 0); });
    let shot = 0; const end = Math.max(...at) + 14;
    for (let f = 0; f <= end; f++) {
      if (cut?.[1] === 'swap' && f === cut[0]) await page.keyboard.press(cut[3] ?? 'Digit1');
      const s = await page.evaluate(([f, cut, reload, seats, draw]) => {
        __nd.on = !draw;
        const c = cut && f >= cut[0] && f < cut[0] + (cut[2] ?? 1) ? cut[1] : null;
        window.__autoInput = f === 0 ? { buttons: reload } : c && c !== 'swap' ? c : { buttons: 0 };
        if (seats > 1) window.__autoInput1 = f === 20 ? { buttons: reload } : { buttons: 0 };
        const bad = __frameClock.step(1000 / 60);
        const h = window.__heard?.splice(0) ?? [];
        return { f, bad, h, v: __L().map((l, i) => { const H = __H()[i], v = __cs.view, bar = H.part ? H.part('reload-bar') : null; const sv = v.seats?.[i] ?? v.seat; const m = sv?.reloadMotion; return { id: l.weapon?.id, t: l.reload?.t ?? null, inv: l.inventory.get(l.held)?.slice(0, 2), txt: H.part('ammo-count').textContent + '/' + H.part('ammo-reserve').textContent, bar: bar && !bar.hidden ? bar.querySelector('i').style.transform : '-', act: m?.active, carry: (() => { const g = sv?.reloadOn; const c = g?.getChildMeshes(false).find((x) => /^carried_/.test(x.name) && x.isEnabled()); if (!c) return null; c.computeWorldMatrix(true); const cam = window.__cs.view.camera, p = c.getAbsolutePosition(), e = window.__cs.view.scene.getEngine(); const t = c.getWorldMatrix().getTranslation().constructor.Project(p, p.constructor && c.getWorldMatrix().constructor.Identity(), window.__cs.view.scene.getTransformMatrix(), { toGlobal: () => ({ x: 0, y: 0, width: 960, height: 540 }) , x: 0, y: 0, width: 960, height: 540 }); return [c.name, c.isReady(true), Math.round(t.x), Math.round(t.y), +t.z.toFixed(4), c.isVisible, c.layerMask]; })(), magOut: m?.pose.magOut, away: m && +m.pose.away.toFixed(2), hand: m && m.pose.hand.map((x) => +x.toFixed(3)), down: m && +m.pose.mag.toFixed(3) }; }) };
      }, [f, cut, RELOAD, seats, at.includes(f)]);
      log.push({ seats, name, ...s }); if (s.bad?.length) console.log('BAD', s.bad[0]);
      if (process.env.PICK && ((name === 'shotgun' && f === 31) || (name === 'shotgun-fire-off' && f === 60))) {
        const [X, Y] = f === 31 ? [440, 530] : [425, 470];
        const names = await page.evaluate(() => { window.__ms = __cs.view.scene.meshes.filter((m) => m.isVisible && m.isEnabled() && m.getTotalVertices() > 0 && !/map_|backdrop|level/.test(m.name) && __cs.view.scene.getActiveMeshes().data.includes(m)); return __ms.map((m) => [m.name, m.parent?.name, m.material?.name, !!m.skeleton, m.getAbsolutePosition().subtract(__cs.view.camera.globalPosition).length().toFixed(2)].join(' | ')); });
        const px = async () => { const p = await page.screenshot({ clip: { x: X, y: Y, width: 1, height: 1 } }); return p.toString('base64'); };
        const draw = (from, to, v) => page.evaluate(([a, b, v]) => { __nd.on = false; for (let i = a; i < b; i++) __ms[i].isVisible = v; __cs.view.scene.render(); }, [from, to, v]);
        await draw(0, 0, true); const was = await px(); let a = 0, z = names.length; await draw(a, z, false); console.log('PICK', name, names.length, 'all hidden changes it', (await px()) !== was); await draw(a, z, true);
        while (z - a > 1) { const mid = (a + z) >> 1; await draw(a, mid, false); const ch = (await px()) !== was; await draw(a, mid, true); if (ch) z = mid; else a = mid; }
        await draw(a, z, false); console.log('PICK is', names[a], (await px()) !== was); await draw(a, z, true);
      }
      if (at.includes(f)) await page.screenshot({ path: `${out}/${seats}-${name}-${String(f).padStart(3, '0')}.png`, timeout: 120000 });
    }
  }
  await ctx.close();
}
writeFileSync(`${out}/log${process.env.TAG ?? ''}.json`, JSON.stringify(log)); await b.close();
