// CORNER-DOOR (docs/QUEUE.md): a door in a corner bay stood 26 cm off the bay's middle on the west and east sides of a
// building, clear of the corner's post, and in the middle on the south and north, its frame in the post. One rule now for
// all four (editor/building.ts). A building made by the older rule stays as it was drawn until its next edit (RulesAge).
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingsOn,
  deriveBuilding,
  derivationOf,
  newMapDocument,
  openingCommand,
  roomCommand,
  rulesAgeOf,
  stairCommand,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type Side,
} from '../src/index.ts';

const ok = (r: { command: EditCommand } | { error: string }): EditCommand => {
  if ('error' in r) throw new Error(r.error);
  return r.command;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r));
const blank = (): MapDocument => {
  const d = newMapDocument('Corners');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
/** A room of 3 × 3 bays (bays 2 to 4) with one opening. */
const room = (bay: [number, number], side: Side, style: 'door' | 'door_arched' | 'door_room' | 'window' = 'door'): BuildingData => {
  let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 4, y1: 4 }, 0));
  doc = run(doc, openingCommand(doc, { bay, side }, 0, style));
  return buildingsOn(doc)[0]!.def.building;
};
/** The opening's middle, and how far it is from its bay's (m, away from the nearer corner of the room). */
const openingOf = (b: BuildingData, side: Side, age: 0 | 1 = 0): { off: number; at: [number, number] } => {
  const d = deriveBuilding(b, undefined, age);
  const q = d.parts.find((p) => p.kind === 'block' && p.doorways?.length);
  if (q?.kind !== 'block') throw new Error('no opening');
  const w = q.doorways![0]!;
  const at: [number, number] = side === 'N' || side === 'S' ? [q.position[0] + w.at, q.position[2]] : [q.position[0], q.position[2] + w.at];
  const run = side === 'N' || side === 'S' ? at[0] : at[1];
  // (Bay k's middle is 4k + 2 from the building's first bay's edge, whichever way it is counted.)
  const mid = Math.round((run - 2) / 4) * 4 + 2;
  return { off: Math.round((run - mid) * 1000) / 1000, at };
};
const CORNERS: [[number, number], Side, 1 | -1][] = [
  [[2, 2], 'S', 1], [[4, 2], 'S', -1], [[2, 4], 'N', 1], [[4, 4], 'N', -1],
  [[2, 2], 'W', 1], [[2, 4], 'W', -1], [[4, 2], 'E', 1], [[4, 4], 'E', -1],
];

describe('a door in a corner bay', () => {
  it('stands as far from the corner on every side, clear of its post', () => {
    for (const style of ['door', 'door_arched'] as const) {
      const offs = CORNERS.map(([bay, side, way]) => way * openingOf(room(bay, side, style), side).off);
      expect(new Set(offs), `${style}: ${offs.join(', ')}`).toHaveProperty('size', 1);
      expect(offs[0]).toBeGreaterThan(0.2);
    }
  });

  it('what has room beside the post stays in the middle: a window, a Room doorway, a door in a bay between', () => {
    for (const [bay, side] of CORNERS) for (const style of ['window', 'door_room'] as const) expect(openingOf(room(bay, side, style), side).off, `${style} ${side}`).toBe(0);
    for (const [bay, side] of [[[3, 2], 'S'], [[3, 4], 'N'], [[2, 3], 'W'], [[4, 3], 'E']] as [[number, number], Side][]) expect(openingOf(room(bay, side), side).off, side).toBe(0);
  });

  it('a building made by the older rule is read by it, doors where they were, until its next edit', () => {
    const b = room([2, 2], 'S');
    expect([openingOf(b, 'S', 1).off, openingOf(b, 'S').off]).toEqual([0, openingOf(room([2, 2], 'W'), 'W').off]);
    let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 4, y1: 4 }, 0));
    doc = run(doc, openingCommand(doc, { bay: [2, 2], side: 'S' }, 0, 'door'));
    const def = doc.setPieceDefs![0]!;
    const old: MapDocument = { ...doc, setPieceDefs: [{ ...def, parts: deriveBuilding(b, undefined, 1).parts }] };
    expect([rulesAgeOf(old.setPieceDefs![0]!), rulesAgeOf(def)]).toEqual([1, 0]);
    expect(derivationOf(old.setPieceDefs![0]!)!.parts).toEqual(old.setPieceDefs![0]!.parts);
    // Where both rules make the same parts, they are today's.
    const plain = room([3, 2], 'S');
    expect(rulesAgeOf({ building: plain, parts: deriveBuilding(plain, undefined, 1).parts })).toBe(0);
    const edited = run(old, stairCommand(old, 4, 4, 0, 'ladder'));
    expect(rulesAgeOf(edited.setPieceDefs![0]!)).toBe(0);
    expect(openingOf(edited.setPieceDefs![0]!.building!, 'S').off).toBeGreaterThan(0.2);
  });

  it('nothing else goes by its number: stairs, posts, roofs and supports of a building without such a door are the same by both', () => {
    for (const roof of ['flat', 'gable', 'hip', 'lean_to'] as const) {
      let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
      doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
      doc = run(doc, stairCommand(doc, 2, 3, 0, 'straight', 'N'));
      const b: BuildingData = { ...buildingsOn(doc)[0]!.def.building, roof };
      expect(b.storeys[0]!.stairs, roof).toHaveLength(1);
      expect(deriveBuilding(b, undefined, 1).parts, roof).toEqual(deriveBuilding(b).parts);
    }
  });
});
