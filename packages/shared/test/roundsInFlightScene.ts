import { BUTTON_FIRE, DEFAULT_DEATHMATCH_RULES, DEFAULT_TEAMS, PLAYER, getWeapon, lookAngles, weaponCode, type Faction, type GameEvent, type MapDocument, type MatchRules, type PlayerInput } from '../src/index.ts';
import { BotFiller, Match, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * The fixture of roundsInFlight.test.ts (audit A3 / BT04), shared with the client's career check
 * (packages/client/test/roundsInFlightCareer.test.ts): the 100 m pistol fixture of ballistics.test.ts ("a round aimed
 * at a still target far off"), seed 1, people placed by hand, one round fired on tick 61 and in the air about 18 ticks.
 */

export const [E, T] = DEFAULT_TEAMS as [Faction, Faction];
export const eye = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y + PLAYER.eyeHeight, z: p.z });
export const head = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y + 1.66, z: p.z });

/** A long, wide open deck (x 0..208 m, z ±28 m). */
function range(): MapDocument {
  const tiles = [];
  for (let x = 0; x < 26; x++) for (let y = -3; y <= 3; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 20]]);
}

export type Tally = { shots: number; hits: number; streak: number; best: number };
export type Inner = { kill(v: Combatant, k: Combatant | null, w: string): void; awards: { tally: Map<number, Tally> }; teamScore?: Map<string, number> };
export const inner = (m: Match) => m as unknown as Inner;
export const kills = (ev: GameEvent[]) => ev.filter((e): e is Extract<GameEvent, { e: 'kill' }> => e.e === 'kill');
export const impacts = (ev: GameEvent[]) => ev.filter((e): e is Extract<GameEvent, { e: 'impact' }> => e.e === 'impact');
export const shots = (ev: GameEvent[]) => ev.filter((e): e is Extract<GameEvent, { e: 'shot' }> => e.e === 'shot');

export function give(c: Combatant, id: string): void {
  const def = getWeapon(id);
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  c.current = weaponCode(def);
  c.raiseTicks = 0;
  c.fireCooldown = 0;
}

/** People placed by hand on the deck, each with a pistol, held where they stand; `fire` has some of them shoot once. */
export function scene(rules: MatchRules, people: { name: string; team?: string; at: [number, number]; hp?: number }[]) {
  const match = new Match(range(), { ...rules, respawnDelayTicks: 100_000 }, 1);
  const filler = new BotFiller(match);
  const who = people.map((p) => match.addHuman(p.name, undefined, p.team)!);
  const spots = new Map<Combatant, [number, number]>();
  const place = (c: Combatant, at: [number, number]) => {
    spots.set(c, at);
    c.move = { pos: { x: at[0], y: 0, z: at[1] }, velY: 0, grounded: true };
  };
  who.forEach((c, i) => {
    place(c, people[i]!.at);
    give(c, 'core.pistol');
  });
  let seq = 0;
  const aims = new Map<Combatant, { yaw: number; pitch: number }>();
  const aim = (c: Combatant, at: { x: number; y: number; z: number }) => aims.set(c, lookAngles(eye(c.move.pos), at));
  const log: GameEvent[] = [];
  /** Steps `n` ticks; `firing`: who holds the trigger (or, a number, which buttons) on which tick (the match's tick as the step starts). */
  const run = (n: number, firing: (c: Combatant, tick: number) => boolean | number = () => false): GameEvent[] => {
    const out: GameEvent[] = [];
    for (let i = 0; i < n; i++) {
      for (const c of match.combatants()) {
        if (c.kind !== 'human') continue;
        const look = aims.get(c) ?? { yaw: c.yaw, pitch: c.pitch };
        const held = firing(c, match.tick);
        const input: PlayerInput = { seq: ++seq, forward: 0, right: 0, ...look, buttons: typeof held === 'number' ? held : held ? BUTTON_FIRE : 0 };
        match.queueInputs(c.slot, [input]);
      }
      out.push(...match.step());
    }
    log.push(...out);
    return out;
  };
  // Full health but for the ones set (after the first steps: joining sets it).
  run(1);
  who.forEach((c, i) => {
    c.health = people[i]!.hp ?? c.maxHealth;
    c.armor = 0;
    c.invulnerable = false;
    c.shieldUntil = 0;
  });
  return { match, filler, who, aim, run, log, place, tallyOf: (slot: number) => inner(match).awards.tally.get(slot) };
}

/** The tick the round is fired on: everyone settled, the shooter's pistol up. */
export const FIRE = 61;
/** Ticks to watch after the shot (the round lands about 18 after). */
export const WATCH = 40;


/** Free-for-all: the shooter (slot 0) and a 1 HP target 100 m off. The round is fired on tick 61 and is in the air. */
export function ffa() {
  const s = scene(DEFAULT_DEATHMATCH_RULES, [
    { name: 'Ann', at: [0, 0] },
    { name: 'Tom', at: [100, 0], hp: 1 },
  ]);
  const [ann, tom] = s.who as [Combatant, Combatant];
  s.aim(ann, head(tom.move.pos));
  s.run(FIRE - s.match.tick);
  const fired = s.run(1, (c) => c === ann);
  const shot = shots(fired).filter((e) => e.s === ann.slot);
  // One round, in flight: nothing has landed yet.
  if (shot.length !== 1 || shot[0]!.fl?.join() !== '0' || !tom.alive) throw new Error('the fixture did not fire one round in flight');
  return { ...s, ann, tom, fired };
}

