import type { GraphicsQuality } from './graphicsSettings.ts';

/**
 * RAIL-LIGHT, a prototype (owner, 2026-12-24: an isolated visual prototype; nothing lands before they have seen it): what
 * a weapon's Rail Light lights, and what stops it, apart from Babylon (game/railLight.ts draws it).
 *
 * A light without a shadow map shines through walls. So each frame a coarse grid of rays goes out from the gun over the
 * beam's square, against what blocks sight (walls, closed doors, floors, furniture; not glass or bars), and what each ray
 * meets is kept as 1 / its depth along the beam: across a flat wall that runs in a straight line, so four neighbours give
 * the wall's own depth exactly at any point between them, and at an edge each of the four answers for itself and the light
 * ends softly there. The lamps' shader reads the grid from the lamps' own table (no texture, no draw and no shadow pass
 * more), and `seenAt` is the same sum in TypeScript for the tests.
 */
const LOOK = {
  /** Beams that light the world at once, by graphics tier; the page's own come first. */
  pool: { low: 2, medium: 2, high: 4 } as Record<GraphicsQuality, number>,
  /** A shared screen: at most this many in all. */
  shared: 4,
  /** No light for a gun further than this from every player on the page (m). */
  range: 60,
  /** Half the beam's angle: its middle is bright, it is out at the edge. */
  half: (26 * Math.PI) / 180,
  /** Rays a side of the grid, and how far the light reaches (m). */
  grid: 12,
  reach: 26,
  color: '#fff3dc',
  intensity: 2.2,
  /** Across: a bright middle (`core`, how tight) in a wide soft round (`spill`, full to `from` of the way to the edge). */
  across: { core: 0.6, tight: 7, spill: 0.4, from: 0.4 },
  /** Along: at this many metres it is down to half. */
  fade: 12,
  /** Seconds for a beam to come up or go out when it gets or loses its place. */
  ease: 0.25,
  /** Reduce flashing: how bright, and how slowly it follows the gun and the wall it falls on. */
  calm: { gain: 0.6, turn: 0.14, near: 0.5 },
  /** How fast the light follows somebody else's gun (s), and its own on your screen. */
  turn: 0.05,
  /** Facing a wall this near it turns itself down to `dim`; from `far` on it is at full strength (m). */
  near: { from: 1.2, to: 6, dim: 0.55 },
};
/** The prototype's numbers; `?railtune={"intensity":3}` tries others without a build. */
export const RAIL = (() => {
  try {
    const q = typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search ?? '').get('railtune');
    return q ? { ...LOOK, ...(JSON.parse(q) as Partial<typeof LOOK>) } : LOOK;
  } catch {
    return LOOK;
  }
})();

export const RAIL_TAN = Math.tan(RAIL.half);
/** Texels a beam's grid takes: four numbers each, and a pixel reads one. */
export const RAIL_CELLS = RAIL.grid * RAIL.grid;
/** The most beams the table has room for. */
export const RAIL_BEAMS = 4;
/** Rows of the lamps' table (five texels wide) the beams' grids take. */
export const RAIL_ROWS = Math.ceil((RAIL_CELLS * RAIL_BEAMS) / 5);

export interface V3 {
  x: number;
  y: number;
  z: number;
}

/** Where a beam starts and looks: `d` its way, `r` and `u` the two across it. */
export interface BeamFrame {
  o: V3;
  d: V3;
  r: V3;
  u: V3;
}

/** The two ways across a beam, the same in the shader. */
export function beamFrame(o: V3, d: V3): BeamFrame {
  const l = Math.hypot(d.x, d.y, d.z) || 1;
  const f = { x: d.x / l, y: d.y / l, z: d.z / l };
  // cross(up, f): up is +y, or +x when the beam looks straight up or down.
  let r = Math.abs(f.y) > 0.99 ? { x: 0, y: -f.z, z: f.y } : { x: f.z, y: 0, z: -f.x };
  const rl = Math.hypot(r.x, r.y, r.z) || 1;
  r = { x: r.x / rl, y: r.y / rl, z: r.z / rl };
  return { o: { x: o.x, y: o.y, z: o.z }, d: f, r, u: { x: f.y * r.z - f.z * r.y, y: f.z * r.x - f.x * r.z, z: f.x * r.y - f.y * r.x } };
}

/** How far a ray from `o` along `d` (unit) gets, or null within `max`. */
export type RailCast = (o: V3, d: V3, max: number) => number | null;

/** The grid's rays: 1 / depth along the beam of what each meets (nothing: a little beyond the light's reach). Returns the rays cast. */
export function castGrid(f: BeamFrame, cast: RailCast, out: Float32Array): number {
  const n = RAIL.grid;
  const none = 1 / (RAIL.reach * 1.5);
  let rays = 0;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const gx = ((x + 0.5) / n) * 2 - 1;
      const gy = ((y + 0.5) / n) * 2 - 1;
      // (The square's corners are outside the round beam: no light there, no ray.)
      if (Math.hypot(gx, gy) > 1 + 2 / n) {
        out[y * n + x] = none;
        continue;
      }
      const a = gx * RAIL_TAN;
      const b = gy * RAIL_TAN;
      const dx = f.d.x + a * f.r.x + b * f.u.x;
      const dy = f.d.y + a * f.r.y + b * f.u.y;
      const dz = f.d.z + a * f.r.z + b * f.u.z;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      rays++;
      const hit = cast(f.o, { x: dx / len, y: dy / len, z: dz / len }, RAIL.reach * len);
      out[y * n + x] = hit === null ? none : len / Math.max(0.02, hit);
    }
  return rays;
}

/**
 * The grid as the shader reads it: a texel for each square between four neighbouring rays, their numbers in it (this ray,
 * the one right, the one up, both). Whether one thing fills the square, or a corner between two, or an edge with
 * something further behind, is judged here, by the rays on either side: 1 / depth runs straight on across a flat thing;
 * where two meet (a floor and a wall) its slope changes, and stays between the slopes on both sides; at an edge it jumps.
 * A square with an edge has its first number negative, and each corner answers for itself. In a corner between two things the
 * numbers are taken down by as much as the straight line between two rays can cut it off, or a dark line ran along it.
 */
export function packGrid(grid: Float32Array, out: Float32Array, at: number): void {
  const n = RAIL.grid;
  let edge = false;
  let cut = 0;
  /** Four rays in a row (`a` and `d` missing at the border: carried straight on). */
  const line = (a: number | undefined, b: number, c: number, d: number | undefined): void => {
    const j = c - b;
    const s1 = a === undefined ? (d === undefined ? j : d - c) : b - a;
    const s2 = d === undefined ? s1 : d - c;
    const slack = 0.035 * Math.max(b, c) + 0.2 * Math.max(Math.abs(s1), Math.abs(s2));
    if (j < Math.min(s1, s2) - slack || j > Math.max(s1, s2) + slack) edge = true;
    // Where in the square the slope changes from the one side's to the other's, and how far the straight line stands off it there.
    const t = Math.abs(s1 - s2) < 1e-9 ? 0 : Math.min(1, Math.max(0, (j - s2) / (s1 - s2)));
    cut = Math.max(cut, Math.abs(s1 - s2) * t * (1 - t));
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = at + (y * n + x) * 4;
      const x1 = Math.min(n - 1, x + 1);
      const y1 = Math.min(n - 1, y + 1);
      edge = false;
      cut = 0;
      if (x1 > x) for (const r of [y * n, y1 * n]) line(x > 0 ? grid[r + x - 1] : undefined, grid[r + x]!, grid[r + x1]!, x1 < n - 1 ? grid[r + x1 + 1] : undefined);
      if (y1 > y) for (const c of [x, x1]) line(y > 0 ? grid[(y - 1) * n + c] : undefined, grid[y * n + c]!, grid[y1 * n + c]!, y1 < n - 1 ? grid[(y1 + 1) * n + c] : undefined);
      const less = edge ? 0 : cut;
      out[k] = Math.max(1e-4, grid[y * n + x]! - less) * (edge ? -1 : 1);
      out[k + 1] = Math.max(1e-4, grid[y * n + x1]! - less);
      out[k + 2] = Math.max(1e-4, grid[y1 * n + x]! - less);
      out[k + 3] = Math.max(1e-4, grid[y1 * n + x1]! - less);
    }
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How bright the beam is `r` of the way from its middle to its edge: a bright middle in a wide soft round. */
export const beamAcross = (r: number): number => (r >= 1 ? 0 : RAIL.across.core * Math.exp(-r * r * RAIL.across.tight) + RAIL.across.spill * (1 - smooth(RAIL.across.from, 1, r)));
/** How bright it is `z` metres on: held back right at the gun, weaker with distance, out at its reach. */
export const beamAlong = (z: number): number => {
  const w = Math.max(0, 1 - (z / RAIL.reach) ** 4);
  return (smooth(0.15, 0.7, z) * w * w) / (1 + (z / RAIL.fade) ** 2);
};

/** How much of the beam's light gets to `p` (0 to 1): what the lamps' shader works out for each pixel (railLight.ts). `cells`: packGrid's. */
export function seenAt(f: BeamFrame, cells: Float32Array, p: V3, at = 0): number {
  const n = RAIL.grid;
  const x = p.x - f.o.x;
  const y = p.y - f.o.y;
  const z = p.z - f.o.z;
  const depth = x * f.d.x + y * f.d.y + z * f.d.z;
  if (depth < 0.05) return 0;
  const gx = (x * f.r.x + y * f.r.y + z * f.r.z) / (depth * RAIL_TAN);
  const gy = (x * f.u.x + y * f.u.y + z * f.u.z) / (depth * RAIL_TAN);
  if (gx * gx + gy * gy >= 1) return 0;
  const cx = Math.min(n - 1.001, Math.max(0, (gx * 0.5 + 0.5) * n - 0.5));
  const cy = Math.min(n - 1.001, Math.max(0, (gy * 0.5 + 0.5) * n - 0.5));
  const ix = Math.floor(cx);
  const iy = Math.floor(cy);
  const fx = cx - ix;
  const fy = cy - iy;
  const k = at + (iy * n + ix) * 4;
  const edge = cells[k]! < 0;
  const w = [Math.abs(cells[k]!), cells[k + 1]!, cells[k + 2]!, cells[k + 3]!];
  const m = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
  const here = 1 / depth;
  // An edge: each corner by itself. Else its own depth here, and a hand's breadth of slack.
  if (edge) return w.reduce((s, v, i) => s + (here >= v * EDGE_SLACK ? m[i]! : 0), 0);
  const whole = w.reduce((s, v, i) => s + v * m[i]!, 0);
  const slack = SLACK[0] + SLACK[1] * whole;
  return smooth(whole * (1 - 2 * slack), whole * (1 - slack), here);
}

/** How far behind what the rays met still counts as it: a part of the depth, and a part of a metre; at an edge a seventh. */
export const SLACK = [0.015, 0.08] as const;
export const EDGE_SLACK = 0.86;

/** The light at `p` before the surface's own angle: seen, across and along. */
export function beamAt(f: BeamFrame, cells: Float32Array, p: V3, at = 0): number {
  const x = p.x - f.o.x;
  const y = p.y - f.o.y;
  const z = p.z - f.o.z;
  const depth = x * f.d.x + y * f.d.y + z * f.d.z;
  if (depth < 0.05) return 0;
  const gx = (x * f.r.x + y * f.r.y + z * f.r.z) / (depth * RAIL_TAN);
  const gy = (x * f.u.x + y * f.u.y + z * f.u.z) / (depth * RAIL_TAN);
  return seenAt(f, cells, p, at) * beamAcross(Math.hypot(gx, gy)) * beamAlong(depth);
}

/** A gun's light that asks for a place this frame. */
export interface RailAsk {
  key: unknown;
  /** A player's on this page. */
  own: boolean;
  /** How far from the nearest player on this page (m). */
  distance: number;
}

/** A place: whose light it is, and how far it has come up (0 to 1). */
export interface RailPlace {
  key: unknown;
  level: number;
}

/**
 * Which guns' lights get the page's few places: its own players' first, then the nearest. One that has a place keeps it
 * until another is clearly nearer, and a place changes hands only once its old light has gone out, so no light jumps.
 */
export class RailPlaces {
  readonly places: RailPlace[] = [];

  update(asks: readonly RailAsk[], count: number, dt: number): void {
    while (this.places.length < count) this.places.push({ key: null, level: 0 });
    const held = new Set(this.places.map((p) => p.key));
    const near = (a: RailAsk) => (a.own ? -1000 : 0) + a.distance * (held.has(a.key) ? 0.8 : 1);
    const wanted = asks.filter((a) => a.own || a.distance <= RAIL.range).sort((a, b) => near(a) - near(b)).slice(0, count);
    const want = new Set(wanted.map((a) => a.key));
    const step = dt / RAIL.ease;
    this.places.forEach((p, i) => {
      if (p.key !== null && want.has(p.key) && i < count) {
        p.level = Math.min(1, p.level + step);
        return;
      }
      p.level = Math.max(0, p.level - step);
      if (p.level === 0) p.key = null;
    });
    for (const a of wanted) {
      if (this.places.some((p) => p.key === a.key)) continue;
      const free = this.places.find((p, i) => p.key === null && i < count);
      if (free) free.key = a.key;
    }
  }
}

/** How strong a beam is that falls on something `distance` metres off in its middle: it turns itself down at a wall. */
export function nearGain(distance: number, calm: boolean): number {
  const dim = calm ? RAIL.calm.near : RAIL.near.dim;
  return dim + (1 - dim) * smooth(RAIL.near.from, RAIL.near.to, distance);
}
