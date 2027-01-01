import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

/** A bracket too many in a stylesheet: the browser says nothing and leaves out the next rule (collection.css, 27 December 2026 to 1 January 2027: the picture standing in for a painting). */
function brackets(css: string): string | null {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/"[^"\n]*"|'[^'\n]*'/g, '');
  let open = 0;
  let line = 1;
  for (const c of bare) {
    if (c === '\n') line++;
    else if (c === '{') open++;
    else if (c === '}' && --open < 0) return `a } too many on line ${line}`;
  }
  return open ? `${open} { left open` : null;
}

it('every stylesheet closes each bracket it opens, and no more', () => {
  const src = fileURLToPath(new URL('../src/', import.meta.url));
  const sheets = readdirSync(src, { recursive: true }).map(String).filter((f) => f.endsWith('.css'));
  expect(sheets.length).toBeGreaterThan(5);
  expect(sheets.map((f) => [f, brackets(readFileSync(src + f, 'utf8'))]).filter(([, wrong]) => wrong)).toEqual([]);
  expect([brackets('a { b: "}"; } /* } */'), brackets('a {\n}\n}'), brackets('@media x { a { }')]).toEqual([null, 'a } too many on line 3', '1 { left open']);
});
