// A driver whose shortest way is too narrow for its vehicle takes the next one that isn't, where there is one (BotBrain.roundNarrow). The navmesh's
// shortest way is a person's: at St. Jasper's (2026-12-26) a buggy's driver sent across the school got out before a gap 3 m wide between an oak and the
// obstacle course, 80 m of road round it open, and one on foot beside it left it standing.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, TICK_RATE, horizontalDistance, initPhysics, type MapDocument, type MapEntity, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import type { NavWorld } from '../src/nav/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const GOAL: Vec3 = { x: 20, y: 0, z: 96 };

/**
 * An open yard 104 m by 112 m, `model` at its south end and a wall across it at z 50 with a gap 2 m wide straight ahead; it ends at
 * x 44, so the way round it is 14 m longer. `shut`: it goes on to the yard's side, and the gap is the only way.
 */
function yard(model: string, shut = false): MapDocument {
  const tiles = [];
  for (let x = 0; x < 13; x++) for (let y = 0; y < 14; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[24, 0, 4], [20, 0, 100]]);
  const wall = (id: string, from: number, to: number) => ({ id, kind: 'block', position: [(from + to) / 2, 0, 50], size: [to - from, 4, 0.6], material: 'concrete' }) as unknown as MapEntity;
  const mount = { id: 'mount_0', kind: 'mount', position: [20, 0, 6], model, yaw: 0, faction: null, respawnSeconds: null } as unknown as MapEntity;
  return { ...map, entities: [...map.entities, wall('wall_w', -4, 19), wall('wall_e', 21, shut ? 100 : 44), mount] };
}

type Mount = { pos: Vec3; index: number };

/** One bot at the wheel (`aboard`) or beside it, sent past the wall: when it was first in, when out again, how near the vehicle came to the goal, and how long it took. */
function sent(map: MapDocument, aboard: boolean, seconds: number, seed = 2) {
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, respawnDelayTicks: 100_000 }, seed);
  const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, exploration: 0, itemGreed: 0, tags: [] }, BOT_DIFFICULTIES.normal)! as Combatant;
  match.step();
  const m = (match as unknown as { mounts: Mount[] }).mounts[0]!;
  bot.move = { pos: { x: 22, y: 0, z: 6 }, velY: 0, grounded: true };
  bot.bot!.onSpawn(0);
  if (aboard) expect((match as unknown as { enterMount(c: Combatant): boolean }).enterMount(bot)).toBe(true);
  const brain = bot.bot as unknown as { roamGoal: Vec3 | null };
  let inAt = -1;
  let outAt = -1;
  let near = Infinity;
  let there = -1;
  for (let t = 0; t < TICK_RATE * seconds && there < 0; t++) {
    if (!bot.mount || horizontalDistance(m.pos, GOAL) > 20) brain.roamGoal = { ...GOAL };
    match.step();
    if (bot.mount && inAt < 0) inAt = t;
    if (!bot.mount && inAt >= 0 && outAt < 0) outAt = t;
    near = Math.min(near, horizontalDistance(m.pos, GOAL));
    // (It gets out some 12 m short of where it's sent.)
    if (near < 16) there = t / TICK_RATE;
  }
  match.destroy();
  return { inAt, outAt, near, there };
}

describe("a vehicle's way round a place too narrow for it", () => {
  it.each(['troop_buggy', 'speeder', 'hauler'])('the driver of a %s goes round the wall, not to its gap and out', (model) => {
    const r = sent(yard(model), true, 40);
    expect(r.outAt).toBe(-1);
    expect(r.there).toBeGreaterThan(0);
  });

  it('a bot beside it boards it for that way', () => {
    const r = sent(yard('troop_buggy'), false, 60);
    expect(r.inAt).toBeGreaterThanOrEqual(0);
    expect(r.there).toBeGreaterThan(0);
  });

  it('over wide open ground the way round closed places is close to the shortest', () => {
    // (Its corners were the middles of the ground's far edges: 140 m here, where 104 do.)
    const match = new Match(yard('hauler'), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0 }, 2);
    match.step();
    const nav = (match as unknown as { nav: NavWorld }).nav;
    const from = { x: 20, y: 0, z: 6 };
    const shut = [{ pos: { x: 20, y: 0, z: 50 }, r: 2.5 }, { pos: { x: 43.6, y: 0, z: 46.9 }, r: 2.5 }];
    const way = nav.findPathClear(from, GOAL, shut)!;
    expect(way).toBeTruthy();
    expect(way.slice(1).reduce((m, p, i) => m + horizontalDistance(way[i]!, p), 0)).toBeLessThan(112);
    match.destroy();
  });

  it('with the gap the only way, it still gets out short of it', () => {
    const r = sent(yard('hauler', true), true, 12);
    expect(r.outAt).toBeGreaterThan(0);
    expect(r.near).toBeGreaterThan(46);
  });
});
