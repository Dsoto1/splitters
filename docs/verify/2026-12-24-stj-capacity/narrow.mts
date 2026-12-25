// Gaps a player fits into and can't take a step in. The game keeps 2 cm between a body and everything it walks beside, so in a gap no wider than the body and
// twice that (0.80 to 0.84 m for the usual one) he can be held fast, jumping too. walks.ts finds such a place by chance; this looks at every floor indoors,
// 15 cm by 15 cm, for two upright faces opposite each other at that distance, and tries the game's own step at nine places across the gap, 16 ways each.
//   node --experimental-transform-types --no-warnings narrow.mts <map.json> <folder of buildings.mts> [--nooks <folder>] [other map …]
// It names SUSPECTS: a gap a body can stand in, that is open to the bots' floor and holds it somewhere across. Whether anybody gets into that spot by himself
// is walks.ts' to say: --nooks writes a places file round every suspect that is on none of the other maps (walks.ts <map> <nook> <size> loose).
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics();
await M.initNavigation();
const args = process.argv.slice(2), at = args.indexOf('--nooks'), nooks = at < 0 ? null : args.splice(at, 2)[1]!;
const [file, boxes, ...others] = args as string[], G = 0.15, KEEP = 0.02;
const sizes = Object.entries<any>(s.BODY_SIZES).map(([name, b]) => ({ name, r: s.PLAYER.radius * b.scale, h: s.PLAYER.height * b.scale }));
const widest = 2 * Math.max(...sizes.map((b) => b.r)) + 2 * KEEP + 0.01, down = { x: 0, y: -1, z: 0 }, up = { x: 0, y: 1, z: 0 };
const look = (f: string) => {
  const map = s.loadMap(readFileSync(f, 'utf8')).map, names = new Map(map.entities.map((e: any) => [e.id, e.model ?? e.kind]));
  const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1), ph = match.physics, col = ph.createPlayerCollider();
  const who = (h: number) => { const b = ph.boxAt(h), n = names.get(b?.sourceId); return b?.sourceId ? `${n && n !== 'block' ? `${n} ` : ''}${b.sourceId}` : 'the level'; };
  // From a spot over the floor, 10 cm at a time: does this body come to where the bots do?
  const open = (p: any, b: any) => {
    const next = [p], seen = new Set<string>();
    for (let i = 0; i < next.length && i < 4000; i++) {
      const q = next[i], n = match.nav.closestPoint(q, { x: 0.3, y: 0.5, z: 0.3 });
      if (n && Math.hypot(n.x - q.x, n.z - q.z) < 0.15) return true;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = q.x + dx * 0.1, z = q.z + dz * 0.1, k = `${Math.round(x * 10)},${Math.round(z * 10)}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const d = ph.raycastWorld({ x, y: q.y + 0.5, z }, down, 1);
        if (d !== null && d > 0.05 && ph.headroom({ x, y: q.y + 0.53 - d, z }, b.h, b.r)) next.push({ x, y: q.y + 0.5 - d, z });
      }
    }
    return false;
  };
  const found = new Map<string, any>();
  for (const g of readdirSync(boxes!).filter((n) => n.endsWith('.json')).sort()) {
    const { box: b, places } = JSON.parse(readFileSync(`${boxes}/${g}`, 'utf8'));
    for (let x = b.x0; x < b.x1; x += G) for (let z = b.z0; z < b.z1; z += G) for (let y = b.y1; y > b.y0; ) {
      const d = ph.raycastWorld({ x, y, z }, down, y - b.y0);
      if (d === null) break;
      const f = y - d; y = f - 0.3;
      if (d < 0.05 || ph.raycastWorld({ x, y: f + 0.1, z }, up, 9) === null) continue; // (indoors only)
      for (const h of [0.35, 1]) for (let a = 0; a < 4; a++) {
        const u = { x: Math.cos((a * Math.PI) / 4), y: 0, z: Math.sin((a * Math.PI) / 4) }, v = { x: -u.x, y: 0, z: -u.z }, o = { x, y: f + h, z };
        // (The quick ray first: hardly any floor has two things this close on either side.)
        const d1 = ph.raycastWorld(o, u, widest), d2 = d1 === null ? null : ph.raycastWorld(o, v, widest);
        if (d2 === null || d1 + d2 > widest / 0.9) continue;
        const there = ph.raycastNormal(o, u, widest), back = ph.raycastNormal(o, v, widest);
        if (!there || !back || Math.abs(there.normal.y) > 0.05) continue;
        const n = there.normal, m = back.normal, c = Math.abs(n.x * u.x + n.z * u.z);
        if (n.x * m.x + n.z * m.z > -0.998 || c < 0.9) continue;
        const wide = (there.dist + back.dist) * c;
        for (const w of sizes) {
          if (wide < 2 * w.r - 0.002 || wide > 2 * w.r + 2 * KEEP + 0.001) continue;
          const mid = there.dist * c - wide / 2, at = { x: x - n.x * mid, y: f, z: z - n.z * mid }, k = `${w.name} ${Math.round(at.x * 2)} ${Math.round(at.z * 2)} ${Math.round(f)}`;
          if (found.has(k) || !ph.headroom({ ...at, y: f + 0.03 }, w.h, w.r)) continue;
          let held = 0;
          for (let i = 0; i < 9; i++) {
            const e = (i / 8 - 0.5) * Math.max(0, wide - 2 * w.r - 0.001), from = { x: at.x + n.x * e, y: f + 0.02, z: at.z + n.z * e };
            let far = 0;
            for (let t = 0; t < 16 && far < 0.1; t++) {
              let p = from;
              for (let q = 0; q < 12; q++) p = ph.moveCharacter(col, p, { x: Math.cos((t * Math.PI) / 8) * 0.08, y: -0.02, z: Math.sin((t * Math.PI) / 8) * 0.08 }, w.h, w.r).feet;
              far = Math.max(far, Math.hypot(p.x - from.x, p.z - from.z));
            }
            if (far < 0.1) held++;
          }
          found.set(k, { size: w, in: g.slice(0, -5), at, wide, held, open: held > 0 && open(at, w), home: places.outside, by: [who(there.handle), who(back.handle)].sort() });
        }
      }
    }
  }
  // Spots of one gap put together, the worst of them first.
  const list: any[] = [];
  for (const g of [...found.values()].filter((g) => g.held && g.open).sort((a, b) => b.held - a.held)) if (!list.some((q) => near(q, g))) list.push(g);
  return list;
};
const near = (a: any, b: any) => a.size.name === b.size.name && Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z) < 1.2 && Math.abs(a.at.y - b.at.y) < 0.5;
const here = look(file!), there = others.map((o) => ({ name: basename(o, '.json'), gaps: look(o) })), f2 = (n: number) => n.toFixed(2);
let fresh = 0;
console.log(`${basename(file!, '.json')}: ${here.length} gaps indoors could hold a body fast${there.length ? `, beside ${there.map((t) => t.name).join(' and ')}` : ''}`);
if (nooks) mkdirSync(nooks, { recursive: true });
for (const p of here) {
  const same = there.filter((t) => t.gaps.some((g) => near(g, p))).map((t) => t.name), isNew = there.length > 0 && !same.length;
  console.log(`${isNew ? `NEW ${++fresh}. ` : ''}${p.size.name} body, ${p.in} (${f2(p.at.x)}, ${f2(p.at.y)}, ${f2(p.at.z)}): ${(p.wide * 100).toFixed(1)} cm between ${p.by.join(' and ')}; held at ${p.held} of 9 places across${same.length ? `; on ${same.join(', ')} too` : ''}`);
  if (nooks && (isNew || !there.length)) writeFileSync(`${nooks}/${p.in}_${Math.round(p.at.x)}_${Math.round(p.at.y)}_${Math.round(p.at.z)}.${p.size.name}.json`, JSON.stringify({ places: { outside: p.home }, home: 'outside', box: { x0: p.at.x - 1.2, x1: p.at.x + 1.2, y0: p.at.y - 0.3, y1: p.at.y + 1.4, z0: p.at.z - 1.2, z1: p.at.z + 1.2 } }) + '\n');
}
if (there.length) console.log(`${fresh} not on the other${there.length > 1 ? 's' : ''}`);
process.exit(0);
