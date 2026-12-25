import { beforeAll, describe, expect, it } from 'vitest';
import { Match, initNavigation } from '../src/match.ts';
import { BODY_SIZES, DEFAULT_RULES, initPhysics, type MapDocument } from '../src/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * LADDER-TOP: the rungs lift a body up to half a metre past the ladder's top while it goes in over the edge. Under a low
 * roof there isn't the room: a large body's head came against the roof's edge, and it hung there for as long as it went on
 * climbing, a person as well as a bot (Maple Court's (27, 3.8, 104), Ironhold Prison's four towers).
 */
const tower = (roof: number): MapDocument => {
  const tiles = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[2, 0, 2], [20, 0, 20]]);
  const block = (id: string, position: [number, number, number], size: [number, number, number]) => ({ id, kind: 'block', position, size, yaw: 0, material: 'core.pbr_planks', tint: '#8a6440', behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 }) as unknown as MapDocument['entities'][number];
  map.entities.push(
    block('floor', [12, 0, 12], [5, 3.6, 5]),
    // (Its eaves 0.3 m out over the floor's edge.)
    block('roof', [12, 3.6 + roof, 12], [5.6, 0.2, 5.6]),
    { id: 'ladder', kind: 'ladder', position: [14.75, 0, 12], yaw: Math.PI / 2, height: 3.6, width: 0.9 } as MapDocument['entities'][number],
  );
  return map;
};

/** Seconds a person needs from the ladder's foot onto the floor, holding forward; null: not in 6 s. */
const climb = (roof: number, size: keyof typeof BODY_SIZES, ways?: number[]): number | null => {
  const m = new Match(tower(roof), { ...DEFAULT_RULES['core.tdm'], scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  const me = m.addHuman('p')!;
  m.step();
  Object.assign(me, { size: BODY_SIZES[size].scale });
  me.move = { pos: { x: 15.4, y: 0.02, z: 12 }, velY: 0, grounded: true };
  let up: number | null = null;
  let was = 0.02;
  for (let i = 1; i <= 360 && up === null; i++) {
    m.queueInputs(me.slot, [{ seq: i, forward: 1, right: 0, yaw: -Math.PI / 2, pitch: 0, buttons: 0 }]);
    m.step();
    const dy = me.move.pos.y - was;
    was = me.move.pos.y;
    if (Math.abs(dy) > 5e-4) ways?.push(Math.sign(dy));
    if (me.move.pos.x < 14.1 && me.move.grounded && me.move.pos.y > 3.5) up = i / 60;
  }
  m.destroy();
  return up;
};

describe('the top of a ladder under a low roof', () => {
  it.each(['small', 'standard', 'large'] as const)('a person holding forward gets onto the floor, 2.4 m under its roof: %s', (size) => {
    const t = climb(2.4, size);
    expect(t).not.toBeNull();
    expect(t!).toBeLessThan(3);
  });

  // (Up against the edge, down from it, up again, every tick: 19 turns of 5 cm in a third of a second.)
  it('and doesn\'t shake on the way over the edge, under any roof it fits under', () => {
    const shakes: string[] = [];
    for (const size of ['small', 'standard', 'large'] as const) {
      for (let roof = 1.8 * BODY_SIZES[size].scale + 0.12; roof < 3; roof += 0.06) {
        const ways: number[] = [];
        const t = climb(roof, size, ways);
        const turns = ways.filter((w, i) => i > 0 && w !== ways[i - 1]).length;
        if (t === null || turns > 3) shakes.push(`${size} under ${roof.toFixed(2)}: ${t === null ? 'not up' : `${turns} turns`}`);
      }
    }
    expect(shakes).toEqual([]);
  }, 60000);

  it('and as before with no roof near', () => {
    expect((['small', 'standard', 'large'] as const).map((s) => climb(6, s) !== null)).toEqual([true, true, true]);
  });

  // (The lead's case: the way down from the edge, taken every other tick, shook the body 5 cm up and down.)
  it('with nothing to step onto, a wall behind and a slab over the head, it hangs still', () => {
    const moving: string[] = [];
    for (const size of ['small', 'standard', 'large'] as const) {
      // (From just under its height to where the rungs' half metre has room: over that a body drops off the top and catches it again.)
      const tall = 1.8 * BODY_SIZES[size].scale;
      for (let over = tall - 0.1; over < tall + 0.5; over += 0.05) {
        const map = tower(6);
        map.entities = map.entities.filter((e) => e.id !== 'roof').map((e) => (e.id === 'floor' ? { ...e, size: [5, 9, 5] } : e)) as MapDocument['entities'];
        map.entities.push({ ...map.entities.find((e) => e.id === 'floor')!, id: 'slab', position: [14.5, 3.6 + over, 12], size: [5, 0.3, 5] } as MapDocument['entities'][number]);
        const m = new Match(map, { ...DEFAULT_RULES['core.tdm'], scoreLimit: 0, timeLimitSeconds: 0 }, 1);
        const me = m.addHuman('p')!;
        m.step();
        Object.assign(me, { size: BODY_SIZES[size].scale });
        me.move = { pos: { x: 15.4, y: 0.02, z: 12 }, velY: 0, grounded: true };
        const last: number[] = [];
        for (let i = 1; i <= 240; i++) {
          m.queueInputs(me.slot, [{ seq: i, forward: 1, right: 0, yaw: -Math.PI / 2, pitch: 0, buttons: 0 }]);
          m.step();
          if (i > 180) last.push(me.move.pos.y);
        }
        const by = Math.max(...last) - Math.min(...last);
        if (by > 0.001 || last[0]! < 1) moving.push(`${size}, slab ${over.toFixed(2)} over: ${by.toFixed(3)} m at ${last[0]!.toFixed(2)}`);
        m.destroy();
      }
    }
    expect(moving).toEqual([]);
  }, 60000);
});
