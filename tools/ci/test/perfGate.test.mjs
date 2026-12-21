// The perf gates' one retry (tools/perf/gate.mjs; docs/PROCESS.md, "Perf gates retry once").
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { perfRetries } from '../flakes.mjs';
import { failureReasons, RETRY_TITLE, runGate, softened } from '../../perf/gate.mjs';

const script = fileURLToPath(new URL('../../perf/gate.mjs', import.meta.url));

/** A gate whose attempts end as `codes` say, each printing `output`; what it said, and how it ended. */
async function gate(codes, { output = '', retries = 1, github = true } = {}) {
  const said = [];
  let ran = 0;
  const r = await runGate({ name: 'mapmaker', retries, github, summary: '', say: (l) => said.push(l), attempt: async () => ({ code: codes[ran++], signal: null, output }) });
  return { ...r, ran, said };
}

describe('a perf gate', () => {
  it('that passes runs once and says nothing', async () => {
    expect(await gate([0])).toMatchObject({ code: 0, attempts: 1, flaky: false, ran: 1, said: [] });
  });
  it('that fails once and then passes is green, and says so in the log and as a warning', async () => {
    const r = await gate([1, 0], { output: 'MAPMAKER_TIMES_FAILED Save with 10 copies, redrawn on the map, took 684 ms (at most 600)\n' });
    expect(r).toMatchObject({ code: 0, attempts: 2, flaky: true, ran: 2 });
    expect(r.said).toEqual([
      'PERF GATE mapmaker RETRY (attempt 2) after: Save with 10 copies, redrawn on the map, took 684 ms (at most 600)',
      'PERF GATE mapmaker FLAKY: Save with 10 copies, redrawn on the map, took 684 ms (at most 600) (passed on attempt 2)',
      `::warning title=${RETRY_TITLE}::mapmaker: Save with 10 copies, redrawn on the map, took 684 ms (at most 600)`,
    ]);
    // The flake list reads that warning back as a retry of `perf mapmaker`.
    const [, title, message] = /^::warning title=(.*?)::(.*)$/.exec(r.said[2]);
    expect(perfRetries([{ title, message }])).toEqual([{ name: 'perf mapmaker', why: 'Save with 10 copies, redrawn on the map, took 684 ms (at most 600)' }]);
  });
  it('that fails twice is red: one retry, no more', async () => {
    const r = await gate([1, 1, 0], { output: 'OVER BUDGET: frost_basin low clumped draws 938 > 900\n' });
    expect(r).toMatchObject({ code: 1, attempts: 2, flaky: false, ran: 2, reasons: ['frost_basin low clumped draws 938 > 900'] });
    expect(r.said.at(-1)).toBe('PERF GATE mapmaker FAIL: failed on each of 2 attempts');
    expect(r.said.some((l) => l.startsWith('::warning'))).toBe(false);
  });
  it('with PERF_GATE_RETRIES=0 fails on the first attempt, as before', async () => {
    expect(await gate([1, 0], { retries: 0 })).toMatchObject({ code: 1, attempts: 1, ran: 1, said: [] });
  });
  it('stopped by a signal (the run already failed elsewhere) is not measured again', async () => {
    const said = [];
    let ran = 0;
    const r = await runGate({ name: 'mass', say: (l) => said.push(l), github: false, summary: '', attempt: async () => (ran++, { code: 1, signal: 'SIGTERM', output: '' }) });
    expect(r).toMatchObject({ code: 1, attempts: 1, flaky: false });
    expect(ran).toBe(1);
  });
  it('off GitHub leaves no workflow command', async () => {
    const r = await gate([3, 0], { github: false });
    expect(r.said).toEqual(['PERF GATE mapmaker RETRY (attempt 2) after: exit code 3', 'PERF GATE mapmaker FLAKY: exit code 3 (passed on attempt 2)']);
  });
});

describe("what a failed attempt's output says", () => {
  it("perf96's and mapmaker-times' lines, each once", () => {
    const out = ['frost_basin medium: 512 draws', 'OVER BUDGET: frost_basin low clumped draws 938 > 900', 'NOT MEASURED: pantry_raid/low (the match didn\'t start or no gate frame was drawn)', '::error title=perf over budget::frost_basin low clumped draws 938 > 900', '::error title=perf stalled::frost_basin medium: no answer for 240 s', 'MAPMAKER_TIMES_FAILED a Build tool edit took 240 ms (at most 200); Test was ready in 11000 ms (at most 10000)'].join('\n');
    expect(failureReasons(out)).toEqual(['frost_basin low clumped draws 938 > 900', "pantry_raid/low (the match didn't start or no gate frame was drawn)", 'frost_basin medium: no answer for 240 s', 'a Build tool edit took 240 ms (at most 200)', 'Test was ready in 11000 ms (at most 10000)']);
    expect(failureReasons('all fine\n')).toEqual([]);
  });
  it("an attempt that will be retried shows its errors as warnings (the job isn't red yet)", () => {
    expect(softened('::error title=perf over budget::x 938 > 900')).toBe('::warning title=perf over budget::x 938 > 900');
    expect(softened('::error::x')).toBe('::warning::x');
    expect(softened('an ::error in a line')).toBe('an ::error in a line');
  });
});

describe('node tools/perf/gate.mjs', () => {
  /** Runs the script on a command that fails until its `passOn`th run, printing an error annotation when it fails. */
  function run(passOn, env = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'perf-gate-'));
    const count = join(dir, 'count');
    writeFileSync(count, '');
    const cmd = `printf x >> "${count}"; n=$(wc -c < "${count}"); echo "measured $n"; if [ "$n" -lt ${passOn} ]; then echo "::error title=perf over budget::draws 938 > 900"; exit 1; fi`;
    const r = spawnSync('node', [script, 'budget', 'bash', '-c', cmd], { env: { PATH: process.env.PATH, GITHUB_ACTIONS: 'true', ...env }, encoding: 'utf8' });
    return { status: r.status, out: r.stdout, runs: readFileSync(count, 'utf8').length };
  }
  it('measures again after a failure and passes on the second measurement', () => {
    const r = run(2);
    expect(r).toMatchObject({ status: 0, runs: 2 });
    expect(r.out).toContain('::warning title=perf over budget::draws 938 > 900');
    expect(r.out).not.toContain('::error');
    expect(r.out).toContain(`::warning title=${RETRY_TITLE}::budget: draws 938 > 900`);
    expect(r.out).toContain('measured 2');
  });
  it('fails, with its errors as errors, when the second measurement fails too', () => {
    const r = run(3);
    expect(r).toMatchObject({ status: 1, runs: 2 });
    expect(r.out.match(/^::error title=perf over budget::/gm)).toHaveLength(1);
  });
  it('passes straight through a passing gate, and PERF_GATE_RETRIES=0 turns the retry off', () => {
    expect(run(1)).toMatchObject({ status: 0, runs: 1 });
    expect(run(2, { PERF_GATE_RETRIES: '0' })).toMatchObject({ status: 1, runs: 1 });
  });
  it('needs a name and a command', () => {
    expect(spawnSync('node', [script, 'budget'], { encoding: 'utf8' }).status).toBe(2);
  });
});
