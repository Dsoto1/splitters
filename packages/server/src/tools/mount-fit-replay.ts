import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, initPhysics, loadMap, rulesForMode, type Vec3 } from '@tiletrigger/shared';
import { BotBrain, Match, NavWorld, clumpArea, clumpInto, initNavigation } from '@tiletrigger/shared/match';
import { readPropMesh } from '../propMeshes.ts';

/**
 * The mounted route-fit replay (GPT audit S04, docs/audits/gpt/PHASE3.md "Mounted route fit"): `pnpm bench`'s match
 * (96 bots, Team Deathmatch, seed 42, two viewers, prop shot shapes), 300 warm-up ticks, then clumped (or spread) and
 * ticks 301-1200, recording each bot driver's thinkMounted tick by tick: physics calls (rays, boxes) and route searches
 * made inside it, its time, the route left, the mount's position, whether it wants out, and whether a refreshed route's
 * fit check is under way. Prints the drivers on the audit's ticks; --out=<file.json> writes every record, to compare two
 * builds (the first tick a driver or the world differs).
 * Usage: tsx src/tools/mount-fit-replay.ts [map.json=maps/st_johns.json] [--spread] [--out=<file.json>]
 */
const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const here = (p: string) => resolve(process.env.INIT_CWD ?? process.cwd(), p);
const mapPath = args[0] ? here(args[0]) : fileURLToPath(new URL('../../../../maps/st_johns.json', import.meta.url));
const spread = flags.includes('--spread');
const out = flags.find((f) => f.startsWith('--out='))?.slice(6);
const TICKS = [338, 459, 580, 885, 1006];

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

await Promise.all([initPhysics(), initNavigation()]);
const loaded = loadMap(readFileSync(mapPath, 'utf8'));
if (!loaded.ok) throw new Error('map failed validation');
const rules = { ...rulesForMode(loaded.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [48, 48] };
const match = new Match(loaded.map, rules, 42, { propMeshes: readPropMesh });
for (let i = 0; i < 96; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal);
for (const c of match.combatants().slice(0, 2)) match.watchers.add(c.slot);

// Counting: physics calls (outermost only) and route searches made inside a thinkMounted.
let cur: { rays: number; boxes: number; paths: number } | null = null;
let depth = 0;
const physics = (match as Any).physics;
for (const k of ['raycastHit', 'boxClear'] as const) {
  const orig = physics[k].bind(physics);
  physics[k] = (...a: unknown[]) => {
    if (cur && depth === 0) cur[k === 'raycastHit' ? 'rays' : 'boxes']++;
    depth++;
    try {
      return orig(...a);
    } finally {
      depth--;
    }
  };
}
const nav = NavWorld.prototype as Any;
const findPath = nav.findPath;
nav.findPath = function (this: unknown, ...a: unknown[]) {
  if (cur) cur.paths++;
  return findPath.apply(this, a);
};
type Rec = { tick: number; slot: number; mount: number; rays: number; boxes: number; paths: number; ms: number; routeLeft: number; pos: number[]; out: boolean; checking: boolean };
const recs: Rec[] = [];
const brain = BotBrain.prototype as Any;
const thinkMounted = brain.thinkMounted;
const r2 = (v: number) => Math.round(v * 100) / 100;
brain.thinkMounted = function (this: Any, view: Any, ...rest: unknown[]) {
  const seat = view.seat;
  const c = (cur = { rays: 0, boxes: 0, paths: 0 });
  const t0 = performance.now();
  let input: Any;
  try {
    input = thinkMounted.call(this, view, ...rest);
  } finally {
    const ms = performance.now() - t0;
    cur = null;
    if (seat?.role === 'driver') {
      const m = view.mounts?.find((x: Any) => x.index === seat.mount);
      const path: Vec3[] = this.path ?? [];
      let left = 0;
      for (let i = Math.max(1, this.pathIndex); i < path.length; i++) left += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z);
      recs.push({ tick: view.tick, slot: view.self.slot, mount: seat.mount, ...c, ms, routeLeft: r2(left), pos: m ? [r2(m.pos.x), r2(m.pos.y), r2(m.pos.z)] : [], out: !!(input && input.buttons & 16), checking: !!this.mountedFit });
    }
  }
  return input;
};

for (let i = 0; i < 300; i++) match.step();
if (!spread) clumpInto(match, clumpArea(match, 20), undefined, 7);
recs.length = 0;
for (let i = 0; i < 900; i++) match.step();
const world = match.combatants().map((c) => [c.slot, r2(c.move.pos.x), r2(c.move.pos.z), c.mount?.index ?? null]);
const stuck = match.combatants().reduce((s, c) => s + (c.bot?.stuckCount ?? 0), 0);
match.destroy();

const busy = recs.filter((r) => r.rays + r.boxes > 0);
console.log(`${spread ? 'spread' : 'clump'}: ${recs.length} driver ticks, ${busy.length} with fit work; most physics calls in one driver tick ${Math.max(0, ...busy.map((r) => r.rays + r.boxes))}, in all ${busy.reduce((s, r) => s + r.rays + r.boxes, 0)}; stuck recoveries ${stuck}`);
for (const t of TICKS)
  for (const r of recs.filter((x) => x.tick === t))
    console.log(`tick ${t} slot ${r.slot} mount ${r.mount}: rays ${r.rays} boxes ${r.boxes} (${r.rays + r.boxes}) route searches ${r.paths} ${r.ms.toFixed(2)} ms, route left ${r.routeLeft} m${r.checking ? ', check under way' : ''}`);
if (out) writeFileSync(here(out), JSON.stringify({ recs, world, stuck }));
process.exit(0);
