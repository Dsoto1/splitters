import { afterEach, describe, expect, it, vi } from 'vitest';
import { doorPartsRows } from '../src/editor/doorCard.ts';
import { FakeElement, installFakeDom } from './fakeDom.ts';

/** A browser's `<details>`: its summary's click opens it at once, but its `toggle` event only comes later (here: never). */
function press(card: FakeElement): void {
  const box = card as FakeElement & { open: boolean };
  box.children[0]!.click();
  box.open = !box.open;
}
const card = () => doorPartsRows({ style: 'dorm' }, 0, () => undefined) as unknown as FakeElement & { open: boolean };

describe('the parts of a door on its card', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('stay open when the card is drawn again before the browser has told of the opening', () => {
    installFakeDom();
    vi.stubGlobal('document', { createElement: (tag: string) => Object.assign(new FakeElement(tag), { style: {} }) });
    const first = card();
    expect(first.open).toBeFalsy();
    press(first);
    const second = card();
    expect(second.open).toBe(true);
    press(second);
    expect(card().open).toBeFalsy();
  });
});
