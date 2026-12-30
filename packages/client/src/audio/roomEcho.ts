import type { LiquidBox, Vec3 } from '@tiletrigger/shared';

/**
 * Interiors sound like interiors (docs/AUDIO.md, "Interiors sound like interiors"; QUEUE, owner 2026-12-01 "a and b"):
 * what is under a roof rings in a room echo, small or large by the room, and the listener's own room fades the
 * outdoor ambience bed down and the map's indoor bed in. Pure logic here; the view probes the level (game/view.ts
 * roomShape), AudioSystem owns the two convolvers, SessionAudio and the ambience bed read the answers.
 */

/**
 * The room echoes (AudioSystem's convolvers): a room, an office, a corridor; a hall, a gym, a hangar; a high hall of
 * stone (a chapel, a crypt, a cavern); a pool under a roof.
 */
export type RoomSize = 'small' | 'large' | 'nave' | 'pool';
/** Every echo there is: the rooms', and outdoors a street's and the hills' (far gunfire: audio/surroundings.ts). */
export type EchoPlace = RoomSize | 'street' | 'hills';

/**
 * A room as the probe measured it: `height`, the roof's (or the floor above's) height over the point; `span`, how far
 * across it is (the geometric mean of its widths along four lines through the point, so a long corridor counts as
 * narrow); `enclosed`, how many of the eight level rays met a wall within ROOM.reach; `kind`, a room with a sound of its
 * own whatever its size (naveOf, besidePool).
 */
export interface RoomShape {
  height: number;
  span: number;
  enclosed: number;
  kind?: 'nave' | 'pool';
}

export const ROOM = {
  /** How far (m) the probe looks up for a roof and out for walls. */
  up: 40,
  reach: 24,
  /** A point counts as indoors with a level box over it and walls on at least this many of the eight sides (a porch roof or a bus shelter isn't a room). */
  enclosed: 5,
  /** Or, in the middle of a room wider than the reach (a hangar), roof still overhead this far (m) out on all four sides. */
  wideRoof: 10,
  /** A roof this high (m) over the point (a head, a muzzle: a room about 6.5 m tall), or a room this wide across, rings in the large echo. */
  largeHeight: 5,
  largeSpan: 14,
  /** A large room of stone rings like a chapel when it is this high (m, floor to ceiling) here or somewhere within this far (m), and at least this share of its walls (its windows apart) is stone. */
  naveHeight: 9,
  naveOut: 8,
  naveStone: 0.6,
  /** Water under the same roof, in sight and no farther than this (m) out, and this much above or below the point: a pool hall. */
  poolOut: 8,
  poolUp: 3,
  poolDown: 6,
  /** The listener's room: probed this often (s); the indoor level eases over about a second each way. */
  every: 0.25,
  fadeSeconds: 1,
  /** Sources' rooms: cached on a grid of this many metres for this long (ms), at most this many cells. */
  cell: 2,
  cacheMs: 2000,
  cacheMax: 256,
  /** Sounds farther than this (m) from you aren't given a room (their echo would be lost in the distance; it saves the probes). */
  far: 60,
  /** The echo send (the convolver's input level) of a sound under a roof, by room: times its group's share (echoShareOf). All impulses carry the same energy (echoImpulse), so these set how wet each room is: a chapel's longer ring is no louder than a hall's, only longer. */
  send: { small: 0.05, large: 0.075, nave: 0.075, pool: 0.075 } as Readonly<Record<RoomSize, number>>,
} as const;

/** Which echo a room takes. */
export function roomSizeOf(shape: Pick<RoomShape, 'height' | 'span' | 'kind'>): RoomSize {
  return shape.kind ?? sizeOf(shape);
}

function sizeOf(shape: Pick<RoomShape, 'height' | 'span'>): 'small' | 'large' {
  return shape.height >= ROOM.largeHeight || shape.span >= ROOM.largeSpan ? 'large' : 'small';
}

/**
 * A room from the probe's rays: `up`, the distance to a level box overhead (null: open sky, terrain or a tree's
 * limbs, which aren't a roof); `around`, the distance to a wall along eight level directions, in pairs of opposite
 * ones (0 and 4, 1 and 5, …; null: nothing within ROOM.reach); `wideRoof`, asked only when walls are few: whether the
 * roof still covers ROOM.wideRoof metres out on all four sides (the middle of a hangar, not a porch). Null when it
 * isn't a room.
 */
export function roomFromRays(up: number | null, around: readonly (number | null)[], wideRoof?: () => boolean): RoomShape | null {
  if (up === null) return null;
  let enclosed = 0;
  for (const d of around) if (d !== null) enclosed++;
  if (enclosed < ROOM.enclosed && !wideRoof?.()) return null;
  // Widths across four lines through the point (a miss: the reach), then their geometric mean.
  let logSum = 0;
  const pairs = Math.floor(around.length / 2);
  for (let i = 0; i < pairs; i++) logSum += Math.log(Math.max(0.5, (around[i] ?? ROOM.reach) + (around[i + pairs] ?? ROOM.reach)));
  return { height: up, span: Math.exp(logSum / Math.max(1, pairs)), enclosed };
}

/**
 * How much of a sound goes to the room echo under a roof (0: none), as a share of ROOM.send: shots, steps, landings,
 * reloads and handling, impacts, bounces, breaks, bodies falling, doors; your own and everyone else's. Not the
 * interface, the announcer, music, the steady loops and beds, or a near miss's whizz. Explosions send their own
 * (audio/explosionLayers.ts), in the room's size.
 */
export function echoShareOf(id: string): number {
  const dot = id.indexOf('.');
  const head = dot < 0 ? id : id.slice(0, dot);
  switch (head) {
    case 'fire':
      return id === 'fire.knife' ? 0.5 : 1;
    case 'footstep':
    case 'land':
      return 0.7;
    case 'reload':
    case 'dryfire':
    case 'weapon':
    case 'throw':
    case 'foley':
    case 'water':
      return 0.6;
    case 'trap':
      return 0.7;
    case 'blood':
      return 0.5;
    case 'impact':
    case 'bounce':
    case 'break':
    case 'knife':
      return 0.9;
    case 'death':
    case 'voice':
    case 'creature':
    case 'door':
    case 'glass':
      return 0.8;
    case 'vehicle':
      return id === 'vehicle.crash' ? 0.8 : 0;
    default:
      return 0;
  }
}

/** The listener's indoor level (0 out in the open, 1 inside) after `dt` seconds toward `inside`: a steady ease over ROOM.fadeSeconds. */
export function indoorStep(level: number, inside: boolean, dt: number): number {
  const step = Math.max(0, dt) / ROOM.fadeSeconds;
  return inside ? Math.min(1, level + step) : Math.max(0, level - step);
}

/** A ray cast into the level's static shapes (the effects world's): the distance, and the level box hit if it was one (not terrain or a tree), or a tree's or a rock's surface. */
export type LevelRay = (from: Vec3, dir: Vec3, maxDist: number) => LevelHit | null;
export interface LevelHit {
  dist: number;
  box?: unknown;
  surface?: unknown;
}

/** What a map's rooms are made of (game/fxMap.ts roomLook): what a level ray struck, and the map's water. */
export interface RoomLook {
  wall(hit: LevelHit, from: Vec3, dir: Vec3): 'stone' | 'glass' | 'other';
  water: readonly LiquidBox[];
}

const UP: Vec3 = { x: 0, y: 1, z: 0 };
const DOWN: Vec3 = { x: 0, y: -1, z: 0 };
/** Eight level directions, in opposite pairs (0 and 4, 1 and 5, …). */
const AROUND: readonly Vec3[] = Array.from({ length: 8 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 4), y: 0, z: Math.sin((i * Math.PI) / 4) }));
const rays: (number | null)[] = new Array(8).fill(null);
const walls: (LevelHit | null)[] = new Array(8).fill(null);

/**
 * The room at `at` (game/view.ts roomShape; null: not indoors): a level box straight overhead within ROOM.up (terrain
 * and trees' limbs aren't a roof) and walls on most of eight level sides within ROOM.reach, or the roof going on
 * ROOM.wideRoof metres all round (a hangar's middle). Nine ray casts, four more only where walls are few; with `look`,
 * up to eight more in a large room of stone and two beside water.
 */
export function probeRoom(cast: LevelRay, at: Vec3, look?: RoomLook | null): RoomShape | null {
  const up = cast({ x: at.x, y: at.y + 0.2, z: at.z }, UP, ROOM.up);
  if (!up?.box) return null;
  // Level rays a little above the point (feet, a muzzle, an impact), kept under the roof.
  const y = at.y + Math.min(0.5, Math.max(0, up.dist - 0.1));
  for (let i = 0; i < 8; i++) {
    const hit = cast({ x: at.x, y, z: at.z }, AROUND[i]!, ROOM.reach);
    rays[i] = hit ? hit.dist : null;
    walls[i] = hit;
  }
  const shape = roomFromRays(up.dist + 0.2, rays, () => {
    for (let i = 0; i < 8; i += 2) {
      const d = AROUND[i]!;
      if (!cast({ x: at.x + d.x * ROOM.wideRoof, y: at.y + 0.2, z: at.z + d.z * ROOM.wideRoof }, UP, ROOM.up)?.box) return false;
    }
    return true;
  });
  if (shape && look) {
    if (besidePool(cast, at, look.water)) shape.kind = 'pool';
    else if (sizeOf(shape) === 'large' && naveOf(cast, { x: at.x, y, z: at.z }, look)) shape.kind = 'nave';
  }
  return shape;
}

/**
 * A high hall of stone (a chapel, a crypt, a cavern), by the walls the probe just met (`walls`, `rays`) from `from`:
 * most of them stone (glass says nothing: a chapel has windows, and so has an office tower), and high from floor to
 * ceiling at the point or a few steps out (under a chapel's side arches or up on its gallery you are still in the chapel).
 */
function naveOf(cast: LevelRay, from: Vec3, look: RoomLook): boolean {
  let met = 0;
  let stone = 0;
  for (let i = 0; i < 8; i++) {
    const hit = walls[i];
    const of = hit ? look.wall(hit, from, AROUND[i]!) : 'glass';
    if (of === 'glass') continue;
    met++;
    if (of === 'stone') stone++;
  }
  if (stone < 3 || stone < met * ROOM.naveStone) return false;
  for (let i = -1; i < 8; i++) {
    const out = i < 0 ? 0 : Math.min(ROOM.naveOut, (rays[i] ?? ROOM.reach) * 0.6);
    const d = AROUND[Math.max(0, i)]!;
    const at = { x: from.x + d.x * out, y: from.y, z: from.z + d.z * out };
    const over = cast(at, UP, ROOM.up);
    if (over?.box && over.dist + (cast(at, DOWN, ROOM.up)?.dist ?? 0) >= ROOM.naveHeight) return true;
  }
  return false;
}

/** Whether a pool lies in the same room as `at`: water near by, nothing between you and the air over it, and a roof over that. */
function besidePool(cast: LevelRay, at: Vec3, water: readonly LiquidBox[]): boolean {
  for (const w of water) {
    const top = w.max.y;
    if (at.y > top + ROOM.poolDown || at.y < top - ROOM.poolUp) continue;
    // The nearest place over the water, a little in from its edge.
    const x = Math.min(w.max.x - inFrom(w.max.x - w.min.x), Math.max(w.min.x + inFrom(w.max.x - w.min.x), at.x));
    const z = Math.min(w.max.z - inFrom(w.max.z - w.min.z), Math.max(w.min.z + inFrom(w.max.z - w.min.z), at.z));
    const out = Math.hypot(x - at.x, z - at.z);
    if (out > ROOM.poolOut) continue;
    const over = { x, y: top + 0.6, z };
    if (!cast(over, UP, ROOM.up)?.box) continue;
    const from = { x: at.x, y: Math.max(at.y, top) + 0.6, z: at.z };
    const d = { x: over.x - from.x, y: over.y - from.y, z: over.z - from.z };
    const len = Math.hypot(d.x, d.y, d.z);
    if (len < 0.1 || !cast(from, { x: d.x / len, y: d.y / len, z: d.z / len }, len)) return true;
  }
  return false;
}
const inFrom = (width: number): number => Math.min(0.5, width / 2);

/** A probe of the level at a point (game/view.ts roomShape): the room there, or null outside. */
export type RoomProbe = (at: Vec3) => RoomShape | null;

/**
 * The rooms sounds come from: probed once per ROOM.cell-metre cell and kept ROOM.cacheMs, so a burst of fire from
 * one spot costs one probe (a handful of ray casts) and 110 shots a second cost a few. Allocation-free on a hit.
 */
export class RoomCache {
  private readonly cells = new Map<number, { size: RoomSize | null; at: number }>();
  probes = 0;
  constructor(private readonly probe: RoomProbe) {}

  /** The echo for a sound at `at` (null: not under a roof). */
  sizeAt(at: Vec3, now: number): RoomSize | null {
    const c = ROOM.cell;
    // A cell key from the rounded coordinates (±2 km, 4 m of height steps: plenty for a map).
    const key = ((Math.round(at.x / c) + 1024) * 2048 + (Math.round(at.z / c) + 1024)) * 512 + (Math.round(at.y / c) + 256);
    const hit = this.cells.get(key);
    if (hit && now - hit.at < ROOM.cacheMs) return hit.size;
    const shape = this.probe(at);
    this.probes++;
    const size = shape ? roomSizeOf(shape) : null;
    if (hit) {
      hit.size = size;
      hit.at = now;
    } else {
      if (this.cells.size >= ROOM.cacheMax) this.cells.clear();
      this.cells.set(key, { size, at: now });
    }
    return size;
  }

  clear(): void {
    this.cells.clear();
  }
}

/**
 * The listener's room: probed every ROOM.every seconds, its indoor level eased (the beds' crossfade follows it), its
 * last room kept for your own sounds' echo.
 */
export class ListenerRoom {
  level = 0;
  inside = false;
  shape: RoomShape | null = null;
  private lastProbe = -Infinity;
  private lastAt = 0;
  constructor(private readonly probe: RoomProbe) {}

  update(ear: Vec3, now: number): void {
    const dt = this.lastAt ? Math.min(0.25, (now - this.lastAt) / 1000) : 0;
    this.lastAt = now;
    if ((now - this.lastProbe) / 1000 >= ROOM.every) {
      this.lastProbe = now;
      this.shape = this.probe(ear);
      this.inside = !!this.shape;
    }
    this.level = indoorStep(this.level, this.inside, dt);
  }

  /** The echo your own sounds take now (null: outdoors). */
  get size(): RoomSize | null {
    return this.shape ? roomSizeOf(this.shape) : null;
  }

  reset(): void {
    this.level = 0;
    this.inside = false;
    this.shape = null;
    this.lastProbe = -Infinity;
    this.lastAt = 0;
  }
}
