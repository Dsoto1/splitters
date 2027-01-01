import { expect, it } from 'vitest';
import { Hud } from '../src/game/hud.ts';

/** The prompt's line (hud.ts setPrompt): the Use key in front of what Use does, and none before a line that names its own buttons. */
it('a plain line has no key cap in front: gliding is not done with Use', () => {
  const prompt = { innerHTML: '', classList: { toggle() {} } };
  const hud = Object.assign(Object.create(Hud.prototype) as object, { prompt, lastPrompt: '', useKey: () => 'F' }) as unknown as Hud;
  hud.setPrompt('Drive the Gun Buggy');
  expect(prompt.innerHTML).toBe('<kbd>F</kbd>Drive the Gun Buggy');
  hud.setPrompt('Gliding: Pad up faster, Pad down slower, crouch to let go', false, undefined, true);
  expect(prompt.innerHTML).toBe('Gliding: Pad up faster, Pad down slower, crouch to let go');
});
