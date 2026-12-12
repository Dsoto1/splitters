// Bot review 2026-12-11, fix 4's follow-up (docs/bots/2026-12-11-fixes3.md): a squad already on the enemy's side with
// no contact there looks for them elsewhere, not at their spawn again.
import { describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, TICK_RATE, horizontalDistance, type Vec3 } from '../src/index.ts';
import { BotDirector, type DirectorMember } from '../src/bots/director.ts';
import { RegionMap, regionLayout } from '../src/bots/regions.ts';
import { BOT_SWITCHES } from '../src/bots/brain.ts';

const grid = (): Vec3[] => {
  const out: Vec3[] = [];
  for (let x = 0; x < 140; x += 7) for (let z = 0; z < 140; z += 7) out.push({ x, y: 0, z });
  return out;
};
const member = (slot: number, pos: Vec3, over: Partial<DirectorMember> = {}): DirectorMember => ({ slot, pos, fighting: false, enemyAt: null, free: true, teamLeader: false, profile: CORE_BOT_PROFILES[3]!, ...over });
const spawn = { x: 130, y: 0, z: 130 };

/** Squad goals picked by fresh directors for eight bots standing at the enemy's spawn (one of them maybe in a fight). */
function goals(contact: boolean): Vec3[] {
  const places = grid();
  const out: Vec3[] = [];
  for (let seed = 1; seed <= 40; seed++) {
    const d = new BotDirector(seed, regionLayout(places), places);
    const ms = Array.from({ length: 8 }, (_, i) => member(i, { x: 120 + (i % 3) * 2, y: 0, z: 120 + Math.floor(i / 3) * 2 }, contact && i === 7 ? { fighting: true, enemyAt: { x: 110, y: 0, z: 125 } } : {}));
    d.update(TICK_RATE * 60, 'red', ms.map((m) => m.pos), ms, [spawn], true, () => {});
    for (const s of d.squads('red')) if (s.goal) out.push(s.goal);
  }
  return out;
}
const atSpawn = (gs: Vec3[]) => gs.filter((g) => horizontalDistance(g, spawn) < 30).length / gs.length;

describe('a quiet squad on the enemy\'s side (fix 4 follow-up)', () => {
  it('looks for them elsewhere; with a contact there, or the switch off, it keeps at their side as before', () => {
    const quiet = goals(false);
    const fighting = goals(true);
    BOT_SWITCHES.quietHunt = false;
    const off = goals(false);
    BOT_SWITCHES.quietHunt = true;
    expect(quiet.length).toBeGreaterThan(20);
    expect(atSpawn(quiet)).toBeLessThan(0.1);
    expect(atSpawn(off)).toBeGreaterThan(0.3);
    expect(atSpawn(fighting)).toBeGreaterThan(0.3);
  });

  it('RegionMap.contactWithin: a contact of the last 20 s near the spot', () => {
    const r = new RegionMap(regionLayout(grid()));
    r.contact({ x: 70, y: 0, z: 70 }, 100 + 20 * TICK_RATE);
    expect(r.contactWithin({ x: 80, y: 0, z: 70 }, 60, 100)).toBe(true);
    expect(r.contactWithin({ x: 0, y: 0, z: 0 }, 60, 100)).toBe(false);
    expect(r.contactWithin({ x: 80, y: 0, z: 70 }, 60, 100 + 21 * TICK_RATE)).toBe(false);
  });
});
