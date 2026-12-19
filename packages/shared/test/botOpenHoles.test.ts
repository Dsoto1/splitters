import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { initPhysics, loadMap, rulesForMode } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { CORE_BOT_PROFILES } from '../src/bots/profile.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Sky Islands' bridges are crumbling slabs (gone 0.9 s after a foot is on them, back after 6 s). With bots no longer
// standing on a slab as it goes (wip/fix-bot-give-way), 121 of the 278 falls left in four 8-minute TDMs were onto ground
// already gone, most of them in a fight (59) or backing off (38): their routes keep off it, but a fight's steps don't
// follow a route. Now no step (a fight's, backing off, a nudge) goes into a hole where such a floor was.
const sky = () => {
  const r = loadMap(readFileSync(new URL('../../../maps/sky_islands.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('Sky Islands does not load');
  return r.map;
};
/** The west bridge's slabs (x -31 to -11 along z 0, tops at y 2.75; solid ground at y 3 either end). */
const WEST = ['block_045', 'block_046', 'block_047', 'block_048', 'block_049', 'block_050'];

it('two bots on either end of a bridge whose slabs are gone fight across the gap without walking into it', () => {
  for (const seed of [1, 2, 3, 4]) {
    const map = sky();
    const match = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, seed);
    const teams = (match as unknown as { teams: { id: string }[] }).teams.map((t) => t.id);
    const a = match.addBot('a', CORE_BOT_PROFILES[0]!, undefined, false, { team: teams[0] })!;
    const b = match.addBot('b', CORE_BOT_PROFILES[1]!, undefined, false, { team: teams[1] })!;
    const sc = (match as unknown as { scenario: { destructibles: Map<string, { id: string; alive: boolean }>; destroy(d: unknown, by: null): void } }).scenario;
    const slabs = [...sc.destructibles.values()].filter((d) => WEST.includes(d.id));
    expect(slabs.length).toBe(WEST.length);
    // (Held gone: one back after 6 s goes again at once.)
    const gone = () => {
      for (const d of slabs) if (d.alive) sc.destroy(d, null);
    };
    for (let i = 0; i < 30; i++) {
      gone();
      match.step();
    }
    a.move.pos = { x: -33, y: 3.05, z: 0 };
    b.move.pos = { x: -9, y: 3.05, z: 0 };
    a.move.velY = b.move.velY = 0;
    let lowest = Infinity;
    for (let i = 0; i < 60 * 8; i++) {
      gone();
      match.step();
      lowest = Math.min(lowest, a.move.pos.y, b.move.pos.y);
    }
    expect({ seed, fell: lowest < 1.5 }).toEqual({ seed, fell: false });
  }
}, 120000);
