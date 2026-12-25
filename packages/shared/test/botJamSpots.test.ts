// JAM-SPOTS (docs/bots/2026-12-24-jam-spots.md): a place where a bot jams again and again is closed to that bot for a
// while (Iron Tide's parked tank, filling a passage), and one on top of a thing with its way on the floor beneath steps
// down first (Undergate Transit's generator).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapDocument, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const block = (id: string, position: [number, number, number], size: [number, number, number]) => ({ id, kind: 'block', position, size, yaw: 0, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.5, respawnSeconds: null, health: 100 });

/** An open yard (x -4..28, z -4..44), the hill at (`hill`) and whatever stands in it. */
function yard(extra: unknown[], hill: [number, number, number] = [6, 0, 38]): MapDocument {
  const tiles = [];
  for (let x = 0; x < 4; x++) for (let y = 0; y < 6; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[6, 0, 2]]) as Any;
  map.metadata.supportedModes = ['core.koth'];
  map.entities.push({ id: 'hill_1', kind: 'hill', position: hill, radius: 3 }, ...extra);
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

const tank = { id: 'mount_0', kind: 'mount', position: [6, 0, 18], model: 'tank', yaw: 0, faction: null, respawnSeconds: null };
/** A wall across the yard at z = 18 with a passage at x 4.2 to 7.8 under a low ceiling (the tank fills it) and, `open`, another at x 22 to 26. */
const wall = (open: boolean) => [block('roof_1', [6, 2.4, 18], [3.6, 0.6, 7]), block('wall_1', [0.1, 0, 18], [8.2, 3, 0.4]), block('wall_2', [14.9, 0, 18], [14.2, 3, 0.4]), open ? block('wall_3', [27, 0, 18], [2, 3, 0.4]) : block('wall_3', [25, 0, 18], [6, 3, 0.4])];

function play(doc: MapDocument, at: Vec3, seconds: number, look?: string, each?: (m: Any, bot: Any, t: number) => void) {
  const m = new Match(doc, { ...DEFAULT_RULES['core.koth'], hillSeconds: 6000, scoreLimit: 0, timeLimitSeconds: 0 }, 3) as Any;
  const bot = m.addBot('b', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true, look ? { look } : undefined)!;
  m.step();
  bot.move = { pos: { ...at }, velY: 0, grounded: true };
  const hill = doc.entities.find((e) => e.kind === 'hill')! as Any;
  let arrived = -1;
  for (let t = 0; t < TICK_RATE * seconds && arrived < 0; t++) {
    // (It walks: the vehicle is no use to it.)
    if (t % 30 === 0) for (const v of m.mounts) bot.bot.giveUpOn(v.index, m.tick);
    m.step();
    each?.(m, bot, t);
    if (Math.hypot(bot.move.pos.x - hill.position[0], bot.move.pos.z - hill.position[2]) < 3) arrived = t / TICK_RATE;
  }
  return { m, bot, arrived };
}

describe('a place where a bot jams again and again', () => {
  it('a tank filling the passage: it takes the other way after three stuck moments', () => {
    const { m, bot, arrived } = play(yard([tank, ...wall(true)]), { x: 6, y: 0, z: 4 }, 60);
    expect(arrived, `stuck ${bot.bot.stuckCount}`).toBeGreaterThan(0);
    expect(bot.bot.stuckCount).toBeLessThan(6);
    m.destroy();
  }, 60000);

  it('with no other way it keeps to the old one, and the place is open again', () => {
    const { m, bot, arrived } = play(yard([tank, ...wall(false)]), { x: 6, y: 0, z: 4 }, 25);
    expect(arrived).toBe(-1);
    expect(bot.bot.stuckLoops).toBeGreaterThan(1);
    expect(bot.bot.jams.length).toBe(0);
    m.destroy();
  }, 60000);

  it('it is closed for that bot alone, and for half a minute', () => {
    let after = 0;
    let route: Vec3[] | null = null;
    const { m } = play(yard([tank, ...wall(true)]), { x: 6, y: 0, z: 4 }, 60, undefined, (mm, b) => {
      if (!b.bot.jams.length || after) return;
      after = mm.tick;
      expect(b.bot.jams[0].until - mm.tick).toBeGreaterThan(TICK_RATE * 29);
      expect(b.bot.jams[0].until - mm.tick).toBeLessThanOrEqual(TICK_RATE * 30);
      route = mm.nav.findPath({ x: 6, y: 0, z: 4 }, { x: 6, y: 0, z: 38 });
    });
    expect(after).toBeGreaterThan(0);
    // Everybody else's route still goes through the passage.
    expect(route!.every((p) => p.x < 10)).toBe(true);
    m.destroy();
  }, 60000);

  it('never the hill itself: jammed beside its goal, nothing is closed', () => {
    const { m, bot } = play(yard([]), { x: 6, y: 0, z: 13 }, 1);
    const b = bot.bot;
    const view = { self: { pos: { x: 6, y: 0, z: 14 } }, hulls: [], tick: m.tick };
    b.closePlace(view, { x: 6, y: 0, z: 17 }, { x: 6, y: 0, z: 16.5 });
    expect(b.jams.length).toBe(0);
    b.closePlace(view, { x: 6, y: 0, z: 17 }, { x: 6, y: 0, z: 30 });
    expect(b.jams.length).toBe(1);
    m.destroy();
  });

  it('closes the hull it stands against, not the ground it stands on', () => {
    // Iron Tide: a large bot between a parked tank's side and a wall found no way back out of the circle round the tank.
    const { m, bot } = play(yard([tank]), { x: 12, y: 0, z: 18 }, 0.1);
    const b = bot.bot as Any;
    const hull = { pos: { x: 6, y: 0, z: 18 }, yaw: 0, half: [1.47, 1, 3.06], kind: 'vehicle', index: 0, alive: true, speed: 0 };
    const me = { x: 7.95, y: 0, z: 17 };
    b.closePlace({ self: { pos: me }, hulls: [hull], tick: m.tick }, { x: 6.8, y: 0, z: 16.5 }, { x: -2, y: 0, z: 18 });
    expect(b.jams.length).toBeGreaterThan(0);
    for (const j of b.jams) expect(Math.hypot(j.pos.x - me.x, j.pos.z - me.z)).toBeGreaterThan(j.r);
    // From end to end of it, and out to its sides.
    for (const [x, z] of [[6, 15.3], [6, 18], [6, 20.7], [7.4, 18], [4.6, 17]] as [number, number][]) expect(b.jams.some((j: Any) => Math.hypot(j.pos.x - x, j.pos.z - z) < j.r), `${x}, ${z}`).toBe(true);
    m.destroy();
  });

  it('a large body whose way round goes under a low roof knows it has to duck there', () => {
    const { m, bot } = play(yard([]), { x: 6, y: 0, z: 4 }, 0.1, 'core.boglurker');
    const b = bot.bot as Any;
    const me = { x: 6, y: 0, z: 12 };
    const to = { x: 6, y: 0, z: 30 };
    for (const low of [true, false]) {
      b.jams = [{ pos: { x: 6, y: 0, z: 18 }, r: 2, until: m.tick + 100 }];
      b.lowRoute = !low;
      const round = [me, { x: 20, y: 0, z: 18 }, to];
      const view = { tick: m.tick, self: { pos: me, size: 1.18 }, nav: { findPathClear: () => round, lastLow: low } };
      expect(b.pastJams(view, to, [me, to])).toBe(round);
      expect(b.lowRoute).toBe(low);
    }
    m.destroy();
  });
});

describe('a bot on a thing with its way on the floor beneath', () => {
  // Undergate Transit's generator, 0.8 m before a doorway: from on top its lintel stops a large body, and there is no
  // room for it between the two. It hopped there for two thirds of the match.
  const map = () => {
    const l = loadMap(readFileSync(new URL('../../../maps/undergate_transit.json', import.meta.url), 'utf8'));
    if (!l.ok) throw new Error('undergate_transit did not load');
    return l.map;
  };

  it('steps down where its body fits, and goes on', () => {
    const off: number[] = [];
    const { m, bot } = play(map(), { x: -7.41, y: 1.7, z: 44.96 }, 25, 'core.boglurker', (_, b, t) => {
      if (b.move.grounded && b.move.pos.y < 0.5) off.push(t / TICK_RATE);
    });
    expect(bot.look).toBe('core.boglurker');
    expect(off[0] ?? 99, `stuck ${bot.bot.stuckCount} at ${JSON.stringify(bot.move.pos)}`).toBeLessThan(6);
    expect(Math.hypot(bot.move.pos.x + 7.41, bot.move.pos.z - 44.96), `stuck ${bot.bot.stuckCount}`).toBeGreaterThan(6);
    m.destroy();
  }, 120000);

  it('steps down first with a door button in mind, too', () => {
    // The button's plan holds for up to 20 s and came first: the bot stayed up there as long as that.
    const door = { min: { x: 900, y: 0, z: 900 }, max: { x: 901, y: 3, z: 901 } };
    const off: number[] = [];
    const { m, bot } = play(map(), { x: -7.41, y: 1.7, z: 44.96 }, 15, 'core.boglurker', (mm, b, t) => {
      const brain = b.bot;
      if (!t) {
        const hill = mm.map.entities.find((e: Any) => e.kind === 'hill').position;
        const think = brain.think.bind(brain);
        // (Somewhere on its way there is a shut door, and this is the button that opens it.)
        brain.think = (view: Any, ...rest: Any[]) => {
          brain.pressPlan = { stand: { x: hill[0], y: hill[1], z: hill[2] }, face: { x: hill[0], y: hill[1] + 1, z: hill[2] }, until: view.tick + 1200, door };
          return think(Object.assign(Object.create(view), { blockers: [...(view.blockers ?? []), door] }), ...rest);
        };
      }
      if (b.move.grounded && b.move.pos.y < 0.5) off.push(t / TICK_RATE);
    });
    expect(bot.bot.pressPlan).not.toBeNull();
    expect(off[0] ?? 99, `stuck ${bot.bot.stuckCount} at ${JSON.stringify(bot.move.pos)}`).toBeLessThan(6);
    m.destroy();
  }, 120000);
});
