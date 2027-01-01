import { vi } from 'vitest';
import { FakeElement } from './fakeDom.ts';

/** Where an element lies: nowhere in particular, unless a test lays it out. */
const SPOT = { left: 0, top: 0, width: 640, height: 360 };

/** A list of selectors as each one's steps from the outside in. */
const waysOf = (s: string): string[][] => s.split(',').map((w) => w.trim().split(/\s+/));

/** fakeDom's element with what a page of the menu asks beyond it: ids, attributes, simple selectors, a place in the page, the focus, windows. */
export class El extends FakeElement {
  id = '';
  open = false;
  tabIndex = 0;
  style: Record<string, unknown> = { setProperty: (k: string, v: string) => (this.style[k] = v) };
  /** Its place in the window, and in the box it scrolls in: set by a test that moves about by them. */
  spot = SPOT;
  offsetTop = 0;
  offsetHeight = 0;
  clientWidth = 0;
  clientHeight = 0;
  scrollHeight = 0;
  scrollWidth = 0;
  scrollLeft = 0;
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
  /** A list of selectors, each of tags, classes, ids, attributes (with a value or without) and `:disabled` (or `:not()` them), inside one another (`button, .c-acts button, dialog[open] .d-scroll`). */
  querySelectorAll(s: string): El[] {
    const ways = waysOf(s);
    // (Not the bare text among the children: that is no element.)
    return this.all().filter((e): e is El => e instanceof El && ways.some((w) => e.at(w)));
  }
  override querySelector(s = ''): El | null {
    return this.querySelectorAll(s)[0] ?? null;
  }
  private at(way: string[]): boolean {
    const [last, nots] = [way.at(-1)!.replace(/:not\([^)]*\)/g, ''), way.at(-1)!.matchAll(/:not\(([^)]*)\)/g)];
    if ([...nots].some((n) => this.at([n[1]!]))) return false;
    const own = last.match(/[.#:]?[\w-]+|\[[\w-]+(="[^"]*")?\]/g) ?? [''];
    if (!own.every((p) => (p === ':disabled' ? this.disabled : p[0] === '.' ? this.classList.contains(p.slice(1)) : p[0] === '#' ? this.id === p.slice(1) : p[0] === '[' ? this.has(p.slice(1, -1)) : this.tagName === p))) return false;
    if (way.length === 1) return true;
    for (let up = this.parentElement; up; up = up.parentElement) if (up.at(way.slice(0, -1))) return true;
    return false;
  }
  private has(attribute: string): boolean {
    const [name, value] = attribute.replaceAll('"', '').split('=') as [string, string?];
    const kept = name.startsWith('data-') ? this.dataset[name.slice(5).replace(/-(\w)/g, (_, c: string) => c.toUpperCase())] : (this.getAttribute(name) ?? undefined);
    if (value !== undefined) return kept === value;
    return kept !== undefined || (this as unknown as Record<string, unknown>)[name] === true;
  }
  closest(s: string): El | null {
    const ways = waysOf(s);
    for (let e: El | null = this; e; e = e.parentElement) if (ways.some((w) => e!.at(w))) return e;
    return null;
  }
  get parentElement(): El | null {
    return this.parent as El | null;
  }
  get firstChild(): El | null {
    return (this.children[0] as El | undefined) ?? null;
  }
  get lastChild(): El | null {
    return (this.children.at(-1) as El | undefined) ?? null;
  }
  get firstElementChild(): El | null {
    return this.children.find((c): c is El => c instanceof El) ?? null;
  }
  get lastElementChild(): El | null {
    return this.children.filter((c): c is El => c instanceof El).at(-1) ?? null;
  }
  get previousElementSibling(): El | null {
    return this.beside(-1);
  }
  get nextElementSibling(): El | null {
    return this.beside(1);
  }
  private beside(by: 1 | -1): El | null {
    const all = this.parentElement?.children ?? [];
    return (all[all.indexOf(this) + by] as El | undefined) ?? null;
  }
  contains(e: unknown): boolean {
    return e === this || this.all().includes(e as El);
  }
  getBoundingClientRect() {
    const { left, top, width, height } = this.spot;
    return { left, top, width, height, right: left + width, bottom: top + height };
  }
  getClientRects() {
    return this.closest('[hidden]') || !this.isConnected ? [] : [this.getBoundingClientRect()];
  }
  /** (A picture: there at once.) */
  decode(): Promise<void> {
    return Promise.resolve();
  }
  prepend(e: El): void {
    e.parent = this;
    this.children.unshift(e);
  }
  after(e: El): void {
    const box = this.parentElement!;
    box.children.splice(box.children.indexOf(this) + 1, 0, e);
    e.parent = box;
  }
  replaceWith(e: El): void {
    this.after(e);
    this.remove();
  }
  insertBefore(e: El, next: El): void {
    e.parent = this;
    this.children.splice(this.children.indexOf(next), 0, e);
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
  override blur(): void {
    if (page.activeElement !== this) return;
    page.activeElement = null;
    this.dispatch('blur');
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
  /** (Style sheets that fail are listened for on it: game/styleRetry.ts.) */
  addEventListener: () => undefined,
};

/** In a browser's place, before the menu's own code is loaded. */
export function pageDom(): void {
  const none = () => undefined;
  vi.stubGlobal('document', page);
  vi.stubGlobal('HTMLElement', El);
  vi.stubGlobal('HTMLButtonElement', { [Symbol.hasInstance]: (e: unknown) => e instanceof El && e.tagName === 'button' });
  vi.stubGlobal('window', win);
  vi.stubGlobal('addEventListener', win.addEventListener.bind(win));
  vi.stubGlobal('removeEventListener', win.removeEventListener.bind(win));
  vi.stubGlobal('innerHeight', 900);
  vi.stubGlobal('getComputedStyle', () => ({ scrollPaddingBottom: 'auto' }));
  vi.stubGlobal('requestAnimationFrame', none);
  vi.stubGlobal('matchMedia', () => media);
  vi.stubGlobal('cancelAnimationFrame', none);
  vi.stubGlobal('ResizeObserver', class {
    observe = none;
    disconnect = none;
  });
}
