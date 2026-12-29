// CI01 pilot (tools/ci/altBase.mjs): the newest green main under the head, and the plan against it, log only.
// Fixtures: both parent orders of a branch's merge of main, competing green shas, renames, rule changes, fallbacks.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { altPlan, compareLines, pickAltBase, rulesChanged, singleBranchCheck } from '../altBase.mjs';

const sha = (c) => c.repeat(40);

describe('which green main', () => {
  const pick = (mainShas, { under, green, head = sha('f') }) => pickAltBase({ head, mainShas, isAncestor: (s) => under.includes(s), isGreen: (s) => (green === null ? null : green.includes(s)) });

  it('the newest main commit under the head that is green; a newer green one not under the head is passed over', async () => {
    const [m3, m2, m1] = [sha('3'), sha('2'), sha('1')];
    expect(await pick([m3, m2, m1], { under: [m2, m1], green: [m3, m2, m1] })).toEqual({ base: m2, why: expect.stringMatching(/newest green main/) });
  });

  it('competing green shas: an older green one under the head loses to a newer one; a red newer one is skipped', async () => {
    const [m3, m2, m1] = [sha('3'), sha('2'), sha('1')];
    expect((await pick([m3, m2, m1], { under: [m3, m2, m1], green: [m2, m1] })).base).toBe(m2);
    expect((await pick([m3, m2, m1], { under: [m3, m2, m1], green: [m3, m1] })).base).toBe(m3);
  });

  it('falls back to full on any doubt: nothing under the head, nothing green, GitHub not answering, the head itself', async () => {
    expect(await pick([sha('1')], { under: [], green: [sha('1')] })).toMatchObject({ full: true, why: expect.stringMatching(/no main commit .* under the head/) });
    expect(await pick([sha('1')], { under: [sha('1')], green: [] })).toMatchObject({ full: true, why: expect.stringMatching(/none of the 1/) });
    expect(await pick([sha('1')], { under: [sha('1')], green: null })).toMatchObject({ full: true, why: expect.stringMatching(/didn't say/) });
    expect(await pick([sha('f')], { under: [sha('f')], green: [sha('f')] })).toMatchObject({ full: true });
    expect(await pickAltBase({ head: 'x', mainShas: [] })).toMatchObject({ full: true });
  });

  it('only single-branch checks: not trains, main, tags or other events', () => {
    expect(singleBranchCheck('refs/heads/check/camera')).toBe(true);
    expect(singleBranchCheck('refs/heads/check/train-20261215-150010')).toBe(false);
    expect(singleBranchCheck('refs/heads/main')).toBe(false);
    expect(singleBranchCheck('refs/tags/v0.12.0')).toBe(false);
    expect(singleBranchCheck('refs/heads/check/camera', 'workflow_dispatch')).toBe(false);
  });

  it('a rename of a rule file counts by either path', () => {
    expect(rulesChanged(['tools/ci/carry.mjs', 'tools/ci/carryOver.mjs', 'docs/x.md'])).toEqual(['tools/ci/carry.mjs']);
    expect(rulesChanged(['e2e/flowMap2.mjs', 'e2e/flowMap.mjs'])).toEqual(['e2e/flowMap.mjs']);
  });

  it('prints both plans, and what the alternative would leave out', () => {
    const shard = (s) => ({ index: 1, of: 1, flows: '', seconds: s });
    const real = { base: 'aaaaaaaa', mergeBase: 'aaaaaaaa1', files: ['x', 'y'], flows: ['a', 'b', 'c'], carried: ['d'], shards: [shard(300), shard(200)] };
    const lines = compareLines(real, { mergeBase: 'bbbbbbbb1', files: ['x'], flows: ['a'], shards: [shard(120)] });
    expect(lines[0]).toBe('Real plan: base aaaaaaaa, 2 files, 3 flows (+1 carried over), 2 shards, longest ~300 s, sum ~500 s');
    expect(lines[1]).toBe('Against the newest green main: base bbbbbbbb, 1 files, 1 flows, 1 shards, longest ~120 s, sum ~120 s');
    expect(lines[2]).toBe('Difference: 3 flows the alternative would not run (b, c, d); 0 it would add; sum -380 s');
    expect(compareLines(real, null, 'no green main')[1]).toMatch(/full fallback \(no green main\)/);
  });
});

describe('the plan against main, on scratch repositories (both parent orders)', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'altbase-test-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  const repo = fileURLToPath(new URL('../../../', import.meta.url));
  const git = (cwd, ...x) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...x], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const r = join(tmp, 'r');
  mkdirSync(r);
  git(r, 'init', '-q', '-b', 'main');
  // The planner and its rules, as in the repository: select.mjs runs here exactly as on CI.
  for (const f of ['tools/ci/select.mjs', 'tools/ci/carry.mjs', 'tools/ci/runFlows.mjs', 'tools/ci/botTools.mjs', 'e2e/flowMap.mjs', 'e2e/shards.mjs', 'e2e/timings.json', 'packages/server/src/tools/bot-limits.json']) {
    mkdirSync(dirname(join(r, f)), { recursive: true });
    copyFileSync(join(repo, f), join(r, f));
  }
  const write = (files) => {
    for (const [f, t] of Object.entries(files)) {
      mkdirSync(dirname(join(r, f)), { recursive: true });
      writeFileSync(join(r, f), t);
    }
  };
  write({ 'maps/phase0_arena.json': '{}\n', 'packages/server/src/hub.ts': 'export const hub = 1;\n', 'packages/shared/src/sim/x.ts': 'export const x = 1;\n' });
  git(r, 'add', '-A');
  git(r, 'commit', '-qm', 'M0');
  const m0 = git(r, 'rev-parse', 'HEAD');
  // The branch: a server change, green on its check branch (B1).
  git(r, 'checkout', '-q', '-b', 'b');
  write({ 'packages/server/src/hub.ts': 'export const hub = 2;\n' });
  git(r, 'commit', '-qam', 'B1');
  const b1 = git(r, 'rev-parse', 'HEAD');
  // main meanwhile: shared code (every flow), green (M1).
  git(r, 'checkout', '-q', 'main');
  write({ 'packages/shared/src/sim/x.ts': 'export const x = 2;\n' });
  git(r, 'commit', '-qam', 'M1');
  const m1 = git(r, 'rev-parse', 'HEAD');
  git(r, 'update-ref', 'refs/remotes/origin/main', m1);

  const plan = (head) => {
    git(r, 'checkout', '-q', '--detach', head);
    return altPlan(r, m1);
  };
  const mainShas = () => git(r, 'rev-list', '--first-parent', 'refs/remotes/origin/main').split('\n');
  const isAncestor = (head) => (s) => {
    try {
      git(r, 'merge-base', '--is-ancestor', s, head);
      return true;
    } catch {
      return false;
    }
  };

  it('branch merges main (main second parent): the alternative base is M1, and only the server flows run', async () => {
    git(r, 'checkout', '-q', '-B', 'b2', b1);
    git(r, 'merge', '-q', '--no-edit', m1);
    const head = git(r, 'rev-parse', 'HEAD');
    expect(git(r, 'rev-parse', 'HEAD^1')).toBe(b1);
    expect(await pickAltBase({ head, mainShas: mainShas(), isAncestor: isAncestor(head), isGreen: (s) => [m0, m1, b1].includes(s) })).toMatchObject({ base: m1 });
    const p = plan(head);
    expect(p.fallback).toBeUndefined();
    expect(p.plan.mergeBase).toBe(m1);
    expect(p.plan.files).toEqual(['packages/server/src/hub.ts']);
    expect(p.plan.full).toBe(false);
    expect(p.plan.flows).toEqual(['online', 'hostgame', 'hostcontrols', 'hostfriend', 'party', 'lobby', 'community', 'handoff', 'dedicatedhost', 'hostpage']);
  });

  it('main merges the branch (main first parent): the same base and the same plan', async () => {
    git(r, 'checkout', '-q', '-B', 'm2', m1);
    git(r, 'merge', '-q', '--no-ff', '--no-edit', b1);
    const head = git(r, 'rev-parse', 'HEAD');
    expect(git(r, 'rev-parse', 'HEAD^1')).toBe(m1);
    expect((await pickAltBase({ head, mainShas: mainShas(), isAncestor: isAncestor(head), isGreen: (s) => [m0, m1].includes(s) })).base).toBe(m1);
    expect(plan(head).plan.flows).toEqual(['online', 'hostgame', 'hostcontrols', 'hostfriend', 'party', 'lobby', 'community', 'handoff', 'dedicatedhost', 'hostpage']);
  });

  it('a rename since the base counts as both paths', () => {
    git(r, 'checkout', '-q', '-B', 'ren', m1);
    git(r, 'mv', 'packages/server/src/hub.ts', 'packages/server/src/hubs.ts');
    git(r, 'commit', '-qm', 'rename');
    expect(plan(git(r, 'rev-parse', 'HEAD')).plan.files).toEqual(['packages/server/src/hub.ts', 'packages/server/src/hubs.ts']);
  });

  it('falls back to full when the rules changed since the base, or the base is not under the head', () => {
    git(r, 'checkout', '-q', '-B', 'rules', m1);
    write({ 'e2e/flowMap.mjs': `${execFileSync('cat', [join(r, 'e2e/flowMap.mjs')], { encoding: 'utf8' })}\n// changed\n` });
    git(r, 'commit', '-qam', 'rules');
    expect(plan(git(r, 'rev-parse', 'HEAD')).fallback).toMatch(/selection rules changed since .* \(e2e\/flowMap\.mjs\)/);
    expect(plan(b1).fallback).toMatch(/not under the head/);
    expect(plan(m1).fallback).toMatch(/the head is that commit/);
    expect(altPlan(r, 'f'.repeat(40)).fallback).toMatch(/not a known commit/);
  });
});
