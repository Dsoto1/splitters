// The e2e runner's retry and failure annotations (e2e/annotate.mjs; docs/ci/2026-12-15-throughput-trial.md, CI02).
import { describe, expect, it } from 'vitest';
import { annotationEnv, escapeData, flowAnnotation, MAX_MESSAGE, readCheck } from '../../../e2e/annotate.mjs';

/** The annotation's parts: kind, title and message, GitHub's escapes undone. */
function parse(line) {
  const m = /^::(warning|error) title=([^:]*)::(.*)$/.exec(line);
  expect(m, line).toBeTruthy();
  const un = (s) => s.replace(/%2C/g, ',').replace(/%3A/g, ':').replace(/%0A/g, '\n').replace(/%0D/g, '\r').replace(/%25/g, '%');
  return { kind: m[1], title: un(m[2]), message: un(m[3]) };
}

const env = { shard: '3/16', sha: '191a4c79e2d0aa11bb22cc33dd44ee55ff667788', attempts: 2 };

describe('reading a failed check', () => {
  it('takes a trailing parenthesis as what was seen, the rest as what should hold', () => {
    expect(readCheck('splitscreen9: the wall squeezes the camera (squeezed=false, dist 0.4)')).toEqual({
      assertion: 'splitscreen9: the wall squeezes the camera (squeezed=false, dist 0.4)',
      observed: 'squeezed=false, dist 0.4',
      expected: 'splitscreen9: the wall squeezes the camera',
    });
  });
  it('takes a stated bound as expected and the number before it as observed', () => {
    expect(readCheck('Save with 10 copies took 684 ms (at most 600)')).toMatchObject({ expected: 'at most 600', observed: '684 ms' });
  });
  it('reads "expected X, got Y"', () => {
    expect(readCheck('facing after Shift+F5: expected 90, got 270')).toMatchObject({ expected: '90', observed: '270' });
  });
  it('keeps nested parentheses whole', () => {
    expect(readCheck('both seats see the body (a (left) and b (right))')).toMatchObject({ observed: 'a (left) and b (right)' });
  });
  it('says nothing it cannot read', () => {
    expect(readCheck('threw: page closed at run.mjs:23460')).toEqual({ assertion: 'threw: page closed at run.mjs:23460' });
    expect(readCheck('(only a parenthesis)')).toEqual({ assertion: '(only a parenthesis)' });
  });
  it('trims long text to one line', () => {
    const r = readCheck(`a\n${'x'.repeat(1000)}`);
    expect(r.assertion.length).toBeLessThanOrEqual(300);
    expect(r.assertion).not.toContain('\n');
    expect(r.assertion.endsWith('…')).toBe(true);
  });
});

describe('a flow annotation', () => {
  it('at a retry is a warning naming the flow, first check, observed, expected, shard and sha', () => {
    const a = parse(flowAnnotation('retry', 'splitscreen9', [['the wall squeezes the camera (squeezed=false)', 'R3 hides the body (visible)']], env));
    expect(a.kind).toBe('warning');
    expect(a.title).toBe('e2e splitscreen9 retrying (shard 3/16)');
    expect(a.message).toBe(
      [
        'First failed check: the wall squeezes the camera (squeezed=false)',
        'Observed: squeezed=false',
        'Expected: the wall squeezes the camera',
        '(+1 more failed check in this attempt; the job log has them)',
        'Attempt 1 of 2 failed; retrying. Provisional: the retry may still pass (then the flow is FLAKY).',
        'shard 3/16 · sha 191a4c79e2d0',
      ].join('\n'),
    );
  });
  it('at the final failure is an error with the last attempt first, and says whether attempt 1 failed the same way', () => {
    const same = parse(flowAnnotation('fail', 'offline', [['one setup screen left (2)'], ['one setup screen left (1)']], env));
    expect(same.kind).toBe('error');
    expect(same.title).toBe('e2e offline FAILED (shard 3/16)');
    expect(same.message).toContain('First failed check: one setup screen left (1)');
    expect(same.message).toContain('Attempt 1 failed first at: one setup screen left (2)');
    expect(same.message).toContain('Failed all 2 attempts.');
    const twice = parse(flowAnnotation('fail', 'offline', [['x (1)'], ['x (1)']], env));
    expect(twice.message).toContain('Same first failed check on all 2 attempts.');
  });
  it('with no retries allowed fails its only attempt, and leaves out what it does not know', () => {
    const a = parse(flowAnnotation('fail', 'hostgame', [['threw: timeout']], { attempts: 1 }));
    expect(a.title).toBe('e2e hostgame FAILED');
    expect(a.message).toBe('First failed check: threw: timeout\nFailed its only attempt.');
  });
  it('is one line, escaped for GitHub, and bounded', () => {
    const line = flowAnnotation('fail', 'x', [[`100% broken: a, b\r\n${'y'.repeat(5000)}`]], env);
    expect(line).not.toMatch(/[\r\n]/);
    expect(line.split('::')[1]).not.toMatch(/[,:](?!:)/);
    expect(parse(line).message.length).toBeLessThanOrEqual(MAX_MESSAGE);
    expect(escapeData('50%\n')).toBe('50%25%0A');
  });
  it('takes its shard, sha and attempts from the job environment', () => {
    expect(annotationEnv({ E2E_SHARD_LABEL: '2/8', GITHUB_SHA: 'abc', E2E_RETRIES: '1' })).toEqual({ shard: '2/8', sha: 'abc', attempts: 2 });
    expect(annotationEnv({})).toEqual({ shard: '', sha: '', attempts: 1 });
  });
});
