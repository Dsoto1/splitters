import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The two baseball robots rebuilt (owner, 2026-11-29: "looks a little choppy and jagged", "rebuild both"). Both
 * downloads are about 10k triangles: built whole, in their own texture layout (no rebake), 2048 KTX2 colour, and a
 * far copy (drawn past 18 m, where the old 25% cut looked shattered) of half or more of the body's triangles.
 */
const lock = JSON.parse(readFileSync(new URL('../../../content/meshy.lock.json', import.meta.url), 'utf8')).files;
const manifest = (id) => JSON.parse(readFileSync(new URL(`../../../content/characters/${id}.json`, import.meta.url), 'utf8'));
const built = (id) => lock.find((f) => f.role === 'meshy' && f.id === id);

describe('the baseball robots', () => {
  it.each([
    ['meshy_rollerbot', 10200, 0.4],
    ['meshy_baseballbot', 9959, 0.6],
  ])('%s: the whole download in its own layout, a finer far copy', (id, downloadTriangles, lod) => {
    const m = manifest(id);
    const f = built(id);
    expect(m.fixes.surface).toBeUndefined();
    expect(m.fixes.lod).toBe(lod);
    expect(f.surface).toBeUndefined();
    expect(f.triangles).toBe(downloadTriangles);
    expect(f.lodTriangles / f.triangles).toBeGreaterThan(lod - 0.05);
    expect(f.bytes).toBeLessThan(3_200_000);
  });

  it('the roller still rolls', () => {
    expect(manifest('meshy_rollerbot').locomotion).toBe('roll');
  });
});
