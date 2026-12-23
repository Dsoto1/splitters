import { afterEach, describe, expect, it } from 'vitest';
import { SKIES, SKY_IDS, boxesPrint, facesFromHanded, handFaces, handPackedFaces, packFaces, presetDirection, sunAt, visibleFaces, type RenderFace, type WorldBox } from '@tiletrigger/shared';
import { boxVertexData } from '../src/mapMeshes.ts';
import { SKIRT, sunDirections, sunSkirts } from '../src/game/sunSkirts.ts';

// TRIM-SUN-SLIT: the shadow map draws each sunlit face pulled inwards (normalBias). Where a ledge meets a wall the pulled
// faces part, and sun lands inside the room. Traced as the shadow map draws it: a ray from a point in the room towards the
// sun is stopped by any sunlit face, pulled, on its way.
const PULL = 0.014;
type V = [number, number, number];
type Tri = { p: V[]; n: V };
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V): V => a.map((x) => x / Math.hypot(...a)) as V;

const casters = (boxes: WorldBox[], sun: V, pull: number, skirts: boolean): Tri[] => {
  const faces = visibleFaces(boxes);
  const out: Tri[] = faces.flatMap((f) => f.corners.slice(2).map((_, i) => ({ p: [f.corners[0], f.corners[i + 1], f.corners[i + 2]] as V[], n: f.normal as V })));
  if (skirts) {
    const s = sunSkirts(faces);
    const at = (i: number): V => s.positions.slice(i * 3, i * 3 + 3) as V;
    for (let i = 0; i < s.indices.length; i += 3) out.push({ p: [0, 1, 2].map((k) => at(s.indices[i + k]!)), n: s.normals.slice(s.indices[i]! * 3, s.indices[i]! * 3 + 3) as V });
  }
  return out.flatMap(({ p, n }) => {
    const nl = -dot(n, sun);
    if (nl <= 1e-3) return [];
    const k = pull * Math.sqrt(1 - nl * nl);
    return [{ n, p: p.map((q) => [q[0] - n[0] * k, q[1] - n[1] * k, q[2] - n[2] * k] as V) }];
  });
};
const stopped = (from: V, sun: V, tris: Tri[]): boolean =>
  tris.some(({ p: [a, b, c] }) => {
    const [e1, e2, d] = [sub(b!, a!), sub(c!, a!), sun.map((x) => -x) as V];
    const h = cross(d, e2);
    const det = dot(e1, h);
    if (Math.abs(det) < 1e-12) return false;
    const s = sub(from, a!);
    const u = dot(s, h) / det;
    const q = cross(s, e1);
    const v = dot(d, q) / det;
    return u >= 0 && v >= 0 && u + v <= 1 && dot(e2, q) / det > 1e-4;
  });
/** Points in the room, on an upright strip 5 cm inside the wall, that the sun reaches. */
const lit = (boxes: WorldBox[], sun: V, pull: number, skirts: boolean, strip: (y: number) => V): number => {
  const t = casters(boxes, sun, pull, skirts);
  let n = 0;
  for (let y = 0.05; y < 2.9; y += 0.002) if (!stopped(strip(y), sun, t)) n++;
  return n;
};
const box = (min: V, max: V, kind: WorldBox['kind'], extra: Partial<WorldBox> = {}): WorldBox => ({ min, max, kind, sourceId: 'x', ...extra }) as WorldBox;
/** A room 6 m by 4 m: a wall towards the sun (its outer face at z 0), a roof over it. */
const room = (...more: WorldBox[]): WorldBox[] => [box([-3, -0.3, 0], [3, 0, 4.35], 'floor'), box([-3, 0, 0], [3, 3, 0.35], 'wall'), box([-3, 3, 0], [3, 3.3, 4.35], 'floor'), ...more];
const strip = (y: number): V => [0.1, y, 0.4];
const SUNS: [string, V][] = [
  ['high', unit([-0.2, -1.2, 0.5])],
  ['as the maps have it', unit([-0.4, -1, 0.6])],
  ['low', unit([-0.5, -0.25, 0.8])],
  ['along the wall', unit([-1, -0.5, 0.12])],
];
const ledges: [string, WorldBox[]][] = [
  ['a trim band, sunk 1 cm into the wall', [box([-3, 2, -0.05], [3, 2.6, 0.01], 'trim')]],
  ['a block standing against it', [box([-3, 0, -0.8], [3, 1.6, 0], 'solid')]],
  ['a window sill', [box([-0.8, 1, -0.12], [0.8, 1.08, 0.01], 'trim')]],
  ['a pier up the wall, beside the strip', [box([0.12, 0, -0.1], [0.6, 3, 0.01], 'trim')]],
];

describe('the sun through a wall with a ledge', () => {
  it('came in through the pulled faces: the fault', () => {
    const [, sun] = SUNS[1]!;
    for (const [name, l] of ledges.slice(0, 3)) {
      expect(lit(room(...l), sun, 0, false, strip), `${name}, not pulled`).toBe(0);
      expect(lit(room(...l), sun, PULL, false, strip), name).toBeGreaterThan(0);
    }
  });

  for (const [name, l] of ledges)
    for (const [when, sun] of SUNS)
      it(`stays out with the skirts: ${name}, sun ${when}`, () => {
        expect(lit(room(...l), sun, PULL, true, strip)).toBe(0);
      });

  it('is the same on a building turned by any angle', () => {
    const faces = visibleFaces(room(...ledges[0]![1]));
    const [c, k] = [Math.cos(0.6), Math.sin(0.6)];
    const turn = (p: readonly number[]): V => [p[0]! * c + p[2]! * k + 40, p[1]!, p[2]! * c - p[0]! * k - 25];
    const turned = faces.map((f) => ({ corners: f.corners.map(turn), normal: turn(f.normal).map((x, i) => x - [40, 0, -25][i]!) as V }));
    const [straight, there] = [sunSkirts(faces), sunSkirts(turned)];
    expect(straight.indices.length).toBeGreaterThan(0);
    expect(there.indices).toHaveLength(straight.indices.length);
  });
});

describe('where three faces meet at a point', () => {
  // A band that ends against a pier: the sun through the very corner of band, pier and wall.
  const boxes = room(box([-3, 2, -0.1], [0.5, 2.3, 0.01], 'trim'), box([0.5, 0, -0.4], [1.1, 3, 0.01], 'trim'));
  const corner: V = [0.5, 2.3, 0];
  for (const [when, sun] of SUNS.slice(0, 3))
    it(`no speck gets in, sun ${when}`, () => {
      const t = casters(boxes, sun, PULL, true);
      const far = 0.4 / sun[2];
      let n = 0;
      for (let a = -0.03; a <= 0.03; a += 0.0015) for (let b = -0.03; b <= 0.03; b += 0.0015) if (!stopped([corner[0] + sun[0] * far + a, corner[1] + sun[1] * far + b, 0.4], sun, t)) n++;
      expect(n).toBe(0);
    });
});

describe('through the whole day', () => {
  // A closed room with a ledge all round, outside: a band half way up each wall and a sill over it.
  const [a, b, h] = [4, 3, 3];
  const shut = [
    box([-a, -0.3, -b], [a, 0, b], 'floor'),
    box([-a, h, -b], [a, h + 0.3, b], 'floor'),
    box([-a, 0, -b], [a, h, -b + 0.35], 'wall'),
    box([-a, 0, b - 0.35], [a, h, b], 'wall'),
    box([-a, 0, -b + 0.35], [-a + 0.35, h, b - 0.35], 'wall'),
    box([a - 0.35, 0, -b + 0.35], [a, h, b - 0.35], 'wall'),
  ];
  const band = [box([-a - 0.06, 1.4, -b - 0.06], [a + 0.06, 2.1, -b + 0.01], 'trim'), box([-a - 0.06, 1.4, b - 0.01], [a + 0.06, 2.1, b + 0.06], 'trim'), box([-a - 0.06, 1.4, -b], [-a + 0.01, 2.1, b], 'trim'), box([a - 0.01, 1.4, -b], [a + 0.06, 2.1, b], 'trim')];
  // An upright line of points 5 cm inside each wall, and one across the floor each way.
  const inside: V[] = [];
  for (let y = 0.02; y < h; y += 0.01) for (const p of [[0.2, y, -b + 0.4], [0.2, y, b - 0.4], [-a + 0.4, y, 0.2], [a - 0.4, y, 0.2]] as V[]) inside.push(p);
  for (let x = -a + 0.4; x < a - 0.4; x += 0.01) inside.push([x, 0.005, 0.1]);
  for (let z = -b + 0.4; z < b - 0.4; z += 0.01) inside.push([0.1, 0.005, z]);
  const reach = (sun: V, skirts: boolean) => {
    const t = casters([...shut, ...band], sun, PULL, skirts);
    return inside.filter((p) => !stopped(p, sun, t)).length;
  };

  it('nothing gets into a shut room with a ledge on every side, at any half hour or preset', () => {
    let before = 0;
    for (const way of sunDirections()) {
      const sun = unit([...way] as V);
      before += reach(sun, false);
      expect(reach(sun, true), `${way.map((v) => v.toFixed(2))}`).toBe(0);
    }
    expect(before).toBeGreaterThan(100);
  }, 60000);

  it('the light never comes from the north, which the skirts count on (sunSkirts.ts: change the sun\'s path and they must be made there too)', () => {
    for (const sky of SKY_IDS) for (let t = 0; t < 24; t += 0.1) expect(sunAt(t, sky).direction[2], `${sky} ${t.toFixed(1)}`).toBeGreaterThanOrEqual(-1e-9);
    for (const sky of SKIES.values()) expect(presetDirection(sky)[2], sky.id).toBeGreaterThanOrEqual(0);
    expect(sunDirections().length).toBe(48 + SKIES.size);
  });

  it('so a ledge on the north side gets none, and one on the south side does', () => {
    const wall = box([-3, 0, 0], [3, 3, 0.35], 'wall');
    const strips = (l: WorldBox) => sunSkirts(visibleFaces([box([-9, -1, -9], [9, -0.7, 9], 'floor'), wall, l])).indices.length;
    expect(strips(box([-3, 1, 0.34], [3, 1.2, 0.45], 'trim'))).toBe(0);
    expect(strips(box([-3, 1, -0.1], [3, 1.2, 0.01], 'trim'))).toBeGreaterThan(0);
  });
});

describe('where the skirts are', () => {
  it("wound as the level's own triangles, so the shadow map draws them from the same side", () => {
    const boxes = room(...ledges.flatMap(([, l]) => l));
    const facing = (pos: ArrayLike<number>, nrm: ArrayLike<number>, idx: ArrayLike<number>): Set<number> => {
      const at = (a: ArrayLike<number>, i: number): V => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];
      const seen = new Set<number>();
      for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [at(pos, idx[i]!), at(pos, idx[i + 1]!), at(pos, idx[i + 2]!)];
        seen.add(Math.sign(dot(cross(sub(b, a), sub(c, a)), at(nrm, idx[i]!))));
      }
      return seen;
    };
    const level = boxVertexData(boxes);
    const s = sunSkirts(visibleFaces(boxes));
    expect([...facing(s.positions, s.normals, s.indices)]).toEqual([...facing(level.positions!, level.normals!, level.indices!)]);
  });

  it('none on a box alone: nothing past an outer edge', () => {
    expect(sunSkirts(visibleFaces([box([0, 0, 0], [1, 1, 1], 'solid')])).indices).toHaveLength(0);
  });

  it('every one inside the other box', () => {
    const boxes = room(...ledges.flatMap(([, l]) => l));
    const s = sunSkirts(visibleFaces(boxes));
    expect(s.indices.length).toBeGreaterThan(0);
    for (let i = 0; i < s.positions.length; i += 3) {
      const p = s.positions.slice(i, i + 3);
      expect(boxes.some((b) => [0, 1, 2].every((k) => p[k]! >= b.min[k]! - 1e-3 && p[k]! <= b.max[k]! + 1e-3)), `${p}`).toBe(true);
    }
    expect(SKIRT).toBeGreaterThan(PULL);
  });
});

describe('faces whose edges run a hair past the line they meet on (map/faces.ts carries each up to 0.9 mm on)', () => {
  const PAST = 0.0009;
  const floor = { corners: [[-9, -1, -9], [-9, -1, 9], [9, -1, 9], [9, -1, -9]] as V[], normal: [0, 1, 0] as V };
  /** Two faces meeting along `along` (3 m) at the origin: each runs 2 m back from it, against `out`, and PAST beyond it. */
  const corner = (along: V, faces: { out: V; normal: V }[]) =>
    faces.map(({ out, normal }) => {
      const at = (t: number, w: number): V => [0, 1, 2].map((k) => along[k]! * t + out[k]! * w) as V;
      return { corners: [at(0, PAST), at(3, PAST), at(3, -2), at(0, -2)], normal };
    });
  const strips = (faces: { corners: V[]; normal: V }[]) => sunSkirts([floor, ...faces]).indices.length / 6;

  it('at a right angle: a strip from each', () => {
    // A ledge's top, running north into a wall that faces south.
    expect(strips(corner([1, 0, 0], [{ out: [0, 0, 1], normal: [0, 1, 0] }, { out: [0, -1, 0], normal: [0, 0, -1] }]))).toBe(2);
  });

  it("at the 14 degrees between a curved wall's facets, where they are furthest apart: a strip from each", () => {
    const [s, c] = [Math.sin((7 * Math.PI) / 180), Math.cos((7 * Math.PI) / 180)];
    expect(strips(corner([0, 1, 0], [{ out: [c, 0, s], normal: [s, 0, -c] }, { out: [-c, 0, s], normal: [-s, 0, -c] }]))).toBe(2);
  });
});

describe("MapMaker's Test, which hands the match its own faces", () => {
  /** The strips' corners, whatever order they come in. */
  const strips = (faces: readonly RenderFace[]): string[] => {
    const s = sunSkirts(faces);
    const out: string[] = [];
    for (let i = 0; i < s.positions.length; i += 12) out.push([0, 3, 6, 9].map((k) => s.positions.slice(i + k, i + k + 3).map((v) => (Math.round(v * 1e4) / 1e4 + 0).toFixed(4)).join()).sort().join(' '));
    return out.sort();
  };
  afterEach(() => {
    handPackedFaces(0, null);
    handFaces(null);
  });

  it('gets the strips a match gets', () => {
    const boxes = room(...ledges.flatMap(([, l]) => l));
    handPackedFaces(boxesPrint(boxes), packFaces(visibleFaces(boxes)));
    expect(strips(visibleFaces(boxes)).length).toBeGreaterThan(0);
    expect(strips(facesFromHanded(boxes))).toEqual(strips(visibleFaces(boxes)));
  });

  it('and with some boxes drawn apart (breakable walls), the ones the rest gets', () => {
    const whole = room(...ledges.flatMap(([, l]) => l), box([3, 0, 0], [6, 3, 0.35], 'wall'));
    const rest = whole.slice(0, -1);
    handPackedFaces(boxesPrint(whole), packFaces(visibleFaces(whole)));
    expect(strips(facesFromHanded(rest, whole))).toEqual(strips(visibleFaces(rest)));
  });
});

// SUN-STRIP-ENDS: a strip that only touched its faces left hair cracks between them (one strip lies along several faces, and
// their corners don't meet its own): now and then a point of the shadow map fell through, a dot of sun on the floor inside.
describe('a strip laps over its face', () => {
  type Face = Pick<RenderFace, 'corners' | 'normal'>;
  /** Each strip: its four corners (the first two on its face's side), its normal. */
  const quads = (faces: readonly Face[]) => {
    const s = sunSkirts(faces);
    return Array.from({ length: s.positions.length / 12 }, (_, i) => ({ c: [0, 1, 2, 3].map((k) => s.positions.slice(i * 12 + k * 3, i * 12 + k * 3 + 3) as V), n: s.normals.slice(i * 12, i * 12 + 3) as V, triangles: s.indices.length / 6 }));
  };
  /** How far inside a face a point lies in the face's plane (below 0: outside it), or -1 off its plane. */
  const inside = (p: V, f: Face): number => {
    const [n, c] = [f.normal as V, f.corners as V[]];
    if (Math.abs(dot(sub(p, c[0]!), n)) > 1e-9) return -1;
    const mid = c.reduce((q, v) => [q[0] + v[0] / c.length, q[1] + v[1] / c.length, q[2] + v[2] / c.length] as V, [0, 0, 0] as V);
    return Math.min(...c.map((a, i) => { const b = c[(i + 1) % c.length]!; const side = unit(cross(n, sub(b, a))); const sign = dot(sub(mid, a), side) < 0 ? -1 : 1; return sign * dot(sub(p, a), side); }));
  };
  const lap = (q: { c: V[]; n: V }, faces: readonly Face[]) => [q.c[0]!, q.c[1]!].map((p) => Math.max(...faces.filter((f) => dot(f.normal as V, q.n) > 0.9999).map((f) => inside(p, f))));
  /** How wide a strip is across its line. */
  const width = (c: V[]) => { const along = unit(sub(c[2]!, c[3]!)); const d = sub(c[3]!, c[0]!); const l = dot(d, along); return Math.sqrt(dot(d, d) - l * l); };

  it('by 5 mm, in its very plane, with no more triangles', () => {
    const faces = visibleFaces(room(box([-3, 3.1, -0.2], [-1, 3.3, 0.01], 'trim'), box([-1, 3.1, -0.2], [1, 3.3, 0.01], 'trim'), box([1, 3.1, -0.2], [3, 3.3, 0.01], 'trim'), box([-3, 3.3, 0], [3, 4, 0.35], 'wall')));
    const all = quads(faces);
    expect(all.length).toBeGreaterThan(0);
    expect(all[0]!.triangles).toBe(all.length);
    for (const q of all) {
      expect(width(q.c)).toBeCloseTo(SKIRT + 0.005, 6);
      for (const d of lap(q, faces)) expect(d).toBeGreaterThan(-1e-6);
      expect(new Set(q.c.map((p) => dot(p, q.n).toFixed(9))).size).toBe(1);
    }
  });

  // A wall over a ledge: the ledge's top as given, its back edge on the wall.
  const wall: Face = { normal: [0, 0, -1], corners: [[0, 1, 0], [0, 2, 0], [2, 2, 0], [2, 1, 0]] };
  const floor: Face = { normal: [0, 1, 0], corners: [[-9, 0, -9], [-9, 0, 9], [9, 0, 9], [9, 0, -9]] };
  const top = (...c: [number, number][]): Face => ({ normal: [0, 1, 0], corners: c.map(([x, z]) => [x, 1, z] as V) });
  it('never out over the other edge of a narrow one, nor past a slanted end', () => {
    for (const [name, ledge] of [
      ['3 mm deep', top([0, -0.003], [0, 0], [2, 0], [2, -0.003])],
      ['ends cut at a sharp angle', top([1, -0.1], [0, 0], [2, 0])],
      ['a sliver of 0.5 mm, 12 cm long', top([0, -0.0005], [0, 0], [0.12, 0], [0.12, -0.0005])],
    ] as [string, Face][]) {
      const faces = [wall, ledge, floor];
      const own = quads(faces).filter((q) => q.n[1] > 0.9);
      expect(own.length, name).toBe(1);
      for (const d of lap(own[0]!, [ledge])) expect(d, name).toBeGreaterThan(-1e-6);
      expect(width(own[0]!.c), name).toBeGreaterThan(SKIRT + 1e-4);
      expect(width(own[0]!.c), name).toBeLessThan(SKIRT + 0.005 + 1e-6);
      // And its ends are its faces': nothing past the wall's outside corner.
      expect(Math.min(...own[0]!.c.map((p) => p[0])), name).toBeGreaterThan(-1e-6);
      expect(Math.max(...own[0]!.c.map((p) => p[0])), name).toBeLessThan(2 + 1e-6);
    }
  });
  it('too short for a strip, too short for a lap: under 10 cm there is none', () => {
    expect(quads([{ ...wall, corners: [[0, 1, 0], [0, 2, 0], [0.009, 2, 0], [0.009, 1, 0]] }, top([0, -0.1], [0, 0], [0.009, 0], [0.009, -0.1]), floor])).toHaveLength(0);
  });
});
