import { perfOn } from './perfSwitches.ts';

/**
 * Where wrapped splats go and how long they live (owner, 2026-12-05; docs/LOOK.md, "Splats"): pure, no Babylon, so
 * tests read it. splatDecals.ts builds the decals; this decides which meshes they are laid on, the second decal a
 * splash leaves on a wall beside it, the cap on how many lie at once, and each one's look over its life.
 */

export interface V3 {
  x: number;
  y: number;
  z: number;
}

/** What a ray found: how far along it, and the surface's normal there (EffectsWorld.raycast's answer). */
export type Raycast = (from: V3, dir: V3, max: number) => { dist: number; normal: V3 } | null;

/** A splat to build: where, facing out of what surface, how big across (m), and its form (`drip` on a wall). */
export interface Placement {
  at: V3;
  normal: V3;
  size: number;
  form: 'pool' | 'drip';
}

/** A surface this steep or more (its normal this near level) is a wall: a splat on it is a drip. */
export const WALL_NORMAL_Y = 0.5;

/** The form a splat takes on a surface with this normal: a pool on a floor or slope, a drip down a wall. */
export const formFor = (normal: V3): 'pool' | 'drip' => (Math.abs(normal.y) < WALL_NORMAL_Y ? 'drip' : 'pool');

/** A wall a splash runs down stands at least this high over the splat (m): a kerb or a step isn't one. */
export const WALL_HIGH = 0.5;

/** The most a splash's drip on a wall is across (m). */
export const DRIP_MAX = 1;

/** Directions round a ground splat that it looks along for a wall to splash onto. */
const RING = 8;

/**
 * The second decal a ground splash leaves on a wall it reaches (owner: "a splash near a wall leaves a second decal on
 * the wall"): rays out level from just above the splat, in `RING` directions (the splash's own direction first, when
 * it has one), as far as `reach` of the splat's size. The nearest wall gets a drip, a little smaller than the splat and
 * its middle a hand above the floor (so its drips run down to the floor). Null on a wall splat, or with no wall near.
 */
export function wallSplash(main: Placement, raycast: Raycast, from?: V3 | null, reach = 0.45): Placement | null {
  if (main.form === 'drip') return null;
  const lift = 0.12;
  const start = { x: main.at.x + main.normal.x * lift, y: main.at.y + main.normal.y * lift, z: main.at.z + main.normal.z * lift };
  const max = main.size * reach;
  const dirs: V3[] = [];
  const fl = from ? Math.hypot(from.x, from.z) : 0;
  if (from && fl > 1e-3) dirs.push({ x: from.x / fl, y: 0, z: from.z / fl });
  for (let i = 0; i < RING; i++) dirs.push({ x: Math.cos((i / RING) * Math.PI * 2), y: 0, z: Math.sin((i / RING) * Math.PI * 2) });
  let best: { d: V3; dist: number; normal: V3 } | null = null;
  for (const d of dirs) {
    const hit = raycast(start, d, max);
    if (!hit || Math.abs(hit.normal.y) >= WALL_NORMAL_Y) continue;
    // A wall, not a kerb or a step: it stands as high as the drip would hang.
    const high = raycast({ x: start.x, y: start.y + WALL_HIGH, z: start.z }, d, hit.dist + 0.15);
    if (!high || Math.abs(high.normal.y) >= WALL_NORMAL_Y) continue;
    // The splash's own direction wins a near tie (it is where the fluid was going).
    if (!best || hit.dist < best.dist - 0.05) best = { d, dist: hit.dist, normal: hit.normal };
  }
  if (!best) return null;
  // (A big patch's splash up a wall is still a splash: a metre at most.)
  const size = Math.min(DRIP_MAX, main.size * (0.55 + 0.25 * (1 - best.dist / max)));
  return {
    at: { x: start.x + best.d.x * best.dist, y: main.at.y + size * 0.3, z: start.z + best.d.z * best.dist },
    normal: best.normal,
    size,
    form: 'drip',
  };
}

/** What a mesh is, for choosing what splats are laid on. */
export interface ReceiverInfo {
  name: string;
  enabled: boolean;
  visible: boolean;
  /** Drawn by the camera (its layer mask meets the camera's): shadow-only copies aren't. */
  drawn: boolean;
  skinned: boolean;
  /** Its material's alpha (glass, water, effects are see-through): 1 when opaque or none. */
  alpha: number;
  renderingGroupId: number;
  /** Under the first-person view or the far backdrop. */
  outside: boolean;
  metadata: Record<string, unknown> | null;
}

/**
 * Is this mesh something a splat is laid on: the drawn, still world (terrain, roads and paths, floors, kerbs, walls,
 * props, trees), not characters (skinned), effects, see-through glass and water, shadow-only copies, the far backdrop,
 * the first-person view, splats themselves, things that break or fade away (a decal would hang in the air), or what
 * moves or is carried (`NO_SPLAT`: held guns, worn gear, pickups, rounds in flight).
 */
export function receives(m: ReceiverInfo): boolean {
  if (!m.enabled || !m.visible || !m.drawn || m.skinned || m.outside || m.renderingGroupId !== 0) return false;
  if (m.alpha < 0.99) return false;
  const md = m.metadata;
  if (md && (md.effect || md.splat || md.breakable || md.propFade || md.shadowProxy || md.envShadow || md.pickupBatch || md[NO_SPLAT])) return false;
  if (m.name.startsWith('foliage') || m.name.startsWith('backdrop_')) return false;
  return true;
}

/**
 * The metadata key that keeps splats off a node and everything under it: what moves or is carried (a player's body
 * and what it holds or wears, the first-person view, pickups spinning on their rings, rounds in flight). A splat is
 * laid in the world and stays where it landed, so one on a thing that moves on would hang in the air behind it.
 */
export const NO_SPLAT = 'noSplat';

/** Mark a node (and so everything under it) as never taking a splat (`NO_SPLAT`); returns it. */
export function keepSplatsOff<T extends { metadata: unknown }>(node: T): T {
  node.metadata = { ...((node.metadata as Record<string, unknown> | null) ?? {}), [NO_SPLAT]: true };
  return node;
}

/**
 * Vehicles and turrets, ammo boxes, every round in flight, chunks thrown about and a blast's plain ball take no mark
 * (`?perfoff=markmovers`: as before). Their models are fine ones (a tank 40,000 triangles, an ammo box 15,000): they took up
 * all a mark may be made of, so a blast beside one left nothing on the ground, and shreds in the air once it had gone.
 */
export const noMarks = <T extends { metadata: unknown }>(node: T): T => (perfOn('markmovers') ? keepSplatsOff(node) : node);

/**
 * Is this node, or anything it hangs from, kept free of splats (`NO_SPLAT`, or a pickup batch)? Walks the parents
 * (a gun held in a hand hangs from the body's root, a pickup's model from its spinning node).
 */
export function underNoSplat(node: { metadata?: unknown; parent: unknown } | null): boolean {
  for (let n = node; n; n = n.parent as typeof n) {
    const md = n.metadata as Record<string, unknown> | null | undefined;
    if (md && (md[NO_SPLAT] || md.pickupBatch)) return true;
  }
  return false;
}

/** How a splat looks over its life (shared look data: content/vfx.json map.splats). */
export interface SplatLife {
  /** Seconds it spreads in over from the hit. */
  spread: number;
  /** Seconds it stays (pinned ones, a hazard's patch, as long as it lasts). */
  stay: number;
  /** Seconds its gloss goes over (from wet to dry), ending `stay` in. */
  dry: number;
  /** Seconds it fades out over after `stay` (and when the cap pushes it out). */
  fade: number;
}

/** A splat's look `age` seconds in: `spread` its size (0..1), `wet` its gloss (1 wet .. 0 dry), `alpha` its colour. */
export interface SplatState {
  spread: number;
  wet: number;
  alpha: number;
}

/**
 * A splat's look at `age` seconds (owner: spread in over ~0.25 s from the hit; fade gloss first, then colour, over
 * their life). `out`: seconds since it began to go (pushed out by the cap, or its hazard over), or null. A pinned
 * splat (`pinned`) neither dries nor fades until it goes.
 */
export function splatState(age: number, life: SplatLife, pinned = false, out: number | null = null): SplatState {
  const t = Math.max(0, Math.min(1, age / life.spread));
  // Eased out: quick at first, settling (a splash runs out and stops).
  const spread = 1 - (1 - t) * (1 - t) * (1 - t);
  const dryFrom = life.stay - life.dry;
  let wet = pinned ? 1 : Math.max(0, Math.min(1, 1 - (age - dryFrom) / life.dry));
  let alpha = pinned ? 1 : Math.max(0, Math.min(1, 1 - (age - life.stay) / life.fade));
  if (out !== null) {
    // Going early: gloss first (over the first half), then colour.
    const k = Math.max(0, Math.min(1, out / life.fade));
    wet = Math.min(wet, Math.max(0, 1 - k * 2));
    alpha = Math.min(alpha, 1 - k);
  }
  return { spread, wet, alpha };
}

/** Is a splat gone (faded out)? */
export function splatGone(age: number, life: SplatLife, pinned = false, out: number | null = null): boolean {
  if (out !== null && out >= life.fade) return true;
  return !pinned && age >= life.stay + life.fade;
}

/**
 * Which splats the cap sends out: past `cap` lying (not already going), the oldest unpinned ones first; a hazard's
 * pinned patch goes only when every other one already has. `list` oldest first. Returns their indices.
 */
export function overCap(list: readonly { pinned: boolean; going: boolean }[], cap: number): number[] {
  let lying = 0;
  for (const s of list) if (!s.going) lying++;
  const out: number[] = [];
  for (let pass = 0; pass < 2 && lying > cap; pass++) {
    for (let i = 0; i < list.length && lying > cap; i++) {
      const s = list[i]!;
      if (s.going || out.includes(i) || (pass === 0 && s.pinned)) continue;
      out.push(i);
      lying--;
    }
  }
  return out;
}

/**
 * Which optional splats (a hit's splash, a spray's specks) are built, whatever the frame rate (fix batch 2026-12-05h:
 * St. Jasper's at 57 players went from ~38 to ~26 fps once splats became wrapped decals, effects 5.9 ms a frame). A
 * decal costs a millisecond or more to build, and the old rule (three a frame) let a fast frame rate build ninety a
 * second in a big fight. Now: a bucket of `perSecond` refilled with time (at most `burst` at once), no more once this
 * frame's splat building took `frameMs`, and none farther than `reach` (m) from the camera (a speck there is a pixel
 * or two). A kill's pool is not optional and always lands; it still counts toward the frame's time.
 */
export class SplatBudget {
  private tokens: number;
  private frameMs = 0;
  constructor(readonly o: { perSecond: number; burst: number; frameMs: number; reach: number } = SPLAT_BUDGET) {
    this.tokens = o.burst;
  }

  /**
   * The frame governor's level (frameGovernor.ts, 0..1): at its full level half as many a second, half the frame's
   * time, and a third less reach (20 m); the near splats a fight leaves stay.
   */
  private load = 0;

  /** A new frame, `dt` seconds after the last; `load` the frame governor's level. */
  frame(dt: number, load = 0): void {
    this.load = Math.max(0, Math.min(1, load));
    this.tokens = Math.min(this.o.burst, this.tokens + Math.max(0, dt) * this.o.perSecond * (1 - 0.5 * this.load));
    this.frameMs = 0;
  }

  /** Whether an optional splat `dist` metres from the camera may be built now. */
  allows(dist: number): boolean {
    return this.tokens >= 1 && this.frameMs < this.o.frameMs * (1 - 0.5 * this.load) && dist <= this.o.reach * (1 - this.load / 3);
  }

  /** Whether this frame's splat building time is not yet spent (a `later` splat is built now). */
  room(): boolean {
    return this.frameMs < this.o.frameMs * (1 - 0.5 * this.load);
  }

  /** A splat was built, taking `ms` (`optional`: it spends a token). */
  spent(ms: number, optional: boolean): void {
    this.frameMs += ms;
    if (optional) this.tokens -= 1;
  }
}

/** The optional splats' budget (SplatBudget): 8 a second, 3 at once, 1.5 ms of building a frame, 30 m from the camera. */
export const SPLAT_BUDGET = { perSecond: 8, burst: 3, frameMs: 1.5, reach: 30 };
