import { afterEach, describe, expect, it, vi } from 'vitest';

describe('a recording names the savings ?perfoff= turned off (perfSwitches.ts perfOffList)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('lists them sorted, and none on a page without the parameter', async () => {
    vi.stubGlobal('location', { search: '?offline=st_johns&perfoff=splitreach,bodycull' });
    vi.resetModules();
    const a = await import('../src/game/perfSwitches.ts');
    expect(a.perfOffList()).toEqual(['bodycull', 'splitreach']);
    expect(a.perfOn('bodycull')).toBe(false);
    expect(a.perfOn('meshsel')).toBe(true);

    vi.stubGlobal('location', { search: '?offline=st_johns' });
    vi.resetModules();
    const b = await import('../src/game/perfSwitches.ts');
    expect(b.perfOffList()).toEqual([]);
  });
});
