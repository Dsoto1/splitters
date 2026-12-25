// spots-maps.mts <checkout> <out.json> <part>/<parts> [seconds 20] [map ids …]: on every map, are there places under a low ceiling where a bot finds no way back to its floor?
// Along every edge where the bots' floor ends, half a metre to two metres beyond it: a spot where a small or a standard body stands under a ceiling less than 4 m up, off that floor, with
// something solid between it and the nearest floor, no floor in plain sight (NavWorld.wayOnto) and nothing found by feeling round from 4 m up, as BotBrain.wayRound does. For each spot also:
// would the same search from 2 m up find a way? Then up to fifteen bots of each size are set down in such spots, spread over the map, and timed until they stand on their floor again.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const [tree, out, part = '1/1', secs = '20', ...only] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const [k, n] = part.split('/').map(Number) as [number, number], HZ = S.TICK_RATE, looks: Record<string, string[]> = { small: [], standard: [] }, scale: Record<string, number> = { small: 0, standard: 0 };
for (const l of S.LOOK_IDS ?? S.CORE_LOOKS ?? []) { const id = typeof l === 'string' ? l : l.id, z = S.lookStats(id, { sizes: true, stats: true }).size, s = z < 0.9 ? 'small' : z > 1.09 ? '' : 'standard'; if (s) { looks[s]!.push(id); scale[s] = Math.max(scale[s]!, z); } }
const ids = readdirSync(`${tree}/maps`).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((id) => !only.length || only.includes(id)), result: any[] = [], EACH = 15;
for (const [i, id] of ids.entries()) { if (i % n !== k - 1) continue; const t0 = Date.now();
  try {
    const r = S.loadMap(readFileSync(`${tree}/maps/${id}.json`, 'utf8')); if (!r.ok) throw new Error('does not load');
    const match = new M.Match(r.map, { ...S.rulesForMode(r.map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1, { propMeshes: readPropMesh }), dealer = new S.ProfileDealer(), nav = match.nav, ph = match.physics;
    for (let q = 0; q < 2 * EACH; q++) { const size = q < EACH ? 'small' : 'standard'; match.addBot(`bot${q}`, dealer.deal(null), S.BOT_DIFFICULTIES.normal, true, { look: looks[size]![q % looks[size]!.length] }); }
    for (let t = 0; t < HZ; t++) match.step();
    const down = { x: 0, y: -1, z: 0 }, up = { x: 0, y: 1, z: 0 }, clear = (a: any, b: any) => { const top = Math.max(a.y, b.y); for (const h of [0.5, 1.2]) if (!ph.lineOfSight({ x: a.x, y: top + h, z: a.z }, { x: b.x, y: top + h, z: b.z })) return false; return true; };
    const round = (me: any, low: boolean) => { for (const d of [3, 6, 9]) for (let q = 0; q < 12; q++) { const x = me.x + Math.sin((q * Math.PI) / 6) * d, z = me.z + Math.cos((q * Math.PI) / 6) * d; let from = me.y + 4, drop = ph.raycastWorld({ x, y: from, z }, down, 8); if (low && drop !== null && drop < 1.9) drop = ph.raycastWorld({ x, y: (from = me.y + 2), z }, down, 6);
      if (drop === null || drop < 1.9) continue; const via = { x, y: from - drop, z }; if (via.y - me.y > d * 0.85 || !clear(me, via)) continue; if (nav.nearestPoly(via, { x: 0.5, y: 1, z: 0.5 }) || nav.wayOnto(via, clear)) return true; } return false; };
    const g = nav.graph(), found: Record<string, any[]> = { small: [], standard: [] }, tried = new Set<string>(); let edges = 0;
    for (let p = 0; p < g.count; p++) { if (g.type[p] !== 0 || !g.open[p]) continue; const a = g.vstart[p], m = g.vstart[p + 1] - a, V = (j: number) => { const o = (a + (j % m)) * 3; return { x: g.vxyz[o]!, y: g.vxyz[o + 1]!, z: g.vxyz[o + 2]! }; }; let cx = 0, cz = 0; for (let j = 0; j < m; j++) { cx += V(j).x / m; cz += V(j).z / m; }
      for (let j = 0; j < m; j++) { if (!(g.open[p] & (1 << j))) continue; edges++; const u = V(j), v = V(j + 1), len = Math.hypot(v.x - u.x, v.z - u.z); if (len < 0.05) continue; let nx = (v.z - u.z) / len, nz = -(v.x - u.x) / len; if ((u.x - cx) * nx + (u.z - cz) * nz < 0) [nx, nz] = [-nx, -nz];
        for (let s = Math.min(0.25, len / 2); s < len; s += 0.6) for (const o of [0.5, 0.9, 1.3, 1.7, 2.1]) { const x = u.x + ((v.x - u.x) * s) / len + nx * o, z = u.z + ((v.z - u.z) * s) / len + nz * o, y0 = u.y + ((v.y - u.y) * s) / len, key = `${Math.round(x * 2.5)},${Math.round(y0)},${Math.round(z * 2.5)}`; if (tried.has(key)) continue; tried.add(key);
          const h = ph.raycastWorld({ x, y: y0 + 0.9, z }, down, 1.6); if (h === null || h < 0.2) continue; const me = { x, y: y0 + 0.9 - h + 0.02, z }; if (ph.raycastWorld({ x, y: me.y + 1, z }, up, 3) === null) continue;
          const near = nav.nearestPoly(me); if (!near || Math.hypot(near.point.x - x, near.point.z - z) < 0.3 || clear(me, near.point) || nav.wayOnto(me, clear)) continue; let asked: boolean[] | null = null;
          for (const size of ['small', 'standard']) { if (!ph.headroom(me, S.PLAYER.height * scale[size]!, S.PLAYER.radius * scale[size]! + 0.01)) continue; asked ??= [round(me, false), round(me, true)]; if (asked[0]) continue; found[size]!.push({ ...me, low: asked[1] }); } } } }
    const crew: any[] = match.combatants().filter((c: any) => c.bot), row: any = { id, edges, spots: { small: found.small!.length, standard: found.standard!.length }, low: { small: found.small!.filter((q) => q.low).length, standard: found.standard!.filter((q) => q.low).length }, tries: [] };
    for (const [w, size] of ['small', 'standard'].entries()) { const list: any[] = []; for (const gap of [12, 6, 3]) for (const q of found[size]!) if (list.length < EACH && list.every((l) => Math.hypot(l.x - q.x, l.z - q.z) + Math.abs(l.y - q.y) > gap)) list.push(q);
      list.forEach((q, j) => { const c = crew[w * EACH + j]; if (!c?.alive) return; c.move.pos = { x: q.x, y: q.y, z: q.z }; c.move.velY = 0; row.tries.push({ size, low: q.low, x: +q.x.toFixed(1), y: +q.y.toFixed(1), z: +q.z.toFixed(1), c, s: 0 }); }); }
    if (row.tries.length) for (let t = 1; t <= Number(secs) * HZ; t++) { match.step(); for (const q of row.tries) { if (q.how) continue; q.s = +(t / HZ).toFixed(2); const p = q.c.move.pos; if (!q.c.alive) q.how = 'killed'; else if (q.c.move.grounded) { const e = nav.closestPoint(p); if (e && Math.abs(e.y - p.y) < 1 && Math.hypot(e.x - p.x, e.z - p.z) < 0.3) q.how = 'out'; } } }
    for (const q of row.tries) { delete q.c; q.how ??= 'still in'; } result.push(row); match.destroy?.();
    console.log(`${id}: ${row.spots.small} / ${row.spots.standard} spots (${row.low.small} / ${row.low.standard} with a way felt for from 2 m); ${row.tries.length} set down, ${row.tries.filter((q: any) => q.s > 5 && q.how !== 'killed').length} longer than 5 s, ${row.tries.filter((q: any) => q.how === 'still in').length} still in; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } catch (e) { console.log(`${id}: ${(e as Error).message}`); result.push({ id, error: (e as Error).message }); }
  writeFileSync(out!, JSON.stringify(result)); }
process.exit(0);
