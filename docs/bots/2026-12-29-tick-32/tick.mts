/**
 * TICK-32: what a tick of a full match costs, by name. St. Jasper's, CTF, the Chaos weapon set, 32v32 bots, one of them
 * watched as a player's body is; each tick is a step and, every second one or so, the snapshot the host's page is given.
 * Bundled as the game is, but not minified (tsx's own helpers cost up to 0.1 ms a tick, and it has one line a file); from packages/shared:
 *   npx esbuild ../../docs/bots/2026-12-29-tick-32/tick.mts --bundle --platform=node --format=esm --packages=external --outfile=src/zz-tick.mjs
 *   ROOT=<the checkout>/ node src/zz-tick.mjs <seed> <seconds> [profile.json]
 * Without a third argument it only times (the figures to trust); with one it takes a CPU profile (every 0.1 ms) and writes
 * it with each tick's start and end, for read.mts. MAP and MODE choose another match.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { Session } from 'node:inspector';
import { BOT_DIFFICULTIES, ProfileDealer, SNAPSHOT_INTERVAL_TICKS, TICK_RATE, initPhysics, loadMap, rulesForMode } from '../../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../../packages/shared/src/match.ts';
import { readPropMesh } from '../../../packages/server/src/propMeshes.ts';
const root = process.env.ROOT ?? new URL('../../../', import.meta.url).pathname;
await Promise.all([initPhysics(), initNavigation()]);
const seed = Number(process.argv[2] ?? 1);
const secs = Number(process.argv[3] ?? 120);
const out = process.argv[4];
const heap = !!process.env.HEAP; // (What is allocated, collected or not, instead of time.)
const id = process.env.MAP ?? 'st_johns';
const { map } = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8')) as any;
const rules = { ...rulesForMode(map, process.env.MODE ?? 'core.ctf'), weaponSet: process.env.SET ?? 'chaos', scoreLimit: 0, timeLimitSeconds: 0, teamSizes: undefined };
const m: any = new Match(map, rules, seed, { propMeshes: readPropMesh });
const dealer = new ProfileDealer();
const n = Number(process.env.BOTS ?? 64);
for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
m.watchers.add(m.combatants()[0].slot);
const WARM = 40 * TICK_RATE; // (The countdown, and the code warm.)
const h = createHash('sha256');
const rows: [number, number, number, number][] = []; // start, end of the step, end of the snapshot (µs), alive
let events: any[] = [];
let kills = 0;
const session = new Session();
const post = (method: string, params?: object): Promise<any> => new Promise((ok, no) => session.post(method, params, (e, r) => (e ? no(e) : ok(r))));
const us = (): number => Number(process.hrtime.bigint() / 1000n);
for (let t = 0; t < WARM + secs * TICK_RATE; t++) {
  if (t === WARM && out) {
    session.connect();
    if (heap) await post('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    else {
      await post('Profiler.enable');
      await post('Profiler.setSamplingInterval', { interval: 100 });
      await post('Profiler.start');
    }
  }
  const a = us();
  const ev = m.step();
  const b = us();
  events.push(...ev);
  if (m.tick % SNAPSHOT_INTERVAL_TICKS === 0) {
    const snap = m.snapshot(events);
    m.privateState(m.combatants()[0].slot);
    events = [];
    if (m.tick % (SNAPSHOT_INTERVAL_TICKS * 50) === 0) h.update(JSON.stringify(snap));
  }
  const c = us();
  if (process.env.SAME) { // (Every tick, to tell whether two versions play the same match; not while timing.)
    h.update(JSON.stringify(ev));
    for (const x of m.combatants()) h.update(`${x.slot},${x.move.pos.x},${x.move.pos.y},${x.move.pos.z},${x.yaw},${x.health},${x.armor},${x.kills},${x.alive};`);
  }
  if (t >= WARM) rows.push([a, b, c, m.combatants().filter((x: any) => x.alive).length]);
  if (t >= WARM) kills += ev.filter((e: any) => e.e === 'kill' || e.e === 'death').length;
}
const ms = rows.map((r) => (r[2] - r[0]) / 1000).sort((x, y) => x - y);
const at = (q: number): number => +ms[Math.min(ms.length - 1, Math.floor(ms.length * q))]!.toFixed(2);
const mean = (f: (r: number[]) => number): number => +(rows.reduce((s, r) => s + f(r), 0) / rows.length / 1000).toFixed(3);
console.log(JSON.stringify({ arm: process.env.ARM, id, seed, secs, profiled: !!out, mean: mean((r) => r[2]! - r[0]!), step: mean((r) => r[1]! - r[0]!), snapshot: mean((r) => r[2]! - r[1]!), p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1), alive: +(rows.reduce((s, r) => s + r[3], 0) / rows.length).toFixed(1), kills, hash: h.digest('hex').slice(0, 12) }));
// (Each tick's own time: the same tick of several runs, and of two versions that play the same match, can be set side by side.)
if (process.env.ROWS) writeFileSync(process.env.ROWS, JSON.stringify(rows.map((r) => r[2] - r[0])));
if (out) writeFileSync(out, JSON.stringify({ rows, profile: (await post(heap ? 'HeapProfiler.stopSampling' : 'Profiler.stop')).profile }));
process.exit(0);
