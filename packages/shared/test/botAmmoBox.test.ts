// The map's Ammo Boxes are solid crates the bots' map (the navmesh) doesn't know of (AMMO-BOX-IN-FLOOR): a bot whose way
// leads through one walks round it, and one that is short still goes up to it.
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, rulesForMode, type MapDocument } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { getWeapon, weaponCode } from '../src/sim/weapons.ts';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES } from '../src/bots/profile.ts';
import type { Vec3 } from '../src/math.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** An open yard 40 × 32 m, with an Ammo Box turned `yaw` in its middle (or none). */
const yard = (yaw: number | null): MapDocument => {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
  const map = makeMap(tiles, [[0, 0, 0], [30, 0, 24]]);
  if (yaw !== null) map.entities.push({ id: 'ammo_1', kind: 'pickup', item: 'core.ammo', position: [16, 0, 12], yaw, respawnSeconds: 30 } as unknown as MapDocument['entities'][number]);
  return map;
};

/** A match with one bot in it, set down at `from` with nobody to fight; `each` runs before every tick. */
const alone = (map: MapDocument, seed: number, from: Vec3, look = 'core.vietnamsoldier') => {
  const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [1, 1] }, seed);
  m.addHuman('me');
  // (One look, whatever the roster deals: a middling body, unless a test names another.)
  m.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true, { look });
  const step = () => {
    for (const c of m.combatants()) if (!c.bot) c.alive = false;
    return m.step();
  };
  for (let k = 0; k < 200; k++) step();
  const c = m.combatants().find((q) => q.bot)!;
  c.move = { ...c.move, pos: { ...from }, velY: 0, grounded: true };
  Object.assign(c.bot!, { path: [], goal: null, lastPathTick: -Infinity });
  return { m, c, step };
};

/** How long a bot takes from (7, z) to (25, z), and how long it stood on the way (s). */
const across = (yaw: number | null, z: number, seed: number) => {
  const { m, c, step } = alone(yard(yaw), seed, { x: 7, y: 0.02, z });
  const goal = { x: 25, y: 0, z };
  (m as unknown as { botGoal(c: Combatant): unknown }).botGoal = () => ({ pos: goal, radius: 1 });
  let stood = 0;
  let ticks = 0;
  for (; ticks < 1200; ticks++) {
    // (Full all the way: it has no reason to stop at the box.)
    for (const w of c.weapons.values()) w.reserve = Math.max(w.reserve, 999);
    const was = c.move.pos;
    step();
    if (Math.hypot(c.move.pos.x - was.x, c.move.pos.z - was.z) < 0.01) stood++;
    if (Math.hypot(c.move.pos.x - goal.x, c.move.pos.z - goal.z) < 1.6) break;
  }
  m.destroy();
  return { seconds: ticks / 60, stood: stood / 60 };
};

describe('bots and the Ammo Box', () => {
  it('walk round one in their way instead of into it', () => {
    for (const seed of [2, 3]) {
      const free = across(null, 12, seed);
      for (const yaw of [0, 0.785]) {
        for (const z of [11.6, 12, 12.4]) {
          const r = across(yaw, z, seed);
          expect(r.stood, `stood, yaw ${yaw}, z ${z}, seed ${seed}`).toBeLessThan(0.3);
          expect(r.seconds - free.seconds, `longer, yaw ${yaw}, z ${z}, seed ${seed}`).toBeLessThan(0.4);
        }
      }
    }
  });

  it('still go up to one and refill when they are short, whatever their size', () => {
    // (Small, middling and large. All of middling greed: a box a few steps off was worth less to them than walking on.)
    for (const look of ['core.graffitiraccoon', 'core.vietnamsoldier', 'core.knight']) {
      for (const seed of [2, 3]) {
        for (const from of [{ x: 7, y: 0.02, z: 12 }, { x: 16, y: 0.02, z: 21 }, { x: 23, y: 0.02, z: 5 }]) {
          const { m, c, step } = alone(yard(0.785), seed, from, look);
          for (const w of c.weapons.values()) w.reserve = 0;
          let refilled = false;
          for (let k = 0; k < 1500 && !refilled; k++) refilled = step().some((e) => e.e === 'resupply');
          expect(refilled, `${look}, seed ${seed}, from ${from.x}, ${from.z}`).toBe(true);
          m.destroy();
        }
      }
    }
  }, 60_000);

  /** Past a box, close by, with a rifle and a pistol: whether it stops there to refill. `seen`: it has just lost sight of an enemy. */
  const stops = (rifle: [number, number], pistol: number, seen = false) => {
    const { m, c, step } = alone(yard(0), 2, { x: 7, y: 0.02, z: 13.2 });
    const goal = { x: 25, y: 0, z: 13.2 };
    (m as unknown as { botGoal(c: Combatant): unknown }).botGoal = () => ({ pos: goal, radius: 1, push: true });
    const def = getWeapon('core.rifle');
    c.weapons.set(weaponCode(def), { ...[...c.weapons.values()][0]!, def, mag: rifle[0], reserve: rifle[1] });
    c.throwable = { kind: 'frag', count: 1 };
    let held = false;
    for (let k = 0; k < 900 && !held && c.move.pos.x < 24; k++) {
      for (const w of c.weapons.values()) if (w.def.id === 'core.pistol') w.reserve = pistol;
      if (seen) Object.assign(c.bot!, { lastTargetTick: (m as unknown as { tick: number }).tick });
      step();
      held = !!c.hold;
    }
    m.destroy();
    return held;
  };

  it('stop at one they pass for a gun that is short, not for a pistol beside a full rifle, nor for one a third full', () => {
    expect(stops([30, 20], 96), 'rifle short').toBe(true);
    expect(stops([30, 180], 24), 'only the pistol short').toBe(false);
    expect(stops([30, 60], 96), 'rifle a third full, as it is picked up').toBe(false);
  });

  it('with an enemy only just out of sight they stand there only when they have nothing left to load', () => {
    expect(stops([30, 20], 96, true), 'a few rounds left').toBe(false);
    expect(stops([0, 0], 0, true), 'nothing left').toBe(true);
  });
});
