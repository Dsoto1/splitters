/** While the list of players is up, the death card and your own big line step aside, and come back as it closes: by one rule of the page, whichever view's they are. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

it('the open list hides the death card and "Out until the next round", and nothing says so once it is shut', () => {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((r) => [r[1]!.trim(), r[2]!.trim()] as const);
  expect(rules.filter(([sel]) => sel.includes('.sb-up') && sel.includes('#death-recap'))).toEqual([[':root:has(#hud.sb-up) :is(#banner.own, #death-recap)', 'visibility: hidden;']]);
});
