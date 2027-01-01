import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, TRAVEL_RULES, applyServerRules, initPhysics, mapCanRun, normalizeSetup, offersEnemies, rulesForMode, rulesForTravel, rulesFromSetup, turnedOn, waveEnemies, withPending, type GameMode, type MapDocument, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A yard for up to 24, with a flag a side and a hill: it plays every mode these tests ask for. */
const yard = (id: string) => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
  const caps = { recommended: 12, max: 24 };
  const at = (n: number) => ({ position: [n, 0, 8] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] });
  return {
    ...map,
    entities: [
      ...map.entities,
      { id: 'flag_a', kind: 'flag', team: 'embers', ...at(4) },
      { id: 'flag_b', kind: 'flag', team: 'tide', ...at(52) },
      { id: 'hill_a', kind: 'hill', ...at(28), size: [6, 3, 6] },
    ] as unknown as typeof map.entities,
    metadata: { ...map.metadata, id, supportedModes: ['core.tdm', 'core.deathmatch', 'core.ctf', 'core.koth'], playerCaps: Object.fromEntries(['core.tdm', 'core.deathmatch', 'core.ctf', 'core.koth'].map((m) => [m, caps])) },
  };
};
const from = () => yard('from_here');
const to = () => yard('to_there');

/** What Match Setup makes of a host's choices. */
const chosen = (mode: GameMode, more: Record<string, unknown> = {}): { rules: MatchRules; fill: number } =>
  rulesFromSetup(
    normalizeSetup({
      map: 'from_here', mode, bots: 11, skill: 'easy', teams: [6, 6], teamNames: ['Reds', 'Blues'], teamColors: ['#aa2222', '#2222aa'], teamEmblems: ['tide', 'ember'],
      lethality: 'tactical', ballistics: 'advanced', ...(mode === 'core.koth' ? { hill: 45 } : mode === 'core.ctf' ? { flagReturn: 10 } : {}), ...more,
    } as never)!,
    from(),
  );
const HOST = { lethality: 'tactical', ballistics: 'advanced', teamNames: ['Reds', 'Blues'], teamColors: ['#aa2222', '#2222aa'], teamEmblems: ['tide', 'ember'] };

describe('a real change of map keeps what the host chose (TRAVEL-DROPS)', () => {
  it('lethality, ballistics and the teams\' names, colours and emblems: in the same mode and in another', () => {
    for (const mode of ['core.tdm', 'core.ctf', 'core.koth'] as const) {
      const { rules, fill } = chosen(mode);
      expect(rules, mode).toMatchObject(HOST);
      for (const next of ['core.tdm', 'core.ctf', 'core.koth'] as const) {
        const there = rulesForTravel(rules, to(), fill, next);
        expect(there.rules.mode).toBe(next);
        expect(there.rules, `${mode} to ${next}`).toMatchObject(HOST);
      }
    }
  });

  it("the hill's and the flag's seconds stay in their own mode, and aren't carried into another", () => {
    const hill = chosen('core.koth');
    expect(rulesForTravel(hill.rules, to(), hill.fill).rules).toMatchObject({ mode: 'core.koth', hillSeconds: 45 });
    expect(rulesForTravel(hill.rules, to(), hill.fill, 'core.tdm').rules).not.toHaveProperty('hillSeconds');
    const flag = chosen('core.ctf');
    expect(rulesForTravel(flag.rules, to(), flag.fill).rules).toMatchObject({ mode: 'core.ctf', flagReturnSeconds: 10 });
    expect(rulesForTravel(flag.rules, to(), flag.fill, 'core.koth').rules).not.toHaveProperty('flagReturnSeconds');
  });

  it('the match there plays them: its teams wear the names and colours', () => {
    const { rules, fill } = chosen('core.tdm');
    const match = new Match(to(), rulesForTravel(rules, to(), fill).rules, 3);
    expect(match.teams!.map((t) => [t.name, t.color])).toEqual([['Reds', '#aa2222'], ['Blues', '#2222aa']]);
    expect(match.rules).toMatchObject({ lethality: 'tactical', ballistics: 'advanced' });
    match.destroy();
  });

  it('a free-for-all on the way has no teams, and the next team match has the names again', () => {
    const { rules, fill } = chosen('core.tdm');
    const ffa = rulesForTravel(rules, to(), fill, 'core.deathmatch');
    const match = new Match(to(), ffa.rules, 3);
    expect(match.teams ?? []).toEqual([]);
    match.destroy();
    expect(rulesForTravel(ffa.rules, from(), ffa.fill, 'core.tdm').rules).toMatchObject(HOST);
  });

  it("the host's names stay on a map that recommends its own (Custom match only starts from those); a host who chose none gets none", () => {
    const own = { ...to(), matchDefaults: { teamNames: ['Tide', 'Ember'], teamColors: ['#00b7ff', '#ff5a36'] } };
    const { rules, fill } = chosen('core.tdm');
    expect(rulesForTravel(rules, own, fill).rules.teamNames).toEqual(['Reds', 'Blues']);
    const plain = rulesForTravel(rulesForMode(from(), 'core.tdm'), own, 12).rules;
    for (const k of Object.keys(HOST)) expect(plain).not.toHaveProperty(k);
  });

  it('a change saved for the next match goes along with them', () => {
    const { rules, fill } = chosen('core.tdm');
    expect(rulesForTravel(withPending(rules, { friendlyFire: 'on', weather: 'fog' }), to(), fill).rules).toMatchObject({ ...HOST, friendlyFire: 'on', weather: 'fog' });
  });

  it("a server's own rules (RULES) still decide on every map: one set for the last map alone, or taken back, doesn't linger", () => {
    for (const mode of ['core.tdm', 'core.koth', 'core.ctf'] as const) {
      const { rules, fill } = chosen(mode);
      const there = rulesForTravel(rules, to(), fill);
      const plain = rulesForMode(to(), mode);
      const own = applyServerRules(there.rules, {}, to(), there.fill).rules;
      for (const k of ['lethality', 'ballistics', 'teamNames', 'teamColors', 'hillSeconds', 'flagReturnSeconds'] as const) expect(own[k], `${mode} ${k}`).toEqual(plain[k]);
      expect(applyServerRules(there.rules, { lethality: 'arcade' }, to(), there.fill).rules.lethality).toBe('arcade');
    }
  });

  it("what is the mission's stays behind: a Story stage's mission doesn't end a match elsewhere", () => {
    expect(rulesForTravel({ ...rulesForMode(from(), 'core.tdm'), missionEnds: true }, to(), 12).rules).not.toHaveProperty('missionEnds');
  });
});

describe('every rule is said to travel or not', () => {
  /** The fields of an interface, read from its source. */
  const fields = (file: string, name: string): string[] => {
    const text = readFileSync(fileURLToPath(new URL(`../src/sim/${file}`, import.meta.url)), 'utf8');
    const body = new RegExp(`export interface ${name}\\b[^{]*\\{\\n([\\s\\S]*?)\\n\\}`).exec(text)![1]!;
    return [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1]!);
  };

  it('each field of MatchRules is in exactly one of the three lists (a new one: put it in the right one, sim/hostRules.ts)', () => {
    const all = [...fields('rules.ts', 'MatchRules'), ...fields('combatRules.ts', 'CombatRules')].sort();
    expect(all.length).toBeGreaterThan(60);
    expect([...TRAVEL_RULES.kept, ...TRAVEL_RULES.sameMode, ...TRAVEL_RULES.own].sort()).toEqual(all);
  });

  it('and does as its list says', () => {
    const mark = (mode: GameMode): MatchRules => ({ ...Object.fromEntries([...TRAVEL_RULES.kept, ...TRAVEL_RULES.sameMode].map((k) => [k, `host ${k}`])), ...{ mode, teamSizes: [6, 6], startingWeapons: ['x'], startingGrenades: 9, intermissionTicks: 1, weapons: 'normal' } }) as never;
    const same = rulesForTravel(mark('core.tdm'), to(), 12, 'core.tdm').rules as unknown as Record<string, unknown>;
    const other = rulesForTravel(mark('core.tdm'), to(), 12, 'core.ctf').rules as unknown as Record<string, unknown>;
    for (const k of TRAVEL_RULES.kept) if (k !== 'weapons') expect([same[k], other[k]], k).toEqual([`host ${k}`, `host ${k}`]);
    for (const k of TRAVEL_RULES.sameMode) {
      expect(same[k], k).toBe(`host ${k}`);
      expect(other[k], k).not.toBe(`host ${k}`);
    }
    expect(same).toMatchObject({ startingWeapons: DEFAULT_RULES['core.tdm'].startingWeapons, startingGrenades: DEFAULT_RULES['core.tdm'].startingGrenades, intermissionTicks: DEFAULT_RULES['core.tdm'].intermissionTicks });
  });
});

describe('who comes in the waves, on a map that does not offer it', () => {
  const map = (id: string) => JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')) as MapDocument;
  const offers = map('sandgate');
  const not = map('primeval_park');
  const zombies = rulesForMode(offers, 'core.zombies');

  it('the two maps are what the cases need', () => {
    expect([offersEnemies(offers), offersEnemies(not)]).toEqual([true, false]);
    expect([mapCanRun(offers, 'core.zombies'), mapCanRun(not, 'core.zombies')]).toEqual([true, true]);
  });

  it('Soldiers and Mixed: zombies there, and the host’s choice again on the next map', () => {
    for (const enemies of ['soldiers', 'mixed'] as const) {
      const there = rulesForTravel({ ...zombies, enemies }, not, 4).rules;
      expect(waveEnemies(there)).toBe('zombies');
      // (Another one that doesn't offer it in between changes nothing.)
      const again = rulesForTravel(rulesForTravel(there, not, 4).rules, offers, 4).rules;
      expect(waveEnemies(again)).toBe(enemies);
      expect(again.enemiesHeld).toBeUndefined();
    }
  });

  it('Turned: waves without its clock there, then Turned with the time the host set', () => {
    const there = rulesForTravel({ ...zombies, fall: 'turn', timeLimitSeconds: 300 }, not, 12).rules;
    expect([turnedOn(there), waveEnemies(there), there.timeLimitSeconds]).toEqual([false, 'zombies', rulesForMode(not, 'core.zombies').timeLimitSeconds]);
    const back = rulesForTravel(there, offers, 12).rules;
    expect([turnedOn(back), back.timeLimitSeconds]).toEqual([true, 300]);
  });

  it('another mode ends it, and plain Zombies hold nothing', () => {
    const there = rulesForTravel({ ...zombies, enemies: 'soldiers' }, not, 4).rules;
    expect(rulesForTravel(there, offers, 4, 'core.deathmatch').rules).not.toHaveProperty('enemiesHeld');
    expect(rulesForTravel(zombies, not, 4).rules).not.toHaveProperty('enemiesHeld');
  });
});
