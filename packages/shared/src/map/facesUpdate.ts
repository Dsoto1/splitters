import { faceFrames, isDrawnBox, visibleFaces, type RenderFace } from './faces.ts';
import type { WorldBox } from './geometry.ts';

/**
 * The drawn faces of a box list, kept between edits (MapMaker): after an edit, only the boxes near what changed are
 * clipped again; every other box keeps the faces it had.
 *
 * A box's faces depend only on the boxes it touches (visibleFaces cuts a face where another box covers it, backs onto
 * it or shares its plane), so a box that touches nothing that changed, before or after, draws exactly what it drew.
 * The boxes that do (`again`) are clipped among everything that touches them, in the list's own order (ties between
 * coplanar faces go by it).
 */
export interface FaceCache {
  boxes: readonly WorldBox[];
  faces: RenderFace[];
  /** Each box's faces (indices into `faces`), by the box's index: box i's are `at[start[i]]` to `at[start[i + 1] - 1]`. */
  byBox: { start: Int32Array; at: Int32Array };
  /** What the last update did: the boxes clipped again (all of them after a full pass). */
  redone: number;
  full: boolean;
  /** The faces differ from the list before's (false: only what draws nothing changed, or the boxes' order in the list). */
  changed: boolean;
  /**
   * After a partial update: the faces of the list before that are no longer drawn (those of the boxes clipped again
   * and of the boxes gone) and the faces drawn in their place. Every other face is the very object it was (or a copy
   * under a new box index, with the same `corners`). Undefined after a full pass.
   */
  removed?: RenderFace[];
  added?: RenderFace[];
  /** Why the last update was a full pass (tools: mapmaker-times): the first, the boxes' order changed, too much changed, too much to clip again. */
  why?: 'first' | 'order' | 'many' | 'redo';
}

/** Touching, with room for visibleFaces' own tolerances (seams, slivers). */
const REACH = 0.05;
/**
 * Past this share of the drawn boxes to clip again (the changed ones and what they touch), clip them all (as cheap, and
 * simpler). Measured on St. Jasper's (4,563 drawn boxes, Node): the partial pass costs about a third of the full one
 * at a quarter of the boxes (the Save with 10 linked copies, which the buildings' trim, MapMaker 3b, took to 1,144
 * boxes: 65 ms against 200), and about as much at a half (changes scattered over the map: 150-195 ms against 195-275).
 */
const FULL_SHARE = 0.4;
/**
 * Past this share of the drawn boxes new or gone, clip them all without looking further. Higher than FULL_SHARE: what
 * a partial pass costs is what it clips again, and a change spread over a map is mostly far from the rest. A Save of a
 * structure with 10 linked copies on St. Jasper's changes 1,136 of about 4,000 drawn boxes (every copy's floors): the
 * partial pass, 33-90 ms, the full one it fell back to, 200-450 (docs/FLAKES.md, "Save with 10 copies").
 */
const MANY_SHARE = 0.6;
/** How many drawn boxes on a box is looked for as the very object, past the next in the list before. */
const LOOK_AHEAD = 8;

type Aabb = [number, number, number, number, number, number];

/** A box's bounds in the world: its own, or (turned or tilted) a cube round its centre that holds it however it is turned. */
function worldBounds(b: WorldBox): Aabb {
  if (!b.yaw && !b.pitch && !b.roll) return [b.min[0], b.min[1], b.min[2], b.max[0], b.max[1], b.max[2]];
  const cx = (b.min[0] + b.max[0]) / 2;
  const cy = (b.min[1] + b.max[1]) / 2;
  const cz = (b.min[2] + b.max[2]) / 2;
  const r = Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]) / 2;
  return [cx - r, cy - r, cz - r, cx + r, cy + r, cz + r];
}

const touches = (a: Aabb, b: Aabb): boolean => a[0] <= b[3] + REACH && b[0] <= a[3] + REACH && a[1] <= b[4] + REACH && b[1] <= a[4] + REACH && a[2] <= b[5] + REACH && b[2] <= a[5] + REACH;

/** The same box: everything its faces (and how they are painted) come from. */
function sameBox(a: WorldBox, b: WorldBox): boolean {
  return (
    a.min[0] === b.min[0] &&
    a.min[1] === b.min[1] &&
    a.min[2] === b.min[2] &&
    a.max[0] === b.max[0] &&
    a.max[1] === b.max[1] &&
    a.max[2] === b.max[2] &&
    a.kind === b.kind &&
    (a.yaw ?? 0) === (b.yaw ?? 0) &&
    (a.pitch ?? 0) === (b.pitch ?? 0) &&
    (a.roll ?? 0) === (b.roll ?? 0) &&
    (a.surface?.material ?? '') === (b.surface?.material ?? '') &&
    (a.surface?.tint ?? '') === (b.surface?.tint ?? '') &&
    !a.roof === !b.roof
  );
}

function index(faces: readonly RenderFace[], count: number): FaceCache['byBox'] {
  const start = new Int32Array(count + 1);
  for (const f of faces) start[f.box + 1]!++;
  for (let i = 0; i < count; i++) start[i + 1]! += start[i]!;
  const fill = start.slice(0, count);
  const at = new Int32Array(faces.length);
  for (let k = 0; k < faces.length; k++) at[fill[faces[k]!.box]!++] = k;
  return { start, at };
}

function fullPass(boxes: readonly WorldBox[], why: FaceCache['why'] = 'first'): FaceCache {
  const faces = visibleFaces(boxes);
  return { boxes, faces, byBox: index(faces, boxes.length), redone: boxes.length, full: true, changed: true, why };
}

/**
 * The faces to draw for `boxes` (as visibleFaces gives them, in another order), from the faces of the list before
 * (`prev`, or null: a full pass). The same list again returns `prev` itself. `take`: `prev` is not used again (the
 * editor's own cache), so a kept face whose box moved in the list is the same object with its index moved, not a copy
 * (an edit early in St. Jasper's list moved 160,000 faces).
 */
export function updateVisibleFaces(prev: FaceCache | null, boxes: readonly WorldBox[], take = false): FaceCache {
  if (!prev) return fullPass(boxes);
  if (prev.boxes === boxes) return prev;
  // Pair each drawn box with the same box in the list before (props and barriers draw nothing and hide nothing): the
  // very object, next in the list before or a few further on (the geometry keeps the boxes of everything an edit left
  // alone, in order: most of a big map passes here, with no lookups); else by its source (the boxes of one tile or
  // block, in the list's order), the first not yet paired that is the same.
  const old = prev.boxes;
  let before: Map<string, { at: number[]; next: number }> | null = null;
  const bySource = () => {
    if (before) return before;
    before = new Map();
    for (let j = 0; j < old.length; j++) {
      const b = old[j]!;
      if (!isDrawnBox(b)) continue;
      const l = before.get(b.sourceId);
      if (l) l.at.push(j);
      else before.set(b.sourceId, { at: [j], next: 0 });
    }
    return before;
  };
  let drawnBefore = 0;
  for (const b of old) if (isDrawnBox(b)) drawnBefore++;
  const taken = new Uint8Array(old.length);
  const from = new Int32Array(boxes.length).fill(-1);
  const fresh: number[] = [];
  let drawn = 0;
  let last = -1;
  let reordered = false;
  /** Where the next box is looked for by identity in the list before. */
  let p = 0;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]!;
    if (!isDrawnBox(b)) continue;
    drawn++;
    let j: number | undefined;
    while (p < old.length && (taken[p] || !isDrawnBox(old[p]!))) p++;
    for (let q = p, n = 0; q < old.length && n < LOOK_AHEAD; q++) {
      if (old[q] === b) {
        if (!taken[q]) j = q;
        break;
      }
      if (isDrawnBox(old[q]!)) n++;
    }
    if (j === undefined) {
      const l = bySource().get(b.sourceId);
      if (l) {
        // (Mostly the next one in order: an unchanged source's boxes come in the same order.)
        while (l.next < l.at.length && taken[l.at[l.next]!]) l.next++;
        const n = l.at[l.next];
        if (n !== undefined && sameBox(old[n]!, b)) j = n;
        else for (let k = l.next; k < l.at.length && j === undefined; k++) if (!taken[l.at[k]!] && sameBox(old[l.at[k]!]!, b)) j = l.at[k]!;
      }
    }
    if (j === undefined) fresh.push(i);
    else {
      taken[j] = 1;
      from[i] = j;
      if (j >= p) p = j + 1;
      // Ties between coplanar faces go by the order of the list: boxes that changed places are not worth following.
      if (j < last) reordered = true;
      last = j;
    }
  }
  const gone: number[] = [];
  for (let j = 0; j < old.length; j++) if (!taken[j] && isDrawnBox(old[j]!)) gone.push(j);
  if (reordered || fresh.length + gone.length > Math.max(8, MANY_SHARE * Math.max(drawn, drawnBefore))) return fullPass(boxes, reordered ? 'order' : 'many');
  const faces: RenderFace[] = [];
  /** Box i's faces as they were (box from[i] in the list before), under its index now. */
  const keep = (i: number) => {
    const j = from[i]!;
    const { start, at } = prev.byBox;
    for (let n = start[j]!; n < start[j + 1]!; n++) {
      const f = prev.faces[at[n]!]!;
      if (j === i) faces.push(f);
      else if (take) {
        f.box = i;
        faces.push(f);
      } else faces.push({ ...f, box: i });
    }
  };
  if (!fresh.length && !gone.length) {
    // Nothing drawn changed (a prop moved, a spawn was added): the same faces, under the boxes' new indices.
    for (let i = 0; i < boxes.length; i++) if (from[i]! >= 0) keep(i);
    return { boxes, faces, byBox: index(faces, boxes.length), redone: 0, full: false, changed: false, removed: [], added: [] };
  }
  const changed: Aabb[] = [...fresh.map((i) => worldBounds(boxes[i]!)), ...gone.map((j) => worldBounds(prev.boxes[j]!))];
  // (Everything that changed inside one box, to pass over the boxes far from it at once: most of a big map.)
  const hull = changed.reduce<Aabb>((h, c) => [Math.min(h[0], c[0]), Math.min(h[1], c[1]), Math.min(h[2], c[2]), Math.max(h[3], c[3]), Math.max(h[4], c[4]), Math.max(h[5], c[5])], [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  // Clipped again: the new boxes, and every box touching where something appeared, went or moved.
  const bounds: (Aabb | null)[] = new Array(boxes.length).fill(null);
  const again = new Uint8Array(boxes.length);
  for (const i of fresh) again[i] = 1;
  const redo: number[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]!;
    if (!isDrawnBox(b)) continue;
    // (An upright box far from the hull is passed over without its bounds being made.)
    if (!again[i] && !b.yaw && !b.pitch && !b.roll && !(b.min[0] <= hull[3] + REACH && hull[0] <= b.max[0] + REACH && b.min[1] <= hull[4] + REACH && hull[1] <= b.max[1] + REACH && b.min[2] <= hull[5] + REACH && hull[2] <= b.max[2] + REACH)) continue;
    const bb = (bounds[i] = worldBounds(b));
    if (!again[i] && touches(bb, hull) && changed.some((c) => touches(bb, c))) again[i] = 1;
    if (again[i]) redo.push(i);
  }
  if (redo.length > FULL_SHARE * drawn && redo.length > 8) return fullPass(boxes, 'redo');
  // Among them and everything that touches one of them (which hides and outranks, but keeps its own faces).
  let lo: Aabb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const i of redo) {
    const bb = bounds[i]!;
    lo = [Math.min(lo[0], bb[0]), Math.min(lo[1], bb[1]), Math.min(lo[2], bb[2]), Math.max(lo[3], bb[3]), Math.max(lo[4], bb[4]), Math.max(lo[5], bb[5])];
  }
  const redoBounds = redo.map((i) => bounds[i]!);
  const part: number[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]!;
    if (!isDrawnBox(b)) continue;
    if (again[i]) {
      part.push(i);
      continue;
    }
    if (!b.yaw && !b.pitch && !b.roll && !(b.min[0] <= lo[3] + REACH && lo[0] <= b.max[0] + REACH && b.min[1] <= lo[4] + REACH && lo[1] <= b.max[1] + REACH && b.min[2] <= lo[5] + REACH && lo[2] <= b.max[2] + REACH)) continue;
    const bb = (bounds[i] ??= worldBounds(b));
    if (touches(bb, lo) && redoBounds.some((r) => touches(bb, r))) part.push(i);
  }
  const partBoxes = part.map((i) => boxes[i]!);
  // Turned boxes among them: in the whole list's frames and their order (a frame's turn comes from the first box in it,
  // to the last bit), so the cut matches a full pass exactly (3.5 ms over test_coverage's 41,000 boxes).
  const turned = partBoxes.some((b) => isDrawnBox(b) && (b.yaw || b.pitch || b.roll));
  const clipped = visibleFaces(partBoxes, (k) => again[part[k]!] === 1, turned ? faceFrames(boxes) : undefined);
  const removed: RenderFace[] = [];
  const { start, at } = prev.byBox;
  for (const j of gone) for (let n = start[j]!; n < start[j + 1]!; n++) removed.push(prev.faces[at[n]!]!);
  for (let i = 0; i < boxes.length; i++) {
    const j = from[i]!;
    if (j < 0) continue;
    if (again[i]) {
      for (let n = start[j]!; n < start[j + 1]!; n++) removed.push(prev.faces[at[n]!]!);
      continue;
    }
    keep(i);
  }
  const added: RenderFace[] = [];
  for (const f of clipped) {
    const g = { ...f, box: part[f.box]! };
    faces.push(g);
    added.push(g);
  }
  return { boxes, faces, byBox: index(faces, boxes.length), redone: redo.length, full: false, changed: true, removed, added };
}

/**
 * MapMaker's faces, handed to the match it tests (Test: the game view draws the map the editor has just checked). The
 * editor's navigation check works the faces of the map as played out on its own core after an edit (packFaces), and
 * Test leaves them here (handFaces); the game view works its faces out from them (facesFromHanded: only the boxes near
 * what differs, play's breakable walls drawn apart, are clipped again) instead of a whole pass over the map on the
 * page, which on St. Jasper's took over two seconds of the match's start. Without them: the editor's own, after every
 * edit (when it draws every level, the same map).
 */
let handed: FaceCache | null = null;
/** Faces packed elsewhere (the check's worker), with the print of the list they are of (boxesPrint). */
let packed: { print: number; data: Float64Array } | null = null;

/** Leave (or with null, drop) the faces of the map last drawn, for facesFromHanded. */
export function handFaces(cache: FaceCache | null): void {
  handed = cache;
}

/** Leave (or with null, drop) faces packed elsewhere (packFaces) for the list `print` (boxesPrint) names. */
export function handPackedFaces(print: number, data: Float64Array | null): void {
  packed = data ? { print, data } : null;
}

/**
 * The faces to draw for `boxes`, worked out from the faces handed over where there are some: those packed for
 * `whole` (the list `boxes` was taken from: the game view's, before what play draws apart), else the editor's.
 */
export function facesFromHanded(boxes: readonly WorldBox[], whole: readonly WorldBox[] = boxes): RenderFace[] {
  let from = handed;
  if (packed && boxesPrint(whole) === packed.print) {
    from = handed = faceCacheOf(whole, unpackFaces(packed.data));
    packed = null;
  }
  return from ? updateVisibleFaces(from, boxes).faces : visibleFaces(boxes);
}

/** A face cache of `faces`, the faces visibleFaces drew for `boxes` (worked out elsewhere: unpackFaces). */
export function faceCacheOf(boxes: readonly WorldBox[], faces: RenderFace[]): FaceCache {
  return { boxes, faces, byBox: index(faces, boxes.length), redone: boxes.length, full: true, changed: true };
}

/**
 * What a box list is, as a number (its length and every box's place, size and turn): a list worked out elsewhere from
 * the same map gives the same, so faces packed there fit the list here.
 */
export function boxesPrint(boxes: readonly WorldBox[]): number {
  let h = boxes.length;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]!;
    const k = (i % 89) + 1;
    h += k * (b.min[0] + 3 * b.min[1] + 5 * b.min[2] + 7 * b.max[0] + 11 * b.max[1] + 13 * b.max[2] + 17 * (b.yaw ?? 0) + 19 * (b.pitch ?? 0) + 23 * (b.roll ?? 0) + (isDrawnBox(b) ? 29 : 0));
  }
  return h;
}

/** Faces as numbers, to send between threads (a structured copy of 100,000 faces' little arrays is slow to take in). */
export function packFaces(faces: readonly RenderFace[]): Float64Array {
  let n = 0;
  for (const f of faces) n += 8 + 6 * f.corners.length;
  const out = new Float64Array(n);
  let o = 0;
  const put = (v: readonly number[]) => {
    out[o++] = v[0]!;
    out[o++] = v[1]!;
    out[o++] = v[2]!;
  };
  for (const f of faces) {
    out[o++] = f.box;
    out[o++] = f.corners.length;
    for (const c of f.corners) put(c);
    put(f.normal);
    for (const c of f.flat) put(c);
    put(f.flatNormal);
  }
  return out;
}

/** The faces packFaces packed. */
export function unpackFaces(data: Float64Array): RenderFace[] {
  const faces: RenderFace[] = [];
  let o = 0;
  const get = (): [number, number, number] => [data[o++]!, data[o++]!, data[o++]!];
  while (o < data.length) {
    const box = data[o++]!;
    const n = data[o++]!;
    const corners: [number, number, number][] = [];
    for (let k = 0; k < n; k++) corners.push(get());
    const normal = get();
    const flat: [number, number, number][] = [];
    for (let k = 0; k < n; k++) flat.push(get());
    faces.push({ box, corners, normal, flat, flatNormal: get() });
  }
  return faces;
}
