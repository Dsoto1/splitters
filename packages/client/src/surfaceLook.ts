import type { MaterialDefinition } from '@tiletrigger/shared';

/**
 * STJ-LOOKS, materials (`?looks=materials`, looks.ts): how a surface's relief and gloss are had from the pictures it has
 * already. Worked out once, as the level is merged, into the layers its normal maps lie in (levelMerge.ts): the relief is in
 * their red and green as ever, how hollow each texel lies in their blue (the third of a slope follows from the other two), and
 * its gloss in their alpha, which nothing used. No draw, no lookup and no file more. A surface is as bright on the whole as before.
 */
export interface SurfaceLook {
  /** How much steeper its own relief is drawn (1: as it is). Some of the pictures' normal maps are nearly flat. */
  relief?: number;
  /** For a drawn pattern, which has no normal map: relief from the pattern's own light and dark, this many texels deep. */
  carve?: number;
  /** Gloss where the picture is dark and where it is light, against the surface's own (1: as it is; at most `GLOSS_TOP`). */
  gloss: readonly [number, number];
  /** How much of the gloss a slope takes away, 0 to 1: joints and edges stay dull, faces catch the light. */
  dull: number;
  /** How much darker than its surroundings the steepest place is, in any light: most of the campus is seen in shade, where relief alone hardly shows. */
  hollow?: number;
}

/** The gloss an alpha of 255 stands for. */
export const GLOSS_TOP = 10;
/** The brightness a blue of 255 stands for (1: as the picture is). */
export const HOLLOW_TOP = 1.5;

/** Dressed limestone: its joints are there but nearly flat; the slabs are a little polished, the pits are not. */
const LIMESTONE: SurfaceLook = { relief: 6, gloss: [1, 7], dull: 0.8, hollow: 0.45 };

/**
 * What the campus is built of (counted on its save). The gloss is large because a stone's own shine is next to nothing (0.05 to
 * 0.08): twice that can't be told from none. Plain paint is left alone: another picture's relief on it looked like rough plaster.
 */
export const SURFACE_LOOKS: Readonly<Record<string, SurfaceLook>> = {
  'core.pbr_limestone': LIMESTONE,
  'core.pbr_limestone_buff': LIMESTONE,
  // Rubble: mortar and broken edges dull, the stones' faces brighter.
  'core.pbr_collegiate_rubble': { relief: 1.6, gloss: [0.5, 5], dull: 0.9, hollow: 0.4 },
  // Brick is darker than its mortar, and the pale mortar is what it is known by: hardly a hollow.
  'core.pbr_brick_red': { relief: 2, gloss: [5, 0.5], dull: 0.8, hollow: 0.12 },
  'core.collegiate_trim': { carve: 2, gloss: [0.7, 5], dull: 0.5, hollow: 0.3 },
  'core.stone_trim': { carve: 2, gloss: [0.7, 5], dull: 0.5, hollow: 0.3 },
  // Timber: the seams go in, the boards' faces have a worn sheen.
  'core.oak_planks': { carve: 4, gloss: [1, 9], dull: 0.8, hollow: 0.5 },
  'core.oak_beam': { carve: 4, gloss: [1, 7], dull: 0.8, hollow: 0.5 },
  'core.dark_wood': { carve: 4, gloss: [1.5, 10], dull: 0.8, hollow: 0.5 },
  'core.cedar': { carve: 4, gloss: [1, 7], dull: 0.8, hollow: 0.5 },
  'core.pbr_floorboards': { relief: 6, gloss: [1.5, 8], dull: 0.8, hollow: 0.5 },
  'core.pbr_walnut': { relief: 3, gloss: [2, 8], dull: 0.8, hollow: 0.4 },
  'core.pbr_weathered_planks': { relief: 2.5, gloss: [0.4, 3], dull: 0.9, hollow: 0.4 },
  'core.pbr_plaster_white': { relief: 1, gloss: [0.8, 2], dull: 0.9 },
  'core.pbr_clapboard': { relief: 2, gloss: [0.5, 4], dull: 0.9, hollow: 0.4 },
};

export const surfaceLook = (def: Pick<MaterialDefinition, 'id'>): SurfaceLook | null => SURFACE_LOOKS[def.id] ?? null;

const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));
const lightAt = (c: Uint8Array, i: number): number => (c[i]! * 0.299 + c[i + 1]! * 0.587 + c[i + 2]! * 0.114) / 255;

/** Relief from a picture's light and dark: a normal map (rows as the picture's, green up them), light lying `depth` texels over dark. It repeats as the picture does. */
export function carved(color: Uint8Array, size: number, depth: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const at = (x: number, y: number) => lightAt(color, (((y + size) % size) * size + ((x + size) % size)) * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      // Sobel: a speck a texel wide counts for less than a line.
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) / 8;
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) / 8;
      const nx = -dx * depth;
      const ny = -dy * depth;
      const l = Math.sqrt(nx * nx + ny * ny + 1);
      const i = (y * size + x) * 4;
      out[i] = byte((nx / l + 1) * 127.5);
      out[i + 1] = byte((ny / l + 1) * 127.5);
      out[i + 2] = byte((1 / l + 1) * 127.5);
      out[i + 3] = 255;
    }
  return out;
}

/** The layer a surface's normal map goes in: its relief as steep as `look` asks, and the gloss of every texel in alpha. New pixels; `normal` and `color` stay as they are. */
export function lookLayer(look: SurfaceLook, color: Uint8Array, normal: Uint8Array): Uint8Array {
  if (look === PLAIN_LOOK) {
    const same = normal.slice();
    for (let i = 0; i < same.length; i += 4) {
      same[i + 2] = byte(255 / HOLLOW_TOP);
      same[i + 3] = byte(255 / GLOSS_TOP);
    }
    return same;
  }
  const out = new Uint8Array(normal.length);
  const steep = look.relief ?? 1;
  // The picture's own darkest and lightest, bar the outermost twentieths: a dark wood's light grain is light.
  const seen = new Uint32Array(256);
  for (let i = 0; i < color.length; i += 4) seen[byte(lightAt(color, i) * 255)]!++;
  const share = (part: number): number => {
    let n = (color.length / 4) * part;
    for (let v = 0; v < 256; v++) if ((n -= seen[v]!) <= 0) return v / 255;
    return 1;
  };
  const lo = share(0.05);
  const hi = share(0.95);
  const hollow = new Float32Array(normal.length / 4);
  let sum = 0;
  for (let i = 0; i < normal.length; i += 4) {
    const x = (normal[i]! / 127.5 - 1) * steep;
    const y = (normal[i + 1]! / 127.5 - 1) * steep;
    const z = Math.max(0.05, normal[i + 2]! / 127.5 - 1);
    const l = Math.sqrt(x * x + y * y + z * z);
    out[i] = byte((x / l + 1) * 127.5);
    out[i + 1] = byte((y / l + 1) * 127.5);
    const light = hi - lo < 0.02 ? 1 : Math.max(0, Math.min(1, (lightAt(color, i) - lo) / (hi - lo)));
    // A slope of 45 degrees and more is all edge.
    const slope = Math.min(1, Math.sqrt(x * x + y * y) / l / 0.7);
    out[i + 3] = byte(((look.gloss[0] + (look.gloss[1] - look.gloss[0]) * light) * (1 - look.dull * slope) * 255) / GLOSS_TOP);
    sum += hollow[i / 4] = 1 - (look.hollow ?? 0) * slope;
  }
  // As bright on the whole as the picture: the faces gain what the joints lose.
  const even = hollow.length / sum;
  for (let i = 0; i < hollow.length; i++) out[i * 4 + 2] = byte((hollow[i]! * even * 255) / HOLLOW_TOP);
  return out;
}

/** A surface with no look of its own among ones that have: its gloss as it is. */
export const PLAIN_LOOK: SurfaceLook = { gloss: [1, 1], dull: 0 };

/** A look's name, the same for materials that share it. */
export const lookName = (look: SurfaceLook): string => Object.keys(SURFACE_LOOKS).find((id) => SURFACE_LOOKS[id] === look) ?? 'plain';
