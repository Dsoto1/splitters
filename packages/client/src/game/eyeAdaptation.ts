import type { Camera } from "@babylonjs/core/Cameras/camera";
import { darkAt, type Vec3 } from "@tiletrigger/shared";
import { reduceFlashing } from "./reduceFlashing.ts";
import { setWorldExposure } from "./dayCycleView.ts";

/**
 * Eye adaptation (Look pass 1; docs/LOOK.md, "Eye adaptation"): the world's exposure eases toward how bright the view
 * is. A dark room opens up after a second; stepping out into daylight is bright for a moment, then settles. Slow and
 * capped; with Reduce flashing on, slower still and never above the normal brightness of what you see.
 *
 * How bright the view is comes from a few rays, two a frame (one on Low), from the eye across the view: a
 * ray that reaches the open or lands on something with open sky over it sees daylight (1); one that lands under a roof
 * sees a room (EYE.indoor by day; as bright as outside at night, when the lamps light rooms and the dark is outside).
 * The last EYE.rays rays make the view's brightness. The eye's level (log2 of brightness, 0 the open) eases toward it,
 * and the exposure is lifted by (1 / level)^EYE.compensation, at most EYE.lift. Only a uniform changes (the world's
 * exposure written quietly, dayCycleView.ts setWorldExposure), on every tier, WebGPU and WebGL2 alike.
 *
 * Split screen: each view has its own eye (view.ts seatEyes), its lift put on while that view is drawn, so a player in
 * a dark room is not dimmed or brightened by where the other one looks (docs/SPLIT_SCREEN.md, "Eye adaptation per view").
 *
 * Pure parts (adaptLevel, eyeLift, viewLevel) are unit-tested in test/eyeAdaptation.test.ts.
 */
export const EYE = {
  /** A covered surface's brightness against the open, by day (a room lit by its lamps and windows). */
  indoor: 0.3,
  /** How much of the dark the eye makes up for: the exposure × brightness^-compensation (0 none, 1 all of it). */
  compensation: 0.3,
  /** The most the exposure is lifted: Reduce flashing off, on. */
  lift: { full: 1.45, calm: 1.25 },
  /**
   * The eye's time constants (s) toward the view's brightness: to more light (stepping out: the brightness settles) and
   * to less (a dark room opening up); Reduce flashing off, on (slower still).
   */
  toBright: { full: 0.9, calm: 1.8 },
  toDark: { full: 1.1, calm: 2.4 },
  /** And at most this many stops a second (so even a long frame never jumps). */
  maxStops: { full: 2, calm: 1 },
  /** The view's own brightness is smoothed over this long (s), so a ray's verdict never steps the picture. */
  viewSmooth: 0.25,
  /** Rays kept (one a frame), how far they look (m). */
  rays: 8,
  reach: 60,
  /** The camera moving more than this in a frame (m) is a jump: the whole view sampled again at once. */
  jump: 4,
  /** The darkest the eye reads (log2): a room never counts darker than this. */
  floor: -3,
} as const;

/** The eye's level (log2 brightness) after `dt` s toward `target` (log2). */
export function adaptLevel(
  level: number,
  target: number,
  dt: number,
  calm: boolean,
): number {
  if (!(dt > 0)) return level;
  const k = calm ? "calm" : "full";
  const tau = target > level ? EYE.toBright[k] : EYE.toDark[k];
  let step = (target - level) * (1 - Math.exp(-dt / tau));
  const cap = EYE.maxStops[k] * dt;
  if (step > cap) step = cap;
  else if (step < -cap) step = -cap;
  return level + step;
}

/**
 * The exposure's lift (× WORLD_GRADE.exposure) for the eye's level and the view's (log2): the eye's dark-adapted lift,
 * at most EYE.lift; with Reduce flashing on also never above the lift of what is in view now, so a bright view is never
 * shown brighter than normal (stepping out of a dark room: the room's lift goes as the daylight comes into view).
 */
export function eyeLift(level: number, view: number, calm: boolean): number {
  const lift = (l: number) =>
    Math.pow(2, -EYE.compensation * Math.min(0, Math.max(EYE.floor, l)));
  const m = Math.min(lift(level), calm ? EYE.lift.calm : EYE.lift.full);
  return calm ? Math.min(m, lift(view)) : m;
}

/** The view's level (log2) from the rays' brightnesses (each 0-1; none: the open). */
export function viewLevel(samples: readonly number[]): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (const s of samples) sum += s;
  return Math.max(EYE.floor, Math.log2(Math.max(1e-3, sum / samples.length)));
}

/** A ray's directions across the view (camera space: x right, y up, z ahead), in the order they are cast. */
const DIRS: readonly (readonly [number, number, number])[] = (
  [
    [0, 0, 1],
    [-0.45, 0.2, 1],
    [0.45, -0.15, 1],
    [-0.2, -0.3, 1],
    [0.25, 0.32, 1],
    [-0.55, -0.1, 1],
    [0.55, 0.12, 1],
    [0, 0.45, 1],
  ] as const
).map(([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l] as const;
});

/** What the eye needs from the world: a ray cast (as the physics world's), and how dark the time of day is (0-1). */
export interface EyeWorld {
  raycast(from: Vec3, dir: Vec3, max: number): { dist: number } | null;
  dark(): number;
  calm(): boolean;
}

export class EyeAdaptation {
  /** The eye's level and the view's (log2, smoothed), and the lift shown (tests, the pictures). */
  level = 0;
  view = 0;
  lift = 1;
  /** Tests and the pictures: off holds the lift at 1. */
  enabled = true;
  /**
   * Off: the lift is worked out but not written to the world's exposure (a split-screen seat's eye: its lift goes on
   * only while its own view is drawn, wear()).
   */
  apply = true;
  private readonly samples: number[] = [];
  private ray = 0;
  private lastAt = 0;
  private first = true;
  private lastPos: Vec3 | null = null;

  constructor(
    private readonly ip: { exposure: number },
    private readonly world: EyeWorld,
    /** Rays cast a frame (Low: 1). */
    private readonly perFrame = 2,
  ) {}

  /** Each frame, before the scene draws. */
  update(now: number, camera: Camera): void {
    const dt = this.lastAt
      ? Math.min(0.25, Math.max(0, (now - this.lastAt) / 1000))
      : 0;
    this.lastAt = now;
    if (!this.enabled) {
      this.show(1);
      return;
    }
    // A camera that jumped (a respawn, a teleport, a vehicle's seat): the whole view's rays at once, so the view's
    // brightness is the new place's from this frame.
    // (The camera's pose this frame: its world matrix is otherwise worked out only as the scene draws.)
    camera.computeWorldMatrix();
    const at = camera.globalPosition;
    const jumped =
      this.lastPos !== null &&
      Math.hypot(
        at.x - this.lastPos.x,
        at.y - this.lastPos.y,
        at.z - this.lastPos.z,
      ) > EYE.jump;
    this.lastPos = { x: at.x, y: at.y, z: at.z };
    if (jumped) for (let i = 0; i < EYE.rays; i++) this.cast(camera);
    else for (let i = 0; i < this.perFrame; i++) this.cast(camera);
    const target = viewLevel(this.samples);
    if (jumped) this.view = target;
    if (this.first && this.samples.length >= EYE.rays) {
      // Joining (or the first full set of rays): adapted already.
      this.first = false;
      this.level = this.view = target;
    }
    if (dt > 0)
      this.view += (target - this.view) * (1 - Math.exp(-dt / EYE.viewSmooth));
    const calm = this.world.calm();
    this.level = adaptLevel(this.level, this.view, dt, calm);
    // (With Reduce flashing on, the cap reads the view as the rays see it now, not smoothed: daylight coming into view
    // takes the lift away as it comes.)
    this.show(
      this.first
        ? 1
        : eyeLift(
            this.level,
            calm ? Math.max(this.view, target) : this.view,
            calm,
          ),
    );
  }

  /** Tests and the pictures: adapted to the view at once (the next frame's rays all cast). */
  settle(camera: Camera): void {
    for (let i = 0; i < EYE.rays; i++) this.cast(camera);
    this.level = this.view = viewLevel(this.samples);
    this.first = false;
    this.show(eyeLift(this.level, this.view, this.world.calm()));
  }

  private cast(camera: Camera): void {
    const at = camera.globalPosition;
    const m = camera.getWorldMatrix().m;
    const [x, y, z] = DIRS[this.ray++ % DIRS.length]!;
    // Camera space to the world (Babylon's left-handed camera: its world matrix's rows are right, up, ahead).
    const d = {
      x: x * m[0]! + y * m[4]! + z * m[8]!,
      y: x * m[1]! + y * m[5]! + z * m[9]!,
      z: x * m[2]! + y * m[6]! + z * m[10]!,
    };
    const l = Math.hypot(d.x, d.y, d.z) || 1;
    d.x /= l;
    d.y /= l;
    d.z /= l;
    const from = { x: at.x, y: at.y, z: at.z };
    const hit = this.world.raycast(from, d, EYE.reach);
    let bright = 1;
    if (hit) {
      // Just off what it struck, a look straight up: a roof or the floor above makes it a room.
      const p = {
        x: from.x + d.x * (hit.dist - 0.15),
        y: from.y + d.y * (hit.dist - 0.15) + 0.2,
        z: from.z + d.z * (hit.dist - 0.15),
      };
      if (this.world.raycast(p, { x: 0, y: 1, z: 0 }, 40))
        bright =
          EYE.indoor +
          (1 - EYE.indoor) * Math.min(1, Math.max(0, this.world.dark()));
    }
    this.samples.push(bright);
    if (this.samples.length > EYE.rays) this.samples.shift();
  }

  private show(lift: number): void {
    if (Math.abs(lift - this.lift) < 1e-4 && !(lift === 1 && this.lift !== 1))
      return;
    this.lift = lift;
    if (this.apply) setWorldExposure(this.ip, "eye", lift);
  }

  /** This eye's lift on the world's exposure now (split screen: as its own view is drawn). */
  wear(): void {
    setWorldExposure(this.ip, "eye", this.lift);
  }

  dispose(): void {
    setWorldExposure(this.ip, "eye", 1);
  }
}

/** The game view's parts the eye reads (view.ts makes it on its first frame with a physics world). */
export function eyeFor(
  ip: { exposure: number },
  world: () => {
    raycast(from: Vec3, dir: Vec3, max: number): { dist: number } | null;
  } | null,
  time: () => {
    cycle: { lookHours: number } | null;
    backdrop: {
      sun: { night: number } | null;
      sky: { id: string } | null;
    } | null;
  },
  quality: string,
): EyeAdaptation {
  return new EyeAdaptation(
    ip,
    {
      raycast: (from, dir, max) => world()?.raycast(from, dir, max) ?? null,
      // The day cycle's dark, else the fixed time's (night 1), else the sky's.
      dark: () => {
        const { cycle, backdrop } = time();
        return cycle
          ? darkAt(cycle.lookHours)
          : (backdrop?.sun?.night ?? (backdrop?.sky?.id === "night" ? 1 : 0));
      },
      calm: reduceFlashing,
    },
    quality === "low" ? 1 : 2,
  );
}
