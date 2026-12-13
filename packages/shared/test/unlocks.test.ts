import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CHALLENGES,
  CLASS_DEFS,
  CORE_LOOKS,
  CORE_WEAPONS,
  DEFAULT_RULES,
  MAP_FORMAT_VERSION,
  MODE_LABELS,
  MapEntity,
  STYLE_PACKS,
  UNLOCKS,
  addMatch,
  cleanFinds,
  earnedUnlocks,
  emptyCareer,
  lockOf,
  newUnlocks,
  nextUnlocks,
  xpAtLevel,
  unlockHint,
  unlockKey,
  type Career,
  type MatchSummary,
} from '../src/index.ts';
import { MIGRATIONS } from '../src/map/migrate.ts';

const root = new URL('../../../', import.meta.url);
const mapName = (id: string): string => (JSON.parse(readFileSync(new URL(`maps/${id}.json`, root), 'utf8')) as { metadata: { name: string } }).metadata.name;
const match = (o: Partial<MatchSummary> = {}): MatchSummary => ({ mode: 'core.tdm', result: 'win', kills: 10, deaths: 3, shots: 100, hits: 40, headshots: 2, bestStreak: 3, seconds: 400, weaponKills: {}, points: 120, ...o });
const progress = (career: Career, finds: string[] = []) => ({ career, finds });

describe('unlocks (owner, 2026-11-29: LittleBigPlanet-style)', () => {
  it('every unlock names real content, by the name it has', () => {
    for (const u of UNLOCKS) {
      const real =
        u.kind === 'weapon' ? CORE_WEAPONS[u.id]?.displayName
        : u.kind === 'character' ? CORE_LOOKS.find((l) => l.id === u.id)?.name
        : u.kind === 'mode' ? (MODE_LABELS as Record<string, string>)[u.id]
        : u.kind === 'tileset' ? STYLE_PACKS.find((p) => p.id === u.id)?.displayName
        : mapName(u.id);
      expect(real, unlockKey(u)).toBe(u.name);
      if ('challenge' in u.how) expect(CHALLENGES.some((c) => c.id === (u.how as { challenge: string }).challenge)).toBe(true);
      if ('prize' in u.how) expect(mapName(u.how.prize)).toBeTruthy();
    }
    expect(new Set(UNLOCKS.map(unlockKey)).size).toBe(UNLOCKS.length);
    // Every kind is in the first set, and every way of earning.
    expect(new Set(UNLOCKS.map((u) => u.kind)).size).toBe(5);
    expect(UNLOCKS.some((u) => 'prize' in u.how) && UNLOCKS.some((u) => 'challenge' in u.how)).toBe(true);
  });

  it('the starter set stays open: Quick Play, the main modes, the starting weapons and the starting characters', () => {
    const p = progress(emptyCareer());
    const quick = ['sandgate', 'canyon', 'crossroads', 'halcyon_station', 'frost_basin', 'bunker_cross', 'st_johns'];
    for (const m of quick) expect(lockOf('map', m, p)).toBeNull();
    for (const mode of ['core.deathmatch', 'core.tdm', 'core.ctf', 'core.koth', 'core.elim', 'core.bomb', 'core.hostage', 'core.breakthrough', 'core.coop', 'core.zombies', 'core.horde']) expect(lockOf('mode', mode, p), mode).toBeNull();
    const starting = new Set([...Object.values(DEFAULT_RULES).flatMap((r) => r.startingWeapons), ...Object.values(CLASS_DEFS).flatMap((c) => c.weapons)]);
    for (const w of starting) expect(lockOf('weapon', w, p), w).toBeNull();
    for (const l of CORE_LOOKS.filter((x) => x.collection === 'chrono' || x.id === 'core.dale')) expect(lockOf('character', l.id, p), l.id).toBeNull();
    // Only a few of each kind are ever locked.
    expect(UNLOCKS.filter((u) => u.kind === 'character').length).toBeLessThan(10);
  });

  it('earned by level, by challenge (from the career totals) and by a prize bubble found', () => {
    let c = emptyCareer();
    expect(lockOf('mode', 'core.roulette', progress(c))?.how).toEqual({ level: 2 });
    c = addMatch(c, match({ points: 400 }));
    // 400 + 25 + 50 XP: level 2.
    expect(lockOf('mode', 'core.roulette', progress(c))).toBeNull();
    expect(lockOf('map', 'pantry_raid', progress(c))).not.toBeNull();
    // Win 5 matches: Flavius Rule.
    for (let i = 0; i < 4; i++) c = addMatch(c, match({ points: 0, kills: 0, headshots: 0, bestStreak: 0 }));
    expect(lockOf('map', 'sandfall_colosseum', progress(c))).toBeNull();
    // A mode's line: 3 Capture the Flag wins.
    expect(lockOf('mode', 'core.forts', progress(c))).not.toBeNull();
    for (let i = 0; i < 3; i++) c = addMatch(c, match({ mode: 'core.ctf' }));
    expect(lockOf('mode', 'core.forts', progress(c))).toBeNull();
    // A prize: only its find.
    expect(lockOf('character', 'core.trex', progress(c))).not.toBeNull();
    expect(lockOf('character', 'core.trex', progress(c, ['character:core.trex']))).toBeNull();
    expect(earnedUnlocks(progress(c, ['character:core.trex'])).has('character:core.trex')).toBe(true);
  });

  it("a match's new unlocks, and how a locked card says to earn one", () => {
    const before = progress(emptyCareer());
    const after = progress(addMatch(emptyCareer(), match({ points: 1000 })), ['character:core.trex']);
    // 1000 + 75 XP: level 3 (Roulette at 2; Pantry Raid and the Acid Blaster at 3), and the prize.
    expect(newUnlocks(before, after).map(unlockKey)).toEqual(['mode:core.roulette', 'map:pantry_raid', 'weapon:core.bubble_blaster', 'character:core.trex']);
    expect(newUnlocks(after, after)).toEqual([]);
    const at = (key: string) => UNLOCKS.find((u) => unlockKey(u) === key)!;
    expect(unlockHint(at('map:sushi_belt_sumo'))).toBe('Reach level 5');
    expect(unlockHint(at('map:sandfall_colosseum'), undefined, progress(addMatch(emptyCareer(), match())))).toBe('Win 5 matches (1/5)');
    expect(unlockHint(at('character:core.trex'), mapName)).toBe("Find the prize bubble on St. Jasper's Military Academy");
  });

  it("the next level with rewards (the post-match screen's Next), and the XP still to go", () => {
    expect(xpAtLevel(1)).toBe(0);
    expect(xpAtLevel(3)).toBe(900);
    const n = nextUnlocks(progress(emptyCareer()))!;
    expect(n.level).toBe(2);
    expect(n.xp).toBe(400);
    expect(n.unlocks.map(unlockKey)).toContain('mode:core.roulette');
    // 475 XP (level 2): level 3 next, 425 XP to go.
    const c = addMatch(emptyCareer(), match({ points: 400 }));
    const m = nextUnlocks(progress(c))!;
    expect(m.level).toBe(3);
    expect(m.xp).toBe(900 - 475);
    expect(m.unlocks.map(unlockKey)).toEqual(expect.arrayContaining(['map:pantry_raid', 'weapon:core.bubble_blaster']));
  });

  it('finds read back: known unlocks, each once', () => {
    expect(cleanFinds(['character:core.trex', 'character:core.trex', 'map:nowhere', 3, null])).toEqual(['character:core.trex']);
    expect(cleanFinds('x')).toEqual([]);
  });

  it('the Prize Bubble (map format v58): a map piece holding an unlock; a v57 map is valid as is', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(58);
    const e = MapEntity.parse({ id: 'prize_1', kind: 'prize', position: [1, 1.2, 2], unlock: 'character:core.trex' });
    expect(e).toMatchObject({ kind: 'prize', unlock: 'character:core.trex' });
    expect(MapEntity.parse({ id: 'prize_2', kind: 'prize', position: [0, 0, 0] })).toMatchObject({ unlock: '' });
    const doc = { formatVersion: 57, entities: [] };
    expect(MIGRATIONS.get(57)!(doc)).toEqual(doc);
  });
});
