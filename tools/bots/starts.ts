/**
 * What a start was like the moment it was given, against every other start free then (DM-STARTS; measuring only):
 * `modes.ts --starts`. It wraps Match.spawn and looks after the choice is made, so the match plays the same with and
 * without it. Free-for-all without parties only: the candidates are read as Match.spawn reads them there.
 *
 * A row: { t (s), slot, n (which of its starts), pos, foes: the living enemies [slot, straight m, walk m, sees, looks,
 * comes], free: the other free starts [straight m to the nearest, walk m to the nearest by walking, seen] }. Walks are
 * from the enemy to the start, -1 = no way. `sees`: a clear line eye to eye at any distance; `seen` counts only within
 * SIGHT m, as the choice does. `looks`: the start within 45 degrees of where it faces; `comes`: it moved at 1 m/s or more over the
 * last quarter second, within 45 degrees of the start.
 */
import { TICK_RATE, type Vec3 } from '../../packages/shared/src/index.ts';
import { spawnTaken } from '../../packages/shared/src/sim/spawns.ts';
import type { Match } from '../../packages/shared/src/match.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const SIGHT = 50;
const BACK = Math.round(TICK_RATE / 4);
const r1 = (v: number) => Math.round(v * 10) / 10;
const straight = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const eye = (p: Vec3) => ({ x: p.x, y: p.y + 1.6, z: p.z });

export function watchStarts(match: Match): Any[] {
  const m = match as Any;
  const rows: Any[] = [];
  const begin = m.tick;
  const trail = new Map<number, Vec3[]>();
  const step = m.step.bind(m);
  m.step = (...a: Any[]) => {
    for (const c of m.combatants()) {
      if (!c.alive) { trail.delete(c.slot); continue; }
      const t = trail.get(c.slot) ?? [];
      t.push({ ...c.move.pos });
      if (t.length > BACK) t.shift();
      trail.set(c.slot, t);
    }
    return step(...a);
  };
  const walk = (from: Vec3, to: Vec3): number => {
    const p = m.nav.findPath(from, to) as Vec3[] | null;
    if (!p) return -1;
    let d = 0;
    for (let i = 1; i < p.length; i++) d += straight(p[i - 1]!, p[i]!);
    return d;
  };
  const spawn = m.spawn.bind(m);
  m.spawn = (c: Any) => {
    const used = new Map(m.spawnUsed);
    spawn(c);
    const at = { ...c.move.pos };
    const foes = m.combatants().filter((o: Any) => o !== c && o.alive && m.hostile(c, o));
    const occupants = m.combatants().filter((o: Any) => o !== c && o.alive).map((o: Any) => o.move.pos);
    const shared = m.spawnPoints.filter((s: Any) => s.team === null);
    const points = shared.length && shared.length >= m.combatants().length ? shared : m.spawnPoints;
    const towards = (dx: number, dz: number, o: Any) => {
      const x = at.x - o.move.pos.x, z = at.z - o.move.pos.z;
      return dx * x + dz * z >= Math.SQRT1_2 * Math.hypot(dx, dz) * Math.hypot(x, z);
    };
    const free = points.filter((s: Any) => straight(s.pos, at) > 0.75 && !spawnTaken(s, { occupants, lastUsed: used as Any, tick: m.tick }));
    rows.push({
      t: r1((m.tick - begin) / TICK_RATE), slot: c.slot, n: c.spawns, pos: [r1(at.x), r1(at.y), r1(at.z)], points: points.length,
      foes: foes.map((o: Any) => {
        const old = trail.get(o.slot)?.[0];
        const dx = old ? o.move.pos.x - old.x : 0, dz = old ? o.move.pos.z - old.z : 0;
        const moving = Math.hypot(dx, dz) >= 0.25;
        return [o.slot, r1(straight(o.move.pos, at)), r1(walk(o.move.pos, at)), +m.sees(eye(o.move.pos), eye(at)), +towards(Math.sin(o.yaw), Math.cos(o.yaw), o), +(moving && towards(dx, dz, o))];
      }),
      free: free.map((s: Any) => {
        const ways = foes.map((o: Any) => walk(o.move.pos, s.pos)).filter((d: number) => d >= 0);
        const seen = foes.some((o: Any) => straight(o.move.pos, s.pos) < SIGHT && m.sees(eye(o.move.pos), eye(s.pos)));
        return [foes.length ? r1(Math.min(...foes.map((o: Any) => straight(o.move.pos, s.pos)))) : -1, ways.length ? r1(Math.min(...ways)) : -1, +seen];
      }),
    });
  };
  return rows;
}
