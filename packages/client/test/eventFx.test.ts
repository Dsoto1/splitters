import { describe, expect, it } from 'vitest';
import { EventFx, FX_BUDGET_CUT_MS, FX_BUDGET_MS, FX_STALE_MS, fxBudgetFrom } from '../src/game/eventFx.ts';

/** A clock each job moves on by `cost` ms (the drain reads it to keep to its budget). */
function costly(costMs: number) {
  let t = 0;
  const log: string[] = [];
  const job = (name: string) => () => {
    log.push(name);
    t += costMs;
  };
  return { clock: () => t, job, log };
}

const eye = { x: 0, y: 0, z: 0 };
const far = (k = 0) => ({ x: 100 + k, y: 0, z: 0 });

describe('what a message starts on screen, run on the frame’s time (big battles step 3)', () => {
  it('runs nothing in the handler, everything at the next frame when there is time', () => {
    const c = costly(0.1);
    const fx = new EventFx({ immediate: false });
    for (let i = 0; i < 5; i++) fx.add(c.job(`a${i}`), far(i), true, 0);
    expect(c.log).toEqual([]);
    fx.drain(eye, 0, 10, c.clock);
    expect(c.log).toEqual(['a0', 'a1', 'a2', 'a3', 'a4']);
    expect(fx.stats).toMatchObject({ queued: 5, onTime: 5, late: 0, dropped: 0 });
  });

  it('a burst over the frame’s share waits for the next frames, oldest first, and every lasting one runs', () => {
    const c = costly(1);
    const fx = new EventFx({ immediate: false });
    for (let i = 0; i < 12; i++) fx.add(c.job(`hole${i}`), far(i), false, 0);
    fx.drain(eye, 0, 16, c.clock);
    expect(c.log.length).toBe(FX_BUDGET_MS);
    expect(fx.waiting).toBe(12 - FX_BUDGET_MS);
    // Long after: lasting ones are never let go.
    for (let f = 1; f < 10 && fx.waiting; f++) fx.drain(eye, 0, 16 + f * 2000, c.clock);
    expect(c.log).toEqual(Array.from({ length: 12 }, (_, i) => `hole${i}`));
    expect(fx.stats.late).toBe(12 - FX_BUDGET_MS);
    expect(fx.stats.dropped).toBe(0);
  });

  it('near the camera (or with no place) runs in the first frame whatever the budget', () => {
    const c = costly(3);
    const fx = new EventFx({ immediate: false });
    fx.add(c.job('far0'), far(0), true, 0);
    fx.add(c.job('far1'), far(1), true, 0);
    for (let i = 0; i < 6; i++) fx.add(c.job(`near${i}`), { x: 3, y: 0, z: i }, true, 0);
    fx.add(c.job('mine'), null, true, 0);
    // A shot seen from beside its target: near by either end.
    fx.add(c.job('tracer'), [far(9), { x: 1, y: 0, z: 1 }], true, 0);
    fx.drain(eye, 0, 16, c.clock);
    expect(c.log.slice(0, 8)).toEqual(['near0', 'near1', 'near2', 'near3', 'near4', 'near5', 'mine', 'tracer']);
    // Over budget already: still one far one goes (a queue always empties).
    expect(c.log).toContain('far0');
    expect(c.log).not.toContain('far1');
  });

  it('lets a far passing visual go once it has waited too long; never a near one or a lasting one', () => {
    const c = costly(5);
    const fx = new EventFx({ immediate: false });
    fx.add(c.job('flashA'), far(0), true, 0);
    fx.add(c.job('flashB'), far(1), true, 0);
    fx.add(c.job('pool'), far(2), false, 0);
    fx.drain(eye, 0, 10, c.clock);
    expect(c.log).toEqual(['flashA']);
    fx.drain(eye, 0, FX_STALE_MS + 50, c.clock);
    expect(c.log).toEqual(['flashA', 'pool']);
    expect(fx.stats.dropped).toBe(1);
    expect(fx.waiting).toBe(0);
  });

  it('never lets go of one on its first frame, however long the frame took to come (a slow page)', () => {
    const fx = new EventFx({ immediate: false, budgetMs: Infinity });
    const log: string[] = [];
    fx.add(() => log.push('flash'), far(), true, 0);
    fx.drain(eye, 0, FX_STALE_MS * 3);
    expect(log).toEqual(['flash']);
    expect(fx.stats.dropped).toBe(0);
  });

  it('cuts its share while the governor cuts', () => {
    const at0 = costly(0.5);
    const a = new EventFx({ immediate: false });
    for (let i = 0; i < 20; i++) a.add(at0.job(`j${i}`), far(i), false, 0);
    a.drain(eye, 0, 0, at0.clock);
    const at1 = costly(0.5);
    const b = new EventFx({ immediate: false });
    for (let i = 0; i < 20; i++) b.add(at1.job(`j${i}`), far(i), false, 0);
    b.drain(eye, 1, 0, at1.clock);
    expect(at0.log.length).toBe(FX_BUDGET_MS / 0.5);
    expect(at1.log.length).toBe(FX_BUDGET_CUT_MS / 0.5);
  });

  it('a visual handed in while the queue runs waits its turn; one that throws does not stop the rest', () => {
    const fx = new EventFx({ immediate: false, budgetMs: Infinity });
    const log: string[] = [];
    fx.add(() => {
      log.push('a');
      fx.add(() => log.push('later'), far(), false, 0);
    }, far(), false, 0);
    fx.add(() => {
      throw new Error('a body gone');
    }, far(), false, 0);
    fx.add(() => log.push('c'), far(), false, 0);
    const err = console.error;
    console.error = () => undefined;
    try {
      fx.drain(eye, 0, 0);
    } finally {
      console.error = err;
    }
    expect(log).toEqual(['a', 'c']);
    fx.drain(eye, 0, 0);
    expect(log).toEqual(['a', 'c', 'later']);
  });

  it('runs in the handler when off, and while the tab is hidden (no frames come)', () => {
    const log: string[] = [];
    const off = new EventFx({ immediate: true });
    off.add(() => log.push('off'), far(), true);
    let hidden = true;
    const fx = new EventFx({ immediate: false, passThrough: () => hidden });
    fx.add(() => log.push('hidden'), far(), true);
    hidden = false;
    fx.add(() => log.push('shown'), far(), true);
    expect(log).toEqual(['off', 'hidden']);
    expect(fx.waiting).toBe(1);
  });

  it('a new round drops what was waiting', () => {
    const fx = new EventFx({ immediate: false });
    const log: string[] = [];
    fx.add(() => log.push('old pool'), far(), false, 0);
    fx.clear();
    fx.drain(eye, 0, 0);
    expect(log).toEqual([]);
  });

  it('the budget from the address: tests and driven pages run everything unless asked', () => {
    expect(fxBudgetFrom('', false)).toBeNull();
    expect(fxBudgetFrom('', true)).toBe(Infinity);
    expect(fxBudgetFrom('?fxbudget=auto', true)).toBeNull();
    expect(fxBudgetFrom('?fxbudget=2.5', true)).toBe(2.5);
    expect(fxBudgetFrom('?fxbudget=x', false)).toBeNull();
  });
});

describe('the visuals queue makes nothing new once warm (big battles step 4)', () => {
  it('keeps its job records and its two lists from drain to drain, and lets go of what they held', () => {
    const c = costly(1);
    const fx = new EventFx({ immediate: false, budgetMs: 3 });
    const inner = fx as unknown as { queue: unknown[]; spare: { run: unknown; at: unknown }[]; spareQueue: unknown[]; rest: unknown[] };
    const lists = new Set<unknown>();
    const records = new Set<unknown>();
    for (let round = 0; round < 6; round++) {
      for (let i = 0; i < 20; i++) fx.add(c.job(`r${round}-${i}`), i % 2 ? far(i) : [far(i), far(i + 1)], false, round * 100);
      for (const j of inner.queue) records.add(j);
      lists.add(inner.queue);
      // Over three frames of 3 ms (a job costs 1): the queue carries over, oldest first.
      for (let f = 0; f < 8; f++) fx.drain(eye, 0, round * 100 + f, c.clock);
      lists.add(inner.queue);
      lists.add(inner.spareQueue);
    }
    expect(c.log.length).toBe(120);
    expect(c.log.slice(0, 4)).toEqual(['r0-0', 'r0-1', 'r0-2', 'r0-3']);
    // Twenty records made in the first round, reused in every later one; two lists swapped (and the far list).
    expect(records.size).toBe(20);
    expect(lists.size).toBe(2);
    // Kept records hold no visual or place.
    expect(inner.spare.length).toBe(20);
    for (const j of inner.spare) expect([j.run, j.at]).toEqual([null, null]);
    expect(inner.rest.length).toBe(0);
  });
});
