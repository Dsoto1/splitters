// Which flows a change to e2e/run.mjs touches (tools/ci/runFlows.mjs), and the plan that uses it (e2e/flowMap.mjs).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLOW_LISTS, FLOWS, MAP_FLOWS, RUN_FILE, selectForPaths } from '../../../e2e/flowMap.mjs';
import { changedRunFlows, topLevel } from '../runFlows.mjs';

const lists = { PART_FLOWS: ['parts', 'parts2'] };
const flows = ['alpha', 'beta', 'gamma', 'parts', 'parts2'];
/** A small runner in the shape of e2e/run.mjs: imports, constants, helpers, flow functions, the table in a try. */
const runner = ({ alpha = 'await open(b);', helper = 'return T(100);', extra = '', table = 'alpha: alphaFlow, beta: betaFlow, gamma: gammaFlow, ...Object.fromEntries(PART_FLOWS.map((name, part) => [name, (b) => partsFlow(b, part)]))', main = 'await flow(browser);', slow = '3' } = {}) => `// The runner.
import { chromium } from 'playwright';
import { PART_FLOWS } from './flowMap.mjs';

const SLOW = process.env.CI ? ${slow} : 1;
const T = (ms) => ms * SLOW;
let failures = 0;
const PORT = String(await pickPort());

/** Opens a page. */
async function open(b) {
  return b.newPage();
}
function wait() {
  ${helper}
}
// Only beta waits.
async function unused() {
  return \`a template\`;
}
${extra}
/**
 * The alpha flow.
 */
async function alphaFlow(b) {
  ${alpha}
}
async function betaFlow(b) {
  await open(b);
  wait();
}
async function gammaFlow(b) {
  return new URL('./x', import.meta.url);
}
async function partsFlow(b, part) {
  await open(b);
}

try {
  const browser = await chromium.launch();
  const flows = { ${table} };
  for (const [name, flow] of Object.entries(flows)) {
    ${main}
  }
} finally {
  failures += 0;
}
process.exit(failures ? 1 : 0);
`;
const changed = (a, b, opts = { flows, lists }) => changedRunFlows(runner(a), runner(b), opts);

describe('the runner\'s top-level statements', () => {
  it('cuts the file into statements and names what each declares', () => {
    const pieces = topLevel(runner());
    expect(pieces.filter((p) => p.kind === 'function').map((p) => p.names[0])).toEqual(['open', 'wait', 'unused', 'alphaFlow', 'betaFlow', 'gammaFlow', 'partsFlow']);
    expect(pieces.filter((p) => p.kind === 'var').map((p) => p.names)).toEqual([['SLOW'], ['T'], ['failures'], ['PORT']]);
    expect(pieces.filter((p) => p.kind === 'import').flatMap((p) => p.names)).toEqual(['chromium', 'PART_FLOWS']);
    // The try block and the exit line declare nothing: the runner's own code.
    expect(pieces.filter((p) => p.kind === 'other')).toHaveLength(2);
    // A comment above a statement belongs to it.
    expect(pieces.find((p) => p.names[0] === 'alphaFlow').text).toContain('The alpha flow.');
  });

  it('several names in one declaration are all its names', () => {
    const [p] = topLevel('const { a, b: [c] } = thing,\n  d = 2;\n');
    expect(p).toMatchObject({ kind: 'var', names: ['a', 'c', 'd'] });
  });

  it('refuses a piece that does not stand by itself', () => {
    // A template string with a line in column 0 that looks like a statement, outside any function.
    expect(() => topLevel('const text = `one\nconst two = 2;\n`;\n')).toThrow();
    expect(() => topLevel('function broken( {\n}\n')).toThrow();
  });

  it('reads the real runner', () => {
    const pieces = topLevel(readFileSync(new URL(`../../../${RUN_FILE}`, import.meta.url), 'utf8'));
    const names = new Set(pieces.flatMap((p) => p.names));
    for (const n of ['offlineFlow', 'mapsFlow', 'flashingFlow', 'results', 'SLOW']) expect(names).toContain(n);
  });
});

describe('the flows a change to the runner touches', () => {
  it('nothing changed: no flows', () => {
    expect(changed({}, {})).toEqual({ flows: [] });
  });

  it('a flow\'s own code: that flow', () => {
    expect(changed({}, { alpha: 'await open(b);\n  await open(b);' })).toEqual({ flows: ['alpha'] });
  });

  it('a comment above a flow counts as the flow', () => {
    expect(changedRunFlows(runner(), runner().replace('The alpha flow.', 'The alpha flow, reworded.'), { flows, lists })).toEqual({ flows: ['alpha'] });
  });

  it('a helper: every flow that reaches it', () => {
    expect(changed({}, { helper: 'return T(200);' })).toEqual({ flows: ['beta'] });
  });

  it('a helper nobody uses: no flows', () => {
    expect(changedRunFlows(runner(), runner().replace('a template', 'another template'), { flows, lists })).toEqual({ flows: [] });
  });

  it('a constant reached through a helper: the flows behind it', () => {
    // SLOW ← T ← wait ← betaFlow
    expect(changed({}, { slow: '4' })).toEqual({ flows: ['beta'] });
  });

  it('a function behind a spread: every flow of its list', () => {
    const now = runner().replace('async function partsFlow(b, part) {\n  await open(b);', 'async function partsFlow(b, part) {\n  await open(b, part);');
    expect(changedRunFlows(runner(), now, { flows, lists })).toEqual({ flows: ['parts', 'parts2'] });
  });

  it('a new flow: its table entry and its function', () => {
    const extra = 'async function deltaFlow(b) {\n  await open(b);\n}';
    const table = 'alpha: alphaFlow, beta: betaFlow, gamma: gammaFlow, delta: deltaFlow, ...Object.fromEntries(PART_FLOWS.map((name, part) => [name, (b) => partsFlow(b, part)]))';
    expect(changed({}, { extra, table }, { flows: [...flows, 'delta'], lists })).toEqual({ flows: ['delta'] });
  });

  it('a new helper used by one flow: that flow', () => {
    const extra = 'function fresh() {\n  return 1;\n}';
    expect(changed({}, { extra, alpha: 'await open(b);\n  fresh();' })).toEqual({ flows: ['alpha'] });
  });

  it('a removed helper still named somewhere: the flows that name it', () => {
    expect(changed({ extra: 'function old() {\n  return 1;\n}', alpha: 'await open(b);\n  old();' }, { alpha: 'await open(b);\n  old();' })).toEqual({ flows: ['alpha'] });
  });

  it('everything, when it cannot be sure', () => {
    // The runner's own loop.
    expect(changed({}, { main: 'await flow(browser, name);' })).toMatchObject({ full: true, reason: expect.stringMatching(/runner's own code/) });
    // A helper the runner itself uses (`failures` is read by the exit line).
    expect(changedRunFlows(runner(), runner().replace('let failures = 0;', 'let failures = 1;'), { flows, lists })).toMatchObject({ full: true, reason: expect.stringMatching(/runner itself uses failures/) });
    // The table and FLOWS differ.
    expect(changed({}, { alpha: '1;' }, { flows: [...flows, 'missing'], lists })).toMatchObject({ full: true, reason: expect.stringMatching(/missing/) });
    // A spread that names no flow list.
    expect(changed({}, { table: 'alpha: alphaFlow, ...others' })).toMatchObject({ full: true });
    // No table on one line, a file that doesn't parse, no earlier file.
    expect(changedRunFlows(runner(), runner().replace('const flows = {', 'const flows =\n    {'), { flows, lists })).toMatchObject({ full: true });
    expect(changedRunFlows(runner(), `${runner()}\nfunction broken( {\n}\n`, { flows, lists })).toMatchObject({ full: true });
    expect(changedRunFlows(null, runner(), { flows, lists })).toMatchObject({ full: true });
    // The same name declared twice.
    expect(changed({}, { extra: 'function open2() {}\nfunction open2() {}' })).toMatchObject({ full: true });
  });

  it('the real runner: one flow edited, a shared helper edited', () => {
    const src = readFileSync(new URL(`../../../${RUN_FILE}`, import.meta.url), 'utf8');
    const opts = { flows: FLOWS, lists: FLOW_LISTS };
    expect(changedRunFlows(src, src.replace('async function storyFlow(browser) {', 'async function storyFlow(browser) {\n  await sleep(1);'), opts)).toEqual({ flows: ['story'] });
    expect(changedRunFlows(src, src.replace('async function mapsFlow(', 'async function mapsFlow(/* part */ '), opts)).toEqual({ flows: MAP_FLOWS });
    // The runner's own table of results.
    expect(changedRunFlows(src, src.replace('\nconst results = [];', '\nconst results = [ ];'), opts)).toMatchObject({ full: true });
  });
});

describe('the plan for a change to the runner', () => {
  const mapIds = readdirSync(new URL('../../../maps/', import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));

  it('runs the flows it touches and the tools\' tests, when the caller could tell', () => {
    const s = selectForPaths([RUN_FILE, 'docs/QUEUE.md'], mapIds, { runFlows: ['story', 'offline'] });
    expect(s).toMatchObject({ full: false, flows: ['offline', 'story'], unit: ['tools'], perf: false, docsOnly: false });
    expect(selectForPaths([RUN_FILE], mapIds, { runFlows: [] })).toMatchObject({ full: false, flows: [], unit: ['tools'] });
  });

  it('runs everything otherwise, and with anything else that does', () => {
    expect(selectForPaths([RUN_FILE], mapIds).full).toBe(true);
    expect(selectForPaths([RUN_FILE], mapIds, { runFlows: null }).full).toBe(true);
    expect(selectForPaths([RUN_FILE, 'e2e/flowMap.mjs'], mapIds, { runFlows: ['story'] }).full).toBe(true);
    // A tour part named by the runner's change gets the coverage map's flow on a check branch, like any rule.
    expect(selectForPaths([RUN_FILE], mapIds, { runFlows: ['maps3'] }).flows).toEqual(['coverage']);
  });
});
