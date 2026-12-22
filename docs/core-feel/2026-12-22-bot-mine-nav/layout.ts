// A map's fixed mine spots: the 8 busiest places of a mine-free KotH match (seed 101, not one of the measured seeds),
// 10 m apart, 7 m from every spawn and 2 m off every hill, dealt to the two sides in turn. npx tsx layout.ts <repo> <map> <out> [mode]
import { readFileSync, writeFileSync } from 'node:fs';
const [root, id, out, mode = 'core.koth'] = process.argv.slice(2) as [string, string, string, string?];
const S = await import(`${root}/packages/shared/src/index.ts`), M = await import(`${root}/packages/shared/src/match.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const r = S.loadMap(readFileSync(`${root}/maps/${id}.json`, 'utf8'));
const rules = { ...S.rulesForMode(r.map, mode), scoreLimit: 0, timeLimitSeconds: 0 };
const n = rules.teamSizes?.length ? rules.teamSizes.reduce((a: number, b: number) => a + b, 0) : 16;
const m: any = new M.Match(r.map, rules, 101);
for (let i = 0; i < n; i++) m.addBot(`bot${i}`, S.CORE_BOT_PROFILES[i % S.CORE_BOT_PROFILES.length], S.BOT_DIFFICULTIES.normal, true);
const cells = new Map<string, { n: number; pos: any }>(), spawns: any[] = [], was = new Map<number, any>(), alive = new Map<number, boolean>();
for (let t = 0; t < 180 * 60; t++) { m.step(); if (t % 10) continue;
  for (const c of m.combatants()) { const p = c.move.pos, w = was.get(c.slot); if (c.alive && !alive.get(c.slot)) spawns.push({ ...p }); alive.set(c.slot, c.alive); was.set(c.slot, { ...p });
    if (!c.alive || c.mount || !c.move.grounded || !w || Math.hypot(p.x - w.x, p.z - w.z) < 0.35) continue;
    const k = [Math.round(p.x / 2.5), Math.round(p.y / 2), Math.round(p.z / 2.5)].join(); const e = cells.get(k) ?? { n: 0, pos: { ...p } }; e.n++; cells.set(k, e); } }
const hills = JSON.parse(readFileSync(`${root}/maps/${id}.json`, 'utf8')).entities.filter((e: any) => e.kind === 'hill' || /flag/.test(e.kind));
console.error(id, 'players', n, 'spawns', spawns.length, 'hills', hills.length);
const far = (a: any, b: any, d: number) => Math.hypot(a.x - b.x, a.z - b.z) > d || Math.abs(a.y - b.y) > 4;
const pick: any[] = [];
for (const c of [...cells.values()].sort((a, b) => b.n - a.n)) { if (pick.length === 8) break; if (spawns.some((s) => !far(s, c.pos, 7)) || pick.some((q) => !far(q.pos, c.pos, 10)) || hills.some((k: any) => !far({ x: k.position[0], y: k.position[1], z: k.position[2] }, c.pos, (k.radius ?? 3) + 2))) continue; pick.push({ pos: { x: c.pos.x, y: c.pos.y + 0.05, z: c.pos.z }, side: pick.length % 2, n: c.n }); }
writeFileSync(out, JSON.stringify(pick)); console.error(pick.map((p) => `${p.pos.x.toFixed(1)},${p.pos.y.toFixed(1)},${p.pos.z.toFixed(1)} side ${p.side} (${p.n})`).join('\n'));
