import { describe, expect, it, vi } from 'vitest';
import { HearSound } from '../src/editor/hearSound.ts';

/** Sounds that load at once (or not at all) and tell what plays. */
function rig(missing: string[] = [], lockedFor = 0) {
  const on: string[] = [];
  const hushed: boolean[] = [];
  const hear = new HearSound({
    audio: {
      unlock: () => undefined,
      ensure: () => Promise.resolve(),
      isLoaded: (id) => !missing.includes(id),
      loop: (id) => {
        if (lockedFor-- > 0) return null;
        on.push(id);
        return { id, stopped: false, set: () => undefined, place: () => undefined, kill: () => undefined, stop: () => void on.splice(on.indexOf(id), 1) } as never;
      },
    },
    hush: (v) => void hushed.push(v),
  });
  return { hear, on, hushed };
}
const soon = () => new Promise((r) => setTimeout(r, 0));

describe('hearing an ambience where it is chosen', () => {
  it('plays one at a time; its own button stops it', async () => {
    const { hear, on, hushed } = rig();
    hear.toggle('a', 'ambience.city');
    await soon();
    expect(on).toEqual(['ambience.city']);
    hear.toggle('b', 'ambience.indoor.hall');
    await soon();
    expect(on).toEqual(['ambience.indoor.hall']);
    expect(hear.place).toBe('b');
    hear.toggle('b', 'ambience.indoor.hall');
    expect(on).toEqual([]);
    expect(hear.place).toBeNull();
    // The music goes once and comes back once.
    expect(hushed).toEqual([true, false]);
  });

  it('pressed twice before the first has loaded, only the second is heard; stopped meanwhile, none', async () => {
    const { hear, on } = rig();
    hear.toggle('a', 'ambience.city');
    hear.toggle('b', 'ambience.indoor.hall');
    await soon();
    expect(on).toEqual(['ambience.indoor.hall']);
    hear.stop();
    hear.toggle('a', 'ambience.city');
    hear.stop();
    await soon();
    expect(on).toEqual([]);
  });

  it('goes on through a rebuild, follows another choice, and stops at none', async () => {
    const { hear, on } = rig();
    hear.toggle('a', 'ambience.city');
    await soon();
    const told = vi.fn();
    hear.rebuilt();
    hear.shown('a', 'ambience.city', told);
    expect(on).toEqual(['ambience.city']);
    hear.shown('b', 'ambience.indoor.hall', told);
    hear.shown('a', 'ambience.cave', told);
    await soon();
    expect(on).toEqual(['ambience.cave']);
    hear.shown('a', null, told);
    expect(on).toEqual([]);
    expect(told).toHaveBeenCalled();
  });

  it('waits for the browser to start its sound, and gives up on a file that did not come', async () => {
    const late = rig([], 1);
    late.hear.toggle('a', 'ambience.city');
    await vi.waitFor(() => expect(late.on).toEqual(['ambience.city']));
    const none = rig(['ambience.city']);
    none.hear.toggle('a', 'ambience.city');
    await soon();
    expect(none.hear.place).toBeNull();
    expect(none.hushed).toEqual([true, false]);
  });
});
