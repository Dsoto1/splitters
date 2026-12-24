import { afterEach, describe, expect, it, vi } from 'vitest';

// The result card without a network: a weapon's picture that couldn't load was the browser's broken-picture frame,
// while a character's gave way to its letter (docs/ancient-suns/2026-12-24-one-mission.md).

/** The little of a page the pictures need: elements that hold others, and pictures the test lets fail. */
class El extends EventTarget {
  children: El[] = [];
  parent: El | null = null;
  className = '';
  text = '';
  src = '';
  alt = '';
  classes = new Set<string>();
  classList = { add: (c: string) => void this.classes.add(c), remove: (c: string) => void this.classes.delete(c) };
  constructor(readonly tag: string) {
    super();
  }
  get firstChild(): El | string | null {
    return this.children[0] ?? (this.text || null);
  }
  set textContent(t: string) {
    this.children = [];
    this.text = t;
  }
  append(...e: El[]): void {
    for (const c of e) (this.children.push(c), (c.parent = this));
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  setAttribute(): void {}
}
vi.stubGlobal('document', { createElement: (t: string) => new El(t) });
const icon = vi.hoisted(() => ({ make: (() => null) as () => unknown }));
vi.mock('../src/frontend/weaponIcons.ts', () => ({ weaponIcon: () => icon.make() }));
vi.mock('../src/frontend/modeIcons.ts', () => ({ modeIcon: () => new El('svg') }));
const { unlockPicture } = await import('../src/game/unlockPicture.ts');
const picture = (kind: 'weapon' | 'character', id: string, portrait?: () => Promise<string>) => unlockPicture(kind, id, portrait) as unknown as El;

afterEach(() => void (icon.make = () => null));

describe("an unlock's picture that doesn't load", () => {
  it("a weapon's: its letter, no broken picture", () => {
    icon.make = () => new El('img');
    const box = picture('weapon', 'core.shotgun');
    expect([box.children.length, box.text]).toEqual([1, '']);
    box.children[0]!.dispatchEvent(new Event('error'));
    expect([box.children.length, box.text, box.classes.has('none')]).toEqual([0, 'W', true]);
  });

  it("a weapon's that loads stays", () => {
    icon.make = () => new El('img');
    const box = picture('weapon', 'core.shotgun');
    box.children[0]!.dispatchEvent(new Event('load'));
    expect([box.children.length, box.text, box.classes.has('none')]).toEqual([1, '', false]);
  });

  it("a character's: its letter, as before", () => {
    const box = picture('character', 'core.usgrunt');
    box.children[0]!.dispatchEvent(new Event('error'));
    expect([box.children.length, box.text]).toEqual([0, 'C']);
  });
});
