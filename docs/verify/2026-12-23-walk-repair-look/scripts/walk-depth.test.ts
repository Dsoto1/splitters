/**
 * What the graphics card draws where walks, the ground and the level's floors lie close together, worked out from the
 * built meshes and their depth bias, a pixel's centre at a time (the README beside this folder says what came out).
 * Copy it into packages/client/test/ of a checkout and run it there; what it finds goes to the file OUT:
 *
 *   MAP=st_johns WHAT=along OUT=/tmp/along.txt npx vitest run packages/client/test/walk-depth.test.ts
 *
 * WHAT  along    from standing height every EVERY (4) metres along every walk, road and track, both ways
 *       round    from all round each place where a walk runs under a floor, at DISTS ("5 10 20 40") metres
 *       heights  how high the floors lie over the walks, square metres by centimetres
 *       views    the cameras of the file VIEWS: [{ "name", "eye": [x, y, z], "at": [x, y, z] }]
 * W, H  the picture (960 x 540); the camera's angle is the game's. SPOTS: a file for every view of `along` with a fault.
 *
 * Three faults, for each setting of the walks' slope share (`SETTINGS`): a *line*, ground, a soft border of paint or a floor
 * drawn through the walk that lies over it; a *strip*, a walk drawn through the floor that lies over it; and a *gap*, the
 * floor that shows between a walk and a strip of it (a bar on the floor: a strip that joins its walk is seen as its end).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { buildMapGeometry, loadMap, pathDrawLevels, racePath } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';
import { buildPathMeshes } from '../src/pathMeshes.ts';
import { buildRoadMeshes } from '../src/roadMeshes.ts';

type V = [number, number, number];
type Kind = 'ground' | 'border' | 'floor' | 'wall' | 'walk';
type Fault = 'line' | 'strip' | 'gap';
/**
 * A drawn triangle: its plane (`n`, out of the solid, and `d`), the walk's rank, and whether a floor lies less than 20 cm over
 * some part of it (`under`) or over all of it (`whole`).
 */
interface Tri { a: V; b: V; c: V; n: V; d: number; kind: Kind; rank: number; what: string; under: boolean; whole: boolean; u: 0 | 1; v: 1 | 2 }
/** A place where a walk runs less than 20 cm under a floor, whose height is `y`. */
interface Place { x: number; y: number; z: number; tri: Tri }

const E = process.env;
const [W, H, FOV, NEAR, FAR, EYE] = [Number(E.W ?? 960), Number(E.H ?? 540), 0.95, 0.1, 2000, 1.6];
/** Depth is A * (1 - NEAR / distance); a pixel is K wide at a distance of 1; `STEP` is a step of a 24 bit depth buffer. */
const [A, K, STEP] = [FAR / (FAR - NEAR), (2 * Math.tan(FOV / 2)) / H, 2 ** -24];
/** The walks' depth bias, [slope share, steps]; null: the triangle isn't drawn at all. */
const SETTINGS: Record<string, (t: Tri) => [number, number] | null> = {
  'main (-2)': (t) => [-2, -8 * t.rank],
  '+0.5': (t) => [0.5, -2 - 8 * t.rank],
  'share 0': (t) => [0, -2 - 8 * t.rank],
  'share 0, +0.5 under floors': (t) => [t.under ? 0.5 : 0, -2 - 8 * t.rank],
  'share 0, what lies wholly under a floor left out': (t) => (t.whole ? null : [0, -2 - 8 * t.rank]),
};
/** Everything else's: the level's floors and walls and the ground, and the soft borders of paint half of it. */
const OTHERS: Record<Exclude<Kind, 'walk'>, [number, number]> = { ground: [1, 2], floor: [1, 2], wall: [1, 2], border: [0.5, 1] };
const names = Object.keys(SETTINGS);

const dot = (p: V, q: V) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const minus = (p: V, q: V): V => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const cross = (p: V, q: V): V => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];

function triangles(m: AbstractMesh, kind: Kind, rank: number, what: string): Tri[] {
  const [p, normals, i] = [m.getVerticesData('position') ?? [], m.getVerticesData('normal'), m.getIndices() ?? []];
  const at = (k: number): V => [p[k * 3]!, p[k * 3 + 1]!, p[k * 3 + 2]!];
  const out: Tri[] = [];
  for (let k = 0; k + 2 < i.length; k += 3) {
    const [a, b, c] = [at(i[k]!), at(i[k + 1]!), at(i[k + 2]!)];
    let n = cross(minus(b, a), minus(c, a));
    const l = Math.hypot(...n);
    if (l < 1e-12) continue;
    const drawn: V = kind === 'floor' && normals ? [normals[i[k]! * 3]!, normals[i[k]! * 3 + 1]!, normals[i[k]! * 3 + 2]!] : [0, 1, 0];
    const s = dot(n, drawn) < 0 ? -l : l;
    n = [n[0] / s, n[1] / s, n[2] / s];
    const [x, y, z] = n.map(Math.abs) as V;
    // (The two axes to look along when asking whether a point lies inside: not the one the triangle faces.)
    const [u, v] = y >= x && y >= z ? [0, 2] : x >= z ? [1, 2] : [0, 1];
    out.push({ a, b, c, n, d: dot(n, a), kind: kind === 'floor' && n[1] < 0.5 ? 'wall' : kind, rank, what, under: false, whole: false, u: u as 0, v: v as 2 });
  }
  return out;
}
function inside({ a, b, c, u, v }: Tri, q: V): boolean {
  const side = (p: V, r: V) => (r[u] - p[u]) * (q[v] - p[v]) - (r[v] - p[v]) * (q[u] - p[u]);
  const [k1, k2, k3] = [side(a, b), side(b, c), side(c, a)];
  return (k1 >= 0 && k2 >= 0 && k3 >= 0) || (k1 <= 0 && k2 <= 0 && k3 <= 0);
}
/** The triangles by squares of 2 m. */
class Squares {
  readonly cells = new Map<string, Tri[]>();
  constructor(list: readonly Tri[]) {
    for (const t of list) {
      const [xs, zs] = [[t.a[0], t.b[0], t.c[0]], [t.a[2], t.b[2], t.c[2]]];
      for (let x = Math.floor(Math.min(...xs) / 2); x <= Math.floor(Math.max(...xs) / 2); x++) for (let z = Math.floor(Math.min(...zs) / 2); z <= Math.floor(Math.max(...zs) / 2); z++) {
        const l = this.cells.get(`${x},${z}`);
        if (l) l.push(t);
        else this.cells.set(`${x},${z}`, [t]);
      }
    }
  }
  at(x: number, z: number): readonly Tri[] {
    return this.cells.get(`${Math.floor(x / 2)},${Math.floor(z / 2)}`) ?? [];
  }
  /** What faces up at x, z: [height, triangle], from below. */
  tops(x: number, z: number): [number, Tri][] {
    return this.at(x, z).flatMap((t): [number, Tri][] => {
      if (t.n[1] < 0.5) return [];
      const y = (t.d - t.n[0] * x - t.n[2] * z) / t.n[1];
      return inside(t, [x, y, z]) ? [[y, t]] : [];
    }).sort((p, q) => p[0] - q[0]);
  }
}

it('walks, ground and floors as drawn', () => {
  const id = E.MAP ?? 'st_johns';
  const loaded = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.issues.slice(0, 3)));
  const doc = loaded.map;
  const scene = new Scene(new NullEngine());
  const styler = new MapStyler(scene);
  if (doc.terrain) styler.buildTerrain(doc, 't');
  const all: Tri[] = [];
  for (const m of scene.meshes) {
    if (m.name.startsWith('t_terrainblend_')) all.push(...triangles(m, 'border', 0, m.name.slice(15)));
    else if (m.name.startsWith('t_terrain_')) all.push(...triangles(m, 'ground', 0, m.name.slice(10)));
  }
  for (const m of styler.buildBoxes(doc, buildMapGeometry(doc), 'l')) all.push(...triangles(m, 'floor', 0, m.name));
  const [levels, track] = [pathDrawLevels(doc.paths), racePath(doc)];
  for (const m of track ? buildRoadMeshes(scene, doc, styler, 'r') : []) if (m.name === 'r_surface') all.push(...triangles(m, 'walk', levels.get(track!.id)?.rank ?? 0, track!.id));
  const ribbons = buildPathMeshes(scene, doc, doc.terrain, styler, 'p');
  for (const p of doc.paths) for (const m of ribbons) if (m.name === `p_${p.id}`) all.push(...triangles(m, 'walk', levels.get(p.id)?.rank ?? 0, p.id));
  const squares = new Squares(all);

  // Where a walk runs under a floor, every 10 cm.
  const EDGES = [0, 1, 2, 3, 4, 5, 7.5, 10, 15, 20, 30, 50, 100];
  const area = EDGES.map(() => 0);
  const places: Place[] = [];
  for (const [key, list] of squares.cells) {
    if (!list.some((t) => t.kind === 'walk') || !list.some((t) => t.kind === 'floor')) continue;
    const [a, b] = key.split(',').map(Number) as [number, number];
    for (let x = a * 2 + 0.05; x < a * 2 + 2; x += 0.1) for (let z = b * 2 + 0.05; z < b * 2 + 2; z += 0.1) {
      const tops = squares.tops(x, z);
      for (const walk of new Set(tops.flatMap(([, t]) => (t.kind === 'walk' ? [t.what] : [])))) {
        const [y, tri] = tops.findLast(([, t]) => t.what === walk && t.kind === 'walk')!;
        const floor = tops.find(([h, t]) => t.kind === 'floor' && h > y - 1e-6);
        const gap = floor ? (floor[0] - y) * 100 : Infinity;
        if (gap > 100) continue;
        area[Math.max(0, EDGES.findLastIndex((e) => gap >= e))]! += 0.01;
        if (gap > 20) continue;
        places.push({ x, y: floor![0], z, tri });
        tri.under = true;
      }
    }
  }
  // Wholly under one: at points at most 5 cm apart, its edges and corners included.
  for (const tri of new Set(places.map((q) => q.tri))) {
    const { a, b, c } = tri;
    const steps = Math.ceil(Math.max(Math.hypot(...minus(a, b)), Math.hypot(...minus(b, c)), Math.hypot(...minus(c, a))) / 0.05);
    let whole = true;
    for (let i = 0; whole && i <= steps; i++) for (let j = 0; whole && i + j <= steps; j++) {
      const [p, q] = [i / steps, j / steps];
      const [x, y, z] = [0, 1, 2].map((k) => a[k]! + (b[k]! - a[k]!) * p + (c[k]! - a[k]!) * q) as V;
      whole = squares.tops(x, z).some(([h, t]) => t.kind === 'floor' && h > y - 1e-6 && h < y + 0.2);
    }
    tri.whole = whole;
  }

  /** One column of pixels, seen from `eye` along [forward, right, up]: `hit` for each fault, `truly` for each row where a walk is what lies nearest. */
  const column = (eye: V, [F, R, U]: [V, V, V], px: number, far: number, hit: (name: string, fault: Fault, row: number, dist: number, won: Tri, over: Tri) => void, truly?: (row: number) => void) => {
    const cx = (px + 0.5 - W / 2) * K;
    const dir: V = [F[0] + R[0] * cx, F[1] + R[1] * cx, F[2] + R[2] * cx];
    const g = Math.hypot(dir[0], dir[2]);
    const seen = new Set<Tri>();
    for (let s = 0; s < far; s += 0.5) for (const t of squares.at(eye[0] + (dir[0] / g) * s, eye[2] + (dir[2] / g) * s)) seen.add(t);
    const rows = new Map<number, { t: Tri; depth: number; slope: number; dist: number }[]>();
    const nearest = new Float64Array(H).fill(Infinity);
    for (const t of seen) {
      const c = t.d - dot(t.n, eye);
      if (c > -1e-6) continue; // Its back.
      let [lo, hi, behind] = [Infinity, -Infinity, 0];
      for (const q of [t.a, t.b, t.c]) {
        const v = minus(q, eye);
        const dist = dot(v, F);
        if (dist < NEAR) behind++;
        else [lo, hi] = [Math.min(lo, H / 2 - dot(v, U) / dist / K), Math.max(hi, H / 2 - dot(v, U) / dist / K)];
      }
      if (behind === 3) continue;
      if (behind) [lo, hi] = [0, H];
      // How much its depth changes from one pixel to the next: what the slope share multiplies.
      const slope = (A * NEAR * K * Math.max(Math.abs(dot(t.n, R)), Math.abs(dot(t.n, U)))) / -c;
      for (let r = Math.max(0, Math.floor(lo - 0.5)); r <= Math.min(H - 1, Math.ceil(hi - 0.5)); r++) {
        const cy = (H / 2 - r - 0.5) * K;
        const D: V = [dir[0] + U[0] * cy, dir[1] + U[1] * cy, dir[2] + U[2] * cy];
        const nd = dot(t.n, D);
        if (nd >= 0) continue;
        const dist = c / nd;
        if (dist < NEAR || dist > nearest[r]! * 1.5 + 1) continue; // (So far behind the nearest that no bias brings it forward.)
        if (!inside(t, [eye[0] + D[0] * dist, eye[1] + D[1] * dist, eye[2] + D[2] * dist])) continue;
        nearest[r] = Math.min(nearest[r]!, dist);
        const l = rows.get(r);
        const q = { t, depth: A * (1 - NEAR / dist), slope, dist };
        if (l) l.push(q);
        else rows.set(r, [q]);
      }
    }
    const drawn = names.map(() => new Map<number, { won: Tri; strip: boolean; dist: number }>());
    for (const [r, l] of rows) {
      const near = l.reduce((p, q) => (q.dist < p.dist ? q : p));
      if (near.t.kind === 'walk') truly?.(r);
      for (const [i, name] of names.entries()) {
        let [won, best] = [near.t, Infinity];
        for (const q of l) {
          const bias = q.t.kind === 'walk' ? SETTINGS[name]!(q.t) : OTHERS[q.t.kind];
          const depth = bias ? q.depth + bias[0] * q.slope + bias[1] * STEP : Infinity;
          if (depth < best) [won, best] = [q.t, depth];
        }
        // (A wall's foot that takes or gives a pixel at a walk's end is no fault.)
        if (near.t.kind === 'walk' && won.kind !== 'walk' && won.kind !== 'wall') hit(name, 'line', r, near.dist, won, near.t);
        else if (near.t.kind === 'floor' && won.kind === 'walk') hit(name, 'strip', r, near.dist, won, near.t);
        drawn[i]!.set(r, { won, strip: won.kind === 'walk' && near.t.kind !== 'walk', dist: near.dist });
      }
    }
    // A gap: up or down the column, a walk, then floor, then a strip of the same walk not a metre further on.
    for (const [i, name] of names.entries()) for (const way of [1, -1]) {
      let [from, gap]: [{ won: Tri; dist: number } | null, number[]] = [null, []];
      for (let r = way > 0 ? 0 : H - 1; r >= 0 && r < H; r += way) {
        const q = drawn[i]!.get(r);
        if (from && (q?.won.kind === 'floor' || q?.won.kind === 'wall')) gap.push(r); // (The floor's own front edge is part of it.)
        else if (q?.won.kind === 'walk') {
          if (gap.length && from && q.strip && q.won.what === from.won.what && Math.abs(q.dist - from.dist) < 1) for (const g of gap) hit(name, 'gap', g, drawn[i]!.get(g)!.dist, drawn[i]!.get(g)!.won, q.won);
          [from, gap] = [q.strip ? null : q, []];
        } else [from, gap] = [null, []];
      }
    }
  };
  const look = (eye: V, at: V): [V, V, V] => {
    const f = minus(at, eye);
    const l = Math.hypot(...f);
    const F: V = [f[0] / l, f[1] / l, f[2] / l];
    const h = Math.hypot(F[0], F[2]);
    const R: V = [F[2] / h, 0, -F[0] / h];
    return [F, R, cross(F, R)];
  };
  /** The highest thing to stand on at x, z that is at most `under` high. */
  const stand = (x: number, z: number, under: number) => squares.tops(x, z).findLast(([y]) => y <= under)?.[0] ?? null;
  const out: string[] = [];

  const WHAT = E.WHAT ?? 'along';
  if (WHAT === 'heights') {
    out.push(`${id}: walks up to 1 m under a floor, m2`, ...EDGES.slice(0, -1).map((e, i) => `  ${e} to ${EDGES[i + 1]} cm: ${area[i]!.toFixed(1)}`));
    const [walks, m2] = [all.filter((t) => t.kind === 'walk'), (l: Tri[]) => l.reduce((s, t) => s + Math.abs(cross(minus(t.b, t.a), minus(t.c, t.a))[1]) / 2, 0)];
    for (const [k, l] of [['some part', walks.filter((t) => t.under)], ['the whole', walks.filter((t) => t.whole)]] as const)
      out.push(`triangles with a floor less than 20 cm over ${k} of them: ${l.length} of ${walks.length}, ${m2(l).toFixed(1)} of ${m2(walks).toFixed(0)} m2, on ${new Set(l.map((t) => t.what)).size} walks`);
  } else if (WHAT === 'views') {
    for (const v of JSON.parse(readFileSync(E.VIEWS!, 'utf8')) as { name: string; eye: V; at: V }[]) {
      const found = new Map(names.map((n) => [n, new Map<string, number>()]));
      const [every, frame] = [Number(E.PX ?? 4), look(v.eye, v.at)];
      for (let px = 0; px < W; px += every) column(v.eye, frame, px, 150, (name, fault, _row, _dist, won, over) => {
        const k = `${fault}: ${won.kind} ${won.what} through ${over.what}`;
        found.get(name)!.set(k, (found.get(name)!.get(k) ?? 0) + every);
      });
      for (const [n, m] of found) out.push(`${v.name}, ${n}: ${[...m].sort((p, q) => q[1] - p[1]).slice(0, 4).map(([k, c]) => `${c} px ${k}`).join('; ') || 'clean'}`);
    }
  } else if (WHAT === 'along') {
    const sum = names.map(() => Object.fromEntries((['line', 'strip', 'gap'] as const).map((k) => [k, { views: 0, px: 0, far: [] as number[] }])) as Record<Fault, { views: number; px: number; far: number[] }>);
    const [every, spots] = [Number(E.EVERY ?? 4), [] as string[]];
    let views = 0;
    for (const p of doc.paths) {
      const pts = p.points as V[];
      const len = [0];
      for (let i = 1; i < pts.length; i++) len.push(len[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![2] - pts[i - 1]![2]));
      const end = len.at(-1)!;
      const at = (s: number): V => {
        const q = Math.max(0, Math.min(end, s));
        const i = Math.max(1, Math.min(pts.length - 1, len.findIndex((l) => l >= q)));
        const k = (q - len[i - 1]!) / Math.max(1e-9, len[i]! - len[i - 1]!);
        return [0, 1, 2].map((j) => pts[i - 1]![j]! + (pts[i]![j]! - pts[i - 1]![j]!) * k) as V;
      };
      for (let s = 0; s <= end; s += every) for (const way of [1, -1]) {
        if ((way > 0 ? end - s : s) < 8) continue;
        const e = at(s);
        const y = stand(e[0], e[2], e[1] + 1);
        if (y === null) continue;
        views++;
        const eye: V = [e[0], y + EYE, e[2]];
        const to = at(s + way * 15);
        const target: V = [to[0], eye[1] - 0.4, to[2]];
        const frame = look(eye, target);
        const has = new Set<string>();
        for (let c = -6; c <= 6; c++) column(eye, frame, Math.round(W / 2 + (c * 16 * W) / 960), 100, (name, fault, row, dist, won, over) => {
          const q = sum[names.indexOf(name)]![fault];
          q.px++;
          q.far.push(dist);
          if (has.has(name + fault)) return;
          has.add(name + fault);
          q.views++;
          spots.push(`${name} | ${fault} | from ${eye.map((v) => v.toFixed(2)).join(', ')} to ${target.map((v) => v.toFixed(2)).join(', ')} | row ${row}, ${dist.toFixed(1)} m off | ${won.kind} ${won.what} through ${over.what}`);
        });
      }
    }
    out.push(`${id}: ${views} views, 13 columns each, ${W} x ${H}`);
    for (const [i, n] of names.entries()) out.push(`${n}: ${(['line', 'strip', 'gap'] as const).map((k) => {
      const q = sum[i]![k];
      const far = q.far.sort((a, b) => a - b);
      return `${k}s in ${q.views} views (${((100 * q.views) / Math.max(1, views)).toFixed(1)} %), ${q.px} px${far.length ? `, from ${far[0]!.toFixed(1)} m, half beyond ${far[far.length >> 1]!.toFixed(1)}` : ''}`;
    }).join(' | ')}`);
    if (E.SPOTS) writeFileSync(E.SPOTS, spots.join('\n'));
  } else if (WHAT === 'round') {
    // Places less than 3 m apart are one.
    const [cells, groups] = [new Map<string, Place[]>(), [] as { x: number; y: number; z: number; r: number; n: number }[]];
    for (const q of places) {
      const k = `${Math.floor(q.x / 3)},${Math.floor(q.z / 3)}`;
      const l = cells.get(k);
      if (l) l.push(q);
      else cells.set(k, [q]);
    }
    const left = new Set(cells.keys());
    for (const k of cells.keys()) {
      if (!left.delete(k)) continue;
      const [queue, got] = [[k], [] as Place[]];
      while (queue.length) {
        const c = queue.pop()!;
        got.push(...cells.get(c)!);
        const [a, b] = c.split(',').map(Number) as [number, number];
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (left.delete(`${a + i},${b + j}`)) queue.push(`${a + i},${b + j}`);
      }
      const [x, y, z] = (['x', 'y', 'z'] as const).map((k) => got.reduce((s, q) => s + q[k], 0) / got.length) as V;
      groups.push({ x, y, z, r: Math.max(...got.map((q) => Math.hypot(q.x - x, q.z - z))), n: got.length });
    }
    groups.sort((p, q) => q.n - p.n);
    // A walk's own edge, a few pixels further on, is no strip: only what lies more than 4 px (at 540 rows) from the walk's true part counts.
    const [reach, sx, dirs] = [Math.round(H / 135), Math.max(2, Math.round(W / 320)), Number(E.DIRS ?? 12)];
    const total = new Map<string, { views: number; with: number; px: number; most: number; gaps: number; gap: number }>();
    for (const g of groups.slice(0, Number(E.PLACES ?? 12))) {
      const line: string[] = [];
      for (const dist of (E.DISTS ?? '5 10 20 40').split(' ').map(Number)) {
        const most = names.map(() => [0, 0] as [number, number]);
        for (let k = 0; k < dirs; k++) {
          const w = (k / dirs) * 2 * Math.PI;
          const [x, z] = [g.x + Math.sin(w) * dist, g.z + Math.cos(w) * dist];
          const y = stand(x, z, g.y + 1.5);
          if (y === null || g.y - y > 4) continue;
          const eye: V = [x, y + EYE, z];
          const frame = look(eye, [g.x, g.y, g.z]);
          const half = Math.floor(Math.min(W / 2 - 1, (g.r + 0.5) / dist / K) / sx) * sx;
          const near = new Uint8Array(W * H);
          const strips = names.map(() => [] as [number, number][]);
          const gaps = names.map(() => 0);
          for (let c = -half; c <= half; c += sx) {
            const px = Math.round(W / 2 + c);
            column(eye, frame, px, dist + g.r + 3, (name, fault, row, d) => {
              if (fault === 'strip' && Math.abs(d - dist) < g.r + 3) strips[names.indexOf(name)]!.push([px, row]);
              else if (fault === 'gap' && Math.abs(d - dist) < g.r + 3) gaps[names.indexOf(name)]! += sx;
            }, (row) => {
              for (let r = Math.max(0, row - reach); r <= Math.min(H - 1, row + reach); r++) near.fill(1, r * W + Math.max(0, px - reach), r * W + Math.min(W - 1, px + reach) + 1);
            });
          }
          for (const [i, n] of names.entries()) {
            const px = strips[i]!.filter(([q, r]) => !near[r * W + q]).length * sx;
            const t = total.get(`${dist} ${n}`) ?? { views: 0, with: 0, px: 0, most: 0, gaps: 0, gap: 0 };
            total.set(`${dist} ${n}`, { views: t.views + 1, with: t.with + (px ? 1 : 0), px: t.px + px, most: Math.max(t.most, px), gaps: t.gaps + (gaps[i] ? 1 : 0), gap: Math.max(t.gap, gaps[i]!) });
            most[i] = [Math.max(most[i]![0], px), Math.max(most[i]![1], gaps[i]!)];
          }
        }
        line.push(`${dist} m: ${names.map((n, i) => `${n}: ${most[i]![0]}, ${most[i]![1]}`).join(' | ')}`);
      }
      out.push(`${g.x.toFixed(1)}, ${g.z.toFixed(1)} (${(g.n / 100).toFixed(1)} m2), the most in one view, px of strips, px of gaps:`, ...line.map((l) => `    ${l}`));
    }
    for (const [k, t] of total) out.push(`${k.replace(' ', ' m, ')}: strips in ${t.with} of ${t.views} views, ${Math.round(t.px / Math.max(1, t.with))} px on average, ${t.most} at most; gaps in ${t.gaps} views, ${t.gap} px at most`);
  }
  writeFileSync(E.OUT ?? '/dev/stderr', `${out.join('\n')}\n`);
}, 600_000);
