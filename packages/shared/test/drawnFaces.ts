// What a drawn level looks like from anywhere, worked out on its faces alone: whether a ray meets them where it enters the
// boxes, which two of them look at each other, which two lie over each other and which one wins on the screen. For
// facesNear.test.ts, hiddenEdges.test.ts, zfight.test.ts and scripts that try many more buildings.
import { boxQuat, quatRotate, type RenderFace, type WorldBox } from '../src/index.ts';
import { planeGeometry } from '../src/map/faces.ts';

export type V = [number, number, number];
export const YAW = 0.4;
export const turned = (yaw: number, p: readonly number[]): V => quatRotate(boxQuat(yaw), p[0]!, p[1]!, p[2]!);
/** A vector of the world in a box's own frame, and back. */
const inBox = (b: WorldBox, p: readonly number[]): V => {
  const { x, y, z, w } = boxQuat(b.yaw, b.pitch, b.roll);
  return quatRotate({ x: -x, y: -y, z: -z, w }, p[0]!, p[1]!, p[2]!);
};
const fromBox = (b: WorldBox, p: readonly number[]): V => quatRotate(boxQuat(b.yaw, b.pitch, b.roll), p[0]!, p[1]!, p[2]!);
const middleOf = (b: WorldBox): V => [0, 1, 2].map((k) => (b.min[k]! + b.max[k]!) / 2) as V;
const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const sub = (a: readonly number[], b: readonly number[]): V => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A block that spans min to max before its turn about the world's origin; its middle on whole millimetres when `round`. */
export function block(min: V, max: V, kind: WorldBox['kind'] = 'wall', round = false, yaw = YAW): WorldBox {
  const h = [0, 1, 2].map((k) => (max[k]! - min[k]!) / 2);
  const c = turned(yaw, [0, 1, 2].map((k) => (max[k]! + min[k]!) / 2)).map((v) => (round ? Math.round(v * 1000) / 1000 : v));
  return { min: [c[0]! - h[0]!, c[1]! - h[1]!, c[2]! - h[2]!], max: [c[0]! + h[0]!, c[1]! + h[1]!, c[2]! + h[2]!], kind, sourceId: 't', yaw };
}

/** Pairs of drawn faces of boxes turned alike that look at each other across at most 1.5 mm, over more than 1 cm each way. */
export function facing(boxes: readonly WorldBox[], faces: readonly RenderFace[]): number {
  // Every face as a rectangle in the frame its box's turn makes, by the axis it lies across.
  const planes = new Map<string, { up: boolean; d: number; r: [number, number, number, number]; box: number }[]>();
  for (const f of faces) {
    const b = boxes[f.box]!;
    if (b.pitch || b.roll) continue;
    const t = (((b.yaw ?? 0) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
    const n = turned(-t, f.normal);
    const axis = n.findIndex((v) => Math.abs(v) > 0.5);
    const c = f.corners.map((p) => turned(-t, p));
    const [u, v] = [0, 1, 2].filter((k) => k !== axis) as [number, number];
    const key = `${Math.round(t * 1e6)} ${axis}`;
    if (!planes.has(key)) planes.set(key, []);
    planes.get(key)!.push({ up: n[axis]! > 0, d: c[0]![axis]!, r: [Math.min(...c.map((p) => p[u]!)), Math.max(...c.map((p) => p[u]!)), Math.min(...c.map((p) => p[v]!)), Math.max(...c.map((p) => p[v]!))], box: f.box });
  }
  let found = 0;
  for (const list of planes.values()) {
    list.sort((a, b) => a.d - b.d);
    for (let i = 0; i < list.length; i++) {
      // The lower one looks up, the upper one (or one in the same plane) down.
      for (let j = i + 1; j < list.length && list[j]!.d - list[i]!.d <= 1.5e-3; j++) {
        const [a, b] = [list[i]!, list[j]!];
        if (a.up === b.up || a.box === b.box || (!a.up && b.d - a.d > 1e-4)) continue;
        if (Math.min(a.r[1], b.r[1]) - Math.max(a.r[0], b.r[0]) > 0.01 && Math.min(a.r[3], b.r[3]) - Math.max(a.r[2], b.r[2]) > 0.01) found++;
      }
    }
  }
  return found;
}

/**
 * Pairs of drawn faces of two boxes in one plane, turned the same way, that lie over each other on more than 1 cm² and
 * wider than 2 mm (they flicker). Measured where they overlap: coplanarOverlaps compares the planes' distances from the
 * map's middle, where 170 m out a turn three millionths off looks like a gap of half a millimetre.
 */
export function doubled(boxes: readonly WorldBox[], faces: readonly RenderFace[]): { a: number; b: number; area: number; at: V }[] {
  const { planeOf, to2, to3, intersect, area2, width } = planeGeometry;
  const CELL = 4;
  const cells = new Map<string, number[]>();
  const spans = faces.map((f) => [0, 1, 2].map((k) => [Math.min(...f.corners.map((c) => c[k]!)) - 1e-3, Math.max(...f.corners.map((c) => c[k]!)) + 1e-3] as const));
  spans.forEach(([x, y, z], i) => {
    for (let u = Math.floor(x![0] / CELL); u <= Math.floor(x![1] / CELL); u++)
      for (let v = Math.floor(y![0] / CELL); v <= Math.floor(y![1] / CELL); v++)
        for (let w = Math.floor(z![0] / CELL); w <= Math.floor(z![1] / CELL); w++) {
          const key = `${u},${v},${w}`;
          const list = cells.get(key);
          if (list) list.push(i);
          else cells.set(key, [i]);
        }
  });
  const out: { a: number; b: number; area: number; at: V }[] = [];
  for (const [key, list] of cells) {
    for (let i = 0; i < list.length; i++) {
      const p = faces[list[i]!]!;
      const ps = spans[list[i]!]!;
      for (let j = i + 1; j < list.length; j++) {
        const q = faces[list[j]!]!;
        if (p.box === q.box || dot(p.normal, q.normal) < 1 - 1e-6) continue;
        const qs = spans[list[j]!]!;
        if (ps.some(([lo, hi], k) => lo > qs[k]![1] || qs[k]![0] > hi)) continue;
        // (Each pair once: in the lowest cell both reach.)
        if (ps.map(([lo], k) => Math.floor(Math.max(lo, qs[k]![0]) / CELL)).join(',') !== key) continue;
        const plane = planeOf(p.normal, p.corners[0]!);
        const hit = intersect(p.corners.map((c) => to2(plane, c)), q.corners.map((c) => to2(plane, c)));
        if (hit.length < 3 || Math.abs(area2(hit)) < 1e-4 || width(hit) < 2e-3) continue;
        const at = hit.map((c) => to3(plane, c)).reduce((s, c) => [s[0] + c[0] / hit.length, s[1] + c[1] / hit.length, s[2] + c[2] / hit.length], [0, 0, 0] as V);
        if (Math.abs(dot(q.normal, sub(at, q.corners[0]!))) <= 1e-4) out.push({ a: p.box, b: q.box, area: Math.abs(area2(hit)), at });
      }
    }
  }
  return out;
}

/**
 * Strips over a hair (a drawn face whose middle lies past its own box), more than 5 mm long, that nobody can look at: a
 * centimetre before their middle and before both edges of the hair there is a box, or two at most 1.5 mm apart.
 */
export function buried(boxes: readonly WorldBox[], faces: readonly RenderFace[]): RenderFace[] {
  return faces.filter((f) => {
    const middle = [0, 1, 2].map((k) => f.corners.reduce((s, c) => s + c[k]!, 0) / f.corners.length) as V;
    if (outside([boxes[f.box]!], middle) < 4e-5) return false;
    // Which way it is narrow: square to its longest side.
    const long = f.corners.map((c, i) => sub(f.corners[(i + 1) % f.corners.length]!, c)).reduce((x, y) => (Math.hypot(...y) > Math.hypot(...x) ? y : x));
    if (Math.hypot(...long) <= 0.005) return false;
    const w = cross(f.normal, long).map((x) => x / Math.hypot(...long)) as V;
    const half = Math.max(...f.corners.map((c) => dot(sub(c, middle), w)));
    // (The strip laps 0.4 mm over either side.)
    return [0, half - 4e-4, 4e-4 - half].every((x) => {
      const p = [0, 1, 2].map((k) => middle[k]! + f.normal[k]! * 0.01 + w[k]! * x) as V;
      return outside(boxes, p) <= 0 || struck(boxes, p, w) + struck(boxes, p, w.map((v) => -v) as V) <= 1.5e-3;
    });
  });
}

/** Where a ray meets a face from in front (Infinity: nowhere). */
function meets(f: RenderFace, from: V, dir: V): number {
  const facingIt = dot(f.normal, dir);
  if (facingIt >= -1e-9) return Infinity;
  const t = dot(f.normal, sub(f.corners[0]!, from)) / facingIt;
  if (t <= 0) return Infinity;
  const p: V = [from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t];
  const c = f.corners;
  // Inside every edge, whichever way round the corners run.
  let plus = 0;
  let minus = 0;
  for (let i = 0; i < c.length; i++) {
    const s = dot(f.normal, cross(sub(c[(i + 1) % c.length]!, c[i]!), sub(p, c[i]!)));
    if (s > 0) plus++;
    else if (s < 0) minus++;
  }
  return plus && minus ? Infinity : t;
}

/** Where a ray first meets a drawn face from in front (Infinity: nowhere). */
export const seen = (faces: readonly RenderFace[], from: V, dir: V): number => faces.reduce((best, f) => Math.min(best, meets(f, from, dir)), Infinity);

/**
 * Of so many looks at the boxes' edges, those that show a face with another in front of it that comes out nowhere beside:
 * how far under that one's surface it lies (m). The game sets the level back by its slope (LEVEL_DEPTH_BIAS in
 * map/propFaces.ts): as far as a surface falls away across one pixel, so one seen flat goes back further than a face just
 * under it that looks at the viewer. A pixel: 1080 lines over the game's field of view.
 */
export function shines(boxes: readonly WorldBox[], faces: readonly RenderFace[], seed: number, looks: number): number[] {
  const PIXEL = (2 * Math.tan(1.15 / 2)) / 1080;
  const r = dice(seed);
  const slope = (f: RenderFace, dir: V) => Math.sqrt(Math.max(0, 1 / dot(f.normal, dir) ** 2 - 1));
  /** The face in front, and the one that is drawn. */
  const look = (from: V, dir: V) => {
    let [first, drawn] = [{ t: Infinity, f: -1 }, { t: Infinity, f: -1, back: Infinity }];
    faces.forEach((face, f) => {
      const t = meets(face, from, dir);
      if (t === Infinity) return;
      const back = t * (1 + PIXEL * slope(face, dir));
      if (t < first.t) first = { t, f };
      if (back < drawn.back) drawn = { t, f, back };
    });
    return { first, drawn };
  };
  const found: number[] = [];
  for (let n = 0; n < looks; n++) {
    // A point within 3 cm of one of a box's twelve edges, looked at from 6 to 40 m away.
    const b = boxes[n % boxes.length]!;
    const along = Math.floor(r() * 3);
    const q = [0, 1, 2].map((k) => ((b.max[k]! - b.min[k]!) / 2) * (k === along ? r() * 2 - 1 : r() < 0.5 ? -1 : 1) + (r() - 0.5) * 0.06);
    const w = fromBox(b, q);
    const d: V = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
    const l = Math.hypot(...d);
    if (l < 0.1) continue;
    const dir = d.map((v) => v / l) as V;
    const far = 6 + r() * 34;
    const from = middleOf(b).map((c, k) => c + w[k]! - dir[k]! * far) as V;
    const { first, drawn } = look(from, dir);
    const under = first.f < 0 ? 0 : (first.t - drawn.t) * dot(faces[first.f]!.normal, dir);
    // (A cut face goes on half a millimetre under the surface it ends at.)
    if (under <= 6e-4) continue;
    const side = cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    const u = side.map((v) => v / Math.hypot(...side)) as V;
    const v = cross(dir, u);
    const beside = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const [x, y] = [Math.cos((i * Math.PI) / 4) * PIXEL * 1.5, Math.sin((i * Math.PI) / 4) * PIXEL * 1.5];
      return look(from, dir.map((c, k) => c + u[k]! * x + v[k]! * y) as V).first.f;
    });
    const shown = (f: number) => beside.filter((g) => g >= 0 && faces[g]!.box === faces[f]!.box && dot(faces[g]!.normal, faces[f]!.normal) > 0.999999).length;
    // (Nor where what lies in front is itself no wider than a pixel or two.)
    if (!shown(drawn.f) && shown(first.f) >= 3) found.push(under);
  }
  return found;
}

/** Where it first enters one of the boxes as they stand, hairs and all. */
function struck(boxes: readonly WorldBox[], from: V, dir: V): number {
  let best = Infinity;
  for (const b of boxes) {
    const o = inBox(b, sub(from, middleOf(b)));
    const d = inBox(b, dir);
    let [t0, t1] = [-Infinity, Infinity];
    for (let k = 0; k < 3; k++) {
      const h = (b.max[k]! - b.min[k]!) / 2;
      const [a, z] = [(-h - o[k]!) / d[k]!, (h - o[k]!) / d[k]!];
      t0 = Math.max(t0, Math.min(a, z));
      t1 = Math.min(t1, Math.max(a, z));
    }
    if (t0 < t1 && t0 > 0) best = Math.min(best, t0);
  }
  return best;
}

/** How far a point lies outside every box (0: in or on one). */
const outside = (boxes: readonly WorldBox[], p: V): number =>
  Math.min(
    ...boxes.map((b) => {
      const q = inBox(b, sub(p, middleOf(b)));
      return Math.max(...[0, 1, 2].map((k) => Math.abs(q[k]!) - (b.max[k]! - b.min[k]!) / 2));
    }),
  );

/** Numbers that look random and are the same every time. */
export function dice(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/**
 * Rays at the gaps and anywhere: what is drawn is met no later than the boxes themselves, and nothing stands out from them.
 * The first fault in words, or null.
 */
export function rayFault(boxes: readonly WorldBox[], faces: readonly RenderFace[], seed: number, rays: number): string | null {
  const r = dice(seed);
  // Points in the gaps' own planes, a little inside the boxes' outlines, and points anywhere on the boxes.
  const aims: V[] = [];
  for (const b of boxes) {
    const c = middleOf(b);
    const h = [0, 1, 2].map((k) => (b.max[k]! - b.min[k]!) / 2) as V;
    for (let n = 0; n < rays / boxes.length; n++) {
      const q = [0, 1, 2].map((k) => (r() * 2 - 1) * h[k]!) as V;
      const side = Math.floor(r() * 3);
      q[side] = (r() < 0.5 ? -1 : 1) * (h[side]! + (r() - 0.3) * 0.001);
      // Every other one right at an edge of that side, every fourth at a corner.
      const other = (side + 1 + Math.floor(r() * 2)) % 3;
      if (n % 2) q[other] = (r() < 0.5 ? -1 : 1) * (h[other]! + (r() - 0.7) * 0.001);
      if (n % 4 === 3) q[3 - side - other] = (r() < 0.5 ? -1 : 1) * (h[3 - side - other]! + (r() - 0.7) * 0.001);
      const w = fromBox(b, q);
      aims.push([c[0] + w[0], c[1] + w[1], c[2] + w[2]]);
    }
  }
  for (const p of aims) {
    const d: V = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
    const l = Math.hypot(...d);
    if (l < 0.1) continue;
    const dir = d.map((v) => v / l) as V;
    // From outside every box, or beside that by a vector.
    const start = (by: V): V => [0, 1, 2].map((k) => p[k]! - dir[k]! * 40 + by[k]!) as V;
    const on = (from: V, t: number): V => [0, 1, 2].map((k) => from[k]! + dir[k]! * t) as V;
    /** Whether the ray from there gets into a box without meeting a face. */
    const through = (from: V): boolean => {
      const box = struck(boxes, from, dir);
      // (A ray along an edge may miss it by the rounding of a number: 2 mm on, on the way into the corner, is the same place.)
      return box < Infinity && seen(faces, from, dir) > box + 0.004 && outside(boxes, on(from, box + 0.004)) < -0.0012;
    };
    const from = start([0, 0, 0]);
    if (through(from)) {
      // No hole where it is less than 0.1 mm across: blocks as near as that count as touching.
      const side = cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
      const u = side.map((v) => v / Math.hypot(...side)) as V;
      const w = cross(dir, u);
      const beside = (a: number, d: number) => start([0, 1, 2].map((k) => d * (Math.cos(a) * u[k]! + Math.sin(a) * w[k]!)) as V);
      if ([0, 1, 2, 3, 4, 5, 6, 7].every((i) => through(beside((i * Math.PI) / 8, 1e-4)) || through(beside((i * Math.PI) / 8, -1e-4)))) return `sees through at ${say(on(from, struck(boxes, from, dir)), 5)} along ${say(dir, 3)}`;
    }
    const face = seen(faces, from, dir);
    if (face < Infinity) {
      const out = outside(boxes, on(from, face));
      if (out > 0.0021) return `a face stands ${(out * 1000).toFixed(2)} mm out at ${say(on(from, face), 5)} along ${say(dir, 3)}`;
    }
  }
  return null;
}
const say = (p: readonly number[], n: number) => p.map((v) => v.toFixed(n)).join(', ');

/** Walls, floors and posts on a grid of half metres, all of one turn, their middles then put on whole millimetres. */
export function building(seed: number): { boxes: WorldBox[]; r: () => number } {
  const r = dice(seed * 7919);
  const yaw = 0.05 + r() * 1.4;
  const grid = (n: number) => Math.floor(r() * n) / 2;
  const boxes: WorldBox[] = [];
  let x = 0;
  // A run of wall pieces, some lower, some thicker.
  for (let n = 0; n < 5; n++) {
    const w = 1 + grid(5);
    boxes.push(block([x, 0, 0], [x + w, 1 + grid(6), r() < 0.7 ? 0.3 : 0.6], 'wall', true, yaw));
    x += w;
  }
  // Floors before it, side by side and of two depths, and posts and crossing walls on and beside them.
  let z = 0.6;
  for (let n = 0; n < 3; n++) {
    const d = 1 + grid(4);
    boxes.push(block([0, -0.3, z], [3, 0, z + d], 'floor', true, yaw), block([3, -0.3, z], [3 + 1 + grid(4), 0, z + d], 'floor', true, yaw));
    if (r() < 0.6) boxes.push(block([grid(6), 0, z], [grid(2) + 3, 1 + grid(4), z + 0.5], 'wall', true, yaw));
    if (r() < 0.6) boxes.push(block([-0.5, -0.3, z], [0, 2, z + 0.5], 'solid', true, yaw));
    if (r() < 0.5) boxes.push(block([0, 0, z], [0.06, 0.5, z + d], 'trim', true, yaw));
    z += d;
  }
  return { boxes: boxes.filter((b) => b.max.every((v, k) => v - b.min[k]! > 0.01)), r };
}
