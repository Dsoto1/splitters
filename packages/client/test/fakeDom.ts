import { vi } from 'vitest';

/**
 * A small stand-in DOM for panels built from plain elements (MapMaker's Logic panel): elements with children, text,
 * classes, data, values and listeners; `click()` does nothing on a disabled button, as in a browser. Enough to drive a
 * panel by its buttons in a unit test without a browser.
 */
export class FakeElement {
  children: FakeElement[] = [];
  parent: FakeElement | null = null;
  className = '';
  dataset: Record<string, string> = {};
  title = '';
  hidden = false;
  disabled = false;
  value = '';
  type = '';
  checked = false;
  placeholder = '';
  scrollTop = 0;
  selected = false;
  private text = '';
  private listeners = new Map<string, ((e: unknown) => void)[]>();
  constructor(readonly tagName: string) {}

  get textContent(): string {
    return this.text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(t: string) {
    this.children = [];
    this.text = t;
  }
  set innerHTML(t: string) {
    this.textContent = t.replace(/<[^>]*>/g, '');
  }
  get classList() {
    const list = () => this.className.split(/\s+/).filter(Boolean);
    return {
      add: (...c: string[]) => void (this.className = [...new Set([...list(), ...c])].join(' ')),
      remove: (...c: string[]) => void (this.className = list().filter((x) => !c.includes(x)).join(' ')),
      contains: (c: string) => list().includes(c),
      toggle: (c: string, on = !list().includes(c)) => (on ? this.classList.add(c) : this.classList.remove(c), on),
    };
  }
  /** A select's options (its children). */
  get options(): FakeElement[] {
    return this.children;
  }
  append(...nodes: (FakeElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        const t = new FakeElement('#text');
        t.text = n;
        n && this.children.push(t);
        continue;
      }
      // (As in a browser: what stood somewhere else moves.)
      if (n.parent) n.parent.children = n.parent.children.filter((c) => c !== n);
      n.parent = this;
      this.children.push(n);
      if (this.tagName === 'select' && n.selected) this.value = n.value;
      if (this.tagName === 'select' && this.children.length === 1 && !this.value) this.value = n.value;
    }
  }
  replaceChildren(...nodes: FakeElement[]): void {
    this.children = [];
    this.text = '';
    this.append(...nodes);
  }
  addEventListener(type: string, fn: (e: unknown) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  dispatch(type: string, e: unknown = {}): void {
    for (const fn of this.listeners.get(type) ?? []) fn(e);
  }
  click(): void {
    if (this.disabled) return;
    this.dispatch('click');
  }
  scrollIntoView(): void {}
  blur(): void {}
  /** Every element under this one, depth first. */
  all(): FakeElement[] {
    return this.children.flatMap((c) => [c, ...c.all()]);
  }
  querySelector(): FakeElement | null {
    return null;
  }
}

/** Install the stand-in `document` (with `#ed-logic`) and `Option`; returns the panel's root. */
export function installFakeDom(rootId = 'ed-logic'): FakeElement {
  const root = Object.assign(new FakeElement('div'), { querySelectorAll: () => [] });
  vi.stubGlobal('document', {
    getElementById: (id: string) => (id === rootId ? root : null),
    createElement: (tag: string) => new FakeElement(tag),
    activeElement: null,
  });
  // (Nothing has the focus here: what a field is, is only asked.)
  for (const name of ['HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement']) vi.stubGlobal(name, class {});
  vi.stubGlobal(
    'Option',
    class extends FakeElement {
      constructor(label: string, value: string, _def: boolean, selected: boolean) {
        super('option');
        this.textContent = label;
        this.value = value;
        this.selected = selected;
      }
    },
  );
  return root;
}
