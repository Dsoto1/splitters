/**
 * The pause menu's dimming (PAUSE-EASE; docs/LOOK.md, "Reduce flashing"): with the setting on it comes and goes over a
 * moment on a layer of its own, `#pause-dim`, which follows `#pause` by style alone. Read from the page itself; the
 * browser moment is `pausefade` (e2e, flashing14).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const rule = (selector: string) => {
  const found = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((r) => r[1]!.trim() === selector).map((r) => r[2]!);
  expect(found, selector).toHaveLength(1);
  return found[0]!;
};
const SHUT = 'html.calm #pause-dim';
const OPEN = 'html.calm #pause-dim:has(~ #pause:not([hidden]))';
const seconds = (body: string) => Number(/transition: opacity ([\d.]+)s cubic-bezier/.exec(body)?.[1]);

describe('the pause menu\'s dimming', () => {
  it('with Reduce flashing on comes over 0.4 s and goes over 0.5 s, shown until it has gone', () => {
    expect(seconds(rule(OPEN))).toBeGreaterThanOrEqual(0.4);
    expect(seconds(rule(SHUT))).toBeGreaterThanOrEqual(0.5);
    expect(rule(SHUT)).toContain(`visibility 0s ${seconds(rule(SHUT))}s`);
    expect(rule(SHUT)).toMatch(/opacity: 0; visibility: hidden/);
  });

  it('takes no click, and lies under the HUD as it goes', () => {
    expect(rule(SHUT)).toContain('pointer-events: none');
    expect(rule(SHUT)).not.toContain('z-index');
    const at = (id: string) => html.indexOf(`id="${id}"`);
    expect(at('view')).toBeGreaterThan(0);
    expect([at('pause-dim') > at('view'), at('hud') > at('pause-dim'), at('pause') > at('hud')]).toEqual([true, true, true]);
    // (The rule that puts it away with the match looks at the element right after it.)
    expect(html).toMatch(/<div id="pause-dim"[^>]*><\/div>\s*<div id="hud"/);
  });

  it('lies over the whole HUD while the menu is up, the chat and the captions with it', () => {
    expect(rule(OPEN)).toContain('z-index: 4');
    expect(rule('html.calm #hud:has(~ #pause:not([hidden])) :is(#chat, #captions)')).toContain('z-index: 3');
  });

  it('is gone at once with the match', () => {
    expect(rule('html.calm #pause-dim:has(+ #hud[hidden])')).toContain('display: none');
  });

  it('with it off, or in a browser that does not know :has, is as it always was', () => {
    expect(rule('#pause-dim').trim()).toBe('display: none;');
    expect(rule('#pause')).toContain('background: radial-gradient(circle at 50% 50%, rgba(11, 15, 26, 0.55), rgba(11, 15, 26, 0.85))');
    expect(css.indexOf('html.calm #pause {')).toBeGreaterThan(css.indexOf('@supports selector(:has(*))'));
  });
});
