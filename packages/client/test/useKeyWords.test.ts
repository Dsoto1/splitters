// USE-KEY-WORDS (2026-12-24): doors, buttons, vehicles, hostages and ziplines are used with F since 2026-11-23, when E became
// "lean right" (keyBindings.ts). MapMaker's cards still told map makers that players press E.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultBindings, keyFor, setKey } from '../src/game/keyBindings.ts';

const ROOT = join(import.meta.dirname, '../../..');
const inside = (dir: string, end: string): string[] => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(end)).map((f) => `${dir}/${f}`);
/** A file's text without its comments. */
const words = (file: string): string => readFileSync(join(ROOT, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const NAMES_E = /\b(?:[Pp]ress(?:es|ing|ed)?|[Tt]ap|[Hh]old(?:ing)?|[Hh]it|[Ww]ith|or) E\b|\bE to [a-z]/;

describe('the key players use things with, as MapMaker tells it', () => {
  it('is the one the game listens to: F, or what it was changed to', () => {
    expect(keyFor('use', defaultBindings())).toBe('F');
    expect(keyFor('use', setKey(defaultBindings(), 'use', 0, 'KeyJ'))).toBe('J');
    expect(keyFor('leanRight', defaultBindings())).toBe('E');
  });

  it.each([...inside('packages/client/src/editor', '.ts'), ...inside('packages/shared/src/editor', '.ts'), ...inside('content/vehicles', '.json'), 'packages/shared/src/content/mounts.generated.ts'])('%s names no key of its own for it', (file) => {
    const said = words(file).split('\n').filter((l) => NAMES_E.test(l)).map((l) => l.trim().slice(0, 160));
    expect(said).toEqual([]);
  });
});
