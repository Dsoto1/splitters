// MapMaker: a ladder through several storeys (docs/MAPMAKER_SUPPORTS_LADDERS.md part B, step 1). The Build tool's
// Ladder dragged up climbs up to 6 storeys in one run: one tall ladder, the floors it passes open over its bay (a
// shaft), its landing on the level it reaches; the bots' link runs from its foot to that floor. No new map field: a
// stair's `storeys` (there since stairs were) is what it climbs.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingChecks,
  buildingsOn,
  builtInSetPieces,
  eraseCommand,
  expandSetPieces,
  ladderLinks,
  mapLadders,
  MapDocument as MapSchema,
  newMapDocument,
  openingCommand,
  roomCommand,
  stairCommand,
  stairwells,
  type EditCommand,
  type MapDocument,
} from '../src/index.ts';

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Ladders');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A 2 × 2-bay tower (map bays 2..3 × 2..3) of `n` storeys. */
const tower = (n: number): MapDocument => {
  let doc = blank();
  for (let z = 0; z < n; z++) doc = run(doc, roomCommand(doc, { x0: 2, y0: 2, x1: 3, y1: 3 }, z));
  // (A door in, so its ground floor can be walked to.)
  return run(doc, openingCommand(doc, { bay: [2, 2], side: 'S' }, 0, 'door'));
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
const ladders = (doc: MapDocument) => mapLadders(expandSetPieces(doc, lib).map.entities as Parameters<typeof mapLadders>[0]);

describe('a ladder through several storeys', () => {
  it('a plain click is still the one-storey ladder', () => {
    const doc = tower(2);
    const r = ok(stairCommand(doc, 2, 2, 0, 'ladder', 'E'));
    expect(r.storeys).toBeUndefined();
    const after = applyCommand(doc, r.command);
    expect(ladders(after)).toHaveLength(1);
    expect(ladders(after)[0]!.height).toBe(4);
  });

  it('dragged up three storeys in a tower: one 12 m ladder, a shaft through the floors, arriving on Level 3', () => {
    const doc = tower(4);
    const r = ok(stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 3 }));
    expect(r.storeys).toBe(3);
    const after = applyCommand(doc, r.command);
    expect(MapSchema.safeParse(after).success).toBe(true);
    const b = only(after).def.building;
    expect(b.storeys.find((s) => s.z === 0)!.stairs).toEqual([expect.objectContaining({ kind: 'ladder', storeys: 3 })]);
    const all = ladders(after);
    expect(all).toHaveLength(1);
    expect(all[0]!.height).toBe(12);
    // The floors it passes and the one it reaches are open over its bay.
    const wells = stairwells(b);
    for (const z of [1, 2, 3]) expect(wells.get(z)?.size).toBe(1);
    // Every level can be walked to? The top one is (the ladder arrives there); the ones passed are not reached by it.
    const lost = buildingChecks(b).filter((c) => c.check === 'walkable').flatMap((c) => c.bays.map((q) => q.z));
    expect(lost).not.toContain(0);
    expect(lost).not.toContain(3);
    expect(lost).toContain(1);
    expect(lost).toContain(2);
  });

  it('the bots link runs from its foot to the floor it reaches, and back', () => {
    const doc = tower(4);
    const after = run(doc, stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 3 }));
    const links = ladderLinks(ladders(after));
    expect(links).toHaveLength(2);
    expect(links[0]!.start.y).toBeCloseTo(0);
    expect(links[0]!.end.y).toBeCloseTo(12);
    // The top of the link is over the bay it arrives in (east of the ladder's bay: past x = 8).
    expect(links[0]!.end.x).toBeGreaterThan(8);
  });

  it('on open ground it stands by itself: a landing at the level it reaches, on supports', () => {
    const r = ok(stairCommand(blank(), 5, 5, 0, 'ladder', 'N', lib, { storeys: 2 }));
    const after = applyCommand(blank(), r.command);
    const b = only(after).def.building;
    expect(b.storeys.map((s) => s.z).sort()).toEqual([0, 2]);
    expect(ladders(after)[0]!.height).toBe(8);
    expect(buildingChecks(b).filter((c) => c.check === 'air')).toEqual([]);
  });

  it('never more than 6 storeys', () => {
    const r = ok(stairCommand(blank(), 5, 5, 0, 'ladder', 'N', lib, { storeys: 9 }));
    expect(r.storeys).toBe(6);
    expect(ladders(applyCommand(blank(), r.command))[0]!.height).toBe(24);
  });

  it('refused where a stair stands in its bay on a floor it would pass', () => {
    let doc = tower(3);
    doc = run(doc, stairCommand(doc, 2, 2, 1, 'ladder', 'E'));
    expect(stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 2 })).toMatchObject({ error: expect.stringMatching(/can’t pass/) });
  });

  it('Erase takes the whole run out and the floors close again', () => {
    const doc = tower(4);
    const after = run(doc, stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 3 }));
    const gone = run(after, eraseCommand(after, { kind: 'stair', bay: [2, 2] }, 0));
    expect(ladders(gone)).toHaveLength(0);
    expect(stairwells(only(gone).def.building).size).toBe(0);
  });

  it('other stairs take no storeys from the drag', () => {
    const doc = tower(3);
    const r = ok(stairCommand(doc, 2, 2, 0, 'straight', 'N', lib, { storeys: 2 }));
    expect(r.storeys).toBeUndefined();
  });
});
