import type { GraphicsQuality } from './graphicsSettings.ts';
import { ease } from './reduceFlashing.ts';
import { eyeDistance, eyeOf, inTurn, type Eyes } from './viewSeats.ts';

/**
 * Muzzle flashes and explosions light the world (docs/LOOK.md, "Light from shots and blasts"; Look pass 1 item 4): the
 * plan of a few short-lived lamps, apart from Babylon (game/flashLights.ts puts it on the map's clustered lights).
 *
 * Every shot near the camera and every blast is a *source*: a point with a level that rises and dies away. Each frame
 * the nearest sources (up to the graphics tier's cap, and the room the light mask has) get a lamp; the rest light
 * nothing. With Reduce flashing on, a source never jumps: it eases up over a quarter of a second and down over half a
 * second, held up while shots keep coming (a gun firing is one steady warm glow, never a strobe at its rate of fire),
 * dimmer; a lamp that loses its source fades out where it is before it lights another.
 */
export const FLASH_LIGHT = {
  /** Lamps at once, by graphics tier (Low on a phone draws no lamp light at all: clusteredLights.ts dropLamps). */
  pool: { low: 2, medium: 4, high: 8 } as Record<GraphicsQuality, number>,
  /** No lamp for a source further than this from the camera (m). */
  range: 45,
  /** A shot: warm, small, gone in a few hundredths of a second. */
  muzzle: { color: '#ffb36b', intensity: 2.4, reach: 6, decay: 0.045 },
  /** A blast: brighter and further, its reach grown with the blast's radius, dying over half a second or so. */
  blast: { color: '#ff9442', intensity: 7, reach: 5, perRadius: 1.6, rise: 0.03, life: 0.42, perRadiusLife: 0.03 },
  /** Reduce flashing: how much of the brightness, and the eased level (per second up and down; held up `hold` s). */
  calm: { muzzle: 0.4, blast: 0.45, rise: 4, fall: 2, hold: { muzzle: 0.12, blast: 0.3 }, lampRise: 4, lampFall: 2.5 },
} as const;

export type FlashKind = 'muzzle' | 'blast';

export interface FlashSource {
  key: string;
  kind: FlashKind;
  x: number;
  y: number;
  z: number;
  /** 0..1: how strong this one is (a suppressor's small flash, a blast dimmed near the camera with Reduce flashing). */
  gain: number;
  /** Lamp reach (m). */
  reach: number;
  /** Seconds (page time) of its last pulse. */
  at: number;
  /** Its life (s), for a blast. */
  life: number;
  /** 0..1 now. */
  level: number;
}

export interface FlashLamp {
  /** The source it lights, or null (fading out where it was, or idle). */
  source: string | null;
  /** Brightness now, 0..1 of the source's peak (times its kind's intensity and gain: `out`). */
  out: number;
  /** Its brightness in light units now (what the lamp's intensity is set to). */
  intensity: number;
  x: number;
  y: number;
  z: number;
  reach: number;
  kind: FlashKind;
}

/** The level a source has `t` s after its last pulse, Reduce flashing off: a shot's quick fall, a blast's flare and fade. */
export function sharpLevel(kind: FlashKind, t: number, life: number): number {
  if (t < 0) return 0;
  if (kind === 'muzzle') return Math.exp(-t / FLASH_LIGHT.muzzle.decay);
  const rise = FLASH_LIGHT.blast.rise;
  if (t < rise) return t / rise;
  const f = (t - rise) / Math.max(0.05, life - rise);
  return f >= 1 ? 0 : (1 - f) * (1 - f);
}

/** The lamps a frame may light: the tier's cap within the mask's room. */
export function lampsWanted(quality: GraphicsQuality, room: number): number {
  return Math.max(0, Math.min(FLASH_LIGHT.pool[quality], Math.floor(room)));
}

/**
 * Lamps the map's clustered light mask has room for beyond its own lamps and `reserve` others (the fire's): the
 * mask was laid out for those (clusteredLights.ts lightMaskPlan); more than fit its texture and every lamp goes out.
 */
export function maskRoom(mask: { lamps: number; perLayer: number; verticalTiles: number; maxTexture: number } | null | undefined, reserve: number): number {
  if (!mask || mask.perLayer <= 0 || mask.verticalTiles <= 0) return 0;
  const layers = Math.floor(mask.maxTexture / mask.verticalTiles);
  return Math.max(0, layers * mask.perLayer - mask.lamps - reserve);
}

/** The sources, their levels, and the lamps they get each frame (no Babylon here: tests drive it). */
export class FlashLightPlan {
  readonly sources = new Map<string, FlashSource>();
  readonly lamps: FlashLamp[] = [];
  private blasts = 0;

  /** A shot from `key` (a player's gun) at a point, `gain` 0..1. */
  muzzle(key: string, x: number, y: number, z: number, now: number, gain = 1): void {
    if (gain <= 0) return;
    const s = this.sources.get(key);
    if (s) {
      s.x = x;
      s.y = y;
      s.z = z;
      s.at = now;
      s.gain = gain;
      return;
    }
    this.sources.set(key, { key, kind: 'muzzle', x, y, z, gain, reach: FLASH_LIGHT.muzzle.reach, at: now, life: 0, level: 0 });
  }

  /** A blast of `radius` m at a point, `gain` 0..1. */
  blast(x: number, y: number, z: number, radius: number, now: number, gain = 1): void {
    if (gain <= 0) return;
    const b = FLASH_LIGHT.blast;
    const key = `blast${this.blasts++}`;
    this.sources.set(key, { key, kind: 'blast', x, y, z, gain, reach: b.reach + b.perRadius * radius, at: now, life: b.life + b.perRadiusLife * radius, level: 0 });
  }

  /** Forget everything (a new match). */
  clear(): void {
    this.sources.clear();
    for (const l of this.lamps) {
      l.source = null;
      l.out = 0;
      l.intensity = 0;
    }
  }

  /**
   * One frame: levels moved on, the nearest sources to the camera given lamps (`cap` of them at most, the pool kept at
   * `cap` lamps at least), each lamp's brightness. Returns how many lamps light something.
   */
  update(cam: Eyes, now: number, dt: number, cap: number, calm: boolean): number {
    const c = FLASH_LIGHT.calm;
    for (const s of this.sources.values()) {
      const t = now - s.at;
      if (calm) {
        // Held up while it keeps being pulsed (and a blast for its hold), eased up and down: no frame jumps.
        const hold = s.kind === 'muzzle' ? c.hold.muzzle : Math.max(c.hold.blast, s.life * 0.5);
        s.level = ease(s.level, t < hold ? 1 : 0, dt, c.rise, c.fall);
      } else s.level = sharpLevel(s.kind, t, s.life);
      // Gone: well past its pulse and dark.
      const over = s.kind === 'muzzle' ? t > 0.1 : t > s.life;
      if (over && s.level < 0.002) this.sources.delete(s.key);
    }
    while (this.lamps.length < cap) this.lamps.push({ source: null, out: 0, intensity: 0, x: 0, y: -1000, z: 0, reach: 1, kind: 'muzzle' });
    // The nearest lit sources within range, up to `cap`.
    const range2 = FLASH_LIGHT.range * FLASH_LIGHT.range;
    const near: { s: FlashSource; d: number }[] = [];
    for (const s of this.sources.values()) {
      if (s.level <= 0.002) continue;
      const d = eyeDistance(cam, s) ** 2;
      if (d <= range2) near.push({ s, d });
    }
    near.sort((a, b) => a.d - b.d);
    const chosen = new Set(inTurn(near, (n) => eyeOf(cam, n.s)).slice(0, cap).map((n) => n.s.key));
    // A lamp whose source went (or fell out of the nearest) lets it go and fades where it is.
    for (const l of this.lamps) if (l.source && !chosen.has(l.source)) l.source = null;
    for (const key of chosen) {
      if (this.lamps.some((l) => l.source === key)) continue;
      // A free lamp within the cap: with Reduce flashing only one already dark (no light jumping across the room).
      let best: FlashLamp | null = null;
      for (let i = 0; i < Math.min(cap, this.lamps.length); i++) {
        const l = this.lamps[i]!;
        if (l.source || (calm && l.out > 0.05)) continue;
        if (!best || l.out < best.out) best = l;
      }
      if (!best) continue;
      best.source = key;
      if (calm) best.out = Math.min(best.out, 0.05);
    }
    let lit = 0;
    for (let i = 0; i < this.lamps.length; i++) {
      const l = this.lamps[i]!;
      const s = l.source ? this.sources.get(l.source) : undefined;
      if (s) {
        l.x = s.x;
        l.y = s.y;
        l.z = s.z;
        l.reach = s.reach;
        l.kind = s.kind;
      }
      const want = s && i < cap ? s.level : 0;
      l.out = calm ? ease(l.out, want, dt, c.lampRise, c.lampFall) : want;
      const peak = s ? s.gain : 1;
      const k = l.kind === 'muzzle' ? FLASH_LIGHT.muzzle.intensity * (calm ? c.muzzle : 1) : FLASH_LIGHT.blast.intensity * (calm ? c.blast : 1);
      if (s) l.intensity = k * peak * l.out;
      else l.intensity = calm ? Math.min(l.intensity, k * l.out) : 0;
      if (l.intensity < 0.001) {
        l.intensity = 0;
        if (!s) l.out = 0;
      } else lit++;
    }
    return lit;
  }
}
