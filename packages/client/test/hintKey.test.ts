import { describe, expect, it, vi } from 'vitest';

describe('hintKey', () => {
  it('shows the key with the keyboard and mouse, the controller button after a controller', async () => {
    let mode = 'kbm';
    let model: string | null = null;
    vi.doMock('../src/inputMode.ts', () => ({ hintMode: () => mode, hintPadId: () => model }));
    const { hintDevice, hintKey, ownKey } = await import('../src/game/keyBindings.ts');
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
    // What had a button but no name for it.
    expect(['bigMap', 'weaponWheel', 'quickMessage', 'leanLeft', 'joinGame', 'forward'].map((a) => hintKey(a))).toEqual(['View', 'Hold Y', 'D-pad up', 'LT + D-pad left', 'Menu', 'stick forward']);
    // In the words of the controller in hand.
    model = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
    expect([hintKey('use'), hintKey('dodge'), ownKey('reload'), hintKey('joinGame')]).toEqual(['R1', 'L2 + Circle', 'Square', 'Options']);
    expect(hintDevice()).toBe('pad playstation');
    mode = 'kbm';
    expect(hintKey('use')).toBe('F');
    vi.doUnmock('../src/inputMode.ts');
  });

  it('a touch screen: its own buttons in the readouts, and nothing where it has none', async () => {
    vi.resetModules();
    vi.doMock('../src/touchDevice.ts', () => ({ isTouchDevice: () => true }));
    const { ownKey } = await import('../src/game/keyBindings.ts');
    expect(['aim', 'altFire', 'fireMode', 'reload'].map(ownKey)).toEqual(['Aim', '', '', 'Reload']);
    vi.doUnmock('../src/touchDevice.ts');
  });

  it('a touch screen: the prompts name its own buttons while a finger was used last; a keyboard, a mouse or a controller takes them over at once', async () => {
    vi.resetModules();
    vi.doMock('../src/touchDevice.ts', () => ({ isTouchDevice: () => touch }));
    let touch = true;
    const page = new EventTarget();
    const pad = { connected: true, mapping: 'standard', index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
    let frame = () => {};
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    vi.stubGlobal('window', page);
    vi.stubGlobal('document', { documentElement: { dataset: {} } });
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => void (frame = f));
    const { installInputMode } = await import('../src/inputMode.ts');
    const { hintKey, ownKey } = await import('../src/game/keyBindings.ts');
    installInputMode();
    const on = (type: string, more: object = {}, target?: object) => {
      const e = Object.assign(new Event(type), more);
      if (target) Object.defineProperty(e, 'target', { value: target });
      page.dispatchEvent(e);
    };
    const tap = () => (on('pointerdown', { pointerType: 'touch' }), on('mousedown'));
    const shown = () => ['use', 'jump', 'reload'].map((a) => hintKey(a));
    const buttons = ['Use', 'Jump', 'Reload'];
    const keys = ['F', 'Space', 'R'];
    // Before anything is touched, and after a tap (whose own late mousedown is no mouse).
    expect(shown()).toEqual(buttons);
    tap();
    expect(shown()).toEqual(buttons);
    // No button on the screen for it: the key.
    expect([hintKey('lastWeapon'), ownKey('lastWeapon')]).toEqual(['X', '']);
    // A keyboard on a tablet, its mouse, its trackpad; then the glass again.
    for (const by of [() => on('keydown', { key: 'f' }), () => on('pointerdown', { pointerType: 'mouse' }), () => on('wheel')]) {
      by();
      expect(shown()).toEqual(keys);
      expect(ownKey('reload')).toBe('R');
      tap();
      expect(shown()).toEqual(buttons);
    }
    // Typing a chat line on the screen's own keyboard isn't playing with keys.
    on('keydown', { key: 'a' }, { matches: () => true });
    expect(shown()).toEqual(buttons);
    // A controller, and the glass after it (the on-screen controls hold the tap's mousedown back).
    pad.buttons[5] = { pressed: true };
    frame();
    pad.buttons[5] = { pressed: false };
    frame();
    expect(shown()).toEqual(['RB', 'A', 'X']);
    on('pointerdown', { pointerType: 'touch' });
    expect(shown()).toEqual(buttons);
    // A laptop with a touch screen has no buttons on it: its keys, whatever was touched.
    touch = false;
    expect(shown()).toEqual(keys);
    vi.unstubAllGlobals();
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
