// check.mjs <map> <eye x,y,z> <look x,y,z> <frames> <out dir> : BASE=<url> [CONTROL=1] [QUALITY=high]. A match on <map>, its pictures drawn by hand one after another with
// the clock held: movable casters (doors, gates, vehicles' parts) swing and rest by a fixed list; the draws of the main picture are left out but at the looks.
// At a look the picture is read, everything kept is thrown away, the same moment is drawn again and read: any difference is a shadow missing, doubled or late.
// Prints how many layers each picture drew afresh. CONTROL=1 stops the cache from ever mending a layer for a mover (the check must then find differences).
// BASE is a client served from this tree (vite or a finished build). Playwright and sharp are found from here.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const from = createRequire(import.meta.url), { chromium } = from('playwright');
const [map, eye, look, frames, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const t0 = Date.now(); const say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0), 's', ...a); let failed = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 450 } });
  await ctx.addInitScript((q) => { try { localStorage.setItem('tiletrigger.graphics', q); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.reduceFlashing', '1'); } catch { /* */ } }, process.env.QUALITY ?? 'high');
  const page = await ctx.newPage(); page.on('pageerror', (x) => { failed++; say('pageerror', x.message); });
  await page.goto(`${process.env.BASE}/?test=1&seed=1&god=1&offline=${map}&gamemode=core.tdm&bots=1&seats=1`, { timeout: 600000 });
  await page.waitForFunction(() => window.__cs?.view && window.__cs.local && window.__sim, null, { timeout: 1200000 });
  await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 1200000 }).catch(() => say('not prewarmed'));
  await page.waitForTimeout(6000); say('playing');
  const r = await page.evaluate(async ([eye, look, frames, control]) => {
    const v = window.__cs.view, sc = v.scene, engine = sc.getEngine(), cache = v.atmosphere.cache, gl = engine._gl;
    if (!cache) return { none: true };
    const real = sc.render.bind(sc); sc.render = () => {};
    const V3 = v.camera.position.constructor, E = new V3(...eye), L = new V3(...look);
    const now0 = performance.now(); performance.now = () => now0;
    // Main picture's draws left out but at the looks (the shadow map's are always real).
    let inMap = false, all = false, draws = 0, mapDraws = 0; const G = WebGL2RenderingContext.prototype;
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const does = G[f]; G[f] = function (...a) { draws++; if (inMap) mapDraws++; if (inMap || all) does.apply(this, a); }; }
    const map = v.atmosphere.shadows.getShadowMap();
    map.onBeforeBindObservable.add(() => { inMap = true; }, undefined, true); map.onAfterUnbindObservable.add(() => { inMap = false; });
    const aim = sc.onBeforeRenderObservable.add(() => { const cam = sc.activeCamera ?? v.camera; cam.parent = null; cam.position.copyFrom(E); cam.setTarget(L); });
    const px = () => { const w = engine.getRenderWidth(), h = engine.getRenderHeight(), a = new Uint8Array(w * h * 4); engine._bindUnboundFramebuffer?.(null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return { w, h, a }; };
    // (WebGL throws the picture away after compositing: read inside the same task, as here.)
    const watched = () => [...(cache.still.watched?.keys() ?? cache.still.keys())];
    for (let i = 0; i < 90; i++) real();
    // What can swing: the nodes that carry watched casters or their copies.
    const nodes = new Map();
    for (const m of watched()) for (const c of m.metadata?.stillCopies ?? (m.hasInstances ? m.instances : [m])) { const p = c.parent; if (p && !c.isDisposed() && c.isEnabled()) nodes.set(p.uniqueId, p); }
    const list = [...nodes.values()].map((n) => ({ n, name: n.name, d: V3.Distance(n.getAbsolutePosition(), E), y: n.position.y, ry: n.rotation.y, q: n.rotationQuaternion?.clone() ?? null })).sort((a, b) => a.d - b.d);
    let seed = 5; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
    if (control) { const w = cache.still; const watch = w.watch.bind(w); w.watch = () => { watch(); w.leaving.fill(0); w.coming.fill(false); }; }
    const perFrame = [], looks = [], busy = new Map(), dirs = [];
    let next = 40;
    for (let f = 0; f < frames; f++) {
      if (list.length && rnd() < 0.06) { const t = list[Math.floor(rnd() * Math.min(list.length, 24))]; if (!busy.has(t)) busy.set(t, { left: 10 + Math.floor(rnd() * 50), by: (rnd() < 0.5 ? -1 : 1) * 0.03 }); }
      for (const [t, b] of busy) { if (/(slide|gate|lift|portcullis)/.test(t.name)) t.n.position.y += b.by; else if (t.n.rotationQuaternion) t.n.addRotation(0, b.by, 0); else t.n.rotation.y += b.by; if (--b.left <= 0) busy.delete(t); }
      const isLook = f === next; all = isLook; draws = mapDraws = 0;
      real();
      perFrame.push([cache.redraw.map((x, i) => (x ? i : -1)).filter((i) => i >= 0).join(''), mapDraws]);
      if (isLook) {
        const a = px(), late = cache.still.leaving ? [...cache.still.leaving] : null, coming = cache.still.coming ? [...cache.still.coming] : null;
        // The same moment, with nothing kept.
        cache.invalidate(); all = true; real(); const b = px(); all = false;
        let n = 0, most = 0; const d = new Uint8Array(a.w * a.h);
        for (let i = 0; i < d.length; i++) { const k = Math.max(Math.abs(a.a[4 * i] - b.a[4 * i]), Math.abs(a.a[4 * i + 1] - b.a[4 * i + 1]), Math.abs(a.a[4 * i + 2] - b.a[4 * i + 2])); d[i] = k; if (k > 3) n++; most = Math.max(most, k); }
        looks.push({ f, n, most, late, coming, busy: busy.size });
        if (looks.length <= 2 || (n && dirs.length < 6)) dirs.push({ f, w: a.w, h: a.h, a: btoa(Array.from(a.a, (x) => String.fromCharCode(x)).join('')), b: btoa(Array.from(b.a, (x) => String.fromCharCode(x)).join('')) });
        next = f + 3 + Math.floor(rnd() * 100);
      }
      if (f % 20 === 19) await new Promise((r) => setTimeout(r, 0));
    }
    sc.onBeforeRenderObservable.remove(aim); sc.render = real;
    return { nodes: list.slice(0, 40).map((t) => `${t.name} ${t.d.toFixed(0)} m`), count: list.length, watched: watched().length, perFrame, looks, dirs, stats: cache.stats };
  }, [eye.split(',').map(Number), look.split(',').map(Number), +frames, !!process.env.CONTROL]);
  if (r.none) throw new Error('no cache on this page');
  say(`${r.watched} watched casters on ${r.count} nodes; nearest: ${r.nodes.slice(0, 14).join(', ')}`);
  const per = {}; for (const [k] of r.perFrame) per[k.length] = (per[k.length] ?? 0) + 1;
  const drawn = (k) => { const v = r.perFrame.filter(([l]) => l.length === k).map(([, n]) => n).sort((a, b) => a - b); return v.length ? `${v[v.length >> 1]} (most ${v.at(-1)})` : '-'; };
  say(`layers drawn afresh a picture: ${Object.entries(per).map(([k, n]) => `${k}: ${n} pictures, shadow draws ${drawn(+k)}`).join('; ')}`);
  say(`looks: ${r.looks.length}; different: ${r.looks.filter((l) => l.n).length}; ${r.looks.map((l) => `${l.f}:${l.n}/${l.most}${l.late?.some((x) => x) ? ' late' : ''}`).join(' ')}`);
  say('stats', JSON.stringify(r.stats));
  let sharp = null; try { sharp = from('sharp'); } catch { say('no sharp here: no pictures written'); }
  for (const d of r.dirs) for (const k of ['a', 'b']) if (sharp) await sharp(Buffer.from(d[k], 'base64'), { raw: { width: d.w, height: d.h, channels: 4 } }).flip().removeAlpha().png().toFile(`${out}/${d.f}-${k === 'a' ? 'kept' : 'afresh'}.png`);
  writeFileSync(`${out}/result.json`, JSON.stringify({ ...r, dirs: undefined }));
} catch (e) { failed++; say('failed:', e.message.slice(0, 600)); } finally { await browser.close(); }
process.exitCode = failed ? 1 : 0;
