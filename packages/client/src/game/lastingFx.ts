import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Vec3 } from '@tiletrigger/shared';
import type { GodotVfx, VfxHandle } from './godotVfx.ts';
import { lastingFx } from './fxMap.ts';
import { eyeDistance, eyeOf, inTurn, type Eyes } from './viewSeats.ts';

/** How a lasting effect is placed this frame. */
export interface LastingPlace {
  /** Times the map's scale (content/vfx.json map.lasting). */
  size?: number;
  /** Strength 0..1 (fading in or out with what it shows). */
  level?: number;
  /** Turned so its up follows this. */
  up?: Vec3;
  /** Held still, without its particles (Reduce flashing's steady glow; GodotVfx `steady`). Changing it starts the effect again. */
  steady?: boolean;
  /** Slowed to this share of its speed (Reduce flashing's calm for an aura of particles; GodotVfx `slow`). Changing it starts the effect again. */
  slow?: number;
  /** Turned about its up by this much (radians): the way a portal faces. */
  yaw?: number;
  /** Recoloured (#rrggbb; GodotVfx `tint`): a portal pair's colour. Changing it starts the effect again. */
  tint?: string;
  /** These parts stretched along their Y (GodotVfx `stretch`): a portal's swirl fitted to its frame. Read when the effect starts. */
  stretch?: { nodes: readonly string[]; by: number };
  /** Its particles start as if it had been running a while (GodotVfx `prefill`). Read when the effect starts. */
  prefill?: boolean;
  /** Its particles stay where they were born as it moves (GodotVfx `trail`): a trail of flame. Read when the effect starts. */
  trail?: boolean;
  /** Not drawn further than this from the camera (metres; never past RANGE). */
  range?: number;
  /**
   * Another effect of the key's pack in place of the key's own (its scale, skip and tier stay the key's): a portal's
   * shape and look (the pack's `keep`). Changing it starts the effect again.
   */
  effect?: string;
  /** How far open, 0..1 (GodotVfx setOpen): a portal shutting and opening again as someone steps through. */
  open?: number;
}

interface Want {
  id: string;
  key: string;
  at: Vec3;
  place: LastingPlace;
  seen: number;
}

/**
 * A request not repeated for this long is dropped (owners that update at snapshot rate, not every frame), unless it
 * was made since the last update: on a page drawing fewer than three frames a second, an owner that asks after the
 * frame's update (pickups) was dropped and started again every frame, its effect never past fading in.
 */
const KEEP_MS = 300;
/** Lasting effects further than this from the camera aren't drawn (their plain look stands in). */
const RANGE = 70;
/** Pickup glows count as this much further off when places are handed out. */
const LOOT_FAR = 2.5;
/** Within this of the camera an effect counts as in view wherever it is (it may be round you, or a step off). */
const NEAR = 4;
/** An effect's reach for the view test, metres per unit of its `size`. */
const VIEW_RADIUS = 2;
/**
 * The order places are handed out in, by tier (0 the effects of the moment, 1 fixtures, 2 decoration): everything in
 * view first, by tier; then everything out of view, by tier. Nothing the camera can't see takes a place from
 * something it can (on Low, Pantry Raid's oven burners behind you held the pads' and the pickups' places).
 */
const RANK_IN_VIEW = [0, 1, 2] as const;
const RANK_OUT_OF_VIEW = [3, 4, 5] as const;
/**
 * A drawn effect keeps its place until another is this much nearer (HOLD), and counts as in view for VIEW_HOLD ms after
 * it left the view: without it two effects about as far off, or one at the edge of the view, traded the last place back
 * and forth as the camera moved, each stopping (its smoke column gone in a quarter second) and starting again from
 * nothing, which read as smoke stuttering and popping.
 */
const HOLD = 0.8;
const VIEW_HOLD = 1500;
/** Pickup glows take at most this share of the lasting effects the graphics quality allows (low 2, medium 5, high 8). */
const LOOT_SHARE = 0.5;
/**
 * Effects on patches of ground (`ground` in content/vfx.json: a goo puddle, a toxic area) take at most this share of the
 * places together (low 2, medium 5, high 8): ten Goo Guns' puddles never take a fire's, a cloud's or an aura's place.
 * The zones left without one keep their plain look (the splat, the cloud).
 */
export const GROUND_SHARE = 0.5;

/**
 * Lasting pack effects for things that burn, glow or crackle while they last (content/vfx.json map.lasting):
 * owners ask every frame (`want`) for an effect at a spot, by an id of their own; `update` draws the nearest of
 * them, as many as the graphics quality lets GodotVfx run at once, and stops the rest (their owners' plain look
 * stands in: `drawn` says which). Pooled by id: an effect is started once and moved, not remade each frame.
 */
export class LastingFx {
  private readonly wants = new Map<string, Want>();
  private readonly live = new Map<string, { h: VfxHandle; fx: string; effect: string; steady: boolean; tint: string; slow: number }>();

  /** When `update` last ran (ms). */
  private updated = 0;
  /** When each drawn effect was last in view (ms): VIEW_HOLD. */
  private readonly inViewAt = new Map<string, number>();
  /** Effects drawn before: one coming back (after losing its place) starts prefilled, already burning or smoking. */
  private readonly before = new Set<string>();
  /** Asked for since the last `update`, not drawn yet: whether it gets a place isn't known until then (`pending`). */
  private readonly fresh = new Set<string>();

  constructor(private readonly vfx: GodotVfx) {}

  /** Ask for the effect `key` (`fire.zone` …) under `id` (one per thing) at `at` this frame. */
  want(id: string, key: string, at: Vec3, place: LastingPlace = {}): void {
    const w = this.wants.get(id);
    if (w) {
      w.key = key;
      w.at = at;
      w.place = place;
      w.seen = performance.now();
    } else {
      this.wants.set(id, { id, key, at, place, seen: performance.now() });
      if (!this.live.has(id)) this.fresh.add(id);
    }
  }

  /**
   * Whether `id` was asked for since the last `update` and isn't drawn yet: its place is handed out at the next one. An
   * owner whose plain look leaves something behind (a burning vehicle's black smoke puffs, each rising for seconds)
   * waits that frame out: drawing it on the first frame, before the effect started, left one hard-edged dark puff
   * rising over the pack's smoke column, read as a dark oval in the sky.
   */
  pending(id: string): boolean {
    return this.fresh.has(id) && !this.live.has(id);
  }

  /** Every effect asked for now, drawn or not (heat haze reads the fires and flames: heatHaze.ts). Read only. */
  forEachWanted(fn: (key: string, at: Vec3, place: LastingPlace) => void): void {
    for (const w of this.wants.values()) fn(w.key, w.at, w.place);
  }

  /** Whether `id`'s effect is drawn now (else its owner's plain look should show). */
  drawn(id: string): boolean {
    const l = this.live.get(id);
    return !!l && !l.h.done;
  }

  /**
   * Draw the nearest wanted effects, stop the rest. `inView` (the camera's frustum: a spot and a radius in metres)
   * ranks what the camera can't see after everything it can: a flame trap behind the camera or off to the side no
   * longer takes a pad's, a portal's or a pickup's place on Low (4 places). Without it everything counts as seen.
   */
  update(cam: Eyes, inView?: (at: Vec3, radius: number) => boolean): void {
    const now = performance.now();
    for (const [id, w] of this.wants) {
      if (now - w.seen > KEEP_MS && w.seen < this.updated) {
        this.wants.delete(id);
        this.inViewAt.delete(id);
        this.before.delete(id);
      }
    }
    this.updated = now;
    this.fresh.clear();
    // Nearest first; the far ones and the ones no longer wanted give their places up first.
    // (On a split screen each player's in turn within a tier, so one among many fires doesn't leave another without.)
    const ranked = [...this.wants.values()]
      .map((w) => ({ w, d: eyeDistance(cam, w.at) }))
      .filter((x) => x.d <= Math.min(RANGE, x.w.place.range ?? RANGE))
      // Three tiers, nearest first within each. The effects of the moment (fire, gas, a charge ball, a shield) come
      // first: they say something is happening. Then the map's fixtures that matter to play (a portal's swirl, a jump
      // pad's lift: `fixture`). Last the decoration (`decor`: a pickup's glow, a fire prop's flame), where a glow
      // counts as LOOT_FAR times as far off. So when places run out, glows and prop flames go first, then the far
      // pads and portals; every one of them has a plain look that stands in.
      // Out of view, every tier comes after everything in view (RANK_OUT_OF_VIEW). One within NEAR of the camera always
      // counts as seen.
      .map((x) => {
        const ref = lastingFx(x.w.key);
        const tier = ref?.decor ? 2 : ref?.fixture ? 1 : 0;
        const live = this.live.has(x.w.id);
        let seen = !inView || x.d <= NEAR || inView(x.w.at, VIEW_RADIUS * (x.w.place.size ?? 1));
        if (seen) this.inViewAt.set(x.w.id, now);
        else if (live && now - (this.inViewAt.get(x.w.id) ?? -Infinity) < VIEW_HOLD) seen = true;
        const d = (x.w.key.startsWith('loot.') ? x.d * LOOT_FAR : x.d) * (live ? HOLD : 1);
        return { ...x, d, tier: seen ? RANK_IN_VIEW[tier]! : RANK_OUT_OF_VIEW[tier]! };
      })
      .sort((a, b) => a.tier - b.tier || a.d - b.d);
    const order = inTurn(ranked, (x) => eyeOf(cam, x.w.at), (x) => x.tier);
    const room = this.vfx.loopRoom + this.live.size;
    // Pickup glows take at most LOOT_SHARE of the places, however many pickups are near.
    const lootRoom = Math.floor(room * LOOT_SHARE);
    const groundRoom = Math.floor(room * GROUND_SHARE);
    const keep = new Set<Want>();
    let loot = 0;
    let ground = 0;
    for (const { w } of order) {
      if (keep.size >= room) break;
      if (w.key.startsWith('loot.') && loot++ >= lootRoom) continue;
      if (lastingFx(w.key)?.ground && ground++ >= groundRoom) continue;
      keep.add(w);
    }
    for (const [id, l] of this.live) {
      const w = this.wants.get(id);
      if (!w || !keep.has(w) || l.h.done || l.fx !== w.key || l.steady !== !!w.place.steady || l.slow !== (w.place.slow ?? 1) || l.tint !== (w.place.tint ?? '') || l.effect !== (w.place.effect ?? '')) {
        l.h.stop();
        this.live.delete(id);
      }
    }
    for (const { w } of order) {
      if (!keep.has(w)) continue;
      const ref = lastingFx(w.key);
      if (!ref) continue;
      const at = new Vector3(w.at.x, w.at.y, w.at.z);
      const place = { scale: ref.scale * (w.place.size ?? 1), ...(w.place.up ? { up: new Vector3(w.place.up.x, w.place.up.y, w.place.up.z) } : {}), ...(w.place.yaw ? { yaw: w.place.yaw } : {}) };
      const colour = w.place.tint ?? ref.tint;
      const tint = colour ? { tint: colour } : {};
      const id = w.id;
      let l = this.live.get(id);
      if (!l) {
        const steady = !!w.place.steady;
        // Back after losing its place: already going (a smoke column whole, a fire burning), not growing from nothing.
        const prefill = w.place.prefill || this.before.has(id);
        const h = this.vfx.start(ref.pack, w.place.effect ?? ref.effect, at, { ...place, ...tint, ...(ref.colors ? { colors: ref.colors } : {}), ...(ref.skip ? { skip: ref.skip } : {}), ...(ref.tune ? { tune: ref.tune } : {}), ...(steady ? { steady } : {}), ...(w.place.slow !== undefined ? { slow: w.place.slow } : {}), ...(prefill ? { prefill: true } : {}), ...(w.place.stretch ? { stretch: w.place.stretch } : {}), ...(w.place.trail ? { trail: true } : {}) });
        if (!h) continue;
        this.live.set(id, (l = { h, fx: w.key, effect: w.place.effect ?? '', steady, tint: w.place.tint ?? '', slow: w.place.slow ?? 1 }));
        this.before.add(id);
      } else l.h.move(at, place);
      l.h.setLevel(w.place.level ?? 1);
      if (w.place.open !== undefined) l.h.setOpen(w.place.open);
    }
  }

  /** How many are drawn (tests and the performance report). */
  get count(): number {
    return this.live.size;
  }

  dispose(): void {
    for (const l of this.live.values()) l.h.stop();
    this.live.clear();
    this.wants.clear();
  }
}
