// PERF-GATE-DEAD: the perf runs kept their player alive by refilling health every 50 ms, so one hit of 100 or more still
// killed, and what the gates counted next was the killer's view.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** What a script runs in the match to keep its player alive (the scripts start a browser when loaded, so it is read). */
const god = (file) => {
  const src = /^const GOD = `([^`]+)`;$/m.exec(readFileSync(new URL(`../../perf/${file}`, import.meta.url), 'utf8'))[1];
  return new Function(`return ${src}`)();
};
const fighter = (kind) => ({ kind, health: 100, invulnerable: false });

afterEach(() => {
  vi.useRealTimers();
  delete globalThis.__god;
});

describe('the player a perf run measures', () => {
  for (const file of ['perf96.mjs', 'host96.mjs'])
    it(`${file}: nothing hurts them, from the first moment and after they come back; bots are hurt as ever`, () => {
      vi.useFakeTimers();
      const me = fighter('human');
      const bot = fighter('bot');
      expect(god(file)({ combatants: () => [me, bot] }, me)).toBe(2);
      expect(me.invulnerable).toBe(true);
      Object.assign(me, { health: 40, invulnerable: false });
      vi.advanceTimersByTime(50);
      expect(me).toMatchObject({ health: 100, invulnerable: true });
      expect(bot).toEqual(fighter('bot'));
    });
});
