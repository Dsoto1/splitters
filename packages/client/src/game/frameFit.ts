import type { Scene } from '@babylonjs/core/scene';
import type { Effect } from '@babylonjs/core/Materials/effect';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';

/**
 * On High the whole frame is tone mapped after the effects are drawn, which paled their colours: fire turned cream.
 * This is the way back, the colour an effect wants shown in, the colour to write out, as a short sum the effects'
 * shader works out a pixel (godotVfx.ts). The exact way back there cost 60 % of a frame with fire all over the view, and a table read
 * instead nearly as much, on a machine without a graphics card (docs/coordination/2026-12-23-effects-by-level).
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

/** What `before` and `written` work out: red, green, blue. (Their own, used again: a new look asks for 728 colours, up to four tries each, in play.) */
const put = new Float64Array(3);
const out3 = new Float64Array(3);
const g = new Float64Array(4);

/** Contrast's part of the way back for one channel: `want` before it, then the display's 2.2. */
function uncontrast(want: number, con: number): number {
  // Contrast x + con (3x² - 2x³ - x): two Newton steps back.
  let x = want;
  for (let i = 0; i < 2; i++) x -= (x + con * (3 * x * x - 2 * x * x * x - x) - want) / (1 + con * (6 * x - 6 * x * x - 1));
  return clamp(x) ** 2.2;
}

/** ACES' curve turned round for one channel. */
function uncurve(v: number): number {
  const s = clamp(v, 0, 0.99);
  const a = 0.983729 * s - 1;
  const b = 0.432951 * s - 0.0245786;
  return (-b - Math.sqrt(Math.max(b * b - 4 * a * (0.238081 * s + 0.000090537), 0))) / (2 * a);
}

/** beforeFrame's work, into `put`. */
function before(f: FrameLook, r: number, gr: number, b: number): void {
  const y = luma(r, gr, b);
  // The curves go by the light before them (l): twice round is close enough.
  let l = y;
  for (let k = 0; k < 4; k++) g[k] = f[2 + k]!;
  for (let i = 0; i < 2; i++) {
    const hi = clamp(l * 3 - 1.5);
    const lo = clamp(l * -3 + 1.5);
    for (let k = 0; k < 4; k++) g[k] = f[2 + k]! + hi * f[6 + k]! - lo * f[10 + k]!;
    l = y / Math.max(1 + (luma(g[0]!, g[1]!, g[2]!) - 1) * g[3]!, 0.2);
  }
  const con = f[1]! - 1;
  const sat = Math.max(g[3]!, 0.2);
  const p0 = uncontrast(clamp((l + (r - l) / sat) / Math.max(g[0]!, 0.2)), con);
  const p1 = uncontrast(clamp((l + (gr - l) / sat) / Math.max(g[1]!, 0.2)), con);
  const p2 = uncontrast(clamp((l + (b - l) / sat) / Math.max(g[2]!, 0.2)), con);
  // (Both matrices are ACESFitted's, inverted.)
  const q0 = uncurve(0.643038 * p0 + 0.311187 * p1 + 0.045775 * p2);
  const q1 = uncurve(0.059269 * p0 + 0.931436 * p1 + 0.009295 * p2);
  const q2 = uncurve(0.005962 * p0 + 0.063929 * p1 + 0.930118 * p2);
  put[0] = Math.max(0, 1.764741 * q0 - 0.675778 * q1 - 0.088963 * q2) / f[0]!;
  put[1] = Math.max(0, -0.147028 * q0 + 1.160252 * q1 - 0.013224 * q2) / f[0]!;
  put[2] = Math.max(0, -0.036337 * q0 - 0.162436 * q1 + 1.198773 * q2) / f[0]!;
}

/**
 * The frame's tone map (Babylon's imageProcessingFunctions: exposure, ACES, power 2.2, contrast, colour curves) turned
 * round: the colour to write so that the frame shows `c`.
 */
export function beforeFrame(f: FrameLook, c: Rgb): Rgb {
  before(f, c[0], c[1], c[2]);
  return [put[0]!, put[1]!, put[2]!];
}

/**
 * The colour to write for an effect of colour `c`, never brighter in any channel than `c`'s brightest was. Where the
 * way back asks for more, the colour aimed at is made darker as a whole, which keeps its hue (cutting one channel alone
 * turned orange olive). A fire's pale core is aimed at half as pale again, in its own hue: the frame shows that
 * brighter. White has no hue to keep: it stays as bright as it was, and what is nearly white goes most of the way there.
 */
export function writtenFor(f: FrameLook, c: Rgb): Rgb {
  written(f, c);
  return [out3[0]!, out3[1]!, out3[2]!];
}

/** writtenFor's work, into `out3`. */
function written(f: FrameLook, c: Rgb): void {
  const [c0, c1, c2] = [c[0], c[1], c[2]];
  const was = Math.max(c0, c1, c2);
  if (was <= 0) {
    out3.fill(0);
    return;
  }
  const pale = Math.min(c0, c1, c2) / was;
  const bright = smooth(0.5, 0.9, was);
  const paler = 0.5 * smooth(0.4, 0.6, pale) * bright;
  const a0 = c0 + (was - c0) * paler;
  const a1 = c1 + (was - c1) * paler;
  const a2 = c2 + (was - c2) * paler;
  let s = 1 - 0.07 * was * was;
  let top = 0;
  for (let i = 0; i < 4; i++) {
    before(f, a0 * s, a1 * s, a2 * s);
    top = Math.max(put[0]!, put[1]!, put[2]!);
    if (top <= was) break;
    s *= (was / top) ** 0.18;
  }
  const cut = top > was ? was / top : 1;
  const white = smooth(0.8, 1, pale) * bright;
  out3[0] = put[0]! * cut + (c0 - put[0]! * cut) * white;
  out3[1] = put[1]! * cut + (c1 - put[1]! * cut) * white;
  out3[2] = put[2]! * cut + (c2 - put[2]! * cut) * white;
}

/** The sum's terms for a colour: its channels, brightest and darkest one, plain, times the brightest, times its square; and the squares. */
function terms([r, g, b]: Rgb): number[] {
  const hi = Math.max(r, g, b);
  const five = [r, g, b, hi, Math.min(r, g, b)];
  return [...five, ...five.map((v) => v * hi), ...five.map((v) => v * hi * hi), r * r, g * g, b * b];
}
export const WAY_TERMS = 18;

/** The colours the sum is fitted to (nine steps a channel), and what turns their answers into its numbers: the same for every look. */
let fitting: { colours: Rgb[]; solve: Float64Array[] } | null = null;
function fit(): { colours: Rgb[]; solve: Float64Array[] } {
  if (fitting) return fitting;
  const colours: Rgb[] = [];
  for (let i = 1; i < 729; i++) colours.push([Math.floor(i / 81) / 8, (Math.floor(i / 9) % 9) / 8, (i % 9) / 8]);
  const rows = colours.map(terms);
  // Fire's colours and the greys of smoke count for more, and so do the dark ones.
  const weights = colours.map(([r, g, b]) => {
    const hi = Math.max(r, g, b);
    return ((1 / (0.1 + hi)) * (r >= g && g >= b ? 4 : 1) * (hi - Math.min(r, g, b) < 0.13 * hi ? 5 : 1)) ** 2;
  });
  // Least squares: (AᵀWA) x = AᵀW, by elimination.
  const n = WAY_TERMS;
  const m = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (_, j) => rows.reduce((a, r, k) => a + r[i]! * r[j]! * weights[k]!, 0)));
  const solve = Array.from({ length: n }, (_, i) => Float64Array.from(rows, (r, k) => r[i]! * weights[k]!));
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(m[k]![i]!) > Math.abs(m[p]![i]!)) p = k;
    [m[i], m[p]] = [m[p]!, m[i]!];
    [solve[i], solve[p]] = [solve[p]!, solve[i]!];
    const by = 1 / m[i]![i]!;
    m[i] = m[i]!.map((v) => v * by);
    solve[i] = solve[i]!.map((v) => v * by);
    for (let k = 0; k < n; k++) {
      const f = m[k]![i]!;
      if (k === i || !f) continue;
      for (let j = 0; j < n; j++) m[k]![j]! -= f * m[i]![j]!;
      for (let j = 0; j < colours.length; j++) solve[k]![j]! -= f * solve[i]![j]!;
    }
  }
  return (fitting = { colours, solve });
}

/** wayBack's own, used again: the square roots it is fitted to. */
let want: Float64Array | null = null;

/** The sum's numbers for a look, three (red, green, blue) a term. Fitted to square roots: even steps to the eye. */
export function wayBack(look: FrameLook): number[] {
  const { colours, solve } = fit();
  want ??= new Float64Array(colours.length * 3);
  for (let j = 0; j < colours.length; j++) {
    written(look, colours[j]!);
    for (let k = 0; k < 3; k++) want[j * 3 + k] = Math.sqrt(out3[k]!);
  }
  const out: number[] = [];
  for (const row of solve) {
    for (let k = 0; k < 3; k++) {
      let sum = 0;
      for (let j = 0; j < colours.length; j++) sum += want[j * 3 + k]! * row[j]!;
      out.push(sum);
    }
  }
  return out;
}

/** The sum itself, as the shader does it (tests). */
export function byTheWay(way: readonly number[], c: Rgb): Rgb {
  const t = terms(c);
  const w = [0, 1, 2].map((k) => Math.max(0, t.reduce((a, v, i) => a + v * way[i * 3 + k]!, 0)) ** 2);
  const cut = Math.min(1, Math.max(...c) / Math.max(...w, 1e-4));
  return w.map((v) => v * cut) as Rgb;
}

/** A change of the look smaller than this in every number isn't worth new numbers. */
const SAME = 0.002;

/** The way back of one scene, kept up with its frame. */
export class FrameWay {
  private held: FrameLook = NONE;
  /** The numbers, and how often they changed (0: the frame has no tone map, nothing to turn round). */
  way: number[] = new Array<number>(WAY_TERMS * 3).fill(0);
  version = 0;
  private made = 0;

  follow(look: FrameLook): this {
    if (!(look[0]! > 0)) {
      this.held = NONE;
      this.version = 0;
    } else if (look.some((v, i) => Math.abs(v - this.held[i]!) > SAME)) {
      this.held = look;
      this.way = wayBack(look);
      this.version = ++this.made;
    }
    return this;
  }
}

const ways = new WeakMap<Scene, FrameWay>();
/** The way back through a scene's frame as it is now. */
export function frameWay(scene: Scene): FrameWay {
  let w = ways.get(scene);
  if (!w) ways.set(scene, (w = new FrameWay()));
  return w.follow(frameOf(scene));
}
