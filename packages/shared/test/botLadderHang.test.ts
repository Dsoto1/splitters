// LADDER-HANG: a bot on a ladder's rungs goes on along its route wherever it looks. Before, its keys were turned by its look: in a fight, or with the ladder's
// foot straight under it, they came out sideways or not at all, and it hung there (52 seconds of a three-minute match on Saltmarsh Harbor's ladder).
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode, type MapDocument, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { VantageBoard } from '../src/bots/vantage.ts';
import { makeMap } from './helpers.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** An open yard, 24 m square, with a block 6 m high in it and a ladder up its front: at x 8, z 12, facing +z. */
function tower(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `yard${x}${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const doc = makeMap(tiles, [
    [0, 0, 0],
    [16, 0, 0],
  ]);
  doc.entities.push({ id: 'tower', kind: 'block', position: [8, 0, 9], size: [8, 6, 6], yaw: 0, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.5, respawnSeconds: null, health: 100 } as MapDocument['entities'][number]);
  doc.entities.push({ id: 'ladder_1', kind: 'ladder', position: [8, 0, 12], yaw: 0, height: 6, width: 0.9 } as MapDocument['entities'][number]);
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

/** A bot sent to `goal`, put on the rungs `y` metres up (0: on the ground before the ladder), an enemy it looks at standing at `foe`: when it stands where it is going, in seconds. */
function arrives(y: number, goal: [number, number, number], foe?: [number, number, number]): number {
  const map = tower();
  const rules = rulesForMode(map, 'core.tdm');
  const m = new Match(map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [1, 1], startingWeapons: [...rules.startingWeapons, 'core.sniper'], weaponSet: 'standard' }, 1) as Any;
  try {
    const bot = m.addBot('climber', CORE_BOT_PROFILES[1]!, BOT_DIFFICULTIES.normal);
    const other = foe ? m.addBot('foe', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal) : null;
    if (other) {
      const think = other.bot.think.bind(other.bot);
      other.bot.think = (v: Any) => ({ ...think(v), forward: 0, right: 0, buttons: 0 });
    }
    m.step();
    const place = ([px, py, pz]: number[]): Vec3 => m.nav.closestPoint({ x: px!, y: py!, z: pz! }, { x: 0.6, y: 0.6, z: 0.6 });
    m.director.setRole(bot.slot, 'sniper');
    m.director.planFor(bot.slot).vantage = new VantageBoard([{ kind: 'sniper', pos: place(goal), yaw: 0, reach: 90, height: 0, score: 2 }]);
    const start = () => (bot.move = { pos: y ? { x: 8, y, z: 12.45 } : place([8, 0, 15]), velY: 0, grounded: !y, climb: !!y });
    const step = () => {
      bot.health = 100;
      if (other) other.move = { pos: { x: foe![0], y: foe![1], z: foe![2] }, velY: 0, grounded: true };
      if (other) other.health = 100;
      m.step();
    };
    start();
    // (Held there until it has seen its enemy.)
    for (let t = 0; other && bot.bot.targetSlot === null; t++) {
      if (t > TICK_RATE * 4) throw new Error('it never saw its enemy');
      bot.bot.yaw = bot.yaw = Math.atan2(foe![0] - 8, foe![2] - 12.45);
      step();
      start();
    }
    for (let t = 0; t < TICK_RATE * 12; t++) {
      step();
      if (bot.move.grounded && Math.abs(bot.move.pos.y - goal[1]) < 0.3) return t / TICK_RATE;
    }
    return Infinity;
  } finally {
    m.destroy();
  }
}

describe('a bot on the rungs', () => {
  it('climbs down to a goal on the ground, its enemy beside the ladder', () => {
    expect(arrives(3, [15, 0, 16])).toBeLessThan(2);
    expect(arrives(3, [15, 0, 16], [18, 0, 12.6])).toBeLessThan(2);
    expect(arrives(3, [1, 0, 16], [-2, 0, 12.6])).toBeLessThan(2);
  });
  it('climbs up to a goal on top, and over the edge there', () => {
    expect(arrives(0, [8, 6, 9])).toBeLessThan(5);
  });
});
