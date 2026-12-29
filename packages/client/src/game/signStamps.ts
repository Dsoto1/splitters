/**
 * The letters a map draws in every picture (its objectives' signs, the seats' numbers, the N), drawn once and put down as
 * pictures. Setting a canvas's font, or writing on it, has the browser bring the whole page's styles up to date there and
 * then; the corner map did both for each sign in every picture, and the HUD's share of a picture was ten times as large
 * with signs as without (docs/coordination/2026-12-29-hud-sign). Off with `?perfoff=hudsign`.
 *
 * A sign glides, so its letters are kept at PHASES × PHASES places within a pixel and the nearest is put on whole pixels:
 * never blurred, and never more than an eighth of a pixel from where it would have been written.
 */

/** How a sign is written: its weight, size (px of the canvas), colour, outline, and whether its place is its middle or its left end. */
export interface SignStyle {
  weight: string;
  px: number;
  color: string;
  align: 'center' | 'left';
  outline?: { color: string; width: number };
}

const PHASES = 4;
/** Sheets kept: more than any match has on its maps at once (a base's, a point's and a seat's, in each team's colour). */
const KEPT = 24;

interface Sheet {
  canvas: HTMLCanvasElement;
  /** One picture's sides, and the letters' own place in it. */
  w: number;
  h: number;
  ax: number;
  ay: number;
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

  /** Puts `text` at (x, y), in the canvas's own pixels, whatever its transform. */
  put(g: CanvasRenderingContext2D, text: string, x: number, y: number, s: SignStyle): void {
    if (!text) return;
    const sheet = this.sheet(text, s);
    if (!sheet) return;
    const fx = Math.round(x * PHASES);
    const fy = Math.round(y * PHASES);
    const ix = Math.floor(fx / PHASES);
    const iy = Math.floor(fy / PHASES);
    const { w, h } = sheet;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(sheet.canvas, (fx - ix * PHASES) * w, (fy - iy * PHASES) * h, w, h, ix - sheet.ax, iy - sheet.ay, w, h);
    g.restore();
  }

  /** Lets go of every sheet (another map, or the canvas's pixels are another size now). */
  clear(): void {
    this.sheets.clear();
  }

  get size(): number {
    return this.sheets.size;
  }

  private sheet(text: string, s: SignStyle): Sheet | null {
    const key = `${text}|${s.weight}|${s.px}|${s.color}|${s.align}|${s.outline ? `${s.outline.color},${s.outline.width}` : ''}`;
    let sheet = this.sheets.get(key);
    if (sheet) return sheet;
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d');
    if (!g) return null;
    // (Room for the widest letter, its outline, and the part of a pixel it is moved by.)
    const edge = Math.ceil(s.px * 0.4 + (s.outline?.width ?? 0)) + 2;
    const wide = Math.ceil(s.px * 1.5 * [...text].length);
    const w = wide + edge * 2;
    const h = Math.ceil(s.px * 1.4) + edge * 2;
    sheet = { canvas, w, h, ax: s.align === 'center' ? Math.floor(w / 2) : edge, ay: Math.floor(h / 2) };
    canvas.width = w * PHASES;
    canvas.height = h * PHASES;
    for (let py = 0; py < PHASES; py++) {
      for (let px = 0; px < PHASES; px++) writeSign(g, text, px * w + sheet.ax + px / PHASES, py * h + sheet.ay + py / PHASES, s);
    }
    // The one kept longest goes (a match with ever new letters or colours).
    if (this.sheets.size >= KEPT) this.sheets.delete(this.sheets.keys().next().value!);
    this.sheets.set(key, sheet);
    return sheet;
  }
}
