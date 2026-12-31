// Four bots on each side of every door, sent through it at once: who comes through, and how long the longest stood still.
//   packages/server/node_modules/.bin/tsx docs/map-briefs/st_johns/scripts/door-bots.mts [map file] [door style]
// A bot's goal is the farthest place behind the door (3.2 m at most) that it can walk to. Sent a fixed 3.2 m on, it was sent behind the back wall of
// Wexcombe's freezers (there is hardly a metre to walk in, before the rack): no way there, so it stopped in the doorway and stood in its fellows' way.
import { readFileSync } from 'node:fs';
import * as S from '../../../../packages/shared/src/index.ts';
import * as M from '../../../../packages/shared/src/match.ts';

const FILE = process.argv[2] ?? new URL('../../../../maps/st_johns.json', import.meta.url).pathname;
await S.initPhysics();
await M.initNavigation();
const map = (S.loadMap(readFileSync(FILE, 'utf8')) as any).map;
const doors = map.entities.map((e: any, i: number) => ({ e, i })).filter(({ e }: any) => e.kind === 'door' && (!process.argv[3] || e.style === process.argv[3]));
const m: any = new M.Match(map, { ...S.DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0, timeLimitSeconds: 0 } as any, 3);
const team = m.mode.host.teams[0].id;
for (let i = 0; i < 8; i++) m.addBot('b' + i, S.CORE_BOT_PROFILES[i % S.CORE_BOT_PROFILES.length], S.BOT_DIFFICULTIES.normal, true, { team });
const bots = m.combatants();
let goal = new Map<any, any>();
m.mode.botGoal = (c: any) => ({ pos: goal.get(c?.slot ?? c) ?? { x: 0, y: 0, z: 0 }, radius: 1, push: true });
for (let t = 0; t < 30 && bots.some((c: any) => !c.alive); t++) m.step();

let [sentAll, throughAll, worst] = [0, 0, 0];
const bad: string[] = [];
for (const { e, i } of doors) {
  const door = m.scenario.doors.get(i);
  door.open = door.target = 0;
  const [n, a] = [[Math.sin(e.yaw), Math.cos(e.yaw)], [Math.cos(e.yaw), -Math.sin(e.yaw)]] as [number[], number[]];
  const at = (d: number, side: number) => ({ x: e.position[0] + n[0]! * d + a[0]! * side, y: e.position[1] + 0.05, z: e.position[2] + n[1]! * d + a[1]! * side });
  const ahead = (p: any) => (p.x - e.position[0]) * n[0]! + (p.z - e.position[2]) * n[1]!;
  /** The length of the way from p to q, if it ends there. */
  const way = (p: any, q: any) => {
    const w = m.nav.findPath(p, q);
    if (!w?.length) return Infinity;
    const end = w.at(-1);
    if (Math.hypot(end.x - q.x, end.z - q.z) > 1 || Math.abs(end.y - q.y) > 1.5) return Infinity;
    return w.slice(1).reduce((sum: number, v: any, k: number) => sum + Math.hypot(v.x - w[k].x, v.z - w[k].z), 0);
  };
  // Behind the door on that side, as far as one can walk (measured from the doorway).
  const behind = (s: number) => [3.2, 2.4, 1.8, 1.2, 0.9].map((d) => at(s * d, 0)).find((q) => way(at(s * 0.3, 0), q) < 6 && m.nav.closestPoint(q, { x: 0.3, y: 1, z: 0.3 }));
  const goals = { 1: behind(1), [-1]: behind(-1) } as Record<number, any>;
  // Up to four places on a side from which the way through is straight.
  const places = (s: number) => {
    const out: any[] = [];
    if (goals[-s]) for (const d of [1.8, 2.4, 3, 3.6, 4.2, 1.2]) for (const side of [0, -0.6, 0.6, -1.2, 1.2]) {
      if (out.length >= 4) return out;
      const p = at(s * d, side);
      if (way(p, goals[-s]) < d + 5) { const q = m.nav.findPath(p, goals[-s])[0]; if (ahead(q) * s > 0.5 && !out.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 0.4)) out.push({ ...q }); }
    }
    return out;
  };
  const starts = [...places(1).map((p) => [p, -1]), ...places(-1).map((p) => [p, 1])] as [any, number][];
  if (!starts.length) { bad.push(`${e.id} ${e.style}: no way through it for a bot`); continue; }
  goal = new Map();
  const act: [any, number][] = [];
  bots.forEach((c: any, k: number) => {
    const s = starts[k];
    Object.assign(c, { alive: true, health: 100 });
    if (!s) { const away = { x: 0, y: 0.1, z: -100 + k }; Object.assign(c.move.pos, away); goal.set(c.slot, away); return; }
    Object.assign(c.move.pos, s[0]);
    if (c.move.vel) Object.assign(c.move.vel, { x: 0, y: 0, z: 0 });
    goal.set(c.slot, goals[s[1]]);
    act.push([c, s[1]]);
  });
  const through = new Set();
  const still = new Map<any, any>();
  let [last, stood] = [0, 0];
  for (let t = 1; t <= 12 * S.TICK_RATE && through.size < act.length; t++) {
    m.step();
    for (const [c, s] of act) {
      if (!c.alive || through.has(c.slot)) continue;
      const p = c.move.pos, w = still.get(c.slot);
      if (ahead(p) * s > 0.55) { through.add(c.slot); last = t / S.TICK_RATE; }
      else if (w && Math.hypot(p.x - w.x, p.z - w.z) < 0.25) stood = Math.max(stood, (t - w.t) / S.TICK_RATE);
      else still.set(c.slot, { x: p.x, z: p.z, t });
    }
  }
  sentAll += act.length; throughAll += through.size; worst = Math.max(worst, stood);
  const line = `${e.id} ${e.style}: ${act.length} sent, ${through.size} through in ${last.toFixed(1)} s, longest stand ${stood.toFixed(1)} s`;
  if (process.argv[3]) console.log(line);
  if (through.size < act.length) bad.push(line);
}
console.log(`${doors.length} doors: ${throughAll} of ${sentAll} bots through, longest stand ${worst.toFixed(1)} s`);
for (const b of bad) console.log('NOT ALL', b);
process.exit(0);
