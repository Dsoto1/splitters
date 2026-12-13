import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CHALLENGES,
  CHARACTERS_PER_LEVEL,
  PLACED,
  STARTER_LOOKS,
  STARTER_WEAPONS,
  WEAPONS_PER_LEVEL,
  handWeapon,
  randomFirstLook,
  weaponLadder,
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

  it('the starter set stays open: Quick Play, the main modes, the starter weapons and the starter characters', () => {
    const p = progress(emptyCareer());
    const quick = ['sandgate', 'canyon', 'crossroads', 'halcyon_station', 'frost_basin', 'bunker_cross', 'st_johns'];
    for (const m of quick) expect(lockOf('map', m, p)).toBeNull();
    for (const mode of ['core.deathmatch', 'core.tdm', 'core.ctf', 'core.koth', 'core.elim', 'core.bomb', 'core.hostage', 'core.breakthrough', 'core.coop', 'core.zombies', 'core.horde']) expect(lockOf('mode', mode, p), mode).toBeNull();
    // The starter weapons are the default loadouts' (one a slot), and nothing else is free.
    const defaults = new Set(Object.values(DEFAULT_RULES).flatMap((r) => r.startingWeapons).filter((w) => CORE_WEAPONS[w] && handWeapon(CORE_WEAPONS[w])));
    expect([...STARTER_WEAPONS].sort()).toEqual([...defaults].sort());
    for (const w of STARTER_WEAPONS) expect(lockOf('weapon', w, p), w).toBeNull();
    expect(STARTER_LOOKS.length).toBe(4);
    for (const l of STARTER_LOOKS) expect(lockOf('character', l, p), l).toBeNull();
  });

  it('a locked start (owner, 2026-12-13): every character and every hand weapon is a starter or has an unlock', () => {
    const p = progress(emptyCareer());
    const looks = CORE_LOOKS.filter((l) => !l.npcOnly);
    for (const l of looks) if (!STARTER_LOOKS.includes(l.variantOf ?? l.id)) expect(lockOf('character', l.id, p), l.id).not.toBeNull();
    const guns = Object.values(CORE_WEAPONS).filter(handWeapon);
    for (const w of guns) if (!STARTER_WEAPONS.includes(w.id)) expect(lockOf('weapon', w.id, p), w.id).not.toBeNull();
    // A variant is locked with its base, and comes with it.
    const variant = looks.find((l) => l.variantOf && !STARTER_LOOKS.includes(l.variantOf))!;
    expect(lockOf('character', variant.id, p)).toEqual(lockOf('character', variant.variantOf!, p));
    // Mounted guns, vehicles' guns and mode-only weapons are never an unlock.
    for (const w of Object.values(CORE_WEAPONS).filter((d) => !handWeapon(d))) expect(lockOf('weapon', w.id, p), w.id).toBeNull();
    // A new player's first look is a starter.
    for (const r of [0, 0.3, 0.6, 0.999]) expect(STARTER_LOOKS).toContain(randomFirstLook(r));
  });

  it('the ladder: one character and one weapon a level at first, more later, the whole arsenal by a long career', () => {
    const ladder = UNLOCKS.filter((u) => !PLACED.includes(u) && 'level' in u.how);
    const at = (kind: string, level: number) => ladder.filter((u) => u.kind === kind && (u.how as { level: number }).level === level).length;
    for (let lv = 2; lv <= 5; lv++) {
      expect(at('character', lv), `level ${lv}`).toBe(1);
      expect(at('weapon', lv), `level ${lv}`).toBe(1);
    }
    const top = (kind: string) => Math.max(...ladder.filter((u) => u.kind === kind).map((u) => (u.how as { level: number }).level));
    // Everything by about level 45 (some 300 matches of 250 XP).
    expect(top('character')).toBeLessThanOrEqual(45);
    expect(top('weapon')).toBeLessThanOrEqual(45);
    for (const lv of [2, 8, 12, 18, 22, 30]) expect(at('character', lv)).toBeLessThanOrEqual(CHARACTERS_PER_LEVEL(lv));
    expect(WEAPONS_PER_LEVEL(2)).toBe(1);
    // Weapons in code order: a new gun goes last, every rung before it stays where it was.
    const defs = Object.values(CORE_WEAPONS);
    const before = weaponLadder(defs);
    const after = weaponLadder([...defs, { id: 'core.zz_new', displayName: 'New Gun', slot: 3, kind: 'hitscan', category: 'rifle' }]);
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after.at(-1)!.id).toBe('core.zz_new');
    // The first weapon rungs: the code order's first guns not in the starter kit.
    expect(before[0]!.id).toBe('core.shotgun');
  });

  it("the menu's first load stays without the weapon table: unlocks.ts never imports it (the weapons' rungs come with it)", () => {
    const code = readFileSync(new URL('../src/net/unlocks.ts', import.meta.url), 'utf8');
    expect(code).not.toMatch(/^import(?!\s+type\b)[^;]*from '\.\.\/(content\/weapons\.generated|sim\/weaponTable|sim\/weapons|index)\.ts'/m);
    expect(readFileSync(new URL('../src/sim/weaponTable.ts', import.meta.url), 'utf8')).toContain('setUnlockWeapons(Object.values(CORE_WEAPONS))');
  });

  it('a gun your career has kills with stays yours (players from before the locked start)', () => {
    const p = progress({ ...emptyCareer(), weaponKills: { 'core.shotgun': 12, 'core.crossbow': 3 } });
    expect(lockOf('weapon', 'core.shotgun', p)).toBeNull();
    expect(lockOf('weapon', 'core.shotgun', progress(emptyCareer()))).not.toBeNull();
    // A challenge's gun still needs its challenge.
    expect(lockOf('weapon', 'core.crossbow', p)).not.toBeNull();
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
    // 1000 + 75 XP: level 3 (Roulette at 2; Pantry Raid and the Acid Blaster at 3, and the ladder's), and the prize.
    const got = newUnlocks(before, after);
    expect(got.filter((u) => PLACED.includes(u)).map(unlockKey)).toEqual(['mode:core.roulette', 'map:pantry_raid', 'weapon:core.bubble_blaster', 'character:core.trex']);
    expect(got.filter((u) => !PLACED.includes(u)).map((u) => u.how)).toEqual([{ level: 2 }, { level: 2 }, { level: 3 }, { level: 3 }]);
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
