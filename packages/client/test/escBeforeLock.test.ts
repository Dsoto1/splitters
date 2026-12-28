import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * ESC-BEFORE-LOCK: Esc pressed while the browser still thinks about giving the mouse. The menu came up, then the mouse
 * came and shut it again. An Esc (or a window that needs the mouse) drops the ask still open: the mouse is let go as
 * it comes, and the menu stays. A browser that answers late, and the real session's Esc and mouse listeners.
 */
type Answer = { give: () => void; refuse: (name: string) => void };
const answers: Answer[] = [];
let session: { mouseChanged(): void } | null = null;
const doc = {
  pointerLockElement: null as unknown,
  fullscreenElement: null,
  exits: 0,
  exitPointerLock() {
    doc.exits++;
    doc.pointerLockElement = null;
    session?.mouseChanged();
  },
  getElementById: () => null,
  querySelector: () => null,
  addEventListener: () => undefined,
  createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, append() {}, getContext: () => null }),
};
Object.assign(globalThis, { document: doc, window: globalThis });
const { requestMouse, releasePointer, dropLateMouse } = await import('../src/fullscreen.ts');
const { GameSession } = await import('../src/game/session.ts');

const canvas = {
  requestPointerLock: () =>
    new Promise<void>((res, rej) =>
      answers.push({
        give: () => {
          doc.pointerLockElement = canvas;
          session?.mouseChanged();
          res();
        },
        refuse: (name) => rej(Object.assign(new Error(name), { name })),
      }),
    ),
};
const settle = () => new Promise((r) => setTimeout(r, 0));

/** The real listeners on a bare session; `menu` is what the real updatePause decides (its first lines). */
function bare(over: Record<string, unknown> = {}) {
  const s = Object.create(GameSession.prototype) as object;
  const values = {
    menu: false,
    engaged: false,
    pauseAsked: false,
    loadingUp: false,
    phase: 'playing',
    input: { get locked() { return doc.pointerLockElement !== null; } },
    pauseMenu: { backResumes: true },
    updatePause(this: { menu: boolean; engaged: boolean; pauseAsked: boolean; loadingUp: boolean; input: { locked: boolean } }) {
      if (this.input.locked) this.engaged = true;
      this.menu = !this.input.locked && (this.pauseAsked || (this.engaged && !this.loadingUp));
    },
    ...over,
  };
  for (const [k, value] of Object.entries(values)) Object.defineProperty(s, k, { value, writable: true, configurable: true });
  session = s as { mouseChanged(): void };
  return s as { menu: boolean; engaged: boolean; mouseChanged(): void; menuWhileWaiting(): boolean };
}
beforeEach(() => {
  session = null;
  answers.length = 0;
  doc.pointerLockElement = null;
  doc.exits = 0;
});
// (Every ask gets its answer, as in a browser; one answered already takes no second.)
afterEach(async () => {
  for (const a of answers.slice()) a.refuse('WrongDocumentError');
  await settle();
});

describe('Esc before the browser has given the mouse', () => {
  it('the menu stays: the mouse is let go as it comes', async () => {
    const s = bare();
    requestMouse(canvas);
    expect(s.menuWhileWaiting()).toBe(true);
    expect(s.menu).toBe(true);
    answers[0]!.give();
    await settle();
    expect([s.menu, doc.pointerLockElement, doc.exits]).toEqual([true, null, 1]);
  });

  it('while loading, the Esc that brings the menu is not a Resume too', () => {
    expect(bare({ loadingUp: true }).menuWhileWaiting()).toBe(true);
    // (MapMaker's Test and a range: Esc there goes back to where one came from, as it did.)
    expect(bare({ loadingUp: true, pauseMenu: { backResumes: false } }).menuWhileWaiting()).toBe(false);
  });

  it('Resume before the old answer came: the player wants the mouse again, and keeps whichever comes', async () => {
    const s = bare();
    requestMouse(canvas);
    s.menuWhileWaiting();
    requestMouse(canvas);
    answers[0]!.give();
    await settle();
    expect([s.menu, doc.exits, doc.pointerLockElement]).toEqual([false, 0, canvas]);
  });

  it('Resume after the late mouse was let go is given it', async () => {
    const s = bare();
    requestMouse(canvas);
    s.menuWhileWaiting();
    answers[0]!.give();
    await settle();
    requestMouse(canvas);
    answers[1]!.give();
    await settle();
    expect([s.menu, doc.exits, doc.pointerLockElement]).toEqual([false, 1, canvas]);
  });

  it('with no Esc the mouse is kept, and a mouse lost in play still brings the menu', async () => {
    const s = bare();
    requestMouse(canvas);
    answers[0]!.give();
    await settle();
    expect([s.menu, doc.exits]).toEqual([false, 0]);
    doc.pointerLockElement = null;
    s.mouseChanged();
    expect(s.menu).toBe(true);
  });
});

describe('what a dropped ask leaves behind', () => {
  it('refused, then nothing: a later mouse is not let go', async () => {
    requestMouse(canvas);
    releasePointer();
    answers[0]!.refuse('NotAllowedError');
    await settle();
    expect(answers).toHaveLength(1);
    doc.pointerLockElement = canvas;
    expect(dropLateMouse()).toBe(false);
  });

  it('raw movement refused, the plain ask still open: an Esc drops that one too', async () => {
    requestMouse(canvas);
    answers[0]!.refuse('NotSupportedError');
    await settle();
    expect(answers).toHaveLength(2);
    releasePointer();
    doc.pointerLockElement = canvas;
    expect(dropLateMouse()).toBe(true);
    expect(doc.pointerLockElement).toBe(null);
  });

  it('no ask open: letting go leaves nothing behind (touch, a controller)', () => {
    releasePointer();
    doc.pointerLockElement = canvas;
    expect(dropLateMouse()).toBe(false);
  });
});
