// DOME-STARS (2026-12-31): the Build tool's dome was a heap of sixteen-pointed stars, one every 40 cm. It is two rings of
// tilted panels now, closed by a flat cap (editor/buildingShapes.ts dome). A dome saved before stays as it was until its
// building's next edit; then its paint goes over by height.
import { describe, expect, it } from 'vitest';
import {
  BAY,
  EditHistory,
  boxCorners,
  boxQuat,
  buildMapDecor,
  buildMapGeometry,
  buildingsOn,
  builtInSetPieces,
  coplanarOverlaps,
  deriveBuilding,
  expandSetPieces,
  loadMap,
  newMapDocument,
  openingCommand,
  quatRotate,
  roofRise,
  roofShape,
  roomCommand,
  rulesAgeOf,
  serializeMap,
  setRoofCommand,
  visibleFaces,
  type MapDocument,
} from '../src/index.ts';

type Part = ReturnType<typeof roofShape>[number];
const SIZES = [[1, 1], [1, 3], [2, 2], [3, 2], [4, 4], [7, 5]] as const;
const rect = (w: number, d: number) => ({ x0: 0, x1: w * BAY, z0: 0, z1: d * BAY });
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
/** Whether a point is in one of the blocks. */
const within = (parts: readonly Part[], p: readonly [number, number, number]): boolean =>
  parts.some((q) => {
    const c = [q.position[0], q.position[1] + q.size[1] / 2, q.position[2]] as const;
    const t = boxQuat(q.yaw, q.pitch, q.roll);
    const at = quatRotate({ x: -t.x, y: -t.y, z: -t.z, w: t.w }, p[0] - c[0], p[1] - c[1], p[2] - c[2]);
    return at.every((v, k) => Math.abs(v) <= q.size[k]! / 2 + 1e-6);
  });
/** How far out the dome reaches at a height, the way `turn` (m, to the centimetre; its finial left out). */
const reach = (parts: readonly Part[], w: number, d: number, y: number, turn: number): number => {
  for (let far = (Math.min(w, d) * BAY) / 2; far > 0; far -= 0.01) if (within(parts, [(w * BAY) / 2 + Math.cos(turn) * far, y, (d * BAY) / 2 + Math.sin(turn) * far])) return far;
  return 0;
};

describe('the dome', () => {
  it('goes up without a ledge, where each star was a step of over a metre on a large roof', () => {
    // The most it draws in over 5 cm of height, up to nine tenths of it.
    const ledge = (older: boolean): number =>
      Math.max(...SIZES.map(([w, d]) => {
        const parts = roofShape('cone', rect(w, d), 0, older).slice(0, -1);
        const rise = roofRise('cone', rect(w, d));
        return Math.max(...Array.from({ length: 24 }, (_, i) => {
          const out = Array.from({ length: Math.floor((0.9 * rise) / 0.05) }, (_, k) => reach(parts, w, d, 0.02 + k * 0.05, (i * Math.PI) / 12 + 0.01));
          return Math.max(...out.slice(1).map((v, k) => out[k]! - v));
        }));
      }));
    expect(ledge(false)).toBeLessThan(0.3);
    expect(ledge(true)).toBeGreaterThan(1);
  });

  it('has no hole, stays on its roof, tilts no block past 45° and takes no more blocks than the stars', () => {
    for (const [w, d] of SIZES) {
      const r = rect(w, d);
      const parts = roofShape('cone', r, 0);
      const is = `${w} × ${d}`;
      expect(parts.length, is).toBeLessThanOrEqual(roofShape('cone', r, 0, true).length);
      const rise = roofRise('cone', r);
      // Its middle is solid, from the roof up.
      for (let y = 0.05; y < rise; y += 0.1) expect(within(parts, [(w * BAY) / 2, y, (d * BAY) / 2]), is).toBe(true);
      for (const q of parts) {
        expect(Math.abs(q.pitch ?? 0), is).toBeLessThanOrEqual(Math.PI / 4);
        const [x, y, z] = q.position;
        const [sx, sy, sz] = q.size;
        for (const c of boxCorners({ min: [x - sx / 2, y, z - sz / 2], max: [x + sx / 2, y + sy, z + sz / 2], yaw: q.yaw, pitch: q.pitch, roll: q.roll })) {
          expect(c[0] >= r.x0 && c[0] <= r.x1 && c[2] >= r.z0 && c[2] <= r.z1, is).toBe(true);
          // (Under it: no lower than its slab reaches.)
          expect(c[1], is).toBeGreaterThan(-0.5);
        }
      }
      // From every side, high and low: no gap between two panels goes in deep.
      for (let k = 0.02; k < 0.9; k += 0.04) {
        const all = Array.from({ length: 97 }, (_, i) => reach(parts, w, d, k * rise, (2 * Math.PI * i) / 97));
        expect(Math.min(...all), `${is}, ${k.toFixed(2)} up`).toBeGreaterThan(0.82 * Math.max(...all));
      }
    }
  });

  const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
  const loaded = (text: string): MapDocument => {
    const r = loadMap(text, undefined, { forEditing: true });
    if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
    return r.map;
  };
  const house = (): MapDocument => {
    const blank = newMapDocument('Dome');
    const room = applied(blank, roomCommand(blank, { x0: 2, y0: 2, x1: 4, y1: 3 }, 0));
    return applied(room, setRoofCommand(room, only(room).placement.id, 'cone'));
  };
  const applied = (doc: MapDocument, r: ReturnType<typeof roomCommand>): MapDocument => {
    const h = new EditHistory(doc);
    h.execute('Edit', ok(r).command);
    return h.doc;
  };

  it('draws no two faces in one plane', () => {
    const { map } = expandSetPieces(house(), builtInSetPieces());
    const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
    expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) })).toEqual([]);
  });

  it('saved before, a dome stays as it was until its building’s next edit; its paint goes over by height, the finial’s to the finial', () => {
    const doc = house();
    const def = doc.setPieceDefs![0]!;
    const plain = deriveBuilding(def.building!, undefined, 1);
    const roof = plain.rules.flatMap((r, i) => (r === 'roof' ? [i] : []));
    const at = (list: readonly number[]): string[] => list.map((n) => plain.addresses[n]![0]!);
    const look = (tint: string) => ({ material: 'core.pbr_brick_red', tint });
    const paint = Object.fromEntries([
      ...at(roof.slice(0, 4)).map((a) => [a, look('#101010')] as const),
      ...at(roof.slice(-5, -1)).map((a) => [a, look('#202020')] as const),
      ...at(roof.slice(-1)).map((a) => [a, look('#404040')] as const),
    ]);
    const building = { ...def.building!, paint };
    const saved = { ...doc, setPieceDefs: [{ ...def, building, parts: deriveBuilding(building, undefined, 1).parts }] };
    const text = serializeMap(loaded(serializeMap(saved)));
    const open = loaded(text);
    expect(serializeMap(open)).toBe(text);
    expect(rulesAgeOf(only(open).def)).toBe(1);

    const edited = applied(open, openingCommand(open, { bay: [3, 2], side: 'S' }, 0, 'window'));
    const now = only(edited).def;
    expect(rulesAgeOf(now)).toBe(0);
    expect(now.parts).toEqual(deriveBuilding(now.building!).parts);
    const d = deriveBuilding(now.building!);
    const worn = d.rules.flatMap((r, i) => (r === 'roof' ? [now.building!.paint?.[d.addresses[i]![0]!]?.tint ?? null] : []));
    // The lowest course's on the lowest ring, the topmost's on the cap.
    expect(worn).toEqual([...Array(12).fill('#101010'), ...Array(12).fill(null), ...Array(6).fill('#202020'), '#404040']);
  });
});
