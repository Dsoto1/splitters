// MapMaker: supports per bay (docs/MAPMAKER_SUPPORTS_LADDERS.md part A; map format v70). A hanging bay's supports can
// be turned off by itself (the bay's card, or Erase on a support post): the posts and beams follow the outline of the
// bays still carried, a post shared with a carried bay stays, the Air check names the bays left hanging, and the
// building's Supports switch keeps the choices under it.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingChecks,
  buildingsOn,
  deriveBuilding,
  eraseCommand,
  MapDocument as MapSchema,
  MAP_FORMAT_VERSION,
  migrateMapDocument,
  newMapDocument,
  roomCommand,
  setRuleCommand,
  supportAt,
  supportsHere,
  supportsHereCommand,
  type EditCommand,
  type MapDocument,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Supports per bay');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A 3 × 1-bay room on Level 1 over open ground (map bays 2..4 × 2): every bay hangs; 8 posts round it. */
const deck = (): MapDocument => run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 4, y1: 2 }, 1));
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
const supports = (doc: MapDocument) => {
  const d = deriveBuilding(only(doc).def.building);
  const parts = d.parts.filter((_, i) => d.rules[i] === 'support') as { kind: string; position: number[]; size: number[] }[];
  // Posts: the tall thin blocks standing from the ground.
  const posts = parts.filter((p) => p.kind === 'block' && p.size[1]! > 2 && p.size[0]! < 1 && p.size[2]! < 1);
  return { n: parts.length, posts: posts.map((p) => `${Math.round(p.position[0]! / 4)},${Math.round(p.position[2]! / 4)}`).sort() };
};
const air = (doc: MapDocument) => buildingChecks(only(doc).def.building).filter((c) => c.check === 'air');

describe('supports per bay (v70)', () => {
  it('the format is v70 and a v69 map migrates as it is', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(70);
    const doc = deck();
    const old = { ...structuredClone(doc), formatVersion: 69 };
    const up = migrateMapDocument(old);
    expect(up.fromVersion).toBe(69);
    expect(up.doc.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(up.doc.setPieceDefs).toEqual(doc.setPieceDefs);
    expect(MapSchema.safeParse(up.doc).success).toBe(true);
  });

  it('every hanging bay is carried to start with: 8 posts, nothing in the air', () => {
    const doc = deck();
    expect(supports(doc).posts).toHaveLength(8);
    expect(air(doc)).toEqual([]);
    expect(supportsHere(doc, 3, 2, 1)).toEqual({ hangs: true, on: true, rule: true });
  });

  it('one end bay off: its two own posts go, the two it shares with the next bay stay', () => {
    const doc = deck();
    const r = ok(supportsHereCommand(doc, [[4, 2]], 1, false));
    expect(r.changed).toBe(1);
    const off = applyCommand(doc, r.command);
    expect(only(off).def.building.storeys.find((s) => s.z === 1)!.noSupports).toHaveLength(1);
    expect(supports(off).posts).toHaveLength(6);
    const before = new Set(supports(doc).posts);
    for (const p of supports(off).posts) expect(before.has(p)).toBe(true);
    expect(MapSchema.safeParse(off).success).toBe(true);
    expect(supportsHere(off, 4, 2, 1)).toEqual({ hangs: true, on: false, rule: true });
  });

  it('the middle bay off: every post stays (each is shared with a carried bay)', () => {
    const doc = deck();
    const off = run(doc, supportsHereCommand(doc, [[3, 2]], 1, false));
    expect(supports(off).posts).toEqual(supports(doc).posts);
  });

  it('the Air check names only the bays whose supports are off', () => {
    const doc = deck();
    const off = run(doc, supportsHereCommand(doc, [[3, 2], [4, 2]], 1, false));
    const found = air(off);
    expect(found).toHaveLength(1);
    expect(found[0]!.bays).toHaveLength(2);
    expect(found[0]!.message).toMatch(/2 bays stand in the air/);
    const one = air(run(doc, supportsHereCommand(doc, [[4, 2]], 1, false)));
    expect(one[0]!.message).toMatch(/1 bay stands in the air/);
  });

  it('all off: no supports; on again brings them back as they were; one undo step each', () => {
    const doc = deck();
    const r = ok(supportsHereCommand(doc, [[2, 2], [3, 2], [4, 2]], 1, false));
    expect(r.changed).toBe(3);
    const off = applyCommand(doc, r.command);
    expect(supports(off).n).toBe(0);
    const on = run(off, supportsHereCommand(off, [[2, 2], [3, 2], [4, 2]], 1, true));
    expect(supports(on)).toEqual(supports(doc));
    expect(only(on).def.building.storeys.find((s) => s.z === 1)!.noSupports).toBeUndefined();
  });

  it("the building's switch is all off, and keeps the per-bay choices under it", () => {
    const doc = deck();
    const part = run(doc, supportsHereCommand(doc, [[4, 2]], 1, false));
    const allOff = run(part, setRuleCommand(part, only(part).placement.id, 'supports', false));
    expect(supports(allOff).n).toBe(0);
    expect(air(allOff)[0]!.bays).toHaveLength(3);
    const back = run(allOff, setRuleCommand(allOff, only(allOff).placement.id, 'supports', true));
    expect(supports(back)).toEqual(supports(part));
  });

  it('refusals: a bay on the ground has nothing to turn off; twice says so', () => {
    const ground = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 3, y1: 2 }, 0));
    expect(supportsHereCommand(ground, [[2, 2]], 0, false)).toMatchObject({ error: expect.stringMatching(/Nothing hangs here/) });
    expect(supportsHere(ground, 2, 2, 0)).toMatchObject({ hangs: false });
    const doc = deck();
    expect(supportsHereCommand(doc, [[2, 2]], 1, true)).toMatchObject({ error: expect.stringMatching(/on here already/) });
    expect(supportsHereCommand(doc, [[9, 9]], 1, false)).toMatchObject({ error: 'No building here' });
  });

  it('Erase on a support post (from the ground level) turns off the bays it carries', () => {
    const doc = deck();
    // The south-west corner of map bay (2, 2): the end post, carrying bay (2, 2) alone.
    const hit = supportAt(doc, 2, 2, 0)!;
    expect(hit.z).toBe(1);
    expect(hit.bays).toHaveLength(1);
    const off = run(doc, eraseCommand(doc, { kind: 'support', corner: [2, 2] }, 0));
    expect(supportsHere(off, 2, 2, 1)).toMatchObject({ on: false });
    expect(supports(off).posts).toHaveLength(6);
    // A post between two bays carries both.
    expect(supportAt(doc, 3, 2, 0)!.bays).toHaveLength(2);
    const both = run(doc, eraseCommand(doc, { kind: 'support', corner: [3, 2] }, 0));
    expect(supports(both).posts).toHaveLength(4);
    // Nothing there once they are off, and nothing where no post stands.
    expect(supportAt(off, 2, 2, 0)).toBeNull();
    expect(eraseCommand(doc, { kind: 'support', corner: [8, 8] }, 0)).toMatchObject({ error: 'No support post here' });
  });

  it('a room joined beside it keeps the choice on its bay', () => {
    const doc = deck();
    const off = run(doc, supportsHereCommand(doc, [[4, 2]], 1, false));
    // A room west of it (the building's frame moves): the bay turned off is still map bay (4, 2).
    const wider = run(off, roomCommand(off, { x0: 0, y0: 2, x1: 1, y1: 2 }, 1));
    expect(buildingsOn(wider)).toHaveLength(1);
    expect(supportsHere(wider, 4, 2, 1)).toMatchObject({ hangs: true, on: false });
    expect(supportsHere(wider, 0, 2, 1)).toMatchObject({ hangs: true, on: true });
  });
});
