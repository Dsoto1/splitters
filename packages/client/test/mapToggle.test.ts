import { describe, expect, it } from 'vitest';
import { mapsAtStart, mapsHint, nextMaps, quarterView } from '../src/game/mapToggle.ts';

describe('the map button', () => {
  it('quarter views (three or four players) start without the minimap; one and two players keep it', () => {
    expect([1, 2, 3, 4].map(quarterView)).toEqual([false, false, true, true]);
    expect(mapsAtStart(true)).toEqual({ mini: false, big: false });
    expect(mapsAtStart(false)).toEqual({ mini: true, big: false });
  });

  it('in a quarter view the button steps minimap, big map, nothing', () => {
    let s = mapsAtStart(true);
    const seen = [];
    for (let i = 0; i < 4; i++) seen.push((s = nextMaps(s, true)));
    expect(seen).toEqual([{ mini: true, big: false }, { mini: false, big: true }, { mini: false, big: false }, { mini: true, big: false }]);
  });

  it('with one or two players it shows and hides the big map over the minimap, as before', () => {
    const open = nextMaps(mapsAtStart(false), false);
    expect(open).toEqual({ mini: true, big: true });
    expect(nextMaps(open, false)).toEqual({ mini: true, big: false });
  });

  it('says what the button brought up', () => {
    expect(mapsHint({ mini: true, big: false }, true, 'tap View')).toBe('Minimap (tap View for the big map)');
    expect(mapsHint({ mini: false, big: true }, true, 'M')).toBe('Map (M to put it away)');
    expect(mapsHint({ mini: false, big: false }, true, 'M')).toBeNull();
    expect(mapsHint({ mini: true, big: false }, false, 'M')).toBeNull();
  });

  it('two players: each one\'s minimap is up as they start, and the button steps the same way', () => {
    const start = mapsAtStart(quarterView(2));
    expect(start).toEqual({ mini: true, big: false });
    const big = nextMaps(start, true);
    expect(big).toEqual({ mini: false, big: true });
    const none = nextMaps(big, true);
    expect(none).toEqual({ mini: false, big: false });
    expect(nextMaps(none, true)).toEqual(start);
  });
});
