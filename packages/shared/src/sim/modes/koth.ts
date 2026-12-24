import { horizontalDistance, type Vec3 } from '../../math.ts';
import type { HillCheckpoint } from '../../net/handoff.ts';
import type { ModeSnapshot } from '../../protocol.ts';
import { TICK_RATE } from '../constants.ts';
import type { Combatant } from '../match.ts';
import { playbookFor } from '../../bots/playbooks.ts';
import type { SideBrief } from '../../bots/teamBrain.ts';
import { teamHome, type BotGoal, type BotTripSpec, type ModeHost, type ModeLogic } from './types.ts';


export interface HillRt {
  /** Index of its map entity. */
  index: number;
  pos: Vec3;
  radius: number;
}

/** Of a side holding the hill, this share of its living bots keeps to it (KothMode.hillKeepers), at least HILL_KEEP_MIN. */
export const HILL_KEEP_SHARE = 0.5;
export const HILL_KEEP_MIN = 2;
/** How far (m) a hill keeper goes out of its way for an enemy that slipped away or a noise. */
const HILL_KEEP_DETOUR = 6;

/** Standing on the hill: within its radius, from a little below its floor to a storey above. */
export const onHill = (h: HillRt, p: Vec3): boolean => horizontalDistance(h.pos, p) <= h.radius && p.y > h.pos.y - 1 && p.y < h.pos.y + 3.5;

/**
 * King of the Hill. The hill is one of the map's hill spots and moves to the
 * next one (in map order) every `hillSeconds`. A team scores a point for
 * every second it alone has living players on it; with two teams on it, it
 * is contested and nobody scores. The score limit counts those seconds.
 */
export class KothMode implements ModeLogic {
  readonly hills: HillRt[];
  active = 0;
  private moveAt = 0;
  /** Ticks held per team. */
  private readonly held = new Map<string, number>();
  /** Team holding the hill right now, null for nobody, 'contested'. */
  holder: string | null = null;

  constructor(private readonly host: ModeHost) {
    this.hills = host.map.entities.flatMap((e, index) => (e.kind === 'hill' ? [{ index, pos: { x: e.position[0], y: e.position[1], z: e.position[2] }, radius: e.radius }] : []));
    if (!this.hills.length) this.hills.push({ index: -1, pos: { x: 0, y: 0, z: 0 }, radius: 5 });
    this.reset();
  }

  private get moveTicks(): number {
    return Math.round((this.host.rules.hillSeconds ?? 60) * TICK_RATE);
  }

  get hill(): HillRt {
    return this.hills[this.active]!;
  }

  reset(): void {
    this.active = 0;
    this.moveAt = this.host.tick + this.moveTicks;
    this.held.clear();
    this.holder = null;
  }

  step(): void {
    const host = this.host;
    if (host.tick >= this.moveAt) {
      this.moveAt = host.tick + this.moveTicks;
      if (this.hills.length > 1) {
        this.active = (this.active + 1) % this.hills.length;
        this.holder = null;
        this.keepersAt = -1;
        host.emit({ e: 'hill', a: 'move', i: this.hill.index, team: null });
      }
    }
    const present = new Set<string>();
    for (const c of host.combatants()) if (c.alive && c.faction && onHill(this.hill, c.move.pos)) present.add(c.faction);
    const holder = present.size === 1 ? [...present][0]! : present.size > 1 ? 'contested' : null;
    if (holder !== this.holder) {
      this.holder = holder;
      this.keepersAt = -1;
      host.emit({ e: 'hill', a: 'hold', i: this.hill.index, team: holder === 'contested' ? null : holder });
    }
    if (holder && holder !== 'contested') {
      const ticks = (this.held.get(holder) ?? 0) + 1;
      this.held.set(holder, ticks);
      if (host.rules.scoreLimit > 0 && Math.floor(ticks / TICK_RATE) >= host.rules.scoreLimit) host.scoreLimitReached();
    }
  }

  onKill(): void {}

  onLeave(): void {}

  /** Host handoff: the team scores a checkpoint carried (as teamScores gives them). */
  restoreScores(scores: ReadonlyMap<string, number>): void {
    for (const t of this.host.teams) this.held.set(t.id, (scores.get(t.id) ?? 0) * TICK_RATE);
  }

  /** Host handoff: the hill in play, for the checkpoint (`kh`; net/handoff.ts HillCheckpoint). */
  khState(): HillCheckpoint {
    return [this.active, Math.max(0, Math.ceil((this.moveAt - this.host.tick) / TICK_RATE)), this.hills.length];
  }

  /**
   * Host handoff: the hill a checkpoint `age` seconds old had in play, for the time it had left (Match.resume, after its
   * reset); one whose time ran out meanwhile moves on at the first step. From a map with other hills: left as it is.
   */
  restoreKhState([place, seconds, hills]: HillCheckpoint, age: number): void {
    if (hills !== this.hills.length || place >= hills) return;
    this.active = place;
    this.moveAt = this.host.tick + Math.min(this.moveTicks, Math.max(0, seconds - age) * TICK_RATE);
    this.keepersAt = -1;
  }

  teamScores(): Map<string, number> {
    return new Map(this.host.teams.map((t) => [t.id, Math.floor((this.held.get(t.id) ?? 0) / TICK_RATE)]));
  }

  snapshot(): ModeSnapshot {
    const teams = this.host.teams;
    const holder = this.holder === 'contested' ? -2 : teams.findIndex((t) => t.id === this.holder);
    return {
      ts: teams.map((t) => Math.floor((this.held.get(t.id) ?? 0) / TICK_RATE)),
      hl: [this.hill.index, holder, this.hills.length > 1 ? Math.max(0, Math.ceil((this.moveAt - this.host.tick) / TICK_RATE)) : 0],
    };
  }

  botAwareness(): number {
    return Infinity;
  }

  blocksVehicle(): boolean {
    return false;
  }

  /** Each team's way from its spawn to every hill. */
  botTrips(): readonly BotTripSpec[] {
    const out: BotTripSpec[] = [];
    for (const t of this.host.teams) {
      const home = teamHome(this.host.spawnPoints, t.id);
      if (home) for (const h of this.hills) if (h.index >= 0) out.push({ team: t.id, from: home, to: { ...h.pos }, kind: 'attack' });
    }
    return out;
  }

  /** Fireteams' "Defend the objective": the hill in play. */
  defendSpot(): Vec3 | null {
    return { ...this.hill.pos };
  }

  /**
   * The team brain's brief: everyone goes for the hill; while the other team holds it, they gather first and retake it
   * together (a group push), otherwise straight in.
   */
  botBrief(team: string): SideBrief | null {
    const theirs = this.holder !== null && this.holder !== 'contested' && this.holder !== team;
    return { attack: { pos: { ...this.hill.pos }, stage: theirs }, intercept: null, playbook: playbookFor('core.koth').team };
  }

  /** Which bots of each side keep to the hill (`hillKeepers`), worked out once a tick. */
  private keepersAt = -1;
  private readonly keepers = new Set<number>();

  /**
   * The bots that keep to the hill this tick: of each side's living bots (by slot, so the same ones keep to it while
   * they live), HILL_KEEP_SHARE (at least HILL_KEEP_MIN), and all of them while the other side holds it alone or it is
   * contested (step on to take it back), or while nobody holds it and the side scores nothing (step on to take it).
   */
  hillKeepers(): ReadonlySet<number> {
    const host = this.host;
    if (this.keepersAt === host.tick) return this.keepers;
    this.keepersAt = host.tick;
    this.keepers.clear();
    const all = host.combatants();
    for (const t of host.teams) {
      const bots = all.filter((c) => c.faction === t.id && c.alive && c.kind === 'bot').sort((a, b) => a.slot - b.slot);
      const ours = this.holder === t.id;
      const n = ours ? Math.min(bots.length, Math.max(HILL_KEEP_MIN, Math.ceil(bots.length * HILL_KEEP_SHARE))) : bots.length;
      for (let i = 0; i < n; i++) this.keepers.add(bots[i]!.slot);
    }
    return this.keepers;
  }

  /** How near its middle each hill lets a bot come (`reachOf`). */
  private readonly reaches = new Map<HillRt, number>();

  /** The least radius a bot can get within: 0 on a clear hill; with something solid on its middle, a step past the floor nearest it. */
  private reachOf(h: HillRt): number {
    let r = this.reaches.get(h);
    if (r === undefined) {
      const floor = this.host.floorNear(h.pos, h.radius);
      const off = floor ? horizontalDistance(floor, h.pos) : 0;
      this.reaches.set(h, (r = off > 0.3 ? Math.min(h.radius, off + 1) : 0));
    }
    return r;
  }

  /**
   * The hill as a goal (mode review fix 2, 2026-12-12). Before, everyone went for the hill as a place to hold, and what
   * happened near it came first (bots/brain.ts scored choices): bots ringed the hill fighting (51 % of them within 25 m)
   * while 4 % stood on it, and it was empty 69 % of the time, contested under 1 %. Now the hill's keepers
   * (`hillKeepers`: a share of a side holding it, the whole side while it doesn't) keep to it (`push`: they fight on
   * the move on their way and don't turn aside for noises or enemies that slipped away), and stand within the hill,
   * its floor included (the brain counts a goal reached only within 2 m of its height, as `onHill` counts its floor).
   * The rest of a side holding it hold round it as before: what happens near the hill draws them on, gunfire further
   * off doesn't.
   */
  botGoal(c: Combatant): BotGoal | null {
    const h = this.hill;
    const radius = Math.max(1, h.radius * 0.6 - (c.slot % 3), this.reachOf(h));
    if (c.kind === 'bot' && this.hillKeepers().has(c.slot)) return { pos: h.pos, radius, push: true, stand: true, detour: HILL_KEEP_DETOUR };
    return { pos: h.pos, radius };
  }
}
