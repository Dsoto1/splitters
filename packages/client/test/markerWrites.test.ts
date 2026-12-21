// HU06 (docs/audits/gpt/HUD.md): screen markers (objectives, pings, hints) are drawn every frame from a list. An
// unchanged marker writes nothing; a change of place, side (the edge arrow), distance (the label) or colour is written,
// and a marker gone from the list is removed. A small stand-in DOM counts the writes and lookups.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { drawMarkers, type ScreenMarker } from '../src/game/hud.ts';

let writes = 0;
let lookups = 0;

/** An element: its style, text and class writes counted. */
class El {
  dataset: Record<string, string> = {};
  className = '';
  children: El[] = [];
  parentElement: El | null = null;
  private text = '';
  readonly style = new Proxy({} as Record<string, string>, { set: (t, k, v) => ((t[k as string] = v), writes++, true) });
  readonly classList = { toggle: () => void writes++ };
  constructor(readonly tag: string) {}
  get textContent(): string {
    return this.text;
  }
  set textContent(v: string) {
    this.text = v;
    writes++;
  }
  set innerHTML(_html: string) {
    // ('<i></i><b></b><span></span>')
    for (const tag of ['i', 'b', 'span']) this.append(new El(tag));
  }
  get firstElementChild(): El | null {
    return this.children[0] ?? null;
  }
  append(c: El): void {
    c.parentElement = this;
    this.children.push(c);
  }
  remove(): void {
    if (!this.parentElement) return;
    this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
    this.parentElement = null;
  }
  querySelector(sel: string): El | null {
    lookups++;
    const id = /^\[data-id="(.*)"\]$/.exec(sel)?.[1];
    return this.children.find((c) => (id !== undefined ? c.dataset.id === id : c.tag === sel)) ?? null;
  }
}

const doc = globalThis as unknown as { document?: unknown };
let before: unknown;
beforeEach(() => {
  before = doc.document;
  doc.document = { createElement: (tag: string) => new El(tag) };
  writes = lookups = 0;
});
afterEach(() => {
  doc.document = before;
});

const bomb = (over: Partial<ScreenMarker> = {}): ScreenMarker => ({ id: 'bomb', x: 100, y: 50, color: '#ff8a3d', icon: '💣', label: '12 m', ...over });
const draw = (layer: El, list: ScreenMarker[]) => drawMarkers(layer as unknown as HTMLElement, list);

describe('screen markers (HU06)', () => {
  it('writes nothing for a marker that has not changed', () => {
    const layer = new El('div');
    draw(layer, [bomb()]);
    writes = lookups = 0;
    for (let i = 0; i < 60; i++) draw(layer, [bomb()]);
    expect({ writes, lookups }).toEqual({ writes: 0, lookups: 0 });
    expect(layer.children).toHaveLength(1);
  });

  it('writes what changes: place, side, distance, colour', () => {
    const layer = new El('div');
    draw(layer, [bomb()]);
    const el = layer.children[0]!;
    draw(layer, [bomb({ x: 140 })]);
    expect(el.style.left).toBe('140px');
    // Behind you: on the edge with its arrow turned; then back in view.
    draw(layer, [bomb({ edge: 1.5 })]);
    expect(el.children[0]!.style.transform).toBe('rotate(1.5rad)');
    draw(layer, [bomb({ edge: -1.5 })]);
    expect(el.children[0]!.style.transform).toBe('rotate(-1.5rad)');
    draw(layer, [bomb()]);
    expect(el.children[0]!.style.transform).toBe('');
    draw(layer, [bomb({ label: '9 m' })]);
    expect(el.children[2]!.textContent).toBe('9 m');
    draw(layer, [bomb({ color: '#3fa9ff' })]);
    expect(el.style.color).toBe('#3fa9ff');
  });

  it('removes a marker gone from the list, and makes one again that was taken out', () => {
    const layer = new El('div');
    draw(layer, [bomb(), bomb({ id: 'flag', label: 'A' })]);
    draw(layer, [bomb()]);
    expect(layer.children.map((c) => c.dataset.id)).toEqual(['bomb']);
    // (A dead eye clears the markers; revival brings them back.)
    draw(layer, []);
    expect(layer.children).toHaveLength(0);
    draw(layer, [bomb()]);
    expect(layer.children).toHaveLength(1);
    expect(layer.children[0]!.children[2]!.textContent).toBe('12 m');
    // Taken out of the layer some other way: made again, whole.
    layer.children[0]!.remove();
    draw(layer, [bomb()]);
    expect(layer.children).toHaveLength(1);
    expect(layer.children[0]!.style.left).toBe('100px');
  });
});
