import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

// (The ring itself: menuDesign.css, looked at by the flow `firstlaunch`.)
it("a touch screen's page is marked as gone through by keys with the first Tab or arrow, not by what the keyboard on the screen sends", async () => {
  vi.resetModules();
  const page = new EventTarget();
  const root = { dataset: {} as Record<string, string> };
  vi.stubGlobal('navigator', { getGamepads: () => [] });
  vi.stubGlobal('window', page);
  vi.stubGlobal('document', { documentElement: root });
  const { installInputMode } = await import('../src/inputMode.ts');
  installInputMode();
  const press = (key?: string) => page.dispatchEvent(Object.assign(new Event('keydown'), key === undefined ? {} : { key }));
  for (const key of ['a', 'Unidentified', 'Enter', 'Backspace', undefined]) press(key);
  expect(root.dataset).toEqual({ input: 'kbm' });
  press('ArrowDown');
  expect(root.dataset).toEqual({ input: 'kbm', keys: '' });
});
