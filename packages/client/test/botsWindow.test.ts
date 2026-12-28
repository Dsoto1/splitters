import { beforeEach, describe, expect, it, vi } from 'vitest';
import { body, El, page, pageDom } from './pageDom.ts';

/**
 * The Bots window (frontend/botManager.ts) keeps the keys: whatever is pressed in it, the focus stays in the window. Lost to the page, Esc left Match Setup with the window still standing over the next
 * screen, and Enter started the match behind it.
 */

pageDom();
const frame = globalThis.requestAnimationFrame;
let held: El | null = null;
// (As a browser has it: what isn't in the page, or is dead, can't take the focus, and what leaves the page loses it.)
Object.defineProperty(page, 'activeElement', { get: () => (held?.isConnected && !held.disabled ? held : body), set: (e: El | null) => (held = e) });
vi.spyOn(El.prototype, 'focus').mockImplementation(function (this: El) {
  if (this.isConnected && !this.disabled) held = this;
});
page.getElementById = ((id: string) => body.querySelector(`#${id}`)) as typeof page.getElementById;
vi.stubGlobal('Option', function (text = '', value = text) {
  return Object.assign(new El('option'), { textContent: text, value });
});
const saved = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) });
const { botManager, saveBotSet } = await import('../src/frontend/botManager.ts');

const PRESET = { id: 'two', name: 'Two', description: '', fill: 'random', entries: [{ name: 'Ann' }, { name: 'Bo' }] };
const $ = (id: string) => body.querySelector(`#${id}`)!;
let root: El;
const closed = vi.fn();
const press = (id: string) => {
  $(id).focus();
  $(id).click();
};
const open = (set: unknown = null) => {
  root = botManager({ set, teams: [], presets: [PRESET], applyLabel: 'Use these bots', onApply: vi.fn(), onClose: closed } as unknown as Parameters<typeof botManager>[0]) as unknown as El;
  body.append(root);
};

describe('the Bots window keeps the focus', () => {
  beforeEach(() => {
    body.replaceChildren();
    saved.clear();
    closed.mockClear();
  });

  it('on a press on its empty ground: the window itself can hold it', () => {
    open();
    expect(root.tabIndex).toBe(-1);
    root.focus();
    root.dispatch('keydown', { key: 'Escape', target: root, stopPropagation: vi.fn(), preventDefault: vi.fn() });
    expect(closed).toHaveBeenCalledTimes(1);
    expect(root.isConnected).toBe(false);
  });

  it('on what was pressed before its first picture: Add bot takes the keys only if nothing in the window has them', () => {
    const next: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => next.push(f));
    try {
      open();
      $('bm-from').focus();
      for (const f of next.splice(0)) f();
      expect((page.activeElement as El | null)?.id).toBe('bm-from');
      root.remove();
      open();
      for (const f of next.splice(0)) f();
      expect((page.activeElement as El | null)?.id).toBe('bm-add');
    } finally {
      vi.stubGlobal('requestAnimationFrame', frame);
    }
  });

  it('on the set started from, which draws the window again', () => {
    open();
    $('bm-from').focus();
    $('bm-from').value = 'p:two';
    $('bm-from').dispatch('change');
    expect(body.querySelectorAll('.bm-name').length).toBe(2);
    expect((page.activeElement as El | null)?.id).toBe('bm-from');
    expect(root.contains(page.activeElement)).toBe(true);
  });

  it('on Add bot once the list is cleared, and on the window once a saved set is deleted (both buttons go dead)', () => {
    open({ name: 'Mine', fill: 'random', entries: [{ name: 'Ann' }] });
    press('bm-clear');
    expect($('bm-clear').disabled).toBe(true);
    expect((page.activeElement as El | null)?.id).toBe('bm-add');
    root.remove();
    saveBotSet({ name: 'Mine', fill: 'random', entries: [{ name: 'Ann' }] });
    open({ name: 'Mine', fill: 'random', entries: [{ name: 'Ann' }] });
    press('bm-delete');
    expect($('bm-delete').disabled).toBe(true);
    expect(page.activeElement).toBe(root);
  });
});
