// LADDER-FROM-BEHIND: a bot under the ledge a ladder leads to goes out past the rungs, turns and climbs. Before, its route counted the ladder's foot as reached while it was
// still at the rungs, and it was sent for the top before it had turned to them: it walked back in under the ledge and pushed on there, again and again.
// (docs/bots/2026-12-26-ladder-from-behind.md: the same on St. Jasper's gym, its corner towers, Maple Court and Express Lobby.)
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode, type MapDocument, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { VantageBoard } from '../src/bots/vantage.ts';
import { makeMap } from './helpers.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const block = (id: string, x: number, y: number, z: number, size: [number, number, number]) =>
  ({ id, kind: 'block', position: [x, y, z], size, yaw: 0, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.5, respawnSeconds: null, health: 100 }) as MapDocument['entities'][number];

/**
 * An open yard, 24 m square, with a ledge 4 m up on four posts, open below, and a ladder up to it with nothing behind its rungs: at x 8, z 12, its front to +z.
 * A pillar stands half a metre beside the rungs, so the navmesh ends short of them there: the ladder's foot in a route lies 0.4 m to the other side.
 */
function ledge(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `yard${x}${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const doc = makeMap(tiles, [
    [0, 0, 0],
    [16, 0, 0],
  ]);
  doc.entities.push(block('ledge', 8, 3.7, 8.9, [8, 0.3, 6]));
  [[4.2, 6.1], [11.8, 6.1], [4.2, 11.7], [11.8, 11.7]].forEach(([x, z], i) => doc.entities.push(block(`post_${i}`, x!, 0, z!, [0.3, 3.7, 0.3])));
  doc.entities.push(block('pillar', 8.65, 0, 12.7, [0.3, 2.5, 1.8]));
  doc.entities.push({ id: 'ladder_1', kind: 'ladder', position: [8, 0, 12], yaw: 0, height: 4, width: 0.9 } as MapDocument['entities'][number]);
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

/** One bot sent up to the ledge from `x`, `z` on the ground. Seconds until it is up. */
function up(x: number, z: number): number {
  const map = ledge();
  const rules = rulesForMode(map, 'core.tdm');
  const m = new Match(map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [1, 1], startingWeapons: [...rules.startingWeapons, 'core.sniper'], weaponSet: 'standard' }, 1) as Any;
  try {
    const bot = m.addBot('climber', CORE_BOT_PROFILES[1]!, BOT_DIFFICULTIES.normal);
    m.step();
    const place = (px: number, y: number, pz: number): Vec3 => m.nav.closestPoint({ x: px, y, z: pz }, { x: 0.6, y: 0.6, z: 0.6 });
    m.director.setRole(bot.slot, 'sniper');
    m.director.planFor(bot.slot).vantage = new VantageBoard([{ kind: 'sniper', pos: place(8, 4, 9), yaw: 0, reach: 90, height: 0, score: 2 }]);
    bot.move = { pos: place(x, 0, z), velY: 0, grounded: true };
    for (let t = 0; t < TICK_RATE * 20; t++) {
      m.step();
      if (bot.move.pos.y > 3.7) return t / TICK_RATE;
    }
    return Infinity;
  } finally {
    m.destroy();
  }
}

describe('a ladder with nothing behind its rungs', () => {
  it('from in front: up in a few seconds', () => {
    expect(up(8, 15)).toBeLessThan(4);
  });
  it('from behind, under the ledge it leads to: round to its front and up', () => {
    expect(up(8, 10)).toBeLessThan(4);
    // (Between the rungs and the pillar: from here it went back and forth under the ledge and was never up.)
    expect(up(9.2, 10.8)).toBeLessThan(4);
  });
});
