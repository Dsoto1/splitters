// The bot measuring scripts' rule (tools/ci/botTools.mjs): a change to tools/bots/*.ts plans typecheck and the bot unit
// tests, not the full suite. The pure rule, and the plan `select.mjs --github` writes for CI.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { selectForPaths, unitJobs, unitTestPaths } from '../../../e2e/flowMap.mjs';
import { BOT_TOOL_TESTS, isBotTool, selectWithBotTools, unitJobsWith, unitPathsWith } from '../botTools.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const mapIds = readdirSync(join(root, 'maps')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const sel = (...paths) => selectWithBotTools(paths, (rest) => selectForPaths(rest, mapIds));
const jobs = (s) => unitJobsWith(s, unitJobs(s.unit));
const paths = (s) => unitPathsWith(s, s.unit === 'all' ? [] : unitTestPaths(s.unit));

describe('the bot measuring scripts (tools/bots/*.ts)', () => {
  it('names the scripts: tools/bots/*.ts, not its .mjs tables or anything deeper', () => {
    expect(isBotTool('tools/bots/group1.ts')).toBe(true);
    expect(isBotTool('./tools/bots/walkoffs.ts')).toBe(true);
    expect(isBotTool('tools/bots/analyse.mjs')).toBe(false);
    expect(isBotTool('tools/bots/lib/x.ts')).toBe(false);
    expect(isBotTool('tools/perf/budget.ts')).toBe(false);
    expect(isBotTool('packages/shared/src/bots/brain.ts')).toBe(false);
  });

  it('a script alone: typecheck and the bot unit tests; no browser flow, no perf, no scorecard', () => {
    const s = sel('tools/bots/group1.ts');
    expect(s).toMatchObject({ full: false, flows: [], unit: [], perf: false, mapmaker: false, bots: false, docsOnly: false, reasons: [] });
    expect(jobs(s)).toEqual([{ name: 'bot tools', args: BOT_TOOL_TESTS }]);
    expect(paths(s)).toEqual(['packages/shared/test/bot']);
    // With notes beside it, the same: docs add nothing, and it is not a docs-only change (typecheck runs).
    expect(sel('tools/bots/group1.ts', 'docs/BOTS.md', 'HANDOFF.md')).toMatchObject({ full: false, docsOnly: false, unit: [] });
  });

  it('beside another narrowly mapped change: that change\'s plan, plus the bot unit tests', () => {
    const s = sel('tools/bots/group1.ts', 'packages/server/src/tools/gun-report.ts');
    expect(s).toMatchObject({ full: false, flows: [], unit: ['server'] });
    expect(jobs(s)).toEqual([{ name: '1/1', args: 'packages/server/test --shard=1/1' }, { name: 'bot tools', args: BOT_TOOL_TESTS }]);
    expect(paths(s)).toEqual(['packages/server/test', 'packages/shared/test/bot']);
  });

  it('beside bot code: the full suite as before (it holds the bot unit tests already)', () => {
    const s = sel('tools/bots/group1.ts', 'packages/shared/src/bots/brain.ts');
    expect(s).toMatchObject({ full: true, unit: 'all', bots: true });
    expect(jobs(s)).toEqual(unitJobs('all'));
    expect(paths(s)).toEqual([]);
    // The shared package's own tests hold them too.
    const t = sel('tools/bots/group1.ts', 'packages/shared/test/botHulls.test.ts');
    expect(jobs(t)).toEqual(unitJobs(t.unit));
  });

  it('changes nothing else: no script, the plan is selectForPaths\'s own; other files under tools/bots keep running everything', () => {
    for (const p of [['docs/BOTS.md'], ['packages/client/src/editor/editor.ts'], ['tools/bots/analyse.mjs'], ['tools/bots/lib/x.ts'], []]) {
      expect(sel(...p)).toEqual(selectForPaths(p, mapIds));
      expect(jobs(sel(...p))).toEqual(unitJobs(sel(...p).unit));
    }
    expect(sel('tools/bots/analyse.mjs').full).toBe(true);
    expect(sel('docs/BOTS.md').docsOnly).toBe(true);
  });
});

describe('select.mjs --github, a bot measuring script changed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bottools-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const plan = (files) => {
    const out = join(dir, `out-${files.length}-${files[0].replace(/\W/g, '_')}`);
    const env = { ...process.env, GITHUB_OUTPUT: out };
    delete env.GITHUB_STEP_SUMMARY;
    const r = spawnSync('node', ['tools/ci/select.mjs', '--github', '--files', files.join(',')], { cwd: root, encoding: 'utf8', env });
    expect(r.status, r.stderr).toBe(0);
    return { text: r.stdout, kv: Object.fromEntries(readFileSync(out, 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])) };
  };

  it('plans typecheck and the bot unit tests only', () => {
    const { text, kv } = plan(['tools/bots/group1.ts']);
    expect(kv).toMatchObject({ full: 'false', e2e: 'false', flows: '', shards: '[]', unit: 'packages/shared/test/bot', perf: 'false', perf_checks: '[]', bots: 'false', docs_only: 'false' });
    expect(JSON.parse(kv.unit_jobs)).toEqual([{ name: 'bot tools', args: 'packages/shared/test/bot' }]);
    expect(text).toMatch(/^Full suite: no$/m);
    expect(text).toMatch(/^Unit tests: the bot unit tests \(packages\/shared\/test\/bot\*; tools\/bots\/group1\.ts\) \(1 jobs\)$/m);
    expect(text).toMatch(/^E2E flows \(0\): none$/m);
  });

  it('still plans everything for bot code beside it, and nothing for docs', () => {
    const both = plan(['tools/bots/group1.ts', 'packages/shared/src/bots/brain.ts']).kv;
    expect(both).toMatchObject({ full: 'true', unit: 'all', bots: 'true', perf: 'true' });
    expect(JSON.parse(both.unit_jobs)).toEqual(unitJobs('all'));
    expect(plan(['docs/BOTS.md']).kv).toMatchObject({ docs_only: 'true', unit: 'none', unit_jobs: '[]' });
  });
});
