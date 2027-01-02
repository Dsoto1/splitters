/**
 * BR02 (docs/audits/gpt/BROWSER-RESUME.md): a touch the browser cancels (pointercancel, or the capture lost: a system
 * gesture, a call, the page hidden) is not a lift. On the pad's middle it ended as a tap and jumped; now only a real
 * lift taps, and a cancel only lets go (movement stops, the hold timer stops). The same for Throw: a cancelled hold
 * doesn't throw.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { InputState } from '../src/game/input.ts';

class FakeEl extends EventTarget {
  className = '';
  id = '';
  hidden = false;
  type = '';
  innerHTML = '';
  textContent = '';
  readonly children: FakeEl[] = [];
  readonly style = { transform: '', setProperty: () => {} };
  readonly classList = {
    set: new Set<string>(),
    add: (...c: string[]) => c.forEach((x) => this.classList.set.add(x)),
    remove: (...c: string[]) => c.forEach((x) => this.classList.set.delete(x)),
    toggle: (c: string, on?: boolean) => ((on ?? !this.classList.set.has(c)) ? this.classList.set.add(c) : this.classList.set.delete(c)),
    contains: (c: string) => this.classList.set.has(c),
  };
  append(...els: FakeEl[]): void {
    this.children.push(...els);
  }
  setAttribute(): void {}
  remove(): void {}
  setPointerCapture(): void {}
  /** The pad of the audit's trials: 200 × 200 from (80, 80). */
  getBoundingClientRect() {
    return { left: 80, top: 80, width: 200, height: 200, right: 280, bottom: 280 };
  }
  find(cls: string): FakeEl | undefined {
    if (this.className.split(' ').includes(cls)) return this;
    for (const c of this.children) {
      const f = c.find(cls);
      if (f) return f;
    }
    return undefined;
  }
}

const saved: Record<string, unknown> = {};
beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  for (const k of ['window', 'document', 'requestAnimationFrame', 'localStorage']) saved[k] = g[k];
  const win = Object.assign(new EventTarget(), { innerHeight: 720, setTimeout, clearTimeout });
  g.window = win;
  g.document = Object.assign(new EventTarget(), { createElement: () => new FakeEl(), getElementById: () => null, documentElement: new FakeEl() });
  g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
  g.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
});
afterAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(saved)) g[k] = v;
});

/** An input that records what the touch controls ask of it. */
function fakeInput() {
  const calls: string[] = [];
  let move = { x: 0, y: 0 };
  const input = {
    crouchOn: false,
    spectating: false,
    virtualAction: (a: string, down: boolean) => calls.push(`${a}:${down ? 'down' : 'up'}`),
    setTouchMove: (x: number, y: number) => (move = { x, y }),
    jumpAfterStanding: () => calls.push('jumpAfterStanding'),
    cancelThrow: () => calls.push('cancelThrow'),
    toggleScoreboard: () => {},
    addTouchLook: (x: number, y: number) => calls.push(`look:${x},${y}`),
  };
  return { input: input as unknown as InputState, calls, move: () => move };
}

async function controls() {
  const { TouchControls } = await import('../src/game/touchControls.ts');
  const f = fakeInput();
  const parent = new FakeEl();
  const tc = new TouchControls(f.input, parent as unknown as HTMLElement, { pause: () => {} });
  const root = parent.children[0]!;
  return { ...f, tc, pad: root.find('tc-pad')!, thrw: root.find('tc-throw')!, alt: root.find('tc-alt')! };
}

const pointer = (el: FakeEl, type: string, x: number, y: number, t: number, id = 1) =>
  el.dispatchEvent(Object.defineProperty(Object.assign(new Event(type), { pointerId: id, clientX: x, clientY: y }), 'timeStamp', { value: t }));

describe('BR02: a cancelled touch is not a lift', () => {
  it('a quick tap on the pad\'s middle jumps (a real lift)', async () => {
    const { pad, calls, tc } = await controls();
    pointer(pad, 'pointerdown', 180, 180, 1000);
    pointer(pad, 'pointerup', 180, 180, 1080);
    expect(calls).toContain('jump:down');
    tc.dispose();
  });

  for (const how of ['pointercancel', 'lostpointercapture']) {
    it(`the middle touched then ${how}: no jump, no crouch`, async () => {
      const { pad, calls, tc } = await controls();
      pointer(pad, 'pointerdown', 180, 180, 1000);
      pointer(pad, how, 180, 180, 1080);
      expect(calls.filter((c) => c.startsWith('jump') || c.startsWith('crouch') || c === 'jumpAfterStanding')).toEqual([]);
      // The hold timer is stopped too: no crouch later.
      await new Promise((r) => setTimeout(r, 700));
      expect(calls.filter((c) => c.startsWith('crouch'))).toEqual([]);
      tc.dispose();
    });

    it(`moving, then ${how}: the movement stops`, async () => {
      const { pad, move, tc } = await controls();
      pointer(pad, 'pointerdown', 180, 120, 1000);
      expect(move().y).toBeGreaterThan(0);
      pointer(pad, how, 180, 120, 1500);
      expect(Math.abs(move().x) + Math.abs(move().y)).toBe(0);
      tc.dispose();
    });

    it(`Throw held, then ${how}: the throw is called off, not thrown`, async () => {
      const { thrw, calls, tc } = await controls();
      pointer(thrw, 'pointerdown', 0, 0, 1000, 7);
      pointer(thrw, how, 0, 0, 1400, 7);
      expect(calls).toEqual(['throw:down', 'cancelThrow', 'throw:up']);
      tc.dispose();
    });
  }

  it('Throw held and lifted: thrown (as before)', async () => {
    const { thrw, calls, tc } = await controls();
    pointer(thrw, 'pointerdown', 0, 0, 1000, 7);
    pointer(thrw, 'pointerup', 0, 0, 1400, 7);
    expect(calls).toEqual(['throw:down', 'throw:up']);
    tc.dispose();
  });
});

describe('swimming on a phone', () => {
  for (const end of ['pointerup', 'pointercancel']) {
    it(`the pad's middle held dives until the finger goes (${end}), and steers as it slides off`, async () => {
      const { pad, calls, move, input, tc } = await controls();
      (input as unknown as { swimming: boolean }).swimming = true;
      pointer(pad, 'pointerdown', 180, 180, 1000);
      await new Promise((r) => setTimeout(r, 700));
      expect(calls).toEqual(['crouch:down']);
      pointer(pad, 'pointermove', 180, 100, 1800);
      expect(move().y).toBeGreaterThan(0.5);
      expect(calls).toEqual(['crouch:down']);
      pointer(pad, end, 180, 100, 2400);
      expect(calls).toEqual(['crouch:down', 'crouch:up']);
      tc.dispose();
    });
  }

  it('a tap there is still the jump: one hop', async () => {
    const { pad, calls, input, tc } = await controls();
    (input as unknown as { swimming: boolean }).swimming = true;
    pointer(pad, 'pointerdown', 180, 180, 1000);
    pointer(pad, 'pointerup', 180, 180, 1080);
    expect(calls).toEqual(['jump:down', 'jump:up']);
    tc.dispose();
  });

  it('a tap whose lift a busy page sees late (the dive began by mistake) still hops, and leaves no crouch', async () => {
    const { pad, calls, input, tc } = await controls();
    (input as unknown as { swimming: boolean }).swimming = true;
    pointer(pad, 'pointerdown', 180, 180, 1000);
    await new Promise((r) => setTimeout(r, 700));
    pointer(pad, 'pointerup', 180, 180, 1080);
    expect(calls).toEqual(['crouch:down', 'crouch:up', 'jumpAfterStanding']);
    tc.dispose();
  });
});

describe('a class ability on a phone (Classes): the throw button is its button, as G is', () => {
  const near = { use: false, reload: false };
  it('is there without a grenade, says what it does and how far it is, and a tap is the throw button', async () => {
    const { thrw, calls, tc } = await controls();
    const [does, far] = thrw.children;
    tc.update({ ...near, throw: false, ability: { word: 'Sentry', state: '40%', ready: false } });
    expect([does!.textContent, far!.textContent]).toEqual(['Sentry', '40%']);
    expect(['tc-idle', 'tc-ability', 'out'].map((c) => thrw.classList.contains(c))).toEqual([false, true, true]);
    tc.update({ ...near, throw: true, ability: { word: 'Sentry', state: 'ready', ready: true } });
    expect([does!.textContent, far!.textContent]).toEqual(['Sentry', 'ready']);
    expect(thrw.classList.contains('out')).toBe(false);
    pointer(thrw, 'pointerdown', 0, 0, 1000, 5);
    pointer(thrw, 'pointerup', 0, 0, 1080, 5);
    expect(calls).toEqual(['throw:down', 'throw:up']);
    tc.dispose();
  });

  it('is Throw again for a class without one, and only with something to throw', async () => {
    const { thrw, tc } = await controls();
    tc.update({ ...near, throw: false, ability: null });
    expect(thrw.classList.contains('tc-idle')).toBe(true);
    tc.update({ ...near, throw: false, ability: { word: 'Cloak', state: '10%', ready: false } });
    tc.update({ ...near, throw: true, ability: null });
    expect([thrw.children[0]!.textContent, thrw.children[1]!.textContent]).toEqual(['Throw', '']);
    expect(['tc-idle', 'tc-ability', 'out'].map((c) => thrw.classList.contains(c))).toEqual([false, false, false]);
    tc.dispose();
  });
});

describe("a gun's second trigger on a phone (PAD-ALT)", () => {
  it('Alt held and dragged fires and aims, as Fire does; lifted or called off it lets go', async () => {
    for (const end of ['pointerup', 'pointercancel']) {
      const { alt, calls, tc } = await controls();
      pointer(alt, 'pointerdown', 10, 10, 1000, 3);
      pointer(alt, 'pointermove', 22, 5, 1050, 3);
      pointer(alt, end, 22, 5, 1400, 3);
      expect(calls).toEqual(['altFire:down', 'look:12,-5', 'altFire:up']);
      tc.dispose();
    }
  });
});
