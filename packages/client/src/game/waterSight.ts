import { isDrawnBox, type PhysicsWorld, type Vec3 } from '@tiletrigger/shared';

/** What is asked of a world: whether nothing between two points hides one from the other, and how far a way is open (PhysicsWorld.raycastWorld). */
export interface SightWorld {
  lineOfSight(a: Vec3, b: Vec3): boolean;
  raycastWorld(origin: Vec3, dir: Vec3, maxDist: number): number | null;
}

/**
 * The page's collision world as a look at water takes it: only what is drawn whole and stays hides anything, the level's
 * walls, floors and blocks, and its ground. The rest lets the look through, however solid it is to a body or to a bot's
 * eyes: what isn't drawn (the map's edge), what has gaps or only a rough shape here (fences, railings, props, trees,
 * rocks), what can open, break or be carried off (doors, panes, breakable walls, crates, covers).
 */
export function drawnWorld(physics: PhysicsWorld): SightWorld {
  const ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 1 } } as Parameters<PhysicsWorld['world']['castRay']>[0];
  const hides = ({ handle }: { handle: number }): boolean => {
    const b = physics.boxAt(handle);
    return b ? isDrawnBox(b) && !b.lattice && !b.bodyOnly : physics.isTerrain(handle);
  };
  return {
    lineOfSight(a, b) {
      const { origin, dir } = ray;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dy, dz) || 1e-6;
      origin.x = a.x;
      origin.y = a.y;
      origin.z = a.z;
      dir.x = dx / len;
      dir.y = dy / len;
      dir.z = dz / len;
      return !physics.world.castRay(ray, len, true, undefined, undefined, undefined, undefined, hides);
    },
    raycastWorld: (origin, dir, maxDist) => physics.raycastWorld(origin, dir, maxDist),
  };
}

/**
 * A body of water's surface: its bounds, its height, which of it is water (a lake doesn't fill its bounds), and over which
 * of it the ground stands higher (a sea is one sheet under the whole map).
 */
export interface WaterSheet {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y: number;
  wet?: (x: number, z: number) => boolean;
  land?: (x: number, z: number) => boolean;
}

/** The bearings a view takes in: the middle one (radians round +y, 0 along +x), and how far it reaches to each side. */
export interface ViewSpan {
  mid: number;
  half: number;
}

/** What a camera looking along (fx, fy, fz) takes in, `h` and `v` the tangents of half its view across and up (looking down it takes in more, straight down all round). */
export function viewSpan(fx: number, fy: number, fz: number, h: number, v: number): ViewSpan {
  const flat = Math.hypot(fx, fz);
  return { mid: Math.atan2(fz, fx), half: Math.max(Math.atan2(h, flat - v * Math.abs(fy)), Math.atan2(h, flat + v * Math.abs(fy))) };
}

/** So many frames in a row without a ray that gets through, and the water counts as hidden. */
export const HIDDEN_AFTER = 30;
/** Rays a frame: by how large the water would stand in the picture (so many to a steradian), at least and at most; and while one got there a few frames ago. */
const RAYS_PER_SR = 800;
const RAYS_LEAST = 4;
const RAYS_MOST = 32;
const RAYS_SEEN = 2;
const FRESH = 8;
/** Half the rays start where the eye may be in a moment: so many frames on along its way (m at most), and this far round it (m). */
const AHEAD = 12;
const AHEAD_MOST = 2.5;
const ROUND = 0.7;
/** The eye's own rays keep to what the view takes in, and this much more to each side (radians). */
const BESIDE = 0.35;
/** One ray in two goes near the last point one got to: so far to each side of it (radians), and this share nearer or further. */
const NEAR_BEARING = 0.1;
const NEAR_SHARE = 0.15;
/** Moved further than this in one frame: other eyes. All is asked anew. */
const JUMP = 4;
/** Rays end a little over the surface, which may lie level with the floor round it. */
const OVER = 0.04;
/** Of the points with ground over them only every seventh is asked: water there shows in a room under the ground or where the ground is cut, nowhere else. */
const LAND_EACH = 7;
const UP: Vec3 = { x: 0, y: 1, z: 0 };

/** The n-th (from 1) of a sequence that fills 0 to 1 evenly however many are taken (Halton's, base `b`). */
function even(n: number, b: number): number {
  let f = 1;
  let r = 0;
  for (let i = n; i > 0; i = Math.floor(i / b)) {
    f /= b;
    r += f * (i % b);
  }
  return r;
}

/** `u` (0 to 1) drawn towards both ends: over a wall's top or a ship's side a water's far rim shows first, under a lintel its near one. */
const rimmed = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * u);

/** The point on the water the last ray went to. */
const TO: Vec3 = { x: 0, y: 0, z: 0 };

/** Whether `p`, a point some water's surface had, is one of `s` too. */
const lies = (p: Vec3, s: WaterSheet) => p.x >= s.x0 && p.x <= s.x1 && p.z >= s.z0 && p.z <= s.z1 && Math.abs(p.y - s.y - OVER) < 0.01;

/** Where rays start, and between which bearings the water lies from there. */
class Start {
  readonly at: Vec3 = { x: 0, y: 0, z: 0 };
  /** Rays asked from here so far, and points passed over because ground stands over them. */
  private n = 0;
  private land = 0;
  private lo = 0;
  private wide = 0;

  aim(s: WaterSheet): void {
    const { x, z } = this.at;
    if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) {
      this.lo = 0;
      this.wide = Math.PI * 2;
      return;
    }
    const mid = Math.atan2((s.z0 + s.z1) / 2 - z, (s.x0 + s.x1) / 2 - x);
    let lo = 0;
    let hi = 0;
    for (let c = 0; c < 4; c++) {
      let a = Math.atan2((c & 1 ? s.z1 : s.z0) - z, (c & 2 ? s.x1 : s.x0) - x) - mid;
      a -= Math.round(a / (Math.PI * 2)) * Math.PI * 2;
      if (a < lo) lo = a;
      if (a > hi) hi = a;
    }
    this.lo = mid + lo;
    this.wide = hi - lo;
  }

  /** Of those bearings only the ones `view` takes in, if any. */
  narrow(view: ViewSpan): void {
    const half = view.half + BESIDE;
    if (half >= Math.PI) return;
    if (this.wide >= Math.PI * 2) {
      this.lo = view.mid - half;
      this.wide = half * 2;
      return;
    }
    let off = view.mid - (this.lo + this.wide / 2);
    off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
    const a = Math.max(0, this.wide / 2 + off - half);
    const b = Math.min(this.wide, this.wide / 2 + off + half);
    if (b <= a) return;
    this.lo += a;
    this.wide = b - a;
  }

  /** How large the water at those bearings stands in the picture from here, nothing in the way (steradians, roughly). */
  size(s: WaterSheet): number {
    const { x, y, z } = this.at;
    const h = y - s.y;
    if (h <= OVER) return 0;
    const near = Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.z0 - z, 0, z - s.z1));
    const far = Math.hypot(Math.max(Math.abs(s.x0 - x), Math.abs(s.x1 - x)), Math.max(Math.abs(s.z0 - z), Math.abs(s.z1 - z)));
    return h * this.wide * (1 / Math.hypot(near, h) - 1 / Math.hypot(far, h));
  }

  /**
   * Whether a ray from here to the next point on the water (TO) gets there (null: that point is dry, under land, or off the water).
   * The points lie evenly in the picture, closer together towards the water's far and near rim; with `about`, close round that one.
   */
  reaches(world: SightWorld, s: WaterSheet, about: Vec3 | null): boolean | null {
    const { x, y, z } = this.at;
    const n = ++this.n;
    const h = y - s.y;
    // (From below its level the top of a water can't be seen.)
    if (h <= OVER) return false;
    const a = about ? Math.atan2(about.z - z, about.x - x) + (even(n, 2) * 2 - 1) * NEAR_BEARING : this.lo + this.wide * even(n, 2);
    const dx = Math.cos(a) || 1e-9;
    const dz = Math.sin(a) || 1e-9;
    const xa = (s.x0 - x) / dx;
    const xb = (s.x1 - x) / dx;
    const za = (s.z0 - z) / dz;
    const zb = (s.z1 - z) / dz;
    const near = Math.max(0, Math.min(xa, xb), Math.min(za, zb));
    const far = Math.min(Math.max(xa, xb), Math.max(za, zb));
    if (!(far > near)) return null;
    const r0 = 1 / Math.hypot(far, h);
    const r1 = 1 / Math.hypot(near, h);
    const r = about ? (1 + (even(n, 3) * 2 - 1) * NEAR_SHARE) / Math.hypot(about.x - x, about.z - z, h) : r0 + (r1 - r0) * rimmed(even(n, 3));
    if (r < r0 || r > r1) return null;
    const t = Math.sqrt(Math.max(0, 1 / (r * r) - h * h));
    TO.x = x + dx * t;
    TO.y = s.y + OVER;
    TO.z = z + dz * t;
    if (s.wet && !s.wet(TO.x, TO.z)) return null;
    if (s.land?.(TO.x, TO.z) && ++this.land % LAND_EACH) return null;
    return world.lineOfSight(this.at, TO);
  }
}

/**
 * Whether any of a body of water can be seen from where the eye is, or may be in a moment, walls asked (MIRROR-UNSEEN): the
 * water's mirror is drawn only then. A few rays a frame go to points all over the surface: half from the eye to what its
 * view takes in, half from ahead of it and to all sides, so that coming round a corner or turning fast the water is known
 * to be seen before it is. One ray through and it is seen; HIDDEN_AFTER frames without one and it is hidden. Seen until
 * shown otherwise.
 */
export class WaterSight {
  /** Hidden until a ray from the eye itself got through: it may have been showing already (a slit no ray had met). */
  sudden = false;
  /** Frames in a row no ray got through. */
  private dark = 0;
  private asked = false;
  private steps = 0;
  private readonly eye = new Start();
  private readonly ahead = new Start();
  private readonly way: Vec3 = { x: 0, y: 0, z: 0 };
  /** The point on the water the last ray that got through went to, once there is one. */
  private readonly last: Vec3 = { x: 0, y: 0, z: 0 };
  private known = false;
  private readonly dir: Vec3 = { x: 0, y: 0, z: 0 };

  /** Not asked for a while (out of reach, several views): the next look starts anew. */
  forget(): void {
    this.asked = false;
  }

  /** Asks this frame's rays from `eye`, whose view takes in `view`. True while the water counts as seen. */
  look(world: SightWorld, eye: Vec3, sheet: WaterSheet, view: ViewSpan): boolean {
    const at = this.eye.at;
    const mx = eye.x - at.x;
    const my = eye.y - at.y;
    const mz = eye.z - at.z;
    const w = this.way;
    if (!this.asked || Math.hypot(mx, my, mz) > JUMP) {
      this.asked = true;
      this.sudden = false;
      this.dark = 0;
      this.known = false;
      w.x = w.y = w.z = 0;
    } else {
      w.x += (mx - w.x) * 0.3;
      w.y += (my - w.y) * 0.3;
      w.z += (mz - w.z) * 0.3;
    }
    at.x = eye.x;
    at.y = eye.y;
    at.z = eye.z;
    const inside = eye.x > sheet.x0 && eye.x < sheet.x1 && eye.z > sheet.z0 && eye.z < sheet.z1;
    // Under its water, or with the head in a wall (somebody watching from anywhere): no ray tells.
    if ((inside && eye.y <= sheet.y + OVER) || world.raycastWorld(eye, UP, 0.001) !== null) {
      this.dark = 0;
      return true;
    }
    const hidden = this.dark >= HIDDEN_AFTER;
    // (Where a ray got to a moment ago one mostly still does: a single ray while the water is seen.)
    const last = !hidden && this.known && lies(this.last, sheet) ? this.last : null;
    if (last && world.lineOfSight(at, last)) {
      this.dark = 0;
      return true;
    }
    this.eye.aim(sheet);
    this.eye.narrow(view);
    this.stepAhead(world);
    this.ahead.aim(sheet);
    const size = Math.max(this.eye.size(sheet), this.ahead.size(sheet));
    let rays = this.dark < FRESH ? RAYS_SEEN : Math.min(RAYS_MOST, Math.max(RAYS_LEAST, Math.ceil(size * RAYS_PER_SR)));
    // (Tries enough for a sea that is nearly all land: The Spillway's lies open over a thirtieth of its bounds.)
    for (let tries = rays * 8; rays > 0 && tries > 0; tries--) {
      const from = tries & 1 ? this.ahead : this.eye;
      const got = from.reaches(world, sheet, tries & 2 ? last : null);
      if (got === null) continue;
      if (got) {
        if (hidden) this.sudden = from === this.eye;
        this.dark = 0;
        this.known = true;
        Object.assign(this.last, TO);
        return true;
      }
      rays--;
    }
    this.dark++;
    return this.dark < HIDDEN_AFTER;
  }

  /** Puts `ahead` where the eye may be in a moment, as far as the way there is open. */
  private stepAhead(world: SightWorld): void {
    const n = ++this.steps;
    const w = this.way;
    const t = Math.min(AHEAD, AHEAD_MOST / Math.max(1e-6, Math.hypot(w.x, w.y, w.z))) * even(n, 2);
    const a = even(n, 3) * Math.PI * 2;
    const r = ROUND * Math.sqrt(even(n, 5));
    const d = this.dir;
    d.x = w.x * t + Math.cos(a) * r;
    d.y = w.y * t + (even(n, 7) - 0.5) * 0.4;
    d.z = w.z * t + Math.sin(a) * r;
    const len = Math.hypot(d.x, d.y, d.z);
    const from = this.eye.at;
    const to = this.ahead.at;
    let free = 0;
    if (len > 1e-3) {
      d.x /= len;
      d.y /= len;
      d.z /= len;
      free = Math.max(0, (world.raycastWorld(from, d, len + 0.1) ?? len + 0.1) - 0.1);
    }
    to.x = from.x + d.x * free;
    to.y = from.y + d.y * free;
    to.z = from.z + d.z * free;
  }
}
