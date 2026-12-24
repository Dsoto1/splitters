// A match of bots in and round one building: who falls into the water, where, and gets out again, who stands still, which ways are used.
//   node --experimental-transform-types --no-warnings match.mts <tree> <map.json> <match.json> [minutes 3] [bots 12] [seed 1]
// match.json: {"starts": [[x, y, z], …], "basin": {x0, x1, y0, y1, z0, z1}, "ways": {"name": {x0, x1, y0, y1, z0, z1}, …}}.
// The map's starts are moved to `starts` in memory only, so that the bots meet in the building; everything else is the map's own.
// A minute of match takes about a minute.
import { readFileSync } from 'node:fs';

const [tree, file, config, minutes = '3', bots = '12', seed = '1'] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
const M: any = await import(`${tree}/packages/shared/src/match.ts`);
await S.initPhysics();
await M.initNavigation();

const C = JSON.parse(readFileSync(config!, 'utf8'));
const map = S.loadMap(readFileSync(file!, 'utf8')).map;
map.entities.filter((e: any) => e.kind === 'spawn').forEach((e: any, i: number) => (e.position = [...C.starts[i % C.starts.length]]));
const propMeshes = (path: string) => {
  try {
    return new Uint8Array(readFileSync(`${tree}/packages/client/public/${path}`));
  } catch {
    return null;
  }
};
const rules = { ...S.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 };
const match = new M.Match(map, rules, Number(seed), { propMeshes });
for (let i = 0; i < Number(bots); i++) match.addBot(`Bot ${i}`, (S.CORE_BOT_PROFILES ?? M.CORE_BOT_PROFILES)[i % 4]);

const HZ = S.TICK_RATE;
const END = Number(minutes) * 60 * HZ;
const inside = (b: any, p: any) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1 && p.z > b.z0 && p.z < b.z1;
const at = (p: any) => [p.x, p.y, p.z].map((v: number) => v.toFixed(1)).join(', ');
const seen = new Map<any, any>();
const used: Record<string, number> = Object.fromEntries(Object.keys(C.ways).map((name) => [name, 0]));
const swims: number[] = [];
const still: string[] = [];
const fell: string[] = [];
let [shot, deaths] = [0, 0];
for (let k = 0; k < END; k++) {
  match.step();
  for (const c of match.combatants()) {
    const p = c.move.pos;
    const t = seen.get(c) ?? { wet: 0, at: { ...p }, since: k, on: new Set(), alive: true };
    seen.set(c, t);
    if (t.alive && !c.alive) {
      deaths++;
      if (t.wet) shot++;
      t.wet = 0;
    }
    t.alive = c.alive;
    if (!c.alive) {
      t.at = { ...p };
      t.since = k;
      t.on.clear();
      continue;
    }
    const wet = inside(C.basin, p);
    if (wet && !t.wet) {
      fell.push(`${p.x.toFixed(1)} ${p.z.toFixed(1)}`);
      t.wet = k;
    } else if (!wet && t.wet) {
      swims.push((k - t.wet) / HZ);
      t.wet = 0;
    }
    for (const [name, box] of Object.entries(C.ways)) {
      const here = inside(box, p);
      if (here && !t.on.has(name)) used[name]!++;
      if (here) t.on.add(name);
      else t.on.delete(name);
    }
    if (Math.hypot(p.x - t.at.x, p.y - t.at.y, p.z - t.at.z) > 1) {
      if (k - t.since > 12 * HZ) still.push(`${((k - t.since) / HZ).toFixed(0)} s at ${at(t.at)}`);
      t.at = { ...p };
      t.since = k;
    }
  }
}
const left = [...seen].filter(([c]) => c.alive);
for (const [c, t] of left) if (END - t.since > 12 * HZ) still.push(`${((END - t.since) / HZ).toFixed(0)} s at ${at(c.move.pos)}, to the end`);
const swimming = left.filter(([, t]) => t.wet).map(([c, t]) => `${((END - t.wet) / HZ).toFixed(0)} s at ${at(c.move.pos)}`);
swims.sort((a, b) => a - b);
const s = (v: number | undefined) => (v === undefined ? '-' : `${v.toFixed(1)} s`);
console.log(`${bots} bots, ${minutes} minutes, seed ${seed}: ${deaths} deaths; into the water ${fell.length}, out again ${swims.length} (median ${s(swims[swims.length >> 1])}, longest ${s(swims.at(-1))}), shot in it ${shot}, still in it at the end ${swimming.length}${swimming.length ? `: ${swimming.join('; ')}` : ''}`);
console.log(`fell in at x z: ${fell.join(', ') || '-'}`);
console.log(`ways used: ${Object.entries(used).map(([name, n]) => `${name} ${n}`).join(', ')}`);
console.log(`stood within a metre for over 12 s: ${still.join(' | ') || 'nobody'}`);
process.exit(0);
