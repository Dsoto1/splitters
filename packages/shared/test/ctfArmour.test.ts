import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CTF_RULES, DEFAULT_TEAMS, initPhysics, type Faction, type GameEvent, type MapDocument } from '../src/index.ts';
import { CtfMode, FLAG_CARRIER_ARMOUR, Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

// The carrier's armour (owner, 2026-12-13: "carrier armour (25-50% armour?)"): while they carry the enemy flag, the
// carrier takes FLAG_CARRIER_ARMOUR less of the damage others deal them. Their own blasts and falls aren't cut.

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];

function ctfMap(): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_m', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]],
  );
  map.metadata.supportedModes = ['core.ctf'];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? A.id : B.id;
  });
  map.entities.push({ id: 'flag_a', kind: 'flag', position: [-1, 0, 0], yaw: 0, team: A.id }, { id: 'flag_b', kind: 'flag', position: [17, 0, 0], yaw: 0, team: B.id });
  return map;
}

const place = (c: Combatant, x: number, z = 0) => {
  c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true };
};
const steps = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};
type Hurt = { damage(v: Combatant, amount: number, attacker: Combatant | null, weapon: string): void };
/** What a hit of `amount` takes off `victim` (health and armour), from a fresh 100 health and no armour. */
function taken(m: Match, victim: Combatant, amount: number, attacker: Combatant | null, weapon = 'core.pistol'): number {
  victim.health = victim.maxHealth;
  victim.armor = 0;
  victim.spawnedAt = -10_000;
  (m as unknown as Hurt).damage(victim, amount, attacker, weapon);
  return victim.maxHealth - victim.health;
}

function setup() {
  const match = new Match(ctfMap(), { ...DEFAULT_CTF_RULES, timeLimitSeconds: 600 });
  const a = match.addHuman('a')!;
  const b = match.addHuman('b')!;
  const a2 = match.addHuman('a2')!;
  place(a, 6, 2);
  place(b, 8, 2);
  place(a2, 7, -2);
  steps(match, 2);
  // Past spawn protection.
  for (const c of [a, b, a2]) c.spawnedAt = -10_000;
  return { match, a, b, a2, ctf: match.mode as CtfMode };
}

describe('CTF carrier armour', () => {
  it('is within the owner range (25 to 50 %)', () => {
    expect(FLAG_CARRIER_ARMOUR).toBeGreaterThanOrEqual(0.25);
    expect(FLAG_CARRIER_ARMOUR).toBeLessThanOrEqual(0.5);
  });

  it('the carrier takes FLAG_CARRIER_ARMOUR less from an enemy; once they let go, full damage again', () => {
    const { match, a, b, ctf } = setup();
    const full = taken(match, b, 20, a);
    expect(full).toBeGreaterThan(0);
    // b takes A's flag.
    place(b, -1, 0);
    steps(match, 1);
    expect(ctf.carried(b)).toBeDefined();
    place(b, 8, -2);
    expect(taken(match, b, 20, a)).toBeCloseTo(full * (1 - FLAG_CARRIER_ARMOUR), 5);
    expect(ctf.damageTaken(b, a)).toBeCloseTo(1 - FLAG_CARRIER_ARMOUR, 9);
    // The shooter sees it: their hits on the carrier are armour hits (the existing armour hit marker and clank).
    const armouredFor = (v: Combatant, k: Combatant | null) => (match as unknown as { armouredFor(v: Combatant, k: Combatant | null): boolean }).armouredFor(v, k);
    expect(armouredFor(b, a)).toBe(true);
    expect(armouredFor(a, b)).toBe(false);
    // Scales with the mode's value (the bot measurements try others).
    ctf.carrierArmour = 0.5;
    expect(taken(match, b, 20, a)).toBeCloseTo(full * 0.5, 5);
    ctf.carrierArmour = FLAG_CARRIER_ARMOUR;
    // Killed: the flag drops, and the next life takes full damage.
    b.health = 1;
    (match as unknown as Hurt).damage(b, 50, a, 'core.pistol');
    expect(ctf.carried(b)).toBeUndefined();
    b.alive = true;
    expect(ctf.damageTaken(b, a)).toBe(1);
  });

  it("not on anyone else, nor on the carrier's own hurts (falls, hazards, their own blasts)", () => {
    const { match, a, b, a2, ctf } = setup();
    place(b, -1, 0);
    steps(match, 1);
    place(b, 8, -2);
    expect(ctf.carried(b)).toBeDefined();
    expect(ctf.damageTaken(a, b)).toBe(1);
    expect(ctf.damageTaken(a2, b)).toBe(1);
    expect(ctf.damageTaken(b, null)).toBe(1);
    expect(ctf.damageTaken(b, b)).toBe(1);
    const fall = taken(match, b, 20, null, 'core.fall');
    expect(fall).toBeCloseTo(taken(match, a, 20, null, 'core.fall'), 5);
  });
});
