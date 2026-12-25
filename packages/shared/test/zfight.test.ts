// Z-fighting (the texture flicker): visibleFaces, the build-time pass that keeps any two drawn faces out of the
// same plane, and the audit over every map in maps/ (coplanar overlaps left: none).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLUSH_LIFT, PROP_FLUSH, SLIVER, axisFaces, propCoplanar, propFlushLifts, boxQuat, buildMapDecor, buildMapGeometry, builtInSetPieces, coplanarIssues, coplanarOverlaps, coplanarSpots, expandSetPieces, flatNormalOf, flatOf, loadMap, quatRotate, visibleFaces, type MapDocument, type MapEntity, type RenderFace, type WorldBox } from '../src/index.ts';
import { makeMap, onlyTouching } from './helpers.ts';
import { doubled } from './drawnFaces.ts';
import { PROP_CONTACTS } from '../src/content/propContacts.generated.ts';

const MAPS = new URL('../../../maps/', import.meta.url);
const ids = readdirSync(MAPS)
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5))
  .sort();
const loadedMap = (id: string) => {
  const loaded = loadMap(readFileSync(new URL(`${id}.json`, MAPS), 'utf8'));
  if (!loaded.ok) throw new Error(`${id} failed to load`);
  return loaded.map;
};
const drawnBoxes = (id: string): WorldBox[] => {
  const map = loadedMap(id);
  // What the game draws (session.ts → view.buildMap → MapStyler.build): geometry and trim.
  return [...buildMapGeometry(map), ...buildMapDecor(map)];
};

const box = (min: [number, number, number], max: [number, number, number], kind: WorldBox['kind'] = 'wall', extra: Partial<WorldBox> = {}): WorldBox => ({ min, max, kind, sourceId: 't', ...extra });
const area = (f: RenderFace) => {
  const [a, b, , d] = f.corners;
  return Math.hypot(b![0] - a![0], b![1] - a![1], b![2] - a![2]) * Math.hypot(d![0] - a![0], d![1] - a![1], d![2] - a![2]);
};
/** The area of faces cut to any shape (area() is a rectangle's). */
const drawnArea = (faces: readonly RenderFace[]) => faces.reduce((s, { corners: [p, ...rest] }) => {
  for (let i = 0; i + 1 < rest.length; i++) {
    const [a, b] = [rest[i]!, rest[i + 1]!].map((q) => q.map((v, k) => v - p![k]!)) as [number[], number[]];
    s += Math.hypot(a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!) / 2;
  }
  return s;
}, 0);
/** The boxes put somewhere else on the map. */
const moved = (boxes: readonly WorldBox[], dx: number, dz: number) => boxes.map((b): WorldBox => ({ ...b, min: [b.min[0] + dx, b.min[1], b.min[2] + dz], max: [b.max[0] + dx, b.max[1], b.max[2] + dz], ...(b.texOrigin && { texOrigin: [b.texOrigin[0] + dx, b.texOrigin[1], b.texOrigin[2] + dz] }) }));
const facesOf = (faces: RenderFace[], i: number, n: [number, number, number]) => faces.filter((f) => f.box === i && f.normal.every((v, k) => Math.abs(v - n[k]!) < 1e-6));
const total = (faces: RenderFace[]) => faces.reduce((s, f) => s + area(f), 0);

describe('visibleFaces', () => {
  it('laps the joins of a wall made in pieces, so no pixel opens along them (TRIM-HAIRLINE)', () => {
    // A window's pier, whole, and beside it a door's, cut in pieces round its frame.
    const boxes = [box([3.3, 0, 0], [4, 3.5, 0.5]), box([4, 0, 0], [4.5, 3.5, 0.5]), box([4.34, 0, -0.06], [4.5, 3, 0], 'trim'), box([4.34, 3, -0.06], [7.66, 3.16, 0], 'trim')];
    const faces = visibleFaces(boxes);
    const across = (i: number) => facesOf(faces, i, [0, 0, -1]).map((f) => [Math.min(...f.corners.map((c) => c[0])), Math.max(...f.corners.map((c) => c[0]))]);
    expect(across(0)).toEqual([[3.3, 4]]);
    const pieces = across(1);
    expect(pieces.length).toBeGreaterThan(2);
    for (const [from] of pieces) expect(from).toBeCloseTo(4 - 0.0004, 9);
    expect(onlyTouching(boxes, faces)).toEqual([]);
    // Too thin to be seen, or to count as two faces in one place.
    expect(coplanarOverlaps(boxes, { faces })).toEqual([]);
  });

  it('lets only the shorter of two edges reach past a join: nothing sticks out beside a taller wall', () => {
    for (const order of [[0, 1], [1, 0]]) {
      const walls = [box([0, 0, 0], [4, 1, 0.5]), box([4, 0, 0], [8, 3, 0.5])];
      const boxes = order.map((i) => walls[i]!);
      const faces = visibleFaces(boxes);
      const [low, tall] = [order.indexOf(0), order.indexOf(1)].map((i) => facesOf(faces, i, [0, 0, 1])[0]!.corners.map((c) => c[0]));
      expect(Math.max(...low!)).toBeCloseTo(4.0004, 9);
      expect(Math.min(...tall!)).toBe(4);
    }
  });

  it('draws all six faces of a box on its own', () => {
    const faces = visibleFaces([box([0, 0, 0], [1, 2, 3])]);
    expect(faces).toHaveLength(6);
    expect(total(faces)).toBeCloseTo(2 * (2 + 3 + 6), 6);
  });

  it('draws nothing for props and barriers, or for a box inside another (the shared wall of two rooms)', () => {
    expect(visibleFaces([box([0, 0, 0], [1, 1, 1], 'prop'), box([0, 0, 0], [1, 1, 1], 'barrier')])).toEqual([]);
    const faces = visibleFaces([box([0, 0, 0], [4, 4, 0.25]), box([0, 0, 0], [4, 4, 0.25]), box([1, 0, 0], [2, 4, 0.25])]);
    expect(new Set(faces.map((f) => f.box))).toEqual(new Set([0]));
  });

  it('a floor slab over a wall top wins, and the wall face inside the slab is dropped', () => {
    // Wall up to the next level's floor top (y 4), the slab above (3.5..4) running over it.
    const boxes = [box([0, 0, 0], [8, 4, 0.25], 'wall'), box([0, 3.5, 0], [8, 4, 8], 'floor')];
    const faces = visibleFaces(boxes);
    expect(facesOf(faces, 0, [0, 1, 0])).toEqual([]);
    expect(total(facesOf(faces, 1, [0, 1, 0]))).toBeCloseTo(64, 6);
    // The wall's inner face stops at the slab's underside (plus the 0.5 mm seam).
    const inner = facesOf(faces, 0, [0, 0, 1]);
    expect(Math.max(...inner.flatMap((f) => f.corners.map((c) => c[1])))).toBeCloseTo(3.5005, 6);
    // The wall's outer face wins over the slab's edge (sides: walls over floors).
    expect(total(facesOf(faces, 0, [0, 0, -1]))).toBeCloseTo(32, 6);
    expect(facesOf(faces, 1, [0, 0, -1])).toEqual([]);
  });

  it('trim flush with a wall shows, the wall under it is cut away but for the seam', () => {
    // A frame standing off the wall, running past its end: its face and the wall's share the plane z = 0.25 over 1 m².
    const boxes = [box([0, 0, 0], [8, 4, 0.25], 'wall'), box([7, 1, 0.1], [9, 2, 0.25], 'trim')];
    const faces = visibleFaces(boxes);
    expect(total(facesOf(faces, 1, [0, 0, 1]))).toBeCloseTo(2, 6);
    // (Its piece beside the frame laps 0.4 mm over the ones above and below.)
    expect(total(facesOf(faces, 0, [0, 0, 1]))).toBeCloseTo(32 - (1 - 0.0005) * (1 - 0.001) + 2 * 7.0005 * 0.0004, 6);
    expect(coplanarOverlaps(boxes, { faces })).toEqual([]);
    expect(coplanarOverlaps(boxes)).toHaveLength(1);
  });

  it('back-to-back faces are dropped where they touch (a wall standing on a floor)', () => {
    const boxes = [box([0, -0.5, 0], [8, 0, 8], 'floor'), box([0, 0, 0], [8, 4, 0.25], 'wall')];
    const faces = visibleFaces(boxes);
    expect(facesOf(faces, 1, [0, -1, 0])).toEqual([]);
    expect(total(facesOf(faces, 0, [0, 1, 0]))).toBeCloseTo(64 - 2 + 8 * 0.0005, 5);
  });

  it('floors over floors: a style pack piece (own material) wins over the theme floor, then the later box', () => {
    // (Pieces wholly inside the slab draw nothing, as before; these reach out past its edge.)
    const boxes = [box([0, -0.5, 0], [8, 0, 8], 'floor'), box([-1, -0.2, 2], [4, 0, 4], 'floor', { surface: { material: 'core.wood', tint: null } }), box([5, -0.2, 5], [9, 0, 6], 'floor')];
    const faces = visibleFaces(boxes);
    expect(total(facesOf(faces, 1, [0, 1, 0]))).toBeCloseTo(10, 6);
    expect(total(facesOf(faces, 2, [0, 1, 0]))).toBeCloseTo(4, 6);
    // Cuts stop 0.5 mm short wherever their edge crosses the slab's top (not along the slab's own edge).
    // (The pieces beside the two cuts lap 0.4 mm over the ones above and below them.)
    expect(total(facesOf(faces, 0, [0, 1, 0]))).toBeCloseTo(64 - (4 - 0.0005) * (2 - 0.001) - (3 - 0.0005) * (1 - 0.001) + 2 * (4.0005 + 5.0005) * 0.0004, 6);
    expect(coplanarOverlaps(boxes, { faces })).toEqual([]);
  });

  it('turned boxes are clipped in their own frame, and a quarter turn more is the same frame', () => {
    const yaw = 0.3;
    // Two boxes at the same centre: 8 × 0.25 at `yaw`, and 0.25 × 8 at yaw + 90° (the same box), plus trim turned with them.
    const boxes = [box([-4, 0, -0.125], [4, 4, 0.125], 'wall', { yaw }), box([-0.125, 0, -4], [0.125, 4, 4], 'wall', { yaw: yaw + Math.PI / 2 }), box([-1, 1, 0.1], [1, 2, 0.15], 'trim', { yaw })];
    const faces = visibleFaces(boxes);
    expect(faces.filter((f) => f.box === 1)).toEqual([]);
    expect(coplanarOverlaps(boxes)).not.toEqual([]);
    expect(coplanarOverlaps(boxes, { faces })).toEqual([]);
    // Normals turned with the box; the flat normal is the box's own axis.
    for (const f of faces) expect(f.flatNormal.filter((v) => v !== 0)).toHaveLength(1);
    const q = boxQuat(yaw);
    const front = faces.find((f) => f.box === 0 && f.flatNormal[2] === 1)!;
    expect(front.normal[0]).toBeCloseTo(quatRotate(q, 0, 0, 1)[0], 9);
  });

  it('a quarter turn as it is stored (rounded) is the same frame too', () => {
    // A thin upright board, and the same one a quarter turn on with its width and depth swapped: one of the two draws.
    const apart: string[] = [];
    const pair = (yaw: number, other: number, swap: boolean) => {
      const boxes = [box([-4, 0, -0.125], [4, 4, 0.125], 'wall', { yaw }), box(swap ? [-0.125, 0, -4] : [-4, 0, -0.125], swap ? [0.125, 4, 4] : [4, 4, 0.125], 'wall', { yaw: other })];
      if (visibleFaces(boxes).some((f) => f.box === 1)) apart.push(`${yaw} and ${other}`);
    };
    // Every eighth of a degree as a map keeps it, to a millionth of a radian.
    const stored = (deg: number) => Math.round((deg * Math.PI * 1e6) / 180) / 1e6;
    for (let n = 1; n < 720; n++) for (const more of [90, -90, 180, 270]) pair(stored(n / 8), stored(n / 8 + more), more % 180 !== 0);
    // A ring of sixteen as the round towers' stones keep it, to four decimals.
    const ring = (n: number) => (n * 3927) / 10_000;
    for (let n = 0; n < 4; n++) for (const more of [4, 8, 12]) pair(ring(n), ring(n + more), more !== 8);
    expect(apart).toEqual([]);
  });

  it('unturned boxes keep their own corners beside one a stored quarter turn on, whichever comes first', () => {
    // Either side of the true quarter, as maps (six decimals) and set pieces (four) store it.
    const far = box([200, 0, 150], [204, 3, 150.3]);
    const corners = (boxes: WorldBox[]) => visibleFaces(boxes).filter((f) => boxes[f.box] === far).map((f) => f.corners);
    for (const [yaw, swap] of [[1.5708, true], [1.570796, true], [-1.5708, true], [3.1416, false], [3.141593, false], [4.7124, true], [4.712389, true]] as const) {
      const turned = box(swap ? [-0.125, 0, -4] : [-4, 0, -0.125], swap ? [0.125, 4, 4] : [4, 4, 0.125], 'wall', { yaw });
      expect(visibleFaces([box([-4, 0, -0.125], [4, 4, 0.125]), turned]).filter((f) => f.box === 1), `${yaw}: the same board twice, one draws`).toEqual([]);
      // (250 m out, a frame turned by the 7e-6 that 3.1416 is off would move it 2 mm.)
      expect(corners([turned, far]), `${yaw}`).toEqual(corners([far]));
    }
  });

  it('a box is drawn where its turn puts it, and only a turn rounded from a whole eighth of a degree is taken for that', () => {
    // How far (m) the drawn corners of a block as long as one can be lie from its own, level or on a slope.
    const off = (yaw: number, pitch: number) => {
      const own = [-32, 32].flatMap((x) => [0, 1].flatMap((y) => [-0.5, 0.5].map((z) => quatRotate(boxQuat(yaw, pitch), x, y - 0.5, z).map((v, k) => (k === 1 ? v + 0.5 : v)))));
      const drawn = visibleFaces([box([-32, 0, -0.5], [32, 1, 0.5], 'wall', { yaw, ...(pitch ? { pitch } : {}) })]).flatMap((f) => f.corners);
      return Math.max(...drawn.map((c) => Math.min(...own.map((o) => Math.hypot(c[0] - o[0]!, c[1] - o[1]!, c[2] - o[2]!)))));
    };
    for (const pitch of [0, 0.05]) {
      for (const yaw of [0.3927, 0.7854, 1.5708, 1.570796, 3.1416, 4.7124]) expect(off(yaw, pitch), `${yaw}, ${pitch}`).toBeLessThan(0.00065);
      // Its own: a turn far from any of them, a ring of 32 kept to four decimals (0.1963 is 11.25° less 5e-5), just past the 2e-5 either side.
      for (const yaw of [0.7, 0.700003, 0.0005, 0.1963, Math.PI / 4 + 2.1e-5, Math.PI / 4 - 2.1e-5, Math.PI / 2 + 2.1e-5, Math.PI / 2 - 2.1e-5]) expect(off(yaw, pitch), `${yaw}, ${pitch}`).toBeLessThan(1e-9);
    }
  });

  it('a rail and the ramp\'s after it, turned as a map keeps a turn, draw once where both lie, however far out they stand', () => {
    // (Iron Maw's walkways: 3 millionths apart in their turns, they counted as two planes 80 m from the middle.)
    for (const [turn, yaw] of [[Math.PI, 3.14159], [Math.PI, 3.1416], [Math.PI / 2, 1.5708], [-Math.PI / 2, -1.5708], [Math.PI / 4, 0.7854], [0.7, 0.7]] as const) {
      const at = (along: number, up: number, half: [number, number, number], extra: Partial<WorldBox> = {}) => {
        const c = [Math.sin(turn) * along, up, Math.cos(turn) * along] as const;
        return box([c[0] - half[0], c[1] - half[1], c[2] - half[2]], [c[0] + half[0], c[1] + half[1], c[2] + half[2]], 'floor', { yaw, ...extra });
      };
      const rails = [at(0, 5, [0.05, 0.5, 10]), at(18, 5.4, [0.05, 0.5, 9], { pitch: 0.05 })];
      const once = drawnArea(visibleFaces(rails));
      // (Something of one lies in the other: together they draw less than each alone.)
      expect(once, `${yaw}`).toBeLessThan(rails.reduce((s, r) => s + drawnArea(visibleFaces([r])), 0) - 1);
      for (const [x, z] of [[170, 80], [-80, 170], [250, 250]] as const) expect(drawnArea(visibleFaces(moved(rails, x, z))), `${yaw} at ${x}, ${z}`).toBeCloseTo(once, 3);
    }
  });

  it('a gable\'s two rafters draw once where they cross, also where their plane lies half way between two keys (KEY-EDGE)', () => {
    // (The chapel's low range, a quarter turned: its plane lay 0.29755 m from the middle, half way between two tenths of a
    // millimetre. A rafter whose foot stands in a stone draws from another corner than its whole face has, the two rounded
    // to different sides, and the face wasn't cut.)
    const tilt = 0.4189;
    const at = (x: number, y: number, z: number, half: [number, number, number], yaw: number) => box([x - half[0], y - half[1], z - half[2]], [x + half[0], y + half[1], z + half[2]], 'solid', { yaw, pitch: tilt });
    const [there, back] = [(5 * Math.PI) / 4, Math.PI / 4];
    const down = (yaw: number) => [-0.8 * Math.sin(yaw) * Math.cos(tilt), -0.8 * Math.sin(tilt), -0.8 * Math.cos(yaw) * Math.cos(tilt)] as const;
    const [dx, dy, dz] = down(there);
    const gable = [at(-1.6 + dx, 1.23 + dy, -1.6 + dz, [0.35, 0.1, 0.15], there), at(-1.6, 1.23, -1.6, [0.3, 0.06, 0.82], there), at(-2.4, 1.23, -2.4, [0.3, 0.06, 0.82], back)];
    const n = [-Math.SQRT1_2, Math.SQRT1_2] as const;
    const front = visibleFaces(gable).find((f) => f.box === 1 && f.normal[0] * n[0] + f.normal[2] * n[1] > 0.999)!;
    const d = front.corners[0]![0] * n[0] + front.corners[0]![2] * n[1];
    const once = drawnArea(visibleFaces(gable));
    expect(once).toBeLessThan(drawnArea(visibleFaces(gable.slice(0, 2))) + drawnArea(visibleFaces(gable.slice(2))) - 0.03);
    const twice: number[] = [];
    for (let k = 0; k < 400; k++) {
      const by = k * 1.25e-4 + 0.5e-4 - d;
      if (Math.abs(drawnArea(visibleFaces(moved(gable, n[0] * by, n[1] * by))) - once) > 1e-3) twice.push(k);
    }
    expect(twice).toEqual([]);
  });

  it('faces of differently turned boxes in the same plane: the outranked one is cut by the other as a polygon', () => {
    // A floor slab and a block turned 30° on it, tops level (blocks are floors: the later box wins).
    const boxes = [box([0, -0.5, 0], [8, 0, 8], 'floor'), box([2, -0.3, 2], [4, 0, 4], 'floor', { yaw: Math.PI / 6 })];
    expect(coplanarOverlaps(boxes)).toHaveLength(1);
    const faces = visibleFaces(boxes);
    expect(coplanarOverlaps(boxes, { faces })).toEqual([]);
    // The slab's top is cut into convex pieces round the block: 64 m² less the block's 4 m² (plus the seam).
    const slabTop = facesOf(faces, 0, [0, 1, 0]);
    expect(slabTop.length).toBeGreaterThan(1);
    const polyArea = (f: RenderFace) => Math.abs(f.corners.reduce((s, a, i) => { const b = f.corners[(i + 1) % f.corners.length]!; return s + a[0] * b[2] - b[0] * a[2]; }, 0) / 2);
    expect(slabTop.reduce((s, f) => s + polyArea(f), 0)).toBeCloseTo(60, 1);
    // Pieces keep the winding (front face up) and lie in the plane.
    const winding = (cs: readonly (readonly number[])[]) => Math.sign(cs.reduce((s, a, i) => { const b = cs[(i + 1) % cs.length]!; return s + a[0]! * b[2]! - b[0]! * a[2]!; }, 0));
    const up = winding(axisFaces([0, 0, 0], [1, 1, 1])[2]![0]);
    for (const f of slabTop) {
      expect(f.corners.every((c) => c[1] === 0)).toBe(true);
      expect(winding(f.corners)).toBe(up);
    }
    expect(total(facesOf(faces, 1, [0, 1, 0]))).toBeCloseTo(4, 6);
  });
});

/** Every face point that can be seen draws exactly once; points inside another box don't draw (sampled). */
function checkCoverage(boxes: readonly WorldBox[], faces: readonly RenderFace[], samples: number): void {
  const drawn = boxes.map((b, i) => ({ b, i })).filter(({ b }) => b.kind !== 'prop' && b.kind !== 'barrier');
  // Boxes hide each other only within a frame (the same turn, a quarter turn apart, or the same tilt).
  const sameFrame = (a: WorldBox, b: WorldBox) => {
    if (a.pitch || a.roll || b.pitch || b.roll) return (a.yaw ?? 0) === (b.yaw ?? 0) && (a.pitch ?? 0) === (b.pitch ?? 0) && (a.roll ?? 0) === (b.roll ?? 0);
    const d = (((a.yaw ?? 0) - (b.yaw ?? 0)) / (Math.PI / 2)) % 1;
    return Math.min(Math.abs(d), 1 - Math.abs(d)) < 1e-6;
  };
  const local = (b: WorldBox, p: readonly number[]) => {
    const c = [0, 1, 2].map((k) => (b.min[k]! + b.max[k]!) / 2);
    const q = boxQuat(b.yaw, b.pitch, b.roll);
    const d = quatRotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, p[0]! - c[0]!, p[1]! - c[1]!, p[2]! - c[2]!);
    return d.map((v, k) => v + c[k]!);
  };
  // Distance outside the box (negative inside), in the box's own frame.
  const dist = (b: WorldBox, p: readonly number[]) => {
    const l = local(b, p);
    return Math.max(...[0, 1, 2].map((k) => Math.max(b.min[k]! - l[k]!, l[k]! - b.max[k]!)));
  };
  // The boxes near enough to touch a point or hold it (their corners reach `reach` from their middle): the checks below
  // ask for 1 cm at most. St. Jasper's has tens of thousands, and measuring every one for every point took a minute.
  const middles = drawn.map(({ b }) => [0, 1, 2].map((k) => (b.min[k]! + b.max[k]!) / 2));
  const reach = drawn.map(({ b }) => Math.hypot(...[0, 1, 2].map((k) => (b.max[k]! - b.min[k]!) / 2)) + 0.02);
  const around = (p: readonly number[]) => drawn.filter((_, j) => (p[0]! - middles[j]![0]!) ** 2 + (p[1]! - middles[j]![1]!) ** 2 + (p[2]! - middles[j]![2]!) ** 2 <= reach[j]! ** 2);
  const byBox = new Map<number, RenderFace[]>();
  for (const f of faces) byBox.set(f.box, [...(byBox.get(f.box) ?? []), f]);
  let seed = 7;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
  let seen = 0;
  for (let s = 0; s < samples; s++) {
    const { b, i } = drawn[Math.floor(rnd() * drawn.length)]!;
    const face = Math.floor(rnd() * 6);
    const axis = face >> 1;
    const l = [0, 1, 2].map((k) => (k === axis ? (face & 1 ? b.min[k]! : b.max[k]!) : b.min[k]! + (b.max[k]! - b.min[k]!) * rnd()));
    if ([0, 1, 2].some((k) => k !== axis && b.max[k]! - b.min[k]! < 0.01)) continue;
    // Back to world.
    const c = [0, 1, 2].map((k) => (b.min[k]! + b.max[k]!) / 2);
    const w = quatRotate(boxQuat(b.yaw, b.pitch, b.roll), l[0]! - c[0]!, l[1]! - c[1]!, l[2]! - c[2]!).map((v, k) => v + c[k]!);
    const others = around(w).filter((o) => o.i !== i);
    const near = others.map((o) => dist(o.b, w));
    const hiders = others.filter((o) => sameFrame(o.b, b)).map((o) => dist(o.b, w));
    // The point and the face's normal in the frame the faces' `flat` corners are in (where the texture is laid out:
    // the box's own frame, save for its quarter turns, faces.ts flatOf).
    const n0 = [0, 1, 2].map((k) => (k === axis ? (face & 1 ? -1 : 1) : 0));
    const fn = flatNormalOf(b, quatRotate(boxQuat(b.yaw, b.pitch, b.roll), n0[0]!, n0[1]!, n0[2]!));
    const fAxis = fn.findIndex((v) => v !== 0);
    const lf = flatOf(b, w);
    // The pieces of the face that hold the point, `by` metres or more inside their edges.
    const holding = (by: number) => (byBox.get(i) ?? []).filter((f) => {
      const fl = f.flat;
      if (f.flatNormal[fAxis] !== fn[fAxis]) return false;
      // Inside the (convex) piece, on the face's two in-plane axes.
      const [ua, va] = [0, 1, 2].filter((k) => k !== fAxis) as [number, number];
      const sides = fl.map((p, j) => {
        const q = fl[(j + 1) % fl.length]!;
        const [du, dv] = [q[ua]! - p[ua]!, q[va]! - p[va]!];
        return { side: du * (lf[va]! - p[va]!) - dv * (lf[ua]! - p[ua]!), least: by * Math.hypot(du, dv) };
      });
      return sides.every(({ side, least }) => side >= least - 1e-9) || sides.every(({ side, least }) => side <= 1e-9 - least);
    }).length;
    // Where two pieces of one face meet they reach past each other by a hair, on purpose (JOIN and SEAM in map/faces.ts,
    // under a millimetre together): a point in there is in both, and still drawn once.
    const covered = Math.min(holding(0), Math.max(1, holding(1e-3)));
    if (near.every((d) => d > 0.01)) {
      seen++;
      expect(covered, `box ${i} (${b.kind} ${b.sourceId}) face ${face} at ${w.map((v) => v.toFixed(3))}: open to view, drawn ${covered} times`).toBe(1);
    } else if (hiders.some((d) => d < -0.01)) expect(covered, `box ${i} face ${face} at ${w.map((v) => v.toFixed(3))}: inside another box, drawn`).toBe(0);
  }
  expect(seen).toBeGreaterThan(samples / 10);
}

describe('the check that every face point draws once', () => {
  // A plank with a wall on half of it: its top is drawn in two pieces that lap over each other by a hair for 2 m.
  const boxes = [box([0, -0.2, 0], [4, 0, 0.1], 'floor'), box([0, -0.1, 0], [2, 1, 0.05])];
  const faces = visibleFaces(boxes);
  /** The pieces of the plank's top reaching `by` metres further out on every side. */
  const wider = (by: number) => faces.map((f): RenderFace => {
    if (f.box !== 0 || f.flatNormal[1] !== 1) return f;
    const mid = [0, 2].map((k) => (Math.min(...f.flat.map((p) => p[k]!)) + Math.max(...f.flat.map((p) => p[k]!))) / 2);
    return { ...f, flat: f.flat.map((p) => [p[0] + Math.sign(p[0] - mid[0]!) * by, p[1], p[2] + Math.sign(p[2] - mid[1]!) * by]) as unknown as RenderFace['flat'] };
  });
  it('lets the laps pass that are meant, and finds one of 4 mm', () => {
    expect(facesOf(faces, 0, [0, 1, 0]).length).toBe(2);
    checkCoverage(boxes, faces, 60_000);
    expect(() => checkCoverage(boxes, wider(0.002), 60_000)).toThrow(/open to view, drawn 2 times/);
  });
});

describe('visibleFaces on real maps', () => {
  // Plain tiles, turned (St Jasper's stands at an angle), tilted roofs (Saltmarsh Harbor), the biggest map.
  // (Seconds, now that only the boxes by a point are measured; St. Jasper's took 45 s of these 90 on CI.)
  it.each(['phase0_arena', 'st_johns', 'saltmarsh_harbor', 'norman_shores'])('%s: every open face point draws once, hidden ones not at all', { timeout: 90_000 }, (id) => {
    const boxes = drawnBoxes(id);
    checkCoverage(boxes, visibleFaces(boxes), 1500);
  });

  it.each(['phase0_arena', 'saltmarsh_harbor'])('%s: no two pieces of a surface only touch', { timeout: 60_000 }, (id) => {
    const boxes = drawnBoxes(id);
    expect(onlyTouching(boxes, visibleFaces(boxes))).toEqual([]);
  });

  it('Iron Maw draws the same wherever it stands: its walkways and ramps, 170 m from the middle, lie in one plane', { timeout: 60_000 }, () => {
    const boxes = drawnBoxes('iron_maw');
    const here = drawnArea(visibleFaces(boxes));
    for (const [x, z] of [[-170, -80], [170, 80]] as const) expect(drawnArea(visibleFaces(moved(boxes, x, z))), `moved by ${x}, ${z}`).toBeCloseTo(here, 2);
  });

  it('leaves the boxes as they were (collision and navigation never see this pass)', () => {
    const boxes = drawnBoxes('phase0_arena');
    const before = JSON.stringify(boxes);
    visibleFaces(boxes);
    expect(JSON.stringify(boxes)).toBe(before);
  });
});

/**
 * The pieces that draw sides twice because they keep a quarter turn to three decimals (1.571) and so miss what stands beside
 * them by a few hundredths of a millimetre: four of the tunnel kit's and the bandstand's roof (COARSE-TURNS in docs/QUEUE.md).
 */
const COARSE = ['core.tunnel_road_wide_t', 'core.tunnel_concrete_t', 'core.tunnel_concrete_to_cave', 'core.tunnel_brick_to_concrete', 'setpiece.bandstand'];
const coarseTurns = (id: string): RegExp => {
  const map = JSON.parse(readFileSync(new URL(`${id}.json`, MAPS), 'utf8')) as { classicStructure: { tiles: { id: string; tile: string }[] }; setPieces?: { id: string; piece: string }[] };
  const tiles = map.classicStructure.tiles.filter((t) => COARSE.includes(t.tile)).map((t) => t.id);
  const pieces = (map.setPieces ?? []).filter((p) => COARSE.includes(p.piece)).map((p) => `sp_${p.id}_\\d+`);
  return new RegExp(`^(${[...tiles, ...pieces].join('|') || '-'})$`);
};

// The audit: coplanar overlaps (two faces in the same plane, facing the same way, overlapping by more than a
// SLIVER both ways) in what every map draws. Goal zero, with no allow-list.
describe('z-fighting audit over maps/', () => {
  // Sized like the props audit below (the same maps, the same full face pass): Sandfall Colosseum is 52,000 boxes and
  // 328,000 faces, 8 s of CPU alone (6.9 s of it visibleFaces), past the 20 s default on a busy
  // machine (25 s at a load of 16).
  it.each(ids)('%s draws no coplanar overlaps', { timeout: 60_000 }, (id) => {
    const boxes = drawnBoxes(id);
    const faces = visibleFaces(boxes);
    const left = coplanarOverlaps(boxes, { faces });
    expect(
      left.slice(0, 5).map((o) => `${boxes[o.a]!.kind} ${boxes[o.a]!.sourceId} / ${boxes[o.b]!.kind} ${boxes[o.b]!.sourceId} at ${o.center.map((v) => v.toFixed(2))} (${o.area.toFixed(3)} m²)`),
      `${left.length} coplanar overlaps (thinner than ${SLIVER} m don't count)`,
    ).toEqual([]);
    // Again by a measure of its own, taken where two sides meet.
    const known = coarseTurns(id);
    const twice = doubled(boxes, faces).filter((d) => !known.test(boxes[d.a]!.sourceId));
    expect(twice.slice(0, 5).map((d) => `${boxes[d.a]!.sourceId} / ${boxes[d.b]!.sourceId} at ${d.at.map((v) => v.toFixed(2))} (${d.area.toFixed(3)} m²)`), `${twice.length} sides drawn twice`).toEqual([]);
  });
});

// Props (docs/LOOK.md, "No flicker: props"): a prop's contact faces (its model's flat faces in the planes of its
// bounding box: tools/content/prop-contacts.mjs) in the plane of a level face or another prop's, seen from the same side.
// Against the level, the level's depth bias draws the prop (client test levelMerge.test.ts checks every level material
// carries it); between props, the later one is drawn FLUSH_LIFT apart (propFlushLifts). Goal: none left, no allow-list.
describe('props and z-fighting', () => {
  const prop = (id: string, model: string, position: [number, number, number], yaw = 0): MapEntity => ({ id, kind: 'prop', model, position, yaw, scale: 1, solid: false, tint: null });
  const floorMap = (props: MapEntity[]) => {
    const map = makeMap([]);
    return { ...map, entities: [...map.entities, ...props] };
  };
  const slab = [box([-10, -0.5, -10], [10, 0, 10], 'floor')];

  it("a rug whose cloth lies on its base fights the floor; one 2 cm thick, or a chair's downward base, doesn't", () => {
    const map = floorMap([prop('rug', 'prop.hm_rug', [0, 0, 0]), prop('thick', 'prop.rug', [4, 0, 0]), prop('chair', 'prop.armchair', [-4, 0, 0])]);
    const { level, props } = propCoplanar(map, PROP_CONTACTS, slab, visibleFaces(slab));
    expect(new Set(level.map((o) => o.a))).toEqual(new Set(['rug']));
    expect(level[0]!.normal).toEqual([0, 1, 0]);
    expect(props).toEqual([]);
    // A hair above the floor is still in its plane on a phone's depth buffer; a centimetre isn't.
    expect(propCoplanar(floorMap([prop('rug', 'prop.hm_rug', [0, PROP_FLUSH / 2, 0])]), PROP_CONTACTS, slab, visibleFaces(slab)).level).toHaveLength(1);
    expect(propCoplanar(floorMap([prop('rug', 'prop.hm_rug', [0, 0.01, 0])]), PROP_CONTACTS, slab, visibleFaces(slab)).level).toEqual([]);
  });

  it('double-sided bases fight what they stand on; the prop on top is drawn a hair higher, and the pair is clear', () => {
    // A small crate (double-sided faces) on a large one, flush.
    const map = floorMap([prop('big', 'prop.crate_large', [0, 0, 0]), prop('small', 'prop.crate_small', [0, 1.1, 0])]);
    const before = propCoplanar(map, PROP_CONTACTS, slab, []);
    expect(before.props.length).toBeGreaterThan(0);
    const lifts = propFlushLifts(map, PROP_CONTACTS, slab);
    expect([...lifts.keys()]).toEqual(['small']);
    expect(lifts.get('small')![1]).toBeCloseTo(FLUSH_LIFT, 9);
    expect(propCoplanar(map, PROP_CONTACTS, slab, [], lifts).props).toEqual([]);
  });

  it('a chain of overlapping pieces alternates (no lift piles up), and a prop inside another clears on every axis', () => {
    const chain = floorMap([0, 1, 2, 3, 4].map((i) => prop(`c${i}`, 'prop.crate_large', [0.9 * i, 0, 0])));
    const lifts = propFlushLifts(chain, PROP_CONTACTS, slab);
    expect(propCoplanar(chain, PROP_CONTACTS, slab, [], lifts).props).toEqual([]);
    expect(Math.max(...[...lifts.values()].map((v) => Math.hypot(...v)))).toBeLessThanOrEqual(2 * FLUSH_LIFT + 1e-9);
    const twins = floorMap([prop('a', 'prop.metal_crate', [0, 0, 0]), prop('b', 'prop.metal_crate', [0, 0, 0])]);
    const t = propFlushLifts(twins, PROP_CONTACTS, slab);
    expect(propCoplanar(twins, PROP_CONTACTS, slab, [], t).props).toEqual([]);
  });

  it('turned props are placed in their turn (a quarter turn takes the back to -x)', () => {
    // Shelf end: a double-sided back panel on its -z side, 0.381 m behind its centre. Turned a quarter (local +z goes to
    // +x), the back lies at x = -0.381: against a wall's face there.
    const map = floorMap([prop('s', 'prop.shelf_end', [0, 0, 0], Math.PI / 2)]);
    const wall = [box([-1, 0, -5], [-0.381, 3, 5], 'wall')];
    const { level } = propCoplanar(map, PROP_CONTACTS, wall, visibleFaces(wall));
    expect(level.some((o) => Math.abs(o.normal[0] - 1) < 1e-9 && o.area > 1)).toBe(true);
    // Unturned, the back faces -z: nothing on that wall's face (its base still meets the wall's underside).
    expect(propCoplanar(floorMap([prop('s', 'prop.shelf_end', [0, 0, 0])]), PROP_CONTACTS, wall, visibleFaces(wall)).level.filter((o) => o.normal[0] !== 0)).toEqual([]);
  });
});

const propTotals = { level: 0, props: 0, lifted: 0 };
describe('props z-fighting audit over maps/', () => {
  it.each(ids)('%s: props flush with props are drawn apart, none left fighting', { timeout: 60_000 }, (id) => {
    const map = loadedMap(id);
    const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
    const raw = propCoplanar(map, PROP_CONTACTS, boxes, visibleFaces(boxes));
    const lifts = propFlushLifts(map, PROP_CONTACTS, boxes);
    const left = propCoplanar(map, PROP_CONTACTS, boxes, [], lifts).props;
    propTotals.level += raw.level.length;
    propTotals.props += raw.props.length;
    propTotals.lifted += lifts.size;
    expect(left.slice(0, 5).map((o) => `${o.a} / ${o.b} at ${o.center.map((v) => v.toFixed(2))} (${o.area.toFixed(3)} m²)`), `${left.length} prop pairs still flush`).toEqual([]);
    // Every lift stays a hair: never a visible gap.
    for (const v of lifts.values()) expect(Math.hypot(...v)).toBeLessThan(4 * FLUSH_LIFT);
  });

  it('totals (props drawn by the level depth bias, prop pairs drawn apart)', () => {
    console.log(`props on the level, coplanar: ${propTotals.level} (drawn over it by the depth bias); prop pairs flush: ${propTotals.props} (${propTotals.lifted} props drawn apart)`);
  });
});

// MapMaker's warning: a free block flush with another piece in a different look (one warning for the map).
describe('coplanar spots (MapMaker warning and Overlaps highlight)', () => {
  const block = (id: string, position: [number, number, number], size: [number, number, number], material: string | null): MapEntity => ({ id, kind: 'block', position, size, yaw: 0, material, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
  const withBlocks = (blocks: MapEntity[]) => {
    const map = makeMap([]);
    return { ...map, entities: [...map.entities, ...blocks] };
  };

  it('two blocks with level tops in different materials: one warning naming them, spots to highlight', () => {
    const map = withBlocks([block('b1', [0, 0, 0], [4, 1, 4], 'core.concrete'), block('b2', [2, 0, 0], [4, 1, 2], 'core.sandstone')]);
    const spots = coplanarSpots(map);
    expect(spots.length).toBeGreaterThan(0);
    expect(spots.every((s) => s.ids.includes('b1') && s.ids.includes('b2'))).toBe(true);
    const issues = coplanarIssues(map, spots);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ severity: 'warning', code: 'geometry.coplanar', targetId: 'b2' });
    expect(issues[0]!.message).toMatch(/b1 and b2/);
  });

  it('nothing to say when the faces look the same, or nothing lines up', () => {
    expect(coplanarIssues(withBlocks([block('b1', [0, 0, 0], [4, 1, 4], 'core.concrete'), block('b2', [2, 0, 0], [4, 1, 2], 'core.concrete')]))).toEqual([]);
    expect(coplanarIssues(withBlocks([block('b1', [0, 0, 0], [4, 1, 4], 'core.concrete'), block('b2', [2, 0.1, 0], [4, 1.2, 2], 'core.sandstone')]))).toEqual([]);
  });

  it("a set piece's parts against each other are one piece (nothing the author can move); a block flush with a part is a spot", () => {
    const map: MapDocument = { ...makeMap([]), setPieces: [{ id: 'setpiece_a', piece: 'setpiece.insula', x: 0, y: 0, z: 0, rotation: 0, mirror: false }] };
    const ex = expandSetPieces(map, builtInSetPieces());
    const inside = coplanarSpots(ex.map);
    // The insula's floors meet its stairwell's in a different look: spots, until its parts count as one piece.
    expect(inside.length).toBeGreaterThan(0);
    expect(coplanarSpots(ex.map, undefined, ex.partOf)).toEqual([]);
    const s = inside[0]!;
    const axis = s.normal.findIndex((v) => Math.abs(v) > 0.5);
    const size: [number, number, number] = [0.5, 0.5, 0.5];
    const at = [...s.center] as [number, number, number];
    // A small block whose face lies in the spot's plane, beside the part's face (blocks stand on their base).
    at[axis] = at[axis]! - (s.normal[axis]! > 0 ? 0.25 : -0.25);
    if (axis === 1) at[1] -= 0.25;
    const withBlock = { ...ex.map, entities: [...ex.map.entities, block('b1', at, size, 'core.sandstone')] };
    const spots = coplanarSpots(withBlock, undefined, ex.partOf);
    expect(spots.length).toBeGreaterThan(0);
    expect(spots.every((p) => p.ids.includes('b1'))).toBe(true);
  });
});
