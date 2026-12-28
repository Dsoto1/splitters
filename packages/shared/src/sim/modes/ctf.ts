import { horizontalDistance, type Vec3 } from '../../math.ts';
import { FLAG_CARRIED, FLAG_DROPPED, FLAG_HOME, type FlagAction, type ModeSnapshot, type RoundWinWhy } from '../../protocol.ts';
import { CTF_SPAWN_CLEAR, FLAG_TOUCH_RADIUS, TICK_RATE } from '../constants.ts';
import type { Combatant } from '../match.ts';
import { REWIND_TICKS } from '../rewind.ts';
import { CtfBotPlan, ctfBotAwareness, ctfBotGoal, ctfBotTookFlag, type SquadOf, type SquadRole } from './ctfBots.ts';
import { CtfParts } from './ctfParts.ts';
import { playbookFor } from '../../bots/playbooks.ts';
import type { SideBrief } from '../../bots/teamBrain.ts';
import type { SpawnSpot } from '../spawns.ts';
import type { BotGoal, BotTripSpec, ModeHost, ModeLogic } from './types.ts';

export { FLAG_TOUCH_RADIUS };
/** Capturing: the carrier within this many metres of their own flag base. */
export const FLAG_CAPTURE_RADIUS = 1.8;
/** Flag carriers move this much slower. */
export const FLAG_CARRIER_SPEED = 0.85;
const TOUCH_HEIGHT = 2;
/**
 * Overtime (owner, 2026-12-13): a match whose clock runs out with the captures level plays on, and the next capture
 * wins. It lasts a fifth of the match's time, between these two (s). If nobody captures by then, the tie-break (owner,
 * 2026-12-13): the side whose players carried the enemy flag longest over the match wins, then the side with more
 * kills; a draw only if all three are level.
 */
export const CTF_OVERTIME_MIN_SECONDS = 120;
export const CTF_OVERTIME_MAX_SECONDS = 180;
export const ctfOvertimeSeconds = (timeLimitSeconds: number): number => Math.max(CTF_OVERTIME_MIN_SECONDS, Math.min(CTF_OVERTIME_MAX_SECONDS, Math.round(timeLimitSeconds / 5)));
export const CTF_OVERTIME_TEXT = 'Overtime! The next capture wins';
/**
 * The carrier's armour (owner, 2026-12-13: "carrier armour (25-50% armour?)"): the share of the damage others deal
 * them that the flag carrier doesn't take while they carry it. Chosen by bot matches: docs/bots/2026-12-13-mode-fixes6-ctf.md.
 */
export const FLAG_CARRIER_ARMOUR = 0.5;
/** Why a tied CTF match went to a side after overtime (round_end `why`): more time carrying the enemy flag, then more kills. */
export type CtfTieBreak = RoundWinWhy;

/** A team's spawn points it may use in CTF: those at least CTF_SPAWN_CLEAR from its flag's base, else the farther half. */
export function ctfSpawnSpots<T extends { pos: Vec3; team: string | null }>(spots: readonly T[], team: string, base: Vec3): T[] {
  const own = spots.filter((sp) => sp.team === team);
  const clear = own.filter((sp) => horizontalDistance(sp.pos, base) >= CTF_SPAWN_CLEAR);
  if (clear.length || !own.length) return clear;
  const far = own.map((sp) => ({ sp, d: horizontalDistance(sp.pos, base) })).sort((a, b) => b.d - a.d);
  return far.slice(0, Math.ceil(far.length / 2)).map((x) => x.sp);
}

export type FlagState = typeof FLAG_HOME | typeof FLAG_CARRIED | typeof FLAG_DROPPED;

/** One team's flag. */
export interface FlagRt {
  team: string;
  base: Vec3;
  /** Where it is now: the base, the carrier's feet, or where it fell. */
  pos: Vec3;
  state: FlagState;
  /** Slot of the player carrying it. */
  carrier: number | null;
  /** Dropped: the tick it goes home on its own. */
  returnAt: number;
  /** The carrier's jetpack fuel, put aside while they carry the flag. */
  savedJet: number | null;
  /** The tick this carry began (take): a Rewind Mine leaves the flag with whoever has had it for 3 s without a break. */
  since: number;
  /**
   * Who dropped it by a Rewind Mine and hasn't been out of its reach since: they can't take it until they have (owner,
   * 2026-12-22, F12; no cooldown, and nobody else is held up). By the person, not the slot. More than one: a teammate
   * who takes it may step on a second mine beside the first.
   */
  readonly barred: Set<Combatant>;
}

/**
 * Capture the Flag. Each of the two teams has a flag at its base. Touch the
 * enemy flag to take it (you are slower, and can't use a jetpack or a
 * vehicle while you carry it); bring it to your own base while your flag is
 * there to score. A carrier who dies drops it where they fell; it stays
 * there until a defender touches it (it goes home) or the return timer runs
 * out (dropped over the void or into lava, it goes home at once). The score
 * limit counts captures.
 */
export class CtfMode implements ModeLogic {
  readonly flags: FlagRt[];
  readonly captures = new Map<string, number>();
  /** Roles, escorts and flags in trouble for the Player Bots (ctfBots.ts), refreshed in step(). */
  readonly botPlan = new CtfBotPlan();
  /** Overtime: the tick it ends, or null while the match is in normal time. */
  overtimeEnd: number | null = null;
  /**
   * Kills each team's players scored this match, credited as they're scored (creditKill): the tie-break's last step.
   * Kept here, not added up from who is in the match now, so a player leaving or a person taking a bot's place never
   * moves them (audit BT03).
   */
  readonly teamKills = new Map<string, number>();
  /** Ticks each team's players have carried the enemy flag this round: overtime's tie-break. */
  readonly carryTicks = new Map<string, number>();
  /** The carrier's armour (FLAG_CARRIER_ARMOUR; the bot measurements try others). */
  carrierArmour = FLAG_CARRIER_ARMOUR;

  constructor(private readonly host: ModeHost) {
    const teams = host.teams.slice(0, 2);
    this.flags = teams.map((t) => {
      const e = host.map.entities.find((x) => x.kind === 'flag' && x.team === t.id);
      // A map without a base for this team (CTF is not offered for those) falls back to the team's first spawn.
      const at = e?.position ?? host.map.entities.find((x) => x.kind === 'spawn' && x.faction === t.id)?.position ?? [0, 0, 0];
      const base = { x: at[0], y: at[1], z: at[2] };
      return { team: t.id, base, pos: { ...base }, state: FLAG_HOME, carrier: null, returnAt: 0, savedJet: null, since: 0, barred: new Set() };
    });
    // (Fort Wars has a whole Capture the Flag inside: its bots keep the old rule.)
    if (host.rules.mode === 'core.ctf') this.botPlan.parts = new CtfParts((a, b) => host.path(a, b), (p, reach) => host.floorNear(p, reach));
    this.reset();
  }

  private get returnTicks(): number {
    return Math.round((this.host.rules.flagReturnSeconds ?? 30) * TICK_RATE);
  }

  flagOf(team: string | null): FlagRt | undefined {
    return this.flags.find((f) => f.team === team);
  }

  /** The flag this player is carrying, if any. */
  carried(c: Combatant): FlagRt | undefined {
    return this.flags.find((f) => f.carrier === c.slot);
  }

  reset(): void {
    for (const f of this.flags) {
      this.sendHome(f);
      f.barred.clear();
    }
    this.captures.clear();
    for (const t of this.host.teams) this.captures.set(t.id, 0);
    this.overtimeEnd = null;
    this.carryTicks.clear();
    this.teamKills.clear();
  }

  creditKill(c: Combatant): void {
    if (c.faction) this.teamKills.set(c.faction, (this.teamKills.get(c.faction) ?? 0) + 1);
  }

  /** Host handoff: each team's kills this match (the tie-break), for the checkpoint (`kt`). */
  sideKills(): [string, number][] {
    return this.host.teams.map((t) => [t.id, this.teamKills.get(t.id) ?? 0]);
  }

  /** Host handoff: the side kills a checkpoint carried. */
  restoreSideKills(kills: readonly (readonly [string, number])[]): void {
    this.teamKills.clear();
    for (const [t, n] of kills) if (Number.isFinite(n) && n > 0 && this.host.teams.some((x) => x.id === t)) this.teamKills.set(t, Math.round(n));
  }

  /**
   * The match clock ran out. With the captures level (two teams) the round goes to overtime: true, and the mode ends
   * it itself (step: the next capture, or overtime's own clock running out). False: the match ends as usual.
   * `seconds`: the time played, which sets overtime's length (Fort Wars: its combat phase, having no match clock).
   */
  overtime(seconds = this.host.rules.timeLimitSeconds): boolean {
    if (this.overtimeEnd !== null) return true;
    const [a, b] = this.host.teams;
    if (!a || !b || this.flags.length < 2 || (this.captures.get(a.id) ?? 0) !== (this.captures.get(b.id) ?? 0)) return false;
    this.overtimeEnd = this.host.tick + ctfOvertimeSeconds(seconds) * TICK_RATE;
    this.host.emit({ e: 'msg', text: CTF_OVERTIME_TEXT, secs: 5 });
    return true;
  }

  /** Host handoff: in overtime now. */
  inOvertime(): boolean {
    return this.overtimeEnd !== null;
  }

  /** Host handoff: overtime goes on with `seconds` left (the checkpoint's clock, moved on by its age). */
  resumeOvertime(seconds: number): void {
    this.overtimeEnd = this.host.tick + Math.max(1, seconds) * TICK_RATE;
  }

  /** In overtime the match clock shows overtime's seconds left. */
  clock(): number | null {
    return this.overtimeEnd === null ? null : Math.max(0, Math.ceil((this.overtimeEnd - this.host.tick) / TICK_RATE));
  }

  /**
   * Overtime, once a tick: a capture has broken the tie (it wins), or time is up: the tie-break (ctfTieBreak: more time
   * carrying the enemy flag, then more kills; all level, a draw).
   */
  private stepOvertime(): void {
    if (this.overtimeEnd === null) return;
    const host = this.host;
    const [a, b] = host.teams;
    if (!a || !b) return;
    const ca = this.captures.get(a.id) ?? 0;
    const cb = this.captures.get(b.id) ?? 0;
    if (ca !== cb) {
      host.endRound(ca > cb ? a.id : b.id);
      return;
    }
    if (host.tick < this.overtimeEnd) return;
    const kills = (t: string) => this.teamKills.get(t) ?? 0;
    const tb = ctfTieBreak([a.id, this.carryTicks.get(a.id) ?? 0, kills(a.id)], [b.id, this.carryTicks.get(b.id) ?? 0, kills(b.id)]);
    const winner = tb.team === a.id ? a : tb.team === b.id ? b : null;
    host.emit({ e: 'msg', text: ctfTieBreakText(winner?.name ?? null, tb), secs: 5 });
    host.endRound(winner?.id ?? null, tb.why ?? undefined);
  }

  /** Host handoff: each team's seconds carrying the enemy flag (the tie-break), for the checkpoint. */
  carryTimes(): [string, number][] {
    return this.host.teams.map((t) => [t.id, Math.round(((this.carryTicks.get(t.id) ?? 0) / TICK_RATE) * 100) / 100]);
  }

  /** Host handoff: the carry times a checkpoint carried. */
  restoreCarryTimes(times: readonly (readonly [string, number])[]): void {
    for (const [t, s] of times) if (Number.isFinite(s) && s > 0) this.carryTicks.set(t, Math.round(s * TICK_RATE));
  }

  /** The carrier's armour: what others deal the flag carrier is cut by carrierArmour (their own blasts and falls aren't). */
  damageTaken(victim: Combatant, attacker: Combatant | null): number {
    return attacker && attacker !== victim && this.carried(victim) ? 1 - this.carrierArmour : 1;
  }

  step(): void {
    const host = this.host;
    this.botPlan.update(host.tick, host.combatants(), this.flags);
    const byslot = new Map(host.combatants().map((c) => [c.slot, c]));
    for (const f of this.flags) {
      if (f.state === FLAG_CARRIED) {
        const c = f.carrier === null ? undefined : byslot.get(f.carrier);
        if (!c || !c.alive) {
          this.drop(f, c?.move.pos ?? f.pos, c?.slot ?? null);
          continue;
        }
        if (c.faction) this.carryTicks.set(c.faction, (this.carryTicks.get(c.faction) ?? 0) + 1);
        f.pos = { ...c.move.pos };
        // No jetpack while carrying: picking one up only tops up what they get back.
        if (c.jetFuel !== null) {
          f.savedJet = Math.max(f.savedJet ?? 0, c.jetFuel);
          c.jetFuel = null;
        }
      } else if (f.state === FLAG_DROPPED && host.tick >= f.returnAt) {
        this.sendHome(f);
        this.event('return', f, null);
      }
    }
    // Out of its reach, wherever it now is: they may take it again.
    for (const f of this.flags) for (const c of f.barred) if (!c.alive || byslot.get(c.slot) !== c || !touching(c.move.pos, f.pos, FLAG_TOUCH_RADIUS)) f.barred.delete(c);
    // Same-tick touches (owner, 2026-12-15; audit ME02): every return and theft of this tick first, then the captures,
    // then the clock and overtime's tie-break, so the players' slot order never decides a capture at a deadline.
    const players = host.combatants().filter((c) => c.alive && !c.mount && !!c.faction);
    for (const c of players) {
      for (const f of this.flags) {
        if (f.state === FLAG_CARRIED || !touching(c.move.pos, f.pos, FLAG_TOUCH_RADIUS)) continue;
        if (f.team === c.faction) {
          if (f.state === FLAG_DROPPED) {
            this.sendHome(f);
            this.event('return', f, c.slot);
          }
        } else if (this.flagOf(c.faction) && !this.carried(c) && !f.barred.has(c)) this.take(f, c);
      }
    }
    for (const c of players) {
      // Bring it home while your own flag is there.
      const held = this.carried(c);
      const own = this.flagOf(c.faction);
      if (held && own && own.state === FLAG_HOME && touching(c.move.pos, own.base, FLAG_CAPTURE_RADIUS)) this.capture(held, c);
      if (host.rules.scoreLimit > 0 && (this.captures.get(c.faction!) ?? 0) >= host.rules.scoreLimit) host.scoreLimitReached();
    }
    this.stepOvertime();
  }

  onKill(victim: Combatant): void {
    const f = this.carried(victim);
    if (f) this.drop(f, victim.move.pos, victim.slot);
  }

  /**
   * A carry of 3 s or more goes back with its carrier (owner, 2026-12-22): they had the flag there. A shorter one drops
   * it at the mine, and they must be out of its reach once before they can take it again. A lost flag is never given back.
   */
  rewound(c: Combatant, at: Vec3): void {
    const f = this.carried(c);
    if (!f || this.host.tick - f.since >= REWIND_TICKS) return;
    f.barred.add(c);
    this.drop(f, at, c.slot);
  }

  onLeave(c: Combatant): void {
    this.onKill(c);
  }

  /** Host handoff: the team scores a checkpoint carried (as teamScores gives them). */
  restoreScores(scores: ReadonlyMap<string, number>): void {
    for (const t of this.host.teams) this.captures.set(t.id, scores.get(t.id) ?? 0);
  }

  teamScores(): Map<string, number> {
    return new Map(this.host.teams.map((t) => [t.id, this.captures.get(t.id) ?? 0]));
  }

  snapshot(): ModeSnapshot {
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const teams = this.host.teams;
    return {
      ts: teams.map((t) => this.captures.get(t.id) ?? 0),
      fl: this.flags.map((f) => [
        teams.findIndex((t) => t.id === f.team),
        f.state,
        r2(f.pos.x),
        r2(f.pos.y),
        r2(f.pos.z),
        f.carrier ?? -1,
        f.state === FLAG_DROPPED ? Math.max(0, Math.ceil((f.returnAt - this.host.tick) / TICK_RATE)) : 0,
      ]),
      ...(this.overtimeEnd !== null && { ft: teams.map((t) => Math.floor((this.carryTicks.get(t.id) ?? 0) / TICK_RATE)) }),
    };
  }

  blocksVehicle(c: Combatant): boolean {
    return !!this.carried(c);
  }

  /** Spawns off the flag (CTF_SPAWN_CLEAR): the team's own spawn points clear of its flag; null (the usual choice) for a team with none of its own. */
  spawnSpots(c: Combatant): readonly SpawnSpot[] | null {
    const own = this.flagOf(c.faction);
    if (!own || !c.faction) return null;
    const spots = ctfSpawnSpots(this.host.spawnPoints, c.faction, own.base);
    return spots.length ? spots : null;
  }

  /** Nor beside a teammate standing within CTF_SPAWN_CLEAR of the team's own flag base (squad spawn, a fireteam's leader). */
  spawnBeside(c: Combatant, mate: Combatant): boolean {
    const own = this.flagOf(c.faction);
    return !own || horizontalDistance(mate.move.pos, own.base) >= CTF_SPAWN_CLEAR;
  }

  botAwareness(c: Combatant): number {
    return ctfBotAwareness(c, this.flags, this.botPlan);
  }

  botGoal(c: Combatant): BotGoal | null {
    return ctfBotGoal(c, this.flags, this.botPlan);
  }

  /**
   * The team brain's brief: the attackers go for the enemy's flag, gathering first and going together while it's at
   * home (a group push; a flag lying out in the open they just run for), and nobody while a teammate carries it (they
   * escort); with our flag carried off, its carrier is the one to cut off on its way home.
   */
  botBrief(team: string): SideBrief | null {
    const own = this.flagOf(team);
    const enemy = this.flags.find((f) => f.team !== team);
    if (!own || !enemy) return null;
    const attack = this.botPlan.parts?.raids(team, own, enemy) ? { pos: { ...enemy.base }, stage: true } : enemy.state === FLAG_CARRIED ? null : { pos: { ...enemy.pos }, stage: enemy.state === FLAG_HOME };
    const carrier = own.state === FLAG_CARRIED && own.carrier !== null ? own.carrier : null;
    return { attack, intercept: carrier !== null ? { pos: { ...own.pos }, to: { ...enemy.base }, slot: carrier } : null, playbook: playbookFor('core.ctf').team };
  }

  /** Fireteams (Part 2): bot-led squads take their CTF role together (CtfBotPlan.unitOf); the follow-ups: by squad size (`squadOf`). */
  botUnits(unitOf: (slot: number) => number | null | undefined, squadOf?: SquadOf): void {
    this.botPlan.unitOf = unitOf;
    this.botPlan.squadOf = squadOf ?? null;
  }

  /** Fireteams follow-ups: a squad's CTF role (defend its flag or attack), for its default and the squad HUD. */
  squadRole(squad: number): SquadRole | null {
    return this.botPlan.squadRole(squad);
  }

  /** Fireteams' "Defend the objective": our flag where it is (at its base, or lying where it fell; its base while carried off). */
  defendSpot(team: string): Vec3 | null {
    const own = this.flagOf(team);
    if (!own) return null;
    return { ...(own.state === FLAG_CARRIED ? own.base : own.pos) };
  }

  /** Each team's way from its own flag to the enemy's (its attackers' trip, and the way an enemy carrier runs home with its flag). */
  botTrips(): readonly BotTripSpec[] {
    const [a, b] = this.flags;
    if (!a || !b) return [];
    return [
      { team: a.team, from: { ...a.base }, to: { ...b.base }, kind: 'attack' },
      { team: b.team, from: { ...b.base }, to: { ...a.base }, kind: 'attack' },
    ];
  }

  // ---------------------------------------------------------------- flag moves

  private take(f: FlagRt, c: Combatant): void {
    f.state = FLAG_CARRIED;
    f.carrier = c.slot;
    f.since = this.host.tick;
    f.pos = { ...c.move.pos };
    f.savedJet = c.jetFuel;
    c.jetFuel = null;
    c.modeSpeed = FLAG_CARRIER_SPEED;
    if (c.bot) ctfBotTookFlag(c);
    this.event('take', f, c.slot);
  }

  /** Let go of the carrier: normal speed, jetpack back. */
  private release(f: FlagRt): void {
    const c = f.carrier === null ? undefined : this.host.combatants().find((o) => o.slot === f.carrier);
    if (c) {
      c.modeSpeed = undefined;
      if (c.alive && f.savedJet !== null) c.jetFuel = f.savedJet;
    }
    f.carrier = null;
    f.savedJet = null;
  }

  private drop(f: FlagRt, at: Vec3, by: number | null): void {
    this.release(f);
    const floor = this.host.groundBelow({ x: at.x, y: at.y + 0.5, z: at.z });
    // Lost over a drop (or the void), or into lava: it goes straight home. (In lava nobody can touch it and live:
    // Cinder Foundry's lay in its lava pit all match, taken and dropped again by one carrier after another.)
    if (floor === null || floor < this.host.killY + 1 || this.host.deadly?.({ x: at.x, y: floor, z: at.z })) {
      this.sendHome(f);
      this.event('return', f, null);
      return;
    }
    f.state = FLAG_DROPPED;
    f.pos = { x: at.x, y: floor, z: at.z };
    f.returnAt = this.host.tick + this.returnTicks;
    this.event('drop', f, by);
  }

  private sendHome(f: FlagRt): void {
    if (f.state === FLAG_CARRIED) this.release(f);
    f.state = FLAG_HOME;
    f.carrier = null;
    f.pos = { ...f.base };
    f.returnAt = 0;
  }

  private capture(f: FlagRt, c: Combatant): void {
    this.sendHome(f);
    f.barred.clear();
    this.captures.set(c.faction!, (this.captures.get(c.faction!) ?? 0) + 1);
    this.event('capture', f, c.slot);
  }

  private event(a: FlagAction, f: FlagRt, s: number | null): void {
    this.host.emit({ e: 'flag', a, team: f.team, s });
  }
}

/** One side's tie-break numbers: its team ID, ticks carrying the enemy flag, kills. */
export type CtfTieSide = readonly [team: string, carryTicks: number, kills: number];

/**
 * The tie-break after overtime (owner, 2026-12-13), the captures being level: more time carrying the enemy flag wins,
 * then more kills; all level, a draw (team null). `why` says which decided it.
 */
export function ctfTieBreak(a: CtfTieSide, b: CtfTieSide): { team: string | null; why: CtfTieBreak | null; a: CtfTieSide; b: CtfTieSide } {
  if (a[1] !== b[1]) return { team: a[1] > b[1] ? a[0] : b[0], why: 'flag', a, b };
  if (a[2] !== b[2]) return { team: a[2] > b[2] ? a[0] : b[0], why: 'kills', a, b };
  return { team: null, why: null, a, b };
}

/** Seconds as the tie-break message shows them: whole seconds, or tenths where whole seconds would look level. */
const carrySecs = (t: number, other: number): string => {
  const s = t / TICK_RATE;
  return Math.round(s) === Math.round(other / TICK_RATE) ? `${s.toFixed(1)} s` : `${Math.round(s)} s`;
};

/** The message when overtime runs out: who won and on what (`winner`: the winning team's name). */
export function ctfTieBreakText(winner: string | null, tb: ReturnType<typeof ctfTieBreak>): string {
  const [w, l] = tb.team === tb.b[0] ? [tb.b, tb.a] : [tb.a, tb.b];
  if (tb.why === 'flag') return `Overtime over: ${winner} win on flag time (${carrySecs(w[1], l[1])} to ${carrySecs(l[1], w[1])})`;
  if (tb.why === 'kills') return `Overtime over: ${winner} win on kills (${w[2]} to ${l[2]}; flag time level)`;
  return 'Overtime over: a draw (captures, flag time and kills all level)';
}

const touching = (p: Vec3, target: Vec3, radius: number): boolean => horizontalDistance(p, target) <= radius && Math.abs(p.y - target.y) < TOUCH_HEIGHT;
