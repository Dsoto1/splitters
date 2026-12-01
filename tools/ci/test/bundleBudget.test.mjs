import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../bundle-budget.mjs', import.meta.url));

/** A built site whose menu loads an entry and one chunk it imports statically, both of random (barely compressible) text. */
function dist() {
  const dir = mkdtempSync(join(tmpdir(), 'bundle-budget-'));
  mkdirSync(join(dir, 'assets'));
  const noise = (n) => Array.from({ length: n }, () => Math.random().toString(36).slice(2, 10)).join('');
  writeFileSync(join(dir, 'assets', 'index.js'), `import{a}from"./vendor.js";console.log(a,"${noise(2000)}");`);
  writeFileSync(join(dir, 'assets', 'vendor.js'), `export const a="${noise(2000)}";`);
  writeFileSync(
    join(dir, 'index.html'),
    '<script type="module" crossorigin src="/assets/index.js"></script><link rel="modulepreload" crossorigin href="/assets/vendor.js">',
  );
  return dir;
}

function run(env) {
  const r = spawnSync(process.execPath, [script, dist()], { env: { ...process.env, ...env }, encoding: 'utf8' });
  return { status: r.status, out: r.stdout, err: r.stderr };
}

describe('tools/ci/bundle-budget.mjs', () => {
  it('passes under both budgets, with no warning', () => {
    const r = run({ BUDGET_GZIP_KB: '1000', BUDGET_RAW_KB: '1000' });
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/2 files/);
    expect(r.err).not.toMatch(/bundle-budget:/);
  });
  it('over the raw total only warns (owner, 2026-12-01): the check still passes', () => {
    const r = run({ BUDGET_GZIP_KB: '1000', BUDGET_RAW_KB: '1' });
    expect(r.status).toBe(0);
    expect(r.err).toMatch(/warning: raw total [\d.]+ kB is over 1 kB/);
    expect(r.err).not.toMatch(/over budget/);
  });
  it('over the gzip budget fails', () => {
    const r = run({ BUDGET_GZIP_KB: '1', BUDGET_RAW_KB: '1000' });
    expect(r.status).toBe(1);
    expect(r.err).toMatch(/over budget \([\d.]+ kB gzip > 1 kB\)/);
  });
});
