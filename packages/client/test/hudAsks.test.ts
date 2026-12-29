// What the HUD asks of the page while a match with objectives runs (HUD-IN-CTF): a marker's new distance goes into the
// text node that is there (a node put in or taken out has the page restyle the whole HUD, its `:has()` rules), and
// putting a point on the screen doesn't ask the page how wide the canvas is each time, only after a resize.
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { setText } from '../src/game/domWrites.ts';
import { drawMarkers, type ScreenMarker } from '../src/game/hud.ts';
import { GameView } from '../src/game/view.ts';

// (Node has no canvas: one that draws nothing.)
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : noop2d()), set: () => true });
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= class {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
};
(globalThis as { window?: unknown }).window ??= { addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout };

/** Nodes put in or taken out anywhere (what `:has()` rules are worked out again for). */
let nodes = 0;
class Text {
  nodeType = 3;
  constructor(public data: string) {}
}
/** An element as a page keeps it: its text is a node of its own. */
class El {
  nodeType = 1;
  dataset: Record<string, string> = {};
  className = '';
  style: Record<string, string> = {};
  classList = { toggle() {} };
  kids: (El | Text)[] = [];
  parentElement: El | null = null;
  constructor(readonly tag: string) {}
  get firstChild(): El | Text | null {
    return this.kids[0] ?? null;
  }
  get lastChild(): El | Text | null {
    return this.kids.at(-1) ?? null;
  }
  get children(): El[] {
    return this.kids.filter((k): k is El => k instanceof El);
  }
  get firstElementChild(): El | null {
    return this.children[0] ?? null;
  }
  get textContent(): string {
    return this.kids.map((k) => (k instanceof Text ? k.data : k.textContent)).join('');
  }
  set textContent(v: string) {
    nodes += this.kids.length + (v ? 1 : 0);
    this.kids = v ? [new Text(v)] : [];
  }
  set innerHTML(_html: string) {
    // ('<i></i><b></b><span></span>')
    for (const tag of ['i', 'b', 'span']) this.append(new El(tag));
  }
  append(c: El): void {
    nodes++;
    c.parentElement = this;
    this.kids.push(c);
  }
  remove(): void {
    nodes++;
    if (this.parentElement) this.parentElement.kids = this.parentElement.kids.filter((c) => c !== this);
    this.parentElement = null;
  }
  querySelector(sel: string): El | null {
    return this.children.find((c) => c.tag === sel) ?? null;
  }
}

describe("a text that changes in the HUD", () => {
  const doc = globalThis as { document?: unknown };
  const before = doc.document;
  afterEach(() => void (doc.document = before));

  it("a marker's distance counting down puts no node in and takes none out", () => {
    doc.document = { createElement: (tag: string) => new El(tag) };
    const layer = new El('div');
    const flag = (m: number): ScreenMarker => ({ id: 'flag_embers', x: 100 + m, y: 50, color: '#e2703a', icon: '⚑', label: `Take · ${m} m` });
    const draw = (m: number) => drawMarkers(layer as unknown as HTMLElement, [flag(m)]);
    draw(90);
    nodes = 0;
    for (let m = 89; m > 0; m--) {
      draw(m);
      expect(layer.children[0]!.querySelector('span')!.textContent).toBe(`Take · ${m} m`);
    }
    expect(nodes).toBe(0);
  });

  it('coming up or going out it is still put in or taken out (`:empty` goes by it), and a text beside a sign is replaced whole', () => {
    const el = new El('b');
    const put = (t: string) => setText(el as unknown as HTMLElement, t);
    put('12');
    put('');
    expect(el.kids).toEqual([]);
    put('8');
    expect(el.textContent).toBe('8');
    el.append(new El('i'));
    put('9');
    expect(el.kids.length).toBe(1);
    expect(el.textContent).toBe('9');
  });
});

describe('a point put on the screen (view.ts project)', () => {
  const engines: NullEngine[] = [];
  afterEach(() => {
    for (const e of engines.splice(0)) e.dispose();
  });
  /** A view on a canvas `page.width` wide that counts how often the page is asked. */
  const setup = () => {
    const engine = new NullEngine({ renderWidth: 1000, renderHeight: 500, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 4 });
    engines.push(engine);
    const page = { width: 500, asked: 0 };
    const canvas = {
      get clientWidth() {
        page.asked++;
        return page.width;
      },
    };
    engine.getRenderingCanvas = () => canvas as unknown as HTMLCanvasElement;
    const view = new GameView(engine);
    const point = () => {
      view.camera.position.set(0, 0, 0);
      view.camera.setTarget(new Vector3(0, 0, 10));
      view.scene.updateTransformMatrix(true);
      return view.project({ x: 0, y: 0, z: 10 })!;
    };
    return { engine, view, page, point };
  };

  it('asks the page once, however many points and pictures', () => {
    const { page, point } = setup();
    expect(point().x).toBeCloseTo(250, 1);
    page.asked = 0;
    for (let i = 0; i < 100; i++) point();
    expect(page.asked).toBe(0);
  });

  it('is right again at once after a resize, with one view and with two', () => {
    const { engine, view, page, point } = setup();
    point();
    page.width = 800;
    engine.onResizeObservable.notifyObservers(engine);
    expect(point().x).toBeCloseTo(400, 1);
    view.setSeats(2);
    const whole = view.camera.viewport.width * 800;
    expect(point().x).toBeCloseTo(whole / 2, 1);
    page.width = 600;
    engine.onResizeObservable.notifyObservers(engine);
    expect(point().x).toBeCloseTo((view.camera.viewport.width * 600) / 2, 1);
  });

  it('leaves nothing on the engine when the match ends', () => {
    const { engine, view } = setup();
    const before = engine.onResizeObservable.observers.length;
    view.scene.dispose();
    expect(engine.onResizeObservable.observers.filter((o) => !(o as unknown as { _willBeUnregistered: boolean })._willBeUnregistered).length).toBeLessThan(before);
  });
});
