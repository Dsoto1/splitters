import { vi } from 'vitest';
import { FakeElement } from './fakeDom.ts';

/** fakeDom's element with what a page of the menu asks beyond it: ids, attributes, simple selectors, a place in the page, the focus, windows. */
export class El extends FakeElement {
  id = '';
  open = false;
  tabIndex = 0;
  style: Record<string, unknown> = { setProperty: (k: string, v: string) => (this.style[k] = v) };
  private attrs = new Map<string, string>();
  setAttribute(k: string, v: string): void {
    this.attrs.set(k, v);
  }
  getAttribute(k: string): string | null {
    return this.attrs.get(k) ?? null;
  }
  hasAttribute(k: string): boolean {
    return this.attrs.has(k);
  }
  removeAttribute(k: string): void {
    this.attrs.delete(k);
  }
  querySelectorAll(s: string): El[] {
    return (this.all() as El[]).filter((e) => (s[0] === '.' ? e.classList.contains(s.slice(1)) : s[0] === '#' ? e.id === s.slice(1) : e.tagName === s));
  }
  override querySelector(s = ''): El | null {
    return this.querySelectorAll(s)[0] ?? null;
  }
  contains(e: unknown): boolean {
    return e === this || this.all().includes(e as El);
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 640, height: 360 };
  }
  prepend(e: El): void {
    e.parent = this;
    this.children.unshift(e);
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  get isConnected(): boolean {
    return this.parent ? this.parent.children.includes(this) && (this.parent as El).isConnected : this === body;
  }
  focus(): void {
    if (page.activeElement === this) return;
    page.activeElement = this;
    this.dispatch('focus');
  }
  select(): void {}
  showModal(): void {
    this.open = true;
  }
  close(): void {
    if (!this.open) return;
    this.open = false;
    this.dispatch('close');
  }
}

export const body: El = new El('div');
/** The window, and its question whether it is as narrow as a phone held upright: who listens to them can be counted. */
export const win = new EventTarget();
export const media = new EventTarget();
/** Every element made, also those not in the page (yet). */
export const made: El[] = [];
/** The document: what is asked of it, and where the focus is. */
export const page = {
  createElement: (t: string) => (made.push(new El(t)), made.at(-1)!),
  createElementNS: (_: string, t: string) => new El(t),
  getElementById: () => null,
  querySelector: () => null,
  body,
  activeElement: null as El | null,
};

/** In a browser's place, before the menu's own code is loaded. */
export function pageDom(): void {
  const none = () => undefined;
  vi.stubGlobal('document', page);
  vi.stubGlobal('HTMLElement', El);
  vi.stubGlobal('window', win);
  vi.stubGlobal('addEventListener', win.addEventListener.bind(win));
  vi.stubGlobal('removeEventListener', win.removeEventListener.bind(win));
  vi.stubGlobal('innerHeight', 900);
  vi.stubGlobal('requestAnimationFrame', none);
  vi.stubGlobal('matchMedia', () => media);
  vi.stubGlobal('ResizeObserver', class {
    observe = none;
  });
}
