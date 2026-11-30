import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OWN_MODE_ONLY, loadMap, playableModes } from '../src/index.ts';

// Fix batch 2026-12-01 (owner, 2026-11-30): a map made for one mode is empty in others, so it comes up only in its own.
const load = (id: string) => {
  const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(`${id} does not load`);
  return r.map;
};

describe('mode-made maps only in their own mode', () => {
  it('Fort Meadow is Fort Wars only, Sushi Belt Sumo and Grid Rings Disc Arena only', () => {
    expect(OWN_MODE_ONLY).toEqual(['core.forts', 'core.discs']);
    expect(playableModes(load('fort_meadow'))).toEqual(['core.forts']);
    expect(load('fort_meadow').metadata.description).not.toMatch(/Capture the Flag|Team Deathmatch/);
    expect(playableModes(load('sushi_belt_sumo'))).toEqual(['core.discs']);
    expect(playableModes(load('grid_rings'))).toEqual(['core.discs']);
  });

  it('a map whose own mode is another keeps everything its pieces add (Erosion plays discs and Deathmatch)', () => {
    const erosion = playableModes(load('erosion'));
    for (const m of ['core.deathmatch', 'core.elim', 'core.discs', 'core.zombies'] as const) expect(erosion).toContain(m);
    expect(playableModes(load('sandgate'))).toContain('core.zombies');
  });
});
