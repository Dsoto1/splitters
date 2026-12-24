import { describe, expect, it } from 'vitest';
import { AKIMBO_READY, COMBAT_RULE_KEYS, STANDARD_COMBAT, combatRulesOf, ruleText, DEFAULT_RULES, POWERUP_RULES, SERVER_RULES, applyServerRules, parseRuleValue, ruleSpec, rulesForMode, rulesFromSetup, serverRuleFor, serverRulesText, setServerRule, validateServerRules, type GameMode, type MatchRules, type MatchSetup, type ServerRules } from '../src/index.ts';
import { makeMap } from './helpers.ts';

const map = (() => {
  const m = makeMap([{ id: 'a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[0, 0, 0]]);
  return { ...m, metadata: { ...m.metadata, id: 'test_yard', supportedModes: ['core.tdm', 'core.ctf', 'core.koth', 'core.forts', 'core.deathmatch'] } };
})();
const setup = (mode: GameMode, over: Partial<MatchSetup> = {}): MatchSetup => ({ map: 'test_yard', mode, bots: 7, skill: 'normal', scoreLimit: DEFAULT_RULES[mode].scoreLimit, minutes: DEFAULT_RULES[mode].timeLimitSeconds / 60, ...over });
const served = (mode: GameMode, sr: ServerRules, fill = 8): MatchRules => applyServerRules(rulesForMode(map, mode), sr, map, fill).rules;

/**
 * Parity with the browser host: every rule Play → Match setup sets (rulesFromSetup) has a server rule that
 * puts the same thing in the match's rules. [server rule, value, mode, the Match setup that sets the same, fields to compare]
 */
const PARITY: [string, unknown, GameMode, Partial<MatchSetup>, (keyof MatchRules)[]][] = [
  ['score', 77, 'core.tdm', { scoreLimit: 77 }, ['scoreLimit']],
  ['time', 15, 'core.tdm', { minutes: 15 }, ['timeLimitSeconds']],
  ['respawn', 7, 'core.tdm', { respawn: 7 }, ['respawnDelayTicks']],
  ['ff', 'half', 'core.tdm', { friendlyFire: 'half' }, ['friendlyFire']],
  ['mix', true, 'core.tdm', { mixPickups: true }, ['mixPickups']],
  ['drops', false, 'core.tdm', { dropWeapons: false }, ['dropWeapons']],
  ['akimbo', false, 'core.tdm', { akimbo: false }, ['akimbo']],
  ['set', 'military', 'core.tdm', { weaponSet: 'military' }, ['weaponSet']],
  ['style', 'arena', 'core.tdm', { botStyle: 'arena' }, ['botStyle']],
  ['cast', 'soldiers', 'core.tdm', { botCast: ['soldiers'] }, ['botCast']],
  ['assign', 'random', 'core.tdm', { assign: 'random' }, ['teamAssign']],
  ['teamnames', ['Reds', 'Blues'], 'core.tdm', { teamNames: ['Reds', 'Blues'] }, ['teamNames']],
  ['teamcolors', ['#ff0000', '#0000ff'], 'core.tdm', { teamColors: ['#ff0000', '#0000ff'] }, ['teamColors']],
  ['leaders', 'vip', 'core.tdm', { leaders: 'vip' }, ['leaders']],
  ['fireteams', '6', 'core.ctf', { fireteams: true, squadSize: 6 }, ['fireteams']],
  ['squadspawn', false, 'core.tdm', { squadSpawn: false }, ['squadSpawn']],
  ['streaks', false, 'core.deathmatch', { killstreaks: false }, ['killstreaks']],
  ['sizes', false, 'core.deathmatch', { sizes: false }, ['bodySizes']],
  ['stats', false, 'core.deathmatch', { stats: false }, ['characterStats']],
  ['randomchars', true, 'core.deathmatch', { randomChars: true }, ['randomCharacters']],
  ['gravity', 'low', 'core.deathmatch', { gravity: 0.4 }, ['gravity']],
  ['fall', true, 'core.deathmatch', { fallDamage: true }, ['fallDamage']],
  ['lethality', 'tactical', 'core.deathmatch', { lethality: 'tactical' }, ['lethality']],
  ['ballistics', 'advanced', 'core.deathmatch', { ballistics: 'advanced' }, ['ballistics']],
  // Combat rules (GUNPLAY G5).
  ['headshots', 'off', 'core.deathmatch', { headshots: 'off' }, ['headshots']],
  ['ammo', 'unlimited', 'core.deathmatch', { ammo: 'unlimited' }, ['ammo']],
  ['reloads', 'off', 'core.deathmatch', { reloads: false }, ['reloads']],
  ['walls', 'off', 'core.tdm', { wallPenetration: false }, ['wallPenetration']],
  ['damagescale', '1.5', 'core.deathmatch', { damageScale: 1.5 }, ['damageScale']],
  ['healthscale', '2', 'core.tdm', { healthScale: 2 }, ['healthScale']],
  ['emotes', false, 'core.deathmatch', { emotes: false }, ['emotes']],
  ['aimassist', 'controllers', 'core.deathmatch', { aimAssist: 'controllers' }, ['aimAssist']],
  ['weapons', 'spears', 'core.deathmatch', { spears: true }, ['weapons']],
  ['classes', '2', 'core.tdm', { classes: true, classLimit: 2 }, ['classes', 'classLimit']],
  ['vehicles', 'tough', 'core.deathmatch', { vehicleDamage: 'tough' }, ['vehicleDamage']],
  ['flagreturn', 45, 'core.ctf', { flagReturn: 45 }, ['flagReturnSeconds']],
  ['hill', 90, 'core.koth', { hill: 90 }, ['hillSeconds']],
  ['fortbuild', 4, 'core.forts', { fortBuild: 4 }, ['fortBuildSeconds']],
  ['fortcombat', 8, 'core.forts', { fortCombat: 8 }, ['fortCombatSeconds']],
  ['fortcycles', 3, 'core.forts', { fortCycles: 3 }, ['fortCycles']],
  ['fortbudget', 600, 'core.forts', { fortBudget: 600 }, ['fortBudget']],
  // One switch per power-up (owner, 2026-11-24).
  ...POWERUP_RULES.map((p): [string, unknown, GameMode, Partial<MatchSetup>, (keyof MatchRules)[]] => [p.key, false, 'core.deathmatch', { powerupsOff: [p.kind] }, ['powerupsOff']]),
];

describe('server match rules (RULES): parity with the browser host', () => {
  it('every Match setup rule has a server rule that sets the same thing', () => {
    for (const [key, value, mode, over, fields] of PARITY) {
      const spec = ruleSpec(key)!;
      expect(spec, key).toBeDefined();
      const sr = setServerRule({}, key, value, { mode });
      const got = served(mode, sr);
      const want = rulesFromSetup(setup(mode, over), map).rules;
      for (const f of fields) expect([key, f, got[f]]).toEqual([key, f, want[f]]);
    }
  });

  it('covers every rule (none left out of the parity list), and the team count', () => {
    expect(new Set([...PARITY.map((p) => p[0]), 'teams'])).toEqual(new Set(SERVER_RULES.map((s) => s.key)));
    const four = applyServerRules(rulesForMode(map, 'core.tdm'), setServerRule({}, 'teams', 4, { mode: 'core.tdm' }), map, 16);
    expect(four.rules.teamSizes).toEqual([4, 4, 4, 4]);
    expect(four.fill).toBe(16);
    // A server asked for no bots gets none with four teams either.
    expect(applyServerRules(rulesForMode(map, 'core.tdm'), setServerRule({}, 'teams', 4, { mode: 'core.tdm' }), map, 0).fill).toBe(0);
    // Two-team modes stay two.
    expect(applyServerRules(rulesForMode(map, 'core.ctf'), { teams: 4 }, map, 16).rules.teamSizes).toHaveLength(2);
  });

  it('keeps score, time and respawn per mode, and lets one map override any rule', () => {
    let sr: ServerRules = {};
    sr = setServerRule(sr, 'score', 60, { mode: 'core.tdm' });
    sr = setServerRule(sr, 'time', 20, { mode: 'core.tdm', map: 'iron_maw' });
    sr = setServerRule(sr, 'ff', 'on', { mode: 'core.tdm' });
    expect(sr).toEqual({ modes: { tdm: { score: 60 } }, maps: { iron_maw: { time: 20 } }, ff: 'on' });
    expect(served('core.tdm', sr).scoreLimit).toBe(60);
    // CTF's own score limit is untouched by Team Deathmatch's.
    expect(served('core.ctf', sr).scoreLimit).toBe(DEFAULT_RULES['core.ctf'].scoreLimit);
    expect(serverRuleFor(sr, 'time', 'iron_maw', 'core.ctf')).toEqual({ value: 20, from: 'map' });
    expect(serverRuleFor(sr, 'time', 'frost_basin', 'core.tdm')).toBeNull();
    // Back to the default: the empty boxes go too.
    expect(setServerRule(setServerRule(sr, 'time', undefined, { mode: 'core.tdm', map: 'iron_maw' }), 'score', undefined, { mode: 'core.tdm' })).toEqual({ ff: 'on' });
  });

  it('puts a "next match" rule back to the mode\'s own when the server no longer sets it', () => {
    const low = served('core.deathmatch', { gravity: 'low', classes: 'on' });
    expect(low.gravity).toBe(0.4);
    const again = applyServerRules(low, {}, map, 8).rules;
    expect(again.gravity).toBeUndefined();
    expect(again.classes).toBeUndefined();
    // Spears only and classes don't mix.
    expect(served('core.deathmatch', { weapons: 'spears', classes: 'on' }).classes).toBeUndefined();
  });

  it('sets the combat rules: the server\'s choice over the map\'s own, else the standard', () => {
    const own = { ...map, combatRules: { headshots: 'high', reloads: false, damageScale: 2 } } as typeof map;
    const sr = validateServerRules({ headshots: 'Off', ammo: 'scarce', walls: 'off', healthscale: 1.5, maps: { test_yard: { damagescale: '0.5' } } });
    expect(sr.error).toBeUndefined();
    const r = applyServerRules(rulesForMode(own, 'core.tdm'), sr.rules, own, 8).rules;
    expect(combatRulesOf(r, own)).toEqual({ headshots: 'off', ammo: 'scarce', reloads: false, wallPenetration: false, damageScale: 0.5, healthScale: 1.5 });
    // Nothing set (or "map"): the map's own, else the standard; a dropped server rule goes back to the map's at the next match.
    const back = applyServerRules(r, { headshots: 'map' }, own, 8).rules;
    expect(combatRulesOf(back, own)).toEqual({ ...STANDARD_COMBAT, headshots: 'high', reloads: false, damageScale: 2 });
    expect(COMBAT_RULE_KEYS.every((k) => back[k] === undefined)).toBe(true);
    expect(ruleSpec('reloads')!.read(r)).toBe('map');
    expect(ruleSpec('walls')!.read(r)).toBe('off');
    expect(ruleText(ruleSpec('healthscale')!, ruleSpec('healthscale')!.read(r))).toBe('1.5×');
    expect(validateServerRules({ damagescale: 3 }).error).toMatch(/damagescale is one of map, 0.5, 1, 1.5, 2/);
  });

  it('checks RULES from host.json and the console', () => {
    expect(validateServerRules('{"ff":"half","modes":{"tdm":{"score":"60","time":15}},"maps":{"iron_maw":{"gravity":"Low"}}}').rules).toEqual({ ff: 'half', modes: { tdm: { score: 60, time: 15 } }, maps: { iron_maw: { gravity: 'low' } } });
    expect(validateServerRules({ score: 60 }).error).toMatch(/per mode/);
    expect(validateServerRules({ wobble: 1 }).error).toMatch(/unknown rule "wobble"/);
    expect(validateServerRules({ modes: { space: {} } }).error).toMatch(/not a mode/);
    // Big matches suggest scores past the old cap of 1,000 (48v48 Team Deathmatch about 1,500): SCORE_LIMIT_MAX.
    expect(validateServerRules({ modes: { tdm: { score: 1500 } } }).error).toBeUndefined();
    expect(validateServerRules({ modes: { tdm: { score: 5001 } } }).error).toMatch(/0 to 5000/);
    expect(validateServerRules('not json').error).toMatch(/JSON/);
    expect(parseRuleValue(ruleSpec('time')!, '∞')).toEqual({ ok: true, value: 0 });
    expect(parseRuleValue(ruleSpec('sizes')!, 'all equal')).toEqual({ ok: true, value: false });
    expect(parseRuleValue(ruleSpec('ff')!, 'Full')).toEqual({ ok: true, value: 'on' });
    expect(parseRuleValue(ruleSpec('teamcolors')!, '#ff0000, red').ok).toBe(false);
  });

  it('lists what plays and what waits for the console', () => {
    const now = rulesForMode(map, 'core.tdm');
    const text = serverRulesText({ modes: { tdm: { score: 60 } } }, now, 'test_yard');
    expect(text).toMatch(/score\s+40\s+→ 60 at the restart/);
    expect(text).not.toMatch(/laps/);
  });

  // Dual wielding: on offer since step 4 (akimboRule.test.ts has the rule's details; akimboHidden.test.ts the switch off).
  it('offers dual wielding now that everyone sees the pair', () => {
    expect(AKIMBO_READY).toBe(true);
    expect(ruleSpec('akimbo')).toBeDefined();
    expect(validateServerRules({ akimbo: false }).error).toBeUndefined();
  });
});
