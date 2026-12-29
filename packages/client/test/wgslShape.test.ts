import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * WGSL reads `a < b, c > d` as `a` with a list of types behind it (its "template lists"), not as two comparisons, and the
 * whole shader fails: what it draws is missing on WebGPU, and nothing says so on WebGL. This finds such lists the way the
 * language's own rules do (WGSL, 3.9 "Template Lists"), and says which stand behind a name that takes none.
 */
const TAKES = /^(var|vec[234]|mat[234]x[234]|array|ptr|atomic|bitcast|binding_array|texture_\w+)$/;
function falseLists(code: string): string[] {
  const src = code.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ' ');
  const found: string[] = [];
  let open: { name: string; at: number; depth: number }[] = [];
  let depth = 0;
  for (let i = 0; i < src.length; i++) {
    const word = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 80));
    if (word) {
      i += word[0].length;
      const gap = /^\s*/.exec(src.slice(i))![0].length;
      if (src[i + gap] === '<') {
        i += gap;
        if (src[i + 1] === '<' || src[i + 1] === '=') i++;
        else open.push({ name: word[0], at: i, depth });
      } else i--;
      continue;
    }
    const c = src[i]!;
    if (c === '>') {
      const top = open.at(-1);
      if (top?.depth === depth) {
        open.pop();
        if (!TAKES.test(top.name)) found.push(`${top.name} ${src.slice(top.at, i + 1)}`);
      } else if (src[i + 1] === '=') i++;
    } else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') {
      open = open.filter((o) => o.depth < depth);
      depth = Math.max(0, depth - 1);
    } else if (c === '!' && src[i + 1] === '=') i++;
    else if (c === '=' && src[i + 1] === '=') i++;
    else if (c === ';' || c === '{' || c === ':' || c === '=') [open, depth] = [[], 0];
    else if ((c === '&' || c === '|') && src[i + 1] === c) {
      open = open.filter((o) => o.depth < depth);
      i++;
    }
  }
  return found;
}

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
/** Every shader text in the files that write WGSL (and the GLSL beside it: the shape is as unwelcome there). */
function shaders(): { file: string; texts: string[] }[] {
  return (readdirSync(SRC, { recursive: true }) as string[])
    .filter((f) => f.endsWith('.ts'))
    .map((file) => ({ file, src: readFileSync(SRC + file, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '') }))
    .filter(({ src }) => /wgsl/i.test(src))
    .map(({ file, src }) => ({ file, texts: [...src.matchAll(/`(?:[^`\\]|\\[\s\S])*`/g)].map((m) => m[0].slice(1, -1).replace(/\\n/g, '\n').replace(/\$\{[^}]*\}/g, 'x')) }));
}

describe('the WGSL we write ourselves', () => {
  it('the search knows the shape', () => {
    expect(falseLists('if (select(a < b + 2.0, a >= b, b >= 0.0)) { discard; }')).toEqual(['a < b + 2.0, a >']);
    expect(falseLists('if (select((a < b + 2.0), (a >= b), b >= 0.0)) { discard; }')).toEqual([]);
    expect(falseLists('let v = vec3<f32>(1.0); var<private> k: array<vec4<f32>, 4>; if (a < b && c > d) { }')).toEqual([]);
    expect(falseLists('for (var i = 0; i < n; i++) { if (i > 2) { } }')).toEqual([]);
    expect(falseLists('let s = f(a < b, c > d);')).toEqual(['a < b, c >']);
  });

  it('no comparison reads as a list of types', () => {
    const all = shaders();
    expect(all.map((s) => s.file)).toContain('game/propFade.ts');
    expect(all.flatMap(({ file, texts }) => texts.flatMap((t) => falseLists(t).map((l) => `${file}: ${l}`)))).toEqual([]);
  });
});
