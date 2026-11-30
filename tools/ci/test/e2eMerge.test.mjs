// Trains' e2e list merges (tools/ci/e2eMerge.mjs): additions on both sides resolve, edits don't, the result is checked.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkE2e, mergeE2eCode, mergeLine, mergeTimings, runFlowKeys, tokens } from '../e2eMerge.mjs';

const flowMap = (flows, rule) => `export const X = ['x'];\nexport const FLOWS = [\n  ${flows.map((f) => `'${f}'`).join(', ')}, ...X,\n];\nconst RULES = [\n  [/^a\\//, [${rule.map((f) => `'${f}'`).join(', ')}], ['client']],\n];\n`;
const run = (flows, fns) => `${fns.map((f) => `async function ${f}Flow() {\n  return 1;\n}\n`).join('\n')}\nasync function main() {\n  const flows = { ${flows.map((f) => `${f}: ${f}Flow`).join(', ')}, ...Object.fromEntries(['x'].map((name, part) => [name, (b) => b(part)])) };\n}\n`;

describe('e2e list merges', () => {
  it('cuts a line so each list item is its own piece', () => {
    expect(tokens("['a', 'b'], ['c']],")).toEqual(["['a'", ", 'b'", ']', ", ['c'", ']', ']', ',']);
  });

  it('merges one line both sides inserted items into: the candidate\'s, then the branch\'s', () => {
    expect(mergeLine("  ['a', 'b', 'c'],", "  ['a', 'b'],", "  ['a', 'b', 'd'],")).toBe("  ['a', 'b', 'c', 'd'],");
    expect(mergeLine("  ['a', 'n', 'b'],", "  ['a', 'b'],", "  ['a', 'b', 'd'],")).toBe("  ['a', 'n', 'b', 'd'],");
    expect(mergeLine("  ['a', 'b', 'c'],", "  ['a', 'b'],", "  ['a', 'B', 'd'],")).toBeNull();
    expect(mergeLine("  ['a', 'c'],", "  ['a', 'b'],", "  ['a', 'b', 'd'],")).toBeNull();
  });

  it('pure additions in flowMap.mjs and run.mjs resolve to the union', () => {
    const fm = mergeE2eCode({ base: flowMap(['a'], ['a']), ours: flowMap(['a', 'b'], ['a', 'b']), theirs: flowMap(['a', 'c'], ['a', 'c']) });
    expect(fm).toBe(flowMap(['a', 'b', 'c'], ['a', 'b', 'c']));
    const r = mergeE2eCode({ base: run(['a'], ['a']), ours: run(['a', 'b'], ['a', 'b']), theirs: run(['a', 'c'], ['a', 'c']) });
    expect(r).toBe(run(['a', 'b', 'c'], ['a', 'b', 'c']));
    expect(runFlowKeys(r)).toEqual(['a', 'b', 'c']);
  });

  it('an edit to an existing line stops it', () => {
    // The branch renames a flow the candidate's line keeps, beside the candidate's addition.
    expect(mergeE2eCode({ base: flowMap(['a', 'z'], ['a']), ours: flowMap(['a', 'z', 'b'], ['a']), theirs: flowMap(['a', 'y', 'c'], ['a']) })).toBeNull();
    // A changed line beside the candidate's addition (a hunk where the branch edits a base line and adds).
    const base = 'const one = 1;\nconst two = 2;\n';
    const ours = "const one = 1;\nconst b = 'b';\nconst two = 2;\n";
    const theirs = "const one = 11;\nconst c = 'c';\nconst two = 2;\n";
    expect(mergeE2eCode({ base, ours, theirs })).toBeNull();
  });

  it("timings: the candidate's table, plus the branch's times for flows it doesn't have", () => {
    const t = (flows, source) => JSON.stringify({ source, startup: 40, flows }, null, 2) + '\n';
    expect(mergeTimings({ ours: t({ a: 10, b: 20 }, 'main'), theirs: t({ a: 99, c: 30 }, 'branch') })).toBe(t({ a: 10, b: 20, c: 30 }, 'main'));
    expect(mergeTimings({ ours: t({ a: 10 }, 'main'), theirs: t({ a: 99 }, 'branch') })).toBe(t({ a: 10 }, 'main'));
    expect(mergeTimings({ ours: t({ a: 10 }, 'main'), theirs: '{ broken' })).toBe(t({ a: 10 }, 'main'));
  });

  describe('the check of a resolved result', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'tt-e2emerge-'));
    afterAll(() => rmSync(tmp, { recursive: true, force: true }));
    mkdirSync(join(tmp, 'e2e'));
    const put = (fm, r) => (writeFileSync(join(tmp, 'e2e/flowMap.mjs'), fm), writeFileSync(join(tmp, 'e2e/run.mjs'), r));

    it('passes a good pair; names a parse error, a flow twice, a flow missing from FLOWS', () => {
      put(flowMap(['a', 'b'], ['a']), run(['a', 'b'], ['a', 'b']));
      expect(checkE2e(tmp)).toEqual([]);
      put(flowMap(['a', 'b'], ['a']).replace('export const FLOWS', 'export const const FLOWS'), run(['a'], ['a']));
      expect(checkE2e(tmp).join()).toMatch(/flowMap\.mjs does not parse/);
      put(flowMap(['a', 'b', 'a'], ['a']), run(['a', 'b', 'b'], ['a', 'b']));
      expect(checkE2e(tmp).join('\n')).toMatch(/FLOWS has a twice[\s\S]*flows table has b twice/);
      put(flowMap(['a'], ['a']), run(['a', 'b'], ['a', 'b']));
      expect(checkE2e(tmp).join()).toMatch(/names b, not in flowMap\.mjs FLOWS/);
    });
  });
});
