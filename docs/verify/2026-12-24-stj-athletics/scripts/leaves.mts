// leaves.mts <checkout> <map.json> <out.json> [seconds 20] [part/parts 1/1]: which open door leaves of a map can hold a bot, and for how long?
// For every open door leaf and each of the three bodies: is there a spot beside it where the body fits, that is off the bots' floor, whose nearest floor lies behind this very leaf
// and from which no floor is in plain sight (NavWorld.wayOnto finds none)? From there a bot's route begins on the other side of the leaf. Then one bot of that size is set down in the
// widest such spot of each leaf, thirty to a match, and timed until it stands on the bots' floor again.
import { readFileSync, writeFileSync } from 'node:fs';
const [tree, file, out, secs = '20', part = '1/1'] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const text = readFileSync(file!, 'utf8'), map = S.loadMap(text).map, HZ = S.TICK_RATE, [k, n] = part.split('/').map(Number) as [number, number];
const make = () => new M.Match(map, { ...S.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1, { propMeshes: readPropMesh });
const looks: Record<string, string[]> = { small: [], standard: [], large: [] }, scale: Record<string, number> = {};
for (const l of S.LOOK_IDS ?? S.CORE_LOOKS ?? []) { const id = typeof l === 'string' ? l : l.id, z = S.lookStats(id, { sizes: true, stats: true }).size, s = z < 0.9 ? 'small' : z > 1.09 ? 'large' : 'standard'; looks[s]!.push(id); scale[s] = Math.max(scale[s] ?? 0, z); }
const leaves = map.entities.filter((e: any) => e.kind === 'prop' && /^kit\.door\..*open/.test(e.model)), at = new Map<string, any[]>();
for (const b of [...S.propBoxes(map), ...S.propBoxes(map, true)]) (at.get(b.sourceId) ?? at.set(b.sourceId, []).get(b.sourceId)!).push(S.boxBounds(b));
const m0 = make(); m0.step(); const ph = m0.physics, nav = m0.nav, seen: any[] = [];
const clear = (a: any, b: any) => { const top = Math.max(a.y, b.y); for (const h of [0.5, 1.2]) if (!ph.lineOfSight({ x: a.x, y: top + h, z: a.z }, { x: b.x, y: top + h, z: b.z })) return false; return true; };
/** Whether the line from a to b passes through the box, seen from above. */
const through = (B: any, a: any, b: any) => { let t0 = 0, t1 = 1; for (const i of [0, 2] as const) { const p = i ? a.z : a.x, d = (i ? b.z : b.x) - p; if (Math.abs(d) < 1e-9) { if (p < B.min[i] || p > B.max[i]) return false; continue; } const u = (B.min[i] - p) / d, v = (B.max[i] - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t0 <= t1; };
for (const e of leaves) for (const B of at.get(e.id) ?? []) for (const size of ['small', 'standard', 'large']) {
  const R = S.PLAYER.radius * scale[size]!, H = S.PLAYER.height * scale[size]!, y = B.min[1]; if (B.max[1] - y < 1.5) continue;
  let best: any = null, count = 0;
  for (let x = B.min[0] - 1.1; x <= B.max[0] + 1.1; x += 0.05) for (let z = B.min[2] - 1.1; z <= B.max[2] + 1.1; z += 0.05) {
    const p = { x, y: y + 0.02, z }; if (!ph.headroom(p, H, R + 0.005)) continue;
    const near = nav.nearestPoly(p); if (!near || Math.hypot(near.point.x - x, near.point.z - z) < 0.3 || !through(B, p, near.point) || clear(p, near.point) || nav.wayOnto(p, clear)) continue;
    count++; let room = 0; while (room < 0.4 && ph.headroom(p, H, R + 0.005 + room + 0.05)) room += 0.05; const mid = Math.hypot(x - (B.min[0] + B.max[0]) / 2, z - (B.min[2] + B.max[2]) / 2); if (!best || room > best.room + 1e-6 || (Math.abs(room - best.room) < 1e-6 && mid < best.mid)) best = { x, z, room, mid };
  }
  if (best && count >= 8) seen.push({ leaf: e.id, model: e.model, size, y, x: best.x, z: best.z, m2: count / 400 });
}
m0.destroy?.();
const result: any[] = [];
for (const size of ['small', 'standard', 'large']) { const of = seen.filter((p) => p.size === size);
  for (let i = 0, j = 0; i < of.length; i += 30, j++) { if (j % n !== k - 1) continue; const job = of.slice(i, i + 30), match = make(), dealer = new S.ProfileDealer();
    job.forEach((_, q) => match.addBot(`bot${q}`, dealer.deal(null), S.BOT_DIFFICULTIES.normal, true, { look: looks[size]![q % looks[size]!.length] })); for (let t = 0; t < HZ; t++) match.step();
    const crew: any[] = match.combatants().filter((c: any) => c.bot), off = (c: any) => { const q = match.nav.closestPoint(c.move.pos); return q && Math.abs(q.y - c.move.pos.y) < 1 ? Math.hypot(q.x - c.move.pos.x, q.z - c.move.pos.z) : 9; };
    crew.forEach((c, q) => { const p = job[q]!; if (!c.alive) { p.how = 'dead before'; return; } c.move.pos = { x: p.x, y: p.y + 0.05, z: p.z }; c.move.velY = 0; });
    for (let t = 1; t <= Number(secs) * HZ; t++) { match.step(); crew.forEach((c, q) => { const p = job[q]!; if (p.how) return; p.s = t / HZ; if (!c.alive) p.how = 'killed'; else if (c.move.grounded && off(c) < 0.3) p.how = 'out'; }); }
    for (const p of job) result.push({ ...p, how: p.how ?? 'still in' }); match.destroy?.(); } }
writeFileSync(out!, JSON.stringify({ leaves: leaves.length, result }));
console.log(`${file!.split('/').pop()}: ${leaves.length} open leaves`);
for (const size of ['small', 'standard', 'large']) { const r = result.filter((p) => p.size === size), o = r.filter((p) => p.how === 'out').map((p) => p.s).sort((a, b) => a - b), l = r.filter((p) => p.s > 5); console.log(`  ${size}: ${new Set(r.map((p) => p.leaf)).size} leaves can hold one; ${r.filter((p) => p.how === 'killed').length} killed first, ${l.length} longer than 5 s, ${r.filter((p) => p.how === 'still in').length} still in after ${secs} s; half out within ${o[o.length >> 1]?.toFixed(1)} s, the last after ${o.at(-1)?.toFixed(1)} s`); }
process.exit(0);
