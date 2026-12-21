// The daily flake list (tools/ci/flakes.mjs): reading job logs, counting, the page.
import { describe, expect, it } from 'vitest';
import { failedChecks, flakyFlows, keptNotes, outPath, perfJobsToRead, perfRetries, renderFlakes, stoppedForAnother, summarize } from '../flakes.mjs';

const log = (...lines) => lines.map((l) => `2026-11-18T03:02:00.9221546Z ${l}`).join('\n');

describe('job logs', () => {
  it('finds the flows that passed on their retry, with their first failed check', () => {
    const text = log('FLOW sandgate PASS in 43 s', 'RETRY classes (attempt 2) after: x', 'FLOW classes FLAKY in 201 s (2 attempts)', 'FLOW teams FLAKY in 90 s (2 attempts)', 'FLAKY classes: held, a ring fills | the next check');
    expect(flakyFlows(text)).toEqual([
      { name: 'e2e classes', why: 'held, a ring fills' },
      { name: 'e2e teams', why: '' },
    ]);
  });
  it("names a failed job's flows, else its unit tests", () => {
    expect(failedChecks(log('FLOW editor FAIL in 300 s (2 attempts)', 'FLOW menu PASS in 3 s'))).toEqual([{ name: 'e2e editor', why: '' }]);
    const unit = log('\x1b[31m FAIL \x1b[39m packages/shared/test/match.test.ts > match > bots react 120ms', ' FAIL  packages/shared/test/match.test.ts', ' FAIL  tools/ci/test/train.test.mjs > the train');
    expect(failedChecks(unit).map((c) => c.name)).toEqual(['packages/shared/test/match.test.ts > match > bots react', 'tools/ci/test/train.test.mjs > the train']);
    expect(failedChecks(log('error: something else'))).toEqual([]);
  });
  it('knows a job that only stopped because another job of its run failed (stop-on-failure.sh): not a flake of its own', () => {
    expect(stoppedForAnother(log('PASS a check', '##[error]another job of this run failed (e2e (12/16)): stopping this one', '##[error]Process completed with exit code 1.'))).toBe(true);
    expect(stoppedForAnother(log('##[error]another job of this run failed (bots-scorecard): not starting'))).toBe(true);
    expect(stoppedForAnother(log('FLOW editor FAIL in 300 s (2 attempts)', '##[error]Process completed with exit code 1.'))).toBe(false);
  });
});

describe('perf gates that passed on their retry', () => {
  it("are read from a perf job's warning, with what failed the first time", () => {
    const notes = [
      { annotation_level: 'warning', title: '', message: 'Node.js 20 is deprecated.' },
      { annotation_level: 'warning', title: 'perf over budget', message: 'frost_basin low clumped draws 938 > 900' },
      { annotation_level: 'warning', title: 'perf passed on retry', message: 'budget: frost_basin low clumped draws 938 > 900 | starting explosion took 41 ms > 40' },
    ];
    expect(perfRetries(notes)).toEqual([{ name: 'perf budget', why: 'frost_basin low clumped draws 938 > 900' }]);
    expect(perfRetries(null)).toEqual([]);
  });
  it("only a run's perf jobs with more annotations than most jobs carry are read", () => {
    const job = (id, name, n, run = 7) => ({ id, name, details_url: `https://github.com/o/r/actions/runs/${run}/job/${id}`, output: { annotations_count: n } });
    const runs = [job(1, 'unit (1/3)', 1), job(2, 'e2e (1/16)', 1), job(3, 'perf (budget)', 1), job(4, 'perf (mapmaker)', 2), job(5, 'e2e (2/16)', 3), job(6, 'perf (mass)', 2, 8), job(7, 'host-release', 0)];
    expect(perfJobsToRead(runs, 7).map((c) => c.id)).toEqual([4]);
    expect(perfJobsToRead(runs, 8).map((c) => c.id)).toEqual([6]);
    expect(perfJobsToRead([], 7)).toEqual([]);
  });
});

describe('the list', () => {
  const ev = (name, kind, at, why = '') => ({ name, kind, at, url: `u/${at}`, branch: 'check/x', why });
  it('counts each check by how it flaked, most often first, with its latest sighting', () => {
    const rows = summarize([ev('e2e a', 'retry', '2026-11-17T01:00:00Z', 'old'), ev('e2e b', 'retry', '2026-11-17T02:00:00Z'), ev('e2e a', 're-run', '2026-11-18T01:00:00Z', 'new'), ev('e2e a', 'retry', '2026-11-16T01:00:00Z')]);
    expect(rows.map((r) => [r.name, r.count])).toEqual([['e2e a', 3], ['e2e b', 1]]);
    expect(rows[0].kinds).toEqual({ retry: 2, 're-run': 1 });
    expect(rows[0].last.url).toBe('u/2026-11-18T01:00:00Z');
    expect(rows[0].why).toBe('new');
  });
  it('writes a page lane A can work from, or says nothing is flaky', () => {
    const md = renderFlakes(summarize([ev('e2e a', 'retry', '2026-11-17T01:00:00Z', 'x | y')]), { generated: '2026-11-18 04:00 UTC', days: 7, runs: 12 });
    expect(md).toMatch(/^# Flaky checks/);
    expect(md).toMatch(/\| e2e a \| 1 \| retry 1 \| \[2026-11-17\]\(u\/2026-11-17T01:00:00Z\) check\/x \| x \\\| y \|/);
    expect(renderFlakes([], { generated: 'g', days: 7, runs: 0 })).toMatch(/Nothing flaky/);
  });
  it('keeps the hand-written Root-caused section when the list is written again', () => {
    const notes = keptNotes('# Flaky checks\n\n| a |\n\n## Root-caused\n\n- **e2e editor** (2026-11-28): why.\n');
    expect(notes).toBe('## Root-caused\n\n- **e2e editor** (2026-11-28): why.\n');
    expect(keptNotes('# Flaky checks\n')).toBe('');
    const md = renderFlakes(summarize([ev('e2e a', 'retry', '2026-11-17T01:00:00Z')]), { generated: 'g', days: 7, runs: 1, notes });
    expect(md.endsWith('|\n\n## Root-caused\n\n- **e2e editor** (2026-11-28): why.\n')).toBe(true);
    expect(keptNotes(md)).toBe(notes);
    expect(renderFlakes([], { generated: 'g', days: 7, runs: 0, notes })).toMatch(/Nothing flaky in this window\.\n\n## Root-caused/);
  });
});

describe('--out', () => {
  it('names the file to write instead of docs/FLAKES.md', () => {
    expect(outPath(['--days', '7'])).toBeUndefined();
    expect(outPath(['--out', 'flakes-out/FLAKES.md', '--days', '7'])).toBe('flakes-out/FLAKES.md');
    expect(outPath(['--out'])).toBeNull();
    expect(outPath(['--out', '--print'])).toBeNull();
  });
});
