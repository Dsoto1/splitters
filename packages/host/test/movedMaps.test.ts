// A Host Service told to play a map whose place another took (shared MOVED_MAPS) plays the new one, however it was told:
// its environment or file, a start from a page, or the settings it kept from before.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig, movedRuleLines, parseConfig } from '../src/config.ts';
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

it("a server's own rules for the old map stay as they are, and the log says they no longer apply", () => {
  const config = parseConfig({ map: 'sandgate', rules: { maps: { concrete_annex: { time: 20 }, sandgate: { time: 15 } } } });
  expect(config.rules?.maps).toEqual({ concrete_annex: { time: 20 }, sandgate: { time: 15 } });
  expect(movedRuleLines(config.rules)).toEqual(['the rules set for concrete_annex alone no longer apply: pump_tower took its place (set them for pump_tower to use them there)']);
  expect(movedRuleLines(undefined)).toEqual([]);
});
