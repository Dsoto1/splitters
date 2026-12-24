// Matches of Capture the Flag on a copy: does each side take the flag and bring it home, by which doors of one building does each come and
// go, and who gets stuck where. The match itself is core-feel's (docs/bots/2026-12-24-st-jaspers-flags/play3.ts): the game's own rules, both
// sides full, bots dealt per side.
//   node --experimental-transform-types --no-warnings ctf.mts <tree> <map.json> <ctf.json> <folder> <seed> [<seed> …]     one <seed>.json each
//   … ctf.mts sum <ctf.json> <folder>                                                                                     what they say together
// ctf.json: {"inside": [boxes: the building], "basin": box (a pool, if there is one: who goes into the water), "doors": {"name": [x, y, z], …} (the nearest within 6 m), "ways": {"name": box}, "steps": {"name": box}};
// a box is {x0, x1, y0, y1, z0, z1}. MAXS: seconds at most (1300). A match takes 5 to 15 minutes here.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

type Box = Record<'x0' | 'x1' | 'y0' | 'y1' | 'z0' | 'z1', number>;
const inside = (b: Box, p: any) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1 && p.z > b.z0 && p.z < b.z1;
const r1 = (v: number) => +v.toFixed(1);
const args = process.argv.slice(2) as string[];
if (args[0] === 'sum') {
  const C = JSON.parse(readFileSync(args[1]!, 'utf8'));
  const all = readdirSync(args[2]!).filter((f) => /^\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(`${args[2]}/${f}`, 'utf8'))).sort((a, b) => a.seed - b.seed);
  const sides: string[] = all[0].sides;
  const n = (f: (o: any) => number) => all.reduce((t, o) => t + f(o), 0);
  for (const o of all) console.log(`seed ${o.seed}: ${sides.map((k, i) => `${k} ${o.end?.score?.[i] ?? '-'}`).join(' : ')}, won by ${o.end?.team ?? 'nobody'}${o.end?.ot ? ' after overtime' : ''}, ${(o.secs / 60).toFixed(1)} min`);
  for (const k of sides) {
    const other = sides.find((x) => x !== k)!;
    console.log(`${k}: took ${other}'s flag from its place ${n((o) => o.flags.filter((f: any) => f.a === 'take' && f.team === other && f.home).length)} times, brought it home ${n((o) => o.flags.filter((f: any) => f.a === 'capture' && f.team === other).length)} times`);
    for (const [way, w] of [['in', 'in'], ['out', 'out'], ['out with the flag', 'flag']] as const) {
      const c: Record<string, number> = {};
      for (const o of all) for (const d of o.doors) if (d[1] === k && (w === 'flag' ? d[3] === 'out' && d[4] : d[3] === w)) c[d[2]] = (c[d[2]] ?? 0) + 1;
      console.log(`  ${way}: ${Object.entries(c).sort((a, b) => b[1] - a[1]).map(([d, v]) => `${d} ${v}`).join(', ') || 'nobody'}`);
    }
    console.log(`  on foot through: ${Object.keys(C.ways).map((w) => `${w} ${n((o) => o.ways[w]?.[k] ?? 0)}`).join(', ')}`);
  }
  if (C.basin) console.log(`into the water: ${n((o) => o.wet?.length ?? 0)} times (${sides.map((k) => `${k} ${n((o) => (o.wet ?? []).filter((w: any) => w[1] === k).length)}`).join(', ')}), at x, z: ${all.flatMap((o) => (o.wet ?? []).map((w: any) => `${w[2]}, ${w[3]}`)).join(' | ')}`);
  const held = all.flatMap((o) => o.stuck.map((x: any) => ({ seed: o.seed, x })));
  const near = held.filter((h) => C.inside.some((b: Box) => inside(b, { x: h.x[2], y: h.x[3], z: h.x[4] })));
  console.log(`held up a moment while walking (the bots' own count): ${held.length} on the whole map, ${near.length} in the building; on the steps: ${Object.entries<Box>(C.steps).map(([name, b]) => `${name} ${near.filter((h) => inside(b, { x: h.x[2], y: h.x[3], z: h.x[4] })).length} of ${n((o) => o.crossed[name] ?? 0)} times someone was on them`).join(', ')}`);
  for (const h of near) console.log(`  seed ${h.seed}, ${h.x[0]} s, ${h.x[1]} at ${h.x.slice(2, 5).join(', ')}`);
  console.log(`within a metre for over 12 s in the building: ${all.flatMap((o) => o.still.map((x: any) => `seed ${o.seed}: ${x[1]} ${x[2]} s at ${x.slice(3).join(', ')}`)).join(' | ') || 'nobody'}`);
  process.exit(0);
}
const [tree, file, config, folder, ...seeds] = args;
const s: any = await import(`${tree}/packages/shared/src/index.ts`);
const M: any = await import(`${tree}/packages/shared/src/match.ts`);
const P: any = await import(`${tree}/packages/shared/src/bots/profile.ts`);
await M.initNavigation();
await s.initPhysics();
const C = JSON.parse(readFileSync(config!, 'utf8')) as { inside: Box[]; doors: Record<string, number[]>; ways: Record<string, Box>; steps: Record<string, Box>; basin?: Box };
const doorOf = (p: any) => {
  const [name, far] = Object.entries(C.doors).map(([k, [x, y, z]]) => [k, Math.hypot(p.x - x!, (p.y - y!) * 2, p.z - z!)] as const).sort((a, b) => a[1] - b[1])[0]!;
  return far < 6 ? name : `other (${r1(p.x)}, ${r1(p.y)}, ${r1(p.z)})`;
};
mkdirSync(folder!, { recursive: true });
for (const seed of seeds) {
  const out = `${folder}/${seed}.json`;
  if (existsSync(out)) continue;
  const map = s.loadMap(readFileSync(file!, 'utf8')).map;
  const rules = s.rulesForMode(map, 'core.ctf');
  const m = new M.Match(map, rules, Number(seed));
  const dealer = new P.ProfileDealer();
  for (let i = 0; i < rules.teamSizes[0] + rules.teamSizes[1]; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), M.BOT_DIFFICULTIES?.normal ?? s.BOT_DIFFICULTIES.normal, true);
  const HZ = s.TICK_RATE;
  const ctf = m.mode;
  const o: any = { seed: Number(seed), sides: m.teams.map((t: any) => t.id), bots: rules.teamSizes, flags: [], doors: [], ways: {}, crossed: {}, wet: [], stuck: [], still: [], end: null, secs: 0 };
  const seen = new Map<number, any>();
  const t0 = Date.now();
  for (let k = 1; k <= Number(process.env.MAXS ?? 1300) * HZ && !o.end; k++) {
    const pre = new Map<string, any>(ctf.flags.map((f: any) => [f.team, { ...f.pos }]));
    const t = k / HZ;
    o.secs = t;
    for (const e of m.step()) {
      if (e.e === 'flag') {
        const f = ctf.flags.find((q: any) => q.team === e.team);
        const p = pre.get(e.team);
        o.flags.push({ t: r1(t), a: e.a, team: e.team, home: e.a === 'take' ? Math.hypot(p.x - f.base.x, p.z - f.base.z) < 1 : undefined });
      } else if (e.e === 'round_end') o.end = { team: e.team ?? null, why: e.why ?? null, score: m.teams.map((x: any) => ctf.captures.get(x.id) ?? 0), ot: ctf.overtimeEnd !== null };
    }
    if (k % 3) continue;
    for (const c of m.combatants()) {
      const p = c.move.pos;
      const was = seen.get(c.slot);
      if (!c.alive) { seen.delete(c.slot); continue; }
      const here = { x: p.x, y: p.y, z: p.z };
      const now = { p: here, in: C.inside.some((b) => inside(b, p)), on: Object.keys(C.ways).filter((w) => inside(C.ways[w]!, p)), steps: Object.keys(C.steps).filter((w) => inside(C.steps[w]!, p)), stuck: c.bot?.stuckCount ?? 0, wet: !!C.basin && inside(C.basin, p), at: was?.at ?? here, since: was?.since ?? t };
      if (was && Math.hypot(p.x - was.p.x, p.z - was.p.z) < 6) {
        if (was.in !== now.in) o.doors.push([Math.round(t), c.faction, doorOf(p), now.in ? 'in' : 'out', ctf.flags.some((f: any) => f.carrier === c.slot) ? 1 : 0]);
        for (const w of now.on) if (!was.on.includes(w)) (o.ways[w] ??= {})[c.faction] = (o.ways[w][c.faction] ?? 0) + 1;
        for (const w of now.steps) if (!was.steps.includes(w)) o.crossed[w] = (o.crossed[w] ?? 0) + 1;
        if (now.wet && !was.wet) o.wet.push([r1(t), c.faction, r1(p.x), r1(p.z)]);
        if (now.stuck > was.stuck) o.stuck.push([r1(t), c.faction, r1(p.x), r1(p.y), r1(p.z)]);
      }
      if (Math.hypot(p.x - now.at.x, p.y - now.at.y, p.z - now.at.z) > 1) {
        if (t - now.since > 12 && C.inside.some((b) => inside(b, now.at))) o.still.push([Math.round(now.since), c.faction, Math.round(t - now.since), r1(now.at.x), r1(now.at.y), r1(now.at.z)]);
        now.at = here;
        now.since = t;
      }
      seen.set(c.slot, now);
    }
  }
  o.wall = Math.round((Date.now() - t0) / 1000);
  writeFileSync(out, JSON.stringify(o));
  console.log(`seed ${seed}: ${JSON.stringify(o.end)}, ${o.secs.toFixed(0)} s of match in ${o.wall} s`);
}
process.exit(0);
