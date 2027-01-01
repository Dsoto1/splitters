// What this browser kept about a map whose place another took (shared MOVED_MAPS) names the new one from the next visit on.
import { describe, expect, it } from 'vitest';
import { moveKeptMaps } from '../src/frontend/keptMaps.ts';
import { inSuite } from '../src/playlists.ts';

class Kept {
  writes = 0;
  constructor(readonly all: Record<string, string>) {}
  getItem = (k: string) => this.all[k] ?? null;
  setItem = (k: string, v: string) => void (this.writes++, (this.all[k] = v));
  read = (k: string) => JSON.parse(this.all[k]!) as unknown;
}
const setup = (map: string) => ({ map, mode: 'core.tdm', bots: 11, skill: 'easy', scoreLimit: 60, minutes: 10, scoreAuto: true, timeAuto: true, teams: [6, 6] });
const text = JSON.stringify;

describe('moveKeptMaps', () => {
  const full = () =>
    new Kept({
      'tiletrigger.mapBrowse': text({ sort: 'name', view: 'list', favs: ['sandgate', 'concrete_annex', 'pump_tower'], modes: ['core.tdm'], recent: ['concrete_annex', 'canyon', 'pump_tower'], kind: 'custom' }),
      'cs.setups': text([{ name: 'My concrete_annex', setup: setup('concrete_annex'), savedAt: 'a' }, { name: 'Gate', setup: setup('sandgate'), savedAt: 'b' }]),
      'cs.arcade': text(setup('concrete_annex')),
      'tiletrigger.quickPlay': text({ mode: 'core.tdm', last: 'concrete_annex', next: { 'core.tdm': 'concrete_annex', 'core.ctf': 'apex_ring' }, plays: 3, setup: setup('concrete_annex'), size: { players: 12, teams: [6, 6] } }),
      'cs.name': 'concrete_annex',
    });

  it('favourites and recent each once, in their order; setups and Play again the same match on the new map; the rest as it was', () => {
    const k = full();
    moveKeptMaps(k);
    expect(k.read('tiletrigger.mapBrowse')).toEqual({ sort: 'name', view: 'list', favs: ['sandgate', 'pump_tower'], modes: ['core.tdm'], recent: ['pump_tower', 'canyon'], kind: 'custom' });
    expect(k.read('cs.setups')).toEqual([{ name: 'My concrete_annex', setup: setup('pump_tower'), savedAt: 'a' }, { name: 'Gate', setup: setup('sandgate'), savedAt: 'b' }]);
    expect(k.read('cs.arcade')).toEqual(setup('pump_tower'));
    expect(k.read('tiletrigger.quickPlay')).toEqual({ mode: 'core.tdm', last: 'pump_tower', next: { 'core.tdm': 'pump_tower', 'core.ctf': 'apex_ring' }, plays: 3, setup: setup('pump_tower'), size: { players: 12, teams: [6, 6] } });
    expect(k.all['cs.name']).toBe('concrete_annex');
  });

  it('a second time writes nothing, nor the first where no moved map is kept', () => {
    const k = full();
    moveKeptMaps(k);
    k.writes = 0;
    moveKeptMaps(k);
    expect(k.writes).toBe(0);
    const none = new Kept({ 'tiletrigger.mapBrowse': '{ "favs": ["sandgate", "sandgate"] }', 'cs.arcade': text(setup('own:concrete_annex')) });
    const before = { ...none.all };
    moveKeptMaps(none);
    expect(none.writes).toBe(0);
    expect(none.all).toEqual(before);
  });

  it('leaves broken or foreign storage as it is, and mends the others beside it', () => {
    const odd = { 'tiletrigger.mapBrowse': '{"favs":"concrete_annex","recent":[7,null,{"map":"concrete_annex"}]}', 'cs.setups': '[null,3,{"setup":null},{"setup":"concrete_annex"}]', 'cs.arcade': '{"map":"concrete_annex"', 'tiletrigger.quickPlay': '["concrete_annex"]' };
    const k = new Kept({ ...odd });
    moveKeptMaps(k);
    expect(k.all).toEqual(odd);
    const mixed = new Kept({ ...odd, 'cs.setups': text([null, { setup: setup('concrete_annex') }]) });
    moveKeptMaps(mixed);
    expect(mixed.read('cs.setups')).toEqual([null, { setup: setup('pump_tower') }]);
    for (const v of ['null', '5', '""', '{}', '[]']) for (const key of Object.keys(odd)) expect(() => moveKeptMaps(new Kept({ [key]: v }))).not.toThrow();
  });

  it('a browser without storage, or a full one, is no error', () => {
    const no = () => {
      throw new Error('denied');
    };
    expect(() => moveKeptMaps({ getItem: no, setItem: no })).not.toThrow();
    expect(() => moveKeptMaps({ getItem: full().getItem, setItem: no })).not.toThrow();
  });
});

it('a match still played on the old file (an older host, a handover) is on one of our maps, no community map', () => {
  expect(inSuite('concrete_annex')).toBe(true);
  expect(inSuite('citadel')).toBe(false);
});
