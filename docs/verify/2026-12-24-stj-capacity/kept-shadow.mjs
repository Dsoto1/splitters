// When the sun's kept shadow is made afresh, what set it off, and what that one picture costs beside its neighbours. gate-starts.mjs puts `watch` into its
// page (KEPT=600: so many pictures a start, after STAND's). It hooks the game's own ShadowCache (packages/client/src/game/shadowCache.ts) and changes nothing in it.
// Draw calls are empty while it watches: `ms` is the page's own time for the picture, not the graphics chip's. At the end the redraw is asked for at every eighth picture,
// REAL times with the calls empty and REAL times drawn by software, waited out with a pixel read back.
//   node kept-shadow.mjs <gate-starts' out.json> …   prints the table

/** In the page. */
export async function watch([pictures, real]) {
  const view = window.__cs.view, sc = view.scene, engine = sc.getEngine(), cache = view.atmosphere.cache, calls = engine._drawCalls, count = calls.addCount, out = [];
  if (!cache) return { none: true };
  let n = 0, why = [], tris = 0;
  calls.addCount = (v, f) => { n += v; return count.call(calls, v, f); };
  const name = (m) => { const up = []; for (let p = m; p && up.length < 4; p = p.parent) up.push(p.name.replace(/[0-9]+/g, '#')); return up.join(' < '); };
  const watchStill = cache.watchStill, invalidate = cache.invalidate, moved = cache.moved;
  cache.watchStill = function () {
    const was = new Map([...this.still].map(([m, r]) => [m, r.cached]));
    watchStill.call(this);
    for (const [m, r] of this.still) if (was.has(m) && was.get(m) !== r.cached) why.push(`${r.cached ? 'came to rest' : !m.isEnabled() || !m.isVisible ? 'hidden' : 'moved'}: ${name(m)}`);
    for (const [m, c] of was) if (c && !this.still.has(m)) why.push(`gone: ${name(m)}`);
  };
  cache.invalidate = function () { why.push('told: the still casters changed'); return invalidate.call(this); };
  cache.moved = function () { why.push('told: the box moved'); return moved.call(this); };
  const render = sc.render, own = Object.hasOwn(sc, 'render');
  sc.render = function (...a) {
    n = 0; why = [];
    const before = { ...cache.stats }, drawn = cache.states.map((s) => s?.drawn), t = performance.now();
    render.apply(this, a);
    const ms = performance.now() - t, frame = cache.frame;
    out.push({ at: t, ms, draws: n, layers: cache.redraw.map((r, i) => (r ? i : -1)).filter((i) => i >= 0), missed: cache.stats.missed - before.missed, turns: cache.stats.turns - before.turns, age: cache.redraw.map((r, i) => (r ? frame - (drawn[i] ?? frame) : 0)).filter(Boolean), why });
  };
  const until = async (k) => { while (out.length < k) await new Promise((r) => setTimeout(r, 50)); };
  const t0 = performance.now();
  while (out.length < pictures && performance.now() - t0 < 400000) await new Promise((r) => setTimeout(r, 50));
  const seen = out.splice(0), took = performance.now() - t0;
  // Asked for by hand: a redraw at every eighth picture, beside the pictures before and after it.
  const asked = {}, gl = engine._gl, px = new Uint8Array(4);
  for (const kind of ['empty', 'drawn']) {
    window.__empty = kind === 'empty';
    out.length = 0;
    const by = sc.onBeforeRenderObservable.add(() => { if (out.length % 8 === 4) { invalidate.call(cache); why.push('asked'); } });
    const end = kind === 'drawn' ? sc.onAfterRenderObservable.add(() => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)) : null;
    await until(8 * real);
    sc.onBeforeRenderObservable.remove(by);
    if (end) sc.onAfterRenderObservable.remove(end);
    asked[kind] = out.splice(0);
  }
  sc.render = render; calls.addCount = count; cache.watchStill = watchStill; cache.invalidate = invalidate; cache.moved = moved;
  if (!own) delete sc.render;
  window.__empty = false;
  return { took, seen, asked, every: 240 };
}

if (process.argv[1]?.endsWith('kept-shadow.mjs')) {
  const { readFileSync } = await import('node:fs');
  const mid = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
  for (const f of process.argv.slice(2)) for (const [build, rows] of Object.entries(JSON.parse(readFileSync(f, 'utf8')))) for (const r of rows) {
    const k = r.kept;
    if (!k?.seen) continue;
    const again = k.seen.map((x, i) => [x, i]).filter(([x]) => x.layers.length), whys = {};
    for (const [x] of again) {
      const w = x.why.length ? x.why.map((s) => s.slice(0, 110)) : [x.age.some((a) => a >= k.every) ? `the ${k.every} pictures` : x.turns ? 'the sun turned' : 'its square moved, or a caster was not ready'];
      for (const s of new Set(w)) whys[s] = (whys[s] ?? 0) + 1;
    }
    const near = (key) => again.map(([x, i]) => [x[key], mid(k.seen.slice(Math.max(0, i - 4), i + 5).filter((y) => !y.layers.length).map((y) => y[key]))]).filter(([, b]) => b !== undefined);
    const gap = (key) => { const v = near(key); return v.length ? `${mid(v.map(([a]) => a)).toFixed(1)} beside ${mid(v.map(([, b]) => b)).toFixed(1)}` : '-'; };
    const plain = k.seen.filter((x) => !x.layers.length);
    console.log(`${build} ${r.id}: ${k.seen.length} pictures in ${(k.took / 1000).toFixed(0)} s, ${again.length} made afresh (${again.map(([x, i]) => i + (x.layers.length === 1 ? 'a' : '')).join(' ')}; a: one cascade alone); other pictures ${mid(plain.map((x) => x.draws))} draws (${Math.min(...plain.map((x) => x.draws))} to ${Math.max(...plain.map((x) => x.draws))}), over 650: ${plain.filter((x) => x.draws > 650).length} of them and ${again.filter(([x]) => x.draws > 650).length} afresh; draws ${gap('draws')}; page ${gap('ms')} ms`);
    for (const [w, c] of Object.entries(whys).sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`    ${c} x ${w}`);
    for (const [kind, v] of Object.entries(k.asked)) console.log(`    asked for, ${kind}: ${mid(v.filter((x) => x.why.includes('asked')).map((x) => x.ms)).toFixed(1)} ms beside ${mid(v.filter((x) => !x.layers.length).map((x) => x.ms)).toFixed(1)}`);
  }
}
