/**
 * Architectural maximum (MASTER_SPEC_V2 §3.4): a dedicated host's 64 v 64 since performance round 4 (docs/PERF_96.md;
 * 96 before). Never hard-code a smaller structural limit; actor IDs past the slots are NPCs' (NPC_ID_BASE, 1000).
 */
export const MAX_PLAYER_SLOTS = 128;

/**
 * Most friends (people, not bots) who can join a game a browser hosts (Host
 * game, Go online): the host's upload carries every friend's snapshots, so
 * that is the limit there. Bots fill the match up to BROWSER_MAX_PLAYERS
 * (32 v 32). A policy for browser hosts, not a structural limit.
 */
export const BROWSER_HOST_MAX_GUESTS = 10;

/**
 * Most players (you, friends and bots) in a match a browser runs (offline,
 * Host game): every bot thinks and every character draws on that one
 * computer. 32 v 32 since performance round 4 (docs/PERF_96.md: a crowd's
 * animation a fifth cheaper, smoothed far characters, 64 bots' thinking about
 * 1.3 ms a tick in the worker); past 24 v 24 an ordinary laptop may stutter,
 * and Match Setup says so (setupFit). Dedicated hosts take MAX_PLAYER_SLOTS (64 v 64).
 * A policy for browsers, not a structural limit (load tests still ask for
 * more with ?bots=). Phones keep to 16 (client touchDevice.ts).
 */
export const BROWSER_MAX_PLAYERS = 64;

export const TICK_RATE = 60;
/**
 * Openings (doors, walls that block paths until broken) a map's navmesh can mark, one flag bit each (bits 1..14; bit 0
 * is walkable ground). The first bit the openings leave free is ground that has gone (NavWorld.goneFlag). The 14th
 * gives its bit to that if it is a window's (Scenario.places); with 14 doors and boards or more there is none to spare,
 * and gone ground isn't tracked (QUEUE GR-B2).
 */
export const OPENING_BITS = 14;
/** The navmesh flag of lift rides (bit 15): a route asked for without it keeps off lifts (a bot tired of waiting for one). */
export const LIFT_FLAG = 1 << 15;
export const TICK_DT = 1 / TICK_RATE;
/** Server sends a snapshot every N ticks (30 Hz at 60 Hz simulation). */
export const SNAPSHOT_INTERVAL_TICKS = 2;

export const PLAYER = {
  radius: 0.4,
  height: 1.8,
  eyeHeight: 1.6,
  /** Walking pace; sprinting is faster (SPRINT), crouching and prone slower (STANCES). */
  runSpeed: 5.2,
  jumpSpeed: 7,
  gravity: 20,
  maxStepHeight: 0.3,
  maxSlopeDegrees: 50,
  maxHealth: 100,
  /** Falling below this height kills the player. */
  killY: -40,
} as const;

/** The bots' navmesh's cell (m; nav/index.ts). */
export const NAV_CELL = 0.2;
/**
 * The steepest ground that players and bots both walk (metres up a metre): PLAYER.maxSlopeDegrees for players; the bots'
 * navmesh ends earlier (37 degrees), as Recast drops a cell whose neighbours on either side lie more than a step apart.
 */
export const WALK_SLOPE = Math.min(Math.tan((PLAYER.maxSlopeDegrees * Math.PI) / 180), PLAYER.maxStepHeight / (2 * NAV_CELL));

/**
 * Hitbox margin (owner, 2026-11-04: generous padding): added to every measured hit shape (sim/hitbox.ts) so players'
 * hit rates and TTK stay about where they were with the old 0.8 m-wide capsule, while each look keeps its own
 * proportions (a small or thin look is still a smaller target). Metres at a 1.8 m body, scaled with the body's size:
 * `body` widens the torso, legs and arms, `head` the head sphere.
 */
export const HITBOX_MARGIN = { body: 0.18, head: 0.12 } as const;

/** Standing, crouching and prone: body height, eye height and speed (× runSpeed). */
/**
 * Character sizes. Small: a smaller, quicker target that fits through gaps
 * others must crouch for, with less health. Large: a bigger, slower target
 * that must crouch under some openings, with more health. `scale` sizes the
 * body (height, width, eyes); match setting `bodySizes: false` makes everyone standard.
 */
export type BodySize = 'small' | 'standard' | 'large';
export const BODY_SIZES: Record<BodySize, { scale: number; speed: number; health: number; label: string }> = {
  small: { scale: 0.78, speed: 1.06, health: 85, label: 'Small' },
  standard: { scale: 1, speed: 1, health: 100, label: 'Standard' },
  large: { scale: 1.18, speed: 0.94, health: 115, label: 'Large' },
};

export const STANCES = [
  { height: 1.8, eye: 1.6, speed: 1 },
  { height: 1.2, eye: 1.02, speed: 0.48 },
  { height: 0.8, eye: 0.42, speed: 0.22 },
] as const;
export type Stance = 0 | 1 | 2;

/** How a body gets about (CharacterLook.locomotion): absent, it walks; `roll`, a glider (a robot on a ball); `hover`, a floater. */
export type Locomotion = 'roll' | 'hover';

/**
 * The stance a body can take of the one asked for (owner, 2026-11-28): floaters (`hover`) stay upright, so crouch and
 * prone do nothing (nor the slide or the crouched roll); gliders (`roll`) can't crouch (the crouch key does nothing)
 * but go prone. Walkers take any. Movement, the bots' choices and so the camera, hit shapes and HUD follow it.
 */
export function stanceFor(locomotion: Locomotion | undefined, want: Stance): Stance {
  if (!locomotion || want === 0) return want;
  if (locomotion === 'hover') return 0;
  return want === 1 ? 0 : want;
}

/** Sprinting: faster forward running that drains stamina (1 = full), which comes back after a short rest. */
export const SPRINT = {
  speed: 1.5,
  /**
   * Stamina used and recovered per second: a full bar is about 8 s of sprinting (owner, 2026-12-11, core-feel review M7,
   * decision 9a): 8.3 s as stepped, the bar moving in thousandths (a tick's 0.00208 is 0.002). It was 0.22: 4.15 s.
   */
  drain: 0.125,
  regen: 0.3,
  /** Seconds without sprinting before stamina starts coming back (was 0.8). */
  rest: 0.2,
  /**
   * Run dry and you can't sprint again until it's back to this (was 0.25): with the rest, half a second out of breath
   * (it was 1.6 s).
   */
  restart: 0.09,
} as const;

/** Positions/velocities are quantised to this step on the server so clients can replay predicted input exactly. */
export const STATE_QUANTUM = 1000;
export const quantize = (v: number): number => Math.round(v * STATE_QUANTUM) / STATE_QUANTUM;

/**
 * Capture the Flag, spawns off the flag (owner, 2026-12-13; sim/modes/ctf.ts ctfSpawnSpots): a team never spawns within
 * this many metres (flat) of its own flag's base, at its own spawn points or beside a teammate, so its respawns don't
 * make up half the flag's defence; a team whose spawn points are all that close uses the farther half of them. Every
 * CTF map, no map edits: MapMaker warns about such spawns (map/validateScenario.ts, ctf.spawn_near_flag).
 */
export const CTF_SPAWN_CLEAR = 20;

/** Touching a flag: within this many metres of it (horizontally), and close in height (modes/ctf.ts; the client's ring round a flag to step out of). */
export const FLAG_TOUCH_RADIUS = 1.3;
