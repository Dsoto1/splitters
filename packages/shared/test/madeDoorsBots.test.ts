// Bots at the doors made of parts, opened by hand (MODULAR-DOORS; docs/BOTS.md, "Doors by hand"): each kind in its own
// doorway, its leaves swinging to either side. They open it once and walk through past the open leaves.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_ELIM_RULES, MADE_DOORS, TICK_RATE, applyCommand, fitDoor, initPhysics, type DoorParts, type MapDocument, type MapEntity, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { EAST, twoRooms } from './kit20.ts';

type Any = any;
type Door = Extract<MapEntity, { kind: 'door' }>;
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const at = (x: number, z = 0): Vec3 => ({ x, y: 0, z });
/** Two rooms with this door between them, its wall cut to fit. */
const fitted = (style: Door['style'], parts?: DoorParts): MapDocument => {
  const e = { id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, startOpen: false, locked: false, auto: false, style, ...(parts ? { parts } : {}) } as Door;
  const doc = twoRooms([]) as MapDocument;
  const fit = fitDoor(doc, e);
  expect(fit.wall, `${style}: stands in the wall`).toBe('side');
  return applyCommand(doc, { kind: 'batch', commands: [{ kind: 'addEntities', entities: [fit.door] }, ...fit.commands] });
};
/** Bots sent from here to there: how many got there, after how long the last (s), and what the door did. */
function walk(map: MapDocument, from: Vec3[], to: Vec3, seconds: number) {
  const m = new Match(map, { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0 }, 3) as Any;
  const team = m.mode.host.teams[0].id;
  from.forEach((_, i) => m.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true, { team }));
  const bots = m.combatants();
  m.mode.botGoal = () => ({ pos: to, radius: 1, push: true });
  for (let t = 0; t < 10 && bots.some((c: Any) => !c.alive); t++) m.step();
  bots.forEach((c: Any, i: number) => Object.assign(c.move.pos, from[i]));
  const out = { opened: 0, shut: 0, there: new Set<number>(), last: 0 };
  for (let t = 1; t <= seconds * TICK_RATE && out.there.size < bots.length; t++) {
    for (const e of m.step()) if (e.e === 'door') out[e.open ? 'opened' : 'shut']++;
    for (const c of bots)
      if (!out.there.has(c.slot) && Math.hypot(c.move.pos.x - to.x, c.move.pos.z - to.z) < 2) {
        out.there.add(c.slot);
        out.last = t / TICK_RATE;
      }
  }
  m.destroy();
  return out;
}

const SHAPES: [string, Door['style'], DoorParts | undefined][] = [...MADE_DOORS.map((s): [string, Door['style'], undefined] => [s, s, undefined]), ['chapel, pointed', 'chapel', { top: 'pointed' }]];

describe('bots at a door made of parts, by hand', () => {
  it.each(SHAPES)('%s: from either side, its leaves to the front, the back or away: opened once, walked through', (name, style, parts) => {
    for (const into of ['front', 'back', 'away'] as const) {
      const map = fitted(style, { ...parts, into });
      for (const [from, to] of [[at(-2), at(10)], [at(10), at(-2)]] as const) {
        const r = walk(map, [from], to, 10);
        const said = `${name} ${into}, from ${from.x}`;
        expect([r.there.size, r.opened, r.shut], said).toEqual([1, 1, 0]);
        expect(r.last, said).toBeLessThan(6);
      }
    }
  });

  it.each(SHAPES)('%s: a squad of four goes through, the door opened once', (name, style, parts) => {
    const r = walk(fitted(style, parts), [at(-2), at(-2, 1.5), at(-2, -1.5), at(0, 0.8)], at(10), 14);
    expect([r.there.size, r.opened, r.shut], name).toEqual([4, 1, 0]);
  });

  it.each(['oak', 'portcullis', 'vault', 'saloon', 'arched', 'painted'] as const)('%s, an older one that moves as it is drawn: from either side, and a squad', (style) => {
    for (const [from, to] of [[at(-2), at(10)], [at(10), at(-2)]] as const) {
      const r = walk(fitted(style), [from], to, 10);
      expect([r.there.size, r.opened, r.shut], `from ${from.x}`).toEqual([1, 1, 0]);
      expect(r.last).toBeLessThan(6);
    }
    const r = walk(fitted(style), [at(-2), at(-2, 1.5), at(-2, -1.5), at(0, 0.8)], at(10), 14);
    expect([r.there.size, r.opened, r.shut]).toEqual([4, 1, 0]);
  });
});
