import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ADDED_CHARACTERS,
  CHALLENGES,
  CLASS_KILL_GOALS,
  LEVEL_DRIP_TO,
  STORY_FALLBACK,
  STORY_FALLBACK_FROM,
  STARTER_LOOKS,
  STARTER_WEAPONS,
  handWeapon,
  nearestChallenges,
  nextGoals,
  randomFirstLook,
  readCampaign,
  trackedSummary,
  setUnlockCampaign,
  unlockRosterSize,
  weaponUnlocks,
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
  careerSummary,
  cleanFinds,
  earnedUnlocks,
  emptyCareer,
  lockOf,
  matchProblem,
  newUnlocks,
  nextUnlocks,
  xpAtLevel,
  unlockHint,
  unlockKey,
  unlockShown,
  type Career,
  type MatchSummary,
} from '../src/index.ts';
import { MIGRATIONS } from '../src/map/migrate.ts';
import campaignJson from '../../../content/campaign.json';

// The Story's characters join with the campaign's data (the client's campaign/storyProgress.ts does it as it loads).
const CAMPAIGN = readCampaign(campaignJson);
setUnlockCampaign(CAMPAIGN);
const placed = (u: { src?: string }) => u.src === 'placed';

const root = new URL('../../../', import.meta.url);
const mapName = (id: string): string => (JSON.parse(readFileSync(new URL(`maps/${id}.json`, root), 'utf8')) as { metadata: { name: string } }).metadata.name;
const match = (o: Partial<MatchSummary> = {}): MatchSummary => ({ mode: 'core.tdm', result: 'win', kills: 10, deaths: 3, shots: 100, hits: 40, headshots: 2, bestStreak: 3, seconds: 400, weaponKills: {}, points: 120, ...o });
const progress = (career: Career, finds: string[] = [], story: string[] = []) => ({ career, finds, story });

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

  it('every character and hand weapon has exactly one way to earn it, or is a starter', () => {
    const chars = CORE_LOOKS.filter((l) => !l.npcOnly && !l.variantOf).map((l) => l.id);
    const guns = Object.values(CORE_WEAPONS).filter(handWeapon).map((w) => w.id);
    for (const [kind, ids, starters] of [['character', chars, STARTER_LOOKS], ['weapon', guns, STARTER_WEAPONS]] as const) {
      for (const id of ids) {
        const ways = UNLOCKS.filter((u) => u.kind === kind && u.id === id).length;
        expect(ways + (starters.includes(id) ? 1 : 0), `${kind} ${id}`).toBe(1);
      }
    }
    // Every challenge in use holds a reward, and every reward's challenge exists.
    for (const ch of CHALLENGES) expect(UNLOCKS.some((u) => 'challenge' in u.how && u.how.challenge === ch.id), ch.id).toBe(true);
    expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(CHALLENGES.length);
  });

  // Zombies lasts until everyone is down, so nobody wins it, and Horde isn't in the menu: five characters asked for one
  // or the other (owner, 2026-12-23: enemies downed and matches finished in Zombies instead, until Holdout).
  const line = (o: Partial<Career['modes'][string]> = {}) => ({ matches: 0, wins: 0, kills: 0, deaths: 0, shots: 0, hits: 0, seconds: 0, ...o });
  const inModes = (modes: Record<string, Partial<Career['modes'][string]>>): Career => ({ ...emptyCareer(), modes: Object.fromEntries(Object.entries(modes).map(([m, l]) => [m, line(l)])) });
  const WAVE_REWARDS = [
    { name: 'Chilly Flakes', label: 'Down 250 in Zombies', goal: 250, now: (n: number) => inModes({ 'core.zombies': { matches: 1, kills: n } }), old: inModes({ 'core.zombies': { matches: 5, wins: 5 } }) },
    { name: 'Inspector Bigotes', label: 'Down 1,000 in Zombies', goal: 1000, now: (n: number) => inModes({ 'core.zombies': { matches: 2, kills: n } }), old: inModes({ 'core.zombies': { matches: 25, wins: 25 } }) },
    { name: 'Cpl. Tinwhistle', label: 'Finish 3 Zombies matches', goal: 3, now: (n: number) => inModes({ 'core.zombies': { matches: n } }), old: inModes({ 'core.horde': { matches: 3 } }) },
    { name: 'Blix Orrin', label: 'Finish 10 Zombies matches', goal: 10, now: (n: number) => inModes({ 'core.zombies': { matches: n } }), old: inModes({ 'core.horde': { matches: 5, wins: 5 } }) },
    { name: 'Dog Tag Doyle', label: 'Finish 25 Zombies matches', goal: 25, now: (n: number) => inModes({ 'core.zombies': { matches: n } }), old: inModes({ 'core.horde': { matches: 25, wins: 25 } }) },
  ];

  it('wins where the fallen turn open nothing that asks for people downed in Zombies; what was downed counts', () => {
    const rules = { ...DEFAULT_RULES['core.zombies'], fall: 'turn' as const };
    let c = emptyCareer();
    for (let i = 0; i < 25; i++) c = addMatch(c, careerSummary(match({ mode: 'core.zombies', kills: 4 }), rules));
    const got = (id: string) => CHALLENGES.find((x) => x.id === id)!.count(c);
    expect([got('zombies_kills_250'), got('zombies_kills_1000')]).toEqual([100, 100]);
    expect(c.modes['core.zombies']).toMatchObject({ matches: 25, wins: 0, kills: 100, seconds: 10_000 });
    // Any other win is kept, and a loss stays one.
    for (const r of [DEFAULT_RULES['core.zombies'], DEFAULT_RULES['core.tdm'], { ...DEFAULT_RULES['core.tdm'], fall: 'turn' as const }]) expect(careerSummary(match(), r).result).toBe('win');
    expect(careerSummary(match({ result: 'loss' }), rules).result).toBe('loss');
    expect(matchProblem(careerSummary(match({ mode: 'core.zombies' }), rules))).toBeNull();
  });

  it('no challenge asks for what cannot happen: with no win in Zombies and no Horde, everything else done, each is met', () => {
    const lots = line({ matches: 1000, wins: 1000, kills: 100_000 });
    const modes = Object.fromEntries(Object.keys(MODE_LABELS).filter((m) => m !== 'core.horde').map((m) => [m, m === 'core.zombies' ? { ...lots, wins: 0 } : lots]));
    const c: Career = { ...emptyCareer(), matches: 20_000, wins: 19_000, kills: 2_000_000, headshots: 1_000_000, assists: 1_000_000, bestStreak: 100, seconds: 1e8, points: 1e9, modes, weaponKills: Object.fromEntries(Object.keys(CORE_WEAPONS).map((w) => [w, 100_000])) };
    expect(UNLOCKS.filter((u) => 'challenge' in u.how && lockOf(u.kind, u.id, progress(c))).map((u) => u.name)).toEqual([]);
  });

  it.each(WAVE_REWARDS)('$name: $label, met at the count and not one before', ({ name, label, goal, now }) => {
    const u = UNLOCKS.find((x) => x.kind === 'character' && x.name === name)!;
    expect(unlockHint(u, undefined, progress(now(goal - 1)))).toBe(`${label} (${goal - 1}/${goal})`);
    expect(lockOf('character', u.id, progress(now(goal - 1)))).toBe(u);
    expect(lockOf('character', u.id, progress(now(goal)))).toBeNull();
  });

  it.each(WAVE_REWARDS)('$name: a career that met the condition from before keeps the character', ({ name, old }) => {
    const u = UNLOCKS.find((x) => x.kind === 'character' && x.name === name)!;
    expect(lockOf('character', u.id, progress(old))).toBeNull();
    // (It is one of the challenges' places, as before.)
    expect(u.src).toBe('challenge');
  });

  it("no character's unlock moves when the roster grows: a new one gets its own level (ADDED_CHARACTERS)", () => {
    const kept = JSON.parse(readFileSync(new URL('./unlocksKept.json', import.meta.url), 'utf8')) as Record<string, unknown>;
    const now = Object.fromEntries(UNLOCKS.filter((u) => u.kind === 'character' && !ADDED_CHARACTERS.some((a) => a.id === u.id)).map((u) => [u.id, u.how]));
    expect(now).toEqual(kept);
    // Each added one is on the roster, once, on a level.
    for (const a of ADDED_CHARACTERS) {
      expect(CORE_LOOKS.find((l) => l.id === a.id)?.name, a.id).toBe(a.name);
      expect(UNLOCKS.filter((u) => u.kind === 'character' && u.id === a.id).map((u) => u.how), a.id).toEqual([a.how]);
    }
  });

  it('the Story carries about a third of the characters (owner, 2026-12-13), its own maps first, nothing unearnable', () => {
    const story = UNLOCKS.filter((u) => u.src === 'story' || u.src === 'story-later');
    expect(story.every((u) => u.kind === 'character')).toBe(true);
    expect(story.length).toBeLessThanOrEqual(Math.round(unlockRosterSize() / 3));
    expect(story.length).toBeGreaterThanOrEqual(Math.round(unlockRosterSize() / 4));
    // Every character the campaign names is earned there (a variant's base: Aztec Ziggy unlocks Ziggy).
    const base = (id: string) => CORE_LOOKS.find((l) => l.id === id)?.variantOf ?? id;
    for (const s of CAMPAIGN.sectors) for (const m of s.maps) expect(UNLOCKS.find((u) => u.id === base(m.unlock))?.how, m.unlock).toEqual({ story: `${s.id}/${m.map}` });
    // What its card after the match shows is the look the campaign promised, name and all (the Story list says that one).
    for (const s of CAMPAIGN.sectors) for (const id of [...s.maps.map((m) => m.unlock), ...s.rewards]) {
      const u = UNLOCKS.find((x) => x.id === base(id))!;
      if ('story' in u.how) expect(unlockShown(u), id).toEqual({ id, name: CORE_LOOKS.find((l) => l.id === id)!.name });
    }
    // Everything else shows as what it is.
    for (const u of UNLOCKS) if (!('story' in u.how)) expect(unlockShown(u), u.id).toEqual({ id: u.id, name: u.name });
    // A Story win unlocks it (the campaign's progress lists the variant it named).
    const ziggy = CAMPAIGN.sectors[0]!.maps[0]!.unlock;
    expect(lockOf('character', base(ziggy), progress(emptyCareer()))).not.toBeNull();
    expect(lockOf('character', base(ziggy), progress(emptyCareer(), [], [ziggy]))).toBeNull();
    // Those whose campaign map isn't built yet: on late level rungs (the switch), one a level.
    const later = story.filter((u) => u.src === 'story-later');
    expect(later.length).toBeGreaterThan(0);
    if (STORY_FALLBACK) later.forEach((u, i) => expect(u.how).toEqual({ level: STORY_FALLBACK_FROM + i }));
    expect(unlockHint(UNLOCKS.find((u) => u.how && 'story' in u.how && u.how.story === 'lockdown')!)).toMatch(/^Repair .+ in Story$/);
  });

  it('levels: an early drip, something every level to level 15, then sparser', () => {
    const levelChars = UNLOCKS.filter((u) => u.kind === 'character' && u.src === 'level').map((u) => (u.how as { level: number }).level);
    for (let lv = 2; lv <= LEVEL_DRIP_TO; lv++) expect(UNLOCKS.some((u) => 'level' in u.how && u.how.level === lv), `level ${lv}`).toBe(true);
    for (let lv = 2; lv <= LEVEL_DRIP_TO; lv++) expect(levelChars.filter((l) => l === lv).length, `level ${lv}`).toBe(1);
    // After the drip, one every other level.
    const late = levelChars.filter((l) => l > LEVEL_DRIP_TO);
    expect(late.every((l) => (l - LEVEL_DRIP_TO) % 2 === 0)).toBe(true);
    // Levels are only a part of the roster: most characters come from the Story, milestones and challenges.
    const chars = UNLOCKS.filter((u) => u.kind === 'character');
    expect(chars.filter((u) => u.src === 'level').length).toBeLessThan(chars.length / 3);
    expect(chars.filter((u) => u.src === 'milestone').length).toBeGreaterThanOrEqual(30);
  });

  it("weapons come mostly from challenges: each class's first on a level, the rest for kills with the class", () => {
    const guns = UNLOCKS.filter((u) => u.kind === 'weapon');
    expect(guns.filter((u) => 'challenge' in u.how).length).toBeGreaterThan(guns.length * 0.7);
    // Kills with any gun of its class count: 25 with shotguns opens the next shotgun.
    const next = UNLOCKS.find((u) => u.kind === 'weapon' && 'challenge' in u.how && u.how.challenge === `shotgun_kills_${CLASS_KILL_GOALS[0]}`)!;
    expect(lockOf('weapon', next.id, progress({ ...emptyCareer(), weaponKills: { 'core.shotgun': 24 } }))).not.toBeNull();
    expect(lockOf('weapon', next.id, progress({ ...emptyCareer(), weaponKills: { 'core.shotgun': 20, [next.id]: 0, 'core.pistol': 50 } }))).not.toBeNull();
    expect(lockOf('weapon', next.id, progress({ ...emptyCareer(), weaponKills: { 'core.shotgun': 25 } }))).toBeNull();
    // Weapons in code order within a class: a new gun goes last, every way before it stays as it was.
    const defs = Object.values(CORE_WEAPONS);
    const before = weaponUnlocks(defs).unlocks;
    const after = weaponUnlocks([...defs, { id: 'core.zz_new', displayName: 'New Gun', slot: 3, kind: 'hitscan', category: 'rifle' }]).unlocks;
    expect(after.filter((u) => u.id !== 'core.zz_new')).toEqual(before);
    expect(after.find((u) => u.id === 'core.zz_new')?.how).toHaveProperty('challenge');
    expect(before[0]).toMatchObject({ id: 'core.shotgun', how: { level: 2 } });
  });

  it("the menu's first load stays without the weapon table: unlocks.ts never imports it (the weapons' rungs come with it)", () => {
    const code = readFileSync(new URL('../src/net/unlocks.ts', import.meta.url), 'utf8');
    expect(code).not.toMatch(/^import(?!\s+type\b)[^;]*from '\.\.\/(content\/weapons\.generated|sim\/weaponTable|sim\/weapons|index)\.ts'/m);
    expect(readFileSync(new URL('../src/sim/weaponTable.ts', import.meta.url), 'utf8')).toContain('setUnlockWeapons(Object.values(CORE_WEAPONS))');
  });

  it("a locked weapon's kills count toward no weapon line until you unlock it (owner, 2026-12-13)", () => {
    // No keeping a gun for kills with it: the career's kills with a locked gun don't open it.
    expect(lockOf('weapon', 'core.railgun', progress({ ...emptyCareer(), weaponKills: { 'core.railgun': 40 } }))).not.toBeNull();
    // A match with a picked-up Railgun and Shotgun (locked) and the rifle (a starter): only the rifle's lines are kept.
    const m = match({ kills: 9, headshots: 3, weaponKills: { 'core.railgun': 4, 'core.shotgun': 2, 'core.rifle': 3 }, weaponRounds: { 'core.shotgun': [10, 4], 'core.rifle': [50, 20] } });
    const kept = trackedSummary(m, progress(emptyCareer()));
    expect(kept.weaponKills).toEqual({ 'core.rifle': 3 });
    expect(kept.weaponRounds).toEqual({ 'core.rifle': [50, 20] });
    // The match's totals (the milestones') keep every kill.
    expect([kept.kills, kept.headshots, kept.shots]).toEqual([9, 3, m.shots]);
    // So no shotgun kills toward the shotguns' challenge.
    expect(addMatch(emptyCareer(), kept).weaponKills['core.shotgun']).toBeUndefined();
    // Unlocked (level 2 opens the Shotgun), its kills count.
    const lv2 = addMatch(emptyCareer(), match({ points: 400 }));
    expect(trackedSummary(m, progress(lv2)).weaponKills).toEqual({ 'core.shotgun': 2, 'core.rifle': 3 });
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
    expect(got.filter(placed).map(unlockKey)).toEqual(['mode:core.roulette', 'map:pantry_raid', 'weapon:core.bubble_blaster', 'character:core.trex']);
    // The generated: a character and a class's first gun each level (and the first match's milestone).
    expect(got.filter((u) => !placed(u) && 'level' in u.how).map((u) => [u.kind, u.how])).toEqual([['character', { level: 2 }], ['weapon', { level: 2 }], ['character', { level: 3 }], ['weapon', { level: 3 }]]);
    expect(newUnlocks(after, after)).toEqual([]);
    // A Story win that brings much else: what the mission itself unlocked comes first (the results name the first six).
    const mission = UNLOCKS.filter((u) => 'story' in u.how).slice(-2);
    const won = newUnlocks(before, { ...after, story: mission.map((u) => u.id) });
    expect(won.length).toBeGreaterThan(6);
    expect(won.slice(0, 2).map(unlockKey)).toEqual(mission.map(unlockKey));
    expect(won.slice(2)).toEqual(got);
    const at = (key: string) => UNLOCKS.find((u) => unlockKey(u) === key)!;
    expect(unlockHint(at('map:sushi_belt_sumo'))).toBe('Reach level 5');
    expect(unlockHint(at('map:sandfall_colosseum'), undefined, progress(addMatch(emptyCareer(), match())))).toBe('Win 5 matches (1/5)');
    expect(unlockHint(at('character:core.trex'), mapName)).toBe("Find the prize bubble on St. Jasper's Military Academy");
  });

  it("the nearest goals (the post-match screen's Next): the next level's rewards and the challenges nearest done", () => {
    expect(xpAtLevel(1)).toBe(0);
    expect(xpAtLevel(3)).toBe(900);
    const n = nextGoals(progress(emptyCareer())).level!;
    expect(n.level).toBe(2);
    expect(n.xp).toBe(400);
    expect(n.unlocks.map(unlockKey)).toContain('mode:core.roulette');
    // 475 XP (level 2): level 3 next, 425 XP to go.
    const c = addMatch(emptyCareer(), match({ points: 400 }));
    const g = nextGoals(progress(c));
    expect(g.level!.level).toBe(3);
    expect(g.level!.xp).toBe(900 - 475);
    expect(g.level!.unlocks.map(unlockKey)).toEqual(expect.arrayContaining(['map:pantry_raid', 'weapon:core.bubble_blaster']));
    // The nearest by share of the goal: a streak of 3 (3/5) before a win (1/5); two, each with what it unlocks, none done.
    expect(g.challenges.length).toBe(2);
    expect(g.challenges[0]).toMatchObject({ id: 'streak_5', count: 3, goal: 5 });
    for (const ch of g.challenges) expect(ch.unlocks.length).toBeGreaterThan(0);
    // A weapon class's: kills with shotguns.
    const k = nearestChallenges(progress({ ...emptyCareer(), weaponKills: { 'core.shotgun': 24 } }), 1);
    expect(k[0]).toMatchObject({ id: 'shotgun_kills_25', count: 24 });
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
