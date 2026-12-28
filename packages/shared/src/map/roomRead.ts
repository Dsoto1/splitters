/**
 * A room read from what is built round it (docs/MAPMAKER_BLOCKS.md section 5, landing 7), for Dress room: a building's room, a kit
 * piece's, or a rectangle drawn on any floor. It gives what `dressSpace` gives for a tile room (map/dressing.ts), so the arrangements
 * are the same ones. `map`: with its set pieces expanded (what is drawn and played), so a turned, mirrored or different copy reads as it
 * stands.
 */
import { onTheFloor, mergeWalls, type DressOpening, type DressRect, type DressSpace, type DressWall } from './dressing.ts';
import { buildMapGeometry, yawXZ, type WorldBox } from './geometry.ts';
import type { MapDocument } from './schema.ts';
import { terrainHeightAt } from './terrain.ts';

/** The Build tool's bay (editor/buildingShapes.ts BAY): the lines rooms are found along. */
const BAY = 4;
/** A side's wall is looked for so far in and out of its line (metres). */
const NEAR = 1;
/** What is solid at eye height is a wall; what is only at knee height, a sill, a rail or a half wall. */
const EYE = 1.4;
const KNEE = 0.5;
const STEP = 0.05;
/** A floor carries on where it is no higher or lower than this. */
const [UP, DOWN] = [0.35, 0.6];
/** Bars and mullions stand this near one another, and a crack in a wall is narrower. */
const BARS = 0.5;
const CRACK = 0.3;
/** Two bays are one room where this much of the line between them is open (a building's corner posts stand on it). */
const OPEN = 0.8;
const MOST_BAYS = 100;

type Of = 'wall' | 'sill' | 'gap';

/** One straight side of a floor: along x (`across` false) or z, at `line`, from `a0` to `a1`; (nx, nz) into the room. */
interface Side {
  alongX: boolean;
  line: number;
  a0: number;
  a1: number;
  nx: number;
  nz: number;
}

const solid = (b: WorldBox) => b.kind !== 'trim' && b.kind !== 'barrier' && b.kind !== 'prop';
const standsAt = (b: WorldBox, h: number) => b.min[1] < h && b.max[1] > h;

/** How far along (dx, dz) from (x, z) a box begins, up to `far`; null: it is missed (0: it begins behind). */
function meets(b: WorldBox, x: number, z: number, dx: number, dz: number, far: number): number | null {
  const [cx, cz] = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2];
  const [hw, hd] = [(b.max[0] - b.min[0]) / 2, (b.max[2] - b.min[2]) / 2];
  const [px, pz] = b.yaw ? yawXZ(x - cx, z - cz, -b.yaw) : [x - cx, z - cz];
  const [vx, vz] = b.yaw ? yawXZ(dx, dz, -b.yaw) : [dx, dz];
  let [t0, t1] = [0, far];
  for (const [p, v, h] of [[px, vx, hw], [pz, vz, hd]] as const) {
    if (Math.abs(v) < 1e-9) {
      if (Math.abs(p) > h) return null;
      continue;
    }
    const [a, c] = [(-h - p) / v, (h - p) / v];
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
  }
  return t0 <= t1 ? t0 : null;
}

const covers = (b: WorldBox, x: number, z: number) => meets(b, x, z, 1, 0, 0) !== null;

/** What is near some floor, up to a wall's reach round it. */
function near(boxes: readonly WorldBox[], rects: readonly DressRect[], y: number, reach = 2 * NEAR): WorldBox[] {
  const [x0, x1] = [Math.min(...rects.map((r) => r.x0)) - reach, Math.max(...rects.map((r) => r.x1)) + reach];
  const [z0, z1] = [Math.min(...rects.map((r) => r.z0)) - reach, Math.max(...rects.map((r) => r.z1)) + reach];
  return boxes.filter((b) => {
    if (b.kind === 'trim' || b.kind === 'prop' || b.min[1] > y + 3 || b.max[1] < y - DOWN) return false;
    const r = b.yaw ? Math.hypot(b.max[0] - b.min[0], b.max[2] - b.min[2]) / 2 : 0;
    const [cx, cz] = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2];
    return (r ? cx - r : b.min[0]) < x1 && (r ? cx + r : b.max[0]) > x0 && (r ? cz - r : b.min[2]) < z1 && (r ? cz + r : b.max[2]) > z0;
  });
}

/** The floor at a place, near height `y`: the top of what is built there, or with `ground` the ground outside as well; null: none. */
function floorAt(map: MapDocument, boxes: readonly WorldBox[], x: number, z: number, y: number, ground = false): number | null {
  let top = -Infinity;
  for (const b of boxes) if ((ground || solid(b)) && b.max[1] > top && b.max[1] <= y + UP && b.max[1] >= y - DOWN && covers(b, x, z)) top = b.max[1];
  if (ground && map.terrain) {
    const h = terrainHeightAt(map.terrain, x, z);
    if (h !== null && h <= y + UP && h >= y - DOWN) top = Math.max(top, h);
  }
  return top === -Infinity ? null : top;
}

/** The height of the floor built at a place, near height `y`; null: none there. */
export const builtFloorAt = (map: MapDocument, at: { x: number; y: number; z: number }, geometry: readonly WorldBox[]): number | null => floorAt(map, near(geometry, [{ x0: at.x, z0: at.z, x1: at.x, z1: at.z }], at.y, 0.1), at.x, at.z, at.y);

/** The outline of a floor made of rectangles, side by side: x0, z0, x1, z1 each. */
export const floorOutline = (rects: readonly DressRect[]): [number, number, number, number][] => sidesOf(rects).map((s) => (s.alongX ? [s.a0, s.line, s.a1, s.line] : [s.line, s.a0, s.line, s.a1]));

/** The straight sides of a floor made of rectangles (they touch, or overlap). */
function sidesOf(rects: readonly DressRect[]): Side[] {
  const cuts = (vs: number[]) => [...new Set(vs.map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);
  const xs = cuts(rects.flatMap((r) => [r.x0, r.x1]));
  const zs = cuts(rects.flatMap((r) => [r.z0, r.z1]));
  const within = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false;
    const [x, z] = [(xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2];
    return rects.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  };
  const out: Side[] = [];
  const add = (s: Side) => {
    const last = out[out.length - 1];
    if (last && last.alongX === s.alongX && last.line === s.line && last.nx === s.nx && last.nz === s.nz && last.a1 === s.a0) last.a1 = s.a1;
    else out.push(s);
  };
  for (let j = 0; j < zs.length; j++) for (const up of [1, -1]) for (let i = 0; i < xs.length - 1; i++) if (within(i, up > 0 ? j : j - 1) && !within(i, up > 0 ? j - 1 : j)) add({ alongX: true, line: zs[j]!, a0: xs[i]!, a1: xs[i + 1]!, nx: 0, nz: up });
  for (let i = 0; i < xs.length; i++) for (const up of [1, -1]) for (let j = 0; j < zs.length - 1; j++) if (within(up > 0 ? i : i - 1, j) && !within(up > 0 ? i - 1 : i, j)) add({ alongX: false, line: xs[i]!, a0: zs[j]!, a1: zs[j + 1]!, nx: up, nz: 0 });
  return out;
}

const placeOn = (s: Side, u: number, out: number): [number, number] => (s.alongX ? [u, s.line - s.nz * out] : [s.line - s.nx * out, u]);

/** What stands along a side, every few centimetres: a wall, a sill or nothing, and how far into the room from the line its face is. */
function along(s: Side, boxes: readonly WorldBox[], y: number): { of: Of; face: number }[] {
  const [u, v] = s.alongX ? [0, 2] : [2, 0];
  // (What is by this side at all: a big room has hundreds of boxes round it. A turned one's reach is its half diagonal, at most.)
  const by = (b: WorldBox) => {
    const [cu, cv, hu, hv] = [(b.min[u]! + b.max[u]!) / 2, (b.min[v]! + b.max[v]!) / 2, (b.max[u]! - b.min[u]!) / 2, (b.max[v]! - b.min[v]!) / 2];
    const r = b.yaw ? Math.hypot(hu, hv) : 0;
    return Math.abs(cv - s.line) <= NEAR + (r || hv) && cu + (r || hu) >= s.a0 && cu - (r || hu) <= s.a1;
  };
  const [eye, knee] = [EYE, KNEE].map((h) => boxes.filter((b) => solid(b) && standsAt(b, y + h) && by(b))) as [WorldBox[], WorldBox[]];
  const out: { of: Of; face: number }[] = [];
  const n = Math.max(1, Math.round((s.a1 - s.a0) / STEP));
  for (let i = 0; i < n; i++) {
    const [x, z] = placeOn(s, s.a0 + ((i + 0.5) * (s.a1 - s.a0)) / n, -NEAR);
    const first = (of: readonly WorldBox[]) => {
      let d = Infinity;
      for (const b of of) d = Math.min(d, meets(b, x, z, -s.nx, -s.nz, 2 * NEAR) ?? Infinity);
      return d === Infinity ? null : NEAR - d;
    };
    const wall = first(eye);
    const sill = wall === null ? first(knee) : null;
    out.push(wall !== null ? { of: 'wall', face: wall } : sill !== null ? { of: 'sill', face: sill } : { of: 'gap', face: 0 });
  }
  return out;
}

/**
 * Where a side's wall has its face: where most of it has (a post before it, a pilaster, stands in the room). What the look began in
 * (the wall round the corner) has no say.
 */
function faceOf(at: readonly { of: Of; face: number }[]): number {
  for (const kind of ['wall', 'sill'] as const) {
    const votes = new Map<number, number>();
    for (const p of at) if (p.of === kind && p.face < NEAR - 1e-6) votes.set(Math.round(p.face * 100), (votes.get(Math.round(p.face * 100)) ?? 0) + 1);
    const best = [...votes].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    if (best) return best[0] / 100;
  }
  return 0;
}

/** A side cut into stretches of one sort: bars and mullions read as what is between them, cracks as the wall round them. */
function stretches(at: readonly { of: Of }[], step: number): { of: Of; from: number; to: number }[] {
  const of = at.map((p) => p.of);
  const runs = () => {
    const out: { of: Of; from: number; to: number }[] = [];
    of.forEach((o, i) => (out[out.length - 1]?.of === o ? (out[out.length - 1]!.to = i + 1) : out.push({ of: o, from: i, to: i + 1 })));
    return out;
  };
  const paint = (r: { from: number; to: number }, o: Of) => of.fill(o, r.from, r.to);
  const long = (r: { from: number; to: number }) => (r.to - r.from) * step;
  // Bars: gaps between sills, thin uprights between two stretches of window or doorway.
  for (const [i, r] of runs().entries()) {
    const all = runs();
    if (r.of === 'gap' && long(r) < BARS && all.some((q) => q.of === 'sill' && q.to === r.from) && all.some((q) => q.of === 'sill' && q.from === r.to)) paint(r, 'sill');
    void i;
  }
  for (const r of runs()) {
    if (r.of !== 'wall' || long(r) >= CRACK || r.from === 0 || r.to === of.length) continue;
    const [a, b] = [of[r.from - 1]!, of[r.to]!];
    if (a === b) paint(r, a);
  }
  for (const r of runs()) if (r.of !== 'wall' && long(r) < CRACK) paint(r, 'wall');
  return runs();
}

/** The same floor, its rectangles cut where a side of the next one ends on theirs: each side is then all inside the floor, or all its edge. */
function cut(rects: readonly DressRect[]): DressRect[] {
  let out = [...rects];
  for (const r of rects)
    for (const [k0, k1, m0, m1] of [['x0', 'x1', 'z0', 'z1'], ['z0', 'z1', 'x0', 'x1']] as const)
      for (const at of [r[k0], r[k1]])
        out = out.flatMap((q) => (at > q[k0] + 0.01 && at < q[k1] - 0.01 && r[m0] < q[m1] + 0.01 && r[m1] > q[m0] - 0.01 ? [{ ...q, [k1]: at }, { ...q, [k0]: at }] : [q]));
  return out;
}

/**
 * The same rectangles with every side of the floor drawn out, or in, to the face of the wall there. A side is judged between
 * the sides next to it: the end of a wall round the corner is not its own. So they are judged again with those in place, until none moves.
 */
function fitted(whole: readonly DressRect[], boxes: readonly WorldBox[], y: number): DressRect[] {
  const rects = cut(whole);
  let out = fittedOnce(rects, boxes, y);
  for (let i = 0; i < 4; i++) {
    const next = fittedOnce(rects, boxes, y, out);
    if (JSON.stringify(next) === JSON.stringify(out)) break;
    out = next;
  }
  return out;
}

/** `within`: the floor as it was last judged. */
function fittedOnce(rects: readonly DressRect[], boxes: readonly WorldBox[], y: number, within?: readonly DressRect[]): DressRect[] {
  const span = (alongX: boolean): [number, number] => {
    const r = within?.length ? within : rects;
    return alongX ? [Math.min(...r.map((q) => q.x0)), Math.max(...r.map((q) => q.x1))] : [Math.min(...r.map((q) => q.z0)), Math.max(...r.map((q) => q.z1))];
  };
  const sides = sidesOf(rects).map((s) => {
    const [lo, hi] = span(s.alongX);
    const [a0, a1] = [Math.max(s.a0, lo), Math.min(s.a1, hi)];
    return { s, face: a1 - a0 > STEP ? faceOf(along({ ...s, a0, a1 }, boxes, y)) : 0 };
  });
  const move = (r: DressRect, alongX: boolean, at: number, up: number) => {
    const [a0, a1] = alongX ? [r.x0, r.x1] : [r.z0, r.z1];
    const mine = sides.filter(({ s }) => s.alongX === alongX && Math.abs(s.line - at) < 1e-3 && (alongX ? s.nz : s.nx) === up && s.a0 < a1 - 1e-3 && s.a1 > a0 + 1e-3);
    return mine.length ? at + up * Math.max(...mine.map((m) => m.face)) : at;
  };
  return rects.map((r) => ({ x0: move(r, false, r.x0, 1), z0: move(r, true, r.z0, 1), x1: move(r, false, r.x1, -1), z1: move(r, true, r.z1, -1) })).filter((r) => r.x1 - r.x0 > 0.5 && r.z1 - r.z0 > 0.5);
}

/**
 * What a room offers Dress room: its floor (`rects`, on its walls' lines or near them, standing at `y`), read from what is built
 * round it. `drawn`: a rectangle someone drew: a side where the floor just carries on is no way in to keep clear.
 */
export function readRoom(map: MapDocument, rects: readonly DressRect[], y: number, geometry: readonly WorldBox[] = buildMapGeometry(map), drawn = false): DressSpace {
  const boxes = near(geometry, rects, y);
  const floor = fitted(rects, boxes, y);
  const walls: DressWall[] = [];
  const openings: DressOpening[] = [];
  for (const s of sidesOf(floor)) {
    const at = along(s, boxes, y);
    const step = (s.a1 - s.a0) / at.length;
    const parts = stretches(at, step).map((r) => ({ of: r.of, a0: s.a0 + r.from * step, a1: s.a0 + r.to * step }));
    parts.forEach((r, i) => {
      const [nx, nz] = [s.nx, s.nz];
      if (r.of === 'wall') {
        // (A hand's breadth beside an opening is its frame's.)
        const [a0, a1] = [r.a0 + (i > 0 ? 0.15 : 0), r.a1 - (i < parts.length - 1 ? 0.15 : 0)];
        if (a1 - a0 >= 0.3) walls.push(s.alongX ? { x0: a0, z0: s.line, x1: a1, z1: s.line, nx, nz } : { x0: s.line, z0: a0, x1: s.line, z1: a1, nx, nz });
        return;
      }
      const mid = (r.a0 + r.a1) / 2;
      // A way in where one can walk on beyond it, past the wall's thickness; else the edge of a drop, or a window.
      const beyond = r.of === 'gap' && [0.3, 0.5, 0.7].some((k) => [0.9, 1.3].some((far) => floorAt(map, boxes, ...placeOn(s, r.a0 + (r.a1 - r.a0) * k, far), y, true) !== null));
      const [x, z] = placeOn(s, mid, 0);
      if (drawn && beyond && parts.length === 1) return;
      openings.push({ x, z, nx, nz, width: r.a1 - r.a0, kind: beyond ? 'door' : 'window' });
    });
  }
  return { y, rects: floor, walls: mergeWalls(walls), openings, ...onTheFloor(map, y, floor, geometry, true) };
}

/**
 * The room round a point on a built floor, by the 4 m lines buildings stand on: its bay and every bay with no wall between.
 * Null where nothing is built to stand on.
 */
export function builtRoomAt(map: MapDocument, at: { x: number; y: number; z: number }, geometry: readonly WorldBox[] = buildMapGeometry(map)): { rects: DressRect[]; y: number } | null {
  const start: [number, number] = [Math.floor(at.x / BAY), Math.floor(at.z / BAY)];
  const bayAt = (i: number, j: number): DressRect => ({ x0: i * BAY, z0: j * BAY, x1: (i + 1) * BAY, z1: (j + 1) * BAY });
  const y = floorAt(map, near(geometry, [bayAt(...start)], at.y), at.x, at.z, at.y);
  if (y === null) return null;
  const key = (i: number, j: number) => `${i},${j}`;
  const bays = new Map([[key(...start), start]]);
  for (const [i, j] of bays.values()) {
    if (bays.size >= MOST_BAYS) break;
    const boxes = near(geometry, [bayAt(i, j)], y);
    for (const s of sidesOf([bayAt(i, j)])) {
      const next: [number, number] = [i - s.nx, j - s.nz];
      if (bays.has(key(...next))) continue;
      const line = along(s, boxes, y);
      const there = floorAt(map, boxes, ...placeOn(s, (s.a0 + s.a1) / 2, 1), y);
      if (there !== null && Math.abs(there - y) < 0.1 && line.filter((p) => p.of === 'gap').length >= OPEN * line.length) bays.set(key(...next), next);
    }
  }
  // Rows of bays as one rectangle each.
  const rects: DressRect[] = [];
  for (const [i, j] of [...bays.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    const last = rects[rects.length - 1];
    const bay = bayAt(i, j);
    if (last && last.z0 === bay.z0 && last.x1 === bay.x0) last.x1 = bay.x1;
    else rects.push(bay);
  }
  return { rects, y };
}

/** A floor drawn, or told by the 4 m lines, out or in to the faces of the walls it stands at. */
export const floorBetweenWalls = (rects: readonly DressRect[], y: number, geometry: readonly WorldBox[]): DressRect[] => fitted(rects, near(geometry, rects, y), y);

/** A room is at least so wide, and at most (metres). */
const [LEAST, MOST] = [2, 32];
/** Something upright so long and so high, and no thicker, is a wall; else a pillar, a cupboard, a counter: things to furnish round. */
const [LONG, HIGH, THICK] = [1.5, 2.5, 1];

/** What stands across a floor, away from its edges: its walls (one of windows too), and whether a stair does. */
function across(floor: readonly DressRect[], y: number, boxes: readonly WorldBox[]): { walls: WorldBox[]; stair: boolean } {
  const inside = (x: number, z: number) => floor.some((r) => x > r.x0 + 0.2 && x < r.x1 - 0.2 && z > r.z0 + 0.2 && z < r.z1 - 0.2);
  /** Along its longer middle line, does it come into the room? */
  const comesIn = (b: WorldBox) => {
    const [cx, cz, w, d] = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2, b.max[0] - b.min[0], b.max[2] - b.min[2]];
    const n = Math.ceil(Math.max(w, d) / 0.2);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      const [dx, dz] = yawXZ(w >= d ? t * w : 0, w >= d ? 0 : t * d, b.yaw ?? 0);
      if (inside(cx + dx, cz + dz)) return true;
    }
    return false;
  };
  const long = (b: WorldBox) => Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]) >= LONG;
  const upright = boxes.filter((b) => solid(b) && standsAt(b, y + KNEE) && b.max[1] - y < 6 && long(b) && comesIn(b));
  // (A step has one a little lower beside it.)
  const isStep = (b: WorldBox) => upright.some((c) => c.max[1] < b.max[1] - 0.05 && c.max[1] > b.max[1] - 0.45 && c.min[0] < b.max[0] + 0.1 && c.max[0] > b.min[0] - 0.1 && c.min[2] < b.max[2] + 0.1 && c.max[2] > b.min[2] - 0.1);
  const over = (b: WorldBox) => boxes.some((c) => solid(c) && c.min[1] > y + EYE && c.max[1] >= y + HIGH && c.min[1] < y + 3.5 && Math.min(c.max[0] - c.min[0], c.max[2] - c.min[2]) <= THICK && covers(c, (b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2));
  const [walls, steps] = [[] as WorldBox[], [] as WorldBox[]];
  for (const b of upright) {
    if (isStep(b)) steps.push(b);
    else if (Math.min(b.max[0] - b.min[0], b.max[2] - b.min[2]) <= THICK && (b.max[1] >= y + HIGH || (!standsAt(b, y + EYE) && over(b)))) walls.push(b);
  }
  return { walls, stair: steps.length > 2 };
}

/** Whether a room found by the 4 m lines (builtRoomAt) has walls of its own off them, as a kit piece's rooms do: its true shape is another. */
export function wallsOffTheLines(rects: readonly DressRect[], y: number, geometry: readonly WorldBox[]): boolean {
  const boxes = near(geometry, rects, y);
  const off = (v: number) => Math.abs(v - Math.round(v / BAY) * BAY) > 0.6;
  return across(fitted(rects, boxes, y), y, boxes).walls.some((b) => b.yaw || (b.max[0] - b.min[0] < b.max[2] - b.min[2] ? off((b.min[0] + b.max[0]) / 2) : off((b.min[2] + b.max[2]) / 2)));
}

/** Why a rectangle drawn at height `y` is no room to dress, in words (null: it is one). It may stop short of the walls or lie over them. */
export function whyNoRoom(map: MapDocument, rect: DressRect, y: number, geometry: readonly WorldBox[] = buildMapGeometry(map)): string | null {
  const [w, d] = [rect.x1 - rect.x0, rect.z1 - rect.z0];
  if (Math.min(w, d) < LEAST) return `it is too small: a room is at least ${LEAST} m each way`;
  if (Math.max(w, d) > MOST) return `it is too large: a room is at most ${MOST} m each way`;
  const boxes = near(geometry, [rect], y);
  const floors = boxes.filter((b) => solid(b) && b.max[1] <= y + UP && b.max[1] >= y - DOWN);
  /** How many squares of a quarter metre of it have no floor. */
  const bare = (r: DressRect) => {
    const [nx, nz] = [r.x1 - r.x0, r.z1 - r.z0].map((v) => Math.max(2, Math.round(v / 0.25))) as [number, number];
    const [sx, sz] = [(r.x1 - r.x0) / nx, (r.z1 - r.z0) / nz];
    const has = new Uint8Array(nx * nz);
    const from = (v: number, o: number, step: number) => Math.max(0, Math.ceil((v - o) / step - 0.5));
    for (const b of floors) {
      const out = b.yaw ? Math.hypot(b.max[0] - b.min[0], b.max[2] - b.min[2]) / 2 : 0;
      const [cx, cz] = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2];
      const [i1, j1] = [Math.min(nx - 1, Math.floor(((out ? cx + out : b.max[0]) - r.x0) / sx - 0.5)), Math.min(nz - 1, Math.floor(((out ? cz + out : b.max[2]) - r.z0) / sz - 0.5))];
      for (let i = from(out ? cx - out : b.min[0], r.x0, sx); i <= i1; i++) for (let j = from(out ? cz - out : b.min[2], r.z0, sz); j <= j1; j++) if (!out || covers(b, r.x0 + (i + 0.5) * sx, r.z0 + (j + 0.5) * sz)) has[i * nz + j] = 1;
    }
    return { none: has.filter((v) => !v).length, all: has.length };
  };
  const whole = bare(rect);
  if (whole.none > whole.all * 0.9) return 'there is no floor there';
  // (Judged inside the walls it stands at: a rectangle may lie over them.)
  const room = fitted([rect], boxes, y)[0] ?? rect;
  const { walls, stair } = across([room], y, boxes);
  if (walls.length) return 'a wall runs through it: draw it inside one room';
  if (stair) return 'a stair stands in it: draw it beside the stair';
  if (bare(room).none > 3) return 'there is no floor in part of it: a stairwell, or the edge of the storey';
  return null;
}
