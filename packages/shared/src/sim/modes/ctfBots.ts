import { horizontalDistance, type Vec3 } from '../../math.ts';
import { FLAG_CARRIED, FLAG_DROPPED, FLAG_HOME } from '../../protocol.ts';
import { ctfDefendersBy, playbookFor } from '../../bots/playbooks.ts';
import { hasTag } from '../../bots/profile.ts';
import { TICK_RATE } from '../constants.ts';
import type { Combatant } from '../match.ts';
import type { FlagRt } from './ctf.ts';
import type { BotGoal } from './types.ts';
import { BOT_SWITCHES } from '../../bots/brain.ts';
import { CtfParts, type CtfPart } from './ctfParts.ts';

/**
 * Capture the Flag goals for Player Bots (docs/BOTS.md, "Capture the Flag").
 * Kept on its own so bot tactics can be reworked without touching the mode's
 * rules.
 *
 * Roles (owner, 2026-11-05: "only like 2–3 bots protect a flag and the rest
 * are just going out there and trying to get the other team's"), per team,
 * among its Player Bots: a few defend (ctfDefenders: 3 on a team of 12 or
 * more, 2 on a smaller one), picked by who suits it (campers and snipers
 * first, then the careful and unaggressive; rushers last), and everyone else
 * attacks. When a teammate has the enemy flag, the attackers nearest the
 * carrier escort it home and the rest come along further back.
 * (A side with enough attackers shares out the escort and the recovery instead:
 * ctfParts.ts.)
 *
 * Whatever the role, the situation comes first:
 * - the carrier runs the enemy flag home (and keeps watch round its base while its own flag is away);
 * - our flag dropped: defenders and anyone close go and touch it (it goes home);
 * - our flag carried off: defenders and anyone close chase the carrier, and once
 *   our own carrier is home waiting on it, every attacker but its escorts too;
 * - enemies at our flag at home: the defenders close in on them.
 *
 * Goals for attackers, carriers, escorts and responders are ones to keep to
 * (`push`, bots/brain.ts OrderGoal): fighting still comes first, but noises and
 * enemies off the way don't draw them off it. Defenders hold their base,
 * keeping watch round the flag toward the enemy's side.
 *
 * The plan (roles, escorts, flags in trouble) is worked out by the mode a few
 * times a second (CtfBotPlan.update), not per bot: a bot's goal is a few
 * comparisons.
 */
export type CtfRole = 'attack' | 'defend' | 'escort' | 'run';

/** CTF's playbook (bots/playbooks.ts): defenders by team size, escorts, response and threat ranges, and so on. */
const ROLES = playbookFor('core.ctf').ctf!;
const RESPOND_RANGE = ROLES.respond;
const THREAT_RANGE = ROLES.threat;
const ESCORTS = ROLES.escorts;
const DEFEND_RADIUS = ROLES.defendRadius;
/** Carriers run for home and only notice enemies this close (they shoot back at them on the run). */
export const CARRIER_AWARENESS = ROLES.carrierAwareness;
const CARRIER_WAIT = ROLES.carrierWait;
/** Run groups (mode review fix 3): how many go on a run, by team size; how often a fresh one goes; what it notices. */
const RUN = ROLES.run;

/** How many of a team's attackers go on a run (CtfRoles.run.size): 3, 4 on a team of 12 or more; never more than the attackers. */
export function ctfRunSize(teamSize: number, attackers: number): number {
  return Math.min(attackers, teamSize >= RUN.bigFrom ? RUN.bigSize : RUN.size);
}

/** Run groups on (tests and measuring can turn them off: the attack as before the mode review's fix 3). */
export const CTF_RUN_SWITCH = { on: true };

/** How many of a team's Player Bots defend: 3 on a team of 12 or more players, 2 on a smaller one (1 on a team of two or three). */
export function ctfDefenders(teamSize: number): number {
  return ctfDefendersBy(ROLES, teamSize);
}

/** A squad's CTF role (Fireteams): it defends its own flag, or attacks the enemy's. */
/** From this many squads on a side one of them (the smallest) defends (Fireteams follow-ups). */
export const SQUAD_DEFEND_MIN = 4;
export type SquadRole = 'defend' | 'attack';

/** A squad as the CTF roles see it: its id and how many are in it (people included, alive or not). */
export interface SquadSize {
  id: number;
  size: number;
}

/**
 * Fireteams follow-ups (owner, 2026-11-10; the threshold the lead's, 2026-11-10): each squad's CTF role on one side.
 * With SQUAD_DEFEND_MIN (4) or more squads the smallest defends its own flag (ties to the higher squad id: squads are
 * numbered as they form, a person's usually first, so a bot-led squad defends rather than a person's when it can);
 * with fewer they all attack. (From 3 squads it cost most captures on Diamond Park, Obsidian Orb and Market Town:
 * docs/FIRETEAMS_PLAN.md, "Follow-ups, measured".)
 */
export function ctfSquadRoles(squads: readonly SquadSize[]): Map<number, SquadRole> {
  const out = new Map<number, SquadRole>();
  let def: SquadSize | null = null;
  if (squads.length >= SQUAD_DEFEND_MIN) for (const q of squads) if (!def || q.size < def.size || (q.size === def.size && q.id > def.id)) def = q;
  for (const q of squads) out.set(q.id, q === def ? 'defend' : 'attack');
  return out;
}

/**
 * The squads for the CTF roles (ModeLogic.botUnits): a slot's squad (its id; a person leads it; that person has given
 * it an order since taking the lead), or undefined (no squads, or not in one).
 */
export type SquadOf = (slot: number) => { id: number; human: boolean; ordered: boolean } | undefined;

/** Before the follow-ups (BOT_OFF=squadDefend, for measuring): a squad defends only when it fits in the `n` defenders wanted and another still attacks. */
function fitRoles(sizes: readonly number[], n: number): SquadRole[] {
  let held = 0;
  let attackers = sizes.length;
  return sizes.map((size) => {
    const defend = attackers > 1 && held + size <= n;
    if (defend) {
      held += size;
      attackers--;
    }
    return defend ? 'defend' : 'attack';
  });
}

/** Campers and snipers go on a run last: as if this much (m) further from the enemy flag. */
const RUN_SLOW = 200;
/** A run group member this far (m) behind the rest (past the gap) isn't waited for. */
const RUN_STRAGGLE = 40;
/** A member too far ahead heads back to within this (m) of the rearmost. */
const RUN_REJOIN = 6;

/** A team's run group: its members, when it was sent, and the members too far ahead (each with where the rearmost is). */
export interface RunGroup {
  members: Set<number>;
  sentAt: number;
  waiting: Map<number, Vec3>;
  /** The side of the straight way the group goes by (-1 left, +1 right; alternating from group to group). */
  lane: -1 | 1;
}

/** How well a bot suits defending: campers and snipers first, then the careful and unaggressive; rushers and roamers last. */
function defendScore(c: Combatant): number {
  const p = c.bot!.profile;
  let s = (100 - p.aggression) * 0.5 + (100 - p.exploration) * 0.3 + p.tacticalAwareness * 0.2;
  if (hasTag(p, 'CAMPER')) s += 100;
  if (hasTag(p, 'SNIPER')) s += 60;
  if (hasTag(p, 'BERSERKER') || hasTag(p, 'RECKLESS') || hasTag(p, 'LONE_WOLF') || hasTag(p, 'EXPLORER')) s -= 100;
  return s;
}

/** The CTF bot plan, refreshed by the mode (CtfMode.step); bots read it in ctfBotGoal. */
export class CtfBotPlan {
  /** Each Player Bot's standing role (attack or defend). */
  readonly roles = new Map<number, CtfRole>();
  /** Bots escorting a teammate who carries the enemy flag (the nearest few attackers). */
  readonly escorts = new Set<number>();
  /** Per team: the nearest enemy within THREAT_RANGE of its flag while the flag is at home. */
  readonly threat = new Map<string, Vec3>();
  /** Who does what while the side has the enemy flag out (ctfParts.ts); null: the old rule (Fort Wars, small sides). */
  parts: CtfParts | null = null;
  private lineup = '';
  private rolesAt = -Infinity;
  /**
   * Fireteams (Part 2, objective first; ModeLogic.botUnits): a bot's bot-led squad, which takes one role for all of it
   * (null: a bot in a person's squad, no role of its own; undefined: no squads).
   */
  unitOf: ((slot: number) => number | null | undefined) | null = null;
  /** Fireteams follow-ups: every slot's squad, people's included (ModeLogic.botUnits' second argument). */
  squadOf: SquadOf | null = null;
  /** Fireteams follow-ups: each squad's role (by squad id), worked out with the bots' roles. */
  readonly squadRoleOf = new Map<number, SquadRole>();
  /**
   * Run groups (mode review fix 3), per team: the attackers on a run for the enemy flag now (slots), and when the group
   * was sent (tick). A member leaves it when it dies or its role changes; the group ends when the team takes the flag.
   */
  readonly runs = new Map<string, RunGroup>();
  /** Per team: the last tick it had the enemy flag (taken, carried); a fresh run group goes RUN.resend seconds after. */
  readonly lastTake = new Map<string, number>();
  /** The flags are RUN.pushFrom or more apart: run groups fight their way (ctfBotGoal). */
  long = false;
  /** Run groups sent so far, per team (measuring). */
  readonly runsSent = new Map<string, number>();

  update(tick: number, everyone: readonly Combatant[], flags: readonly FlagRt[]): void {
    // Roles: when the line-up changes, else every few seconds (they only change with it).
    if ((tick % 6) !== 0 && tick - this.rolesAt < TICK_RATE * 5) return;
    const unit = this.unitOf;
    const sq = this.squadOf;
    // (With squads: who is in which squad, and whether its person has given an order, so a join, a leave or a takeover
    // works the roles out again at once.)
    const squadKey = (slot: number): string => {
      const q = sq?.(slot);
      return q ? `${q.id}${q.human ? (q.ordered ? 'o' : 'h') : ''}` : '-';
    };
    const lineup = everyone.map((c) => `${c.slot}${c.faction ?? ''}${c.kind[0]}${unit ? `:${unit(c.slot) ?? '-'}` : ''}${sq ? `/${squadKey(c.slot)}` : ''}`).join(',');
    if (lineup !== this.lineup || tick - this.rolesAt >= TICK_RATE * 5) {
      this.lineup = lineup;
      this.rolesAt = tick;
      this.roles.clear();
      this.squadRoleOf.clear();
      const teams = new Map<string, Combatant[]>();
      for (const c of everyone) {
        if (!c.faction || c.kind === 'npc') continue;
        let t = teams.get(c.faction);
        if (!t) teams.set(c.faction, (t = []));
        t.push(c);
      }
      for (const members of teams.values()) {
        const bots = members.filter((c) => c.kind === 'bot' && c.bot).sort((a, b) => defendScore(b) - defendScore(a) || a.slot - b.slot);
        // A team of bots alone keeps at least one attacker; with people on it, the bots may all hold the base.
        const keep = members.some((c) => c.kind === 'human') ? 0 : 1;
        const n = Math.max(0, Math.min(ctfDefenders(members.length), bots.length - keep));
        if (sq && members.some((c) => sq(c.slot) !== undefined)) this.squadRoles(members, bots, n, sq);
        else if (unit && bots.some((c) => unit(c.slot) !== undefined)) this.fitSquadRoles(bots, n, unit);
        else bots.forEach((c, i) => this.roles.set(c.slot, i < n ? 'defend' : 'attack'));
      }
    }
    // Escorts and flags in trouble: a few times a second.
    this.parts?.update(tick, everyone, flags, (c) => this.roles.get(c.slot) !== 'defend');
    this.escorts.clear();
    for (const seats of this.parts?.teams.values() ?? []) for (const [slot, s] of seats) if (s.part === 'guard') this.escorts.add(slot);
    this.threat.clear();
    for (const f of flags) {
      if (f.state === FLAG_CARRIED && f.carrier !== null) {
        const carrier = everyone.find((c) => c.slot === f.carrier);
        if (!carrier) continue;
        const mates = everyone.filter((c) => c.alive && c.bot && c.faction === carrier.faction && c !== carrier && this.roles.get(c.slot) !== 'defend');
        mates.sort((a, b) => horizontalDistance(a.move.pos, carrier.move.pos) - horizontalDistance(b.move.pos, carrier.move.pos));
        if (!this.parts?.has(carrier.faction)) for (const c of mates.slice(0, ESCORTS)) this.escorts.add(c.slot);
      } else if (f.state === FLAG_HOME) {
        let best = THREAT_RANGE;
        let at: Vec3 | null = null;
        for (const c of everyone) {
          if (!c.alive || !c.faction || c.faction === f.team || c.kind === 'npc') continue;
          const d = horizontalDistance(c.move.pos, f.base);
          if (d < best && Math.abs(c.move.pos.y - f.base.y) < 4) {
            best = d;
            at = c.move.pos;
          }
        }
        if (at) this.threat.set(f.team, { ...at });
      }
    }
    this.long = CtfBotPlan.longTrip(flags);
    if (CTF_RUN_SWITCH.on) this.updateRuns(tick, everyone, flags);
    else this.runs.clear();
  }

  /**
   * Run groups (mode review fix 3; owner, 2026-12-12: "start the CTF flag attack fix next"). Measured before: attackers
   * kept to their way (`push`) but fought every fight on it, so the midfield fight held them (3 % of bot time by the
   * enemy flag, first take at 170 s, 650 s on Capitol Mall). Per team, a group of RUN.size attackers (RUN.bigSize on a
   * team of RUN.bigFrom or more) is sent for the enemy flag: the attackers nearest it, campers and snipers last. They
   * run for it (ctfBotGoal: `run`, as a carrier runs home: sprinting, no cover, retreat or pickups, shooting what is
   * close on the move) by a lane of the group's own (`lane`: left or right of the straight way, alternating from group
   * to group, so it doesn't meet the enemy's attack head-on in the middle), and notice only enemies within RUN.aware of
   * them (ctfBotAwareness): what is in their way or at the flag, not the fights off it. A member more than RUN.gap
   * ahead of the rest drops back to the rearmost (`pace`), unless it is within RUN.rush of the flag. A side with no more
   * attackers than a group has none. The group ends when the team has the
   * flag (its members escort, as any attacker); a member that dies leaves it (back to an attacker once respawned). A
   * fresh group goes when the team hasn't had the enemy flag for RUN.resend seconds, since the last group was sent or
   * the last carry ended, whichever is later: at the match's start, then after a failed run or a carry.
   */
  private updateRuns(tick: number, everyone: readonly Combatant[], flags: readonly FlagRt[]): void {
    const resend = Math.round(RUN.resend * TICK_RATE);
    const teams = new Set<string>();
    for (const c of everyone) if (c.faction && c.kind !== 'npc') teams.add(c.faction);
    for (const team of teams) {
      const enemy = flags.find((f) => f.team !== team);
      if (!enemy) continue;
      const carrier = enemy.state === FLAG_CARRIED && enemy.carrier !== null ? everyone.find((c) => c.slot === enemy.carrier) : undefined;
      if (carrier && carrier.faction === team) {
        // Ours now: no run needed while it's carried home.
        this.lastTake.set(team, tick);
        this.runs.delete(team);
        continue;
      }
      let run = this.runs.get(team);
      if (run) {
        for (const slot of run.members) {
          const c = everyone.find((x) => x.slot === slot);
          if (!c || !c.alive || c.faction !== team || this.roles.get(slot) !== 'attack') run.members.delete(slot);
        }
      }
      const since = Math.max(this.lastTake.get(team) ?? -Infinity, run?.sentAt ?? -Infinity);
      if (tick - since < resend) {
        if (run) this.pace(run, everyone, enemy);
        continue;
      }
      // A fresh group: the attackers nearest the enemy flag (campers and snipers last), so it gets there soonest.
      const members = everyone.filter((c) => c.faction === team && c.kind !== 'npc');
      const attackers = members.filter((c) => c.alive && c.kind === 'bot' && c.bot && this.roles.get(c.slot) === 'attack' && !this.escorts.has(c.slot));
      const n = ctfRunSize(members.length, attackers.length);
      // (A side with only a group's worth of attackers or fewer keeps them all attacking as before: the run is a share.)
      if (n <= 0 || attackers.length <= n) continue;
      const cost = (c: Combatant) => horizontalDistance(c.move.pos, enemy.pos) + (hasTag(c.bot!.profile, 'CAMPER') || hasTag(c.bot!.profile, 'SNIPER') ? RUN_SLOW : 0);
      attackers.sort((a, b) => cost(a) - cost(b) || a.slot - b.slot);
      run = { members: new Set(attackers.slice(0, n).map((c) => c.slot)), sentAt: tick, waiting: new Map(), lane: (this.runsSent.get(team) ?? 0) % 2 ? 1 : -1 };
      this.runs.set(team, run);
      this.pace(run, everyone, enemy);
      this.runsSent.set(team, (this.runsSent.get(team) ?? 0) + 1);
    }
  }

  /** Keeping together: a member further ahead of the group's rearmost than the gap drops back to it (not near the flag). */
  private pace(run: RunGroup, everyone: readonly Combatant[], enemy: FlagRt): void {
    const gap = this.long ? 0 : RUN.gap;
    const d = new Map<number, number>();
    for (const slot of run.members) {
      const c = everyone.find((x) => x.slot === slot);
      if (c) d.set(slot, horizontalDistance(c.move.pos, enemy.pos));
    }
    const lead = Math.min(...d.values());
    // (A straggler far behind isn't waited for.)
    let rear = -Infinity;
    let rearSlot = -1;
    for (const [slot, v] of d) if (v - lead < gap + RUN_STRAGGLE && v > rear) (rear = v), (rearSlot = slot);
    const back = everyone.find((x) => x.slot === rearSlot);
    run.waiting.clear();
    // (It drops back to the rearmost rather than standing: the two meet, and it goes on with them.)
    for (const [slot, v] of d) if (back && gap > 0 && d.size > 1 && v > RUN.rush && v < rear - gap) run.waiting.set(slot, { ...back.move.pos });
  }

  /** A long trip (the flags RUN.pushFrom apart or more): the run group fights its way there rather than running. */
  static longTrip(flags: readonly FlagRt[]): boolean {
    return flags.length >= 2 && horizontalDistance(flags[0]!.base, flags[1]!.base) >= RUN.pushFrom;
  }

  /** Whether a bot is on its team's run for the enemy flag now (a run group's member). */
  onRun(c: Combatant): boolean {
    return !!c.faction && !!this.runs.get(c.faction)?.members.has(c.slot);
  }

  /**
   * Fireteams follow-ups (owner, 2026-11-10): roles by whole squads (ctfSquadRoles). With SQUAD_DEFEND_MIN (4) or more
   * squads on the side the smallest defends its own flag (holds round its base, goes to touch it when dropped, chases its carrier:
   * ctfBotGoal's defend), ties to the higher squad id; with fewer all attack. A bot-led squad plays its role; a person's
   * squad has it only as its default until the person gives an order (then the bots do what they're told, and play
   * attack meanwhile when ordered: they follow the person). `everyone`: the side's players, people included (each squad's
   * size counts them, alive or not). BOT_OFF=squadDefend: Part 2's rule (fitSquadRoles), for measuring.
   */
  private squadRoles(everyone: readonly Combatant[], bots: readonly Combatant[], n: number, sq: SquadOf): void {
    if (!BOT_SWITCHES.squadDefend) {
      const unit = (slot: number): number | null | undefined => {
        const q = sq(slot);
        return q ? (q.human ? null : q.id) : undefined;
      };
      this.fitSquadRoles(bots, n, unit);
      return;
    }
    const sizes = new Map<number, number>();
    for (const c of everyone) {
      const q = sq(c.slot);
      if (q) sizes.set(q.id, (sizes.get(q.id) ?? 0) + 1);
    }
    const roles = ctfSquadRoles([...sizes].map(([id, size]) => ({ id, size })));
    for (const [id, r] of roles) this.squadRoleOf.set(id, r);
    for (const c of bots) {
      const q = sq(c.slot);
      const r = q ? roles.get(q.id) : undefined;
      // (A person's squad: its default only until they give an order.)
      this.roles.set(c.slot, r && (!q!.human || !q!.ordered) ? r : 'attack');
    }
  }

  /**
   * Part 2's rule (before the follow-ups; BOT_OFF=squadDefend): a bot-led squad defends only when it fits in the team's
   * defenders (a squad of 3 when 3 are wanted) and another squad still attacks; every other squad attacks, its members
   * with it. Bots in a person's squad attack (they follow the person anyway). Measured (docs/FIRETEAMS_PLAN.md, Part 2).
   */
  private fitSquadRoles(bots: readonly Combatant[], n: number, unit: (slot: number) => number | null | undefined): void {
    const squads = new Map<number, Combatant[]>();
    for (const c of bots) {
      const u = unit(c.slot);
      if (u === null || u === undefined) {
        this.roles.set(c.slot, 'attack');
        continue;
      }
      let list = squads.get(u);
      if (!list) squads.set(u, (list = []));
      list.push(c);
    }
    // The squads best suited to defend first (their best defender's score: the bots come sorted by it).
    const order = [...squads.values()];
    const roles = fitRoles(order.map((l) => l.length), n);
    order.forEach((list, i) => {
      for (const c of list) this.roles.set(c.slot, roles[i]!);
    });
  }

  /** Fireteams follow-ups: a squad's CTF role (null: none worked out, as with the variant off). */
  squadRole(id: number): SquadRole | null {
    return this.squadRoleOf.get(id) ?? null;
  }

  /** A bot's part in the escort or the recovery now, if its side has shared them out (ctfParts.ts). */
  partOf(slot: number): CtfPart | null {
    for (const seats of this.parts?.teams.values() ?? []) {
      const s = seats.get(slot);
      if (s) return s.part;
    }
    return null;
  }

  /** A bot's role now (escort while it escorts a carrier, run while on a run group). */
  role(c: Combatant): CtfRole {
    return this.escorts.has(c.slot) ? 'escort' : this.onRun(c) ? 'run' : (this.roles.get(c.slot) ?? 'attack');
  }
}

/** A bot that just took the flag forgets the fight it was in (and its path) and heads for home. */
export function ctfBotTookFlag(c: Combatant): void {
  c.bot?.onSpawn(c.yaw);
}

export function ctfBotAwareness(c: Combatant, flags: readonly FlagRt[], plan?: CtfBotPlan): number {
  if (flags.some((f) => f.carrier === c.slot)) return CARRIER_AWARENESS;
  const own = flags.find((f) => f.team === c.faction);
  const enemy = flags.find((f) => f !== own);
  if (own && enemy && plan?.parts?.dashes(c, own, enemy)) return RUN.aware;
  // On a run: only what is in its way (or at the flag when it gets there).
  return plan?.onRun(c) ? (plan.long ? RUN.pushAware : RUN.aware) : Infinity;
}

export function ctfBotGoal(c: Combatant, flags: readonly FlagRt[], plan: CtfBotPlan): BotGoal | null {
  const own = flags.find((f) => f.team === c.faction);
  const enemy = flags.find((f) => f.team !== c.faction);
  if (!own || !enemy) return null;
  const role = plan.roles.get(c.slot) ?? 'attack';
  const near = (p: Vec3) => horizontalDistance(c.move.pos, p) < RESPOND_RANGE;
  if (enemy.carrier === c.slot) {
    // The carrier home with our own flag away: no capture until it's back, so it keeps watch round the base, toward
    // our flag, meanwhile (before, it stood on the base like a statue, once for 143 s on Serene City).
    if (own.state !== FLAG_HOME && horizontalDistance(c.move.pos, own.base) < CARRIER_WAIT) return { pos: own.base, radius: CARRIER_WAIT - 2, push: true, watch: own.pos };
    // Else home, nothing on the way worth stopping for.
    return { pos: own.base, radius: 0.6, push: true, detour: 0, run: true };
  }
  // The side has its bots shared out (ctfParts.ts): the defenders stay by the base and answer only close by, each of the others has its own work.
  const shared = plan.parts?.has(c.faction) ?? false;
  // Our flag dropped: whoever is close (and the defenders) goes and touches it.
  if (own.state === FLAG_DROPPED && ((role === 'defend' && !shared) || near(own.pos))) return { pos: own.pos, radius: 0.5, push: true };
  if (own.state === FLAG_CARRIED) {
    // Our flag carried off: chase the carrier. Once our own carrier is home waiting on it, the capture waits on
    // getting it back: every attacker but the escorts goes too.
    const waiting = !shared && enemy.state === FLAG_CARRIED && horizontalDistance(enemy.pos, own.base) < 12;
    if (shared ? role === 'defend' && near(own.pos) : role === 'defend' || near(own.pos) || (waiting && !plan.escorts.has(c.slot))) return { pos: own.pos, radius: 1.5, push: true };
  }
  // Enemies at our flag: the defenders close in (everyone else answers only when the flag is taken or dropped).
  const threat = own.state === FLAG_HOME ? plan.threat.get(own.team) : undefined;
  if (threat && role === 'defend') return { pos: threat, radius: 2, push: true };
  if (role === 'defend') return { pos: own.base, radius: DEFEND_RADIUS, watch: enemy.base };
  const part = shared ? plan.parts!.goal(c, own, enemy) : null;
  if (part) return part;
  // A teammate has their flag: escort the carrier home, a few close by and the rest further back, watching behind for chasers.
  if (enemy.state === FLAG_CARRIED) return { pos: enemy.pos, radius: plan.escorts.has(c.slot) ? 4 : 10, push: true, watch: enemy.base };
  // On a run (mode review fix 3): for the flag, nothing on the way worth stopping for, shooting what's in its way.
  const wait = plan.onRun(c) ? plan.runs.get(c.faction!)!.waiting.get(c.slot) : undefined;
  if (wait) return { pos: wait, radius: RUN_REJOIN, push: true };
  // (A long trip: fighting on the move by the straight way; a group that ran it without shooting back, or by a lane, was
  // shot down on the way on Capitol Mall.)
  if (plan.onRun(c) && plan.long) return { pos: enemy.pos, radius: 0.5, push: true, detour: 0 };
  if (plan.onRun(c)) return { pos: enemy.pos, radius: 0.5, push: true, detour: 0, run: true, lane: plan.runs.get(c.faction!)!.lane };
  return { pos: enemy.pos, radius: 0.5, push: true };
}

/** A bot's CTF role for reports and tests: carrier, escort, defend or attack. */
export function ctfRoleOf(c: Combatant, flags: readonly FlagRt[], plan: CtfBotPlan): CtfRole | 'carrier' {
  return flags.some((f) => f.carrier === c.slot) ? 'carrier' : plan.role(c);
}
