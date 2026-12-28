// A map the owner published in a newer map format than this page reads: the site taken back to the build before (docs/HOSTING.md,
// "Updates"), or a page from before an update. It plays the version built into it. Until 2026-12-27 the map didn't load at all.
import { MAP_FORMAT_VERSION } from '@tiletrigger/shared';
import { describe, expect, it, vi } from 'vitest';
import { fileToPlay } from '../src/publishedMaps.ts';

const file = (formatVersion: number, name: string) => ({ formatVersion, metadata: { name } });
const builtIn = file(MAP_FORMAT_VERSION, 'built in');

describe('the file a map is played from', () => {
  it('is the published one, the built-in one not even fetched; without one, the built-in', async () => {
    const shipped = vi.fn(async () => builtIn);
    for (const mf of [MAP_FORMAT_VERSION, MAP_FORMAT_VERSION - 1, 1]) expect(await fileToPlay(file(mf, 'published'), shipped)).toEqual(file(mf, 'published'));
    expect(shipped).not.toHaveBeenCalled();
    expect(await fileToPlay(undefined, shipped)).toBe(builtIn);
    expect(await fileToPlay(undefined, async () => undefined)).toBeUndefined();
  });

  it('is the built-in one where the published one is of a newer game; a map that is only published says so itself', async () => {
    const newer = file(MAP_FORMAT_VERSION + 1, 'published');
    expect(await fileToPlay(newer, async () => builtIn)).toBe(builtIn);
    expect(await fileToPlay(newer, async () => undefined)).toBe(newer);
  });
});
