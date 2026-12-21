import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/boot.ts', () => ({ finishBoot: () => undefined }));
const reportBreak = vi.fn();
vi.mock('../src/crashReport.ts', () => ({ reportBreak }));
const { guardRoute, isCurrentRoute, setRouteView, ROUTE_SLOW_MS } = await import('../src/routeGuard.ts');

/**
 * Route boundaries (LD03; routeGuard.ts): a screen change whose code doesn't load shows Retry and Back instead of a
 * blank screen, a slow one Back, and only the latest change may take the screen.
 */
interface Shown {
  kind: 'failed' | 'slow' | null;
  retry: (() => void) | null;
  back: (() => void) | null;
}
let shown: Shown;
const loadFailure = () => new TypeError('Failed to fetch dynamically imported module: /assets/editorApp-x.js');
const fetchFailure = () => new TypeError('Failed to fetch');

/** A promise settled from outside (a held request). */
function held<T = void>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const p = new Promise<T>((a, b) => ((resolve = a), (reject = b)));
  return { p, resolve, reject };
}
const flush = () => vi.advanceTimersByTimeAsync(0);

describe('route boundaries', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    shown = { kind: null, retry: null, back: null };
    setRouteView({ show: (kind, retry, back) => (shown = { kind, retry, back }), hide: () => (shown = { kind: null, retry: null, back: null }) });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('a route whose code fails to load offers Reload (the browser keeps a failed import failed) and Back', async () => {
    const back = vi.fn();
    await guardRoute(() => Promise.reject(loadFailure()), back);
    expect(shown.kind).toBe('failed');
    expect(shown.retry).toBe(null);
    shown.back!();
    expect(back).toHaveBeenCalledTimes(1);
    expect(shown.kind).toBe(null);
  });

  it('a route whose data fails to load offers Retry and Back; Retry runs it again and its success takes the panel down', async () => {
    let tries = 0;
    let took = 0;
    const back = vi.fn();
    const route = async (token: number) => {
      if (++tries === 1) throw fetchFailure();
      if (isCurrentRoute(token)) took++;
    };
    await guardRoute(route, back);
    expect(shown.kind).toBe('failed');
    expect(shown.retry).toBeTypeOf('function');
    expect(shown.back).toBeTypeOf('function');
    shown.retry!();
    await flush();
    expect(tries).toBe(2);
    expect(took).toBe(1);
    expect(shown.kind).toBe(null);
    expect(back).not.toHaveBeenCalled();
  });

  it('never rejects (no unhandled rejection reaches the crash listener)', async () => {
    await expect(guardRoute(() => Promise.reject(loadFailure()), null)).resolves.toBeUndefined();
    // The menu itself has nowhere to go back to: Retry only.
    expect(shown.kind).toBe('failed');
    expect(shown.back).toBe(null);
  });

  it('a held route says it is slow after ROUTE_SLOW_MS, with Back only; Back cancels it and its late success takes nothing', async () => {
    const h = held();
    let took = 0;
    const back = vi.fn();
    void guardRoute(async (token) => {
      await h.p;
      if (isCurrentRoute(token)) took++;
    }, back);
    await vi.advanceTimersByTimeAsync(ROUTE_SLOW_MS - 1);
    expect(shown.kind).toBe(null);
    await vi.advanceTimersByTimeAsync(1);
    expect(shown).toMatchObject({ kind: 'slow', retry: null });
    shown.back!();
    expect(back).toHaveBeenCalledTimes(1);
    expect(shown.kind).toBe(null);
    h.resolve();
    await flush();
    expect(took).toBe(0);
    expect(shown.kind).toBe(null);
  });

  it('a slow route that finishes after all takes the screen and the slow line goes', async () => {
    const h = held();
    let took = 0;
    void guardRoute(async (token) => {
      await h.p;
      if (isCurrentRoute(token)) took++;
    }, vi.fn());
    await vi.advanceTimersByTimeAsync(ROUTE_SLOW_MS);
    expect(shown.kind).toBe('slow');
    h.resolve();
    await flush();
    expect(took).toBe(1);
    expect(shown.kind).toBe(null);
  });

  it('a second request replaces the first: the first one finishing (or failing) later changes nothing', async () => {
    const first = held();
    const firstFails = held();
    const second = held();
    const took: string[] = [];
    void guardRoute(async (t) => (await first.p, isCurrentRoute(t) && took.push('first')), vi.fn());
    void guardRoute(async (t) => (await firstFails.p, isCurrentRoute(t) && took.push('first-b')), vi.fn());
    void guardRoute(async (t) => (await second.p, isCurrentRoute(t) && took.push('second')), vi.fn());
    first.resolve();
    firstFails.reject(loadFailure());
    await flush();
    expect(took).toEqual([]);
    expect(shown.kind).toBe(null);
    second.resolve();
    await flush();
    expect(took).toEqual(['second']);
    // Only the current route's timer could show the slow line, and it was cleared.
    await vi.advanceTimersByTimeAsync(ROUTE_SLOW_MS * 2);
    expect(shown.kind).toBe(null);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a file that did not load is not a crash; any other error on the way is still offered as a report', async () => {
    reportBreak.mockClear();
    await guardRoute(() => Promise.reject(loadFailure()), vi.fn());
    await guardRoute(() => Promise.reject(fetchFailure()), vi.fn());
    expect(reportBreak).not.toHaveBeenCalled();
    const bug = new TypeError("Cannot read properties of undefined (reading 'show')");
    await guardRoute(() => Promise.reject(bug), vi.fn());
    expect(reportBreak).toHaveBeenCalledWith('rejection', bug);
    expect(shown.kind).toBe('failed');
    expect(shown.retry).toBeTypeOf('function');
  });

  it('a new route takes down an older route\'s failure panel', async () => {
    await guardRoute(() => Promise.reject(loadFailure()), vi.fn());
    expect(shown.kind).toBe('failed');
    await guardRoute(() => Promise.resolve(), vi.fn());
    expect(shown.kind).toBe(null);
  });
});
