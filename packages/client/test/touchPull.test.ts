import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

/**
 * A finger pulled to the right on a phone was the browser's own way back, off the game: over a page's title, over the maps, over the
 * line of modes at its start. <html> refuses it (the browser asks <html>, no longer <body>), as long as the pull gets there: a box
 * with an overscroll-behavior of its own sideways, `contain` or `none`, ends it before, and Chrome 159 then goes back all the same
 * (measured on ten boxes of the menus). So a box may hold a pull up and down only. The flow `mobilemenus` pulls in a browser.
 */
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src');
const sheets = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sheets(p) : p.endsWith('.css') ? [p] : [];
  });

it('on a touch screen the page refuses a finger’s pull, and no box inside it takes one sideways', () => {
  const taken: string[] = [];
  for (const f of sheets(SRC)) {
    const css = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, of, rule] of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      for (const [, side, value] of rule!.matchAll(/overscroll-behavior(-x|-inline)?\s*:\s*([^;]+)/g)) {
        if (side || value!.trim().split(/\s+/)[0] !== 'auto') taken.push(`${relative(SRC, f)}: ${of!.trim()} { ${value!.trim()} }`);
      }
    }
  }
  expect(taken).toEqual(['style.css: html.touch, html.touch body { none }']);
});
