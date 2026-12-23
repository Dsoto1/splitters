import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, PLAYER, initPhysics, loadMap, rulesForMode, type GameMode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';

/**
 * SPAWN-DOUBLE: with every point a side may use taken, and no room beside the one chosen, a player was put on top of
 * the one standing there. Pantry Raid's Capture the Flag did it at every start: three of the upper shelf's six points
 * are too near its own flag to use, and one of the three left stands in a corner of the shelf.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const far = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Every start of a match: who, where, and how far the nearest player already in was. `filled`: players let in past the sizes. */
function starts(id: string, mode: GameMode, size: number, seed: number, filled = size * 2) {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')));
  if (!r.ok) throw new Error(id);
  const m = new Match(r.map, { ...rulesForMode(r.map, mode), teamSizes: [size, size] }, seed);
  const out: { side: string | null; pos: Vec3; near: number }[] = [];
  const spawn = (m as Any).spawn.bind(m);
  (m as Any).spawn = (c: Combatant) => {
    spawn(c);
    const others = m.combatants().filter((o) => o !== c && o.alive);
    out.push({ side: c.faction, pos: { ...c.move.pos }, near: Math.min(Infinity, ...others.map((o) => far(o.move.pos, c.move.pos))) });
  };
  for (let i = 0; i < filled; i++) m.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
  for (let i = 0; i < 60 && out.length < filled; i++) m.step();
  return { m, out };
}

describe('nobody starts on top of another player', () => {
  // (Team Deathmatch and Diamond Park: the place beside a teammate, with somebody on every place round them.)
  it.each([
    ['pantry_raid', 'core.ctf', 6, [1, 2, 3, 4, 5, 6]],
    ['pantry_raid', 'core.ctf', 12, [1, 2, 3, 4, 5, 6]],
    ['pantry_raid', 'core.tdm', 12, [1, 2]],
    ['diamond_park', 'core.tdm', 12, [1, 2]],
    ['diamond_park', 'core.ctf', 12, [1, 2]],
  ] as const)('%s, %s, %i a side: a body apart, each side on its own floor', (id, mode, size, seeds) => {
    for (const seed of seeds) {
      const { m, out } = starts(id, mode, size, seed);
      expect(out).toHaveLength(size * 2);
      for (const s of out) {
        const at = `seed ${seed}, ${s.side} at ${s.pos.x.toFixed(1)}, ${s.pos.y.toFixed(1)}, ${s.pos.z.toFixed(1)}`;
        expect(s.near, at).toBeGreaterThanOrEqual(PLAYER.radius * 2);
        const own = m.spawnPoints.filter((p) => p.team === s.side);
        expect(Math.min(...own.map((p) => Math.abs(p.pos.y - s.pos.y))), at).toBeLessThan(1);
        expect(m.inPlay(s.pos), at).toBe(true);
      }
    }
  });

  // A host may let in more players than the map's teams are sized for: the points made up for a big match were counted
  // for the sizes, not for who is there, so a full server had none and put people inside each other.
  it.each([
    ['diamond_park', 72],
    ['pantry_raid', 40],
  ] as const)('%s, Capture the Flag 12 a side filled to %i: a body apart', (id, filled) => {
    const { m, out } = starts(id, 'core.ctf', 12, 1, filled);
    expect(out).toHaveLength(filled);
    expect(out.filter((s) => s.near < PLAYER.radius * 2).map((s) => s.pos)).toEqual([]);
    for (const s of out) expect(m.inPlay(s.pos)).toBe(true);
  });
});
