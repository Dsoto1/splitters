/** While the list of players is up, the death card and your own big line step aside, and come back as it closes: by one rule of the page, whichever view's they are. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

it('the open list hides the death card and "Out until the next round", and nothing says so once it is shut', () => {
  // (The list is the first view's; the other players' views come after it in the page.)
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((r) => [r[1]!.trim(), r[2]!.trim()] as const);
  expect(rules.filter(([sel]) => sel.includes('.sb-up') && sel.includes('#death-recap'))).toEqual([[':root #hud.sb-up :is(#banner.own, #death-recap), :root #hud.sb-up ~ #hud :is(#banner.own, #death-recap)', 'visibility: hidden;']]);
});
