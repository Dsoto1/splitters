// A bot out of its depth with a way out: out of the water first (docs/BOTS.md, "Deep water"). On Norman Shores bots fought on the spot in the lake
// until they were shot, and one that fell off the jetty swam on the spot under its route's next corner, 4 m over its head.
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, horizontalDistance, initPhysics, newTerrain, type MapDocument, type MapEntity, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A lake 3 m deep and 24 m wide with 45° banks (`ladder`: upright ones, and a ladder at the east side); `jetty`: a deck from the east shore over its middle. */
function lake(jetty: boolean, ladder = false): MapDocument {
  const terrain = newTerrain(96, 1);
  const [x0, z0] = terrain.origin;
  for (let i = 0; i < terrain.heights.length; i++) {
    const x = x0 + (i % terrain.cols) * terrain.spacing;
    const z = z0 + Math.floor(i / terrain.cols) * terrain.spacing;
    terrain.heights[i] = Math.round(100 * Math.max(-3, Math.min(0, (Math.max(Math.abs(x), Math.abs(z)) - 15) * (ladder ? 6 : 1))));
  }
  const map = makeMap([], [[-40, 0, 0], [40, 0, 0]]);
  const water = { id: 'lake_1', kind: 'water', position: [0, -3, 0], size: [36, 2.7, 36], liquid: 'water' } as MapEntity;
  const deck = { id: 'deck_1', kind: 'block', position: [9, -0.2, 0], size: [22, 0.3, 4], material: 'wood' } as unknown as MapEntity;
  const quay = { id: 'quay_1', kind: 'block', position: [14.5, -3, 0], size: [3, 3, 6], material: 'concrete' } as unknown as MapEntity;
  const rungs = { id: 'ladder_1', kind: 'ladder', position: [12.9, -3, 0], yaw: -Math.PI / 2, height: 3 } as unknown as MapEntity;
  return { ...map, terrain, entities: [...map.entities, water, ...(jetty ? [deck] : []), ...(ladder ? [quay, rungs] : [])] };
}

const dry = (c: Combatant) => c.move.grounded && c.move.pos.y > -0.4;

it.each([['a steep bank', false], ['a ladder', true]] as const)('gets out of the water by %s in a fight, rather than fighting on in it', (_, ladder) => {
  const match = new Match(lake(false, ladder), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 }, 1);
  match.addBot('b', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true);
  match.addBot('foe', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true);
  const [b, foe] = match.combatants() as [Combatant, Combatant];
  const idle = foe.bot!.think.bind(foe.bot!);
  foe.bot!.think = (v) => ({ ...idle(v), forward: 0, right: 0, buttons: 0 });
  b.move = { pos: { x: 6, y: -2.9, z: 0 }, velY: 0, grounded: false };
  let out = -1;
  for (let t = 0; t < 60 * 25 && out < 0; t++) {
    foe.move = { pos: ladder ? { x: 8, y: 0, z: 20 } : { x: 24, y: 0, z: 0 }, velY: 0, grounded: true };
    foe.health = b.health = 100;
    match.step();
    if (dry(b)) out = t / 60;
  }
  match.destroy();
  expect(out).toBeGreaterThan(0);
});

it('plans its way anew when it falls off a jetty', () => {
  const match = new Match(lake(true), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 }, 1);
  match.addBot('b', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true);
  const b = match.combatants()[0] as Combatant;
  const goal: Vec3 = { x: 0, y: 0.1, z: 0 };
  const think = b.bot!.think.bind(b.bot!);
  b.bot!.think = (v) => think({ ...v, orderGoal: { pos: goal, radius: 1.5 } } as typeof v);
  b.move = { pos: { x: 24, y: 0, z: 0 }, velY: 0, grounded: true };
  let fell = -1;
  let back = -1;
  for (let t = 0; t < 60 * 60 && back < 0; t++) {
    b.health = 100;
    match.step();
    if (fell < 0 && b.move.pos.x < 8) {
      fell = t;
      b.move = { pos: { x: b.move.pos.x, y: -2.5, z: 0 }, velY: 0, grounded: false };
    } else if (fell >= 0 && dry(b) && horizontalDistance(b.move.pos, goal) < 2) back = (t - fell) / 60;
  }
  match.destroy();
  expect(fell).toBeGreaterThan(0);
  expect(back).toBeGreaterThan(0);
  // (12 s; 17 with the route it had along the jetty.)
  expect(back).toBeLessThan(15);
});
