import type { Vec3 } from '../../math.ts';
import type { ModeSnapshot } from '../../protocol.ts';
import { classStats } from '../characterStats.ts';
import { PLAYER, TICK_RATE } from '../constants.ts';
import { ZOMBIE_LOOKS, chargeIntoMelee } from '../creatures.ts';
import type { Combatant } from '../match.ts';
import type { PlayerInput } from '../movement.ts';
import { TURNED_SIDES } from '../npc.ts';
import type { SpawnSpot } from '../spawns.ts';
import { getWeapon, weaponCode } from '../weapons.ts';
import { risePlace, takeLost, type Prey, type Risen, type RiseHost } from '../zombies.ts';
import type { BotGoal, ModeHost, ModeLogic } from './types.ts';

const [LIVING, TURNED] = TURNED_SIDES.map((s) => s.id) as [string, string];

/**
 * How many the turned side is kept at, for each player in the match (people and bots alike): those who have turned, and
 * ordinary zombies for the rest. 0: only the fallen. The zombies who open the match (one a player) then have nobody
 * after them once the first player has turned.
 */
export const TURNED_CROWD = 2;
/** The clock (MatchRules.timeLimitSeconds, as the setting makes it): whoever stands when it runs out has held out. */
export const TURNED_SECONDS = 240;
/** Whoever joins in the first seconds comes in as one of the living, later turned. */
export const TURNED_JOIN_SECONDS = 30;
/** The first zombies rise after this long, and then one at most every so often (s). */
export const TURNED_FIRST_SECONDS = 8;
export const TURNED_RISE_SECONDS = 0.8;
/** The most zombies up at once, whatever the crowd: as in the waves (sim/zombies.ts zombieCap). */
const TURNED_MOST = 64;
/** A turned player: health, speed, and what their claws do of a knife's damage. */
export const TURNED_BODY = { health: 100, speed: 1.05, melee: 0.6 } as const;
/** Their claws, by weapon: a knife's reach. */
export const TURNED_CLAWS = 'core.knife';

/** The zombies' characters a player may turn into: those whose hands are fit to be seen from their own eyes (two have them up their sleeves). */
export const TURNED_LOOKS: readonly string[] = ZOMBIE_LOOKS.filter((l) => l !== 'core.groaner' && l !== 'core.shambler');

/** What the mode needs of the match besides ModeHost: raising zombies on the turned side, and changing a player's side. */
export interface TurnedHost extends RiseHost {
  /** `c` is on this side from now on. */
  putOn(c: Combatant, side: string): void;
  spent(): boolean;
}

/**
 * Holdout where the fallen turn (owner, 2026-11-30; docs/design/2026-12-31-holdout.md, "Turned"; MatchRules.fall): the
 * living hold out against zombies until the clock runs out, and whoever falls rises again on the other side, with claws.
 * Nobody starts turned. The living win if one of them stands at the end, the turned once nobody does. No waves: the
 * turned side is kept at TURNED_CROWD a player. How long somebody stood (whole seconds) is their objective score, so it
 * goes with them through a change of host.
 */
export class TurnedMode implements ModeLogic {
  /** TURNED_CROWD, but for tests. */
  crowd: number = TURNED_CROWD;
  private readonly up: Risen = new Map();
  private began = 0;
  private nextRise = 0;

  constructor(
    private readonly host: ModeHost,
    private readonly rising: TurnedHost,
  ) {
    this.reset();
  }

  /** (The match puts everybody back among the living itself: a change of host resets the mode too, and sides stay.) */
  reset(): void {
    this.up.clear();
    this.began = this.host.tick;
    this.nextRise = this.host.tick + TURNED_FIRST_SECONDS * TICK_RATE;
  }

  /** Has `c` turned? */
  has(c: Combatant): boolean {
    return c.faction === TURNED && !c.npc;
  }

  private living(): Combatant[] {
    return this.host.combatants().filter((c) => !this.has(c));
  }

  private prey(): Prey[] {
    return this.living().filter((c) => c.alive).map((c) => ({ pos: c.move.pos, eye: { ...c.move.pos, y: c.move.pos.y + PLAYER.eyeHeight } }));
  }

  /** How many zombies the turned side wants now, beside the players on it. */
  private wanted(players: number, turned: number): number {
    if (!this.crowd && turned) return 0;
    return Math.min(TURNED_MOST, Math.round((this.crowd || 1) * players) - turned);
  }

  step(): void {
    const { tick } = this.host;
    const all = this.host.combatants();
    if (!all.length) return;
    const living = this.living();
    if (!living.length) return this.host.endRound(TURNED);
    if ((tick - this.began) % TICK_RATE === 0) for (const c of living) c.objective++;
    for (const id of [...this.up.keys()]) if (!this.rising.zombieAt(id)) this.up.delete(id);
    if (tick % TICK_RATE === 0) for (const id of takeLost(this.rising, this.up, this.prey())) this.up.delete(id);
    if (tick < this.nextRise || this.up.size >= this.wanted(all.length, all.length - living.length)) return;
    const at = risePlace(this.rising, this.prey());
    if (!at && this.rising.spent()) return;
    this.nextRise = tick + Math.round(TURNED_RISE_SECONDS * TICK_RATE);
    const id = at && this.rising.spawnZombie(at, 1);
    if (id !== null) this.up.set(id, { near: Infinity, since: tick });
  }

  /** The clock has run out with somebody standing (nobody: step has ended it). */
  overtime(): boolean {
    this.host.endRound(LIVING);
    return true;
  }

  /** The fallen are on the other side at once: the living are counted without them, and leaving now saves nobody. */
  onKill(victim: Combatant): void {
    if (!this.has(victim)) this.rising.putOn(victim, TURNED);
  }

  /** The place found for a turned player in this tick (spawnWaits), for spawnSpots. */
  private found: { slot: number; tick: number; at: Vec3 | null } | null = null;

  /** Their place is still being looked for. */
  spawnWaits(c: Combatant): boolean {
    if (!this.has(c)) return false;
    const at = risePlace(this.rising, this.prey());
    this.found = { slot: c.slot, tick: this.host.tick, at };
    return !at && this.rising.spent();
  }

  /** Out of sight of the living, as a zombie rises. */
  spawnSpots(c: Combatant): readonly SpawnSpot[] | null {
    if (!this.has(c)) return null;
    const prey = this.prey();
    const f = this.found;
    const at = f?.slot === c.slot && f.tick === this.host.tick ? f.at : risePlace(this.rising, prey);
    if (!at) return null;
    let to: Vec3 | null = null;
    let near = Infinity;
    for (const { pos } of prey) {
      const d = (pos.x - at.x) ** 2 + (pos.z - at.z) ** 2;
      if (d < near) [to, near] = [pos, d];
    }
    return [{ pos: at, yaw: to ? Math.atan2(to.x - at.x, to.z - at.z) : 0, team: null }];
  }

  /** (Beside another of the turned is in anybody's sight.) */
  spawnBeside(c: Combatant): boolean {
    return !this.has(c);
  }

  /** The body a turned player wears: one of the zombies' own characters. */
  lookFor(c: Combatant): string {
    return TURNED_LOOKS[c.slot % TURNED_LOOKS.length]!;
  }

  onSpawn(c: Combatant): void {
    if (!this.has(c)) return;
    this.dress(c);
    if (c.kind === 'human') this.host.emit({ e: 'msg', text: 'You turned: get the living', secs: 4, s: c.slot });
  }

  /** Claws and nothing else, and the same body for all of them, whatever character it looks like. */
  dress(c: Combatant): void {
    const def = getWeapon(TURNED_CLAWS);
    const code = weaponCode(def);
    c.weapons = new Map([[code, { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 }]]);
    c.current = code;
    c.throwable = null;
    c.armor = 0;
    c.health = c.maxHealth = TURNED_BODY.health;
    c.speedMul = TURNED_BODY.speed;
    c.stats = { ...classStats('standard'), melee: TURNED_BODY.melee };
  }

  /** Is it too late to join as one of the living? */
  late(): boolean {
    return this.host.playedTicks!() >= TURNED_JOIN_SECONDS * TICK_RATE;
  }

  onLeave(): void {}

  /** How many are on each side (players only). */
  teamScores(): Map<string, number> {
    const living = this.living().length;
    return new Map([
      [LIVING, living],
      [TURNED, this.host.combatants().length - living],
    ]);
  }

  snapshot(): ModeSnapshot {
    return { ts: [...this.teamScores().values()] };
  }

  botAwareness(): number {
    return Infinity;
  }

  blocksVehicle(c: Combatant): boolean {
    return this.has(c);
  }

  /** The turned go for the nearest of the living; those stay with people, and hunt without any. */
  botGoal(c: Combatant, hostiles: readonly Combatant[]): BotGoal | null {
    if (this.has(c)) return nearestOf(c, hostiles, 1.5);
    return nearestOf(c, this.living().filter((o) => o.kind === 'human' && o.alive), 5) ?? nearestOf(c, hostiles, 3);
  }

  /** Once one of the living is close, straight at them. */
  botInput(c: Combatant, input: PlayerInput): void {
    if (!c.alive || !this.has(c) || c.bot!.target === null) return;
    const at = this.host.combatants().find((o) => o.slot === c.bot!.target && o.alive);
    chargeIntoMelee(input, c.move.pos, at?.move.pos ?? null, getWeapon(TURNED_CLAWS).range);
  }
}

function nearestOf(c: Combatant, among: readonly Combatant[], radius: number): BotGoal | null {
  let best: Combatant | null = null;
  let near = Infinity;
  for (const o of among) {
    const d = Math.hypot(o.move.pos.x - c.move.pos.x, o.move.pos.z - c.move.pos.z) + Math.abs(o.move.pos.y - c.move.pos.y) * 2;
    if (d < near) [best, near] = [o, d];
  }
  return best && { pos: best.move.pos, radius };
}
