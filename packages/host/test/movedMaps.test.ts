// A Host Service told to play a map whose place another took (shared MOVED_MAPS) plays the new one, however it was told:
// its environment or file, a start from a page, or the settings it kept from before.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig, parseConfig } from '../src/config.ts';
import { startConfig } from '../src/control.ts';
import { DEFAULT_MAPS_DIR, suiteIds } from '../src/host.ts';
import { ServiceState } from '../src/state.ts';

const suite = suiteIds(DEFAULT_MAPS_DIR);

describe('a Host Service set to start on Concrete Annex', () => {
  it('by MAP or a config file starts on The Annex; a map file of the same name stays that file', () => {
    expect(suite.has('concrete_annex')).toBe(false);
    expect(loadConfig({ MAP: 'concrete_annex', MODE: 'core.koth' })).toMatchObject({ map: 'pump_tower', mode: 'core.koth' });
    expect(parseConfig({ map: './concrete_annex.json' }, '/maps').map).toBe('/maps/concrete_annex.json');
  });

  it('by a start from an older page, or on settings that name it', () => {
    const base = parseConfig({ map: 'sandgate' });
    expect(startConfig({ map: 'concrete_annex' }, base, suite).map).toBe('pump_tower');
    expect(startConfig({ botFill: 4 }, { ...base, map: 'concrete_annex' }, suite).map).toBe('pump_tower');
  });

  it('by the settings kept from before', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tt-moved-'));
    writeFileSync(join(dir, 'server.json'), JSON.stringify({ config: { ...parseConfig({ map: 'sandgate', name: 'Mine' }), map: 'concrete_annex' }, running: true }));
    expect(new ServiceState(dir).load()).toMatchObject({ config: { map: 'pump_tower', name: 'Mine' }, running: true });
  });
});
