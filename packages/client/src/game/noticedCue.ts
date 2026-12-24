import { reduceFlashing } from './reduceFlashing.ts';

/**
 * The noticed cue (owner, 2026-12-11; docs/BOTS.md "Noticing", "The noticed cue"): a small, calm eye at the screen's
 * edge pointing toward an enemy bot whose notice meter on you is filling (the match's PrivateState `nb`: the fullest
 * two), the eye opening with the meter. It goes when the meter drains or the bot has noticed you (then it is a fight).
 * Seizure-safe (CLAUDE.md Accessibility): no blinking or flicker; it fades in and out (about 0.4 s) and its brightness
 * eases toward the meter (never a jump), at low contrast; with Reduce flashing on, dimmer still and without the glow.
 * Options → HUD → "Noticed cue" (on by default).
 */
export interface NoticedEntry {
  /** Toward the bot (rad, 0 = straight ahead, + = right). */
  dir: number;
  /** Its meter on you (0..1, in tenths from the match). */
  level: number;
}

const MAX = 2;
/**
 * How far out from the centre the eyes sit (share of the half-width and half-height). The height's share keeps an eye
 * for a bot ahead below the score box at the top, not behind it.
 */
const RING_X = 0.42;
const RING_Y = 0.3;
/** Opacity at an empty and at a nearly full meter (and with Reduce flashing on). */
const MIN_ALPHA = 0.3;
const MAX_ALPHA = 0.7;
const CALM_MAX_ALPHA = 0.5;
/** How fast the shown level eases toward the meter (per second). */
const EASE = 3;
/** How fast an eye fades in and out (times EASE: about 0.4 s). */
const FADE = 2;

/** Where an eye sits for a bot that way (rad, 0 ahead, + right) on a w × h screen: on an ellipse near the edge. */
export function cueSpot(dir: number, w: number, h: number): { x: number; y: number } {
  return { x: w / 2 + Math.sin(dir) * w * RING_X, y: h / 2 - Math.cos(dir) * h * RING_Y };
}

/** An eye's opacity for a shown level (0..1): low contrast always, lower with Reduce flashing. */
export function cueAlpha(shown: number, calm: boolean): number {
  const top = calm ? CALM_MAX_ALPHA : MAX_ALPHA;
  return MIN_ALPHA + (top - MIN_ALPHA) * Math.max(0, Math.min(1, shown));
}

/** The shown level eased a frame (dt s) toward the meter: never a jump (seizure safety). */
export function easeShown(shown: number, level: number, dt: number): number {
  return shown + (level - shown) * Math.min(1, dt * EASE);
}

export class NoticedCue {
  private readonly root: HTMLDivElement;
  private readonly eyes: { el: HTMLDivElement; lid: SVGRectElement; shown: number; alpha: number }[] = [];

  constructor(parent: HTMLElement = document.body) {
    this.root = document.createElement('div');
    this.root.className = 'noticed-cue';
    this.root.setAttribute('data-testid', 'noticed-cue');
    Object.assign(this.root.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '12' });
    for (let i = 0; i < MAX; i++) {
      const el = document.createElement('div');
      el.className = 'noticed-eye';
      Object.assign(el.style, { position: 'absolute', width: '34px', height: '22px', marginLeft: '-17px', marginTop: '-11px', opacity: '0' });
      // An eye: the outline, the iris, and a lid (a dark band from the top) that lifts as the meter fills.
      el.innerHTML = '<svg viewBox="0 0 34 22" width="34" height="22" aria-hidden="true"><defs><clipPath id="nc-eye-' + i + '"><path d="M2 11 Q17 -3 32 11 Q17 25 2 11 Z"/></clipPath></defs><path d="M2 11 Q17 -3 32 11 Q17 25 2 11 Z" fill="rgba(20,24,30,0.55)" stroke="rgba(236,232,220,0.9)" stroke-width="1.6"/><g clip-path="url(#nc-eye-' + i + ')"><circle cx="17" cy="11" r="5.2" fill="rgba(236,214,150,0.9)"/><circle cx="17" cy="11" r="2.2" fill="rgba(20,24,30,0.9)"/><rect class="lid" x="0" y="0" width="34" height="22" fill="rgba(20,24,30,0.92)"/></g></svg>';
      this.root.appendChild(el);
      this.eyes.push({ el, lid: el.querySelector('rect.lid') as SVGRectElement, shown: 0, alpha: 0 });
    }
    parent.appendChild(this.root);
  }

  /** Each frame: the bots filling their meter on you now (fullest first; [] hides the cue), the frame's time step (s), and the size of your view (the first player's: it starts at the window's top left). */
  update(entries: readonly NoticedEntry[], dt: number, size = { w: window.innerWidth, h: window.innerHeight }): void {
    this.size = size;
    const { w, h } = size;
    const calm = reduceFlashing();
    for (let i = 0; i < MAX; i++) {
      const eye = this.eyes[i]!;
      const e = entries[i];
      if (!e) {
        // Fading out where it was (eased, as it came in).
        eye.alpha = easeShown(eye.alpha, 0, dt * FADE);
        eye.el.style.opacity = eye.alpha < 0.005 ? '0' : eye.alpha.toFixed(3);
        continue;
      }
      // Eased toward the meter: the eye opens smoothly, never jumps.
      eye.shown = easeShown(eye.shown, e.level, dt);
      const { x, y } = this.clear(cueSpot(e.dir, w, h), w);
      eye.el.style.left = `${x.toFixed(1)}px`;
      eye.el.style.top = `${y.toFixed(1)}px`;
      eye.alpha = easeShown(eye.alpha, cueAlpha(eye.shown, calm), dt * FADE);
      eye.el.style.opacity = eye.alpha.toFixed(3);
      eye.el.style.filter = calm ? 'none' : 'drop-shadow(0 0 3px rgba(236,214,150,0.35))';
      // The lid lifts from closed (meter empty) to open (meter full).
      eye.lid.setAttribute('height', (22 * (1 - eye.shown * 0.85)).toFixed(1));
    }
  }

  /** The minimap's box (screen px), read about once a second: an eye never sits behind it. */
  private mapBox: { left: number; right: number; top: number; bottom: number } | null = null;
  private mapBoxAge = Infinity;

  /** An eye's place moved out from behind the minimap (to its side nearer the middle), if it would fall there. */
  private clear(p: { x: number; y: number }, w: number): { x: number; y: number } {
    if (++this.mapBoxAge > 60) {
      this.mapBoxAge = 0;
      const r = document.getElementById('minimap')?.getBoundingClientRect();
      this.mapBox = r && r.width > 0 ? { left: r.left - 20, right: r.right + 20, top: r.top - 14, bottom: r.bottom + 14 } : null;
    }
    const b = this.mapBox;
    if (!b || p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom) return p;
    return { x: b.left > w / 2 ? b.left : b.right, y: p.y };
  }

  /** The view's size at the last update: the eyes' places are in it. */
  private size = { w: 0, h: 0 };
  private overlayCanvas: HTMLCanvasElement | null = null;

  /**
   * The cue as a picture over the whole view (the flicker check composites it onto its frames, as it does the HUD's
   * other overlays): each eye an outline and iris at its place and opacity, its lid as shown.
   */
  overlay(): { image: HTMLCanvasElement; opacity: number } {
    const w = this.size.w || window.innerWidth;
    const h = this.size.h || window.innerHeight;
    const c = (this.overlayCanvas ??= document.createElement('canvas'));
    if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, w, h);
    for (const eye of this.eyes) {
      const a = Number(eye.el.style.opacity || 0);
      if (a <= 0.002) continue;
      const x = parseFloat(eye.el.style.left) || 0;
      const y = parseFloat(eye.el.style.top) || 0;
      g.globalAlpha = a;
      g.fillStyle = 'rgba(20,24,30,0.55)';
      g.strokeStyle = 'rgba(236,232,220,0.9)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.ellipse(x, y, 15, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = 'rgba(236,214,150,0.9)';
      g.beginPath();
      g.arc(x, y, 5.2 * Math.min(1, 0.15 + eye.shown), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    return { image: c, opacity: 1 };
  }

  /** What it shows (tests): each eye's opacity target and shown level. */
  debug(): { opacity: number; shown: number }[] {
    return this.eyes.map((e) => ({ opacity: Number(e.el.style.opacity || 0), shown: e.shown }));
  }

  dispose(): void {
    this.root.remove();
  }
}
