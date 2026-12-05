import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as ids from '../src/sim/mountIds.ts';
import * as mounts from '../src/sim/mounts.ts';
import { MOUNT_DEFS } from '../src/content/mounts.generated.ts';

// The retired ids and liveMount live apart from the vehicle table, so map code the menu loads (map/track.ts) doesn't
// bring the table into the menu's first JS (docs/LOADING.md, "The budget").
describe('mountIds', () => {
  it('mounts.ts re-exports the same ids and helpers', () => {
    expect(mounts.RETIRED_MOUNTS).toBe(ids.RETIRED_MOUNTS);
    expect(mounts.RETIRED_MOUNT_MODELS).toBe(ids.RETIRED_MOUNT_MODELS);
    expect(mounts.RETIRED_MOUNT_NAMES).toBe(ids.RETIRED_MOUNT_NAMES);
    expect(mounts.liveMount).toBe(ids.liveMount);
    expect(mounts.isRetiredMount).toBe(ids.isRetiredMount);
  });

  it('every retired id stands for a placeable vehicle; others are kept', () => {
    for (const id of ids.RETIRED_MOUNT_MODELS) {
      expect(ids.isRetiredMount(id)).toBe(true);
      expect(MOUNT_DEFS[ids.liveMount(id)]).toBeDefined();
    }
    expect(ids.liveMount('tank')).toBe('tank');
    expect(ids.isRetiredMount('tank')).toBe(false);
  });

  it('imports nothing from the vehicle table but types', () => {
    const code = readFileSync(new URL('../src/sim/mountIds.ts', import.meta.url), 'utf8');
    expect(code).not.toMatch(/^import (?!type )/m);
    expect(readFileSync(new URL('../src/map/track.ts', import.meta.url), 'utf8')).toContain("from '../sim/mountIds.ts'");
  });
});
