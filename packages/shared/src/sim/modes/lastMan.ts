import type { LastManCheckpoint } from '../../net/handoff.ts';
import type { ModeSnapshot } from '../../protocol.ts';
import { TICK_RATE } from '../constants.ts';
import type { Combatant } from '../match.ts';
import { LAST_ROUND_TEXT, respawnEveryone, roundSecondsLeft } from './roundStart.ts';
import type { BotGoal, ModeHost, ModeLogic } from './types.ts';

/** Pause between rounds. */
export const LAST_MAN_BREAK_SECONDS = 3;
/** A round that runs this long goes to the living player with the most kills in it. */
export const LAST_MAN_ROUND_SECONDS = 120;
/** From this many players a round runs LAST_MAN_ROUND_SECONDS_BIG. */
export const LAST_MAN_BIG = 24;
export const LAST_MAN_ROUND_SECONDS_BIG = 150;
export const lastManRoundSeconds = (players: number): number => (players >= LAST_MAN_BIG ? LAST_MAN_ROUND_SECONDS_BIG : LAST_MAN_ROUND_SECONDS);
/** Up to this many players a match is to 2 rounds won by default, above it one round is the match (owner's lead, 2026-12-28). */
export const LAST_MAN_SHORT_MATCH = 16;
export const lastManRounds = (players: number): number => (players <= LAST_MAN_SHORT_MATCH ? 2 : 1);

/** After this long in a round bots stop roaming and hunt whoever is left: the boldest first, the most careful up to this much later. */
const HUNT_AFTER_SECONDS = 30;
const HUNT_CAREFUL_SECONDS = 30;
/** Where a hunted player is, bots are told anew this often: they come to where they were, and find them from there. */
const HUNT_TOLD_EVERY_SECONDS = 3;

/** Still in the round: standing, or (as a big match begins) waiting for their first turn to spawn. The fallen wait for ever (onKill). */
const inRound = (c: Combatant): boolean => c.alive || c.respawnTick < Infinity;

/**
 * Last Man Standing (owner, 2026-12-28; docs/plans/last-man-standing.md): everyone for themselves, one life a round, the
 * fallen watch. The last one standing wins the round; one that runs out goes to whoever has the most kills in it among
 * the living, level to nobody. The score limit counts rounds won, kept as the player's objective plays, so they go
 * with them through leaving, coming back and a change of host. Alone in the match, the dead respawn as ever.
 */
export class LastManMode implements ModeLogic {
  readonly lastLife: boolean = true;
  round = 1;
  /** Tick the next round starts (between rounds), else null. */
  private restartAt: number | null = null;
  private roundStart = 0;
  /** The last tick the round was in play and undecided. */
  private liveAt = -Infinity;
  /** The match's clock ran out during this round: it is the match's last. */
  private lastRound = false;
  /** Kills this round, by slot. */
  private readonly kills = new Map<number, number>();
  /** Where each bot was last told its prey is (botGoal). */
  private readonly told = new Map<number, { goal: BotGoal; prey: Combatant; until: number }>();

  constructor(private readonly host: ModeHost) {
    this.reset();
  }

  reset(): void {
    this.round = 1;
    this.restartAt = null;
    this.lastRound = false;
    this.begin();
  }

  private begin(): void {
    this.roundStart = this.host.tick;
    this.liveAt = -Infinity;
    this.kills.clear();
    this.told.clear();
  }

  roundSeconds(): number {
    return lastManRoundSeconds(this.host.combatants().length);
  }

  step(): void {
    const host = this.host;
    if (this.restartAt !== null) {
      if (host.tick < this.restartAt) return;
      this.restartAt = null;
      this.round++;
      this.begin();
      respawnEveryone(host);
      host.emit({ e: 'last', a: 'start', round: this.round, s: null });
      return;
    }
    const all = host.combatants();
    if (all.length < 2) {
      // Nobody to fight, so the dead come back.
      for (const c of all) if (!inRound(c)) c.respawnTick = host.tick + host.rules.respawnDelayTicks;
      this.begin();
      return;
    }
    let left = 0;
    let last: Combatant | null = null;
    for (const c of all) {
      if (!inRound(c)) continue;
      left++;
      last = c;
    }
    const timeUp = host.tick - this.roundStart >= this.roundSeconds() * TICK_RATE;
    if (left > 1 && !timeUp) {
      this.liveAt = host.tick;
      return;
    }
    const winner = left > 1 ? this.first(all.filter(inRound), (c) => this.kills.get(c.slot) ?? 0) : last;
    if (winner) winner.objective++;
    host.emit({ e: 'last', a: 'win', round: this.round, s: winner?.slot ?? null, ...(left > 1 ? { why: 'time' as const } : {}) });
    if (winner && host.rules.scoreLimit > 0 && winner.objective >= host.rules.scoreLimit) host.endFor!(winner.slot);
    else this.restartAt = host.tick + LAST_MAN_BREAK_SECONDS * TICK_RATE;
  }

  /** The one with the most of `n`; level at the top: nobody. */
  private first(of: readonly Combatant[], n: (c: Combatant) => number): Combatant | null {
    let best: Combatant | null = null;
    let most = -Infinity;
    let level = false;
    for (const c of of) {
      const v = n(c);
      if (v > most) [best, most, level] = [c, v, false];
      else if (v === most) level = true;
    }
    return level ? null : best;
  }

  /** The match's time is up: the round in play goes on to its end; then the most rounds won have it, then the most kills. */
  overtime(): boolean {
    const host = this.host;
    if (this.restartAt === null && this.liveAt >= host.tick - 1) {
      if (!this.lastRound) host.emit({ e: 'msg', text: LAST_ROUND_TEXT, secs: 5 });
      this.lastRound = true;
      return true;
    }
    const all = host.combatants();
    const most = Math.max(0, ...all.map((c) => c.objective));
    host.endFor!(this.first(all.filter((c) => c.objective === most), (c) => c.kills)?.slot ?? null);
    return true;
  }

  /** The dead wait for the next round. */
  onKill(victim: Combatant, killer: Combatant | null): void {
    victim.respawnTick = Infinity;
    if (killer && killer !== victim && killer.kind !== 'npc') this.kills.set(killer.slot, (this.kills.get(killer.slot) ?? 0) + 1);
  }

  onLeave(c: Combatant): void {
    this.kills.delete(c.slot);
    this.told.delete(c.slot);
  }

  /** The round is in play and undecided: its fallen, and whoever joins, wait for the next. */
  livesFixed(): boolean {
    return this.restartAt === null && this.liveAt >= this.host.tick - 1;
  }

  roundToPlay(): number {
    return this.restartAt === null ? this.round : this.round + 1;
  }

  /** (No teams: the score is each player's own.) */
  teamScores(): Map<string, number> {
    return new Map();
  }

  snapshot(): ModeSnapshot {
    const { tick } = this.host;
    let left = 0;
    for (const c of this.host.combatants()) if (inRound(c)) left++;
    return {
      ts: [],
      lm: [this.round, this.restartAt === null ? 0 : Math.max(0, Math.ceil((this.restartAt - tick) / TICK_RATE)), left],
      ...roundSecondsLeft(tick, this.liveAt, this.roundStart, this.roundSeconds()),
    };
  }

  /** Host handoff: the round as it stands; players by their place in the checkpoint (`place`; below 0: not in it). */
  lsState(place: (slot: number) => number): LastManCheckpoint {
    const { tick } = this.host;
    const k = [...this.kills].map(([slot, n]): [number, number] => [place(slot), n]).filter(([i]) => i >= 0);
    // (Between rounds nobody is out: they all come back at the next one's start.)
    const o = this.restartAt === null ? this.host.combatants().filter((c) => !inRound(c)).map((c) => place(c.slot)).filter((i) => i >= 0) : [];
    return {
      r: this.roundToPlay(),
      t: this.restartAt === null ? Math.floor((tick - this.roundStart) / TICK_RATE) : 0,
      ...(k.length && this.restartAt === null ? { k } : {}),
      ...(o.length ? { o } : {}),
    };
  }

  /** Host handoff: carry the round on from there, `age` seconds later; `slots`: who has which place's here. */
  restoreLsState(ls: LastManCheckpoint, age: number, slots: ReadonlyMap<number, number>): void {
    this.round = Math.max(1, ls.r);
    this.roundStart = this.host.tick - Math.round((ls.t + age) * TICK_RATE);
    for (const [i, n] of ls.k ?? []) if (slots.has(i)) this.kills.set(slots.get(i)!, n);
    const out = new Set((ls.o ?? []).map((i) => slots.get(i)));
    // (Whoever fell between rounds, or came in since, is in the one that starts.)
    for (const c of this.host.combatants()) if (!c.alive && out.has(c.slot)) c.respawnTick = Infinity;
  }

  botAwareness(): number {
    return Infinity;
  }

  blocksVehicle(): boolean {
    return false;
  }

  /** Roam as in Deathmatch at first; once the round drags on, hunt the nearest player left: at the place they were at when last told. */
  botGoal(c: Combatant, hostiles: readonly Combatant[]): BotGoal | null {
    const { tick } = this.host;
    if (tick - this.roundStart < (HUNT_AFTER_SECONDS + (HUNT_CAREFUL_SECONDS * (c.bot?.profile.selfPreservation ?? 0)) / 100) * TICK_RATE) return null;
    const was = this.told.get(c.slot);
    if (was && tick < was.until && was.prey.alive) return was.goal;
    let prey: Combatant | null = null;
    let near = Infinity;
    for (const h of hostiles) {
      if (h.kind === 'npc' || !h.alive) continue;
      const d = (h.move.pos.x - c.move.pos.x) ** 2 + (h.move.pos.z - c.move.pos.z) ** 2;
      if (d < near) [prey, near] = [h, d];
    }
    if (!prey) return null;
    const goal: BotGoal = { pos: { ...prey.move.pos }, radius: 2, push: true };
    this.told.set(c.slot, { goal, prey, until: tick + HUNT_TOLD_EVERY_SECONDS * TICK_RATE });
    return goal;
  }
}
