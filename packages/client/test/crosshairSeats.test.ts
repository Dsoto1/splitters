/** The chosen crosshair is on every player's view of a shared screen (each HUD is a copy with the same ids), not only the first's. */
import { afterEach, expect, it, vi } from 'vitest';
import { applyCrosshair, saveCrosshair } from '../src/game/crosshair.ts';

afterEach(() => vi.unstubAllGlobals());

const views = (n: number) => {
  const els = Array.from({ length: n }, () => {
    const props: Record<string, string> = {};
    return { dataset: {} as Record<string, string>, props, style: { setProperty: (k: string, v: string) => void (props[k] = v) } };
  });
  vi.stubGlobal('document', { getElementById: () => els[0], querySelectorAll: () => els });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  return els;
};

it.each([1, 2, 3, 4])('%i on the screen: style and colour on every crosshair', (n) => {
  const els = views(n);
  applyCrosshair({ style: 'dot', colour: '#2ecc71' });
  expect(els.map((e) => [e.dataset.style, e.props['--xh']])).toEqual(els.map(() => ['dot', '#2ecc71']));
});

it('changed in the Options while two play: both change', () => {
  const els = views(2);
  saveCrosshair({ style: 'circle', colour: '#ffb347' });
  expect(els.map((e) => e.dataset.style)).toEqual(['circle', 'circle']);
});
