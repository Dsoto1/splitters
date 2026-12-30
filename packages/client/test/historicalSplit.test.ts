import { CORE_LOOKS, characterSections, lookGroup } from '@tiletrigger/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ICONS_OF_HISTORY, splitHistorical } from '../src/frontend/design/historicalSplit.ts';
import { RELATED } from '../src/frontend/design/relatedCharacters.ts';
import { keepRecentUnlocks, recentUnlocks } from '../src/recentUnlocks.ts';

/** Historical shown as two sections (owner, 2026-12-30), whom characters belong with, and what a match unlocked lately. */
const roster = CORE_LOOKS.filter((l) => !l.variantOf && !l.npcOnly && lookGroup(l.id)).map((l) => ({ id: l.id, name: l.name, group: l.collection ?? lookGroup(l.id)! }));

describe('Historical', () => {
  it('stands as Icons of History (20) and Warriors of Time (24), beside Legends, nobody twice and nobody lost', () => {
    const before = characterSections(roster);
    const after = splitHistorical(before);
    const at = before.findIndex((s) => s.id === 'historical');
    expect(after.slice(at, at + 3).map((s) => [s.id, s.label, s.looks.length])).toEqual([['icons', 'Icons of History', 20], ['warriors', 'Warriors of Time', 24], ['legends', 'Legends', 7]]);
    const [icons, warriors] = after.slice(at) as [(typeof after)[0], (typeof after)[0]];
    expect(icons.looks.map((l) => l.id)).toEqual(ICONS_OF_HISTORY);
    // The period characters in the order they had, Shaka with his period.
    expect(warriors.looks.map((l) => l.id)).toEqual(before[at]!.looks.map((l) => l.id).filter((id) => !ICONS_OF_HISTORY.includes(id!)));
    expect(warriors.looks.some((l) => l.id === 'core.shaka')).toBe(true);
    expect(new Set([...icons.looks, ...warriors.looks].map((l) => l.id)).size).toBe(44);
    // Everything else as it was, and the group itself is one still (unlocks, bots, maps).
    expect(after.filter((s) => s !== icons && s !== warriors)).toEqual(before.filter((s) => s.id !== 'historical'));
    for (const id of ICONS_OF_HISTORY) expect(lookGroup(id)).toBe('historical');
  });
});

describe('Whom they belong with', () => {
  it('are characters there are, each in one circle', () => {
    const everyone = RELATED.flatMap((r) => r.looks);
    expect(new Set(everyone).size).toBe(everyone.length);
    for (const id of everyone) expect(roster.some((l) => l.id === id), id).toBe(true);
  });
});

describe('Recently unlocked', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('keeps the characters a match unlocked, newest first, each account by itself, and lives with a broken store', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    const got = (kind: string, id: string) => ({ kind, id, name: id, how: { level: 2 } }) as never;
    keepRecentUnlocks([got('character', 'core.khan'), got('weapon', 'core.smg')], null, 1000);
    keepRecentUnlocks([got('character', 'core.abe')], null, 2000);
    keepRecentUnlocks([got('character', 'core.mei')], 'someone', 3000);
    expect(recentUnlocks(null)).toEqual(['core.abe', 'core.khan']);
    expect(recentUnlocks('someone')).toEqual(['core.mei']);
    store.set('tiletrigger.recentUnlocks', '{"guest":[{"id":5},null,{"id":"core.abe"}],"x":3}');
    expect(recentUnlocks(null)).toEqual([]);
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } });
    expect(() => keepRecentUnlocks([got('character', 'core.abe')], null)).not.toThrow();
    expect(recentUnlocks(null)).toEqual([]);
  });
});
