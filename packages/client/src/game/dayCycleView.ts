import type { Scene } from '@babylonjs/core/scene';
import { DAY_SHADOW_STEP_SECONDS, cycleHours, cycleStep, darkAt, easeLevel, lightsOnAt, stepHours, wrapHours, type MapDocument, type SkyDefinition } from '@tiletrigger/shared';
import { WORLD_GRADE } from './graphicsSettings.ts';
import { NightSightCue } from './nightSightCue.ts';

/**
 * The day cycle in the game view (shared map/dayCycle.ts; docs/LOOK.md, "Day cycle"): the time of day worked out from
 * the match clock (the snapshots' tick, so every player sees the same time with no extra traffic) and drawn.
 *
 * - Medium and High (`smooth`; owner, 2026-12-02: the 5 s steps "stutter in chunks when moving"): the sun or moon, the
 *   light's direction, strength and colours, the sky's picture blend and the haze move every frame with the clock, so
 *   shading turns smoothly. The static shadows follow every DAY_SHADOW_STEP_SECONDS (atmosphere.sunTurned: their light
 *   is held in between, so the cached static depth matches it; High spreads the redraw a cascade a frame). A clock that
 *   jumps (a tab that slept, a test's offset) glides there over GLIDE_SECONDS.
 * - Low (no shadows): every DAY_CYCLE_STEP_SECONDS the sun or moon moves to the step's time and the light's strength and
 *   colours, the sky's picture blend and the haze glide to the step's look over GLIDE_SECONDS, so no step is a jump in
 *   brightness.
 * - Things built once at load switch at dusk and dawn, eased over SWITCH_SECONDS: lit windows (the backdrop's city, the
 *   border's skyline) and outdoor lamps. The session swaps the night ambience bed (crickets) itself.
 * - Night sight: playing a character that sees in the dark (botThemes.ts seesInDark), the view lifts as the dark comes
 *   (its exposure, a little cooler), eased in and out (slower with Reduce flashing on, and capped lower): never a flash.
 */

/** The look glides to each step's (Low), or to a clock that jumped (Medium, High), over this long (s). */
export const GLIDE_SECONDS = 1.5;
/** Medium and High: the clock moving on more than this at once (s of match) is a jump, glided to (less: followed). */
export const JUMP_SECONDS = 2;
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
  /** The static shadows take the light's direction now (Medium and High: each shadow step; their redraw spread). */
  sunTurned(): void;
  /** While the cycle runs the static shadows' light is held between sunTurned calls (false: it follows the light). */
  holdShadows?(on: boolean): void;
  /** Whether the light moves every frame (Medium and High); else it steps every DAY_CYCLE_STEP_SECONDS (Low). */
  smooth?: boolean;
  /** Lit windows and outdoor lamps at this level (0 by day, 1 at night). */
  setGlow(k: number): void;
  /** Reduce flashing (reduceFlashing.ts). */
  calm(): boolean;
}

/** What tests and the performance report read. */
export interface DayCycleStats {
  /** Steps: the shadows' (Medium, High: about one a second) or the sun's (Low: one each 5 s). */
  steps: number;
  /** CPU time of each of the last few steps' frames (ms): the look, the light's turn, the haze, the weather. */
  stepMs: number[];
  /** CPU time of the last few frames' light (ms; Medium and High move it every frame). */
  frameMs: number[];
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
  /** Night sight's switch at dusk and dawn and its "eyes adjusting" cue (nightSightCue.ts; the HUD draws it). */
  readonly sightCue = new NightSightCue();
  /** This frame's switch of night sight with the dark ('on' at dusk, 'off' at dawn), else null: the session's sound. */
  sightSwitched: 'on' | 'off' | null = null;
  /** Tests and the pictures: show the next step at once (the look, the lights, night sight), as when joining. */
  snapNext = false;
  /** A clock offset (s) tests and the pictures set: the clock reads this much later. */
  offsetSeconds = 0;
  readonly stats: DayCycleStats = { steps: 0, stepMs: [], frameMs: [], shadowRedraws: 0 };
  /** Medium and High: the light moves every frame (DayCycleParts.smooth). */
  readonly smooth: boolean;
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
    this.smooth = parts.smooth ?? true;
    parts.setGlow(this.glow);
    parts.holdShadows?.(true);
  }

  /** The time at a match clock (seconds since the match began), unstepped. */
  hoursAt(seconds: number): number {
    return cycleHours(this.start, this.minutes, seconds + this.offsetSeconds);
  }

  /** Each frame: `seconds` the match clock, `now` performance.now(). */
  update(seconds: number, now: number): void {
    const dt = this.last ? Math.min(0.25, Math.max(0, (now - this.last) / 1000)) : 0;
    this.last = now;
    if (this.smooth) this.follow(seconds + this.offsetSeconds, dt);
    else this.stepped(seconds + this.offsetSeconds, dt);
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
    this.sightSwitched = this.sightCue.update(want, this.seesInDark, now / 1000, calm);
  }

  /**
   * Medium and High: the sun, the light, the sky and the haze at the clock's time every frame; the static shadows take
   * the light's direction each DAY_SHADOW_STEP_SECONDS (and at once after a jump). A clock that jumps by more than
   * JUMP_SECONDS (a tab that slept for minutes, a test's offset) is glided to over GLIDE_SECONDS, chasing the clock.
   */
  private follow(clock: number, dt: number): void {
    const t0 = performance.now();
    const hours = cycleHours(this.start, this.minutes, clock);
    const first = this.step < 0;
    const step = cycleStep(clock, DAY_SHADOW_STEP_SECONDS);
    const jumped = !first && Math.abs(shortWay(this.sunHours, hours)) > (JUMP_SECONDS / (this.minutes * 60)) * 24;
    const snap = first || (this.snapNext && jumped);
    if (snap) this.snapNext = false;
    this.sunHours = hours;
    if (snap) {
      this.lookHours = this.glideFrom = hours;
      this.glideT = 1;
    } else if (jumped) {
      this.glideFrom = this.lookHours;
      this.glideT = 0;
    }
    if (this.glideT < 1) {
      this.glideT = Math.min(1, this.glideT + dt / GLIDE_SECONDS);
      const e = this.glideT * this.glideT * (3 - 2 * this.glideT);
      this.lookHours = wrapHours(this.glideFrom + shortWay(this.glideFrom, hours) * e);
    } else this.lookHours = hours;
    const sky = this.parts.setTime(this.lookHours, this.sunHours);
    if (sky) this.parts.relight(sky);
    this.lights = lightsOnAt(hours);
    const turn = first || jumped || step !== this.step;
    this.step = step;
    if (turn) {
      this.parts.sunTurned();
      this.stats.shadowRedraws++;
      this.stats.steps++;
    }
    if (snap) {
      this.glow = this.lights ? 1 : 0;
      this.parts.setGlow(this.glow);
      if (!first) this.nightSight = this.seesInDark ? darkAt(hours) : 0;
    }
    const ms = performance.now() - t0;
    push(this.stats.frameMs, ms);
    if (turn) push(this.stats.stepMs, ms);
  }

  /** Low: the sun to each step's time, the look gliding there. */
  private stepped(clock: number, dt: number): void {
    const step = cycleStep(clock);
    if (step !== this.step) this.toStep(step);
    // The look glides to the step's.
    if (this.glideT < 1) {
      const t0 = performance.now();
      this.glideT = Math.min(1, this.glideT + dt / GLIDE_SECONDS);
      const e = this.glideT * this.glideT * (3 - 2 * this.glideT);
      this.lookHours = wrapHours(this.glideFrom + shortWay(this.glideFrom, this.sunHours) * e);
      const sky = this.parts.setTime(this.lookHours, this.sunHours);
      if (sky) this.parts.relight(sky);
      push(this.stats.frameMs, performance.now() - t0);
    }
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
    push(this.stats.stepMs, performance.now() - t0);
  }

  /** Night sight on the world's grade: the exposure lifted, the colours a touch cooler (never above its cap). */
  private applyNightSight(calm: boolean): void {
    const lift = this.nightSight * (calm ? NIGHT_SIGHT_LIFT.calm : NIGHT_SIGHT_LIFT.full);
    // (Small changes wait for a bigger one, but the last step down to none is always shown.)
    if (lift === this.liftShown || (lift !== 0 && Math.abs(lift - this.liftShown) < 1e-4)) return;
    this.liftShown = lift;
    const ip = this.parts.scene.imageProcessingConfiguration;
    setWorldExposure(ip, 'night', 1 + lift);
    const c = ip.colorCurves;
    if (c) {
      // A cool green-blue cast, as night eyes see: the curves' hue at 160°, its density with the lift.
      c.globalHue = 160;
      c.globalDensity = Math.round(30 * this.nightSight);
    }
  }

  dispose(): void {
    this.parts.holdShadows?.(false);
    const ip = this.parts.scene.imageProcessingConfiguration;
    if (this.liftShown > 0) {
      setWorldExposure(ip, 'night', 1);
      if (ip.colorCurves) ip.colorCurves.globalDensity = 0;
    }
  }
}

/**
 * The world's exposure changed without telling every material (night sight easing in and out; fix of 2026-12-04, the
 * owner's St. Jasper's lag: docs/perf/2026-12-04-night-sight-exposure.md). Babylon's `exposure` setter notifies
 * `onUpdateParameters`, and each material then walks every submesh of every mesh in the scene to mark its image
 * processing dirty: materials × meshes, about 300 ms a frame on St. Jasper's (1,000 materials, 4,000 meshes), and night
 * sight changed the exposure on every frame of each dusk and dawn (two real minutes at the default 24 min cycle) for a
 * character that sees in the dark. Only a uniform changes while the EXPOSURE define holds (exposure other than 1 before
 * and after), and every material binds that uniform on its first draw of each frame, so the value is written as it is;
 * a change that would flip the define (to or from exactly 1) goes through the setter.
 */
export function setExposureQuietly(ip: { exposure: number }, value: number): void {
  if (ip.exposure === value) return;
  const raw = ip as { exposure: number; _exposure?: number };
  if (typeof raw._exposure === 'number' && ip.exposure !== 1 && value !== 1) raw._exposure = value;
  else ip.exposure = value;
}

/** The world exposure's lifts: night sight's ('night', above) and the eye's (eyeAdaptation.ts), × WORLD_GRADE.exposure. */
const EXPOSURE_PARTS = new WeakMap<object, { night: number; eye: number }>();

/** One lift on the world's exposure, the other kept: the exposure is WORLD_GRADE's × both, written quietly. */
export function setWorldExposure(ip: { exposure: number }, part: 'night' | 'eye', lift: number): void {
  let parts = EXPOSURE_PARTS.get(ip);
  if (!parts) EXPOSURE_PARTS.set(ip, (parts = { night: 1, eye: 1 }));
  parts[part] = lift;
  // (Never 1 either way, so the EXPOSURE define holds and only its uniform changes: no material made dirty.)
  setExposureQuietly(ip, WORLD_GRADE.exposure * parts.night * parts.eye);
}

/** Hours from `from` to `to` the short way round midnight (-12 to 12). */
function shortWay(from: number, to: number): number {
  return ((((to - from) % 24) + 36) % 24) - 12;
}

/** Into a rolling list of the last 20. */
function push(list: number[], v: number): void {
  list.push(v);
  if (list.length > 20) list.shift();
}
