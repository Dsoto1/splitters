import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DISSOLVE_MS, HELD_MS, HeldPicture, ProgramWatch, VIEWS_MS } from '../src/game/heldPicture.ts';

type Table = Record<string, { isReady(): boolean }>;
const drawn: number[] = [];

/** The page's few elements, in order: what the picture is put before, and taken out of again. */
class Node1 extends EventTarget {
  id = '';
  width = 0;
  height = 0;
  style: Record<string, string> = {};
  ctx = { globalAlpha: 1, drawImage: () => void drawn.push(this.ctx.globalAlpha) };
  getContext = () => this.ctx;
  setAttribute(): void {}
  before(n: Node1): void {
    page.splice(page.indexOf(this), 0, n);
  }
  remove(): void {
    if (page.includes(this)) page.splice(page.indexOf(this), 1);
  }
}
let page: Node1[] = [];
const on = (id: string) => page.find((n) => n.id === id) ?? null;

beforeEach(() => {
  page = [new Node1(), new Node1()];
  page[0]!.id = 'view';
  page[1]!.id = 'pause';
  drawn.length = 0;
  vi.stubGlobal('document', { createElement: () => new Node1() });
});
afterEach(() => vi.unstubAllGlobals());

function held(programs: Table = {}) {
  const game = on('view') as unknown as HTMLCanvasElement;
  [game.width, game.height] = [320, 180];
  const said: number[] = [];
  const h = new HeldPicture(game, on('pause') as unknown as HTMLElement, () => programs, () => void said.push(h.overlay()?.opacity ?? 0));
  let t = 0;
  /** One drawn frame, 20 ms on. */
  const frame = (n = 1) => {
    for (let i = 0; i < n; i++) {
      t += 20;
      h.before(t);
      h.after(t);
    }
  };
  return { h, game, programs, frame, said, up: () => on('held-picture') };
}

describe('the last picture held over a change of views (heldPicture.ts)', () => {
  it('goes up after a drawn frame, before the views change, and stays until every new program is built', () => {
    const { h, programs, frame, up } = held();
    let built = false;
    let views = 0;
    let there: boolean | null = null;
    h.over({ change: () => { there = !!up(); programs.a = { isReady: () => built }; }, views: () => views++ });
    expect(up()).toBeNull();
    frame();
    expect(there).toBe(true);
    // Under the pause menu.
    expect(page.map((n) => n.id)).toEqual(['view', 'held-picture', 'pause']);
    frame(20);
    expect([views, h.overlay()!.opacity]).toEqual([0, 1]);
    built = true;
    frame(2);
    expect(views).toBe(1);
  });

  it('then waits for the newcomer, and dissolves over 0.3 s', () => {
    const { h, frame, up } = held();
    let seated = false;
    h.over({ change: () => {}, done: () => seated });
    frame(30);
    expect(h.busy).toBe(true);
    expect(h.overlay()!.opacity).toBe(1);
    seated = true;
    frame();
    expect(h.busy).toBe(false);
    frame(DISSOLVE_MS / 40);
    expect(h.overlay()!.opacity).toBeGreaterThan(0.3);
    expect(h.overlay()!.opacity).toBeLessThan(0.7);
    frame(DISSOLVE_MS / 40 + 1);
    expect([up(), h.overlay()]).toEqual([null, null]);
  });

  it('is never held for ever: the views, then all of it, have a longest wait', () => {
    const { h, frame, up } = held();
    let views = 0;
    h.over({ change: () => {}, views: () => views++, done: () => false });
    frame(VIEWS_MS / 20 - 5);
    expect(views).toBe(1);
    const stuck = held({});
    stuck.h.over({ change: () => { stuck.programs.a = { isReady: () => false }; }, views: () => views++, done: () => false });
    stuck.frame(VIEWS_MS / 20 - 5);
    expect(views).toBe(1);
    stuck.frame(10);
    expect(views).toBe(2);
    stuck.frame((HELD_MS + DISSOLVE_MS) / 20);
    expect(stuck.h.overlay()).toBeNull();
    frame((HELD_MS + DISSOLVE_MS) / 20);
    expect(up()).toBeNull();
  });

  it('one change at a time; one asked for while the last dissolves holds the screen as it stands, the old picture included', () => {
    const { h, frame } = held();
    expect(h.over({ change: () => {} })).toBe(true);
    expect(h.over({ change: () => {} })).toBe(false);
    frame(10);
    const left = h.overlay()!.opacity;
    expect(left).toBeLessThan(1);
    const picture = h.overlay()!.image;
    let changed = false;
    expect(h.over({ change: () => (changed = true) })).toBe(true);
    h.after(0);
    expect(changed).toBe(true);
    expect(h.overlay()).toEqual({ image: picture, opacity: 1 });
    expect(drawn[1]).toBeCloseTo(1 - left, 5);
  });

  it('a newcomer refused: their change is over, and the change back goes under the same picture', () => {
    const { h, frame } = held();
    h.over({ change: () => {}, done: () => false });
    frame(5);
    const picture = h.overlay()!.image;
    h.forget();
    let back = false;
    expect(h.over({ change: () => (back = true) })).toBe(true);
    frame();
    expect(back).toBe(true);
    expect(h.overlay()!.image).toBe(picture);
  });

  it('says once when the views are there: as the dissolve begins, at the longest wait, or called off (the menu waits for it)', () => {
    const a = held();
    a.h.over({ change: () => {} });
    a.frame(3);
    expect(a.said).toEqual([]);
    a.frame(30);
    expect(a.said).toEqual([1]);
    const b = held();
    b.h.over({ change: () => {}, done: () => false });
    b.frame(HELD_MS / 20 - 1);
    expect(b.said).toEqual([]);
    b.frame(3);
    expect(b.said).toEqual([1]);
    const c = held();
    c.h.over({ change: () => {}, done: () => false });
    c.frame(3);
    c.h.drop();
    c.h.drop();
    expect(c.said).toEqual([0]);
  });

  it('the graphics context lost: gone at once, the change itself goes on; another map or the end: all of it gone', () => {
    const { h, game, frame, up } = held();
    let views = 0;
    h.over({ change: () => {}, views: () => views++ });
    frame();
    game.dispatchEvent(new Event('webglcontextlost'));
    expect(up()).toBeNull();
    frame(5);
    expect(views).toBe(1);
    h.over({ change: () => views++ });
    h.drop();
    frame(5);
    expect([views, up(), h.busy]).toEqual([1, null, false]);
  });

  it('the window changes size meanwhile: the picture lies over the whole of it still, and a later one has the new size', () => {
    const { h, game, frame } = held();
    h.over({ change: () => {}, done: () => false });
    frame();
    [game.width, game.height] = [640, 200];
    frame(3);
    expect(h.overlay()!.image.width).toBe(320);
    h.forget();
    h.over({ change: () => {} });
    frame();
    expect([h.overlay()!.image.width, h.overlay()!.image.height, page.filter((n) => n.id === 'held-picture').length]).toEqual([640, 200, 1]);
  });
});

describe('programs waited for', () => {
  it('one that was being built before the change is somebody else\'s; one that failed counts as done', () => {
    const table: Table = { old: { isReady: () => false } };
    const w = new ProgramWatch(() => table);
    table.bad = { isReady: () => { throw new Error('compile'); } };
    // (The first look has nothing to compare with; then two in a row with nothing new.)
    expect([w.settled(), w.settled(), w.settled()]).toEqual([false, false, true]);
    table.late = { isReady: () => true };
    expect(w.settled()).toBe(false);
  });
});
