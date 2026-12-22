// MapMaker phase 1 step 2 (docs/MAPMAKER_BUILD_TOOL.md section 9): an edit redraws only the changed piece. Set pieces
// keep their parts between edits (the same objects for every piece the edit left alone), editRegion finds where an
// edit changed the map from that, and the face cache pairs each box with the same one before it.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildMapGeometry,
  builtInSetPieces,
  buildingsOn,
  editRegion,
  groundRegion,
  newTerrain,
  boxesPrint,
  buildMapDecor,
  facesFromHanded,
  handFaces,
  handPackedFaces,
  packFaces,
  unpackFaces,
  expandSetPieces,
  inEditRegion,
  newMapDocument,
  openingCommand,
  regionTest,
  roomCommand,
  updateVisibleFaces,
  visibleFaces,
  type EditCommand,
  type MapDocument,
} from '../src/index.ts';

const setPieceLibrary = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);

/** Twelve one-bay buildings in a row, 16 bays (64 m) apart. */
function town(): MapDocument {
  const d = newMapDocument('Region');
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
  for (let i = 0; i < 12; i++) doc = run(doc, roomCommand(doc, { x0: i * 16, y0: 0, x1: i * 16, y1: 0 }, 0));
  return doc;
}

describe('an edit to one set piece', () => {
  const before = town();
  const after = run(before, openingCommand(before, { bay: [16 * 5, 0], side: 'S' }, 0, 'door'));
  const a = expandSetPieces(before, setPieceLibrary).map;
  const b = expandSetPieces(after, setPieceLibrary).map;

  it('expands that piece again and keeps every other piece’s parts as the same objects', () => {
    expect(buildingsOn(after)).toHaveLength(12);
    const kept = new Set(a.entities);
    const changed = b.entities.filter((e) => !kept.has(e));
    expect(changed.length).toBeGreaterThan(0);
    const edited = after.setPieces!.find((p) => !before.setPieces!.includes(p))!;
    expect(changed.every((e) => e.id.startsWith(`sp_${edited.id}_`))).toBe(true);
  });

  it('editRegion is the edited building and a cell round it; elsewhere nothing changed', () => {
    const region = editRegion(a, b, buildMapGeometry(a), buildMapGeometry(b))!;
    expect(region.length).toBeGreaterThan(0);
    expect(inEditRegion(region, 322, 2)).toBe(true);
    expect(inEditRegion(region, 322 - 64, 2)).toBe(false);
    expect(inEditRegion(region, 322 + 64, 2)).toBe(false);
    expect(inEditRegion(region, 2, 2)).toBe(false);
  });

  it('editRegion: the same map is no change; another grid or theme is everything', () => {
    expect(editRegion(a, a, [], [])).toEqual([]);
    expect(editRegion(null, b, [], [])).toBeNull();
    expect(editRegion(a, { ...b, classicStructure: { ...b.classicStructure, theme: 'castle' } }, [], [])).toBeNull();
  });

  it('the face cache after the edit draws what a full pass draws', () => {
    const boxesA = buildMapGeometry(a);
    const boxesB = buildMapGeometry(b);
    const cache = updateVisibleFaces(updateVisibleFaces(null, boxesA), boxesB);
    expect(cache.full).toBe(false);
    const sig = (fs: { box: number; corners: number[][] }[]) => fs.map((f) => `${f.box}:${f.corners.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(';')}`).sort();
    expect(sig(cache.faces)).toEqual(sig(visibleFaces(boxesB)));
  });

  it('the faces taken away and added turn the faces before into the faces after', () => {
    const first = updateVisibleFaces(null, buildMapGeometry(a));
    const cache = updateVisibleFaces(first, buildMapGeometry(b));
    expect(cache.removed!.length).toBeGreaterThan(0);
    expect(cache.added!.length).toBeGreaterThan(0);
    const gone = new Set(cache.removed!.map((f) => f.corners));
    const kept = first.faces.filter((f) => !gone.has(f.corners)).map((f) => f.corners);
    const after = new Set(cache.faces.map((f) => f.corners));
    expect(new Set([...kept, ...cache.added!.map((f) => f.corners)])).toEqual(after);
    expect(kept.length + cache.added!.length).toBe(cache.faces.length);
  });

  it('a Test draws from the faces MapMaker handed over: the same as a full pass, its breakable walls left out', () => {
    const boxes = [...buildMapGeometry(b), ...buildMapDecor(b)];
    // (Play draws some boxes apart: the list less a few, as the game view's build.)
    const played = boxes.filter((_, i) => i % 50 !== 7);
    const sig = (fs: { box: number; corners: number[][] }[]) => fs.map((f) => `${f.box}:${f.corners.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(';')}`).sort();
    const want = sig(visibleFaces(played));
    // The editor's own faces.
    handFaces(updateVisibleFaces(null, boxes));
    expect(sig(facesFromHanded(played, boxes))).toEqual(want);
    // Faces packed by the check's worker for the whole list: taken when the print fits, and as they were.
    const all = visibleFaces(boxes);
    expect(unpackFaces(packFaces(all))).toEqual(all);
    handFaces(null);
    handPackedFaces(boxesPrint(boxes), packFaces(all));
    expect(sig(facesFromHanded(played, boxes))).toEqual(want);
    // Another list's: not taken (a full pass).
    handFaces(null);
    handPackedFaces(boxesPrint(boxes) + 1, packFaces(all));
    expect(sig(facesFromHanded(played, boxes))).toEqual(want);
    handPackedFaces(0, null);
    expect(boxesPrint(played)).not.toBe(boxesPrint(boxes));
  });
});

// A structure's Save (docs/STRUCTURE_DESIGNER.md section 15): its copies' Fit pads move some heights, and only the
// props near them are bedded again.
describe('where the ground moved', () => {
  it('each run of changed heights, a cell and the reach wider; null for another grid', () => {
    const a = newTerrain(20, 2);
    const b = { ...a, heights: [...a.heights] };
    const cols = a.cols;
    for (const c of [5, 6, 7]) b.heights[4 * cols + c] = 50;
    const region = groundRegion(a, b, 6)!;
    expect(region).toHaveLength(1);
    const [x0, z0, x1, z1] = region[0]!;
    const at = (c: number) => a.origin[0] + c * a.spacing;
    expect([x0, x1]).toEqual([at(4) - 6, at(8) + 6]);
    expect([z0, z1]).toEqual([a.origin[1] + 3 * 2 - 6, a.origin[1] + 5 * 2 + 6]);
    expect(inEditRegion(region, at(6), a.origin[1] + 8)).toBe(true);
    expect(inEditRegion(region, at(6) + 20, a.origin[1] + 8)).toBe(false);
    expect(groundRegion(a, a)).toEqual([]);
    expect(groundRegion(a, newTerrain(24, 2))).toBeNull();
    expect(groundRegion(null, a)).toBeNull();
  });
});


describe("a Save's redraw keeps what the ground change didn't reach (docs/FLAKES.md, Save with 10 copies)", () => {
  it('cutsRegion: only the cuts added or taken away, widened', async () => {
    const { cutsRegion } = await import('../src/editor/editRegion.ts');
    const a = { min: [0, -4, 0], max: [4, 0, 4] };
    const b = { min: [10, -4, 10], max: [14, 0, 14] };
    expect(cutsRegion([a], [{ min: [0, -4, 0], max: [4, 0, 4] }])).toEqual([]);
    expect(cutsRegion([a], [a, b], 1)).toEqual([[9, 9, 15, 15]]);
    expect(cutsRegion([a, b], [b], 0)).toEqual([[0, 0, 4, 4]]);
  });

  it('pathsMeet: a path meets a changed rectangle within half its width and the margin, and not further', async () => {
    const { pathsMeet } = await import('../src/editor/editRegion.ts');
    const road = { points: [[0, 0, 0], [100, 0, 0]], width: 6 };
    expect(pathsMeet([], [road], 8)).toBe(false);
    // 3 m half width + 8 m margin: a change 10 m off the line meets it, 12 m off doesn't.
    expect(pathsMeet([[40, 10, 44, 14]], [road], 8)).toBe(true);
    expect(pathsMeet([[40, 12, 44, 16]], [road], 8)).toBe(false);
    expect(pathsMeet([[-30, -2, -12, 2]], [road], 8)).toBe(false);
    expect(pathsMeet([[-30, -2, -10, 2]], [road], 8)).toBe(true);
    // An L: its box covers the corner opposite its bend, its stretches don't.
    const bend = { points: [[0, 0, 0], [100, 0, 0], [100, 0, 100]], width: 4 };
    expect(pathsMeet([[20, 60, 30, 70]], [bend], 8)).toBe(false);
    expect(pathsMeet([[20, 60, 30, 70]], [{ ...bend, closed: true }], 8)).toBe(true);
    expect(pathsMeet([[105, 40, 110, 50]], [bend], 8)).toBe(true);
  });

  it("groundRegion of a Fit pad's change stays round the pad", () => {
    const t = newTerrain(40, 2);
    const next = { ...t, heights: t.heights.slice() };
    next.heights[5 * t.cols + 5] = 1;
    const r = groundRegion(t, next, 0)!;
    expect(r.length).toBe(1);
    const [x0, z0, x1, z1] = r[0]!;
    expect(x1 - x0).toBeLessThanOrEqual(3 * t.spacing);
    expect(z1 - z0).toBeLessThanOrEqual(2 * t.spacing);
  });
});

describe('asking a region of many points', () => {
  it('says what inEditRegion says, on the edges too, for a few rectangles and for thousands', () => {
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const n of [0, 3, 40, 2000]) {
      const region = Array.from({ length: n }, () => {
        const [x, z] = [Math.round(rand() * 400 - 200), Math.round(rand() * 300 - 150)];
        // (Some as wide as the map.)
        const wide = rand() < 0.02;
        return [x, z, x + (wide ? 900 : rand() * 20), z + (wide ? 900 : rand() * 9)] as const;
      });
      const inside = regionTest(region);
      const points = [...Array.from({ length: 500 }, () => [rand() * 500 - 250, rand() * 400 - 200]), ...region.slice(0, 200).flatMap((r) => [[r[0], r[1]], [r[2], r[3]], [r[2] + 1e-6, r[3]]])] as [number, number][];
      for (const [x, z] of points) expect(inside(x, z), `${n} at ${x}, ${z}`).toBe(inEditRegion(region, x, z));
    }
    expect(regionTest(null)(1e9, 0)).toBe(true);
  });
});
