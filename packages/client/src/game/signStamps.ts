/**
 * The letters a map draws in every picture (its objectives' signs, the seats' numbers, the N), drawn once and put down as
 * pictures. Setting a canvas's font, or writing on it, has the browser bring the whole page's styles up to date there and
 * then; the corner map did both for each sign in every picture, and the HUD's share of a picture was ten times as large
 * with signs as without (docs/coordination/2026-12-29-hud-sign). Off with `?perfoff=hudsign`.
 *
 * A sign glides. The browser itself puts a letter on quarter pixels sideways and on whole pixels up and down, counted from
 * the letter's left end and its base line. So its four places are kept side by side and the right one is put on whole
 * pixels: the same picture as written there, never blurred.
 */

/** How a sign is written: its weight, size, colour, outline, and whether its place is its middle or its left end. */
export interface SignStyle {
  weight: string;
  px: number;
  color: string;
  align: 'center' | 'left';
  outline?: { color: string; width: number };
}

/** A letter's places within a pixel, side by side. */
const PHASES = 4;
/** Sheets kept: more than any match has on its maps at once (a base's, a point's and a seat's, in each team's colour). */
const KEPT = 24;

interface Sheet {
  canvas: HTMLCanvasElement;
  /** One picture's sides, and the letters' left end and base line in it. */
  w: number;
  h: number;
  ax: number;
  ay: number;
  /** From the sign's place to its left end and its base line. */
  left: number;
  base: number;
}

/** Writes `text` at (x, y) with the canvas's own text. */
export function writeSign(g: CanvasRenderingContext2D, text: string, x: number, y: number, s: SignStyle): void {
  g.font = `${s.weight} ${s.px}px sans-serif`;
  g.textAlign = s.align;
  g.textBaseline = 'middle';
  if (s.outline) {
    g.strokeStyle = s.outline.color;
    g.lineWidth = s.outline.width;
    g.lineJoin = 'round';
    g.strokeText(text, x, y);
  }
  g.fillStyle = s.color;
  g.fillText(text, x, y);
}

export class SignStamps {
  private readonly sheets = new Map<string, Sheet>();

  /** Puts `text` at (x, y) of a map drawn at `k` of the canvas's pixels to its px, whatever the canvas's transform. */
  put(g: CanvasRenderingContext2D, text: string, x: number, y: number, s: SignStyle, k = 1): void {
    if (!text) return;
    x *= k;
    y *= k;
    // (An outline is drawn where it is, to any part of a pixel: such a sign stands still, and is kept for its own place.)
    const still = s.outline ? { x: x - Math.floor(x), y: y - Math.floor(y) } : null;
    const sheet = this.sheet(text, s, still, k);
    if (!sheet) return;
    const { w, h } = sheet;
    const quarter = still ? Math.floor(x) * PHASES : Math.round((x + sheet.left) * PHASES);
    const ix = Math.floor(quarter / PHASES);
    const iy = still ? Math.floor(y) : Math.round(y + sheet.base);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(sheet.canvas, (quarter - ix * PHASES) * w, 0, w, h, ix - sheet.ax, iy - sheet.ay, w, h);
    g.restore();
  }

  /** Lets go of every sheet (another map, or the canvas's pixels are another size now). */
  clear(): void {
    this.sheets.clear();
  }

  get size(): number {
    return this.sheets.size;
  }

  private sheet(text: string, s: SignStyle, still: { x: number; y: number } | null, k: number): Sheet | null {
    const key = `${text}|${s.weight}|${s.px}|${s.color}|${s.align}|${k}|${s.outline && still ? `${s.outline.color},${s.outline.width},${still.x},${still.y}` : ''}`;
    let sheet = this.sheets.get(key);
    if (sheet) return sheet;
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d');
    if (!g) return null;
    g.font = `${s.weight} ${s.px}px sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const m = g.measureText(text);
    g.textBaseline = 'middle';
    const base = m.actualBoundingBoxAscent - g.measureText(text).actualBoundingBoxAscent;
    // (Room for a letter that leans out of its width, and for its outline.)
    const edge = Math.ceil((s.px * 0.5 + (s.outline?.width ?? 0)) * k) + 2;
    const w = Math.ceil(m.width * k) + edge * 2;
    const h = Math.ceil(s.px * 1.5 * k) + edge * 2;
    sheet = { canvas, w, h, ax: edge, ay: edge + Math.ceil(s.px * k), left: s.align === 'center' ? (-m.width / 2) * k : 0, base: base * k };
    canvas.width = still ? w : w * PHASES;
    canvas.height = h;
    // (Measured and written at the map's own px: a font's measures are rounded, so twice the size is not twice them.)
    g.scale(k, k);
    if (still) writeSign(g, text, (sheet.ax + still.x) / k, (sheet.ay + still.y) / k, s);
    else {
      // (Setting its size emptied it, its font too.)
      g.font = `${s.weight} ${s.px}px sans-serif`;
      g.fillStyle = s.color;
      for (let q = 0; q < PHASES; q++) g.fillText(text, (q * w + sheet.ax + q / PHASES) / k, sheet.ay / k);
    }
    // The one kept longest goes (a match with ever new letters or colours).
    if (this.sheets.size >= KEPT) this.sheets.delete(this.sheets.keys().next().value!);
    this.sheets.set(key, sheet);
    return sheet;
  }
}
