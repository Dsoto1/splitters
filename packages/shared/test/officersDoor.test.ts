// The officer's door in Aldergrove's upper hall (St. Jasper's step 156; owner, 30 December 2026): shut at the start, not locked, opened by hand; the
// open pair to the long wing and the public stair up to the roof are clear with it shut. In play, with the whole Officer's End Bay round it.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_ELIM_RULES, PhysicsWorld, TICK_RATE, buildMapGeometry, builtInSetPieces, expandSetPieces, initPhysics, type MapDocument, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

type Any = any;
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const bay = (upperDoor: string): MapDocument =>
  expandSetPieces({ ...makeMap([], [[1.5, 0, 6]]), setPieces: [{ id: 'bay', piece: 'setpiece.officer_end_bay', x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', overrides: { options: { upperDoor } } }] }, builtInSetPieces()).map;
const at = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
/** One bot sent from here to there: whether it got there, and what the door did on the way. */
function walk(from: Vec3, to: Vec3, seconds: number) {
  const m = new Match(bay('door'), { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0 }, 3) as Any;
  m.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true, { team: m.mode.host.teams[0].id });
  const [bot] = m.combatants();
  m.mode.botGoal = () => ({ pos: to, radius: 1, push: true });
  for (let t = 0; t < 10 && !bot.alive; t++) m.step();
  Object.assign(bot.move.pos, from);
  const out = { there: false, opened: 0, shut: 0 };
  for (let t = 1; t <= seconds * TICK_RATE && !out.there; t++) {
    for (const e of m.step()) if (e.e === 'door') out[e.open ? 'opened' : 'shut']++;
    const p = bot.move.pos;
    out.there = Math.hypot(p.x - to.x, p.z - to.z) < 1.6 && Math.abs(p.y - to.y) < 1;
  }
  m.destroy();
  return out;
}

const HALL = at(0.5, 4, 5);
const FLAT = at(2.2, 4, -1.6);

describe("the officer's door", () => {
  it('is one dorm door in dark oak, shut, not locked, by hand; without the choice the opening is as it was', () => {
    const doors = bay('door').entities.filter((e) => e.kind === 'door');
    expect(doors).toHaveLength(1);
    expect(doors[0]).toMatchObject({ style: 'dorm', startOpen: false, locked: false, auto: false, parts: { finish: 'walnut', handle: 'knob', metal: 'brass', into: 'back' } });
    expect(bay('open').entities.filter((e) => e.kind === 'door')).toHaveLength(0);
  });

  it('a bot opens it once and walks through, into the flat and out of it', () => {
    expect(walk(HALL, FLAT, 20)).toEqual({ there: true, opened: 1, shut: 0 });
    expect(walk(FLAT, HALL, 20)).toEqual({ there: true, opened: 1, shut: 0 });
  });

  it('with it shut the stair goes on to the attic and the roof, and nobody has to open it', () => {
    expect(walk(at(1.5, 0, 6), at(1.5, 8, 8), 40)).toEqual({ there: true, opened: 0, shut: 0 });
  });

  it('plaster above it and beside it: a round finds no gap round the frame', () => {
    const physics = new PhysicsWorld(buildMapGeometry(bay('door')), null);
    const stopped = (x: number, y: number) => physics.raycastWorld({ x, y, z: 3 }, { x: 0, y: 0, z: -1 }, 1.6) !== null;
    for (const y of [4.1, 5.5, 6.4, 7]) for (const x of [1.22, 3.46]) expect(stopped(x, y), `beside at ${x}, ${y}`).toBe(true);
    for (const x of [1.4, 2.3, 3.2]) expect(stopped(x, 6.8), `above at ${x}`).toBe(true);
    physics.free();
  });
});
