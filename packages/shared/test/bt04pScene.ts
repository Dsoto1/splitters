import { DEFAULT_DEATHMATCH_RULES, DEFAULT_RULES, THROWABLE_DEFS, throwableWeaponId, type GameEvent, type MatchRules, type ProjectileSpec, type ThrowableKind } from '../src/index.ts';
import type { Combatant, Match } from '../src/match.ts';
import { E, T, kills, scene } from './roundsInFlightScene.ts';

/**
 * BT04-P (from proto/bt04p-sources): the fixture of the bt04p*.test.ts files. The open deck and hand-placed
 * people of roundsInFlightScene.ts; delayed damage sources are put in the match's own lists (a planted mine, a rocket
 * in the air, a grenade about to go off, a fire) as the match itself makes them, owned by a slot, and the owner's
 * place then changes: (a) they die and respawn in it, (b) they leave and someone new takes it, (c) they change team,
 * (d) it is left empty. docs/match/2026-12-20-bt04p-sources.md has the table.
 */

export { E, T, kills };
export type FF = MatchRules['friendlyFire'];
export const tdm = (ff?: FF, more: Partial<MatchRules> = {}): MatchRules => ({ ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0, ...(ff ? { friendlyFire: ff } : {}), ...more });
export const ffaRules: MatchRules = { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 };

type V = { x: number; y: number; z: number };
/** A projectile as Match keeps it (sim/match.ts `Projectile`): the fields these tests set or read. Made as `launch` makes it: its shooter (`by`) and their side then. */
export type Shot = { id: number; owner: number; by: Combatant; side: string | null; spec: ProjectileSpec; weapon: string; pos: V; vel: V; ticksLeft: number; age: number; stuck?: boolean; armAt?: number; stuckTo?: Combatant; stuckOffset?: V };
export type FireZone = { kind: string; pos: V; radius: number; owner: number; endTick: number; by: Combatant; side: string | null };
export type MineView = { id: number; ours: boolean };
type Inner = {
  projectiles: Shot[];
  zones: FireZone[];
  nextProjectileId: number;
  kill(v: Combatant, k: Combatant | null, w: string): void;
  spawn(c: Combatant): void;
  joinTeam(c: Combatant, to: string): void;
  fallKill(c: Combatant): void;
  buildSentry(c: Combatant, at: V, yaw: number): boolean;
  plantedMines(): Shot[];
  minesFor(c: Combatant, planted: readonly Shot[]): MineView[];
  mounts: { builtBy?: number; alive: boolean; faction: string | null; pos: V; aimYaw: number }[];
};
export const inner = (m: Match) => m as unknown as Inner;

/** Past the 8 ticks in which a thrown thing can't touch its thrower (OWNER_GRACE_TICKS). */
const SETTLED = 100;

export function bt04p(rules: MatchRules, people: { name: string; team?: string; at: [number, number]; hp?: number }[]) {
  const s = scene(rules, people);
  const m = inner(s.match);
  s.run(61 - s.match.tick);
  const add = (p: Omit<Shot, 'id'>): Shot => {
    const shot = { id: m.nextProjectileId++, ...p };
    m.projectiles.push(shot);
    return shot;
  };
  /** A thrown mine lying armed at `at` (what stepProjectiles leaves once it has landed and armed), laid by `by`. */
  const plant = (by: Combatant, at: [number, number], kind: ThrowableKind = 'mine'): Shot =>
    add({ owner: by.slot, by, side: by.faction, spec: THROWABLE_DEFS[kind].projectile, weapon: throwableWeaponId(kind), pos: { x: at[0], y: 0.06, z: at[1] }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 90 * 60, age: SETTLED, stuck: true, armAt: 0 });
  /** A thrown thing of `by`'s lying at `at`, about to go off in `fuse` ticks. */
  const lob = (by: Combatant, kind: ThrowableKind, at: [number, number], fuse: number): Shot =>
    add({ owner: by.slot, by, side: by.faction, spec: THROWABLE_DEFS[kind].projectile, weapon: throwableWeaponId(kind), pos: { x: at[0], y: 0.1, z: at[1] }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: fuse, age: SETTLED });
  /** A weapon's projectile of `by`'s in the air at `from` (chest height), flying along +x. */
  const flying = (by: Combatant, weapon: string, spec: ProjectileSpec, from: [number, number], age = SETTLED): Shot =>
    add({ owner: by.slot, by, side: by.faction, spec, weapon, pos: { x: from[0], y: 1.1, z: from[1] }, vel: { x: spec.speed, y: 0, z: 0 }, ticksLeft: Math.round(spec.fuseSeconds * 60), age });
  /** (b) and (d): `c` leaves the match (Match.remove, as a host does for a guest who goes); their slot is empty. */
  const leaves = (c: Combatant): number => {
    s.match.remove(c.slot);
    if (s.match.slots[c.slot] !== null) throw new Error('the slot did not empty');
    return c.slot;
  };
  /** (b): someone new joins into the free slot (the first free one: the one just left), on `team`, placed out of the way. */
  const joins = (name: string, team: string | undefined, slot: number, at: [number, number] = [190, 20]): Combatant => {
    const c = s.match.addHuman(name, undefined, team)!;
    if (c.slot !== slot) throw new Error(`the newcomer took slot ${c.slot}, not ${slot}`);
    if (team !== undefined && c.faction !== team) throw new Error(`the newcomer is on ${c.faction}, not ${team}`);
    ready(c, at);
    return c;
  };
  /** Stand `c` at `at`, unprotected, with `hp` health. */
  const ready = (c: Combatant, at: [number, number], hp?: number): void => {
    s.place(c, at);
    c.health = hp ?? c.maxHealth;
    c.armor = 0;
    c.invulnerable = false;
    c.shieldUntil = 0;
  };
  /** (a): `c` dies (a fall, nobody's kill) and is back in the same slot, the same combatant, placed at `at`. */
  const diesAndRespawns = (c: Combatant, at: [number, number]): void => {
    m.kill(c, null, 'core.fall');
    if (c.alive) throw new Error('still alive');
    m.spawn(c);
    if (!c.alive || s.match.slots[c.slot] !== c) throw new Error('did not respawn in their slot');
    // (Their own death's events are out of the way of what the test reads next.)
    s.run(1);
    ready(c, at);
  };
  /** (c): `c` plays for `to` from now on (Match.joinTeam: what a team switch does at their spawn). */
  const changesTeam = (c: Combatant, to: string): void => {
    m.joinTeam(c, to);
    if (c.faction !== to) throw new Error('team not changed');
  };
  const points = (): number => [...s.match.teamScores().values()].reduce((a, b) => a + b, 0);
  const killsOf = (ev: GameEvent[], victim: Combatant) => kills(ev).filter((k) => k.victim === victim.slot);
  return { ...s, m, plant, lob, flying, leaves, joins, ready, diesAndRespawns, changesTeam, points, killsOf };
}

/** 2 v 2 Team Deathmatch: Ann and Eve (Embers), Tia and Tao (Tide), far apart; slots 0..3 in that order. */
export function squads(ff?: FF, more: Partial<MatchRules> = {}) {
  const s = bt04p(tdm(ff, more), [
    { name: 'Ann', team: E.id, at: [0, 0] },
    { name: 'Eve', team: E.id, at: [0, 20] },
    { name: 'Tia', team: T.id, at: [150, 0] },
    { name: 'Tao', team: T.id, at: [150, 20] },
  ]);
  const [ann, eve, tia, tao] = s.who as [Combatant, Combatant, Combatant, Combatant];
  return { ...s, ann, eve, tia, tao };
}
