// Maps whose place another map took (map/retired.ts MOVED_MAPS): off every list, their file kept, and what names one
// (a rotation, a playlist) plays the map in its place instead (owner, 2027-01-01: one entry for The Annex).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOVED_MAPS, isRetiredMap, isUnlistedMap, loadMap, mapNow, mapPlayerCaps, parsePlaylist, pickVoteOptions, playableModes, validateRotation, type GameMode, type RotationLookup } from '../src/index.ts';

const file = (id: string) => new URL(`../../../maps/${id}.json`, import.meta.url);
const load = (id: string) => {
  const r = loadMap(readFileSync(file(id), 'utf8'));
  if (!r.ok) throw new Error(`${id} doesn't load`);
  return r.map;
};
const modes: GameMode[] = ['core.deathmatch', 'core.tdm', 'core.koth'];
const lookup: RotationLookup = (id) => (isUnlistedMap(id) ? null : { name: id, modes });

describe('moved maps', () => {
  it('Concrete Annex is The Annex now; any other id is itself', () => {
    expect(mapNow('concrete_annex')).toBe('pump_tower');
    for (const id of ['pump_tower', 'sandgate', 'citadel', 'own:concrete_annex', 'constructor', '']) expect(mapNow(id)).toBe(id);
  });

  it.each([...Object.entries(MOVED_MAPS)])('%s: off the lists with its file kept, and %s is listed and plays all it played', (old, now) => {
    expect(isRetiredMap(old)).toBe(true);
    expect(isUnlistedMap(now)).toBe(false);
    expect(mapNow(now)).toBe(now);
    expect(existsSync(file(old))).toBe(true);
    const [a, b] = [load(old), load(now)];
    for (const m of playableModes(a)) {
      expect(playableModes(b), m).toContain(m);
      expect(mapPlayerCaps(b, m).max, m).toBeGreaterThanOrEqual(mapPlayerCaps(a, m).max);
    }
  });
});

describe('a rotation that names one', () => {
  const maps = (raw: unknown) => validateRotation(raw, lookup).entries.map((e) => `${e.map}:${e.mode.slice(5)}`);

  it('plays the map in its place, in the same mode, and drops nothing', () => {
    expect(validateRotation(['sandgate:tdm', 'concrete_annex:koth'], lookup)).toEqual({
      entries: [{ map: 'sandgate', mode: 'core.tdm' }, { map: 'pump_tower', mode: 'core.koth' }],
      dropped: [],
    });
    expect(maps([{ map: 'concrete_annex', mode: 'core.tdm' }])).toEqual(['pump_tower:tdm']);
    expect(maps(['concrete_annex'])).toEqual(['pump_tower:deathmatch']);
  });

  it('with both maps in it has the new one once, where it stood under its own name, and says so', () => {
    expect(maps(['pump_tower:tdm', 'concrete_annex:tdm', 'sandgate:tdm'])).toEqual(['pump_tower:tdm', 'sandgate:tdm']);
    expect(maps(['concrete_annex:tdm', 'pump_tower:tdm', 'sandgate:tdm'])).toEqual(['pump_tower:tdm', 'sandgate:tdm']);
    expect(maps(['concrete_annex:koth', 'sandgate:tdm', 'pump_tower:tdm'])).toEqual(['sandgate:tdm', 'pump_tower:tdm']);
    expect(validateRotation(['pump_tower:tdm', 'concrete_annex:koth'], lookup).dropped).toEqual(['concrete_annex is pump_tower now, which is in the rotation already']);
  });

  it('keeps the old one where the new one could not be played, and a map listed twice on purpose', () => {
    expect(maps(['pump_tower:ctf', 'concrete_annex:tdm'])).toEqual(['pump_tower:tdm']);
    expect(maps(['concrete_annex:tdm', 'sandgate:tdm', 'concrete_annex:koth'])).toEqual(['pump_tower:tdm', 'sandgate:tdm', 'pump_tower:koth']);
    expect(maps(['pump_tower:tdm', 'sandgate:tdm', 'pump_tower:tdm'])).toEqual(['pump_tower:tdm', 'sandgate:tdm', 'pump_tower:tdm']);
  });

  it('offers the new one once on a ballot', () => {
    const rotation = validateRotation(['pump_tower:tdm', 'concrete_annex:tdm', 'sandgate:tdm'], lookup).entries.map((e) => ({ ...e, name: e.map, max: 24 }));
    const ballot = pickVoteOptions({ rotation, suite: [], current: 'frost_basin', people: 2 });
    expect(ballot.map((o) => o.map)).toEqual(['pump_tower', 'sandgate']);
  });
});

it('a playlist that names one still loads, with the map in its place', () => {
  const list = { format: 'tiletrigger.playlist', id: 'two', name: 'Two', maps: [{ map: 'concrete_annex', mode: 'core.tdm' }, { map: 'sandgate' }] };
  expect(parsePlaylist(list, new Set(['pump_tower', 'sandgate']))?.maps).toEqual([{ map: 'pump_tower', mode: 'core.tdm' }, { map: 'sandgate' }]);
});
