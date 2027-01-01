import { horizontalDistance, type Vec3 } from '../math.ts';
import type { OrderGoal } from './brain.ts';
import type { BotProfile } from './profile.ts';

/**
 * Scored choices (docs/BOTS.md, "Scored choices"; BOT_AI_PLAN.md Phase B item 1): with nobody in sight, what a bot
 * does next. Each option gets a score from the bot's personality, its health and ammo, its goal and role (OrderGoal:
 * keep to it, run, hold a place, a person's order) and distance; the best wins, and the one chosen last gets MARGIN
 * more so a bot doesn't dither between two. The brain's states stay the "how" (BotBrain.choose applies the choice).
 * A pure function of what the brain gathered: a few comparisons and multiplications a think (about 10 Hz).
 *
 * The weights keep the order the old rules had where it was tuned (keeping up hide-and-peek behind cover, then a real
 * gun when holding only a sidearm, then running on from a threat, then an enemy that slipped away, then a noise, then
 * the goal or roaming), and add what the rules lacked: a bot holding a place (a CTF defender, a hill) goes to look
 * only at what happens near the place it holds, a person's order holds the bot within a few steps of it, a carrier
 * never leaves its run, a hurt bot cares less for noises, one short of ammo less for a chase, and one on its way to a
 * goal takes the health, armour or ammo it needs close by.
 */
export const OPT_GOAL = 0;
export const OPT_ROAM = 1;
export const OPT_COVER = 2;
export const OPT_RETREAT = 3;
export const OPT_PICKUP = 4;
export const OPT_CHASE = 5;
export const OPT_NOISE = 6;
export const OPT_FIGHT = 7;
export const OPT_POST = 8;
/** Outnumbered: back to a teammate (fix 10). */
export const OPT_BACKOFF = 9;
/** A lift from a teammate, or a vehicle or gun it set off for. */
export const OPT_MOUNT = 10;
/** After a kill: holding its own sector, or back to a teammate, for a while. */
export const OPT_REGROUP = 11;
/** In a fight: closing in on an enemy that is nearly down, busy (healing, frozen) or outnumbered (pressScore). */
export const OPT_PRESS = 12;
/** An enemy slipped out of sight: waiting on the angle for them to show again, for careful bots with no objective. */
export const OPT_AMBUSH = 13;
/** An enemy slipped out of sight some way off: round by a side lane rather than straight after them (flankers). */
export const OPT_FLANK = 14;
export const OPTIONS = 15;

/**
 * The settled rules, as weights in the same table (BotBrain.pick): each is far above the weighed options below it, and
 * 1 apart, so neither MARGIN nor an easy bot's noise reorders them. From the top: a lift worth taking, hurt in a fight
 * (away), outnumbered (back to a teammate), an enemy in Overdrive close by (away), an enemy vehicle and nothing that
 * hurts it (a launcher close by), an enemy in sight (the fight), a target out of view a moment on station (still the
 * fight), the moment after a kill. With none of these the weighed options (scoreChoices) decide.
 */
export const MOUNT_WEIGHT = 17;
export const HURT_WEIGHT = 16;
export const BACKOFF_WEIGHT = 15;
export const KEEP_AWAY_WEIGHT = 14;
export const LAUNCHER_WEIGHT = 13;
export const FIGHT_WEIGHT = 10;
export const KEPT_WEIGHT = 9;
export const REGROUP_WEIGHT = 8;

/** How much more the option chosen last counts (no dithering between two close ones). */
export const MARGIN = 0.25;
/** Roaming, with nothing else to do (no objective): anything worth a look beats it. */
export const ROAM_WEIGHT = 0.3;
/**
 * An enemy that slipped out of sight, and a noise, at least: above any goal but a carrier's run and a person's order,
 * with the margin on top, so where a bot may leave its goal for one (leaveCost) it does, as it did before scores.
 */
export const CHASE_WEIGHT = 1.6;
export const NOISE_WEIGHT = 1.5;
/**
 * Keeping up hide-and-peek behind cover just after a fight, a real gun close by when holding only a sidearm, running
 * on a moment after losing sight while getting away: in that order, and above any chase.
 */
export const COVER_WEIGHT = 2.9;
export const GUN_WEIGHT = 2.75;
export const RETREAT_WEIGHT = 2.6;
/**
 * A sniper's spot (Phase B item 5): above roaming and any goal to hold (a CTF defender's flag, a hill: the spot it takes
 * looks over it), below a chase or a noise close by (on its spot it leaves only for those within POST_NOTICE).
 */
export const POST_WEIGHT = 1.35;
/** A real gun when holding only a sidearm, and a sniper's scoped gun before anything else. */
export const SCOPE_WEIGHT = 2.8;
/** On the way to an objective (OrderGoal.push): noises and enemies that slipped away only this close are worth turning aside for (m). */
export const PUSH_NOTICE = 12;
/** A bot standing on its goal (OrderGoal.stand: a hill keeper) leaves it only for something this close to its edge (m). */
export const STAND_NOTICE = 1.5;
/** Holding a place (a defender, a guard): what happens this close to it (m, past its radius) is worth going to look at. */
export const HOLD_NOTICE = 12;
/** Under a person's order: only what happens this close (m) draws the bot off it. */
export const ORDER_NOTICE = 10;
/** A member of a bot-led fireteam (OrderGoal.squad): only what happens this close (m) draws it away from its leader. */
export const SQUAD_NOTICE = 15;
/** A person's order (OrderGoal.order: the B menu's, a Fireteams order): above everything but a carrier's run, cover and a gun. */
export const ORDER_WEIGHT = 2.4;
/** Keeping with a bot leader's fireteam (OrderGoal.squad): above any objective of its own, below a fresh chase or noise. */
export const SQUAD_WEIGHT = 1.3;
/** A camper or sniper on its spot (or on its way there) leaves it only for something this close (m). */
export const POST_NOTICE = 10;

/** Pressing: an enemy with this much health and armour left, or less, is nearly down. */
export const PRESS_WEAK = 40;
/** Pressing: not from further off than this (m), not with less than this much of a magazine, or of its health. */
export const PRESS_REACH = 40;
export const PRESS_MAG = 0.35;
export const PRESS_HEALTH = 0.5;

/** What the brain gathered about a fight for the press option (BotBrain.pick). */
export interface PressInput {
  profile: BotProfile;
  /** Its read of the fight (fix 10): teammates near and itself, over enemies in sight (and teammates lost, a dry gun). */
  odds: number;
  /** Its target is nearly down (PRESS_WEAK), or busy: healing, resupplying, frozen. */
  weak: boolean;
  busy: boolean;
  /** How far off the target is (m). */
  dist: number;
  /** The magazine of the gun in hand, 0..1 (1 for a weapon without one), and its own health, 0..1. */
  mag: number;
  health: number;
}

/**
 * Pressing a fight (OPT_PRESS): close in on the target rather than trade shots from where it stands or duck behind
 * cover. Only with a reason (the target nearly down or busy, or odds of 2 to 1 or better), enough rounds in the gun and
 * most of its health; worth more to aggressive bots and less to ones that look after themselves, so with FIGHT_WEIGHT
 * and MARGIN: a default bot presses with two reasons, an aggressive one with one, a coward only with all three.
 * -Infinity: not now.
 */
export function pressScore(i: PressInput): number {
  if (i.dist > PRESS_REACH || i.mag < PRESS_MAG || i.health < PRESS_HEALTH) return -Infinity;
  if (!i.weak && !i.busy && i.odds < 2) return -Infinity;
  const p = i.profile;
  return FIGHT_WEIGHT - 0.3 + (p.aggression / 100) * 0.5 - (p.selfPreservation / 100) * 0.2 + (i.weak ? 0.3 : 0) + (i.busy ? 0.3 : 0) + Math.min(0.4, Math.max(0, i.odds - 1) * 0.2);
}

/** An ambush: for an enemy lost this near or this far (m) it isn't one (right on it; too far to matter). */
export const AMBUSH_NEAR = 6;
export const AMBUSH_FAR = 45;
/** An ambush lasts this long after the enemy was last seen (s), and this much longer for the most careful bot. */
export const AMBUSH_SECONDS = 2.5;
export const AMBUSH_CAUTION_SECONDS = 4;
/** A flank: only for an enemy lost at least this far off (m) and this fresh (s); how much it beats the straight chase. */
export const FLANK_MIN = 20;
export const FLANK_FRESH = 3;
export const FLANK_EDGE = 0.3;

/** After an enemy that got away nearly down (ChoiceInput.wounded): who goes on after it, and how much longer. */
export const WOUNDED_AGGRESSION = 60;
export const WOUNDED_CHASE = 2;

/** What the brain gathered for a choice (BotBrain.choose). */
export interface ChoiceInput {
  me: Vec3;
  goal: OrderGoal | null;
  profile: BotProfile;
  hurt: boolean;
  /** Its gun's rounds, loaded and spare, no more than a magazine. */
  lowAmmo: boolean;
  /** Behind cover, with a fight a moment ago or under fire: keeping up hide-and-peek is an option. */
  cover: boolean;
  /** Getting away from a threat it lost sight of a moment ago. */
  retreating: boolean;
  /** The pickup option's score (GUN_WEIGHT for a real gun with only a sidearm), -Infinity for none. */
  pickup: number;
  /** A sniper's spot to hold (POST_WEIGHT), -Infinity for none. */
  post: number;
  /** An enemy that slipped out of sight: where, and how long ago (s). */
  lost: { pos: Vec3; age: number } | null;
  /** One life: it was nearly down when last seen. An aggressive bot (WOUNDED_AGGRESSION) goes after it WOUNDED_CHASE times as long. */
  wounded?: boolean;
  /** A noise worth checking: where, and how long ago (s). */
  noise: { pos: Vec3; age: number } | null;
  /** Holding (or heading for) a vantage spot. */
  posted: boolean;
  /**
   * For the ambush (OPT_AMBUSH): the place the enemy was lost at is in view from here, and the bot's caution (0..1 or
   * so: BotBrain.caution). Absent: no ambush.
   */
  sees?: boolean;
  caution?: number;
  /** For the flank (OPT_FLANK): a flanker by its traits, on its own, and this sighting's draw says round the side. */
  flank?: boolean;
}

/**
 * How much a bot's objective is worth to it: a carrier's run home above everything, a person's order next, then an
 * objective to keep to (CTF attackers, an interceptor's cut-off point), one to hold (a defender's base), any other goal
 * (a hill, co-op's, a squad leader's); a little more for bots that care for objectives.
 */
export function goalWeight(g: OrderGoal, p: BotProfile): number {
  const care = (p.objectivePriority / 100) * 0.3;
  if (g.run) return 6;
  if (g.order) return ORDER_WEIGHT;
  if (g.squad) return SQUAD_WEIGHT + care;
  if (g.push) return 1 + care;
  if (g.watch) return 0.9 + care;
  return 0.8 + care;
}

/**
 * How much leaving its goal to go to `at`, `d` m away, costs a bot: nothing without one; a carrier never leaves its
 * way, a bot under a person's orders only for something within ORDER_NOTICE, one keeping to its way (OrderGoal.push)
 * only for something within PUSH_NOTICE (measured: attackers allowed anything on their way spent 29 % of their time
 * going to noises 20-50 m off, and none got to the flag); one holding a place nothing for what happens close to the
 * place it holds, more the further from it (a CTF defender doesn't leave its flag for a fight 30 m off); one standing
 * on it (OrderGoal.stand: a hill keeper) only for something on it or within STAND_NOTICE of its edge.
 */
export function leaveCost(g: OrderGoal | null, d: number, at: Vec3): number {
  if (!g) return 0;
  if (g.run) return Infinity;
  if (g.order) return d > ORDER_NOTICE ? Infinity : 0;
  if (g.squad) return d > SQUAD_NOTICE ? Infinity : 0;
  if (g.stand) return horizontalDistance(g.pos, at) - g.radius > STAND_NOTICE ? Infinity : 0;
  if (g.push) return d > PUSH_NOTICE ? Infinity : 0;
  const off = horizontalDistance(g.pos, at) - g.radius;
  return Math.min(1.6, Math.max(0, (off - HOLD_NOTICE) / 12));
}

/** Every option's score into `sc` (-Infinity: not an option now). */
export function scoreChoices(i: ChoiceInput, sc: Float32Array): void {
  const g = i.goal;
  const p = i.profile;
  sc.fill(-Infinity);
  sc[OPT_GOAL] = g ? goalWeight(g, p) : -Infinity;
  sc[OPT_ROAM] = g ? -Infinity : ROAM_WEIGHT;
  if (i.cover) sc[OPT_COVER] = COVER_WEIGHT;
  if (i.retreating) sc[OPT_RETREAT] = RETREAT_WEIGHT;
  sc[OPT_PICKUP] = i.pickup;
  sc[OPT_POST] = i.post;
  const lost = i.lost;
  if (lost && !i.hurt) {
    // An enemy that slipped out of sight: worth more to persistent bots and the fresher the sighting, less with
    // little ammo left; worth nothing once older than its persistence lets it chase.
    const most = (1 + (p.pursuitPersistence / 100) * 7) * (i.wounded && p.aggression >= WOUNDED_AGGRESSION ? WOUNDED_CHASE : 1);
    const d = horizontalDistance(i.me, lost.pos);
    if (lost.age < most && d > 1.5) sc[OPT_CHASE] = CHASE_WEIGHT + (p.pursuitPersistence / 100) * 0.4 + 0.4 * (1 - lost.age / most) - (i.lowAmmo ? 0.3 : 0) - leaveCost(g, d, lost.pos);
    if (i.posted && d > POST_NOTICE) sc[OPT_CHASE] = -Infinity;
    // Round by a side lane instead (a flanker, the enemy some way off and just lost): a little above the chase it replaces.
    if (i.flank && sc[OPT_CHASE]! > -Infinity && d > FLANK_MIN && lost.age < FLANK_FRESH) sc[OPT_FLANK] = sc[OPT_CHASE]! + FLANK_EDGE;
    // Waiting on the angle for them to show again: worth more the more careful the bot and with little ammo, less to
    // persistent ones; only with the place in view, for a few seconds, and not on a vantage spot (holding one is its own
    // option). With CHASE_WEIGHT: a marksman or a coward waits, a default bot goes after them.
    // Only with no objective or order at all (measured: allowed for a bot holding a place, King of the Hill's bots
    // waited on angles on their way to the hill, and it stood empty 12-23 % more in 4 of 4 matches).
    const caution = i.caution ?? 0;
    if (i.sees && !i.posted && !g && d > AMBUSH_NEAR && d < AMBUSH_FAR && lost.age < AMBUSH_SECONDS + caution * AMBUSH_CAUTION_SECONDS) {
      sc[OPT_AMBUSH] = CHASE_WEIGHT + 0.25 + caution * 1.2 - (p.pursuitPersistence / 100) * 0.4 + (i.lowAmmo ? 0.3 : 0);
    }
  }
  const noise = i.noise;
  if (noise) {
    // A noise: more to aggressive and curious bots and the fresher it is, less when hurt.
    const d = horizontalDistance(i.me, noise.pos);
    if (noise.age < 10 && d > 2) sc[OPT_NOISE] = NOISE_WEIGHT + (p.aggression / 100) * 0.25 + (p.exploration / 100) * 0.15 + 0.2 * (1 - noise.age / 10) - (i.hurt ? 0.6 : 0) - leaveCost(g, d, noise.pos);
    if (i.posted && d > POST_NOTICE) sc[OPT_NOISE] = -Infinity;
  }
}

/** The best option (the one chosen last counts MARGIN more); with none, the goal or roaming. */
export function bestChoice(sc: Float32Array, last: number, hasGoal: boolean): number {
  let best = -1;
  let top = -Infinity;
  for (let i = 0; i < OPTIONS; i++) {
    const v = sc[i]! + (i === last && sc[i]! > -Infinity ? MARGIN : 0);
    if (v > top) {
      top = v;
      best = i;
    }
  }
  return best < 0 ? (hasGoal ? OPT_GOAL : OPT_ROAM) : best;
}
