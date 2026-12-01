import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INDOOR_AMBIENCE_IDS, INDOOR_AMBIENCE_LABELS, MAP_FORMAT_VERSION, MapDocument, applyCommand, indoorAmbienceFor, invertCommand, migrateMapDocument } from '../src/index.ts';

/** Interiors sound like interiors (map format v59; docs/AUDIO.md): a map's indoor bed. */
const stJohns = JSON.parse(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8')) as Record<string, unknown>;
const sounds = JSON.parse(readFileSync(new URL('../../../content/sounds.json', import.meta.url), 'utf8')) as {
  sounds: Record<string, { lazy?: boolean; variants: { length: number; loop?: number; stereo?: boolean; freesound?: number }[] }>;
};

describe('indoor beds (map format v59)', () => {
  it('every indoor bed has a label and a lazy seamless stereo loop of 12 s or more from Freesound', () => {
    for (const id of INDOOR_AMBIENCE_IDS) {
      expect(INDOOR_AMBIENCE_LABELS[id]).toBeTruthy();
      const s = sounds.sounds[`ambience.indoor.${id}`];
      expect(s, id).toBeDefined();
      expect(s!.lazy).toBe(true);
      for (const v of s!.variants) {
        expect(v.loop).toBeGreaterThan(0);
        expect(v.stereo).toBe(true);
        expect(v.length).toBeGreaterThanOrEqual(12);
        expect(v.freesound).toBeGreaterThan(0);
      }
    }
  });

  it('a map names its indoor bed or none; absent, none', () => {
    expect(indoorAmbienceFor({})).toBeNull();
    expect(indoorAmbienceFor({ indoorAmbience: 'none' })).toBeNull();
    expect(indoorAmbienceFor({ indoorAmbience: 'cellar' })).toBe('cellar');
  });

  it('v58 maps migrate as they are; the schema takes the bed and refuses an unknown one; the MapMaker command sets and undoes it', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(59);
    const { doc } = migrateMapDocument({ ...stJohns, formatVersion: 58, indoorAmbience: undefined });
    expect(doc.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(doc.indoorAmbience).toBeUndefined();
    const cmd = { kind: 'setIndoorAmbience' as const, before: null, after: 'hangar' as const };
    const set = applyCommand(doc as never, cmd);
    expect(set.indoorAmbience).toBe('hangar');
    expect(MapDocument.safeParse(set).success).toBe(true);
    expect(MapDocument.safeParse({ ...set, indoorAmbience: 'cathedral' }).success).toBe(false);
    const back = applyCommand(set, invertCommand(cmd));
    expect('indoorAmbience' in back).toBe(false);
  });

  it("St. Jasper's buildings sound like a hall inside (set in MapMaker)", () => {
    expect(stJohns.indoorAmbience).toBe('hall');
  });
});
