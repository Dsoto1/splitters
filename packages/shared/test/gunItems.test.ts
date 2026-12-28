import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, GUN_ITEMS, UNLOCKS, careerXp, classDowns, emptyCareer, gunItemState, levelOf, openPicks, opticShape, xpAtLevel, type Career } from '../src/index.ts';
import { ATTACHMENT_KINDS } from '../src/sim/attachments.ts';
import { OPTIC_KINDS } from '../src/content/optics.generated.ts';

const career = (c: Partial<Career>) => ({ career: { ...emptyCareer(), ...c } });
/** A career with exactly `xp` of experience (points only: no kills, wins or matches that count for something else). */
const withXp = (xp: number) => {
  const p = career({ points: xp });
  expect(careerXp(p.career)).toBe(xp);
  return p;
};
const rifles = (n: number) => career({ weaponKills: { 'core.rifle': n - 40, 'core.burst_rifle': 40 } });

describe('gun items: what a player earns for their guns (owner, 2026-12-28)', () => {
  it("has every one of today's sights and attachments open with an empty career", () => {
    const today = [...Object.keys(OPTIC_KINDS), ...Object.keys(ATTACHMENT_KINDS)];
    expect(today.length).toBeGreaterThan(15);
    for (const id of today) expect(gunItemState(id, career({})), id).toEqual({ open: true, need: '' });
    // None of them shares a name with a new item.
    expect(GUN_ITEMS.filter((i) => today.includes(i.id))).toEqual([]);
  });

  it('has the tile charm and the sand finish open from the start, and nothing else of the new ones', () => {
    expect(GUN_ITEMS.filter((i) => gunItemState(i.id, career({})).open).map((i) => i.id)).toEqual(['tile', 'sand']);
  });

  it.each([
    ['lightstock', 4],
    ['slate', 6],
    ['die', 8],
    ['compact', 10],
  ])('%s opens at level %i, not one point of experience before', (id, level) => {
    const just = withXp(xpAtLevel(level));
    expect(levelOf(careerXp(just.career)).level).toBe(level);
    expect(gunItemState(id, withXp(xpAtLevel(level) - 1))).toEqual({ open: false, need: `Level ${level}` });
    expect(gunItemState(id, just)).toEqual({ open: true, need: `Level ${level}` });
  });

  it.each([
    ['heavystock', 100, '100 rifle downs', rifles],
    ['forest', 200, '200 downs', (kills: number) => career({ kills })],
    ['lacquer', 500, '500 downs', (kills: number) => career({ kills })],
    ['snow', 2000, '2,000 downs', (kills: number) => career({ kills })],
    ['bell', 10, '10 wins', (wins: number) => career({ wins })],
    ['tower', 25, '25 wins', (wins: number) => career({ wins })],
    ['lantern', 100, '100 wins', (wins: number) => career({ wins })],
    ['idol', 300, '300 matches', (matches: number) => career({ matches })],
  ] as const)('%s opens at %i, one before it says how far', (id, goal, need, at) => {
    expect(gunItemState(id, at(goal - 1))).toEqual({ open: false, need, count: goal - 1, goal });
    expect(gunItemState(id, at(goal))).toEqual({ open: true, need, count: goal, goal });
    expect(gunItemState(id, at(goal + 50))).toEqual({ open: true, need, count: goal, goal });
  });

  it('is all there in the tests above: every item has its case', () => expect(GUN_ITEMS).toHaveLength(2 + 4 + 8));

  it("counts the rifle class's guns for the heavy stock, no other gun's", () => {
    expect(CORE_WEAPONS['core.smg']!.category).toBe('smg');
    expect(classDowns('rifle', { weaponKills: { 'core.rifle': 3, 'core.smg': 50, 'core.sniper': 50, 'core.nope': 9 } })).toBe(3);
    expect(classDowns('rifle', {})).toBe(0);
  });

  it('gives each kind a name hosts, the account and the browser take', () => {
    for (const i of GUN_ITEMS) {
      expect(i.id).toMatch(/^[a-z0-9]{1,12}$/);
      expect(opticShape({ 'core.rifle-st': i.id })).toEqual({ 'core.rifle-st': i.id });
    }
    expect(new Set(GUN_ITEMS.map((i) => i.id)).size).toBe(GUN_ITEMS.length);
  });

  it('leaves the rewards shown today as they are (the items join them with their pages)', () => {
    expect(UNLOCKS.filter((u) => GUN_ITEMS.some((i) => i.id === u.id))).toEqual([]);
  });

  it('a locked item in a saved list is not used, stays in the list, takes no other pick along, and counts once earned', () => {
    const saved = Object.freeze({ 'core.rifle': 'compact', 'core.smg': 'holo', 'core.rifle-mz': 'suppressor', 'core.rifle-ch': 'tile', 'core.rifle-st': 'heavystock' });
    const used = openPicks(saved, career({}));
    expect(used).toEqual({ 'core.smg': 'holo', 'core.rifle-mz': 'suppressor', 'core.rifle-ch': 'tile' });
    expect(Object.keys(saved)).toHaveLength(5);
    expect(openPicks(saved, rifles(100))).toEqual({ ...used, 'core.rifle-st': 'heavystock' });
    const all = career({ points: xpAtLevel(10), weaponKills: { 'core.rifle': 100 } });
    expect(openPicks(saved, all)).toBe(saved);
  });
});
