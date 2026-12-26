// A bot on a craft that rides on water has no road route: it heads straight for its goal. A dock on that line held it for
// good: it backed out straight, ran into the same place, gave up and got out into the water (Norman Shores' berths,
// docs/BOTS.md, "Vehicles").
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_USE, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, FLOAT, horizontalDistance, initPhysics, type MapDocument, type MapEntity, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const SURFACE = 1.5;

/** A flooded yard, 56 × 40 m; the craft lies in the corner of an L-shaped dock, between it and the goal. */
function berth(dock: boolean): MapDocument {
  const tiles = [];
  for (let x = 0; x < 7; x++) for (let y = 0; y < 5; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  const block = (id: string, position: [number, number, number], size: [number, number, number]) => ({ id, kind: 'block', position, size, material: 'wood' }) as unknown as MapEntity;
  return {
    ...map,
    entities: [
      ...map.entities,
      { id: 'lake_1', kind: 'water', position: [24, 0, 16], size: [52, SURFACE, 36], liquid: 'water' },
      { id: 'mount_0', kind: 'mount', position: [30, SURFACE - FLOAT.draft, 16], model: 'hover_bike', yaw: -Math.PI / 2, faction: null, respawnSeconds: null, onWater: true } as MapEntity,
      ...(dock ? [block('dock_1', [26, 0, 14], [2, SURFACE + 0.6, 10]), block('dock_2', [31, 0, 11], [11, SURFACE + 0.6, 3])] : []),
    ],
  };
}

/** Seconds until the bot at the wheel is within 14 m of the goal (where a driver gets out), or null: it got out before. */
function crossing(map: MapDocument, goal: Vec3): number | null {
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 }, 1);
  match.addBot('b', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true);
  const c = match.combatants()[0] as Combatant;
  const m = (match as unknown as { mounts: { pos: Vec3 }[] }).mounts[0]!;
  const think = c.bot!.think.bind(c.bot!);
  c.bot!.think = (v) => {
    (c.bot as unknown as { roamGoal: Vec3 }).roamGoal = { ...goal };
    const i = think({ ...v, orderGoal: undefined } as typeof v);
    return c.mount ? i : { ...i, forward: 0, right: 0, buttons: match.tick % 10 === 0 ? BUTTON_USE : 0 };
  };
  let aboard = -1;
  let at: number | null = null;
  for (let t = 0; t < 60 * 40; t++) {
    if (!c.mount && aboard < 0) c.move = { pos: { x: m.pos.x + 1, y: SURFACE + 0.2, z: m.pos.z + 1.2 }, velY: 0, grounded: true };
    match.step();
    if (c.mount && aboard < 0) aboard = t;
    if (aboard >= 0 && horizontalDistance(m.pos, goal) < 14) at = (t - aboard) / 60;
    if (at !== null || (aboard >= 0 && !c.mount)) break;
  }
  match.destroy();
  return at;
}

it('a craft on open water gets to its goal; one with a dock on the way gets round it', () => {
  const goal = { x: 2, y: SURFACE, z: 12 };
  expect(crossing(berth(false), goal)).not.toBeNull();
  const round = crossing(berth(true), goal);
  expect(round).not.toBeNull();
  expect(round!).toBeLessThan(25);
});
