import { buildMapGeometry, type MapDocument, type WorldBox } from '@tiletrigger/shared';
import { drawTeamSymbol } from './teamSymbols.ts';
import { buriedTiles, drawBuriedPassages, drawTerrainPlan, fillBox } from '../frontend/mapPlan.ts';

/** Pixels per metre on the minimap's backing image. */
const PX_PER_M = 5;
/** Metres from the centre to the minimap's edge. */
const RANGE_M = 26;
/**
 * Screen pixels a dot or team symbol reaches from its point, with a margin (the ringed squadmate dot is 5.5 px plus its
 * ring, a team symbol 5.5 px): a dot further than this outside the corner's circle draws nothing there (HU06).
 */
const DOT_REACH_PX = 8;

/**
 * Whether a blip can show in the corner view of `size` pixels centred on (x, z): an objective always (held at the rim
 * when far), any other dot unless it lies wholly outside the circle (HU06: such dots neither key a redraw nor draw).
 */
export function inCorner(b: MinimapBlip, x: number, z: number, size: number): boolean {
  if (b.label !== undefined) return true;
  const r = size / 2;
  const pxPerM = r / RANGE_M;
  return Math.hypot(b.x - x, b.z - z) * pxPerM <= r - 1 + DOT_REACH_PX;
}

/** A player drawn as an arrow on the whole map: you, or each player on this screen (split screen's shared panel). */
export interface MapArrow {
  x: number;
  z: number;
  yaw: number;
  color: string;
  /** Their seat's number, beside the arrow. */
  label?: string;
}

export interface MinimapBlip {
  x: number;
  z: number;
  color: string;
  /** An objective: drawn as a square with its label, and held at the rim (pointing the way) when out of range. */
  label?: string;
  /** Your squadmates (Fireteams): a bigger dot, ringed in the HUD's dark, apart from the rest of the team. */
  ring?: boolean;
  /** A player on a team: drawn as their team's symbol (teamSymbols.ts) instead of a dot, upright whichever way you face. */
  sym?: number;
}

/** The minimap's ring for one player, and for three and four. */
export const RING = 'rgba(0, 209, 255, 0.55)';

/**
 * Circular, player-centred minimap (reference board: top left of the HUD).
 * The map's ground floor is drawn once from its real geometry; each frame the
 * view is rotated so your facing points up, with you as an arrow and
 * teammates (and objectives) as dots.
 */
export class Minimap {
  private plan: HTMLCanvasElement | null = null;
  /** The plan as an image bitmap once made (immutable, kept on the GPU: drawing it is a texture draw, not a copy). */
  private planImage: ImageBitmap | null = null;
  /** What the last draw showed (redrawn only when it would differ). */
  private last = '';
  /** The same for each whole-map canvas (drawWhole: the M map, split screen's shared panel). */
  private lastWhole = new WeakMap<HTMLCanvasElement, string>();
  private origin = { x: 0, z: 0, h: 0 };
  /** The play area, in world metres: what the whole-map view fits (setMap). */
  private focus = { x0: 0, z0: 0, x1: 1, z1: 1 };
  private readonly g: CanvasRenderingContext2D | null;
  /** The ring's colour (two players on one screen: each their own, seatPlayer.ts; the arrow stays cyan, clear of an orange team's). */
  ring = RING;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d');
  }

  setMap(map: MapDocument): void {
    const boxes = buildMapGeometry(map);
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const b of boxes) {
      x0 = Math.min(x0, b.min[0]);
      z0 = Math.min(z0, b.min[2]);
      x1 = Math.max(x1, b.max[0]);
      z1 = Math.max(z1, b.max[2]);
    }
    const plan = document.createElement('canvas');
    plan.width = Math.ceil((x1 - x0) * PX_PER_M);
    plan.height = Math.ceil((z1 - z0) * PX_PER_M);
    const g = plan.getContext('2d')!;
    const h = plan.height;
    const px = (x: number) => (x - x0) * PX_PER_M;
    const py = (z: number) => h - (z - z0) * PX_PER_M;
    if (map.terrain) {
      g.globalAlpha = 0.85;
      drawTerrainPlan(g, map.terrain, px, py, PX_PER_M);
      g.globalAlpha = 1;
    }
    // (Buried tunnels: dashed passages over the ground, not floors and walls: frontend/mapPlan.ts.)
    const buried = buriedTiles(map);
    const seen = (b: WorldBox) => !buried.has(b.sourceId);
    g.fillStyle = 'rgba(42, 58, 85, 0.95)';
    for (const b of boxes) if (b.kind === 'floor' && b.max[1] < 1 && seen(b)) fillBox(g, b, px, py);
    g.fillStyle = 'rgba(138, 106, 63, 0.9)';
    for (const b of boxes) if ((b.kind === 'solid' || b.kind === 'prop') && b.min[1] < 1 && seen(b)) fillBox(g, b, px, py);
    g.fillStyle = '#9fb6d8';
    for (const b of boxes) if (b.kind === 'wall' && b.min[1] < 1 && seen(b)) fillBox(g, b, px, py);
    drawBuriedPassages(g, map, px, py, Math.max(1, PX_PER_M * 0.25));
    this.plan = plan;
    this.planImage?.close();
    this.planImage = null;
    this.last = '';
    this.lastWhole = new WeakMap();
    this.origin = { x: x0, z: z0, h };
    // The whole-map view shows where the match is played (spawns, objectives, pickups, vehicles, with a margin), not
    // the scenery round it: a map's terrain can run far past its play area (Sandgate's is five times as wide).
    let [fx0, fz0, fx1, fz1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const e of map.entities) {
      if (e.kind !== 'spawn' && e.kind !== 'flag' && e.kind !== 'hill' && e.kind !== 'pickup' && e.kind !== 'mount') continue;
      fx0 = Math.min(fx0, e.position[0]);
      fz0 = Math.min(fz0, e.position[2]);
      fx1 = Math.max(fx1, e.position[0]);
      fz1 = Math.max(fz1, e.position[2]);
    }
    const pad = 16;
    this.focus = fx1 > fx0 && fz1 > fz0 ? { x0: Math.max(x0, fx0 - pad), z0: Math.max(z0, fz0 - pad), x1: Math.min(x1, fx1 + pad), z1: Math.min(z1, fz1 + pad) } : { x0, z0, x1, z1 };
    // A big open map's plan is a couple of million pixels (Shingle Point 1,210 × 1,470): drawn from a bitmap.
    if (typeof createImageBitmap === 'function') {
      void createImageBitmap(plan).then(
        (bmp) => {
          if (this.plan === plan) {
            this.planImage = bmp;
            this.last = '';
            this.lastWhole = new WeakMap();
          } else bmp.close();
        },
        () => undefined,
      );
    }
  }

  /**
   * The whole map at once on a larger canvas (M in a match): north up, the plan fitted to the canvas, you as an arrow
   * turned the way you face, teammates as dots and objectives as labelled squares where they are.
   */
  drawWhole(canvas: HTMLCanvasElement, x: number, z: number, yaw: number, blips: readonly MinimapBlip[]): void {
    this.drawArrows(canvas, [{ x, z, yaw, color: '#00d1ff' }], blips);
  }

  /** The whole map with several arrows (split screen's shared panel: each player on this screen in their seat's colour). */
  drawArrows(canvas: HTMLCanvasElement, arrows: readonly MapArrow[], blips: readonly MinimapBlip[]): void {
    const g = canvas.getContext('2d');
    const src = this.planImage ?? this.plan;
    if (!g || !src) return;
    let key = `${canvas.width}x${canvas.height}`;
    for (const a of arrows) key += `,${Math.round(a.x)},${Math.round(a.z)},${Math.round(a.yaw * 20)},${a.color}`;
    for (const b of blips) key += `|${Math.round(b.x)},${Math.round(b.z)},${b.color},${b.label ?? ''},${b.sym ?? ''}`;
    if (key === this.lastWhole.get(canvas)) return;
    this.lastWhole.set(canvas, key);
    const pad = 14;
    // The play area's rectangle on the plan (plan pixels; z runs up the plan), fitted to the canvas.
    const f = this.focus;
    const sx = (f.x0 - this.origin.x) * PX_PER_M;
    const sy = this.origin.h - (f.z1 - this.origin.z) * PX_PER_M;
    const sw = (f.x1 - f.x0) * PX_PER_M;
    const sh = (f.z1 - f.z0) * PX_PER_M;
    const scale = Math.min((canvas.width - pad * 2) / sw, (canvas.height - pad * 2) / sh);
    const ox = (canvas.width - sw * scale) / 2 - sx * scale;
    const oy = (canvas.height - sh * scale) / 2 - sy * scale;
    const at = (wx: number, wz: number) => [ox + (wx - this.origin.x) * PX_PER_M * scale, oy + (this.origin.h - (wz - this.origin.z) * PX_PER_M) * scale] as const;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = 'rgba(11, 15, 26, 0.88)';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.imageSmoothingEnabled = true;
    g.save();
    g.beginPath();
    g.rect(pad / 2, pad / 2, canvas.width - pad, canvas.height - pad);
    g.clip();
    g.drawImage(src, ox, oy, src.width * scale, src.height * scale);
    g.restore();
    for (const b of blips) {
      const [bx, by] = at(b.x, b.z);
      g.fillStyle = b.color;
      if (b.label !== undefined) {
        g.fillRect(bx - 9, by - 9, 18, 18);
        g.fillStyle = '#0b0f1a';
        g.font = 'bold 11px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(b.label.slice(0, 2), bx, by + 0.5);
        continue;
      }
      if (b.sym !== undefined && b.sym >= 0 && !b.ring) {
        drawTeamSymbol(g, b.sym, bx, by, 5.5);
        continue;
      }
      g.beginPath();
      g.arc(bx, by, b.ring ? 6 : 4.5, 0, Math.PI * 2);
      g.fill();
      if (b.ring) {
        g.strokeStyle = '#0b0f1a';
        g.lineWidth = 2;
        g.stroke();
      }
    }
    // You (or each player on this screen): the arrow, turned the way they face (yaw 0 looks along +Z, up the plan).
    for (const a of arrows) {
      const [mx, my] = at(a.x, a.z);
      g.save();
      g.translate(mx, my);
      g.rotate(a.yaw);
      g.fillStyle = a.color;
      g.strokeStyle = '#0b0f1a';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, -11);
      g.lineTo(7, 8);
      g.lineTo(0, 4);
      g.lineTo(-7, 8);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
      if (a.label) {
        g.font = 'bold 13px sans-serif';
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.lineWidth = 3;
        g.strokeStyle = '#0b0f1a';
        g.strokeText(a.label, mx + 11, my - 9);
        g.fillStyle = a.color;
        g.fillText(a.label, mx + 11, my - 9);
      }
    }
  }

  /** Shown in the corner, or hidden (a quarter view starts without it: mapToggle.ts); nothing is drawn while hidden. */
  get shown(): boolean {
    return !this.canvas.hidden;
  }
  show(on: boolean): void {
    this.canvas.hidden = !on;
    // (Drawn afresh when it comes back.)
    if (!on) this.last = '';
  }

  update(x: number, z: number, yaw: number, blips: readonly MinimapBlip[]): void {
    const g = this.g;
    if (!g || !this.plan || this.canvas.hidden) return;
    // Nothing moved by a pixel (you stood still, so did the dots): the canvas already shows it.
    // (Dots wholly outside the circle draw nothing: left out of the key and the drawing, HU06.)
    const size = this.canvas.width;
    const shown = blips.filter((b) => inCorner(b, x, z, size));
    let key = `${Math.round(x * PX_PER_M)},${Math.round(z * PX_PER_M)},${Math.round(yaw * 200)}`;
    for (const b of shown) key += `|${Math.round(b.x * 2)},${Math.round(b.z * 2)},${b.color},${b.label ?? ''},${b.ring ? 1 : 0},${b.sym ?? ''}`;
    if (key === this.last) return;
    this.last = key;
    const r = size / 2;
    const scale = r / (RANGE_M * PX_PER_M);
    const toPlan = (wx: number, wz: number) => [(wx - this.origin.x) * PX_PER_M, this.origin.h - (wz - this.origin.z) * PX_PER_M] as const;
    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath();
    g.arc(r, r, r - 1, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = 'rgba(11, 15, 26, 0.82)';
    g.fillRect(0, 0, size, size);
    g.translate(r, r);
    g.rotate(-yaw);
    g.scale(scale, scale);
    const [px, py] = toPlan(x, z);
    g.translate(-px, -py);
    // Only the plan round you (the view's circle, turned any way), not the whole map's picture with a clip over it.
    const src = this.planImage ?? this.plan;
    const reach = Math.ceil(RANGE_M * PX_PER_M * Math.SQRT2) + 2;
    const sx = Math.max(0, Math.floor(px - reach));
    const sy = Math.max(0, Math.floor(py - reach));
    const sw = Math.min(src.width, Math.ceil(px + reach)) - sx;
    const sh = Math.min(src.height, Math.ceil(py + reach)) - sy;
    if (sw > 0 && sh > 0) g.drawImage(src, sx, sy, sw, sh, sx, sy, sw, sh);
    for (const b of shown) {
      if (b.label !== undefined) continue;
      const [bx, by] = toPlan(b.x, b.z);
      g.fillStyle = b.color;
      if (b.sym !== undefined && b.sym >= 0 && !b.ring) {
        // Upright on screen: turned back by the view's turn.
        g.save();
        g.translate(bx, by);
        g.rotate(yaw);
        drawTeamSymbol(g, b.sym, 0, 0, 5.5 / scale);
        g.restore();
        continue;
      }
      g.beginPath();
      g.arc(bx, by, (b.ring ? 5.5 : 4.5) / scale, 0, Math.PI * 2);
      g.fill();
      if (b.ring) {
        g.strokeStyle = '#0b0f1a';
        g.lineWidth = 2 / scale;
        g.stroke();
      }
    }
    g.restore();
    // Objectives: a labelled square where they are, or on the rim the way they lie when further off.
    for (const b of shown) {
      if (b.label === undefined) continue;
      const dx = b.x - x;
      const dz = b.z - z;
      // The view turns with you (facing up): a point ahead is up the canvas.
      const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      const px = PX_PER_M * scale;
      let sx = right * px;
      let sy = -ahead * px;
      const d = Math.hypot(sx, sy);
      const rim = r - 10;
      if (d > rim) {
        sx = (sx / d) * rim;
        sy = (sy / d) * rim;
      }
      g.fillStyle = b.color;
      g.fillRect(r + sx - 7, r + sy - 7, 14, 14);
      g.fillStyle = '#0b0f1a';
      g.font = 'bold 9px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(b.label.slice(0, 2), r + sx, r + sy + 0.5);
    }
    // You: an arrow pointing up (the view turns with you).
    g.fillStyle = '#00d1ff';
    g.beginPath();
    g.moveTo(r, r - 9);
    g.lineTo(r + 6, r + 7);
    g.lineTo(r, r + 3);
    g.lineTo(r - 6, r + 7);
    g.closePath();
    g.fill();
    g.strokeStyle = this.ring;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(r, r, r - 1.5, 0, Math.PI * 2);
    g.stroke();
  }
}
