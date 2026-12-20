import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * M01 (docs/perf/2026-12-20-m01-recap-retention.md): match code loads a chunk that brings its own stylesheet only
 * through game/lazyChunks.ts. Vite's preload helper leaves listeners on the stylesheet's <link> for the page's life,
 * and their scope holds the loader; an `import()` written inside a session's method made that loader there, and the
 * first session to load the chunk (its view, its disposed scene) stayed reachable from the page's head. The e2e flow
 * `sceneretention` shows the release in a browser; this keeps a new inline import of such a chunk out of match code.
 */
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src');
const GAME = join(SRC, 'game');

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });

/** `import('…')` calls run at runtime (not `typeof import(…)` or `: import(…).T` types), with their targets. */
export const runtimeImports = (text: string): string[] => {
  const out: string[] = [];
  const re = /import\(\s*'([^']+)'\s*\)/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const before = text.slice(Math.max(0, m.index - 12), m.index);
    if (/typeof\s*$|[:<|]\s*$/.test(before)) continue;
    out.push(m[1]!);
  }
  return out;
};

/** A module that imports a stylesheet itself. */
const bringsCss = (from: string, spec: string): boolean => {
  const target = resolve(dirname(from), spec);
  try {
    return /^import\s+'[^']+\.css';/m.test(readFileSync(target, 'utf8'));
  } catch {
    return false;
  }
};

describe('lazy chunks with a stylesheet (M01)', () => {
  it('reads runtime imports, not types', () => {
    const text = [
      "const a = await import('./a.ts');",
      "void import('./b.ts').then(f);",
      "let c: import('./c.ts').C | null = null;",
      "type D = typeof import('./d.ts');",
      'const e = async (): Promise<' + "import('./e.ts').E> => x;",
    ].join('\n');
    expect(runtimeImports(text)).toEqual(['./a.ts', './b.ts']);
  });

  it('match code loads them only through lazyChunks.ts', () => {
    const inline: string[] = [];
    for (const f of files(GAME)) {
      if (f.endsWith('lazyChunks.ts')) continue;
      for (const spec of runtimeImports(readFileSync(f, 'utf8'))) if (bringsCss(f, spec)) inline.push(`${f.slice(SRC.length + 1)} → ${spec}`);
    }
    expect(inline).toEqual([]);
  });

  it('lazyChunks.ts loads the death recap, the range picker and the Loadout panel, each bringing its stylesheet', () => {
    const f = join(GAME, 'lazyChunks.ts');
    const specs = runtimeImports(readFileSync(f, 'utf8'));
    expect(specs).toEqual(['./deathRecap.ts', './rangePicker.ts', '../frontend/gunsmithPanel.ts']);
    for (const s of specs) expect(bringsCss(f, s)).toBe(true);
  });

  it("each loader names its own chunk for the stylesheet retry (M01-css-retry): the module's file name", () => {
    const text = readFileSync(join(GAME, 'lazyChunks.ts'), 'utf8');
    const calls = [...text.matchAll(/afterStyles\('([^']+)', \(\) => import\('([^']+)'\)/g)];
    expect(calls.length).toBeGreaterThanOrEqual(3);
    for (const [, chunk, spec] of calls) expect(spec!.split('/').pop()!.replace(/\.ts$/, '')).toBe(chunk);
  });
});
