import type { OrderGoal } from '../../bots/brain.ts';
import type { SideBrief } from '../../bots/teamBrain.ts';
import type { WorldBox } from '../../map/geometry.ts';
import type { Faction, MapDocument } from '../../map/schema.ts';
import type { Vec3 } from '../../math.ts';
import type { BreakthroughCheckpoint } from '../../net/handoff.ts';
import type { GameEvent, ModeSnapshot, RoundWinWhy } from '../../protocol.ts';
import type { Combatant } from '../match.ts';
import type { PlayerInput } from '../movement.ts';
import type { PhysicsWorld } from '../physics.ts';
import type { MatchRules } from '../rules.ts';
import type { SpawnSpot } from '../spawns.ts';

/**
 * What an objective mode (Capture the Flag, King of the Hill, Elimination)
 * may see and do in the match. The Match builds one of these and calls the
 * mode at a few hook points, so mode rules live in their own files.
 */
export interface ModeHost {
  readonly tick: number;
  /** The match's teams (team modes always have at least two; none in Last Man Standing). */
  readonly teams: readonly Faction[];
  readonly rules: MatchRules;
  readonly map: MapDocument;
  /** Falling below this height kills. */
  readonly killY: number;
  combatants(): Combatant[];
  emit(ev: GameEvent): void;
  /** End the round now: the top team score wins, or `winner` (a team ID; null: a draw) when given; `why`: a tie-break decided it. */
  endRound(winner?: string | null, why?: RoundWinWhy): void;
  /** Without teams (Last Man Standing): end the match now, won by the player in this slot (null: a draw). */
  endFor?(slot: number | null): void;
  /** A team's score reached the match's limit: the round ends at the end of this tick, on the scores then (Match.scoreLimitReached). */
  scoreLimitReached(): void;
  /** Hurt a player for the mode (Breakthrough: a defender left behind the line), with no attacker; `cause` names it in the kill feed. */
  hurt?(c: Combatant, amount: number, cause: string): void;
  /** Put a player back at a spawn point, alive and freshly equipped (out of any seat). */
  respawn(c: Combatant): void;
  /** A round inside the match begins (before anybody respawns): what an EMP had switched off runs again. */
  newRound?(): void;
  /** Height of the floor under a point (within a few metres), or null over a drop. */
  groundBelow(p: Vec3): number | null;
  /** Whether a point is in a liquid that kills within a couple of seconds (lava; not acid, which you can wade through). */
  deadly?(p: Vec3): boolean;
  /** A walkable route between two points (navmesh), or null. */
  path(a: Vec3, b: Vec3): Vec3[] | null;
  /** The place to stand nearest `p` (navmesh), at most `reach` metres off; null: none. */
  floorNear(p: Vec3, reach: number): Vec3 | null;
  /** A big explosion (Bomb mode), credited to `by`. */
  explode(at: Vec3, radius: number, damage: number, by: Combatant | null): void;
  /** The match's collision world (Fort Wars adds and removes pieces in it). */
  readonly physics: PhysicsWorld;
  /** The map's spawn points: the map's own first, in the order of its spawn entities (then any the match made up). */
  readonly spawnPoints: readonly SpawnSpot[];
  /** Rebuild the bots' navmesh with these extra obstacles (Fort Wars, when the forts are done); false when the map is too big to do it quickly. */
  rebuildNav(extra: readonly WorldBox[]): boolean;
  /** The mode's trips (botTrips) have changed (Bomb and Hostage: the sides swapped): work out their corridors again. */
  retrip?(): void;
  /** Breakthrough's second round starts, the sides changed: a respawn paid for in the first is worth nothing in it. */
  forgetDue?(): void;
  /** Ticks of the match's clock gone by since play began (after a change of host too, in a timed match). */
  playedTicks?(): number;
  /** A respawn paid for waits for somebody who left play on `team` (Spectator.due): they watch, or are gone from the match for less time than a place is held. */
  owed?(team: string): boolean;
}

/** Where a Player Bot should go when it is not fighting, how close counts as there, and how it goes about it (bots/brain.ts OrderGoal). */
export type BotGoal = OrderGoal;

/**
 * A trip a team's bots make again and again (docs/BOTS.md, "Route variety"): from its base or spawn to an objective.
 * The match finds two or three different corridors for each (nav/corridors.ts) once, at setup, and the team brain
 * spreads its groups over them. `kind`: attackers going for it, defenders going to hold it, or a carrier (a hostage's
 * leader) taking something home.
 */
export interface BotTripSpec {
  team: string;
  from: Vec3;
  to: Vec3;
  kind: 'attack' | 'defend' | 'carry';
}

/** A team's home for its trips: its own spawn point nearest the middle of its spawn points (null: it has none of its own). */
export function teamHome(spawnPoints: readonly { pos: Vec3; team: string | null; generated?: boolean }[], team: string): Vec3 | null {
  const own = spawnPoints.filter((s) => s.team === team && !s.generated);
  if (!own.length) return null;
  let x = 0;
  let y = 0;
  let z = 0;
  for (const s of own) {
    x += s.pos.x;
    y += s.pos.y;
    z += s.pos.z;
  }
  const mid = { x: x / own.length, y: y / own.length, z: z / own.length };
  let best = own[0]!;
  let bestD = Infinity;
  for (const s of own) {
    const d = (s.pos.x - mid.x) ** 2 + (s.pos.z - mid.z) ** 2 + (s.pos.y - mid.y) ** 2 * 4;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return { ...best.pos };
}

/** An objective mode's rules. Every hook is called only while the round is in play. */
export interface ModeLogic {
  /** Once per tick, after movement and combat. */
  step(): void;
  /** A player died (after the match has booked the death and set the respawn time). */
  onKill(victim: Combatant, killer: Combatant | null): void;
  /**
   * A Rewind Mine at `at` sends `c` back 3 s (Match.rewind; sim/rewind.ts): asked once their new place is certain, just
   * before they are moved, so never on a rewind that fails. What they take along, and what they were doing there.
   */
  rewound?(c: Combatant, at: Vec3): void;
  /** A player is leaving the match. */
  onLeave(c: Combatant): void;
  /** A new round starts: back to the opening state. */
  reset(): void;
  /** Score per team ID (these replace kill totals for team scoring). */
  teamScores(): Map<string, number>;
  /**
   * Host handoff: take back the team scores a checkpoint carried (teamScores' numbers). Round modes play the round from
   * its start with everyone in it; `round`: its number (roundToPlay), where the checkpoint carries one.
   */
  restoreScores?(scores: ReadonlyMap<string, number>, round?: number): void;
  /**
   * Coming into the match while it plays gives `team` nobody more to fight with now (Match.comeIn): a round mode's round
   * in play, Breakthrough's attackers on an empty pool. Without teams `team` is ''. Absent: joining is always open.
   */
  livesFixed?(team: string): boolean;
  /** Someone sits out until the mode brings them in (Breakthrough: behind the others who fell on the empty pool). */
  sitsOut?(c: Combatant): void;
  /** Someone who sat out has a place after all: a bot that stood gave it up for them. */
  sitsIn?(c: Combatant): void;
  /** Someone who left play in this match is coming back, `paid`: their respawn was paid for as they left. The ticks they wait (absent: the respawn delay). */
  comesBack?(c: Combatant, paid: boolean): number;
  /** Round modes: the round a successor host would play, the next one once this one is won (for the checkpoint). */
  roundToPlay?(): number;
  snapshot(): ModeSnapshot;
  /** May this player not drive or ride vehicles right now (flag carriers)? */
  blocksVehicle(c: Combatant): boolean;
  /** How far (metres) a Player Bot notices enemies; flag carriers only react to close threats and keep running. */
  botAwareness(c: Combatant): number;
  /** Everybody has one life to lose in it: bots take better care of theirs (BotWorldView.lastLife). */
  readonly lastLife?: boolean;
  /** Goal for a Player Bot, or null to roam as in Team Deathmatch. */
  botGoal(c: Combatant, hostiles: readonly Combatant[]): BotGoal | null;
  // Optional hooks (Fort Wars).
  /** A player has just spawned (weapons already handed out). */
  onSpawn?(c: Combatant): void;
  /** Should this hit do nothing (Fort Wars: no fighting while the teams build)? */
  blocksDamage?(victim: Combatant, attacker: Combatant | null): boolean;
  /** The mode takes this input's trigger presses for itself (Fort Wars Builder); fire, aim and reload are then dropped. */
  useInput?(c: Combatant, input: PlayerInput): boolean;
  /** A shot or blade hit this world collider: true when it belongs to the mode (Fort Wars pieces). */
  damageBody?(handle: number, amount: number, attacker: Combatant | null): boolean;
  /** An explosion went off (Fort Wars pieces take blast damage). */
  splash?(at: Vec3, radius: number, damage: number, edge: number, attacker: Combatant | null): void;
  /** Adjust a Player Bot's input after it thought (Fort Wars: shoot through enemy walls in the way). */
  botInput?(c: Combatant, input: PlayerInput): void;
  /** The trips the mode's bots make again and again (base to flag, spawn to hill...), for their corridors. */
  botTrips?(): readonly BotTripSpec[];
  /** What a side's team brain needs to know, once a second (bots/teamBrain.ts SideBrief): its attackers' objective, an enemy to cut off. */
  botBrief?(team: string): SideBrief | null;
  // Optional hooks (Breakthrough).
  /** The spawn points this player may use now (Breakthrough: its side's group for the sector in play); null: the match's usual choice. */
  spawnSpots?(c: Combatant): readonly SpawnSpot[] | null;
  /** Due to come in, but not this tick: asked again in the next (Turned, looking for a place). Absent: never. */
  spawnWaits?(c: Combatant): boolean;
  /**
   * Whose spawn points (by team ID) `team` uses now, and whose end of the map it holds (Bomb and Hostage: after the
   * sides swap at half, each team takes the other's, so the attackers always start where the map puts its attackers).
   * Absent: its own.
   */
  spawnTeam?(team: string): string;
  /**
   * Fireteams' "Defend the objective" (sim/fireteams.ts): the mode's objective for `team` nearest `near` (the hill in
   * play, the sector's objectives), or null for none. Absent: the side's trips to hold, else any of its trips.
   */
  defendSpot?(team: string, near: Vec3): Vec3 | null;
  /**
   * Fireteams (Part 2, objective first): `unitOf` gives a bot's bot-led squad (an id: the squad plays one role, its
   * leader's goal for all of it), null for a bot in a person's squad (it does what the person says), undefined without
   * squads. Called every tick while the variant is on (keep it cheap).
   */
  botUnits?(unitOf: (slot: number) => number | null | undefined, squadOf?: (slot: number) => { id: number; human: boolean; ordered: boolean } | undefined): void;
  /**
   * Fireteams follow-ups (CTF): a squad's role on its side, 'defend' (its own flag) or 'attack', by squad id; null or
   * absent: the mode gives squads none. A bot-led squad plays it; a person's squad has it as its default until they
   * give an order. Shown on the squad HUD.
   */
  squadRole?(squad: number): 'defend' | 'attack' | null;
  /** May this player spawn beside this teammate (squad spawn)? Absent: yes. */
  spawnBeside?(c: Combatant, mate: Combatant): boolean;
  /** Seconds the match clock shows while in play (Breakthrough: the sector clock); null: the match's own. */
  clock?(): number | null;
  /**
   * The match clock has run out (called every tick from then on while the round plays): true holds the round in
   * overtime, and the mode ends it itself (CTF: the next capture wins); false or absent, the round ends now.
   */
  overtime?(): boolean;
  /** Host handoff: the round is in overtime now (the clock, `clock()`, is overtime's), for the checkpoint (`ot`). */
  inOvertime?(): boolean;
  /** Host handoff: carry on in overtime with `seconds` of it left (a checkpoint's `ot`), no message: it began with the old host. */
  resumeOvertime?(seconds: number): void;
  /** A multiple on the damage this player takes (after their own armour stat; CTF: the flag carrier's armour). Absent: 1. */
  damageTaken?(victim: Combatant, attacker: Combatant | null): number;
  /** Host handoff (CTF): each team's seconds carrying the enemy flag, the tie-break after overtime. */
  carryTimes?(): [string, number][];
  /**
   * A player scored a kill (as their own `kills` counts it), for a mode that keeps each side's kills itself (CTF's
   * tie-break), so a player leaving or a person taking a bot's place never takes them away (audit BT03).
   */
  creditKill?(c: Combatant): void;
  /** Host handoff (CTF): each side's kills this match, for the checkpoint (`kt`). */
  sideKills?(): [string, number][];
  /** Host handoff (CTF): the side kills a checkpoint carried (else the restored players' own kills, from an older host). */
  restoreSideKills?(kills: readonly (readonly [string, number])[]): void;
  /** Host handoff (CTF): the carry times a checkpoint carried. */
  restoreCarryTimes?(times: readonly (readonly [string, number])[]): void;
  /** Host handoff (Breakthrough): the round and sector as they stand, for the checkpoint (`bt`). */
  btState?(): BreakthroughCheckpoint;
  /**
   * Host handoff (Breakthrough): carry the round on from a checkpoint's `bt` (after the reset that resuming starts
   * with), `timeLeft` the checkpoint's clock moved on by its age.
   */
  restoreBtState?(bt: BreakthroughCheckpoint, timeLeft: number): void;
}
