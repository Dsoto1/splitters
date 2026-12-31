// Sandfall Colosseum with its sixteen street doors opened by hand (owner, 2026-12-30): each is a way through for bots as it was,
// from both sides at once, opened once and never shut on anybody.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_ELIM_RULES, TICK_RATE, initPhysics, loadMap, type MapEntity, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

type Any = any;
type Door = Extract<MapEntity, { kind: 'door' }>;
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

describe("Sandfall's street doors, by hand", () => {
  it('two bots from each side of every one: all through, opened once, never shut', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/sandfall_colosseum.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    const doors = r.map.entities.map((e, i) => ({ e: e as Door, i })).filter(({ e }) => e.kind === 'door' && e.style === 'oak');
    expect(doors).toHaveLength(16);
    expect(doors.filter(({ e }) => e.auto || e.locked || e.startOpen)).toEqual([]);
    const m = new Match(r.map, { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0, timeLimitSeconds: 0 }, 3) as Any;
    const team = m.mode.host.teams[0].id;
    for (let i = 0; i < 4; i++) m.addBot(`bot${i}`, CORE_BOT_PROFILES[i]!, BOT_DIFFICULTIES.normal, true, { team });
    const bots = m.combatants();
    const goals = new Map<number, Vec3>();
    m.mode.botGoal = (c: Any) => ({ pos: goals.get(c.slot)!, radius: 1, push: true });
    for (const c of bots) goals.set(c.slot, { x: 0, y: 0, z: 0 });
    for (let t = 0; t < 30 && bots.some((c: Any) => !c.alive); t++) m.step();
    for (const { e } of doors) {
      const [n, a] = [[Math.sin(e.yaw), Math.cos(e.yaw)], [Math.cos(e.yaw), -Math.sin(e.yaw)]] as const;
      const at = (out: number, along: number): Vec3 => ({ x: e.position[0] + n[0]! * out + a[0]! * along, y: e.position[1] + 0.05, z: e.position[2] + n[1]! * out + a[1]! * along });
      const way = bots.map((_: Any, k: number) => (k < 2 ? 1 : -1));
      bots.forEach((c: Any, k: number) => {
        Object.assign(c.move.pos, at(2.2 * way[k], k % 2 ? 0.7 : -0.7));
        goals.set(c.slot, at(-3 * way[k], 0));
      });
      const seen = { opened: 0, shut: 0 };
      const through = new Set<number>();
      for (let t = 0; t < 8 * TICK_RATE && through.size < bots.length; t++) {
        for (const ev of m.step()) if (ev.e === 'door') seen[ev.open ? 'opened' : 'shut']++;
        bots.forEach((c: Any, k: number) => {
          const out = (c.move.pos.x - e.position[0]) * n[0]! + (c.move.pos.z - e.position[2]) * n[1]!;
          if (out * way[k] < -0.6) through.add(k);
        });
      }
      expect({ through: through.size, ...seen }, `${e.id} at ${e.position}`).toEqual({ through: 4, opened: 1, shut: 0 });
    }
    m.destroy();
  });
});
