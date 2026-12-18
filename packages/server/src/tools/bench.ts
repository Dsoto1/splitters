import { readFileSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { PerformanceObserver, type PerformanceEntry } from 'node:perf_hooks';
import { getHeapStatistics } from 'node:v8';
import { deflateRawSync } from 'node:zlib';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, MAX_PLAYER_SLOTS, SNAPSHOT_INTERVAL_TICKS, SnapshotStream, TICK_RATE, encodeSnapshots, initPhysics, isGameMode, loadMap, mapCanRun, rulesForMode, type GameEvent, type GameMode } from '@tiletrigger/shared';
import { BOT_SWITCHES, Match, clumpArea, clumpInto, initNavigation, simProfile } from '@tiletrigger/shared/match';

// Ablations, as bot-report: BOT_OFF=sideCorridors,hulls (brain.ts BOT_SWITCHES).
for (const k of (process.env.BOT_OFF ?? '').split(',')) if (k in BOT_SWITCHES) BOT_SWITCHES[k as keyof typeof BOT_SWITCHES] = false;
import { Behaviour } from './botMeasures.ts';
import { readPropMesh } from '../propMeshes.ts';

/**
 * Headless load harness: runs a full match with N Player Bots as fast as
 * possible and reports per-tick cost against the 60 Hz budget.
 * Usage: pnpm bench [bots=96] [seconds=60] [map.json ...] [--npcs=N] [--mode=core.ctf] [--viewers=4]
 * (--viewers: how many of the bots stand in for connected players, see Match.watchers; --wire: what each is sent,
 * delta snapshots raw and deflated as the server's WebSocket sends them, in KB/s)
 * `pnpm bench:96`: the 48 v 48 check (96 bots, Frost Basin, Team Deathmatch, 60 s; target avg tick < 8 ms).
 * `pnpm bench:96:maps`: the same on the eight big maps, one after another, with a summary table.
 *
 * Each map reports avg/p50/p95/p99/max tick time (snapshots for --viewers
 * clients included) and where it goes: bot thinking, character moves, mounts
 * and ambient traffic, projectiles, scenario logic, snapshots; navmesh path
 * queries (count, failures, time), line-of-sight rays, stuck recoveries and
 * idle bots (alive and moved < 2 m over five seconds).
 *
 * --npcs adds N always-attacking enemy NPCs (spread over encounters at the
 * map's spawn points, endlessly reinforced) for mixed player + NPC load tests.
 * --mode plays that mode (with its default rules, no score or time limit; team
 * modes split the bots evenly) and reports its objective events: flag takes and
 * captures, hill holds, rounds, Breakthrough's sectors.
 *
 * --prop-boxes: props are their boxes to shots (no shot shapes), the old way, to compare.
 * --fireteams=N (with --mode) plays the Fireteams variant: every bot in a fixed squad of N, bot-led.
 * --warmup=S plays S seconds before measuring. --clump[=R] (two-team modes)
 * then puts every bot on a patch of open ground R m across (default 40) in
 * the middle of the map, each team on its own half, and puts each bot back
 * there when it respawns: everyone sees many enemies at once, the worst case
 * for bot thinking. --variants=spread,clump runs each map both ways.
 * `pnpm bench:96:clump`: 48 v 48 spread and clumped on three maps.
 * Every run also prints process CPU time per tick (avg and p95, measured
 * tick by tick) and a breakdown: bot thinking (perception, decisions, paths,
 * aim, line-of-sight rays), movement, combat (firing and bullets in flight)
 * and the rest. The breakdown is timed by the wall clock, so on a loaded box
 * it is scaled by CPU / wall to compare with the CPU columns.
 */
const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const bots = Math.min(Number(args[0] ?? MAX_PLAYER_SLOTS), MAX_PLAYER_SLOTS);
const seconds = Number(args[1] ?? 60);
const npcs = Number(flags.find((f) => f.startsWith('--npcs='))?.slice(7) ?? 0);
const modeArg = flags.find((f) => f.startsWith('--mode='))?.slice(7);
if (modeArg !== undefined && !isGameMode(modeArg)) throw new Error(`unknown mode ${modeArg}`);
const mode = modeArg as GameMode | undefined;
/** Simulated clients the snapshots are encoded for (the server encodes one copy per connected player). */
const viewers = Number(flags.find((f) => f.startsWith('--viewers='))?.slice(10) ?? 4);
const warmup = Number(flags.find((f) => f.startsWith('--warmup='))?.slice(9) ?? 0);
const clumpFlag = flags.find((f) => f === '--clump' || f.startsWith('--clump='));
const clumpSize = clumpFlag?.includes('=') ? Number(clumpFlag.slice(8)) : 40;
/** --skills=mixed: bots are easy, normal and hard in turn (accuracy is then reported per skill); default all normal. */
const mixedSkills = flags.includes('--skills=mixed');
/** --fireteams=N: the Fireteams variant on (bot-led squads of N: sim/fireteams.ts), with --mode. */
const fireteams = Number(flags.find((f) => f.startsWith('--fireteams='))?.slice(12) ?? 0);
const SKILLS = ['easy', 'normal', 'hard'] as const;
/**
 * --spikes[=MS]: ticks slower than MS (default 12) are broken down section by section (the same sections as
 * the per-tick line, plus garbage collection pauses inside the tick), summed over the spiky ticks and listed
 * for the worst few, so a hiccup can be pinned on bots, moves, mounts, snapshots or GC.
 */
const spikeFlag = flags.find((f) => f === '--spikes' || f.startsWith('--spikes='));
const spikeMs = spikeFlag ? (spikeFlag.includes('=') ? Number(spikeFlag.slice(9)) : 12) : 0;
const variants = (flags.find((f) => f.startsWith('--variants='))?.slice(11).split(',') ?? [clumpFlag ? 'clump' : 'spread']) as ('spread' | 'clump')[];
const here = (p: string) => resolve(process.env.INIT_CWD ?? process.cwd(), p);
const mapPaths = args.length > 2 ? args.slice(2).map(here) : [fileURLToPath(new URL('../../../../maps/phase0_arena.json', import.meta.url))];

await Promise.all([initPhysics(), initNavigation()]);
const rows: string[] = [];
const cpuRows: string[] = [];
const behaviourRows: string[] = [];
for (const mapPath of mapPaths) {
  for (const v of variants) {
    const r = benchMap(mapPath, v === 'clump');
    rows.push(r.row);
    cpuRows.push(r.cpuRow);
  }
}
if (rows.length > 1) {
  console.log('\n| Map | avg ms | p95 ms | max ms | bots ms | moves ms | nav queries/s (failed) | CPU ms | kills | idle | load |\n|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) console.log(r);
  console.log('\nProcess CPU per tick (breakdown scaled from wall clock by CPU / wall):');
  console.log('| Map | layout | CPU avg ms | CPU p95 ms | bot think | (perception | decisions | paths | aim | LOS rays/tick) | movement | combat | rest | kills | load |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of cpuRows) console.log(r);
  console.log('\nBehaviour (spawn deaths: died within 3 s of spawning; coverage: share of the map\'s 21 m regions visited per minute; spread: entropy of where bots were, 1 = evenly everywhere; crowd: most bots in one region, averaged over samples):');
  console.log('| Map | layout | first 15 s: kills (spawn deaths) | spawn deaths % of all | coverage / min | spread | crowd | kills/min | stuck |\n|---|---|---|---|---|---|---|---|---|');
  for (const r of behaviourRows) console.log(r);
}
console.log(`load average ${loadavg().map((l) => l.toFixed(2)).join(' ')} (${cpus().length} cores)`);

function benchMap(mapPath: string, clump: boolean): { row: string; cpuRow: string } {
  const loaded = loadMap(readFileSync(mapPath, 'utf8'));
  if (!loaded.ok) throw new Error('map failed validation');
  const map = loaded.map;
  if (npcs > 0) {
    const spawns = map.entities.filter((e) => e.kind === 'spawn');
    const groups = Math.min(spawns.length, Math.max(1, Math.ceil(npcs / 8)));
    for (let g = 0; g < groups; g++) {
      const size = Math.floor(npcs / groups) + (g < npcs % groups ? 1 : 0);
      map.entities.push({
        ...{ id: `bench_enc_${g}`, kind: 'encounter', position: spawns[(g * 3) % spawns.length]!.position, yaw: 0, faction: 'syndicate' },
        ...{ roster: { trooper: size, gunner: 0, heavy: 0 }, activeCap: size, reinforcements: 100000, perPlayer: 0, respawnSeconds: 0.5, radius: 4, order: 'attack', orderTarget: null, startActive: true, difficulty: 'normal' },
      } as (typeof map.entities)[number]);
    }
  }
  if (mode && !mapCanRun(map, mode)) throw new Error(`${map.metadata.id} can't run ${mode}`);
  const rules = mode ? { ...rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0, ...(fireteams ? { fireteams } : {}) } : undefined;
  // Two-team modes: an even split of the bots (48 v 48 for 96).
  if (rules?.teamSizes?.length === 2) rules.teamSizes = [Math.ceil(bots / 2), Math.floor(bots / 2)];
  // Bullets test props by their shot shapes, as a server's matches do (--prop-boxes: by their boxes, as before).
  const match = new Match(map, rules, 42, flags.includes('--prop-boxes') ? {} : { propMeshes: readPropMesh });
  for (let i = 0; i < bots; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES[mixedSkills ? SKILLS[i % 3]! : 'normal']);
  // The first --viewers bots stand in for players: snapshots are encoded for them, and bots near them move at full detail.
  for (const c of match.combatants().slice(0, viewers)) match.watchers.add(c.slot);
  // What each viewer is sent, as the dedicated server sends it: delta snapshots on a stream of their own, then the
  // WebSocket's per-message deflate (level 3, the server keeping its context): bytes a viewer, raw and on the wire.
  const streams = Array.from({ length: Math.min(viewers, bots) }, () => new SnapshotStream());
  const lastSent: string[] = [];
  const wire = { raw: 0, zipped: 0, snaps: 0 };
  const wireOn = flags.includes('--wire');
  // The connection's context, as a dictionary: the end of the last message (deflate's window is 32 KB).
  const deflated = (i: number, text: string): number => {
    const prev = lastSent[i];
    lastSent[i] = text.slice(-32768);
    return deflateRawSync(text, { level: 3, ...(prev ? { dictionary: Buffer.from(prev) } : {}) }).length;
  };
  const behaviour = new Behaviour(match);
  for (let i = 0; i < warmup * TICK_RATE; i++) behaviour.events(match, match.step());
  if (clump && rules?.teamSizes?.length !== 2) throw new Error('--clump needs a two-team mode (--mode=core.tdm)');
  const area = clump ? clumpArea(match, clumpSize / 2) : null;
  if (area) clumpInto(match, area, undefined, 7);

  const tickMs: number[] = [];
  const aim = new Map<string, { rounds: number; hits: number }>();
  const aiMs: number[] = [];
  let kills = 0;
  let snapMs = 0;
  const objective = new Map<string, number>();
  const count = (ev: GameEvent) => {
    const key = ev.e === 'flag' ? `flag ${ev.a}` : ev.e === 'hill' ? `hill ${ev.a}` : ev.e === 'elim' ? `round ${ev.a}` : ev.e === 'bt' ? `breakthrough ${ev.a}` : null;
    if (key) objective.set(key, (objective.get(key) ?? 0) + 1);
  };
  // Idle: alive for the last five seconds and moved less than 2 m in them.
  const trail = new Map<number, { x: number; z: number }[]>();
  const moved = (t: { x: number; z: number }[]) => Math.hypot(t[t.length - 1]!.x - t[0]!.x, t[t.length - 1]!.z - t[0]!.z);
  let idleSamples = 0;
  let idleChecks = 0;
  const stuckBefore = match.combatants().reduce((s, c) => s + (c.bot?.stuckCount ?? 0), 0);
  const loopsBefore = match.combatants().reduce((s, c) => s + ((c.bot as { stuckLoops?: number } | undefined)?.stuckLoops ?? 0), 0);
  simProfile.reset();
  simProfile.on = true;
  const start = performance.now();
  const cpu0 = process.cpuUsage();
  let pending: GameEvent[] = [];
  const cpuTick: number[] = [];
  let lastCpu = cpu0;
  // Spike breakdown: the profile's sections before each tick, and GC pauses (by start time) to match against ticks.
  const gcs: { start: number; ms: number }[] = [];
  const gcObs = spikeMs ? new PerformanceObserver((list) => list.getEntries().forEach((e: PerformanceEntry) => gcs.push({ start: e.startTime, ms: e.duration }))) : null;
  gcObs?.observe({ entryTypes: ['gc'] });
  const spikes: Spike[] = [];
  const before = new Map<string, number>();
  const beforeN = new Map<string, number>();
  for (let i = 0; i < seconds * TICK_RATE; i++) {
    if (spikeMs) {
      // A per-tick maximum, not a sum: back to nothing before each tick.
      simProfile.ms.set('botThink slowest', 0);
      before.clear();
      for (const [k, v] of simProfile.ms) before.set(k, v);
      beforeN.clear();
      for (const [k, v] of simProfile.n) beforeN.set(k, v);
    }
    const cpuA = spikeMs ? process.cpuUsage() : null;
    const heapA = spikeMs ? getHeapStatistics().used_heap_size : 0;
    const t0 = performance.now();
    const events = match.step();
    // Clumped: respawned bots go straight back into the fight.
    if (area) {
      const back = events.filter((e) => e.e === 'spawn').map((e) => (e as { s: number }).s);
      if (back.length) clumpInto(match, area, back, match.tick);
    }
    for (const e of events) pending.push(e);
    let t1 = performance.now();
    const tStep = t1;
    if (match.tick % SNAPSHOT_INTERVAL_TICKS === 0) {
      const body = match.snapshot(pending);
      const texts = encodeSnapshots(body, Array.from({ length: Math.min(viewers, bots) }, (_, s) => ({ slot: s, ack: match.slots[s]?.lastSeq ?? 0, me: match.privateState(s), stream: streams[s] })));
      pending = [];
      const t2 = performance.now();
      snapMs += t2 - t1;
      t1 = t2;
      // --wire: compressed outside the tick's time (the server's WebSocket deflates off the match's thread).
      wire.snaps++;
      if (wireOn) for (const [i, text] of texts.entries()) {
        wire.raw += text.length;
        wire.zipped += deflated(i, text);
      }
    }
    kills += events.filter((e) => e.e === 'kill').length;
    behaviour.events(match, events);
    if (match.tick % TICK_RATE === 0) behaviour.sample(match);
    // Accuracy per bot skill: rounds fired, and rounds that hit someone (at once, or after flying).
    for (const e of events) {
      if (e.e !== 'shot' && e.e !== 'impact') continue;
      const skill = match.actor(e.s)?.bot?.difficulty.id;
      if (!skill) continue;
      const a = aim.get(skill) ?? aim.set(skill, { rounds: 0, hits: 0 }).get(skill)!;
      if (e.e === 'shot') {
        a.rounds += e.hit.length;
        for (const h of e.hit) if (h !== null) a.hits++;
      } else if (e.hit !== null) a.hits++;
    }
    if (mode) events.forEach(count);
    tickMs.push(t1 - t0);
    if (spikeMs && t1 - t0 > spikeMs) {
      const cpuB = process.cpuUsage(cpuA!);
      // The heap shrank during the tick: a garbage collection ran in it.
      const heapDrop = heapA - getHeapStatistics().used_heap_size;
      const parts = new Map<string, number>();
      for (const [k, v] of simProfile.ms) if (v - (before.get(k) ?? 0) > 0.05) parts.set(k, v - (before.get(k) ?? 0));
      if (t1 - tStep > 0.05) parts.set('snapshot', t1 - tStep);
      // What the step's own laps don't cover (history, the waiting phase, events): the rest of the tick.
      const timed = ['bots', 'scenario', 'players', 'mounts', 'projectiles', 'snapshot'].reduce((a, k) => a + (parts.get(k) ?? 0), 0);
      if (t1 - t0 - timed > 0.05) parts.set('untimed', t1 - t0 - timed);
      const counts = new Map<string, number>();
      for (const [k, v] of simProfile.n) if (v - (beforeN.get(k) ?? 0) > 0) counts.set(k, v - (beforeN.get(k) ?? 0));
      spikes.push({ tick: match.tick, ms: t1 - t0, t0, t1, parts, counts, cpu: (cpuB.user + cpuB.system) / 1000, gcMB: heapDrop > 1e6 ? heapDrop / 1e6 : 0 });
    }
    const nowCpu = process.cpuUsage();
    cpuTick.push((nowCpu.user - lastCpu.user + nowCpu.system - lastCpu.system) / 1000);
    lastCpu = nowCpu;
    aiMs.push(match.lastAiMs);
    if (match.tick % TICK_RATE === 0) {
      for (const c of match.combatants()) {
        let t = trail.get(c.slot);
        if (!t) trail.set(c.slot, (t = []));
        if (!c.alive) t.length = 0;
        else t.push({ x: c.move.pos.x, z: c.move.pos.z });
        if (t.length > 6) t.shift();
        if (t.length === 6 && match.tick > TICK_RATE * 10) {
          idleChecks++;
          if (moved(t) < 2) idleSamples++;
        }
      }
    }
  }
  simProfile.on = false;
  if (gcObs) {
    for (const e of gcObs.takeRecords()) gcs.push({ start: e.startTime, ms: e.duration });
    gcObs.disconnect();
  }
  const wall = (performance.now() - start) / 1000;
  const cpu = process.cpuUsage(cpu0);
  const cpuMs = (cpu.user + cpu.system) / 1000;
  const ticks = tickMs.length;

  const sorted = [...tickMs].sort((a, b) => a - b);
  const pct = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]!;
  const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  const budget = 1000 / TICK_RATE;
  const stuck = match.combatants().reduce((s, c) => s + (c.bot?.stuckCount ?? 0), 0) - stuckBefore;
  const loops = match.combatants().reduce((s, c) => s + ((c.bot as { stuckLoops?: number } | undefined)?.stuckLoops ?? 0), 0) - loopsBefore;
  const per = (k: string) => (simProfile.ms.get(k) ?? 0) / ticks;
  const n = (k: string) => simProfile.n.get(k) ?? 0;
  const idlePct = idleChecks ? (idleSamples / idleChecks) * 100 : 0;
  const idleNow = [...trail.values()].filter((t) => t.length === 6 && moved(t) < 2).length;
  const load = loadavg()[0]!;

  const cpuSorted = [...cpuTick].sort((a, b) => a - b);
  const cpuP95 = cpuSorted[Math.min(cpuSorted.length - 1, Math.floor(cpuSorted.length * 0.95))]!;
  const wallTotal = tickMs.reduce((s, v) => s + v, 0);
  const k = cpuMs / wallTotal;
  const think = per('bots');
  const fire = per('fire');
  const movement = per('players') - fire + per('mounts');
  const combat = fire + per('projectiles');
  const rest = avg(tickMs) - think - movement - combat;
  const c2 = (v: number) => (v * k).toFixed(2);
  console.log(`\n== ${map.metadata.id} ${mode ?? ''} ${clump ? `CLUMPED (${clumpSize} m, ${area!.sides.size} sides, ${[...area!.sides.values()].map((s) => s.length).join('/')} spots)` : 'spread'} | warm-up ${warmup}s | bots ${bots} | npcs ${npcs} (alive at end ${[...match.npcs.values()].filter((c) => c.alive).length}) | simulated ${seconds}s in ${wall.toFixed(2)}s (${(seconds / wall).toFixed(1)}x realtime) | load ${load.toFixed(2)}`);
  console.log(`tick ms  avg ${avg(tickMs).toFixed(3)}  p50 ${pct(0.5).toFixed(3)}  p95 ${pct(0.95).toFixed(3)}  p99 ${pct(0.99).toFixed(3)}  max ${sorted[sorted.length - 1]!.toFixed(3)}  (budget ${budget.toFixed(2)}) | process CPU ${(cpuMs / ticks).toFixed(3)} ms a tick`);
  console.log(`per tick ms: bots ${per('bots').toFixed(2)} (nav ${per('nav').toFixed(2)}) | players ${per('players').toFixed(2)} (character moves ${per('move').toFixed(2)}: ${(n('move') / ticks).toFixed(0)} full + ${(n('moveCoarse') / ticks).toFixed(0)} coarse a tick) | mounts+ambient ${per('mounts').toFixed(2)} (physics broad-phase updates ${per('commit').toFixed(2)}) | projectiles ${per('projectiles').toFixed(2)} | scenario/logic ${per('scenario').toFixed(2)} | snapshots ${(snapMs / ticks).toFixed(2)} (${viewers} viewers)`);
  console.log(`CPU per tick avg ${(cpuMs / ticks).toFixed(3)} p95 ${cpuP95.toFixed(3)} | breakdown (CPU-scaled, x${k.toFixed(2)}): bot think ${c2(think)} [setup ${c2(think - per('botThink'))}, perception ${c2(per('botPerceive'))} (${(n('botPerceive') / ticks).toFixed(1)}/tick), ${(n('botThink') / ticks).toFixed(0)} bots a tick (${(n('botSteer') / ticks).toFixed(0)} only steering, ${(n('botDeferred') / ticks).toFixed(1)} put off by the think budget), decisions ${c2(per('botDecide'))}, paths ${c2(per('botPath'))} (nav ${c2(per('nav'))}), aim ${c2(per('botAim'))}; LOS rays ${c2(per('los'))}] | movement ${c2(movement)} | combat ${c2(combat)} (firing ${c2(fire)}, ${(n('fire') / ticks).toFixed(1)} shots/tick) | rest ${c2(rest)}`);
  const perViewer = (b: number) => b / Math.max(1, Math.min(viewers, bots)) / seconds / 1024;
  if (wireOn) console.log(`snapshots a viewer: ${perViewer(wire.raw).toFixed(1)} KB/s raw, ${perViewer(wire.zipped).toFixed(1)} KB/s deflated (${((perViewer(wire.zipped) * 8) / 1024).toFixed(2)} Mbit/s; ${(wire.raw / Math.max(1, wire.snaps * Math.min(viewers, bots)) / 1024).toFixed(1)} KB a snapshot raw)`);
  console.log(`nav: ${n('nav')} path queries (${(n('nav') / seconds).toFixed(0)}/s), ${n('navFail')} failed | line-of-sight rays ${(n('los') / ticks).toFixed(0)}/tick (+ ${(n('losShared') / ticks).toFixed(0)}/tick answered from the shared sight cache)`);
  // Mounted route clearance (GPT audit S04): bots at the wheel checking a route's fit, timed apart from route search (nav).
  console.log(`mounted route fit: ${per('mountFit').toFixed(3)} ms/tick, ${(n('mountFitCalls') / ticks).toFixed(0)} physics calls/tick | checks done at entry ${n('mountFitEntry')}, on refresh ${n('mountFitRefresh')}, dropped ${n('mountFitDropped')}`);
  console.log(`accuracy (rounds that hit / fired): ${[...aim].sort(([a], [b]) => SKILLS.indexOf(a as never) - SKILLS.indexOf(b as never)).map(([k, a]) => `${k} ${((a.hits / Math.max(1, a.rounds)) * 100).toFixed(1)}% of ${a.rounds}`).join(' | ')}`);
  console.log(`kills ${kills} | bot stuck recoveries ${stuck} (goals given up after getting stuck in a loop: ${loops}) | idle (moved < 2 m in 5 s) ${idlePct.toFixed(1)}% of samples, ${idleNow} at the end`);
  console.log(behaviour.report(match, seconds, kills));
  behaviourRows.push(behaviour.row(map.metadata.id, clump, seconds, kills, stuck));
  if (mode) {
    const scores = [...match.teamScores()].map(([t, s]) => `${t} ${s}`).join(', ');
    console.log(`${mode}: ${[...objective].map(([k, v]) => `${k} ${v}`).join(' | ') || 'no objective events'} | team scores: ${scores}`);
  }
  if (spikeMs) reportSpikes(spikes, gcs, tickMs.length);
  match.destroy();
  const cpuRow = `| ${map.metadata.id} | ${clump ? 'clumped' : 'spread'} | ${(cpuMs / ticks).toFixed(2)} | ${cpuP95.toFixed(1)} | ${c2(think)} | ${c2(per('botPerceive'))} | ${c2(per('botDecide'))} | ${c2(per('botPath'))} | ${c2(per('botAim'))} | ${(n('los') / ticks).toFixed(0)}) | ${c2(movement)} | ${c2(combat)} | ${c2(rest)} | ${kills} | ${load.toFixed(1)} |`;
  return { cpuRow, row: `| ${map.metadata.id}${clump ? ' (clumped)' : ''} | ${avg(tickMs).toFixed(1)} | ${pct(0.95).toFixed(1)} | ${sorted[sorted.length - 1]!.toFixed(0)} | ${per('bots').toFixed(1)} | ${per('move').toFixed(1)} | ${(n('nav') / seconds).toFixed(0)} (${n('navFail')}) | ${(cpuMs / ticks).toFixed(1)} | ${kills} | ${idlePct.toFixed(0)}% | ${load.toFixed(1)} |` };
}


interface Spike {
  tick: number;
  ms: number;
  t0: number;
  t1: number;
  parts: Map<string, number>;
  counts: Map<string, number>;
  /** Process CPU time in the tick (well under `ms`: the process was waiting for a core, the box is loaded). */
  cpu: number;
  /** MB the heap shrank by in the tick (a garbage collection ran), else 0. */
  gcMB: number;
}

/** The spiky ticks' breakdown: what the time went on, on average and for the worst ten (sections overlap: bots holds botThink, nav, los...). */
function reportSpikes(spikes: Spike[], gcs: { start: number; ms: number }[], ticks: number): void {
  const gcIn = (s: { t0: number; t1: number }) => gcs.filter((g) => g.start < s.t1 && g.start + g.ms > s.t0).reduce((a, g) => a + g.ms, 0);
  const total = new Map<string, number>();
  let gcTotal = 0;
  for (const s of spikes) {
    for (const [k, v] of s.parts) total.set(k, (total.get(k) ?? 0) + v);
    gcTotal += gcIn(s);
  }
  const gcAll = gcs.reduce((a, g) => a + g.ms, 0);
  const fmt = (m: Map<string, number>, n = 1) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', ');
  const preempted = spikes.filter((s) => s.cpu < s.ms * 0.6).length;
  const gcd = spikes.filter((s) => s.gcMB > 0).length;
  console.log(`spikes over ${spikeMs} ms: ${spikes.length} of ${ticks} ticks (${((spikes.length / ticks) * 100).toFixed(2)}%) | GC: ${gcs.length} pauses, ${gcAll.toFixed(0)} ms in all (max ${Math.max(0, ...gcs.map((g) => g.ms)).toFixed(1)}), ${gcTotal.toFixed(0)} ms inside spiky ticks | ${preempted} spiky ticks had under 60% of their wall time on the CPU (waiting for a core: the box's load, not the server), ${gcd} had a garbage collection (heap shrank)`);
  if (spikes.length) console.log(`  average spiky tick (ms): ${fmt(total, spikes.length)}, gc ${(gcTotal / spikes.length).toFixed(1)}`);
  for (const s of [...spikes].sort((a, b) => b.ms - a.ms).slice(0, 10)) {
    const c = ['nav', 'navFail', 'navSearch', 'botThink', 'botPerceive', 'los', 'move', 'moveCoarse', 'fire'].map((k) => `${k} ${s.counts.get(k) ?? 0}`).join(' ');
    console.log(`  tick ${s.tick}: ${s.ms.toFixed(1)} ms (CPU ${s.cpu.toFixed(1)}${s.gcMB ? `, GC freed ${s.gcMB.toFixed(0)} MB` : ''}) | ${fmt(s.parts)}${gcIn(s) ? `, gc ${gcIn(s).toFixed(1)}` : ''} | ${c}`);
  }
}
