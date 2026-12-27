// A bot out of its depth with a way out: out of the water first (docs/BOTS.md, "Deep water"). On Norman Shores bots fought on the spot in the lake
// until they were shot, and one that fell off the jetty swam on the spot under its route's next corner, 4 m over its head.
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, getWeapon, horizontalDistance, initPhysics, newTerrain, weaponCode, type MapDocument, type MapEntity, type Vec3 } from '../src/index.ts';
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

/** A river 24 m wide and 2 m deep across the whole map, down to it steps of 0.25 m, as Pharaoh's Reach has it: no way over it but through it. */
function river(): MapDocument {
  const map = makeMap([], [[-30, 0, 0], [30, 0, 0]]);
  const box = (id: string, x: number, y: number, w: number, h: number) => ({ id, kind: 'block', position: [x, y, 0], size: [w, h, 48], material: 'stone' }) as unknown as MapEntity;
  const steps = [-1, 1].flatMap((side) => Array.from({ length: 9 }, (_, i) => box(`step_${side < 0 ? 'w' : 'e'}${i}`, side * (12.2 - i * 0.4), -3, 0.4, 3 - 0.25 * (i + 1))));
  const water = { id: 'water_1', kind: 'water', position: [0, -2.5, 0], size: [28, 2, 48], liquid: 'water' } as MapEntity;
  return { ...map, entities: [...map.entities, box('west', -27.4, -3, 30, 3), box('east', 27.4, -3, 30, 3), box('bed', 0, -3, 30, 0.5), ...steps, water] };
}

/** A fight over that river, the foe on its steps on the far bank, still: how long `b` is out of its depth, how often it goes in, and how near it gets. */
function overRiver(weapon: string, seconds: number) {
  const match = new Match(river(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 }, 1);
  match.addBot('b', { ...CORE_BOT_PROFILES[3]!, tags: [] }, BOT_DIFFICULTIES.normal, true);
  match.addBot('foe', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true);
  const [b, foe] = match.combatants() as [Combatant, Combatant];
  const idle = foe.bot!.think.bind(foe.bot!);
  foe.bot!.think = (v) => ({ ...idle(v), forward: 0, right: 0, buttons: 0 });
  const def = getWeapon(weapon);
  b.weapons.clear();
  b.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  b.current = weaponCode(def);
  b.move = { pos: { x: -11.6, y: -0.7, z: 0 }, velY: 0, grounded: true };
  let deep = 0;
  let went = 0;
  let near = Infinity;
  let was = false;
  let fought = 0;
  for (let t = 0; t < 60 * seconds; t++) {
    foe.move = { pos: { x: 11.6, y: -0.75, z: 0 }, velY: 0, grounded: true };
    foe.health = b.health = 100;
    match.step();
    const now = b.move.pos.y < -1.55;
    if (now) deep++;
    if (now && !was) went++;
    was = now;
    if (b.bot!.state === 'engage') fought++;
    near = Math.min(near, horizontalDistance(b.move.pos, foe.move.pos));
  }
  match.destroy();
  return { deep: deep / 60, went, near, fought: fought / 60 };
}

it('fights a foe over a river from its bank with a rifle, rather than going in and out of the water', () => {
  // (On its way over when it sees the foe: back out, 3 s in all; 18 of the 20 before, in and out four times.)
  const r = overRiver('core.rifle', 20);
  expect(r.fought).toBeGreaterThan(10);
  expect(r.went).toBeLessThanOrEqual(1);
  expect(r.deep).toBeLessThan(5);
});

it('with a gun too short for that it swims over and gets at them', () => {
  const r = overRiver('core.shotgun', 25);
  expect(r.near).toBeLessThan(9);
});
