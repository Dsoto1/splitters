import { describe, expect, it } from 'vitest';
import { NPC_ID_BASE } from '@tiletrigger/shared';
import { UAV_MAX_ENEMIES, uavEnemyBlips } from '../src/game/uavBlips.ts';

/**
 * HU03 (docs/audits/gpt/HUD.md): a UAV sweep shows every enemy, and when it must leave some out (more than
 * UAV_MAX_ENEMIES, a horde's), it leaves out the farthest, never the one beside you. The audit's case: alternating
 * factions in slot order, the observers at x = -40 and +40, the last two slots at +38 and -38, everyone else past +120.
 */
const team = (slot: number) => slot % 2;
function poses(n: number) {
  return Array.from({ length: n }, (_, slot) => ({ slot, x: slot === n - 1 ? -38 : slot === n - 2 ? 38 : slot === 0 ? -40 : slot === 1 ? 40 : 120 + slot, z: 0, alive: true }));
}

describe('HU03: the UAV shows every enemy, the nearest first', () => {
  for (const n of [64, 96]) {
    for (const observer of [0, 1]) {
      it(`${n} players, observer slot ${observer}: every enemy, the one 2 m away included`, () => {
        const list = poses(n);
        const blips = uavEnemyBlips(observer, list, (s) => team(s) === team(observer), team);
        const enemies = list.filter((p) => team(p.slot) !== team(observer));
        expect(blips).toHaveLength(enemies.length);
        const me = list[observer]!;
        expect(blips.some((b) => Math.abs(b.x - me.x) === 2)).toBe(true);
        expect(blips.every((b) => b.sym === 1 - team(observer))).toBe(true);
      });
    }
  }

  it('the same list reversed gives the same dots', () => {
    const list = poses(96);
    const key = (b: { x: number; z: number }) => `${b.x},${b.z}`;
    const a = uavEnemyBlips(0, list, (s) => team(s) === 0, team).map(key).sort();
    const b = uavEnemyBlips(0, [...list].reverse(), (s) => team(s) === 0, team).map(key).sort();
    expect(b).toEqual(a);
  });

  it('a horde past the cap: the nearest hostile NPCs, the one beside you first', () => {
    const list = [{ slot: 0, x: 0, z: 0, alive: true }];
    for (let i = 0; i < 200; i++) list.push({ slot: NPC_ID_BASE + i, x: 300 - i, z: 0, alive: true });
    const blips = uavEnemyBlips(0, list, () => false, () => -1);
    expect(blips).toHaveLength(UAV_MAX_ENEMIES);
    expect(Math.min(...blips.map((b) => b.x))).toBe(101);
    expect(Math.max(...blips.map((b) => b.x))).toBe(101 + UAV_MAX_ENEMIES - 1);
    expect(blips.every((b) => b.sym === undefined)).toBe(true);
  });

  it('allies, the dead and yourself are not on it', () => {
    const list = [
      { slot: 0, x: 0, z: 0, alive: true },
      { slot: 1, x: 1, z: 0, alive: true },
      { slot: 2, x: 2, z: 0, alive: false },
      { slot: 3, x: 3, z: 0, alive: true },
    ];
    expect(uavEnemyBlips(0, list, (s) => s === 3, team).map((b) => b.x)).toEqual([1]);
  });
});
