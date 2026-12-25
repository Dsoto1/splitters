// rooms-out.mts <checkout> <map.json> <place: board, aisle1, aisle2, door or back> <seed> [seconds 40]: how long does a bot take out of a place in a classroom that lies off the bots' own floor?
// The map's starts are moved there, in memory: every bot begins its life in that place, one room each, and is timed until it stands within 0.3 m of its floor (0.8 m off everything solid).
import { readFileSync } from 'node:fs';
const [tree, file, place = 'board', seed = '1', secs = '40'] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const raw = JSON.parse(readFileSync(file!, 'utf8')), map = S.loadMap(readFileSync(file!, 'utf8')).map, starts: number[][] = [], boxes = [...S.propBoxes(map), ...S.propBoxes(map, true)];
const desks = new Set(map.entities.filter((e: any) => e.kind === 'prop' && /school_desks/.test(e.model)).map((e: any) => e.id)), rows = boxes.filter((b: any) => desks.has(b.sourceId)).map((b: any) => S.boxBounds(b));
for (const p of raw.setPieces) { if (!/classroom_(entry_)?bay$/.test(p.piece)) continue; const s = p.rotation ? -1 : 1;
  for (const north of p.piece.endsWith('entry_bay') ? [true] : [false, true]) { if (place === 'door' && !north) continue;
    const W = (x: number, z: number) => [p.x * 8 + x * s, p.z * 4 + 0.05, p.y * 8 + (north ? 8 - z : z) * s];
    // the rows' own edges in this room, so that a start stands in the middle of its gap in either state
    const xs = [...new Set(rows.filter((B: any) => B.min[1] > p.z * 4 - 0.1 && B.min[1] < p.z * 4 + 1 && Math.abs((B.min[0] + B.max[0]) / 2 - p.x * 8) < 4 && ((((B.min[2] + B.max[2]) / 2 - p.y * 8) * s > 4) === north)).flatMap((B: any) => [`${((s > 0 ? B.min[0] : B.max[0]) - p.x * 8) * s},${((s > 0 ? B.max[0] : B.min[0]) - p.x * 8) * s}`]))].map((q) => (q as string).split(',').map(Number)).sort((a, b) => a[0]! - b[0]!);
    const mid = (i: number) => (xs[i]![1]! + xs[i + 1]![0]!) / 2;
    starts.push(place === 'board' ? W(-3.1, -2.0) : place === 'aisle1' ? W(mid(0), -2.4) : place === 'aisle2' ? W(mid(1), -2.4) : place === 'door' ? W(3.58, 1.9) : W(2.9, -1.4)); } }
const proto = map.entities.find((e: any) => e.kind === 'spawn'); map.entities = map.entities.filter((e: any) => e.kind !== 'spawn'); starts.forEach((q, i) => map.entities.push({ ...structuredClone(proto), id: `start_${i}`, position: q }));
const match = new M.Match(map, { ...S.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, Number(seed), { propMeshes: readPropMesh }), dealer = new S.ProfileDealer(), nav = match.nav, HZ = S.TICK_RATE;
// Bodies: the small ones only for the pocket behind the door (nobody else fits in), else one size after the other.
const looks: Record<string, string[]> = { small: [], standard: [], large: [] }; for (const l of S.LOOK_IDS ?? S.CORE_LOOKS ?? []) { const id = typeof l === 'string' ? l : l.id, z = S.lookStats(id, { sizes: true, stats: true }).size; looks[z < 0.9 ? 'small' : z > 1.09 ? 'large' : 'standard']!.push(id); }
const kinds = place === 'door' ? ['small'] : ['small', 'standard', 'large'];
for (let i = 0; i < starts.length; i++) { const l = looks[kinds[i % kinds.length]!]!; match.addBot(`bot${i}`, dealer.deal(null), S.BOT_DIFFICULTIES.normal, true, l.length ? { look: l[i % l.length] } : undefined); }
const crew: any[] = match.combatants().filter((c: any) => c.bot), sizeOf = (c: any) => (c.size < 0.9 ? 'small' : c.size > 1.09 ? 'large' : 'standard'), life = new Map<any, any>(), done: any[] = [];
for (let t = 0; t < Number(secs) * HZ; t++) { match.step();
  for (const c of crew) { let l = life.get(c); if (!c.alive) { if (l && !l.out) done.push({ size: sizeOf(c), s: (t - l.t) / HZ, how: 'killed' }); life.delete(c); continue; }
    if (!l) { life.set(c, (l = { t, out: false, off: nav.closestPoint(c.move.pos) })); l.d = l.off ? Math.hypot(l.off.x - c.move.pos.x, l.off.z - c.move.pos.z) : 9; if (l.d < 0.3) { l.out = true; done.push({ size: sizeOf(c), s: 0, how: 'on its floor at once' }); } }
    if (l.out) continue; const q = nav.closestPoint(c.move.pos); if (q && Math.hypot(q.x - c.move.pos.x, q.z - c.move.pos.z) < 0.3) { l.out = true; done.push({ size: sizeOf(c), s: (t - l.t) / HZ, how: 'out' }); } } }
for (const [c, l] of life) if (!l.out) done.push({ size: sizeOf(c), s: Number(secs) - l.t / HZ, how: 'still in' });
for (const z of kinds) { const d = done.filter((q) => q.size === z && q.how !== 'on its floor at once'), o = d.filter((q) => q.how === 'out').map((q) => q.s).sort((a, b) => a - b), long = d.filter((q) => q.s > 5);
  console.log(`${process.env.NAME ?? ''} ${place}, ${z}: ${d.length} starts, ${long.length} longer than 5 s in there (longest ${Math.max(0, ...d.map((q) => q.s)).toFixed(0)} s)${o.length ? `; of the ${o.length} that got out half did within ${o[o.length >> 1]!.toFixed(1)} s, the last after ${o.at(-1)!.toFixed(1)} s` : ''}; ${d.filter((q) => q.how === 'killed').length} killed in there, ${d.filter((q) => q.how === 'still in').length} still in at the end`); }
process.exit(0);
