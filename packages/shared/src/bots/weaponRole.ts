import type { WeaponDefinition } from '../sim/weapons.ts';
import { TICK_RATE } from '../sim/constants.ts';
import { hasTag, type BotProfile } from './profile.ts';

/**
 * Bot jobs by weapon (docs/BOTS.md, "Jobs by weapon"; docs/bots/2026-12-11-roles.md). Outside the Team Fortress-style
 * Classes setting there are no classes, so a bot's job follows what it carries (owner, 2026-12-11):
 *
 * - **recon** (sniper and marksman rifles): overwatch from high spots, spotting for the team, moving after kills;
 * - **support** (machine guns and launchers): fire on the lanes where enemies were seen, hold flanks and objectives;
 * - **assault** (rifles, SMGs, shotguns): the main push and entries; with an SMG or a shotgun (`close`) it flanks and
 *   takes close quarters.
 *
 * Personality adds flavour on top (`flavoured`): a berserker never lies down on a scope. A picked-up gun changes the job
 * only after a few seconds (`JobClock`), so a bot doesn't dither between jobs as it walks over pickups. With Classes on,
 * a class bot's job is its class's (`classJob`).
 */
export type WeaponJob = 'recon' | 'support' | 'assault';

/** A bot's job: what it does, and (assault) whether it is a close-quarters flanker. */
export interface ArmsJob {
  readonly job: WeaponJob;
  readonly close: boolean;
}

export const RECON: ArmsJob = Object.freeze({ job: 'recon', close: false });
export const SUPPORT: ArmsJob = Object.freeze({ job: 'support', close: false });
export const ASSAULT: ArmsJob = Object.freeze({ job: 'assault', close: false });
export const CLOSE: ArmsJob = Object.freeze({ job: 'assault', close: true });

/** How long (s) a newly carried gun takes to change a bot's job: from the first to the second, by bot. */
export const JOB_DELAY_S: readonly [number, number] = [2.5, 5];

/**
 * The job a weapon gives (null: it says nothing about one: sidearms, melee, tools, specials and mounted guns), by its
 * category and family (content/weapons/*.json), never by its id.
 */
export function weaponJob(def: Pick<WeaponDefinition, 'category' | 'family' | 'kind'>): ArmsJob | null {
  if (def.kind === 'melee') return null;
  const cat = def.category;
  const fam = def.family;
  if (cat === 'sniper' || fam === 'marksman' || fam === 'precision') return RECON;
  if (fam === 'lmg' || cat === 'explosive') return SUPPORT;
  if (cat === 'shotgun' || fam === 'smg' || fam === 'machine_pistol') return CLOSE;
  if (cat === 'smg') return CLOSE;
  if (cat === 'rifle') return ASSAULT;
  return null;
}

/** One carried weapon as the bot sees it (InventoryView's fields this needs). */
interface Carried {
  def: Pick<WeaponDefinition, 'category' | 'family' | 'kind' | 'slot' | 'magazine'>;
  mag: number;
  reserve: number;
}

/**
 * The job of what a bot carries: its newest main gun (slot 3 and up) that says something and still has rounds (a
 * pickup is added after what it had: a picked-up gun is the one it wanted), else assault.
 */
export function carriedJob(inventory: readonly Carried[]): ArmsJob {
  for (let i = inventory.length - 1; i >= 0; i--) {
    const w = inventory[i]!;
    if (w.def.slot < 3 || (w.def.magazine > 0 && w.mag + w.reserve <= 0)) continue;
    const j = weaponJob(w.def);
    if (j) return j;
  }
  return ASSAULT;
}

/**
 * Personality on top of the gun's job: berserkers and the reckless don't hold back (recon and support play close
 * quarters); overwatch only for the patient (`fitsRecon`), the rest carry a sniper's rifle forward (assault); a lone
 * wolf with a rifle flanks (close).
 */
export function flavoured(job: ArmsJob, p: BotProfile): ArmsJob {
  if ((hasTag(p, 'BERSERKER') || hasTag(p, 'RECKLESS')) && job.job !== 'assault') return CLOSE;
  if (job === RECON && !fitsRecon(p)) return ASSAULT;
  if (hasTag(p, 'LONE_WOLF') && job === ASSAULT) return CLOSE;
  return job;
}

/**
 * Whether a personality plays a recon gun as overwatch: a natural sniper, camper or tactical bot, or one that likes
 * range (60+), unless it is aggressive (70+). Every bot carrying one playing it from a spot cut St. Jasper's kills a
 * minute at 32 bots by a sixth (docs/bots/2026-12-11-roles.md); about 4 in 10 of the roster's personalities fit.
 */
export function fitsRecon(p: BotProfile): boolean {
  if (p.aggression >= 70) return false;
  return hasTag(p, 'SNIPER') || hasTag(p, 'CAMPER') || hasTag(p, 'TACTICAL') || p.rangePreference >= 60;
}

/**
 * With Classes on (sim/classes.ts), a class bot plays its class: the Marksman snipes (recon), Defence holds (Breacher,
 * Bulwark, Mechanic: support), Runner and Shade flank (close), the Medic stays with the push and the other Offence
 * classes push (assault). Null: not a class this knows (its weapons decide).
 */
export function classJob(id: string): ArmsJob | null {
  switch (id) {
    case 'marksman':
      return RECON;
    case 'breacher':
    case 'bulwark':
    case 'mechanic':
      return SUPPORT;
    case 'runner':
    case 'shade':
      return CLOSE;
    case 'medic':
    case 'rocketeer':
    case 'torch':
      return ASSAULT;
    default:
      return null;
  }
}

/**
 * The role a bot plays (director.ts BotRole) once its job is known: personality roles (camper, lone wolf) stay; a bot
 * carrying a recon gun plays the sniper's part; a sniper by personality without one plays its gun's job in the squads.
 */
export function roleForJob<R extends string>(role: R, job: ArmsJob): R | 'sniper' | 'squad' {
  if (role === 'camper' || role === 'lone_wolf') return role;
  if (job.job === 'recon') return 'sniper';
  if (role === 'sniper') return 'squad';
  return role;
}

/**
 * A bot's job over time: a fresh life takes its loadout's job at once; after that a different carried job takes over
 * only once the bot has carried it for its delay (JOB_DELAY_S, a share of the range fixed per bot). Allocation-free.
 */
export class JobClock {
  job: ArmsJob = ASSAULT;
  /** The job it carries but hasn't taken up yet, and since when (tick). */
  private pending: ArmsJob | null = null;
  private since = 0;
  /** Its delay (ticks). */
  readonly delay: number;
  /** Job changes after a pickup (measuring). */
  changes = 0;

  /** `share` 0..1: where in JOB_DELAY_S this bot's delay lies. */
  constructor(share: number) {
    const s = Math.min(1, Math.max(0, share));
    this.delay = Math.round(TICK_RATE * (JOB_DELAY_S[0] + (JOB_DELAY_S[1] - JOB_DELAY_S[0]) * s));
  }

  /** A new life: its job is its loadout's, now. */
  reset(job: ArmsJob): void {
    this.job = job;
    this.pending = null;
  }

  /** What it carries at `tick`; true when the job changed. */
  update(carried: ArmsJob, tick: number): boolean {
    if (carried === this.job) {
      this.pending = null;
      return false;
    }
    if (carried !== this.pending) {
      this.pending = carried;
      this.since = tick;
      return false;
    }
    if (tick - this.since < this.delay) return false;
    this.job = carried;
    this.pending = null;
    this.changes++;
    return true;
  }
}
