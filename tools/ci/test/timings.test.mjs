// CI's e2e timing table (tools/ci/timings.mjs): a new flow's committed estimate reaches the plan (CI-SCHED,
// docs/ci/2026-12-21-shard-scheduling.md: splitbeds and splitposereverse were planned at the 60 s unknown default on
// run 50817365839 although their branch's e2e/timings.json said 300 and 270 s).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fillMissing } from '../timings.mjs';

const TOOL = fileURLToPath(new URL('../timings.mjs', import.meta.url));

describe('fillMissing: the committed estimates of flows CI has not measured yet', () => {
  it('adds the flows the CI table lacks, with the committed estimate', () => {
    const { table, lines } = fillMissing({ startup: 15, flows: { a: 120, b: 40 } }, { startup: 20, flows: { a: 90, splitbeds: 300 } });
    expect(table.flows).toEqual({ a: 120, b: 40, splitbeds: 300 });
    expect(lines).toEqual(['splitbeds: - → 300 s (committed estimate, not yet measured on CI)']);
  });
  it("keeps CI's own measurement where it has one, and its other fields", () => {
    const { table, lines } = fillMissing({ startup: 15, perMap: 55, source: 'ci', flows: { a: 120 } }, { startup: 20, perMap: 60, flows: { a: 90 } });
    expect(table).toEqual({ startup: 15, perMap: 55, source: 'ci', flows: { a: 120 } });
    expect(lines).toEqual([]);
  });
  it('ignores committed entries that are not a positive number of seconds', () => {
    const { table } = fillMissing({ flows: {} }, { flows: { a: 0, b: -5, c: 'x', d: 70 } });
    expect(table.flows).toEqual({ d: 70 });
  });
  it('with no CI table, the committed one as it is', () => {
    expect(fillMissing(null, { startup: 15, flows: { a: 1 } }).table).toEqual({ startup: 15, flows: { a: 1 } });
  });
});

describe('timings.mjs fill (the plan job)', () => {
  const run = (...args) => execFileSync(process.execPath, [TOOL, ...args], { encoding: 'utf8' });
  it('writes the CI table with the missing committed estimates added', () => {
    const dir = mkdtempSync(join(tmpdir(), 'timings-fill-'));
    try {
      writeFileSync(join(dir, 'ci.json'), JSON.stringify({ startup: 15, flows: { a: 120 } }));
      writeFileSync(join(dir, 'committed.json'), JSON.stringify({ startup: 15, flows: { a: 90, n: 300 } }));
      const out = run('fill', '--base', join(dir, 'ci.json'), '--from', join(dir, 'committed.json'), '--out', join(dir, 'out.json'));
      expect(out).toContain('n: - → 300 s');
      expect(JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8')).flows).toEqual({ a: 120, n: 300 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('no CI table downloaded (expired, or none in 30 runs): the committed table, unchanged', () => {
    const dir = mkdtempSync(join(tmpdir(), 'timings-fill-'));
    try {
      writeFileSync(join(dir, 'committed.json'), JSON.stringify({ startup: 15, flows: { a: 90 } }));
      const out = run('fill', '--base', join(dir, 'missing.json'), '--from', join(dir, 'committed.json'), '--out', join(dir, 'out.json'));
      expect(out).toContain('no CI table');
      expect(JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8'))).toEqual({ startup: 15, flows: { a: 90 } });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
