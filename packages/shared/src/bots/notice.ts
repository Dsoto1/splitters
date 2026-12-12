import { TICK_RATE } from '../sim/constants.ts';
import { darkFactor } from './light.ts';

/**
 * Noticing over time (owner, 2026-12-11: "if I go up stairs to a roof, the bots on the ground know I'm up there before I
 * take any shots"; docs/BOTS.md, "Noticing"). A bot doesn't know of an enemy the moment one sight line reaches them:
 * each bot keeps a meter per enemy that fills while that enemy is in sight, and only a full meter makes the sighting
 * count (perception's target, the reaction delay after it, callouts and the squad's word). The meter drains slowly
 * while they are out of sight.
 *
 * How fast it fills (a second) is NOTICE.base times one factor for each of: how far, where in the bot's view (sideways
 * and up or down), how much of the enemy shows, how they move, their stance, the bot's skill tier and how alert it is.
 * Some sightings fill it at once (BotBrain.noticeNow): very close, the enemy firing within earshot, a hit or a near
 * miss from them, a vehicle or a machine, and anyone it noticed and saw within its memory.
 *
 * Three senses on top (2026-12-12; docs/BOTS.md, "Noticing"): someone in the dark is noticed more slowly and from
 * less far (light.ts DARK), someone behind glass more slowly (THROUGH_GLASS), and how far a shot is heard, and whether it gives
 * the shooter away at once, goes by the gun's loudness (LOUD). Each has a switch (brain.ts BOT_SWITCHES darkness,
 * quietGuns, glass).
 *
 * Every number lives in NOTICE: tune there (and in each tier's `noticeRate`, profile.ts), not in the brain.
 */
export const NOTICE = {
  /** Fill a second for a standing, walking, fully shown enemy at `close` m, straight ahead and level (normal tier: 1). */
  base: 3,
  /** Noticed at once this close (m). */
  instant: 4,
  /** Up to here (m) the distance factor is `closeBoost` (near enough to notice almost at once). */
  close: 12,
  closeBoost: 4,
  /** Past `close`, the distance factor falls as (close / d) ^ distFalloff. */
  distFalloff: 1.5,
  /** Half the bot's horizontal view (rad): at its edge the view factor is `edge`, straight ahead 1. */
  halfView: (55 * Math.PI) / 180,
  edge: 0.35,
  /** Out of view, close enough to hear (brain HEARING_RANGE): footsteps, by how they move. */
  heard: 0.5,
  /**
   * Up or down from where it looks (rad; a bot walking looks about level): within `levelBand` the full rate, falling
   * linearly to `steep` at `steepAt` and beyond (a roof over a street, a cellar window below).
   */
  levelBand: (10 * Math.PI) / 180,
  steepAt: (30 * Math.PI) / 180,
  steep: 0.1,
  /**
   * How much of the enemy shows (head, chest and hips: the share of three sight lines clear): the factor is
   * shownMin + (1 - shownMin) * share ^ shownPow. A head over a parapet or a slice through a window (one in three) is
   * slow, all of them the full rate.
   */
  shownMin: 0.15,
  shownPow: 1.5,
  /** Movement (m/s): still (under `stillBelow`) `still`; faster adds `perSpeed` a m/s, up to `fastest`; in the air at least `air`. */
  stillBelow: 0.3,
  still: 0.2,
  perSpeed: 0.25,
  fastest: 1.8,
  air: 1.8,
  /** Stance (standing, crouched, prone). */
  stance: [1, 0.6, 0.35] as readonly number[],
  /**
   * Alertness (the largest that applies): in a fight (a target, or shot at or hurt in the last `edgeSeconds`), a shot
   * heard in the last `heardSeconds`, or the enemy shows where it expected someone (a remembered spot or a callout of
   * them).
   */
  fighting: 2,
  heardShot: 1.5,
  expected: 2.5,
  edgeSeconds: 3,
  heardSeconds: 5,
  /** Drain a second while out of sight. */
  decay: 0.3,
  /** A partly noticed enemy past this level draws a glance ("huh?") from a bot that isn't busy. */
  glance: 0.4,
  /**
   * Investigate, don't know: a meter past `check` (not full) sends a bot that isn't busy a few metres (`checkStep`)
   * toward where the enemy showed, to look (at most once every `checkEvery` s; the scored choices decide, so goals win).
   */
  check: 0.5,
  checkStep: 4,
  checkEvery: 4,
  /** How often (ticks) a filling enemy's share shown is cast again (three rays; between, the last share). */
  shownEvery: 12,
} as const;

/**
 * Footsteps (owner, 2026-12-11; docs/BOTS.md, "Noticing"): how far (m) a step is heard, by how one moves, and how often
 * a step is made (ticks). Crouch-walking and prone are silent; so is standing. A heard step fills an enemy's meter by
 * up to `fill` (the closer the more: fill * (1 - d / range)) and turns the bot to look; several close ones can fill
 * it. Made by the match once per mover per cadence (sim/match.ts noteSteps): no cost per bot but a pass over the list.
 */
export const STEPS = {
  sprint: 15,
  land: 15,
  walk: 7,
  /** Faster than this (m/s) on the ground is walking (a step is heard); slower is creeping (silent). */
  walkSpeed: 1.2,
  /** In the air at least this long (ticks) before a landing is heard. */
  airTicks: 20,
  sprintEvery: 18,
  walkEvery: 30,
  /** A step heard is kept this long (ticks). */
  keep: TICK_RATE / 2,
  fill: 0.45,
} as const;

/**
 * Glass (2026-12-12): someone seen through a pane (a window, a glass block; physics glassBetween, cast with the share
 * shown) fills the meter at `sight` of the rate; gunfire and footsteps heard through glass carry `hear` of their range,
 * through a wall (no clear line from the bot to the sound) `wall` of it (a wall's ray is cast only for a sound past
 * that share of its range: nearer it is heard either way).
 */
export const THROUGH_GLASS = {
  sight: 0.5,
  hear: 0.8,
  wall: 0.6,
} as const;

/**
 * Quieter guns (2026-12-12): a shot is heard over SHOT_HEARD m times its loudness: the weapon's own `heard` (content
 * weapons, a suppressed gun's), else its gunplay family's here, else its category's, times its attachments' `heard`
 * (a suppressor 0.4-0.45, a muzzle brake 1.2). A shot at least `loudEnough` gives the shooter away at once anywhere it
 * is heard (as every shot did before); a quieter one only within `quietInstant` of its range, and past that, within its
 * range, the meter on the shooter fills `quietFill` times as fast (a strong push, not at once).
 */
export const SHOT_HEARD = 45;
export const LOUD = {
  family: {
    lmg: 1.5,
    shotgun: 1.3,
    precision: 1.4,
    marksman: 1.25,
    battle_rifle: 1.2,
    revolver: 1.15,
    rifle: 1,
    smg: 0.9,
    machine_pistol: 0.9,
    pistol: 0.85,
  } as Readonly<Record<string, number>>,
  category: {
    explosive: 1.6,
    sniper: 1.3,
    shotgun: 1.3,
    rifle: 1,
    smg: 0.9,
    pistol: 0.85,
    special: 0.8,
    melee: 0.3,
  } as Readonly<Record<string, number>>,
  /** A gun with neither (a mounted gun, a tool). */
  other: 1,
  loudEnough: 0.8,
  quietInstant: 0.35,
  quietFill: 5,
} as const;

/** A gun's loudness (before attachments): its own `heard`, else its family's, else its category's. */
export function gunLoudness(def: { heard?: number; family?: string; category?: string } | null | undefined): number {
  if (!def) return LOUD.other;
  return def.heard ?? (def.family !== undefined ? LOUD.family[def.family] : undefined) ?? (def.category !== undefined ? LOUD.category[def.category] : undefined) ?? LOUD.other;
}

/** One sighting, as the meter's rate reads it. */
export interface NoticeSighting {
  /** Distance (m). */
  dist: number;
  /** Horizontal angle off where it looks (rad, 0..π). */
  off: number;
  /** Outside its view and only heard (close by, HEARING_RANGE). */
  outOfView?: boolean;
  /** Vertical angle off its look (rad; up or down). */
  rise: number;
  /** Share of the enemy shown (0..1). */
  shown: number;
  /** Speed (m/s). */
  speed: number;
  airborne?: boolean;
  stance: number;
  /** The tier's noticeRate (normal 1). */
  skill: number;
  /** Alertness (1: calm). */
  alert: number;
  /** How dark it is where they stand (light.ts; 0 lit .. 1 black; absent 0). */
  dark?: number;
  /** Seen through glass (absent: no). */
  glass?: boolean;
}

export function distanceFactor(d: number): number {
  return d <= NOTICE.close ? NOTICE.closeBoost : NOTICE.closeBoost * Math.pow(NOTICE.close / d, NOTICE.distFalloff);
}

export function viewFactor(off: number, outOfView = false): number {
  if (outOfView) return NOTICE.heard;
  const t = Math.min(1, Math.abs(off) / NOTICE.halfView);
  return 1 - (1 - NOTICE.edge) * t;
}

export function riseFactor(rise: number): number {
  const a = Math.abs(rise);
  if (a <= NOTICE.levelBand) return 1;
  if (a >= NOTICE.steepAt) return NOTICE.steep;
  return 1 - ((1 - NOTICE.steep) * (a - NOTICE.levelBand)) / (NOTICE.steepAt - NOTICE.levelBand);
}

export function shownFactor(share: number): number {
  const s = Math.max(0, Math.min(1, share));
  return NOTICE.shownMin + (1 - NOTICE.shownMin) * Math.pow(s, NOTICE.shownPow);
}

export function moveFactor(speed: number, airborne = false): number {
  const f = speed < NOTICE.stillBelow ? NOTICE.still : Math.min(NOTICE.fastest, NOTICE.still + speed * NOTICE.perSpeed);
  return airborne ? Math.max(f, NOTICE.air) : f;
}

/** The meter's fill a second for this sighting. */
export function noticeRate(s: NoticeSighting): number {
  return (
    NOTICE.base *
    distanceFactor(s.dist) *
    viewFactor(s.off, s.outOfView) *
    riseFactor(s.rise) *
    shownFactor(s.shown) *
    moveFactor(s.speed, s.airborne) *
    (NOTICE.stance[s.stance] ?? 1) *
    s.skill *
    Math.max(1, s.alert) *
    (s.dark ? darkFactor(s.dark, s.dist) : 1) *
    (s.glass ? THROUGH_GLASS.sight : 1)
  );
}

interface NoticeEntry {
  level: number;
  /** When it last filled (or was full). */
  tick: number;
  /** When it was last in sight noticed (-Infinity: never). */
  seen: number;
  /** Where it was when last looked at, and when (its speed). */
  x: number;
  y: number;
  z: number;
  at: number;
  /** Its share shown, and when cast; with it how dark it stood and whether glass was between (the senses). */
  shown: number;
  shownAt: number;
  dark: number;
  glass: boolean;
}

/**
 * One bot's meters, one per enemy it has had in sight. Decay is worked out when a meter is next read or filled (nothing
 * runs for enemies out of sight); empty ones go in `sweep`.
 */
export class NoticeMeter {
  private readonly m = new Map<number, NoticeEntry>();

  private entry(slot: number, tick: number): NoticeEntry {
    let e = this.m.get(slot);
    if (!e) this.m.set(slot, (e = { level: 0, tick, seen: -Infinity, x: NaN, y: 0, z: 0, at: -1, shown: 1, shownAt: -Infinity, dark: 0, glass: false }));
    return e;
  }

  /** The level now (0..1), its drain since it was last filled counted (`gap`: ticks it may go unfilled without draining). */
  level(slot: number, tick: number, gap = 0): number {
    const e = this.m.get(slot);
    if (!e) return 0;
    return drained(e, tick, gap);
  }

  /**
   * In sight and not yet noticed: the meter fills at `rate` a second for the time since it was last looked at (at most
   * `gap` ticks: the bot's perception interval; longer, it was out of sight and drained). Returns the new level.
   */
  fill(slot: number, tick: number, rate: number, gap: number): number {
    const e = this.entry(slot, tick);
    const was = e.tick;
    const fresh = e.level === 0 && was === tick;
    const level = fresh ? 0 : drained(e, tick, gap);
    const dt = (fresh ? gap : Math.min(gap, Math.max(0, tick - was))) / TICK_RATE;
    e.level = Math.min(1, level + rate * dt);
    e.tick = tick;
    if (e.level >= 1) e.seen = tick;
    return e.level;
  }

  /** What `fill` would make the level, without filling (nothing written). */
  wouldFill(slot: number, tick: number, rate: number, gap: number): number {
    const e = this.m.get(slot);
    const fresh = !e || (e.level === 0 && e.tick === tick);
    const level = fresh ? 0 : drained(e, tick, gap);
    const dt = (fresh ? gap : Math.min(gap, Math.max(0, tick - e.tick))) / TICK_RATE;
    return Math.min(1, level + rate * dt);
  }

  /** A footstep heard: up by `amount` (drained first), at most to full. Returns the new level. */
  bump(slot: number, tick: number, amount: number): number {
    const e = this.entry(slot, tick);
    e.level = Math.min(1, drained(e, tick, 0) + amount);
    e.tick = tick;
    if (e.level >= 1) e.seen = tick;
    return e.level;
  }

  /** Noticed at once (a shot, a hit, very close...), or still in sight once noticed. */
  full(slot: number, tick: number): void {
    const e = this.entry(slot, tick);
    e.level = 1;
    e.tick = tick;
    e.seen = tick;
  }

  /** Noticed and seen within `keep` ticks (its memory): seen again, noticed at once. */
  knownWithin(slot: number, tick: number, keep: number): boolean {
    const e = this.m.get(slot);
    return !!e && tick - e.seen <= keep;
  }

  /** Its speed (m/s) since it was last looked at, noting where it is now; NaN the first time. */
  speed(slot: number, tick: number, x: number, y: number, z: number): number {
    const e = this.entry(slot, tick);
    const dt = (tick - e.at) / TICK_RATE;
    const v = Number.isNaN(e.x) || dt <= 0 || dt > 1 ? NaN : Math.hypot(x - e.x, (y - e.y) * 0.5, z - e.z) / dt;
    if (dt > 0 || Number.isNaN(e.x)) {
      e.x = x;
      e.y = y;
      e.z = z;
      e.at = tick;
    }
    return v;
  }

  /** The share shown last cast, if cast within NOTICE.shownEvery ticks (else undefined: cast again). */
  shownRecent(slot: number, tick: number): number | undefined {
    const e = this.m.get(slot);
    return e && tick - e.shownAt < NOTICE.shownEvery ? e.shown : undefined;
  }

  setShown(slot: number, tick: number, share: number, dark = 0, glass = false): void {
    const e = this.entry(slot, tick);
    e.shown = share;
    e.shownAt = tick;
    e.dark = dark;
    e.glass = glass;
  }

  /** The darkness and glass cast with the share shown (read after shownRecent answered). */
  darkOf(slot: number): number {
    return this.m.get(slot)?.dark ?? 0;
  }

  glassOf(slot: number): boolean {
    return this.m.get(slot)?.glass ?? false;
  }

  forget(slot: number): void {
    this.m.delete(slot);
  }

  clear(): void {
    this.m.clear();
  }

  /** Meters drained empty (and not seen within `keep` ticks) go. */
  sweep(tick: number, keep: number): void {
    for (const [slot, e] of this.m) if (drained(e, tick, 0) <= 0 && tick - e.seen > keep) this.m.delete(slot);
  }

  /** Partly filled meters now (debug view): enemy and level, fullest first. */
  partial(tick: number, gap: number): { slot: number; level: number }[] {
    const out: { slot: number; level: number }[] = [];
    for (const [slot, e] of this.m) {
      const l = drained(e, tick, gap);
      if (l > 0 && l < 1) out.push({ slot, level: Math.round(l * 100) / 100 });
    }
    return out.sort((a, b) => b.level - a.level || a.slot - b.slot);
  }
}

function drained(e: NoticeEntry, tick: number, gap: number): number {
  const away = tick - e.tick - gap;
  return away > 0 ? Math.max(0, e.level - (NOTICE.decay * away) / TICK_RATE) : e.level;
}
