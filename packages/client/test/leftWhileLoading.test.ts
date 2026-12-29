import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TDM_RULES } from '@tiletrigger/shared';

/**
 * LOADING-WAIT-HOLDS: a match left while it loads. Each wait of its loading has a cap (8 to 25 s), and a race nothing
 * has settled is held by its timer, and holds who waits for it: the view (prewarm) and the session (prepareMatch), so the
 * match stayed in memory that long. Both end as the match is left (view.ts `left`), and nothing of the loading runs
 * after. The real methods on a bare view and session, with files that never come.
 */
Object.assign(globalThis, { document: { getElementById: () => null, querySelector: () => null, addEventListener: () => undefined, createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, append() {}, getContext: () => null }) }, window: globalThis });
const { GameView } = await import('../src/game/view.ts');
const { GameSession } = await import('../src/game/session.ts');
const { uploadSpread } = await import('../src/game/charWarmup.ts');

const never = () => new Promise<never>(() => {});
/** Whether `p` has ended by now (its callbacks run). */
async function ended(p: Promise<unknown>): Promise<boolean> {
  let done = false;
  void p.then(() => (done = true));
  await vi.advanceTimersByTimeAsync(0);
  return done;
}
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('a match left while it loads', () => {
  for (const part of ['merged level', 'prop batches'] as const)
    it(`the warm-up's wait for the ${part} ends with it`, async () => {
      const scene = { isDisposed: false };
      let leave = () => {};
      const left = new Promise<void>((r) => (leave = r));
      const view = Object.assign(Object.create(GameView.prototype) as object, { scene, left, levelMerge: part === 'merged level' ? never() : null, propBatches: part === 'prop batches' ? { settled: never, live: false } : null });
      const warm = (view as unknown as { prewarm(specs: []): Promise<number> }).prewarm([]);
      expect(await ended(warm)).toBe(false);
      scene.isDisposed = true;
      leave();
      expect(await ended(warm)).toBe(true);
    });

  /** A session whose files never come; `left` ends as its view goes. `calls`: what the loading did, and when. */
  function loadingSession(left: Promise<void>, testMode = false) {
    const calls: { what: string; at: number }[] = [];
    const t0 = Date.now();
    const note = (what: string) => () => void calls.push({ what, at: Date.now() - t0 });
    const hud = { team: () => undefined, setLoadingDetail: () => {}, setLoadingProgress: note('bar'), setLoadingCard: note('card'), stageLoading: note('board') };
    const session = Object.create(GameSession.prototype) as object;
    const values = {
      seats: [{ hud, slot: 0 }],
      map: { entities: [], metadata: { name: 'x' } },
      rules: DEFAULT_TDM_RULES,
      looks: new Map([[0, 'core.usgrunt']]),
      rlUpcoming: [],
      rlLater: null,
      rlLoaded: new Set(),
      teamIds: null,
      spectator: false,
      closed: false,
      loadingUp: true,
      stagedAt: 0,
      endLoading: note('end'),
      opts: { exitOnF5: testMode, transport: { sendReady: note('ready') } },
      view: { left, structures: [], spawnGate: null, heldTier: 'low', characters: { preload: never }, models: { load: never }, prewarm: never, scene: { whenReadyAsync: never }, city: { ready: never() }, loadOrder: { settle: note('settle') } },
    };
    for (const [k, value] of Object.entries(values)) Object.defineProperty(session, k, { value, writable: true, configurable: true });
    return { session: session as { closed: boolean }, calls, loading: (session as unknown as { prepareMatch(): Promise<void> }).prepareMatch() };
  }

  it("the session's wait for its files ends with it, and does nothing more", async () => {
    let leave = () => {};
    const spread = vi.spyOn(uploadSpread, 'setActive');
    const { session, calls, loading } = loadingSession(new Promise<void>((r) => (leave = r)));
    await vi.advanceTimersByTimeAsync(1000);
    expect(await ended(loading)).toBe(false);
    calls.length = 0;
    session.closed = true;
    leave();
    expect(await ended(loading)).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toEqual([]);
    expect(spread).not.toHaveBeenCalled();
  });

  it('stayed for, its caps are as before: the board after 4 s, the start after 25 s of files that never come', async () => {
    const { calls } = loadingSession(never(), true);
    await vi.advanceTimersByTimeAsync(24_900);
    expect(calls.filter((c) => c.what === 'board').map((c) => c.at)).toEqual([4000]);
    expect(calls.some((c) => c.what === 'ready')).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls.filter((c) => c.what === 'ready').map((c) => c.at)).toEqual([25_000]);
  });
});
