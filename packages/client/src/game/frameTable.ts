import type { Scene } from '@babylonjs/core/scene';
import type { Effect } from '@babylonjs/core/Materials/effect';
import { Constants } from '@babylonjs/core/Engines/constants';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';

/**
 * On High the whole frame is tone mapped after the effects are drawn, which paled their colours: fire turned cream.
 * This is the way back as a table: the colour an effect wants shown in, the colour to write out (godotVfx.ts reads it
 * once a pixel). Worked out per pixel instead, it cost 60 % of a frame with fire all over the view
 * (docs/coordination/2026-12-23-effects-by-level).
 */

type Rgb = [number, number, number];

/** Exposure and contrast, then the grade's curves (middle, highlights, shadows: four each); all 0: no tone map. */
export type FrameLook = readonly number[];

/** How the whole frame is tone mapped after the effects are drawn (High), as the frame's own shader gets it. */
export function frameOf(scene: Scene): FrameLook {
  const ip = scene.imageProcessingConfiguration;
  if (!ip.applyByPostProcess || !ip.toneMappingEnabled) return NONE;
  const v: Record<string, number[]> = { mid: [1, 1, 1, 1], high: [0, 0, 0, 0], low: [0, 0, 0, 0] };
  if (ip.colorCurves && ip.colorCurvesEnabled) ColorCurves.Bind(ip.colorCurves, { setFloat4: (k: string, ...x: number[]) => void (v[k] = x) } as unknown as Effect, 'high', 'mid', 'low');
  return [ip.exposure, ip.contrast, ...v.mid!, ...v.high!, ...v.low!];
}
const NONE: FrameLook = new Array<number>(14).fill(0);

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * The frame's tone map (Babylon's imageProcessingFunctions: exposure, ACES, power 2.2, contrast, colour curves) turned
 * round: the colour to write so that the frame shows `c`.
 */
export function beforeFrame(f: FrameLook, c: Rgb): Rgb {
  const y = luma(...c);
  // The curves go by the light before them (l): twice round is close enough.
  let l = y;
  const g = [f[2]!, f[3]!, f[4]!, f[5]!];
  for (let i = 0; i < 2; i++) {
    const hi = clamp(l * 3 - 1.5);
    const lo = clamp(l * -3 + 1.5);
    for (let k = 0; k < 4; k++) g[k] = f[2 + k]! + hi * f[6 + k]! - lo * f[10 + k]!;
    l = y / Math.max(1 + (luma(g[0]!, g[1]!, g[2]!) - 1) * g[3]!, 0.2);
  }
  const con = f[1]! - 1;
  const p = c.map((v, k) => {
    const want = clamp((l + (v - l) / Math.max(g[3]!, 0.2)) / Math.max(g[k]!, 0.2));
    // Contrast x + con (3x² - 2x³ - x): two Newton steps back.
    let x = want;
    for (let i = 0; i < 2; i++) x -= (x + con * (3 * x * x - 2 * x * x * x - x) - want) / (1 + con * (6 * x - 6 * x * x - 1));
    return clamp(x) ** 2.2;
  }) as Rgb;
  // (Both matrices are ACESFitted's, inverted.)
  const q = [0.643038 * p[0] + 0.311187 * p[1] + 0.045775 * p[2], 0.059269 * p[0] + 0.931436 * p[1] + 0.009295 * p[2], 0.005962 * p[0] + 0.063929 * p[1] + 0.930118 * p[2]].map((v) => {
    const s = clamp(v, 0, 0.99);
    const a = 0.983729 * s - 1;
    const b = 0.432951 * s - 0.0245786;
    return (-b - Math.sqrt(Math.max(b * b - 4 * a * (0.238081 * s + 0.000090537), 0))) / (2 * a);
  }) as Rgb;
  return [1.764741 * q[0] - 0.675778 * q[1] - 0.088963 * q[2], -0.147028 * q[0] + 1.160252 * q[1] - 0.013224 * q[2], -0.036337 * q[0] - 0.162436 * q[1] + 1.198773 * q[2]].map((v) => Math.max(0, v) / f[0]!) as Rgb;
}

/**
 * The colour to write for an effect of colour `c`, never brighter in any channel than `c`'s brightest was. Where the
 * way back asks for more, the colour aimed at is made darker as a whole, which keeps its hue (cutting one channel alone
 * turned orange olive). White has no hue to keep: it stays as bright as it was.
 */
export function writtenFor(f: FrameLook, c: Rgb): Rgb {
  const was = Math.max(...c);
  if (was <= 0) return [0, 0, 0];
  let s = 1 - 0.07 * was * was;
  let put: Rgb = [0, 0, 0];
  let top = 0;
  for (let i = 0; i < 4; i++) {
    put = beforeFrame(f, [c[0] * s, c[1] * s, c[2] * s]);
    top = Math.max(...put);
    if (top <= was) break;
    s *= (was / top) ** 0.18;
  }
  const cut = top > was ? was / top : 1;
  const white = smooth(0.8, 1, Math.min(...c) / was) * smooth(0.5, 0.9, was);
  return put.map((v, k) => v * cut + (c[k]! - v * cut) * white) as Rgb;
}

/** Steps a side. The table lies flat, its blue slices side by side: a plain picture, so it works wherever the effects do. */
export const TABLE_SIDE = 16;
/** Slices worked out a frame while the look drifts with the hour (the whole table at once when there was none). */
const SLICES = 2;
/** A change of the look smaller than this in every number isn't worth a new table. */
const SAME = 0.002;

/** The table of one scene, kept up with its frame. */
export class FrameTable {
  readonly texture: RawTexture;
  private readonly bytes = new Uint8Array(TABLE_SIDE ** 3 * 4).fill(255);
  /** The look the texture holds, and the one being worked out (its next slice). */
  private held: FrameLook = NONE;
  private next: { look: FrameLook; slice: number } | null = null;

  constructor(scene: Scene) {
    const n = TABLE_SIDE;
    this.texture = RawTexture.CreateRGBATexture(this.bytes, n * n, n, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE);
    this.texture.name = 'gv_frame_table';
    this.texture.wrapU = this.texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  }

  /** Brings the table up to the look, a few slices a frame. Whether it is to be read (High). */
  follow(look: FrameLook): boolean {
    if (!(look[0]! > 0)) {
      this.held = NONE;
      this.next = null;
      return false;
    }
    if (!this.next && look.some((v, i) => Math.abs(v - this.held[i]!) > SAME)) this.next = { look, slice: 0 };
    if (this.next) {
      const to = this.held === NONE ? TABLE_SIDE : Math.min(TABLE_SIDE, this.next.slice + SLICES);
      for (; this.next.slice < to; this.next.slice++) this.fill(this.next.look, this.next.slice);
      if (to === TABLE_SIDE) {
        this.texture.update(this.bytes);
        this.held = this.next.look;
        this.next = null;
      }
    }
    return true;
  }

  /** One blue slice. Kept as square roots: even steps to the eye, so bytes are fine enough. */
  private fill(look: FrameLook, b: number): void {
    const n = TABLE_SIDE;
    for (let g = 0; g < n; g++) {
      for (let r = 0; r < n; r++) {
        const w = writtenFor(look, [r / (n - 1), g / (n - 1), b / (n - 1)]);
        const at = (g * n * n + b * n + r) * 4;
        for (let k = 0; k < 3; k++) this.bytes[at + k] = Math.round(255 * Math.sqrt(clamp(w[k]!)));
      }
    }
  }
}

const tables = new WeakMap<Scene, FrameTable>();
export function frameTable(scene: Scene): FrameTable {
  let t = tables.get(scene);
  if (!t) tables.set(scene, (t = new FrameTable(scene)));
  return t;
}
