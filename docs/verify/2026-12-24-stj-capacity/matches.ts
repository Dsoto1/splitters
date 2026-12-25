// Do the bots play a changed copy as they played the one before? One match at a time; run both copies on the same modes and seeds.
//   node --experimental-transform-types --no-warnings matches.ts <map.json> <mode, as core.tdm> <seed> <out.json> [bots, 24] [minutes, 3] [areas.json]
//   node --experimental-transform-types --no-warnings matches.ts table <out.json …>
// Kept for every match: kills and deaths, how often a bot got stuck (its own check: pushing and moving under 0.6 m) and where, how many of those
// stood at an ammo crate refilling (that takes 1.5 s of standing still, which the bot's check takes for being stuck: no fault of the map), how often
// the game had to put somebody back into the play area, seconds in each named area (areas.json: name → box), and the score.
// The same seed doesn't give the same match on two copies: other ways, other fights. So compare sums over seeds, and look at the spread.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

type Box = { x0: number; x1: number; y0?: number; y1?: number; z0: number; z1: number };
const args = process.argv.slice(2);

if (args[0] === 'table') {
  const runs = args.slice(1).map((f) => JSON.parse(readFileSync(f, 'utf8')) as any);
  const maps = [...new Set(runs.map((r) => r.map))];
  const of = (m: string) => runs.filter((r) => r.map === m);
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const row = (name: string, f: (r: any) => number, per: (r: any) => number = () => 1, digits = 1) => {
    const cell = (m: string) => {
      const each = of(m).map((r) => f(r) / per(r));
      return `${(sum(of(m).map(f)) / sum(of(m).map(per))).toFixed(digits)} (${Math.min(...each).toFixed(digits)} to ${Math.max(...each).toFixed(digits)})`;
    };
    console.log(`| ${name} | ${maps.map(cell).join(' | ')} |`);
  };
  console.log(`| ${maps.map((m) => of(m).length).join(' and ')} matches, sums (least to most of one match) | ${maps.join(' | ')} |\n|---|${maps.map(() => '---|').join('')}`);
  const minutes = (r: any) => r.minutes, body = (r: any) => (r.bots * r.minutes) / 60;
  row('kills a minute', (r) => r.kills, minutes);
  row('deaths without a killer', (r) => r.alone);
  row('stuck, a bot an hour', (r) => r.stuck, body);
  if (runs.every((r) => r.refills !== undefined)) row('of them refilling at an ammo crate', (r) => r.refills, body);
  row('of them for good ("loops")', (r) => r.loops, body, 2);
  row('put back into the play area, a match', (r) => r.back);
  row('metres walked, a bot a minute', (r) => r.metres, (r) => r.bots * r.minutes, 0);
  for (const a of Object.keys(runs[0].areas)) row(`share of the time: ${a}, %`, (r) => 100 * r.areas[a], (r) => r.alive);
  if (runs.every((r) => r.fell)) for (const a of Object.keys(runs[0].fell)) row(`deaths there, a match: ${a}`, (r) => r.fell[a]);
  for (const m of maps) {
    const cells = new Map<string, number>();
    for (const r of of(m)) for (const [k, n] of Object.entries(r.cells) as [string, number][]) cells.set(k, (cells.get(k) ?? 0) + n);
    console.log(`\nstuck most often on ${m} (4 m squares, x, z at floor y): ${[...cells].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k}: ${n}`).join('; ')}`);
  }
  for (const m of maps) console.log(`scores on ${m}: ${of(m).map((r) => `${r.mode.slice(5)} ${r.seed}: ${r.scores.join('–')}`).join(', ')}`);
  process.exit(0);
}

const [file, mode = 'core.tdm', seed = '1', out, bots = '24', minutes = '3', areasFile] = args as string[];
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
const { readPropMesh }: any = await import('../../../packages/server/src/propMeshes.ts');
await Promise.all([s.initPhysics(), M.initNavigation()]);
const areas: Record<string, Box> = areasFile ? JSON.parse(readFileSync(areasFile, 'utf8')) : {};
const map = s.loadMap(readFileSync(file!, 'utf8')).map;
if (!s.rulesForMode(map, mode)) throw new Error(`the game knows no mode ${mode} (core.tdm, core.ctf, core.koth, core.elim …)`);
const rules = { ...s.rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 };
if (rules.teamSizes?.length === 2) rules.teamSizes = [Number(bots) / 2, Number(bots) / 2];
const match = new M.Match(map, rules, Number(seed), { propMeshes: readPropMesh });
const dealer = new s.ProfileDealer();
for (let i = 0; i < Number(bots); i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), s.BOT_DIFFICULTIES.normal, true);

const res = { map: basename(file!), mode, seed: Number(seed), bots: 0, minutes: Number(minutes), kills: 0, alone: 0, stuck: 0, refills: 0, loops: 0, back: 0, metres: 0, alive: 0, areas: {} as Record<string, number>, fell: {} as Record<string, number>, cells: {} as Record<string, number>, scores: [] as number[] };
for (const a of Object.keys(areas)) res.areas[a] = res.fell[a] = 0;
const within = (p: any, b: Box) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > (b.y0 ?? -99) && p.y < (b.y1 ?? 99);
const back = match.returnSpot.bind(match);
match.returnSpot = (c: any) => { res.back++; return back(c); };
const crew: any[] = match.combatants().filter((c: any) => c.bot);
res.bots = crew.length;
for (const c of crew) {
  const b = c.bot, check = b.checkStuck.bind(b);
  b.checkStuck = (view: any, moving: boolean) => {
    const [n, l] = [b.stuckCount, b.stuckLoops], r = check(view, moving);
    if (b.stuckCount > n) {
      const p = view.self.pos, k = `${Math.floor(p.x / 4) * 4 + 2}, ${Math.floor(p.z / 4) * 4 + 2} at ${Math.round(p.y)}`;
      res.stuck++; res.cells[k] = (res.cells[k] ?? 0) + 1;
      if (c.hold?.kind === 'resupply') res.refills++;
    }
    if (b.stuckLoops > l) res.loops++;
    return r;
  };
}
const last = crew.map(() => null as any), was = crew.map((c) => c.alive), killsBefore = () => crew.reduce((n, c) => n + (c.kills ?? 0), 0);
let kills = killsBefore();
const HZ = s.TICK_RATE;
for (let t = 0; t < Number(minutes) * 60 * HZ; t++) {
  match.step();
  const now = killsBefore();
  let deaths = 0;
  crew.forEach((c, i) => { if (was[i] && !c.alive) { deaths++; for (const [a, b] of Object.entries(areas)) if (within(c.move.pos, b)) res.fell[a]!++; } was[i] = c.alive; });
  res.kills += Math.max(0, now - kills);
  res.alone += Math.max(0, deaths - Math.max(0, now - kills));
  kills = now;
  if (t % 15) continue;
  crew.forEach((c, i) => {
    if (!c.alive) { last[i] = null; return; }
    const p = c.move.pos;
    if (last[i]) { const d = Math.hypot(p.x - last[i].x, p.z - last[i].z); if (d < 6) res.metres += d; }
    last[i] = { ...p };
    res.alive++;
    for (const [a, b] of Object.entries(areas)) if (within(p, b)) res.areas[a]!++;
  });
}
res.scores = [...match.teamScores().values()];
writeFileSync(out!, JSON.stringify(res));
console.log(`${res.map}, ${mode}, seed ${seed}: ${res.kills} kills in ${minutes} min by ${res.bots} bots, stuck ${res.stuck} (${res.refills} refilling, ${res.loops} loops), put back ${res.back}, ${res.alone} deaths without a killer`);
process.exit(res.bots && res.metres ? 0 : 1);
