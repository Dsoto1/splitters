// Tanks that gave up driving for no good reason (Iron Maw CTF seed 6 on 7a6df0c22: three give-ups at (-130, 0, 125);
// docs/perf/2026-12-19-s04-vehicle-compare.md, "Reproduction"). Two causes in the driving code, one test each:
// (1) the "getting nowhere" check measured the whole stored route from its first point, so a tank closing on its goal
//     on a route it kept (every refresh came back not fitting) read as stuck after 12 s;
// (2) a road's aim point won over the route even when a wall stood between the vehicle and it, so the tank drove into
//     the wall, backed out, drove in again and gave up.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, initPhysics, type MapDocument, type MapEntity, type MapPath, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const rules = { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, respawnDelayTicks: 100_000 };

/** An open yard of `w` × `h` 8 m tiles (x -4.., z -4..), a tank at `at` facing +x, and anything else. */
function yard(w: number, h: number, at: [number, number], extra: MapEntity[] = [], paths: MapPath[] = []): MapDocument {
  const tiles = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[at[0], 0, at[1] + 6]]);
  return {
    ...map,
    entities: [...map.entities, { id: 'mount_0', kind: 'mount' as const, position: [at[0], 0, at[1]], model: 'tank', yaw: Math.PI / 2, faction: null, respawnSeconds: null }, ...extra],
    paths,
  };
}

/** One bot at the wheel of the tank, sent to `goal`. */
function drive(doc: MapDocument, goal: Vec3) {
  const match = new Match(doc, rules, 1);
  const c = match.addBot('driver', { ...CORE_BOT_PROFILES[3]!, exploration: 0, itemGreed: 0, tags: [] }, BOT_DIFFICULTIES.normal)! as Combatant;
  match.step();
  const m = (match as Any).mounts[0];
  c.move = { pos: { x: m.pos.x, y: m.pos.y + 0.3, z: m.pos.z + 3 }, velY: 0, grounded: true };
  expect((match as Any).enterMount(c)).toBe(true);
  const brain = c.bot as Any;
  brain.roamGoal = { ...goal };
  return { match, m, brain, physics: (match as Any).physics };
}

describe('a bot tank driver gives up only when it is getting nowhere', () => {
  it('closing on its goal on a route it keeps (refreshes that do not fit) is progress, not stuck', () => {
    // 220 m down an open yard: about 20 s at a tank's pace, past the 12 s progress window.
    const goal = { x: 226, y: 0, z: 8 };
    const { match, m, brain, physics } = drive(yard(30, 3, [8, 8]), goal);
    // Into the seat and onto its first route (checked at entry).
    for (let t = 0; t < 120 && !(brain.path.length > 1 && !brain.mountedFit); t++) match.step();
    expect(brain.path.length).toBeGreaterThan(1);
    // From now on every refreshed route reads as not fitting (its hull sweep, the turned boxes), so the driver keeps
    // the route it set off on, as on Iron Maw's drive into the vehicle park.
    const box = physics.boxClear.bind(physics);
    physics.boxClear = (center: Vec3, half: Vec3, skip?: unknown, levelOnly?: boolean, yaw?: number) => (yaw !== undefined ? false : box(center, half, skip, levelOnly, yaw));
    const kept = brain.path;
    let closest = Infinity;
    let stuck = -1;
    for (let t = 0; t < 60 * 30 && brain.state === 'mounted'; t++) {
      match.step();
      closest = Math.min(closest, Math.hypot(m.pos.x - goal.x, m.pos.z - goal.z));
      if (stuck < 0 && brain.drive.stuck) stuck = t;
    }
    expect(brain.path, 'the refreshes did not fit: the route it set off on is kept').toBe(kept);
    expect(stuck, 'never called stuck while closing on its goal').toBe(-1);
    expect(brain.boarding.gaveUp).toBe(0);
    expect(closest, 'it got there').toBeLessThan(16);
  });

  it('a road whose aim point is behind a wall does not drive it into the wall: it keeps to its route', () => {
    // The tank at z 4, going +x to (226, 4). A two-way dirt road (10 m wide) along z 16, within reach of the road
    // (12 m off its line), and between them a wall at z 10 from x 10 to x 110: the road's aim point ahead (on its
    // right-hand half, z about 13.5) is behind the wall; the navmesh route runs along z 4, clear.
    const wall: MapEntity = { id: 'wall', kind: 'block', position: [60, 0, 10], size: [100, 3, 0.6], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 };
    const road: MapPath = { id: 'road', points: [[-4, 0, 16], [236, 0, 16]], closed: false, uses: ['road'], width: 10, style: 'dirt', lay: false };
    const goal = { x: 226, y: 0, z: 4 };
    const { match, m, brain } = drive(yard(30, 5, [8, 4], [wall], [road]), goal);
    let nearest = Infinity;
    let pastWall = -1;
    // (It takes the seat on its next think: 'mounted' from then on.)
    for (let t = 0; t < 60 * 30 && (t < 10 || brain.state === 'mounted'); t++) {
      match.step();
      // How close the tank's middle comes to the wall's face (its half width is about 1.5 m: under that it is against it).
      if (m.pos.x > 8 && m.pos.x < 112) nearest = Math.min(nearest, 10 - 0.3 - m.pos.z);
      if (pastWall < 0 && m.pos.x > 120) pastWall = t;
    }
    expect(nearest, 'kept clear of the wall (not driven into it)').toBeGreaterThan(2.5);
    expect(brain.boarding.gaveUp).toBe(0);
    expect(pastWall, 'drove on past the wall').toBeGreaterThan(0);
  });
});
