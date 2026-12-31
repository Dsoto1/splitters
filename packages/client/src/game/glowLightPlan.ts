import { coreMaterials, yawXZ, type MapEntity } from '@tiletrigger/shared';
import type { GraphicsQuality } from './graphicsSettings.ts';
import { ease } from './reduceFlashing.ts';
import { eyeDistance, eyeOf, inTurn, type Eyes, type Point } from './viewSeats.ts';

/**
 * Glowing surfaces light what's round them (docs/LOOK.md, "Light from glowing surfaces"; Look pass 1 item 5): the plan
 * of the steady lamps glowing pieces get, apart from Babylon (game/glowLights.ts puts it on the map's clustered lights).
 *
 * At load the map's data is read once for what glows (glowPieces): blocks of a glowing material (light panels, neon
 * tubes, glow trim, beacons, lamp glass, lava rock) and glowing liquids (lava, acid). Each becomes a *piece*: a point,
 * a colour from its emissive colour (the material's colour times its tint), a strength from how bright and how big it
 * is, and a reach. A long strip is cut into a piece every few metres, a big pool into a grid of them; pieces close
 * together and alike in colour are merged into one. A map maker turns a piece's lamp off or sets its strength with the
 * block's or liquid's "Glow light" (`glowLight`, 0..3; absent: 1).
 *
 * Every so often (and when the camera has moved) the nearest pieces, up to the graphics tier's cap and the room the
 * light mask has, are given lamps. A lamp is steady: it eases up when it takes a piece and down when it lets one go
 * (never a jump, never a flicker), and only a dark lamp takes a new piece, so no light ever slides across a room.
 */
export const GLOW_LIGHT = {
  /** Lamps at once, by graphics tier (Low on a phone draws no lamp light at all: clusteredLights.ts dropLamps). */
  pool: { low: 4, medium: 8, high: 16 } as Record<GraphicsQuality, number>,
  /** No lamp for a piece further than this from the camera (m, less its reach). */
  range: 40,
  /** Pieces this close (m) and alike in colour merge into one lamp. */
  merge: 2.2,
  /** A strip longer than this (m) is cut into pieces about this long. */
  segment: 4,
  /** A liquid's grid: cells at least this big (m), at most `liquidCells` of them. */
  liquidCell: 6,
  liquidCells: 48,
  /** A liquid glowing less than this (water, swamp) lights nothing. */
  liquidGlow: 0.3,
  /** Light units for a strength of 1, and the most one lamp gets. */
  intensity: 0.9,
  maxIntensity: 3.2,
  /** Reach: `base` + `perSize` × the square root of its glowing face (m²), between `min` and `max`. */
  reach: { base: 2.2, perSize: 1.1, min: 2.5, max: 9 },
  /** How fast a lamp eases (level per second up and down). Steady pieces: these only show when lamps change hands. */
  rise: 1.6,
  fall: 2.4,
  /** Seconds between choosing again, and the camera's move (m) that chooses again sooner. */
  every: 0.5,
  moved: 2,
  /** Day cycle: an outdoor piece's lamp by day, as a share of its night strength (eased with the cycle's dusk and dawn). */
  dayFloor: 0.3,
  /** Reduce flashing: these lamps are steady already; their ease is a little slower still. */
  calm: { rise: 1.1, fall: 1.6 },
} as const;

export interface GlowPiece {
  x: number;
  y: number;
  z: number;
  /** Lamp colour, its brightest channel 1. */
  r: number;
  g: number;
  b: number;
  /** Lamp intensity at night (light units). */
  intensity: number;
  reach: number;
  /** Lit by the sky (no roof over it): dimmed by day on a day-cycle map. */
  outdoor: boolean;
}

export interface GlowLamp {
  /** Index of the piece it lights, or -1 (fading out where it was, or idle). */
  piece: number;
  /** 0..1 of its piece's strength now. */
  out: number;
  /** Light units now (the point light's intensity). */
  intensity: number;
  /** Light units at full level (its piece's strength, with the day's dimming). */
  peak: number;
  x: number;
  y: number;
  z: number;
  reach: number;
  r: number;
  g: number;
  b: number;
}

interface Raw {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
  /** Strength (before GLOW_LIGHT.intensity), weighted for merging. */
  s: number;
  reach: number;
  /** For the outdoor test: a point just over it. */
  top: number;
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Colour normalised to its brightest channel, and that channel (how bright it is). Black: none. */
function lampColor(rgb: [number, number, number]): { c: [number, number, number]; v: number } | null {
  const v = Math.max(rgb[0], rgb[1], rgb[2]);
  if (v < 0.04) return null;
  return { c: [rgb[0] / v, rgb[1] / v, rgb[2] / v], v };
}

function reachFor(area: number): number {
  const r = GLOW_LIGHT.reach;
  return Math.max(r.min, Math.min(r.max, r.base + r.perSize * Math.sqrt(Math.max(0, area))));
}

/** What a block's glow looks like, or null (not a glowing material, its lamp off, or not still: it can go or move). */
export function blockGlow(e: Extract<MapEntity, { kind: 'block' }>): { rgb: [number, number, number]; strength: number } | null {
  if (!e.material || e.glowLight === 0 || e.startHidden || e.behaviour !== 'solid' || e.field || e.glass) return null;
  const def = coreMaterials.get(e.material);
  if (!def?.emissive) return null;
  // The emissive colour: its tint (white without) times the material's own colour (StandardMaterial: colour × texture).
  const base = hexRgb(def.base);
  const tint = e.tint ? hexRgb(e.tint) : ([1, 1, 1] as [number, number, number]);
  return { rgb: [base[0] * tint[0], base[1] * tint[1], base[2] * tint[2]], strength: e.glowLight ?? 1 };
}

/**
 * The glowing pieces of a map, from its data (no meshes are read): `liquidLook` is the liquids' colour and glow
 * (scenarioVisuals.ts LIQUID_LOOKS), `covered` whether a point has a roof over it (shared map/indoors.ts underCover),
 * `skip` blocks that move or come and go (a mover's).
 */
export function glowPieces(
  entities: readonly MapEntity[],
  liquidLook: (liquid: string) => { color: string; glow: number } | undefined,
  covered: ((at: readonly [number, number, number]) => boolean) | null = null,
  skip: ReadonlySet<string> = new Set(),
): GlowPiece[] {
  const raw: Raw[] = [];
  for (const e of entities) {
    if (e.kind === 'block') {
      if (skip.has(e.id)) continue;
      const g = blockGlow(e);
      if (!g) continue;
      const col = lampColor(g.rgb);
      if (!col) continue;
      const [w, h, d] = e.size;
      // Its glowing face: the two biggest sides; a long one cut along its length.
      const long = Math.max(w, d);
      const along: [number, number] = w >= d ? yawXZ(1, 0, e.yaw) : yawXZ(0, 1, e.yaw);
      const across = Math.max(Math.min(w, d), h);
      const n = Math.max(1, Math.round(long / GLOW_LIGHT.segment));
      const seg = long / n;
      const area = seg * across;
      // Brightness × size: a strip of neon a few metres long lights a little, a ceiling panel more.
      const s = g.strength * col.v * Math.min(2.2, Math.sqrt(area) * 0.9 + 0.25);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) * seg - long / 2;
        raw.push({ x: e.position[0] + along[0] * t, y: e.position[1], z: e.position[2] + along[1] * t, r: col.c[0], g: col.c[1], b: col.c[2], s, reach: reachFor(area), top: e.position[1] + h / 2 + 0.05 });
      }
    } else if (e.kind === 'water') {
      if (e.glowLight === 0) continue;
      const look = liquidLook(e.liquid);
      if (!look || look.glow < GLOW_LIGHT.liquidGlow) continue;
      const col = lampColor(hexRgb(e.tint ?? look.color));
      if (!col) continue;
      const [w, depth, l] = e.size;
      // A grid over its surface (at most liquidCells), each a little above it.
      const cell = Math.max(GLOW_LIGHT.liquidCell, Math.sqrt((w * l) / GLOW_LIGHT.liquidCells));
      const nx = Math.max(1, Math.round(w / cell));
      const nz = Math.max(1, Math.round(l / cell));
      const cw = w / nx;
      const cl = l / nz;
      const area = cw * cl;
      const s = (e.glowLight ?? 1) * look.glow * col.v * Math.min(1.3, Math.sqrt(area) * 0.25 + 0.3);
      const y = e.position[1] + depth + 0.5;
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz; k++) {
          const [ox, oz] = [(i + 0.5) * cw - w / 2, (k + 0.5) * cl - l / 2];
          raw.push({ x: e.position[0] + ox, y, z: e.position[2] + oz, r: col.c[0], g: col.c[1], b: col.c[2], s, reach: reachFor(area), top: y });
        }
    }
  }
  return mergePieces(raw).map((p) => ({
    x: p.x,
    y: p.y,
    z: p.z,
    r: p.r,
    g: p.g,
    b: p.b,
    intensity: Math.min(GLOW_LIGHT.maxIntensity, GLOW_LIGHT.intensity * p.s),
    reach: p.reach,
    outdoor: covered ? !covered([p.x, p.top, p.z]) : true,
  }));
}

/** Pieces close together and alike in colour as one (strength added, placed at their strength-weighted middle). */
export function mergePieces(raw: readonly Raw[]): Raw[] {
  const m = GLOW_LIGHT.merge;
  const grid = new Map<string, Raw[]>();
  const key = (x: number, y: number, z: number) => `${Math.floor(x / m)},${Math.floor(y / m)},${Math.floor(z / m)}`;
  const out: Raw[] = [];
  for (const p of raw) {
    const cx = Math.floor(p.x / m);
    const cy = Math.floor(p.y / m);
    const cz = Math.floor(p.z / m);
    let into: Raw | null = null;
    for (let dx = -1; dx <= 1 && !into; dx++)
      for (let dy = -1; dy <= 1 && !into; dy++)
        for (let dz = -1; dz <= 1 && !into; dz++) {
          for (const q of grid.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) {
            const d2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
            const alike = q.r * p.r + q.g * p.g + q.b * p.b >= 0.92 * Math.hypot(q.r, q.g, q.b) * Math.hypot(p.r, p.g, p.b);
            if (d2 <= m * m && alike) {
              into = q;
              break;
            }
          }
        }
    if (into) {
      const t = into.s + p.s;
      const k = p.s / t;
      const from = key(into.x, into.y, into.z);
      into.x += (p.x - into.x) * k;
      into.y += (p.y - into.y) * k;
      into.z += (p.z - into.z) * k;
      into.top = Math.max(into.top, p.top);
      into.reach = Math.min(GLOW_LIGHT.reach.max, Math.max(into.reach, p.reach) + 0.5);
      into.s = t;
      const to = key(into.x, into.y, into.z);
      if (to !== from) {
        const list = grid.get(from)!;
        list.splice(list.indexOf(into), 1);
        (grid.get(to) ?? grid.set(to, []).get(to)!).push(into);
      }
      continue;
    }
    const q = { ...p };
    out.push(q);
    const k = key(q.x, q.y, q.z);
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(q);
  }
  return out;
}

/** The lamps a frame may light: the tier's cap within the mask's room. */
export function glowLampsWanted(quality: GraphicsQuality, room: number): number {
  return Math.max(0, Math.min(GLOW_LIGHT.pool[quality], Math.floor(room)));
}

/** The pieces, the lamps they get and each lamp's level (no Babylon here: tests drive it). */
export class GlowLightPlan {
  pieces: GlowPiece[] = [];
  readonly lamps: GlowLamp[] = [];
  /** Day cycle: 0 by day, 1 at night (outdoor pieces dim by day; 1 with no cycle). */
  night = 1;
  private chosenAt = -Infinity;
  /** Where each eye was then. */
  private chosenFrom: Point[] = [];
  private chosen = new Set<number>();

  /** A new map's pieces: every lamp lets go and goes dark. */
  setPieces(pieces: GlowPiece[]): void {
    this.pieces = pieces;
    this.chosen.clear();
    this.chosenAt = -Infinity;
    for (const l of this.lamps) {
      l.piece = -1;
      l.out = 0;
      l.intensity = 0;
    }
  }

  /** The nearest pieces to `cam` (by distance less reach) within range, `cap` of them at most. */
  nearest(cam: Eyes, cap: number): Set<number> {
    const near: { i: number; d: number }[] = [];
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i]!;
      const d = eyeDistance(cam, p) - p.reach;
      if (d <= GLOW_LIGHT.range) near.push({ i, d });
    }
    near.sort((a, b) => a.d - b.d);
    return new Set(inTurn(near, (n) => eyeOf(cam, this.pieces[n.i]!)).slice(0, cap).map((n) => n.i));
  }

  /**
   * One frame: the nearest pieces chosen again now and then, lamps given to them (`cap` at most, the pool kept at
   * `cap` lamps at least), each lamp's level eased. Returns how many lamps light something.
   */
  update(cam: Eyes, now: number, dt: number, cap: number, calm: boolean): number {
    while (this.lamps.length < cap) this.lamps.push({ piece: -1, out: 0, intensity: 0, peak: 0, x: 0, y: -1000, z: 0, reach: 1, r: 1, g: 1, b: 1 });
    const eyes = Array.isArray(cam) ? (cam as readonly Point[]) : [cam as Point];
    const from = this.chosenFrom;
    const moved = eyes.length !== from.length || eyes.some((e, i) => eyeDistance(from[i]!, e) >= GLOW_LIGHT.moved);
    if (moved || now - this.chosenAt >= GLOW_LIGHT.every) {
      this.chosen = this.nearest(cam, cap);
      this.chosenAt = now;
      this.chosenFrom = eyes.map((e) => ({ x: e.x, y: e.y, z: e.z }));
    }
    // A lamp whose piece is no longer among the nearest lets it go and fades where it is.
    for (let i = 0; i < this.lamps.length; i++) {
      const l = this.lamps[i]!;
      if (l.piece >= 0 && (i >= cap || !this.chosen.has(l.piece))) l.piece = -1;
    }
    for (const p of this.chosen) {
      if (this.lamps.some((l) => l.piece === p)) continue;
      // Only a dark lamp within the cap takes a new piece: no light slides across the room.
      const free = this.lamps.find((l, i) => i < cap && l.piece < 0 && l.out <= 0.001);
      if (!free) break;
      const piece = this.pieces[p]!;
      free.piece = p;
      free.out = 0;
      free.x = piece.x;
      free.y = piece.y;
      free.z = piece.z;
      free.reach = piece.reach;
      free.r = piece.r;
      free.g = piece.g;
      free.b = piece.b;
    }
    const rise = calm ? GLOW_LIGHT.calm.rise : GLOW_LIGHT.rise;
    const fall = calm ? GLOW_LIGHT.calm.fall : GLOW_LIGHT.fall;
    let lit = 0;
    for (const l of this.lamps) {
      const piece = l.piece >= 0 ? this.pieces[l.piece] : undefined;
      l.out = ease(l.out, piece ? 1 : 0, dt, rise, fall);
      if (piece) {
        const day = piece.outdoor ? GLOW_LIGHT.dayFloor + (1 - GLOW_LIGHT.dayFloor) * Math.max(0, Math.min(1, this.night)) : 1;
        l.peak = piece.intensity * day;
      }
      if (l.out <= 0.001) l.out = 0;
      // Fading out, it keeps the strength it had and dims where it is.
      l.intensity = l.peak * l.out;
      if (l.intensity > 0.001) lit++;
      else l.intensity = 0;
    }
    return lit;
  }
}
