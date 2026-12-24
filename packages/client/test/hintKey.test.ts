import { describe, expect, it, vi } from 'vitest';

describe('hintKey', () => {
  it('shows the key with the keyboard and mouse, the controller button after a controller', async () => {
    let mode = 'kbm';
    vi.doMock('../src/inputMode.ts', () => ({ hintMode: () => mode }));
    const { hintKey, ownKey } = await import('../src/game/keyBindings.ts');
    expect(hintKey('use')).toBe('F');
    expect(ownKey('fireMode')).toBe('U');
    mode = 'pad';
    expect(hintKey('use')).toBe('RB');
    expect(hintKey('jump')).toBe('A');
    // No button for it: the key.
    expect(hintKey('lastWeapon')).toBe('X');
    // The weapon panel's readouts: no key a controller can't press.
    expect(ownKey('lastWeapon')).toBe('');
    expect([ownKey('altFire'), ownKey('fireMode')]).toEqual(['LT + D-pad down', 'Hold R3']);
    expect(ownKey('reload')).toBe('X');
    vi.doUnmock('../src/inputMode.ts');
  });

  it('a touch screen: its own buttons in the readouts, and nothing where it has none', async () => {
    vi.resetModules();
    vi.doMock('../src/touchDevice.ts', () => ({ isTouchDevice: () => true }));
    const { ownKey } = await import('../src/game/keyBindings.ts');
    expect(['aim', 'altFire', 'fireMode', 'reload'].map(ownKey)).toEqual(['Aim', '', '', 'Reload']);
    vi.doUnmock('../src/touchDevice.ts');
  });

  it('goes by the first player\'s own device: another player\'s controller does not turn their hints into buttons', async () => {
    vi.resetModules();
    const { hintModeFor, hintMode, setFirstPad } = await import('../src/inputMode.ts');
    // A controller was used last. One player (or a first player with a controller of their own): its buttons.
    expect(hintModeFor('pad', 'first')).toBe('pad');
    expect(hintModeFor('pad', 0)).toBe('pad');
    expect(hintModeFor('kbm', 0)).toBe('kbm');
    // Split screen with the keyboard and mouse theirs and the controllers the others': their keys, whoever pressed last.
    expect(hintModeFor('pad', 'none')).toBe('kbm');
    // (The session says whose pad is whose as the others sit down, and gives it back as they go.)
    setFirstPad('none');
    expect(hintMode()).toBe('kbm');
    setFirstPad('first');
    expect(hintMode()).toBe('kbm');
  });
});
