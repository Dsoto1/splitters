import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LAYERS, familyIds, layerOf, skipOf, trimOf } from '../explosion-layers.mjs';

const ROOT = join(import.meta.dirname, '../../..');
const table = JSON.parse(readFileSync(join(ROOT, 'content/explosion-layers.json'), 'utf8'));
const sounds = JSON.parse(readFileSync(join(ROOT, 'content/sounds.json'), 'utf8')).sounds;

describe('explosion layers (the measures and the rule)', () => {
  it('the shipped table lists every explosion recording once, as the rule sorts its measures (unless pinned)', () => {
    const ids = familyIds(sounds);
    const placed = LAYERS.flatMap((l) => table.layers[l] ?? []);
    expect([...placed].sort()).toEqual([...ids].sort());
    for (const l of LAYERS) for (const id of table.layers[l] ?? []) {
      if (table.pinned.includes(id)) continue;
      expect(layerOf(id, table.measures[id], sounds[id].label ?? ''), id).toBe(l);
      expect(table.trim[id], id).toBe(trimOf(l, table.measures[id]));
      expect(table.skip[id] ?? 0, id).toBe(skipOf(id, l, table.measures[id]));
    }
  });

  it('sorts by the measures: long and soft-fronted → rumble, short and bright → crack, a swell unused, debris by name', () => {
    const m = (o) => ({ length: 1, loud: -6, attack: 10, head: 500, centroid: 400, low: 0.5, ...o });
    expect(layerOf('explosion', m({ length: 3, attack: 200 }))).toBe('body');
    expect(layerOf('x', m({ length: 3, attack: 150 }))).toBe('rumble');
    expect(layerOf('x', m({ length: 3, attack: 0, low: 0.2 }))).toBe('rumble');
    expect(layerOf('x', m({ length: 3, attack: 0, low: 0.6 }))).toBe('body');
    expect(layerOf('x', m({ length: 1, head: 1200 }))).toBe('crack');
    expect(layerOf('x', m({ attack: 900 }))).toBe('unused');
    expect(layerOf('x', m({}), 'Explosion: Woosh Debris')).toBe('debris');
    expect(trimOf('body', m({ loud: -20 }))).toBe(6);
  });
});
