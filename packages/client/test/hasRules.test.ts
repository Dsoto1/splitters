/**
 * The page's rules that ask "does the HUD hold …" (`:has()`). One that then reaches for other parts of the page makes
 * the browser look over 200 elements again for every text put in or taken out anywhere (1.5 ms and more, 170 times a
 * minute in a large match: the kill feed, a power-up's seconds). Those go by a class on #hud instead.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** Every selector in the sheet, a list taken apart at its own commas (not at those inside brackets). */
const selectors = [...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => {
  const out = [''];
  let depth = 0;
  for (const c of m[1]!) {
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (c === ',' && depth === 0) out.push('');
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim()).filter((s) => !s.startsWith('@'));
});

describe('what the HUD\'s state decides elsewhere', () => {
  it('reads the sheet', () => {
    expect(selectors.length).toBeGreaterThan(2000);
    expect(selectors).toContain('#hud.msg-up #chat:not(.open)');
  });

  it('nothing asks the whole page what the HUD holds', () => {
    expect(selectors.filter((s) => /^(:root|html|body)[^\s>~+]*:has\(.*#hud/.test(s))).toEqual([]);
  });

  it('no rule that asks the HUD reaches the kill feed, the chat or the score by it', () => {
    expect(selectors.filter((s) => /^#hud\S*:has\(/.test(s) && !/:has\(~ #pause/.test(s) && /\s#(feed|chat|scorebar|message)\b/.test(s.replace(/:has\((?:[^()]|\([^()]*\))*\)/g, '')))).toEqual([]);
  });
});
