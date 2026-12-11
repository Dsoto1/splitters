/**
 * Ladder probe (docs/bots/2026-12-11-ladders.md): whether bots route over a map's ladders and how long they wait at
 * them. Plays a headless match as tools/bots/trace.ts does (read-only: it reads the bots' fields after each tick) and,
 * per ladder, follows every bot whose route goes up or down it:
 *
 * - a visit starts when a bot with the ladder on its route comes within FOOT_ZONE of the end it climbs from;
 * - its wait is the time from then until it is on the rungs; its climb, from then until it steps off the far end;
 * - a visit ends climbed (off the far end), given up (the route no longer uses the ladder, or it walked away) or dead;
 * - the queue is how many bots are at one ladder at once: waiting at its foot, on the rungs or held at its top exit.
 *
 * Also, before the match: a route from each ladder's foot to its top and back (does the navmesh take the ladder?), and
 * the route from each side's spawns to the other's (which ladders it uses).
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/ladders.ts <map id…> [--bots=32] [--seconds=180] [--mode=core.tdm]
 *     [--seed=42] [--out=dir]
 *
 * Writes <out>/<map>-<mode>-<bots>-ladders.json and prints a summary.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, isGameMode, ladderAt, loadMap, mapCanRun, mapLadders, rulesForMode, type GameMode, type Ladder, type Vec3 } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = (k: string, d: string) => flags.find((f) => f.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const counts = opt('bots', '32').split(',').filter(Boolean).map(Number);
const seconds = Number(opt('seconds', '180'));
const seed = Number(opt('seed', '42'));
const modeArg = opt('mode', 'core.tdm');
if (!isGameMode(modeArg)) throw new Error(`unknown mode ${modeArg}`);
const mode = modeArg as GameMode;
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = resolve(process.env.INIT_CWD ?? process.cwd(), opt('out', 'bot-ladders-out'));
mkdirSync(out, { recursive: true });

/** Within this of a ladder's end (m, level) with it on the route: at the ladder. */
const FOOT_ZONE = 3;
/** Away from the ladder this long (ticks) with it off the route: given up. */
const GIVE_UP = TICK_RATE * 2;

await Promise.all([initPhysics(), initNavigation()]);

const hd = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

/** A ladder's two ends as the navmesh links have them (sim/movement.ts ladderLinks). */
function ends(l: Ladder): { foot: Vec3; top: Vec3 } {
  const fx = Math.sin(l.yaw);
  const fz = Math.cos(l.yaw);
  return { foot: { x: l.pos.x + fx * 0.7, y: l.pos.y, z: l.pos.z + fz * 0.7 }, top: { x: l.pos.x - fx * 0.9, y: l.pos.y + l.height, z: l.pos.z - fz * 0.9 } };
}

/** Which ladder a route's steep leg is (index), and which way: +1 up, -1 down. */
function routeLadders(path: readonly Vec3[], from: number, ls: readonly { foot: Vec3; top: Vec3 }[]): [number, number, number][] {
  const found: [number, number, number][] = [];
  for (let i = Math.max(0, from - 1); i + 1 < path.length; i++) {
    const a = path[i]!;
    const b = path[i + 1]!;
    const dy = b.y - a.y;
    if (Math.abs(dy) < 1.5 || Math.abs(dy) < hd(a, b) * 1.5) continue;
    for (let k = 0; k < ls.length; k++) {
      const { foot, top } = ls[k]!;
      const lo = dy > 0 ? a : b;
      const hi = dy > 0 ? b : a;
      if (hd(lo, foot) < 2 && Math.abs(lo.y - foot.y) < 1.5 && hd(hi, top) < 2.5 && Math.abs(hi.y - top.y) < 1.5) found.push([k, dy > 0 ? 1 : -1, i]);
    }
  }
  return found;
}

function makeMatch(text: string, bots: number): Match {
  const loaded = loadMap(text);
  if (!loaded.ok) throw new Error('map failed validation');
  const map = loaded.map;
  if (!mapCanRun(map, mode)) throw new Error(`${map.metadata.id} can't run ${mode}`);
  const rules = { ...rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0 };
  if (rules.teamSizes?.length === 2) rules.teamSizes = [Math.ceil(bots / 2), Math.floor(bots / 2)];
  const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
  for (let i = 0; i < bots; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
  return match;
}

interface Visit {
  ladder: number;
  slot: number;
  side: string;
  dir: number;
  from: number;
  onAt: number;
  offAt: number;
  end: string;
  away: number;
  /** Ticks on the rungs without moving along them (held). */
  held: number;
  doing: string;
}

for (const id of ids) {
  const text = readFileSync(`${root}maps/${id}.json`, 'utf8');
  for (const bots of counts) run(id, text, bots);
}

function run(id: string, text: string, bots: number): void {
  const match = makeMatch(text, bots);
  const m = match as Any;
  const ladders = mapLadders(match.map.entities as Any);
  const ls = ladders.map(ends);
  const nav = m.nav;
  // Static: does a route from each foot to its top (and back) take the ladder, and how long is the way otherwise?
  const statics = ladders.map((l, k) => {
    const { foot, top } = ls[k]!;
    const up = nav.findPath(foot, top);
    const down = nav.findPath(top, foot);
    const len = (p: Vec3[] | null) => (p ? p.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - p[i]!.x, q.y - p[i]!.y, q.z - p[i]!.z), 0) : null);
    return { k, pos: [l.pos.x, l.pos.y, l.pos.z], height: l.height, up: !!up && routeLadders(up, 0, ls).some((r) => r[0] === k && r[1] > 0), upLen: len(up), down: !!down && routeLadders(down, 0, ls).some((r) => r[0] === k && r[1] < 0), downLen: len(down), footOnMesh: !!nav.closestPoint(foot), topOnMesh: !!nav.closestPoint(top) };
  });
  // Static: each side's spawn middle to the other's, and to the map's middle.
  const sides = new Map<string, Vec3[]>();
  for (const e of match.map.entities) {
    if (e.kind !== 'spawn' || !(e as Any).faction) continue;
    const list = sides.get((e as Any).faction) ?? [];
    list.push({ x: e.position[0], y: e.position[1], z: e.position[2] });
    sides.set((e as Any).faction, list);
  }
  const spawnRoutes: Any[] = [];
  const sideList = [...sides.entries()];
  for (const [a, la] of sideList) {
    for (const [b, lb] of sideList) {
      if (a === b) continue;
      const from = la[Math.floor(la.length / 2)]!;
      const to = lb[Math.floor(lb.length / 2)]!;
      const p = nav.findPath(from, to);
      spawnRoutes.push({ from: a, to: b, found: !!p, ladders: p ? routeLadders(p, 0, ls).map((r) => [r[0], r[1]]) : [] });
    }
  }

  const visits: Visit[] = [];
  const open = new Map<string, Visit>();
  const queueTicks: number[][] = ladders.map(() => []);
  const total = seconds * TICK_RATE;
  const t0 = performance.now();
  const lastY = new Map<number, number>();
  for (let i = 0; i < total; i++) {
    match.step();
    const tick = match.tick;
    const atLadder = ladders.map(() => 0);
    for (const c of match.combatants()) {
      const b = c.bot as Any;
      if (!b || c.kind !== 'bot') continue;
      const me = c.move.pos;
      const on = c.alive && c.move.climb ? ladderAt(ladders, me) : null;
      const onK = on ? ladders.indexOf(on) : -1;
      const routes = c.alive && !c.mount && b.path?.length ? routeLadders(b.path, b.pathIndex ?? 0, ls) : [];
      const dy = me.y - (lastY.get(c.slot) ?? me.y);
      lastY.set(c.slot, me.y);
      // Open visits: progress or end.
      for (const [key, v] of open) {
        if (v.slot !== c.slot) continue;
        const { foot, top } = ls[v.ladder]!;
        const far = v.dir > 0 ? top : foot;
        const near = v.dir > 0 ? foot : top;
        if (!c.alive) v.end = 'died';
        else if (onK === v.ladder) {
          if (v.onAt < 0) v.onAt = tick;
          if (Math.abs(dy) < 0.01) v.held++;
          v.away = 0;
        } else if (v.onAt >= 0 && Math.abs(me.y - far.y) < 1.2 && hd(me, far) < 4) v.end = 'climbed';
        else if (v.onAt >= 0 && Math.abs(me.y - near.y) < 1.2) v.end = 'backedOff';
        else if (v.onAt >= 0 && c.move.grounded) v.end = 'fell';
        else {
          const still = routes.some((r) => r[0] === v.ladder && r[1] === v.dir);
          if (!still || hd(me, near) > FOOT_ZONE + 2) v.away++;
          else v.away = 0;
          if (v.away > GIVE_UP) v.end = 'gaveUp';
        }
        if (v.end) {
          v.offAt = tick;
          visits.push(v);
          open.delete(key);
        } else atLadder[v.ladder]!++;
      }
      if (!c.alive) continue;
      // New visits: at a ladder's near end with it next on the route, or on its rungs.
      for (const [k, dir] of routes.length ? [routes[0]!] : onK >= 0 ? [[onK, dy >= 0 ? 1 : -1, 0] as [number, number, number]] : []) {
        const key = `${c.slot}:${k}`;
        if (open.has(key)) continue;
        const near = dir > 0 ? ls[k]!.foot : ls[k]!.top;
        if (onK !== k && (hd(me, near) > FOOT_ZONE || Math.abs(me.y - near.y) > 1.5)) continue;
        open.set(key, { ladder: k, slot: c.slot, side: c.faction ?? '', dir, from: tick, onAt: onK === k ? tick : -1, offAt: -1, end: '', away: 0, held: 0, doing: String(b.doing ?? '') });
        atLadder[k]!++;
      }
    }
    atLadder.forEach((n, k) => queueTicks[k]!.push(n));
  }
  for (const v of open.values()) {
    v.end = 'end';
    v.offAt = total;
    visits.push(v);
  }
  const wall = (performance.now() - t0) / 1000;

  // Summary per ladder.
  const s = (ticks: number) => +(ticks / TICK_RATE).toFixed(2);
  const pct = (xs: number[], q: number) => {
    if (!xs.length) return null;
    const a = [...xs].sort((x, y) => x - y);
    return a[Math.min(a.length - 1, Math.floor(q * a.length))]!;
  };
  const per = ladders.map((l, k) => {
    const vs = visits.filter((v) => v.ladder === k);
    const climbed = vs.filter((v) => v.end === 'climbed');
    const waits = vs.filter((v) => v.onAt >= 0).map((v) => v.onAt - v.from);
    const climbs = climbed.map((v) => v.offAt - v.onAt);
    const q = queueTicks[k]!;
    const busy = q.filter((n) => n > 0).length;
    return {
      k,
      at: [l.pos.x, l.pos.y, l.pos.z],
      height: l.height,
      visits: vs.length,
      up: vs.filter((v) => v.dir > 0).length,
      down: vs.filter((v) => v.dir < 0).length,
      ends: Object.fromEntries([...new Set(vs.map((v) => v.end))].map((e) => [e, vs.filter((v) => v.end === e).length])),
      waitMean: waits.length ? s(waits.reduce((a, b) => a + b, 0) / waits.length) : null,
      waitP95: waits.length ? s(pct(waits, 0.95)!) : null,
      waitMax: waits.length ? s(Math.max(...waits)) : null,
      gaveUpWaitMean: (() => {
        const g = vs.filter((v) => v.end === 'gaveUp' && v.onAt < 0).map((v) => v.offAt - v.from);
        return g.length ? s(g.reduce((a, b) => a + b, 0) / g.length) : null;
      })(),
      climbMean: climbs.length ? s(climbs.reduce((a, b) => a + b, 0) / climbs.length) : null,
      climbMax: climbs.length ? s(Math.max(...climbs)) : null,
      heldMean: climbed.length ? s(climbed.reduce((a, v) => a + v.held, 0) / climbed.length) : null,
      queueMax: Math.max(0, ...q),
      queueMeanBusy: busy ? +(q.reduce((a, b) => a + b, 0) / busy).toFixed(2) : 0,
      busyPct: +((busy / q.length) * 100).toFixed(1),
      threePlusPct: +((q.filter((n) => n >= 3).length / q.length) * 100).toFixed(2),
    };
  });
  const allWaits = visits.filter((v) => v.onAt >= 0).map((v) => v.onAt - v.from);
  const summary = {
    meta: { map: id, mode, bots, seconds, seed, wallSeconds: +wall.toFixed(1) },
    statics,
    spawnRoutes,
    perLadder: per,
    all: {
      visits: visits.length,
      climbed: visits.filter((v) => v.end === 'climbed').length,
      gaveUp: visits.filter((v) => v.end === 'gaveUp').length,
      waitMean: allWaits.length ? s(allWaits.reduce((a, b) => a + b, 0) / allWaits.length) : null,
      waitP95: allWaits.length ? s(pct(allWaits, 0.95)!) : null,
      waitMax: allWaits.length ? s(Math.max(...allWaits)) : null,
      queueMax: Math.max(0, ...per.map((p) => p.queueMax)),
      botSecondsAtLadders: s(queueTicks.reduce((a, q) => a + q.reduce((x, y) => x + y, 0), 0)),
    },
  };
  const file = `${out}/${id}-${mode.replace('core.', '')}-${bots}${seed !== 42 ? `-s${seed}` : ''}-ladders.json`;
  writeFileSync(file, JSON.stringify({ ...summary, visits }));
  console.log(JSON.stringify({ ...summary.meta, statics: summary.statics, spawnRoutes: summary.spawnRoutes }, null, 0));
  console.table(per.map((p) => ({ ...p, at: p.at.map((v) => Math.round(v)).join(','), ends: JSON.stringify(p.ends) })));
  console.log(summary.all, '→', file);
}
