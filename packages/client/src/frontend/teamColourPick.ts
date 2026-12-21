/**
 * Team colours from a free colour wheel (owner, 2026-12-14: Custom match teams (1), "a free wheel with a warning and a
 * nudge"): the wheel's maths (HSL), whether a team's colour is too close to another team's, and the nudge that moves
 * it the least way (hue and lightness, in OKLCH) to a colour far enough from every other team's.
 *
 * Closeness is CIEDE2000 (colourSim.ts) under normal vision, and also as the Colour vision setting sees it
 * (colourVision.ts; Red-green safe: protanopia and deuteranopia simulated; Tritanopia: tritanopia), so a colour that
 * reads apart to most players but not to the host with that setting is flagged too. Colours stay '#rrggbb'.
 */
import { deltaE2000, hexRgb, rgbHex, simulate, type Deficiency, type Rgb } from '../game/colourSim.ts';

export type Vision = 'default' | 'redgreen' | 'tritan';

/**
 * The picker's quick colours: the owner's team reference (2026-12-14; docs/reference/team-names-owner-2026-12-14.md),
 * named for their tooltips (the names are colour names here: team names are another part of the work).
 */
export const TEAM_WHEEL_PRESETS: readonly { name: string; color: string }[] = [
  { name: 'Tide', color: '#00b7ff' },
  { name: 'Ember', color: '#ff5a36' },
  { name: 'Havoc', color: '#a800ff' },
  { name: 'Frost', color: '#7fd6ff' },
  { name: 'Onyx', color: '#8a8a8a' },
  { name: 'Viper', color: '#7cff56' },
  { name: 'Rift', color: '#c084ff' },
  { name: 'Apex', color: '#ffd166' },
  { name: 'Echo', color: '#00e5ff' },
  { name: 'Volt', color: '#ffe600' },
  { name: 'Vortex', color: '#ff4d9e' },
  { name: 'Phantom', color: '#b3b3ff' },
  { name: 'Flint', color: '#d97945' },
  { name: 'Talon', color: '#e53935' },
  { name: 'Surge', color: '#00ffd1' },
  { name: 'Wraith', color: '#ffffff' },
  { name: 'Cinder', color: '#ff8c42' },
  { name: 'Stratus', color: '#4da3ff' },
  { name: 'Reign', color: '#d4af37' },
  { name: 'Rook', color: '#5e7fff' },
  // The two identities added for colour vision (RECUR-TEAMS-a option B, owner 2026-12-21).
  { name: 'Grove', color: '#00a569' },
  { name: 'Coral', color: '#ffa5b4' },
];

/**
 * Two team colours closer than this (CIEDE2000, normal vision) are flagged. Past about 20 two colours read apart at a
 * glance; 23 also catches the close pairs of the owner's team reference (docs/reference/team-names-owner-2026-12-14.md:
 * Echo and Surge at 22.4, Cinder and Talon at 22.7, Rift and Havoc at 20.5), and of the default palette only Embers
 * and Crimson (21.9, the 1st and 7th teams).
 */
export const CLOSE_NORMAL = 23;
/**
 * The same under a colour-vision simulation (the setting's): a dichromat's colours are squeezed together, so the bar is
 * lower; 12 still reads apart beside the team symbols (every safe pair of TEAM_SAFE_COLOURS' first two clears it).
 */
export const CLOSE_SIMULATED = 12;

/** The views a colour is checked in with a setting: normal vision always, then the setting's simulations. */
export function visionViews(v: Vision): readonly (Deficiency | null)[] {
  return v === 'redgreen' ? [null, 'deutan', 'protan'] : v === 'tritan' ? [null, 'tritan'] : [null];
}

/** The Colour vision setting as saved (Options writes the key; read here so the menu needn't load colourVision.ts). */
export function savedVision(): Vision {
  try {
    const v = localStorage.getItem('tiletrigger.colourVision');
    return v === 'redgreen' || v === 'tritan' ? v : 'default';
  } catch {
    return 'default';
  }
}

const threshold = (view: Deficiency | null): number => (view ? CLOSE_SIMULATED : CLOSE_NORMAL);

/** A team colour too close to another's: whose, in which view (null: normal vision), and how far apart (CIEDE2000). */
export interface Clash {
  team: number;
  other: number;
  view: Deficiency | null;
  delta: number;
}

/** '#rrggbb' or 'rrggbb' (any case) as '#rrggbb', else null. */
export function cleanHex(s: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(s.trim());
  return m ? `#${m[1]!.toLowerCase()}` : null;
}

/**
 * Team `i`'s worst clash with another team (the one furthest under its bar), or null when its colour reads apart from
 * every other team's in every view.
 */
export function colourClash(colors: readonly string[], i: number, vision: Vision = 'default'): Clash | null {
  const me = hexRgb(colors[i]!);
  let worst: Clash | null = null;
  let worstShort = 0;
  for (const view of visionViews(vision)) {
    const a = view ? simulate(me, view) : me;
    colors.forEach((c, j) => {
      if (j === i) return;
      const b = view ? simulate(hexRgb(c), view) : hexRgb(c);
      const delta = deltaE2000(a, b);
      const short = threshold(view) - delta;
      if (short > worstShort) {
        worstShort = short;
        worst = { team: i, other: j, view, delta };
      }
    });
  }
  return worst;
}

/** Every pair of teams whose colours clash, once each (the lower index first), worst first. */
export function colourClashes(colors: readonly string[], vision: Vision = 'default'): Clash[] {
  const out: Clash[] = [];
  // Pairwise: each pair checked in each view, the worst view kept.
  for (let i = 0; i < colors.length; i++)
    for (let j = i + 1; j < colors.length; j++) {
      const c = colourClash([colors[i]!, colors[j]!], 0, vision);
      if (c) out.push({ team: i, other: j, view: c.view, delta: c.delta });
    }
  return out.sort((a, b) => threshold(b.view) - b.delta - (threshold(a.view) - a.delta));
}

// ---- HSL (the wheel: hue round it, saturation out from the middle, lightness its own control) ----

export interface Hsl {
  /** 0..360 */
  h: number;
  /** 0..1 */
  s: number;
  /** 0..1 */
  l: number;
}

export function hexToHsl(hex: string): Hsl {
  const [r, g, b] = hexRgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: Math.min(1, s), l };
}

export function hslToHex({ h, s, l }: Hsl): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hh = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  const [r, g, b] = hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return rgbHex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
}

/**
 * A point on the wheel (x, y from its centre, `radius` its edge) as hue and saturation: hue 0 (red) at the top, going
 * round clockwise (as the wheel's conic gradient is drawn), saturation 0 in the middle, full at the edge and past it.
 */
export function wheelPoint(x: number, y: number, radius: number): { h: number; s: number } {
  const h = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
  return { h, s: Math.min(1, Math.hypot(x, y) / radius) };
}

/** Where a hue and saturation sit on the wheel, as fractions of its radius from the centre (x right, y down). */
export function wheelSpot(h: number, s: number): { x: number; y: number } {
  const a = (h * Math.PI) / 180;
  return { x: Math.sin(a) * s, y: -Math.cos(a) * s };
}

/** The wheel's background at lightness `l` (0..1): full-saturation hues round it, greying to the middle. */
export function wheelBackground(l: number): string {
  const L = Math.round(l * 100);
  const stops = Array.from({ length: 25 }, (_, k) => `hsl(${k * 15} 100% ${L}%)`).join(', ');
  return `radial-gradient(circle closest-side, hsl(0 0% ${L}%), hsl(0 0% ${L}% / 0)), conic-gradient(${stops})`;
}

// ---- OKLab / OKLCH (the nudge moves hue and lightness evenly to the eye) ----

const lin = (v: number): number => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const gam = (v: number): number => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

export function oklab(c: Rgb): Rgb {
  const [r, g, b] = [lin(c[0]), lin(c[1]), lin(c[2])];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** OKLab to linear sRGB (unclamped: out of 0..1 means outside the screen's colours). */
function oklabLinear([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

const inGamut = (c: Rgb): boolean => c.every((v) => v >= -1e-4 && v <= 1 + 1e-4);

/** OKLCH (L 0..1, chroma, hue in degrees) as 0..255 sRGB, the chroma brought in until it fits the screen. */
export function oklchRgb(L: number, C: number, h: number): Rgb {
  const a = (h * Math.PI) / 180;
  let c = C;
  let out = oklabLinear([L, c * Math.cos(a), c * Math.sin(a)]);
  if (!inGamut(out)) {
    let lo = 0;
    let hi = C;
    for (let k = 0; k < 14; k++) {
      c = (lo + hi) / 2;
      out = oklabLinear([L, c * Math.cos(a), c * Math.sin(a)]);
      if (inGamut(out)) lo = c;
      else hi = c;
    }
    out = oklabLinear([L, lo * Math.cos(a), lo * Math.sin(a)]);
  }
  return [gam(Math.max(0, Math.min(1, out[0]))), gam(Math.max(0, Math.min(1, out[1]))), gam(Math.max(0, Math.min(1, out[2])))];
}

/** How far under its hue's brightest a turned colour may sit before the nudge lifts it (OKLCH lightness). */
const CUSP_SLACK = 0.06;
const cusps = new Map<number, number>();
/** The lightness where a hue reaches its most colour in sRGB (yellow's is high, blue's low): OKLCH, by 5°. */
export function cuspL(h: number): number {
  const key = ((Math.round(h / 5) * 5) % 360 + 360) % 360;
  const known = cusps.get(key);
  if (known !== undefined) return known;
  let best = 0.5;
  let most = -1;
  for (let L = 0.3; L <= 0.99; L += 0.01) {
    const [, a, b] = oklab(oklchRgb(L, 0.4, key));
    const c = Math.hypot(a, b);
    if (c > most) {
      most = c;
      best = L;
    }
  }
  cusps.set(key, best);
  return best;
}

/**
 * The nudge: team `i`'s colour turned to one that reads apart from every other team's in every view the setting checks.
 * Hue first (owner, 2026-12-14: a bright orange should become another bright colour, not a dark mustard): the least
 * turn either way that clears every bar, keeping its lightness and colourfulness (OKLCH, so the steps look even), lifted
 * towards a hue's own brightest where that sits far above (orange to a bright yellow, not a dark mustard).
 * Only when no hue does: lightness alone (and a little more colour for a grey), the least change. Failing both (eight
 * teams under a strict setting can crowd the wheel), the turn and lightness closest to clearing them. Already clear:
 * the colour unchanged.
 */
export function nudgeColour(colors: readonly string[], i: number, vision: Vision = 'default'): string {
  const own = colors[i]!;
  if (!colourClash(colors, i, vision)) return own;
  const views = visionViews(vision);
  const others = colors.filter((_, j) => j !== i).map((c) => hexRgb(c));
  // The others as each view sees them, once.
  const seen = views.map((v) => others.map((c) => (v ? simulate(c, v) : c)));
  const ownRgb = hexRgb(own);
  const [L0, a0, b0] = oklab(ownRgb);
  const C0 = Math.hypot(a0, b0);
  const h0 = (Math.atan2(b0, a0) * 180) / Math.PI;
  const shortOf = (c: Rgb): number => {
    let sum = 0;
    views.forEach((v, k) => {
      const x = v ? simulate(c, v) : c;
      for (const o of seen[k]!) sum += Math.max(0, threshold(v) - deltaE2000(x, o));
    });
    return sum;
  };
  const at = (L: number, C: number, h: number): string => rgbHex(oklchRgb(L, C, h));
  const clears = (hex: string) => shortOf(hexRgb(hex)) < 1e-6;
  // 1. Hue: the least turn, either way, at its own lightness and colour (a grey has no hue to turn: it skips this). A hue
  // whose brightest sits well above that lightness (orange turned to yellow) is lifted to near it, or it reads as a
  // dark mustard; never darker.
  const lit = (h: number): number => Math.max(L0, cuspL(h) - CUSP_SLACK);
  // A turn the screen can't show in full colour (a pale yellow turned to orange comes out peach) counts only when no
  // turn keeps three quarters of it.
  const chroma = (hex: string): number => Math.hypot(...oklab(hexRgb(hex)).slice(1));
  let faded: string | null = null;
  if (C0 >= 0.04) {
    for (let dh = 5; dh <= 180; dh += 5) {
      const turned = [h0 + dh, h0 - dh].map((h) => at(lit(h), C0, h)).filter(clears);
      const full = turned.filter((x) => chroma(x) >= C0 * 0.75);
      if (full.length) return full.sort((x, y) => deltaE2000(ownRgb, hexRgb(x)) - deltaE2000(ownRgb, hexRgb(y)))[0]!;
      faded ??= turned[0] ?? null;
    }
    if (faded) return faded;
  }
  // 2. Lightness alone (a grey also tries a little colour at its own hue), the least change.
  const chromas = C0 < 0.06 ? [C0, 0.08, 0.14] : [C0];
  let light: { hex: string; moved: number } | null = null;
  for (const C of chromas)
    for (let dl = -0.32; dl <= 0.321; dl += 0.02) {
      const L = L0 + dl;
      if (L < 0.3 || L > 0.95) continue;
      const hex = at(L, C, h0);
      if (!clears(hex)) continue;
      const moved = deltaE2000(ownRgb, hexRgb(hex));
      if (!light || moved < light.moved) light = { hex, moved };
    }
  if (light) return light.hex;
  // 3. Nothing clears: hue and lightness together, closest to clearing, then the least move.
  let best: { hex: string; short: number; moved: number } | null = null;
  for (const C of chromas)
    for (let dh = -180; dh <= 180; dh += 5)
      for (let dl = -0.32; dl <= 0.321; dl += 0.02) {
        const L = L0 + dl;
        if (L < 0.3 || L > 0.95) continue;
        const hex = at(L, C, h0 + dh);
        const back = hexRgb(hex);
        const short = shortOf(back);
        if (best && short > best.short + 1e-6) continue;
        const moved = deltaE2000(ownRgb, back);
        if (!best || short < best.short - 1e-6 || moved < best.moved) best = { hex, short, moved };
      }
  return best?.hex ?? own;
}

/** "red-green", "tritanopia" (the warning names the vision it's about), or '' for normal vision. */
export function viewWords(view: Deficiency | null): string {
  return view === 'tritan' ? 'tritanopia' : view ? 'red-green colour vision' : '';
}
