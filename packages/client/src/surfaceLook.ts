import type { MaterialDefinition } from '@tiletrigger/shared';

/**
 * STJ-LOOKS, materials (`?perfoff=stjlooks`: off; looks.ts): the joints of stone and the seams of boards darker, in any light, worked
 * out of the pictures a surface has already. Most of the campus is seen in shade or even light, where relief hardly shows. Done
 * once, as the level is merged, into the blue of the layers its normal maps lie in (levelMerge.ts; the third part of a slope
 * follows from the other two). No draw, no lookup and no file more, and a surface is as bright on the whole as before.
 *
 * Tried and left out (docs/verify/2027-01-01-stj-materials): steeper relief and more gloss. They shimmer as one walks and hardly show.
 */
export interface SurfaceLook {
  /** How much darker the joints are than the faces. */
  hollow: number;
  /** How much steeper its normal map is taken, only to find the joints: some are nearly flat. */
  steep?: number;
  /** For a drawn pattern, which has no normal map: its light and dark taken as heights, this many texels deep, to find the seams. */
  carve?: number;
  /** The dark of its joints twice as wide (STONE_SPREAD). */
  wide?: boolean;
}

/** The brightness a blue of 255 stands for (1: as the picture is). */
export const HOLLOW_TOP = 1.5;
/** The dark of a joint is spread over this share of the picture (some 8 cm): a hard edge crawls as one walks. */
const SPREAD = 1 / 32;
/** The same for the two stones, which fill a view: narrower, up to 9 % more pixels changed as one turned in front of them on High. */
const STONE_SPREAD = 1 / 16;

const LIMESTONE: SurfaceLook = { hollow: 0.65, steep: 6, wide: true };
const TRIM: SurfaceLook = { hollow: 0.4, carve: 2 };
const TIMBER: SurfaceLook = { hollow: 0.7, carve: 4 };

/** What the campus is built of (counted on its save). Plain paint and plaster have no joints. */
export const SURFACE_LOOKS: Readonly<Record<string, SurfaceLook>> = {
  'core.pbr_limestone': LIMESTONE,
  'core.pbr_limestone_buff': LIMESTONE,
  'core.pbr_collegiate_rubble': { hollow: 0.6, steep: 1.6, wide: true },
  // The pale mortar is what brick is known by: hardly a hollow.
  'core.pbr_brick_red': { hollow: 0.15, steep: 2 },
  'core.collegiate_trim': TRIM,
  'core.stone_trim': TRIM,
  'core.oak_planks': TIMBER,
  'core.oak_beam': TIMBER,
  'core.dark_wood': TIMBER,
  'core.cedar': TIMBER,
  'core.pbr_floorboards': { hollow: 0.75, steep: 6 },
  'core.pbr_walnut': { hollow: 0.6, steep: 3 },
  'core.pbr_weathered_planks': { hollow: 0.6, steep: 2.5 },
  'core.pbr_clapboard': { hollow: 0.6, steep: 2 },
};

export const surfaceLook = (def: Pick<MaterialDefinition, 'id'>): SurfaceLook | null => SURFACE_LOOKS[def.id] ?? null;

/** A look's name, the same for materials that share it. */
export const lookName = (look: SurfaceLook | null): string => Object.keys(SURFACE_LOOKS).find((id) => SURFACE_LOOKS[id] === look) ?? 'plain';

const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));
/** As bright as the picture. */
const EVEN = byte(255 / HOLLOW_TOP);

/** How steep each texel of a normal map lies, 0 to 1 (45 degrees and more). */
function slopes(normal: Uint8Array, steep: number): Float32Array {
  const out = new Float32Array(normal.length / 4);
  for (let i = 0; i < out.length; i++) {
    const x = (normal[i * 4]! / 127.5 - 1) * steep;
    const y = (normal[i * 4 + 1]! / 127.5 - 1) * steep;
    const z = Math.max(0.05, normal[i * 4 + 2]! / 127.5 - 1);
    const flat = x * x + y * y;
    out[i] = Math.min(1, Math.sqrt(flat / (flat + z * z)) / 0.7);
  }
  return out;
}

/** The same of a drawn pattern, its light `depth` texels over its dark. It repeats as the pattern does. */
function seams(color: Uint8Array, size: number, depth: number): Float32Array {
  const at = (x: number, y: number): number => {
    const i = (((y + size) % size) * size + ((x + size) % size)) * 4;
    return ((color[i]! * 0.299 + color[i + 1]! * 0.587 + color[i + 2]! * 0.114) / 255) * depth;
  };
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) / 2;
      const dy = (at(x, y + 1) - at(x, y - 1)) / 2;
      const flat = dx * dx + dy * dy;
      out[y * size + x] = Math.min(1, Math.sqrt(flat / (flat + 1)) / 0.7);
    }
  return out;
}

/** `from` with its edges soft: the mean of squares `step` texels wide, and smoothly from one to the next. */
function soften(from: Float32Array, size: number, step: number): Float32Array {
  const n = size / step;
  const mean = new Float32Array(n * n);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) mean[Math.floor(y / step) * n + Math.floor(x / step)]! += from[y * size + x]! / (step * step);
  const out = new Float32Array(from.length);
  for (let y = 0; y < size; y++) {
    const fy = (y + 0.5) / step - 0.5 + n;
    const y0 = Math.floor(fy);
    const v = fy - y0;
    for (let x = 0; x < size; x++) {
      const fx = (x + 0.5) / step - 0.5 + n;
      const x0 = Math.floor(fx);
      const u = fx - x0;
      const at = (a: number, b: number): number => mean[((y0 + b) % n) * n + ((x0 + a) % n)]!;
      out[y * size + x] = (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
    }
  }
  return out;
}

/** The layer a surface's normal map goes in, with its hollows in the blue. `normal` null: a drawn pattern, flat as ever. New pixels. */
export function hollowLayer(look: SurfaceLook | null, size: number, color: Uint8Array | null, normal: Uint8Array | null): Uint8Array {
  const out = normal ? normal.slice() : new Uint8Array(size * size * 4).fill(128);
  const steep = !look ? null : normal ? slopes(normal, look.steep ?? 1) : color && seams(color, size, look.carve ?? 0);
  if (!look || !steep) {
    for (let i = 2; i < out.length; i += 4) out[i] = EVEN;
    return out;
  }
  const dark = soften(steep, size, size * (look.wide ? STONE_SPREAD : SPREAD));
  // As bright on the whole as the picture: the faces gain what the joints lose.
  let sum = 0;
  for (const d of dark) sum += 1 - look.hollow * d;
  const even = dark.length / sum;
  for (let i = 0; i < dark.length; i++) out[i * 4 + 2] = byte(((1 - look.hollow * dark[i]!) * even * 255) / HOLLOW_TOP);
  return out;
}
