import { horizontalDistance } from '../../math.ts';
import type { ModeSnapshot } from '../../protocol.ts';
import { TICK_RATE } from '../constants.ts';
import type { Combatant } from '../match.ts';
import { respawnEveryone, roundSecondsLeft } from './roundStart.ts';
import { teamHome, type BotGoal, type BotTripSpec, type ModeHost, type ModeLogic } from './types.ts';

/** Pause between Elimination rounds. */
export const ELIM_BREAK_SECONDS = 3;
/** A round that runs this long goes to the team with more players standing. */
export const ELIM_ROUND_SECONDS = 120;
/**
 * From this many players a side (the largest team) a round runs ELIM_ROUND_SECONDS_BIG: on St. Jasper's 12v12, 77 % of
 * rounds ran to the 120 s clock, the walk to first contact alone 37 s (mode review, 2026-12-12, fix 1).
 */
export const ELIM_BIG_TEAM = 12;
export const ELIM_ROUND_SECONDS_BIG = 150;
/** A round's clock for teams of up to `perTeam` players. */
export const elimRoundSeconds = (perTeam: number): number => (perTeam >= ELIM_BIG_TEAM ? ELIM_ROUND_SECONDS_BIG : ELIM_ROUND_SECONDS);
/** After this long, bots stop roaming and hunt down whoever is left. */
const HUNT_AFTER_SECONDS = 30;

/**
 * Elimination: round-based Team Deathmatch. Nobody respawns until the next
 * round; the last team with anyone standing wins the round (a round that
 * runs out goes to the team with more players alive). The score limit counts
 * rounds won. While fewer than two teams have players, the dead respawn as
 * normal (warm-up).
 */
export class ElimMode implements ModeLogic {
  /** One life a round: its bots take better care of theirs (BotWorldView.lastLife), as Last Man Standing's do. */
  readonly lastLife: boolean = true;
  round = 1;
  private readonly wins = new Map<string, number>();
  /** Tick the next round starts (between rounds), else null. */
  private restartAt: number | null = null;
  private roundStart = 0;
  /** A change of host: the round in play (or the one a break led to) starts afresh on the next tick, everyone in it. */
  private again = false;
  /** The last tick the round was in play and undecided (its clock is in the snapshot only then). */
  private liveAt = -Infinity;

  constructor(private readonly host: ModeHost) {
    this.reset();
  }

  reset(): void {
    this.round = 1;
    this.wins.clear();
    this.restartAt = null;
    this.again = false;
    this.roundStart = this.host.tick;
  }

  /** This round's clock (s), by the largest team's players (elimRoundSeconds). */
  roundSeconds(): number {
    const all = this.host.combatants();
    return elimRoundSeconds(Math.max(0, ...this.host.teams.map((t) => all.filter((c) => c.faction === t.id).length)));
  }

  /** Living players per team, in team order. */
  alive(): number[] {
    const all = this.host.combatants();
    return this.host.teams.map((t) => all.filter((c) => c.faction === t.id && c.alive).length);
  }

  step(): void {
    const host = this.host;
    if (this.again) {
      this.again = false;
      this.play();
      return;
    }
    if (this.restartAt !== null) {
      if (host.tick >= this.restartAt) this.nextRound();
      return;
    }
    const all = host.combatants();
    const manned = host.teams.filter((t) => all.some((c) => c.faction === t.id));
    if (manned.length < 2) {
      // Warm-up: nobody to fight, so the dead come back.
      for (const c of all) if (!c.alive && c.respawnTick === Infinity) c.respawnTick = host.tick + host.rules.respawnDelayTicks;
      this.roundStart = host.tick;
      return;
    }
    const alive = this.alive();
    const standing = host.teams.filter((_, i) => alive[i]! > 0);
    const timeUp = host.tick - this.roundStart >= this.roundSeconds() * TICK_RATE;
    if (standing.length > 1 && !timeUp) {
      this.liveAt = host.tick;
      return;
    }
    let winner: string | null = standing.length === 1 ? standing[0]!.id : null;
    const onTime = timeUp && standing.length > 1;
    if (onTime) {
      const best = Math.max(...alive);
      const top = host.teams.filter((_, i) => alive[i] === best);
      winner = top.length === 1 ? top[0]!.id : null;
    }
    if (winner) this.wins.set(winner, (this.wins.get(winner) ?? 0) + 1);
    host.emit({ e: 'elim', a: 'win', round: this.round, team: winner, ...(onTime ? { why: 'time' as const } : {}) });
    if (winner && host.rules.scoreLimit > 0 && this.wins.get(winner)! >= host.rules.scoreLimit) {
      host.endRound();
      return;
    }
    this.restartAt = host.tick + ELIM_BREAK_SECONDS * TICK_RATE;
  }

  private nextRound(): void {
    this.round++;
    this.play();
  }

  private play(): void {
    this.restartAt = null;
    this.roundStart = this.host.tick;
    respawnEveryone(this.host);
    this.host.emit({ e: 'elim', a: 'start', round: this.round, team: null });
  }

  /** The dead wait for the next round. */
  onKill(victim: Combatant): void {
    victim.respawnTick = Infinity;
  }

  onLeave(): void {}

  /**
   * Host handoff: the team scores a checkpoint carried (as teamScores gives them). A round can end with no winner, so
   * the number is the checkpoint's own where it has one, and never less than the rounds won make it.
   */
  restoreScores(scores: ReadonlyMap<string, number>, round = 1): void {
    for (const t of this.host.teams) this.wins.set(t.id, scores.get(t.id) ?? 0);
    this.round = Math.max(round, 1 + [...this.wins.values()].reduce((a, b) => a + b, 0));
    this.again = true;
  }

  /** The round is in play and undecided: its fallen, and whoever joins, wait for the next. */
  livesFixed(): boolean {
    return this.restartAt === null && this.liveAt >= this.host.tick - 1;
  }

  roundToPlay(): number {
    return this.restartAt === null ? this.round : this.round + 1;
  }

  teamScores(): Map<string, number> {
    return new Map(this.host.teams.map((t) => [t.id, this.wins.get(t.id) ?? 0]));
  }

  snapshot(): ModeSnapshot {
    const host = this.host;
    return {
      ts: host.teams.map((t) => this.wins.get(t.id) ?? 0),
      el: [this.round, this.restartAt === null ? 0 : Math.max(0, Math.ceil((this.restartAt - host.tick) / TICK_RATE)), ...this.alive()],
      ...roundSecondsLeft(host.tick, this.liveAt, this.roundStart, this.roundSeconds()),
    };
  }

  botAwareness(): number {
    return Infinity;
  }

  blocksVehicle(): boolean {
    return false;
  }

  /** Each team's way from its spawn to the other's (two teams). */
  botTrips(): readonly BotTripSpec[] {
    const [a, b] = this.host.teams;
    const ha = a ? teamHome(this.host.spawnPoints, a.id) : null;
    const hb = b ? teamHome(this.host.spawnPoints, b.id) : null;
    if (!a || !b || !ha || !hb) return [];
    return [
      { team: a.id, from: ha, to: hb, kind: 'attack' },
      { team: b.id, from: hb, to: ha, kind: 'attack' },
    ];
  }

  /** Roam as in Team Deathmatch at first; once a round drags on, hunt the nearest enemy left standing, running and not
   * turned off by every noise (BotGoal.push). */
  botGoal(c: Combatant, hostiles: readonly Combatant[]): BotGoal | null {
    if (this.host.tick - this.roundStart < HUNT_AFTER_SECONDS * TICK_RATE) return null;
    let best: Combatant | null = null;
    for (const h of hostiles) if (h.kind !== 'npc' && (!best || horizontalDistance(h.move.pos, c.move.pos) < horizontalDistance(best.move.pos, c.move.pos))) best = h;
    return best ? { pos: best.move.pos, radius: 2, push: true } : null;
  }
}
