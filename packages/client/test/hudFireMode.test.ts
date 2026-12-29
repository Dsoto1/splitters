import { describe, expect, it, vi } from 'vitest';
import { Hud } from '../src/game/hud.ts';

/** Two and four players' small rounds panel hides the gun's name and fire mode but for a moment after either changes. */
function rounds(compact: boolean) {
  const list = () => {
    const on = new Set<string>();
    return { on, add: (c: string) => on.add(c), remove: (c: string) => on.delete(c) };
  };
  const box = { classList: list() };
  const el = { innerHTML: '', offsetWidth: 0, classList: list() };
  const hud = Object.create(Hud.prototype, {
    compact: { value: compact },
    $: { value: () => box },
    fireModeEl: { value: el },
    lastFireMode: { value: '', writable: true },
    namedTimer: { value: 0, writable: true },
  }) as Hud;
  return { hud, named: () => box.classList.on.has('named'), el };
}
const auto = { label: 'Auto', mode: 'auto', burst: null };
const single = { label: 'Single', mode: 'semi', burst: null };

describe('a switched fire mode', () => {
  it('two and four players: shown with the gun\'s name for two seconds, and only when it was a switch', () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
    const { hud, named, el } = rounds(true);
    hud.setFireMode(auto);
    expect(named()).toBe(false);
    hud.setFireMode(single);
    expect(named()).toBe(true);
    expect(el.innerHTML).toContain('Single');
    vi.advanceTimersByTime(1500);
    hud.setFireMode(auto);
    vi.advanceTimersByTime(1500);
    expect(named()).toBe(true);
    vi.advanceTimersByTime(600);
    expect(named()).toBe(false);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('one and three players: nothing opens, the mode always stands there', () => {
    const { hud, named } = rounds(false);
    hud.setFireMode(auto);
    hud.setFireMode(single);
    expect(named()).toBe(false);
  });
});
