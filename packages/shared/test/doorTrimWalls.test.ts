// The walls the doors' trim is fitted to (map/doorTrim.ts) are listed once for a map, not looked for among all its things
// door by door: on St. Jasper's that was a tenth of every edit in MapMaker (perf (mapmaker), 2027-01-01).
import { describe, expect, it } from 'vitest';
import { newMapDocument, type MapDocument, type MapEntity } from '../src/index.ts';
import { doorTrim } from '../src/map/doorTrim.ts';

const thing = (e: object): MapEntity => e as unknown as MapEntity;
const wall = (id: string, z: number, thick: number, doorways = true) => thing({ id, kind: 'block', position: [0, 0, z], size: [6, 3, thick], yaw: 0, material: 'core.stucco', tint: null, behaviour: 'solid', ...(doorways ? { doorways: [{ x: 0, style: 'door' }] } : {}) });
const door = (id: string, z: number) => thing({ id, kind: 'door', position: [0, 0, z], yaw: 0, style: 'dorm' });
const map = (entities: MapEntity[]): MapDocument => ({ ...newMapDocument('Doors'), entities });
/** How deep each door's lining is. */
const depths = (m: MapDocument) => Object.fromEntries(doorTrim(m).filter((b) => b.max[1] > 1).map((b) => [b.sourceId, Math.round((b.max[2] - b.min[2]) * 100) / 100]));

describe("the doors' trim", () => {
  it('is as deep as the first wall with a doorway the door stands in, wherever the wall comes in the list', () => {
    expect(depths(map([door('a', 0), wall('solid', 0, 0.9, false), wall('w1', 0, 0.3), wall('w2', 0, 0.6), wall('w3', 10, 0.5), door('b', 10)]))).toEqual({ a: 0.3, b: 0.5 });
  });

  it("asks a thing that is no wall the same number of times however many doors there are", () => {
    const asked = (doors: number): number => {
      let n = 0;
      const crate = { id: 'crate', position: [50, 0, 50], yaw: 0, get kind() { n++; return 'prop'; } };
      doorTrim(map([thing(crate), ...Array.from({ length: doors }, (_, i) => [wall(`w${i}`, i * 10, 0.3), door(`d${i}`, i * 10)]).flat()]));
      return n;
    };
    expect(asked(40)).toBe(asked(1));
  });
});
