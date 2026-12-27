import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { El, pageDom } from './pageDom.ts';

/** The chip with your portrait, on Home, Match Setup and the other pages' headers (design/parts.ts): on a slow line just after choosing someone it is no empty box. */
let parts: typeof import('../src/frontend/design/parts.ts');
/** The pictures asked for, each with what answers the page: there, or not coming. */
const asked = new Map<string, { there(): void; fails(): void }>();
beforeAll(async () => {
  pageDom();
  parts = await import('../src/frontend/design/parts.ts');
}, 60_000);
beforeEach(() => {
  vi.useFakeTimers();
  asked.clear();
  vi.spyOn(El.prototype, 'decode').mockImplementation(function (this: El) {
    return new Promise((there, fail) => asked.set((this as unknown as HTMLImageElement).src, { there, fails: () => fail(new Error('no picture')) }));
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const chip = (meanwhile?: string, picture = Promise.resolve('portrait.webp')): HTMLImageElement =>
  parts.playerButton({ name: 'Player 1', level: 4, picture, meanwhile, open: () => {} }).querySelector('img')!;

it('shows a painted character by the square of their painting while the portrait is on its way, then the portrait', async () => {
  const img = chip('square.webp');
  await vi.advanceTimersByTimeAsync(99);
  expect(img.src).toBeUndefined();
  await vi.advanceTimersByTimeAsync(2);
  expect(img.src).toBe('square.webp');
  asked.get('portrait.webp')!.there();
  await vi.advanceTimersByTimeAsync(0);
  expect(img.src).toBe('portrait.webp');
});

it('goes straight to a portrait that is there already: no other picture first', async () => {
  const img = chip('square.webp');
  await vi.advanceTimersByTimeAsync(0);
  asked.get('portrait.webp')!.there();
  await vi.advanceTimersByTimeAsync(0);
  expect(img.src).toBe('portrait.webp');
  await vi.advanceTimersByTimeAsync(1000);
  expect(img.src).toBe('portrait.webp');
});

it('keeps the square where the portrait does not come, or what draws portraits is not there yet', async () => {
  const img = chip('square.webp');
  await vi.advanceTimersByTimeAsync(0);
  asked.get('portrait.webp')!.fails();
  await vi.advanceTimersByTimeAsync(0);
  expect(img.src).toBe('square.webp');
  const waiting = chip('square.webp', new Promise(() => {}));
  await vi.advanceTimersByTimeAsync(5000);
  expect(waiting.src).toBe('square.webp');
});

it('asks nobody without a painting to wait: their portrait is their tile in Characters', async () => {
  const img = chip();
  await vi.advanceTimersByTimeAsync(0);
  expect(img.src).toBe('portrait.webp');
});
