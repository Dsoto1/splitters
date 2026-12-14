// A map's match defaults (map format v72; QUEUE "Custom match teams" part 3, owner 2026-12-14): set in MapMaker's Map
// settings → Match defaults, what Custom match starts from when the map is picked. Old maps load unchanged.
import { describe, expect, it } from 'vitest';
import {
  applyMatchDefaults,
  defaultMode,
  hasMatchDefaults,
  loadMap,
  MapDocument as MapSchema,
  MAP_FORMAT_VERSION,
  matchDefaultsIssues,
  matchDefaultsSummary,
  migrateMapDocument,
  newMapDocument,
  serializeMap,
  type MatchSetup,
} from '../src/index.ts';

const base = (mode: MatchSetup['mode'] = 'core.tdm'): MatchSetup => ({ map: 'm', mode, bots: 7, skill: 'normal', scoreLimit: 75, minutes: 10, scoreAuto: true, timeAuto: true });

describe('map format v72: matchDefaults', () => {
  it('a v70 map (before v71 and v72) migrates unchanged and has no defaults', () => {
    const doc = newMapDocument('Old');
    const old = { ...JSON.parse(serializeMap(doc)), formatVersion: 70 };
    const up = migrateMapDocument(old);
    expect(up.fromVersion).toBe(70);
    expect(up.doc.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(72);
    const r = loadMap(old);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.map.matchDefaults).toBeUndefined();
  });

  it('defaults round-trip through save and load; a bad colour or an unknown skill is refused', () => {
    const doc = { ...newMapDocument('Teams'), matchDefaults: { mode: 'core.tdm', teams: [6, 6], teamNames: ['Tide', 'Ember'], teamColors: ['#00b7ff', '#ff5a36'], teamEmblems: ['tide', 'ember'], scoreLimit: 50, minutes: 12, skill: 'hard' as const } };
    const r = loadMap(JSON.parse(serializeMap(doc)));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.map.matchDefaults).toEqual(doc.matchDefaults);
    expect(MapSchema.safeParse({ ...doc, matchDefaults: { teamColors: ['red'] } }).success).toBe(false);
    expect(MapSchema.safeParse({ ...doc, matchDefaults: { skill: 'insane' } }).success).toBe(false);
    expect(MapSchema.safeParse({ ...doc, matchDefaults: { teams: [4] } }).success).toBe(false);
  });
});

describe('applyMatchDefaults', () => {
  it('no defaults: the setup as it was', () => {
    expect(applyMatchDefaults(base(), undefined)).toEqual(base());
    expect(applyMatchDefaults(base(), {})).toEqual(base());
  });

  it('teams, names, colours, identities, skill, score and time: the score and time stop following the size', () => {
    const s = applyMatchDefaults(base(), { mode: 'core.tdm', teams: [5, 5], teamNames: [' Tide ', 'Ember'], teamColors: ['#00B7FF', ''], teamEmblems: ['tide', 'nobody'], skill: 'easy', scoreLimit: 40, minutes: 8 });
    expect(s.teams).toEqual([5, 5]);
    expect(s.bots).toBe(9);
    expect(s.teamNames).toEqual(['Tide', 'Ember']);
    expect(s.teamColors).toEqual(['#00b7ff', '']);
    expect(s.teamEmblems).toEqual(['tide', '']);
    expect(s.skill).toBe('easy');
    expect([s.scoreLimit, s.scoreAuto, s.minutes, s.timeAuto]).toEqual([40, false, 8, false]);
  });

  it('a score set for another mode is left to follow; teams only in a team mode; kept to the device', () => {
    const ffa = applyMatchDefaults(base('core.deathmatch'), { mode: 'core.tdm', teams: [4, 4], scoreLimit: 40, bots: 5 });
    expect(ffa.teams).toBeUndefined();
    expect(ffa.bots).toBe(5);
    expect([ffa.scoreLimit, ffa.scoreAuto]).toEqual([75, true]);
    const phone = applyMatchDefaults(base('core.ctf'), { teams: [24, 24, 24] }, 12);
    expect(phone.teams!.length).toBe(2);
    expect(phone.teams!.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(12);
  });
});

describe('defaultMode', () => {
  it('the map\'s default mode wins where the map plays it; else the carried mode; else the first', () => {
    expect(defaultMode(['core.tdm', 'core.ctf'], { mode: 'core.ctf' }, 'core.tdm')).toBe('core.ctf');
    expect(defaultMode(['core.tdm'], { mode: 'core.ctf' }, 'core.tdm')).toBe('core.tdm');
    expect(defaultMode(['core.tdm', 'core.deathmatch'], undefined, 'core.ctf')).toBe('core.tdm');
  });
});

describe('MapMaker: warnings and the summary', () => {
  it('a mode the map does not play and an unknown identity are warned about', () => {
    const doc = { ...newMapDocument('W'), matchDefaults: { mode: 'core.bomb', teamEmblems: ['nope'] } };
    const codes = matchDefaultsIssues(doc).map((i) => i.code);
    expect(codes).toContain('match_defaults.mode');
    expect(codes).toContain('match_defaults.emblem');
    expect(matchDefaultsIssues(newMapDocument('None'))).toEqual([]);
  });

  it('the summary names what is set', () => {
    expect(hasMatchDefaults({ teamNames: ['', ''] })).toBe(false);
    expect(matchDefaultsSummary({ mode: 'core.tdm', teams: [6, 6], teamNames: ['Tide', 'Ember'], scoreLimit: 50, minutes: 12 })).toBe('Team Deathmatch, 6 v 6, Tide v Ember, score 50, 12 min');
  });
});
