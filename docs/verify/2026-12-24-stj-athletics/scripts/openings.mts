// openings.mts <tree> <map.json> <folder of buildings.mts> <out.json> [building …]: which places indoors look open and can't be entered by a body of one of the three sizes?
// Every floor of every building on a grid of 2.5 cm, the solids' distance to each point exact. A thin body (50 cm across, 1.4 m tall) stands for the eye: where it gets
// from the bots' floor and a real one doesn't, a place looks open and isn't. For each: the widest way in, its width between the two solids, and which parts they are.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const [tree, file, dir, out, ...only] = process.argv.slice(2) as string[];
const s: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`);
await s.initPhysics(); await M.initNavigation();
const text = readFileSync(file!, 'utf8'), map = s.loadMap(text).map, pieces = new Map(JSON.parse(text).setPieces.map((p: any) => [p.id, p])), ents = new Map(map.entities.map((e: any) => [e.id, e]));
const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1), ph = match.physics, nav = match.nav;
const G = 0.025, KEEP = 0.02, STEP = 0.31, CAP = 0.55, LONG = Number(process.env.LONG ?? 5), down = { x: 0, y: -1, z: 0 }, up = { x: 0, y: 1, z: 0 };
type Body = { name: string; r: number; h: number };
const real: Body[] = Object.entries<any>(s.BODY_SIZES).map(([name, b]) => ({ name, r: s.PLAYER.radius * b.scale, h: s.PLAYER.height * b.scale }));
const low: Body[] = Object.entries<any>(s.BODY_SIZES).map(([name, b]) => ({ name: `${name} crouched`, r: s.PLAYER.radius * b.scale, h: s.STANCES[1].height * b.scale }));
const thin: Body = { name: 'thin', r: 0.25 - KEEP, h: 1.4 }, bodies = [thin, ...real, ...low];

// The solids, each with its corners; a turned or tilted one as the outline of the part that stands between two heights.
const boxes = [...s.buildMapGeometry(map), ...s.propBoxes(map, true)].filter((b: any) => b.kind !== 'barrier');
const turn = (b: any, p: number[]) => { // the game's own order: roll and pitch first, then yaw (geometry.ts boxQuat)
  let [x, y, z] = p as [number, number, number]; const c = Math.cos, n = Math.sin;
  if (b.roll) [x, y] = [x * c(b.roll) - y * n(b.roll), x * n(b.roll) + y * c(b.roll)];
  if (b.pitch) [y, z] = [y * c(b.pitch) + z * n(b.pitch), -y * n(b.pitch) + z * c(b.pitch)];
  if (b.yaw) [x, z] = [x * c(b.yaw) + z * n(b.yaw), -x * n(b.yaw) + z * c(b.yaw)];
  return [x, y, z];
};
type Solid = { b: any; v: number[][]; y0: number; y1: number; x0: number; x1: number; z0: number; z1: number; flat: boolean };
const solids: Solid[] = boxes.map((b: any) => {
  const m = [0, 1, 2].map((i) => (b.min[i] + b.max[i]) / 2), h = [0, 1, 2].map((i) => (b.max[i] - b.min[i]) / 2);
  const v = Array.from({ length: 8 }, (_, i) => turn(b, [i & 1 ? h[0]! : -h[0]!, i & 2 ? h[1]! : -h[1]!, i & 4 ? h[2]! : -h[2]!]).map((q, k) => q + m[k]!));
  const of = (k: number) => v.map((p) => p[k]!);
  return { b, v, y0: Math.min(...of(1)), y1: Math.max(...of(1)), x0: Math.min(...of(0)), x1: Math.max(...of(0)), z0: Math.min(...of(2)), z1: Math.max(...of(2)), flat: !b.pitch && !b.roll };
});
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
const hull = (p: number[][]) => {
  const q = [...p].sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!), cross = (o: number[], a: number[], b: number[]) => (a[0]! - o[0]!) * (b[1]! - o[1]!) - (a[1]! - o[1]!) * (b[0]! - o[0]!);
  const half = (l: number[][]) => { const o: number[][] = []; for (const c of l) { while (o.length > 1 && cross(o.at(-2)!, o.at(-1)!, c) <= 1e-9) o.pop(); o.push(c); } o.pop(); return o; };
  return [...half(q), ...half(q.reverse())];
};
const outline = (o: Solid, lo: number, hi: number): number[][] | null => {
  if (o.y1 <= lo || o.y0 >= hi) return null;
  if (o.flat) return hull([0, 1, 4, 5].map((i) => [o.v[i]![0]!, o.v[i]![2]!]));
  const p = o.v.filter((c) => c[1]! >= lo && c[1]! <= hi).map((c) => [c[0]!, c[2]!]);
  for (const [i, j] of EDGES) for (const y of [lo, hi]) { const a = o.v[i]!, b = o.v[j]!; if ((a[1]! - y) * (b[1]! - y) < 0) { const t = (y - a[1]!) / (b[1]! - a[1]!); p.push([a[0]! + (b[0]! - a[0]!) * t, a[2]! + (b[2]! - a[2]!) * t]); } }
  return p.length > 2 ? hull(p) : null;
};
/** How far a point lies outside an outline (0 inside it). */
const away = (p: number[][], x: number, z: number) => {
  let best = Infinity, inside = true;
  for (let i = 0; i < p.length; i++) {
    const [ax, az] = p[i] as [number, number], [bx, bz] = p[(i + 1) % p.length] as [number, number], ex = bx - ax, ez = bz - az, l = ex * ex + ez * ez;
    if (ex * (z - az) - ez * (x - ax) < 0) inside = false;
    const t = l ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l)) : 0, dx = x - ax - ex * t, dz = z - az - ez * t;
    best = Math.min(best, dx * dx + dz * dz);
  }
  return inside ? 0 : Math.sqrt(best);
};
const between = (a: number[][], b: number[][]) => Math.min(...a.map((p) => away(b, p[0]!, p[1]!)), ...b.map((p) => away(a, p[0]!, p[1]!)));
const nameOf = (b: any) => {
  const id = b.sourceId as string, at = s.setPiecePartOf?.(id), e: any = ents.get(id);
  if (at && pieces.has(at.placement)) { const p: any = pieces.get(at.placement); return { piece: p.piece, copy: p.id, part: at.index, kind: e?.kind ?? b.kind, model: e?.model ?? e?.material ?? null, id }; }
  return { piece: null, copy: null, part: null, kind: e?.kind ?? b.kind, model: e?.model ?? e?.material ?? null, id };
};

const report: any[] = [];
for (const f of readdirSync(dir!).filter((f) => f.endsWith('.json')).sort()) {
  const name = f.slice(0, -5); if (only.length && !only.includes(name)) continue;
  const b = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).box, x0 = b.x0 - 1.5, z0 = b.z0 - 1.5, W = Math.ceil((b.x1 + 1.5 - x0) / G), H = Math.ceil((b.z1 + 1.5 - z0) / G), N = W * H;
  // The floors: heights with 2 m² or more of floor under a roof.
  const heights: number[] = [];
  for (let x = b.x0 + 0.25; x < b.x1; x += 0.5) for (let z = b.z0 + 0.25; z < b.z1; z += 0.5) for (let y = b.y1 + 1.5; y > b.y0; ) {
    const d = ph.raycastWorld({ x, y, z }, down, y - b.y0 + 0.5); if (d === null) break;
    const at = y - d; y = at - 0.3; if (d < 0.05 || ph.raycastWorld({ x, y: at + 0.1, z }, up, 9) === null || !ph.headroom({ x, y: at + 0.03, z }, 1.4, 0.3)) continue;
    heights.push(at);
  }
  heights.sort((a, c) => a - c);
  const levels: { y: number; n: number }[] = [];
  for (let i = 0; i < heights.length; ) { let j = i; while (j < heights.length && heights[j]! - heights[i]! < 0.16) j++; const g = heights.slice(i, j); if (g.length >= 8) levels.push({ y: g[g.length >> 1]!, n: g.length }); i = j; }
  // (A stair's steps are no floor of their own: what lies within 60 cm of a floor three times as large goes with that.)
  for (const L of levels.filter((l) => !levels.some((m) => m !== l && Math.abs(m.y - l.y) < 0.6 && m.n > 3 * l.n))) {
    const F = L.y, near = solids.filter((o) => o.x1 > x0 && o.x0 < x0 + W * G && o.z1 > z0 && o.z0 < z0 + H * G && o.y1 > F + STEP && o.y0 < F + 2.2);
    const clear = bodies.map(() => new Float32Array(N).fill(CAP)), who = new Int32Array(N).fill(-1), shapes: (number[][] | null)[][] = near.map((o) => bodies.map((q) => outline(o, F + STEP, F + q.h)));
    near.forEach((o, k) => {
      const mine = shapes[k]!, same = o.flat; if (!mine.some(Boolean)) return;
      const i0 = Math.max(0, Math.floor((o.x0 - CAP - x0) / G)), i1 = Math.min(W - 1, Math.ceil((o.x1 + CAP - x0) / G)), j0 = Math.max(0, Math.floor((o.z0 - CAP - z0) / G)), j1 = Math.min(H - 1, Math.ceil((o.z1 + CAP - z0) / G));
      const first = mine.find(Boolean)!;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = x0 + (i + 0.5) * G, z = z0 + (j + 0.5) * G, c = j * W + i, d = same ? away(first, x, z) : -1;
        for (let q = 0; q < bodies.length; q++) if (mine[q]) { const e = same ? d : away(mine[q]!, x, z); if (e < clear[q]![c]!) { clear[q]![c] = e; if (q === 0) who[c] = k; } }
      }
    });
    // The floor under it, 10 cm by 10 cm.
    const C = 4, w = Math.ceil(W / C), h = Math.ceil(H / C), floor = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const d = ph.raycastWorld({ x: x0 + (i + 0.5) * C * G, y: F + 0.6, z: z0 + (j + 0.5) * C * G }, down, 1); floor[j * w + i] = d !== null && d > 0.25 && d < 0.95 ? 1 : 0; }
    const on = (c: number) => floor[((Math.floor(c / W) / C) | 0) * w + (((c % W) / C) | 0)]!;
    const seeds: number[] = [];
    for (let j = 10; j < H; j += 20) for (let i = 10; i < W; i += 20) { const x = x0 + (i + 0.5) * G, z = z0 + (j + 0.5) * G, p = nav.closestPoint({ x, y: F + 0.05, z }, { x: 0.05, y: 0.35, z: 0.05 }); if (p && Math.hypot(p.x - x, p.z - z) < 0.02 && clear[3]![j * W + i]! > 0.5) seeds.push(j * W + i); }
    const flood = (q: number) => {
      const need = bodies[q]!.r + KEEP, field = clear[q]!, got = new Uint8Array(N), list = seeds.filter((c) => field[c]! >= need && on(c)); for (const c of list) got[c] = 1;
      for (let n = 0; n < list.length; n++) { const c = list[n]!, i = c % W; for (const e of [i ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) if (e >= 0 && e < N && !got[e] && field[e]! >= need && on(e)) { got[e] = 1; list.push(e); } }
      return got;
    };
    const reach = bodies.map((_, q) => flood(q)), eye = reach[0]!;
    for (let q = 1; q <= 3; q++) {
      const body = bodies[q]!, mine = reach[q]!, dist = new Float32Array(N).fill(Infinity), src = new Int32Array(N).fill(-1), field = clear[0]!;
      // How far the thin one goes on beyond where this body's middle gets.
      let ring: number[] = []; const rings: number[][] = [];
      for (let c = 0; c < N; c++) if (mine[c] && eye[c]) { const i = c % W; if ((i && eye[c - 1] && !mine[c - 1]) || (i < W - 1 && eye[c + 1] && !mine[c + 1]) || (c >= W && eye[c - W] && !mine[c - W]) || (c < N - W && eye[c + W] && !mine[c + W])) { dist[c] = 0; src[c] = c; ring.push(c); } }
      const start = ring; rings.push(ring);
      for (let k = 0; k < rings.length; k++) for (const c of rings[k] ?? []) { if (Math.round(dist[c]! * 5) !== k) continue; const i = c % W;
        for (const [di, dj, l] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4], [1, -1, 1.4], [-1, 1, 1.4], [-1, -1, 1.4]] as const) { const e = c + di + dj * W; if (i + di < 0 || i + di >= W || e < 0 || e >= N || !eye[e] || mine[e]) continue; const d = dist[c]! + l; if (d < dist[e]! - 1e-6) { dist[e] = d; src[e] = src[c]!; const at = Math.round(d * 5); (rings[at] ??= []).push(e); } } }
      // The solids on either side of a narrow place, for this body's height, and how far apart they are.
      const beside = (gap: number) => {
        const gx = x0 + ((gap % W) + 0.5) * G, gz = z0 + (Math.floor(gap / W) + 0.5) * G;
        const by = near.map((o, k) => ({ o, k, p: shapes[k]![q] })).filter((e) => e.p).map((e) => ({ ...e, d: away(e.p!, gx, gz) })).filter((e) => e.d < 0.7).sort((a, c) => a.d - c.d), A = by[0];
        const toward = (p: number[][]) => { let bx = 0, bz = 0, bd = Infinity; for (let i = 0; i < p.length; i++) { const [ax, az] = p[i] as [number, number], [cx, cz] = p[(i + 1) % p.length] as [number, number], l = (cx - ax) ** 2 + (cz - az) ** 2, t = l ? Math.max(0, Math.min(1, ((gx - ax) * (cx - ax) + (gz - az) * (cz - az)) / l)) : 0, px = ax + (cx - ax) * t, pz = az + (cz - az) * t, d = Math.hypot(px - gx, pz - gz); if (d < bd) { bd = d; bx = (px - gx) / (d || 1); bz = (pz - gz) / (d || 1); } } return [bx, bz] as const; };
        let Bq: any = null; if (A) { const a = toward(A.p!); Bq = by.find((e) => { const t = toward(e.p!); return t[0] * a[0] + t[1] * a[1] < -0.3; }) ?? null; }
        const width = A && Bq ? between(A.p!, Bq.p!) : 2 * field[gap]!;
        return { at: [+gx.toFixed(2), +gz.toFixed(2)], width: +width.toFixed(3), sides: [A, Bq].filter(Boolean).map((e: any) => ({ ...nameOf(e.o.b), y: [+(e.o.y0 - F).toFixed(2), +(e.o.y1 - F).toFixed(2)] })) };
      };
      const at = (c: number) => [+(x0 + ((c % W) + 0.5) * G).toFixed(2), +(z0 + (Math.floor(c / W) + 0.5) * G).toFixed(2)];
      const FAR = (body.r + 0.1) / G, seen = new Uint8Array(N);
      for (let c0 = 0; c0 < N; c0++) {
        if (seen[c0] || !eye[c0] || mine[c0] || dist[c0]! < FAR) continue;
        const cells = [c0]; seen[c0] = 1;
        for (let n = 0; n < cells.length; n++) { const c = cells[n]!, i = c % W; for (const e of [i ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) if (e >= 0 && e < N && !seen[e] && eye[e] && !mine[e] && dist[e]! >= FAR) { seen[e] = 1; cells.push(e); } }
        let T = cells[0]!, deep = 0; for (const c of cells) { if (field[c]! > field[T]! + 1e-6) T = c; if (Number.isFinite(dist[c]!)) deep = Math.max(deep, dist[c]!); }
        const reached = Number.isFinite(dist[T]!), under = (c: number) => ph.raycastWorld({ x: x0 + ((c % W) + 0.5) * G, y: F + 0.4, z: z0 + (Math.floor(c / W) + 0.5) * G }, up, 9) !== null;
        if (!under(T)) continue; // (outdoors)
        // The widest way there from where the body still gets: the narrowest place on it is the opening.
        const best = new Map<number, number>(), from = new Map<number, number>(), heap: [number, number][] = [];
        const push = (v: number, c: number) => { heap.push([v, c]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p]![0] >= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
        const pop = () => { const t = heap[0]!, l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < heap.length && heap[k]![0] > heap[m]![0]) m = k; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return t; };
        push(field[T]!, T); best.set(T, field[T]!); let end = -1;
        while (heap.length && end < 0) { const [v, c] = pop(); if (v < best.get(c)! - 1e-9) continue; if (mine[c]) { end = c; break; } const i = c % W;
          for (const e of [i ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) if (e >= 0 && e < N && eye[e]) { const n = Math.min(v, field[e]!); if (n > (best.get(e) ?? -1)) { best.set(e, n); from.set(e, c); push(n, e); } } }
        let gap = T; for (let c = end; c >= 0 && c !== undefined; c = from.get(c) ?? -1) if (field[c]! < field[gap]! - 1e-6) gap = c;
        const n = beside(gap), inside = clear[q]!, room = Math.max(...cells.map((c) => inside[c]!));
        report.push({ kind: 'place', building: name, floor: +F.toFixed(2), body: body.name, ...n, in: at(T), from: end < 0 ? null : at(end), room: +(2 * room).toFixed(2), area: +(cells.length * G * G).toFixed(2), deep: reached ? +(deep * G).toFixed(2) : null, crouched: reach[q + 3]![T] ? true : undefined });
      }
      // Narrow ways between two places the body gets to: open to the eye, and it has to go round, LONG m or more. Where two neighbouring points of the thin one's own ground
      // lie nearest to two places of the body's ground that are far apart for it, a way across runs through them.
      const ridge = new Map<number, number>();
      for (let c = 0; c < N; c++) if (eye[c] && !mine[c] && src[c]! >= 0) for (const e of [c + 1, c + W]) if (e < N && eye[e] && !mine[e] && src[e]! >= 0 && src[e] !== src[c]) {
        const a = src[c]!, b = src[e]!, l = Math.hypot((a % W) - (b % W), Math.floor(a / W) - Math.floor(b / W)); if (l > 8 && l > 0.7 * (dist[c]! + dist[e]!)) ridge.set(c, e);
      }
      const left = new Set(ridge.keys());
      for (const c0 of ridge.keys()) {
        if (!left.has(c0)) continue; left.delete(c0); const l = [c0];
        for (let n = 0; n < l.length; n++) for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const e = l[n]! + di + dj * W; if (left.has(e)) { left.delete(e); l.push(e); } }
        const mid = l.reduce((a, c) => (field[c]! > field[a]! ? c : a)), A = src[mid]!, B = src[ridge.get(mid)!]!;
        // How far is it round? (rings over the body's own ground)
        const seenA = new Set([A]); let ring = [A], round = false;
        for (let k = 0; k < (LONG / G) * 0.85 && ring.length && !round; k++) { const next: number[] = []; for (const c of ring) for (const e of [c - 1, c + 1, c - W, c + W, c - W - 1, c - W + 1, c + W - 1, c + W + 1]) if (e >= 0 && e < N && mine[e] && !seenA.has(e)) { seenA.add(e); next.push(e); if (e === B) round = true; } ring = next; }
        if (round) continue;
        // The widest way across, and its narrowest place.
        const best = new Map<number, number>([[A, field[A]!]]), from = new Map<number, number>(), heap: [number, number][] = [[field[A]!, A]], mx = mid % W, mz = Math.floor(mid / W); let end = -1;
        while (heap.length) { let m = 0; for (let i = 1; i < heap.length; i++) if (heap[i]![0] > heap[m]![0]) m = i; const [v, c] = heap[m]!; heap[m] = heap.at(-1)!; heap.pop(); if (v < best.get(c)! - 1e-9) continue; if (c === B) { end = c; break; }
          for (const e of [c - 1, c + 1, c - W, c + W]) if (e >= 0 && e < N && eye[e] && (!mine[e] || e === B) && Math.abs((e % W) - mx) < 60 && Math.abs(Math.floor(e / W) - mz) < 60) { const n = Math.min(v, field[e]!); if (n > (best.get(e) ?? -1)) { best.set(e, n); from.set(e, c); heap.push([n, e]); } } }
        if (end < 0) continue; const way: number[] = []; for (let c: number | undefined = end; c !== undefined; c = from.get(c)) way.push(c);
        let gap = way[0]!; for (const c of way) if (field[c]! < field[gap]! - 1e-6) gap = c;
        if (ph.raycastWorld({ x: x0 + ((gap % W) + 0.5) * G, y: F + 0.4, z: z0 + (Math.floor(gap / W) + 0.5) * G }, up, 9) === null) continue; // (outdoors)
        report.push({ kind: 'way', building: name, floor: +F.toFixed(2), body: body.name, ...beside(gap), from: at(A), in: at(B), long: +(way.length * G).toFixed(2), area: 1, crouched: way.every((c) => reach[q + 3]![c]) ? true : undefined });
      }
    }
    console.log(`${name} floor ${F.toFixed(2)} (${(L.n / 4).toFixed(0)} m²): ${report.filter((r) => r.building === name && r.floor === +F.toFixed(2) && r.kind === 'place').length} places, ${report.filter((r) => r.building === name && r.floor === +F.toFixed(2) && r.kind === 'way').length} ways, ${seeds.length} points of the bots' floor`);
  }
}
writeFileSync(out!, JSON.stringify(report, null, 1));
process.exit(0);
