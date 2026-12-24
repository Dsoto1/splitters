import { describe, expect, it } from 'vitest';
import { Hud } from '../src/game/hud.ts';

/** The weapon panel's fire mode with the key it names (`Hud.keyOf`; U, a rebound key, or nothing on a controller). */
describe('the fire mode\'s key', () => {
  it('is named, but not to a player whose controller has no button for it; a change of device shows at once', () => {
    let key = 'U';
    const on = new Set<string>();
    const el = { innerHTML: '', offsetWidth: 0, classList: { add: (c: string) => on.add(c), remove: (c: string) => on.delete(c) } };
    const hud = Object.create(Hud.prototype, { fireModeEl: { value: el }, lastFireMode: { value: '', writable: true }, keyOf: { value: () => key } }) as Hud;
    const auto = { label: 'Auto', mode: 'auto', burst: null };
    hud.setFireMode(auto);
    expect(el.innerHTML).toContain('<kbd>U</kbd>');
    key = '';
    hud.setFireMode(auto);
    expect(el.innerHTML).toContain('Auto');
    expect(el.innerHTML).not.toContain('kbd');
    // The key changed, not the mode: no nudge.
    expect(on.has('switched')).toBe(false);
  });
});
