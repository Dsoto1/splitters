// node hunt.cjs <dist> <out> <map> <bots> <seconds> <preset> <kill every ms>: a team deathmatch, bots killed as they run; every held gun still shown whose holder is dead.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [dist, out, map, bots, secs, preset = 'low', every = '1200', late = '0', query = '', bodies = '', gun = 'core.rifle'] = process.argv.slice(2);
const T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let f = path.join(dist, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' }), r.end(b))); });
srv.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.addInitScript(([map, bots, preset, bodies]) => { localStorage.setItem('tiletrigger.graphics', preset); localStorage.setItem('tiletrigger.sim', 'main'); if (bodies) localStorage.setItem('cs.bodies', bodies); localStorage.setItem('cs.arcade', JSON.stringify({ map, mode: 'core.tdm', bots: +bots, skill: 'normal', scoreLimit: 5000, minutes: 240 })); }, [map, bots, preset, bodies]);
    if (+late) await p.route(/\.(glb|gltf|bin|ktx2)(\?|$)/, async (r) => { await new Promise((k) => setTimeout(k, Math.random() * +late)); await r.continue().catch(() => {}); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/?test=1&name=Tester${query}`);
    await p.waitForSelector('#nav-play', { timeout: 90000 }); await p.click('#nav-play'); await p.waitForTimeout(3000); await p.click('#arcade-start');
    await p.waitForFunction((m) => window.__cs?.phase?.() === 'playing' && window.__cs.map === m && !!window.__match, map, { timeout: 240000 });
    console.log('in the match', new Date().toISOString().slice(11, 19));
    const cdp = await p.context().newCDPSession(p);
    await p.evaluate(([every, gun, creatures]) => {
      const v = window.__cs.view, sc = v.scene, M = window.__match; const H = (window.__hunt = { frames: 0, kills: 0, strays: [], seen: new Map(), max: 0, guns: 0 });
      const list = () => M.combatants();
      H.list = list;
      const arm = () => { for (const x of M.combatants()) if (x.slot !== window.__cs.slot && x.hand !== gun) { x.hand = gun; if (x.alive) M.holdOnSpawn(x, gun); } }; arm(); H.timers = [setInterval(arm, 500)];
      // CREATURES=n: n bots wear a creature's skin (fall.cjs), given again as they come back.
      const kinds = ['cyclops', 'oculus', 'zombie', 'imp'], some = M.combatants().filter((c) => c.slot !== window.__cs.slot).slice(0, creatures); const dress = () => some.forEach((t, i) => { const look = 'npc:' + kinds[i % 4]; if (t.look !== look) { t.look = look; M.pendingEvents.push({ e: 'rl', a: 'swap', s: t.slot, l: look }); } }); if (creatures) { dress(); H.timers.push(setInterval(dress, 500)); }
      H.ft = []; let last = 0; H.obs0 = sc.onBeforeRenderObservable.add(() => { const t = performance.now(); if (last) H.ft.push(t - last); last = t; });
      H.timers.push(setInterval(() => { const c = list().filter((x) => x.alive && x.slot !== window.__cs.slot); if (!c.length) return; const run = c.filter((x) => { const s = x.state?.vel ?? x.body?.vel ?? x.vel; return s && Math.hypot(s.x, s.z) > 3; }); const w = (run.length ? run : c)[(Math.random() * (run.length || c.length)) | 0]; const k = c.find((x) => x.faction !== w.faction) ?? null; try { M.kill(w, k, 'core.rifle'); H.kills++; } catch (e) { H.err = String(e); } }, every));
      H.obs = sc.onAfterRenderObservable.add(() => {
        H.act = new Set(); { const a = sc.getActiveMeshes(); for (let i = 0; i < a.length; i++) H.act.add(a.data[i]); } H.draws = sc.getEngine()._drawCalls?.current ?? null; H.frames++; const now = performance.now(); const live = new Set(); for (const a of v.avatars.values()) if (a.alive !== false && a.wasAlive !== false) live.add(a.root);
        let n = 0, guns = 0; const nowOn = new Set();
        for (const t of sc.transformNodes) {
          if (!/^(held|held2|shield)_/.test(t.name) || t.isDisposed()) continue; guns++;
          if (!t.isEnabled()) continue;
          let r = t; const chain = [t.name]; while (r.parent) { r = r.parent; chain.push(r.name); }
          if (live.has(r)) continue;
          n++; nowOn.add(t); let s = H.seen.get(t);
          if (!s) H.seen.set(t, (s = { t: now, f: H.frames }));
          if (!s.told && now - s.t > 1500 && H.frames - s.f >= 10) { s.told = 1; const q = t.getAbsolutePosition(); const c = v.corpses.find((x) => x.a.root === r), a = [...v.avatars.values()].find((x) => x.root === r); H.strays.push({ at: Math.round(now), kills: H.kills, name: t.name, chain, pos: [q.x, q.y, q.z].map((x) => +x.toFixed(2)), root: r.position ? [r.position.x, r.position.y, r.position.z].map((x) => +x.toFixed(2)) : null, corpse: c ? { slot: c.slot, age: Math.round(now - c.born), dead: c.a.anim?.dead, isWeapon: c.a.anim?.weapon === t, isNode: c.a.weaponNode === t, unplaced: c.a.anim?.unplaced, tier: c.a.ragdoll?.tier } : null, avatar: a ? { slot: a.slot, alive: a.alive, wasAlive: a.wasAlive, dead: a.anim?.dead, retired: a.retired } : null }); }
        }
        H.truth ??= new Map(); H.bare ??= {}; H.wrong ??= [];
        const by = new Map(list().map((c) => [c.slot, c])), on = new Set();
        { const a0 = sc.getActiveMeshes(); const per = new Map(); for (let i = 0; i < a0.length; i++) { let r = a0.data[i], g = 0; const sk = !!r.skeleton; while (r) { if (/^(held|held2)_/.test(r.name)) g = 1; if (!r.parent) break; r = r.parent; } const e = per.get(r) ?? { g: 0, b: 0 }; if (g) e.g++; else if (sk) e.b++; per.set(r, e); }
          for (const [slot, a] of v.avatars) { const e = per.get(a.root), c = by.get(slot);
            if (e?.g && !e.b) { const k = slot; (H.bareRun ??= new Map()).set(k, (H.bareRun.get(k) ?? 0) + 1); const q = H.bareRun.get(k); if (q === 4) H.wrong.push({ gunWithoutBody: slot, kills: H.kills, alive: c?.alive, look: c?.look, hiddenSelf: a.hiddenSelf, culled: a.culled, anim: a.anim?.constructor?.name, shown: a.shown }); } else H.bareRun?.delete(slot);
            if (c && !c.alive && a.anim?.weapon?.isEnabled?.() && a.root.isEnabled()) { on.add(slot); const t = H.truth.get(slot); if (!t) H.truth.set(slot, { t: now, f: H.frames }); else if (!t.told && now - t.t > 1500 && H.frames - t.f >= 10) { t.told = 1; H.wrong.push({ deadInTheMatch: slot, kills: H.kills, wasAlive: a.wasAlive, animDead: a.anim?.dead ?? a.anim?.isDead, look: c.look }); } } } }
        for (const k of [...H.truth.keys()]) if (!on.has(k)) H.truth.delete(k);
        const act = sc.getActiveMeshes(); H.drawn ??= {};
        for (let i = 0; i < act.length; i++) {
          const m = act.data[i]; let r = m, gun = null; while (r) { if (/^(held|held2)_/.test(r.name)) gun = r; if (!r.parent) break; r = r.parent; }
          if (!gun || live.has(r)) continue; const k = gun.name + ' under ' + r.name + (gun.isEnabled() ? '' : ' OFF'); (H.drawn[k] ??= { n: 0, first: H.frames }).n++; H.drawn[k].last = H.frames;
        }
        for (const t of [...H.seen.keys()]) if (!nowOn.has(t)) { const s = H.seen.get(t); if (s.told) H.strays.push({ gone: t.name, after: Math.round(now - s.t) }); H.seen.delete(t); }
        H.max = Math.max(H.max, n); H.guns = guns; H.now = n;
      });
    }, [+every, gun, +(process.env.CREATURES || 0)]);

    const census = async (label) => { await cdp.send('HeapProfiler.collectGarbage'); const { usedSize } = await cdp.send('Runtime.getHeapUsage');
      const c = await p.evaluate(() => { const v = window.__cs?.view, H = window.__hunt; if (!v?.scene || v.scene.isDisposed) return { gone: true }; const sc = v.scene, by = {}, stray = [];
        const inPool = new Set([...v.pooled.keys()].map((a) => a.ch.root)), body = new Set(v.corpses.map((x) => x.a.root)), live = new Set([...v.avatars.values()].map((a) => a.root)), pick = new Set([...v.pickups.values()].map((x) => x.root)), drop = new Set([...v.drops.values()].map((x) => x.root));
        const act = H.act ?? new Set();
        for (const t of sc.transformNodes) { if (!/^(held|held2)_/.test(t.name) || t.isDisposed()) continue; let q = t, who = 'unaccounted'; while (q) { if (live.has(q)) { who = 'hand'; break; } if (body.has(q)) { who = 'body'; break; } if (inPool.has(q)) { who = 'pool'; break; } if (!q.parent) break; q = q.parent; } const e = (by[who] ??= { all: 0, on: 0, drawn: 0 }); e.all++; if (t.isEnabled()) e.on++; if (t.getChildMeshes(false).some((m) => act.has(m))) e.drawn++; if (who === 'unaccounted') stray.push([t.name, q?.name ?? '-', t.isEnabled()]); }
        by.pickups = pick.size; by.drops = drop.size; const f = H.ft.splice(0).sort((a, b) => a - b);
        return { frames: H.frames, kills: H.kills, by, stray: stray.slice(0, 6), bodies: v.corpses.length, pooled: v.pooled.size, retiring: v.retiring?.size ?? v.retiring?.length, meshes: sc.meshes.length, nodes: sc.transformNodes.length, materials: sc.materials.length, geometries: sc.geometries.length, active: act.size, draws: H.draws, ms50: Math.round(f[f.length >> 1] ?? 0), ms95: Math.round(f[(f.length * 0.95) | 0] ?? 0), alive: H.list().filter((x) => x.alive).length }; }).catch((e) => ({ err: e.message.slice(0, 200) }));
      console.log('CENSUS', label, new Date().toISOString().slice(11, 19), 'heapMB', (usedSize / 1048576).toFixed(0), JSON.stringify(c)); };
    await census('start'); let nextC = 60;
    const t0 = Date.now(); let shot = 0;
    const KILLS = +(process.env.KILLS || 1e9); let done = 0, mid = 0; while (Date.now() - t0 < +secs * 1000 && done < KILLS) {
      await p.waitForTimeout(10000);
      const s = await p.evaluate(() => { const H = window.__hunt, v = window.__cs.view; return { frames: H.frames, kills: H.kills, err: H.err, now: H.now, max: H.max, guns: H.guns, strays: H.strays.splice(0), wrong: H.wrong?.splice(0) ?? [], drawn: Object.entries(H.drawn ?? {}).filter(([, d]) => d.last - d.first > 3).slice(0, 12), corpses: v.corpses.length, avatars: v.avatars.size, pooled: v.pooled.size, crowd: v.crowd, n: H.list().length }; });
      done = s.kills; const st = [...s.strays, ...s.wrong]; delete s.strays; delete s.wrong; if (done >= mid) { mid += Math.min(KILLS, 1e4) / 6; await census(Math.round((Date.now() - t0) / 1000) + ' s'); } for (const x of st) console.log('  STRAY', JSON.stringify(x));
      if (st.length && shot < 4) { await p.screenshot({ path: `${out}-${shot}.png` });
        // The stray itself, from 3 m, by a camera of its own for one picture.
        const near = st.find((x) => x.pos || x.deadInTheMatch !== undefined); if (near) { const d = await p.evaluate(async (x) => { const v = window.__cs.view, sc = v.scene, eng = sc.getEngine(); const a = x.deadInTheMatch !== undefined ? v.avatars.get(x.deadInTheMatch) : null; const at = x.pos ?? (() => { const q = a?.anim?.weapon?.getAbsolutePosition(); return q ? [q.x, q.y, q.z] : null; })(); if (!at) return null; const cam = v.camera, pos = cam.position.clone(), rot = cam.rotation.clone(); return new Promise((ok) => { let n = 0; const put = sc.onBeforeRenderObservable.add(() => { cam.position.set(at[0] + 2.2, at[1] + 0.8, at[2] + 2.2); cam.rotationQuaternion = null; cam.setTarget(new pos.constructor(at[0], at[1] - 0.4, at[2])); cam.computeWorldMatrix(true); }); const done = sc.onAfterRenderObservable.add(() => { if (++n < 4) return; sc.onBeforeRenderObservable.remove(put); sc.onAfterRenderObservable.remove(done); const u = eng.getRenderingCanvas().toDataURL('image/png'); cam.position.copyFrom(pos); cam.rotation.copyFrom(rot); ok(u); }); }); }, near); if (d) fs.writeFileSync(`${out}-${shot}-near.png`, Buffer.from(d.slice(22), 'base64')); } shot++; }
      if (Date.now() - t0 > (globalThis.saidAt ?? 0)) { globalThis.saidAt = Date.now() - t0 + 60000; console.log('at', Math.round((Date.now() - t0) / 1000), 's kills', s.kills, 'pictures', s.frames, 'strays now', s.now, 'most', s.max, 'bodies', s.corpses, 'avatars', s.avatars, s.err ?? ''); }
    }
    await p.evaluate(() => { window.__old = new WeakRef(window.__cs.view.scene); }); await census('before leaving'); await p.evaluate(() => { const H = window.__hunt; H.timers.forEach(clearInterval); window.__cs.view.scene.onAfterRenderObservable.remove(H.obs); window.__cs.view.scene.onBeforeRenderObservable.remove(H.obs0); delete window.__hunt; });
    const left = await p.evaluate(() => { const b = document.querySelector('#exitmatch'); return b ? b.id : null; }); console.log('leave button', left);
    if (left) { await p.evaluate((id) => document.getElementById(id).click(), left); await p.waitForTimeout(3000); const yes = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^(leave|leave game|yes)$/i.test(x.textContent.trim()) && x.offsetParent); b?.click(); return b?.textContent ?? null; }); console.log('confirm', yes);
      await p.waitForTimeout(20000); await cdp.send('HeapProfiler.collectGarbage'); const { usedSize } = await cdp.send('Runtime.getHeapUsage'); console.log('AT HOME heapMB', (usedSize / 1048576).toFixed(0), await p.evaluate(() => { const s = window.__old.deref(); return JSON.stringify({ oldScene: s ? (s.isDisposed ? 'disposed, still held' : 'NOT disposed') : 'collected', heldGunsLeft: s ? s.transformNodes.filter((t) => /^held2?_/.test(t.name)).length : 0, home: !!document.querySelector('#nav-play')?.offsetParent }); })); }
  } catch (e) { console.log('STOPPED', e.message); await p.screenshot({ path: `${out}-stop.png` }); }
  console.log('page errors', JSON.stringify(errors.slice(0, 5))); await b.close(); srv.close();
});
