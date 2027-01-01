// Maps whose place another map took (map/retired.ts MOVED_MAPS): off every list, their file kept, and what names one
// (a rotation, a playlist) plays the map in its place instead (owner, 2027-01-01: one entry for The Annex).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOVED_MAPS, isRetiredMap, isUnlistedMap, loadMap, mapNow, mapPlayerCaps, parsePlaylist, pickVoteOptions, playableModes, validateRotation, withoutDoubles, ROTATION_MAX, type GameMode, type RotationLookup } from '../src/index.ts';

const file = (id: string) => new URL(`../../../maps/${id}.json`, import.meta.url);
const load = (id: string) => {
  const r = loadMap(readFileSync(file(id), 'utf8'));
  if (!r.ok) throw new Error(`${id} doesn't load`);
  return r.map;
};
const modes: GameMode[] = ['core.deathmatch', 'core.tdm', 'core.koth'];
const lookup: RotationLookup = (id) => (isUnlistedMap(id) ? null : { name: id, modes });

describe('moved maps', () => {
  it('Concrete Annex is The Annex now, Atomic Court The Cul-de-sac; any other id is itself', () => {
    expect(mapNow('concrete_annex')).toBe('pump_tower');
    expect(mapNow('atomic_court')).toBe('maple_court');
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

  it('with both maps in one mode has the new one once, where it stood under its own name, and says so', () => {
    expect(maps(['pump_tower:tdm', 'concrete_annex:tdm', 'sandgate:tdm'])).toEqual(['pump_tower:tdm', 'sandgate:tdm']);
    expect(maps(['concrete_annex:tdm', 'pump_tower:tdm', 'sandgate:tdm'])).toEqual(['pump_tower:tdm', 'sandgate:tdm']);
    expect(maps(['concrete_annex:tdm', 'sandgate:tdm', 'pump_tower:tdm'])).toEqual(['sandgate:tdm', 'pump_tower:tdm']);
    expect(validateRotation(['pump_tower:tdm', 'concrete_annex:tdm'], lookup).dropped).toEqual(['concrete_annex is pump_tower now, which is in the rotation already (Team Deathmatch)']);
  });

  it('with both maps in two modes keeps both, in either order', () => {
    expect(validateRotation(['pump_tower:tdm', 'concrete_annex:koth'], lookup)).toEqual({ entries: [{ map: 'pump_tower', mode: 'core.tdm' }, { map: 'pump_tower', mode: 'core.koth' }], dropped: [] });
    expect(maps(['concrete_annex:koth', 'sandgate:tdm', 'pump_tower:tdm'])).toEqual(['pump_tower:koth', 'sandgate:tdm', 'pump_tower:tdm']);
  });

  it('takes an entry without a mode as the mode it plays', () => {
    expect(maps(['pump_tower', 'concrete_annex:deathmatch'])).toEqual(['pump_tower:deathmatch']);
    expect(maps(['concrete_annex', 'pump_tower:deathmatch'])).toEqual(['pump_tower:deathmatch']);
    expect(maps(['concrete_annex', 'pump_tower:tdm'])).toEqual(['pump_tower:deathmatch', 'pump_tower:tdm']);
  });

  it('counts a full list after that: what a doubled entry leaves free, the next one takes', () => {
    const rest = Array.from({ length: ROTATION_MAX - 2 }, (_, i) => `map_${i}:tdm`);
    const full = validateRotation(['concrete_annex:tdm', ...rest, 'pump_tower:tdm', 'sandgate:tdm'], lookup);
    expect(full.entries).toHaveLength(ROTATION_MAX);
    expect(full.entries.slice(-2).map((e) => e.map)).toEqual(['pump_tower', 'sandgate']);
    expect(full.dropped).toHaveLength(1);
    const over = validateRotation(['concrete_annex:koth', ...rest, 'pump_tower:tdm', 'sandgate:tdm'], lookup);
    expect(over.entries).toHaveLength(ROTATION_MAX);
    expect(over.dropped).toEqual([`sandgate: the rotation holds ${ROTATION_MAX} maps at most`]);
  });

  it('keeps the old one where the new one could not be played, and a map listed twice on purpose', () => {
    expect(maps(['pump_tower:ctf', 'concrete_annex:tdm'])).toEqual(['pump_tower:tdm']);
    expect(maps(['concrete_annex:tdm', 'sandgate:tdm', 'concrete_annex:tdm'])).toEqual(['pump_tower:tdm', 'sandgate:tdm', 'pump_tower:tdm']);
    expect(maps(['pump_tower:tdm', 'sandgate:tdm', 'pump_tower:tdm'])).toEqual(['pump_tower:tdm', 'sandgate:tdm', 'pump_tower:tdm']);
  });

  it('with two old maps in one place has it once too, where the first stood', () => {
    const key = (x: [string, string]) => x[1];
    const asked = (x: [string, string]) => x[0];
    expect(withoutDoubles([['a', 'z:tdm'], ['m', 'm:tdm'], ['b', 'z:tdm'], ['b', 'z:koth']] as [string, string][], key, asked)).toEqual({
      kept: [['a', 'z:tdm'], ['m', 'm:tdm'], ['b', 'z:koth']],
      doubled: [['b', 'z:tdm']],
    });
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

it('a playlist with both has the new one once in a mode, and both where the modes differ', () => {
  const maps = (...m: [string, string?][]) =>
    parsePlaylist({ format: 'tiletrigger.playlist', id: 'two', name: 'Two', maps: m.map(([map, mode]) => ({ map, ...(mode ? { mode } : {}) })) })!.maps.map((x) => `${x.map}:${x.mode?.slice(5) ?? ''}`);
  expect(maps(['pump_tower', 'core.tdm'], ['concrete_annex', 'core.tdm'], ['sandgate'])).toEqual(['pump_tower:tdm', 'sandgate:']);
  expect(maps(['concrete_annex'], ['sandgate'], ['pump_tower'])).toEqual(['sandgate:', 'pump_tower:']);
  expect(maps(['concrete_annex', 'core.koth'], ['pump_tower', 'core.tdm'])).toEqual(['pump_tower:koth', 'pump_tower:tdm']);
  expect(maps(['concrete_annex', 'core.tdm'], ['concrete_annex', 'core.tdm'])).toEqual(['pump_tower:tdm', 'pump_tower:tdm']);
});
