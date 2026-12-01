import type { Scene } from '@babylonjs/core/scene';
import { cycleHours, cycleStep, darkAt, easeLevel, lightsOnAt, stepHours, wrapHours, type MapDocument, type SkyDefinition } from '@tiletrigger/shared';
import { WORLD_GRADE } from './graphicsSettings.ts';

/**
 * The day cycle in the game view (shared map/dayCycle.ts; docs/LOOK.md, "Day cycle"): the time of day worked out from
 * the match clock (the snapshots' tick, so every player sees the same time with no extra traffic) and drawn.
 *
 * - Every DAY_CYCLE_STEP_SECONDS the sun or moon moves to the step's time: the light's direction changes once and the
 *   static shadow cache draws its casters once (atmosphere.sunTurned). Nothing redraws shadows in between.
 * - The light's strength and colours, the sky's picture blend and the haze glide to each step's look over GLIDE_SECONDS
 *   (a few light values and uniforms a frame for that second and a half), so no step is a jump in brightness.
 * - Things built once at load switch at dusk and dawn, eased over SWITCH_SECONDS: lit windows (the backdrop's city, the
 *   border's skyline) and outdoor lamps. The session swaps the night ambience bed (crickets) itself.
 * - Night sight: playing a character that sees in the dark (botThemes.ts seesInDark), the view lifts as the dark comes
 *   (its exposure, a little cooler), eased in and out (slower with Reduce flashing on, and capped lower): never a flash.
 */

/** The look glides to each step's over this long (s). */
export const GLIDE_SECONDS = 1.5;
/** Lit windows and outdoor lamps come on (or go off) over this long (s). */
export const SWITCH_SECONDS = 6;
/** Night sight eases in and out over this long (s): Reduce flashing on, and off. */
export const NIGHT_SIGHT_SECONDS = { calm: 3, full: 1.5 } as const;
/** Night sight's most: exposure × (1 + lift), with Reduce flashing on and off (it stays well short of daylight). */
export const NIGHT_SIGHT_LIFT = { calm: 0.8, full: 1.1 } as const;

/** What the view hands the cycle: its parts the time moves. */
export interface DayCycleParts {
  scene: Scene;
  /** The backdrop (sky, light, haze; its city's windows). */
  setTime(lookHours: number, sunHours: number): SkyDefinition | null;
  /** After each look: the sky effects and the weather take the new sky (the haze was set afresh: `refold`). */
  relight(sky: SkyDefinition): void;
  /** The light's direction moved: the static shadows are drawn once more. */
  sunTurned(): void;
  /** Lit windows and outdoor lamps at this level (0 by day, 1 at night). */
  setGlow(k: number): void;
  /** Reduce flashing (reduceFlashing.ts). */
  calm(): boolean;
}

/** What tests and the performance report read. */
export interface DayCycleStats {
  steps: number;
  /** CPU time of each of the last few steps (ms): the look, the light's turn, the haze, the weather. */
  stepMs: number[];
  /** The static shadow cache's redraws asked for (one a step). */
  shadowRedraws: number;
}

/**
 * What a change of the match's day cycle does to a view already built (GameView.changeDayCycle: the host's Day cycle
 * for a restart or the next round on the same map, which brings no new welcome): nothing, hold the time ('off'), run
 * another length ('replace') or start the sun moving over a map built without a cycle ('start').
 */
export function dayCycleChange(cur: { start: number; minutes: number } | null, next: { start: number; minutes: number } | null): 'none' | 'off' | 'replace' | 'start' {
  const n = next && next.minutes > 0 ? next : null;
  if (!cur) return n ? 'start' : 'none';
  if (!n) return 'off';
  return cur.minutes === n.minutes && cur.start === n.start ? 'none' : 'replace';
}

export class DayCycleView {
  /** The time the sun stands at (the current step's). */
  sunHours: number;
  /** The time the light and sky look like (gliding to sunHours). */
  lookHours: number;
  step = -1;
  /** Lit windows and outdoor lamps (0-1, eased toward `lights`). */
  glow: number;
  /** Whether the lights are on now (from dusk to dawn). */
  lights: boolean;
  /** Night sight (0-1, eased) and whether the character you play sees in the dark. */
  nightSight = 0;
  seesInDark = false;
  /** Tests and the pictures: night sight as if the character you play did (true) or didn't (false) see in the dark. */
  testSeesInDark: boolean | null = null;
  /** Tests and the pictures: show the next step at once (the look, the lights, night sight), as when joining. */
  snapNext = false;
  /** A clock offset (s) tests and the pictures set: the clock reads this much later. */
  offsetSeconds = 0;
  readonly stats: DayCycleStats = { steps: 0, stepMs: [], shadowRedraws: 0 };
  private glideFrom: number;
  private glideT = 1;
  private last = 0;
  private liftShown = -1;

  constructor(
    private readonly parts: DayCycleParts,
    readonly start: number,
    readonly minutes: number,
    readonly doc: MapDocument,
  ) {
    this.sunHours = this.lookHours = this.glideFrom = wrapHours(start);
    this.lights = lightsOnAt(this.sunHours);
    this.glow = this.lights ? 1 : 0;
    parts.setGlow(this.glow);
  }

  /** The time at a match clock (seconds since the match began), unstepped. */
  hoursAt(seconds: number): number {
    return cycleHours(this.start, this.minutes, seconds + this.offsetSeconds);
  }

  /** Each frame: `seconds` the match clock, `now` performance.now(). */
  update(seconds: number, now: number): void {
    const dt = this.last ? Math.min(0.25, Math.max(0, (now - this.last) / 1000)) : 0;
    this.last = now;
    const step = cycleStep(seconds + this.offsetSeconds);
    if (step !== this.step) this.toStep(step);
    // The look glides to the step's.
    if (this.glideT < 1) {
      this.glideT = Math.min(1, this.glideT + dt / GLIDE_SECONDS);
      const e = this.glideT * this.glideT * (3 - 2 * this.glideT);
      // The short way round midnight.
      const d = ((((this.sunHours - this.glideFrom) % 24) + 36) % 24) - 12;
      this.lookHours = wrapHours(this.glideFrom + d * e);
      const sky = this.parts.setTime(this.lookHours, this.sunHours);
      if (sky) this.parts.relight(sky);
    }
    // Dusk and dawn: windows and lamps.
    const glow = easeLevel(this.glow, this.lights ? 1 : 0, dt, 1 / SWITCH_SECONDS);
    if (glow !== this.glow) {
      this.glow = glow;
      this.parts.setGlow(glow);
    }
    // Night sight.
    const calm = this.parts.calm();
    const want = this.seesInDark ? darkAt(this.lookHours) : 0;
    this.nightSight = easeLevel(this.nightSight, want, dt, 1 / (calm ? NIGHT_SIGHT_SECONDS.calm : NIGHT_SIGHT_SECONDS.full));
    this.applyNightSight(calm);
  }

  /** A new step: the sun to the step's time (one shadow redraw), the look starts gliding there. */
  private toStep(step: number): void {
    const t0 = performance.now();
    const first = this.step < 0;
    this.step = step;
    const hours = stepHours(this.start, this.minutes, step);
    if (!first && Math.abs(hours - this.sunHours) < 1e-9) return;
    this.glideFrom = this.lookHours;
    this.sunHours = hours;
    // The first step (joining mid-match) is shown at once; any other glides, however far (a tab that slept for minutes
    // comes back to the hour gliding there, never a jump in the light). Tests may ask for the next at once (snap).
    const jump = first || this.snapNext;
    this.snapNext = false;
    if (jump) {
      this.lookHours = this.glideFrom = hours;
      this.glideT = 1;
    } else this.glideT = 0;
    const sky = this.parts.setTime(this.lookHours, this.sunHours);
    if (sky) this.parts.relight(sky);
    this.parts.sunTurned();
    this.stats.shadowRedraws++;
    this.lights = lightsOnAt(hours);
    if (jump) {
      this.glow = this.lights ? 1 : 0;
      this.parts.setGlow(this.glow);
      if (!first) this.nightSight = this.seesInDark ? darkAt(hours) : 0;
    }
    this.stats.steps++;
    this.stats.stepMs.push(performance.now() - t0);
    if (this.stats.stepMs.length > 20) this.stats.stepMs.shift();
  }

  /** Night sight on the world's grade: the exposure lifted, the colours a touch cooler (never above its cap). */
  private applyNightSight(calm: boolean): void {
    const lift = this.nightSight * (calm ? NIGHT_SIGHT_LIFT.calm : NIGHT_SIGHT_LIFT.full);
    // (Small changes wait for a bigger one, but the last step down to none is always shown.)
    if (lift === this.liftShown || (lift !== 0 && Math.abs(lift - this.liftShown) < 1e-4)) return;
    this.liftShown = lift;
    const ip = this.parts.scene.imageProcessingConfiguration;
    ip.exposure = WORLD_GRADE.exposure * (1 + lift);
    const c = ip.colorCurves;
    if (c) {
      // A cool green-blue cast, as night eyes see: the curves' hue at 160°, its density with the lift.
      c.globalHue = 160;
      c.globalDensity = Math.round(30 * this.nightSight);
    }
  }

  dispose(): void {
    const ip = this.parts.scene.imageProcessingConfiguration;
    if (this.liftShown > 0) {
      ip.exposure = WORLD_GRADE.exposure;
      if (ip.colorCurves) ip.colorCurves.globalDensity = 0;
    }
  }
}
